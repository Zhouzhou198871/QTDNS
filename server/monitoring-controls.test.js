"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const os=require("node:os");
const path=require("node:path");
const {createMonitoringControls}=require("./monitoring-controls");
test("host resource threshold rules trigger email delivery and can be muted",async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-monitor-controls-"));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 let sent=0;const metrics={latest:async()=>({timestamp:new Date().toISOString(),cpu:{usagePercent:92},memory:{usedPercent:70},disk:{usedPercent:50}})};
 const svc=createMonitoringControls({stateFile:path.join(dir,"state.json"),metrics,notify:async()=>{sent++;return {sent:true};}});
 const rule=await svc.create("u1",{metric:"cpu",operator:"gte",threshold:85,name:"CPU高负载"});
 const result=await svc.runDue();assert.equal(result.events.length,1);assert.equal(result.events[0].deliveryStatus,"sent");assert.equal(sent,1);
 const silence=await svc.silence("u1",{durationMinutes:60});assert.equal(await svc.isSilenced("u1"),true);assert.equal(await svc.unsilence("u1",silence.id),true);assert.equal(await svc.isSilenced("u1"),false);
 assert.equal((await svc.list("u1")).rules[0].id,rule.id);
});

test("resource alert rules support all/any multi-condition thresholds",async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-monitor-multi-"));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const metrics={latest:async()=>({cpu:{usagePercent:92},memory:{usedPercent:70},disk:{usedPercent:40}})};
 const svc=createMonitoringControls({stateFile:path.join(dir,"state.json"),metrics,notify:async()=>({sent:true})});
 await svc.create("u1",{name:"AND规则",match:"all",conditions:[{metric:"cpu",operator:"gte",threshold:85},{metric:"memory",operator:"gte",threshold:80}]});
 await svc.create("u1",{name:"OR规则",match:"any",conditions:[{metric:"cpu",operator:"gte",threshold:85},{metric:"memory",operator:"gte",threshold:80}]});
 const result=await svc.runDue();assert.equal(result.events.length,1);assert.equal(result.events[0].ruleName,"OR规则");assert.equal(result.events[0].metric,"cpu");
});
