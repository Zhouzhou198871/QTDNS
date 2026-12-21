"use strict";
const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");
const dns = require("node:dns/promises");
const tls = require("node:tls");
const net = require("node:net");
const http = require("node:http");
const https = require("node:https");

const INTERVALS = new Set([5, 10, 30, 60]);
const TYPES = new Set(["http", "ssl", "dns", "domain", "storage", "server"]);
const CHANNELS = new Set(["safew", "none"]);
const DNS_KEYS = ["A", "AAAA", "CNAME", "MX", "TXT", "NS"];
const MAX_SAMPLES = 5000;
const MAX_ALERTS = 2000;

function registrableDomain(host) {
  const parts = String(host || "").toLowerCase().split(".").filter(Boolean);
  if (parts.length <= 2) return parts.join(".");
  const suffix2 = parts.slice(-2).join(".");
  const twoLevel = new Set(["co.uk", "org.uk", "ac.uk", "com.au", "net.au", "org.au", "co.nz", "com.cn", "net.cn", "org.cn", "com.hk", "com.sg", "com.tw", "co.jp", "com.br", "com.in", "co.in", "co.za"]);
  return parts.slice(twoLevel.has(suffix2) ? -3 : -2).join(".");
}
function privateIp(ip) {
  if (net.isIP(ip) === 4) {
    const a = ip.split(".").map(Number);
    return a[0] === 10 || a[0] === 127 || a[0] === 0 || a[0] === 169 && a[1] === 254 || a[0] === 172 && a[1] >= 16 && a[1] <= 31 || a[0] === 192 && a[1] === 168 || a[0] >= 224;
  }
  if (net.isIP(ip) === 6) {
    const v = ip.toLowerCase();
    if (v.startsWith("::ffff:")) { const mapped = v.slice(7); if (net.isIP(mapped) === 4) return privateIp(mapped); }
    return v === "::1" || v === "::" || /^f[cd]/i.test(v) || /^fe[89ab]/i.test(v) || /^ff/i.test(v) || v.startsWith("2001:db8:");
  }
  return true;
}
function normalizeTarget(value) {
  let u;
  try { u = new URL(String(value || "")); } catch { throw Error("MONITOR_URL_INVALID"); }
  if (!["http:", "https:"].includes(u.protocol) || u.username || u.password ||
      (u.port && u.port !== "80" && u.port !== "443") || u.hostname === "localhost" ||
      u.hostname.endsWith(".local") || net.isIP(u.hostname) && privateIp(u.hostname)) throw Error("MONITOR_URL_INVALID");
  u.hash = "";
  return u;
}
async function lookupPublic(host) {
  const rows = await dns.lookup(host, { all: true, verbatim: true });
  if (!rows.length || rows.some(x => privateIp(x.address))) throw Error("MONITOR_TARGET_BLOCKED");
  return rows;
}
async function resolveOptional(method, host) {
  try { return await dns[method](host); }
  catch (e) {
    if (["ENODATA", "ENOTFOUND", "ESERVFAIL", "EREFUSED", "ETIMEOUT", "ENOTIMP"].includes(e.code)) return [];
    throw e;
  }
}
function requestPinned(target, addresses, timeoutMs = 12000) {
  const transport = target.protocol === "https:" ? https : http;
  const address = addresses[0];
  return new Promise((resolve, reject) => {
    const req = transport.request({
      protocol: target.protocol, hostname: target.hostname, port: target.port || (target.protocol === "https:" ? 443 : 80),
      path: target.pathname + target.search, method: "GET", agent: false, timeout: timeoutMs,
      headers: { "user-agent": "QTDNS-Monitor/2.0", accept: "*/*" },
      lookup: (_host, _opts, cb) => cb(null, address.address, address.family)
    }, res => {
      const status = res.statusCode || 0;
      res.on("error", () => {});
      resolve({ status });
      res.destroy();
    });
    req.on("timeout", () => req.destroy(Error("HTTP_TIMEOUT")));
    req.on("error", reject);
    req.end();
  });
}
function connectTls(host, address, port = 443) {
  return new Promise((resolve, reject) => {
    const socket = tls.connect({
      host: address.address, port, servername: host, rejectUnauthorized: false, timeout: 8000,
      family: address.family
    }, () => {
      const cert = socket.getPeerCertificate();
      const out = cert && cert.valid_to ? {
        validTo: new Date(cert.valid_to).toISOString(),
        daysRemaining: Math.ceil((Date.parse(cert.valid_to) - Date.now()) / 86400000),
        authorized: socket.authorized === true,
        authorizationError: socket.authorizationError || null
      } : null;
      socket.end();
      resolve(out);
    });
    socket.once("error", reject);
    socket.once("timeout", () => { socket.destroy(); reject(Error("TLS_TIMEOUT")); });
  });
}
async function lookupDomainExpiry(zone, fetchImpl) {
  const response = await fetchImpl("https://rdap.org/domain/" + encodeURIComponent(zone), {
    signal: AbortSignal.timeout(6000), headers: { accept: "application/rdap+json" }, redirect: "error"
  });
  if (!response.ok) return { available: false, expiresAt: null };
  const data = await response.json();
  const events = Array.isArray(data.events) ? data.events : [];
  const event = events.find(x => /expiration/i.test(String(x.eventAction || "")));
  const registrar = (data.entities || []).find(x => (x.roles || []).includes("registrar"));
  return {
    available: true,
    expiresAt: event && event.eventDate ? event.eventDate : null,
    createdAt: (events.find(x => /registration/i.test(String(x.eventAction || ""))) || {}).eventDate || null,
    updatedAt: (events.find(x => /last changed/i.test(String(x.eventAction || ""))) || {}).eventDate || null,
    registrar: registrar?.vcardArray?.[1]?.find(x => x[0] === "fn")?.[3] || registrar?.handle || null,
    statuses: Array.isArray(data.status) ? data.status.slice(0, 20) : [],
    nameservers: Array.isArray(data.nameservers) ? data.nameservers.map(x => String(x.ldhName || x.unicodeName || "")).filter(Boolean).slice(0, 20) : [],
    handle: String(data.handle || "").slice(0, 128)
  };
}
function normalizedDns(rows) {
  return {
    A: rows.A || [], AAAA: rows.AAAA || [], CNAME: rows.CNAME || [],
    MX: (rows.MX || []).map(x => ({ exchange: x.exchange, priority: x.priority })),
    TXT: (rows.TXT || []).map(x => Array.isArray(x) ? x.join("") : String(x)), NS: rows.NS || []
  };
}
function changedDns(previous, current) {
  if (!previous) return [];
  return DNS_KEYS.filter(k => {
    const norm = v => JSON.stringify((v || []).map(x => typeof x === "object" ? JSON.stringify(x) : String(x)).sort());
    return norm(previous[k]) !== norm(current[k]);
  });
}
function backoffMs(attempts) { return Math.min(60 * 60 * 1000, 60 * 1000 * (2 ** Math.max(0, attempts - 1))); }

function createMonitorManager({
  stateFile = "/var/lib/qtdns/qtdns-monitor-state.json", fetchImpl = fetch,
  notify = async () => ({ sent: false, reason: "NOT_CONFIGURED" }),
  lookup = lookupPublic, resolve = resolveOptional, httpProbe,
  tlsProbe = connectTls, domainLookup = lookupDomainExpiry, resourceCheck = async () => ({ ok: false, error: "RESOURCE_MONITOR_NOT_CONFIGURED" })
} = {}) {
  const probeHttp = httpProbe || (fetchImpl === fetch ? requestPinned : async (target, _addresses, timeoutMs) => {
    const response = await fetchImpl(target.toString(), { method: "GET", redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(timeoutMs), headers: { "user-agent": "QTDNS-Monitor/2.0" } });
    try { await response.body?.cancel(); } catch {}
    return { status: response.status };
  });
  let state = null, chain = Promise.resolve(), syncChain = Promise.resolve(), running = false;
  async function load() {
    if (state) return;
    try { state = JSON.parse(await fs.readFile(stateFile, "utf8")); }
    catch (e) { if (e.code !== "ENOENT") throw e; state = { monitors: {}, samples: [], alerts: [] }; }
    state.monitors ||= {}; state.samples ||= []; state.alerts ||= [];
    for (const a of state.alerts) {
      a.deliveryAttempts = Number(a.deliveryAttempts || 0);
      if (a.deliveryStatus === "failed" && !a.nextAttemptAt) a.nextAttemptAt = new Date(Date.now() + backoffMs(a.deliveryAttempts)).toISOString();
    }
  }
  async function persist() {
    await fs.mkdir(path.dirname(stateFile), { recursive: true });
    const tmp = stateFile + "." + crypto.randomUUID() + ".tmp";
    await fs.writeFile(tmp, JSON.stringify(state), { mode: 0o600 });
    await fs.rename(tmp, stateFile);
  }
  async function mutate(fn) {
    const task = chain.then(async () => { await load(); const value = await fn(state); await persist(); return value; });
    chain = task.catch(() => {});
    return task;
  }
  async function get(userId, id) {
    await load(); const item = state.monitors[id];
    return item && item.userId === String(userId) ? item : null;
  }
  async function list(userId) {
    await load();
    const items = Object.values(state.monitors).filter(x => x.userId === String(userId))
      .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    const alerts = state.alerts.filter(x => x.userId === String(userId));
    return { items, alerts: alerts.slice(-100).reverse(), total: items.length };
  }
  async function create(userId, { url, name, resourceId = "", managedBy = "user", intervalMinutes = 5, monitorType = "http", alertChannel = "safew", failureThreshold = 2, enabled = true } = {}) {
    const interval = Number(intervalMinutes), serviceResource = ["storage", "server"].includes(monitorType);
    if (!Number.isInteger(interval) || !INTERVALS.has(interval)) throw Error("MONITOR_INTERVAL_INVALID");
    if (!TYPES.has(monitorType) || !CHANNELS.has(alertChannel)) throw Error("MONITOR_CONFIG_INVALID");
    if (![1, 2, 3, 5].includes(Number(failureThreshold))) throw Error("MONITOR_FAILURE_THRESHOLD_INVALID");
    let target = null, resolved = [];
    if (serviceResource) {
      resourceId = String(resourceId || "").trim();
      if (!/^[A-Za-z0-9_-]{1,128}$/.test(resourceId)) throw Error("MONITOR_RESOURCE_ID_INVALID");
    } else {
      target = normalizeTarget(url);
      if (monitorType === "ssl" && target.protocol !== "https:") throw Error("MONITOR_SSL_REQUIRES_HTTPS");
      if (!["dns", "domain"].includes(monitorType)) resolved = await lookup(target.hostname);
    }
    const displayTarget = target ? target.toString() : "resource://" + monitorType + "/" + encodeURIComponent(resourceId);
    const now = new Date().toISOString();
    const item = {
      id: crypto.randomBytes(9).toString("hex"), userId: String(userId), url: displayTarget, hostname: target?.hostname || null,
      resourceId: serviceResource ? resourceId : null, managedBy: managedBy === "platform" ? "platform" : "user",
      name: String(name || target?.hostname || (monitorType === "storage" ? "对象存储资源" : "云服务器实例")).trim().slice(0, 80),
      intervalMinutes: interval, monitorType, alertChannel, failureThreshold: Number(failureThreshold),
      enabled: enabled !== false, status: enabled === false ? "paused" : "pending",
      createdAt: now, updatedAt: now, lastCheckedAt: null, lastResult: null, previousDns: null, consecutiveFailures: 0
    };
    await mutate(s => { s.monitors[item.id] = item; });
    return { ...item, resolvedAddresses: resolved.map(x => x.address) };
  }
  async function deliverAlert(alertId, force = false) {
    const alert = await (async () => { await load(); return state.alerts.find(x => x.id === alertId) || null; })();
    if (!alert || alert.deliveryStatus === "sent" || alert.status === "resolved" && alert.eventType !== "resolved") return false;
    if (!force && alert.nextAttemptAt && Date.parse(alert.nextAttemptAt) > Date.now()) return false;
    const monitor = await get(alert.userId, alert.monitorId);
    if (!monitor || monitor.alertChannel === "none") {
      await mutate(s => { const current = s.alerts.find(x => x.id === alertId); if (current) { current.deliveryStatus = "disabled"; current.deliveryReason = monitor ? "CHANNEL_DISABLED" : "MONITOR_REMOVED"; current.nextAttemptAt = null; } });
      return false;
    }
    let delivery;
    try { delivery = await notify(alert.userId, { title: alert.eventType === "resolved" ? "监控恢复通知" : alert.severity === "critical" ? "P1 严重故障告警" : "P2 监控异常提醒", text: (alert.severity === "critical" ? "【P1 严重】" : alert.severity === "warning" ? "【P2 警告】" : "") + alert.text, severity: alert.severity || "info", eventType: alert.eventType, alertId: alert.id }); }
    catch { delivery = { sent: false, reason: "DELIVERY_FAILED" }; }
    await mutate(s => {
      const current = s.alerts.find(x => x.id === alertId);
      if (!current || current.deliveryStatus === "sent") return;
      current.deliveryAttempts = Number(current.deliveryAttempts || 0) + 1;
      current.lastAttemptAt = new Date().toISOString();
      current.deliveryStatus = delivery.sent ? "sent" : "failed";
      current.deliveryReason = delivery.sent ? null : String(delivery.reason || "DELIVERY_FAILED").slice(0, 64);
      current.nextAttemptAt = delivery.sent || current.deliveryAttempts >= 5 ? null : new Date(Date.now() + backoffMs(current.deliveryAttempts)).toISOString();
    });
    return delivery.sent === true;
  }
  async function openAlert(userId, item, reasons, stamp) {
    const severity = reasons.some(x => /CRITICAL|EXPIRED|UNHEALTHY|FAILED|TIMEOUT|INVALID|MISSING/.test(String(x))) ? "critical" : "warning";
    const existing = (await list(userId)).alerts.find(a => a.monitorId === item.id && a.status !== "resolved" && a.eventType !== "resolved");
    if (existing) {
      const rank = { info: 0, warning: 1, critical: 2 };
      const escalated = (rank[severity] || 0) > (rank[existing.severity] || 0);
      await mutate(s => {
        const current = s.alerts.find(a => a.id === existing.id);
        if (!current) return;
        current.reasons = [...new Set([...(current.reasons || []), ...reasons])];
        current.severity = escalated ? severity : (current.severity || severity);
        current.updatedAt = stamp;
        if (escalated) {
          current.status = "open";
          current.deliveryStatus = item.alertChannel === "none" ? "disabled" : "pending";
          current.deliveryAttempts = 0;
          current.deliveryReason = null;
          current.nextAttemptAt = null;
          current.text = item.name + " 故障级别升级：" + current.reasons.join("、") + "。";
        }
      });
      if (escalated) await deliverAlert(existing.id, true);
      return (await list(userId)).alerts.find(a => a.id === existing.id) || existing;
    }
    const alert = {
      id: crypto.randomUUID(), userId: String(userId), monitorId: item.id, monitorName: item.name,
      eventType: "triggered", checkedAt: stamp, reasons, severity, status: "open",
      text: item.name + " 检测到异常：" + reasons.join("、") + "。", deliveryStatus: item.alertChannel === "none" ? "disabled" : "pending",
      deliveryAttempts: 0, deliveryReason: null, nextAttemptAt: null
    };
    await mutate(s => { s.alerts.push(alert); s.alerts = s.alerts.slice(-MAX_ALERTS); });
    await deliverAlert(alert.id, true);
    return alert;
  }
  async function resolveAlert(userId, item, stamp) {
    const current = (await list(userId)).alerts.find(a => a.monitorId === item.id && a.status !== "resolved" && a.eventType !== "resolved");
    if (!current) return null;
    await mutate(s => {
      const a = s.alerts.find(x => x.id === current.id);
      if (a) { a.status = "resolved"; a.resolvedAt = stamp; a.resolution = "检测恢复正常"; }
    });
    const recovery = {
      id: crypto.randomUUID(), userId: String(userId), monitorId: item.id, monitorName: item.name,
      eventType: "resolved", checkedAt: stamp, resolvedAt: stamp, reasons: current.reasons || [],
      severity: "info", status: "resolved", text: item.name + " 已恢复正常。", deliveryStatus: item.alertChannel === "none" ? "disabled" : "pending",
      deliveryAttempts: 0, deliveryReason: null, nextAttemptAt: null
    };
    await mutate(s => { s.alerts.push(recovery); s.alerts = s.alerts.slice(-MAX_ALERTS); });
    await deliverAlert(recovery.id, true);
    return recovery;
  }
  async function check(userId, id) {
    const item = await get(userId, id);
    if (!item) throw Error("MONITOR_NOT_FOUND");
    if (item.enabled === false) throw Error("MONITOR_PAUSED");
    const started = Date.now(), stamp = new Date().toISOString();
    const result = {
      monitorType: item.monitorType, httpStatus: null, responseMs: null, ok: false, error: null, tls: null,
      dns: normalizedDns({}), domainExpiresAt: null, domainWhois: null, service: null, dnsChangedTypes: [], nsChanged: false
    };
    if (["storage", "server"].includes(item.monitorType)) {
      try {
        const snapshot = await resourceCheck(String(userId), item.monitorType, String(item.resourceId || ""));
        result.service = snapshot || null;
        result.responseMs = Date.now() - started;
        result.ok = snapshot?.ok === true;
        result.error = result.ok ? null : String(snapshot?.error || "RESOURCE_CHECK_FAILED");
      } catch (e) {
        result.responseMs = Date.now() - started;
        result.error = String(e.message || "RESOURCE_CHECK_FAILED").slice(0, 64);
      }
    } else {
      const target = normalizeTarget(item.url);
      let addresses;
      if (item.monitorType === "domain") addresses = [];
      else { try { addresses = await lookup(target.hostname); }
      catch (e) { result.error = e.message === "MONITOR_TARGET_BLOCKED" ? "TARGET_BLOCKED" : "DNS_LOOKUP_FAILED"; } }
      if (addresses) {
      if (item.monitorType === "http") {
        try {
          const response = await probeHttp(target, addresses, 12000);
          result.httpStatus = response.status;
          result.responseMs = Date.now() - started;
          result.ok = response.status >= 200 && response.status < 400;
          if (!result.ok) result.error = "HTTP_STATUS";
        } catch (e) {
          result.responseMs = Date.now() - started;
          result.error = e.message === "HTTP_TIMEOUT" ? "HTTP_TIMEOUT" : "HTTP_PROBE_FAILED";
        }
      } else if (item.monitorType === "ssl") {
        try {
          result.tls = await tlsProbe(target.hostname, addresses[0], Number(target.port || 443));
          result.responseMs = Date.now() - started;
          result.ok = !!result.tls && result.tls.authorized === true && result.tls.daysRemaining > 0;
          if (!result.tls) result.error = "TLS_CERTIFICATE_MISSING";
          else if (!result.tls.authorized) result.error = "TLS_INVALID";
          else if (result.tls.daysRemaining <= 0) result.error = "TLS_EXPIRED";
        } catch (e) { result.responseMs = Date.now() - started; result.error = e.message === "TLS_TIMEOUT" ? "TLS_TIMEOUT" : "TLS_PROBE_FAILED"; }
      } else if (item.monitorType === "dns") {
        try {
          const h = target.hostname, zone = registrableDomain(h);
          const [A, AAAA, CNAME, MX, TXT, NS] = await Promise.all([
            resolve("resolve4", h), resolve("resolve6", h), resolve("resolveCname", h),
            resolve("resolveMx", zone), resolve("resolveTxt", zone), resolve("resolveNs", zone)
          ]);
          result.dns = normalizedDns({ A, AAAA, CNAME, MX, TXT, NS });
          result.dnsChangedTypes = changedDns(item.previousDns, result.dns);
          result.nsChanged = result.dnsChangedTypes.includes("NS");
          result.responseMs = Date.now() - started;
          result.ok = Boolean(A.length || AAAA.length || CNAME.length || NS.length);
          if (!result.ok) result.error = "DNS_RECORDS_NOT_FOUND";
        } catch { result.responseMs = Date.now() - started; result.error = "DNS_QUERY_FAILED"; }
      } else if (item.monitorType === "domain") {
        try {
          const expiry = await domainLookup(registrableDomain(target.hostname), fetchImpl);
          result.domainExpiresAt = expiry.expiresAt || null;
          result.domainWhois = {
            registrar: expiry.registrar || null, statuses: expiry.statuses || [],
            nameservers: expiry.nameservers || [], createdAt: expiry.createdAt || null,
            updatedAt: expiry.updatedAt || null, handle: expiry.handle || null
          };
          result.responseMs = Date.now() - started;
          result.ok = expiry.available === true;
          if (!result.ok) result.error = "DOMAIN_LOOKUP_UNAVAILABLE";
        } catch { result.responseMs = Date.now() - started; result.error = "DOMAIN_LOOKUP_FAILED"; }
      }
      }
    }
    const failureThreshold = Number(item.failureThreshold || 2);
    const consecutiveFailures = result.ok ? 0 : Number(item.consecutiveFailures || 0) + 1;
    const reasons = [];
    if (!result.ok && consecutiveFailures >= failureThreshold) reasons.push(result.error || "CHECK_FAILED");
    if (item.monitorType === "ssl" && result.tls?.daysRemaining <= 7 && result.tls.daysRemaining > 0) reasons.push("TLS_EXPIRING");
    if (item.monitorType === "dns" && result.dnsChangedTypes.length) reasons.push("DNS_CHANGED");
    if (item.monitorType === "domain" && result.domainExpiresAt && Date.parse(result.domainExpiresAt) - Date.now() <= 30 * 86400000) reasons.push("DOMAIN_EXPIRING");
    if (item.monitorType === "storage" && Array.isArray(result.service?.alertReasons)) reasons.push(...result.service.alertReasons);
    if (item.monitorType === "server" && Array.isArray(result.service?.alertReasons)) reasons.push(...result.service.alertReasons);
    const sample = { id: crypto.randomUUID(), monitorId: id, userId: String(userId), checkedAt: stamp, ...result, consecutiveFailures, failureThreshold, alertReasons: [...new Set(reasons)] };
    await mutate(s => {
      s.samples.push(sample); s.samples = s.samples.slice(-MAX_SAMPLES);
      const x = s.monitors[id];
      if (x) {
        x.status = result.ok ? (reasons.length ? "warning" : "active") : (consecutiveFailures >= failureThreshold ? "failed" : "warning");
        x.lastCheckedAt = stamp;
        x.lastResult = { monitorType: item.monitorType, httpStatus: result.httpStatus, responseMs: result.responseMs, ok: result.ok, error: result.error, tls: result.tls, domainExpiresAt: result.domainExpiresAt, domainWhois: result.domainWhois, service: result.service, dnsChangedTypes: result.dnsChangedTypes, alertReasons: sample.alertReasons, consecutiveFailures, failureThreshold };
        x.updatedAt = stamp;
        x.consecutiveFailures = consecutiveFailures;
        if (item.monitorType === "dns" && result.ok) x.previousDns = result.dns;
      }
    });
    if (reasons.length) await openAlert(userId, item, [...new Set(reasons)], stamp);
    else if (result.ok) await resolveAlert(userId, item, stamp);
    return sample;
  }
  async function report(userId, id) {
    const item = await get(userId, id); if (!item) return null;
    await load();
    const samples = state.samples.filter(x => x.userId === String(userId) && x.monitorId === id).slice(-200);
    const alerts = state.alerts.filter(x => x.userId === String(userId) && x.monitorId === id).slice(-100);
    return { monitor: item, samples, alerts, total: samples.length };
  }
  async function update(userId, id, b = {}) {
    const item = await get(userId, id); if (!item) throw Error("MONITOR_NOT_FOUND");
    const target = normalizeTarget(b.url || item.url), interval = Number(b.intervalMinutes ?? item.intervalMinutes);
    const type = b.monitorType ?? item.monitorType, channel = b.alertChannel ?? item.alertChannel, failureThreshold = Number(b.failureThreshold ?? item.failureThreshold ?? 2);
    if (!Number.isInteger(interval) || !INTERVALS.has(interval)) throw Error("MONITOR_INTERVAL_INVALID");
    if (!TYPES.has(type) || !CHANNELS.has(channel)) throw Error("MONITOR_CONFIG_INVALID");
    if (![1, 2, 3, 5].includes(failureThreshold)) throw Error("MONITOR_FAILURE_THRESHOLD_INVALID");
    if (type === "ssl" && target.protocol !== "https:") throw Error("MONITOR_SSL_REQUIRES_HTTPS");
    await lookup(target.hostname);
    if (["storage", "server"].includes(type)) throw Error("MONITOR_MANAGED_RESOURCE_CONFIG");
    const changed = target.toString() !== item.url || type !== item.monitorType || failureThreshold !== Number(item.failureThreshold || 2);
    await mutate(s => {
      const x = s.monitors[id]; x.url = target.toString(); x.hostname = target.hostname;
      x.name = String(b.name || x.name).trim().slice(0, 80) || target.hostname;
      x.intervalMinutes = interval; x.monitorType = type; x.alertChannel = channel; x.failureThreshold = failureThreshold;
      if (b.enabled !== undefined) x.enabled = b.enabled === true;
      if (changed) { x.lastCheckedAt = null; x.lastResult = null; x.previousDns = null; x.consecutiveFailures = 0; }
      x.status = x.enabled === false ? "paused" : changed || !x.lastCheckedAt ? "pending" : x.status;
      x.updatedAt = new Date().toISOString();
    });
    return get(userId, id);
  }
  async function remove(userId, id) {
    const item = await get(userId, id); if (!item) return false;
    await mutate(s => { delete s.monitors[id]; s.samples = s.samples.filter(x => x.monitorId !== id || x.userId !== String(userId)); s.alerts = s.alerts.filter(x => x.monitorId !== id || x.userId !== String(userId)); });
    return true;
  }
  async function acknowledge(userId, alertId) {
    let found = false;
    await mutate(s => {
      const a = s.alerts.find(x => x.id === alertId && x.userId === String(userId));
      if (!a) return;
      found = true;
      if (a.status === "open") { a.status = "acknowledged"; a.acknowledgedAt = new Date().toISOString(); a.acknowledgedBy = String(userId); }
    });
    return found ? (await list(userId)).alerts.find(x => x.id === alertId) || null : null;
  }
  async function retryAlert(userId, alertId) {
    await load();
    const a = state.alerts.find(x => x.id === alertId && x.userId === String(userId));
    if (!a) return null;
    if (a.status === "resolved" && a.eventType !== "resolved") return a;
    if (a.deliveryStatus === "sent") return a;
    await mutate(s => { const x = s.alerts.find(v => v.id === alertId && v.userId === String(userId)); if (x) { x.deliveryStatus = "pending"; x.deliveryReason = null; x.nextAttemptAt = null; x.deliveryAttempts = 0; } });
    await deliverAlert(alertId, true);
    return (await list(userId)).alerts.find(x => x.id === alertId) || null;
  }
  async function syncResourcesLocked(userId, { domains = [], storage = [], servers = [] } = {}) {
    await load();
    const wanted = [];
    for (const d of domains) {
      const host = String(d.domain || "").trim().toLowerCase();
      if (!host) continue;
      wanted.push({ key: "dns:" + host, options: { url: "https://" + host + "/", name: host + " · DNS 解析", monitorType: "dns" } });
      wanted.push({ key: "domain:" + host, options: { url: "https://" + host + "/", name: host + " · WHOIS / RDAP", monitorType: "domain" } });
    }
    for (const x of storage) wanted.push({ key: "storage:" + String(x.id), options: { resourceId: String(x.id), name: String(x.name || "对象存储") + " · 资源健康", monitorType: "storage" } });
    for (const x of servers) wanted.push({ key: "server:" + String(x.id), options: { resourceId: String(x.id), name: String(x.name || x.hostname || "云服务器") + " · 实例健康", monitorType: "server" } });
    const userMonitors = Object.values(state.monitors).filter(x => x.userId === String(userId) && x.managedBy !== "platform");
    for (const row of wanted) {
      const host = row.options.url ? (() => { try { return new URL(row.options.url).hostname; } catch { return ""; } })() : "";
      const duplicate = userMonitors.some(x => x.monitorType === row.options.monitorType && (x.hostname === host || x.resourceId === row.options.resourceId));
      if (duplicate) row.skip = true;
    }
    const existing = Object.values(state.monitors).filter(x => x.userId === String(userId) && x.managedBy === "platform");
    const byKey = new Map(existing.map(x => [x.resourceKey, x]));
    const keep = new Set(wanted.filter(x => !x.skip).map(x => x.key));
    for (const row of wanted) {
      if (row.skip) continue;
      const found = byKey.get(row.key);
      if (found) continue;
      const item = await create(userId, { ...row.options, managedBy: "platform", intervalMinutes: 5, failureThreshold: 2, alertChannel: "safew", enabled: true });
      await mutate(s => { const saved = s.monitors[item.id]; if (saved) saved.resourceKey = row.key; });
    }
    const stale = existing.filter(x => !keep.has(x.resourceKey));
    if (stale.length) await mutate(s => {
      const ids = new Set(stale.map(x => x.id));
      for (const id of ids) delete s.monitors[id];
      s.samples = s.samples.filter(x => !ids.has(x.monitorId));
      s.alerts = s.alerts.filter(x => !ids.has(x.monitorId));
    });
    return list(userId);
  }
  async function runDue() {
    if (running) return { skipped: true };
    running = true;
    try {
      await load();
      const dueAlerts = state.alerts.filter(a => (a.status !== "resolved" || a.eventType === "resolved") && (a.deliveryStatus === "pending" || a.deliveryStatus === "failed" && a.deliveryAttempts < 5 && (!a.nextAttemptAt || Date.parse(a.nextAttemptAt) <= Date.now()))).map(a => a.id);
      const parallel = async (rows, limit, fn) => {
        for (let i = 0; i < rows.length; i += limit) await Promise.all(rows.slice(i, i + limit).map(async row => { try { await fn(row); } catch {} }));
      };
      await parallel(dueAlerts, 5, id => deliverAlert(id));
      await load();
      const now = Date.now();
      const items = Object.values(state.monitors).filter(x => x.enabled !== false && (!x.lastCheckedAt || now - Date.parse(x.lastCheckedAt) >= x.intervalMinutes * 60000));
      await parallel(items, 5, x => check(x.userId, x.id));
      return { checked: items.length, deliveryRetries: dueAlerts.length, concurrency: 5 };
    } finally { running = false; }
  }
  function syncResources(userId, resources) {
    const task = syncChain.then(() => syncResourcesLocked(userId, resources));
    syncChain = task.catch(() => {});
    return task;
  }
  async function all(userId) {
    await load();
    return Object.values(state.monitors).filter(x => !userId || x.userId === String(userId));
  }
  return { create, get, list, check, report, remove, update, runDue, all, acknowledge, retryAlert, syncResources };
}
module.exports = { createMonitorManager, normalizeTarget, privateIp, registrableDomain, changedDns, backoffMs };
