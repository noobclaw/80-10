# 《80亿分之一》iOS 全球版阶段 B 验收记录

2026-12-12 · Cocos Creator 3.8.8 · 本地分支 `feat/ios-global-i18n`

阶段 A 已单独提交为 `0fcef0a`。阶段 B 留在工作区，未暂存、提交、推送或发布。`claude/core-rules` 仍为 `9c7f2ac`。原有 `art/`、`qa/evidence/build/release-probe.png` 和 `settings/v2/packages/cocos-service.json` 保持未跟踪。

## 验收范围

- 首页可进入「人生馆 Pro」或切换主题。现在免费，1970、1990、2050 及午夜蓝在普通 Web 和 iOS 需要 Pro。TapTap 和微信均隐藏商店、开放年代和主题，沿用原广告规则。
- `life_pro` 一次买断，免广告且不限制悔一步次数。咖啡和餐食只打赏。Web 明示模拟、不扣款，可通过模拟购买记录恢复。权益、主题、屏蔽列表分别使用 `one-life.pro`、`one-life.theme`、`one-life.blocked`。午夜蓝同步到场景、随想和结局长图。
- 仅在他人的结局底部显示「举报并屏蔽」。确认后返回首页，首页卡片、列表、随机遇见和分享直达均排除该 ID。举报只记录在本机，没有向审核人员发送内容。
- 对比工作前 SHA-256，`assets/scripts/Engine.js`、`assets/scripts/Data.js`、`delivery/Data.js` 均未变化。`server/` 无改动。`dataTag()` 为 `0.3.6.jm84t9`。

## 本地验证

| 命令 | 结果 |
| --- | --- |
| `node qa/check-phase-b.cjs` | 8/8 通过。覆盖购买、恢复、打赏隔离、存储、原生验证失败、广告完播、TapTap、年代与主题、屏蔽和实际连续悔一步 4 次。主按钮前景 #17243C，背景 #F1C57B，对比度 9.61∶1。 |
| `node qa/check-i18n.cjs` | 7 语、1,164 键、2,108 个抉择、1,477 次跨语言重演，0 失败。界面词条总数断言由 249 更新至 282。 |
| `node qa/check-ads.cjs` | 原有 8/8 通过，包括 TapTap 无广告位、微信回退、重试和超时。 |
| `node tools/check-engine.cjs` | 无失败，分享重演 300/300 一致，含手动样本 150。 |
| `node tools/check-server.cjs`、`node tools/check-hant.cjs` | 两项均无失败，繁体表 ready 为 true。 |
| `node tools/ui-preview/render.cjs checks/phase-b-ui` | 26 张模拟预览，0 告警。使用本机 Creator tsc 和 sharp 兼容脚本，输出隔离于原验收图。 |
| `python3 tools/editor.py typecheck`、`python3 tools/editor.py web` | 均退出 0。正式 web-mobile 非空场景校验通过，生成 Store.js.meta。 |
| `node qa/capture-phase-b.cjs` | Headless Chrome 159.0.8154.58。七语手机流程、桌面模拟 TapTap 和原生商店恢复、德法窄屏检查通过，页面及控制台错误 0。 |

复查时使用 Node 24、Creator 3.8.8、Playwright 和 Chrome。先运行 `python3 tools/editor.py web`，再用 `python3 -m http.server 58269 --bind 127.0.0.1 --directory build/web-mobile` 提供本机构建，另开终端运行截图脚本。仅复查宿主及窄屏可追加参数 `hosts`。

七语均点击年代锁、空恢复、打赏、买断、主题切换，刷新后检查主题和举报屏蔽。简体样本用种子 8955065 从出生玩到 76 岁并下载 PNG。画廊请求由 Playwright 在本机拦截并返回种子 400 的人生。修复 Creator 将 Set 展开转成错误数组、首页地图刷新误取消分享读取两个问题。验证正常链接可打开，屏蔽后刷新原链接不会再打开该人生。抽查外语标签与德法窄屏，未见漏译或溢出。未进行母语审校或全设备验证。

## 阶段 C 桥接约定

`globalThis.__nativeStore.request` 与 `globalThis.__nativeAds.request` 接收 JSON 字符串，异步返回 JSON 字符串或对象。商店请求超时 120 秒，广告 180 秒。

| 请求 | 返回要求 |
| --- | --- |
| `{"action":"products","productIds":["life_pro","tip_coffee","tip_meal"]}` | `products` 数组，每项提供 `id` 和平台本地化 `displayPrice`。 |
| `{"action":"purchase","productId":"life_pro"}` 或 `{"action":"restore","productId":"life_pro"}` | Swift 校验有效权益后返回 `{"status":"success","verified":true,"productId":"life_pro"}`。打赏购买使用相应商品 ID。取消、待批准、无可恢复购买分别使用 cancelled、pending、empty。 |
| `{"action":"showRewarded"}` | 仅 `{"rewarded":true}` 发奖。 |

未接入 Swift StoreKit 2、AdMob SDK 或线上审核服务。真实交易、退款和撤销同步、广告回调、iOS 与 TapTap/微信真机，以及 App Store 审核均未验证。

## 正式构建证据

相对本报告的目录为 [evidence/v1.2.0-phase-b/creator/](evidence/v1.2.0-phase-b/creator/)。德法窄屏的欧元价格来自测试桥，仅用于检查排版。

- 购买与恢复　[eras-locked.png](evidence/v1.2.0-phase-b/creator/eras-locked.png) · [zh-Hans-pro.png](evidence/v1.2.0-phase-b/creator/zh-Hans-pro.png) · [en-pro.png](evidence/v1.2.0-phase-b/creator/en-pro.png) · [en-tips.png](evidence/v1.2.0-phase-b/creator/en-tips.png)
- 午夜蓝　[midnight-home.png](evidence/v1.2.0-phase-b/creator/midnight-home.png) · [midnight-life.png](evidence/v1.2.0-phase-b/creator/midnight-life.png) · [midnight-result.png](evidence/v1.2.0-phase-b/creator/midnight-result.png) · [midnight-export.png](evidence/v1.2.0-phase-b/creator/midnight-export.png)
- 举报与屏蔽　[guest-report.png](evidence/v1.2.0-phase-b/creator/guest-report.png) · [guest-confirm.png](evidence/v1.2.0-phase-b/creator/guest-confirm.png)
- 窄屏模拟价格　[de-mock-pro.png](evidence/v1.2.0-phase-b/creator/de-mock-pro.png) · [de-mock-tips.png](evidence/v1.2.0-phase-b/creator/de-mock-tips.png) · [fr-mock-pro.png](evidence/v1.2.0-phase-b/creator/fr-mock-pro.png) · [fr-mock-tips.png](evidence/v1.2.0-phase-b/creator/fr-mock-tips.png)
