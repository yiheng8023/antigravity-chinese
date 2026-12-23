/**
 * Antigravity 全生态终极全局一致性与质量深度体检分析器
 * (Ultimate Global Consistency & Quality Audit for Antigravity Chinese Ecosystem)
 * 
 * 覆盖六大维度：
 * 1. 版本链与元数据全链路一致性 (Version & Metadata Chain)
 * 2. 核心学术与计算机术语一致性 (Core Technical Terminology)
 * 3. 通用操作高频动词与枚举一致性 (Action Verbs & Enumerations)
 * 4. 出版级排版、全角标点与通用规范字质检 (Typography & Punctuation Integrity)
 * 5. 动态正则捕获组守恒与安全性 (Regex Invariance & ReDoS Safety)
 * 6. 多端生态（客户端 + VS Code 扩展 + 插件）组件对齐 (Ecosystem Alignment)
 */

const fs = require('fs');
const { parseExactSource, checkPatternSources } = require('./dict-source');
const { checkReleaseDocs, checkCommandExamples } = require('./release-docs');
const path = require('path');
const { isDeepStrictEqual } = require('util');

const ROOT_DIR = path.join(__dirname, '..');
const pkgPath = path.join(ROOT_DIR, 'package.json');
const readmeZhPath = path.join(ROOT_DIR, 'README.md');
const readmeEnPath = path.join(ROOT_DIR, 'README.en.md');
const dictPath = path.join(ROOT_DIR, 'dict', 'zh-CN.json');
const vscodePatchPath = path.join(ROOT_DIR, 'core', 'vscode-patch.js');
const cliPath = path.join(ROOT_DIR, 'cli.js');

const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const currentVersion = pkg.version;
const dict = JSON.parse(fs.readFileSync(dictPath, 'utf8'));
const exact = dict.exact || {};
const patterns = dict.patterns || [];

console.log('================================================================');
console.log('  🔍 Antigravity 本地化静态一致性检查  ');
console.log(`  当前目标版本: v${currentVersion} | 词条总数: ${Object.keys(exact).length} | 动态正则: ${patterns.length}`);
console.log('================================================================\n');

let issues = [];
let passCount = 0;

function check(title, fn) {
  try {
    const res = fn();
    if (res === true || (res && res.ok)) {
      console.log(`  ✅ [PASS] ${title}`);
      passCount++;
    } else {
      const msg = (res && res.message) ? res.message : '检查未通过';
      console.log(`  ❌ [FAIL] ${title} -> ${msg}`);
      issues.push({ title, message: msg });
    }
  } catch (err) {
    console.log(`  💥 [ERROR] ${title} -> ${err.message}`);
    issues.push({ title, message: err.message });
  }
}

// ==========================================================================
// 维度 1: 版本链与元数据全链路一致性
// ==========================================================================
console.log('【维度 1】版本链与元数据全链路一致性 (Version & Metadata Chain)');

const readmeZh = fs.readFileSync(readmeZhPath, 'utf8');
const readmeEn = fs.readFileSync(readmeEnPath, 'utf8');

check(`中英文 README 的当前版本 v${currentVersion}、适配范围与兼容公告一致`,
  () => checkReleaseDocs(readmeZh, readmeEn, currentVersion));
check('中英文 README 命令示例一致且引用的 npm 脚本存在',
  () => checkCommandExamples(readmeZh, readmeEn, pkg.scripts));

const bundle = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'dist/zh-CN.bundle.json'), 'utf8'));
check('编译词库版本与根包一致', () => bundle.version === currentVersion);

check('社区插件版本与根包一致', () => {
  const plugin = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'plugins/chinese-toolkit/plugin.json'), 'utf8'));
  return plugin.version === currentVersion;
});

check('分层词库源码与两个发布词库语义一致', () => {
  const sourceRoot = path.join(ROOT_DIR, 'dict/src');
  const pairs = new Map();
  for (const folder of ['core', 'ctx']) {
    const dir = path.join(sourceRoot, folder);
    for (const name of fs.readdirSync(dir).filter(name => name.endsWith('.json')).sort()) {
      for (const [key, value] of Object.entries(parseExactSource(fs.readFileSync(path.join(dir, name), 'utf8'), name))) {
        if (pairs.has(key)) throw new Error('分层源码包含重复词条: ' + key);
        pairs.set(key, value);
      }
    }
  }
  const rulesDir = path.join(sourceRoot, 'rules');
  const sourcePatterns = fs.readdirSync(rulesDir).filter(name => name.endsWith('.json')).sort()
    .flatMap(name => JSON.parse(fs.readFileSync(path.join(rulesDir, name), 'utf8')));
  checkPatternSources(sourcePatterns);
  const sourceExact = Object.fromEntries(pairs);
  return isDeepStrictEqual(exact, sourceExact) && isDeepStrictEqual(patterns, sourcePatterns) &&
    isDeepStrictEqual(bundle.exact, sourceExact) && isDeepStrictEqual(bundle.patterns, sourcePatterns);
});

check('中英文文档测试套件数量与 npm test 一致', () => {
  const suiteCount = (pkg.scripts.test.match(/\bnode\s+(?:--test\s+)?test\/[\w-]+\.js\b/g) || []).length;
  const zhCount = readmeZh.match(/聚合\s+(\d+)\s+套/);
  const enCount = readmeEn.match(/aggregating\s+(\d+)\s+test suites/);
  if (!suiteCount || !zhCount || !enCount || Number(zhCount[1]) !== suiteCount || Number(enCount[1]) !== suiteCount) {
    return { ok: false, message: `中英文 README 的测试套件数量必须与 npm test 的 ${suiteCount} 个入口一致` };
  }
  return true;
});

// ==========================================================================
// 维度 2: 核心学术与计算机术语一致性
// ==========================================================================
console.log('\n【维度 2】核心学术与计算机术语一致性 (Core Technical Terminology)');

const termRules = [
  { term: 'Agent', expected: '智能体', forbidden: ['代理', '智能助手'] },
  { term: 'Subagent', expected: '子智能体', forbidden: ['子代理', '从属代理'] },
  { term: 'Subagents', expected: '子智能体', forbidden: ['子代理', '从属代理'] },
  { term: 'Workspace', expected: '工作区', forbidden: ['工作空间'] },
  { term: 'Artifact', expected: '产物', forbidden: ['工件', '制品'] },
  { term: 'Artifacts', expected: ['产物', '产物文档'], forbidden: ['工件', '制品'] },
  { term: 'Context', expected: '上下文', forbidden: ['语境'] },
  { term: 'Prompt', expected: '提示词', forbidden: ['提示符'] },
  { term: 'Telemetry', expected: '遥测诊断', forbidden: ['远程测量'] }
];

for (const rule of termRules) {
  check(`术语 [${rule.term}] 标准化为 "${Array.isArray(rule.expected) ? rule.expected.join('/') : rule.expected}"`, () => {
    const actual = exact[rule.term];
    if (actual !== undefined) {
      if (Array.isArray(rule.expected)) {
        if (!rule.expected.includes(actual)) {
          return { ok: false, message: `精确词条匹配为 "${actual}"，不符合预期` };
        }
      } else if (actual !== rule.expected) {
        return { ok: false, message: `精确词条匹配为 "${actual}"，不符合预期 "${rule.expected}"` };
      }
    }
    // 检查词库所有中文值中是否有违规用法
    for (const [enKey, zhVal] of Object.entries(exact)) {
      if (typeof zhVal !== 'string') continue;
      for (const forb of rule.forbidden) {
        // 如果英文包含该术语，但中文出现了被禁用的翻译
        if (new RegExp(`\\b${rule.term}\\b`, 'i').test(enKey) && zhVal.includes(forb)) {
          return { ok: false, message: `词条 "${enKey}" -> "${zhVal}" 含有非标用词 "${forb}"` };
        }
      }
    }
    return true;
  });
}

// ==========================================================================
// 维度 3: 通用高频操作动词与枚举状态一致性
// ==========================================================================
console.log('\n【维度 3】通用高频操作动词与枚举状态一致性 (Action Verbs & Enums)');

const actionVerbMap = {
  'Save': '保存',
  'Cancel': '取消',
  'Delete': '删除',
  'Confirm': '确认',
  'Retry': '重试',
  'Copy': '复制',
  'Close': '关闭',
  'Open': '打开',
  'Allow': '允许',
  'Deny': '拒绝',
  'Inherit Global': ['继承全局设置', '继承全局配置']
};

for (const [enVerb, expectedZh] of Object.entries(actionVerbMap)) {
  check(`高频动词/选项 [${enVerb}] 标准化为 "${Array.isArray(expectedZh) ? expectedZh.join('/') : expectedZh}"`, () => {
    const val = exact[enVerb];
    if (val) {
      if (Array.isArray(expectedZh)) {
        if (!expectedZh.includes(val)) {
          return { ok: false, message: `实际为 "${val}"，期望为 "${expectedZh.join('/')}"` };
        }
      } else if (val !== expectedZh) {
        return { ok: false, message: `实际为 "${val}"，期望为 "${expectedZh}"` };
      }
    }
    return true;
  });
}

// ==========================================================================
// 维度 4: 出版级排版、全角标点与规范汉字质检
// ==========================================================================
console.log('\n【维度 4】出版级排版、全角标点与规范汉字质检 (Typography & Punctuation)');

check('全角标点规范性（中文句末无残留英文半角标点）', () => {
  const badPunctuation = [];
  for (const [en, zh] of Object.entries(exact)) {
    if (typeof zh !== 'string') continue;
    if (/[\u4e00-\u9fa5]+:$/.test(zh)) badPunctuation.push(`[${en}]: 末尾半角冒号`);
    if (/[\u4e00-\u9fa5]+\?$/.test(zh)) badPunctuation.push(`[${en}]: 末尾半角问号`);
    if (/[\u4e00-\u9fa5]+!$/.test(zh)) badPunctuation.push(`[${en}]: 末尾半角叹号`);
  }
  if (badPunctuation.length > 0) {
    return { ok: false, message: `发现 ${badPunctuation.length} 处标点违规: ${badPunctuation.slice(0, 3).join('; ')}` };
  }
  return true;
});

check('高频错别字 0 容忍筛查（登录/账号/按钮/其他/作为/覆盖）', () => {
  const typoRules = [
    { regex: /登陆/, name: '登陆 -> 登录' },
    { regex: /帐号/, name: '帐号 -> 账号' },
    { regex: /按纽/, name: '按纽 -> 按钮' },
    { regex: /其它/, name: '其它 -> 其他' },
    { regex: /做为/, name: '做为 -> 作为' },
    { regex: /幅盖/, name: '幅盖 -> 覆盖' }
  ];
  const typos = [];
  for (const [en, zh] of Object.entries(exact)) {
    if (typeof zh !== 'string') continue;
    for (const rule of typoRules) {
      if (rule.regex.test(zh)) typos.push(`[${en}] ${rule.name}`);
    }
  }
  if (typos.length > 0) {
    return { ok: false, message: `发现错别字: ${typos.join('; ')}` };
  }
  return true;
});

// ==========================================================================
// 维度 5: 动态正则捕获组守恒与安全性
// ==========================================================================
console.log('\n【维度 5】动态正则捕获组守恒与安全性 (Regex Invariance & Safety)');

check('所有级联正则语法有效且捕获组数量守恒', () => {
  let errCount = 0;
  for (const p of patterns) {
    try {
      const reg = new RegExp(p.regex);
      // 计算捕获组数量
      const dummyMatch = p.regex.match(/(?:[^\\]|^)\((?!\?)/g) || [];
      const groupCount = dummyMatch.length;
      // 检查 replacement 中引用的最大 group
      const refs = (p.replacement.match(/\$(\d+)/g) || []).map(r => parseInt(r.slice(1), 10));
      for (const ref of refs) {
        if (ref > groupCount) {
          errCount++;
          return { ok: false, message: `正则 /${p.regex}/ 捕获组数量(${groupCount})小于反向引用 \$${ref}` };
        }
      }
    } catch (e) {
      return { ok: false, message: `正则编译失败: ${p.regex} -> ${e.message}` };
    }
  }
  return true;
});

check('全局锚定正则未越界覆盖已知 runtime 作用域规则', () => {
  const scopedSamples = [
    'You have hit your weekly limit, it refreshes in 4 天 23 小时. If on a supported paid plan, you can use AI credits in the interim or upgrade to a higher tier.',
    'You have hit your weekly limit, the 5-hour limit does not currently apply. Your weekly limit will fully refresh in 4 天 23 小时.',
    'Available AI credits: 500',
    '96% used'
  ];
  const violations = [];
  for (const p of patterns) {
    // 仅拦截锚定整句的全局正则，避免误报用于级联二次替换的非锚定单位子规则
    if (!p.regex.startsWith('^')) continue;
    const reg = new RegExp(p.regex);
    for (const sample of scopedSamples) {
      if (reg.test(sample)) {
        violations.push(`/${p.regex}/ 命中受作用域保护样本 "${sample}"`);
      }
    }
  }
  if (violations.length > 0) {
    return { ok: false, message: violations.join('; ') };
  }
  return true;
});

// ==========================================================================
// 维度 6: 多端生态组件对齐与文件存在性
// ==========================================================================
console.log('\n【维度 6】多端生态组件对齐与关键链路完备性 (Ecosystem Integrity)');

const criticalFiles = [
  'AGENTS.md',
  'CONTRIBUTING.md',
  'cli.js',
  'install.bat',
  'install-vscode.bat',
  'restore-vscode.bat',
  'core/i18n-runtime.js',
  'core/vscode-patch.js',
  'core/asar-unpack.js',
  'plugins/chinese-toolkit/skills/i18n-diagnostics/SKILL.md',
  'dict/zh-CN.json',
  'test/test-vscode-patch.js',
  'test/verify.js',
  'test/test-asar-lifecycle.js'
];

for (const rel of criticalFiles) {
  check(`关键生态文件 [${rel}] 完整存在`, () => {
    return fs.existsSync(path.join(ROOT_DIR, rel));
  });
}

check('VS Code 扩展微代理模板核心防御机制具备 (GZIP 解压、WHATWG URL 与 WebSocket Origin 来源重写)', () => {
  const content = fs.readFileSync(vscodePatchPath, 'utf8');
  const hasGzip = content.includes('zlib.gunzipSync') && content.includes('accept-encoding');
  const hasWhatwg = content.includes('new URL(');
  const hasOriginRewrite = content.includes('targetHeaders.origin = targetOrigin') && content.includes('x-forwarded-host');
  if (!hasGzip) return { ok: false, message: '缺失 GZIP 自动解压防御' };
  if (!hasWhatwg) return { ok: false, message: '缺失 WHATWG URL 规范重构' };
  if (!hasOriginRewrite) return { ok: false, message: '缺失 WebSocket/HTTP Origin 来源重写防御' };
  return true;
});

check('仓库零过程产物与临时垃圾残留 (Zero Process Artifacts & Leftovers)', () => {
  const rootEntries = fs.readdirSync(ROOT_DIR);
  const forbiddenRoot = rootEntries.filter(name =>
    /^RELEASE_NOTES_.*\.md$/i.test(name) ||
    name === 'preload.js' ||
    name === '__asar_temp_unpack__' ||
    /\.asar(\.|$)/i.test(name)
  );
  if (forbiddenRoot.length > 0) {
    return { ok: false, message: `根目录存在临时过程残留: ${forbiddenRoot.join(', ')}` };
  }
  const testEntries = fs.readdirSync(path.join(ROOT_DIR, 'test'));
  const forbiddenTest = testEntries.filter(name => /^debug.*\.js$/i.test(name));
  if (forbiddenTest.length > 0) {
    return { ok: false, message: `test/ 目录存在临时调试脚本残留: ${forbiddenTest.join(', ')}` };
  }
  return true;
});

// ==========================================================================
// 体检总结与健康指数评分
// ==========================================================================
console.log('\n================================================================');
const totalChecks = passCount + issues.length;
const healthScore = Math.round((passCount / totalChecks) * 100);
console.log(`📊 全局一致性深度体检结果: 共 ${totalChecks} 项检查 | 通过 ${passCount} 项 | 异常 ${issues.length} 项`);
console.log(`检查通过率: ${healthScore}%（仅限上述检查项）`);

if (issues.length > 0) {
  console.log('\n⚠️ 异常清单:');
  issues.forEach((it, idx) => console.log(`  ${idx + 1}. [${it.title}]: ${it.message}`));
  console.log('================================================================\n');
  process.exit(1);
} else {
  console.log('静态一致性检查通过。功能、上游适配和实机验收范围见本次维护记录。');
  console.log('================================================================\n');
  process.exit(0);
}
