"use strict";
const http = require("node:http");
const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const net = require("node:net");
const dnsPromises = require("node:dns/promises");
const { domainToASCII, domainToUnicode } = require("node:url");
const { SpaceshipProvider, MockSpaceshipProvider, createProvider } = require("./spaceship");
const { createPaymentProvider } = require("./payment");
const { createEmailProvider } = require("./email-provider");
const { createStaticSiteManager } = require("./static-sites");
const { createMonitorManager } = require("./monitoring");
const { createAiService } = require("./ai-service");
const { createSiteAiService } = require("./site-ai");
const { createAcmeProvider } = require("./acme-provider");
const { createAcmeStagingProvider } = require("./acme-staging");
const { createSpacesStorageProvider } = require("./spaces-storage");
const { createStorageService } = require("./storage-service");
const { createStorageAdvanced } = require("./storage-advanced");
const { createHostMetrics } = require("./host-metrics");
const { createMonitoringControls } = require("./monitoring-controls");
const { createServerService } = require("./server-service");
const { createMailService } = require("./mail-service");
const { createBrowserAuth } = require("./browser-auth");
const { createTransactionalMailService } = require("./transactional-mail");
const { createDeveloperApi } = require("./developer-api");
const { BRAND } = require("./mail-templates");

const GROUPS = [
  { id: 10000964761, key:"loveso", name: "爱搜万能搜索神器", url: "https://sfw.bar/loveso" },
  { id: 10000981331, key:"qingtian", name: "DNS官方交流群", url: "https://sfw.bar/DNSJLQ" }
];
const ADMIN_ID = "14051706";
const DEFAULT_SUBDOMAIN_POOLS = ["aisou.ccwu.cc","aisou.cc.cd","aisou.us.ci","aisou.bot.cd","aisou.new.tg","lynli.kz.ci","mtproxy.de5.net","socks5.kz.ci","lynli.de5.net"];
const DEFAULT_POINTS_PRODUCTS = [
  {id:"domain-90",name:"域名时长 · 90 天",category:"domain_duration",points:300,rewardType:"claim_qualification",rewardValue:90,stock:-1,limitPerUser:0,enabled:true,icon:"calendar-90",description:"兑换 1 次 90 天域名领取资格。",sort:10},
  {id:"domain-180",name:"域名时长 · 180 天",category:"domain_duration",points:500,rewardType:"claim_qualification",rewardValue:180,stock:-1,limitPerUser:0,enabled:true,icon:"calendar-180",description:"兑换 1 次 180 天域名领取资格。",sort:20},
  {id:"mail-slot-1",name:"额外邮箱位 · 1 次",category:"mail_quota",points:500,rewardType:"mail_slot",rewardValue:1,stock:-1,limitPerUser:0,enabled:true,icon:"mail-slot",description:"增加 1 次邮箱位额度；默认上限为 5。",sort:30},
  {id:"mail-capacity-1gb",name:"容量扩展 · 1 GB / 30 天",category:"mail_quota",points:500,rewardType:"mail_capacity",rewardValue:1073741824,termDays:30,stock:-1,limitPerUser:0,enabled:true,icon:"capacity",description:"为本人名下一个已开通邮箱增加 1 GB 容量，有效 30 天，到期恢复原容量。",sort:40}
];
const RESERVED = new Set(["www","api","admin","root","support","help","mail","ftp","smtp","ns1","ns2","test","demo","localhost","qtdns","spaceship","billing","status","cdn"]);
const DNS_TYPES = new Set(["A","AAAA","CNAME","TXT","MX","SRV"]);
const DOMAIN_RE = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,}|xn--[a-z0-9-]{2,})$/i;

function localBusinessDay(date=new Date()) { return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Shanghai",year:"numeric",month:"2-digit",day:"2-digit"}).format(date); }
function send(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" });
  res.end(JSON.stringify(body));
}
async function bodyJson(req, maxBytes=65536) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > maxBytes) throw Object.assign(new Error("REQUEST_TOO_LARGE"), { status: 413 });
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
  if(status===401)return {code:"SERVICE_AUTH_UNAVAILABLE",message:"查询服务暂不可用，请稍后重试。"};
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
  return { pointsProducts: DEFAULT_POINTS_PRODUCTS.map(x=>({...x})), pointsRedemptions: [], orders: {}, orderKeys: {}, quotes: {}, domainLocks: {}, domainGifts: {}, domainGiftKeys: {}, domainGiftLinks: {}, domainGiftLinkKeys: {}, domainTransferRecords: {}, domainPurchaseDrafts: {}, domainPurchaseDraftKeys: {}, domainPurchaseIntents: {}, domainPurchaseIntentKeys: {}, claims: {}, claimKeys: {}, claimTokens: {}, dns: {}, managedDomains: {}, notifications: [], events: [], users: {}, authSessions: {}, authOtpCodes: {}, authOtpRequests: {}, pointsLedger: [], walletLedger: [], qualificationLedger: [], checkins: {}, inviteBindings: {}, inviteRewards: {}, reclaimedClaims: [], managed: { instances: {}, tickets: {}, monitors: {}, mailboxes: {}, mailRoutes: {}, certificates: {}, backups: {}, domainActions: {}, invites: {} }, mailQuotaReservations: {}, managedKeys: {}, userEmails: {}, emailBindingChallenges: {}, emailDeliveryLogs: [], developerKeys: {}, promoCodes: {} };
}
function createApiServer(options = {}) {
  const env = options.env || process.env;
  const provider = options.provider || createProvider(env, options.fetchImpl || fetch);
  const paymentProvider = options.paymentProvider || createPaymentProvider(env, provider.mode || "REAL");
  const emailProvider = options.emailProvider || createEmailProvider(env, options.fetchImpl || fetch, provider);
  const transactionalMailProvider=String(env.TRANSACTIONAL_MAIL_PROVIDER||"").toLowerCase();
   const hostedMailTransport=options.hostedMailTransport||(transactionalMailProvider==="resend"?(emailProvider.resendApiKey?{channel:"resend_api",status:async()=>{const result=await emailProvider.probeResend(true);return {ready:result.verified,receiptConfirmed:false,domainVerified:result.verified,sendReady:result.verified,receiveReady:false,channel:"resend_api",sendingDomain:result.domain};},send:async m=>emailProvider.sendTransactional(m)}:null):(emailProvider.ready&&["http_mail_api","cloudflare_worker_mail"].includes(emailProvider.mode)?{channel:emailProvider.mode==="cloudflare_worker_mail"?"worker_email":"http_mail_api",status:async({domain:mailDomain}={})=>{try{const h=await emailProvider.request("/health"),dnsChecks=await emailProvider.verifySendingDomainDns(mailDomain);return {ready:h.sendReady===true,receiptConfirmed:h.sendReady===true,domainVerified:h.sendConfigured===true&&dnsChecks.verified===true,dnsChecks,sendReady:h.sendReady===true,receiveReady:h.receiveReady===true,channel:emailProvider.mode==="cloudflare_worker_mail"?"worker_email":"http_mail_api"};}catch{return {ready:false,domainVerified:false};}},send:async m=>{const r=await emailProvider.request("/send","POST",{from:m.from,to:m.to,subject:m.subject,text:m.text,html:m.html});if(r.success!==true)throw Error("MAIL_SEND_NOT_CONFIRMED");return {queueId:r.messageId||null,accepted:true,rejected:[]};}}:null));
  const mailService = options.mailService || createMailService({stateFile:env.QTDNS_MAIL_SENDING_STATE_FILE||"/var/lib/qtdns/mail-sending-state.json",domain:env.MAIL_SENDING_DOMAIN||env.EMAIL_FROM_DOMAIN||"lynli.me",selector:env.MAIL_DKIM_SELECTOR||"mail",publicIp:env.MAIL_PUBLIC_IP||"209.33.161.100",smtpHost:"127.0.0.1",smtpPort:25,smtpRelayHost:env.EMAIL_SMTP_HOST||env.SMTP_RELAY_HOST||env.EMAIL_SMTP_RELAY_HOST||"",blacklist:String(env.MAIL_RECIPIENT_BLOCKLIST||"").split(",").map(x=>x.trim()).filter(Boolean),sendingDomains:String(env.MAIL_SENDING_DOMAINS||env.EMAIL_FROM_DOMAIN||"lynli.me").split(",").map(x=>x.trim()).filter(Boolean),smtpSend:options.mailSmtpSend,egressProbe:options.mailEgressProbe,dnsLookup:options.mailDnsLookup,transport:String(env.MAIL_TRANSPORT||"postfix").toLowerCase()==="hosted"?"hosted":"postfix",hostedTransport:hostedMailTransport,publicKeyFile:env.MAIL_DKIM_PUBLIC_KEY_FILE||"/etc/opendkim/keys/lynli.me/mail.txt"});
  const deployRecordPath = options.deployRecordPath || path.join(process.cwd(), "ops", "github-deploy", "last-success.json");
  const dataFile = options.dataFile || env.QTDNS_STATE_FILE || "/var/lib/qtdns/state.json";
  const siteManager = options.siteManager || createStaticSiteManager({root:env.QTDNS_SITE_ROOT||"/var/lib/qtdns/sites",stateFile:env.QTDNS_SITES_STATE_FILE||"/var/lib/qtdns/qtdns-sites-state.json",baseUrl:(String(env.QTDNS_SITE_BASE_URL||"").replace(/\/+$/,"").endsWith("/api/v1/public/sites")?String(env.QTDNS_SITE_BASE_URL).replace(/\/+$/,""):"https://dns.lynli.me/api/v1/public/sites"),repositoryToken:env.QTDNS_REPOSITORY_TOKEN||""});
  const objectStorageProvider = options.objectStorageProvider || createSpacesStorageProvider({env,fetchImpl:options.fetchImpl||fetch});
  if(String(env.S3_CONFIGURE_CORS_ON_START||"false")==="true"&&typeof objectStorageProvider?.configureCors==="function")objectStorageProvider.configureCors().catch(e=>console.warn("[storage] bucket CORS configuration failed",{code:String(e.message||"CORS_FAILED").slice(0,64)}));
  const storageDomainSecret=String(env.QTDNS_STORAGE_DOMAIN_SECRET||env.SAFEW_BOT_TOKEN||env.TELEGRAM_BOT_TOKEN||"");
  const storageDomainProvider=options.storageDomainProvider||(storageDomainSecret?{
    id:"dns-txt-verification",
    challenge:({userId,storageId,domain})=>crypto.createHmac("sha256",storageDomainSecret).update(String(userId)+":"+String(storageId)+":"+String(domain)).digest("hex"),
    bindDomain:async({userId,storageId,domain})=>({status:"pending_verification",verified:false,records:[{type:"TXT",name:"_qtdns-storage."+domain,value:"qtdns-storage-verification="+crypto.createHmac("sha256",storageDomainSecret).update(String(userId)+":"+String(storageId)+":"+String(domain)).digest("hex"),ttl:300}],message:"请添加验证记录后重新检查。"}),
    verifyDomain:async({userId,storageId,domain})=>{const value="qtdns-storage-verification="+crypto.createHmac("sha256",storageDomainSecret).update(String(userId)+":"+String(storageId)+":"+String(domain)).digest("hex");let rows=[];try{rows=await dnsPromises.resolveTxt("_qtdns-storage."+domain);}catch{}const found=rows.some(parts=>parts.join("")===value);return {status:found?"verified":"pending_verification",verified:found,records:[{type:"TXT",name:"_qtdns-storage."+domain,value,ttl:300}],message:found?"域名验证已通过。":"尚未检测到匹配的验证记录。"};},
    cancelDomain:async()=>({cancelled:true,status:"cancelled"})
  }:null);
  const storageCatalogProvider=options.storageCatalogProvider||{id:"internal-storage-catalog",getPlans:async()=>{let plans=[];try{const parsed=JSON.parse(String(env.QTDNS_STORAGE_CATALOG_JSON||"[]"));if(Array.isArray(parsed))plans=parsed;}catch{}return {provider:"internal",plans};}};
  const storageService = options.storageService || createStorageService({env,stateFile:env.QTDNS_STORAGE_STATE_FILE||"/var/lib/qtdns/qtdns-storage-state.json",provider:objectStorageProvider,catalogProvider:storageCatalogProvider,billingProvider:options.storageBillingProvider||null,domainProvider:storageDomainProvider,notify:async(userId,alert)=>queueNotice(userId,alert.metric==="expiry"?"存储空间已到期并冻结写入，请完成续费后恢复。":"存储"+(alert.metric==="capacity"?"容量":"流量")+"使用已达 "+alert.threshold+"%，请查看存储控制台。")});
  const storageAdvanced = options.storageAdvanced || createStorageAdvanced({storageService,provider:objectStorageProvider,stateFile:env.QTDNS_STORAGE_AUDIT_FILE||"/var/lib/qtdns/qtdns-storage-audit.json",env});
  const hostMetrics = options.hostMetrics || createHostMetrics({historyFile:env.QTDNS_METRICS_STATE_FILE||"/var/lib/qtdns/qtdns-host-metrics.json",diskPath:env.QTDNS_METRICS_DISK_PATH||"/"});
  const serverService = options.serverService || createServerService({env,stateFile:env.QTDNS_SERVERS_STATE_FILE||"/var/lib/qtdns/qtdns-servers-state.json",provider:options.serverProvider||null,billingProvider:options.serverBillingProvider||null});
  let transactionalMail=null;
  const monitorManager = options.monitorManager || createMonitorManager({stateFile:env.QTDNS_MONITOR_STATE_FILE||"/var/lib/qtdns/qtdns-monitor-state.json",fetchImpl:options.fetchImpl||fetch,resourceCheck:async(userId,type,id)=>{
 if(type==="storage"){
  const item=await storageService.get(userId,id);
  if(!item)return {ok:false,error:"STORAGE_RESOURCE_NOT_FOUND",alertReasons:["STORAGE_RESOURCE_MISSING"]};
  const [usage,probe]=await Promise.all([storageService.usage(userId,id),storageService.probe(userId,id).catch(e=>({ok:false,error:String(e.message||"STORAGE_PROVIDER_PROBE_FAILED")}))]);
  const capacityPct=usage?.quotaBytes>0?Math.round(usage.usedBytes/usage.quotaBytes*100):null;
  const trafficPct=usage?.trafficQuotaBytes>0?Math.round(usage.trafficBytes/usage.trafficQuotaBytes*100):null;
  const expired=Boolean(item.expiresAt&&Date.parse(item.expiresAt)<=Date.now()),alertReasons=[];
  if(expired||item.status==="expired_frozen")alertReasons.push("STORAGE_EXPIRED");
  if(capacityPct!==null&&capacityPct>=95)alertReasons.push("STORAGE_CAPACITY_CRITICAL");else if(capacityPct!==null&&capacityPct>=80)alertReasons.push("STORAGE_CAPACITY_WARNING");
  if(trafficPct!==null&&trafficPct>=95)alertReasons.push("STORAGE_TRAFFIC_CRITICAL");else if(trafficPct!==null&&trafficPct>=80)alertReasons.push("STORAGE_TRAFFIC_WARNING");
  const active=["active","renewed_active","expiring"].includes(String(item.status));
  if(!probe.ok)alertReasons.push("STORAGE_PROVIDER_PROBE_FAILED");
  return {ok:active&&!expired&&probe.ok,error:!probe.ok?(probe.error||"STORAGE_PROVIDER_PROBE_FAILED"):expired?"STORAGE_EXPIRED":!active?"STORAGE_NOT_ACTIVE":null,status:item.status,usedBytes:usage?.usedBytes??null,quotaBytes:usage?.quotaBytes??null,capacityPct,trafficBytes:usage?.trafficBytes??null,trafficQuotaBytes:usage?.trafficQuotaBytes??null,trafficPct,expiresAt:item.expiresAt||null,providerProbe:probe.ok,providerProbeAt:probe.checkedAt||null,alertReasons};
 }
 if(type==="server"){
  const probe=await serverService.probe(userId,id);
  if(!probe.live)return {ok:false,error:probe.error||"SERVER_LIVE_STATUS_UNAVAILABLE",status:"unknown",live:false,alertReasons:["SERVER_LIVE_STATUS_UNAVAILABLE"]};
  const status=String(probe.status||"unknown").toLowerCase(),expiresAt=probe.expiresAt||null;
  const daysRemaining=expiresAt?Math.ceil((Date.parse(expiresAt)-Date.now())/86400000):null,alertReasons=[];
  if(["failed","error","stopped","suspended","expired_frozen","reclaimed"].includes(status))alertReasons.push("SERVER_INSTANCE_UNHEALTHY");
  if(daysRemaining!==null&&daysRemaining<=7)alertReasons.push("SERVER_EXPIRING");
  return {ok:probe.ok&&!(daysRemaining!==null&&daysRemaining<=0),error:probe.error,status:probe.status,live:true,expiresAt,daysRemaining,region:probe.region||null,capabilities:probe.capabilities||{},alertReasons};
 }
 return {ok:false,error:"RESOURCE_TYPE_UNSUPPORTED"};
},notify:async(userId,notice)=>{let result={sent:false,reason:"NOT_CONFIGURED"};if(botToken){try{const r=await (options.fetchImpl||fetch)(apiBase+"/bot"+botToken+"/sendMessage",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({chat_id:userId,text:notice.text}),signal:AbortSignal.timeout(10000)});const d=await r.json();result=d.ok===true?{sent:true}:{sent:false,reason:"DELIVERY_REJECTED"};}catch{result={sent:false,reason:"DELIVERY_FAILED"};}}if(transactionalMail){try{const recovery=/recover|resolved/i.test(String(notice.eventType||""));const key="monitor:"+String(notice.alertId||notice.id||notice.monitorId)+":"+String(notice.eventType||"event");await transactionalMail.sendTemplate(userId,{variant:"system",title:String(notice.title|| (recovery?"监控恢复通知":"监控异常提醒")),subtitle:"晴天域礼监控消息",subject:"晴天域礼 · "+String(notice.title|| (recovery?"监控恢复通知":"监控异常提醒")),intro:[String(notice.text||"监控状态发生变化。")]},{idempotencyKey:key});}catch{}}return result;}});
  const aiService = options.aiService || createAiService({env,stateFile:env.QTDNS_AI_USAGE_STATE_FILE||"/var/lib/qtdns/qtdns-ai-usage.json",fetchImpl:options.fetchImpl||fetch});
  const siteAiService = options.siteAiService || createSiteAiService({aiService,siteManager,stateFile:env.QTDNS_SITE_AI_STATE_FILE||"/var/lib/qtdns/qtdns-site-ai-state.json"});
  const sslProvider = options.sslProvider || createAcmeProvider({env,baseDir:env.QTDNS_ACME_ROOT||"/var/lib/qtdns/acme"});
  const sslStagingProvider = options.sslStagingProvider || createAcmeStagingProvider({env,fetchImpl:options.fetchImpl||fetch});
  const pointsCatalogFile = env.QTDNS_POINTS_CATALOG_FILE || path.join(path.dirname(dataFile),"points-products.json");
  const origins = new Set(options.allowedOrigins || String(env.QTDNS_ALLOWED_ORIGINS || "").split(",").map(x => x.trim()).filter(Boolean));
  const configuredAdminIds = new Set(String(env.QTDNS_ADMIN_IDS || ADMIN_ID).split(",").map(x=>x.trim()).filter(Boolean));
  const configuredGroupIds = String(env.QTDNS_VERIFY_CHAT_IDS || "").split(",").map(x=>x.trim()).filter(Boolean);
  const groups = GROUPS.map((g,i)=>({...g,id:/^-?\d+$/.test(configuredGroupIds[i]||"")?Number(configuredGroupIds[i]):g.id}));
  const configuredPools = (options.freeSubdomainSuffixes || String(env.QTDNS_FREE_DOMAIN_SUFFIXES || DEFAULT_SUBDOMAIN_POOLS.join(",")).split(",")).map(x=>normalizeSuffix(x));
  const poolDefaults = [...new Set([...configuredPools,...DEFAULT_SUBDOMAIN_POOLS.map(normalizeSuffix)].filter(Boolean))];
  const botToken = env.QTDNS_BOT_TOKEN || env.BOT_TOKEN || env.SAFEW_BOT_TOKEN || "";
  const webhookSecret = env.QTDNS_WEBHOOK_SECRET || (botToken ? crypto.createHmac("sha256",botToken).update("qtdns-webhook-v1").digest("hex") : "");
  const apiBase = String(env.SAFEW_API_BASE || "https://api.safew.im").replace(/\/+$/,"");
  let state = defaultState();
  let loaded = false;
  let writeChain = Promise.resolve();

  async function load() {
    if (loaded) return;
    try { state = { ...defaultState(), ...JSON.parse(await fs.readFile(dataFile,"utf8")) }; }
    catch (e) { if (e.code !== "ENOENT") throw e; }
    try { const configured=JSON.parse(await fs.readFile(pointsCatalogFile,"utf8")); if(Array.isArray(configured)) state.pointsProducts=configured.filter(x=>x&&/^[a-z0-9_-]{2,64}$/i.test(String(x.id||""))&&["claim_qualification","mail_slot","mail_capacity"].includes(x.rewardType)&&String(x.name||"").trim()&&Number(x.points)>0).map(x=>({...x,id:String(x.id),name:String(x.name).slice(0,80),category:String(x.category||"other"),points:Math.floor(Number(x.points)),rewardValue:Number(x.rewardValue||0),stock:Number.isFinite(Number(x.stock))?Math.floor(Number(x.stock)):-1,limitPerUser:Math.max(0,Math.floor(Number(x.limitPerUser||0))),enabled:x.enabled!==false,description:String(x.description||"").slice(0,240),icon:String(x.icon||"default"),sort:Number(x.sort||0)})); } catch(e) { if(e.code!=="ENOENT") throw e; await fs.mkdir(path.dirname(pointsCatalogFile),{recursive:true}); await fs.writeFile(pointsCatalogFile,JSON.stringify(DEFAULT_POINTS_PRODUCTS,null,2),{mode:0o600}); }
    state.pointsProducts ||= DEFAULT_POINTS_PRODUCTS.map(x=>({...x})); state.pointsRedemptions ||= []; state.managedDomains ||= {}; state.claims ||= {}; state.claimKeys ||= {}; state.users ||= {}; state.authSessions ||= {}; state.authOtpCodes ||= {}; state.authOtpRequests ||= {}; state.domainGifts ||= {}; state.domainGiftKeys ||= {}; state.domainGiftLinks ||= {}; state.domainGiftLinkKeys ||= {}; state.domainTransferRecords ||= {}; state.pointsLedger ||= []; state.walletLedger ||= []; state.qualificationLedger ||= []; state.checkins ||= {}; state.inviteBindings ||= {}; state.inviteRewards ||= {}; state.reclaimedClaims ||= [];
    let changed=false;
    if (!Array.isArray(state.subdomainPools)) { state.subdomainPools=[]; changed=true; }
    for(const suffix of poolDefaults){if(!state.subdomainPools.some(x=>x.suffix===suffix)){state.subdomainPools.push({suffix,enabled:true,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()});changed=true;}}
    for(const suffix of ["shuji.cc.cd","xiaochu.de5.net"]){const legacy=state.subdomainPools.find(x=>normalizeSuffix(x.suffix)===normalizeSuffix(suffix));if(legacy&&legacy.enabled!==false){legacy.enabled=false;legacy.updatedAt=new Date().toISOString();changed=true;}}
    for(const [userId,user] of Object.entries(state.users)){const key="migration-opening:"+userId;if(Number(user.claimCredits||0)>0&&!state.qualificationLedger.some(x=>x.key===key)){state.qualificationLedger.push({id:crypto.randomUUID(),key,userId,amount:Number(user.claimCredits),reason:"legacy_qualification_balance",createdAt:new Date().toISOString()});changed=true;}}
    for (const [domain,item] of Object.entries(state.managedDomains)) if (item && item.source === "admin_preseed") { delete state.managedDomains[domain]; changed=true; }
    for (const [domain,item] of Object.entries(state.claims)) if (item && item.source === "admin_preseed") { delete state.claims[domain]; changed=true; }
    loaded=true; if(changed) await persist();
  }
  async function enabledPoolSuffixes() { return read(st => (st.subdomainPools || []).filter(x => x.enabled).map(x => x.suffix)); }
  async function ownsDomain(userId,domain) { return read(st=>Boolean((st.claims&&st.claims[domain]&&st.claims[domain].userId===String(userId))||(st.managedDomains&&st.managedDomains[domain]&&st.managedDomains[domain].userId===String(userId))||Object.values(st.orders||{}).some(o=>o.userId===String(userId)&&o.domain===domain&&o.status==="succeeded"))); }
  function domainAsset(st,userId,domain){
    const claim=st.claims?.[domain],formal=st.managedDomains?.[domain];
    const item=claim&&claim.userId===String(userId)?claim:formal&&formal.userId===String(userId)?formal:null;
    if(!item)return null;
    const secondary=Boolean(claim&&claim.userId===String(userId));
    const status=String(item.status||"active");
    const locked=Boolean(item.locked||item.isLocked||item.transferLocked||st.domainLocks?.[domain]);
    const expiresAt=item.expiresAt||item.expiryDate||null;
    const violation=Boolean(item.violation||item.violated||item.riskBlocked||status==="restricted"||status==="suspended");
    const active=(status==="active"||status==="registered")&&!violation;
    const reason=status==="frozen"?"域名当前已冻结":status==="reclaimed"?"域名已回收":violation?"域名当前状态受限":locked?"域名当前已锁定":!active?"域名状态暂不可办理":"";
    return {domain,type:secondary?"secondary":"formal",status,expiresAt,createdAt:item.createdAt||item.registeredAt||null,locked,giftable:active&&!locked,reason};
  }
  async function currentGiftAsset(userId,domain){
    const asset=await read(st=>domainAsset(st,userId,domain));
    if(!asset||!asset.giftable)return asset;
    if(asset.type==="formal"&&provider.mode==="REAL"&&typeof provider.getDomainInfo==="function"){
      try{const info=(await provider.getDomainInfo(domain)).data||{},statuses=(info.eppStatuses||info.statuses||[]).map(x=>String(typeof x==="string"?x:x.status||x.name||""));const locked=Boolean(info.isLocked||info.transferLock||statuses.some(x=>/clientTransferProhibited|transfer.?prohibited/i.test(x)));const restricted=statuses.some(x=>/clientHold|serverHold|pendingDelete|redemptionPeriod/i.test(x)),expiry=info.expiresAt||info.expirationDate||info.expires,expired=Boolean(expiry&&Date.parse(expiry)<Date.now());if(locked||restricted||expired)return {...asset,giftable:false,locked,reason:locked?"域名转移锁已开启":expired?"域名已到期":"域名当前状态受限"};return asset;}catch{return {...asset,giftable:false,reason:"当前域名状态暂不可核验"};}
    }
    return asset;
  }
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
  const browserAuth = createBrowserAuth({env,fetchImpl:options.fetchImpl||fetch,mailService,read,mutate});
  transactionalMail = options.transactionalMail || createTransactionalMailService({read,mutate,transport:hostedMailTransport,from:BRAND.from});
  const monitoringControls = options.monitoringControls || createMonitoringControls({stateFile:env.QTDNS_MONITOR_CONTROLS_FILE||"/var/lib/qtdns/qtdns-monitor-controls.json",metrics:hostMetrics,notify:async(userId,notice)=>{try{const binding=await transactionalMail.getBinding(userId);if(!binding?.verified)return {sent:false,reason:"EMAIL_NOT_VERIFIED"};const result=await transactionalMail.sendTemplate(userId,{variant:"system",title:notice.title,subtitle:"晴天域礼系统资源监控",subject:"晴天域礼 · "+notice.title,intro:[notice.text]},{idempotencyKey:"host-monitor:"+String(notice.alertId)});return {sent:result?.status==="sent"||result?.status==="accepted"||result?.accepted===true||Boolean(result?.queueId),reason:result?.reason||null};}catch(e){return {sent:false,reason:String(e.message||"EMAIL_DELIVERY_FAILED")};}}});
  async function membership(userId) {
    if (options.membershipCheck) {
      const result = await options.membershipCheck(userId);
      return typeof result === "boolean" ? { verified: result, groups: groups.map(g => ({ key: g.key || String(g.id), title: g.name, chatId: g.id, joined: result, url: g.url })) } : result;
    }
    if (!botToken) throw Object.assign(new Error("BOT_TOKEN_MISSING"), { status: 503 });
    const result = await Promise.all(groups.map(async g => {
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
    const user = typeof options.authUser === "function" ? await options.authUser(req, body) : options.authUser || (initData ? verifyInitData(initData, botToken) : await browserAuth.getUser(req));
    if (!user) throw Object.assign(new Error("SAFEW_INIT_DATA_INVALID"), { status:401 });
    if (user.browserAuth) {
      if(user.authProvider==="email"&&user.email&&transactionalMail){const binding=await transactionalMail.getBinding(user.id);if(!binding.verified)await transactionalMail.setVerifiedEmail(user.id,user.email,"verified_email_login");}
      const accountStatus=await read(st=>st.users[String(user.id)]?.accountStatus||"active");
      if(accountStatus!=="active")throw Object.assign(new Error("ACCOUNT_CLOSED"),{status:403});
      user.membership = await read(st=>st.users[user.id]&&st.users[user.id].membership||{verified:false,status:"not_checked",message:"群成员权益需通过机器人入口核验",groups:[]});
      return user;
    }
    const accountStatus=await read(st=>st.users[String(user.id)]?.accountStatus||"active");
    if(accountStatus!=="active")throw Object.assign(new Error("ACCOUNT_CLOSED"),{status:403});
    if (configuredAdminIds.has(String(user.id))) { user.isAdmin=true; user.membership={verified:true,adminWhitelist:true,groups:[]}; return user; }
    const cached=await read(st=>st.users[user.id]&&st.users[user.id].membership||null);
    user.membership=cached||{verified:false,status:"not_checked",message:"群成员状态仅在权益操作时实时核验",groups:[]};
    return user;
  }
  async function mailAuth(req, body) {
    const header=String(req.headers.authorization||"");
    if(/^Bearer\s+/i.test(header)){
      const token=header.replace(/^Bearer\s+/i,"").trim();
      const apiUser=await mailService.authenticateApiKey(token);
      if(!apiUser)throw Object.assign(new Error("MAIL_API_KEY_INVALID"),{status:401});
      return {id:String(apiUser.id),isMailApiKey:true,mailPlan:apiUser.plan};
    }
    return auth(req,body);
  }
  async function refreshMembership(user) {
    if(user.browserAuth)return user.membership||{verified:false,status:"not_checked",groups:[]};
    if(user.isAdmin||configuredAdminIds.has(String(user.id))){user.isAdmin=true;user.membership={verified:true,adminWhitelist:true,groups:[]};return user.membership;}
    try {
      const result=await membership(user.id);
      user.membership=typeof result==="boolean"?{verified:result,groups:[]}:result||{verified:false,status:"unavailable",groups:[]};
    } catch(error) {
      user.membership={verified:false,status:Number(error.status)===401?"unauthenticated":"unavailable",message:"群成员状态暂不可核验",groups:[]};
    }
    await mutate(st=>{st.users[user.id] ||= {userId:user.id,claimCredits:0};st.users[user.id].membership=user.membership;st.users[user.id].membershipCheckedAt=new Date().toISOString();});
    return user.membership;
  }
  async function requireMembership(user) {
    if(user.isAdmin)return null;
    if(user.browserAuth)return {code:"GROUP_MEMBERSHIP_REQUIRED",message:"请从机器人入口完成群成员身份核验后使用此项权益。"};
    const m=await refreshMembership(user);
    if(m&&m.verified)return null;
    return {code:"GROUP_MEMBERSHIP_REQUIRED",message:m&&["unavailable","unauthenticated"].includes(m.status)?"群成员状态暂不可核验，请稍后重试；浏览、查询和内部申请不受影响。":"请先加入指定交流群并完成成员核验，之后即可使用领取、签到、兑换和消费权益。"};
  }
  function qualificationBalance(s,userId){return (s.qualificationLedger||[]).filter(x=>x.userId===String(userId)).reduce((n,x)=>n+Number(x.amount||0),0);}
  function permanentClaimBalance(s,userId){return (s.permanentClaimLedger||[]).filter(x=>x.userId===String(userId)).reduce((n,x)=>n+Number(x.amount||0),0);}
  function changePermanentClaimBalance(s,userId,amount,reason,ref,actorId){const key=String(ref||crypto.randomUUID());s.permanentClaimLedger ||= [];if(s.permanentClaimLedger.some(x=>x.key===key))return false;s.permanentClaimLedger.push({id:crypto.randomUUID(),key,userId:String(userId),amount:Number(amount),reason:String(reason||"admin_grant"),actorId:String(actorId||""),createdAt:new Date().toISOString()});return true;}
  function awardQualification(s,userId,amount,reason,ref){
    const key=String(ref||reason+":"+userId);
    s.qualificationLedger ||= [];
    if(s.qualificationLedger.some(x=>x.key===key))return false;
    s.qualificationLedger.push({id:crypto.randomUUID(),key,userId:String(userId),amount:Number(amount),reason,createdAt:new Date().toISOString()});
    s.users[userId] ||= {userId:String(userId),claimCredits:0};
    s.users[userId].claimCredits=qualificationBalance(s,userId);
    return true;
  }
  async function awardPoints(s, userId, amount, reason, ref) {
    const key = String(ref || reason + ":" + userId);
    if (s.pointsLedger.some(x => x.key === key)) return false;
    s.pointsLedger.push({id:crypto.randomUUID(),key,userId:String(userId),amount:Number(amount),reason,createdAt:new Date().toISOString()});
    return true;
  }
  const mailQuotaConfig={
    slotLimit:Math.max(1,Number(env.MAIL_DEFAULT_SLOT_LIMIT||5)),
    capacityBytes:Math.max(1048576,Number(env.MAIL_DEFAULT_CAPACITY_BYTES||20971520)),
    extraSlotPoints:Math.max(0,Number(env.MAIL_EXTRA_SLOT_POINTS||500)),
    extraCapacityPointsPerGb:Math.max(0,Number(env.MAIL_EXTRA_CAPACITY_POINTS_PER_GB||500))
  };
  function mailUsage(s,userId){
    const boxes=Object.values(s.managed?.mailboxes||{}).filter(x=>x.userId===String(userId)&&x.status!=='deleted');
    const aliases=Object.values(s.managed?.mailRoutes||{}).filter(x=>x.userId===String(userId)&&x.status!=='deleted');
    const extraSlots=Math.max(0,Number(s.users?.[String(userId)]?.extraMailSlots||0));
    return {mailboxes:boxes.length,aliases:aliases.length,usedSlots:boxes.length+aliases.length,slotLimit:mailQuotaConfig.slotLimit+extraSlots,extraSlots,capacityAssignedBytes:boxes.reduce((n,x)=>n+Number(x.capacityBytes||mailQuotaConfig.capacityBytes),0),usedBytes:boxes.reduce((n,x)=>n+Number(x.usedBytes||0),0)};
  }
  function reserveMailQuota(s,userId,{kind,capacityBytes,key}){
    s.mailQuotaReservations ||= {};s.managedKeys ||= {};s.pointsLedger ||= [];
    const scoped=String(userId)+':mail-quota:'+String(key);
    if(s.mailQuotaReservations[scoped]){
      const old=s.mailQuotaReservations[scoped];
      if(old.status==='refunded')return {ok:false,code:'MAIL_QUOTA_IDEMPOTENCY_CONFLICT',balance:s.pointsLedger.filter(x=>x.userId===String(userId)).reduce((n,x)=>n+Number(x.amount||0),0),requiredPoints:0,usage:mailUsage(s,userId)};
      else if(old.status==='reserved')return {ok:true,replayed:true,reservation:old,usage:mailUsage(s,userId)};
      else return {ok:false,code:'MAIL_QUOTA_IDEMPOTENCY_CONFLICT',balance:s.pointsLedger.filter(x=>x.userId===String(userId)).reduce((n,x)=>n+Number(x.amount||0),0),requiredPoints:0,usage:mailUsage(s,userId)};
    }
    const usage=mailUsage(s,userId),slotPoints=kind==='capacity_upgrade'?0:usage.usedSlots>=usage.slotLimit?mailQuotaConfig.extraSlotPoints:0;
    const extraGb=['mailbox','capacity_upgrade'].includes(kind)?Math.ceil(Math.max(0,Number(capacityBytes||mailQuotaConfig.capacityBytes)-mailQuotaConfig.capacityBytes)/1073741824):0;
    const capacityPoints=extraGb*mailQuotaConfig.extraCapacityPointsPerGb,totalPoints=slotPoints+capacityPoints;
    const balance=s.pointsLedger.filter(x=>x.userId===String(userId)).reduce((n,x)=>n+Number(x.amount||0),0);
    if(balance<totalPoints)return {ok:false,code:'MAIL_QUOTA_PAYMENT_REQUIRED',balance,requiredPoints:totalPoints,slotPoints,capacityPoints,usage};
    if(totalPoints>0)s.pointsLedger.push({id:crypto.randomUUID(),key:scoped+':charge',userId:String(userId),amount:-totalPoints,reason:'mail_quota_charge',createdAt:new Date().toISOString(),meta:{slotPoints,capacityPoints,extraGb}});
    const reservation={key:scoped,userId:String(userId),kind,slotPoints,capacityPoints,totalPoints,extraGb,status:'reserved',createdAt:new Date().toISOString()};
    s.mailQuotaReservations[scoped]=reservation;
    return {ok:true,reservation,usage:{...usage,pointsBalance:balance-totalPoints}};
  }
  function settleMailQuota(s,userId,key,status,reason=''){
    const scoped=String(userId)+':mail-quota:'+String(key),r=s.mailQuotaReservations?.[scoped];if(!r)return false;
    if(r.status==='refunded'||r.status==='committed')return true;
    r.status=status;r.updatedAt=new Date().toISOString();
    if(status==='refunded'&&r.totalPoints>0&&!s.pointsLedger.some(x=>x.key===scoped+':refund'))s.pointsLedger.push({id:crypto.randomUUID(),key:scoped+':refund',userId:String(userId),amount:r.totalPoints,reason:'mail_quota_refund',createdAt:new Date().toISOString(),meta:{cause:reason}});
    return true;
  }
  const inviteDailyLimit=Math.max(1,Number(env.QTDNS_INVITE_DAILY_LIMIT||20));
  const inviteSettlementMs=Math.max(60000,Number(env.QTDNS_INVITE_SETTLEMENT_MS||86400000));
  const inviteMilestones=[{n:5,credits:0},{n:10,credits:2},{n:15,credits:4},{n:20,credits:6}];
  async function rewardInvite(s, inviteeId) {
    const binding=s.inviteBindings[String(inviteeId)]; if(!binding || binding.status!=="qualified") return;
    const inviter=String(binding.inviterId), count=Object.values(s.inviteBindings).filter(x=>x.inviterId===inviter&&x.status==="qualified").length;
    for(const m of inviteMilestones){const key=inviter+":invite_milestone:"+m.n,old=s.inviteRewards[key];if(count>=m.n&&(!old||old.status==="revoked")){s.inviteRewards[key]={userId:inviter,type:"claim_credits",amount:m.credits,status:"active",createdAt:new Date().toISOString()};if(m.credits)awardQualification(s,inviter,m.credits,"invite_milestone_"+m.n,key+":grant:"+count+":"+inviteeId);}}
  }
  function revokeInviteRewards(s, inviteeId, reason) {
    const binding=s.inviteBindings[String(inviteeId)];if(!binding||binding.status==="revoked")return;
    const inviter=String(binding.inviterId);binding.status="revoked";binding.revokedAt=new Date().toISOString();binding.revokeReason=reason;
    const count=Object.values(s.inviteBindings).filter(x=>x.inviterId===inviter&&x.status==="qualified").length;
    for(const m of inviteMilestones){if(count>=m.n)continue;const key=inviter+":invite_milestone:"+m.n,reward=s.inviteRewards[key];if(!reward||reward.status==="revoked")continue;reward.status="revoked";reward.revokedAt=new Date().toISOString();if(m.credits)awardQualification(s,inviter,-m.credits,"invite_milestone_reversal",key+":revoke:"+inviteeId);}
    if(count<5){for(const [key,reward] of Object.entries(s.inviteRewards||{})){if(reward.userId!==inviter||reward.type!=="cashback"||reward.status==="revoked")continue;const credit=(s.walletLedger||[]).find(x=>x.key===key);if(credit){const orderId=String(reward.orderId||key.slice("cashback:".length)),reverseKey="cashback-reversal:"+orderId;if(!s.walletLedger.some(x=>x.key===reverseKey))s.walletLedger.push({id:crypto.randomUUID(),key:reverseKey,userId:inviter,amount:-Math.abs(Number(credit.amount||0)),currency:credit.currency,reason:"invite_cashback_reversal",orderId,createdAt:new Date().toISOString()});}reward.status="revoked";reward.revokedAt=new Date().toISOString();}}
  }
  async function sweepInviteSettlements() {
    const now=Date.now(),pending=await read(st=>Object.values(st.inviteBindings).filter(x=>x.status==="pending_settlement"&&Number(x.settleAfter||Infinity)<=now).map(x=>x.inviteeId));
    for(const inviteeId of pending){let m;try{m=await membership(inviteeId);}catch{continue;}await mutate(st=>{const b=st.inviteBindings[String(inviteeId)];if(!b||b.status!=="pending_settlement")return;const profile=st.users[String(inviteeId)]||{};if(!m.verified||profile.isBot||b.riskFlags?.length){revokeInviteRewards(st,inviteeId,!m.verified?"membership_not_active_at_settlement":profile.isBot?"bot_account":"risk_flag");return;}b.status="qualified";b.settledAt=new Date().toISOString();rewardInvite(st,inviteeId);});}
  }
  const developerApi=createDeveloperApi({read,mutate,serverService,storageService});
  async function handleBotUpdate(update) {
    const memberUpdate=update && (update.chat_member || update.my_chat_member);
    if(memberUpdate && memberUpdate.chat && memberUpdate.new_chat_member && groups.some(g=>String(g.id)===String(memberUpdate.chat.id))) {
      const uid=String(memberUpdate.new_chat_member.user?.id||memberUpdate.from?.id||"");
      const status=String(memberUpdate.new_chat_member.status||"");
      if(uid) await mutate(st=>{st.users[uid] ||= {userId:uid};st.users[uid].name=[memberUpdate.new_chat_member.user?.first_name,memberUpdate.new_chat_member.user?.last_name].filter(Boolean).join(" ").slice(0,80);st.users[uid].username=String(memberUpdate.new_chat_member.user?.username||"").slice(0,64);st.users[uid].accountStatus="active";st.users[uid].isBot=Boolean(memberUpdate.new_chat_member.user?.is_bot);st.users[uid].lastGroupStatus=status;const invite=st.inviteBindings[uid];if(st.users[uid].isBot&&invite&&["pending","pending_settlement","qualified"].includes(invite.status))revokeInviteRewards(st,uid,"bot_account");if(["left","kicked"].includes(status)){for(const claim of Object.values(st.claims)){if(claim.userId===uid&&claim.status!=="reclaimed"){claim.status="frozen";claim.frozenAt=claim.frozenAt||new Date().toISOString();claim.freezeReason="group_left";claim.updatedAt=new Date().toISOString();}}if(invite&&["pending","pending_settlement","qualified"].includes(invite.status))revokeInviteRewards(st,uid,"left_before_or_after_settlement");}});
      if(uid && ["member","administrator","creator"].includes(status)) await mutate(st=>{for(const claim of Object.values(st.claims)){if(claim.userId===uid&&claim.status==="frozen"&&Date.now()-Date.parse(claim.frozenAt||new Date().toISOString())<86400000){claim.status=claim.dnsStatus==="queued"?"pending_dns":"active";claim.unfrozenAt=new Date().toISOString();delete claim.frozenAt;claim.updatedAt=new Date().toISOString();}}});
    }
    const msg=update && (update.message || update.edited_message); if(!msg || !msg.from || !msg.chat) return;
    const chatId=String(msg.chat.id), userId=String(msg.from.id), textValue=String(msg.text||"").trim();
    const checkinGroup=groups.find(g=>g.key==="qingtian");
    if(!checkinGroup || String(checkinGroup.id)!==chatId || (!/^\/checkin(?:@\w+)?(?:\s|$)/i.test(textValue) && !/^签到$/.test(textValue))) return;
    let checkedIn=false;
    await mutate(async st=>{
      st.users[userId] ||= {userId,claimCredits:0,points:0,walletBalance:0,createdAt:new Date().toISOString()};st.users[userId].name=[msg.from.first_name,msg.from.last_name].filter(Boolean).join(" ").slice(0,80);st.users[userId].username=String(msg.from.username||"").slice(0,64);st.users[userId].accountStatus="active";
      const day=localBusinessDay(), key=userId+":"+day;
      if(st.checkins[key]) return;
      checkedIn=true;
      st.checkins[key]={userId,chatId,day,points:10,createdAt:new Date().toISOString()};
      await awardPoints(st,userId,10,"group_daily_checkin",key);
      const u=st.users[userId];u.points=st.pointsLedger.filter(x=>x.userId===userId).reduce((n,x)=>n+x.amount,0);
      if(!u.firstQualificationAt){u.firstQualificationAt=new Date().toISOString();awardQualification(st,userId,1,"first_group_checkin","first-checkin:"+userId);}
      const invite=st.inviteBindings[userId];if(invite&&invite.status==="pending"&&!msg.from.is_bot){invite.status="pending_settlement";invite.qualifiedAt=new Date().toISOString();invite.settleAfter=Date.now()+inviteSettlementMs;invite.validAction="first_group_checkin";}
      st.notifications.push({id:crypto.randomUUID(),userId,text:"群内签到成功，获得 10 积分。",status:"queued",attempts:0,createdAt:new Date().toISOString()});
    });
    if(checkedIn && botToken){try{await (options.fetchImpl||fetch)(apiBase+"/bot"+botToken+"/sendMessage",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({chat_id:chatId,text:"签到成功，用户 "+userId+" 获得 10 积分。"}),signal:AbortSignal.timeout(10000)});}catch{}}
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
  async function creditInviteCashback(orderId) {
    await mutate(st=>{const order=st.orders[orderId];if(!order||order.paymentStatus!=="settled")return;const binding=st.inviteBindings[order.userId];if(!binding||binding.status!=="qualified")return;const count=Object.values(st.inviteBindings).filter(x=>x.inviterId===binding.inviterId&&x.status==="qualified").length;if(count<5)return;const key="cashback:"+order.id;if(st.inviteRewards[key])return;const amount=Number((Number(order.amount||0)*0.05).toFixed(2));if(amount<=0)return;st.walletLedger.push({id:crypto.randomUUID(),key,userId:binding.inviterId,amount,currency:order.currency||"USD",reason:"invite_cashback_5_percent",orderId:order.id,createdAt:new Date().toISOString()});st.inviteRewards[key]={userId:binding.inviterId,type:"cashback",amount,orderId:order.id,createdAt:new Date().toISOString()};});
  }
  async function syncMailForDomain(userId,domain,available){
    await emailProvider.probe();
    const asset=await read(st=>domainAsset(st,userId,domain));
    const records=await read(st=>({boxes:Object.values(st.managed?.mailboxes||{}).filter(x=>x.userId===String(userId)&&x.domain===domain&&x.status!=="deleted"),aliases:Object.values(st.managed?.mailRoutes||{}).filter(x=>x.userId===String(userId)&&x.domain===domain&&x.status!=="deleted")}));
    if(!available&&!asset){
      for(const x of records.boxes){if(emailProvider.getStatus().mailboxEnabled){try{await emailProvider.suspend(x.id,{domain:x.domain,providerRuleId:x.providerRuleId});}catch{}}}
      for(const x of records.aliases){if(emailProvider.getStatus().aliasEnabled&&x.providerId){try{await emailProvider.suspendAlias(x.providerId,{domain:x.domain});}catch{}}}
      await mutate(st=>{for(const x of Object.values(st.managed?.mailboxes||{})){if(x.userId===String(userId)&&x.domain===domain&&x.status!=="deleted"){x.status="deleted";x.deletedAt=new Date().toISOString();x.disabledReason="domain_reclaimed";x.updatedAt=x.deletedAt;}}for(const x of Object.values(st.managed?.mailRoutes||{})){if(x.userId===String(userId)&&x.domain===domain&&x.status!=="deleted"){x.status="deleted";x.deletedAt=new Date().toISOString();x.disabledReason="domain_reclaimed";x.updatedAt=x.deletedAt;}}});
      return;
    }
    for(const x of records.boxes){
      if(!available&&(x.status!=="frozen"||x.providerSyncStatus==="pending")) {let synced=false;if(emailProvider.getStatus().mailboxEnabled){try{await emailProvider.suspend(x.id,{domain:x.domain,providerRuleId:x.providerRuleId});synced=true;}catch{}}await mutate(st=>{const v=st.managed?.mailboxes?.[x.id];if(v&&v.status!=="deleted"){if(v.status!=="frozen")v.statusBeforeFreeze=v.status;v.status="frozen";v.disabledReason="domain_unavailable";v.providerSyncStatus=synced?"suspended":"pending";v.updatedAt=new Date().toISOString();}});}
      else if(available&&x.status==="frozen"&&x.disabledReason==="domain_unavailable"){if(x.providerSyncStatus==="suspended"){try{await emailProvider.resume(x.id,{domain:x.domain,providerRuleId:x.providerRuleId});}catch{continue;}}await mutate(st=>{const v=st.managed?.mailboxes?.[x.id];if(v&&v.status==="frozen"){v.status=v.statusBeforeFreeze||"active";delete v.statusBeforeFreeze;delete v.disabledReason;delete v.providerSyncStatus;v.updatedAt=new Date().toISOString();}});}
    }
    for(const x of records.aliases){
      if(!available&&(x.status!=="frozen"||x.providerSyncStatus==="pending")){let synced=false;if(x.providerId&&emailProvider.getStatus().aliasEnabled){try{await emailProvider.suspendAlias(x.providerId,{domain:x.domain});synced=true;}catch{}}await mutate(st=>{const v=st.managed?.mailRoutes?.[x.id];if(v&&v.status!=="deleted"){if(v.status!=="frozen")v.statusBeforeFreeze=v.status;v.status="frozen";v.disabledReason="domain_unavailable";v.providerSyncStatus=synced?"suspended":"pending";v.updatedAt=new Date().toISOString();}});}
      else if(available&&x.status==="frozen"&&x.disabledReason==="domain_unavailable"){if(x.providerSyncStatus==="suspended"&&x.providerId){try{await emailProvider.resumeAlias(x.providerId,{domain:x.domain});}catch{continue;}}await mutate(st=>{const v=st.managed?.mailRoutes?.[x.id];if(v&&v.status==="frozen"){v.status=v.statusBeforeFreeze||"pending_verification";delete v.statusBeforeFreeze;delete v.disabledReason;delete v.providerSyncStatus;v.updatedAt=new Date().toISOString();}});}
    }
  }
  async function sweepMailQuotaExpirations(){
    const expired=await read(st=>Object.values(st.managed?.mailboxes||{}).filter(x=>x.status!=="deleted"&&Number(x.capacityBytes||mailQuotaConfig.capacityBytes)>mailQuotaConfig.capacityBytes&&x.capacityExpiresAt&&Date.parse(x.capacityExpiresAt)<=Date.now()));
    let reverted=0;
    for(const item of expired){try{await emailProvider.updateMailboxCapacity(item.id,mailQuotaConfig.capacityBytes);await mutate(st=>{const x=st.managed?.mailboxes?.[item.id];if(x&&x.status!=="deleted"&&x.capacityExpiresAt&&Date.parse(x.capacityExpiresAt)<=Date.now()){x.capacityBytes=mailQuotaConfig.capacityBytes;x.quotaChargedCapacityBytes=mailQuotaConfig.capacityBytes;x.capacityExpiresAt=null;x.updatedAt=new Date().toISOString();reverted++;}});}catch{}}
    return {checked:expired.length,reverted};
  }
  async function sweepClaimMembership() {
    if(!botToken || options.disableWorker) return;
    const claims=await read(st=>Object.values(st.claims).filter(x=>x.status!=="reclaimed"));
    const users=[...new Set(claims.map(x=>x.userId))];
    for(const userId of users){
      let m;try{m=await membership(userId);}catch{continue;}
      const now=Date.now();
      await mutate(st=>{for(const claim of Object.values(st.claims)){if(claim.userId!==userId||claim.status==="reclaimed"||claim.isPermanent)continue;const last=Date.parse(claim.lastMembershipCheck||claim.createdAt||new Date(now).toISOString());if(claim.status!=="frozen")claim.activeSeconds=Number(claim.activeSeconds||0)+Math.min(300,Math.max(0,(now-last)/1000));claim.lastMembershipCheck=new Date(now).toISOString();if(!m.verified){claim.status="frozen";claim.frozenAt=claim.frozenAt||new Date(now).toISOString();claim.freezeReason="membership_lost";claim.updatedAt=new Date(now).toISOString();if(now-Date.parse(claim.frozenAt)>=86400000){claim.status="reclaimed";claim.reclaimedAt=new Date(now).toISOString();st.reclaimedClaims.push({...claim});delete st.claims[claim.domain];st.notifications.push({id:crypto.randomUUID(),userId,text:"群成员资格未在 24 小时内恢复，二级域名已回收并释放："+claim.domain,status:"queued",attempts:0,createdAt:new Date(now).toISOString()});}}else if(claim.status==="frozen"){if(now-Date.parse(claim.frozenAt||now)<86400000){claim.status=claim.dnsStatus==="queued"?"pending_dns":"active";claim.unfrozenAt=new Date(now).toISOString();delete claim.frozenAt;claim.updatedAt=new Date(now).toISOString();}else{claim.status="reclaimed";claim.reclaimedAt=new Date(now).toISOString();st.reclaimedClaims.push({...claim});delete st.claims[claim.domain];continue;}}if(claim.status!=="frozen"){const days=Number(claim.activeSeconds||0)/86400;const target=days>=30?90:days>=7?60:30;if(target>Number(claim.durationDays||30)){claim.durationDays=target;claim.upgradeLevel=target;claim.expiresAt=now+target*86400000;claim.updatedAt=new Date(now).toISOString();st.notifications.push({id:crypto.randomUUID(),userId,text:"域名有效期已升级为 "+target+" 天："+claim.domain,status:"queued",attempts:0,createdAt:new Date(now).toISOString()});}}}});
      const mailDomains=await read(st=>[...Object.values(st.managed?.mailboxes||{}),...Object.values(st.managed?.mailRoutes||{})].filter(x=>x.userId===userId&&x.status!=="deleted").map(x=>x.domain));
      for(const domain of new Set(mailDomains)){const a=await read(st=>domainAsset(st,userId,domain));const available=Boolean(a&&a.giftable&&a.status!=="frozen"&&a.status!=="reclaimed"&&(!a.expiresAt||Date.parse(a.expiresAt)>Date.now()));await syncMailForDomain(userId,domain,available);}
    }
  }
  function transferEncryptionKey() {
    const secret=String(env.QTDNS_TRANSFER_ENCRYPTION_SECRET||env.QTDNS_WEBHOOK_SECRET||webhookSecret||botToken||"");
    if(!secret)throw Object.assign(new Error("TRANSFER_STORAGE_UNAVAILABLE"),{status:503});
    return crypto.createHash("sha256").update("qtdns-domain-transfer-v1:").update(secret).digest();
  }
  function decryptTransferCode(record) {
    const decipher=crypto.createDecipheriv("aes-256-gcm",transferEncryptionKey(),Buffer.from(record.authCodeIv,"base64"));
    decipher.setAuthTag(Buffer.from(record.authCodeTag,"base64"));
    return Buffer.concat([decipher.update(Buffer.from(record.authCodeCiphertext,"base64")),decipher.final()]).toString("utf8");
  }
  const realTransferEnabled=String(env.ENABLE_REAL_TRANSFER||"false")==="true"&&provider.mode==="REAL"&&provider.transferEnabled===true;
  async function processDomainTransfers() {
    if(!realTransferEnabled||typeof provider.requestDomainTransfer!=="function"||typeof provider.getDomainTransfer!=="function"||typeof provider.getAsyncOperation!=="function")return;
    const now=Date.now();
    const submitting=await read(st=>Object.values(st.domainTransferRecords||{}).filter(x=>x.direction==="in"&&x.status==="pending_review"&&x.fulfillment==="provider_queue"&&!x.operationId&&Number(x.nextAttemptAt||0)<=now).slice(0,3));
    for(const snapshot of submitting) {
      const claimed=await mutate(st=>{const x=st.domainTransferRecords?.[snapshot.id];if(!x||x.status!=="pending_review"||x.operationId)return false;x.status="submitting";x.fulfillment="provider_submission";x.submissionStartedAt=new Date().toISOString();x.updatedAt=new Date().toISOString();return true;});
      if(!claimed)continue;
      let providerRequestStarted=false;
      try {
        const contacts=await provider.getDefaultContacts();
        const authCode=decryptTransferCode(snapshot);
        providerRequestStarted=true;
        const submitted=await provider.requestDomainTransfer(snapshot.domain,{autoRenew:false,privacyProtection:{level:"high",userConsent:true},contacts,authCode});
        const operationId=String(submitted.operationId||"");
        if(!operationId)throw Object.assign(new Error("TRANSFER_OPERATION_ID_MISSING"),{status:502});
        await mutate(st=>{const x=st.domainTransferRecords?.[snapshot.id];if(!x||x.status!=="submitting")return;x.operationId=operationId;x.status="transferring";x.fulfillment="provider_async";x.providerAcceptedAt=new Date().toISOString();x.nextPollAt=Date.now()+60000;x.updatedAt=new Date().toISOString();delete x.failReason;});
      } catch(error) {
        const status=Number(error.status)||0;
        if(status===401||status===403||status===429||status>=500)console.warn("[domain-transfer] provider request unavailable",{status,recordId:snapshot.id,code:String(error.message||"REQUEST_FAILED").slice(0,48)});
        await mutate(st=>{const x=st.domainTransferRecords?.[snapshot.id];if(!x||x.status!=="submitting")return;if(providerRequestStarted&&(status>=500||!status)){x.status="transferring";x.fulfillment="provider_submission_unknown";x.failReason="提交结果正在核对，系统将查询注册商状态，不会重复发起。";x.nextPollAt=Date.now()+60000;}else if(error.message==="CONTACT_DETAILS_REQUIRED"||error.message==="CONTACT_CREATE_FAILED"){x.status="failed";x.fulfillment="contact_configuration_required";x.failReason="当前联系人资料未完成配置，请联系客服补全资料后重新提交。";x.failedAt=new Date().toISOString();}else if(status===401||status===403||status===429||status>=500||!status){x.status="pending_review";x.fulfillment="provider_retry";x.failReason="当前暂不可读取办理状态，系统将在稍后重试。";x.nextAttemptAt=Date.now()+300000;}else{x.status="failed";x.fulfillment="provider_rejected";x.failReason="本次申请未被接受，请核对转移码与域名条件后重提。";x.failedAt=new Date().toISOString();}x.updatedAt=new Date().toISOString();});
      }
    }
    const polling=await read(st=>Object.values(st.domainTransferRecords||{}).filter(x=>x.direction==="in"&&x.status==="transferring"&&Number(x.nextPollAt||0)<=now).slice(0,3));
    for(const snapshot of polling) {
      try {
        const operation=snapshot.operationId?await provider.getAsyncOperation(snapshot.operationId):null;
        let transfer;
        try{transfer=await provider.getDomainTransfer(snapshot.domain);}
        catch(error){
          if(operation&&String(operation.data?.status||"").toLowerCase()==="failed"){
            await mutate(st=>{const x=st.domainTransferRecords?.[snapshot.id];if(!x||x.status!=="transferring")return;x.status="failed";x.failedAt=new Date().toISOString();x.failReason="本次转入未能完成，请检查原服务平台状态和转移码后重提。";x.updatedAt=new Date().toISOString();x.nextPollAt=null;});
            continue;
          }
          throw error;
        }
        const asyncStatus=String(operation?.data?.status||"pending").toLowerCase();
        const transferStatus=String(transfer.data?.status||"pending").toLowerCase();
        let status="transferring",failReason=null;
        if((operation&&asyncStatus==="failed")||transferStatus==="failed"){status="failed";failReason="本次转入未能完成，请检查原服务平台状态和转移码后重提。";}
        else if(["completed","success"].includes(transferStatus)){status="completed";}
        else if(["cancelled","canceled"].includes(transferStatus)){status="cancelled";}
        await mutate(st=>{const x=st.domainTransferRecords?.[snapshot.id];if(!x||x.operationId!==snapshot.operationId||x.status!=="transferring")return;x.status=status;x.updatedAt=new Date().toISOString();x.nextPollAt=status==="transferring"?Date.now()+60000:null;if(status==="completed"){x.completedAt=new Date().toISOString();x.failReason=null;delete x.authCodeCiphertext;delete x.authCodeIv;delete x.authCodeTag;}else if(status==="failed"){x.failedAt=new Date().toISOString();x.failReason=failReason;}else if(status==="cancelled"){x.cancelledAt=new Date().toISOString();x.failReason=null;}});
      } catch(error) {
        const status=Number(error.status)||0;
        if(status===401||status===403||status===429||status>=500)console.warn("[domain-transfer] status poll unavailable",{status,recordId:snapshot.id,code:String(error.message||"REQUEST_FAILED").slice(0,48)});
        await mutate(st=>{const x=st.domainTransferRecords?.[snapshot.id];if(!x||x.operationId!==snapshot.operationId||x.status!=="transferring")return;x.nextPollAt=Date.now()+(status===401||status===403?300000:60000);x.updatedAt=new Date().toISOString();});
      }
    }
  }
  const transferWorker=options.disableWorker?null:setInterval(()=>processDomainTransfers().catch(()=>{}),10000);
  if(transferWorker&&transferWorker.unref)transferWorker.unref();
  async function sendPurchaseEmail(orderId,userId){
    const order=await read(st=>st.orders?.[String(orderId)]||null);
    if(!order||order.status!=="succeeded"||order.paymentStatus!=="settled")return {status:"skipped",reason:"ORDER_NOT_SETTLED"};
    try{return await transactionalMail.sendTemplate(userId,{variant:"purchase",title:"购买成功",subtitle:"您的域名订单已完成",subject:"晴天域礼购买成功通知",intro:["您名下的域名订单已完成处理。"],rows:[{label:"域名",value:order.domain},{label:"订单编号",value:order.id},{label:"订单金额",value:String(order.amountUsd||"")+(order.currency||"USD")},{label:"完成时间",value:order.completedAt||order.updatedAt||""}],buttonLabel:"查看我的域名",buttonUrl:"https://dns.lynli.me/"},{idempotencyKey:"purchase:"+String(order.id)});}catch{return {status:"failed",reason:"EMAIL_LOG_WRITE_FAILED"};}
  }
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
            await mutate(s=>{const o=s.orders[order.id];if(o&&o.status==="processing"){o.status="succeeded";o.registrationStatus="registered";if(provider.mode==="REAL")o.paymentStatus="settled";o.completedAt=new Date().toISOString();s.managedDomains[o.domain]={domain:o.domain,userId:o.userId,status:"active",source:"purchase",createdAt:o.completedAt,expiresAt:null};delete s.domainLocks[o.domain];}});
            await queueNotice(order.userId,"域名购买成功："+order.domain);
            await sendPurchaseEmail(order.id,order.userId);
            await creditInviteCashback(order.id);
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
  async function sweepDomainExpiryEmails(){
    const now=Date.now(),day=86400000;
    const candidates=await read(st=>{
      const rows=[];
      for(const [domain,item] of Object.entries(st.claims||{}))if(item&&item.userId&&item.expiresAt)rows.push({kind:"claim",key:domain,domain:String(item.domain||domain),userId:String(item.userId),expiresAt:item.expiresAt,emailReminders:item.emailReminders||{}});
      const canLookupFormalExpiry=provider.mode==="REAL"&&typeof provider.getDomainInfo==="function";
      for(const [domain,item] of Object.entries(st.managedDomains||{})){const refreshDue=canLookupFormalExpiry&&(!item?.expiresAtCheckedAt||now-Date.parse(item.expiresAtCheckedAt)>86400000);if(item&&item.userId&&(item.expiresAt||refreshDue))rows.push({kind:"managed",key:domain,domain:String(item.domain||domain),userId:String(item.userId),expiresAt:item.expiresAt||null,expiresAtCheckedAt:item.expiresAtCheckedAt||null,emailReminders:item.emailReminders||{}});}
      return rows;
    });
    for(const item of candidates){
      let expiryValue=item.expiresAt;
      if(item.kind==="managed"&&provider.mode==="REAL"&&typeof provider.getDomainInfo==="function"&&(!item.expiresAtCheckedAt||now-Date.parse(item.expiresAtCheckedAt)>86400000)){
        try{const info=(await provider.getDomainInfo(item.domain)).data||{},actual=info.expiresAt||info.expirationDate||info.expires||null;await mutate(st=>{const current=st.managedDomains?.[item.key];if(current){current.expiresAtCheckedAt=new Date(now).toISOString();if(actual)current.expiresAt=actual;}});if(actual)expiryValue=actual;}catch{}
      }
      const raw=Number(expiryValue),expiryMs=Number.isFinite(raw)&&raw>0?(raw<1000000000000?raw*1000:raw):Date.parse(expiryValue);
      if(!Number.isFinite(expiryMs))continue;
      const remaining=expiryMs-now;if(remaining<=0)continue;
      const stage=remaining<=day?"1d":remaining<=7*day?"7d":null;
      if(!stage||item.emailReminders[stage])continue;
      const binding=await transactionalMail.getBinding(item.userId);if(!binding.verified)continue;
      let result;try{result=await transactionalMail.sendTemplate(item.userId,{variant:"expiry",title:"域名到期提醒",subtitle:"请留意域名有效期限",subject:"晴天域礼域名到期提醒",intro:["您名下的域名即将到期，请及时查看并处理续期事宜。"],rows:[{label:"域名",value:item.domain},{label:"到期时间",value:new Date(expiryMs).toISOString()},{label:"剩余天数",value:String(Math.max(1,Math.ceil(remaining/day)))}],buttonLabel:"查看我的域名",buttonUrl:"https://dns.lynli.me/"},{idempotencyKey:"domain-expiry:"+item.userId+":"+item.domain+":"+stage});}catch{continue;}
      if(result.status==="accepted")await mutate(st=>{const current=(item.kind==="claim"?st.claims:st.managedDomains)?.[item.key];if(current){current.emailReminders||={};current.emailReminders[stage]=new Date().toISOString();}});
    }
  }
  const domainExpiryEmailWorker=options.disableWorker?null:setInterval(()=>sweepDomainExpiryEmails().catch(()=>{}),60*60*1000);
  if(domainExpiryEmailWorker&&domainExpiryEmailWorker.unref)domainExpiryEmailWorker.unref();
  const recoveryWorker=options.disableWorker?null:setInterval(()=>recoverPendingOrders().catch(()=>{}),10000);
  if(recoveryWorker&&recoveryWorker.unref)recoveryWorker.unref();
  const membershipWorker=options.disableWorker?null:setInterval(()=>sweepClaimMembership().catch(()=>{}),30000);
  if(membershipWorker&&membershipWorker.unref)membershipWorker.unref();
  const inviteWorker=options.disableWorker?null:setInterval(()=>sweepInviteSettlements().catch(()=>{}),60000);
  const mailQuotaWorker=options.disableWorker?null:setInterval(()=>sweepMailQuotaExpirations().catch(()=>{}),60000);
  if(inviteWorker&&inviteWorker.unref)inviteWorker.unref();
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
    }).catch(e => {
      const status=Number(e.status)||0;
      if(status===401) console.warn("[spaceship] SPACESHIP_HTTP_401");
      else console.warn("[spaceship] read-only self-check failed", {status,code:String(e.message||"REQUEST_FAILED").slice(0,80)});
      provider.selfTest={status:"failed",httpStatus:status,contacts:"not_checked",checkedAt:new Date().toISOString()};
    });
  }

  async function proxyWorkerMail(req,res){
    const base=String(emailProvider.apiBase||'').trim();
    if(!base)return send(res,503,{code:'MAIL_WEBMAIL_NOT_ENABLED',message:'完整邮箱暂未启用。'});
    try{
      const path=String(req.url||'/mail').replace(/^\/mail(?=\/|\?|$)/,'')||'/';
      const target=new URL(path,base.endsWith('/')?base:base+'/');
      const headers=new Headers();
      for(const name of ['accept','content-type','cookie','user-agent'])if(req.headers[name])headers.set(name,req.headers[name]);
      let body;
      if(!['GET','HEAD'].includes(req.method)){const chunks=[];for await(const chunk of req)chunks.push(chunk);body=Buffer.concat(chunks);}
      const upstream=await fetch(target,{method:req.method,headers,body,redirect:'manual',signal:AbortSignal.timeout(15000)});
      const responseHeaders={};
      for(const name of ['content-type','cache-control','content-disposition','location','www-authenticate']){const value=upstream.headers.get(name);if(value)responseHeaders[name]=value;}
      const cookies=upstream.headers.getSetCookie?.()||[];if(cookies.length)responseHeaders['set-cookie']=cookies;
      const payload=Buffer.from(await upstream.arrayBuffer());res.writeHead(upstream.status,responseHeaders);return res.end(payload);
    }catch{return send(res,502,{code:'MAIL_WEBMAIL_UNAVAILABLE',message:'邮箱服务暂时无法连接，请稍后重试。'});}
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
      if (await browserAuth.handle(req,res,u,bodyJson)) return;
      if(p==="/api/v1/account/email"&&req.method==="GET"){
        const user=await auth(req,{}),binding=await transactionalMail.getBinding(user.id),deliveries=await transactionalMail.listDeliveries(user.id,20);
        return send(res,200,{...binding,deliveries});
      }
      if(p==="/api/v1/account/email/bind-code"&&req.method==="POST"){
        const body=await bodyJson(req),user=await auth(req,body);
        try{return send(res,200,await transactionalMail.sendCode(user.id,body.email));}
        catch(error){const code=String(error.code||error.message||"EMAIL_DELIVERY_FAILED");const message=code==="EMAIL_CODE_COOLDOWN"?"验证码发送过于频繁，请稍后重试。":code==="EMAIL_CODE_RATE_LIMIT"?"今日验证码请求次数已达上限。":code==="EMAIL_ALREADY_BOUND"?"该邮箱已绑定其他账户。":code==="INVALID_EMAIL"?"请填写有效的邮箱地址。":"验证码发送暂时失败，请稍后重试。";return send(res,Number(error.status)||503,{code,message});}
      }
      if(p==="/api/v1/account/email/verify"&&req.method==="POST"){
        const body=await bodyJson(req),user=await auth(req,body);
        try{return send(res,200,await transactionalMail.verifyCode(user.id,body.email,body.code));}
        catch(error){const code=String(error.code||error.message||"EMAIL_CODE_INVALID");const message=code==="EMAIL_CODE_EXPIRED"?"验证码已过期，请重新获取。":code==="EMAIL_CODE_NOT_FOUND"?"请先获取邮箱验证码。":code==="EMAIL_ALREADY_BOUND"?"该邮箱已绑定其他账户。":code==="EMAIL_CODE_ATTEMPTS_EXCEEDED"?"验证次数过多，请重新获取验证码。":"验证码不正确，请检查后重试。";return send(res,Number(error.status)||400,{code,message});}
      }
      if(p==="/api/v1/account/email/deliveries"&&req.method==="GET"){
        const user=await auth(req,{});return send(res,200,{items:await transactionalMail.listDeliveries(user.id,50)});
      }
      const emailRetryMatch=p.match(/^\/api\/v1\/account\/email\/deliveries\/([^/]+)\/retry$/);
      if(emailRetryMatch&&req.method==="POST"){
        const body=await bodyJson(req),user=await auth(req,body);
        try{return send(res,200,await transactionalMail.retry(user.id,decodeURIComponent(emailRetryMatch[1])));}
        catch(error){const code=String(error.code||error.message||"EMAIL_DELIVERY_NOT_RETRYABLE");const message=code==="EMAIL_DELIVERY_NOT_FOUND"?"没有找到这条通知记录。":code==="EMAIL_RETRY_LIMIT_REACHED"?"该通知已达到重试上限。":"当前通知暂不可重试。";return send(res,Number(error.status)||409,{code,message});}
      }
      if(p==="/mail"||p.startsWith("/mail/"))return await proxyWorkerMail(req,res);
      if((req.method==="GET"||req.method==="HEAD")&&p.startsWith("/api/v1/public/sites/")){const tail=p.slice("/api/v1/public/sites/".length),slash=tail.indexOf("/"),id=slash<0?tail:tail.slice(0,slash);let relative="";try{relative=slash<0?"":decodeURIComponent(tail.slice(slash+1));}catch{return send(res,404,{code:"SITE_NOT_FOUND"});}const asset=await siteManager.servePublic(id,relative);if(!asset)return send(res,404,{code:"SITE_NOT_FOUND"});res.writeHead(200,{"content-type":asset.contentType,"content-length":String(asset.bytes),"cache-control":"public, max-age=60, stale-while-revalidate=300","x-content-type-options":"nosniff"});return res.end(req.method==="HEAD"?undefined:asset.body);}
      if(req.method==="GET"&&(p==="/api/v1/public/config"||p==="/config.json")){
        let officialGroupUrl="";try{const parsed=new URL(String(env.SAFEW_GROUP_URL||env.QTDNS_OFFICIAL_GROUP_URL||"https://sfw.bar/DNSJLQ"));if(parsed.protocol==="https:"&&parsed.hostname==="sfw.bar"&&/^\/(?:\+[A-Za-z0-9_-]+|DNSJLQ)$/i.test(parsed.pathname))officialGroupUrl=parsed.toString();}catch{}
        return send(res,200,{officialGroupUrl});
      }
      if (req.method==="GET" && (p==="/version" || p==="/api/v1/version")) {
        let deployRecord = null;
        try { deployRecord = JSON.parse(await fs.readFile(deployRecordPath, "utf8")); } catch {}
        const commitSha = String(env.QTDNS_COMMIT_SHA || process.env.QTDNS_COMMIT_SHA || deployRecord?.commitSha || "").trim();
        if (!/^[0-9a-f]{40}$/.test(commitSha)) return send(res,503,{code:"VERSION_UNAVAILABLE"});
        const deployedFileHashes = deployRecord?.deployedFileHashes && typeof deployRecord.deployedFileHashes === "object" ? deployRecord.deployedFileHashes : {};
        return send(res,200,{
          status:"ok",
          commitSha,
          deployedAt:typeof deployRecord?.deployedAt === "string" ? deployRecord.deployedAt : null,
          archiveSha256:typeof deployRecord?.archiveSha256 === "string" ? deployRecord.archiveSha256 : null,
          deployedFileCount:Object.keys(deployedFileHashes).length,
          runtimeStartedAt:new Date(Date.now()-process.uptime()*1000).toISOString()
        });
      }
      if (req.method==="GET" && p==="/health") {
        return send(res,200,{status:"ok"});
      }
      if(p==="/api/v1/account/profile"&&req.method==="GET"){
        const user=await auth(req,{}),profile=await read(st=>st.users[String(user.id)]||{});
        return send(res,200,{profile:{name:String(profile.name||user.name||"晴天用户"),avatarDataUrl:String(profile.avatarDataUrl||""),avatarUrl:String(profile.avatarUrl||user.avatarUrl||""),authProvider:String(user.authProvider||profile.authProvider||"") }});
      }
      if(p==="/api/v1/account/profile"&&req.method==="PATCH"){
        const b=await bodyJson(req),user=await auth(req,b),name=String(b.name||"").trim();
        if(!name||name.length>32||/[\\u0000-\\u001f<>]/.test(name))return send(res,400,{code:"PROFILE_NAME_INVALID",message:"昵称需为 1–32 个字符，不能包含控制字符或尖括号。"});
        const profile=await mutate(st=>{st.users[String(user.id)]||={userId:String(user.id),accountStatus:"active"};st.users[String(user.id)].name=name;for(const session of Object.values(st.authSessions||{}))if(session.user&&String(session.user.id)===String(user.id))session.user.name=name;return {name};});
        return send(res,200,{profile});
      }
      if(p==="/api/v1/account/profile/avatar"&&req.method==="POST"){
        const b=await bodyJson(req),user=await auth(req,b),dataUrl=String(b.dataUrl||""),m=dataUrl.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/);
        if(!m)return send(res,400,{code:"AVATAR_FORMAT_INVALID",message:"请选择 PNG、JPG 或 WebP 图片。"});
        const bytes=Buffer.from(m[2],"base64"),valid=m[1]==="png"?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):m[1]==="jpeg"?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:bytes.toString("ascii",0,4)==="RIFF"&&bytes.toString("ascii",8,12)==="WEBP";
        if(!valid||bytes.length<64||bytes.length>300000)return send(res,413,{code:"AVATAR_SIZE_OR_CONTENT_INVALID",message:"头像文件无效或超过 300 KB，请重新选择。"});
        await mutate(st=>{st.users[String(user.id)]||={userId:String(user.id),accountStatus:"active"};st.users[String(user.id)].avatarDataUrl=dataUrl;for(const session of Object.values(st.authSessions||{}))if(session.user&&String(session.user.id)===String(user.id))session.user.avatarUrl="";});
        return send(res,200,{saved:true,avatarDataUrl:dataUrl});
      }
      if(p==="/api/v1/account/password/change"&&req.method==="POST"){
        const b=await bodyJson(req),user=await auth(req,b);
        if(!user.browserAuth)return send(res,409,{code:"PASSWORD_CHANGE_BROWSER_ONLY",message:"此账户通过 SafeW 身份验证；请在原登录渠道管理密码。"});
        const current=String(b.currentPassword||""),next=String(b.newPassword||"");
        if(next.length<8||next.length>128||!current)return send(res,400,{code:"PASSWORD_INPUT_INVALID",message:"请输入当前密码和 8–128 位新密码。"});
        const account=await read(st=>st.users[String(user.id)]||null);
        if(!account?.passwordSalt||!account?.passwordHash)return send(res,409,{code:"PASSWORD_NOT_SET",message:"当前账户未设置网页密码。"});
        const derive=password=>new Promise((resolve,reject)=>crypto.scrypt(password,account.passwordSalt,64,(e,d)=>e?reject(e):resolve(d.toString("hex"))));
        const oldHash=await derive(current);
        if(oldHash.length!==account.passwordHash.length||!crypto.timingSafeEqual(Buffer.from(oldHash),Buffer.from(account.passwordHash)))return send(res,403,{code:"CURRENT_PASSWORD_INVALID",message:"当前密码不正确。"});
        const salt=crypto.randomBytes(16).toString("hex"),digest=await new Promise((resolve,reject)=>crypto.scrypt(next,salt,64,(e,d)=>e?reject(e):resolve(d.toString("hex"))));
        await mutate(st=>{const row=st.users[String(user.id)];row.passwordSalt=salt;row.passwordHash=digest;});
        return send(res,200,{updated:true,message:"密码已更新。"});
      }
      if(p==="/api/v1/account/delete"&&req.method==="POST"){
        const b=await bodyJson(req),user=await auth(req,b);
        if(String(b.confirmation||"")!=="DELETE")return send(res,400,{code:"ACCOUNT_DELETE_CONFIRMATION_REQUIRED",message:"请输入 DELETE 确认注销。"});
        if(user.browserAuth){
          const account=await read(st=>st.users[String(user.id)]||null),current=String(b.password||"");
          if(!account?.passwordSalt||!account?.passwordHash||!current)return send(res,403,{code:"ACCOUNT_DELETE_REAUTH_REQUIRED",message:"注销前请验证当前账户密码。"});
          const digest=await new Promise((resolve,reject)=>crypto.scrypt(current,account.passwordSalt,64,(e,d)=>e?reject(e):resolve(d.toString("hex"))));
          if(digest.length!==account.passwordHash.length||!crypto.timingSafeEqual(Buffer.from(digest),Buffer.from(account.passwordHash)))return send(res,403,{code:"CURRENT_PASSWORD_INVALID",message:"当前密码不正确。"});
        }
        await mutate(st=>{const row=st.users[String(user.id)]||{userId:String(user.id)};row.accountStatus="closed";row.deletedAt=new Date().toISOString();row.name="已注销账户";row.avatarDataUrl="";row.avatarUrl="";st.users[String(user.id)]=row;for(const [key,session] of Object.entries(st.authSessions||{}))if(session.user&&String(session.user.id)===String(user.id))delete st.authSessions[key];});
        return send(res,200,{closed:true,message:"账户已注销；订单、支付和已购服务记录按适用规则保留。"});
      }
      if(p==="/api/v1/developer/catalog"&&req.method==="GET"){
        const user=await auth(req,{});return send(res,200,{baseUrl:"https://dns.lynli.me/api/gateway/v1",currency:"USD",scopes:await developerApi.availableScopes(user.id),endpoints:["GET /me","GET /domains","GET /servers","GET /storage"]});
      }
      if(p==="/api/v1/developer/keys"&&req.method==="GET"){
        const user=await auth(req,{});return send(res,200,{items:await developerApi.listKeys(user.id)});
      }
      if(p==="/api/v1/developer/keys"&&req.method==="POST"){
        const b=await bodyJson(req),user=await auth(req,b);try{return send(res,201,{key:await developerApi.createKey(user.id,{name:b.name,scopes:b.scopes})});}catch(e){return send(res,e.status||400,{code:e.message,message:e.message==="DEVELOPER_NO_ACTIVE_PRODUCT"?"当前账户尚无可调用的已开通产品。":e.message==="DEVELOPER_SCOPE_NOT_OWNED"?"所选接口权限与当前已开通产品不匹配。":"无法创建 API 密钥。"});}
      }
      if(/^\/api\/v1\/developer\/keys\/[a-f0-9]{24}$/.test(p)&&req.method==="DELETE"){
        const user=await auth(req,{});try{return send(res,200,await developerApi.revokeKey(user.id,p.split("/").pop()));}catch(e){return send(res,e.status||404,{code:e.message});}
      }
      if(/^\/api\/gateway\/v1\/(me|domains|servers|storage)$/.test(p)&&req.method==="GET"){
        const bearer=String(req.headers.authorization||"").match(/^Bearer\s+(.+)$/i),key=bearer&&await developerApi.authenticate(bearer[1]);
        if(!key)return send(res,401,{code:"API_KEY_INVALID",message:"API 密钥无效或已撤销。"});
        const endpoint=p.split("/").pop();
        if(endpoint==="me")return send(res,200,{userId:key.userId,scopes:key.scopes});
        const scope=endpoint==="domains"?"domains:read":endpoint==="servers"?"servers:read":"storage:read";
        if(!key.scopes.includes(scope))return send(res,403,{code:"API_SCOPE_NOT_GRANTED",message:"当前账户未购买或未开通此类服务权限。"});
        if(endpoint==="domains"){
          const items=await read(st=>[...Object.entries(st.claims||{}),...Object.entries(st.managedDomains||{})].filter(([,x])=>String(x.userId)===key.userId).map(([domain,x])=>({domain,status:String(x.status||"active"),expiresAt:x.expiresAt||null})));
          return send(res,200,{items,currency:"USD"});
        }
        const items=endpoint==="servers"?await serverService.list(key.userId):await storageService.list(key.userId);
        return send(res,200,{items:Array.isArray(items)?items:[],currency:"USD"});
      }
      if(p==="/api/v1/admin/redeem-codes"&&req.method==="POST"){
        const b=await bodyJson(req),admin=await auth(req,b);if(!admin.isAdmin)return send(res,403,{code:"ADMIN_REQUIRED"});
        const productId=String(b.productId||""),count=Math.max(1,Math.min(100,Math.floor(Number(b.count)||1))),maxUses=Math.max(1,Math.min(100,Math.floor(Number(b.maxUses)||1))),expiryMs=b.expiresAt?Date.parse(b.expiresAt):null;
        if(b.expiresAt&&(!Number.isFinite(expiryMs)||expiryMs<=Date.now()))return send(res,400,{code:"PROMO_EXPIRY_INVALID"});
        const expiresAt=expiryMs?new Date(expiryMs).toISOString():null;
        const product=await read(st=>(st.pointsProducts||DEFAULT_POINTS_PRODUCTS).find(x=>x.id===productId)||null);
        if(!product||product.enabled===false||!["claim_qualification","mail_slot"].includes(product.rewardType))return send(res,400,{code:"PROMO_PRODUCT_UNAVAILABLE",message:"仅支持兑换当前已启用且可即时发放的站内权益商品。"});
        if(expiresAt&&(!Number.isFinite(Date.parse(expiresAt))||Date.parse(expiresAt)<=Date.now()))return send(res,400,{code:"PROMO_EXPIRY_INVALID"});
        const codes=Array.from({length:count},()=>crypto.randomBytes(8).toString("hex").toUpperCase());
        await mutate(st=>{st.promoCodes||={};for(const code of codes){const digest=crypto.createHash("sha256").update(code).digest("hex");st.promoCodes[digest]={id:crypto.randomUUID(),productId,productName:product.name,rewardType:product.rewardType,rewardValue:product.rewardValue,createdBy:String(admin.id),createdAt:new Date().toISOString(),expiresAt,maxUses,usedCount:0,uses:{}};}});
        return send(res,201,{codes,product:{id:product.id,name:product.name},maxUses,expiresAt});
      }
      if(p==="/api/v1/redeem-codes/redeem"&&req.method==="POST"){
        const b=await bodyJson(req),user=await auth(req,b),code=String(b.code||"").replace(/[\s-]/g,"").toUpperCase();
        if(!/^[A-F0-9]{16}$/.test(code))return send(res,400,{code:"PROMO_CODE_INVALID",message:"请输入有效的兑换码。"});
        const digest=crypto.createHash("sha256").update(code).digest("hex");
        const result=await mutate(st=>{
          const promo=st.promoCodes?.[digest];if(!promo)return {error:"PROMO_CODE_INVALID"};
          if(promo.expiresAt&&Date.parse(promo.expiresAt)<=Date.now())return {error:"PROMO_CODE_EXPIRED"};
          if(Number(promo.usedCount||0)>=Number(promo.maxUses||1))return {error:"PROMO_CODE_EXHAUSTED"};
          if(promo.uses?.[String(user.id)])return {error:"PROMO_CODE_ALREADY_USED"};
          const product=(st.pointsProducts||DEFAULT_POINTS_PRODUCTS).find(x=>x.id===promo.productId);if(!product||product.enabled===false)return {error:"PROMO_PRODUCT_UNAVAILABLE"};
          st.users[String(user.id)]||={userId:String(user.id),accountStatus:"active"};
          let rewardSummary="",reward={};
          if(product.rewardType==="claim_qualification"){
            const days=Number(product.rewardValue);if(![90,180].includes(days))return {error:"PROMO_PRODUCT_UNAVAILABLE"};
            const entitlement={id:crypto.randomUUID(),userId:String(user.id),days,createdAt:new Date().toISOString(),source:"promo_code",promoCodeId:promo.id};
            (st.users[String(user.id)].entitlements||=[]).push(entitlement);awardQualification(st,String(user.id),1,"promo_code_"+days,"promo:"+promo.id+":"+user.id);
            reward={entitlementId:entitlement.id,days};rewardSummary=days+" 天域名领取资格已发放";
          }else if(product.rewardType==="mail_slot"){
            const slots=Math.max(1,Math.floor(Number(product.rewardValue)||1));st.users[String(user.id)].extraMailSlots=Number(st.users[String(user.id)].extraMailSlots||0)+slots;
            reward={extraMailSlots:slots};rewardSummary="额外邮箱位额度已发放";
          }else return {error:"PROMO_PRODUCT_UNAVAILABLE"};
          promo.uses||={};promo.uses[String(user.id)]=new Date().toISOString();promo.usedCount=Number(promo.usedCount||0)+1;
          const redemption={id:crypto.randomUUID(),userId:String(user.id),productId:product.id,productName:product.name,pointsSpent:0,rewardType:product.rewardType,reward,rewardSummary,status:"succeeded",source:"promo_code",promoCodeId:promo.id,createdAt:new Date().toISOString()};
          st.pointsRedemptions||=[];st.pointsRedemptions.push(redemption);
          return {redemption};
        });
        if(result.error){const status=result.error==="PROMO_CODE_INVALID"?404:result.error==="PROMO_PRODUCT_UNAVAILABLE"?409:400;return send(res,status,{code:result.error,message:result.error==="PROMO_CODE_EXPIRED"?"兑换码已过期。":result.error==="PROMO_CODE_EXHAUSTED"?"兑换码已达到使用次数上限。":result.error==="PROMO_CODE_ALREADY_USED"?"该兑换码已由当前账户使用。":"兑换码无效或暂不可用。"});}
        return send(res,200,{redeemed:true,item:result.redemption});
      }
      if(/^\/api\/v1\/storage\/[A-Za-z0-9_-]+\/thumbnail-ticket$/.test(p)&&req.method==="GET"){const user=await auth(req,{}),id=p.split("/")[4],key=String(u.searchParams.get("key")||""),result=await storageAdvanced.thumbnailTicket(user.id,id,key,{expiresIn:u.searchParams.get("expiresIn")||300});return send(res,200,result);}
      if(/^\/api\/v1\/storage\/[A-Za-z0-9_-]+\/access-prefix$/.test(p)&&req.method==="PATCH"){const b=await bodyJson(req),user=await auth(req,b),id=p.split("/")[4];return send(res,200,{item:await storageAdvanced.setPrefixAccess(user.id,id,b.access)});}
      if(/^\/api\/v1\/storage\/[A-Za-z0-9_-]+\/preview-ticket$/.test(p)&&req.method==="GET"){const user=await auth(req,{}),id=p.split("/")[4],key=String(u.searchParams.get("key")||""),result=await storageAdvanced.previewTicket(user.id,id,key,{expiresIn:u.searchParams.get("expiresIn")||300});return send(res,200,result);}
      if(/^\/api\/v1\/storage\/[A-Za-z0-9_-]+\/metadata$/.test(p)&&req.method==="GET"){const user=await auth(req,{}),id=p.split("/")[4],key=String(u.searchParams.get("key")||"");return send(res,200,{item:await storageAdvanced.metadata(user.id,id,key)});}
      if(req.method==="GET"&&p==="/api/v1/storage/buckets"){const user=await auth(req,{});return send(res,200,await storageAdvanced.listBuckets(user.id));}
      if(/^\/api\/v1\/storage\/[A-Za-z0-9_-]+\/copy$/.test(p)&&req.method==="POST"){const b=await bodyJson(req),user=await auth(req,b),id=p.split("/")[4];return send(res,200,{item:await storageAdvanced.copy(user.id,id,b.source,b.destination)});}
      if(/^\/api\/v1\/storage\/[A-Za-z0-9_-]+\/rename$/.test(p)&&req.method==="POST"){const b=await bodyJson(req),user=await auth(req,b),id=p.split("/")[4];return send(res,200,{item:await storageAdvanced.rename(user.id,id,b.source,b.destination)});}
      if(/^\/api\/v1\/storage\/[A-Za-z0-9_-]+\/access$/.test(p)&&req.method==="PATCH"){const b=await bodyJson(req),user=await auth(req,b),id=p.split("/")[4];return send(res,200,{item:await storageAdvanced.setAccess(user.id,id,b.key,b.access)});}
      if(/^\/api\/v1\/storage\/[A-Za-z0-9_-]+\/lifecycle$/.test(p)&&req.method==="GET"){const user=await auth(req,{}),id=p.split("/")[4];return send(res,200,await storageAdvanced.getLifecycle(user.id,id));}
      if(/^\/api\/v1\/storage\/[A-Za-z0-9_-]+\/lifecycle$/.test(p)&&req.method==="PUT"){const b=await bodyJson(req),user=await auth(req,b),id=p.split("/")[4];return send(res,200,await storageAdvanced.setLifecycle(user.id,id,b.rules));}
      if(/^\/api\/v1\/storage\/[A-Za-z0-9_-]+\/audit$/.test(p)&&req.method==="GET"){const user=await auth(req,{}),id=p.split("/")[4];return send(res,200,{items:await storageAdvanced.listAudit(user.id,id,u.searchParams.get("limit")||100)});}
      if(/^\/api\/v1\/storage\/[A-Za-z0-9_-]+\/multipart\/start$/.test(p)&&req.method==="POST"){const b=await bodyJson(req),user=await auth(req,b),id=p.split("/")[4];return send(res,200,await storageAdvanced.multipartStart(user.id,id,b));}
      if(/^\/api\/v1\/storage\/[A-Za-z0-9_-]+\/multipart\/part$/.test(p)&&req.method==="PUT"){const user=await auth(req,{}),id=p.split("/")[4],key=String(req.headers["x-object-key"]||""),uploadId=String(req.headers["x-upload-id"]||""),partNumber=Number(req.headers["x-part-number"]),chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>67108864)throw Object.assign(Error("STORAGE_MULTIPART_PART_TOO_LARGE"),{status:413});chunks.push(chunk);}return send(res,200,await storageAdvanced.multipartPart(user.id,id,{key,uploadId,partNumber,body:Buffer.concat(chunks)}));}
      if(/^\/api\/v1\/storage\/[A-Za-z0-9_-]+\/multipart\/complete$/.test(p)&&req.method==="POST"){const b=await bodyJson(req),user=await auth(req,b),id=p.split("/")[4];const result=await storageAdvanced.multipartComplete(user.id,id,b);await storageAdvanced.applyInheritedAccess(user.id,id,String(result.key||""));return send(res,200,result);}
      if(/^\/api\/v1\/storage\/[A-Za-z0-9_-]+\/multipart\/abort$/.test(p)&&req.method==="POST"){const b=await bodyJson(req),user=await auth(req,b),id=p.split("/")[4];return send(res,200,await storageAdvanced.multipartAbort(user.id,id,b));}
      if(/^\/api\/v1\/storage\/[A-Za-z0-9_-]+\/objects$/.test(p)&&req.method==="GET"){const user=await auth(req,{}),id=p.split("/")[4],result=await storageService.listObjects(user.id,id,{limit:u.searchParams.get("limit")||50,cursor:u.searchParams.get("cursor")||"",search:u.searchParams.get("q")||""});return send(res,200,result);}
      if(/^\/api\/v1\/storage\/[A-Za-z0-9_-]+\/objects$/.test(p)&&req.method==="POST"){const user=await auth(req,{}),id=p.split("/")[4],limit=Math.max(1024,Math.min(1073741824,Math.floor(Number(env.QTDNS_STORAGE_MAX_UPLOAD_BYTES)||20971520))),declared=Number(req.headers["content-length"]||0);if(declared>limit){req.resume();return send(res,413,{code:"STORAGE_UPLOAD_TOO_LARGE",message:"文件超过当前上传限制。"});}const chunks=[];let total=0,tooLarge=false;await new Promise((resolve,reject)=>{req.on("data",chunk=>{total+=chunk.length;if(total>limit){tooLarge=true;return;}if(!tooLarge)chunks.push(chunk);});req.on("end",resolve);req.on("error",reject);});if(tooLarge)return send(res,413,{code:"STORAGE_UPLOAD_TOO_LARGE",message:"文件超过当前上传限制。"});const key=String(req.headers["idempotency-key"]||"");if(!/^[A-Za-z0-9_-]{16,128}$/.test(key))return send(res,400,{code:"IDEMPOTENCY_KEY_REQUIRED"});const type=String(req.headers["content-type"]||"application/octet-stream").split(";")[0].toLowerCase();if(/^(text\/html|application\/(?:javascript|x-javascript|x-sh|x-msdownload)|text\/javascript|image\/svg\+xml)$/.test(type))return send(res,415,{code:"STORAGE_FILE_TYPE_NOT_ALLOWED",message:"该文件类型暂不支持上传。"});const result=await storageService.uploadObject(user.id,id,{name:(()=>{try{return decodeURIComponent(String(req.headers["x-file-name"]||"file"));}catch{return "file";}})(),body:Buffer.concat(chunks),contentType:type,idempotencyKey:key});await storageAdvanced.auditAction(user.id,id,"upload",String(result.key||result.objectKey||""),{bytes:total,contentType:type}).catch(()=>{});await storageAdvanced.applyInheritedAccess(user.id,id,String(result.key||result.objectKey||""));if(type.startsWith("image/"))await storageAdvanced.thumbnailTicket(user.id,id,String(result.key||result.objectKey||"")).catch(()=>{});return send(res,201,{item:result});}
      if(/^\/api\/v1\/storage\/[A-Za-z0-9_-]+\/objects$/.test(p)&&req.method==="DELETE"){const b=await bodyJson(req),user=await auth(req,b),id=p.split("/")[4],result=await storageService.deleteObjects(user.id,id,b.keys);await Promise.all((Array.isArray(b.keys)?b.keys:[]).map(async key=>{await storageAdvanced.deleteThumbnail(user.id,id,String(key)).catch(()=>{});await storageAdvanced.auditAction(user.id,id,"delete",String(key)).catch(()=>{});}));return send(res,200,result);}
      if(/^\/api\/v1\/storage\/[A-Za-z0-9_-]+\/object$/.test(p)&&req.method==="GET"){const user=await auth(req,{}),id=p.split("/")[4],key=String(u.searchParams.get("key")||""),filename=key.split("/").pop().replace(/[\r\n"\\]/g,"_");let asset,status=200,headers={"cache-control":"private, no-store","x-content-type-options":"nosniff","accept-ranges":"bytes"};if(req.headers.range){const meta=await storageAdvanced.metadata(user.id,id,key),total=Number(meta.size||0),m=String(req.headers.range).match(/^bytes=(\d*)-(\d*)$/);if(!m||(!m[1]&&!m[2])||!total)return send(res,416,{code:"STORAGE_RANGE_INVALID"});const start=m[1]?Number(m[1]):Math.max(0,total-Number(m[2]));const end=m[2]&&m[1]?Number(m[2]):total-1;if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<start||start>=total){res.writeHead(416,{"content-range":"bytes */"+total,"accept-ranges":"bytes","cache-control":"private, no-store"});return res.end();}asset=await storageService.readObjectRange(user.id,id,key,{start,end});status=206;headers["content-range"]=asset.contentRange||("bytes "+start+"-"+Math.min(end,total-1)+"/"+total);headers["content-length"]=String(asset.body.length);}else{asset=await storageService.readObject(user.id,id,key);headers["content-length"]=String(asset.contentLength||asset.body.length);}headers["content-type"]=asset.contentType||"application/octet-stream";headers["content-disposition"]=u.searchParams.get("inline")==="1"?"inline":'attachment; filename="'+filename+'"';await storageAdvanced.auditAction(user.id,id,"download",key,{bytes:asset.contentLength||asset.body?.length||0,range:Boolean(req.headers.range)}).catch(()=>{});res.writeHead(status,headers);return res.end(asset.body);}
      if(req.method==="GET"&&p==="/api/v1/storage/plans")return send(res,200,{...await storageService.plans(),features:storageService.features()});
      if(req.method==="GET"&&p==="/api/v1/storage"){const user=await auth(req,{});return send(res,200,{items:await storageService.list(user.id),currency:"USD"});}
      if(req.method==="POST"&&p==="/api/v1/storage"){const b=await bodyJson(req),user=await auth(req,b),key=String(req.headers["idempotency-key"]||b.idempotencyKey||"");const order=await storageService.create(user.id,b.planId,key);return send(res,order.replayed?200:201,{order,currency:"USD"});}
      if(/^\/api\/v1\/storage\/[A-Za-z0-9_-]+$/.test(p)&&req.method==="GET"){const user=await auth(req,{}),id=p.split("/").pop(),item=await storageService.get(user.id,id);if(!item)return send(res,404,{code:"STORAGE_NOT_FOUND"});const {userId:_,bucket:__,prefix:___,provider:____,...safeItem}=item;return send(res,200,{item:safeItem});}
      if(/^\/api\/v1\/storage\/[A-Za-z0-9_-]+\/usage$/.test(p)&&req.method==="GET"){const user=await auth(req,{}),id=p.split("/")[4],item=await storageService.usage(user.id,id);return item?send(res,200,item):send(res,404,{code:"STORAGE_NOT_FOUND"});}
      if(/^\/api\/v1\/storage\/[A-Za-z0-9_-]+\/(upload-ticket|download-ticket)$/.test(p)&&req.method==="POST"){const b=await bodyJson(req),user=await auth(req,b),key=String(req.headers["idempotency-key"]||b.idempotencyKey||"");if(!/^[A-Za-z0-9_-]{16,128}$/.test(key))return send(res,400,{code:"IDEMPOTENCY_KEY_REQUIRED"});const parts=p.split("/"),id=parts[4],action=parts[5],ticket=await storageService.issueTicket(user.id,id,{method:action==="upload-ticket"?"PUT":"GET",objectKey:b.objectKey,contentType:b.contentType,expiresIn:b.expiresIn,idempotencyKey:key});return send(res,200,{ticket});}
      if(/^\/api\/v1\/storage\/[A-Za-z0-9_-]+\/domain$/.test(p)&&req.method==="PUT"){const b=await bodyJson(req),user=await auth(req,b),key=String(req.headers["idempotency-key"]||b.idempotencyKey||""),id=p.split("/")[4],result=await storageService.bindDomain(user.id,id,b.domain,key);return send(res,200,{result});}
      if(/^\/api\/v1\/storage\/[A-Za-z0-9_-]+\/domain\/verify$/.test(p)&&req.method==="POST"){const b=await bodyJson(req),user=await auth(req,b),key=String(req.headers["idempotency-key"]||b.idempotencyKey||""),id=p.split("/")[4],result=await storageService.verifyDomain(user.id,id,key);return send(res,200,{result});}
      if(/^\/api\/v1\/storage\/[A-Za-z0-9_-]+\/cancel-domain$/.test(p)&&req.method==="POST"){const b=await bodyJson(req),user=await auth(req,b),key=String(req.headers["idempotency-key"]||b.idempotencyKey||""),id=p.split("/")[4],result=await storageService.cancelDomain(user.id,id,key);return send(res,200,{result});}
      if(/^\/api\/v1\/storage\/[A-Za-z0-9_-]+\/renew$/.test(p)&&req.method==="POST"){const b=await bodyJson(req),user=await auth(req,b),key=String(req.headers["idempotency-key"]||b.idempotencyKey||""),id=p.split("/")[4],order=await storageService.renew(user.id,id,key);return send(res,order.replayed?200:201,{order,currency:"USD"});}
      if(req.method==="GET"&&p==="/api/v1/servers/plans")return send(res,200,{...await serverService.plans(),features:serverService.features()});
      if(req.method==="GET"&&p==="/api/v1/servers"){const user=await auth(req,{});return send(res,200,{items:await serverService.list(user.id),currency:"USD"});}
      if(req.method==="POST"&&p==="/api/v1/servers"){const b=await bodyJson(req),user=await auth(req,b),key=String(req.headers["idempotency-key"]||b.idempotencyKey||""),order=await serverService.create(user.id,b.planId,key);return send(res,order.replayed?200:201,{order,currency:"USD"});}
      if(/^\/api\/v1\/servers\/[A-Za-z0-9_-]+$/.test(p)&&req.method==="GET"){const user=await auth(req,{}),id=p.split("/").pop(),item=await serverService.get(user.id,id);return item?send(res,200,{item}):send(res,404,{code:"SERVER_NOT_FOUND"});}
      if(/^\/api\/v1\/servers\/[A-Za-z0-9_-]+\/renew$/.test(p)&&req.method==="POST"){const b=await bodyJson(req),user=await auth(req,b),key=String(req.headers["idempotency-key"]||b.idempotencyKey||""),id=p.split("/")[4],order=await serverService.renew(user.id,id,key);return send(res,order.replayed?200:201,{order,currency:"USD"});}
      if(/^\/api\/v1\/servers\/[A-Za-z0-9_-]+\/actions\/(power|reinstall|console|snapshot)$/.test(p)&&req.method==="POST"){const b=await bodyJson(req),user=await auth(req,b),key=String(req.headers["idempotency-key"]||b.idempotencyKey||""),parts=p.split("/"),id=parts[4],action=parts[6],result=await serverService.performAction(user.id,id,action,b,key);return send(res,200,{result});}
      if (req.method==="GET" && p==="/api/v1/subdomains/options") {
        const pools=await read(st=>(st.subdomainPools||[]).map(({suffix,enabled})=>({suffix,enabled})).filter(x=>x.enabled));
        return send(res,200,{suffixes:pools.map(x=>x.suffix),pools});
      }
      if (req.method==="POST" && p==="/api/v1/admin/storage/cors") {
        const b=await bodyJson(req),admin=await auth(req,b);
        if(!admin.isAdmin)return send(res,403,{code:"ADMIN_REQUIRED"});
        if(typeof objectStorageProvider?.configureCors!=="function")return send(res,503,{code:"STORAGE_CORS_UNAVAILABLE"});
        try {
          const result=await objectStorageProvider.configureCors();
          return send(res,200,{configured:true,origins:Array.isArray(result?.origins)?result.origins:[]});
        } catch {
          return send(res,502,{code:"STORAGE_CORS_CONFIGURATION_FAILED",message:"对象存储跨域配置暂不可用，请检查服务端配置后重试。"});
        }
      }
      if (req.method==="GET" && p==="/api/v1/admin/subdomains/pools") {
        const user=await auth(req,{}); if(!user.isAdmin)return send(res,403,{code:"ADMIN_REQUIRED"});
        return send(res,200,{pools:await read(st=>st.subdomainPools||[])});
      }
      if (req.method==="POST" && p==="/api/v1/admin/users/permanent-claims/grant") {
        const b=await bodyJson(req),admin=await auth(req,b);if(!admin.isAdmin)return send(res,403,{code:"ADMIN_REQUIRED"});
        const userId=String(b.userId||"").trim(),amount=Math.floor(Number(b.amount||0)),reason=String(b.reason||"管理员发放永久次数").trim().slice(0,120),key=String(req.headers["idempotency-key"]||b.idempotencyKey||"");
        if(!userId||!Number.isSafeInteger(amount)||amount<1||amount>10000)return send(res,400,{code:"INVALID_PERMANENT_CLAIM_GRANT"});
        if(!/^[A-Za-z0-9_-]{16,128}$/.test(key))return send(res,400,{code:"IDEMPOTENCY_KEY_REQUIRED"});
        const result=await mutate(st=>{st.users[userId] ||= {userId};const changed=changePermanentClaimBalance(st,userId,amount,reason,"admin-grant:"+key,admin.id);return {changed,balance:permanentClaimBalance(st,userId)};});
        return send(res,200,{userId,granted:result.changed?amount:0,permanentClaimCredits:result.balance,replayed:!result.changed});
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
      if (req.method==="GET" && p==="/api/v1/account/balance") {
        const user=await auth(req,{}),probe=provider.selfTest||{};
        const data=await read(st=>{
          const u=st.users[user.id]||{};
          const rows=st.walletLedger.filter(x=>x.userId===user.id);
          const balances={};
          for(const row of rows){const order=row.orderId&&st.orders[row.orderId];const currency=String(row.currency||order&&order.currency||"USD").toUpperCase();balances[currency]=(balances[currency]||0)+Number(row.amount||0);}
          const walletBalances=Object.entries(balances).map(([currency,amount])=>({currency,amount:Number(amount.toFixed(2))}));
          const points=st.pointsLedger.filter(x=>x.userId===user.id).reduce((n,x)=>n+x.amount,0);
          const qualifications=qualificationBalance(st,user.id);
          const claims=Object.values(st.claims).filter(x=>x.userId===user.id&&x.status!=="reclaimed");
          return {internalBalance:{status:"ledger_only",source:"walletLedger",balances:walletBalances,hasEntries:rows.length>0},walletBalance:walletBalances.length===1?walletBalances[0].amount:walletBalances.length===0?0:null,walletBalances,points,claimCredits:qualifications,domainCount:claims.length+Object.values(st.managedDomains||{}).filter(x=>x.userId===user.id).length,upstreamBalance:probe.httpStatus===401?{status:"unauthenticated",message:"查询服务暂不可用，请稍后重试。"}:probe.status==="passed"?{status:"not_available",message:"查询服务暂不可用，请稍后重试。"}:{status:"unavailable",message:"查询服务暂不可用，请稍后重试。"}};
        });
        return send(res,200,{accountType:"account",membership:user.membership||{verified:false},...data});
      }
      if (req.method==="GET" && p==="/api/v1/account/overview") {
        const user=await auth(req,{});const overview=await read(st=>{const u=st.users[user.id]||{};const claims=Object.values(st.claims).filter(x=>x.userId===user.id&&x.status!=="reclaimed");return {user:{id:user.id,name:user.name||"",username:user.username||"",isAdmin:Boolean(user.isAdmin)},membership:user.membership||{verified:false},points:st.pointsLedger.filter(x=>x.userId===user.id).reduce((n,x)=>n+x.amount,0),walletBalance:st.walletLedger.filter(x=>x.userId===user.id).reduce((n,x)=>n+x.amount,0),claimCredits:qualificationBalance(st,user.id),permanentClaimCredits:permanentClaimBalance(st,user.id),domains:claims,checkins:Object.values(st.checkins).filter(x=>x.userId===user.id).slice(-30),invitees:Object.values(st.inviteBindings).filter(x=>x.inviterId===user.id),inviteCode:user.id};});return send(res,200,overview);
      }
      if (req.method==="GET" && p==="/api/v1/invites") {const user=await auth(req,{});const data=await read(st=>{const invitees=Object.values(st.inviteBindings).filter(x=>x.inviterId===user.id);const qualified=invitees.filter(x=>x.status==="qualified").length;const rewards=Object.values(st.inviteRewards).filter(x=>x.userId===user.id);return {code:user.id,total:invitees.length,qualified,rewards,nextMilestone:[5,10,15,20].find(x=>x>qualified)||null,cashbackEnabled:qualified>=5};});return send(res,200,data);}
      if (req.method==="GET" && p==="/api/v1/points/catalog") {
        const user=await auth(req,{}),snapshot=await read(st=>({products:(st.pointsProducts||DEFAULT_POINTS_PRODUCTS).filter(Boolean).slice().sort((a,b)=>Number(a.sort||0)-Number(b.sort||0)),points:st.pointsLedger.filter(x=>x.userId===user.id).reduce((n,x)=>n+Number(x.amount||0),0),claimCredits:qualificationBalance(st,user.id),redemptions:(st.pointsRedemptions||[]).filter(x=>x.userId===user.id).slice(-50).reverse(),checkins:Object.values(st.checkins||{}).filter(x=>x.userId===user.id).slice(-50).reverse(),mailUsage:mailUsage(st,user.id),mailboxes:Object.values(st.managed?.mailboxes||{}).filter(x=>x.userId===user.id&&x.status!=="deleted").map(x=>({id:x.id,address:x.address||x.email||"邮箱",status:x.status,capacityBytes:Number(x.capacityBytes||mailQuotaConfig.capacityBytes),capacityExpiresAt:x.capacityExpiresAt||null}))}));
        const mailReady=Boolean(emailProvider.getStatus().mailboxEnabled);return send(res,200,{...snapshot,products:snapshot.products.map(x=>({...x,available:x.rewardType==="mail_capacity"?mailReady:x.rewardType==="mail_slot"?true:true,unavailableReason:x.rewardType==="mail_capacity"&&!mailReady?"邮箱服务尚未开放": ""})),mailProviderReady:mailReady});
      }
      if (req.method==="GET" && p==="/api/v1/points/ledger") {const user=await auth(req,{}),q=String(u.searchParams.get("q")||"").trim().toLowerCase(),kind=String(u.searchParams.get("type")||""),status=String(u.searchParams.get("status")||""),page=Math.max(1,Number(u.searchParams.get("page")||1)),size=Math.min(50,Math.max(1,Number(u.searchParams.get("pageSize")||20)));const all=await read(st=>st.pointsLedger.filter(x=>x.userId===user.id).slice().reverse());const rows=all.filter(x=>(!kind||String(x.reason||"").includes(kind))&&(!status||String(x.status||"succeeded")===status)&&(!q||[x.reason,x.productName,x.productId,x.key].join(" ").toLowerCase().includes(q)));return send(res,200,{items:rows.slice((page-1)*size,page*size),total:rows.length,page,pageSize:size,pages:Math.max(1,Math.ceil(rows.length/size)),balance:all.reduce((n,x)=>n+Number(x.amount||0),0)});}
      if (req.method==="GET" && p==="/api/v1/points/redemptions") {const user=await auth(req,{}),q=String(u.searchParams.get("q")||"").trim().toLowerCase(),status=String(u.searchParams.get("status")||"");const items=await read(st=>(st.pointsRedemptions||[]).filter(x=>x.userId===user.id).slice().reverse().filter(x=>(!status||x.status===status)&&(!q||[x.productName,x.productId,x.rewardSummary,x.reason].join(" ").toLowerCase().includes(q))).slice(0,100));return send(res,200,{items,total:items.length});}
      if (req.method==="GET" && p==="/api/v1/points/checkins") {const user=await auth(req,{}),items=await read(st=>Object.values(st.checkins||{}).filter(x=>x.userId===user.id).slice().sort((a,b)=>String(b.createdAt||"").localeCompare(String(a.createdAt||""))).slice(0,100));return send(res,200,{items,total:items.length});}
      if (req.method==="POST" && p==="/api/v1/points/redeem") {
        const b=await bodyJson(req),user=await auth(req,b),gate=await requireMembership(user);if(gate)return send(res,403,gate);
        const key=String(req.headers["idempotency-key"]||b.idempotencyKey||"");if(!/^[A-Za-z0-9_-]{16,128}$/.test(key))return send(res,400,{code:"IDEMPOTENCY_KEY_REQUIRED"});
        const productId=String(b.productId|| (Number(b.days)===90?"domain-90":Number(b.days)===180?"domain-180":""));if(!productId)return send(res,400,{code:"INVALID_PRODUCT"});
        const scopedKey=user.id+":"+key;const product=await read(st=>(st.pointsProducts||DEFAULT_POINTS_PRODUCTS).find(x=>x.id===productId)||null);if(!product||product.enabled===false)return send(res,409,{code:"PRODUCT_UNAVAILABLE",message:"该商品暂不可兑换。"});
        if(product.rewardType==="mail_capacity"&&!emailProvider.getStatus().mailboxEnabled)return send(res,409,{code:"REWARD_NOT_READY",message:"邮箱服务尚未开放，暂不能兑换该商品。"});
        if(product.rewardType==="mail_capacity") {const mailbox=await read(st=>st.managed?.mailboxes?.[String(b.mailboxId||"")]||null);if(!mailbox||mailbox.userId!==user.id||mailbox.status!=="active")return send(res,400,{code:"MAILBOX_REQUIRED",message:"请选择本人名下已开通的邮箱。"});}
        const result=await mutate(st=>{
          st.pointsRedemptions ||= [];st.pointsProducts ||= DEFAULT_POINTS_PRODUCTS.map(x=>({...x}));st.users[user.id] ||= {userId:user.id,claimCredits:0};
          const prior=st.pointsRedemptions.find(x=>x.key===scopedKey);if(prior)return prior.productId===productId?{replayed:true,redemption:prior,balance:st.pointsLedger.filter(x=>x.userId===user.id).reduce((n,x)=>n+x.amount,0)}:{conflict:true};
          const item=st.pointsProducts.find(x=>x.id===productId);if(!item||item.enabled===false)return {unavailable:true};
          if(Number(item.stock)>=0&&Number(item.stock)<=0)return {outOfStock:true};
          if(item.rewardType==="mail_capacity"&&st.pointsRedemptions.some(x=>x.userId===user.id&&x.reward?.mailboxId===String(b.mailboxId||"")&&x.status==="pending"))return {fulfillmentPending:true};
          const previous=st.pointsRedemptions.filter(x=>x.userId===user.id&&x.productId===productId&&x.status==="succeeded").length;if(Number(item.limitPerUser||0)>0&&previous>=Number(item.limitPerUser))return {limitReached:true};
          const balance=st.pointsLedger.filter(x=>x.userId===user.id).reduce((n,x)=>n+Number(x.amount||0),0),cost=Math.max(0,Math.floor(Number(item.points)||0));if(balance<cost)return {insufficient:true,balance};
          const now=new Date().toISOString(),rid=crypto.randomUUID();let reward={},rewardSummary="";
          if(item.rewardType==="claim_qualification") {const days=Number(item.rewardValue);if(![90,180].includes(days))return {invalidReward:true};const entitlement={id:crypto.randomUUID(),userId:user.id,days,createdAt:now,source:"points_redemption",redemptionId:rid};(st.users[user.id].entitlements ||= []).push(entitlement);awardQualification(st,user.id,1,"points_redemption_"+days,scopedKey);reward={entitlementId:entitlement.id,claimCredits:qualificationBalance(st,user.id),days};rewardSummary=days+" 天域名领取资格已发放";}
          else if(item.rewardType==="mail_slot") {const slots=Math.max(1,Math.floor(Number(item.rewardValue)||1));st.users[user.id].extraMailSlots=Number(st.users[user.id].extraMailSlots||0)+slots;reward={extraMailSlots:slots,totalExtraMailSlots:st.users[user.id].extraMailSlots};rewardSummary="额外邮箱位已记入账户配额";}
          else if(item.rewardType==="mail_capacity") {const mailbox=st.managed?.mailboxes?.[String(b.mailboxId||"")];if(!mailbox||mailbox.userId!==user.id||mailbox.status!=="active")return {mailboxUnavailable:true};const addBytes=Math.max(1073741824,Number(item.rewardValue)||1073741824),base=Number(mailbox.capacityBytes||mailQuotaConfig.capacityBytes),previousCapacityExpiresAt=mailbox.capacityExpiresAt||null,until=new Date(Date.now()+Math.max(1,Number(item.termDays)||30)*86400000).toISOString();mailbox.capacityBytes=base+addBytes;mailbox.quotaChargedCapacityBytes=mailbox.capacityBytes;mailbox.capacityExpiresAt=until;mailbox.updatedAt=now;reward={mailboxId:mailbox.id,capacityBytes:mailbox.capacityBytes,previousCapacityBytes:base,previousCapacityExpiresAt,capacityExpiresAt:until};rewardSummary="邮箱容量扩展正在同步";}
          else return {invalidReward:true};
          if(Number(item.stock)>=0)item.stock=Number(item.stock)-1;
          st.pointsLedger.push({id:crypto.randomUUID(),key:scopedKey,userId:user.id,amount:-cost,reason:"points_redeem:"+productId,productId,productName:item.name,status:"succeeded",createdAt:now,redemptionId:rid});
          const redemption={id:rid,key:scopedKey,userId:user.id,productId,productName:item.name,category:item.category,pointsSpent:cost,rewardType:item.rewardType,rewardSummary,reward,status:item.rewardType==="mail_capacity"?"pending":"succeeded",createdAt:now,updatedAt:now};st.pointsRedemptions.push(redemption);
          return {redemption,balance:balance-cost,claimCredits:qualificationBalance(st,user.id),mailUsage:mailUsage(st,user.id)};
        });
        if(result.insufficient)return send(res,409,{code:"INSUFFICIENT_POINTS",message:"积分不足",balance:result.balance});if(result.conflict)return send(res,409,{code:"IDEMPOTENCY_CONFLICT",message:"请求已处理，请刷新记录。"});if(result.unavailable||result.outOfStock||result.limitReached||result.invalidReward||result.mailboxUnavailable)return send(res,409,{code:"REDEMPTION_UNAVAILABLE",message:"当前商品条件暂不满足，请刷新后重试。"});if(result.fulfillmentPending)return send(res,409,{code:"FULFILLMENT_PENDING",message:"权益正在同步，请稍后查看记录。"});
        if(!result.replayed&&product.rewardType==="mail_capacity"){
          try{await emailProvider.updateMailboxCapacity(result.redemption.reward.mailboxId,result.redemption.reward.capacityBytes);await mutate(st=>{const row=st.pointsRedemptions.find(x=>x.id===result.redemption.id);if(row){row.status="succeeded";row.reward.providerSynced=true;row.rewardSummary="邮箱容量扩展已生效";row.updatedAt=new Date().toISOString();}});result.redemption.status="succeeded";result.redemption.reward.providerSynced=true;result.redemption.rewardSummary="邮箱容量扩展已生效";}
          catch{await emailProvider.updateMailboxCapacity(result.redemption.reward.mailboxId,result.redemption.reward.previousCapacityBytes).catch(()=>{});await mutate(st=>{const row=st.pointsRedemptions.find(x=>x.id===result.redemption.id),mailbox=st.managed?.mailboxes?.[result.redemption.reward.mailboxId];if(row&&["pending","succeeded"].includes(row.status)){row.status="failed";row.reason="权益同步未完成，积分已退回";row.updatedAt=new Date().toISOString();if(mailbox){mailbox.capacityBytes=result.redemption.reward.previousCapacityBytes;mailbox.quotaChargedCapacityBytes=result.redemption.reward.previousCapacityBytes;mailbox.capacityExpiresAt=result.redemption.reward.previousCapacityExpiresAt;mailbox.updatedAt=new Date().toISOString();}const charge=st.pointsLedger.find(x=>x.redemptionId===row.id&&x.amount<0);if(charge)charge.status="rolled_back";if(charge&&!st.pointsLedger.some(x=>x.key===charge.key+":refund"))st.pointsLedger.push({id:crypto.randomUUID(),key:charge.key+":refund",userId:user.id,amount:Math.abs(charge.amount),reason:"points_redemption_refund",productId:row.productId,productName:row.productName,status:"succeeded",createdAt:new Date().toISOString(),redemptionId:row.id});const item=st.pointsProducts.find(x=>x.id===row.productId);if(item&&Number(item.stock)>=0)item.stock=Number(item.stock)+1;}});return send(res,503,{code:"REWARD_SYNC_FAILED",message:"权益暂未生效，积分已退回，请稍后重试。"});}
        }
        if(result.replayed)return send(res,200,{...result,replayed:true});return send(res,201,result);
      }
      if (req.method==="POST" && p==="/api/v1/invites/bind") {
        const b=await bodyJson(req),user=await auth(req,b),gate=await requireMembership(user);if(gate)return send(res,403,gate);const inviterId=String(b.code||"").trim();if(!/^\d{4,20}$/.test(inviterId)||inviterId===user.id)return send(res,400,{code:"INVALID_INVITE_CODE"});const ip=String(req.headers["cf-connecting-ip"]||req.headers["x-forwarded-for"]||req.socket.remoteAddress||"").split(",")[0].trim(),device=String(req.headers["x-device-id"]||"").slice(0,128);const result=await mutate(st=>{if(st.inviteBindings[user.id])return st.inviteBindings[user.id].inviterId===inviterId?{...st.inviteBindings[user.id],replayed:true}:{conflict:true};const today=localBusinessDay(),daily=Object.values(st.inviteBindings).filter(x=>x.inviterId===inviterId&&localBusinessDay(new Date(x.createdAt||0))===today).length;if(daily>=inviteDailyLimit)return {dailyLimit:true};const sameIp=Object.values(st.inviteBindings).some(x=>x.ip===ip&&ip&&x.inviteeId!==user.id),sameDevice=Boolean(device&&Object.values(st.inviteBindings).some(x=>x.device===device&&x.inviteeId!==user.id)),mutual=Object.values(st.inviteBindings).some(x=>x.inviterId===user.id&&x.inviteeId===inviterId),isBot=Boolean(st.users[user.id]?.isBot||user.isBot);const flags=[...(sameIp?["shared_ip"]:[]),...(sameDevice?["shared_device"]:[]),...(mutual?["mutual_invite"]:[]),...(isBot?["bot_account"]:[])];const item={inviteeId:user.id,inviterId,status:flags.length?"risk_review":"pending",riskFlags:flags,ip,device,createdAt:new Date().toISOString()};st.inviteBindings[user.id]=item;return item;});if(result.conflict)return send(res,409,{code:"INVITE_ALREADY_BOUND"});if(result.dailyLimit)return send(res,429,{code:"INVITE_DAILY_LIMIT",limit:inviteDailyLimit});return send(res,201,{binding:result});
      }
      if (req.method==="POST" && p==="/api/v1/bot/webhook") {
        const secret=String(webhookSecret||"");if(!secret||req.headers["x-telegram-bot-api-secret-token"]!==secret){req.resume();return send(res,401,{code:"WEBHOOK_UNAUTHORIZED"});}const update=await bodyJson(req);await handleBotUpdate(update);return send(res,200,{ok:true});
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
        if(user.browserAuth)return send(res,200,{authenticated:true,user:{id:user.id,name:user.name,username:user.username},membership:user.membership||{verified:false,groups:[]}});
        const membership=await refreshMembership(user);
        await mutate(st=>{st.users[user.id]||={userId:user.id,accountStatus:"active"};st.users[user.id].name=String(user.name||"").slice(0,80);st.users[user.id].username=String(user.username||"").slice(0,64);st.users[user.id].accountStatus="active";});
        return send(res,200,{authenticated:true,user:{id:user.id,name:user.name,username:user.username},membership});
      }
      if (req.method==="GET" && p==="/api/v1/domains") {
        const user=await auth(req,{});
        const take=Math.min(100,Math.max(1,Number(u.searchParams.get("take")||100))), skip=Math.max(0,Number(u.searchParams.get("skip")||0));
        const own=await read(st=>[...Object.values(st.managedDomains||{}).filter(x=>x.userId===user.id).map(x=>({...x,type:"formal",locked:Boolean(x.locked||x.isLocked||x.transferLocked||st.domainLocks?.[x.domain])})),...Object.values(st.claims||{}).filter(x=>x.userId===user.id&&x.status!=="reclaimed").map(x=>({...x,type:"secondary",locked:Boolean(x.locked)}))].filter(x=>x.source!=="admin_preseed"));
        const upstreamStatus=provider.selfTest&&provider.selfTest.httpStatus===401?"unauthenticated":provider.selfTest&&provider.selfTest.status==="passed"?"authenticated":"unavailable";
        const merged=new Map();for(const item of own){const key=String(item.domain||item.name||"").toLowerCase();if(key)merged.set(key,{...item,domain:key});}
        return send(res,200,{domains:[...merged.values()],total:merged.size,serviceStatus:upstreamStatus==="authenticated"?"available":"temporarily_unavailable"});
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
      if (req.method==="GET" && /^\/api\/v1\/domains\/[^/]+\/availability$/.test(p)) {
        const user=await auth(req,{}), domain=decodeURIComponent(p.split("/")[4]).trim().toLowerCase();
        if (!DOMAIN_RE.test(domain)) return send(res,400,{code:"INVALID_DOMAIN"});
        const internal=await read(st=>st.claims?.[domain]||st.managedDomains?.[domain]||null);
        if(internal)return send(res,200,{domain,available:false,result:"unavailable",type:"secondary_domain",status:internal.status});
        const result=await provider.checkSingleAvailability(domain);
        const item=result.data;
        return send(res,200,{domain,available:item.result==="available",result:item.result,pricing:item.pricing||item.premiumPricing||null,currency:item.currency||"USD"});
      }
      if (req.method==="GET" && p==="/api/v1/domain-purchase/drafts") {
        const user=await auth(req,{});
        const result=await read(st=>({
          drafts:Object.values(st.domainPurchaseDrafts||{}).filter(x=>x.userId===user.id).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))),
          intents:Object.values(st.domainPurchaseIntents||{}).filter(x=>x.userId===user.id).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)))
        }));
        return send(res,200,result);
      }
      if (req.method==="POST" && p==="/api/v1/domain-purchase/drafts") {
        const b=await bodyJson(req),user=await auth(req,b),key=String(req.headers["idempotency-key"]||b.idempotencyKey||"");
        if(!/^[A-Za-z0-9_-]{16,128}$/.test(key))return send(res,400,{code:"IDEMPOTENCY_KEY_REQUIRED"});
        const domain=String(b.domain||"").trim().toLowerCase().replace(/\.$/,""),years=Number(b.years);
        if(!DOMAIN_RE.test(domain)||![1,2,3,5,10].includes(years))return send(res,400,{code:"INVALID_DOMAIN_DRAFT"});
        const quoteId=String(b.quoteId||"");
        const draft=await mutate(st=>{
          st.domainPurchaseDrafts ||= {};st.domainPurchaseDraftKeys ||= {};st.quotes ||= {};
          const prior=st.domainPurchaseDraftKeys[key];
          if(prior){const existing=st.domainPurchaseDrafts[prior];return existing&&existing.userId===user.id?{...existing,replayed:true}:{conflict:true};}
          let quote=null;
          if(quoteId){quote=st.quotes[quoteId];if(!quote||quote.userId!==user.id||quote.domain!==domain||quote.years!==years||Date.now()>quote.expiresAt)throw Object.assign(new Error("QUOTE_INVALID"),{status:409});}
          const duplicate=Object.values(st.domainPurchaseDrafts).find(x=>x.userId===user.id&&x.domain===domain&&x.years===years&&x.status!=="removed");
          if(duplicate){st.domainPurchaseDraftKeys[key]=duplicate.id;return {...duplicate,duplicate:true};}
          const item={id:crypto.randomUUID(),userId:user.id,domain,displayDomain:String(b.displayDomain||domain).trim().slice(0,253),years,quoteId:quote?quote.id:null,price:quote?quote.amount:null,currency:quote?quote.currency:null,status:quote?"quoted":"pending_check",createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};
          st.domainPurchaseDrafts[item.id]=item;st.domainPurchaseDraftKeys[key]=item.id;return item;
        });
        if(draft.conflict)return send(res,409,{code:"IDEMPOTENCY_CONFLICT"});
        return send(res,draft.replayed||draft.duplicate?200:201,{draft});
      }
      if (req.method==="DELETE" && /^\/api\/v1\/domain-purchase\/drafts\/[A-Za-z0-9-]+$/.test(p)) {
        const user=await auth(req,{}),id=p.split("/").pop();
        const removed=await mutate(st=>{const item=st.domainPurchaseDrafts?.[id];if(!item||item.userId!==user.id)return false;delete st.domainPurchaseDrafts[id];return true;});
        return removed?send(res,200,{removed:true}):send(res,404,{code:"DRAFT_NOT_FOUND"});
      }
      if (req.method==="POST" && p==="/api/v1/domain-purchase/intents") {
        const b=await bodyJson(req),user=await auth(req,b),key=String(req.headers["idempotency-key"]||b.idempotencyKey||"");
        if(!/^[A-Za-z0-9_-]{16,128}$/.test(key))return send(res,400,{code:"IDEMPOTENCY_KEY_REQUIRED"});
        if(String(env.ENABLE_REAL_PURCHASE||"false")==="true")return send(res,423,{code:"INTENT_FLOW_NOT_AVAILABLE"});
        const domain=String(b.domain||"").trim().toLowerCase(),years=Number(b.years),draftId=String(b.draftId||""),quoteId=String(b.quoteId||"");
        const result=await mutate(st=>{
          st.domainPurchaseDrafts ||= {};st.domainPurchaseIntents ||= {};st.domainPurchaseIntentKeys ||= {};st.quotes ||= {};
          const prior=st.domainPurchaseIntentKeys[key];
          if(prior){const existing=st.domainPurchaseIntents[prior];return existing&&existing.userId===user.id?{...existing,replayed:true}:{conflict:true};}
          const draft=st.domainPurchaseDrafts[draftId],quote=st.quotes[quoteId];
          if(!draft||draft.userId!==user.id||draft.domain!==domain||draft.years!==years||draft.quoteId!==quoteId||!quote||quote.userId!==user.id||quote.domain!==domain||quote.years!==years||Date.now()>quote.expiresAt)throw Object.assign(new Error("QUOTE_INVALID"),{status:409});
          const existing=Object.values(st.domainPurchaseIntents).find(x=>x.userId===user.id&&x.draftId===draftId&&x.status==="pending_review");
          if(existing){st.domainPurchaseIntentKeys[key]=existing.id;return {...existing,duplicate:true};}
          const intent={id:crypto.randomUUID(),userId:user.id,draftId,domain,years,quoteId,amount:quote.amount,currency:quote.currency,status:"pending_review",paymentStatus:"not_charged",registrationStatus:"not_submitted",createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};
          st.domainPurchaseIntents[intent.id]=intent;st.domainPurchaseIntentKeys[key]=intent.id;draft.status="pending_review";draft.updatedAt=intent.createdAt;return intent;
        });
        if(result.conflict)return send(res,409,{code:"IDEMPOTENCY_CONFLICT"});
        return send(res,result.replayed||result.duplicate?200:202,{intent:result});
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
        const b=await bodyJson(req), user=await auth(req,b), gate=await requireMembership(user);if(gate)return send(res,403,gate);const domain=String(b.domain||"").trim().toLowerCase();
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
        const b=await bodyJson(req), user=await auth(req,b), gate=await requireMembership(user);if(gate)return send(res,403,gate);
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
        const b=await bodyJson(req), user=await auth(req,b), gate=await requireMembership(user);if(gate)return send(res,403,gate);const id=p.split("/")[4];
        const order=await read(s=>s.orders[id]);
        if (!order || order.userId!==user.id) return send(res,404,{code:"ORDER_NOT_FOUND"});
        if (order.status!=="quoted") return send(res,409,{code:"ORDER_STATE_CONFLICT",order});
        if (order.expiresAt && Date.now()>order.expiresAt) {
          await mutate(s=>{s.orders[id].status="expired";delete s.domainLocks[order.domain];});
          return send(res,410,{code:"QUOTE_EXPIRED"});
        }
        if (provider.mode==="REAL") {
          if (String(env.ENABLE_REAL_PURCHASE||"false")!=="true") return send(res,423,{code:"REAL_PURCHASE_DISABLED"});
          const reserved=await mutate(s=>{const current=s.orders[id];if(!current||current.status!=="quoted")return false;current.status="processing";current.paymentStatus="upstream_pending";current.updatedAt=new Date().toISOString();return true;});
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
        const b=await bodyJson(req), user=await auth(req,b), gate=await requireMembership(user);if(gate)return send(res,403,gate);const id=p.split("/")[4], order=await read(s=>s.orders[id]);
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
              await mutate(s=>{const o=s.orders[id];o.status="succeeded";o.registrationStatus="registered";if(provider.mode==="REAL")o.paymentStatus="settled";o.completedAt=new Date().toISOString();s.managedDomains[o.domain]={domain:o.domain,userId:o.userId,status:"active",source:"purchase",createdAt:o.completedAt,expiresAt:null};delete s.domainLocks[o.domain];});
              await queueNotice(user.id,"域名购买成功："+order.domain);
              await sendPurchaseEmail(id,order.userId);
              await creditInviteCashback(id);
            } else if (["failed","rejected","cancelled"].includes(status)) {
              let refund={status:"upstream_failed"};
              if(provider.mode!=="REAL"){refund={status:"refund_pending"};try{refund=await paymentProvider.refund(order,"UPSTREAM_OPERATION_FAILED");}catch{}}
              await mutate(s=>{const o=s.orders[id];o.status="failed";o.registrationStatus="failed";o.failureReason="UPSTREAM_OPERATION_FAILED";o.paymentStatus=provider.mode==="REAL"?"upstream_failed":refund.status;delete s.domainLocks[o.domain];});
              await queueNotice(user.id,"域名购买失败："+order.domain+"，订单已回滚。");
            }
          } catch {}
        } else if (order.registrationStatus==="dry_run") {
          await mutate(s=>{const o=s.orders[id];o.status="succeeded";o.registrationStatus="mock_registered";o.completedAt=new Date().toISOString();s.managedDomains[o.domain]={domain:o.domain,userId:o.userId,status:"active",source:"purchase",createdAt:o.completedAt,expiresAt:null};delete s.domainLocks[o.domain];});
          await queueNotice(user.id,"订单状态已更新："+order.domain+"，请查看订单详情。");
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
        const user=await auth(req,{});
        const items=await read(s=>{
          const own=(rows)=>Object.values(rows||{}).filter(x=>x&&x.userId===user.id);
          const statusSummary=(status)=>({quoted:"订单已提交，等待处理。",pending:"订单已提交，等待处理。",payment_confirmed:"订单已提交，等待处理。",processing:"服务正在处理中。",charging:"服务正在处理中。",pending_verification:"正在等待验证。",pending_dns:"正在等待配置确认。",pending_payment:"等待付款确认。",pending_provision:"已付款，等待服务开通。",risk_review:"风控审核中，暂不执行开通。",expiring:"即将到期，请及时续费。",expired_frozen:"已到期冻结，等待续费或处理。",reclaimed:"资源已回收。",succeeded:"服务已完成。",active:"服务已完成。",deployed:"站点已发布。",cancelled:"订单已取消。",expired:"订单已过期，未完成处理。",failed:"服务未完成，请检查填写信息后重试。",rolled_back:"订单已回滚。",refunded:"订单已退款或回滚。",disabled:"服务已停用。" }[String(status||"").toLowerCase()]||"处理状态以本平台最新记录为准。");
          const domainOrders=own(s.orders).map(x=>({id:String(x.id||""),kind:x.kind||"domain",domain:String(x.domain||""),resource:String(x.resource||""),email:String(x.email||""),prefix:String(x.prefix||""),years:Number(x.years||0),amount:x.amount,currency:x.currency,status:String(x.status||"pending"),createdAt:x.createdAt||null,updatedAt:x.updatedAt||null,pointsSpent:x.pointsSpent,capacityExpiresAt:x.capacityExpiresAt||null,validatedAt:x.validatedAt||x.validationAt||x.queuedAt||null,processingAt:x.processingAt||null,summary:statusSummary(x.status)}));
          const serviceRows=[
            ...own(s.managed?.certificates).map(x=>({...x,kind:"ssl",resource:x.domain||x.resource||x.name})),
            ...own(s.managed?.instances).map(x=>({...x,kind:"site",resource:x.domain||x.resource||x.name})),
            ...own(s.managed?.monitors).map(x=>({...x,kind:"monitoring",resource:x.domain||x.resource||x.name})),
            ...own(s.emailSendRecords||s.mailSendRecords).map(x=>({...x,kind:"sending",resource:x.domain||x.recipient||x.resource}))
          ].map(x=>({id:String(x.id||""),kind:x.kind,domain:String(x.domain||""),resource:String(x.resource||""),email:String(x.email||x.recipient||""),status:String(x.status||"pending"),amount:x.amount,currency:x.currency,pointsSpent:x.pointsSpent,capacityExpiresAt:x.capacityExpiresAt||null,createdAt:x.createdAt||null,updatedAt:x.updatedAt||null,summary:statusSummary(x.status)}));
          const quotaRows=Object.values(s.mailQuotaReservations||{}).filter(x=>x&&String(x.userId)===user.id&&x.status==="committed").map(x=>({id:x.id||x.key||"quota-record",kind:"email_quota",status:"succeeded",resource:x.resource||"邮箱配额",pointsSpent:Number(x.pointsSpent||x.points||x.totalPoints||0),capacityExpiresAt:x.capacityExpiresAt||null,summary:x.kind==="alias"?"额外邮箱位兑换已记账。":x.kind==="capacity_upgrade"?"容量扩展已记账。":"邮箱配额变动已记账。",createdAt:x.createdAt||x.updatedAt||null,updatedAt:x.updatedAt||x.createdAt||null}));
          const pointsRows=(s.pointsRedemptions||[]).filter(x=>x&&x.userId===user.id).map(x=>({id:x.id,kind:"points",status:x.status||"pending",pointsSpent:Number(x.pointsSpent||0),resource:x.productName||"积分商品",summary:x.status==="failed"?"兑换未完成，积分已退回。":String(x.rewardSummary||"积分兑换已记录。"),createdAt:x.createdAt,updatedAt:x.updatedAt||x.createdAt,capacityExpiresAt:x.reward?.capacityExpiresAt||null}));
          return [...domainOrders,...serviceRows,...quotaRows,...pointsRows].sort((a,b)=>String(b.createdAt||"").localeCompare(String(a.createdAt||"")));
        });
        const resourceOrders=[...(await storageService.listOrders(user.id)).map(x=>({...x,kind:"storage",resource:x.resource||x.storageId||x.planSnapshot?.name||"对象存储",amount:x.amountUsd,currency:"USD",amountUsd:x.amountUsd,summary:statusSummary(x.status)})),...(await serverService.listOrders(user.id)).map(x=>({...x,kind:"server",resource:x.resource||x.instanceId||x.planSnapshot?.name||"云服务器",amount:x.amountUsd,currency:"USD",amountUsd:x.amountUsd,summary:statusSummary(x.status)}))];
        const merged=[...items,...resourceOrders].sort((a,b)=>String(b.createdAt||"").localeCompare(String(a.createdAt||"")));
        return send(res,200,{orders:merged,total:merged.length});
      }
      if(req.method==="POST"&&p==="/api/v1/ssl/staging-test"){
        const b=await bodyJson(req),user=await auth(req,b),domain=String(b.domain||"").trim().toLowerCase();
        if(!DOMAIN_RE.test(domain)||!await ownsDomain(user.id,domain))return send(res,404,{code:"SSL_DOMAIN_NOT_OWNED",message:"仅可为本人名下的有效域名执行隔离验证。"});
        if(!sslStagingProvider.enabled)return send(res,503,{code:"SSL_STAGING_UNAVAILABLE",message:"隔离验证所需的域名验证权限尚未配置。"});
        try{const result=await sslStagingProvider.issue(domain),record={domain,status:result.status,staging:true,challengeType:result.challengeType,issuedAt:new Date().toISOString(),expiresAt:result.validTo,fingerprint:result.fingerprint256,issuer:result.issuer,cleanup:"temporary DNS validation record removed"};const file=env.QTDNS_ACME_STAGING_RESULT_FILE||"/var/lib/qtdns/qtdns-acme-staging-test.json";await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,JSON.stringify(record),{mode:0o600});return send(res,200,{result:record});}catch(e){const code=String(e.message||"ACME_REQUEST_FAILED");const map={ACME_DNS_PROPAGATION_TIMEOUT:"验证记录未能及时传播，临时记录已尝试清理。",ACME_VALIDATION_FAILED:"验证机构未能确认域名所有权，临时记录已尝试清理。",ACME_VALIDATION_TIMEOUT:"验证超时，临时记录已尝试清理。",DNS_PROVIDER_REQUEST_FAILED:"域名验证服务暂时无法写入或清理验证记录。",ACME_DIRECTORY_UNAVAILABLE:"隔离签发服务暂时不可用。",DNS_ZONE_NOT_FOUND:"未找到对应域名解析区域。",DNS_RECORD_CLEANUP_FAILED:"验证已结束，但临时验证记录清理未获确认，请立即检查域名解析。"};return send(res,503,{code,message:map[code]||"隔离证书验证未完成，请检查配置后重试。"});}
      }
      if(req.method==="POST"&&p==="/api/v1/ssl/certificates"){
        const b=await bodyJson(req),user=await auth(req,b),domain=String(b.domain||"").trim().toLowerCase();
        if(String(env.ENABLE_REAL_SSL_ISSUANCE||"false")!=="true"||!sslProvider.ready)return send(res,423,{code:"SSL_ISSUANCE_DISABLED",message:"生产证书签发当前保持关闭。"});
        if(!DOMAIN_RE.test(domain)||!await ownsDomain(user.id,domain))return send(res,404,{code:"SSL_DOMAIN_NOT_OWNED",message:"仅可为本人名下的有效域名申请证书。"});
        const cert=await sslProvider.issueCertificate(domain),now=new Date().toISOString(),id=crypto.randomUUID();
        const record={id,userId:String(user.id),domain,status:"issued",certificateType:"DV",validationMethod:"DNS-01",issuedAt:now,expiresAt:cert.expiresAt,fingerprint:cert.fingerprint,certificatePath:cert.certificatePath,autoRenew:true,timeline:[{status:"issued",label:"证书已签发",at:now}]};
        await mutate(st=>{st.managed.certificates[id]=record;});
        return send(res,201,{certificate:{id,domain,status:record.status,issuedAt:now,expiresAt:cert.expiresAt,fingerprint:cert.fingerprint,autoRenew:true}});
      }
      if(req.method==="POST"&&/^\/api\/v1\/ssl\/certificates\/[a-f0-9-]+\/revoke$/.test(p)){
        const user=await auth(req,{}),id=p.split("/")[5],record=await read(st=>st.managed?.certificates?.[id]);
        if(!record||record.userId!==String(user.id))return send(res,404,{code:"SSL_CERTIFICATE_NOT_FOUND",message:"未找到该证书记录。"});
        if(String(env.ENABLE_REAL_SSL_ISSUANCE||"false")!=="true")return send(res,423,{code:"SSL_ISSUANCE_DISABLED",message:"生产证书操作当前保持关闭。"});
        await sslProvider.revokeCertificate(record.domain);await mutate(st=>{const x=st.managed.certificates[id];x.status="revoked";x.updatedAt=new Date().toISOString();x.timeline=[...(x.timeline||[]),{status:"revoked",label:"证书已吊销",at:x.updatedAt}].slice(-20);});return send(res,200,{revoked:true});
      }
      if(req.method==="GET"&&p==="/api/v1/ai/usage"){ const user=await auth(req,{});return send(res,200,{enabled:aiService.enabled,usage:await aiService.usage(user.id)});}
      if(req.method==="POST"&&p==="/api/v1/ai/chat"){const b=await bodyJson(req,65536),user=await auth(req,b),idempotencyKey=String(req.headers["idempotency-key"]||b.idempotencyKey||"");try{return send(res,200,await aiService.chat(user.id,{...b,idempotencyKey}));}catch(e){const code=e.message||"AI_SERVICE_UNAVAILABLE",map={AI_NOT_CONFIGURED:[503,"能力未就绪：智能服务暂未配置。"],AI_INVALID_MESSAGES:[400,"请求内容格式不正确。"],AI_IDEMPOTENCY_KEY_REQUIRED:[400,"缺少有效的请求幂等键。"],AI_IDEMPOTENCY_CONFLICT:[409,"相同请求幂等键不能用于不同内容。"],AI_REQUEST_PENDING:[409,"请求正在处理中，请勿重复提交。"],AI_QUOTA_EXCEEDED:[429,"当前 USD 算力额度不足。"],AI_RATE_LIMITED:[429,"每个账号每小时最多调用 5 次，请稍后再试。"],AI_TIMEOUT:[503,"能力未就绪：当前服务暂不可用。"],AI_SERVICE_UNAVAILABLE:[503,"能力未就绪：当前 AI Provider 池暂不可用。"],AI_USAGE_INVALID:[503,"本次用量暂未确认，未计入账本。"]};const v=map[code]||map.AI_SERVICE_UNAVAILABLE;return send(res,v[0],{code,message:v[1]});}}
      if(req.method==="GET"&&p==="/api/v1/monitoring/metrics"){const user=await auth(req,{}),latest=await hostMetrics.latest(),history=await hostMetrics.history(u.searchParams.get("limit")||120);return send(res,200,{latest,history,source:"host-os",sampledAt:latest.timestamp});}
      if(req.method==="GET"&&p==="/api/v1/monitoring/rules"){const user=await auth(req,{});return send(res,200,await monitoringControls.list(user.id));}
      if(req.method==="POST"&&p==="/api/v1/monitoring/rules"){const b=await bodyJson(req),user=await auth(req,b);return send(res,201,{item:await monitoringControls.create(user.id,b)});}
      if(/^\/api\/v1\/monitoring\/rules\/[0-9a-f-]{36}$/.test(p)&&req.method==="PATCH"){const b=await bodyJson(req),user=await auth(req,b),id=p.split("/").pop(),item=await monitoringControls.update(user.id,id,b);return item?send(res,200,{item}):send(res,404,{code:"MONITOR_RULE_NOT_FOUND"});}
      if(/^\/api\/v1\/monitoring\/rules\/[0-9a-f-]{36}$/.test(p)&&req.method==="DELETE"){const user=await auth(req,{}),id=p.split("/").pop(),deleted=await monitoringControls.remove(user.id,id);return deleted?send(res,200,{deleted:true}):send(res,404,{code:"MONITOR_RULE_NOT_FOUND"});}
      if(req.method==="POST"&&p==="/api/v1/monitoring/silence"){const b=await bodyJson(req),user=await auth(req,b);return send(res,200,{item:await monitoringControls.silence(user.id,b)});}
      if(/^\/api\/v1\/monitoring\/silence\/[0-9a-f-]{36}$/.test(p)&&req.method==="DELETE"){const user=await auth(req,{}),id=p.split("/").pop(),deleted=await monitoringControls.unsilence(user.id,id);return deleted?send(res,200,{deleted:true}):send(res,404,{code:"MONITOR_SILENCE_NOT_FOUND"});}
      if(req.method==="GET"&&p==="/api/v1/monitoring"){const user=await auth(req,{});const [domains,storage,servers]=await Promise.all([read(st=>[...Object.values(st.claims||{}),...Object.values(st.managedDomains||{})].filter(x=>x.userId===user.id&&x.status!=="reclaimed"&&x.source!=="admin_preseed").map(x=>({domain:String(x.domain||"").toLowerCase(),status:x.status||"active",expiresAt:x.expiresAt||x.expiryDate||null})).filter(x=>x.domain)),storageService.list(user.id).catch(()=>[]),serverService.listOwned(user.id).catch(()=>[])]);await monitorManager.syncResources(user.id,{domains,storage,servers});return send(res,200,await monitorManager.list(user.id));}
      if(req.method==="POST"&&p==="/api/v1/monitoring"){const b=await bodyJson(req),user=await auth(req,b);let host="";try{host=new URL(String(b.url||"")).hostname.toLowerCase();}catch{}if(host!=="dns.lynli.me"&&!await ownsDomain(user.id,host))return send(res,403,{code:"MONITOR_DOMAIN_NOT_OWNED",message:"仅可监控本人名下域名或本平台服务地址。"});const item=await monitorManager.create(user.id,b);return send(res,201,{item});}
      if(req.method==="PATCH"&&/^\/api\/v1\/monitoring\/[a-f0-9]{18}$/.test(p)){const b=await bodyJson(req),user=await auth(req,b),id=p.split("/").pop();let host="";try{host=new URL(String(b.url||"")).hostname.toLowerCase();}catch{}if(host&&host!=="dns.lynli.me"&&!await ownsDomain(user.id,host))return send(res,403,{code:"MONITOR_DOMAIN_NOT_OWNED",message:"仅可监控本人名下域名或本平台服务地址。"});return send(res,200,{item:await monitorManager.update(user.id,id,b)});}
      if(req.method==="POST"&&/^\/api\/v1\/monitoring\/[a-f0-9]{18}\/check$/.test(p)){const user=await auth(req,{}),id=p.split("/")[4],sample=await monitorManager.check(user.id,id);return send(res,200,{sample});}
      if(req.method==="GET"&&/^\/api\/v1\/monitoring\/[a-f0-9]{18}\/report$/.test(p)){const user=await auth(req,{}),id=p.split("/")[4],report=await monitorManager.report(user.id,id);return report?send(res,200,report):send(res,404,{code:"MONITOR_NOT_FOUND",message:"未找到监控记录。"});}
      if(req.method==="POST"&&/^\/api\/v1\/monitoring\/alerts\/[0-9a-f-]{36}\/ack$/.test(p)){const user=await auth(req,{}),id=p.split("/")[5],alert=await monitorManager.acknowledge(user.id,id);return alert?send(res,200,{alert}):send(res,404,{code:"MONITOR_ALERT_NOT_FOUND",message:"未找到告警事件。"});}
      if(req.method==="POST"&&/^\/api\/v1\/monitoring\/alerts\/[0-9a-f-]{36}\/retry$/.test(p)){const user=await auth(req,{}),id=p.split("/")[5],alert=await monitorManager.retryAlert(user.id,id);return alert?send(res,200,{alert}):send(res,404,{code:"MONITOR_ALERT_NOT_FOUND",message:"未找到告警事件。"});}
      if(req.method==="DELETE"&&/^\/api\/v1\/monitoring\/[a-f0-9]{18}$/.test(p)){const user=await auth(req,{}),id=p.split("/").pop(),ok=await monitorManager.remove(user.id,id);return ok?send(res,200,{deleted:true}):send(res,404,{code:"MONITOR_NOT_FOUND",message:"未找到监控记录。"});}
      if(req.method==="GET"&&p==="/api/v1/sites/capabilities"){const user=await auth(req,{});return send(res,200,{upload:{enabled:true,maxArchiveBytes:siteManager.quotaBytes,maxSingleFileBytes:siteManager.maxFileBytes,maxExpandedBytes:siteManager.quotaBytes,maxFiles:1000,allowed:[".html",".htm",".zip"]},ai:await siteAiService.capabilities(user.id)});}
      if(req.method==="GET"&&/^\/api\/v1\/sites\/[a-f0-9]{18}\/visit$/.test(p)){const id=p.split("/")[4],visitor=[req.headers["cf-connecting-ip"]||String(req.headers["x-forwarded-for"]||"").split(",")[0]||req.socket?.remoteAddress||"",String(req.headers["user-agent"]||"").slice(0,512)].join("|");const stats=await siteManager.recordVisit(id,visitor);if(!stats)return send(res,404,{code:"SITE_NOT_FOUND",message:"未找到可访问的生产站点。"});res.writeHead(200,{"content-type":"image/gif","cache-control":"no-store","x-content-type-options":"nosniff"});return res.end(Buffer.from("47494638396101000100800000000000ffffff21f90401000000002c00000000010001000002024401003b","hex"));}
      if(req.method==="POST"&&p==="/api/v1/sites/upload"){
        const b=await bodyJson(req,70*1024*1024),user=await auth(req,b);
        let result;if(typeof b.html==="string")result=await siteManager.createFromHtml(user.id,{...b,source:"upload"},user.username||user.name||"站点作者");
        else if(typeof b.archiveBase64==="string")result=await siteManager.createFromZip(user.id,{...b,source:"upload"},user.username||user.name||"站点作者");
        else return send(res,400,{code:"SITE_CONTENT_REQUIRED",message:"请选择 HTML 文件或 ZIP 静态站点包。"});
        return send(res,201,result);
      }
      if(req.method==="POST"&&p==="/api/v1/sites/ai/generate"){
        const b=await bodyJson(req,65536),user=await auth(req,b),idempotencyKey=String(req.headers["idempotency-key"]||b.idempotencyKey||"");
        try{return send(res,200,await siteAiService.generate(user.id,{prompt:b.prompt,draftId:b.draftId||null,idempotencyKey}));}
        catch(e){const code=String(e.message||"SITE_AI_FAILED"),map={AI_NOT_CONFIGURED:[503,"能力未就绪：AI Provider 池尚未配置。"],AI_QUOTA_EXCEEDED:[429,"当前 USD AI 额度不足。"],AI_RATE_LIMITED:[429,"每个账号每小时最多调用 5 次，请稍后再试。"],AI_TIMEOUT:[503,"能力未就绪：当前服务暂不可用。"],AI_SERVICE_UNAVAILABLE:[503,"能力未就绪：当前 AI Provider 池暂不可用。"],AI_IDEMPOTENCY_KEY_REQUIRED:[400,"缺少有效的请求幂等键。"],AI_IDEMPOTENCY_CONFLICT:[409,"相同请求幂等键不能用于不同内容。"],AI_REQUEST_PENDING:[409,"请求正在处理中，请勿重复提交。"],SITE_AI_RATE_LIMITED:[429,"每个账号每小时最多生成 5 次，请稍后再试。"],SITE_DRAFT_BUSY:[409,"该草稿正在修改，请稍后再试。"],SITE_AI_REQUEST_PENDING:[409,"该请求正在处理中，请勿重复提交。"],SITE_IDEMPOTENCY_KEY_REQUIRED:[400,"缺少有效的请求幂等键。"],SITE_DRAFT_NOT_FOUND:[404,"未找到该 AI 草稿。"],SITE_AI_PROMPT_INVALID:[400,"请输入不超过 3000 字的生成需求。"],SITE_AI_OUTPUT_TOO_LARGE:[422,"生成内容超过安全限制，请缩短需求后重试。"],SITE_AI_OUTPUT_INVALID:[422,"生成结果不是完整 HTML，请调整需求后重试。"],SITE_AI_OUTPUT_UNSAFE:[422,"生成结果包含不允许的内容，未保存草稿。"]};const v=map[code]||[503,"AI 生成未完成，请稍后重试。"];return send(res,v[0],{code,message:v[1]});}
      }
      if(req.method==="POST"&&p==="/api/v1/sites/ai/deploy"){
        const b=await bodyJson(req,300000),user=await auth(req,b),idempotencyKey=String(req.headers["idempotency-key"]||b.idempotencyKey||"");
        if(b.config?.domain&&!await ownsDomain(user.id,String(b.config.domain).toLowerCase()))return send(res,403,{code:"SITE_DOMAIN_NOT_OWNED",message:"请选择本人名下已验证的域名。"});
        try{const result=await siteAiService.deploy(user.id,{draftId:b.draftId,name:b.name,config:b.config||{},idempotencyKey});return send(res,result.replayed?200:201,result);}
        catch(e){const code=String(e.message||"SITE_AI_DEPLOY_FAILED"),map={SITE_IDEMPOTENCY_KEY_REQUIRED:[400,"缺少有效的请求幂等键。"],SITE_DRAFT_NOT_FOUND:[404,"未找到该 AI 草稿。"],SITE_DRAFT_NOT_READY:[409,"AI 草稿尚未就绪。"],SITE_DEPLOY_RESULT_UNAVAILABLE:[503,"部署结果暂不可读取。"],SITE_NOT_FOUND:[404,"未找到该站点。"],SITE_QUOTA_EXCEEDED:[413,"站点空间不足，未完成部署。"]};const v=map[code]||[503,"AI 站点部署未完成，请稍后重试。"];return send(res,v[0],{code,message:v[1]});}
      }
      if(req.method==="GET"&&/^\/api\/v1\/sites\/[a-f0-9]{18}\/deployments$/.test(p)){const user=await auth(req,{}),id=p.split("/")[4],site=await siteManager.get(user.id,id);return site?send(res,200,{deployments:site.deployments||[]}):send(res,404,{code:"SITE_NOT_FOUND",message:"未找到该站点。"});}
      if(req.method==="GET"&&p==="/api/v1/sites"){const user=await auth(req,{});return send(res,200,await siteManager.list(user.id));}
      if(req.method==="POST"&&p==="/api/v1/sites"){
        const b=await bodyJson(req,70*1024*1024),user=await auth(req,b);let result;
        if(typeof b.html==="string")result=await siteManager.createFromHtml(user.id,b,user.username||user.name||"站点作者");
        else if(typeof b.archiveBase64==="string")result=await siteManager.createFromZip(user.id,b,user.username||user.name||"站点作者");
        else return send(res,400,{code:"SITE_CONTENT_REQUIRED",message:"请上传静态文件或首页内容。"});
        return send(res,201,result);
      }
      if(req.method==="POST"&&p==="/api/v1/sites/import"){
        const b=await bodyJson(req,65536),user=await auth(req,b),result=await siteManager.importRepository(user.id,b,user.username||user.name||"站点作者");return send(res,201,result);
      }
      if(req.method==="GET"&&/^\/api\/v1\/sites\/[a-f0-9]{18}\/content$/.test(p)){const user=await auth(req,{}),id=p.split("/")[4];try{return send(res,200,{html:await siteManager.readHtml(user.id,id)});}catch(e){if(e.message==="SITE_NOT_FOUND")return send(res,404,{code:e.message,message:"未找到该站点。"});throw e;}}
      if(req.method==="PUT"&&/^\/api\/v1\/sites\/[a-f0-9]{18}\/content$/.test(p)){const b=await bodyJson(req,72*1024*1024),user=await auth(req,b),id=p.split("/")[4];try{const result=await siteManager.updateHtml(user.id,id,String(b.html||""),user.username||user.name||"站点作者");return send(res,200,result);}catch(e){if(e.message==="SITE_NOT_FOUND")return send(res,404,{code:e.message,message:"未找到该站点。"});throw e;}}
      if(req.method==="GET"&&/^\/api\/v1\/sites\/[a-f0-9]{18}$/.test(p)){const user=await auth(req,{}),id=p.split("/").pop(),site=await siteManager.get(user.id,id);if(!site)return send(res,404,{code:"SITE_NOT_FOUND",message:"未找到该站点。"});return send(res,200,{site});}
      if(req.method==="POST"&&/^\/api\/v1\/sites\/[a-f0-9]{18}\/(deploy|rollback)$/.test(p)){const user=await auth(req,{}),id=p.split("/")[4],action=p.split("/")[5],b=await bodyJson(req,65536);try{const result=action==="rollback"?await siteManager.rollback(user.id,id,b.deploymentId):await siteManager.redeploy(user.id,id);return send(res,200,{site:result});}catch(e){if(e.message==="SITE_NOT_FOUND")return send(res,404,{code:e.message,message:"未找到该站点。"});if(e.message==="ROLLBACK_UNAVAILABLE")return send(res,409,{code:e.message,message:"暂无可回滚的历史版本。"});throw e;}}
      if(req.method==="POST"&&/^\/api\/v1\/sites\/[a-f0-9]{18}\/domain\/verify$/.test(p)){const user=await auth(req,{}),id=p.split("/")[4],site=await siteManager.get(user.id,id);if(!site)return send(res,404,{code:"SITE_NOT_FOUND",message:"未找到该站点。"});const domain=String(site.domainBinding?.domain||site.config?.domain||"").toLowerCase();if(!domain)return send(res,400,{code:"SITE_DOMAIN_REQUIRED",message:"请先添加本人名下的域名。"});if(!await ownsDomain(user.id,domain))return send(res,403,{code:"SITE_DOMAIN_NOT_OWNED",message:"仅可绑定本人名下已验证的域名。"});let addresses=[],aliases=[],dnsVerified=false,httpVerified=false,httpStatus=0,servedHash="",expectedHash="",reason="";try{addresses=await dnsPromises.resolve4(domain);dnsVerified=addresses.includes("209.33.161.100");}catch{}try{aliases=await dnsPromises.resolveCname(domain);if(aliases.some(x=>String(x).replace(/\.$/,"").toLowerCase()==="dns.lynli.me"))dnsVerified=true;}catch{}try{const indexPath=require("node:path").join(siteManager.root,id,"current","index.html");const expected=require("node:crypto").createHash("sha256").update(await require("node:fs/promises").readFile(indexPath)).digest("hex");expectedHash=expected;const response=await fetch("https://"+domain+"/",{redirect:"manual",signal:AbortSignal.timeout(6000)});httpStatus=response.status;const body=Buffer.from(await response.arrayBuffer());servedHash=require("node:crypto").createHash("sha256").update(body).digest("hex");httpVerified=response.status===200&&servedHash===expected;}catch{}const bound=dnsVerified&&httpVerified;reason=bound?"DNS 解析与 HTTPS 页面内容均已验证。":!dnsVerified?"DNS 尚未指向本平台生产入口。":"DNS 已指向目标，但 HTTPS 返回内容与当前生产版本不一致；域名路由或证书仍需配置。";const records=[{type:"A",name:domain,value:"209.33.161.100",ttl:300}];const result={domain,status:bound?"bound":"pending",dnsVerified,httpVerified,httpStatus,addresses,aliases,records,checkedAt:new Date().toISOString(),reason};await siteManager.updateDomainBinding(user.id,id,result);return send(res,200,{result:{...result,message:reason,writeEnabled:String(env.ENABLE_REAL_DNS_WRITE||"false")==="true"}});}
      if(req.method==="PATCH"&&/^\/api\/v1\/sites\/[a-f0-9]{18}\/(pause|config)$/.test(p)){const b=await bodyJson(req),user=await auth(req,b),id=p.split("/")[4],action=p.split("/")[5];if(action==="config"&&b.config&&Object.prototype.hasOwnProperty.call(b.config,"domain")&&b.config.domain&&!await ownsDomain(user.id,String(b.config.domain).toLowerCase()))return send(res,403,{code:"SITE_DOMAIN_NOT_OWNED",message:"请选择本人名下已验证的域名。"});try{const site=action==="pause"?await siteManager.setPaused(user.id,id,b.paused!==false):await siteManager.updateConfig(user.id,id,b.config||{});return send(res,200,{site});}catch(e){if(e.message==="SITE_NOT_FOUND")return send(res,404,{code:e.message,message:"未找到该站点。"});throw e;}}
      if(req.method==="DELETE"&&/^\/api\/v1\/sites\/[a-f0-9]{18}$/.test(p)){const user=await auth(req,{}),id=p.split("/").pop(),ok=await siteManager.remove(user.id,id);return ok?send(res,200,{deleted:true}):send(res,404,{code:"SITE_NOT_FOUND",message:"未找到该站点。"});}
      if(req.method==="GET"&&p==="/api/v1/mail/status"){
        const user=await mailAuth(req,{}),result=await mailService.status(user.id,u.searchParams.get("refresh")==="1");
        if(user.isMailApiKey&&!result.plan.api)return send(res,403,{code:"MAIL_API_KEY_PLAN_REQUIRED"});
        return send(res,200,result);
      }
      if(req.method==="GET"&&p==="/api/v1/mail/domains"){
        const user=await auth(req,{});return send(res,200,{items:await mailService.listSendingDomains(user.id)});
      }
      if(req.method==="POST"&&p==="/api/v1/mail/domains"){
        const b=await bodyJson(req),user=await auth(req,b);try{return send(res,201,{item:await mailService.addSendingDomain(user.id,b.domain)});}catch(e){const map={MAIL_DOMAIN_INVALID:[400,"请输入有效的完整域名，例如 mail.example.com 或 example.com。"],MAIL_DOMAIN_ALREADY_CONFIGURED:[409,"该域名已是平台默认发信域名。"],MAIL_DOMAIN_PLAN_REQUIRED:[403,"绑定自定义发信域名需基础版或专业版。"],MAIL_DOMAIN_LIMIT_REACHED:[409,"当前套餐已达到发信域名绑定数量上限。"]};const v=map[e.message]||[Number(e.status)||400,"暂时无法绑定该域名，请检查输入后重试。"];return send(res,v[0],{code:e.message,message:v[1]});}
      }
      if(req.method==="POST"&&p==="/api/v1/mail/domains/verify"){
        const b=await bodyJson(req),user=await auth(req,b);try{return send(res,200,{item:await mailService.verifySendingDomain(user.id,b.domain)});}catch(e){const v=e.message==="MAIL_DOMAIN_NOT_BOUND"?[404,"请先绑定该域名，再进行验证。"]:[Number(e.status)||503,"域名验证暂时无法完成，请稍后重试。"];return send(res,v[0],{code:e.message,message:v[1]});}
      }
      if(req.method==="POST"&&p==="/api/v1/mail/api-keys"){
        const b=await bodyJson(req),user=await auth(req,b);
        try{return send(res,201,{item:await mailService.issueApiKey(user.id)});}catch(e){if(e.message==="MAIL_API_KEY_PLAN_REQUIRED")return send(res,403,{code:e.message,message:"基础版或专业版可创建 API Key。"});throw e;}
      }
      if(req.method==="DELETE"&&/^\/api\/v1\/mail\/api-keys\/[a-f0-9-]+$/i.test(p)){
        const user=await auth(req,{}),id=p.split("/").pop(),revoked=await mailService.revokeApiKey(user.id,id);
        return revoked?send(res,200,{revoked:true}):send(res,404,{code:"MAIL_API_KEY_NOT_FOUND"});
      }
      if(req.method==="POST"&&p==="/api/v1/mail/admin/plans"){
        const b=await bodyJson(req),user=await auth(req,b);if(!user.isAdmin)return send(res,403,{code:"ADMIN_REQUIRED"});
        return send(res,200,{item:await mailService.setPlan(String(b.userId||""),String(b.plan||""))});
      }
      if(req.method==="POST"&&(p==="/api/v1/mail/send"||p==="/api/v1/mail/test")){
        const b=await bodyJson(req,300000),user=await mailAuth(req,b),idem=String(req.headers["idempotency-key"]||"");
        if(user.isMailApiKey&&!user.mailPlan?.match(/^(basic|pro)$/))return send(res,403,{code:"MAIL_API_KEY_PLAN_REQUIRED"});
        try{
          if(p.endsWith("/test")){
            const result=await mailService.send(user.id,{...b,subject:"[QT DNS] 发信通道测试："+String(b.subject||"连接测试")},{idempotencyKey:idem,test:true});
            return send(res,result.error?502:200,{...result,test:true});
          }
          const result=await mailService.send(user.id,b,{idempotencyKey:idem});
          if(result.error)return send(res,502,result);
          return send(res,result.pending?202:200,result);
        }catch(e){const code=String(e.message||"MAIL_SEND_FAILED"),map={MAIL_QUOTA_EXCEEDED:[429,"已达到当前套餐发送配额。"],MAIL_RATE_LIMITED:[429,"发送过于频繁，请稍后再试。"],MAIL_CHANNEL_NOT_READY:[503,"发信通道尚未完成 DNS 与网络验证。"],MAIL_IDEMPOTENCY_CONFLICT:[409,"该幂等键已用于不同内容，请更换请求键。"],MAIL_IDEMPOTENCY_KEY_REQUIRED:[400,"请提供 Idempotency-Key 请求头。"],MAIL_INVALID_MESSAGE:[400,"邮件地址、主题或正文格式不正确。"],MAIL_SENDER_DOMAIN_NOT_ALLOWED:[400,"发件人必须使用已配置的发信域名。"],MAIL_RECIPIENT_BLOCKED:[403,"该收件地址当前不可发送。"],MAIL_SENDING_DOMAIN_NOT_VERIFIED:[423,"该发信域名的 DNS 认证尚未全部通过。"]};const v=map[code]||[Number(e.status)||502,"邮件发送未完成，请检查发信状态后重试。"] ;return send(res,v[0],{code,message:v[1]});}
      }
      if(req.method==="GET"&&/^\/api\/v1\/automation\/(ssl|sites|sending|monitoring)$/.test(p)){
        const user=await auth(req,{}),key=p.split("/").pop();
        let ready=false,notice="当前服务暂未开放。",rows=[];
        let stagingTest=null;
        if(key==="ssl"){ready=String(env.ENABLE_REAL_SSL_ISSUANCE||"false")==="true"&&sslProvider.ready===true&&typeof sslProvider.issueCertificate==="function";notice=ready?"证书服务已就绪。":"生产证书签发保持受控关闭；隔离验证使用独立测试环境。";rows=await read(s=>Object.values(s.managed?.certificates||{}).filter(x=>x.userId===user.id));try{stagingTest=JSON.parse(await fs.readFile(env.QTDNS_ACME_STAGING_RESULT_FILE||"/var/lib/qtdns/qtdns-acme-staging-test.json","utf8"));}catch{}}
        if(key==="sites"){const siteData=await siteManager.list(user.id);ready=true;notice="站点托管服务已就绪。";rows=siteData.items;}
        if(key==="sending"){
          let health={};if(emailProvider.ready&&!emailProvider.mock){try{health=await emailProvider.request("/health");}catch{}}
          ready=health.sendReady===true;notice=ready?"发信通道已通过状态检查。":"发信通道尚未完成验证，测试发送暂不可用。";
          rows=await read(s=>Object.values(s.emailSendRecords||s.mailSendRecords||{}).filter(x=>x.userId===user.id));
        }
        if(key==="monitoring"){const monitorData=await monitorManager.list(user.id);ready=true;notice="实时探测服务已就绪。";rows=monitorData.items;}
        const items=rows.map(x=>({id:String(x.id||""),domain:String(x.domain||""),resource:String(x.resource||x.hostname||""),name:String(x.name||""),status:String(x.status||"pending"),summary:({active:"服务运行正常。",succeeded:"服务已完成。",deployed:"站点已发布。",failed:"服务未完成，请检查设置后重试。",expired:"服务已到期。",processing:"服务正在处理中。",pending:"等待处理。",pending_verification:"等待验证。",pending_dns:"等待配置确认。"}[String(x.status||"").toLowerCase()]||"记录状态以本平台最新结果为准。"),createdAt:x.createdAt||null,updatedAt:x.updatedAt||null,expiresAt:x.expiresAt||x.renewAt||null,lastCheckedAt:x.lastCheckedAt||null,certificateType:String(x.certificateType||x.type||""),autoRenew:x.autoRenew===true,validationMethod:String(x.validationMethod||""),issuedAt:x.issuedAt||null,fingerprint:String(x.fingerprint||""),dnsTxtStatus:String(x.dnsTxtStatus||""),httpsStatus:String(x.httpsStatus||""),timeline:Array.isArray(x.timeline)?x.timeline.slice(0,20).map(e=>({label:String((e&&e.label)||(e&&e.status)||""),at:e&&e.at||null})):[]}));
        return send(res,200,{service:key,ready,actionAvailable:key==="sending"&&ready&&emailProvider.ready===true,notice,stagingTest:key==="ssl"?stagingTest:undefined,sendingDomain:key==="sending"?String(env.MAIL_FROM_DOMAIN||""):"",items,total:items.length});
      }
      if(req.method==="POST"&&p==="/api/v1/automation/sending/test"){
        const user=await auth(req,{});if(!emailProvider.ready)return send(res,423,{code:"SENDING_NOT_READY",message:"发信通道尚未完成验证，暂不可测试。"});
        let health={};try{health=await emailProvider.request("/health");}catch{}
        if(health.sendReady!==true)return send(res,423,{code:"SENDING_NOT_READY",message:"发信通道尚未完成验证，暂不可测试。"});
        let result;try{result=await emailProvider.testDelivery();}catch{result={tested:true,success:false,reason:"TEST_UNAVAILABLE"};}
        const record=await mutate(st=>{st.emailSendRecords||={};const now=new Date().toISOString(),item={id:crypto.randomUUID(),userId:user.id,kind:"sending_test",status:result.success===true?"succeeded":"failed",summary:result.success===true?"测试发送已完成并收到确认。":"测试发送未完成，请检查发信设置后重试。",createdAt:now,updatedAt:now,receivedAt:result.receivedAt||null};st.emailSendRecords[item.id]=item;return {...item,userId:undefined};});
        return send(res,result.success===true?200:503,{record,result:{tested:result.tested===true,success:result.success===true,receivedAt:result.receivedAt||null}});
      }
      if (req.method==="GET" && /^\/api\/v1\/domains\/[^/]+\/dns-records$/.test(p)) {
        const user=await auth(req,{}), domain=decodeURIComponent(p.split("/")[4]);
        if(!await ownsDomain(user.id,domain))return send(res,404,{code:"DOMAIN_NOT_FOUND"});
        const local=await read(s=>s.dns[domain]);
        if (provider.mode==="MOCK") return send(res,200,{domain,items:local||[]});
        const result=await provider.listDnsRecords(domain,100,0);
        return send(res,200,{domain,items:result.data.items||result.data.records||[]});
      }
      if (req.method==="PUT" && /^\/api\/v1\/domains\/[^/]+\/dns-records$/.test(p)) {
        const b=await bodyJson(req), user=await auth(req,b), domain=decodeURIComponent(p.split("/")[4]);
        if (!DOMAIN_RE.test(domain)) return send(res,400,{code:"INVALID_DOMAIN"});
        if(!await ownsDomain(user.id,domain))return send(res,404,{code:"DOMAIN_NOT_FOUND"});
        const items=Array.isArray(b.items)?b.items:[];
        if (items.length>100 || items.some(x=>!validRecord(x))) return send(res,400,{code:"INVALID_DNS_RECORDS"});
        const names=new Set();
        for (const r of items) { const n=String(r.name).toLowerCase(); if (names.has(n) && (r.type==="CNAME" || items.some(x=>x.name===r.name && x.type==="CNAME"))) return send(res,409,{code:"DNS_CONFLICT"}); names.add(n); }
        if (provider.mode==="REAL" && String(env.ENABLE_REAL_DNS_WRITE||"false")!=="true") return send(res,423,{code:"REAL_DNS_WRITE_DISABLED"});
        const result=await provider.writeDnsRecords(domain,items);
        await mutate(s=>{s.dns[domain]=items;});
        await queueNotice(user.id,"DNS 解析已更新："+domain);
        if(provider.mode==="REAL"&&result.dryRun!==true){try{const changeHash=crypto.createHash("sha256").update(JSON.stringify(items)).digest("hex").slice(0,16);await transactionalMail.sendTemplate(user.id,{variant:"domainUpdate",title:"DNS 更新通知",subtitle:"域名解析记录已更新",subject:"晴天域礼 DNS 更新通知",intro:["您名下域名的解析记录已成功更新。"],rows:[{label:"域名",value:domain},{label:"记录数量",value:String(items.length)},{label:"更新时间",value:new Date().toISOString()}],buttonLabel:"查看域名管理",buttonUrl:"https://dns.lynli.me/"},{idempotencyKey:"dns-update:"+domain+":"+String(req.headers["idempotency-key"]||changeHash)});}catch{}}
        return send(res,200,{domain,items,applied:!result.dryRun,dryRun:Boolean(result.dryRun)});
      }
      if (req.method==="DELETE" && /^\/api\/v1\/domains\/[^/]+\/dns-records\/[^/]+$/.test(p)) {
        const user=await auth(req,{}), parts=p.split("/"), domain=decodeURIComponent(parts[4]), recordId=decodeURIComponent(parts[6]);
        if(!await ownsDomain(user.id,domain))return send(res,404,{code:"DOMAIN_NOT_FOUND"});
        const current=provider.mode==="MOCK"?await read(s=>s.dns[domain]||[]):((await provider.listDnsRecords(domain,500,0)).data.items||[]);
        const target=current.find(x=>String(x.id||x.name+"|"+x.type+"|"+(x.address||x.text))===recordId);
        if (!target) return send(res,404,{code:"DNS_RECORD_NOT_FOUND"});
        if (provider.mode==="REAL" && String(env.ENABLE_REAL_DNS_WRITE||"false")!=="true") return send(res,423,{code:"REAL_DNS_WRITE_DISABLED"});
        await provider.deleteDnsRecords(domain,[{type:target.type,name:target.name,address:target.address||target.text}]);
        const next=current.filter(x=>x!==target);
        await mutate(s=>{s.dns[domain]=next;});
        await queueNotice(user.id,"DNS 解析记录已删除："+domain);
        if(provider.mode==="REAL"){try{const changeHash=crypto.createHash("sha256").update(JSON.stringify(next)).digest("hex").slice(0,16);await transactionalMail.sendTemplate(user.id,{variant:"domainUpdate",title:"DNS 更新通知",subtitle:"域名解析记录已变更",subject:"晴天域礼 DNS 更新通知",intro:["您名下域名的一条解析记录已成功删除。"],rows:[{label:"域名",value:domain},{label:"记录类型",value:String(target.type||"")},{label:"记录名称",value:String(target.name||"")},{label:"更新时间",value:new Date().toISOString()}],buttonLabel:"查看域名管理",buttonUrl:"https://dns.lynli.me/"},{idempotencyKey:"dns-delete:"+domain+":"+recordId+":"+changeHash});}catch{}}
        return send(res,200,{domain,items:next});
      }
      if (req.method==="GET" && p==="/api/v1/subdomains/token") {
        const user=await auth(req,{}),gate=await requireMembership(user);if(gate)return send(res,403,gate);
        const token=crypto.randomUUID();
        await mutate(s=>{s.claimTokens ||= {};s.claimTokens[token]={userId:user.id,expiresAt:Date.now()+90000,used:false};});
        return send(res,200,{claimToken:token,expiresIn:90});
      }
      if (req.method==="POST" && p==="/api/v1/subdomains/claims") {
        const b=await bodyJson(req), user=await auth(req,b), gate=await requireMembership(user);if(gate)return send(res,403,gate);const domain=String(b.domain||"").trim().toLowerCase();
        const activeSuffixes=await enabledPoolSuffixes();
        const suffix=activeSuffixes.find(x=>domain.endsWith(x)), prefix=suffix?domain.slice(0,-suffix.length):"";
        if (!suffix || !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(prefix) || RESERVED.has(prefix)) return send(res,400,{code:"INVALID_OR_RESERVED_SUBDOMAIN"});
        const key=String(req.headers["idempotency-key"]||b.idempotencyKey||"");
        if (!/^[A-Za-z0-9_-]{16,128}$/.test(key)) return send(res,400,{code:"IDEMPOTENCY_KEY_REQUIRED"});
        const claim=await mutate(async s=>{
          s.claimTokens ||= {};
          if(!(s.subdomainPools||[]).some(x=>x.suffix===suffix&&x.enabled))return {poolDisabled:true};
          const old=s.claimKeys[key]; if(old) return old.userId===user.id?{...s.claims[old.domain],replayed:true}:{conflict:true};
          if(s.claims[domain]||s.managedDomains[domain]) return {exists:true};
          const claimToken=String(b.claimToken||"");
          const tokenState=s.claimTokens[claimToken];
          if(!tokenState || tokenState.userId!==user.id || tokenState.used || tokenState.expiresAt<Date.now()) return {invalidToken:true};
          s.users[user.id] ||= {userId:user.id,claimCredits:0};
          const isPermanent=String(b.duration||"standard")==="permanent";
          const credits=qualificationBalance(s,user.id),permanentCredits=permanentClaimBalance(s,user.id);
          if(isPermanent){if(!user.isAdmin&&permanentCredits<1)return {noPermanentCredit:true};}
          else if(!user.isAdmin&&credits<1)return {noQualification:true};
          const entitlement=!isPermanent?(s.users[user.id].entitlements||[]).find(x=>!x.usedAt):null;
          const claimDays=isPermanent?null:(entitlement?Number(entitlement.days||30):30);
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
          tokenState.used=true;tokenState.usedAt=new Date().toISOString();if(isPermanent){if(!user.isAdmin)changePermanentClaimBalance(s,user.id,-1,"permanent_subdomain_claim","permanent-claim:"+key,user.id);}else if(!user.isAdmin)awardQualification(s,user.id,-1,"subdomain_claim","claim:"+key);if(entitlement)entitlement.usedAt=new Date().toISOString();
          const item={id:crypto.randomUUID(),domain,userId:user.id,status:dnsStatus==="queued"?"pending_dns":"active",dnsStatus,createdAt:new Date().toISOString(),isPermanent,durationDays:claimDays,expiresAt:isPermanent?null:Date.now()+claimDays*86400000,activeSeconds:0,upgradeLevel:claimDays,entitlementId:entitlement&&entitlement.id||null};
          s.claims[domain]=item;s.claimKeys[key]={userId:user.id,domain};
          if(provider.mode==="MOCK") s.dns[domain]=[{id:crypto.randomUUID(),type:"A",name:"@",address:"192.0.2.10",ttl:300}];
          s.notifications.push({id:crypto.randomUUID(),userId:user.id,text:"二级域名领取成功："+domain,status:"queued",attempts:0,createdAt:new Date().toISOString()});
          return item;
        });
        if(claim.poolDisabled) return send(res,409,{code:"SUBDOMAIN_POOL_DISABLED",message:"该基础池当前未开放领取。"});
        if(claim.conflict) return send(res,409,{code:"IDEMPOTENCY_CONFLICT"});
        if(claim.exists) return send(res,409,{code:"ALREADY_CLAIMED"});
        if(claim.noQualification) return send(res,403,{code:"FIRST_CHECKIN_REQUIRED",message:"完成指定交流群内首次签到后，即可获得 1 次免费领取资格。"});
        if(claim.noPermanentCredit) return send(res,403,{code:"NO_PERMANENT_CLAIM_CREDIT",message:"永久领取次数不足，请联系管理员获取永久次数。"});
        if(claim.invalidToken) return send(res,401,{code:"CLAIM_TOKEN_INVALID_OR_USED"});
        return send(res,claim.replayed?200:201,{claim,dnsAutoCreated:provider.mode==="MOCK"||claim.dnsStatus==="applied",dnsPending:claim.dnsStatus==="queued"});
      }
      if (req.method==="GET" && p==="/api/v1/subdomains/claims") {
        const user=await auth(req,{}), claims=await read(s=>[...Object.values(s.claims).filter(x=>x.userId===user.id),...(s.reclaimedClaims||[]).filter(x=>x.userId===user.id).map(x=>({...x,status:"reclaimed"}))].sort((a,b)=>Date.parse(b.createdAt||0)-Date.parse(a.createdAt||0)));
        return send(res,200,{claims});
      }
      if(req.method==="GET"&&p==="/api/v1/email/quota"){
        const user=await auth(req,{}),local=await read(st=>mailUsage(st,user.id)),remote=await emailProvider.getQuota(user.id);
        const points=await read(st=>st.pointsLedger.filter(x=>x.userId===user.id).reduce((n,x)=>n+Number(x.amount||0),0));
        return send(res,200,{usedSlots:local.usedSlots,mailboxes:local.mailboxes,aliases:local.aliases,slotLimit:local.slotLimit,remainingSlots:Math.max(0,local.slotLimit-local.usedSlots),extraSlots:local.extraSlots,capacityBytesDefault:mailQuotaConfig.capacityBytes,capacityUsedBytes:Number(remote?.usedBytes??local.usedBytes),capacityAssignedBytes:Number(remote?.capacityBytes??local.capacityAssignedBytes),pointsBalance:points,extraSlotPoints:mailQuotaConfig.extraSlotPoints,extraCapacityPointsPerGb:mailQuotaConfig.extraCapacityPointsPerGb,attachmentsReady:Boolean(emailProvider.getStatus().attachmentsReady)});
      }
      if(req.method==="GET"&&p==="/api/v1/email/status"){
        const user=await auth(req,{});await emailProvider.probe();const status=emailProvider.getStatus();const [permissions,manualDnsPermissions]=await Promise.all([emailProvider.dns.permissions().catch(()=>({checks:{},missing:['邮件服务权限暂不可核验'],writePermissionsVerified:false})),emailProvider.dnshe.permissions().catch(()=>({checks:{},missing:['手动解析服务权限暂不可核验'],readVerified:false,writeVerified:false}))]);
        const groups={cloudManaged:["shuji.cc.cd","xiaochu.de5.net","mtproxy.de5.net"],manualDns:[]};
        const owned=await read(st=>[...Object.values(st.claims||{}),...Object.values(st.managedDomains||{})].filter(x=>x.userId===user.id).map(x=>{const d=String(x.domain||"").toLowerCase();return {domain:d,type:st.claims?.[d]===x?"secondary":"formal",available:!x.locked&&!['frozen','reclaimed','suspended'].includes(String(x.status||'active'))&&(!x.expiresAt||Date.parse(x.expiresAt)>Date.now()),expiresAt:x.expiresAt||null,status:x.status||'active'};}));
        const domains=await Promise.all(owned.map(async x=>({...x,control:await emailProvider.detectDnsControl(x.domain)})));
        const publicProvider={mailboxEnabled:Boolean(status.mailboxEnabled),aliasEnabled:Boolean(status.aliasEnabled),attachmentsReady:Boolean(status.attachmentsReady),webmailReady:Boolean(status.webmailReady),notice:"域名邮箱待配置，登录后开通，暂未启用。"};
        const publicPermissions={ready:Boolean(permissions.checks?.tokenActive&&permissions.checks?.zoneDnsRead&&permissions.checks?.emailRoutingRead),writeEnabled:Boolean(permissions.checks?.editScopes?.zoneDns&&permissions.checks?.editScopes?.emailRoutingRules)};
        const publicManualPermissions={ready:Boolean(manualDnsPermissions.readVerified),writeEnabled:Boolean(manualDnsPermissions.writeVerified)};
        return send(res,200,{provider:publicProvider,permissions:publicPermissions,manualDnsPermissions:publicManualPermissions,modes:{forward:publicProvider.aliasEnabled,mailbox:publicProvider.mailboxEnabled,external:false},domains:domains.map(({control,...x})=>x),groups});
      }
      if(req.method==="POST"&&p==="/api/v1/email/mailboxes"){
        const b=await bodyJson(req),user=await auth(req,b),domain=String(b.domain||"").toLowerCase(),prefix=String(b.prefix||"").toLowerCase(),idem=String(req.headers["idempotency-key"]||b.idempotencyKey||"").trim();
        if(!/^[A-Za-z0-9_-]{16,128}$/.test(idem))return send(res,400,{code:"IDEMPOTENCY_KEY_REQUIRED"});
        const asset=await read(st=>domainAsset(st,user.id,domain));if(!asset||!asset.giftable)return send(res,409,{code:"DOMAIN_NOT_AVAILABLE",message:"该域名当前不可用。"});
        const saved=await read(st=>{const id=st.managedKeys?.[user.id+":mailboxes:"+idem];return id?st.managed?.mailboxes?.[id]||null:null;});if(saved)return send(res,200,{item:{...saved,userId:undefined},replayed:true,webmailReady:Boolean(emailProvider.getStatus().webmailReady)});
        await emailProvider.probe();if(!emailProvider.getStatus().mailboxEnabled)return send(res,503,{code:"EMAIL_NOT_CONFIGURED",message:"该邮箱域名暂待配置，当前未开通真实邮箱。"});
        const capacityBytes=Math.max(mailQuotaConfig.capacityBytes,Math.min(Number(b.capacityBytes)||mailQuotaConfig.capacityBytes,10737418240));
        const reserved=await mutate(st=>reserveMailQuota(st,user.id,{kind:"mailbox",capacityBytes,key:idem}));
        if(!reserved.ok)return send(res,409,{code:reserved.code,balance:reserved.balance,requiredPoints:reserved.requiredPoints,slotPoints:reserved.slotPoints,capacityPoints:reserved.capacityPoints,message:"邮箱资源超出免费额度，请充值或兑换积分后再开通。"});
        try{
          const created=await emailProvider.createMailbox(domain,prefix,{capacityBytes,userRef:user.id}),{password:oneTimePassword,...safeCreated}=created;
          const item={...safeCreated,status:"pending_verification",userId:user.id,kind:"mailbox",mode:"mailbox",capacityBytes,quotaChargedCapacityBytes:capacityBytes,capacityExpiresAt:capacityBytes>mailQuotaConfig.capacityBytes?new Date(Date.now()+30*86400000).toISOString():null,usedBytes:0,expiresAt:asset.expiresAt||null,providerStatus:created.status};
          await mutate(st=>{st.managed||={};st.managed.mailboxes||={};st.managedKeys||={};st.managed.mailboxes[item.id]=item;st.managedKeys[user.id+":mailboxes:"+idem]=item.id;settleMailQuota(st,user.id,idem,"committed");});
          return send(res,201,{item:{...item,userId:undefined},oneTimePassword:oneTimePassword||undefined,webmailReady:Boolean(emailProvider.getStatus().webmailReady)});
        }catch(e){await mutate(st=>settleMailQuota(st,user.id,idem,"refunded",e.message));return send(res,e.status||503,{code:e.message==="EMAIL_PROVIDER_NOT_READY"?"EMAIL_NOT_CONFIGURED":"EMAIL_OPERATION_FAILED",message:"当前无法创建邮箱，请稍后重试。"});}
      }
      if(/^\/api\/v1\/email\/mailboxes\/[A-Za-z0-9-]+\/(suspend|resume|reset-password|delete|upgrade)$/.test(p)&&req.method==="POST"){
        const b=await bodyJson(req),user=await auth(req,b),parts=p.split("/"),id=parts[5],action=parts[6];const item=await read(st=>st.managed?.mailboxes?.[id]||null);if(!item||item.userId!==user.id)return send(res,404,{code:"MAILBOX_NOT_FOUND"});
        try{
          let result;
          if(action==="suspend")result=await emailProvider.suspend(id,{domain:item.domain,providerRuleId:item.providerRuleId});
          else if(action==="resume")result=await emailProvider.resume(id,{domain:item.domain,providerRuleId:item.providerRuleId});
          else if(action==="reset-password")result=await emailProvider.resetPassword(id);
          else if(action==="upgrade"){
            const capacityBytes=Math.floor(Number(b.capacityBytes)||0),current=Number(item.capacityBytes||mailQuotaConfig.capacityBytes);
            if(capacityBytes<current||capacityBytes>10737418240||capacityBytes<1073741824)return send(res,400,{code:"INVALID_MAIL_CAPACITY"});
            if(capacityBytes===mailQuotaConfig.capacityBytes&&current===mailQuotaConfig.capacityBytes)return send(res,200,{result:{id,capacityBytes:current},replayed:true});
            const idem=String(req.headers["idempotency-key"]||"").trim();if(!/^[A-Za-z0-9_-]{16,128}$/.test(idem))return send(res,400,{code:"IDEMPOTENCY_KEY_REQUIRED"});
            const extraGb=Math.ceil(Math.max(0,capacityBytes-mailQuotaConfig.capacityBytes)/1073741824),chargeCapacity=mailQuotaConfig.capacityBytes+extraGb*1073741824;
            const quotaKey="upgrade:"+id+":"+idem;
            const prior=await read(st=>st.mailQuotaReservations?.[user.id+":mail-quota:"+quotaKey]||null);if(prior?.status==="committed"&&Number(item.capacityBytes)===capacityBytes)return send(res,200,{result:{id,capacityBytes,capacityExpiresAt:item.capacityExpiresAt},replayed:true});
            const reserved=await mutate(st=>reserveMailQuota(st,user.id,{kind:"capacity_upgrade",capacityBytes:chargeCapacity,key:quotaKey}));
            if(!reserved.ok)return send(res,409,{code:reserved.code,balance:reserved.balance,requiredPoints:reserved.requiredPoints,message:"积分不足，请充值或兑换后再扩容。"});
            try{result=await emailProvider.updateMailboxCapacity(id,capacityBytes);const capacityExpiresAt=extraGb?new Date(Date.now()+30*86400000).toISOString():null;await mutate(st=>{const x=st.managed.mailboxes[id];x.capacityBytes=capacityBytes;x.quotaChargedCapacityBytes=chargeCapacity;x.capacityExpiresAt=capacityExpiresAt;x.updatedAt=new Date().toISOString();settleMailQuota(st,user.id,quotaKey,"committed");});return send(res,200,{result:{...result,capacityExpiresAt,termDays:extraGb?30:0}});}
            catch(e){await mutate(st=>settleMailQuota(st,user.id,quotaKey,"refunded",e.message));throw e;}
          }else result=await emailProvider.deleteMailbox(id,{domain:item.domain,providerRuleId:item.providerRuleId});
          await mutate(st=>{const x=st.managed.mailboxes[id];if(action==="delete")x.status="deleted";else if(action==="suspend")x.status="disabled";else if(action==="resume")x.status="pending_verification";x.updatedAt=new Date().toISOString();});
          return send(res,200,{result:action==="reset-password"?result:{status:result.status||action}});
        }catch(e){return send(res,e.status||503,{code:"EMAIL_OPERATION_FAILED",message:"当前操作暂未完成。"});}
      }
      if(req.method==="POST"&&p==="/api/v1/email/test-delivery") {const b=await bodyJson(req),user=await auth(req,b);try{const result=await emailProvider.testDelivery();let activated={mailboxes:0,routes:0};if(result.success){const mailboxes=await read(st=>Object.values(st.managed?.mailboxes||{}).filter(x=>x.userId===user.id&&x.status!=="deleted"));for(const item of mailboxes){try{const dns=await emailProvider.verifyDns(item.domain),rule=await emailProvider.verifyMailbox(item);if(dns.verified&&rule.verified){await mutate(st=>{const x=st.managed?.mailboxes?.[item.id];if(x&&x.userId===user.id){x.status="active";x.dnsStatus="verified";x.deliveryVerifiedAt=result.receivedAt||new Date().toISOString();x.updatedAt=new Date().toISOString();}});activated.mailboxes++;}}catch{}}const routes=await read(st=>Object.values(st.managed?.mailRoutes||{}).filter(x=>x.userId===user.id&&x.status!=="deleted"&&x.providerId));for(const item of routes){try{const dns=await emailProvider.verifyDns(item.domain),rule=await emailProvider.verifyAlias(item.providerId,{domain:item.domain,address:item.address});if(dns.verified&&rule.verified){await mutate(st=>{const x=st.managed?.mailRoutes?.[item.id];if(x&&x.userId===user.id){x.status="active";x.dnsStatus="verified";x.mailServiceReady=true;x.updatedAt=new Date().toISOString();}});activated.routes++;}}catch{}}}return send(res,200,{...result,activated});}catch{return send(res,200,{tested:false,success:false,reason:"DELIVERY_TEST_UNAVAILABLE"});}}
      if(req.method==="GET"&&p==="/api/v1/email/webmail/sso"){
        const user=await auth(req,{}),id=String(u.searchParams.get("mailbox")||""),item=await read(st=>st.managed?.mailboxes?.[id]||null);if(!item||item.userId!==user.id||item.status!=="active")return send(res,404,{code:"MAILBOX_NOT_AVAILABLE"});const url=await emailProvider.getWebmailSsoUrl(item.address);if(!url)return send(res,503,{code:"WEBMAIL_NOT_CONFIGURED",message:"邮箱入口暂未启用。"});return send(res,200,{url});
      }
      if(req.method==="GET"&&p==="/api/v1/email/sending-dns"){
        const user=await auth(req,{}),domain=String(u.searchParams.get("domain")||"").toLowerCase(),asset=await read(st=>domainAsset(st,user.id,domain));if(!asset)return send(res,404,{code:"DOMAIN_NOT_FOUND"});
        try{return send(res,200,await emailProvider.verifySendingDomainDns(domain));}catch{return send(res,200,{domain,verified:false,mx:false,spf:false,dkim:false,dmarc:false,a:false,ptr:false,notice:"当前暂时无法完成检测。"});}
      }
      if(req.method==="GET"&&p==="/api/v1/email/dns"){
        const user=await auth(req,{}),domain=String(u.searchParams.get("domain")||"").toLowerCase(),asset=await read(st=>domainAsset(st,user.id,domain));if(!asset)return send(res,404,{code:"DOMAIN_NOT_FOUND"});
        try{const result=await emailProvider.verifyDns(domain);if(result.verified){const pending=await read(st=>Object.values(st.managed?.mailRoutes||{}).filter(x=>x.userId===user.id&&x.domain===domain&&x.providerId&&x.status==="pending_verification"));for(const item of pending){try{const rule=await emailProvider.verifyAlias(item.providerId,{domain,address:item.address});if(rule.verified)await mutate(st=>{const x=st.managed?.mailRoutes?.[item.id];if(x&&x.userId===user.id){x.status="active";x.dnsStatus="verified";x.mailServiceReady=true;x.updatedAt=new Date().toISOString();}});}catch{}}}return send(res,200,{...result,control:await emailProvider.detectDnsControl(domain)});}catch{return send(res,200,{domain,verified:false,status:"pending_verification",checks:{mx:false,spf:false,dkim:false,dmarc:false}});}
      }
      if(req.method==="GET"&&p==="/api/v1/email/dns/records"){
        const user=await auth(req,{}),domain=String(u.searchParams.get("domain")||"").toLowerCase(),asset=await read(st=>domainAsset(st,user.id,domain));if(!asset)return send(res,404,{code:"DOMAIN_NOT_FOUND"});try{return send(res,200,await emailProvider.listMailDnsRecords(domain));}catch{return send(res,200,{domain,items:[],notice:"当前暂时无法读取解析记录。"});}
      }
      if(req.method==="POST"&&p==="/api/v1/email/dns/plan"){
        const b=await bodyJson(req),user=await auth(req,b),domain=String(b.domain||"").toLowerCase(),asset=await read(st=>domainAsset(st,user.id,domain));if(!asset)return send(res,404,{code:"DOMAIN_NOT_FOUND"});try{return send(res,200,await emailProvider.planMailDns(domain,Array.isArray(b.records)?b.records:[]));}catch(e){return send(res,e.status||503,{code:"DNS_PLAN_UNAVAILABLE",message:"暂时无法读取解析记录。"});}
      }
      if(req.method==="POST"&&p==="/api/v1/email/dns/apply"){
        const b=await bodyJson(req),user=await auth(req,b);if(String(env.ENABLE_REAL_DNS_WRITE||"false")!=="true")return send(res,423,{code:"DNS_WRITE_DISABLED",message:"真实解析写入当前保持关闭。"});const domain=String(b.domain||"").toLowerCase(),asset=await read(st=>domainAsset(st,user.id,domain));if(!asset)return send(res,409,{code:"DNS_CONTROL_UNAVAILABLE"});try{return send(res,200,await emailProvider.applyMailDns(domain,Array.isArray(b.records)?b.records:[]));}catch(e){return send(res,e.status||503,{code:"DNS_APPLY_FAILED",message:"解析配置暂未完成。"});}
      }
      if(req.method==="POST"&&p==="/api/v1/email/external/bind") {const b=await bodyJson(req);await auth(req,b);if(Object.hasOwn(b,"password")||Object.hasOwn(b,"passwd"))return send(res,400,{code:"PLAINTEXT_PASSWORD_NOT_ACCEPTED",message:"不接收邮箱明文密码，请使用安全授权方式。"});return send(res,503,{code:"EXTERNAL_MAIL_NOT_ENABLED",message:"外部邮箱绑定暂未启用，不会收集邮箱密码。"});}
      if(req.method==="GET"&&p==="/api/v1/email/records") {const user=await auth(req,{}),mailDomains=await read(st=>[...Object.values(st.managed?.mailboxes||{}),...Object.values(st.managed?.mailRoutes||{})].filter(x=>x.userId===user.id&&x.status!=="deleted").map(x=>x.domain));for(const domain of new Set(mailDomains)){const a=await read(st=>domainAsset(st,user.id,domain));const available=Boolean(a&&a.giftable&&a.status!=="frozen"&&a.status!=="reclaimed"&&(!a.expiresAt||Date.parse(a.expiresAt)>Date.now()));await syncMailForDomain(user.id,domain,available);}const items=await read(st=>Object.values(st.managed?.mailboxes||{}).filter(x=>x.userId===user.id).concat(Object.values(st.managed?.mailRoutes||{}).filter(x=>x.userId===user.id)).map(x=>({...x,userId:undefined,target:undefined})));return send(res,200,{items});}
      if(req.method==="GET"&&p==="/api/v1/mail-routes"){
        const user=await auth(req,{}),q=String(u.searchParams.get("q")||"").toLowerCase(),status=String(u.searchParams.get("status")||"");
        await mutate(st=>{for(const x of Object.values(st.managed?.mailRoutes||{})){if(x.userId!==user.id||x.status==="deleted")continue;const asset=domainAsset(st,user.id,x.domain);if(!asset||!asset.giftable||asset.status==="frozen"||asset.status==="reclaimed"||(asset.expiresAt&&Date.parse(asset.expiresAt)<Date.now())){if(x.status!=="frozen")x.statusBeforeFreeze=x.status;x.status="frozen";x.disabledReason="domain_unavailable";x.updatedAt=new Date().toISOString();}else{if(x.expiresAt!==asset.expiresAt)x.expiresAt=asset.expiresAt;if(x.status==="frozen"&&x.disabledReason==="domain_unavailable"){x.status=x.statusBeforeFreeze||"pending_verification";delete x.statusBeforeFreeze;delete x.disabledReason;x.updatedAt=new Date().toISOString();}}}});
        const items=await read(st=>Object.values(st.managed?.mailRoutes||{}).filter(x=>x.userId===user.id&&(!status||x.status===status)&&(!q||(x.address+" "+x.domain+" "+x.target).toLowerCase().includes(q))).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))).map(x=>({...x,displayDomain:domainToUnicode(String(x.domain||"")),displayAddress:String(x.alias||"")+"@"+domainToUnicode(String(x.domain||"")),targetMasked:x.target?String(x.target).slice(0,1)+"•••"+String(x.target).slice(String(x.target).lastIndexOf("@")):""})));
        return send(res,200,{items,total:items.length,mailServiceReady:items.some(x=>x.mailServiceReady),fullMailboxEnabled:emailProvider.getStatus().mailboxEnabled});
      }
      if(req.method==="POST"&&p==="/api/v1/mail-routes"){
        const b=await bodyJson(req),user=await auth(req,b),domain=String(b.domain||"").trim().toLowerCase(),alias=String(b.alias||"").trim().toLowerCase(),target=String(b.target||"").trim().toLowerCase();
        if(!domain||!/^[a-z0-9](?:[a-z0-9._-]{0,30}[a-z0-9])?$/.test(alias)||alias.includes("..")||["admin","postmaster","root","abuse","webmaster","support","hostmaster","mailer-daemon"].includes(alias)||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target))return send(res,400,{code:"INVALID_MAIL_ROUTE",message:"请检查域名、邮箱前缀和转发目标。"});
        const asset=await read(st=>domainAsset(st,user.id,domain));if(!asset||asset.giftable===false||asset.locked||!["active","registered"].includes(asset.status||"active")||(asset.expiresAt&&Date.parse(asset.expiresAt)<Date.now()))return send(res,400,{code:"DOMAIN_NOT_AVAILABLE",message:"该域名不存在、不可用或不属于当前账号。"});
        const idem=String(req.headers["idempotency-key"]||"").trim();if(!/^[A-Za-z0-9_-]{16,128}$/.test(idem))return send(res,400,{code:"IDEMPOTENCY_KEY_REQUIRED"});const prior=await read(st=>{const key=user.id+":mailRoutes:"+idem;const saved=idem&&st.managedKeys?.[key]?st.managed?.mailRoutes?.[st.managedKeys[key]]:null;const existing=Object.values(st.managed?.mailRoutes||{}).find(x=>x.userId===user.id&&x.domain===domain&&x.alias===alias&&x.status!=="deleted");return {saved,existing};});if(prior.saved)return send(res,200,{item:{...prior.saved,target:undefined,targetMasked:target.slice(0,1)+"•••"+target.slice(target.lastIndexOf("@"))},notice:"该转发配置已保存，当前状态以记录为准。"});if(prior.existing)return send(res,409,{code:"MAIL_ALIAS_EXISTS",message:"该域名下的邮箱前缀已存在。"});
        await emailProvider.probe();let providerResult=null;const emailStatus=emailProvider.getStatus();if(!emailStatus.aliasEnabled)return send(res,503,{code:"MAIL_ROUTING_NOT_ENABLED",message:"该域名暂待配置，当前未启用真实转发。"});
        const quotaKey=idem||crypto.randomUUID();const reserved=await mutate(st=>reserveMailQuota(st,user.id,{kind:"alias",capacityBytes:mailQuotaConfig.capacityBytes,key:quotaKey}));
        if(!reserved.ok)return send(res,409,{code:reserved.code,balance:reserved.balance,requiredPoints:reserved.requiredPoints,message:"邮箱资源超出免费额度，请充值或兑换积分后再创建。"});
        try{providerResult=await emailProvider.createAlias(domain,alias,target);}catch(e){await mutate(st=>settleMailQuota(st,user.id,quotaKey,"refunded",e.message));return send(res,e.status||503,{code:"MAIL_PROVIDER_UNAVAILABLE",message:"邮件服务暂时无法创建转发规则，请稍后重试。"});}
        const result=await mutate(st=>{st.managed ||= {};st.managed.mailRoutes ||= {};st.managedKeys ||= {};if(idem){const key=user.id+":mailRoutes:"+idem;if(st.managedKeys[key])return {...st.managed.mailRoutes[st.managedKeys[key]],replayed:true};}const existing=Object.values(st.managed.mailRoutes).find(x=>x.userId===user.id&&x.domain===domain&&x.alias===alias&&x.status!=="deleted");if(existing)return {conflict:true};const now=new Date().toISOString(),item={id:crypto.randomUUID(),userId:user.id,kind:"mailRoutes",domain,alias,address:alias+"@"+domain,target,mode:"forward",status:"pending_verification",dnsStatus:"verification_required",mailServiceReady:Boolean(providerResult?.id&&providerResult?.destinationStatus==='verified'),targetStatus:providerResult?.destinationStatus||'pending_verification',fullMailboxEnabled:false,providerId:providerResult?.id||null,expiresAt:asset.expiresAt||null,createdAt:now,updatedAt:now,fulfillment:providerResult?"provider_rule_created":"alias_config_pending"};st.managed.mailRoutes[item.id]=item;if(idem)st.managedKeys[user.id+":mailRoutes:"+idem]=item.id;settleMailQuota(st,user.id,quotaKey,"committed");return item;});
        if(result.conflict){await mutate(st=>settleMailQuota(st,user.id,quotaKey,"refunded","duplicate"));return send(res,409,{code:"MAIL_ALIAS_EXISTS",message:"该域名下的邮箱前缀已存在。"});}
        return send(res,result.replayed?200:201,{item:{...result,target:undefined,targetMasked:target.slice(0,1)+"•••"+target.slice(target.lastIndexOf("@"))},notice:providerResult?.id?"转发规则已提交，仍需完成解析与投递验证。":"目标邮箱验证尚未完成，系统未创建转发规则。",dns:{status:"verification_required",message:"需完成域名邮件解析验证；当前未执行 DNS 写入。"},fullMailboxEnabled:false});
      }
      if(/^\/api\/v1\/mail-routes\/[A-Za-z0-9-]+$/.test(p)&&(req.method==="PATCH"||req.method==="DELETE")){
        const b=await bodyJson(req),user=await auth(req,b),id=p.split("/").pop();const snapshot=await read(st=>st.managed?.mailRoutes?.[id]||null);if(snapshot&&snapshot.userId===user.id&&req.method==="DELETE"&&snapshot.providerId&&emailProvider.getStatus().aliasEnabled){try{await emailProvider.deleteAlias(snapshot.providerId,{domain:snapshot.domain});}catch{return send(res,503,{code:"MAIL_PROVIDER_UNAVAILABLE",message:"当前无法完成删除，请稍后重试。"});}}
        if(snapshot&&snapshot.userId===user.id&&snapshot.providerId&&emailProvider.getStatus().aliasEnabled&&req.method==="PATCH"){if(b.status==="disabled"){try{await emailProvider.suspendAlias(snapshot.providerId,{domain:snapshot.domain});}catch{return send(res,503,{code:"MAIL_PROVIDER_UNAVAILABLE",message:"当前无法停用转发规则。"});}}else if(b.status==="pending_verification"){try{await emailProvider.resumeAlias(snapshot.providerId,{domain:snapshot.domain});}catch{return send(res,503,{code:"MAIL_PROVIDER_UNAVAILABLE",message:"当前无法启用转发规则。"});}}}
        const item=await mutate(async st=>{const x=st.managed?.mailRoutes?.[id];if(!x||x.userId!==user.id)return null;if(req.method==="DELETE"){x.status="deleted";x.deletedAt=new Date().toISOString();}else if(b.status==="disabled")x.status="disabled";else if(b.status==="pending_verification")x.status="pending_verification";else if(b.target!==undefined){const target=String(b.target||"").trim().toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target))return {invalid:true};if(x.providerId&&emailProvider.getStatus().aliasEnabled){try{await emailProvider.updateAlias(x.providerId,target,{domain:x.domain,address:x.address});}catch{return {providerError:true};}}x.target=target;x.status="pending_verification";x.dnsStatus="verification_required";}else return {invalid:true};x.updatedAt=new Date().toISOString();return {...x,target:undefined};});
        if(!item)return send(res,404,{code:"MAIL_ROUTE_NOT_FOUND"});if(item.invalid)return send(res,400,{code:"INVALID_MAIL_ROUTE_STATUS"});if(item.providerError)return send(res,503,{code:"MAIL_PROVIDER_UNAVAILABLE",message:"邮件服务暂时无法更新转发规则。"});return send(res,200,{item});
      }
      if((req.method==="GET"&&p==="/api/v1/managed")||(req.method==="POST"&&p==="/api/v1/managed")||(req.method==="PUT"&&/^\/api\/v1\/managed\/[A-Za-z0-9-]+$/.test(p))||(req.method==="POST"&&/^\/api\/v1\/managed\/[A-Za-z0-9-]+\/(cancel|retry)$/.test(p))){await auth(req,req.method==="GET"?{}:await bodyJson(req));return send(res,410,{code:"SERVICE_REMOVED",message:"该服务入口已停止提供。"});}
      if (req.method==="POST" && /^\/api\/v1\/orders\/[A-Za-z0-9-]+\/cancel$/.test(p)) {
        const b=await bodyJson(req), user=await auth(req,b), id=p.split("/")[4];
        const item=await mutate(s=>{const o=s.orders[id];if(!o||o.userId!==user.id)return null;if(!["quoted","failed","expired"].includes(o.status))return {conflict:true};o.status="cancelled";o.updatedAt=new Date().toISOString();delete s.domainLocks[o.domain];return o;});
        if(!item)return send(res,404,{code:"ORDER_NOT_FOUND"});
        if(item.conflict)return send(res,409,{code:"ORDER_STATE_CONFLICT"});
        return send(res,200,{order:item});
      }
      if(req.method==="GET"&&p==="/api/v1/domain-gifts/assets"){
        const user=await auth(req,{});let remote=[];
        if(provider.mode==="REAL"&&typeof provider.listDomains==="function"){try{const response=await provider.listDomains(100,0);remote=response.data.items||response.data.domains||[];}catch{remote=[];}}
        const assets=await read(st=>[...Object.values(st.managedDomains||{}).filter(x=>x.userId===user.id).map(x=>({...x,type:"formal"})),...Object.values(st.claims||{}).filter(x=>x.userId===user.id&&x.status!=="reclaimed").map(x=>({...x,type:"secondary"}))].filter(x=>x.source!=="admin_preseed").map(x=>{
          const item=domainAsset(st,user.id,String(x.domain||""))||x,info=remote.find(y=>String(y.domain||y.name||"").toLowerCase()===String(x.domain||"").toLowerCase())||null;
          const statuses=(info&&(info.eppStatuses||info.statuses)||[]).map(v=>String(typeof v==="string"?v:v.status||v.name||""));
          const remoteLocked=Boolean(info&&(info.isLocked||info.transferLock)||statuses.some(v=>/clientTransferProhibited|transfer.?prohibited/i.test(v)));
          const expiry=(info&&(info.expiresAt||info.expirationDate||info.expires))||item.expiresAt||null,expiryMs=expiry?(typeof expiry==="number"?expiry:Date.parse(expiry)):null,expired=Boolean(expiryMs&&expiryMs<Date.now()),restricted=statuses.some(v=>/clientHold|serverHold|pendingDelete|redemptionPeriod/i.test(v))||expired;
          const locked=Boolean(item.locked||remoteLocked),status=expired?"expired":restricted?"restricted":item.status;
          const giftable=item.giftable&&!locked&&!restricted;
          return {...item,displayDomain:domainToUnicode(String(item.domain||"")),status,locked,giftable,reason:locked?"域名转移锁已开启":expired?"域名已到期":restricted?"域名当前状态受限":item.reason||"" ,expiresAt:expiry,daysRemaining:expiryMs?Math.ceil((expiryMs-Date.now())/86400000):null};
        }));
        return send(res,200,{domains:assets,total:assets.length});
      }
      if(req.method==="GET"&&p==="/api/v1/domain-gifts/recipient"){
        const user=await auth(req,{}),id=String(u.searchParams.get("id")||"").trim();
        if(!/^\d{4,20}$/.test(id))return send(res,400,{code:"INVALID_RECIPIENT_ID",message:"请输入有效的数字用户编号。"});
        if(id===user.id)return send(res,400,{code:"SELF_GIFT_NOT_ALLOWED",message:"不能将域名赠送给自己。"});
        const profile=await read(st=>{const x=st.users[id];return x?{id,name:String(x.name||x.firstName||"").slice(0,80),username:String(x.username||"").slice(0,64),isBot:Boolean(x.isBot),lastGroupStatus:x.lastGroupStatus||"",accountStatus:x.accountStatus||"active"}:null;});
        if(!profile)return send(res,404,{code:"RECIPIENT_NOT_FOUND",message:"未找到有效的 QT DNS 用户，请确认编号后重试。"});
        if(profile.isBot||profile.accountStatus!=="active"||["left","kicked"].includes(profile.lastGroupStatus))return send(res,409,{code:"RECIPIENT_UNAVAILABLE",message:"该账号当前无法接收域名。"});
        return send(res,200,{recipient:{id,name:profile.name||"QT DNS 用户",username:profile.username,status:"正常"}});
      }
      if(req.method==="GET"&&p==="/api/v1/domain-gifts"){
        const user=await auth(req,{}),q=String(u.searchParams.get("q")||"").toLowerCase(),status=String(u.searchParams.get("status")||"");
        await mutate(st=>{for(const item of Object.values(st.domainGifts||{}))if(item.status==="pending_confirmation"&&item.expiresAt&&Date.now()>Date.parse(item.expiresAt)){item.status="expired";item.updatedAt=new Date().toISOString();}for(const item of Object.values(st.domainGiftLinks||{}))if(item.status==="active"&&Date.now()>Date.parse(item.expiresAt)){item.status="expired";item.updatedAt=new Date().toISOString();}});
        const items=await read(st=>[...Object.values(st.domainGifts||{}),...Object.values(st.domainTransferRecords||{}).filter(x=>x.userId===user.id).map(x=>({...x,role:"sender",type:"formal",action:"transfer_out"}))].filter(x=>x.senderId===user.id||x.recipientId===user.id||x.userId===user.id).filter(x=>(!status||x.status===status)&&(!q||(x.domain+" "+x.note+" "+x.recipientId+" "+x.senderId).toLowerCase().includes(q))).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))).map(x=>({...x,role:x.userId===user.id||x.senderId===user.id?"sender":"recipient"})));
        const links=await read(st=>Object.values(st.domainGiftLinks||{}).filter(x=>x.ownerId===user.id).map(x=>({...x,tokenHash:undefined,token:undefined})));
        return send(res,200,{items,links});
      }
      if(req.method==="POST"&&p==="/api/v1/domain-gifts"){
        const b=await bodyJson(req),user=await auth(req,b),domain=String(b.domain||"").trim().toLowerCase(),recipientId=String(b.recipientId||"").trim(),note=String(b.note||"").trim().slice(0,200),key=String(req.headers["idempotency-key"]||b.idempotencyKey||"");
        if(!DOMAIN_RE.test(domain)||!/^\d{4,20}$/.test(recipientId)||!key||key.length>128)return send(res,400,{code:"INVALID_GIFT_REQUEST",message:"请检查域名、接收方编号和提交信息。"});
        if(recipientId===user.id)return send(res,400,{code:"SELF_GIFT_NOT_ALLOWED",message:"不能将域名赠送给自己。"});
        const preflight=await currentGiftAsset(user.id,domain);if(preflight&&!preflight.giftable)return send(res,409,{code:"DOMAIN_NOT_GIFTABLE",message:preflight.reason||"域名当前不可办理。"});if(!preflight)return send(res,404,{code:"DOMAIN_NOT_OWNED",message:"未找到你名下的该域名。"});
        const result=await mutate(st=>{
          st.domainGifts||={};st.domainGiftKeys||={};const prior=st.domainGiftKeys[user.id+":"+key];if(prior){const old=st.domainGifts[prior];return old&&old.senderId===user.id?{...old,replayed:true}:{conflict:true};}
          const asset=domainAsset(st,user.id,domain);if(!asset)return {missing:true};if(!asset.giftable)return {blocked:true,reason:asset.reason};
          const recipient=st.users[recipientId];if(!recipient||recipient.isBot||recipient.accountStatus&&recipient.accountStatus!=="active"||["left","kicked"].includes(recipient.lastGroupStatus))return {recipientInvalid:true};
          const pending=Object.values(st.domainGifts).find(x=>x.domain===domain&&["pending_confirmation","pending_review"].includes(x.status));if(pending)return {pending:true};
          const item={id:crypto.randomUUID(),domain,type:asset.type,senderId:user.id,recipientId,note,status:"pending_confirmation",createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),expiresAt:new Date(Date.now()+7*86400000).toISOString()};st.domainGifts[item.id]=item;st.domainGiftKeys[user.id+":"+key]=item.id;return item;
        });
        if(result.conflict)return send(res,409,{code:"IDEMPOTENCY_CONFLICT"});if(result.missing)return send(res,404,{code:"DOMAIN_NOT_OWNED",message:"未找到你名下的该域名。"});if(result.blocked)return send(res,409,{code:"DOMAIN_NOT_GIFTABLE",message:result.reason});if(result.recipientInvalid)return send(res,404,{code:"RECIPIENT_UNAVAILABLE",message:"接收方账号不存在或当前状态不可接收。"});if(result.pending)return send(res,409,{code:"GIFT_ALREADY_PENDING",message:"该域名已有待处理申请。"});
        await queueNotice(recipientId,"你收到一份域名赠送申请："+domain+"。请进入 QT DNS 的域名赠送页面确认。");return send(res,result.replayed?200:201,{item:result});
      }
      if(req.method==="POST"&&p.startsWith("/api/v1/domain-gifts/")&&["accept","reject","cancel"].includes(p.split("/")[5])&&/^[A-Za-z0-9-]+$/.test(p.split("/")[4])){
        const b=await bodyJson(req),user=await auth(req,b),parts=p.split("/"),id=parts[4],action=parts[5];
        if(action==="accept"){
          const gate=await requireMembership(user);if(gate)return send(res,403,gate);
          const snapshot=await read(st=>st.domainGifts?.[id]||null);if(snapshot){const preflight=await currentGiftAsset(snapshot.senderId,snapshot.domain);if(!preflight||!preflight.giftable)return send(res,409,{code:"DOMAIN_STATE_CHANGED",message:preflight?.reason||"域名状态已变化，请刷新列表。"});}
        }
        const result=await mutate(st=>{const item=st.domainGifts?.[id];if(!item)return {missing:true};if(item.status!=="pending_confirmation")return {conflict:true};if(action==="cancel"&&item.senderId!==user.id)return {forbidden:true};if((action==="accept"||action==="reject")&&item.recipientId!==user.id)return {forbidden:true};
          if(action==="cancel"){item.status="cancelled";item.cancelledAt=new Date().toISOString();}
          else if(action==="reject"){item.status="rejected";item.rejectedAt=new Date().toISOString();}
          else {const asset=domainAsset(st,item.senderId,item.domain);if(!asset||!asset.giftable)return {assetChanged:true};const source=asset.type==="secondary"?st.claims[item.domain]:st.managedDomains[item.domain];source.userId=user.id;source.updatedAt=new Date().toISOString();source.transferredFrom=item.senderId;item.status="completed";item.completedAt=new Date().toISOString();}
          item.updatedAt=new Date().toISOString();return item;});
        if(result.missing)return send(res,404,{code:"GIFT_NOT_FOUND"});if(result.conflict)return send(res,409,{code:"GIFT_STATE_CONFLICT"});if(result.forbidden)return send(res,403,{code:"GIFT_ACTION_FORBIDDEN"});if(result.assetChanged)return send(res,409,{code:"DOMAIN_STATE_CHANGED",message:"域名状态已变化，请刷新列表。"});
        if(action==="accept")await queueNotice(result.senderId,"域名赠送已被接收："+result.domain+"。");if(action==="reject")await queueNotice(result.senderId,"域名赠送申请已被拒绝："+result.domain+"。");return send(res,200,{item:result});
      }
      if(req.method==="POST"&&p==="/api/v1/domain-gifts/links"){
        const b=await bodyJson(req),user=await auth(req,b),domain=String(b.domain||"").trim().toLowerCase(),hours=Math.max(1,Math.min(168,Number(b.validHours)||24));
        const preflight=await currentGiftAsset(user.id,domain);if(!preflight||!preflight.giftable)return send(res,409,{code:"DOMAIN_NOT_GIFTABLE",message:preflight?.reason||"该域名当前不可生成领取链接。"});
        const created=await mutate(st=>{const asset=domainAsset(st,user.id,domain);if(!asset||!asset.giftable)return {blocked:true};const raw=crypto.randomBytes(24).toString("base64url"),hash=crypto.createHash("sha256").update(raw).digest("hex"),item={id:crypto.randomUUID(),ownerId:user.id,domain,type:asset.type,tokenHash:hash,tokenHint:raw.slice(0,4)+"••••",status:"active",maxUses:1,uses:0,createdAt:new Date().toISOString(),expiresAt:new Date(Date.now()+hours*3600000).toISOString()};st.domainGiftLinks||={};st.domainGiftLinks[item.id]=item;return {item,token:raw};});
        if(created.blocked)return send(res,409,{code:"DOMAIN_NOT_GIFTABLE",message:"该域名当前不可生成领取链接。"});const base=String(env.QTDNS_PUBLIC_URL||"https://dns.lynli.me");return send(res,201,{link:{id:created.item.id,domain:created.item.domain,type:created.item.type,expiresAt:created.item.expiresAt,maxUses:1,token:created.token,url:base+"/?gift="+encodeURIComponent(created.token)}});
      }
      if(req.method==="POST"&&p==="/api/v1/domain-gifts/claim"){
        const b=await bodyJson(req),user=await auth(req,b),token=String(b.token||"").trim(),hash=crypto.createHash("sha256").update(token).digest("hex");if(!token||token.length>128)return send(res,400,{code:"INVALID_GIFT_TOKEN"});const gate=await requireMembership(user);if(gate)return send(res,403,gate);
        const linkSnapshot=await read(st=>Object.values(st.domainGiftLinks||{}).find(x=>x.tokenHash===hash&&x.status==="active")||null);if(linkSnapshot){const preflight=await currentGiftAsset(linkSnapshot.ownerId,linkSnapshot.domain);if(!preflight||!preflight.giftable)return send(res,409,{code:"DOMAIN_STATE_CHANGED",message:preflight?.reason||"域名状态已变化，暂时无法领取。"});}
        const result=await mutate(st=>{const item=Object.values(st.domainGiftLinks||{}).find(x=>x.tokenHash===hash);if(!item||item.status!=="active"||item.uses>=item.maxUses||Date.now()>Date.parse(item.expiresAt))return {invalid:true};if(item.ownerId===user.id)return {self:true};const asset=domainAsset(st,item.ownerId,item.domain);if(!asset||!asset.giftable)return {assetChanged:true};const source=asset.type==="secondary"?st.claims[item.domain]:st.managedDomains[item.domain];source.userId=user.id;source.updatedAt=new Date().toISOString();source.transferredFrom=item.ownerId;item.uses=1;item.status="claimed";item.claimedBy=user.id;item.claimedAt=new Date().toISOString();return {domain:item.domain,type:item.type,ownerId:user.id};});
        if(result.invalid)return send(res,410,{code:"GIFT_LINK_EXPIRED",message:"领取链接已失效或已被使用。"});if(result.self)return send(res,409,{code:"GIFT_SELF_CLAIM",message:"不能领取自己创建的链接。"});if(result.assetChanged)return send(res,409,{code:"DOMAIN_STATE_CHANGED",message:"域名状态已变化，暂时无法领取。"});return send(res,200,{claimed:true,item:result});
      }
      if(req.method==="POST"&&p==="/api/v1/domain-gifts/links/revoke"){
        const b=await bodyJson(req),user=await auth(req,b),id=String(b.id||"");const ok=await mutate(st=>{const item=st.domainGiftLinks?.[id];if(!item||item.ownerId!==user.id||item.status!=="active")return false;item.status="revoked";item.revokedAt=new Date().toISOString();return true;});return ok?send(res,200,{revoked:true}):send(res,404,{code:"GIFT_LINK_NOT_FOUND"});
      }

      if(p==="/api/v1/domain-transfers/in"&&req.method==="POST"){
        const b=await bodyJson(req),user=await auth(req,b);
        const raw=String(b.domain||"").trim().replace(/^https?:\/\//i,"").replace(/^www\./i,"").split(/[/?#]/)[0].replace(/\.$/,"");
        const domain=domainToASCII(raw).toLowerCase();
        if(!domain||!DOMAIN_RE.test(domain))return send(res,400,{code:"INVALID_TRANSFER_DOMAIN",message:"域名格式不正确，请输入完整正式域名。"});
        const pools=await enabledPoolSuffixes();
        if(pools.some(suffix=>domain.endsWith(suffix)))return send(res,400,{code:"SECONDARY_DOMAIN_NOT_SUPPORTED",message:"仅支持正式顶级域名转入。"});
        const code=String(b.authCode||"").trim();
        if(code.length<1||code.length>50||!/^[\x21-\x7e]+$/.test(code))return send(res,400,{code:"INVALID_TRANSFER_CODE",message:"转移码格式不正确，请检查后重试。"});
        const years=Number(b.years||1);
        if(years!==1)return send(res,400,{code:"INVALID_TRANSFER_YEARS",message:"请选择有效的转入年限。"});
        const details=String(b.details||"").trim().slice(0,500);
        const idem=String(req.headers["idempotency-key"]||"").trim().slice(0,128);
        const secret=String(env.QTDNS_TRANSFER_ENCRYPTION_SECRET||env.QTDNS_WEBHOOK_SECRET||webhookSecret||botToken||"");
        if(!secret)return send(res,503,{code:"TRANSFER_STORAGE_UNAVAILABLE",message:"当前暂无法安全受理，请稍后重试。"});
        const key=crypto.createHash("sha256").update("qtdns-domain-transfer-v1:").update(secret).digest();
        const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv("aes-256-gcm",key,iv);
        const encrypted=Buffer.concat([cipher.update(code,"utf8"),cipher.final()]);
        const createdAt=new Date().toISOString();
        const record={id:crypto.randomUUID(),userId:String(user.id),direction:"in",domain,years,details,maskedAuthCode:code.length>8?code.slice(0,2)+"••••"+code.slice(-2):"••••••",authCodeCiphertext:encrypted.toString("base64"),authCodeIv:iv.toString("base64"),authCodeTag:cipher.getAuthTag().toString("base64"),status:"pending_review",fulfillment:realTransferEnabled?"provider_queue":"provider_disabled",idempotencyKey:idem||null,createdAt,updatedAt:createdAt,estimatedCompletion:"通常需等待数天，具体进度以系统记录为准"};
        const result=await mutate(st=>{
          st.domainTransferRecords||={};
          if(idem){const old=Object.values(st.domainTransferRecords).find(x=>x.userId===String(user.id)&&x.direction==="in"&&x.idempotencyKey===idem);if(old)return {item:old,duplicate:true};}
          const active=Object.values(st.domainTransferRecords).find(x=>x.direction==="in"&&x.domain===domain&&["pending_review","submitting","transferring"].includes(x.status));
          if(active)return {active:true};
          st.domainTransferRecords[record.id]=record;return {item:record,duplicate:false};
        });
        if(result.active)return send(res,409,{code:"TRANSFER_ALREADY_IN_PROGRESS",message:"该域名已有转入申请正在处理中，请在申请记录中查看进度。"});
        const item=result.item;
        return send(res,result.duplicate?200:202,{item:{id:item.id,domain:item.domain,years:item.years,maskedAuthCode:item.maskedAuthCode,status:item.status,createdAt:item.createdAt,updatedAt:item.updatedAt,estimatedCompletion:item.estimatedCompletion},notice:realTransferEnabled?"申请已受理，系统正在提交转入申请并自动同步状态。":"申请已安全保存；自动转入办理当前未开启，暂不提交转入申请。"});
      }
      if(p==="/api/v1/domain-transfers/in/quote"&&req.method==="GET"){
        await auth(req,{});
        const raw=String(u.searchParams.get("domain")||"").trim(),domain=domainToASCII(raw).toLowerCase();
        if(!domain||!DOMAIN_RE.test(domain))return send(res,400,{code:"INVALID_TRANSFER_DOMAIN",message:"域名格式不正确。"});
        const pools=await enabledPoolSuffixes();if(pools.some(suffix=>domain.endsWith(suffix)))return send(res,400,{code:"SECONDARY_DOMAIN_NOT_SUPPORTED",message:"仅支持正式顶级域名转入。"});
        if(provider.mode!=="REAL"||typeof provider.getTransferPrice!=="function")return send(res,503,{code:"TRANSFER_QUOTE_UNAVAILABLE",message:"当前暂不可读取实时转入报价。"});
        try{const quote=await provider.getTransferPrice(domain);return send(res,200,{domain,quote:{amount:quote.amount,currency:quote.currency,years:quote.years||1,priceClass:quote.priceClass||"standard"}});}
        catch(error){const status=Number(error.status)||0;if(status===401||status===403||status===429||status>=500)console.warn("[domain-transfer] quote unavailable",{status,domain,code:String(error.message||"REQUEST_FAILED").slice(0,48)});return send(res,503,{code:"TRANSFER_QUOTE_UNAVAILABLE",message:"当前暂不可读取实时转入报价，请稍后重试。"});}
      }
      if(p==="/api/v1/domain-transfers/in"&&req.method==="GET"){
        const user=await auth(req,{}),q=String(u.searchParams.get("q")||"").trim().toLowerCase(),status=String(u.searchParams.get("status")||"");
        const items=await read(st=>Object.values(st.domainTransferRecords||{}).filter(x=>x.direction==="in"&&x.userId===String(user.id)).filter(x=>(!status||x.status===status)&&(!q||(x.domain+" "+x.id).toLowerCase().includes(q))).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))).map(x=>({id:x.id,domain:x.domain,years:x.years,details:x.details,maskedAuthCode:x.maskedAuthCode,status:x.status,createdAt:x.createdAt,updatedAt:x.updatedAt,estimatedCompletion:x.estimatedCompletion,failReason:x.failReason||null})));
        return send(res,200,{items,total:items.length});
      }
      const transferMatch=p.match(/^\/api\/v1\/domain-transfers\/in\/([a-f0-9-]+)(?:\/(cancel|retry))?$/i);
      if(transferMatch){
        const user=await auth(req,{}),id=transferMatch[1],action=transferMatch[2]||"detail";
        if(req.method==="GET"&&action==="detail"){
          const item=await read(st=>st.domainTransferRecords?.[id]);
          if(!item||item.direction!=="in"||item.userId!==String(user.id))return send(res,404,{code:"TRANSFER_NOT_FOUND",message:"未找到该申请记录。"});
          return send(res,200,{item:{id:item.id,domain:item.domain,years:item.years,maskedAuthCode:item.maskedAuthCode,status:item.status,createdAt:item.createdAt,updatedAt:item.updatedAt,estimatedCompletion:item.estimatedCompletion,failReason:item.failReason||null}});
        }
        if(req.method==="POST"&&action==="cancel"){
          const changed=await mutate(st=>{const item=st.domainTransferRecords?.[id];if(!item||item.direction!=="in"||item.userId!==String(user.id))return "missing";if(item.status!=="pending_review"||item.operationId)return "closed";item.status="cancelled";item.updatedAt=new Date().toISOString();return "ok";});
          if(changed==="missing")return send(res,404,{code:"TRANSFER_NOT_FOUND",message:"未找到该申请记录。"});
          if(changed==="closed")return send(res,409,{code:"TRANSFER_NOT_CANCELLABLE",message:"当前申请状态不可撤销。"});
          return send(res,200,{cancelled:true});
        }
        if(req.method==="POST"&&action==="retry"){
          const retryBody=await bodyJson(req),replacement=String(retryBody.authCode||"").trim();
          if(replacement&&(replacement.length>50||!/^[\x21-\x7e]+$/.test(replacement)))return send(res,400,{code:"INVALID_TRANSFER_CODE",message:"转移码格式不正确，请检查后重试。"});
          let replacementCipher=null;
          if(replacement){const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv("aes-256-gcm",transferEncryptionKey(),iv),encrypted=Buffer.concat([cipher.update(replacement,"utf8"),cipher.final()]);replacementCipher={authCodeCiphertext:encrypted.toString("base64"),authCodeIv:iv.toString("base64"),authCodeTag:cipher.getAuthTag().toString("base64"),maskedAuthCode:replacement.length>8?replacement.slice(0,2)+"••••"+replacement.slice(-2):"••••••"};}
          const next=await mutate(st=>{const old=st.domainTransferRecords?.[id];if(!old||old.direction!=="in"||old.userId!==String(user.id))return {error:"missing"};if(!["failed","cancelled"].includes(old.status)||(!old.authCodeCiphertext&&!replacementCipher))return {error:"closed"};const active=Object.values(st.domainTransferRecords||{}).find(x=>x.direction==="in"&&x.domain===old.domain&&["pending_review","submitting","transferring"].includes(x.status));if(active)return {error:"active"};const item={...old,...(replacementCipher||{}),id:crypto.randomUUID(),status:"pending_review",fulfillment:realTransferEnabled?"provider_queue":"provider_disabled",createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),idempotencyKey:null,failReason:null};delete item.operationId;delete item.nextPollAt;delete item.nextAttemptAt;delete item.submissionStartedAt;st.domainTransferRecords[item.id]=item;return {item};});
          if(next.error==="missing")return send(res,404,{code:"TRANSFER_NOT_FOUND",message:"未找到该申请记录。"});
          if(next.error==="active")return send(res,409,{code:"TRANSFER_ALREADY_IN_PROGRESS",message:"该域名已有申请正在处理中。"});
          if(next.error)return send(res,409,{code:"TRANSFER_NOT_RETRYABLE",message:"当前申请暂不可重新提交，请重新填写转移码。"});
          const x=next.item;return send(res,202,{item:{id:x.id,domain:x.domain,years:x.years,maskedAuthCode:x.maskedAuthCode,status:x.status,createdAt:x.createdAt,updatedAt:x.updatedAt},notice:"已重新提交，当前状态为待处理。"});
        }
        return send(res,405,{code:"METHOD_NOT_ALLOWED"});
      }

      if(req.method==="POST"&&p==="/api/v1/domain-transfers/auth-code"){
        const b=await bodyJson(req),user=await auth(req,b),domain=String(b.domain||"").trim().toLowerCase();if(!DOMAIN_RE.test(domain))return send(res,400,{code:"INVALID_DOMAIN"});
        const asset=await read(st=>domainAsset(st,user.id,domain));if(!asset||asset.type!=="formal")return send(res,403,{code:"FORMAL_DOMAIN_REQUIRED",message:"仅本人名下的正式域名支持此操作。"});if(!asset.giftable)return send(res,409,{code:"DOMAIN_NOT_TRANSFERABLE",message:asset.reason||"域名当前不可转出。"});
        if(provider.mode!=="REAL"||typeof provider.getDomainAuthCode!=="function"||typeof provider.getDomainInfo!=="function")return send(res,503,{code:"TRANSFER_SERVICE_UNAVAILABLE",message:"当前服务暂不可用，请稍后重试。"});
        try{const info=(await provider.getDomainInfo(domain)).data||{},statuses=(info.eppStatuses||info.statuses||[]).map(x=>String(typeof x==="string"?x:x.status||x.name||""));const locked=Boolean(info.isLocked||info.transferLock||statuses.some(x=>/clientTransferProhibited|transfer.?prohibited/i.test(x))),expiry=info.expiresAt||info.expirationDate||info.expires,expired=Boolean(expiry&&Date.parse(expiry)<Date.now()),restricted=statuses.some(x=>/clientHold|serverHold|pendingDelete|redemptionPeriod/i.test(x));if(locked||expired||restricted)return send(res,409,{code:"DOMAIN_NOT_TRANSFERABLE",message:locked?"请先解除域名转移锁后再申请。":"当前域名状态暂不满足转出条件。"});const authData=(await provider.getDomainAuthCode(domain)).data||{};const code=String(authData.authCode||authData.code||"");if(!code)return send(res,503,{code:"TRANSFER_SERVICE_UNAVAILABLE",message:"当前服务暂不可用，请稍后重试。"});const record={id:crypto.randomUUID(),userId:user.id,domain,maskedAuthCode:code.length>8?code.slice(0,3)+"••••"+code.slice(-3):"••••••",status:"transfer_code_issued",createdAt:new Date().toISOString(),expiresAt:authData.expires||authData.expiresAt||null};await mutate(st=>{st.domainTransferRecords||={};st.domainTransferRecords[record.id]=record;});return send(res,200,{item:record,authCode:code,expiresAt:record.expiresAt});}catch(error){if(Number(error.status)===401||Number(error.status)===403||Number(error.status)===404||Number(error.status)>=500)return send(res,503,{code:"TRANSFER_SERVICE_UNAVAILABLE",message:"当前服务暂不可用，请稍后重试。"});return send(res,503,{code:"TRANSFER_SERVICE_UNAVAILABLE",message:"当前服务暂不可用，请稍后重试。"});}
      }
      if(req.method==="POST"&&/^\/api\/v1\/domains\/[^/]+\/actions$/.test(p)){await auth(req,await bodyJson(req));return send(res,410,{code:"SERVICE_REMOVED",message:"该申请入口已停止提供。"});}

      if (req.method==="POST" && p==="/api/v1/notifications/test") {
        const b=await bodyJson(req), user=await auth(req,b);
        await queueNotice(user.id,"QT DNS 通知通道测试成功。");
        return send(res,202,{queued:true});
      }
      if (req.method==="GET" && p==="/api/v1/notifications") {
        const user=await auth(req,{}), items=await read(s=>s.notifications.filter(x=>x.userId===user.id&&!/(?:VPS|VPN|托管|代理)/i.test(String(x.text||""))).map(({id,text,status,attempts,createdAt})=>({id,text,status,attempts,createdAt})));
        return send(res,200,{items,total:items.length});
      }
      return send(res,404,{code:"NOT_FOUND"});
    } catch(e) {
      const msg=String(e&&e.message||"");if(msg.startsWith("MONITOR_")){const map={MONITOR_URL_INVALID:[400,"监控地址格式不正确。"],MONITOR_TARGET_BLOCKED:[403,"该地址不允许监控。"],MONITOR_INTERVAL_INVALID:[400,"检测频率无效。"],MONITOR_CONFIG_INVALID:[400,"监控类型或通知方式无效。"],MONITOR_FAILURE_THRESHOLD_INVALID:[400,"连续失败触发次数无效。"],MONITOR_SSL_REQUIRES_HTTPS:[400,"SSL 证书监控必须使用 HTTPS 地址。"],MONITOR_PAUSED:[409,"此监控已暂停，请先启用后再检测。"],MONITOR_NOT_FOUND:[404,"未找到监控记录。"]};const v=map[msg]||[400,"监控规则未创建，请检查填写内容。"] ;return send(res,v[0],{code:msg,message:v[1]});}if(msg.startsWith("SITE_")||msg.startsWith("ARCHIVE_")||msg.startsWith("REPOSITORY_")||msg==="BRANCH_INVALID")return send(res,(["SITE_QUOTA_EXCEEDED","SITE_FILE_TOO_LARGE","SITE_FILE_COUNT_EXCEEDED"].includes(msg))?413:400,{code:msg,message:siteManager.publicError(msg)});const safe=(/^(SPACESHIP_|DOMAIN_|CONTACT_|REAL_|INVALID_OPERATION|OPERATION_)/.test(msg)||Number(e.status)>=500)?publicProviderError(e):{code:/^[A-Z0-9_]{1,64}$/.test(msg)?msg:"REQUEST_FAILED",message:Number(e.status)===401?"请重新登录后重试。":Number(e.status)===403?"当前账号暂不具备此操作权限。":"请求未完成，请检查填写内容后重试。"};
      return send(res,Number(e.status)||500,safe);
    }
  }
  const server=http.createServer((req,res)=>{route(req,res).catch(()=>send(res,500,{code:"INTERNAL_ERROR"}));});
  const monitorWorker=setInterval(()=>{monitorManager.runDue().catch(()=>{});monitoringControls.runDue().catch(()=>{});},60000);monitorWorker.unref?.();
  const storageExpiryWorker=setInterval(()=>storageService.sweepExpirations().catch(()=>{}),60000);storageExpiryWorker.unref?.();
  const serverExpiryWorker=setInterval(()=>serverService.sweepExpirations().catch(()=>{}),60000);serverExpiryWorker.unref?.();
  const sslRenewWorker=setInterval(()=>{if(String(env.ENABLE_REAL_SSL_ISSUANCE||"false")==="true"&&sslProvider.ready)sslProvider.renewCertificates().catch(()=>{});},24*60*60*1000);sslRenewWorker.unref?.();
  const mailCleanupWorker=setInterval(()=>mailService.cleanup().catch(()=>{}),60*60*1000);mailCleanupWorker.unref?.();
  server.on("close",()=>{clearInterval(mailCleanupWorker);clearInterval(serverExpiryWorker);clearInterval(storageExpiryWorker);clearInterval(sslRenewWorker);clearInterval(monitorWorker);if(worker)clearInterval(worker);if(transferWorker)clearInterval(transferWorker);if(recoveryWorker)clearInterval(recoveryWorker);if(membershipWorker)clearInterval(membershipWorker);if(inviteWorker)clearInterval(inviteWorker);if(mailQuotaWorker)clearInterval(mailQuotaWorker);if(domainExpiryEmailWorker)clearInterval(domainExpiryEmailWorker);});
  server.locals={provider,storageAdvanced,hostMetrics,monitoringControls,notifyWorker,recoverPendingOrders,processDomainTransfers,realTransferEnabled,sweepClaimMembership,sweepMailQuotaExpirations,sweepDomainExpiryEmails,sendPurchaseEmail,transactionalMail,handleBotUpdate,creditInviteCashback,sweepInviteSettlements,revokeInviteRewards,mutate,creditPoints:async(userId,amount,reason,key)=>mutate(st=>awardPoints(st,userId,amount,reason,key)),dataFile,pointsCatalogFile,siteManager,siteAiService,monitorManager,aiService,sslProvider,sslStagingProvider,storageService,serverService,mailService};
  return server;
}
if(require.main===module){
  const port=Number(process.env.PORT||3210);
  const allowedOrigins=String(process.env.QTDNS_ALLOWED_ORIGINS||"").split(",").map(x=>x.trim()).filter(Boolean);
  createApiServer({allowedOrigins}).listen(port,"127.0.0.1",()=>process.stdout.write("QTDNS API listening\n"));
}
module.exports={createApiServer,verifyInitData,normalizeSuffix,validRecord,GROUPS};
