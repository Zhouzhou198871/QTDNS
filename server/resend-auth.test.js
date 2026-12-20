"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createBrowserAuth } = require("./browser-auth");

function response() {
  return {
    headers: {}, status: 0, body: "",
    writeHead(status, headers = {}) { this.status = status; Object.assign(this.headers, headers); },
    setHeader(name, value) { this.headers[name.toLowerCase()] = value; },
    getHeader(name) { return this.headers[name.toLowerCase()]; },
    end(value = "") { this.body = String(value); }
  };
}

test("Resend transactional mode sends registration and password-reset codes from Boss@lynli.me without requiring the mailbox Worker", async () => {
  const state = { users: {} };
  const delivered = [];
  const auth = createBrowserAuth({
    env: { QTDNS_AUTH_SECRET: "test-only-auth-secret-with-at-least-32-bytes", NODE_ENV: "test", TRANSACTIONAL_MAIL_PROVIDER: "resend" },
    fetchImpl: async () => { throw new Error("not used"); },
    emailProvider: {
      ready: false, mock: false, resendApiKey: "configured-without-exposing-value",
      sendTransactional: async message => { delivered.push(message); return { accepted: true, queueId: "resend-test-id" }; }
    },
    read: fn => fn(state),
    mutate: fn => fn(state)
  });
  const call = async (method, path, body) => {
    const res = response();
    const req = { method, headers: {}, socket: { remoteAddress: "127.0.0.1" } };
    await auth.handle(req, res, new URL("https://example.test" + path), async () => body || {});
    return res;
  };
  const registerCode = await call("POST", "/api/v1/auth/email/code", { email: "person@gmail.com" });
  assert.equal(registerCode.status, 202);
  assert.equal(delivered[0].from, "Boss@lynli.me");
  assert.match(delivered[0].subject, /注册验证码/);
  const code = delivered[0].text.match(/是 (\d{6})/)[1];
  const registered = await call("POST", "/api/v1/auth/email/register", { email: "person@gmail.com", code, password: "correct-horse-battery" });
  assert.equal(registered.status, 201);
  const resetCode = await call("POST", "/api/v1/auth/password/reset/code", { email: "person@gmail.com" });
  assert.equal(resetCode.status, 202);
  assert.equal(delivered.length, 2);
  assert.equal(delivered[1].from, "Boss@lynli.me");
  assert.match(delivered[1].subject, /密码重置验证码/);
});
