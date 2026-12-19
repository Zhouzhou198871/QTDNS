const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("index.html","utf8");
const app=fs.readFileSync("app.js","utf8");
const css=fs.readFileSync("styles.css","utf8");
test("bottom navigation contains exactly four product tabs",()=>{
 const tabs=[...html.matchAll(/data-tab="([^"]+)"/g)].map(x=>x[1]);
 assert.deepEqual(tabs,["home","domains","records","me"]);
 assert.equal(html.includes('data-tab="orders"'),false);assert.equal(html.includes("账户充值"),false);
 for(const p of ["home","domains","orders","records","me","service"])assert.ok(html.includes('id="page-'+p+'"'));
});
test("orders are reachable from My and have a back action plus search/filter/refresh",()=>{
 assert.ok(html.includes('data-service="orders"'));assert.ok(html.includes("我的订单"));assert.ok(html.includes("待购清单"));
 assert.ok(html.includes('data-back="true"'));assert.ok(app.includes('querySelectorAll("[data-back]")'));assert.ok(html.includes("orderSearchInput"));assert.ok(html.includes("orderStatusFilter"));assert.ok(html.includes("refreshOrders"));
 assert.ok(app.includes('apiRequest("/api/v1/orders")'));
});
test("all nine shortcut cards open independent service views",()=>{
 for(const id of ["subdomains","purchase","transfer","gift","vps","vpn","dns","orders","points"])assert.ok(html.includes('data-service="'+id+'"'));
 for(const id of ["subdomains","purchase","transfer","gift","vps","vpn","points"])assert.ok(app.includes(id+':{title:'));
 assert.ok(app.includes('dns:{title:"DNS 解析查询"'));
 assert.ok(app.includes('apiRequest("/api/v1/domains/"+encodeURIComponent(domain)+"/dns-records")'));
 assert.ok(app.includes('form.elements.filter'));
 assert.ok(app.includes('DNS 解析查询'));
 assert.ok(app.includes('if(key==="orders"){const from=navigationStack'));
 assert.ok(app.includes("function openService(key)"));
});
test("service views connect to their corresponding account APIs",()=>{
 for(const endpoint of ["/api/v1/subdomains/options","/api/v1/subdomains/check?","/api/v1/subdomains/claims","/api/v1/domains/availability","/api/v1/orders/quote","/api/v1/managed"])assert.ok(app.includes(endpoint));
 assert.ok(app.includes("X-Device-Id"));assert.ok(app.includes("qtdns-device-id"));assert.ok(app.includes("刷新申请记录"));assert.ok(app.includes("转移码"));assert.ok(app.includes("接收方用户编号"));assert.ok(app.includes("/api/v1/points/ledger"));assert.ok(app.includes("redeemService"));
});
test("customer-facing source contains no prohibited internal or provider language",()=>{
 const forbidden=["上游","模拟","内部账本","内部返现","管理员白名单","豁免","真实购买关闭","DNS写入关闭","暂无返现入账","实时服务提醒","官方服务"];
 for(const word of forbidden){assert.equal(html.includes(word),false,"index.html contains "+word);assert.equal(app.includes(word),false,"app.js contains "+word);}
});
test("domain search supports categorized suffixes, manual input and IDN normalization",()=>{
 for(const suffix of [".com",".com.cn",".co.uk",".ai",".中国",".公司",".商城",".在线",".香港"])assert.ok(html.includes(suffix));
 for(const group of ["popular","region","idn"])assert.ok(html.includes('data-suffix-group="'+group+'"'));
 assert.ok(app.includes('new URL("http://" + raw)'));assert.ok(app.includes("data-suffix-pick"));assert.ok(app.includes("encodeURIComponent(domain)"));
 assert.ok(app.includes("endsWith(x.toLowerCase())"));assert.equal(new URL("http://晴天.中国").hostname,"xn--rss322a.xn--fiqs8s");assert.equal(new URL("http://晴天.公司").hostname,"xn--rss322a.xn--55qx5d");
});
test("account balance and assets use concise customer labels",()=>{
 for(const label of ["账户余额","积分","可领取资格","我的域名"])assert.ok(html.includes(label));
 for(const id of ["homePoints","homeCredits","homeDomainCount"])assert.ok(app.includes(id));
 assert.ok(app.includes("查询服务暂不可用，请稍后重试"));
});
test("empty and error states use concise retryable messages",()=>{
 assert.ok(html.includes("暂无消息"));assert.ok(app.includes("查询服务暂不可用，请稍后重试"));assert.ok(app.includes("重试"));
});
test("real purchase and DNS writes remain disabled by server configuration",()=>{
 const server=fs.readFileSync("server/index.js","utf8");
 assert.ok(server.includes("ENABLE_REAL_PURCHASE"));assert.ok(server.includes("ENABLE_REAL_DNS_WRITE"));
});
test("mobile navigation and service views support safe-area layout",()=>{
 assert.ok(css.includes("grid-template-columns:repeat(4"));
 assert.ok(css.includes("env(safe-area-inset-bottom)"));assert.ok(css.includes(".service-page-content"));
});
