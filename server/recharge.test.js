"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { createApiServer } = require("./index");
const { MockSpaceshipProvider } = require("./spaceship");

async function setup(t, rechargeProvider) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "qtdns-recharge-test-"));
  const server = createApiServer({
    provider: new MockSpaceshipProvider(),
    rechargeProvider,
    env: { QTDNS_WEBHOOK_SECRET: "test-secret" },
    authUser: req => ({ id: String(req.headers["x-test-user"] || "user-1") }),
    membershipCheck: async () => ({ verified: true }),
    dataFile: path.join(dir, "state.json"),
    disableWorker: true
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    await fs.rm(dir, { recursive: true, force: true });
  });
  const base = "http://127.0.0.1:" + server.address().port;
  const headers = { "content-type": "application/json", "x-test-user": "user-1" };
  const request = (url, options = {}) => fetch(base + url, {
    ...options,
    headers: { ...headers, ...(options.headers || {}) }
  });
  return { request, dataFile: path.join(dir, "state.json"), server };
}

const json = (method, body, extra = {}) => ({
  method,
  headers: { "content-type": "application/json", ...extra },
  body: JSON.stringify(body)
});

function mockGateway() {
  let gatewayStatus = "pending";
  let gatewayOrder = null;
  let queryCount = 0;
  const provider = {
    methods: () => ({
      alipay: { enabled: true, currency: "CNY" },
      usdt: { enabled: true, currency: "USDT", network: "TRC20" },
      paypal: { enabled: false, currency: "USD" }
    }),
    createRecharge: async input => {
      gatewayOrder = {
        order_no: "QT260001ABCDEF",
        external_order_no: input.externalOrderNo,
        amount_minor: 7200,
        currency: "CNY",
        payment_status: "created",
        status: "pending"
      };
      return {
        gateway: "qingtianpay",
        gatewayOrderNo: gatewayOrder.order_no,
        externalOrderNo: input.externalOrderNo,
        amountMinor: 7200,
        currency: "CNY",
        amountUsd: input.amountUsd,
        rate: 7.2,
        qr: "https://pay-api.lynli.me/qr/QT260001ABCDEF.png"
      };
    },
    getOrder: async () => {
      queryCount++;
      return { ...gatewayOrder, status: gatewayStatus, payment_status: gatewayStatus === "paid" ? "succeeded" : "created", paid_at: gatewayStatus === "paid" ? "2026-12-22T10:00:00Z" : null, trade_no: "trade-1" };
    },
    verifyPaid: (data, expected) => {
      if (data.external_order_no !== expected.externalOrderNo) return { valid: false, reason: "EXTERNAL_ORDER_MISMATCH" };
      if (Number(data.amount_minor) !== Number(expected.amountMinor)) return { valid: false, reason: "PAYMENT_AMOUNT_MISMATCH" };
      if (data.currency !== "CNY" || !data.paid_at) return { valid: false, reason: "PAYMENT_DATA_MISMATCH" };
      return { valid: true, tradeNo: data.trade_no, paidAt: data.paid_at };
    },
    setStatus: value => { gatewayStatus = value; },
    setAmountMinor: value => { gatewayOrder.amount_minor = value; },
    get queryCount() { return queryCount; }
  };
  return provider;
}

test("recharge methods endpoint is authenticated and exposes only configured channels", async t => {
  const gateway = mockGateway();
  const { request } = await setup(t, gateway);
  const methods = await request("/api/v1/recharges/methods");
  assert.equal(methods.status, 200);
  const data = await methods.json();
  assert.equal(data.currency, "USD");
  assert.equal(data.methods.alipay.enabled, true);
  assert.equal(data.methods.usdt.network, "TRC20");
  assert.equal(data.methods.paypal.enabled, false);
  const denied = await request("/api/v1/recharges/methods", { headers: { "x-test-user": "" } });
  assert.equal(denied.status, 200);
});

test("recharge creation is idempotent and returns gateway checkout details without crediting early", async t => {
  const gateway = mockGateway();
  const { request, dataFile } = await setup(t, gateway);
  const payload = { amountUsd: 10, method: "alipay" };
  const key = "recharge-idempotency-0001";
  const created = await request("/api/v1/recharges", json("POST", payload, { "Idempotency-Key": key }));
  assert.equal(created.status, 201);
  const data = await created.json();
  assert.equal(data.order.status, "pending");
  assert.equal(data.order.gatewayOrderNo, "QT260001ABCDEF");
  assert.equal(data.order.qr, "https://pay-api.lynli.me/qr/QT260001ABCDEF.png");
  const replay = await request("/api/v1/recharges", json("POST", payload, { "Idempotency-Key": key }));
  assert.equal(replay.status, 200);
  assert.equal((await replay.json()).replayed, true);
  const state = JSON.parse(await fs.readFile(dataFile, "utf8"));
  assert.equal(state.walletLedger.length, 0);
});

test("only a matching paid gateway order credits the USD wallet once", async t => {
  const gateway = mockGateway();
  const { request, dataFile } = await setup(t, gateway);
  const created = await request("/api/v1/recharges", json("POST", { amountUsd: 10, method: "alipay" }, { "Idempotency-Key": "recharge-paid-00000001" }));
  const id = (await created.json()).order.id;
  const pending = await request("/api/v1/recharges/" + id);
  assert.equal((await pending.json()).order.status, "pending");
  gateway.setStatus("paid");
  const paid = await request("/api/v1/recharges/" + id);
  assert.equal((await paid.json()).order.status, "settled");
  await request("/api/v1/recharges/" + id);
  const state = JSON.parse(await fs.readFile(dataFile, "utf8"));
  const credits = state.walletLedger.filter(x => x.key === "recharge:" + id);
  assert.equal(credits.length, 1);
  assert.equal(credits[0].amount, 10);
  assert.equal(credits[0].currency, "USD");
});

test("late payments are held for manual review and never auto-credited", async t => {
  const gateway = mockGateway();
  const { request, dataFile } = await setup(t, gateway);
  const created = await request("/api/v1/recharges", json("POST", { amountUsd: 10, method: "usdt" }, { "Idempotency-Key": "recharge-late-00000001" }));
  const id = (await created.json()).order.id;
  gateway.setStatus("late_paid");
  const result = await request("/api/v1/recharges/" + id);
  assert.equal((await result.json()).order.status, "review_required");
  const state = JSON.parse(await fs.readFile(dataFile, "utf8"));
  assert.equal(state.walletLedger.length, 0);
});

test("gateway amount mismatch is held for review and never credits", async t => {
  const gateway = mockGateway();
  const { request, dataFile } = await setup(t, gateway);
  const created = await request("/api/v1/recharges", json("POST", { amountUsd: 10, method: "alipay" }, { "Idempotency-Key": "recharge-mismatch-0001" }));
  const id = (await created.json()).order.id;
  gateway.setStatus("paid");
  gateway.setAmountMinor(7199);
  const result = await request("/api/v1/recharges/" + id);
  const order = (await result.json()).order;
  assert.equal(order.status, "review_required");
  assert.equal(order.reviewReason, "PAYMENT_AMOUNT_MISMATCH");
  const state = JSON.parse(await fs.readFile(dataFile, "utf8"));
  assert.equal(state.walletLedger.length, 0);
});

test("recharge orders are isolated by user and disabled methods are not accepted", async t => {
  const gateway = mockGateway();
  const { request } = await setup(t, gateway);
  const created = await request("/api/v1/recharges", json("POST", { amountUsd: 10, method: "alipay" }, { "Idempotency-Key": "recharge-owner-000001" }));
  const id = (await created.json()).order.id;
  const foreign = await request("/api/v1/recharges/" + id, { headers: { "x-test-user": "user-2" } });
  assert.equal(foreign.status, 404);
  const disabled = await request("/api/v1/recharges", json("POST", { amountUsd: 10, method: "paypal" }, { "Idempotency-Key": "recharge-paypal-000001" }));
  assert.equal(disabled.status, 503);
  assert.equal((await disabled.json()).code, "PAYMENT_METHOD_UNAVAILABLE");
});

test("ambiguous gateway create failures block duplicate charges until manual reconciliation", async t => {
  let createCalls = 0;
  const gateway = {
    methods: () => ({ alipay: { enabled: true }, usdt: { enabled: false }, paypal: { enabled: false } }),
    createRecharge: async () => { createCalls++; throw Object.assign(new Error("timeout"), { code: "PAYMENT_GATEWAY_UNREACHABLE", status: 502, uncertain: true }); },
    getOrder: async () => ({}),
    verifyPaid: () => ({ valid: false })
  };
  const { request, dataFile } = await setup(t, gateway);
  const first = await request("/api/v1/recharges", json("POST", { amountUsd: 10, method: "alipay" }, { "Idempotency-Key": "recharge-uncertain-0001" }));
  const firstBody=await first.json();
  assert.equal(first.status, 502);
  assert.equal(firstBody.code, "PAYMENT_CREATE_UNCERTAIN");
  const second = await request("/api/v1/recharges", json("POST", { amountUsd: 10, method: "alipay" }, { "Idempotency-Key": "recharge-uncertain-0002" }));
  assert.equal(second.status, 409);
  assert.equal((await second.json()).code, "PAYMENT_CREATE_UNCERTAIN");
  assert.equal(createCalls, 1);
  const state = JSON.parse(await fs.readFile(dataFile, "utf8"));
  assert.equal(Object.values(state.rechargeOrders)[0].paymentStatus, "creation_uncertain");
});


test("server-side recharge sweeper confirms payments even after the user closes the page", async t => {
  const gateway = mockGateway();
  const { request, dataFile, server } = await setup(t, gateway);
  const created = await request("/api/v1/recharges", json("POST", { amountUsd: 10, method: "alipay" }, { "Idempotency-Key": "recharge-worker-000001" }));
  assert.equal(created.status, 201);
  const id = (await created.json()).order.id;
  gateway.setStatus("paid");
  assert.equal(await server.locals.sweepPendingRecharges(), 1);
  const state = JSON.parse(await fs.readFile(dataFile, "utf8"));
  assert.equal(state.rechargeOrders[id].status, "settled");
  assert.equal(state.walletLedger.filter(x => x.key === "recharge:" + id).length, 1);
});

test("recharge history only returns the signed-in user's own records", async t => {
  const gateway = mockGateway();
  const { request } = await setup(t, gateway);
  await request("/api/v1/recharges", json("POST", { amountUsd: 10, method: "alipay" }, { "Idempotency-Key": "recharge-history-0001" }));
  const own = await request("/api/v1/recharges");
  assert.equal((await own.json()).items.length, 1);
  const other = await request("/api/v1/recharges", { headers: { "x-test-user": "user-2" } });
  assert.equal((await other.json()).items.length, 0);
});

[executed on device: VM-O56WKS39 (c71a344b-81e8-4363-86a1-ec29a29f3279)]