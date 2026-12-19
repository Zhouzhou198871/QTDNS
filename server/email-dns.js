'use strict';
const dns=require('node:dns').promises;
const MANAGED='QT DNS managed email record';
const CLOUD_DOMAINS=new Set(['shuji.cc.cd','xiaochu.de5.net','mtproxy.de5.net']);
const MANUAL_DOMAINS=new Set(['lynli.kz.ci','socks5.kz.ci','lynli.de5.net']);
class CloudDns {
  constructor(env={},fetchImpl=fetch){
    this.env=env;this.fetch=fetchImpl;this.token=String(env.CLOUDFLARE_API_TOKEN||'');
    this.accountId=String(env.CLOUDFLARE_ACCOUNT_ID||'');this.enabled=String(env.ENABLE_REAL_DNS_WRITE||'false')==='true';
    this.routingEnabled=String(env.CLOUDFLARE_EMAIL_ROUTING_ENABLED||'false')==='true';this.zoneMap={};
    try{this.zoneMap=JSON.parse(env.CLOUDFLARE_ZONE_MAP||'{}');}catch{this.zoneMap={};}
  }
  async call(path,method='GET',body){
    if(!this.token)throw Object.assign(new Error('DNS_PROVIDER_NOT_CONFIGURED'),{status:503});
    const r=await this.fetch('https://api.cloudflare.com/client/v4'+path,{method,headers:{authorization:'Bearer '+this.token,'content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
    const j=await r.json().catch(()=>({}));if(!r.ok||j.success!==true)throw Object.assign(new Error('DNS_PROVIDER_REQUEST_FAILED'),{status:r.status||502,providerErrors:(j.errors||[]).map(x=>x.code)});
    return j.result;
  }
  async verifyToken(){if(!this.token)return false;try{const r=await this.fetch('https://api.cloudflare.com/client/v4/user/tokens/verify',{headers:{authorization:'Bearer '+this.token},signal:AbortSignal.timeout(4000)});const j=await r.json().catch(()=>({}));return r.ok&&j.success===true&&j.result?.status==='active';}catch{return false;}}
  async verifyRoutingAccess(domain){
    if(!this.token||!this.accountId||!await this.verifyToken())return false;
    try{const key=domain||Object.keys(this.zoneMap)[0]||[...CLOUD_DOMAINS][0],id=await this.zone(key);await this.call('/zones/'+id+'/email/routing/rules?per_page=1');const settings=await this.call('/zones/'+id+'/email/routing');return settings?.enabled===true&&settings?.status==='ready'||this.enabled;}catch{return false;}
  }
  async zone(domain){
    const key=String(domain||'').toLowerCase();let id=this.zoneMap[key];
    if(!id){const account=this.accountId?'&account.id='+encodeURIComponent(this.accountId):'';const zones=await this.call('/zones?name='+encodeURIComponent(key)+account);id=(zones||[]).find(x=>x.name===key)?.id;}
    if(!id)throw Object.assign(new Error('DNS_ZONE_NOT_FOUND'),{status:404});return id;
  }
  async list(domain){const id=await this.zone(domain),rows=await this.call('/zones/'+id+'/dns_records?per_page=500');return {zoneId:id,records:rows||[]};}
  async routingDns(domain){const id=await this.zone(domain);const rows=await this.call('/zones/'+id+'/email/routing/dns');return Array.isArray(rows)?rows:[];}
  async routingSettings(domain){const id=await this.zone(domain);return this.call('/zones/'+id+'/email/routing');}
  async sendingDns(domain){const id=await this.zone(domain),rows=await this.call('/zones/'+id+'/email/sending/subdomains?per_page=100'),list=Array.isArray(rows)?rows:[];const out=[];for(const item of list){if(!item.id)continue;try{const records=await this.call('/zones/'+id+'/email/sending/subdomains/'+item.id+'/dns');for(const r of records||[])out.push({...r,sendingSubdomain:item.name||item.subdomain||''});}catch{}}return out;}
  async listDestinations(){
    if(!this.accountId)throw Object.assign(new Error('EMAIL_ACCOUNT_ID_MISSING'),{status:503});
    const rows=await this.call('/accounts/'+encodeURIComponent(this.accountId)+'/email/routing/addresses?per_page=100');
    return Array.isArray(rows)?rows:[];
  }
  async ensureDestination(target){
    const email=String(target||'').trim().toLowerCase();const rows=await this.listDestinations();
    const found=rows.find(x=>String(x.email||'').toLowerCase()===email);
    if(found)return {id:found.id,email,verified:Boolean(found.verified),status:found.verified?'verified':'pending_verification',existing:true};
    const created=await this.call('/accounts/'+encodeURIComponent(this.accountId)+'/email/routing/addresses','POST',{email});
    return {id:created.id,email,verified:Boolean(created.verified),status:created.verified?'verified':'pending_verification',verificationSent:true};
  }
  async permissions(){
    const checks={tokenConfigured:Boolean(this.token),accountConfigured:Boolean(this.accountId),tokenActive:false,zoneDnsRead:false,emailRoutingRead:false,destinationAddressRead:false,workersRead:null,d1Read:null,r2Read:null};
    const missing=[];
    if(!this.token)return {checks,missing:['CLOUDFLARE_API_TOKEN','CLOUDFLARE_ACCOUNT_ID'],requiredEditScopes:['Zone:DNS:Edit','Zone:Email Routing Rules:Edit','Email Routing Addresses:Write','Workers Scripts:Edit','D1:Edit','R2:Edit'],writePermissionsVerified:false};
    checks.tokenActive=await this.verifyToken();
    if(!checks.tokenActive)return {checks,missing:['API token is inactive or unavailable'],requiredEditScopes:['Zone:DNS:Edit','Zone:Email Routing Rules:Edit','Email Routing Addresses:Write','Workers Scripts:Edit','D1:Edit','R2:Edit'],writePermissionsVerified:false};
    if(!this.accountId)return {checks,missing:['CLOUDFLARE_ACCOUNT_ID'],requiredEditScopes:['Zone:DNS:Edit','Zone:Email Routing Rules:Edit','Email Routing Addresses:Write','Workers Scripts:Edit','D1:Edit','R2:Edit'],writePermissionsVerified:false};
    const domains=Object.keys(this.zoneMap).length?Object.keys(this.zoneMap):[...CLOUD_DOMAINS];
    for(const domain of domains.slice(0,1)){
      try{const id=await this.zone(domain);await this.call('/zones/'+id+'/dns_records?per_page=1');checks.zoneDnsRead=true;}catch{}
      try{const id=await this.zone(domain);await this.call('/zones/'+id+'/email/routing/rules?per_page=1');checks.emailRoutingRead=true;}catch{}
    }
    try{await this.listDestinations();checks.destinationAddressRead=true;}catch{}
    try{await this.call('/accounts/'+encodeURIComponent(this.accountId)+'/workers/scripts');checks.workersRead=true;}catch{checks.workersRead=false;}
    try{await this.call('/accounts/'+encodeURIComponent(this.accountId)+'/d1/database');checks.d1Read=true;}catch{checks.d1Read=false;}
    try{await this.call('/accounts/'+encodeURIComponent(this.accountId)+'/r2/buckets');checks.r2Read=true;}catch{checks.r2Read=false;}
    if(!checks.zoneDnsRead)missing.push('Zone DNS read unavailable');
    if(!checks.emailRoutingRead)missing.push('Email Routing rules read unavailable');
    if(!checks.destinationAddressRead)missing.push('Email Routing destination address read unavailable');
    if(checks.workersRead===false)missing.push('Worker script read unavailable');
    if(checks.d1Read===false)missing.push('D1 database read unavailable');
    if(checks.r2Read===false)missing.push('R2 bucket read unavailable');
    const requiredEditScopes=['Zone:DNS:Edit','Zone:Email Routing Rules:Edit','Email Routing Addresses:Write','Workers Scripts:Edit','D1:Edit','R2:Edit'];
    return {checks,missing,requiredEditScopes,writePermissionsVerified:false,note:'只读检查不能证明写权限；实际写入保持关闭，需在专用令牌权限页核对编辑范围。'};
  }
  async plan(domain,records){
    const {zoneId,records:existing}=await this.list(domain),actions=[],conflicts=[];
    for(const r of records||[]){
      const type=String(r.type||'').toUpperCase(),name=String(r.name||'').replace(/\.$/,'').toLowerCase(),content=String(r.content||r.value||'').trim();
      if(!['MX','TXT','CNAME'].includes(type)||!name||!content)throw Object.assign(new Error('INVALID_DNS_RECORD'),{status:400});
      const same=existing.find(x=>x.type===type&&x.name.toLowerCase()===name&&String(x.content).trim()===content);
      if(same){actions.push({action:'keep',type,name,id:same.id});continue;}
      const conflict=existing.find(x=>x.type===type&&x.name.toLowerCase()===name);
      if(conflict){conflicts.push({type,name,reason:'existing_record_preserved'});continue;}
      actions.push({action:'create',type,name,content,priority:r.priority,ttl:r.ttl||3600});
    }
    return {zoneId,actions,conflicts};
  }
  async ensureRoutingReady(domain){
    const settings=await this.routingSettings(domain);
    if(settings?.enabled===true&&settings?.status==='ready')return settings;
    if(!this.enabled)throw Object.assign(new Error('EMAIL_ROUTING_DNS_SETUP_REQUIRED'),{status:423});
    const required=await this.routingDns(domain),plan=await this.plan(domain,required);
    if(plan.conflicts.length)throw Object.assign(new Error('EMAIL_ROUTING_DNS_CONFLICT'),{status:409});
    if(plan.actions.some(x=>x.action==='create'))await this.apply(domain,required);
    const enabled=await this.call('/zones/'+plan.zoneId+'/email/routing','POST',{name:domain});
    if(enabled?.enabled!==true||enabled?.status!=='ready')throw Object.assign(new Error('EMAIL_ROUTING_SETUP_PENDING'),{status:409});
    return enabled;
  }
  async createForwardRule(domain,address,target){
    if(!this.routingEnabled)throw Object.assign(new Error('EMAIL_ROUTING_DISABLED'),{status:423});
    await this.ensureRoutingReady(domain);
    const destination=await this.ensureDestination(target);
    if(!destination.verified)return {id:null,address,target,status:'pending_verification',destinationStatus:'pending_verification',verificationSent:destination.verificationSent===true};
    const zoneId=await this.zone(domain),rules=await this.call('/zones/'+zoneId+'/email/routing/rules?per_page=100');
    const list=Array.isArray(rules)?rules:(rules?.rules||[]);
    const existing=list.find(x=>(x.matchers||[]).some(m=>m.field==='to'&&String(m.value).toLowerCase()===address.toLowerCase()));
    if(existing){
      const current=existing.actions?.find(a=>a.type==='forward')?.value?.[0]||'';
      if(current.toLowerCase()!==String(target).toLowerCase())throw Object.assign(new Error('EMAIL_RULE_CONFLICT'),{status:409});
      return {id:existing.id,address,target,status:existing.enabled?'pending_verification':'disabled',destinationStatus:'verified',reused:true};
    }
    const created=await this.call('/zones/'+zoneId+'/email/routing/rules','POST',{name:'QT DNS '+address,enabled:true,matchers:[{type:'literal',field:'to',value:address}],actions:[{type:'forward',value:[target]}],source:'api'});
    return {id:created.id,address,target,status:'pending_verification',destinationStatus:'verified',created:true};
  }
  async createWorkerRule(domain,address,workerName){
    if(!this.routingEnabled)throw Object.assign(new Error('EMAIL_ROUTING_DISABLED'),{status:423});
    await this.ensureRoutingReady(domain);
    if(!workerName)throw Object.assign(new Error('MAIL_WORKER_NAME_MISSING'),{status:503});
    const zoneId=await this.zone(domain),rules=await this.call('/zones/'+zoneId+'/email/routing/rules?per_page=100'),list=Array.isArray(rules)?rules:(rules?.rules||[]);
    const existing=list.find(x=>(x.matchers||[]).some(m=>m.field==='to'&&String(m.value).toLowerCase()===address.toLowerCase()));
    if(existing){const action=existing.actions?.find(a=>a.type==='worker');if(action?.value?.[0]===workerName){if(!existing.enabled)await this.setWorkerRuleEnabled(domain,existing.id,true);return {id:existing.id,address,status:'active',reused:true};}throw Object.assign(new Error('EMAIL_RULE_CONFLICT'),{status:409});}
    const created=await this.call('/zones/'+zoneId+'/email/routing/rules','POST',{name:'QT DNS mailbox '+address,enabled:true,matchers:[{type:'literal',field:'to',value:address}],actions:[{type:'worker',value:[workerName]}],source:'api'});
    return {id:created.id,address,status:'active',created:true};
  }
  async setWorkerRuleEnabled(domain,id,enabled){return this.setForwardRuleEnabled(domain,id,enabled);}
  async updateForwardRule(domain,id,address,target){
    if(!this.routingEnabled)throw Object.assign(new Error('EMAIL_ROUTING_DISABLED'),{status:423});
    const destination=await this.ensureDestination(target);
    if(!destination.verified)return {id,address,target,status:'pending_verification',destinationStatus:'pending_verification'};
    const zoneId=await this.zone(domain),updated=await this.call('/zones/'+zoneId+'/email/routing/rules/'+encodeURIComponent(id),'PUT',{name:'QT DNS '+address,enabled:true,matchers:[{type:'literal',field:'to',value:address}],actions:[{type:'forward',value:[target]}],source:'api'});
    return {id:updated.id,address,target,status:'pending_verification',destinationStatus:'verified'};
  }
  async getForwardRule(domain,id){const zoneId=await this.zone(domain);return this.call('/zones/'+zoneId+'/email/routing/rules/'+encodeURIComponent(id));}
  async destinationVerified(target){const rows=await this.listDestinations();return rows.some(x=>String(x.email||'').toLowerCase()===String(target||'').toLowerCase()&&Boolean(x.verified));}
  async setForwardRuleEnabled(domain,id,enabled){
    if(!this.routingEnabled)throw Object.assign(new Error('EMAIL_ROUTING_DISABLED'),{status:423});
    const zoneId=await this.zone(domain),r=await this.call('/zones/'+zoneId+'/email/routing/rules/'+encodeURIComponent(id));
    const updated=await this.call('/zones/'+zoneId+'/email/routing/rules/'+encodeURIComponent(id),'PUT',{name:r.name,enabled,matchers:r.matchers,actions:r.actions,source:'api'});
    return {id:updated.id,status:enabled?'pending_verification':'disabled'};
  }
  async deleteForwardRule(domain,id){
    if(!this.routingEnabled)throw Object.assign(new Error('EMAIL_ROUTING_DISABLED'),{status:423});
    const zoneId=await this.zone(domain);await this.call('/zones/'+zoneId+'/email/routing/rules/'+encodeURIComponent(id),'DELETE');return {deleted:true};
  }
  async apply(domain,records){
    if(!this.enabled)throw Object.assign(new Error('DNS_WRITE_DISABLED'),{status:423});
    const plan=await this.plan(domain,records),created=[];
    for(const a of plan.actions){if(a.action!=='create')continue;const row={type:a.type,name:a.name,content:a.content,ttl:a.ttl,comment:MANAGED};if(a.type==='MX')row.priority=Number(a.priority)||10;const v=await this.call('/zones/'+plan.zoneId+'/dns_records','POST',row);created.push({id:v.id,type:v.type,name:v.name});}
    return {applied:true,created,kept:plan.actions.filter(x=>x.action==='keep').length,conflicts:plan.conflicts};
  }
}
async function detectDnsControl(domain){
  try{const names=await dns.resolveNs(domain),normalized=names.map(x=>x.toLowerCase());if(normalized.some(x=>x.endsWith('.ns.cloudflare.com')))return 'cloud_managed';if(normalized.some(x=>x.endsWith('.dnshe.org')))return 'manual_dns';return 'external_manual';}
  catch{if(CLOUD_DOMAINS.has(domain))return 'cloud_managed';if(MANUAL_DOMAINS.has(domain))return 'manual_dns';return 'unknown';}
}
async function verifyPublicDns(domain,extraSelectors=[]){
  const checks={mx:false,spf:false,dkim:false,dmarc:false},details={};
  try{const mx=await dns.resolveMx(domain);checks.mx=mx.length>0;details.mx=mx.length;}catch{details.mx=0;}
  try{const rows=await dns.resolveTxt(domain),txt=rows.map(x=>x.join(''));checks.spf=txt.some(x=>/v=spf1/i.test(x));}catch{}
  try{const rows=await dns.resolveTxt('_dmarc.'+domain),txt=rows.map(x=>x.join(''));checks.dmarc=txt.some(x=>/v=DMARC1/i.test(x));}catch{}
  const selectors=[...new Set([...(extraSelectors||[]).filter(Boolean),'default','selector1','selector2','mail','smtp','google','s1','s2','cf2024-1','resend','zoho'])];
  for(const selector of selectors){try{const rows=await dns.resolveTxt(selector+'._domainkey.'+domain),txt=rows.map(x=>x.join(''));if(txt.some(x=>/v=DKIM1|p=/i.test(x))){checks.dkim=true;details.dkimSelector=selector;break;}}catch{}}
  const verified=Object.values(checks).every(Boolean);return {domain,checks,details,verified,status:verified?'verified':'pending_verification',checkedAt:new Date().toISOString()};
}
module.exports={CloudDns,verifyPublicDns,detectDnsControl,MANAGED,CLOUD_DOMAINS,MANUAL_DOMAINS};