#!/usr/bin/env bash
#
# QTDNS 自托管部署脚本（不依赖 Vercel / GitHub Pages）。
# 在承载 dns.lynli.me 的服务器上执行，或在已 checkout 本仓库的 self-hosted runner 上执行。
#
# 行为：
#   1. 备份将要被覆盖的前端静态文件与 server 目录到 /var/backups/qtdns/<sha>/
#   2. 同步前端静态资源到 Caddy 静态根；同步 server/ 与 scripts/ 到 /opt/qtdns/
#   3. 不覆盖 /opt/qtdns/.env，不触碰 /var/lib/qtdns 下的状态文件
#   4. 重启 qtdns-api.service，做 /health 与版本标记校验
#
# 可通过环境变量覆盖：
#   APP_DIR=/opt/qtdns            后端代码与 .env 所在目录
#   BACKUP_DIR=/var/backups/qtdns 备份根目录
#   SERVICE=qtdns-api.service     要重启的 API systemd 单元
#   STATIC_ROOT=                  强制指定静态根（留空则从 Caddyfile 探测）
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/qtdns}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/qtdns}"
SERVICE="${SERVICE:-qtdns-api.service}"
SOURCE_DIR="${GITHUB_WORKSPACE:-$(cd "$(dirname "$0")/.." && pwd)}"
SHA="${GITHUB_SHA:-$(date +%Y%m%d%H%M%S)}"
EXPECT_BUILD="2026.12.20-selfhost-mail-boss-r8"

log() { printf '[deploy-selfhost] %s\n' "$*"; }
die() { echo "::error::$*" >&2; exit 1; }

[ -d "$SOURCE_DIR" ] || die "source dir not found: $SOURCE_DIR"
[ -f "$SOURCE_DIR/server/index.js" ] || die "server/index.js missing in source: $SOURCE_DIR"

# --- 1. 探测 Caddy 静态根（与旧 209 通道同一套判定逻辑）---
detect_static_root() {
  if [ -n "${STATIC_ROOT:-}" ]; then echo "$STATIC_ROOT"; return 0; fi
  local caddyfile=""
  for candidate in /etc/caddy/Caddyfile /usr/local/etc/caddy/Caddyfile "$SOURCE_DIR/Caddyfile"; do
    if sudo test -f "$candidate"; then caddyfile="$candidate"; break; fi
  done
  [ -n "$caddyfile" ] || return 1
  sudo caddy adapt --config "$caddyfile" --adapter caddyfile --pretty > /tmp/qtdns-caddy.json 2>/dev/null
  python3 - /tmp/qtdns-caddy.json <<'PY'
import json, os, pathlib, sys
data = json.load(open(sys.argv[1], encoding="utf-8"))
roots = set()
def walk(value):
    if isinstance(value, dict):
        if value.get("handler") == "vars" and isinstance(value.get("root"), str):
            roots.add(os.path.realpath(value["root"]))
        for child in value.values(): walk(child)
    elif isinstance(value, list):
        for child in value: walk(child)
walk(data.get("apps", {}).get("http", {}).get("servers", {}))
candidates = []
for root in sorted(roots):
    folder = pathlib.Path(root)
    names = ("index.html", "app.js", "styles.css")
    if all((folder / n).is_file() for n in names):
        candidates.append(root)
if len(candidates) == 1:
    print(candidates[0])
else:
    print("AMBIGUOUS:" + ",".join(candidates), file=sys.stderr)
    sys.exit(1)
PY
}

STATIC_ROOT="$(detect_static_root)" || die "cannot detect Caddy static root; set STATIC_ROOT= explicitly"
log "static root: $STATIC_ROOT"
log "app dir:     $APP_DIR"

mkdir -p "$APP_DIR"
BACKUP="$BACKUP_DIR/$SHA"
sudo install -d -m 0750 "$BACKUP"

# --- 2. 备份 ---
log "backing up to $BACKUP"
if [ -d "$STATIC_ROOT" ]; then
  sudo cp -a "$STATIC_ROOT" "$BACKUP/static-root" 2>/dev/null || true
fi
if [ -d "$APP_DIR/server" ]; then
  sudo cp -a "$APP_DIR/server" "$BACKUP/server"
fi

# --- 3. 同步前端静态资源 ---
STATIC_FILES=(
  index.html app.js styles.css config.js
  cloud-console.js cloud-console.css
  ssl-console.js ssl-console.css
  static-sites-dashboard.js
)
for file in "${STATIC_FILES[@]}"; do
  [ -f "$SOURCE_DIR/$file" ] || die "missing static asset: $file"
  sudo install -m 0644 "$SOURCE_DIR/$file" "$STATIC_ROOT/$file"
done
if [ -d "$SOURCE_DIR/assets" ]; then sudo cp -a "$SOURCE_DIR/assets/." "$STATIC_ROOT/assets/"; fi
if [ -d "$SOURCE_DIR/public" ]; then sudo cp -a "$SOURCE_DIR/public/." "$STATIC_ROOT/public/"; fi

# --- 4. 同步后端代码（不覆盖 .env 与状态文件）---
sudo install -d -m 0755 "$APP_DIR/server"
sudo cp -a "$SOURCE_DIR/server/." "$APP_DIR/server/"
sudo install -d -m 0755 "$APP_DIR/scripts"
sudo cp -a "$SOURCE_DIR/scripts/." "$APP_DIR/scripts/"

# --- 5. 语法自检 ---
node --check "$SOURCE_DIR/app.js"
node --check "$APP_DIR/server/index.js"
node --check "$APP_DIR/server/browser-auth.js"
node --check "$APP_DIR/server/mail-service.js"

# --- 6. 重启 API 服务 ---
if systemctl list-unit-files "$SERVICE" >/dev/null 2>&1; then
  sudo systemctl restart "$SERVICE"
  log "restarted $SERVICE"
else
  log "WARNING: systemd unit $SERVICE not found; skipping restart"
fi

# --- 7. 健康与版本校验 ---
resolve=(--resolve dns.lynli.me:443:127.0.0.1)
health="$(curl -kfsS "${resolve[@]}" https://dns.lynli.me/health)" || die "health check failed: $health"
python3 -c 'import json,sys; assert json.loads(sys.argv[1]) == {"status":"ok"}' "$health" || die "health payload unexpected"

live_app="$(curl -kfsS "${resolve[@]}" https://dns.lynli.me/app.js)"
live_index="$(curl -kfsS "${resolve[@]}" https://dns.lynli.me/)"
grep -q "$EXPECT_BUILD" <<<"$live_app" || die "live app.js build marker mismatch: $EXPECT_BUILD"
grep -q "$EXPECT_BUILD" <<<"$live_index" || die "live index build marker mismatch: $EXPECT_BUILD"
grep -q "Boss@lynli.me" <<<"$(curl -kfsS "${resolve[@]}" https://dns.lynli.me/app.js)" || die "Boss@lynli.me sender marker missing in live app.js"

log "deploy OK: $EXPECT_BUILD"
log "backup kept at $BACKUP"
