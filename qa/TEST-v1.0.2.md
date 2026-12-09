# V1.0.2 重建验收

日期：2026-12-09（Asia/Shanghai）。基线：`9c58b37b835143d9c9dde7f971760870b1997beb`，fetch/快进后确认。Cocos Creator3.8.8，规则0.3.6。所有者本轮明确选择：**1960换成1970，重新取数**。

## 交付摘要

- [Release V1.0.2](https://github.com/noobclaw/80-10/releases/tag/V1.0.2)，[H5 ZIP下载](https://github.com/noobclaw/80-10/releases/download/V1.0.2/1-80-V1.0.2-taptap-h5.zip)。
- ZIP：**1415619字节**；SHA-256：`99bc8e1d08ee2fcc716f8a105c276271f3961a0dd05ac0b229f1b01a29827442`。
- `node -e "console.log(require('./assets/scripts/Engine.js').dataTag())"` → **`0.3.6.1welms2`**。
- 运行时Data.js：**152625字节**（上版1842122字节）；`delivery/Data.js`与`assets/scripts/Data.js`逐字节相同，SHA-256：`f5f5bbb549786386a6821cd46070cbff3a3d49ffa770241c28ff8dc4ca70da0f`。
- 正式debug=false、sourceMaps=false；ZIP内只有顶层`game/`，入口`game/index.html`，全部路径ASCII，CRC通过，不含server/、tools/、qa/、docs/或出处档案。

## 出处剥离与保留

先逐行检索Engine.js、LifeApp.ts、server/index.cjs，再检查全部assets/scripts：实际数据消费者只读取countries/china/cities/eras、dataInfo.kind/attribution；服务端经Engine读取数据。[指定消费者记录](evidence/v1.0.2/data-consumers.txt)、[全部运行时记录](evidence/v1.0.2/all-runtime-consumers.txt)。未发现读取已删元数据的运行时调用。

运行时只保留：countries、china、cities、eras数值、dataInfo.kind、dataInfo.attribution、chinaInfo.note。结构白名单由出包脚本强制检查。

完整来源留在[data/provenance.json](../data/provenance.json)、[data/china/provinces.json](../data/china/provinces.json)及既有qa/evidence。provenance归档保留三地资料、WDI取数时间/年份/缺失与假设、活动年代每个字段的原值/实际年份/URL；1960的来源保存在retiredEras，不参与运行时选择。归档还记录运行时及核心数字SHA，避免把新数值误配到旧出处。

tools/generate_data.py改用同一剥离写出函数；qa/regenerate-cached-data.py同步采用该函数，并保留年代，防止后续缓存重建又把出处带回包。辅助检查确认白名单、两份Data一致、元数据完整保留；已剥离文件重跑不会覆盖出处，改动数值后若没有匹配来源则拒绝复用旧归档。[结果](evidence/v1.0.2/runtime-data.json)。

本轮Engine.js、LifeApp.ts、server/相对9c58b37**没有改动**。姓氏与摘要/死亡文案的小数修复直接使用Claude已提交版本。

## 1970 数据

只重新取得1970年历史数据；当前国家、省份、城市，以及1990和2050数字与基线逐项比较保持一致。没有全面刷新其他数据。

来源：World Bank WDI source2，取数时间`2026-12-09T14:17:21.169947+00:00`。按原生成器取1968—1972内离1970最近的非空年，同距离优先较早年；出生数严格用同年粗出生率×人口/1000，人口以千人为运行时单位。不是把1960数字换个年份标签。

[实际官方API](https://api.worldbank.org/v2/country/all/indicator/SP.DYN.CBRT.IN;SP.POP.TOTL;SP.DYN.LE00.IN;SP.DYN.LE00.FE.IN;SP.DYN.LE00.MA.IN;SH.DYN.MORT;SP.URB.TOTL.IN.ZS;SL.AGR.EMPL.ZS;SE.TER.ENRR;SP.DYN.TFRT.IN?source=2&date=1968:1972&format=json&per_page=20000)；[WDI查询说明](https://datahelpdesk.worldbank.org/knowledgebase/articles/898599-indicator-api-queries)；[预期寿命定义](https://databank.worldbank.org/metadataglossary/world-development-indicators/series/SP.DYN.LE00.IN)。逐地区、逐字段、实际年与数值出处见[1970-provenance.csv](evidence/v1.0.2/1970-provenance.csv)和data/provenance.json的dataInfo.eras.1970.provenance。

| 指标 | 有值地区数 |
| --- | ---: |
| 至少一项可用字段 | 177 |
| le | 176 |
| u5 | 150 |
| b / pop | 176 / 176 |
| urb | 177 |
| ter | 84 |
| tfr / gap | 176 / 176 |

PPP在1990年前按既定要求不填；农业就业、eys、gi、失业/死因等没有取得1970的可用值，维持当前字段回退；u5缺27地区、ter缺93地区等逐项缺失名单见[覆盖和缺项](evidence/v1.0.2/1970-coverage.json)。不能把177地区有字段当成全部指标齐全，也不是完整1970社会复原。中国1970实际补入le=56.824、u5=112.1‰，原值保留精度。

在正式解压包中通过出生选择弹窗选择1970，三次出生分别为印度1970（48.585）、印度尼西亚1970（53.254）、越南1970（54.93）。现在模式对照分别抽到中国、美国、俄罗斯；同种子会因年代出生权重不同抽到不同国家，不能当作全部同国比较。[实际结果](evidence/v1.0.2/creator/eras-results.json)，截图era-1970-*。1990/2050按钮可见；本轮没有分别玩完整局，标记**未验证完整局**。

## 繁体与四项检查

重新运行make-hant.py：595个单字、89个自动词条；原手工fixes完整保留。通过去除生成table后逐字比较9c58b37文件，确认fixes及转换逻辑未改变；另核对帕里莎、弗里德曼、范玉英、范德英、桑托索、几只蚂蟥等转换。没有改检查用例。

| 命令 | 结果 | 证据 |
| --- | --- | --- |
| node tools/check-engine.cjs | exit0，fails=[] | [engine.log](evidence/v1.0.2/engine.log) |
| node tools/check-server.cjs | exit0，fails=[] | [server.log](evidence/v1.0.2/server.log) |
| node tools/check-hant.cjs | exit0，ready=true，fails=[] | [hant.log](evidence/v1.0.2/hant.log) |
| node tools/ui-preview/render.cjs | exit0，成功出图，告警数组均为空 | [ui-preview.log](evidence/v1.0.2/ui-preview.log) |

四项全过后才构建；Creator CLI成功码36，经非空场景guard验证，类型检查exit0。构建/类型日志见同目录creator-build.log、editor-web.log、typecheck.log。预览使用既有本地TypeScript/sharp兼容命令，是cc-stub布局图；下方真实截图来自Creator正式构建，并不混用。

## 包内词表检查

出包脚本在写入每个文件时及ZIP写完后各检查一次；任一命中抛错并失败，不替换最终ZIP。检查UTF-8字面文本及\uXXXX转义形式，ASCII不区分大小写。

词表：`gov.tw`、`民国`、`113年`、`行政院`、`内政部`、`主计`、`卫生福利部`。

最终ZIP的**29个文件全部扫描，hits=[]**；CRC通过。[结果](evidence/v1.0.2/package-content-scan.json)。用七个词的字面与Unicode转义共14个注入样本验证，全部会被拒绝，干净样本可通过。[反例控制](evidence/v1.0.2/content-guard-controls.json)。这些注入样本只用于仓库QA，不进入游戏包。

## 真实构建画面

测试最终ZIP解压后的/game/入口，Chrome中运行真正Cocos引擎，不是stub。390×844用触控模拟，1440×900用鼠标。通过点击/拖动完成首页、出生选择、出生登记、至少三个抉择、16×/下个抉择加速至结局、看看别人的人生。Cocos状态和Label只读，没有调用Engine强制终局。首页和结局分段滚动截图，涵盖人生馆/相簿。

- mobile（hant）：CN-江苏，45次抉择，98岁结局，页面脚本错误0。回放1 / 10自动到2 / 10；上一幕/下一幕/关闭有效，关闭及回首页后等待均不再自弹。
- desktop（hans）：USA，36次抉择，90岁结局，页面脚本错误0。回放1 / 9自动到2 / 9；上一幕/下一幕/关闭有效，关闭及回首页后等待均不再自弹。

[完整结果](evidence/v1.0.2/creator/results.json)。实际人工看过：手机繁体首页、出生、人生、结局、回放；桌面首页、含1970的选择弹窗、两栏结局和人生馆/相簿；1970出生卡。所选画面未见明显重叠、文字越界或方框缺字，遮罩/滚动/弹层/触控能走完流程；不代表所有文案、字体与机型均通过。

### 发现的问题，按限制不改

- **出生页仍显示多位小数**：印度1970出生卡为48.585岁，江苏为79.32岁；0.3.6摘要已显示79.3岁。LifeApp.birth仍直接读取c.le，Claude的一位小数修复目前只覆盖摘要/死亡文案。本轮不改LifeApp.ts，交Claude处理。[1970出生图](evidence/v1.0.2/creator/era-1970-0-birth.png)。
- **公网人生馆仍失败**：两尺寸真实请求ERR_CONNECTION_CLOSED，画面提示现在连不上。公网列表/献花/随机人生未验证成功；check-server只证明本地原服务检查通过，不代表线上部署完成。

**未验证**：真实手机硬件、TapTap容器、Creator编辑器预览按钮入口、正式广告/分享、全部1970地区的完整局、1990/2050完整局、所有字体字符、回放未关时直接跳页面（当前UI没有这个路径）。已验的是Creator导出的真实Web构建与关闭回放后切首页，不冒充上述验证。

没有新增TapTap密钥，没有复制参考网站的代码、文案、数据表或画面；没有操作TapTap后台、部署服务器或提审。Release为构建附件预发布，不是TapTap上架状态。
