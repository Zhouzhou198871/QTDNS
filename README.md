# 晴天域礼 QTDNS

SafeW WebApp 域名服务。API 使用服务端 SafeW initData 校验和两个社群成员校验；数据写入 /var/lib/qtdns/state.json。

## 环境配置

服务从 /opt/qtdns/.env 读取配置（权限 0600，已加入 Git 忽略）：
- QTDNS_BOT_TOKEN、SAFEW_API_BASE
- QTDNS_ALLOWED_ORIGINS、QTDNS_FREE_DOMAIN_SUFFIXES、QTDNS_CLAIM_LIMIT_PER_USER
- QTDNS_STATE_FILE
- SPACESHIP_API_KEY、SPACESHIP_API_SECRET、SPACESHIP_API_BASE
- ENABLE_REAL_PURCHASE=false、ENABLE_REAL_DNS_WRITE=false

未配置 Spaceship 凭据时自动使用 MOCK。填入完整 Key/Secret 后自动选择 REAL，并执行一次只读域名列表自检。REAL 模式默认不允许购买或 DNS 写入。

真实支付宝自动扣款接口契约和服务端凭据尚未提供：当前 MOCK 支付只用于测试；REAL 支付适配器失败关闭，不能仅打开 ENABLE_REAL_PURCHASE 就真实扣款。上线真实扣款前必须接入并验收正式支付 API、退款 API、幂等键和异步回调。

## 主要 API

- POST /api/safew/auth：SafeW initData 和两个社群资格验证。
- POST /api/v1/domains/availability、GET /api/v1/domains：域名可用性及账户列表。
- POST /api/v1/orders/quote：报价。
- POST /api/v1/orders：幂等创建订单。
- POST /api/v1/orders/{id}/confirm、POST /api/v1/orders/{id}/accept：支付/注册两阶段确认。
- GET /api/v1/orders/{id}/status、GET /api/v1/async-operations?id=...：订单与异步操作状态。
- GET/PUT /api/v1/domains/{domain}/dns-records、DELETE /api/v1/domains/{domain}/dns-records/{recordId}：DNS 记录管理。
- GET /api/v1/subdomains/token、POST /api/v1/subdomains/claims、GET /api/v1/subdomains/claims：90 秒一次性领取 token、二级域名领取和个人领取记录。
- POST /api/v1/domains/{domain}：仅允许已支付且未提交注册的订单发起注册；注册操作由 POST /api/v1/orders/{id}/confirm 统一驱动。

MOCK 覆盖报价、模拟支付、注册确认、异步轮询、失败回滚、DNS 和机器人通知。真实域名注册需要 domains:billing；域名读取需要 domains:read；DNS 读写需要 dnsrecords:read / dnsrecords:write。

## 测试与部署

node --check app.js
node --check server/index.js
node --check server/spaceship.js
node --check server/payment.js
node --test server/index.test.js

API systemd：qtdns-api.service；Caddy：qtdns-web.service；站点：https://dns.lynli.me
SafeW/Telegram 菜单入口 URL：https://dns.lynli.me/