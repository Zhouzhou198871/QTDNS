"use strict";
const API_BASE="https://spaceship.dev/api/v1";
class MockSpaceshipProvider {
  constructor() {
    this.mode="MOCK"; this.configured=true; this.registrationEnabled=true; this.dnsWriteEnabled=true; this.transferEnabled=false;
    this.domains=new Map(); this.operations=new Map(); this.dns=new Map(); this.counter=0;
  }
  async checkAvailability(domains) {
    return {data:{domains:domains.map(domain=>({domain,result:this.domains.has(domain)?"unavailable":"available",premiumPricing:[{operation:"register",price:10.99,currency:"USD"}]}))}};
  }
  async getPrice(domain,years) { return {amount:Number((10.99*years).toFixed(2)),currency:"USD"}; }
  async getTransferPrice(){return {amount:0,currency:"USD",years:1,mock:true};}
  async listDomains(take=20,skip=0) { const items=[...this.domains.values()].slice(skip,skip+take); return {data:{items,total:this.domains.size}}; }
  async requestDomainTransfer(domain,payload={}) {
    const operationId="mocktransfer"+(++this.counter);
    const op={operationId,status:"pending",domain,direction:"in",createdAt:new Date().toISOString(),polls:0,scenario:payload.simulateFailure||"success"};
    this.operations.set(operationId,op);
    return {operationId};
  }
  async getDomainTransfer(domain) {
    const op=[...this.operations.values()].find(x=>x.domain===domain&&x.direction==="in");
    if(!op)throw Object.assign(new Error("TRANSFER_NOT_FOUND"),{status:404});
    return {data:{direction:"in",status:op.status==="success"?"completed":op.status,startedAt:op.createdAt,finishedAt:op.status==="success"?new Date().toISOString():null}};
  }
  async registerDomain(domain,payload={}) {
    const operationId="mockop"+(++this.counter);
    const confirmationToken="mockconfirm"+this.counter;
    const op={operationId,status:"pending",domain,createdAt:new Date().toISOString(),polls:0,scenario:payload.simulateFailure||"success"};
    this.operations.set(operationId,op);
    return {operationId,confirmationToken};
  }
  async acceptConfirmation(domain,token) {
    if (!String(token).startsWith("mockconfirm")) throw Object.assign(new Error("INVALID_CONFIRMATION_TOKEN"),{status:400});
    const op=[...this.operations.values()].find(x=>x.domain===domain && x.status==="pending");
    if (!op) throw Object.assign(new Error("OPERATION_NOT_FOUND"),{status:404});
    op.accepted=true; return {operationId:op.operationId};
  }
  async getAsyncOperation(id) {
    const op=this.operations.get(id);
    if (!op) throw Object.assign(new Error("OPERATION_NOT_FOUND"),{status:404});
    op.polls++;
    if(op.direction==="in"&&op.polls>=2){op.status=op.scenario==="failed"||op.scenario==="timeout"?"failed":"success";}
    else if (op.accepted && op.polls>=1) {
      if (op.scenario==="failed" || op.scenario==="timeout") op.status="failed";
      else { op.status="success"; this.domains.set(op.domain,{domain:op.domain,years:1,status:"active",registeredAt:new Date().toISOString()}); }
    }
    return {data:{operationId:id,status:op.status,type:"domain-registration",details:{domain:op.domain}}};
  }
  async listDnsRecords(domain) { return {data:{items:this.dns.get(domain)||[]}}; }
  async writeDnsRecords(domain,items) { this.dns.set(domain,items.map(x=>({...x}))); return {dryRun:false,applied:true,count:items.length}; }
  async deleteDnsRecords(domain,items) { const current=this.dns.get(domain)||[]; const next=current.filter(x=>!items.some(y=>y.type===x.type&&y.name===x.name&&y.address===x.address));this.dns.set(domain,next);return {dryRun:false,applied:true}; }
}
class SpaceshipProvider {
  constructor(env=process.env,fetchImpl=fetch) {
    this.env=env;
    this.base=String(env.SPACESHIP_API_BASE||API_BASE).replace(/\/+$/,"");
    this.key=String(env.SPACESHIP_API_KEY||"").trim().replace(/^["']|["']$/g,"");
    this.secret=String(env.SPACESHIP_API_SECRET||"").trim().replace(/^["']|["']$/g,"");
    this.fetch=fetchImpl; this.mode="REAL";
    this.registrationEnabled=String(env.ENABLE_REAL_PURCHASE||"false")==="true";
    this.dnsWriteEnabled=String(env.ENABLE_REAL_DNS_WRITE||"false")==="true";
    this.transferEnabled=String(env.ENABLE_REAL_TRANSFER||"false")==="true";
  }
  get configured(){return Boolean(this.key&&this.secret);}
  async request(method,route,body){
    if(!this.configured)throw Object.assign(new Error("SPACESHIP_CREDENTIALS_MISSING"),{status:503});
    const r=await this.fetch(this.base+route,{method,headers:{"X-Api-Key":this.key,"X-Api-Secret":this.secret,"accept":"application/json","content-type":"application/json"},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
    const raw=await r.text();let data={};try{data=raw?JSON.parse(raw):{}}catch{data={detail:"NON_JSON_RESPONSE"}}
    if(!r.ok)throw Object.assign(new Error("SPACESHIP_HTTP_"+r.status),{status:r.status,detail:String(data.detail||data.message||"").slice(0,200)});
    return {data,operationId:r.headers.get("spaceship-async-operationid")||null};
  }
  checkAvailability(domains){return this.request("POST","/domains/available",{domains});}
  checkSingleAvailability(domain){return this.request("GET","/domains/"+encodeURIComponent(domain)+"/available");}
  async getTransferPrice(domain){
    const r=await this.request("POST","/domains/pricing/query",{domains:[domain]});
    const item=(r.data.domains||[]).find(x=>x.domain===domain);
    const entries=item&&item.prices&&item.prices.transfer;
    if(!Array.isArray(entries)||!entries.length)throw Object.assign(new Error((item&&item.errorCode)||"DOMAIN_TRANSFER_PRICE_UNAVAILABLE"),{status:422});
    const price=entries.find(x=>x.period&&Number(x.period.value)===1&&x.period.unit==="y")||entries[0];
    const final=price&&price.priceInDefaultCurrency&&price.priceInDefaultCurrency.finalPrice;
    if(!final||!Number.isFinite(Number(final.amount)))throw Object.assign(new Error("DOMAIN_TRANSFER_PRICE_UNAVAILABLE"),{status:422});
    return {amount:Number(final.amount),currency:final.currency||"USD",years:Number(price.period&&price.period.value)||1,priceClass:item.priceClass||"standard"};
  }
  async getPrice(domain,years){
    const r=await this.request("POST","/domains/pricing/query",{domains:[domain]});
    const item=(r.data.domains||[]).find(x=>x.domain===domain);
    const entries=item && item.prices && item.prices.register;
    if(!Array.isArray(entries))throw Object.assign(new Error((item&&item.errorCode)||"DOMAIN_PRICE_UNAVAILABLE"),{status:422});
    const price=entries.find(x=>x.period&&Number(x.period.value)===Number(years)&&x.period.unit==="y");
    const final=price&&price.priceInDefaultCurrency&&price.priceInDefaultCurrency.finalPrice;
    if(!final||!Number.isFinite(Number(final.amount)))throw Object.assign(new Error("DOMAIN_TERM_PRICE_UNAVAILABLE"),{status:422});
    return {amount:Number(final.amount),currency:final.currency||"USD",priceClass:item.priceClass||"standard"};
  }
  getContact(contactId){if(!/^[A-Za-z0-9]{27,32}$/.test(String(contactId||"")))throw Object.assign(new Error("CONTACT_ID_INVALID"),{status:400});return this.request("GET","/contacts/"+encodeURIComponent(contactId));}
  saveContact(details){
    const required=["firstName","lastName","email","address1","city","country","phone"];
    if(!details||required.some(k=>!String(details[k]||"").trim()))throw Object.assign(new Error("CONTACT_DETAILS_INCOMPLETE"),{status:422});
    return this.request("PUT","/contacts",details);
  }
  async getDefaultContacts(){
    const roles=["registrant","admin","tech","billing"],selected={},verified=new Set();
    for(const role of roles){
      const id=String(this.env["SPACESHIP_CONTACT_"+role.toUpperCase()]||"");
      if(!/^[A-Za-z0-9]{27,32}$/.test(id))continue;
      try{await this.getContact(id);selected[role]=id;verified.add(id);}catch{}
    }
    const r=await this.listDomains(100,0),items=r.data.items||r.data.domains||[];
    for(const item of items){
      const contacts=item.contacts||{};
      for(const role of roles){
        if(selected[role])continue;
        const id=String(contacts[role]||"");
        if(!/^[A-Za-z0-9]{27,32}$/.test(id)||verified.has(id))continue;
        try{await this.getContact(id);selected[role]=id;verified.add(id);}catch{}
      }
    }
    if(!selected.registrant){
      const details={firstName:this.env.SPACESHIP_CONTACT_FIRST_NAME,lastName:this.env.SPACESHIP_CONTACT_LAST_NAME,email:this.env.SPACESHIP_CONTACT_EMAIL,address1:this.env.SPACESHIP_CONTACT_ADDRESS1,address2:this.env.SPACESHIP_CONTACT_ADDRESS2,city:this.env.SPACESHIP_CONTACT_CITY,stateProvince:this.env.SPACESHIP_CONTACT_STATE,country:this.env.SPACESHIP_CONTACT_COUNTRY,postalCode:this.env.SPACESHIP_CONTACT_POSTAL_CODE,phone:this.env.SPACESHIP_CONTACT_PHONE};
      if(["firstName","lastName","email","address1","city","country","phone"].some(k=>!String(details[k]||"").trim()))throw Object.assign(new Error("CONTACT_DETAILS_REQUIRED"),{status:503});
      const saved=await this.saveContact(details),id=saved.data.contactId;
      if(!/^[A-Za-z0-9]{27,32}$/.test(String(id||"")))throw Object.assign(new Error("CONTACT_CREATE_FAILED"),{status:502});
      await this.getContact(id);
      for(const role of roles)selected[role] ||= id;
    }
    const fallback=selected.registrant;
    return {registrant:selected.registrant,admin:selected.admin||fallback,tech:selected.tech||fallback,billing:selected.billing||fallback};
  }
  listDomains(take=20,skip=0){return this.request("GET","/domains?take="+take+"&skip="+skip);}
  getDomainInfo(domain){return this.request("GET","/domains/"+encodeURIComponent(domain));}
  getDomainAuthCode(domain){return this.request("GET","/domains/"+encodeURIComponent(domain)+"/transfer/auth-code");}
  requestDomainTransfer(domain,payload){
    if(!this.transferEnabled)throw Object.assign(new Error("REAL_TRANSFER_DISABLED"),{status:423});
    if(!payload||!payload.authCode||!payload.contacts||!payload.contacts.registrant||!payload.contacts.admin||!payload.contacts.tech||!payload.contacts.billing)throw Object.assign(new Error("TRANSFER_CONTACTS_REQUIRED"),{status:422});
    return this.request("POST","/domains/"+encodeURIComponent(domain)+"/transfer",payload);
  }
  getDomainTransfer(domain){return this.request("GET","/domains/"+encodeURIComponent(domain)+"/transfer");}
  getAsyncOperation(id){if(!/^[A-Za-z0-9]{1,36}$/.test(id))throw Object.assign(new Error("INVALID_OPERATION_ID"),{status:400});return this.request("GET","/async-operations/"+encodeURIComponent(id));}
  async registerDomain(domain,payload){
    if(!this.registrationEnabled)throw Object.assign(new Error("REAL_PURCHASE_DISABLED"),{status:423});
    const contacts=payload.contacts||{};
    if(!contacts.registrant||!contacts.admin||!contacts.tech||!contacts.billing)payload={...payload,contacts:await this.getDefaultContacts()};
    return this.request("POST","/domains/"+encodeURIComponent(domain),payload);
  }
  acceptConfirmation(){throw Object.assign(new Error("SPACESHIP_CONFIRMATION_NOT_DOCUMENTED"),{status:501});}
  listDnsRecords(domain,take=100,skip=0){return this.request("GET","/dns/records/"+encodeURIComponent(domain)+"?take="+take+"&skip="+skip);}
  async writeDnsRecords(domain,items){
    if(!this.dnsWriteEnabled)throw Object.assign(new Error("REAL_DNS_WRITE_DISABLED"),{status:423});
    await this.request("PUT","/dns/records/"+encodeURIComponent(domain),{force:false,items});
    return {dryRun:false,applied:true,count:items.length};
  }
  async deleteDnsRecords(domain,items){
    if(!this.dnsWriteEnabled)throw Object.assign(new Error("REAL_DNS_WRITE_DISABLED"),{status:423});
    await this.request("DELETE","/dns/records/"+encodeURIComponent(domain),items);
    return {dryRun:false,applied:true};
  }
}
function createProvider(env=process.env,fetchImpl=fetch){
  const requested=String(env.QTDNS_PROVIDER_MODE||"").toUpperCase();
  const hasCredentials=Boolean(String(env.SPACESHIP_API_KEY||"").trim()&&String(env.SPACESHIP_API_SECRET||"").trim());
  if(requested==="MOCK"||(!hasCredentials&&requested!=="REAL"))return new MockSpaceshipProvider();
  return new SpaceshipProvider(env,fetchImpl);
}
module.exports={SpaceshipProvider,MockSpaceshipProvider,createProvider,API_BASE};
