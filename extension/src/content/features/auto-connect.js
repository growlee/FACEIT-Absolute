(() => {
  const namespace = globalThis.FACEIT_ABSOLUTE;
  const policy = globalThis.FES_MATCH_POWER_SAVING;
  const { isVisibleElement, normalizeText } = namespace.domUtils;
  const settings = {};
  const attempted = new Set();
  const lookupAfter = new Map();
  let pending = false;
  let generation = 0;
  let timer = null;
  let disposed = false;
  const room = () => {
    const id = location.pathname.match(/^\/[a-z]{2}(?:-[a-z]{2,4})?\/cs2\/room\/([^/]+)\/?$/i)?.[1];

    return policy.isMatchId(id) ? id : '';
  };
  const enabled = () =>
    !disposed &&
    settings['autoConnectServer'] === true &&
    settings['extensionEnabled'] !== false &&
    !globalThis.FACEIT_ABSOLUTE?.runtimeConfig?.isDisabled('autoConnect');

  function connectButtons() {
    const id = room();

    if (!id) return [];
    const owner = namespace.lobbyCards.resolveRoomSurfaceContext(id).owner;
    const buttons = namespace.lobbyCards
      .queryRoomSurfaceElements(owner, 'button')
      .filter((button) => {
        if (
          !isVisibleElement(button) ||
          button.disabled ||
          button.matches(':disabled') ||
          button.getAttribute('aria-disabled') === 'true' ||
          button.closest(
            'fieldset[disabled], [inert], [role="dialog"], [aria-modal="true"], dialog, #faceit-room-actions-root, #faceit-encounter-stats-root, #faceit-map-stats-root, [data-fes-owned]'
          )
        )
          return false;
        for (
          let node = button;
          node && node !== document.body && node !== document.documentElement;
          node = node.parentElement
        ) {
          if (
            (node === button &&
              Array.from(node.attributes).some((attr) => attr.name.startsWith('data-fes-'))) ||
            Array.from(node.classList).some((name) => name.startsWith('fes-'))
          )
            return false;
        }

        return [button.textContent, button.getAttribute('aria-label')].some((label) =>
          /^(подключиться к серверу|connect to server)$/.test(normalizeText(label))
        );
      });

    return buttons;
  }

  function connectButton() {
    const buttons = connectButtons();

    return buttons.length === 1 ? buttons[0] : null;
  }

  async function ownReadyMatch(id) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    const read = async (path) => {
      const response = await fetch(path, {
        credentials: 'same-origin',
        cache: 'no-store',
        signal: controller.signal,
      });

      if (!response.ok) throw new Error('match_lookup_unavailable');

      return (await response.json())?.payload;
    };

    try {
      const session = await read('/api/users/v1/sessions/me');

      namespace.faceitPageApi?.publishSession?.(session);
      if (!policy.isPlayerId(session?.id)) return false;
      const detail = await read(`/api/match/v4/match/${encodeURIComponent(id)}`);

      namespace.faceitPageApi?.publishMatch?.(id, detail);

      if (detail?.state !== 'READY' || policy.ownMatch(detail, session.id, id) !== 'in-match')
        return false;

      return session.id;
    } finally {
      clearTimeout(timeout);
    }
  }

  async function tryConnect() {
    const id = room();

    if (
      !enabled() ||
      pending ||
      !id ||
      attempted.has(id) ||
      Date.now() < (lookupAfter.get(id) || 0)
    )
      return;
    const button = connectButton();

    if (!button) return;
    pending = true;
    const started = generation;
    const key = `fesAutoConnect:${id.toLowerCase()}`;
    const valid = () =>
      enabled() && generation === started && room() === id && connectButton() === button;

    try {
      if (Object.hasOwn(await api.storage.local.get([key]), key)) {
        attempted.add(id);

        return;
      }
      lookupAfter.set(id, Date.now() + 15000);
      const playerId = await ownReadyMatch(id);

      if (!playerId) lookupAfter.set(id, Date.now() + 60000);

      if (!playerId || !valid() || attempted.has(id)) return;
      // Even a lost worker reply consumes this document's only attempt.
      attempted.add(id);
      const result = await api.runtime.sendMessage({
        type: 'fesAutoConnectClaim',
        roomId: id,
        manual: false,
      });

      if (result?.claimed !== true || !valid()) return;
      if ((await ownReadyMatch(id)) !== playerId || !valid()) return;
      const stored = await api.storage.local.get([key, 'autoConnectServer', 'extensionEnabled']);

      if (
        stored[key] !== 'attempted' ||
        stored.autoConnectServer !== true ||
        stored.extensionEnabled === false ||
        !valid()
      )
        return;
      button.click();
    } catch {
      // Read failures can be observed again; dispatch attempts are never retried.
    } finally {
      pending = false;
    }
  }

  function syncTimer() {
    clearInterval(timer);
    timer = enabled() ? setInterval(() => void tryConnect(), 2000) : null;
  }
  // A remote kill switch (M3) stops the poll; lifting it restarts it without a reload.
  namespace.runtimeConfig?.subscribe?.(() => syncTimer());
  namespace.registerModule('autoConnectFeature', Object.freeze({ tryConnect }));
  if (globalThis.FACEIT_ABSOLUTE_PRELOAD_CHECK) return;
  const api = /** @type {typeof chrome} */ (/** @type {any} */ (globalThis).browser || chrome);

  // Observe manual connections even while the option is off. Do not cancel or replay user clicks.
  document.addEventListener(
    'click',
    (event) => {
      if (!event.isTrusted) return;
      const button = connectButtons().find((candidate) => candidate.contains(event.target));

      if (!button) return;
      const id = room();

      attempted.add(id);
      generation++;
      // A tab opened before an extension update keeps an invalidated context, where
      // sendMessage throws synchronously instead of rejecting. The claim is advisory;
      // this document still stops automation through `attempted` above.
      try {
        void api.runtime
          .sendMessage({ type: 'fesAutoConnectClaim', roomId: id, manual: true })
          .catch(() => {});
      } catch {
        // Extension context invalidated: nothing to record from this document.
      }
    },
    true
  );
  api.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    const key = `fesAutoConnect:${room().toLowerCase()}`;

    if (changes[key]?.newValue === 'manual') {
      attempted.add(room());
      generation++;
    }
    for (const name of ['autoConnectServer', 'extensionEnabled']) {
      if (changes[name]) {
        settings[name] = changes[name].newValue;
        generation++;
      }
    }
    if (changes.autoConnectServer || changes.extensionEnabled) {
      lookupAfter.clear();
      syncTimer();
    }
  });
  globalThis.addEventListener('pagehide', () => {
    disposed = true;
    generation++;
    syncTimer();
  });
  globalThis.addEventListener('pageshow', () => {
    disposed = false;
    generation++;
    syncTimer();
  });
  void api.storage.local
    .get(['autoConnectServer', 'extensionEnabled'])
    .then((stored) => {
      for (const name of ['autoConnectServer', 'extensionEnabled']) {
        if (!Object.hasOwn(settings, name)) settings[name] = stored[name];
      }
      syncTimer();
    })
    .catch(() => {});
})();
