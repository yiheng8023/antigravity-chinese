# Google Antigravity 社区中文本地化工具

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

当前版本 **v3.3.77** 面向 **Antigravity App 2.43.1 / VS Code 扩展 1.14.0**（向下兼容 2.43.0）。桌面客户端更新至 **2.43.1** 后，**若官方原生中文已推送且满足日常使用，可直接沿用官方内置语言，无需重装桌面汉化**；若尚未收到灰度推送，或仍需补齐桌面原生菜单、插件短介绍、社区精校术语与 VS Code 扩展等尚未覆盖的部分，**可直接复用 v3.3.77，保存工作、完全退出客户端后重新运行安装命令即可**。本版延续 2.43.0 的全量增量适配（工作区信任与受限模式、增强文件查看器、主题应用控件、Markdown 外链图片点击加载、`Models` 与 `Usage` 设置拆分、远程控制实例列表、模型提示与语音选择器适配、官方插件短介绍、「项目已存在」弹窗提示与反馈文案统一），并公开完整项目文件结构。

> [!IMPORTANT]
> **官方原生中文进展与项目退役路线说明**
>
> Google 已在 Antigravity App 2.43.0 / 2.43.1 中开始分批推送内置国际化支持（`Settings > Appearance > Language`）。该能力目前仍处于灰度放量阶段，桌面主进程原生菜单、系统弹窗及 VS Code 扩展的原生中文覆盖情况尚待后续版本观察。
>
> **2.43.1 为轻量热修且中英文词库无变化：若官方原生中文已满足需求，无需重装桌面补丁；仅对尚未覆盖的部分或偏好社区精校术语的场景，升级后直接重装现有 v3.3.77 即可复用。** 在官方全面开放原生中文之前，本项目将继续保持克制维护；**待官方全面原生支持中文后，本项目将逐步缩减覆盖范围、提供平滑还原至官方纯净版的指引，并最终完成使命正式退役。** 退役后，仓库将转为 **GitHub 公开只读归档（Archive）**，永久保留全部源码、人工校对术语词库、边界保护工具与版本维护档案，供官方团队参考及开发者与用户学习研究。
>
> 衷心感谢一路以来所有开发者与用户的鼎力支持、反馈、实测与贡献。

- **社区开源、可逆备份**：提供桌面客户端与 VS Code 扩展的本地中文补丁、版本化备份还原，以及可选的社区中文交互插件。
- **按语境人工校对**：对照实际控件选择译法并保留品牌名、技术术语、模型名与作者内容；词库核对工具仅只读原包。
- **边界透明、合规克制**：桌面补丁会备份并重打包本机 `app.asar`；VS Code 补丁会修改本机扩展清单与入口，通过本地代理加载 Webview 汉化脚本。安装前请阅读[使用范围与条款风险](#使用范围与条款风险)。

> [!NOTE]
> 官方桌面端或 VS Code 扩展更新后若界面恢复英文，且官方原生中文尚未覆盖你的使用场景，请保存工作、完全退出客户端，重新运行安装命令（VS Code 扩展另需重载窗口）。若桌面端原生中文已满足需求、仅需汉化 VS Code 扩展，请直接运行 `node cli.js install:vscode`（Windows 亦可双击 [`install-vscode.bat`](install-vscode.bat)）并重载窗口，避免重新安装桌面补丁。详见 [桌面版 2.43.1 兼容记录](docs/maintenance/antigravity-2.43.1.md)、[2.43.0 维护记录](docs/maintenance/antigravity-2.43.0.md)、[VS Code 1.14.0 修复记录](docs/maintenance/vscode-1.14.0.md) 与 [macOS 更新复测步骤](docs/maintenance/antigravity-2.41.1.md#mac-实机复测步骤)。

## 📊 支持与验证范围

| 组件 | 实现机制 | 当前验证范围 |
| --- | --- | --- |
| Antigravity App | ASAR preload、原生菜单与弹窗文本补丁、版本备份与还原 | Windows x64 2.43.1 已核对原版前端与中英文目录（与 2.43.0 词库逐字节一致，可直接复用 v3.3.77 仅需重装），通过隔离副本安装、重复安装、还原与 378 个外置文件校验，并完成实机外观页复验（测试账号尚未收到官方 `Language` 灰度推送）。2.43.0 已完成主界面、上下文窗口、模型选择器提示、插件环境切换器、侧边栏离线徽章与语音选择器实机验收（末次「点赞 / 点踩」与「项目已存在」文案微调通过自动化测试与副本校验）；macOS / Linux 2.43.0 / 2.43.1 未实机验证。Linux x64 2.33.0 见 [便携安装记录](docs/maintenance/linux-portable-install.md) |
| VS Code 扩展 | 清单、原生菜单和通知翻译、Webview 本地代理、独立备份与还原 | Windows x64、VS Code 1.151.1、扩展 1.14.0 实机确认聊天面板与「更多操作…」显示中文，副本通过安装、重装、还原和代理响应检查。详见 [1.14.0 修复记录](docs/maintenance/vscode-1.14.0.md) |
| 社区中文插件 | 中文交互规则与维护诊断技能 | 由 antigravity-chinese 社区维护，可选安装 |
| 独立 IDE 与其他 IDE 扩展 | 尚无专用汉化安装器 | 不声明已适配 |
| Antigravity CLI | 保留官方原生行为 | 不修改 CLI 二进制或终端界面 |

Google 官方及合作伙伴目录中已核实的短介绍，在市场、精选、已安装、详情和设置中复用同一译文；插件名、发布者提供的命令与技能说明、自定义内容及未匹配的完整字段按原文显示。历史记录：[2.43.0](docs/maintenance/antigravity-2.43.0.md)、[2.42.0](docs/maintenance/antigravity-2.42.0.md)、[2.41.2](docs/maintenance/antigravity-2.41.2.md)、[2.41.1](docs/maintenance/antigravity-2.41.1.md)、[2.40.0](docs/maintenance/antigravity-2.40.0.md)、[2.35.0](docs/maintenance/antigravity-2.35.0.md)。灰度功能以实际账号开放情况为准。

## 🚀 安装与使用

### 前置要求与一键安装

- 需要 **Node.js >= 18** 及 `npm` / `npx`（首次安装依赖或 ASAR 工具可能需要联网）。
- 请先保存工作并正常退出相关客户端；`--force` 会跳过关闭确认，可能导致未保存工作丢失。

```bash
npm install
node cli.js install
```

`install` 会自动探测桌面客户端与 VS Code 扩展，仅处理已安装组件。若桌面端原生中文已满足需求、仅需汉化 VS Code 扩展，请改用 `node cli.js install:vscode`（Windows 可双击 [`install-vscode.bat`](install-vscode.bat)）并重新加载窗口，避免重新修改桌面端 `app.asar`。Windows 全量安装可双击 [`install.bat`](install.bat)，macOS / Linux 可运行 `bash install.sh`；两个脚本均会传入 `--with-plugin` 一并安装可选的社区中文插件。若仅需中文交互规则与诊断技能而不修改客户端文件，可单独运行 `node cli.js install-plugin`。

> [!WARNING]
> **macOS 桌面更新验签提示**：桌面汉化会对应用执行本地临时签名（ad-hoc）。自 v3.3.74 起，安装器会在备份前提示应用内更新的验签风险。Apple Silicon 用户在 [2.33.1 → 2.34.0](https://github.com/yiheng8023/antigravity-chinese/issues/12) 和 [2.41.1 → 2.42.0](https://github.com/yiheng8023/antigravity-chinese/issues/12#issuecomment-7900199611) 升级时均遇到验签失败。若更新失败，请退出应用并从 [官方 DMG](https://antigravity.google/download) 重新安装完整 Antigravity App，核对版本后再应用对应汉化。仅还原 `app.asar` 无法恢复整个应用的 Google 签名。

### 常用管理命令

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

| 命令 | 说明 |
| --- | --- |
| `check` | 检查 Node.js、npx、桌面安装路径与进程状态 |
| `status` / `status:vscode` | 检查桌面端与 VS Code 扩展的本地补丁标记（桌面探测时若 `app.asar` 缺失且留有 `app.asar.swap-old`，会尝试移回原位） |
| `install:vscode` / `restore:vscode` | 单独安装或还原 VS Code 扩展汉化 |
| `install-plugin` / `uninstall-plugin` | 单独安装或卸载可选的社区中文插件 |
| `restore` | 从备份还原桌面端和已打补丁的 VS Code 扩展并卸载全局插件；带 `--path` 时仅还原指定目标（缺少有效备份可能导致还原失败） |
| `launch` / `watch` | 启动或监听桌面端（可能自动安装桌面补丁，详见 `node cli.js help`） |

### 自定义路径与便携 / 远端环境

```bash
node cli.js install --path "<安装目录或 app.asar>"
node cli.js restore --path "<安装目录或 app.asar>"
node cli.js install:vscode --path "<扩展目录>"
```

- **Linux VS Code Server**：`install:vscode`、`status:vscode` 和 `restore:vscode` 也会探测 `~/.vscode-server/extensions`；两处共存时默认选 `~/.vscode/extensions`，处理远端副本请在远端终端通过 `--path` 指定实际目录。
- **Linux 解压便携版**：自动探测 `~/Applications/Portable`、`~/Applications` 及本工具同级目录下的 `Antigravity`、`antigravity`、`Antigravity-x64` 或 `Antigravity-arm64`；多份共存时请传入 `--path`。

```bash
bash install.sh --path "$HOME/Applications/Portable/Antigravity"
bash uninstall.sh --path "$HOME/Applications/Portable/Antigravity"
```

`install.sh` 会同时安装社区中文插件；仅处理指定桌面副本请使用 `node cli.js install --path`。安装器保留原有 unpacked 标记并在替换前逐文件比对外置文件，不支持安全保留的布局时将中止。当前 CLI 桌面流程基于 ASAR，`core/cdp-client.js` 为独立的协议开发模块。

## 📁 项目文件结构

本项目完整公开源码与目录布局，所有变更均可通过 Git 提交历史追溯：

```text
antigravity-chinese/
├── cli.js                                 # 跨平台生命周期管理入口（安装、状态、还原、插件）
├── package.json                           # 版本元数据、依赖与 npm 脚本入口
├── install.bat / uninstall.bat            # Windows 桌面与插件一键安装 / 卸载脚本
├── install-vscode.bat / restore-vscode.bat# Windows VS Code 扩展独立安装 / 还原脚本
├── launch.bat                             # Windows 启动辅助脚本
├── install.sh / uninstall.sh              # macOS / Linux 一键安装 / 卸载脚本
├── core/                                  # 核心运行时与补丁引擎
│   ├── i18n-runtime.js                    #   桌面与 Webview 共用翻译引擎、缓存与内容保护边界
│   ├── vscode-patch.js                    #   VS Code 扩展清单补丁、备份还原与本地 Webview 代理
│   ├── asar-unpack.js                     #   ASAR unpacked 布局读取与替换前逐文件一致性校验
│   ├── cdp-client.js                      #   独立的 CDP 协议模块（供开发集成）
│   ├── official-plugin-description-source.js # 官方与合作伙伴插件短介绍来源校验
│   ├── ui-source-checks.js                #   配额周期、本机标签与推荐卡片来源核验
│   ├── swarm-frame-patch.js               #   内置 Swarm 与 Apps iframe 补丁加载器
│   ├── swarm-i18n.js                      #   Swarm 面板限定作用域汉化脚本
│   └── apps-i18n.js                       #   Google Cloud Apps 面板限定作用域汉化脚本
├── dict/                                  # 分层词库源码与生成产物
│   ├── src/                               #   可编辑源文件
│   │   ├── core/common.json               #     通用原子词条
│   │   ├── ctx/                           #     按场景分类的词条（desktop-remote / permissions / plugins / settings）
│   │   └── rules/patterns.json            #     锚定正则与动态模板规则
│   ├── scoped/                            #   限定作用域词库（不合并进全局 exact）
│   │   ├── official-plugin-descriptions.json #   官方与合作伙伴插件短介绍映射
│   │   ├── swarm.json                     #     Swarm 面板词库
│   │   └── google-cloud-apps.json         #     Apps 面板词库
│   └── zh-CN.json                         #   构建生成的向后兼容词库
├── dist/
│   └── zh-CN.bundle.json                  # 构建生成的发布词库包
├── plugins/chinese-toolkit/               # 可选社区中文插件（交互规则与诊断技能）
├── tools/                                 # 构建、对照与一致性检查工具
│   ├── build-dict.js                      #   分层词库构建与重复 Key / 语法门禁
│   ├── dict-source.js                     #   词库源文件解析与规则查重
│   ├── ui-inventory.js                    #   组件文案清单与三方目录核验
│   ├── compare-ui-catalogs.js             #   原包英文 / 简中 / 项目译文三方比对引擎
│   ├── compare-plugin-catalog.js          #   公开插件目录快照离线比对工具
│   ├── drift-detector.js                  #   前端候选文案漂移扫描工具
│   ├── release-docs.js                    #   双语 README 版本、命令与公告一致性校验
│   └── ultimate-consistency-audit.js      #   全局静态一致性体检工具
├── test/                                  # 自动化测试套件与组件清单基准
│   ├── fixtures/                          #   历代版本组件文案清单（2.32.1 ~ 2.43.0）与性能基线
│   ├── helpers/                           #   测试辅助工具
│   └── *.js                               #   语法、语义、边界、ASAR、VS Code、性能等 15 套测试
├── docs/
│   ├── assets/sponsoring/                 # 自愿赞助二维码资源
│   └── maintenance/                       # 历代上游适配、内容边界与修复维护记录（见 README.md 索引）
├── .github/                               # CI 工作流（Windows / macOS / Ubuntu × Node 18/20/22）与模板
├── README.md / README.en.md               # 中英文说明文档
├── CONTRIBUTING.md                        # 贡献规范与更新维护发版流程
├── AGENTS.md / CODE_OF_CONDUCT.md         # 维护约定与社区行为准则
└── SECURITY.md / LICENSE                  # 安全政策与 MIT 许可证
```

## 🛠️ 开发、检查与维护

词库源文件位于 `dict/src/`，`dict/zh-CN.json` 与 `dist/zh-CN.bundle.json` 为构建产物，请勿仅修改生成文件。

```bash
npm run build:dict
# 运行全套自动化测试（聚合 15 套测试入口）
npm test
npm run audit
npm run audit:ui -- --bundle "<official-main.js>" --catalog "<i18n/en.json>"
# 可选，按 ID 对照原包英文、原包简中和项目译文。省略 --report 只看摘要
npm run audit:ui -- --bundle "<official-main.js>" --catalog "<i18n/en.json>" --zh-catalog "<i18n/zh-CN.json>" --report "tools/ui-comparison.json"
```

- **测试与 CI 覆盖**：涵盖 DOM/代码及用户内容边界、黄金语义、CDP、菜单、ASAR、路径探测、词库质检、VS Code、Swarm、Apps 与渲染性能回归（数量以当前输出为准）。CI 覆盖 Windows、macOS、Ubuntu × Node.js 18/20/22。
- **内容边界保护**：明确保留消息正文、Markdown、文件树、路径导航、文件引用、项目/会话名称、CSV 单元格、工作区信任路径及自定义扩展的作者内容，同时保持对应固定操作按钮与统计标签的汉化。详见 [用户内容保护维护记录](docs/maintenance/user-content-boundaries.md) 与 [自定义扩展内容边界记录](docs/maintenance/customization-content-boundaries.md)。
- **三方对照与混合语言检查**：2.41.1 至 2.43.0 的前端脚本使用独立消息 ID，清单核对与漂移分析需同时传入同一原包的 `main.js` 与 `i18n/en.json`（旧版内嵌文案可省略 `--catalog`）。对可解析但哈希未核实的输入，工具会输出未验证预览并以非零状态退出；明细报告含原包文案，请仅留在本机。详见 [三方对照和混合语言回归](docs/maintenance/native-zh-cn-2.41.2.md#三方对照和混合语言回归)。

```bash
npm run scan:drift -- "<frontend-bundle.js>" --catalog "<i18n/en.json>" --report "<report.json>"
```

`scan:drift` 仅分析指定前端的候选字符串，跳过本机技能和插件清单。缺少有效脚本时检查失败，没有候选文本时匹配率为未知。漂移报告会覆盖指定输出文件且可能包含本机路径，请留在本机；删除未观测词条前需核对其他入口与动态场景。

每次更新维护均遵循 [CONTRIBUTING.md 中的维护与发版流程](CONTRIBUTING.md#更新维护与发版)：核查官方日志、评估全局影响、按需修复、对齐文档、完成验证并回读发布结果。问题报告见 [SECURITY.md](SECURITY.md)。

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
