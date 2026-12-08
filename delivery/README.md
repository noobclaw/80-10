# 80亿分之一 / 1/80 — V1.0.0 H5

目标：TapTap H5 小游戏；Cocos Creator 3.8.8 web-mobile 正式构建。不是 APK，也没有生成 TapTap 专有平台包。未操作 TapTap 后台、未提交审核。

- ZIP：[下载](https://github.com/noobclaw/80-10/releases/download/V1.0.0/1-80-V1.0.0-taptap-h5.zip)
- 大小：1374244 字节。
- SHA-256：`f741d39ceef582655df243e9acd28f0ed38fb92292b8d758fb78ff15d462e88d`。
- 解压后：`game/index.html`；全部文件路径ASCII。
- **数据指纹：`0.3.0.uqcl5y`**。包版本V1.0.0与规则/数据协议0.3.0是两个版本号。
- **服务器必须采用本目录的 Data.js**，不要重新生成另一份。其SHA-256为 `8ca2284795ed0e144dc6fca0ecfdd0a1ab6772d86fce03cf109fa0b1900e5a5f`。该文件与构建输入 assets/scripts/Data.js 字节一致。
- 规则文件使用本提交的 assets/scripts/Engine.js。除集合转数组的等价转译兼容修正外，没有修改规则和数值；server/未修改。

真实数据覆盖世界177地区、中国34地区。大陆31省六项基础指标齐全；u5等缺项明确为null及现有全国值回退，详见 qa/CHINA-DATA.md。数据缺失不等于真实值为0。

本地运行须通过HTTP服务，例如在解压目录运行 `python3 -m http.server 8080`，浏览器打开 `/game/`；不要直接双击index.html。

手机390×844与桌面1440×900均完成出生、至少三个抉择、16倍速/下一个抉择推进至结局。公网 `https://mgbtc.com/life-api` 本轮连接失败；同数据的本地独立服务通过接收与重演检查。部署配套服务器、恢复公网可用性仍是联网功能交付的前置条件，本次没有部署或更改服务器。

广告位和分享模板ID为空，广告/“发给好友”入口按预期不显示。尚未在TapTap容器或实际手机上验收。
