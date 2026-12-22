"use strict";

const DEFAULT_BASE_URL = "https://pay-api.lynli.me";
const METHOD_MAP = Object.freeze({
  alipay: "alipay_qr",
  usdt: "usdt_trc20",
  paypal: "paypal"
});

function paymentError(code, status = 503, extra = {}) {
  return Object.assign(new Error(code), { code, status, ...extra });
}

function safeGatewayUrl(value, hosts) {
  if (typeof value !== "string" || !value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && hosts.includes(url.hostname.toLowerCase()) ? url.toString() : null;
  } catch { return null; }
}

class QingtianPayClient {
  constructor({ env = process.env, fetchImpl = globalThis.fetch, timeoutMs = 12000 } = {}) {
    this.baseUrl = String(env.QINGTIANPAY_API_BASE || DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiKey = String(env.QINGTIANPAY_API_KEY || "").trim();
    this.fetchImpl = fetchImpl;
    this.timeoutMs = Math.max(1000, Math.min(30000, Number(timeoutMs) || 12000));
  }

  get configured() {
    return /^qt_live_[A-Za-z0-9_-]{16,}$/.test(this.apiKey);
  }

  methods() {
    return {
      alipay: { enabled: this.configured, gatewayMethod: METHOD_MAP.alipay, currency: "CNY" },
      usdt: { enabled: this.configured, gatewayMethod: METHOD_MAP.usdt, currency: "USDT", network: "TRC20" },
      paypal: { enabled: false, gatewayMethod: METHOD_MAP.paypal, currency: "USD", reason: "CHECKOUT_NOT_DOCUMENTED" }
    };
  }


  async getMethods() {
    const methods = this.methods();
    if (!this.configured) return methods;
    try {
      const health = await this.request("/api/health", { authenticated: false });
      const alipay = health.alipay && typeof health.alipay === "object" ? health.alipay : {};
      const gatewayMethods = Array.isArray(alipay.payment_methods) ? alipay.payment_methods : [];
      methods.alipay.enabled = health.ok === true && alipay.seller_id === true && gatewayMethods.includes("alipay_qr");
      methods.usdt.enabled = health.ok === true && gatewayMethods.includes("usdt_trc20");
      if (methods.usdt.enabled) {
        try {
          this.cachedRate = await this.getRate();
          this.cachedRateAt = Date.now();
          methods.usdt.enabled = Number(this.cachedRate) > 0;
        } catch { methods.usdt.enabled = false; }
      }
      methods.paypal.enabled = false;
    } catch {
      methods.alipay.enabled = false;
      methods.usdt.enabled = false;
      methods.paypal.enabled = false;
    }
    return methods;
  }

  async request(path, { method = "GET", body, authenticated = true } = {}) {
    if (typeof this.fetchImpl !== "function") throw paymentError("PAYMENT_TRANSPORT_UNAVAILABLE");
    if (authenticated && !this.configured) throw paymentError("QINGTIANPAY_NOT_CONFIGURED");
    const headers = { accept: "application/json" };
    if (authenticated) headers.authorization = "Bearer " + this.apiKey;
    if (body !== undefined) headers["content-type"] = "application/json";
    let response;
    try {
      response = await this.fetchImpl(this.baseUrl + path, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(this.timeoutMs)
      });
    } catch {
      throw paymentError("PAYMENT_GATEWAY_UNREACHABLE", 502, { uncertain: method === "POST" });
    }
    let data = {};
    try { data = await response.json(); } catch {}
    if (!response.ok) {
      const status = response.status >= 400 && response.status < 600 ? response.status : 502;
      const code = String(data.code || data.detail || data.message || "PAYMENT_GATEWAY_REJECTED")
        .replace(/[^A-Za-z0-9_.-]/g, "_").slice(0, 80);
      throw paymentError(code, status, { uncertain: method === "POST" && status >= 500 });
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      throw paymentError("PAYMENT_GATEWAY_INVALID_RESPONSE", 502);
    }
    return data;
  }

  async getRate() {
    const data = await this.request("/api/v1/rate", { authenticated: false });
    const rate = Number(data.usdt_cny);
    if (!Number.isFinite(rate) || rate <= 0 || rate > 1000) {
      throw paymentError("PAYMENT_RATE_UNAVAILABLE", 502);
    }
    return rate;
  }

  async createRecharge({ externalOrderNo, amountUsd, method, userId, rechargeId, returnUrl }) {
    const selectedMethod = String(method || "").toLowerCase();
    const gatewayMethod = METHOD_MAP[selectedMethod];
    if (!gatewayMethod) throw paymentError("PAYMENT_METHOD_UNSUPPORTED", 400);
    if (selectedMethod === "paypal") throw paymentError("PAYPAL_CHECKOUT_NOT_DOCUMENTED", 503);
    if (!this.configured) throw paymentError("QINGTIANPAY_NOT_CONFIGURED", 503);
    const ready = await this.getMethods();
    if (!ready[selectedMethod]?.enabled) throw paymentError("PAYMENT_METHOD_NOT_READY", 503);
    const usd = Number(amountUsd);
    if (!Number.isFinite(usd) || usd < 1 || usd > 50000) {
      throw paymentError("RECHARGE_AMOUNT_INVALID", 400);
    }
    const rate = this.cachedRate && Date.now() - Number(this.cachedRateAt || 0) < 30000 ? this.cachedRate : await this.getRate();
    const amountMinor = Math.round(usd * rate * 100);
    if (!Number.isSafeInteger(amountMinor) || amountMinor < 100) {
      throw paymentError("RECHARGE_AMOUNT_INVALID", 400);
    }
    const payload = {
      external_order_no: String(externalOrderNo),
      payment_method: gatewayMethod,
      amount_minor: amountMinor,
      subject: "晴天域礼账户充值",
      expires_in_seconds: 120,
      return_url: returnUrl || undefined,
    };
    const data = await this.request("/api/v1/payments", { method: "POST", body: payload });
    const orderNo = String(data.order_no || "");
    if (!orderNo) throw paymentError("PAYMENT_GATEWAY_ORDER_MISSING", 502);
    return {
      gateway: "qingtianpay",
      gatewayOrderNo: orderNo,
      externalOrderNo: String(externalOrderNo),
      method: selectedMethod,
      gatewayMethod,
      amountUsd: Number(usd.toFixed(2)),
      amountMinor,
      currency: "CNY",
      rate: Number(data.payment_rate) > 0 ? Number(data.payment_rate) : rate,
      qr: safeGatewayUrl(data.qr || data.qr_image_url, ["pay-api.lynli.me"]),
      payUrl: safeGatewayUrl(data.pay_url, ["pay.lynli.me", "pay-api.lynli.me"]),
      checkoutUrl: safeGatewayUrl(data.checkout_url, ["pay.lynli.me", "pay-api.lynli.me"]),
      paymentAddress: typeof data.payment_address === "string" ? data.payment_address : null,
      paymentAmountUsdt: data.payment_amount_usdt == null ? null : String(data.payment_amount_usdt),
      createdAt: typeof data.created_at === "string" ? data.created_at : new Date().toISOString(),
      expiresAtUnix: Number(data.expires_at_unix) || Math.floor(Date.now() / 1000) + 120
    };
  }

  async getOrder(gatewayOrderNo) {
    if (!/^[A-Za-z0-9_-]{4,128}$/.test(String(gatewayOrderNo || ""))) {
      throw paymentError("PAYMENT_ORDER_NUMBER_INVALID", 400);
    }
    return this.request("/api/v1/orders/" + encodeURIComponent(gatewayOrderNo));
  }

  verifyPaid(gatewayOrder, expected) {
    if (!gatewayOrder || typeof gatewayOrder !== "object") return { valid: false, reason: "INVALID_GATEWAY_ORDER" };
    if (String(gatewayOrder.status || "").toLowerCase() !== "paid" || String(gatewayOrder.payment_status || "").toLowerCase() !== "succeeded") {
      return { valid: false, reason: "PAYMENT_NOT_PAID" };
    }
    if (expected.gatewayOrderNo && String(gatewayOrder.order_no || "") !== String(expected.gatewayOrderNo)) {
      return { valid: false, reason: "GATEWAY_ORDER_MISMATCH" };
    }
    if (String(gatewayOrder.external_order_no || "") !== String(expected.externalOrderNo || "")) {
      return { valid: false, reason: "EXTERNAL_ORDER_MISMATCH" };
    }
    if (Number(gatewayOrder.amount_minor) !== Number(expected.amountMinor)) {
      return { valid: false, reason: "PAYMENT_AMOUNT_MISMATCH" };
    }
    if (String(gatewayOrder.currency || "").toUpperCase() !== "CNY") {
      return { valid: false, reason: "PAYMENT_CURRENCY_MISMATCH" };
    }
    if (!gatewayOrder.paid_at) return { valid: false, reason: "PAYMENT_TIMESTAMP_MISSING" };
    return {
      valid: true,
      gatewayOrderNo: String(gatewayOrder.order_no || ""),
      tradeNo: String(gatewayOrder.trade_no || ""),
      paidAt: String(gatewayOrder.paid_at)
    };
  }
}

module.exports = { QingtianPayClient, METHOD_MAP, paymentError };