#!/usr/bin/env node
'use strict';

// Removes only user-managed mailbox product state from QTDNS state.json.
// The default mode is dry-run. Pass --apply to write an atomic, backed-up update.

const fs = require('node:fs/promises');
const path = require('node:path');

const args = new Set(process.argv.slice(2));
const apply = args.has('--apply');
const stateArg = process.argv.find((value, index, all) => all[index - 1] === '--state-file');
const stateFile = path.resolve(stateArg || process.env.QTDNS_STATE_FILE || '/var/lib/qtdns/state.json');
const productIds = new Set(['mail-slot-1', 'mail-capacity-1gb']);
const productTypes = new Set(['mail_slot', 'mail_capacity', 'mail_quota']);
const userEmailProductKeys = new Set([
  'mailbox', 'mailboxes', 'mailboxId', 'mailboxIds', 'mailboxStatus', 'mailboxProvider',
  'providerMailboxId', 'mailRoutes', 'mailRoute', 'routeId', 'providerRuleId',
  'aliases', 'forwardingRules', 'mailQuota', 'quotaReservations', 'extraMailSlots',
  'capacityBytes', 'usedBytes', 'webmail', 'webmailUrl', 'imap', 'smtp'
]);

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function cleanUserEmailProductResidue(value) {
  let removed = 0;
  if (Array.isArray(value)) {
    for (const item of value) removed += cleanUserEmailProductResidue(item);
    return removed;
  }
  if (!isRecord(value)) return 0;
  for (const [key, item] of Object.entries(value)) {
    if (userEmailProductKeys.has(key)) {
      delete value[key];
      removed += 1;
    } else {
      removed += cleanUserEmailProductResidue(item);
    }
  }
  return removed;
}

function isMailboxProduct(record) {
  if (!isRecord(record)) return false;
  const identifiers = [record.id, record.productId].filter(value => value !== undefined && value !== null).map(String);
  const types = [record.rewardType, record.type].filter(value => value !== undefined && value !== null).map(String);
  return identifiers.some(value => productIds.has(value)) ||
    types.some(value => productTypes.has(value)) ||
    String(record.category || '').toLowerCase() === 'mail_quota';
}

async function main() {
  const raw = await fs.readFile(stateFile, 'utf8');
  const state = JSON.parse(raw);
  if (!isRecord(state)) throw new Error('STATE_JSON_ROOT_MUST_BE_OBJECT');

  const report = {
    stateFile,
    managedMailboxes: isRecord(state.managed?.mailboxes) ? Object.keys(state.managed.mailboxes).length : 0,
    managedMailRoutes: isRecord(state.managed?.mailRoutes) ? Object.keys(state.managed.mailRoutes).length : 0,
    mailQuotaReservations: isRecord(state.mailQuotaReservations) ? Object.keys(state.mailQuotaReservations).length : 0,
    usersExtraMailSlots: 0,
    pointsProducts: 0,
    pointsRedemptions: 0,
    userEmailsProductFields: 0
  };

  if (isRecord(state.managed)) {
    delete state.managed.mailboxes;
    delete state.managed.mailRoutes;
  }
  delete state.mailQuotaReservations;

  if (isRecord(state.users)) {
    for (const user of Object.values(state.users)) {
      if (isRecord(user) && Object.hasOwn(user, 'extraMailSlots')) {
        delete user.extraMailSlots;
        report.usersExtraMailSlots += 1;
      }
    }
  }

  if (Array.isArray(state.pointsProducts)) {
    const before = state.pointsProducts.length;
    state.pointsProducts = state.pointsProducts.filter(item => !isMailboxProduct(item));
    report.pointsProducts = before - state.pointsProducts.length;
  }
  if (Array.isArray(state.pointsRedemptions)) {
    const before = state.pointsRedemptions.length;
    state.pointsRedemptions = state.pointsRedemptions.filter(item => !isMailboxProduct(item));
    report.pointsRedemptions = before - state.pointsRedemptions.length;
  }

  // Keep the top-level map and all verified notification bindings. Only remove
  // explicitly named mailbox-product metadata; never change email/verifiedAt.
  if (isRecord(state.userEmails)) {
    report.userEmailsProductFields = cleanUserEmailProductResidue(state.userEmails);
  }

  // These notification/authentication records are deliberately not touched:
  // userEmails (binding email), emailBindingChallenges, emailDeliveryLogs,
  // users.email, githubId, authSessions, orders, pointsLedger, walletLedger,
  // managed.instances/monitors/certificates/backups.
  if (!apply) {
    process.stdout.write(JSON.stringify({ mode: 'dry-run', ...report, unchanged: true }, null, 2) + '\n');
    return;
  }

  const stat = await fs.stat(stateFile);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backup = stateFile + '.before-managed-mail-removal.' + stamp + '.bak';
  await fs.copyFile(stateFile, backup);
  await fs.chmod(backup, 0o600);
  const temp = path.join(path.dirname(stateFile), '.' + path.basename(stateFile) + '.managed-mail-' + process.pid + '.tmp');
  try {
    await fs.writeFile(temp, JSON.stringify(state, null, 2) + '\n', { mode: stat.mode & 0o777 });
    await fs.chown(temp, stat.uid, stat.gid);
    await fs.chmod(temp, stat.mode & 0o777);
    await fs.rename(temp, stateFile);
  } catch (error) {
    await fs.rm(temp, { force: true }).catch(() => {});
    throw error;
  }

  process.stdout.write(JSON.stringify({ mode: 'applied', ...report, backup, updated: true }, null, 2) + '\n');
}

main().catch(error => {
  process.stderr.write(String(error && error.message || error) + '\n');
  process.exitCode = 1;
});
