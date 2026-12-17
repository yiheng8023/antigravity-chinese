#!/usr/bin/env node

/**
 * Antigravity Chinese Localization CLI
 * Cross-platform patcher and lifecycle manager (Windows / macOS / Linux)
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { execSync } = require('child_process');
const { getUnpackArgs, verifyUnpackedOutput } = require('./core/asar-unpack');
const { patchSwarmFrames } = require('./core/swarm-frame-patch');
const { installOfficialPluginDescriptionSourceCheck } = require('./core/official-plugin-description-source');
const { installUiSourceChecks } = require('./core/ui-source-checks');

const PROJECT_ROOT = __dirname;
const DICT_PATH = path.join(PROJECT_ROOT, 'dict', 'zh-CN.json');
const RUNTIME_PATH = path.join(PROJECT_ROOT, 'core', 'i18n-runtime.js');
const {
  findVsCodeExtensionDir,
  isVsCodeExtensionPatched,
  installVsCodePatch,
  restoreVsCodePatch
} = require('./core/vscode-patch');

// Platform paths
function getCandidateAsarPaths(platform = os.platform(), homedir = os.homedir()) {

  if (platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || path.join(homedir, 'AppData', 'Local');
    const programFiles = process.env.ProgramFiles || 'C:\\Program Files';
    return [
      path.join(localAppData, 'Programs', 'antigravity', 'resources', 'app.asar'),
      path.join(programFiles, 'antigravity', 'resources', 'app.asar'),
      path.join(programFiles, 'Google Antigravity', 'resources', 'app.asar'),
      path.join(homedir, 'AppData', 'Roaming', 'antigravity', 'resources', 'app.asar'),
    ];
  } else if (platform === 'darwin') {
    return [
      '/Applications/Antigravity.app/Contents/Resources/app.asar',
      path.join(homedir, 'Applications', 'Antigravity.app', 'Contents', 'Resources', 'app.asar'),
    ];
  } else {
    // Linux
    const applicationsDir = path.join(homedir, 'Applications');
    const portableParents = new Set([
      path.join(applicationsDir, 'Portable'),
      applicationsDir,
      path.dirname(PROJECT_ROOT),
    ]);
    const portableNames = ['Antigravity', 'antigravity', `Antigravity-${process.arch}`];
    return [
      '/opt/antigravity/resources/app.asar',
      '/usr/lib/antigravity/resources/app.asar',
      '/usr/share/antigravity/resources/app.asar',
      path.join(homedir, '.local', 'share', 'antigravity', 'resources', 'app.asar'),
      ...Array.from(portableParents).flatMap(parent =>
        portableNames.map(name => path.join(parent, name, 'resources', 'app.asar'))
      ),
    ];
  }
}

// 冷启动断电与异常中断自愈守卫 (Cold-Boot Crash-Resilient Auto-Healing)
function tryRecoverSwappedAsar(targetAsarPath) {
  if (!targetAsarPath) return false;
  const swapOldPath = path.join(path.dirname(targetAsarPath), 'app.asar.swap-old');
  if (!fs.existsSync(targetAsarPath) && fs.existsSync(swapOldPath)) {
    try {
      fs.renameSync(swapOldPath, targetAsarPath);
      console.log(`🛡️ [冷启动崩溃自愈] 检测到断电/异常中断遗留的暂存文件 ${swapOldPath}，已自动安全复原为 ${targetAsarPath}！`);
      return true;
    } catch (e) {
      try {
        fs.copyFileSync(swapOldPath, targetAsarPath);
        fs.rmSync(swapOldPath, { force: true });
        console.log(`🛡️ [冷启动崩溃自愈] 通过降级复制成功复原 ${targetAsarPath}！`);
        return true;
      } catch (copyErr) {}
    }
  }
  return false;
}

function findAsarPath(customPath) {
  if (customPath) {
    const resolved = path.resolve(customPath);
    const isDirectory = fs.existsSync(resolved) && fs.statSync(resolved).isDirectory();
    const candidates = isDirectory ? [
      path.join(resolved, 'resources', 'app.asar'),
      path.join(resolved, 'app.asar'),
      path.join(resolved, 'Contents', 'Resources', 'app.asar')
    ] : [resolved];
    for (const candidate of candidates) {
      tryRecoverSwappedAsar(candidate);
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
    }

    console.error(`❌ 指定路径未找到 app.asar: ${customPath}`);
    process.exit(1);
  }

  const candidates = getCandidateAsarPaths();
  for (const p of candidates) {
    tryRecoverSwappedAsar(p);
    if (fs.existsSync(p) && fs.statSync(p, { throwIfNoEntry: false })?.isFile()) {
      return p;
    }
  }
  return null;
}

function isProcessRunning() {
  const platform = os.platform();
  try {
    if (platform === 'win32') {
      const stdout = execSync('tasklist /FI "IMAGENAME eq Antigravity.exe" /NH', { encoding: 'utf-8' });
      return stdout.toLowerCase().includes('antigravity.exe');
    } else {
      const stdout = execSync('pgrep -i antigravity || true', { encoding: 'utf-8' });
      return stdout.trim().length > 0;
    }
  } catch (e) {
    return false;
  }
}

function isProtectedEnvironment() {
  return Boolean(
    process.env.ANTIGRAVITY_AGENT ||
    process.env.ANTIGRAVITY_CONVERSATION_ID ||
    process.env.ANTIGRAVITY_AGENTAPI_EXE ||
    process.env.AGY_NO_KILL === '1' ||
    process.env.NODE_ENV === 'test'
  );
}

function confirmCloseClient(appName = 'Antigravity') {
  if (isProtectedEnvironment()) {
    console.warn(`\n🛡️ [安全保护拦截] 当前正运行于 ${appName} 智能体会话/受保护环境中，绝对禁止强杀或关闭宿主客户端！`);
    return false;
  }

  const args = process.argv.slice(2);
  if (args.includes('--force') || args.includes('-f') || args.includes('-y') || args.includes('--yes')) {
    return true;
  }

  if (!process.stdin.isTTY) {
    console.error(`\n⚠️ 检测到 ${appName} 客户端当前正在运行！`);
    console.error(`请先保存工作并正常退出客户端。--force 会跳过关闭确认，可能丢失未保存的工作。`);
    return false;
  }

  console.log(`\n⚠️ 检测到 ${appName} 客户端当前正在运行！`);
  console.log(`关闭客户端可能导致未保存的工作丢失。建议取消操作，保存工作并正常退出后重试。`);
  process.stdout.write(`👉 输入 [y/N] 确认关闭并继续 (默认 N 取消): `);

  try {
    const buffer = Buffer.alloc(1024);
    const bytesRead = fs.readSync(0, buffer, 0, 1024, null);
    const answer = buffer.toString('utf8', 0, bytesRead).trim().toLowerCase();
    if (answer === 'y' || answer === 'yes') {
      return true;
    }
  } catch (e) {}

  return false;
}

function closeAntigravitySafely() {
  // 安全铁律：严禁在 Antigravity 智能体会话内部或显式保护模式下强杀自身宿主进程！
  if (isProtectedEnvironment()) {
    console.warn('🛡️ [安全保护拦截] 检测到当前运行于 Antigravity 智能体会话或受保护环境中，已严正拦截强杀宿主进程，防止会话与客户端崩溃！');
    return false;
  }

  try {
    if (os.platform() === 'win32') {
      execSync('taskkill /F /IM Antigravity.exe', { stdio: 'ignore' });
    } else {
      execSync('pkill -i antigravity || true', { stdio: 'ignore' });
    }
    return true;
  } catch (e) {
    return false;
  }
}

// 计算 ASAR 内容指纹，用于版本化纯净备份（官方升级后指纹变化即重建基线）
function getAsarFingerprint(asarPath) {
  try {
    if (!asarPath || !fs.existsSync(asarPath)) return null;
    const buf = fs.readFileSync(asarPath);
    return crypto.createHash('sha1').update(buf).digest('hex').slice(0, 16);
  } catch (e) {
    return null;
  }
}

function ensureAsarTool() {
  try {
    execSync('npx --version', { stdio: 'ignore' });
    return true;
  } catch (e) {
    console.error('❌ 需要系统中安装 Node.js 和 npx 工具。');
    process.exit(1);
  }
}

function getBundleScript() {
  const dictContent = fs.readFileSync(DICT_PATH, 'utf-8');
  const runtimeContent = fs.readFileSync(RUNTIME_PATH, 'utf-8');
  const pluginDescriptions = fs.readFileSync(path.join(PROJECT_ROOT, 'dict/scoped/official-plugin-descriptions.json'), 'utf-8');
  const appsTitle = require('./dict/scoped/google-cloud-apps.json').title;
  const sourceChecks = `(${installOfficialPluginDescriptionSourceCheck})(${pluginDescriptions.trim()});
    (${installUiSourceChecks})();`;

  return `
// --- Antigravity Chinese Localization Injection Start ---
(function() {
  try {
    window.__AGY_I18N_DATA__ = ${dictContent.trim()};
    window.__AGY_I18N_DATA__.officialPluginDescriptions = ${pluginDescriptions.trim()};
    window.__AGY_I18N_DATA__.appsTitle = ${JSON.stringify(appsTitle)};
    ${runtimeContent}
    if (window.top === window) {
      require('electron').webFrame.executeJavaScript(${JSON.stringify(sourceChecks)}).then(() => {
        // An already mounted panel may have been scanned before the renderer was ready.
        document.querySelectorAll('[data-testid="model-quota-panel"], [data-testid="plugin-suggestion-card"], [data-testid="plugin-suggestion-card-unavailable"], [data-testid="conversation-row-sidebar"][data-subtext] span.flex-1.truncate')
          .forEach(window.__AGY_TRANSLATE_EL__);
      }).catch(() => {});
    }
  } catch(e) {
    console.error('[AGY-i18n] Runtime Injection Error:', e);
  }
})();
// --- Antigravity Chinese Localization Injection End ---
`;
}

function patchMenuFile(menuFilePath) {
  if (!fs.existsSync(menuFilePath)) return;
  let content = fs.readFileSync(menuFilePath, 'utf-8');
  
  const replacements = [
    { from: "'New Window'", to: "'新建窗口'" },
    { from: '"New Window"', to: '"新建窗口"' },
    { from: "'Docs'", to: "'官方文档'" },
    { from: '"Docs"', to: '"官方文档"' },
    { from: "'Command Palette'", to: "'命令面板'" },
    { from: '"Command Palette"', to: '"命令面板"' },
    { from: "'Maximize'", to: "'最大化'" },
    { from: '"Maximize"', to: '"最大化"' },
    { from: "'Minimize'", to: "'最小化'" },
    { from: '"Minimize"', to: '"最小化"' },
    { from: "'Close Window'", to: "'关闭窗口'" },
    { from: '"Close Window"', to: '"关闭窗口"' },
    { from: "'Toggle Full Screen'", to: "'切换全屏'" },
    { from: '"Toggle Full Screen"', to: '"切换全屏"' },
    { from: "'Zoom In'", to: "'放大'" },
    { from: '"Zoom In"', to: '"放大"' },
    { from: "'Zoom Out'", to: "'缩小'" },
    { from: '"Zoom Out"', to: '"缩小"' },
    { from: "'Reset Zoom'", to: "'重置缩放'" },
    { from: '"Reset Zoom"', to: '"重置缩放"' },
    { from: "'Toggle Developer Tools'", to: "'切换开发者工具'" },
    { from: '"Toggle Developer Tools"', to: '"切换开发者工具"' },
    { from: 'updater_1.MenuUpdateStep.CheckForUpdates', to: '"检查更新"' },
    { from: "'Connect to WSL'", to: "'连接到 WSL'" },
    { from: '"Connect to WSL"', to: '"连接到 WSL"' },
    { from: "'Reopen Locally'", to: "'在本地重新打开'" },
    { from: '"Reopen Locally"', to: '"在本地重新打开"' },
  ];

  for (const r of replacements) {
    content = content.split(r.from).join(r.to);
  }

  fs.writeFileSync(menuFilePath, content, 'utf-8');
}

function patchIpcHandlersFile(ipcFilePath) {
  if (!fs.existsSync(ipcFilePath)) return;
  let content = fs.readFileSync(ipcFilePath, 'utf-8');
  const replacements = [
    { from: "'Open workspace'", to: "'打开工作区'" },
    { from: '"Open workspace"', to: '"打开工作区"' },
    { from: "'Open workspaces'", to: "'打开多个工作区'" },
    { from: '"Open workspaces"', to: '"打开多个工作区"' },
    { from: "'Folder is on the Windows filesystem'", to: "'文件夹位于 Windows 文件系统上'" },
    { from: '"Folder is on the Windows filesystem"', to: '"文件夹位于 Windows 文件系统上"' },
    { from: "'Select Download Folder'", to: "'选择下载文件夹'" },
    { from: '"Select Download Folder"', to: '"选择下载文件夹"' }
  ];
  for (const r of replacements) {
    content = content.split(r.from).join(r.to);
  }

  // 深度注入：原生右键上下文菜单（Native Context Menu）多语言拦截守卫
  const contextMenuHeader = 'function buildContextMenuTemplate(items, onSelect) {';
  if (content.includes(contextMenuHeader)) {
    // 动态聚合词典中所有的短 UI 标签，实现原生右键菜单全量覆盖
    const baseMenuMap = {
      // 基础编辑与文本操作
      'Cut': '剪切',
      'Copy': '复制',
      'Paste': '粘贴',
      'Select All': '全选',
      'Undo': '撤销',
      'Redo': '重做',

      // 会话与项目上下文
      'Rename': '重命名',
      'Mark Unread': '标记为未读',
      'Mark Read': '标记为已读',
      'Split': '拆分',
      'Archive': '归档',
      'Delete': '删除',
      'View Debug': '查看调试信息',
      'Share': '分享',
      'Pin': '置顶',
      'Unpin': '取消置顶',
      'Duplicate': '创建副本',

      // 复制二级子菜单 (Copy Submenu)
      'Conversation Name': '会话名称',
      'Conversation ID': '会话 ID',
      'Project Name': '项目名称',
      'Project ID': '项目 ID',
      'File Path': '文件路径',
      'Relative Path': '相对路径',
      'Branch Name': '分支名称',
      'Commit Hash': '提交哈希',
      'Copy Path': '复制路径',
      'Copy Relative Path': '复制相对路径',
      'Copy Link': '复制链接',
      'Copy Markdown': '复制 Markdown',
      'Copy Content': '复制内容',

      // 拆分二级子菜单 (Split Submenu)
      'Split Right': '向右拆分',
      'Split Down': '向下拆分',
      'Split Up': '向上拆分',
      'Split Left': '向左拆分',
      'Replace With New': '替换为新会话',
      'Replace with New': '替换为新会话',
      'Replace with new': '替换为新会话',
      'Move to Group': '移动到分组',
      'Move to group': '移动到分组',

      // 标签页与窗口管理
      'Close': '关闭',
      'Close Others': '关闭其他',
      'Close to the Right': '关闭右侧',
      'Close Saved': '关闭已保存',
      'Close All': '全部关闭',
      'Open in New Window': '在新窗口中打开',
      'Open in Browser': '在浏览器中打开',
      'Show in File Explorer': '在文件资源管理器中显示',
      'Show in Explorer': '在文件资源管理器中显示',
      'Reveal in File Explorer': '在文件资源管理器中显示',
      'Open in File Explorer': '在文件资源管理器中打开',
      'Show in Finder': '在访达中显示',
      'Reveal in Finder': '在访达中显示',
      'Show in File Manager': '在文件管理器中显示'
    };

    // 尝试融合编译好的 zh-CN 字典短词条
    const mergedMap = {};
    if (fs.existsSync(DICT_PATH)) {
      try {
        const d = JSON.parse(fs.readFileSync(DICT_PATH, 'utf-8'));
        if (d && d.exact) {
          for (const [k, v] of Object.entries(d.exact)) {
            if (k.length > 0 && k.length <= 40 && typeof v === 'string') {
              mergedMap[k] = v;
            }
          }
        }
      } catch (_) {}
    }
    Object.assign(mergedMap, baseMenuMap);

    const injection = `
const __AGY_CONTEXT_MENU_MAP__ = ${JSON.stringify(mergedMap)};
function __agyTranslateContextLabel__(lbl) {
  if (!lbl || typeof lbl !== 'string') return lbl;
  return __AGY_CONTEXT_MENU_MAP__[lbl] || lbl;
}
`;
    // 若已注入过旧版本，先剥离
    const existingInjectionRegex = /\n?const __AGY_CONTEXT_MENU_MAP__ = [\s\S]*?function __agyTranslateContextLabel__[\s\S]*?\n}\n/g;
    if (existingInjectionRegex.test(content)) {
      content = content.replace(existingInjectionRegex, '');
    }
    content = injection + content;
    content = content.split("label: item.label ?? ''").join("label: __agyTranslateContextLabel__(item.label ?? '')");
  }

  fs.writeFileSync(ipcFilePath, content, 'utf-8');
}

function patchIdeWizardFile(wizardFilePath) {
  if (!fs.existsSync(wizardFilePath)) return;
  let content = fs.readFileSync(wizardFilePath, 'utf-8');
  const replacements = [
    { from: 'Welcome to Antigravity', to: '欢迎使用 Antigravity' },
    { from: 'Setting up…', to: '正在准备…' },
    { from: 'Welcome to the new Antigravity!', to: '欢迎体验全新的 Antigravity！' },
    { from: "Antigravity has been redesigned to put agents first with new capabilities. If you'd still like a code editor, you can download it as a separate app named <b>Antigravity IDE</b>.", to: 'Antigravity 经过全面重构，以强大的智能体为核心。如果您仍需要代码编辑器，可下载独立的 <b>Antigravity IDE</b> 应用。' },
    { from: 'Download the Antigravity IDE', to: '下载 Antigravity IDE' },
    { from: 'Explore the new Antigravity', to: '开始探索全新 Antigravity' }
  ];
  for (const r of replacements) {
    content = content.split(r.from).join(r.to);
  }
  fs.writeFileSync(wizardFilePath, content, 'utf-8');
}

function patchUpdaterFile(updaterFilePath) {
  if (!fs.existsSync(updaterFilePath)) return;
  let content = fs.readFileSync(updaterFilePath, 'utf-8');
  const replacements = [
    { from: "title: 'Check for Updates'", to: "title: '检查更新'" },
    { from: 'title: "Check for Updates"', to: 'title: "检查更新"' },
    { from: "message: 'No updates available'", to: "message: '暂无可用更新'" },
    { from: 'message: "No updates available"', to: 'message: "暂无可用更新"' },
    { from: "buttons: ['OK']", to: "buttons: ['确定']" },
    { from: 'buttons: ["OK"]', to: 'buttons: ["确定"]' },
    { from: 'MenuUpdateStep["CheckForUpdates"] = "Check for Updates"', to: 'MenuUpdateStep["CheckForUpdates"] = "检查更新"' },
    { from: 'MenuUpdateStep["CheckingForUpdates"] = "Checking for Updates..."', to: 'MenuUpdateStep["CheckingForUpdates"] = "正在检查更新..."' },
    { from: 'MenuUpdateStep["DownloadingUpdate"] = "Downloading Update..."', to: 'MenuUpdateStep["DownloadingUpdate"] = "正在下载更新..."' },
    { from: 'MenuUpdateStep["RestartToUpdate"] = "Restart to Update"', to: 'MenuUpdateStep["RestartToUpdate"] = "重启以应用更新"' }
  ];
  for (const r of replacements) {
    content = content.split(r.from).join(r.to);
  }
  fs.writeFileSync(updaterFilePath, content, 'utf-8');
}

function patchMainFile(mainFilePath) {
  if (!fs.existsSync(mainFilePath)) return;
  let content = fs.readFileSync(mainFilePath, 'utf-8');

  // 1. 系统托盘静态初始文本与右键菜单项
  content = content.replace(/label:\s*['"]No agents running['"]/g, "label: '无正在运行的智能体'");
  content = content.replace(/label:\s*`Open \$\{([^\}]+)\}`/g, "label: `打开 ${$1}`");
  content = content.replace(/label:\s*['"]Open ['"]\s*\+\s*([a-zA-Z0-9_\.]+\.getName\(\))/g, "label: '打开 ' + $1");
  content = content.replace(/label:\s*['"]Quit['"]/g, "label: '退出'");

  // 2. 原生退出二次确认对话框、错误与启动弹窗
  content = content.replace(/title:\s*['"]Confirm Quit['"]/g, "title: '确认退出'");
  content = content.replace(/message:\s*['"]Are you sure you want to quit\?['"]/g, "message: '您确定要退出吗？'");
  content = content.replace(/detail:\s*['"]There may be agents or background tasks running\.['"]/g, "detail: '可能仍有正在运行的智能体或后台任务。'");
  content = content.replace(/buttons:\s*\[\s*['"]Cancel['"]\s*,\s*['"]Quit['"]\s*\]/g, "buttons: ['取消', '退出']");
  content = content.replace(/['"]Binary not found['"]/g, "'未找到二进制文件'");
  content = content.replace(/['"]Startup failed['"]/g, "'启动失败'");

  // 3. macOS dock 菜单支持
  content = content.replace(/label:\s*['"]New Window['"]/g, "label: '新建窗口'");

  // 4. WSL 弹窗与系统提示
  content = content.replace(/title:\s*['"]WSL distro not found['"]/g, "title: '未找到 WSL 发行版'");
  content = content.replace(/['"]WSL distro not found['"]/g, "'未找到 WSL 发行版'");
  content = content.replace(/The WSL distro \\?"\$\{WSL_DISTRO\}\\?" is no longer installed\./g, 'WSL 发行版“${WSL_DISTRO}”已不再安装。');
  content = content.replace(/['"]Antigravity opened on Windows instead\.['"]/g, "'Antigravity 已改为在 Windows 本地打开。'");

  content = patchSwarmFrames(content);
  fs.writeFileSync(mainFilePath, content, 'utf-8');
}

function patchWslFile(wslFilePath) {
  if (!fs.existsSync(wslFilePath)) return;
  let content = fs.readFileSync(wslFilePath, 'utf-8');
  content = content.replace(/This folder is on the Windows filesystem\. Accessing it from WSL \(via \/mnt\) can be slow — for best performance keep projects inside the WSL filesystem\./g, '此文件夹位于 Windows 文件系统上。从 WSL 访问该目录（通过 /mnt）可能会较慢 —— 为获得最佳性能，建议将项目保留在 WSL 文件系统内。');
  content = content.replace(/This location cannot be opened in WSL:/g, '此位置无法在 WSL 中打开：');
  content = content.replace(/Downloading the Antigravity binary(?:\u2026|\\u2026|\.{3})/g, '正在下载 Antigravity 二进制组件…');
  content = content.replace(/Installing into \$\{distro\}(?:\u2026|\\u2026|\.{3})/g, '正在安装至 ${distro}…');
  fs.writeFileSync(wslFilePath, content, 'utf-8');
}

function patchProvisionSplashFile(splashFilePath) {
  if (!fs.existsSync(splashFilePath)) return;
  let content = fs.readFileSync(splashFilePath, 'utf-8');
  content = content.replace(/Setting up WSL:\s*\$\{escapeHtml\(distro\)\}/g, '正在准备 WSL 环境：${escapeHtml(distro)}');
  fs.writeFileSync(splashFilePath, content, 'utf-8');
}

function patchTrayFile(trayFilePath) {
  if (!fs.existsSync(trayFilePath)) return;
  let content = fs.readFileSync(trayFilePath, 'utf-8');

  // 动态更新运行中智能体计数文本 (例如 "No agents running", "1 agent running", "2 agents running")
  const dynamicRegex = /\(count\s*>\s*0\s*\?\s*`\$\{count\}`\s*:\s*['"]No['"]\)\s*\+\s*['"] agent['"]\s*\+\s*\(count\s*===\s*1\s*\?\s*['"]['"]\s*:\s*['"]s['"]\)\s*\+\s*['"] running['"]/g;
  if (dynamicRegex.test(content)) {
    content = content.replace(dynamicRegex, "(count > 0 ? `${count} 个正在运行的智能体` : '无正在运行的智能体')");
  } else {
    // 兼容其他格式变体
    content = content.split("' agent' + (count === 1 ? '' : 's') + ' running'").join("' 个正在运行的智能体'");
    content = content.split('" agent" + (count === 1 ? "" : "s") + " running"').join('" 个正在运行的智能体"');
    content = content.split("'No agents running'").join("'无正在运行的智能体'");
    content = content.split('"No agents running"').join('"无正在运行的智能体"');
  }

  fs.writeFileSync(trayFilePath, content, 'utf-8');
}

const MIN_NODE_VERSION = 18;

function runPreflightCheck(customPath) {
  const checks = [];
  let allPassed = true;

  // 1. Node.js 运行时最低版本检测 (支持所有更高版本，绝不限制上限)
  const nodeVerStr = process.version.replace(/^v/, '');
  const majorVer = parseInt(nodeVerStr.split('.')[0], 10);
  const nodePassed = !isNaN(majorVer) && majorVer >= MIN_NODE_VERSION;
  checks.push({
    name: 'Node.js 运行时版本',
    detail: `当前: v${nodeVerStr} (要求: >= v${MIN_NODE_VERSION}.0.0)`,
    passed: nodePassed,
    critical: true
  });
  if (!nodePassed) allPassed = false;

  // 2. npx / npm 打包工具可用性检查
  let npxPassed = false;
  try {
    execSync('npx --version', { stdio: 'ignore' });
    npxPassed = true;
  } catch (e) {}
  checks.push({
    name: 'npx 命令',
    detail: npxPassed ? '已就绪' : '未检测到 npx 工具 (请安装 Node.js 环境)',
    passed: npxPassed,
    critical: true
  });
  if (!npxPassed) allPassed = false;

  // 3. 客户端安装与 asar 路径探测
  const asarPath = findAsarPath(customPath);
  const installPassed = !!asarPath;
  checks.push({
    name: 'Antigravity 客户端安装状态',
    detail: installPassed ? `已找到 (${asarPath})` : '未自动探测到客户端安装路径',
    passed: installPassed,
    critical: true
  });
  if (!installPassed) allPassed = false;

  // 4. 客户端进程状态。这里只检查进程，不探测文件锁。
  const running = isProcessRunning();
  checks.push({
    name: '桌面客户端进程',
    detail: running ? '正在运行，请先保存工作并正常退出' : '未检测到运行中的客户端',
    passed: true,
    critical: false
  });

  return {
    allPassed,
    asarPath,
    checks
  };
}

function install(customPath) {
  console.log('🔍 [1/5] 正在检查桌面安装环境...');
  const preflight = runPreflightCheck(customPath);
  for (const c of preflight.checks) {
    const icon = c.passed ? '✅' : (c.critical ? '❌' : '⚠️');
    console.log(`   ${icon} ${c.name}: ${c.detail}`);
  }

  if (!preflight.allPassed) {
    console.error('\n❌ 前置条件检查未通过，安装中止。请根据上方提示排查环境。');
    process.exit(1);
  }

  const asarPath = preflight.asarPath;

  if (os.platform() === 'darwin') {
    console.log('\n⚠️ [macOS 更新提示] 桌面汉化使用本地临时签名，应用内更新下载后可能验签失败。');
    console.log('   如遇此问题，请保存工作并退出应用，从 https://antigravity.google/download 下载官方 DMG，重新安装完整应用。');
    console.log('   启动并确认新版本后再安装对应汉化。仅用 restore 还原 app.asar 无法恢复整个应用的 Google 签名。');
  }

  // 只有在未指定 customPath（即针对当前本机默认宿主安装）时，才检测并征求用户同意后安全退出客户端
  if (!customPath && isProcessRunning()) {
    if (isProtectedEnvironment()) {
      console.log('\n🛡️ 当前会话受保护，安装器会保留客户端进程。若文件被占用，将尝试暂存桌面补丁。');
    } else {
      const shouldClose = confirmCloseClient('Antigravity');
      if (!shouldClose) {
        console.log('\nℹ️ 已安全取消安装。请在保存工作并退出 Antigravity 客户端后重新执行。');
        process.exit(0);
      }
      console.log('\n🔄 正在尝试关闭客户端以释放文件锁...');
      closeAntigravitySafely();
    }
  }

  const resourcesDir = path.dirname(asarPath);
  const backupPath = path.join(resourcesDir, 'app.asar.bak');
  const backupFpPath = path.join(resourcesDir, 'app.asar.bak.fingerprint');
  const tempExtractDir = path.join(resourcesDir, '__asar_temp_unpack__');

  // 1. 仅在未检测到本项目补丁标记时建立或更新备份。指纹用于比对文件变化。
  console.log('📦 [2/5] 检查安全备份...');
  const isPatched = isAsarPatched(asarPath);
  const currentFp = getAsarFingerprint(asarPath);
  let prevFp = null;
  if (fs.existsSync(backupFpPath)) {
    try { prevFp = fs.readFileSync(backupFpPath, 'utf8').trim(); } catch (e) {}
  }

  if (!isPatched) {
    // 未检测到本项目补丁时，缺少备份或指纹变化都需要刷新备份。
    if (!fs.existsSync(backupPath) || currentFp !== prevFp) {
      if (fs.existsSync(backupPath)) fs.rmSync(backupPath, { force: true });
      fs.copyFileSync(asarPath, backupPath);
      fs.writeFileSync(backupFpPath, String(currentFp), 'utf8');
      console.log(`✅ 已备份当前 app.asar: ${backupPath} (fingerprint ${currentFp})`);
    } else {
      console.log(`ℹ️ 当前 app.asar 与记录的指纹一致 (fingerprint ${currentFp})，跳过重复备份`);
    }
  } else {
    // 当前已打补丁：绝对禁止用已打补丁的文件覆盖/破坏纯净基准备份
    if (fs.existsSync(backupPath)) {
      console.log(`ℹ️ 检测到桌面汉化补丁标记，保留已有备份 (${backupPath})`);
    } else {
      console.log(`⚠️ 警告: 当前 ASAR 已包含补丁且无历史纯净备份，跳过基线覆盖以防二次污染`);
    }
  }

  // 2. Extract
  console.log('⚙️ [3/5] 正在解构资源包 (ASAR)...');
  if (fs.existsSync(tempExtractDir)) {
    fs.rmSync(tempExtractDir, { recursive: true, force: true });
  }

  try {
    const asarBin = path.join(__dirname, 'node_modules', '.bin', os.platform() === 'win32' ? 'asar.cmd' : 'asar');
    const extractCmd = fs.existsSync(asarBin)
      ? `"${asarBin}" extract "${asarPath}" "${tempExtractDir}"`
      : `npx -y @electron/asar@3.2.14 extract "${asarPath}" "${tempExtractDir}"`;
    execSync(extractCmd, { stdio: 'inherit' });
  } catch (err) {
    console.error('❌ 解包 app.asar 失败:', err.message);
    process.exit(1);
  }

  // 3. Patch Preload & Menu
  console.log('💉 [4/5] 正在注入汉化引擎与词库...');
  const preloadPath = path.join(tempExtractDir, 'dist', 'preload.js');
  const menuPath = path.join(tempExtractDir, 'dist', 'menu.js');

  if (!fs.existsSync(preloadPath)) {
    console.error(`❌ 未找到 preload 脚本: ${preloadPath}`);
    process.exit(1);
  }

  const bundleScript = getBundleScript();
  let preloadContent = fs.readFileSync(preloadPath, 'utf-8');

  // Check if already patched
  if (preloadContent.includes('Antigravity Chinese Localization Injection')) {
    // Remove the two separators and final newline owned by getBundleScript(),
    // preserving any original trailing newline instead of accumulating blanks.
    const regex = /(?:\r?\n){0,2}\/\/ --- Antigravity Chinese Localization Injection Start ---[\s\S]*?\/\/ --- Antigravity Chinese Localization Injection End ---(?:\r?\n)?/g;
    preloadContent = preloadContent.replace(regex, '');
  }

  preloadContent += '\n' + bundleScript;
  fs.writeFileSync(preloadPath, preloadContent, 'utf-8');

  if (fs.existsSync(menuPath)) {
    patchMenuFile(menuPath);
  }

  const ipcPath = path.join(tempExtractDir, 'dist', 'ipcHandlers.js');
  if (fs.existsSync(ipcPath)) {
    patchIpcHandlersFile(ipcPath);
  }

  const wizardHtmlPath = path.join(tempExtractDir, 'dist', 'ideInstall', 'wizardHtml.js');
  if (fs.existsSync(wizardHtmlPath)) {
    patchIdeWizardFile(wizardHtmlPath);
  }

  const updaterPath = path.join(tempExtractDir, 'dist', 'updater.js');
  if (fs.existsSync(updaterPath)) {
    patchUpdaterFile(updaterPath);
  }

  const mainPath = path.join(tempExtractDir, 'dist', 'main.js');
  if (fs.existsSync(mainPath)) {
    patchMainFile(mainPath);
  }

  const trayPath = path.join(tempExtractDir, 'dist', 'tray.js');
  if (fs.existsSync(trayPath)) {
    patchTrayFile(trayPath);
  }

  const wslPath = path.join(tempExtractDir, 'dist', 'wsl.js');
  if (fs.existsSync(wslPath)) {
    patchWslFile(wslPath);
  }

  const splashPath = path.join(tempExtractDir, 'dist', 'provisionSplash.js');
  if (fs.existsSync(splashPath)) {
    patchProvisionSplashFile(splashPath);
  }

  // 4. Pack back
  console.log('🔄 [5/5] 正在重构并应用补丁...');
  const tempNewAsar = path.join(resourcesDir, 'app.asar.new');
  if (fs.existsSync(tempNewAsar)) fs.rmSync(tempNewAsar, { force: true });
  const tempUnpackedDir = tempNewAsar + '.unpacked';
  if (fs.existsSync(tempUnpackedDir)) {
    console.error('❌ 检测到上次重打包遗留的外置目录，请先检查并移走: ' + tempUnpackedDir);
    process.exit(1);
  }

  try {
    const unpackArgs = getUnpackArgs(asarPath).map(arg => `"${arg}"`).join(' ');
    const asarBin = path.join(__dirname, 'node_modules', '.bin', os.platform() === 'win32' ? 'asar.cmd' : 'asar');
    const packCmd = fs.existsSync(asarBin)
      ? `"${asarBin}" pack "${tempExtractDir}" "${tempNewAsar}" ${unpackArgs}`
      : `npx -y @electron/asar@3.2.14 pack "${tempExtractDir}" "${tempNewAsar}" ${unpackArgs}`;
    execSync(packCmd, { stdio: 'inherit' });
    const externalCount = verifyUnpackedOutput(asarPath, tempNewAsar);
    if (externalCount) console.log(`✅ 已验证 ${externalCount} 个外置文件的布局与原始内容保持一致`);
    if (fs.existsSync(tempUnpackedDir)) fs.rmSync(tempUnpackedDir, { recursive: true, force: true });
    
    // 带自动回滚的双阶段安全替换架构 (Two-Phase Staged Swap with Automatic Rollback)
    const swapOldAsar = path.join(resourcesDir, 'app.asar.swap-old');
    if (fs.existsSync(swapOldAsar)) fs.rmSync(swapOldAsar, { force: true });

    let replaceSuccess = false;
    let isSwapped = false;
    let lastError = null;

    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        // 阶段 1: 将原 app.asar rename 为 app.asar.swap-old（安全暂存原版，绝不直接物理删除！）
        if (!isSwapped && fs.existsSync(asarPath)) {
          fs.renameSync(asarPath, swapOldAsar);
          isSwapped = true;
        }
        // 阶段 2: 将生成好的 app.asar.new rename 为 app.asar
        fs.renameSync(tempNewAsar, asarPath);
        replaceSuccess = true;
        break;
      } catch (permErr) {
        lastError = permErr;
        if (permErr.code === 'EPERM' || permErr.code === 'EBUSY') {
          if (attempt < 4) {
            try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 400); } catch (_) {}
          }
        } else {
          break;
        }
      }
    }

    if (!replaceSuccess) {
      // 核心安全防御：两阶段替换失败，触发自动 Rollback！
      if (isSwapped && fs.existsSync(swapOldAsar)) {
        try {
          if (fs.existsSync(asarPath)) fs.rmSync(asarPath, { force: true });
          fs.renameSync(swapOldAsar, asarPath);
          console.log('✅ 已将暂存的 app.asar 移回原位。');
        } catch (rollbackErr) {
          console.error('❌ 回滚遇到错误:', rollbackErr.message);
        }
      }

      const isLockedErr = lastError && (lastError.code === 'EBUSY' || lastError.code === 'EPERM');
      if (!customPath && isProtectedEnvironment() && isLockedErr && fs.existsSync(tempNewAsar)) {
        const stagedAsar = path.join(resourcesDir, 'app.asar.staged');
        if (fs.existsSync(stagedAsar)) fs.rmSync(stagedAsar, { force: true });
        fs.renameSync(tempNewAsar, stagedAsar);
        if (fs.existsSync(tempExtractDir)) fs.rmSync(tempExtractDir, { recursive: true, force: true });

        try {
          const { spawn } = require('child_process');
          const child = spawn(process.execPath, [__filename, 'apply-staged', '--path', asarPath], {
            detached: true,
            stdio: 'ignore',
            windowsHide: true
          });
          child.unref();
        } catch (_) {}

        console.log('\n✨ ==============================================');
        console.log('✨ 桌面补丁已暂存到 app.asar.staged，尚未完成替换。');
        console.log('✨ 请保存工作并正常退出 Antigravity，以便后台尝试替换。');
        console.log('✨ 退出后运行 node cli.js status 检查补丁状态，重启客户端核对界面。');
        console.log('✨ ==============================================\n');
        return;
      }

      console.error('\n⚠️ app.asar 替换失败，正在清理本次安装的临时文件。');
      if (fs.existsSync(tempNewAsar)) fs.rmSync(tempNewAsar, { force: true });
      if (fs.existsSync(tempExtractDir)) fs.rmSync(tempExtractDir, { recursive: true, force: true });
      console.error('\n❌ 文件被占用或替换失败:', lastError ? lastError.message : '未知错误');
      console.error('   安装已中止。请确认客户端已退出，并核对 app.asar 和备份状态。');
      process.exit(1);
    }

    // 成功替换后，安全清理暂存原版与可能残留的预注入包
    if (fs.existsSync(swapOldAsar)) {
      try { fs.rmSync(swapOldAsar, { force: true }); } catch (_) {}
    }
    const residualStagedAsar = path.join(resourcesDir, 'app.asar.staged');
    if (fs.existsSync(residualStagedAsar)) {
      try { fs.rmSync(residualStagedAsar, { force: true }); } catch (_) {}
    }

    // 写入汉化元数据指纹 (Hash/Manifest 根治架构)
    const metaPath = path.join(resourcesDir, '.antigravity_chinese_meta.json');
    const newAsarFp = getAsarFingerprint(asarPath);
    fs.writeFileSync(metaPath, JSON.stringify({ patched: true, patchedFingerprint: newAsarFp, timestamp: Date.now() }, null, 2), 'utf8');

    // Clean temp
    if (fs.existsSync(tempExtractDir)) {
      fs.rmSync(tempExtractDir, { recursive: true, force: true });
    }

    // macOS codesign
    if (os.platform() === 'darwin') {
      console.log('🔏 [macOS] 正在重签应用签名 (Ad-hoc codesign)...');
      const appPath = asarPath.substring(0, asarPath.indexOf('.app') + 4);
      try {
        execSync(`codesign --force --deep --sign - "${appPath}"`, { stdio: 'ignore' });
        console.log('✅ macOS 签名完成');
      } catch (e) {
        console.warn('⚠️ codesign 自动重签遇到警告，若打开报错可在终端执行: codesign --force --deep --sign - ' + appPath);
      }
    }

    console.log('\n🎉 ==============================================');
    console.log('🎉 已写入桌面汉化补丁。');
    console.log('ℹ️ 请正常退出并重新启动 Antigravity，核对界面显示。');
    console.log('ℹ️ 仅还原此桌面补丁，请指定实际路径: node cli.js restore --path "<app.asar 路径>"');
    console.log('🎉 ==============================================\n');
  } catch (err) {
    console.error('❌ 重构 app.asar 失败:', err.message);
    if (fs.existsSync(tempUnpackedDir)) fs.rmSync(tempUnpackedDir, { recursive: true, force: true });
    if (fs.existsSync(tempExtractDir)) {
      fs.rmSync(tempExtractDir, { recursive: true, force: true });
    }
    if (fs.existsSync(tempNewAsar)) {
      fs.rmSync(tempNewAsar, { force: true });
    }
    process.exit(1);
  }
}

function restore(customPath) {
  console.log('🔍 正在定位 Antigravity 客户端路径...');
  const asarPath = findAsarPath(customPath);
  if (!asarPath) {
    console.error('❌ 未能找到 Antigravity 安装路径。');
    process.exit(1);
  }

  const resourcesDir = path.dirname(asarPath);
  const backupPath = path.join(resourcesDir, 'app.asar.bak');
  const metaPath = path.join(resourcesDir, '.antigravity_chinese_meta.json');
  const stagedPath = path.join(resourcesDir, 'app.asar.staged');

  if (!fs.existsSync(backupPath)) {
    console.error(`❌ 未找到安全备份文件: ${backupPath}，无法自动还原。`);
    process.exit(1);
  }

  const backupFpPath = path.join(resourcesDir, 'app.asar.bak.fingerprint');
  const isPatched = isAsarPatched(asarPath);
  const currentFp = getAsarFingerprint(asarPath);
  let prevFp = null;

  // 1. 优先从 fingerprint 文件读取
  if (fs.existsSync(backupFpPath)) {
    try { prevFp = fs.readFileSync(backupFpPath, 'utf8').trim(); } catch (e) {}
  }

  // 2. 历史无 fingerprint 文件自适应迁移策略 (Provenance & Migration Guard)
  if (!prevFp && fs.existsSync(backupPath)) {
    prevFp = getAsarFingerprint(backupPath);
    // 若备份经检验为官方未修改版本，安全补齐指纹凭据
    if (!isAsarPatched(backupPath) && prevFp) {
      try { fs.writeFileSync(backupFpPath, String(prevFp), 'utf8'); } catch (e) {}
    }
  }

  const isBakPatched = isAsarPatched(backupPath);

  // 当前文件没有本项目补丁标记且与备份指纹不同，避免用旧备份覆盖新文件。
  if (!isPatched && prevFp && currentFp !== prevFp) {
    console.log('ℹ️ 当前 app.asar 未检测到本项目的补丁标记，且指纹与备份不同。跳过还原。');
    console.log('🧹 正在清理旧备份、元数据与暂存文件...');
    if (fs.existsSync(backupPath)) fs.rmSync(backupPath, { force: true });
    if (fs.existsSync(backupFpPath)) fs.rmSync(backupFpPath, { force: true });
    if (fs.existsSync(metaPath)) fs.rmSync(metaPath, { force: true });
    if (fs.existsSync(stagedPath)) fs.rmSync(stagedPath, { force: true });
    console.log('\n✅ 已保留当前 app.asar。\n');
    return;
  }

  // 核心安全原则 2：若旧备份本身存在汉化污染标记（历史遗留损坏备份）且当前是原生版，禁止还原以防二次污染！
  if (!isPatched && isBakPatched) {
    console.warn('⚠️ 备份含汉化补丁标记，当前 app.asar 未检测到该标记，跳过还原。');
    if (fs.existsSync(backupPath)) fs.rmSync(backupPath, { force: true });
    if (fs.existsSync(backupFpPath)) fs.rmSync(backupFpPath, { force: true });
    if (fs.existsSync(metaPath)) fs.rmSync(metaPath, { force: true });
    if (fs.existsSync(stagedPath)) fs.rmSync(stagedPath, { force: true });
    console.log('✅ 已清理含补丁标记的旧备份，保留当前 app.asar。\n');
    return;
  }

  // 1. 进程占用检测与文件锁释放 (仅在针对原生默认宿主路径时生效)
  if (!customPath && isProcessRunning()) {
    const shouldClose = confirmCloseClient('Antigravity');
    if (!shouldClose) {
      console.log('\nℹ️ 已安全取消还原。请在保存工作并退出 Antigravity 客户端后重新执行。');
      process.exit(0);
    }
    console.log('\n🔄 正在尝试关闭客户端以释放文件锁...');
    closeAntigravitySafely();
  }

  console.log(`📦 正在从备份还原原始文件: ${backupPath}`);
  // taskkill 后 Windows 文件锁可能延迟释放，对 EPERM/EBUSY 做跨平台重试
  try {
    let copyErr = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        fs.copyFileSync(backupPath, asarPath);
        copyErr = null;
        break;
      } catch (e) {
        copyErr = e;
        if (e.code !== 'EPERM' && e.code !== 'EBUSY') throw e;
        if (attempt < 4) {
          try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 400); } catch (_) {}
        }
      }
    }
    if (copyErr) throw copyErr;

    // 清除元数据与可能残留的预注入包
    if (fs.existsSync(metaPath)) fs.rmSync(metaPath, { force: true });
    if (fs.existsSync(stagedPath)) fs.rmSync(stagedPath, { force: true });

    console.log('\n✅ ==============================================');
    console.log('✅ 已从备份还原 app.asar。界面语言由客户端决定。');
    console.log('ℹ️ 请重启 Antigravity 客户端并核对界面。');
    console.log('✅ ==============================================\n');
  } catch (err) {
    if (err.code === 'EPERM' || err.code === 'EBUSY') {
      console.error('\n❌ 文件被占用 (EPERM): 请确保 Antigravity 客户端已完全退出后再执行还原。\n');
    } else {
      console.error('❌ 还原失败:', err.message);
    }
    process.exit(1);
  }
}

function status(customPath) {
  console.log('📊 正在检查 Antigravity 客户端及汉化状态...\n');
  const asarPath = findAsarPath(customPath);
  if (!asarPath) {
    console.log('❌ 状态: 未找到本地 Antigravity 客户端安装。');
    return;
  }

  const resourcesDir = path.dirname(asarPath);
  const backupPath = path.join(resourcesDir, 'app.asar.bak');
  const hasBackup = fs.existsSync(backupPath);
  const running = isProcessRunning();

  console.log(`• 平台系统:     ${os.platform()} (${os.arch()})`);
  console.log(`• 客户端运行:   ${running ? '🟢 正在运行中' : '⚪ 未运行'}`);
  console.log(`• 资源路径:     ${asarPath}`);
  console.log(`• 备份文件:     ${hasBackup ? '✅ 存在 (' + backupPath + ')' : '⚠️ 无备份'}`);
  
  const patched = isAsarPatched(asarPath);
  const stagedPath = path.join(resourcesDir, 'app.asar.staged');
  const hasStaged = !patched && fs.existsSync(stagedPath);
  const statusLabel = patched
    ? '🟢 已检测到桌面汉化补丁标记'
    : (hasStaged ? '🟡 检测到暂存补丁 app.asar.staged，尚未确认生效' : '⚪ 未检测到桌面汉化补丁标记');
  console.log(`• 汉化状态:     ${statusLabel}`);

  const pluginDir = getGlobalPluginTargetDir();
  const hasPlugin = fs.existsSync(path.join(pluginDir, 'plugin.json'));
  console.log(`• 社区插件:     ${hasPlugin ? '🟢 已检测到插件清单，加载状态请在客户端核对' : '⚪ 未检测到插件清单'}`);

  const vsExtDir = findVsCodeExtensionDir(customPath);
  if (vsExtDir) {
    const vsPatched = isVsCodeExtensionPatched(vsExtDir);
    console.log(`• VS Code 扩展: ${vsPatched ? '🟢 已检测到扩展汉化补丁标记' : '⚪ 未检测到扩展汉化补丁标记'} (${vsExtDir})`);
  } else {
    console.log('• VS Code 扩展: ⚪ 未检测到本机扩展');
  }
  console.log('');
}

function isAsarPatched(asarPath) {
  try {
    if (!asarPath || !fs.existsSync(asarPath)) return false;
    const resourcesDir = path.dirname(asarPath);
    const metaPath = path.join(resourcesDir, '.antigravity_chinese_meta.json');
    const currentFp = getAsarFingerprint(asarPath);

    // 1. 【权威判据】优先匹配持久化 Hash/Manifest 清单
    if (fs.existsSync(metaPath)) {
      try {
        const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
        if (meta && meta.patchedFingerprint && meta.patchedFingerprint === currentFp) {
          return true;
        }
      } catch (e) {}
    }

    // 2. 【兜底判据】流式滑动窗口签名检索（最大 512KB 缓冲区，杜绝 30MB 堆外大内存分配）
    const fd = fs.openSync(asarPath, 'r');
    const stat = fs.fstatSync(fd);
    const targetSig = Buffer.from('Antigravity Chinese Localization Injection');
    const CHUNK_SIZE = 512 * 1024;
    const OVERLAP = targetSig.length;
    const maxScanSize = Math.min(stat.size, 30 * 1024 * 1024);
    let offset = 0;
    let found = false;
    const buf = Buffer.alloc(CHUNK_SIZE + OVERLAP);

    try {
      while (offset < maxScanSize) {
        const bytesToRead = Math.min(CHUNK_SIZE, maxScanSize - offset);
        const bytesRead = fs.readSync(fd, buf, 0, bytesToRead, offset);
        if (bytesRead <= 0) break;
        if (buf.subarray(0, bytesRead).includes(targetSig)) {
          found = true;
          break;
        }
        if (bytesRead < bytesToRead) break;
        offset += bytesToRead;
        // 如果不是最后一块，将末尾 OVERLAP 字节回退，防止签名被块边界切断
        if (offset < maxScanSize && offset >= OVERLAP) {
          offset -= OVERLAP;
        }
      }
    } finally {
      fs.closeSync(fd);
    }
    return found;
  } catch (e) {
    return false;
  }
}

function launch(customPath) {
  const asarPath = findAsarPath(customPath);
  if (!asarPath) {
    console.error('❌ 未能找到 Antigravity 安装路径。');
    process.exit(1);
  }

  console.log('🚀 [自愈启动器] 正在检查客户端汉化状态...');
  if (!isAsarPatched(asarPath)) {
    console.log('⚡ 未检测到桌面汉化补丁标记，正在尝试安装补丁...');
    install(customPath);
    console.log('ℹ️ 安装流程已结束，请核对补丁状态和实际界面。');
  } else {
    console.log('🟢 已检测到桌面汉化补丁标记。');
  }

  console.log('🚀 正在启动 Antigravity 客户端...');
  const { spawn } = require('child_process');

  if (process.platform === 'win32') {
    const appDir = path.dirname(path.dirname(asarPath));
    const exePath = path.join(appDir, 'Antigravity.exe');
    if (fs.existsSync(exePath)) {
      const child = spawn(exePath, [], { detached: true, stdio: 'ignore' });
      child.unref();
      console.log('✨ 客户端已启动。');
    }
  } else if (process.platform === 'darwin') {
    const appIndex = asarPath.indexOf('.app');
    const appPath = appIndex !== -1 ? asarPath.substring(0, appIndex + 4) : '/Applications/Antigravity.app';
    try {
      const child = spawn('open', ['-a', appPath], { detached: true, stdio: 'ignore' });
      child.on('error', () => {
        spawn('open', ['-a', 'Antigravity'], { detached: true, stdio: 'ignore' }).unref();
      });
      child.unref();
      console.log('✨ 客户端已启动。');
    } catch (e) {
      try { execSync(`open -a "${appPath}" || open -a "Antigravity" || true`, { stdio: 'ignore' }); } catch (_) {}
      console.log('✨ 客户端已启动。');
    }
  } else {
    try {
      const child = spawn('antigravity', [], { detached: true, stdio: 'ignore' });
      child.on('error', () => {
        spawn('google-antigravity', [], { detached: true, stdio: 'ignore' }).unref();
      });
      child.unref();
      console.log('✨ 客户端已启动。');
    } catch (e) {}
  }
}

function watch(customPath) {
  const asarPath = findAsarPath(customPath);
  if (!asarPath) {
    console.error('❌ 未能找到 Antigravity 安装路径。');
    process.exit(1);
  }

  console.log('👀 [自动守护进程] 已启动！正在持续监听 Antigravity 更新...');
  console.log(`📁 监控路径: ${asarPath}`);
  console.log('💡 检测到 app.asar 相关文件变化后，若客户端未运行且未检测到补丁标记，将尝试安装桌面补丁。\n');

  const resourcesDir = path.dirname(asarPath);
  let debounceTimer = null;

  fs.watch(resourcesDir, (eventType, filename) => {
    if (filename && filename.toLowerCase().includes('app.asar')) {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        if (!isProcessRunning() && !isAsarPatched(asarPath)) {
          console.log('\n🔔 检测到 app.asar 相关文件变化，未检测到桌面汉化补丁标记。');
          console.log('⚡ 正在自动重新注入汉化...');
          try {
            install(customPath);
            console.log('ℹ️ 安装流程已结束，请核对补丁状态和实际界面。\n');
          } catch (e) {
            console.error('⚠️ 自动重新注入遇到冲突:', e.message);
          }
        }
      }, 2000);
    }
  });
}

function getGlobalPluginTargetDir() {
  if (process.env.AGY_PLUGIN_DIR) {
    return process.env.AGY_PLUGIN_DIR;
  }
  const homedir = os.homedir();
  return path.join(homedir, '.gemini', 'config', 'plugins', 'chinese-toolkit');
}

function installPlugin() {
  console.log('🔌 正在安装 Antigravity 社区中文智能体插件...');
  const srcPluginDir = path.join(PROJECT_ROOT, 'plugins', 'chinese-toolkit');
  const targetDir = getGlobalPluginTargetDir();
  
  if (!fs.existsSync(srcPluginDir)) {
    console.error('❌ 未找到插件源目录:', srcPluginDir);
    return;
  }
  
  const parentDir = path.dirname(targetDir);
  if (!fs.existsSync(parentDir)) {
    fs.mkdirSync(parentDir, { recursive: true });
  }
  
  if (fs.existsSync(targetDir)) {
    fs.rmSync(targetDir, { recursive: true, force: true });
  }
  
  fs.cpSync(srcPluginDir, targetDir, { recursive: true });
  console.log(`✅ 插件已成功安装至全局目录: ${targetDir}`);
  console.log('ℹ️ 已复制中文交互规则和本地化诊断技能，请在客户端核对加载状态。\n');
}

function uninstallPlugin() {
  console.log('🔌 正在卸载 Antigravity 社区中文智能体插件...');
  const targetDir = getGlobalPluginTargetDir();
  if (fs.existsSync(targetDir)) {
    fs.rmSync(targetDir, { recursive: true, force: true });
    console.log(`✅ 已从全局目录移除插件: ${targetDir}\n`);
  } else {
    console.log('ℹ️ 全局插件目录中未发现该插件。\n');
  }
}

function applyStagedWhenUnlocked(customPath) {
  const asarPath = findAsarPath(customPath);
  if (!asarPath) process.exit(0);
  const resourcesDir = path.dirname(asarPath);
  const stagedAsar = path.join(resourcesDir, 'app.asar.staged');
  const swapOldAsar = path.join(resourcesDir, 'app.asar.swap-old');
  const metaPath = path.join(resourcesDir, '.antigravity_chinese_meta.json');

  let ticks = 0;
  const maxTicks = 144000; // 最多静默守候 12 小时 (300ms * 144000)
  const timer = setInterval(() => {
    ticks++;
    if (ticks > maxTicks || !fs.existsSync(stagedAsar)) {
      clearInterval(timer);
      process.exit(0);
    }
    if (!isProcessRunning()) {
      clearInterval(timer);
      let swapped = false;
      for (let attempt = 0; attempt < 10; attempt++) {
        try {
          if (!swapped && fs.existsSync(asarPath)) {
            if (fs.existsSync(swapOldAsar)) fs.rmSync(swapOldAsar, { force: true });
            fs.renameSync(asarPath, swapOldAsar);
            swapped = true;
          }
          fs.renameSync(stagedAsar, asarPath);
          if (fs.existsSync(swapOldAsar)) {
            try { fs.rmSync(swapOldAsar, { force: true }); } catch (_) {}
          }
          const newFp = getAsarFingerprint(asarPath);
          fs.writeFileSync(metaPath, JSON.stringify({ patched: true, patchedFingerprint: newFp, timestamp: Date.now() }, null, 2), 'utf8');
          break;
        } catch (err) {
          if (attempt < 9) {
            try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 150); } catch (_) {}
          } else if (swapped && !fs.existsSync(asarPath) && fs.existsSync(swapOldAsar)) {
            try { fs.renameSync(swapOldAsar, asarPath); } catch (_) {}
          }
        }
      }
      process.exit(0);
    }
  }, 300);
}

// CLI Routing
if (require.main === module) {
  const args = process.argv.slice(2);
  const command = args[0] || 'help';

  let customPath = null;
  const pathArgIdx = args.indexOf('--path');
  if (pathArgIdx !== -1) {
    if (!args[pathArgIdx + 1] || args[pathArgIdx + 1].startsWith('-')) {
      console.error('❌ --path 后必须提供客户端或扩展路径。');
      process.exit(1);
    }
    customPath = args[pathArgIdx + 1];
  }

  switch (command) {
    case 'install':
    case 'patch': {
      const vsExtDir = findVsCodeExtensionDir(customPath);
      const asarPath = customPath && vsExtDir ? null : findAsarPath(customPath);
      if (asarPath) install(customPath);
      else console.log('ℹ️ 未检测到桌面客户端，跳过桌面补丁。');
      if (args.includes('--with-plugin')) {
        installPlugin();
      }
      // 同步处理检测到的 VS Code 扩展。
      try {
        if (vsExtDir) {
          console.log('\n📦 检测到 Google Antigravity 扩展，正在安装 VS Code 汉化补丁...');
          const vsRes = installVsCodePatch(vsExtDir);
          if (vsRes.success) {
            console.log(`✅ ${vsRes.message}`);
          } else {
            console.error(`❌ ${vsRes.message}`);
            process.exitCode = 1;
          }
        }
      } catch (vsErr) {
        console.error('❌ VS Code 扩展补丁安装失败:', vsErr.message);
        process.exitCode = 1;
      }
      if (!asarPath && !vsExtDir && !args.includes('--with-plugin')) {
        console.error('❌ 未检测到可安装汉化补丁的客户端或 VS Code 扩展。');
        process.exitCode = 1;
      }
      break;
    }
    case 'apply-staged':
      applyStagedWhenUnlocked(customPath);
      break;
    case 'install-plugin':
    case 'plugin:install':
      installPlugin();
      break;
    case 'uninstall-plugin':
    case 'plugin:uninstall':
      uninstallPlugin();
      break;
    case 'restore':
    case 'uninstall': {
      const vsExtDir = findVsCodeExtensionDir(customPath);
      const asarPath = customPath && vsExtDir ? null : findAsarPath(customPath);
      if (asarPath) restore(customPath);
      if (!customPath) uninstallPlugin();
      // 仅还原检测到本项目补丁的 VS Code 扩展。
      try {
        if (vsExtDir && isVsCodeExtensionPatched(vsExtDir)) {
          console.log('\n🔄 检测到 VS Code 扩展汉化补丁，正在从备份还原...');
          const vsRes = restoreVsCodePatch(vsExtDir);
          if (vsRes.success) {
            console.log(`✅ ${vsRes.message}`);
          } else {
            console.error(`❌ ${vsRes.message}`);
            process.exitCode = 1;
          }
        }
      } catch (err) {
        console.error('❌ VS Code 扩展还原失败:', err.message);
        process.exitCode = 1;
      }
      break;
    }
    case 'install:vscode':
    case 'install-vscode':
    case 'vscode:install': {
      console.log('📦 正在为 Google Antigravity 扩展安装 VS Code 汉化补丁...');
      const res = installVsCodePatch(customPath);
      if (res.success) {
        console.log(`✅ ${res.message}`);
      } else {
        console.error(`❌ ${res.message}`);
        process.exit(1);
      }
      break;
    }
    case 'restore:vscode':
    case 'restore-vscode':
    case 'vscode:restore': {
      console.log('🔄 正在还原 Google Antigravity 的 VS Code 扩展文件...');
      const res = restoreVsCodePatch(customPath);
      if (res.success) {
        console.log(`✅ ${res.message}`);
      } else {
        console.error(`❌ ${res.message}`);
        process.exit(1);
      }
      break;
    }
    case 'status:vscode':
    case 'vscode:status': {
      const extDir = findVsCodeExtensionDir(customPath);
      if (!extDir) {
        console.log('ℹ️ 未检测到 VS Code 的 Google Antigravity 扩展目录。');
      } else {
        const patched = isVsCodeExtensionPatched(extDir);
        console.log(`📁 扩展路径: ${extDir}`);
        console.log(`🌐 汉化状态: ${patched ? '✅ 已检测到扩展汉化补丁标记' : '⚪ 未检测到扩展汉化补丁标记'}`);
      }
      break;
    }
    case 'check':
    case 'preflight':
      console.log('=== 桌面安装环境检查 ===\n');
      const preflightRes = runPreflightCheck(customPath);
      for (const c of preflightRes.checks) {
        const icon = c.passed ? '✅' : (c.critical ? '❌' : '⚠️');
        console.log(`  ${icon} [${c.name}]: ${c.detail}`);
      }
      if (preflightRes.allPassed) {
        console.log('\n✅ Node.js、npx 和桌面安装路径检查通过。请另行核对客户端版本，并在安装前保存工作、正常退出。');
      } else {
        console.log('\n❌ 部分核心前置条件未满足，请根据上方提示调整环境后再试。');
      }
      break;
    case 'status':
      status(customPath);
      break;
    case 'launch':
      launch(customPath);
      break;
    case 'watch':
    case 'daemon':
      watch(customPath);
      break;
    case 'help':
    default:
      console.log(`
Antigravity 社区中文本地化工具 (Antigravity Chinese Localization)

用法:
  node cli.js install              # 安装已检测到的桌面客户端及 VS Code 扩展汉化
  node cli.js restore              # 尝试还原桌面与 VS Code 扩展文件，并卸载全局社区插件
  node cli.js status               # 检查桌面补丁标记、备份文件与社区插件清单
  node cli.js install:vscode       # 仅安装 Google Antigravity 的 VS Code 扩展汉化
  node cli.js restore:vscode       # 仅还原 VS Code 扩展文件
  node cli.js status:vscode        # 检查 VS Code 扩展补丁标记
  node cli.js install-plugin       # 安装 Antigravity 社区中文智能体插件
  node cli.js uninstall-plugin     # 卸载社区中文智能体插件
  node cli.js check                # 检查 Node.js、npx、桌面安装路径和进程状态
  node cli.js launch               # 启动桌面客户端，启动前未检测到补丁标记时尝试安装
  node cli.js watch                # 监听 app.asar 相关文件变化，客户端未运行且缺少补丁标记时尝试安装
  node cli.js install --path <dir> # 指定自定义客户端或扩展目标

选项:
  --path <path>    指定桌面安装目录、app.asar 或 VS Code 扩展目录。restore 仅还原指定目标，保留社区插件
  --with-plugin    在执行 install 时同步安装社区插件
  --force          允许跳过关闭客户端的确认，可能丢失未保存的工作。受保护的会话仍会阻止关闭

安装前请保存工作并正常退出客户端。桌面补丁会备份并重新打包 app.asar。
VS Code 补丁会修改本机扩展清单和入口，通过本地代理加载 Webview 汉化脚本。
探测桌面路径时，若 app.asar 缺失且留有 app.asar.swap-old，会尝试恢复旧文件。
实际显示请在客户端核对。使用前请阅读 README 中的使用范围与条款风险。
`);
      break;
  }
}

module.exports = {
  getBundleScript,
  getCandidateAsarPaths,
  findAsarPath,
  tryRecoverSwappedAsar,
  isAsarPatched,
  getAsarFingerprint,
  runPreflightCheck,
  patchMenuFile,
  patchMainFile,
  patchTrayFile,
  patchWslFile,
  patchProvisionSplashFile,
  patchIpcHandlersFile,
  confirmCloseClient,
  closeAntigravitySafely,
  isProtectedEnvironment,
  findVsCodeExtensionDir,
  isVsCodeExtensionPatched,
  installVsCodePatch,
  restoreVsCodePatch
};
