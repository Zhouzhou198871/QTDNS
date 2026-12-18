# 晴天域礼

晴天域礼域名服务小程序，供 SafeW 机器人聊天窗口内打开使用。

## 当前页面
- 首页：域名格式/可用性查询入口、购买意向清单、本地订单草稿
- 域名：免费二级域名领取预览、购买跳转、域名资产与解析入口
- 订单：服务端订单列表占位和当前会话内的本地购买意向
- 解析：记录类型/目标值校验、草稿编辑/复制/移除、关键词与类型筛选、CSV 导出；草稿只保存在当前页面，不会写入服务端，刷新页面后清空
- 域名：赠送流程本地预览；不会通知接收方或转移所有权，需等待服务端接入
- 我的：SafeW 身份状态、复制账号 ID、待接入的账户服务与官方客服入口

购买清单和二级域名申请当前只提供本地交互预览。不会创建真实订单、扣款、领取域名或修改 DNS。

## API 服务骨架
- `server/index.js` 使用 Node.js 内置 HTTP 模块，不需要第三方依赖；运行：`node server/index.js`
- `GET /health` 报告服务状态；Spaceship、SafeW 身份、域名、订单和二级域名接口暂时返回 `503`，不会产生交易或域名变更
- `POST /api/v1/domains/availability`、`GET /api/v1/domains`、`GET|POST /api/v1/orders`、`GET /api/v1/subdomains/options`、`POST /api/v1/subdomains/claims` 为本站后端契约占位，不是 Spaceship 官方 API 路径；领取选项可由环境变量配置，购买、订单和领取仍返回 `503`
- `QTDNS_ALLOWED_ORIGINS` 可配置允许跨域访问的前端源，逗号分隔；默认不允许跨域来源
- `QTDNS_FREE_DOMAIN_SUFFIXES` 可配置已获授权管理的免费后缀，逗号分隔（例如 `free.example,domains.example`）；领取申请仍不会提交或创建域名
- 前端的公开 API 地址配置在 `config.js` 的 `window.QTDNS_API_BASE`；其中不得放 Spaceship API Key、SafeW 私钥或其他凭据
- 当前无法读取 Spaceship API Manager 的账号文档，因此没有猜测官方 API 路径或执行真实 API 请求。接入前需核对官方 API 文档、账号权限、计价/注册周期和错误语义；API Key 只能保存在服务端密钥管理器/环境变量中
- 真实下单或领取上线前，必须先完成 SafeW `initData` 服务端签名校验、用户/域名授权、幂等处理、订单状态回调与审计日志；前端状态不能作为交易依据

## 身份识别
页面加载 SafeW 小程序官方 SDK，通过聊天客户端提供的初始化数据读取用户上下文。客户端读取到的用户资料仅用于界面展示；正式登录必须由业务服务端验证原始签名数据后建立账户会话。

## 需要接通的业务服务
- SafeW 身份签名验证与账号绑定
- 账户余额、域名列表、订单数据
- 域名注册商查询与购买
- 域名解析记录读取、添加、修改和删除
- 域名所有权转让及接收方身份验证
- 充值与支付

## 发布
推送到 main 分支后，由 GitHub Actions 检查前端和 API 骨架，并仅打包静态站点文件发布到 GitHub Pages；服务端代码不会随 Pages 部署。
