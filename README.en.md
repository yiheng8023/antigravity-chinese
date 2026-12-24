# Community Chinese Localization for Google Antigravity

<p align="center">
  <a href="https://github.com/yiheng8023/antigravity-chinese/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/yiheng8023/antigravity-chinese/ci.yml?branch=main&amp;label=CI&amp;logo=github" alt="CI status"></a>
  <a href="https://github.com/yiheng8023/antigravity-chinese/releases/latest"><img src="https://img.shields.io/github/v/release/yiheng8023/antigravity-chinese?color=blue&amp;label=Release" alt="Latest release"></a>
  <a href="https://github.com/yiheng8023/antigravity-chinese/releases"><img src="https://img.shields.io/github/downloads/yiheng8023/antigravity-chinese/total?color=3388ff&amp;logo=github&amp;label=Asset%20downloads" alt="Release asset downloads"></a>
  <a href="https://github.com/yiheng8023/antigravity-chinese/stargazers"><img src="https://img.shields.io/github/stars/yiheng8023/antigravity-chinese?logo=github&amp;color=ffaa00" alt="GitHub stars"></a>
  <a href="https://github.com/yiheng8023/antigravity-chinese/network/members"><img src="https://img.shields.io/github/forks/yiheng8023/antigravity-chinese?logo=github&amp;color=grey" alt="GitHub forks"></a>
  <img src="https://img.shields.io/badge/Node.js-%3E%3D18-brightgreen?logo=node.js" alt="Minimum Node.js version is 18">
  <a href=".github/workflows/ci.yml"><img src="https://img.shields.io/badge/CI%20platforms-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey" alt="CI platforms are Windows, macOS, and Linux"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/yiheng8023/antigravity-chinese?color=green" alt="MIT license"></a>
</p>

<p align="center">
  <a href="README.md">简体中文</a> | <a href="README.en.md">English</a>
</p>

**v3.3.77** targets **Antigravity App 2.43.1 / VS Code extension 1.14.0** (compatible with 2.43.0). After updating the desktop client to **2.43.1**, **if native Chinese is already rolled out and meets your needs, you can stay on the built-in language without reinstalling the desktop patch**; if it has not reached your account yet, or you still need coverage for uncovered surfaces such as desktop native menus, plugin descriptions, community-reviewed terminology or the VS Code extension, **v3.3.77 can be reused directly—just save your work, quit the client completely and rerun the installer.** This release carries forward full 2.43.0 incremental support (Workspace Trust and Restricted Mode, enhanced file viewer, theme apply controls, click-to-load external images in Markdown, split `Models` and `Usage` settings, Remote Control instances, model selector tooltips, voice picker updates, official plugin descriptions, duplicate-project dialog prompts and unified feedback wording), while publishing the full repository layout.

> [!IMPORTANT]
> **Official Native Chinese Rollout & Project Sunset Roadmap**
>
> Google has started rolling out built-in internationalization (`Settings > Appearance > Language`) gradually in Antigravity App 2.43.0 / 2.43.1. The feature is still in staged rollout, and native Chinese coverage for desktop main-process menus, system dialogs and the VS Code extension remains to be observed in future releases.
>
> **2.43.1 is a minor hotfix with unchanged English and Simplified Chinese catalogs: if native Chinese already meets your needs, there is no need to reinstall the desktop patch; for uncovered surfaces or community-reviewed terminology, v3.3.77 can be reused directly by rerunning the installer after updating.** Until native Chinese support is broadly available, this project will remain under restrained maintenance. **Once Google ships comprehensive native Chinese support, this project will gradually scale back coverage, provide smooth restore guidance back to the unmodified official client, and formally retire.** After retirement, the repository will be converted into a **public read-only GitHub Archive**, permanently preserving all source code, human-reviewed terminology dictionaries, boundary protection tools and maintenance records for official reference and community learning.
>
> Thank you to every developer and user for your support, feedback, testing and contributions along the way.

- **Community-maintained & reversible**: Provides local Chinese patches, versioned backup and restore for the desktop app and VS Code extension, plus an optional Chinese interaction plugin.
- **Human-reviewed in context**: Translations match each control while preserving brand names, technical terms, model names and author content. Catalog checks read original files without modifying them.
- **Transparent scope**: The desktop patch backs up and repacks the local `app.asar`; the VS Code patch updates the local extension manifest and entry point and loads the Webview script through a local proxy. Review [Scope and terms of use](#scope-and-terms-of-use) before installing.

> [!NOTE]
> If the desktop app or VS Code extension reverts to English after an update and native Chinese does not yet cover your workflow, save your work, quit the client completely and rerun the installer (reload the VS Code window for the extension). If native Chinese on the desktop already meets your needs and only the VS Code extension needs localization, run `node cli.js install:vscode` (or [`install-vscode.bat`](install-vscode.bat) on Windows) and reload the window to avoid reinstalling the desktop patch. See the [desktop 2.43.1 compatibility record](docs/maintenance/antigravity-2.43.1.md), [2.43.0 maintenance record](docs/maintenance/antigravity-2.43.0.md), [VS Code 1.14.0 fix](docs/maintenance/vscode-1.14.0.md) and [macOS update test instructions](docs/maintenance/antigravity-2.41.1.md#mac-实机复测步骤).

## 📊 Support & Verification

| Surface | Implementation | Verified scope |
| --- | --- | --- |
| Antigravity App | ASAR preload, native menu/dialog text, versioned backup and restore | On Windows x64 with 2.43.1, the original frontend and both language catalogs were verified (byte-identical catalogs to 2.43.0; v3.3.77 can be reused directly by reinstalling), install/reinstall/restore and 378 unpacked files passed on an isolated copy, and the live Appearance screen was rechecked (the test account has not yet received the native `Language` rollout). Earlier 2.43.0 live verification covered the main UI, context window, model tooltips, plugin environment switcher, sidebar offline badge and voice picker (final minor wording tweaks for feedback labels and the duplicate-project prompt passed automated tests and copy verification); macOS / Linux 2.43.0 / 2.43.1 were not verified on hardware. See the [portable installation record](docs/maintenance/linux-portable-install.md) for Linux x64 2.33.0. |
| VS Code extension | Manifest, native menu and notification translation, local Webview proxy, separate backup/restore | The chat panel and More Actions menu displayed Chinese in VS Code 1.151.1 with extension 1.14.0 on Windows x64. Install, reinstall, restore and proxy checks passed on a copy. See [1.14.0 verification notes](docs/maintenance/vscode-1.14.0.md). |
| Community Chinese plugin | Chinese interaction rules and maintenance diagnostics | Optional, maintained by the antigravity-chinese community |
| Standalone IDE and other IDE extensions | No dedicated localization installer | No adaptation claim |
| Antigravity CLI | Preserves upstream behavior | CLI binaries and terminal UI are unchanged |

Verified summaries from Google and partner catalogs reuse the same translation across Featured, Marketplace, Installed, plugin details and settings. Plugin names, publisher-authored command and skill instructions, custom content and unmatched fields remain verbatim. Earlier notes: [2.43.0](docs/maintenance/antigravity-2.43.0.md), [2.42.0](docs/maintenance/antigravity-2.42.0.md), [2.41.2](docs/maintenance/antigravity-2.41.2.md), [2.41.1](docs/maintenance/antigravity-2.41.1.md), [2.40.0](docs/maintenance/antigravity-2.40.0.md) and [2.35.0](docs/maintenance/antigravity-2.35.0.md). Gradually rolled-out features depend on account availability.

## 🚀 Installation & Usage

### Prerequisites & Quick Install

- Requires **Node.js >= 18** and `npm` / `npx` (initial dependency or ASAR-tool installation may require network access).
- Save your work and exit affected clients normally. `--force` skips the close confirmation and can cause loss of unsaved work.

```bash
npm install
node cli.js install
```

`install` detects the desktop app and VS Code extension and patches installed components only. If native Chinese on the desktop already meets your needs and only the VS Code extension needs localization, use `node cli.js install:vscode` (or [`install-vscode.bat`](install-vscode.bat) on Windows) and reload the window to avoid repacking the desktop `app.asar`. For full installation, Windows users can run [`install.bat`](install.bat) and macOS / Linux users can run `bash install.sh`; both wrappers pass `--with-plugin` to install the optional community plugin. To install only the Chinese interaction rules and diagnostic skill without modifying client files, run `node cli.js install-plugin`.

> [!WARNING]
> **macOS desktop updates**: The desktop patch applies a local ad-hoc signature. Since v3.3.74, the installer warns about update verification failures before creating a backup. An Apple Silicon user reported signature failures during updates from [2.33.1 to 2.34.0](https://github.com/yiheng8023/antigravity-chinese/issues/12) and [2.41.1 to 2.42.0](https://github.com/yiheng8023/antigravity-chinese/issues/12#issuecomment-7900199611). If this occurs, save your work, quit the app and reinstall the full Antigravity App from the [official DMG](https://antigravity.google/download). Confirm the version before reapplying a matching patch. Restoring `app.asar` alone cannot restore Google's signature for the whole app.

### Common Commands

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

| Command | Description |
| --- | --- |
| `check` | Checks Node.js, npx, desktop installation path and running processes |
| `status` / `status:vscode` | Checks local patch markers (during desktop detection, moves `app.asar.swap-old` back if `app.asar` is missing) |
| `install:vscode` / `restore:vscode` | Installs or restores the VS Code extension patch independently |
| `install-plugin` / `uninstall-plugin` | Installs or removes the optional community Chinese plugin |
| `restore` | Restores desktop and patched VS Code extension from backups and removes the global plugin; `--path` restores only the specified target (may fail without a valid backup) |
| `launch` / `watch` | Launches or watches the desktop app (may reinstall the desktop patch; see `node cli.js help`) |

### Custom Targets, Portable Builds & Remote SSH

```bash
node cli.js install --path "<installation directory or app.asar>"
node cli.js restore --path "<installation directory or app.asar>"
node cli.js install:vscode --path "<extension directory>"
```

- **Linux VS Code Server**: `install:vscode`, `status:vscode` and `restore:vscode` also check `~/.vscode-server/extensions`. When both locations exist, `~/.vscode/extensions` takes precedence; pass `--path` from the remote terminal to target the remote copy.
- **Linux portable archives**: Auto-detects `Antigravity`, `antigravity`, `Antigravity-x64` or `Antigravity-arm64` under `~/Applications/Portable`, `~/Applications` and beside this checkout. Pass `--path` when multiple copies exist.

```bash
bash install.sh --path "$HOME/Applications/Portable/Antigravity"
bash uninstall.sh --path "$HOME/Applications/Portable/Antigravity"
```

`install.sh` also installs the community plugin; use `node cli.js install --path` to patch only a specified desktop copy. The installer preserves unpacked flags and compares external file contents before replacement, aborting when a layout cannot be preserved safely. The desktop CLI uses ASAR; `core/cdp-client.js` is a standalone protocol module for development integration.

## 📁 Project Structure

The full repository layout is public and traceable through Git history:

```text
antigravity-chinese/
├── cli.js                                 # Cross-platform lifecycle CLI (install, status, restore, plugins)
├── package.json                           # Version metadata, dependencies and npm scripts
├── install.bat / uninstall.bat            # Windows desktop + plugin install / uninstall wrappers
├── install-vscode.bat / restore-vscode.bat# Windows VS Code extension install / restore wrappers
├── launch.bat                             # Windows launch helper
├── install.sh / uninstall.sh              # macOS / Linux install / uninstall wrappers
├── core/                                  # Runtime and patching engine
│   ├── i18n-runtime.js                    #   Shared translation engine, cache and content boundaries
│   ├── vscode-patch.js                    #   VS Code manifest patch, backup/restore and Webview proxy
│   ├── asar-unpack.js                     #   ASAR unpacked layout inspection and pre-swap verification
│   ├── cdp-client.js                      #   Standalone CDP protocol module for development integration
│   ├── official-plugin-description-source.js # Origin verification for official/partner plugin summaries
│   ├── ui-source-checks.js                #   Quota window, local-machine and suggestion card verification
│   ├── swarm-frame-patch.js               #   Loader for built-in Swarm and Apps iframe patches
│   ├── swarm-i18n.js                      #   Scoped localization runtime for the Swarm pane
│   └── apps-i18n.js                       #   Scoped localization runtime for Google Cloud Apps
├── dict/                                  # Layered dictionary sources and generated outputs
│   ├── src/                               #   Editable source files
│   │   ├── core/common.json               #     General atomic UI entries
│   │   ├── ctx/                           #     Context-grouped entries (desktop-remote / permissions / plugins / settings)
│   │   └── rules/patterns.json            #     Anchored regex and dynamic template rules
│   ├── scoped/                            #   Scoped dictionaries (not merged into global exact)
│   │   ├── official-plugin-descriptions.json #   Verified official and partner plugin summaries
│   │   ├── swarm.json                     #     Swarm pane dictionary
│   │   └── google-cloud-apps.json         #     Google Cloud Apps dictionary
│   └── zh-CN.json                         #   Generated backward-compatible dictionary
├── dist/
│   └── zh-CN.bundle.json                  # Generated release dictionary bundle
├── plugins/chinese-toolkit/               # Optional community plugin (Chinese rules & diagnostic skill)
├── tools/                                 # Build, comparison and consistency-audit utilities
│   ├── build-dict.js                      #   Layered dictionary builder with duplicate-key and syntax gates
│   ├── dict-source.js                     #   Source parser and regex deduplication helper
│   ├── ui-inventory.js                    #   Component inventory and three-way catalog verifier
│   ├── compare-ui-catalogs.js             #   English / Simplified Chinese / project comparison engine
│   ├── compare-plugin-catalog.js          #   Offline public marketplace snapshot comparator
│   ├── drift-detector.js                  #   Heuristic frontend string drift scanner
│   ├── release-docs.js                    #   Bilingual README version, command and notice checker
│   └── ultimate-consistency-audit.js      #   Static ecosystem consistency auditor
├── test/                                  # Automated test suites and inventory fixtures
│   ├── fixtures/                          #   Reviewed UI inventories (2.32.1–2.43.0) and perf baselines
│   ├── helpers/                           #   Shared test helpers
│   └── *.js                               #   15 suites covering lint, semantics, boundaries, ASAR, VS Code & perf
├── docs/
│   ├── assets/sponsoring/                 # Voluntary sponsorship QR assets
│   └── maintenance/                       # Release adaptations, boundary records and bug fixes (indexed in README.md)
├── .github/                               # CI workflow (Windows / macOS / Ubuntu × Node 18/20/22) & templates
├── README.md / README.en.md               # Bilingual documentation
├── CONTRIBUTING.md                        # Contribution guidelines and release workflow
├── AGENTS.md / CODE_OF_CONDUCT.md         # Maintenance conventions and code of conduct
└── SECURITY.md / LICENSE                  # Security policy and MIT license
```

## 🛠️ Development, Audits & Maintenance

Edit dictionary sources under `dict/src/`. Both `dict/zh-CN.json` and `dist/zh-CN.bundle.json` are generated outputs.

```bash
npm run build:dict
# Run all automated tests (aggregating 15 test suites)
npm test
npm run audit
npm run audit:ui -- --bundle "<official-main.js>" --catalog "<i18n/en.json>"
# Optional three-way comparison by ID. Omit --report for a summary only
npm run audit:ui -- --bundle "<official-main.js>" --catalog "<i18n/en.json>" --zh-catalog "<i18n/zh-CN.json>" --report "tools/ui-comparison.json"
```

- **Tests & CI**: Covers DOM/code and user-content boundaries, golden translations, CDP, menus, ASAR, discovery, proofreading, VS Code, Swarm, Apps and runtime performance (counts reflect current script output). CI covers Windows, macOS and Ubuntu with Node.js 18/20/22.
- **Content boundaries**: Preserves message bodies, Markdown, file trees, path breadcrumbs, file references, project/conversation names, CSV cell data, workspace trust paths and customization author content while translating fixed controls and counters. See the [user-content boundary record](docs/maintenance/user-content-boundaries.md) and [customization content record](docs/maintenance/customization-content-boundaries.md).
- **Three-way comparison & mixed-language checks**: Frontends from 2.41.1 through 2.43.0 use separate message IDs; pass both `main.js` and `i18n/en.json` from the same package (omit `--catalog` for older inline bundles). Readable inputs with unrecognized hashes produce an unverified preview and nonzero exit code. Keep detailed reports local because they contain upstream text. See [catalog comparison and mixed-language tests](docs/maintenance/native-zh-cn-2.41.2.md#三方对照和混合语言回归).

```bash
npm run scan:drift -- "<frontend-bundle.js>" --catalog "<i18n/en.json>" --report "<report.json>"
```

`scan:drift` samples text from the specified frontend and skips local skills and plugin manifests. A missing bundle fails the check and zero candidates leaves the match rate unknown. Drift reports overwrite the target file and can include local paths—keep them local, and check other entry points and dynamic UI states before removing unseen entries.

Every update follows the [maintenance and release workflow](CONTRIBUTING.md#更新维护与发版): inspect official release notes, assess impact, fix as needed, align docs, verify and read back published artifacts. See [SECURITY.md](SECURITY.md) for reporting issues.

---

## 💖 Voluntary Sponsoring & Support

If the Antigravity Chinese Localization Toolkit has benefited your work and daily development, and you would like to support ongoing maintenance, documentation improvements, automated testing, and version updates, voluntary donations of any amount are deeply appreciated. Sponsorship is entirely voluntary and does not constitute any service-level agreement.

- **RMB Sponsorship**: Scan the WeChat Pay or Alipay QR codes below.
- **Cross-Border / Other Currencies**: Use our **[PayPal Sponsoring Link](https://www.paypal.com/ncp/payment/LNTF8KXGJXMZY)**. Accepted currencies, payment methods, and exchange rates are subject to PayPal's checkout page.

Please verify the payee name shown on the checkout page before confirming payment. Thank you for your support of open-source software!

<table>
  <tr>
    <td align="center"><strong>WeChat Pay (RMB)</strong><br><img src="docs/assets/sponsoring/wechat-pay.png" alt="WeChat Pay Donation QR Code" width="260"></td>
    <td align="center"><strong>Alipay (RMB)</strong><br><img src="docs/assets/sponsoring/alipay.png" alt="Alipay Donation QR Code" width="260"></td>
  </tr>
</table>

---

## 👥 Contributors

Thank you to everyone who helps maintain, test, and improve the localization. GitHub counts commit authors on the default branch. We also recognize reports, reproduction steps, and design proposals here.

| Contributor | Contribution |
| --- | --- |
| <a href="https://github.com/yiheng8023"><img src="https://avatars.githubusercontent.com/u/127850894?s=64&v=4" width="32" height="32" alt="" /> yiheng8023</a> | Maintains the localization, reviews changes, and publishes releases. |
| <a href="https://github.com/XuanChuYun"><img src="https://avatars.githubusercontent.com/u/29687766?s=64&v=4" width="32" height="32" alt="" /> XuanChuYun</a> | Shared comparison screenshots on macOS that helped clarify localization coverage for the Antigravity App and IDE. [Issue #5](https://github.com/yiheng8023/antigravity-chinese/issues/5) |
| <a href="https://github.com/a705876883-arch"><img src="https://avatars.githubusercontent.com/u/250879823?s=64&v=4" width="32" height="32" alt="" /> a705876883-arch</a> | Proposed a fix for unintended translation of user content and supplied reproduction and regression cases. [PR #6](https://github.com/yiheng8023/antigravity-chinese/pull/6) |
| <a href="https://github.com/fansID512"><img src="https://avatars.githubusercontent.com/u/103017881?s=64&v=4" width="32" height="32" alt="" /> fansID512</a> | Provided detailed environment information, reproduction steps and comparison observations that helped diagnose settings stutter. [Issue #8](https://github.com/yiheng8023/antigravity-chinese/issues/8) |
| <a href="https://github.com/MizuIro-H"><img src="https://avatars.githubusercontent.com/u/123630455?s=64&v=4" width="32" height="32" alt="" /> MizuIro-H</a> | Reproduced the portable Linux detection problem on Bazzite, proposed a fix, and verified installation. [Issue #9](https://github.com/yiheng8023/antigravity-chinese/issues/9) |
| <a href="https://github.com/tangyixiao"><img src="https://avatars.githubusercontent.com/u/115929632?s=64&v=4" width="32" height="32" alt="" /> tangyixiao</a> | Reported ambiguous permission preset labels, contributed a fix and regression tests, and verified the global settings UI. [PR #11](https://github.com/yiheng8023/antigravity-chinese/pull/11) |
| <a href="https://github.com/Qiinn-71"><img src="https://avatars.githubusercontent.com/u/262174075?s=64&v=4" width="32" height="32" alt="" /> Qiinn-71</a> | Compared three installation states on Apple Silicon and checked versions and signatures after restart. Reproduced the 2.41.1 to 2.42.0 update failure on an M4 and tested re-signing and restore separately. [Issue #12](https://github.com/yiheng8023/antigravity-chinese/issues/12) · [Retest](https://github.com/yiheng8023/antigravity-chinese/issues/12#issuecomment-7900199611) |
| <a href="https://github.com/mitang-ai"><img src="https://avatars.githubusercontent.com/u/275678971?s=64&v=4" width="32" height="32" alt="" /> mitang-ai</a> | Proposed and tested Swarm UI and slash-command search highlight changes, shared a plugin detail translation proposal, and contributed proposals and test cases for quota panels, references without a URI, and in-chat plugin suggestions. [PR #14](https://github.com/yiheng8023/antigravity-chinese/pull/14) · [Issue #15](https://github.com/yiheng8023/antigravity-chinese/issues/15) · [PR #37](https://github.com/yiheng8023/antigravity-chinese/pull/37) |
| <a href="https://github.com/Kame-Lanlan"><img src="https://avatars.githubusercontent.com/u/152709450?s=64&v=4" width="32" height="32" alt="" /> Kame-Lanlan</a> | Reported a support gap for the Antigravity extension installed under `.vscode-server` on Linux. [Issue #23](https://github.com/yiheng8023/antigravity-chinese/issues/23) |
| <a href="https://github.com/BH-0"><img src="https://avatars.githubusercontent.com/u/92411549?s=64&v=4" width="32" height="32" alt="" /> BH-0</a> | Reproduced the panel loading failure over Remote SSH on Ubuntu and provided the environment, reload steps, backend readiness log, and analysis of the forwarding port mismatch. [Issue #23 reproduction](https://github.com/yiheng8023/antigravity-chinese/issues/23#issuecomment-7209393590) |
| <a href="https://github.com/jobs-y"><img src="https://avatars.githubusercontent.com/u/164606299?s=64&v=4" width="32" height="32" alt="" /> jobs-y</a> | Reported that the desktop `@` file picker translated highlighted parts of file names and provided a screenshot to help reproduce it. [Issue #38](https://github.com/yiheng8023/antigravity-chinese/issues/38) |
| <a href="https://github.com/Bigdiving"><img src="https://avatars.githubusercontent.com/u/245484118?s=64&v=4" width="32" height="32" alt="" /> Bigdiving</a> | Diagnosed and fixed Webview script truncation in the VS Code extension 1.14.0 on Windows x64, added a proxy regression test, verified the fix after reloading the window and reported three untranslated manifest fields. [PR #49](https://github.com/yiheng8023/antigravity-chinese/pull/49) |

---

## 📈 Star History & Community Growth

[![Star History Chart](https://api.star-history.com/svg?repos=yiheng8023/antigravity-chinese&type=Date)](https://star-history.com/#yiheng8023/antigravity-chinese&Date)

---

## ⚠️ Disclaimer & Compliance

1. **Non-Official Project**: This project is an independent open-source localization utility developed by the open-source community. It is **NOT** an official product of Google LLC and is neither affiliated with nor endorsed by Google LLC or its subsidiaries.
2. **Trademark Notice**: `Google`, `Google Antigravity`, `Gemini`, `Chrome`, and related trademarks, product names, and copyrights are the property of their respective owners.
3. This toolkit is intended for personal learning, technical research and Chinese localization. It **does not distribute the official client, its complete bundled scripts or complete message catalogs**.
4. The localization scripts process UI text locally and send no telemetry to the maintainers. The official client and extension still use the network. Redact account details, paths, keys and conversation content before reporting issues. See the [security policy](SECURITY.md).

### Scope and terms of use

[Section 6 of the Antigravity Additional Terms](https://antigravity.google/terms/) restricts changes to or bypasses of the runtime and permits using the unmodified harness through supported interfaces. The [Google Terms of Service](https://policies.google.com/terms?hl=en) also restrict software modifications. A [Google AI Developers Forum reply about another Chinese language pack](https://discuss.ai.google.dev/t/google-ai-pro-account-suspended-possible-trigger-from-chinese-localization-plugin-or-2-3-office-machines/209365/4) says that modifying the client or its UI files is prohibited and that moderators cannot determine the reason for an individual suspension. Both the desktop and VS Code patches modify local files. Backups and restoration do not establish official permission. Check the terms that apply to you before use.

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).
