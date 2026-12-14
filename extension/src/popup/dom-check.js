// Runs right before popup.js. Edge 3.0.0 popups ran their scripts while part of
// popup.html was absent, so popup.js stopped on the first missing control. When
// an anchor is missing: show a reopen notice, let popup.js skip its wiring and
// send one automatic report describing the document. Scripts that own a single
// section (audio library, match button text, settings search) guard their own root.
(() => {
  const helper = globalThis.FES_BACKGROUND_DIAGNOSTICS;
  const anchors = helper?.popupDomAnchors || [];
  const ownedBySectionScripts = new Set([
    'extensionLanguageSelect',
    'fesAudioPreview',
    'matchmakingButtonText',
    'settingsSearchInput',
  ]);
  const missing = anchors.filter((id) => !document.getElementById(id));

  if (!missing.length) return;
  globalThis.FES_POPUP_DOM_INCOMPLETE = missing.some((id) => !ownedBySectionScripts.has(id));
  const dom = {
    ready_state: document.readyState,
    // Content elements only: the popup's own <script> tags are body children too.
    body_children: [...(document.body?.children || [])].filter((node) => node.tagName !== 'SCRIPT')
      .length,
    html_kib: Math.ceil((document.documentElement?.outerHTML.length || 0) / 1024),
    missing,
  };

  if (globalThis.FES_POPUP_DOM_INCOMPLETE) {
    const notice = document.createElement('div');
    const text = document.createElement('span');

    notice.className = 'update-banner';
    notice.setAttribute('role', 'alert');
    text.className = 'update-banner__text';
    const label =
      'Окно расширения загрузилось не полностью. Закройте его и откройте снова. Если это повторяется, переустановите расширение.';

    text.textContent = globalThis.FES_POPUP_I18N?.literal(label) ?? label;
    notice.append(text);
    const host = document.querySelector('.popup-notices') || document.body;

    host?.prepend(notice);
  }
  try {
    // Gate on this read's own value rather than on diagnostics.js's earlier read
    // order; the worker rechecks the preference and consent before sending.
    chrome.storage.local.get('autoErrorReportsEnabled', (stored) => {
      const enabled =
        !chrome.runtime.lastError &&
        helper?.isAutomaticReportingEnabled(stored?.autoErrorReportsEnabled) === true;
      const report = helper?.createAutomaticProducer({
        enabled: () => enabled,
        emit: (payload) =>
          chrome.runtime.sendMessage({ type: 'fesAutomaticError', payload }, () => {
            void chrome.runtime.lastError;
          }),
      });

      report?.(
        'popup_dom_incomplete',
        'src/popup/dom-check.js',
        'src/popup/dom-check.js:1:1',
        'popup',
        dom
      );
    });
  } catch {
    // Reporting is optional; the notice above already informs the user.
  }
})();
