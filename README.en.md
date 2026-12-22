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

**v3.3.76** targets **Antigravity App 2.42.0 / VS Code extension 1.14.0**. It fixes a truncated localization script in the VS Code chat panel and translates the More Actions submenu, the telemetry deprecation notice and the language server argument description.

**If you applied v3.3.74 or v3.3.75 to VS Code**, run `node cli.js install:vscode` from the new release directory and reload the VS Code window. If you only use the desktop app and it already displays Chinese, you can skip this update. See the [VS Code fix](docs/maintenance/vscode-1.14.0.md), [desktop 2.42.0 verification notes](docs/maintenance/antigravity-2.42.0.md) and [macOS update test instructions](docs/maintenance/antigravity-2.41.1.md#mac-实机复测步骤).

This community project provides local Chinese patches, backup and restore for the desktop app and VS Code extension, plus an optional Chinese interaction plugin. Verified summaries from the Google and partner catalogs use the same translation in Featured, Marketplace, Installed, plugin details, and settings. Plugin names, publisher-authored command and skill instructions, custom content, and unmatched fields retain their original text. See the [2.35.0 maintenance record](docs/maintenance/antigravity-2.35.0.md) for UI and installation coverage and the [Linux portable installation record](docs/maintenance/linux-portable-install.md) for portable path support.

**Human review and installation scope.** Maintainers review translations in the context of each control and record why some text stays unchanged. The catalog audit reads the original files without changing them. The desktop patch backs up and repacks the local `app.asar` with changes to UI scripts. The VS Code patch changes the local extension manifest and entry point and uses a local proxy to load the Webview translation script. Read [Scope and terms of use](#scope-and-terms-of-use) before installing.

If the desktop interface reverts to English after an update, save your work, quit the app completely and reinstall the desktop patch. After a VS Code extension update, rerun `node cli.js install:vscode` and reload the VS Code window.

## Support and verification

| Surface | Implementation | Verified scope |
| --- | --- | --- |
| Antigravity App | ASAR preload, native menu/dialog text, versioned backup and restore | On Windows x64 with 2.42.0 we checked the original frontend, both language catalogs, installation, reinstallation and restore. See the portable installation record for Linux x64 2.33.0. |
| VS Code extension | Manifest, native menu and notification translation, local Webview proxy, separate backup/restore | The chat panel and More Actions menu displayed Chinese in VS Code 1.151.1 with extension 1.14.0 on Windows x64. Installation, reinstallation, restore and proxy response checks passed on a copy. See [1.14.0 verification notes](docs/maintenance/vscode-1.14.0.md). |
| Community Chinese plugin | Chinese interaction rules and maintenance diagnostics | Optional, maintained by the antigravity-chinese community |
| Standalone IDE and other IDE extensions | No dedicated localization installer | No adaptation claim |
| Antigravity CLI | Preserves upstream behavior | CLI binaries and terminal UI are unchanged |

Earlier verification notes cover [2.41.2](docs/maintenance/antigravity-2.41.2.md), [2.41.1](docs/maintenance/antigravity-2.41.1.md) and [2.40.0](docs/maintenance/antigravity-2.40.0.md). Gradually rolled-out features depend on account availability.

## Installation and use

Requires Node.js **>=18** and npm/npx. Initial dependency or ASAR-tool installation may need network access. Save your work and exit the affected clients normally. The `--force` option skips the close confirmation and can cause loss of unsaved work. Run these commands from the repository.

```bash
npm install
node cli.js install
```

`install` detects the desktop app and VS Code extension and handles installed components. Windows users can run `install.bat`. On macOS or Linux, run `bash install.sh`. Both wrappers pass `--with-plugin` to install the optional community plugin too. To install only the Chinese interaction rules and diagnostic skill without modifying client files, run `node cli.js install-plugin`.

**macOS desktop updates.** The desktop patch applies a local ad-hoc signature. Since v3.3.74, the installer warns about update verification failures before creating a backup. An Apple Silicon user reported signature verification failures during updates from [2.33.1 to 2.34.0](https://github.com/yiheng8023/antigravity-chinese/issues/12) and [2.41.1 to 2.42.0](https://github.com/yiheng8023/antigravity-chinese/issues/12#issuecomment-7900199611). If this happens, save your work, quit the app and reinstall the full Antigravity App from the [official DMG](https://antigravity.google/download). Launch it to confirm the version before reapplying a compatible patch. Restoring `app.asar` alone cannot restore Google's signature for the whole app.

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

`check` checks Node.js, npx, the desktop installation path and running processes. `status` and `status:vscode` check for local patch markers. During desktop path detection, if `app.asar` is missing and `app.asar.swap-old` remains, the tool tries to move the old file back into place. The `launch` and `watch` commands can also reinstall the desktop patch. See `node cli.js help` for details. Open the relevant UI to verify the result.

`restore` attempts to restore the desktop app and patched VS Code extension from backups and removes this project's global plugin. With `--path`, it restores only the specified target. Restoration can fail without a valid backup. The client determines the display language after restoration. Keep installer-generated backups and reassess compatibility after official updates.

Custom targets:

```bash
node cli.js install --path "<installation directory or app.asar>"
node cli.js restore --path "<installation directory or app.asar>"
node cli.js install:vscode --path "<extension directory>"
```

On Linux, `install:vscode`, `status:vscode`, and `restore:vscode` also check `~/.vscode-server/extensions`. If both locations contain the extension, `~/.vscode/extensions` takes precedence. To select the remote copy explicitly, run the command in the remote terminal with `--path` set to its extension directory.

On Linux, the detector also looks under `~/Applications/Portable`, under `~/Applications`, and beside the toolkit checkout. It accepts `Antigravity`, `antigravity`, and the official extracted directory for the current architecture (`Antigravity-x64` or `Antigravity-arm64`). Pass `--path` to select a specific copy when several are installed.

```bash
bash install.sh --path "$HOME/Applications/Portable/Antigravity"
bash uninstall.sh --path "$HOME/Applications/Portable/Antigravity"
```

`install.sh` also installs the community plugin. To apply only the desktop patch to the selected copy, use `node cli.js install --path`. Restoration with `--path` applies only to the selected target.

The installer preserves unpacked flags and compares external file contents before replacement. It aborts when a layout cannot be preserved safely. The desktop CLI uses ASAR; `core/cdp-client.js` is a separate protocol module for development integration.

## Development and maintenance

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

Tests cover DOM/code and user-content boundaries, golden translations, CDP, menus, ASAR, discovery, proofreading, VS Code and regression cases. Read current output for counts. CI covers Windows, macOS and Ubuntu with Node.js 18/20/22.

Explicit content boundaries preserve message bodies, Markdown, file trees, path breadcrumbs, file references, project/conversation names and customization author content while fixed action buttons remain translated. See the [user-content boundary record](docs/maintenance/user-content-boundaries.md) and [customization content record](docs/maintenance/customization-content-boundaries.md) for evidence and validation scope.

The frontends from 2.41.1 through 2.42.0 use message IDs. For inventory and drift checks, supply both `main.js` and `i18n/en.json` from the same installation. Omit `--catalog` for older bundles with inline strings.

The three-way audit compares the English and Simplified Chinese catalogs from the same package with project translations by message ID. For readable inputs with unrecognized hashes, it produces an unverified preview and exits with a nonzero status. Detailed reports require a new file and contain upstream text. Keep them local. Reviewers decide which translations to add or remove. See [catalog comparison and mixed-language tests](docs/maintenance/native-zh-cn-2.41.2.md#三方对照和混合语言回归).

```bash
npm run scan:drift -- "<frontend-bundle.js>" --catalog "<i18n/en.json>" --report "<report.json>"
```

`scan:drift` samples text from the specified frontend and skips local skills and plugin manifests. A missing bundle fails the check. The match rate is unknown when there are no candidates. The drift report overwrites the specified output file and can include local paths. Keep it local. Check other entry points and dynamic UI states before removing unseen translations.

For every update, follow the [maintenance and release workflow](CONTRIBUTING.md#更新维护与发版): inspect official release notes, assess impact, fix as needed, align documentation, validate and read back the release. `AGENTS.md` and the community diagnostic skill point to that shared workflow.

`cli.js` manages lifecycle, `core/` holds runtime/protocol/extension/ASAR support, `tools/` builds and checks, `test/` covers regressions, and `docs/maintenance/` records evidence. See [SECURITY.md](SECURITY.md) and [CONTRIBUTING.md](CONTRIBUTING.md).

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
