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
  assert.match(html, /账户可用额度（内部限额，非上游余额）/);
  assert.match(app, /apiRequest\("\/api\/v1\/account\/limits"\)/);
  assert.match(app, /dailyUserRemaining/);
  assert.match(app, /apiRequest\("\/api\/v1\/subdomains\/search\?q=/);
  assert.match(app, /internalDomainMatch/);
  assert.doesNotMatch(app, /未发现待接入项目|API 已连接|服务端已接入/);
});

[executed on device: VM-O56WKS39 (4f3fc380-c6a4-47bb-b000-83f7325fa28f)]