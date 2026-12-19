#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process'),{createRequire}=require('node:module');
const root=path.resolve(process.env.QTDNS_PROJECT_DIR||process.cwd());
const envFile=path.resolve(process.env.QTDNS_ENV_FILE||'/opt/qtdns/.env');
const workerDir=path.join(root,'workers/mail'),tomlFile=path.join(workerDir,'wrangler.toml');
function parse(file){const o={};if(!fs.existsSync(file))return o;for(const line of fs.readFileSync(file,'utf8').split(/\r?\n/)){const m=line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);if(!m)continue;let v=m[2].trim();if((v[0]==='"'&&v.at(-1)==='"')||(v[0]==="'"&&v.at(-1)==="'"))v=v.slice(1,-1);else v=v.replace(/\s+#.*$/,'');o[m[1]]=v;}return o;}
function save(file,updates){const old=fs.existsSync(file)?fs.readFileSync(file,'utf8'):'';const seen=new Set();const lines=old.split(/\r?\n/).map(line=>{const m=line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/);if(!m||!(m[1] in updates))return line;seen.add(m[1]);return m[1]+'='+updates[m[1]];});for(const [k,v] of Object.entries(updates))if(!seen.has(k))lines.push(k+'='+v);const tmp=file+'.tmp-'+process.pid;fs.writeFileSync(tmp,lines.join('\n').replace(/\n+$/,'\n'),{mode:0o600});fs.chmodSync(tmp,0o600);fs.renameSync(tmp,file);fs.chmodSync(file,0o600);}
function say(k,v){console.log(k+': '+v);}
function run(bin,args,opts={}){return execFileSync(bin,args,{cwd:opts.cwd||root,env:opts.env||process.env,input:opts.input,encoding:'utf8',stdio:opts.input===undefined?['ignore','pipe','pipe']:['pipe','pipe','pipe'],timeout:opts.timeout||180000});}
async function cf(token,p,method='GET',body){const r=await fetch('https://api.cloudflare.com/client/v4'+p,{method,headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)});const d=await r.json().catch(()=>({}));if(!r.ok||d.success===false)throw Error(method+' '+p+' HTTP '+r.status+' '+(d.errors||[]).map(x=>x.message||x.code).join('; '));return d.result;}
function addToml(t,binding,block){return t.includes('binding = "'+binding+'"')?t:t.trimEnd()+'\n\n'+block.trim()+'\n';}
function setVar(t,k,v){const re=new RegExp('^'+k+'\\s*=.*$','m'),line=k+' = '+JSON.stringify(v);if(re.test(t))return t.replace(re,line);const m=t.match(/\[vars\][\s\S]*?(?=\n\[|\s*$)/);return m?t.replace(m[0],m[0].trimEnd()+'\n'+line):t+'\n[vars]\n'+line+'\n';}
function blockAt(t,start){const open=t.indexOf('{',start);if(open<0)return null;let depth=0;for(let i=open;i<t.length;i++){if(t[i]==='{')depth++;else if(t[i]==='}'&&--depth===0)return {open,close:i};}return null;}
function patchCaddy(file,upstream){let t=fs.readFileSync(file,'utf8');const s=t.search(/(^|\n)\s*dns\.lynli\.me\s*\{/);if(s<0)return false;let b=blockAt(t,s);if(!b)throw Error('Caddy site block malformed');let body=t.slice(b.open+1,b.close),rs=body.search(/(^|\n)\s*handle(?:_path)?\s+\/mail\*?\s*\{/);if(rs>=0){const abs=b.open+1+rs,rb=blockAt(t,abs);if(!rb||rb.close>b.close)throw Error('Cannot safely replace existing /mail handler');t=t.slice(0,abs)+t.slice(rb.close+1);const ns=t.search(/(^|\n)\s*dns\.lynli\.me\s*\{/);b=blockAt(t,ns);}const route='\n  handle_path /mail* {\n    reverse_proxy https://'+upstream+' {\n      header_up Host '+upstream+'\n    }\n  }\n';t=t.slice(0,b.close)+route+t.slice(b.close);const bak=file+'.qtdns-backup-'+Date.now();fs.copyFileSync(file,bak);fs.writeFileSync(file,t);try{run('caddy',['validate','--config',file],{timeout:30000});run('systemctl',['reload','caddy'],{timeout:30000});return true;}catch(e){fs.copyFileSync(bak,file);try{run('systemctl',['reload','caddy'],{timeout:30000});}catch{}throw Error('Caddy validation failed; original restored: '+String(e.message).slice(0,140));}}
(async()=>{
 if(!fs.existsSync(envFile))throw Error('Missing protected env file: '+envFile);
 if(!fs.existsSync(tomlFile))throw Error('Missing Worker config: '+tomlFile);
 const sys=parse('/etc/smsbot.env'),cur=parse(envFile),env={...sys,...cur,...process.env},u={},set=(k,v)=>{env[k]=String(v);u[k]=String(v);};
 if(!env.CLOUDFLARE_API_TOKEN&&sys.CLOUDFLARE_API_TOKEN)set('CLOUDFLARE_API_TOKEN',sys.CLOUDFLARE_API_TOKEN);
 const apiKey=env.EMAIL_API_KEY||env.QTDNS_MAIL_API_KEY||crypto.randomBytes(48).toString('base64url');
 const sso=env.EMAIL_WEBMAIL_SSO_SECRET||env.QTDNS_MAIL_SSO_SECRET||crypto.randomBytes(48).toString('base64url');
 set('EMAIL_API_KEY',apiKey);set('QTDNS_MAIL_API_KEY',apiKey);set('EMAIL_WEBMAIL_SSO_SECRET',sso);set('QTDNS_MAIL_SSO_SECRET',sso);
 set('EMAIL_PROVIDER_MODE','cloudflare_worker_mail');set('EMAIL_WEBMAIL_URL',env.EMAIL_WEBMAIL_URL||'https://dns.lynli.me/mail');
 set('WORKER_MAIL_WORKER_NAME',env.WORKER_MAIL_WORKER_NAME||'qtdns-mail');set('WORKER_MAIL_D1_BINDING','MAIL_DB');set('WORKER_MAIL_R2_BINDING','MAIL_ATTACHMENTS');
 set('ENABLE_REAL_DNS_WRITE','false');set('ENABLE_REAL_MAIL_PROVISION','false');set('CLOUDFLARE_EMAIL_ROUTING_ENABLED','false');
 if(env.DNSHE_API_KEY&&env.DNSHE_API_SECRET)set('DNSHE_ENABLED','true');
 save(envFile,u);Object.assign(env,u);say('Environment','protected .env updated (0600); secrets generated/reused, never printed');
 const req=createRequire(path.join(root,'package.json'));
 try{const {DnsheDns}=req(path.join(root,'server/email-dns.js'));const d=await new DnsheDns(env).permissions();say('DNSHE read probe',d.readVerified?'PASS':'NOT VERIFIED');for(const domain of ['lynli.kz.ci','socks5.kz.ci','lynli.de5.net'])say('DNSHE '+domain,d.checks?.domains?.[domain]?'managed':'not confirmed');if(!d.readVerified)say('DNSHE missing',(d.missing||[]).join(', ')||'read permission');}catch(e){say('DNSHE read probe','FAILED: '+String(e.message).slice(0,120));}
 const token=env.CLOUDFLARE_API_TOKEN,account=env.CLOUDFLARE_ACCOUNT_ID;if(!token||!account){say('Cloudflare','token/account ID missing; deployment skipped');process.exitCode=2;return;}
 const v=await cf(token,'/user/tokens/verify');say('Cloudflare token',v.status==='active'?'ACTIVE':'not active');if(v.status!=='active')throw Error('Cloudflare token inactive');
 const {CloudDns}=req(path.join(root,'server/email-dns.js'));const policyEnv={...env,CLOUDFLARE_DNS_WRITE_VERIFIED:'false',CLOUDFLARE_EMAIL_ROUTING_WRITE_VERIFIED:'false',CLOUDFLARE_EMAIL_ROUTING_ADDRESSES_WRITE_VERIFIED:'false',CLOUDFLARE_WORKERS_SCRIPTS_WRITE_VERIFIED:'false',CLOUDFLARE_D1_WRITE_VERIFIED:'false',CLOUDFLARE_R2_WRITE_VERIFIED:'false'};const p=await new CloudDns(policyEnv).permissions();
 for(const k of ['zoneDns','emailRoutingRules','emailRoutingAddresses','workersScripts','d1','r2'])say('Cloudflare '+k,p.checks?.editScopes?.[k]?'EDIT scope confirmed':'not confirmed');
 if(!['workersScripts','d1','r2'].every(k=>p.checks?.editScopes?.[k]===true)){say('Worker deployment','SKIPPED: required write scopes not verified');process.exitCode=2;return;}
 const [dbs,buckets,sub]=await Promise.all([cf(token,'/accounts/'+account+'/d1/database?per_page=100'),cf(token,'/accounts/'+account+'/r2/buckets?per_page=100'),cf(token,'/accounts/'+account+'/workers/subdomain').catch(()=>null)]);
 let t=fs.readFileSync(tomlFile,'utf8');const dbName='qtdns-mail';let db=(dbs||[]).find(x=>x.name===dbName);if(!db){db=await cf(token,'/accounts/'+account+'/d1/database','POST',{name:dbName});say('D1','created '+dbName);}else say('D1','reused '+dbName);
 const dbid=db.uuid||db.id;if(!/^\[\[d1_databases\]\][\s\S]*?binding\s*=\s*"MAIL_DB"/m.test(t))t+='\n[[d1_databases]]\nbinding = "MAIL_DB"\ndatabase_name = "'+dbName+'"\ndatabase_id = "'+dbid+'"\nmigrations_dir = "migrations"\n';else t=t.replace(/(\[\[d1_databases\]\][\s\S]*?database_id\s*=\s*")[^"]+(")/m,'$1'+dbid+'$2');
 const bucketName='qtdns-mail-attachments';let bucket=(buckets||[]).find(x=>x.name===bucketName);if(!bucket){await cf(token,'/accounts/'+account+'/r2/buckets','POST',{name:bucketName});say('R2','created '+bucketName);}else say('R2','reused '+bucketName);
 t=addToml(t,'MAIL_ATTACHMENTS','[[r2_buckets]]\nbinding = "MAIL_ATTACHMENTS"\nbucket_name = "'+bucketName+'"');t=addToml(t,'EMAIL','[[send_email]]\nname = "EMAIL"');
 for(const [k,vv] of Object.entries({MAIL_SENDING_DOMAINS:'',MAIL_RECEIVING_DOMAINS:'',MAIL_SENDING_DOMAIN_VERIFIED:'false',MAIL_RECEIVING_ROUTING_VERIFIED:'false'}))t=setVar(t,k,vv);
 fs.writeFileSync(tomlFile,t,{mode:0o600});
 const name=env.WORKER_MAIL_WORKER_NAME,wrEnv={...process.env,...env,CLOUDFLARE_API_TOKEN:token,CLOUDFLARE_ACCOUNT_ID:account};
 run('npm',['ci'],{cwd:workerDir,env:wrEnv});run('npx',['wrangler','d1','migrations','apply',dbName,'--remote'],{cwd:workerDir,env:wrEnv});
 run('npx',['wrangler','secret','put','QTDNS_MAIL_API_KEY','--name',name],{cwd:workerDir,env:wrEnv,input:apiKey});
 run('npx',['wrangler','secret','put','QTDNS_MAIL_SSO_SECRET','--name',name],{cwd:workerDir,env:wrEnv,input:sso});
 run('npx',['wrangler','deploy','--name',name],{cwd:workerDir,env:wrEnv});say('Worker deploy','completed');
 if(sub?.subdomain){const origin='https://'+name+'.'+sub.subdomain+'.workers.dev';set('EMAIL_API_BASE',origin);save(envFile,u);const hr=await fetch(origin+'/health',{signal:AbortSignal.timeout(12000)});const h=await hr.json().catch(()=>({}));say('Worker health','HTTP '+hr.status+'; D1/R2='+(h.mailStoreReady?'ready':'not ready')+'; send='+(h.sendReady?'ready':'not ready')+'; receive='+(h.receiveReady?'ready':'not ready'));
  const caddy=['/etc/caddy/Caddyfile','/usr/local/etc/caddy/Caddyfile',path.join(root,'Caddyfile')].find(x=>fs.existsSync(x));if(caddy){try{say('/mail reverse proxy',patchCaddy(caddy,name+'.'+sub.subdomain+'.workers.dev')?'configured and reloaded':'dns.lynli.me site block not found');}catch(e){say('/mail reverse proxy','not changed: '+String(e.message).slice(0,150));}}else say('/mail reverse proxy','Caddyfile not found; not changed');
 }else say('Worker URL','workers.dev subdomain unavailable; EMAIL_API_BASE and Caddy unchanged');
 say('Real switches','DNS write OFF; mail provisioning OFF; Email Routing OFF (until domain onboarding and end-to-end delivery verification)');
 say('DNSHE writes','not performed');
})().catch(e=>{console.error('DEPLOY FAILED: '+String(e.message).slice(0,500));process.exitCode=1;});
