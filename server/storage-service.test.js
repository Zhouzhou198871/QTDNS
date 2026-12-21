"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const os=require("node:os");
const path=require("node:path");
const {createStorageService}=require("./storage-service");
test("object storage reservations enforce quota concurrently and uploads are private",async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-storage-")),stateFile=path.join(dir,"state.json");
 t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 await fs.writeFile(stateFile,JSON.stringify({version:1,spaces:{s1:{id:"s1",userId:"u1",name:"test",prefix:"users/u1/s/s1/",quotaBytes:20*1024*1024,trafficQuotaBytes:0,usedBytes:0,trafficUsedBytes:0,status:"active",writeDisabled:false}}}));
 const objects=new Map(),provider={enabled:true,bucket:"private",supportsUploadSizeLimit:true,putObject:async(k,b)=>{objects.set(k,Buffer.from(b));return {bytes:b.length};},getObjectWithMetadata:async k=>({body:objects.get(k),contentLength:objects.get(k).length,contentType:"application/octet-stream"}),headObject:async k=>({contentLength:objects.get(k)?.length||0}),deleteObject:async k=>objects.delete(k),listObjects:async p=>[...objects.keys()].filter(k=>k.startsWith(p)),listObjectsPage:async(p,{search=""}={})=>({objects:[...objects.entries()].filter(([k])=>k.startsWith(p)&&k.toLowerCase().includes(search.toLowerCase())).map(([key,b])=>({key,size:b.length})),nextCursor:null,hasMore:false})};
 const env={ENABLE_OBJECT_STORAGE:"true",ENABLE_STORAGE_UPLOADS:"true",QTDNS_STORAGE_MAX_UPLOAD_BYTES:"20971520"};
 const service=createStorageService({env,stateFile,provider}),service2=createStorageService({env,stateFile,provider});
 const results=await Promise.allSettled([service.reserveUpload("u1","s1",{bytes:15*1024*1024,idempotencyKey:"reserve-key-00000001"}),service2.reserveUpload("u1","s1",{bytes:10*1024*1024,idempotencyKey:"reserve-key-00000002"})]);
 assert.equal(results.filter(x=>x.status==="fulfilled").length,1);
 assert.equal(results.filter(x=>x.status==="rejected"&&x.reason.status===423).length,1);
 await assert.rejects(()=>service.reserveUpload("u1","s1",{bytes:20*1024*1024+1,idempotencyKey:"reserve-key-00000003"}),e=>e.status===413);
 const uploaded=await service.uploadObject("u1","s1",{name:"hello.txt",body:Buffer.from("hello"),contentType:"text/plain",idempotencyKey:"upload-key-0000000001"});
 assert.ok(uploaded.key.startsWith("objects/"));
 const listed=await service.listObjects("u1","s1",{limit:20});
 assert.ok(listed.objects.some(x=>x.key===uploaded.key));
 const read=await service.readObject("u1","s1",uploaded.key);
 assert.equal(read.body.toString(),"hello");
 await service.deleteObjects("u1","s1",[uploaded.key]);
 assert.equal((await service.listObjects("u1","s1")).objects.some(x=>x.key===uploaded.key),false);
 assert.equal(await service.listObjects("other-user","s1").then(()=>false,e=>e.status===404),true);
 const alerts=[];await service.recordUsageEvent({eventId:"alert-80",storageId:"s1",bytes:16*1024*1024,direction:"upload"});await service.recordUsageEvent({eventId:"alert-90",storageId:"s1",bytes:2*1024*1024,direction:"upload"});const at100=await service.recordUsageEvent({eventId:"alert-100",storageId:"s1",bytes:2*1024*1024,direction:"upload"});alerts.push(...at100.alerts);assert.ok(alerts.some(a=>a.threshold===100));
});

test("storage catalog exposes only verified USD products with complete specifications",async()=>{
 const catalogProvider={getPlans:async()=>({verified:true,plans:[
  {id:"real-monthly",name:"Verified plan",verified:true,available:true,status:"available",price:{amount:"2.50",currency:"USD",period:"month"},capacity:{bytes:1073741824},traffic:{bytes:5368709120},description:"Verified description",singleFileMaxBytes:10485760,features:["private-access"]},
  {id:"unverified",name:"Unverified plan",verified:false,available:true,status:"available",price:{amount:"0.99",currency:"USD",period:"month"},capacity:{bytes:1073741824},traffic:{bytes:5368709120}},
  {id:"missing-traffic",name:"Incomplete plan",verified:true,available:true,status:"available",price:{amount:"1.00",currency:"USD",period:"month"},capacity:{bytes:1073741824}},
  {id:"bad-period",name:"Invalid period",verified:true,available:true,status:"available",price:{amount:"1.00",currency:"USD",period:"day"},capacity:{bytes:1073741824},traffic:{bytes:1}}
 ]})};
 const service=createStorageService({env:{},catalogProvider});
 const result=await service.plans();
 assert.equal(result.currency,"USD");assert.equal(result.available,true);assert.equal(result.plans.length,1);
 assert.equal(result.plans[0].id,"real-monthly");assert.equal(result.plans[0].price.amount,"2.50");
 assert.equal(result.plans[0].capacity.bytes,1073741824);assert.equal(result.plans[0].traffic.bytes,5368709120);
 assert.equal(result.plans[0].singleFileMaxBytes,10485760);
});
test("storage catalog remains unavailable without explicit provider and product verification",async()=>{
 const service=createStorageService({env:{},catalogProvider:{getPlans:async()=>({verified:false,plans:[{id:"demo",name:"Demo",verified:true,price:{amount:"9.99",currency:"USD",period:"month"},capacity:{bytes:1024},traffic:{bytes:0}}]})}});
 const result=await service.plans();assert.equal(result.available,false);assert.deepEqual(result.plans,[]);assert.equal(result.reason,"NO_VERIFIED_USD_PRODUCTS");
});
test("storage object operations reject a prefix belonging to a different space",async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-storage-prefix-")),stateFile=path.join(dir,"state.json");
 t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 await fs.writeFile(stateFile,JSON.stringify({version:1,spaces:{s1:{id:"s1",userId:"u1",name:"test",prefix:"users/u1/s/sibling-space/",quotaBytes:20*1024*1024,usedBytes:0,status:"active",writeDisabled:false}}}));
 const provider={enabled:true,bucket:"private",supportsUploadSizeLimit:true,maxUploadBytes:20971520,listObjects:async()=>[],listObjectsPage:async()=>({objects:[],nextCursor:null,hasMore:false}),getObjectWithMetadata:async()=>({body:Buffer.from("x"),contentLength:1}),headObject:async()=>({contentLength:1}),deleteObject:async()=>true,presignUrl:async()=>({url:"https://storage.example.invalid/signed",expiresAt:new Date(Date.now()+60000).toISOString()})};
 const service=createStorageService({env:{ENABLE_OBJECT_STORAGE:"true",ENABLE_STORAGE_UPLOADS:"true"},stateFile,provider});
 const invalid=e=>e.status===409&&e.message==="STORAGE_PREFIX_INVALID";
 await assert.rejects(()=>service.listObjects("u1","s1"),invalid);
 await assert.rejects(()=>service.reserveUpload("u1","s1",{bytes:1,idempotencyKey:"reserve-prefix-00001"}),invalid);
 await assert.rejects(()=>service.issueTicket("u1","s1",{method:"PUT",objectKey:"file.txt",idempotencyKey:"ticket-prefix-000001"}),invalid);
 await assert.rejects(()=>service.readObject("u1","s1","objects/file.txt"),invalid);
 await assert.rejects(()=>service.deleteObjects("u1","s1",["objects/file.txt"]),invalid);
});
test("storage object operations preserve the exact legacy per-user prefix",async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-storage-legacy-prefix-")),stateFile=path.join(dir,"state.json");
 try{
  await fs.writeFile(stateFile,JSON.stringify({version:1,spaces:{s1:{id:"s1",userId:"u1",name:"legacy",prefix:"prod/u/u1/s/s1/",quotaBytes:20*1024*1024,usedBytes:0,status:"active",writeDisabled:false}}}));
  const provider={enabled:true,bucket:"private",listObjects:async prefix=>[prefix+"objects/one.txt"]};
  const service=createStorageService({env:{QTDNS_STORAGE_ENV:"prod"},stateFile,provider});
  const result=await service.listObjects("u1","s1");
  assert.deepEqual(result.objects.map(x=>x.key),["objects/one.txt"]);
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});
test("paid storage activation refuses incomplete catalog specifications",async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-storage-plan-")),stateFile=path.join(dir,"state.json");
 t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 await fs.writeFile(stateFile,JSON.stringify({version:1,orders:{order1:{id:"order1",userId:"u1",kind:"storage",currency:"USD",amountUsd:"2.50",planSnapshot:{name:"Incomplete",price:{amount:"2.50",currency:"USD",period:"month"}}}},spaces:{}}));
 const service=createStorageService({env:{},stateFile,provider:{enabled:true,bucket:"private"}});
 await assert.rejects(()=>service.activatePaidOrder("order1",{status:"paid",currency:"USD",amount:"2.50"}),e=>e.status===409&&e.message==="STORAGE_PLAN_SPECS_INCOMPLETE");
});

test("storage writes remain blocked when no real quota is recorded",async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-storage-no-quota-")),stateFile=path.join(dir,"state.json");
 t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 await fs.writeFile(stateFile,JSON.stringify({version:1,spaces:{s1:{id:"s1",userId:"u1",name:"unknown quota",prefix:"users/u1/s/s1/",quotaBytes:0,usedBytes:0,status:"active",writeDisabled:false}}}));
 const provider={enabled:true,bucket:"private",supportsUploadSizeLimit:true,presignUrl:async()=>({url:"https://storage.example.invalid/signed",expiresAt:new Date(Date.now()+60000).toISOString()})};
 const service=createStorageService({env:{ENABLE_OBJECT_STORAGE:"true",ENABLE_STORAGE_UPLOADS:"true"},stateFile,provider});
 const unavailable=e=>e.status===503&&e.message==="STORAGE_QUOTA_UNAVAILABLE";
 await assert.rejects(()=>service.reserveUpload("u1","s1",{bytes:1,idempotencyKey:"reserve-no-quota-0001"}),unavailable);
 await assert.rejects(()=>service.issueTicket("u1","s1",{method:"PUT",objectKey:"file.txt",idempotencyKey:"ticket-no-quota-0001"}),unavailable);
});

test("storage byte-range reads return only requested bytes and enforce per-user namespace",async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-storage-range-")),stateFile=path.join(dir,"state.json");t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 await fs.writeFile(stateFile,JSON.stringify({version:1,spaces:{s1:{id:"s1",userId:"u1",name:"media",prefix:"users/u1/s/s1/",quotaBytes:1024,trafficQuotaBytes:1024,usedBytes:4,trafficUsedBytes:0,status:"active",writeDisabled:false}}}));
 const provider={enabled:true,bucket:"private",headObject:async()=>({contentLength:4,contentType:"video/mp4"}),getObjectRange:async(_key,{start,end})=>({body:Buffer.from("abcd").subarray(start,end+1),contentLength:end-start+1,contentRange:"bytes "+start+"-"+end+"/4",contentType:"video/mp4",status:206})};
 const service=createStorageService({env:{ENABLE_OBJECT_STORAGE:"true"},stateFile,provider});
 const result=await service.readObjectRange("u1","s1","objects/video.mp4",{start:1,end:2});
 assert.equal(result.body.toString(),"bc");assert.equal(result.status,206);assert.equal(result.contentRange,"bytes 1-2/4");
 await assert.rejects(()=>service.readObjectRange("other","s1","objects/video.mp4",{start:0,end:1}),e=>e.status===404);
});
