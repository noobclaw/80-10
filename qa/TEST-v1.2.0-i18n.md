# 《80亿分之一》iOS 全球版阶段 A 验收记录

2026-12-12 · 本地分支 `feat/ios-global-i18n` 从 `claude/core-rules` 的 `9c7f2ac` 切出。两个分支仍指向该提交，未暂存、提交、推送或发布。报告版本沿用任务编号，未改产品版本号。

## 改动

- 新增 `assets/scripts/I18n.js`，以及同目录的 `Interface.js`、`Events.js`、`Memories.js`、`Regions.js`、`ProperNames.js` 和六份对应的 `.js.meta`。简体原句作为键，繁体沿用 Hant，外语词条依次为英、日、韩、德、法。国家名映射取自 Node ICU 的 CLDR 数据，省级名称另列。外语中的人名和城市名采用拉丁字母转写，部分生活片段采用短句。英、德、法标题沿用 README 的英文名 1/80。
- 修改 `assets/scripts/LifeApp.ts`、`assets/scripts/Moments.js`。语言弹窗高亮当前项并即时重绘，优先读取 `one-life.lang`，兼容旧值。无有效偏好时 TapTap 默认简体，其余按浏览器语言匹配并回退英语。仅简体保留内地援助信息，其余六语显示 findahelpline.com 和当地紧急求助提示。画面按译文测宽、换行和缩放，导出前先翻译再排版，玩家随想保留原文。
- 修改 `tools/ui-preview/render.cjs`，将按中文字样找按钮的模拟环境固定为简体。新增 `qa/check-i18n.cjs` 和 `qa/capture-i18n.cjs`、本报告及下列 49 份 PNG。
- `dataTag()` 仍为 `0.3.6.jm84t9`。对比基线及改动前校验值，`assets/scripts/Engine.js`、`assets/scripts/Data.js`、`delivery/Data.js` 未变化，`server/` 无改动。原有未跟踪的 `art/`、`qa/evidence/build/release-probe.png`、`settings/v2/packages/cocos-service.json` 保留。

## 验证

| 本地命令 | 结果 |
| --- | --- |
| `node qa/check-i18n.cjs` | 7 语、1,131 个键（含 419 个生活片段）、177 个国家和地区、34 个省级地区、2,108 个抉择样本，零失败。检查词条、占位符、简体专有字抽样、外语汉字、选语优先级和援助分流。 |
| 同一人生码跨语重演 | 211 个基准人生码 × 7 语，1,477 次一致。逐一比较年龄、出生地、终点地区、死因、抉择和操作、经历、相册、逐年记录、随机状态，重新编码与原码一致。 |
| `node tools/check-engine.cjs` | `fails: []`，分享重演 300/300 一致，其中 150 个手动样本。 |
| `node tools/check-server.cjs` | 本地检查 `fails: []`。 |
| `python3 tools/make-hant.py` | 3,176 段文本、604 个单字、89 个词。生成后 `Hant.js` 与基线逐字节相同，手工 fixes 保留。 |
| `node tools/check-hant.cjs` | `ready: true`，`fails: []`。 |
| `node tools/ui-preview/render.cjs` | 简体模拟界面 26 张，0 告警，原有预览文件已恢复。使用本机兼容脚本调用 Creator 自带 tsc 和 sharp 渲染 SVG。 |
| `python3 tools/editor.py typecheck` | 退出码 0。 |
| `python3 tools/editor.py web` | Creator 3.8.8 正式 web-mobile 构建成功，非空场景检查通过，输出到 `build/web-mobile/`。 |
| `node qa/capture-i18n.cjs` | Headless Chrome 159.0.8154.58，7 个手机流程和 3 个桌面流程均通过，页面及控制台错误为 0。 |

本地复查时先运行 `python3 -m http.server --bind 127.0.0.1 58268 --directory build/web-mobile`，另开终端运行截图脚本，需 Playwright 和 Chrome。脚本在独立浏览器上下文中关闭联网，使用种子 `8955065` 的出生记录，点击切换语言并刷新验证持久化。手机端经过落点、出生卡和抉择，查看家人、身份、援助信息，英语另写入一条随想。七语均走到 76 岁并下载长图。桌面端走至 21 岁。检查各采样页的 Cocos Label，英德法韩未发现汉字，日语未命中所查简体专有字。选语列表保留各语言自称。

英德法两种尺寸抽查未见文字重叠或截断。TapTap 默认语言通过模拟宿主验证。未进行原生 iOS、TapTap 真机、线上服务或母语审校，抽样无法覆盖全部随机组合。

## 真构建截图和导出文件

共 33 张 390×844 手机截图、9 张 1440×900 桌面截图、7 张宽 750 像素的结局长图。点击文件名查看原图。

### en

- 七语选择 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/en-languages.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/en-languages.png)
- 首页 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/en-home.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/en-home.png)
- 出生选择 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/en-where.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/en-where.png)
- 出生落点 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/en-landing.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/en-landing.png)
- 出生登记卡 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/en-birth.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/en-birth.png)
- 抉择 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/en-choice.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/en-choice.png)
- 主游玩页 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/en-life.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/en-life.png)
- 家人 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/en-family.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/en-family.png)
- 身份记录 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/en-identity.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/en-identity.png)
- 随想 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/en-thought.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/en-thought.png)
- 结局页 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/en-result.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/en-result.png)
- 导出长图 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/en-export.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/en-export.png)

### ja

- 首页 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/ja-home.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/ja-home.png)
- 主游玩页 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/ja-life.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/ja-life.png)
- 结局页 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/ja-result.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/ja-result.png)
- 导出长图 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/ja-export.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/ja-export.png)

### ko

- 首页 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/ko-home.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/ko-home.png)
- 主游玩页 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/ko-life.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/ko-life.png)
- 结局页 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/ko-result.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/ko-result.png)
- 导出长图 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/ko-export.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/ko-export.png)

### de

- 首页 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/de-home.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/de-home.png)
- 抉择 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/de-choice.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/de-choice.png)
- 主游玩页 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/de-life.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/de-life.png)
- 结局页 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/de-result.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/de-result.png)
- 导出长图 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/de-export.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/de-export.png)

### fr

- 首页 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/fr-home.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/fr-home.png)
- 抉择 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/fr-choice.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/fr-choice.png)
- 主游玩页 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/fr-life.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/fr-life.png)
- 结局页 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/fr-result.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/fr-result.png)
- 导出长图 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/fr-export.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/fr-export.png)

### zh-Hans

- 首页 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/zh-Hans-home.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/zh-Hans-home.png)
- 主游玩页 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/zh-Hans-life.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/zh-Hans-life.png)
- 援助 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/zh-Hans-support.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/zh-Hans-support.png)
- 结局页 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/zh-Hans-result.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/zh-Hans-result.png)
- 导出长图 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/zh-Hans-export.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/zh-Hans-export.png)

### zh-Hant

- 首页 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/zh-Hant-home.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/zh-Hant-home.png)
- 主游玩页 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/zh-Hant-life.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/zh-Hant-life.png)
- 援助 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/zh-Hant-support.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/zh-Hant-support.png)
- 结局页 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/zh-Hant-result.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/zh-Hant-result.png)
- 导出长图 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/zh-Hant-export.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/zh-Hant-export.png)

### en 桌面端

- 首页 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/en-desktop-home.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/en-desktop-home.png)
- 抉择 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/en-desktop-choice.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/en-desktop-choice.png)
- 主游玩页 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/en-desktop-life.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/en-desktop-life.png)

### de 桌面端

- 首页 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/de-desktop-home.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/de-desktop-home.png)
- 抉择 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/de-desktop-choice.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/de-desktop-choice.png)
- 主游玩页 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/de-desktop-life.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/de-desktop-life.png)

### fr 桌面端

- 首页 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/fr-desktop-home.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/fr-desktop-home.png)
- 抉择 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/fr-desktop-choice.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/fr-desktop-choice.png)
- 主游玩页 [/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/fr-desktop-life.png](/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.2.0-i18n/creator/fr-desktop-life.png)
