# Antigravity App 2.43.0 维护记录

2026-12-23，汉化工具 v3.3.77。桌面端核查 Windows x64 本机已更新的 2.43.0 原版安装包；本机 VS Code 扩展仍为 `google.google-antigravity-1.14.0`，无上游版本变动。本次仅做增量适配、边界加固与文档排版优化，未修改或强杀运行中的宿主客户端，亦未更改 `cli.js`、`core/vscode-patch.js`、`core/ui-source-checks.js`、`core/official-plugin-description-source.js` 与 `core/swarm-frame-patch.js`。

## 版本与来源

[桌面更新明细](https://antigravity.google/api/changelog-details/hub.json) 已列出桌面版 2.43.0 的 **15 项改进和 4 项修复**。核查时 [Google 官方 Changelog 页面](https://antigravity.google/docs/changelog/) 仍显示更新至 2026-12-18，尚未展示 2.43.0 的发布日期与分批推送说明，保留该客观缺口，不推定发布日期。

本机安装目录中的 `Antigravity.exe` 和 `resources/bin/language_server.exe` 均通过 Google LLC 的 Windows Authenticode 签名检查（状态 `Valid`）。下表记录本次取样文件的 SHA-256，其他平台或后续构建需重新核对。

| Windows x64 样本 | 字节数 | SHA-256 |
| --- | ---: | --- |
| 原版 `app.asar` | 8,688,903 | `817d08c3ddaf271b6f024dab73c15f6f2b05b65a6e88f840603c5c2a3b3b850f` |
| `language_server.exe` | 256,059,136 | `549edf224263ae64d0fda3c66f7d27357f207b6260d9d6e023fc3400e584f3d8` |
| 内嵌 `main.js` | 15,820,699 | `3daa6e17dce5426b6ce4672f7603f8bb2d0fb0b1e13eca01ae42e1f5e7710fa7` |
| 内嵌 `i18n/en.json` | 596,343 | `1526c5bae6c99a966d43830268b3e027dc7a7fa272ea8694f429a99642326979` |
| 内嵌 `i18n/zh-CN.json` | 779,693 | `6e93924c8d7f76fe6090190c38b84b057be704261faa3fc6a1eb369c0793b226` |

## 官方变更与影响处理

编号沿用 `hub.json` 2026-12-23 读取时的顺序。涉及账号、远程控制、企业网关或灰度开关的功能仅核对可见控件、原包文案与模拟 DOM，未触发真实录音、远程配对、网关调用或插件安装。

| 改进 | 汉化处理与验证依据 |
| --- | --- |
| 1 增强文件查看器（CSV/TSV、HTML/SVG 预览切换、文件树筛选、自动换行与行变更标记） | 增补自动换行快捷键模板、差异展开/折叠、CSV 超限提示与 `Markdown view mode`；将 `csv-scroll-viewport` 设为整树保护区，仅翻译 `csv-row-count` 行数统计与 `code-block-preview-toggle`、`markdown-table-modal` 头部固定控件（`Table`、`Copy as Markdown`、`Close (Esc)`），保留表格数据与代码原文。 |
| 2 桌面与 Web Remote Agents 插件双向同步 | 增补 `Marketplaces` 页面说明、同步状态标签、密钥与钩子管理固定文案。涉及账号同步与本地钩子执行的路径未在真实账号触发。 |
| 3 本地工作区信任与受限模式（灰度） | 增补受限模式说明、弹窗与错误提示；将 `workspace-trust-folder` 设为整树保护区，通过精确作用域翻译 `folder-trust-badge`、`folder-trust-btn`/`folder-untrust-btn`、`workspace-trust-confirm-btn`、`workspace-trust-banner-trust-btn`、弹窗标题及 tooltip 前缀，保留文件夹路径与项目名原文。 |
| 4 自定义主题插件与 `/theme` | 增补 `Add & apply`、`Enable & apply`、`Unnamed Theme`、`From a plugin` 与低对比度提示规则；限定 `plugin-theme-apply` 按钮的 `Applied` 文本与 `aria-label` 前缀，保留主题名原文。 |
| 5 Remote Agents 面向个人账号全档位开放 | 沿用现有远程智能体文案与边界，未变更远端连接或账号策略。 |
| 6 Remote Agents 新增交互式 MCP Apps、分叉、自定义 Orchestrator 与多账号登录 | 沿用现有分叉、`Add account`、`Accounts` 与 MCP Apps 保护逻辑。 |
| 7 侧边栏接入其他已配对远程控制电脑 | 增补 `Remote Control Instances`、`Paired devices`、`Get started with Remote Control`、`Open Remote Control`、`No instances yet.`、`Loading instances...`、`Showing ... instances` 与 `Show all (...)` 规则；含动态机器名的状态文案留作保留项待owner明确时再收窄。 |
| 8 Gemini 智能体指定具体子智能体模型 | 沿用现有模型名保护规则，未发现新增未覆盖固定提示。 |
| 9 Auto 模式下自动批准只读非破坏性 MCP 工具 | 沿用现有权限提示边界，未修改授权判定。 |
| 10 新增 Robotics & Hardware Engineering 分区并拆分为 5 个插件 | 增补分区标题、说明及展开/收起文案；核实 `robotics-overview`、`robotics-simulation`、`robotics-hardware-design`、`robotics-planning-and-control`、`human-robot-interaction` 五条短介绍已在 `dict/scoped/official-plugin-descriptions.json` 中存在且原文一致。 |
| 11 新增 4 个官方插件（Stitch Design、Earth Science、Deep Review、GitHub） | `earth-science` 已存在；新增 `deep-review`、`github`、`stitch` 与新版 `cad` 共 4 条短介绍（保留旧版 `cad` 以兼容旧快照），并通过来源校验正反例验证。 |
| 12 Markdown 外链图片默认点击加载确认 | 在 `[data-testid="planner-response-text"] [data-markdown-root]` 内增设 `external-media` 嵌入控件白名单，翻译 `external-image-placeholder` 的点击加载提示与 `aria-label` 前缀，严格保护 `<bdi>` 域名、路径、`alt` 文本及 `title` URL；在 `user-input-step`、`pre`、`code`、`contenteditable` 内保持原样。增补严格模式阻断图片渲染固定提示。 |
| 13 设置项 `Models & Usage` 拆分为 `Models` 与 `Usage` | 增补两页说明、引导式模型选择、AI 积分与按量付费说明、储备重置（Banked Resets）及每日/每周/5 小时配额刷新模板；沿用仓库既有术语 `AI 积分` 与 `钩子`。 |
| 14 新标签页 `Open File` 打开工作区文件树 | 确认 `Open File` 与 `Filter files...` 已在词库中覆盖，增补 `File Tree Component is not loaded.`。 |
| 15 侧边栏文件与目录视图刷新按钮加载指示 | 确认 `Refresh` 与 `Refreshing...` 已在词库中覆盖。 |

| 修复 | 汉化处理与验证依据 |
| --- | --- |
| 1 企业 LLM Gateway 配置 Gemini Helium 400 及模型目录 | 沿用模型名保护逻辑，未修改网关或模型清单。 |
| 2 macOS 原生面板 Edit 快捷键 | 原生菜单补丁点核验兼容，未在 macOS 实机验证。 |
| 3 Linux `.deb`/tarball 隐藏 Check for Updates | 原生更新弹窗补丁逻辑未改动，未在 Linux 实机验证。 |
| 4 Windows 随附 ripgrep 与 Python 二进制签名 | 补丁不触碰上述二进制文件。 |

## 词库、三方对照与内容边界

- **组件清单与三方对照**：新增 [app-2.43.0-ui.json](../../test/fixtures/app-2.43.0-ui.json) 并注册至 [ui-inventory.js](../../tools/ui-inventory.js)。使用 2.43.0 同一原包的 `main.js`、`i18n/en.json` 和 `i18n/zh-CN.json` 运行 `tools/ui-inventory.js --zh-catalog`：
  - 英文与简中目录共 **7,577 个 ID**（较 2.42.0 的 7,311 个增加 266 个），`main.js` 直接引用 **7,548 个 ID**，两种语言缺失均为 0，占位符不匹配为 0。
  - 简中目录中 **7,418 项**包含汉字，**89 项**与英文相同，**70 项**已变化但不含汉字；**130 组**英文存在多译。直接引用中有 **13 个 ID** 原生简中仍为英文且本项目提供译文，**2,244 个 ID**（全目录 2,245 个 ID）译法不同，**6 个 ID** 仍为 `Skills` → `Skill` → `技能` 的已知二次改写候选。
  - 清单内已审阅 **100 条固定 UI 原文**（对应 123 个 ID）与 **49 条作用域/保留字段**（对应 64 个 ID），校验结果：`ok: true`、`sourceVerified: true`、`errors: []`。
- **词库规模**：运行 `npm run build:dict` 后，`dict/zh-CN.json` 与 `dist/zh-CN.bundle.json` 含 **5,718 条精确词条**与 **519 组级联规则**（较 v3.3.76 新增 166 条精确词条、21 组规则）。
- **插件短介绍**：`dict/scoped/official-plugin-descriptions.json` 新增 5 条（新版 `cad`、`deep-review`、`github`、`stitch` 及 `gemini-api` 2.16.0），总计 **177 条**，保留现有条目以兼容旧快照。
- **漂移扫描**：对 2.43.0 `main.js` 运行 `drift-detector.js`，检出 **14,807 条**字符串候选（精确匹配 3,040 条 / 20.53%、规则辅助合计 3,086 条 / 20.84%、额外规则覆盖 46 条、未覆盖 11,721 条、2,283 条历史词条未在该单包中观测到，保留以兼容旧版/扩展/动态场景）。2 条假阳性残片样本仍为既有的 `script finished` 与 `Mon 9:00 AM`，未引入新残片。候选匹配率不代表真实界面覆盖率。
- **二轮实机精修与术语校对**：
  - 修复实机验收反馈的漏译：上下文窗口面板 `[data-testid="context-usage-panel"]` 单节点 `96% used`（作用域规则译为 `已用 96%`）、模型选择器 `(i)` 悬浮提示气泡（加入 `foregroundSelector` 瞬时翻译，并根据实机悬停截图补齐 `Gemini Neon` / `Gemini Carbon` / `Gemini Helium` / `Gemini Hydrogen` 共 4 条描述，保持行内 `New` 临时标签与模型名 `Helium` 为英文）、插件页环境切换器本机 `This computer`（仅本机项与非离线按钮同步译为 `此电脑` 并联动 `aria-label`，保留远程设备名保护）、侧边栏会话行右侧 `Offline` 徽章（仅限定样式节点译为 `离线`，避免误译标题与正文）、语音选择器 `voice-picker` 2.43.0 单节点副标题（`Powered by Gemini Live · You can change this in`）与 `Use $VOICE_NAME$` 按钮（保留语音名原文与旧版双文本节点逻辑），以及 `gemini-api` 2.16.0 短介绍。
  - 统一修正 3 处遗留的 `Turbo` 权限旧译法（`Turbo mode`、`Agent permissions preset selector, current: Turbo` 及浏览器自动截图说明中的“极速模式”统一改为“完全权限”）；单字 `"Turbo": "极速"` 按既有回归测试保留。
  - 增补 71 条高频隐性条件触发 UI 词条及 1 条 Best of N 分叉克隆规则（权限确认问句、高级发送选项、附件与会话状态、Git 异常、麦克风异常、插件与旁路提问漏网提示）。
  - 统一反馈文案与补齐弹窗后缀：将消息底部工具栏与右键菜单 `Good/Bad response` 全部 4 组大小写精确变体及 2 条匹配正则统一为「点赞 / 点踩」；补齐「项目已存在」弹窗 `uxe` 组件拆分渲染的单文件夹与多文件夹两条后缀文案（对应消息 ID `6138465673121985042` 与 `8078035576604334139`），保留项目名原文。
  - 在 `tools/ultimate-consistency-audit.js` 增加防“全局锚定正则越界覆盖已知 runtime 作用域规则”的静态检查；新增维护记录总索引 [docs/maintenance/README.md](README.md)。
- **文档与结构公开**：同步优化中英文 README 排版与文案表达，新增完整公开的仓库文件结构目录树；将 `CONTRIBUTING.md` 中独立消息目录版本说明更新为 `2.41.1 至 2.43.0`。
- **GitHub Issue / PR 复核**：核查仓库当前 Open 状态仅存历史讨论 `#12`（macOS ad-hoc 验签，已有提示与 DMG 恢复说明）与 `#15`（插件介绍边界思路，已落地），无待处理新 Issue 或 PR。

## 原生补丁兼容性与原包副本验证

- 主进程脚本核验：`dist/preload.js`、`dist/menu.js`、`dist/ipcHandlers.js`、`dist/updater.js`、`dist/main.js`、`dist/tray.js`、`dist/wsl.js`、`dist/provisionSplash.js` 均存在且 `cli.js` 既有补丁点兼容；`core/ui-source-checks.js` 与 `core/official-plugin-description-source.js` 的 DOM 选择器与属性均保持兼容（桌面端 `official-plugin-description-source.js` 来源校验通过回归测试）。
- 隔离副本闭环（Windows x64，Node.js v26.15.1，临时复制 `app.asar` 与 378 个 `app.asar.unpacked` 文件，未触碰运行中的宿主本体）：

| 阶段 | SHA-256 | 结论 |
| --- | --- | --- |
| 原版 `app.asar` | `817d08c3ddaf271b6f024dab73c15f6f2b05b65a6e88f840603c5c2a3b3b850f` | 基线记录 |
| 首次安装后 | `79538aee1095cf2986efed45cc7e045da354c6de7c828847fdaaa782fe4f3a01` | 378 个外置文件一致 |
| 重复安装后 | `79538aee1095cf2986efed45cc7e045da354c6de7c828847fdaaa782fe4f3a01` | 幂等（哈希一致） |
| 还原后 | `817d08c3ddaf271b6f024dab73c15f6f2b05b65a6e88f840603c5c2a3b3b850f` | 与原版逐字节一致，378 个外置文件未变 |

## 验证状态与未覆盖范围

- **静态检查与自动化测试**：`npm test`（15 套测试与末尾静态一致性检查，含新增作用域冲突门禁）、`npm run audit`（46/46 通过）与 `npm run audit:ui`（13 份清单均 `ok: true`）全部退出码 0；2.43.0 专项、混合语言、实机截图修复、「点赞 / 点踩」及「项目已存在」弹窗双后缀回归测试（桌面端与 VS Code Webview 各 7 项，共 14 项）均已通过。
- **实机验收（Windows x64 · Antigravity App 2.43.0）**：用户已完成主界面、上下文窗口占用率、模型选择器 `(i)` 悬浮提示、插件环境切换器、侧边栏 `Offline` 徽章与语音选择器的实机验收；末次微调的「点赞 / 点踩」与「项目已存在」弹窗双后缀已通过自动化测试与隔离副本校验。
- **未覆盖范围**：
  - `Gemini Carbon`、`Gemini Helium`、`Gemini Hydrogen` 与 `Gemini Neon` 的 `(i)` 悬浮提示已根据实机悬停截图全部补齐（服务端动态下发，本地安装包静态资源内无原文）。
  - 未在 macOS 或 Linux 实机验证 2.43.0。
  - 未触发真实麦克风听写、企业网关、Remote Control 跨机配对、灰度开启的 Workspace Trust 弹窗或真实账户配额重置。
  - 上述临时提取文件与扫描报告均仅存在于系统临时目录并在验证后删除，未写入仓库。
