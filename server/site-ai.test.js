"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const os=require("node:os");
const path=require("node:path");
const {createSiteAiService}=require("./site-ai");

const page='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>Demo</title><style>body{color:#123}</style></head><body><h1>安全预览</h1><script>document.title="Demo";</script></body></html>';
async function temp(t){const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-site-ai-"));t.after(()=>fs.rm(dir,{recursive:true,force:true}));return path.join(dir,"state.json");}

test("site AI gracefully stays disabled without configured provider",async t=>{
 const stateFile=await temp(t),service=createSiteAiService({aiService:{enabled:false},stateFile});
 assert.deepEqual(await service.capabilities(),{enabled:false,provider:"服务端 AI Provider 池",providerPoolReady:false,maxPromptChars:3000,maxOutputBytes:204800,rateLimitPerHour:5,quota:null});
 await assert.rejects(()=>service.generate("user-1",{prompt:"做个网站",idempotencyKey:"0123456789abcdef"}),{message:"AI_NOT_CONFIGURED"});
});

test("site AI generates one user-scoped draft and replays durable idempotency without a second provider call",async t=>{
 const stateFile=await temp(t);let calls=0;
 const aiService={enabled:true,chat:async()=>{calls++;return {content:page,usage:{totalTokens:77}};}};
 const service=createSiteAiService({aiService,stateFile});
 const first=await service.generate("user-1",{prompt:"做一个作品集",idempotencyKey:"generate-key-0001"});
 assert.equal(first.draft.status,"ready");assert.equal(first.usage.totalTokens,77);assert.match(first.draft.html,/<footer\b/i);assert.match(first.draft.html,/保留所有权利/);assert.equal(calls,1);
 const replay=await service.generate("user-1",{prompt:"另一个需求",idempotencyKey:"generate-key-0001"});
 assert.equal(replay.draft.id,first.draft.id);assert.equal(replay.replayed,true);assert.equal(calls,1);
 assert.equal(await service.getDraft("user-2",first.draft.id),null);
});

test("site AI incremental edits retain revisions and enforce a per-user hourly limit",async t=>{
 const stateFile=await temp(t);let calls=0;
 const aiService={enabled:true,chat:async()=>{calls++;return {content:page.replace("安全预览","第二版"),usage:{totalTokens:20}};}};
 const service=createSiteAiService({aiService,stateFile,maxPerHour:2});
 const first=await service.generate("user-1",{prompt:"初版",idempotencyKey:"generate-first-001"});
 const next=await service.generate("user-1",{prompt:"标题改成第二版",draftId:first.draft.id,idempotencyKey:"generate-next-0001"});
 assert.equal(next.draft.id,first.draft.id);assert.equal(next.draft.revisions.length,2);assert.match(next.draft.html,/第二版/);
 await assert.rejects(()=>service.generate("user-1",{prompt:"第三版",draftId:first.draft.id,idempotencyKey:"generate-next-0002"}),{message:"SITE_AI_RATE_LIMITED"});
 assert.equal(calls,2);
});

test("site AI rejects unsafe generated HTML and deployment is idempotent",async t=>{
 const stateFile=await temp(t);let unsafe=true,deploys=0;
 const aiService={enabled:true,chat:async()=>({content:unsafe?page.replace("<h1>","<h1 onclick=\"alert(1)\">"):page,usage:{totalTokens:10}})};
 const sites=new Map();const siteManager={
  createFromHtml:async(userId,b)=>{deploys++;const site={id:"site-"+deploys,userId,name:b.name,url:"https://example.invalid/"};sites.set(userId+":"+site.id,site);return {site,quota:{used:page.length,limit:20971520,remaining:20971520}};},
  get:async(userId,id)=>sites.get(userId+":"+id)||null
 };
 const service=createSiteAiService({aiService,siteManager,stateFile});
 await assert.rejects(()=>service.generate("user-1",{prompt:"unsafe",idempotencyKey:"generate-unsafe-01"}),{message:"SITE_AI_OUTPUT_UNSAFE"});
 unsafe=false;
 const generated=await service.generate("user-1",{prompt:"safe",idempotencyKey:"generate-safe-001"});
 const result=await service.deploy("user-1",{draftId:generated.draft.id,name:"安全站点",idempotencyKey:"deploy-safe-0001"});
 const replay=await service.deploy("user-1",{draftId:generated.draft.id,name:"安全站点",idempotencyKey:"deploy-safe-0001"});
 assert.equal(result.site.id,replay.site.id);assert.equal(replay.replayed,true);assert.equal(deploys,1);
});

test("site AI idempotency survives service recreation and concurrent edits cannot overwrite the same draft",async t=>{
 const stateFile=await temp(t);let calls=0,release;
 const aiService={enabled:true,chat:async()=>{calls++;if(calls===2)await new Promise(resolve=>release=resolve);return {content:page,usage:{totalTokens:10}};}};
 const firstService=createSiteAiService({aiService,stateFile});
 const first=await firstService.generate("user-1",{prompt:"初版",idempotencyKey:"durable-generate-001"});
 const recreated=createSiteAiService({aiService,stateFile});
 const replay=await recreated.generate("user-1",{prompt:"不同提示",idempotencyKey:"durable-generate-001"});
 assert.equal(replay.draft.id,first.draft.id);assert.equal(replay.replayed,true);assert.equal(calls,1);
 const editing=recreated.generate("user-1",{prompt:"增量修改",draftId:first.draft.id,idempotencyKey:"incremental-edit-001"});
 while(!release)await new Promise(resolve=>setImmediate(resolve));
 await assert.rejects(()=>recreated.generate("user-1",{prompt:"覆盖修改",draftId:first.draft.id,idempotencyKey:"incremental-edit-002"}),{message:"SITE_DRAFT_BUSY"});
 release();await editing;assert.equal(calls,2);
});

test("site AI prevents concurrent deployments of the same draft even with different idempotency keys",async t=>{
 const stateFile=await temp(t);let deploys=0;
 const aiService={enabled:true,chat:async()=>({content:page,usage:{totalTokens:10}})};
 const sites=new Map();const siteManager={
  createFromHtml:async(userId,b)=>{deploys++;await new Promise(resolve=>setTimeout(resolve,25));const site={id:"parallel-site",userId,name:b.name,url:"https://example.invalid/"};sites.set(userId+":"+site.id,site);return {site,quota:{used:100,limit:20971520,remaining:20971420}};},
  get:async(userId,id)=>sites.get(userId+":"+id)||null
 };
 const service=createSiteAiService({aiService,siteManager,stateFile});
 const draft=await service.generate("user-1",{prompt:"safe",idempotencyKey:"parallel-generate-001"});
 const [a,b]=await Promise.all([
  service.deploy("user-1",{draftId:draft.draft.id,name:"并发站点",idempotencyKey:"parallel-deploy-0001"}),
  service.deploy("user-1",{draftId:draft.draft.id,name:"并发站点",idempotencyKey:"parallel-deploy-0002"})
 ]);
 assert.equal(a.site.id,b.site.id);assert.equal(deploys,1);
});
\n\ntest("site AI saves validated manual source edits as durable user-scoped revisions",async t=>{\n const stateFile=await temp(t),aiService={enabled:true,chat:async()=>({content:page,usage:{totalTokens:10}})},service=createSiteAiService({aiService,stateFile});\n const created=await service.generate("user-1",{prompt:"初版",idempotencyKey:"source-generate-001"});\n const edited=page.replace("安全预览","手动源码编辑");\n const saved=await service.saveDraft("user-1",{draftId:created.draft.id,html:edited});\n assert.match(saved.html,/手动源码编辑/);assert.equal(saved.revisions.length,2);assert.equal(saved.revisions.at(-1).prompt,"手动源码编辑");\n assert.match((await service.getDraft("user-1",created.draft.id)).html,/手动源码编辑/);\n await assert.rejects(()=>service.saveDraft("user-2",{draftId:created.draft.id,html:page}),{message:"SITE_DRAFT_NOT_FOUND"});\n await assert.rejects(()=>service.saveDraft("user-1",{draftId:created.draft.id,html:page.replace("<h1>","<h1 onclick=\\\"alert(1)\\\">")}),{message:"SITE_AI_OUTPUT_UNSAFE"});\n});\n