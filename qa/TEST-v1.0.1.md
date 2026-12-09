# V1.0.1 数据与 Creator 构建验收

日期：2026-12-09，Asia/Shanghai。基线：58ca42a（fetch 后确认 HEAD 为此提交）。引擎为 Cocos Creator 3.8.8，规则版本0.3.5。

## 交付

- 数据指纹：`0.3.5.1m4hptx`。
- [V1.0.1 Release](https://github.com/noobclaw/80-10/releases/tag/V1.0.1)，[ZIP下载](https://github.com/noobclaw/80-10/releases/download/V1.0.1/1-80-V1.0.1-taptap-h5.zip)。
- ZIP大小：**1471967 字节**。SHA-256：`4609aa39a4d1cd6164c5f5736e5adb5376d7f79e1bf4b963e7469393b7854c0f`。
- `assets/scripts/Data.js` 与已强制纳入Git的 `delivery/Data.js` **逐字节相同**，SHA-256：`a532f45326d92c34611daba792cc7b3eb862b853a8f3fc30de6471428c0876d5`。服务端须使用同份Data及本提交Engine，不能另行生成。
- ZIP只有一个顶层目录`game/`，入口`game/index.html`；路径全ASCII，CRC通过，无server/tools/qa/docs或source map。debug=false。

## 四项准入检查

| 原命令 | 结果 | 证据 |
| --- | --- | --- |
| node tools/check-engine.cjs | exit0，fails=[] | [engine.log](evidence/v1.0.1/engine.log) |
| node tools/check-server.cjs | exit0，fails=[] | [server.log](evidence/v1.0.1/server.log) |
| node tools/check-hant.cjs | exit0，ready=true，fails=[] | [hant.log](evidence/v1.0.1/hant.log) |
| node tools/ui-preview/render.cjs | exit0，成功出图，所有文字压缩告警数组为空 | [ui-preview.log](evidence/v1.0.1/ui-preview.log) |

以上全部通过后才构建，没有改规则或检查脚本来凑通过。UI脚本使用本机TypeScript与sharp兼容SVG转换命令，和上轮一致；它是cc-stub预览，不能当作Creator画面。[汇总](evidence/v1.0.1/checks.json)。另外Creator类型检查exit0，正式构建经非空场景guard通过，日志见同目录editor-web.log、creator-build.log、typecheck.log。

## 繁体

实际执行 `python tools/make-hant.py`（PYTHONPATH指向隔离安装的opencc-python-reimplemented），601个单字、93个词，complete=true。人工扫过phrases。原脚本s2t产生“這裏”“麪條”，与既定检查的“這裡”“麵條”不符；生成器改用OpenCC s2tw标准字形，不做会改变句长的台湾词汇替换，并纳入常见歧义词。没有修改check-hant用例。

在390×844实际Creator正式构建中点击语言按钮切繁体，查看首页、出生登记、人生、结局与回放；所选画面未见方框/替代符缺字。没有穷举所有文字或设备字体。[首页](evidence/v1.0.1/creator/mobile-01-home-hant.png)、[出生](evidence/v1.0.1/creator/mobile-03-birth.png)、[人生](evidence/v1.0.1/creator/mobile-06-life-after-three.png)、[结局](evidence/v1.0.1/creator/mobile-07-result.png)。

## 年代数据及每一个数的出处

生成器新增 `--eras 1960 1990 2050`。实际使用qa/fetch-worldbank.py调用原生成器，通过TLS校验的curl解决本机urllib连接问题；世界177地区，optionalFailed=[]。过去按WDI source2取目标年±2年内最近非空观测，等距取较早年；出生数只用同一年的出生率与人口相乘。2050使用World Bank Population estimates and projections source40的正式预测，不外推。

| 年代 | 至少有一项字段的地区 | le | u5 | b/pop | PPP | agr | ter |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1960 |177|176|123|176/176|0|0|0|
| 1990 |177|177|177|177/177|168|174|102|
| 2050 |177|177|0|177/177|0|0|0|

覆盖177不代表每项都齐全。[逐地区缺项](evidence/v1.0.1/era-coverage.json)；**每个已写数值的地区、指标代码、实际观测年、原值/公式、来源URL均在Data.dataInfo.eras.provenance，另附[逐字段CSV](evidence/v1.0.1/era-provenance.csv)**。CSV里gap来自同年female-male，两个原值均在Data.js内的provenance；pop单位为千人、出生数为人/年。数据集与预测方法：[官方目录](https://datacatalog.worldbank.org/infrastructure-data/search/dataset/0037655/population-estimates-and-projections)、[官方说明](https://datahelpdesk.worldbank.org/knowledgebase/articles/114931-do-you-have-data-on-population-projections)。

缺项行为：1960年前PPP不写；1990缺PPP的9地区留原样；2050接口SH.DYN.MORT全部为空，不替它预测。eys、gi、失业率、死因构成、conf等本轮没有获得对应年代可用数据，保留当前字段；未来PPP、城乡比例、农业和高教比例未获得可采用的预测，均不写。全量missing已记录，**当前引擎对缺字段和缺地区沿用现代值，这不是完整历史世界或未来世界**。

实际UI通过出生弹窗选择1960，三次分别出生印度（45.61岁）、美国（69.7707岁）、伊朗（43.297岁）；三个现在模式对照分别抽到中国（78.02岁）、美国（78.89岁）、俄罗斯（73.44岁）。同一种子在不同时代的出生权重不同，不能把这三对都当成同国比较；美国一对是同国对照。[实际选择和出生结果](evidence/v1.0.1/creator/eras-results.json)，截图文件era-1960-*和era-now-*。年代人生仅验证出生与指标应用，没有逐个年代玩到结局。

**交Claude的模型问题，不修规则：** 中国1960年的WDI寿命33.419，现有curveFor把目标寿命钳制到最低35岁；且1960中国u5缺失，沿用现代u5。即使有真实出生数据，模拟寿命也不能等同完整复原1960。这些限制保持原样。

## 港澳台已补数据

每行原始数值、年份、定义、取数日另保存在provinces.json的runtimeSources及sources.runtimeRegions20261209，生成时同步进chinaInfo.sources。没有用收入、名义GDP、婴儿死亡率或教育程度比例冒充不同口径的运行时指标。

| 地区 | 字段 | 值 | 年份 | 出处及口径 |
| --- | --- | ---: | --- | --- |
|香港|uem|3.0|2024|[原始来源](https://www.censtatd.gov.hk/wbr/B1050001/B10500012026QQ03/att/en/B10500012026QQ03.pdf)；C&SD table1.2 annual unemployment rate (%), unadjusted.|
|香港|ppp|80423|2025|[原始来源](https://api.worldbank.org/v2/country/HKG/indicator/NY.GDP.PCAP.PP.CD?format=json&mrnev=1)；Economy-specific World Bank WDI observation; PPP=current international dollars/person, urb/agr/ter=percent. Never CHN fallback.|
|香港|urb|100|2025|[原始来源](https://api.worldbank.org/v2/country/HKG/indicator/SP.URB.TOTL.IN.ZS?format=json&mrnev=1)；Economy-specific World Bank WDI observation; PPP=current international dollars/person, urb/agr/ter=percent. Never CHN fallback.|
|香港|agr|0.182377495822408|2025|[原始来源](https://api.worldbank.org/v2/country/HKG/indicator/SL.AGR.EMPL.ZS?format=json&mrnev=1)；Economy-specific World Bank WDI observation; PPP=current international dollars/person, urb/agr/ter=percent. Never CHN fallback.|
|香港|ter|120.08978583196|2024|[原始来源](https://api.worldbank.org/v2/country/HKG/indicator/SE.TER.ENRR?format=json&mrnev=1)；Economy-specific World Bank WDI observation; PPP=current international dollars/person, urb/agr/ter=percent. Never CHN fallback.|
|澳门|uem|1.8|2024|[原始来源](https://www.gov.mo/zh-hant/news/1120468/)；DSEC total annual unemployment rate (%); not local residents2.4%.|
|澳门|ter|141.9|2023/2024|[原始来源](https://mirror1.dsedj.gov.mo/dsedj/stati/2024/c/edu_num24_part7.pdf)；DSEDJ higher education gross enrolment (%); includes non-local students, may exceed100, not admission probability.|
|澳门|ppp|137031|2025|[原始来源](https://api.worldbank.org/v2/country/MAC/indicator/NY.GDP.PCAP.PP.CD?format=json&mrnev=1)；Economy-specific World Bank WDI observation; PPP=current international dollars/person, urb/agr/ter=percent. Never CHN fallback.|
|澳门|urb|100|2025|[原始来源](https://api.worldbank.org/v2/country/MAC/indicator/SP.URB.TOTL.IN.ZS?format=json&mrnev=1)；Economy-specific World Bank WDI observation; PPP=current international dollars/person, urb/agr/ter=percent. Never CHN fallback.|
|澳门|agr|0.373797814869546|2025|[原始来源](https://api.worldbank.org/v2/country/MAC/indicator/SL.AGR.EMPL.ZS?format=json&mrnev=1)；Economy-specific World Bank WDI observation; PPP=current international dollars/person, urb/agr/ter=percent. Never CHN fallback.|
|台湾|urb|80.0|2024|[原始来源](https://ws.ndc.gov.tw/Download.ashx?icon=.pdf&n=MTE05bm05bqmMTLmnIjku73ph43opoHntbHoqIjos4fmlpnmiYvlhooucGRm&u=LzAwMS9hZG1pbmlzdHJhdG9yLzEwL3JlbGZpbGUvMC8yMjIxL2U0MjMxNjU2LWYyNTctNDM5Zi1hMDY3LTZkM2I2MjE2NTMxNC5wZGY%3D)；NDC statistics handbook2025-12 table58 printedp82, MOI/113 urban regional statistics: urban planned district population / total (%). Local planning definition used as urb proxy; not identical to WDI urban definition.|
|台湾|agr|4.3|2024|[原始来源](https://www.ey.gov.tw/state/CD050F4E4007084B/1a2f738b-c3fa-4c53-922a-630ebfa30c27)；MOA agricultural employment share (%)=494thousand/total employed. Excludes downstream food-chain employment.|
|台湾|uem|3.38|2024|[原始来源](https://ws.dgbas.gov.tw/001/Upload/463/relfile/10980/234488/d7e23814-29e5-48d3-88c6-cab614680d56.pdf)；DGBAS annual average unemployment rate (%).|
|台湾|u5|5.3|2024|[原始来源](https://www.mohw.gov.tw/dl-77226-3dacc71e-1c55-4d45-a679-69b1e9dd6fd1.html)；MOHW table2 probability of dying before age5 /1000 live births; not infant mortality3.5.|

台湾urb=80.0来自内政部资料经国发会公开表58转刊，**都市计划区人口比例是本地规划口径的代理指标**，不是声称与WDI城镇人口定义完全一致。此处未取80.1或自行估计80%。agr=4.3为农业就业占比，不是农食链17.2%。澳门ter=141.9和香港ter=120.0898都是毛入学率，含非本地/超龄学生，可以大于100；没有把它们截成概率。港澳PPP取对应HKG/MAC的世界银行数，不是大陆CHN行，也不是当地货币名义GDP；当地统计部门的名义GDP未硬塞入PPP。

台湾urb与agr已有出处后，删除Engine的REGION_FILL及两处调用。除此之外Engine规则/文字不动；CONF_FILL因未取得可比正式值而保留，LifeApp.ts和server/没有改动。

### 未补项目及原因

| 地区/项目 | 原因及当前状态 |
| --- | --- |
| 香港、澳门u5 | WDI未返回SH.DYN.MORT，当地可确认的婴儿死亡率与u5不同；不能替用。继续原全国值回退。UNdata有历史分区入口，但本轮未取得并核对可复现的对应数值，不填估计。 |
| 三地死因构成dcom/dncd/dinj | 本地公报可见单项死因/十大死因，但本轮未取得与WDI/WHO三大组一致的完整分类与分母；三项仍沿用原全国值，不把“其余”一律当非传染病。 |
| 台湾ter | 本地高等教育粗在学率常排除研究所等，和WDI毛入学率分子口径不同；未取得可直接应用且完整定义的数值，保持原样。 |
| 台湾PPP | 本地收入/人均名义GDP并非现价国际元PPP；未取得同口径公开数值，保持原样。 |
| 三地eys、收入比率等 | 既有不同年龄/币种/家庭口径的可比说明保留；不把平均教育年限变成预期教育年限，不换算成大陆城乡收入比。 |
| 分省原有u5、outflow、gaokaoBachelor缺项 | 沿用上轮明确的null，不属于本轮新增可靠数字；未编造补齐。 |

## 冲突强度核对

WDI [VC.BTL.DETH元数据](https://databank.worldbank.org/metadataglossary/world-development-indicators/series/VC.BTL.DETH)来源为UCDP Battle-related Deaths的best estimate，是战斗相关死亡而非所有战争伤亡。游戏conf是**游戏换算值**，不是UCDP直接发布的0~1评级。

现有生成器取近五年内最新一个非空年度的死亡数（不是五年总和），再除以最新人口，按`min(1,deaths/population*100000/40)`保留三位。四项死亡数为2024，人口为2025，存在年度差；未改公式、封顶或新鲜度规则。

| 地区 | 战斗死亡2024 | 人口2025 | 未封顶换算 | conf |
| --- | ---: | ---: | ---: | ---: |
|SDN|4680|51662147|0.22647142403895834|0.226|
|ISR|21440|10122800|5.2949776741613|1|
|UKR|68097|38980376|4.367389888696815|1|
|LBN|4335|5849421|1.8527474770579857|1|
|PSE|None|5413596|None|None|

[逐条API来源及复算](evidence/v1.0.1/conf-audit.json)。结论：苏丹0.226与其余三地封顶1，均与现行算法一致；**不表示苏丹现实战争较轻**。PSE在2020—2025查询和最新非空查询里仍无正式条目；UCDP冲突归属和地理发生地并不等价，不能把以色列名下死亡数直接当成巴勒斯坦独立统计，也不拿另一套“总战争死亡”混算。因此不添加PSE.conf、不删除CONF_FILL；PSE=1继续明确是既有游戏临时补值。待Claude决定如何处理归属口径后再另改，未宣称取得巴勒斯坦正式数值。

## 真实 Creator 运行画面与回放

本轮验证的是**正式Creator web-mobile构建的最终ZIP解压产物**，经HTTP在Chrome运行，不是cc-stub。390×844使用触控模拟，1440×900使用鼠标；只读Cocos状态/Label，操作靠真实点击与拖动，不用Engine调用强制推进。固定出生种子；抉择后用16×及下个抉择加速。

- mobile：hant，CN-江苏，45次抉择，98岁结局；脚本错误0。回放1 / 10自动到2 / 10，上一幕/下一幕有效，关闭后等待3.6秒未再弹出，回首页再等3.6秒仍不弹出。
- desktop：hans，USA，36次抉择，90岁结局；脚本错误0。回放1 / 9自动到2 / 9，上一幕/下一幕有效，关闭后等待3.6秒未再弹出，回首页再等3.6秒仍不弹出。

[完整结果](evidence/v1.0.1/creator/results.json)。截图覆盖首次隐私、首页逐段滚动、出生选择弹窗、出生上下部、前三个抉择、人生线/场景、结局及人生馆上下部、回放第一幕/自动第二幕、别人的人生与关闭后首页。文件均在[evidence/v1.0.1/creator](evidence/v1.0.1/creator/)。人工查看手机繁体4个主画面、回放，桌面首页、年代弹窗、人生、两栏结局/人生馆，及1960出生卡：所选画面未见明显重叠、越界或方框缺字；遮罩、层级、拖动与触控能完成流程。不能推定所有长文案/字体/机型都已通过。

公网人生馆实际请求仍为ERR_CONNECTION_CLOSED，画面正确提示“现在连不上”。**公网列表、随机他人人生、献花：未验证成功**。本地服务功能由check-server真实起服务检查，不能当作线上已部署。未改API地址或server。

**未验证**：实际手机硬件、TapTap容器、Creator编辑器自身预览按钮入口、所有地区所有年代全局、完整字库、回放弹层仍开着时直接跳页面（UI不提供该路径）、正式广告及分享。已验证的是关闭回放后切首页不再自弹，不夸大成所有导航路径都已验。

新补港澳台数字后，LifeApp仍按旧注释隐藏三地出生页的u5/PPP，事实旁注仍按原逻辑省略；按限制未改界面，交Claude另行决定是否显示。没有改配色、版面、规则文字或复制参考网站的代码、文案、表格、画面。TapTap密钥未写入仓库或包；未动TapTap后台、未提审。
