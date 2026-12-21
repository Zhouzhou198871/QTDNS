"use strict";
const crypto=require("node:crypto");
const KEY_PREFIX="qtdns_live_";
function fail(code,status=400){throw Object.assign(new Error(code),{status});}
function createDeveloperApi({read,mutate,serverService,storageService,clock=()=>new Date(),randomBytes=crypto.randomBytes}={}){
 if(typeof read!=="function"||typeof mutate!=="function")throw new TypeError("DEVELOPER_API_STATE_REQUIRED");
 const hash=value=>crypto.createHash("sha256").update(String(value)).digest("hex");
 async function availableScopes(userId){
  const id=String(userId);
  const domainCount=await read(st=>Object.values(st.claims||{}).filter(x=>String(x.userId)===id&&!["reclaimed","deleted"].includes(String(x.status))).length+Object.values(st.managedDomains||{}).filter(x=>String(x.userId)===id&&!["reclaimed","deleted"].includes(String(x.status))).length);
  const [servers,spaces]=await Promise.all([
   serverService&&typeof serverService.list==="function"?serverService.list(id).catch(()=>[]):Promise.resolve([]),
   storageService&&typeof storageService.list==="function"?storageService.list(id).catch(()=>[]):Promise.resolve([])
  ]);
  const scopes=[];
  if(domainCount>0)scopes.push("domains:read");
  if((servers||[]).some(x=>["active","running","online","expiring"].includes(String(x.status||"").toLowerCase())))scopes.push("servers:read");
  if((spaces||[]).some(x=>["active","renewed_active","expiring"].includes(String(x.status||"").toLowerCase())))scopes.push("storage:read");
  return scopes;
 }
 async function listKeys(userId){
  const id=String(userId);
  return read(st=>Object.values(st.developerKeys||{}).filter(x=>x.userId===id&&!x.revokedAt).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))).map(x=>({id:x.id,name:x.name,keyPrefix:x.keyPrefix,scopes:[...x.scopes],createdAt:x.createdAt,lastUsedAt:x.lastUsedAt||null})));
 }
 async function createKey(userId,{name="默认 API 密钥",scopes}={}){
  const label=String(name||"").trim().slice(0,40);if(!label)fail("DEVELOPER_KEY_NAME_REQUIRED");
  const available=await availableScopes(userId),requested=Array.isArray(scopes)?[...new Set(scopes.map(String))]:available;
  if(!requested.length)fail("DEVELOPER_NO_ACTIVE_PRODUCT",409);
  if(requested.some(x=>!available.includes(x)))fail("DEVELOPER_SCOPE_NOT_OWNED",403);
  const token=KEY_PREFIX+randomBytes(32).toString("base64url"),digest=hash(token),id=randomBytes(12).toString("hex"),now=clock().toISOString();
  await mutate(st=>{st.developerKeys||={};st.developerKeys[digest]={id,userId:String(userId),name:label,keyPrefix:token.slice(0,19),scopes:requested,createdAt:now,lastUsedAt:null,revokedAt:null};});
  return {id,name:label,token,scopes:requested,createdAt:now};
 }
 async function revokeKey(userId,id){
  const result=await mutate(st=>{const row=Object.values(st.developerKeys||{}).find(x=>x.id===String(id)&&x.userId===String(userId));if(!row||row.revokedAt)return false;row.revokedAt=clock().toISOString();return true;});
  if(!result)fail("DEVELOPER_KEY_NOT_FOUND",404);
  return {revoked:true,id:String(id)};
 }
 async function authenticate(token){
  const value=String(token||"");if(!value.startsWith(KEY_PREFIX)||value.length>128)return null;
  const digest=hash(value),now=clock().toISOString();
  const row=await mutate(st=>{const key=st.developerKeys&&st.developerKeys[digest];if(!key||key.revokedAt)return null;key.lastUsedAt=now;return {userId:key.userId,scopes:[...key.scopes],keyId:key.id};});
  return row;
 }
 return {availableScopes,listKeys,createKey,revokeKey,authenticate};
}
module.exports={createDeveloperApi};
