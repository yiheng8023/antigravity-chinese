const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const vm = require('node:vm');
const { JSDOM } = require('jsdom');
const { patchSwarmFrames } = require('../core/swarm-frame-patch');

const host = 'http://127.0.0.1:1500';
const route = '/view/sidecar%2Fgoogle-cloud%2Fdashboard%3A%2F';
const origin = 'https://' + 'a'.repeat(50) + '-h1039199418.scf.usercontent.goog';
const shim = origin + '/antigravity-sidecar/shim.html?origin=' + encodeURIComponent(host);
const url = 'blob:' + origin + '/12345678-1234-1234-1234-123456789abc';
const slot = '<div data-testid="sidecar-iframe-slot" data-sidecar-id="google-cloud/dashboard">' +
  '<iframe data-testid="sidecar-iframe" data-sidecar-loopback="true" title="Apps" src="' + shim + '"></iframe></div>';
const shell = `<title>Apps</title><div class="shell">
  <header class="topbar"><div class="brand"><h1>Apps</h1></div>
    <button class="icon-btn refresh-btn" id="btn-refresh" title="Refresh" aria-label="Refresh"><svg></svg></button>
  </header><div class="toast" id="toast"><button id="toast-close" aria-label="Dismiss"></button></div>
  <main id="content" class="content"></main></div>`;
const card = `<section class="onboard-card">
  <div class="onboard-eyebrow"><span>Google Cloud</span></div>
  <div class="onboard-head"><h2 class="onboard-title">Publish live apps</h2>
  <p class="onboard-sub">Connect Google Cloud to see and manage apps deployed from chat.</p></div>
  <ul class="onboard-list">
    <li class="onboard-item"><svg></svg><span>Instant shareable HTTPS URLs</span></li>
    <li class="onboard-item"><svg></svg><span>Cloud Run hosting, database &amp; Sign-In</span></li>
    <li class="onboard-item"><svg></svg><span>Use your project or 10 no-cost apps, no card</span></li>
  </ul><div class="onboard-actions"><button class="btn">Connect Google Cloud</button></div>
</section>`;

const turn = () => new Promise(resolve => setImmediate(resolve));

async function launch(t, options = {}) {
  const outer = new JSDOM(options.slot ?? slot, { runScripts: 'outside-only', url: (options.host || host) + route });
  const inner = new JSDOM(options.page ?? shell, { runScripts: 'outside-only', url: options.url || url });
  t.after(() => { inner.window.close(); outer.window.close(); });
  const app = new EventEmitter();
  const contents = new EventEmitter();
  let calls = 0;
  const top = contents.mainFrame = {
    url: outer.window.location.href,
    async executeJavaScript(code) {
      const verdict = outer.window.eval(code);
      if (options.navigate) frame.url = 'about:blank';
      return verdict;
    }
  };
  const frame = {
    parent: options.nested ? {} : top, top, url: inner.window.location.href,
    origin: options.origin ?? new URL(inner.window.location.href).origin,
    async executeJavaScript(code) {
      calls++;
      return inner.window.eval(code);
    }
  };
  vm.runInNewContext(patchSwarmFrames(''), {
    require(module) {
      assert.equal(module, 'electron');
      return { app, webContents: { getAllWebContents: () => [contents] }, webFrameMain: { fromId: () => frame } };
    }, URL
  });
  function load() { contents.emit('did-frame-finish-load', {}, false, 1, 1); }
  load();
  await turn();
  return { document: inner.window.document, load, calls };
}

test('Google Cloud dashboard localizes the first header, native Refresh tooltip and accessible labels', async t => {
  const { document, calls } = await launch(t);
  assert.equal(calls, 1);
  assert.equal(document.title, '应用');
  assert.equal(document.querySelector('h1').textContent, '应用');
  const refresh = document.getElementById('btn-refresh');
  assert.equal(refresh.title, '刷新');
  assert.equal(refresh.getAttribute('aria-label'), '刷新');
  assert.ok(refresh.querySelector('svg'));
  assert.equal(document.getElementById('toast-close').getAttribute('aria-label'), '关闭');
  refresh.setAttribute('title', 'Refresh');
  refresh.setAttribute('aria-label', 'Refresh');
  await turn();
  assert.equal(refresh.title, '刷新');
  assert.equal(refresh.getAttribute('aria-label'), '刷新');
});

test('Apps receives the connection card after load and again on refresh without translating deployment data', async t => {
  const { document, load } = await launch(t);
  const main = document.querySelector('main');
  for (let i = 0; i < 2; i++) {
    main.innerHTML = card + '<article title="Refresh">Publish live apps<button>Connect Google Cloud</button></article>';
    const button = main.querySelector('.btn');
    await turn();
    assert.equal(main.querySelector('.onboard-title').textContent, '发布在线应用');
    assert.equal(main.querySelector('.onboard-sub').textContent, '连接 Google Cloud，即可查看和管理从对话中部署的应用。');
    assert.deepEqual([...main.querySelectorAll('li span')].map(el => el.textContent), [
      '即时获取可分享的 HTTPS 网址', '提供 Cloud Run 托管、数据库和登录功能',
      '可使用自己的项目，也可免费部署 10 个应用，无需信用卡'
    ]);
    assert.equal(button.textContent, '连接 Google Cloud');
    assert.equal(main.querySelector('.btn'), button);
    assert.equal(main.querySelector('.onboard-eyebrow').textContent, 'Google Cloud');
    assert.equal(main.querySelector('article').textContent, 'Publish live appsConnect Google Cloud');
    assert.equal(main.querySelector('article').title, 'Refresh');
    assert.equal(main.querySelectorAll('li svg').length, 3);
    load();
    await turn();
  }
  main.innerHTML = card.replace('Publish live apps', 'Publish live apps today');
  await turn();
  assert.equal(main.querySelector('h2').textContent, 'Publish live apps today');
  main.textContent = 'Apps';
  await turn();
  assert.equal(main.textContent, 'Apps');
});

test('Apps refuses other plugins, unbound frames, unrelated documents and navigation during verification', async t => {
  for (const config of [
    { host: 'https://example.org' }, { nested: true }, { navigate: true }, { origin: 'null' },
    { url: origin + '/antigravity-sidecar/shim.html' }, { url: 'blob:https://example.org/x' },
    { slot: slot.replace('google-cloud/dashboard', 'custom/dashboard') },
    { slot: slot.replace('antigravity-sidecar', 'antigravity-mcp-app') },
    { slot: slot.replace('true', 'false') }, { slot: slot.replace('1500', '1501') },
    { slot: slot.replace('aaaa', 'bbbb') }, { slot: slot + slot },
    { slot: '<div data-markdown-root>' + slot + '</div>' }
  ]) {
    const { calls, document } = await launch(t, config);
    assert.equal(calls, 0, JSON.stringify(config));
    assert.equal(document.title, 'Apps');
  }
  const { document } = await launch(t, { page: shell.replace('btn-refresh', 'some-button') });
  assert.equal(document.title, 'Apps');
  assert.equal(document.querySelector('h1').textContent, 'Apps');
});
