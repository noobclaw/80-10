# 80亿分之一 V1.1.1 激励视频验收

2026-12-12，分支 `claude/core-rules`，基线 `1053f3e`，Cocos Creator 3.8.8，目标为 TapTap H5（web-mobile）。

## 变更与边界

- `assets/scripts/Ads.js` 优先选择具备激励视频能力的 TapTap 宿主。无广告位时传入空对象，有广告位时保留 `adUnitId`。微信仍需广告位。普通浏览器默认不展示广告入口。
- 保持具名导出、默认导出和测试模式。单例不并发播放，仅 `isEnded === true` 算完播。首次展示被拒绝后加载并重试一次，180 秒超时或报错时返回失败。已结束请求的异步加载不会触发下一次展示。
- iOS 错误码按 `errCode ?? errno` 转为数字，仅记录有效数字，不记录宿主返回的完整对象。错误码缺失或不可转换时仍结束等待。
- `package.json` 由 1.1.0 升至 1.1.1。新增离线测试 `qa/check-ads.cjs`、本报告及 `qa/evidence/v1.1.1/`。交付清单与 ZIP 由原打包脚本生成。
- 2026-12-12 核对 [TapTap 激励视频 API](https://developer.taptap.cn/minigameapidoc/dev/api/ad/tap.createRewardedVideoAd/) 和 [H5 引擎适配](https://developer.taptap.cn/minigameapidoc/dev/engine/h5-adaptation/)。本次按 H5 宿主规则验收。官方对 Cocos 专用接入另有广告位要求。
- 仅本地操作，未提交、推送、发布或操作 TapTap 后台。真实宿主、广告开通状态与实际填充未验证。

## 检查记录

证据均在 [evidence/v1.1.1/](evidence/v1.1.1/)。使用 Node.js v24.22.3。UI 预览沿用本机已有的 Creator TypeScript 与 sharp 兼容包装。预览开启测试模式，广告行为另由离线测试和成包检查验证。

| 执行顺序与命令 | 结果 | 证据 |
| --- | --- | --- |
| 1. `node qa/check-ads.cjs` | 8/8 通过，0 跳过 | [ads.log](evidence/v1.1.1/ads.log) |
| 2. `node tools/check-engine.cjs` | `fails: []`，300/300 人生码回放一致 | [engine.log](evidence/v1.1.1/engine.log) |
| 3. `node tools/check-server.cjs` | 本机临时服务，`fails: []` | [server.log](evidence/v1.1.1/server.log) |
| 4. `node tools/check-hant.cjs` | `ready: true`，`fails: []` | [hant.log](evidence/v1.1.1/hant.log) |
| 5. `node tools/ui-preview/render.cjs qa/evidence/v1.1.1/ui` | 26 张 PNG，0 告警 | [ui-preview.log](evidence/v1.1.1/ui-preview.log) |
| 6. `python3 tools/editor.py typecheck` | exit 0 | [typecheck.log](evidence/v1.1.1/typecheck.log) |
| 7. `python3 tools/editor.py web` | Creator exit 36，构建保护脚本通过，命令 exit 0 | [creator-build.log](evidence/v1.1.1/creator-build.log) |
| 8. `python3 tools/package-taptap.py` 与最终 ZIP 复检 | 29 个文件，CRC 通过，7 词扫描含 Unicode 转义，`hits: []` | [package-content-scan.json](evidence/v1.1.1/package-content-scan.json) |
| 9. 最终 ZIP 离线 Chrome 触摸检查 | 普通浏览器与模拟 TapTap 均通过，页面错误 0 | [chrome-ads.json](evidence/v1.1.1/chrome-ads.json) |

为避免 `build_guard.py` 回写原工程的资源元数据和旧构建，构建与打包在临时工程副本中完成。已逐文件比对副本的 assets、tools、package.json 和 delivery/Data.js。Creator 日志有一条 build-script 子进程 SIGTERM 诊断。主进程返回成功码，Launch 场景非空，成包可启动。预览使用指定输出目录，保留旧版证据。

Chrome 159 在本机 HTTP 服务加载解压后的 ZIP，模拟 390×844 触摸屏并拦截外部请求。选择「不联网，直接玩」→「出生」→「中国 · 14亿人之一」。普通浏览器无视频入口。注入模拟 TapTap 时入口可见，点击前无创建调用。第一次点击时创建参数严格为 `{}`，模拟未完播，弹出「没有看完」且出生 ID 不变。第二次点击复用实例，模拟完播后出生 ID 改变。

## 交付物与红线核验

- 完整路径 `/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/delivery/1-80-V1.1.1-taptap-h5.zip`
- 大小 1,428,172 字节，SHA-256 为 `b441f1baf333b5b731d6a7e0cb58ac666fee385c1fb2227b1d5d497cb1a494d1`。
- `debug=false`、`sourceMaps=false`，无 .map 文件。仅包含 `game/`，入口 `game/index.html`，全部路径为 ASCII。ZIP 遵循原有 Git 忽略配置。清单 `delivery/build-manifest.json` 中的 releaseURL 是脚本生成的预期地址，未发布。
- 改动前后本地 `dataTag()` 均为 `0.3.6.jm84t9`。两份 Data.js 逐字节一致，SHA-256 为 `91722bd054e4f4a84940ee7c8028d9b2d63517334be0b1804d063b243595035e`。
- 对照开工前 SHA-256，Engine.js、两份 Data.js、LifeApp.ts、Scene.js、Hant.js、server/ 中的文件以及历史 ZIP 均未变化。保留已有未跟踪内容。
