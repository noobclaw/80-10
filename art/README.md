# 美术

2026-12-08 起美术由 Claude 负责，不再走 `docs/ART-BRIEF.md` 里交给 Codex 的流程（那份文件只留作 `sceneModel` 字段说明）。

## 做法

- **不用图片。** 场景全部由 `assets/scripts/Scene.js` 用矩形、圆、椭圆、多边形画出来，包体不增加。
- `Scene.paint(model, 高度, 种子)` 吃 `Engine.sceneModel(s)` 的结果，按「天空 → 远景（地貌）→ 地面 → 房屋或场所 → 人物」五层出图。同一个人的种子不变，云和楼的位置不会每年跳。
- 人物是藏青剪影加一件有颜色的衣服，不画五官和肤色；玩家自己永远是柿子橙那件，身高、发型、白发、拐杖随年龄变。
- 配色：雾蓝底 `#EEF1F6`、白卡片、藏青字 `#27304A`、柿子橙 `#E0663A`，界面和场景共用。

## 覆盖

- 地貌 17 种（中国模式各省的 `land`）；世界模式按城市 / 乡村两种。
- 住处 9 种、场所 14 种，`sceneModel` 给得出的组合都有画面。
- 天色随人生阶段变：出生是清晨，晚年是黄昏，战乱是灰，告别是夜。

## 怎么检查

```
node tools/scene-preview.cjs /tmp/scenes.svg && rsvg-convert /tmp/scenes.svg -o art/evidence/scenes.png
```

`art/evidence/scenes.png` 是 26 个典型画面的总览。游戏内的效果要在 Cocos Creator 里构建后看（这一步还没人做过）。
