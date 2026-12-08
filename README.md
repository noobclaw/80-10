# 80-10

Cocos Creator **3.8.8** 人生模拟游戏开发工程，当前版本 **0.1.0**。

目前可运行出生登记、年度推进、暂停与倍速、年度重心、有限抉择、终局和本地记录。使用 Cocos 原生 UI 与 Graphics；手机采用紧凑工具条、像素场景、横向状态条和人生记录布局。

**当前为开发起步版，不代表完整规则、全部界面或真机验收完成。** 历史／未来模型、完整职业／家庭／经济事件、多语言、画面细节、公共服务仍待实现。有限模拟规则也不是现实人生预测模型。

## 第一次运行

安装 Creator 3.8.8、Python 3.9+ 和 Node.js 20+。

先生成数据，再用 Creator 打开此仓库目录：

```sh
python3 tools/generate_data.py --demo
```

默认公开仓库不包含研究提取的数据。`--demo` 生成12个地区的**合成演示参数**，各地区参数相同，仅用于开发和检查，绝不能当作真实统计。

如需公开统计数据，可使用 World Bank WDI API：

```sh
python3 tools/generate_data.py --worldbank
```

该模式按最新非空年度读取人口、出生率、寿命、5岁以下死亡率、PPP等指标，并按推算出生人数取前177个符合条件的地区。指标年份、数据来源和缺失值默认项写入生成文件；不是某款游戏的原始配表，也不保证177个地区都有足够数据。国家名称采用API返回名称。网络请求失败会报错，不会悄悄替换为演示数据。

`Data.js` 和缓存不纳入Git，生成后让编辑器导入并产生 `.meta`。

启动场景：`assets/scenes/Launch.scene`。

## 构建

macOS 辅助工具：设置 `COCOS_CREATOR` 指向自己的 Creator.app；默认查找当前用户缓存安装。

```sh
export COCOS_CREATOR=/path/to/CocosCreator.app
python3 tools/editor.py web
python3 tools/serve.py
```

预览地址：http://127.0.0.1:57982/ 。Creator 的界面构建也可使用，其他系统请通过编辑器打开。

```sh
python3 tools/editor.py wechat
```

微信工程输出到 `build/wechatgame`，使用官方文档给出的**测试 AppID**，正式使用须替换成自己的 AppID。本仓库没有配置登录、支付、远程服务或自动部署。微信开发者工具与手机真机仍须单独验证。

构建脚本在临时项目中执行并验证启动场景、脚本绑定和导入类型，拒绝空场景产物。部分 Creator/macOS 环境存在资产导入器启动问题，失败时请查看日志；不要只把退出码36当作成功。

## 验证状态

本地此前已在真实 Cocos Web Mobile 构建中，用指针输入走通出生、抉择、终局、倍速暂停重开恢复及终局记录恢复。该检查对应当时的本地数据，不自动转算成此仓库的 World Bank 数据或微信真机通过。

```sh
python3 tools/editor.py typecheck
npm install --no-save playwright
node tools/check-browser.cjs
```

浏览器检查须先启动预览服务；可用 `CHROME_PATH` 指定浏览器可执行文件。截图、日志和个人设备路径不提交。

## 内容来源

业务逻辑和像素场景由本项目独立实现；地图点阵基于 Natural Earth / World Atlas，音频为自行合成。相关第三方许可在 `THIRD_PARTY_NOTICES/`。World Bank 数据使用前请核对各指标和[数据使用条件](https://www.worldbank.org/en/about/legal/terms-of-use-for-datasets)，API格式参考[官方说明](https://datahelpdesk.worldbank.org/knowledgebase/articles/898581-api-basic-call-structures)。

仓库仅包含实现、工具、可公开资源和必要配置，不包含研究提取文件、对照图、原包、构建缓存或编辑器安装文件。
