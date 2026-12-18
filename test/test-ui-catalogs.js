'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { checkInventory } = require('../tools/ui-inventory');
const dictionary = require('../dict/zh-CN.json');

const hash = buffer => createHash('sha256').update(buffer).digest('hex');
const encode = entries => Buffer.from(JSON.stringify(entries));
const first = '9007199254740992';
const second = '9007199254740993';

function sample() {
  const source = Buffer.from('chrome.i18n.getMessage("' + second + '"); chrome.i18n.getMessage("' + first +
    '"); chrome.i18n.getMessage("' + second + '")');
  const english = encode({ [first]: { message: 'New' }, [second]: { message: 'New' }, 7: { message: 'Enter' } });
  const chinese = encode({ 7: { message: 'Enter' }, [second]: { message: 'New' }, [first]: { message: '新' } });
  const inventory = {
    source: { version: 'test', sha256: hash(source), catalogSha256: hash(english), zhCatalogSha256: hash(chinese) },
    ui: ['New'], preserve: [], messageIds: { New: [second] }, expected: { New: '新建' }
  };
  return { source, english, chinese, inventory };
}

test('three-way audit keeps distinct long IDs, repeated calls and reviewed scope separate', () => {
  const { source, english, chinese, inventory } = sample();
  const result = checkInventory(dictionary, inventory, source, english, chinese);
  assert.equal(result.ok, true);
  assert.equal(result.sourceVerified, true);
  const { summary, rows } = result.catalogDiff;
  assert.equal(summary.catalog.total, 3);
  assert.equal(summary.referenced.total, 2);
  assert.equal(summary.referenced.unchanged, 1);
  assert.equal(summary.ambiguousEnglish, 1);
  const a = rows.find(row => row.id === first);
  const b = rows.find(row => row.id === second);
  assert.deepEqual([a.english, a.chinese, a.project, a.match], ['New', '新', '新建', 'exact']);
  assert.deepEqual([a.ambiguous, a.review, a.comparison], [true, null, 'different']);
  assert.deepEqual([b.ambiguous, b.review, b.comparison], [true, 'ui', 'project-only']);
  assert.equal(rows.find(row => row.id === '7').referenced, false);
  assert.equal(rows.length, 3);
});

test('three-way audit only verifies the reviewed bundle and both original catalogs', () => {
  const { source, english, chinese, inventory } = sample();
  const previous = { ...inventory, source: { ...inventory.source, zhCatalogSha256: undefined } };
  const basic = checkInventory(dictionary, previous, source, english);
  assert.equal(basic.sourceVerified, true);
  assert.equal(Object.hasOwn(basic, 'catalogDiff'), false);
  assert.equal(checkInventory(dictionary, inventory, source, english).ok, true);
  assert.equal(checkInventory(dictionary, inventory).sourceVerified, false);

  const result = checkInventory(dictionary, inventory, source, english, english);
  assert.equal(result.ok, false);
  assert.equal(result.sourceVerified, false);
  assert.match(result.errors.join(' '), /Chinese catalog/);
  assert.equal(result.catalogDiff.hashes.zhCatalogSha256, hash(english));
  assert.equal(result.catalogDiff.summary.catalog.unchanged, 3);
  for (const [saved, bundle, en] of [
    [previous, source, english], [inventory, Buffer.concat([source, Buffer.from(' ')]), english],
    [inventory, source, Buffer.concat([english, Buffer.from(' ')])]
  ]) {
    const preview = checkInventory(dictionary, saved, bundle, en, chinese);
    assert.equal(preview.sourceVerified, false);
    assert.equal(preview.ok, false);
    assert.ok(preview.catalogDiff.rows.every(row => row.review === null));
  }
  assert.throws(() => checkInventory(dictionary, inventory, source, undefined, chinese), /--catalog/);
  assert.throws(() => checkInventory(dictionary, inventory, undefined, english, chinese), /--bundle/);
});

function inspect(source, english, chinese) {
  const inventory = { source: { sha256: hash(source), catalogSha256: hash(english), zhCatalogSha256: hash(chinese) },
    ui: [], preserve: [], messageIds: {} };
  return checkInventory(dictionary, inventory, source, english, chinese);
}

test('catalog differences expose missing, extra and unresolved IDs even outside the component list', () => {
  const source = Buffer.from('chrome.i18n.getMessage("1");chrome.i18n.getMessage("3");chrome.i18n.getMessage("4")');
  const en = encode({ 1: { message: 'New' }, 2: { message: 'Open' } });
  const zh = encode({ 1: { message: '新建' }, 3: { message: '未知' } });
  const result = inspect(source, en, zh);
  assert.equal(result.ok, false);
  assert.equal(result.sourceVerified, false);
  assert.match(result.errors.join(' '), /message ID/);
  assert.deepEqual(result.catalogDiff.missing, { english: ['3', '4'], chinese: ['2', '4'] });
  assert.equal(result.catalogDiff.summary.catalog.total, 2);
  assert.equal(result.catalogDiff.summary.referenced.total, 3);
  assert.equal(result.catalogDiff.summary.reviewed, null);
  assert.equal(result.catalogDiff.rows.find(row => row.id === '2').comparison, 'missing');
  assert.equal(result.catalogDiff.rows.find(row => row.id === '4').english, null);
  assert.equal(result.catalogDiff.rows.find(row => row.id === '1').comparison, 'agree');
  assert.throws(() => inspect(Buffer.from('const name = "1"'), en, zh), /no direct message IDs/i);
});

test('three-way audit rejects malformed catalogs and duplicate JSON keys without mistaking quoted text for keys', () => {
  const { source, english, chinese } = sample();
  const bad = ['[]', 'null', '{"abc":{"message":"text"}}', '{"7":{"message":0}}',
    '{"7":{"message":" "}}', '{"7":{"message":"X","placeholders":[]}}',
    '{"7":{"message":"X"},"\\u0037":{"message":"Y"}}', '{"7":{"message":"A","message":"B"}}'];
  for (const raw of bad) {
    assert.throws(() => inspect(source, Buffer.from(raw), chinese), /English catalog/);
    assert.throws(() => inspect(source, english, Buffer.from(raw)), /Chinese catalog/);
  }
  const text = { message: 'Usage: "7": }' };
  const valid = encode({ [first]: text, [second]: text });
  assert.equal(inspect(source, valid, valid).ok, true);
});

test('placeholder checks catch lost or rebound variables and plurals, not reordering or literal ICU branches', () => {
  const named = { message: '$FROM$ to $TO$', placeholders: { FROM: { content: '$1' }, TO: { content: '$2' } } };
  const plural = { message: '{COUNT, plural, =1 {available} other {# in {FOLDER}}}' };
  const source = Buffer.from([1, 2, 3, 4, 5, 6].map(id => 'chrome.i18n.getMessage("' + id + '")').join(';'));
  const en = encode({ 1: named, 2: named, 3: named, 4: plural, 5: plural, 6: plural });
  const zh = encode({
    1: { ...named, message: '到 $TO$，来自 $FROM$' },
    2: { ...named, message: '$FROM$ 到 $FROM$' },
    3: { ...named, placeholders: { FROM: { content: '$2' }, TO: { content: '$1' } } },
    4: { message: '{COUNT, plural, =1 {可用} other {{FOLDER} 中有 # 个}}' },
    5: { message: '{TOTAL, plural, =1 {可用} other {共 # 个}}' },
    6: { message: '{COUNT, plural, =1 {可用} other {{FOLDER} 中可用}}' }
  });
  const { ok, catalogDiff, errors } = inspect(source, en, zh);
  assert.equal(ok, false);
  assert.match(errors.join(' '), /placeholder/i);
  assert.deepEqual(catalogDiff.rows.map(row => row.placeholderIssues),
    [[], ['markers'], ['metadata'], [], ['markers'], ['markers']]);
  assert.equal(catalogDiff.summary.referenced.plural, 3);
  assert.equal(catalogDiff.summary.referenced.placeholderMismatches, 4);
  assert.equal(catalogDiff.summary.referenced.unchangedPlural, 0);
});

test('2.42 accepts a literal 1 only in the native exact-one plural arm', () => {
  const source = Buffer.from('chrome.i18n.getMessage("1")');
  const en = encode({ 1: { message: '{COUNT, plural, =1 {# tool enabled} other {# tools enabled}}' } });
  function compare(single, other = '已启用 # 个工具') {
    const zh = encode({ 1: { message: '{COUNT, plural, =1 {' + single + '} other {' + other + '}}' } });
    return inspect(source, en, zh).catalogDiff.rows[0].placeholderIssues;
  }
  assert.deepEqual(compare('已启用 1 个工具'), []);
  assert.deepEqual(compare('（1 个工具）'), []);
  assert.deepEqual(compare('已启用 # 个工具'), []);
  for (const invalid of ['已启用工具', '共 11 个工具', '共 1.5 个工具', '共 2 个工具']) {
    assert.deepEqual(compare(invalid), ['markers']);
  }
  assert.deepEqual(compare('已启用 1 个工具', '已启用 1 个工具'), ['markers']);
  assert.deepEqual(compare('已启用 # 个工具', '已启用 1 个工具'), ['markers']);
  assert.deepEqual(compare('已启用 1 个工具', '已启用 # 个工具（共 # 个）'), ['markers']);
});

test('the catalog report distinguishes rule hits, mixed terminology, protected templates and possible rewrites', () => {
  const en = encode({
    1: { message: 'Fork Conversation' }, 2: { message: 'Skills' }, 3: { message: '2 attachments' },
    4: { message: 'OAuth' }, 5: { message: 'Apps' }, 6: { message: '2 attachments' }
  });
  const zh = encode({
    1: { message: 'Fork 对话' }, 2: { message: 'Skill' }, 3: { message: '2 attachments' },
    4: { message: 'OAuth' }, 5: { message: '应用' }, 6: { message: '2 attachments' }
  });
  const source = Buffer.from([1, 2, 3, 4, 5, 6].map(id => 'chrome.i18n.getMessage("' + id + '")').join(';'));
  const inventory = {
    source: { sha256: hash(source), catalogSha256: hash(en), zhCatalogSha256: hash(zh) },
    ui: ['Fork Conversation', '2 attachments'],
    preserve: [{ text: 'OAuth', kind: 'technical', reason: 'Protocol name' }],
    messageIds: { 'Fork Conversation': ['1'], '2 attachments': ['3', '6'], OAuth: ['4'] }
  };
  const result = checkInventory(dictionary, inventory, source, en, zh);
  assert.equal(result.ok, true);
  const { summary, rows } = result.catalogDiff;
  assert.equal(summary.catalog.han, 2);
  assert.equal(summary.catalog.changedNonHan, 1);
  assert.equal(summary.catalog.nativeRewrites, 1);
  assert.equal(summary.referenced.projectOnly, 2);
  assert.deepEqual(summary.reviewed, { uiTexts: 2, uiIds: 3, unchangedTexts: 1, unchangedIds: 2,
    unchangedExact: 0, unchangedRule: 1, preserveIds: 1 });
  assert.deepEqual([rows[0].comparison, rows[0].project], ['different', '分叉会话']);
  assert.equal(rows[1].nativeRewrite, '技能');
  assert.deepEqual([rows[2].match, rows[2].project], ['rule', '2 个附件']);
  assert.deepEqual([rows[3].review, rows[3].comparison], ['technical', 'unchanged']);
  assert.equal(rows[3].preserveReason, 'Protocol name');
  assert.deepEqual([rows[4].project, rows[4].comparison], [null, 'native-only']);
});

test('audit:ui previews a new release without approving it or overwriting inputs and existing reports', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-ui-audit-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const { source, english, chinese } = sample();
  const files = ['main.js', 'en.json', 'zh-CN.json'].map(name => path.join(dir, name));
  [source, english, chinese].forEach((data, i) => fs.writeFileSync(files[i], data));
  const args = ['--bundle', files[0], '--catalog', files[1], '--zh-catalog', files[2]];
  const run = (...params) => spawnSync(process.execPath, [require.resolve('../tools/ui-inventory'), ...params],
    { cwd: dir, encoding: 'utf8' });
  const report = path.join(dir, 'preview.json');
  const preview = run(...args, '--report', report);
  assert.equal(preview.status, 1, preview.stderr);
  assert.match(preview.stdout, /unverified/i);
  assert.doesNotMatch(preview.stdout, /"rows"/);
  const [result] = JSON.parse(fs.readFileSync(report, 'utf8'));
  assert.equal(result.ok, false);
  assert.equal(result.sourceVerified, false);
  assert.equal(result.catalogDiff.summary.reviewed, null);
  assert.equal(result.catalogDiff.hashes.sha256, hash(source));
  assert.equal(result.catalogDiff.rows.length, 3);
  assert.ok(result.catalogDiff.rows.every(row => row.review === null));
  assert.equal(run(...args, '--report', files[2]).status, 2);
  assert.deepEqual(fs.readFileSync(files[2]), chinese);
  assert.equal(run(...args, '--report', report).status, 2);
  assert.equal(run('--zh-catalog', files[2]).status, 2);
  assert.equal(run(...args.slice(0, 4)).status, 2);
  const saved = run();
  assert.equal(saved.status, 0);
  assert.match(saved.stdout, /Saved inventories only/);
  assert.doesNotMatch(saved.stdout, /catalogDiff/);
  assert.deepEqual(fs.readdirSync(dir).sort(), ['en.json', 'main.js', 'preview.json', 'zh-CN.json']);
});

test('mixed-language examples must be referenced and agree with both catalogs, even after a hash update', () => {
  const { inventory, english, chinese, source } = sample();
  for (const [id, en, zh] of [[first, 'New', '新建'], [first, 'Open', '新'], ['7', 'Enter', 'Enter'], [7, 'Enter', 'Enter']]) {
    const result = checkInventory(dictionary, { ...inventory, mixedSamples: { badge: { id, en, zh } } }, source, english, chinese);
    assert.equal(result.sourceVerified, false);
    assert.match(result.errors.join(' '), /mixed.*badge/i);
  }
  const valid = { ...inventory, mixedSamples: { badge: { id: first, en: 'New', zh: '新' } } };
  assert.equal(checkInventory(dictionary, valid, source, english, chinese).ok, true);
});

test('manual review can locate literal call sites without losing repeats or counting computed IDs', () => {
  const script = `const icon = '🌏'
    chrome.i18n.getMessage('1', ['x'])
    chrome.i18n.getMessage("1")
    chrome.i18n.getMessage("2" + suffix)
    notchrome.i18n.getMessage("2")`;
  const en = encode({ 1: { message: 'New' }, 2: { message: 'New' } });
  const zh = encode({ 1: { message: '新' }, 2: { message: '新建' } });
  const { catalogDiff: { rows } } = inspect(Buffer.from(script), en, zh);
  assert.deepEqual(rows[0].callOffsets, [script.indexOf('chrome.'), script.indexOf('chrome.i18n.getMessage("1"')]);
  assert.deepEqual(rows[1].callOffsets, []);
  assert.equal(rows[1].referenced, false);
});

test('the project candidate must keep all placeholders independently of the native translation', () => {
  const source = Buffer.from('chrome.i18n.getMessage("1"); chrome.i18n.getMessage("2")');
  const en = encode({ 1: { message: 'Open $FILE$' }, 2: { message: '$FROM$ to $TO$' } });
  const zh = encode({ 1: { message: '打开 $FILE$' }, 2: { message: '$FROM$ 至 $TO$' } });
  const inventory = { source: { sha256: hash(source), catalogSha256: hash(en), zhCatalogSha256: hash(zh) },
    ui: [], preserve: [], messageIds: {} };
  const project = { exact: { 'Open $FILE$': '打开', '$FROM$ to $TO$': '到 $TO$，从 $FROM$ 出发' } };
  const result = checkInventory(project, inventory, source, en, zh);
  assert.equal(result.ok, false);
  assert.deepEqual(result.catalogDiff.rows.map(row => row.placeholderIssues), [['project-markers'], []]);
});
