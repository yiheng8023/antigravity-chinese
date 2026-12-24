#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { createI18nEngine } = require('../core/i18n-runtime');
const { compareCatalogs, parseCatalog } = require('./compare-ui-catalogs');

const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

// Index literal calls in the decoded JS string. Retain offsets for human
// review without including excerpts of the upstream bundle in the report.
function messageCallsInSource(content) {
  const calls = new Map();
  for (const match of content.matchAll(/\bchrome\.i18n\.getMessage\(\s*(["'])(\d+)\1\s*(?=[,)])/g)) {
    const id = match[2];
    if (!calls.has(id)) calls.set(id, []);
    calls.get(id).push(match.index);
  }
  return calls;
}

function messageIdsInSource(content) {
  return new Set(messageCallsInSource(content).keys());
}

// A reviewed component inventory is a coverage floor, not whole-product coverage.
// A different upstream hash requires a new extraction/review, never a silent rebase.
function checkReviewedInventory(engine, inventory, source, catalog, parsed) {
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
    if ((parsed?.hashes.sha256 ?? sha256(source)) !== inventory.source.sha256) {
      errors.push('Upstream changed: extract and review the component inventory again');
    } else if (inventory.source.catalogSha256) {
      if (!catalog || (parsed?.hashes.catalogSha256 ?? sha256(catalog)) !== inventory.source.catalogSha256) {
        errors.push('Missing or changed English catalog: pass the matching --catalog <i18n/en.json>');
      } else {
        const messages = parsed?.messages ?? JSON.parse(catalog.toString('utf8'));
        const used = parsed?.used ?? messageIdsInSource(source.toString('utf8'));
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

function checkInventory(dictionary, inventory, source, catalog, zhCatalog) {
  const engine = createI18nEngine(dictionary);
  if (zhCatalog === undefined) return checkReviewedInventory(engine, inventory, source, catalog);
  if (!source || !catalog || (inventory && !inventory.source.catalogSha256)) {
    throw new Error('Pass --bundle and --catalog from a release with message IDs before --zh-catalog.');
  }
  const hashes = { sha256: sha256(source), catalogSha256: sha256(catalog), zhCatalogSha256: sha256(zhCatalog) };
  const messages = parseCatalog(catalog, 'English');
  const chinese = parseCatalog(zhCatalog, 'Chinese');
  const used = messageCallsInSource(source.toString('utf8'));
  const result = inventory
    ? checkReviewedInventory(engine, inventory, source, catalog, { hashes, messages, used })
    : { sourceVerified: false, errors: ['Upstream changed: extract and review a component inventory for SHA-256 ' + hashes.sha256] };
  if (inventory && hashes.zhCatalogSha256 !== inventory.source.zhCatalogSha256) {
    result.errors.push('Missing or changed Simplified Chinese catalog hash: review the matching i18n/zh-CN.json');
    result.sourceVerified = false;
  }
  for (const [name, { id, en, zh }] of Object.entries(inventory?.mixedSamples || {})) {
    if (!used.has(id) || messages[id]?.message !== en || chinese[id]?.message !== zh) {
      result.errors.push('Mixed-language sample mismatch: ' + name + ' (' + id + ')');
      result.sourceVerified = false;
    }
  }
  const diff = compareCatalogs(engine, used, messages, chinese, result.sourceVerified ? inventory : null);
  if (diff.missing.english.length || diff.missing.chinese.length) {
    result.errors.push('Missing message IDs: English ' + diff.missing.english.length + ', Chinese ' + diff.missing.chinese.length);
    result.sourceVerified = false;
  }
  if (diff.summary.catalog.placeholderMismatches) {
    result.errors.push('Catalog placeholder mismatches: ' + diff.summary.catalog.placeholderMismatches);
  }
  return { ...result, ok: !result.errors.length, catalogDiff: { hashes, ...diff } };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const flags = ['--bundle', '--catalog', '--zh-catalog', '--report'];
  try {
    if (args.length % 2 || args.some((arg, i) => i % 2 ? !arg || arg.startsWith('--') : arg !== flags[i / 2])) {
      throw new Error('Usage: node tools/ui-inventory.js [--bundle <main.js> [--catalog <en.json> [--zh-catalog <zh-CN.json> [--report <new.json>]]]]');
    }
    const [source, catalog, zhCatalog] = [args[1], args[3], args[5]].map(file => file && fs.readFileSync(path.resolve(file)));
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
      require('../test/fixtures/app-2.42.0-ui.json'),
      require('../test/fixtures/app-2.43.0-ui.json'),
      require('../test/fixtures/app-2.43.1-ui.json'),
    ];
    const hash = source && sha256(source);
    const selected = hash ? inventories.filter(i => i.source.sha256 === hash) : inventories;
    if (!selected.length && !zhCatalog) throw new Error('Upstream changed: extract and review a component inventory for SHA-256 ' + hash);
    const dictionary = require('../dict/zh-CN.json');
    const results = (selected.length ? selected : [null]).map(i => ({
      version: i?.source.version ?? null, ...checkInventory(dictionary, i, source, catalog, zhCatalog)
    }));
    if (args[7]) fs.writeFileSync(path.resolve(args[7]), JSON.stringify(results, null, 2) + '\n', { flag: 'wx' });
    const summaries = results.map(({ catalogDiff, ...rest }) => catalogDiff ?
      { ...rest, catalogDiff: { hashes: catalogDiff.hashes, summary: catalogDiff.summary, missing: catalogDiff.missing } } : rest);
    console.log(JSON.stringify(summaries, null, 2));
    if (!source) console.log('Saved inventories only; upstream freshness and live UI are not verified.');
    else if (results.some(r => !r.sourceVerified)) console.log('Unverified upstream inputs. Review the sources before relying on the comparison.');
    else console.log('Explicit upstream bundle and reviewed inventory checked; live UI remains a separate check.');
    process.exitCode = results.every(r => r.ok) ? 0 : 1;
  } catch (error) { console.error(error.message); process.exitCode = 2; }
}

module.exports = { checkInventory, messageIdsInSource };
