(() => {
  const contentGlobal = /** @type {typeof globalThis & {FACEIT_ABSOLUTE?: object}} */ (globalThis);
  const faceitAbsoluteNamespace =
    /** @type {import('../../types/content-state.js').ContentStateNamespace} */ (
      contentGlobal.FACEIT_ABSOLUTE ||= {}
    );
  const contentConfig = faceitAbsoluteNamespace.config;

  if (!contentConfig) {
    throw new Error('[FACEIT ABSOLUTE] src/content/constants.js must load before state.js');
  }

  /** @type {import('../../types/content-state.js').ContentState} */
  const contentState = {
    currentProfileNickname: null,
    currentUrl: location.href,
    currentRoomId: null,
    currentRoomLoadingId: null,
    currentRoomLobbyPeriod: contentConfig.defaultLobbyPeriod,
    currentRoomLobbyDataByPeriod: new Map(),
    currentRoomLobbyPlayers: [],
    currentRoomLobbyPlayerJobs: new Set(),
    currentRoomLobbyPreloadingPeriods: new Set(),
    currentRoomLobbyFailedPeriods: new Set(),
    currentRoomLobbyCardsByPlayerId: new Map(),
    currentRoomReportPlayers: new Map(),
    currentRoomReportReason: 'griefing',
    currentRoomReportStatus: '',
    currentRoomMapPeriod: contentConfig.defaultLobbyPeriod,
    currentRoomMapDataByPeriod: new Map(),
    currentRoomHydrationGeneration: 0,
    currentRoomHydrationMilestones: new Set(),
    currentRoomHydrationTimeline: Object.freeze([]),
    roomHydrationWriteQueue: Promise.resolve(),
    currentRoomMapChatSettings: {},
    currentRoomAutoChatSettings: { enabled: false, text: '' },
    currentRoomAllChatSettings: { enabled: false, text: '' },
    currentRoomMapChatSending: false,
    currentRoomMapChatTimer: null,
    currentRoomMapChatDiscoveryAttempts: 0,
    currentRoomSelectedMap: null,
    roomChatSentKeys: {},
    roomChatAttemptKeys: {},
    roomChatDiagnosticKeys: new Set(),
    lastRoomMapChatKey: '',
    lastRoomAutoChatKey: '',
    lastRoomAllChatKey: '',
    currentRoomLobbyRetryAttempts: 0,
    currentRoomLobbyRetryAfter: 0,
    roomLobbyApplyTimer: null,
    roomSurfaceRepairTimer: null,
    roomSurfaceRepairAttempts: 0,
    roomSurfaceRepairDeadline: 0,
    roomSurfaceRepairLastWakeAt: 0,
    roomSurfaceRepairRoomId: null,
    roomSurfaceRepairOwnerKey: null,
    currentRoomSurfaceOwner: null,
    currentRoomSurfaceOwnerKey: null,
    currentRoomActionsRoot: null,
    currentRoomMapRoot: null,
    routeObserver: null,
    profileInsertObserver: null,
    autoAcceptEnabled: false,
    autoReloadEnabled: false,
    lastAutoAcceptAt: 0,
    currentRouteStartedAt: Date.now(),
    lastAutoReloadUrl: '',
    lastRouteSignature: '',
  };

  faceitAbsoluteNamespace.registerModule('state', contentState);
  globalThis.FACEIT_ABSOLUTE_STATE = contentState;
})();
