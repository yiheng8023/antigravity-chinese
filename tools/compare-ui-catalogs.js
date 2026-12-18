'use strict';

const { isDeepStrictEqual } = require('node:util');
const plural = /\{\s*\w+\s*,\s*plural\s*,/;

// Compare the markers used by this frontend, including multiplicity. This is
// not an ICU evaluator. A branch such as "=1 {available}" is literal text.
function markers(text) {
  const fields = text.match(/\$\$|\$\w+\$|\$\d+/g) || [];
  if (plural.test(text)) {
    text = text.replace(/(=\d+|\b(?:zero|one|two|few|many|other))\s*\{/g, (_, choice) => {
      fields.push('branch:' + choice);
      return ' ';
    });
    fields.push(...(text.match(/#/g) || []));
  }
  for (const [, name, type] of text.matchAll(/\{\s*(\w+)\s*(?:\}|,\s*(plural|select|selectordinal)\s*,)/g)) {
    fields.push((type || 'var') + ':' + name);
  }
  return fields.sort();
}

// In App 2.42 the native catalog spells out 1 for some exact-count arms.
// Account for that literal in the comparison only. Do not relax the project's
// markers, other plural arms, nested patterns or locale-dependent "one".
function nativeMarkers(english, chinese) {
  const pair = /^\{\s*\w+\s*,\s*plural\s*,\s*=1\s*\{([^{}]*)\}\s*other\s*\{[^{}]*\}\s*\}$/;
  const single = pair.exec(english)?.[1];
  if (single && /^[^#\d]*#[^#\d]*$/.test(single)) {
    const translated = pair.exec(chinese)?.[1];
    if (translated && /^[^#\d]*1[^#\d]*$/.test(translated) && /(?:^|[\s（(])1(?=[\s）)]|$)/.test(translated)) {
      chinese = chinese.replace(/(=1\s*\{[^{}]*?)1/, '$1#');
    }
  }
  return markers(chinese);
}

function checkPlaceholders(en, zh, project) {
  const issues = [];
  if (!en) return issues;
  const original = markers(en.message);
  if (zh) {
    if (!isDeepStrictEqual(en.placeholders || {}, zh.placeholders || {})) issues.push('metadata');
    if (!isDeepStrictEqual(original, nativeMarkers(en.message, zh.message))) issues.push('markers');
  }
  if (project && !isDeepStrictEqual(original, markers(project))) issues.push('project-markers');
  return issues;
}

function parseCatalog(bytes, language) {
  const object = v => v && typeof v === 'object' && !Array.isArray(v);
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    const messages = JSON.parse(text);
    if (!object(messages)) throw new Error('expected a message object');
    // JSON.parse accepts duplicate properties. Check each object separately,
    // ignoring braces, colons and escaped quotes inside string values.
    const stack = [];
    for (const [token] of text.matchAll(/[{}]|"(?:\\.|[^"\\])*"\s*:?/g)) {
      if (token === '{') stack.push(new Set());
      else if (token === '}') stack.pop();
      else if (token.endsWith(':')) {
        const key = JSON.parse(token.slice(0, -1));
        if (stack.at(-1).has(key)) throw new Error('duplicate key ' + key);
        stack.at(-1).add(key);
      }
    }
    for (const [id, entry] of Object.entries(messages)) {
      if (!/^\d+$/.test(id) || typeof entry?.message !== 'string' || !entry.message.trim()) {
        throw new Error('invalid message ID or text at ' + id);
      }
      const fields = entry.placeholders;
      if (fields !== undefined && (!object(fields) || Object.values(fields).some(v => typeof v?.content !== 'string'))) {
        throw new Error('invalid placeholders at ' + id);
      }
    }
    return messages;
  } catch (error) {
    throw new Error(language + ' catalog: ' + error.message);
  }
}

// Static message candidates only. The runtime may protect a particular DOM
// location, translate scoped controls or format a template before lookup.
function compareCatalogs(engine, calls, english, chinese, inventory) {
  if (!calls.size) throw new Error('No direct message IDs in --bundle. Check the frontend or omit --zh-catalog.');
  const keys = [...new Set([...Object.keys(english), ...Object.keys(chinese), ...calls.keys()])].sort();
  const missing = {
    english: keys.filter(id => !Object.hasOwn(english, id)),
    chinese: keys.filter(id => !Object.hasOwn(chinese, id))
  };
  // Never carry a trusted review classification over to incomplete inputs.
  if (missing.english.length || missing.chinese.length) inventory = null;
  const reviewed = new Map();
  if (inventory) {
    for (const text of inventory.ui) {
      for (const id of inventory.messageIds[text]) reviewed.set(id, { kind: 'ui' });
    }
    for (const item of inventory.preserve) {
      for (const id of inventory.messageIds[item.text]) reviewed.set(id, item);
    }
  }

  const variants = new Map();
  for (const [id, { message }] of Object.entries(english)) {
    if (!Object.hasOwn(chinese, id)) continue;
    if (!variants.has(message)) variants.set(message, new Set());
    variants.get(message).add(chinese[id].message);
  }

  function translate(text) {
    if (text === null) return null;
    const candidate = engine.translate(text);
    return candidate && candidate !== engine.normalizeWhitespace(text) ? candidate : null;
  }
  const rows = keys.map(id => {
    const en = english[id]?.message ?? null;
    const zh = chinese[id]?.message ?? null;
    const review = reviewed.get(id);
    const project = translate(en);
    const match = !project ? 'none' : Object.hasOwn(engine.exactDict, engine.normalizeWhitespace(en)) ? 'exact' : 'rule';
    const comparison = en === null || zh === null ? 'missing'
      : zh === en ? (project ? 'project-only' : 'unchanged')
      : !project ? 'native-only' : zh === project ? 'agree' : 'different';
    return {
      id, referenced: calls.has(id), callOffsets: calls.get(id) || [],
      review: review?.kind ?? null, preserveReason: review?.reason,
      plural: plural.test(en), placeholderIssues: checkPlaceholders(english[id], chinese[id], project),
      nativeRewrite: en && zh !== en ? translate(zh) : null,
      english: en, chinese: zh, project, match, comparison, ambiguous: variants.get(en)?.size > 1
    };
  });
  function count(items) {
    const same = items.filter(row => row.english !== null && row.chinese === row.english);
    const changed = items.filter(row => row.chinese && row.english && row.chinese !== row.english);
    const han = changed.filter(row => /\p{Script=Han}/u.test(row.chinese)).length;
    return {
      total: items.length, unchanged: same.length, han, changedNonHan: changed.length - han,
      projectOnly: items.filter(row => row.comparison === 'project-only').length,
      different: items.filter(row => row.comparison === 'different').length,
      nativeRewrites: items.filter(row => row.nativeRewrite).length,
      plural: items.filter(row => row.plural).length,
      unchangedPlural: same.filter(row => row.plural).length,
      placeholderMismatches: items.filter(row => row.placeholderIssues.length).length
    };
  }
  const summary = {
    catalog: count(rows.filter(row => row.english !== null)),
    referenced: count(rows.filter(row => row.referenced)),
    ambiguousEnglish: [...variants.values()].filter(values => values.size > 1).length,
    reviewed: null
  };
  if (inventory) {
    const ui = rows.filter(row => row.review === 'ui');
    const same = ui.filter(row => row.english === row.chinese);
    const byText = new Map(same.map(row => [row.english, row.match]));
    summary.reviewed = {
      uiTexts: inventory.ui.length, uiIds: ui.length, unchangedTexts: byText.size, unchangedIds: same.length,
      unchangedExact: [...byText.values()].filter(type => type === 'exact').length,
      unchangedRule: [...byText.values()].filter(type => type === 'rule').length,
      preserveIds: reviewed.size - ui.length
    };
  }
  return { summary, missing, rows };
}

module.exports = { compareCatalogs, parseCatalog };
