'use strict';

const crypto = require('node:crypto');
const { BRAND, renderMailTemplate } = require('./mail-templates');

const EMAIL_RE = /^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?)+$/i;
const CODE_TTL_MS = 10 * 60 * 1000;
const CODE_COOLDOWN_MS = 60 * 1000;
const HOURLY_CODE_LIMIT = 5;
const MAX_DELIVERIES = 1000;
const SUBJECTS = Object.freeze({
  register: '晴天域礼注册验证码',
  reset: '晴天域礼密码重置验证码',
  purchase: '晴天域礼购买成功通知',
  expiry: '晴天域礼域名到期提醒',
  domainUpdate: '晴天域礼域名管理通知',
  system: '晴天域礼服务通知'
});

function fail(code, status) {
  return Object.assign(new Error(code), { code, status });
}
function hashCode(salt, userId, email, code) {
  return crypto.createHash('sha256').update([salt, userId, email, code].join(':')).digest('hex');
}
function maskEmail(value) {
  const [local, domain] = String(value || '').split('@');
  if (!local || !domain) return '***';
  return (local.length < 3 ? local.slice(0, 1) : local.slice(0, 2)) + '***@' + domain;
}
function safeReason(error) {
  const value = String(error?.code || error?.message || 'MAIL_DELIVERY_FAILED');
  return /^[A-Z0-9_:-]{1,80}$/.test(value) ? value : 'MAIL_DELIVERY_FAILED';
}
function safePayload(input = {}) {
  const variant = ['purchase', 'expiry', 'domainUpdate', 'system'].includes(input.variant) ? input.variant : 'system';
  const intro = Array.isArray(input.intro) ? input.intro.slice(0, 8).map(x => String(x).slice(0, 500)) : [];
  const rows = Array.isArray(input.rows) ? input.rows.slice(0, 12).map(row => ({
    icon: String(row?.icon || '•').slice(0, 8),
    label: String(row?.label || '').slice(0, 80),
    value: String(row?.value ?? '').slice(0, 300),
    accent: row?.accent === true
  })) : [];
  return {
    variant,
    title: String(input.title || '').slice(0, 100),
    subtitle: String(input.subtitle || '').slice(0, 160),
    subject: String(input.subject || SUBJECTS[variant]).slice(0, 160),
    intro,
    rows,
    buttonLabel: String(input.buttonLabel || '').slice(0, 80),
    buttonUrl: String(input.buttonUrl || BRAND.siteUrl).slice(0, 500),
    note: String(input.note || '').slice(0, 500)
  };
}
function plainText(payload) {
  return [
    payload.title || SUBJECTS[payload.variant],
    ...payload.intro,
    ...payload.rows.map(row => row.label + ': ' + row.value),
    payload.note,
    BRAND.siteUrl,
    '客服：' + BRAND.support
  ].filter(Boolean).join('\n');
}

function createTransactionalMailService({ read, mutate, transport = null, from = BRAND.from, clock = () => new Date(), codeGenerator = () => String(crypto.randomInt(0, 1000000)).padStart(6, '0') }) {
  if (typeof read !== 'function' || typeof mutate !== 'function') throw new TypeError('READ_AND_MUTATE_REQUIRED');
  const now = () => clock().getTime();
  const iso = () => clock().toISOString();

  async function updateDelivery(id, patch) {
    return mutate(state => {
      state.emailDeliveryLogs ||= [];
      const record = state.emailDeliveryLogs.find(item => item.id === id);
      if (!record) return null;
      Object.assign(record, patch, { updatedAt: iso() });
      return { ...record };
    });
  }

  async function addDelivery({ userId, email, variant, subject, status = 'pending', reason = null, payload = null, idempotencyKey = null }) {
    const record = {
      id: crypto.randomUUID(),
      userId: String(userId),
      recipient: maskEmail(email),
      variant,
      subject,
      status,
      reason,
      queueId: null,
      attempts: 0,
      idempotencyKey: idempotencyKey ? String(idempotencyKey).slice(0, 180) : null,
      payload,
      createdAt: iso(),
      updatedAt: iso()
    };
    await mutate(state => {
      state.emailDeliveryLogs ||= [];
      state.emailDeliveryLogs.unshift(record);
      if (state.emailDeliveryLogs.length > MAX_DELIVERIES) state.emailDeliveryLogs.length = MAX_DELIVERIES;
    });
    return record;
  }

  async function getBinding(userId) {
    return read(state => {
      const item = state.userEmails?.[String(userId)];
      if (!item?.email || !item.verifiedAt) return { verified: false, emailMasked: '', verifiedAt: null, source: null };
      return { verified: true, emailMasked: maskEmail(item.email), verifiedAt: item.verifiedAt, source: item.source || 'verified' };
    });
  }

  async function setVerifiedEmail(userId, email, source = 'verified') {
    const normalized = String(email || '').trim().toLowerCase();
    if (!EMAIL_RE.test(normalized) || normalized.length > 254) throw fail('INVALID_EMAIL', 400);
    const result = await mutate(state => {
      state.userEmails ||= {};
      const existing = Object.entries(state.userEmails).find(([id, value]) => id !== String(userId) && value?.verifiedAt && value.email === normalized);
      if (existing) return { error: 'EMAIL_ALREADY_BOUND' };
      state.userEmails[String(userId)] = { email: normalized, verifiedAt: iso(), source: String(source).slice(0, 40) };
      return { verified: true, emailMasked: maskEmail(normalized), verifiedAt: state.userEmails[String(userId)].verifiedAt };
    });
    if (result.error) throw fail(result.error, 409);
    return result;
  }

  async function sendAuthCode(email, code, purpose = 'register', { idempotencyKey = null } = {}) {
    const normalized = String(email || '').trim().toLowerCase();
    if (!EMAIL_RE.test(normalized) || normalized.length > 254 || !/^\\d{6}$/.test(String(code || ''))) throw fail('INVALID_AUTH_EMAIL_CODE', 400);
    const variant = purpose === 'reset' ? 'reset' : 'register';
    const userId = 'auth_' + crypto.createHash('sha256').update(normalized).digest('hex').slice(0, 32);
    const subject = SUBJECTS[variant];
    const record = await addDelivery({ userId, email: normalized, variant, subject, idempotencyKey });
    try {
      if (!transport || typeof transport.send !== 'function') throw fail('EMAIL_TRANSPORT_UNAVAILABLE', 503);
      const payload = { variant, title: variant === 'reset' ? '密码重置验证码' : '账户注册验证码', intro: [variant === 'reset' ? '我们收到了您的密码重置请求。' : '感谢您注册晴天域礼。'], code: String(code), note: '验证码 10 分钟内有效，请勿泄露给他人。' };
      const result = await transport.send({ from, to: normalized, subject, text: (variant === 'reset' ? '你的晴天域礼密码重置验证码是 ' : '你的晴天域礼注册验证码是 ') + String(code) + '，10 分钟内有效。', html: renderMailTemplate(payload) });
      if (result?.accepted !== true) throw fail('MAIL_SEND_NOT_CONFIRMED', 502);
      await updateDelivery(record.id, { status: 'accepted', queueId: result.queueId || null, attempts: 1, acceptedAt: iso(), reason: null });
      return { accepted: true, queueId: result.queueId || null, deliveryId: record.id };
    } catch (error) {
      await updateDelivery(record.id, { status: 'failed', attempts: 1, reason: safeReason(error), failedAt: iso() });
      throw fail('EMAIL_DELIVERY_FAILED', 503);
    }
  }

  async function sendCode(userId, email) {
    const user = String(userId);
    const normalized = String(email || '').trim().toLowerCase();
    if (!EMAIL_RE.test(normalized) || normalized.length > 254) throw fail('INVALID_EMAIL', 400);
    const timestamp = now();
    const code = String(codeGenerator());
    if (!/^\d{6}$/.test(code)) throw fail('EMAIL_CODE_GENERATION_FAILED', 500);
    const salt = crypto.randomBytes(16).toString('hex');
    const challenge = { email: normalized, salt, hash: hashCode(salt, user, normalized, code), createdAt: iso(), expiresAt: timestamp + CODE_TTL_MS, attempts: 0 };
    const reservation = await mutate(state => {
      state.emailBindingChallenges ||= {};
      state.userEmails ||= {};
      state.emailDeliveryLogs ||= [];
      const binding = state.userEmails[user];
      if (binding?.verifiedAt && binding.email === normalized) return { alreadyVerified: true };
      if (Object.entries(state.userEmails).some(([id, item]) => id !== user && item?.verifiedAt && item.email === normalized)) return { error: 'EMAIL_ALREADY_BOUND', status: 409 };
      const recent = state.emailDeliveryLogs.filter(item => item.userId === user && item.variant === 'email_binding' && timestamp - Date.parse(item.createdAt) < 60 * 60 * 1000);
      if (recent.some(item => item.recipient === maskEmail(normalized) && timestamp - Date.parse(item.createdAt) < CODE_COOLDOWN_MS && ['pending', 'accepted'].includes(item.status))) return { error: 'EMAIL_CODE_COOLDOWN', status: 429 };
      if (recent.length >= HOURLY_CODE_LIMIT) return { error: 'EMAIL_CODE_RATE_LIMIT', status: 429 };
      const record = { id: crypto.randomUUID(), userId: user, recipient: maskEmail(normalized), variant: 'email_binding', subject: '晴天域礼通知邮箱绑定验证码', status: 'pending', reason: null, queueId: null, attempts: 0, idempotencyKey: null, payload: null, createdAt: iso(), updatedAt: iso() };
      state.emailBindingChallenges[user] = challenge;
      state.emailDeliveryLogs.unshift(record);
      if (state.emailDeliveryLogs.length > MAX_DELIVERIES) state.emailDeliveryLogs.length = MAX_DELIVERIES;
      return { record };
    });
    if (reservation.alreadyVerified) return { alreadyVerified: true, emailMasked: maskEmail(normalized) };
    if (reservation.error) throw fail(reservation.error, reservation.status);
    const record = reservation.record;
    const payload = { variant: 'register', title: '通知邮箱绑定验证码', subtitle: '验证后接收账户服务提醒', intro: ['此邮箱将用于接收与您账户相关的服务提醒。'], code, note: '验证码 10 分钟内有效，请勿转发或告知他人。' };
    const html = renderMailTemplate(payload);
    try {
      if (!transport || typeof transport.send !== 'function') throw fail('EMAIL_TRANSPORT_UNAVAILABLE', 503);
      const result = await transport.send({ from, to: normalized, subject: record.subject, text: '你的晴天域礼通知邮箱绑定验证码是 ' + code + '，10 分钟内有效。', html });
      if (result?.accepted !== true) throw fail('MAIL_SEND_NOT_CONFIRMED', 502);
      await updateDelivery(record.id, { status: 'accepted', queueId: result.queueId || null, attempts: 1, acceptedAt: iso(), reason: null });
      return { sent: true, expiresInSeconds: 600, deliveryId: record.id, deliveryStatus: 'accepted' };
    } catch (error) {
      await updateDelivery(record.id, { status: 'failed', attempts: 1, reason: safeReason(error), failedAt: iso() });
      await mutate(state => { if (state.emailBindingChallenges?.[user]?.hash === challenge.hash) delete state.emailBindingChallenges[user]; });
      throw fail('EMAIL_DELIVERY_FAILED', 503);
    }
  }

  async function verifyCode(userId, email, code) {
    const user = String(userId), normalized = String(email || '').trim().toLowerCase(), supplied = String(code || '').trim();
    if (!EMAIL_RE.test(normalized) || !/^\d{6}$/.test(supplied)) throw fail('INVALID_EMAIL_CODE', 400);
    const outcome = await mutate(state => {
      state.emailBindingChallenges ||= {};
      state.userEmails ||= {};
      const challenge = state.emailBindingChallenges[user];
      if (!challenge || challenge.email !== normalized) return { error: 'EMAIL_CODE_NOT_FOUND', status: 404 };
      if (now() > challenge.expiresAt) {
        delete state.emailBindingChallenges[user];
        return { error: 'EMAIL_CODE_EXPIRED', status: 410 };
      }
      if (challenge.attempts >= 5) {
        delete state.emailBindingChallenges[user];
        return { error: 'EMAIL_CODE_ATTEMPTS_EXCEEDED', status: 429 };
      }
      const expected = Buffer.from(challenge.hash, 'hex');
      const actual = Buffer.from(hashCode(challenge.salt, user, normalized, supplied), 'hex');
      if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
        challenge.attempts += 1;
        if (challenge.attempts >= 5) {
          delete state.emailBindingChallenges[user];
          return { error: 'EMAIL_CODE_ATTEMPTS_EXCEEDED', status: 429 };
        }
        return { error: 'EMAIL_CODE_INVALID', status: 400 };
      }
      const otherBound = Object.entries(state.userEmails).find(([id, item]) => id !== user && item?.verifiedAt && item.email === normalized);
      if (otherBound) return { error: 'EMAIL_ALREADY_BOUND', status: 409 };
      const binding = { email: normalized, verifiedAt: iso(), source: 'safew_email_verification' };
      state.userEmails[user] = binding;
      delete state.emailBindingChallenges[user];
      return { verified: true, emailMasked: maskEmail(normalized), verifiedAt: binding.verifiedAt };
    });
    if (outcome.error) throw fail(outcome.error, outcome.status);
    return outcome;
  }

  async function sendTemplate(userId, input, { idempotencyKey = null } = {}) {
    const user = String(userId), payload = safePayload(input), key = idempotencyKey ? String(idempotencyKey).slice(0, 180) : null;
    const reservation = await mutate(state => {
      state.emailDeliveryLogs ||= [];
      const binding = state.userEmails?.[user] || null;
      const existing = key ? state.emailDeliveryLogs.find(item => item.userId === user && item.idempotencyKey === key) || null : null;
      if (existing && ['accepted', 'pending'].includes(existing.status)) return { replayed: true, record: existing };
      if (existing && existing.status === 'failed' && Number(existing.attempts || 0) >= 3) return { retryLimitReached: true, record: existing };
      if (!binding?.email || !binding.verifiedAt) {
        const record = existing || { id: crypto.randomUUID(), userId: user, recipient: '***', variant: payload.variant, subject: payload.subject, status: 'skipped', reason: 'VERIFIED_EMAIL_NOT_BOUND', queueId: null, attempts: 0, idempotencyKey: key, payload, createdAt: iso(), updatedAt: iso() };
        Object.assign(record, { status: 'skipped', reason: 'VERIFIED_EMAIL_NOT_BOUND', payload, updatedAt: iso() });
        if (!existing) state.emailDeliveryLogs.unshift(record);
        return { skipped: true, record };
      }
      const record = existing || { id: crypto.randomUUID(), userId: user, recipient: maskEmail(binding.email), variant: payload.variant, subject: payload.subject, status: 'pending', reason: null, queueId: null, attempts: 0, idempotencyKey: key, payload, createdAt: iso(), updatedAt: iso() };
      Object.assign(record, { recipient: maskEmail(binding.email), variant: payload.variant, subject: payload.subject, status: 'pending', reason: null, attempts: Number(record.attempts || 0) + 1, payload, updatedAt: iso() });
      if (!existing) state.emailDeliveryLogs.unshift(record);
      if (state.emailDeliveryLogs.length > MAX_DELIVERIES) state.emailDeliveryLogs.length = MAX_DELIVERIES;
      return { record, email: binding.email };
    });
    if (reservation.replayed) return { status: reservation.record.status, deliveryId: reservation.record.id, queueId: reservation.record.queueId || null, replayed: true };
    if (reservation.retryLimitReached) return { status: 'failed', deliveryId: reservation.record.id, reason: reservation.record.reason, attempts: reservation.record.attempts, retryLimitReached: true };
    if (reservation.skipped) return { status: 'skipped', deliveryId: reservation.record.id, reason: 'VERIFIED_EMAIL_NOT_BOUND' };
    const record = reservation.record;
    try {
      if (!transport || typeof transport.send !== 'function') throw fail('EMAIL_TRANSPORT_UNAVAILABLE', 503);
      const html = renderMailTemplate(payload);
      const result = await transport.send({ from, to: reservation.email, subject: payload.subject, text: plainText(payload), html });
      if (result?.accepted !== true) throw fail('MAIL_SEND_NOT_CONFIRMED', 502);
      await updateDelivery(record.id, { status: 'accepted', queueId: result.queueId || null, acceptedAt: iso(), reason: null });
      return { status: 'accepted', deliveryId: record.id, queueId: result.queueId || null };
    } catch (error) {
      await updateDelivery(record.id, { status: 'failed', reason: safeReason(error), failedAt: iso() });
      return { status: 'failed', deliveryId: record.id, reason: safeReason(error) };
    }
  }

  async function listDeliveries(userId, limit = 20) {
    const take = Math.max(1, Math.min(100, Number(limit) || 20));
    return read(state => (state.emailDeliveryLogs || []).filter(item => item.userId === String(userId)).slice(0, take).map(({ id, recipient, variant, subject, status, reason, queueId, attempts, createdAt, updatedAt, acceptedAt, failedAt }) => ({ id, recipient, variant, subject, status, reason, queueId, attempts, createdAt, updatedAt, acceptedAt, failedAt })));
  }

  async function retry(userId, deliveryId) {
    const record = await read(state => (state.emailDeliveryLogs || []).find(item => item.id === String(deliveryId) && item.userId === String(userId)) || null);
    if (!record) throw fail('EMAIL_DELIVERY_NOT_FOUND', 404);
    if (!['failed', 'skipped'].includes(record.status)) throw fail('EMAIL_DELIVERY_NOT_RETRYABLE', 409);
    if (Number(record.attempts || 0) >= 3) throw fail('EMAIL_RETRY_LIMIT_REACHED', 429);
    if (!record.payload) throw fail('EMAIL_DELIVERY_NOT_RETRYABLE', 409);
    return sendTemplate(userId, record.payload, { idempotencyKey: record.idempotencyKey || undefined });
  }

  return { getBinding, setVerifiedEmail, sendCode, sendAuthCode, verifyCode, sendTemplate, listDeliveries, retry, maskEmail, status: async () => transport && typeof transport.status === 'function' ? transport.status() : { ready: Boolean(transport && typeof transport.send === 'function') } };
}

module.exports = { createTransactionalMailService, maskEmail, EMAIL_RE, SUBJECTS };
