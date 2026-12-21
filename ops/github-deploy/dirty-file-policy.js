'use strict';

function isUnresolvedLocalChange({ dirty, dirtyPath, target, source, lastSuccess, sha256File, existsSync }) {
  if (!dirty.has(dirtyPath)) return false;
  // A locally dirty file that is byte-identical to the incoming main artifact is
  // not a local divergence. Deploy it even when the previous receipt omitted it.
  if (existsSync(target) && existsSync(source) && sha256File(target) === sha256File(source)) return false;
  const expected = lastSuccess?.deployedFileHashes?.[dirtyPath];
  return !expected || !existsSync(target) || sha256File(target) !== expected;
}

module.exports = { isUnresolvedLocalChange };
