const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const html = fs.readFileSync("index.html", "utf8");
const app = fs.readFileSync("app.js", "utf8");
const css = fs.readFileSync("styles.css", "utf8");
test("homepage and all five tab panels exist", () => {
  for (const id of ["home", "domains", "orders", "records", "me"]) { assert.match(html, new RegExp(`id="page-${id}"`)); assert.match(html, new RegExp(`data-tab="${id}"`)); }
});
test("identity failure does not hide pages or navigation", () => {
  assert.doesNotMatch(app, /classList\.add\("membership-restricted"\)/);
  assert.doesNotMatch(app, /tab\.hidden = true/);
  assert.doesNotMatch(css, /membership-restricted main \.page:not\(#page-domains\)\{display:none/);
});
test("homepage contains seven service shortcuts, assets and notices", () => {
  for (const id of ["homeTransferShortcut", "homeGiftShortcut", "homeNoticeList", "refreshHomeNotices"]) assert.ok(html.includes(id));
  assert.match(html, /免费二级域名/); assert.match(html, /VPS \/ 托管/); assert.match(html, /DNS 解析/);
});
test("homepage notice refresh has retry and safe text rendering", () => {
  assert.match(app, /apiRequest\("\/api\/v1\/notifications"\)/);
  assert.match(app, /target\.replaceChildren\(\)/);
  assert.match(app, /retry\.addEventListener/);
});
test("all tabs have wired navigation handler", () => {
  assert.match(app, /document\.querySelectorAll\("\.tab"\)/);
  assert.match(app, /function renderPage\(page\)/);
});

test("domain, order, DNS and account queue actions expose live filters and server submission paths", () => {
  assert.match(app, /subdomainPrefix.*addEventListener\("input"/s);
  assert.match(app, /authCode:f\.get\("authCode"\)/);
  assert.match(app, /apiRequest\("\/api\/v1\/orders\/".*\/status/);
  assert.match(app, /apiRequest\("\/api\/v1\/orders\/".*\/cancel/);
  assert.match(app, /apiRequest\("\/api\/v1\/domains\/".*\/actions/);
  assert.match(app, /apiRequest\('\/api\/v1\/managed'/);
  assert.match(app, /managedQueueList/);
});

test("homepage does not render a service-status false-positive card and uses server account limits", () => {
  assert.doesNotMatch(html, /服务状态|接入情况|未发现待接入项目|检查连接|服务端已接入/);
  assert.match(html, /内部账户余额/);
  assert.match(app, /apiRequest\("\/api\/v1\/account\/limits"\)/);
  assert.match(app, /walletBalance/);
  assert.match(app, /upstreamBalance/);
  assert.doesNotMatch(app, /dailyUserRemaining|singleOrderLimit|dailyGlobalRemaining/);
  assert.match(html, /homeSubdomainSuffix/);assert.match(html, /homeSubdomainPrefix/);
  assert.match(app, /apiRequest\("\/api\/v1\/subdomains\/check\?/);
  assert.match(app, /submitSubdomainClaim/);
  assert.match(app, /apiRequest\("\/api\/v1\/subdomains\/search\?q=/);
  assert.match(app, /internalDomainMatch/);
  assert.doesNotMatch(app, /未发现待接入项目|API 已连接|服务端已接入/);
});
test("six-pool homepage claim flow and admin pool controls are wired",()=>{
  for(const id of ["homeSubdomainSuffix","homeSubdomainPrefix","homeSubdomainClaim","adminPoolPanel","adminPoolList","refreshAdminPools"])assert.ok(html.includes(id));
  assert.match(app,/apiRequest\("\/api\/v1\/subdomains\/options"\)/);
  assert.match(app,/apiRequest\("\/api\/v1\/subdomains\/check\?/);
  assert.match(app,/apiRequest\("\/api\/v1\/admin\/subdomains\/pools"/);
  assert.match(app,/submitSubdomainClaim/);
});

test("customer UI contains no provider brand or external navigation links",()=>{
  assert.doesNotMatch(html,/spaceship|sfw\.bar|t\.me\//i);
  assert.doesNotMatch(html,/<a[^>]+href="https?:/i);
  assert.match(html,/adminPoolPanel/);assert.match(html,/openSupportTicket/);
  assert.match(html,/homeDomainAssetCount/);assert.match(html,/homeOrderAssetCount/);
});

test("homepage renders immediately without membership or splash overlays",()=>{assert.doesNotMatch(html,/membership-overlay|id="launch"|membership-pending/);assert.match(html,/id="page-home"/);assert.match(html,/data-tab="home"/);assert.match(html,/积分商城/);assert.match(html,/VPN \/ 代理/);});
test("points and invite controls are real server-backed actions",()=>{for(const id of ["myPoints","myClaimCredits","myInviteCount","redeem90","redeem180","copyInviteCode","bindInvite","copyCheckinCommand"])assert.ok(html.includes(id));assert.match(app,/apiRequest\("\/api\/v1\/points\/redeem"/);assert.match(app,/apiRequest\("\/api\/v1\/invites\/bind"/);});

test("formal domain search performs debounced availability and suffix-change lookup",()=>{assert.match(app,/formalSearchTimer/);assert.match(app,/requestSubmit\(\)/);assert.match(app,/#domainSuffix.*addEventListener\("change"/s);});
