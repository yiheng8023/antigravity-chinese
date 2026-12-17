'use strict';

const fs = require('fs');
const path = require('path');
const { localizeApps } = require('./apps-i18n');

const START = '// --- Antigravity Chinese Swarm Frame Start ---';
const END = '// --- Antigravity Chinese Swarm Frame End ---';

// Serialized into dist/main.js. Keep it independent of this repository at run time.
function installSwarmFrames(rendererScript, appsScript) {
  const { app, webContents, webFrameMain } = require('electron');
  const seen = new WeakSet();
  // The dashboard's shim navigates its own frame to a blob URL. Its parent
  // keeps the original src. Match that specific slot, not all Google frames.
  function ownsDashboard(origin) {
    const matching = Array.from(document.querySelectorAll('iframe[src]')).filter(el => {
      try { return new URL(el.src).origin === origin; } catch (_) { return false; }
    });
    if (matching.length !== 1) return false;
    const [el] = matching;
    const url = new URL(el.src);
    return el.matches('[data-testid="sidecar-iframe"][data-sidecar-loopback="true"]') &&
      el.closest('[data-testid="sidecar-iframe-slot"]')?.getAttribute('data-sidecar-id') === 'google-cloud/dashboard' &&
      !el.closest('[data-markdown-root], .prose, [contenteditable], [data-testid="user-input-step"]') &&
      !url.username && !url.password && url.protocol === 'https:' &&
      url.pathname === '/antigravity-sidecar/shim.html' && url.searchParams.get('origin') === location.origin;
  }
  async function inject(frame, contents) {
    try {
      const url = new URL(frame.url);
      if (url.protocol === 'blob:') {
        if (!/^https:\/\/[a-z0-9]{50}-h\d+\.scf\.usercontent\.goog$/.test(url.origin) ||
            frame.origin !== url.origin || frame.detached || frame.parent !== contents.mainFrame) return;
        const top = contents.mainFrame;
        const hub = new URL(top.url);
        if (hub.hostname !== '127.0.0.1' || hub.username || hub.password ||
            !(hub.protocol === 'https:' || (hub.protocol === 'http:' && hub.port))) return;
        const owns = await top.executeJavaScript('(' + ownsDashboard.toString() + ')(' + JSON.stringify(url.origin) + ')');
        if (owns === true && !frame.detached && frame.parent === top && contents.mainFrame === top &&
            frame.url === url.href && top.url === hub.href) await frame.executeJavaScript(appsScript);
        return;
      }
      if (url.protocol !== 'plugin:' || !/^swarm--swarm_board-\d+$/.test(url.hostname) ||
          url.port || url.username || url.password || url.pathname !== '/') return;
      // Never log a plugin URL: its query can contain an authentication token.
      await frame.executeJavaScript(rendererScript);
    } catch (_) { /* Navigation or destruction can race frame completion. */ }
  }
  function watch(contents) {
    if (seen.has(contents)) return;
    seen.add(contents);
    contents.on('did-frame-finish-load', (_event, _main, processId, routingId) => {
      try {
        const frame = webFrameMain.fromId(processId, routingId);
        if (frame) inject(frame, contents);
      } catch (_) { /* The frame may already have been destroyed. */ }
    });
  }
  app.on('web-contents-created', (_event, contents) => watch(contents));
  for (const contents of webContents.getAllWebContents()) watch(contents);
}

function patchSwarmFrames(source) {
  const runtime = fs.readFileSync(path.join(__dirname, 'swarm-i18n.js'), 'utf8');
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, '../dict/scoped/swarm.json'), 'utf8'));
  const renderer = '(' + runtime.trim().replace(/;$/, '') + ')(' + JSON.stringify(data) + ');';
  const apps = JSON.parse(fs.readFileSync(path.join(__dirname, '../dict/scoped/google-cloud-apps.json'), 'utf8'));
  const dashboard = '(' + localizeApps.toString() + ')(' + JSON.stringify(apps) + ');';
  const block = START + '\n;(' + installSwarmFrames.toString() + ')(' +
    JSON.stringify(renderer) + ',' + JSON.stringify(dashboard) + ');\n' + END;
  const first = source.indexOf('\n\n' + START);
  if (first !== -1) {
    const last = source.indexOf(END, first);
    if (last === -1) throw new Error('Incomplete Swarm frame patch; restore the original before reinstalling');
    source = source.slice(0, first) + source.slice(last + END.length + 1);
  }
  return source + '\n\n' + block + '\n';
}

module.exports = { patchSwarmFrames, START, END };
