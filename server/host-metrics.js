"use strict";
const os = require("node:os");
const fs = require("node:fs/promises");
const path = require("node:path");
function cpuSnapshot(){return os.cpus().map(c=>{const t=c.times;return {idle:t.idle,total:t.user+t.nice+t.sys+t.idle+t.irq};});}
function cpuUsage(before,after){let idle=0,total=0;for(let i=0;i<Math.min(before.length,after.length);i++){idle+=Math.max(0,after[i].idle-before[i].idle);total+=Math.max(0,after[i].total-before[i].total);}return total?Math.max(0,Math.min(100,Math.round((1-idle/total)*10000)/100)):null;}
async function diskUsage(target){try{const s=await fs.statfs(target);const total=Number(s.blocks)*Number(s.bsize),free=Number(s.bavail)*Number(s.bsize);return {path:target,totalBytes:total,freeBytes:free,usedBytes:Math.max(0,total-free),usedPercent:total?Math.round((total-free)/total*10000)/100:null};}catch(e){return {path:target,available:false,error:String(e.code||"DISK_STAT_FAILED")};}}
function createHostMetrics({historyFile="/var/lib/qtdns/qtdns-host-metrics.json",diskPath=process.env.QTDNS_METRICS_DISK_PATH||"/",clock=()=>new Date(),maxSamples=1440}={}){
 let previous=cpuSnapshot(),chain=Promise.resolve();
 async function collect(){const current=cpuSnapshot(),cpu=cpuUsage(previous,current);previous=current;const total=os.totalmem(),free=os.freemem(),disk=await diskUsage(diskPath);return {timestamp:clock().toISOString(),hostname:os.hostname(),platform:os.platform(),uptimeSeconds:Math.floor(os.uptime()),loadAverage:os.loadavg(),cpu:{usagePercent:cpu,cores:os.cpus().length},memory:{totalBytes:total,freeBytes:free,usedBytes:total-free,usedPercent:total?Math.round((total-free)/total*10000)/100:null},disk};}
 async function append(sample){const task=chain.then(async()=>{let state={samples:[]};try{state=JSON.parse(await fs.readFile(historyFile,"utf8"));}catch(e){if(e.code!=="ENOENT")throw e;}state.samples=Array.isArray(state.samples)?state.samples:[];state.samples.push(sample);state.samples=state.samples.slice(-maxSamples);await fs.mkdir(path.dirname(historyFile),{recursive:true,mode:0o700});const tmp=historyFile+"."+process.pid+".tmp";await fs.writeFile(tmp,JSON.stringify(state),{mode:0o600});await fs.rename(tmp,historyFile);});chain=task.catch(()=>{});return task;}
 async function latest(){const sample=await collect();await append(sample);return sample;}
 async function history(limit=120){let state={samples:[]};try{state=JSON.parse(await fs.readFile(historyFile,"utf8"));}catch(e){if(e.code!=="ENOENT")throw e;}return (Array.isArray(state.samples)?state.samples:[]).slice(-Math.max(1,Math.min(1440,Number(limit)||120)));}
 return {collect,latest,history};
}
module.exports={createHostMetrics,cpuUsage,diskUsage};
