# VS Code 扩展 1.14.0 的聊天面板和清单修复

2026-12-22，汉化工具 v3.3.76。用 v3.3.74 或 v3.3.75 汉化过 VS Code 的用户，请在新版项目目录执行 `node cli.js install:vscode`，再运行 VS Code 的「开发人员: 重新加载窗口」命令。已正常显示中文的桌面版无需重装。单独还原扩展可执行 `node cli.js restore:vscode` 后重载窗口。

## 上游和影响范围

[Google 下载页](https://antigravity.google/download/)和[扩展更新日志](https://antigravity.google/docs/changelog/?ide=vscode&tab=extensions)列出的 VS Code 扩展版本为 1.14.0，发布于 11 月 30 日。该版本调整日志下载、聊天链接、发送快捷键、子智能体分组和滚动显示。12 月 18 日的模型公告没有改变扩展版本。桌面端仍为 12 月 17 日发布的 [App 2.42.0](https://antigravity.google/docs/changelog/#rel-hub-2.42.0)，设置、浏览器、媒体预览等改动的核对结果见[桌面维护记录](antigravity-2.42.0.md)。

官方说明新版本会逐步推送。12 月 18 日的 Gemini Helium 公告介绍模型和思考等级，模型名称与等级保留原文。此处的版本以官方下载页和本机安装为准。

本次修复只涉及 VS Code 的代理模板与扩展清单。桌面端原版 ASAR、已安装的 ASAR 和语言服务哈希与上次验证记录一致。未改动桌面打包、CDP、公共 DOM 运行时、CLI 选项和安装脚本。重新编译后两份词库的译文和规则不变，编译包更新版本和构建时间，社区插件同步版本。

## 为什么补丁标记正常，聊天面板仍显示英文

[@Bigdiving](https://github.com/Bigdiving) 在 [PR #49](https://github.com/yiheng8023/antigravity-chinese/pull/49) 中复现并定位脚本截断，提交了修复和真实脚本的代理回归测试。作者在 Windows x64、扩展 1.14.0 和 agy 1.6.1 上重新安装补丁并重载窗口，确认聊天面板恢复中文，也指出下表三处漏译。

v3.3.74 起，脚本内的 `__reactFiber$` 后紧跟单引号。代理用字符串作为 `replace` 的替换参数时，JavaScript 会把 `$'` 展开成 `<head>` 后的页面内容。页面自带的脚本结束标签提前终止了汉化脚本。改用回调返回完整文本后，原有配置脚本只出现一次。

旧版检查可以验证磁盘文件和单独执行的脚本，无法发现这一步的变化。现在 `npm run test:vscode` 通过本地代理请求带有配置脚本的 HTML，再对照完整页面并检查脚本语法。排查时请区分安装标记、磁盘文件、实际响应和重载后的界面。

## 扩展清单

| 位置 | 修复和保留范围 |
| --- | --- |
| 面板的 `More Actions...` | 仅将 `antigravity.panelMoreSubmenu` 的已知标签译为「更多操作…」。保留图标、菜单 ID 和其他同名标签。 |
| `antigravity.enableTelemetry` | 读取 `markdownDeprecationMessage`，沿用「启用遥测诊断」。保留命令链接、加粗、`false` 和默认值。链接变化时保留整条原文。 |
| `antigravity.serverArgs` | 说明仅用户或远程计算机设置生效，工作区和文件夹设置会被忽略。兼容旧版短说明，保留参数类型、作用域和默认值。 |

## Windows x64 验证

- 用 [v3.3.75](https://github.com/yiheng8023/antigravity-chinese/tree/v3.3.75) 和 #49 的新测试复现失败。分别用 v3.3.73、v3.3.74、v3.3.75 和修订后的代理对照普通 HTML、gzip、deflate、Brotli 及没有 `<head>` 的页面。含 `<head>` 的样本在 v3.3.74 和 v3.3.75 产生语法错误。其余两版通过，缺少 `<head>` 的样本均保留原行为。
- 使用真实扩展 1.14.0 的副本，从 v3.3.72 补丁升级、重复安装、还原、全新安装并再次还原。原始清单、入口和两份备份逐字节一致，其余扩展资源未变。安装后的清单只修改展示字段和补丁标记。
- 在本地测试服务返回的页面中，候选脚本与磁盘文件逐字节一致。解析后的页面保留原配置脚本。模拟 DOM 中，按钮 `Settings` 显示为「设置」，代码块和用户输入中的同文保留英文。
- 在 Windows x64 上启动 VS Code 1.151.1，实机核对扩展 1.14.0 的「更多操作…」、聊天输入提示、模型选择和「自动审查」均显示中文。对比安装后的四个文件和两份原版备份，哈希均与副本验证结果一致。遥测弃用提示和语言服务器参数说明按安装后的清单逐项核对。
- 未在 macOS、Linux 或远程工作区实机复验，未修改遥测设置或语言服务器参数。

| 扩展文件 | SHA-256 |
| --- | --- |
| 原版 `package.json` | `873a48eb1b683a41d2243771ae70446559f225a803e33c0f0a42415e91412fa8` |
| 原版 `extension.js` | `6468abb5fcbcf73cb3d461fb79b9a5ce453aad78d5a5302237c9bcd09d6292c5` |
| 汉化后 `package.json` | `8320fd0226e0c278e640db3b6abf3b7207a71b3c8445d140007e664803caaa17` |
| 汉化后 `extension.js` | `4b8712173748dc70bf212295e9c9fb196602b74fa978e8118686aa3be4d3c388` |
| `i18n-bundle.js` | `b9596cafd18e496c909c7c5086c88f396656ba960f322ffb1503992c94ed52df` |
| `agy-i18n-proxy.js` | `17c458759ee410db72deb268fd725fe8451c0a64343047453b6cc567e0bf67cf` |
