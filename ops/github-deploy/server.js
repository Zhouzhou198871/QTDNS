'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { isUnresolvedLocalChange } = require('./dirty-file-policy');

const ROOT = '/opt/qtdns';
const BASE = '/opt/qtdns/ops/github-deploy';
const SERVER_DIR = path.join(ROOT, 'server');
const ENDPOINT = '/api/v1/internal/deploy/github-actions';
const REPOSITORY = 'Zhouzhou198871/QTDNS';
const WORKFLOW_REF = REPOSITORY + '/.github/workflows/qtdns-main-pipeline.yml@refs/heads/main';
const AUDIENCE = 'api://qtdns-deploy';
const OIDC_SUBJECT = 'repo:Zhouzhou198871@351151544/QTDNS@1502338628:ref:refs/heads/main';
const PORT = 3211;
const MAX_ARCHIVE = 32 * 1024 * 1024;
const jwksCache = { keys: null, expires: 0 };

function log(event, fields = {}) {
  const file = path.join(BASE, 'deploy.log');
  fs.appendFileSync(file, JSON.stringify({ at: new Date().toISOString(), event, ...fields }) + '\n', { mode: 0o600 });
  fs.chmodSync(file, 0o600);
}
function reply(res, status, body) {
  const data = Buffer.from(JSON.stringify(body));
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'content-length': data.length, 'cache-control': 'no-store' });
  res.end(data);
}
function decodePart(value) { return Buffer.from(value, 'base64url').toString('utf8'); }
async function getJwks() {
  if (jwksCache.keys && jwksCache.expires > Date.now()) return jwksCache.keys;
  const r = await fetch('https://token.actions.githubusercontent.com/.well-known/jwks', { signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error('GitHub OIDC JWKS fetch failed: HTTP ' + r.status);
  const j = await r.json();
  if (!Array.isArray(j.keys) || !j.keys.length) throw new Error('GitHub OIDC JWKS response invalid');
  jwksCache.keys = j.keys;
  jwksCache.expires = Date.now() + 60 * 60 * 1000;
  return j.keys;
}
async function verifyOidc(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) throw new Error('OIDC token format invalid');
  const header = JSON.parse(decodePart(parts[0]));
  const claims = JSON.parse(decodePart(parts[1]));
  if (header.alg !== 'RS256' || !header.kid) throw new Error('OIDC signing algorithm invalid');
  const jwk = (await getJwks()).find(k => k.kid === header.kid && k.kty === 'RSA');
  if (!jwk) { jwksCache.expires = 0; throw new Error('OIDC signing key not found'); }
  const key = crypto.createPublicKey({ key: jwk, format: 'jwk' });
  const valid = crypto.verify('RSA-SHA256', Buffer.from(parts[0] + '.' + parts[1]), key, Buffer.from(parts[2], 'base64url'));
  if (!valid) throw new Error('OIDC signature invalid');
  const now = Math.floor(Date.now() / 1000);
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (claims.iss !== 'https://token.actions.githubusercontent.com' ||
      !aud.includes(AUDIENCE) ||
      claims.repository !== REPOSITORY ||
      claims.ref !== 'refs/heads/main' ||
      claims.sub !== OIDC_SUBJECT ||
      claims.workflow_ref !== WORKFLOW_REF ||
      !['push', 'workflow_dispatch'].includes(claims.event_name) ||
      Number(claims.exp) <= now || Number(claims.nbf || 0) > now + 30 ||
      !/^[a-f0-9]{40}$/.test(String(claims.sha || ''))) {
    throw Object.assign(new Error('OIDC claims mismatch: ' + JSON.stringify({ issuer: claims.iss, audience: aud, repository: claims.repository, ref: claims.ref, subject: claims.sub, workflowRef: claims.workflow_ref, eventName: claims.event_name, sha: claims.sha, expiresAt: claims.exp })), { status: 401 });
  }
  return claims;
}
async function readBody(req) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_ARCHIVE) throw Object.assign(new Error('Archive exceeds maximum size'), { status: 413 });
    chunks.push(chunk);
  }
  if (!total) throw Object.assign(new Error('Archive body is empty'), { status: 400 });
  return Buffer.concat(chunks, total);
}
function runPythonExtract(archivePath, stageDir) {
  const script = [
    'import json, os, pathlib, sys, tarfile',
    'archive, stage = sys.argv[1], pathlib.Path(sys.argv[2])',
    'stage.mkdir(parents=True, exist_ok=True)',
    'root = stage.resolve()',
    'files = []',
    'total_size = 0',
    "with tarfile.open(archive, 'r:gz') as tf:",
    '    members = tf.getmembers()',
    "    if not members or len(members) > 2000: raise SystemExit('invalid archive member count')",
    '    for m in members:',
    '        total_size += m.size',
    "        if total_size > 64 * 1024 * 1024: raise SystemExit('archive expanded size limit exceeded')",
    '        p = pathlib.PurePosixPath(m.name)',
    "        if p.is_absolute() or '..' in p.parts or len(p.parts) < 2 or p.parts[0] not in ('server', 'frontend'): raise SystemExit('out-of-scope archive path')",
    "        if p.parts[0] == 'frontend':",
    "            allowed = {'.html', '.htm', '.css', '.js', '.mjs', '.json', '.webmanifest', '.svg', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.ico', '.woff', '.woff2', '.ttf', '.otf', '.avif'}",
    "            rel = pathlib.PurePosixPath(*p.parts[1:])",
    "            if not ((len(rel.parts) == 1 and rel.suffix.lower() in allowed) or (rel.parts[0] in ('assets', 'public') and rel.suffix.lower() in allowed)): raise SystemExit('frontend path is not in static allowlist')",
    "        if not m.isfile(): raise SystemExit('archive contains non-regular file')",
    "        if m.size < 0 or m.size > 8 * 1024 * 1024: raise SystemExit('archive file size limit exceeded')",
    '        target = (root / pathlib.Path(*p.parts)).resolve()',
    "        if root not in target.parents: raise SystemExit('archive path escapes staging')",
    '        target.parent.mkdir(parents=True, exist_ok=True)',
    '        source = tf.extractfile(m)',
    "        if source is None: raise SystemExit('archive member unreadable')",
    "        with open(target, 'xb') as out: out.write(source.read())",
    '        os.chmod(target, 0o644)',
    "        files.append(p.parts[0] + '/' + '/'.join(p.parts[1:]))",
    "if not files: raise SystemExit('archive contains no server files')",
    'print(json.dumps(files))'
  ].join('\n');
  const output = execFileSync('/usr/bin/python3', ['-c', script, archivePath, stageDir], { encoding: 'utf8', timeout: 30000, maxBuffer: 1024 * 1024 });
  return JSON.parse(output);
}
function dirtyRepoFiles() {
  const raw = execFileSync('/usr/bin/git', ['-C', ROOT, 'status', '--porcelain=v1', '-z', '--untracked-files=all'], { encoding: 'utf8', timeout: 10000, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } });
  const result = new Set();
  for (const entry of raw.split('\0')) {
    if (!entry) continue;
    const name = entry.slice(3);
    if (name.startsWith('server/') || name.startsWith('assets/') || name.startsWith('public/') || (!name.includes('/') && !name.startsWith('.'))) result.add(name);
  }
  return result;
}
function sha256File(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}
function readLastSuccess() {
  try { return JSON.parse(fs.readFileSync(path.join(BASE, 'last-success.json'), 'utf8')); }
  catch { return null; }
}
async function checkHealth() {
  let healthy = false;
  let last = 'no response';
  for (let i = 0; i < 30; i++) {
    try {
      const r = await fetch('http://127.0.0.1:3210/health', { signal: AbortSignal.timeout(3000) });
      if (r.ok) {
        const j = await r.json().catch(() => ({}));
        if (j.status === 'ok') { healthy = true; break; }
      }
      last = 'local health HTTP ' + r.status;
    } catch (e) { last = e.name; }
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  if (!healthy) throw new Error('Local API health check failed: ' + last);
  const publicResponse = await fetch('https://dns.lynli.me/health', { signal: AbortSignal.timeout(10000) });
  if (!publicResponse.ok) throw new Error('Public API health HTTP ' + publicResponse.status);
  const publicJson = await publicResponse.json().catch(() => ({}));
  if (publicJson.status !== 'ok') throw new Error('Public API health payload invalid');
}
async function deploy(claims, archive, expectedHash) {
  const commitSha = String(claims.sha);
  const archiveHash = crypto.createHash('sha256').update(archive).digest('hex');
  if (!/^[a-f0-9]{64}$/.test(expectedHash) || archiveHash !== expectedHash) throw new Error('Archive SHA256 mismatch');
  const statusDir = path.join(BASE, 'status');
  const statusPath = path.join(statusDir, commitSha + '.json');
  if (fs.existsSync(statusPath)) {
    const previous = JSON.parse(fs.readFileSync(statusPath, 'utf8'));
    if (previous.status === 'success' && previous.archiveSha256 === archiveHash) return { ...previous, replayed: true };
  }
  const lockPath = path.join(BASE, 'deploy.lock');
  let lockFd;
  try { lockFd = fs.openSync(lockPath, 'wx', 0o600); }
  catch { throw Object.assign(new Error('Another deployment is in progress'), { status: 409 }); }
  const archiveDir = path.join(BASE, 'archives');
  const stageDir = path.join(BASE, 'staging', commitSha);
  const backupDir = path.join(BASE, 'backups', commitSha);
  const archivePath = path.join(archiveDir, commitSha + '.tar.gz');
  const changed = [];
  const newlyCreated = [];
  let skippedDirty = [];
  fs.mkdirSync(statusDir, { recursive: true, mode: 0o700 });
  fs.mkdirSync(archiveDir, { recursive: true, mode: 0o700 });
  fs.mkdirSync(path.join(BASE, 'staging'), { recursive: true, mode: 0o700 });
  fs.mkdirSync(path.join(BASE, 'backups'), { recursive: true, mode: 0o700 });
  try {
    fs.writeFileSync(archivePath, archive, { mode: 0o600 });
    fs.rmSync(stageDir, { recursive: true, force: true });
    const files = runPythonExtract(archivePath, stageDir);
    const dirty = dirtyRepoFiles();
    const lastSuccess = readLastSuccess();
    const frontendHasDirty = files.some(entry => {
      if (!entry.startsWith('frontend/')) return false;
      const relative = entry.slice('frontend/'.length);
      return isUnresolvedLocalChange({
        dirty, dirtyPath: relative, target: path.join(ROOT, relative),
        source: path.join(stageDir, entry), lastSuccess, sha256File, existsSync: fs.existsSync
      });
    });
    const deployedFileHashes = {};
    for (const entry of files) {
      const slash = entry.indexOf('/');
      const scope = entry.slice(0, slash);
      const relative = entry.slice(slash + 1);
      const dirtyPath = scope === 'server' ? 'server/' + relative : relative;
      const targetRoot = scope === 'server' ? SERVER_DIR : ROOT;
      const target = path.join(targetRoot, relative);
      const source = path.join(stageDir, entry);
      if (isUnresolvedLocalChange({
        dirty, dirtyPath, target, source, lastSuccess, sha256File, existsSync: fs.existsSync
      }) || (scope === 'frontend' && frontendHasDirty)) { skippedDirty.push(dirtyPath); continue; }
      fs.mkdirSync(path.dirname(target), { recursive: true });
      if (fs.existsSync(target)) {
        const backup = path.join(backupDir, scope, relative);
        fs.mkdirSync(path.dirname(backup), { recursive: true });
        fs.copyFileSync(target, backup);
        changed.push({ target, backup });
      } else {
        newlyCreated.push({ target });
      }
      if (scope === 'frontend' && !relative.includes('/')) {
        if (!fs.existsSync(target)) throw new Error('New root-level frontend files are not allowed by the deployment write allowlist');
        fs.copyFileSync(source, target);
        fs.chmodSync(target, 0o644);
      } else {
        const temp = target + '.qtdns-deploy-' + crypto.randomBytes(6).toString('hex');
        fs.copyFileSync(source, temp);
        fs.chmodSync(temp, 0o644);
        fs.renameSync(temp, target);
      }
      deployedFileHashes[dirtyPath] = sha256File(target);
    }
    if (!changed.length && !newlyCreated.length) throw new Error('No clean server or frontend files were eligible for deployment');
    const result = {
      status: 'success', commitSha, archiveSha256: archiveHash,
      deployedFileCount: changed.length + newlyCreated.length,
      skippedDirtyFiles: skippedDirty, deployedAt: new Date().toISOString()
    };
    fs.writeFileSync(statusPath, JSON.stringify({ ...result, status: 'deploying' }, null, 2) + '\n', { mode: 0o600 });
    execFileSync('/usr/bin/systemctl', ['restart', 'qtdns-api.service'], { timeout: 60000, stdio: 'pipe' });
    await checkHealth();
    fs.writeFileSync(path.join(BASE, 'last-success.json'), JSON.stringify({ commitSha, archiveSha256: archiveHash, deployedFileHashes, skippedDirtyFiles: skippedDirty, deployedAt: result.deployedAt }, null, 2) + '\n', { mode: 0o600 });
    fs.writeFileSync(statusPath, JSON.stringify(result, null, 2) + '\n', { mode: 0o600 });
    log('deployment_succeeded', result);
    return result;
  } catch (error) {
    let rollbackOk = true;
    for (const item of changed.reverse()) {
      try { fs.copyFileSync(item.backup, item.target); fs.chmodSync(item.target, 0o644); }
      catch { rollbackOk = false; }
    }
    for (const item of newlyCreated.reverse()) {
      try { fs.rmSync(item.target, { force: true }); } catch { rollbackOk = false; }
    }
    try { execFileSync('/usr/bin/systemctl', ['restart', 'qtdns-api.service'], { timeout: 60000, stdio: 'pipe' }); } catch { rollbackOk = false; }
    const failure = { status: 'failed', commitSha, archiveSha256: archiveHash, error: error.message, rollbackSucceeded: rollbackOk, at: new Date().toISOString() };
    fs.writeFileSync(statusPath, JSON.stringify(failure, null, 2) + '\n', { mode: 0o600 });
    log('deployment_failed', failure);
    throw Object.assign(new Error(error.message + '; rollback=' + rollbackOk), { status: 500 });
  } finally {
    try { fs.closeSync(lockFd); } catch {}
    try { fs.unlinkSync(lockPath); } catch {}
  }
}
const server = http.createServer(async (req, res) => {
  if (req.url.split('?')[0] !== ENDPOINT) return reply(res, 404, { error: 'NOT_FOUND' });
  if (req.method !== 'POST') return reply(res, 405, { error: 'METHOD_NOT_ALLOWED' });
  try {
    const auth = String(req.headers.authorization || '');
    if (!auth.startsWith('Bearer ')) return reply(res, 401, { error: 'OIDC_REQUIRED' });
    const claims = await verifyOidc(auth.slice(7)).catch(error => { if (!error.status) error.status = 401; throw error; });
    const commitHeader = String(req.headers['x-qtdns-commit-sha'] || '');
    const hashHeader = String(req.headers['x-qtdns-archive-sha256'] || '');
    if (commitHeader !== claims.sha || !/^[a-f0-9]{64}$/.test(hashHeader)) return reply(res, 400, { error: 'COMMIT_OR_HASH_HEADER_INVALID' });
    const archive = await readBody(req);
    const result = await deploy(claims, archive, hashHeader);
    return reply(res, 200, { ok: true, ...result });
  } catch (error) {
    const status = error.status || 500;
    log('request_failed', { status, error: error.message });
    return reply(res, status, { ok: false, error: error.message });
  }
});
server.listen(PORT, '127.0.0.1', () => {
  fs.chmodSync(BASE, 0o700);
  log('listener_started', { port: PORT, repository: REPOSITORY, workflowRef: WORKFLOW_REF });
});
