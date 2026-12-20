"use strict";

const crypto = require("node:crypto");
const net = require("node:net");

const SESSION_COOKIE = "qtdns_web_session";
const OAUTH_STATE_COOKIE = "qtdns_oauth_state";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const OTP_TTL_MS = 10 * 60 * 1000;

function hash(value) {
  return crypto.createHash("sha256").update(String(value)).digest("hex");
}

function secureEqual(left, right) {
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function cookieValue(req, name) {
  const header = String(req.headers.cookie || "");
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index < 0 || part.slice(0, index).trim() !== name) continue;
    try { return decodeURIComponent(part.slice(index + 1).trim()); } catch { return ""; }
  }
  return "";
}

function createBrowserAuth({ env, fetchImpl, emailProvider, read, mutate }) {
  const secret = String(env.QTDNS_AUTH_SECRET || "");
  const authSecretReady = Buffer.byteLength(secret) >= 32;
  const isProduction = env.NODE_ENV !== "development" && env.NODE_ENV !== "test";
  const secureCookie = String(env.QTDNS_AUTH_COOKIE_SECURE || (isProduction ? "true" : "false")) !== "false";
  const cookieSecure = secureCookie ? "; Secure" : "";
  const emailFrom = String(env.QTDNS_AUTH_EMAIL_FROM || (env.MAIL_SENDING_DOMAIN ? "no-reply@" + env.MAIL_SENDING_DOMAIN : "")).trim();
  const emailReady = Boolean(authSecretReady && emailProvider && emailProvider.ready && !emailProvider.mock && normalizedEmail(emailFrom));
  const githubReady = Boolean(authSecretReady && env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET && env.GITHUB_CALLBACK_URL);

  function setCookie(res, name, value, maxAge) {
    const cookie = `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${cookieSecure}`;
    const current = res.getHeader("set-cookie");
    res.setHeader("set-cookie", current ? [...(Array.isArray(current) ? current : [current]), cookie] : cookie);
  }

  function clearCookie(res, name) {
    setCookie(res, name, "", 0);
  }

  function json(res, status, value) {
    res.writeHead(status, {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff"
    });
    res.end(JSON.stringify(value));
  }

  function redirect(res, url) {
    res.writeHead(302, { location: url, "cache-control": "no-store" });
    res.end();
  }

  async function sessionFor(req) {
    const token = cookieValue(req, SESSION_COOKIE);
    if (!token || token.length < 32) return null;
    const key = hash(token);
    const session = await read(state => state.authSessions && state.authSessions[key] || null);
    if (!session || Date.parse(session.expiresAt) <= Date.now()) {
      if (session) await mutate(state => { delete state.authSessions[key]; });
      return null;
    }
    return session.user;
  }

  async function startSession(res, user) {
    const token = crypto.randomBytes(32).toString("base64url");
    const key = hash(token);
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
    await mutate(state => {
      state.authSessions ||= {};
      for (const [id, session] of Object.entries(state.authSessions)) {
        if (Date.parse(session.expiresAt) <= Date.now()) delete state.authSessions[id];
      }
      state.authSessions[key] = { user, expiresAt };
    });
    setCookie(res, SESSION_COOKIE, token, SESSION_TTL_MS / 1000);
  }

  function normalizedEmail(value) {
    const email = String(value || "").trim().toLowerCase();
    return /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(email)
      ? email
      : "";
  }

  function codeDigest(email, code) {
    return crypto.createHmac("sha256", secret).update(email + ":" + code).digest("hex");
  }

  function clientIp(req) {
    if (String(env.QTDNS_AUTH_TRUST_PROXY || "false") === "true") {
      const forwarded = String(req.headers["x-forwarded-for"] || "").split(",").map(value => value.trim()).filter(Boolean);
      const proxyReported = forwarded[forwarded.length - 1];
      if (proxyReported && net.isIP(proxyReported)) return proxyReported;
    }
    return String(req.socket.remoteAddress || "unknown");
  }

  async function issueEmailCode(req, res, body) {
    if (!emailReady) return json(res, 503, { code: "EMAIL_LOGIN_NOT_CONFIGURED", message: "邮箱验证码登录暂未开放。" });
    const email = normalizedEmail(body.email);
    if (!email) return json(res, 400, { code: "INVALID_EMAIL", message: "请输入有效的邮箱地址。" });
    const now = Date.now();
    const ipKey = hash(clientIp(req));
    const emailKey = hash(email);
    const code = String(crypto.randomInt(0, 1000000)).padStart(6, "0");
    const reservation = await mutate(state => {
      state.authOtpRequests ||= {};
      state.authOtpCodes ||= {};
      for (const [key, timestamps] of Object.entries(state.authOtpRequests)) {
        const active = timestamps.filter(timestamp => now - timestamp < 60 * 60 * 1000);
        if (active.length) state.authOtpRequests[key] = active;
        else delete state.authOtpRequests[key];
      }
      const requests = state.authOtpRequests[emailKey] || [];
      const recent = requests.filter(timestamp => now - timestamp < 60 * 60 * 1000);
      const ipRequests = state.authOtpRequests["ip:" + ipKey] || [];
      const recentIp = ipRequests.filter(timestamp => now - timestamp < 60 * 60 * 1000);
      const prior = state.authOtpCodes[emailKey];
      if (prior && now - prior.createdAt < 60 * 1000) return "COOLDOWN";
      if (recent.length >= 5 || recentIp.length >= 20) return "RATE_LIMITED";
      state.authOtpRequests[emailKey] = [...recent, now];
      state.authOtpRequests["ip:" + ipKey] = [...recentIp, now];
      state.authOtpCodes[emailKey] = { digest: codeDigest(email, code), createdAt: now, attempts: 0 };
      return "reserved";
    });
    if (reservation !== "reserved") {
      const cooldown = reservation === "COOLDOWN";
      return json(res, 429, { code: cooldown ? "OTP_COOLDOWN" : "OTP_RATE_LIMITED", message: cooldown ? "验证码已发送，请稍后再试。" : "请求过于频繁，请稍后再试。" });
    }

    const text = `你的晴天域礼登录验证码是 ${code}，10 分钟内有效。若非本人操作，请忽略此邮件。`;
    const escapedCode = code.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
    try {
      const result = await emailProvider.request("/send", "POST", {
        from: emailFrom,
        to: email,
        subject: "晴天域礼登录验证码",
        text,
        html: `<p>你的晴天域礼登录验证码是 <strong>${escapedCode}</strong>，10 分钟内有效。</p><p>若非本人操作，请忽略此邮件。</p>`
      });
      if (result.success !== true) throw new Error("EMAIL_DELIVERY_NOT_CONFIRMED");
    } catch {
      await mutate(state => { delete state.authOtpCodes?.[emailKey]; });
      return json(res, 503, { code: "EMAIL_DELIVERY_UNAVAILABLE", message: "验证码邮件未能确认发送，请稍后重试。" });
    }
    return json(res, 202, { sent: true, message: "验证码已发送，请查收邮件。" });
  }

  async function verifyEmailCode(res, body) {
    if (!emailReady) return json(res, 503, { code: "EMAIL_LOGIN_NOT_CONFIGURED", message: "邮箱验证码登录暂未开放。" });
    const email = normalizedEmail(body.email);
    const code = String(body.code || "").trim();
    if (!email || !/^\d{6}$/.test(code)) return json(res, 400, { code: "INVALID_EMAIL_CODE", message: "邮箱地址或验证码格式不正确。" });
    const emailKey = hash(email);
    const verified = await mutate(state => {
      state.authOtpCodes ||= {};
      const challenge = state.authOtpCodes[emailKey];
      if (!challenge) return { error: "OTP_NOT_FOUND" };
      if (Date.now() - challenge.createdAt > OTP_TTL_MS) {
        delete state.authOtpCodes[emailKey];
        return { error: "OTP_EXPIRED" };
      }
      if (challenge.attempts >= 5) {
        delete state.authOtpCodes[emailKey];
        return { error: "OTP_ATTEMPTS_EXCEEDED" };
      }
      challenge.attempts += 1;
      if (!secureEqual(challenge.digest, codeDigest(email, code))) return { error: "OTP_INVALID" };
      delete state.authOtpCodes[emailKey];
      const user = { id: "email:" + email, name: email.split("@")[0], username: email, email, authProvider: "email", browserAuth: true };
      state.users ||= {};
      state.users[user.id] ||= { userId: user.id, accountStatus: "active", name: user.name, username: email };
      return { user };
    });
    if (verified.error) {
      const expired = verified.error === "OTP_EXPIRED" || verified.error === "OTP_NOT_FOUND";
      return json(res, expired ? 400 : verified.error === "OTP_ATTEMPTS_EXCEEDED" ? 429 : 400, {
        code: verified.error,
        message: expired ? "验证码已失效，请重新获取。" : verified.error === "OTP_ATTEMPTS_EXCEEDED" ? "尝试次数过多，请重新获取验证码。" : "验证码不正确，请检查后重试。"
      });
    }
    await startSession(res, verified.user);
    return json(res, 200, { authenticated: true, user: publicUser(verified.user) });
  }

  function publicUser(user) {
    return { id: user.id, name: user.name || "", username: user.username || "", email: user.email || "", avatarUrl: user.avatarUrl || "", authProvider: user.authProvider };
  }

  function safeWebOrigin() {
    const configured = String(env.QTDNS_WEB_BASE_URL || "");
    try {
      const url = new URL(configured);
      if (url.protocol === "https:" || url.hostname === "localhost" || url.hostname === "127.0.0.1") return url.origin;
    } catch {}
    try { return new URL(String(env.GITHUB_CALLBACK_URL)).origin; } catch { return "/"; }
  }

  async function githubStart(res) {
    if (!githubReady) return json(res, 503, { code: "OAUTH_NOT_CONFIGURED", message: "第三方授权登录暂未配置。" });
    const state = crypto.randomBytes(32).toString("base64url");
    setCookie(res, OAUTH_STATE_COOKIE, state, 600);
    const url = new URL("https://github.com/login/oauth/authorize");
    url.searchParams.set("client_id", String(env.GITHUB_CLIENT_ID));
    url.searchParams.set("redirect_uri", String(env.GITHUB_CALLBACK_URL));
    url.searchParams.set("scope", "read:user");
    url.searchParams.set("state", state);
    return redirect(res, url.toString());
  }

  async function githubCallback(req, res, url) {
    const state = cookieValue(req, OAUTH_STATE_COOKIE);
    clearCookie(res, OAUTH_STATE_COOKIE);
    if (!githubReady) return json(res, 503, { code: "OAUTH_NOT_CONFIGURED", message: "第三方授权登录暂未配置。" });
    if (!state || !url.searchParams.get("state") || !secureEqual(state, url.searchParams.get("state"))) {
      return json(res, 400, { code: "OAUTH_STATE_INVALID", message: "授权请求已失效，请重新发起登录。" });
    }
    const code = String(url.searchParams.get("code") || "");
    if (!code || code.length > 512 || url.searchParams.has("error")) return redirect(res, safeWebOrigin() + "/?auth=failed");
    try {
      const tokenResponse = await fetchImpl("https://github.com/login/oauth/access_token", {
        method: "POST",
        headers: { accept: "application/json", "content-type": "application/json", "user-agent": "QTDNS" },
        body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code, redirect_uri: env.GITHUB_CALLBACK_URL }),
        signal: AbortSignal.timeout(10000)
      });
      const tokenData = await tokenResponse.json();
      if (!tokenResponse.ok || !tokenData.access_token) throw new Error("OAUTH_TOKEN_EXCHANGE_FAILED");
      const profileResponse = await fetchImpl("https://api.github.com/user", {
        headers: { accept: "application/vnd.github+json", authorization: "Bearer " + tokenData.access_token, "user-agent": "QTDNS" },
        signal: AbortSignal.timeout(10000)
      });
      const profile = await profileResponse.json();
      if (!profileResponse.ok || !Number.isSafeInteger(Number(profile.id))) throw new Error("OAUTH_PROFILE_INVALID");
      const user = {
        id: "github:" + String(profile.id),
        name: String(profile.name || profile.login || "代码托管用户").slice(0, 80),
        username: String(profile.login || "").slice(0, 64),
        email: "",
        avatarUrl: /^https:\/\/avatars\.githubusercontent\.com\//.test(String(profile.avatar_url || "")) ? String(profile.avatar_url) : "",
        authProvider: "github",
        browserAuth: true
      };
      await mutate(state => {
        state.users ||= {};
        state.users[user.id] ||= { userId: user.id, accountStatus: "active", name: user.name, username: user.username };
        state.users[user.id].name = user.name;
        state.users[user.id].username = user.username;
      });
      await startSession(res, user);
      return redirect(res, safeWebOrigin() + "/");
    } catch {
      return redirect(res, safeWebOrigin() + "/?auth=failed");
    }
  }

  function passwordHash(password, salt) {
    return new Promise((resolve, reject) => crypto.scrypt(String(password), salt, 64, (error, derived) => error ? reject(error) : resolve(derived.toString("hex"))));
  }

  function validPassword(value) {
    const password = String(value || "");
    return password.length >= 10 && password.length <= 128;
  }

  async function registerEmail(res, body) {
    if (!emailReady) return json(res, 503, { code: "EMAIL_LOGIN_NOT_CONFIGURED", message: "邮箱注册暂未开放，请稍后重试。" });
    const email = normalizedEmail(body.email);
    const code = String(body.code || "").trim();
    const password = String(body.password || "");
    const inviteCode = String(body.inviteCode || "").trim();
    if (!email || !/^\\d{6}$/.test(code) || !validPassword(password)) {
      return json(res, 400, { code: "REGISTRATION_INPUT_INVALID", message: "请检查邮箱、6 位验证码及密码长度（10–128 位）。" });
    }
    if (inviteCode && !/^\\d{4,20}$/.test(inviteCode)) return json(res, 400, { code: "INVITE_CODE_INVALID", message: "邀请码格式不正确，请检查后重试。" });
    const emailKey = hash(email);
    const salt = crypto.randomBytes(16).toString("hex");
    const digest = await passwordHash(password, salt);
    const result = await mutate(state => {
      state.authOtpCodes ||= {};
      const challenge = state.authOtpCodes[emailKey];
      if (!challenge) return { error: "OTP_NOT_FOUND" };
      if (Date.now() - challenge.createdAt > OTP_TTL_MS) {
        delete state.authOtpCodes[emailKey];
        return { error: "OTP_EXPIRED" };
      }
      if (challenge.attempts >= 5) {
        delete state.authOtpCodes[emailKey];
        return { error: "OTP_ATTEMPTS_EXCEEDED" };
      }
      challenge.attempts += 1;
      if (!secureEqual(challenge.digest, codeDigest(email, code))) return { error: "OTP_INVALID" };
      const userId = "email:" + email;
      state.users ||= {};
      const existing = state.users[userId];
      if (existing && existing.passwordHash) return { error: "EMAIL_ALREADY_REGISTERED" };
      delete state.authOtpCodes[emailKey];
      state.users[userId] = {
        ...(existing || {}),
        userId,
        accountStatus: "active",
        name: existing?.name || email.split("@")[0],
        username: email,
        email,
        authProvider: "email",
        passwordSalt: salt,
        passwordHash: digest,
        ...(inviteCode ? { pendingInviteCode: inviteCode } : {})
      };
      return { user: { id: userId, name: state.users[userId].name, username: email, email, authProvider: "email", browserAuth: true } };
    });
    if (result.error) {
      const expired = result.error === "OTP_EXPIRED" || result.error === "OTP_NOT_FOUND";
      const duplicate = result.error === "EMAIL_ALREADY_REGISTERED";
      return json(res, expired || duplicate ? 409 : result.error === "OTP_ATTEMPTS_EXCEEDED" ? 429 : 400, {
        code: result.error,
        message: expired ? "验证码已失效，请重新获取。" : duplicate ? "该邮箱已注册，请使用密码登录。" : result.error === "OTP_ATTEMPTS_EXCEEDED" ? "尝试次数过多，请重新获取验证码。" : "验证码不正确，请检查后重试。"
      });
    }
    await startSession(res, result.user);
    return json(res, 201, { authenticated: true, user: publicUser(result.user) });
  }

  async function loginWithPassword(res, body) {
    const email = normalizedEmail(body.email);
    const password = String(body.password || "");
    if (!email || !password || password.length > 128) return json(res, 400, { code: "LOGIN_INPUT_INVALID", message: "请输入有效邮箱和密码。" });
    const userId = "email:" + email;
    const account = await read(state => state.users && state.users[userId] || null);
    if (!account?.passwordSalt || !account?.passwordHash) return json(res, 401, { code: "LOGIN_FAILED", message: "邮箱或密码不正确。" });
    const digest = await passwordHash(password, account.passwordSalt);
    if (!secureEqual(digest, account.passwordHash)) return json(res, 401, { code: "LOGIN_FAILED", message: "邮箱或密码不正确。" });
    if (account.accountStatus && account.accountStatus !== "active") return json(res, 403, { code: "ACCOUNT_UNAVAILABLE", message: "当前账户暂不可登录，请联系平台客服。" });
    const user = { id: userId, name: account.name || email.split("@")[0], username: email, email, authProvider: "email", browserAuth: true };
    await startSession(res, user);
    return json(res, 200, { authenticated: true, user: publicUser(user) });
  }

  async function handle(req, res, url, bodyJson) {
    const path = url.pathname;
    if (req.method === "GET" && path === "/api/v1/auth/session") {
      const user = await sessionFor(req);
      json(res, 200, {
        authenticated: Boolean(user),
        user: user ? publicUser(user) : null,
        providers: { email: emailReady, codeHost: githubReady }
      });
      return true;
    }
    if (req.method === "POST" && path === "/api/v1/auth/email/code") {
      await issueEmailCode(req, res, await bodyJson(req));
      return true;
    }
    if (req.method === "POST" && path === "/api/v1/auth/email/register") {\n      await registerEmail(res, await bodyJson(req));\n      return true;\n    }\n    if (req.method === "POST" && path === "/api/v1/auth/password/login") {\n      await loginWithPassword(res, await bodyJson(req));\n      return true;\n    }\n    if (req.method === "POST" && path === "/api/v1/auth/email/verify") {
      await verifyEmailCode(res, await bodyJson(req));
      return true;
    }
    if (req.method === "GET" && path === "/api/v1/auth/code-host") {
      await githubStart(res);
      return true;
    }
    if (req.method === "GET" && path === "/api/v1/auth/code-host/callback") {
      await githubCallback(req, res, url);
      return true;
    }
    if (req.method === "POST" && path === "/api/v1/auth/logout") {
      const token = cookieValue(req, SESSION_COOKIE);
      if (token) await mutate(state => { delete state.authSessions?.[hash(token)]; });
      clearCookie(res, SESSION_COOKIE);
      json(res, 200, { authenticated: false });
      return true;
    }
    return false;
  }

  return {
    handle,
    sessionFor,
    getUser: async req => {
      const user = await sessionFor(req);
      return user ? { ...user, browserAuth: true } : null;
    }
  };
}

module.exports = { createBrowserAuth };
