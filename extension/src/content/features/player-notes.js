(() => {
  const faceitAbsoluteNamespace = (globalThis.FACEIT_ABSOLUTE ||= {});
  const { config, domUtils, i18n } = faceitAbsoluteNamespace;

  if (!config || !domUtils || !i18n) {
    throw new Error(
      '[FACEIT ABSOLUTE] config, dom utils, and i18n must load before features/player-notes.js'
    );
  }

  const { rootId: FES_ROOT_ID, lobbyStatsClass: FES_LOBBY_STATS_CLASS, mapStatsId } = config;
  const { normalizeText, isVisibleElement, replaceChildrenFromSafeHtml } = domUtils;
  const { t, escapeHtml, label } = i18n;
  const NOTES_STORAGE_KEY = 'playerProfileNotes';
  const NOTE_BUTTON_CLASS = 'fes-player-note-button';
  const NOTE_POPOVER_CLASS = 'fes-player-note-popover';
  const LOBBY_CONTROLS_CLASS = 'fes-lobby-controls';
  let playerNotes = normalizeNotes();
  let scanTimer = null;
  let notesObserver = null;
  let notesInterval = null;
  let playerNotesStarted = false;
  let notesUiPreserved = false;
  let notesGeneration = 0;
  let notesExtensionEnabled = false;
  let notesContextLost = false;
  const powerSaving = faceitAbsoluteNamespace.matchPowerSaving;
  const commentsEnabled = () =>
    faceitAbsoluteNamespace.statisticsSettings?.isEnabled('statisticsLobbyCommentsEnabled') ===
    true;
  const roomActive = () =>
    Boolean(faceitAbsoluteNamespace.routeUtils?.getRoomIdFromUrl(location.pathname));

  function notesStorageChanged(changes, areaName) {
    if (areaName !== 'local' || !changes[NOTES_STORAGE_KEY]) return;
    notesGeneration += 1;
    playerNotes = normalizeNotes(changes[NOTES_STORAGE_KEY].newValue);
    updateNoteButtonStates();
    schedulePlayerNotesScan();
  }

  // After an extension reload/update this orphaned script keeps running, but every
  // chrome.storage call throws "Extension context invalidated". Stop quietly instead.
  function withNotesStorage(run) {
    if (notesContextLost) return false;
    try {
      if (chrome.runtime?.id) {
        run(chrome.storage);

        return true;
      }
    } catch (error) {
      if (!/extension context invalidated/i.test(String(error?.message || error))) throw error;
    }
    notesContextLost = true;
    stopPlayerNotes(true);

    return false;
  }

  function initializePlayerNotes() {
    if (
      notesContextLost ||
      playerNotesStarted ||
      powerSaving?.isSuspended() ||
      !commentsEnabled() ||
      !roomActive()
    )
      return;
    const resume = notesUiPreserved;

    playerNotesStarted = true;
    notesUiPreserved = false;

    if (resume) schedulePlayerNotesScan();
    else {
      const generation = ++notesGeneration;
      const loaded = withNotesStorage((storage) => {
        storage.onChanged.addListener(notesStorageChanged);
        storage.local.get([NOTES_STORAGE_KEY], (settings) => {
          if ((!playerNotesStarted && !notesUiPreserved) || generation !== notesGeneration) return;
          playerNotes = normalizeNotes(settings?.[NOTES_STORAGE_KEY]);
          schedulePlayerNotesScan();
        });
      });

      if (!loaded) return;
    }
    notesObserver = new MutationObserver(schedulePlayerNotesScan);
    notesObserver.observe(document.documentElement, {
      childList: true,
      subtree: true,
    });
    notesInterval = setInterval(schedulePlayerNotesScan, 2500);
  }

  function stopPlayerNotes(preserveUi = false) {
    playerNotesStarted = false;
    notesUiPreserved = preserveUi;
    clearTimeout(scanTimer);
    scanTimer = null;
    clearInterval(notesInterval);
    notesInterval = null;
    notesObserver?.disconnect();
    notesObserver = null;
    if (preserveUi) return;
    notesGeneration += 1;
    try {
      chrome.storage?.onChanged?.removeListener?.(notesStorageChanged);
    } catch {
      // The listener is already gone with an invalidated extension context.
    }
    document
      .querySelectorAll(`.${NOTE_BUTTON_CLASS}, .${NOTE_POPOVER_CLASS}`)
      .forEach((item) => item.remove());
  }

  function syncPlayerNotes(enabled) {
    if (typeof enabled === 'boolean') notesExtensionEnabled = enabled;
    if (notesContextLost) return;
    if (powerSaving?.isSuspended()) {
      if (playerNotesStarted) stopPlayerNotes(true);

      return;
    }
    if (notesExtensionEnabled && commentsEnabled() && roomActive()) startPlayerNotes();
    else if (playerNotesStarted || notesUiPreserved) stopPlayerNotes();
  }

  function schedulePlayerNotesScan() {
    if (!playerNotesStarted || !commentsEnabled() || !roomActive()) return;
    clearTimeout(scanTimer);
    scanTimer = setTimeout(() => {
      scanTimer = null;
      hydratePlayerNoteButtons();
    }, 250);
  }

  function hydratePlayerNoteButtons() {
    for (const item of findLobbyPlayerNoteTargets()) {
      hydratePlayerNoteButton(item);
    }
  }

  function hydratePlayerNoteButtonForHost(card, nickname = '') {
    if (powerSaving?.isSuspended()) return;
    if (!playerNotesStarted || !commentsEnabled() || !roomActive()) return;
    if (!card?.classList?.contains('fes-lobby-player-addon-host')) return;
    if (!isVisibleElement(card)) return;
    const resolvedNickname =
      nickname ||
      card.getAttribute('data-fes-report-nickname') ||
      card.querySelector?.('[data-report-player]')?.dataset?.reportPlayer ||
      '';
    const key = normalizeText(resolvedNickname);

    if (!key) return;
    hydratePlayerNoteButton({ card, key, nickname: resolvedNickname });
  }

  function hydratePlayerNoteButton(item) {
    preservePlayerNoteUi(item.card);
    const allButtons = Array.from(item.card.querySelectorAll(`.${NOTE_BUTTON_CLASS}`));

    allButtons
      .filter((button) => {
        const key = button.getAttribute('data-player-note');

        return key && key !== item.key;
      })
      .forEach((button) => button.remove());
    const buttons = allButtons.filter(
      (button) =>
        !button.getAttribute('data-player-note') ||
        button.getAttribute('data-player-note') === item.key
    );

    buttons.slice(1).forEach((button) => button.remove());
    if (buttons[0]?.getAttribute('data-fes-note-hydrated') === 'true') {
      setNoteButtonState(buttons[0], item.key);

      return;
    }
    buttons[0]?.remove();
    const button = document.createElement('button');

    item.card.classList.add('fes-player-note-host');
    button.type = 'button';
    button.className = NOTE_BUTTON_CLASS;
    button.dataset.playerNote = item.key;
    button.dataset.nickname = item.nickname;
    button.dataset.fesNoteHydrated = 'true';
    button.setAttribute('aria-label', t('playerNote'));
    button.setAttribute('data-fes-i18n-aria-label', 'playerNote');
    button.setAttribute('aria-expanded', 'false');
    button.title = t('playerNote');
    button.setAttribute('data-fes-i18n-title', 'playerNote');
    replaceChildrenFromSafeHtml(
      button,
      '<svg class="fes-player-note-button__icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M5 6.5A4.5 4.5 0 0 1 9.5 2h5A4.5 4.5 0 0 1 19 6.5v3A4.5 4.5 0 0 1 14.5 14H12l-4.4 3.4A1 1 0 0 1 6 16.6V14.2A4.5 4.5 0 0 1 5 11.4v-4.9Z" /></svg>'
    );
    button.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation?.();
      togglePlayerNotePopover(button, item.nickname, item.key);
    });
    item.card.appendChild(button);
    setNoteButtonState(button, item.key);
  }

  function preservePlayerNoteUi(host) {
    if (!commentsEnabled()) return;
    const active = document.activeElement;
    const textarea = /** @type {HTMLTextAreaElement | null} */ (
      active?.matches?.(`.${NOTE_POPOVER_CLASS} textarea`) ? active : null
    );
    const selection = textarea
      ? {
          start: textarea.selectionStart,
          end: textarea.selectionEnd,
          direction: textarea.selectionDirection,
        }
      : null;
    let moved = false;

    host.querySelectorAll(`.${NOTE_BUTTON_CLASS}, .${NOTE_POPOVER_CLASS}`).forEach((node) => {
      if (node.parentElement === host) return;
      host.appendChild(node);
      moved = true;
    });
    if (moved && textarea && host.contains(textarea)) {
      textarea.focus({ preventScroll: true });
      textarea.setSelectionRange(selection.start, selection.end, selection.direction);
    }
  }

  function findLobbyPlayerNoteTargets() {
    const targets = new Map();
    const reportHosts = Array.from(
      document.querySelectorAll('.fes-lobby-player-addon-host[data-fes-report-nickname]')
    );

    for (const card of reportHosts) {
      if (card.closest(`#${FES_ROOT_ID}, #${mapStatsId}, .fes-room-actions`)) continue;
      if (!isVisibleElement(card)) continue;
      const nickname =
        card.getAttribute('data-fes-report-nickname') ||
        card.querySelector?.('[data-report-player]')?.getAttribute('data-report-player') ||
        '';
      const key = normalizeText(nickname);

      if (key && !targets.has(key)) targets.set(key, { card, key, nickname });
    }

    const statRoots = Array.from(
      document.querySelectorAll(`.${FES_LOBBY_STATS_CLASS}, .${LOBBY_CONTROLS_CLASS}`)
    );

    for (const root of statRoots) {
      const card = root.parentElement;

      if (!card || card.closest(`#${FES_ROOT_ID}, #${mapStatsId}, .fes-room-actions`)) continue;
      if (!isVisibleElement(card)) continue;
      const nickname = findCardNickname(card, root);

      if (!nickname) continue;
      const key = normalizeText(nickname);

      if (!targets.has(key)) targets.set(key, { card, key, nickname });
    }

    return Array.from(targets.values()).slice(0, 10);
  }

  function findCardNickname(card, statsRoot) {
    const hostNickname = card
      .closest?.('.fes-lobby-player-addon-host')
      ?.getAttribute('data-fes-report-nickname');
    const checkboxNickname = card.querySelector?.('[data-report-player]')?.dataset?.reportPlayer;

    if (hostNickname) return hostNickname;
    if (checkboxNickname) return checkboxNickname;

    const cardTop = card.getBoundingClientRect().top;
    const elements = Array.from(card.querySelectorAll('a[href*="/players/"], span, strong, div'));

    for (const element of elements) {
      if (statsRoot.contains(element) || !isVisibleElement(element)) continue;
      if (element.getBoundingClientRect().top - cardTop > 90) continue;
      const nickname = extractNickname(element);

      if (nickname) return nickname;
    }

    return '';
  }

  function togglePlayerNotePopover(button, nickname, key) {
    const currentPopover = button.nextElementSibling;

    if (currentPopover?.classList?.contains(NOTE_POPOVER_CLASS)) {
      closePlayerNotePopover(currentPopover);

      return;
    }
    openPlayerNotePopover(button, nickname, key);
  }

  function openPlayerNotePopover(button, nickname, key) {
    document
      .querySelectorAll(`.${NOTE_BUTTON_CLASS}[aria-expanded="true"]`)
      .forEach((item) => item.setAttribute('aria-expanded', 'false'));
    document.querySelector(`.${NOTE_POPOVER_CLASS}`)?.remove();
    const popover = document.createElement('form');

    popover.className = NOTE_POPOVER_CLASS;
    replaceChildrenFromSafeHtml(
      popover,
      `
      <div class="fes-player-note-popover__head">
        <strong data-fes-user-content>${escapeHtml(nickname)}</strong>
      </div>
      <textarea maxlength="500" data-fes-user-content data-fes-i18n-placeholder="playerNotePlaceholder" placeholder="${escapeHtml(t('playerNotePlaceholder'))}">${escapeHtml(playerNotes[key] || '')}</textarea>
      <div class="fes-player-note-popover__actions">
        <button type="button" data-note-clear>${label('clear')}</button>
        <button type="submit">${label('save')}</button>
      </div>
    `
    );
    button.insertAdjacentElement('afterend', popover);
    button.setAttribute('aria-expanded', 'true');
    popover.querySelector('textarea')?.focus();
    popover.addEventListener('click', stopEvent);
    popover.addEventListener('pointerdown', stopEvent);
    popover.querySelector('[data-note-clear]')?.addEventListener('click', () => {
      delete playerNotes[key];
      saveNotes();
      closePlayerNotePopover(popover);
    });
    popover.addEventListener('submit', (event) => {
      event.preventDefault();
      const textarea = /** @type {HTMLTextAreaElement | null} */ (
        popover.querySelector('textarea')
      );
      const text = String(textarea?.value || '').trim();

      if (text) playerNotes[key] = text;
      else delete playerNotes[key];
      saveNotes();
      closePlayerNotePopover(popover);
    });
  }

  function closePlayerNotePopover(popover) {
    const button = popover?.previousElementSibling;
    const hasOpener = button?.classList.contains(NOTE_BUTTON_CLASS);
    const restoreFocus = hasOpener && popover.contains(document.activeElement);

    if (hasOpener) button.setAttribute('aria-expanded', 'false');
    popover?.remove();
    if (restoreFocus && button.isConnected) button.focus({ preventScroll: true });
  }

  function saveNotes() {
    withNotesStorage((storage) => storage.local.set({ [NOTES_STORAGE_KEY]: playerNotes }));
    updateNoteButtonStates();
  }

  function updateNoteButtonStates() {
    document.querySelectorAll(`.${NOTE_BUTTON_CLASS}`).forEach((button) => {
      setNoteButtonState(button, button.getAttribute('data-player-note') || '');
    });
  }

  function setNoteButtonState(button, key) {
    button.classList.toggle('has-note', Boolean(playerNotes[key]));
  }

  function extractNickname(element) {
    const href = element.getAttribute?.('href') || '';
    const hrefMatch = href.match(/\/players\/([^/?#]+)/i);
    let nickname = String(element.textContent || '').trim();

    if (hrefMatch) {
      try {
        nickname = decodeURIComponent(hrefMatch[1]).trim();
      } catch {
        return '';
      }
    }

    if (!/^[\w.-]{2,32}$/u.test(nickname) || /^\d+$/.test(nickname)) return '';
    if (['adr', 'hs', 'wr', 'kd', 'k/d', 'elo', 'cs2'].includes(normalizeText(nickname))) return '';

    return nickname;
  }

  function normalizeNotes(value = null) {
    return Object.assign(Object.create(null), value && typeof value === 'object' ? value : null);
  }

  function stopEvent(event) {
    event.stopPropagation();
    event.stopImmediatePropagation?.();
  }

  faceitAbsoluteNamespace.registerModule(
    'playerNotesFeature',
    Object.freeze({
      initializePlayerNotes,
      startPlayerNotes,
      stopPlayerNotes,
      syncPlayerNotes,
      hydratePlayerNoteButtonForHost,
      schedulePlayerNotesScan,
      preservePlayerNoteUi,
    })
  );

  function startPlayerNotes() {
    initializePlayerNotes();
  }

  if (typeof document !== 'undefined' && !globalThis.FACEIT_ABSOLUTE_PRELOAD_CHECK) {
    faceitAbsoluteNamespace.statisticsSettings?.ready.then(() => {
      withNotesStorage((storage) =>
        storage.local.get('extensionEnabled', (settings) => {
          notesExtensionEnabled = settings?.extensionEnabled !== false;
          syncPlayerNotes();
        })
      );
    });
    faceitAbsoluteNamespace.statisticsSettings?.subscribe(syncPlayerNotes);
    powerSaving?.subscribe(() => syncPlayerNotes());
  }
})();
