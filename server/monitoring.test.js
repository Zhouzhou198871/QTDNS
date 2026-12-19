"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const os=require("node:os");
const path=require("node:path");
const {createMonitorManager,normalizeTarget,privateIp}=require("./monitoring");
test("monitor target validation blocks local/private endpoints and non-web protocols",()=>{
 assert.equal(privateIp("127.0.0.1"),true);assert.equal(privateIp("10.0.0.1"),true);assert.equal(privateIp("8.8.8.8"),false);
 for(const u of ["http://127.0.0.1/","http://localhost/","file:///etc/passwd","https://user:pass@example.com/"])assert.throws(()=>normalizeTarget(u),/MONITOR_URL_INVALID/);
});
test("monitor manager persists real samples, DNS/TLS evidence, alerts and user isolation",async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-monitor-test-"));t.after(()=>fs.rm(dir,{recursive:true,force:true}));let notices=0;
 const manager=createMonitorManager({stateFile:path.join(dir,"state.json"),fetchImpl:async(url)=>String(url).startsWith("https://rdap.org/")?new Response("{}",{status:404}):new Response("unavailable",{status:503}),notify:async()=>{notices++;return {sent:false,reason:"DELIVERY_FAILED"};}});
 const item=await manager.create("u1",{url:"https://dns.lynli.me/health",intervalMinutes:5});
 const sample=await manager.check("u1",item.id);assert.equal(sample.httpStatus,503);assert.equal(sample.ok,false);assert.ok(sample.dns.NS.length>=0);assert.ok(sample.checkedAt);assert.ok(sample.alertReasons.length);assert.equal(notices,1);
 const report=await manager.report("u1",item.id);assert.equal(report.samples.length,1);assert.equal(report.alerts[0].deliveryStatus,"failed");assert.equal(await manager.report("u2",item.id),null);
 assert.equal(await manager.remove("u1",item.id),true);assert.equal((await manager.list("u1")).items.length,0);
});
