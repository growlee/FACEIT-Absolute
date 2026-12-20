const faceitAbsolute = globalThis.FACEIT_ABSOLUTE;

if (
  !faceitAbsolute?.contentRuntimeLifecycle ||
  !faceitAbsolute?.statisticsSettings ||
  !faceitAbsolute?.statisticsLifecycle ||
  !faceitAbsolute?.profileMounting ||
  !faceitAbsolute?.config ||
  !faceitAbsolute?.state ||
  !faceitAbsolute?.domUtils ||
  !faceitAbsolute?.routeUtils ||
  !faceitAbsolute?.backend ||
  !faceitAbsolute?.i18n ||
  !faceitAbsolute?.lobbyCards ||
  !faceitAbsolute?.progressRender ||
  !faceitAbsolute?.profilePlacement ||
  !faceitAbsolute?.profileRender ||
  !faceitAbsolute?.profileStatsFeature ||
  !faceitAbsolute?.profileEncountersFeature ||
  !faceitAbsolute?.mapStatsRender ||
  !faceitAbsolute?.statsUtils ||
  !faceitAbsolute?.autoAcceptFeature ||
  !faceitAbsolute?.autoReloadFeature ||
  !faceitAbsolute?.reportAutomation ||
  !faceitAbsolute?.mapChatAutomation
) {
  throw new Error('FACEIT ABSOLUTE content preload scripts are not initialized in manifest order.');
}

const {
  rootId: FES_ROOT_ID,
  lobbyStatsClass: FES_LOBBY_STATS_CLASS,
  mapStatsId: FES_MAP_STATS_ID,
  lobbyPeriods: FES_LOBBY_PERIODS,
  defaultLobbyPeriod: FES_DEFAULT_LOBBY_PERIOD,
} = faceitAbsolute.config;
/** @type {import('./types/content-state.js').ContentState} */
const fesState = faceitAbsolute.state;
const { normalizeText } = faceitAbsolute.domUtils;
const setSafeHtml = faceitAbsolute.domUtils.replaceChildrenFromSafeHtml;
const { getNicknameFromProfileUrl, getRoomIdFromUrl, isProfileOverviewRoute } =
  faceitAbsolute.routeUtils;
const fetchBackendJson = (...args) =>
  faceitAbsolute.pageDiagnostics
    ? faceitAbsolute.pageDiagnostics.trackRequest('stats', () =>
        faceitAbsolute.backend.fetchBackendJson(...args)
      )
    : faceitAbsolute.backend.fetchBackendJson(...args);
const { initializeAutoAccept } = faceitAbsolute.autoAcceptFeature;
const { initializeAutoReload } = faceitAbsolute.autoReloadFeature;
const {
  getReportPlayerByNickname,
  initializeReportAutomation,
  isReportSending,
  renderReportReasonOptions,
  sendSelectedReports,
  setReportReason,
  toggleReportPlayer,
} = faceitAbsolute.reportAutomation;
const { initializeMapChatAutomation, scheduleMapChatAutomation, wakeMapChatDiscovery } =
  faceitAbsolute.mapChatAutomation;
const FES_ROOM_ACTIONS_ID = 'faceit-room-actions-root';
const { t, escapeHtml } = faceitAbsolute.i18n;
const {
  findLobbyCardNickname,
  findLobbyPlayerCard,
  findMapStatsPlacement,
  isElementWithinRoomSurfaceOwner,
  isCanonicalLobbyAddonHost,
  isLobbyAddonSurfaceComplete,
  isRoomSurfacePairComplete,
  mutationsContainOwnedRoomSurfaceRemoval,
  mutationsContainRoomSurfaceChange,
  queryRoomSurfaceElements,
  resolveRoomSurfaceContext,
  resolveStrictLobbyPlayerCard,
  scanClientLobbyPlayers,
} = faceitAbsolute.lobbyCards;
const {
  canReuseProfileBlock,
  findProfilePlacement,
  ensureProfileRootPlacement,
  getActiveProfileNickname,
  getVisibleProfileNickname,
} = faceitAbsolute.profilePlacement;
const { renderInlineBlocks } = faceitAbsolute.profileRender;
const { loadProfileStats } = faceitAbsolute.profileStatsFeature;
const { loadEncounterStats } = faceitAbsolute.profileEncountersFeature;
const { renderMapStatsRow, renderMapStatsTitle, hydrateMapTooltips, alignMapSides } =
  faceitAbsolute.mapStatsRender;
const { formatStatValue, profileKdClass, winrateClass, adrClass, avgKillsClass } =
  faceitAbsolute.statsUtils;
const FES_LOBBY_CONTROLS_CLASS = 'fes-lobby-controls';
const FES_LOBBY_ADDON_HOST_CLASS = 'fes-lobby-player-addon-host';
const FES_ROOM_HYDRATION_TIMELINE_STORAGE_KEY = 'fesRoomHydrationTimeline';
const FES_ROOM_SURFACE_REPAIR_DELAY_MS = 300;
const FES_ROOM_SURFACE_REPAIR_MAX_ATTEMPTS = 40;
const {
  initializeStatisticsLifecycle,
  roomPlayersEnabled,
  roomMapsEnabled,
  roomCommentsEnabled,
  roomSelectionEnabled,
  roomStatsEnabled,
  roomCardsEnabled,
  roomSurfacesEnabled,
  profileFeaturesEnabled,
} = faceitAbsolute.statisticsLifecycle;
const { initializeProfileMounting, ensureProfileBlock, waitForProfileLayout, removeInlineBlock } =
  faceitAbsolute.profileMounting;

const measurePage = faceitAbsolute.pageDiagnostics?.wrap || ((_name, fn) => fn);
const routeMutations = measurePage('route-mutations', handleRouteMutations);
const profileMount = measurePage('profile-mount', insertInlineBlock);
const routeChange = measurePage('route-change', handleRouteChange);

const { activate, delay } = faceitAbsolute.contentRuntimeLifecycle.create({
  routeMutations,
  routeChange,
  ensureFaceitAbsoluteMounted,
  pause: pauseRuntimeWork,
  resume: resumeRuntimeWork,
});

initializeProfileMounting(profileMount);
initializeStatisticsLifecycle({
  start,
  removeInlineBlock,
  invalidateRoomHydration,
  clearRoomSurfaceRepair,
  removeLobbyStats,
  removeLobbyControls,
  removeMapStats,
  removeRoomActionsPanel,
  renderForCurrentUrl,
});

function start() {
  faceitAbsolute.pageDiagnostics?.initialize({ record: recordExtensionDiagnostic });
  faceitAbsolute.lobbyCards.publishRoomRuntimeIdentity();
  initializeAutoAccept();
  initializeAutoReload({
    getVisibleProfileNickname,
    scheduleRoomLobbyStats,
    waitForMapStatsLayout: scheduleRoomSurfaceRepair,
    waitForProfileLayout,
  });
  initializeReportAutomation({
    findLobbyPlayerCard,
    applyCurrentLobbyStats,
    refreshRoomActionsPanel,
  });
  initializeMapChatAutomation();
  faceitAbsolute.i18n.subscribe(() => {
    if (globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended()) return;
    refreshRoomActionsPanel();
    refreshPeriodControls();
  });
  activate();
}

function pauseRuntimeWork() {
  clearRoomSurfaceRepair();
  clearTimeout(fesState.roomLobbyApplyTimer);
  fesState.roomLobbyApplyTimer = null;
  invalidateRoomHydration();
  fesState.currentRoomLobbyPreloadingPeriods = new Set();
  fesState.currentRoomLobbyFailedPeriods = new Set();
  faceitAbsolute.profileMounting.pauseProfileMounting();
}

function resumeRuntimeWork(resume) {
  const sameRoom = fesState.currentRoomId === getRoomIdFromUrl(location.pathname);

  fesState.currentUrl = location.href;
  fesState.currentRouteStartedAt = Date.now();
  if (resume) faceitAbsolute.pageDiagnostics?.routeChange();
  renderForCurrentUrl();
  if (resume) faceitAbsolute.profileMounting.resumeProfileMounting();
  if (resume && sameRoom && fesState.currentRoomId) {
    if (!roomPlayersEnabled()) removeLobbyStats();
    if (!roomSelectionEnabled()) removeLobbyControls();
    if (!roomMapsEnabled()) removeMapStats();
    if (!roomStatsEnabled() && !roomSelectionEnabled()) removeRoomActionsPanel();
    if (roomStatsEnabled()) {
      scheduleRoomLobbyStats(fesState.currentRoomId);
      if (fesState.currentRoomMapPeriod !== FES_DEFAULT_LOBBY_PERIOD)
        void loadLobbyPlayersPeriods(fesState.currentRoomId, [fesState.currentRoomMapPeriod]);
    }
    scheduleMapChatAutomation();
  }
}

function handleRouteMutations(mutations) {
  if (globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended()) return;
  if (location.href !== fesState.currentUrl) return routeChange();
  const roomId = getRoomIdFromUrl(location.pathname);

  if (roomId && roomId === fesState.currentRoomId) wakeMapChatDiscovery();
  if (roomId && !roomSurfacesEnabled()) return;
  if (!roomId && !profileFeaturesEnabled()) return;
  const roomContext = roomId ? activateRoomSurfaceContext(roomId) : null;

  if (roomId && (roomContext.changed || mutationsContainRoomSurfaceChange(mutations))) {
    const retainedSurfaceDetached = [
      fesState.currentRoomActionsRoot,
      fesState.currentRoomMapRoot,
    ].some((root) => root && !root.isConnected);

    scheduleRoomSurfaceRepair(roomId, {
      immediate:
        roomContext.changed ||
        retainedSurfaceDetached ||
        mutationsContainOwnedRoomSurfaceRemoval(mutations),
      restart: true,
      ownerKey: roomContext.key,
      roomContext,
    });
  }
  if (roomId) return;
  // Scans the page for an open profile; a room never uses the result.
  const profileNickname = profileFeaturesEnabled() ? getActiveProfileNickname() : null;
  const onOverview = isProfileOverviewRoute(location.pathname);

  if (profileNickname && !onOverview) {
    if (document.querySelector(`#${FES_ROOT_ID}`)) removeInlineBlock();

    return;
  }
  if (profileNickname && onOverview && !document.querySelector(`#${FES_ROOT_ID}`)) {
    fesState.currentProfileNickname = profileNickname;
    waitForProfileLayout(profileNickname);
  }
}

function renderForCurrentUrl() {
  if (globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended()) return;
  faceitAbsolute.audioChat?.initializeAudioChat?.();
  faceitAbsolute.playerNotesFeature?.syncPlayerNotes?.();
  const roomId = getRoomIdFromUrl(location.pathname);
  const nickname = getActiveProfileNickname();

  if (roomId && roomCardsEnabled()) document.documentElement.dataset.fesRoomLayoutActive = 'true';
  else delete document.documentElement.dataset.fesRoomLayoutActive;

  if (roomId) {
    const roomContext = activateRoomSurfaceContext(roomId);
    const overlayNickname = getVisibleProfileNickname();

    if (overlayNickname && overlayNickname !== fesState.currentProfileNickname) {
      fesState.currentProfileNickname = overlayNickname;
      removeInlineBlock();
      waitForProfileLayout(overlayNickname);
    } else if (!overlayNickname) {
      removeInlineBlock();
      fesState.currentProfileNickname = null;
    }
    if (roomId === fesState.currentRoomId) {
      applyClientLobbyFallbackStats(roomId, roomContext);
      scheduleRoomSurfaceRepair(roomId, {
        immediate: roomContext.changed,
        restart: true,
        ownerKey: roomContext.key,
      });

      return;
    }
    if (fesState.currentRoomId) faceitAbsolute.playerInsights?.leave?.();
    fesState.currentRoomId = roomId;
    fesState.currentRoomLobbyPeriod = FES_DEFAULT_LOBBY_PERIOD;
    fesState.currentRoomLobbyDataByPeriod = new Map();
    fesState.currentRoomLobbyPlayers = [];
    fesState.currentRoomLobbyPlayerJobs = new Set();
    fesState.currentRoomLobbyPreloadingPeriods = new Set();
    fesState.currentRoomLobbyFailedPeriods = new Set();
    fesState.currentRoomLobbyCardsByPlayerId = new Map();
    fesState.currentRoomReportPlayers = new Map();
    fesState.currentRoomReportStatus = '';
    fesState.currentRoomMapPeriod = FES_DEFAULT_LOBBY_PERIOD;
    beginRoomHydration(roomId);
    fesState.lastRoomMapChatKey = '';
    fesState.lastRoomAutoChatKey = '';
    clearTimeout(fesState.currentRoomMapChatTimer);
    fesState.currentRoomMapChatTimer = null;
    fesState.currentRoomMapDataByPeriod = new Map();
    fesState.currentRoomMapChatDiscoveryAttempts = 0;
    fesState.roomChatAttemptKeys = {};
    fesState.roomChatDiagnosticKeys = new Set();
    fesState.currentRoomLobbyRetryAttempts = 0;
    fesState.currentRoomLobbyRetryAfter = 0;
    clearTimeout(fesState.roomLobbyApplyTimer);
    fesState.roomLobbyApplyTimer = null;
    clearRoomSurfaceRepair();
    removeLobbyStats();
    removeLobbyControls();
    removeMapStats();
    removeRoomActionsPanel();
    scheduleRoomSurfaceRepair(roomId, { ownerKey: roomContext.key });
    applyClientLobbyFallbackStats(roomId, roomContext);
    scheduleRoomSurfaceRepair(roomId, { ownerKey: roomContext.key });
    waitForRoomLayout(roomId);
    scheduleMapChatAutomation();

    return;
  }

  if (fesState.currentRoomId) faceitAbsolute.playerInsights?.leave?.();
  fesState.currentRoomId = null;
  fesState.currentRoomSurfaceOwner = null;
  fesState.currentRoomSurfaceOwnerKey = null;
  fesState.lastRoomMapChatKey = '';
  fesState.lastRoomAutoChatKey = '';
  clearTimeout(fesState.currentRoomMapChatTimer);
  fesState.currentRoomMapChatTimer = null;
  fesState.currentRoomLobbyDataByPeriod = new Map();
  fesState.currentRoomLobbyPlayers = [];
  fesState.currentRoomLobbyPlayerJobs = new Set();
  fesState.currentRoomLobbyPreloadingPeriods = new Set();
  fesState.currentRoomLobbyFailedPeriods = new Set();
  fesState.currentRoomLobbyCardsByPlayerId = new Map();
  fesState.currentRoomReportPlayers = new Map();
  fesState.currentRoomReportStatus = '';
  fesState.currentRoomMapPeriod = FES_DEFAULT_LOBBY_PERIOD;
  fesState.currentRoomMapDataByPeriod = new Map();
  invalidateRoomHydration();
  fesState.currentRoomMapChatDiscoveryAttempts = 0;
  fesState.roomChatAttemptKeys = {};
  fesState.roomChatDiagnosticKeys = new Set();
  fesState.currentRoomLobbyRetryAfter = 0;
  clearTimeout(fesState.roomLobbyApplyTimer);
  fesState.roomLobbyApplyTimer = null;
  clearRoomSurfaceRepair();
  removeLobbyStats();
  removeLobbyControls();
  removeMapStats();
  removeRoomActionsPanel();

  if (!nickname) {
    removeInlineBlock();
    fesState.currentProfileNickname = null;

    return;
  }

  if (!isProfileOverviewRoute(location.pathname)) {
    removeInlineBlock();
    fesState.currentProfileNickname = nickname;

    return;
  }

  if (nickname === fesState.currentProfileNickname && document.querySelector(`#${FES_ROOT_ID}`))
    return ensureProfileBlock(nickname);
  fesState.currentProfileNickname = nickname;
  removeInlineBlock();
  waitForProfileLayout(nickname);
}

function ensureFaceitAbsoluteMounted() {
  if (globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended()) return;
  faceitAbsolute?.profileBackgroundFeature?.syncProfileMainColumnMetrics?.();
  const roomId = getRoomIdFromUrl(location.pathname);

  if (!roomSurfacesEnabled() && !profileFeaturesEnabled()) return;
  const pathNickname = getNicknameFromProfileUrl(location.pathname);
  const overlayNickname = getVisibleProfileNickname();
  const signature = `${location.href}|${roomId || ''}|${pathNickname || overlayNickname || ''}`;

  if (signature !== fesState.lastRouteSignature) {
    fesState.lastRouteSignature = signature;
    fesState.currentRouteStartedAt = Date.now();
  }

  const activeNickname = pathNickname || overlayNickname;

  if (!roomId && fesState.currentRoomId) {
    renderForCurrentUrl();

    return;
  }

  if (!roomId && activeNickname && isProfileOverviewRoute(location.pathname)) {
    ensureProfileBlock(activeNickname);
  } else if (!roomId && activeNickname && !isProfileOverviewRoute(location.pathname)) {
    if (document.querySelector(`#${FES_ROOT_ID}`)) removeInlineBlock();
    fesState.currentProfileNickname = activeNickname;
  } else if (activeNickname && activeNickname !== fesState.currentProfileNickname) {
    fesState.currentProfileNickname = activeNickname;
    removeInlineBlock();
    if (isProfileOverviewRoute(location.pathname)) waitForProfileLayout(activeNickname);
  } else if (
    activeNickname &&
    isProfileOverviewRoute(location.pathname) &&
    !document.querySelector(`#${FES_ROOT_ID}`)
  ) {
    waitForProfileLayout(activeNickname);
  } else if (!overlayNickname && roomId) {
    removeInlineBlock();
    fesState.currentProfileNickname = null;
  }

  if (roomId) {
    if (!roomSurfacesEnabled()) return;
    if (roomId !== fesState.currentRoomId) {
      renderForCurrentUrl();

      return;
    }
    const roomContext = activateRoomSurfaceContext(roomId);
    const actionsRoot = fesState.currentRoomActionsRoot;
    const mapRoot = fesState.currentRoomMapRoot;
    const nativeHolderSelector = 'div[class*="styles__Holder-sc-3a6c9dc6"]';
    const nativeHolderCount = queryRoomSurfaceElements(
      roomContext.owner,
      nativeHolderSelector
    ).length;
    const addonHostCount = queryRoomSurfaceElements(
      roomContext.owner,
      `.${FES_LOBBY_ADDON_HOST_CLASS}`
    ).length;

    if (
      roomContext.changed ||
      (roomSelectionEnabled() &&
        (!actionsRoot || !isElementWithinRoomSurfaceOwner(actionsRoot, roomContext.owner))) ||
      (faceitAbsolute.statisticsLifecycle.roomMapPanelEnabled() &&
        (!mapRoot || !isElementWithinRoomSurfaceOwner(mapRoot, roomContext.owner))) ||
      (actionsRoot && mapRoot && actionsRoot.nextElementSibling !== mapRoot) ||
      (roomCardsEnabled() && nativeHolderCount > 0 && addonHostCount !== nativeHolderCount)
    )
      scheduleRoomSurfaceRepair(roomId, {
        immediate: roomContext.changed,
        restart: true,
        ownerKey: roomContext.key,
      });
  }
}

function activateRoomSurfaceContext(roomId) {
  const context = resolveRoomSurfaceContext(roomId, fesState.currentRoomSurfaceOwner);
  const changed = context.key !== fesState.currentRoomSurfaceOwnerKey;

  fesState.currentRoomSurfaceOwner = context.owner;
  fesState.currentRoomSurfaceOwnerKey = context.key;

  return { ...context, changed };
}

function insertInlineBlock(targetNickname, options) {
  if (!profileFeaturesEnabled()) return true;
  if (!isProfileOverviewRoute(location.pathname)) {
    removeInlineBlock();

    return true;
  }

  const existingRoot = document.querySelector(`#${FES_ROOT_ID}`);

  if (existingRoot) {
    const mountedNickname = existingRoot.getAttribute('data-fes-profile-nickname') || '';
    const isSameProfile = normalizeText(mountedNickname) === normalizeText(targetNickname);

    if (isSameProfile && canReuseProfileBlock(existingRoot)) {
      ensureProfileRootPlacement(existingRoot, targetNickname);

      return true;
    }
    faceitAbsolute.profileStatsFeature.stopProfileStats?.(existingRoot);
    faceitAbsolute.profileEncountersFeature.stopEncounterStats?.(existingRoot);
    faceitAbsolute.demoUploadFeature?.disposeDemoUploadDashboard?.(existingRoot);
    existingRoot.remove();
  }

  const placement = findProfilePlacement(targetNickname);

  if (!placement?.anchor?.parentElement) return false;

  const root = document.createElement('section');

  root.id = FES_ROOT_ID;
  root.className = 'fes-root';
  root.dataset.fesProfileNickname = normalizeText(targetNickname);
  root.dataset.fesProfileSection = options.section || '';
  setSafeHtml(root, renderInlineBlocks(targetNickname, options));

  const insertPosition = /** @type {'beforebegin' | 'afterbegin' | 'beforeend' | 'afterend'} */ (
    placement.position
  );

  placement.anchor.insertAdjacentElement(insertPosition, root);
  faceitAbsolute.pageDiagnostics?.ready('profile');
  if (options.playerEnabled)
    loadProfileStats(root.querySelector('.fes-card--profile'), targetNickname);
  if (options.section)
    loadEncounterStats(root.querySelector('.fes-card--encounters'), targetNickname);

  return true;
}

function waitForRoomLayout(roomId) {
  if (!roomSurfacesEnabled()) return;
  scheduleRoomSurfaceRepair(roomId, { immediate: true, restart: true });
  applyClientLobbyFallbackStats(roomId);
  loadRoomLobbyStats(roomId);
}

function scheduleRoomSurfaceRepair(
  roomId,
  { immediate = false, restart = false, ownerKey = '', roomContext: nextRoomContext = null } = {}
) {
  if (globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended() || !roomSurfacesEnabled())
    return false;
  if (!roomId || fesState.currentRoomId !== roomId) return false;
  const roomContext = nextRoomContext || activateRoomSurfaceContext(roomId);

  if (ownerKey && ownerKey !== roomContext.key) {
    immediate = true;
    restart = true;
  }
  ownerKey = roomContext.key;
  if (
    fesState.roomSurfaceRepairRoomId !== roomId ||
    fesState.roomSurfaceRepairOwnerKey !== ownerKey
  ) {
    clearRoomSurfaceRepair();
    fesState.roomSurfaceRepairRoomId = roomId;
    fesState.roomSurfaceRepairOwnerKey = ownerKey;
  }
  if (restart) {
    const now = Date.now();
    const canStartFresh =
      !fesState.roomSurfaceRepairDeadline ||
      (now >= fesState.roomSurfaceRepairDeadline &&
        (immediate ||
          now - fesState.roomSurfaceRepairLastWakeAt >= FES_ROOM_SURFACE_REPAIR_DELAY_MS * 2));

    fesState.roomSurfaceRepairLastWakeAt = now;
    if (now >= fesState.roomSurfaceRepairDeadline && !canStartFresh) {
      clearTimeout(fesState.roomSurfaceRepairTimer);
      fesState.roomSurfaceRepairTimer = setTimeout(
        () => scheduleRoomSurfaceRepair(roomId, { immediate: true, restart: true, ownerKey }),
        FES_ROOM_SURFACE_REPAIR_DELAY_MS * 2
      );

      return false;
    }
    if (canStartFresh) {
      fesState.roomSurfaceRepairAttempts = 0;
      fesState.roomSurfaceRepairDeadline =
        now + FES_ROOM_SURFACE_REPAIR_DELAY_MS * FES_ROOM_SURFACE_REPAIR_MAX_ATTEMPTS;
    }
  }
  clearTimeout(fesState.roomSurfaceRepairTimer);
  fesState.roomSurfaceRepairTimer = setTimeout(
    () => {
      fesState.roomSurfaceRepairTimer = null;
      runRoomSurfaceRepair(roomId, ownerKey);
    },
    immediate ? 0 : FES_ROOM_SURFACE_REPAIR_DELAY_MS
  );

  return false;
}

function runRoomSurfaceRepair(roomId, ownerKey = fesState.currentRoomSurfaceOwnerKey) {
  if (!roomSurfacesEnabled()) return false;
  if (!roomId || fesState.currentRoomId !== roomId) return false;
  const roomContext = activateRoomSurfaceContext(roomId);

  if (roomContext.key !== ownerKey) {
    scheduleRoomSurfaceRepair(roomId, {
      immediate: true,
      restart: true,
      ownerKey: roomContext.key,
    });

    return false;
  }
  if (deferExpiredRoomSurfaceRepairUntilQuiet(roomId, ownerKey)) return false;
  const lobbyCardsFound = applyClientLobbyFallbackStats(roomId, roomContext);
  const surfacesReady = ensureRoomMapStatsSurfaces(roomId, roomContext);
  const cached = fesState.currentRoomLobbyDataByPeriod.get(fesState.currentRoomLobbyPeriod);

  if (cached && isRoomLobbyPeriodComplete(fesState.currentRoomLobbyPeriod)) {
    if (
      queryRoomSurfaceElements(
        roomContext.owner,
        `.${FES_LOBBY_STATS_CLASS}[data-placeholder="true"]`
      ).length
    ) {
      applyRoomLobbyStatsNow(roomId, fesState.currentRoomLobbyPeriod, cached);
    }
  } else if (lobbyCardsFound) {
    scheduleRoomLobbyStats(roomId);
  }
  if (
    surfacesReady &&
    (!roomCardsEnabled() ||
      isLobbyAddonSurfaceComplete(FES_LOBBY_ADDON_HOST_CLASS, roomContext.owner, ownerKey, {
        stats: roomPlayersEnabled(),
        selection: roomSelectionEnabled(),
        comments: roomCommentsEnabled(),
      }))
  ) {
    fesState.roomSurfaceRepairAttempts = 0;
    fesState.roomSurfaceRepairDeadline = 0;

    return true;
  }
  fesState.roomSurfaceRepairAttempts += 1;
  if (
    fesState.roomSurfaceRepairAttempts >= FES_ROOM_SURFACE_REPAIR_MAX_ATTEMPTS ||
    Date.now() >= fesState.roomSurfaceRepairDeadline
  )
    return false;
  fesState.roomSurfaceRepairTimer = setTimeout(() => {
    fesState.roomSurfaceRepairTimer = null;
    runRoomSurfaceRepair(roomId, ownerKey);
  }, FES_ROOM_SURFACE_REPAIR_DELAY_MS);

  return false;
}

function deferExpiredRoomSurfaceRepairUntilQuiet(roomId, ownerKey) {
  const deadline = fesState.roomSurfaceRepairDeadline;

  if (!deadline) return false;
  const now = Date.now();

  if (now < deadline) return false;
  const quietUntil = fesState.roomSurfaceRepairLastWakeAt + FES_ROOM_SURFACE_REPAIR_DELAY_MS * 2;

  if (now < quietUntil) {
    clearTimeout(fesState.roomSurfaceRepairTimer);
    fesState.roomSurfaceRepairTimer = setTimeout(() => {
      fesState.roomSurfaceRepairTimer = null;
      runRoomSurfaceRepair(roomId, ownerKey);
    }, quietUntil - now);

    return true;
  }

  return false;
}

function clearRoomSurfaceRepair() {
  clearTimeout(fesState.roomSurfaceRepairTimer);
  fesState.roomSurfaceRepairTimer = null;
  fesState.roomSurfaceRepairAttempts = 0;
  fesState.roomSurfaceRepairDeadline = 0;
  fesState.roomSurfaceRepairRoomId = null;
  fesState.roomSurfaceRepairOwnerKey = null;
}

function ensureRoomMapStatsSurfaces(roomId, roomContext = activateRoomSurfaceContext(roomId)) {
  if (!roomId || fesState.currentRoomId !== roomId) return false;
  if (roomContext.key !== fesState.currentRoomSurfaceOwnerKey) return false;
  const needsMap = faceitAbsolute.statisticsLifecycle.roomMapPanelEnabled();
  const needsActions = roomSelectionEnabled();

  if (!needsMap) removeMapStats();
  if (!needsActions) removeRoomActionsPanel();
  if (!needsMap && !needsActions) return true;
  const { owner, key: ownerKey } = roomContext;
  const placement = findMapStatsPlacement(owner);

  if (!placement?.anchor?.parentElement) {
    for (const root of [fesState.currentRoomActionsRoot, fesState.currentRoomMapRoot]) {
      if (root?.isConnected && !isElementWithinRoomSurfaceOwner(root, owner)) root.remove();
    }

    return needsMap && needsActions && isRoomSurfacePairComplete(roomId, owner, ownerKey);
  }
  recordRoomHydrationMilestone(roomId, 'placement-found');
  let mapRoot = needsMap ? claimRoomSurfaceRoot(FES_MAP_STATS_ID, roomId, owner, ownerKey) : null;
  let actionsRoot = needsActions
    ? claimRoomSurfaceRoot(
        FES_ROOM_ACTIONS_ID,
        roomId,
        owner,
        ownerKey,
        (root) => root.nextElementSibling === mapRoot
      )
    : null;
  let rootInserted = false;
  let mapNeedsHydration = !mapRoot?.isConnected || !isElementWithinRoomSurfaceOwner(mapRoot, owner);

  if (needsMap && !mapRoot) {
    mapRoot = document.createElement('section');
    mapRoot.id = FES_MAP_STATS_ID;
    mapRoot.className = 'fes-map-stats';
    mapRoot.dataset.roomId = roomId;
    mapRoot.dataset.roomOwnerKey = ownerKey;
    setSafeHtml(mapRoot, renderMapStatsWaiting());
    mapRoot.addEventListener('click', (event) => event.stopPropagation());
    mapRoot.addEventListener('pointerdown', (event) => event.stopPropagation(), true);
    mapRoot.addEventListener('mousedown', (event) => event.stopPropagation(), true);
    rootInserted = true;
    mapNeedsHydration = true;
    fesState.currentRoomMapRoot = mapRoot;
  }
  if (needsActions && !actionsRoot) {
    actionsRoot = document.createElement('section');
    actionsRoot.id = FES_ROOM_ACTIONS_ID;
    actionsRoot.className = 'fes-room-actions';
    actionsRoot.dataset.roomId = roomId;
    actionsRoot.dataset.roomOwnerKey = ownerKey;
    actionsRoot.addEventListener('click', stopRoomActionNavigation);
    actionsRoot.addEventListener('pointerdown', stopRoomActionNavigation, true);
    actionsRoot.addEventListener('mousedown', stopRoomActionNavigation, true);
    rootInserted = true;
    fesState.currentRoomActionsRoot = actionsRoot;
  }
  if (!isRoomSurfacePairAtPlacement(actionsRoot, mapRoot, placement)) {
    const insertPosition = /** @type {'beforebegin' | 'afterbegin' | 'beforeend' | 'afterend'} */ (
      placement.position
    );

    placement.anchor.insertAdjacentElement(insertPosition, mapRoot || actionsRoot);
    rootInserted = true;
  }
  if (
    actionsRoot &&
    mapRoot &&
    (actionsRoot.parentElement !== mapRoot.parentElement ||
      actionsRoot.nextElementSibling !== mapRoot)
  ) {
    mapRoot.insertAdjacentElement('beforebegin', actionsRoot);
    rootInserted = true;
  }
  if (rootInserted) recordRoomHydrationMilestone(roomId, 'root-inserted');
  if (rootInserted) refreshRoomActionsPanel();
  if (needsMap) hydrateRoomPeriodControls();
  if (mapNeedsHydration) scheduleRoomMapStats(roomId);

  return true;
}

/**
 * @param {string} rootId DOM id distinguishing the actions and map surfaces.
 * @param {string} roomId Ownership value for the active room lifecycle.
 * @param {Document | Element} owner Current visible room surface owner.
 * @param {string} ownerKey Current room surface generation key.
 * @param {(root: HTMLElement) => boolean} [isPreferred] Preferred connected placement predicate.
 * @returns {HTMLElement | null} Canonical retained room surface.
 */
function claimRoomSurfaceRoot(rootId, roomId, owner, ownerKey, isPreferred = () => false) {
  const roots = /** @type {HTMLElement[]} */ (Array.from(document.querySelectorAll(`#${rootId}`)));
  const owned = roots.filter((root) => root.getAttribute('data-room-id') === roomId);
  const ownerRoots = owned.filter((root) => isElementWithinRoomSurfaceOwner(root, owner));
  let retainedRoot = null;

  if (rootId === FES_MAP_STATS_ID) retainedRoot = fesState.currentRoomMapRoot;
  if (rootId === FES_ROOM_ACTIONS_ID) retainedRoot = fesState.currentRoomActionsRoot;
  const retainedOwned =
    retainedRoot?.getAttribute?.('data-room-id') === roomId ? retainedRoot : null;
  const keep =
    ownerRoots.find(isPreferred) ||
    ownerRoots[0] ||
    (retainedOwned && isPreferred(retainedOwned) ? retainedOwned : null) ||
    retainedOwned ||
    owned.find((root) => root.isConnected) ||
    owned[0] ||
    null;

  for (const root of roots) {
    if (root !== keep) root.remove();
  }
  if (keep) {
    keep.dataset.roomId = roomId;
    keep.dataset.roomOwnerKey = ownerKey;
  }

  if (rootId === FES_MAP_STATS_ID) fesState.currentRoomMapRoot = keep;
  if (rootId === FES_ROOM_ACTIONS_ID) fesState.currentRoomActionsRoot = keep;

  return /** @type {HTMLElement | null} */ (keep);
}

function isRoomSurfacePairAtPlacement(actionsRoot, mapRoot, placement) {
  const first = actionsRoot || mapRoot;
  const last = mapRoot || actionsRoot;

  if (!first || !placement?.anchor) return false;
  if (actionsRoot && mapRoot && actionsRoot.nextElementSibling !== mapRoot) return false;
  if (placement.position === 'beforebegin') return last.nextElementSibling === placement.anchor;
  if (placement.position === 'afterend') return placement.anchor.nextElementSibling === first;
  if (placement.position === 'afterbegin') return placement.anchor.firstElementChild === first;
  if (placement.position === 'beforeend') return placement.anchor.lastElementChild === last;

  return false;
}

function refreshRoomActionsPanel() {
  if (globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended()) return;
  const root = fesState.currentRoomActionsRoot;

  if (!root || !isElementWithinRoomSurfaceOwner(root, fesState.currentRoomSurfaceOwner)) return;
  const selectedCount = fesState.currentRoomReportPlayers.size;

  root.hidden = !roomSelectionEnabled() || selectedCount === 0;
  setSafeHtml(
    root,
    `
    ${
      roomSelectionEnabled()
        ? `<div class="fes-room-actions__head">
      <strong>${escapeHtml(t('reportPanelTitle'))}</strong>
      <span>${escapeHtml(t('reportSelected'))}: ${selectedCount}</span>
    </div>
    <div class="fes-room-actions__controls">
      <select class="fes-room-actions__reason" aria-label="${escapeHtml(t('sendReport'))}">
        ${renderReportReasonOptions()}
      </select>
      <button class="fes-room-actions__send" type="button" ${selectedCount && !isReportSending() ? '' : 'disabled'}>
        ${escapeHtml(t('sendReport'))}
      </button>
    </div>
    `
        : ''
    }
    ${roomSelectionEnabled() && fesState.currentRoomReportStatus ? `<em>${escapeHtml(fesState.currentRoomReportStatus)}</em>` : ''}
  `
  );
  root.querySelector('.fes-room-actions__reason')?.addEventListener('change', (event) => {
    event.preventDefault();
    event.stopPropagation();
    const select = /** @type {HTMLSelectElement} */ (event.currentTarget);

    setReportReason(select.value || 'griefing');
  });
  root.querySelector('.fes-room-actions__send')?.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation?.();
    void sendSelectedReports();
  });
  hydrateRoomPeriodControls();
}

function stopRoomActionNavigation(event) {
  if (event.target?.closest?.('.fes-room-actions__reason')) {
    stopLobbyControlsNavigation(event);

    return;
  }

  event.preventDefault();
  stopLobbyControlsNavigation(event);
}

function loadRoomMapStats(roomId, root) {
  if (!roomMapsEnabled()) return;
  const period = fesState.currentRoomMapPeriod;

  if (fesState.currentRoomMapDataByPeriod.has(period)) {
    root.dataset.period = String(period);
    upsertMapStats(root, fesState.currentRoomMapDataByPeriod.get(period));

    return;
  }
  if (root.dataset.period !== String(period)) {
    root.dataset.period = String(period);
    setSafeHtml(root, renderMapStatsLoading(period));
  }
  if (fesState.currentRoomLobbyFailedPeriods.has(period)) {
    setSafeHtml(root, faceitAbsolute.mapStatsRender.renderMapStatsUnavailable(renderRoomPeriod()));
    refreshPeriodControls();

    return;
  }
  if (!root.querySelector('.fes-map-stats__list')) {
    setSafeHtml(root, renderMapStatsLoading(period));
  } else {
    refreshPeriodControls();
  }
  scheduleRoomLobbyStats(roomId);
}

function upsertMapStats(root, data) {
  if (!roomMapsEnabled()) return;
  const maps = Array.isArray(data && data.maps) ? data.maps : [];

  // Пустые карты не затирают выбранный период: при переключении старые строки заменены загрузкой.
  if (maps.length === 0) {
    recordExtensionDiagnostic({
      kind: 'room-map-stats-empty-payload',
      period: fesState.currentRoomMapPeriod,
    });
    const list = root.querySelector('.fes-map-stats__list');

    if (!list || list.children.length === 0) {
      setSafeHtml(root, renderMapStatsLoading(fesState.currentRoomMapPeriod));
    }

    return;
  }

  if (!root.querySelector('.fes-map-stats__list')) {
    setSafeHtml(root, renderMapStats(data));
    hydrateMapTooltips(root);
    recordFirstMapStatsRow(root);

    return;
  }

  const head = root.querySelector('.fes-map-stats__head');

  if (head) {
    setSafeHtml(head, renderMapStatsTitle());
  }

  const loading = root.querySelector('.fes-map-stats__loading');

  loading?.remove();

  const list = root.querySelector('.fes-map-stats__list');

  if (list) {
    list.classList.remove('fes-map-stats__list--skeleton');
    list.removeAttribute('aria-hidden');
    setSafeHtml(list, (data.maps || []).map(renderMapStatsRow).join(''));
    recordFirstMapStatsRow(root);
  }

  hydrateMapTooltips(root);
  refreshPeriodControls();
}

function recordFirstMapStatsRow(root) {
  const list = root.querySelector('.fes-map-stats__list');

  if (list?.firstElementChild && fesState.currentRoomId) {
    recordRoomHydrationMilestone(fesState.currentRoomId, 'first-real-row', list.children.length);
    faceitAbsolute.pageDiagnostics?.ready('lobby');
  }
}

function beginRoomHydration(roomId) {
  fesState.currentRoomHydrationGeneration += 1;
  fesState.currentRoomHydrationMilestones = new Set();
  fesState.currentRoomHydrationTimeline = Object.freeze([]);
  recordRoomHydrationMilestone(roomId, 'content-script-start');
}

function invalidateRoomHydration() {
  fesState.currentRoomHydrationGeneration += 1;
  fesState.currentRoomHydrationMilestones = new Set();
  fesState.currentRoomHydrationTimeline = Object.freeze([]);
}

function isCurrentRoomHydration(roomId, generation) {
  return (
    !globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended() &&
    roomStatsEnabled() &&
    fesState.currentRoomId === roomId &&
    fesState.currentRoomHydrationGeneration === generation
  );
}

function scheduleRoomMapStats(roomId) {
  if (!roomMapsEnabled()) return;
  const root = fesState.currentRoomMapRoot;

  if (
    !root ||
    fesState.currentRoomId !== roomId ||
    !isElementWithinRoomSurfaceOwner(root, fesState.currentRoomSurfaceOwner)
  )
    return;
  loadRoomMapStats(roomId, root);
}

function recordExtensionDiagnostic(entry = {}) {
  try {
    const safeEntry = sanitizeDiagnosticEntry(entry);

    chrome.runtime.sendMessage({ type: 'fesExtensionDiagnosticRecord', payload: safeEntry }, () => {
      void chrome.runtime.lastError;
    });
  } catch {}
}

function recordRoomHydrationMilestone(
  roomId,
  status,
  count = 0,
  message = '',
  generation = fesState.currentRoomHydrationGeneration
) {
  if (!roomId || !status || !isCurrentRoomHydration(roomId, generation)) return;
  fesState.currentRoomHydrationMilestones ||= new Set();
  const milestoneKey = `${generation}:${status}`;

  if (fesState.currentRoomHydrationMilestones.has(milestoneKey)) return;
  fesState.currentRoomHydrationMilestones.add(milestoneKey);
  const event = Object.freeze({
    ts: Date.now(),
    status: sanitizeDiagnosticText(status, 40),
    count: Number(count) || 0,
    message: sanitizeDiagnosticText(message, 80),
  });
  const events = Object.freeze([...(fesState.currentRoomHydrationTimeline || []), event]);
  const snapshot = Object.freeze({
    roomId: sanitizeDiagnosticText(roomId, 80),
    generation,
    events,
  });

  fesState.currentRoomHydrationTimeline = events;
  fesState.roomHydrationWriteQueue = Promise.resolve(fesState.roomHydrationWriteQueue)
    .catch(() => {})
    .then(() => persistRoomHydrationTimeline(snapshot));
  recordExtensionDiagnostic({
    category: 'roomHydration',
    status,
    roomId,
    count,
  });
}

function persistRoomHydrationTimeline(snapshot) {
  try {
    const pending = chrome.storage.local.set({
      [FES_ROOM_HYDRATION_TIMELINE_STORAGE_KEY]: snapshot,
    });

    return pending?.then ? pending.catch(() => {}) : Promise.resolve();
  } catch {
    return Promise.resolve();
  }
}

function sanitizeDiagnosticEntry(entry = {}) {
  return globalThis.FES_BACKGROUND_DIAGNOSTICS.prepare(entry);
}

function sanitizeDiagnosticText(value, maxLength) {
  return String(value || '')
    .replace(/https?:\/\/\S+/g, '[url]')
    .replace(/[A-Za-z0-9_-]{32,}/g, '[id]')
    .slice(0, maxLength);
}

function renderMapStatsWaiting(period = fesState.currentRoomMapPeriod) {
  return roomMapsEnabled()
    ? renderMapStatsLoading(period, 'mapStatsWaiting', 1)
    : faceitAbsolute.mapStatsRender.renderMapStatsHeader(renderRoomPeriod());
}

function renderMapStatsLoading(period = fesState.currentRoomMapPeriod, message, loaded) {
  return faceitAbsolute.mapStatsRender.renderMapStatsLoadingContent(
    period,
    renderRoomPeriod(),
    message,
    loaded
  );
}

function renderMapStats(data) {
  return faceitAbsolute.mapStatsRender.renderMapStatsContent(
    data,
    fesState.currentRoomMapPeriod,
    renderRoomPeriod()
  );
}

function renderRoomPeriod() {
  if (!roomStatsEnabled()) return '';

  return `<div class="fes-room-period">
    <span class="fes-room-period__copy">
      <strong>${escapeHtml(t('periodLabel'))}</strong>
    </span>
    ${renderRoomPeriodControl(fesState.currentRoomMapPeriod)}
  </div>`;
}

function renderRoomPeriodControl(selectedPeriod) {
  return `
    <div class="fes-lobby-period" role="group" data-fes-i18n-aria-label="periodLabel" aria-label="${escapeHtml(t('periodLabel'))}">
      ${FES_LOBBY_PERIODS.map(
        (period) => `
        <button class="fes-lobby-period__button ${period === selectedPeriod ? 'is-active' : ''}" type="button" data-room-period="${period}" data-period-ready="${isRoomPeriodReady(period)}" data-disabled-reason="${escapeHtml(getLobbyPeriodDisabledReason(period))}" ${fesState.currentRoomLobbyPreloadingPeriods.has(period) ? 'disabled' : ''}>
          ${period}
        </button>
      `
      ).join('')}
    </div>
  `;
}

let roomPeriodDelegationBound = false;

function hydrateRoomPeriodControls() {
  // Capture delegation survives FACEIT replacing period buttons.
  if (roomPeriodDelegationBound) return;
  roomPeriodDelegationBound = true;
  document.addEventListener(
    'click',
    (event) => {
      const button = /** @type {HTMLButtonElement} */ (
        /** @type {HTMLElement | null} */ (event.target)?.closest?.('[data-room-period]')
      );

      if (!button) return;
      handleRoomPeriodClick(button, event);
    },
    true
  );
}

function handleRoomPeriodClick(button, event) {
  if (globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended()) return;
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation?.();
  const nextPeriod = Number(button.dataset.roomPeriod);

  if (
    button.disabled ||
    !FES_LOBBY_PERIODS.includes(nextPeriod) ||
    (nextPeriod === fesState.currentRoomMapPeriod && isRoomStatsPeriodComplete(nextPeriod))
  )
    return;
  fesState.currentRoomMapPeriod = /** @type {import('./types/content-state.js').LobbyPeriod} */ (
    nextPeriod
  );
  setLobbyStatsPeriod(nextPeriod);
  refreshPeriodControls();
  if (fesState.currentRoomId) scheduleRoomMapStats(fesState.currentRoomId);
}

function handleRouteChange() {
  if (
    globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended() ||
    location.href === fesState.currentUrl
  )
    return;
  faceitAbsolute.matchmakingButtonText?.apply();
  faceitAbsolute.pageDiagnostics?.routeChange();
  fesState.currentUrl = location.href;
  fesState.currentRouteStartedAt = Date.now();
  renderForCurrentUrl();
}

function scheduleRoomLobbyStats(roomId, delayMs = 250, replace = false) {
  if (globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended() || !roomStatsEnabled()) return;
  if (fesState.roomLobbyApplyTimer) {
    if (!replace) return;
    clearTimeout(fesState.roomLobbyApplyTimer);
  }
  fesState.roomLobbyApplyTimer = setTimeout(() => {
    fesState.roomLobbyApplyTimer = null;
    if (fesState.currentRoomId !== roomId) return;
    if (Date.now() < fesState.currentRoomLobbyRetryAfter)
      return applyClientLobbyFallbackStats(roomId);
    const cached = fesState.currentRoomLobbyDataByPeriod.get(fesState.currentRoomLobbyPeriod);

    if (
      cached &&
      (isRoomLobbyPeriodComplete(fesState.currentRoomLobbyPeriod) ||
        cached.players?.some((player) => !player.playerId.startsWith('client:')))
    ) {
      applyRoomLobbyStatsNow(roomId, fesState.currentRoomLobbyPeriod, cached);
      ensureLobbyPeriodLoading(roomId, fesState.currentRoomLobbyPeriod);

      return;
    }

    loadRoomLobbyStats(roomId);
  }, delayMs);
}

async function loadRoomLobbyStats(roomId) {
  if (!roomStatsEnabled()) return;
  const generation = fesState.currentRoomHydrationGeneration;
  const loadingId = `${generation}:${roomId}:players`;

  if (!isCurrentRoomHydration(roomId, generation)) return;
  if (fesState.currentRoomLoadingId === loadingId) return;
  if (Date.now() < fesState.currentRoomLobbyRetryAfter) return;
  fesState.currentRoomLoadingId = loadingId;
  const preloadingPeriods = fesState.currentRoomLobbyPreloadingPeriods;
  const requestedPeriods = [...FES_LOBBY_PERIODS];

  for (const period of requestedPeriods) {
    fesState.currentRoomLobbyFailedPeriods.delete(period);
    if (period !== FES_DEFAULT_LOBBY_PERIOD) preloadingPeriods.add(period);
  }
  refreshPeriodControls();
  recordRoomHydrationMilestone(roomId, 'api-start', 0, '', generation);
  try {
    // Request all lobby periods in one round-trip so the backend fetches each player's
    // 20-match history/stats once instead of tripling upstream FACEIT API calls.
    const data = await fetchBackendJson(
      `/match/${encodeURIComponent(roomId)}/lobby-stats?periods=${requestedPeriods.join(',')}`
    );

    if (!isCurrentRoomHydration(roomId, generation)) return;
    recordRoomHydrationMilestone(roomId, 'api-end', 0, 'success', generation);
    const players = mergeRoomLobbyStatsData(data);

    for (const period of requestedPeriods) {
      if (!isRoomStatsPeriodComplete(period)) {
        fesState.currentRoomLobbyFailedPeriods.add(period);
      }
      preloadingPeriods.delete(period);
    }

    fesState.currentRoomLobbyRetryAttempts = 0;
    fesState.currentRoomLobbyRetryAfter = 0;
    scheduleRoomMapStats(roomId);
    refreshPeriodControls();
    if (!players.length || fesState.currentRoomId !== roomId) return;
    const activePeriod = fesState.currentRoomLobbyPeriod;

    await applyRoomLobbyStats(
      roomId,
      activePeriod,
      fesState.currentRoomLobbyDataByPeriod.get(activePeriod),
      1800,
      generation
    );
  } catch {
    if (!isCurrentRoomHydration(roomId, generation)) return;
    recordRoomHydrationMilestone(roomId, 'api-end', 0, 'failed', generation);
    for (const period of requestedPeriods) {
      fesState.currentRoomLobbyFailedPeriods.add(period);
      preloadingPeriods.delete(period);
    }
    scheduleRoomMapStats(roomId);
    refreshPeriodControls();
    const retryDelayMs = 30000;

    fesState.currentRoomLobbyRetryAfter = Date.now() + retryDelayMs;
    applyClientLobbyFallbackStats(roomId);
    if (fesState.currentRoomLobbyRetryAttempts < 1) {
      fesState.currentRoomLobbyRetryAttempts += 1;
      scheduleRoomLobbyStats(roomId, retryDelayMs + 50, true);
    }
  } finally {
    for (const period of requestedPeriods) {
      if (period !== FES_DEFAULT_LOBBY_PERIOD) preloadingPeriods.delete(period);
    }
    if (fesState.currentRoomLoadingId === loadingId) fesState.currentRoomLoadingId = null;
    if (isCurrentRoomHydration(roomId, generation)) refreshPeriodControls();
  }
}

async function applyRoomLobbyStats(roomId, period, data, timeoutMs, generation) {
  if (!roomPlayersEnabled()) return;
  if (!data) return;
  const players = (data.players || []).slice(0, 10);
  const ownerKey = fesState.currentRoomSurfaceOwnerKey;
  const isStale = () =>
    !isCurrentRoomHydration(roomId, generation) ||
    fesState.currentRoomLobbyPeriod !== period ||
    fesState.currentRoomSurfaceOwnerKey !== ownerKey;

  if (!players.length || isStale()) return;
  const cards = await waitForLobbyPlayerCards(players, timeoutMs, ownerKey, isStale);

  if (isStale()) return;
  fesState.currentRoomLobbyCardsByPlayerId = cards;

  for (const player of players) {
    const card = cards.get(player.playerId);

    if (!card || isStale()) continue;
    const stats = getLobbyPlayerStats(player, period);

    if (stats) {
      renderLobbyPlayerStats(card, stats, period, player.nickname);
    } else {
      renderLobbyPlayerLoading(card, period, player.nickname);
    }
  }
}

function applyRoomLobbyStatsNow(roomId, period, data) {
  if (!roomPlayersEnabled()) return;
  if (!data) return;
  const players = (data.players || []).slice(0, 10);

  if (
    !players.length ||
    fesState.currentRoomId !== roomId ||
    fesState.currentRoomLobbyPeriod !== period
  )
    return;
  const roomContext = activateRoomSurfaceContext(roomId);

  for (const player of players) {
    const cachedCard = fesState.currentRoomLobbyCardsByPlayerId.get(player.playerId);
    const card =
      resolveStrictLobbyPlayerCard(cachedCard, player.nickname, roomContext.owner) ||
      findLobbyPlayerCard(player.nickname, roomContext.owner);

    if (!card) continue;
    fesState.currentRoomLobbyCardsByPlayerId.set(player.playerId, card);
    const stats = getLobbyPlayerStats(player, period);

    if (stats) {
      renderLobbyPlayerStats(card, stats, period, player.nickname);
    } else {
      renderLobbyPlayerLoading(card, period, player.nickname);
    }
  }
}

function applyCurrentLobbyStats() {
  if (globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended()) return;
  if (!fesState.currentRoomId) return;
  const data = fesState.currentRoomLobbyDataByPeriod.get(fesState.currentRoomLobbyPeriod);

  if (data) applyRoomLobbyStatsNow(fesState.currentRoomId, fesState.currentRoomLobbyPeriod, data);
  applyClientLobbyFallbackStats(fesState.currentRoomId);
}

function applyClientLobbyFallbackStats(roomId, roomContext = activateRoomSurfaceContext(roomId)) {
  if (!roomCardsEnabled() || !roomId || fesState.currentRoomId !== roomId) return false;
  if (roomContext.key !== fesState.currentRoomSurfaceOwnerKey) return false;
  const { owner, key: ownerKey } = roomContext;
  const players = scanClientLobbyPlayers(owner).slice(0, 10);
  const activeNicknames = getScannedLobbyNicknames(players);

  cleanupStaleLobbyAddonHosts(activeNicknames, owner, ownerKey);

  for (const { card, nickname } of players) {
    const normalizedNickname = normalizeText(nickname);
    let player = fesState.currentRoomLobbyPlayers.find(
      (item) => normalizeText(item.nickname) === normalizedNickname
    );

    if (!player) {
      player = { playerId: `client:${normalizedNickname}`, nickname, periods: {}, stats: null };
      fesState.currentRoomLobbyPlayers.push(player);
    }

    if (!card) continue;
    const host = resolveLobbyCardHost(card, nickname, owner, ownerKey);

    if (!host) continue;
    fesState.currentRoomLobbyCardsByPlayerId.set(player.playerId, card);
    if (roomPlayersEnabled())
      renderLobbyPlayerLoading(host, fesState.currentRoomLobbyPeriod, nickname);
    else upsertLobbyControls(host, nickname);
  }

  return players.length > 0;
}

function getScannedLobbyNicknames(
  players = scanClientLobbyPlayers(fesState.currentRoomSurfaceOwner).slice(0, 10)
) {
  const nicknames = new Set();

  for (const { nickname } of players) {
    const normalizedNickname = normalizeText(nickname);

    if (normalizedNickname) nicknames.add(normalizedNickname);
  }

  return nicknames;
}

function cleanupStaleLobbyAddonHosts(
  activeNicknames,
  owner = fesState.currentRoomSurfaceOwner,
  ownerKey = fesState.currentRoomSurfaceOwnerKey
) {
  if (!activeNicknames) return;

  document
    .querySelectorAll(`.${FES_LOBBY_STATS_CLASS}, .${FES_LOBBY_CONTROLS_CLASS}`)
    .forEach((element) => {
      const root = /** @type {HTMLElement} */ (element);
      const host = root.parentElement;

      if (!host) return;
      if (host.closest(`#${FES_ROOT_ID}, #${FES_MAP_STATS_ID}, #${FES_ROOM_ACTIONS_ID}`)) {
        root.remove();

        return;
      }
      const hostNickname = normalizeText(
        host.getAttribute('data-fes-report-nickname') || findLobbyCardNickname(host)
      );
      const isCurrentKeyedHost =
        host.classList.contains(FES_LOBBY_ADDON_HOST_CLASS) &&
        isElementWithinRoomSurfaceOwner(host, owner) &&
        host.getAttribute('data-room-owner-key') === ownerKey &&
        hostNickname &&
        activeNicknames.has(hostNickname) &&
        resolveStrictLobbyPlayerCard(host, hostNickname, owner) === host.parentElement;

      if (!isCurrentKeyedHost) {
        if (host.classList.contains(FES_LOBBY_ADDON_HOST_CLASS)) host.remove();
        else root.remove();
      }
    });

  document.querySelectorAll(`.${FES_LOBBY_ADDON_HOST_CLASS}`).forEach((element) => {
    const host = /** @type {HTMLElement} */ (element);

    if (!isCanonicalLobbyAddonHost(host, activeNicknames, owner, ownerKey)) host.remove();
  });

  document.querySelectorAll('.fes-player-note-button').forEach((element) => {
    const button = /** @type {HTMLElement} */ (element);
    const host = button.closest(`.${FES_LOBBY_ADDON_HOST_CLASS}`);
    const nickname = normalizeText(host?.getAttribute('data-fes-report-nickname'));
    const isOwnedLobbyNote =
      host &&
      isElementWithinRoomSurfaceOwner(host, owner) &&
      host.getAttribute('data-room-owner-key') === ownerKey &&
      nickname &&
      activeNicknames.has(nickname) &&
      resolveStrictLobbyPlayerCard(host, nickname, owner) === host.parentElement;

    if (
      button.closest(`#${FES_MAP_STATS_ID}, #${FES_ROOM_ACTIONS_ID}`) ||
      (host && !isOwnedLobbyNote)
    )
      button.remove();
  });
}

function ensureLobbyPeriodLoading(roomId, period) {
  if (!roomStatsEnabled()) return;
  if (!roomId || fesState.currentRoomId !== roomId) return;
  if (isRoomStatsPeriodComplete(period) || fesState.currentRoomLobbyFailedPeriods.has(period))
    return;
  loadLobbyPlayersPeriods(roomId, [period]);
}

function getLobbyPlayerStats(player, period) {
  const cachedPlayer = fesState.currentRoomLobbyDataByPeriod
    .get(period)
    ?.players?.find((item) => item.playerId === player.playerId);

  return cachedPlayer?.periods?.[period] || player.periods?.[period] || null;
}

function ensureRoomLobbyData(period, players, replace = false) {
  players ||= fesState.currentRoomLobbyPlayers;
  if (!fesState.currentRoomLobbyDataByPeriod.has(period) || replace) {
    fesState.currentRoomLobbyDataByPeriod.set(period, {
      matchId: fesState.currentRoomId,
      period,
      players: players.map((player) => ({
        ...player,
        periods: { ...(player.periods || {}) },
      })),
    });
  }

  return fesState.currentRoomLobbyDataByPeriod.get(period);
}

function mergeRoomLobbyStatsData(data) {
  for (const [period, mapStats] of Object.entries(data.mapStats || {})) {
    if (
      Number(mapStats?.period) === Number(period) &&
      Array.isArray(mapStats.maps) &&
      mapStats.maps.length > 0 &&
      data.players?.length &&
      data.players.every((player) => Boolean(player.periods?.[period]))
    ) {
      fesState.currentRoomMapDataByPeriod.set(Number(period), alignMapSides(mapStats, data));
    }
  }
  const incomingPlayers = (data.players || []).slice(0, 10);
  const previousById = new Map(
    fesState.currentRoomLobbyPlayers.map((player) => [player.playerId, player])
  );

  fesState.currentRoomLobbyPlayers = incomingPlayers.map((player) => {
    const previous = previousById.get(player.playerId);

    return {
      ...previous,
      ...player,
      periods: {
        ...(previous?.periods || {}),
        ...(player.periods || {}),
      },
    };
  });
  if (!fesState.currentRoomLobbyPlayers.length) return [];

  for (const period of FES_LOBBY_PERIODS) {
    ensureRoomLobbyData(period, fesState.currentRoomLobbyPlayers, true);
  }

  for (const player of fesState.currentRoomLobbyPlayers) {
    for (const [period, stats] of Object.entries(player.periods || {})) {
      if (stats) saveLobbyPlayerPeriod(player, Number(period), stats);
    }
  }

  return fesState.currentRoomLobbyPlayers;
}

function saveLobbyPlayerPeriod(player, period, stats) {
  player.periods = {
    ...(player.periods || {}),
    [period]: stats,
  };
  if (!player.stats || period === fesState.currentRoomLobbyPeriod) player.stats = stats;

  const livePlayer = fesState.currentRoomLobbyPlayers.find(
    (item) => item.playerId === player.playerId
  );

  if (livePlayer) {
    livePlayer.periods = {
      ...(livePlayer.periods || {}),
      [period]: stats,
    };
    if (!livePlayer.stats || period === fesState.currentRoomLobbyPeriod) livePlayer.stats = stats;
  }

  for (const targetPeriod of FES_LOBBY_PERIODS) {
    const data = ensureRoomLobbyData(targetPeriod);
    const targetPlayer = data.players.find((item) => item.playerId === player.playerId);

    if (!targetPlayer) continue;
    targetPlayer.periods = {
      ...(targetPlayer.periods || {}),
      [period]: stats,
    };
    if (targetPeriod === period) targetPlayer.stats = stats;
  }
}

async function loadLobbyPlayersPeriods(roomId, periods, options = {}) {
  if (!roomStatsEnabled()) return;
  const generation = fesState.currentRoomHydrationGeneration;

  if (!isCurrentRoomHydration(roomId, generation)) return;
  const preloadingPeriods = fesState.currentRoomLobbyPreloadingPeriods;
  const targetPeriods = FES_LOBBY_PERIODS.filter((period) => periods.includes(period));

  if (!targetPeriods.length) return;

  for (const period of targetPeriods) {
    if (!isCurrentRoomHydration(roomId, generation)) return;
    if (isRoomStatsPeriodComplete(period) || preloadingPeriods.has(period)) continue;
    fesState.currentRoomLobbyFailedPeriods.delete(period);
    preloadingPeriods.add(period);
    recordExtensionDiagnostic({
      category: 'lobbyPeriod',
      status: 'preload-start',
      roomId,
      period,
    });
    refreshPeriodControls();
    try {
      const data = await fetchBackendJson(
        `/match/${encodeURIComponent(roomId)}/lobby-stats?periods=${period}`,
        options
      );

      if (!isCurrentRoomHydration(roomId, generation)) return;
      mergeRoomLobbyStatsData(data);
      if (!isRoomStatsPeriodComplete(period)) fesState.currentRoomLobbyFailedPeriods.add(period);

      if (period === fesState.currentRoomMapPeriod) {
        fesState.currentRoomLobbyPeriod = period;
        applyRoomLobbyStatsNow(roomId, period, fesState.currentRoomLobbyDataByPeriod.get(period));
      }
    } catch (error) {
      if (!isCurrentRoomHydration(roomId, generation)) return;
      fesState.currentRoomLobbyFailedPeriods.add(period);
      console.warn(
        `[FACEIT ABSOLUTE] lobby player stats failed: roomId=${roomId} period=${period} message=${error.message || String(error)}`
      );

      continue;
    } finally {
      preloadingPeriods.delete(period);
      if (isCurrentRoomHydration(roomId, generation)) {
        // A background period must not rebuild the currently visible map cards.
        if (period === fesState.currentRoomMapPeriod) scheduleRoomMapStats(roomId);
        recordExtensionDiagnostic({
          category: 'lobbyPeriod',
          status: isRoomStatsPeriodComplete(period) ? 'preload-complete' : 'preload-incomplete',
          roomId,
          period,
          count: countReadyLobbyPlayers(period),
        });
        refreshPeriodControls();
      }
    }
  }
}

function isRoomLobbyPeriodComplete(period) {
  const data = fesState.currentRoomLobbyDataByPeriod.get(period);

  if (!data?.players?.length) return false;

  return data.players.every((player) => Boolean(player.periods?.[period]));
}

function isRoomStatsPeriodComplete(period) {
  return (
    isRoomLobbyPeriodComplete(period) &&
    (!roomMapsEnabled() || fesState.currentRoomMapDataByPeriod.has(period))
  );
}

function countReadyLobbyPlayers(period) {
  const data = fesState.currentRoomLobbyDataByPeriod.get(period);

  return data?.players?.filter((player) => Boolean(player.periods?.[period])).length || 0;
}

function getLobbyPeriodDisabledReason(period) {
  if (isRoomStatsPeriodComplete(period)) return '';
  if (fesState.currentRoomLobbyPreloadingPeriods.has(period)) return 'preloading';

  return 'exact-period-not-ready';
}

async function waitForLobbyPlayerCards(
  players,
  timeoutMs = 10000,
  ownerKey = fesState.currentRoomSurfaceOwnerKey,
  isStale = () => false
) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    if (isStale() || !roomPlayersEnabled() || fesState.currentRoomSurfaceOwnerKey !== ownerKey)
      return new Map();
    const cards = new Map();

    for (const player of players) {
      const card = findLobbyPlayerCard(player.nickname, fesState.currentRoomSurfaceOwner);

      if (card) cards.set(player.playerId || player.player_id, card);
    }
    if (cards.size >= Math.max(1, Math.floor(players.length * 0.8))) return cards;
    await delay(250);
  }

  const cards = new Map();

  if (isStale() || fesState.currentRoomSurfaceOwnerKey !== ownerKey) return cards;
  for (const player of players) {
    const card = findLobbyPlayerCard(player.nickname, fesState.currentRoomSurfaceOwner);

    if (card) cards.set(player.playerId || player.player_id, card);
  }

  return cards;
}

function renderLobbyPlayerLoading(
  card,
  period = fesState.currentRoomLobbyPeriod,
  nickname = findLobbyCardNickname(card, fesState.currentRoomLobbyPlayers)
) {
  const resolvedNickname =
    nickname || findLobbyCardNickname(card, fesState.currentRoomLobbyPlayers);

  if (!normalizeText(resolvedNickname)) return;
  const host = resolveLobbyCardHost(card, resolvedNickname);

  if (!host) return;
  const existingStats = findDirectLobbyAddon(host, FES_LOBBY_STATS_CLASS);
  const existingControls = findDirectLobbyAddon(host, FES_LOBBY_CONTROLS_CLASS);
  const existingNote = host.querySelector(':scope > .fes-player-note-button');

  if (roomSelectionEnabled() || existingControls || (roomCommentsEnabled() && !existingNote))
    upsertLobbyControls(host, resolvedNickname);
  if (!roomPlayersEnabled()) return;
  if (existingStats?.dataset.period === String(period)) return;
  upsertLobbyStats(host, period, renderLobbyPlaceholderStats(period), {
    placeholder: true,
    nickname: resolvedNickname,
  });
}

function renderLobbyPlaceholderStats(period) {
  return `
    <div class="fes-lobby-stats__body" data-lobby-placeholder-period="${period}"></div>
  `;
}

function upsertLobbyControls(
  card,
  nickname = findLobbyCardNickname(card, fesState.currentRoomLobbyPlayers)
) {
  if (!roomCardsEnabled() || !card || !nickname) return;
  card = resolveLobbyCardHost(card, nickname);
  if (!card?.classList?.contains(FES_LOBBY_ADDON_HOST_CLASS)) return;
  cleanupDuplicateLobbyAddons(card, nickname);
  if (!roomSelectionEnabled()) {
    findDirectLobbyAddon(card, FES_LOBBY_CONTROLS_CLASS)?.remove();
    faceitAbsolute.playerNotesFeature?.hydratePlayerNoteButtonForHost?.(card, nickname);

    return;
  }
  const isSelected = Boolean(getReportPlayerByNickname(nickname));
  let root = findDirectLobbyAddon(card, FES_LOBBY_CONTROLS_CLASS);

  if (!root) {
    root = document.createElement('div');
    root.className = FES_LOBBY_CONTROLS_CLASS;
    root.addEventListener('click', stopLobbyControlsNavigation);
    root.addEventListener('pointerdown', stopLobbyControlsNavigation, true);
    root.addEventListener('mousedown', stopLobbyControlsNavigation, true);
    card.classList.add('fes-lobby-controls-host');
    card.appendChild(root);
  }
  const label = isSelected ? t('unselectReportPlayer') : t('selectReportPlayer');
  const existingLabel = root.querySelector('label');
  const existingInput = existingLabel?.querySelector('input');
  const existingText = existingLabel?.querySelector('span');

  if (existingInput?.dataset.reportPlayer === nickname && existingText) {
    if (existingInput.checked !== isSelected) existingInput.checked = isSelected;
    if (existingLabel.getAttribute('aria-label') !== label) {
      existingLabel.setAttribute('aria-label', label);
      existingLabel.title = label;
      existingText.textContent = label;
    }
  } else {
    setSafeHtml(
      root,
      `<label class="fes-lobby-report-check" title="${escapeHtml(label)}" aria-label="${escapeHtml(label)}">
        <input type="checkbox" data-report-player="${escapeHtml(nickname)}" ${isSelected ? 'checked' : ''}>
        <span>${escapeHtml(label)}</span></label>`
    );
    const input = root.querySelector('input');

    input.addEventListener('change', (event) => {
      stopLobbyControlsNavigation(event);
      toggleReportPlayer(input.dataset.reportPlayer || '');
    });
  }
  faceitAbsolute.playerNotesFeature?.hydratePlayerNoteButtonForHost?.(card, nickname);
  faceitAbsolute.playerNotesFeature?.schedulePlayerNotesScan?.();
}

function renderLobbyPlayerStats(
  card,
  stats,
  period,
  nickname = findLobbyCardNickname(card, fesState.currentRoomLobbyPlayers)
) {
  if (!roomPlayersEnabled()) return;
  const { avgKills = null, kd = null, adr = null, winrate = null } = stats || {};
  const host = resolveLobbyCardHost(card, nickname);
  const fields = [
    [t('kills'), formatStatValue(avgKills, 1), avgKillsClass(avgKills)],
    ['K/D', formatStatValue(kd, 2), profileKdClass(kd)],
    ['ADR', formatStatValue(adr, 1), adrClass(adr)],
    ['WR', winrate === null ? '-' : `${winrate}%`, winrateClass(winrate)],
  ];
  const root = host?.querySelector(`:scope > .${FES_LOBBY_STATS_CLASS}`);
  const values = root?.querySelectorAll('.fes-lobby-stats__grid > .fes-lobby-stat > span + strong');

  if (
    root?.dataset.placeholder === 'false' &&
    root.dataset.period !== String(period) &&
    values?.length === fields.length
  ) {
    values.forEach((value, index) => {
      value.previousElementSibling.textContent = String(fields[index][0]);
      value.textContent = String(fields[index][1]);
      value.className = `fes-kd ${fields[index][2]}`;
    });
    root.dataset.period = String(period);

    return;
  }
  upsertLobbyControls(host, nickname);
  upsertLobbyStats(
    host,
    period,
    `
    <div class="fes-lobby-stats__grid fes-lobby-stats__body">
      ${fields
        .map(
          ([label, value, color]) =>
            `<div class="fes-lobby-stat"><span>${escapeHtml(label)}</span><strong class="fes-kd ${color}">${escapeHtml(value)}</strong></div>`
        )
        .join('')}
    </div>
  `,
    { nickname }
  );
}

function isRoomPeriodReady(period) {
  return isRoomStatsPeriodComplete(period);
}

function refreshPeriodControls() {
  document.querySelectorAll('[data-room-period]').forEach((button) => {
    const control = /** @type {HTMLButtonElement} */ (button);
    const period = FES_LOBBY_PERIODS.find((value) => value === Number(control.dataset.roomPeriod));

    if (!period) return;
    const reason = getLobbyPeriodDisabledReason(period);

    control.disabled = fesState.currentRoomLobbyPreloadingPeriods.has(period);
    control.dataset.periodReady = String(isRoomPeriodReady(period));
    control.dataset.disabledReason = reason;
    control.classList.toggle('is-active', period === fesState.currentRoomMapPeriod);
  });
}

function stopLobbyControlsNavigation(event) {
  event.stopPropagation();
  event.stopImmediatePropagation?.();
}

function upsertLobbyStats(card, period, html, options = {}) {
  if (!roomPlayersEnabled()) return;
  card = resolveLobbyCardHost(card, options.nickname);
  if (!card?.classList?.contains(FES_LOBBY_ADDON_HOST_CLASS)) return;
  cleanupDuplicateLobbyAddons(card, options.nickname);
  let root = findDirectLobbyAddon(card, FES_LOBBY_STATS_CLASS);

  if (!root) {
    root = document.createElement('div');
    root.className = FES_LOBBY_STATS_CLASS;
    root.addEventListener('click', stopStatsControlNavigation);
    root.addEventListener('pointerdown', stopStatsControlNavigation, true);
    root.addEventListener('mousedown', stopStatsControlNavigation, true);
    card.appendChild(root);
  }
  root.dataset.period = String(period);
  root.dataset.placeholder = options.placeholder ? 'true' : 'false';
  setSafeHtml(root, html);
  root.querySelectorAll('.fes-lobby-report-check input').forEach((input) => {
    input.addEventListener('change', (event) => {
      stopLobbyControlsNavigation(event);
      toggleReportPlayer(/** @type {HTMLInputElement} */ (input).dataset.reportPlayer || '');
    });
  });
  const nickname = options.nickname || card.getAttribute('data-fes-report-nickname') || '';

  faceitAbsolute.playerInsights?.hydrate?.(root, nickname);
  faceitAbsolute.playerNotesFeature?.hydratePlayerNoteButtonForHost?.(card, nickname);
  faceitAbsolute.playerNotesFeature?.schedulePlayerNotesScan?.();
}

function setLobbyStatsPeriod(nextPeriod) {
  if (globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended()) return;
  if (!roomStatsEnabled()) return;
  if (!FES_LOBBY_PERIODS.includes(nextPeriod)) return;
  fesState.currentRoomLobbyPeriod = nextPeriod;
  fesState.currentRoomLobbyRetryAfter = 0;
  if (!fesState.currentRoomId) return;
  const data = fesState.currentRoomLobbyDataByPeriod.get(nextPeriod);

  applyRoomLobbyStatsNow(fesState.currentRoomId, nextPeriod, data);
  if (!isRoomStatsPeriodComplete(nextPeriod)) {
    recordExtensionDiagnostic({
      category: 'lobbyPeriod',
      status: 'blocked-click',
      roomId: fesState.currentRoomId,
      period: nextPeriod,
      count: countReadyLobbyPlayers(nextPeriod),
    });
    loadLobbyPlayersPeriods(fesState.currentRoomId, [nextPeriod], { bypassCache: true });
    refreshPeriodControls();
  }
}

function resolveLobbyCardHost(
  card,
  nickname = '',
  owner = fesState.currentRoomSurfaceOwner,
  ownerKey = fesState.currentRoomSurfaceOwnerKey
) {
  if (!card) return card;
  const normalizedNickname = normalizeText(
    nickname || card.getAttribute('data-fes-report-nickname') || findLobbyCardNickname(card)
  );

  if (!normalizedNickname) return null;
  const nativeOwner = resolveStrictLobbyPlayerCard(card, normalizedNickname, owner);

  if (!nativeOwner) return null;
  if (
    card.classList?.contains(FES_LOBBY_ADDON_HOST_CLASS) &&
    card.parentElement === nativeOwner &&
    card.getAttribute('data-room-owner-key') === ownerKey &&
    normalizeText(card.getAttribute('data-fes-report-nickname')) === normalizedNickname
  )
    return card;

  return resolveOwnedLobbyAddonHost(nativeOwner, normalizedNickname, ownerKey);
}

function resolveOwnedLobbyAddonHost(owner, normalizedNickname, ownerKey) {
  if (!owner || isSharedLobbyWrapper(owner)) return null;
  const existing = Array.from(owner.children).find(
    (element) =>
      element.classList?.contains(FES_LOBBY_ADDON_HOST_CLASS) &&
      normalizeText(element.getAttribute('data-fes-report-nickname')) === normalizedNickname
  );

  if (existing) {
    existing.dataset.roomOwnerKey = ownerKey;

    return /** @type {HTMLElement} */ (existing);
  }

  const host = document.createElement('div');

  host.className = FES_LOBBY_ADDON_HOST_CLASS;
  host.dataset.fesReportNickname = normalizedNickname;
  host.dataset.roomOwnerKey = ownerKey;
  owner.appendChild(host);

  return host;
}

function isSharedLobbyWrapper(element) {
  return String(element?.className || '').includes('RosterParty');
}

function findDirectLobbyAddon(card, className) {
  const roots = Array.from(card?.children || []).filter((child) =>
    child.classList?.contains(className)
  );

  roots.slice(1).forEach((root) => root.remove());

  return /** @type {HTMLElement | null} */ (roots[0] || null);
}

function cleanupDuplicateLobbyAddons(card, nickname = '') {
  faceitAbsolute.playerNotesFeature?.preservePlayerNoteUi?.(card);
  const normalizedNickname = normalizeText(
    nickname || card.getAttribute('data-fes-report-nickname') || findLobbyCardNickname(card)
  );

  if (!normalizedNickname) return;

  findDirectLobbyAddon(card, FES_LOBBY_STATS_CLASS);
  findDirectLobbyAddon(card, FES_LOBBY_CONTROLS_CLASS);

  queryRoomSurfaceElements(
    fesState.currentRoomSurfaceOwner,
    `.${FES_LOBBY_STATS_CLASS}, .${FES_LOBBY_CONTROLS_CLASS}`
  ).forEach((element) => {
    const root = /** @type {HTMLElement} */ (element);
    const host = root.parentElement;

    if (!host || host === card) return;
    if (host.closest(`#${FES_ROOT_ID}, #${FES_MAP_STATS_ID}, #${FES_ROOM_ACTIONS_ID}`)) return;
    const hostNickname = normalizeText(
      host.getAttribute('data-fes-report-nickname') || findLobbyCardNickname(host)
    );

    if (hostNickname !== normalizedNickname || host.querySelector('.fes-player-note-popover'))
      return;
    root.remove();
    if (
      host.classList.contains(FES_LOBBY_ADDON_HOST_CLASS) &&
      !host.querySelector(
        `:scope > .${FES_LOBBY_STATS_CLASS}, :scope > .${FES_LOBBY_CONTROLS_CLASS}`
      )
    ) {
      host.remove();
    }
  });
}

function stopStatsControlNavigation(event) {
  // `closest` already matches an input inside the report check.
  const reportCheck = event.target?.closest?.('.fes-lobby-report-check');

  if (!reportCheck && !event.target?.closest?.('.fes-lobby-period__button')) return;
  if (!reportCheck) event.preventDefault();
  stopLobbyControlsNavigation(event);
}

function removeLobbyStats() {
  document.querySelectorAll(`.${FES_LOBBY_STATS_CLASS}`).forEach((element) => element.remove());
}

function removeLobbyControls() {
  document.querySelectorAll(`.${FES_LOBBY_CONTROLS_CLASS}`).forEach((element) => element.remove());
}

function removeMapStats() {
  fesState.currentRoomMapRoot?.remove();
  document.querySelectorAll(`#${FES_MAP_STATS_ID}`).forEach((element) => element.remove());
  fesState.currentRoomMapRoot = null;
}

function removeRoomActionsPanel() {
  fesState.currentRoomActionsRoot?.remove();
  document.querySelectorAll(`#${FES_ROOM_ACTIONS_ID}`).forEach((element) => element.remove());
  fesState.currentRoomActionsRoot = null;
}
