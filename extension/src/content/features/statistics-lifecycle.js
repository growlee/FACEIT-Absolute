(() => {
  const namespace = globalThis.FACEIT_ABSOLUTE;
  const { statisticsSettings, state } = namespace;
  const roomPlayersEnabled = () => statisticsSettings.isEnabled('statisticsLobbyPlayersEnabled');
  const roomMapsEnabled = () => statisticsSettings.isEnabled('statisticsLobbyMapsEnabled');
  const roomCommentsEnabled = () => statisticsSettings.isEnabled('statisticsLobbyCommentsEnabled');
  const roomSelectionEnabled = () =>
    statisticsSettings.isEnabled('statisticsLobbySelectionEnabled');
  const roomForecastEnabled = () => statisticsSettings.isEnabled('statisticsLobbyForecastEnabled');
  const roomStatsEnabled = () => roomPlayersEnabled() || roomMapsEnabled();
  const roomCardsEnabled = () =>
    roomPlayersEnabled() || roomCommentsEnabled() || roomSelectionEnabled();
  // The forecast lives in the map panel header, so it keeps that panel mounted.
  const roomMapPanelEnabled = () => roomStatsEnabled() || roomForecastEnabled();
  const roomSurfacesEnabled = () => roomCardsEnabled() || roomMapPanelEnabled();
  const profileFeaturesEnabled = () =>
    [
      'statisticsProfilePlayerEnabled',
      'statisticsProfileDemosEnabled',
      'statisticsProfileEncountersEnabled',
    ].some((key) => statisticsSettings.isEnabled(key));

  function recoverProfileBackgroundFeature() {
    try {
      globalThis.FACEIT_ABSOLUTE?.profileBackgroundFeature?.applyProfileBackground?.();
    } catch {
      // Extension recovery must not break the content script.
    }
  }

  function initializeStatisticsLifecycle(callbacks) {
    const {
      start,
      removeInlineBlock,
      invalidateRoomHydration,
      clearRoomSurfaceRepair,
      removeLobbyStats,
      removeLobbyControls,
      removeMapStats,
      removeRoomActionsPanel,
      renderForCurrentUrl,
    } = callbacks;
    let extensionEnabled = false;

    async function startWhenSettingsReady() {
      await statisticsSettings.ready;
      if (extensionEnabled && !globalThis.FES_STARTED) globalThis.FES_STARTED = (start(), true);
    }

    chrome.storage.local.get('extensionEnabled', (settings) => {
      extensionEnabled = settings['extensionEnabled'] !== false;
      void startWhenSettingsReady();
    });

    chrome.storage.onChanged?.addListener((changes, area) => {
      if (area !== 'local' || !changes['extensionEnabled']) return;
      extensionEnabled = changes['extensionEnabled'].newValue !== false;
      if (!extensionEnabled) {
        namespace.pageDiagnostics?.stop?.();
        location.reload();
      } else {
        void startWhenSettingsReady();
        recoverProfileBackgroundFeature();
        globalThis.FACEIT_ABSOLUTE?.heartbeatFeature?.startHeartbeat?.();
        namespace.playerNotesFeature?.syncPlayerNotes?.(true);
      }
    });

    statisticsSettings.subscribe((keys) => {
      if (!globalThis.FES_STARTED || !extensionEnabled || namespace.matchPowerSaving?.isSuspended())
        return;
      if (keys.some((key) => key.startsWith('statisticsProfile'))) {
        if (!profileFeaturesEnabled()) removeInlineBlock();
        else {
          const root = document.getElementById(namespace.config.rootId);

          if (root)
            namespace.profileMounting.reconcileProfileSlots(root, state.currentProfileNickname);
          else if (state.currentProfileNickname)
            namespace.profileMounting.waitForProfileLayout(state.currentProfileNickname, true);
        }
      }
      if (keys.some((key) => key.startsWith('statisticsLobby'))) {
        if (
          !roomStatsEnabled() &&
          keys.some((key) =>
            ['statisticsLobbyPlayersEnabled', 'statisticsLobbyMapsEnabled'].includes(key)
          )
        ) {
          invalidateRoomHydration();
          clearTimeout(state.roomLobbyApplyTimer);
          state.roomLobbyApplyTimer = null;
          state.currentRoomLoadingId = null;
          state.currentRoomLobbyPreloadingPeriods = new Set();
          state.currentRoomLobbyFailedPeriods = new Set();
          state.currentRoomLobbyRetryAfter = 0;
        }
        clearRoomSurfaceRepair();
        document.querySelectorAll('.fes-lobby-player-addon-host').forEach((host) => {
          namespace.playerNotesFeature?.preservePlayerNoteUi?.(host);
          if (!roomCardsEnabled()) host.remove();
        });
        if (!roomPlayersEnabled()) removeLobbyStats();
        if (!roomSelectionEnabled()) removeLobbyControls();
        // A forecast-only panel has no period/map markup: rebuild it when those switch on.
        if (
          !roomMapsEnabled() ||
          keys.some((key) =>
            ['statisticsLobbyPlayersEnabled', 'statisticsLobbyMapsEnabled'].includes(key)
          )
        )
          removeMapStats();
        if (!roomStatsEnabled() && !roomSelectionEnabled()) removeRoomActionsPanel();
        if (!roomSelectionEnabled()) {
          state.currentRoomReportPlayers.clear();
          state.currentRoomReportStatus = '';
        }
      }
      renderForCurrentUrl();
    });
  }
  namespace.registerModule(
    'statisticsLifecycle',
    Object.freeze({
      initializeStatisticsLifecycle,
      roomPlayersEnabled,
      roomMapsEnabled,
      roomCommentsEnabled,
      roomSelectionEnabled,
      roomStatsEnabled,
      roomForecastEnabled,
      roomMapPanelEnabled,
      roomCardsEnabled,
      roomSurfacesEnabled,
      profileFeaturesEnabled,
    })
  );
})();
