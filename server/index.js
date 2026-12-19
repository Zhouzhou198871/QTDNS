"use strict";
const http = require("node:http");
const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const net = require("node:net");
const { SpaceshipProvider, MockSpaceshipProvider, createProvider } = require("./spaceship");
const { createPaymentProvider } = require("./payment");

const GROUPS = [
  { id: 10000964761, key:"loveso", name: "爱搜万能搜索神器", url: "https://sfw.bar/loveso" },
  { id: 10000981331, key:"qingtian", name: "DNS免费领取交流群", url: "https://sfw.bar/DNSJLQ" }
];
const ADMIN_ID = "14051706";
const DEFAULT_SUBDOMAIN_POOLS = ["shuji.cc.cd","xiaochu.de5.net","lynli.kz.ci","mtproxy.de5.net","socks5.kz.ci","lynli.de5.net"];
const RESERVED = new Set(["www","api","admin","root","support","help","mail","ftp","smtp","ns1","ns2","test","demo","localhost","qtdns","spaceship","billing","status","cdn"]);
const DNS_TYPES = new Set(["A","AAAA","CNAME","TXT","MX","SRV"]);
const DOMAIN_RE = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i;

function send(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" });
  res.end(JSON.stringify(body));
}
async function bodyJson(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 65536) throw Object.assign(new Error("REQUEST_TOO_LARGE"), { status: 413 });
  }
  try { return raw ? JSON.parse(raw) : {}; } catch { throw Object.assign(new Error("INVALID_JSON"), { status: 400 }); }
}
function verifyInitData(initData, botToken, maxAge = 3600) {
  if (!initData || !botToken) return null;
  const p = new URLSearchParams(initData);
  const hash = p.get("hash");
  const authDate = Number(p.get("auth_date"));
  const now = Math.floor(Date.now() / 1000);
  if (!hash || !Number.isFinite(authDate) || authDate > now + 60 || now - authDate > maxAge) return null;
  const check = [...p.entries()].filter(([k]) => k !== "hash").sort(([a],[b]) => a.localeCompare(b)).map(([k,v]) => k + "=" + v).join("\n");
  const secret = crypto.createHmac("sha256", "WebAppData").update(botToken).digest();
  const expected = crypto.createHmac("sha256", secret).update(check).digest("hex");
  const a = Buffer.from(expected, "hex"), b = Buffer.from(hash, "hex");
  if (a.length !== b.length || !crypto.timingSafeEqual(a,b)) return null;
  try {
    const u = JSON.parse(p.get("user") || "null");
    if (!u || !Number.isSafeInteger(Number(u.id))) return null;
    return { id: String(u.id), name: [u.first_name,u.last_name].filter(Boolean).join(" "), username: u.username || "" };
  } catch { return null; }
}
function normalizeSuffix(s) {
  const value = String(s || "").trim().toLowerCase().replace(/^\./,"").replace(/\.$/,"");
  const labels = value.split(".");
  if (labels.length < 2 || labels.some(x => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(x))) return "";
  return "." + value;
}
function publicProviderError(error) {
  const status=Number(error&&error.status)||0;
  if(status===401)return {code:"SERVICE_AUTH_UNAVAILABLE",message:"上游认证未完成，暂不可查询。"};
  if(status===403)return {code:"SERVICE_PERMISSION_UNAVAILABLE",message:"当前服务权限暂不可用，请稍后重试。"};
  if(status===404)return {code:"RESOURCE_NOT_FOUND",message:"未找到对应资源，请刷新后重试。"};
  if(status===409)return {code:"RESOURCE_CONFLICT",message:"当前资源状态已变化，请刷新后重试。"};
  if(status===422)return {code:"REQUEST_NOT_ACCEPTED",message:"当前请求暂未被接受，请检查填写内容。"};
  if(status===429)return {code:"SERVICE_BUSY",message:"请求较多，请稍后重试。"};
  if(status===423)return {code:"OPERATION_DISABLED",message:"该操作当前未开放。"};
  if(status===400)return {code:"INVALID_REQUEST",message:"提交内容有误，请检查后重试。"};
  return {code:"SERVICE_TEMPORARILY_UNAVAILABLE",message:"服务暂时不可用，请稍后重试。"};
}
function typeIsSrv(r) { return String(r && r.type || "").toUpperCase() === "SRV"; }
function validRecord(r) {
  if (!r || !DNS_TYPES.has(String(r.type || "").toUpperCase())) return false;
  const name = String(r.name || "").trim();
  const value = String(r.address || r.text || "").trim();
  if (!name || name.length > 253 || !value || value.length > 2048) return false;
  if (r.ttl !== undefined && (!Number.isInteger(Number(r.ttl)) || Number(r.ttl)<60 || Number(r.ttl)>86400)) return false;
  if (name !== "@" && !(typeIsSrv(r) ? /^(?:_[a-z0-9-]{1,62}|[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(?:\.(?:_[a-z0-9-]{1,62}|[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?))*$/i : /^(?:\*\.)?(?:[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?)(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/i).test(name)) return false;
  const type = String(r.type).toUpperCase();
  if (type === "A" && net.isIP(value) !== 4) return false;
  if (type === "AAAA" && net.isIP(value) !== 6) return false;
  if ((type === "CNAME" || type === "MX") && !DOMAIN_RE.test(value)) return false;
  if (type === "SRV" && !/^(?:\d{1,5}\s+){2}\d{1,5}\s+[a-z0-9.-]+$/i.test(value)) return false;
  if (type === "MX" && r.priority !== undefined && (!Number.isInteger(Number(r.priority)) || Number(r.priority)<0 || Number(r.priority)>65535)) return false;
  return true;
}
function defaultState() {
  return { orders: {}, orderKeys: {}, quotes: {}, domainLocks: {}, claims: {}, claimKeys: {}, claimTokens: {}, dns: {}, managedDomains: {}, notifications: [], events: [], managed: { instances: {}, tickets: {}, monitors: {}, mailRoutes: {}, certificates: {}, backups: {}, domainActions: {}, invites: {} } };
}
function createApiServer(options = {}) {
  const env = options.env || process.env;
  const provider = options.provider || createProvider(env, options.fetchImpl || fetch);
  const paymentProvider = options.paymentProvider || createPaymentProvider(env, provider.mode || "REAL");
  const dataFile = options.dataFile || env.QTDNS_STATE_FILE || "/var/lib/qtdns/state.json";
  const origins = new Set(options.allowedOrigins || String(env.QTDNS_ALLOWED_ORIGINS || "").split(",").map(x => x.trim()).filter(Boolean));
  const configuredPools = (options.freeSubdomainSuffixes || String(env.QTDNS_FREE_DOMAIN_SUFFIXES || "").split(",")).map(normalizeSuffix).filter(Boolean);
  const poolDefaults = [...new Set(configuredPools.length ? configuredPools : DEFAULT_SUBDOMAIN_POOLS.map(x => "." + x))];
  const botToken = env.QTDNS_BOT_TOKEN || env.BOT_TOKEN || env.SAFEW_BOT_TOKEN || "";
  const apiBase = String(env.SAFEW_API_BASE || "https://api.safew.im").replace(/\/+$/,"");
  let state = defaultState();
  let loaded = false;
  let writeChain = Promise.resolve();

  async function load() {
    if (loaded) return;
    try { state = { ...defaultState(), ...JSON.parse(await fs.readFile(dataFile,"utf8")) }; }
    catch (e) { if (e.code !== "ENOENT") throw e; }
    state.managedDomains ||= {}; state.claims ||= {}; state.claimKeys ||= {};
    let changed=false;
    if (!Array.isArray(state.subdomainPools)) {
      state.subdomainPools=poolDefaults.map(suffix=>({suffix,enabled:true,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}));
      changed=true;
    }
    for (const [domain,item] of Object.entries(state.managedDomains)) if (item && item.source === "admin_preseed") { delete state.managedDomains[domain]; changed=true; }
    for (const [domain,item] of Object.entries(state.claims)) if (item && item.source === "admin_preseed") { delete state.claims[domain]; changed=true; }
    loaded=true; if(changed) await persist();
  }
  async function enabledPoolSuffixes() { return read(st => (st.subdomainPools || []).filter(x => x.enabled).map(x => x.suffix)); }
  async function persist() {
    await fs.mkdir(path.dirname(dataFile), { recursive: true });
    const tmp = dataFile + ".tmp";
    await fs.writeFile(tmp, JSON.stringify(state), { mode: 0o600 });
    await fs.rename(tmp, dataFile);
  }
  async function mutate(fn) {
    const task = writeChain.then(async () => { await load(); const value = await fn(state); await persist(); return value; });
    writeChain = task.catch(() => {});
    return task;
  }
  async function read(fn) {
    await writeChain; await load(); return fn(state);
  }
  async function membership(userId) {
    if (options.membershipCheck) {
      const result = await options.membershipCheck(userId);
      return typeof result === "boolean" ? { verified: result, groups: GROUPS.map(g => ({ key: g.key || String(g.id), title: g.name, chatId: g.id, joined: result, url: g.url })) } : result;
    }
    if (!botToken) throw Object.assign(new Error("BOT_TOKEN_MISSING"), { status: 503 });
    const result = await Promise.all(GROUPS.map(async g => {
      const r = await (options.fetchImpl || fetch)(apiBase + "/bot" + botToken + "/getChatMember", {
        method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify({chat_id:g.id,user_id:userId}), signal:AbortSignal.timeout(10000)
      });
      const d = await r.json().catch(()=>({}));
      if (!r.ok || !d.ok || !d.result) throw Object.assign(new Error("MEMBERSHIP_LOOKUP_FAILED"), { status:502 });
      const s=d.result.status;
      const joined=["member","administrator","creator"].includes(s) || (s==="restricted" && d.result.is_member===true);
      return { key:g.key, title:g.name, chatId:g.id, status:s, joined, url:g.url };
    }));
    return { verified: result.every(x => x.joined), groups: result };
  }
  async function auth(req, body) {
    const initData = req.headers["x-safew-init-data"] || (body && body.initData) || "";
    const user = typeof options.authUser === "function" ? await options.authUser(req, body) : (options.authUser || verifyInitData(initData, botToken));
    if (!user) throw Object.assign(new Error("SAFEW_INIT_DATA_INVALID"), { status:401 });
    if (String(user.id) === ADMIN_ID) { user.isAdmin=true; user.membership={verified:true,adminWhitelist:true,groups:[]}; return user; }
    const m = await membership(user.id);
    if (m === true || (m && m.verified)) { user.membership = m === true ? {verified:true,groups:[]} : m; return user; }
    throw Object.assign(new Error("MEMBERSHIP_REQUIRED"), { status:403 });
  }
  async function queueNotice(userId, text) {
    await mutate(s => { s.notifications.push({ id:crypto.randomUUID(), userId:String(userId), text, status:"queued", attempts:0, createdAt:new Date().toISOString() }); });
  }
  async function notifyWorker() {
    if (!botToken || options.disableWorker) return;
    const pending = await read(s => s.notifications.filter(n => n.status === "queued" || (n.status === "retry" && n.attempts < 5)).slice(0,10));
    for (const n of pending) {
      try {
        const r = await (options.fetchImpl || fetch)(apiBase + "/bot" + botToken + "/sendMessage", {
          method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify({chat_id:n.userId,text:n.text,disable_web_page_preview:true}), signal:AbortSignal.timeout(10000)
        });
        const d = await r.json().catch(()=>({}));
        await mutate(s => { const item=s.notifications.find(x=>x.id===n.id); if (item) { item.status = r.ok && d.ok ? "sent" : "retry"; item.attempts++; item.lastAttemptAt=new Date().toISOString(); } });
      } catch {
        await mutate(s => { const item=s.notifications.find(x=>x.id===n.id); if (item) { item.status="retry"; item.attempts++; item.lastAttemptAt=new Date().toISOString(); } });
      }
    }
  }
  const worker = options.disableWorker ? null : setInterval(() => notifyWorker().catch(()=>{}), 3000);
  if (worker && worker.unref) worker.unref();
  async function recoverPendingOrders() {
    const pending=await read(s=>Object.values(s.orders).filter(o=>["charging","payment_confirmed","awaiting_confirmation","processing"].includes(o.status)).slice(0,20));
    for(const order of pending) {
      const age=Date.now()-Date.parse(order.updatedAt||order.createdAt);
      if(age>15*60*1000) {
        let refund={status:provider.mode==="REAL"?"upstream_timeout":"refund_pending"};
        if(provider.mode!=="REAL"&&(order.paymentStatus==="paid"||order.paymentStatus==="mock_charged")) { try { refund=await paymentProvider.refund(order,"ORDER_TIMEOUT"); } catch {} }
        await mutate(s=>{const o=s.orders[order.id];if(!o||!["charging","payment_confirmed","awaiting_confirmation","processing"].includes(o.status))return;o.status="failed";o.failureReason="ORDER_TIMEOUT";o.paymentStatus=refund.status||o.paymentStatus;delete s.domainLocks[o.domain];});
        await queueNotice(order.userId,"订单超时，已停止处理："+order.domain);
        continue;
      }
      if(order.status==="processing" && order.operationId) {
        try {
          const op=await provider.getAsyncOperation(order.operationId), status=String(op.data.status||"pending").toLowerCase();
          if(status==="success") {
            await mutate(s=>{const o=s.orders[order.id];if(o&&o.status==="processing"){o.status="succeeded";o.registrationStatus="registered";if(provider.mode==="REAL")o.paymentStatus="settled";o.completedAt=new Date().toISOString();delete s.domainLocks[o.domain];}});
            await queueNotice(order.userId,"域名购买成功："+order.domain);
          } else if(status==="failed") {
            let refund={status:provider.mode==="REAL"?"upstream_failed":"refund_pending"};if(provider.mode!=="REAL"){try{refund=await paymentProvider.refund(order,"UPSTREAM_OPERATION_FAILED");}catch{}}
            await mutate(s=>{const o=s.orders[order.id];if(o&&o.status==="processing"){o.status="failed";o.registrationStatus="failed";o.failureReason="UPSTREAM_OPERATION_FAILED";o.paymentStatus=refund.status;delete s.domainLocks[o.domain];}});
            await queueNotice(order.userId,"域名购买失败，款项回滚流程已启动："+order.domain);
          }
        } catch {}
      }
    }
    await mutate(s=>{for(const o of Object.values(s.orders)){if(o.status==="quoted"&&o.expiresAt&&Date.now()>o.expiresAt){o.status="expired";delete s.domainLocks[o.domain];}}});
  }
  const recoveryWorker=options.disableWorker?null:setInterval(()=>recoverPendingOrders().catch(()=>{}),10000);
  if(recoveryWorker&&recoveryWorker.unref)recoveryWorker.unref();
  if (provider.mode === "REAL") {
    provider.selfTest = { status:provider.configured?"running":"credentials_missing", contacts:"not_checked", checkedAt:new Date().toISOString() };
    if (provider.configured) provider.listDomains(1,0).then(async () => {
      provider.selfTest={status:"passed",contacts:"checking",checkedAt:new Date().toISOString()};
      if (typeof provider.getDefaultContacts === "function") {
        try {
          const contacts=await provider.getDefaultContacts();
          const envPath=env.QTDNS_ENV_FILE||"/opt/qtdns/.env";
          let raw="";try{raw=await fs.readFile(envPath,"utf8");}catch{}
          const values=new Map(raw.split(/\r?\n/).filter(Boolean).map(line=>{const i=line.indexOf("=");return i<0?[line,""]:[line.slice(0,i),line.slice(i+1)];}));
          for(const role of ["registrant","admin","tech","billing"])if(contacts[role])values.set("SPACESHIP_CONTACT_"+role.toUpperCase(),contacts[role]);
          await fs.writeFile(envPath,[...values].map(([k,v])=>k+"="+v).join("\n")+"\n",{mode:0o600});
          await fs.chmod(envPath,0o600);
          provider.selfTest.contacts="verified_and_saved";
        } catch(e) { provider.selfTest.contacts=e.status===403?"permission_required":e.message==="CONTACT_DETAILS_REQUIRED"?"existing_contacts_not_found_contact_data_required":"unavailable"; }
      }
    }).catch(e => { provider.selfTest={status:"failed",httpStatus:Number(e.status)||0,contacts:"not_checked",checkedAt:new Date().toISOString()}; });
  }

  async function route(req,res) {
    const origin=req.headers.origin;
    if (origin) {
      if (!origins.has(origin)) { req.resume(); return send(res,403,{code:"ORIGIN_NOT_ALLOWED"}); }
      res.setHeader("access-control-allow-origin",origin);
      res.setHeader("access-control-allow-methods","GET,POST,PUT,DELETE,OPTIONS");
      res.setHeader("access-control-allow-headers","Content-Type,X-SafeW-Init-Data,Idempotency-Key");
      res.setHeader("vary","Origin");
    }
    if (req.method==="OPTIONS") { req.resume(); res.writeHead(204); return res.end(); }
    const u=new URL(req.url,"http://localhost"), p=u.pathname;
    try {
      if (req.method==="GET" && p==="/health") {
        const mode=provider.mode || (provider instanceof MockSpaceshipProvider ? "MOCK" : "REAL");
        const probe=provider.selfTest||{}, upstreamState=probe.status==="passed"?"authenticated":probe.httpStatus===401?"unauthenticated":probe.status==="credentials_missing"?"credentials_missing":"not_verified";
        return send(res,200,{status:"ok",mode,integrations:{safeWAuth:botToken?"configured":"not_configured",membershipCheck:botToken||options.authUser?"server_checked_on_request":"not_configured",domainProvider:upstreamState,domains:upstreamState,orders:"local_transactional",dns:String(env.ENABLE_REAL_DNS_WRITE||"false")==="true"?"write_enabled":"write_disabled",notifications:botToken?"worker_enabled":"worker_not_configured"},realPurchaseEnabled:String(env.ENABLE_REAL_PURCHASE||"false")==="true",realDnsWriteEnabled:String(env.ENABLE_REAL_DNS_WRITE||"false")==="true",payment:paymentProvider.mode,domainServiceCheck:provider.selfTest||null});
      }
      if (req.method==="GET" && p==="/api/v1/subdomains/options") {
        const pools=await read(st=>(st.subdomainPools||[]).map(({suffix,enabled})=>({suffix,enabled})).filter(x=>x.enabled));
        return send(res,200,{suffixes:pools.map(x=>x.suffix),pools});
      }
      if (req.method==="GET" && p==="/api/v1/admin/subdomains/pools") {
        const user=await auth(req,{}); if(!user.isAdmin)return send(res,403,{code:"ADMIN_REQUIRED"});
        return send(res,200,{pools:await read(st=>st.subdomainPools||[])});
      }
      if (req.method==="PUT" && p==="/api/v1/admin/subdomains/pools") {
        const b=await bodyJson(req),user=await auth(req,b); if(!user.isAdmin)return send(res,403,{code:"ADMIN_REQUIRED"});
        const requested=Array.isArray(b.pools)?b.pools:[];
        const result=await mutate(st=>{for(const item of requested){const suffix=normalizeSuffix(item.suffix);if(!poolDefaults.includes(suffix))continue;const pool=st.subdomainPools.find(x=>x.suffix===suffix);if(pool){pool.enabled=Boolean(item.enabled);pool.updatedAt=new Date().toISOString();}}return st.subdomainPools;});
        return send(res,200,{pools:result});
      }
      if (req.method==="GET" && p==="/api/v1/subdomains/check") {
        const prefix=String(u.searchParams.get("prefix")||"").trim().toLowerCase();
        const suffix=normalizeSuffix(u.searchParams.get("suffix"));
        if(!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(prefix))return send(res,200,{valid:false,available:false,reason:"前缀格式不正确"});
        if(RESERVED.has(prefix))return send(res,200,{valid:false,available:false,reason:"该前缀为系统保留词"});
        const pool=await read(st=>(st.subdomainPools||[]).find(x=>x.suffix===suffix&&x.enabled));
        if(!pool)return send(res,200,{valid:false,available:false,reason:"该基础池当前未开放"});
        const domain=prefix+suffix;
        const exists=await read(st=>Boolean(st.claims[domain]||st.managedDomains[domain]));
        return send(res,200,{valid:true,available:!exists,domain,reason:exists?"该域名已被领取":"可以领取"});
      }
      if (req.method==="GET" && p==="/api/v1/account/limits") {
        const user=await auth(req,{}), today=new Date().toISOString().slice(0,10);
        const limits=await read(st=>{
          const active=o=>o.currency==="USD"&&["processing","awaiting_confirmation","succeeded"].includes(o.status)&&String(o.createdAt||"").slice(0,10)===today;
          const all=Object.values(st.orders).filter(active).reduce((n,o)=>n+Number(o.amount||0),0);
          const own=Object.values(st.orders).filter(o=>o.userId===user.id&&active(o)).reduce((n,o)=>n+Number(o.amount||0),0);
          const userLimit=Number(env.SPACESHIP_USER_DAILY_LIMIT_USD||10), globalLimit=Number(env.SPACESHIP_DAILY_LIMIT_USD||25), orderLimit=Number(env.SPACESHIP_MAX_ORDER_USD||10);
          const probe=provider.selfTest||{};
          const upstreamBalance=probe.httpStatus===401?{status:"unauthenticated",message:"上游未认证，暂不可读取余额"}:probe.httpStatus===403?{status:"permission_required",message:"上游权限不足，暂不可读取余额"}:{status:"not_available",message:"上游余额接口尚未验证；当前仅展示内部额度"};
          return {currency:"USD",basis:"internal_order_limits",singleOrderLimit:orderLimit,dailyUserLimit:userLimit,dailyUserUsed:Number(own.toFixed(2)),dailyUserRemaining:Number(Math.max(0,userLimit-own).toFixed(2)),dailyGlobalLimit:globalLimit,dailyGlobalUsed:Number(all.toFixed(2)),dailyGlobalRemaining:Number(Math.max(0,globalLimit-all).toFixed(2)),upstreamBalance};
        });
        return send(res,200,{accountType:"额度与限额（非上游余额）",...limits});
      }
      if (req.method==="GET" && p==="/api/v1/subdomains/search") {
        const user=await auth(req,{}), q=String(u.searchParams.get("q")||"").trim().toLowerCase();
        const claimableSuffixes=await enabledPoolSuffixes();
        if(!q)return send(res,200,{items:[],claimableSuffixes});
        const items=await read(st=>[...Object.values(st.managedDomains||{}),...Object.values(st.claims||{})].filter(x=>x.userId===user.id&&(x.domain.includes(q)||x.domain.split(".")[0].startsWith(q))));
        return send(res,200,{items,claimableSuffixes,query:q});
      }
      if (req.method==="POST" && p==="/api/safew/auth") {
        const b=await bodyJson(req), user=await auth(req,b);
        return send(res,200,{authenticated:true,user:{id:user.id,name:user.name,username:user.username},membership:user.membership||{verified:true,groups:[]}});
      }
      if (req.method==="GET" && p==="/api/v1/domains") {
        const user=await auth(req,{});
        const take=Math.min(100,Math.max(1,Number(u.searchParams.get("take")||100))), skip=Math.max(0,Number(u.searchParams.get("skip")||0));
        const own=await read(st=>[...Object.values(st.managedDomains||{}),...Object.values(st.claims||{})].filter(x=>x.userId===user.id && x.source!=="admin_preseed"));
        let upstream=[],upstreamStatus="not_checked";
        try { const result=await provider.listDomains(take,skip), data=result.data||{}; upstream=data.items||data.domains||[]; upstreamStatus="authenticated"; }
        catch(error){upstreamStatus=Number(error.status)===401?"unauthenticated":"unavailable";}
        const merged=new Map(); for(const item of [...upstream,...own]){const key=String(item.domain||item.name||"").toLowerCase();if(key)merged.set(key,{...item,domain:key});}
        return send(res,200,{domains:[...merged.values()],total:merged.size,upstreamStatus,upstreamMessage:upstreamStatus==="unauthenticated"?"上游认证待完成":upstreamStatus==="authenticated"?"上游查询已完成":"上游暂不可用"});
      }
      if (req.method==="POST" && p.startsWith("/api/v1/domains/") && p!=="/api/v1/domains/availability" && p.split("/").length===5) {
        const b=await bodyJson(req), user=await auth(req,b), domain=decodeURIComponent(p.split("/")[4]).toLowerCase();
        const order=await read(s=>s.orders[String(b.orderId||"")]);
        if(!order||order.userId!==user.id||order.domain!==domain)return send(res,404,{code:"PAID_ORDER_NOT_FOUND"});
        if(order.paymentStatus!=="paid"&&order.paymentStatus!=="mock_charged")return send(res,409,{code:"PAYMENT_NOT_CONFIRMED"});
        if(order.registrationStatus!=="not_submitted")return send(res,409,{code:"REGISTRATION_ALREADY_SUBMITTED"});
        if(provider.mode==="REAL"&&String(env.ENABLE_REAL_PURCHASE||"false")!=="true")return send(res,423,{code:"REAL_PURCHASE_DISABLED"});
        try{
          const payload=provider.mode==="MOCK"?{years:order.years}:{autoRenew:false,years:order.years,privacyProtection:{level:"high",userConsent:true},contacts:{registrant:env.SPACESHIP_CONTACT_REGISTRANT||"",admin:env.SPACESHIP_CONTACT_ADMIN||"",tech:env.SPACESHIP_CONTACT_TECH||"",billing:env.SPACESHIP_CONTACT_BILLING||""}};
          const result=await provider.registerDomain(domain,payload);
          await mutate(s=>{const o=s.orders[order.id];o.status=result.confirmationToken?"awaiting_confirmation":"processing";o.confirmationToken=result.confirmationToken||null;o.operationId=result.operationId||null;o.registrationStatus="submitted";o.updatedAt=new Date().toISOString();});
          return send(res,202,{order:await read(s=>s.orders[order.id]),confirmationRequired:Boolean(result.confirmationToken)});
        }catch(error){const safe=publicProviderError(error);return send(res,Number(error.status)||502,safe);}
      }
      if (req.method==="POST" && p==="/api/v1/domains/availability") {
        const b=await bodyJson(req), user=await auth(req,b);
        const domain=String(b.domain||"").trim().toLowerCase().replace(/\.$/,"");
        if (!DOMAIN_RE.test(domain)) return send(res,400,{code:"INVALID_DOMAIN"});
        const internal=await read(st=>st.claims?.[domain]||st.managedDomains?.[domain]||null);
        if(internal)return send(res,200,{domain,type:"secondary_domain",available:false,ownershipVerified:internal.ownershipVerified===true,status:internal.status,dnsStatus:internal.dnsStatus,message:"该域名已被领取或已存在。"});
        const result=await provider.checkAvailability([domain]);
        const item=(result.data.domains||[]).find(x=>String(x.domain).toLowerCase()===domain);
        if (!item) return send(res,502,{code:"INVALID_PROVIDER_RESPONSE"});
        return send(res,200,{domain,available:item.result==="available",result:item.result,pricing:item.pricing||item.premiumPricing||null,currency:item.currency||"USD"});
      }
      if (req.method==="POST" && p==="/api/v1/orders/quote") {
        const b=await bodyJson(req), user=await auth(req,b), domain=String(b.domain||"").trim().toLowerCase();
        if (!DOMAIN_RE.test(domain)) return send(res,400,{code:"INVALID_DOMAIN"});
        const years=Math.max(1,Math.min(10,Number(b.years)||1));
        const availability=await provider.checkAvailability([domain]);
        const item=(availability.data.domains||[]).find(x=>x.domain===domain);
        if (!item || item.result!=="available") return send(res,409,{code:"DOMAIN_NOT_AVAILABLE"});
        const price=await provider.getPrice(domain,years);
        const quote={id:crypto.randomUUID(),userId:user.id,domain,years,amount:price.amount,currency:price.currency,expiresAt:Date.now()+300000};
        await mutate(s=>{s.quotes[quote.id]=quote;});
        return send(res,200,{domain,years,price:price.amount,currency:price.currency,quoteId:quote.id,expiresAt:quote.expiresAt});
      }
      if (req.method==="POST" && p==="/api/v1/orders") {
        const b=await bodyJson(req), user=await auth(req,b);
        const key=String(req.headers["idempotency-key"]||b.idempotencyKey||"");
        if (!/^[A-Za-z0-9_-]{16,128}$/.test(key)) return send(res,400,{code:"IDEMPOTENCY_KEY_REQUIRED"});
        const domain=String(b.domain||"").trim().toLowerCase(), years=Math.max(1,Math.min(10,Number(b.years)||1)), quoteId=String(b.quoteId||"");
        if (!DOMAIN_RE.test(domain)) return send(res,400,{code:"INVALID_DOMAIN"});
        const result=await mutate(async s=>{
          const prior=s.orderKeys[key];
          if (prior) return prior.userId===user.id ? {...s.orders[prior.orderId],replayed:true} : {conflict:true};
          const quote=s.quotes[quoteId];
          if(!quote || quote.userId!==user.id || quote.domain!==domain || quote.years!==years) throw Object.assign(new Error("QUOTE_INVALID"),{status:409});
          if(Date.now()>quote.expiresAt) throw Object.assign(new Error("QUOTE_EXPIRED"),{status:410});
          const q=await provider.checkAvailability([domain]);
          if (!(q.data.domains||[]).some(x=>x.domain===domain && x.result==="available")) throw Object.assign(new Error("DOMAIN_NOT_AVAILABLE"),{status:409});
          const order={id:crypto.randomUUID(),userId:user.id,domain,years,amount:quote.amount,currency:quote.currency,status:"quoted",paymentStatus:"not_charged",registrationStatus:"not_submitted",createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),expiresAt:quote.expiresAt,operationId:null,confirmationToken:null};
          if(s.domainLocks[domain]) throw Object.assign(new Error("DOMAIN_ORDER_LOCKED"),{status:409});
          s.domainLocks[domain]=order.id;
          s.orders[order.id]=order; s.orderKeys[key]={userId:user.id,orderId:order.id};
          return order;
        });
        if (result.conflict) return send(res,409,{code:"IDEMPOTENCY_CONFLICT"});
        return send(res,result.replayed?200:201,{order:result});
      }
      if (req.method==="POST" && p.startsWith("/api/v1/orders/") && p.endsWith("/confirm")) {
        const b=await bodyJson(req), user=await auth(req,b), id=p.split("/")[4];
        const order=await read(s=>s.orders[id]);
        if (!order || order.userId!==user.id) return send(res,404,{code:"ORDER_NOT_FOUND"});
        if (order.status!=="quoted") return send(res,409,{code:"ORDER_STATE_CONFLICT",order});
        if (order.expiresAt && Date.now()>order.expiresAt) {
          await mutate(s=>{s.orders[id].status="expired";delete s.domainLocks[order.domain];});
          return send(res,410,{code:"QUOTE_EXPIRED"});
        }
        if (provider.mode==="REAL") {
          if (String(env.ENABLE_REAL_PURCHASE||"false")!=="true") return send(res,423,{code:"REAL_PURCHASE_DISABLED"});
          const orderCap=Number(env.SPACESHIP_MAX_ORDER_USD||10), dailyCap=Number(env.SPACESHIP_DAILY_LIMIT_USD||25), userDailyCap=Number(env.SPACESHIP_USER_DAILY_LIMIT_USD||10);
          if (!(orderCap>0&&dailyCap>0&&userDailyCap>0) || order.currency!=="USD" || order.amount>orderCap) return send(res,423,{code:"REAL_PURCHASE_LIMITS_NOT_CONFIGURED_OR_EXCEEDED"});
          const reserved=await mutate(s=>{const current=s.orders[id];if(!current||current.status!=="quoted")return false;const today=new Date().toISOString().slice(0,10),active=o=>o.currency==="USD"&&["processing","awaiting_confirmation","succeeded"].includes(o.status)&&String(o.createdAt||"").slice(0,10)===today;const spent=Object.values(s.orders).filter(o=>o.id!==id&&active(o)).reduce((n,o)=>n+Number(o.amount||0),0);const userSpent=Object.values(s.orders).filter(o=>o.id!==id&&o.userId===user.id&&active(o)).reduce((n,o)=>n+Number(o.amount||0),0);if(spent+Number(order.amount)>dailyCap)return "daily_limit";if(userSpent+Number(order.amount)>userDailyCap)return "user_limit";current.status="processing";current.paymentStatus="upstream_pending";current.updatedAt=new Date().toISOString();return true;});
          if(reserved==="daily_limit")return send(res,423,{code:"REAL_DAILY_LIMIT_EXCEEDED"});
          if(reserved==="user_limit")return send(res,423,{code:"REAL_USER_DAILY_LIMIT_EXCEEDED"});
          if(!reserved)return send(res,409,{code:"ORDER_ALREADY_PROCESSING"});
          try {
            const payload={autoRenew:false,years:order.years,privacyProtection:{level:"high",userConsent:true},contacts:{registrant:env.SPACESHIP_CONTACT_REGISTRANT||"",admin:env.SPACESHIP_CONTACT_ADMIN||"",tech:env.SPACESHIP_CONTACT_TECH||"",billing:env.SPACESHIP_CONTACT_BILLING||""}};
            const accepted=await provider.registerDomain(order.domain,payload);
            await mutate(s=>{const o=s.orders[id];o.status="processing";o.operationId=accepted.operationId||accepted.operationIdHeader||null;o.registrationStatus="submitted";o.updatedAt=new Date().toISOString();});
            return send(res,202,{order:await read(s=>s.orders[id]),confirmationRequired:false,billing:"account"});
          } catch(error) {
            const safe=publicProviderError(error);
            await mutate(s=>{const o=s.orders[id];o.status="failed";o.registrationStatus="failed";o.paymentStatus="upstream_submission_failed";o.failureReason=safe.code;delete s.domainLocks[o.domain];});
            return send(res,Number(error.status)||502,{...safe,order:await read(s=>s.orders[id])});
          }
        }
        const reserved=await mutate(s=>{const current=s.orders[id];if(!current||current.status!=="quoted")return false;current.status="charging";current.updatedAt=new Date().toISOString();return true;});
        if(!reserved)return send(res,409,{code:"ORDER_ALREADY_PROCESSING"});
        try {
          const receipt=await paymentProvider.charge(order,b.simulateFailure||"success");
          await mutate(s=>{s.orders[id].paymentStatus=receipt.status||"paid";s.orders[id].paymentReceipt=receipt.chargeId||null;s.orders[id].status="payment_confirmed";});
        } catch(error) {
          await mutate(s=>{s.orders[id].status="failed";s.orders[id].paymentStatus=error.message==="INSUFFICIENT_BALANCE"?"insufficient_balance":"failed";s.orders[id].failureReason=error.message;delete s.domainLocks[order.domain];});
          return send(res,Number(error.status)||402,{code:error.message==="INSUFFICIENT_BALANCE"?"INSUFFICIENT_BALANCE":"PAYMENT_FAILED",order:await read(s=>s.orders[id])});
        }
        try {
          const registrationPayload=provider.mode==="MOCK"?{years:order.years,simulateFailure:b.simulateFailure||"success"}:{
            autoRenew:false,years:order.years,
            privacyProtection:{level:"high",userConsent:true},
            contacts:{
              registrant:env.SPACESHIP_CONTACT_REGISTRANT||"",
              admin:env.SPACESHIP_CONTACT_ADMIN||env.SPACESHIP_CONTACT_REGISTRANT||"",
              tech:env.SPACESHIP_CONTACT_TECH||env.SPACESHIP_CONTACT_REGISTRANT||"",
              billing:env.SPACESHIP_CONTACT_BILLING||env.SPACESHIP_CONTACT_REGISTRANT||""
            }
          };
          const accepted=await provider.registerDomain(order.domain,registrationPayload);
          await mutate(s=>{const o=s.orders[id];o.status=accepted.confirmationToken?"awaiting_confirmation":"processing";o.confirmationToken=accepted.confirmationToken||null;o.operationId=accepted.operationId||accepted.operationIdHeader||null;o.registrationStatus=accepted.dryRun?"dry_run":"submitted";o.updatedAt=new Date().toISOString();});
          return send(res,202,{order:await read(s=>s.orders[id]),confirmationRequired:Boolean(accepted.confirmationToken)});
        } catch(error) {
          let refund={status:"refund_pending"};
          try { refund=await paymentProvider.refund(order,error.message); } catch {}
          await mutate(s=>{const o=s.orders[id];o.status="failed";o.registrationStatus="failed";o.failureReason=error.message;o.paymentStatus=refund.status;o.updatedAt=new Date().toISOString();delete s.domainLocks[order.domain];});
          return send(res,502,{code:"REGISTRATION_SUBMISSION_FAILED",order:await read(s=>s.orders[id])});
        }
      }
      if (req.method==="POST" && /^\/api\/v1\/orders\/[^/]+\/accept$/.test(p)) {
        const b=await bodyJson(req), user=await auth(req,b), id=p.split("/")[4], order=await read(s=>s.orders[id]);
        if (!order||order.userId!==user.id) return send(res,404,{code:"ORDER_NOT_FOUND"});
        if (!order.confirmationToken) return send(res,409,{code:"CONFIRMATION_NOT_REQUIRED"});
        const result=await provider.acceptConfirmation(order.domain,order.confirmationToken);
        await mutate(s=>{const o=s.orders[id];o.status="processing";o.operationId=result.operationId||null;o.confirmationToken=null;o.updatedAt=new Date().toISOString();});
        return send(res,202,{order:await read(s=>s.orders[id])});
      }
      if (req.method==="GET" && /^\/api\/v1\/orders\/[^/]+\/status$/.test(p)) {
        const user=await auth(req,{}), id=p.split("/")[4], order=await read(s=>s.orders[id]);
        if (!order||order.userId!==user.id) return send(res,404,{code:"ORDER_NOT_FOUND"});
        if (order.operationId) {
          try {
            const op=await provider.getAsyncOperation(order.operationId);
            const status=String(op.data.status||op.data.state||"pending").toLowerCase();
            if (["completed","success","succeeded"].includes(status)) {
              await mutate(s=>{const o=s.orders[id];o.status="succeeded";o.registrationStatus="registered";if(provider.mode==="REAL")o.paymentStatus="settled";o.completedAt=new Date().toISOString();delete s.domainLocks[o.domain];});
              await queueNotice(user.id,"域名购买成功："+order.domain);
            } else if (["failed","rejected","cancelled"].includes(status)) {
              let refund={status:"upstream_failed"};
              if(provider.mode!=="REAL"){refund={status:"refund_pending"};try{refund=await paymentProvider.refund(order,"UPSTREAM_OPERATION_FAILED");}catch{}}
              await mutate(s=>{const o=s.orders[id];o.status="failed";o.registrationStatus="failed";o.failureReason="UPSTREAM_OPERATION_FAILED";o.paymentStatus=provider.mode==="REAL"?"upstream_failed":refund.status;delete s.domainLocks[o.domain];});
              await queueNotice(user.id,"域名购买失败："+order.domain+"，订单已回滚。");
            }
          } catch {}
        } else if (order.registrationStatus==="dry_run") {
          await mutate(s=>{const o=s.orders[id];o.status="succeeded";o.registrationStatus="mock_registered";o.completedAt=new Date().toISOString();delete s.domainLocks[o.domain];});
          await queueNotice(user.id,"[MOCK] 域名购买成功："+order.domain);
        }
        return send(res,200,{order:await read(s=>s.orders[id])});
      }
      if (req.method==="GET" && p==="/api/v1/async-operations") {
        const user=await auth(req,{}), id=String(u.searchParams.get("id")||"");
        if(!id)return send(res,400,{code:"OPERATION_ID_REQUIRED"});
        const owned=await read(s=>Object.values(s.orders).some(o=>o.userId===user.id&&o.operationId===id));
        if(!owned)return send(res,404,{code:"OPERATION_NOT_FOUND"});
        const result=await provider.getAsyncOperation(id);
        return send(res,200,result.data);
      }
      if (req.method==="GET" && p==="/api/v1/orders") {
        const user=await auth(req,{}), items=await read(s=>Object.values(s.orders).filter(x=>x.userId===user.id));
        return send(res,200,{orders:items,total:items.length});
      }
      if (req.method==="GET" && /^\/api\/v1\/domains\/[^/]+\/dns-records$/.test(p)) {
        const user=await auth(req,{}), domain=decodeURIComponent(p.split("/")[4]);
        const local=await read(s=>s.dns[domain]);
        if (provider.mode==="MOCK") return send(res,200,{domain,items:local||[]});
        const result=await provider.listDnsRecords(domain,100,0);
        return send(res,200,{domain,items:result.data.items||result.data.records||[]});
      }
      if (req.method==="PUT" && /^\/api\/v1\/domains\/[^/]+\/dns-records$/.test(p)) {
        const b=await bodyJson(req), user=await auth(req,b), domain=decodeURIComponent(p.split("/")[4]);
        if (!DOMAIN_RE.test(domain)) return send(res,400,{code:"INVALID_DOMAIN"});
        const items=Array.isArray(b.items)?b.items:[];
        if (items.length>100 || items.some(x=>!validRecord(x))) return send(res,400,{code:"INVALID_DNS_RECORDS"});
        const names=new Set();
        for (const r of items) { const n=String(r.name).toLowerCase(); if (names.has(n) && (r.type==="CNAME" || items.some(x=>x.name===r.name && x.type==="CNAME"))) return send(res,409,{code:"DNS_CONFLICT"}); names.add(n); }
        if (provider.mode==="REAL" && String(env.ENABLE_REAL_DNS_WRITE||"false")!=="true") return send(res,423,{code:"REAL_DNS_WRITE_DISABLED"});
        const result=await provider.writeDnsRecords(domain,items);
        await mutate(s=>{s.dns[domain]=items;});
        await queueNotice(user.id,"DNS 解析已更新："+domain);
        return send(res,200,{domain,items,applied:!result.dryRun,dryRun:Boolean(result.dryRun)});
      }
      if (req.method==="DELETE" && /^\/api\/v1\/domains\/[^/]+\/dns-records\/[^/]+$/.test(p)) {
        const user=await auth(req,{}), parts=p.split("/"), domain=decodeURIComponent(parts[4]), recordId=decodeURIComponent(parts[6]);
        const current=provider.mode==="MOCK"?await read(s=>s.dns[domain]||[]):((await provider.listDnsRecords(domain,500,0)).data.items||[]);
        const target=current.find(x=>String(x.id||x.name+"|"+x.type+"|"+(x.address||x.text))===recordId);
        if (!target) return send(res,404,{code:"DNS_RECORD_NOT_FOUND"});
        if (provider.mode==="REAL" && String(env.ENABLE_REAL_DNS_WRITE||"false")!=="true") return send(res,423,{code:"REAL_DNS_WRITE_DISABLED"});
        await provider.deleteDnsRecords(domain,[{type:target.type,name:target.name,address:target.address||target.text}]);
        const next=current.filter(x=>x!==target);
        await mutate(s=>{s.dns[domain]=next;});
        await queueNotice(user.id,"DNS 解析记录已删除："+domain);
        return send(res,200,{domain,items:next});
      }
      if (req.method==="GET" && p==="/api/v1/subdomains/token") {
        const user=await auth(req,{});
        const token=crypto.randomUUID();
        await mutate(s=>{s.claimTokens ||= {};s.claimTokens[token]={userId:user.id,expiresAt:Date.now()+90000,used:false};});
        return send(res,200,{claimToken:token,expiresIn:90});
      }
      if (req.method==="POST" && p==="/api/v1/subdomains/claims") {
        const b=await bodyJson(req), user=await auth(req,b), domain=String(b.domain||"").trim().toLowerCase();
        const activeSuffixes=await enabledPoolSuffixes();
        const suffix=activeSuffixes.find(x=>domain.endsWith(x)), prefix=suffix?domain.slice(0,-suffix.length):"";
        if (!suffix || !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(prefix) || RESERVED.has(prefix)) return send(res,400,{code:"INVALID_OR_RESERVED_SUBDOMAIN"});
        const key=String(req.headers["idempotency-key"]||b.idempotencyKey||"");
        if (!/^[A-Za-z0-9_-]{16,128}$/.test(key)) return send(res,400,{code:"IDEMPOTENCY_KEY_REQUIRED"});
        const claim=await mutate(async s=>{
          s.claimTokens ||= {};
          if(!(s.subdomainPools||[]).some(x=>x.suffix===suffix&&x.enabled))return {poolDisabled:true};
          const old=s.claimKeys[key]; if(old) return old.userId===user.id?{...s.claims[old.domain],replayed:true}:{conflict:true};
          if(s.claims[domain]) return {exists:true};
          const claimToken=String(b.claimToken||"");
          const tokenState=s.claimTokens[claimToken];
          if(!tokenState || tokenState.userId!==user.id || tokenState.used || tokenState.expiresAt<Date.now()) return {invalidToken:true};
          const count=Object.values(s.claims).filter(x=>x.userId===user.id).length;
          if(count>=Math.max(1,Number(env.QTDNS_CLAIM_LIMIT_PER_USER||1))) return {limit:true};
          let dnsStatus="mock_created";
          if(provider.mode==="REAL") {
            dnsStatus="queued";
            if(String(env.ENABLE_REAL_DNS_WRITE||"false")==="true") {
              const target=String(env.QTDNS_CLAIM_TARGET||"").trim();
              if(!target || net.isIP(target)!==4) throw Object.assign(new Error("CLAIM_DNS_TARGET_NOT_CONFIGURED"),{status:503});
              await provider.writeDnsRecords(suffix.slice(1),[{type:"A",name:prefix,address:target,ttl:300}]);
              dnsStatus="applied";
            }
          }
          tokenState.used=true;tokenState.usedAt=new Date().toISOString();
          const item={id:crypto.randomUUID(),domain,userId:user.id,status:dnsStatus==="queued"?"pending_dns":"active",dnsStatus,createdAt:new Date().toISOString()};
          s.claims[domain]=item;s.claimKeys[key]={userId:user.id,domain};
          if(provider.mode==="MOCK") s.dns[domain]=[{id:crypto.randomUUID(),type:"A",name:"@",address:"192.0.2.10",ttl:300}];
          s.notifications.push({id:crypto.randomUUID(),userId:user.id,text:"二级域名领取成功："+domain,status:"queued",attempts:0,createdAt:new Date().toISOString()});
          return item;
        });
        if(claim.poolDisabled) return send(res,409,{code:"SUBDOMAIN_POOL_DISABLED",message:"该基础池当前未开放领取。"});
        if(claim.conflict) return send(res,409,{code:"IDEMPOTENCY_CONFLICT"});
        if(claim.exists) return send(res,409,{code:"ALREADY_CLAIMED"});
        if(claim.limit) return send(res,429,{code:"CLAIM_LIMIT_REACHED"});
        if(claim.invalidToken) return send(res,401,{code:"CLAIM_TOKEN_INVALID_OR_USED"});
        return send(res,claim.replayed?200:201,{claim,dnsAutoCreated:provider.mode==="MOCK"||claim.dnsStatus==="applied",dnsPending:claim.dnsStatus==="queued"});
      }
      if (req.method==="GET" && p==="/api/v1/subdomains/claims") {
        const user=await auth(req,{}), claims=await read(s=>Object.values(s.claims).filter(x=>x.userId===user.id));
        return send(res,200,{claims});
      }
      if (req.method==="GET" && p==="/api/v1/managed") {
        const user=await auth(req,{}), kind=String(u.searchParams.get("kind")||"tickets");
        const allowed=new Set(["instances","tickets","monitors","mailRoutes","certificates","backups","domainActions","invites"]);
        if(!allowed.has(kind))return send(res,400,{code:"INVALID_RESOURCE_TYPE"});
        const items=await read(s=>Object.values((s.managed&&s.managed[kind])||{}).filter(x=>x.userId===user.id));
        return send(res,200,{items,total:items.length});
      }
      if (req.method==="POST" && p==="/api/v1/managed") {
        const b=await bodyJson(req), user=await auth(req,b), kind=String(b.kind||"tickets");
        const allowed=new Set(["instances","tickets","monitors","mailRoutes","certificates","backups","domainActions","invites"]);
        if(!allowed.has(kind))return send(res,400,{code:"INVALID_RESOURCE_TYPE"});
        const title=String(b.title||b.subject||b.domain||"").trim().slice(0,160);
        if(!title)return send(res,400,{code:"TITLE_REQUIRED"});
        const item={id:crypto.randomUUID(),userId:user.id,kind,title,domain:String(b.domain||"").trim().toLowerCase(),payload:(b.payload&&typeof b.payload==="object"?b.payload:{}),status:provider.mode==="MOCK"?"mock_queued":"queued_for_manual_delivery",fulfillment:"internal_queue",createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};
        await mutate(s=>{s.managed ||= {};s.managed[kind] ||= {};s.managed[kind][item.id]=item;s.events.push({id:crypto.randomUUID(),userId:user.id,type:"managed_resource_created",resourceId:item.id,createdAt:item.createdAt});});
        await queueNotice(user.id,"已收到申请："+title+"。可在我的页面查看处理状态。");
        return send(res,201,{item,notice:provider.mode==="MOCK"?"模拟队列已创建，未执行外部操作。":"已进入内部交付队列，尚未执行外部操作。"});
      }
      if (req.method==="PUT" && /^\/api\/v1\/managed\/[A-Za-z0-9-]+$/.test(p)) {
        const b=await bodyJson(req), user=await auth(req,b), id=p.split("/").pop(), kind=String(b.kind||"");
        const allowed=new Set(["instances","tickets","monitors","mailRoutes","certificates","backups","domainActions","invites"]);
        if(!allowed.has(kind))return send(res,400,{code:"INVALID_RESOURCE_TYPE"});
        const item=await mutate(s=>{const x=s.managed?.[kind]?.[id];if(!x||x.userId!==user.id)return null;x.payload={...x.payload,...(b.payload||{})};if(b.title!==undefined)x.title=String(b.title).slice(0,160);x.updatedAt=new Date().toISOString();return x;});
        return item?send(res,200,{item}):send(res,404,{code:"RESOURCE_NOT_FOUND"});
      }
      if (req.method==="POST" && /^\/api\/v1\/orders\/[A-Za-z0-9-]+\/cancel$/.test(p)) {
        const b=await bodyJson(req), user=await auth(req,b), id=p.split("/")[4];
        const item=await mutate(s=>{const o=s.orders[id];if(!o||o.userId!==user.id)return null;if(!["quoted","failed","expired"].includes(o.status))return {conflict:true};o.status="cancelled";o.updatedAt=new Date().toISOString();delete s.domainLocks[o.domain];return o;});
        if(!item)return send(res,404,{code:"ORDER_NOT_FOUND"});
        if(item.conflict)return send(res,409,{code:"ORDER_STATE_CONFLICT"});
        return send(res,200,{order:item});
      }
      if (req.method==="POST" && /^\/api\/v1\/domains\/[^/]+\/actions$/.test(p)) {
        const b=await bodyJson(req), user=await auth(req,b), domain=decodeURIComponent(p.split("/")[4]);
        if(!DOMAIN_RE.test(domain))return send(res,400,{code:"INVALID_DOMAIN"});
        const action=String(b.action||"");
        const allowed=new Set(["renew","transfer_in","transfer_out","auto_renew","domain_lock","whois_privacy","nameservers","contact_update","ssl_issue","ssl_renew","force_https","dns_propagation","mail_auth_check","expiry_monitor","park_domain","gift"]);
        if(!allowed.has(action))return send(res,400,{code:"INVALID_DOMAIN_ACTION"});
        if(action==="dns_propagation") {
          const records=provider.mode==="MOCK"?await read(s=>s.dns[domain]||[]):(await provider.listDnsRecords(domain,500,0)).data.items||[];
          const result={id:crypto.randomUUID(),userId:user.id,kind:"domainActions",title:domain+" DNS 检测",domain,action,status:"mock_checked",payload:{recordCount:records.length,checkedAt:new Date().toISOString()},createdAt:new Date().toISOString()};
          await mutate(s=>{s.managed ||= {};s.managed.domainActions ||= {};s.managed.domainActions[result.id]=result;});
          return send(res,200,{item:result});
        }
        const item={id:crypto.randomUUID(),userId:user.id,kind:"domainActions",title:domain+" · "+action,domain,action,status:provider.mode==="MOCK"?"mock_queued":"queued_for_manual_delivery",fulfillment:"internal_queue",payload:b.payload||{},createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};
        await mutate(s=>{s.managed ||= {};s.managed.domainActions ||= {};s.managed.domainActions[item.id]=item;});
        await queueNotice(user.id,"域名服务申请已受理："+domain+"。可在我的页面查询状态。");
        return send(res,202,{item,notice:"申请已进入内部处理队列；当前未执行外部变更。"});
      }
      if (req.method==="POST" && p==="/api/v1/notifications/test") {
        const b=await bodyJson(req), user=await auth(req,b);
        await queueNotice(user.id,"QT DNS 通知通道测试成功。");
        return send(res,202,{queued:true});
      }
      if (req.method==="GET" && p==="/api/v1/notifications") {
        const user=await auth(req,{}), items=await read(s=>s.notifications.filter(x=>x.userId===user.id).map(({id,text,status,attempts,createdAt})=>({id,text,status,attempts,createdAt})));
        return send(res,200,{items,total:items.length});
      }
      return send(res,404,{code:"NOT_FOUND"});
    } catch(e) {
      const msg=String(e&&e.message||"");const safe=(/^(SPACESHIP_|DOMAIN_|CONTACT_|REAL_|INVALID_OPERATION|OPERATION_)/.test(msg)||Number(e.status)>=500)?publicProviderError(e):{code:/^[A-Z0-9_]{1,64}$/.test(msg)?msg:"REQUEST_FAILED",message:Number(e.status)===401?"请重新登录后重试。":Number(e.status)===403?"当前账号暂不具备此操作权限。":"请求未完成，请检查填写内容后重试。"};
      return send(res,Number(e.status)||500,safe);
    }
  }
  const server=http.createServer((req,res)=>{route(req,res).catch(()=>send(res,500,{code:"INTERNAL_ERROR"}));});
  server.on("close",()=>{if(worker)clearInterval(worker);if(recoveryWorker)clearInterval(recoveryWorker);});
  server.locals={provider,notifyWorker,recoverPendingOrders,dataFile};
  return server;
}
if(require.main===module){
  const port=Number(process.env.PORT||3210);
  const allowedOrigins=String(process.env.QTDNS_ALLOWED_ORIGINS||"").split(",").map(x=>x.trim()).filter(Boolean);
  createApiServer({allowedOrigins}).listen(port,"127.0.0.1",()=>process.stdout.write("QTDNS API listening\n"));
}
module.exports={createApiServer,verifyInitData,normalizeSuffix,validRecord,GROUPS};

[executed on device: VM-O56WKS39 (4f3fc380-c6a4-47bb-b000-83f7325fa28f)]