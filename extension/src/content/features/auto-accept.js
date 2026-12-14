(() => {
  const faceitAbsoluteNamespace = (globalThis.FACEIT_ABSOLUTE ||= {});
  const { config, state, domUtils } = faceitAbsoluteNamespace;

  if (!config || !state || !domUtils) {
    throw new Error(
      '[FACEIT ABSOLUTE] config, state, and dom utils must load before features/auto-accept.js'
    );
  }

  const {
    rootId: FES_ROOT_ID,
    lobbyStatsClass: FES_LOBBY_STATS_CLASS,
    mapStatsId: FES_MAP_STATS_ID,
  } = config;
  const { normalizeText, isVisibleElement } = domUtils;

  function contextAvailable() {
    try {
      return Boolean(chrome.runtime?.id);
    } catch {
      return false;
    }
  }

  function initializeAutoAccept() {
    if (!contextAvailable()) return;

    chrome.storage.local.get(['autoAcceptMatch', 'autoReloadMissingStats'], (settings) => {
      state.autoAcceptEnabled = Boolean(settings.autoAcceptMatch);
      state.autoReloadEnabled = Boolean(settings.autoReloadMissingStats);
    });

    chrome.storage.onChanged?.addListener((changes, areaName) => {
      if (areaName !== 'local') return;
      if (changes.autoAcceptMatch) {
        state.autoAcceptEnabled = Boolean(changes.autoAcceptMatch.newValue);
      }
      if (changes.autoReloadMissingStats) {
        state.autoReloadEnabled = Boolean(changes.autoReloadMissingStats.newValue);
      }
    });

    const powerSaving = faceitAbsoluteNamespace.matchPowerSaving;
    let timer = null;
    const stop = () => {
      clearInterval(timer);
      timer = null;
    };
    const sync = () => {
      if (!contextAvailable() || powerSaving?.isSuspended()) {
        stop();
      } else if (timer === null) {
        timer = setInterval(() => {
          if (contextAvailable()) tryAutoAcceptMatch();
          else stop();
        }, 5000);
      }
    };

    powerSaving?.subscribe(sync);
    sync();
  }

  function tryAutoAcceptMatch() {
    if (
      !state.autoAcceptEnabled ||
      globalThis.FACEIT_ABSOLUTE?.runtimeConfig?.isDisabled('autoAccept') ||
      Date.now() - state.lastAutoAcceptAt < 5000
    )
      return;

    const button = /** @type {HTMLElement | undefined} */ (findAutoAcceptButton());

    if (!button) return;

    state.lastAutoAcceptAt = Date.now();
    button.click();
  }

  function findAutoAcceptButton() {
    const candidates = Array.from(document.querySelectorAll("button, [role='button']"));

    const matches = candidates.filter((element) => {
      const control = /** @type {HTMLElement & { disabled?: boolean }} */ (element);
      const dialog = control.closest(
        '[role="dialog"], [role="alertdialog"], [aria-modal="true"], dialog'
      );

      if (!dialog || !isVisibleElement(dialog)) return false;

      if (control.closest(`#${FES_MAP_STATS_ID}, #${FES_ROOT_ID}, .${FES_LOBBY_STATS_CLASS}`))
        return false;
      // Extension actions also live outside the main extension containers.
      // The matchmaking theme only repaints the native modal; that stays native.
      for (let node = control; node && node !== dialog.parentElement; node = node.parentElement) {
        if (
          Array.from(node.attributes).some(
            (attribute) =>
              attribute.name.startsWith('data-fes-') &&
              !attribute.name.startsWith('data-fes-matchmaking-match-found')
          ) ||
          Array.from(node.classList).some((name) => name.startsWith('fes-'))
        )
          return false;
      }
      if (
        !isVisibleElement(control) ||
        control.disabled ||
        control.getAttribute('aria-disabled') === 'true'
      )
        return false;

      const labels = [control.textContent, control.getAttribute('aria-label')].map(normalizeText);

      if (!labels.some((text) => /^(accept(?: match)?|принять(?: матч)?)$/.test(text)))
        return false;

      return /\bmatch found\b|матч найден|найден матч|матч готов/.test(
        normalizeText(getVisibleDialogText(dialog))
      );
    });

    return matches.length === 1 ? matches[0] : undefined;
  }

  function getVisibleDialogText(element) {
    if (!isVisibleElement(element)) return '';

    // textContent merges sibling titles, countdowns and controls without spaces.
    return Array.from(element.childNodes, (node) => {
      if (node.nodeType === 3) return node.textContent;
      if (node.nodeType === 1) return getVisibleDialogText(node);

      return '';
    }).join(' ');
  }

  faceitAbsoluteNamespace.registerModule(
    'autoAcceptFeature',
    Object.freeze({
      initializeAutoAccept,
    })
  );
})();
