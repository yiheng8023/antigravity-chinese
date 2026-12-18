# Antigravity App 2.41.2 内置简中资源核查

2026-12-17，以 Windows x64 桌面版 2.41.2 和本项目 v3.3.74 为基线，另核对 Linux x64 历史包。**内置简中资源属实，6,957 是消息 ID 总数。** 2.40.1 的同一前端尚无这套目录。公开资料也不足以确认 Google 已普遍开放简中界面。建议保留现有安装方式，先把上游简中目录用于查漏和术语核对。

## 原帖和官方说明

[原帖](https://x.com/gaoyy9/status/2133421931169009850)称客户端自带 6,957 条简中消息，并展示了中文界面。截图中仍有 `Knowledge Work`、`Software Engineering` 和 `Remote`。消息 ID 数量不能直接换算成已翻译的控件数，截图也无法证明所有账户的开关状态。

[Google 更新日志](https://antigravity.google/docs/changelog/#rel-hub-2.41.2)将桌面版 2.41.2 列于 12 月 15 日，并注明版本分批推送。[App 更新明细](https://antigravity.google/api/changelog-details/hub.json)中该版只修复活跃会话意外退出登录的问题。查阅当时的 60 个版本条目和[设置文档](https://antigravity.google/docs/settings/)，未见简中界面正式开放公告或用户切换步骤。中文排版、流式文本和听写修复属于其他功能。

## 从哪个版本可以核实

从 [Google 历史下载页](https://antigravity.google/releases/)选取 Linux x64 相邻可下载版本，在内存中核对服务器提供的 CRC32C、压缩包完整性和语言服务器内嵌的 WebUI ZIP。未安装或启动两个 Linux 包。Windows 2.41.2 直接读取本机 `resources/bin/language_server.exe`，该文件和 `Antigravity.exe` 的 Google LLC 数字签名均有效。当前桌面 ASAR 已装本项目补丁，不能把整个安装目录视为原包。

| 样本 | WebUI 观察结果 | 与本项目记录的关系 |
| --- | --- | --- |
| [2.40.1 Linux x64](https://storage.googleapis.com/antigravity-public/antigravity-hub/2.40.1-4785096906113024/linux-x64/Antigravity.tar.gz) | 548 个 ZIP 条目，无 `i18n/`，主脚本中未见 `chrome.i18n.getMessage`、`enable-i18n` 或 `appConfigLocale` | 主脚本 SHA-256 与 [Windows 2.40.1](antigravity-2.40.1.md#上游变化与影响) 一致 |
| [2.41.1 Linux x64](https://storage.googleapis.com/antigravity-public/antigravity-hub/2.41.1-6030960702128128/linux-x64/Antigravity.tar.gz) | 565 个 ZIP 条目，16 份目录文件，含 `zh-CN` 和测试语言 `en-XA` | 主脚本和英文目录与 [Windows 2.41.1](antigravity-2.41.1.md#原包与词库) 的记录一致。该记录已指出语言开关和剩余英文 |
| Windows x64 2.41.2 | 主脚本、英文和简中目录的哈希均与 Linux 2.41.1 一致 | 前两项也和 [Windows 2.41.2 维护记录](antigravity-2.41.2.md#上游变化) 一致 |

官网更新日志有 2.41.0，核查时历史下载页未返回该版本的 App 安装包。可确认这套前端资源在 2.41.1 已随包提供，无法确定首发版本或账号开放时间。

| Windows 2.41.2 取样文件 | 字节数 | SHA-256 |
| --- | ---: | --- |
| `language_server.exe` | 239,342,232 | `6abd0be88f7091548d910f92d66f6d258531872d4f0e8c903748818f00ef8af3` |
| `main.js` | 14,952,541 | `2247c7df07f9863acd02d892f42d6f7510dca8bd547743c2d544a5f427185565` |
| `i18n/en.json` | 541,036 | `b1a549de4eddb7041a9c616c682123aa1a4e06954f449039acd6cc724ad622e4` |
| `i18n/zh-CN.json` | 685,230 | `a43512348a5147e769d1699a1ca9f4d7c9e62da4de8257ecb8c7de2da3ae417e` |

## 6,957 条里有多少中文

以字符串保存长 ID，逐项比较同一包内两份 JSON 的 `message`。键集完全一致。另用[项目现有清单工具](../../tools/ui-inventory.js)匹配主脚本中的直接调用并按 ID 去重。未直接匹配的 62 个 ID 不据此判废。

| 消息范围 | 总 ID | 含汉字 | 与英文完全相同 | 有变化但不含汉字 |
| --- | ---: | ---: | ---: | ---: |
| 完整目录 | 6,957 | 6,299 | 605 | 53 |
| 主脚本直接引用 | 6,895 | 6,240 | 602 | 53 |

含汉字按 Unicode `Script=Han` 计，混合文本也算。同文既包括 `OAuth`、`Ctrl+Enter` 等宜保留内容，也包括按钮和说明。53 条中可见标点、大小写和 `Skills` → `Skill` 等变化。两份目录的 `placeholders` 元数据和逐条 `$NAME$` 标记计数一致，仍需核对格式化结果。直接调用中有 117 个 ID 使用 ICU 复数模板，其中 105 个与英文完全相同，包括文件上传上限和自定义扩展 Token 计数。以上数字均不能换算为可见界面的翻译完成率。

英文目录去重后有 5,307 条原文，其中 170 条按 ID 对应多种简中结果，59 条在某些 ID 中保留英文。例子包括 `New` 的 4 个 ID 分别对应「新」「新」「新建」「新功能」，以及 `Apps` 的 2 个 ID 分别对应「应用」和原文。仅按英文建表会丢失语境。独立的 Google Cloud 连接卡片也不能由这两个 `Apps` ID 推断覆盖情况。

## 原包加载与本项目补译

主脚本读取宿主的 `enable-i18n` 开关。用上述原版主脚本中的语言加载函数做 10 组离线对照，控制开关值、语言来源和目录响应，未修改客户端开关或访问账号。开关关闭或缺省时，指定简中仍返回英文。开启后，测试中的有效语言按 URL、宿主配置、浏览器语言顺序选择。异步开关可使语言值从 `en` 变为 `zh-CN`，不能据此断言实际界面会闪英文。模拟简中目录返回 404 时回退英语，提供有效但空的 JSON 对象时，所测缺失 ID 返回空字符串。不要用只含补译项的文件覆盖完整目录。

以 [v3.3.74](https://github.com/yiheng8023/antigravity-chinese/tree/v3.3.74) 的 [2.41.1 组件清单](../../test/fixtures/app-2.41.1-ui.json)调用 `checkInventory`，主脚本和英文目录来源校验通过。147 条固定原文对应 154 个 ID，其中 119 条原文（124 个 ID）在简中目录仍保留英文。[现有翻译引擎](../../core/i18n-runtime.js)对这 119 条均能给出译文，含 118 条精确映射和 1 条规则。另 35 项组合或保留字段单独处理。这是面向近期改动选取的样本，不能外推全量。

将原包加载器返回值放入模拟控件，再加载本项目桌面脚本。对照英文、简中和目录请求失败三个场景，结果如下。

| 样本 | 英文或回退英语后加本项目 | 原生简中后加本项目 |
| --- | --- | --- |
| `General` | 通用 | 常规 |
| `Refresh plan and quota` 按钮的无障碍标签 | 刷新方案和额度 | 刷新方案和额度 |
| 与上条同文的模型名和用户消息 | 原文 | 原文 |
| `Fork` 菜单 | 分叉 | 分叉 |
| `Fork Conversation` 按钮和无障碍标签 | 分叉会话 | Fork 对话 |
| `Fork in New Git Worktree` 按钮 | 在新 Git 工作树中分叉会话 | 在新 Git 工作树中 Fork |

还验证了刷新按钮重新写入原文后能再次补译，用户消息中的「Fork 对话」保持原样。另运行 `node --test --test-name-pattern="^2\.41|model badges with leading icons" test/test-user-content.js`，19 项通过。以上为离线函数、字符串或模拟 DOM 验证，不代表原生中文已在真实账号、其他平台或 VS Code 中开启，也不代表第三方安装与卸载已经通过验收。

## 第三方工具改动了什么

[作者回复](https://x.com/gaoyy9/status/2133422500734460261)指向 Antigravity-ZH。核查版本为 [`5c00254`](https://github.com/a3974892-cmd/Antigravity-ZH/commit/5c00254cab8f69f390bbd71c2e3fbb5fb28ccdff)，无法确认截图使用的脚本与该提交完全一致。[作者标注的测试版本](https://github.com/a3974892-cmd/Antigravity-ZH/blob/5c00254cab8f69f390bbd71c2e3fbb5fb28ccdff/README.md#L37-L44)为 Windows 桌面版 2.41.1。[使用限制](https://github.com/a3974892-cmd/Antigravity-ZH/blob/5c00254cab8f69f390bbd71c2e3fbb5fb28ccdff/README.md#L62-L66)提到更新后需重做，WSL 与远程 SSH 不在适用范围内。本次仅审阅源码，未运行第三方工具。

[该仓库的已知情况和致谢](https://github.com/a3974892-cmd/Antigravity-ZH/blob/5c00254cab8f69f390bbd71c2e3fbb5fb28ccdff/README.md#L62-L97)也提到约 600 条英中同文，并说明基于他人分享的初版脚本改进。前一项可由两份原包独立验证。仅凭仓库和帖子无法确认初版的作者、使用的模型或截图所用的确切实现。

1. 安装脚本从 `language_server.exe` [提取前端资源](https://github.com/a3974892-cmd/Antigravity-ZH/blob/5c00254cab8f69f390bbd71c2e3fbb5fb28ccdff/tools/install-zh.ps1#L155-L201)，默认另存到 `%LOCALAPPDATA%\antigravity-zh\webui`。它[改写外置副本的 `main.js`](https://github.com/a3974892-cmd/Antigravity-ZH/blob/5c00254cab8f69f390bbd71c2e3fbb5fb28ccdff/tools/install-zh.ps1#L203-L298)，强制启用语言选择逻辑，保留随包的翻译文件。
2. 脚本[解包桌面程序并修改 `dist/languageServer.js`](https://github.com/a3974892-cmd/Antigravity-ZH/blob/5c00254cab8f69f390bbd71c2e3fbb5fb28ccdff/tools/install-zh.ps1#L336-L392)，为本机启动路径添加 `--locale zh-CN` 和 `--web_bundle_path`。随后[切换到 `resources\app` 目录](https://github.com/a3974892-cmd/Antigravity-ZH/blob/5c00254cab8f69f390bbd71c2e3fbb5fb28ccdff/tools/install-zh.ps1#L401-L443)，将现有 `app.asar` 移为 `app.asar.orig-zh`。这会改变安装目录和资源加载路径。
3. [卸载脚本](https://github.com/a3974892-cmd/Antigravity-ZH/blob/5c00254cab8f69f390bbd71c2e3fbb5fb28ccdff/tools/uninstall-zh.ps1#L56-L104)发现已有 `app.asar` 时保留它并清理工具备份。缺失时会移回备份，即使发现版本不符也只警告。若先装本项目，第三方脚本可能[把已打补丁的 ASAR 当作原件](https://github.com/a3974892-cmd/Antigravity-ZH/blob/5c00254cab8f69f390bbd71c2e3fbb5fb28ccdff/tools/install-zh.ps1#L74-L89)。本项目的[还原逻辑](../../cli.js#L865-L914)依赖 `app.asar.bak` 和指纹，两套还原流程不能互换。建议避免叠装，切换前先用原工具还原并核对原包。

本机 2.41.2 原包备份中可以定位到上述脚本所查找的启动位置和 WebUI 语言配置。与备份逐字节比较，v3.3.74 安装后的 `dist/languageServer.js` 完全一致，`dist/main.js`、`dist/preload.js` 有变化。未发现第三方布局中的 `resources/app` 或 `app.asar.orig-zh`。这些检查没有实际执行两套补丁叠装。

## 初次核查建议

前两项已在下方的[三方对照和混合语言回归](#三方对照和混合语言回归)中落实。第三方安装布局检测仍是建议，现行安装和汉化方式保持不变。

1. **下次更新先做只读差异检查。** 在 `audit:ui` 已核对的主脚本和英文目录之外，建议增加同包简中目录的可选输入。按 ID、原文、占位符和调用点生成待复核清单，区分原生已覆盖、残留英文、混合术语和目录以外的内容。保留旧版没有目录时的检查。不要批量导入上游词库，也不要据此批量删词。
2. **把混合语言列入回归。** 优先复核会话分叉、上传上限、Token 计数和额度。用同名的用户消息、模型名和项目名作反例。例如主脚本可直接生成 `Weekly limit`，也可返回后端提供的同名字段，需结合[控件来源](../../test/test-user-content.js#L2355-L2378)判断。避免全局替换 `Fork`、`New` 等短词。
3. **保留现有默认路径。** 建议在安装前识别第三方解包布局和备份，提示用户核实还原来源，避免自动搬移或清除不属于本项目的文件。若上游公开语言入口，先在同版本干净客户端比较原生中文、现有补丁、原生中文加补译三种情况，检查首帧、弹窗、重新渲染和还原。只收缩实机确认已稳定覆盖的部分。桌面原生菜单、[独立应用页](antigravity-2.41.2.md#google-cloud-应用页)、Swarm 和 VS Code Webview 需分别验证。

## 三方对照和混合语言回归

2026-12-17 跟进。维护者按 ID 和控件语境决定是否补译。主分支新增维护工具和测试，并对齐 CLI 提示、双语说明与反馈模板。v3.3.74 发布包不含这些改动。此次未切换客户端语言、开启灰度功能、安装本机补丁或发版。

### 下次更新怎么查

从同一份原包取出主脚本、英文和简中目录，保持原始字节。将文件路径代入下列命令。项目译文来自仓库现有的 `dict/zh-CN.json` 和翻译引擎。全量明细含原包文案，仅供本机人工复核，勿提交。省略 `--report` 只看摘要。

```sh
npm run audit:ui -- --bundle "<main.js>" --catalog "<i18n/en.json>" --zh-catalog "<i18n/zh-CN.json>" --report "tools/ui-comparison.json"
node --test test/test-ui-catalogs.js
node --test --test-name-pattern="mixed language" test/test-user-content.js
```

- 退出码 0 表示本次给定范围的检查通过。省略简中目录时只核对既有清单与指定来源。完全不传原包只检查已保存的清单。
- 退出码 1 表示需要复核。可解析的新脚本、目录哈希变化或样本与目录不符时，三方检查给出 `sourceVerified: false` 的预览，不沿用已审查分类。缺失 ID、占位符不符或既有译文断言失败也会报错。分别查看 `ok`、`sourceVerified` 和 `errors`，来源匹配不代表译文正确。
- 退出码 2 表示输入或执行错误，例如参数缺失、目录格式错误、重复键、找不到直接调用或指定报告文件已存在。工具不会覆盖现有文件。旧版无消息目录时用原有的 `--bundle` 检查。

### 人工复核顺序

1. 核对报告首项 `catalogDiff.hashes` 与原包。报告的 `version` 指匹配的组件清单版本，客户端版本需独立记录。Windows 2.41.2 复用 2.41.1 清单，新增的简中哈希取自 Windows 2.41.2，并在 Linux 2.41.1 对照过。查看 `missing` 和每行 `placeholderIssues`，核对两个目录的参数定义、标记及项目候选中的变量。标记检查能发现重复、丢失和部分复数分支变化，不能解释完整 ICU 语法或验证最终渲染。
2. 在 `catalogDiff.rows` 中按字符串 ID 查 `english`、`chinese`、`project`。用 `callOffsets` 定位 UTF-8 解码后主脚本中的直接调用，位置为从 0 起算的 UTF-16 码元偏移。此处按字面量匹配，不解析动态拼接、别名或其他页面。查看 `ambiguous` 标出的同文多译，结合控件、相邻文案和 `preserveReason` 判断。相同英文可用于操作、标签、模型名和用户内容。
3. 优先复核 `project-only`（上游仍为英文，项目有候选）、`different`（上游和项目结果不同）及 `nativeRewrite`（把上游变化后的文本交给引擎仍可能再译）。`match` 区分精确匹配、规则和无候选。上游有变化可能只是标点或大小写。项目无静态候选也可能由专用组件处理。差异数不等于缺陷数。
4. 上游变化后逐项复核完整组件和保留理由，再更新[清单](../../test/fixtures/app-2.41.1-ui.json)的来源、消息 ID、`mixedSamples` 和正反例。实机可用时分别检查英文、原生简中和英语回退。保留独立页面、平台与版本的验收范围。

### 本次验证

- Windows x64 桌面 2.41.2，使用上表的同包文件。原有英文清单检查和三方命令均通过。按原包逐行核对 6,957 个 ID、6,936 处直接调用及对应的 6,895 个不同 ID。两个目录的 ID 无缺失，所查占位符无差异。三份输入逐字节保持一致，临时副本和明细报告已清理。原有 `scan:drift` 也识别出 6,895 个 ID。
- 直接调用中，207 个 ID 的简中与英文相同且项目有静态候选，1,812 个 ID 的两种结果不同。6 个可能再次翻译的 ID 均为 `Skills` → `Skill` →「技能」。这些是人工核对线索。已审查范围内仍为英文的 119 条固定原文均有项目译文。
- [混合语言测试](../../test/test-user-content.js)使用 8 个绑定原包 ID 的样本。桌面和 VS Code Webview 各测先英文后简中、先简中后回退英文。复用控件，检查标题和无障碍标签重写、上传上限、Token 计数和额度变化，以及用户消息、模型名、Markdown、代码和文件夹名保护。复数场景使用手工构造的格式化结果。原生 `Fork 对话` 和 `在新 Git 工作树中 Fork` 仍会保留，测试如实记录当前表现，未添加全局替换。
- Windows x64、Node.js 26.15.0 下 `npm test` 的 15 个入口通过，含[三方检查测试](../../test/test-ui-catalogs.js)和 4 组混合语言模拟。`npm run audit` 的 45 项检查通过。Node.js 24.24.0 也通过了三方检查和混合语言定向测试。跨平台自动化结果以对应提交的 [CI 记录](https://github.com/yiheng8023/antigravity-chinese/actions/workflows/ci.yml)为准。此次未实机验收真实账号的灰度开关、远程工作区、其他操作系统或新客户端。
- 一致性检查核对双语 README 当前版本、适配目标、命令参数与兼容公告。[v3.3.75](antigravity-2.42.0.md) 按[维护流程](../../CONTRIBUTING.md#更新维护与发版)撤下两份旧版公告，保留常规重装说明。CLI 的状态提示只报告本机文件与进程检查结果，实际界面和插件加载仍需单独验证。

### 只读工具与安装边界

上述检查不会执行上游脚本或修改原包。安装补丁是独立操作。将本机 v3.3.74 补丁与 2.41.2 备份对照，`app.asar` 内 `dist/` 下 202 个已打包的 JS 文件中，193 个字节一致，9 个有变化。包括 [preload 追加脚本及菜单处理](../../cli.js#L658-L717)和[面板翻译加载](../../core/swarm-frame-patch.js)。`dist/languageServer.js` 字节一致。[VS Code 安装器](../../core/vscode-patch.js#L841-L851)会写入本机扩展清单和入口，另生成 Webview 汉化脚本与本地代理。用户内容和计费、配额、权限判断不属于翻译目标。

[Antigravity 附加条款第 6 条](https://antigravity.google/terms/)限制修改或绕过运行时。[Google AI 开发者论坛中一位标注 Google 的答复者](https://discuss.ai.google.dev/t/google-ai-pro-account-suspended-possible-trigger-from-chinese-localization-plugin-or-2-3-office-machines/209365/4)在另一款中文包的讨论中明确表示不允许改动客户端或 UI 文件，亦说明无法确认个案停用原因。该回复不能证明具体用户因汉化而停用。后续适配应复核当时的适用条款、官方语言入口和支持的扩展方式。当前没有针对本项目的授权结论。
