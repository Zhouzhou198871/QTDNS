const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const html=fs.readFileSync("index.html","utf8");
const app=fs.readFileSync("app.js","utf8");
const css=fs.readFileSync("styles.css","utf8");
const ssl=fs.readFileSync("ssl-console.js","utf8");
const cloud=fs.readFileSync("cloud-console.js","utf8");
const sslCss=fs.readFileSync("ssl-console.css","utf8");
const storageCss=fs.readFileSync("storage-console.css","utf8");
const config=fs.readFileSync("config.js","utf8");
const server=fs.readFileSync("server/index.js","utf8");
test("bottom navigation contains exactly four product tabs",()=>{
 const tabs=[...html.matchAll(/data-tab="([^"]+)"/g)].map(x=>x[1]);
 assert.deepEqual(tabs,["home","domains","servers","me"]);
 const labels=[...html.matchAll(/<button class="tab[^>]*data-tab="[^"]+"[^>]*>[\s\S]*?<span>([^<]+)<\/span><\/button>/g)].map(x=>x[1]);
 assert.deepEqual(labels,["首页","域名","服务器","我的"]);
 assert.equal(html.includes('data-tab="orders"'),false);assert.equal(html.includes("账户充值"),true);
 for(const p of ["home","domains","orders","records","me","service"])assert.ok(html.includes('id="page-'+p+'"'));
});
test("unsupported registration email domains show a modal only after the email-code API rejects them",()=>{
 const panel=html.slice(html.indexOf('id="browserRegisterPanel"'),html.indexOf('</section>',html.indexOf('id="browserRegisterPanel"')));
 assert.equal(panel.includes("请使用平台支持的邮箱域名注册。"),false);
 assert.ok(html.includes('id="unsupportedEmailDialog"'));
 assert.ok(html.includes("当前支持谷歌、微软、腾讯、网易、苹果、雅虎、新浪、搜狐等公共邮箱，以及 lynli.me 自有域名邮箱注册账户。"));
 assert.ok(html.includes('id="closeUnsupportedEmailDialog"'));
 assert.ok(html.includes('id="confirmUnsupportedEmailDialog"'));
 assert.ok(app.includes('apiRequest("/api/v1/auth/email/code"'));
 assert.ok(app.includes('code === "EMAIL_DOMAIN_NOT_SUPPORTED"'));
 assert.ok(app.includes('isUnsupportedRegistrationEmailError(error)'));
 assert.ok(app.includes('unsupportedEmailDialog.showModal()'));
 assert.ok(app.includes('setBrowserAuthStatus(error.message || "验证码发送失败，请稍后重试。", "error")'));
});
test("registration panel keeps required field order and legal consent without marketing subscription",()=>{
 const panel=html.slice(html.indexOf('id="browserRegisterPanel"'),html.indexOf('</section>',html.indexOf('id="browserRegisterPanel"')));
 const positions=['id="browserEmail"','id="sendBrowserEmailCode"','id="browserEmailCode"','id="browserRegisterPassword"','id="browserInviteCode"','id="browserRegisterAgreement"','id="browserEmailSubmit"'].map(x=>panel.indexOf(x));
 assert.ok(positions.every(x=>x>=0));assert.deepEqual(positions,[...positions].sort((a,b)=>a-b));
 assert.doesNotMatch(panel,/browserMailSubscription|第一时间获取最新优惠与平台动态/);
 assert.match(panel,/id="browserRegisterAgreement"[^>]*required/);
 assert.match(panel,/id="browserEmailSubmit" disabled/);

 assert.ok(panel.includes("我已阅读并同意"));
 assert.ok(panel.includes("域名使用服务条款"));
 assert.ok(panel.includes('data-legal="terms"'));
 assert.ok(panel.includes('data-legal="domainTerms"'));
 assert.ok(app.includes('domainTerms:{title:"域名使用服务条款"'));
 assert.ok(!panel.includes("请使用平台支持的邮箱域名注册。"));
 assert.ok(panel.includes("设置密码（8–128位）"));
 assert.ok(app.includes('apiRequest("/api/v1/auth/email/code"'));
 assert.ok(app.includes('apiRequest("/api/v1/auth/email/register"'));
 assert.ok(app.includes("inviteCode: String(browserInviteCode?.value || \"\").trim()"));
 assert.ok(app.includes("mailSubscription: Boolean(mailSubscription?.checked)"));
 assert.ok(app.includes("!agreeTerms?.checked"));
 assert.ok(app.includes("!browserEmailProviderReady || !agreeTerms?.checked"));
 assert.ok(css.includes(".browser-register-consent"));
 assert.ok(css.includes(".browser-register-legal-link"));
});
test("all unauthenticated root visits are gated until a server-verified browser or mini-app session exists",()=>{
 assert.ok(html.includes('id="browserAuth"'));
 assert.ok(html.includes('<header class="app-head" hidden>'));
 assert.ok(html.includes("<main hidden>"));
 assert.ok(html.includes('<nav class="tabbar" hidden'));
 assert.ok(css.includes(".app-head[hidden],main[hidden],.tabbar[hidden]"));
 assert.ok(html.includes('id="browserPasswordForm"'));
 assert.ok(html.includes('id="browserEmailForm"'));
 assert.ok(html.includes('data-auth-tab="login"'));
 assert.ok(html.includes('data-auth-tab="register"'));
 assert.ok(html.includes('id="browserRegisterPassword"'));
 assert.ok(html.includes('id="browserInviteCode"'));
 assert.ok(css.includes("body:not(.browser-authenticated) .browser-auth"));
 assert.ok(css.includes("body:not(.browser-authenticated) .app-head"));
 assert.ok(css.includes("body:not(.browser-authenticated) main"));
 assert.ok(css.includes("body:not(.browser-authenticated) .tabbar"));
 assert.equal(css.includes("body:not(.safew-container):not(.browser-authenticated)"),false);
 assert.ok(app.includes('apiRequest("/api/v1/auth/session")'));
 assert.ok(app.includes('apiRequest("/api/safew/auth"'));
 assert.ok(app.includes('"/api/v1/auth/password/login"'));
 assert.ok(app.includes('"/api/v1/auth/email/code"'));
 assert.ok(app.includes('"/api/v1/auth/email/register"'));
 assert.ok(app.includes('credentials: "include"'));
 assert.ok(app.includes('document.body.classList.add("browser-authenticated")'));
 assert.ok(app.includes('if (!session?.authenticated) return;'));
});

test("orders are reachable from My and have a back action plus search/filter/refresh",()=>{
 assert.ok(html.includes('data-service="orders"'));assert.ok(html.includes("我的订单"));assert.ok(html.includes("待购清单"));
 assert.ok(html.includes('data-back="true"'));assert.ok(app.includes('querySelectorAll("[data-back]")'));assert.ok(html.includes("orderSearchInput"));assert.ok(html.includes("orderStatusFilter"));assert.ok(html.includes("refreshOrders"));
 assert.ok(app.includes('apiRequest("/api/v1/orders")'));
});
test("the original twelve shortcut cards remain and storage/server are appended as the final pair",()=>{
 for(const id of ["subdomains","purchase","transfer","gift","mail","dns","orders","points","ssl","sites","storage","sending","monitoring","servers"])assert.ok(html.includes('data-service="'+id+'"'));
 const grid=html.slice(html.indexOf('<div class="shortcut-grid"'),html.indexOf('</div>',html.indexOf('<div class="shortcut-grid"')));
 assert.deepEqual([...grid.matchAll(/data-service="([^"]+)"/g)].map(x=>x[1]),["subdomains","purchase","transfer","gift","mail","dns","orders","points","ssl","sites","sending","monitoring","storage","servers"]);
 for(const id of ["subdomains","purchase","transfer","gift","mail","points"])assert.ok(app.includes(id+':{title:'));
 assert.ok(app.includes('dns:{title:"DNS 解析查询"'));
 assert.ok(app.includes('apiRequest("/api/v1/domains/"+encodeURIComponent(domain)+"/dns-records")'));
 assert.ok(app.includes('form.elements.filter'));
 assert.ok(app.includes('DNS 解析查询'));
 assert.ok(app.includes('if(key==="orders"){const back=$("#orderBackButton")'));
 assert.ok(app.includes("function openService(key)"));
});
test("fourteen grouped shortcut cards use accessible local inline SVG icons and preserve their service routes",()=>{
 const block=html.slice(html.indexOf('<div class="shortcut-grid"'),html.indexOf('</div>',html.indexOf('<div class="shortcut-grid"'))+6);
 const ids=["subdomains","purchase","transfer","gift","mail","dns","orders","points","ssl","sites","storage","sending","monitoring","servers"];
 for(const id of ids){
  const start=block.indexOf('data-service="'+id+'"');
  assert.notEqual(start,-1,"missing shortcut card "+id);
  const end=block.indexOf("</button>",start);
  const card=block.slice(start,end);
  assert.ok(card.includes("<svg "),"missing inline SVG for "+id);
  assert.ok(card.includes('aria-hidden="true"'),"missing decorative accessibility marker for "+id);
  assert.ok(/<(path|circle|rect|ellipse)\b/.test(card),"SVG has no vector geometry for "+id);
 }
 assert.equal((block.match(/<svg\b/g)||[]).length,14);
 assert.equal((block.match(/<i>/g)||[]).length,0);
 assert.equal((block.match(/<button type="button" data-service=/g)||[]).length,14);
 assert.ok(css.includes("grid-template-columns: repeat(2, minmax(0, 1fr))"));
 assert.ok(css.includes(".shortcut-icon svg"));
 assert.ok(css.includes("-webkit-line-clamp: 2"));
 assert.ok(css.includes("@media(max-width:380px)"));
});
test("DNS records are embedded in Domains while the legacy records route redirects",()=>{
 assert.ok(app.includes('requestedPage === "records" ? "domains"'));
 assert.ok(app.includes('const legacyDnsPage=document.getElementById("page-records")'));
 assert.ok(app.includes('if(legacyDns)page="domains"'));
 assert.ok(app.includes('servicePanel("page-records","recordToolsPanel"'));
 assert.ok(app.includes('if(key==="dns"){showTab("records");return;}'));
 assert.ok(app.includes('if(requestedPage==="records")requestAnimationFrame(()=>document.getElementById("domainDnsRecordsPanel")?.scrollIntoView'));
 assert.ok(app.includes('const legacyDns=target==="records";'));
 assert.ok(app.includes('if(legacyDns)requestAnimationFrame(()=>document.getElementById("domainDnsRecordsPanel")?.scrollIntoView'));
 assert.ok(html.includes('id="page-records"'));
});
test("storage and server consoles hide prices and use dynamic capability flags",()=>{
 assert.ok(app.includes('function loadStorageConsole(root)'));
 assert.ok(app.includes('function loadServerConsole(root)'));
 assert.ok(app.includes('f.objectStorage&&f.billing&&f.catalogReady&&f.billingReady'));
 assert.ok(app.includes('f.orders&&f.catalogReady&&f.billingReady'));
 assert.ok(app.includes('button.disabled=!caps[key]'));
 assert.equal(app.includes('formatUsd(plan.price'),false);
 assert.equal(app.includes('账单：USD'),false);
});
test("service views connect to their corresponding account APIs",()=>{
 for(const endpoint of ["/api/v1/subdomains/options","/api/v1/subdomains/check?","/api/v1/subdomains/claims","/api/v1/domains/availability","/api/v1/orders/quote","/api/v1/mail-routes"])assert.ok(app.includes(endpoint));
 assert.ok(app.includes("X-Device-Id"));assert.ok(app.includes("qtdns-device-id"));assert.ok(app.includes("刷新域名列表")||app.includes("刷新"));assert.ok(app.includes("转移码"));assert.ok(app.includes("接收方用户编号"));assert.ok(app.includes("/api/v1/points/ledger"));assert.ok(app.includes("/api/v1/points/catalog"));assert.ok(app.includes("productId:item.id"));
});
test("customer-facing source contains no prohibited internal or provider language",()=>{
 const forbidden=["上游","模拟","内部账本","内部返现","管理员白名单","豁免","真实购买关闭","DNS写入关闭","暂无返现入账","实时服务提醒","官方服务"];
 for(const word of forbidden){assert.equal(html.includes(word),false,"index.html contains "+word);assert.equal(app.includes(word),false,"app.js contains "+word);}
});
test("domain search supports categorized suffixes, manual input and IDN normalization",()=>{
 for(const suffix of [".com",".com.cn",".co.uk",".ai",".中国",".公司",".商城",".在线",".香港"])assert.ok(html.includes(suffix));
 for(const group of ["popular","region","idn"])assert.ok(html.includes('data-suffix-group="'+group+'"'));
 assert.ok(app.includes('new URL("http://" + raw)'));assert.ok(app.includes("data-suffix-category"));assert.ok(app.includes("encodeURIComponent(domain)"));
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

test("home and My show the legal safety footer without changing the four-tab navigation",()=>{
 const safety="本服务提供域名查询、二级域名领取、解析管理与邮件转发配置，请勿用于违法违规用途。";
 assert.ok(html.includes(safety));
 assert.ok((html.match(/class="legal-footer/g)||[]).length>=2);
 assert.ok(html.includes('id="page-me"'));
 assert.ok(css.includes(".legal-footer"));
 assert.ok(css.includes("env(safe-area-inset-bottom)"));
 assert.deepEqual([...html.matchAll(/data-tab="([^"]+)"/g)].map(x=>x[1]),["home","domains","servers","me"]);
});
test("all six legal entries are clickable from footer and My help section",()=>{
 const keys=["terms","privacy","safety","points","transactions","contact"];
 for(const key of keys){
  assert.ok(html.includes('data-legal="'+key+'"'),"missing entry "+key);
  assert.ok(app.includes(key+':{title:'));
 }
 assert.ok(html.includes('id="openSupportTicket"'));
 assert.ok(html.includes("联系晴天域礼客服 qingtian_boss"));
 assert.ok(app.includes("官方客服：平台客服入口"));
});
test("legal dialog content, accessible close controls and dismissal behaviors are wired",()=>{
 for(const title of ["用户服务协议","隐私政策","使用与安全规范","积分与邀请规则","交易与订单说明","联系客服"])assert.ok(app.includes(title)||html.includes(title));
 for(const phrase of ["QT DNS（晴天域礼）","300 积分兑换 90 天","24 小时","平台客服入口","不会重复扣款","验证码、密码、支付密码或私钥"])assert.ok(app.includes(phrase),"missing legal content "+phrase);
 assert.ok(html.includes('id="legalDialogBody"'));
 assert.ok(html.includes('id="closeLegalDialog"'));
 assert.ok(html.includes('id="confirmLegalDialog">我知道了'));
 assert.ok(app.includes('event.target===legalDialog'));
 assert.ok(app.includes('addEventListener("cancel"'));
 assert.ok(app.includes('legalDialog.showModal()'));
 assert.ok(css.includes(".legal-dialog::backdrop"));
 assert.ok(css.includes("overflow-y: auto"));
});
test("contextual reminders appear near search, claim, checkout and points actions",()=>{
 for(const phrase of ["购买前请确认域名拼写、后缀、年限与价格；以最终确认页为准。","二级域名归平台所有，用户享有约定期限内的使用权；退群或违规将按规则冻结或回收。","请通过真实用户参与，异常账号与刷量行为将取消奖励。"])assert.ok(html.includes(phrase));
 assert.ok(html.includes("提交前请再次核对域名、年限及订单金额。"));
});

test("dedicated subdomain page renders all six configured pools before asynchronous refresh",()=>{
 const branch=app.slice(app.indexOf('}else if(key==="subdomains"){'),app.indexOf('}else if(key==="purchase"){'));
 const pools=["aisou.ccwu.cc","aisou.cc.cd","aisou.us.ci","aisou.bot.cd","aisou.new.tg","lynli.kz.ci","mtproxy.de5.net","socks5.kz.ci","lynli.de5.net"];
 for(const pool of pools)assert.ok(branch.includes(pool),"missing pool "+pool);
 assert.ok(branch.indexOf('root.innerHTML=')<branch.indexOf('refreshPools();'));
 assert.ok(branch.includes('class="subpage-pool-grid"'));
 assert.ok(branch.includes('data-pool="${suffix}"'));
 assert.ok(branch.includes('localStorage.getItem("qtdns-subdomain-pools-v1")'));
 assert.ok(branch.includes('基础池加载失败，请点击“刷新列表”重试。'));
});
test("subdomain page uses selectable pool cards and live full-domain preview instead of a native pool select",()=>{
 const branch=app.slice(app.indexOf('}else if(key==="subdomains"){'),app.indexOf('}else if(key==="purchase"){'));
 assert.ok(branch.includes('claimPoolGrid'));
 assert.ok(branch.includes('aria-pressed'));
 assert.ok(branch.includes('claimDomainPreview'));
 assert.ok(branch.includes('copyClaimPreview'));
 assert.ok(branch.includes('my-project'));
 assert.ok(css.includes('.subpage-pool-grid'));
 assert.ok(css.includes('.subpage-domain-preview'));
});
test("subdomain live validation covers format, reserved and occupied states and explains disabled claim reasons",()=>{
 const branch=app.slice(app.indexOf('}else if(key==="subdomains"){'),app.indexOf('}else if(key==="purchase"){'));
 assert.ok(branch.includes('/api/v1/subdomains/check?'));
 assert.ok(branch.includes('前缀格式不正确'));
 assert.ok(branch.includes('保留词与占用状态'));
 assert.ok(branch.includes('claimDisabledReason'));
 assert.ok(branch.includes('当前暂无领取资格'));
 assert.ok(branch.includes('正在实时校验前缀'));
 assert.ok(branch.includes('claimSubmitting'));
});
test("subdomain records support search, status filtering, refresh, details and empty/error states",()=>{
 const branch=app.slice(app.indexOf('}else if(key==="subdomains"){'),app.indexOf('}else if(key==="purchase"){'));
 for(const id of ['claimRecordSearch','claimRecordFilter','refreshClaimRecords','claimRecordList'])assert.ok(branch.includes(id));
 for(const status of ['active','frozen','reclaimed'])assert.ok(branch.includes(status));
 assert.ok(branch.includes('还没有领取记录'));
 assert.ok(branch.includes('领取记录暂时无法加载'));
 assert.ok(branch.includes('查看详情'));
});
test("subdomain success actions and expandable rules are present",()=>{
 const branch=app.slice(app.indexOf('}else if(key==="subdomains"){'),app.indexOf('}else if(key==="purchase"){'));
 for(const id of ['claimSuccessDialog','claimSuccessDns','claimSuccessCopy','claimSuccessRecords'])assert.ok(branch.includes(id));
 for(const rule of ['领取规则','期限与升级','积分权益','冻结与回收','使用规范','官方客服 平台客服入口'])assert.ok(branch.includes(rule));
 assert.ok(branch.includes('<details open>'));
 assert.ok(branch.includes('300 积分可兑换 90 天'));
 assert.ok(branch.includes('24 小时内恢复群成员身份可解冻'));
});
test("subdomain claim is submitted only after live validation and refreshes server records after a returned claim",()=>{
 const branch=app.slice(app.indexOf('}else if(key==="subdomains"){'),app.indexOf('}else if(key==="purchase"){'));
 assert.ok(branch.includes('if(claimSubmitting||claimButton.disabled)return'));
 assert.ok(branch.includes('/api/v1/subdomains/token'));
 assert.ok(branch.includes('/api/v1/subdomains/claims'));
 assert.ok(branch.includes('if(!claim.domain)throw new Error'));
 assert.ok(branch.includes('Promise.all([refreshClaims(),refreshAccount()])'));
});
test("home and domain entry points open the dedicated subdomain application page",()=>{
 assert.ok(html.includes('id="openDedicatedSubdomainPage"'));
 assert.ok(app.includes('addEventListener("click", () => openService("subdomains"))'));
 assert.ok(app.includes('$("#openSubdomainDialog").addEventListener("click", () => openService("subdomains"))'));
});

test("domain purchase page includes a searchable suffix drawer with 86+ extensions and five categories",()=>{
 const branch=app.slice(app.indexOf('}else if(key==="purchase"){'),app.indexOf('}else if(key==="transfer"){'));
 const match=branch.match(/const suffixes=\[([^\]]+)\]/);
 assert.ok(match,"suffix catalog is present");
 assert.ok((match[1].match(/"/g)||[]).length/2>=86,"at least 86 suffixes are included");
 for(const suffix of [".com",".net",".org",".cn",".com.cn",".top",".xyz",".vip",".ai",".io",".中国",".公司",".网络",".中文网",".商城",".在线",".网址",".我爱你",".集团",".世界",".网站",".信息"])assert.ok(match[1].includes(suffix));
 for(const category of ["popular","region","idn","new","all"])assert.ok(branch.includes('data-suffix-category="'+category+'"'));
 assert.ok(branch.includes("purchaseSuffixSearch"));assert.ok(branch.includes("purchaseSuffixList"));assert.ok(branch.includes("purchaseSuffixDialog"));
});
test("domain purchase input normalizes full Unicode domains to Punycode and switches matching suffix automatically",()=>{
 const branch=app.slice(app.indexOf('}else if(key==="purchase"){'),app.indexOf('}else if(key==="transfer"){'));
 assert.ok(branch.includes("new URL(\"http://x\"+suffix)"));
 assert.ok(branch.includes("findSuffix(normalized)"));
 assert.ok(branch.includes("selectedSuffix=matched"));
 assert.ok(branch.includes("normalizeDomain(raw.includes(\".\")?raw:raw+selectedSuffix)"));
 assert.equal(new URL("http://晴天.中国").hostname,"xn--rss322a.xn--fiqs8s");
 assert.equal(new URL("http://晴天.公司").hostname,"xn--rss322a.xn--55qx5d");
});
test("domain purchase result distinguishes real availability from neutral service failures and never fabricates price",()=>{
 const branch=app.slice(app.indexOf('}else if(key==="purchase"){'),app.indexOf('}else if(key==="transfer"){'));
 assert.ok(branch.includes('apiRequest("/api/v1/domains/availability"'));
 assert.ok(branch.includes('apiRequest("/api/v1/orders/quote"'));
 assert.ok(branch.includes('av.available===true&&result==="available"'));
 assert.ok(branch.includes('查询服务暂不可用，请稍后重试。'));
 assert.ok(branch.includes('$p("#purchasePrice").textContent="—"'));
 assert.ok(branch.includes('purchaseAddDraft").disabled=!available||!quote'));
 assert.ok(branch.includes('purchaseRetry'));
});
test("domain purchase drafts persist through user-scoped APIs and expose remove, clear, search and status filters",()=>{
 const branch=app.slice(app.indexOf('}else if(key==="purchase"){'),app.indexOf('}else if(key==="transfer"){'));
 for(const endpoint of ["/api/v1/domain-purchase/drafts","/api/v1/domain-purchase/intents"])assert.ok(branch.includes(endpoint));
 for(const id of ["purchaseDraftSearch","purchaseDraftFilter","refreshPurchaseDrafts","clearPurchaseDrafts","purchaseDraftCount"])assert.ok(branch.includes(id));
 assert.ok(branch.includes('method:"DELETE"'));
 assert.ok(branch.includes("待购清单暂时无法加载，请点击刷新重试。"));
 assert.ok(branch.includes("把心仪域名先加入清单"));
});
test("domain purchase intent is explicit and does not call payment, registration or DNS mutation from the page",()=>{
 const branch=app.slice(app.indexOf('}else if(key==="purchase"){'),app.indexOf('}else if(key==="transfer"){'));
 assert.ok(branch.includes("提交购买意向"));
 assert.ok(branch.includes("当前页面仅提交购买意向，不会扣款或执行注册"));
 assert.ok(branch.includes("paymentStatus")===false);
 assert.ok(branch.includes("/api/v1/domain-purchase/intents"));
 assert.equal(branch.includes("/api/v1/orders\""),false);
});
test("domain purchase page provides local vector icons, recent search, help and responsive layout",()=>{
 const branch=app.slice(app.indexOf('}else if(key==="purchase"){'),app.indexOf('}else if(key==="transfer"){'));
 for(const id of ["search","suffix","years","draft","history","safe","support"])assert.ok(branch.includes('data-purchase-icon="'+id+'"'));
 assert.ok(branch.includes("<svg viewBox=\"0 0 24 24\""));
 assert.ok(branch.includes("purchaseRecentList"));assert.ok(branch.includes("purchaseHotSuffixes"));
 for(const id of ["查询与报价说明","中文域名说明","办理流程","交易与安全提示","官方客服"])assert.ok(branch.includes(id));
 assert.ok(css.includes(".purchase-suffix-dialog"));assert.ok(css.includes(".purchase-suffix-list"));assert.ok(css.includes("@media(max-width:380px)"));
});


test("domain gift is a dedicated three-mode service page with local SVG and accessible tabs",()=>{
 const branch=app.slice(app.indexOf('}else if(key==="gift"){'),app.indexOf('}else if(key==="transfer"){'));
 for(const phrase of ["站内赠送","正式域名转出","好友领取链接","giftDomainGrid","giftDomainSearch","giftDomainTypeFilter","giftDomainStatusFilter","giftRecordSearch","giftRecordFilter","giftRefreshRecords","giftConfirmDialog","平台客服入口"])assert.ok(branch.includes(phrase),"missing "+phrase);
 assert.ok(branch.includes('<svg viewBox="0 0 32 32"'));
 for(const endpoint of ["/api/v1/domain-gifts/assets","/api/v1/domain-gifts/recipient?id=","/api/v1/domain-gifts","/api/v1/domain-transfers/auth-code","/api/v1/domain-gifts/links","/api/v1/domain-gifts/claim","/api/v1/domain-gifts/links/revoke"])assert.ok(branch.includes(endpoint));
 assert.ok(branch.includes('role=\"tablist\"'));
 assert.ok(branch.includes("加载失败，点击重试"));assert.ok(app.includes("new URLSearchParams(window.location.search).has(\"gift\")"));
 assert.ok(branch.includes("当前服务暂不可用，请稍后重试"));
});
test("domain gift page enforces selected domain, recipient lookup, self-gift guard, confirmation and one-time link flow",()=>{
 const branch=app.slice(app.indexOf('}else if(key==="gift"){'),app.indexOf('}else if(key==="transfer"){'));
 for(const phrase of ["currentRecipient","currentRecipient.id===String(safeUser?.id||\"\")","预览并提交赠送申请","确认站内赠送","确认接收域名","生成一次性领取链接","确认绑定并领取","复制转移码","撤销链接"])assert.ok(branch.includes(phrase),"missing "+phrase);
 assert.ok(branch.includes("data-gift-mode"));assert.ok(branch.includes("data-note"));
 assert.ok(css.includes(".gift-domain-grid"));assert.ok(css.includes(".gift-tabs"));assert.ok(css.includes("@media(max-width:420px)"));
});
test("domain gift page keeps all user-facing labels white-label and excludes provider or internal terms",()=>{
 const branch=app.slice(app.indexOf('}else if(key==="gift"){'),app.indexOf('}else if(key==="transfer"){'));
 for(const word of ["Spaceship","上游","模拟环境","内部账本","白名单豁免","401"])assert.equal(branch.includes(word),false,"contains "+word);
 for(const phrase of ["QT DNS","晴天域礼","官方客服：<b>平台客服入口</b>","二级域名归平台所有，不支持转出到其他服务平台"])assert.ok(branch.includes(phrase)||html.includes(phrase));
});

test("domain transfer page is a dedicated validated workflow with secure records and neutral service messaging",()=>{
 for(const marker of ["transfer-steps","transferDomain","transferAuthCode","transferEligibility","transferConfirmDialog","transferSuccessDialog","transferSuccessCopy","transferRecordSearch","transferRecordFilter","transfer-rules","平台客服入口"])assert.ok(app.includes(marker),"missing transfer workflow marker "+marker);
 for(const endpoint of ["/api/v1/domain-transfers/in","/cancel","/retry"])assert.ok(app.includes(endpoint));
 assert.ok(app.includes("new URL(\"http://\"+raw)"));
 assert.ok(app.includes("xn--[a-z0-9-]{2,}"));
 assert.ok(app.includes("xn--")===false || app.includes("toLowerCase"));
 assert.ok(app.includes("暂时无法查询转入条件，可提交申请后由系统复核。"));
 assert.ok(app.includes("/api/v1/domain-transfers/in/quote"));
 assert.ok(app.includes("新的转移码（选填）"));
 assert.ok(app.includes("转入默认按 1 年周期办理，具体到期时间以提交结果和系统显示为准。"));
 assert.ok(app.includes("transferCodeToggle"));
 assert.ok(css.includes(".transfer-page")&&css.includes(".transfer-dialog")&&css.includes("env(safe-area-inset-bottom)"));
 assert.equal(app.includes('payload:{authCode:form.elements.authCode.value'),false);
});

test("domain transfer interactions use enabled native controls and accessible 44px disclosure targets",()=>{
 const branch=app.slice(app.indexOf('}else if(key==="transfer"){'),app.indexOf('}else if(key==="gift-legacy-disabled"){'));
 assert.match(branch,/<select id="transferYears" aria-label="选择转入年限">/);
 assert.doesNotMatch(branch,/<select id="transferYears" disabled/);
 assert.match(branch,/<details class="transfer-condition-details">/);
 assert.match(branch,/<details class="transfer-rule-item">/);
 assert.match(branch,/<button id="transferSubmitReason"[^>]*type="button"/);
 assert.match(branch,/detail\.addEventListener\("toggle"/);
 assert.match(branch,/page\.querySelectorAll\("\.transfer-page details"\)/);
 assert.match(branch,/summary\.addEventListener\("click"/);
 assert.match(branch,/toast\(message\)/);
 assert.match(branch,/transferSubmitReason.*addEventListener\("click"/);
 assert.match(branch,/transferCodeToggle.*addEventListener\("click"/);
 assert.match(branch,/data-clear.*addEventListener\("click"/);
 assert.match(branch,/transferCancelYes.*addEventListener\("click"/);
 assert.match(branch,/transferRetryYes.*addEventListener\("click"/);
 assert.match(branch,/transferSuccessCopy.*addEventListener\("click"/);
 assert.match(css,/\.transfer-rules summary[^}]*min-height:48px/);
 assert.match(css,/\.transfer-input-wrap button\{min-height:40px;min-width:44px/);
 assert.match(css,/\.transfer-record-actions>button[^}]*min-height:44px/);
 assert.match(css,/env\(safe-area-inset-bottom\)/);
});
test("customer-facing UI source contains none of the prohibited provider or implementation wording",()=>{
 const forbidden=["官方接口","官方转入请求","注册商","注册局","上游","Spaceship","Namecheap","模拟环境","内部账本","白名单豁免","401"];
 const source=html+"\n"+app+"\n"+css+"\n"+ssl+"\n"+sslCss;
 for(const word of forbidden)assert.equal(source.includes(word),false,"customer UI contains "+word);
});

test("domain gift asset cards render Unicode IDN, complete status and disabled restrictions",()=>{
 assert.ok(app.includes("domainToUnicode" )||app.includes("displayDomain"));
 for(const phrase of ["gift-domain-name","gift-domain-status","gift-domain-giftable","daysRemaining","displayDomain","不可赠送","已到期"])assert.ok(app.includes(phrase),"missing domain card field "+phrase);
 assert.ok(app.includes("giftDomainSearch")&&app.includes("giftDomainTypeFilter")&&app.includes("giftDomainStatusFilter")&&app.includes("giftRefreshDomains"));
 assert.ok(app.includes("加载失败，点击重试"));assert.ok(css.includes(".gift-domain-name")&&css.includes("overflow-wrap:anywhere"));
});
test("domain email page is a clean four-step onboarding and management experience",()=>{
 const branch=app.slice(app.indexOf('}else if(key==="mail"){'),app.indexOf('}else if(key==="points"){'));
 for(const token of ['data-mode="mailbox"','data-mode="forward"','data-mode="external"','data-panel="mailbox"','data-panel="forward"','data-panel="external"','/api/v1/email/status','/api/v1/email/records','/api/v1/email/dns/records?domain=','/api/v1/email/dns?domain=','/api/v1/email/webmail/sso','data-mail-accept','data-mail-prefix','data-mail-target','data-mail-refresh','data-mail-search','data-mail-status','data-mail-kind','mail-confirm-dialog','oneTimePassword','validPrefix','validEmail','平台客服入口'])assert.ok(branch.includes(token),'missing '+token);
 assert.ok(branch.includes('01 选择域名')&&branch.includes('04 完成使用'));
 assert.ok(branch.includes('确认开通域名邮箱')&&branch.includes('确认创建转发规则'));
 assert.ok(branch.includes('MX')&&branch.includes('SPF')&&branch.includes('DKIM')&&branch.includes('DMARC'));
 assert.ok(branch.includes('provider.mailboxEnabled')&&branch.includes('provider.aliasEnabled'));
 assert.equal(branch.includes('data-mail-back'),false);
 assert.equal(branch.includes('mail-back'),false);
 assert.equal(branch.includes('域名邮箱 / 邮件转发'),false);
 assert.equal(branch.includes('轻量模式'),false);
 assert.equal(branch.includes('待配置'),true);assert.ok(branch.includes('data-mail-quota-count')&&branch.includes('data-mail-quota-pricing'));assert.ok(branch.includes('shuji.cc.cd')&&branch.includes('xiaochu.de5.net')&&branch.includes('mtproxy.de5.net'));
 assert.ok(app.includes('/api/v1/domain-gifts/assets')&&app.includes('/api/v1/mail-routes'));
});
test("domain email page has one shared title and no duplicate in-card navigation",()=>{
 assert.ok(app.includes('mail:{title:"域名邮箱"'));
 assert.equal((html.match(/域名邮箱 \/ 邮件转发/g)||[]).length,0);
 const branch=app.slice(app.indexOf('}else if(key==="mail"){'),app.indexOf('}else if(key==="points"){'));
 assert.equal((branch.match(/返回首页/g)||[]).length,0);
 assert.equal((branch.match(/<h2>域名邮箱/g)||[]).length,0);
});
test("domain email UI has customer-safe labels and does not reveal provider or engineering names",()=>{
 const branch=app.slice(app.indexOf('}else if(key==="mail"){'),app.indexOf('}else if(key==="points"){'));
 assert.equal(branch.includes('prompt('),false);
 for(const word of ['Cloudflare','DNSHE','Spaceship','Resend','CloudMail','cf-mail','Mox','Mailcow','Worker','上游','注册商','注册局','接口','401','轻量模式','权限待核验','邮件服务待配置'])assert.equal(branch.includes(word),false,'mail UI exposes '+word);
 for(const word of ['待配置，登录后开通，暂未启用','处理中','已开通','待验证'])assert.equal(branch.includes(word),true);
});
test("mailbox onboarding gates real creation and reveals only returned one-time credentials",()=>{
 const branch=app.slice(app.indexOf('}else if(key==="mail"){'),app.indexOf('}else if(key==="points"){'));
 assert.ok(branch.includes('provider.mailboxEnabled'));
 assert.ok(branch.includes('data-mail-accept'));
 assert.ok(branch.includes('create.disabled=!ok'));
 assert.ok(branch.includes('该邮箱地址已存在')&&branch.includes('该转发地址已存在'));
 assert.ok(branch.includes('confirmAction("确认开通域名邮箱"'));
 assert.ok(branch.includes('r.oneTimePassword'));
 assert.ok(branch.includes('location.href=r.url'));
 assert.ok(branch.includes('/api/v1/email/webmail/sso?mailbox=')&&branch.includes('location.href=entry.url')&&branch.includes('window.setTimeout'));
 assert.ok(branch.includes("mail-empty-icon"));assert.ok(css.includes(".mail-empty-icon"));
 assert.ok(branch.includes('/api/v1/email/webmail/sso?mailbox=')&&branch.includes('location.href=entry.url')&&branch.includes('window.setTimeout'));
 assert.ok(branch.includes('x.status!=="active"'));
});
test("mail forwarding supports target validation and rule management",()=>{
 const branch=app.slice(app.indexOf('}else if(key==="mail"){'),app.indexOf('}else if(key==="points"){'));
 assert.ok(branch.includes('/api/v1/mail-routes'));
 assert.ok(branch.includes('provider.aliasEnabled'));
 assert.ok(branch.includes('validEmail(t)'));
 assert.ok(branch.includes('修改转发'));
 assert.ok(branch.includes('删除邮箱记录'));
 assert.ok(branch.includes('target.value.trim()'));
});
test("mail DNS view renders four real checks and refreshes without claiming success",()=>{
 const branch=app.slice(app.indexOf('}else if(key==="mail"){'),app.indexOf('}else if(key==="points"){'));
 for(const k of ['["mx","MX"]','["spf","SPF"]','["dkim","DKIM"]','["dmarc","DMARC"]'])assert.ok(branch.includes(k));
 assert.ok(branch.includes('/api/v1/email/dns?domain='));
 assert.ok(branch.includes('dnsResult?.verified'));
 assert.ok(branch.includes('data-dns-refresh'));
});
test("VPS and VPN entry points and customer-facing legacy queue are removed",()=>{
 const source=html+"\n"+app;
 assert.equal(source.includes('data-service="vps"'),false);assert.equal(source.includes('data-service="vpn"'),false);
 assert.equal(source.includes("VPS / 托管"),false);assert.equal(source.includes("VPN / 代理"),false);
 assert.equal(app.includes("托管、网络等尚未实时开通"),false);
 assert.equal(html.includes('id="meToolsPanel"'),false);
});


test("full customer-facing assets pass the strict QT DNS white-label wording scan",()=>{
 const source=html+"\n"+app+"\n"+css+"\n"+ssl+"\n"+sslCss;
 const forbidden=["Cloudflare","DNSHE","Spaceship","Resend","CloudMail","cf-mail","Mox","Mailcow","Worker","上游","注册商","注册局","接口","401"];
 for(const word of forbidden)assert.equal(source.includes(word),false,"public asset contains "+word);
});
test("orders page has one unified filter toolbar, a vector empty state and real detail/cancel interactions",()=>{
 const section=html.slice(html.indexOf('id="page-orders"'),html.indexOf('</section>',html.indexOf('id="page-orders"')));
 assert.equal((section.match(/id="orderSearchInput"/g)||[]).length,1);
 assert.equal((section.match(/id="orderStatusFilter"/g)||[]).length,1);
 assert.equal((section.match(/id="orderTypeFilter"/g)||[]).length,1);
 assert.equal(section.includes("订单检索"),false);
 assert.equal(section.includes('<div class="empty-icon">单</div>'),false);
 assert.ok(section.includes('<svg viewBox="0 0 72 72"'));
 assert.ok(section.includes('id="orderConfirmDialog"'));
 assert.ok(app.includes('orderConfirmYes'));
 assert.ok(app.includes('orderPageSize=10'));
 assert.ok(app.includes('normalizedOrderStatus'));
 assert.ok(app.includes('查看详情'));
 assert.ok(app.includes('navigator.clipboard.writeText(String(order.id'));
});
test("four automation cards have independent routes, status refresh, search and real records",()=>{
 for(const id of ["ssl","sites","sending","monitoring"]){
  assert.ok(html.includes('id="page-'+id+'"'));
  assert.ok(html.includes('id="'+id+'Content"'));
  assert.ok(app.includes(id+':{title:'));
  assert.ok(app.includes('apiRequest("/api/v1/automation/"+key)'));
 }
 for(const path of ["ssl","sites","sending","monitoring"])assert.ok(html.includes('data-service="'+path+'"'));
 assert.ok(app.includes('function loadAutomationService'));
 assert.ok(app.includes('data.items'));
 assert.ok(app.includes('actionAvailable!==true'));
});

test("orders page has no dynamically injected legacy order search panel",()=>{
 assert.equal(app.includes("orderToolsPanel"),false);assert.equal(app.includes("订单检索"),false);
 assert.equal((html.match(/id="orderSearchInput"/g)||[]).length,1);
 assert.equal((html.match(/id="orderTypeFilter"/g)||[]).length,1);
 assert.equal((html.match(/id="orderStatusFilter"/g)||[]).length,1);
 assert.equal((html.match(/id="refreshOrders"/g)||[]).length,1);
});

test("points marketplace uses a dynamic server catalogue, categories, real redemption and account records",()=>{
 for(const endpoint of ["/api/v1/points/catalog","/api/v1/points/redeem","/api/v1/points/ledger","/api/v1/points/redemptions","/api/v1/points/checkins"])assert.ok(app.includes(endpoint));
 for(const label of ["域名时长","邮箱与配额","进入官方交流群签到","非指定群","官方客服","平台客服入口","积分不足","容量扩展"] )assert.ok(app.includes(label));
 for(const cssClass of ["points-product-grid","points-category-bar","points-record-list","points-rules","points-result-dialog"])assert.ok(css.includes("."+cssClass));
 assert.ok(app.includes("data-category"));assert.ok(app.includes("recordPage*10"));assert.ok(app.includes("renderProducts"));assert.ok(app.includes("renderRecords"));
});

test("points records have type and status filters, success result actions and 44px disclosure target",()=>{
 assert.ok(app.includes('aria-label":"记录类型筛选"'));assert.ok(app.includes('aria-label":"记录状态筛选"'));
 for(const label of ["查看记录","去我的域名","查看配额"])assert.ok(app.includes(label));
 assert.ok(css.includes(".points-rules summary{display:flex;min-height:48px"));
});

test("group check-in card keeps only the daily points hint and removes repeated fallback copy",()=>{
 assert.ok(html.includes('id="officialCheckinLink"'));
 assert.ok(html.includes('type="button" id="officialCheckinLink"'));
 assert.ok(html.includes('每日限一次 · +10 积分'));
 const card=html.slice(html.indexOf('id="benefitsPanel"'),html.indexOf('</section>',html.indexOf('id="benefitsPanel"')));
 const opener=app.match(/async function openOfficialGroup\(event\)\{[^\n]+\}/)?.[0]||"";
 for(const phrase of ["私聊、非指定群无效","以群内机器人记录为准"])assert.equal(card.includes(phrase),false,"redundant check-in card copy remains: "+phrase);
 for(const phrase of ["当前客户端未提供群导航能力","发送“官方群入口”获取平台内邀请","qingtian_"+"boss"])assert.equal(opener.includes(phrase),false,"redundant navigation fallback remains: "+phrase);
 // The customer-service handle is intentionally present in the My help section, not the check-in card. assert.ok(app.includes("官方客服：qingtian_"+"boss"));
 assert.ok(config.includes('QTDNS_OFFICIAL_GROUP_URL'));
 assert.ok(server.includes('/api/v1/public/config'));
 assert.equal(html.includes('copyCheckinCommand'),false);
 assert.equal(app.includes('copyCheckinCommand'),false);
 assert.equal(app.includes('writeText("/checkin")'),false);
 assert.ok(app.includes('openSafeWLink(url)'));
 assert.ok(app.includes('sfw\\.bar'));
 assert.equal(app.includes('t\\.me'),false);
 assert.equal(app.includes('openLink('),false);
});

test("SafeW check-in click opens the configured invite with the in-app SDK method",async()=>{
 const source=app.match(/async function openOfficialGroup\(event\)\{[^\n]+\}/);assert.ok(source);let opened="",requested="",external=0,prevented=false;
 const fn=new Function("safeW","apiRequest","notifySdkError","toast","navigator",`return (${source[0]})`)({openSafeWLink:url=>{opened=url;},openLink:()=>external++},async path=>{requested=path;return {officialGroupUrl:"https://sfw.bar/+5IHjvYaVHvlLUo58T5_gwQ"};},()=>{},()=>{},{});
 await fn({preventDefault(){prevented=true;}});assert.equal(prevented,true);assert.equal(requested,"/api/v1/public/config");assert.equal(opened,"https://sfw.bar/+5IHjvYaVHvlLUo58T5_gwQ");assert.equal(external,0);
});

test("SafeW check-in falls back to copying the configured group invite without bot guidance",async()=>{
 const source=app.match(/async function openOfficialGroup\(event\)\{[^\n]+\}/);assert.ok(source);let message="",copied="",requests=0;
 const nav={clipboard:{writeText:async value=>{copied=value;}}};
 const fn=new Function("safeW","apiRequest","notifySdkError","toast","navigator",`return (${source[0]})`)(null,async()=>{requests++;return {officialGroupUrl:"https://sfw.bar/+5IHjvYaVHvlLUo58T5_gwQ"};},()=>{},x=>{message=x;},nav);
 await fn({preventDefault(){}});assert.equal(requests,1);assert.equal(copied,"https://sfw.bar/+5IHjvYaVHvlLUo58T5_gwQ");assert.equal(message,"群链接已复制");assert.equal(message.includes("平台客服入口"),false);
});

test("SafeW SDK navigation failure copies the invite as a minimal fallback",async()=>{
 const source=app.match(/async function openOfficialGroup\(event\)\{[^\n]+\}/);assert.ok(source);let message="",copied="";
 const nav={clipboard:{writeText:async value=>{copied=value;}}};
 const fn=new Function("safeW","apiRequest","notifySdkError","toast","navigator",`return (${source[0]})`)({openSafeWLink(){throw new Error("native navigation unavailable");}},async()=>({officialGroupUrl:"https://sfw.bar/+5IHjvYaVHvlLUo58T5_gwQ"}),()=>{},x=>{message=x;},nav);
 await fn({preventDefault(){}});assert.equal(copied,"https://sfw.bar/+5IHjvYaVHvlLUo58T5_gwQ");assert.equal(message,"群链接已复制");
});

test("SSL console exposes working staging, production-gated issuance, diagnosis and searchable records",()=>{
 for(const marker of ['ssl-metric-grid','sslIssuedCount','sslPendingCount','sslExpiringCount','sslRenewCount','sslApplyOpen','sslStagingRun','sslProductionRun','sslDomainSelect','sslStatusFilter','sslDetailDialog','sslDiagnose','sslRules'])assert.ok(ssl.includes(marker),"missing "+marker);
 assert.ok(ssl.includes('/api/v1/automation/ssl'));
 assert.ok(ssl.includes('/api/v1/ssl/staging-test'));
 assert.ok(ssl.includes('/api/v1/ssl/certificates'));
 assert.ok(ssl.includes('/api/v1/ssl/diagnose'));
 assert.ok(ssl.includes('/api/v1/domains'));
 assert.ok(ssl.includes('证书摘要'));
 assert.ok(sslCss.includes('.ssl-metric-grid'));
 assert.ok(sslCss.includes('.ssl-rules summary'));
 assert.ok(sslCss.includes('min-height:44px'));
});

test("static site page has live upload, repository import, quota, version and delete interactions",()=>{
 for(const marker of ["/api/v1/sites","/api/v1/sites/import","archiveBase64","创建并部署","代码仓库地址","重新部署","回滚到此版本","删除","cloud-quota-track"])assert.ok(cloud.includes(marker),"missing "+marker);
 assert.match(fs.readFileSync("server/static-sites.js","utf8"),/MAX_SITE_BYTES=20\*1024\*1024/);
 assert.ok(cloud.includes("创建并部署"));
});
test("monitoring page creates rules, runs real probes and reads reports and alert delivery",()=>{
 for(const marker of ["/api/v1/monitoring","立即检测","查看报告","/report","/check","告警记录","HTTP","SSL","DNS","deliveryStatus","DNS / NS 变更对比","cloud-dns-diff-item"])assert.ok(cloud.includes(marker),"missing "+marker);
});
test("QT AI page renders real token usage, fee, animated progress and server-only proxy calls",()=>{
 for(const marker of ["QT AI","晴天智能","0.5","/api/v1/ai/usage","/api/v1/ai/chat","totalTokens","cloud-ai-progress","costUsd"])assert.ok((cloud+html).includes(marker),"missing "+marker);
 assert.equal(cloud.includes("ZHIPU_API_KEY"),false);
 for(const marker of ["模型用量摘要","可用 USD","可用额度","刷新用量","cloud-ai-quota-track","cloud-ai-record-row","cloud-ai-model-card"])assert.ok(cloud.includes(marker),"missing "+marker);
});
const siteDashboard=fs.readFileSync("static-sites-dashboard.js","utf8");
const siteDashboardCss=fs.readFileSync("cloud-console.css","utf8");
test("Vercel-style static-sites dashboard is isolated to its own renderer and resource versions",()=>{
 assert.ok(html.includes('cloud-console.css?v=12'));
 assert.ok(html.includes('static-sites-dashboard.js?v=6'));
 assert.ok(html.indexOf('static-sites-dashboard.js?v=6')>html.indexOf('cloud-console.js?v=12'));
 assert.ok(html.indexOf('static-sites-dashboard.js?v=6')<html.indexOf('app.js?v=109'));
 assert.ok(siteDashboard.includes('window.QTDNSRenderAutomation=(key,root)=>key==="sites"?renderSites(root):previous?.(key,root)'));
 for(const label of ["静态站点","AI 生成","上传部署","主访问链接","版本记录","当前生效","回滚","site-flow-hint"])assert.ok(siteDashboard.includes(label));
 const renderer=siteDashboard.slice(siteDashboard.indexOf("async function renderSites(root){"),siteDashboard.indexOf("function previewWorkspace(root,site,html){"));
 assert.ok(renderer.includes("/api/v1/sites"));assert.ok(renderer.includes("/rollback"));assert.ok(renderer.includes("visitStats"));
 assert.equal(renderer.includes("<details"),false);assert.equal(renderer.includes("site-quick-tools"),false);assert.equal(renderer.includes("site-other-projects"),false);
 assert.ok(siteDashboardCss.includes(".site-flow-card"));
 assert.ok(siteDashboardCss.includes(".site-version-row"));
});
test("static-site upload validates HTML and ZIP, reports actual XHR progress and uses the server upload API",()=>{
 assert.ok(siteDashboard.includes('file.accept=".html,.htm,.zip"'));
 assert.ok(siteDashboard.includes('xhr.upload.onprogress'));
 assert.ok(siteDashboard.includes('"/api/v1/sites/upload"'));
 assert.ok(siteDashboard.includes("maxSingleFileBytes"));
 assert.ok(siteDashboard.includes("archiveBase64"));
});
test("AI site generation has server capability gating, durable idempotency and sandboxed source preview",()=>{
 assert.ok(siteDashboard.includes('"/api/v1/sites/capabilities"'));
 assert.ok(siteDashboard.includes('"/api/v1/sites/ai/generate"'));
 assert.ok(siteDashboard.includes('"/api/v1/sites/ai/deploy"'));
 assert.ok(siteDashboard.includes('Idempotency-Key'));
 assert.ok(siteDashboard.includes("AI 生成暂未开启"));
 assert.ok(siteDashboard.includes('["html","HTML"],["css","CSS"],["js","JavaScript"]'));
 assert.ok(siteDashboard.includes('frame.setAttribute("sandbox","allow-scripts")'));
 assert.ok(siteDashboard.includes("connect-src"));assert.ok(siteDashboard.includes("form-action"));assert.ok(siteDashboard.includes("frame-src"));assert.ok(siteDashboard.includes("data:text/html;charset=utf-8,"));assert.ok(siteDashboard.includes('sandbox="allow-scripts"'));
 assert.equal(siteDashboard.includes("allow-same-origin"),false);
 assert.equal(siteDashboard.includes("ZHIPU_API_KEY"),false);
 assert.ok(siteDashboard.includes("独立预览打开"));
 assert.ok(siteDashboard.includes("site-access-url"));
 assert.ok(siteDashboard.includes("解压总计 ≤50MB"));
 assert.ok(siteDashboard.includes("最多 1000 个文件"));
 assert.ok(siteDashboard.includes("visitStats"));
 assert.ok(siteDashboard.includes("新窗口独立打开"));
 assert.ok(siteDashboard.includes("全屏视口"));
 assert.ok(siteDashboard.includes("个人主页 / 作品集"));
 assert.ok(siteDashboard.includes("推广落地页 / 产品宣传页"));
 assert.ok(siteDashboard.includes("项目链接（可选）"));
 assert.ok(siteDashboard.includes("QT DNS 官方页脚"));
 assert.equal(siteDashboard.includes("DO_SPACES_SECRET"),false);
 assert.equal(cloud.includes("allow-forms"),false);
 assert.equal(cloud.includes("allow-same-origin"),false);
});


test("mail entry points open the independent white-label mailbox portal",()=>{
 const app=fs.readFileSync("app.js","utf8"),html=fs.readFileSync("index.html","utf8"),worker=fs.readFileSync("workers/mail/src/index.js","utf8");
 assert.ok(app.includes('if(key==="mail"){window.location.assign("/mail/");return;}'));
  assert.ok(app.includes('if(key==="sending"){window.location.assign("/mail/#sending");return;}'));
 assert.ok(html.includes('data-service="mail"')&&html.includes('data-service="sending"'));
 assert.ok(html.includes("登录邮箱、管理多邮箱、别名转发与发信认证"));
 assert.ok(worker.includes("晴天域礼邮箱"));
 assert.ok(worker.includes('id="heroLineDark">让沟通'));
 assert.ok(worker.includes('id="heroLineBlue">简单一点'));
 for(const phrase of ["一个账户","管理多个邮箱","让沟通","简单一点","邮件有序","查找更方便"])assert.ok(worker.includes(phrase),phrase);
 assert.ok(worker.includes("const slides=[['让沟通','简单一点'],['邮件有序','查找更方便'],['一个账户','管理多个邮箱']]"));
 assert.ok(worker.includes("hero-line-dark")&&worker.includes("hero-line-blue"));
 assert.ok(worker.includes(".hero-line-dark{color:#101b30")&&worker.includes("background:linear-gradient(100deg,#1477ec 0%,#00a8b5 46%,#7452e8 100%)"));
 assert.ok(worker.includes("setInterval(()=>showSlide(activeSlide+1),3800)"));
 assert.ok(worker.includes("data-slide")&&worker.includes("aria-current"));
 assert.ok(worker.includes("touchstart")&&worker.includes("touchend")&&worker.includes("visibilitychange"));
 assert.ok(worker.includes("prefers-reduced-motion:reduce"));
 assert.ok(worker.includes("width=\"56\" height=\"56\" viewBox=\"0 0 56 56\""));
 assert.ok(worker.includes("id=\"qtMailBase\""));
 assert.ok(worker.includes("使用晴天域礼账户登录"));
 assert.ok(worker.includes("正在跳转授权")&&worker.includes("is-loading")&&worker.includes("initHeader"));
 const loginButton=worker.match(/<button class="primary" id="sso"[^>]*>(.*?)<\/button>/)?.[1]||"";assert.equal(loginButton,"使用晴天域礼账户登录");assert.doesNotMatch(loginButton,/SafeW|DNSHE|V\.CD|mail\.v\.cd|上游/);
 assert.ok(worker.includes("min-height:44px")&&worker.includes("env(safe-area-inset-bottom)"));
 assert.ok(worker.includes("去领取域名 / 注册")&&worker.includes('href="/"'));
});

test("personal center supports verified notification email and transparent delivery records",()=>{
 assert.ok(html.includes('id="emailBindingPanel"'));
 for(const id of ["emailBindingStatus","emailBindingHint","emailDeliveryList","openEmailBindingDialog","emailBindingDialog","emailBindingAddress","emailBindingCode","sendEmailBindingCode","verifyEmailBindingCode"])assert.ok(html.includes('id="'+id+'"'));
 for(const endpoint of ["/api/v1/account/email","/api/v1/account/email/bind-code","/api/v1/account/email/verify"])assert.ok(app.includes('apiRequest("'+endpoint+'"'));
 assert.ok(app.includes("/api/v1/account/email/deliveries/"));
 assert.ok(app.includes("已提交发送队列（未确认最终送达）"));
 assert.ok(app.includes('reasons[record.reason]||"暂未成功提交"'));
 assert.ok(app.includes('if(openButton)openButton.disabled=true'));
 assert.ok(app.includes('button.disabled=true;button.textContent="发送中…"'));
 assert.ok(app.includes('button.disabled=true;button.textContent="验证中…"'));
 assert.ok(css.includes(".email-binding-dialog"));
});
test("server console clearly marks live metrics and online terminal as unavailable until real capability exists",()=>{
 assert.ok(app.includes("CPU、内存、磁盘与网络指标尚无可核实的实例级数据来源"));
 assert.ok(app.includes("在线终端"));
 assert.ok(app.includes("实例专属安全连接通道"));
 assert.ok(app.includes("短时授权、会话隔离、超时断连与操作审计"));
});
test("personal center shows live account asset totals and working service shortcuts",()=>{
 assert.ok(html.includes('id="myAssetsPanel"'));
 for(const id of ["myDomainsSummary","myServersSummary","myOrdersSummary","refreshMyAssets"])assert.ok(html.includes('id="'+id+'"'));
 for(const key of ["servers","storage","monitoring","notifications","security"])assert.ok(html.includes('data-service="'+key+'"'));
 assert.ok(app.includes("async function loadMyAssets"));
 for(const endpoint of ["/api/v1/domains","/api/v1/servers","/api/v1/orders"])assert.ok(app.includes('apiRequest("'+endpoint+'")'));
 assert.ok(app.includes('if(key==="notifications")'));
 assert.ok(app.includes('if(key==="security")'));
});
test("object storage catalog shows verified products without inventing prices or quotas",()=>{
 assert.ok(html.includes('storage-console.css?v=2'));
 assert.ok(app.includes('id="storageProductList"'));
 assert.ok(app.includes("暂无已核实的可售商品"));
 assert.ok(app.includes("价格待核实"));
 assert.ok(app.includes("catalog.reason==="));
 assert.ok(app.includes("Number(x.quotaBytes||0)"));
 assert.ok(storageCss.includes(".storage-product-card"));
 assert.ok(storageCss.includes("background:#fff"));
});
test("self-hosted mail console exposes quota, DNS, online send, API and transparent plan UI",async()=>{
 const app=fs.readFileSync("app.js","utf8"),html=fs.readFileSync("index.html","utf8"),css=fs.readFileSync("styles.css","utf8");
 for(const text of ["/api/v1/mail/status","/api/v1/mail/send","/api/v1/mail/test","/api/v1/mail/api-keys","今日已发","DNS 认证","在线发信","套餐与配额","最近发送记录","免费体验版","创建 API Key","API 文档","priceUsd","statusPending","AbortController","void refreshStatus(false)","免费体验版不开放 API Key","data-doc-select","data-doc-copy","Idempotency-Key","发信域名管理","/api/v1/mail/domains","/api/v1/mail/domains/verify","所有权 TXT","requiredRecords","确认发送测试邮件","mail-send-confirm-check"])assert.ok(app.includes(text),text);
 for(const text of ["mail-send-overview","mail-send-dns-row","mail-send-plan-card","mail-send-record","mail-send-domain-form","mail-send-confirm-check"])assert.ok(css.includes(text),text);
 assert.ok(html.includes("styles.css?v=87"));assert.ok(html.includes("app.js?v=109"));assert.ok(app.includes("2026.12.21-home-promotions-account-developer1"));
});

test("login portal provides a dedicated password recovery page and one-click account entry without image captcha",()=>{
 assert.ok(html.includes('id="rememberBrowserPassword"'));
 assert.ok(html.includes('id="openPasswordRecovery"'));
 assert.ok(html.includes('id="browserRecoveryPanel"'));
  assert.ok(html.includes('id="backToBrowserLogin"'));
  assert.ok(html.includes("auth-ui-tweaks.css"));
 for(const id of ["recoveryEmail","recoveryCode","recoveryPassword","recoveryPasswordConfirm","sendRecoveryCode","submitPasswordRecovery"])assert.ok(html.includes('id="'+id+'"'));
 assert.equal(html.includes('id="browserLoginCaptchaImage"'),false);
 assert.equal(html.includes('id="browserLoginChallengeAnswer"'),false);
 assert.match(html, /id="browserRegisterPassword"[^>]*minlength="8" maxlength="128" placeholder="设置密码（8–128位）"/);
 assert.ok(app.includes("password.length < 8 || password.length > 128"));
  assert.ok(app.includes("showPasswordRecoveryPage"));
  assert.ok(app.includes("showPasswordLoginPage"));
 assert.ok(app.includes("密码长度（8–128 位）"));
 assert.ok(html.includes('id="browserCodeHostLogin"'));
 assert.ok(html.indexOf('id="browserCodeHostLogin"')>html.indexOf('id="browserPasswordSubmit"'));
 assert.ok(html.includes('aria-label="使用 GitHub 授权登录"'));
 assert.ok(html.includes('<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">'));
 assert.ok(app.includes('event.stopPropagation();showPasswordRecoveryPage();'));
 assert.equal(html.includes("服务端防刷待接入"),false);
 assert.equal(html.includes("请计算 2 + 3"),false);
 assert.ok(html.includes('data-auth-tab="register">还没有账号？立即注册</button>'));
 assert.ok(app.includes('localStorage.setItem("qtdns-remember-password", String(rememberBrowserPassword.checked))'));
 assert.equal(app.includes('apiRequest("/api/v1/auth/challenge")'),false);
 assert.ok(app.includes('apiRequest("/api/v1/auth/password/reset/code"'));
 assert.ok(app.includes('apiRequest("/api/v1/auth/password/reset"'));
 assert.match(html, /id="recoveryPassword"[^>]*minlength="8" maxlength="128"/);
 assert.match(html, /id="recoveryPasswordConfirm"[^>]*minlength="8" maxlength="128"/);
 assert.ok(app.includes("length<8") && app.includes("length>128"));
 assert.ok(html.includes('href="/api/v1/auth/code-host"'));
 assert.equal(app.includes('localStorage.setItem("password"'),false);
 assert.equal(app.includes('localStorage.setItem("qtdns-password"'),false);
});

test("login portal legal links open white-label privacy, terms and safety disclosures in a scrollable dialog",()=>{
 for(const key of ["privacy","terms","safety"])assert.ok(html.includes('data-legal="'+key+'"'));
 assert.ok(app.includes('safety:{title:"安全提示与免责声明"'));
 assert.ok(html.includes('data-legal="safety"'));
 assert.ok(css.includes(".legal-dialog-heading .dialog-close { width:48px; height:48px; min-width:48px; min-height:48px;"));
 assert.ok(css.includes("env(safe-area-inset-bottom, 0px)"));
 assert.ok(css.includes("overscroll-behavior: contain"));
});

test("external browser login portal omits the manual authorization card and divider",()=>{
 assert.equal(html.includes('id="browserAuthProvider"'),false);
 assert.equal(html.includes('id="browserAuthProviderHint"'),false);
 assert.equal(html.includes("使用晴天域礼账户授权登录"),false);
 assert.equal(html.includes("当前未检测到可用授权入口，请使用邮箱和密码登录。"),false);
 assert.equal(html.includes("或使用邮箱账号"),false);
 assert.equal(html.includes("browser-auth-terms"),false);
 assert.ok(html.includes('id="browserAuthStatus"'));
 assert.equal(css.includes("browser-auth-terms"),false);
 assert.ok(html.indexOf('class="browser-auth-tabs"')>html.indexOf('id="browserAuthTitle"'));
 assert.ok(html.indexOf('id="browserPasswordForm"')>html.indexOf('class="browser-auth-tabs"'));
 assert.equal(app.includes("browserAuthProvider"),false);
 assert.ok(app.includes("safeW?.initData && session.miniApp"));
 assert.ok(app.includes("const miniAppSession = Boolean(safeW?.initData && session.miniApp);"));
});

test("unauthenticated first paint keeps the login portal visible and hides dashboard navigation",()=>{
 assert.ok(html.includes('<section class="browser-auth" id="browserAuth"'));
 assert.ok(!html.includes('<section class="browser-auth" id="browserAuth" hidden'));
 assert.ok(html.includes("<main hidden>"));
 assert.ok(html.includes('<nav class="tabbar" hidden'));
 assert.ok(css.includes(".browser-auth{display:grid;"));
 assert.ok(css.includes("body:not(.browser-authenticated) .browser-auth{display:grid!important;visibility:visible;"));
 assert.ok(css.includes("body.browser-authenticated .browser-auth{display:none!important}"));
 assert.ok(css.includes("body:not(.browser-authenticated) .app-head,body:not(.browser-authenticated) main,body:not(.browser-authenticated) .tabbar{display:none!important;visibility:hidden!important;"));
 assert.ok(css.includes(".app-head[hidden],main[hidden],.tabbar[hidden]{display:none!important}"));
});
test("dashboard reveal requires a verified mini-app payload or a concrete browser user",()=>{
 const gate=app.slice(app.lastIndexOf("  browserSessionPromise.then(session => {"));
 assert.ok(gate.includes("if (!session?.authenticated) return;"));
 assert.ok(gate.includes("const miniAppSession = Boolean(safeW?.initData && session.miniApp);"));
 assert.ok(gate.includes("else if (!activateBrowserUser(session.user))"));
 assert.ok(gate.indexOf("activateBrowserUser(session.user)")<gate.indexOf('removeAttribute("hidden")'));
 assert.ok(gate.includes('setBrowserAuthStatus("登录状态暂不可确认，请重新登录。", "error")'));
 assert.equal(gate.includes("if (safeW) document.body.classList.add(\"browser-authenticated\")"),false);
 assert.ok(gate.includes(".catch(() => {"));
 assert.ok(gate.includes("登录入口暂时无法初始化，请刷新重试。"));
});
test("browser user activation rejects missing identity and applies authenticated styling only after UI setup",()=>{
 const start=app.indexOf("  function activateBrowserUser(user) {");
 const end=app.indexOf("\n  async function loadAccountBalance()",start);
 const fn=app.slice(start,end);
 assert.ok(fn.includes('if (!user || typeof user !== "object") return false;'));
 assert.ok(fn.indexOf('document.body.classList.add("browser-authenticated")')>fn.indexOf('if (logout) logout.hidden = false;'));
 assert.ok(fn.includes("return true;"));
});

test("auth bootstrap rejects ambiguous sessions, reveals validated mini-app sessions and catches initialization errors",async()=>{
 const start=app.lastIndexOf("  browserSessionPromise.then(session => {");
 const end=app.indexOf("  // SafeW identity",start);
 const source=app.slice(start,end);
 async function run({session,safeW,activateResult=false,failDuringInit=false}){
  const state={revealed:0,authenticated:false,status:[]};
  const nodes=Array.from({length:3},()=>({removeAttribute(name){if(name==="hidden")state.revealed++;}}));
  const context={
   browserSessionPromise:Promise.resolve(session),
   safeW,
   activateBrowserUser:()=>activateResult,
   setBrowserAuthStatus:(message,status)=>state.status.push([message,status]),
   document:{body:{classList:{add(name){if(name==="browser-authenticated")state.authenticated=true;}}},querySelectorAll:()=>nodes},
   loadAccountBalance(){if(failDuringInit)throw new Error("test init failure");},
   loadBenefits(){},runMembershipCheck(){},initialPage:"home",loadDomains(){},loadOrders(){},
   $:()=>({click(){}})
  };
  vm.runInNewContext(source,context);
  await new Promise(resolve=>setImmediate(resolve));
  return state;
 }
 const ambiguous=await run({session:{authenticated:true},safeW:{}});
 assert.equal(ambiguous.authenticated,false);
 assert.equal(ambiguous.revealed,0);
 assert.ok(ambiguous.status.some(([message])=>message.includes("登录状态暂不可确认")));
 const miniApp=await run({session:{authenticated:true,miniApp:true},safeW:{initData:"server-verified-payload"}});
 assert.equal(miniApp.authenticated,true);
 assert.equal(miniApp.revealed,3);
 const failed=await run({session:{authenticated:true,miniApp:true},safeW:{initData:"server-verified-payload"},failDuringInit:true});
 assert.ok(failed.status.some(([message])=>message.includes("登录入口暂时无法初始化")));
});


test("homepage account card uses the signed-in avatar and exposes a recharge entry",()=>{
 assert.ok(html.includes('id="homeBalanceAvatar"'));
 assert.ok(html.includes('id="openRechargeEntry"'));
 assert.ok(app.includes('$("#homeBalanceAvatar").src = safeUser.photo_url || safeUser.photoUrl'));
 assert.ok(app.includes('$("#homeBalanceAvatar").src = avatar'));
});

test("homepage recharge opens a dedicated, safe recharge panel without pretending payments are enabled",()=>{
 assert.ok(html.includes('id="rechargeDialog"'));
 assert.ok(html.includes('id="rechargeAmount"'));
 assert.ok(html.includes('data-recharge-amount="100"'));
 assert.ok(html.includes("支付宝"));
 assert.ok(html.includes("USDT"));
 assert.ok(html.includes("PayPal"));
 assert.ok(html.includes('id="submitRecharge" disabled'));
 assert.ok(html.includes("暂不创建支付订单"));
 assert.ok(app.includes('rechargeDialog.showModal()'));
 assert.ok(app.includes('data-recharge-amount'));
 assert.ok(!app.includes("充值入口已添加；目前暂未开通真实充值"));
});

test("subdomain pool catalog replaces retired choices and adds the five requested aisou pools",()=>{
 for(const suffix of ["aisou.ccwu.cc","aisou.cc.cd","aisou.us.ci","aisou.bot.cd","aisou.new.tg"])assert.ok(app.includes(suffix));
 assert.ok(app.includes('const poolCatalog=["aisou.ccwu.cc","aisou.cc.cd","aisou.us.ci","aisou.bot.cd","aisou.new.tg"'));
 assert.ok(!app.includes('const poolCatalog=["shuji.cc.cd"'));
 assert.ok(!app.includes('const poolCatalog=["xiaochu.de5.net"'));
 assert.ok(server.includes('"shuji.cc.cd","xiaochu.de5.net"'));
 assert.ok(server.includes('legacy.enabled=false'));
 assert.ok(app.includes('subpage-pool-icon" aria-hidden="true"><svg'));
 assert.ok(css.includes('max-height:248px;overflow-y:auto'));
});

test("subdomain claims reject already claimed and managed domains server-side",()=>{
 assert.ok(server.includes('if(s.claims[domain]||s.managedDomains[domain]) return {exists:true};'));
});


test("permanent subdomain claims use a separate credit ledger and never expire",()=>{
 assert.ok(server.includes("function permanentClaimBalance"));
 assert.ok(server.includes("NO_PERMANENT_CLAIM_CREDIT"));
 assert.ok(server.includes("permanentClaimCredits:permanentClaimBalance(st,user.id)"));
 assert.ok(server.includes("isPermanent,durationDays:claimDays,expiresAt:isPermanent?null"));
 assert.ok(server.includes("||claim.isPermanent)continue"));
 assert.ok(server.includes("/api/v1/admin/users/permanent-claims/grant"));
 assert.ok(app.includes('value="permanent"'));
 assert.ok(app.includes("permanentCredits<1"));
 assert.ok(app.includes("duration:$r(\"#claimDurationMode\").value"));
});


test("object storage and host monitoring assets are loaded in dependency order",()=>{
 const html=fs.readFileSync("index.html","utf8");
 for(const asset of ["assets/storage-monitor-enhancements.css?v=1","assets/monitoring-console.js?v=1","assets/storage-cast.js?v=1","assets/storage-media-console.js?v=2","assets/storage-management-console.js?v=1"]) assert.ok(html.includes(asset),asset);
 assert.ok(html.indexOf("assets/monitoring-console.js?v=1")<html.indexOf("app.js?v=109"));
 assert.ok(html.indexOf("app.js?v=109")<html.indexOf("assets/storage-cast.js?v=1"));
 assert.ok(html.indexOf("assets/storage-media-console.js?v=2")<html.indexOf("assets/storage-management-console.js?v=1"));
});


test("homepage promotions expose five destinations including direct SafeW community links",()=>{
 const promo=fs.readFileSync("assets/home-promotions.js","utf8");
 for(const text of ["好域名 触手可及","高性能云服务器","对象存储","DNS 官方交流群","爱搜 🔍 万能搜索神器","https://sfw.bar/DNSJLQ","https://sfw.bar/loveso"])assert.ok(promo.includes(text));
 assert.ok(html.includes('src="./assets/home-promotions.js?v=3"'));
 assert.ok(html.includes('src="./assets/home-promos-image.js?v=1"'));assert.ok(fs.readFileSync("assets/home-promos-image.js","utf8").includes("data:image/gif;base64,"));
});
test("developer center and campaign redemption pages are reachable from the homepage",()=>{
 assert.ok(html.includes('id="page-developer"'));assert.ok(html.includes('id="page-redeem"'));
 assert.ok(html.includes('data-go="developer"'));assert.ok(html.includes('data-go="redeem"'));
 assert.ok(app.includes('"developer", "redeem"'));
 assert.ok(html.includes('id="developerContent"'));assert.ok(html.includes('id="redeemCodeForm"'));
});
test("account profile controls expose avatar picker, nickname, password, logout and deletion",()=>{
 const profile=fs.readFileSync("assets/account-profile.js","utf8");
 for(const text of ["chooseAccountAvatar","accountAvatarFile","accountNickname","saveAccountNickname","openChangeAccountPassword","logoutCurrentAccount","deleteCurrentAccount","/api/v1/account/profile/avatar","/api/v1/account/password/change","/api/v1/account/delete"])assert.ok(profile.includes(text));
 assert.ok(html.includes('src="./assets/account-profile.js?v=1"'));
});
test("GitHub OAuth remains visible while its actual provider readiness is reported",()=>{
 assert.ok(app.includes('codeHostLogin.hidden = false'));
 assert.ok(app.includes('codeHostLogin.dataset.ready = String(Boolean(session.providers?.codeHost))'));
 assert.ok(html.includes('aria-label="使用 GitHub 授权登录"'));
});
test("developer API and campaign redemption are wired to authenticated backend routes",()=>{
 const serverSource=fs.readFileSync("server/index.js","utf8");
 for(const route of ["/api/v1/developer/catalog","/api/v1/developer/keys","/api/v1/admin/redeem-codes","/api/v1/redeem-codes/redeem"])assert.ok(serverSource.includes(route));assert.ok(serverSource.includes("developerApi.authenticate"));
 assert.ok(fs.existsSync("docs/developer-api.md"));
});


test("recharge UI separates Alipay CNY from USDT and PayPal USD without faking live payments",()=>{
 for(const text of ["支付宝充值","CNY · 人民币付款","USDT 充值","USD · 稳定币计价","PayPal 充值","USD · 美元付款","统一使用 USD 结算","暂不创建支付订单"])assert.ok(html.includes(text));
 assert.match(html,/<button type="button" class="recharge-submit" id="submitRecharge" disabled>/);
});
test("official DNS group link is directly supported by public configuration and mini-app navigation",()=>{
 const serverSource=fs.readFileSync("server/index.js","utf8");
 assert.ok(serverSource.includes("https://sfw.bar/DNSJLQ"));
 assert.ok(serverSource.includes("|DNSJLQ"));
 assert.ok(app.includes("DNSJLQ"));
});


test("homepage promotion carousel keeps one banner without arrows or pagination",()=>{
 const promo=fs.readFileSync("assets/home-promotions.js","utf8");
 assert.ok(promo.includes("hero.remove()"));
 assert.ok(promo.includes('root.addEventListener("touchstart"'));
 for(const control of ["home-promo-arrow","home-promo-dot","home-promo-controls"])assert.ok(!promo.includes(control),control);
});
