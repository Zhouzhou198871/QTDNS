# 晴天域礼统一 API 网关

统一入口：`https://dns.lynli.me/api/gateway/v1`

所有金额和计费字段统一使用 USD。网关按当前账户实际开通的产品授予权限；未购买或已过期的产品不会获得对应 scope。API 密钥只在创建成功时显示一次，服务端仅保存 SHA-256 摘要。

## 身份认证

在请求头中携带：

```http
Authorization: Bearer qtdns_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
Accept: application/json
```

请将密钥保存在服务端环境变量或密钥管理器中，不要写入浏览器代码、公开仓库或日志。

## 权限与资源

| Scope | 开通条件 | 接口 |
|---|---|---|
| `domains:read` | 账户名下有有效域名 | `GET /domains` |
| `servers:read` | 账户有有效服务器实例 | `GET /servers` |
| `storage:read` | 账户有有效对象存储空间 | `GET /storage` |

网关当前开放只读资源接口。写入 DNS、服务器电源/重装、对象上传/删除等高风险操作不通过 API Key 开放；请使用账户会话和站内安全校验。

## 接口

### `GET /me`

返回密钥对应的账户编号和 scope。

### `GET /domains`

返回当前账户域名列表、状态和到期时间。

### `GET /servers`

返回当前账户服务器实例摘要。

### `GET /storage`

返回当前账户对象存储空间摘要。

## 示例

```bash
curl https://dns.lynli.me/api/gateway/v1/me \
  -H "Authorization: Bearer $QTDNS_API_KEY"
```

```bash
curl https://dns.lynli.me/api/gateway/v1/domains \
  -H "Authorization: Bearer $QTDNS_API_KEY"
```

## 错误码

- `API_KEY_INVALID`：密钥无效或已撤销。
- `API_SCOPE_NOT_GRANTED`：当前密钥没有对应产品权限。
- `401`：缺少有效认证。
- `403`：账户没有购买或开通对应产品。
- `429`：请求频率限制（如网关响应此状态）。

## 货币

网关的产品、订单、服务器和存储金额统一以 USD 计价。支付宝充值展示 CNY；USDT 与 PayPal 充值展示 USD。支付通道只有在服务端验证配置完成后才会创建真实订单。
