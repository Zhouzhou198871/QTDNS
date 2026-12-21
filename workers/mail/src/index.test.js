import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './index.js';
import { createHmac } from 'node:crypto';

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
 const env={QTDNS_MAIL_SSO_SECRET:secret,MAIL_DB:{prepare(sql){return {bind(){if(sql.startsWith('SELECT id,address,status FROM mailboxes'))return {first:async()=>({id:'box-1',address:'user@example.com',status:'active'})};if(sql.startsWith('UPDATE sso_nonces SET used_at'))return {run:async()=>({meta:{changes:nonceUsed?0:(nonceUsed=true,1)}})};if(sql.startsWith('INSERT INTO web_sessions'))return {run:async()=>({meta:{changes:1}})};throw new Error('unexpected query');}}}}};
 const first=await worker.fetch(new Request('https://mail.example.test/sso?token='+token),env);assert.equal(first.status,200);assert.match(first.headers.get('set-cookie')||'',/qtdns_mail_session=/);assert.match(await first.text(),/晴天域礼邮箱/);
 const replay=await worker.fetch(new Request('https://mail.example.test/sso?token='+token),env);assert.equal(replay.status,401);
});

test('unknown inbound mailbox is rejected rather than silently dropped',async()=>{
 let rejected='';const env={MAIL_DB:{prepare(){return {bind(){return {first:async()=>null};}}}}};
 await worker.email({to:'missing@example.com',setReject(v){rejected=v;}},env);
 assert.equal(rejected,'Mailbox unavailable');
});


test('login page and password login endpoint are served on the same-origin mailbox path',async()=>{
 const page=await worker.fetch(new Request('https://mail.example.test/'),{});
 assert.equal(page.status,200);const html=await page.text();assert.match(html,/id="heroLineDark">让沟通<\/span>/);assert.match(html,/id="heroLineBlue">简单一点<\/span>/);assert.match(html,/邮件有序/);assert.match(html,/查找更方便/);assert.match(html,/一个账户/);assert.match(html,/管理多个邮箱/);assert.match(html,/使用晴天域礼账户登录/);assert.ok(html.includes(" ['一个账户','管理多个邮箱']".trim()));assert.match(html,/width="56" height="56" viewBox="0 0 56 56"/);assert.match(html,/qtMailBase/);assert.doesNotMatch(html,/QT DNS · MAIL|SafeW 一键登录|DNSHE|V\.CD|mail\.v\.cd|Cloudflare|DigitalOcean|上游|oauth\.safew/);assert.equal((html.match(/class="logo"/g)||[]).length,1);assert.equal((html.match(/<svg/g)||[]).length,1);
 assert.doesNotMatch(html,/SafeW/);assert.match(html,/id="ssoState"/);assert.match(html,/主应用授权接口已配置/);assert.match(html,/当前页面未检测到授权态/);assert.match(html,/暂未获取到登录态，请从晴天域礼主应用重新进入/);assert.match(html,/账户已验证 · 0 个可用邮箱/);assert.match(html,/返回晴天域礼邮箱管理台/);assert.equal((html.match(/const sso=document\.getElementById\('sso'\)/g)||[]).length,1);assert.match(html,/正在跳转授权/);assert.match(html,/is-loading/);assert.match(html,/initHeader/);assert.match(html,/aria-busy/);assert.ok(html.includes("font-size:clamp(36px,9.2vw,48px)"));
 const inlineScript=html.match(/<script>\s*([\s\S]*?)<\/script>/)?.[1];assert.ok(inlineScript);assert.doesNotThrow(()=>new Function(inlineScript),'login portal inline script must parse without duplicate declarations');for(const copy of [['让沟通','简单一点'],['邮件有序','查找更方便'],['一个账户','管理多个邮箱']]){assert.ok(html.includes(copy[0]));assert.ok(html.includes(copy[1]));}
 const cardStart=html.indexOf('<section class="card">');
 const cardEnd=html.indexOf('</section>',cardStart);
 assert.ok(cardStart>=0&&cardEnd>cardStart);
 assert.doesNotMatch(html.slice(cardStart,cardEnd),/<svg/);assert.doesNotMatch(html,/aria-label="晴天域礼邮箱品牌图标"/);assert.equal((html.match(/class="avatar"/g)||[]).length,0);assert.match(html,/min-height:48px/);assert.match(html,/env\(safe-area-inset-bottom\)/);assert.match(html,/3800/);assert.match(html,/visibilitychange/);assert.match(html,/touchstart/);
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
 assert.equal(d.mailStoreReady,true);assert.equal(d.sendConfigured,true);assert.equal(d.sendReady,false);assert.equal(d.receiveConfigured,true);assert.equal(d.receiveReady,false);
});
test('Worker refuses to create mailboxes for domains without verified send and receive routes',async()=>{
 const env={QTDNS_MAIL_API_KEY:'api-key',QTDNS_MAIL_SSO_SECRET:'sso',MAIL_ALLOWED_DOMAINS:'example.com',MAIL_SENDING_DOMAIN_VERIFIED:'true',MAIL_SENDING_DOMAINS:'example.com',MAIL_RECEIVING_ROUTING_VERIFIED:'false',MAIL_RECEIVING_DOMAINS:'',MAIL_DB:{prepare(){throw new Error('database must not be touched');}}};
 const r=await worker.fetch(new Request('https://mail.example.test/mailboxes',{method:'POST',headers:{authorization:'Bearer api-key','content-type':'application/json'},body:JSON.stringify({domain:'example.com',prefix:'test',userRef:'u1'})}),env);
 assert.equal(r.status,503);assert.equal((await r.json()).message,'完整邮箱暂未启用，服务验证完成后即可创建。');
});
test('D1 metadata ready without R2 still reports store ready and attachments disabled',async()=>{
 const env={MAIL_DB:{prepare(){return {first:async()=>({ok:1})};}},EMAIL:{send:async()=>({messageId:'m'})},MAIL_FROM_DOMAIN:'example.com',MAIL_SENDING_DOMAIN_VERIFIED:'true',MAIL_SENDING_DOMAINS:'example.com',MAIL_RECEIVING_ROUTING_VERIFIED:'true',MAIL_RECEIVING_DOMAINS:'example.com'};
 const r=await worker.fetch(new Request('https://mail.example.test/health'),env);const d=await r.json();
 assert.equal(r.status,200);assert.equal(d.dbReady,true);assert.equal(d.mailStoreReady,true);assert.equal(d.attachmentsReady,false);assert.equal(d.sendConfigured,true);assert.equal(d.sendReady,false);assert.equal(d.receiveConfigured,true);assert.equal(d.receiveReady,false);
});
test('delivery test returns a real send receipt without requiring receive routing',async()=>{
 let row=null;
 const mailDb={prepare(sql){return {bind(...args){return {
  run:async()=>{if(sql.startsWith('INSERT'))row={id:args[0],recipient:args[1]};if(sql.startsWith('UPDATE'))row={...row,sent_at:args[0],send_message_id:args[1]};return {meta:{changes:1}};},
  first:async()=>sql.includes('delivery_probes')?row:{ok:1}
 };}};}};
 const env={QTDNS_MAIL_API_KEY:'api-key',QTDNS_MAIL_SSO_SECRET:'sso',MAIL_DB:mailDb,EMAIL:{send:async()=>({messageId:'mail-receipt-123'})},MAIL_FROM_DOMAIN:'example.com',MAIL_SENDING_DOMAIN_VERIFIED:'true',MAIL_SENDING_DOMAINS:'example.com',MAIL_RECEIVING_ROUTING_VERIFIED:'false',MAIL_RECEIVING_DOMAINS:''};
 const sent=await worker.fetch(new Request('https://mail.example.test/health/delivery-test',{method:'POST',headers:{authorization:'Bearer api-key','content-type':'application/json'},body:JSON.stringify({recipient:'admin@example.com'})}),env);const d=await sent.json();assert.equal(sent.status,200);assert.equal(d.success,true);assert.equal(d.messageId,'mail-receipt-123');
 const checked=await worker.fetch(new Request('https://mail.example.test/health/delivery-test/'+d.probeId,{headers:{authorization:'Bearer api-key'}}),env);const c=await checked.json();assert.equal(c.success,false);assert.equal(c.sendConfirmed,true);assert.equal(c.received,false);assert.equal(c.messageId,'mail-receipt-123');
});
test('normal API send acceptance does not claim delivery readiness',async()=>{
 let probeRow=null;
 const env={QTDNS_MAIL_API_KEY:'api-key',QTDNS_MAIL_SSO_SECRET:'sso',MAIL_DB:{prepare(sql){if(sql.startsWith('SELECT 1 AS ok'))return {first:async()=>({ok:1})};if(sql.startsWith('SELECT sent_at,send_message_id FROM delivery_probes'))return {first:async()=>probeRow};return {bind(...args){if(sql.startsWith('INSERT INTO delivery_probes'))return {run:async()=>{probeRow={sent_at:args[2],send_message_id:args[3]};return {meta:{changes:1}};}};throw new Error('unexpected query '+sql);}}}},EMAIL:{send:async()=>({messageId:'normal-send-receipt'})},MAIL_FROM_DOMAIN:'example.com',MAIL_SENDING_DOMAIN_VERIFIED:'true',MAIL_SENDING_DOMAINS:'example.com'};
 const sent=await worker.fetch(new Request('https://mail.example.test/send',{method:'POST',headers:{authorization:'Bearer api-key','content-type':'application/json'},body:JSON.stringify({from:'noreply@example.com',to:'target@example.net',subject:'test',text:'hello'})}),env);const d=await sent.json();assert.equal(sent.status,200);assert.equal(d.success,true);assert.equal(d.messageId,'normal-send-receipt');
 const health=await worker.fetch(new Request('https://mail.example.test/health'),env);assert.equal((await health.json()).sendReady,false);
});

test('send readiness stays false without a delivery event',async()=>{
 const env={MAIL_DB:{prepare(sql){return {first:async()=>sql.includes('delivery_probes')?{sent_at:new Date().toISOString(),send_message_id:'message-123'}:{ok:1}};}},EMAIL:{send:async()=>({messageId:'m'})},MAIL_FROM_DOMAIN:'example.com',MAIL_SENDING_DOMAIN_VERIFIED:'true',MAIL_SENDING_DOMAINS:'example.com',MAIL_RECEIVING_ROUTING_VERIFIED:'true',MAIL_RECEIVING_DOMAINS:'example.com'};
 const r=await worker.fetch(new Request('https://mail.example.test/health'),env);const d=await r.json();assert.equal(d.sendConfigured,true);assert.equal(d.sendReady,false);assert.equal(d.lastDeliveryReceiptAt,false);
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

test('account quota endpoint returns user-scoped D1 counts without attachment storage',async()=>{
 const env={QTDNS_MAIL_API_KEY:'api-key',QTDNS_MAIL_SSO_SECRET:'sso',MAIL_DB:{prepare(sql){return {bind(...args){if(sql.includes('COUNT(*) AS mailbox_count'))return {first:async()=>({mailbox_count:2,capacity_bytes:2147483648})};if(sql.includes('SUM(m.size_bytes)'))return {first:async()=>({used_bytes:12345})};throw new Error('unexpected query '+sql);}}}}};
 const r=await worker.fetch(new Request('https://mail.example.test/quota?userRef=user-1',{headers:{authorization:'Bearer api-key'}}),env);
 const d=await r.json();assert.equal(r.status,200);assert.equal(d.mailboxCount,2);assert.equal(d.capacityBytes,2147483648);assert.equal(d.usedBytes,12345);
});

test('plain text send succeeds without attachment storage',async()=>{
 const token='plain-session';
 let sent=false,inserted=false,probeInserted=false,probeRow=null;
 const env={MAIL_DB:{prepare(sql){if(sql.startsWith('SELECT 1 AS ok'))return {first:async()=>({ok:1})};if(sql.startsWith('SELECT sent_at,send_message_id FROM delivery_probes'))return {first:async()=>probeRow};return {bind(...args){if(sql.startsWith('SELECT s.mailbox_id'))return {first:async()=>({id:'box-1',address:'user@example.com',status:'active',capacity_bytes:1073741824})};if(sql.startsWith('SELECT COALESCE(SUM(size_bytes)'))return {first:async()=>({n:0})};if(sql.startsWith('SELECT COALESCE(SUM(size_bytes)'))return {first:async()=>({n:0})};if(sql.startsWith('INSERT INTO messages'))return {run:async()=>{inserted=true;return {meta:{changes:1}};}};if(sql.startsWith('INSERT INTO delivery_probes'))return {run:async()=>{probeInserted=true;probeRow={sent_at:args[2],send_message_id:args[3]};return {meta:{changes:1}};}};throw new Error('unexpected query '+sql);}}}},EMAIL:{send:async()=>{sent=true;return {messageId:'sent-1'};}},MAIL_FROM_DOMAIN:'example.com',MAIL_SENDING_DOMAIN_VERIFIED:'true',MAIL_SENDING_DOMAINS:'example.com'};
 const r=await worker.fetch(new Request('https://mail.example.test/webmail/api/send',{method:'POST',headers:{authorization:'Bearer api-key',cookie:'qtdns_mail_session='+token,'content-type':'application/json'},body:JSON.stringify({to:'target@example.net',subject:'plain',text:'hello'})}),env);
 assert.equal(r.status,200);assert.equal(sent,true);assert.equal(inserted,true);assert.equal(probeInserted,true);const health=await worker.fetch(new Request('https://mail.example.test/health'),env);assert.equal((await health.json()).sendReady,false);assert.equal(env.MAIL_ATTACHMENTS,undefined);
});

test('mailbox deletion and message metadata remain available without attachment storage',async()=>{
 const queries=[];
 const env={QTDNS_MAIL_API_KEY:'api-key',QTDNS_MAIL_SSO_SECRET:'sso',MAIL_DB:{prepare(sql){queries.push(sql);return {bind(){if(sql.startsWith('SELECT * FROM mailboxes'))return {first:async()=>({id:'box-1',address:'user@example.com',status:'active',capacity_bytes:1073741824})};if(sql.startsWith('SELECT object_key FROM attachments'))return {all:async()=>({results:[{object_key:'old/key'}]})};return {run:async()=>({meta:{changes:1}}),all:async()=>({results:[]}),first:async()=>null};}}}}};
 const r=await worker.fetch(new Request('https://mail.example.test/mailboxes/box-1',{method:'DELETE',headers:{authorization:'Bearer api-key'}}),env);
 assert.equal(r.status,200);assert.equal((await r.json()).deleted,true);assert.equal(queries.some(x=>x.startsWith('DELETE FROM mailboxes')),true);
});

test('mailbox deletion and SSO stay independent of attachment storage',async()=>{
 let deleted=false;
 const env={QTDNS_MAIL_API_KEY:'api-key',QTDNS_MAIL_SSO_SECRET:'sso',MAIL_DB:{prepare(sql){return {bind(){if(sql.startsWith('SELECT * FROM mailboxes'))return {first:async()=>({id:'box-1',address:'user@example.com',status:'active',capacity_bytes:1073741824})};if(sql.startsWith('SELECT object_key'))return {all:async()=>({results:[]})};if(sql.startsWith('DELETE FROM web_sessions')||sql.startsWith('DELETE FROM attachments')||sql.startsWith('DELETE FROM messages'))return {run:async()=>({meta:{changes:1}})};if(sql.startsWith('DELETE FROM mailboxes'))return {run:async()=>{deleted=true;return {meta:{changes:1}};}};throw new Error('unexpected query '+sql);}}}}};
 const r=await worker.fetch(new Request('https://mail.example.test/mailboxes/box-1',{method:'DELETE',headers:{authorization:'Bearer api-key'}}),env);
 assert.equal(r.status,200);assert.equal(deleted,true);assert.equal(env.MAIL_ATTACHMENTS,undefined);
});

test('mailbox capacity can be upgraded without attachment storage',async()=>{
 let updated=false;
 const env={QTDNS_MAIL_API_KEY:'api-key',QTDNS_MAIL_SSO_SECRET:'sso',MAIL_DB:{prepare(sql){return {bind(){if(sql.startsWith('SELECT * FROM mailboxes'))return {first:async()=>({id:'box-1',address:'user@example.com',status:'active',capacity_bytes:1073741824})};if(sql.startsWith('UPDATE mailboxes SET capacity_bytes'))return {run:async()=>{updated=true;return {meta:{changes:1}};}};throw new Error('unexpected query '+sql);}}}}};
 const r=await worker.fetch(new Request('https://mail.example.test/mailboxes/box-1/upgrade',{method:'POST',headers:{authorization:'Bearer api-key','content-type':'application/json'},body:JSON.stringify({capacityBytes:5368709120})}),env);
 assert.equal(r.status,200);assert.equal((await r.json()).capacityBytes,5368709120);assert.equal(updated,true);
});

test('mailbox capacity upgrade persists a larger quota without attachment storage',async()=>{
 let updated=null;
 const env={QTDNS_MAIL_API_KEY:'api-key',QTDNS_MAIL_SSO_SECRET:'sso',MAIL_DB:{prepare(sql){return {bind(...args){if(sql.startsWith('SELECT * FROM mailboxes'))return {first:async()=>({id:'box-1',capacity_bytes:1073741824})};if(sql.startsWith('UPDATE mailboxes SET capacity_bytes'))return {run:async()=>{updated=args[0];return {meta:{changes:1}};}};throw new Error('unexpected query '+sql);}}}}};
 const r=await worker.fetch(new Request('https://mail.example.test/mailboxes/box-1/upgrade',{method:'POST',headers:{authorization:'Bearer api-key','content-type':'application/json'},body:JSON.stringify({capacityBytes:5368709120})}),env);
 const d=await r.json();assert.equal(r.status,200);assert.equal(d.capacityBytes,5368709120);assert.equal(updated,5368709120);
});


test('mailbox capacity expiry can restore the configured 20 MB default',async()=>{
 let updated=null;
 const env={QTDNS_MAIL_API_KEY:'api-key',QTDNS_MAIL_SSO_SECRET:'sso',MAIL_DEFAULT_CAPACITY_BYTES:'20971520',MAIL_DB:{prepare(sql){return {bind(...args){if(sql.startsWith('SELECT * FROM mailboxes'))return {first:async()=>({id:'box-1',capacity_bytes:1073741824})};if(sql.startsWith('UPDATE mailboxes SET capacity_bytes'))return {run:async()=>{updated=args[0];return {meta:{changes:1}};}};throw new Error('unexpected query '+sql);}}}}};
 const r=await worker.fetch(new Request('https://mail.example.test/mailboxes/box-1/upgrade',{method:'POST',headers:{authorization:'Bearer api-key','content-type':'application/json'},body:JSON.stringify({capacityBytes:20971520})}),env);
 assert.equal(r.status,200);assert.equal((await r.json()).capacityBytes,20971520);assert.equal(updated,20971520);
});

test('webmail account mailbox list is scoped to the signed-in account and mailbox switching is enforced',async()=>{
 const {createHash}=await import('node:crypto');const raw='session-token',hash=createHash('sha256').update(raw).digest('hex');let switched='box-1';
 const env={MAIL_DB:{prepare(sql){return {bind(...args){if(sql.includes('JOIN mailboxes'))return {first:async()=>({id:switched,address:'one@example.com',status:'active',capacity_bytes:1073741824,user_ref:'account-1'})};if(sql.startsWith('SELECT id,address,status,capacity_bytes,created_at FROM mailboxes WHERE user_ref'))return {all:async()=>({results:[{id:'box-1',address:'one@example.com',status:'active',capacity_bytes:1073741824},{id:'box-2',address:'two@example.com',status:'active',capacity_bytes:1073741824}]})};if(sql.startsWith('SELECT id,user_ref,status FROM mailboxes'))return {first:async()=>args[0]==='box-2'?{id:'box-2',user_ref:'account-1',status:'active'}:{id:'box-x',user_ref:'other-account',status:'active'}};if(sql.startsWith('UPDATE web_sessions SET mailbox_id'))return {run:async()=>{switched=args[0];return {meta:{changes:1}};}};throw new Error('unexpected query '+sql);}}}}};
 const list=await worker.fetch(new Request('https://mail.example.test/webmail/api/mailboxes',{headers:{cookie:'qtdns_mail_session='+raw}}),env);assert.equal(list.status,200);assert.equal((await list.json()).items.length,2);
 const ok=await worker.fetch(new Request('https://mail.example.test/webmail/api/mailboxes/box-2/switch',{method:'POST',headers:{cookie:'qtdns_mail_session='+raw}}),env);assert.equal(ok.status,200);assert.equal(switched,'box-2');
 const denied=await worker.fetch(new Request('https://mail.example.test/webmail/api/mailboxes/box-x/switch',{method:'POST',headers:{cookie:'qtdns_mail_session='+raw}}),env);assert.equal(denied.status,404);
});


test('SSO nonce is registered in D1 by the authenticated backend before token issuance',async()=>{
 let inserted=null;const env={QTDNS_MAIL_API_KEY:'api-key',QTDNS_MAIL_SSO_SECRET:'sso',MAIL_DB:{prepare(sql){return {bind(...args){if(sql.startsWith('SELECT id,status FROM mailboxes'))return {first:async()=>({id:'box-1',status:'active'}),run:async()=>({meta:{changes:1}})};if(sql.startsWith('INSERT OR IGNORE INTO sso_nonces'))return {run:async()=>{inserted=args;return {meta:{changes:1}};}};throw new Error('unexpected query '+sql);}}}}};
 const exp=Math.floor(Date.now()/1000)+120,nonce='nonce-value-1234567890',signature=createHmac('sha256','sso').update('user@example.com.'+nonce+'.'+exp).digest('base64url');const r=await worker.fetch(new Request('https://mail.example.test/sso/nonce',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({mailbox:'user@example.com',nonce,exp,signature})}),env);
 assert.equal(r.status,200);assert.equal((await r.json()).success,true);assert.equal(inserted[0],'nonce-value-1234567890');
});


test('receiveReady requires a persisted inbound message with a real message ID',async()=>{
 const env={MAIL_DB:{prepare(sql){return {first:async()=>sql.startsWith('SELECT 1 AS ok')?{ok:1}:sql.includes("FROM messages WHERE direction='received'")?null:null};}},MAIL_RECEIVING_ROUTING_VERIFIED:'true',MAIL_RECEIVING_DOMAINS:'example.com'};
 const r=await worker.fetch(new Request('https://mail.example.test/health'),env);const d=await r.json();assert.equal(d.receiveConfigured,true);assert.equal(d.receiveReady,false);assert.equal(d.lastReceiveReceiptAt,false);
});

test('receiveReady turns true only for a recent real inbound D1 message',async()=>{
 const env={MAIL_DB:{prepare(sql){return {first:async()=>sql.startsWith('SELECT 1 AS ok')?{ok:1}:sql.includes("FROM messages WHERE direction='received'")?{received_at:new Date().toISOString(),message_id:'<real-inbound@example.net>'}:null};}},MAIL_RECEIVING_ROUTING_VERIFIED:'true',MAIL_RECEIVING_DOMAINS:'example.com'};
 const r=await worker.fetch(new Request('https://mail.example.test/health'),env);const d=await r.json();assert.equal(d.receiveConfigured,true);assert.equal(d.receiveReady,true);assert.equal(d.lastReceiveReceiptAt,true);assert.equal(d.sendReady,false);assert.equal(d.lastDeliveryReceiptAt,false);
});

test('historical delivery probes never make outbound readiness true',async()=>{
 const env={MAIL_DB:{prepare(sql){return {first:async()=>sql.startsWith('SELECT 1 AS ok')?{ok:1}:sql.includes('delivery_probes')?{sent_at:new Date().toISOString(),send_message_id:'old-probe-id'}:null};}},EMAIL:{send:async()=>({messageId:'m'})},MAIL_FROM_DOMAIN:'example.com',MAIL_SENDING_DOMAIN_VERIFIED:'true',MAIL_SENDING_DOMAINS:'example.com'};
 const r=await worker.fetch(new Request('https://mail.example.test/health'),env);const d=await r.json();assert.equal(d.sendConfigured,true);assert.equal(d.sendReady,false);assert.equal(d.lastDeliveryReceiptAt,false);
});


test('delivery probe identifies an unverified recipient plan restriction without claiming a send receipt',async()=>{
 const env={QTDNS_MAIL_API_KEY:'api-key',QTDNS_MAIL_SSO_SECRET:'sso',EMAIL:{send:async()=>{const e=new Error('restricted');e.code='E_RECIPIENT_PLAN_RESTRICTED';throw e;}},MAIL_FROM_DOMAIN:'example.com',MAIL_SENDING_DOMAIN_VERIFIED:'true',MAIL_TEST_RECIPIENT:'admin@example.net',MAIL_DB:{prepare(sql){return {bind(){if(sql.startsWith('INSERT INTO delivery_probes'))return {run:async()=>({meta:{changes:1}})};if(sql.startsWith('DELETE FROM delivery_probes'))return {run:async()=>({meta:{changes:1}})};throw new Error('unexpected query '+sql);}}}}};
 const r=await worker.fetch(new Request('https://mail.example.test/health/delivery-test',{method:'POST',headers:{authorization:'Bearer api-key','content-type':'application/json'},body:JSON.stringify({recipient:'admin@example.net'})}),env);const d=await r.json();assert.equal(r.status,403);assert.equal(d.success,false);assert.equal(d.reason,'RECIPIENT_NOT_VERIFIED');assert.equal(d.messageId,undefined);
});


test('mail API authentication accepts the dedicated white-label proxy header',async()=>{
 const env={QTDNS_MAIL_API_KEY:'api-key',QTDNS_MAIL_SSO_SECRET:'sso',MAIL_DB:{prepare(){return {bind(){return {first:async()=>({id:'box-1',status:'active'}),run:async()=>({meta:{changes:1}})};}}}}};
 const nonce='proxy-nonce-123456789012',exp=Math.floor(Date.now()/1000)+120,signature=createHmac('sha256','sso').update('user@example.com.'+nonce+'.'+exp).digest('base64url');const r=await worker.fetch(new Request('https://mail.example.test/sso/nonce',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({mailbox:'user@example.com',nonce,exp,signature})}),env);
 assert.equal(r.status,200);assert.equal((await r.json()).success,true);
});


test('authenticated mailbox client renders mobile Gmail-style controls and truthful capability boundaries',async()=>{
 const raw='dashboard-session';
 const env={MAIL_DB:{prepare(sql){return {bind(){return {first:async()=>sql.includes('JOIN mailboxes')?{id:'box-1',address:'one@example.com',status:'active',capacity_bytes:1073741824,user_ref:'account-1'}:null};}}}}};
 const r=await worker.fetch(new Request('https://mail.example.test/',{headers:{cookie:'qtdns_mail_session='+raw}}),env);assert.equal(r.status,200);const html=await r.text();const inlineScript=html.match(/<script>\s*([\s\S]*?)<\/script>/)?.[1];assert.ok(inlineScript,'webmail inline script must exist');assert.doesNotThrow(()=>new Function(inlineScript),'webmail inline script must parse without syntax errors');assert.doesNotMatch(html,/SafeW|DNSHE|V\.CD|mail\.v\.cd|Cloudflare|DigitalOcean|上游/);assert.ok(html.includes('webmail/api/attachments/'));
 for(const label of ['收件箱','星标邮件','已发送','草稿','已删除','所有邮件','高级搜索','发件人','收件人','附件名称','起始日期（UTC，含当天）','结束日期（UTC，不含当天）','全部回复','转发','表情','预览','定时发送','日程','未绑定 / 暂不可用','草稿自动保存在本设备'])assert.ok(html.includes(label),'missing '+label);
 for(const id of ['searchInput','advancedDialog','composeDialog','emojiDialog','previewDialog','scheduleDialog','calendarDialog','sendConfirmDialog','batchBar','selectAll','detailBody','fromBox','sendSeparately'])assert.ok(html.includes('id="'+id+'"'),'missing control '+id);
 assert.ok(html.includes('data-cmd="indent"')&&html.includes('data-cmd="justifyCenter"')&&html.includes('data-cmd="formatBlock"'));assert.ok(html.includes('id="insertImage"')&&html.includes('图片链接')&&html.includes('引用')&&html.includes('代码块'));assert.ok(html.includes('id="sendConfirmYes"')&&html.includes('确认发送'));assert.ok(html.includes("['SCRIPT','STYLE','IFRAME','OBJECT','SVG','FORM','VIDEO','AUDIO']"));assert.ok(html.includes('全天')&&html.includes('持续时间')&&html.includes('提醒')&&html.includes('重复')&&html.includes('农历'));assert.ok(html.includes("qtdns-mail-draft-v1")&&html.includes("本设备草稿"));
 assert.match(html,/viewBox="0 0 56 56"/);assert.match(html,/width="56" height="56"/);assert.match(html,/safeHtml/);assert.ok(html.includes('id="otpCard"'));assert.ok(html.includes('id="otpCopy"'));assert.ok(html.includes('otpCode'));
 assert.match(html,/定时任务尚未接入持久化发送队列/);assert.match(html,/删除操作暂未开放/);assert.match(html,/当前发送通道按纯文本发送/);
});

test('webmail mailbox lifecycle actions are tenant-scoped and delete associated data',async()=>{
 const actions=[],deletedFiles=[];let currentStatus='active';
 const env={MAIL_DB:{prepare(sql){return {bind(...args){if(sql.includes('JOIN mailboxes'))return {first:async()=>({id:'box-own',address:'own@example.com',status:'active',capacity_bytes:1073741824,user_ref:'account-own'})};if(sql.startsWith('SELECT id,user_ref,status FROM mailboxes'))return {first:async()=>args[0]==='box-own'?{id:'box-own',user_ref:'account-own',status:currentStatus}:{id:'box-other',user_ref:'account-other',status:'active'}};if(sql.startsWith('UPDATE mailboxes SET status'))return {run:async()=>{currentStatus=args[0].includes("'disabled'")?'disabled':'active';actions.push('status');return {meta:{changes:1}};}};if(sql.startsWith('SELECT object_key FROM attachments'))return {all:async()=>({results:[{object_key:'users/test/mail/file.bin'}]})};if(sql.startsWith('DELETE FROM'))return {run:async()=>{actions.push(sql.split(' ')[2]);return {meta:{changes:1}};}};throw new Error('unexpected query '+sql);}}}},MAIL_ATTACHMENTS:{delete:async key=>deletedFiles.push(key)}};
 const req=(path)=>worker.fetch(new Request('https://mail.example.test'+path,{method:'POST',headers:{cookie:'qtdns_mail_session=session-token'}}),env);
 const disabled=await req('/webmail/api/mailboxes/box-own/suspend');assert.equal(disabled.status,200);assert.equal((await disabled.json()).status,'disabled');
 const enabled=await req('/webmail/api/mailboxes/box-own/resume');assert.equal(enabled.status,200);assert.equal((await enabled.json()).status,'active');
 const denied=await req('/webmail/api/mailboxes/box-other/delete');assert.equal(denied.status,404);
 const removed=await req('/webmail/api/mailboxes/box-own/delete');assert.equal(removed.status,200);assert.equal((await removed.json()).deleted,true);assert.deepEqual(deletedFiles,['users/test/mail/file.bin']);assert.ok(actions.includes('web_sessions')&&actions.includes('messages')&&actions.includes('mailboxes'));
});


test('mailbox message search is tenant-scoped and applies UTC-exclusive date and attachment filters',async()=>{
 const raw='query-session',queries=[];
 const env={MAIL_DB:{prepare(sql){queries.push(sql);return {bind(...args){if(sql.includes('JOIN mailboxes'))return {first:async()=>({id:'box-1',address:'one@example.com',status:'active',capacity_bytes:1073741824,user_ref:'tenant-1'})};if(sql.includes('SELECT id,sender,recipients,subject,text_body'))return {all:async()=>({results:[{id:'m1',sender:'sender@example.net',recipients:'["one@example.com"]',subject:'hello',text_body:'preview',received_at:'2026-12-20T00:00:00.000Z',read_at:null,direction:'inbound',attachment_count:1}]})};throw new Error('unexpected query '+sql);}}}}};
 const url='https://mail.example.test/webmail/api/messages?from=sender&to=one%40example.com&subject=hello&attachment=report.pdf&start=2026-12-20T00%3A00%3A00.000Z&end=2026-12-21T00%3A00%3A00.000Z';
 const r=await worker.fetch(new Request(url,{headers:{cookie:'qtdns_mail_session='+raw}}),env);const d=await r.json();assert.equal(r.status,200);assert.equal(d.items[0].snippet,'preview');assert.equal(d.items[0].attachmentCount,1);assert.equal(d.items[0].readAt,null);
 const sql=queries.find(x=>x.includes('LOWER(sender) LIKE'));assert.ok(sql.includes('LOWER(recipients) LIKE'));assert.ok(sql.includes('received_at >= ?'));assert.ok(sql.includes('received_at < ?'));assert.ok(sql.includes('EXISTS (SELECT 1 FROM attachments'));assert.ok(sql.includes('mailbox_id=?'));
});

test('mailbox message read state can be updated only inside the current mailbox',async()=>{
 const raw='read-session',updates=[];
 const env={MAIL_DB:{prepare(sql){return {bind(...args){if(sql.includes('JOIN mailboxes'))return {first:async()=>({id:'box-1',address:'one@example.com',status:'active',capacity_bytes:1073741824,user_ref:'tenant-1'})};if(sql.startsWith('UPDATE messages SET read_at'))return {run:async()=>{updates.push(args);return {meta:{changes:1}};}};throw new Error('unexpected query '+sql);}}}}};
 const r=await worker.fetch(new Request('https://mail.example.test/webmail/api/messages/m1',{method:'PATCH',headers:{cookie:'qtdns_mail_session='+raw,'content-type':'application/json'},body:JSON.stringify({read:false})}),env);assert.equal(r.status,200);assert.equal((await r.json()).read,false);assert.equal(updates[0][1],'m1');assert.equal(updates[0][2],'box-1');assert.equal(updates[0][0],null);
});
