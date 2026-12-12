'use strict';

// Exact sources are flat string maps. JSON.parse alone silently drops earlier
// keys. Tokenize whole strings so quotes and colons within a value stay inert.
function parseExactSource(source, file) {
  const map = JSON.parse(source);
  const seen = new Set();
  for (const [, token, colon] of source.matchAll(/("(?:\\.|[^"\\])*")\s*(:?)/g)) {
    if (!colon) continue;
    const key = JSON.parse(token);
    if (seen.has(key)) throw new Error(file + ' 重复词条 ' + key);
    seen.add(key);
  }
  return map;
}

function checkPatternSources(patterns) {
  const seen = new Set();
  for (const { regex } of patterns) {
    if (seen.has(regex)) throw new Error('重复正则 ' + regex);
    seen.add(regex);
  }
}

module.exports = { parseExactSource, checkPatternSources };
