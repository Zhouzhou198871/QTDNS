'use strict';

const MAIL_CLIENT_UA = "QTDNS-Transactional-Mail/1.0";

class EmailProvider {
  constructor(env = process.env, fetchImpl = fetch) {
    this.env = env;
    this.fetch = fetchImpl;
    this.mode = String(env.TRANSACTIONAL_MAIL_PROVIDER || env.EMAIL_PROVIDER_MODE || "").toLowerCase();
    this.apiBase = String(env.EMAIL_API_BASE || "").replace(/\\/+$/, "");
    this.apiKey = String(env.EMAIL_API_KEY || "");
    this.resendApiKey = String(env.RESEND_API_KEY || "");
    this.resendDomain = String(env.RESEND_SENDING_DOMAIN || env.EMAIL_FROM_DOMAIN || "lynli.me").trim().toLowerCase();
    this.resendVerified = false;
    this.lastResendProbeAt = 0;
    this.sendReady = false;
    this.mock = this.mode === "mock";
    this.ready = this.mock || Boolean(this.resendApiKey) || Boolean(this.apiBase && this.apiKey);
  }
  getStatus() { return { configured: this.ready, sendReady: this.mock || this.sendReady, mode: this.mock ? "mock" : this.ready ? this.mode : "unconfigured" }; }
  async probeResend(force = false) {
    if (!this.resendApiKey || !this.resendDomain) return { configured: false, verified: false, domain: this.resendDomain };
    if (!force && Date.now() - this.lastResendProbeAt < 30000) return { configured: true, verified: this.resendVerified, domain: this.resendDomain, cached: true };
    this.lastResendProbeAt = Date.now();
    try {
      const response = await this.fetch("https://api.resend.com/domains", { headers: { authorization: "Bearer " + this.resendApiKey, "user-agent": MAIL_CLIENT_UA }, signal: AbortSignal.timeout(8000) });
      const data = await response.json().catch(() => ({}));
      const domain = (Array.isArray(data.data) ? data.data : []).find(item => String(item.name || "").toLowerCase() === this.resendDomain);
      this.resendVerified = Boolean(response.ok && domain && String(domain.status || "").toLowerCase() === "verified");
    } catch { this.resendVerified = false; }
    return { configured: true, verified: this.resendVerified, domain: this.resendDomain };
  }
  async request(path, method = "GET", body) {
    if (!this.apiBase || !this.apiKey) throw Object.assign(new Error("TRANSACTIONAL_MAIL_PROVIDER_NOT_CONFIGURED"), { status: 503 });
    const response = await this.fetch(this.apiBase + path, {
      method,
      headers: { authorization: "Bearer " + this.apiKey, "content-type": "application/json", "user-agent": MAIL_CLIENT_UA },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15000)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error("TRANSACTIONAL_MAIL_PROVIDER_REQUEST_FAILED"), { status: response.status, data });
    return data;
  }
  async sendTransactional(message = {}) {
    if (this.mock) return { queueId: "mock-" + Date.now(), accepted: true, rejected: [] };
    if (this.resendApiKey || String(this.env.TRANSACTIONAL_MAIL_PROVIDER || "").toLowerCase() === "resend") {
      if (!this.resendApiKey) throw Object.assign(new Error("RESEND_API_KEY_NOT_CONFIGURED"), { status: 503 });
      const status = await this.probeResend();
      if (!status.verified) throw Object.assign(new Error("RESEND_SENDING_DOMAIN_NOT_VERIFIED"), { status: 503 });
      const from = String(message.from || "").trim();
      const domain = (from.match(/@([A-Za-z0-9.-]+)>?$/) || [])[1] || "";
      if (!domain || domain.toLowerCase() !== this.resendDomain) throw Object.assign(new Error("MAIL_SENDER_DOMAIN_NOT_ALLOWED"), { status: 400 });
      const response = await this.fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: "Bearer " + this.resendApiKey, "content-type": "application/json", "user-agent": MAIL_CLIENT_UA },
        body: JSON.stringify({ from, to: message.to, subject: message.subject, text: message.text, html: message.html }),
        signal: AbortSignal.timeout(15000)
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.id) throw Object.assign(new Error("RESEND_SEND_NOT_CONFIRMED"), { status: response.status || 502, code: String(data.name || data.error?.name || "RESEND_SEND_NOT_CONFIRMED") });
      this.sendReady = true;
      return { queueId: String(data.id), accepted: true, rejected: [] };
    }
    if (!this.apiBase || !this.apiKey) throw Object.assign(new Error("TRANSACTIONAL_MAIL_PROVIDER_NOT_CONFIGURED"), { status: 503 });
    const health = await this.request("/health");
    this.sendReady = health.sendReady === true;
    if (!this.sendReady) throw Object.assign(new Error("MAIL_SEND_NOT_READY"), { status: 503 });
    const result = await this.request("/send", "POST", message);
    if (result.success !== true) throw Object.assign(new Error("MAIL_SEND_NOT_CONFIRMED"), { status: 502 });
    return { queueId: result.messageId || null, accepted: true, rejected: [] };
  }
}
module.exports = { EmailProvider, createEmailProvider: (env, fetchImpl) => new EmailProvider(env, fetchImpl) };
