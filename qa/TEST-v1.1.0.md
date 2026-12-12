# V1.1.0 本地实施与验收

日期：2026-12-11；分支 claude/core-rules；Cocos Creator 3.8.8。未 commit/push、未发 Release、未操作 TapTap 后台或云端存档。保留开工前 art/、qa/evidence/build/release-probe.png、settings/v2/packages/cocos-service.json。

## 完成内容

- 出生、手机/桌面游玩、结局顶部固定「‹ 首页」。游玩返回时暂停并保存；出生登记返回首页、重载后保持同一人生。
- 1.5秒宣纸地图落点，8次位置展示后定格，支持跳过且迟到回调不重开。中国候选限制为中国地区。坐标为代表城市示意，非玩家精确住址；世界代表坐标来自已有WDI国家元数据，省级代表坐标为省会/代表城市，仅用于展示。
- 人生地图直接用 years 着色，39/40/65/66阈值、当前岁描边、未来空白与图例通过检查。
- 本机随想按 s.id 分隔，最多60个Unicode字符，存储失败有提示；手机菜单、桌面工具栏、全部reflect回顾共用入口。Engine.js、lifeCode格式及服务端未改；随想不附加到人生状态，不向网络上传。
- 结局便签展示与750px离屏Canvas长图：纸纹、双框、姓名、生卒死因、寿命轴/预期、摘要、幸福柱图、随想与朱砂印章。真实Chrome完成PNG下载；非浏览器、Canvas异常与不支持下载/预览均有提示兜底。
- Scene.js增加程序化像素屋瓦、窗格高光、树叶、衣褶、发饰/表情及前景草花；保留place/home/land和年龄分支，无新增位图包袱。27,216种组合的尺寸/数值/确定性检查通过；不表示逐张审美验收。
- Platform.js按官方文件系统+CloudSaveManager接口提供可选 cloudSave/cloudLoad，上传间隔至少60秒、5秒超时、失败返回null；快照约定为 {code,age,paused}，白名单排除自由文字。桥接未自动连接到生命周期、不自动上传或覆盖进度。openForum/requestReview仅检测宿主对应API，意见反馈无API时保留弹窗；宿主模拟测试通过，TapTap真实容器尚未验收。
- 版本和更新说明1.1.0，重生成繁体表（含新模块文字），手工fixes逐字保持。

## 检查与交付

| 检查 | 结果 | 证据 |
| --- | --- | --- |
| check-engine | fails: [] | evidence/v1.1.0/engine.log |
| check-server | fails: [] | evidence/v1.1.0/server.log |
| check-hant | ready: true, fails: [] | evidence/v1.1.0/hant.log |
| ui-preview/render | 26幅预览，0告警 | evidence/v1.1.0/ui-preview.log |
| editor.py typecheck | exit 0 | evidence/v1.1.0/typecheck.log |
| Creator正式构建 | debug=false/sourceMaps=false，有效非空场景，成功码36经guard转0 | evidence/v1.1.0/creator-build.log |
| 运行时数据归档 | 白名单、逐字节同步、旧出处保留检查通过 | evidence/v1.1.0/runtime-data.json |
| 专项回归 | fails: []，场景矩阵27,216种，平台模拟/节流/文字隔离/阈值/繁体fixes | evidence/v1.1.0/features.json |
| 最终ZIP全文件七词扫描 | 29个文件，hits: []，含Unicode转义检查 | evidence/v1.1.0/package-content-scan.json |

检查使用本机已安装Node、Creator TypeScript及原有临时tsc/rsvg兼容包装（sharp光栅化）、OpenCC临时venv；没有削弱检查断言。Creator原始退出日志有worker SIGTERM以及macOS MachPort进程清理诊断，原样保存在 creator-full-build.log；不将其冒充零诊断日志。发布业务构建通过，预览0告警，浏览器页面错误为0，运行日志告警见下。

- dataTag：`0.3.6.1welms2` → **`0.3.6.jm84t9`**，因6个分省u5值接入而变化；旧标签人生码仍按现有引擎拒绝不匹配数据，未改兼容规则。
- 两份Data.js逐字节一致，152629字节；运行时仅允许字段，不含出处明细，出处保留在data目录。
- ZIP完整路径：`/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/delivery/1-80-V1.1.0-taptap-h5.zip`
- ZIP大小：**1428086字节**，≤2,200,000字节。
- SHA-256：`0edc6f35b5e582f118f11abe995107c7b62dbcfb352b1c558997e154f0f2e8f4`
- 顶层仅game/，入口game/index.html，ASCII路径，无.map，CRC通过。manifest中的releaseURL只是预期地址，未发布。

## 最终ZIP真实Chrome验收

使用解压最终ZIP的本机HTTP服务，真实Google Chrome headless；手机390×844触摸、桌面1440×900鼠标。流程全部经真实按钮/输入/拖动，Cocos状态只读；没有强制年龄或终局。网络关闭且测试额外拦截公网请求，未向线上写入任何数据。

- mobile：CN-江苏，98岁结局，16次抉择输入；出生/游玩/结局回首页与重载保持、动画自动结束/跳过、菜单及5岁回顾记想法、热力地图、0/15/30/50/70阶段场景、结局便签和PNG下载通过。页面错误0，console warning/error记录0。
- desktop：USA，90岁结局，13次抉择输入；出生/游玩/结局回首页与重载保持、动画自动结束/跳过、菜单及5岁回顾记想法、热力地图、0/15/30/50/70阶段场景、结局便签和PNG下载通过。页面错误0，console warning/error记录0。

已肉眼检查手机出生/落点/热力地图/结局随想/导出长图、桌面游玩与结局等关键样张。未验收真实手机硬件、TapTap登录/云端/社区评价、受限宿主下载；平台仅离线模拟。研究未宣称已穷尽所有省级资料；不可核实字段保持null，不填估计值。

关键完整路径：

- 导出样张：`/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.1.0/exported-ending-card.png`
- 桌面导出样张：`/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.1.0/exported-ending-card-desktop.png`
- 手机落点：`/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.1.0/creator/mobile-02-landing.png`
- 手机热力图：`/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.1.0/creator/mobile-06-heatmap-late.png`
- 手机输入：`/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.1.0/creator/mobile-05-thought-input.png`
- 手机结局便签：`/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.1.0/creator/mobile-07-ending-thoughts.png`
- 桌面场景：`/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.1.0/creator/desktop-04-scene-50.png`
- 桌面结局：`/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.1.0/creator/desktop-07-result.png`
- 全部32张截图完整路径和SHA-256：`/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.1.0/screenshot-paths.txt`、`/Users/taogege/Documents/ChatGPT/noobclaw/projects/80-10-core-rules/qa/evidence/v1.1.0/screenshot-manifest.json`。

## 分省数据核查

补入北京1.72‰（2024）、浙江2.10‰（2024）、山东3.14‰（2024）、安徽2.84‰（2024）、江苏3.69‰（2020）、重庆2.91‰（2025）；不同年份明确保留，不当作同年横向排名。台湾既有2024年5.3‰保持。出处和2026-12-11取数日期均写入provinces与provenance。

- 北京：[卫健统计公报](https://wjw.beijing.gov.cn/sjfb/bjstjgb/bjstjgb2024/202505/t20250530_4103360.html)，常住人口年报初步数据。
- 浙江：[国家卫健委发布会政府转载](https://www.gdwc.gov.cn/zjwcwsj/gkmlpt/content/2/2051/post_2051659.html)，省卫健委负责人发布全省实绩。
- 山东：[省政府发布会市卫健委转载](https://ws.zibo.gov.cn/art/2025/4/24/art_812_2909831.html)。
- 安徽：[市卫健委转载全省成果](https://amr.xuancheng.gov.cn/News/show/1696243.html)，采用后续官方2.84，未采用初期新闻3.5。
- 江苏：[省政府规划](https://www.js.gov.cn/art/2021/12/14/art_46144_10191305.html)，引用2020年实绩3.69，不取2025年规划目标5。
- 重庆：[市统计局2026-06-01报告](https://tjj.cq.gov.cn/zwgk_233/fdzdgknr/tjxx/sjjd_55469/202606/t20260601_15716970.html)，2025年实绩。
- outflow2020：[七普公报](https://www.stats.gov.cn/sj/pcsj/rkpc/7rp/zk/html/fu03g.pdf)给全国跨省流动人数；[江西官方](https://www.lps.gov.cn/zfxxgk/zfxxgkml/fdzdgknr_15921/zdly/tjxx/t1067096.shtml)有流出633.97万人，但本字段分母不明确，保持null；不能用流入或农民工流动率替代。
- gaokaoBachelor：检索到的分省汇总为二手、计划或高校招生数，未核实统一参考/报考分母的官方比例，保留null。普查大学教育比例不能替代本科录取率。
- 港澳台：保留现有可核实人口、出生、分性别寿命等字段与原出处，不把港澳婴儿死亡率当u5，不把教育构成和当地币种家庭收入换成大陆平均教育年限/城乡收入；大陆流动/高考两字段也不强套。

逐地区保留缺口（“未核实”不代表官方永久不公开）：

| 地区 | u5（‰） | outflow2020 | gaokaoBachelor |
| --- | --- | --- | --- |
| 北京 | 已核实 1.72 | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 天津 | null（本轮未核实省级实绩） | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 河北 | null（本轮未核实省级实绩） | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 山西 | null（本轮未核实省级实绩） | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 内蒙古 | null（本轮未核实省级实绩） | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 辽宁 | null（本轮未核实省级实绩） | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 吉林 | null（本轮未核实省级实绩） | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 黑龙江 | null（本轮未核实省级实绩） | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 上海 | null（本轮未核实省级实绩） | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 江苏 | 已核实 3.69 | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 浙江 | 已核实 2.1 | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 安徽 | 已核实 2.84 | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 福建 | null（本轮未核实省级实绩） | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 江西 | null（本轮未核实省级实绩） | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 山东 | 已核实 3.14 | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 河南 | null（本轮未核实省级实绩） | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 湖北 | null（本轮未核实省级实绩） | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 湖南 | null（本轮未核实省级实绩） | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 广东 | null（本轮未核实省级实绩） | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 广西 | null（本轮未核实省级实绩） | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 海南 | null（本轮未核实省级实绩） | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 重庆 | 已核实 2.91 | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 四川 | null（本轮未核实省级实绩） | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 贵州 | null（本轮未核实省级实绩） | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 云南 | null（本轮未核实省级实绩） | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 西藏 | null（本轮未核实省级实绩） | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 陕西 | null（本轮未核实省级实绩） | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 甘肃 | null（本轮未核实省级实绩） | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 青海 | null（本轮未核实省级实绩） | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 宁夏 | null（本轮未核实省级实绩） | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 新疆 | null（本轮未核实省级实绩） | null（无统一分母的官方比例） | null（未核实统一考试口径） |
| 香港 | null（本轮未核实省级实绩） | null（不强套大陆跨省口径） | null（不强套大陆高考口径） |
| 澳门 | null（本轮未核实省级实绩） | null（不强套大陆跨省口径） | null（不强套大陆高考口径） |
| 台湾 | 已核实 5.3 | null（不强套大陆跨省口径） | null（不强套大陆高考口径） |

## 改动文件

- `README.md`
- `assets/scripts/Hant.js`
- `assets/scripts/LifeApp.ts`
- `assets/scripts/Platform.js`
- `assets/scripts/Scene.js`
- `data/china/provinces.json`
- `data/provenance.json`
- `delivery/Data.js`
- `delivery/build-manifest.json`
- `package.json`
- `tools/make-hant.py`
- `tools/package-taptap.py`
- `tools/ui-preview/render.cjs`
- `assets/scripts/BirthPoints.js`
- `assets/scripts/BirthPoints.js.meta`
- `assets/scripts/Moments.js`
- `assets/scripts/Moments.js.meta`
- `qa/check-v1.1.0.cjs`
- `qa/check-v1.1.0-build.cjs`
- `qa/TEST-v1.1.0.md`
- `qa/evidence/v1.1.0/`
- `delivery/1-80-V1.1.0-taptap-h5.zip`
- `assets/scripts/Data.js（原有忽略规则）`
