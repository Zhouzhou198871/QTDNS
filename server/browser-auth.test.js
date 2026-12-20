"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createBrowserAuth } = require("./browser-auth");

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
  const auth = createBrowserAuth({
    env: {
      QTDNS_AUTH_SECRET: "test-only-auth-secret-with-at-least-32-bytes",
      QTDNS_AUTH_EMAIL_FROM: "no-reply@example.com",
      NODE_ENV: "test"
    },
    fetchImpl: async () => { throw new Error("not used"); },
    emailProvider: {
      ready: true,
      mock: false,
      request: async (_path, _method, payload) => { delivered = payload; return { success: true }; }
    },
    read: fn => fn(state),
    mutate: fn => fn(state)
  });
  const call = async (method, path, body, cookie = "") => {
    const res = response();
    const req = { method, headers: { cookie }, socket: { remoteAddress: "127.0.0.1" } };
    await auth.handle(req, res, new URL("https://example.test" + path), async () => body || {});
    return res;
  };
  return { auth, call, getDelivered: () => delivered };
}

test("email registration consumes a verified code, stores a password hash, and starts a session", async () => {
  const f = fixture();
  const sent = await f.call("POST", "/api/v1/auth/email/code", { email: "person@gmail.com" });
  assert.equal(sent.status, 202);
  const code = f.getDelivered().text.match(/是 (\d{6})/)[1];
  const registered = await f.call("POST", "/api/v1/auth/email/register", {
    email: "person@gmail.com", code, password: "correct-horse-battery"
  });
  assert.equal(registered.status, 201);
  assert.equal(JSON.parse(registered.body).authenticated, true);
  assert.match(String(registered.headers["set-cookie"]), /qtdns_web_session=/);
});

test("password login verifies credentials and rejects incorrect passwords", async () => {
  const f = fixture();
  await f.call("POST", "/api/v1/auth/email/code", { email: "person@gmail.com" });
  const code = f.getDelivered().text.match(/是 (\d{6})/)[1];
  const registered = await f.call("POST", "/api/v1/auth/email/register", {
    email: "person@gmail.com", code, password: "correct-horse-battery"
  });
  const cookie = String(registered.headers["set-cookie"]).split(";")[0];
  const login = await f.call("POST", "/api/v1/auth/password/login", {
    email: "person@gmail.com", password: "correct-horse-battery"
  });
  assert.equal(login.status, 200);
  assert.equal(JSON.parse(login.body).authenticated, true);
  const denied = await f.call("POST", "/api/v1/auth/password/login", {
    email: "person@gmail.com", password: "incorrect-password"
  });
  assert.equal(denied.status, 401);
  const session = await f.call("GET", "/api/v1/auth/session", {}, cookie);
  assert.equal(JSON.parse(session.body).authenticated, true);
});

test("registration requires a valid password and a one-time email code", async () => {
  const f = fixture();
  const missingCode = await f.call("POST", "/api/v1/auth/email/register", {
    email: "person@gmail.com", code: "000000", password: "short"
  });
  assert.equal(missingCode.status, 400);
  assert.equal(JSON.parse(missingCode.body).code, "REGISTRATION_INPUT_INVALID");
});

test("branded mail template is used and falls back to Boss@lynli.me sender", async () => {
  const state = {};
  let delivered = null;
  const auth = createBrowserAuth({
    env: { QTDNS_AUTH_SECRET: "test-only-auth-secret-with-at-least-32-bytes", NODE_ENV: "test" },
    fetchImpl: async () => { throw new Error("not used"); },
    emailProvider: { ready: true, mock: false, request: async (_path, _method, payload) => { delivered = payload; return { success: true }; } },
    read: fn => fn(state),
    mutate: fn => fn(state)
  });
  const call = async (method, path, body) => {
    const res = response();
    const req = { method, headers: {}, socket: { remoteAddress: "127.0.0.1" } };
    await auth.handle(req, res, new URL("https://example.test" + path), async () => body || {});
    return res;
  };
  const sent = await call("POST", "/api/v1/auth/email/code", { email: "person@gmail.com" });
  assert.equal(sent.status, 202);
  assert.equal(delivered.from, "Boss@lynli.me");
  assert.match(delivered.html, /晴天域礼/);
  assert.match(delivered.html, /注册验证码/);
  assert.match(delivered.html, /官网直达：https:\/\/dns\.lynli\.me/);
  assert.match(delivered.html, /客服：qingtian_boss/);
  assert.match(delivered.text, /\d{6}/);
});

test("Resend transactional mode serves both registration and password-reset code requests without a mailbox Worker", async () => {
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
  const code = delivered[0].text.match(/是 (\\d{6})/)[1];
  const registered = await call("POST", "/api/v1/auth/email/register", { email: "person@gmail.com", code, password: "correct-horse-battery" });
  assert.equal(registered.status, 201);
  const resetCode = await call("POST", "/api/v1/auth/password/reset/code", { email: "person@gmail.com" });
  assert.equal(resetCode.status, 202);
  assert.equal(delivered.length, 2);
  assert.equal(delivered[1].from, "Boss@lynli.me");
  assert.match(delivered[1].subject, /密码重置验证码/);
});
