// After an extension update, show the release notes once on FACEIT.
(() => {
  if (globalThis.FACEIT_ABSOLUTE_PRELOAD_CHECK || window.top !== window) return;
  const namespace = (globalThis.FACEIT_ABSOLUTE ||= {});
  const SEEN_KEY = 'fesPatchNotesSeenVersion';
  const SHOW_DELAY_MS = 2500;
  const MAX_ITEMS = 4;
  let shown = false;

  const literal = (text) => namespace.i18n?.literal?.(text) ?? text;

  /**
   * Create an element with an optional class and text.
   *
   * @param {string} tag HTML tag to create.
   * @param {string} [className] CSS class to assign.
   * @param {string} [text] Text to show.
   * @returns {HTMLElement} Element.
   */
  function node(tag, className = '', text = '') {
    const element = document.createElement(tag);

    if (className) element.className = className;
    if (text) element.textContent = text;

    return element;
  }

  /**
   * Render one release-note item: regular text, highlighted words and popup links.
   *
   * @param {string} source Russian source item.
   * @param {(target: string) => void} open Opens the popup on a link target.
   * @returns {HTMLElement} List item.
   */
  function noteItem(source, open) {
    const item = node('li');

    for (const part of globalThis.FES_PATCH_NOTES.parse(literal(source))) {
      if (part.type === 'strong') item.append(node('strong', '', part.text));
      else if (part.type === 'link') {
        const link = /** @type {HTMLAnchorElement} */ (node('a', 'fes-patch-toast__link'));

        link.textContent = part.text;
        if (part.page) {
          link.href = globalThis.FES_PATCH_NOTES.pageUrl(
            part.page,
            namespace.i18n?.getCurrentLang?.()
          );
          link.target = '_blank';
          link.rel = 'noopener';
        } else {
          link.href = '#';
          link.addEventListener('click', (event) => {
            event.preventDefault();
            if (event.isTrusted) open(part.target);
          });
        }
        item.append(link);
      } else item.append(part.text);
    }

    return item;
  }

  /**
   * Remember that this version's notes were shown.
   *
   * @param {string} version Extension version.
   */
  function markSeen(version) {
    try {
      chrome.storage.local.set({ [SEEN_KEY]: version });
    } catch {
      // The extension context may be gone after another update.
    }
  }

  /**
   * Render the non-modal release-notes toast.
   *
   * @param {{version: string, items: string[]}} note Release notes.
   */
  function show(note) {
    const disabled = () => Boolean(namespace.runtimeConfig?.isDisabled('patchNotes'));

    // An update or reload during the delay orphans this script: chrome.runtime.id is gone
    // and extension calls throw "Extension context invalidated".
    if (!chrome.runtime?.id) return;
    // The remote config is read asynchronously; by now (after the delay) it is loaded.
    if (shown || disabled() || !document.body || document.querySelector('.fes-patch-toast')) return;
    shown = true;
    const toast = node('section', 'fes-patch-toast');
    const head = node('div', 'fes-patch-toast__head');
    const icon = /** @type {HTMLImageElement} */ (node('img', 'fes-patch-toast__icon'));
    const title = node('h2', 'fes-patch-toast__title');
    const close = /** @type {HTMLButtonElement} */ (node('button', 'fes-patch-toast__close', '×'));
    const list = node('ul', 'fes-patch-toast__items');
    const actions = node('div', 'fes-patch-toast__actions');
    const more = /** @type {HTMLButtonElement} */ (
      node('button', 'fes-patch-toast__more', literal('Все изменения'))
    );
    const status = node('p', 'fes-patch-toast__status');
    let returnFocus = null;
    const dismiss = () => {
      const hadFocus = toast.contains(document.activeElement);

      markSeen(note.version);
      toast.remove();
      // Return keyboard focus to where it was before it entered the notes.
      if (hadFocus && returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    };

    toast.setAttribute('role', 'region');
    toast.setAttribute('aria-labelledby', 'fes-patch-toast-title');
    icon.src = chrome.runtime.getURL('icons/icon128.png');
    icon.alt = '';
    title.id = 'fes-patch-toast-title';
    title.textContent = `${literal('FACEIT Absolute обновлён до')} v${note.version}`;
    close.type = 'button';
    close.setAttribute('aria-label', literal('Закрыть'));
    close.title = literal('Закрыть');
    close.addEventListener('click', dismiss);
    head.append(icon, title, close);
    list.append(...note.items.slice(0, MAX_ITEMS).map((item) => noteItem(item, open)));
    more.type = 'button';
    status.setAttribute('role', 'status');
    more.addEventListener('click', (event) => {
      if (event.isTrusted) open('info#patchNotes');
    });

    /**
     * Open the popup on one tab and setting.
     *
     * @param {string} target Popup link target.
     */
    function open(target) {
      const fail = () => {
        status.textContent = literal(
          'Откройте расширение через его значок в браузере и выберите «Информация»'
        );
      };

      more.disabled = true;
      try {
        chrome.runtime.sendMessage({ type: 'fesPatchNotesOpen', target }, (reply) => {
          more.disabled = false;
          if (chrome.runtime.lastError || reply?.ok !== true) fail();
          else dismiss();
        });
      } catch {
        // The extension was updated after the notes appeared.
        more.disabled = false;
        fail();
      }
    }
    toast.addEventListener('focusin', (event) => {
      const from = /** @type {HTMLElement|null} */ (event.relatedTarget);

      if (from && !toast.contains(from)) returnFocus = from;
    });
    toast.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') dismiss();
    });
    actions.append(more);
    toast.append(head, list, actions, status);
    document.body.append(toast);
    // A remote switch-off removes open notes without marking them seen.
    const unsubscribe = namespace.runtimeConfig?.subscribe?.(() => {
      if (!toast.isConnected) unsubscribe?.();
      else if (disabled()) {
        unsubscribe?.();
        toast.remove();
      }
    });

    // Closing the notes in one FACEIT tab closes them in the others too.
    chrome.storage.onChanged.addListener(function closeElsewhere(changes, area) {
      if (area !== 'local' || changes[SEEN_KEY]?.newValue !== note.version) return;
      chrome.storage.onChanged.removeListener(closeElsewhere);
      toast.remove();
    });
  }

  /** Show the notes for this version unless they were already seen. */
  function check() {
    const version = chrome.runtime.getManifest().version;
    const note = globalThis.FES_PATCH_NOTES?.forVersion(version);

    if (!note || namespace.runtimeConfig?.isDisabled('patchNotes')) return;
    chrome.storage.local.get([SEEN_KEY, 'extensionEnabled'], (stored) => {
      if (chrome.runtime.lastError) return;
      if (stored.extensionEnabled === false || stored[SEEN_KEY] === version) return;
      setTimeout(() => show(note), SHOW_DELAY_MS);
    });
  }

  try {
    if (document.readyState === 'loading')
      document.addEventListener('DOMContentLoaded', check, { once: true });
    else check();
  } catch {
    // Release notes must never affect the page or other features.
  }
})();
