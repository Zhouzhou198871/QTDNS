"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {createSpacesStorageProvider}=require("./spaces-storage");
test("S3 provider requests byte ranges for browser media streaming",async()=>{
 let seen=null;const provider=createSpacesStorageProvider({env:{DO_SPACES_KEY:"test-access-key",DO_SPACES_SECRET:"test-secret-key",DO_SPACES_REGION:"nyc3",DO_SPACES_BUCKET:"qtdns-test",DO_SPACES_ENDPOINT:"https://nyc3.digitaloceanspaces.com"},fetchImpl:async(url,init)=>{seen={url:String(url),headers:init.headers};return new Response(Buffer.from("abcd"),{status:206,headers:{"content-type":"video/mp4","content-length":"4","content-range":"bytes 0-3/100"}});}});
 const result=await provider.getObjectRange("users/u1/s/s1/movie.mp4",{start:0,end:3});
 assert.equal(seen.headers.range,"bytes=0-3");assert.equal(result.status,206);assert.equal(result.contentRange,"bytes 0-3/100");assert.equal(result.contentType,"video/mp4");
});
test("S3 provider configures bucket CORS for media range headers and app origin",async()=>{
 let request=null;
 const provider=createSpacesStorageProvider({env:{DO_SPACES_KEY:"test-access-key",DO_SPACES_SECRET:"test-secret-key",DO_SPACES_REGION:"nyc3",DO_SPACES_BUCKET:"qtdns-test",DO_SPACES_ENDPOINT:"https://nyc3.digitaloceanspaces.com"},fetchImpl:async(url,init)=>{request={url:String(url),method:init.method,body:String(init.body)};return new Response("",{status:200});}});
 const result=await provider.configureCors(["https://dns.lynli.me"]);assert.equal(result.configured,true);assert.ok(request.url.includes("cors"));assert.match(request.body,/Accept-Ranges/);assert.match(request.body,/Content-Range/);assert.match(request.body,/https:\\/\\/dns\\.lynli\\.me/);
});

test("S3 lifecycle reads existing rules and preserves unrelated raw rule XML",async()=>{
 const calls=[];
 const provider=createSpacesStorageProvider({env:{DO_SPACES_KEY:"test-access-key",DO_SPACES_SECRET:"test-secret-key",DO_SPACES_REGION:"nyc3",DO_SPACES_BUCKET:"qtdns-test",DO_SPACES_ENDPOINT:"https://nyc3.digitaloceanspaces.com"},fetchImpl:async(url,init)=>{calls.push({url:String(url),method:init.method,body:String(init.body||"")});if(init.method==="GET")return new Response("<LifecycleConfiguration><Rule><ID>keep-me</ID><Filter><Prefix>outside/</Prefix></Filter><Status>Enabled</Status><Expiration><Days>90</Days></Expiration></Rule></LifecycleConfiguration>",{status:200});return new Response("",{status:200});}});
 const existing=await provider.getLifecycleConfiguration();assert.equal(existing.length,1);assert.equal(existing[0].prefix,"outside/");assert.match(existing[0].rawXml,/keep-me/);
 await provider.putLifecycleConfiguration([...existing,{id:"qtdns-space-rule",prefix:"users/u1/s/s1/archive/",enabled:true,expirationDays:30}]);
 assert.match(calls[1].body,/keep-me/);assert.match(calls[1].body,/users\\/u1\\/s\\/s1\\/archive\\//);assert.equal(calls[1].method,"PUT");
});
