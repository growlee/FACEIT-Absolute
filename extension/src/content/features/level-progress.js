(() => {
  // Level progress and regional top-1000 under the account avatar (adoption plan M4).
  // Opt-in, display only: it reads the signed-in player's own ELO and never clicks.
  const namespace = globalThis.FACEIT_ABSOLUTE;
  const policy = globalThis.FES_LEVEL_PROGRESS;

  if (!namespace?.i18n || !namespace?.statisticsSettings || !policy) {
    throw new Error('[FACEIT ABSOLUTE] level progress dependencies are not initialized.');
  }

  const { t } = namespace.i18n;
  const SETTING = 'statisticsLevelProgressEnabled';
  const ROOT_CLASS = 'fes-level-progress';
  // The 2026-12 sidebar's account row (avatar and nickname at its foot), or the older
  // rail's avatar item; runtime-config.js packages the same list.
  const PACKAGED_ANCHOR =
    '[class*="styles__Shell-sc-"] > * > aside [class*="_accountRow"], [class*="styles__TopContent"] > [class*="NavSectionItem__Wrapper"]';
  const REQUEST_TIMEOUT_MS = 10000;
  // ELO changes only after a match; the background caches the ranking for 5 minutes.
  const REFRESH_MS = 90 * 1000;
  const ANCHOR_RETRY_MS = 2000;
  const CONTROLS =
    'a, button, [role="button"], input, select, textarea, label, summary, [contenteditable]';
  const powerSaving = namespace.matchPowerSaving;
  /** @type {{id: string, region: string, elo: number, level: number} | null} */
  let player = null;
  /** @type {{place: number | null, mark: number | null} | null} */
  let top = null;
  /** @type {HTMLElement | null} */
  let block = null;
  /** @type {Element | null} */
  let anchor = null;
  let signature = '';
  let loading = false;
  let missedAt = 0;
  let renderTimer = null;
  let refreshTimer = null;
  /** @type {MutationObserver | null} */
  let observer = null;

  // The popup's master switch; unknown until read, so nothing starts before it.
  let extensionEnabled = false;

  const enabled = () =>
    extensionEnabled &&
    namespace.statisticsSettings.isEnabled(SETTING) &&
    !namespace.runtimeConfig?.isDisabled('levelProgress');
  const suspended = () => Boolean(powerSaving?.isSuspended());
  const active = () => enabled() && !suspended();

  async function readFaceit(path) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(path, { credentials: 'same-origin', signal: controller.signal });

      if (!response.ok)
        throw Object.assign(new Error('level_progress_unavailable'), { status: response.status });
      const body = await response.json();

      return body?.payload ?? body;
    } finally {
      clearTimeout(timeout);
    }
  }

  function readPlayer(session) {
    const cs2 = session?.games?.cs2;
    const elo = Number(cs2?.faceit_elo ?? cs2?.faceitElo);
    const level = Number(cs2?.skill_level ?? cs2?.skillLevel);

    if (typeof session?.id !== 'string' || !session.id || !Number.isInteger(elo)) return null;

    return {
      id: session.id,
      region: typeof cs2?.region === 'string' ? cs2.region : '',
      elo,
      level: Number.isInteger(level) ? level : policy.levelFor(elo),
    };
  }

  // Only the signed-in level-10 player in a visible tab asks for the ranking.
  function readTop(current) {
    if (current.level !== policy.MAX_LEVEL || !current.region || document.hidden)
      return Promise.resolve(null);

    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage(
          { type: 'fesTopRanking', region: current.region, playerId: current.id },
          (response) => {
            resolve(!chrome.runtime.lastError && response?.ok ? response.data : null);
          }
        );
      } catch {
        resolve(null);
      }
    });
  }

  async function refreshData() {
    if (loading || !active() || document.hidden) return;
    loading = true;
    try {
      const session = namespace.faceitPageApi
        ? await namespace.faceitPageApi.readSession({
            maxAgeMs: 15000,
            timeoutMs: REQUEST_TIMEOUT_MS,
          })
        : await readFaceit('/api/users/v1/sessions/me');
      const next = readPlayer(session);

      // A failed ranking read keeps the last known answer for the same player.
      const ranking = next ? await readTop(next) : null;

      top = ranking || (next && player?.id === next.id ? top : null);
      player = next;
    } catch (error) {
      // Signed out: never keep another account's ELO on screen. Other failures keep the
      // last shown value and the next period tries again.
      if (error?.status === 401) {
        player = null;
        top = null;
      }
    } finally {
      loading = false;
    }
    render();
  }

  function findAnchor() {
    const list = namespace.runtimeConfig?.selectors?.('accountNav');

    for (const selector of list?.length ? list : [PACKAGED_ANCHOR]) {
      try {
        const found = [...document.querySelectorAll(selector)].find(
          (element) => element.parentElement && !element.parentElement.closest(CONTROLS)
        );

        if (found) return found;
      } catch {
        // An override that is not a valid selector falls through to the packaged one.
      }
    }

    return null;
  }

  function remove() {
    block?.remove();
    block = null;
    anchor = null;
    signature = '';
  }

  function span(className, text) {
    const element = document.createElement('span');

    element.className = `${ROOT_CLASS}__${className}`;
    element.textContent = text;

    return element;
  }

  function describe(view, status) {
    const parts = [
      view.max
        ? t('levelProgressMax')
        : t('levelProgressToNext', { elo: view.toNext, level: view.level + 1 }),
    ];

    if (status?.kind === 'place')
      parts.push(t('levelProgressTopPlace', { place: status.place, region: player.region }));
    if (status?.kind === 'gap')
      parts.push(t('levelProgressTopGap', { elo: status.elo, region: player.region }));

    return parts.join('. ');
  }

  function build(view, status, summary) {
    const root = document.createElement('div');
    const bar = document.createElement('progress');

    root.className = ROOT_CLASS;
    root.dataset.level = String(view.level);
    root.setAttribute('role', 'group');
    root.setAttribute('aria-label', t('levelProgressTitle'));
    root.title = summary;
    bar.className = `${ROOT_CLASS}__bar`;
    bar.max = 100;
    bar.value = view.percent;
    bar.setAttribute('aria-hidden', 'true');
    root.append(span('elo', String(player.elo)), bar);
    if (!view.max) root.append(span('next', `+${view.toNext}`));
    if (status) {
      const line = span('top', status.kind === 'place' ? `#${status.place}` : `+${status.elo}`);

      line.classList.add(`${ROOT_CLASS}__top--${status.kind}`);
      line.prepend(span('top-label', 'TOP'));
      root.append(line);
    }
    // Visible numbers are hidden from assistive tech; this sentence says the same.
    for (const child of root.children) child.setAttribute('aria-hidden', 'true');
    root.append(span('sr', summary));

    return root;
  }

  function render() {
    if (!active() || !player) return remove();
    const view = policy.progress(player.elo);
    const target = findAnchor();

    if (!target) missedAt = Date.now();
    if (!view || !target) return remove();
    const status =
      player.level === policy.MAX_LEVEL && top
        ? policy.topStatus(top.place, top.mark, player.elo)
        : null;
    const summary = describe(view, status);
    const next = [view.level, player.elo, view.percent, status?.kind, summary].join('|');

    if (
      block?.isConnected &&
      anchor === target &&
      target.nextElementSibling === block &&
      next === signature
    )
      return;
    block?.remove();
    block = build(view, status, summary);
    anchor = target;
    signature = next;
    target.after(block);
  }

  // Without a player there is nothing to draw; after a missing anchor the document is
  // searched again at most every ANCHOR_RETRY_MS, however busy the page is.
  function scheduleRender() {
    if (renderTimer !== null || !active() || !player) return;
    const wait = Math.max(200, missedAt + ANCHOR_RETRY_MS - Date.now());

    renderTimer = setTimeout(() => {
      renderTimer = null;
      render();
    }, wait);
  }

  // FACEIT re-renders the sidebar on navigation; only a lost or moved block triggers work.
  function sync() {
    const on = active();

    if (on && !observer) {
      observer = new MutationObserver(() => {
        if (!block?.isConnected || anchor?.nextElementSibling !== block) scheduleRender();
      });
      observer.observe(document.body || document.documentElement, {
        childList: true,
        subtree: true,
      });
    }
    if (!on) {
      observer?.disconnect();
      observer = null;
      clearTimeout(renderTimer);
      renderTimer = null;
    }
    clearInterval(refreshTimer);
    refreshTimer = on ? setInterval(refreshData, REFRESH_MS) : null;
    if (on) void refreshData();
    else remove();
  }

  namespace.registerModule(
    'levelProgress',
    Object.freeze({ SETTING, enabled, render, refreshData })
  );
  if (globalThis.FACEIT_ABSOLUTE_PRELOAD_CHECK) return;
  namespace.statisticsSettings.subscribe((keys) => {
    if (keys.includes(SETTING)) sync();
  });
  namespace.runtimeConfig?.subscribe?.(sync);
  namespace.i18n.subscribe?.(() => {
    signature = '';
    render();
  });
  powerSaving?.subscribe?.(sync);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void refreshData();
  });
  const api = /** @type {typeof chrome} */ (/** @type {any} */ (globalThis).browser || chrome);

  api.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes.extensionEnabled) return;
    extensionEnabled = changes.extensionEnabled.newValue !== false;
    sync();
  });
  void Promise.all([
    namespace.statisticsSettings.ready,
    api.storage.local
      .get('extensionEnabled')
      .then((stored) => {
        extensionEnabled = stored.extensionEnabled !== false;
      })
      .catch(() => {}),
  ]).then(sync);
})();
