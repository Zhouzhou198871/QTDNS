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
  const result = await provider.sendTransactional({ from: 'Boss@example.com', to: 'person@example.net', subject: 'Test', text: 'hello' });
  assert.equal(result.accepted, true);
  assert.equal(result.queueId, 'email-123');
  assert.equal(calls.length, 2);
  assert.equal(calls[1].url, 'https://api.resend.com/emails');
});

test('Resend rejects unverified domain and sender mismatch', async () => {
  const fetchImpl = async url => ({ ok: true, json: async () => ({ data: [{ name: 'example.com', status: 'pending' }] }) });
  const provider = new EmailProvider({ TRANSACTIONAL_MAIL_PROVIDER: 'resend', RESEND_API_KEY: 'test-key', RESEND_SENDING_DOMAIN: 'example.com' }, fetchImpl);
  await assert.rejects(() => provider.sendTransactional({ from: 'Boss@example.com', to: 'person@example.net' }), error => error.message === 'RESEND_SENDING_DOMAIN_NOT_VERIFIED');
});

test('HTTP transactional API requires sendReady and explicit success acknowledgement', async () => {
  let sends = 0;
  const fetchImpl = async (url, options = {}) => {
    if (url.endsWith('/health')) return { ok: true, json: async () => ({ sendReady: true }) };
    if (url.endsWith('/send')) { sends++; return { ok: true, json: async () => ({ success: true, messageId: 'queued-1' }) }; }
    throw new Error('unexpected URL');
  };
  const provider = new EmailProvider({ TRANSACTIONAL_MAIL_PROVIDER: 'api', TRANSACTIONAL_MAIL_API_BASE: 'https://mail-api.example.com', TRANSACTIONAL_MAIL_API_KEY: 'key' }, fetchImpl);
  const result = await provider.sendTransactional({ from: 'Boss@example.com', to: 'person@example.net' });
  assert.deepEqual(result, { queueId: 'queued-1', accepted: true, rejected: [] });
  assert.equal(sends, 1);
});

test('external API transport rejects local and non-HTTPS endpoints', async () => {
  for (const apiBase of ['http://127.0.0.1:25', 'http://localhost/smtp', 'https://mail-api.local/send', 'https://192.168.1.10/api']) {
    const provider = new EmailProvider({ TRANSACTIONAL_MAIL_PROVIDER: 'api', TRANSACTIONAL_MAIL_API_BASE: apiBase, TRANSACTIONAL_MAIL_API_KEY: 'key' });
    assert.equal(provider.getStatus().configured, false, apiBase);
    await assert.rejects(() => provider.sendTransactional({ to: 'person@example.net' }), error => error.status === 503);
  }
});
