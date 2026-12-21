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
