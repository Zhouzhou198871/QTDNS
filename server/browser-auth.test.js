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
    mailService: {
      status: async () => ({ ready: true }),
      send: async (_userId, payload, options) => {
        delivered = payload;
        assert.match(options.idempotencyKey, /^[a-f0-9]{64}$/);
        return { record: { accepted: true, queueId: "QAUTH-TEST-1" } };
      }
    },
    read: fn => fn(state),
    mutate: fn => fn(state)
  });
  const call = async (method, path, body, cookie = "", headers = {}) => {
    const res = response();
    const req = { method, headers: { cookie, ...headers }, socket: { remoteAddress: "127.0.0.1" } };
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
    mailService: {
      status: async () => ({ ready: true }),
      send: async (_userId, payload, options) => {
        delivered = payload;
        assert.match(options.idempotencyKey, /^[a-f0-9]{64}$/);
        return { record: { accepted: true, queueId: "QAUTH-TEST-2" } };
      }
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
  const sent = await call("POST", "/api/v1/auth/email/code", { email: "person@gmail.com" });
  assert.equal(sent.status, 202);
  assert.equal(delivered.from, "Boss@lynli.me");
  assert.match(delivered.html, /晴天域礼/);
  assert.match(delivered.html, /注册验证码/);
  assert.match(delivered.html, /官网直达：https:\/\/dns\.lynli\.me/);
  assert.match(delivered.html, /客服：qingtian_boss/);
  assert.match(delivered.text, /\d{6}/);
});


test("auth OTP fails closed and clears the challenge when mailService does not accept it", async () => {
  const state = {};
  let attempts = 0;
  const auth = createBrowserAuth({
    env: { QTDNS_AUTH_SECRET: "test-only-auth-secret-with-at-least-32-bytes", NODE_ENV: "test" },
    fetchImpl: async () => { throw new Error("not used"); },
    mailService: {
      status: async () => ({ ready: false }),
      send: async () => { attempts += 1; return { error: true, record: { accepted: false, status: "failed", errorCode: "SMTP_451" } }; }
    },
    read: fn => fn(state),
    mutate: fn => fn(state)
  });
  const res = response();
  const req = { method: "POST", headers: {}, socket: { remoteAddress: "127.0.0.1" } };
  await auth.handle(req, res, new URL("https://example.test/api/v1/auth/email/code"), async () => ({ email: "person@gmail.com" }));
  assert.equal(res.status, 503);
  assert.equal(attempts, 1);
  assert.equal(Object.keys(state.authOtpCodes || {}).length, 0);
});

test("auth session reports email unavailable when mailService has no verified sending channel", async () => {
  const state = {};
  const auth = createBrowserAuth({
    env: { QTDNS_AUTH_SECRET: "test-only-auth-secret-with-at-least-32-bytes", NODE_ENV: "test" },
    fetchImpl: async () => { throw new Error("not used"); },
    mailService: { status: async () => ({ transport: "none", ready: false, channels: { self_host_smtp: { diagnostics: { networkReady: false } } }, hostedTransport: { domainVerified: true } }), send: async () => ({ record: { accepted: false } }) },
    read: fn => fn(state),
    mutate: fn => fn(state)
  });
  const res = response();
  await auth.handle({ method: "GET", headers: {}, socket: { remoteAddress: "127.0.0.1" } }, res, new URL("https://example.test/api/v1/auth/session"), async () => ({}));
  assert.equal(JSON.parse(res.body).providers.email, false);
  assert.equal(JSON.parse(res.body).providers.passwordReset, false);
});


test("browser login sessions record device metadata and support revoking other and current sessions", async () => {
  const f = fixture();
  await f.call("POST", "/api/v1/auth/email/code", { email: "sessions@gmail.com" });
  const code = f.getDelivered().text.match(/是 (\\d{6})/)[1];
  const registered = await f.call("POST", "/api/v1/auth/email/register", {
    email: "sessions@gmail.com", code, password: "correct-horse-battery"
  }, "", { "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1" });
  const firstCookie = String(registered.headers["set-cookie"]).split(";")[0];
  const login = await f.call("POST", "/api/v1/auth/password/login", {
    email: "sessions@gmail.com", password: "correct-horse-battery"
  }, "", { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36" });
  const sessions = await f.call("GET", "/api/v1/account/sessions", {}, firstCookie);
  const rows = JSON.parse(sessions.body).sessions;
  assert.equal(sessions.status, 200);
  assert.equal(rows.length, 2);
  assert.ok(rows.some(row => row.current && row.deviceType === "手机" && row.platform === "iOS" && row.browser === "Safari"));
  assert.ok(rows.some(row => !row.current && row.deviceType === "电脑" && row.platform === "Windows" && row.browser === "Chrome"));
  assert.ok(rows.every(row => row.ip === "127.0.0.1" && /^[a-f0-9]{64}$/.test(row.id)));
  const revoked = await f.call("POST", "/api/v1/account/sessions/revoke-others", {}, firstCookie);
  assert.equal(revoked.status, 200);
  assert.equal(JSON.parse(revoked.body).revoked, 1);
  const after = await f.call("GET", "/api/v1/account/sessions", {}, firstCookie);
  assert.equal(JSON.parse(after.body).sessions.length, 1);
  const currentId = JSON.parse(after.body).sessions[0].id;
  const revokeCurrent = await f.call("DELETE", "/api/v1/account/sessions/" + currentId, {}, firstCookie);
  assert.equal(revokeCurrent.status, 200);
  assert.match(String(revokeCurrent.headers["set-cookie"]), /Max-Age=0/);
  const expired = await f.call("GET", "/api/v1/auth/session", {}, firstCookie);
  assert.equal(JSON.parse(expired.body).authenticated, false);
});
