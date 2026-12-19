"use strict";
const assert=require("node:assert/strict");
const {test}=require("node:test");
const fs=require("node:fs/promises");
const os=require("node:os");
const path=require("node:path");
const crypto=require("node:crypto");
const {createApiServer}=require("./index");
const {MockSpaceshipProvider}=require("./spaceship");

async function setup(t,options={}) {
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-test-"));
  const provider=options.provider||new MockSpaceshipProvider();
  const server=createApiServer({
    provider,env:{QTDNS_CLAIM_LIMIT_PER_USER:"2",...options.env},
    authUser:options.authUser || (req=>({id:String(req.headers["x-test-user"]||"user-1"),name:"Test",username:"test"})),
    membershipCheck:options.membershipCheck || (async()=>({verified:true,groups:[{key:"loveso",joined:true},{key:"qingtian",joined:true}]})),
    freeSubdomainSuffixes:options.freeSubdomainSuffixes||["lynli.me"],dataFile:path.join(dir,"state.json"),disableWorker:options.disableWorker!==false,fetchImpl:options.fetchImpl
  });
  await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
  t.after(async()=>{await new Promise(resolve=>server.close(resolve));await fs.rm(dir,{recursive:true,force:true});});
  const base="http://127.0.0.1:"+server.address().port;
  const headers={"content-type":"application/json","x-test-user":"user-1"};
  const request=(url,opts={})=>fetch(base+url,{...opts,headers:{...headers,...opts.headers}});
  return {request,provider,server,base,dataFile:path.join(dir,"state.json")};
}
const json=(method,body,extra={})=>({method,headers:{"content-type":"application/json",...extra},body:JSON.stringify(body)});
async function createQuoted(request,domain="qtdns-test-001.com",key="idempotency-key-00000001") {
  const qr=await request("/api/v1/orders/quote",json("POST",{domain,years:1}));
  assert.equal(qr.status,200);
  const quote=await qr.json();
  const r=await request("/api/v1/orders",json("POST",{domain,years:1,quoteId:quote.quoteId},{ "Idempotency-Key":key }));
  assert.equal(r.status,201);
  return (await r.json()).order;
}
test("health defaults to mock and keeps real money/DNS writes disabled",async t=>{
  const {request}=await setup(t);
  const r=await request("/health"),d=await r.json();
  assert.equal(r.status,200);assert.equal(d.mode,"MOCK");assert.equal(d.realPurchaseEnabled,false);assert.equal(d.realDnsWriteEnabled,false);
});
test("availability and account domain list work against Mock provider",async t=>{
  const {request}=await setup(t);
  const a=await request("/api/v1/domains/availability",json("POST",{domain:"available-test.com"}));
  assert.equal(a.status,200);assert.equal((await a.json()).available,true);
  const l=await request("/api/v1/domains");
  assert.equal(l.status,200);assert.ok(Array.isArray((await l.json()).domains));
});
test("successful purchase completes two-step confirmation and async polling",async t=>{
  const {request}=await setup(t);
  const order=await createQuoted(request);
  assert.equal(order.status,"quoted");assert.equal(order.paymentStatus,"not_charged");
  const c=await request("/api/v1/orders/"+order.id+"/confirm",json("POST",{}));
  assert.equal(c.status,202);const cd=await c.json();assert.equal(cd.confirmationRequired,true);
  const a=await request("/api/v1/orders/"+order.id+"/accept",json("POST",{}));
  assert.equal(a.status,202);
  const p=await request("/api/v1/orders/"+order.id+"/status");
  const pd=await p.json();assert.equal(pd.order.status,"succeeded");assert.equal(pd.order.paymentStatus,"paid");
  const l=await request("/api/v1/orders");assert.equal((await l.json()).orders.length,1);
});
test("payment failure and insufficient balance never submit registration",async t=>{
  for (const scenario of ["payment_failed","insufficient_balance"]) {
    const {request,provider}=await setup(t);
    const order=await createQuoted(request,"payment-"+scenario.replace("_","-")+".com","key-"+scenario+"-00000000001");
    const r=await request("/api/v1/orders/"+order.id+"/confirm",json("POST",{simulateFailure:scenario}));
    assert.equal(r.status,402);
    const state=await request("/api/v1/orders/"+order.id+"/status");
    assert.equal((await state.json()).order.status,"failed");
    assert.equal(provider.operations.size,0);
  }
});
test("upstream failure and timeout are rolled back and refunded in mock ledger",async t=>{
  for (const scenario of ["failed","timeout"]) {
    const {request,provider}=await setup(t);
    const order=await createQuoted(request,"failure-"+scenario+".com","key-"+scenario+"-00000000001");
    const c=await request("/api/v1/orders/"+order.id+"/confirm",json("POST",{simulateFailure:scenario}));
    assert.equal(c.status,202);
    await request("/api/v1/orders/"+order.id+"/accept",json("POST",{}));
    const p=await request("/api/v1/orders/"+order.id+"/status");
    const final=(await p.json()).order;
    assert.equal(final.status,"failed");
    assert.equal(final.paymentStatus,"refunded");
    assert.ok(provider.operations.size>0);
  }
});
test("idempotency replays same user's order and rejects cross-user reuse",async t=>{
  const {request}=await setup(t);
  const first=await createQuoted(request,"idempotent-test.com","same-idempotency-key-00001");
  const quoteResponse=await request("/api/v1/orders/quote",json("POST",{domain:"idempotent-test.com",years:1}));
  const quoteId=(await quoteResponse.json()).quoteId;
  const replay=await request("/api/v1/orders",json("POST",{domain:"idempotent-test.com",years:1,quoteId},{"Idempotency-Key":"same-idempotency-key-00001"}));
  assert.equal(replay.status,200);assert.equal((await replay.json()).order.id,first.id);
  const other=await request("/api/v1/orders",json("POST",{domain:"idempotent-test.com",years:1,quoteId},{"Idempotency-Key":"same-idempotency-key-00001","x-test-user":"user-2"}));
  assert.equal(other.status,409);
});
test("subdomain claim is one-time, user-bound and creates mock DNS",async t=>{
  const {request}=await setup(t);
  const tokenResponse=await request("/api/v1/subdomains/token");
  const claimToken=(await tokenResponse.json()).claimToken;
  const headers={"Idempotency-Key":"claim-idempotency-key-000001"};
  const c=await request("/api/v1/subdomains/claims",json("POST",{domain:"alice.lynli.me",claimToken},headers));
  assert.equal(c.status,201);assert.equal((await c.json()).dnsAutoCreated,true);
  const d=await request("/api/v1/domains/alice.lynli.me/dns-records");
  assert.equal((await d.json()).items.length,1);
  const replay=await request("/api/v1/subdomains/claims",json("POST",{domain:"alice.lynli.me",claimToken},headers));
  assert.equal(replay.status,200);
  const duplicate=await request("/api/v1/subdomains/claims",json("POST",{domain:"alice.lynli.me"},{"Idempotency-Key":"claim-idempotency-key-000002"}));
  assert.equal(duplicate.status,409);
  const reserved=await request("/api/v1/subdomains/claims",json("POST",{domain:"admin.lynli.me"},{"Idempotency-Key":"claim-idempotency-key-000003"}));
  assert.equal(reserved.status,400);
});
test("DNS records validate, write, read and delete",async t=>{
  const {request}=await setup(t);
  const items=[{id:"r1",type:"A",name:"@",address:"192.0.2.20",ttl:300},{id:"r2",type:"TXT",name:"_verify",text:"hello",ttl:300}];
  const put=await request("/api/v1/domains/example.com/dns-records",json("PUT",{items}));
  assert.equal(put.status,200);
  const get=await request("/api/v1/domains/example.com/dns-records");
  assert.equal((await get.json()).items.length,2);
  const del=await request("/api/v1/domains/example.com/dns-records/r1",{method:"DELETE"});
  assert.equal(del.status,200);assert.equal((await del.json()).items.length,1);
  const invalid=await request("/api/v1/domains/example.com/dns-records",json("PUT",{items:[{type:"A",name:"@",address:"999.999.1.1"}]}));
  assert.equal(invalid.status,400);
  const conflict=await request("/api/v1/domains/example.com/dns-records",json("PUT",{items:[{type:"A",name:"www",address:"192.0.2.1"},{type:"CNAME",name:"www",address:"target.example.com"}]}));
  assert.equal(conflict.status,409);
});
test("real provider refuses purchase and DNS writes unless separately enabled",async()=>{
  const {SpaceshipProvider}=require("./spaceship");
  const p=new SpaceshipProvider({SPACESHIP_API_KEY:"k",SPACESHIP_API_SECRET:"s"});
  await assert.rejects(()=>p.registerDomain("example.com",{}),e=>e.status===423);
  await assert.rejects(()=>p.writeDnsRecords("example.com",[]),e=>e.status===423);
});

test("notification worker sends queued bot messages and marks them sent",async t=>{
  const sent=[];
  const fetchImpl=async(url,opts)=>{sent.push({url,body:JSON.parse(opts.body)});return new Response(JSON.stringify({ok:true,result:{message_id:1}}),{status:200,headers:{"content-type":"application/json"}});};
  const {request,server}=await setup(t,{disableWorker:false,env:{QTDNS_BOT_TOKEN:"mock-bot-token"},fetchImpl});
  const token=(await (await request("/api/v1/subdomains/token")).json()).claimToken;
  const r=await request("/api/v1/subdomains/claims",json("POST",{domain:"notify.lynli.me",claimToken:token},{"Idempotency-Key":"notify-claim-idempotency-001"}));
  assert.equal(r.status,201);
  await server.locals.notifyWorker();
  assert.equal(sent.length,1);
  assert.match(sent[0].url,/sendMessage$/);
  assert.equal(sent[0].body.chat_id,"user-1");
  const state=JSON.parse(await fs.readFile(server.locals.dataFile,"utf8"));
  assert.equal(state.notifications[0].status,"sent");
});

test("unauthenticated requests cannot access protected APIs",async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-unauth-"));
  const server=createApiServer({provider:new MockSpaceshipProvider(),dataFile:path.join(dir,"state.json"),disableWorker:true});
  await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
  t.after(async()=>{await new Promise(resolve=>server.close(resolve));await fs.rm(dir,{recursive:true,force:true});});
  const r=await fetch("http://127.0.0.1:"+server.address().port+"/api/v1/orders");
  assert.equal(r.status,401);
});
test("async operation IDs are visible only to the owning user",async t=>{
  const {request}=await setup(t);
  const order=await createQuoted(request,"async-owner-test.com","async-owner-idempotency-0001");
  await request("/api/v1/orders/"+order.id+"/confirm",json("POST",{}));
  await request("/api/v1/orders/"+order.id+"/accept",json("POST",{}));
  const current=await request("/api/v1/orders/"+order.id+"/status");
  const operationId=(await current.json()).order.operationId;
  const ok=await request("/api/v1/async-operations?id="+operationId);
  assert.equal(ok.status,200);
  const denied=await request("/api/v1/async-operations?id="+operationId,{headers:{"x-test-user":"someone-else"}});
  assert.equal(denied.status,404);
});

test("one-time claim token cannot be reused for a second domain",async t=>{
  const {request}=await setup(t);
  const token=(await (await request("/api/v1/subdomains/token")).json()).claimToken;
  const first=await request("/api/v1/subdomains/claims",json("POST",{domain:"first.lynli.me",claimToken:token},{"Idempotency-Key":"claim-once-key-0000000001"}));
  assert.equal(first.status,201);
  const second=await request("/api/v1/subdomains/claims",json("POST",{domain:"second.lynli.me",claimToken:token},{"Idempotency-Key":"claim-once-key-0000000002"}));
  assert.equal(second.status,401);
});

test("Spaceship credentials automatically select REAL mode and read-only self-check uses GET only",async()=>{
  const {createProvider}=require("./spaceship");
  const calls=[];
  const fakeFetch=async(url,opts)=>{
    calls.push({url,method:opts.method,headers:opts.headers});
    return new Response(JSON.stringify({items:[],total:0}),{status:200,headers:{"content-type":"application/json"}});
  };
  const provider=createProvider({SPACESHIP_API_KEY:"test-key",SPACESHIP_API_SECRET:"test-secret"},fakeFetch);
  assert.equal(provider.mode,"REAL");
  await provider.listDomains(1,0);
  assert.equal(calls[0].method,"GET");
  assert.ok(calls[0].url.endsWith("/domains?take=1&skip=0"));
  assert.equal(calls[0].headers["X-API-Key"],"test-key");
  assert.equal(calls[0].headers["X-API-Secret"],"test-secret");
});

test("Spaceship registration, pricing and DNS provider methods use documented endpoints",async()=>{
  const {SpaceshipProvider}=require("./spaceship");
  const calls=[];
  const fakeFetch=async(url,opts)=>{
    calls.push({url,method:opts.method,body:opts.body?JSON.parse(opts.body):null});
    if(url.endsWith("/domains/pricing/query"))return new Response(JSON.stringify({domains:[{domain:"priced.example",priceClass:"standard",prices:{register:[{period:{value:1,unit:"y"},priceInDefaultCurrency:{finalPrice:{amount:"12.50",currency:"USD"}}}]}}]}),{status:200});
    if(url.endsWith("/domains/available"))return new Response(JSON.stringify({domains:[{domain:"priced.example",result:"available"}]}),{status:200});
    if(url.endsWith("/domains/priced.example"))return new Response("",{status:202,headers:{"spaceship-async-operationid":"op123"}});
    return new Response(null,{status:204});
  };
  const provider=new SpaceshipProvider({SPACESHIP_API_KEY:"k",SPACESHIP_API_SECRET:"s",ENABLE_REAL_PURCHASE:"true",ENABLE_REAL_DNS_WRITE:"true"},fakeFetch);
  const quote=await provider.getPrice("priced.example",1);
  assert.equal(quote.amount,12.5);assert.equal(quote.currency,"USD");
  const reg=await provider.registerDomain("priced.example",{autoRenew:false,years:1,privacyProtection:{level:"high",userConsent:true},contacts:{registrant:"r",admin:"a",tech:"t",billing:"b"}});
  assert.equal(reg.operationId,"op123");
  await provider.listDnsRecords("priced.example",100,0);
  await provider.writeDnsRecords("priced.example",[{type:"A",name:"@",address:"192.0.2.1",ttl:300}]);
  await provider.deleteDnsRecords("priced.example",[{type:"A",name:"@",address:"192.0.2.1"}]);
  assert.ok(calls.some(x=>x.method==="PUT"&&x.url.endsWith("/dns/records/priced.example")));
  assert.ok(calls.some(x=>x.method==="DELETE"&&x.url.endsWith("/dns/records/priced.example")));
});

test("SafeW initData HMAC verifies the signed user and rejects stale data",()=>{
  const {verifyInitData}=require("./index");
  const token="test-bot-token";
  const params=new URLSearchParams();
  params.set("auth_date",String(Math.floor(Date.now()/1000)));
  params.set("user",JSON.stringify({id:12345,first_name:"Test"}));
  const check=[...params.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>k+"="+v).join("\n");
  const secret=crypto.createHmac("sha256","WebAppData").update(token).digest();
  params.set("hash",crypto.createHmac("sha256",secret).update(check).digest("hex"));
  const user=verifyInitData(params.toString(),token);
  assert.equal(user.id,"12345");
  params.set("auth_date",String(Math.floor(Date.now()/1000)-7200));
  assert.equal(verifyInitData(params.toString(),token),null);
});
test("parallel confirmations submit one registration only",async t=>{
  const {request,provider}=await setup(t);
  const order=await createQuoted(request,"parallel-order-test.com","parallel-order-idempotency-01");
  const results=await Promise.all([
    request("/api/v1/orders/"+order.id+"/confirm",json("POST",{})),
    request("/api/v1/orders/"+order.id+"/confirm",json("POST",{}))
  ]);
  const statuses=results.map(x=>x.status).sort();
  assert.deepEqual(statuses,[202,409]);
  assert.equal(provider.operations.size,1);
});

test("REAL purchase confirmation submits only the upstream registration request without a local payment adapter",async t=>{
  const calls=[];
  const provider={
    mode:"REAL",configured:true,
    async listDomains(){return {data:{items:[],total:0}}},
    async checkAvailability(domains){return {data:{domains:domains.map(domain=>({domain,result:"available"}))}}},
    async getPrice(){return {amount:5,currency:"USD"}},
    async registerDomain(domain,payload){calls.push({domain,payload});return {operationId:"readonly-tested-op-1"}},
    async getAsyncOperation(){return {data:{status:"pending"}}}
  };
  const {request}=await setup(t,{provider,env:{ENABLE_REAL_PURCHASE:"true",SPACESHIP_MAX_ORDER_USD:"10",SPACESHIP_USER_DAILY_LIMIT_USD:"10",SPACESHIP_DAILY_LIMIT_USD:"25",SPACESHIP_CONTACT_REGISTRANT:"contact-reg-123456789012345678901",SPACESHIP_CONTACT_ADMIN:"contact-adm-123456789012345678901",SPACESHIP_CONTACT_TECH:"contact-tec-123456789012345678901",SPACESHIP_CONTACT_BILLING:"contact-bil-123456789012345678901"}});
  const order=await createQuoted(request,"real-flow-mock-only.example","real-flow-idempotency-key-00001");
  const result=await request("/api/v1/orders/"+order.id+"/confirm",json("POST",{}));
  assert.equal(result.status,202);
  const body=await result.json();
  assert.equal(body.billing,"account");
  assert.equal(body.order.paymentStatus,"upstream_pending");
  assert.equal(calls.length,1);
  assert.equal(calls[0].domain,"real-flow-mock-only.example");
});

test("contact read and save use documented read/write endpoints without echoing contact data",async()=>{
  const {SpaceshipProvider}=require("./spaceship");
  const calls=[];
  const contactId="Abcdefghijklmnopqrstuvwxyz1234";
  const fakeFetch=async(url,opts)=>{
    calls.push({url,method:opts.method});
    if(opts.method==="PUT")return new Response(JSON.stringify({contactId}),{status:200});
    return new Response(JSON.stringify({firstName:"Test",lastName:"User"}),{status:200});
  };
  const provider=new SpaceshipProvider({SPACESHIP_API_KEY:"test-key",SPACESHIP_API_SECRET:"test-secret"},fakeFetch);
  const saved=await provider.saveContact({firstName:"Test",lastName:"User",email:"test@example.com",address1:"1 Main St",city:"Test City",country:"US",phone:"+1.5555550100"});
  assert.equal(saved.data.contactId,contactId);
  const fetched=await provider.getContact(contactId);
  assert.equal(fetched.data.firstName,"Test");
  assert.equal(calls[0].method,"PUT");
  assert.ok(calls[0].url.endsWith("/contacts"));
  assert.equal(calls[1].method,"GET");
  assert.ok(calls[1].url.endsWith("/contacts/"+contactId));
});

test("contact lookup and creation use documented read/create endpoints",async()=>{
  const {SpaceshipProvider}=require("./spaceship");
  const id="1ZdMXpapqp9sle5dl8BlppTJXAzf5";
  const calls=[];
  const fakeFetch=async(url,opts)=>{
    calls.push({url,method:opts.method,body:opts.body?JSON.parse(opts.body):null});
    if(url.endsWith("/domains?take=100&skip=0"))return new Response(JSON.stringify({items:[{contacts:{registrant:id,admin:id,tech:id,billing:id}}]}),{status:200});
    if(url.endsWith("/contacts/"+id))return new Response(JSON.stringify({firstName:"Test"}),{status:200});
    if(url.endsWith("/contacts"))return new Response(JSON.stringify({contactId:id}),{status:200});
    return new Response("{}",{status:404});
  };
  const p=new SpaceshipProvider({SPACESHIP_API_KEY:"k",SPACESHIP_API_SECRET:"s"},fakeFetch);
  const contacts=await p.getDefaultContacts();
  assert.deepEqual(contacts,{registrant:id,admin:id,tech:id,billing:id});
  assert.ok(calls.some(x=>x.method==="GET"&&x.url.endsWith("/contacts/"+id)));
  const saved=await p.saveContact({firstName:"Test",lastName:"User",email:"test@example.com",address1:"1 Test St",city:"Test City",country:"US",phone:"+1.5555555555"});
  assert.equal(saved.data.contactId,id);
  assert.ok(calls.some(x=>x.method==="PUT"&&x.url.endsWith("/contacts")));
});

test("provider failures are returned as white-label Chinese messages",async t=>{
  const fetchImpl=async()=>new Response(JSON.stringify({message:"private provider detail"}),{status:401});
  const {SpaceshipProvider}=require("./spaceship");
  const provider=new SpaceshipProvider({SPACESHIP_API_KEY:"k",SPACESHIP_API_SECRET:"s"},fetchImpl);
  const {request}=await setup(t,{provider,fetchImpl});
  const r=await request("/api/v1/domains");
  const body=await r.json();
  assert.equal(r.status,200);
  assert.equal(body.upstreamStatus,"unauthenticated");
  assert.equal(body.upstreamMessage,"上游认证待完成");
  assert.equal(body.domains.length,0);
  assert.doesNotMatch(JSON.stringify(body),/spaceship|private provider detail/i);
});

test("upstream authentication errors are translated to internal Chinese responses",async t=>{
  const provider={mode:"REAL",configured:true,async listDomains(){return {data:{items:[],total:0}}},async checkAvailability(){throw Object.assign(new Error("SPACESHIP_HTTP_401"),{status:401})}};
  const {request}=await setup(t,{provider});
  const response=await request("/api/v1/orders/quote",json("POST",{domain:"auth-fail.example",years:1}));
  const body=await response.json();
  assert.equal(response.status,401);
  assert.equal(body.code,"SERVICE_AUTH_UNAVAILABLE");
  assert.doesNotMatch(JSON.stringify(body),/SPACESHIP|Namecheap|SellerHub/i);
});

test("default contact auto-creation is available when account contacts are absent and valid profile details are configured",async()=>{
  const {SpaceshipProvider}=require("./spaceship");
  const id="1ZdMXpapqp9sle5dl8BlppTJXAzf5";
  const calls=[];
  const fakeFetch=async(url,opts)=>{
    calls.push({url,method:opts.method});
    if(url.endsWith("/domains?take=100&skip=0"))return new Response(JSON.stringify({items:[]}),{status:200});
    if(url.endsWith("/contacts")&&opts.method==="PUT")return new Response(JSON.stringify({contactId:id}),{status:200});
    if(url.endsWith("/contacts/"+id))return new Response(JSON.stringify({firstName:"Verified"}),{status:200});
    return new Response("{}",{status:404});
  };
  const env={SPACESHIP_API_KEY:"k",SPACESHIP_API_SECRET:"s",SPACESHIP_CONTACT_FIRST_NAME:"Test",SPACESHIP_CONTACT_LAST_NAME:"User",SPACESHIP_CONTACT_EMAIL:"test@example.com",SPACESHIP_CONTACT_ADDRESS1:"1 Main St",SPACESHIP_CONTACT_CITY:"Test City",SPACESHIP_CONTACT_COUNTRY:"US",SPACESHIP_CONTACT_PHONE:"+1.5555550100"};
  const provider=new SpaceshipProvider(env,fakeFetch);
  const contacts=await provider.getDefaultContacts();
  assert.deepEqual(contacts,{registrant:id,admin:id,tech:id,billing:id});
  assert.ok(calls.some(x=>x.method==="PUT"&&x.url.endsWith("/contacts")));
});

test("real purchase per-user daily cap is enforced atomically without a live registrar request",async t=>{
  let submitted=0;
  const provider={mode:"REAL",configured:true,async listDomains(){return {data:{items:[],total:0}}},async checkAvailability(domains){return {data:{domains:domains.map(domain=>({domain,result:"available"}))}}},async getPrice(){return {amount:5,currency:"USD"}},async registerDomain(){submitted++;return {operationId:"mock-limit-op"}},async getAsyncOperation(){return {data:{status:"pending"}}}};
  const {request}=await setup(t,{provider,env:{ENABLE_REAL_PURCHASE:"true",SPACESHIP_MAX_ORDER_USD:"10",SPACESHIP_DAILY_LIMIT_USD:"25",SPACESHIP_USER_DAILY_LIMIT_USD:"5"}});
  const first=await createQuoted(request,"limit-one.example","limit-idempotency-key-00001");
  const second=await createQuoted(request,"limit-two.example","limit-idempotency-key-00002");
  assert.equal((await request("/api/v1/orders/"+first.id+"/confirm",json("POST",{}))).status,202);
  const blocked=await request("/api/v1/orders/"+second.id+"/confirm",json("POST",{}));
  assert.equal(blocked.status,423);
  assert.equal((await blocked.json()).code,"REAL_USER_DAILY_LIMIT_EXCEEDED");
  assert.equal(submitted,1);
});

test("managed service requests persist in an internal queue and are isolated by user",async t=>{
  const {request}=await setup(t);
  const created=await request("/api/v1/managed",json("POST",{kind:"instances",title:"轻容器申请",domain:"example.com",payload:{plan:"small"}}));
  assert.equal(created.status,201);
  const item=(await created.json()).item;
  assert.equal(item.status,"mock_queued");
  assert.equal(item.fulfillment,"internal_queue");
  const own=await request("/api/v1/managed?kind=instances");
  assert.equal((await own.json()).total,1);
  const other=await request("/api/v1/managed?kind=instances",{headers:{"x-test-user":"other-user"}});
  assert.equal((await other.json()).total,0);
});

test("domain operations create auditable internal tasks without pretending to change registrar state",async t=>{
  const {request}=await setup(t);
  const r=await request("/api/v1/domains/example.com/actions",json("POST",{action:"transfer_in",payload:{authCode:"not-a-real-code"}}));
  assert.equal(r.status,202);
  const item=(await r.json()).item;
  assert.equal(item.status,"mock_queued");
  assert.equal(item.fulfillment,"internal_queue");
  assert.equal(item.action,"transfer_in");
});

test("MX and SRV records are accepted while invalid SRV records are rejected",async t=>{
  const {request}=await setup(t);
  const valid=[{type:"MX",name:"@",address:"mail.example.com",ttl:3600,priority:10},{type:"SRV",name:"_sip._tcp",address:"10 5 5060 sip.example.com",ttl:3600}];
  const ok=await request("/api/v1/domains/example.com/dns-records",json("PUT",{items:valid}));
  assert.equal(ok.status,200);
  const bad=await request("/api/v1/domains/example.com/dns-records",json("PUT",{items:[{type:"SRV",name:"_sip._tcp",address:"invalid",ttl:300}]}));
  assert.equal(bad.status,400);
});

test("managed updates cannot mutate another user's resource",async t=>{
  const {request}=await setup(t);
  const created=await request("/api/v1/managed",json("POST",{kind:"tickets",title:"账号申诉"}));
  const id=(await created.json()).item.id;
  const denied=await request("/api/v1/managed/"+id,json("PUT",{kind:"tickets",payload:{status:"closed"}},{"x-test-user":"other-user"}));
  assert.equal(denied.status,404);
});


test("real-mode subdomain claims remain queued when DNS writes are disabled",async t=>{
  const provider={mode:"REAL",configured:false};
  const {request}=await setup(t,{provider,env:{ENABLE_REAL_DNS_WRITE:"false"}});
  const token=(await (await request("/api/v1/subdomains/token")).json()).claimToken;
  const r=await request("/api/v1/subdomains/claims",json("POST",{domain:"queued.lynli.me",claimToken:token},{"Idempotency-Key":"queued-subdomain-claim-0001"}));
  assert.equal(r.status,201);
  const body=await r.json();assert.equal(body.dnsPending,true);assert.equal(body.dnsAutoCreated,false);assert.equal(body.claim.status,"pending_dns");
});

test("gift action creates a server-side approval task",async t=>{
  const {request}=await setup(t);
  const r=await request("/api/v1/domains/example.com/actions",json("POST",{action:"gift",payload:{recipient:"12345"}}));
  assert.equal(r.status,202);const item=(await r.json()).item;assert.equal(item.action,"gift");assert.equal(item.status,"mock_queued");
});

test("admin whitelist bypasses membership and six free pools persist without becoming owned domains",async t=>{
  const expected=["shuji.cc.cd","xiaochu.de5.net","lynli.kz.ci","mtproxy.de5.net","socks5.kz.ci","lynli.de5.net"];
  const {request,dataFile}=await setup(t,{freeSubdomainSuffixes:expected,authUser:()=>({id:"14051706",name:"晴天",username:"nannan555"}),membershipCheck:async()=>{throw new Error("membership should not be called");}});
  const auth=await request("/api/safew/auth",json("POST",{initData:"test"}));
  assert.equal(auth.status,200);assert.equal((await auth.json()).membership.adminWhitelist,true);
  const pools=await request("/api/v1/subdomains/options"),poolBody=await pools.json();
  assert.deepEqual(poolBody.suffixes,expected.map(x=>"."+x));
  const domains=await request("/api/v1/domains"),body=await domains.json();
  assert.equal(domains.status,200);assert.equal(body.domains.length,0);
  const claims=await request("/api/v1/subdomains/claims");assert.equal((await claims.json()).claims.length,0);
  const check=await request("/api/v1/subdomains/check?prefix=alice&suffix=.shuji.cc.cd");
  assert.equal((await check.json()).available,true);
  const reserved=await request("/api/v1/subdomains/check?prefix=admin&suffix=.shuji.cc.cd");
  assert.equal((await reserved.json()).available,false);
  const token=(await (await request("/api/v1/subdomains/token")).json()).claimToken;
  const created=await request("/api/v1/subdomains/claims",json("POST",{domain:"alice.shuji.cc.cd",claimToken:token},{"Idempotency-Key":"admin-pool-claim-idempotency-01"}));
  assert.equal(created.status,201);
  const after=await request("/api/v1/domains"),afterBody=await after.json();
  assert.deepEqual(afterBody.domains.map(x=>x.domain),["alice.shuji.cc.cd"]);
  const adminPools=await request("/api/v1/admin/subdomains/pools");assert.equal(adminPools.status,200);
  const toggled=await request("/api/v1/admin/subdomains/pools",json("PUT",{pools:[{suffix:"shuji.cc.cd",enabled:false}]}));assert.equal(toggled.status,200);
  const unavailable=await request("/api/v1/subdomains/check?prefix=bob&suffix=.shuji.cc.cd");assert.equal((await unavailable.json()).available,false);
  const persisted=JSON.parse(await fs.readFile(dataFile,"utf8"));
  assert.equal(Object.keys(persisted.managedDomains).length,0);
  assert.equal(persisted.subdomainPools.length,6);
  assert.equal(persisted.subdomainPools.find(x=>x.suffix===".shuji.cc.cd").enabled,false);
});

test("non-admin cannot manage free subdomain pool switches",async t=>{
  const {request}=await setup(t);
  const r=await request("/api/v1/admin/subdomains/pools",json("PUT",{pools:[{suffix:"lynli.me",enabled:false}]}));
  assert.equal(r.status,403);
});

test("account limits show real internal caps and usage, not an upstream balance",async t=>{
  const {request}=await setup(t,{env:{SPACESHIP_MAX_ORDER_USD:"10",SPACESHIP_USER_DAILY_LIMIT_USD:"10",SPACESHIP_DAILY_LIMIT_USD:"25"}});
  const r=await request("/api/v1/account/limits"),d=await r.json();
  assert.equal(r.status,200);assert.equal(d.basis,"internal_order_limits");assert.equal(d.singleOrderLimit,10);assert.equal(d.dailyUserLimit,10);assert.equal(d.dailyUserRemaining,10);assert.equal(d.upstreamBalance.status,"not_available");
});
test("account limits explicitly report upstream 401 while retaining internal limits",async t=>{
  const provider={mode:"REAL",configured:true,selfTest:{httpStatus:401},listDomains:async()=>{throw Object.assign(new Error("unauthorized"),{status:401});}};
  const {request}=await setup(t,{provider,env:{SPACESHIP_MAX_ORDER_USD:"10",SPACESHIP_USER_DAILY_LIMIT_USD:"10",SPACESHIP_DAILY_LIMIT_USD:"25"}});
  const r=await request("/api/v1/account/limits"),d=await r.json();
  assert.equal(r.status,200);assert.equal(d.upstreamBalance.status,"unauthenticated");assert.equal(d.upstreamBalance.message,"上游未认证，暂不可读取余额");assert.equal(d.singleOrderLimit,10);
});

test("formal domain availability never reports fake availability when upstream returns 401",async t=>{
  const {SpaceshipProvider}=require("./spaceship");
  const provider=new SpaceshipProvider({SPACESHIP_API_KEY:"k",SPACESHIP_API_SECRET:"s"},async()=>new Response(JSON.stringify({message:"raw upstream detail"}),{status:401}));
  const {request}=await setup(t,{provider});
  const r=await request("/api/v1/domains/availability",json("POST",{domain:"real-check-example.com"}));
  const data=await r.json();
  assert.equal(r.status,401);assert.equal(data.message,"上游认证未完成，暂不可查询。");assert.equal(data.available,undefined);
  assert.equal(JSON.stringify(data).includes("raw upstream detail"),false);
});

[executed on device: VM-O56WKS39 (4f3fc380-c6a4-47bb-b000-83f7325fa28f)]