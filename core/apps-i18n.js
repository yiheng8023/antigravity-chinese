'use strict';

// Serialized into the dashboard only. Leave deployment names, notices and
// diagnostics alone, even when they coincide with the onboarding copy.
function localizeApps(data) {
  const shell = document.querySelector('body > div.shell');
  const header = shell?.querySelector(':scope > header.topbar');
  if (!header?.querySelector('button#btn-refresh.refresh-btn') ||
      header.querySelector('.brand > h1')?.textContent.trim() !== data.title[0] ||
      document.title !== data.title[0]) return;

  function text(el, lookup) {
    if (!el || el.childNodes.length !== 1 || el.firstChild.nodeType !== 3) return;
    const source = el.firstChild.nodeValue;
    const key = source.trim();
    if (Object.prototype.hasOwnProperty.call(lookup, key)) {
      el.firstChild.nodeValue = source.replace(key, lookup[key]);
    }
  }

  function control(el, [source, target]) {
    for (const attr of ['title', 'aria-label']) {
      if (el?.getAttribute(attr) === source) el.setAttribute(attr, target);
    }
  }

  function render() {
    const bar = shell.querySelector(':scope > header.topbar');
    text(bar?.querySelector('.brand > h1'), { [data.title[0]]: data.title[1] });
    control(bar?.querySelector('button#btn-refresh.refresh-btn'), data.refresh);
    control(shell.querySelector('#toast > button#toast-close'), data.dismiss);
    const card = shell.querySelector(':scope > main#content > section.onboard-card');
    if (card) {
      for (const [selector, lookup] of Object.entries(data.card)) {
        for (const el of card.querySelectorAll(':scope > ' + selector)) text(el, lookup);
      }
    }
  }

  document.title = data.title[1];
  render();
  // The first load contains just the spinning refresh button. The dashboard
  // creates a new onboarding card once the connection check has completed.
  new MutationObserver(render).observe(shell, {
    subtree: true, childList: true, characterData: true,
    attributes: true, attributeFilter: ['title', 'aria-label']
  });
}

module.exports = { localizeApps };
