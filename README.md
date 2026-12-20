# 晴天域礼 QTDNS

SafeW WebApp 域名服务。API 使用服务端 SafeW initData 校验和两个社群成员校验；数据写入 /var/lib/qtdns/state.json。普通浏览器使用邮箱验证码或 GitHub OAuth 建立独立网页账户。

## 环境配置

服务从 /opt/qtdns/.env 读取配置（权限 0600，已加入 Git 忽略）：
- QTDNS_BOT_TOKEN、SAFEW_API_BASE
- QTDNS_ALLOWED_ORIGINS、QTDNS_FREE_DOMAIN_SUFFIXES、QTDNS_CLAIM_LIMIT_PER_USER
- QTDNS_STATE_FILE
- QTDNS_AUTH_SECRET、QTDNS_AUTH_COOKIE_SECURE、QTDNS_WEB_BASE_URL
- GITHUB_CLIENT_ID、GITHUB_CLIENT_SECRET、GITHUB_CALLBACK_URL
- QTDNS_AUTH_EMAIL_FROM
- SPACESHIP_API_KEY、SPACESHIP_API_SECRET、SPACESHIP_API_BASE
- ENABLE_REAL_PURCHASE=false、ENABLE_REAL_DNS_WRITE=false

生产环境固定使用真实域名服务适配器；未完成只读认证时健康状态标记为凭据未就绪，购买与 DNS 写入保持关闭。配置有效凭据后自动执行只读账户域名列表检查。

真实购买由域名账户自身的付款设置结算，QTDNS 不调用独立商户扣款接口。注册请求返回异步操作 ID 后持续轮询，成功后记为 settled，失败时记录内部失败状态，不伪造本地退款。真实购买必须配置 API 凭据、四类联系人 ID，并显式开启 ENABLE_REAL_PURCHASE；不设置固定单笔或每日 USD 限额（0 表示不限额）。真实 DNS 写入由 ENABLE_REAL_DNS_WRITE 单独控制。真实购买开关默认关闭；未认证状态不影响浏览和内部权益流程。联系人优先从账户已有域名读取并验证；仅当没有可用联系人时，才使用完整且真实的联系人资料创建，禁止填入虚构身份信息。

## 主要 API

- POST /api/safew/auth：SafeW initData 和两个社群资格验证。
- GET /api/v1/auth/session、POST /api/v1/auth/email/code、POST /api/v1/auth/email/verify、GET /api/v1/auth/code-host、GET /api/v1/auth/code-host/callback、POST /api/v1/auth/logout：浏览器账户会话、邮箱验证码和 OAuth 登录。
- POST /api/v1/domains/availability、GET /api/v1/domains：域名可用性及账户列表。
- POST /api/v1/orders/quote：报价。
- POST /api/v1/orders：幂等创建订单。
- POST /api/v1/orders/{id}/confirm、POST /api/v1/orders/{id}/accept：支付/注册两阶段确认。
- GET /api/v1/orders/{id}/status、GET /api/v1/async-operations?id=...：订单与异步操作状态。
- GET/PUT /api/v1/domains/{domain}/dns-records、DELETE /api/v1/domains/{domain}/dns-records/{recordId}：DNS 记录管理。
- GET /api/v1/subdomains/token、POST /api/v1/subdomains/claims、GET /api/v1/subdomains/claims：90 秒一次性领取 token、二级域名领取和个人领取记录。
- POST /api/v1/domains/{domain}：仅允许已支付且未提交注册的订单发起注册；注册操作由 POST /api/v1/orders/{id}/confirm 统一驱动。

MOCK 覆盖报价、模拟支付、注册确认、异步轮询、失败回滚、DNS 和机器人通知。真实域名注册需要 domains:billing；域名读取需要 domains:read；DNS 读写需要 dnsrecords:read / dnsrecords:write。

## 主站监控告警

监控告警是主站内部功能，复用现有网页账户与统一导航，不单独创建站点或登录入口。

- 监控类型按规则分别执行：HTTP(S) 状态、SSL 证书、DNS 记录变化、域名到期查询；SSL 类型只接受 HTTPS。
- 仅允许用户本人名下域名和主站健康地址；目标解析结果必须为公网地址。HTTP 与 TLS 探测使用已校验的解析地址连接，拒绝跳转，避免探测请求被重定向到其他目标。
- 巡检频率支持 5 / 10 / 30 / 60 分钟；连续失败阈值支持 1 / 2 / 3 / 5 次，默认连续失败 2 次才触发可用性告警，降低瞬时网络抖动造成的误报；暂停后停止自动巡检，重新启用或修改目标/阈值后进入待检测状态。
- 异常事件保留触发、确认、恢复和通知投递状态；通知失败按退避策略自动重试，最多 5 次，也可由用户在主站告警记录中手动重试。
- 告警确认不等于故障恢复；只有后续真实检测恢复正常才会关闭异常事件并产生恢复通知。
- 用户只能读取、确认和重试自己的告警。检测样本与事件历史均有保留上限，状态以服务端实际探测结果为准。

监控 API：`GET/POST /api/v1/monitoring`、`PATCH/DELETE /api/v1/monitoring/{id}`、`POST /api/v1/monitoring/{id}/check`、`GET /api/v1/monitoring/{id}/report`、`POST /api/v1/monitoring/alerts/{alertId}/ack`、`POST /api/v1/monitoring/alerts/{alertId}/retry`。

## 部署架构与自动化流程

### 域名与运行边界

- `dns.lynli.me`：Cloudflare Pages 静态站点，直接发布仓库根目录现有 `index.html`、JavaScript、CSS 及静态资源，不执行前端编译。浏览器端 API 请求目标为 `https://svc.lynli.me`。
- `svc.lynli.me`：指向 209 服务器，承载 QTDNS 后端 API。当前仓库没有 bot 机器人源码；bot 源码入库后，将与后端一起在 209 服务器运行常驻进程，不迁移至 Cloudflare 无状态运行环境。
- `assets.lynli.me`：DigitalOcean Spaces 对象存储与 Cloudflare CDN 使用的资源域名。Spaces 上传请求继续使用 DigitalOcean Spaces 原生 endpoint；预签名 URL 使用 `assets.lynli.me` 作为签名 Host。

前端、后端源码统一托管于本仓库。bot 业务源码尚未入库，因此当前版本制品不包含 bot。

### GitHub Actions

Workflow 文件：`.github/workflows/qtdns-main-pipeline.yml`。

触发条件为 `main` 分支 push 和 `workflow_dispatch`。前端与后端两个主 Job 并行运行，均固定 Node.js 22.19.0：

1. **Cloudflare Pages Job**：从仓库根目录筛选并复制现有静态资源后直接部署至 Pages 项目 `qtdns-dns-lynli-me`，绑定 `dns.lynli.me`。此 Job 不访问 209 服务器，不执行前端编译。
2. **Server Job**：运行 `npm run check`、`npm test`、`npm run build`；随后仅将当前仓库 `server/` 目录中的业务源码打包，生成 release manifest、commit SHA 和 SHA256 摘要，并上传不可变 Artifact。测试文件、bot 源码和仓库其他目录不进入当前 server Artifact。
3. **209 通知 Job**：仅在 Server Job 的检查、测试、构建、打包和 Artifact 上传全部成功后运行。向现有 209 内部部署 API 模板传递 `commitSha`、`artifactUrl`、`artifactSha256`。两个 API Secret 缺失时自动跳过。该调用目前是模板，HTTP 方法、鉴权 Header、请求体字段及 Artifact 下载授权必须与服务器真实 API 契约一致后，才代表可用的生产部署通知链路。

### GitHub Actions Secrets

- `CLOUDFLARE_API_TOKEN`：Cloudflare Pages 项目发布及自定义域名绑定 API 授权。
- `CLOUDFLARE_ACCOUNT_ID`：Cloudflare 账户标识。
- `QTDNS_UPDATE_API_URL`：209 现有内部部署 API 地址。
- `QTDNS_UPDATE_API_KEY`：209 现有内部部署 API 调用凭据。

机器人 Token、DigitalOcean Spaces Access Key/Secret、数据库密钥及后端运行时密钥仅保存在 209 服务器本地环境，不进入 GitHub。Cloudflare Pages Job 使用的 Pages 发布凭据仅用于该静态站点工作流。

### 基础设施职责

Spaces、自定义资源域名及 CDN/DNS 相关基础设施配置由 209 服务器内部服务调用 DigitalOcean 与 Cloudflare 官方 API 完成。后端与 bot 的常驻运行环境位于 209；Cloudflare Pages 仅承载静态前端。

## 邮件服务接入

邮件模块使用 `server/email-provider.js` 的 `EmailProvider` 抽象。未配置时只保存待验证的转发草稿，不创建真实邮箱，也不显示虚假的收发成功。`.env` 中预留：

- `EMAIL_PROVIDER_MODE=http_mail_api`
- `EMAIL_API_BASE`、`EMAIL_API_KEY`
- `EMAIL_WEBMAIL_URL`、`EMAIL_WEBMAIL_SSO_SECRET`
- `EMAIL_FROM_DOMAIN`、`EMAIL_ADMIN_MAILBOX`
- `CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID`、`CLOUDFLARE_ZONE_MAP`
- `ENABLE_REAL_MAIL_PROVISION=false`、`ENABLE_REAL_DNS_WRITE=false`；可选 IMAP/SMTP 连通性字段为 `EMAIL_IMAP_HOST`、`EMAIL_IMAP_PORT`、`EMAIL_SMTP_HOST`、`EMAIL_SMTP_PORT`

通用邮件服务适配约定：`GET /health` 返回 `{ "status": "ok" }`；`POST /mailboxes` 创建邮箱；`DELETE /mailboxes/{id}` 删除；`POST /mailboxes/{id}/suspend`、`resume`、`reset-password` 管理账号；`POST /aliases`、`PATCH /aliases/{id}`、`DELETE /aliases/{id}` 管理转发规则；`POST /health/delivery-test` 返回真实投递探测结果。邮箱登录地址应配置为本平台同源反向代理路径，接收 120 秒有效的 HMAC SSO token。服务 API 的返回对象需包含邮箱 `id`、`address` 和 `status`。

真实邮箱创建要求 API 健康探测通过并显式开启 `ENABLE_REAL_MAIL_PROVISION=true`；真实 DNS 写入仍独立受 `ENABLE_REAL_DNS_WRITE` 控制。DNS 计划先查重，保留相同记录并跳过同名冲突，不覆盖已有非本平台记录。DNSHE 托管域名只提供公开解析检测和手动记录指引。外部邮箱绑定入口当前关闭；AES-256-GCM 加密工具已预留，不接收明文邮箱密码。

## 网页账户登录

网页登录需要在服务端配置至少 32 字节的随机 `QTDNS_AUTH_SECRET`。OAuth 应用回调地址需精确设置为 `GITHUB_CALLBACK_URL`（`https://dns.lynli.me/api/v1/auth/code-host/callback`），并仅将 OAuth 凭据保存在服务端环境变量中。生产环境保持 `QTDNS_AUTH_COOKIE_SECURE=true`；网页会话使用 HttpOnly、SameSite=Lax Cookie，并由服务端状态文件保存可撤销的会话记录。部署在可信反向代理后时，配置 `QTDNS_AUTH_TRUST_PROXY=true` 以正确执行客户端 IP 限流。邮箱验证码通过已配置的邮件 API 发送，需设置 `QTDNS_AUTH_EMAIL_FROM`；服务不可用时页面会明确提示，不会创建登录会话。首次验证邮箱会自动注册账户。网页账户与 SafeW 群成员身份相互独立，领取、签到、积分兑换等群成员权益仍要求通过机器人入口核验。

## 积分商城商品配置

积分商城商品目录保存在服务端 `/var/lib/qtdns/points-products.json`（文件权限 0600），首次启动自动生成默认商品。修改该 JSON 后重启 `qtdns-api.service` 即可更新商品，不需要修改页面。每项包含 `id`、`name`、`category`、`points`、`rewardType`、`rewardValue`、`termDays`、`stock`（-1 表示不限量）、`limitPerUser`（0 表示不限次）、`enabled`、`icon`、`description`、`sort`。当前可发放的权益类型为 `claim_qualification`、`mail_slot`、`mail_capacity`；容量扩展需要选择本人已开通的邮箱，并在邮箱服务可用时才允许兑换。
