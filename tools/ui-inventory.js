#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { createI18nEngine } = require('../core/i18n-runtime');

function messageIdsInSource(content) {
  return new Set(Array.from(content.matchAll(/chrome\.i18n\.getMessage\(\s*"(\d+)"/g), m => m[1]));
}

// A reviewed component inventory is a coverage floor, not whole-product coverage.
// A different upstream hash requires a new extraction/review, never a silent rebase.
function checkInventory(dictionary, inventory, source, catalog) {
  const engine = createI18nEngine(dictionary);
  const errors = [];
  const expected = inventory.expected || {};
  const all = inventory.ui.concat(inventory.preserve.map(item => item.text));
  if (new Set(all).size !== all.length) errors.push('Duplicate inventory text');
  for (const text of inventory.ui) {
    const translated = engine.translate(text);
    if (!translated || translated === engine.normalizeWhitespace(text)) errors.push('Missing UI translation: ' + text);
    else if (Object.hasOwn(expected, text) && translated !== expected[text]) {
      errors.push('Unexpected UI translation: ' + text);
    }
  }
  for (const text of Object.keys(expected)) {
    if (!inventory.ui.includes(text)) errors.push('Expected translation without reviewed UI entry: ' + text);
  }
  for (const item of inventory.preserve) {
    if (!item.reason || !['technical', 'example', 'grammar', 'composed'].includes(item.kind)) {
      errors.push('Missing source-preservation decision: ' + item.text);
    }
  }
  const translationErrors = errors.length;
  const ids = inventory.messageIds;
  if (inventory.source.catalogSha256) {
    const seen = new Set();
    for (const text of all) {
      const keys = ids?.[text];
      if (!Array.isArray(keys) || !keys.length) {
        errors.push('Missing message ID: ' + text);
        continue;
      }
      for (const key of keys) {
        if (typeof key !== 'string' || !/^\d+$/.test(key) || seen.has(key)) errors.push('Invalid or duplicate message ID: ' + key);
        seen.add(key);
      }
    }
    if (Object.keys(ids || {}).some(text => !all.includes(text))) errors.push('Unreviewed message ID mapping');
  }
  let sourceVerified = false;
  if (source !== undefined) {
    if (crypto.createHash('sha256').update(source).digest('hex') !== inventory.source.sha256) {
      errors.push('Upstream changed: extract and review the component inventory again');
    } else if (inventory.source.catalogSha256) {
      if (!catalog || crypto.createHash('sha256').update(catalog).digest('hex') !== inventory.source.catalogSha256) {
        errors.push('Missing or changed English catalog: pass the matching --catalog <i18n/en.json>');
      } else {
        const messages = JSON.parse(catalog.toString('utf8'));
        const used = messageIdsInSource(source.toString('utf8'));
        for (const text of all) {
          for (const id of ids?.[text] || []) {
            if (!used.has(id) || messages[id]?.message !== text) errors.push('Message source mismatch: ' + id);
          }
        }
      }
    } else {
      // Presence corroborates this already reviewed, hash-bound extraction. It is
      // intentionally not a JS parser or a claim to discover all frontend text.
      const content = source.toString('utf8').replace(/\\u([\da-f]{4})/gi,
        (match, hex) => parseInt(hex, 16) >= 0xa0 ? String.fromCharCode(parseInt(hex, 16)) : match);
      for (const text of all) {
        const quoted = JSON.stringify(text);
        const singleQuoted = "'" + quoted.slice(1, -1).replace(/\\"/g, '"').replace(/'/g, "\\'") + "'";
        if (!content.includes(quoted) && !content.includes(singleQuoted)) errors.push('Source text not found: ' + text);
      }
    }
    sourceVerified = errors.length === translationErrors;
  }
  return { ok: errors.length === 0, uiCount: inventory.ui.length, preservedCount: inventory.preserve.length,
    sourceVerified, errors };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const index = args.indexOf('--bundle');
  try {
    if (args.length && (index !== 0 || !(args.length === 2 || (args.length === 4 && args[2] === '--catalog')))) {
      throw new Error('Usage: node tools/ui-inventory.js [--bundle <official-main.js> [--catalog <i18n/en.json>]]');
    }
    const source = index === -1 ? undefined : fs.readFileSync(path.resolve(args[1]));
    const catalog = args.length === 4 ? fs.readFileSync(path.resolve(args[3])) : undefined;
    const inventories = [
      require('../test/fixtures/app-2.32.1-ui.json'),
      require('../test/fixtures/app-2.33.0-ui.json'),
      require('../test/fixtures/app-2.34.0-ui.json'),
      require('../test/fixtures/app-2.35.0-ui.json'),
      require('../test/fixtures/app-2.35.2-ui.json'),
      require('../test/fixtures/app-2.36.0-ui.json'),
      require('../test/fixtures/app-2.37.0-ui.json'),
      require('../test/fixtures/app-2.38.0-ui.json'),
      require('../test/fixtures/app-2.39.0-ui.json'),
      require('../test/fixtures/app-2.40.0-ui.json'),
      require('../test/fixtures/app-2.41.1-ui.json'),
    ];
    const hash = source && crypto.createHash('sha256').update(source).digest('hex');
    const selected = hash ? inventories.filter(i => i.source.sha256 === hash) : inventories;
    if (!selected.length) throw new Error('Upstream changed: extract and review a component inventory for SHA-256 ' + hash);
    const dictionary = require('../dict/zh-CN.json');
    const results = selected.map(i => ({ version: i.source.version, ...checkInventory(dictionary, i, source, catalog) }));
    console.log(JSON.stringify(results, null, 2));
    console.log(source === undefined ? 'Saved inventories only; upstream freshness and live UI are not verified.' : 'Explicit upstream bundle and reviewed inventory checked; live UI remains a separate check.');
    process.exitCode = results.every(r => r.ok) ? 0 : 1;
  } catch (error) { console.error(error.message); process.exitCode = 2; }
}

module.exports = { checkInventory, messageIdsInSource };
