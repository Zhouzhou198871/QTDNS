"use strict";
const fs=require("node:fs/promises");
const path=require("node:path");
const crypto=require("node:crypto");

const KEY_RE=/^[A-Za-z0-9_-]{16,128}$/;
const SYSTEM_PROMPT=[
 "你是资深产品设计师、品牌视觉设计师与前端工程师。根据用户需求生成生产级、可直接部署的现代化单页网站。",
 "只输出完整 HTML 文档源码，不要 Markdown 代码围栏、解释或 JSON；必须包含 doctype、html、head、meta charset、viewport、title、body。",
 "必须采用手机与桌面自适应的响应式布局，语义化 HTML、清晰视觉层级、良好对比度、可访问交互与完整中文文案；不得只生成线框或占位内容。",
 "默认页面结构必须包含 Hero 首屏（明确标题、副标题与主 CTA）、核心卖点/功能或项目展示区、可信的内容层级、明确 CTA 行动按钮，以及完整页脚。",
 "页脚是强制项：必须有 footer，包含当前年份版权信息、用户提供的品牌/项目名称；若用户未提供品牌则使用中性项目名称，不得冒充第三方官方认证。页脚应提供清晰的官方信息入口区域；仅在用户给出真实地址时加入 GitHub 仓库、文档、邮箱或联系方式链接，不得编造 URL、账号或联系方式。",
 "CSS 使用内联 style；交互只使用必要的内联 JavaScript。可使用内联 SVG 图标、渐变、卡片、网格与微动效，保持视觉统一、留白舒适、移动端触控区域足够。",
 "不允许读取父页面、浏览器本地存储、Cookie、SafeW initData、任何凭据或跨窗口数据；不得尝试访问 parent/top/opener、postMessage 或跨窗口数据。",
 "不要加入外部脚本、iframe、object、embed、表单提交、下载执行器或自动跳转；不要生成收集密码、支付卡、身份凭证或敏感个人信息的表单。",
 "不要加载外部资源；图标优先使用内联 SVG。所有链接必须来自用户提供的信息或页面内锚点，未知信息用清晰的非链接占位文案。",
 "输出必须包含完整可运行的 CSS/JS，适配 360px 手机屏幕与宽屏桌面，控制在 200KB 内。"
].join("\n");

function createSiteAiService({aiService,siteManager,stateFile="/var/lib/qtdns/qtdns-site-ai-state.json",clock=()=>Date.now(),maxPerHour=5}={}){
 let state=null,chain=Promise.resolve();
 const inFlight=new Map(),draftDeploys=new Map(),draftEdits=new Map();
 async function load(){
  if(state)return;
  try{state=JSON.parse(await fs.readFile(stateFile,"utf8"));}catch(e){if(e.code!=="ENOENT")throw e;state={drafts:{},requests:{},rateLimits:{}};}
  state.drafts||={};state.requests||={};state.rateLimits||={};
 }
 async function persist(){
  await fs.mkdir(path.dirname(stateFile),{recursive:true,mode:0o700});
  const tmp=stateFile+"."+crypto.randomUUID()+".tmp";
  await fs.writeFile(tmp,JSON.stringify(state),{mode:0o600});
  await fs.rename(tmp,stateFile);
 }
 async function mutate(fn){
  const task=chain.then(async()=>{await load();const result=fn(state);await persist();return result;});
  chain=task.catch(()=>{});return task;
 }
 function composite(userId,key,operation){
  if(!KEY_RE.test(String(key||"")))throw Error("SITE_IDEMPOTENCY_KEY_REQUIRED");
  return String(userId)+":"+operation+":"+key;
 }
 function normalizeHtml(value){
  let html=String(value||"").trim();
  const fenced=html.match(/^\`\`\`(?:html|HTML)?\s*([\s\S]*?)\`\`\`$/);
  if(fenced)html=fenced[1].trim();
  if(Buffer.byteLength(html)>200*1024)throw Error("SITE_AI_OUTPUT_TOO_LARGE");
  if(!/^<!doctype\s+html\b/i.test(html)||!/<html\b/i.test(html)||!/<body\b/i.test(html))throw Error("SITE_AI_OUTPUT_INVALID");
  if(/<\s*(?:iframe|object|embed|form)\b/i.test(html)||/\son[a-z]+\s*=/i.test(html)||/javascript\s*:/i.test(html))throw Error("SITE_AI_OUTPUT_UNSAFE");
  if(/<script\b[^>]*\bsrc\s*=/i.test(html)||/<link\b[^>]*\brel\s*=\s*["']?stylesheet/i.test(html))throw Error("SITE_AI_OUTPUT_UNSAFE");
  if(!/<footer\b/i.test(html)){
   const year=new Date().getFullYear();
   const footer='<footer aria-label="官方信息与版权" style="padding:32px 20px;text-align:center;border-top:1px solid rgba(120,130,150,.2);color:inherit"><strong>晴天域礼 · 官方信息</strong><p style="margin:10px 0;font-size:.9em;opacity:.75">© '+year+' 晴天域礼。保留所有权利。</p><a href="#top" style="color:inherit">返回顶部</a></footer>';
   html=/<\/body\s*>/i.test(html)?html.replace(/<\/body\s*>/i,footer+"</body>"):html+footer;
  }
  if(Buffer.byteLength(html)>200*1024)throw Error("SITE_AI_OUTPUT_TOO_LARGE");
  return html;
 }
 async function executeOnce(userId,key,operation,fn){
  const id=composite(userId,key,operation);
  if(inFlight.has(id))return inFlight.get(id);
  const task=(async()=>{
   await load();
   const prior=state.requests[id];
   if(prior?.status==="succeeded")return prior;
   if(prior?.status==="failed")throw Error(prior.errorCode||"SITE_AI_REQUEST_FAILED");
   if(prior?.status==="pending")throw Error("SITE_AI_REQUEST_PENDING");
   await mutate(st=>{
    const now=clock(),cutoff=now-3600000;
    const recent=(st.rateLimits[String(userId)]||[]).filter(x=>Number(x)>cutoff);
    if(operation==="generate"&&recent.length>=maxPerHour)throw Error("SITE_AI_RATE_LIMITED");
    if(operation==="generate")recent.push(now);
    st.rateLimits[String(userId)]=recent;
    st.requests[id]={status:"pending",operation,userId:String(userId),createdAt:new Date(now).toISOString()};
   });
   try{
    const result=await fn();
    await mutate(st=>{st.requests[id]={status:"succeeded",operation,userId:String(userId),resultId:result.resultId,createdAt:new Date(clock()).toISOString()};});
    return {status:"succeeded",...result};
   }catch(error){
    await mutate(st=>{st.requests[id]={status:"failed",operation,userId:String(userId),errorCode:String(error.message||"SITE_AI_REQUEST_FAILED"),createdAt:new Date(clock()).toISOString()};});
    throw error;
   }
  })();
  inFlight.set(id,task);
  try{return await task;}finally{inFlight.delete(id);}
 }
 async function capabilities(userId){
  const usage=userId&&typeof aiService?.usage==="function"?await aiService.usage(userId):null;
  return {enabled:aiService?.enabled===true,provider:"服务端 AI Provider 池",providerPoolReady:aiService?.enabled===true,maxPromptChars:3000,maxOutputBytes:200*1024,rateLimitPerHour:maxPerHour,quota:usage?{currency:usage.currency,budgetUsd:usage.budgetUsd,spendableUsd:usage.spendableUsd,usedUsd:usage.usedUsd,remainingUsd:usage.remainingUsd,reservedUsd:usage.reservedUsd,bufferRatio:usage.bufferRatio,maxOutputTokens:usage.maxOutputTokens}:null};
 }
 async function getDraft(userId,draftId){
  await load();const draft=state.drafts[String(draftId||"")];
  if(!draft||draft.userId!==String(userId)||draft.deletedAt||Date.parse(draft.expiresAt)<=clock())return null;
  return {...draft};
 }
 async function generateInternal(userId,{prompt,draftId=null,idempotencyKey}={}){
  if(aiService?.enabled!==true)throw Error("AI_NOT_CONFIGURED");
  prompt=String(prompt||"").trim();
  if(!prompt||prompt.length>3000)throw Error("SITE_AI_PROMPT_INVALID");
  const existing=draftId?await getDraft(userId,draftId):null;
  if(draftId&&!existing)throw Error("SITE_DRAFT_NOT_FOUND");
  const result=await executeOnce(userId,idempotencyKey,"generate",async()=>{
   const messages=[{role:"system",content:SYSTEM_PROMPT}];
   if(existing)messages.push({role:"assistant",content:existing.html.slice(0,11000)});
   messages.push({role:"user",content:existing?"请在下面现有网页基础上增量修改，保留未要求修改的结构与内容。修改要求："+prompt:"请按以下需求从零生成完整网页："+prompt});
   const generated=await aiService.chat(userId,{messages,temperature:0.45,maxTokens:4096,idempotencyKey});
   const html=normalizeHtml(generated.content),now=new Date(clock()).toISOString(),id=existing?.id||crypto.randomBytes(9).toString("hex");
   const draft={id,userId:String(userId),prompt,html,status:"ready",source:"ai",createdAt:existing?.createdAt||now,updatedAt:now,expiresAt:new Date(clock()+24*3600000).toISOString(),revisions:[...(existing?.revisions||[]),{prompt,html,createdAt:now}].slice(-10)};
   await mutate(st=>{st.drafts[id]=draft;});
   return {resultId:id,draft,usage:generated.usage};
  });
  if(result.status==="succeeded"&&result.draft)return result;
  const draft=await getDraft(userId,result.resultId);
  return {draft,usage:null,replayed:true};
 }
 async function deployInternal(userId,{draftId,name,config={},idempotencyKey}={}){
  composite(userId,idempotencyKey,"deploy");
  if(!siteManager)throw Error("SITE_DEPLOY_UNAVAILABLE");
  const draft=await getDraft(userId,draftId);
  if(!draft)throw Error("SITE_DRAFT_NOT_FOUND");
  if(draft.status==="deployed"&&draft.siteId){const site=await siteManager.get(userId,draft.siteId);if(site)return {site,replayed:true};}
  const result=await executeOnce(userId,idempotencyKey,"deploy",async()=>{
   const current=await getDraft(userId,draftId);
   if(!current||current.status!=="ready")throw Error("SITE_DRAFT_NOT_READY");
   const deployed=await siteManager.createFromHtml(userId,{name:name||"AI 生成站点",html:current.html,source:"ai",fileName:"index.html",config,metadata:{draftId:current.id,author:"晴天智能"}}, "晴天智能");
   await mutate(st=>{const x=st.drafts[current.id];if(x){x.status="deployed";x.siteId=deployed.site.id;x.deployedAt=new Date(clock()).toISOString();}});
   return {resultId:deployed.site.id,site:deployed.site,quota:deployed.quota};
  });
  if(result.status==="succeeded"&&result.site)return result;
  const site=await siteManager.get(userId,result.resultId);
  if(!site)throw Error("SITE_DEPLOY_RESULT_UNAVAILABLE");
  return {site,replayed:true};
 }
 async function generate(userId,input={}){const id=input.draftId?String(userId)+":"+String(input.draftId):"";if(id&&draftEdits.has(id)){const pending=draftEdits.get(id);if(pending.key===input.idempotencyKey)return pending.promise;throw Error("SITE_DRAFT_BUSY");}const task=generateInternal(userId,input);if(id)draftEdits.set(id,{key:input.idempotencyKey,promise:task});try{return await task;}finally{if(id)draftEdits.delete(id);}}
 async function deploy(userId,input={}){const id=String(userId)+":"+String(input.draftId||"");if(draftDeploys.has(id))return draftDeploys.get(id);const task=deployInternal(userId,input);draftDeploys.set(id,task);try{return await task;}finally{draftDeploys.delete(id);}}
 async function saveDraft(userId,{draftId,html}={}){const id=String(userId)+":"+String(draftId||"");if(draftEdits.has(id))throw Error("SITE_DRAFT_BUSY");const current=await getDraft(userId,draftId);if(!current||current.status!=="ready")throw Error("SITE_DRAFT_NOT_FOUND");const normalized=normalizeHtml(html);const now=new Date(clock()).toISOString();return mutate(st=>{const draft=st.drafts[String(draftId)];if(!draft||draft.userId!==String(userId)||draft.status!=="ready")throw Error("SITE_DRAFT_NOT_FOUND");draft.html=normalized;draft.updatedAt=now;draft.prompt="手动源码编辑";draft.revisions=[...(draft.revisions||[]),{prompt:"手动源码编辑",html:normalized,createdAt:now}].slice(-10);return {...draft};});}
 return {enabled:aiService?.enabled===true,capabilities,generate,deploy,getDraft,saveDraft};
}
module.exports={createSiteAiService,KEY_RE,SYSTEM_PROMPT};
