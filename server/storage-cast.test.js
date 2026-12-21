"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const path=require("node:path");
function loadCast(ua,airplay=false,secure=true){
 const video=airplay?{webkitShowPlaybackTargetPicker(){}}:{};
 const sandbox={window:{isSecureContext:secure},location:{href:"https://dns.lynli.me"},navigator:{userAgent:ua},document:{createElement:()=>video,querySelector:()=>null,head:{append(){}}},URL,Math,WeakMap,Promise,Error};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,"..","assets","storage-cast.js"),"utf8"),sandbox);
 return sandbox.window.QTDNSMediaCast;
}
test("AirPlay is eligible only for public HTTPS media in secure Safari",()=>{
 const cast=loadCast("Version/17 Safari",true);
 assert.equal(cast.eligible({mode:"public-read",url:"https://cdn.example.test/movie.mp4",mime:"video/mp4"}),true);
 assert.equal(cast.eligible({mode:"temporary_signed_url",url:"https://s3.example.test/movie.mp4?signature=x",mime:"video/mp4"}),false);
 assert.equal(cast.eligible({mode:"public-read",url:"http://cdn.example.test/movie.mp4",mime:"video/mp4"}),false);
});
test("Chromecast is eligible for public HTTPS MP4 and MP3, never private signed URLs",()=>{
 const cast=loadCast("Chrome/130");
 for(const mime of ["video/mp4","audio/mpeg"])assert.equal(cast.eligible({mode:"public-read",url:"https://cdn.example.test/media",mime}),true);
 for(const mime of ["video/mp4","audio/mpeg"])assert.equal(cast.eligible({mode:"temporary_signed_url",url:"https://s3.example.test/signed?token=abc",mime}),false);
});
test("insecure contexts never enable casting",()=>{
 const cast=loadCast("Chrome/130",false,false);
 assert.equal(cast.eligible({mode:"public-read",url:"https://cdn.example.test/movie.mp4",mime:"video/mp4"}),false);
});
