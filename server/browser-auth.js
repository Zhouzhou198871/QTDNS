"use strict";

const crypto = require("node:crypto");
const net = require("node:net");
const { BRAND, renderMailTemplate } = require("./mail-templates");

const SESSION_COOKIE = "qtdns_web_session";
const OAUTH_STATE_COOKIE = "qtdns_oauth_state";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const OTP_TTL_MS = 10 * 60 * 1000;
const LOGIN_CHALLENGE_TTL_MS = 5 * 60 * 1000;
const LOGIN_ATTEMPT_WINDOW_MS = 15 * 60 * 1000;

const REGISTER_EMAIL_ALLOWED_DOMAINS = new Set([
  "gmail.com",
  "outlook.com",
  "hotmail.com",
  "qq.com",
  "163.com",
  "icloud.com",
  "yahoo.com",
  "sina.com.cn",
  "sohu.com"
]);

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
  const emailFrom = String(env.QTDNS_AUTH_EMAIL_FROM || BRAND.from).trim().toLowerCase();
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

  function isSupportedRegistrationEmail(email) {
    const domain = String(email || "").slice(String(email || "").lastIndexOf("@") + 1);
    return REGISTER_EMAIL_ALLOWED_DOMAINS.has(domain) || domain.endsWith(".edu");
  }

  function codeDigest(email, code) {
    return crypto.createHmac("sha256", secret).update(email + ":" + code).digest("hex");
  }

  function otpKey(purpose, email) { return hash(String(purpose) + ":" + email); }

  function captchaSvg(value) {
    const colors = ["#315f98", "#426f9f", "#3b668f", "#52779c", "#365f88"];
    const glyphs = [...value].map((char, index) => {
      const x = 13 + index * 22;
      return `<text x="${x}" y="30" fill="${colors[index % colors.length]}" font-family="Arial,sans-serif" font-size="23" font-weight="600" letter-spacing=".2">${char}</text>`;
    }).join("");
    const noise = [
      '<path d="M2 13 C34 8 68 18 114 11" stroke="#a9bfd7" stroke-opacity=".24" stroke-width="1"/>',
      '<path d="M0 36 C35 29 76 40 116 32" stroke="#9bb4cf" stroke-opacity=".18" stroke-width="1"/>',
      ...Array.from({length:18},(_,index)=>`<circle cx="${(index*37)%114+1}" cy="${(index*19)%40+2}" r=".65" fill="#8ea8c4" opacity=".20"/>`)
    ].join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" width="116" height="44" viewBox="0 0 116 44"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f8fafc"/><stop offset="1" stop-color="#edf3fa"/></linearGradient></defs><rect width="116" height="44" rx="8" fill="url(#bg)"/>${noise}${glyphs}</svg>`;
  }

  async function issueLoginChallenge(req, res) {
    if (!authSecretReady) return json(res, 503, {code:"LOGIN_CHALLENGE_UNAVAILABLE",message:"安全验证暂不可用，请稍后重试。"});
    const ipKey = "captcha:" + hash(clientIp(req));
    const now = Date.now();
    const id = crypto.randomBytes(18).toString("base64url");
    const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
    const answer = Array.from({length:5}, () => alphabet[crypto.randomInt(0, alphabet.length)]).join("");
    const digest = crypto.createHmac("sha256", secret).update(id + ":" + answer).digest("hex");
    const result = await mutate(state => {
      state.authLoginChallenges ||= {}; state.authLoginChallengeRequests ||= {};
      const requests = (state.authLoginChallengeRequests[ipKey] || []).filter(time => now-time < 10*60*1000);
      if (requests.length >= 30) return false;
      state.authLoginChallengeRequests[ipKey] = [...requests, now];
      for (const [key, item] of Object.entries(state.authLoginChallenges)) if (item.expiresAt <= now) delete state.authLoginChallenges[key];
      state.authLoginChallenges[id] = {digest, ipKey, expiresAt:now+LOGIN_CHALLENGE_TTL_MS, attempts:0};
      return true;
    });
    if (!result) return json(res, 429, {code:"LOGIN_CHALLENGE_RATE_LIMITED",message:"安全验证请求过于频繁，请稍后再试。"});
    return json(res, 200, {challengeId:id, image:"data:image/svg+xml;base64,"+Buffer.from(captchaSvg(answer)).toString("base64"), expiresIn:LOGIN_CHALLENGE_TTL_MS/1000});
  }

  async function verifyLoginChallenge(req, body) {
    const id = String(body.challengeId || "").slice(0,80);
    const answer = String(body.challengeAnswer || "").trim().toUpperCase();
    if (!id || !/^[A-Z0-9]{5}$/.test(answer)) return {error:"LOGIN_CHALLENGE_INVALID"};
    const ipKey = "captcha:" + hash(clientIp(req));
    return mutate(state => {
      const item = state.authLoginChallenges?.[id];
      if (!item) return {error:"LOGIN_CHALLENGE_EXPIRED"};
      if (item.expiresAt <= Date.now()) { delete state.authLoginChallenges[id]; return {error:"LOGIN_CHALLENGE_EXPIRED"}; }
      if (item.ipKey !== ipKey) { delete state.authLoginChallenges[id]; return {error:"LOGIN_CHALLENGE_INVALID"}; }
      item.attempts += 1;
      const expected = crypto.createHmac("sha256", secret).update(id + ":" + answer).digest("hex");
      if (!secureEqual(item.digest, expected)) { if (item.attempts >= 5) delete state.authLoginChallenges[id]; return {error:item.attempts >= 5 ? "LOGIN_CHALLENGE_ATTEMPTS_EXCEEDED" : "LOGIN_CHALLENGE_INVALID"}; }
      delete state.authLoginChallenges[id]; return {valid:true};
    });
  }

  function clientIp(req) {
    if (String(env.QTDNS_AUTH_TRUST_PROXY || "false") === "true") {
      const forwarded = String(req.headers["x-forwarded-for"] || "").split(",").map(value => value.trim()).filter(Boolean);
      const proxyReported = forwarded[forwarded.length - 1];
      if (proxyReported && net.isIP(proxyReported)) return proxyReported;
    }
    return String(req.socket.remoteAddress || "unknown");
  }

  async function issueEmailCode(req, res, body, purpose = "register") {
    if (!emailReady) return json(res, 503, { code: "EMAIL_LOGIN_NOT_CONFIGURED", message: "邮箱验证码登录暂未开放。" });
    const email = normalizedEmail(body.email);
    if (!email) return json(res, 400, { code: "INVALID_EMAIL", message: "请输入有效的邮箱地址。" });
    if (purpose === "register" && !isSupportedRegistrationEmail(email)) {
      return json(res, 400, { code: "EMAIL_DOMAIN_NOT_SUPPORTED", message: "当前邮箱域名暂不支持注册，请更换邮箱地址。" });
    }
    const now = Date.now();
    const ipKey = hash(clientIp(req));
    const emailKey = hash(email);
    const challengeKey = otpKey(purpose, email);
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
      const prior = state.authOtpCodes[challengeKey];
      if (prior && now - prior.createdAt < 60 * 1000) return "COOLDOWN";
      if (recent.length >= 5 || recentIp.length >= 20) return "RATE_LIMITED";
      state.authOtpRequests[emailKey] = [...recent, now];
      state.authOtpRequests["ip:" + ipKey] = [...recentIp, now];
      state.authOtpCodes[challengeKey] = { digest: codeDigest(email, code), createdAt: now, attempts: 0 };
      return "reserved";
    });
    if (reservation !== "reserved") {
      const cooldown = reservation === "COOLDOWN";
      return json(res, 429, { code: cooldown ? "OTP_COOLDOWN" : "OTP_RATE_LIMITED", message: cooldown ? "验证码已发送，请稍后再试。" : "请求过于频繁，请稍后再试。" });
    }

    if (purpose === "reset") {
      const account = await read(state => state.users && state.users["email:" + email] || null);
      if (!account?.passwordHash) return json(res, 202, {sent:true,message:"如该邮箱已注册，验证码将发送至邮箱。"});
    }
    const isReset = purpose === "reset";
    const text = isReset
      ? `你的晴天域礼密码重置验证码是 ${code}，10 分钟内有效。若非本人操作，请忽略此邮件。`
      : `你的晴天域礼注册验证码是 ${code}，10 分钟内有效。若非本人操作，请忽略此邮件。`;
    const html = renderMailTemplate({
      variant: isReset ? "reset" : "register",
      intro: isReset
        ? ["我们收到了您的密码重置请求。", "请点击下方按钮，重置您的账户密码："]
        : ["感谢您注册 晴天域礼。", "您的验证码是："],
      code,
      note: isReset
        ? "若非本人操作，请忽略此邮件。"
        : "该验证码 10 分钟内有效，请勿泄露给他人。"
    });
    try {
      const result = await emailProvider.request("/send", "POST", {
        from: emailFrom,
        to: email,
        subject: isReset ? "晴天域礼密码重置验证码" : "晴天域礼注册验证码",
        text,
        html
      });
      if (result.success !== true) throw new Error("EMAIL_DELIVERY_NOT_CONFIRMED");
    } catch {
      await mutate(state => { delete state.authOtpCodes?.[challengeKey]; });
      return json(res, 503, { code: "EMAIL_DELIVERY_UNAVAILABLE", message: "验证码邮件未能确认发送，请稍后重试。" });
    }
    return json(res, 202, { sent: true, message: purpose === "reset" ? "如该邮箱已注册，验证码将发送至邮箱。" : "验证码已发送，请查收邮件。" });
  }

  async function verifyEmailCode(res, body) {
    if (!emailReady) return json(res, 503, { code: "EMAIL_LOGIN_NOT_CONFIGURED", message: "邮箱验证码登录暂未开放。" });
    const email = normalizedEmail(body.email);
    const code = String(body.code || "").trim();
    if (!email || !/^\d{6}$/.test(code)) return json(res, 400, { code: "INVALID_EMAIL_CODE", message: "邮箱地址或验证码格式不正确。" });
    const emailKey = otpKey("register", email);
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
    if (!githubReady) return redirect(res, safeWebOrigin() + "/?auth=unavailable");
    const state = crypto.randomBytes(32).toString("base64url");
    setCookie(res, OAUTH_STATE_COOKIE, state, 600);
    const url = new URL("https://github.com/login/oauth/authorize");
    url.searchParams.set("client_id", String(env.GITHUB_CLIENT_ID));
    url.searchParams.set("redirect_uri", String(env.GITHUB_CALLBACK_URL));
    url.searchParams.set("scope", "read:user user:email");
    url.searchParams.set("state", state);
    return redirect(res, url.toString());
  }

  async function githubCallback(req, res, url) {
    const state = cookieValue(req, OAUTH_STATE_COOKIE);
    clearCookie(res, OAUTH_STATE_COOKIE);
    if (!githubReady) return redirect(res, safeWebOrigin() + "/?auth=unavailable");
    if (!state || !url.searchParams.get("state") || !secureEqual(state, url.searchParams.get("state"))) {
      return redirect(res, safeWebOrigin() + "/?auth=expired");
    }
    const code = String(url.searchParams.get("code") || "");
    if (url.searchParams.has("error")) return redirect(res, safeWebOrigin() + "/?auth=cancelled");
    if (!code || code.length > 512) return redirect(res, safeWebOrigin() + "/?auth=failed");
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
      const emailsResponse = await fetchImpl("https://api.github.com/user/emails", {
        headers: { accept: "application/vnd.github+json", authorization: "Bearer " + tokenData.access_token, "user-agent": "QTDNS" },
        signal: AbortSignal.timeout(10000)
      });
      const emailRows = await emailsResponse.json();
      if (!emailsResponse.ok || !Array.isArray(emailRows)) throw new Error("OAUTH_EMAIL_LOOKUP_FAILED");
      const primaryEmail = emailRows.find(item => item && item.primary === true && item.verified === true);
      const email = normalizedEmail(primaryEmail && primaryEmail.email);
      if (!email) throw new Error("OAUTH_VERIFIED_EMAIL_REQUIRED");
      const githubId = String(profile.id);
      const linked = await mutate(state => {
        state.users ||= {};
        const emailId = "email:" + email;
        const legacyId = "github:" + githubId;
        const existingEmail = state.users[emailId];
        const legacy = state.users[legacyId];
        const priorLink = Object.entries(state.users).find(([id, row]) => id !== emailId && String(row.githubId || "") === githubId);
        if (priorLink) return {error:"OAUTH_ACCOUNT_CONFLICT"};
        if (existingEmail && existingEmail.accountStatus && existingEmail.accountStatus !== "active") return {error:"OAUTH_ACCOUNT_UNAVAILABLE"};
        if (existingEmail && existingEmail.githubId && String(existingEmail.githubId) !== githubId) return {error:"OAUTH_ACCOUNT_CONFLICT"};
        if (legacy && legacy.email && normalizedEmail(legacy.email) !== email) return {error:"OAUTH_ACCOUNT_CONFLICT"};
        const userId = existingEmail ? emailId : legacy ? legacyId : emailId;
        const account = state.users[userId] || {userId, accountStatus:"active"};
        account.userId = userId;
        account.accountStatus = account.accountStatus || "active";
        account.name = account.name || String(profile.name || profile.login || email.split("@")[0]).slice(0,80);
        account.username = email;
        account.email = email;
        account.githubId = githubId;
        account.githubUsername = String(profile.login || "").slice(0,64);
        state.users[userId] = account;
        return {user:{id:userId,name:account.name,username:email,email,avatarUrl:/^https:\/\/avatars\.githubusercontent\.com\//.test(String(profile.avatar_url || "")) ? String(profile.avatar_url) : "",authProvider:"github",browserAuth:true}};
      });
      if (linked.error) throw new Error(linked.error);
      await startSession(res, linked.user);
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
    return password.length >= 8 && password.length <= 128;
  }

  async function registerEmail(res, body) {
    if (!emailReady) return json(res, 503, { code: "EMAIL_LOGIN_NOT_CONFIGURED", message: "邮箱注册暂未开放，请稍后重试。" });
    const email = normalizedEmail(body.email);
    const code = String(body.code || "").trim();
    const password = String(body.password || "");
    const inviteCode = String(body.inviteCode || "").trim();
    if (!email || !/^\d{6}$/.test(code) || !validPassword(password)) {
      return json(res, 400, { code: "REGISTRATION_INPUT_INVALID", message: "请检查邮箱、6 位验证码及密码长度（8–128 位）。" });
    }
    if (!isSupportedRegistrationEmail(email)) {
      return json(res, 400, { code: "EMAIL_DOMAIN_NOT_SUPPORTED", message: "当前邮箱域名暂不支持注册，请更换邮箱地址。" });
    }
    if (inviteCode && !/^\d{4,20}$/.test(inviteCode)) return json(res, 400, { code: "INVITE_CODE_INVALID", message: "邀请码格式不正确，请检查后重试。" });
    const emailKey = otpKey("register", email);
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
        mailSubscription: body.mailSubscription === true,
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

  async function loginWithPassword(req, res, body) {
    const email = normalizedEmail(body.email);
    const password = String(body.password || "");
    if (!email || !password || password.length > 128) return json(res, 400, { code: "LOGIN_INPUT_INVALID", message: "请输入有效邮箱和密码。" });
    const challenge = await verifyLoginChallenge(req, body);
    if (challenge.error) return json(res, challenge.error === "LOGIN_CHALLENGE_EXPIRED" ? 410 : challenge.error === "LOGIN_CHALLENGE_ATTEMPTS_EXCEEDED" ? 429 : 400, {code:challenge.error,message:challenge.error === "LOGIN_CHALLENGE_EXPIRED" ? "安全验证已过期，请刷新后重试。" : challenge.error === "LOGIN_CHALLENGE_ATTEMPTS_EXCEEDED" ? "验证尝试次数过多，请刷新后重试。" : "安全验证未通过，请重新输入。"});
    const attemptKey = hash(email + ":" + clientIp(req));
    const attempts = await mutate(state => {
      state.authLoginAttempts ||= {};
      const recent = (state.authLoginAttempts[attemptKey] || []).filter(time => Date.now()-time < LOGIN_ATTEMPT_WINDOW_MS);
      if (recent.length >= 10) return {limited:true};
      state.authLoginAttempts[attemptKey] = [...recent, Date.now()];
      return {limited:false};
    });
    if (attempts.limited) return json(res, 429, {code:"LOGIN_RATE_LIMITED",message:"登录尝试过于频繁，请稍后再试。"});
    const userId = "email:" + email;
    const account = await read(state => state.users && state.users[userId] || null);
    if (!account?.passwordSalt || !account?.passwordHash) return json(res, 401, { code: "LOGIN_FAILED", message: "邮箱或密码不正确。" });
    const digest = await passwordHash(password, account.passwordSalt);
    if (!secureEqual(digest, account.passwordHash)) return json(res, 401, { code: "LOGIN_FAILED", message: "邮箱或密码不正确。" });
    if (account.accountStatus && account.accountStatus !== "active") return json(res, 403, { code: "ACCOUNT_UNAVAILABLE", message: "当前账户暂不可登录，请联系平台客服。" });
    await mutate(state => { delete state.authLoginAttempts?.[attemptKey]; });
    const user = { id: userId, name: account.name || email.split("@")[0], username: email, email, authProvider: "email", browserAuth: true };
    await startSession(res, user);
    return json(res, 200, { authenticated: true, user: publicUser(user) });
  }

  async function resetPassword(res, body) {
    if (!emailReady) return json(res, 503, {code:"PASSWORD_RESET_UNAVAILABLE",message:"密码找回服务暂不可用，请稍后重试。"});
    const email = normalizedEmail(body.email);
    const code = String(body.code || "").trim();
    const password = String(body.password || "");
    const confirmation = String(body.confirmPassword || "");
    if (!email || !/^\d{6}$/.test(code) || password.length < 8 || password.length > 128 || password !== confirmation) return json(res, 400, {code:"PASSWORD_RESET_INPUT_INVALID",message:"请检查邮箱、验证码及两次输入的新密码（8–128 位）。"});
    const challengeKey = otpKey("reset", email);
    const salt = crypto.randomBytes(16).toString("hex");
    const digest = await passwordHash(password, salt);
    const result = await mutate(state => {
      const account = state.users && state.users["email:" + email];
      const challenge = state.authOtpCodes && state.authOtpCodes[challengeKey];
      if (!account || !account.passwordHash || !challenge) return {error:"PASSWORD_RESET_INVALID"};
      if (Date.now()-challenge.createdAt > OTP_TTL_MS) { delete state.authOtpCodes[challengeKey]; return {error:"PASSWORD_RESET_EXPIRED"}; }
      challenge.attempts = Number(challenge.attempts || 0) + 1;
      if (challenge.attempts > 5) { delete state.authOtpCodes[challengeKey]; return {error:"PASSWORD_RESET_LIMITED"}; }
      if (!secureEqual(challenge.digest, codeDigest(email, code))) return {error:"PASSWORD_RESET_INVALID"};
      delete state.authOtpCodes[challengeKey];
      account.passwordSalt = salt; account.passwordHash = digest;
      for (const [key, session] of Object.entries(state.authSessions || {})) if (session.user && session.user.id === account.userId) delete state.authSessions[key];
      return {reset:true};
    });
    if (result.error) return json(res, result.error === "PASSWORD_RESET_EXPIRED" ? 410 : result.error === "PASSWORD_RESET_LIMITED" ? 429 : 400, {code:result.error,message:result.error === "PASSWORD_RESET_EXPIRED" ? "验证码已过期，请重新获取。" : result.error === "PASSWORD_RESET_LIMITED" ? "尝试次数过多，请重新获取验证码。" : "验证码不正确或账户暂不可重置，请检查后重试。"});
    return json(res, 200, {reset:true,message:"密码已更新，请使用新密码登录。"});
  }

  async function handle(req, res, url, bodyJson) {
    const path = url.pathname;
    if (req.method === "GET" && path === "/api/v1/auth/session") {
      const user = await sessionFor(req);
      json(res, 200, {
        authenticated: Boolean(user),
        user: user ? publicUser(user) : null,
        providers: { email: emailReady, codeHost: githubReady, passwordReset: emailReady }
      });
      return true;
    }
    if (req.method === "GET" && path === "/api/v1/auth/challenge") {
      await issueLoginChallenge(req, res);
      return true;
    }
    if (req.method === "POST" && path === "/api/v1/auth/email/code") {
      await issueEmailCode(req, res, await bodyJson(req), "register");
      return true;
    }
    if (req.method === "POST" && path === "/api/v1/auth/password/reset/code") {
      await issueEmailCode(req, res, await bodyJson(req), "reset");
      return true;
    }
    if (req.method === "POST" && path === "/api/v1/auth/password/reset") {
      await resetPassword(res, await bodyJson(req));
      return true;
    }
    if (req.method === "POST" && path === "/api/v1/auth/email/register") {
      await registerEmail(res, await bodyJson(req));
      return true;
    }
    if (req.method === "POST" && path === "/api/v1/auth/password/login") {
      await loginWithPassword(req, res, await bodyJson(req));
      return true;
    }
    if (req.method === "POST" && path === "/api/v1/auth/email/verify") {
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
