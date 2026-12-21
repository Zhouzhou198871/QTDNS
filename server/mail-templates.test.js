"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { BRAND, VARIANTS, renderMailTemplate, esc } = require("./mail-templates");

test("brand templates do not define a fixed sender address", () => {
  assert.equal(Object.hasOwn(BRAND, "from"), false);
});

test("all six variants render a complete branded HTML", () => {
  for (const variant of Object.keys(VARIANTS)) {
    const html = renderMailTemplate({
      variant,
      code: variant === "register" ? "482739" : undefined,
      intro: ["测试说明段落。"],
      rows: [{ icon: "🌐", label: "域名", value: "example.dns.lynli.me" }],
      note: "补充说明。"
    });
    assert.ok(html.length > 1000, `${variant} html too short`);
    assert.match(html, /晴天域礼/);
    assert.match(html, /官网直达：https:\/\/dns\.lynli\.me/);
    assert.match(html, /客服：qingtian_boss/);
    assert.match(html, /官方邮件/);
    assert.match(html, /© 2026 晴天域礼/);
  }
});

test("verification code is rendered in the register template", () => {
  const html = renderMailTemplate({ variant: "register", code: "482739", intro: ["您的验证码是："] });
  assert.match(html, /482739/);
  assert.match(html, /注册验证码/);
});

test("esc escapes html special characters", () => {
  assert.equal(esc('<img src="x" onload="alert(1)">'), "&lt;img src=&quot;x&quot; onload=&quot;alert(1)&quot;&gt;");
  assert.equal(esc("&"), "&amp;");
});
