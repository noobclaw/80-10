# 给 Codex 的测试任务：规则 0.2.0

仓库 `noobclaw/80-10`，分支 `claude/core-rules`。Claude 重写了规则层（`assets/scripts/Engine.js`），只在 Node 里验过规则；没有 Cocos Creator，界面和真实数据都没跑过。请在本机验证，结果提交回同一分支。

规则说明见 `README.md` 的「规则模型」一节。

## 要做的

1. **规则检查**：`node tools/check-engine.cjs`，`fails` 应为空。
2. **生成真实数据**：`python3 tools/generate_data.py --worldbank`。记录：
   - 生成了多少个地区；
   - 11 个可选指标哪些抓到、哪些失败（看 `Data.js` 里 `dataInfo.assumptions.optionalFailed`）：
     `SE.SCH.LIFE`、`SL.UEM.TOTL.ZS`、`SH.IMM.IDPT`、`SL.TLF.0714.ZS`、`SP.POP.BRTH.MF`、`SH.DTH.COMM.ZS`、`SH.DTH.NCOM.ZS`、`SH.DTH.INJR.ZS`、`VC.BTL.DETH`、`SM.POP.REFG.OR`、`SM.POP.NETM`；
   - `untranslatedNames` 列出了哪些没有中文名的地区；
   - 抽查 10 个地区（含中国、印度、尼日利亚、日本、美国、叙利亚、阿富汗）的 `le`、`u5`、`eys`、`conf`、`mig` 是否合理；
   - `conf` 大于 0 的地区，列出前 15 名。
3. **用真实数据跑规则统计**：写一个临时脚本，对出生数前 20 的地区各跑 2,000 段自动人生（参考 `tools/check-engine.cjs` 里的 `live()`），输出每个地区的：
   - 平均寿命 对比 `le`；5岁前死亡 对比 `u5`；平均上学年数 对比 `eys`；
   - 遇到战乱、当过难民、出国、再婚的比例；
   - 前 5 个死因。
   平均寿命偏离 `le` 超过 4 岁的地区标出来。
4. **Creator 3.8.8**：
   - `python3 tools/editor.py typecheck`
   - `python3 tools/editor.py web`
   - `python3 tools/serve.py` 后跑 `node tools/check-browser.cjs`
   记录每一步的结果和报错全文。
5. **手动走三局**（手机尺寸）：一局低收入地区、一局中国、一局高收入地区。截图：
   - 出生登记；
   - 人生页（「今年的重心」下面要能看到代价提示）；
   - 一个抉择弹窗；
   - 一条句末带来源标注的记录；
   - 「在同一秒出生的人们」的近况；
   - 结局页（应显示出生地；出过国的显示「出生地 → 现居地」；以及死因）。
   检查文字有没有溢出、截断、`undefined`。
6. **写报告**：`qa/TEST-0.2.0.md`，每项写「通过／不通过／没跑」，附数字和截图文件名；截图放 `qa/evidence/`。连同临时脚本一起提交并推到 `claude/core-rules`。

## 规矩

- 不要提交 `assets/scripts/Data.js` 和 `data-cache/`。
- 发现的问题只记录，**不要改 `Engine.js` 的规则和数值**。
- 界面的报错如果是一行能修的类型问题可以修，并在报告里写明改了什么。
- 提交信息用英文。
