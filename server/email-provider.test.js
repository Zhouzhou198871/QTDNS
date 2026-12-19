'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {EmailProvider,ImapSmtpAdapter}=require('./email-provider');
const {CloudDns}=require('./email-dns');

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
 const calls=[];const fetchImpl=async(url,opts={})=>{calls.push({url,method:opts.method||'GET',authorization:opts.headers?.authorization});if(url.endsWith('/health'))return {ok:true,json:async()=>({status:'ok'})};if(url.endsWith('/mailboxes'))return {ok:true,json:async()=>({id:'remote-1',address:'user@example.com',status:'active'})};return {ok:true,json:async()=>({success:true})};};
 const p=new EmailProvider({EMAIL_PROVIDER_MODE:'http_mail_api',EMAIL_API_BASE:'https://mail-api.example.test',EMAIL_API_KEY:'test-key',EMAIL_WEBMAIL_URL:'https://dns.example.test/mail',EMAIL_WEBMAIL_SSO_SECRET:'sso-secret',ENABLE_REAL_MAIL_PROVISION:'true'},fetchImpl);assert.equal(p.getStatus().mailboxEnabled,false);assert.equal((await p.probe()).verified,true);assert.equal(p.getStatus().mailboxEnabled,true);const m=await p.createMailbox('example.com','user');assert.equal(m.address,'user@example.com');assert.ok(calls.every(x=>x.authorization==='Bearer test-key'));assert.match(await p.getWebmailSsoUrl(m.address),/\/sso\?token=/);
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