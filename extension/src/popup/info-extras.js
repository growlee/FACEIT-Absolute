// Information tab: own feedback history with administrator replies, and release notes.
(() => {
  const $ = (id) => document.getElementById(id);
  const ui = globalThis.FES_POPUP_I18N;
  const language = globalThis.FES_EXTENSION_LANGUAGE;
  const history = /** @type {HTMLDetailsElement|null} */ ($('feedbackHistory'));
  const list = $('feedbackHistoryItems');
  const status = $('feedbackHistoryStatus');
  const badge = $('feedbackHistoryBadge');
  const notesBody = $('patchNotesItems');
  const panel = document.querySelector('[data-panel="info"]');
  const SEEN_KEY = 'fesFeedbackRepliesSeenAt';
  // Set by the FACEIT release-notes toast: a popup tab and setting to show.
  const TARGET_KEY = 'fesPopupTarget';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let items = [];
  let loading = false;
  let loaded = false;
  let seenAt = '';
  let pendingTarget = '';
  // Set after the first history reply, successful or not.
  let historyChecked = false;
  // A hidden linked section falls back to a visible neighbour.
  const FALLBACK_IDS = { feedbackHistory: 'extensionFeedbackLabel' };

  /**
   * Format an ISO timestamp in the interface language.
   *
   * @param {string|null} value ISO timestamp.
   * @returns {string} Display date.
   */
  function dateText(value) {
    const time = Date.parse(value || '');

    if (!Number.isFinite(time)) return '';
    try {
      return new Intl.DateTimeFormat(language?.getLanguage?.() || 'ru', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(time));
    } catch {
      return new Date(time).toISOString().slice(0, 16).replace('T', ' ');
    }
  }

  /**
   * Create an element with optional class and text.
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
   * Latest administrator reply time.
   *
   * @returns {string} ISO timestamp or empty text.
   */
  function latestReply() {
    return items.reduce((latest, item) => {
      const at = item.reply?.replied_at || '';

      return at > latest ? at : latest;
    }, '');
  }

  /** Show the unread-reply badge and mark replies read while the list is open. */
  function syncBadge() {
    const latest = latestReply();

    if (history?.open && loaded && latest && latest > seenAt) {
      seenAt = latest;
      chrome.storage.local.set({ [SEEN_KEY]: latest });
    }
    if (badge) badge.hidden = !(latest && latest > seenAt);
  }

  /** Render the loaded feedback history. */
  function renderHistory() {
    if (!list) return;
    list.replaceChildren(
      ...items.map((item) => {
        const row = node('li', 'info-history__item');
        const head = node('div', 'info-history__head');
        let state = 'На рассмотрении';
        let stateKey = 'new';

        if (item.reply) [state, stateKey] = ['Есть ответ', 'reply'];
        else if (item.processed) [state, stateKey] = ['Просмотрено', 'processed'];
        const chip = node('span', 'info-history__state', ui.literal(state));

        chip.dataset.state = stateKey;
        head.append(node('time', 'info-history__time', dateText(item.created_at)), chip);
        const message = node('p', 'info-history__message', item.message || item.contact || '—');

        message.dataset.fesUserContent = '';
        row.append(head, message);
        if (item.reply) {
          const reply = node('div', 'info-history__reply');
          const text = node('p', 'info-history__reply-text', item.reply.text);

          text.dataset.fesUserContent = '';
          reply.append(
            node('strong', '', ui.literal('Ответ администрации')),
            text,
            node('time', 'info-history__time', dateText(item.reply.replied_at))
          );
          row.append(reply);
        }

        return row;
      })
    );
    list.hidden = items.length === 0;
    syncBadge();
  }

  /** Load the own feedback history; the section stays hidden while it is empty. */
  function loadHistory() {
    if (loading) return;
    loading = true;
    chrome.runtime.sendMessage({ type: 'fesExtensionFeedbackHistory' }, (response) => {
      loading = false;
      historyChecked = true;
      if (chrome.runtime.lastError || !response?.ok) {
        resumePendingTarget();

        return;
      }
      loaded = true;
      items = Array.isArray(response.data?.feedback) ? response.data.feedback : [];
      if (history) history.hidden = items.length === 0;
      if (status) status.textContent = '';
      renderHistory();
      resumePendingTarget();
    });
  }

  /** Follow a link that waited for the request history. */
  function resumePendingTarget() {
    const target = pendingTarget;

    pendingTarget = '';
    if (target) navigate(target);
  }

  /**
   * Show a popup tab and, when given, highlight one setting in it.
   *
   * @param {string} value Link target such as `maps#autoTeamChatMessageText`.
   */
  function navigate(value) {
    const parsed = globalThis.FES_PATCH_NOTES?.target(value);
    const tab = parsed && document.querySelector(`.tab[data-tab="${parsed.tab}"]`);

    if (!tab) return;
    const element = parsed.id ? document.getElementById(parsed.id) : null;

    // The request history appears only after it loads; wait for it once.
    if (parsed.id === 'feedbackHistory' && !historyChecked && element?.hidden) {
      /** @type {HTMLButtonElement} */ (tab).click();
      pendingTarget = value;
      loadHistory();

      return;
    }
    const shown =
      element?.closest('[hidden]') && FALLBACK_IDS[parsed.id]
        ? document.getElementById(FALLBACK_IDS[parsed.id])
        : element;

    if (!shown || !reveal(shown)) /** @type {HTMLButtonElement} */ (tab).click();
  }

  /**
   * Show the popup tab holding a setting, then scroll to, highlight and focus it.
   *
   * @param {Element} element Setting control, its row or a section summary.
   * @returns {boolean} Whether the setting is now shown.
   */
  function reveal(element) {
    const name = element.closest('[data-panel]')?.getAttribute('data-panel');
    const tab = name && document.querySelector(`.tab[data-tab="${name}"]`);

    if (!tab) return false;
    // Chromium drops a smooth scroll started in the same task as a tab switch.
    const sameTab = tab.classList.contains('is-active');

    /** @type {HTMLButtonElement} */ (tab).click();
    // A control of an unselected «Скрытие блоков» section selects that section.
    const section = element.closest('[role="tabpanel"][hidden]');

    if (section?.id)
      /** @type {HTMLElement|null} */ (
        document.querySelector(`[role="tab"][aria-controls="${section.id}"]`)
      )?.click();
    if (element.closest('[hidden]')) return false;
    for (let details = element.closest('details'); details; ) {
      details.open = true;
      details = details.parentElement?.closest('details') || null;
    }
    // A section summary is highlighted itself, not the whole opened section.
    const block = element.matches('summary')
      ? null
      : element.closest(
          '.hide-list__item, .range-row, .setting, .map-row, .visibility-chip, .customization-section'
        );
    const shown = /** @type {HTMLElement} */ (block || element);

    if (!shown.getClientRects().length) return false;
    shown.scrollIntoView({
      block: 'center',
      behavior: sameTab && !reducedMotion.matches ? 'smooth' : 'auto',
    });
    shown.classList.remove('fes-link-target');
    void shown.offsetWidth;
    shown.classList.add('fes-link-target');
    setTimeout(() => shown.classList.remove('fes-link-target'), 2000);
    const focusable = [element, ...shown.querySelectorAll('input, button, summary, select')].find(
      (candidate) =>
        candidate.matches?.('input, button, summary, select, textarea') &&
        !(/** @type {HTMLInputElement} */ (candidate).disabled) &&
        candidate.getClientRects().length
    );

    /** @type {HTMLElement|undefined} */ (focusable)?.focus({ preventScroll: true });

    return true;
  }

  /**
   * Render one release-note item: regular text, highlighted words and popup links.
   *
   * @param {string} source Russian source item.
   * @returns {HTMLLIElement} List item.
   */
  function noteItem(source) {
    const item = /** @type {HTMLLIElement} */ (node('li', 'info-patch-notes__item'));

    for (const part of globalThis.FES_PATCH_NOTES.parse(ui.literal(source))) {
      if (part.type === 'strong') item.append(node('strong', '', part.text));
      else if (part.type === 'link') {
        const link = /** @type {HTMLAnchorElement} */ (node('a', 'info-patch-notes__link'));

        link.textContent = part.text;
        if (part.page) {
          link.href = globalThis.FES_PATCH_NOTES.pageUrl(
            part.page,
            globalThis.FES_EXTENSION_LANGUAGE?.getLanguage?.()
          );
          link.target = '_blank';
          link.rel = 'noopener';
        } else {
          link.href = `#${part.target}`;
          link.addEventListener('click', (event) => {
            event.preventDefault();
            navigate(part.target);
          });
        }
        item.append(link);
      } else item.append(part.text);
    }

    return item;
  }

  /** Render release notes, newest first, marking the installed version. */
  function renderNotes() {
    const notes = globalThis.FES_PATCH_NOTES?.notes || [];
    const current = chrome.runtime.getManifest().version;

    notesBody?.replaceChildren(
      ...notes.map((note) => {
        const section = node('section', 'info-patch-notes__release');
        const title = node('h3', 'info-patch-notes__version', `v${note.version}`);

        if (note.version === current)
          title.append(node('span', 'info-badge', ui.literal('Текущая')));
        const entries = node('ul', 'info-patch-notes__items');

        entries.append(...note.items.map(noteItem));
        section.append(title, entries);

        return section;
      })
    );
  }

  /** Load history the first time the Information tab is shown. */
  function onPanelShown() {
    if (panel?.classList.contains('is-active') && !loaded) loadHistory();
  }

  history?.addEventListener('toggle', () => {
    if (history.open) loadHistory();
    syncBadge();
  });
  if (panel) {
    new MutationObserver(onPanelShown).observe(panel, {
      attributes: true,
      attributeFilter: ['class'],
    });
  }
  language?.subscribe?.(() => {
    renderNotes();
    if (loaded) renderHistory();
  });
  chrome.storage.local.get([SEEN_KEY, TARGET_KEY], (stored) => {
    seenAt = typeof stored[SEEN_KEY] === 'string' ? stored[SEEN_KEY] : '';
    if (typeof stored[TARGET_KEY] === 'string') {
      chrome.storage.local.remove(TARGET_KEY);
      // After popup.js restores the stored tab, which the worker set to the same tab.
      setTimeout(() => navigate(stored[TARGET_KEY]), 0);
    }
    onPanelShown();
  });
  renderNotes();
  globalThis.FES_FEEDBACK_HISTORY = Object.freeze({ refresh: loadHistory });
  globalThis.FES_POPUP_REVEAL = reveal;
})();
