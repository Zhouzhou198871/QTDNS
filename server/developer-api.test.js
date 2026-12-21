"use strict";
const assert=require("node:assert/strict");
const {test}=require("node:test");
const {createDeveloperApi}=require("./developer-api");
function harness(withResources=true){
 let state={claims:{},managedDomains:{},developerKeys:{}};
 const read=fn=>Promise.resolve(fn(state));
 const mutate=fn=>Promise.resolve(fn(state));
 const api=createDeveloperApi({read,mutate,serverService:{list:async()=>withResources?[{id:"s1",status:"active"}]:[]},storageService:{list:async()=>withResources?[{id:"o1",status:"active"}]:[]},clock:()=>new Date("2026-12-21T00:00:00.000Z"),randomBytes:n=>Buffer.alloc(n,7)});
 return {api,state};
}
test("developer API keys are limited to currently owned product scopes and only returned once",async()=>{
 const {api,state}=harness();state.claims["a.example"]={userId:"u1",status:"active"};
 const available=await api.availableScopes("u1");assert.deepEqual(available,["domains:read","servers:read","storage:read"]);
 const created=await api.createKey("u1",{name:"automation",scopes:["domains:read","servers:read"]});
 assert.match(created.token,/^qtdns_live_/);assert.deepEqual(created.scopes,["domains:read","servers:read"]);
 assert.equal((await api.listKeys("u1"))[0].token,undefined);
 const auth=await api.authenticate(created.token);assert.equal(auth.userId,"u1");assert.deepEqual(auth.scopes,created.scopes);
 assert.deepEqual(await api.revokeKey("u1",created.id),{revoked:true,id:created.id});
 assert.equal(await api.authenticate(created.token),null);
});
test("developer API refuses key creation without an active purchased product",async()=>{
 const {api}=harness(false);await assert.rejects(()=>api.createKey("u1",{}),e=>e.message==="DEVELOPER_NO_ACTIVE_PRODUCT"&&e.status===409);
});
test("developer API refuses scopes not granted by owned products",async()=>{
 const {api}=harness(false);await assert.rejects(()=>api.createKey("u1",{scopes:["storage:read"]}),e=>e.message==="DEVELOPER_SCOPE_NOT_OWNED"&&e.status===403);
});
