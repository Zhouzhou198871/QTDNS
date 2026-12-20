"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { createMonitorManager, normalizeTarget, privateIp, registrableDomain, backoffMs } = require("./monitoring");

function dependencies(overrides = {}) {
  return {
    lookup: async () => [{ address: "203.0.113.10", family: 4 }],
    httpProbe: async () => ({ status: 200 }),
    tlsProbe: async () => ({ validTo: "2030-01-01T00:00:00.000Z", daysRemaining: 1200, authorized: true }),
    resolve: async method => method === "resolve4" ? ["203.0.113.10"] : method === "resolveNs" ? ["ns1.example.com"] : [],
    domainLookup: async () => ({ available: true, expiresAt: "2030-01-01T00:00:00.000Z" }),
    fetchImpl: async () => new Response("{}", { status: 404 }),
    ...overrides
  };
}
async function managerFor(t, options = {}) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "qtdns-monitor-test-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  return createMonitorManager({ stateFile: path.join(dir, "state.json"), ...dependencies(), ...options });
}

test("monitor target validation blocks local/private endpoints and non-web protocols", () => {
  assert.equal(privateIp("127.0.0.1"), true);
  assert.equal(privateIp("10.0.0.1"), true);
  assert.equal(privateIp("8.8.8.8"), false);
  assert.equal(registrableDomain("dns.lynli.me"), "lynli.me");
  assert.equal(registrableDomain("www.example.co.uk"), "example.co.uk");
  for (const value of ["http://127.0.0.1/", "http://localhost/", "file:///etc/passwd", "https://user:pass@example.com/"]) {
    assert.throws(() => normalizeTarget(value), /MONITOR_URL_INVALID/);
  }
  assert.equal(backoffMs(1), 60000);
  assert.equal(backoffMs(5), 960000);
});

test("HTTP monitor records samples, opens an alert, supports delivery retry, acknowledgement and recovery", async t => {
  let probe = 0, deliveries = 0;
  const manager = await managerFor(t, {
    httpProbe: async () => ({ status: ++probe === 1 ? 503 : 200 }),
    notify: async () => (++deliveries === 1 ? { sent: false, reason: "DELIVERY_FAILED" } : { sent: true })
  });
  const item = await manager.create("u1", { url: "https://example.com/health", intervalMinutes: 5, failureThreshold: 1 });
  const failed = await manager.check("u1", item.id);
  assert.equal(failed.ok, false);
  assert.deepEqual(failed.alertReasons, ["HTTP_STATUS"]);
  let report = await manager.report("u1", item.id);
  assert.equal(report.samples.length, 1);
  assert.equal(report.alerts[0].deliveryStatus, "failed");
  assert.equal(report.alerts[0].deliveryAttempts, 1);
  const alertId = report.alerts[0].id;
  assert.equal(await manager.report("u2", item.id), null);
  const retried = await manager.retryAlert("u1", alertId);
  assert.equal(retried.deliveryStatus, "sent");
  const acknowledged = await manager.acknowledge("u1", alertId);
  assert.equal(acknowledged.status, "acknowledged");
  const recovered = await manager.check("u1", item.id);
  assert.equal(recovered.ok, true);
  report = await manager.report("u1", item.id);
  assert.equal(report.alerts.find(x => x.id === alertId).status, "resolved");
  assert.ok(report.alerts.some(x => x.eventType === "resolved" && x.deliveryStatus === "sent"));
  assert.equal(deliveries, 3);
  assert.equal(await manager.remove("u1", item.id), true);
  assert.equal((await manager.list("u1")).items.length, 0);
});

test("probe types execute only their own real check and SSL requires HTTPS", async t => {
  let httpCalls = 0, tlsCalls = 0, dnsCalls = 0, domainCalls = 0;
  const manager = await managerFor(t, {
    httpProbe: async () => { httpCalls++; return { status: 200 }; },
    tlsProbe: async () => { tlsCalls++; return { validTo: "2030-01-01T00:00:00.000Z", daysRemaining: 1200, authorized: true }; },
    resolve: async method => { dnsCalls++; return method === "resolve4" ? ["203.0.113.10"] : method === "resolveNs" ? ["ns1.example.com"] : []; },
    domainLookup: async () => { domainCalls++; return { available: true, expiresAt: "2030-01-01T00:00:00.000Z" }; }
  });
  await assert.rejects(manager.create("u1", { url: "http://example.com", monitorType: "ssl" }), /MONITOR_SSL_REQUIRES_HTTPS/);
  const ssl = await manager.create("u1", { url: "https://example.com", monitorType: "ssl", alertChannel: "none" });
  assert.equal((await manager.check("u1", ssl.id)).ok, true);
  assert.equal(tlsCalls, 1);
  assert.equal(httpCalls, 0);
  const dnsItem = await manager.create("u1", { url: "https://example.com", monitorType: "dns", alertChannel: "none" });
  assert.equal((await manager.check("u1", dnsItem.id)).ok, true);
  assert.equal(dnsCalls, 6);
  const domain = await manager.create("u1", { url: "https://example.com", monitorType: "domain", alertChannel: "none" });
  assert.equal((await manager.check("u1", domain.id)).ok, true);
  assert.equal(domainCalls, 1);
  assert.equal(httpCalls, 0);
});

test("paused monitors do not run and changing target resets the next-check state", async t => {
  let calls = 0;
  const manager = await managerFor(t, { httpProbe: async () => { calls++; return { status: 200 }; } });
  const item = await manager.create("u1", { url: "https://example.com/health" });
  await manager.update("u1", item.id, { enabled: false });
  assert.equal((await manager.get("u1", item.id)).status, "paused");
  await assert.rejects(manager.check("u1", item.id), /MONITOR_PAUSED/);
  await manager.runDue();
  assert.equal(calls, 0);
  const updated = await manager.update("u1", item.id, { enabled: true, url: "https://status.example.com/health" });
  assert.equal(updated.status, "pending");
  assert.equal(updated.lastCheckedAt, null);
  await manager.runDue();
  assert.equal(calls, 1);
  assert.equal((await manager.report("u1", item.id)).samples.length, 1);
});

test("default alert threshold waits for consecutive failures and clears on a successful probe", async t => {
  let probe = 0;
  const manager = await managerFor(t, { httpProbe: async () => ({ status: ++probe <= 3 ? 503 : 200 }) });
  const item = await manager.create("u1", { url: "https://example.com/health" });
  assert.equal(item.failureThreshold, 2);
  const first = await manager.check("u1", item.id);
  assert.equal(first.ok, false);
  assert.equal(first.consecutiveFailures, 1);
  assert.deepEqual(first.alertReasons, []);
  assert.equal((await manager.list("u1")).alerts.length, 0);
  const second = await manager.check("u1", item.id);
  assert.equal(second.consecutiveFailures, 2);
  assert.deepEqual(second.alertReasons, ["HTTP_STATUS"]);
  assert.equal((await manager.list("u1")).alerts.filter(x => x.eventType !== "resolved").length, 1);
  const third = await manager.check("u1", item.id);
  assert.equal(third.ok, false);
  assert.deepEqual(third.alertReasons, ["HTTP_STATUS"]);
  assert.equal((await manager.list("u1")).alerts.filter(x => x.eventType === "resolved").length, 0);
  const fourth = await manager.check("u1", item.id);
  assert.equal(fourth.ok, true);
  assert.equal(fourth.consecutiveFailures, 0);
  assert.ok((await manager.list("u1")).alerts.some(x => x.eventType === "resolved"));
});
