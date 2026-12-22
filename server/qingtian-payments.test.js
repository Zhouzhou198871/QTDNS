"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { QingtianPayClient } = require("./qingtian-payments");

function response(status, data) {
  return { ok: status >= 200 && status < 300, status, json: async () => data };
}

test("QingtianPay exposes Alipay and USDT only after a valid merchant key is configured", () => {
  const missing = new QingtianPayClient({ env: {}, fetchImpl: async () => response(200, {}) });
  assert.equal(missing.configured, false);
  assert.equal(missing.methods().alipay.enabled, false);
  assert.equal(missing.methods().usdt.enabled, false);
  assert.equal(missing.methods().paypal.enabled, false);

  const ready = new QingtianPayClient({
    env: { QINGTIANPAY_API_KEY: "qt_live_1234567890abcdefghijklmnop" },
    fetchImpl: async () => response(200, {})
  });
  assert.equal(ready.configured, true);
  assert.equal(ready.methods().alipay.enabled, true);
  assert.equal(ready.methods().usdt.network, "TRC20");
  assert.equal(ready.methods().paypal.enabled, false);
});

test("creates a CNY-denominated Alipay recharge with a locked USD/CNY rate", async () => {
  const calls = [];
  const client = new QingtianPayClient({
    env: { QINGTIANPAY_API_KEY: "qt_live_1234567890abcdefghijklmnop" },
    fetchImpl: async (url, options) => {
      calls.push({ url, options });
      if (url.endsWith("/api/health")) return response(200, { ok: true, alipay: { seller_id: true, payment_methods: ["alipay_qr", "usdt_trc20"] } });
      if (url.endsWith("/api/v1/rate")) return response(200, { usdt_cny: 7.2 });
      return response(200, {
        order_no: "QT260001ABCDEF",
        qr: "https://pay-api.lynli.me/qr/QT260001ABCDEF.png",
        expires_at_unix: 1800000000
      });
    }
  });
  const result = await client.createRecharge({
    externalOrderNo: "QTDNS-RECHARGE-00000001",
    amountUsd: 10,
    method: "alipay",
    userId: "user-1",
    rechargeId: "recharge-1"
  });
  assert.equal(result.gatewayOrderNo, "QT260001ABCDEF");
  assert.equal(result.amountMinor, 7200);
  assert.equal(result.amountUsd, 10);
  assert.equal(result.qr, "https://pay-api.lynli.me/qr/QT260001ABCDEF.png");
  assert.equal(calls[0].options.headers.authorization, undefined);
  assert.equal(calls[1].options.headers.authorization, undefined);
  assert.equal(calls[2].options.headers.authorization, "Bearer qt_live_1234567890abcdefghijklmnop");
  const payload = JSON.parse(calls[2].options.body);
  assert.equal(payload.payment_method, "alipay_qr");
  assert.equal(payload.amount_minor, 7200);
  assert.equal(payload.subject, "晴天域礼账户充值");
  assert.equal(Object.hasOwn(payload,"metadata"), false);
});

test("creates USDT TRC20 payment using the gateway exchange rate", async () => {
  const calls = [];
  const client = new QingtianPayClient({
    env: { QINGTIANPAY_API_KEY: "qt_live_1234567890abcdefghijklmnop" },
    fetchImpl: async (url, options) => {
      calls.push({ url, options });
      if (url.endsWith("/api/health")) return response(200, { ok: true, alipay: { seller_id: false, payment_methods: ["alipay_qr", "usdt_trc20"] } });
      if (url.endsWith("/api/v1/rate")) return response(200, { usdt_cny: 6.8 });
      return response(200, {
        order_no: "QT260001USDT01",
        payment_address: "TExampleAddress",
        payment_amount_usdt: "10.00"
      });
    }
  });
  const result = await client.createRecharge({
    externalOrderNo: "QTDNS-RECHARGE-00000002",
    amountUsd: 10,
    method: "usdt",
    userId: "user-2",
    rechargeId: "recharge-2"
  });
  assert.equal(JSON.parse(calls[2].options.body).payment_method, "usdt_trc20");
  assert.equal(result.paymentAddress, "TExampleAddress");
  assert.equal(result.paymentAmountUsdt, "10.00");
  assert.equal(result.amountMinor, 6800);
});

test("refuses PayPal until its create-payment contract is documented and explicitly enabled", async () => {
  const client = new QingtianPayClient({
    env: { QINGTIANPAY_API_KEY: "qt_live_1234567890abcdefghijklmnop" },
    fetchImpl: async () => response(200, { usdt_cny: 7 })
  });
  await assert.rejects(
    client.createRecharge({
      externalOrderNo: "QTDNS-RECHARGE-00000003",
      amountUsd: 10,
      method: "paypal",
      userId: "user-3",
      rechargeId: "recharge-3"
    }),
    error => error.code === "PAYPAL_CHECKOUT_NOT_DOCUMENTED"
  );
});

test("rejects unconfigured merchant before any authenticated API request", async () => {
  let calls = 0;
  const client = new QingtianPayClient({ env: {}, fetchImpl: async () => { calls++; return response(200, {}); } });
  await assert.rejects(
    client.createRecharge({
      externalOrderNo: "QTDNS-RECHARGE-00000004",
      amountUsd: 10,
      method: "alipay",
      userId: "user-4",
      rechargeId: "recharge-4"
    }),
    error => error.code === "QINGTIANPAY_NOT_CONFIGURED"
  );
  assert.equal(calls, 0);
});

test("only credits a gateway order when order number, amount, currency and paid timestamp match", () => {
  const client = new QingtianPayClient({ env: {} });
  const expected = { externalOrderNo: "QTDNS-RECHARGE-00000005", amountMinor: 7000 };
  const paid = {
    order_no: "QT260001PAID01",
    external_order_no: expected.externalOrderNo,
    status: "paid",
    payment_status: "succeeded",
    amount_minor: 7000,
    currency: "CNY",
    trade_no: "trade-1",
    paid_at: "2026-12-22T10:00:00Z"
  };
  assert.equal(client.verifyPaid(paid, expected).valid, true);
  assert.equal(client.verifyPaid({ ...paid, amount_minor: 6999 }, expected).reason, "PAYMENT_AMOUNT_MISMATCH");
  assert.equal(client.verifyPaid({ ...paid, external_order_no: "other" }, expected).reason, "EXTERNAL_ORDER_MISMATCH");
  assert.equal(client.verifyPaid({ ...paid, currency: "USD" }, expected).reason, "PAYMENT_CURRENCY_MISMATCH");
  assert.equal(client.verifyPaid({ ...paid, paid_at: null }, expected).reason, "PAYMENT_TIMESTAMP_MISSING");
  assert.equal(client.verifyPaid({ ...paid, status: "late_paid" }, expected).valid, false);
});

test("normalizes gateway transport failures without exposing authorization values", async () => {
  const client = new QingtianPayClient({
    env: { QINGTIANPAY_API_KEY: "qt_live_1234567890abcdefghijklmnop" },
    fetchImpl: async () => { throw new Error("network error"); }
  });
  await assert.rejects(client.getOrder("QT260001ABCDEF"), error => {
    assert.equal(error.code, "PAYMENT_GATEWAY_UNREACHABLE");
    assert.equal(error.status, 502);
    assert.equal(error.message.includes("qt_live_"), false);
    return true;
  });
});


test("gateway readiness keeps Alipay closed without seller ID while allowing verified USDT rate path", async () => {
  const client = new QingtianPayClient({
    env: { QINGTIANPAY_API_KEY: "qt_live_1234567890abcdefghijklmnop" },
    fetchImpl: async url => {
      if (url.endsWith("/api/health")) return response(200, { ok: true, alipay: { seller_id: false, payment_methods: ["alipay_qr", "usdt_trc20", "paypal"] } });
      if (url.endsWith("/api/v1/rate")) return response(200, { usdt_cny: 6.7 });
      throw new Error("unexpected request");
    }
  });
  const methods = await client.getMethods();
  assert.equal(methods.alipay.enabled, false);
  assert.equal(methods.usdt.enabled, true);
  assert.equal(methods.paypal.enabled, false);
});

[executed on device: VM-O56WKS39 (c71a344b-81e8-4363-86a1-ec29a29f3279)]