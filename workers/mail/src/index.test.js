import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './index.js';

test('Worker health is not marked ready without configured storage and send/receive domains',async()=>{
 const r=await worker.fetch(new Request('https://mail.example.test/health'),{});
 const d=await r.json();assert.equal(r.status,200);assert.equal(d.status,'ok');
 assert.equal(d.mailStoreReady,false);assert.equal(d.sendReady,false);assert.equal(d.receiveReady,false);
});

test('mailbox provisioning API rejects requests without the private server key',async()=>{
 const r=await worker.fetch(new Request('https://mail.example.test/mailboxes',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({domain:'example.com',prefix:'test',userRef:'u1'})}),{QTDNS_MAIL_API_KEY:'server-key',QTDNS_MAIL_SSO_SECRET:'sso'});
 assert.equal(r.status,401);assert.equal((await r.json()).message,'服务暂不可用');
});

test('invalid or expired SSO token cannot create a web session',async()=>{
 const r=await worker.fetch(new Request('https://mail.example.test/sso?token=invalid'),{QTDNS_MAIL_SSO_SECRET:'sso'});
 assert.equal(r.status,401);
});

test('unknown inbound mailbox is rejected rather than silently dropped',async()=>{
 let rejected='';const env={MAIL_DB:{prepare(){return {bind(){return {first:async()=>null};}}}}};
 await worker.email({to:'missing@example.com',setReject(v){rejected=v;}},env);
 assert.equal(rejected,'Mailbox unavailable');
});


test('login page and password login endpoint are served on the same-origin mailbox path',async()=>{
 const page=await worker.fetch(new Request('https://mail.example.test/'),{});
 assert.equal(page.status,200);assert.match(await page.text(),/QT DNS 邮箱/);
 const denied=await worker.fetch(new Request('https://mail.example.test/login',{method:'POST',body:new URLSearchParams({email:'a@example.com',password:'wrong'})}),{MAIL_DB:{prepare(){return {bind(){return {first:async()=>null};}}}}});
 assert.equal(denied.status,401);
});

test('delivery verification endpoint refuses to claim success without a configured test recipient',async()=>{
 const env={QTDNS_MAIL_API_KEY:'api-key',QTDNS_MAIL_SSO_SECRET:'sso',MAIL_DB:{prepare(){return {bind(){return {run:async()=>({meta:{changes:1}}),first:async()=>null};}}}}};
 const r=await worker.fetch(new Request('https://mail.example.test/health/delivery-test',{method:'POST',headers:{authorization:'Bearer api-key'}}),env);
 assert.equal(r.status,503);assert.equal((await r.json()).success,false);
});