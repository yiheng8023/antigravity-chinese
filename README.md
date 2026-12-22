# Antigravity 社区中文本地化工具

<p align="center">
  <a href="https://github.com/yiheng8023/antigravity-chinese/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/yiheng8023/antigravity-chinese/ci.yml?branch=main&amp;label=CI&amp;logo=github" alt="CI 状态"></a>
  <a href="https://github.com/yiheng8023/antigravity-chinese/releases/latest"><img src="https://img.shields.io/github/v/release/yiheng8023/antigravity-chinese?color=blue&amp;label=Release" alt="最新发行版"></a>
  <a href="https://github.com/yiheng8023/antigravity-chinese/releases"><img src="https://img.shields.io/github/downloads/yiheng8023/antigravity-chinese/total?color=3388ff&amp;logo=github&amp;label=Asset%20downloads" alt="发行版附件下载量"></a>
  <a href="https://github.com/yiheng8023/antigravity-chinese/stargazers"><img src="https://img.shields.io/github/stars/yiheng8023/antigravity-chinese?logo=github&amp;color=ffaa00" alt="GitHub 星标数"></a>
  <a href="https://github.com/yiheng8023/antigravity-chinese/network/members"><img src="https://img.shields.io/github/forks/yiheng8023/antigravity-chinese?logo=github&amp;color=grey" alt="GitHub 派生数"></a>
  <img src="https://img.shields.io/badge/Node.js-%3E%3D18-brightgreen?logo=node.js" alt="最低 Node.js 版本为 18">
  <a href=".github/workflows/ci.yml"><img src="https://img.shields.io/badge/CI%20platforms-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey" alt="CI 平台为 Windows、macOS 和 Linux"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/yiheng8023/antigravity-chinese?color=green" alt="MIT 许可证"></a>
</p>

<p align="center">
  <a href="README.md">简体中文</a> | <a href="README.en.md">English</a>
</p>

当前版本 **v3.3.76** 面向 **Antigravity App 2.42.0 / VS Code 扩展 1.14.0**。修复 VS Code 聊天面板汉化脚本被截断的问题，补齐「更多操作…」、遥测设置弃用提示和语言服务器参数说明。

**已用 v3.3.74 或 v3.3.75 汉化 VS Code 的用户**，请在新版项目目录运行 `node cli.js install:vscode`，再重新加载 VS Code 窗口。只用桌面版且汉化正常的用户无需重装。详见 [VS Code 修复记录](docs/maintenance/vscode-1.14.0.md)、[桌面版 2.42.0 维护记录](docs/maintenance/antigravity-2.42.0.md)和 [macOS 更新复测步骤](docs/maintenance/antigravity-2.41.1.md#mac-实机复测步骤)。

这是社区开源项目，提供桌面客户端与 VS Code 扩展的本地中文补丁、备份还原，以及可选的中文交互插件。Google 官方及合作伙伴目录中已核实的短介绍，在市场、精选、已安装、详情和设置中复用同一译文。插件名、发布者提供的命令与技能说明、自定义内容和未匹配的完整字段按原文显示。界面与安装验证见 [2.35.0 维护记录](docs/maintenance/antigravity-2.35.0.md)。Linux 便携路径支持见 [Linux 便携安装维护记录](docs/maintenance/linux-portable-install.md)。

**按界面语境人工校对。** 维护者对照实际控件选择译法，记录需要保留原文的理由。词库检查只读原包。桌面补丁会备份并重新打包本机 `app.asar`，修改其中的界面脚本。VS Code 补丁会修改本机扩展清单和入口，通过本地代理加载 Webview 汉化脚本。安装前请了解[使用范围与条款风险](#使用范围与条款风险)。

桌面更新后如果界面恢复英文，请保存工作、完全退出客户端，再重新安装桌面汉化。VS Code 扩展更新后请重新执行 `node cli.js install:vscode`，再重新加载 VS Code 窗口。

## 支持与验证范围

| 组件 | 实现 | 当前验证范围 |
| --- | --- | --- |
| Antigravity App | ASAR preload、原生菜单和弹窗文本补丁、版本备份与还原 | Windows x64 2.42.0 已核对原版前端和中英文目录，验证安装、重复安装和还原。Linux x64 2.33.0 的安装验证见便携安装记录 |
| VS Code 扩展 | 清单、原生菜单和通知翻译、Webview 本地代理、独立备份/还原 | Windows x64、VS Code 1.151.1、扩展 1.14.0 实机确认聊天面板和「更多操作…」显示中文。扩展副本通过安装、重装、还原和代理响应检查。见 [1.14.0 验证范围](docs/maintenance/vscode-1.14.0.md) |
| 社区中文插件 | 中文交互规则与维护诊断技能 | 由 antigravity-chinese 社区维护，可选安装 |
| 独立 IDE、其他 IDE 扩展 | 尚无专用汉化安装器 | 不声明已适配 |
| Antigravity CLI | 保留官方原生行为 | 不修改 CLI 二进制或终端界面 |

历史适配记录见 [2.41.2](docs/maintenance/antigravity-2.41.2.md)、[2.41.1](docs/maintenance/antigravity-2.41.1.md) 和 [2.40.0](docs/maintenance/antigravity-2.40.0.md)。灰度功能以实际账号开放情况为准。

## 安装与使用

需要 Node.js **>=18** 及 npm/npx。首次安装开发依赖或 ASAR 工具可能需要联网。请先保存工作并正常退出相关客户端。`--force` 会跳过关闭确认，可能导致未保存的工作丢失。在仓库目录运行以下命令。

```bash
npm install
node cli.js install
```

`install` 自动检测桌面客户端及 VS Code 扩展，处理已安装的组件。Windows 可双击 `install.bat`，macOS/Linux 可运行 `bash install.sh`。两个脚本都会传入 `--with-plugin`，同时安装可选的社区中文插件。只需要中文交互规则与诊断技能时，单独运行 `node cli.js install-plugin`，无需修改客户端文件。

**macOS 桌面更新。** 桌面汉化会对应用进行本地临时签名（ad-hoc）。从 v3.3.74 起，安装器会在备份前提示应用内更新的验签风险。Apple Silicon 用户在 [2.33.1 升至 2.34.0](https://github.com/yiheng8023/antigravity-chinese/issues/12) 和 [2.41.1 升至 2.42.0](https://github.com/yiheng8023/antigravity-chinese/issues/12#issuecomment-7900199611) 时均遇到验签失败。若更新失败，请保存工作并退出应用，从[官方 DMG](https://antigravity.google/download) 重新安装完整的 Antigravity App，启动核对版本后再应用适配该版本的汉化。仅还原 `app.asar` 无法恢复整个应用的 Google 签名。

```bash
node cli.js check
node cli.js status
node cli.js install:vscode
node cli.js status:vscode
node cli.js restore:vscode
node cli.js install-plugin
node cli.js uninstall-plugin
node cli.js restore
node cli.js help
```

`check` 检查 Node.js、npx、桌面安装路径和进程状态。`status` 和 `status:vscode` 检查本地补丁标记。桌面路径探测时，若 `app.asar` 缺失且留有 `app.asar.swap-old`，工具会尝试将旧文件移回原位。`launch` 和 `watch` 还可能自动安装桌面补丁，详见 `node cli.js help`。安装后仍需打开对应界面核对实际效果。

`restore` 尝试从备份还原桌面和已打补丁的 VS Code 扩展，并卸载本项目全局插件。带 `--path` 时仅还原指定目标。缺少有效备份可能导致还原失败。还原后的界面语言由客户端决定。请保留安装器生成的备份，官方更新后重新核查适配。

自定义目标：

```bash
node cli.js install --path "<安装目录或 app.asar>"
node cli.js restore --path "<安装目录或 app.asar>"
node cli.js install:vscode --path "<扩展目录>"
```

在 Linux 的 VS Code Server 环境中，`install:vscode`、`status:vscode` 和 `restore:vscode` 也会探测 `~/.vscode-server/extensions`。两处都安装了扩展时，默认选 `~/.vscode/extensions`。处理远端副本时可在远端终端用 `--path` 指定实际扩展目录。

Linux 解压版支持自动探测 `~/Applications/Portable`、`~/Applications` 和汉化工具同级目录下的 `Antigravity`、`antigravity` 或对应架构的官方解压目录（`Antigravity-x64` 或 `Antigravity-arm64`）。多个安装目录共存时，传入 `--path` 指定要处理的副本。

```bash
bash install.sh --path "$HOME/Applications/Portable/Antigravity"
bash uninstall.sh --path "$HOME/Applications/Portable/Antigravity"
```

`install.sh` 同时安装社区中文插件。只安装指定桌面补丁时可以直接使用 `node cli.js install --path`。带 `--path` 的还原只处理该目标。

安装器保留原有 unpacked 标记，替换前逐文件比对外置文件；不支持安全保留的布局时中止。当前 CLI 的桌面流程使用 ASAR；`core/cdp-client.js` 是供开发集成的独立协议模块。

## 开发、检查与维护

词库源文件在 `dict/src/`，`dict/zh-CN.json` 与 `dist/zh-CN.bundle.json` 是生成产物。

```bash
npm run build:dict
# 运行全套自动化测试（聚合 15 套测试入口）
npm test
npm run audit
npm run audit:ui -- --bundle "<official-main.js>" --catalog "<i18n/en.json>"
# 可选，按 ID 对照原包英文、原包简中和项目译文。省略 --report 只看摘要
npm run audit:ui -- --bundle "<official-main.js>" --catalog "<i18n/en.json>" --zh-catalog "<i18n/zh-CN.json>" --report "tools/ui-comparison.json"
```

测试包括 DOM/代码及用户内容保护、黄金语义、CDP、菜单、ASAR、路径探测、词库质检、VS Code 和边界回归。数量以当前脚本输出为准。CI 覆盖 Windows、macOS、Ubuntu × Node.js 18/20/22。

内容保护按明确的界面边界保留消息正文、Markdown、文件树、路径导航、文件引用、项目/会话名称及自定义扩展的作者内容；同一区域的固定操作按钮继续翻译。修复依据与验证范围见[用户内容保护维护记录](docs/maintenance/user-content-boundaries.md)和[自定义扩展内容边界记录](docs/maintenance/customization-content-boundaries.md)。

2.41.1 至 2.42.0 的界面脚本使用消息 ID。核对组件或分析文案变化时，请同时提供同一原包的 `main.js` 与 `i18n/en.json`。旧版内嵌文案可省略 `--catalog` 参数。

三方检查按消息 ID 对照同一原包的英文、简中目录和项目译文。可解析的输入若哈希未经核实，工具会给出未验证的预览并以非零状态退出。明细报告只写入新文件，含原包文案，请留在本机。差异供人工校对，工具不会自动增删译文。见[三方对照和混合语言回归](docs/maintenance/native-zh-cn-2.41.2.md#三方对照和混合语言回归)。

```bash
npm run scan:drift -- "<frontend-bundle.js>" --catalog "<i18n/en.json>" --report "<report.json>"
```

`scan:drift` 只分析指定前端的候选文案，跳过本机技能和插件清单。缺少有效脚本时检查失败，没有候选文本时匹配率为未知。漂移报告会覆盖指定输出文件，可能包含本机路径，请留在本机。删除未观测到的词条前，需核对其他入口和动态场景。

每次更新维护执行 [贡献指南中的维护与发版流程](CONTRIBUTING.md#更新维护与发版)：核查官方日志、评估全局影响、按需修复、对齐文档、完成相应验证并回读发布结果。维护约定由 `AGENTS.md` 和社区诊断技能指向同一流程。

主要模块：`cli.js` 管理生命周期，`core/` 提供运行时/协议/扩展与 ASAR 处理，`tools/` 提供构建和检查，`test/` 提供回归，`docs/maintenance/` 保存维护依据。问题报告见 [SECURITY.md](SECURITY.md)，贡献方式见 [CONTRIBUTING.md](CONTRIBUTING.md)。

---

## 💖 自愿赞助与支持

如果 Antigravity 中文汉化项目对你的开发工作有所帮助，并且你愿意支持本项目的持续维护、文档优化、自动化测试与版本迭代，诚挚感谢任意金额的自愿赞助。赞助完全自愿，不构成任何服务级承诺。

- **人民币赞助**：可扫描下方微信支付或支付宝收款码。
- **跨境赞助 / 其他币种**：可以使用 **[PayPal 赞助链接](https://www.paypal.com/ncp/payment/LNTF8KXGJXMZY)**。实际可用币种、付款方式与换汇以 PayPal 结算页为准。

付款前请核对结算页面显示的收款方。感谢你对开源项目的认可与支持！

<table>
  <tr>
    <td align="center"><strong>微信支付（人民币）</strong><br><img src="docs/assets/sponsoring/wechat-pay.png" alt="微信支付自愿赞助收款码" width="260"></td>
    <td align="center"><strong>支付宝（人民币）</strong><br><img src="docs/assets/sponsoring/alipay.png" alt="支付宝自愿赞助收款码" width="260"></td>
  </tr>
</table>

---

## 👥 贡献者墙 (Contributors)

感谢大家一起维护、测试和改进汉化。GitHub 侧栏按默认分支的提交记录统计贡献者，这里也收录问题报告、复现验证和方案建议。

| 贡献者 | 贡献 |
| --- | --- |
| <a href="https://github.com/yiheng8023"><img src="https://avatars.githubusercontent.com/u/127850894?s=64&v=4" width="32" height="32" alt="" /> yiheng8023</a> | 维护汉化工具与词库、评审改动并发布版本。 |
| <a href="https://github.com/XuanChuYun"><img src="https://avatars.githubusercontent.com/u/29687766?s=64&v=4" width="32" height="32" alt="" /> XuanChuYun</a> | 提供 macOS 下 Antigravity App 与 IDE 的对照截图，帮助明确两者的汉化支持范围。 [Issue #5](https://github.com/yiheng8023/antigravity-chinese/issues/5) |
| <a href="https://github.com/a705876883-arch"><img src="https://avatars.githubusercontent.com/u/250879823?s=64&v=4" width="32" height="32" alt="" /> a705876883-arch</a> | 提交用户内容保护修复方案，并提供误译复现与回归用例。 [PR #6](https://github.com/yiheng8023/antigravity-chinese/pull/6) |
| <a href="https://github.com/fansID512"><img src="https://avatars.githubusercontent.com/u/103017881?s=64&v=4" width="32" height="32" alt="" /> fansID512</a> | 提供详细环境、复现步骤和对照观察，帮助定位设置页掉帧问题。 [Issue #8](https://github.com/yiheng8023/antigravity-chinese/issues/8) |
| <a href="https://github.com/MizuIro-H"><img src="https://avatars.githubusercontent.com/u/123630455?s=64&v=4" width="32" height="32" alt="" /> MizuIro-H</a> | 在 Bazzite 上复现 Linux 解压版探测问题，提出修复方案并验证安装。 [Issue #9](https://github.com/yiheng8023/antigravity-chinese/issues/9) |
| <a href="https://github.com/tangyixiao"><img src="https://avatars.githubusercontent.com/u/115929632?s=64&v=4" width="32" height="32" alt="" /> tangyixiao</a> | 指出权限预设译名的歧义，提交修复和回归测试，并实测全局设置。 [PR #11](https://github.com/yiheng8023/antigravity-chinese/pull/11) |
| <a href="https://github.com/Qiinn-71"><img src="https://avatars.githubusercontent.com/u/262174075?s=64&v=4" width="32" height="32" alt="" /> Qiinn-71</a> | 在 Apple Silicon 上对照三种安装状态，核对重启后的版本和签名。使用 M4 复测 2.41.1 升至 2.42.0 时的验签失败，并单独验证重签及还原的影响。[Issue #12](https://github.com/yiheng8023/antigravity-chinese/issues/12) · [复测记录](https://github.com/yiheng8023/antigravity-chinese/issues/12#issuecomment-7900199611) |
| <a href="https://github.com/mitang-ai"><img src="https://avatars.githubusercontent.com/u/275678971?s=64&v=4" width="32" height="32" alt="" /> mitang-ai</a> | 提供 Swarm 界面及斜杠命令搜索高亮的适配与回归用例，分享插件详情页翻译方案，并为配额面板、无 URI 引用和会话内插件推荐卡提供方案与测试用例。 [PR #14](https://github.com/yiheng8023/antigravity-chinese/pull/14) · [Issue #15](https://github.com/yiheng8023/antigravity-chinese/issues/15) · [PR #37](https://github.com/yiheng8023/antigravity-chinese/pull/37) |
| <a href="https://github.com/Kame-Lanlan"><img src="https://avatars.githubusercontent.com/u/152709450?s=64&v=4" width="32" height="32" alt="" /> Kame-Lanlan</a> | 报告 Antigravity 扩展安装在 Linux 的 `.vscode-server` 路径时的支持缺口。 [Issue #23](https://github.com/yiheng8023/antigravity-chinese/issues/23) |
| <a href="https://github.com/BH-0"><img src="https://avatars.githubusercontent.com/u/92411549?s=64&v=4" width="32" height="32" alt="" /> BH-0</a> | 在 Ubuntu 的 Remote SSH 环境中复现面板加载失败，提供环境、重载步骤、后端就绪日志和转发端口错配的分析。 [Issue #23 实测反馈](https://github.com/yiheng8023/antigravity-chinese/issues/23#issuecomment-7209393590) |
| <a href="https://github.com/jobs-y"><img src="https://avatars.githubusercontent.com/u/164606299?s=64&v=4" width="32" height="32" alt="" /> jobs-y</a> | 报告桌面端 `@` 文件选择器误译搜索高亮中的文件名，并提供截图帮助复现。 [Issue #38](https://github.com/yiheng8023/antigravity-chinese/issues/38) |
| <a href="https://github.com/Bigdiving"><img src="https://avatars.githubusercontent.com/u/245484118?s=64&v=4" width="32" height="32" alt="" /> Bigdiving</a> | 在 Windows x64 上定位并修复 VS Code 扩展 1.14.0 的 Webview 汉化脚本截断，补充代理回归测试，重载窗口复验，并指出三处扩展清单漏译。 [PR #49](https://github.com/yiheng8023/antigravity-chinese/pull/49) |

---

## 📈 Star 增长趋势与社区生态 (Star History)

[![Star History Chart](https://api.star-history.com/svg?repos=yiheng8023/antigravity-chinese&type=Date)](https://star-history.com/#yiheng8023/antigravity-chinese&Date)

---

## ⚠️ 免责声明与合规说明 (Disclaimer & Compliance)

1. **非官方项目**：本项目为社区发起的开源本地化辅助工具，**非 Google 官方产品**，与 Google LLC 及其关联公司无官方从属或背书关系。
2. **商标声明**：`Google`, `Google Antigravity`, `Gemini`, `Chrome` 等相关商标、产品名称及版权均归其各自所有者所有。
3. 本项目仅供个人学习、技术研究及中文本地化辅助使用。项目**不分发官方客户端、随附的完整程序脚本或完整消息目录**。
4. 本项目的汉化脚本在本机处理界面文本，不向维护者发送遥测数据。官方客户端和扩展仍会使用网络。反馈问题时请隐去账号、路径、密钥和会话内容。详见[安全政策](SECURITY.md)。

### 使用范围与条款风险

[Antigravity 附加条款第 6 条](https://antigravity.google/terms/)限制修改或绕过运行时，允许通过受支持的接口使用未经修改的运行时。[Google 服务条款](https://policies.google.com/terms?hl=zh-CN)也对修改软件有限制。[Google AI 开发者论坛中关于另一款中文包的回复](https://discuss.ai.google.dev/t/google-ai-pro-account-suspended-possible-trigger-from-chinese-localization-plugin-or-2-3-office-machines/209365/4)指出不允许修改客户端或界面文件，同时说明无法确认个案停用原因。桌面和 VS Code 补丁都涉及本地文件修改，备份和还原能力不代表获得官方授权。使用前请核对适用于自己的条款。

---

## 📄 开源许可证

本项目基于 [MIT License](LICENSE) 协议开源。
