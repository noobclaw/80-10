# V1.0.3 本地构建验收

日期：2026-12-11（Asia/Shanghai）。基线：`e29aab3e3b7f9314f20183e60f696de3acf32447`；分支 `claude/core-rules`；Cocos Creator 3.8.8。

## 改动

- `assets/scripts/LifeApp.ts`：方案 A 暖纸色板、圆角纸卡与按钮、暖墨弹窗、地图波纹、单行宋体标题与朱砂印章；出生档案双框、出生场景横幅、信息网格和平均寿命一位小数；手机四维独立卡、记录年龄徽章；结局双框和 V1.0.3 更新说明。细边使用实色内外层绘制，保证真实 Web 构建可见。
- `assets/scripts/Scene.js`：纯程序化暖光天空、远景填色、地面光带和肌理、暖墙瓦顶门窗、多层树冠、肤色人物及家人配色；保留所有原有场所、地貌、住宅、年龄、性别、驼背、拐杖与抱婴儿分支，接口保持 `paint(m,H,seed)`、WIDTH=360、r/c/l 图元。
- `package.json`：1.0.2 → 1.0.3。
- `assets/scripts/Hant.js`：仅通过 make-hant.py 重生成表。原有手工 fixes 与生成表以外代码逐字一致。
- 新增本报告及 `qa/evidence/v1.0.3/` 检查日志、截图、只读观察/真实输入测试脚本、打包清单。ZIP 位于 delivery。

## 检查结果

| 检查 | 结果 | 证据 |
| --- | --- | --- |
| node tools/check-engine.cjs | exit 0，fails=[] | evidence/v1.0.3/engine.log |
| node tools/check-server.cjs | exit 0，fails=[] | evidence/v1.0.3/server.log |
| node tools/check-hant.cjs | exit 0，ready=true，fails=[] | evidence/v1.0.3/hant.log |
| node tools/ui-preview/render.cjs | exit 0，26 个画面告警均为空 | evidence/v1.0.3/ui-preview.log |
| python3 tools/editor.py typecheck | exit 0 | evidence/v1.0.3/typecheck.log |
| Creator 正式 web-mobile 构建 | exit 0（Creator CLI 成功码 36，经 build_guard 检查非空场景） | evidence/v1.0.3/creator-build.log |

本机 PATH 未提供 node/tsc/rsvg-convert，检查使用已安装 Node、Creator TypeScript，以及临时 tsc 参数兼容包装与 sharp SVG 栅格化包装；未修改或削弱检查断言。OpenCC 安装于临时 venv，重跑 tools/make-hant.py。UI stub 仅作为布局检查，最终截图均来自 Chrome 中的实际 Creator ZIP。

场景矩阵：14 place × 9 home × 18 land × 4 年龄 × 3 高度，共 27,216 组，返回尺寸、图元和相同种子的确定性通过（scene-matrix.json）。它不代表每个组合均逐张人工审美验收。

## 红线核对与出包

- Engine.js、两份 Data.js、server/ 的 SHA-256 与开工前完全一致；两份 Data.js 逐字节相同，各 152625 字节。
- `dataTag()`：`0.3.6.1welms2`。Data SHA-256：`f5f5bbb549786386a6821cd46070cbff3a3d49ffa770241c28ff8dc4ca70da0f`。
- debug=false，sourceMaps=false；ZIP 只有顶层 game/，入口 game/index.html，路径全 ASCII，无 .map，CRC 通过。
- 最终 ZIP：`/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/delivery/1-80-V1.0.3-taptap-h5.zip`。
- 大小：1417238 字节。
- SHA-256：`d508f3736847969e9ecc3b12fa1c2de106d5712274f3da59c4f71f9b2f3b280c`。
- 包内全部 29 个文件执行七词字面及 Unicode 转义扫描：`hits: []`（package-content-scan.json）。
- 未 git commit/push，未创建 GitHub Release，未操作 TapTap 后台。build-manifest.json 内 releaseURL 仅为现有打包脚本生成的预期 URL，不代表发布成功。
- 保留开工时已有未跟踪 art/、qa/evidence/build/release-probe.png、settings/v2/packages/cocos-service.json。

## 真实 ZIP 流程

测试地址为本机 HTTP 服务下解压后的 /game/，浏览器为本机 Google Chrome（headless，非 stub），手机触摸 390×844、桌面鼠标 1440×900。通过按钮与拖动操作，Cocos 状态及 Label 只读，无强制终局或修改游戏数据。测试拦截公网 POST，不向线上提交人生/报到或献花；公网 GET 失败不作为本地 UI 成功的替代证据。



- mobile（390×844，hant）：CN-江苏，45 次抉择，98 岁结局；抉择期间时钟阻塞通过，页面脚本错误 0。回放 1 / 10 自动到 2 / 10，上一幕/下一幕/关闭通过，关闭后及回首页后均不重弹。
- desktop（1440×900，hans）：USA，36 次抉择，90 岁结局；抉择期间时钟阻塞通过，页面脚本错误 0。回放 1 / 9 自动到 2 / 9，上一幕/下一幕/关闭通过，关闭后及回首页后均不重弹。

两端均通过首页、音乐开关、隐私设置、出生选择、出生登记、暂停/继续、1/2/4/8/12/16×、自动抉择开/关、三个抉择弹窗、完整结局、回放、别人的人生入口、我走过的人生入口、回首页及再次出生选择。结局 Label 核对相册、留下的东西、重要时刻、最后时刻及全部四个行动入口仍在（result-feature-preservation.json）。

年代：两尺寸均实际点击 1970、1990、2050 并读取出生卡。1970 印度原数 48.585 → **48.6岁**；1990/2050 通过一位小数断言。1990、2050 只验证出生选择及登记卡，未各自玩完一生（creator/eras-results.json）。

公网人生馆两端均显示“现在连不上”，GET 请求 ERR_FAILED；未验证线上列表、随机人生或献花成功。未运行真实手机硬件、TapTap 容器、正式广告/分享、全部文字与机型。浏览器测试仅拦截公网写请求，未改动游戏或 server；无远端写入。视觉样张为方向参考，交付为纯程序化图形，不是样张位图复刻。

已人工查看最终包手机首页、出生卡、主游玩、结局、回放，以及桌面首页、1970 选择弹窗、出生信息、主游玩、抉择和结局；所看画面未见明显越界或按钮遮挡。其余截图留给独立逐张验收。

## 最终 ZIP 截图完整路径

共 72 张。路径另存 evidence/v1.0.3/screenshot-paths.txt；各图尺寸和 SHA-256 连同最终 ZIP SHA-256 存于 screenshot-manifest.json。

```text
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/desktop-00-privacy.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/desktop-01-home-scroll-0.25.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/desktop-01-home-scroll-0.5.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/desktop-01-home-scroll-0.75.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/desktop-01-home-scroll-1.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/desktop-01-home.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/desktop-01-music.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/desktop-01-privacy-settings.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/desktop-02-chooser.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/desktop-03-birth-bottom.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/desktop-03-birth.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/desktop-04-life.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/desktop-05-choice-1.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/desktop-05-choice-2.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/desktop-05-choice-3.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/desktop-06-life-after-three.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/desktop-07-result-scroll-0.3.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/desktop-07-result-scroll-0.6.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/desktop-07-result-scroll-1.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/desktop-07-result.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/desktop-08-film-auto.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/desktop-08-film-first.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/desktop-09-archive.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/desktop-09-others-public.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/desktop-10-home-after-film.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/desktop-11-rebirth-chooser.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/era-desktop-1970-birth-facts.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/era-desktop-1970-birth.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/era-desktop-1970-chooser.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/era-desktop-1990-birth-facts.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/era-desktop-1990-birth.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/era-desktop-1990-chooser.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/era-desktop-2050-birth-facts.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/era-desktop-2050-birth.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/era-desktop-2050-chooser.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/era-mobile-1970-birth-facts.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/era-mobile-1970-birth.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/era-mobile-1970-chooser.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/era-mobile-1990-birth-facts.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/era-mobile-1990-birth.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/era-mobile-1990-chooser.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/era-mobile-2050-birth-facts.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/era-mobile-2050-birth.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/era-mobile-2050-chooser.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/mobile-00-privacy.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/mobile-01-home-hant.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/mobile-01-home-scroll-0.25.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/mobile-01-home-scroll-0.5.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/mobile-01-home-scroll-0.75.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/mobile-01-home-scroll-1.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/mobile-01-home.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/mobile-01-music.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/mobile-01-privacy-settings.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/mobile-02-chooser.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/mobile-03-birth-bottom.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/mobile-03-birth.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/mobile-04-life-menu.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/mobile-04-life.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/mobile-05-choice-1.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/mobile-05-choice-2.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/mobile-05-choice-3.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/mobile-06-life-after-three.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/mobile-07-result-scroll-0.3.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/mobile-07-result-scroll-0.6.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/mobile-07-result-scroll-1.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/mobile-07-result.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/mobile-08-film-auto.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/mobile-08-film-first.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/mobile-09-archive.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/mobile-09-others-public.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/mobile-10-home-after-film.png
/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.0.3/creator/mobile-11-rebirth-chooser.png
```
