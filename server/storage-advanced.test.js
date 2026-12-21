"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const os=require("node:os");
const path=require("node:path");
const {createStorageAdvanced}=require("./storage-advanced");
test("storage advanced signs private previews, copies, renames, audits and exposes public-read URLs",async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-storage-advanced-"));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const objects=new Map([["users/u1/s/s1/objects/a.png",Buffer.from("image")],["users/u1/s/s1/objects/voice.mp3",Buffer.alloc(0)],["users/u1/s/s1/objects/movie.mp4",Buffer.alloc(0)]]);
 const provider={provider:"s3",bucket:"private",headObject:async k=>{if(!objects.has(k))throw Object.assign(Error("NOT_FOUND"),{status:404});return {contentLength:objects.get(k)?.length||0,contentType:k.endsWith(".mp3")?"audio/mpeg":k.endsWith(".mp4")?"video/mp4":"image/png",lastModified:"2026-01-01T00:00:00.000Z"};},presignUrl:async()=>({url:"https://s3.example.test/signed",expiresAt:new Date(Date.now()+300000).toISOString()}),publicUrl:k=>"https://cdn.example.test/"+k,copyObject:async(a,b)=>objects.set(b,Buffer.from(objects.get(a))),deleteObject:async k=>objects.delete(k),setObjectAccess:async()=>{},putLifecycleConfiguration:async()=>{}};
 const storageService={get:async(uid,id)=>uid==="u1"&&id==="s1"?{id,prefix:"users/u1/s/s1/"}:null,reserveUpload:async()=>({replayed:false}),commitUploadReservation:async()=>({bytes:5}),releaseUploadReservation:async()=>true,list:async()=>[{id:"s1",name:"test",status:"active"}]};
 const svc=createStorageAdvanced({storageService,provider,stateFile:path.join(dir,"audit.json")});
 const preview=await svc.previewTicket("u1","s1","objects/a.png");assert.equal(preview.metadata.contentType,"image/png");assert.match(preview.url,/signed/);
 await svc.copy("u1","s1","objects/a.png","objects/b.png");await svc.rename("u1","s1","objects/b.png","objects/c.png");
 const audit=await svc.listAudit("u1","s1");assert.ok(audit.some(x=>x.action==="preview"));assert.ok(audit.some(x=>x.action==="copy"));assert.ok(audit.some(x=>x.action==="rename"));
 const access=await svc.setAccess("u1","s1","objects/a.png","public-read");assert.equal(access.access,"public-read");const publicPreview=await svc.previewTicket("u1","s1","objects/a.png");assert.equal(publicPreview.mode,"public-read");assert.match(publicPreview.url,/cdn\.example\.test/);
 const audio=await svc.metadata("u1","s1","objects/voice.mp3");const video=await svc.metadata("u1","s1","objects/movie.mp4");assert.equal(audio.contentType,"audio/mpeg");assert.equal(video.contentType,"video/mp4");
});
test("large multipart uploads reserve quota, validate ownership and commit usage",async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-storage-multipart-"));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const uploads=new Map();const provider={provider:"s3",bucket:"private",createMultipartUpload:async key=>{uploads.set("upload-1",{key,parts:[]});return {uploadId:"upload-1"};},uploadPart:async(key,id,n,body)=>{uploads.get(id).parts.push({n,body});return {etag:"etag-"+n};},completeMultipartUpload:async()=>({etag:"done"}),abortMultipartUpload:async(key,id)=>uploads.delete(id)};
 let reserved=null,committed=false;const storageService={get:async(uid,id)=>uid==="u1"&&id==="s1"?{id,prefix:"users/u1/s/s1/"}:null,reserveUpload:async(uid,id,args)=>{reserved={...args,userId:uid,storageId:id};return {replayed:false};},commitUploadReservation:async(uid,id,key,obj,bytes)=>{assert.equal(bytes,reserved.bytes);committed=true;return {bytes,objectKey:obj};},releaseUploadReservation:async()=>true,list:async()=>[]};
 const svc=createStorageAdvanced({storageService,provider,stateFile:path.join(dir,"state.json")});
 const start=await svc.multipartStart("u1","s1",{name:"movie.mp4",contentType:"video/mp4",totalBytes:6*1024*1024,idempotencyKey:"multipart-key-000001"});
 const part=await svc.multipartPart("u1","s1",{key:start.key,uploadId:start.uploadId,partNumber:1,body:Buffer.alloc(6*1024*1024)});
 const result=await svc.multipartComplete("u1","s1",{key:start.key,uploadId:start.uploadId,parts:[part]});
 assert.equal(result.bytes,6*1024*1024);assert.equal(committed,true);
});

test("persistent thumbnails are generated once, prefix ACLs and lifecycle are audited",async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-storage-thumbnail-"));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const original="users/u1/s/s1/objects/photo.png",objects=new Map([[original,Buffer.from("source-image")]]),acl=[],lifecycle=[];
 const provider={provider:"s3",bucket:"private",headObject:async k=>{const b=objects.get(k);if(!b)throw Object.assign(Error("NOT_FOUND"),{status:404});return {contentLength:b.length,contentType:k.endsWith(".webp")?"image/webp":"image/png",etag:k===original?"source-v1":"thumb-v1"};},getObjectWithMetadata:async k=>({body:objects.get(k),contentLength:objects.get(k)?.length||0,contentType:"image/png",etag:"source-v1"}),putObject:async(k,b)=>{objects.set(k,Buffer.from(b));return {bytes:b.length};},deleteObject:async k=>objects.delete(k),presignUrl:async()=>({url:"https://s3.example.test/signed",expiresAt:new Date(Date.now()+300000).toISOString()}),listObjects:async p=>[...objects.keys()].filter(k=>k.startsWith(p)),setObjectAccess:async(k,mode)=>acl.push({key:k,mode}),getLifecycleConfiguration:async()=>[{id:"existing-rule",prefix:"outside-space/",enabled:true,expirationDays:90}],putLifecycleConfiguration:async rows=>lifecycle.push(rows),publicUrl:k=>"https://cdn.example.test/"+k};
 const storageService={get:async(uid,id)=>uid==="u1"&&id==="s1"?{id,prefix:"users/u1/s/s1/"}:null,list:async()=>[]};
 const processor=()=>({rotate(){return this;},resize(){return this;},webp(){return this;},toBuffer:async()=>Buffer.from("persisted-webp")});
 const svc=createStorageAdvanced({storageService,provider,stateFile:path.join(dir,"state.json"),thumbnailProcessor:processor});
 const first=await svc.thumbnailTicket("u1","s1","objects/photo.png");assert.equal(first.available,true);assert.equal(objects.get("users/u1/s/s1/"+first.thumbnailKey).toString(),"persisted-webp");
 await svc.thumbnailTicket("u1","s1","objects/photo.png");assert.equal([...objects.keys()].filter(k=>k.endsWith(".webp")).length,1);
 const access=await svc.setPrefixAccess("u1","s1","public-read");assert.equal(access.access,"public-read");assert.equal(access.objectCount,1);assert.equal(acl.length,1);
 const preview=await svc.previewTicket("u1","s1","objects/photo.png");assert.equal(preview.mode,"public-read");objects.set("users/u1/s/s1/objects/new.png",Buffer.from("new-image"));await svc.applyInheritedAccess("u1","s1","objects/new.png");assert.ok(acl.some(x=>x.key.endsWith("objects/new.png")&&x.mode==="public-read"));
 await svc.setLifecycle("u1","s1",[{prefix:"archives/",expirationDays:30}]);assert.equal(lifecycle.length,1);assert.equal(lifecycle[0].length,2);assert.equal(lifecycle[0][0].prefix,"outside-space/");assert.equal(lifecycle[0][1].prefix,"users/u1/s/s1/archives/");
 const logs=await svc.listAudit("u1","s1");assert.ok(logs.some(x=>x.action==="thumbnail"));assert.ok(logs.some(x=>x.action==="prefix-access"));assert.ok(logs.some(x=>x.action==="lifecycle"));const removed=await svc.deleteThumbnail("u1","s1","objects/photo.png");assert.equal(removed.deleted,true);assert.equal(objects.has("users/u1/s/s1/"+first.thumbnailKey),false);
});
