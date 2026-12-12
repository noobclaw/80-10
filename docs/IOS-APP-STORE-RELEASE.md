# 80亿分之一 · iOS 上架手册

核对日期为 2026-12-12。工程使用 Cocos Creator 3.8.8，脚本默认导出名 OneLife、版本 1.2.0、构建号 1、最低 iOS 15，竖屏。仓库的 package.json 和其他平台的版本保持原样。

## 1. 本地准备与导出

- [ ] 安装完整 Xcode 和 iOS SDK，首次打开完成组件安装、许可确认，登录 Apple Developer 账号。按 [Apple 上传要求](https://developer.apple.com/support/upcoming-requirements/) 使用 Xcode 26 或更高版本和符合提交日要求的 SDK。部署目标 iOS 15 由 StoreKit 2 决定。
- [ ] 准备 Node.js 20+、Python 3.9+、Creator 3.8.8，以及已验收的本地 Data.js 和元数据。不要为导出重新生成数据。以下命令从仓库根执行。若 xcode-select 仍指向 CommandLineTools，先切换开发者目录。

```sh
sudo xcode-select --switch /Applications/Xcode.app/Contents/Developer
xcodebuild -version
xcrun --sdk iphoneos --show-sdk-path
# 本机默认终端找不到 node 时，可复用已安装的 Node 24
if ! command -v node >/dev/null; then
  export PATH="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:$PATH"
fi
node -v
node qa/check-ios.cjs
python3 tools/editor.py ios
```

- [ ] 非默认编辑器路径可用 `--editor /path/CocosCreator.app`。正式包先在 Certificates, Identifiers & Profiles 注册显式 App ID，将环境变量 `IOS_BUNDLE_ID` 设为正式 ID，覆盖占位 `com.noobclaw.onelife`。可设 `IOS_VERSION` 和 `IOS_BUILD`，每次上传递增构建号。确认 ID 与签名、App Store Connect、AdMob 一致。
- [ ] 使用脚本打印的 `build/ios-*/build/ios/proj/OneLife.xcodeproj`。每次导出使用新目录，保留整个工作区，CMake 有绝对路径。不要在仓库根直接点 Creator 的 iOS 构建，根目录 native 只保存自有增量。脚本复制原厂模板，接入 AppDelegate、Swift、ObjC++、资源和标识，并检查 Launch.scene 和目标文件。仅有 data 或 cfg.cmake 时不可归档。失败检查本次工作区的 creator.log，不公开上传日志。
- [ ] 打开 OneLife-mobile，选择 Team、自动签名，在 Signing & Capabilities 核实 In-App Purchase。检查部署目标、竖屏、Release、AppIcon、隐私清单的 Copy Bundle Resources 和三个编译源。用真机运行，核对启动、刘海安全区和 iPad 适配。重新导出后需重新检查签名和手动添加的包。

## 2. 原生接线与复验

AppDelegate 在启动 Cocos 主循环前调用 OneLifeBridge.install，退出前 shutdown。Swift 在启动时注册 [Transaction.updates](https://developer.apple.com/documentation/storekit/transaction/updates)。LifeApp 只在 iOS 原生安装 IOSBridge，由 [JsbBridgeWrapper](https://docs.cocos.com/creator/3.8/manual/en/advanced-topics/jsb-bridge-wrapper.html) 分发 JSON。收到 OneLife.ready 后，Swift 用 [currentEntitlements](https://developer.apple.com/documentation/storekit/transaction/currententitlements) 同步权益。只有主动恢复才调用 AppStore.sync。

| 接口 | 约定 |
| --- | --- |
| `__nativeStore.request`、`__nativeAds.request` | JSON 字符串进，Promise 返回 JSON 字符串。OneLife.request 另包 id、channel（store 或 ads）、payload。OneLife.reply 按 id 回传 payload。超时分别为 120 和 180 秒。 |
| products | productIds 数组，返回 products 中的 id 和 displayPrice。 |
| purchase / restore | productId，成功需 status=success、verified=true 和匹配的 productId。其余为 cancelled、pending、empty 或 failed。仅恢复 life_pro。 |
| OneLife.entitlement | productId=life_pro、verified=true、布尔 active。无有效权益或已撤销时清除 Pro。 |
| showRewarded | 只有 SDK 发出奖励且广告正常关闭才返回 rewarded=true。OneLife.ads 通知 available 和 privacyRequired，OneLife.privacy 打开隐私选项。 |

## 3. 可选 AdMob

- [ ] 默认不装广告 SDK，广告入口隐藏，Pro 权益独立可用。启用前在 AdMob 创建应用、激励单元及隐私消息。按 [Google 快速指南](https://developers.google.com/admob/ios/quick-start) 在仓库外准备 XML plist，包含字符串 GADApplicationIdentifier、OneLifeRewardedUnitID 和完整 SKAdNetworkItems 数组。导出前设置 `IOS_ADMOB_PLIST` 为该文件路径。测试使用 [Google 激励测试单元](https://developers.google.com/admob/ios/rewarded) `ca-app-pub-3940256099942544/1712485313`。不要点生产广告测试。
- [ ] 在 Xcode 的 File → Add Package Dependencies 添加 [GoogleMobileAds](https://github.com/googleads/swift-package-manager-google-mobile-ads)，选择 13.x，链接到 OneLife-mobile。确认其 [UMP 依赖](https://github.com/googleads/swift-package-manager-google-user-messaging-platform) 的 UserMessagingPlatform 模块可导入。不要在未配置 App ID 的工程中链接 SDK。缺少任一模块时不提供广告。
- [ ] 联网用户主动点广告时更新同意状态，按 [UMP 指南](https://developers.google.com/admob/ios/privacy) 完成必要表单，canRequestAds 为真后才初始化和请求非个性化广告。检查首页 AdMob 隐私入口、离线、拒绝、提前关闭、无填充、超时和重复点击。上架前换正式单元、复核隐私文案与 SDK 数据行为。

## 4. App Store Connect 和内购

- [ ] 在 Business 完成付费协议、税务和收款资料。在 Apps 新建 iOS 游戏，选正式 Bundle ID，填 SKU、主语言、名称和销售地区。进入 Monetization → In-App Purchases，按下表建商品，补本地化名称、描述、价格地区、审核截图和购买入口说明。UI 显示 StoreKit 的当地价格。

| Product ID | 类型 | 美国基准价 | 权益 |
| --- | --- | ---: | --- |
| life_pro | Non-Consumable | $3.99 | 一次买断，解锁年代、午夜蓝、免广告和无限悔一步，可恢复 |
| tip_coffee | Consumable | $1.99 | 自愿打赏，可重复，无解锁 |
| tip_meal | Consumable | $4.99 | 自愿打赏，可重复，无解锁 |

- [ ] 由 Account Holder 核对所有关联开发者账户及上一日历年合计收益。新开发者或符合不超过 100 万美元等条件者申请 [App Store Small Business Program](https://developer.apple.com/app-store/small-business-program/)。获批生效后，适用付费 App 和内购佣金为 15%，当年超过门槛后后续销售适用标准费率。

## 5. 分级、隐私和审核风险

- [ ] 在 App Information → Age Ratings 如实填写疾病、死亡、战争、心理健康、广告、内购及玩家分享等内容和频率。核对 [Apple 分级表](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions/) 的新系统 16+ 与旧系统 17+ 档位，按实际问卷和地区结果核定。若问卷低于产品年龄限制，可按后台允许的选项上调，不能承诺固定分级。
- [ ] 用 Xcode Organizer 生成隐私报告，检查 App 与 SDK 合并清单。随包清单声明不跟踪、UserDefaults 使用 CA92.1。依 [Required Reason API](https://developer.apple.com/documentation/bundleresources/describing-use-of-required-reason-api) 核查最终二进制涉及的其他 API 和用途，不照抄理由。
- [ ] 填写可访问的隐私政策和支持网址。在 [App Privacy](https://developer.apple.com/app-store/app-privacy-details/) 核实人生码、会话标识、网络地址、购买信息及 [广告 SDK 数据](https://developers.google.com/admob/ios/privacy/data-disclosure) 的用途、保留、关联与跟踪。现有游戏内说明须与实际构建一致。非个性化广告本身不能证明不跟踪。若存在跨应用跟踪，先暂停提审，整改 SDK 或另行完成 ATT、清单、文案与问卷调整。
- [ ] 阶段 B 的举报和屏蔽仅本地生效。若开放玩家分享，按 [审核指南 1.2](https://developer.apple.com/app-store/review/guidelines/#user-generated-content) 核实过滤、能送达的举报和及时响应、屏蔽滥用用户及联系渠道。对适用功能补齐机制或在提审包关闭相关入口后再送审。

## 6. TestFlight 与提交

- [ ] Product → Archive，检查包内 PrivacyInfo.xcprivacy、AppIcon、版本和签名。Organizer 中 Validate App → Distribute App → App Store Connect → Upload。处理完成后如实回答加密出口合规问题，在 TestFlight 选择构建和内部测试组。外部测试按要求通过 Beta App Review。
- [ ] 真机沙盒检查七语、当地价格、取消和待批准、打赏重复购买且不解锁、买断后重启和重装恢复、无购买恢复、退款撤权、离线和切换账号。验证 Pro 不请求广告、普通用户仅完整观看发一次奖励。记录系统、设备、版本和结果。退款或待批准等难复现路径可辅以 Xcode StoreKit Testing，单列测试环境。
- [ ] 填商店截图、简介、分类、版权、服务联系信息、审核路径及测试说明，选择已验证构建。按 [首次内购提审规则](https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/submit-an-in-app-purchase/) 把三个商品和新 App 版本加入同一份审核草稿，确认均为可提交状态，选择发布方式，最后 Submit for Review，核实 App 与商品审核状态。
