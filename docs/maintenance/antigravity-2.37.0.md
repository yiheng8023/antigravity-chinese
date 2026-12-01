# Antigravity App 2.37.0 适配核查记录

本记录对照官方更新日志（[Changelog](https://antigravity.google/docs/changelog)，`2.37.0` 发布于 `2026-11-30`）与本机安装目录提取的 Windows x64 原版前端 bundle 及 `app.asar` 备份核对完成：

- 原版 `app.asar.bak`：`6,760,065` bytes，SHA-256 `7781b2aa00300902a2a3e2e5f6722eedc32216c290f426b47b767c7ce8c08e5f`（792 个 packed 文件，`pkgVersion: 2.37.0`）
- 提取自 `resources\bin\language_server.exe`（`215,160,320` bytes，SHA-256 `777e6d1cce5c93a9802d6dd47d708e330bbe1526cbc0b6a57db2b3cc0bf3023c`）的官方主前端 bundle `main.js`：`13,237,691` bytes，SHA-256 `110e74988a8684d678b77d2bdea5ac2c49da0759a1cf051761ad05000af613a6`
- 对照清单：[app-2.37.0-ui.json](../../test/fixtures/app-2.37.0-ui.json)（33 条核心 UI 文案 + 8 条结构保护边界，`node tools/ui-inventory.js` 全量校验通过）

## 1. 版本变化与词库增补

结合官方 `2.37.0` Changelog 与提取 bundle 源码实核，主要变化集中在以下界面：

- **Model selector 套餐未包含模型分组与底部升级栏**：新增 `Not available on your plan`、`, not available, opens in your browser`、`(opens in your browser)`、`Upgrade for access`、`Higher limits on AI Pro`、`Start paid Pro for Argon & Neon`、`Higher limits on AI Ultra`、`Upgrade to AI Ultra`、`Upgrade for highest rate limits` 等词条；套餐名（如 `Starter Quota` / `Antigravity Starter Quota` 及账户下发名称）与锁定行内的模型名、`New` 等徽标继续保持原文。
- **View Usage 低配额提示面板**：覆盖 `Daily limit` / `Daily Limit` 与 `<label>, resets in <duration>` 组合文案（已知分组名如 `Daily limit` / `Weekly limit` 按精确映射翻译，未知自定义名称保留原文并只翻译后半段重置时间），并修复了 React 将 `{n}% left` 拆为相邻文本节点时因数字更新导致的残留/错配问题（改为基于各子节点原始文本累加再统一重译）。
- **聊天插件建议卡片与登录不可用降级**：新增 `Suggested plugin:` 与 `Sign-in is currently unavailable.`；聊天消息容器内默认处于正文保护模式，新增白名单渲染辅助路径，仅对 `[data-testid="plugin-suggestion-card-unavailable"]`、`[data-testid="plugin-card-fallback"]` 与 `[data-testid="plugin-suggestion-card"]` 中的固定提示、`Retry loading sign-in for <name>` `aria-label` 及已核官方插件摘要进行翻译，严禁触碰聊天正文与用户/自定义插件名。
- **拖入链接标题与侧边栏会话提及胶囊**：为 `[data-quotable-inline]` 内的 `.context-scope-mention` 与无 `data-uri` 的 `[data-testid="entity-pill"]` 补齐原生保护，仅允许占位解析态 `Resolving link…` 译为 `正在解析链接…`，避免会话标题或网页标题误翻。
- **状态同步**：新增 `Checking access...`（`正在检查访问权限...`）。

## 2. 本轮校验边界

以下校验已完成，且**仅涵盖离线 bundle 核对、副本注入/还原测试与 DOM 仿真单测，未冷启动桌面 Electron 客户端执行人工目视实机验收**：

1. `npm run build:dict`：词典全量编译通过。
2. `node tools/ui-inventory.js --bundle <extracted-2.37.0-main.js>`：`uiCount: 33`、`preservedCount: 8`、`sourceVerified: true`（在 `test/test-regressions.js` 中对静态清单结构回归验证）。
3. 真实原版 `2.37.0` `app.asar` 副本注入验证（`cli.js install` → 幂等复装 → `cli.js restore`）：
   - 补丁后候选 `app.asar` SHA-256：`d834bb2c0b9e00eab393f098af2936a86db3528e01d42c07c41c2373626fd1ac`（幂等二次注入哈希一致）
   - 377 个外置文件对比一致，`restore` 后 SHA-256 精确还原为 `7781b2aa00300902a2a3e2e5f6722eedc32216c290f426b47b767c7ce8c08e5f`
4. `npm test`：包含 [test-user-content.js](../../test/test-user-content.js) 新增的两组 2.37.0 DOM 行为与保护边界回归测试在内全套单测全部通过。
