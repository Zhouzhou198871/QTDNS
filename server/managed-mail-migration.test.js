'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const migration = path.join(__dirname, '..', 'scripts', 'migrate-remove-managed-mail.js');

test('managed-mail migration removes only product state and preserves notification bindings and business ledgers', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'qtdns-managed-mail-migration-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'state.json');
  const original = {
    managed: {
      mailboxes: { mb1: { id: 'mb1' } },
      mailRoutes: { route1: { id: 'route1' } },
      instances: { vm1: { id: 'vm1' } },
      monitors: { mon1: { id: 'mon1' } },
      certificates: { cert1: { id: 'cert1' } },
      backups: { backup1: { id: 'backup1' } }
    },
    mailQuotaReservations: { reserve1: { id: 'reserve1' } },
    users: { u1: { email: 'account@example.com', githubId: 'gh-1', extraMailSlots: 2 } },
    userEmails: { u1: { email: 'notice@example.com', verifiedAt: '2026-12-20T00:00:00.000Z', source: 'verified', notificationPreferences: { domainExpiry: true, nested: { enabled: true, smtp: false } }, mailbox: { id: 'mb1' }, mailRoutes: [{ id: 'route1' }] } },
    emailBindingChallenges: { challenge1: { email: 'notice@example.com', codeHash: 'hash' } },
    emailDeliveryLogs: [{ id: 'delivery1', userId: 'u1', status: 'accepted' }],
    authSessions: { session1: { id: 'session1' } },
    orders: [{ id: 'order1' }],
    pointsLedger: [{ id: 'point1', amount: -500 }],
    walletLedger: [{ id: 'wallet1', amount: 10 }],
    pointsProducts: [
      { id: 'domain-90', rewardType: 'claim_qualification', category: 'domain_duration' },
      { id: 'mail-slot-1', rewardType: 'mail_slot', category: 'mail_quota' }
    ],
    pointsRedemptions: [
      { id: 'red-domain', productId: 'domain-90', rewardType: 'claim_qualification' },
      { id: 'red-mail', productId: 'mail-capacity-1gb', rewardType: 'mail_capacity' },
      { id: 'red-mail-legacy', productId: 'mail-slot-1', rewardType: 'other' }
    ]
  };
  await fs.writeFile(file, JSON.stringify(original, null, 2));
  const originalStat = await fs.stat(file);
  const result = spawnSync(process.execPath, [migration, '--state-file', file, '--apply'], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  const migrated = JSON.parse(await fs.readFile(file, 'utf8'));
  const migratedStat = await fs.stat(file);
  assert.equal(migratedStat.uid, originalStat.uid);
  assert.equal(migratedStat.gid, originalStat.gid);
  assert.equal(migratedStat.mode & 0o777, originalStat.mode & 0o777);
  assert.equal(Object.hasOwn(migrated.managed, 'mailboxes'), false);
  assert.equal(Object.hasOwn(migrated.managed, 'mailRoutes'), false);
  assert.deepEqual(migrated.managed.instances, original.managed.instances);
  assert.deepEqual(migrated.managed.monitors, original.managed.monitors);
  assert.deepEqual(migrated.managed.certificates, original.managed.certificates);
  assert.deepEqual(migrated.managed.backups, original.managed.backups);
  assert.equal(Object.hasOwn(migrated, 'mailQuotaReservations'), false);
  assert.equal(Object.hasOwn(migrated.users.u1, 'extraMailSlots'), false);
  assert.equal(migrated.users.u1.email, original.users.u1.email);
  assert.equal(migrated.users.u1.githubId, original.users.u1.githubId);
  assert.equal(migrated.userEmails.u1.email, original.userEmails.u1.email);
  assert.equal(migrated.userEmails.u1.verifiedAt, original.userEmails.u1.verifiedAt);
  assert.equal(migrated.userEmails.u1.source, original.userEmails.u1.source);
  assert.deepEqual(migrated.userEmails.u1.notificationPreferences, original.userEmails.u1.notificationPreferences);
  assert.equal(Object.hasOwn(migrated.userEmails.u1, 'mailbox'), false);
  assert.equal(Object.hasOwn(migrated.userEmails.u1, 'mailRoutes'), false);
  assert.deepEqual(migrated.emailBindingChallenges, original.emailBindingChallenges);
  assert.deepEqual(migrated.emailDeliveryLogs, original.emailDeliveryLogs);
  assert.deepEqual(migrated.authSessions, original.authSessions);
  assert.deepEqual(migrated.orders, original.orders);
  assert.deepEqual(migrated.pointsLedger, original.pointsLedger);
  assert.deepEqual(migrated.walletLedger, original.walletLedger);
  assert.deepEqual(migrated.pointsProducts, [original.pointsProducts[0]]);
  assert.deepEqual(migrated.pointsRedemptions, [original.pointsRedemptions[0]]);
  const output = JSON.parse(result.stdout);
  assert.equal(output.mode, 'applied');
  assert.ok(await fs.stat(output.backup));
});

test('managed-mail migration defaults to dry-run without changing state.json', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'qtdns-managed-mail-dry-run-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'state.json');
  const original = { managed: { mailboxes: { mb1: {} }, instances: { vm1: {} } }, userEmails: { u1: { email: 'notice@example.com' } } };
  const raw = JSON.stringify(original);
  await fs.writeFile(file, raw);
  const result = spawnSync(process.execPath, [migration, '--state-file', file], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(await fs.readFile(file, 'utf8'), raw);
  assert.equal(JSON.parse(result.stdout).mode, 'dry-run');
});
