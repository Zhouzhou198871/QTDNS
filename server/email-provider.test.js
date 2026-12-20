'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {EmailProvider,ImapSmtpAdapter}=require('./email-provider');
const {CloudDns,DnsheDns}=require('./email-dns');

test('provider without credentials stays neutral and does not create fake mailboxes',async()=>{
 const p=new EmailProvider({EMAIL_PROVIDER_MODE:'http_mail_api',EMAIL_API_BASE:'',EMAIL_API_KEY:'',ENABLE_REAL_MAIL_PROVISION:'false'});
 assert.equal(p.getStatus().configured,false);assert.equal(p.getStatus().webmailReady,false);
 await assert.rejects(()=>p.createMailbox('example.com','hello'),e=>e.message==='EMAIL_PROVIDER_NOT_READY');
 assert.deepEqual(await p.bindExternal(),{enabled:false,status:'not_configured'});
});
test('mock mailbox lifecycle create reset suspend resume delete',async()=>{
 const p=new EmailProvider({EMAIL_PROVIDER_MODE:'mock'});const m=await p.createMailbox('example.com','hello');assert.equal(m.address,'hello@example.com');
 const pw=await p.resetPassword(m.id);assert.equal(pw.oneTime,true);assert.ok(pw.password.length>=20);
 assert.equal((await p.suspend(m.id)).status,'disabled');assert.equal((await p.resume(m.id)).status,'active');assert.deepEqual(await p.deleteMailbox(m.id),{deleted:true});
});
test('mock alias lifecycle validates prefix and target',async()=>{
 const p=new EmailProvider({EMAIL_PROVIDER_MODE:'mock'});const a=await p.createAlias('example.com','info','target@example.net');assert.equal(a.status,'pending_verification');
 assert.equal((await p.updateAlias(a.id,'next@example.net')).target,'next@example.net');assert.deepEqual(await p.deleteAlias(a.id),{deleted:true});
 await assert.rejects(()=>p.createAlias('example.com','postmaster','x@example.net'),e=>e.status===400);
});
test('webmail SSO bridge signs short-lived opaque token only when configured',async()=>{
 const p=new EmailProvider({EMAIL_PROVIDER_MODE:'mock',EMAIL_WEBMAIL_URL:'https://mail.example.test',EMAIL_WEBMAIL_SSO_SECRET:'test-secret'});
 const u=await p.getWebmailSsoUrl('hello@example.com');assert.match(u,/\/sso\?token=/);assert.equal(await p.getWebmailSsoUrl(''),null);
});
test('DNS planner keeps identical records and never overwrites conflicts',async()=>{
 const calls=[];const env={CLOUDFLARE_API_TOKEN:'test',CLOUDFLARE_ZONE_MAP:JSON.stringify({'example.com':'zone-id'}),ENABLE_REAL_DNS_WRITE:'false'};
 const fetchImpl=async(url,opts={})=>{calls.push({url,method:opts.method||'GET',body:opts.body});if(url.includes('/dns_records?'))return {ok:true,json:async()=>({success:true,result:[{id:'old1',type:'MX',name:'example.com',content:'mx.old.test',priority:10},{id:'same',type:'TXT',name:'example.com',content:'v=spf1 include:mail.test ~all'}]})};return {ok:true,json:async()=>({success:true,result:{id:'zone-id'}})};};
 const dns=new CloudDns(env,fetchImpl);const plan=await dns.plan('example.com',[{type:'MX',name:'example.com',content:'mx.old.test',priority:10},{type:'MX',name:'example.com',content:'mx.new.test',priority:20},{type:'TXT',name:'example.com',content:'v=spf1 include:mail.test ~all'}]);
 assert.equal(plan.actions.filter(x=>x.action==='keep').length,2);assert.equal(plan.conflicts.length,1);assert.equal(plan.conflicts[0].reason,'existing_record_preserved');
 await assert.rejects(()=>dns.apply('example.com',[{type:'MX',name:'example.com',content:'mx.new.test'}]),e=>e.status===423);
 assert.equal(calls.some(x=>x.method==='POST'),false);
});
test('DNS write is idempotent and marks only new platform records',async()=>{
 const posted=[];const env={CLOUDFLARE_API_TOKEN:'test',CLOUDFLARE_ZONE_MAP:'{"example.com":"zone-id"}',ENABLE_REAL_DNS_WRITE:'true'};
 const fetchImpl=async(url,opts={})=>{if(url.includes('/dns_records?'))return {ok:true,json:async()=>({success:true,result:[]})};if(opts.method==='POST'){posted.push(JSON.parse(opts.body));return {ok:true,json:async()=>({success:true,result:{id:'new',...JSON.parse(opts.body)}})};}return {ok:true,json:async()=>({success:true,result:[]})};};
 const dns=new CloudDns(env,fetchImpl);const out=await dns.apply('example.com',[{type:'TXT',name:'_dmarc.example.com',content:'v=DMARC1; p=none'}]);assert.equal(out.created.length,1);assert.equal(posted[0].comment,'QT DNS managed email record');
});
test('manual DNS public verifier always returns explicit per-record checks',async()=>{
 const p=new EmailProvider({});const r=await p.verifyDns('example.com');assert.deepEqual(Object.keys(r.checks).sort(),['dkim','dmarc','mx','spf']);assert.equal(typeof r.verified,'boolean');
});

test('external authorization material can be encrypted and authenticated with AES-GCM',()=>{
 const p=new EmailProvider({EMAIL_WEBMAIL_SSO_SECRET:'credential-key'});const record=p.encryptExternalCredential('oauth-refresh-token');assert.notEqual(record.data,'oauth-refresh-token');assert.equal(p.decryptExternalCredential(record),'oauth-refresh-token');const tampered={...record,tag:Buffer.alloc(16).toString('base64url')};assert.throws(()=>p.decryptExternalCredential(tampered));
});


test('HTTP mail API activates only after a successful health probe and supports mailbox provisioning',async()=>{
 const calls=[];const fetchImpl=async(url,opts={})=>{calls.push({url,method:opts.method||'GET',authorization:opts.headers?.authorization});if(url.endsWith('/health'))return {ok:true,json:async()=>({status:'ok',mailStoreReady:true,sendConfigured:true,sendReady:true,receiveReady:true})};if(url.endsWith('/mailboxes'))return {ok:true,json:async()=>({id:'remote-1',address:'user@example.com',status:'active'})};return {ok:true,json:async()=>({success:true})};};
 const p=new EmailProvider({EMAIL_PROVIDER_MODE:'http_mail_api',EMAIL_API_BASE:'https://mail-api.example.test',EMAIL_API_KEY:'test-key',EMAIL_WEBMAIL_URL:'https://dns.example.test/mail',EMAIL_WEBMAIL_SSO_SECRET:'sso-secret',ENABLE_REAL_MAIL_PROVISION:'true'},fetchImpl);assert.equal(p.getStatus().mailboxEnabled,false);assert.equal((await p.probe()).verified,true);assert.equal(p.getStatus().mailboxEnabled,true);const m=await p.createMailbox('example.com','user');assert.equal(m.address,'user@example.com');assert.ok(calls.every(x=>x.authorization==='Bearer test-key'));assert.match(await p.getWebmailSsoUrl(m.address),/\/sso\?token=/);
});

test('outbound mail API verification is independent of mailbox provisioning switch',async()=>{
 const p=new EmailProvider({EMAIL_PROVIDER_MODE:'cloudflare_worker_mail',EMAIL_API_BASE:'https://mail.example.test',EMAIL_API_KEY:'key',ENABLE_REAL_MAIL_PROVISION:'false'},async()=>({ok:true,json:async()=>({status:'ok',mailStoreReady:true,sendConfigured:true,sendReady:true,receiveReady:true})}));
 assert.equal(p.ready,true);assert.equal(p.getStatus().mailboxEnabled,false);assert.equal((await p.probe(true)).verified,true);
});
test('Worker outbound delivery test requires a real message ID but not mailbox provisioning or receive routing',async()=>{
 const calls=[];const p=new EmailProvider({EMAIL_PROVIDER_MODE:'cloudflare_worker_mail',EMAIL_API_BASE:'https://mail.example.test',EMAIL_API_KEY:'key',EMAIL_ADMIN_MAILBOX:'admin@example.com',ENABLE_REAL_MAIL_PROVISION:'false'},async(url,opts={})=>{calls.push({url,method:opts.method||'GET'});if(url.endsWith('/health'))return {ok:true,json:async()=>({sendConfigured:true,receiveReady:false})};if(url.endsWith('/health/delivery-test'))return {ok:true,json:async()=>({probeId:'probe-1'})};if(url.endsWith('/health/delivery-test/probe-1'))return {ok:true,json:async()=>({success:true,sendConfirmed:true,received:true,messageId:'message-123',receivedAt:'2026-12-20T00:00:00Z'})};throw Error('unexpected request');});
 const r=await p.testDelivery();assert.equal(r.success,true);assert.equal(r.messageId,'message-123');assert.equal(p.getStatus().mailboxEnabled,false);assert.equal(calls.length,3);
});
test('IMAP and SMTP adapter remains unavailable without explicit host configuration',()=>{const p=new ImapSmtpAdapter({});assert.deepEqual(p.status(),{configured:false,authenticated:false,receiveReady:false,sendReady:false});});

test('account DNS adapter translates read failures into neutral customer-safe results',async()=>{
 const domainProvider={mode:'REAL',listDnsRecords:async()=>{throw Object.assign(new Error('unauthorized'),{status:401});}};
 const p=new EmailProvider({},fetch,domainProvider);p.detectDnsControl=async()=> 'external_manual';const r=await p.listMailDnsRecords('example.com');assert.equal(r.control,'unknown');assert.deepEqual(r.items,[]);assert.match(r.notice,/暂时无法读取/);
 await assert.rejects(()=>p.planMailDns('example.com',[{type:'MX',name:'example.com',content:'mx.example.net'}]),e=>e.status===401);
});

test('DNSHE-controlled domains are classified for manual configuration and cannot be auto-written',async()=>{
 const p=new EmailProvider({ENABLE_REAL_DNS_WRITE:'true'},fetch,{mode:'REAL',listDnsRecords:async()=>({data:{items:[]}}),writeDnsRecords:async()=>{throw new Error('must not write');}});
 const original=p.detectDnsControl;p.detectDnsControl=async()=> 'manual_dns';
 const view=await p.listMailDnsRecords('manual.example');assert.equal(view.control,'manual_dns');assert.deepEqual(view.items,[]);
 await assert.rejects(()=>p.planMailDns('manual.example',[]),e=>e.status===409);await assert.rejects(()=>p.applyMailDns('manual.example',[]),e=>e.status===409);p.detectDnsControl=original;
});

test('routing remains disabled unless the dedicated safety switch is true',async()=>{
 const calls=[];const p=new EmailProvider({EMAIL_PROVIDER_MODE:'cloudflare_worker_mail',CLOUDFLARE_API_TOKEN:'t',CLOUDFLARE_ACCOUNT_ID:'a',ENABLE_REAL_MAIL_PROVISION:'false'});
 p.probe=async()=>{p.routingVerified=false;};assert.equal(p.getStatus().aliasEnabled,false);
 await assert.rejects(()=>p.createAlias('example.com','info','target@example.net'),e=>e.status===423);
 assert.equal(calls.length,0);
});

test('unverified forwarding destination is created as pending and no routing rule is created',async()=>{
 const calls=[];const env={CLOUDFLARE_API_TOKEN:'t',CLOUDFLARE_ACCOUNT_ID:'a',CLOUDFLARE_ZONE_MAP:'{"example.com":"z"}',CLOUDFLARE_EMAIL_ROUTING_ENABLED:'true'};
 const fetchImpl=async(url,opts={})=>{calls.push({url,method:opts.method||'GET'});if(url.endsWith('/email/routing'))return {ok:true,json:async()=>({success:true,result:{enabled:true,status:'ready'}})};if(url.includes('/email/routing/addresses?'))return {ok:true,json:async()=>({success:true,result:[]})};if(url.endsWith('/email/routing/addresses'))return {ok:true,json:async()=>({success:true,result:{id:'dest-1',email:'target@example.net'}})};throw new Error('unexpected route write');};
 const dns=new CloudDns(env,fetchImpl),result=await dns.createForwardRule('example.com','info@example.com','target@example.net');
 assert.equal(result.status,'pending_verification');assert.equal(result.id,null);assert.equal(result.destinationStatus,'pending_verification');
 assert.equal(calls.some(x=>x.url.includes('/email/routing/rules')&&x.method==='POST'),false);
});

test('verified forwarding destination creates an idempotent rule and supports disable enable delete',async()=>{
 const calls=[],env={CLOUDFLARE_API_TOKEN:'t',CLOUDFLARE_ACCOUNT_ID:'a',CLOUDFLARE_ZONE_MAP:'{"example.com":"z"}',CLOUDFLARE_EMAIL_ROUTING_ENABLED:'true'};
 const fetchImpl=async(url,opts={})=>{const method=opts.method||'GET';calls.push({url,method,body:opts.body&&JSON.parse(opts.body)});if(url.endsWith('/email/routing'))return {ok:true,json:async()=>({success:true,result:{enabled:true,status:'ready'}})};if(url.includes('/email/routing/addresses?'))return {ok:true,json:async()=>({success:true,result:[{id:'dest',email:'target@example.net',verified:'2026-01-01'}]})};if(url.endsWith('/email/routing/rules?per_page=100'))return {ok:true,json:async()=>({success:true,result:[]})};if(url.endsWith('/email/routing/rules')&&method==='POST')return {ok:true,json:async()=>({success:true,result:{id:'rule-1',enabled:true}})};if(url.endsWith('/email/routing/rules/rule-1')&&method==='GET')return {ok:true,json:async()=>({success:true,result:{id:'rule-1',name:'QT',enabled:true,matchers:[{type:'literal',field:'to',value:'info@example.com'}],actions:[{type:'forward',value:['target@example.net']}]}})};if(url.endsWith('/email/routing/rules/rule-1')&&method==='PUT')return {ok:true,json:async()=>({success:true,result:{id:'rule-1',enabled:JSON.parse(opts.body).enabled}})};if(url.endsWith('/email/routing/rules/rule-1')&&method==='DELETE')return {ok:true,json:async()=>({success:true,result:{id:'rule-1'}})};throw new Error('unexpected '+method+' '+url);};
 const dns=new CloudDns(env,fetchImpl);const made=await dns.createForwardRule('example.com','info@example.com','target@example.net');assert.equal(made.id,'rule-1');assert.equal(made.destinationStatus,'verified');
 assert.equal((await dns.setForwardRuleEnabled('example.com','rule-1',false)).status,'disabled');
 assert.equal((await dns.setForwardRuleEnabled('example.com','rule-1',true)).status,'pending_verification');
 assert.deepEqual(await dns.deleteForwardRule('example.com','rule-1'),{deleted:true});
 assert.equal(calls.filter(x=>x.method==='POST'&&x.url.endsWith('/email/routing/rules')).length,1);
});

test('Cloudflare permission check is neutral and never exposes a token',async()=>{
 const p=new EmailProvider({CLOUDFLARE_API_TOKEN:'',CLOUDFLARE_ACCOUNT_ID:'a'});const result=await p.dns.permissions();
 assert.equal(result.checks.tokenConfigured,false);assert.ok(result.missing.includes('CLOUDFLARE_API_TOKEN'));
 assert.equal(JSON.stringify(result).includes('secret'),false);
});

test('Worker mailbox mode stays disabled without a complete live health response',async()=>{
 const p=new EmailProvider({EMAIL_PROVIDER_MODE:'cloudflare_worker_mail',EMAIL_API_BASE:'https://mail.example.test',EMAIL_API_KEY:'secret',ENABLE_REAL_MAIL_PROVISION:'true'},async()=>({ok:true,json:async()=>({status:'ok',mailStoreReady:true,sendReady:false,receiveReady:true})}));
 assert.equal((await p.probe()).verified,false);assert.equal(p.getStatus().mailboxEnabled,false);
 await assert.rejects(()=>p.createMailbox('example.com','user'),e=>e.status===503);
});

test('Worker mailbox mode requires real API, send, receive and routing readiness',async()=>{
 const calls=[];const fetchImpl=async(url,opts={})=>{calls.push({url,method:opts.method||'GET',authorization:opts.headers?.authorization,proxyKey:opts.headers?.['x-qtdns-mail-api-key'],body:opts.body});if(url.endsWith('/health'))return {ok:true,json:async()=>({status:'ok',mailStoreReady:true,sendConfigured:true,sendReady:true,receiveReady:true})};if(url.endsWith('/mailboxes'))return {ok:true,json:async()=>({id:'box-1',address:'user@example.com',status:'active',password:'one-time',providerRuleId:'rule-1'})};return {ok:true,json:async()=>({success:true})};};
 const p=new EmailProvider({EMAIL_PROVIDER_MODE:'cloudflare_worker_mail',EMAIL_API_BASE:'https://mail.example.test',EMAIL_API_KEY:'key',EMAIL_WEBMAIL_URL:'https://dns.example.test/mail',EMAIL_WEBMAIL_SSO_SECRET:'sso',ENABLE_REAL_MAIL_PROVISION:'true',CLOUDFLARE_EMAIL_ROUTING_ENABLED:'true',WORKER_MAIL_WORKER_NAME:'qtdns-mail'},fetchImpl);
 p.dns.createWorkerRule=async(domain,address,name)=>({id:'rule-1',status:'active'});p.dns.verifyRoutingAccess=async()=>true;
 assert.equal((await p.probe()).verified,true);assert.equal(p.getStatus().mailboxEnabled,true);
 const m=await p.createMailbox('example.com','user',{userRef:'u-1'});assert.equal(m.providerRuleId,'rule-1');const sso=await p.getWebmailSsoUrl(m.address);assert.match(sso,/\/sso\?token=/);const nonceCall=calls.find(x=>x.url.endsWith('/sso/nonce')&&x.method==='POST');assert.ok(nonceCall);const nonceBody=JSON.parse(nonceCall.body);assert.equal(nonceBody.mailbox,'user@example.com');assert.equal(typeof nonceBody.signature,'string');assert.ok(nonceBody.signature.length>20);
});

test('Worker webmail SSO remains available for existing mailboxes when send or receive is not yet ready',async()=>{
 const p=new EmailProvider({EMAIL_PROVIDER_MODE:'cloudflare_worker_mail',EMAIL_API_BASE:'https://mail.example.test',EMAIL_API_KEY:'key',EMAIL_WEBMAIL_URL:'https://dns.example.test/mail',EMAIL_WEBMAIL_SSO_SECRET:'sso',ENABLE_REAL_MAIL_PROVISION:'true'},async()=>({ok:true,json:async()=>({success:true})}));
 assert.equal(p.getStatus().mailboxEnabled,false);assert.equal(p.getStatus().webmailReady,true);
});

test('Worker health probe does not accept a generic status-only response as delivery proof',async()=>{
 const p=new EmailProvider({EMAIL_PROVIDER_MODE:'cloudflare_worker_mail',EMAIL_API_BASE:'https://mail.example.test',EMAIL_API_KEY:'k',ENABLE_REAL_MAIL_PROVISION:'true'},async()=>({ok:true,json:async()=>({status:'ok'})}));
 assert.equal((await p.probe()).verified,false);assert.equal(p.getStatus().mailboxEnabled,false);
});


test('manual DNS domains expose a required record checklist without claiming mail is active',async()=>{
 const p=new EmailProvider({});p.detectDnsControl=async()=> 'manual_dns';const r=await p.listMailDnsRecords('manual.example');
 assert.deepEqual((r.required||[]).map(x=>x.type),['MX','TXT','TXT','TXT']);assert.equal(r.control,'manual_dns');assert.equal(r.items.length,0);
});

test('Cloudflare DNS view combines routing-required and sending-domain DNS records with existing records',async()=>{
 const p=new EmailProvider({});p.detectDnsControl=async()=> 'cloud_managed';
 p.dns.list=async()=>({records:[{id:'mx-old',type:'MX',name:'example.com',content:'mx.old.test'}]});
 p.dns.routingDns=async()=>[{type:'MX',name:'example.com',content:'route.mx.test',priority:10}];
 p.dns.sendingDns=async()=>[{type:'TXT',name:'example.com',content:'v=spf1 include:send.test ~all'},{type:'TXT',name:'s1._domainkey.example.com',content:'v=DKIM1; p=abc'}];
 p.dns.routingSettings=async()=>({status:'ready'});
 const r=await p.listMailDnsRecords('example.com');assert.equal(r.required.length,3);assert.equal(r.items[0].content,'mx.old.test');assert.equal(r.routingStatus,'ready');
});

test('Worker delivery test waits for both send acceptance and inbound receipt',async()=>{
 const calls=[];const fetchImpl=async(url,opts={})=>{calls.push(url);if(url.endsWith('/health'))return {ok:true,json:async()=>({status:'ok',mailStoreReady:true,sendConfigured:true,sendReady:true,receiveReady:true})};if(url.endsWith('/health/delivery-test'))return {ok:true,json:async()=>({tested:true,success:false,probeId:'probe-1',accepted:true})};if(url.endsWith('/health/delivery-test/probe-1'))return {ok:true,json:async()=>({tested:true,success:true,sendConfirmed:true,received:true,receivedAt:'2026-12-19T00:00:00Z'})};return {ok:true,json:async()=>({})};};
 const p=new EmailProvider({EMAIL_PROVIDER_MODE:'cloudflare_worker_mail',EMAIL_API_BASE:'https://mail.example.test',EMAIL_API_KEY:'key',ENABLE_REAL_MAIL_PROVISION:'true'},fetchImpl);
 assert.equal((await p.testDelivery()).success,true);assert.ok(calls.some(x=>x.endsWith('/health/delivery-test/probe-1')));
});

test('Email Routing DNS writes require the mail-scoped DNS switch, not the general DNS switch',async()=>{
 const calls=[];const env={CLOUDFLARE_API_TOKEN:'t',CLOUDFLARE_ACCOUNT_ID:'a',CLOUDFLARE_ZONE_MAP:'{"example.com":"z"}',CLOUDFLARE_EMAIL_ROUTING_ENABLED:'true',CLOUDFLARE_EMAIL_ROUTING_DNS_WRITE_ENABLED:'false',ENABLE_REAL_DNS_WRITE:'false'};
 const dns=new CloudDns(env,async(url,opts={})=>{calls.push({url:String(url),method:opts.method||'GET'});return {ok:true,json:async()=>({success:true,result:String(url).endsWith('/email/routing')?{enabled:false,status:'unconfigured'}:String(url).includes('/email/routing/dns')?[{type:'MX',name:'example.com',content:'mx.example.test',priority:10}]:[]})};});
 await assert.rejects(()=>dns.ensureRoutingReady('example.com'),e=>e.status===423);
 assert.equal(calls.some(x=>x.method==='POST'),false);
});

test('Email Routing setup writes only missing mail DNS records with its scoped switch and enables apex without a name body',async()=>{
 const calls=[];const env={CLOUDFLARE_API_TOKEN:'t',CLOUDFLARE_ACCOUNT_ID:'a',CLOUDFLARE_ZONE_MAP:'{"example.com":"z"}',CLOUDFLARE_EMAIL_ROUTING_ENABLED:'true',CLOUDFLARE_EMAIL_ROUTING_DNS_WRITE_ENABLED:'true',ENABLE_REAL_DNS_WRITE:'false'};
 const dns=new CloudDns(env,async(url,opts={})=>{const u=String(url),method=opts.method||'GET';calls.push({url:u,method,body:opts.body||null});let result=[];if(u.endsWith('/email/routing')&&method==='GET')result={enabled:false,status:'unconfigured'};else if(u.endsWith('/email/routing/dns')&&method==='GET')result=[{type:'MX',name:'example.com',content:'mx.example.test',priority:10},{type:'TXT',name:'example.com',content:'v=spf1 include:example.test ~all'}];else if(u.includes('/dns_records?'))result=[{id:'mx1',type:'MX',name:'example.com',content:'mx.example.test',priority:10}];else if(u.endsWith('/email/routing/dns')&&method==='POST')result={enabled:true,status:'ready'};else if(u.includes('/dns_records')&&method==='POST')result={id:'new-record'};return {ok:true,json:async()=>({success:true,result})};});
 const result=await dns.ensureRoutingReady('example.com');assert.equal(result.enabled,true);assert.equal(calls.filter(x=>x.method==='POST'&&x.url.includes('/dns_records')).length,1);const enable=calls.find(x=>x.method==='POST'&&x.url.endsWith('/email/routing/dns'));assert.ok(enable);assert.equal(enable.body,null);
});

test('DNSHE V2 uses both credential headers and verifies owned domains with read access',async()=>{
 const {DnsheDns}=require('./email-dns');let seen=false;
 const d=new DnsheDns({DNSHE_ENABLED:'true',DNSHE_API_KEY:'key',DNSHE_API_SECRET:'secret'},async(url,opts)=>{seen=opts.headers['X-API-Key']==='key'&&opts.headers['X-API-Secret']==='secret'&&new URL(url).searchParams.get('endpoint')==='subdomains';return {ok:true,json:async()=>({success:true,subdomains:[{id:1,full_domain:'lynli.kz.ci',status:'active'},{id:2,full_domain:'socks5.kz.ci',status:'active'},{id:3,full_domain:'lynli.de5.net',status:'active'}],pagination:{has_more:false}})};});
 const p=await d.permissions();assert.equal(seen,true);assert.equal(p.readVerified,true);assert.deepEqual(Object.values(p.checks.domains),[true,true,true]);assert.equal(p.writeVerified,false);
});

test('DNSHE v2 refuses to claim access without the separate API secret',async()=>{
 const d=new DnsheDns({DNSHE_ENABLED:'true',DNSHE_API_KEY:'key',DNSHE_API_SECRET:''},async()=>{throw new Error('must not call');});
 const result=await d.permissions();assert.equal(d.enabled,false);assert.equal(result.readVerified,false);assert.ok(result.missing.includes('DNSHE_API_SECRET'));
});
test('DNSHE reads only explicitly managed domains and preserves existing record conflicts',async()=>{
 const calls=[];const d=new DnsheDns({DNSHE_ENABLED:'true',DNSHE_API_KEY:'key',DNSHE_API_SECRET:'secret',ENABLE_REAL_DNS_WRITE:'false'},async(url,opts={})=>{
  const u=new URL(url);calls.push({url:u.toString(),method:opts.method||'GET',body:opts.body&&JSON.parse(opts.body)});
  if(u.searchParams.get('endpoint')==='subdomains')return {ok:true,json:async()=>({success:true,subdomains:[{id:71,full_domain:'lynli.kz.ci',status:'active'}],pagination:{has_more:false}})};
  if(u.searchParams.get('endpoint')==='dns_records')return {ok:true,json:async()=>({success:true,records:[{id:1,type:'MX',name:'lynli.kz.ci',content:'mx.existing.test',priority:10},{id:2,type:'TXT',name:'lynli.kz.ci',content:'v=spf1 include:existing.test ~all'}]})};
  throw new Error('unexpected endpoint');
 });
 const plan=await d.plan('lynli.kz.ci',[{type:'MX',name:'lynli.kz.ci',content:'mx.existing.test',priority:10},{type:'MX',name:'lynli.kz.ci',content:'mx.new.test',priority:20},{type:'TXT',name:'lynli.kz.ci',content:'v=spf1 include:existing.test ~all'}]);
 assert.equal(plan.actions.filter(x=>x.action==='keep').length,2);assert.equal(plan.conflicts.length,1);assert.equal(plan.subdomainId,71);
 await assert.rejects(()=>d.apply('lynli.kz.ci',[{type:'TXT',name:'_dmarc.lynli.kz.ci',content:'v=DMARC1; p=none'}]),e=>e.status===423);
 assert.equal(calls.some(x=>x.method==='POST'),false);
});
test('DNSHE writes are idempotent and create only missing records when both safety gates are enabled',async()=>{
 const calls=[];const d=new DnsheDns({DNSHE_ENABLED:'true',DNSHE_API_KEY:'key',DNSHE_API_SECRET:'secret',ENABLE_REAL_DNS_WRITE:'true'},async(url,opts={})=>{
  const u=new URL(url);calls.push({endpoint:u.searchParams.get('endpoint'),action:u.searchParams.get('action'),method:opts.method||'GET',body:opts.body&&JSON.parse(opts.body)});
  if(u.searchParams.get('endpoint')==='subdomains')return {ok:true,json:async()=>({success:true,subdomains:[{id:71,full_domain:'lynli.kz.ci',status:'active'}],pagination:{has_more:false}})};
  if(u.searchParams.get('endpoint')==='dns_records'&&u.searchParams.get('action')==='list')return {ok:true,json:async()=>({success:true,records:[]})};
  if(u.searchParams.get('endpoint')==='dns_records'&&u.searchParams.get('action')==='create')return {ok:true,json:async()=>({success:true,id:3})};
  throw new Error('unexpected endpoint');
 });
 const result=await d.apply('lynli.kz.ci',[{type:'TXT',name:'_dmarc.lynli.kz.ci',content:'v=DMARC1; p=none'}]);
 assert.equal(result.created.length,1);assert.equal(calls.filter(x=>x.method==='POST').length,1);assert.equal(calls.find(x=>x.action==='create').body.subdomain_id,71);
});

test('routing readiness requires a real ready response even when the write switch is enabled',async()=>{
 const d=new CloudDns({CLOUDFLARE_API_TOKEN:'t',CLOUDFLARE_ACCOUNT_ID:'a',CLOUDFLARE_ZONE_MAP:'{"example.com":"z"}',CLOUDFLARE_EMAIL_ROUTING_ENABLED:'true',ENABLE_REAL_DNS_WRITE:'true'},async url=>{
  if(String(url).includes('/user/tokens/verify'))return {ok:true,json:async()=>({success:true,result:{status:'active'}})};
  if(String(url).includes('/email/routing/rules'))return {ok:true,json:async()=>({success:true,result:[]})};
  if(String(url).endsWith('/email/routing'))return {ok:true,json:async()=>({success:true,result:{enabled:false,status:'disabled'}})};
  return {ok:true,json:async()=>({success:true,result:{id:'z'}})};
 });
 assert.equal(await d.verifyRoutingAccess('example.com'),false);
});
test('Cloudflare DNS planner accepts A and AAAA without overwriting same-name records',async()=>{
 const d=new CloudDns({CLOUDFLARE_API_TOKEN:'t',CLOUDFLARE_ZONE_MAP:'{"example.com":"z"}'},async url=>({ok:true,json:async()=>({success:true,result:String(url).includes('/dns_records?')?[{id:'a1',type:'A',name:'mail.example.com',content:'192.0.2.1'}]:[]})}));
 const p=await d.plan('example.com',[{type:'A',name:'mail.example.com',content:'192.0.2.1'},{type:'A',name:'mail.example.com',content:'192.0.2.2'},{type:'AAAA',name:'mail.example.com',content:'2001:db8::1'}]);
 assert.equal(p.actions.filter(x=>x.action==='keep').length,1);assert.equal(p.conflicts.length,1);assert.equal(p.actions.filter(x=>x.action==='create').length,1);
});
test('standard admin mailbox prefixes are permitted while unsafe reserved names remain blocked',async()=>{
 const p=new EmailProvider({EMAIL_PROVIDER_MODE:'mock'});
 for(const prefix of ['admin','postmaster','mail']){const item=await p.createMailbox('example.com',prefix);assert.equal(item.address,prefix+'@example.com');}
 await assert.rejects(()=>p.createMailbox('example.com','root'),e=>e.status===400);
 await assert.rejects(()=>p.createAlias('example.com','admin','target@example.net'),e=>e.status===400);
});

test('R2 attachment missing does not gate mailbox availability when D1/send/receive are ready',async()=>{
 const fetchImpl=async()=>({ok:true,json:async()=>({status:'ok',mailStoreReady:true,sendReady:true,receiveReady:true,attachmentsReady:false})});
 const p=new EmailProvider({EMAIL_PROVIDER_MODE:'cloudflare_worker_mail',EMAIL_API_BASE:'https://mail.example.test',EMAIL_API_KEY:'k',ENABLE_REAL_MAIL_PROVISION:'true'},fetchImpl);
 await p.probe();
 assert.equal(p.getStatus().verified,true);assert.equal(p.getStatus().mailboxEnabled,true);assert.equal(p.getStatus().attachmentsReady,false);
});


test('Worker delivery diagnostics preserve neutral provider reason codes for blocked recipients',async()=>{
 const env={EMAIL_PROVIDER_MODE:'cloudflare_worker_mail',EMAIL_API_BASE:'https://worker.example',EMAIL_API_KEY:'key',EMAIL_ADMIN_MAILBOX:'admin@example.net',EMAIL_WEBMAIL_SSO_SECRET:'sso'};
 const fetchImpl=async(url)=>url.endsWith('/health')?new Response(JSON.stringify({status:'ok',sendConfigured:true}),{status:200}):new Response(JSON.stringify({success:false,reason:'RECIPIENT_NOT_VERIFIED'}),{status:403});
 const p=new EmailProvider(env,fetchImpl);const r=await p.testDelivery();assert.equal(r.success,false);assert.equal(r.reason,'RECIPIENT_NOT_VERIFIED');assert.equal(r.status,403);
});



test('Worker sending DNS checks use the channel bounce records and do not require A or PTR',async()=>{
 const lookup={resolveMx:async()=>[{exchange:'mx.example.test',priority:10}],resolveTxt:async name=>name.startsWith('cf-bounce._domainkey.')?[["v=DKIM1; k=rsa; p=QUJDREVGR0g="]]:name.startsWith('_dmarc.')?[["v=DMARC1; p=reject;"]]:[["v=spf1 include:example.test -all"]],resolve4:async()=>{const e=Error('no A');e.code='ENODATA';throw e;},reverse:async()=>['host.example.test']};
 const p=new EmailProvider({MAIL_PUBLIC_IP:'192.0.2.1'},fetch, null, lookup);const d=await p.verifySendingDomainDns('example.test');
 assert.equal(d.verified,true);assert.equal(d.mx,true);assert.equal(d.spf,true);assert.equal(d.dkim,true);assert.equal(d.dmarc,true);assert.equal(d.a,false);assert.equal(d.ptr,true);assert.equal(d.aRequired,false);assert.equal(d.ptrRequired,false);
});

test('Resend transactional transport requires a verified sender domain and returns the provider message ID',async()=>{
 const calls=[];
 const p=new EmailProvider({RESEND_API_KEY:'test-resend-key',RESEND_SENDING_DOMAIN:'lynli.me'},async(url,opts={})=>{
  calls.push({url,opts});
  if(String(url).endsWith('/domains'))return {ok:true,json:async()=>({data:[{name:'lynli.me',status:'verified'}]})};
  if(String(url).endsWith('/emails'))return {ok:true,json:async()=>({id:'resend-message-1'})};
  throw new Error('unexpected request');
 });
 const result=await p.sendResend({from:'Boss@lynli.me',to:'external@example.net',subject:'Test',text:'Plain text',html:'<p>HTML</p>'});
 assert.equal(result.accepted,true);assert.equal(result.queueId,'resend-message-1');
 assert.equal(calls.length,2);assert.equal(calls[1].opts.method,'POST');
 assert.equal(JSON.parse(calls[1].opts.body).from,'Boss@lynli.me');
 assert.equal(calls[1].opts.headers.authorization,'Bearer test-resend-key');
});
test('Resend transactional transport refuses an unverified domain and never attempts a send',async()=>{
 let sends=0;
 const p=new EmailProvider({RESEND_API_KEY:'test-resend-key',RESEND_SENDING_DOMAIN:'lynli.me'},async(url)=>String(url).endsWith('/domains')?{ok:true,json:async()=>({data:[{name:'lynli.me',status:'pending'}]})}:{ok:true,json:async()=>{sends++;return {id:'unexpected'};}});
 await assert.rejects(()=>p.sendResend({from:'Boss@lynli.me',to:'external@example.net',subject:'Test',text:'x'}),e=>e.message==='RESEND_SENDING_DOMAIN_NOT_VERIFIED');
 assert.equal(sends,0);
});
test('Resend transactional transport rejects sender addresses outside the verified domain',async()=>{
 const p=new EmailProvider({RESEND_API_KEY:'test-resend-key',RESEND_SENDING_DOMAIN:'lynli.me'},async(url)=>({ok:true,json:async()=>({data:[{name:'lynli.me',status:'verified'}]})}));
 await assert.rejects(()=>p.sendResend({from:'Boss@other.example',to:'external@example.net',subject:'Test',text:'x'}),e=>e.message==='MAIL_SENDER_DOMAIN_NOT_ALLOWED');
});
