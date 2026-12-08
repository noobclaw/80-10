# TapTap（中国大陆）接入记录

- 厂商：星屿游戏。游戏：80亿分之一，应用编号 `1142523`，2026-12-08 建立，状态「待提审」。
- 发布计划：正式上线、Android + iOS、需要联网、无内购、非 IP/代理发行、未接入 AI 生成。
- 应用配置已开启（2026-12-08，隐私协议由账号持有人签署）。
  - Client ID：`44azuls6pmmg67t10m`
  - MiniApp ID：`tapmcuwa8asc5mka7j`
  - Client Token、Server Secret、Client Public Key、MiniApp Secret 只在后台看，**不要写进仓库**。
- TapTap 好友服务已开启。页面上目前只有「邀请上线 / 邀请组队」两种固定场景链接，没有看到自定义分享模板的入口。
  小游戏用的 `tap.showShareboard({templateId, sceneParam})` 需要模板 ID，入口在哪还没找到（可能要先上传小游戏包、条目转成小游戏形态后才出现）。
- 待办：图标、包体（H5 小游戏包）、小游戏备案、分享模板 ID（填到 `Platform.setTapTemplate`）、广告位 ID（填到 `Ads.setUnit`）。
