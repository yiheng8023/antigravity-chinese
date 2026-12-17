'use strict';

// Runs in the renderer world. The desktop preload can ask about one visible
// label but does not need the account, model, or other quota data.
function installModelQuotaSourceCheck(webview = false) {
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

  function check(event) {
    const field = event.target;
    if (typeof event.detail !== 'string' || !field.matches?.('[data-testid="model-quota-panel"] .grid > span.truncate')) return;
    const row = field.parentElement;
    const key = Object.keys(row).find(name => name.startsWith('__reactFiber$'));
    let fiber = key && row[key];
    let verified = false;
    for (let i = 0; fiber && i < 2; i++, fiber = fiber.alternate) {
      let top = fiber;
      while (top.return) top = top.return;
      if (top.tag !== 3 || top.stateNode?.current !== top) continue;
      if (fiber.stateNode !== row || !matchesField(fiber.return?.memoizedProps, field, event.detail,
          event.type === 'agy-localization-quota-timer')) return;
      verified = true;
    }
    if (verified) event.preventDefault();
  }

  document.addEventListener('agy-localization-quota-period', check, true);
  document.addEventListener('agy-localization-quota-timer', check, true);
}

module.exports = { installModelQuotaSourceCheck };
