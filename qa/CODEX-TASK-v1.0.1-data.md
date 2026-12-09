# Codex 任务：繁体对照表、别的年代的数据、回放实机验证（接在 CODEX-TASK-build.md 之前做）

分支 `claude/core-rules`。这三件 Claude 那边做不了（不能装包、不能访问世界银行、没有引擎），机制都已经写好并测过，只差数据和实机。

## 1. 繁体中文对照表

```
pip install opencc-python-reimplemented
python tools/make-hant.py
node tools/check-hant.cjs        # 必须 fails: []
```

- 生成后 `assets/scripts/Hant.js` 的 `complete` 会变成 `true`，游戏右上角的「◐ 简体中文」就能切到繁体。
- 人工把 `phrases` 扫一遍，明显转错的直接改表里的值；`check-hant.cjs` 里的用例不过就补词。
- 在 Creator 里切到繁体，把首页、出生、人生、结局各截一张，看有没有缺字（方框）。有缺字说明字体不含该繁体字，记进报告。

## 2. 别的年代（过去和未来的世界）

引擎支持 `Data.eras = { "1960": { "CHN": { le, u5, ppp, b, pop, eys, … } }, … }`：某个年代有数据时，按下「出生」会多出一排年代按钮，那个年代出生的人用当年的数字（只在世界模式）。没有这份数据时按钮不出现。

请在 `tools/generate_data.py` 里加 `--eras 1960 1990 2050`：

- 过去：世界银行同一批指标取那一年（或最近 ±2 年）的值。至少要有 `le`（SP.DYN.LE00.IN）、`u5`（SH.DYN.MORT）、`b`（出生数 = 粗出生率 × 人口）、`pop`；`ppp` 1990 年以前没有，就不写这个字段（引擎会沿用现在的值，这一点要在 `dataInfo.eras` 里注明）。
- 未来：用世界银行「Population estimates and projections」里的预测值；查不到某项就不写。**不要自己外推。**
- 每个年代每个地区只写查得到的字段，查不到的整个地区可以缺。
- 数据写进 `assets/scripts/Data.js` 的 `eras`，并在 `dataInfo.eras` 里写明年份、来源、缺哪些字段。
- 生成后跑 `node tools/check-engine.cjs`，并手动出生几次 1960 年的人生，确认平均寿命明显低于现在。把新的数据指纹（`dataTag()`）写进交付说明，`delivery/Data.js` 一并更新。

## 3. 回放（结局页「▷ 回放这一生」）

Claude 只在预览工具里看过静态的一幕。请在 Creator 里确认：自动翻到下一幕（约 3 秒一幕）、上一幕 / 下一幕 / 关闭都能点、关掉以后不会再自己弹出来、切到别的页面时回放停止。

## 报告

写进 `qa/TEST-v1.0.1.md`：繁体对照表的单字数和词数、缺字情况；各年代覆盖了多少地区、缺哪些字段、数据指纹；回放的实测结果。


## 追加（2026-12-08 晚）

- 台湾的城镇人口比例（`urb`）和务农比例（`agr`）现在填的是大陆全国值。请从当地统计部门的公开数据取数，写进 `data/china/provinces.json` 并注明出处；补上之后删掉 `Engine.js` 里的 `REGION_FILL`。香港、澳门、台湾的失业率、高等教育入学率、死因构成、人均 GDP、5 岁前死亡率同样是全国值，能取到当地数字的一并补上。
- 核对各国 `conf`（冲突强度）：苏丹 0.226 而以色列、乌克兰、黎巴嫩为 1，巴勒斯坦缺值（规则里暂时按 1 处理，见 `CONF_FILL`）。
