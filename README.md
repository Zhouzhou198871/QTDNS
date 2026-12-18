# 晴天域礼 QTDNS

SafeW WebApp 域名服务。API 使用服务端 SafeW initData 校验和两个社群成员校验；数据写入 /var/lib/qtdns/state.json。

## 环境配置

服务从 /opt/qtdns/.env 读取配置（权限 0600，已加入 Git 忽略）：
- QTDNS_BOT_TOKEN、SAFEW_API_BASE
- QTDNS_ALLOWED_ORIGINS、QTDNS_FREE_DOMAIN_SUFFIXES、QTDNS_CLAIM_LIMIT_PER_USER
- QTDNS_STATE_FILE
- SPACESHIP_API_KEY、SPACESHIP_API_SECRET、SPACESHIP_API_BASE
- ENABLE_REAL_PURCHASE=false、ENABLE_REAL_DNS_WRITE=false

生产环境固定使用真实域名服务适配器；未完成只读认证时健康状态标记为凭据未就绪，购买与 DNS 写入保持关闭。配置有效凭据后自动执行只读账户域名列表检查。

真实购买由域名账户自身的付款设置结算，QTDNS 不调用独立商户扣款接口。注册请求返回异步操作 ID 后持续轮询，成功后记为 settled，失败时记录内部失败状态，不伪造本地退款。真实购买必须配置 API 凭据、四类联系人 ID，并显式开启 ENABLE_REAL_PURCHASE；默认单笔上限 10 USD、每用户每日上限 10 USD、全站每日上限 25 USD。真实 DNS 写入由 ENABLE_REAL_DNS_WRITE 单独控制。缺少凭据、联系人或限额时保持关闭。联系人优先从账户已有域名读取并验证；仅当没有可用联系人时，才使用完整且真实的联系人资料创建，禁止填入虚构身份信息。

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
