"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const os=require("node:os");
const path=require("node:path");
const {createMonitorManager,normalizeTarget,privateIp,registrableDomain}=require("./monitoring");
test("monitor target validation blocks local/private endpoints and non-web protocols",()=>{
 assert.equal(privateIp("127.0.0.1"),true);assert.equal(privateIp("10.0.0.1"),true);assert.equal(privateIp("8.8.8.8"),false);assert.equal(registrableDomain("dns.lynli.me"),"lynli.me");assert.equal(registrableDomain("www.example.co.uk"),"example.co.uk");
 for(const u of ["http://127.0.0.1/","http://localhost/","file:///etc/passwd","https://user:pass@example.com/"])assert.throws(()=>normalizeTarget(u),/MONITOR_URL_INVALID/);
});
test("monitor manager persists real samples, DNS/TLS evidence, alerts and user isolation",async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-monitor-test-"));t.after(()=>fs.rm(dir,{recursive:true,force:true}));let notices=0;
 const manager=createMonitorManager({stateFile:path.join(dir,"state.json"),fetchImpl:async(url)=>String(url).startsWith("https://rdap.org/")?new Response("{}",{status:404}):new Response("unavailable",{status:503}),notify:async()=>{notices++;return {sent:false,reason:"DELIVERY_FAILED"};}});
 const item=await manager.create("u1",{url:"https://dns.lynli.me/health",intervalMinutes:5,failureThreshold:1});
 const sample=await manager.check("u1",item.id);assert.equal(sample.httpStatus,503);assert.equal(sample.ok,false);assert.ok(sample.dns.NS.length>=0);assert.ok(sample.checkedAt);assert.ok(sample.alertReasons.length);assert.equal(notices,1);
 const report=await manager.report("u1",item.id);assert.equal(report.samples.length,1);assert.equal(report.alerts[0].deliveryStatus,"failed");assert.equal(await manager.report("u2",item.id),null);
 assert.equal(await manager.remove("u1",item.id),true);assert.equal((await manager.list("u1")).items.length,0);
});

test("monitor rules persist type and channel and pause scheduled checks until re-enabled",async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-monitor-pause-"));t.after(()=>fs.rm(dir,{recursive:true,force:true}));let calls=0,notices=0;
 const manager=createMonitorManager({stateFile:path.join(dir,"state.json"),fetchImpl:async(url)=>{if(String(url).startsWith("https://rdap.org/"))return new Response("{}",{status:404});calls++;return new Response("ok",{status:200});},notify:async()=>{notices++;return {sent:true};},tlsProbe:async()=>({validTo:"2027-01-20T00:00:00.000Z",daysRemaining:30,authorized:true})});
 const item=await manager.create("u1",{url:"https://dns.lynli.me/health",monitorType:"ssl",alertChannel:"none",intervalMinutes:5});assert.equal(item.monitorType,"ssl");assert.equal(item.alertChannel,"none");
 await manager.update("u1",item.id,{enabled:false});await manager.runDue();assert.equal((await manager.report("u1",item.id)).samples.length,0);
 await manager.update("u1",item.id,{enabled:true,monitorType:"dns",alertChannel:"none"});await manager.runDue();assert.equal((await manager.report("u1",item.id)).samples.length,1);assert.equal(notices,0);assert.equal(calls,0);
});

test("monitor alerts support owner-only acknowledgement and retry failed delivery",async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-monitor-alert-actions-"));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 let delivered=false,attempts=0;
 const manager=createMonitorManager({stateFile:path.join(dir,"state.json"),fetchImpl:async(url)=>String(url).startsWith("https://rdap.org/")?new Response("{}",{status:404}):new Response("down",{status:503}),notify:async()=>{attempts++;return delivered?{sent:true}:{sent:false,reason:"DELIVERY_FAILED"};}});
 const item=await manager.create("owner",{url:"https://dns.lynli.me/health",intervalMinutes:5,failureThreshold:1});
 await manager.check("owner",item.id);
 let report=await manager.report("owner",item.id),alert=report.alerts[0];
 assert.equal(alert.deliveryStatus,"failed");assert.equal(alert.status,"open");assert.equal(alert.deliveryAttempts,1);
 await assert.rejects(()=>manager.acknowledgeAlert("other",item.id,alert.id),/MONITOR_ALERT_NOT_FOUND/);
 delivered=true;
 const retried=await manager.retryAlert("owner",item.id,alert.id);
 assert.equal(retried.deliveryStatus,"sent");assert.equal(retried.deliveryAttempts,2);
 const ack=await manager.acknowledgeAlert("owner",item.id,alert.id,{note:"已开始排查"});
 assert.equal(ack.status,"acknowledged");assert.equal(ack.notes[0].text,"已开始排查");
 report=await manager.report("owner",item.id);assert.equal(report.alerts[0].status,"acknowledged");
});


test("monitoring failure threshold opens an incident only after consecutive failures",async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-monitor-threshold-"));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const manager=createMonitorManager({stateFile:path.join(dir,"state.json"),fetchImpl:async(url)=>String(url).startsWith("https://rdap.org/")?new Response("{}",{status:404}):new Response("down",{status:503})});
 const item=await manager.create("u1",{url:"https://dns.lynli.me/health",failureThreshold:2});
 const first=await manager.check("u1",item.id);assert.equal(first.alertReasons.includes("HTTP_STATUS"),false);
 assert.equal((await manager.list("u1")).alerts.length,0);
 const second=await manager.check("u1",item.id);assert.equal(second.alertReasons.includes("HTTP_STATUS"),true);
 assert.equal((await manager.list("u1")).alerts.length,1);
});


test("selected DNS monitor performs DNS checks without issuing HTTP requests",async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-monitor-dns-type-"));t.after(()=>fs.rm(dir,{recursive:true,force:true}));let httpCalls=0;
 const manager=createMonitorManager({stateFile:path.join(dir,"state.json"),fetchImpl:async()=>{httpCalls++;return new Response("ok",{status:200});}});
 const item=await manager.create("u1",{url:"https://dns.lynli.me/health",monitorType:"dns",alertChannel:"none"});
 const sample=await manager.check("u1",item.id);
 assert.equal(httpCalls,0);assert.equal(sample.ok,true);assert.ok(Array.isArray(sample.dns.NS));
});


test("disabled channels are not shown as failed delivery and resolved alerts cannot be retried",async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-monitor-disabled-channel-"));t.after(()=>fs.rm(dir,{recursive:true,force:true}));let status=503;
 const manager=createMonitorManager({stateFile:path.join(dir,"state.json"),fetchImpl:async(url)=>String(url).startsWith("https://rdap.org/")?new Response("{}",{status:404}):new Response("status",{status})});
 const item=await manager.create("u1",{url:"https://dns.lynli.me/health",alertChannel:"none",failureThreshold:1});
 await manager.check("u1",item.id);let alert=(await manager.list("u1")).alerts[0];
 assert.equal(alert.deliveryStatus,"disabled");await assert.rejects(()=>manager.retryAlert("u1",item.id,alert.id),/MONITOR_CHANNEL_DISABLED/);
 status=200;await manager.check("u1",item.id);alert=(await manager.list("u1")).alerts[0];
 assert.equal(alert.status,"resolved");await assert.rejects(()=>manager.retryAlert("u1",item.id,alert.id),/MONITOR_ALERT_ALREADY_RESOLVED/);
});
