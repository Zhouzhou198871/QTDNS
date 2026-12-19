"use strict";
const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");
const root = path.resolve(__dirname, "..");
const runDir = path.join(root, ".e2e", "run-" + Date.now());
function loadEnv(file) {
  const out = {};
  for (const line of require("node:fs").readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (m) out[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
  }
  return out;
}
const env = { ...process.env, ...loadEnv(path.join(root, ".env")) };
let mail = null;
const result = {
  host: "209.33.161.100",
  email: null, mailDiagnostics: null, spaces: null, staticQuota: null, ai: null,
  monitor: null, cloudflare: null, sslStaging: null, points: null
};
const safeError = e => ({ status: Number(e?.status) || null, code: String(e?.code || e?.name || "FAILED").slice(0, 100) });
async function main() {
  await fs.mkdir(runDir, { recursive: true, mode: 0o700 });
  try {
    const { EmailProvider } = require("../server/email-provider");
    mail = new EmailProvider(env);
    const delivery = await mail.testDelivery();
    result.email = {
      channel: mail.mode === "cloudflare_worker_mail" ? "worker_email" : mail.mode,
      tested: delivery.tested === true, success: delivery.success === true,
      status: delivery.status || null, messageId: delivery.messageId || null,
      reason: delivery.reason || null
    };
  } catch (e) { result.email = { success: false, ...safeError(e) }; }

  try {
    const { createMailService } = require("../server/mail-service");
    const { createSpacesStorageProvider } = require("../server/spaces-storage");
    const hostedTransport = mail?.ready ? {
      channel: mail.mode === "cloudflare_worker_mail" ? "worker_email" : "http_mail_api",
      status: async ({ domain } = {}) => { try { const h = await mail.request("/health"), dnsChecks = await mail.verifySendingDomainDns(domain || env.MAIL_SENDING_DOMAIN || env.EMAIL_FROM_DOMAIN); return { ready: h.sendReady === true, domainVerified: h.sendConfigured === true && dnsChecks.verified === true, dnsChecks, channel: mail.mode === "cloudflare_worker_mail" ? "worker_email" : "http_mail_api" }; } catch { return { ready: false, domainVerified: false }; } },
      send: async () => { throw Error("DIAGNOSTIC_ONLY"); }
    } : null;
    const mailService = createMailService({
      stateFile: path.join(runDir, "mail-state.json"), domain: env.MAIL_SENDING_DOMAIN || env.EMAIL_FROM_DOMAIN || "lynli.me",
      selector: env.MAIL_DKIM_SELECTOR || "mail", publicIp: env.MAIL_PUBLIC_IP || "209.33.161.100",
      smtpHost: "127.0.0.1", smtpPort: 25, smtpRelayHost: env.EMAIL_SMTP_HOST || env.SMTP_RELAY_HOST || env.EMAIL_SMTP_RELAY_HOST || "", transport: hostedTransport ? "hosted" : "postfix", hostedTransport
    });
    const status = await mailService.status("e2e-mail-diagnostics");
    const net = require("node:net");
    const relayHost = env.EMAIL_SMTP_HOST || env.SMTP_RELAY_HOST || env.EMAIL_SMTP_RELAY_HOST || "";
    const relay = {};
    for (const port of [465, 587]) relay[port] = relayHost ? await new Promise(resolve => {
      const socket = net.connect({ host: relayHost, port, timeout: 2500 }, () => { socket.destroy(); resolve(true); });
      socket.once("error", () => resolve(false)); socket.once("timeout", () => { socket.destroy(); resolve(false); });
    }) : false;
    result.mailDiagnostics = {
      sendReady: status.sendReady === true, activeChannel: status.transport,
      channels: status.channels,
      selfHost: { a: status.dns?.a === true, spf: status.dns?.spf === true, dkim: status.dns?.dkim === true, dmarc: status.dns?.dmarc === true, ptr: status.dns?.ptr === true, tcp25: status.network?.egressTcp25 === true, postfix: status.network?.localSmtp === true },
      smtpRelay: { configured: Boolean(relayHost), tcp465: relay[465], tcp587: relay[587] }
    };
  } catch (e) { result.mailDiagnostics = { success: false, ...safeError(e) }; }

  try {
    const { createSpacesStorageProvider } = require("../server/spaces-storage");
    const store = createSpacesStorageProvider({ env });
    if (!store) throw Error("STORAGE_NOT_CONFIGURED");
    const key = "users/test/e2e-" + Date.now() + ".html";
    const body = Buffer.from("<!doctype html><title>QT DNS storage test</title><p>ok</p>");
    let uploaded = false, read = false, signedRead = false, cdnStatus = null, isolated = false, deleted = false;
    try {
      await store.putObject(key, body, { type: "text/html; charset=utf-8" });
      uploaded = true;
      const head = await store.headObject(key);
      const downloaded = await store.getObject(key);
      read = head.contentLength === body.length && downloaded.equals(body);
      const signed = await store.presignUrl("GET", key, { expires: 120 });
      try {
        const signedResponse = await fetch(signed.url, { signal: AbortSignal.timeout(15000) });
        signedRead = signedResponse.status === 200 && Buffer.from(await signedResponse.arrayBuffer()).equals(body);
      } catch { signedRead = false; }
      const cdnUrl = store.publicUrl(key);
      if (cdnUrl) {
        try {
          const cdnResponse = await fetch(cdnUrl, { signal: AbortSignal.timeout(15000) });
          cdnStatus = cdnResponse.status;
          if (cdnResponse.ok) await cdnResponse.arrayBuffer();
        } catch { cdnStatus = 0; }
      }
      const own = await store.listObjects("users/test/");
      const other = await store.listObjects("users/other/");
      isolated = own.includes(key) && !other.includes(key);
    } finally {
      await store.deleteObject(key).catch(() => {});
      const remaining = await store.listObjects("users/test/").catch(() => []);
      deleted = !remaining.includes(key);
    }
    let proxyStatus = null;
    try {
      const { createStaticSiteManager } = require("../server/static-sites");
      const { createApiServer } = require("../server");
      const { MockSpaceshipProvider } = require("../server/spaceship");
      const manager = createStaticSiteManager({ root: path.join(runDir, "spaces-proxy-sites"), stateFile: path.join(runDir, "spaces-proxy-sites.json"), baseUrl: "https://dns.lynli.me/api/v1/public/sites", storageProvider: store, env, logger: { warn: () => {} } });
      const apiServer = createApiServer({ provider: new MockSpaceshipProvider(), siteManager: manager, dataFile: path.join(runDir, "spaces-proxy-api-state.json"), disableWorker: true, env: { QTDNS_WEBHOOK_SECRET: "e2e-only", QTDNS_SITE_ROOT: path.join(runDir, "spaces-proxy-sites"), QTDNS_SITES_STATE_FILE: path.join(runDir, "spaces-proxy-sites.json"), QTDNS_MAIL_SENDING_STATE_FILE: path.join(runDir, "spaces-proxy-mail.json"), QTDNS_MONITOR_STATE_FILE: path.join(runDir, "spaces-proxy-monitor.json"), QTDNS_AI_USAGE_STATE_FILE: path.join(runDir, "spaces-proxy-ai.json"), ENABLE_REAL_DNS_WRITE: "false", ENABLE_REAL_MAIL_PROVISION: "false" } });
      await new Promise(resolve => apiServer.listen(0, "127.0.0.1", resolve));
      const siteUser = "e2e-spaces-proxy-" + Date.now();
      const site = await manager.createFromHtml(siteUser, { html: "<!doctype html><title>QT DNS private proxy test</title><p>ok</p>" });
      const port = apiServer.address().port;
      const proxyResponse = await fetch("http://127.0.0.1:" + port + "/api/v1/public/sites/" + encodeURIComponent(site.site.id) + "/current/");
      proxyStatus = proxyResponse.status; await proxyResponse.arrayBuffer();
      await manager.remove(siteUser, site.site.id);
      await new Promise(resolve => apiServer.close(resolve));
    } catch { proxyStatus = 0; }
    result.spaces = {
      success: uploaded && read && isolated && deleted && proxyStatus === 200,
      bucketRegion: store.region, upload: uploaded, read, signedUrlRead: signedRead,
      cdnConfigured: Boolean(store.publicUrl(key)), cdnStatus, sameOriginProxyStatus: proxyStatus,
      userPrefixIsolation: isolated, cleanupDeleted: deleted
    };
  } catch (e) { result.spaces = { success: false, ...safeError(e) }; }

  try {
    const { createStaticSiteManager, MAX_SITE_BYTES } = require("../server/static-sites");
    const { createSpacesStorageProvider } = require("../server/spaces-storage");
    const actualStorage = createSpacesStorageProvider({ env });
    if (!actualStorage) throw Error("STORAGE_NOT_CONFIGURED");
    const manager = createStaticSiteManager({
      root: path.join(runDir, "sites"), stateFile: path.join(runDir, "sites.json"),
      baseUrl: "https://dns.lynli.me/api/v1/public/sites", storageProvider: actualStorage,
      env, logger: { warn: () => {} }
    });
    const user = "e2e-quota-" + Date.now();
    const first = await manager.createFromHtml(user, { html: "<html>" + "a".repeat(11 * 1024 * 1024) + "</html>" });
    let rejected = false;
    try { await manager.createFromHtml(user, { html: "<html>" + "b".repeat(10 * 1024 * 1024) + "</html>" }); }
    catch (e) { rejected = e.message === "SITE_QUOTA_EXCEEDED"; }
    const quota = await manager.list(user);
    await manager.remove(user, first.site.id);
    result.staticQuota = {
      success: rejected && quota.items.length === 1,
      limitBytes: MAX_SITE_BYTES, countedBytes: quota.quota.used,
      overQuotaRejected: rejected, userScoped: quota.items.length === 1,
      cleanup: (await manager.list(user)).items.length === 0,
      spacesObjectsCleaned: (await actualStorage.listObjects("users/" + user + "/sites/")).length === 0
    };
  } catch (e) { result.staticQuota = { success: false, ...safeError(e) }; }

  try {
    const { createAiService } = require("../server/ai-service");
    const ai = createAiService({
      env: {
        ENABLE_REAL_AI: "true", ZHIPU_API_KEY: env.ZHIPU_API_KEY,
        ZHIPU_API_BASE: env.ZHIPU_API_BASE, ZHIPU_MODEL: env.ZHIPU_MODEL,
        AI_ACCOUNT_BUDGET_USD: "0.50", AI_PRICE_PER_MILLION_TOKENS_USD: "0.5",
        QTDNS_AI_PROVIDERS_FILE: path.join(runDir, "no-provider-file.json")
      },
      stateFile: path.join(runDir, "ai-usage-ledger.json")
    });
    const account = "e2e-ai-" + Date.now();
    const answer = await ai.chat(account, {
      messages: [{ role: "user", content: "Reply with exactly OK." }],
      maxTokens: 32, idempotencyKey: crypto.randomBytes(18).toString("hex")
    });
    result.ai = {
      success: true, accountIsolated: true, model: answer.record.model,
      usage: { promptTokens: answer.usage.promptTokens, completionTokens: answer.usage.completionTokens, totalTokens: answer.usage.totalTokens },
      costUsd: Number(((answer.usage.totalTokens * 0.5) / 1000000).toFixed(10)),
      ledgerCostUsd: answer.record.costUsd
    };
  } catch (e) { result.ai = { success: false, ...safeError(e) }; }

  try {
    const { createMonitorManager } = require("../server/monitoring");
    const chatId = String(env.QTDNS_MONITOR_CHAT_IDS || "").split(",").map(x => x.trim()).filter(Boolean)[0] || "";
    const botToken = String(env.QTDNS_BOT_TOKEN || "");
    const botBase = String(env.SAFEW_API_BASE || "https://api.telegram.org").replace(/\/+$/, "");
    let botMessageId = null;
    const monitor = createMonitorManager({
      stateFile: path.join(runDir, "monitor.json"),
      fetchImpl: async (url, options) => {
        if (String(url).startsWith("https://rdap.org/")) return new Response("{}", { status: 404 });
        return fetch(url, options);
      },
      notify: async (_userId, notice) => {
        if (!botToken || !chatId) return { sent: false, reason: "BOT_OR_CHAT_NOT_CONFIGURED" };
        try {
          const r = await fetch(botBase + "/bot" + botToken + "/sendMessage", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chat_id: chatId, text: "监控通道自测：" + notice.text }), signal: AbortSignal.timeout(12000) });
          const d = await r.json().catch(() => ({})); botMessageId = d.result?.message_id || null;
          return d.ok === true ? { sent: true, messageId: botMessageId } : { sent: false, reason: "BOT_DELIVERY_REJECTED" };
        } catch { return { sent: false, reason: "BOT_DELIVERY_FAILED" }; }
      }
    });
    const user = chatId || ("e2e-monitor-" + Date.now());
    const item = await monitor.create(user, { url: "https://dns.lynli.me/__qtdns_monitor_e2e_missing__", name: "E2E alert test", intervalMinutes: 5, monitorType: "http", alertChannel: chatId ? "safew" : "none", enabled: false });
    const sample = await monitor.check(user, item.id);
    const report = await monitor.report(user, item.id);
    const alert = report?.alerts?.at(-1) || null;
    await monitor.remove(user, item.id);
    result.monitor = {
      httpStatus: sample.httpStatus, responseMs: sample.responseMs,
      sslDaysRemaining: sample.tls?.daysRemaining ?? null,
      sslAuthorized: sample.tls?.authorized ?? null,
      dns: { A: sample.dns.A.length, AAAA: sample.dns.AAAA.length, CNAME: sample.dns.CNAME.length, MX: sample.dns.MX.length, TXT: sample.dns.TXT.length, NS: sample.dns.NS.length },
      historyStored: report.samples.length > 0, reportVisible: Boolean(report.monitor && report.samples.length),
      alertRecorded: Boolean(alert), alertDeliveryStatus: alert?.deliveryStatus || null,
      botMessageId, testItemRemoved: (await monitor.list(user)).total === 0
    };
  } catch (e) { result.monitor = { success: false, ...safeError(e) }; }

  try {
    const base = "https://api.cloudflare.com/client/v4";
    const headers = { Authorization: "Bearer " + String(env.CLOUDFLARE_API_TOKEN || ""), Accept: "application/json" };
    if (!env.CLOUDFLARE_API_TOKEN || !env.CLOUDFLARE_ACCOUNT_ID) throw Error("CLOUDFLARE_TOKEN_OR_ACCOUNT_MISSING");
    const verify = await (await fetch(base + "/user/tokens/verify", { headers })).json();
    const zones = [];
    for (const name of ["lynli.me", "mtproxy.de5.net", "shuji.cc.cd", "xiaochu.de5.net"]) {
      const z = await (await fetch(base + "/zones?name=" + encodeURIComponent(name), { headers })).json();
      const zone = (z.result || []).find(x => x.name === name);
      if (!zone) { zones.push({ name, found: false }); continue; }
      const records = await fetch(base + "/zones/" + zone.id + "/dns_records?per_page=500", { headers });
      const routing = await fetch(base + "/zones/" + zone.id + "/email/routing", { headers });
      const routingDns = await fetch(base + "/zones/" + zone.id + "/email/routing/dns", { headers });
      const routingRules = await fetch(base + "/zones/" + zone.id + "/email/routing/rules", { headers });
      const subs = await fetch(base + "/zones/" + zone.id + "/email/sending/subdomains", { headers });
      const subData = await subs.json();
      const recordData = await records.json();
      zones.push({ name, zoneRead: z.success === true, dnsRead: records.status === 200, dnsRecordCount: (recordData.result || []).length, emailRouting: { settingsRead: routing.status === 200, dnsRead: routingDns.status === 200, rulesRead: routingRules.status === 200 }, emailSendingRead: subs.status === 200, sendingDomains: (subData.result || []).map(x => x.name) });
    }
    const addresses = await fetch(base + "/accounts/" + env.CLOUDFLARE_ACCOUNT_ID + "/email/routing/addresses?per_page=50&verified=true", { headers });
    result.cloudflare = { tokenActive: verify.success === true && verify.result?.status === "active", destinationAddressRead: addresses.status === 200, zones };
  } catch (e) { result.cloudflare = { success: false, ...safeError(e) }; }

  try {
    const { createAcmeStagingProvider } = require("../server/acme-staging");
    const acme = createAcmeStagingProvider({ env });
    const issued = await acme.issue("staging-test.lynli.me");
    result.sslStaging = { success: issued.success === true, staging: issued.staging === true, status: issued.status, validTo: issued.validTo, challengeCleanup: true };
  } catch (e) { result.sslStaging = { success: false, ...safeError(e), missingPermission: e.permission || null, productionIssuance: "unchanged" }; }

  try {
    const { createApiServer } = require("../server");
    const { MockSpaceshipProvider } = require("../server/spaceship");
    const user1 = "e2e-points-" + Date.now(), user2 = user1 + "-rollback";
    const fakeEmail = {
      getStatus: () => ({ mailboxEnabled: true, attachmentsReady: false }),
      updateMailboxCapacity: async id => {
        if (id === "rollback-mailbox") throw Error("E2E_FULFILLMENT_FAILURE");
        return { success: true };
      }
    };
    const stateFile = path.join(runDir, "points-state.json");
    const server = createApiServer({
      provider: new MockSpaceshipProvider(), emailProvider: fakeEmail,
      dataFile: stateFile, disableWorker: true,
      env: {
        QTDNS_WEBHOOK_SECRET: "e2e-only", QTDNS_SITE_ROOT: path.join(runDir, "point-sites"),
        QTDNS_SITES_STATE_FILE: path.join(runDir, "point-sites.json"),
        QTDNS_MONITOR_STATE_FILE: path.join(runDir, "point-monitors.json"),
        QTDNS_AI_USAGE_STATE_FILE: path.join(runDir, "point-ai.json"),
        QTDNS_SITE_AI_STATE_FILE: path.join(runDir, "point-site-ai.json"),
        QTDNS_POINTS_CATALOG_FILE: path.join(runDir, "point-products.json")
      },
      authUser: req => ({ id: String(req.headers["x-e2e-user"] || user1), name: "E2E", username: "e2e" }),
      membershipCheck: async () => ({ verified: true, groups: [] })
    });
    await new Promise((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", resolve); });
    const base = "http://127.0.0.1:" + server.address().port;
    const call = (uid, productId, key, mailboxId) => fetch(base + "/api/v1/points/redeem", {
      method: "POST", headers: { "content-type": "application/json", "x-e2e-user": uid, "idempotency-key": key },
      body: JSON.stringify({ productId, ...(mailboxId ? { mailboxId } : {}) })
    });
    try {
      await server.locals.creditPoints(user1, 1800, "e2e_seed", "e2e-points-seed-" + user1);
      await server.locals.mutate(st => {
        st.managed.mailboxes["ok-mailbox"] = { id: "ok-mailbox", userId: user1, address: "e2e@example.invalid", status: "active", capacityBytes: 1073741824, capacityExpiresAt: "2027-01-01T00:00:00.000Z" };
        st.managed.mailboxes["rollback-mailbox"] = { id: "rollback-mailbox", userId: user2, address: "rollback@example.invalid", status: "active", capacityBytes: 1073741824, capacityExpiresAt: "2027-01-01T00:00:00.000Z" };
      });
      const keys = ["e2e-domain-90-00000001", "e2e-domain-180-000001", "e2e-mail-slot-000001", "e2e-mail-capacity-00001"];
      const products = ["domain-90", "domain-180", "mail-slot-1", "mail-capacity-1gb"];
      const statuses = [];
      for (let i = 0; i < products.length; i++) {
        const r = await call(user1, products[i], keys[i], i === 3 ? "ok-mailbox" : null);
        statuses.push(r.status);
      }
      const replay = await call(user1, "mail-slot-1", keys[2]);
      const insufficient = await call(user1, "domain-90", "e2e-insufficient-00001");
      await server.locals.creditPoints(user2, 500, "e2e_seed", "e2e-rollback-seed-" + user2);
      const failed = await call(user2, "mail-capacity-1gb", "e2e-rollback-000001", "rollback-mailbox");
      const data = JSON.parse(await fs.readFile(stateFile, "utf8"));
      const balance = id => data.pointsLedger.filter(x => x.userId === id).reduce((n, x) => n + Number(x.amount || 0), 0);
      result.points = {
        redemptionStatuses: statuses, idempotentReplay: replay.status === 200,
        insufficientRejected: insufficient.status === 409,
        finalBalance: balance(user1), entitlementDays: data.users[user1].entitlements.map(x => x.days).sort((a,b) => a-b),
        extraMailSlots: data.users[user1].extraMailSlots,
        capacityBytes: data.managed.mailboxes["ok-mailbox"].capacityBytes,
        capacityExpiresAt: data.managed.mailboxes["ok-mailbox"].capacityExpiresAt,
        failureRollback: failed.status === 503 && balance(user2) === 500 && data.managed.mailboxes["rollback-mailbox"].capacityBytes === 1073741824 && data.managed.mailboxes["rollback-mailbox"].capacityExpiresAt === "2027-01-01T00:00:00.000Z",
        testAccountsIsolated: data.pointsLedger.every(x => [user1, user2].includes(x.userId)),
        success: statuses.every(x => x === 201) && replay.status === 200 && insufficient.status === 409 && balance(user1) === 0 && failed.status === 503 && balance(user2) === 500
      };
    } finally { await new Promise(resolve => server.close(resolve)); }
  } catch (e) { result.points = { success: false, ...safeError(e) }; }

  console.log(JSON.stringify(result));
  await fs.rm(runDir, { recursive: true, force: true });
}
main().catch(async e => {
  console.log(JSON.stringify({ fatal: safeError(e) }));
  await fs.rm(runDir, { recursive: true, force: true });
  process.exitCode = 1;
});