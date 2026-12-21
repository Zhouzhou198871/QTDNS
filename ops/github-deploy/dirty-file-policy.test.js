'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { isUnresolvedLocalChange } = require('./dirty-file-policy');

function run({ dirty = true, target = 'local', source = 'incoming', previous = 'previous', hasTarget = true, hasSource = true } = {}) {
  const hashes = new Map([['target', target], ['source', source]]);
  return isUnresolvedLocalChange({
    dirty: new Set(dirty ? ['server/browser-auth.js'] : []),
    dirtyPath: 'server/browser-auth.js', target: 'target', source: 'source',
    lastSuccess: previous === null ? null : { deployedFileHashes: { 'server/browser-auth.js': previous } },
    existsSync: p => p === 'target' ? hasTarget : hasSource,
    sha256File: p => hashes.get(p)
  });
}

test('deploys a dirty file when it already matches the incoming main artifact', () => {
  assert.equal(run({ target: 'same', source: 'same', previous: null }), false);
});

test('deploys a dirty file when it only matches the previous deployed receipt', () => {
  assert.equal(run({ target: 'previous', source: 'incoming', previous: 'previous' }), false);
});

test('preserves a genuine local divergence from both incoming and last deployed content', () => {
  assert.equal(run({ target: 'local-only', source: 'incoming', previous: 'previous' }), true);
});

test('does not classify a clean file as locally divergent', () => {
  assert.equal(run({ dirty: false, target: 'local-only', source: 'incoming', previous: null }), false);
});

test('treats a missing local target as a divergence only when it is dirty', () => {
  assert.equal(run({ hasTarget: false, previous: null }), true);
});
