"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createBrowserAuth } = require("./browser-auth");
const { createTransactionalMailService } = require("./transactional-mail");

function response() {
  return {
    headers: {},
    status: 0,
    body: "",
    writeHead(status, headers = {}) { this.status = status; Object.assign(this.headers, headers); },
    setHeader(name, value) { this.headers[name.toLowerCase()] = value; },
    getHeader(name) { return this.headers[name.toLowerCase()]; },
    end(value = "") { this.body = String(value); }
  };
}

function fixture() {
  const state = {};
  let delivered = null;
  const read = fn => fn(state), mutate = fn => fn(state);
  const transactionalMail = createTransactionalMailService({ read, mutate, from: "no-reply@example.com", transport: {
    status: async () => ({ ready: true }),
    send: async message => { delivered = message; return { accepted: true, queueId: "QAUTH-LYNLI-FLOW" }; }
  } });
  const auth = createBrowserAuth({
    env: { QTDNS_AUTH_SECRET: "test-only-auth-secret-with-at-least-32-bytes", QTDNS_AUTH_EMAIL_FROM: "no-reply@example.com", NODE_ENV: "test" },
    fetchImpl: async () => { throw new Error("not used"); },
    transactionalMail, read, mutate
  });
  const call = async (method, path, body, cookie = "") => {
    const res = response();
    const req = { method, headers: { cookie }, socket: { remoteAddress: "127.0.0.1" } };
    await auth.handle(req, res, new URL("https://example.test" + path), async () => body || {});
    return res;
  };
  return { call, getDelivered: () => delivered };
}

function extractCode(mail) {
  const match = String(mail?.text || "").match(/是 (\d{6})/);
  assert.ok(match, "transactional email must contain a six-digit code");
  return match[1];
}

test("lynli.me email address can register, reset password, revoke old sessions, and log in with the new password", async () => {
  const f = fixture();
  const email = "account@lynli.me";
  const originalPassword = "original-password-123";
  const nextPassword = "new-password-456";

  const registerCodeResponse = await f.call("POST", "/api/v1/auth/email/code", { email });
  assert.equal(registerCodeResponse.status, 202);
  assert.equal(f.getDelivered().from, "no-reply@example.com");
  assert.equal(f.getDelivered().to, email);
  const registerCode = extractCode(f.getDelivered());

  const registered = await f.call("POST", "/api/v1/auth/email/register", {
    email, code: registerCode, password: originalPassword
  });
  assert.equal(registered.status, 201);
  assert.equal(JSON.parse(registered.body).authenticated, true);
  const oldCookie = String(registered.headers["set-cookie"]).split(";")[0];
  assert.match(oldCookie, /^qtdns_web_session=/);

  const resetCodeResponse = await f.call("POST", "/api/v1/auth/password/reset/code", { email });
  assert.equal(resetCodeResponse.status, 202);
  assert.match(JSON.parse(resetCodeResponse.body).message, /如该邮箱已注册/);
  assert.match(f.getDelivered().subject, /密码重置验证码/);
  assert.equal(f.getDelivered().from, "no-reply@example.com");
  const resetCode = extractCode(f.getDelivered());

  const mismatch = await f.call("POST", "/api/v1/auth/password/reset", {
    email, code: resetCode, password: nextPassword, confirmPassword: "different-password"
  });
  assert.equal(mismatch.status, 400);
  assert.equal(JSON.parse(mismatch.body).code, "PASSWORD_RESET_INPUT_INVALID");

  const reset = await f.call("POST", "/api/v1/auth/password/reset", {
    email, code: resetCode, password: nextPassword, confirmPassword: nextPassword
  });
  assert.equal(reset.status, 200);
  assert.equal(JSON.parse(reset.body).reset, true);

  const oldSession = await f.call("GET", "/api/v1/auth/session", {}, oldCookie);
  assert.equal(JSON.parse(oldSession.body).authenticated, false);

  const oldLogin = await f.call("POST", "/api/v1/auth/password/login", {
    email, password: originalPassword
  });
  assert.equal(oldLogin.status, 401);

  const newLogin = await f.call("POST", "/api/v1/auth/password/login", {
    email, password: nextPassword
  });
  assert.equal(newLogin.status, 200);
  assert.equal(JSON.parse(newLogin.body).authenticated, true);

  const replay = await f.call("POST", "/api/v1/auth/password/reset", {
    email, code: resetCode, password: "another-password-789", confirmPassword: "another-password-789"
  });
  assert.equal(replay.status, 400);
});
