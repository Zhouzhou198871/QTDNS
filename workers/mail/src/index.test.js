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

test('one-time SSO token creates one web session and cannot be replayed',async()=>{
 const {createHmac}=await import('node:crypto'),secret='one-time-test-secret',payload=Buffer.from(JSON.stringify({mailbox:'user@example.com',exp:Math.floor(Date.now()/1000)+120,nonce:'unique-test-nonce'})).toString('base64url'),signature=createHmac('sha256',secret).update(payload).digest('base64url'),token=payload+'.'+signature;let nonceUsed=false;
 const env={QTDNS_MAIL_SSO_SECRET:secret,MAIL_DB:{prepare(sql){return {bind(){if(sql.startsWith('SELECT id,address,status FROM mailboxes'))return {first:async()=>({id:'box-1',address:'user@example.com',status:'active'})};if(sql.startsWith('INSERT OR IGNORE INTO sso_nonces'))return {run:async()=>({meta:{changes:nonceUsed?0:(nonceUsed=true,1)}})};if(sql.startsWith('INSERT INTO web_sessions'))return {run:async()=>({meta:{changes:1}})};throw new Error('unexpected query');}}}}};
 const first=await worker.fetch(new Request('https://mail.example.test/sso?token='+token),env);assert.equal(first.status,200);assert.match(first.headers.get('set-cookie')||'',/qtdns_mail_session=/);assert.match(await first.text(),/QT DNS 邮箱/);
 const replay=await worker.fetch(new Request('https://mail.example.test/sso?token='+token),env);assert.equal(replay.status,401);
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

test('Worker health checks the actual D1 and R2 bindings before reporting storage ready',async()=>{
 const env={MAIL_DB:{prepare(){return {first:async()=>({ok:1})};}},MAIL_ATTACHMENTS:{list:async()=>({objects:[]})},EMAIL:{send:async()=>({messageId:'m1'})},MAIL_FROM_DOMAIN:'example.com',MAIL_SENDING_DOMAIN_VERIFIED:'true',MAIL_SENDING_DOMAINS:'example.com',MAIL_RECEIVING_ROUTING_VERIFIED:'true',MAIL_RECEIVING_DOMAINS:'example.com'};
 const r=await worker.fetch(new Request('https://mail.example.test/health'),env);const d=await r.json();
 assert.equal(d.mailStoreReady,true);assert.equal(d.sendReady,true);assert.equal(d.receiveReady,true);
});
test('Worker refuses to create mailboxes for domains without verified send and receive routes',async()=>{
 const env={QTDNS_MAIL_API_KEY:'api-key',QTDNS_MAIL_SSO_SECRET:'sso',MAIL_ALLOWED_DOMAINS:'example.com',MAIL_SENDING_DOMAIN_VERIFIED:'true',MAIL_SENDING_DOMAINS:'example.com',MAIL_RECEIVING_ROUTING_VERIFIED:'false',MAIL_RECEIVING_DOMAINS:'',MAIL_DB:{prepare(){throw new Error('database must not be touched');}}};
 const r=await worker.fetch(new Request('https://mail.example.test/mailboxes',{method:'POST',headers:{authorization:'Bearer api-key','content-type':'application/json'},body:JSON.stringify({domain:'example.com',prefix:'test',userRef:'u1'})}),env);
 assert.equal(r.status,503);assert.equal((await r.json()).message,'完整邮箱暂未启用，服务验证完成后即可创建。');
});
test('D1 metadata ready without R2 still reports store ready and attachments disabled',async()=>{
 const env={MAIL_DB:{prepare(){return {first:async()=>({ok:1})};}}};
 const r=await worker.fetch(new Request('https://mail.example.test/health'),env);const d=await r.json();
 assert.equal(r.status,200);assert.equal(d.dbReady,true);assert.equal(d.mailStoreReady,true);assert.equal(d.attachmentsReady,false);
});
test('R2 attachment store readiness is reported as a separate flag',async()=>{
 const env={MAIL_DB:{prepare(){return {first:async()=>({ok:1})};}},MAIL_ATTACHMENTS:{list:async()=>({objects:[]})}};
 const r=await worker.fetch(new Request('https://mail.example.test/health'),env);const d=await r.json();
 assert.equal(d.attachmentsReady,true);
});
test('attachment path does not 500 when R2 binding is absent',async()=>{
 const env={QTDNS_MAIL_API_KEY:'k',QTDNS_MAIL_SSO_SECRET:'s'};
 const r=await worker.fetch(new Request('https://mail.example.test/webmail/api/attachments/a1'),env);
 assert.notEqual(r.status,500);
});
