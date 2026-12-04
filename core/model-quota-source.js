'use strict';

function installModelQuotaSourceCheck() {
  if (window.location.protocol !== 'https:' || window.location.hostname !== '127.0.0.1') return;

  function getExpectedQuotaWindowLabel(windowValue) {
    if (typeof windowValue !== 'string') return null;
    var trimmed = windowValue.trim().toLowerCase();
    if (trimmed === 'daily') return 'Daily limit';
    if (trimmed === 'weekly') return 'Weekly limit';
    var amount = trimmed.slice(0, -1);
    var unit = trimmed.slice(-1);
    if (/^\d+$/.test(amount) && (unit === 's' || unit === 'm' || unit === 'h' || unit === 'd')) {
      return Number(amount) + unit + ' limit';
    }
    return null;
  }

  function hasValidCommittedRoot(fiber) {
    var top = fiber;
    while (top.return) top = top.return;
    return top.tag !== 3 || top.stateNode?.current === top;
  }

  function findQuotaRowFiber(fiber) {
    var cur = fiber;
    for (var depth = 0; cur && depth < 6; cur = cur.return, depth++) {
      var props = cur.memoizedProps;
      if (props && typeof props === 'object' && Object.hasOwn(props, 'bucket') && Object.hasOwn(props, 'title')) {
        return cur;
      }
    }
    return null;
  }

  function isQuotaFiberVerified(fiber, kind, label) {
    var quotaFiber = findQuotaRowFiber(fiber);
    if (!quotaFiber) return false;
    var props = quotaFiber.memoizedProps;
    var bucket = props.bucket;
    if (!bucket || typeof bucket !== 'object') return false;
    var expected = getExpectedQuotaWindowLabel(bucket.window);
    if (!expected || expected !== label) return false;
    if (kind === 'title') {
      // Single-bucket rows with group.displayName pass title = displayName and detail = Fwa(bucket).
      // Only allow translating the row title when detail is absent (no group.displayName override).
      return (props.detail === undefined || props.detail === null) && props.title === expected;
    }
    if (kind === 'detail') {
      return props.detail === expected;
    }
    return false;
  }

  function hasVerifiedQuotaWindow(el, kind, label) {
    var panel = el.closest?.('[data-testid="model-quota-panel"]');
    var row = el.closest?.('div.grid');
    if (!panel || !row || el.closest('[data-testid="model-quota-plan-footer"]')) return false;
    if (kind === 'title' && (!el.classList?.contains('truncate') || el.classList.contains('col-span-2') ||
        el.parentElement !== row)) {
      return false;
    }
    if (kind === 'detail' && (!el.classList?.contains('col-span-2') || el.parentElement !== row)) {
      return false;
    }

    var key = Object.keys(row).find(name => name.startsWith('__reactFiber$'));
    var fiber = key && row[key];
    var verified = false;
    for (var i = 0; fiber && i < 2; i++, fiber = fiber.alternate) {
      if (!hasValidCommittedRoot(fiber)) continue;
      if (fiber.stateNode && fiber.stateNode !== row) return false;
      if (!isQuotaFiberVerified(fiber, kind, label)) return false;
      verified = true;
    }
    return verified;
  }

  function installCommitHook() {
    var hook = window.__REACT_DEVTOOLS_GLOBAL_HOOK__;
    if (!hook || hook.__agyQuotaHooked) return;
    hook.__agyQuotaHooked = true;
    var prev = hook.onCommitFiberRoot;
    hook.onCommitFiberRoot = function () {
      var res = typeof prev === 'function' ? prev.apply(this, arguments) : undefined;
      try {
        var panel = document.querySelector('[data-testid="model-quota-panel"]');
        if (panel) {
          panel.dispatchEvent(new CustomEvent('agy-localization-recheck-model-quota', { bubbles: true }));
        }
      } catch (e) {}
      return res;
    };
  }

  installCommitHook();

  document.addEventListener('agy-localization-check-model-quota-window', event => {
    var payload = null;
    if (typeof event.detail === 'string') {
      try { payload = JSON.parse(event.detail); } catch (e) { return; }
    } else if (event.detail && typeof event.detail === 'object') {
      payload = event.detail;
    }
    if (!payload || (payload.kind !== 'title' && payload.kind !== 'detail') ||
        typeof payload.label !== 'string' || !event.target?.matches) return;
    installCommitHook();
    if (hasVerifiedQuotaWindow(event.target, payload.kind, payload.label)) event.preventDefault();
  }, true);
}

module.exports = { installModelQuotaSourceCheck };
