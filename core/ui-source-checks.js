'use strict';

// Only a yes/no decision about a visible label crosses the renderer boundary.
function installUiSourceChecks(webview = false) {
  // A VS Code iframe may be reached through asExternalUri on a forwarded
  // origin. Only the extension's generated script opts into that path.
  const { protocol, hostname, port } = window.location;
  if (!webview && (window.top !== window || hostname !== '127.0.0.1' ||
      !(protocol === 'https:' || (protocol === 'http:' && port)))) return;

  function matchesField(props, field, label, timer) {
    const bucket = props?.bucket;
    if (!bucket || typeof props.title !== 'string') return false;
    const detail = field.classList.contains('col-span-2');
    if (timer) {
      // App 2.41.2 only appends a countdown when both fields are present.
      // A missing or empty detail renders just the timer, without a prefix.
      return detail && !!bucket.description && !!bucket.resetTime && (props.detail ?? '') === label;
    }
    // When the group has its own name the period goes in detail, even if
    // both happen to read "Weekly limit". An unknown window uses displayName.
    if (detail ? props.detail !== label : props.detail !== undefined || props.title !== label) return false;
    const period = typeof bucket.window === 'string' && bucket.window.trim().toLowerCase();
    if (period === 'daily') return label === 'Daily limit';
    if (period === 'weekly') return label === 'Weekly limit';
    const timed = /^(\d+)([smhd])$/.exec(period);
    return !!timed && label === Number(timed[1]) + timed[2] + ' limit';
  }

  function hasCurrentSource(el, matches) {
    const key = Object.keys(el).find(name => name.startsWith('__reactFiber$'));
    let fiber = key && el[key];
    let verified = false;
    for (let i = 0; fiber && i < 2; i++, fiber = fiber.alternate) {
      let top = fiber;
      while (top.return) top = top.return;
      if (top.tag !== 3 || top.stateNode?.current !== top) continue;
      if (fiber.stateNode !== el || !matches(fiber)) return false;
      verified = true;
    }
    return verified;
  }

  function checkQuota(event) {
    const field = event.target;
    if (typeof event.detail !== 'string' || !field.matches?.('[data-testid="model-quota-panel"] .grid > span.truncate')) return;
    const timer = event.type === 'agy-localization-quota-timer';
    if (hasCurrentSource(field.parentElement, fiber => matchesField(
      fiber.return?.memoizedProps, field, event.detail, timer
    ))) event.preventDefault();
  }

  document.addEventListener('agy-localization-quota-period', checkQuota, true);
  document.addEventListener('agy-localization-quota-timer', checkQuota, true);
  if (!webview) document.addEventListener('agy-localization-local-machine', event => {
    const row = event.target;
    const id = row.getAttribute?.('data-cascade-id');
    if (!id || !row.matches('[data-testid="conversation-row-sidebar"]')) return;
    // 2.41.2 uses the same subtitle field for the local machine and for
    // arbitrary remote names. Only accept this conversation's cached
    // location selector, without calling providers or reading device names.
    if (hasCurrentSource(row, fiber => {
      let component = fiber.return;
      for (let i = 0; component && i < 18; i++, component = component.return) {
        if (component.memoizedProps?.cascadeId !== id) continue;
        let hook = component.memoizedState;
        for (let j = 0; hook && j < 640; j++, hook = hook.next) {
          const selector = hook.memoizedState?.[0];
          const args = selector?._argsCache;
          if (args?.length !== 4 || args[2] !== id || args[3] !== 'local') continue;
          const result = selector._resultCache;
          if (result?.isSet && result.value?.id === 'local' && result.value.kind === 'machine') return true;
        }
      }
      return false;
    })) event.preventDefault();
  }, true);
  document.addEventListener('agy-localization-suggestion-error', event => {
    const el = event.target;
    if (typeof event.detail !== 'string' || el.getAttribute?.('data-testid') !== 'plugin-suggestion-card-unavailable') return;
    // The lock icon accompanies a server-provided reason. Only the info
    // variant renders the two built-in marketplace errors.
    if (hasCurrentSource(el, fiber => {
      const children = fiber.memoizedProps?.children;
      return children?.[0]?.props?.name === 'info' && children[1] === event.detail;
    })) event.preventDefault();
  }, true);
}

module.exports = { installUiSourceChecks };
