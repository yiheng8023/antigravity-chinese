'use strict';

function installModelQuotaSourceCheck(allowedOrigins) {
  var protocol = window.location && window.location.protocol;
  var hostname = window.location && window.location.hostname;
  var origin = window.location && window.location.origin;
  var isLocalHost = hostname === '127.0.0.1' || hostname === 'localhost' || hostname === '[::1]';
  var isAllowedForwarded = Array.isArray(allowedOrigins) && typeof origin === 'string' &&
    (protocol === 'https:' || protocol === 'http:') && allowedOrigins.indexOf(origin) !== -1;
  if (protocol !== 'vscode-webview:' && !((protocol === 'https:' || protocol === 'http:') && isLocalHost) && !isAllowedForwarded) return;

  var activePanel = null;
  var recheckScheduled = false;
  var hookedRoots = typeof WeakSet === 'function' ? new WeakSet() : null;

  function scheduleQuotaRecheck() {
    if (recheckScheduled || !activePanel || !activePanel.isConnected) return;
    recheckScheduled = true;
    var enqueue = typeof queueMicrotask === 'function'
      ? queueMicrotask
      : function (fn) { Promise.resolve().then(fn); };
    enqueue(function () {
      recheckScheduled = false;
      try {
        var panel = activePanel && activePanel.isConnected
          ? activePanel
          : document.querySelector('[data-testid="model-quota-panel"]');
        if (panel) {
          activePanel = panel;
          panel.dispatchEvent(new CustomEvent('agy-localization-recheck-model-quota', { bubbles: true }));
        }
      } catch (e) {}
    });
  }

  function installRootCommitHook(rootFiber) {
    var fiberRoot = rootFiber && rootFiber.tag === 3 ? rootFiber.stateNode : null;
    if (!fiberRoot || typeof fiberRoot !== 'object') return;
    if (hookedRoots ? hookedRoots.has(fiberRoot) : fiberRoot.__agyQuotaRootHooked) return;
    var desc = Object.getOwnPropertyDescriptor(fiberRoot, 'current');
    if (desc && !desc.configurable) return;
    if (hookedRoots) hookedRoots.add(fiberRoot);
    else fiberRoot.__agyQuotaRootHooked = true;
    var currentFiber = fiberRoot.current;
    try {
      Object.defineProperty(fiberRoot, 'current', {
        configurable: true,
        enumerable: !desc || desc.enumerable,
        get: function () { return currentFiber; },
        set: function (nextFiber) {
          currentFiber = nextFiber;
          scheduleQuotaRecheck();
        }
      });
    } catch (e) {}
  }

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

  function hasQuotaResetCountdown(bucket) {
    if (!bucket || typeof bucket !== 'object' || !bucket.description || !bucket.resetTime) return false;
    var rt = bucket.resetTime;
    if (rt instanceof Date) return Number.isFinite(rt.getTime());
    if (typeof rt === 'number') return Number.isFinite(rt);
    if (typeof rt === 'string') return Number.isFinite(Date.parse(rt));
    if (typeof rt === 'object') {
      return rt.seconds !== undefined && rt.seconds !== null &&
        Number.isFinite(Number(rt.seconds));
    }
    return false;
  }

  function getCommittedRoot(fiber) {
    var top = fiber;
    while (top.return) top = top.return;
    return top;
  }

  function hasValidCommittedRoot(fiber) {
    var top = getCommittedRoot(fiber);
    if (top.tag === 3 && top.stateNode) installRootCommitHook(top);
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

  function isQuotaFiberVerified(fiber, payload) {
    var quotaFiber = findQuotaRowFiber(fiber);
    if (!quotaFiber) return false;
    var props = quotaFiber.memoizedProps;
    var bucket = props.bucket;
    if (!bucket || typeof bucket !== 'object') return false;
    var kind = payload.kind;
    var expected = getExpectedQuotaWindowLabel(bucket.window);
    if (kind === 'title') {
      // Single-bucket rows with group.displayName pass title = displayName and detail = Fwa(bucket).
      // Only allow translating the row title when detail is absent (no group.displayName override).
      return !!expected && (props.detail === undefined || props.detail === null) &&
        props.title === expected && payload.label === expected;
    }
    if (kind === 'detail') {
      return !!expected && props.detail === expected && payload.label === expected;
    }
    if (kind === 'reset') {
      // 2.38.0+ 单桶行在分组有 displayName 且桶无周期名时传入 detail === ''，此时仅在无实际 detail 文本且确有 resetTime 时才为纯倒计时
      return (props.detail === undefined || props.detail === null || props.detail === '') && hasQuotaResetCountdown(bucket);
    }
    if (kind === 'reset-suffix') {
      // 仅当 props.detail 严格等于逗号左侧前缀且 bucket 确实拥有重置时间与描述时，才允许拆分翻译末尾倒计时
      return typeof payload.left === 'string' && props.detail === payload.left && hasQuotaResetCountdown(bucket);
    }
    return false;
  }

  function hasVerifiedQuotaWindow(el, payload) {
    var kind = payload.kind;
    var panel = el.closest?.('[data-testid="model-quota-panel"]');
    var row = el.closest?.('div.grid');
    if (!panel || !row || el.closest('[data-testid="model-quota-plan-footer"]')) return false;
    activePanel = panel;
    if (kind === 'title' && (!el.classList?.contains('truncate') || el.classList.contains('col-span-2') ||
        el.parentElement !== row)) {
      return false;
    }
    if ((kind === 'detail' || kind === 'reset' || kind === 'reset-suffix') &&
        (!el.classList?.contains('col-span-2') || el.parentElement !== row)) {
      return false;
    }

    var key = Object.keys(row).find(name => name.startsWith('__reactFiber$'));
    var fiber = key && row[key];
    var verified = false;
    for (var i = 0; fiber && i < 2; i++, fiber = fiber.alternate) {
      if (!hasValidCommittedRoot(fiber)) continue;
      if (fiber.stateNode && fiber.stateNode !== row) return false;
      if (!isQuotaFiberVerified(fiber, payload)) return false;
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
          activePanel = panel;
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
    if (!payload ||
        (payload.kind !== 'title' && payload.kind !== 'detail' &&
          payload.kind !== 'reset' && payload.kind !== 'reset-suffix') ||
        typeof payload.label !== 'string' || !event.target?.matches) return;
    installCommitHook();
    if (hasVerifiedQuotaWindow(event.target, payload)) event.preventDefault();
  }, true);
}

module.exports = { installModelQuotaSourceCheck };
