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
    authUser:req=>({id:String(req.headers["x-test-user"]||"user-1"),name:"Test"}),
    membershipCheck:async()=>({verified:true,groups:[{key:"loveso",joined:true},{key:"qingtian",joined:true}]}),
    freeSubdomainSuffixes:["lynli.me"],dataFile:path.join(dir,"state.json"),disableWorker:options.disableWorker!==false,fetchImpl:options.fetchImpl
  });
  await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
  t.after(async()=>{await new Promise(resolve=>server.close(resolve));await fs.rm(dir,{recursive:true,force:true});});
  const base="http://127.0.0.1:"+server.address().port;
  const headers={"content-type":"application/json","x-test-user":"user-1"};
  const request=(url,opts={})=>fetch(base+url,{...opts,headers:{...headers,...opts.headers}});
  return {request,provider,server,base};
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