#!/usr/bin/env python3
# qtdns_check.py — 209 只读核验脚本（修复旧脚本空变量拼出 `//` 的问题）。
# 路径全部使用绝对路径，不在路径中间拼接可能为空的变量。只读，不写 DNS、不产生费用。
import os, json, re, urllib.request, urllib.error, subprocess, sys

# 明确绝对路径，不使用未赋值的路径变量
ENVF = "/opt/qtdns/.env"
BASE = "https://api.cloudflare.com/client/v4"

def load_env(path):
    env = {}
    if not os.path.isfile(path):
        return env
    with open(path, "r", encoding="utf-8", errors="replace") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            v = v.strip()
            if len(v) >= 2 and v[0] == v[-1] and v[0] in ("'", '"'):
                v = v[1:-1]
            env[k.strip()] = v
    return env

env = load_env(ENVF)
TOKEN = env.get("CLOUDFLARE_API_TOKEN", "")
ACCT = env.get("CLOUDFLARE_ACCOUNT_ID", "")
try:
    ZONE_MAP = json.loads(env.get("CLOUDFLARE_ZONE_MAP", "{}"))
except Exception:
    ZONE_MAP = {}

def cf(path, method="GET", body=None):
    H = {"authorization": "Bearer " + TOKEN, "content-type": "application/json"}
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + path, headers=H, data=data, method=method)
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.status, json.loads(r.read().decode("utf-8", "replace"))
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", "replace")
        try:
            return e.code, json.loads(raw)
        except Exception:
            return e.code, {"raw": raw[:200]}
    except Exception as e:
        return -1, {"net_err": repr(e)[:160]}

def system_status():
    print("=== 服务状态 ===")
    for s in ("qtdns-api", "qtdns-web", "qtdns-tunnel", "smsbot"):
        active = subprocess.run(["systemctl", "is-active", s], capture_output=True, text=True).stdout.strip()
        print(f"  {s}: {active}")
    code = subprocess.run(["curl", "-s", "-m", "8", "-o", "/tmp/qtdns_check_health.out",
                           "-w", "%{http_code}", "http://127.0.0.1:3210/health"],
                          capture_output=True, text=True).stdout.strip()
    body = ""
    try:
        with open("/tmp/qtdns_check_health.out") as f:
            body = f.read().strip()
    except Exception:
        pass
    print(f"  /health(3210): http={code} body={body}")

def cf_check():
    print("=== Cloudflare 只读核验 ===")
    print("  token_configured=", bool(TOKEN), "account_configured=", bool(ACCT))
    st, b = cf("/user/tokens/verify")
    active = st == 200 and isinstance(b, dict) and b.get("success") and b.get("result", {}).get("status") == "active"
    print("  token_active=", active, "http=", st)
    CLOUD = ["shuji.cc.cd", "xiaochu.de5.net", "mtproxy.de5.net"]
    for domain in CLOUD:
        zid = ZONE_MAP.get(domain)
        if not zid:
            print(f"  {domain}: zone_not_found")
            continue
        std, bd = cf("/zones/" + zid + "/dns_records?per_page=1")
        dns_read = std == 200 and isinstance(bd, dict) and bd.get("success")
        ste, be = cf("/zones/" + zid + "/email/routing/rules?per_page=1")
        er_read = ste == 200 and isinstance(be, dict) and be.get("success")
        sts, bs = cf("/zones/" + zid + "/email/routing")
        settings = bs.get("result") if isinstance(bs, dict) else None
        er_ready = bool(isinstance(settings, dict) and settings.get("enabled") and settings.get("status") == "ready")
        print(f"  {domain}: dns_read={dns_read} email_routing_read={er_read} routing_ready={er_ready}")

if __name__ == "__main__":
    system_status()
    cf_check()
    print("=== qtdns_check DONE ===")
