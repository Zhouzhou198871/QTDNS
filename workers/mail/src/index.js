import PostalMime from 'postal-mime';

const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8',...headers}});
const b64u=(s)=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));
const enc=new TextEncoder();
const hex=(bytes)=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
const sha=async value=>hex(await crypto.subtle.digest('SHA-256',enc.encode(value)));
const random=(n=24)=>{const b=crypto.getRandomValues(new Uint8Array(n));return btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');};
const safeEqual=(a,b)=>{const x=enc.encode(String(a)),y=enc.encode(String(b));if(x.length!==y.length)return false;let d=0;for(let i=0;i<x.length;i++)d|=x[i]^y[i];return d===0;};
const now=()=>new Date().toISOString();
async function passwordHash(password,salt=random(16)){const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:b64u(salt),iterations:210000,hash:'SHA-256'},key,256);return salt+'.'+btoa(String.fromCharCode(...new Uint8Array(bits)));}
async function verifyPassword(password,stored){const [salt,hash]=String(stored||'').split('.');if(!salt||!hash)return false;return safeEqual(await passwordHash(password,salt),stored);}
async function hmacVerify(secret,payload,signature){const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);return crypto.subtle.verify('HMAC',key,b64u(signature),enc.encode(payload));}
const API=(env)=>Boolean(env.QTDNS_MAIL_API_KEY&&env.QTDNS_MAIL_SSO_SECRET);
async function apiAuth(req,env){const got=(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,'');return API(env)&&safeEqual(got,env.QTDNS_MAIL_API_KEY);}
async function session(req,env){const raw=(req.headers.get('cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('qtdns_mail_session='))?.slice(19);if(!raw)return null;const hash=await sha(raw),row=await env.MAIL_DB.prepare('SELECT s.mailbox_id AS id,m.address,m.status,m.capacity_bytes,m.user_ref FROM web_sessions s JOIN mailboxes m ON m.id=s.mailbox_id WHERE s.id_hash=? AND s.expires_at>?').bind(hash,Math.floor(Date.now()/1000)).first();return row&&row.status==='active'?row:null;}
async function consumeSso(token,env){
 const parts=String(token||'').split('.'),payload=parts[0],sig=parts[1];
 const reject=reason=>{console.warn('mail_sso_rejected',JSON.stringify({reason,at:now()}));return {mailbox:null,reason};};
 if(parts.length!==2||!payload||!sig)return reject('token_malformed');
 let valid=false;try{valid=await hmacVerify(env.QTDNS_MAIL_SSO_SECRET||'',payload,sig);}catch{}
 if(!valid)return reject('signature_invalid');
 let data;try{data=JSON.parse(new TextDecoder().decode(b64u(payload)));}catch{return reject('payload_invalid');}
 const current=Math.floor(Date.now()/1000),expires=Number(data.exp);
 if(!Number.isFinite(expires)||expires<current)return reject('token_expired');
 if(expires>current+300)return reject('token_expiry_out_of_range');
 if(!data.mailbox||!data.nonce||String(data.nonce).length<16)return reject('nonce_invalid');
 if(!env.MAIL_DB)return reject('service_not_ready');
 let mailbox;try{mailbox=await env.MAIL_DB.prepare('SELECT id,address,status FROM mailboxes WHERE address=?').bind(String(data.mailbox).toLowerCase()).first();}catch{return reject('service_not_ready');}
 if(!mailbox)return reject('mailbox_not_found');
 if(mailbox.status!=='active')return reject('mailbox_disabled');
 let nonce;try{nonce=await env.MAIL_DB.prepare('UPDATE sso_nonces SET used_at=? WHERE nonce=? AND expires_at>=? AND used_at IS NULL').bind(current,String(data.nonce),current).run();}catch{return reject('service_not_ready');}
 if(!nonce.meta?.changes)return reject('nonce_invalid');
 return {mailbox,reason:null};
}
const LOGIN_HTML=String.raw`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#f4f7ff"><title>晴天域礼邮箱 · 登录</title><style>
:root{color-scheme:light;--blue:#2864e8;--ink:#17243b;--muted:#73809a;--line:#e7ecf5}*{box-sizing:border-box}body{margin:0;min-height:100vh;background:radial-gradient(ellipse at 50% 4%,#e9f0ff 0,transparent 48%),#f5f7fc;color:var(--ink);font:15px/1.55 Inter,-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif}.bar{height:76px;display:flex;align-items:center;max-width:1120px;padding:0 26px;margin:auto}.brand{display:flex;align-items:center;gap:12px;font-weight:750;letter-spacing:.2px}.logo{width:38px;height:38px;border-radius:12px;background:linear-gradient(145deg,#3478f6,#2353cf);display:grid;place-items:center;box-shadow:0 7px 18px #2864e833}.logo svg{width:23px;height:23px}.brand small{display:block;color:#8490a5;font-size:11px;font-weight:550;letter-spacing:1.1px}.hero{max-width:1120px;margin:58px auto 0;padding:0 24px;text-align:center}.eyebrow{display:inline-flex;align-items:center;gap:7px;border:1px solid #dce6fa;background:#ffffffa8;color:#4266a9;border-radius:99px;padding:6px 12px;font-size:12px;font-weight:650}.dot{width:6px;height:6px;border-radius:50%;background:#3e7af0}.hero h1{font-size:clamp(30px,5vw,46px);line-height:1.2;letter-spacing:-1.6px;margin:19px 0 12px;font-weight:780}.hero p{margin:0;color:var(--muted);font-size:15px}.card{width:min(100% - 36px,438px);margin:36px auto 0;padding:30px 32px 28px;background:#fff;border:1px solid #e9edf5;border-radius:22px;box-shadow:0 18px 55px #213c7010,0 3px 10px #213c7008}.avatar{width:58px;height:58px;margin:0 auto 15px;border-radius:19px;background:#edf3ff;color:#3471eb;display:grid;place-items:center}.avatar svg{width:29px;height:29px}.card h2{font-size:20px;margin:0 0 5px;font-weight:730}.sub{font-size:13px;color:#8994a8;margin:0 0 20px}.primary{width:100%;height:49px;border:0;border-radius:12px;background:linear-gradient(100deg,#3478f6,#245bdc);color:#fff;font-size:14px;font-weight:700;box-shadow:0 8px 18px #2864e82b;cursor:pointer}.primary:disabled{opacity:.6;cursor:wait}.divider{display:flex;align-items:center;gap:12px;color:#a0a9b9;font-size:11px;margin:19px 0}.divider:before,.divider:after{content:"";height:1px;background:#edf0f5;flex:1}.field{text-align:left;margin:0 0 13px}.field label{display:block;font-size:12px;font-weight:650;color:#56647b;margin:0 0 6px}.field input{width:100%;height:46px;border:1px solid #e1e7f0;border-radius:10px;padding:0 13px;outline:none;color:var(--ink);background:#fff}.field input:focus{border-color:#7ea5f8;box-shadow:0 0 0 3px #2864e814}.secondary{width:100%;height:46px;border:1px solid #dce4f0;border-radius:11px;background:#fff;color:#31415e;font-weight:680;cursor:pointer}.notice{min-height:18px;margin:12px 0 0;color:#748198;font-size:12px;text-align:center}.links{margin:18px 0 0;color:#8994a8;font-size:12px}.links a{color:#326be4;text-decoration:none;font-weight:650}.footer{text-align:center;color:#a1aabc;font-size:11px;margin:32px 0 24px}.chooser{display:none;margin-top:14px;text-align:left;border-top:1px solid #edf0f5;padding-top:12px}.chooser button{display:block;width:100%;text-align:left;padding:10px 12px;border:1px solid #e6ebf3;border-radius:10px;background:#fff;margin:7px 0;color:#31415e;cursor:pointer}.chooser small{display:block;color:#8994a8;margin-top:2px}@media(max-width:560px){.bar{height:66px;padding:0 18px}.hero{margin-top:38px;padding:0 18px}.hero h1{letter-spacing:-1px}.card{margin-top:28px;padding:25px 21px 23px;border-radius:18px}.footer{margin-top:26px}}
</style></head><body><header class="bar"><div class="brand"><span class="logo"><svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 16.5 12 4l8 12.5H4Z"/><path d="M8 16.5 12 10l4 6.5"/><path d="M6.5 20h11"/></svg></span><span>晴天域礼邮箱<small>QT DNS · MAIL</small></span></div></header><main><section class="hero"><span class="eyebrow"><i class="dot"></i> 安全 · 简洁 · 高效</span><h1>一个账户，管理多个邮箱。</h1><p>在一个清晰、安全的空间里，管理你的邮件与域名服务。</p></section><section class="card"><div class="avatar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/></svg></div><h2>登录邮箱</h2><p class="sub">选择账户登录，继续管理你的邮箱</p><button class="primary" id="sso" type="button">使用晴天域礼账户登录</button><div id="chooser" class="chooser"></div><div class="divider">或使用邮箱账号登录</div><form method="post" action="/mail/login" autocomplete="on"><div class="field"><label for="email">邮箱地址</label><input id="email" name="email" type="email" required autocomplete="username" placeholder="name@example.com"></div><div class="field"><label for="password">邮箱密码</label><input id="password" name="password" type="password" required autocomplete="current-password" placeholder="请输入邮箱密码"></div><button class="secondary" type="submit">登录邮箱</button></form><div class="notice" id="notice" aria-live="polite"></div><div class="links">没有账号？<a href="/">去领取域名 / 注册</a></div></section></main><footer class="footer">© QT DNS · 晴天域礼</footer><script>
const sso=document.getElementById('sso'),notice=document.getElementById('notice'),chooser=document.getElementById('chooser');
const initData=()=>window.SafeW?.WebApp?.initData||window.Telegram?.WebApp?.initData||window.safew?.initData||'';
async function enter(item,data){sso.disabled=true;notice.textContent='正在安全验证…';try{const r=await fetch('/api/v1/email/webmail/sso?mailbox='+encodeURIComponent(item.id),{headers:{'X-SafeW-Init-Data':data}});const d=await r.json();if(!r.ok||!d.url)throw Error(d.code==='WEBMAIL_NOT_CONFIGURED'?'邮箱登录服务暂未就绪，请使用邮箱账号密码登录。':'当前邮箱暂不可用，请稍后重试。');location.assign(d.url);}catch(e){notice.textContent=e.message||'暂时无法登录，请稍后重试。';sso.disabled=false;}}
sso.addEventListener('click',async()=>{const data=initData();if(!data){notice.textContent='请从晴天域礼小程序打开此页面，或使用邮箱账号密码登录。';return;}sso.disabled=true;notice.textContent='正在读取账户邮箱…';try{const r=await fetch('/api/v1/email/records',{headers:{'X-SafeW-Init-Data':data}}),d=await r.json();if(!r.ok)throw Error('账户验证暂未完成，请重新从小程序打开。');const items=(d.items||[]).filter(x=>x.kind==='mailbox'&&x.status==='active'&&x.id);if(!items.length){notice.textContent='当前账户尚未开通可用邮箱。请先领取域名并完成邮箱开通。';sso.disabled=false;return;}chooser.replaceChildren();if(items.length===1){await enter(items[0],data);return;}const label=document.createElement('p');label.textContent='请选择要进入的邮箱';label.style.cssText='font-size:12px;color:#748198;margin:0 0 8px';chooser.append(label);for(const item of items){const b=document.createElement('button');b.type='button';b.textContent=item.address||'邮箱账户';b.addEventListener('click',()=>enter(item,data));chooser.append(b);}chooser.style.display='block';notice.textContent='已找到 '+items.length+' 个可用邮箱。';sso.disabled=false;}catch(e){notice.textContent=e.message||'账户登录暂不可用。';sso.disabled=false;}});
</script></body></html>`;
const WEBMAIL=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>QT DNS 邮箱</title><style>*{box-sizing:border-box}body{margin:0;background:#f5f7fb;color:#182230;font:15px system-ui,-apple-system,sans-serif}.top{background:#fff;border-bottom:1px solid #e5eaf1;padding:16px max(18px,calc((100vw - 980px)/2));display:flex;justify-content:space-between}.wrap{max-width:980px;margin:24px auto;padding:0 16px}.panel{background:#fff;border:1px solid #e5eaf1;border-radius:16px;padding:18px;margin-bottom:16px}.msg{padding:14px 4px;border-bottom:1px solid #edf0f4;cursor:pointer}.muted{color:#667085;font-size:13px}button{min-height:44px;border:0;border-radius:10px;padding:0 16px;background:#2463eb;color:#fff;font-weight:600}input,textarea{width:100%;min-height:44px;padding:10px;border:1px solid #d5dce6;border-radius:10px;margin:6px 0 12px}textarea{min-height:110px}#body{white-space:pre-wrap;overflow-wrap:anywhere}a{color:#2463eb}.mail-layout{display:grid;grid-template-columns:230px minmax(0,1fr);gap:16px}.side{align-self:start}.box-link{display:block;width:100%;text-align:left;background:#fff;color:#34435c;border:1px solid #e8edf5;border-radius:10px;margin:8px 0;padding:10px 12px;min-height:0}.box-link.active{background:#edf3ff;border-color:#cbdcff;color:#245bdc}.box-link small{display:block;color:#8490a5;font-weight:400;margin-top:3px}.content{min-width:0}@media(max-width:720px){.mail-layout{display:block}.side{margin-bottom:14px}.box-link{display:inline-block;width:auto;max-width:100%;margin:8px 6px 0 0}}@media(min-width:720px){.grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}}</style><header class="top"><b>晴天域礼邮箱</b><span id="who" class="muted"></span><span id="usage" class="muted"></span></header><main class="wrap mail-layout"><aside class="panel side"><b>我的邮箱</b><div id="mailboxes" class="muted">正在读取邮箱列表…</div><p class="muted">每个邮箱独立收发，容量与状态分别统计。</p><a href="/">返回账户中心</a></aside><div class="content"><section class="panel"><div style="display:flex;justify-content:space-between;align-items:center"><b>收件箱</b><button onclick="load()">刷新</button></div><div id="list" class="muted">正在读取…</div></section><div class="grid"><section class="panel"><b>邮件内容</b><h3 id="subject">选择一封邮件</h3><div id="meta" class="muted"></div><p id="body"></p><div id="files"></div></section><section class="panel"><b>写邮件</b><form id="send"><label>收件人</label><input name="to" type="email" required><label>主题</label><input name="subject" required><label>正文</label><textarea name="text" required></textarea><label>附件</label><input name="files" type="file" multiple><button>发送邮件</button><div id="notice" class="muted" aria-live="polite"></div></form></section></div></div></main><script>
const api=async(path,opts={})=>{const r=await fetch('webmail/api'+path,{...opts,headers:{...(opts.headers||{}),...(opts.body?{'content-type':'application/json'}:{})}});const d=await r.json();if(!r.ok)throw Error(d.message||'操作未完成');return d};
let selected=null;
async function load(){try{const boxes=await api('/mailboxes');const mailboxList=document.querySelector('#mailboxes');mailboxList.replaceChildren();for(const box of boxes.items||[]){const b=document.createElement('button');b.className='box-link'+(box.id===boxes.activeMailboxId?' active':'');b.textContent=box.address;const small=document.createElement('small');small.textContent=(box.status==='active'?'使用中':'已停用')+' · '+Math.max(1,Math.round(Number(box.capacity_bytes||1073741824)/1073741824))+' GB';b.append(small);b.disabled=box.status!=='active'||box.id===boxes.activeMailboxId;b.onclick=async()=>{await api('/mailboxes/'+box.id+'/switch',{method:'POST',body:JSON.stringify({})});location.reload();};mailboxList.append(b);}if(!(boxes.items||[]).length)mailboxList.textContent='当前账户暂无邮箱';const health=await fetch('/mail/health').then(r=>r.json()).catch(()=>({}));const file=document.querySelector('input[name=files]');if(!health.attachmentsReady){file.disabled=true;file.title='附件暂不可用';document.querySelector('#notice').textContent='附件暂不可用，纯文本邮件功能不受影响。';}const d=await api('/messages');document.querySelector('#who').textContent=d.mailbox;const usage=await api('/usage');document.querySelector('#usage').textContent='容量 '+Math.ceil(usage.usedBytes/1048576)+' / '+Math.ceil(usage.capacityBytes/1048576)+' MB';document.querySelector('#list').innerHTML='';for(const m of d.items){const e=document.createElement('div');e.className='msg';const b=document.createElement('b');b.textContent=m.subject||'（无主题）';const p=document.createElement('div');p.className='muted';p.textContent=m.sender+' · '+new Date(m.receivedAt).toLocaleString()+(m.otpCode?' · 验证码 '+m.otpCode:'');e.append(b,p);e.onclick=()=>openMessage(m.id);document.querySelector('#list').append(e);}if(!d.items.length)document.querySelector('#list').textContent='暂无邮件';}catch(e){document.querySelector('#list').textContent=e.message;}}
async function openMessage(id){const d=await api('/messages/'+id);selected=id;document.querySelector('#subject').textContent=d.item.subject;document.querySelector('#meta').textContent=d.item.sender+' · '+d.item.receivedAt;document.querySelector('#body').textContent=d.item.textBody||'（无纯文本正文）';document.querySelector('#files').innerHTML=d.attachmentsUnavailable?'<p class=muted>附件暂不可用，邮件正文可正常查看。</p>':'';for(const a of d.attachments){const link=document.createElement('a');link.href='webmail/api/attachments/'+a.id;link.textContent='下载 '+a.filename;link.style.display='block';document.querySelector('#files').append(link);}}
document.querySelector('#send').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target),to=f.get('to'),subject=f.get('subject'),text=f.get('text'),files=f.getAll('files').filter(x=>x.size);const attachments=[];for(const file of files){if(file.size>10*1024*1024)throw Error('单个附件不能超过 10 MB');attachments.push({filename:file.name,contentType:file.type||'application/octet-stream',data:await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=no;r.readAsDataURL(file);})});}try{await api('/send',{method:'POST',body:JSON.stringify({to,subject,text,attachments})});document.querySelector('#notice').textContent='邮件已提交发送，请以发送记录为准。';e.target.reset();}catch(x){document.querySelector('#notice').textContent=x.message;}};
load();
</script></html>`;
async function handleApi(req,env,url){
 if(url.pathname==='/health'&&req.method==='GET'){
  let dbReady=false,r2Ready=false;
  try{const row=await env.MAIL_DB.prepare('SELECT 1 AS ok').first();dbReady=Number(row?.ok)===1;}catch{}
  try{if(env.MAIL_ATTACHMENTS){await env.MAIL_ATTACHMENTS.list({limit:1});r2Ready=true;}}catch{}
  const sending=(String(env.MAIL_SENDING_DOMAINS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean));
  const receiving=(String(env.MAIL_RECEIVING_DOMAINS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean));
  let receiptReady=false,receiveReceiptReady=false;try{const receipt=await env.MAIL_DB.prepare('SELECT sent_at,send_message_id FROM delivery_probes WHERE sent_at IS NOT NULL AND send_message_id IS NOT NULL ORDER BY sent_at DESC LIMIT 1').first();receiptReady=Boolean(receipt?.sent_at&&receipt?.send_message_id&&Date.now()-Date.parse(receipt.sent_at)<86400000);}catch{}try{const received=await env.MAIL_DB.prepare('SELECT received_at FROM delivery_probes WHERE received_at IS NOT NULL ORDER BY received_at DESC LIMIT 1').first();receiveReceiptReady=Boolean(received?.received_at&&Date.now()-Date.parse(received.received_at)<86400000);}catch{}
  const sendConfigured=Boolean(env.EMAIL&&env.MAIL_FROM_DOMAIN&&env.MAIL_SENDING_DOMAIN_VERIFIED==='true'&&sending.includes(String(env.MAIL_FROM_DOMAIN).toLowerCase()));
  const receiveConfigured=Boolean(dbReady&&env.MAIL_RECEIVING_ROUTING_VERIFIED==='true'&&receiving.length>0);return json({status:'ok',dbReady,mailStoreReady:dbReady,attachmentsReady:r2Ready,sendConfigured,sendReady:sendConfigured&&receiptReady,receiveConfigured,receiveReady:receiveConfigured&&receiveReceiptReady,lastDeliveryReceiptAt:receiptReady,lastReceiveReceiptAt:receiveReceiptReady});
 }
 if(!await apiAuth(req,env))return json({message:'服务暂不可用'},400+1);
 if(url.pathname==='/sso/nonce'&&req.method==='POST'){
  const b=await req.json().catch(()=>({})),mailboxAddress=String(b.mailbox||'').trim().toLowerCase(),nonce=String(b.nonce||''),expires=Number(b.exp),current=Math.floor(Date.now()/1000);
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mailboxAddress)||!/^[A-Za-z0-9_-]{16,128}$/.test(nonce)||!Number.isFinite(expires)||expires<=current||expires>current+300)return json({success:false,message:'登录验证信息无效'},400);
  const mailbox=await env.MAIL_DB.prepare('SELECT id,status FROM mailboxes WHERE address=?').bind(mailboxAddress).first();if(!mailbox)return json({success:false,reason:'MAILBOX_NOT_FOUND'},404);if(mailbox.status!=='active')return json({success:false,reason:'MAILBOX_DISABLED'},409);
  try{const saved=await env.MAIL_DB.prepare('INSERT OR IGNORE INTO sso_nonces(nonce,expires_at,used_at) VALUES(?,?,NULL)').bind(nonce,expires).run();if(!saved.meta?.changes)return json({success:false,reason:'NONCE_ALREADY_EXISTS'},409);return json({success:true,expiresAt:expires});}catch{return json({success:false,message:'服务暂不可用'},503);}
 }
 if(url.pathname==='/health/delivery-test'&&req.method==='POST'){
  const b=await req.json().catch(()=>({})),recipient=String(b.recipient||env.MAIL_TEST_RECIPIENT||'').toLowerCase();if(!env.EMAIL||env.MAIL_SENDING_DOMAIN_VERIFIED!=='true'||!env.MAIL_FROM_DOMAIN||!recipient||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient))return json({tested:false,success:false,reason:'尚未配置受控收发验证邮箱'},503);
  const id=crypto.randomUUID();
  await env.MAIL_DB.prepare('INSERT INTO delivery_probes(id,recipient) VALUES(?,?)').bind(id,recipient).run();
  try{const sent=await env.EMAIL.send({from:'probe@'+env.MAIL_FROM_DOMAIN,to:recipient,subject:'QT DNS delivery verification '+id,text:'QT DNS controlled mail verification '+id,html:'<p>QT DNS controlled mail verification '+id+'</p>'});await env.MAIL_DB.prepare('UPDATE delivery_probes SET sent_at=?,send_message_id=? WHERE id=?').bind(now(),String(sent.messageId||''),id).run();return json({tested:true,success:Boolean(sent.messageId),accepted:true,probeId:id,messageId:String(sent.messageId||'')});}
  catch(error){const code=String(error?.code||'UNKNOWN');console.error('mail_delivery_probe_failed',JSON.stringify({name:String(error?.name||'Error'),code}));await env.MAIL_DB.prepare('DELETE FROM delivery_probes WHERE id=?').bind(id).run();const reason=code==='E_RECIPIENT_PLAN_RESTRICTED'?'RECIPIENT_NOT_VERIFIED':code==='E_SENDER_DOMAIN_NOT_CONFIGURED'||code==='E_SENDER_DOMAIN_NOT_AVAILABLE'||code==='E_SENDER_NOT_VERIFIED'?'SENDER_DOMAIN_NOT_READY':code==='E_EMAIL_SENDING_NOT_READY'?'SENDING_SERVICE_NOT_READY':code==='E_ACCOUNT_SUSPENDED'?'SENDING_SERVICE_SUSPENDED':'SEND_NOT_CONFIRMED';return json({tested:true,success:false,reason},code==='E_RECIPIENT_PLAN_RESTRICTED'?403:502);}
 }
 const probe=url.pathname.match(/^\/health\/delivery-test\/([A-Za-z0-9-]+)$/);
 if(probe&&req.method==='GET'){const row=await env.MAIL_DB.prepare('SELECT sent_at,received_at,send_message_id FROM delivery_probes WHERE id=?').bind(probe[1]).first();if(!row)return json({message:'验证记录不存在'},404);const sendConfirmed=Boolean(row.sent_at&&row.send_message_id),received=Boolean(row.received_at);return json({tested:true,success:sendConfirmed&&received,sendConfirmed,received,sent:Boolean(row.sent_at),receivedAt:row.received_at||null,messageId:row.send_message_id||null});}

 if(url.pathname==='/send'&&req.method==='POST'){
  const b=await req.json().catch(()=>({})),from=String(b.from||'').trim().toLowerCase(),to=String(b.to||'').trim().toLowerCase(),subject=String(b.subject||''),text=String(b.text||''),html=String(b.html||'');
  const allowed=String(env.MAIL_SENDING_DOMAINS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
  if(!env.EMAIL||env.MAIL_SENDING_DOMAIN_VERIFIED!=='true'||!allowed.includes(from.split('@')[1])||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)||!subject||(!text&&!html))return json({success:false,message:'发送内容或发件域名未通过验证'},400);
  try{const result=await env.EMAIL.send({from,to,subject,text,html}),messageId=String(result.messageId||'');if(!messageId)return json({success:false,message:'发送未获确认'},502);try{await env.MAIL_DB.prepare('INSERT INTO delivery_probes(id,recipient,sent_at,send_message_id) VALUES(?,?,?,?)').bind(crypto.randomUUID(),to,now(),messageId).run();}catch{}return json({success:true,messageId});}catch(error){const code=String(error?.code||'UNKNOWN');console.error('mail_api_send_failed',JSON.stringify({name:String(error?.name||'Error'),code}));const reason=code==='E_RECIPIENT_PLAN_RESTRICTED'?'RECIPIENT_NOT_VERIFIED':code==='E_SENDER_DOMAIN_NOT_CONFIGURED'||code==='E_SENDER_DOMAIN_NOT_AVAILABLE'||code==='E_SENDER_NOT_VERIFIED'?'SENDER_DOMAIN_NOT_READY':code==='E_EMAIL_SENDING_NOT_READY'?'SENDING_SERVICE_NOT_READY':'SEND_NOT_CONFIRMED';return json({success:false,reason,message:'邮件暂时无法发送，请检查邮箱服务设置。'},code==='E_RECIPIENT_PLAN_RESTRICTED'?403:502);}
 }
 if(url.pathname==='/quota'&&req.method==='GET'){
  const userRef=String(url.searchParams.get('userRef')||'');if(!userRef)return json({message:'账号参数无效'},400);
  const boxes=await env.MAIL_DB.prepare('SELECT COUNT(*) AS mailbox_count,COALESCE(SUM(capacity_bytes),0) AS capacity_bytes FROM mailboxes WHERE user_ref=?').bind(userRef).first();
  const usage=await env.MAIL_DB.prepare('SELECT (SELECT COALESCE(SUM(m.size_bytes),0) FROM messages m JOIN mailboxes b ON b.id=m.mailbox_id WHERE b.user_ref=?)+(SELECT COALESCE(SUM(a.size_bytes),0) FROM attachments a JOIN mailboxes b ON b.id=a.mailbox_id WHERE b.user_ref=?) AS used_bytes').bind(userRef,userRef).first();
  return json({mailboxCount:Number(boxes?.mailbox_count||0),capacityBytes:Number(boxes?.capacity_bytes||0),usedBytes:Number(usage?.used_bytes||0)});
 }
 if(url.pathname==='/mailboxes'&&req.method==='POST'){
  if(!env.MAIL_DB||!env.EMAIL||env.MAIL_SENDING_DOMAIN_VERIFIED!=='true'||env.MAIL_RECEIVING_ROUTING_VERIFIED!=='true')return json({message:'完整邮箱暂未启用，服务验证完成后即可创建。'},503);
  const b=await req.json(),domain=String(b.domain||'').toLowerCase(),prefix=String(b.prefix||'').toLowerCase(),userRef=String(b.userRef||'');
  if(!userRef||!/^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i.test(domain)||!/^[a-z0-9](?:[a-z0-9._-]{0,30}[a-z0-9])?$/.test(prefix)||['root','abuse','webmaster','support','hostmaster','mailer-daemon'].includes(prefix))return json({message:'邮箱信息无效'},400);
  const allowed=String(env.MAIL_ALLOWED_DOMAINS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
  const sending=String(env.MAIL_SENDING_DOMAINS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
  const receiving=String(env.MAIL_RECEIVING_DOMAINS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
  if(!allowed.includes(domain)||env.MAIL_SENDING_DOMAIN_VERIFIED!=='true'||!sending.includes(domain)||env.MAIL_RECEIVING_ROUTING_VERIFIED!=='true'||!receiving.includes(domain))return json({message:'该域名的邮件收发服务暂未启用'},503);
  const address=prefix+'@'+domain,exists=await env.MAIL_DB.prepare('SELECT id FROM mailboxes WHERE address=?').bind(address).first();if(exists)return json({message:'邮箱地址已存在'},409);
  const id=crypto.randomUUID(),password=random(18),hash=await passwordHash(password),capacity=Math.max(Number(env.MAIL_DEFAULT_CAPACITY_BYTES)||1073741824,Math.min(Number(b.capacityBytes)||Number(env.MAIL_DEFAULT_CAPACITY_BYTES)||1073741824,10737418240));
  await env.MAIL_DB.prepare('INSERT INTO mailboxes(id,user_ref,address,domain,prefix,password_hash,status,capacity_bytes,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id,userRef,address,domain,prefix,hash,'active',capacity,now(),now()).run();
  return json({id,address,domain,prefix,status:'active',capacityBytes:capacity,createdAt:now(),password,oneTimePassword:true},201);
 }
 const box=req.url.match(/\/mailboxes\/([A-Za-z0-9-]+)(?:\/(suspend|resume|reset-password|upgrade))?$/);
 if(box){const id=box[1],action=box[2],row=await env.MAIL_DB.prepare('SELECT * FROM mailboxes WHERE id=?').bind(id).first();if(!row)return json({message:'邮箱不存在'},404);
  if(req.method==='DELETE'){const files=await env.MAIL_DB.prepare('SELECT object_key FROM attachments WHERE mailbox_id=?').bind(id).all();if(env.MAIL_ATTACHMENTS)for(const f of files.results||[])await env.MAIL_ATTACHMENTS.delete(f.object_key);await env.MAIL_DB.prepare('DELETE FROM web_sessions WHERE mailbox_id=?').bind(id).run();await env.MAIL_DB.prepare('DELETE FROM attachments WHERE mailbox_id=?').bind(id).run();await env.MAIL_DB.prepare('DELETE FROM messages WHERE mailbox_id=?').bind(id).run();await env.MAIL_DB.prepare('DELETE FROM mailboxes WHERE id=?').bind(id).run();return json({deleted:true});}
  if(action==='suspend'&&req.method==='POST'){await env.MAIL_DB.prepare("UPDATE mailboxes SET status='disabled',updated_at=? WHERE id=?").bind(now(),id).run();return json({status:'disabled'});}
  if(action==='resume'&&req.method==='POST'){await env.MAIL_DB.prepare("UPDATE mailboxes SET status='active',updated_at=? WHERE id=?").bind(now(),id).run();return json({status:'active'});}
  if(action==='reset-password'&&req.method==='POST'){const password=random(18),hash=await passwordHash(password);await env.MAIL_DB.prepare('UPDATE mailboxes SET password_hash=?,updated_at=? WHERE id=?').bind(hash,now(),id).run();await env.MAIL_DB.prepare('DELETE FROM web_sessions WHERE mailbox_id=?').bind(id).run();return json({reset:true,password,oneTime:true});}
  if(action==='upgrade'&&req.method==='POST'){const b=await req.json().catch(()=>({})),capacity=Math.floor(Number(b.capacityBytes)||0);if(capacity<1073741824||capacity>10737418240||capacity<Number(row.capacity_bytes||0))return json({message:'容量设置无效'},400);await env.MAIL_DB.prepare('UPDATE mailboxes SET capacity_bytes=?,updated_at=? WHERE id=?').bind(capacity,now(),id).run();return json({id,capacityBytes:capacity,updatedAt:now()});}
  if(req.method==='GET'){const used=await env.MAIL_DB.prepare('SELECT COALESCE(SUM(size_bytes),0) AS n FROM messages WHERE mailbox_id=?').bind(id).first();return json({id,address:row.address,status:row.status,capacityBytes:row.capacity_bytes,usedBytes:Number(used?.n||0),createdAt:row.created_at});}
 }
 if(url.pathname==='/mailboxes'&&req.method==='GET'){const rows=await env.MAIL_DB.prepare('SELECT id,address,status,capacity_bytes,created_at FROM mailboxes ORDER BY created_at DESC LIMIT 500').all();return json({items:rows.results||[]});}
 return json({message:'请求路径不存在'},404);
}
async function handleWebmail(req,env,url){
 if(url.pathname==='/sso'&&req.method==='GET'){
  const result=await consumeSso(url.searchParams.get('token'),env);if(!result.mailbox)return json({success:false,message:'当前登录暂不可用，请返回邮箱门户重试。'},result.reason==='service_not_ready'?503:401);const box=result.mailbox;
  const token=random(32),hash=await sha(token),expires=Math.floor(Date.now()/1000)+8*60*60;
  await env.MAIL_DB.prepare('INSERT INTO web_sessions(id_hash,mailbox_id,expires_at,created_at) VALUES(?,?,?,?)').bind(hash,box.id,expires,now()).run();
  return new Response(WEBMAIL,{headers:{'content-type':'text/html; charset=utf-8','set-cookie':'qtdns_mail_session='+token+'; Path=/mail; HttpOnly; Secure; SameSite=Lax; Max-Age=28800','cache-control':'no-store'}});
 }
 if(url.pathname==='/login'&&req.method==='POST'){
  const f=await req.formData(),email=String(f.get('email')||'').toLowerCase(),password=String(f.get('password')||''),row=await env.MAIL_DB.prepare('SELECT id,password_hash,status FROM mailboxes WHERE address=?').bind(email).first();
  let rejectReason='';if(!row)rejectReason='mailbox_not_found';else if(row.status!=='active')rejectReason='mailbox_disabled';else if(!await verifyPassword(password,row.password_hash))rejectReason='password_invalid';
  if(rejectReason){console.warn('mail_password_login_rejected',JSON.stringify({reason:rejectReason,at:now()}));const page=LOGIN_HTML.replace('<div class="notice" id="notice" aria-live="polite"></div>','<div class="notice" id="notice" aria-live="polite">邮箱地址或密码不正确，或邮箱暂不可用。</div>');return new Response(page,{status:401,headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store'}});}
  const token=random(32),hash=await sha(token),expires=Math.floor(Date.now()/1000)+8*60*60;
  await env.MAIL_DB.prepare('INSERT INTO web_sessions(id_hash,mailbox_id,expires_at,created_at) VALUES(?,?,?,?)').bind(hash,row.id,expires,now()).run();
  return new Response(null,{status:303,headers:{location:'/mail/','set-cookie':'qtdns_mail_session='+token+'; Path=/mail; HttpOnly; Secure; SameSite=Lax; Max-Age=28800','cache-control':'no-store'}});
 }
 if(url.pathname==='/'&&req.method==='GET'){const current=await session(req,env);return new Response(current?WEBMAIL:LOGIN_HTML,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store'}});}
 const user=await session(req,env);if(!user)return json({message:'登录状态已失效'},400+1);
 if(url.pathname==='/webmail/api/mailboxes'&&req.method==='GET'){
  const rows=await env.MAIL_DB.prepare('SELECT id,address,status,capacity_bytes,created_at FROM mailboxes WHERE user_ref=? ORDER BY created_at DESC LIMIT 5').bind(user.user_ref).all();
  return json({items:rows.results||[],activeMailboxId:user.id});
 }
 const switchBox=url.pathname.match(/^\/webmail\/api\/mailboxes\/([A-Za-z0-9-]+)\/switch$/);
 if(switchBox&&req.method==='POST'){
  const target=await env.MAIL_DB.prepare('SELECT id,user_ref,status FROM mailboxes WHERE id=?').bind(switchBox[1]).first();
  if(!target||target.user_ref!==user.user_ref||target.status!=='active')return json({message:'该邮箱暂不可用'},404);
  const raw=(req.headers.get('cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('qtdns_mail_session='))?.slice(19);if(!raw)return json({message:'登录状态已失效'},401);
  await env.MAIL_DB.prepare('UPDATE web_sessions SET mailbox_id=? WHERE id_hash=?').bind(target.id,await sha(raw)).run();return json({success:true});
 }
 if(url.pathname==='/webmail/api/usage'&&req.method==='GET'){
  const used=await env.MAIL_DB.prepare('SELECT COALESCE(SUM(size_bytes),0) AS n FROM messages WHERE mailbox_id=?').bind(user.id).first();
  return json({usedBytes:Number(used?.n||0),capacityBytes:Number(user.capacity_bytes||0)});
 }
 if(url.pathname==='/webmail/api/messages'&&req.method==='GET'){
  const rows=await env.MAIL_DB.prepare('SELECT id,sender,subject,text_body,received_at,direction FROM messages WHERE mailbox_id=? ORDER BY received_at DESC LIMIT 100').bind(user.id).all();
  return json({mailbox:user.address,items:(rows.results||[]).map(x=>({id:x.id,sender:x.sender,subject:x.subject,receivedAt:x.received_at,direction:x.direction,otpCode:(String(x.text_body||'').match(/(?:验证码|verification code|one-time code|otp|code)\D{0,16}([0-9]{4,8})/i)||[])[1]||''}))});
 }
 const msg=url.pathname.match(/^\/webmail\/api\/messages\/([A-Za-z0-9-]+)$/);
 if(msg&&req.method==='GET'){
  const row=await env.MAIL_DB.prepare('SELECT * FROM messages WHERE id=? AND mailbox_id=?').bind(msg[1],user.id).first();if(!row)return json({message:'邮件不存在'},404);
  await env.MAIL_DB.prepare('UPDATE messages SET read_at=? WHERE id=? AND mailbox_id=?').bind(now(),msg[1],user.id).run();
  const a=env.MAIL_ATTACHMENTS?await env.MAIL_DB.prepare('SELECT id,filename,content_type,size_bytes FROM attachments WHERE message_id=? AND mailbox_id=?').bind(msg[1],user.id).all():{results:[]};
  return json({item:{id:row.id,sender:row.sender,subject:row.subject,textBody:row.text_body,receivedAt:row.received_at},attachments:a.results||[],attachmentsUnavailable:!env.MAIL_ATTACHMENTS});
 }
 const att=url.pathname.match(/^\/webmail\/api\/attachments\/([A-Za-z0-9-]+)$/);
 if(att&&req.method==='GET'){
  if(!env.MAIL_ATTACHMENTS)return json({message:'附件暂不可用，纯文本邮件功能不受影响。'},503);
  const a=await env.MAIL_DB.prepare('SELECT * FROM attachments WHERE id=? AND mailbox_id=?').bind(att[1],user.id).first();if(!a)return json({message:'附件不存在'},404);
  let obj;try{obj=await env.MAIL_ATTACHMENTS.get(a.object_key);}catch{return json({message:'附件暂不可用'},503);}if(!obj)return json({message:'附件不存在'},404);
  return new Response(obj.body,{headers:{'content-type':a.content_type,'content-disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(a.filename),'cache-control':'private, no-store'}});
 }
 if(url.pathname==='/webmail/api/send'&&req.method==='POST'){
  const b=await req.json(),to=String(b.to||''),subject=String(b.subject||''),text=String(b.text||'');if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)||!subject||!text)return json({message:'请检查收件人、主题和正文'},400);
  if(!env.EMAIL||env.MAIL_SENDING_DOMAIN_VERIFIED!=='true'||!env.MAIL_FROM_DOMAIN||!String(env.MAIL_SENDING_DOMAINS||'').split(',').map(x=>x.trim().toLowerCase()).includes(String(user.address.split('@')[1]).toLowerCase()))return json({message:'发信服务暂未启用'},503);
  const attachments=(b.attachments||[]).slice(0,5);
  if(attachments.length&&!env.MAIL_ATTACHMENTS)return json({message:'附件暂不可用，请移除附件后发送纯文本邮件。'},503);
  if(attachments.some(x=>!x.data||x.data.length>14*1024*1024))return json({message:'附件超出限制'},413);
  const from=user.address,html='<pre style="white-space:pre-wrap;font:inherit">'+text.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))+'</pre>';
  const outgoingBytes=enc.encode(from+to+subject+text+html).byteLength+attachments.reduce((n,x)=>n+Math.floor(x.data.length*3/4),0);
  const usage=await env.MAIL_DB.prepare('SELECT COALESCE(SUM(size_bytes),0) AS n FROM messages WHERE mailbox_id=?').bind(user.id).first();
  if(Number(usage?.n||0)+outgoingBytes>Number(user.capacity_bytes||0))return json({code:'MAIL_QUOTA_EXCEEDED',message:'邮箱容量已满，请扩容后再发送。'},409);
  try{const result=await env.EMAIL.send({from,to,subject,text,html,attachments:attachments.map(a=>({filename:a.filename||'attachment',contentType:a.contentType||'application/octet-stream',content:b64u(a.data)}))}),messageId=String(result.messageId||'');if(!messageId)return json({success:false,message:'邮件发送未获确认，请稍后重试'},502);const id=crypto.randomUUID();await env.MAIL_DB.prepare('INSERT INTO messages(id,mailbox_id,direction,sender,recipients,subject,text_body,received_at,size_bytes) VALUES(?,?,?,?,?,?,?,?,?)').bind(id,user.id,'sent',from,JSON.stringify([to]),subject,text,now(),outgoingBytes).run();try{await env.MAIL_DB.prepare('INSERT INTO delivery_probes(id,recipient,sent_at,send_message_id) VALUES(?,?,?,?)').bind(crypto.randomUUID(),to,now(),messageId).run();}catch{}return json({success:true,messageId});}catch(error){const code=String(error?.code||'UNKNOWN');console.error('mailbox_send_failed',JSON.stringify({name:String(error?.name||'Error'),code}));const reason=code==='E_RECIPIENT_PLAN_RESTRICTED'?'RECIPIENT_NOT_VERIFIED':code==='E_SENDER_DOMAIN_NOT_CONFIGURED'||code==='E_SENDER_DOMAIN_NOT_AVAILABLE'||code==='E_SENDER_NOT_VERIFIED'?'SENDER_DOMAIN_NOT_READY':code==='E_EMAIL_SENDING_NOT_READY'?'SENDING_SERVICE_NOT_READY':'SEND_NOT_CONFIRMED';return json({success:false,reason,message:'邮件发送暂不可用，请稍后重试。'},code==='E_RECIPIENT_PLAN_RESTRICTED'?403:502);}
 }
 return json({message:'请求路径不存在'},404);
}
export default {
 async fetch(req,env){
  const url=new URL(req.url);
  try{
   if(url.pathname==='/health'||url.pathname==='/sso/nonce'||url.pathname.startsWith('/mailboxes')||url.pathname==='/quota'||url.pathname==='/send'||url.pathname==='/health/delivery-test'||url.pathname.startsWith('/health/delivery-test/'))return await handleApi(req,env,url);
   if(url.pathname==='/'||url.pathname==='/sso'||url.pathname==='/login'||url.pathname.startsWith('/webmail/'))return await handleWebmail(req,env,url);
   return json({message:'请求路径不存在'},404);
  }catch{return json({message:'服务暂时不可用'},500);}
 },
 async email(message,env){
  const to=String(message.to||'').toLowerCase(),domain=to.split('@')[1]||'',receiving=String(env.MAIL_RECEIVING_DOMAINS||'').split(',').map(x=>x.trim().toLowerCase());if(env.MAIL_RECEIVING_ROUTING_VERIFIED!=='true'||!receiving.includes(domain)){message.setReject('Mailbox unavailable');return;}const box=await env.MAIL_DB.prepare("SELECT id,status,capacity_bytes FROM mailboxes WHERE address=? AND status='active'").bind(to).first();
  if(!box){message.setReject('Mailbox unavailable');return;}
  const raw=await new Response(message.raw).arrayBuffer();if(raw.byteLength>Number(env.MAIL_MAX_MESSAGE_BYTES||26214400)){message.setReject('Message too large');return;}const parsed=await PostalMime.parse(raw),id=crypto.randomUUID();
  const sender=String(message.from||''),subject=String(parsed.subject||''),textBody=String(parsed.text||'')+(parsed.attachments?.length&&!env.MAIL_ATTACHMENTS?'\n\n[附件暂不可用]':''),htmlBody=String(parsed.html||'');
  const storedBytes=env.MAIL_ATTACHMENTS?raw.byteLength:enc.encode(sender+subject+textBody+htmlBody).byteLength;
  const used=await env.MAIL_DB.prepare('SELECT COALESCE(SUM(size_bytes),0) AS n FROM messages WHERE mailbox_id=?').bind(box.id).first();
  if(Number(used?.n||0)+storedBytes>box.capacity_bytes){message.setReject('Mailbox quota exceeded');return;}
  await env.MAIL_DB.prepare('INSERT INTO messages(id,mailbox_id,direction,sender,recipients,subject,text_body,html_body,message_id,received_at,size_bytes) VALUES(?,?,?,?,?,?,?,?,?,?,?)').bind(id,box.id,'received',sender,JSON.stringify([to]),subject,textBody,htmlBody,String(message.headers.get('message-id')||''),now(),storedBytes).run();
  for(const a of parsed.attachments||[]){
   if(!env.MAIL_ATTACHMENTS)continue;
   const aid=crypto.randomUUID(),key=box.id+'/'+id+'/'+aid;
   try{await env.MAIL_ATTACHMENTS.put(key,a.content,{httpMetadata:{contentType:a.mimeType||'application/octet-stream'}});}catch{continue;}
   await env.MAIL_DB.prepare('INSERT INTO attachments(id,message_id,mailbox_id,filename,content_type,size_bytes,object_key) VALUES(?,?,?,?,?,?,?)').bind(aid,id,box.id,String(a.filename||'attachment'),String(a.mimeType||'application/octet-stream'),Number(a.content?.byteLength||0),key).run();
  }
  const probe=String(parsed.subject||'').match(/QT DNS delivery verification ([A-Za-z0-9-]+)/);if(probe)await env.MAIL_DB.prepare('UPDATE delivery_probes SET received_at=? WHERE id=? AND recipient=?').bind(now(),probe[1],to).run();
 }
};

[executed on device: VM-O56WKS39 (c71a344b-81e8-4363-86a1-ec29a29f3279)]