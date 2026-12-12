// This function is embedded in the desktop main process patch and evaluated only
// in the built-in Swarm sidecar document. It is NOT the global UI dictionary.
function localizeSwarm(data) {
  'use strict';
  const doc = document;
  if (window.__AGY_SWARM_I18N__ ||
      !doc.querySelector('[data-testid="swarm-empty-state"]') ||
      !doc.querySelector('[data-testid="swarm-tabs"]')) return;
  window.__AGY_SWARM_I18N__ = true;
  const exact = data.exact;
  const attrs = ['title', 'aria-label', 'placeholder', 'alt'];
  const selectors = data.selectors.join(',');
  const attributeSelectors = data.attributeSelectors.join(',');
  const allSelectors = selectors + ',' + attributeSelectors;
  const protectedRoots = '#ov-frame, #raw, #swarm-title, .msg-body, .o2-card, .o2-runmain, .o2-donem, .o2-ask, .o2-mnow, .o2-mrole, .o2-mauth';
  const textEdits = new Map();
  const attrEdits = new Map();
  const options = { subtree: true, childList: true, characterData: true, attributes: true,
    attributeFilter: attrs.concat(['id', 'class', 'value', 'data-testid', 'data-size', 'data-c', 'data-n']) };

  function eligible(el, attribute = false, originalText) {
    if (!el || !el.matches(attribute ? allSelectors : selectors) || el.closest(protectedRoots)) return false;
    if (el.closest('.msg') && !el.matches('#feed > article.msg > button.msg-more[data-testid="swarm-message-more"], #feed > article.msg > .msg-head .msg-note' +
        (attribute ? ', #feed > article.msg > .msg-head .msg-author' : ''))) return false;
    // The narrator may supply its own labels. Even a label identical to a default
    // remains authored copy when explicitly supplied through view.json.
    if (el.closest('.o2')) {
      const custom = window.SwarmHive && window.SwarmHive.viewCopy;
      if (custom && custom.ui && Object.values(custom.ui).some(v =>
        v === el.textContent.trim() || v === originalText?.trim())) return false;
    }
    return true;
  }

  function formatReplayDuration(value) {
    return value.replace(/(\d+)([hms])/g, (_, count, unit) =>
      count + ' ' + { h: '小时', m: '分钟', s: '秒' }[unit]);
  }

  function translateCount(key, el) {
    if (el.parentElement?.id === 'replay-label') {
      return key.replace(/^(\d+) posts?$/, '$1 条消息');
    }
    if (el.id === 'replay-label') {
      const span = key.match(/^over (\d+h \d+m|\d+m \d+s|\d+s)$/);
      if (span) return '· 时间跨度 ' + formatReplayDuration(span[1]);
      const frame = key.match(/^of (\d+)(?: · (#\d+) at (.+) \(\+(\d+h \d+m|\d+m \d+s|\d+s)\))?$/);
      if (frame) return '/ ' + frame[1] + (frame[2]
        ? ' · ' + frame[2] + ' · ' + frame[3] + '（+' + formatReplayDuration(frame[4]) + '）' : '');
    }
    if (el.matches('.o2-pchip')) {
      return key.replace(/^(\d+) threads? open$/, '$1 个任务分组未完成').replace(/^(\d+) needs? you$/, '$1 项需要您处理')
        .replace(/^(\d+) waiting on (@\S+)$/, '$1 位成员正在等待 $2').replace(/^(\d+) stuck$/, '$1 项受阻')
        .replace(/^(\d+) in review$/, '$1 项审查中').replace(/^(\d+) active$/, '$1 项进行中');
    }
    if (el.matches('.hv-sum > span')) {
      if (/^threads?$/.test(key)) return '个任务分组';
      return key.replace(/^(\d+) (working|waiting|stuck|done)$/, (_, count, state) =>
        count + ' 个' + { working: '工作中', waiting: '等待中', stuck: '受阻', done: '已完成' }[state]);
    }
    if (el.matches('.hv-cc')) return key.replace(/^(\d+) bees?$/, '$1 位成员').replace(/^(\d+) of (\d+) done$/, '$1 / $2 项已完成');
    if (el.matches('.hv-rs, .o2-tht > em, .o2-tw')) {
      return key.replace(/^Working for (@\S+)$/, '正在为 $1 工作').replace(/^Waiting on (@\S+)$/, '正在等待 $1')
        .replace(/^Waiting on (\d+)$/, '正在等待 $1 位成员').replace(/^(\d+) stopped$/, '$1 项已停止');
    }
    if (el.matches('.o2-progt')) return key.replace(/^tasks done · (\d+) stopped$/, '项任务已完成 · $1 项已停止');
    if (el.matches('.o2-progt > b')) return key.replace(/^(\d+) of (\d+)$/, '$1 / $2');
    if (el.matches('text.hv-n')) return key.replace(/^(\d+) of (\d+) done$/, '$1 / $2 项已完成');
    if (el.matches('path.hv-cell[data-c="-1"] > title')) {
      return key.replace(/^Coordinator · (\d+) of (\d+) done(?= · |$)/, '协调者 · $1 / $2 项已完成');
    }
    return key;
  }

  function hiveAttribute(el, name, source) {
    if (el.matches('.hv-row[data-n]') && name === 'title') {
      return source === 'Open @' + el.dataset.n ? '打开 @' + el.dataset.n : source;
    }
    if (!el.matches('.hv-bee[data-n]')) return translate(source);
    // Worker names and their free-form title can also contain status words.
    // Match the trailing status only when the renderer supplies the same state.
    if (!source.startsWith('@' + el.dataset.n + ' · ')) return source;
    const split = source.lastIndexOf(' · ');
    const label = source.slice(split + 3);
    const states = { working: 'Working', issue: 'Stuck', done: 'Done', idle: 'Resting', retired: 'Retired', unborn: 'Not started' };
    for (const [state, expected] of Object.entries(states)) {
      if (label === expected && el.classList.contains(state)) {
        return source.slice(0, split + 3) + (state === 'retired' ? '已退出' : exact[label]);
      }
    }
    if (el.classList.contains('working')) return source.replace(/ · Working for (@\S+)$/, ' · 正在为 $1 工作');
    if (el.classList.contains('wait')) return source.replace(/ · Waiting on (@\S+)$/, ' · 正在等待 $1');
    return source;
  }

  function translate(value, el) {
    if (el?.matches('path.hv-cell[data-c]:not([data-c="-1"]) > title')) {
      return value.replace(/ · (?:(\d+\/\d+) done|no tasks)(?= · @[^·]+$|$)/,
        (_, count) => count ? ' · 已完成 ' + count : ' · 暂无任务');
    }
    const key = value.replace(/\s+/g, ' ').trim();
    if (key === 'Retired' && el?.classList.contains('hv-rs')) return '已退出';
    const localized = Object.prototype.hasOwnProperty.call(exact, key) ? exact[key] : el ? translateCount(key, el) : key;
    return localized === key ? value : value.match(/^\s*/)[0] + localized + value.match(/\s*$/)[0];
  }

  function scan() {
    observer.disconnect();
    try {
      for (const [node, edit] of textEdits) {
        if (!node.isConnected) textEdits.delete(node);
        else if (!eligible(node.parentElement, false, edit.source) || node.nodeValue !== edit.localized) {
          if (node.nodeValue === edit.localized) node.nodeValue = edit.source;
          textEdits.delete(node);
        }
      }
      for (const [el, edits] of attrEdits) {
        if (!el.isConnected) { attrEdits.delete(el); continue; }
        for (const [name, edit] of edits) {
          if (!eligible(el, true) || el.getAttribute(name) !== edit.localized) {
            if (el.getAttribute(name) === edit.localized) el.setAttribute(name, edit.source);
            edits.delete(name);
          }
        }
        if (!edits.size) attrEdits.delete(el);
      }
      for (const el of doc.querySelectorAll(allSelectors)) {
        if (!eligible(el, true)) continue;
        // Direct text only: nested names, code, file identifiers and counters
        // are never inherited into a parent's translatable scope.
        for (const node of el.childNodes) {
          if (node.nodeType !== 3 || textEdits.has(node) || !eligible(el)) continue;
          const source = node.nodeValue;
          const localized = translate(source, el);
          if (localized !== source) {
            textEdits.set(node, { source, localized });
            node.nodeValue = localized;
          }
        }
        for (const name of attrs) {
          const source = el.getAttribute(name);
          if (!source || (attrEdits.get(el) || new Map()).has(name)) continue;
          const localized = hiveAttribute(el, name, source);
          if (localized !== source) {
            if (!attrEdits.has(el)) attrEdits.set(el, new Map());
            attrEdits.get(el).set(name, { source, localized });
            el.setAttribute(name, localized);
          }
        }
      }
    } finally { observer.observe(doc.body, options); }
  }
  const observer = new MutationObserver(scan);
  scan();
}
