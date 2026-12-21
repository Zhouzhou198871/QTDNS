# 对象存储与主机监控最终验收记录

## 范围与安全边界

- 本分支仅复用现有 `server/storage-service.js`、`server/storage-advanced.js`、`server/spaces-storage.js`、`server/monitoring.js` 与原有 API 路由。
- 底层仍为现有 S3 兼容 provider；物理桶由服务端配置，用户只能操作本人 `users/{userId}/s/{storageId}/` 命名空间，不提供桶创建或删除 API。
- 私有对象默认保持私有；临时签名 URL 最长 10 分钟。公共读取必须由用户显式设置对象或空间前缀 ACL。
- 主机指标只采集运行 QTDNS 的本机；外部独立 VPS 需要单独代理/agent，本分支不实现代理。
- 不引入 FFmpeg、不转 HLS。音视频依靠 S3/HTTP Range 原生字节范围播放。
- CORS 配置默认不自动改写桶设置；只有显式启用 `S3_CONFIGURE_CORS_ON_START=true` 才在服务启动时调用 provider 的 PutBucketCors。
- 管理员可通过 `POST /api/v1/admin/storage/cors` 显式应用服务端 `S3_CORS_ALLOWED_ORIGINS`；该接口不接受普通用户自定义桶级来源，且不向未授权用户开放。

## 单元测试覆盖

| 能力 | 覆盖 |
|---|---|
| 用户空间前缀隔离、上传配额预留、上传/读取/删除 | `server/storage-service.test.js` |
| Range 读取仅返回请求字节、跨用户访问拒绝 | `server/storage-service.test.js` |
| 私有签名预览、公共读 URL、复制、重命名、审计 | `server/storage-advanced.test.js` |
| 持久化缩略图生成与缓存复用、空间前缀 ACL、生命周期配置 | `server/storage-advanced.test.js` |
| S3 Range 请求、S3 CORS 配置 | `server/spaces-storage.test.js` |
| 分片上传开始、分片校验、完成与配额提交 | `server/storage-advanced.test.js` |
| 本机 CPU/内存/磁盘采样与历史持久化 | `server/host-metrics.test.js` |
| 多条件 all/any、告警邮件回调、静音、CRUD、用户隔离 | `server/monitoring-controls.test.js` |
| 原有 HTTP/DNS/SSL/域名/存储/服务器巡检、告警确认与重试 | `server/monitoring.test.js`、`server/index.test.js` |

## 必须人工真实环境验证

以下项目不能由 mock provider 或单元测试替代：

1. 使用真实 S3 桶上传至少一个超过 5 MiB 的文件，验证分片上传、断点/失败中止、完成后文件可读取。
2. 上传 PNG/JPEG/WebP 图片，确认服务端生成持久化 WebP 缩略图，刷新页面后仍优先加载缩略图；处理器运行环境需安装项目声明的 `sharp` 依赖。
3. 在 iOS Safari 使用真实 HTTPS 公共读音视频验证 AirPlay；在支持的 Chrome/Chromecast 环境验证接收器发现与投送。
4. 确认私有签名视频没有投屏入口，复制的临时签名直链能在有效期内手动粘贴播放，过期后重新签名。
5. 验证音视频播放器的 Range 请求返回 HTTP 206、`Content-Range`、`Accept-Ranges` 和正确的 `Content-Length`。
6. 验证私有/公共读 ACL、前缀批量权限、生命周期规则在实际 S3 服务商端生效。
7. 使用真实 `S3_CORS_ALLOWED_ORIGINS` 对桶执行 CORS 配置，检查 GET/HEAD/PUT/POST/DELETE 与 Range 响应头在浏览器跨域请求中可见。
8. 创建 CPU/内存/磁盘告警规则，触发真实阈值，确认 Resend 事务邮件进入真实收件箱；再验证失败记录、静音和解除静音。
9. 对真实部署主机核对 CPU、内存和磁盘数据。此处数据不代表外部 VPS 指标。

## 配置项

- 存储：`ENABLE_OBJECT_STORAGE`、`ENABLE_STORAGE_UPLOADS`、`S3_ENDPOINT`、`S3_REGION`、`S3_BUCKET`、`S3_ACCESS_KEY_ID`、`S3_SECRET_ACCESS_KEY`、`S3_PUBLIC_BASE_URL`、`S3_FORCE_PATH_STYLE`、`S3_CORS_ALLOWED_ORIGINS`、`S3_CONFIGURE_CORS_ON_START`。旧 `DO_SPACES_*` 配置仍兼容。
- 缩略图：`QTDNS_STORAGE_THUMBNAIL_WIDTH`、`QTDNS_STORAGE_THUMBNAIL_QUALITY`；Node 运行环境需安装 `sharp`。
- 监控：`QTDNS_METRICS_STATE_FILE`、`QTDNS_METRICS_DISK_PATH`、`QTDNS_MONITOR_CONTROLS_FILE`。
- 监控告警邮件复用现有 `transactional-mail` 服务与 `QTDNS_AUTH_EMAIL_FROM`；不新增 SMTP 回退。

## 仓库残留扫描

```bash
git grep -nI -Ei 'TODO|FIXME|STORAGE_.*NOT_IMPLEMENTED|MONITOR_.*NOT_IMPLEMENTED' -- server app.js index.html '*.css' || true
git grep -nI -E 'createBucket|deleteBucket|CreateBucket|DeleteBucket|ffmpeg|hls\.m3u8' -- server app.js index.html '*.js' || true
git grep -nI -E 'users/.*s/|assertUserPrefix|readObjectRange|thumbnailTicket|setPrefixAccess|putLifecycleConfiguration|configureCors' -- server
git grep -nI -E 'createHostMetrics|createMonitoringControls|monitoring/metrics|monitoring/rules|monitoring/silence|transactionalMail.sendTemplate' -- server app.js monitoring-console.js
```

## 本地验收命令

```bash
npm run check
npm run test:core
```

本分支开发阶段不连接 209、不运行部署工作流、不更改 `main`、不更改 PR #73。
