"use strict";
const fs=require("node:fs/promises");
const path=require("node:path");
const crypto=require("node:crypto");
const {execFile}=require("node:child_process");
const {promisify}=require("node:util");
const {createSpacesStorageProvider}=require("./spaces-storage");
const run=promisify(execFile);
const MAX_SITE_BYTES=20*1024*1024;
const MAX_SITE_FILE_BYTES=MAX_SITE_BYTES;
const ALLOWED=new Set([".html",".htm",".css",".js",".mjs",".json",".txt",".xml",".webmanifest",".svg",".png",".jpg",".jpeg",".webp",".gif",".ico",".avif",".woff",".woff2",".ttf",".otf",".eot",".pdf",".mp4",".webm",".mp3",".ogg",".wav"]);
const PY_SAFE=String.raw`import os,sys,zipfile,stat
src,dst=sys.argv[1],sys.argv[2]
allowed=set('.html .htm .css .js .mjs .json .txt .xml .webmanifest .svg .png .jpg .jpeg .webp .gif .ico .avif .woff .woff2 .ttf .otf .eot .pdf .mp4 .webm .mp3 .ogg .wav'.split())
total=0
seen=set()
with zipfile.ZipFile(src) as z:
 infos=z.infolist()
 if sum(1 for item in infos if not item.is_dir())>1000: raise ValueError('SITE_FILE_COUNT_EXCEEDED')
 for info in infos:
  name=info.filename.replace('\\','/')
  if not name: raise ValueError('ARCHIVE_PATH_INVALID')
  is_dir=name.endswith('/')
  normalized_name=name[:-1] if is_dir else name
  if not normalized_name or '\x00' in normalized_name: raise ValueError('ARCHIVE_PATH_INVALID')
  if info.flag_bits & 1: raise ValueError('ARCHIVE_FILE_TYPE_INVALID')
  if info.file_size>20*1024*1024: raise ValueError('SITE_FILE_TOO_LARGE')
  parts=normalized_name.split('/')
  if normalized_name.startswith('/') or any(x in ('','.','..') or ':' in x for x in parts): raise ValueError('ARCHIVE_PATH_INVALID')
  normalized='/'.join(parts).casefold()
  if normalized in seen: raise ValueError('ARCHIVE_PATH_INVALID')
  seen.add(normalized)
  mode=(info.external_attr>>16)&0xffff
  kind=stat.S_IFMT(mode)
  if stat.S_ISLNK(mode) or (kind and kind not in (stat.S_IFREG,stat.S_IFDIR)): raise ValueError('ARCHIVE_FILE_TYPE_INVALID')
  if is_dir: continue
  if os.path.splitext(name)[1].lower() not in allowed: raise ValueError('ARCHIVE_FILE_TYPE_INVALID')
  total+=info.file_size
  if total>20*1024*1024: raise ValueError('SITE_QUOTA_EXCEEDED')
  target=os.path.realpath(os.path.join(dst,*parts))
  if os.path.commonpath([os.path.realpath(dst),target])!=os.path.realpath(dst): raise ValueError('ARCHIVE_PATH_INVALID')
  os.makedirs(os.path.dirname(target),exist_ok=True)
  with z.open(info) as r,open(target,'wb') as w:
   while True:
    b=r.read(1024*1024)
    if not b: break
    w.write(b)
`;
const PY_COPY=String.raw`import os,sys,shutil
src,dst=sys.argv[1],sys.argv[2]
root_rel=sys.argv[3] if len(sys.argv)>3 else ''
out_rel=sys.argv[4] if len(sys.argv)>4 else ''
def safe_join(base,rel):
 if not rel: return base
 rel=rel.replace('\\','/')
 if rel.startswith('/') or any(x in ('','.','..') for x in rel.split('/')) or ':' in rel.split('/')[0]: raise ValueError('REPOSITORY_PATH_INVALID')
 target=os.path.realpath(os.path.join(base,*rel.split('/')))
 if os.path.commonpath([os.path.realpath(base),target])!=os.path.realpath(base): raise ValueError('REPOSITORY_PATH_INVALID')
 return target
allowed=set('.html .htm .css .js .mjs .json .txt .xml .webmanifest .svg .png .jpg .jpeg .webp .gif .ico .avif .woff .woff2 .ttf .otf .eot .pdf .mp4 .webm .mp3 .ogg .wav'.split())
total=0
base=safe_join(src,root_rel)
if not os.path.isdir(base): raise ValueError('REPOSITORY_PATH_INVALID')
publish=safe_join(base,out_rel) if out_rel else base
if not out_rel:
 for candidate in ('dist','build','public','out'):
  p=os.path.join(base,candidate)
  if os.path.isfile(os.path.join(p,'index.html')):
   publish=p
   break
entry=sys.argv[5] if len(sys.argv)>5 else 'index.html'
if not os.path.isfile(os.path.join(publish,'index.html')):
 ep=safe_join(publish,entry)
 if not os.path.isfile(ep) or os.path.splitext(ep)[1].lower() not in ('.html','.htm'): raise ValueError('SITE_INDEX_REQUIRED')
 shutil.copyfile(ep,os.path.join(publish,'index.html'))
for root,dirs,files in os.walk(publish,followlinks=False):
 dirs[:]=[d for d in dirs if not os.path.islink(os.path.join(root,d)) and d not in ('.git','node_modules','.github')]
 for f in files:
  p=os.path.join(root,f)
  if os.path.islink(p): raise ValueError('REPOSITORY_LINK_INVALID')
  ext=os.path.splitext(f)[1].lower()
  if ext not in allowed: continue
  rel=os.path.relpath(p,publish)
  if any(x.startswith('.') for x in rel.split(os.sep)): continue
  total+=os.path.getsize(p)
  if total>20*1024*1024: raise ValueError('SITE_QUOTA_EXCEEDED')
  out=os.path.join(dst,rel);os.makedirs(os.path.dirname(out),exist_ok=True);shutil.copyfile(p,out)
`;
function safeName(v){const x=String(v||"我的站点").trim().replace(/[<>"'`]/g,"").slice(0,64);return x||"我的站点";}
function safeBranch(v){const x=String(v||"main").trim();if(!/^[A-Za-z0-9._/-]{1,100}$/.test(x)||x.includes("..")||x.startsWith("-")||x.endsWith("/"))throw Error("BRANCH_INVALID");return x;}
function safeConfig(v={}){const c=v&&typeof v==="object"?v:{};const domain=String(c.domain||"").trim().toLowerCase();if(domain&&!/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain))throw Error("SITE_DOMAIN_INVALID");const rel=x=>{const z=String(x||"").trim().replace(/\\/g,"/");if(!z)return "";if(z.startsWith("/")||z.split("/").some(y=>!y||y==="."||y==="..")||z.includes(":"))throw Error("SITE_PATH_INVALID");return z.slice(0,180);};return {siteType:["static","landing","docs","portfolio"].includes(c.siteType)?c.siteType:"static",template:["blank","business","product","docs"].includes(c.template)?c.template:"blank",domain,rootDirectory:rel(c.rootDirectory),entryFile:rel(c.entryFile||"index.html")||"index.html",outputDirectory:rel(c.outputDirectory),notes:String(c.notes||"").slice(0,1000),environmentVariables:[...new Set((Array.isArray(c.environmentVariables)?c.environmentVariables:[]).map(x=>String(x||"").trim().toUpperCase()).filter(x=>/^[A-Z_][A-Z0-9_]{0,63}$/.test(x)))].slice(0,30)};}
function safeRepo(v){let u;try{u=new URL(String(v||""));}catch{throw Error("REPOSITORY_URL_INVALID");}const hosts=new Set(["github.com","gitlab.com","codeberg.org","bitbucket.org"]);if(u.protocol!=="https:"||!hosts.has(u.hostname.toLowerCase())||u.username||u.password||u.search||u.hash)throw Error("REPOSITORY_URL_INVALID");const parts=u.pathname.split("/").filter(Boolean);if(parts.length<2||parts.some(x=>! /^[A-Za-z0-9_.-]{1,100}$/.test(x)||x==="."||x===".."))throw Error("REPOSITORY_URL_INVALID");parts[parts.length-1]=parts.at(-1).replace(/\.git$/i,"");return `https://${u.hostname.toLowerCase()}/${parts.join("/")}.git`;}
async function treeSize(dir){let total=0;for(const e of await fs.readdir(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())total+=await treeSize(p);else if(e.isFile()){let size=(await fs.stat(p)).size;if(/\.html?$/i.test(e.name)){const html=await fs.readFile(p,"utf8");const clean=html.replace(/<img\s+data-qtdns-visit=["'][^"']*["'][^>]*>/gi,"");size=Buffer.byteLength(clean);}if(size>MAX_SITE_FILE_BYTES)throw Error("SITE_FILE_TOO_LARGE");total+=size;}else throw Error("SITE_FILE_TYPE_INVALID");}return total;}
async function treeFileCount(dir){let count=0;for(const e of await fs.readdir(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())count+=await treeFileCount(p);else if(e.isFile())count++;else throw Error("SITE_FILE_TYPE_INVALID");}return count;}
async function injectVisitBeacons(dir,siteId,baseUrl){
 const origin=new URL(baseUrl).origin;
 async function walk(folder){for(const entry of await fs.readdir(folder,{withFileTypes:true})){const target=path.join(folder,entry.name);if(entry.isDirectory())await walk(target);else if(entry.isFile()&&/\.html?$/i.test(entry.name)){let html=await fs.readFile(target,"utf8");if(html.includes("data-qtdns-visit"))continue;const relative=path.relative(dir,target).split(path.sep).join("/");const src=origin+"/api/v1/sites/"+siteId+"/visit?p="+encodeURIComponent(relative);const beacon='<img data-qtdns-visit="" src="'+src+'" alt="" aria-hidden="true" width="1" height="1" style="display:none!important">';html=/<\/body\s*>/i.test(html)?html.replace(/<\/body\s*>/i,beacon+"</body>"):html+beacon;await fs.writeFile(target,html);}}}
 await walk(dir);
}
function localDay(){return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Shanghai",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());}

async function ensureIndex(dir){const files=await fs.readdir(dir);if(!files.some(x=>/^index\.(html?|HTML?)$/.test(x)))throw Error("SITE_INDEX_REQUIRED");}
function publicError(code){return ({SITE_QUOTA_EXCEEDED:"站点空间已达到 20MB 限额，请删除旧站点或减少文件后重试。",SITE_FILE_COUNT_EXCEEDED:"压缩包最多允许 1000 个文件。",ARCHIVE_PATH_INVALID:"压缩包包含不安全路径，未部署任何文件。",ARCHIVE_FILE_TYPE_INVALID:"压缩包包含不支持的文件类型，未部署任何文件。",SITE_FILE_TOO_LARGE:"单个文件不能超过 20MB。",SITE_INDEX_REQUIRED:"站点内容缺少首页文件 index.html。",REPOSITORY_URL_INVALID:"仅支持有效的公开代码仓库地址。",BRANCH_INVALID:"分支名称格式不正确。",REPOSITORY_UNAVAILABLE:"公开仓库暂时无法读取，请检查地址、分支或稍后重试。",SITE_FILE_TYPE_INVALID:"站点包含不支持的文件类型。"})[code]||"站点部署未完成，请检查内容后重试。";}
function storageSegment(value){const s=String(value||"");return /^[A-Za-z0-9._@-]{1,180}$/.test(s)&&s!=="."&&s!==".."?s:crypto.createHash("sha256").update(s).digest("hex");}
function createStaticSiteManager({root="/var/lib/qtdns/sites",stateFile=path.join(path.dirname(root),"qtdns-sites-state.json"),baseUrl="https://dns.lynli.me/api/v1/public/sites",repositoryToken="",storageProvider,env=process.env,logger=console}={}){
 if(storageProvider===undefined)storageProvider=createSpacesStorageProvider({env});
 let state=null,chain=Promise.resolve(),deployChain=Promise.resolve();
 async function load(){if(state)return;await fs.mkdir(root,{recursive:true,mode:0o755});try{state=JSON.parse(await fs.readFile(stateFile,"utf8"));}catch(e){if(e.code!=="ENOENT")throw e;state={sites:{},dailyVisits:{}};}state.sites||={};state.dailyVisits||={};}
 async function persist(){const tmp=stateFile+"."+crypto.randomUUID()+".tmp";await fs.writeFile(tmp,JSON.stringify(state),{mode:0o600});await fs.rename(tmp,stateFile);}
 async function mutate(fn){const task=chain.then(async()=>{await load();const r=await fn(state);await persist();return r;});chain=task.catch(()=>{});return task;}
 async function usage(userId,excludeId=null){await load();return Object.values(state.sites).filter(x=>x.userId===String(userId)&&x.id!==excludeId&&!x.deletedAt).reduce((n,x)=>n+Number(x.bytes||0),0);}
 function visitStats(id){const today=localDay(),daily=state.dailyVisits||{},todayRow=daily[id+":"+today]||{pv:0,visitors:[]};let totalPV=Number(state.sites?.[id]?.totalVisits||0);if(!totalPV){for(const [key,row] of Object.entries(daily)){if(key.startsWith(id+":"))totalPV+=Number(row.pv||0);}}return {todayPV:Number(todayRow.pv||0),todayUV:(todayRow.visitors||[]).length,totalPV};}
 async function recordVisit(id,visitorKey){await load();const site=state.sites[id];if(!site||site.deletedAt||site.status!=="deployed")return null;const day=localDay(),key=id+":"+day;await mutate(st=>{st.analyticsSalt||=crypto.randomBytes(32).toString("hex");const hash=crypto.createHmac("sha256",st.analyticsSalt).update(day+"\0"+String(visitorKey||"unknown").slice(0,768)).digest("hex");const row=st.dailyVisits[key]||{pv:0,visitors:[]};row.pv=Number(row.pv||0)+1;st.dailyVisits[key]=row;const priorTotal=Number(st.sites[id].totalVisits);if(Number.isFinite(priorTotal)&&priorTotal>0)st.sites[id].totalVisits=priorTotal+1;else st.sites[id].totalVisits=Object.entries(st.dailyVisits).filter(([name])=>name.startsWith(id+":")).reduce((n,[,entry])=>n+Number(entry.pv||0),0);if(!row.visitors.includes(hash))row.visitors.push(hash);row.visitors=row.visitors.slice(-100000);st.dailyVisits[key]=row;for(const k of Object.keys(st.dailyVisits)){const dayKey=k.slice(k.lastIndexOf(":")+1);if((Date.parse(day+"T00:00:00Z")-Date.parse(dayKey+"T00:00:00Z"))/86400000>35)delete st.dailyVisits[k];}});return visitStats(id);}
 async function stageAndDeploy(userId,options){const task=deployChain.then(()=>stageAndDeployLocked(userId,options));deployChain=task.catch(()=>{});try{return await task;}catch(error){if(options.siteId){try{await mutate(st=>{const x=st.sites[options.siteId];if(!x||x.userId!==String(userId)||x.deletedAt)return;const code=String(error.message||"DEPLOY_FAILED");x.status="failed";x.lastError=publicError(code);x.updatedAt=new Date().toISOString();x.deployments=[...(x.deployments||[]),{id:crypto.randomBytes(8).toString("hex"),source:options.source||"redeploy",status:"failed",bytes:0,createdAt:x.updatedAt,errorReason:x.lastError,branch:options.metadata?.branch||null}].slice(-10);});}catch{}}throw error;}}
 async function stageAndDeployLocked(userId,{name,source,prepare,siteId=null,config={},metadata={}}){
  await load();const now=new Date().toISOString(),id=siteId||crypto.randomBytes(9).toString("hex"),work=path.join(root,".staging-"+crypto.randomUUID()),releaseId=crypto.randomBytes(8).toString("hex");if(!/^[a-f0-9]{18}$/.test(id))throw Error("SITE_NOT_FOUND");
  await fs.mkdir(work,{recursive:true,mode:0o700});
  try{
   const content=path.join(work,"content");await fs.mkdir(content,{recursive:true});await prepare(content,work);const cfg=safeConfig(config);if(cfg.entryFile!=="index.html"&&!await fs.stat(path.join(content,cfg.entryFile)).catch(()=>null))throw Error("SITE_INDEX_REQUIRED");if(cfg.entryFile!=="index.html"&&!await fs.stat(path.join(content,"index.html")).catch(()=>null))await fs.copyFile(path.join(content,cfg.entryFile),path.join(content,"index.html"));
   await ensureIndex(content);const fileCount=await treeFileCount(content);if(fileCount>1000)throw Error("SITE_FILE_COUNT_EXCEEDED");const bytes=await treeSize(content);if(bytes>MAX_SITE_BYTES)throw Error("SITE_QUOTA_EXCEEDED");await injectVisitBeacons(content,id,baseUrl);
   const previous=state.sites[id];if(previous&&previous.userId!==String(userId))throw Error("SITE_NOT_FOUND");
   const used=await usage(userId,id);if(used+bytes>MAX_SITE_BYTES)throw Error("SITE_QUOTA_EXCEEDED");
   const siteDir=path.join(root,id),releaseDir=path.join(siteDir,"releases",releaseId),currentDir=path.join(siteDir,"current");
   await fs.mkdir(path.dirname(releaseDir),{recursive:true,mode:0o755});await fs.cp(content,releaseDir,{recursive:true});await fs.chmod(releaseDir,0o755);
   let storage={provider:"local",mode:"fallback"};const storagePrefix=`users/${storageSegment(userId)}/sites/${id}/releases/${releaseId}`;
   if(storageProvider?.enabled){try{const uploaded=await storageProvider.putDirectory(releaseDir,storagePrefix);storage={provider:"spaces",prefix:storagePrefix,objects:uploaded.objects,bytes:uploaded.bytes,cdnUrl:storageProvider.publicUrl(storagePrefix+"/index.html")};}catch(error){if(typeof storageProvider.deletePrefix==="function"){try{await storageProvider.deletePrefix(storagePrefix);}catch{}};try{logger?.warn?.("QTDNS Spaces upload failed; local storage fallback activated.");}catch{};storage={provider:"local",mode:"fallback"};}}
   const next=path.join(siteDir,".current-"+releaseId);await fs.cp(releaseDir,next,{recursive:true});await fs.chmod(next,0o755);await fs.rm(currentDir,{recursive:true,force:true});await fs.rename(next,currentDir);
   const deployment={id:releaseId,source,bytes,status:"deployed",createdAt:now,branch:metadata.branch||null,commit:metadata.commit||null,commitMessage:metadata.commitMessage||"",author:metadata.author||"",fileName:metadata.fileName||null,buildLog:[{level:"success",message:"内容安全校验通过",at:now},{level:"success",message:"版本快照已保存",at:now},{level:"success",message:"静态文件已发布",at:now}]};
   const item={...(previous||{}),id,userId:String(userId),name:safeName(name||previous?.name),source,bytes,status:"deployed",author:metadata.author||previous?.author||"",sourceBranch:Object.hasOwn(metadata,"branch")?metadata.branch:(previous?.sourceBranch||null),commit:Object.hasOwn(metadata,"commit")?metadata.commit:(previous?.commit||null),commitMessage:Object.hasOwn(metadata,"commitMessage")?metadata.commitMessage:(previous?.commitMessage||""),url:`${baseUrl}/${id}/current/`,domainBinding:{status:cfg.domain?"pending":"not_bound",domain:cfg.domain||null},config:cfg,createdAt:previous?.createdAt||now,updatedAt:now,currentDeploymentId:releaseId,deployments:[...(previous?.deployments||[]),deployment].slice(-10),deletedAt:null};
   await mutate(st=>{st.sites[id]=item;});
   const keep=new Set(item.deployments.map(x=>x.id)),releases=path.join(siteDir,"releases");for(const entry of await fs.readdir(releases,{withFileTypes:true})){if(entry.isDirectory()&&!keep.has(entry.name)){await fs.rm(path.join(releases,entry.name),{recursive:true,force:true});if(storageProvider?.enabled&&typeof storageProvider.deletePrefix==="function"){try{await storageProvider.deletePrefix(`users/${storageSegment(userId)}/sites/${id}/releases/${entry.name}/`);}catch{try{logger?.warn?.("QTDNS Spaces version cleanup will be retried later.");}catch{}}}}}
   return {site:{...item,deployments:item.deployments},quota:{used:used+bytes,limit:MAX_SITE_BYTES,remaining:MAX_SITE_BYTES-used-bytes}};
  }finally{await fs.rm(work,{recursive:true,force:true});}
 }
 async function createFromHtml(userId,b,author=""){const html=String(b.html||""),fileName=String(b.fileName||"index.html");if(!/\.html?$/i.test(fileName))throw Error("SITE_FILE_TYPE_INVALID");if(!html||Buffer.byteLength(html)>MAX_SITE_FILE_BYTES)throw Error("SITE_FILE_TOO_LARGE");return stageAndDeploy(userId,{siteId:b.siteId||null,name:b.name,source:b.source||"html",metadata:{author,fileName,...(b.metadata||{})},config:b.config||{},prepare:async d=>fs.writeFile(path.join(d,"index.html"),html,{mode:0o644})});}
 async function createFromZip(userId,b,author=""){if(b.fileName&&!/\.zip$/i.test(String(b.fileName)))throw Error("SITE_FILE_TYPE_INVALID");const raw=Buffer.from(String(b.archiveBase64||""),"base64");if(!raw.length||raw.length>MAX_SITE_BYTES)throw Error("SITE_QUOTA_EXCEEDED");return stageAndDeploy(userId,{siteId:b.siteId||null,name:b.name,source:b.source||"zip",metadata:{author,fileName:b.fileName||"site.zip"},config:b.config||{},prepare:async(d,w)=>{const z=path.join(w,"upload.zip");await fs.writeFile(z,raw,{mode:0o600});try{await run("python3",["-c",PY_SAFE,z,d],{timeout:30000,maxBuffer:1024*1024});}catch(e){const m=String(e.stderr||e.message);const code=["SITE_QUOTA_EXCEEDED","SITE_FILE_TOO_LARGE","SITE_FILE_COUNT_EXCEEDED","ARCHIVE_PATH_INVALID","ARCHIVE_FILE_TYPE_INVALID"].find(x=>m.includes(x));throw Error(code||"ARCHIVE_FILE_TYPE_INVALID");}}});}
 async function importRepository(userId,b,author=""){const repo=safeRepo(b.repository),branch=safeBranch(b.branch),metadata={author,branch};return stageAndDeploy(userId,{name:b.name||repo.split("/").slice(-2).join("/").replace(/\.git$/,""),source:"repository",metadata,config:b.config||{},prepare:async(d,w)=>{const checkout=path.join(w,"repo");try{const origin=new URL(repo).origin,gitEnv=repositoryToken?{GIT_CONFIG_COUNT:"1",GIT_CONFIG_KEY_0:`http.${origin}/.extraheader`,GIT_CONFIG_VALUE_0:"AUTHORIZATION: Bearer "+repositoryToken}:{};await run("git",["clone","--depth=1","--single-branch","--branch",branch,repo,checkout],{timeout:90000,maxBuffer:4*1024*1024,env:{...process.env,...gitEnv}});metadata.commit=(await run("git",["-C",checkout,"rev-parse","HEAD"],{timeout:10000})).stdout.trim();metadata.commitMessage=(await run("git",["-C",checkout,"log","-1","--format=%s"],{timeout:10000})).stdout.trim().slice(0,240);const cfg=safeConfig(b.config||{});await run("python3",["-c",PY_COPY,checkout,d,cfg.rootDirectory,cfg.outputDirectory,cfg.entryFile],{timeout:30000,maxBuffer:1024*1024});}catch(e){const m=String(e.stderr||e.message);const code=m.includes("SITE_QUOTA_EXCEEDED")?"SITE_QUOTA_EXCEEDED":m.includes("SITE_FILE_TYPE_INVALID")?"SITE_FILE_TYPE_INVALID":m.includes("SITE_INDEX_REQUIRED")?"SITE_INDEX_REQUIRED":"REPOSITORY_UNAVAILABLE";throw Error(code);}}});}
 async function readHtml(userId,id){const item=await get(userId,id);if(!item)throw Error("SITE_NOT_FOUND");const html=await fs.readFile(path.join(root,id,"current","index.html"),"utf8");return html.replace(/<img\s+data-qtdns-visit=["'][^"']*["'][^>]*>/gi,"");}
 async function updateHtml(userId,id,html,author=""){return createFromHtml(userId,{siteId:id,source:"editor",html,name:(await get(userId,id))?.name,fileName:"index.html",config:(await get(userId,id))?.config||{},metadata:{branch:null,commit:null,commitMessage:"在线编辑发布"}},author);}
 async function list(userId){await load();const items=Object.values(state.sites).filter(x=>x.userId===String(userId)&&!x.deletedAt).map(x=>({...x,url:`${baseUrl}/${x.id}/current/`,visitStats:visitStats(x.id)})).sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt)));const used=items.reduce((n,x)=>n+Number(x.bytes||0),0);return {items,quota:{used,limit:MAX_SITE_BYTES,remaining:MAX_SITE_BYTES-used}};}
 async function get(userId,id){await load();const x=state.sites[id];if(!x||x.userId!==String(userId)||x.deletedAt)return null;return {...x,url:`${baseUrl}/${x.id}/current/`,visitStats:visitStats(id)};}
 async function servePublic(id,relativePath=""){await load();if(!/^[a-f0-9]{18}$/.test(String(id||"")))return null;const item=state.sites[id];if(!item||item.deletedAt||item.status!=="deployed")return null;let rel=String(relativePath||"").replace(/\\/g,"/");if(rel.includes("\0"))return null;let parts=rel.split("/").filter(Boolean);if(parts[0]==="current")parts.shift();if(parts.some(x=>x==="."||x===".."||x.startsWith(".")))return null;if(!parts.length||rel.endsWith("/"))parts.push("index.html");const currentRoot=path.resolve(root,id,"current"),target=path.resolve(currentRoot,...parts);if(target!==currentRoot&&!target.startsWith(currentRoot+path.sep))return null;const realRoot=await fs.realpath(currentRoot).catch(()=>null);let realTarget=await fs.realpath(target).catch(()=>null);if(!realRoot||!realTarget||(realTarget!==realRoot&&!realTarget.startsWith(realRoot+path.sep)))return null;let stat=await fs.stat(realTarget).catch(()=>null);if(stat?.isDirectory()){realTarget=await fs.realpath(path.join(realTarget,"index.html")).catch(()=>null);if(!realTarget||(realTarget!==realRoot&&!realTarget.startsWith(realRoot+path.sep)))return null;stat=await fs.stat(realTarget).catch(()=>null);}if(!stat?.isFile())return null;const ext=path.extname(realTarget).toLowerCase();if(!ALLOWED.has(ext))return null;const types={".html":"text/html; charset=utf-8",".htm":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".json":"application/json; charset=utf-8",".txt":"text/plain; charset=utf-8",".xml":"application/xml; charset=utf-8",".webmanifest":"application/manifest+json",".svg":"image/svg+xml",".png":"image/png",".jpg":"image/jpeg",".jpeg":"image/jpeg",".webp":"image/webp",".gif":"image/gif",".ico":"image/x-icon",".avif":"image/avif",".woff":"font/woff",".woff2":"font/woff2",".ttf":"font/ttf",".otf":"font/otf",".eot":"application/vnd.ms-fontobject",".pdf":"application/pdf",".mp4":"video/mp4",".webm":"video/webm",".mp3":"audio/mpeg",".ogg":"audio/ogg",".wav":"audio/wav"};return {body:await fs.readFile(realTarget),contentType:types[ext]||"application/octet-stream",bytes:stat.size,siteId:id};}
 async function remove(userId,id){const item=await get(userId,id);if(!item)return false;if(storageProvider?.enabled&&typeof storageProvider.deletePrefix==="function")await storageProvider.deletePrefix(`users/${storageSegment(userId)}/sites/${id}/`);await fs.rm(path.join(root,id),{recursive:true,force:true});await mutate(st=>{if(st.sites[id]){st.sites[id].deletedAt=new Date().toISOString();st.sites[id].status="deleted";}});return true;}
 async function rollback(userId,id,deploymentId){const item=await get(userId,id);if(!item)throw Error("SITE_NOT_FOUND");const target=item.deployments.find(x=>x.id===deploymentId)||item.deployments.slice(-2,-1)[0];if(!target)throw Error("ROLLBACK_UNAVAILABLE");const release=path.join(root,id,"releases",target.id),bytes=await treeSize(release),used=await usage(userId,id);if(used+bytes>MAX_SITE_BYTES)throw Error("SITE_QUOTA_EXCEEDED");const current=path.join(root,id,"current"),tmp=path.join(root,id,".rollback-"+crypto.randomUUID());await fs.cp(release,tmp,{recursive:true});await fs.chmod(tmp,0o755);await fs.rm(current,{recursive:true,force:true});await fs.rename(tmp,current);const now=new Date().toISOString();await mutate(st=>{const x=st.sites[id];x.bytes=bytes;x.status="deployed";x.updatedAt=now;x.currentDeploymentId=target.id;x.deployments.push({id:target.id,source:"rollback",bytes,status:"deployed",createdAt:now,rollbackTo:target.id});x.deployments=x.deployments.slice(-10);});return get(userId,id);}
 async function setPaused(userId,id,paused){const item=await get(userId,id);if(!item)throw Error("SITE_NOT_FOUND");const siteDir=path.join(root,id),current=path.join(siteDir,"current"),parked=path.join(siteDir,".paused");if(paused&&item.status!=="paused"){await fs.rename(current,parked);await mutate(st=>{const x=st.sites[id];x.status="paused";x.pausedAt=new Date().toISOString();x.updatedAt=x.pausedAt;});}else if(!paused&&item.status==="paused"){await fs.rename(parked,current);await mutate(st=>{const x=st.sites[id];x.status="deployed";x.updatedAt=new Date().toISOString();delete x.pausedAt;});}return get(userId,id);}
 async function updateDomainBinding(userId,id,binding){const item=await get(userId,id);if(!item)throw Error("SITE_NOT_FOUND");await mutate(st=>{const x=st.sites[id];x.domainBinding={...(x.domainBinding||{}),...binding};x.updatedAt=new Date().toISOString();});return get(userId,id);}
 async function updateConfig(userId,id,config){const item=await get(userId,id);if(!item)throw Error("SITE_NOT_FOUND");const cfg=safeConfig({...item.config,...config});await mutate(st=>{const x=st.sites[id];x.config=cfg;if(Object.prototype.hasOwnProperty.call(config,"name"))x.name=safeName(config.name);x.updatedAt=new Date().toISOString();x.domainBinding={status:cfg.domain?"pending":"not_bound",domain:cfg.domain||null,reason:cfg.domain?"等待 DNS 与 HTTP 双重验证":""};});return get(userId,id);}
 async function redeploy(userId,id){const item=await get(userId,id);if(!item)throw Error("SITE_NOT_FOUND");if(item.status==="paused")throw Error("SITE_PAUSED");return stageAndDeploy(userId,{siteId:id,name:item.name,source:"redeploy",config:item.config||{},prepare:async d=>fs.cp(path.join(root,id,"current"),d,{recursive:true})});}
 return {root,list,get,servePublic,recordVisit,createFromHtml,createFromZip,importRepository,readHtml,updateHtml,remove,rollback,redeploy,setPaused,updateConfig,updateDomainBinding,quotaBytes:MAX_SITE_BYTES,maxFileBytes:MAX_SITE_FILE_BYTES,storageProvider:storageProvider?.enabled?"spaces":"local",publicError};
}
module.exports={createStaticSiteManager,MAX_SITE_BYTES,safeRepo,safeBranch};