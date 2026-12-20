> **已废弃（2026-12-21）：**本文件是旧版自托管 GitHub Actions Runner 方案的历史手册，已不再适用于当前生产部署。不要按本文安装 Runner、注册标签、配置 sudoers 或 visudo。当前方案改为 GitHub Build + Package + HMAC Webhook，由 209 本机拉取制品并部署。请以 [webhook-deploy-setup.md](webhook-deploy-setup.md) 为唯一现行人工安装手册。本文保留仅供历史追溯，不代表当前方案要求。

# QTDNS 209 自托管 Runner 与受控部署人工操作手册

> **状态声明（重要）**：本文是待人工执行的部署准备手册，不是执行记录。写入本文和更新 GitHub Actions workflow 不会在 209 主机上创建账号、安装 Runner、安装部署 helper 或修改 sudoers。除非逐项完成并验收，否则不得声称 Runner 已就绪或生产部署已完成。

## 1. 范围与安全边界

- 仓库：`Zhouzhou198871/QTDNS`，分支：`main`。
- 目标：209 / VM-O56WKS39，站点：`https://dns.lynli.me/`。
- Runner 标签必须包含：`self-hosted`、`linux`、`qtdns-server`。
- 本流程仅部署 GitHub Actions 制品到 `/opt/qtdns`，并受控重启 `qtdns-api.service`。
- **禁止读取、复制、覆盖或修改** `/opt/qtdns/.env`、`/etc/qtdns` 及其任何子项。
- 不连接或操作 `118.107.5.224`；不触碰数据库、S3、用户数据或其他服务。
- 不授予 `NOPASSWD: ALL`，不授予 `sudo bash`、`sudo sh`、任意 shell、编辑器、解释器或通配符命令权限。
- PR12 分支 `094ca5b0` 保持不变；旧 workflow 文件全部保留。
- VPS Provider、存储 Billing Provider、SafeW 完整 Bot 入口仍是功能缺口，不因部署流水线配置而视为已实现。

## 2. GitHub Runner 注册步骤（209 人工执行）

1. 在 GitHub 仓库 `Zhouzhou198871/QTDNS` 打开 **Settings → Actions → Runners → New self-hosted runner**。
2. 选择 Linux 与目标架构（按 209 实际架构选择 x64 或 ARM64），按 GitHub 页面显示的当前命令下载 Runner。不要使用来源不明的旧压缩包。
3. 在 209 上以专用账户 `qtdns-deploy` 建立独立目录，例如 `/opt/actions-runner/qtdns`，并将该目录属主设为该账户；不要放在 `/opt/qtdns` 应用目录内。
4. 以 `qtdns-deploy` 身份解压 Runner，并运行 GitHub 页面提供的配置命令。注册令牌是短期凭据：只在服务器终端交互使用，不粘贴到聊天、仓库、脚本、命令历史或日志。
5. 配置时指定唯一名称（例如 `qtdns-209-production`），并显式指定标签 `qtdns-server`。GitHub Runner 会自动带有 `self-hosted` 和 `linux`，最终应同时具备三个标签。
6. 安装并启动 Runner 服务。使用 Runner 自带的 `svc.sh` 以 `qtdns-deploy` 作为服务运行用户（例如由管理员执行服务安装命令时指定该账户）；不要以 root 运行 Actions job。
7. 在 GitHub **Settings → Actions → Runners** 确认 Runner 显示 **Online**，标签准确包含三个必需标签。检查服务器上的 Runner 服务状态及日志，但不得输出注册令牌。
8. Runner 必须限制在本仓库使用；不要把该主机 Runner 复用给不受信任的仓库或 PR 工作流。生产 Runner 不应执行来自 fork 的不可信代码。

建议的账户与目录约定：

- 系统账户：`qtdns-deploy`，仅用于 Runner 作业，不授予交互式 sudo。
- Runner 安装目录：`/opt/actions-runner/qtdns`，由 `qtdns-deploy` 持有。
- 制品暂存目录：`/var/lib/qtdns-deploy/incoming`，由 `qtdns-deploy` 可写。
- 特权 helper：`/usr/local/sbin/qtdns-deploy`，必须由 root 持有且 Runner 账户不可写。

## 3. 部署专用账号与暂存目录

由 209 管理员人工确认账户不存在后再创建；不要覆盖现有账户或目录：

```sh
sudo useradd --create-home --home-dir /home/qtdns-deploy --shell /bin/bash qtdns-deploy
sudo install -d -o root -g root -m 0755 /opt/actions-runner
sudo install -d -o qtdns-deploy -g qtdns-deploy -m 0750 /opt/actions-runner/qtdns
sudo install -d -o qtdns-deploy -g qtdns-deploy -m 0750 /var/lib/qtdns-deploy
sudo install -d -o qtdns-deploy -g qtdns-deploy -m 0750 /var/lib/qtdns-deploy/incoming
```

如果账户或目录已经存在，先由管理员核对属主、权限及用途，再决定是否调整；不要盲目重建。Runner 作业只应能写入自己的工作区和 incoming 暂存目录，不能写入应用根目录、helper 或 sudoers。

## 4. 单用途部署 helper 与最小 sudo 规则

当前 workflow 只调用：

```sh
sudo -n /usr/local/sbin/qtdns-deploy
```

**209 必须先人工安装并审核该 helper**。它必须是 root:root、不可由 Runner 用户修改，权限建议 `0750`。helper 不接收任意命令参数，只读取固定路径：

- `/var/lib/qtdns-deploy/incoming/qtdns-source.tar.gz`
- `/var/lib/qtdns-deploy/incoming/manifest.json`

Helper 至少必须实现以下安全检查和动作：

1. 使用固定绝对路径；拒绝符号链接、非普通文件、路径穿越、绝对路径、重复/异常归档成员和归档内链接。
2. 校验 manifest 仓库名、main 分支、40 位 commit SHA、归档 SHA-256、文件数量；归档 SHA 必须与 manifest 一致。
3. 仅允许发布文件进入 `/opt/qtdns`；明确拒绝 `.env`、`.env.*`、`.git`、`.github`、数据库、用户数据、`/etc/qtdns`、S3 配置及任何非允许路径。
4. 不读取或写入 `/opt/qtdns/.env`、`/etc/qtdns`；不执行迁移、不触碰数据库/S3。
5. 在应用目录内创建权限受限的本次发布暂存与回滚目录；先备份将被覆盖的普通文件，再逐文件安装。任何失败均恢复已覆盖文件。
6. 确保不会跟随应用目录中的符号链接写入目录外路径；拒绝覆盖目录、设备文件或其他非普通文件。
7. 从 manifest 读取 SHA，校验为 40 位小写十六进制；在重启前将该 SHA 注入 systemd manager 环境，再受控重启服务。
8. 仅对 `qtdns-api.service` 执行状态检查、重启与运行状态确认；不得重启其他服务。
9. 检查本机健康接口及公网 `/health`，并请求公网 `/version`，确认响应的 `commitSha` 与制品 SHA 完全一致。
10. 如果文件部署、重启或 SHA 验收失败，恢复备份；恢复先前的 systemd manager 环境值（若原本未设置则 unset），再次受控重启旧版本，并报告失败。不得留下“成功”标记。

### sudoers 规则

通过 `visudo` 创建独立文件，例如 `/etc/sudoers.d/qtdns-deploy`，内容仅允许固定 helper、无参数执行：

```sudoers
qtdns-deploy ALL=(root) NOPASSWD: /usr/local/sbin/qtdns-deploy
```

随后设置文件属主 root、权限 0440，并使用 `visudo -cf /etc/sudoers.d/qtdns-deploy` 校验语法。管理员还必须确认没有其他 sudoers 规则给 `qtdns-deploy` 更宽权限；仅增加这条规则不代表整体权限已最小化。禁止添加 `NOPASSWD: ALL`、`/bin/bash`、`/bin/sh`、`systemctl *`、通配符参数或可被 Runner 用户修改的脚本路径。

> workflow 仅能在上述 helper 已安装、权限已验证后运行。helper 尚未准备好时，Deploy 必须失败关闭，不得退回裸 sudo shell。

## 5. QTDNS_COMMIT_SHA 注入与受控服务重启

`GET /version` 从 Node 进程的 `process.env.QTDNS_COMMIT_SHA` 返回运行 SHA。它不是静态文件标记。Helper 应在已完成文件部署、准备启动目标版本时执行以下等价步骤：

```sh
# SHA 必须先由已校验的 manifest 取得，并再次校验为 40 位十六进制。
systemctl set-environment "QTDNS_COMMIT_SHA=$RELEASE_SHA"
systemctl restart qtdns-api.service
systemctl is-active --quiet qtdns-api.service
```

注意事项：

- `systemctl set-environment` 设置的是 systemd manager 运行时环境；Node 服务启动时才会继承该值。服务单元或 drop-in 若对同名变量另有显式设置，可能覆盖 manager 环境，管理员必须先核对配置优先级，但不得打印或泄露其他环境变量/密钥。
- 不要通过编辑 `.env` 或 `/etc/qtdns` 注入 SHA。
- 不要把 SHA 写成静态页面文件后就当作进程版本验证。
- 重启后请求 `https://dns.lynli.me/version`，要求 HTTP 200 且 JSON 的 `commitSha` 与本次 manifest SHA 一致；否则部署失败并回滚。
- 记录旧的 manager 环境值，以便失败回滚时恢复；若原先未设置，回滚时执行 `systemctl unset-environment QTDNS_COMMIT_SHA`。

## 6. 人工验收清单（全部完成后才可触发部署）

- [ ] 209 主机身份确认是 VM-O56WKS39 / 指定的 209，不是其他服务器。
- [ ] 未连接、访问或修改 `118.107.5.224`。
- [ ] 未读取/修改 `/opt/qtdns/.env` 与 `/etc/qtdns`。
- [ ] 未触碰数据库、S3 或用户数据。
- [ ] `qtdns-deploy` 账户、Runner 目录和 incoming 目录属主/权限正确。
- [ ] Runner 作为 `qtdns-deploy` 运行，GitHub 显示 Online。
- [ ] Runner 标签同时包含 `self-hosted`、`linux`、`qtdns-server`。
- [ ] `/usr/local/sbin/qtdns-deploy` 是 root 持有、Runner 不可写的单用途 helper，已通过安全审查。
- [ ] sudoers 仅允许无参数调用该 helper；没有 `NOPASSWD: ALL` 或其他宽权限。
- [ ] Helper 的校验、备份、回滚、环境变量注入、服务重启及 SHA 验证已在安全环境验证。
- [ ] 人工只读检查确认当前服务健康；没有在未审核前触发生产部署。

上述清单通过后，才由授权人员在 GitHub Actions 页面手动触发 **QTDNS Main Build Package Deploy** 的 `workflow_dispatch`。不要等待或复用旧排队任务。观察 Build → Package → Deploy 三个 job 的真实结果，并单独核验公网 `/version`。任何一项未通过，都不得宣布上线闭环完成。

## 7. 当前 GitHub 与服务器状态记录

本手册编写时的已知基线（以实际 GitHub 查询结果为准）：

- main 基线 SHA：`c03503c78fd3353e6e3501ae8a6a1010e5a96c76`。
- `/version` 路由已提交 main，语法修复已提交；尚未证明部署到 209。
- 历史 Actions run `50672751943` 曾处于 queued；此任务不依赖该旧任务，后续准备完毕后重新手动触发。
- Desktop Commander 的旧一次性授权已过期；此前服务器命令未运行。
- Runner 注册、标签、专用账号、sudoers、部署 helper、服务环境变量配置均未在服务器完成或验证。
- 完整 Build → Package → Deploy → 公网进程 SHA 验收闭环尚未达成。
