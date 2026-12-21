"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {cpuUsage}=require("./host-metrics");
test("cpu usage is calculated from successive aggregate counters",()=>{assert.equal(cpuUsage([{idle:50,total:100}],[{idle:75,total:200}]),75);assert.equal(cpuUsage([{idle:50,total:100}],[{idle:50,total:100}]),null);});
