# Antigravity App 2.41.2 兼容性核查

2026-12-17 在 Windows x64 上核对桌面程序和 ASAR 内的版本，均为 2.41.2。使用 [v3.3.73](https://github.com/yiheng8023/antigravity-chinese/releases/tag/v3.3.73) 标签（`7831aac`）中的安装器、运行时和词库验证。无需为这次上游更新单独发版。

## 上游变化

[官方更新日志](https://antigravity.google/docs/changelog/) 将 2.41.2 列于 2026-12-15，并说明版本分批推送。[官方明细](https://antigravity.google/api/changelog-details/hub.json) 仅列出一项修复，涉及活跃会话中意外提示身份验证过期并退出登录。已有词库覆盖该提示。本次没有触发真实登录过期，也未验证上游登录状态修复。

从本机原版语言服务器提取的两个文件与 [2.41.1](antigravity-2.41.1.md) 对应 SHA-256 均一致。

| 文件 | 字节数 | SHA-256 |
| --- | ---: | --- |
| `main.js` | 14,952,541 | `2247c7df07f9863acd02d892f42d6f7510dca8bd547743c2d544a5f427185565` |
| `i18n/en.json` | 541,036 | `b1a549de4eddb7041a9c616c682123aa1a4e06954f449039acd6cc724ad622e4` |

复用 2.41.1 组件清单。用 `npm run audit:ui -- --bundle "<main.js>" --catalog "<i18n/en.json>"` 核对 147 条固定映射及 35 条组合或保留字段，来源与映射检查通过。无需改动词库、DOM 翻译、插件来源判断、原生菜单、CDP、社区插件和诊断技能。独立跟进的 [macOS 更新提示](antigravity-2.41.1.md#mac-实机复测步骤) 未包含在本次测试的正式版安装器中。

## 验证范围

- 当前工作区的 `npm test` 通过，包括 45 项一致性检查。仅在本机安装桌面补丁。安装后的 ASAR 与副本产物一致，SHA-256 为 `0fcd97356bcac30757448fa51aaf9935ec9777f07d40c41b99f51025d5835581`。保留的 `app.asar.bak` 与原包一致，SHA-256 为 `e15441600d9bcd1e4237c83eed0981a77425f7ff1a51335685e08fb82e8bfe63`。本机扩展的清单、入口、Webview 脚本和代理文件哈希均未改变。
- 桌面原包副本安装与重复安装的 ASAR 哈希一致，两次均校验了 378 个外置文件。还原后与原包哈希一致。桌面注入脚本通过 13 项 2.39 至 2.41 定向 DOM 测试，包括插件市场本机 HTTP 入口。
- Google Antigravity 扩展仍为 1.14.0。本机原有 Webview 脚本使用 v3.3.72 运行时及词库，在模拟新版界面时，方案与额度、上传、MCP、导入与环境四组测试出现漏译。桌面 Hub 专属测试不计入 Webview。扩展副本使用 v3.3.73 还原、安装、重装和再次还原，安装时生成的 Webview 脚本通过 12 项共用 DOM 测试。此结果不能说明这些条件界面在扩展中均已开放。
- 实机复验可查看插件市场的 Google Drive 简介、输入框模型菜单及设置中的方案刷新提示。尚未实测桌面与 VS Code 的实际界面、其他平台或灰度功能。

## 源码候选版 · Issue #12

2026-12-17 在 Windows x64 上将同一份原版 ASAR 及外置文件放入独立的 `Antigravity.app/Contents/Resources` 目录，按[复测步骤](antigravity-2.41.1.md#mac-实机复测步骤)通过 `--path` 指定副本。安装和重装得到上面的汉化 ASAR，原版备份一致，还原后与原版一致。三次均逐一比对了 378 个外置文件。此项只验证路径解析和安装流程。macOS 专有提示由 macOS CI 的模拟应用检查，真实签名、首次启动及图形界面更新仍需 [Mac 实机反馈](https://github.com/yiheng8023/antigravity-chinese/issues/12)。
