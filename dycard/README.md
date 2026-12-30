# 80亿分之一重开人生

G05 抖音兴趣卡 / 个人页作品。提交版本 **V21（V1.0.0）**，纯离线静态包，`server_deploy_mode: "none"`。此目录只保留脱敏源码，不含本地绑定与审核回执。

| 标识 | 值 |
| --- | --- |
| Project ID | `card_7724893903681375011_ext` |
| AppID | `tt32c94474ac8a84de01` |
| CardAppID | `tt723d0480ec7ec42e22` |
| 作品 ItemID | `7724914260643466515` |

## 恢复开发

1. 安装 Node 22 和全局 `@open-dy/interest-card-cli`，先执行 `interest-card-cli upgrade --check --json`，按官方指引完成授权。
2. 用 `interest-card-cli pull card_7724893903681375011_ext <dir>` 拉到新目录。Agent 在命令末尾按实际身份追加 `--caller-agent=<agent> --caller-model=<model>`。
3. 对比拉取结果和此处源码，逐项同步业务差异，保留平台绑定、脚本和最新线上改动。切勿在本地运行 `pnpm install/dev/verify`。依赖与校验走 CLI 沙箱，在审时不要覆盖或撤回版本。
