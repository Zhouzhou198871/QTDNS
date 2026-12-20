# QTDNS 209 Webhook 自动部署人工安装手册

> **状态声明：**本文是人工安装手册，不是服务器执行记录。本轮只修改 GitHub 仓库，不对 209 执行任何写入。服务器接收脚本、密钥、systemd 单元和反向代理必须由管理员人工安装并验收后，自动部署才算启用。

## 1. 目标和安全边界

- 仓库：Zhouzhou198871/QTDNS，分支 main。
- 目标设备：VM-O56WKS39（209）；站点：https://dns.lynli.me。
- 应用目录：/opt/qtdns；服务：qtdns-api.service。
- GitHub Actions 仅执行 Build、Package、Webhook 通知；没有 Deploy job，不安装或注册 GitHub Runner。
- 209 的 HTTP 接收进程只监听 127.0.0.1；由现有 HTTPS 反向代理转发。公网入口使用 HMAC-SHA256 强鉴权、时间戳校验和重复提交防护。
- 下载、校验、备份、替换、重启和版本自检均由 209 本地 worker 执行。
- 严禁读取或写入 /opt/qtdns/.env、/etc/qtdns；严禁访问 118.107.5.224；不修改数据库、S3 或用户数据。
- PR12 分支 094ca5b0 保持不变；旧 workflow 文件保留。
- VPS Provider、存储 Billing Provider、SafeW 完整 Bot 继续标记为业务缺口。

## 2. GitHub Actions 侧配置

工作流文件：.github/workflows/qtdns-main-pipeline.yml。

触发条件：
- main 分支 push 自动触发。
- 保留 workflow_dispatch 手动入口。
- Node.js 固定 22.19.0，依次执行 npm run check、npm test、npm run build。
- Build 成功后 Package 从精确 commit 创建 qtdns-source.tar.gz 和 manifest.json，manifest 记录 repository、branch、commitSha、treeSha、archiveSha256、fileCount、nodeVersion。
- 上传 artifact，名称 qtdns-release-<commit SHA>，保留 14 天。
- notify job 依赖 Package，只有 Package 成功且 ref 是 main 才会执行。Build 或 Package 失败不会通知服务器。
- webhook JSON 包含 commit_sha、artifact_download_url、artifact_sha256，并携带 artifact_id、run_id、repository、branch。
- HMAC-SHA256 签名覆盖 timestamp + "." + 原始 JSON 请求体，放在 X-QTDNS-Timestamp 和 X-QTDNS-Signature 请求头。

在 GitHub 仓库 Settings → Secrets and variables → Actions 配置：
1. QTDNS_DEPLOY_WEBHOOK_URL：例如 https://dns.lynli.me/_ops/qtdns-deploy。
2. QTDNS_DEPLOY_WEBHOOK_SECRET：至少 32 字节随机值。由可信终端生成：openssl rand -hex 32。不要提交到仓库或聊天。

## 3. 209 目录、权限和密钥

管理员登录 209 后，先检查路径是否已存在；若已存在，核对用途后再操作，不要覆盖现有文件。

    id -u qtdns-hook >/dev/null 2>&1 || sudo useradd --system --no-create-home --shell /usr/sbin/nologin qtdns-hook
    sudo install -d -o root -g qtdns-hook -m 0750 /opt/qtdns-webhook
    sudo install -d -o root -g root -m 0700 /etc/qtdns-webhook
    sudo install -d -o qtdns-hook -g qtdns-hook -m 0700 /var/lib/qtdns-webhook/queue
    sudo install -d -o root -g root -m 0700 /var/lib/qtdns-webhook/work
    sudo install -d -o root -g root -m 0700 /var/backups/qtdns-deploy

创建 /etc/qtdns-webhook/webhook.env，属主 root:root，权限 0600：

    QTDNS_WEBHOOK_SECRET=替换为与GitHub Secret完全相同的随机值
    QTDNS_WEBHOOK_BIND=127.0.0.1
    QTDNS_WEBHOOK_PORT=8787
    QTDNS_QUEUE_DIR=/var/lib/qtdns-webhook/queue

创建 /etc/qtdns-webhook/github.env，属主 root:root，权限 0600：

    GITHUB_TOKEN=仅有Actions读取权限的仓库令牌
    QTDNS_REPOSITORY=Zhouzhou198871/QTDNS
    QTDNS_APP_DIR=/opt/qtdns
    QTDNS_BACKUP_DIR=/var/backups/qtdns-deploy
    QTDNS_VERSION_URL=https://dns.lynli.me/version
    QTDNS_HEALTH_URL=https://dns.lynli.me/health
    QTDNS_SERVICE=qtdns-api.service

GITHUB_TOKEN 使用仅对本仓库授权、仅 Actions: Read 的 Fine-grained PAT；如组织支持，可改用本机安全刷新 GitHub App installation token。令牌不得进入 webhook payload、命令参数、日志或仓库。定期轮换。以上密钥目录为 /etc/qtdns-webhook，绝不是 /etc/qtdns。

## 4. Webhook 接收器和本机部署脚本完整源码

将以下源码保存为 /opt/qtdns-webhook/qtdns_webhook.py，属主 root:root，权限 0750。只使用 Python 3 标准库。serve 模式只验证并写入队列；deploy 模式由固定 systemd oneshot 服务执行。HTTP 请求不允许传入命令、文件路径、服务名或任意 URL。

    #!/usr/bin/env python3
    import fcntl
    import hashlib
    import hmac
    import http.server
    import json
    import os
    import pathlib
    import re
    import shutil
    import stat
    import subprocess
    import sys
    import tarfile
    import tempfile
    import time
    import urllib.request
    import urllib.error
    import zipfile

    REPO = "Zhouzhou198871/QTDNS"
    SHA_RE = re.compile(r"^[0-9a-f]{40}$")
    HEX_RE = re.compile(r"^[0-9a-f]{64}$")
    MAX_BODY = 16384
    PROTECTED = {".git", ".github", "node_modules", ".env"}
    BAD_SUFFIXES = (".env", ".pem", ".key", ".p12", ".pfx", ".sqlite", ".sqlite3", ".db", ".dump", ".log", ".bak", ".swp", ".tmp")

    def env(name, default=None):
        value = os.environ.get(name, default)
        if value is None or value == "":
            raise RuntimeError("missing environment setting: " + name)
        return value

    def payload_check(p):
        if not isinstance(p, dict) or p.get("repository") != REPO or p.get("branch") != "main":
            raise ValueError("repository or branch rejected")
        sha, digest = p.get("commit_sha", ""), p.get("artifact_sha256", "")
        if not isinstance(sha, str) or not SHA_RE.fullmatch(sha):
            raise ValueError("invalid commit SHA")
        if not isinstance(digest, str) or not HEX_RE.fullmatch(digest):
            raise ValueError("invalid artifact digest")
        aid, rid = p.get("artifact_id"), p.get("run_id")
        if type(aid) is not int or aid <= 0 or type(rid) is not int or rid <= 0:
            raise ValueError("invalid artifact/run id")
        expected = f"https://api.github.com/repos/{REPO}/actions/artifacts/{aid}/zip"
        if p.get("artifact_download_url") != expected:
            raise ValueError("artifact URL rejected")
        return p

    def serve():
        secret = env("QTDNS_WEBHOOK_SECRET").encode()
        queue = pathlib.Path(env("QTDNS_QUEUE_DIR"))
        bind = env("QTDNS_WEBHOOK_BIND", "127.0.0.1")
        port = int(env("QTDNS_WEBHOOK_PORT", "8787"))
        if bind != "127.0.0.1":
            raise RuntimeError("receiver must bind to loopback")
        if not queue.is_dir() or queue.is_symlink():
            raise RuntimeError("queue directory must already exist and be a real directory")

        class Handler(http.server.BaseHTTPRequestHandler):
            server_version = "QTDNS-Hook"
            def log_message(self, fmt, *args):
                # Do not log headers, payload, HMAC, or secrets.
                print("qtdns-webhook request", self.command, self.path.split("?")[0], flush=True)

            def do_POST(self):
                if self.path != "/_ops/qtdns-deploy":
                    self.send_error(404)
                    return
                try:
                    length = int(self.headers.get("Content-Length", "0"))
                    if length <= 0 or length > MAX_BODY:
                        raise ValueError("invalid body size")
                    body = self.rfile.read(length)
                    ts = self.headers.get("X-QTDNS-Timestamp", "")
                    sig = self.headers.get("X-QTDNS-Signature", "")
                    if not ts.isdigit() or abs(int(time.time()) - int(ts)) > 300:
                        raise ValueError("stale timestamp")
                    expected = "sha256=" + hmac.new(secret, ts.encode() + b"." + body, hashlib.sha256).hexdigest()
                    if not hmac.compare_digest(expected, sig):
                        raise ValueError("bad signature")
                    p = payload_check(json.loads(body))
                    sha = p["commit_sha"]
                    pending = queue / (sha + ".json")
                    done = queue / (sha + ".done")
                    if done.exists() or pending.exists():
                        self.send_response(202)
                        self.end_headers()
                        self.wfile.write(b'{"accepted":true,"duplicate":true}\n')
                        return
                    fd = os.open(pending, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
                    with os.fdopen(fd, "wb") as f:
                        f.write(json.dumps(p, sort_keys=True, separators=(",", ":")).encode())
                        f.flush()
                        os.fsync(f.fileno())
                    # qtdns-webhook-deploy.path watches this queue; the unprivileged
                    # receiver has no systemctl or sudo privilege.
                    self.send_response(202)
                    self.end_headers()
                    self.wfile.write(b'{"accepted":true}\n')
                except Exception:
                    self.send_response(401)
                    self.end_headers()
                    self.wfile.write(b'{"accepted":false}\n')

        http.server.ThreadingHTTPServer((bind, port), Handler).serve_forever()

    def gh_get(url, token, output=None):
        req = urllib.request.Request(url, headers={
            "Authorization": "Bearer " + token,
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "QTDNS-local-deployer",
        })
        with urllib.request.urlopen(req, timeout=90) as response:
            data = response.read()
        if output is not None:
            pathlib.Path(output).write_bytes(data)
        return data

    def gh_download(url, token, output):
        # Do not forward the GitHub bearer token to the signed object-storage redirect.
        class NoRedirect(urllib.request.HTTPRedirectHandler):
            def redirect_request(self, req, fp, code, msg, headers, newurl):
                return None
        req = urllib.request.Request(url, headers={
            "Authorization": "Bearer " + token,
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "QTDNS-local-deployer",
        })
        try:
            with urllib.request.build_opener(NoRedirect).open(req, timeout=90) as response:
                data = response.read()
        except urllib.error.HTTPError as exc:
            if exc.code not in (301, 302, 303, 307, 308):
                raise
            location = exc.headers.get("Location")
            if not location or not location.startswith("https://"):
                raise RuntimeError("artifact redirect is not HTTPS")
            # Signed URL is a one-time bearer URL; send no GitHub Authorization header.
            with urllib.request.urlopen(urllib.request.Request(location, headers={
                "User-Agent": "QTDNS-local-deployer"
            }), timeout=90) as response:
                data = response.read()
        pathlib.Path(output).write_bytes(data)

    def safe_path(name):
        if not name or "\\" in name or name.startswith("/"):
            raise RuntimeError("unsafe archive path")
        p = pathlib.PurePosixPath(name)
        if any(x in ("", ".", "..") for x in p.parts):
            raise RuntimeError("path traversal")
        for part in p.parts:
            low = part.lower()
            if part in PROTECTED or low == ".env" or low.startswith(".env."):
                raise RuntimeError("protected path in archive")
            if low.endswith(BAD_SUFFIXES) or "backup" in low or part.startswith(".worktree"):
                raise RuntimeError("runtime/backup path in archive")
        return p

    def live_check(sha):
        def read_json(url):
            req = urllib.request.Request(url, headers={"Cache-Control": "no-cache"})
            with urllib.request.urlopen(req, timeout=25) as r:
                if r.status != 200:
                    raise RuntimeError("health/version HTTP failure")
                return json.loads(r.read(1024 * 1024))
        health = read_json(env("QTDNS_HEALTH_URL", "https://dns.lynli.me/health"))
        version = read_json(env("QTDNS_VERSION_URL", "https://dns.lynli.me/version"))
        if health.get("status") != "ok" or version.get("commitSha") != sha:
            raise RuntimeError("health or live commit SHA verification failed")

    def deploy_one(p):
        if env("QTDNS_REPOSITORY", REPO) != REPO:
            raise RuntimeError("repository configuration mismatch")
        app = pathlib.Path(env("QTDNS_APP_DIR", "/opt/qtdns"))
        backup_root = pathlib.Path(env("QTDNS_BACKUP_DIR", "/var/backups/qtdns-deploy"))
        service = env("QTDNS_SERVICE", "qtdns-api.service")
        if app != pathlib.Path("/opt/qtdns") or service != "qtdns-api.service":
            raise RuntimeError("application path or service rejected")
        if app.is_symlink() or not app.is_dir() or backup_root.is_symlink() or not backup_root.is_dir():
            raise RuntimeError("application/backup directory unsafe")
        sha, aid, rid = p["commit_sha"], p["artifact_id"], p["run_id"]
        token = env("GITHUB_TOKEN")
        api = f"https://api.github.com/repos/{REPO}"
        meta = json.loads(gh_get(f"{api}/actions/artifacts/{aid}", token))
        if meta.get("expired") or meta.get("name") != "qtdns-release-" + sha:
            raise RuntimeError("artifact expired or name mismatch")
        if (meta.get("workflow_run") or {}).get("id") != rid:
            raise RuntimeError("artifact workflow run mismatch")
        # Reject stale notifications: only the current main head may deploy.
        head = json.loads(gh_get(f"{api}/git/ref/heads/main", token))
        if (head.get("object") or {}).get("sha") != sha:
            raise RuntimeError("stale commit; main has moved forward")
        work_root = pathlib.Path("/var/lib/qtdns-webhook/work")
        work = pathlib.Path(tempfile.mkdtemp(prefix="release-", dir=work_root))
        os.chmod(work, 0o700)
        changed, created, made_dirs = [], [], []
        old_sha = None
        manager = subprocess.check_output(["/usr/bin/systemctl", "show-environment"], text=True)
        for line in manager.splitlines():
            if line.startswith("QTDNS_COMMIT_SHA="):
                old_sha = line.split("=", 1)[1]
        try:
            zip_path = work / "artifact.zip"
            gh_download(p["artifact_download_url"], token, zip_path)
            with zipfile.ZipFile(zip_path) as zf:
                infos = zf.infolist()
                if {x.filename for x in infos} != {"qtdns-source.tar.gz", "manifest.json"} or len(infos) != 2:
                    raise RuntimeError("artifact contents unexpected")
                for info in infos:
                    mode = (info.external_attr >> 16) & 0xffff
                    if not stat.S_ISREG(mode):
                        raise RuntimeError("artifact member is not a regular file")
                    safe_path(info.filename)
                    if info.file_size > 2 * 1024 * 1024 * 1024:
                        raise RuntimeError("artifact member too large")
                for name in ("qtdns-source.tar.gz", "manifest.json"):
                    with zf.open(name) as src, open(work / name, "xb") as dst:
                        shutil.copyfileobj(src, dst)
            archive = work / "qtdns-source.tar.gz"
            digest = hashlib.sha256(archive.read_bytes()).hexdigest()
            if not hmac.compare_digest(digest, p["artifact_sha256"]):
                raise RuntimeError("artifact SHA256 mismatch")
            manifest = json.loads((work / "manifest.json").read_text())
            if manifest.get("repository") != REPO or manifest.get("branch") != "main":
                raise RuntimeError("manifest repository/branch mismatch")
            if manifest.get("commitSha") != sha or manifest.get("archiveSha256") != digest:
                raise RuntimeError("manifest SHA mismatch")
            stage = work / "stage"
            stage.mkdir()
            entries, total = {}, 0
            with tarfile.open(archive, "r:gz") as tf:
                members = tf.getmembers()
                if len(members) != manifest.get("fileCount") or not members or len(members) > 50000:
                    raise RuntimeError("archive file count mismatch")
                for m in members:
                    rel = safe_path(m.name)
                    key = rel.as_posix()
                    if key in entries or not m.isfile() or m.size < 0:
                        raise RuntimeError("duplicate/non-regular archive member")
                    total += m.size
                    if total > 2 * 1024 * 1024 * 1024:
                        raise RuntimeError("expanded archive too large")
                    entries[key] = m
                for key, m in entries.items():
                    src = tf.extractfile(m)
                    if src is None:
                        raise RuntimeError("archive member unreadable")
                    dst = stage.joinpath(*pathlib.PurePosixPath(key).parts)
                    dst.parent.mkdir(parents=True, exist_ok=True)
                    fd = os.open(dst, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
                    with os.fdopen(fd, "wb") as out:
                        shutil.copyfileobj(src, out, 1024 * 1024)
                    os.chmod(dst, 0o755 if m.mode & 0o111 else 0o644)
            backup = backup_root / (str(int(time.time())) + "-" + sha)
            backup.mkdir(mode=0o700)
            for key in sorted(entries):
                rel = pathlib.PurePosixPath(key)
                target, parent = app.joinpath(*rel.parts), app
                for part in rel.parts[:-1]:
                    parent = parent / part
                    if parent.exists() or parent.is_symlink():
                        if parent.is_symlink() or not parent.is_dir():
                            raise RuntimeError("unsafe target parent")
                    else:
                        parent.mkdir(mode=0o755)
                        made_dirs.append(parent)
                if target.is_symlink():
                    raise RuntimeError("symlink target refused")
                if target.exists():
                    if not stat.S_ISREG(os.lstat(target).st_mode):
                        raise RuntimeError("non-regular target refused")
                    saved = backup.joinpath(*rel.parts)
                    saved.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copy2(target, saved, follow_symlinks=False)
                    changed.append((target, saved))
                else:
                    created.append(target)
                os.replace(stage.joinpath(*rel.parts), target)
            subprocess.run(["/usr/bin/systemctl", "set-environment", "QTDNS_COMMIT_SHA=" + sha], check=True)
            subprocess.run(["/usr/bin/systemctl", "restart", service], check=True, timeout=90)
            subprocess.run(["/usr/bin/systemctl", "is-active", "--quiet", service], check=True)
            live_check(sha)
            print("DEPLOY_OK", sha, "files", len(entries), flush=True)
        except Exception:
            for target in reversed(created):
                try:
                    if target.is_file() and not target.is_symlink():
                        target.unlink()
                except OSError:
                    pass
            for target, saved in reversed(changed):
                target.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(saved, target, follow_symlinks=False)
            for d in sorted(made_dirs, key=lambda x: len(x.parts), reverse=True):
                try:
                    d.rmdir()
                except OSError:
                    pass
            if old_sha is None:
                subprocess.run(["/usr/bin/systemctl", "unset-environment", "QTDNS_COMMIT_SHA"], check=True)
            else:
                if not SHA_RE.fullmatch(old_sha):
                    raise RuntimeError("old manager SHA invalid; manual recovery required")
                subprocess.run(["/usr/bin/systemctl", "set-environment", "QTDNS_COMMIT_SHA=" + old_sha], check=True)
            subprocess.run(["/usr/bin/systemctl", "restart", service], check=True, timeout=90)
            subprocess.run(["/usr/bin/systemctl", "is-active", "--quiet", service], check=True)
            raise
        finally:
            shutil.rmtree(work, ignore_errors=True)

    def deploy():
        queue = pathlib.Path(env("QTDNS_QUEUE_DIR", "/var/lib/qtdns-webhook/queue"))
        with open("/run/lock/qtdns-webhook-deploy.lock", "w") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            while True:
                pending_items = sorted(queue.glob("*.json"))
                if not pending_items:
                    break
                for item in pending_items:
                    try:
                        p = payload_check(json.loads(item.read_text()))
                        deploy_one(p)
                        item.rename(item.with_suffix(".done"))
                    except Exception as exc:
                        # Quarantine the failed item so it cannot block later commits.
                        item.rename(item.with_suffix(".failed"))
                        print("DEPLOY_FAILED", item.name, type(exc).__name__, str(exc), flush=True)
                        raise

    if __name__ == "__main__":
        if len(sys.argv) != 2 or sys.argv[1] not in ("serve", "deploy"):
            raise SystemExit("usage: qtdns_webhook.py serve|deploy")
        serve() if sys.argv[1] == "serve" else deploy()

## 5. systemd 服务单元完整内容

创建 /etc/systemd/system/qtdns-webhook.service：

    [Unit]
    Description=QTDNS authenticated deployment webhook receiver
    After=network.target

    [Service]
    Type=simple
    User=qtdns-hook
    Group=qtdns-hook
    EnvironmentFile=/etc/qtdns-webhook/webhook.env
    ExecStart=/usr/bin/python3 /opt/qtdns-webhook/qtdns_webhook.py serve
    Restart=on-failure
    RestartSec=3
    NoNewPrivileges=true
    PrivateTmp=true
    ProtectHome=true
    ProtectSystem=strict
    ReadWritePaths=/var/lib/qtdns-webhook/queue
    CapabilityBoundingSet=
    RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX
    UMask=0077

    [Install]
    WantedBy=multi-user.target

创建 /etc/systemd/system/qtdns-webhook-deploy.service：

    [Unit]
    Description=QTDNS local artifact deployment worker
    After=network-online.target
    Wants=network-online.target

    [Service]
    Type=oneshot
    User=root
    Group=root
    EnvironmentFile=/etc/qtdns-webhook/webhook.env
    EnvironmentFile=/etc/qtdns-webhook/github.env
    ExecStart=/usr/bin/python3 /opt/qtdns-webhook/qtdns_webhook.py deploy
    NoNewPrivileges=true
    PrivateTmp=true
    ProtectHome=true
    ProtectSystem=strict
    ReadWritePaths=/opt/qtdns /var/lib/qtdns-webhook /var/backups/qtdns-deploy /run/lock
    CapabilityBoundingSet=
    RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX
    UMask=0077
    TimeoutStartSec=10min

    [Install]
    WantedBy=multi-user.target

创建 /etc/systemd/system/qtdns-webhook-deploy.path：

    [Unit]
    Description=Watch QTDNS authenticated deployment queue

    [Path]
    PathExistsGlob=/var/lib/qtdns-webhook/queue/*.json
    Unit=qtdns-webhook-deploy.service

    [Install]
    WantedBy=multi-user.target

接收器以无登录系统账户 qtdns-hook 运行，只能写入自己的队列目录；它不调用 systemctl、不拥有 sudo 权限。systemd path unit 负责监视队列并启动固定 worker。worker 以 root 运行，是因为它需要更新应用文件和重启唯一指定的服务；请求数据不能改变 worker 命令、路径或服务名。

安装和启动（人工操作）：

    sudo chown root:qtdns-hook /opt/qtdns-webhook/qtdns_webhook.py
    sudo chmod 0750 /opt/qtdns-webhook/qtdns_webhook.py
    sudo chown qtdns-hook:qtdns-hook /var/lib/qtdns-webhook/queue
    sudo chmod 0700 /var/lib/qtdns-webhook/queue
    sudo chown root:root /etc/qtdns-webhook/*.env
    sudo chmod 0600 /etc/qtdns-webhook/*.env
    sudo systemctl daemon-reload
    sudo systemd-analyze verify /etc/systemd/system/qtdns-webhook.service /etc/systemd/system/qtdns-webhook-deploy.service /etc/systemd/system/qtdns-webhook-deploy.path
    sudo systemctl enable --now qtdns-webhook.service qtdns-webhook-deploy.path
    sudo systemctl status qtdns-webhook.service --no-pager

不安装 Runner，不创建 Runner 标签，不配置 sudoers 或 visudo。Webhook 接收进程不是 root，也没有 sudo 权限；只有由 systemd path unit 启动的固定 worker 以 root 执行部署。

## 6. HTTPS 反向代理配置

应用只监听 127.0.0.1:8787，不得把 8787 暴露到公网。将以下路由合并进现有 Caddy 站点配置，不要覆盖现有站点：

    handle /_ops/qtdns-deploy {
        reverse_proxy 127.0.0.1:8787
    }

必须保留原始路径；不要使用会剥离路径前缀的 handle_path。公网使用有效 HTTPS。若使用 Cloudflare，建议限制源站仅接收 Cloudflare HTTPS 流量，并为该路径配置速率限制；IP 限制不能替代 HMAC。接收器只接受 POST 和精确路径，其他请求拒绝。

## 7. 人工验收和回滚演练

1. 确认接收器仅监听 127.0.0.1:8787，公网不能直连 8787。
2. 无签名、错误签名、过期时间戳、错误仓库、非 main、错误 artifact URL 均必须拒绝。
3. 同一 commit 重复通知只能入队一次；完成后保留 .done 标记，阻止短期重放。
4. worker 必须从 GitHub API 验证 artifact 名称、未过期状态、workflow run ID，并确认通知 SHA 仍是 main 当前 HEAD，旧通知不能回滚新版本。
5. 验证 artifact SHA256、manifest SHA、manifest commitSha 和 fileCount 一致。
6. 通过测试归档演练路径穿越、符号链接、硬链接、重复路径、设备文件、.env、数据库文件，均应拒绝。
7. 演练服务重启失败或 /version SHA 不匹配时，文件与 systemd manager SHA 自动回滚，旧服务恢复 active。
8. 在 GitHub Actions 页面确认 Build、Package、Notify 真实结果；在 209 核对 worker 日志、qtdns-api.service、/health 和 /version。
9. artifact 保留 14 天；过期 artifact 必须失败关闭。

只读检查：

    sudo systemctl is-active qtdns-webhook.service
    sudo ss -lntp | grep '127.0.0.1:8787'
    curl -sS -o /dev/null -w '%{http_code}\n' https://dns.lynli.me/health
    curl -fsS https://dns.lynli.me/version

## 8. 最终运行链路

    git push main
      -> GitHub Actions Build (Node 22.19.0)
      -> npm run check
      -> npm test
      -> npm run build
      -> Package archive + manifest + SHA256
      -> Upload immutable GitHub Artifact
      -> HMAC authenticated webhook POST
      -> 209 loopback receiver validates and queues
      -> 209 local worker downloads artifact with read-only GitHub token
      -> metadata + SHA256 + manifest + archive member validation
      -> backup /opt/qtdns files
      -> replace files; set QTDNS_COMMIT_SHA
      -> restart qtdns-api.service
      -> /health + /version SHA verification
      -> automatic rollback on deployment or verification failure

GitHub 只负责构建、打包和通知；服务器本机下载并执行部署。此方案不依赖 GitHub Runner、Runner 注册标签、sudoers 或 visudo。

**当前交付范围：**GitHub workflow 和本文档提交到 main。服务器脚本安装、密钥配置、systemd 服务、Caddy 路由和真实生产验收，必须由管理员人工登录 209 按本文完成；本会话不执行服务器写入。
