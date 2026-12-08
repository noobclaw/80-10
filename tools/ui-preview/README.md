# 画面预览（不需要 Cocos Creator）

`node tools/ui-preview/render.cjs [输出目录]` 用一个假的 `cc` 跑真正的 `LifeApp.ts`，把首页、出生、人生、结局、别人的人生几个画面各画成一张 PNG（手机 `m-*`、桌面 `d-*`），默认放在 `qa/evidence/ui/`。

- 看得准的：版面位置、有没有重叠、文字是否被压小（会在终端里列出来）、配色。
- 看不准的：字体、字宽是估的；遮罩、滚动、触摸、音频没有模拟。**上架前仍要在 Creator 里构建看一遍。**
- 需要本机有 `tsc` 和 `rsvg-convert`。联网画面用的是脚本里的假数据。
