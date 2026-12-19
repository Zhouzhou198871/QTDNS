"use strict";
const fs=require("node:fs/promises");
const fsSync=require("node:fs");
const path=require("node:path");
const crypto=require("node:crypto");

const IDEM=/^[A-Za-z0-9_-]{16,128}$/;
const RETRYABLE=new Set([401,402,403,429]);
const DEFAULT_BUDGET_USD=0.50;
const BUFFER_RATIO=0.20;
const MAX_OUTPUT_TOKENS=4096;
const MAX_PER_HOUR=5;

function loadProviderFile(env){
 const file=String(env.QTDNS_AI_PROVIDERS_FILE||"/etc/qtdns/ai-providers.json");
 try{
  const stat=fsSync.statSync(file);
  if((stat.mode&0o077)!==0)return {};
  const parsed=JSON.parse(fsSync.readFileSync(file,"utf8"));
  if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))return {};
  const allowed=["GROQ_API_KEY_PRIMARY","GROQ_API_KEY_BACKUP","OPENROUTER_API_KEY_1","OPENROUTER_API_KEY_2","GROQ_API_BASE","GROQ_MODEL","OPENROUTER_API_BASE","OPENROUTER_MODEL","GROQ_INPUT_PRICE_PER_MILLION_USD","GROQ_OUTPUT_PRICE_PER_MILLION_USD","OPENROUTER_INPUT_PRICE_PER_MILLION_USD","OPENROUTER_OUTPUT_PRICE_PER_MILLION_USD","ENABLE_REAL_AI"];
  return Object.fromEntries(allowed.filter(k=>typeof parsed[k]==="string"||typeof parsed[k]==="boolean"||typeof parsed[k]==="number").map(k=>[k,parsed[k]]));
 }catch{return {};}
}
function createAiService({env:inputEnv=process.env,stateFile="/var/lib/qtdns/qtdns-ai-usage.json",fetchImpl=fetch,clock=()=>Date.now()}={}){
 const fileEnv=loadProviderFile(inputEnv);
 const env={...fileEnv,...Object.fromEntries(Object.entries(inputEnv).filter(([,value])=>value!==undefined&&value!==null&&value!==""))};
 let state=null,chain=Promise.resolve();
 const budgetUsd=Math.max(0,Number(env.AI_ACCOUNT_BUDGET_USD||DEFAULT_BUDGET_USD));
 const spendableUsd=Number((budgetUsd*(1-BUFFER_RATIO)).toFixed(8));
 const fallbackRate=Math.max(0,Number(env.AI_PRICE_PER_MILLION_TOKENS_USD||0.5));
 const price=(name,direction)=>Math.max(0,Number(env[name]||fallbackRate));
 const providers=[];
 function addProvider({name,key,base,model,inputPrice,outputPrice,display}){
  if(!String(key||"").trim())return;
  providers.push({name,key:String(key).trim(),base:String(base).replace(/\/+$/,""),model,inputPrice,outputPrice,display});
 }
 const groqBase=env.GROQ_API_BASE||"https://api.groq.com/openai/v1";
 addProvider({name:"groq-primary",key:inputEnv.GROQ_API_KEY_PRIMARY||inputEnv.GROQ_API_KEY||fileEnv.GROQ_API_KEY_PRIMARY,base:groqBase,model:env.GROQ_MODEL||"llama-3.3-70b-versatile",inputPrice:price("GROQ_INPUT_PRICE_PER_MILLION_USD"),outputPrice:price("GROQ_OUTPUT_PRICE_PER_MILLION_USD"),display:"晴天智能"});
 addProvider({name:"groq-backup",key:inputEnv.GROQ_API_KEY_BACKUP||fileEnv.GROQ_API_KEY_BACKUP,base:groqBase,model:env.GROQ_MODEL||"llama-3.3-70b-versatile",inputPrice:price("GROQ_INPUT_PRICE_PER_MILLION_USD"),outputPrice:price("GROQ_OUTPUT_PRICE_PER_MILLION_USD"),display:"晴天智能"});
 const orBase=env.OPENROUTER_API_BASE||"https://openrouter.ai/api/v1";
 for(const [i,key] of [[1,inputEnv.OPENROUTER_API_KEY_1||fileEnv.OPENROUTER_API_KEY_1],[2,inputEnv.OPENROUTER_API_KEY_2||fileEnv.OPENROUTER_API_KEY_2]]){
  addProvider({name:"openrouter-"+i,key,base:orBase,model:env.OPENROUTER_MODEL||"openai/gpt-4o-mini",inputPrice:price("OPENROUTER_INPUT_PRICE_PER_MILLION_USD"),outputPrice:price("OPENROUTER_OUTPUT_PRICE_PER_MILLION_USD"),display:"晴天智能"});
 }
 // Existing server-side provider remains the final fallback.
 addProvider({name:"legacy",key:env.ZHIPU_API_KEY,base:env.ZHIPU_API_BASE||"https://open.bigmodel.cn/api/paas/v4",model:env.ZHIPU_MODEL||"glm-4-flash",inputPrice:price("LEGACY_AI_INPUT_PRICE_PER_MILLION_USD"),outputPrice:price("LEGACY_AI_OUTPUT_PRICE_PER_MILLION_USD"),display:String(env.AI_DISPLAY_MODEL||"晴天智能")});
 const enabled=String(env.ENABLE_REAL_AI||"false")==="true"&&providers.length>0&&Number.isFinite(budgetUsd)&&budgetUsd>0;
 const providerNames=providers.map(x=>x.name);
 async function load(){
  if(state)return;
  try{state=JSON.parse(await fs.readFile(stateFile,"utf8"));}catch(e){if(e.code!=="ENOENT")throw e;state={records:[],requests:{},rateLimits:{}};}
  state.records||=[];state.requests||={};state.rateLimits||={};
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
 function monthKey(){return new Date(clock()).toISOString().slice(0,7);}
 function accountRows(userId,month=monthKey()){return state.records.filter(x=>x.userId===String(userId)&&String(x.createdAt).slice(0,7)===month&&x.status==="succeeded");}
 function spent(userId){return accountRows(userId).reduce((n,x)=>n+Number(x.costUsd||0),0);}
 function tokenCost(provider,promptTokens,completionTokens){
  return Number(((promptTokens*provider.inputPrice+completionTokens*provider.outputPrice)/1000000).toFixed(10));
 }
 async function usage(userId){
  await load();const month=monthKey(),rows=accountRows(userId,month),cost=rows.reduce((n,x)=>n+Number(x.costUsd||0),0),remaining=Math.max(0,spendableUsd-cost);
  return {month,currency:"USD",budgetUsd,bufferRatio:BUFFER_RATIO,reservedUsd:Number((budgetUsd-spendableUsd).toFixed(8)),spendableUsd,usedUsd:Number(cost.toFixed(10)),costUsd:Number(cost.toFixed(10)),remainingUsd:Number(remaining.toFixed(10)),usedTokens:rows.reduce((n,x)=>n+Number(x.totalTokens||0),0),maxOutputTokens:MAX_OUTPUT_TOKENS,rateLimitPerHour:MAX_PER_HOUR,records:state.records.filter(x=>x.userId===String(userId)&&String(x.createdAt).slice(0,7)===month).slice(-100).reverse().map(({id,provider,model,promptTokens,completionTokens,totalTokens,costUsd,createdAt,status,errorCode})=>({id,provider,model,promptTokens,completionTokens,totalTokens,costUsd,createdAt,status,errorCode}))};
 }
 async function reserveRequest(userId,key,hash){
  return mutate(st=>{
   const now=clock(),month=monthKey(),id=String(userId)+":"+month+":"+key,prior=st.requests[id];
   if(prior){if(prior.hash!==hash)throw Error("AI_IDEMPOTENCY_CONFLICT");if(prior.status==="succeeded")return {replay:prior.result};if(prior.status==="pending")throw Error("AI_REQUEST_PENDING");if(prior.status==="failed")throw Error(prior.errorCode||"AI_UPSTREAM_UNAVAILABLE");}
   const cutoff=now-3600000,recent=(st.rateLimits[String(userId)]||[]).filter(x=>Number(x)>cutoff);
   if(recent.length>=MAX_PER_HOUR)throw Error("AI_RATE_LIMITED");
   const used=st.records.filter(x=>x.userId===String(userId)&&String(x.createdAt).slice(0,7)===month&&x.status==="succeeded").reduce((n,x)=>n+Number(x.costUsd||0),0);
   if(used>=spendableUsd)throw Error("AI_QUOTA_EXCEEDED");
   recent.push(now);st.rateLimits[String(userId)]=recent;
   st.requests[id]={hash,status:"pending",createdAt:new Date(now).toISOString()};
   return {id};
  });
 }
 async function finishRequest(id,result,errorCode){
  await mutate(st=>{if(!st.requests[id])return;st.requests[id]=errorCode?{...st.requests[id],status:"failed",errorCode,updatedAt:new Date(clock()).toISOString()}:{...st.requests[id],status:"succeeded",result,updatedAt:new Date(clock()).toISOString()};});
 }
 async function recordFailure(userId,provider,model,errorCode){
  await mutate(st=>{st.records.push({id:crypto.randomUUID(),userId:String(userId),provider,model,promptTokens:0,completionTokens:0,totalTokens:0,costUsd:0,createdAt:new Date(clock()).toISOString(),status:"failed",errorCode});st.records=st.records.slice(-20000);});
 }
 async function requestProvider(provider,messages,{temperature,maxTokens}){
  const headers={Authorization:"Bearer "+provider.key,"content-type":"application/json",Accept:"application/json"};
  if(provider.name.startsWith("openrouter")){headers["HTTP-Referer"]=String(env.OPENROUTER_SITE_URL||"https://dns.lynli.me");headers["X-Title"]="QTDNS 晴天域礼";}
  let response,data;
  try{
   response=await fetchImpl(provider.base+"/chat/completions",{method:"POST",headers,body:JSON.stringify({model:provider.model,messages,temperature,max_tokens:maxTokens}),signal:AbortSignal.timeout(45000)});
   data=await response.json().catch(()=>({}));
  }catch(e){return {retry:true,code:e.name==="TimeoutError"?"AI_TIMEOUT":"AI_UPSTREAM_UNAVAILABLE"};}
  if(!response.ok){
   const status=Number(response.status);
   return {retry:RETRYABLE.has(status)||status>=500,code:status===429?"AI_PROVIDER_BUSY":status===402?"AI_PROVIDER_BILLING":status===401||status===403?"AI_PROVIDER_AUTH":"AI_UPSTREAM_UNAVAILABLE"};
  }
  const content=data.choices?.[0]?.message?.content;
  const promptTokens=Number(data.usage?.prompt_tokens),completionTokens=Number(data.usage?.completion_tokens),totalTokens=Number(data.usage?.total_tokens??(promptTokens+completionTokens));
  if(typeof content!=="string"||!data.usage||![promptTokens,completionTokens,totalTokens].every(Number.isFinite)||promptTokens<0||completionTokens<0||totalTokens<promptTokens+completionTokens||totalTokens>1000000)return {retry:true,code:"AI_USAGE_INVALID"};
  const providerCost=Number(data.usage?.cost);
  const costUsd=Number.isFinite(providerCost)&&providerCost>=0?Number(providerCost.toFixed(10)):tokenCost(provider,promptTokens,completionTokens);
  return {content,usage:{promptTokens,completionTokens,totalTokens,costUsd,provider:provider.name,pricePerMillionTokensUsd:{prompt:provider.inputPrice,completion:provider.outputPrice}}};
 }
 async function chat(userId,{messages,temperature=0.7,maxTokens=1024,idempotencyKey=""}={}){
  if(!enabled)throw Error("AI_NOT_CONFIGURED");
  if(!Array.isArray(messages)||!messages.length||messages.length>30||messages.some(x=>!x||!["user","assistant","system"].includes(x.role)||typeof x.content!=="string"||x.content.length>12000))throw Error("AI_INVALID_MESSAGES");
  const key=String(idempotencyKey||"");if(!IDEM.test(key))throw Error("AI_IDEMPOTENCY_KEY_REQUIRED");
  const safeMaxTokens=Math.max(32,Math.min(MAX_OUTPUT_TOKENS,Number(maxTokens)||1024));
  const normalizedMessages=messages.map(x=>({role:x.role,content:x.content}));
  const hash=crypto.createHash("sha256").update(JSON.stringify({messages:normalizedMessages,temperature,maxTokens:safeMaxTokens})).digest("hex");
  const reservation=await reserveRequest(userId,key,hash);
  if(reservation.replay)return {...reservation.replay,replayed:true};
  const requestId=String(userId)+":"+monthKey()+":"+key;
  const summary="";
  const estimatedPromptTokens=Math.ceil(Buffer.byteLength(JSON.stringify(normalizedMessages),"utf8")/3);
  const remainingBeforeCall=Math.max(0,spendableUsd-spent(userId));
  let lastCode="AI_UPSTREAM_UNAVAILABLE",success=null,attempted=false;
  for(const provider of providers){
   // Reserve conservatively for the maximum allowed completion before contacting a billable provider.
   if(tokenCost(provider,estimatedPromptTokens,safeMaxTokens)>remainingBeforeCall)continue;
   attempted=true;
   const result=await requestProvider(provider,normalizedMessages,{temperature:Math.max(0,Math.min(1.5,Number(temperature)||0.7)),maxTokens:safeMaxTokens});
   if(result.content!==undefined){success={...result,provider};break;}
   lastCode=result.code||lastCode;
   if(!result.retry)break;
  }
  if(!success){
   if(!attempted)lastCode="AI_QUOTA_EXCEEDED";
   const finalCode=lastCode==="AI_QUOTA_EXCEEDED"?"AI_QUOTA_EXCEEDED":lastCode==="AI_USAGE_INVALID"?"AI_USAGE_INVALID":"AI_UPSTREAM_UNAVAILABLE";
   await recordFailure(userId,"provider-pool","晴天智能",finalCode);
   await finishRequest(requestId,null,finalCode);
   throw Error(finalCode);
  }
  const {promptTokens,completionTokens,totalTokens,costUsd}=success.usage;
  const now=new Date(clock()).toISOString();
  const record={id:crypto.randomUUID(),userId:String(userId),provider:success.provider.name,model:success.provider.model,promptTokens,completionTokens,totalTokens,costUsd,createdAt:now,status:"succeeded"};
  const result={content:success.content,usage:{...success.usage},record:{id:record.id,model:"晴天智能",provider:record.provider,promptTokens,completionTokens,totalTokens,costUsd,createdAt:now}};
  await mutate(st=>{
   const used=st.records.filter(x=>x.userId===String(userId)&&String(x.createdAt).slice(0,7)===monthKey()&&x.status==="succeeded").reduce((n,x)=>n+Number(x.costUsd||0),0);
   if(used+costUsd>spendableUsd+1e-10)throw Error("AI_QUOTA_EXCEEDED");
   st.records.push(record);st.records=st.records.slice(-20000);
   st.requests[requestId]={hash,status:"succeeded",result,createdAt:now,updatedAt:now};
  });
  return result;
 }
 return {enabled,chat,usage,price:fallbackRate,quotaUsd:budgetUsd,providers:providerNames};
}
module.exports={createAiService,DEFAULT_BUDGET_USD,BUFFER_RATIO,MAX_OUTPUT_TOKENS,MAX_PER_HOUR,IDEM};
