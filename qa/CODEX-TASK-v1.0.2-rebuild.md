# Codex 任务：V1.0.2 重新出包

V1.0.1（提交 8d77d27）已由 Claude 复核：包结构、校验值、四项检查、数据出处都对得上。下面几处要改，改完按 `qa/CODEX-TASK-build.md` 重新出包，版本号 **V1.0.2**。

## Claude 已经改好的（不用你动，出包时带上即可）

- 规则版本 0.3.6：姓氏去掉「于」「余」（转繁体会变成「於」「餘」）；给人看的预期寿命只留一位小数（原来会显示 33.419 岁）。
- `assets/scripts/Hant.js` 加了一段手工补词 `fixes`（音译人名里的「里、托、范」，量词「隻」）。`tools/make-hant.py` 只替换 `const table = {...};`，重跑不会冲掉它；重跑后请确认 `fixes` 还在。

## 要你做的

1. **运行时的 Data.js 不带出处明细。** 现在 `chinaInfo.sources`、`dataInfo.sources`、`dataInfo.eras.provenance` 和各条来源网址都被打进了游戏包（Data.js 从 159 KB 涨到 1.84 MB），其中有台湾当地机构名称和「113年」这类纪年写法。游戏里并不显示这些内容，但它们不该随包发到中国大陆的平台上。
   - 出处明细全部留在仓库：`data/china/provinces.json`、`qa/evidence/`，另存一份 `data/provenance.json`。
   - 运行时 `Data.js` 只保留游戏实际读取的字段：`countries`、`china`、`cities`、`eras`（数值本身）、`dataInfo.kind`、`dataInfo.attribution`、`chinaInfo.note`。先 grep `Engine.js`、`LifeApp.ts`、`server/index.cjs` 确认没有别处读取被删的字段。
   - 出包脚本加一道检查：包内任何文件出现 `gov.tw`、`民国`、`113年`、`行政院`、`内政部`、`主计`、`卫生福利部` 就让出包失败。
2. **年代选项。** 等所有者决定后再动（Claude 会另行通知）：是否把 1960 换成 1970，或首版先不放年代。没接到通知就保持现状。
3. 重新生成繁体表（文字有变动），跑四项检查，全过后用 Creator 3.8.8 出 web-mobile 包，照旧打成只有一个顶层目录 `game/` 的 zip，作为 Release `V1.0.2` 的附件上传。

## 限制（和上次相同）

- 除本文件点名的地方外，不改 `Engine.js` 的规则和文字，不改 `LifeApp.ts`；发现问题写进回报。
- 不把任何 TapTap 密钥写进仓库或包里；不抄 1in8b.life 的任何内容。
- 提交信息用英文，推送前先 fetch 并 rebase，不强推。

## 回报

提交号、Release 链接、zip 大小和 SHA-256、`dataTag()` 的输出、Data.js 的新大小、四项检查结果、敏感词扫描结果、在真实构建里看过哪些画面。
