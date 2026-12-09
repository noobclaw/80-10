# Codex 任务：构建并上传 TapTap H5 包

> **先做 `qa/CODEX-TASK-v1.0.1-data.md`（繁体对照表、别的年代的数据），再构建。**
>
> **注意（2026-12-08 晚）**：规则版本现在是 0.3.5，数据指纹以 `node -e "console.log(require('./assets/scripts/Engine.js').dataTag())"` 的输出为准（数据未再改动时是 `0.3.5.1tl0b3q`）；下面凡是写 0.3.2 的地方都按这个读。
> **V1.0.1（2026-12-08）**：规则版本升到 0.3.2（高龄死亡率、「不出现战乱」选项、今日主题、相簿、更多日常事件，人生码多两位），首页加了模式切换和说明区，服务端多了 `/lives/random`。数据不用重新生成，直接用 `delivery/Data.js`；预期数据指纹 `0.3.2.uqcl5y`。请按下面第 2、3 步重新构建，版本号 `V1.0.1`，桌面首页整个重排了，结局页在桌面是左右两栏；新增线描场景、追思馆卡片、统计表、相簿。请把手机和桌面的首页、按「出生」后的选择弹窗、人生页、结局页（含人生馆）都截全。

仓库 `noobclaw/80-10`，分支 `claude/core-rules`（最新提交以 `git log -1` 为准）。Claude 这边没有 Cocos Creator，以下几步只有你能做。

## 1. 生成真实数据（必须先做）

```
python tools/generate_data.py --worldbank        # 世界各国；中国各省按 qa/CODEX-TASK-china-data.md
node tools/check-engine.cjs                      # 必须 fails: []
node -e "console.log(require('./assets/scripts/Engine.js').dataTag())"
```

把最后一行打印的数据指纹写进交付说明。**服务器要用同一份 `assets/scripts/Data.js`**，所以请把这份 `Data.js` 作为构建产物一起交上来（它在 .gitignore 里，放到 `delivery/` 用 `git add -f`）。

## 2. 在 Cocos Creator 3.8.8 里构建 web-mobile

- 构建前先跑 `node tools/ui-preview/render.cjs`，确认能出图（这是不用引擎的版面预览）。
- 构建后在真机尺寸（390×844）和桌面（1440×900）各走一遍：首页 → 出生 → 人生（做 3 个抉择）→ 加速到结局 → 「看看别人的人生」。截图放 `qa/evidence/creator/`。
- 重点看 Claude 没法验证的地方：遮罩与滚动、触摸、字体、人生线（`lifeline`）的位置、结局卡文字有没有溢出、弹窗层级。发现问题写进 `qa/TEST-build.md`，功能性的可以直接修，**配色和版面不要改**。

## 3. 打成 TapTap H5 小游戏包

- zip 解压后只有一个顶层文件夹，`index.html` 在里面，文件名全 ASCII。
- 包里不要带 `server/`、`tools/`、`qa/`、`docs/`。
- 版本号 `V1.0.0`。把 zip 放到 GitHub Release（或 Actions 产物），在 `qa/TEST-build.md` 里写下载地址、大小、SHA-256。

## 4. 不要做的

- 不提交审核、不动 TapTap 后台。
- 不改 `Engine.js` 的规则和数值；不改 `server/`。
- 广告位 ID、分享模板 ID 现在都是空的，按钮会自动隐藏，属于预期。
