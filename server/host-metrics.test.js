"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {cpuUsage}=require("./host-metrics");
test("cpu usage is calculated from successive aggregate counters",()=>{assert.equal(cpuUsage([{idle:50,total:100}],[{idle:75,total:200}]),75);assert.equal(cpuUsage([{idle:50,total:100}],[{idle:50,total:100}]),null);});
test("host metrics persist local CPU memory and disk history samples",async t=>{
 const fs=require("node:fs/promises"),os=require("node:os"),path=require("node:path");
 const {createHostMetrics}=require("./host-metrics");
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-host-metrics-"));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const metrics=createHostMetrics({historyFile:path.join(dir,"metrics.json"),diskPath:os.tmpdir(),maxSamples:5});
 const sample=await metrics.latest();assert.equal(typeof sample.memory.usedPercent,"number");assert.equal(typeof sample.disk.usedPercent,"number");assert.equal(typeof sample.cpu.cores,"number");
 const history=await metrics.history(5);assert.equal(history.length,1);assert.equal(history[0].hostname,sample.hostname);
});
