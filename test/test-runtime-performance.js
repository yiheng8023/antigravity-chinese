const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const runtime = fs.readFileSync(process.env.AGY_TEST_RUNTIME || path.join(__dirname, '../core/i18n-runtime.js'), 'utf8');
const dictionary = require('../dict/zh-CN.json');
const turn = () => new Promise(resolve => setImmediate(resolve));

async function fixture(t) {
  const dom = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only' });
  t.after(() => dom.window.close());
  const window = dom.window;
  const frames = [];
  // Charge work against the frame budget independently of CI runner load.
  let clock = 0;
  Object.defineProperty(window.performance, 'now', { value: () => clock += 0.01 });
  window.requestAnimationFrame = cb => frames.push(cb);
  window.setInterval = () => 0;
  window.__AGY_I18N_DATA__ = {
    ...dictionary,
    officialPluginDescriptions: require('../dict/scoped/official-plugin-descriptions.json')
  };
  window.eval(runtime);
  await turn();
  async function frame() {
    const callbacks = frames.splice(0);
    for (const cb of callbacks) cb(window.performance.now());
    await turn();
  }
  async function drain() {
    for (let i = 0; frames.length && i < 500; i++) await frame();
    assert.equal(frames.length, 0, 'translation must drain without the 15-second fallback');
  }
  return { window, document: window.document, frame, drain };
}

test('settings-sized warm scans do not repeat DOM boundary selectors along every ancestor', async t => {
  const { window, document } = await fixture(t);
  const dialog = document.createElement('section');
  dialog.setAttribute('role', 'dialog');
  let parent = dialog;
  for (let i = 0; i < 24; i++) parent = parent.appendChild(document.createElement('div'));
  parent.innerHTML = '<section><h3>Settings</h3><p>General</p><button>Save</button></section>'.repeat(180);
  document.body.appendChild(dialog);
  window.__AGY_TRANSLATE_EL__(dialog);
  let selectors = 0;
  const original = window.Element.prototype.matches;
  window.Element.prototype.matches = function (...args) { selectors++; return original.apply(this, args); };
  try { window.__AGY_TRANSLATE_EL__(dialog); }
  finally { window.Element.prototype.matches = original; }
  const elements = dialog.querySelectorAll('*').length + 1;
  assert.ok(selectors <= elements * 20, `${selectors} selector calls for ${elements} elements exceed linear scan budget`);
  assert.equal(dialog.querySelector('h3').textContent, '设置');
});

test('a burst of more than 500 siblings is translated without dropping the tail', async t => {
  const { document, drain } = await fixture(t);
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < 650; i++) {
    const span = document.createElement('span');
    span.textContent = 'Settings';
    fragment.appendChild(span);
  }
  document.body.appendChild(fragment);
  await turn();
  await drain();
  assert.equal([...document.body.children].filter(e => e.textContent === '设置').length, 650);
});

test('one large remounted subtree is split across frames and still protects authored copies', async t => {
  const { document, frame, drain } = await fixture(t);
  const section = document.createElement('section');
  section.innerHTML = '<span>Settings</span>'.repeat(1200) +
    '<div data-testid="user-input-step"><button>Settings</button></div>';
  document.body.appendChild(section);
  await turn();
  await frame();
  const done = () => [...section.children].filter(e => e.tagName === 'SPAN' && e.textContent === '设置').length;
  assert.ok(done() > 0 && done() < 1200, `first frame translated ${done()} rows; a root must not consume the entire frame`);
  await drain();
  assert.equal(done(), 1200);
  assert.equal(section.querySelector('[data-testid="user-input-step"]').textContent, 'Settings');
});

test('a newly opened settings sidebar runs ahead of an older scan within the frame budget', async t => {
  const { document, frame, drain } = await fixture(t);
  const background = document.createElement('div');
  background.innerHTML = '<span>Settings</span>'.repeat(1200);
  document.body.appendChild(background);
  await turn();
  await frame();
  assert.equal(background.lastChild.textContent, 'Settings');

  const portal = document.createElement('div');
  portal.setAttribute('data-base-ui-portal', '');
  document.body.appendChild(portal);
  const settings = document.createElement('div');
  settings.className = 'settings-modal-backdrop';
  settings.innerHTML = `<div class="settings-modal-container" role="dialog">
    <div data-testid="settings-sidebar">
      <h1>Settings</h1><button data-testid="settings-nav-item-General"><span>General</span></button>
      <div data-testid="user-input-step">Settings</div>
    </div>
    <main><h2>Appearance</h2></main>
  </div>`;
  portal.appendChild(settings);
  await turn();
  await frame();
  assert.equal(settings.querySelector('h1').textContent, '设置');
  assert.equal(settings.querySelector('button').textContent, '通用');
  assert.equal(settings.querySelector('[data-testid="user-input-step"]').textContent, 'Settings');
  assert.equal(background.lastChild.textContent, 'Settings');
  await drain();
  assert.equal(background.lastChild.textContent, '设置');
  assert.equal(settings.querySelector('main h2').textContent, '外观');
});

test('content ownership is rechecked after yielding and moving a queued node', async t => {
  const { document, frame, drain } = await fixture(t);
  const section = document.createElement('section');
  section.innerHTML = '<span>Settings</span>'.repeat(1200);
  const content = document.createElement('div');
  content.setAttribute('data-testid', 'user-input-step');
  document.body.append(section, content);
  await turn();
  await frame();
  const late = section.lastElementChild;
  late.setAttribute('title', 'Settings');
  content.appendChild(late);
  await turn();
  await drain();
  assert.equal(late.textContent, 'Settings');
  assert.equal(late.title, 'Settings');
  section.appendChild(late);
  await turn();
  await drain();
  assert.equal(late.textContent, '设置');
  assert.equal(late.title, '设置');
});

test('switching a settings pane localizes its first paint while an older subtree is queued', async t => {
  const { document, frame, drain } = await fixture(t);
  const settings = document.createElement('div');
  settings.className = 'settings-modal-backdrop';
  settings.innerHTML = '<div class="settings-modal-container"><main><h2>Appearance</h2></main></div>';
  document.body.appendChild(settings);
  await turn();
  await drain();
  const background = document.createElement('div');
  background.innerHTML = '<span>Settings</span>'.repeat(1200);
  document.body.appendChild(background);
  await turn();
  await frame();
  assert.equal(background.lastChild.textContent, 'Settings');

  const pane = settings.querySelector('main');
  pane.innerHTML = '<h2>General</h2><input placeholder="Search settings"><button>Save</button>' +
    '<div data-testid="user-input-step">General</div>';
  await turn();
  // Observer delivery completes before the renderer can draw this frame.
  assert.equal(pane.querySelector('h2').textContent, '通用');
  assert.equal(pane.querySelector('input').placeholder, '搜索设置');
  assert.equal(pane.querySelector('button').textContent, '保存');
  assert.equal(pane.querySelector('[data-testid="user-input-step"]').textContent, 'General');
  assert.equal(background.lastChild.textContent, 'Settings');
  await drain();
  assert.equal(background.lastChild.textContent, '设置');
});

test('permission select mounted in a separate portal is translated before its first frame', async t => {
  const { document, frame, drain } = await fixture(t);
  const background = document.createElement('div');
  background.innerHTML = '<span>Settings</span>'.repeat(1200);
  document.body.append(background);
  await turn();
  await frame();
  assert.equal(background.lastChild.textContent, 'Settings');

  const portal = document.createElement('div');
  portal.setAttribute('data-base-ui-portal', '');
  portal.innerHTML = `<div class="z-[6000]">
    <div data-select-popup="" class="agy-overlay">
      <div role="listbox">
        <div role="option" class="agy-overlay-item" data-value="Auto">
          <div><div class="truncate">Auto</div><span class="text-muted-foreground">Automatically decide if commands run.</span></div>
        </div>
        <div role="option" class="agy-overlay-item" data-value="Turbo">
          <div><div class="truncate">Turbo</div><span class="text-muted-foreground">Run all commands without restrictions.</span></div>
        </div>
      </div>
    </div>
  </div>`;
  document.body.append(portal);
  await turn();
  const options = [...portal.querySelectorAll('[role="option"]')];
  assert.deepEqual(options.map(el => el.querySelector('.truncate').textContent), ['自动审查', '完全权限']);
  assert.deepEqual(options.map(el => el.querySelector('.text-muted-foreground').textContent),
    ['自动决定是否运行命令。', '无限制运行所有命令。']);
  assert.deepEqual(options.map(el => el.dataset.value), ['Auto', 'Turbo']);
  assert.equal(background.lastChild.textContent, 'Settings');
  const label = options[0].querySelector('.truncate');
  label.firstChild.data = 'Auto';
  await turn();
  assert.equal(label.textContent, '自动审查');
  await drain();
  assert.equal(background.lastChild.textContent, '设置');
});

test('2.39 permission menu and voice dialog localize before the first frame', async t => {
  const { document, frame, drain } = await fixture(t);
  const background = document.createElement('div');
  background.innerHTML = '<span>Settings</span>'.repeat(1200);
  document.body.append(background);
  await turn();
  await frame();
  assert.equal(background.lastChild.textContent, 'Settings');

  const menuPortal = document.createElement('div');
  menuPortal.setAttribute('data-base-ui-portal', '');
  menuPortal.innerHTML = `<div><div role="menu" class="agy-overlay" data-testid="permissions-menu">
    <div data-testid="permissions-project-options">
      <span>This Conversation</span>
      <div role="menuitem" data-testid="permissions-preset-option-auto">
        <span class="truncate">Auto</span><span>Automatically decide if commands run.</span>
      </div>
    </div>
  </div></div>`;
  document.body.append(menuPortal);
  await turn();
  const menu = menuPortal.querySelector('[role="menu"]');
  assert.equal(menu.querySelector('[role="menuitem"]').dataset.testid, 'permissions-preset-option-auto');

  const voicePortal = document.createElement('div');
  voicePortal.setAttribute('data-base-ui-portal', '');
  voicePortal.innerHTML = `<div><div role="dialog" data-testid="voice-picker">
    <h2>Choose Antigravity's Voice</h2>
    <span data-testid="voice-picker-name">Clear and friendly</span><p>Clear and friendly</p>
    <button data-testid="voice-picker-next" aria-label="Next voice"></button>
  </div></div>`;
  document.body.append(voicePortal);
  await turn();
  const labels = () => [
    menu.querySelector('[data-testid="permissions-project-options"] > span').textContent,
    menu.querySelector('.truncate').textContent,
    voicePortal.querySelector('h2').textContent,
    voicePortal.querySelector('p').textContent,
    voicePortal.querySelector('button').getAttribute('aria-label')
  ];
  const firstPaint = labels();
  assert.equal(voicePortal.querySelector('[data-testid="voice-picker-name"]').textContent, 'Clear and friendly');
  assert.equal(background.lastChild.textContent, 'Settings');
  await drain();
  const expected = ['此会话', '自动审查', '选择 Antigravity 的语音', '清晰友好', '下一个语音'];
  assert.deepEqual(labels(), expected, 'the popup labels eventually translate');
  assert.deepEqual(firstPaint, expected, 'the popup labels must already be translated before paint');
  assert.equal(background.lastChild.textContent, '设置');
});

test('foreground changes use a bounded first paint slice and translate again on reused nodes', async t => {
  const { document, drain } = await fixture(t);
  const portal = document.createElement('div');
  portal.setAttribute('data-base-ui-portal', '');
  portal.innerHTML = '<div data-testid="model-selector-panel"><h2>Usage</h2>' +
    '<input placeholder="Search settings">' + '<span>Settings</span>'.repeat(700) + '</div>';
  document.body.appendChild(portal);
  await turn();
  const rows = [...portal.querySelectorAll('span')];
  assert.equal(portal.querySelector('h2').textContent, '用量');
  const initial = rows.filter(row => row.textContent === '设置').length;
  assert.ok(initial > 0 && initial < rows.length, `first observer pass translated ${initial} rows`);
  await drain();
  assert.ok(rows.every(row => row.textContent === '设置'));
  portal.querySelector('h2').firstChild.data = 'General';
  portal.querySelector('input').placeholder = 'Settings';
  await turn();
  assert.equal(portal.querySelector('h2').textContent, '通用');
  assert.equal(portal.querySelector('input').placeholder, '设置');
});

test('a foreground mount does not rescan the same panel from its outer wrapper', async t => {
  const { window, document, drain } = await fixture(t);
  const backdrop = document.createElement('div');
  backdrop.className = 'settings-modal-backdrop';
  backdrop.innerHTML = '<div class="settings-modal-container"><h2>General</h2></div><style></style>';
  const heading = backdrop.querySelector('h2');
  const original = window.Element.prototype.getAttribute;
  let reads = 0;
  window.Element.prototype.getAttribute = function (name) {
    if (this === heading && name === 'data-testid') reads++;
    return original.call(this, name);
  };
  try {
    document.body.appendChild(backdrop);
    await turn();
    const firstPass = reads;
    assert.equal(heading.textContent, '通用');
    assert.ok(firstPass > 0);
    await drain();
    assert.equal(reads, firstPass, `settings heading boundary reads rose from ${firstPass} to ${reads}`);
  } finally { window.Element.prototype.getAttribute = original; }
});
