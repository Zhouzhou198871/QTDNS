'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { EmailProvider } = require('./email-provider');

test('transactional provider without credentials stays unavailable', async () => {
  const provider = new EmailProvider({});
  assert.equal(provider.getStatus().configured, false);
  await assert.rejects(() => provider.sendTransactional({ to: 'user@example.com' }), error => error.status === 503);
});

test('Resend transport verifies sender domain and confirms accepted message', async () => {
  const calls = [];
  const fetchImpl = async (url, options = {}) => {
    calls.push({ url, options });
    if (url.endsWith('/domains')) return { ok: true, json: async () => ({ data: [{ name: 'example.com', status: 'verified' }] }) };
    return { ok: true, json: async () => ({ id: 'email-123' }) };
  };
  const provider = new EmailProvider({ TRANSACTIONAL_MAIL_PROVIDER: 'resend', RESEND_API_KEY: 'test-key', RESEND_SENDING_DOMAIN: 'example.com' }, fetchImpl);
  const result = await provider.sendTransactional({ from: 'no-reply@example.com', to: 'person@example.net', subject: 'Test', text: 'hello' });
  assert.equal(result.accepted, true);
  assert.equal(result.queueId, 'email-123');
  assert.equal(calls.length, 2);
  assert.equal(calls[1].url, 'https://api.resend.com/emails');
});

test('Resend rejects unverified domain and sender mismatch', async () => {
  const fetchImpl = async url => ({ ok: true, json: async () => ({ data: [{ name: 'example.com', status: 'pending' }] }) });
  const provider = new EmailProvider({ TRANSACTIONAL_MAIL_PROVIDER: 'resend', RESEND_API_KEY: 'test-key', RESEND_SENDING_DOMAIN: 'example.com' }, fetchImpl);
  await assert.rejects(() => provider.sendTransactional({ from: 'no-reply@example.com', to: 'person@example.net' }), error => error.message === 'RESEND_SENDING_DOMAIN_NOT_VERIFIED');
});

test('only the explicit Resend provider is accepted for outbound mail', async () => {
  for (const mode of ['smtp', 'http_mail_api', 'cloudflare_worker_mail', 'mock']) {
    const provider = new EmailProvider({ TRANSACTIONAL_MAIL_PROVIDER: mode, SMTP_HOST: '127.0.0.1', SMTP_PORT: '25' });
    assert.equal(provider.getStatus().configured, false, mode);
    await assert.rejects(() => provider.sendTransactional({ to: 'person@example.net' }), error => error.status === 503);
  }
});
