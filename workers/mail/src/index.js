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
async function session(req,env){const raw=(req.headers.get('cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('qtdns_mail_session='))?.slice(19);if(!raw)return null;const hash=await sha(raw),row=await env.MAIL_DB.prepare('SELECT s.mailbox_id AS id,m.address,m.status,m.capacity_bytes FROM web_sessions s JOIN mailboxes m ON m.id=s.mailbox_id WHERE s.id_hash=? AND s.expires_at>?').bind(hash,Math.floor(Date.now()/1000)).first();return row&&row.status==='active'?row:null;}
async function consumeSso(token,env){
 const [payload,sig,...rest]=String(token||'').split('.');if(!payload||!sig||rest.length||!await hmacVerify(env.QTDNS_MAIL_SSO_SECRET,payload,sig))return null;
 let data;try{data=JSON.parse(new TextDecoder().decode(b64u(payload)));}catch{return null;}
 if(!data.mailbox||!data.nonce||Number(data.exp)<Math.floor(Date.now()/1000))return null;
 const mailbox=await env.MAIL_DB.prepare('SELECT id,address,status FROM mailboxes WHERE address=?').bind(String(data.mailbox).toLowerCase()).first();if(!mailbox||mailbox.status!=='active')return null;
 const nonce=await env.MAIL_DB.prepare('INSERT OR IGNORE INTO sso_nonces(nonce,expires_at,used_at) VALUES(?,?,?)').bind(data.nonce,Number(data.exp),Math.floor(Date.now()/1000)).run();
 if(!nonce.meta?.changes)return null;
 return mailbox;
}
const LOGIN_HTML="<!doctype html><html lang='zh-CN'><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>QT DNS 邮箱登录</title><style>body{margin:0;background:#f5f7fb;color:#182230;font:15px system-ui}.card{max-width:420px;margin:12vh auto;padding:28px;background:white;border:1px solid #e5eaf1;border-radius:18px}input,button{width:100%;min-height:46px;border-radius:10px;margin:8px 0;padding:10px;border:1px solid #d5dce6;box-sizing:border-box}button{background:#2463eb;color:white;border:0;font-weight:600}</style><section class='card'><h2>QT DNS 邮箱</h2><p>使用邮箱地址和密码登录</p><form method='post' action='/mail/login'><label>邮箱地址</label><input name='email' type='email' required autocomplete='username'><label>邮箱密码</label><input name='password' type='password' required autocomplete='current-password'><button>登录邮箱</button></form></section></html>";
const WEBMAIL=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>QT DNS 邮箱</title><style>*{box-sizing:border-box}body{margin:0;background:#f5f7fb;color:#182230;font:15px system-ui,-apple-system,sans-serif}.top{background:#fff;border-bottom:1px solid #e5eaf1;padding:16px max(18px,calc((100vw - 980px)/2));display:flex;justify-content:space-between}.wrap{max-width:980px;margin:24px auto;padding:0 16px}.panel{background:#fff;border:1px solid #e5eaf1;border-radius:16px;padding:18px;margin-bottom:16px}.msg{padding:14px 4px;border-bottom:1px solid #edf0f4;cursor:pointer}.muted{color:#667085;font-size:13px}button{min-height:44px;border:0;border-radius:10px;padding:0 16px;background:#2463eb;color:#fff;font-weight:600}input,textarea{width:100%;min-height:44px;padding:10px;border:1px solid #d5dce6;border-radius:10px;margin:6px 0 12px}textarea{min-height:110px}#body{white-space:pre-wrap;overflow-wrap:anywhere}a{color:#2463eb}@media(min-width:720px){.grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}}</style><header class="top"><b>QT DNS 邮箱</b><span id="who" class="muted"></span><span id="usage" class="muted"></span></header><main class="wrap"><section class="panel"><div style="display:flex;justify-content:space-between;align-items:center"><b>收件箱</b><button onclick="load()">刷新</button></div><div id="list" class="muted">正在读取…</div></section><div class="grid"><section class="panel"><b>邮件内容</b><h3 id="subject">选择一封邮件</h3><div id="meta" class="muted"></div><p id="body"></p><div id="files"></div></section><section class="panel"><b>写邮件</b><form id="send"><label>收件人</label><input name="to" type="email" required><label>主题</label><input name="subject" required><label>正文</label><textarea name="text" required></textarea><label>附件</label><input name="files" type="file" multiple><button>发送邮件</button><div id="notice" class="muted" aria-live="polite"></div></form></section></div></main><script>
const api=async(path,opts={})=>{const r=await fetch('webmail/api'+path,{...opts,headers:{...(opts.headers||{}),...(opts.body?{'content-type':'application/json'}:{})}});const d=await r.json();if(!r.ok)throw Error(d.message||'操作未完成');return d};
let selected=null;
async function load(){try{const health=await fetch('/mail/health').then(r=>r.json()).catch(()=>({}));const file=document.querySelector('input[name=files]');if(!health.attachmentsReady){file.disabled=true;file.title='附件暂不可用';document.querySelector('#notice').textContent='附件暂不可用，纯文本邮件功能不受影响。';}const d=await api('/messages');document.querySelector('#who').textContent=d.mailbox;const usage=await api('/usage');document.querySelector('#usage').textContent='容量 '+Math.ceil(usage.usedBytes/1048576)+' / '+Math.ceil(usage.capacityBytes/1048576)+' MB';document.querySelector('#list').innerHTML='';for(const m of d.items){const e=document.createElement('div');e.className='msg';const b=document.createElement('b');b.textContent=m.subject||'（无主题）';const p=document.createElement('div');p.className='muted';p.textContent=m.sender+' · '+new Date(m.receivedAt).toLocaleString()+(m.otpCode?' · 验证码 '+m.otpCode:'');e.append(b,p);e.onclick=()=>openMessage(m.id);document.querySelector('#list').append(e);}if(!d.items.length)document.querySelector('#list').textContent='暂无邮件';}catch(e){document.querySelector('#list').textContent=e.message;}}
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
  let receiptReady=false;try{const receipt=await env.MAIL_DB.prepare('SELECT sent_at,send_message_id FROM delivery_probes WHERE sent_at IS NOT NULL AND send_message_id IS NOT NULL ORDER BY sent_at DESC LIMIT 1').first();receiptReady=Boolean(receipt?.sent_at&&receipt?.send_message_id&&Date.now()-Date.parse(receipt.sent_at)<86400000);}catch{}
  const sendConfigured=Boolean(env.EMAIL&&env.MAIL_FROM_DOMAIN&&env.MAIL_SENDING_DOMAIN_VERIFIED==='true'&&sending.includes(String(env.MAIL_FROM_DOMAIN).toLowerCase()));
  return json({status:'ok',dbReady,mailStoreReady:dbReady,attachmentsReady:r2Ready,sendConfigured,sendReady:sendConfigured&&receiptReady,receiveReady:Boolean(dbReady&&env.MAIL_RECEIVING_ROUTING_VERIFIED==='true'&&receiving.length>0),lastDeliveryReceiptAt:receiptReady?true:false});
 }
 if(!await apiAuth(req,env))return json({message:'服务暂不可用'},400+1);
 if(url.pathname==='/health/delivery-test'&&req.method==='POST'){
  const b=await req.json().catch(()=>({})),recipient=String(b.recipient||env.MAIL_TEST_RECIPIENT||'').toLowerCase();if(!env.EMAIL||env.MAIL_SENDING_DOMAIN_VERIFIED!=='true'||!env.MAIL_FROM_DOMAIN||!recipient||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient))return json({tested:false,success:false,reason:'尚未配置受控收发验证邮箱'},503);
  const id=crypto.randomUUID();
  await env.MAIL_DB.prepare('INSERT INTO delivery_probes(id,recipient) VALUES(?,?)').bind(id,recipient).run();
  try{const sent=await env.EMAIL.send({from:'probe@'+env.MAIL_FROM_DOMAIN,to:recipient,subject:'QT DNS delivery verification '+id,text:'QT DNS controlled mail verification '+id,html:'<p>QT DNS controlled mail verification '+id+'</p>'});await env.MAIL_DB.prepare('UPDATE delivery_probes SET sent_at=?,send_message_id=? WHERE id=?').bind(now(),String(sent.messageId||''),id).run();return json({tested:true,success:Boolean(sent.messageId),accepted:true,probeId:id,messageId:String(sent.messageId||'')});}
  catch{await env.MAIL_DB.prepare('DELETE FROM delivery_probes WHERE id=?').bind(id).run();return json({tested:true,success:false,reason:'SEND_NOT_CONFIRMED'},502);}
 }
 const probe=url.pathname.match(/^\/health\/delivery-test\/([A-Za-z0-9-]+)$/);
 if(probe&&req.method==='GET'){const row=await env.MAIL_DB.prepare('SELECT sent_at,received_at,send_message_id FROM delivery_probes WHERE id=?').bind(probe[1]).first();if(!row)return json({message:'验证记录不存在'},404);return json({tested:true,success:Boolean(row.sent_at&&row.send_message_id),sent:Boolean(row.sent_at),received:Boolean(row.received_at),receivedAt:row.received_at||null,messageId:row.send_message_id||null});}

 if(url.pathname==='/send'&&req.method==='POST'){
  const b=await req.json().catch(()=>({})),from=String(b.from||'').trim().toLowerCase(),to=String(b.to||'').trim().toLowerCase(),subject=String(b.subject||''),text=String(b.text||''),html=String(b.html||'');
  const allowed=String(env.MAIL_SENDING_DOMAINS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
  if(!env.EMAIL||env.MAIL_SENDING_DOMAIN_VERIFIED!=='true'||!allowed.includes(from.split('@')[1])||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)||!subject||(!text&&!html))return json({success:false,message:'发送内容或发件域名未通过验证'},400);
  try{const result=await env.EMAIL.send({from,to,subject,text,html}),messageId=String(result.messageId||'');if(!messageId)return json({success:false,message:'发送未获确认'},502);try{await env.MAIL_DB.prepare('INSERT INTO delivery_probes(id,recipient,sent_at,send_message_id) VALUES(?,?,?,?)').bind(crypto.randomUUID(),to,now(),messageId).run();}catch{}return json({success:true,messageId});}catch{return json({success:false,message:'发送未获确认'},502);}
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
  const box=await consumeSso(url.searchParams.get('token'),env);if(!box)return new Response('登录链接无效或已过期',{status:400+1});
  const token=random(32),hash=await sha(token),expires=Math.floor(Date.now()/1000)+8*60*60;
  await env.MAIL_DB.prepare('INSERT INTO web_sessions(id_hash,mailbox_id,expires_at,created_at) VALUES(?,?,?,?)').bind(hash,box.id,expires,now()).run();
  return new Response(WEBMAIL,{headers:{'content-type':'text/html; charset=utf-8','set-cookie':'qtdns_mail_session='+token+'; Path=/mail; HttpOnly; Secure; SameSite=Lax; Max-Age=28800','cache-control':'no-store'}});
 }
 if(url.pathname==='/login'&&req.method==='POST'){
  const f=await req.formData(),email=String(f.get('email')||'').toLowerCase(),password=String(f.get('password')||''),row=await env.MAIL_DB.prepare('SELECT id,password_hash,status FROM mailboxes WHERE address=?').bind(email).first();
  if(!row||row.status!=='active'||!await verifyPassword(password,row.password_hash))return new Response(LOGIN_HTML,{status:400+1,headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store'}});
  const token=random(32),hash=await sha(token),expires=Math.floor(Date.now()/1000)+8*60*60;
  await env.MAIL_DB.prepare('INSERT INTO web_sessions(id_hash,mailbox_id,expires_at,created_at) VALUES(?,?,?,?)').bind(hash,row.id,expires,now()).run();
  return new Response(null,{status:303,headers:{location:'/mail/','set-cookie':'qtdns_mail_session='+token+'; Path=/mail; HttpOnly; Secure; SameSite=Lax; Max-Age=28800','cache-control':'no-store'}});
 }
 if(url.pathname==='/'&&req.method==='GET'){const current=await session(req,env);return new Response(current?WEBMAIL:LOGIN_HTML,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store'}});}
 const user=await session(req,env);if(!user)return json({message:'登录状态已失效'},400+1);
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
  try{const result=await env.EMAIL.send({from,to,subject,text,html,attachments:attachments.map(a=>({filename:a.filename||'attachment',contentType:a.contentType||'application/octet-stream',content:b64u(a.data)}))}),messageId=String(result.messageId||'');if(!messageId)return json({success:false,message:'邮件发送未获确认，请稍后重试'},502);const id=crypto.randomUUID();await env.MAIL_DB.prepare('INSERT INTO messages(id,mailbox_id,direction,sender,recipients,subject,text_body,received_at,size_bytes) VALUES(?,?,?,?,?,?,?,?,?)').bind(id,user.id,'sent',from,JSON.stringify([to]),subject,text,now(),outgoingBytes).run();try{await env.MAIL_DB.prepare('INSERT INTO delivery_probes(id,recipient,sent_at,send_message_id) VALUES(?,?,?,?)').bind(crypto.randomUUID(),to,now(),messageId).run();}catch{}return json({success:true,messageId});}catch{return json({success:false,message:'邮件发送未获确认，请稍后重试'},502);}
 }
 return json({message:'请求路径不存在'},404);
}
export default {
 async fetch(req,env){
  const url=new URL(req.url);
  try{
   if(url.pathname==='/health'||url.pathname.startsWith('/mailboxes')||url.pathname==='/quota'||url.pathname==='/send'||url.pathname==='/health/delivery-test'||url.pathname.startsWith('/health/delivery-test/'))return await handleApi(req,env,url);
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