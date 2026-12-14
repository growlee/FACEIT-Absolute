(() => {
  const faceitAbsoluteNamespace = (globalThis.FACEIT_ABSOLUTE ||= {});
  const { config, state, routeUtils, statisticsSettings } = faceitAbsoluteNamespace;

  if (!config || !state || !routeUtils || !statisticsSettings) {
    throw new Error(
      '[FACEIT ABSOLUTE] config, state, route utils, and statistics settings must load before features/auto-reload.js'
    );
  }

  const {
    rootId: FES_ROOT_ID,
    lobbyStatsClass: FES_LOBBY_STATS_CLASS,
    mapStatsId: FES_MAP_STATS_ID,
  } = config;
  const { getNicknameFromProfileUrl } = routeUtils;
  const AUTO_RELOAD_SESSION_KEY = 'faceitAbsoluteLastAutoReload';
  const AUTO_RELOAD_COOLDOWN_MS = 10 * 60 * 1000;

  function initializeAutoReload({
    getVisibleProfileNickname,
    scheduleRoomLobbyStats,
    waitForMapStatsLayout,
    waitForProfileLayout,
  }) {
    const requiredCallbacks = {
      getVisibleProfileNickname,
      scheduleRoomLobbyStats,
      waitForMapStatsLayout,
      waitForProfileLayout,
    };

    for (const [name, callback] of Object.entries(requiredCallbacks)) {
      if (typeof callback !== 'function') {
        throw new Error(`[FACEIT ABSOLUTE] auto-reload requires callback: ${name}`);
      }
    }

    let timer = null;
    const syncTimer = () => {
      const needed = [
        'statisticsLobbyPlayersEnabled',
        'statisticsLobbyMapsEnabled',
        'statisticsProfilePlayerEnabled',
      ].some((key) => statisticsSettings.isEnabled(key));

      if (!needed || faceitAbsoluteNamespace.matchPowerSaving?.isSuspended()) {
        if (timer !== null) clearInterval(timer);
        timer = null;

        return;
      }
      if (timer !== null) return;
      timer = setInterval(
        () =>
          checkAutoReloadMissingStats({
            getVisibleProfileNickname,
            scheduleRoomLobbyStats,
            waitForMapStatsLayout,
            waitForProfileLayout,
          }),
        5000
      );
    };

    statisticsSettings.subscribe(syncTimer);
    faceitAbsoluteNamespace.matchPowerSaving?.subscribe(syncTimer);
    syncTimer();
  }

  function checkAutoReloadMissingStats({
    getVisibleProfileNickname,
    scheduleRoomLobbyStats,
    waitForMapStatsLayout,
    waitForProfileLayout,
  }) {
    if (!state.autoReloadEnabled || Date.now() - state.currentRouteStartedAt < 30000) return;

    const overlayNickname = getVisibleProfileNickname();
    const pathNickname = getNicknameFromProfileUrl(location.pathname);
    const activeNickname = pathNickname || overlayNickname || state.currentProfileNickname;

    if (state.currentRoomId) {
      const lobbyStatsMissing =
        statisticsSettings.isEnabled('statisticsLobbyPlayersEnabled') &&
        !document.querySelector(`.${FES_LOBBY_STATS_CLASS}`);
      const mapStatsMissing =
        statisticsSettings.isEnabled('statisticsLobbyMapsEnabled') &&
        !document.querySelector(`#${FES_MAP_STATS_ID}`);

      if (lobbyStatsMissing || mapStatsMissing) waitForMapStatsLayout(state.currentRoomId);
      if (lobbyStatsMissing) {
        scheduleRoomLobbyStats(state.currentRoomId);
      }

      return;
    }
    if (!statisticsSettings.isEnabled('statisticsProfilePlayerEnabled')) return;
    const profileHasRenderedStats = Boolean(
      document.querySelector(`#${FES_ROOT_ID} .fes-profile-stats`) ||
      document.querySelector(`#${FES_ROOT_ID} .fes-empty`)
    );
    const onProfileOverview =
      typeof routeUtils.isProfileOverviewRoute === 'function'
        ? routeUtils.isProfileOverviewRoute(location.pathname)
        : true;

    if (
      !state.currentRoomId &&
      activeNickname &&
      onProfileOverview &&
      !document.querySelector(`#${FES_ROOT_ID}`)
    ) {
      waitForProfileLayout(activeNickname);
    }

    // Only treat missing profile cards as an error on overview routes.
    const isProfileMissing =
      !state.currentRoomId && activeNickname && onProfileOverview && !profileHasRenderedStats;

    if (!isProfileMissing) return;
    if (wasRecentlyReloaded(location.href)) return;
    if (!markReloadAttempt(location.href)) return;
    faceitAbsoluteNamespace.pageDiagnostics?.emit(
      'extension-reload',
      {
        measurement_scope: 'extension',
        reason: 'statistics-missing',
      },
      faceitAbsoluteNamespace.pageDiagnostics.capture()
    );
    location.reload();
  }

  function wasRecentlyReloaded(url) {
    try {
      const at = readReloadAttempts()[url];

      return typeof at === 'number' && Date.now() - at < AUTO_RELOAD_COOLDOWN_MS;
    } catch {
      return true;
    }
  }

  function markReloadAttempt(url) {
    try {
      const now = Date.now();
      const attempts = Object.fromEntries(
        Object.entries(readReloadAttempts()).filter(
          ([, at]) => now - Number(at) < AUTO_RELOAD_COOLDOWN_MS
        )
      );

      attempts[url] = now;
      sessionStorage.setItem(AUTO_RELOAD_SESSION_KEY, JSON.stringify(attempts));

      return true;
    } catch {
      return false;
    }
  }

  function readReloadAttempts() {
    const stored = JSON.parse(sessionStorage.getItem(AUTO_RELOAD_SESSION_KEY) || '{}');

    return typeof stored.url === 'string' ? { [stored.url]: stored.at } : stored;
  }

  faceitAbsoluteNamespace.registerModule(
    'autoReloadFeature',
    Object.freeze({
      initializeAutoReload,
    })
  );
})();
