"use strict";
const assert=require("node:assert/strict");
const {test}=require("node:test");
const fs=require("node:fs/promises");
const os=require("node:os");
const path=require("node:path");
const crypto=require("node:crypto");
const {createApiServer}=require("./index");
const {MockSpaceshipProvider}=require("./spaceship");
const {EmailProvider}=require("./email-provider");
const {createMailService}=require("./mail-service");

async function setup(t,options={}) {
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-test-"));
  const provider=options.provider||new MockSpaceshipProvider();
  const server=createApiServer({
    provider,objectStorageProvider:options.objectStorageProvider,emailProvider:options.emailProvider,mailService:options.mailService,sslStagingProvider:options.sslStagingProvider,deployRecordPath:options.deployRecordPath,env:{QTDNS_CLAIM_LIMIT_PER_USER:"2",QTDNS_WEBHOOK_SECRET:"test-secret",QTDNS_SITE_ROOT:path.join(dir,"sites"),QTDNS_SITES_STATE_FILE:path.join(dir,"sites-state.json"),QTDNS_MONITOR_STATE_FILE:path.join(dir,"monitor-state.json"),QTDNS_AI_USAGE_STATE_FILE:path.join(dir,"ai-usage.json"),QTDNS_SITE_AI_STATE_FILE:path.join(dir,"site-ai-state.json"),MAIL_DEFAULT_CAPACITY_BYTES:"20971520",MAIL_EXTRA_CAPACITY_POINTS_PER_GB:"500",MAIL_DEFAULT_SLOT_LIMIT:"5",MAIL_EXTRA_SLOT_POINTS:"500",...options.env},
    authUser:options.authUser===null?undefined:options.authUser || (req=>({id:String(req.headers["x-test-user"]||"user-1"),name:"Test",username:"test"})),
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
async function doCheckin(request,userId="user-1") { const r=await request("/api/v1/bot/webhook",json("POST",{message:{text:"/checkin",from:{id:userId},chat:{id:10000981331,type:"supergroup"}}},{"x-telegram-bot-api-secret-token":"test-secret"}));assert.equal(r.status,200);return r; }
async function createQuoted(request,domain="qtdns-test-001.com",key="idempotency-key-00000001") {
  const qr=await request("/api/v1/orders/quote",json("POST",{domain,years:1}));
  assert.equal(qr.status,200);
  const quote=await qr.json();
  const r=await request("/api/v1/orders",json("POST",{domain,years:1,quoteId:quote.quoteId},{ "Idempotency-Key":key }));
  assert.equal(r.status,201);
  return (await r.json()).order;
}

test("S3 CORS configuration API is admin-only and uses server-side configured origins",async t=>{
 let calls=0;
 const objectStorageProvider={configureCors:async()=>{calls++;return {configured:true,origins:["https://app.example.test"]};}};
 const {request}=await setup(t,{objectStorageProvider,authUser:req=>({id:String(req.headers["x-test-user"]||"user-1"),isAdmin:String(req.headers["x-test-user"]||"") === "admin"})});
 const denied=await request("/api/v1/admin/storage/cors",json("POST",{}));
 assert.equal(denied.status,403);assert.equal((await denied.json()).code,"ADMIN_REQUIRED");assert.equal(calls,0);
 const applied=await request("/api/v1/admin/storage/cors",json("POST",{},{"x-test-user":"admin"}));
 assert.equal(applied.status,200);assert.deepEqual(await applied.json(),{configured:true,origins:["https://app.example.test"]});assert.equal(calls,1);
});
test("S3 CORS configuration API reports unavailable provider without exposing internals",async t=>{
 const {request}=await setup(t,{objectStorageProvider:{},authUser:()=>({id:"admin",isAdmin:true})});
 const result=await request("/api/v1/admin/storage/cors",json("POST",{}));
 assert.equal(result.status,503);assert.equal((await result.json()).code,"STORAGE_CORS_UNAVAILABLE");
});
test("official group configuration exposes only the verified in-app invitation host",async t=>{
 const {request}=await setup(t,{env:{SAFEW_GROUP_URL:"https://sfw.bar/+testInviteCode"}});
 const r=await request("/api/v1/public/config"),d=await r.json();
 assert.equal(r.status,200);assert.equal(d.officialGroupUrl,"https://sfw.bar/+testInviteCode");
});
test("legacy config.json endpoint returns the same public JSON configuration",async t=>{
 const {request}=await setup(t,{env:{SAFEW_GROUP_URL:"https://sfw.bar/+legacyConfigTest"}});
 const [modern,legacy]=await Promise.all([request("/api/v1/public/config"),request("/config.json")]);
 assert.equal(modern.status,200);assert.equal(legacy.status,200);assert.match(legacy.headers.get("content-type"),/application\/json/);
 assert.deepEqual(await legacy.json(),await modern.json());
});

test("official group configuration rejects external and malformed links",async t=>{
 for(const value of ["https://example.com/group","javascript:alert(1)"]){
  const {request}=await setup(t,{env:{SAFEW_GROUP_URL:value}});
  const r=await request("/api/v1/public/config"),d=await r.json();
  assert.equal(r.status,200);assert.equal(d.officialGroupUrl,"");
 }
});

test("browser authentication stays unavailable when email and OAuth providers lack server configuration",async t=>{
 const {request}=await setup(t,{authUser:null,env:{NODE_ENV:"test",QTDNS_AUTH_SECRET:"too-short"}});
 const status=await request("/api/v1/auth/session"),data=await status.json();assert.equal(data.providers.email,false);assert.equal(data.providers.codeHost,false);
 const sendCode=await request("/api/v1/auth/email/code",json("POST",{email:"member@example.com"}));assert.equal(sendCode.status,503);assert.equal((await sendCode.json()).code,"EMAIL_LOGIN_NOT_CONFIGURED");
});

test("registration email code enforces the supported-domain allowlist after email format validation",async t=>{
 let sends=0;
 const mailService={status:async()=>({ready:true}),send:async()=>{sends++;return {record:{accepted:true,queueId:"QAUTH-ALLOWLIST"}};}};
 const {request}=await setup(t,{authUser:null,mailService,env:{NODE_ENV:"test",QTDNS_AUTH_SECRET:"controlled-test-auth-secret-with-32-bytes",QTDNS_AUTH_EMAIL_FROM:"no-reply@example.com"}});
 const unsupported=await request("/api/v1/auth/email/code",json("POST",{email:"person@example.net"}));
 assert.equal(unsupported.status,400);assert.equal((await unsupported.json()).code,"EMAIL_DOMAIN_NOT_SUPPORTED");assert.equal(sends,0);
 const malformed=await request("/api/v1/auth/email/code",json("POST",{email:"not-an-email"}));
 assert.equal(malformed.status,400);assert.equal((await malformed.json()).code,"INVALID_EMAIL");assert.equal(sends,0);
 for(const email of ["person@gmail.com","person@outlook.com","person@hotmail.com","person@qq.com","person@163.com","person@icloud.com","person@yahoo.com","person@sina.com.cn","person@sohu.com","person@alumni.example.edu"]){
   const response=await request("/api/v1/auth/email/code",json("POST",{email}));
   assert.equal(response.status,202,email);
 }
 assert.equal(sends,10);
});
 
test("email registration persists a strict boolean subscription preference and rechecks the allowlist",async t=>{
 const sentCodes=new Map();
 const mailService={status:async()=>({ready:true}),send:async(_userId,payload)=>{sentCodes.set(payload.to,payload.text.match(/\b\d{6}\b/)[0]);return {record:{accepted:true,queueId:"QAUTH-REGISTER"}};}};
 const {request,dataFile}=await setup(t,{authUser:null,mailService,env:{NODE_ENV:"test",QTDNS_AUTH_SECRET:"controlled-test-auth-secret-with-32-bytes",QTDNS_AUTH_EMAIL_FROM:"no-reply@example.com"}});
 const unsupported=await request("/api/v1/auth/email/register",json("POST",{email:"person@example.net",code:"123456",password:"valid-password-123",mailSubscription:true}));
 assert.equal(unsupported.status,400);assert.equal((await unsupported.json()).code,"EMAIL_DOMAIN_NOT_SUPPORTED");
 for(const [email,preference] of [["subscribed@gmail.com",true],["unsubscribed@outlook.com",false]]){
   const sent=await request("/api/v1/auth/email/code",json("POST",{email}));assert.equal(sent.status,202);
   const registered=await request("/api/v1/auth/email/register",json("POST",{email,code:sentCodes.get(email),password:"valid-password-123",mailSubscription:preference}));
   assert.equal(registered.status,201);
 }
 const state=JSON.parse(await fs.readFile(dataFile,"utf8"));
 assert.equal(state.users["email:subscribed@gmail.com"].mailSubscription,true);
 assert.equal(state.users["email:unsubscribed@outlook.com"].mailSubscription,false);
});
 
test("browser email verification creates a revocable session without granting group benefits",async t=>{
 let sentCode="";
 const mailService={status:async()=>({ready:true}),send:async(_userId,payload)=>{assert.equal(payload.to,"member@gmail.com");sentCode=payload.text.match(/\b\d{6}\b/)[0];return {record:{accepted:true,queueId:"QAUTH-VERIFY"}};}};
 const {request}=await setup(t,{authUser:null,mailService,env:{NODE_ENV:"test",QTDNS_AUTH_SECRET:"controlled-test-auth-secret-with-32-bytes",QTDNS_AUTH_EMAIL_FROM:"no-reply@example.com"}});
 const providers=await request("/api/v1/auth/session"),providerData=await providers.json();assert.equal(providerData.providers.email,true);assert.equal(providerData.authenticated,false);
 const sent=await request("/api/v1/auth/email/code",json("POST",{email:" member@gmail.com "}));assert.equal(sent.status,202);assert.doesNotMatch(JSON.stringify(await sent.json()),/\b\d{6}\b/);
 const wrongCode=sentCode==="000000"?"000001":"000000";const invalid=await request("/api/v1/auth/email/verify",json("POST",{email:"member@gmail.com",code:wrongCode}));assert.equal(invalid.status,400);
 const verified=await request("/api/v1/auth/email/verify",json("POST",{email:"member@gmail.com",code:sentCode}));assert.equal(verified.status,200);assert.equal((await verified.json()).user.id,"email:member@gmail.com");
 const cookie=(verified.headers.getSetCookie?.()||[verified.headers.get("set-cookie")]).find(value=>value?.startsWith("qtdns_web_session=")).split(";")[0];
 const session=await request("/api/v1/auth/session",{headers:{cookie}});assert.equal((await session.json()).authenticated,true);
 const account=await request("/api/v1/account/overview",{headers:{cookie}});assert.equal(account.status,200);assert.equal((await account.json()).user.id,"email:member@gmail.com");
 const denied=await request("/api/v1/points/redeem",json("POST",{}, {cookie}));assert.equal(denied.status,403);
 const logout=await request("/api/v1/auth/logout",{method:"POST",headers:{cookie}});assert.equal(logout.status,200);
 const afterLogout=await request("/api/v1/auth/session",{headers:{cookie}});assert.equal((await afterLogout.json()).authenticated,false);
});

test("browser password login succeeds without an image captcha challenge",async t=>{
 const {request,server}=await setup(t,{authUser:null,env:{NODE_ENV:"test",QTDNS_AUTH_SECRET:"controlled-test-auth-secret-with-32-bytes"}});
 const salt="fixed-login-salt",password="some-long-password";
 const digest=await new Promise((resolve,reject)=>require("node:crypto").scrypt(password,salt,64,(error,derived)=>error?reject(error):resolve(derived.toString("hex"))));
 await server.locals.mutate(st=>{st.users ||= {};st.users["email:member@example.com"]={userId:"email:member@example.com",accountStatus:"active",email:"member@example.com",passwordSalt:salt,passwordHash:digest};});
 const removedChallenge=await request("/api/v1/auth/challenge");assert.equal(removedChallenge.status,404);
 const login=await request("/api/v1/auth/password/login",json("POST",{email:"member@example.com",password}));
 assert.equal(login.status,200);const result=await login.json();assert.equal(result.authenticated,true);assert.equal(result.user.email,"member@example.com");
});

test("password reset sends a generic response, verifies a purpose-bound code and updates the account password",async t=>{
 let sentCode="",sentTo="";
 const mailService={status:async()=>({ready:true}),send:async(_userId,payload)=>{sentTo=payload.to;sentCode=String(payload.text||payload.html||"").match(/[0-9]{6}/)?.[0]||"";return {record:{accepted:true,queueId:"QAUTH-RESET"}};}};
 const {request,server}=await setup(t,{authUser:null,mailService,env:{NODE_ENV:"test",QTDNS_AUTH_SECRET:"controlled-test-auth-secret-with-32-bytes",QTDNS_AUTH_EMAIL_FROM:"no-reply@example.com"}});
 const salt="fixed-salt",hash=await new Promise((resolve,reject)=>require("node:crypto").scrypt("old-password-123",salt,64,(e,d)=>e?reject(e):resolve(d.toString("hex"))));
 await server.locals.mutate(st=>{st.users ||= {};st.users["email:member@example.net"]={userId:"email:member@example.net",accountStatus:"active",email:"member@example.net",passwordSalt:salt,passwordHash:hash};});
 const sent=await request("/api/v1/auth/password/reset/code",json("POST",{email:"member@example.net"}));assert.equal(sent.status,202);assert.equal(sentTo,"member@example.net");
 const tooShort=await request("/api/v1/auth/password/reset",json("POST",{email:"member@example.net",code:sentCode,password:"1234567",confirmPassword:"1234567"}));assert.equal(tooShort.status,400);
 const mismatch=await request("/api/v1/auth/password/reset",json("POST",{email:"member@example.net",code:sentCode,password:"new-password-123",confirmPassword:"different-password"}));assert.equal(mismatch.status,400);
 const reset=await request("/api/v1/auth/password/reset",json("POST",{email:"member@example.net",code:sentCode,password:"new-password-123",confirmPassword:"new-password-123"}));assert.equal(reset.status,200);assert.equal((await reset.json()).reset,true);
 const old=await request("/api/v1/auth/password/login",json("POST",{email:"member@example.net",password:"old-password-123"}));assert.equal(old.status,401);
 const newLogin=await request("/api/v1/auth/password/login",json("POST",{email:"member@example.net",password:"new-password-123"}));assert.equal(newLogin.status,200);
});

test("browser OAuth checks state, exchanges credentials server-side and issues a session",async t=>{
 const calls=[];
 const fetchImpl=async(url,options)=>{calls.push({url:String(url),options});if(String(url)==="https://github.com/login/oauth/access_token")return new Response(JSON.stringify({access_token:"controlled-access-token"}),{status:200,headers:{"content-type":"application/json"}});if(String(url)==="https://api.github.com/user")return new Response(JSON.stringify({id:12345,login:"test-user",name:"Test User",avatar_url:"https://avatars.githubusercontent.com/u/12345"}),{status:200,headers:{"content-type":"application/json"}});if(String(url)==="https://api.github.com/user/emails")return new Response(JSON.stringify([{email:"member@example.com",primary:true,verified:true}]),{status:200,headers:{"content-type":"application/json"}});throw new Error("Unexpected OAuth request");};
 const {request,server,dataFile}=await setup(t,{authUser:null,fetchImpl,env:{NODE_ENV:"test",QTDNS_AUTH_SECRET:"controlled-test-auth-secret-with-32-bytes",GITHUB_CLIENT_ID:"controlled-client-id",GITHUB_CLIENT_SECRET:"controlled-client-secret",GITHUB_CALLBACK_URL:"https://dns.lynli.me/api/v1/auth/code-host/callback",QTDNS_WEB_BASE_URL:"https://dns.lynli.me"}});
 await server.locals.mutate(st=>{st.users ||= {};st.users["email:member@example.com"]={userId:"email:member@example.com",accountStatus:"active",name:"Existing Member",email:"member@example.com",passwordHash:"preserve-this-account"};});
 const firstStart=await request("/api/v1/auth/code-host",{redirect:"manual"});assert.equal(firstStart.status,302);const firstCookies=firstStart.headers.getSetCookie?.()||[firstStart.headers.get("set-cookie")],firstStateCookie=firstCookies.find(value=>value?.startsWith("qtdns_oauth_state=")).split(";")[0];
 const rejected=await request("/api/v1/auth/code-host/callback?code=controlled-code&state=invalid",{redirect:"manual",headers:{cookie:firstStateCookie}});assert.equal(rejected.status,302);assert.match(rejected.headers.get("location"),/auth=expired/);
 const start=await request("/api/v1/auth/code-host",{redirect:"manual"});assert.equal(start.status,302);const authorization=new URL(start.headers.get("location"));assert.equal(authorization.hostname,"github.com");
 const cookies=start.headers.getSetCookie?.()||[start.headers.get("set-cookie")],stateCookie=cookies.find(value=>value?.startsWith("qtdns_oauth_state=")).split(";")[0],state=authorization.searchParams.get("state");
 const callback=await request("/api/v1/auth/code-host/callback?code=controlled-code&state="+encodeURIComponent(state),{redirect:"manual",headers:{cookie:stateCookie}});assert.equal(callback.status,302);assert.equal(callback.headers.get("location"),"https://dns.lynli.me/");
 const callbackCookies=callback.headers.getSetCookie?.()||[callback.headers.get("set-cookie")],sessionCookie=callbackCookies.join(",").match(/(?:^|,\s*)(qtdns_web_session=[^;,]*)/)[1];
 const session=await request("/api/v1/auth/session",{headers:{cookie:sessionCookie}});assert.equal((await session.json()).user.id,"email:member@example.com");
 const linkedState=JSON.parse(await fs.readFile(dataFile,"utf8")),linkedAccount=linkedState.users["email:member@example.com"];assert.equal(linkedAccount.githubId,"12345");assert.equal(linkedAccount.passwordHash,"preserve-this-account");assert.equal(linkedAccount.name,"Existing Member");
 assert.deepEqual(calls.map(call=>call.url),["https://github.com/login/oauth/access_token","https://api.github.com/user","https://api.github.com/user/emails"]);
 assert.ok(authorization.searchParams.get("scope").includes("user:email"));
 assert.equal(calls[0].options.body.includes("controlled-client-secret"),true);
 assert.equal((await request("/api/v1/points/redeem",json("POST",{}, {cookie:sessionCookie}))).status,403);
});

test("static site API deploys user-isolated HTML sites with real 20MB quota and version actions",async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-static-api-"));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const {request}=await setup(t,{env:{QTDNS_SITE_ROOT:path.join(dir,"public"),QTDNS_SITES_STATE_FILE:path.join(dir,"state.json")}});
 const created=await request("/api/v1/sites",json("POST",{name:"controlled-test",html:"<!doctype html><title>controlled</title><h1>ready</h1>"}));
 assert.equal(created.status,201);const data=await created.json();assert.equal(data.site.status,"deployed");assert.equal(data.site.author,"test");assert.match(data.site.url,/\/current\/$/);
 const own=await request("/api/v1/sites"),ownData=await own.json();assert.equal(ownData.items.length,1);assert.equal(ownData.quota.used,Buffer.byteLength("<!doctype html><title>controlled</title><h1>ready</h1>"));
 const foreign=await request("/api/v1/sites",{headers:{"x-test-user":"user-2"}});assert.equal((await foreign.json()).items.length,0);
 const content=await request(`/api/v1/sites/${data.site.id}/content`);assert.equal((await content.json()).html,"<!doctype html><title>controlled</title><h1>ready</h1>");
 const edit=await request(`/api/v1/sites/${data.site.id}/content`,json("PUT",{html:"<!doctype html><title>edited</title><h1>changed</h1>"}));assert.equal(edit.status,200);const editData=await edit.json();assert.equal(editData.site.deployments.length,2);
 const latest=await request(`/api/v1/sites/${data.site.id}`),latestData=await latest.json();assert.equal(latestData.site.deployments.length,2);
 const rollback=await request(`/api/v1/sites/${data.site.id}/rollback`,json("POST",{deploymentId:latestData.site.deployments[0].id}));assert.equal(rollback.status,200);assert.match(await fs.readFile(path.join(dir,"public",data.site.id,"current","index.html"),"utf8"),/ready/);
 const paused=await request(`/api/v1/sites/${data.site.id}/pause`,json("PATCH",{paused:true}));assert.equal((await paused.json()).site.status,"paused");const resumed=await request(`/api/v1/sites/${data.site.id}/pause`,json("PATCH",{paused:false}));assert.equal((await resumed.json()).site.status,"deployed");
 const deleted=await request(`/api/v1/sites/${data.site.id}`,{method:"DELETE"});assert.equal(deleted.status,200);assert.equal((await (await request("/api/v1/sites")).json()).items.length,0);
});
test("public static-site assets use a same-origin white-label proxy and reject path traversal",async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-static-public-"));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const {request}=await setup(t,{env:{QTDNS_SITE_ROOT:path.join(dir,"public"),QTDNS_SITES_STATE_FILE:path.join(dir,"state.json")}});
 const created=await request("/api/v1/sites",json("POST",{name:"public-proxy-test",html:"<!doctype html><title>proxy</title><h1>same origin</h1>"}));assert.equal(created.status,201);const site=(await created.json()).site;
 const url=new URL(site.url);assert.equal(url.origin,"https://dns.lynli.me");assert.match(url.pathname,new RegExp("^/api/v1/public/sites/"+site.id+"/current/$"));
 const served=await request(url.pathname);assert.equal(served.status,200);assert.match(served.headers.get("content-type"),/text\/html/);assert.match(await served.text(),/same origin/);
 const asset=await request("/api/v1/public/sites/"+site.id+"/current/index.html");assert.equal(asset.status,200);assert.match(await asset.text(),/same origin/);
 const traversal=await request("/api/v1/public/sites/"+site.id+"/current/%2e%2e%2f..%2fstate.json");assert.equal(traversal.status,404);
});

test("site domain verification stays pending until owned-domain DNS and HTTPS content both match",async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-site-domain-"));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const {request,server}=await setup(t,{env:{ENABLE_REAL_DNS_WRITE:"false",QTDNS_SITE_ROOT:path.join(dir,"public"),QTDNS_SITES_STATE_FILE:path.join(dir,"state.json")}});
 const created=await request("/api/v1/sites",json("POST",{name:"domain-check",html:"<h1>domain check</h1>",config:{domain:"site-test.invalid"}}));assert.equal(created.status,201);const site=(await created.json()).site;
 await server.locals.mutate(st=>{st.managedDomains["site-test.invalid"]={domain:"site-test.invalid",userId:"user-1",status:"active"};});
 const checked=await request(`/api/v1/sites/${site.id}/domain/verify`,json("POST",{}));assert.equal(checked.status,200);const result=(await checked.json()).result;assert.equal(result.status,"pending");assert.equal(result.dnsVerified,false);assert.equal(result.httpVerified,false);assert.deepEqual(result.records,[{type:"A",name:"site-test.invalid",value:"209.33.161.100",ttl:300}]);assert.equal(result.writeEnabled,false);
 const latest=await request(`/api/v1/sites/${site.id}`);assert.equal((await latest.json()).site.domainBinding.status,"pending");
});

test("static site API rejects over-quota content without creating a deployment",async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-static-quota-"));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const {request}=await setup(t,{env:{QTDNS_SITE_ROOT:path.join(dir,"public"),QTDNS_SITES_STATE_FILE:path.join(dir,"state.json")}});
 const tooLarge="x".repeat(20*1024*1024+1);const r=await request("/api/v1/sites",json("POST",{html:tooLarge}));assert.equal(r.status,413);assert.equal((await (await request("/api/v1/sites")).json()).items.length,0);
});

test("AI API proxies real provider responses, stores token usage and isolates user ledgers",async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-ai-api-"));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const fetchImpl=async(url,opts)=>{assert.match(String(url),/chat\/completions$/);assert.equal(opts.headers.Authorization,"Bearer controlled-test-key");return new Response(JSON.stringify({choices:[{message:{content:"测试欢迎语已生成。"}}],usage:{prompt_tokens:12,completion_tokens:8,total_tokens:20}}),{status:200,headers:{"content-type":"application/json"}});};
 const {request}=await setup(t,{env:{ENABLE_REAL_AI:"true",ZHIPU_API_KEY:"controlled-test-key",ZHIPU_API_BASE:"https://ai.example/v4",ZHIPU_MODEL:"test-model",AI_PRICE_PER_MILLION_TOKENS_USD:"0.5",QTDNS_AI_USAGE_STATE_FILE:path.join(dir,"usage.json")},fetchImpl});
 const call=await request("/api/v1/ai/chat",json("POST",{messages:[{role:"user",content:"写一句测试欢迎语"}]},{"Idempotency-Key":"ai-api-test-idempotency-0001"}));assert.equal(call.status,200);const result=await call.json();assert.equal(result.content,"测试欢迎语已生成。");assert.equal(result.usage.totalTokens,20);assert.equal(result.usage.costUsd,0.00001);
 const usage=await request("/api/v1/ai/usage"),u=await usage.json();assert.equal(u.enabled,true);assert.equal(u.usage.usedTokens,20);assert.equal(u.usage.costUsd,0.00001);
 const other=await request("/api/v1/ai/usage",{headers:{"x-test-user":"user-2"}});assert.equal((await other.json()).usage.usedTokens,0);
});
test("monitor API executes real probe modes and user-scoped alert acknowledgement and retry",async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-monitor-api-"));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 let httpStatus=503;
 const fetchImpl=async(url)=>String(url).startsWith("https://rdap.org/")?new Response("{}",{status:404}):new Response("{\"status\":\"ok\"}",{status:httpStatus,headers:{"content-type":"application/json"}});
 const {request}=await setup(t,{env:{QTDNS_MONITOR_STATE_FILE:path.join(dir,"monitor.json")},fetchImpl});
 const created=await request("/api/v1/monitoring",json("POST",{url:"https://dns.lynli.me/health",name:"平台健康检查",intervalMinutes:5,failureThreshold:1}));assert.equal(created.status,201);const item=(await created.json()).item;
 const checked=await request(`/api/v1/monitoring/${item.id}/check`,json("POST",{}));assert.equal(checked.status,200);const sample=(await checked.json()).sample;assert.equal(sample.httpStatus,503);assert.equal(sample.ok,false);assert.ok(sample.responseMs>=0);
 let report=await request(`/api/v1/monitoring/${item.id}/report`),rd=await report.json();assert.equal(rd.samples.length,1);assert.equal(rd.alerts[0].deliveryStatus,"failed");
 const alertId=rd.alerts[0].id;
 const forbidden=await request(`/api/v1/monitoring/alerts/${alertId}/ack`,{method:"POST",headers:{"x-test-user":"user-2"}});assert.equal(forbidden.status,404);
 const acknowledged=await request(`/api/v1/monitoring/alerts/${alertId}/ack`,json("POST",{}));assert.equal(acknowledged.status,200);assert.equal((await acknowledged.json()).alert.status,"acknowledged");
 const retried=await request(`/api/v1/monitoring/alerts/${alertId}/retry`,json("POST",{}));assert.equal(retried.status,200);assert.equal((await retried.json()).alert.deliveryStatus,"failed");
 httpStatus=200;
 const recovered=await request(`/api/v1/monitoring/${item.id}/check`,json("POST",{}));assert.equal((await recovered.json()).sample.ok,true);
 report=await request(`/api/v1/monitoring/${item.id}/report`);rd=await report.json();assert.equal(rd.samples.length,2);assert.equal(rd.alerts.find(x=>x.id===alertId).status,"resolved");assert.ok(rd.alerts.some(x=>x.eventType==="resolved"));
 const removed=await request(`/api/v1/monitoring/${item.id}`,{method:"DELETE"});assert.equal(removed.status,200);assert.equal((await (await request("/api/v1/monitoring")).json()).items.length,0);
});

test("isolated certificate staging route records test metadata without enabling production issuance",async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-acme-staging-test-"));t.after(()=>fs.rm(dir,{recursive:true,force:true}));let called=0;
 const sslStagingProvider={enabled:true,issue:async domain=>{called++;return {success:true,staging:true,domain,status:"issued",validTo:"2027-03-01T00:00:00.000Z",fingerprint256:"TEST-FINGERPRINT",issuer:"Staging CA",challengeType:"dns-01"};}};
 const {request,server}=await setup(t,{sslStagingProvider,env:{QTDNS_ACME_STAGING_RESULT_FILE:path.join(dir,"staging.json"),ENABLE_REAL_SSL_ISSUANCE:"false"}});
 await server.locals.mutate(st=>{st.managedDomains["dns.lynli.me"]={domain:"dns.lynli.me",userId:"user-1",status:"active"};});
 const r=await request("/api/v1/ssl/staging-test",json("POST",{domain:"dns.lynli.me"}));assert.equal(r.status,200);const d=await r.json();assert.equal(d.result.staging,true);assert.equal(d.result.status,"issued");assert.equal(called,1);assert.equal(JSON.parse(await fs.readFile(path.join(dir,"staging.json"),"utf8")).challengeType,"dns-01");
 const production=await request("/api/v1/ssl/certificates",json("POST",{domain:"dns.lynli.me"}));assert.equal(production.status,423);
});
test("public health response exposes no internal integration state",async t=>{
  const {request}=await setup(t);
  const r=await request("/health"),d=await r.json();
  assert.equal(r.status,200);assert.deepEqual(d,{status:"ok"});
  assert.doesNotMatch(JSON.stringify(d),/REAL|MOCK|Spaceship|unauthenticated|disabled/i);
});
test("mailbox capacity upgrade charges only incremental points and is idempotent",async t=>{
 const emailProvider=new EmailProvider({EMAIL_PROVIDER_MODE:"mock"});
 const {request,server}=await setup(t,{emailProvider});
 await server.locals.mutate(st=>{st.managedDomains["upgrade.example.com"]={domain:"upgrade.example.com",userId:"user-1",status:"active"};});
 let item=null;
 for(let i=0;i<5;i++){
  const created=await request("/api/v1/email/mailboxes",json("POST",{domain:"upgrade.example.com",prefix:"box"+i},{"Idempotency-Key":"upgrade-mailbox-create-"+String(i).padStart(4,"0")}));
  assert.equal(created.status,201);if(i===0)item=(await created.json()).item;
 }
 await server.locals.creditPoints("user-1",2500,"test_seed","upgrade-mailbox-points");
 const key="upgrade-capacity-idempotency-01";
 const upgrade=await request("/api/v1/email/mailboxes/"+item.id+"/upgrade",json("POST",{capacityBytes:5368709120},{"Idempotency-Key":key}));
 assert.equal(upgrade.status,200);
 const replay=await request("/api/v1/email/mailboxes/"+item.id+"/upgrade",json("POST",{capacityBytes:5368709120},{"Idempotency-Key":key}));
 assert.equal(replay.status,200);assert.equal((await replay.json()).replayed,true);
 const quota=await (await request("/api/v1/email/quota")).json();assert.equal(quota.capacityAssignedBytes,5452595200);assert.equal(quota.pointsBalance,0);
});

test("mailbox capacity extensions cost 500 points per GB-month and automatically expire",async t=>{
 const emailProvider=new EmailProvider({EMAIL_PROVIDER_MODE:"mock"});
 const {request,server}=await setup(t,{emailProvider});
 await server.locals.mutate(st=>{st.managedDomains["monthly-capacity.example.com"]={domain:"monthly-capacity.example.com",userId:"user-1",status:"active"};});
 await server.locals.creditPoints("user-1",500,"test_seed","monthly-capacity-points");
 const created=await request("/api/v1/email/mailboxes",json("POST",{domain:"monthly-capacity.example.com",prefix:"monthly"},{"Idempotency-Key":"monthly-capacity-create-0001"}));
 assert.equal(created.status,201);const item=(await created.json()).item;
 const upgrade=await request("/api/v1/email/mailboxes/"+item.id+"/upgrade",json("POST",{capacityBytes:1073741824},{"Idempotency-Key":"monthly-capacity-upgrade-0001"}));
 assert.equal(upgrade.status,200);const upgraded=(await upgrade.json()).result;assert.ok(upgraded.capacityExpiresAt);assert.equal(upgraded.termDays,30);
 const q=await (await request("/api/v1/email/quota")).json();assert.equal(q.pointsBalance,0);
 await server.locals.mutate(st=>{st.managed.mailboxes[item.id].capacityExpiresAt=new Date(Date.now()-1000).toISOString();});
 const sweep=await server.locals.sweepMailQuotaExpirations();assert.equal(sweep.reverted,1);
 const q2=await (await request("/api/v1/email/quota")).json();assert.equal(q2.capacityAssignedBytes,20971520);
});

test("mail quota enforces five shared mailbox and alias slots, charges extra slots idempotently, and isolates users",async t=>{
  const emailProvider=new EmailProvider({EMAIL_PROVIDER_MODE:"mock"});
  const {request,server}=await setup(t,{emailProvider});
  await server.locals.mutate(st=>{st.managedDomains["mail-quota.example.com"]={domain:"mail-quota.example.com",userId:"user-1",status:"active"};st.managedDomains["mail-quota-user2.example.com"]={domain:"mail-quota-user2.example.com",userId:"user-2",status:"active"};});
  for(let i=0;i<4;i++){
    const r=await request("/api/v1/email/mailboxes",json("POST",{domain:"mail-quota.example.com",prefix:"box"+i},{"Idempotency-Key":"mail-quota-slot-"+String(i).padStart(8,"0")}));
    assert.equal(r.status,201);
  }
  const alias=await request("/api/v1/mail-routes",json("POST",{domain:"mail-quota.example.com",alias:"contact",target:"target@example.net"},{"Idempotency-Key":"mail-quota-alias-00000001"}));
  assert.equal(alias.status,201);
  const sixth=await request("/api/v1/email/mailboxes",json("POST",{domain:"mail-quota.example.com",prefix:"box5"},{"Idempotency-Key":"mail-quota-slot-00000005"}));
  assert.equal(sixth.status,409);assert.equal((await sixth.json()).requiredPoints,500);
  await server.locals.creditPoints("user-1",500,"test_seed","mail-quota-seed-points");
  const sixthPaid=await request("/api/v1/email/mailboxes",json("POST",{domain:"mail-quota.example.com",prefix:"box5"},{"Idempotency-Key":"mail-quota-slot-00000006"}));
  assert.equal(sixthPaid.status,201);
  const replay=await request("/api/v1/email/mailboxes",json("POST",{domain:"mail-quota.example.com",prefix:"box5"},{"Idempotency-Key":"mail-quota-slot-00000006"}));
  assert.equal(replay.status,200);
  const quota=await request("/api/v1/email/quota");const q=await quota.json();
  assert.equal(q.usedSlots,6);assert.equal(q.mailboxes,5);assert.equal(q.aliases,1);assert.equal(q.slotLimit,5);assert.equal(q.pointsBalance,0);
  const other=await request("/api/v1/email/quota",{headers:{"x-test-user":"user-2"}});
  assert.equal((await other.json()).usedSlots,0);
});

test("mailbox and alias records share five slots and an extra alias requires points",async t=>{
 const emailProvider=new EmailProvider({EMAIL_PROVIDER_MODE:"mock"});
 const {request,server}=await setup(t,{emailProvider});
 await server.locals.mutate(st=>{st.managedDomains["shared-quota.example.com"]={domain:"shared-quota.example.com",userId:"user-1",status:"active"};});
 for(let i=0;i<4;i++){
  const r=await request("/api/v1/email/mailboxes",json("POST",{domain:"shared-quota.example.com",prefix:"box"+i},{"Idempotency-Key":"shared-box-slot-"+String(i).padStart(8,"0")}));
  assert.equal(r.status,201);
 }
 const alias=await request("/api/v1/mail-routes",json("POST",{domain:"shared-quota.example.com",alias:"info",target:"target@example.net"},{"Idempotency-Key":"shared-alias-slot-00001"}));
 assert.equal(alias.status,201);
 const denied=await request("/api/v1/mail-routes",json("POST",{domain:"shared-quota.example.com",alias:"sales",target:"target@example.net"},{"Idempotency-Key":"shared-alias-slot-00002"}));
 assert.equal(denied.status,409);assert.equal((await denied.json()).requiredPoints,500);
 await server.locals.creditPoints("user-1",500,"test_seed","shared-alias-points");
 const allowed=await request("/api/v1/mail-routes",json("POST",{domain:"shared-quota.example.com",alias:"sales",target:"target@example.net"},{"Idempotency-Key":"shared-alias-slot-00003"}));
 assert.equal(allowed.status,201);
 const quota=await (await request("/api/v1/email/quota")).json();assert.equal(quota.usedSlots,6);assert.equal(quota.mailboxes,4);assert.equal(quota.aliases,2);
});

test("mailbox and alias share the same five-slot allowance",async t=>{
 const emailProvider=new EmailProvider({EMAIL_PROVIDER_MODE:"mock"});
 const {request,server}=await setup(t,{emailProvider});
 await server.locals.mutate(st=>{st.managedDomains["mixed-quota.example.com"]={domain:"mixed-quota.example.com",userId:"user-1",status:"active"};});
 for(let i=0;i<4;i++){
  const r=await request("/api/v1/email/mailboxes",json("POST",{domain:"mixed-quota.example.com",prefix:"box"+i},{"Idempotency-Key":"mixed-mail-slot-"+String(i).padStart(8,"0")}));
  assert.equal(r.status,201);
 }
 const alias=await request("/api/v1/mail-routes",json("POST",{domain:"mixed-quota.example.com",alias:"contact",target:"target@example.net"},{"Idempotency-Key":"mixed-alias-slot-000001"}));
 assert.equal(alias.status,201);
 const blocked=await request("/api/v1/email/mailboxes",json("POST",{domain:"mixed-quota.example.com",prefix:"sixth"},{"Idempotency-Key":"mixed-mail-slot-0000005"}));
 assert.equal(blocked.status,409);
 const quota=await (await request("/api/v1/email/quota")).json();
 assert.equal(quota.usedSlots,5);assert.equal(quota.mailboxes,4);assert.equal(quota.aliases,1);
});

test("mail quota charges extra capacity in points and uses a 20 MB default",async t=>{
  const emailProvider=new EmailProvider({EMAIL_PROVIDER_MODE:"mock"});
  const {request,server}=await setup(t,{emailProvider});
  await server.locals.mutate(st=>{st.managedDomains["capacity.example.com"]={domain:"capacity.example.com",userId:"user-1",status:"active"};});
  await server.locals.creditPoints("user-1",2500,"test_seed","capacity-seed-points");
  const r=await request("/api/v1/email/mailboxes",json("POST",{domain:"capacity.example.com",prefix:"large",capacityBytes:5368709120},{"Idempotency-Key":"mail-capacity-idempotency-01"}));
  assert.equal(r.status,201);assert.equal((await r.json()).item.capacityBytes,5368709120);
  const q=await (await request("/api/v1/email/quota")).json();
  assert.equal(q.capacityAssignedBytes,5368709120);assert.equal(q.pointsBalance,0);
});

test("availability and account domain list work against Mock provider",async t=>{
  const {request}=await setup(t);
  const a=await request("/api/v1/domains/availability",json("POST",{domain:"available-test.com"}));
  assert.equal(a.status,200);assert.equal((await a.json()).available,true);
  const l=await request("/api/v1/domains");
  assert.equal(l.status,200);assert.ok(Array.isArray((await l.json()).domains));
});
test("single-domain availability route calls the documented GET provider endpoint",async t=>{
  let requested="";
  const provider={mode:"REAL",checkSingleAvailability:async domain=>{requested=domain;return {data:{domain,result:"available"}};}};
  const {request}=await setup(t,{provider});
  const r=await request("/api/v1/domains/single-domain-test.com/availability");
  const data=await r.json();
  assert.equal(r.status,200);assert.equal(requested,"single-domain-test.com");assert.equal(data.available,true,JSON.stringify(data));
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
  const other=await request("/api/v1/orders",json("POST",{domain:"idempotent-test.com",years:1,quoteId},{"Idempotency-Key":"same-idempotency-key-00001","x-test-user":"12345678"}));
  assert.equal(other.status,409);
});
test("subdomain claim is one-time, user-bound and creates mock DNS",async t=>{
  const {request}=await setup(t);
  await doCheckin(request);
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
  const {request,server,dataFile}=await setup(t);
  await request("/api/v1/domains");await server.locals.mutate(st=>{st.managedDomains["example.com"]={domain:"example.com",userId:"user-1",status:"active"};});
  const items=[{id:"r1",type:"A",name:"@",address:"192.0.2.20",ttl:300},{id:"r2",type:"TXT",name:"_verify",text:"hello",ttl:300}];
  const put=await request("/api/v1/domains/example.com/dns-records",json("PUT",{items}));
  assert.equal(put.status,200);
  const get=await request("/api/v1/domains/example.com/dns-records");
  assert.equal((await get.json()).items.length,2);
  const other=await request("/api/v1/domains/example.com/dns-records",{headers:{"x-test-user":"12345678"}});assert.equal(other.status,404);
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
  await doCheckin(request);
  const token=(await (await request("/api/v1/subdomains/token")).json()).claimToken;
  const r=await request("/api/v1/subdomains/claims",json("POST",{domain:"notify.lynli.me",claimToken:token},{"Idempotency-Key":"notify-claim-idempotency-001"}));
  assert.equal(r.status,201);
  await server.locals.notifyWorker();
  assert.equal(sent.length,3);
  assert.match(sent[0].url,/sendMessage$/);
  assert.equal(String(sent[0].body.chat_id),"10000981331");
  assert.ok(sent.some(x=>String(x.body.chat_id)==="user-1"));
  const state=JSON.parse(await fs.readFile(server.locals.dataFile,"utf8"));
  assert.ok(state.notifications.every(x=>x.status==="sent"));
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
  await doCheckin(request);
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
  assert.equal(calls[0].headers["X-Api-Key"],"test-key");
  assert.equal(calls[0].headers["X-Api-Secret"],"test-secret");
});

test("Spaceship registration, pricing and DNS provider methods use documented endpoints",async()=>{
  const {SpaceshipProvider}=require("./spaceship");
  const calls=[];
  const fakeFetch=async(url,opts)=>{
    calls.push({url,method:opts.method,body:opts.body?JSON.parse(opts.body):null});
    if(url.endsWith("/domains/pricing/query"))return new Response(JSON.stringify({domains:[{domain:"priced.example",priceClass:"standard",prices:{register:[{period:{value:1,unit:"y"},priceInDefaultCurrency:{finalPrice:{amount:"12.50",currency:"USD"}}}]}}]}),{status:200});
    if(url.endsWith("/domains/available"))return new Response(JSON.stringify({domains:[{domain:"priced.example",result:"available"}]}),{status:200});
    if(url.endsWith("/domains/priced.example/available"))return new Response(JSON.stringify({domain:"priced.example",result:"available"}),{status:200});
    if(url.endsWith("/domains/priced.example"))return new Response("",{status:202,headers:{"spaceship-async-operationid":"op123"}});
    return new Response(null,{status:204});
  };
  const provider=new SpaceshipProvider({SPACESHIP_API_KEY:"k",SPACESHIP_API_SECRET:"s",ENABLE_REAL_PURCHASE:"true",ENABLE_REAL_DNS_WRITE:"true"},fakeFetch);
  const quote=await provider.getPrice("priced.example",1);
  assert.equal(quote.amount,12.5);assert.equal(quote.currency,"USD");
  const reg=await provider.registerDomain("priced.example",{autoRenew:false,years:1,privacyProtection:{level:"high",userConsent:true},contacts:{registrant:"r",admin:"a",tech:"t",billing:"b"}});
  assert.equal(reg.operationId,"op123");
  await provider.listDnsRecords("priced.example",100,0);
  await provider.checkSingleAvailability("priced.example");
  await provider.writeDnsRecords("priced.example",[{type:"A",name:"@",address:"192.0.2.1",ttl:300}]);
  await provider.deleteDnsRecords("priced.example",[{type:"A",name:"@",address:"192.0.2.1"}]);
  assert.ok(calls.some(x=>x.method==="GET"&&x.url.endsWith("/domains/priced.example/available")));
  assert.ok(calls.some(x=>x.method==="PUT"&&x.url.endsWith("/dns/records/priced.example")));
  assert.ok(calls.some(x=>x.method==="DELETE"&&x.url.endsWith("/dns/records/priced.example")));
});


test("Spaceship transfer auth-code and domain-info methods use documented read endpoints",async()=>{
 const calls=[];const provider=new (require("./spaceship").SpaceshipProvider)({SPACESHIP_API_KEY:"key",SPACESHIP_API_SECRET:"secret"},async(url,options)=>{calls.push({url,options});return new Response(JSON.stringify(url.endsWith("auth-code")?{authCode:"code-value",expires:"2030-01-01T00:00:00.000Z"}:{domain:"example.com",eppStatuses:["ok"]}),{status:200,headers:{"content-type":"application/json"}});});
 const info=await provider.getDomainInfo("example.com");const code=await provider.getDomainAuthCode("example.com");
 assert.equal(info.data.domain,"example.com");assert.equal(code.data.authCode,"code-value");
 assert.ok(calls[0].url.endsWith("/domains/example.com"));assert.ok(calls[1].url.endsWith("/domains/example.com/transfer/auth-code"));
 assert.equal(calls.every(x=>x.options.method==="GET"),true);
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
  const {request}=await setup(t,{provider,env:{ENABLE_REAL_PURCHASE:"true",SPACESHIP_CONTACT_REGISTRANT:"contact-reg-123456789012345678901",SPACESHIP_CONTACT_ADMIN:"contact-adm-123456789012345678901",SPACESHIP_CONTACT_TECH:"contact-tec-123456789012345678901",SPACESHIP_CONTACT_BILLING:"contact-bil-123456789012345678901"}});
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
  assert.equal(body.serviceStatus,"temporarily_unavailable");
  assert.equal(body.domains.length,0);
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

test("real purchase has no fixed per-order or daily USD caps while purchase switch remains explicit",async t=>{
  let submitted=0;
  const provider={mode:"REAL",configured:true,async listDomains(){return {data:{items:[],total:0}}},async checkAvailability(domains){return {data:{domains:domains.map(domain=>({domain,result:"available"}))}}},async getPrice(){return {amount:500,currency:"USD"}},async registerDomain(){submitted++;return {operationId:"mock-unlimited-op"}},async getAsyncOperation(){return {data:{status:"pending"}}}};
  const {request}=await setup(t,{provider,env:{ENABLE_REAL_PURCHASE:"true",}});
  const first=await createQuoted(request,"limit-one.example","limit-idempotency-key-00001");
  const second=await createQuoted(request,"limit-two.example","limit-idempotency-key-00002");
  assert.equal((await request("/api/v1/orders/"+first.id+"/confirm",json("POST",{}))).status,202);
  assert.equal((await request("/api/v1/orders/"+second.id+"/confirm",json("POST",{}))).status,202);
  assert.equal(submitted,2);
});

test("non-automated compute service applications are disabled",async t=>{
  const {request}=await setup(t);
  const created=await request("/api/v1/managed",json("POST",{kind:"instances",title:"legacy service request",payload:{service:"vps"}}));
  assert.equal(created.status,410);assert.equal((await created.json()).code,"SERVICE_REMOVED");
});

test("legacy domain service-application route is disabled and cannot create manual queue entries",async t=>{
 const {request}=await setup(t);
 const r=await request("/api/v1/domains/example.com/actions",json("POST",{action:"renew",payload:{details:"request"}}));assert.equal(r.status,410);
});

test("MX and SRV records are accepted while invalid SRV records are rejected",async t=>{
  const {request,server}=await setup(t);
  await request("/api/v1/domains");await server.locals.mutate(st=>{st.managedDomains["example.com"]={domain:"example.com",userId:"user-1",status:"active"};});
  const valid=[{type:"MX",name:"@",address:"mail.example.com",ttl:3600,priority:10},{type:"SRV",name:"_sip._tcp",address:"10 5 5060 sip.example.com",ttl:3600}];
  const ok=await request("/api/v1/domains/example.com/dns-records",json("PUT",{items:valid}));
  assert.equal(ok.status,200);
  const bad=await request("/api/v1/domains/example.com/dns-records",json("PUT",{items:[{type:"SRV",name:"_sip._tcp",address:"invalid",ttl:300}]}));
  assert.equal(bad.status,400);
});

test("legacy managed update endpoints are disabled",async t=>{
 const {request}=await setup(t);
 const r=await request("/api/v1/managed/old-record",json("PUT",{kind:"tickets",payload:{status:"closed"}}));assert.equal(r.status,410);
});


test("real-mode subdomain claims remain queued when DNS writes are disabled",async t=>{
  const provider={mode:"REAL",configured:false};
  const {request}=await setup(t,{provider,env:{ENABLE_REAL_DNS_WRITE:"false"}});
  await doCheckin(request);
  const token=(await (await request("/api/v1/subdomains/token")).json()).claimToken;
  const r=await request("/api/v1/subdomains/claims",json("POST",{domain:"queued.lynli.me",claimToken:token},{"Idempotency-Key":"queued-subdomain-claim-0001"}));
  assert.equal(r.status,201);
  const body=await r.json();assert.equal(body.dnsPending,true);assert.equal(body.dnsAutoCreated,false);assert.equal(body.claim.status,"pending_dns");
});

test("legacy generic domain action endpoint cannot accept credentials or create records",async t=>{
 const {request}=await setup(t);
 const r=await request("/api/v1/domains/example.com/actions",json("POST",{action:"transfer_in",payload:{authCode:"PLAINTEXT-SECRET-123"}}));assert.equal(r.status,410);
});

test("admin whitelist bypasses membership and six free pools persist without becoming owned domains",async t=>{
  const configured=["shuji.cc.cd","xiaochu.de5.net","lynli.kz.ci","mtproxy.de5.net","socks5.kz.ci","lynli.de5.net"];
  const expected=["lynli.kz.ci","mtproxy.de5.net","socks5.kz.ci","lynli.de5.net","aisou.ccwu.cc","aisou.cc.cd","aisou.us.ci","aisou.bot.cd","aisou.new.tg"];
  const {request,dataFile}=await setup(t,{freeSubdomainSuffixes:configured,authUser:()=>({id:"14051706",name:"晴天",username:"nannan555"}),membershipCheck:async()=>{throw new Error("membership should not be called");}});
  const auth=await request("/api/safew/auth",json("POST",{initData:"test"}));
  assert.equal(auth.status,200);assert.equal((await auth.json()).membership.adminWhitelist,true);
  const pools=await request("/api/v1/subdomains/options"),poolBody=await pools.json();
  assert.deepEqual(poolBody.suffixes,expected.map(x=>"."+x));
  const domains=await request("/api/v1/domains"),body=await domains.json();
  assert.equal(domains.status,200);assert.equal(body.domains.length,0);
  const claims=await request("/api/v1/subdomains/claims");assert.equal((await claims.json()).claims.length,0);
  const check=await request("/api/v1/subdomains/check?prefix=alice&suffix=.aisou.ccwu.cc");
  assert.equal((await check.json()).available,true);
  const reserved=await request("/api/v1/subdomains/check?prefix=admin&suffix=.aisou.ccwu.cc");
  assert.equal((await reserved.json()).available,false);
  const token=(await (await request("/api/v1/subdomains/token")).json()).claimToken;
  const created=await request("/api/v1/subdomains/claims",json("POST",{domain:"alice.aisou.ccwu.cc",claimToken:token},{"Idempotency-Key":"admin-pool-claim-idempotency-01"}));
  assert.equal(created.status,201);
  const after=await request("/api/v1/domains"),afterBody=await after.json();
  assert.deepEqual(afterBody.domains.map(x=>x.domain),["alice.aisou.ccwu.cc"]);
  const adminPools=await request("/api/v1/admin/subdomains/pools");assert.equal(adminPools.status,200);
  const toggled=await request("/api/v1/admin/subdomains/pools",json("PUT",{pools:[{suffix:"aisou.ccwu.cc",enabled:false}]}));assert.equal(toggled.status,200);
  const unavailable=await request("/api/v1/subdomains/check?prefix=bob&suffix=.aisou.ccwu.cc");assert.equal((await unavailable.json()).available,false);
  const persisted=JSON.parse(await fs.readFile(dataFile,"utf8"));
  assert.equal(Object.keys(persisted.managedDomains).length,0);
  assert.equal(persisted.subdomainPools.length,11);
  assert.equal(persisted.subdomainPools.find(x=>x.suffix===".shuji.cc.cd").enabled,false);
});

test("non-admin cannot manage free subdomain pool switches",async t=>{
  const {request}=await setup(t);
  const r=await request("/api/v1/admin/subdomains/pools",json("PUT",{pools:[{suffix:"lynli.me",enabled:false}]}));
  assert.equal(r.status,403);
});

test("account overview shows internal ledger assets and no fixed USD caps",async t=>{
  const {request}=await setup(t,{env:{}});
  const r=await request("/api/v1/account/balance"),d=await r.json();
  assert.equal(r.status,200);assert.equal(d.walletBalance,0);assert.equal(d.points,0);assert.equal(d.claimCredits,0);assert.equal(d.upstreamBalance.status,"unavailable");
});
test("account overview explicitly reports upstream 401 without blocking internal assets",async t=>{
  const provider={mode:"REAL",configured:true,selfTest:{httpStatus:401},listDomains:async()=>{throw Object.assign(new Error("unauthorized"),{status:401});}};
  const {request}=await setup(t,{provider});
  const r=await request("/api/v1/account/balance"),d=await r.json();
  assert.equal(r.status,200);assert.equal(d.upstreamBalance.status,"unauthenticated");assert.equal(d.upstreamBalance.message,"查询服务暂不可用，请稍后重试。");assert.equal(d.walletBalance,0);
});
test("browse mode remains available but group benefit operations are server-blocked",async t=>{
  const {request}=await setup(t,{membershipCheck:async()=>({verified:false,status:"not_member",groups:[]})});
  assert.equal((await request("/api/v1/domains")).status,200);
  assert.equal((await request("/api/v1/subdomains/options")).status,200);
  assert.equal((await request("/api/v1/subdomains/token")).status,403);
});
test("ordinary account, order, DNS and internal-application endpoints do not call membership verification",async t=>{
  let checks=0;const {request,server}=await setup(t,{membershipCheck:async()=>{checks++;return {verified:false,status:"not_member",groups:[]};}});
  assert.equal((await request("/api/v1/domains")).status,200);
  assert.equal((await request("/api/v1/orders")).status,200);
  assert.equal((await request("/api/v1/account/balance")).status,200);
  const queued=await request("/api/v1/managed",json("POST",{kind:"instances",title:"legacy request",payload:{service:"vpn"}}));assert.equal(queued.status,410);
  await server.locals.mutate(st=>{st.claims["owned.lynli.me"]={domain:"owned.lynli.me",userId:"user-1",status:"active"};});
  const dns=await request("/api/v1/domains/owned.lynli.me/dns-records",json("PUT",{items:[{type:"A",name:"@",address:"192.0.2.22",ttl:300}]}));assert.equal(dns.status,200);
  assert.equal(checks,0);
  const auth=await request("/api/safew/auth",json("POST",{initData:"ignored"}));assert.equal(auth.status,200);assert.equal(checks,1);
  const token=await request("/api/v1/subdomains/token");assert.equal(token.status,403);assert.equal(checks,2);
});
test("group verification failure does not block account reads or internal queues but blocks purchases and claims",async t=>{
  let checks=0;const {request}=await setup(t,{membershipCheck:async()=>{checks++;throw Object.assign(new Error("upstream unavailable"),{status:503});}});
  assert.equal((await request("/api/v1/account/overview")).status,200);
  assert.equal((await request("/api/v1/orders")).status,200);
  assert.equal((await request("/api/v1/managed",json("POST",{kind:"tickets",title:"服务咨询"}))).status,410);
  assert.equal((await request("/api/v1/orders/quote",json("POST",{domain:"blocked-by-membership.example",years:1}))).status,403);
  assert.equal(checks,1);
});
test("legacy qualification counters migrate once into the durable qualification ledger",async t=>{
  const {request,dataFile}=await setup(t);
  await fs.writeFile(dataFile,JSON.stringify({users:{"user-1":{userId:"user-1",claimCredits:2}},claims:{},managedDomains:{},orders:{},walletLedger:[],pointsLedger:[],checkins:{},inviteBindings:{},inviteRewards:{}}));
  const first=await request("/api/v1/account/balance"),d=await first.json();assert.equal(d.claimCredits,2);
  const migrated=JSON.parse(await fs.readFile(dataFile,"utf8"));assert.equal(migrated.qualificationLedger.filter(x=>x.key==="migration-opening:user-1").length,1);
  await request("/api/v1/account/balance");const again=JSON.parse(await fs.readFile(dataFile,"utf8"));assert.equal(again.qualificationLedger.filter(x=>x.key==="migration-opening:user-1").length,1);
});
test("account balance reads real wallet ledger entries and reports upstream authentication separately",async t=>{
  const provider={mode:"REAL",selfTest:{httpStatus:401},listDomains:async()=>{throw Object.assign(new Error("unauthorized"),{status:401});}};
  const {request,server}=await setup(t,{provider});server.locals.provider.selfTest={httpStatus:401};
  await server.locals.mutate(st=>{st.orders.o1={id:"o1",userId:"user-1",currency:"USD"};st.walletLedger.push({id:"w1",userId:"user-1",orderId:"o1",amount:12.5,reason:"invite_cashback_5_percent"});st.orders.o2={id:"o2",userId:"user-1",currency:"CNY"};st.walletLedger.push({id:"w2",userId:"user-1",orderId:"o2",amount:8,reason:"invite_cashback_5_percent"});});
  const r=await request("/api/v1/account/balance"),d=await r.json();assert.equal(r.status,200);assert.deepEqual(d.walletBalances,[{currency:"USD",amount:12.5},{currency:"CNY",amount:8}]);assert.equal(d.internalBalance.source,"walletLedger");assert.equal(d.upstreamBalance.status,"unauthenticated");
});
test("group check-in awards ten points once per day only in the official group",async t=>{
  const {request,server}=await setup(t);
  await doCheckin(request,"user-7");await doCheckin(request,"user-7");
  await request("/api/v1/bot/webhook",json("POST",{message:{text:"/checkin",from:{id:"user-7"},chat:{id:999,type:"private"}}},{"x-telegram-bot-api-secret-token":"test-secret"}));
  const data=JSON.parse(await fs.readFile(server.locals.dataFile,"utf8"));
  assert.equal(data.pointsLedger.filter(x=>x.userId==="user-7").reduce((n,x)=>n+x.amount,0),10);
  assert.equal(data.users["user-7"].claimCredits,1);assert.equal(data.qualificationLedger.filter(x=>x.userId==="user-7"&&x.reason==="first_group_checkin").length,1);
});

test("points redemption creates one durable entitlement and prevents duplicate deduction",async t=>{
  const {request,dataFile,server}=await setup(t);await doCheckin(request);await server.locals.creditPoints("user-1",990,"test_seed","seed-points-key");
  const key="redeem-90-days-idempotency";
  const first=await request("/api/v1/points/redeem",json("POST",{days:90},{"Idempotency-Key":key}));assert.equal(first.status,201);
  const replay=await request("/api/v1/points/redeem",json("POST",{days:90},{"Idempotency-Key":key}));assert.equal(replay.status,200);
  const second=await request("/api/v1/points/redeem",json("POST",{days:180},{"Idempotency-Key":"redeem-180-days-idempotency"}));assert.equal(second.status,201);
  const after=JSON.parse(await fs.readFile(dataFile,"utf8"));assert.equal(after.users["user-1"].claimCredits,3);assert.deepEqual(after.users["user-1"].entitlements.map(x=>x.days),[90,180]);assert.equal(after.pointsLedger.filter(x=>x.key==="user-1:"+key).length,1);assert.equal(after.qualificationLedger.filter(x=>x.userId==="user-1"&&x.amount===1).length,3);
  const token90=(await (await request("/api/v1/subdomains/token")).json()).claimToken;const c90=await request("/api/v1/subdomains/claims",json("POST",{domain:"redeem90.lynli.me",claimToken:token90},{"Idempotency-Key":"redeem-claim-90-idempotency"}));assert.equal((await c90.json()).claim.durationDays,90);
  const token180=(await (await request("/api/v1/subdomains/token")).json()).claimToken;const c180=await request("/api/v1/subdomains/claims",json("POST",{domain:"redeem180.lynli.me",claimToken:token180},{"Idempotency-Key":"redeem-claim-180-idempotency"}));assert.equal((await c180.json()).claim.durationDays,180);
  const final=JSON.parse(await fs.readFile(dataFile,"utf8"));assert.equal(final.qualificationLedger.filter(x=>x.userId==="user-1"&&x.amount===-1).length,2);assert.equal(final.users["user-1"].claimCredits,1);
});
test("invite binding is permanent, active check-ins qualify referrals after delay and 10/15/20 milestones award credits",async t=>{
  const {request,dataFile,server}=await setup(t);
  for(let i=1;i<=20;i++){const id=String(20000+i);const bind=await request("/api/v1/invites/bind",json("POST",{code:"9001"},{"x-test-user":id,"x-forwarded-for":"198.51.100."+i,"x-device-id":"device-"+i}));assert.equal(bind.status,201);await doCheckin(request,id);}
  let pending=JSON.parse(await fs.readFile(dataFile,"utf8"));assert.equal(Object.values(pending.inviteBindings).filter(x=>x.status==="pending_settlement").length,20);assert.equal(Object.values(pending.inviteBindings).filter(x=>x.status==="qualified").length,0);
  await server.locals.mutate(st=>{for(const x of Object.values(st.inviteBindings))x.settleAfter=Date.now()-1000;});await server.locals.sweepInviteSettlements();
  const data=JSON.parse(await fs.readFile(dataFile,"utf8"));assert.equal(Object.values(data.inviteBindings).filter(x=>x.status==="qualified").length,20);assert.equal(data.users["9001"].claimCredits,12);
  const duplicate=await request("/api/v1/invites/bind",json("POST",{code:"9002"},{"x-test-user":"20001","x-forwarded-for":"203.0.113.1"}));assert.equal(duplicate.status,409);
});
test("five qualified referrals earn exactly five percent of settled downstream orders",async t=>{
  const {request,server,dataFile}=await setup(t);
  for(let i=1;i<=5;i++){const id=String(30000+i);await request("/api/v1/invites/bind",json("POST",{code:"9100"},{"x-test-user":id,"x-forwarded-for":"203.0.113."+i,"x-device-id":"cash-device-"+i}));await doCheckin(request,id);}
  await server.locals.mutate(st=>{for(const x of Object.values(st.inviteBindings))x.settleAfter=Date.now()-1000;});await server.locals.sweepInviteSettlements();
  await server.locals.mutate(st=>{st.orders["paid-order"]={id:"paid-order",userId:"30001",domain:"paid.example",amount:100,paymentStatus:"settled",status:"succeeded"};});
  await server.locals.creditInviteCashback("paid-order");await server.locals.creditInviteCashback("paid-order");
  const data=JSON.parse(await fs.readFile(dataFile,"utf8"));const credits=data.walletLedger.filter(x=>x.userId==="9100");assert.equal(credits.length,1);assert.equal(credits[0].amount,5);
});
test("shared IP or device referrals are risk reviewed and do not qualify",async t=>{
  const {request,dataFile}=await setup(t);
  await request("/api/v1/invites/bind",json("POST",{code:"9001"},{"x-test-user":"21001","x-forwarded-for":"198.51.100.1","x-device-id":"same-device"}));
  await request("/api/v1/invites/bind",json("POST",{code:"9001"},{"x-test-user":"21002","x-forwarded-for":"198.51.100.1","x-device-id":"same-device"}));
  await doCheckin(request,"21002");const data=JSON.parse(await fs.readFile(dataFile,"utf8"));assert.equal(data.inviteBindings["21002"].status,"risk_review");
});
test("invite daily cap blocks excess bindings and settlement revokes referrals that leave",async t=>{
  const {request,dataFile,server}=await setup(t,{env:{QTDNS_INVITE_DAILY_LIMIT:"2"}});
  for(let i=1;i<=2;i++){const id=String(41000+i);assert.equal((await request("/api/v1/invites/bind",json("POST",{code:"9200"},{"x-test-user":id,"x-forwarded-for":"192.0.2."+i,"x-device-id":"daily-"+i}))).status,201);}
  const capped=await request("/api/v1/invites/bind",json("POST",{code:"9200"},{"x-test-user":"41003","x-forwarded-for":"192.0.2.3","x-device-id":"daily-3"}));assert.equal(capped.status,429);
  await doCheckin(request,"41001");await server.locals.mutate(st=>{st.inviteBindings["41001"].settleAfter=Date.now()-1000;});
  await server.locals.handleBotUpdate({chat_member:{chat:{id:10000981331},new_chat_member:{user:{id:41001,is_bot:false},status:"left"}}});
  const state=JSON.parse(await fs.readFile(dataFile,"utf8"));assert.equal(state.inviteBindings["41001"].status,"revoked");
});
test("bot referrals are risk reviewed and settled rewards reverse on membership loss",async t=>{
  const {request,dataFile,server}=await setup(t);
  await server.locals.handleBotUpdate({chat_member:{chat:{id:10000981331},new_chat_member:{user:{id:51001,is_bot:true},status:"member"}}});
  const bot=await request("/api/v1/invites/bind",json("POST",{code:"9300"},{"x-test-user":"51001","x-forwarded-for":"198.51.100.51","x-device-id":"bot-device"}));
  assert.equal(bot.status,201);
  let state=JSON.parse(await fs.readFile(dataFile,"utf8"));assert.equal(state.inviteBindings["51001"].status,"risk_review");
  for(let i=1;i<=5;i++){const id=String(52000+i);await request("/api/v1/invites/bind",json("POST",{code:"9400"},{"x-test-user":id,"x-forwarded-for":"203.0.113."+i,"x-device-id":"rollback-"+i}));await doCheckin(request,id);}
  await server.locals.mutate(st=>{for(const x of Object.values(st.inviteBindings))if(x.inviterId==="9400")x.settleAfter=Date.now()-1000;st.orders["cashback-reversal-test"]={id:"cashback-reversal-test",userId:"52001",amount:100,currency:"USD",paymentStatus:"settled"};});
  await server.locals.sweepInviteSettlements();await server.locals.creditInviteCashback("cashback-reversal-test");
  await server.locals.handleBotUpdate({chat_member:{chat:{id:10000981331},new_chat_member:{user:{id:52001,is_bot:false},status:"left"}}});
  state=JSON.parse(await fs.readFile(dataFile,"utf8"));
  assert.equal(state.inviteBindings["52001"].status,"revoked");
  assert.equal(state.walletLedger.filter(x=>x.userId==="9400").reduce((n,x)=>n+x.amount,0),0);
  assert.equal(state.walletLedger.filter(x=>x.reason==="invite_cashback_reversal").length,1);
});
test("membership sweep upgrades domain tenure and freezes then reclaims after 24 hours",async t=>{
  let verified=true;const fetchImpl=async()=>new Response(JSON.stringify({ok:true,result:{message_id:1}}),{status:200});
  const {request,dataFile,server}=await setup(t,{disableWorker:false,env:{QTDNS_BOT_TOKEN:"test-bot"},membershipCheck:async()=>verified,fetchImpl});
  await doCheckin(request);const token=(await (await request("/api/v1/subdomains/token")).json()).claimToken;
  const created=await request("/api/v1/subdomains/claims",json("POST",{domain:"tenure.lynli.me",claimToken:token},{"Idempotency-Key":"tenure-claim-idempotency-01"}));assert.equal(created.status,201);
  await server.locals.mutate(st=>{st.claims["tenure.lynli.me"].activeSeconds=7*86400;});await server.locals.sweepClaimMembership();
  let state=JSON.parse(await fs.readFile(dataFile,"utf8"));assert.equal(state.claims["tenure.lynli.me"].durationDays,60);
  await server.locals.mutate(st=>{st.claims["tenure.lynli.me"].activeSeconds=30*86400;});await server.locals.sweepClaimMembership();
  state=JSON.parse(await fs.readFile(dataFile,"utf8"));assert.equal(state.claims["tenure.lynli.me"].durationDays,90);
  verified=false;await server.locals.sweepClaimMembership();state=JSON.parse(await fs.readFile(dataFile,"utf8"));assert.equal(state.claims["tenure.lynli.me"].status,"frozen");
  verified=true;await server.locals.sweepClaimMembership();state=JSON.parse(await fs.readFile(dataFile,"utf8"));assert.equal(state.claims["tenure.lynli.me"].status,"active");
  verified=false;await server.locals.mutate(st=>{st.claims["tenure.lynli.me"].status="frozen";st.claims["tenure.lynli.me"].frozenAt=new Date(Date.now()-25*3600000).toISOString();});await server.locals.sweepClaimMembership();
  state=JSON.parse(await fs.readFile(dataFile,"utf8"));assert.equal(state.claims["tenure.lynli.me"],undefined);assert.equal(state.reclaimedClaims.length,1);
  const check=await request("/api/v1/subdomains/check?prefix=tenure&suffix=.lynli.me");assert.equal((await check.json()).available,true);
});
test("formal domain availability never reports fake availability when upstream returns 401",async t=>{
  const {SpaceshipProvider}=require("./spaceship");
  const provider=new SpaceshipProvider({SPACESHIP_API_KEY:"k",SPACESHIP_API_SECRET:"s"},async()=>new Response(JSON.stringify({message:"raw upstream detail"}),{status:401}));
  const {request}=await setup(t,{provider});
  const r=await request("/api/v1/domains/availability",json("POST",{domain:"real-check-example.com"}));
  const data=await r.json();
  assert.equal(r.status,401);assert.equal(data.message,"查询服务暂不可用，请稍后重试。");assert.equal(data.available,undefined);
  assert.equal(JSON.stringify(data).includes("raw upstream detail"),false);
});

test("subdomain claim history includes reclaimed domains for the owning user",async t=>{
  const {request,server}=await setup(t);
  await server.locals.mutate(st=>{st.reclaimedClaims.push({id:"reclaimed-history-1",userId:"user-1",domain:"old.lynli.me",status:"reclaimed",createdAt:"2026-01-01T00:00:00.000Z",reclaimedAt:"2026-01-02T00:00:00.000Z"},{id:"reclaimed-history-2",userId:"user-2",domain:"private.lynli.me",status:"reclaimed",createdAt:"2026-01-01T00:00:00.000Z"});});
  const response=await request("/api/v1/subdomains/claims");const data=await response.json();
  assert.equal(response.status,200);assert.equal(data.claims.length,1);assert.equal(data.claims[0].domain,"old.lynli.me");assert.equal(data.claims[0].status,"reclaimed");
});

test("domain purchase drafts and intents are persistent, idempotent and isolated by user",async t=>{
 const {request}=await setup(t,{env:{ENABLE_REAL_PURCHASE:"false"}});
 const qr=await request("/api/v1/orders/quote",json("POST",{domain:"qtdns-purchase-test.com",years:2}));
 assert.equal(qr.status,200);const quote=(await qr.json());
 const headers={"Idempotency-Key":"purchase-draft-idempotency-0001"};
 const create=await request("/api/v1/domain-purchase/drafts",json("POST",{domain:"qtdns-purchase-test.com",displayDomain:"晴天.中国",years:2,quoteId:quote.quoteId},headers));
 assert.equal(create.status,201);const draft=(await create.json()).draft;
 assert.equal(draft.status,"quoted");assert.equal(draft.price,quote.price);assert.equal(draft.domain,"qtdns-purchase-test.com");
 const replay=await request("/api/v1/domain-purchase/drafts",json("POST",{domain:"qtdns-purchase-test.com",years:2,quoteId:quote.quoteId},headers));
 assert.equal(replay.status,200);assert.equal((await replay.json()).draft.id,draft.id);
 const own=await request("/api/v1/domain-purchase/drafts");assert.equal((await own.json()).drafts.length,1);
 const other=await request("/api/v1/domain-purchase/drafts",{headers:{"x-test-user":"12345678"}});
 assert.equal((await other.json()).drafts.length,0);
 const intentHeaders={"Idempotency-Key":"purchase-intent-idempotency-0001"};
 const intent=await request("/api/v1/domain-purchase/intents",json("POST",{draftId:draft.id,quoteId:quote.quoteId,domain:draft.domain,years:2},intentHeaders));
 assert.equal(intent.status,202);const item=(await intent.json()).intent;
 assert.equal(item.status,"pending_review");assert.equal(item.paymentStatus,"not_charged");assert.equal(item.registrationStatus,"not_submitted");
 const intentReplay=await request("/api/v1/domain-purchase/intents",json("POST",{draftId:draft.id,quoteId:quote.quoteId,domain:draft.domain,years:2},intentHeaders));
 assert.equal(intentReplay.status,200);assert.equal((await intentReplay.json()).intent.id,item.id);
 const refreshed=await request("/api/v1/domain-purchase/drafts");
 assert.equal((await refreshed.json()).drafts[0].status,"pending_review");
 const crossDelete=await request("/api/v1/domain-purchase/drafts/"+draft.id,{method:"DELETE",headers:{"x-test-user":"12345678"}});
 assert.equal(crossDelete.status,404);
 const del=await request("/api/v1/domain-purchase/drafts/"+draft.id,{method:"DELETE"});
 assert.equal(del.status,200);
});
test("domain purchase draft rejects malformed domains, unsupported terms and foreign or expired quotes",async t=>{
 const {request}=await setup(t);
 const bad=await request("/api/v1/domain-purchase/drafts",json("POST",{domain:"bad",years:1},{"Idempotency-Key":"purchase-draft-invalid-0001"}));
 assert.equal(bad.status,400);
 const unsupported=await request("/api/v1/domain-purchase/drafts",json("POST",{domain:"valid-domain.com",years:4},{"Idempotency-Key":"purchase-draft-invalid-0002"}));
 assert.equal(unsupported.status,400);
 const foreign=await request("/api/v1/domain-purchase/drafts",json("POST",{domain:"foreign-quote.com",years:1,quoteId:"not-a-real-quote"},{"Idempotency-Key":"purchase-draft-invalid-0003"}));
 assert.equal(foreign.status,409);
});
test("domain availability accepts IDN domains after Punycode normalization",async t=>{
 const {request}=await setup(t);
 const r=await request("/api/v1/domains/availability",json("POST",{domain:"xn--rss322a.xn--fiqs8s"}));
 assert.equal(r.status,200);assert.equal((await r.json()).available,true);
});


test("domain gifting validates recipients, rejects self-gifts and persists user-scoped pending requests",async t=>{
 const {request,dataFile}=await setup(t);
 await fs.writeFile(dataFile,JSON.stringify({users:{"user-1":{userId:"user-1",accountStatus:"active"},"12345678":{userId:"12345678",name:"Friend",username:"friend",accountStatus:"active"}},managedDomains:{"gift-test.com":{domain:"gift-test.com",userId:"user-1",status:"active",source:"purchase"}},claims:{"alice.lynli.me":{domain:"alice.lynli.me",userId:"user-1",status:"active"}}}));
 const self=await request("/api/v1/domain-gifts/recipient?id=user-1");assert.equal(self.status,400);
 const recipient=await request("/api/v1/domain-gifts/recipient?id=12345678");assert.equal(recipient.status,200);assert.equal((await recipient.json()).recipient.name,"Friend");
 const missing=await request("/api/v1/domain-gifts/recipient?id=999999");assert.equal(missing.status,404);
 const created=await request("/api/v1/domain-gifts",json("POST",{domain:"gift-test.com",recipientId:"12345678",note:"友情赠送"},{"Idempotency-Key":"gift-idempotency-key-0001"}));assert.equal(created.status,201);const item=(await created.json()).item;assert.equal(item.status,"pending_confirmation");
 const replay=await request("/api/v1/domain-gifts",json("POST",{domain:"gift-test.com",recipientId:"12345678"},{"Idempotency-Key":"gift-idempotency-key-0001"}));assert.equal(replay.status,200);assert.equal((await replay.json()).item.id,item.id);
 const other=await request("/api/v1/domain-gifts",json("POST",{domain:"gift-test.com",recipientId:"user-1"},{"Idempotency-Key":"gift-idempotency-key-0002"}));assert.equal(other.status,400);
 const rows=await request("/api/v1/domain-gifts");assert.equal((await rows.json()).items.length,1);
});
test("domain gift receiver can accept or reject, sender can cancel, and ownership changes only after acceptance",async t=>{
 const {request,dataFile}=await setup(t);
 await fs.writeFile(dataFile,JSON.stringify({users:{"user-1":{userId:"user-1",accountStatus:"active"},"12345678":{userId:"12345678",accountStatus:"active"}},claims:{"alice.lynli.me":{domain:"alice.lynli.me",userId:"user-1",status:"active"},"bob.lynli.me":{domain:"bob.lynli.me",userId:"user-1",status:"active"}}}));
 const create=async(domain,key)=>{const r=await request("/api/v1/domain-gifts",json("POST",{domain,recipientId:"12345678"},{"Idempotency-Key":key}));assert.equal(r.status,201);return (await r.json()).item;};
 const accepted=await create("alice.lynli.me","gift-accept-key-00001");
 const accept=await request("/api/v1/domain-gifts/"+accepted.id+"/accept",json("POST",{},{"x-test-user":"12345678"}));assert.equal(accept.status,200);assert.equal((await accept.json()).item.status,"completed");
 const senderList=await request("/api/v1/domains");assert.equal((await senderList.json()).domains.some(x=>x.domain==="alice.lynli.me"),false);
 const recipientList=await request("/api/v1/domains",{headers:{"x-test-user":"12345678"}});assert.equal((await recipientList.json()).domains.some(x=>x.domain==="alice.lynli.me"),true);
 const rejected=await create("bob.lynli.me","gift-reject-key-00001");
 const reject=await request("/api/v1/domain-gifts/"+rejected.id+"/reject",json("POST",{},{"x-test-user":"12345678"}));assert.equal(reject.status,200);assert.equal((await reject.json()).item.status,"rejected");
 const cancelled=await create("bob.lynli.me","gift-cancel-key-00001");
 const cancel=await request("/api/v1/domain-gifts/"+cancelled.id+"/cancel",json("POST",{}));assert.equal(cancel.status,200);assert.equal((await cancel.json()).item.status,"cancelled");
});
test("domain gift refuses frozen or locked assets and isolates gift records across users",async t=>{
 const {request,dataFile}=await setup(t);
 await fs.writeFile(dataFile,JSON.stringify({users:{"user-1":{userId:"user-1"},"12345678":{userId:"12345678"}},claims:{"frozen.lynli.me":{domain:"frozen.lynli.me",userId:"user-1",status:"frozen"}},managedDomains:{"locked-example.com":{domain:"locked-example.com",userId:"user-1",status:"active",isLocked:true}}}));
 const frozen=await request("/api/v1/domain-gifts",json("POST",{domain:"frozen.lynli.me",recipientId:"12345678"},{"Idempotency-Key":"gift-frozen-key-0001"}));assert.equal(frozen.status,409);
 const locked=await request("/api/v1/domain-gifts",json("POST",{domain:"locked-example.com",recipientId:"12345678"},{"Idempotency-Key":"gift-locked-key-0001"}));assert.equal(locked.status,409);
 const foreign=await request("/api/v1/domain-gifts",json("POST",{domain:"frozen.lynli.me",recipientId:"user-1"},{"Idempotency-Key":"gift-foreign-key-0001"},{"x-test-user":"12345678"}));assert.notEqual(foreign.status,201);
});
test("one-time domain gift link expires, can be revoked and can be claimed only once",async t=>{
 const {request,dataFile}=await setup(t);
 await fs.writeFile(dataFile,JSON.stringify({users:{"user-1":{userId:"user-1"},"user-2":{userId:"user-2"},"user-3":{userId:"user-3"}},claims:{"share.lynli.me":{domain:"share.lynli.me",userId:"user-1",status:"active"},"revoke.lynli.me":{domain:"revoke.lynli.me",userId:"user-1",status:"active"}}}));
 const create=await request("/api/v1/domain-gifts/links",json("POST",{domain:"share.lynli.me",validHours:24}));assert.equal(create.status,201);const link=(await create.json()).link;assert.ok(link.url.includes("?gift="));
 const claim=await request("/api/v1/domain-gifts/claim",json("POST",{token:link.token},{"x-test-user":"12345678"}));assert.equal(claim.status,200);assert.equal((await claim.json()).claimed,true);
 const replay=await request("/api/v1/domain-gifts/claim",json("POST",{token:link.token},{"x-test-user":"user-3"}));assert.equal(replay.status,410);
 const revokeLink=await request("/api/v1/domain-gifts/links",json("POST",{domain:"revoke.lynli.me"}));const revoke=(await revokeLink.json()).link;
 const revoked=await request("/api/v1/domain-gifts/links/revoke",json("POST",{id:revoke.id}));assert.equal(revoked.status,200);
 const revokedClaim=await request("/api/v1/domain-gifts/claim",json("POST",{token:revoke.token},{"x-test-user":"user-3"}));assert.equal(revokedClaim.status,410);
});
test("formal domain transfer code uses documented provider reads and returns neutral failures without fabricating a code",async t=>{
 const provider={mode:"REAL",getDomainInfo:async()=>({data:{eppStatuses:["ok"]}}),getDomainAuthCode:async()=>({data:{authCode:"REAL-CODE-123",expires:"2030-01-01T00:00:00.000Z"}})};
 const {request,dataFile}=await setup(t,{provider});
 await fs.writeFile(dataFile,JSON.stringify({managedDomains:{"formal-example.com":{domain:"formal-example.com",userId:"user-1",status:"active",source:"purchase"}},claims:{"secondary.lynli.me":{domain:"secondary.lynli.me",userId:"user-1",status:"active"}}}));
 const secondary=await request("/api/v1/domain-transfers/auth-code",json("POST",{domain:"secondary.lynli.me"}));assert.equal(secondary.status,403);
 const formal=await request("/api/v1/domain-transfers/auth-code",json("POST",{domain:"formal-example.com"}));assert.equal(formal.status,200);assert.equal((await formal.json()).authCode,"REAL-CODE-123");
 const failedProvider={mode:"REAL",getDomainInfo:async()=>{throw Object.assign(new Error("unauthorized"),{status:401});},getDomainAuthCode:async()=>{throw new Error("must not be called");}};
 const failed=await setup(t,{provider:failedProvider});await fs.writeFile(failed.dataFile,JSON.stringify({managedDomains:{"formal-example.com":{domain:"formal-example.com",userId:"user-1",status:"active"}}}));
 const unavailable=await failed.request("/api/v1/domain-transfers/auth-code",json("POST",{domain:"formal-example.com"}));assert.equal(unavailable.status,503);assert.equal((await unavailable.json()).message,"当前服务暂不可用，请稍后重试。");
});
test("domain gift records are searchable and status-filtered without leaking other users",async t=>{
 const {request,dataFile}=await setup(t);
 await fs.writeFile(dataFile,JSON.stringify({domainGifts:{a:{id:"a",domain:"alpha.com",senderId:"user-1",recipientId:"12345678",status:"pending_confirmation",createdAt:"2026-01-01"},b:{id:"b",domain:"beta.com",senderId:"user-2",recipientId:"user-3",status:"completed",createdAt:"2026-01-02"}}}));
 const all=await request("/api/v1/domain-gifts");assert.equal((await all.json()).items.length,1);
 const filtered=await request("/api/v1/domain-gifts?status=pending_confirmation&q=alpha");assert.equal((await filtered.json()).items.length,1);
 const hidden=await request("/api/v1/domain-gifts",{headers:{"x-test-user":"user-3"}});assert.equal((await hidden.json()).items.length,1);
});


test("domain asset selector includes formal and secondary types, expiry, and blocks registrar-locked domains",async t=>{
 const provider={mode:"REAL",listDomains:async()=>({data:{items:[{domain:"locked-formal.com",eppStatuses:["clientTransferProhibited"],expiresAt:"2030-01-01T00:00:00.000Z"},{domain:"normal-formal.com",eppStatuses:["ok"],expiresAt:"2031-01-01T00:00:00.000Z"}]}})};
 const {request,dataFile}=await setup(t,{provider});
 await fs.writeFile(dataFile,JSON.stringify({managedDomains:{"locked-formal.com":{domain:"locked-formal.com",userId:"user-1",status:"active"},"normal-formal.com":{domain:"normal-formal.com",userId:"user-1",status:"active"}},claims:{"alice.lynli.me":{domain:"alice.lynli.me",userId:"user-1",status:"active",expiresAt:"2027-01-01T00:00:00.000Z"}}}));
 const response=await request("/api/v1/domain-gifts/assets"),items=(await response.json()).domains;
 const locked=items.find(x=>x.domain==="locked-formal.com"),normal=items.find(x=>x.domain==="normal-formal.com"),secondary=items.find(x=>x.domain==="alice.lynli.me");
 assert.equal(locked.type,"formal");assert.equal(locked.giftable,false);assert.equal(locked.reason,"域名转移锁已开启");
 assert.equal(normal.giftable,true);assert.equal(normal.expiresAt,"2031-01-01T00:00:00.000Z");
 assert.equal(secondary.type,"secondary");assert.equal(secondary.giftable,true);
});


test("server-side gifting also blocks registrar-locked formal domains even if the client bypasses the selector",async t=>{
 const provider={mode:"REAL",getDomainInfo:async()=>({data:{eppStatuses:["clientTransferProhibited"]}})};
 const {request,dataFile}=await setup(t,{provider});
 await fs.writeFile(dataFile,JSON.stringify({users:{"user-1":{userId:"user-1"},"12345678":{userId:"12345678"}},managedDomains:{"locked-formal.com":{domain:"locked-formal.com",userId:"user-1",status:"active"}}}));
 const response=await request("/api/v1/domain-gifts",json("POST",{domain:"locked-formal.com",recipientId:"12345678"},{"Idempotency-Key":"gift-live-lock-check-0001"}));
 assert.equal(response.status,409);assert.equal((await response.json()).message,"域名转移锁已开启");
});
test("pending domain gift requests expire and become non-actionable",async t=>{
 const {request,dataFile}=await setup(t);
 await fs.writeFile(dataFile,JSON.stringify({domainGifts:{expired:{id:"expired",domain:"old-domain.com",senderId:"user-1",recipientId:"user-2",status:"pending_confirmation",createdAt:"2025-01-01T00:00:00.000Z",expiresAt:"2025-01-02T00:00:00.000Z"}}}));
 const response=await request("/api/v1/domain-gifts"),items=(await response.json()).items;
 assert.equal(items[0].status,"expired");
 const action=await request("/api/v1/domain-gifts/expired/cancel",json("POST",{}));assert.equal(action.status,409);
});

test("domain transfer-in stores EPP codes encrypted, normalizes IDN, isolates records and supports cancellation/retry",async t=>{
 const {request,dataFile}=await setup(t,{env:{QTDNS_TRANSFER_ENCRYPTION_SECRET:"transfer-test-secret"}});
 const code="EPP-SECRET-123456";
 const headers={"Idempotency-Key":"transfer-idempotency-0001"};
 const created=await request("/api/v1/domain-transfers/in",json("POST",{domain:"https://www.晴天.中国/path",authCode:code,years:1,details:"transfer test"},headers));
 assert.equal(created.status,202);
 const first=(await created.json()).item;
 assert.equal(first.domain,"xn--rss322a.xn--fiqs8s");
 assert.equal(first.status,"pending_review");
 assert.equal(first.maskedAuthCode,"EP••••56");
 const state=JSON.parse(await fs.readFile(dataFile,"utf8"));
 const stored=state.domainTransferRecords[first.id];
 assert.ok(stored.authCodeCiphertext);assert.ok(stored.authCodeIv);assert.ok(stored.authCodeTag);
 assert.equal(JSON.stringify(stored).includes(code),false);
 const duplicate=await request("/api/v1/domain-transfers/in",json("POST",{domain:"example.com",authCode:code,years:1},headers));
 assert.equal(duplicate.status,200);assert.equal((await duplicate.json()).item.id,first.id);
 const second=await request("/api/v1/domain-transfers/in",json("POST",{domain:"example.org",authCode:"OTHER-CODE-98765",years:1}));
 assert.equal(second.status,202);
 const globalDuplicate=await request("/api/v1/domain-transfers/in",json("POST",{domain:"https://www.example.org",authCode:"OTHER-CODE-98765",years:1},{"x-test-user":"user-2"}));assert.equal(globalDuplicate.status,409);
 const list=await request("/api/v1/domain-transfers/in");assert.equal((await list.json()).items.length,2);
 const filtered=await request("/api/v1/domain-transfers/in?q=xn--rss322a.xn--fiqs8s");assert.equal((await filtered.json()).items.length,1);
 const statusFiltered=await request("/api/v1/domain-transfers/in?status=pending_review");assert.equal((await statusFiltered.json()).items.length,2);
 const other=await request("/api/v1/domain-transfers/in",{headers:{"x-test-user":"user-2"}});assert.equal((await other.json()).items.length,0);
 const foreignDetail=await request("/api/v1/domain-transfers/in/"+first.id,{headers:{"x-test-user":"user-2"}});assert.equal(foreignDetail.status,404);
 const cancel=await request("/api/v1/domain-transfers/in/"+first.id+"/cancel",json("POST",{}));assert.equal(cancel.status,200);
 const retry=await request("/api/v1/domain-transfers/in/"+first.id+"/retry",json("POST",{}));assert.equal(retry.status,202);
 assert.equal((await retry.json()).item.status,"pending_review");
});

test("domain transfer-in rejects free subdomain pools and malformed EPP codes",async t=>{
 const {request}=await setup(t);
 const secondary=await request("/api/v1/domain-transfers/in",json("POST",{domain:"demo.lynli.me",authCode:"VALID-CODE-123",years:1}));
 assert.equal(secondary.status,400);assert.equal((await secondary.json()).code,"SECONDARY_DOMAIN_NOT_SUPPORTED");
 const malformed=await request("/api/v1/domain-transfers/in",json("POST",{domain:"example.com",authCode:"bad code",years:1}));
 assert.equal(malformed.status,400);assert.equal((await malformed.json()).code,"INVALID_TRANSFER_CODE");
});

test("legacy generic domain action cannot store transfer-in credentials in plaintext",async t=>{
 const {request}=await setup(t);
 const r=await request("/api/v1/domains/example.com/actions",json("POST",{action:"transfer_in",payload:{authCode:"PLAINTEXT-SECRET-123"}}));
 assert.equal(r.status,410);
 assert.equal((await r.json()).code,"SERVICE_REMOVED");
});

test("Spaceship real transfer endpoints are wired and independently gated",async()=>{
 const {SpaceshipProvider,MockSpaceshipProvider}=require("./spaceship");
 const calls=[];
 const p=new SpaceshipProvider({SPACESHIP_API_KEY:"key",SPACESHIP_API_SECRET:"secret",ENABLE_REAL_TRANSFER:"true"},async(url,options)=>{calls.push({url,options});if(options.method==="POST")return new Response("",{status:202,headers:{"spaceship-async-operationid":"transferop123"}});return new Response(JSON.stringify(url.endsWith("/transfer")?{direction:"in",status:"pending"}:{status:"pending"}),{status:200,headers:{"content-type":"application/json"}});});
 const submitted=await p.requestDomainTransfer("example.com",{authCode:"EPP-SECRET",autoRenew:false,privacyProtection:{level:"high",userConsent:true},contacts:{registrant:"r",admin:"a",tech:"t",billing:"b"}});
 assert.equal(submitted.operationId,"transferop123");
 assert.match(calls[0].url,/\/domains\/example\.com\/transfer$/);
 assert.equal(JSON.parse(calls[0].options.body).authCode,"EPP-SECRET");
 assert.equal("years" in JSON.parse(calls[0].options.body),false);
 await p.getDomainTransfer("example.com");await p.getAsyncOperation("transferop123");
 assert.match(calls[1].url,/\/domains\/example\.com\/transfer$/);
 assert.match(calls[2].url,/\/async-operations\/transferop123$/);
 const disabled=new SpaceshipProvider({SPACESHIP_API_KEY:"key",SPACESHIP_API_SECRET:"secret"});
 assert.throws(()=>disabled.requestDomainTransfer("example.com",{}),e=>e.status===423);
 const mock=new MockSpaceshipProvider();const op=await mock.requestDomainTransfer("mock.example",{simulateFailure:"success"});await mock.getAsyncOperation(op.operationId);await mock.getAsyncOperation(op.operationId);assert.equal((await mock.getDomainTransfer("mock.example")).data.status,"completed");
});

test("real transfer worker decrypts server-side, submits once and polls through to completed",async t=>{
 const calls=[];
 const provider={mode:"REAL",transferEnabled:true,configured:true,async listDomains(){return {data:{items:[],total:0}};},async getDefaultContacts(){return {registrant:"r",admin:"a",tech:"t",billing:"b"};},async requestDomainTransfer(domain,payload){calls.push({domain,payload});return {operationId:"transferworker123"};},async getAsyncOperation(){return {data:{status:"success"}};},async getDomainTransfer(){return {data:{direction:"in",status:"completed",finishedAt:new Date().toISOString()}};}};
 const {request,server,dataFile}=await setup(t,{provider,env:{ENABLE_REAL_TRANSFER:"true",QTDNS_TRANSFER_ENCRYPTION_SECRET:"worker-secret"}});
 const code="EPP-WORKER-SECRET-987";
 const created=await request("/api/v1/domain-transfers/in",json("POST",{domain:"worker.example",authCode:code,years:1}));
 assert.equal(created.status,202);
 const id=(await created.json()).item.id;
 let saved=JSON.parse(await fs.readFile(dataFile,"utf8")).domainTransferRecords[id];
 assert.equal(saved.status,"pending_review");assert.ok(saved.authCodeCiphertext);assert.equal(JSON.stringify(saved).includes(code),false);
 await server.locals.processDomainTransfers();
 assert.equal(calls.length,1);assert.equal(calls[0].payload.authCode,code);assert.equal("years" in calls[0].payload,false);
 saved=JSON.parse(await fs.readFile(dataFile,"utf8")).domainTransferRecords[id];
 assert.equal(saved.status,"transferring");assert.equal(saved.operationId,"transferworker123");
 await server.locals.mutate(st=>{st.domainTransferRecords[id].nextPollAt=0;});
 await server.locals.processDomainTransfers();
 saved=JSON.parse(await fs.readFile(dataFile,"utf8")).domainTransferRecords[id];
 assert.equal(saved.status,"completed");assert.equal(calls.length,1);assert.equal(saved.authCodeCiphertext,undefined);assert.equal(saved.authCodeIv,undefined);assert.equal(saved.authCodeTag,undefined);
 const publicList=await request("/api/v1/domain-transfers/in");const body=await publicList.json();assert.equal(body.items[0].status,"completed");assert.equal(JSON.stringify(body).includes(code),false);
});

test("real transfer rejection becomes failed and retry creates a fresh attempt; 401 stays neutral and backs off",async t=>{
 let calls=0;
 const provider={mode:"REAL",transferEnabled:true,configured:true,async listDomains(){return {data:{items:[],total:0}};},async getDefaultContacts(){return {registrant:"r",admin:"a",tech:"t",billing:"b"};},async requestDomainTransfer(){calls++;if(calls===1)throw Object.assign(new Error("invalid auth code"),{status:422});if(calls===2)throw Object.assign(new Error("unauthorized"),{status:401});return {operationId:"retrytransfer123"};},async getAsyncOperation(){return {data:{status:"pending"}};},async getDomainTransfer(){return {data:{direction:"in",status:"pending"}};}};
 const {request,server,dataFile}=await setup(t,{provider,env:{ENABLE_REAL_TRANSFER:"true",QTDNS_TRANSFER_ENCRYPTION_SECRET:"retry-secret"}});
 const created=await request("/api/v1/domain-transfers/in",json("POST",{domain:"retry.example",authCode:"EPP-RETRY-12345",years:1}));
 const id=(await created.json()).item.id;
 await server.locals.processDomainTransfers();
 let item=JSON.parse(await fs.readFile(dataFile,"utf8")).domainTransferRecords[id];assert.equal(item.status,"failed");
 const retried=await request("/api/v1/domain-transfers/in/"+id+"/retry",json("POST",{}));assert.equal(retried.status,202);const retryId=(await retried.json()).item.id;
 await server.locals.processDomainTransfers();
 item=JSON.parse(await fs.readFile(dataFile,"utf8")).domainTransferRecords[retryId];assert.equal(item.status,"pending_review");assert.ok(item.nextAttemptAt>Date.now());assert.equal(calls,2);
 const listed=await request("/api/v1/domain-transfers/in");assert.equal((await listed.json()).items.length,2);
});

test("real transfer execution is disabled by default and does not submit to provider",async t=>{
 let calls=0;
 const provider={mode:"REAL",transferEnabled:false,configured:true,async listDomains(){return {data:{items:[],total:0}};},async requestDomainTransfer(){calls++;},async getDefaultContacts(){return {registrant:"r",admin:"a",tech:"t",billing:"b"};},async getAsyncOperation(){},async getDomainTransfer(){}};
 const {request,server}=await setup(t,{provider,env:{QTDNS_TRANSFER_ENCRYPTION_SECRET:"disabled-secret"}});
 const created=await request("/api/v1/domain-transfers/in",json("POST",{domain:"disabled.example",authCode:"EPP-DISABLED-123",years:1}));
 assert.equal(created.status,202);assert.equal(server.locals.realTransferEnabled,false);await server.locals.processDomainTransfers();assert.equal(calls,0);
});

test("Spaceship transfer quote reads the documented transfer price and handles unsupported TLDs",async()=>{
 const {SpaceshipProvider}=require("./spaceship");let calls=0;
 const p=new SpaceshipProvider({SPACESHIP_API_KEY:"k",SPACESHIP_API_SECRET:"s"},async(url,options)=>{calls++;assert.match(url,/\/domains\/pricing\/query$/);return new Response(JSON.stringify({domains:[{domain:"example.com",priceClass:"standard",prices:{transfer:[{period:{value:1,unit:"y"},priceInDefaultCurrency:{finalPrice:{amount:"12.34",currency:"USD"}}}]}}]}),{status:200,headers:{"content-type":"application/json"}});});
 assert.deepEqual(await p.getTransferPrice("example.com"),{amount:12.34,currency:"USD",years:1,priceClass:"standard"});assert.equal(calls,1);
 const unsupported=new SpaceshipProvider({SPACESHIP_API_KEY:"k",SPACESHIP_API_SECRET:"s"},async()=>new Response(JSON.stringify({domains:[{domain:"example.id",prices:{register:[]}}]}),{status:200,headers:{"content-type":"application/json"}}));
 await assert.rejects(()=>unsupported.getTransferPrice("example.id"),e=>e.status===422);
});

test("transfer quote endpoint returns only real price and neutralizes unavailable credentials",async t=>{
 const provider={mode:"REAL",transferEnabled:false,async listDomains(){return {data:{items:[],total:0}};},async getTransferPrice(domain){assert.equal(domain,"example.com");return {amount:12.34,currency:"USD",years:1,priceClass:"standard"};}};
 const {request}=await setup(t,{provider});
 const ok=await request("/api/v1/domain-transfers/in/quote?domain=example.com");assert.equal(ok.status,200);assert.equal((await ok.json()).quote.amount,12.34);
 const unavailableProvider={mode:"REAL",async listDomains(){return {data:{items:[],total:0}};},async getTransferPrice(){throw Object.assign(new Error("SPACESHIP_HTTP_401"),{status:401});}};
 const failed=await setup(t,{provider:unavailableProvider});
 const noPrice=await failed.request("/api/v1/domain-transfers/in/quote?domain=example.com");assert.equal(noPrice.status,503);assert.equal((await noPrice.json()).message,"当前暂不可读取实时转入报价，请稍后重试。");
 const secondary=await request("/api/v1/domain-transfers/in/quote?domain=demo.lynli.me");assert.equal(secondary.status,400);
});

test("ambiguous provider timeout is reconciled by status polling and never blindly resubmitted",async t=>{
 let calls=0,polls=0;
 const provider={mode:"REAL",transferEnabled:true,configured:true,async listDomains(){return {data:{items:[],total:0}};},async getDefaultContacts(){return {registrant:"r",admin:"a",tech:"t",billing:"b"};},async requestDomainTransfer(){calls++;throw Object.assign(new Error("socket timeout"),{code:"ETIMEDOUT"});},async getAsyncOperation(){return {data:{status:"success"}};},async getDomainTransfer(){polls++;return {data:{direction:"in",status:"pending"}};}};
 const {request,server,dataFile}=await setup(t,{provider,env:{ENABLE_REAL_TRANSFER:"true",QTDNS_TRANSFER_ENCRYPTION_SECRET:"ambiguous-secret"}});
 const created=await request("/api/v1/domain-transfers/in",json("POST",{domain:"ambiguous.example",authCode:"EPP-AMBIGUOUS-123",years:1}));
 const id=(await created.json()).item.id;
 await server.locals.processDomainTransfers();
 let item=JSON.parse(await fs.readFile(dataFile,"utf8")).domainTransferRecords[id];
 assert.equal(item.status,"transferring");assert.equal(item.fulfillment,"provider_submission_unknown");assert.equal(calls,1);
 await server.locals.mutate(st=>{st.domainTransferRecords[id].nextPollAt=0;});
 await server.locals.processDomainTransfers();
 item=JSON.parse(await fs.readFile(dataFile,"utf8")).domainTransferRecords[id];
 assert.equal(item.status,"transferring");assert.equal(calls,1);assert.equal(polls,1);
});

test("transfer request enforces the provider-supported single-year transfer term",async t=>{
 const {request}=await setup(t,{env:{QTDNS_TRANSFER_ENCRYPTION_SECRET:"years-secret"}});
 const r=await request("/api/v1/domain-transfers/in",json("POST",{domain:"years.example",authCode:"EPP-YEARS-12345",years:2}));
 assert.equal(r.status,400);assert.equal((await r.json()).code,"INVALID_TRANSFER_YEARS");
});

test("transfer EPP code validation follows the official 1-50 printable character contract",async t=>{
 const {request}=await setup(t,{env:{QTDNS_TRANSFER_ENCRYPTION_SECRET:"code-length-secret"}});
 const short=await request("/api/v1/domain-transfers/in",json("POST",{domain:"shortcode.example",authCode:"x",years:1}));assert.equal(short.status,202);
 const long=await request("/api/v1/domain-transfers/in",json("POST",{domain:"longcode.example",authCode:"x".repeat(51),years:1}));assert.equal(long.status,400);assert.equal((await long.json()).code,"INVALID_TRANSFER_CODE");
});

test("transfer contact selection reuses verified configured IDs before creating anything",async()=>{
 const ids={registrant:"a".repeat(27),admin:"b".repeat(27),tech:"c".repeat(27),billing:"d".repeat(27)},calls=[];
 const env={SPACESHIP_API_KEY:"k",SPACESHIP_API_SECRET:"s"};for(const [role,id] of Object.entries(ids))env["SPACESHIP_CONTACT_"+role.toUpperCase()]=id;
 const {SpaceshipProvider}=require("./spaceship");
 const p=new SpaceshipProvider(env,async(url,options)=>{calls.push(url);if(url.includes("/contacts/"))return new Response(JSON.stringify({contactId:url.split("/").pop()}),{status:200,headers:{"content-type":"application/json"}});if(url.includes("/domains?"))return new Response(JSON.stringify({items:[],total:0}),{status:200,headers:{"content-type":"application/json"}});throw new Error("unexpected write");});
 assert.deepEqual(await p.getDefaultContacts(),ids);assert.equal(calls.filter(x=>x.includes("/contacts/")).length,4);assert.equal(calls.some(x=>x.endsWith("/contacts")),false);
});

test("transfer contact preparation fails safely when neither saved contact IDs nor contact profile exists",async()=>{
 const {SpaceshipProvider}=require("./spaceship");
 const p=new SpaceshipProvider({SPACESHIP_API_KEY:"k",SPACESHIP_API_SECRET:"s"},async(url)=>{if(url.includes("/domains?"))return new Response(JSON.stringify({items:[],total:0}),{status:200,headers:{"content-type":"application/json"}});throw new Error("unexpected");});
 await assert.rejects(()=>p.getDefaultContacts(),e=>e.message==="CONTACT_DETAILS_REQUIRED");
});

test("failed transfer can be resubmitted with a replacement encrypted EPP code",async t=>{
 const {request,server,dataFile}=await setup(t,{env:{QTDNS_TRANSFER_ENCRYPTION_SECRET:"replacement-secret"}});
 const original="OLD-EPP-CODE-12345",replacement="NEW-EPP-CODE-67890";
 const created=await request("/api/v1/domain-transfers/in",json("POST",{domain:"replace-code.example",authCode:original,years:1}));
 const oldId=(await created.json()).item.id;
 await server.locals.mutate(st=>{st.domainTransferRecords[oldId].status="failed";});
 const retried=await request("/api/v1/domain-transfers/in/"+oldId+"/retry",json("POST",{authCode:replacement}));
 assert.equal(retried.status,202);const newId=(await retried.json()).item.id;
 const state=JSON.parse(await fs.readFile(dataFile,"utf8")),record=state.domainTransferRecords[newId];
 const key=crypto.createHash("sha256").update("qtdns-domain-transfer-v1:").update("replacement-secret").digest();
 const decipher=crypto.createDecipheriv("aes-256-gcm",key,Buffer.from(record.authCodeIv,"base64"));decipher.setAuthTag(Buffer.from(record.authCodeTag,"base64"));
 const decrypted=Buffer.concat([decipher.update(Buffer.from(record.authCodeCiphertext,"base64")),decipher.final()]).toString("utf8");
 assert.equal(decrypted,replacement);assert.notEqual(decrypted,original);assert.equal(JSON.stringify(record).includes(replacement),false);assert.equal(record.maskedAuthCode,"NE••••90");
});

test("real transfer worker skips legacy pending records that were not explicitly queued for provider submission",async t=>{
 let calls=0;
 const provider={mode:"REAL",transferEnabled:true,configured:true,async listDomains(){return {data:{items:[],total:0}};},async getDefaultContacts(){return {registrant:"r",admin:"a",tech:"t",billing:"b"};},async requestDomainTransfer(){calls++;return {operationId:"must-not-run"};},async getAsyncOperation(){return {data:{status:"pending"}};},async getDomainTransfer(){return {data:{status:"pending"}};}};
 const {server,dataFile}=await setup(t,{provider,env:{ENABLE_REAL_TRANSFER:"true",QTDNS_TRANSFER_ENCRYPTION_SECRET:"legacy-queue-secret"}});
 await server.locals.mutate(st=>{st.domainTransferRecords||={};st.domainTransferRecords["legacy-pending-id"]={id:"legacy-pending-id",userId:"user-1",direction:"in",domain:"legacy.example",status:"pending_review",fulfillment:"provider_disabled",createdAt:new Date().toISOString()};});
 await server.locals.processDomainTransfers();
 const saved=JSON.parse(await fs.readFile(dataFile,"utf8")).domainTransferRecords["legacy-pending-id"];
 assert.equal(calls,0);assert.equal(saved.status,"pending_review");
});

test("mail aliases are user-scoped, idempotent, domain-validated and never claim live delivery without mail infrastructure",async t=>{
 const {request,server}=await setup(t);
 await server.locals.mutate(st=>{st.claims["xn--rss322a.xn--fiqs8s"]={id:"idn-mail",userId:"user-1",domain:"xn--rss322a.xn--fiqs8s",status:"active",giftable:true,createdAt:new Date().toISOString()};});
 const body={domain:"xn--rss322a.xn--fiqs8s",alias:"info",target:"owner@example.net"},headers={"Idempotency-Key":"mail-route-idempotency-00001"};
 const created=await request("/api/v1/mail-routes",json("POST",body,headers));assert.equal(created.status,503);assert.equal((await created.json()).code,"MAIL_ROUTING_NOT_ENABLED");
 const own=await request("/api/v1/mail-routes");const ownData=await own.json();assert.equal(ownData.total,0);
 const foreign=await request("/api/v1/mail-routes",{headers:{"x-test-user":"user-2"}});assert.equal((await foreign.json()).total,0);
});

test("mail alias creation rejects frozen and unowned domains and reserved aliases",async t=>{
 const {request,server}=await setup(t);
 await server.locals.mutate(st=>{st.claims["frozen.lynli.me"]={id:"frozen-mail",userId:"user-1",domain:"frozen.lynli.me",status:"frozen",giftable:false};});
 assert.equal((await request("/api/v1/mail-routes",json("POST",{domain:"frozen.lynli.me",alias:"info",target:"owner@example.net"}))).status,400);
 assert.equal((await request("/api/v1/mail-routes",json("POST",{domain:"foreign.example",alias:"info",target:"owner@example.net"}))).status,400);
 await server.locals.mutate(st=>{st.claims["ok.lynli.me"]={id:"ok-mail",userId:"user-1",domain:"ok.lynli.me",status:"active",giftable:true};});
 const reserved=await request("/api/v1/mail-routes",json("POST",{domain:"ok.lynli.me",alias:"admin",target:"owner@example.net"}));assert.equal(reserved.status,400);
});


test("email status stays unconfigured by default and external binding never accepts a password",async t=>{
 const {request}=await setup(t);const s=await request('/api/v1/email/status');const d=await s.json();assert.equal(s.status,200);const webmail=await request('/mail');assert.equal(webmail.status,503);assert.equal((await webmail.json()).code,'MAIL_WEBMAIL_NOT_ENABLED');assert.equal(d.provider.mailboxEnabled,false);assert.equal(d.modes.external,false);
 const bind=await request('/api/v1/email/external/bind',json('POST',{email:'person@example.net',password:'not-accepted'}));assert.equal(bind.status,400);assert.equal((await bind.json()).code,'PLAINTEXT_PASSWORD_NOT_ACCEPTED');
 const probe=await request('/api/v1/email/test-delivery',json('POST',{}));assert.equal(probe.status,200);assert.equal((await probe.json()).success,false);
});

test("mock complete mailbox is user-scoped and domain freeze/restore changes its visible state",async t=>{
 const emailProvider=new EmailProvider({EMAIL_PROVIDER_MODE:'mock',EMAIL_WEBMAIL_URL:'https://mail.example.test',EMAIL_WEBMAIL_SSO_SECRET:'test-secret'});const {request,server}=await setup(t,{emailProvider});
 await server.locals.mutate(st=>{st.claims['owned.lynli.me']={id:'owned-mail',userId:'user-1',domain:'owned.lynli.me',status:'active',giftable:true};});
 const created=await request('/api/v1/email/mailboxes',json('POST',{domain:'owned.lynli.me',prefix:'hello',capacityBytes:20971520},{'Idempotency-Key':'owned-mailbox-idempotency-01'}));assert.equal(created.status,201);const item=(await created.json()).item;assert.equal(item.address,'hello@owned.lynli.me');
 const blockedSso=await request('/api/v1/email/webmail/sso?mailbox='+encodeURIComponent(item.id));assert.equal(blockedSso.status,404);await server.locals.mutate(st=>{st.managed.mailboxes[item.id].status='active';});const sso=await request('/api/v1/email/webmail/sso?mailbox='+encodeURIComponent(item.id));assert.equal(sso.status,200);assert.match((await sso.json()).url,/\/sso\?token=/);
 await server.locals.mutate(st=>{st.claims['owned.lynli.me'].status='frozen';st.claims['owned.lynli.me'].giftable=false;});let rows=await request('/api/v1/email/records');assert.equal((await rows.json()).items[0].status,'frozen');assert.equal(emailProvider.mailboxes.get(item.id).status,'disabled');
 await server.locals.mutate(st=>{st.claims['owned.lynli.me'].status='active';st.claims['owned.lynli.me'].giftable=true;});rows=await request('/api/v1/email/records');assert.equal((await rows.json()).items[0].status,'active');assert.equal(emailProvider.mailboxes.get(item.id).status,'active');
});


test("mock alias provider writes once, supports pause/resume and removes the remote rule",async t=>{
 const emailProvider=new EmailProvider({EMAIL_PROVIDER_MODE:'mock'});const {request,server}=await setup(t,{emailProvider});await server.locals.mutate(st=>{st.claims['alias.lynli.me']={id:'alias-domain',userId:'user-1',domain:'alias.lynli.me',status:'active',giftable:true};});
 const body={domain:'alias.lynli.me',alias:'team',target:'team@example.net'},key={'Idempotency-Key':'alias-provider-key-0001'};const created=await request('/api/v1/mail-routes',json('POST',body,key));assert.equal(created.status,201);const item=(await created.json()).item;assert.equal(item.mailServiceReady,true);assert.equal(emailProvider.aliases.size,1);
 const replay=await request('/api/v1/mail-routes',json('POST',body,key));assert.equal(replay.status,200);assert.equal(emailProvider.aliases.size,1);
 await server.locals.mutate(st=>{st.claims['alias.lynli.me'].status='frozen';st.claims['alias.lynli.me'].giftable=false;});let sync=await request('/api/v1/email/records');assert.equal((await sync.json()).items[0].status,'frozen');assert.equal([...emailProvider.aliases.values()][0].status,'disabled');
 await server.locals.mutate(st=>{st.claims['alias.lynli.me'].status='active';st.claims['alias.lynli.me'].giftable=true;});sync=await request('/api/v1/email/records');assert.equal((await sync.json()).items[0].status,'pending_verification');assert.equal([...emailProvider.aliases.values()][0].status,'pending_verification');
 await server.locals.mutate(st=>{delete st.claims['alias.lynli.me'];});sync=await request('/api/v1/email/records');assert.equal((await sync.json()).items[0].status,'deleted');assert.equal([...emailProvider.aliases.values()][0].status,'disabled');
 await request('/api/v1/mail-routes/'+item.id,json('PATCH',{status:'disabled'}));assert.equal([...emailProvider.aliases.values()][0].status,'disabled');await request('/api/v1/mail-routes/'+item.id,json('PATCH',{status:'pending_verification'}));assert.equal([...emailProvider.aliases.values()][0].status,'pending_verification');await request('/api/v1/mail-routes/'+item.id,json('DELETE',{}));assert.equal(emailProvider.aliases.size,0);
});
test("automation service pages return user-scoped real records and remain pending when capabilities are not enabled",async t=>{
 const {request,server}=await setup(t);
 await server.locals.mutate(st=>{
  st.managed.certificates["cert-1"]={id:"cert-1",userId:"user-1",domain:"one.example.com",status:"pending_verification",description:"sensitive upstream error 401",error:"do not expose",createdAt:"2026-12-01T00:00:00.000Z"};
  st.managed.certificates["cert-2"]={id:"cert-2",userId:"user-2",domain:"two.example.com",status:"active"};
  st.managed.instances["site-1"]={id:"site-1",userId:"user-1",domain:"site.example.com",status:"pending"};
  st.managed.monitors["monitor-1"]={id:"monitor-1",userId:"user-1",domain:"watch.example.com",status:"pending"};
  st.emailSendRecords={"send-1":{id:"send-1",userId:"user-1",recipient:"masked@example.com",status:"succeeded",summary:"测试发送已完成",createdAt:"2026-12-02T00:00:00.000Z"}};
  st.mailQuotaReservations={"user-1:mail-quota:test":{id:"quota-1",userId:"user-1",kind:"capacity_upgrade",status:"committed",totalPoints:500,createdAt:"2026-12-03T00:00:00.000Z",updatedAt:"2026-12-03T00:00:00.000Z",capacityExpiresAt:"2027-01-02T00:00:00.000Z"}};
  st.pointsRedemptions.push({id:"points-1",userId:"user-1",productId:"domain-90",productName:"域名时长 · 90 天",pointsSpent:300,status:"succeeded",rewardSummary:"90 天域名领取资格已发放",createdAt:"2026-12-04T00:00:00.000Z"});
 });
 const siteResponse=await request("/api/v1/sites",json("POST",{html:"<h1>actual site</h1>"})),siteItem=(await siteResponse.json()).site;
 const monitorItem=await server.locals.monitorManager.create("user-1",{url:"https://dns.lynli.me/health",name:"monitor test",intervalMinutes:5});
 for(const key of ["ssl","sites","sending","monitoring"]){
  const r=await request("/api/v1/automation/"+key),d=await r.json();assert.equal(r.status,200);assert.equal(d.ready,key==="sites"||key==="monitoring");assert.equal(d.actionAvailable,false);assert.ok(Array.isArray(d.items));
  if(key==="ssl")assert.deepEqual(d.items.map(x=>x.id),["cert-1"]);
  if(key==="sites")assert.deepEqual(d.items.map(x=>x.id),[siteItem.id]);
  if(key==="monitoring")assert.deepEqual(d.items.map(x=>x.id),[monitorItem.id]);
 }
 const orders=await (await request("/api/v1/orders")).json();
 assert.ok(orders.orders.some(x=>x.id==="cert-1"&&x.kind==="ssl"));
 assert.equal(JSON.stringify(orders.orders).includes("sensitive upstream error"),false);
 assert.equal(JSON.stringify(orders.orders).includes("do not expose"),false);
 assert.ok(orders.orders.some(x=>x.id==="site-1"&&x.kind==="site"));
 assert.ok(orders.orders.some(x=>x.id==="monitor-1"&&x.kind==="monitoring"));
 assert.ok(orders.orders.some(x=>x.id==="send-1"&&x.kind==="sending"));
 assert.ok(orders.orders.some(x=>x.id==="quota-1"&&x.kind==="email_quota"&&x.pointsSpent===500));
 assert.ok(orders.orders.some(x=>x.id==="points-1"&&x.kind==="points"&&x.pointsSpent===300));
 const other=await (await request("/api/v1/automation/ssl",{headers:{"x-test-user":"user-2"}})).json();
 assert.deepEqual(other.items.map(x=>x.id),["cert-2"]);
});

test("points catalogue exposes the four configurable default products and supports persisted JSON overrides",async t=>{
 const {request,server}=await setup(t);
 const custom=[{id:"custom-domain",name:"自定义域名奖励",category:"other",points:120,rewardType:"claim_qualification",rewardValue:90,stock:8,limitPerUser:2,enabled:true,icon:"calendar-90",description:"自定义商品配置",sort:1}];
 await fs.writeFile(server.locals.pointsCatalogFile,JSON.stringify(custom));
 const r=await request("/api/v1/points/catalog"),d=await r.json();assert.equal(r.status,200);assert.deepEqual(d.products.map(x=>x.id),["custom-domain"]);assert.equal(d.products[0].points,120);
});

test("points catalogue defaults include domain duration, mailbox slot and monthly capacity products",async t=>{
 const {request}=await setup(t);const r=await request("/api/v1/points/catalog"),d=await r.json();assert.equal(r.status,200);
 assert.deepEqual(d.products.map(x=>[x.id,x.points,x.rewardType]),[["domain-90",300,"claim_qualification"],["domain-180",500,"claim_qualification"],["mail-slot-1",500,"mail_slot"],["mail-capacity-1gb",500,"mail_capacity"]]);
 assert.equal(d.products.find(x=>x.id==="mail-capacity-1gb").available,false);
});

test("points redemption rejects insufficient balance, handles concurrent requests once and isolates users",async t=>{
 const {request,server}=await setup(t);await server.locals.creditPoints("user-1",500,"test_seed","points-market-seed");
 const send=(key)=>request("/api/v1/points/redeem",json("POST",{productId:"mail-slot-1"},{"Idempotency-Key":key}));
 const [a,b]=await Promise.all([send("slot-redeem-concurrent-0001"),send("slot-redeem-concurrent-0002")]);
 assert.deepEqual([a.status,b.status].sort(),[201,409]);
 const winner=a.status===201?"slot-redeem-concurrent-0001":"slot-redeem-concurrent-0002";
 const replay=await send(winner);assert.equal(replay.status,200);assert.equal((await replay.json()).replayed,true);
 const quota=await (await request("/api/v1/email/quota")).json();assert.equal(quota.slotLimit,6);assert.equal(quota.extraSlots,1);
 const other=await (await request("/api/v1/points/catalog",{headers:{"x-test-user":"user-2"}})).json();assert.equal(other.points,0);assert.equal(other.redemptions.length,0);
 const data=JSON.parse(await fs.readFile(server.locals.dataFile,"utf8"));assert.equal(data.pointsRedemptions.filter(x=>x.userId==="user-1"&&x.productId==="mail-slot-1").length,1);assert.equal(data.pointsLedger.filter(x=>x.userId==="user-1"&&x.reason==="points_redeem:mail-slot-1"&&x.amount<0).length,1);
});

test("domain duration products deduct the exact configured points and issue 90/180-day qualifications",async t=>{
 const {request,server,dataFile}=await setup(t);await server.locals.creditPoints("user-1",800,"test_seed","domain-market-seed");
 const a=await request("/api/v1/points/redeem",json("POST",{productId:"domain-90"},{"Idempotency-Key":"domain-90-product-redeem-001"}));
 const b=await request("/api/v1/points/redeem",json("POST",{productId:"domain-180"},{"Idempotency-Key":"domain-180-product-redeem-001"}));assert.equal(a.status,201);assert.equal(b.status,201);
 const data=JSON.parse(await fs.readFile(dataFile,"utf8"));assert.equal(data.pointsLedger.filter(x=>x.userId==="user-1").reduce((n,x)=>n+x.amount,0),0);assert.deepEqual(data.users["user-1"].entitlements.map(x=>x.days),[90,180]);assert.equal(data.qualificationLedger.filter(x=>x.userId==="user-1"&&x.amount===1).length,2);
});

test("monthly 1GB capacity redemption updates the selected mailbox, records expiry and synchronizes provider",async t=>{
 const emailProvider=new EmailProvider({EMAIL_PROVIDER_MODE:"mock"});emailProvider.mailboxes.set("market-mailbox-1",{id:"market-mailbox-1",domain:"mail.example.com",prefix:"box",address:"box@mail.example.com",status:"active",capacityBytes:1073741824});const {request,server,dataFile}=await setup(t,{emailProvider});
 await server.locals.mutate(st=>{st.managed.mailboxes["market-mailbox-1"]={id:"market-mailbox-1",userId:"user-1",domain:"mail.example.com",address:"box@mail.example.com",status:"active",capacityBytes:1073741824};});
 await server.locals.creditPoints("user-1",500,"test_seed","capacity-market-seed");
 const r=await request("/api/v1/points/redeem",json("POST",{productId:"mail-capacity-1gb",mailboxId:"market-mailbox-1"},{"Idempotency-Key":"capacity-market-redeem-0001"}));assert.equal(r.status,201);
 const data=JSON.parse(await fs.readFile(dataFile,"utf8"));const mailbox=data.managed.mailboxes["market-mailbox-1"],redemption=data.pointsRedemptions[0];assert.equal(mailbox.capacityBytes,2147483648);assert.ok(Date.parse(mailbox.capacityExpiresAt)>Date.now());assert.equal(redemption.reward.providerSynced,true);assert.equal(data.pointsLedger.filter(x=>x.userId==="user-1").reduce((n,x)=>n+x.amount,0),0);
});

test("failed capacity fulfillment rolls back the reward, restores points and records a neutral failure",async t=>{
 const emailProvider=new EmailProvider({EMAIL_PROVIDER_MODE:"mock"});emailProvider.updateMailboxCapacity=async()=>{throw new Error("provider unavailable");};const {request,server,dataFile}=await setup(t,{emailProvider});
 await server.locals.mutate(st=>{st.managed.mailboxes["rollback-mailbox-1"]={id:"rollback-mailbox-1",userId:"user-1",domain:"mail.example.com",address:"box@mail.example.com",status:"active",capacityBytes:1073741824,capacityExpiresAt:"2027-01-01T00:00:00.000Z"};});
 await server.locals.creditPoints("user-1",500,"test_seed","capacity-rollback-seed");
 const r=await request("/api/v1/points/redeem",json("POST",{productId:"mail-capacity-1gb",mailboxId:"rollback-mailbox-1"},{"Idempotency-Key":"capacity-market-rollback-0001"}));assert.equal(r.status,503);assert.equal((await r.json()).message,"权益暂未生效，积分已退回，请稍后重试。");
 const data=JSON.parse(await fs.readFile(dataFile,"utf8"));assert.equal(data.managed.mailboxes["rollback-mailbox-1"].capacityBytes,1073741824);assert.equal(data.managed.mailboxes["rollback-mailbox-1"].capacityExpiresAt,"2027-01-01T00:00:00.000Z");assert.equal(data.pointsLedger.filter(x=>x.userId==="user-1").reduce((n,x)=>n+x.amount,0),500);assert.equal(data.pointsRedemptions[0].status,"failed");assert.equal(data.pointsLedger.filter(x=>x.redemptionId===data.pointsRedemptions[0].id&&x.amount>0).length,1);
});

test("points ledger, redemption and check-in records are user-scoped and searchable",async t=>{
 const {request,server}=await setup(t);await doCheckin(request,"user-1");await server.locals.creditPoints("user-1",300,"test_seed","search-points-seed");
 await request("/api/v1/points/redeem",json("POST",{productId:"domain-90"},{"Idempotency-Key":"search-domain-90-redeem-0001"}));
 const ledger=await (await request("/api/v1/points/ledger?q=domain-90&page=1&pageSize=10")).json();assert.equal(ledger.total,1);
 const redemptions=await (await request("/api/v1/points/redemptions?q=90%20%E5%A4%A9")).json();assert.equal(redemptions.total,1);
 const checkins=await (await request("/api/v1/points/checkins")).json();assert.equal(checkins.total,1);assert.equal(checkins.items[0].points,10);
 const other=await (await request("/api/v1/points/ledger",{headers:{"x-test-user":"user-2"}})).json();assert.equal(other.total,0);assert.equal(other.balance,0);
});

test("points product stock and per-user limits are enforced atomically",async t=>{
 const {request,server}=await setup(t);await server.locals.mutate(st=>{const x=st.pointsProducts.find(x=>x.id==="domain-90");x.stock=1;x.limitPerUser=1;});await server.locals.creditPoints("user-1",600,"test_seed","limit-market-seed");
 const first=await request("/api/v1/points/redeem",json("POST",{productId:"domain-90"},{"Idempotency-Key":"limit-domain-90-redeem-001"}));assert.equal(first.status,201);
 const second=await request("/api/v1/points/redeem",json("POST",{productId:"domain-90"},{"Idempotency-Key":"limit-domain-90-redeem-002"}));assert.equal(second.status,409);
 const data=JSON.parse(await fs.readFile(server.locals.dataFile,"utf8"));assert.equal(data.pointsProducts.find(x=>x.id==="domain-90").stock,0);assert.equal(data.pointsLedger.filter(x=>x.userId==="user-1"&&x.reason==="points_redeem:domain-90").length,1);
});
test("static-site dashboard APIs expose capabilities, upload real HTML and scope deployment history",async t=>{
 const {request}=await setup(t);
 const cap=await request("/api/v1/sites/capabilities"),capData=await cap.json();
 assert.equal(cap.status,200);assert.equal(capData.upload.enabled,true);assert.equal(capData.upload.maxSingleFileBytes,20*1024*1024);assert.equal(capData.upload.maxArchiveBytes,20*1024*1024);assert.equal(capData.upload.maxExpandedBytes,20*1024*1024);assert.equal(capData.upload.maxFiles,1000);assert.equal(capData.ai.enabled,false);
 const unavailable=await request("/api/v1/sites/ai/generate",json("POST",{prompt:"生成一个作品集"},{"Idempotency-Key":"site-ai-generate-0001"}));
 assert.equal(unavailable.status,503);assert.equal((await unavailable.json()).code,"AI_NOT_CONFIGURED");
 const uploaded=await request("/api/v1/sites/upload",json("POST",{name:"上传站点",fileName:"index.html",html:"<!doctype html><html><body><h1>Upload</h1></body></html>"}));
 assert.equal(uploaded.status,201);const result=await uploaded.json();assert.equal(result.site.source,"upload");
 const visit=await request("/api/v1/sites/"+result.site.id+"/visit");assert.equal(visit.status,200);assert.match(visit.headers.get("content-type"),/image\/gif/);const listed=await request("/api/v1/sites"),listedData=await listed.json();assert.equal(listedData.items[0].visitStats.todayPV,1);assert.equal(listedData.items[0].visitStats.todayUV,1);
 const history=await request("/api/v1/sites/"+result.site.id+"/deployments");assert.equal(history.status,200);assert.equal((await history.json()).deployments.length,1);
 const other=await request("/api/v1/sites/"+result.site.id+"/deployments",{headers:{"x-test-user":"user-2"}});
 assert.equal(other.status,404);
});


test("self-hosted mail API exposes authenticated quota, enforces send idempotency and issues no free API key",async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-mail-api-"));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 let ownershipToken="";const dnsLookup={resolve4:async()=>["209.33.161.100"],resolveTxt:async name=>name==="_qtdns-mail-verify.example.com"?(ownershipToken?[[ownershipToken]]:[]):name==="lynli.me"||name==="example.com"?[["v=spf1 include:spf.qiye.aliyun.com ip4:209.33.161.100 -all"]]:name==="mail._domainkey.lynli.me"||name==="mail._domainkey.example.com"?[["v=DKIM1; k=rsa; p=QUJDREVGR0hJSktMTU5PUFFSU1RVVldYWVo="]]:name==="_dmarc.lynli.me"||name==="_dmarc.example.com"?[["v=DMARC1; p=none;"]]:[],reverse:async()=>["mail.lynli.me"]};
 const publicKeyFile=path.join(dir,"mail.txt");await fs.writeFile(publicKeyFile,'p=QUJDREVGR0hJSktMTU5PUFFSU1RVVldYWVo=');let sends=0;
 const mailService=createMailService({stateFile:path.join(dir,"mail-state.json"),publicKeyFile,dnsLookup,egressProbe:async()=>true,localSmtpProbe:async()=>true,smtpSend:async()=>{sends++;return {queueId:"QMAIL123",accepted:["recipient@example.com"],rejected:[]};}});
 const {request}=await setup(t,{mailService});
 const status=await request("/api/v1/mail/status"),snapshot=await status.json();assert.equal(status.status,200);assert.equal(snapshot.plan.id,"free");assert.equal(snapshot.quota.dailyLimit,100);assert.equal(snapshot.ready,false);assert.equal(snapshot.sendReady,false);assert.equal(snapshot.channelStatus,"self_host_smtp_receipt_pending");
 const key="mail-api-idempotency-0001",payload={from:"noreply@lynli.me",to:"recipient@example.com",subject:"hello",text:"body"};
 const first=await request("/api/v1/mail/send",json("POST",payload,{"Idempotency-Key":key}));assert.equal(first.status,200);const firstBody=await first.json();assert.equal(firstBody.record.queueId,"QMAIL123");assert.equal(firstBody.record.deliveryStage,"local_queue_accepted");const readyAfterReceipt=await request("/api/v1/mail/status");const afterQueue=await readyAfterReceipt.json();assert.equal(afterQueue.sendReady,false);assert.equal(afterQueue.channelStatus,"self_host_smtp_relay_receipt_pending");assert.equal(afterQueue.channels.self_host_smtp.diagnostics.deliveryStage,"local_queue_accepted");
 const second=await request("/api/v1/mail/send",json("POST",payload,{"Idempotency-Key":key}));assert.equal(second.status,200);assert.equal((await second.json()).replayed,true);assert.equal(sends,1);
 const apiKey=await request("/api/v1/mail/api-keys",json("POST",{}));assert.equal(apiKey.status,403);assert.equal((await apiKey.json()).code,"MAIL_API_KEY_PLAN_REQUIRED");
 await mailService.setPlan("user-1","basic");
 const bound=await request("/api/v1/mail/domains",json("POST",{domain:"example.com"}));assert.equal(bound.status,201);const boundItem=(await bound.json()).item;assert.equal(boundItem.status,"ownership_pending");assert.equal(boundItem.txtName,"_qtdns-mail-verify");ownershipToken=boundItem.txtValue;
 const pending=await request("/api/v1/mail/domains/verify",json("POST",{domain:"example.com"}));assert.equal(pending.status,200);assert.equal((await pending.json()).item.ownershipVerified,true);
 const domains=await request("/api/v1/mail/domains"),domainItems=(await domains.json()).items;assert.equal(domainItems[0].status,"verified");assert.equal(domainItems[0].requiredRecords.length,4);
 const customSend=await request("/api/v1/mail/send",json("POST",{...payload,from:"notice@example.com"},{"Idempotency-Key":"mail-api-custom-domain-001"}));assert.equal(customSend.status,200);assert.equal((await customSend.json()).record.accepted,true);
 const issued=await mailService.issueApiKey("user-1");
 const bearerStatus=await request("/api/v1/mail/status",{headers:{Authorization:"Bearer "+issued.key}});assert.equal(bearerStatus.status,200);assert.equal((await bearerStatus.json()).plan.id,"basic");
 const bearerSend=await request("/api/v1/mail/send",json("POST",{...payload},{Authorization:"Bearer "+issued.key,"Idempotency-Key":"mail-api-bearer-idempotency-01"}));assert.equal(bearerSend.status,200);assert.equal((await bearerSend.json()).record.accepted,true);
 const testSend=await request("/api/v1/mail/test",json("POST",{...payload,subject:"test"},{"Idempotency-Key":"mail-api-test-idempotency-001"}));assert.equal(testSend.status,200);assert.equal((await testSend.json()).test,true);assert.equal(sends,4);
});

test("SafeW users can bind a verified notification email and receive event-based delivery records",async t=>{
 const sent=[];
 const emailProvider={ready:true,mock:false,mode:"http_mail_api",request:async(path,method,payload)=>{assert.equal(path,"/send");assert.equal(method,"POST");sent.push(payload);return {success:true,messageId:"mail-queue-"+sent.length};}};
 const provider={mode:"REAL",getDomainInfo:async()=>({data:{expiresAt:new Date(Date.now()+5*86400000).toISOString()}})};
 const {request,server}=await setup(t,{emailProvider,provider});
 const sendCode=await request("/api/v1/account/email/bind-code",json("POST",{email:"member@gmail.com"}));
 assert.equal(sendCode.status,200);const sendData=await sendCode.json();assert.equal(sendData.deliveryStatus,"accepted");
 assert.equal(sent[0].from,"Boss@lynli.me");assert.equal(sent[0].to,"member@gmail.com");
 const code=sent[0].text.match(/\b\d{6}\b/)[0];
 const verify=await request("/api/v1/account/email/verify",json("POST",{email:"member@gmail.com",code}));
 assert.equal(verify.status,200);assert.equal((await verify.json()).verified,true);
 const account=await request("/api/v1/account/email"),accountData=await account.json();
 assert.equal(account.status,200);assert.equal(accountData.verified,true);assert.equal(accountData.emailMasked,"me***@gmail.com");
 await server.locals.mutate(st=>{st.orders.order1={id:"order1",userId:"user-1",domain:"member.example.com",status:"succeeded",paymentStatus:"settled",amountUsd:"12.00",currency:"USD",completedAt:"2026-12-21T00:00:00.000Z"};st.managedDomains["formal.example.com"]={domain:"formal.example.com",userId:"user-1",status:"active",expiresAt:null};});
 const purchase=await server.locals.sendPurchaseEmail("order1","user-1");assert.equal(purchase.status,"accepted");
 await server.locals.sweepDomainExpiryEmails();
 assert.equal(sent.length,3);
 assert.equal(sent[1].subject,"晴天域礼购买成功通知");assert.equal(sent[2].subject,"晴天域礼域名到期提醒");
 const logs=await server.locals.transactionalMail.listDeliveries("user-1");
 assert.ok(logs.some(x=>x.variant==="purchase"&&x.status==="accepted"));
 assert.ok(logs.some(x=>x.variant==="expiry"&&x.status==="accepted"));
 const state=JSON.parse(await fs.readFile(server.locals.dataFile,"utf8"));
 assert.ok(state.managedDomains["formal.example.com"].expiresAt);
 assert.ok(state.managedDomains["formal.example.com"].emailReminders["7d"]);
});

test("notification email transport failures are recorded without claiming delivery",async t=>{
 const {request}=await setup(t,{env:{NODE_ENV:"test"}});
 const sent=await request("/api/v1/account/email/bind-code",json("POST",{email:"member@gmail.com"}));
 assert.equal(sent.status,503);assert.equal((await sent.json()).code,"EMAIL_DELIVERY_FAILED");
 const history=await request("/api/v1/account/email/deliveries"),data=await history.json();
 assert.equal(history.status,200);assert.equal(data.items.length,1);
 assert.equal(data.items[0].status,"failed");assert.equal(data.items[0].reason,"EMAIL_TRANSPORT_UNAVAILABLE");
 assert.doesNotMatch(JSON.stringify(data),/Boss@lynli\.me|member@gmail\.com/);
});


test("version API reports the deployed commit from the server deployment record",async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-version-test-"));
 t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const deployRecordPath=path.join(dir,"last-success.json");
 const commitSha="a".repeat(40);
 const archiveSha256="b".repeat(64);
 await fs.writeFile(deployRecordPath,JSON.stringify({commitSha,archiveSha256,deployedAt:"2026-12-20T23:54:29.912Z",deployedFileHashes:{"server/index.js":"c".repeat(64),"index.html":"d".repeat(64)}}));
 const {request}=await setup(t,{authUser:null,deployRecordPath});
 const response=await request("/api/v1/version");
 const data=await response.json();
 assert.equal(response.status,200);
 assert.equal(data.status,"ok");
 assert.equal(data.commitSha,commitSha);
 assert.equal(data.archiveSha256,archiveSha256);
 assert.equal(data.deployedAt,"2026-12-20T23:54:29.912Z");
 assert.equal(data.deployedFileCount,2);
 assert.match(data.runtimeStartedAt,/^\d{4}-\d{2}-\d{2}T/);
});


test("permanent subdomain claims consume a separate admin-granted credit and have no expiry",async t=>{
  const {request}=await setup(t,{freeSubdomainSuffixes:["lynli.me"],env:{QTDNS_ADMIN_IDS:"14051706"}});
  const grant=await request("/api/v1/admin/users/permanent-claims/grant",json("POST",{userId:"user-1",amount:2,reason:"测试发放永久次数"},{"Idempotency-Key":"permanent-grant-test-0001","x-test-user":"14051706"}));
  assert.equal(grant.status,200);assert.equal((await grant.json()).permanentClaimCredits,2);
  const replayGrant=await request("/api/v1/admin/users/permanent-claims/grant",json("POST",{userId:"user-1",amount:2,reason:"测试发放永久次数"},{"Idempotency-Key":"permanent-grant-test-0001","x-test-user":"14051706"}));
  assert.equal(replayGrant.status,200);assert.equal((await replayGrant.json()).permanentClaimCredits,2);
  const before=await request("/api/v1/account/overview");assert.equal((await before.json()).permanentClaimCredits,2);
  const token=(await (await request("/api/v1/subdomains/token")).json()).claimToken;
  const created=await request("/api/v1/subdomains/claims",json("POST",{domain:"forever.lynli.me",claimToken:token,duration:"permanent"},{"Idempotency-Key":"permanent-domain-claim-0001"}));
  assert.equal(created.status,201);const body=await created.json();assert.equal(body.claim.isPermanent,true);assert.equal(body.claim.durationDays,null);assert.equal(body.claim.expiresAt,null);
  const after=await request("/api/v1/account/overview");const account=await after.json();assert.equal(account.permanentClaimCredits,1);assert.equal(account.claimCredits,0);
  const replay=await request("/api/v1/subdomains/claims",json("POST",{domain:"forever.lynli.me",claimToken:token,duration:"permanent"},{"Idempotency-Key":"permanent-domain-claim-0001"}));
  assert.equal(replay.status,200);assert.equal((await replay.json()).claim.isPermanent,true);
});


test("account profile supports validated nickname and avatar updates",async t=>{
 const {request}=await setup(t);
 const before=await request("/api/v1/account/profile");assert.equal(before.status,200);assert.equal((await before.json()).profile.name,"Test");
 const renamed=await request("/api/v1/account/profile",json("PATCH",{name:"晴天测试用户"}));assert.equal(renamed.status,200);assert.equal((await renamed.json()).profile.name,"晴天测试用户");
 const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),Buffer.alloc(80)]).toString("base64");
 const avatar=await request("/api/v1/account/profile/avatar",json("POST",{dataUrl:"data:image/png;base64,"+png}));assert.equal(avatar.status,200);assert.equal((await avatar.json()).saved,true);
 const invalid=await request("/api/v1/account/profile/avatar",json("POST",{dataUrl:"data:image/svg+xml;base64,PHN2Zz4="}));assert.equal(invalid.status,400);
});
test("browser account password change rechecks current password and account deletion revokes access",async t=>{
 const {request,server}=await setup(t,{authUser:req=>({id:"user-1",name:"Test",browserAuth:true,authProvider:"email"})});
 const salt="fixed-account-password-salt",password="CurrentPass123";
 const digest=await new Promise((resolve,reject)=>crypto.scrypt(password,salt,64,(e,d)=>e?reject(e):resolve(d.toString("hex"))));
 await server.locals.mutate(st=>{st.users["user-1"]={userId:"user-1",accountStatus:"active",email:"member@example.com",passwordSalt:salt,passwordHash:digest};});
 const wrong=await request("/api/v1/account/password/change",json("POST",{currentPassword:"wrong",newPassword:"NewPassword123"}));assert.equal(wrong.status,403);
 const changed=await request("/api/v1/account/password/change",json("POST",{currentPassword:password,newPassword:"NewPassword123"}));assert.equal(changed.status,200);
 const deleted=await request("/api/v1/account/delete",json("POST",{confirmation:"DELETE",password:"NewPassword123"}));assert.equal(deleted.status,200);assert.equal((await deleted.json()).closed,true);
 const blocked=await request("/api/v1/account/profile");assert.equal(blocked.status,403);
});
test("campaign redemption codes grant an enabled existing site product once",async t=>{
 const {request,server}=await setup(t,{authUser:req=>({id:String(req.headers["x-test-user"]||"user-1"),isAdmin:String(req.headers["x-test-user"]||"")==="admin"})});
 const created=await request("/api/v1/admin/redeem-codes",json("POST",{productId:"domain-90",count:1,maxUses:1},{"x-test-user":"admin"}));assert.equal(created.status,201);
 const code=(await created.json()).codes[0];assert.match(code,/^[A-F0-9]{16}$/);
 const redeemed=await request("/api/v1/redeem-codes/redeem",json("POST",{code}));assert.equal(redeemed.status,200);assert.equal((await redeemed.json()).item.rewardSummary,"90 天域名领取资格已发放");
 const duplicate=await request("/api/v1/redeem-codes/redeem",json("POST",{code}));assert.equal(duplicate.status,400);assert.equal((await duplicate.json()).code,"PROMO_CODE_EXHAUSTED");
});
test("developer gateway keys are limited to owned products and can be revoked",async t=>{
 const {request,server}=await setup(t);
 await server.locals.mutate(st=>{st.claims["api-test.lynli.me"]={userId:"user-1",status:"active",createdAt:new Date().toISOString()};});
 const catalog=await request("/api/v1/developer/catalog");assert.equal(catalog.status,200);assert.deepEqual((await catalog.json()).scopes,["domains:read"]);
 const created=await request("/api/v1/developer/keys",json("POST",{name:"integration",scopes:["domains:read"]}));assert.equal(created.status,201);
 const key=(await created.json()).key;assert.match(key.token,/^qtdns_live_/);
 const gateway=await request("/api/gateway/v1/domains",{headers:{authorization:"Bearer "+key.token}});assert.equal(gateway.status,200);assert.equal((await gateway.json()).items[0].domain,"api-test.lynli.me");
 const revoked=await request("/api/v1/developer/keys/"+key.id,{method:"DELETE"});assert.equal(revoked.status,200);
 const denied=await request("/api/gateway/v1/domains",{headers:{authorization:"Bearer "+key.token}});assert.equal(denied.status,401);
});
