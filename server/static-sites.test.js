"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const os=require("node:os");
const path=require("node:path");
const {execFile}=require("node:child_process");
const {promisify}=require("node:util");
const run=promisify(execFile);
const {createStaticSiteManager,MAX_SITE_BYTES}=require("./static-sites");
async function manager(t,options={}){const dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-sites-test-"));t.after(()=>fs.rm(dir,{recursive:true,force:true}));return createStaticSiteManager({root:path.join(dir,"public"),stateFile:path.join(dir,"state.json"),baseUrl:"https://example.test/sites",...options});}
test("static site deployment persists user-scoped usage, versions, rollback and deletion",async t=>{
 const m=await manager(t),one=await m.createFromHtml("u1",{name:"测试站点",html:"<!doctype html><title>v1</title>"},"tester");
 assert.equal(one.site.status,"deployed");assert.equal(one.site.author,"tester");assert.equal(one.site.deployments[0].fileName,"index.html");assert.match(one.site.url,/\/current\/$/);assert.equal(one.quota.used,Buffer.byteLength("<!doctype html><title>v1</title>"));
 const two=await m.updateHtml("u1",one.site.id,"<!doctype html><title>v2</title>","tester");assert.equal(two.site.deployments.length,2);assert.match(await fs.readFile(path.join(m.root,one.site.id,"current","index.html"),"utf8"),/v2/);
 const rolled=await m.rollback("u1",one.site.id,two.site.deployments[0].id);assert.equal(rolled.status,"deployed");assert.match(await fs.readFile(path.join(m.root,one.site.id,"current","index.html"),"utf8"),/v1/);
 assert.equal((await m.list("u2")).items.length,0);assert.equal((await m.list("u1")).items.length,1);
 await m.setPaused("u1",one.site.id,true);assert.equal((await m.get("u1",one.site.id)).status,"paused");await assert.rejects(()=>m.readHtml("u1",one.site.id));await m.setPaused("u1",one.site.id,false);assert.match(await m.readHtml("u1",one.site.id),/v1/);assert.equal(await m.remove("u1",one.site.id),true);assert.equal((await m.list("u1")).items.length,0);
});
test("ZIP extraction accepts static assets and rejects traversal, symlinks and executable types",async t=>{
 const m=await manager(t),dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-zip-test-"));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const zip=path.join(dir,"site.zip");await run("python3",["-c","import zipfile,sys;z=zipfile.ZipFile(sys.argv[1],'w');z.writestr('index.html','<h1>ok</h1>');z.writestr('assets/main.css','body{}');z.close()",zip]);
 const good=await m.createFromZip("u1",{name:"zip",archiveBase64:(await fs.readFile(zip)).toString("base64")});assert.equal(good.site.status,"deployed");assert.equal(await fs.readFile(path.join(m.root,good.site.id,"current","assets","main.css"),"utf8"),"body{}");
 await run("python3",["-c","import zipfile,sys;z=zipfile.ZipFile(sys.argv[1],'w');z.writestr('../escape.txt','bad');z.close()",zip]);
 await assert.rejects(()=>m.createFromZip("u1",{archiveBase64:(require("node:fs").readFileSync(zip)).toString("base64")}),/ARCHIVE_PATH_INVALID/);
 await run("python3",["-c","import zipfile,sys;z=zipfile.ZipFile(sys.argv[1],'w');z.writestr('index.html','ok');z.writestr('run.sh','bad');z.close()",zip]);
 await assert.rejects(()=>m.createFromZip("u1",{archiveBase64:(require("node:fs").readFileSync(zip)).toString("base64")}),/ARCHIVE_FILE_TYPE_INVALID/);
 await run("python3",["-c","import zipfile,stat,sys;z=zipfile.ZipFile(sys.argv[1],'w');z.writestr('index.html','ok');i=zipfile.ZipInfo('assets/link.txt');i.create_system=3;i.external_attr=(stat.S_IFLNK|0o777)<<16;z.writestr(i,'../../outside');z.close()",zip]);
 const symlinkArchive=(await fs.readFile(zip)).toString("base64");await assert.rejects(()=>m.createFromZip("u1",{archiveBase64:symlinkArchive}),/ARCHIVE_FILE_TYPE_INVALID/);
 await run("python3",["-c","import zipfile,warnings,sys;warnings.simplefilter('ignore');z=zipfile.ZipFile(sys.argv[1],'w');z.writestr('index.html','one');z.writestr('index.html','two');z.close()",zip]);
 const duplicateArchive=(await fs.readFile(zip)).toString("base64");await assert.rejects(()=>m.createFromZip("u1",{archiveBase64:duplicateArchive}),/ARCHIVE_PATH_INVALID/);
 await run("python3",["-c","import zipfile,sys;z=zipfile.ZipFile(sys.argv[1],'w');z.writestr('index.html','ok');[z.writestr('assets/f'+str(i)+'.txt','x') for i in range(1000)];z.close()",zip]);
 const tooManyFiles=(await fs.readFile(zip)).toString("base64");await assert.rejects(()=>m.createFromZip("u1",{archiveBase64:tooManyFiles}),/SITE_FILE_COUNT_EXCEEDED/);
 await run("python3",["-c","import zipfile,sys;z=zipfile.ZipFile(sys.argv[1],'w',compression=zipfile.ZIP_DEFLATED);z.writestr('index.html','ok');z.writestr('assets/a.txt','a'*(26*1024*1024));z.writestr('assets/b.txt','b'*(25*1024*1024));z.close()",zip]);
 const expandedTooLarge=(await fs.readFile(zip)).toString("base64");await assert.rejects(()=>m.createFromZip("u1",{archiveBase64:expandedTooLarge}),/SITE_QUOTA_EXCEEDED/);
});
test("50MB quota is enforced per user across deployed sites",async t=>{
 const m=await manager(t),html="x".repeat(26*1024*1024);await m.createFromHtml("u1",{html:"<html>"+html+"</html>"});
 await assert.rejects(()=>m.createFromHtml("u1",{html:"<html>"+"y".repeat(25*1024*1024)+"</html>"}),/SITE_QUOTA_EXCEEDED/);
 const other=await m.createFromHtml("u2",{html:"<h1>independent quota</h1>"});assert.ok(other.site.id);assert.equal(MAX_SITE_BYTES,50*1024*1024);const released=await m.remove("u1",(await m.list("u1")).items[0].id);assert.equal(released,true);const afterDelete=await m.createFromHtml("u1",{html:"<html>released</html>"});assert.ok(afterDelete.site.id);assert.equal((await m.list("u1")).quota.used,Buffer.byteLength("<html>released</html>"));
});

test("Spaces storage uses isolated user prefixes while local preview, versions, rollback and quota remain available",async t=>{
 const uploaded=[],deleted=[],provider={enabled:true,async putDirectory(dir,prefix){const files=await fs.readdir(dir);uploaded.push({dir,prefix,files});return {objects:files.length,bytes:await fs.stat(path.join(dir,"index.html")).then(x=>x.size)};},publicUrl:key=>"https://cdn.example.test/"+key,async deletePrefix(prefix){deleted.push(prefix);return 1;}};
 const m=await manager(t,{storageProvider:provider}),one=await m.createFromHtml("user-42",{name:"spaces",html:"<h1>v1</h1>"});
 assert.equal(m.storageProvider,"spaces");assert.equal(uploaded.length,1);assert.match(uploaded[0].prefix,/^users\/user-42\/sites\/[a-f0-9]{18}\/releases\/[a-f0-9]{16}$/);assert.match(await m.readHtml("user-42",one.site.id),/v1/);assert.equal(one.quota.used,Buffer.byteLength("<h1>v1</h1>"));
 const two=await m.updateHtml("user-42",one.site.id,"<h1>v2</h1>");assert.equal(uploaded.length,2);assert.match(uploaded[1].prefix,/^users\/user-42\//);
 const rolled=await m.rollback("user-42",one.site.id,two.site.deployments[0].id);assert.equal(rolled.currentDeploymentId,two.site.deployments[0].id);assert.match(await m.readHtml("user-42",one.site.id),/v1/);assert.equal((await m.list("user-42")).quota.used,Buffer.byteLength("<h1>v1</h1>"));
 assert.equal(await m.remove("user-42",one.site.id),true);assert.deepEqual(deleted,[`users/user-42/sites/${one.site.id}/`]);
});
test("Spaces upload failure falls back to local storage without breaking deployment",async t=>{
 const warnings=[],provider={enabled:true,async putDirectory(){throw Error("SPACES_HTTP_503");},async deletePrefix(){return 0;},publicUrl(){return "";}},m=await manager(t,{storageProvider:provider,logger:{warn:x=>warnings.push(x)}});
 const result=await m.createFromHtml("u1",{html:"<h1>local fallback</h1>"});assert.equal(result.site.status,"deployed");assert.match(await m.readHtml("u1",result.site.id),/local fallback/);assert.equal((await m.list("u1")).quota.used,Buffer.byteLength("<h1>local fallback</h1>"));assert.equal(warnings.length,1);
});

test("public repository URLs and branches are strictly validated",async()=>{
 const {safeRepo,safeBranch}=require("./static-sites");assert.equal(safeRepo("https://github.com/openai/openai-cookbook"),"https://github.com/openai/openai-cookbook.git");assert.equal(safeRepo("https://gitlab.com/group/project"),"https://gitlab.com/group/project.git");assert.equal(safeBranch("main"),"main");assert.throws(()=>safeRepo("https://evil.example/repo"),/REPOSITORY_URL_INVALID/);assert.throws(()=>safeBranch("../main"),/BRANCH_INVALID/);
});

test("site project metadata is persisted and requested custom domains stay explicitly pending",async t=>{
 const m=await manager(t),result=await m.createFromHtml("u1",{name:"品牌页",html:"<h1>ok</h1>",config:{siteType:"landing",template:"business",domain:"www.example.com",entryFile:"index.html"}});
 assert.equal(result.site.config.siteType,"landing");assert.equal(result.site.config.template,"business");assert.equal(result.site.domainBinding.domain,"www.example.com");assert.equal(result.site.domainBinding.status,"pending");
});
test("ZIP extraction rejects Windows-style Zip Slip paths",async t=>{
 const m=await manager(t),dir=await fs.mkdtemp(path.join(os.tmpdir(),"qtdns-zip-backslash-"));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const zip=path.join(dir,"bad.zip"),code=String.raw`import zipfile,sys;z=zipfile.ZipFile(sys.argv[1],"w");z.writestr(r"..\\escape.txt","bad");z.close()`;
 await run("python3",["-c",code,zip]);
 const archiveBase64=(await fs.readFile(zip)).toString("base64");
 await assert.rejects(()=>m.createFromZip("u1",{archiveBase64}),/ARCHIVE_PATH_INVALID/);
});

test("static site visit statistics record real preview requests as daily PV and deduplicated UV",async t=>{
 const m=await manager(t),created=await m.createFromHtml("u1",{name:"stats",html:"<h1>visits</h1>"}),id=created.site.id;
 assert.deepEqual((await m.get("u1",id)).visitStats,{todayPV:0,todayUV:0,totalPV:0});assert.match(await fs.readFile(path.join(m.root,id,"current","index.html"),"utf8"),/data-qtdns-visit/);assert.doesNotMatch(await m.readHtml("u1",id),/data-qtdns-visit/);
 const first=await m.recordVisit(id,"visitor-a"),second=await m.recordVisit(id,"visitor-a"),third=await m.recordVisit(id,"visitor-b");
 assert.equal(first.todayPV,1);assert.equal(second.todayPV,2);assert.equal(third.todayPV,3);assert.equal(third.todayUV,2);assert.equal(third.totalPV,3);
 assert.equal((await m.get("u1",id)).visitStats.todayUV,2);
 const statePath=path.join(path.dirname(m.root),"state.json"),persisted=JSON.parse(await fs.readFile(statePath,"utf8"));delete persisted.sites[id].totalVisits;await fs.writeFile(statePath,JSON.stringify(persisted));
 const migrated=createStaticSiteManager({root:m.root,stateFile:statePath,baseUrl:"https://example.test/sites"});const afterMigration=await migrated.recordVisit(id,"visitor-c");assert.equal(afterMigration.totalPV,4);
});
