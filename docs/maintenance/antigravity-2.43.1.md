# Antigravity App 2.43.1 兼容性核查记录

2026-12-24，沿用已发布的 **汉化 v3.3.77**（`main` 合并提交 `3e399149098ec4180e702aec524f4a157eacfcbb`）。本次核查 Windows x64 上已更新的 2.43.1 原版安装包，本机 VS Code 扩展仍为 `google.google-antigravity-1.14.0`。上游仅包含 1 项与 `Language` 设置菜单显隐相关的热修，中英文词库逐字节零变化，**无需发布新版本：若官方原生中文已满足日常使用，无需重装桌面补丁；仅对尚未覆盖的场景或偏好社区精校术语的用户，升级至 2.43.1 后直接复用 v3.3.77 重新运行安装命令即可**。本次未修改词库、运行时、安装器、社区插件、`package.json`、`dist/zh-CN.bundle.json` 与 `plugins/chinese-toolkit/plugin.json`，亦未创建新标签或新 Release。

## 版本与来源

[桌面更新明细](https://antigravity.google/api/changelog-details/hub.json) 列出桌面版 2.43.1 仅包含 **1 项修复**（无新增功能）：在登录后及晚到配置更新后恢复 `Settings > Appearance > Language` 菜单，无需重启或重新登录。核查时 [Google 官方 Changelog 页面](https://antigravity.google/docs/changelog/) 仍显示发布日期 `2026-12-18`，未标明 2.43.0 与 2.43.1 的发布日期，保留该客观缺口，不推定发布日期。

安装目录中的 `Antigravity.exe` 和 `resources/bin/language_server.exe` 均通过 Google LLC 的 Windows Authenticode 签名检查（状态 `Valid`）。下表记录本次取样文件的字节数与 SHA-256，其他平台或后续构建需重新核对。

| Windows x64 样本 | 字节数 | SHA-256 | 较 2.43.0 变化 |
| --- | ---: | --- | --- |
| 原版 `app.asar` | 8,688,903 | `8f9bc53c9069bb8d97568f45016224e7e7b937028272543bd6f58c816e7703d2` | 同字节数（`package.json` 版本更新） |
| `language_server.exe` | 256,059,616 | `4983d9bda866057ad119e6635f268eeb1f0a6fa26d7155a703d3ca7b58152674` | +480 字节（内嵌 WebUI 更新） |
| 内嵌 `main.js` | 15,821,888 | `ab5ba7914f0df9f9b6ebbb4e85154c623f3ede8466c0f22f22c6d2c70644e55d` | +1,189 字节（仅调整 `enable-i18n` 实验监听逻辑） |
| 内嵌 `i18n/en.json` | 596,343 | `1526c5bae6c99a966d43830268b3e027dc7a7fa272ea8694f429a99642326979` | 逐字节一致 |
| 内嵌 `i18n/zh-CN.json` | 779,693 | `6e93924c8d7f76fe6090190c38b84b057be704261faa3fc6a1eb369c0793b226` | 逐字节一致（30 份语言文件） |

## 上游变化与兼容性核查

- **词库、运行时与外置文件**：`dist/preload.js`、`dist/menu.js`、`dist/ipcHandlers.js`、`dist/updater.js`、`dist/main.js`、`dist/tray.js`、`dist/wsl.js`、`dist/provisionSplash.js` 与 `dist/languageServer.js` 均完好存在（`dist/languageServer.js` 无 `locale` / `i18n` 改动）；`app.asar.unpacked` 外置文件仍为 378 个。词库、DOM 边界保护、原生菜单补丁、CDP 模块、CLI、社区插件与 VS Code 扩展 `1.14.0` 均不受影响。
- **组件清单与三方对照**：新增 [app-2.43.1-ui.json](../../test/fixtures/app-2.43.1-ui.json) 并注册至 [ui-inventory.js](../../tools/ui-inventory.js)。在继承 2.43.0 全部已审表面的基础上，纳管 2.43.1 热修聚焦的 `Settings > Appearance > Language`（`#appearance-language`）与首次自动切换非英语语言时弹出的顶部横幅（`auto-locale-butter-bar`）：
  - `#appearance-language` 三条固定文案（`Language` → `语言`、`Display language for the application interface` → `应用界面的显示语言`、`System default` → `系统默认`）均已被现有词库覆盖。
  - `auto-locale-butter-bar` 内的动态模板 `Display language was automatically set to $LOCALE$ based on your system settings.`（ID `4888890912506656842`）及短动词 `Revert`（ID `4399388107398734918`）仅在官方 `enable-i18n` 生效且切换到非英语语言时触发，登记为保留观察项，不写入全局精确映射以免误伤其他控件。
  - 使用 2.43.1 同一原包的 `main.js`、`i18n/en.json` 和 `i18n/zh-CN.json` 运行 `npm run audit:ui`：英文与简中目录共 **7,577 个 ID**、`main.js` 直接引用 **7,548 个 ID**，缺失 0、占位符不匹配 0、同文多译 130 组、原生简中仍保留英文而项目提供候选 13 个 ID、译法不同 2,245 个 ID（直接引用 2,244 个）、二次改写候选 6 个 ID；清单已审阅 **103 条 UI 固定文案（126 个 ID）** 与 **51 条作用域/保留字段（66 个 ID）**，校验结果：`ok: true`、`sourceVerified: true`、`errors: []`。
- **GitHub Issue / PR 复核**：仓库 Open 状态仍仅存历史讨论 `#12`（macOS ad-hoc 验签）与 `#15`（插件短介绍边界），无新增待处理 Issue 或 PR。

## 隔离副本闭环与实机验收

- **隔离副本闭环**（Windows x64，Node.js v26.15.1，基于纯净 2.43.1 `app.asar.bak` 与 378 个 `app.asar.unpacked` 文件复制至系统临时目录，未触碰运行中的宿主本体）：

| 阶段 | 字节数 | SHA-256 | 结论 |
| --- | ---: | --- | --- |
| 原版 `app.asar` | 8,688,903 | `8f9bc53c9069bb8d97568f45016224e7e7b937028272543bd6f58c816e7703d2` | 基线记录 |
| 首次安装后 | 9,822,862 | `5a79d29f7fdb41560c0747c848a757a00c0dcaf39d306a3de6344e91837791c8` | 与本机已实装 v3.3.77 逐字节一致，378 个外置文件一致 |
| 重复安装后 | 9,822,862 | `5a79d29f7fdb41560c0747c848a757a00c0dcaf39d306a3de6344e91837791c8` | 幂等（哈希与首次安装完全一致），备份未变 |
| 还原后 | 8,688,903 | `8f9bc53c9069bb8d97568f45016224e7e7b937028272543bd6f58c816e7703d2` | 与原版逐字节一致，378 个外置文件未变 |

- **实机复核（Windows x64 · Antigravity App 2.43.1）**：本机实装 `v3.3.77` 补丁后，`app.asar` 哈希与上述隔离副本安装产物一致（`5a79d29f7fdb41560c0747c848a757a00c0dcaf39d306a3de6344e91837791c8`）。外观设置页（`Settings > Appearance`）及侧边栏均正常显示中文；当前测试账号尚未收到官方 `Language` 灰度推送。
- **验证边界与未覆盖范围**：
  - 未在 macOS 或 Linux 实机验证 2.43.1。
  - 未在已开启官方 `enable-i18n` 灰度的真实账号上实测官方原生简中界面及与本补丁叠用的表现（含 `auto-locale-butter-bar` 真实弹出状态）。
  - 临时提取与隔离副本均仅位于系统临时目录并在校验后删除，未写入仓库。

## 官方原生中文进展与项目路线

Google 已在 Antigravity App 2.43.0 / 2.43.1 中持续完善 `enable-i18n` 实验开关与 `Settings > Appearance > Language` 菜单，释放了逐步推进官方原生中文支持的明确信号，但目前仍处于分批灰度阶段，且桌面主进程原生菜单、系统弹窗与 VS Code 扩展 `1.14.0` 的原生中文覆盖情况尚待后续版本观察。

在官方全面开放原生中文前，本项目将继续保持克制维护；待官方全面原生支持中文后，项目将逐步缩减覆盖范围、提供平滑还原至官方纯净版的指引，并最终完成使命正式退役。退役后仓库将转为 **GitHub 公开只读归档（Archive）**，永久保留源码、人工校对术语词库、边界保护工具与维护档案，供官方参考及开发者与用户学习研究。该路线说明已同步写入中英文 README。
