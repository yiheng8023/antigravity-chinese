/**
 * Antigravity Chinese Localization Engine
 * 桌面 preload 与 VS Code Webview 共用的翻译、缓存和 DOM 保护实现。
 *
 * 核心改进：
 * 1. 彻底阻断 requestIdleCallback 自旋死循环，改为 15 秒低频保底扫描
 * 2. 增加 DOM 否定标记，未命中节点二次扫描 O(1) 瞬时退出
 * 3. 增加悬浮 Portal/Tooltip 门禁过滤与 100ms 节流阀，根绝 mouseover 树暴搜
 * 4. 算法与死代码优化：英文字母快速短路、移除 Step 5 patterns 死代码、空格/长度门禁、双向 Map 缓存
 */
(function (root) {
  'use strict';

  if (!root) {
    root = typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this);
  }
  if (!root) return;

  function createI18nEngine(dictData) {
    var data = dictData || {};
    var exactDict = data.exact || {};
    var allPatterns = (data.patterns || []).concat(data.rules || []);
    var patterns = allPatterns.map(function (p) {
      return {
        regex: new RegExp(p.regex),
        replacement: p.replacement
      };
    });

    var translatedValues = {};
    for (var k in exactDict) {
      if (exactDict.hasOwnProperty(k)) {
        translatedValues[exactDict[k]] = true;
      }
    }

    var translationCache = typeof Map !== 'undefined' ? new Map() : null;
    var MAX_CACHE_SIZE = 10000;

    function cacheAndReturn(key, value) {
      if (translationCache) {
        if (translationCache.size >= MAX_CACHE_SIZE) {
          var iter = translationCache.keys();
          for (var ci = 0; ci < 1000; ci++) {
            var oldK = iter.next().value;
            if (oldK !== undefined) {
              translationCache.delete(oldK);
            } else {
              break;
            }
          }
        }
        translationCache.set(key, value);
      }
      return value;
    }

    function normalizeWhitespace(str) {
      return str.replace(/\s+/g, ' ').trim();
    }

    var hasOwn = Object.prototype.hasOwnProperty;

    function translateSingleUnit(rawStr) {
      if (!rawStr || typeof rawStr !== 'string') return null;
      var normalized = normalizeWhitespace(rawStr);
      if (!normalized) return null;

      if (translationCache && translationCache.has(normalized)) {
        return translationCache.get(normalized);
      }

      if (hasOwn.call(exactDict, normalized)) {
        return cacheAndReturn(normalized, exactDict[normalized]);
      }

      if (!/[a-zA-Z]/.test(normalized)) {
        return cacheAndReturn(normalized, null);
      }

      if (hasOwn.call(translatedValues, normalized)) {
        return cacheAndReturn(normalized, null);
      }

      if (/[\u4e00-\u9fa5]/.test(normalized) && !/[a-zA-Z]{2,}/.test(normalized)) {
        return cacheAndReturn(normalized, null);
      }

      // Shortcut accessibility labels combine a configurable chord with a known UI action.
      // Translate only dictionary-backed actions and templates; preserve the key symbols.
      var shortcutLabel = normalized.match(/^(?:(Shortcut|Remove shortcut) (.+?) for|Add shortcut for) (.+)$/);
      if (shortcutLabel && hasOwn.call(exactDict, shortcutLabel[3])) {
        var shortcutTemplateKey = shortcutLabel[1]
          ? shortcutLabel[1] + ' {shortcut} for {action}'
          : 'Add shortcut for {action}';
        if (hasOwn.call(exactDict, shortcutTemplateKey)) {
          var shortcutText = exactDict[shortcutTemplateKey].replace(/\{(action|shortcut)\}/g, function (_, field) {
            return field === 'action' ? exactDict[shortcutLabel[3]] : shortcutLabel[2];
          });
          return cacheAndReturn(normalized, shortcutText);
        }
      }

      for (var i = 0; i < patterns.length; i++) {
        var p = patterns[i];
        if (p.regex.test(normalized)) {
          var result = normalized.replace(p.regex, p.replacement);
          for (var pi = 0; pi < patterns.length; pi++) {
            if (patterns[pi].regex.test(result)) {
              result = result.replace(patterns[pi].regex, patterns[pi].replacement);
            }
          }
          p.regex.lastIndex = 0;
          return cacheAndReturn(normalized, result);
        }
      }

      var punctuationMatch = normalized.match(/^([\w\s\-\/]+)([:：…\.？\?!！]+)$/);
      if (punctuationMatch) {
        var base = punctuationMatch[1].trim();
        var punc = punctuationMatch[2];
        if (hasOwn.call(exactDict, base)) {
          return cacheAndReturn(normalized, exactDict[base] + (punc === ':' ? '：' : punc));
        }
      }

      var hotkeyMatch = normalized.match(/^([\w\s\-\/]+?)\s*(\((?:Ctrl|Cmd|Alt|Shift)\+[^\s\)]+\)|\b(?:Ctrl|Cmd|Alt|Shift)\+[\w;:,\\/+\-]+)$/i);
      if (hotkeyMatch) {
        var cmdBase = hotkeyMatch[1].trim();
        var hotkey = hotkeyMatch[2].trim();
        if (hasOwn.call(exactDict, cmdBase)) {
          return cacheAndReturn(normalized, exactDict[cmdBase] + (hotkey.charAt(0) === '(' ? ' ' + hotkey : ' ' + hotkey));
        }
      }

      if (normalized.indexOf('. ') !== -1 || normalized.indexOf('! ') !== -1 || normalized.indexOf('? ') !== -1 || normalized.indexOf('。') !== -1) {
        var sentences = normalized.split(/([.!?]\s+|[。！？]\s*)/);
        var anyTranslated = false;
        var allTranslated = true;
        var translatedParts = [];
        for (var sIdx = 0; sIdx < sentences.length; sIdx++) {
          var part = sentences[sIdx];
          var trimmedPart = part.trim();
          if (!trimmedPart || /^[.!?。！？\s]+$/.test(part)) {
            translatedParts.push(part.replace(/\.\s*/g, '。 '));
            continue;
          }
          var transPart = (hasOwn.call(exactDict, trimmedPart) ? exactDict[trimmedPart] : null) ||
                          (hasOwn.call(exactDict, trimmedPart + '.') ? exactDict[trimmedPart + '.'] : null);
          if (!transPart) {
            for (var pIdx = 0; pIdx < patterns.length; pIdx++) {
              if (patterns[pIdx].regex.test(trimmedPart)) {
                transPart = trimmedPart.replace(patterns[pIdx].regex, patterns[pIdx].replacement);
                for (var pi2 = 0; pi2 < patterns.length; pi2++) {
                  if (patterns[pi2].regex.test(transPart)) {
                    transPart = transPart.replace(patterns[pi2].regex, patterns[pi2].replacement);
                  }
                }
                break;
              }
            }
          }
          if (!transPart) {
            var pMatch = trimmedPart.match(/^([\w\s\-\/]+)([:：…\.？\?!！]+)$/);
            if (pMatch && hasOwn.call(exactDict, pMatch[1].trim())) {
              transPart = exactDict[pMatch[1].trim()] + (pMatch[2] === ':' ? '：' : pMatch[2]);
            }
          }
          if (transPart) {
            anyTranslated = true;
            translatedParts.push(transPart);
          } else {
            allTranslated = false;
            translatedParts.push(part);
          }
        }
        if (anyTranslated && allTranslated) {
          return cacheAndReturn(normalized, translatedParts.join('').replace(/([。！？])[。！？.]*\s*/g, '$1 ').trim());
        }
      }

      return cacheAndReturn(normalized, null);
    }

    return {
      translate: translateSingleUnit,
      exactDict: exactDict,
      patterns: patterns,
      cache: translationCache,
      normalizeWhitespace: normalizeWhitespace
    };
  }

  // 若处于 Node.js 环境，优先准备导出
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      createI18nEngine: createI18nEngine
    };
  }

  if (root && root.__AGY_I18N_INITIALIZED__) return;
  if (root) root.__AGY_I18N_INITIALIZED__ = true;

  var doc = root ? (root.document || (typeof document !== 'undefined' ? document : null)) : null;

  var I18N_DATA = (root && root.__AGY_I18N_DATA__) || { exact: {}, patterns: [] };
  var officialPluginDescriptions = I18N_DATA.officialPluginDescriptions;
  var appsTitle = I18N_DATA.appsTitle && root.top === root && doc?.location?.hostname === '127.0.0.1' &&
    (doc.location.protocol === 'https:' || (doc.location.protocol === 'http:' && doc.location.port)) && I18N_DATA.appsTitle;
  var defaultEngine = createI18nEngine(I18N_DATA);
  var exactDict = defaultEngine.exactDict;
  var patterns = defaultEngine.patterns;
  var translationCache = defaultEngine.cache;
  var normalizeWhitespace = defaultEngine.normalizeWhitespace;
  var translateSingleUnit = defaultEngine.translate;

  var IGNORED_TAGS = {
    'SCRIPT': 1, 'STYLE': 1, 'CODE': 1, 'PRE': 1, 'NOSCRIPT': 1,
    'SVG': 1, 'PATH': 1, 'CANVAS': 1,
    'IFRAME': 1, 'VIDEO': 1, 'AUDIO': 1
  };

  var IGNORED_CLASSES = [
    'monaco-editor',
    'view-lines',
    'view-line',
    'monaco-mouse-cursor-text',
    'xterm',
    'terminal',
    'token',
    'hljs',
    'code-block',
    'editor-instance'
  ];

  var TRANSLATABLE_ATTRS = ['title', 'placeholder', 'aria-label', 'data-tooltip', 'alt', 'aria-description'];

  // These labels contain user-authored text or identifiers, even when their text
  // happens to be an exact dictionary entry such as "Settings".
  var CONTENT_TEST_IDS = {
    'user-input-step': 1,
    'user-message-content': 1,
    'planner-response-text': 1,
    'side-question-tab-header-name': 1,
    'breadcrumb-segment': 1,
    'live-user-turn': 1,
    'live-agent-turn': 1,
    'transcript-line-text': 1,
    'voice-transcript-summary-lead': 1,
    'voice-transcript-summary-point': 1,
    'voice-picker-name': 1,
    'image-strip-tile': 1,
    'media-link-preview-tile': 1,
    'compact-media-caption': 1,
    'image-strip-viewer-caption': 1,
    'image-strip-viewer-thumbnail': 1,
    'model-selector-orchestrator-model': 1,
    'webview-device-chooser-option': 1,
    'webview-download-filename': 1,
    'permission-title': 1,
    'permission-app-header': 1,
    'credential-host-chips': 1,
    'url-security-host': 1,
    'url-security-origin': 1,
    'plugin-detail-footer-author': 1,
    'plugin-detail-footer-version': 1,
    'plugin-permission-name': 1,
    'plugin-permission-default-row': 1,
    'plugin-hook-list': 1,
    'plugin-sidebar-sortable-item': 1,
    'plugin-sidebar-drag-overlay': 1,
    'plugin-suggested-prompt-row': 1
  };
  var CONTENT_CLASSES = {
    'prose': 1,
    'markdown': 1,
    'markdown-body': 1,
    'markdown-content': 1
  };
  var INLINE_REQUEST_UI_TEST_IDS = {
    'inline-card-add-note': 1,
    'inline-card-expiry': 1,
    'inline-card-in-chat': 1,
    'inline-card-next': 1,
    'inline-card-retry': 1,
    'inline-card-skip': 1,
    'inline-card-submit': 1,
    'inline-permission-add-note': 1,
    'inline-permission-allow': 1,
    'inline-permission-badge': 1,
    'inline-permission-deny': 1,
    'inline-permission-deny-note': 1,
    'inline-permission-in-chat': 1,
    'inline-permission-unsandboxed-warning': 1,
    'permission-upload-scroll-hint': 1,
    'permission-target-editor': 1
  };
  var MCP_APP_STATUS_LABELS = {
    'mcp-app-pane-loading': ['Loading', '正在加载'],
    'mcp-app-pane-error': ['Could not load', '无法加载'],
    'mcp-app-view-error': ['Could not load the app view:', '无法加载应用视图：']
  };

  function isModelSelectorBoundary(elem) {
    if (!elem || elem.nodeType !== 1) return false;
    var testId = elem.getAttribute ? elem.getAttribute('data-testid') : null;
    if (testId) {
      if (testId === 'model-selector-trigger' ||
          testId === 'model-selector-item' ||
          testId === 'model-selector-custom-item' ||
          testId === 'model-selector-orchestrator' ||
          testId === 'model-selector-effort-group-row' ||
          testId === 'model-selector-effort-option' ||
          testId === 'model-selector-effort-group' ||
          testId === 'orchestrator-picker-row' ||
          testId === 'model-selector-list') {
        return true;
      }
    }
    return elem.hasAttribute('data-effort') ||
      (elem.parentElement?.getAttribute('data-testid') === 'model-selector-plan-locked-item' &&
        !elem.classList.contains('sr-only')) ||
      // Older grouped rows lack a row test ID and put the model name first.
      (elem.classList.contains('agy-overlay-item') &&
        elem.firstElementChild?.firstElementChild?.getAttribute('data-testid') === 'model-selector-effort-group');
  }

  function isCustomizationContent(el) {
    if ((el.tagName === 'IMG' || (el.tagName === 'SPAN' && el.classList.contains('text-compact') &&
        el.classList.contains('text-foreground') && el.classList.contains('truncate'))) && el.closest(pluginUpdateRow)) return true;
    // App 2.31.2 uses the same workspace view for project and unassigned settings.
    // These leaves carry author metadata; their neighboring actions and headings
    // are ordinary UI. Test classes before looking up their scoped container.
    if ((el.tagName === 'SPAN' || el.tagName === 'DIV') &&
        el.matches('span.font-medium.truncate[data-tooltip-id], div.text-sm.text-muted-foreground.line-clamp-2.mt-1, span.text-purple-400, span.text-green-400') &&
        el.closest('[data-testid="workspace-customizations-view"]')) return true;
    if (el.matches('div.font-medium.text-foreground.truncate, div.text-sm.text-muted-foreground.truncate, img') &&
        el.closest('[data-testid="customization-card"][data-card-name]')) return true;
    if ((el.tagName === 'H3' || el.tagName === 'P') && el.matches('h3.font-semibold.truncate, p.text-muted-foreground.line-clamp-3[title]') &&
        el.closest('[data-testid="featured-carousel"] [role="tabpanel"]')) return true;
    if (el.tagName === 'IMG' && el.closest('[data-testid="featured-carousel-member-tile"]')) return true;
    if (el.matches('h1.text-xl.font-medium.truncate, p.text-muted-foreground.leading-relaxed:not([data-testid="third-party-tools-disclaimer"]), span.font-medium.flex-shrink-0, span.text-muted-foreground.truncate[title]')) {
      var detail = el.closest('[data-testid="plugin-detail"], [role="dialog"]');
      if (detail && (detail.getAttribute('data-testid') === 'plugin-detail' ||
          detail.querySelector('h1.text-xl.font-medium.truncate, [data-testid="doc-row-modal"]'))) return true;
    }
    if (el.matches('h1, h2, p.text-muted-foreground.leading-relaxed, div.font-mono.break-all > span')) {
      var dialog = el.closest('[role="dialog"]');
      if (dialog && dialog.querySelector('[data-testid="doc-row-modal"]')) return true;
    }
    return false;
  }

  function isMcpServerContent(el) {
    // App 2.32.1 renders identifiers and raw startup diagnostics beside controls.
    // Keep those source values intact without suppressing Restart/status labels.
    var content = el.matches('span.font-medium.shrink-0[title], div.text-sm.text-red-500.break-words, button[aria-pressed]') ||
      (el.tagName === 'SPAN' && el.classList.contains('rounded-full') &&
        el.classList.contains('shrink-0') && el.classList.contains('text-[11px]'));
    return content && !!el.closest('[data-testid="mcp-server-row"]');
  }

  function isPullRequestLink(el) {
    return el && el.tagName === 'A' &&
      /^https?:\/\/(?:github\.com|depot\.code\.corp\.goog)\/[\w.-]+\/[\w.-]+\/pull\/[1-9]\d*(?:[/?#]|$)/i.test(el.getAttribute('href') || '');
  }

  function hasPullRequestCardHeader(el) {
    var header = el && el.firstElementChild;
    return !!(header && header.classList.contains('text-compact') &&
      header.classList.contains('gap-1.5') && isPullRequestLink(header.querySelector('a[href]')));
  }

  function isRemoteMetadata(el, testId) {
    if (testId === 'ssh-config-file-name') return el.hasAttribute('tabindex');
    var classes = el.classList;
    if (classes.contains('truncate') && classes.contains('text-compact') &&
        el.closest('[data-testid^="rc-device-row-"]')) return true;
    if (el.tagName === 'SPAN' && classes.contains('truncate') && el.closest('[data-ssh-host]')) return true;
    if (classes.contains('whitespace-pre-line') && el.closest('[data-testid="ssh-connect-error"]')) return true;

    // The PR card shares this slot with repository-supplied titles and diagnostics.
    if (el.tagName === 'DIV' && classes.contains('text-compact') &&
        (classes.contains('-mt-1') || classes.contains('font-medium')) && hasPullRequestCardHeader(el.parentElement)) return true;
    if (classes.contains('line-clamp-4') && classes.contains('whitespace-pre-wrap') && hasPullRequestCardHeader(el.parentElement)) return true;
    if (el.tagName === 'SPAN' && classes.contains('break-words') && classes.contains('min-w-0') &&
        el.parentElement?.classList.contains('grid-cols-[auto_1fr]') && hasPullRequestCardHeader(el.parentElement.parentElement)) return true;
    return isPullRequestLink(el) && (el.closest('.text-compact.gap-1\\.5') || el.hasAttribute('data-item-id'));
  }

  function isProjectDeletionDetails(el) {
    return !!el?.classList.contains('flex-1') &&
      !!el.parentElement?.querySelector(':scope > .shrink-0 > [data-testid="delete-project-button"]');
  }

  function isProjectDeletionDescription(el) {
    var wrapper = el?.parentElement;
    return el?.tagName === 'SPAN' && wrapper?.classList.contains('whitespace-pre-wrap') &&
      isProjectDeletionDetails(wrapper.parentElement);
  }

  function isSearchResultContent(el) {
    // FastPick uses the same renderer for file URIs, absolute paths,
    // conversation IDs and commands. Protect only the data fields.
    if (el.tagName !== 'SPAN' && el.tagName !== 'BDI') return false;
    if (!el.matches('span.font-normal.truncate > span.min-w-0.truncate, span.min-w-0.truncate > bdi, span.font-normal.text-muted-foreground.shrink.min-w-0.truncate')) return false;
    var row = el.closest('[data-testid^="fastpick-item-"][data-item-id]');
    if (!row?.closest('[data-testid="fast-pick-viewport"]')) return false;
    var id = row.getAttribute('data-item-id');
    var file = /^(?:file:|vscode-remote:|[a-z]:[/\\]|\/|\\\\)/i.test(id);
    if (file) return true;
    var conversation = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}(?:::.*)?$/i.test(id);
    return conversation && !el.classList.contains('shrink');
  }

  function isNewTabResultContent(testId) {
    var prefix = 'new-tab-result-';
    return testId?.startsWith(prefix) &&
      !testId.startsWith(prefix + 'action__') && !testId.startsWith(prefix + 'web__');
  }

  var newTabItemRows = '[data-testid="side-panel-new-tab-view"] :is([data-testid="artifact-row"], ' +
    '[data-testid="subagent-node"], [data-testid="background-task-row"])';

  function isEnvironmentSettingsContent(el, testId) {
    if (testId?.startsWith('credential-scope-option-')) return testId !== 'credential-scope-option-__global__';
    if (el.matches('span.font-medium.text-foreground, span.text-sm.whitespace-pre-wrap, [data-testid="credential-plugin-pill"]') &&
        el.closest('[data-testid^="credential-row-"], [data-testid^="unavailable-credential-row-"]')) return true;
    if (el.tagName === 'STRONG' && el.closest('[data-testid="delete-credential-modal"]')) return true;
    if (el.matches('h2 > div.flex.items-center.gap-2.h-7 > span.truncate.inline-block.text-xl.font-medium')) {
      return !!el.nextElementSibling?.matches('button[aria-label]') && !!el.closest('.settings-modal-container');
    }
    return false;
  }

  function isMentionResultContent(el, testId) {
    if (!testId || !/^(?:menu-option-(?:label|description)|hover-card-(?:title|subtitle|description|link))$/.test(testId)) return false;
    var menu = el.closest('[data-mention-menu]');
    if (!menu) return false;
    if (testId.indexOf('hover-card-') === 0) return true;
    if (menu.getAttribute('role') !== 'listbox') return false;
    var row = el.parentElement;
    var category = row?.getAttribute('data-testid') === 'menu-category-row';
    var icon = row?.firstElementChild?.querySelector('.google-symbols')?.textContent.trim();
    if (testId === 'menu-option-label') {
      // The MCP heading has a fixed description. Its server subcategories don't.
      return !category || (icon === 'gavel' && !row.querySelector(':scope > [data-testid="menu-option-description"]'));
    }
    return el.getAttribute('dir') === 'rtl' || (!category && icon === 'terminal');
  }

  function isProtectedBoundary(el, embeddedUi, cardField) {
    if (IGNORED_TAGS[el.tagName]) return true;
    if (embeddedUi !== 'resolver-host' && (el.isContentEditable || el.getAttribute('contenteditable') === '' ||
        el.getAttribute('contenteditable') === 'true' || el.getAttribute('contenteditable') === 'plaintext-only')) return true;
    if (isModelSelectorBoundary(el)) return true;
    if (el.tagName === 'SPAN' && el.classList.contains('truncate') &&
        (el.parentElement?.matches('[data-testid="model-selector-mode-pill"], [data-testid="customizations-environment-switcher"]') ||
        el.closest('[data-testid^="customizations-environment-option-"]'))) return true;
    if (el.tagName === 'DIV' && el.classList.contains('line-clamp-2') && el.closest('[data-testid="mcp-store-row"]')) return true;
    if ((el.tagName === 'LI' || el.getAttribute('role') === 'alert') && el.closest('[data-testid="settings-import-section"]')) return true;
    if (el.tagName === 'SPAN' && el.id && el.classList.contains('min-w-0') && el.closest('[data-testid="settings-import-section"]') &&
        el.closest('.justify-between')?.querySelector('[data-testid^="settings-import-source-toggle-"]')) return true;
    // A web page title or plugin entry can be identical to an action in its menu.
    if (el.tagName === 'BUTTON' && el.getAttribute('data-tab-id')?.startsWith('browser__')) return true;
    if (el.hasAttribute('data-sidecar-id') && el.hasAttribute('data-entry-key')) return true;
    if (el.tagName === 'STRONG' && isPermissionChoiceText(el.parentElement)) return true;
    if (el.matches('[data-testid="permission-trigger-command"] > span.font-mono') ||
        (el.matches('p.px-1[class~="pb-0.5"].text-secondary-foreground.leading-relaxed') && isPermissionQuestion(el))) return true;

    var testId = el.getAttribute('data-testid');
    // The same label can be a group name, a bucket's displayName or a
    // built-in window. Never send these fields through the global dictionary.
    if (el.className && (el.classList.contains('!text-foreground') ||
        (embeddedUi !== 'quota' && el.classList.contains('truncate') && el.parentElement?.classList.contains('grid')) ||
        (el.classList.contains('whitespace-pre-wrap') && el.classList.contains('text-muted-foreground')) ||
        (el.tagName === 'SPAN' && el.classList.contains('font-medium') && el.classList.contains('text-foreground'))) &&
        el.closest('[data-testid="model-quota-panel"]')) return true;
    if (testId === 'model-selector-row-label' || testId === 'model-selector-row-label-text') return true;
    if (testId?.startsWith('permission-upload-file-') ||
        (testId === 'computer-app-policy-path' && el.hasAttribute('dir')) ||
        (el.tagName === 'DD' && el.closest('[data-testid="computer-confirmation-card"]'))) return true;
    if (el.tagName === 'DD' && el.parentElement?.getAttribute('data-testid') === 'permission-upload-details') {
      // With multiple files only the scroll hint is UI. Single filenames,
      // destinations and paths may be exact matches for dictionary keys.
      if (!el.querySelector('[data-testid="permission-upload-scroll-hint"]')) return true;
    }
    if (el.tagName === 'SPAN' && el.classList.contains('truncate') &&
        el.closest('[data-testid="computer-live-window-tab"], [data-testid="computer-app-policy"], [data-testid="computer-subagent-app-group-toggle"]')) return true;
    if (testId?.startsWith('conversation-project-') || testId === 'gemini-api-key-error' ||
        (testId === 'api-keys-status-badge' && el.getAttribute('role') === 'status') ||
        (el.matches('button[title^="Open "]') && el.closest('[title="Open side-by-side view"], [title="打开并排视图"]'))) return true;
    if (isMentionResultContent(el, testId) || isSearchResultContent(el) || isNewTabResultContent(testId) ||
        isEnvironmentSettingsContent(el, testId)) return true;
    if (el.matches('span[data-titled="true"]') &&
        el.parentElement?.getAttribute('data-testid') === 'conversation-navigator-group-card-header') return true;
    if (el.matches('span.min-w-0.truncate.text-secondary-foreground') &&
        el.closest('[data-testid="conversation-navigator-group-card"]')) return true;
    if (el.classList.contains('agy-hover-label') && el.matches(newTabItemRows + ' > span.agy-hover-label')) return true;
    if (el.matches('span.truncate') &&
        el.closest('[data-site][data-testid="browser-site-data-site"], [data-site][data-testid="browser-site-data-chrome-site"]')) return true;
    if (el.classList.contains('truncate') &&
        el.matches('span.text-foreground, p.text-muted-foreground') &&
        el.closest('[data-testid="cloud-trigger-row"]')) return true;
    if (el.matches('div.justify-between.min-w-0 > div.min-w-0 > span.truncate')) {
      var disconnect = el.parentElement.nextElementSibling?.querySelector(':scope.flex-shrink-0 > button:last-child');
      if (disconnect && readOriginalAriaLabel(disconnect) === 'Disconnect ' + readOriginalText(el.firstChild)) return true;
    }
    if (testId === 'workspace-trust-folder' || testId === 'csv-scroll-viewport') return true;
    var allowMarkdown = embeddedUi === 'resolver' || embeddedUi === 'suggestion' || embeddedUi === 'automation' ||
      embeddedUi === 'media' || embeddedUi === 'external-media';
    if (testId === 'chat-automation-card' && embeddedUi !== 'automation') return true;
    if (embeddedUi !== 'suggestion' && (testId === 'plugin-suggestion-card' ||
        testId === 'plugin-card-fallback' || testId === 'plugin-suggestion-card-unavailable')) return true;
    if (el.hasAttribute('data-ag-localization-skip') || (!allowMarkdown && el.hasAttribute('data-markdown-root'))) return true;
    if (CONTENT_TEST_IDS[testId] === 1 && !(allowMarkdown && testId === 'planner-response-text') &&
        !(embeddedUi === 'media' && (testId === 'image-strip-tile' || testId === 'media-link-preview-tile')) &&
        !isCustomizationBreadcrumb(el)) return true;
    if (el.hasAttribute('data-quotable-inline') && (testId === 'entity-pill' ||
        (embeddedUi !== 'resolver' && (el.hasAttribute('data-uri') || el.classList.contains('context-scope-mention'))))) return true;
    if (el.classList.contains('opacity-90') && isFloatingComposerPreview(el)) return true;
    if (el.matches('[data-testid="step-plan-item"] > span.min-w-0.truncate[title]')) return true;
    if (testId === 'project-header' && el.hasAttribute('data-project-label')) return true;
    // The first emphasized value in the deletion notice is a project or automation name.
    if (el.tagName === 'STRONG' && !el.previousElementSibling && isProjectDeletionDescription(el.parentElement)) return true;
    if (el.tagName === 'DD' && el.parentElement &&
        el.parentElement.getAttribute('data-testid') === 'permission-download-details') return true;
    if (el.tagName === 'DD' && el.parentElement?.getAttribute('data-testid') === 'url-security-certificate') {
      var field = el.previousElementSibling?.firstChild;
      return readOriginalText(field) !== 'Valid until';
    }
    if (el.matches('span.text-secondary-foreground.break-all') && el.closest('[data-testid="url-security-popover"]')) return true;
    if (testId && testId.indexOf('gcp-project-combobox-option-') === 0 &&
        el.hasAttribute('data-project-id')) return true;
    if (el.tagName === 'NAV' && el.getAttribute('aria-label') === 'File path breadcrumbs') return true;

    var className = typeof el.className === 'string' ? el.className : '';
    if (className) {
      for (var i = 0; i < IGNORED_CLASSES.length; i++) {
        if (className.indexOf(IGNORED_CLASSES[i]) !== -1) return true;
      }
      var classes = className.split(/\s+/);
      for (var ci = 0; ci < classes.length; ci++) {
        if (!allowMarkdown && CONTENT_CLASSES[classes[ci]] === 1) return true;
      }
    }
    return isRemoteMetadata(el, testId) || (el !== cardField && isCustomizationContent(el)) || isMcpServerContent(el);
  }

  function isCustomizationBreadcrumb(el) {
    // The first segment on the dedicated customization route is navigation UI.
    // Plugin/project names, later segments and the same name on other routes stay protected.
    if (el.getAttribute('data-testid') !== 'breadcrumb-segment' ||
        !/^\/customizations(?:\/|$)/.test(doc.location.pathname) ||
        !/^(Customizations|自定义扩展)$/.test(el.textContent.trim())) return false;
    var group = el.parentElement && el.parentElement.parentElement;
    return !!group && group.querySelector('[data-testid="breadcrumb-segment"]') === el;
  }

  function getMixedContentKind(el) {
    var testId = el.getAttribute('data-testid');
    if (testId === 'agent-message' || testId === 'agent-response') return 'message';
    if (testId === 'conversation-row-sidebar') return 'conversation';
    if (testId === 'side-question-question' || testId === 'side-question-answer') return 'side-question';
    if ((testId === 'inline-card' && el.hasAttribute('data-inline-card-key')) ||
        (testId === 'inline-permission-card' && el.hasAttribute('data-permission-action'))) return 'inline-request';
    if (Array.isArray(MCP_APP_STATUS_LABELS[testId]) || testId === 'computer-subagent-label' ||
        (testId === 'mcp-elicitation-arguments-toggle' && el.tagName === 'BUTTON') ||
        testId === 'computer-subagent-watch-live' || testId === 'computer-subagent-steps-earlier' ||
        (testId === 'computer-confirmation-card' && el.hasAttribute('data-permission-surface'))) return 'message-ui';
    var role = el.getAttribute('role');
    if (role === 'tree' || role === 'treeitem') return 'tree';
    return null;
  }

  function getMcpAppStatusLabel(el) {
    var label = MCP_APP_STATUS_LABELS[el?.getAttribute('data-testid')];
    if (Array.isArray(label)) return label;
    if (el?.classList?.contains('shimmer-text-content') && el.closest('[data-testid="mcp-app-pane-loading"]')) {
      return MCP_APP_STATUS_LABELS['mcp-app-pane-loading'];
    }
    return null;
  }

  function isInlineRequestUi(el, card) {
    var marker = el.closest('[data-testid]');
    if (marker && marker !== card && card.contains(marker) &&
        INLINE_REQUEST_UI_TEST_IDS[marker.getAttribute('data-testid')] === 1) return true;
    if (card.getAttribute('data-testid') === 'inline-permission-card') {
      return el.matches('[role="radiogroup"], [data-testid="permission-download-details"] > dt, [data-testid="permission-upload-details"] > dt') ||
        isPermissionChoiceText(el) || isPermissionWriteIn(el);
    }

    // The pending title, details, options and answered summary are supplied by
    // the agent or the user. Only the renderer's fixed controls and status text translate.
    var state = card.getAttribute('data-inline-card-state');
    if (state === 'superseded') return el.parentElement === card && el.tagName === 'SPAN';
    if (state === 'expired') return marker === card;
    if (state === 'answered') return el.parentElement === card && el.classList.contains('text-muted-foreground');
    if (el.tagName === 'BUTTON' && el.hasAttribute('aria-label') &&
        el.parentElement?.classList.contains('shrink-0') && el.parentElement.classList.contains('gap-0.5')) return true;
    return el.matches('div.text-xs.text-muted-foreground[class~="px-0.5"]') ||
      (el.tagName === 'SPAN' && el.classList.contains('rounded-full') &&
        el.classList.contains('text-primary') && !!el.closest('[role="radio"], [role="checkbox"]'));
  }

  function isMessageUiControl(el) {
    var role = el.getAttribute('role');
    return el.tagName === 'BUTTON' || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' ||
      role === 'button' || role === 'status' || el.getAttribute('data-testid') === 'plan-command-fyi-alert' ||
      isSideQuestionUi(el) || isTimestampUi(el) || isChangedFilesCardUi(el) || isWorkSummaryUi(el);
  }

  function isChangedFilesCardUi(el) {
    return (el.getAttribute('data-testid') === 'changed-files-card-review' ||
      (el.tagName === 'SPAN' && el.classList.contains('truncate') &&
        el.parentElement?.parentElement?.getAttribute('data-testid') === 'changed-files-card-header')) &&
      !!el.closest('[data-testid="changed-files-card"]');
  }

  function isSideQuestionUi(el) {
    return el.getAttribute('data-testid') === 'side-question-insert-to-main' ||
      el.matches('[data-testid="side-question-question"] > span.shrink-0, [data-testid="side-question-answer"] > span.opacity-70.animate-pulse');
  }

  function getSideQuestionOrigin(el) {
    var button = el?.tagName === 'BUTTON' ? el : el?.parentElement;
    return button?.matches('button.agy-user-bubble-header[data-testid="side-question-origin"]') &&
      button.closest('[data-testid="side-question-tab-conversation"]') ? button : null;
  }

  var SIDE_QUESTION_ORIGIN_LABELS = {
    'Started during': '发起于',
    'Started from': '来源于',
    'the main conversation': '主会话',
    'the subagent conversation': '子智能体会话',
    'Show': '查看'
  };

  function isTimestampUi(el) {
    if (!el || el.nodeType !== 1 || el.tagName !== 'SPAN' || !el.hasAttribute('data-screenshot-volatile')) return false;
    return (el.hasAttribute('data-tooltip-id') && el.classList.contains('whitespace-nowrap')) ||
      (el.classList.contains('tabular-nums') && (
        !!el.closest('[data-testid="conversation-row-sidebar"]') ||
        (el.classList.contains('text-right') && !!el.closest('[data-testid="fast-pick-viewport"] [data-item-id]')
          ?.querySelector('[data-testid="palette-conversation-icon"]'))));
  }

  function isUserMessageClock(el) {
    return isTimestampUi(el) && el.getAttribute('data-tooltip-id')?.startsWith('timestamp-') &&
      el.parentElement?.matches('[data-testid="user-message-actions"][data-no-scroll-jump]') &&
      el.closest('[data-testid="user-input-step"], [data-testid="user-message-content"], [data-markdown-root], .prose')
        ?.getAttribute('data-testid') === 'user-input-step';
  }

  function translateRelativeClock(text) {
    var clock = text.match(/^(?:(about|over|almost|less than) )?(\d+)(mo|m|h|d|w|y)( ago)?$/);
    if (clock) return ({about: '约 ', over: '超过 ', almost: '将近 ', 'less than': '不到 '}[clock[1]] || '') +
      clock[2] + ({mo: '个月', m: '分钟', h: '小时', d: '天', w: '周', y: '年'}[clock[3]]) + (clock[4] ? '前' : '');
    return text === 'now' || text === 'just now' ? '刚刚' : null;
  }

  function isWorkSummaryUi(el) {
    var testId = el.getAttribute('data-testid');
    return testId === 'worked-for-collapsible' || testId === 'tool-group-collapsible' ||
      testId === 'progress-updates-collapsible' || testId === 'step-plan-chip' ||
      (el.tagName === 'DIV' && el.classList.contains('h-8') && el.classList.contains('select-none') &&
        el.classList.contains('mt-0.5') && !!el.querySelector(':scope > span[data-screenshot-volatile]'));
  }

  function isPermissionQuestion(el) {
    return !!el.closest('[data-testid="inline-permission-card"][data-permission-action], .no-focus-agent-input')
      ?.querySelector('[data-testid="permission-title"]');
  }

  function isPermissionChoiceText(el) {
    return el?.getAttribute('data-testid') === 'ask-question-option-text' && isPermissionQuestion(el);
  }

  function isPermissionWriteIn(el) {
    return (el.getAttribute('data-testid') === 'ask-question-writein' ||
      (el.tagName === 'SPAN' && el.nextElementSibling?.getAttribute('data-testid') === 'ask-question-writein')) &&
      isPermissionQuestion(el);
  }

  function translatePermissionChoice(text, el) {
    if (!isPermissionChoiceText(el)) return null;
    if (el.querySelector(':scope > strong')) {
      if (text === "Yes, and always allow '") return '是，始终允许「';
      if (text === "' in this conversation") return '」（仅此会话）';
      if (text === "'") return '」（全局）';
    }
    var choice = /^Yes, and always allow '([\s\S]+)'( in this conversation)?$/.exec(text);
    return choice ? '是，始终允许「' + choice[1] + '」' + (choice[2] ? '（仅此会话）' : '（全局）') : null;
  }

  function translateStepPlan(text) {
    var plan = /^(?:(\d+\/\d+) steps?)?(?: ?·? ?(\d+) failed)?(?: ?·? ?(\d+) skipped)?(?:\. (Show|Hide) plan)?$/.exec(text);
    if (!plan || !plan[1] && !plan[2] && !plan[3]) return null;
    var counts = [plan[1] && plan[1] + ' 步', plan[2] && plan[2] + ' 步失败', plan[3] && plan[3] + ' 步已跳过'];
    return counts.filter(Boolean).join(' · ') + (plan[4] ? '。' + (plan[4] === 'Show' ? '展开计划' : '收起计划') : '');
  }

  var TOOL_SUMMARY_ACTIONS = { explored: '已浏览', ran: '已运行', edited: '已编辑' };
  var TOOL_SUMMARY_OBJECTS = { file: '文件', files: '文件', artifact: '产物', artifacts: '产物', command: '命令', commands: '命令' };

  function isToolSummary(text, el) {
    return /^(Explored|Ran|Edited)(?: |$)/.test(text) && !!el?.closest('button[data-testid="tool-group-collapsible"]');
  }

  function translateToolSummary(text) {
    var parts = text.split(', ');
    var translated = [];
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i].match(/^(explored|edited)(?: (files?|artifacts?))?$|^(ran) (commands?)$/i);
      if (!part) return null;
      translated.push(TOOL_SUMMARY_ACTIONS[(part[1] || part[3]).toLowerCase()] +
        (TOOL_SUMMARY_OBJECTS[(part[2] || part[4] || '').toLowerCase()] || ''));
    }
    return translated.join('、');
  }

  var SITE_DATA_MESSAGES = [
    ['Clearing cookies and site data for ', ' may sign you out of this site.', '清除 ', ' 的 Cookie 和网站数据后，你可能需要重新登录该网站。'],
    ['Site data cleared for ', '.', '已清除 ', ' 的网站数据。'],
    ['Could not clear site data for ', '.', '无法清除 ', ' 的网站数据。'],
    ["Couldn't delete cookies for ", '. Try again.', '无法删除 ', ' 的 Cookie，请重试。'],
    ['No sites match “', '”.', '没有网站与“', '”匹配。']
  ];

  function isSiteDataMessage(el) {
    if (el?.matches('[data-testid="browser-site-data-delete-error"], [data-testid="browser-site-data-no-match"]')) return true;
    return el?.matches('span.leading-relaxed, span.text-error, [data-testid="url-security-site-data-cleared"]') &&
      !!el.closest('[data-testid="url-security-popover"]');
  }

  function translateSiteDataMessage(text, el) {
    if (!/^(?:(?:Clearing cookies and site data|Site data cleared|Could not clear site data|Couldn't delete cookies) for |No sites match “)/.test(text) ||
        !isSiteDataMessage(el)) return null;
    for (var i = 0; i < SITE_DATA_MESSAGES.length; i++) {
      var [prefix, suffix, localizedPrefix, localizedSuffix] = SITE_DATA_MESSAGES[i];
      if (text.startsWith(prefix) && text.endsWith(suffix)) {
        var host = text.slice(prefix.length, -suffix.length);
        if (prefix === 'No sites match “' || /^\S+$/.test(host)) return localizedPrefix + host + localizedSuffix;
      }
    }
    return null;
  }

  function translateBrowserAndContextAccessibility(text, el) {
    var testId = el.getAttribute('data-testid');
    if (text === 'Typeahead menu' && el.matches('div[role="listbox"]') &&
        (el.id === 'typeahead-menu' || (el.style.position === 'absolute' && el.style.display === 'block'))) {
      return '自动补全菜单';
    }
    if (text.endsWith(' blocked by organization policy') && el.matches('[role="group"][data-tooltip-id]') &&
        el.closest('[data-testid="mcp-store-row"]')) {
      return '组织策略已阻止使用 ' + text.slice(0, -' blocked by organization policy'.length);
    }
    if (testId === 'customizations-environment-switcher' && text.startsWith('Plugins environment: ')) {
      var labelSpan = el.querySelector('span.truncate');
      var rawLocation = readOriginalText(labelSpan?.firstChild) ?? labelSpan?.textContent;
      if (rawLocation && text === 'Plugins environment: ' + rawLocation) {
        var isOnlineLocal = rawLocation === 'This computer' && !el.querySelector(':scope > span:not(.truncate)');
        return '插件环境：' + (isOnlineLocal ? (exactDict['This computer'] || '此电脑') : rawLocation);
      }
      if (rawLocation && text === 'Plugins environment: ' + rawLocation + ' (Offline)') {
        return '插件环境：' + rawLocation + '（离线）';
      }
    }
    if (testId === 'model-selector-mode-back' && text.startsWith('Back to modes, choose model for ')) {
      return '返回模式列表，为以下模式选择模型：' + text.slice('Back to modes, choose model for '.length);
    }
    if (testId === 'model-selector-mode-pill' && text.startsWith('Choose model for ')) {
      return '为以下模式选择模型：' + text.slice('Choose model for '.length);
    }
    if (text.startsWith('Models for ') && el.closest('[data-testid="model-selector-panel"]')) {
      return '可用模型：' + text.slice('Models for '.length);
    }
    if (testId === 'context-usage-indicator') {
      var usage = text.match(/^Context window (about )?(\d+)% full(, compacted since the last response)?$/);
      if (usage) return '上下文窗口已使用' + (usage[1] ? '约 ' : ' ') + usage[2] + '%' +
        (usage[3] ? '，上次回复后已压缩' : '');
    }
    if (/^\d+% of the context window used$/.test(text) &&
        el.closest('[data-testid="context-usage-panel"]')) return '上下文窗口已使用 ' + text.split('%')[0] + '%';
    if (/^(?:Delete|Import|Update) cookies for /.test(text)) {
      var site = el.closest('[data-site][data-testid="browser-site-data-site"], [data-site][data-testid="browser-site-data-chrome-site"]')?.getAttribute('data-site');
      if (site && testId === 'browser-site-data-delete' && text === 'Delete cookies for ' + site) return '删除 ' + site + ' 的 Cookie';
      if (site && text === 'Import cookies for ' + site) return '导入 ' + site + ' 的 Cookie';
      if (site && text === 'Update cookies for ' + site) return '更新 ' + site + ' 的 Cookie';
    }
    return null;
  }

  var DOWNLOAD_ACTION_LABELS = {
    'webview-download-open': ['Open ', '', '打开 '],
    'webview-download-show-in-folder': ['Show ', ' in folder', '在文件夹中显示 '],
    'webview-download-cancel': ['Cancel ', '', '取消下载 '],
    'webview-download-remove': ['Remove ', ' from list', '从列表中移除 ']
  };

  function translateDownloadAccessibility(value, el) {
    var testId = el.getAttribute('data-testid');
    var action = Object.hasOwn(DOWNLOAD_ACTION_LABELS, testId) && DOWNLOAD_ACTION_LABELS[testId];
    var progress = !action && el.getAttribute('role') === 'progressbar';
    if (!action && !progress) return null;
    var filename = el.closest('[data-testid="webview-download-item"]')
      ?.querySelector('[data-testid="webview-download-filename"]')?.textContent;
    if (!filename) return null;
    if (progress) return value === filename + ' download progress' ? filename + ' 的下载进度' : null;
    return value === action[0] + filename + action[1] ? action[2] + filename : null;
  }

  function translateMarketplaceCategory(text, el) {
    if (text === 'Science' && el && (el.closest('[data-testid="marketplace-category-option-science"], [data-testid="marketplace-category-chip"]') ||
        (el.matches('section[aria-label], section[aria-label] > div > h2') && el.closest('[data-testid="customizations-marketplace"]')))) {
      return '科研';
    }
    if (el?.tagName === 'BUTTON' && (text === 'See more in Science' || text === 'See less in Science') &&
        el.closest('[data-testid="customizations-marketplace"] section[aria-label]')) {
      return text === 'See more in Science' ? '在科研中查看更多' : '在科研中收起';
    }
    return null;
  }

  var permissionPresets = {
    Auto: { label: '自动审查', description: 'Automatically decide if commands run.' },
    Turbo: { label: '完全权限', description: 'Run all commands without restrictions.' }
  };
  var adminDisabledSuffix = ' (disabled by admin)';
  var permissionOptionSelector = '[data-select-popup] [role="option"].agy-overlay-item';
  var cloudPermissionsDescription = 'Controls permissions for cloud conversations.';

  function isCloudPermissionLabel(el) {
    if (!el?.id?.startsWith('dropdown-label-')) return false;
    var description = doc.getElementById(el.id.replace('dropdown-label-', 'dropdown-description-'));
    return readOriginalText(description?.firstChild) === cloudPermissionsDescription &&
      el.closest('.settings-modal-container');
  }

  function isPermissionSettingsSelect(control, valueId) {
    var ids = (control.getAttribute('aria-labelledby') || '').split(' ');
    if (!ids[0].startsWith('dropdown-label-') ||
        (valueId ? ids.length !== 2 || ids[1] !== valueId : ids.length !== 1)) return false;
    var descriptionId = ids[0].replace('dropdown-label-', 'dropdown-description-');
    if (control.getAttribute('aria-describedby') !== descriptionId) return false;
    var label = doc.getElementById(ids[0])?.textContent;
    var description = doc.getElementById(descriptionId)?.textContent;
    if (!label || !description) return false;
    var expected;
    if (label === 'Permission preset' || label === exactDict['Permission preset'] ||
        label === 'This computer' || label === exactDict['This computer']) expected = 'Controls the actions the agent can take.';
    else if (label === 'Remote' || label === exactDict.Remote) expected = 'Controls permissions for remote conversations.';
    else if ((label === 'Cloud' || label === '云端') && isCloudPermissionLabel(doc.getElementById(ids[0]))) {
      expected = cloudPermissionsDescription;
    }
    return !!expected && (description.startsWith(expected) || (!!exactDict[expected] && description.startsWith(exactDict[expected])));
  }

  function isPermissionPresetLabel(el, preset) {
    if (!el?.matches) return false;
    if (el.matches('button[data-testid="permissions-selector-trigger"] > span')) return true;
    if (el.matches('span.truncate') && (el.closest('[data-testid="permissions-preset-option-' + preset.toLowerCase() + '"]') &&
        !el.closest('[data-testid="permissions-default-tag"]') ||
        el.matches('[data-testid="permissions-use-global-settings"] span.text-muted-foreground'))) return true;
    if (el.matches('button.agy-select-trigger > span.truncate[id^="dropdown-value-"]')) {
      return isPermissionSettingsSelect(el.parentElement, el.id);
    }
    if (el.matches('select[aria-labelledby] > option[value]') && el.value === preset) {
      return isPermissionSettingsSelect(el.parentElement);
    }
    // Settings popups live in a portal. The adjacent preset description identifies
    // the option even after the runtime has translated that sibling.
    if (el.classList.contains('truncate') && el.parentElement?.parentElement?.matches(permissionOptionSelector)) {
      var subtitle = el.nextElementSibling;
      var expected = permissionPresets[preset].description;
      return subtitle?.matches('span.text-muted-foreground') &&
        (subtitle.textContent === expected || subtitle.textContent === exactDict[expected]);
    }
    return false;
  }

  function translatePresetAccessibility(value, el) {
    if (!el.matches('button[data-testid="permissions-selector-trigger"]')) return null;
    var current = value.match(/^Agent permissions preset selector, current: (.+)$/);
    if (current && Object.hasOwn(permissionPresets, current[1])) {
      return '智能体权限预设选择器，当前：' + permissionPresets[current[1]].label;
    }
    var locked = value.match(/^Agent permissions preset: ([^,]+), ([\s\S]+)$/);
    if (locked) {
      var name = locked[1];
      var label = Object.hasOwn(permissionPresets, name) ? permissionPresets[name].label :
        (name === 'Default' || name === 'Request Review') ? exactDict[name] : null;
      if (label) return '智能体权限预设：' + label + '，' +
        (Object.hasOwn(exactDict, locked[2]) ? exactDict[locked[2]] : locked[2]);
    }
    return null;
  }

  function translateQueuedStatus(value, testId) {
    var prefix = 'Waiting on ';
    return testId === 'queued-messages-status' && value.startsWith(prefix) && value.length > prefix.length
      ? '正在等待 ' + value.slice(prefix.length) : null;
  }

  function translateFeaturedAttribute(value, attr, el) {
    var name = el.getAttribute('data-member-name');
    if (name && el.getAttribute('data-testid') === 'featured-carousel-member-tile') {
      if (attr === 'title') return value;
      if (attr === 'aria-label') {
        var status = value.startsWith(name + ', ') && translateSingleUnit(value.slice(name.length + 2));
        return status ? name + '，' + status : value;
      }
    }
    if (attr !== 'aria-label') return null;
    var action = value.match(/^(Details for|Adding|Add) (.+)$/);
    if (action && el.closest('[data-testid="featured-carousel"]')) {
      var labels = { 'Details for': '查看详情：', Adding: '正在添加 ', Add: '添加 ' };
      return labels[action[1]] + action[2];
    }
    return null;
  }

  function isSideQuestionDraftTitle(el) {
    return el?.getAttribute('data-testid') === 'side-question-tab-header-title' ||
      !!el?.closest('button[data-tab-id="side_question__draft"]');
  }

  function isFloatingComposerPreview(el) {
    return el?.tagName === 'SPAN' && !!el.id &&
      el.parentElement?.getAttribute('data-testid') === 'aux-pane-floating-composer-trigger' &&
      el.parentElement.firstElementChild === el;
  }

  function translateFloatingComposerStatus(text, kind) {
    if (kind === 'task' && /^\d+ tasks? running$/.test(text)) return translateSingleUnit(text);
    switch (text) {
      case 'Subagent needs approval':
      case 'Question waiting':
      case 'Action required':
      case 'Canceling':
      case 'Compacting':
      case 'Working':
      case 'Unread message':
        return translateSingleUnit(text);
      default:
        return text;
    }
  }

  var voicePickerLabels = {
    "Choose Antigravity's Voice": '选择 Antigravity 的语音',
    "Choose Jetski's Voice": '选择 Jetski 的语音',
    'Clear and friendly': '清晰友好',
    'Confident and clear': '自信清晰',
    'Warm and engaging': '温暖有感染力',
    'Warm and approachable': '温暖亲切',
    'Deep and velvety': '低沉柔滑',
    'Light and precise': '轻盈精准',
    'Powered by Gemini Live ·': '由 Gemini Live 提供支持 ·',
    'Powered by Gemini Live · You can change this in': '由 Gemini Live 提供支持 · 稍后可在',
    'You can change this in': '稍后可在',
    'later.': '中更改。',
    'Previous voice': '上一个语音',
    'Next voice': '下一个语音'
  };
  var voiceFeedbackChoices = {
    'Misheard me': '没听清我的话',
    'Made things up': '编造内容',
    'Too wordy': '回答太啰嗦',
    'Too slow': '回复太慢',
    "Didn't do it": '没完成任务',
    'Call dropped': '通话中断',
    'Cut me off': '打断我说话',
    'Got it done': '完成了任务',
    'Clear answers': '回答清晰',
    'Understood me': '理解了我的意思',
    'Accurate': '回答准确',
    'Natural voice': '声音自然',
    'Fast replies': '回复迅速'
  };
  var computerPreviewStatuses = {
    minimized: ['Minimized', '已最小化'],
    redacted: ['Hidden by policy', '已按策略隐藏'],
    starting: ['Starting preview…', '正在启动预览…'],
    ended: ['Stream ended', '预览已结束'],
    waiting: ['Waiting for video…', '正在等待画面…']
  };

  function translateAutomationCredentialExpiry(text) {
    if (!text.startsWith('Credentials expire in ')) return null;
    var expiry = text.match(/^Credentials expire in (\d+[dhms](?: \d+[hms]){0,2})\. Refresh credentials to keep this automation running$/);
    if (!expiry) return null;
    var units = { d: '天', h: '小时', m: '分钟', s: '秒' };
    var duration = expiry[1].replace(/(\d+)([dhms])/g, function (_, value, unit) {
      return value + ' ' + units[unit];
    });
    return '凭据将在 ' + duration + ' 后过期。请刷新凭据以继续运行此自动化任务。';
  }

  function translatePluginConnectionAccessibility(value, el) {
    if (el.tagName !== 'BUTTON') return null;
    var match = value.match(/^(Retry loading sign-in for|Reconnect|Disconnect|Connect) (.+)$/);
    if (!match) return null;
    var message = readOriginalText(el.previousElementSibling?.lastElementChild?.firstChild);
    if (match[1] === 'Retry loading sign-in for' && message === 'Sign-in is currently unavailable.') {
      return '重试为 ' + match[2] + ' 加载登录入口';
    }
    if (match[1] === 'Reconnect' && /^Your connection expired\. Enter your server (?:hostname|URL) to reconnect\.$/.test(message || '')) {
      return '重新连接 ' + match[2];
    }
    if (match[1] === 'Connect' && /^Enter your server (?:hostname|URL) to connect an account\.$/.test(message || '')) {
      return '连接 ' + match[2];
    }
    var actions = el.parentElement;
    if ((match[1] === 'Reconnect' || match[1] === 'Disconnect') &&
        actions?.matches('div.flex-shrink-0') && actions.parentElement?.matches('div.justify-between.min-w-0')) {
      var account = readOriginalText(actions.previousElementSibling?.querySelector('span.truncate')?.firstChild);
      if (account === match[2]) return (match[1] === 'Reconnect' ? '重新连接 ' : '断开连接 ') + account;
    }
    return null;
  }

  function translateWeeklyQuotaExhaustion(text) {
    var exhausted = text.match(/^You have hit your weekly limit, it (?:refreshes|will refresh) in (.+?)\. If on a supported paid plan, you can use AI credits in the interim or upgrade to a higher tier\.$/);
    var deferred = text.match(/^You have hit your weekly limit, the 5-hour limit does not currently apply\. Your weekly limit will fully refresh in (.+?)\.$/);
    var duration = exhausted?.[1] ?? deferred?.[1];
    if (!duration) return null;

    duration = duration.replace(/(\d+)\s*(days?|hours?|minutes?|seconds?|[dhms])(?![a-z])/gi, function (_, amount, unit) {
      return amount + ' ' + { d: '天', h: '小时', m: '分钟', s: '秒' }[unit[0].toLowerCase()];
    }).replace(/,\s*/g, ' ');
    if (!/^(?:\d+\s*(?:天|小时|分钟|秒)\s*)+$/.test(duration)) return null;

    if (exhausted) return '您已用完每周额度，将在 ' + duration +
      '后刷新。若您使用支持此功能的付费套餐，可在此期间使用 AI 积分，或升级到更高档位的套餐。';
    return '您已用完每周额度，5 小时额度暂不适用。每周额度将在 ' + duration + '后完全刷新。';
  }

  function translateNavigatorTurnCount(text) {
    return text.replace(/(^|· |, )(\d+) turns?$/, '$1$2 轮');
  }

  // The announcement queue removes final punctuation and alternates a trailing
  // nonbreaking space. Match complete notifications only, never message excerpts.
  function translatePendingAnnouncement(text) {
    var pending = text.match(/^Message pending(?:\. (\d[\d,]*) messages pending)?(?:\. (Sends after the current step|Waiting for agent to stop|Agent is idle(?:\. Use Send all or cancel)?))?\.?$/);
    if (pending) {
      var status = {
        'Sends after the current step': '当前步骤结束后发送。',
        'Waiting for agent to stop': '正在等待智能体停止。',
        'Agent is idle': '智能体当前空闲。',
        'Agent is idle. Use Send all or cancel': '智能体当前空闲。请选择全部发送或取消。'
      };
      return '有 ' + (pending[1] || '1') + ' 条消息待发送。' + (status[pending[2]] || '');
    }
    var unsent = text.match(/^(\d[\d,]*) pending messages? not sent(\. Use Send all or cancel)?\.?$/);
    return unsent ? '有 ' + unsent[1] + ' 条待发送的消息未发出。' + (unsent[2] ? '请选择全部发送或取消。' : '') : null;
  }

  // Full rendered messages only. Numeric limits are supplied by the host and
  // quoted folder names can themselves contain quotes or dictionary entries.
  function translateUploadLimit(text) {
    var m = text.match(/^You can attach up to ([\d,]+) files? per message\.$/);
    if (m) return '每条消息最多可附加 ' + m[1] + ' 个文件。';
    m = text.match(/^This file exceeds the ([\d.,]+\s*MB) upload limit\.$/);
    if (m) return '此文件超过了 ' + m[1] + ' 的上传限制。';
    m = text.match(/^Combined attachments can't exceed ([\d.,]+\s*MB) per message\.$/);
    if (m) return '每条消息的附件总大小不能超过 ' + m[1] + '。';
    m = text.match(/^The folder "(.+)" exceeds the ([\d.,]+)(\s*MB| file) upload limit\.$/s);
    if (m) return '文件夹“' + m[1] + '”' + (m[3] === ' file'
      ? '中的文件数超过了 ' + m[2] + ' 个的上限。' : '的大小超过了 ' + m[2] + m[3] + ' 的上传限制。');
    m = text.match(/^The folder "(.+)" is nested deeper than ([\d,]+) levels?\.$/s);
    if (m) return '文件夹“' + m[1] + '”的嵌套深度超过了 ' + m[2] + ' 层。';
    m = text.match(/^Direct upload limits: up to ([\d,]+) files? and ([\d.,]+\s*MB) per message, or ([\d,]+) files per folder\.$/);
    if (m) return '直接上传限制：每条消息最多 ' + m[1] + ' 个文件，总大小不超过 ' + m[2] + '。每个文件夹最多 ' + m[3] + ' 个文件。';
    return null;
  }

  function translateImportSummary(text) {
    if (text === 'Import') return '导入';
    if (text === 'Apps') return '应用';
    var m = text.match(/^([\d,]+) rule items? from selected apps$/);
    if (m) return '所选应用中有 ' + m[1] + ' 条规则';
    m = text.match(/^([\d,]+) (?:skill, MCP server, or tool|skills, MCP servers, and tools) from selected apps$/);
    if (m) return '所选应用中共有 ' + m[1] + ' 项技能、MCP 服务器和工具';
    m = text.match(/^([\d,]+) recent local sessions? from the last 30 days$/);
    if (m) return '最近 30 天内的 ' + m[1] + ' 个本地会话';
    m = text.match(/^([\d,]+) items? selected$/);
    if (m) return '已选择 ' + m[1] + ' 项';
    m = text.match(/^(.+) · ([\d,]+) items? ready to import$/s);
    if (m) return m[1] + ' · 有 ' + m[2] + ' 项可导入';
    m = text.match(/^Imported ([\d,]+) items? into Antigravity\.$/);
    if (m) return '已将 ' + m[1] + ' 项导入 Antigravity。';
    m = text.match(/^([\d,]+) chats? (?:was|were) already imported and (?:was|were) skipped\.$/);
    return m ? '已跳过 ' + m[1] + ' 个已导入的会话。' : null;
  }

  function translatePickerQuota(text) {
    if (text === 'Out of quota') return '额度已用完';
    var m = text.match(/^(Out of quota · resets in |Resets in )(<1m|\d+d(?: \d+h)?|\d+h(?: \d+m)?|\d+m)$/);
    if (!m) return null;
    var time = m[2] === '<1m' ? '不到 1 分钟' : m[2].replace(/d/g, ' 天').replace(/h/g, ' 小时').replace(/m/g, ' 分钟');
    return (m[1].startsWith('Out') ? '额度已用完 · ' : '') + time + '后重置';
  }

  var pluginUpdateRow = '[data-testid="plugin-updates-row"][data-plugin-name], [data-testid="plugin-auto-updates-row"][data-plugin-name]';

  // A plugin, bundle or server name can itself be a valid UI string. Match
  // the surrounding label only, and never retranslate the substituted value.
  function translateUpdateDetail(text) {
    if (text === 'Updated') return '已更新';
    if (text === 'Removed') return '已移除';
    var change = text.match(/^\+([\d,]+) added(?: · ([\d,]+) removed)?$/);
    if (change) return '新增 ' + change[1] + ' 个' + (change[2] ? ' · 移除 ' + change[2] + ' 个' : '');
    var result = text.replace(/^([\d,]+) removed$/, '移除 $1 个')
      .replace(/^New version (.+)$/, '新版本 $1')
      .replace(/^Updated in (.+)$/, '已在组合包 $1 中更新')
      .replace(/^In (.+)$/, '属于组合包 $1')
      .replace(/^Adds (.+) · Removes (.+)$/, '新增 $1 · 移除 $2')
      .replace(/^Adds (.+)$/, '新增 $1')
      .replace(/^Removes (.+)$/, '移除 $1')
      .replace(/^Added with update in (.+)$/, '随组合包 $1 更新而添加')
      .replace(/^Removed with update in (.+)$/, '随组合包 $1 更新而移除')
      .replace(/^Updated with (.+)$/, '随组合包 $1 更新');
    return result === text ? null : result;
  }

  function translateUpdateAnnouncement(text) {
    if (/^Updated \d[\d,]* (?:plugins?\b|of \d)/.test(text)) return translateSingleUnit(text);
    if (/^Setup required to finish updating [\d,]+ plugins?$/.test(text)) return translateSingleUnit(text);
    var result = text.replace(/^Updated (.+); paused to review changes$/, '已更新 $1，已暂停，等待审查更改')
      .replace(/^Updated (.+) to (.+)$/, '已将 $1 更新至 $2')
      .replace(/^Updated (.+)$/, '已更新 $1')
      .replace(/^Setup required to finish updating (.+)$/, '需要完成设置才能更新 $1')
      .replace(/^Deleted (.+)$/, '已删除 $1');
    return result === text ? null : result;
  }

  function costSummary(text) {
    var parts = text.split(' · ');
    if (parts.length > 2 || !parts.every(function (part) {
      return /^(?:Turn|Tot): \d+(?:\.\d+)?[KM]?\/\d+(?:\.\d+)?[KM]?(?: \$\d+\.\d+)?$/.test(part);
    })) return null;
    return parts.map(function (part) {
      return part.replace(/^Turn: /, '本轮：').replace(/^Tot: /, '总计：');
    }).join(' · ');
  }

  var costLabels = { 'Input': '输入', 'Output': '输出', 'Cache': '缓存', 'Thinking': '思考',
    'Response (incl. tool calls)': '回复（含工具调用）', 'Generations': '生成次数' };

  function translateCostText(text, el) {
    if (/^(?:Turn|Tot): /.test(text) && el.matches('span.whitespace-nowrap.tabular-nums, span.tabular-nums')) return costSummary(text);
    if (text === '· estimated' && el.classList.contains('opacity-70') && el.closest('[class~="group/cost-tooltip"]')) return '· 估算';
    if (text.endsWith(':') && Object.hasOwn(costLabels, text.slice(0, -1))) {
      if (el.matches('div.grid.gap-x-3 > span') && el.closest('div.font-mono[class~="text-[11px]"]')) return costLabels[text.slice(0, -1)] + '：';
      if (el.lastElementChild?.matches('span.tabular-nums') && el.closest('[class~="group/cost-tooltip"]')) return costLabels[text.slice(0, -1)] + '：';
    }
    if (text === '/ 1M tokens' && el.lastElementChild?.matches('span.tabular-nums') &&
        el.closest('[class~="group/cost-tooltip"]')) return '/ 百万 Token';
    var section = text.match(/^(Turn|Subagent|Grand Total|Cumulative Total)( \(\$\d+\.\d+\))?$/);
    if (section && el.matches('span.font-semibold.flex.items-center') && el.closest('div.font-mono[class~="text-[11px]"]')) {
      return (section[1] === 'Turn' ? '本轮' : exactDict[section[1]]) + (section[2] || '');
    }
    return null;
  }

  var confirmationFields = { To: '收件人', Control: '控件', In: '位于', Site: '网站', Message: '消息', Text: '文本' };
  var confirmationActions = { Delete: '删除', Send: '发送', Purchase: '购买', Share: '分享',
    'Foreground action': '前台操作', 'Confirm action': '确认操作' };
  function translateComputerControl(text, el, id) {
    if (/^(?:Never|Always) allow /.test(text) && el.closest('[data-testid="computer-app-policy-always"], [data-testid="computer-app-policy-never"]')) {
      return text.replace(/^Never allow /, '始终禁止 ').replace(/^Always allow /, '始终允许 ');
    }
    if (id === 'computer-subagent-label' && /^Using computer(?:$| · | \()/.test(text)) {
      // The step intent and app display name come from the session.
      return text.replace(/^Using computer/, '正在使用计算机')
        .replace(/^正在使用计算机 · ([\d,]+) apps?(?= · | \(|$)/, '正在使用计算机 · $1 个应用')
        .replace(/ · Thinking(?=(?: \([\d,]+s\))?…$)/, ' · 思考中')
        .replace(/ \(([\d,]+)s\)(…?)$/, '（$1 秒）$2');
    }
    if (id === 'computer-app-policy-signer') return text.startsWith('Signed by ') ? '签名者：' + text.slice(10) : null;
    if (id === 'computer-confirmation-agent' && text.startsWith('Agent note: ')) return '智能体备注：' + text.slice(12);
    if (el.tagName === 'DT' && el.parentElement?.getAttribute('data-testid') === 'permission-upload-details') {
      return text === 'To' ? '目标' : text === 'Files' ? '文件' : null;
    }
    if (el.tagName !== 'DT' && text !== 'Confirmation' && !el.classList.contains('leading-snug')) return null;
    if (!el.closest('[data-testid="computer-confirmation-card"]')) return null;
    if (el.tagName === 'DT' && Object.hasOwn(confirmationFields, text)) return confirmationFields[text];
    if (text === 'Confirmation') return '确认';
    if (text.startsWith('Sign in to ')) return '登录 ' + text.slice(11);
    var action = text.match(/^(Delete|Send|Purchase|Share|Foreground action|Confirm action)(?: in (.+))?$/);
    if (action) return (action[2] ? '在 ' + action[2] + ' 中' : '') + confirmationActions[action[1]];
    return null;
  }

  function translateUiText(text, el) {
    if ((text === 'Edits the conversation title' || text.startsWith('Opens the New Conversation screen for this ')) &&
        el?.matches('nav > ol > li > span[hidden][id]') &&
        el.previousElementSibling?.getAttribute('data-testid') === 'breadcrumb-segment' &&
        el.previousElementSibling.getAttribute('aria-describedby') === el.id) {
      if (text === 'Edits the conversation title') return '编辑会话标题';
      if (text === 'Opens the New Conversation screen for this project') return '打开此项目的新建会话界面';
      if (text === 'Opens the New Conversation screen for this workspace') return '打开此工作区的新建会话界面';
    }
    if (text === 'Also saved in' && el?.matches('span.inline-block') &&
        el.firstElementChild?.matches('button[data-testid^="credentials-project-links-"]')) return '还保存在';
    if (text === 'System' && el?.matches('h2.text-muted-foreground.uppercase.tracking-wider, h2.text-muted-foreground.select-none') &&
        (el.closest('.settings-modal-container') || el.parentElement.nextElementSibling?.matches('button[data-testid^="settings-nav-item-"]'))) return '系统';
    if (text === 'Import' && (el?.closest('button[data-testid="settings-nav-item-Import"]') ||
        el?.matches('.settings-modal-container h2.font-medium.truncate.text-foreground.flex-1'))) return '导入';
    if (text === 'Devices' && (el?.closest('button[data-testid="settings-nav-item-Devices"]') ||
        el?.matches('.settings-modal-container h2.font-medium.truncate.text-foreground.flex-1'))) return '设备';
    if (text === 'Applied' && el?.closest('button[data-testid="plugin-theme-apply"]')) return '已应用';
    var trustBadge = el?.closest('[data-testid="folder-trust-badge"]');
    if (trustBadge && trustBadge.closest('[data-testid="folder-trust-control"]')) {
      if (text === 'Trusted (inherited)') return '受信任（继承）';
      if (text === 'Trusted') return '受信任';
      if (text === 'Not trusted') return '不受信任';
    }
    if (text === 'Trust' && el?.closest('button[data-testid="folder-trust-btn"], button[data-testid="workspace-trust-confirm-btn"], button[data-testid="workspace-trust-banner-trust-btn"]')) return '信任';
    if (text === 'Untrust' && el?.closest('button[data-testid="folder-untrust-btn"]')) return '取消信任';
    if (text.startsWith('Trust folders in ') && text.endsWith('?') &&
        el?.closest('.agy-dialog, [role="dialog"]')?.querySelector('[data-testid="workspace-trust-modal"]')) {
      return '要信任“' + text.slice('Trust folders in '.length, -1) + '”中的文件夹吗？';
    }
    if (text.startsWith('Trusted through ')) {
      var trustTip = el?.closest('[id]');
      var trustTipId = trustTip?.id;
      if (trustTipId && Array.prototype.some.call(
        doc.querySelectorAll('[data-testid="folder-trust-badge"][data-tooltip-id]'),
        function (badge) { return badge.getAttribute('data-tooltip-id') === trustTipId; }
      )) {
        return '通过 ' + text.slice('Trusted through '.length) + ' 获得信任';
      }
    }
    if (el?.getAttribute('data-testid') === 'csv-row-count' && el.closest('[data-testid="csv-file-viewer"]')) {
      var csvRows = text.match(/^([\d,]+) \/ ([\d,]+) rows?$/);
      if (csvRows) return csvRows[1] + ' / ' + csvRows[2] + ' 行';
      csvRows = text.match(/^([\d,]+) rows?$/);
      if (csvRows) return csvRows[1] + ' 行';
    }
    if (text === 'Copy code' && el?.closest('[data-testid="rc-pairing-copy-code-button"]')) return '复制配对码';
    if (text.startsWith('Expires in ') && el?.getAttribute('data-testid') === 'rc-pairing-code-expiry') {
      return text.replace(/^Expires in (\d+:\d{2})$/, '$1 后过期');
    }
    if (text.includes(' · Connected') && el?.matches('span.truncate.text-muted-foreground') &&
        el.closest('[data-testid^="rc-device-row-"]')) {
      var connection = text.match(/^(.+ · )(Connected(?: just now| \d+ (?:mins?|hrs?) ago)?)$/);
      if (connection) return connection[1] + (translateSingleUnit(connection[2]) || connection[2]);
    }
    if (el?.tagName === 'SPAN' && (el.classList.contains('truncate') || el.classList.contains('text-success')) &&
        el.closest(pluginUpdateRow)) {
      var detail = translateUpdateDetail(text);
      if (detail) return detail;
    }
    if (el?.parentElement?.id === 'a11y-live-announcer' && /^a11y-live-announcer-(polite|assertive)$/.test(el.id)) {
      var update = translateUpdateAnnouncement(text);
      if (update) return update;
    }
    if (el?.id === 'a11y-live-announcer-polite' && el.parentElement?.id === 'a11y-live-announcer') {
      var announcement = translatePendingAnnouncement(text);
      if (announcement) return announcement;
    }
    if (text.startsWith('Conversation: ') && el?.matches('[data-find-ignore="true"][id]') &&
        el.previousElementSibling?.getAttribute('aria-describedby') === el.id &&
        isMessageInput(el.previousElementSibling)) return '会话：' + text.slice('Conversation: '.length);
    if (text.startsWith('Topic: ') && el?.matches('[data-find-ignore="true"][id]') &&
        el.previousElementSibling?.getAttribute('aria-describedby') === el.id &&
        el.closest('[data-testid="side-question-tab-composer"]')) return '主题：' + text.slice(7);
    var testId = el && el.getAttribute('data-testid');
    // The project name and its possible "(archived)" suffix share one field.
    // A real name can itself end in that suffix. Leave the whole value alone.
    if (testId?.startsWith('credentials-project-links-')) return null;
    if (testId === 'confirm-move-conversation-project' && text === 'Move') return '移动';
    if (text.startsWith('Move this conversation to "') &&
        el?.matches('p.text-foreground.break-words') &&
        el.nextElementSibling?.querySelector('button[data-testid="confirm-move-conversation-project"]')) {
      return text.replace(/^Move this conversation to "(.+)"\?$/s, '要将此会话移至“$1”吗？');
    }
    if (text === 'Mon 9:00 AM' && el?.closest('[data-testid="conversation-snooze-preset-next_week"], [data-testid="conversation-snooze-menu-next_week"]')) {
      return '周一 9:00';
    }
    if (/^(?:Snoozed "|Resolved "|Until )/.test(text)) {
      var toast = el?.closest('[data-testid="toast-notification"]')?.getAttribute('data-notification-tag');
      if (toast?.startsWith('snooze-conversation-')) {
        if (text === 'Until Mon 9:00 AM.') return '延后至周一 9:00。';
        if (text === 'Until Tomorrow, 9:00 AM.') return '延后至明天 9:00。';
        return text.replace(/^Snoozed "(.+)"$/s, '已延后“$1”');
      }
      if (toast?.startsWith('resolve-conversation-')) return text.replace(/^Resolved "(.+)"$/s, '已将“$1”标为已解决');
    }
    if (/^[\d,]+ projects?$/.test(text) && el?.matches('button[data-testid^="credentials-project-links-"] > span.underline')) {
      return text.replace(/ projects?$/, ' 个项目');
    }
    if (testId?.startsWith('media-') && el.closest('[data-testid="media-viewport-toolbar"]')) {
      if (testId === 'media-mode-annotate' && text === 'Annotate') return '标注';
      if (testId === 'media-mode-pan' && text === 'Pan') return '平移';
      if (testId === 'media-toggle-checkerboard' && text === 'Grid') return '网格';
      if (testId === 'media-zoom-fit' && text === 'Fit') return '适应窗口';
    }
    if (el) {
      var scoped = translateComputerControl(text, el, testId) ?? translateCostText(text, el);
      if (scoped) return scoped;
    }
    if (el?.tagName === 'SPAN' && (text.startsWith('Out of quota') || text.startsWith('Resets in ')) &&
        el.matches('.text-sm.text-error, .text-sm.text-warning') && el.closest('[data-testid="model-selector-picker-row"]')) {
      return translatePickerQuota(text);
    }
    if (el?.parentElement?.getAttribute('data-testid') === 'model-selector-picker-quota' &&
        /^\d+(?:[.,]\d+)?\s*% left$/.test(text)) return '剩余 ' + text.slice(0, -5);
    if (testId === 'upload-limit-modal-dismiss' && text === 'Not now') return '暂不';
    if (el?.tagName === 'P' && el.closest('[data-testid="upload-limit-modal"]')) {
      var limit = translateUploadLimit(text);
      if (limit) return limit;
    }
    if ((text === 'Import' || text === 'Apps' || text.includes('import') || text.includes('selected') ||
        text.endsWith('last 30 days') || text.endsWith('into Antigravity.')) &&
        el?.closest('[data-testid="settings-import-section"]')) {
      var summary = translateImportSummary(text);
      if (summary) return summary;
    }
    if (text.startsWith('You are now on ') && el?.closest('[data-testid="nux-card"]')) {
      return '您已切换到 ' + text.slice('You are now on '.length);
    }
    if (text === 'by Organization' && el?.closest('[data-testid="mcp-store-row"]')) return '由组织提供';
    if (text === 'Blocked' && el?.matches('button:disabled') && el.closest('[data-testid="mcp-store-row"]')) return '已阻止';
    if (text === 'Choose model' && el?.parentElement?.getAttribute('data-testid') === 'model-selector-mode-pill') return '选择模型';
    if (text.startsWith('Choose model for ') && el?.parentElement?.getAttribute('data-testid') === 'model-selector-mode-back') {
      return '为以下模式选择模型：' + text.slice('Choose model for '.length);
    }
    if (text === 'Online' || text === 'Offline') {
      if (el?.closest('[data-testid="customizations-environment-switcher"], [data-testid^="customizations-environment-option-"]')) {
        return text === 'Online' ? '在线' : '离线';
      }
    }
    if (testId === 'customizations-offline-switch-button' && text.startsWith('Switch to ')) return '切换到 ' + text.slice(10);
    if (el?.tagName === 'H2' && el.closest('[data-testid="customizations-offline-state"]')) {
      if (text === 'This environment is unavailable.') return translateSingleUnit(text);
      if (text.endsWith(' is offline.')) return text.slice(0, -' is offline.'.length) + ' 已离线。';
      if (text.endsWith(' is unavailable.')) return text.slice(0, -' is unavailable.'.length) + ' 暂不可用。';
    }
    if (el?.classList.contains('tabular-nums') &&
        el.parentElement?.getAttribute('data-testid') === 'conversation-navigator-group-card-header') {
      return translateNavigatorTurnCount(text);
    }
    // The upstream reopen icon lacks a rendered ligature in this picker.
    if (text === 'restore_page' && el?.matches('.google-symbols[aria-hidden="true"]') &&
        el.closest('[data-testid="fast-pick-viewport"] [data-item-id="reopenClosedAuxTab"]')) return '\u21b6';
    var forkOriginPrefix = 'Forked from ';
    if (text.startsWith(forkOriginPrefix) && el?.matches('span.truncate') &&
        el.closest('[data-hover-card-popup]') &&
        el.previousElementSibling?.querySelector(':scope > .google-symbols')?.textContent === 'fork_left') {
      return '分叉自 ' + text.slice(forkOriginPrefix.length);
    }
    if (testId === 'settings-search-empty' && text.startsWith('No settings match “') && text.endsWith('”')) {
      return '未找到与“' + text.slice('No settings match “'.length, -1) + '”匹配的设置';
    }
    if (testId === 'api-keys-status-badge' && text === 'Changes take effect after relaunching Antigravity.') {
      return '重新启动 Antigravity 后生效。';
    }
    if (text.endsWith(' is minimized') && el?.parentElement?.getAttribute('data-testid') === 'computer-live-state-minimized') {
      return text.slice(0, -' is minimized'.length) + ' 已最小化';
    }
    if (text.startsWith('Saved Gemini API key ending in ') && el?.closest('[data-testid="api-keys-form"]')) {
      return '已保存的 Gemini API 密钥，末尾为 ' + text.slice('Saved Gemini API key ending in '.length);
    }
    if ((text === 'Add' || text === 'to use Gemini models at API pricing for chats on this computer.') &&
        el?.closest('[data-testid="api-keys-section"]') &&
        el.querySelector(':scope > a[href="https://aistudio.google.com/apikey"], ' +
          ':scope > span > a[href="https://aistudio.google.com/apikey"]')) {
      return text === 'Add' ? '添加' : '，在此电脑上使用 Gemini 模型对话并按 API 价格计费。';
    }
    if (Object.hasOwn(voicePickerLabels, text) && el?.closest('[data-testid="voice-picker"]')) {
      return voicePickerLabels[text];
    }
    if (el?.closest('button[data-testid="voice-picker-use"]') && text.startsWith('Use ') && text.length > 4) {
      return '使用 ' + text.slice(4);
    }
    if (text === 'Rate call' && el?.closest('[data-testid="voice-call-feedback"]')) return '评价通话';
    if (testId?.startsWith('voice-call-feedback-chip-') && Object.hasOwn(voiceFeedbackChoices, text) &&
        el.closest('[data-testid="voice-call-feedback-details"]')) {
      return voiceFeedbackChoices[text];
    }
    if (testId === 'voice-chat-marker') {
      if (text === 'Started voice chat ·') return '已开始语音通话';
      if (text.startsWith('Started voice chat · ')) return '已开始语音通话 · ' + text.slice('Started voice chat · '.length);
      var stoppedCall = text.match(/^Stopped voice chat · (?:(\d+)m )?(\d+)s$/);
      if (stoppedCall) {
        var callMinutes = stoppedCall[1] ? stoppedCall[1] + ' 分钟 ' : '';
        return '已结束语音通话 · ' + callMinutes + stoppedCall[2] + ' 秒';
      }
    }
    if (el?.hasAttribute('data-agy-badge')) {
      var status = el.getAttribute('data-agy-badge');
      if (Object.hasOwn(computerPreviewStatuses, status) && computerPreviewStatuses[status][0] === text) {
        return computerPreviewStatuses[status][1];
      }
    }
    var credentialExpiry = translateAutomationCredentialExpiry(text);
    if (credentialExpiry) return credentialExpiry;
    if (text === 'This Conversation' && el?.closest('[data-testid="permissions-project-options"]')) return '此会话';
    if (text === 'Cloud' && isCloudPermissionLabel(el)) return '云端';
    if (text === 'Key' && el?.matches('label[for="cred-raw-env"]')) return '变量名';
    if (text === 'Value' && el?.matches('label[for="cred-raw-val"]')) return '变量值';
    if (text === 'Are you sure you want to delete' && el?.closest('[data-testid="delete-credential-modal"]')) {
      return '确定要删除';
    }
    if (text === 'Repo' && (el?.closest('[data-testid="group-by-option-repo"], ' +
      '[data-testid="customize-group-by-option-repo"], [data-testid="customize-group-by"]') ||
      el?.previousElementSibling?.getAttribute('data-testid') === 'group-by-submenu-trigger')) return '仓库';
    if (el?.closest('[data-testid="step-plan-chip"]')) {
      var plan = translateStepPlan(text);
      if (plan) return plan;
    }
    if (text.startsWith('Yes, and always allow ') || text.startsWith("'")) {
      var permissionChoice = translatePermissionChoice(text, el);
      if (permissionChoice) return permissionChoice;
    }
    if (text === 'No' && el && isPermissionWriteIn(el)) return '否';
    if (testId === 'model-selector-plan-locked-header') {
      return text === 'Not available on your plan' ? translateSingleUnit(text) : text;
    }
    if (testId === 'model-selector-plan-name' ||
        el?.matches('[data-testid="model-quota-plan-footer"] > span:first-child > span:first-child')) {
      return text === 'Starter Quota' ? '入门额度' : text;
    }
    if (el?.classList.contains('sr-only') && el.closest('[data-testid="model-selector-plan-locked-item"], ' +
      '[data-testid="model-selector-upgrade-for-access"], [data-testid="model-selector-plan-footer"], [data-testid="model-quota-plan-footer"]')) {
      if (text === ', not available, opens in your browser') return '，当前方案不可用，将在浏览器中打开';
      if (text === '(opens in your browser)') return '（将在浏览器中打开）';
    }
    if (text.startsWith('You have hit your weekly limit, ') &&
        el?.matches('span.text-sm.text-muted-foreground.whitespace-pre-wrap') &&
        el.closest('[data-testid="models-quota-section"]')) {
      return translateWeeklyQuotaExhaustion(text) ?? translateSingleUnit(text);
    }
    if (/^\d+ cookies?$/.test(text) && el?.closest('[data-testid="browser-site-data-site"][data-site]')) {
      return text.split(' ')[0] + ' 个 Cookie';
    }
    if (el?.closest('[data-testid="context-usage-panel"]')) {
      if (text === '% used') return '% 已使用';
      if (text === 'Free') return '可用';
      if (text === 'Context Window') return '上下文窗口';
      var contextUsed = text.match(/^(\d+(?:\.\d+)?)% used$/);
      if (contextUsed) return '已用 ' + contextUsed[1] + '%';
    }
    var floatingStatus = el?.closest('[data-testid="aux-pane-floating-composer-status"]');
    if (floatingStatus) return translateFloatingComposerStatus(text, floatingStatus.getAttribute('data-status-kind'));
    if (/^(?:\d+ ?)?(?:Comments?|Attached)$/.test(text) &&
        el?.closest('[data-testid="aux-pane-floating-composer-comment-badge"], [data-testid="aux-pane-floating-composer-attachment-badge"]')) {
      if (text === 'Comment' || text === 'Comments') return '条评论';
      if (text === 'Attached') return '个附件';
      return text;
    }
    if (text.startsWith('Connect an account for ') && el?.closest('[data-testid="remote-automation-oauth-consent-callout"], ' +
      '[data-testid="new-sidecar-oauth-consent-prompt"]')) {
      var consent = text.match(/^Connect an account for (.+) so the agent can run automations( while you're offline)?\.$/);
      if (consent) return '请为 ' + consent[1] + ' 连接账号，以便智能体' + (consent[2] ? '在你离线时' : '') + '运行自动化任务。';
    }
    if (text === 'New Side Question' && isSideQuestionDraftTitle(el)) return '新建旁路提问';
    if (text === 'at' && el?.matches('span.text-muted-foreground.select-none') &&
        el.closest('[data-testid="automation-schedule-editor"]')) return '于';
    var queuedStatus = translateQueuedStatus(text, testId);
    if (queuedStatus) return queuedStatus;
    if (isToolSummary(text, el)) return translateToolSummary(text);
    if (testId === 'tool-group-elapsed' && el.closest('button[data-testid="tool-group-collapsible"]')) {
      var time = text.match(/^(?:(\d+)h )?(?:(\d+)m )?(\d+)s$/);
      if (time) return [time[1] && time[1] + ' 小时', time[2] && time[2] + ' 分钟', time[3] + ' 秒']
        .filter(Boolean).join(' ');
    }
    if (text.includes(' · ') && el?.closest('button[data-testid="progress-updates-collapsible"]')) {
      var progress = text.match(/^(Worked for .+) · (\d+) updates?$/);
      var elapsed = progress && translateSingleUnit(progress[1]);
      if (elapsed) return elapsed + ' · ' + progress[2] + ' 条更新';
    }
    var siteData = translateSiteDataMessage(text, el);
    if (siteData) return siteData;
    if (text.startsWith('The certificate was rejected (') && el?.matches('span.text-error') &&
        el.closest('[data-testid="url-security-popover"]')) {
      var certificateError = text.match(/^The certificate was rejected \(([^()]+)\)\.$/);
      if (certificateError) return '证书已被拒绝（' + certificateError[1] + '）。';
    }
    if ((text === 'Your plan' || text === 'Your plan:' || text.startsWith('Your plan: ')) &&
        el?.classList.contains('font-medium') && el.closest('.settings-modal-container')) {
      return text === 'Your plan' ? '当前方案' : '当前方案：' + text.slice('Your plan:'.length).trimStart();
    }
    if ((text.startsWith('Free users and ') || text.startsWith('You can upgrade to a higher Google AI Ultra ')) &&
        el?.matches('.settings-modal-container span.text-sm.text-muted-foreground.whitespace-pre-wrap, ' +
          '[data-testid="model-selector-panel"] .sticky .text-secondary-foreground > span')) {
      if (text === 'Free users and Google AI Plus users receive the minimum base limits on Antigravity. You can upgrade to Google AI Pro or above to receive higher rate limits.') {
        return '免费用户和 Google AI Plus 用户适用 Antigravity 的最低基础额度。升级至 Google AI Pro 或更高档位可提高请求速率上限。';
      }
      if (text === 'You can upgrade to a higher Google AI Ultra plan to receive the highest rate limits.') {
        return '你可以升级至更高档位的 Google AI Ultra 方案，获得最高的请求速率上限。';
      }
    }
    if (text.startsWith('Available AI credits: ') && el?.tagName === 'SPAN' &&
        el.closest('.settings-modal-container') &&
        el.parentElement?.parentElement?.parentElement?.querySelector(':scope > .shrink-0 a[href^="https://antigravity.google/g1-credits"]')) {
      var balance = text.match(/^Available AI credits: ([\d.,\s]+)$/);
      if (balance) return '可用 AI 积分：' + balance[1];
    }
    if (text.endsWith(' left') && el?.closest('[data-testid="inline-card-expiry"]')) {
      var remaining = text.match(/^(\d+)([ms]) left$/);
      if (remaining) return '剩余 ' + remaining[1] + (remaining[2] === 'm' ? ' 分钟' : ' 秒');
    }
    if (text === 'Welcome to Antigravity!' && el?.tagName === 'DIV' && el.classList.contains('entrance-title')) return '欢迎使用 Antigravity！';
    if (text === 'SSH Host' && el?.closest('[data-testid="project-selector-ssh-host-trigger"]')) return 'SSH 主机';
    if (text === 'Delete project' && el?.tagName === 'SPAN' && isProjectDeletionDetails(el.parentElement?.parentElement)) {
      return translateSingleUnit('Delete Project');
    }
    if (el?.tagName === 'STRONG' && el.previousElementSibling && text.includes(' and ')) {
      var counts = text.match(/^(\d+ active conversations?) and (\d+ archived conversations?)$/);
      if (counts && isProjectDeletionDescription(el.parentElement)) {
        var active = translateSingleUnit(counts[1]);
        var archived = translateSingleUnit(counts[2]);
        if (active && archived) return active + '和 ' + archived;
      }
    }
    if (text === 'commands.' && el?.firstElementChild?.tagName === 'CODE' &&
        el.firstElementChild.textContent === 'antigravity.' &&
        (textEdits.get(el.firstChild)?.source || el.firstChild.nodeValue)?.trim() ===
          'Inspect live bindings or record custom key chords filtered to') return '的命令。';
    if (el && el.classList.contains('text-muted-foreground') && el.closest('[data-testid="ssh-connect-dialog"]')) {
      if (text.trim() === 'No hosts in') return '尚无主机记录，配置文件：';
      if (text.trim() === 'yet. Type one above.') return '。可在上方手动输入。';
    }
    if (el && el.classList.contains('text-foreground') && el.closest('[data-testid="ssh-connect-error"]') &&
        text.trim() === "Couldn't connect to") return '无法连接到';
    if (el && el.tagName === 'SPAN' && el.classList.contains('whitespace-nowrap') &&
        el.closest('[data-testid="github-hover-auth-actions"]') && text.trim() === 'in a terminal') return '（在终端中）';
    if (el && el.tagName === 'SPAN' && el.classList.contains('text-muted-foreground') &&
        el.parentElement?.classList.contains('grid-cols-[auto_1fr]') &&
        hasPullRequestCardHeader(el.parentElement.parentElement) && text.trim() === 'Author') return '作者';
    if (testId === 'find-bar-match-count') {
      var matchCount = text.match(/^\s*(\d+) of (\d+\+?)\s*$/);
      if (matchCount) return '第 ' + matchCount[1] + ' 项，共 ' + matchCount[2] + ' 项';
    }
    if (testId === 'ssh-connect-hidden-hosts-toggle') {
      var hidden = text.match(/^\s*(\d+) hidden hosts?\s*$/);
      if (hidden) return hidden[1] + ' 台隐藏主机';
    }
    if (testId === 'ssh-connect-host-group-label') {
      var config = text.match(/^SSH Config \((.+)\)$/);
      if (config) return 'SSH 配置（' + config[1] + '）';
    }
    if (el && el.classList.contains('z-10') && el.parentElement?.classList.contains('text-compact') &&
        hasPullRequestCardHeader(el.parentElement.parentElement?.parentElement)) {
      var state = { Open: '开放', Closed: '已关闭', Merged: '已合并', Draft: '草稿' }[text.trim()];
      if (typeof state === 'string') return state;
    }
    // Compact relative times belong to UI clocks, never arbitrary message text.
    if (isTimestampUi(el)) {
      var clock = translateRelativeClock(text);
      if (clock) return clock;
    }
    return translateMarketplaceCategory(text, el) ?? translateSingleUnit(text);
  }

  // Cache DOM facts only during one synchronous scan slice. Never retain a
  // content verdict across renderer writes, reparenting, routes or later frames.
  var scanContext = null;
  function withScanContext(callback) {
    var previous = scanContext;
    scanContext = { facts: new WeakMap(), modes: new WeakMap() };
    try { return callback(); }
    finally { scanContext = previous; }
  }

  function getElementFacts(el) {
    var facts = scanContext && scanContext.facts.get(el);
    if (!facts) {
      facts = { protected: isProtectedBoundary(el), kind: getMixedContentKind(el) };
      if (scanContext) scanContext.facts.set(el, facts);
    }
    return facts;
  }

  // 0: protect the entire subtree; 1: traverse mixed content, preserving its own
  // text/attributes; 2: translate UI. Recompute ancestry for every entry point:
  // observer updates may start deep in a subtree, and React may reparent nodes.
  function getElementTranslationMode(el) {
    if (!el || el.nodeType !== 1) return 2;
    if (scanContext && scanContext.modes.has(el)) return scanContext.modes.get(el);
    var current = el;
    var control = null;
    var inToolbar = false;
    var inLink = false;
    var preserveContent = false;
    var explicitMessageUi = false;
    while (current) {
      var facts = getElementFacts(current);
      if (facts.protected || (scanContext && scanContext.modes.get(current) === 0)) {
        if (scanContext) scanContext.modes.set(el, 0);
        return 0;
      }
      var kind = facts.kind;
      if (kind === 'inline-request') {
        explicitMessageUi = isInlineRequestUi(el, current);
        if (!explicitMessageUi) preserveContent = true;
      } else if (kind === 'message-ui') {
        explicitMessageUi = true;
      } else if (kind && (kind !== 'message' || !explicitMessageUi)) {
        // A sidebar navigation link carries the conversation name, even inside wrappers.
        if (kind === 'conversation' && inLink) return 0;
        if (!control) {
          preserveContent = true;
        } else if (kind === 'side-question' && !isSideQuestionUi(control)) {
          preserveContent = true;
        } else if (kind === 'message' && !inToolbar && control.parentElement !== current &&
            control.getAttribute('data-testid') !== 'plan-command-fyi-alert' && !isTimestampUi(control) &&
            !isChangedFilesCardUi(control) && !isWorkSummaryUi(control)) {
          // Unmarked legacy bodies can contain buttons. A nested button alone is not UI chrome.
          preserveContent = true;
        } else if (kind === 'tree' && (control.hasAttribute('data-uri') ||
            (control.tagName !== 'BUTTON' && !inToolbar))) {
          preserveContent = true;
        }
      } else if (!kind && !preserveContent) {
        if (!control) {
          if (facts.control === undefined) facts.control = isMessageUiControl(current);
          if (facts.control) control = current;
        }
        if (control && current.getAttribute('role') === 'toolbar') inToolbar = true;
        if (current.tagName === 'A') inLink = true;
      }
      current = current.parentElement;
    }
    var mode = preserveContent ? 1 : 2;
    if (scanContext) scanContext.modes.set(el, mode);
    return mode;
  }



  // 标记属性名，用于避免重复翻译
  var MARK_ATTR = '_agyDone';
  var textEdits = new WeakMap();
  var attributeEdits = new WeakMap();
  // React can keep an identical English string when only the field's owner
  // changes. Track small rows/cards so a sibling update rechecks their source.
  var sourceContainers = new WeakSet();

  function translateOfficialPluginDescription(el) {
    if (!officialPluginDescriptions || !el?.classList) return false;
    var searchHighlight = 'span.font-semibold.text-foreground';
    if (el.tagName === 'SPAN' && el.classList.contains('font-semibold') && el.matches(searchHighlight)) el = el.parentElement;
    if (!el?.classList.contains('text-muted-foreground')) return false;
    var featured = el.matches('p.line-clamp-3[title]') && el.closest('[data-testid="featured-carousel"] [role="tabpanel"]');
    if (!featured && !el.matches('div.text-sm.line-clamp-2.mt-1, div.text-sm.truncate, p.leading-relaxed')) return false;

    // Search can split a card's description into text and matching spans.
    // Read the full source and keep the nodes React owns in place.
    var texts = [];
    var source = '';
    var primary = null;
    var hasTranslation = false;
    for (var child = el.firstChild; child; child = child.nextSibling) {
      var text = child.nodeType === 3 ? child : child.matches?.(searchHighlight) ? child.firstChild : null;
      if (!text || text.nodeType !== 3 || (text !== child && text.nextSibling)) return false;
      var edit = textEdits.get(text);
      source += edit?.localized === text.nodeValue ? edit.source : text.nodeValue;
      hasTranslation = hasTranslation || edit?.scope === 'official-plugin-description';
      if (!primary && text === child) primary = text;
      texts.push(text);
    }
    var entry = Object.hasOwn(officialPluginDescriptions, source) && officialPluginDescriptions[source];
    var allowed = entry && (el.matches('div.text-sm.truncate') && el.closest(suggestionSelector)
      ? canTranslateEmbeddedUi(el, 'suggestion', el) : getElementTranslationMode(el.parentElement) === 2);
    if (allowed && !el.dispatchEvent(new root.CustomEvent(
      'agy-localization-check-official-plugin-description', {detail: source, cancelable: true}
    ))) {
      primary = primary || texts[0];
      for (var i = 0; i < texts.length; i++) {
        writeLocalizedText(texts[i], texts[i] === primary ? entry.translation : '', 'official-plugin-description');
      }
      var title = el.getAttribute('title');
      var edit = attributeEdits.get(el)?.title;
      if (featured && (title === source || (title === edit?.localized && edit.source === source))) {
        writeLocalizedAttribute(el, 'title', entry.translation, true);
      } else restoreLocalizedAttributes(el);
      return true;
    }
    if (hasTranslation) {
      for (var j = 0; j < texts.length; j++) restoreLocalizedText(texts[j]);
      restoreLocalizedAttributes(el);
    }
    return false;
  }

  // Retain the source of a DOM write while this runtime still owns the displayed value.
  function writeLocalizedText(node, value, scope) {
    if (node.nodeValue !== value) {
      var previous = textEdits.get(node);
      var source = previous && previous.localized === node.nodeValue ? previous.source : node.nodeValue;
      textEdits.set(node, { source: source, localized: value, scope: scope });
      node.nodeValue = value;
    }
    node._agyOriginal = value;
  }

  function restoreLocalizedText(node) {
    var edit = textEdits.get(node);
    if (!edit) return;
    textEdits.delete(node);
    if (node.nodeValue === edit.localized) node.nodeValue = edit.source;
    node._agyOriginal = undefined;
  }

  function readOriginalText(node) {
    if (!node || node.nodeType !== 3) return null;
    var edit = textEdits.get(node);
    return edit && edit.localized === node.nodeValue ? edit.source : node.nodeValue;
  }

  function translateModelQuotaFragments(el) {
    if (el?.tagName !== 'SPAN' || el.firstChild?.nodeType !== 3 || el.childNodes.length > 2) return false;
    var number = el.firstChild;
    var suffix = number.nextSibling;
    var count = readOriginalText(number);
    if (!count || !/^\d+(?:% left)?$/.test(count) || !el.closest('[data-testid="model-quota-panel"]')) return false;
    if (!suffix && count.endsWith('% left') && el.parentElement.matches('.flex.justify-end, [data-testid="model-quota-panel"]')) {
      writeLocalizedText(number, '剩余 ' + count.slice(0, -5), 'model-quota');
      return true;
    }
    if (count.endsWith('% left') || readOriginalText(suffix) !== '% left') return false;
    writeLocalizedText(number, '剩余 ' + count, 'model-quota');
    writeLocalizedText(suffix, '%', 'model-quota');
    return true;
  }

  function translateModelQuotaField(node) {
    var el = node.parentElement;
    if (el?.tagName !== 'SPAN' || !el.classList.contains('truncate') || el.childNodes.length !== 1 ||
        !el.matches('[data-testid="model-quota-panel"] .grid > span.truncate') ||
        isProtectedBoundary(el, 'quota') || getElementTranslationMode(el.parentElement) !== 2) return false;
    sourceContainers.add(el.parentElement);
    var source = readOriginalText(node);
    var countdown = source.match(/^(?:(.+), r|R)esets in (.+)$/);
    var label = countdown ? countdown[1] || '' : source;
    function confirmed(kind) {
      return !el.dispatchEvent(new root.CustomEvent('agy-localization-quota-' + kind, {
        detail: label, cancelable: true
      }));
    }
    var timer = countdown && translatePickerQuota('Resets in ' + countdown[2]);
    if (countdown && (!timer || !confirmed('timer'))) return false;
    var translated = label;
    var period = label.match(/^(\d+)([smhd]) limit$/);
    if ((label === 'Weekly limit' || label === 'Daily limit' || period) && confirmed('period')) {
      translated = period ? period[1] + ' ' + ({ s: '秒', m: '分钟', h: '小时', d: '天' })[period[2]] + '限额'
        : label === 'Daily limit' ? '每日限额' : '周限额';
    }
    if (timer) translated += (label ? '，' : '') + timer;
    if (translated === source) return false;
    writeLocalizedText(node, translated, 'model-quota');
    return true;
  }

  // React updates counts and percentages independently when switching projects.
  // Leave the numeric nodes intact and let the dictionary translate only the unit.
  function isSplitTokenCounter(el) {
    if (el.tagName !== 'SPAN' || !el.classList.contains('text-muted-foreground')) return false;
    var parts = el.childNodes;
    if (parts.length === 3 || parts.length === 4) {
      return parts[0].nodeValue === '(' && parts[2].nodeValue === ' tokens)';
    }
    return (parts.length === 6 || parts.length === 7) && parts[1].nodeValue === ' / ' &&
      parts[parts.length - 3].nodeValue.trim() === 'tokens (' && el.lastChild.nodeValue === '%)';
  }

  function translateContextTokenCount(el) {
    if (el?.tagName !== 'SPAN' || !el.classList.contains('text-muted-foreground') ||
        el.childNodes.length > 5 || !el.closest('[data-testid="context-usage-panel"]')) return false;
    var nodes = Array.from(el.childNodes);
    var parts = nodes.map(readOriginalText);
    if (parts.some(function (part) { return part === null; })) return false;
    var count = parts.join('').match(/^(\d+(?:\.\d+)?[KM]?) of (\d+(?:\.\d+)?[KM]?) tokens$/);
    if (!count) return false;
    if (parts.length === 1) {
      writeLocalizedText(nodes[0], count[1] + ' / ' + count[2] + ' Token', 'context-token-count');
      return true;
    }
    if (parts[0] !== count[1] || parts[parts.length - 2] !== count[2] ||
        parts[parts.length - 1] !== ' tokens' || parts.slice(1, -2).join('') !== ' of ') return false;
    writeLocalizedText(nodes[1], ' /' + (parts.length === 4 ? ' ' : ''), 'context-token-count');
    writeLocalizedText(nodes[nodes.length - 1], ' Token', 'context-token-count');
    return true;
  }

  function translateSiteDataFragments(el) {
    if (el?.childNodes.length !== 3 || !isSiteDataMessage(el)) return false;
    var [prefix, host, suffix] = el.childNodes;
    var message = SITE_DATA_MESSAGES.find(function (parts) {
      return readOriginalText(prefix) === parts[0] && readOriginalText(suffix) === parts[1];
    });
    var value = readOriginalText(host);
    if (!message || !value || (message[0] !== 'No sites match “' && !/^\S+$/.test(value))) return false;
    writeLocalizedText(prefix, message[2], 'site-data');
    restoreLocalizedText(host);
    writeLocalizedText(suffix, message[3], 'site-data');
    return true;
  }

  function translateAgentDataDeletionFragments(el) {
    if (el?.tagName !== 'P' || el.childNodes.length !== 7 ||
        readOriginalText(el.firstChild) !== 'This permanently deletes all of your ' ||
        !el.closest('[role="dialog"]')?.querySelector('[data-testid="confirm-delete-all-user-data"]')) return false;
    var nodes = [...el.childNodes];
    var agents = readOriginalText(nodes[1]);
    var label = agents === 'Cloud Agents' ? '云端智能体' : agents === 'Remote Agents' ? '远程智能体' : null;
    if (!label || readOriginalText(nodes[2]) !== ' conversations, projects, scheduled tasks, connected plugins and settings, and stops any running ' ||
        readOriginalText(nodes[3]) !== agents.toLowerCase() ||
        readOriginalText(nodes[4]) !== ". It can't be undone. Data in the desktop app and your Google account are not affected, and you can keep using " ||
        readOriginalText(nodes[5]) !== agents || readOriginalText(nodes[6]) !== ' afterwards.') return false;
    var translated = ['这会永久删除你的所有', label, '会话、项目、定时任务、已连接插件和设置，并停止正在运行的',
      label, '。此操作无法撤销。桌面应用和 Google 账号中的数据不受影响，之后仍可继续使用', label, '。'];
    for (var i = 0; i < nodes.length; i++) {
      writeLocalizedText(nodes[i], translated[i], 'agent-data-deletion');
    }
    return true;
  }

  function translateUserMessageClock(node) {
    if (!isUserMessageClock(node.parentElement)) return false;
    var translated = translateRelativeClock(readOriginalText(node).trim());
    if (!translated) return false;
    writeLocalizedText(node, translated);
    return true;
  }

  // A marked widget can live in rendered Markdown. Never relax an enclosing
  // editor, terminal, code block or user message, even on a deep observer scan.
  function canTranslateEmbeddedUi(el, kind, cardField) {
    // Lexical renders the loader in a read-only decorator. Only its ancestors
    // through that editor inherit editability; keep all other guards in force.
    var decorator = kind === 'resolver' && el.closest('span[data-lexical-decorator="true"][contenteditable="false"]');
    var editor = decorator && decorator.parentElement?.closest('[contenteditable]');
    if (editor && !editor.matches('[data-lexical-editor="true"][contenteditable="true"]')) editor = null;
    for (var current = el; current; current = current.parentElement) {
      if (editor && current === decorator) kind = 'resolver-host';
      if (isProtectedBoundary(current, kind, cardField)) return false;
      if (current === editor) kind = 'resolver';
    }
    return true;
  }

  // Recommendations are embedded in the answer. Keep the entire card protected
  // except for its own controls, including when scanning a detached subtree.
  var suggestionSelector = '[data-testid="plugin-suggestion-card"] > [data-testid="customization-card"][data-card-name]';
  var suggestionAction = 'div.relative.z-10.flex-shrink-0.flex.items-center';
  var suggestionActions = { 'Add': 'Add', 'Adding...': 'Adding...', 'Added': 'Added', 'Sign in': 'Sign in to' };
  var suggestionBadgeTitles = {
    'Sign in needed': 'Sign in to finish setting up this plugin.',
    'Disabled': 'Disabled. Open the plugin page to finish setup.'
  };

  function isSuggestionStatus(el) {
    return el?.tagName === 'SPAN' && el.classList.contains('rounded-full') &&
      el.matches('span.inline-flex.items-center') && el.parentElement?.matches(suggestionAction) && !!el.closest(suggestionSelector);
  }

  function translateSuggestionText(node) {
    var el = node.parentElement;
    var source = readOriginalText(node);
    var value;
    if (source === 'Suggested plugin: ' && el?.getAttribute('data-testid') === 'plugin-card-fallback' &&
        node === el.firstChild && el.querySelector('code')) {
      value = '推荐插件：';
    } else if ((source === "Couldn't load the suggested plugin." || source === "The suggested plugin isn't in the marketplace.") &&
        el?.getAttribute('data-testid') === 'plugin-suggestion-card-unavailable' &&
        !el.dispatchEvent(new root.CustomEvent('agy-localization-suggestion-error', { detail: source, cancelable: true }))) {
      value = exactDict[source];
    } else if (Object.hasOwn(suggestionActions, source)) {
      var button = el?.closest('button');
      var card = button?.closest(suggestionSelector);
      if (!card || !button.parentElement.matches(suggestionAction) ||
          readOriginalAriaLabel(button) !== suggestionActions[source] + ' ' + card.getAttribute('data-card-name')) return false;
      value = exactDict[source];
    } else if ((Object.hasOwn(suggestionBadgeTitles, source) || source === 'Blocked' || source === 'Local only') &&
        isSuggestionStatus(el)) {
      value = exactDict[source];
    } else if (source === 'Skill' && el?.matches('span.inline-flex.items-center.rounded-full') &&
        el.previousElementSibling?.matches('div.font-medium.text-foreground.truncate') && el.closest(suggestionSelector)) {
      value = exactDict[source];
    }
    if (!value || !canTranslateEmbeddedUi(el, 'suggestion')) return false;
    writeLocalizedText(node, value, 'suggestion');
    return true;
  }

  function translateSuggestionAttributes(el) {
    if (el.hasAttribute('title') && isSuggestionStatus(el)) {
      var status = readOriginalText(el.firstChild);
      var help = suggestionBadgeTitles[status];
      // Blocked shows a free-form reason, even when it equals a built-in hint.
      if (!help || readOriginalAttribute(el, 'title') !== help || !canTranslateEmbeddedUi(el, 'suggestion')) return false;
      writeLocalizedAttribute(el, 'title', exactDict[help]);
      return true;
    }
    if ((el.tagName !== 'BUTTON' && el.tagName !== 'A') || !el.hasAttribute('aria-label')) return false;
    var card = el.closest(suggestionSelector);
    if (!card) return false;
    var name = card.getAttribute('data-card-name');
    var label = readOriginalAriaLabel(el);
    var action;
    if (el.parentElement.matches('div.font-medium.text-foreground.truncate') && label === 'Open ' + name) {
      action = 'Open';
    } else if (el.parentElement.matches(suggestionAction)) {
      action = Object.keys(suggestionActions).find(function (key) { return label === suggestionActions[key] + ' ' + name; });
    }
    if (!action || !exactDict[action] || !canTranslateEmbeddedUi(el, 'suggestion', action === 'Open' ? el.parentElement : null)) return false;
    writeLocalizedAttribute(el, 'aria-label', exactDict[action] + ' ' + name);
    return true;
  }

  // Unlike the action label, the automation title and schedule are authored
  // data. Require the host card and the same name in the button's source label.
  function automationControl(button) {
    if (button?.tagName !== 'BUTTON') return null;
    var action = button.getAttribute('data-testid');
    if (action !== 'chat-automation-card-open' && action !== 'chat-automation-card-enable') return null;
    var card = button.parentElement?.parentElement;
    if (!card?.matches('div.md-block-card[data-testid="chat-automation-card"]') ||
        !card.getAttribute('data-sidecar-id') || !canTranslateEmbeddedUi(button, 'automation')) return null;
    var open = card.querySelector(':scope > span > button[data-testid="chat-automation-card-open"]');
    var name = readOriginalText(open?.firstChild);
    if (!name || open.childNodes.length !== 1 || readOriginalAriaLabel(open) !== 'Open ' + name + ' automation details') return null;
    if (action === 'chat-automation-card-open') return button === open ? '打开自动化“' + name + '”的详情' : null;
    return readOriginalAriaLabel(button) === 'Enable ' + name ? '启用 ' + name : null;
  }

  function translateAutomationText(node) {
    if (readOriginalText(node) !== 'Enable') return false;
    var button = node.parentElement?.closest('button[data-testid="chat-automation-card-enable"]');
    if (!automationControl(button) || !canTranslateEmbeddedUi(node.parentElement, 'automation')) return false;
    writeLocalizedText(node, exactDict.Enable, 'automation');
    return true;
  }

  // The composer wraps a pending inline pill in a plain bdi. Rendered
  // mentions also have a context-scope-mention wrapper without a URI.
  var mentionSelector = '.context-scope-mention[data-quotable-inline], bdi .inline-pill[data-uri][data-quotable-inline]';
  function translateResolvingLink(node) {
    if (readOriginalText(node) !== 'Resolving link…' || !exactDict['Resolving link…']) return false;
    var parent = node.parentElement;
    var pill = parent?.closest('[data-quotable-inline]');
    if (!pill?.closest(mentionSelector) || !pill.querySelector('.animate-spin') ||
        !canTranslateEmbeddedUi(parent, 'resolver')) return false;
    writeLocalizedText(node, exactDict['Resolving link…'], 'resolver');
    return true;
  }

  // The origin button lives inside the protected user bubble. Translate its
  // fixed labels separately and preserve the original message it quotes.
  function translateSideQuestionOriginText(node) {
    var el = node.parentElement;
    if (el?.tagName !== 'SPAN' || !getSideQuestionOrigin(el)) return false;
    var label = readOriginalText(node);
    if (Object.hasOwn(SIDE_QUESTION_ORIGIN_LABELS, label)) writeLocalizedText(node, SIDE_QUESTION_ORIGIN_LABELS[label]);
    else restoreLocalizedText(node);
    return true;
  }

  function translateSideQuestionOriginAttributes(el) {
    if (getSideQuestionOrigin(el) !== el) return false;
    for (var attr of ['title', 'aria-label']) {
      var current = el.getAttribute(attr);
      var edit = attributeEdits.get(el)?.[attr];
      var label = edit?.localized === current ? edit.source : current;
      var parts = label?.match(/^(Started during|Started from) (“[\s\S]*”|the (?:main|subagent) conversation)(?:\. Show in (main conversation|subagent conversation))?$/);
      if (!parts) continue;
      var origin = SIDE_QUESTION_ORIGIN_LABELS[parts[2]] || parts[2];
      var action = parts[3] ? '。在' + SIDE_QUESTION_ORIGIN_LABELS['the ' + parts[3]] + '中查看' : '';
      writeLocalizedAttribute(el, attr, SIDE_QUESTION_ORIGIN_LABELS[parts[1]] + origin + action);
    }
    return true;
  }

  function restoreLocalizedAttributes(el) {
    var edits = attributeEdits.get(el);
    if (!edits) return;
    attributeEdits.delete(el);
    Object.keys(edits).forEach(function (attr) {
      var edit = edits[attr];
      if (el.getAttribute(attr) === edit.localized) el.setAttribute(attr, edit.source);
      el[MARK_ATTR + '_' + attr] = undefined;
    });
  }

  function writeLocalizedAttribute(el, attr, value, officialPluginDescription) {
    var current = el.getAttribute(attr);
    if (current === value) return;
    var edits = attributeEdits.get(el);
    if (!edits) {
      edits = Object.create(null);
      attributeEdits.set(el, edits);
    }
    var previous = edits[attr];
    edits[attr] = {
      source: previous?.localized === current ? previous.source : current,
      localized: value,
      officialPluginDescription: officialPluginDescription
    };
    el.setAttribute(attr, value);
    el[MARK_ATTR + '_' + attr] = value;
  }

  function queuedCancelLabel(value) {
    if (value === 'Cancel Sending Message') return '取消发送消息';
    var prefix = 'Cancel sending message: ';
    return value?.startsWith(prefix) ? '取消发送消息：' + value.slice(prefix.length) : null;
  }

  // The sidebar, route title and iframe are separate from the Apps document.
  // Never translate "Apps" as a general plugin, project or conversation name.
  var appsPath = '/view/sidecar%2Fgoogle-cloud%2Fdashboard%3A%2F';
  var appsLink = 'a[data-testid="plugin-sidebar-item"][data-sidecar-id="google-cloud/dashboard"][data-entry-key="google-cloud/dashboard:/"]';
  function dashboardEntry(el) {
    var item = el?.closest('[data-testid="plugin-sidebar-sortable-item"]');
    if (!item || getElementTranslationMode(item.parentElement) !== 2) return null;
    sourceContainers.add(item);
    var link = item.querySelector(appsLink);
    return link && link.origin === doc.location.origin && link.pathname === appsPath ? link : null;
  }

  function translateDashboardControl(el, testId) {
    if (!appsTitle) return false;
    if (testId === 'plugin-sidebar-more-button' && el.tagName === 'BUTTON' &&
        readOriginalAriaLabel(el) === 'More options for Apps' && dashboardEntry(el)) {
      writeLocalizedAttribute(el, 'aria-label', appsTitle[1] + '的更多选项');
      return true;
    }
    if ((testId !== 'plugin-sidebar-item' && testId !== 'sidecar-iframe') ||
        readOriginalAttribute(el, 'title') !== appsTitle[0]) return false;
    if (testId === 'plugin-sidebar-item' && dashboardEntry(el) === el) {
      writeLocalizedAttribute(el, 'title', appsTitle[1]);
      return true;
    }
    if (testId === 'sidecar-iframe' && el.tagName === 'IFRAME' && el.dataset.sidecarLoopback === 'true') {
      var slot = el.closest('[data-testid="sidecar-iframe-slot"]');
      if (slot?.dataset.sidecarId === 'google-cloud/dashboard' && getElementTranslationMode(slot) === 2) {
        writeLocalizedAttribute(el, 'title', appsTitle[1]);
        return true;
      }
    }
    return false;
  }

  function snoozeBadge(text) {
    if (text === 'Now') return '现在';
    if (text === 'Tomorrow') return '明天';
    var unit = text.match(/^(\d+)([mh])$/);
    if (unit) return unit[1] + (unit[2] === 'm' ? ' 分钟' : ' 小时');
    var day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(text);
    if (day !== -1) return '周' + '日一二三四五六'[day];
    var date = text.match(/^([A-Z][a-z]{2}) (\d{1,2})$/);
    if (!date) return null;
    var month = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ').indexOf(date[1]);
    return month < 0 ? null : (month + 1) + ' 月 ' + date[2] + ' 日';
  }

  function translateNavigationText(node) {
    var el = node.parentElement;
    if (!el) return false;
    var edit = textEdits.get(node);
    if (el.tagName === 'SPAN' && el.getAttribute('data-testid') === 'conversation-snooze-badge' &&
        el.classList.contains('tabular-nums')) {
      var row = el.closest('[data-testid="conversation-row-sidebar"]');
      var badge = row && getElementTranslationMode(row.parentElement) === 2 &&
        !el.closest('a, [contenteditable], [data-markdown-root], .prose, [data-testid="user-input-step"]') &&
        snoozeBadge(readOriginalText(node));
      if (badge) writeLocalizedText(node, badge, 'snooze');
      else restoreLocalizedText(node);
      return true;
    }
    if (edit?.scope === 'snooze') restoreLocalizedText(node);
    if (el.tagName === 'SPAN' && el.childNodes.length === 1 &&
        el.classList.contains('text-sm') && el.classList.contains('text-foreground') &&
        el.classList.contains('opacity-60') && el.classList.contains('shrink-0')) {
      var offlineRow = el.closest('[data-testid="conversation-row-sidebar"]');
      if (offlineRow && getElementTranslationMode(offlineRow.parentElement) === 2 &&
          !el.closest('a, [contenteditable], [data-markdown-root], .prose, [data-testid="user-input-step"]') &&
          readOriginalText(node) === 'Offline') {
        writeLocalizedText(node, '离线', 'sidebar-offline');
        return true;
      }
    }
    if (edit?.scope === 'sidebar-offline') restoreLocalizedText(node);
    if (!appsTitle) return false;
    var source = edit?.scope === 'navigation' ? readOriginalText(node) : node.nodeValue;
    var value;
    if (source === 'This computer' || source === '· This computer') {
      if (el.matches('span.flex.text-muted-foreground.select-none.text-left.text-sm > span.flex-1.min-w-0.truncate:last-child')) {
        var row = el.closest('[data-testid="conversation-row-sidebar"][data-subtext][data-cascade-id]');
        if (row && el.childNodes.length === 1 && getElementTranslationMode(row.parentElement) === 2 &&
            !el.closest('[contenteditable], [data-markdown-root], .prose, [data-testid="user-input-step"]') &&
            !row.dispatchEvent(new root.CustomEvent('agy-localization-local-machine', { cancelable: true }))) {
          value = source.replace('This computer', exactDict['This computer']);
        }
        // A remote device with the same label must stay in its original language.
        if (row && !value) { restoreLocalizedText(node); return true; }
      }
    } else if (source === appsTitle[0]) {
      if (el.parentElement?.matches(appsLink) && dashboardEntry(el) === el.parentElement) {
        value = appsTitle[1];
      } else if (doc.location.pathname === appsPath &&
          el.matches('[data-testid="plugin-view-title-bar"] [data-testid="plugin-view-title-bar-title"]') &&
          getElementTranslationMode(el.parentElement) === 2) {
        value = appsTitle[1];
      } else {
        var tip = el.closest('[role="tooltip"][id]');
        var link = tip && doc.querySelector(appsLink);
        if (tip && link && tip.id === link.getAttribute('aria-describedby') &&
            getElementTranslationMode(tip) === 2 && dashboardEntry(link) === link) value = appsTitle[1];
      }
    } else if (source === 'Apps - Antigravity' && el.tagName === 'TITLE' && el.parentElement === doc.head &&
        doc.location.pathname === appsPath) value = appsTitle[1] + ' - Antigravity';
    if (value) writeLocalizedText(node, value, 'navigation');
    else if (edit?.scope === 'navigation') restoreLocalizedText(node);
    else return false;
    return true;
  }

  // Both Markdown renderers use the same strip layout. Captions, links and
  // filenames are authored content, even when the caption ends in "2 more".
  function mediaStrip(el) {
    return el.closest('.md-image-strip[data-layout][data-testid="image-strip"], .md-image-strip[data-layout][data-testid="media-link-preview-strip"]');
  }

  function translateMoreMedia(node) {
    var el = node.parentElement;
    if (el?.tagName !== 'BUTTON' || el.getAttribute('data-testid') !== 'compact-media-show-more' ||
        !mediaStrip(el) || !canTranslateEmbeddedUi(el, 'media')) return false;
    var source = readOriginalText(node);
    if (!/^Show [\d,]+ more$/.test(source)) return false;
    writeLocalizedText(node, translateSingleUnit(source), 'media');
    return true;
  }

  function translateMediaTile(el, preview) {
    if (!el.matches('button[data-media-kind], a[data-media-kind]')) return false;
    var strip = mediaStrip(el);
    if (strip?.getAttribute('data-testid') !== (preview ? 'media-link-preview-strip' : 'image-strip') ||
        !canTranslateEmbeddedUi(el, 'media')) return false;
    var label = readOriginalAriaLabel(el);
    if (!label) return false;
    var match = label.match(/^Open (image|video)( preview)? (\d+) of (\d+)(?:, (.+))?$/s);
    var localized;
    if (match && !!match[2] === preview && match[1] === el.getAttribute('data-media-kind')) {
      var unit = match[1] === 'image' ? '张' : '个';
      localized = '打开第 ' + match[3] + ' ' + unit + (unit === '张' ? '图片' : '视频') +
        (preview ? '预览' : '') + '（共 ' + match[4] + ' ' + unit + '）';
      var caption = match[5] || '';
      var extra = caption.match(/(?:^|, )(\d+) more$/);
      if (extra && el.querySelector(':scope > span.absolute.inset-0.font-semibold')?.textContent === '+' + extra[1]) {
        caption = caption.slice(0, extra.index);
      } else extra = null;
      if (caption) localized += '，' + caption;
      if (extra) localized += '，另有 ' + extra[1] + ' 项';
    } else if (/^(?:Resume environment to load |Resuming environment to load |Retry loading )/.test(label)) {
      localized = label.startsWith('Retry loading ') && label !== 'Retry loading media' ?
        '重新加载 ' + label.slice(14) : translateSingleUnit(label);
    }
    if (!localized) return false;
    writeLocalizedAttribute(el, 'aria-label', localized);
    return true;
  }

  // The title bar owns only the prefix. A resource called "Project: Settings"
  // can also supply the entire label, so compare the visible name verbatim.
  function translateBreadcrumbLabel(el) {
    if (!el.matches('nav > ol > li > a[href], nav > ol > li > span[role="button"]') ||
        getElementTranslationMode(el.parentElement) !== 2) return false;
    var label = readOriginalAriaLabel(el);
    var match = label?.match(/^(Project|Workspace|Conversation): ([\s\S]+)$/);
    if (!match || match[2] !== el.textContent) return false;
    writeLocalizedAttribute(el, 'aria-label', exactDict[match[1]] + '：' + match[2]);
    return true;
  }

  // Recheck the owner before using the attribute cache. The marketplace can
  // reuse the same button while changing only the card's data-card-name.
  function translateScopedActionLabel(el) {
    if (el.tagName !== 'BUTTON' && el.tagName !== 'NAV') return false;
    var label = readOriginalAriaLabel(el);
    var testId = el.getAttribute('data-testid');
    var translated;
    if (testId === 'folder-trust-btn' && el.tagName === 'BUTTON' && label?.startsWith('Trust ')) {
      translated = '信任 ' + label.slice('Trust '.length);
    } else if (testId === 'folder-untrust-btn' && el.tagName === 'BUTTON' && label?.startsWith('Untrust ')) {
      translated = '取消信任 ' + label.slice('Untrust '.length);
    } else if (testId === 'plugin-theme-apply' && el.tagName === 'BUTTON' && label) {
      var themePrefixes = [
        ['Add & apply ', '添加并应用 '],
        ['Enable & apply ', '启用并应用 '],
        ['Applied ', '已应用 '],
        ['Apply ', '应用 '],
        ['Adding ', '正在添加 '],
        ['Enabling ', '正在启用 ']
      ];
      for (var ti = 0; ti < themePrefixes.length; ti++) {
        if (label.startsWith(themePrefixes[ti][0])) {
          translated = themePrefixes[ti][1] + label.slice(themePrefixes[ti][0].length);
          break;
        }
      }
      if (!translated) return false;
    } else if (el.tagName === 'BUTTON' && label === 'Pinned Actions') {
      if (el.closest('[data-testid="pinned-section-header"]')) translated = '置顶会话操作';
    } else if (el.tagName === 'BUTTON' && label?.startsWith('Install ')) {
      var card = el.closest('[data-testid="customization-card"][data-card-name]');
      var name = card?.getAttribute('data-card-name');
      if (name && label === 'Install ' + name) translated = '安装 ' + name;
      else if (!card) {
        // "Install Update" is also an unrelated, fixed app command.
        if (el.getAttribute('aria-label') !== '安装 ' + label.slice('Install '.length)) return false;
        translated = translateSingleUnit(label);
      }
    } else if (el.tagName === 'NAV' && label === 'Breadcrumb') {
      if (el.querySelector('ol > li > [data-testid="breadcrumb-segment"]')) translated = '导航路径';
    } else return false;
    writeLocalizedAttribute(el, 'aria-label', translated || label);
    return true;
  }

  var externalMediaActionLabels = {
    'Click to load image': '点击加载图片',
    'Click to load video': '点击加载视频',
    'Click to load audio': '点击加载音频',
    'Click to load': '点击加载'
  };

  function isPlannerMarkdownUi(el) {
    return !!el?.closest('[data-testid="planner-response-text"]') &&
      !!el.closest('[data-markdown-root]') &&
      canTranslateEmbeddedUi(el, 'external-media');
  }

  function isMarkdownTableModalHeader(el) {
    var modal = el?.closest('[data-testid="markdown-table-modal"]');
    if (!modal || el.closest('[data-testid="markdown-table-modal-scroll"]')) return false;
    return !!el.closest('[data-testid="markdown-table-modal"] > div.border-b') &&
      canTranslateEmbeddedUi(el, 'external-media');
  }

  function translateExternalMediaLabel(label) {
    if (!label) return null;
    var match = label.match(/^Click to load (video |audio )?from (.+?)( — "[\s\S]*")?$/);
    if (!match) return null;
    var kind = match[1] === 'video ' ? '视频' : match[1] === 'audio ' ? '音频' : '';
    return '点击从 ' + match[2] + ' 加载' + kind + (match[3] || '');
  }

  function translateEmbeddedMediaControl(el, testId) {
    if (testId === 'external-image-placeholder' && el.tagName === 'BUTTON' && isPlannerMarkdownUi(el)) {
      var extLabel = translateExternalMediaLabel(readOriginalAriaLabel(el));
      if (extLabel) {
        writeLocalizedAttribute(el, 'aria-label', extLabel);
        return true;
      }
      return false;
    }
    if (testId === 'code-block-preview-toggle' && isPlannerMarkdownUi(el)) {
      if (readOriginalAriaLabel(el) === 'Markdown view mode') {
        writeLocalizedAttribute(el, 'aria-label', exactDict['Markdown view mode'] || 'Markdown 视图模式');
        return true;
      }
      return false;
    }
    if ((testId === 'markdown-table-modal-copy' || testId === 'markdown-table-modal-close') &&
        isMarkdownTableModalHeader(el)) {
      var modalLabel = readOriginalAriaLabel(el);
      var modalTrans = exactDict[modalLabel];
      if (modalTrans) {
        writeLocalizedAttribute(el, 'aria-label', modalTrans);
        return true;
      }
    }
    return false;
  }

  function translateEmbeddedMediaText(node) {
    var el = node.parentElement;
    if (!el) return false;
    var source = readOriginalText(node);
    var button = el.closest('button[data-testid="external-image-placeholder"]');
    if (button && Object.hasOwn(externalMediaActionLabels, source) &&
        !el.matches('bdi, [dir="auto"]') && isPlannerMarkdownUi(el)) {
      writeLocalizedText(node, externalMediaActionLabels[source], 'external-media');
      return true;
    }
    if ((source === 'Preview' && el.closest('[data-testid="code-block-preview-button"]')) ||
        (source === 'Raw' && el.closest('[data-testid="code-block-raw-button"]'))) {
      if (isPlannerMarkdownUi(el)) {
        writeLocalizedText(node, exactDict[source], 'external-media');
        return true;
      }
      return false;
    }
    if (source === 'Table' && el.tagName === 'SPAN' &&
        el.parentElement?.matches('[data-testid="markdown-table-modal"] > div.border-b') &&
        isMarkdownTableModalHeader(el)) {
      writeLocalizedText(node, '表格', 'external-media');
      return true;
    }
    return false;
  }

  // The Lexical composer and its screen-reader description are siblings.
  // Localize only their labels, keeping the editable subtree protected.
  function isMessageInput(el) {
    return el.matches('[contenteditable="true"][data-lexical-editor="true"].cursor-text.leading-6') &&
      el.matches('[role="combobox"][aria-autocomplete="list"], [role="textbox"]') && readOriginalAriaLabel(el) === 'Message input' &&
      getElementTranslationMode(el.parentElement) === 2;
  }

  function translateProtectedControl(el) {
    var testId = el.getAttribute('data-testid');
    if (testId === 'breadcrumb-segment') return translateBreadcrumbLabel(el);
    if (testId === 'image-strip-tile' || testId === 'media-link-preview-tile') {
      return translateMediaTile(el, testId === 'media-link-preview-tile');
    }
    if (testId === 'external-image-placeholder') sourceContainers.add(el);
    if (translateEmbeddedMediaControl(el, testId)) return true;
    if (translateDashboardControl(el, testId)) return true;
    if (testId === 'plugin-suggestion-card' || testId === 'plugin-suggestion-card-unavailable' ||
        testId === 'chat-automation-card') sourceContainers.add(el);
    var automation = automationControl(el);
    if (automation) {
      writeLocalizedAttribute(el, 'aria-label', automation);
      return true;
    }
    if (translateSideQuestionOriginAttributes(el) || translateSuggestionAttributes(el)) return true;
    var translated;
    if (el.tagName === 'BUTTON' && el.parentElement?.getAttribute('data-testid') === 'queued-decorators' &&
        el.closest('[data-testid="user-input-step"]') && !el.closest('[data-markdown-root], .prose, [contenteditable="true"]')) {
      translated = queuedCancelLabel(readOriginalAriaLabel(el));
    } else if (el.hasAttribute('data-lexical-editor') && el.matches('[role="textbox"], [role="combobox"]')) {
      var label = readOriginalAriaLabel(el);
      var composer = el.closest('[data-testid="subagent-tab-composer"], [data-testid="side-question-tab-composer"]');
      if (isMessageInput(el)) translated = '消息输入框';
      else if (composer && getElementTranslationMode(composer) === 2) {
        if (composer.getAttribute('data-testid') === 'subagent-tab-composer') {
          if (label === 'Message subagent') translated = '向子智能体发送消息';
          else if (label?.startsWith('Message ')) translated = '向 ' + label.slice(8) + ' 发送消息';
        } else if (label === 'Side question message') translated = '旁路提问消息';
        else if (label === 'Ask a side question') translated = '发起旁路提问';
      }
    }
    if (!translated) return false;
    writeLocalizedAttribute(el, 'aria-label', translated);
    return true;
  }

  function translateLocalEnvironmentLabel(node) {
    var el = node.parentElement;
    var edit = textEdits.get(node);
    if (el?.tagName === 'SPAN' && el.classList.contains('truncate') && el.childNodes.length === 1) {
      var source = readOriginalText(node);
      if (source === 'This computer') {
        var isLocalOption = !!el.closest('[data-testid="customizations-environment-option-local"]');
        var switcherBtn = el.parentElement?.matches('[data-testid="customizations-environment-switcher"]')
          ? el.parentElement : null;
        var isOnlineLocalBtn = switcherBtn &&
          !switcherBtn.querySelector(':scope > span:not(.truncate)') &&
          !(readOriginalAriaLabel(switcherBtn) || '').endsWith(' (Offline)');
        if (isLocalOption || isOnlineLocalBtn) {
          writeLocalizedText(node, exactDict['This computer'] || '此电脑', 'env-switcher');
          return true;
        }
      }
    }
    if (edit?.scope === 'env-switcher') {
      restoreLocalizedText(node);
      return true;
    }
    return false;
  }

  function translateProtectedText(node) {
    if (!translateUserMessageClock(node) && !translateResolvingLink(node) && !translateModelQuotaField(node) &&
        !translateSuggestionText(node) && !translateAutomationText(node) && !translateMoreMedia(node) &&
        !translateEmbeddedMediaText(node) && !translateLocalEnvironmentLabel(node) &&
        !translateOfficialPluginDescription(node.parentElement)) restoreLocalizedText(node);
  }

  function restoreProtectedSubtree(el) {
    if (!translateProtectedControl(el)) restoreLocalizedAttributes(el);
    var walker = doc.createTreeWalker(el, root.NodeFilter.SHOW_ELEMENT | root.NodeFilter.SHOW_TEXT);
    var node = walker.nextNode();
    while (node) {
      if (node.nodeType === 3) {
        if (!translateSideQuestionOriginText(node) && !translateNavigationText(node)) translateProtectedText(node);
      }
      else if (!translateProtectedControl(node)) restoreLocalizedAttributes(node);
      node = walker.nextNode();
    }
  }

  function readOriginalAttribute(el, attr) {
    var current = el.getAttribute(attr);
    var edit = attributeEdits.get(el)?.[attr];
    return edit && edit.localized === current ? edit.source : current;
  }

  function readOriginalAriaLabel(el) {
    return readOriginalAttribute(el, 'aria-label');
  }

  function getLocalizedModelSelectorLabel(el) {
    if (el.getAttribute('data-testid') !== 'model-selector-trigger' ||
        getElementTranslationMode(el.parentElement) !== 2) return null;
    var model = el.getAttribute('data-model-label');
    if (!model) return null;
    var source = readOriginalAriaLabel(el);
    var prefix = 'Select model, current: ' + model;
    var localized = '选择模型，当前：' + model;
    if (source === prefix) return localized;
    if (!source?.startsWith(prefix + '. ')) return null;
    var note = source.slice(prefix.length + 2);
    if (note !== 'Applies to /btw and messages sent after this turn' &&
        note !== 'Applies to messages sent after this turn') return null;
    var translatedNote = translateSingleUnit(note);
    return translatedNote ? localized + '。' + translatedNote : null;
  }

  // 扫描轮次 ID，同一轮全量扫描中元素只处理一次
  var currentScanId = 0;

  function translateTextNode(node, parentMode) {
    if (!node || node.nodeType !== 3) return;
    if (translateSideQuestionOriginText(node) || translateNavigationText(node)) return;
    var parent = node.parentElement || node.parentNode;
    var mode = parentMode === undefined ? getElementTranslationMode(parent) : parentMode;
    if (parent && (mode !== 2 || parent.tagName === 'INPUT' || parent.tagName === 'TEXTAREA')) {
      if (mode === 0) translateProtectedText(node);
      else restoreLocalizedText(node);
      return;
    }
    if (parent.tagName === 'SPAN' && parent.classList.contains('font-medium') && parent.classList.contains('block') &&
        parent.closest('[class~="group/cost-tooltip"]')) {
      restoreLocalizedText(node);
      return;
    }
    // The title is a direct text node. The nested publisher badge is UI.
    if ((parent.tagName === 'A' || parent.tagName === 'SPAN') && parent.classList.contains('truncate') &&
        parent.closest('[data-testid="mcp-store-row"]')) {
      restoreLocalizedText(node);
      return;
    }
    if (translateSiteDataFragments(parent)) return;
    if (translateModelQuotaFragments(parent)) return;
    if (translateContextTokenCount(parent)) return;
    if (translateAgentDataDeletionFragments(parent)) return;
    var edit = textEdits.get(node);
    if (edit?.scope === 'site-data' || edit?.scope === 'model-quota' || edit?.scope === 'context-token-count' ||
        edit?.scope === 'agent-data-deletion') {
      restoreLocalizedText(node);
      edit = undefined;
    }
    if (edit?.scope === 'official-plugin-description') {
      restoreLocalizedText(node);
      return;
    }

    // React renders the fixed prefix, app name and diagnostic as separate
    // nodes. Translate the first node only, even on rescans and reparenting.
    var mcpStatus = getMcpAppStatusLabel(parent);
    if (mcpStatus && node !== parent.firstChild) {
      restoreLocalizedText(node);
      return;
    }

    var previous = node.previousSibling;
    // React renders the voice identifier separately from the translated button prefix.
    if (previous?.nodeType === 3 && parent.getAttribute('data-testid') === 'voice-picker-use' &&
        readOriginalText(previous) === 'Use ') {
      restoreLocalizedText(node);
      return;
    }
    // React emits the alias/path as a separate text node after the fixed SSH
    // prefix. Preserve it even when it matches a menu label such as "Open".
    if (previous && previous.nodeType === 3 && parent?.classList &&
        (parent.classList.contains('text-foreground') || parent.classList.contains('text-muted-foreground'))) {
      var prefix = (textEdits.get(previous)?.source || previous.nodeValue).trim();
      if ((prefix === "Couldn't connect to" && parent.closest('[data-testid="ssh-connect-error"]')) ||
          (prefix === 'No hosts in' && parent.closest('[data-testid="ssh-connect-dialog"]'))) {
        restoreLocalizedText(node);
        return;
      }
    }

    var original = node.nodeValue;
    if (!original) return;

    // These values can move between a permission picker and another select.
    // Re-evaluate the renderer's source even if the visible value is cached.
    var source = edit?.localized === original ? edit.source : original;
    var disabledPreset = source.endsWith(adminDisabledSuffix);
    var preset = disabledPreset ? source.slice(0, -adminDisabledSuffix.length) : source;
    if (!mcpStatus && Object.hasOwn(permissionPresets, preset) && isPermissionPresetLabel(parent, preset)) {
      writeLocalizedText(node, permissionPresets[preset].label + (disabledPreset ? '（管理员已禁用）' : ''), 'permission-preset');
      return;
    }
    if (edit?.scope === 'permission-preset') {
      restoreLocalizedText(node);
      original = node.nodeValue;
    }

    // 如果节点已标记原始文本且未变化，直接 O(1) 瞬时退出
    if (node._agyOriginal === original) return;

    var trimmed = original.trim();
    if (!trimmed) {
      // 对纯空白节点补充否定标记，二次扫描直接 O(1) 退出，避免重复调用 trim()
      node._agyOriginal = original;
      return;
    }

    if (trimmed === '.' && node.previousSibling && /[\u4e00-\u9fa5]/.test(node.previousSibling.textContent || '')) {
      writeLocalizedText(node, original.replace('.', '。'));
      return;
    }

    var translated = mcpStatus
      ? (trimmed === mcpStatus[0] ? mcpStatus[1] : null)
      : translateUiText(trimmed, parent);
    if (translated !== null && translated !== trimmed) {
      var leadingSpace = original.match(/^\s*/)[0];
      var trailingSpace = original.match(/\s*$/)[0];
      // 盘古之白排版优化：若前一个兄弟节点以英数结尾且当前译文以汉字开头，自动补齐规范空格
      if (!leadingSpace && node.previousSibling) {
        var prevText = (node.previousSibling.textContent || '').trim();
        if (/[a-zA-Z0-9]$/.test(prevText) && /^[\u4e00-\u9fa5]/.test(translated)) {
          leadingSpace = ' ';
        }
      }
      writeLocalizedText(node, leadingSpace + translated + trailingSpace);
    } else {
      // 关键性能优化：补充 DOM 否定标记，未命中时记录原始文本，二次扫描直接 O(1) 退出
      node._agyOriginal = original;
    }
  }

  // 深度穿透获取首个纯文本子节点（单例通用穿透辅助，避免在热路径循环中重复创建闭包分配）
  function getFirstDirectTextNode(n) {
    var cur = n;
    while (cur) {
      if (cur.nodeType === 3) return cur;
      if (cur.nodeType === 1 && cur.childNodes.length === 1) {
        cur = cur.firstChild;
      } else {
        break;
      }
    }
    return null;
  }



  function translateElement(el, scanId, work) {
    if (!el || el.nodeType !== 1) return;
    if (scanId && el._agyScanId === scanId) return;
    var translationMode = getElementTranslationMode(el);
    if (translationMode === 0) {
      if (translateOfficialPluginDescription(el)) return;
      var modelSelectorLabel = getLocalizedModelSelectorLabel(el);
      if (work) {
        if (!modelSelectorLabel && !translateProtectedControl(el)) restoreLocalizedAttributes(el);
        appendChildren(el, work);
      } else restoreProtectedSubtree(el);
      if (modelSelectorLabel) writeLocalizedAttribute(el, 'aria-label', modelSelectorLabel);
      return;
    }
    var translateOwnContent = translationMode === 2;
    var sideQuestionOrigin = translateSideQuestionOriginAttributes(el);
    if ((!translateOwnContent && !sideQuestionOrigin) || attributeEdits.get(el)?.title?.officialPluginDescription) restoreLocalizedAttributes(el);

    // 同一轮扫描中，已处理的元素跳过
    if (scanId) el._agyScanId = scanId;

    // 复合组件自愈：处理特定 JSX 碎片化 Alert（如 plan-command-fyi-alert）
    if (translateOwnContent && el.getAttribute && el.getAttribute('data-testid') === 'plan-command-fyi-alert') {
      var alertSpan = el.querySelector ? el.querySelector('span') : null;
      if (alertSpan && getElementTranslationMode(alertSpan) === 2) {
        var alertChild = alertSpan.firstChild;
        while (alertChild) {
          if (alertChild.nodeType === 3 && alertChild.nodeValue && alertChild.nodeValue.trim() === 'Type') {
            writeLocalizedText(alertChild, alertChild.nodeValue.replace('Type', '输入'));
          }
          alertChild = alertChild.nextSibling;
        }
      }
    }

    var testId = el.getAttribute('data-testid');
    // 翻译属性
    for (var i = 0; translateOwnContent && i < TRANSLATABLE_ATTRS.length; i++) {
      var attr = TRANSLATABLE_ATTRS[i];
      if (el.hasAttribute && el.hasAttribute(attr)) {
        var val = el.getAttribute(attr);
        if (val) {
          if (attr === 'aria-label' && translateScopedActionLabel(el)) continue;
          // 检查是否已翻译过此属性
          var markKey = MARK_ATTR + '_' + attr;
          if (el[markKey] === val) continue;

          var trans = (attr === 'aria-label' && val.startsWith('Agent permissions preset') ? translatePresetAccessibility(val, el) : null) ??
            (attr === 'title' && val.startsWith('Waiting on ') ? translateQueuedStatus(val, el.getAttribute('data-testid')) : null) ??
            (attr === 'aria-label' ? translateBrowserAndContextAccessibility(val, el) : null) ??
            translateMarketplaceCategory(val, el) ?? translateFeaturedAttribute(val, attr, el) ?? translateSingleUnit(val);
          if (attr === 'aria-label' && /^(?:unavailable-)?credential-(?:rotate|delete)-/.test(testId)) {
            trans = val.replace(/^Configure (.+)$/, '配置 $1').replace(/^Replace (.+)$/, '替换 $1').replace(/^Delete (.+)$/, '删除 $1');
          } else if (testId === 'computer-live-window-tab' && el.getAttribute('role') === 'tab') {
            trans = attr === 'aria-label' ? val.replace(/^(.+), live$/, '$1，实时').replace(/^(.+), completed$/, '$1，已完成') : null;
          } else if (testId === 'computer-live-window-tab-dismiss' && val.startsWith('Dismiss ')) {
            trans = '关闭 ' + val.slice(8);
          } else if (attr === 'aria-label' && val.startsWith('Cost summary: ') && el.matches('button[data-tooltip-id]')) {
            var summary = costSummary(val.slice(14));
            trans = summary ? '费用摘要：' + summary : null;
          } else if (attr === 'aria-label' && el.tagName === 'BUTTON' && /^(Updating|Retry updating|Update|Review setup for) /.test(val) &&
              el.closest(pluginUpdateRow)) {
            var plugin = el.closest(pluginUpdateRow).getAttribute('data-plugin-name');
            trans = val === 'Updating ' + plugin ? '正在更新 ' + plugin :
              val === 'Retry updating ' + plugin ? '重试更新 ' + plugin :
              val === 'Update ' + plugin ? '更新 ' + plugin :
              val === 'Review setup for ' + plugin ? '审查 ' + plugin + ' 的设置' : null;
          } else if (attr === 'placeholder' && val === 'Value' && el.closest('[data-testid="custom-mcp-server-form"]')) {
            trans = '值';
          } else if (attr === 'aria-label' && /^(?:Remove header|Header) \d+/.test(val) &&
              el.closest('[data-testid="custom-mcp-server-form"]')) {
            trans = val.replace(/^Header (\d+) name$/, '第 $1 个请求头的名称')
              .replace(/^Header (\d+) value$/, '第 $1 个请求头的值').replace(/^Remove header (\d+)$/, '移除第 $1 个请求头');
          } else if (attr === 'aria-label' && testId?.startsWith('rc-unpair-') && el.closest('[data-testid^="rc-device-row-"]')) {
            trans = val.replace(/^Unpair (.+ \(.+\))$/, '取消与 $1 的配对');
          } else if ((attr === 'placeholder' && testId === 'gemini-api-key-input' && val !== 'Enter API key') ||
              (attr === 'aria-label' && testId === 'computer-live-viewport-frame')) {
            trans = null;
          } else if (attr === 'title' && val === 'New Side Question' && isSideQuestionDraftTitle(el)) {
            trans = '新建旁路提问';
          } else if ((attr === 'title' || attr === 'aria-label') && isToolSummary(val, el)) {
            trans = translateToolSummary(val);
          } else if (attr === 'aria-label' && el.getAttribute('data-testid') === 'progress-updates-collapsible') {
            trans = translateUiText(val, el);
          } else if (attr === 'aria-label' && el.getAttribute('data-testid') === 'step-plan-chip') {
            trans = translateStepPlan(val);
          } else if (attr === 'aria-label' && testId === 'side-panel-tab-audio-toggle') {
            trans = val.replace(/^(Mute|Unmute) (.+)$/s, function (_, action, title) {
              return action === 'Mute' ? '将标签页“' + title + '”静音' : '取消标签页“' + title + '”的静音';
            });
          } else if (attr === 'aria-label' && el.tagName === 'BUTTON' &&
              el.parentElement?.getAttribute('data-testid') === 'queued-decorators') {
            trans = queuedCancelLabel(val);
          } else if (attr === 'aria-label' && testId === 'conversation-navigator-group') {
            trans = translateNavigatorTurnCount(val);
          } else if (attr === 'aria-label' &&
              (testId === 'conversation-navigator-turn' || testId === 'conversation-navigator-card')) {
            var turnPosition = val.match(/^(Turn|Go to turn) (\d+ of \d+)$/);
            var positionLabel = turnPosition && translateSingleUnit(turnPosition[2]);
            if (positionLabel) trans = (turnPosition[1] === 'Turn' ? '' : '跳转到') + positionLabel;
          } else if (attr === 'aria-label' && testId?.startsWith('voice-picker-') &&
              el.closest('[data-testid="voice-picker"]')) {
            if ((testId === 'voice-picker-prev' && val === 'Previous voice') ||
                (testId === 'voice-picker-next' && val === 'Next voice')) trans = voicePickerLabels[val];
            if (testId.startsWith('voice-picker-dot-')) {
              var voicePosition = val.match(/^(.+), voice (\d+) of (\d+)$/);
              if (voicePosition) trans = voicePosition[1] + '，第 ' + voicePosition[2] + ' 个语音，共 ' + voicePosition[3] + ' 个';
            }
          } else if (attr === 'placeholder' && val === '(tell the agent what to do instead)' && isPermissionWriteIn(el)) {
            trans = '（告诉智能体改做什么）';
          } else if (attr === 'title' && el.getAttribute('data-testid') === 'permission-trigger-command') {
            trans = val;
          } else if (attr === 'title' && el.getAttribute('data-testid') === 'artifact-row' && el.matches(newTabItemRows)) {
            trans = val;
          } else if (attr === 'aria-label' && /^(?:Retry loading sign-in for|Reconnect|Disconnect|Connect) /.test(val)) {
            trans = translatePluginConnectionAccessibility(val, el) ?? trans;
          } else if (attr === 'aria-label' && el.getAttribute('data-testid') === 'cloud-trigger-credential-warning') {
            trans = translateAutomationCredentialExpiry(val) ?? trans;
          } else if (attr === 'title' && el.getAttribute('data-agy-badge') === 'redacted') {
            var reason = el.getAttribute('data-agy-redact-reason');
            if (reason && val === 'Hidden by policy (' + reason + ').') trans = '已按策略隐藏（' + reason + '）。';
          } else if ((attr === 'title' || attr === 'aria-label') &&
              el.getAttribute('data-testid') === 'aux-pane-floating-composer-status') {
            var restoreSplit = ' — restore split view';
            var statusKind = el.getAttribute('data-status-kind');
            trans = attr === 'aria-label' && val.endsWith(restoreSplit)
              ? translateFloatingComposerStatus(val.slice(0, -restoreSplit.length), statusKind) + '，' + translateSingleUnit('Restore split view')
              : translateFloatingComposerStatus(val, statusKind);
          } else if (attr === 'title' && el.getAttribute('data-testid') === 'webview-download-open') {
            trans = val;
          } else if (attr === 'aria-label' && (/^webview-download-/.test(el.getAttribute('data-testid') || '') ||
              val.endsWith(' download progress'))) {
            trans = translateDownloadAccessibility(val, el) ?? trans;
          } else if (attr === 'aria-label' && val.endsWith('. View site information') &&
              el.getAttribute('data-testid') === 'url-security-indicator') {
            var siteInfoLabel = translateSingleUnit('View site information');
            var status = val.slice(0, -'. View site information'.length);
            if (siteInfoLabel) trans = (Object.hasOwn(exactDict, status) ? exactDict[status] : status) + '。' + siteInfoLabel;
          } else if (attr === 'aria-label' && val.startsWith('Reset ') && val.endsWith(' to default') &&
              el.closest('[data-testid^="shortcut-row-"]')) {
            var shortcutAction = translateSingleUnit(val.slice('Reset '.length, -' to default'.length));
            if (shortcutAction) trans = '将' + shortcutAction + '恢复为默认设置';
          } else if (attr === 'placeholder' && el.tagName === 'TEXTAREA' && val.startsWith('example:\n') &&
              el.closest('[data-testid="command-setup-script-input"]')) {
            trans = '示例：\n' + val.slice('example:\n'.length);
          } else if (attr === 'placeholder' && el.tagName === 'INPUT') {
            if (val === 'Search Hosts…' && el.parentElement?.getAttribute('data-testid') === 'project-selector-ssh-host-search') {
              trans = '搜索主机…';
            } else if (val === 'Search languages to add (e.g. English, Spanish, 中文, yue)...' &&
                el.getAttribute('data-testid') === 'dictation-languages-search-input') {
              trans = '搜索要添加的语言（例如 English、Spanish、中文、yue）…';
            }
          }
          if (trans !== null && trans !== val) {
            writeLocalizedAttribute(el, attr, trans);
          } else {
            // 关键性能优化：补充 DOM 否定标记，未命中时记录原属性值，二次扫描直接 O(1) 退出
            el[markKey] = val;
          }
        }
      }
    }

    // 遍历子节点
    // 联合文本自愈：如果元素直接子节点全为纯文本节点且数量 > 1（常见于 React 碎片化模板拆分，如 "All ", e, "s run as Flash."）
    if (translateOwnContent && translateSiteDataFragments(el)) return;
    if (translateOwnContent && translateModelQuotaFragments(el)) return;
    var first = el.firstChild;
    if (translateOwnContent && first && first.nextSibling) {
      var allText = true;
      var cur = first;
      while (cur) {
        if (cur.nodeType !== 3) {
          allText = false;
          break;
        }
        cur = cur.nextSibling;
      }
      if (allText && !isSplitTokenCounter(el)) {
        var combinedText = el.textContent;
        if (combinedText) {
          var combinedTrans = translateUiText(combinedText, el);
          if (combinedTrans !== null && combinedTrans !== combinedText) {
            writeLocalizedText(first, combinedTrans);
            var other = first.nextSibling;
            while (other) {
              writeLocalizedText(other, '');
              other = other.nextSibling;
            }
            return;
          }
        }
      }
    }

    if (work) {
      appendChildren(el, work);
      return;
    }
    var child = el.firstChild;
    while (child) {
      if (child.nodeType === 3) {
        translateTextNode(child, translationMode);
      } else if (child.nodeType === 1) {
        translateElement(child, scanId);
      }
      child = child.nextSibling;
    }
  }

  function appendChildren(el, work) {
    for (var child = el.lastChild; child; child = child.previousSibling) work.push(child);
  }

  // ============ Observer 与扫描调度 ============

  var observer = null;
  var observing = false;

  function disconnectObserver() {
    if (observer && observing) {
      // Preserve renderer writes queued before a synchronous scan disconnects the observer.
      recordMutations(observer.takeRecords());
      observer.disconnect();
      observing = false;
    }
  }

  function reconnectObserver() {
    if (observer && !observing && doc && doc.documentElement) {
      observer.observe(doc.documentElement, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: TRANSLATABLE_ATTRS.concat('data-model-label', 'class', 'data-quotable-inline', 'data-uri', 'data-testid',
          'contenteditable', 'data-lexical-editor', 'data-lexical-decorator', 'data-ag-localization-skip', 'data-card-name',
          'data-sidecar-id', 'data-plugin-name', 'data-notification-tag', 'data-layout', 'data-media-kind',
          appsTitle ? ['data-entry-key', 'data-sidecar-loopback', 'data-cascade-id',
            'data-subtext', 'aria-describedby', 'href'] : [])
      });
      observing = true;
    }
  }

  /**
   * 安全地翻译一组节点
   * 在翻译期间暂停 Observer，完成后重新连接
   */
  function safeTranslateNodes(nodes) {
    disconnectObserver();
    try {
      withScanContext(function () {
        for (var i = 0; i < nodes.length; i++) {
          var node = nodes[i];
          if (node.nodeType === 1) {
            translateElement(node);
          } else if (node.nodeType === 3) {
            translateTextNode(node);
          }
        }
      });
    } catch (e) {
      // 静默吞错，避免一个异常阻断整体
    }
    reconnectObserver();
  }

  /**
   * 安全地执行全量扫描
   */
  function safeFullScan() {
    if (!doc || !doc.documentElement) return;
    currentScanId++;
    disconnectObserver();
    try {
      withScanContext(function () { translateElement(doc.documentElement, currentScanId); });
    } catch (e) {}
    reconnectObserver();
  }

  // Background translation is time-sliced. Small changes in a foreground UI
  // surface can finish during observer delivery, before the browser paints.
  var pendingNodes = [];
  var observedDocumentPath = doc && doc.location ? doc.location.pathname : '';
  var pendingNodeSet = typeof Set !== 'undefined' ? new Set() : null;
  var scanJobs = [];
  // Menus and dialogs can mount in their own portal outside the settings panel.
  var foregroundSelector = '.settings-modal-container, [data-testid="model-selector-panel"], ' +
    '[data-testid="model-quota-panel"], [data-select-popup], [data-popover-popup], ' +
    '.agy-overlay[role="menu"], .agy-dialog[role="dialog"], [data-testid="voice-picker"], ' +
    '[data-testid="fast-pick-viewport"], [role="tooltip"].compact-tooltip';
  var pendingForeground = new Set();
  var foregroundJobs = [];
  var rafScheduled = false;

  function enqueueNode(node, foregroundMount) {
    if (!node || (node.nodeType !== 1 && node.nodeType !== 3)) return;
    if (foregroundMount) {
      pendingForeground.add(node);
      return;
    }
    var element = node.nodeType === 1 ? node : node.parentElement;
    var surface = element?.closest(foregroundSelector);
    if (surface) {
      if (!pendingForeground.has(surface)) pendingForeground.add(pendingForeground.size < 500 ? node : surface);
      return;
    }
    if (pendingNodeSet) {
      if (pendingNodeSet.has(node) || pendingNodeSet.has(doc.documentElement)) return;
    }
    if (pendingNodes.length >= 500) {
      // Coalesce an exceptional burst into a bounded, time-sliced document scan.
      // Never silently drop the tail and wait 15 seconds for translation.
      pendingNodes = [doc.documentElement];
      if (pendingNodeSet) { pendingNodeSet.clear(); pendingNodeSet.add(doc.documentElement); }
    } else {
      pendingNodes.push(node);
      if (pendingNodeSet) pendingNodeSet.add(node);
    }
  }

  function queueScanRoots(nodes, dedupe, jobs) {
    for (var i = nodes.length - 1; i >= 0; i--) {
      var node = nodes[i];
      if (!node.isConnected) continue;
      var ancestor = node.parentElement;
      while (ancestor && !dedupe?.has(ancestor)) ancestor = ancestor.parentElement;
      if (!ancestor) jobs.push(node);
    }
  }

  function runScanSlice(includeBackground, limit) {
    queueScanRoots(Array.from(pendingForeground), pendingForeground, foregroundJobs);
    pendingForeground.clear();
    if (includeBackground && !scanJobs.length && pendingNodes.length) {
      queueScanRoots(pendingNodes, pendingNodeSet, scanJobs);
      pendingNodes = [];
      pendingNodeSet?.clear();
    }
    withScanContext(function () {
      var clock = root.performance?.now ? function () { return root.performance.now(); } : Date.now;
      var deadline = clock() + 6;
      var processed = 0;
      while ((foregroundJobs.length || includeBackground && scanJobs.length) &&
          processed < limit && clock() < deadline) {
        var jobs = foregroundJobs.length ? foregroundJobs : scanJobs;
        var next = jobs.pop();
        processed++;
        if (!next.isConnected) continue;
        try {
          if (next.nodeType === 1) translateElement(next, undefined, jobs);
          else if (next.nodeType === 3) translateTextNode(next);
        } catch (e) { /* A transient bad node must not discard the remaining queue. */ }
      }
    });
  }

  function hasPendingTranslations() {
    return pendingNodes.length || scanJobs.length || pendingForeground.size || foregroundJobs.length;
  }

  function flushPendingNodes() {
    rafScheduled = false;
    if (!hasPendingTranslations()) return;
    disconnectObserver();
    try { runScanSlice(true, 200); }
    finally { reconnectObserver(); }
    if (hasPendingTranslations()) scheduleFlush();
  }

  function scheduleFlush() {
    if (!rafScheduled) {
      rafScheduled = true;
      if (root.requestAnimationFrame) {
        root.requestAnimationFrame(flushPendingNodes);
      } else {
        setTimeout(flushPendingNodes, 16);
      }
    }
  }

  function enqueuePermissionPresetDependents(el) {
    if (el?.tagName !== 'SPAN' && el?.tagName !== 'DIV') return;
    var optionBody = el.tagName === 'SPAN' && el.classList.contains('text-muted-foreground') ? el.parentElement : el;
    var optionLabel = optionBody?.firstElementChild;
    var option = optionBody?.parentElement;
    if (optionLabel?.classList.contains('truncate') && option?.classList.contains('agy-overlay-item') &&
        option.matches(permissionOptionSelector)) {
      enqueueNode(optionLabel);
    }

    // Settings labels and descriptions share a column next to the select.
    var column;
    var field = el;
    for (var depth = 0; field && depth < 3; field = field.parentElement, depth++) {
      if (field.tagName !== 'SPAN') continue;
      if (field.id.startsWith('dropdown-label-')) {
        column = field.parentElement?.parentElement;
        break;
      }
      if (field.id.startsWith('dropdown-description-')) {
        column = field.parentElement;
        break;
      }
    }
    if (!column && el.classList.contains('flex-1')) {
      field = el.querySelector(':scope > div > span[id^="dropdown-label-"]');
      if (field) column = el;
    }
    if (column?.classList.contains('flex-1')) {
      var labelId = field.id.replace(/^dropdown-description-/, 'dropdown-label-');
      column.nextElementSibling?.querySelectorAll('button.agy-select-trigger[aria-labelledby], select[aria-labelledby]').forEach(function (select) {
        if (select.getAttribute('aria-labelledby').split(' ')[0] === labelId) enqueueNode(select);
      });
    }
  }

  function recordMutations(mutations) {
    // A SPA route can reuse an unchanged breadcrumb node with a different role.
    if (doc.location.pathname !== observedDocumentPath) {
      observedDocumentPath = doc.location.pathname;
      if (appsTitle) doc.querySelectorAll('head title, [data-testid="plugin-view-title-bar-title"], [role="tooltip"]').forEach(el => enqueueNode(el));
      var breadcrumbs = doc.querySelectorAll('[data-testid="breadcrumb-segment"]');
      for (var bi = 0; bi < breadcrumbs.length; bi++) enqueueNode(breadcrumbs[bi]);
    }
    for (var i = 0; i < mutations.length; i++) {
      var mutation = mutations[i];
      if (appsTitle && mutation.type === 'attributes') {
        if (mutation.target.getAttribute('data-testid') === 'plugin-sidebar-item') {
          doc.querySelectorAll('[role="tooltip"]').forEach(el => enqueueNode(el));
        } else if (mutation.attributeName === 'href' || mutation.attributeName === 'aria-describedby') {
          continue;
        }
      }
      var owner = mutation.target.nodeType === 3 ? mutation.target.parentElement : mutation.target;
      // Even the nested card action is within eight elements of its owner.
      // Do not walk deep answer trees for unrelated mutations.
      for (var depth = 0; owner && depth < 8; depth++, owner = owner.parentElement) {
        if (sourceContainers.has(owner)) {
          enqueueNode(owner);
          break;
        }
      }
      if (mutation.type === 'childList') {
        enqueuePermissionPresetDependents(mutation.target);
        // The spinner can disappear without a write to the neighboring label.
        if (mutation.target.tagName === 'SPAN' || mutation.target.tagName === 'BDI') {
          var mention = mutation.target.closest(mentionSelector);
          if (mention) enqueueNode(mention);
        }
        var added = mutation.addedNodes;
        for (var j = 0; j < added.length; j++) {
          var child = added[j];
          if (child.nodeType === 1 && child.matches('.settings-modal-backdrop, [data-base-ui-portal]')) {
            var surface = child.querySelector(foregroundSelector);
            // A surface mounted as the first direct child gets reached first
            // through its wrapper. Putting both on the queue scans it twice.
            if (surface && child.firstElementChild === surface) {
              enqueueNode(child, true);
              continue;
            }
            if (surface) enqueueNode(surface);
          }
          enqueueNode(child);
        }
      } else if (mutation.type === 'characterData') {
        enqueuePermissionPresetDependents(mutation.target.parentElement);
        // Writes made while observing belong to the renderer, even when the value is unchanged.
        textEdits.delete(mutation.target);
        mutation.target._agyOriginal = undefined;
        enqueueNode(mutation.target);
      } else if (mutation.type === 'attributes') {
        if (mutation.attributeName === 'class' && !isFloatingComposerPreview(mutation.target)) {
          var pill = mutation.target.closest(mentionSelector);
          if (pill) enqueueNode(pill);
          if (!mutation.target.hasAttribute('data-quotable-inline')) continue;
        }
        var edits = attributeEdits.get(mutation.target);
        if (edits) delete edits[mutation.attributeName];
        mutation.target[MARK_ATTR + '_' + mutation.attributeName] = undefined;
        enqueueNode(mutation.target);
      }
    }
    if (hasPendingTranslations()) scheduleFlush();
  }

  function handleMutations(mutations) {
    recordMutations(mutations);
    if (!pendingForeground.size) return;
    disconnectObserver();
    try { runScanSlice(false, 320); }
    finally { reconnectObserver(); }
    if (hasPendingTranslations()) scheduleFlush();
  }

  function startObserver() {
    if (!doc || !doc.documentElement) return;

    // 首次全量扫描
    safeFullScan();

    var MutationObserverClass = root.MutationObserver || (typeof MutationObserver !== 'undefined' ? MutationObserver : null);
    if (MutationObserverClass) {
      observer = new MutationObserverClass(handleMutations);

      reconnectObserver();
    }

    // 低频保底扫描：彻底阻断 50~60Hz 无限自旋死循环，改为每 15 秒配合 requestIdleCallback 执行一次低频保底扫描
    var idleScanScheduled = false;
    function scheduleIdleScan() {
      if (idleScanScheduled) return;
      if (root.requestIdleCallback) {
        idleScanScheduled = true;
        root.requestIdleCallback(function () {
          idleScanScheduled = false;
          enqueueNode(doc.documentElement);
          scheduleFlush();
        }, { timeout: 5000 });
      } else {
        enqueueNode(doc.documentElement);
        scheduleFlush();
      }
    }
    setInterval(scheduleIdleScan, 15000);
  }

  function isFloatingElement(el) {
    if (!el || el.nodeType !== 1) return false;
    if (doc && (el === doc.body || el === doc.documentElement)) return false;
    if (el.id === 'workbench') return false;
    var cls = typeof el.className === 'string' ? el.className : '';
    if (cls && cls.indexOf('monaco-workbench') !== -1) return false;

    if (el.matches) {
      try {
        if (el.matches('[role="tooltip"], [role="menu"], [role="dialog"], [data-floating-ui-portal], [data-radix-popper-content-wrapper], .popover, .tooltip, .context-view, .monaco-hover')) {
          return true;
        }
      } catch (e) {}
    }
    var role = el.getAttribute ? el.getAttribute('role') : '';
    if (role === 'tooltip' || role === 'menu' || role === 'dialog') return true;
    if (el.hasAttribute && (el.hasAttribute('data-floating-ui-portal') || el.hasAttribute('data-radix-popper-content-wrapper'))) return true;
    if (cls) {
      if (cls.indexOf('popover') !== -1 || cls.indexOf('tooltip') !== -1 || cls.indexOf('context-view') !== -1 || cls.indexOf('monaco-hover') !== -1) {
        return true;
      }
    }
    return false;
  }

  function isWorkbenchOrRoot(el) {
    if (!el || el.nodeType !== 1) return true;
    if (doc && (el === doc.body || el === doc.documentElement)) return true;
    if (el.id === 'workbench') return true;
    var cls = typeof el.className === 'string' ? el.className : '';
    if (cls && cls.indexOf('monaco-workbench') !== -1) return true;
    return false;
  }

  if (doc) {
    if (doc.readyState === 'loading') {
      doc.addEventListener('DOMContentLoaded', startObserver);
    } else {
      startObserver();
    }

    // 全局悬浮气泡 (Hover Tooltips / Popovers) 快速反应拦截器
    // 专门防御光标移入时才动态挂载或改变属性的临时注释节点
    try {
      var lastHoverTime = 0;
      var hoverScanTimer = null;

      function scanFloatingContainers() {
        if (!doc || !doc.body) return;
        try {
          // 定向扫描顶层 Portal 容器、Tooltip、Popover 节点，门禁拦截非浮层元素，绝不遍历整棵 DOM 树
          var last = doc.body.lastElementChild;
          if (last && isFloatingElement(last)) {
            enqueueNode(last);
          }
          if (last && last.previousElementSibling && isFloatingElement(last.previousElementSibling)) {
            enqueueNode(last.previousElementSibling);
          }
          var tooltips = doc.querySelectorAll ? doc.querySelectorAll('[role="tooltip"], [role="menu"], [role="dialog"], [data-floating-ui-portal], [data-radix-popper-content-wrapper], .popover, .tooltip, .context-view, .monaco-hover') : null;
          if (tooltips && tooltips.length > 0) {
            for (var tIdx = 0; tIdx < tooltips.length; tIdx++) {
              enqueueNode(tooltips[tIdx]);
            }
          }
        } catch (e) {}
        scheduleFlush();
      }

      var onHoverAction = function (e) {
        // 120ms 节流阀：阻断高频事件风暴，杜绝掉帧卡顿
        var now = Date.now ? Date.now() : (+new Date());
        if (now - lastHoverTime < 120) return;
        lastHoverTime = now;

        var target = e.target;
        if (!target) return;
        try {
          if (target.nodeType === 1) {
            enqueueNode(target);
            // 严禁对 #workbench / body 根容器递归全树深搜，防止剧烈掉帧
            if (target.parentElement && !isWorkbenchOrRoot(target.parentElement)) {
              enqueueNode(target.parentElement);
            }
          }
        } catch (e) {}
        scheduleFlush();

        // 防抖延迟定向扫描浮动提示层（捕获动态延迟 50ms 挂载的气泡）
        if (hoverScanTimer) clearTimeout(hoverScanTimer);
        hoverScanTimer = setTimeout(function () {
          hoverScanTimer = null;
          scanFloatingContainers();
        }, 50);
      };

      doc.addEventListener('pointerenter', onHoverAction, { capture: true, passive: true });
      doc.addEventListener('contextmenu', onHoverAction, { capture: true, passive: true });
    } catch (e) {}
  }

  if (root) {
    root.__AGY_CREATE_ENGINE__ = createI18nEngine;
    root.__AGY_TRANSLATE_UNIT__ = translateSingleUnit;
    root.__AGY_TRANSLATE_EL__ = function (el) { safeTranslateNodes([el]); };
    root.__AGY_RUN_FULL_SCAN__ = safeFullScan;
    root.__AGY_CACHE__ = translationCache;
    root.__AGY_IS_FLOATING__ = isFloatingElement;
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));

