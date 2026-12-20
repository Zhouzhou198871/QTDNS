'use strict';
const dns=require('node:dns').promises;
const MANAGED='QT DNS managed email record';
const CLOUD_DOMAINS=new Set(['shuji.cc.cd','xiaochu.de5.net','mtproxy.de5.net']);
const MANUAL_DOMAINS=new Set(['lynli.kz.ci','socks5.kz.ci','lynli.de5.net']);
class CloudDns {
  constructor(env={},fetchImpl=fetch){
    this.env=env;this.fetch=fetchImpl;this.token=String(env.CLOUDFLARE_API_TOKEN||'');
    this.accountId=String(env.CLOUDFLARE_ACCOUNT_ID||'');this.enabled=String(env.ENABLE_REAL_DNS_WRITE||'false')==='true';
    this.emailDnsWriteEnabled=String(env.CLOUDFLARE_EMAIL_ROUTING_DNS_WRITE_ENABLED||'false')==='true';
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
    try{const key=domain||Object.keys(this.zoneMap)[0]||[...CLOUD_DOMAINS][0],id=await this.zone(key);await this.call('/zones/'+id+'/email/routing/rules?per_page=1');const settings=await this.call('/zones/'+id+'/email/routing');return settings?.enabled===true&&settings?.status==='ready';}catch{return false;}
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
  async tokenPolicies(){
    try{
      const verified=await this.fetch('https://api.cloudflare.com/client/v4/user/tokens/verify',{headers:{authorization:'Bearer '+this.token},signal:AbortSignal.timeout(6000)});
      const v=await verified.json().catch(()=>({}));const id=v.result?.id;if(!verified.ok||!id)return null;
      const r=await this.fetch('https://api.cloudflare.com/client/v4/user/tokens/'+encodeURIComponent(id),{headers:{authorization:'Bearer '+this.token},signal:AbortSignal.timeout(6000)});
      const d=await r.json().catch(()=>({}));return r.ok&&d.success===true?d.result:null;
    }catch{return null;}
  }
  async permissions(){
    const requiredEditScopes=['Zone:DNS:Edit','Zone:Email Routing Rules:Edit','Email Routing Addresses:Write','Workers Scripts:Edit','D1:Edit','R2:Edit'];
    const checks={tokenConfigured:Boolean(this.token),accountConfigured:Boolean(this.accountId),tokenActive:false,tokenPolicyReadable:false,zones:{},zoneDnsRead:false,emailRoutingRead:false,destinationAddressRead:false,workersRead:false,d1Read:false,r2Read:false,editScopes:{}};
    const missing=[];
    if(!this.token||!this.accountId)return {checks,missing:[...(!this.token?['CLOUDFLARE_API_TOKEN']:[]),...(!this.accountId?['CLOUDFLARE_ACCOUNT_ID']:[])],requiredEditScopes,writePermissionsVerified:false};
    checks.tokenActive=await this.verifyToken();
    if(!checks.tokenActive)return {checks,missing:['Token inactive or unavailable'],requiredEditScopes,writePermissionsVerified:false};

    for(const domain of [...CLOUD_DOMAINS]){
      try{const id=await this.zone(domain);await this.call('/zones/'+id+'/dns_records?per_page=1');checks.zones[domain]={zoneId:id,dnsRead:true};checks.zoneDnsRead=true;}catch{checks.zones[domain]={dnsRead:false};}
      try{const id=await this.zone(domain);await this.call('/zones/'+id+'/email/routing/rules?per_page=1');checks.zones[domain].emailRoutingRead=true;checks.emailRoutingRead=true;}catch{checks.zones[domain].emailRoutingRead=false;}
    }
    try{await this.listDestinations();checks.destinationAddressRead=true;}catch{}
    try{await this.call('/accounts/'+encodeURIComponent(this.accountId)+'/workers/scripts');checks.workersRead=true;}catch{}
    try{await this.call('/accounts/'+encodeURIComponent(this.accountId)+'/d1/database');checks.d1Read=true;}catch{}
    try{await this.call('/accounts/'+encodeURIComponent(this.accountId)+'/r2/buckets');checks.r2Read=true;}catch{}
    const policy=await this.tokenPolicies();
    const recorded={
      zoneDns:String(this.env.CLOUDFLARE_DNS_WRITE_VERIFIED||'false')==='true',
      emailRoutingRules:String(this.env.CLOUDFLARE_EMAIL_ROUTING_WRITE_VERIFIED||'false')==='true',
      emailRoutingAddresses:String(this.env.CLOUDFLARE_EMAIL_ROUTING_ADDRESSES_WRITE_VERIFIED||'false')==='true',
      workersScripts:String(this.env.CLOUDFLARE_WORKERS_SCRIPTS_WRITE_VERIFIED||'false')==='true',
      d1:String(this.env.CLOUDFLARE_D1_WRITE_VERIFIED||'false')==='true',
      r2:String(this.env.CLOUDFLARE_R2_WRITE_VERIFIED||'false')==='true'
    };
    checks.editScopes=recorded;
    if(policy){
      checks.tokenPolicyReadable=true;
      const groups=(policy.policies||[]).filter(x=>x.effect==='allow').flatMap(x=>(x.permission_groups||[]).map(g=>({name:String(g.name||''),resources:x.resources||{}})));
      const has=(pattern,resource)=>groups.some(g=>pattern.test(g.name)&&(!resource||Object.keys(g.resources).some(k=>k.includes(resource)||k.endsWith('.*')||k==='*')));
      for(const [key,pattern,resource] of [
        ['zoneDns',/dns.*(write|edit)|zone.*dns.*(write|edit)/i,'com.cloudflare.api.account.zone'],
        ['emailRoutingRules',/email routing rules?.*(write|edit)/i,'com.cloudflare.api.account.zone'],
        ['emailRoutingAddresses',/email routing addresses?.*(write|edit)/i,'com.cloudflare.api.account'],
        ['workersScripts',/workers scripts?.*(write|edit)/i,'com.cloudflare.api.account'],
        ['d1',/d1.*(write|edit)/i,'com.cloudflare.api.account'],
        ['r2',/r2.*(write|edit)/i,'com.cloudflare.api.account']
      ])checks.editScopes[key]=checks.editScopes[key]||has(pattern,resource);
    }
    const flags=checks.editScopes;
    const scopeKeys=['zoneDns','emailRoutingRules','emailRoutingAddresses','workersScripts','d1','r2'];
    const scopeLabels=['Zone:DNS:Edit','Zone:Email Routing Rules:Edit','Email Routing Addresses:Write','Workers Scripts:Edit','D1:Edit','R2:Edit'];
    scopeKeys.forEach((k,i)=>{if(!flags[k])missing.push(scopeLabels[i]);});
    if(!checks.zoneDnsRead)missing.push('Zone DNS read unavailable');
    if(!checks.emailRoutingRead)missing.push('Email Routing rules read unavailable');
    if(!checks.destinationAddressRead)missing.push('Email Routing destination address read unavailable');
    if(!checks.workersRead)missing.push('Worker script read unavailable');
    if(!checks.d1Read)missing.push('D1 database read unavailable');
    if(!checks.r2Read)missing.push('R2 bucket read unavailable');
    const writePermissionsVerified=checks.tokenPolicyReadable&&scopeKeys.every(k=>flags[k]===true);
    return {checks,missing,requiredEditScopes,writePermissionsVerified,note:writePermissionsVerified?'Token permission policies include the required edit scopes.':'Token policies could not prove all required edit scopes; real writes remain disabled.'};
  }
  async plan(domain,records){
    const {zoneId,records:existing}=await this.list(domain),actions=[],conflicts=[];
    for(const r of records||[]){
      const type=String(r.type||'').toUpperCase(),name=String(r.name||'').replace(/\.$/,'').toLowerCase(),content=String(r.content||r.value||'').trim();
      if(!['A','AAAA','CNAME','MX','TXT'].includes(type)||!name||!content)throw Object.assign(new Error('INVALID_DNS_RECORD'),{status:400});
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
    if(!this.emailDnsWriteEnabled)throw Object.assign(new Error('EMAIL_ROUTING_DNS_SETUP_REQUIRED'),{status:423});
    const required=await this.routingDns(domain),plan=await this.plan(domain,required);
    if(plan.conflicts.length)throw Object.assign(new Error('EMAIL_ROUTING_DNS_CONFLICT'),{status:409});
    if(plan.actions.some(x=>x.action==='create')){
      if(!this.emailDnsWriteEnabled)throw Object.assign(new Error('EMAIL_ROUTING_DNS_SETUP_REQUIRED'),{status:423});
      for(const a of plan.actions){if(a.action!=='create')continue;const row={type:a.type,name:a.name,content:a.content,ttl:a.ttl||3600,comment:MANAGED};if(a.type==='MX')row.priority=Number(a.priority)||10;await this.call('/zones/'+plan.zoneId+'/dns_records','POST',row);}
    }
    const enabled=await this.call('/zones/'+plan.zoneId+'/email/routing/dns','POST');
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

class DnsheDns {
  constructor(env={},fetchImpl=fetch){
    this.env=env;this.fetch=fetchImpl;this.base=String(env.DNSHE_API_BASE||'https://api005.dnshe.com/index.php?m=domain_hub');
    this.key=String(env.DNSHE_API_KEY||'');this.secret=String(env.DNSHE_API_SECRET||'');
    this.enabled=String(env.DNSHE_ENABLED||'false')==='true'&&Boolean(this.key&&this.secret);
    this.writeEnabled=String(env.ENABLE_REAL_DNS_WRITE||'false')==='true';
  }
  async call(endpoint,action,params={},method='GET',body){
    if(!this.key||!this.secret)throw Object.assign(new Error('DNSHE_CREDENTIALS_INCOMPLETE'),{status:503});
    const u=new URL(this.base);u.searchParams.set('endpoint',endpoint);if(action)u.searchParams.set('action',action);
    if(method==='GET')for(const [k,v] of Object.entries(params))if(v!==undefined&&v!==null)u.searchParams.set(k,String(v));
    const r=await this.fetch(u,{method,headers:{'X-API-Key':this.key,'X-API-Secret':this.secret,'accept':'application/json','content-type':'application/json'},body:method==='GET'?undefined:JSON.stringify(body||params),signal:AbortSignal.timeout(12000)});
    const data=await r.json().catch(()=>({}));
    if(!r.ok||data.success!==true)throw Object.assign(new Error('DNSHE_PROVIDER_REQUEST_FAILED'),{status:r.status||502,providerCode:data.error_code||null});
    return data;
  }
  async listSubdomains(){
    const out=[];for(let page=1;page<=20;page++){const d=await this.call('subdomains','list',{page,per_page:200,fields:'id,subdomain,rootdomain,full_domain,status'});out.push(...(d.subdomains||[]));if(!d.pagination?.has_more)break;}
    return out;
  }
  async findDomain(domain){
    const name=String(domain||'').toLowerCase().replace(/\.$/,'');
    const rows=await this.listSubdomains(),found=rows.find(x=>String(x.full_domain||((x.subdomain||'')+'.'+(x.rootdomain||''))).toLowerCase()===name);
    if(!found||found.status&&found.status!=='active')throw Object.assign(new Error('DNSHE_DOMAIN_NOT_MANAGED'),{status:404});
    return found;
  }
  async list(domain){
    const sub=await this.findDomain(domain),d=await this.call('dns_records','list',{subdomain_id:sub.id});
    return {domain,subdomainId:sub.id,records:d.records||[]};
  }
  async plan(domain,records){
    const current=await this.list(domain),actions=[],conflicts=[];
    for(const r of records||[]){
      const type=String(r.type||'').toUpperCase(),name=String(r.name||'@').toLowerCase(),content=String(r.content||r.value||'').trim();
      if(!['A','AAAA','CNAME','MX','TXT'].includes(type)||!content)throw Object.assign(new Error('INVALID_DNS_RECORD'),{status:400});
      const same=current.records.find(x=>String(x.type).toUpperCase()===type&&String(x.name||'@').toLowerCase()===name&&String(x.content||'').trim()===content);
      if(same){actions.push({action:'keep',type,name,id:same.id});continue;}
      const conflict=current.records.find(x=>String(x.type).toUpperCase()===type&&String(x.name||'@').toLowerCase()===name);
      if(conflict){conflicts.push({type,name,reason:'existing_record_preserved'});continue;}
      actions.push({action:'create',type,name,content,ttl:Number(r.ttl)||600,priority:r.priority});
    }
    return {domain,subdomainId:current.subdomainId,actions,conflicts};
  }
  async apply(domain,records){
    if(!this.enabled||!this.writeEnabled)throw Object.assign(new Error('DNSHE_WRITE_DISABLED_OR_UNCONFIGURED'),{status:423});
    const plan=await this.plan(domain,records),created=[];
    for(const a of plan.actions){if(a.action!=='create')continue;const body={subdomain_id:plan.subdomainId,type:a.type,name:a.name,content:a.content,ttl:a.ttl};if(a.type==='MX')body.priority=Number(a.priority)||10;
      const result=await this.call('dns_records','create',{},'POST',body);created.push({id:result.id||null,type:a.type,name:a.name});
    }
    return {applied:true,created,kept:plan.actions.filter(x=>x.action==='keep').length,conflicts:plan.conflicts};
  }
  async permissions(){
    const checks={keyConfigured:Boolean(this.key),secretConfigured:Boolean(this.secret),apiRead:false,domains:{},writeEnabled:this.writeEnabled};
    if(!this.key||!this.secret)return {checks,missing:[...(!this.key?['DNSHE_API_KEY']:[]),...(!this.secret?['DNSHE_API_SECRET']:[])],readVerified:false,writeVerified:false};
    try{const rows=await this.listSubdomains();checks.apiRead=true;for(const domain of ['lynli.kz.ci','socks5.kz.ci','lynli.de5.net'])checks.domains[domain]=rows.some(x=>String(x.full_domain||((x.subdomain||'')+'.'+(x.rootdomain||''))).toLowerCase()===domain);}catch{}
    return {checks,missing:checks.apiRead?[]:['DNSHE API read permission unavailable'],readVerified:checks.apiRead,writeVerified:false,note:'只读权限不能证明 DNS 写入权限。'};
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
module.exports={CloudDns,DnsheDns,verifyPublicDns,detectDnsControl,MANAGED,CLOUD_DOMAINS,MANUAL_DOMAINS};
