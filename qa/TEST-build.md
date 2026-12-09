# 当前构建：V1.0.2（2026-12-09）

[完整验收报告](TEST-v1.0.2.md)。年代按所有者选择改为1970/1990/2050；运行时剥离出处，完整来源留data/provenance.json。

- [ZIP下载](https://github.com/noobclaw/80-10/releases/download/V1.0.2/1-80-V1.0.2-taptap-h5.zip)；1415619字节。
- SHA-256：`99bc8e1d08ee2fcc716f8a105c276271f3961a0dd05ac0b229f1b01a29827442`；数据指纹：`0.3.6.1welms2`。
- Data.js：152625字节，两份一致；四项检查通过；包内29文件词表检查零命中。
- 双尺寸流程/回放通过；出生页多位小数待Claude处理，公网人生馆未连通。未验真机/TapTap容器，未提审。

---

以下保留旧版验收记录，版本和指纹不能当作当前值：

# 当前构建：V1.0.1（2026-12-09）

[完整数据、四项检查、Creator画面、缺项与回放报告](TEST-v1.0.1.md)。数据指纹 `0.3.5.1m4hptx`。

- [ZIP下载](https://github.com/noobclaw/80-10/releases/download/V1.0.1/1-80-V1.0.1-taptap-h5.zip)，1471967字节。
- SHA-256：`4609aa39a4d1cd6164c5f5736e5adb5376d7f79e1bf4b963e7469393b7854c0f`。
- 四项准入全部通过，Hant ready=true。390×844与1440×900正式解压包流程通过。
- 公网人生馆仍未连通；实际手机、TapTap容器未验证，未操作后台或提审。

---

以下保留上一版V1.0.0验收记录，不代表当前数据或包：

# V1.0.0 Creator 构建与 TapTap H5 打包验收

日期：2026-12-08（Asia/Shanghai）。起点：`07bad62b68daed8d9e7b04db3a96a737c5a6051e`，分支 `claude/core-rules`；开工已 git pull，提交前远端仍在同一基线。游戏名保留「80亿分之一 / 1/80」。

结论：正式Web构建与解压包的双尺寸流程通过；公网人生馆连接不通过；没有把本地联调写成公网通过。未操作TapTap后台、未提审、未宣称已上架。构建包使用GitHub Release交付（构建预发布，不是TapTap上线状态）。

## 数据与规则

| 项目 | 结果及证据 |
| --- | --- |
| 世界真实数据 | **通过**，177地区，World Bank模式，optionalFailed=[]。使用已提交的qa/fetch-worldbank.py以保留TLS校验的curl桥接运行原生成器；一次超时后重试完成。[日志](evidence/build/generate-worldbank.log)。未使用demo数据。 |
| 中国分省 | **通过六项基础字段；部分缺项保留null**，大陆31省的出生人数/出生率/年末人口/城镇化率/城乡收入均有来源。中国共34地区，澳门不再跳过；出生权重不再均分。[来源、缺失及抽查报告](CHINA-DATA.md)。 |
| 缓存重建 | 用同一批已取得的WDI原始响应运行qa/regenerate-cached-data.py，保留原取数时间，并断言世界数组未变；只重新套入中国资料及单位修正。不是用demo或猜数替代。 |
| 规则检查 | **通过**，`node tools/check-engine.cjs`退出0，fails=[]；三档×3000人生，以及脚本中的中国、回放、手动抉择检查。[完整结果](evidence/build/engine.json)。 |
| 运行时指纹 | `node -e "console.log(require('./assets/scripts/Engine.js').dataTag())"` → **`0.3.0.uqcl5y`**。[输出](evidence/build/data-tag.txt)。 |
| 固定数据交付 | `delivery/Data.js`与构建输入assets/scripts/Data.js逐字节相同，已用git add -f提交；SHA-256：`8ca2284795ed0e144dc6fca0ecfdd0a1ab6772d86fce03cf109fa0b1900e5a5f`。服务端必须使用这份文件。 |

中国资料没有捏造u5、跨省流出率或本科录取率。香港/澳门/台湾使用当地币种和明确人群、年龄/时间口径的替代指标，未伪装成大陆城乡收入；现有生成器的缺项回退详见Data.js的chinaInfo.fallbacks。

## 构建前预览和 Creator

| 步骤 | 结果 |
| --- | --- |
| `node tools/ui-preview/render.cjs qa/evidence/build/ui-preview` | **通过**，16张图，文字压缩告警数组均为空。[日志](evidence/build/ui-preview.log)。此工具是cc-stub布局预览，不当作引擎实机证据。 |
| `python3 tools/editor.py web` | **通过**；Creator3.8.8，底层退出36，guard退出0；main场景非空，脚本绑定/导入检查通过。[命令输出](evidence/build/editor-web.log)、[引擎全文](evidence/build/creator-web.log)。 |
| 正式参数 | debug=false，sourceMaps=false；Web手机端；包版本V1.0.0。`__oneLife`调试入口不进入正式构建。 |
| `python3 tools/editor.py typecheck` | **通过**，退出0；[输出](evidence/build/typecheck.log)。类型声明由本机Creator实际导入生成，没有伪造cc类型。 |

本机环境：macOS、Creator3.8.8既有缓存安装（已有资产导入启动顺序修补）、Node24.22.3、Python3.9.6、Chrome158.0.8127.108。预览脚本要求的tsc/rsvg-convert不在PATH，本轮用本地TypeScript6.0.3与基于现有sharp的SVG转PNG兼容命令供该脚本调用；这些临时依赖不进入H5包。它与真正Creator截图的字体/栅格行为不同，最终判断以Creator构建截图为准。

## 实际 ZIP 解压包双尺寸流程

先运行tools/package-taptap.py，解压最终ZIP，在HTTP服务 `/game/` 加载它；没有用源码预览或另一份debug构建冒充包体测试。`qa/check-creator-build.cjs`使用普通鼠标/触摸输入及拖动；只读Cocos组件与Label状态，不调用Engine推进、不强改状态或强制终局。固定出生随机种子使样例可重复，游戏内部种子推进与选择规则保持原样。

| 视口 | 模式/出生 | 抉择数 | 结局 | 16×及抉择暂停 | 页面脚本错误 |
| --- | --- | ---: | --- | --- | --- |
| 390×844 | china / CN-江苏 | 19 | 101岁，乳腺癌 | 通过 | 0 |
| 1440×900 | world / USA | 13 | 90岁，乳腺癌 | 通过 | 0 |

前3个抉择均分别截图，之后通过16×及“下一个”快进到结局；不是在真实时间里等完一小时。手机尺寸采用Chrome触摸模拟，桌面采用鼠标；不是实际手机硬件或TapTap容器测试。汇总：[results.json](evidence/creator/results.json)。

| 检查点 | 390×844 | 1440×900 | 结果 |
| --- | --- | --- | --- |
| 首页大标题 | [手机](evidence/creator/mobile-01-home.png) | [电脑](evidence/creator/desktop-01-home.png) | “80亿分之 一”字形未见遮挡/重叠，桌面两行字距较紧，未改版面。 |
| 世界/中国按钮 | [手机](evidence/creator/mobile-02-modes.png) | [电脑](evidence/creator/desktop-02-modes.png) | 两按钮无重叠，能滚到并选择。 |
| 出生登记 | [手机](evidence/creator/mobile-03-birth.png) | [电脑](evidence/creator/desktop-03-birth.png) | 从出生登记滚动并点击“开始这一生”进入人生。 |
| 人生线/状态 | [手机](evidence/creator/mobile-06-life-after-three.png) | [电脑](evidence/creator/desktop-06-life-after-three.png) | 人生线在场景卡内，年龄红点/预期寿命线/年份点可见，未遮住状态条。 |
| 抉择弹层 | [手机第3次](evidence/creator/mobile-05-choice-3.png) | [电脑第3次](evidence/creator/desktop-05-choice-3.png) | 蒙层、正文、选项层次正确，点击选项生效；抉择期间年龄不推进。 |
| 结局卡 | [手机](evidence/creator/mobile-07-result.png) | [电脑](evidence/creator/desktop-07-result.png) | 两个样例的姓名/日期/职业/生平/寿命比较都在卡内，无undefined/NaN/[object Set]。 |
| 看看别人的人生·公网 | [手机](evidence/creator/mobile-08-others-public.png) | [电脑](evidence/creator/desktop-08-others-public.png) | **不通过公网功能**：实际请求失败，明确显示“现在连不上”。入口与失败回退可操作。 |
| 同数据本地服务列表 | [手机](evidence/creator/mobile-09-others-local.png) | [电脑](evidence/creator/desktop-09-others-local.png) | **通过本地集成**：原封不动server/index.cjs使用同一Engine/Data接收人生码，再读取列表。 |
| 本地服务重演别人的人生 | [手机](evidence/creator/mobile-10-guest-local.png) | [电脑](evidence/creator/desktop-10-guest-local.png) | 本地返回人生码后，客户端成功重演并显示客人结局。 |

遮罩/滚动：两个尺寸均从首页下半部滚到模式，再滚出生登记、结局按钮；手机固定工具条不随正文滚走，弹层覆盖正文，选取的截图未见内容画出视口外。视觉与字体只检查这两个视口的所选样例，不能推定所有长地名/长文案、机型都已验。桌面人生重心面板第二排按钮略伸出底板、部分辅助字偏小，属版面问题，本轮按要求未改。

广告与分享：带“▶ 看一段视频”的广告入口和“发给好友”均未显示，正是空广告位/模板ID的预期。播放用的▶继续/暂停含义不同，不把它误判成广告。没有改ID、配色或版面。

### 修复的两个功能问题

1. Creator集合展开转译：`summary()`中的`[...new Set(...)]`在压缩构建中变成包含Set对象的数组，结局显示“当[object Set]”。换成等价`Array.from(new Set(...))`，**只改集合转数组写法，不改规则、概率、数值或Node计算结果**。修复前证据：[手机](evidence/build/before-set-mobile.png)、[电脑](evidence/build/before-set-desktop.png)；修复后见结局卡。已重新跑规则检查、预览、正式构建和解压包双尺寸流程。
2. 数据适配单位：世界运行时pop单位为千人，中国原适配把万人直接填入。本轮补`×10`，使34地区人口与同名世界字段一致。仅修单位，不改引擎抽样或事件公式；因此最终数据指纹由中间值`0.3.0.i2ny92`更新为`0.3.0.uqcl5y`，交付与本地服务均使用最终值。

server/无代码变动。线上地址没有改；本地集成只在测试浏览器拦截API请求并转发至隔离服务（真实运行现有server，不是假列表），其数据目录在checks/。因此不能把本地重演通过当成mgbtc.com已经部署。线上恢复与同数据部署仍待后续，未擅自部署。

## Creator 构建面板的平台清单

**已实际打开原生Creator3.8.8的“构建发布”面板并展开“发布平台”。本机清单没有“TapTap小游戏”。** 有“Web手机端”“Web桌面端”“微信小游戏”等平台；完整观察记录见[creator-platforms.txt](evidence/build/creator-platforms.txt)。这是本机安装/插件状态的观察，不是断言所有Creator版本或扩展都不支持TapTap。

由于没有TapTap条目，未显示或填写TapTap专属构建设置。此次仅出web-mobile H5包，没有新增平台扩展、改TapTap后台或提交审核。

## 包体与下载

- 版本：**V1.0.0**。
- 下载：[1-80-V1.0.0-taptap-h5.zip](https://github.com/noobclaw/80-10/releases/download/V1.0.0/1-80-V1.0.0-taptap-h5.zip)。
- 大小：**1374244字节**（约1.31 MiB）。
- SHA-256：`f741d39ceef582655df243e9acd28f0ed38fb92292b8d758fb78ff15d462e88d`。
- 数据指纹：**`0.3.0.uqcl5y`**；Data.js SHA-256：`8ca2284795ed0e144dc6fca0ecfdd0a1ab6772d86fce03cf109fa0b1900e5a5f`。
- ZIP里只有一个顶层目录`game/`，`game/index.html`存在，全部文件名/路径ASCII；校验CRC通过。
- 包内不含server/、tools/、qa/、docs/，无source map；只含Creator运行产物及必要第三方许可。
- [交付清单](../delivery/build-manifest.json)、[同份Data.js](../delivery/Data.js)、[交付说明](../delivery/README.md)。

GitHub Release是此次构建附件的下载渠道，**没有进行TapTap后台上传或审核提交，也没有声称游戏已上线**。尚未验证TapTap容器内的加载、实际手机、正式广告和分享；正式广告/分享配置当前为空。
