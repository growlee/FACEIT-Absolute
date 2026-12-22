(() => {
  const faceitAbsoluteNamespace = (globalThis.FACEIT_ABSOLUTE ||= {});
  const { domUtils, routeUtils } = faceitAbsoluteNamespace;

  if (!domUtils || !routeUtils) {
    throw new Error(
      '[FACEIT ABSOLUTE] dom and route utils must load before features/profile-background.js'
    );
  }

  const FULLSCREEN_STORAGE_KEY = 'profileBackgroundFullscreen';
  const BACKDROP_OPACITY_STORAGE_KEY = 'profileBackgroundBackdropOpacity';
  const PANEL_OPACITY_STORAGE_KEY = 'profileBackgroundPanelOpacity';
  const CARD_OPACITY_STORAGE_KEY = 'profileBackgroundCardOpacity';
  const PANEL_COLOR_STORAGE_KEY = 'profileBackgroundPanelColor';
  const CARD_COLOR_STORAGE_KEY = 'profileBackgroundCardColor';
  const OUTLINE_OPACITY_STORAGE_KEY = 'profileBackgroundOutlineOpacity';
  const OUTLINE_WIDTH_STORAGE_KEY = 'profileBackgroundOutlineWidth';
  const OUTLINE_COLOR_STORAGE_KEY = 'profileBackgroundOutlineColor';
  const TEXT_COLOR_STORAGE_KEY = 'profileBackgroundTextColor';
  const FONT_ASSET_STORAGE_KEY = 'profileBackgroundFontAsset';
  const FONT_ASSET_PATTERN = /^[0-9a-f]{64}\.(woff2|woff|ttf|otf)$/;
  const FONT_ASSET_BASE_URL = 'https://faceit-api.eelworg.ru/extension/profile-assets/fonts/';
  const FONT_FORMAT_HINTS = { woff2: 'woff2', woff: 'woff', ttf: 'truetype', otf: 'opentype' };
  const FONT_STYLE_ATTRIBUTE = 'data-fes-profile-font';
  const MATERIAL_MODE_STORAGE_KEY = 'profileBackgroundMaterialMode';
  const MATCH_HISTORY_RESULT_OUTLINES_STORAGE_KEY = 'profileBackgroundMatchHistoryResultOutlines';
  const OUTLINE_GLOW_STORAGE_KEY = 'profileBackgroundOutlineGlow';
  const OUTLINE_GLOW_INTENSITY_STORAGE_KEY = 'profileBackgroundOutlineGlowIntensity';
  const OUTLINE_GLOW_CLASS_NAME = 'fes-profile-outline-glow';
  const DEFAULT_OUTLINE_GLOW_INTENSITY = 0.5;
  const TEXT_GLOW_STORAGE_KEY = 'profileBackgroundTextGlow';
  const TEXT_GLOW_INTENSITY_STORAGE_KEY = 'profileBackgroundTextGlowIntensity';
  const TEXT_GLOW_CLASS_NAME = 'fes-profile-text-glow';
  const TEXT_GLOW_SCOPED_CLASS_NAME = 'fes-profile-text-glow-scoped';
  const OWN_FALLBACK_SETTING_KEY = 'showOwnBackgroundForEmptyProfiles';
  const VISIBILITY_SCOPE_SETTING_KEY = 'profileBackgroundVisibilityScope';
  const HIDE_PROFILE_BUTTONS_STORAGE_KEY = 'profileBackgroundHideProfileButtons';
  const HIDE_PROFILE_CARD_STORAGE_KEY = 'profileBackgroundHideProfileCard';
  const HIDE_PROFILE_DESCRIPTION_STORAGE_KEY = 'profileBackgroundHideProfileDescription';
  const HIDE_GAME_HISTORY_STORAGE_KEY = 'profileBackgroundHideGameHistory';
  const HIDE_RECENT_ACTIVITY_STORAGE_KEY = 'profileBackgroundHideRecentActivity';
  const HIDE_GUEST_BOOK_STORAGE_KEY = 'profileBackgroundHideGuestBook';
  const HIDE_BEST_MOMENTS_STORAGE_KEY = 'profileBackgroundHideBestMoments';
  const HIDE_SEASON_GLOW_STORAGE_KEY = 'profileBackgroundHideSeasonGlow';
  const HIDE_SEASON_RECAP_STORAGE_KEY = 'profileBackgroundHideSeasonRecap';
  const DESATURATE_STORAGE_KEY = 'profileBackgroundDesaturate';
  const EFFECT_STORAGE_KEY = 'profileBackgroundEffect';
  const PARALLAX_STORAGE_KEY = 'profileBackgroundParallax';
  const EFFECT_COLOR_STORAGE_KEY = 'profileBackgroundEffectColor';
  const EFFECT_INTENSITY_STORAGE_KEY = 'profileBackgroundEffectIntensity';
  const MOTION_DISABLED_STORAGE_KEY = 'profileBackgroundMotionDisabled';
  const FACEIT_AUTH_REQUEST_ID_STORAGE_KEY = 'faceitAuthRequestId';
  const FACEIT_AUTH_PLAYER_ID_STORAGE_KEY = 'faceitAuthFaceitPlayerId';
  const PROFILE_CUSTOMIZATION_CLOUD_REVISION_STORAGE_KEY = 'profileCustomizationCloudRevision';
  const EXTENSION_ENABLED_STORAGE_KEY = 'extensionEnabled';
  const LOCAL_SECTION_HIDE_OPTIONS = [
    {
      key: 'matchmakingHideLadders',
      className: 'fes-hide-matchmaking-ladders',
      route: 'matchmaking',
    },
    {
      key: 'matchmakingHideMissions',
      className: 'fes-hide-matchmaking-missions',
      route: 'matchmaking',
    },
    {
      key: 'matchmakingHideGameUpdate',
      className: 'fes-hide-matchmaking-game-update',
      route: 'matchmaking',
    },
    {
      key: 'matchmakingHideSeasonNotice',
      className: 'fes-hide-matchmaking-season-notice',
      route: 'matchmaking',
    },
    { key: 'homeHideBanner', className: 'fes-hide-home-banner', route: 'home' },
    { key: 'homeHideCentralBlock', className: 'fes-hide-home-central-block', route: 'home' },
    { key: 'homeHideBlog', className: 'fes-hide-home-blog', route: 'home' },
    { key: 'lobbyHideGameUpdate', className: 'fes-hide-lobby-game-update', route: 'lobby' },
    { key: 'lobbyHideMissions', className: 'fes-hide-lobby-missions', route: 'lobby' },
    {
      key: 'lobbyHideMapStatsBackground',
      className: 'fes-hide-lobby-map-stats-background',
      route: 'lobby',
    },
    { key: 'lobbyHideChatBackground', className: 'fes-hide-lobby-chat-background', route: 'lobby' },
    {
      key: 'lobbyHideRoomHeaderBackground',
      className: 'fes-hide-lobby-room-header-background',
      route: 'lobby',
    },
    {
      key: 'lobbyHideMatchRoomBackground',
      className: 'fes-hide-lobby-match-room-background',
      route: 'lobby',
    },
    {
      key: 'lobbyHideTeamsBackground',
      className: 'fes-hide-lobby-teams-background',
      route: 'lobby',
    },
  ];
  // Любая локаль FACEIT: /home, /ru/home, /pt-br/home, /zh-hans/home.
  const HOME_ROUTE_PATTERN = /^\/(?:[a-z]{2,3}(?:-[a-z0-9]{2,4})?\/)?home\/?$/i;
  const LOBBY_ROUTE_PATTERN = /^\/(?:[a-z]{2,3}(?:-[a-z0-9]{2,4})?\/)?cs2\/room\/[^/]+(?:\/.*)?$/i;
  const OWN_BACKGROUND_ROUTE_PATTERN =
    /^\/(?:[a-z]{2,3}(?:-[a-z0-9]{2,4})?\/)?(?:home|matchmaking(?:\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}(?:\/[^/]+)?)?)\/?$/i;
  const localSectionHideSettings = new Map();
  const REMOTE_CUSTOMIZATION_ALLOWED_ASSET_ORIGINS = new Set([
    'https://faceit-api.eelworg.ru',
    'https://faceit-cdn.eelworg.ru',
  ]);
  const BACKDROP_ATTRIBUTE = 'data-fes-profile-background-backdrop';
  const FULLSCREEN_BACKDROP_ATTRIBUTE = 'data-fes-profile-background-fullscreen-backdrop';
  const CLASS_NAME = 'fes-profile-background-enabled';
  const MATCHMAKING_CLASS_NAME = 'fes-matchmaking-background-enabled';
  const LOBBY_CLASS_NAME = 'fes-lobby-background-enabled';
  const MATCHMAKING_LAYER_ATTRIBUTE = 'data-fes-matchmaking-background-layer';
  const MATCHMAKING_SHELL_ATTRIBUTE = 'data-fes-matchmaking-background-shell';
  const MATCHMAKING_ANTICHEAT_ATTRIBUTE = 'data-fes-matchmaking-anticheat';
  const MATCHMAKING_CURRENT_MATCH_ATTRIBUTE = 'data-fes-matchmaking-current-match';
  const MATCHMAKING_INVITATION_ACTION_ATTRIBUTE = 'data-fes-matchmaking-invitation-action';
  const MATCHMAKING_MATCH_FOUND_ATTRIBUTE = 'data-fes-matchmaking-match-found';
  const MATCHMAKING_MATCH_FOUND_PAINT_ATTRIBUTE = 'data-fes-matchmaking-match-found-paint';
  const MATCHMAKING_DIALOG_SELECTOR =
    '[role="dialog"], [role="alertdialog"], [aria-modal="true"], dialog';
  const MATCHMAKING_ANTICHEAT_TEXT = /(?:anti[\s-]?cheat|античит)/i;
  // «Клиент CS2 устарел…»: a caution ErrorPanel in the play bar without its own marker.
  // «Уведомление об обновлении» hides it in the FACEIT interface languages.
  const MATCHMAKING_GAME_UPDATE_ATTRIBUTE = 'data-fes-matchmaking-game-update';
  const MATCHMAKING_GAME_UPDATE_TEXT =
    /CS2[\s\S]*(?:устар|обнов|outdated|update|aktualis|actualiz|atualiz|mise à jour|mettre à jour|zaktualiz|güncel|оновіт|застар|cập nhật|更新)/i;
  // The status bar over the queue carries maintenance and update messages and, since 2026-12,
  // the season launch line («Season 10 is live»). «Уведомление о новом сезоне» hides that line;
  // «Уведомление об обновлении» keeps hiding the rest of the bar.
  const MATCHMAKING_SEASON_NOTICE_ATTRIBUTE = 'data-fes-matchmaking-season-notice';
  const MATCHMAKING_STATUS_BAR_SELECTOR =
    '[class*="Matchmaking__BackgroundHolder-sc-"] [class*="MaintenanceModeStatusMessageBar__Wrapper-sc-"]';
  // The word with the season number («Season 10», «Сезон 10», «第10赛季»), so a maintenance line
  // that only mentions season rewards stays with the game update toggle.
  const MATCHMAKING_SEASON_NOTICE_TEXT =
    /(?:season|saison|seizoen|temporada|stagione|sez[oó]n|säsong|sæson|sesong|szezon|сезон|mùa(?: giải)?|シーズン|시즌|赛季|賽季)\s*\d+|\d+\s*(?:-?(?:й|th|st|nd|rd)\s*)?(?:season|сезон|赛季|賽季|シーズン|시즌)/i;
  const MATCHMAKING_ACCENT_STYLE_ID = 'fes-matchmaking-native-accent-rules';
  const LOBBY_ACCENT_STYLE_ID = 'fes-lobby-native-accent-rules';
  const LOBBY_SURFACE_SELECTOR =
    '[class*="styles__Container-"]:has(> [class*="styles__MainHolder-"])';
  const MATCHMAKING_PLAY_BAR_SELECTOR = '[class*="Matchmaking__PlayBarContainer-sc-"]';
  const MATCHMAKING_TOP_BAR_SELECTOR = '[class*="TopBar__TopBarContainer-"]';
  const MATCHMAKING_NATIVE_ORANGE =
    /rgba?\(\s*255,\s*(?:75|85),\s*0\s*(?:,\s*([\d.]+%?)\s*)?\)|#(?:ff4b00|ff5500)\b/gi;
  const LOBBY_NATIVE_HOVER_ORANGE = /rgb\(\s*255,\s*97,\s*43\s*\)|#ff612b\b/gi;
  const MATCHMAKING_TEXT_PAINT_PROPERTY = /^(?:--|color$|fill$|stroke$|-webkit-text-fill-color$)/;
  // Only these play bar components follow the accent; error panels and buttons
  // keep their explicit content.css rules and native disabled states.
  const MATCHMAKING_ACCENT_COMPONENTS = [
    '[class*="PlayBarTabNavigationItem__"]',
    '[class*="PlayBarTabNavigationItem__StyledIcon-"] svg',
    // Queue card frame: Super/Premium tint their selected background orange.
    '[class*="styles__Container-sc-571a2f32-1"]',
    '[class*="styles__StyledCard-sc-571a2f32-2"]',
    '[class*="styles__StyledInteractiveOverlay-sc-571a2f32-3"]',
    '[class*="Title__Heading-"]',
    '[class*="Title__IconWrapper-"]',
    '[class*="Title__IconWrapper-"] svg',
  ].join(', ');
  const IMAGE_CLASS_NAME = 'fes-profile-background-has-image';
  const FULLSCREEN_CLASS_NAME = 'profile-background-fullscreen';
  const PASSIVE_SUBROUTE_CLASS_NAME = 'profile-background-passive-subroute';
  const HIDE_PROFILE_BUTTONS_CLASS_NAME = 'profile-background-hide-profile-buttons';
  const HIDE_PROFILE_CARD_CLASS_NAME = 'profile-background-hide-profile-card';
  const HIDE_PROFILE_DESCRIPTION_CLASS_NAME = 'profile-background-hide-profile-description';
  const HIDE_GAME_HISTORY_CLASS_NAME = 'profile-background-hide-game-history';
  const HIDE_RECENT_ACTIVITY_CLASS_NAME = 'profile-background-hide-recent-activity';
  const HIDE_GUEST_BOOK_CLASS_NAME = 'profile-background-hide-guest-book';
  const HIDE_BEST_MOMENTS_CLASS_NAME = 'profile-background-hide-best-moments';
  const HIDE_SEASON_GLOW_CLASS_NAME = 'profile-background-hide-season-glow';
  const HIDE_SEASON_RECAP_CLASS_NAME = 'profile-background-hide-season-recap';
  // Viewer-only accents (Admin, 2026-11-25): on by default, painted with the viewed
  // profile's outline colour on every profile; never synced to the server.
  const LEVEL_ACCENT_OPTIONS = [
    { key: 'profileLevelOutlineColor', className: 'profile-background-level-accent' },
    {
      key: 'profileSeasonLevelOutlineBackground',
      className: 'profile-background-season-level-accent',
    },
    { key: 'profileEloOutlineColor', className: 'profile-background-elo-accent' },
    { key: 'profileMatchResultOutlineColor', className: 'profile-background-match-result-accent' },
  ];
  const PROFILE_TEXT_COLOR_CLASS_NAME = 'fes-profile-text-color-enabled';
  const PROFILE_FONT_CLASS_NAME = 'fes-profile-font-enabled';
  const PROFILE_FONT_SCOPED_CLASS_NAME = 'fes-profile-font-scoped';
  const PROFILE_TEXT_COLOR_SCOPED_CLASS_NAME = 'fes-profile-text-color-scoped';
  const PROFILE_DESATURATE_CLASS_NAME = 'profile-background-desaturate';
  const MATCH_HISTORY_RESULT_OUTLINES_CLASS_NAME =
    'profile-background-match-history-result-outlines';
  const DEFAULT_BACKGROUND_FULLSCREEN = false;
  const DEFAULT_BACKDROP_OPACITY = 0.4;
  const DEFAULT_PANEL_OPACITY = 0.34;
  const DEFAULT_CARD_OPACITY = 0.92;
  const DEFAULT_OUTLINE_OPACITY = 0.22;
  const DEFAULT_OUTLINE_WIDTH = 1;
  const DEFAULT_OUTLINE_COLOR = '#ff5500';
  const DEFAULT_MATCH_HISTORY_RESULT_OUTLINES = true;
  const LAYER_ATTRIBUTE = 'data-fes-profile-background-layer';
  const WRAPPER_ATTRIBUTE = 'data-fes-profile-background-wrapper';
  // The classes isNativeProfileBackgroundWrapper accepts.
  const NATIVE_PROFILE_WRAPPER_SELECTOR =
    '[class*="CardStack-sc-c712ebfd"], [class*="Container-sc-c3bc981d"], [class*="Container-sc-2780f5b3"]';
  const CARD_ATTRIBUTE = 'data-fes-profile-background-card';
  const AVATAR_CARD_ATTRIBUTE = 'data-fes-profile-background-avatar-card';
  const PROFILE_CARD_EXTRA_ATTRIBUTE = 'data-fes-profile-background-profile-card-extra';
  const AVATAR_ACTIONS_ATTRIBUTE = 'data-fes-profile-background-avatar-actions';
  // Outside data-fes-*: auto blocks treat that prefix as an extension-owned surface.
  const AVATAR_SHELL_ATTRIBUTE = 'data-faceit-avatar-shell';
  const FOREIGN_ACTIONS_ATTRIBUTE = 'data-fes-profile-background-foreign-actions';
  const PROFILE_DESCRIPTION_ATTRIBUTE = 'data-fes-profile-background-description';
  const RECENT_ACTIVITY_ATTRIBUTE = 'data-fes-profile-background-recent-activity';
  const RECENT_ACTIVITY_CELL_ATTRIBUTE = 'data-fes-profile-background-recent-activity-cell';
  const recentActivityNativeCells = new WeakMap();
  const RECENT_ACTIVITY_CALENDAR_ATTRIBUTE = 'data-fes-profile-background-recent-activity-calendar';
  const RECENT_ACTIVITY_FOOTER_ATTRIBUTE = 'data-fes-profile-background-recent-activity-footer';
  const GAME_HISTORY_ATTRIBUTE = 'data-fes-profile-background-game-history';
  const SIDEBAR_DIVIDER_ATTRIBUTE = 'data-fes-profile-background-sidebar-divider';
  const GUEST_BOOK_ATTRIBUTE = 'data-fes-profile-background-guest-book';
  const BEST_MOMENTS_ATTRIBUTE = 'data-fes-profile-background-best-moments';
  const RECENT_MATCHES_ATTRIBUTE = 'data-fes-profile-background-recent-matches';
  const SEASON_STRIP_ATTRIBUTE = 'data-fes-profile-background-season-strip';
  const SEASON_CHROME_ATTRIBUTE = 'data-fes-profile-background-season-chrome';
  const SEASON_RECAP_ATTRIBUTE = 'data-fes-profile-background-season-recap';
  const TEAM_SECTION_ATTRIBUTE = 'data-fes-profile-background-team-section';
  const TEAM_CARD_ATTRIBUTE = 'data-fes-profile-background-team-card';
  const CHROME_ATTRIBUTE = 'data-fes-profile-background-chrome';
  const PROFILE_ELO_AREA_GRADIENT_ATTRIBUTE = 'data-fes-profile-background-elo-area-gradient';
  const PRIMARY_PROFILE_TAB_ACTIVE_ATTRIBUTE = 'data-fes-profile-primary-tab-active';
  const MATCH_HISTORY_RESULT_ATTRIBUTE = 'data-fes-profile-background-match-result';
  const MATCH_HISTORY_HEADER_ATTRIBUTE = 'data-fes-profile-background-match-header';
  const OWN_UPLOAD_BUTTON_ATTRIBUTE = 'data-fes-profile-background-own-upload';
  const OWN_LIBRARY_BUTTON_ATTRIBUTE = 'data-fes-profile-library-button';
  const OWN_SHARE_BUTTON_ATTRIBUTE = 'data-fes-profile-share-button';
  // The PNG card moved to the popup (it needs activeTab); this only removes a stale button.
  const OWN_CARD_BUTTON_ATTRIBUTE = 'data-fes-profile-card-button';
  const OWN_UPLOAD_INPUT_ATTRIBUTE = 'data-fes-profile-background-own-upload-input';
  // Ряд-режим хоста действий с нашей кнопкой. Ставит JS в момент append:
  // :has(> :nth-child(3)) на динамически добавленном ребёнке в Chromium
  // Администратора НЕ пере-инвалидируется (dump 2026-09-10: host 284x128,
  // column при 3 детях) — тот же баг, что и team-card (addendum 175).
  const INLINE_ACTIONS_ATTRIBUTE = 'data-fes-profile-background-actions-inline';
  const APPLY_MIN_INTERVAL_MS = 750;
  const HISTORY_SETTLE_QUIET_MS = 1500;
  const HISTORY_SETTLE_MAX_DELAY_MS = 5000;
  const UNRESOLVED_MARKER_GAP_INITIAL_DELAY_MS = 1000;
  const UNRESOLVED_MARKER_GAP_MAX_DELAY_MS = 16000;
  // Selection time after which a cold marking pass finishes in the next task.
  const PROFILE_MARKING_TASK_BUDGET_MS = 16;
  const MAX_MARKED_SURFACES = 64;
  const MAX_WRAPPER_SURFACES = 8;
  const PROFILE_BACKGROUND_MAX_BYTES = 100 * 1024 * 1024;
  // Animation is sent as source bytes; the server converts the selected
  // segment to bounded MP4 (video) or animated WebP. Input allows 100 MiB.
  const PROFILE_BACKGROUND_ANIMATED_MAX_BYTES = 100 * 1024 * 1024;
  const PROFILE_BACKGROUND_MAX_DURATION_MS = 8000;
  const PROFILE_BACKGROUND_VIDEO_MAX_DURATION_MS = 30_000;
  // Groups admin/media (status media_privileges, stored by background.js).
  const PROFILE_BACKGROUND_PRIVILEGED_VIDEO_MAX_DURATION_MS = 60_000;
  const PROFILE_MEDIA_PRIVILEGES_STORAGE_KEY = 'fesProfileMediaPrivileges';
  const PROFILE_BACKGROUND_VIDEO_MAX_BYTES = 50 * 1024 * 1024;
  const PROFILE_BACKGROUND_VIDEO_MAX_PIXELS = 3840 * 2160;
  const PROFILE_BACKGROUND_MAX_SOURCE_DURATION_MS = 10 * 60 * 1000;
  const PROFILE_BACKGROUND_MAX_PIXELS = 40_000_000;
  // Мягкий порог (Админ, 2026-09-05): ориентация больше не важна — принимаем
  // всё, в чём помещается кадр 16:9 шириной от 720 px. Вертикальные и
  // квадратные картинки режутся полосой, полосу пользователь двигает мышкой.
  const PROFILE_BACKGROUND_MIN_CROP_WIDTH = 720;
  const PROFILE_BACKGROUND_STANDARD_WIDTH = 1280;
  const PROFILE_BACKGROUND_STANDARD_HEIGHT = 720;
  const PROFILE_BACKGROUND_MAX_WIDTH = 1920;
  const SUPPORTED_PROFILE_BACKGROUND_TYPES = new Set([
    'image/jpeg',
    'image/jpg',
    'image/pjpeg',
    'image/png',
    'image/webp',
    // Анимация: GIF (перекодируется сервером в WebP) и анимированный WebP.
    'image/gif',
    'video/mp4',
  ]);
  const NATIVE_RECENT_RESULTS_INTERNAL_CLASS =
    /ChartSection|ChartWrapper|recharts-wrapper|MatchTypeLegend|MainContent|RightPanel|RightPanelItem|RightPanelFooter|StatsList|Container-sc-6c4bdb5a/;
  const NATIVE_MATCH_TABLE_INTERNAL_CLASS = /MatchTable-sc-|MatchTableHead-sc-/;
  const NATIVE_MATCH_ROW_CLASS = /MatchTableHeaderRow-sc-|MatchLink-sc-/;
  const NATIVE_SEASON_INTERNAL_CLASS = /Content-sc-2780f5b3|Footer-sc-2780f5b3/;
  // Text labels are the local card detector contract; preload smoke covers each supported label.
  const PROFILE_CARD_PHRASES = [
    'season',
    'season 8',
    'сезон',
    'recent results',
    'recent matches',
    'stats',
    'statistics',
    'demo',
    'demos',
    'watch demo',
    'недавние результаты',
    'недавние матчи',
  ];
  const PROFILE_CARD_METRICS = ['winrate', 'elo', 'adr', 'matches', 'матчи'];
  const PROFILE_CARD_TEXT_LIMIT = 220;
  const CURRENT_SEASON_CARD_SELECTOR = '[class*="Card-sc-e4af1aca"], [class*="LastSeasonCard"]';
  let profileSurfaceTextCache = null;
  let profilePassLayoutCache = null;
  // Activity cells confirmed by the running marking pass (null outside one).
  let profileMarkingPassCells = null;
  // The deferred second half of a cold marking pass (markProfileBackgroundLayers).
  let pendingProfileMarkingTail = null;
  const matchmakingAccentRuleCache = new Map();
  const { isVisibleElement } = domUtils;
  const { getNicknameFromProfileUrl, getOwnNicknameFromFaceitPage } = routeUtils;
  const { findVisibleProfileContainer } = faceitAbsoluteNamespace.profilePlacement || {};
  let remoteBackgroundImage = '';
  let remoteProfileBackgroundSettings = null;
  let profileCustomizationPreviewSettings = null;
  let remoteProfileBackgroundDescriptor = null;
  // Снапшот удалённой кастомизации для копирования профиля (2026-08-29):
  // playerId + allow_copy цели; живёт вместе с remote-фоном.
  let remoteProfileCopySnapshot = null;
  let remoteCustomizationRequestKey = '';
  let remoteCustomizationRequestId = 0;
  let remoteCustomizationNickname = '';
  let remoteCustomizationLoadState = 'idle';
  let remoteCustomizationSuspended = false;
  let profileBackgroundMediaState = 'loading';
  let remoteCustomizationBackendRetryTimer = null;
  let remoteCustomizationBackendRetryCount = 0;
  // Transient network/HTTP failure ≠ authoritative empty: bounded deduplicated
  // retry, отменяется сменой маршрута/поколения; последний хороший фон не
  // снимается.
  const REMOTE_CUSTOMIZATION_TRANSIENT_RETRY_MAX = 2;
  const REMOTE_CUSTOMIZATION_TRANSIENT_RETRY_BACKOFF_MS = 2000;
  // Longer than the worker's FES_BACKEND_UNREACHABLE_MS (30 s).
  const REMOTE_CUSTOMIZATION_UNAVAILABLE_RETRY_MS = 31_000;
  const REMOTE_PREMIUM_REFRESH_MS = 60_000;
  let remoteCustomizationTransientRetryTimer = null;
  let remoteCustomizationTransientRetryCount = 0;
  let remotePremiumExpiryTimer = null;
  let remotePremiumRefreshTimer = null;
  let ownFallbackProfile = null;
  // Popup try-on: a library preset shown on the viewer's own profile. It lives
  // only in this page's memory, so a reload restores the real profile. Its
  // viewerPlayerId is null until the viewer settings first arrive: a try-on
  // started before them is bound to that viewer instead of to ''.
  let profileTryOn = null;
  let ownFallbackEnabled = false;
  let ownFallbackSettingChange = 0;
  let visibilityScopeSettingChange = 0;
  let profileCustomizationViewerRevision = 0;
  let profileCustomizationViewerSettingsReady = false;
  let profileCustomizationViewerPlayerId = '';
  let profileCustomizationViewerNickname = '';
  let profileCustomizationViewerSettingsRequestId = 0;
  let profileCustomizationViewerSettingsRequest = null;
  let profileBackgroundDiagnosticState = '';
  let diagnosticBackgroundSource = null;
  let diagnosticLiveRim = null;
  const backgroundFullscreen = DEFAULT_BACKGROUND_FULLSCREEN;
  // «Чьи фоны я вижу» (Админ, 2026-09-05): own|friends|all, дефолт all.
  let profileBackgroundVisibilityScope = 'all';
  const backdropOpacity = DEFAULT_BACKDROP_OPACITY;
  const panelOpacity = DEFAULT_PANEL_OPACITY;
  const cardOpacity = DEFAULT_CARD_OPACITY;
  const outlineOpacity = DEFAULT_OUTLINE_OPACITY;
  const outlineWidth = DEFAULT_OUTLINE_WIDTH;
  const outlineColor = DEFAULT_OUTLINE_COLOR;
  let navigationAccentColor = DEFAULT_OUTLINE_COLOR;
  const matchHistoryResultOutlines = DEFAULT_MATCH_HISTORY_RESULT_OUTLINES;
  let profileButtonsHidden = false;
  let profileCardHidden = false;
  let profileDescriptionHidden = false;
  let gameHistoryHidden = false;
  let recentActivityHidden = false;
  let guestBookHidden = false;
  let bestMomentsHidden = false;
  let seasonGlowHidden = false;
  let seasonRecapHidden = false;
  const levelAccentSettings = new Map(LEVEL_ACCENT_OPTIONS.map(({ key }) => [key, true]));
  let applyTimer = null;
  let lastApplyAt = 0;
  let isApplyingProfileBackground = false;
  let forceNextProfileSurfaceScan = false;
  let lastProfileLayer = null;
  // A critical marker gap that a full pass on the same layer could not close
  // (e.g. no avatar action buttons for this viewer). Retried with backoff only.
  let unresolvedMarkerGapLayer = null;
  let unresolvedMarkerGapRetryAt = 0;
  let unresolvedMarkerGapDelay = 0;
  let unresolvedMarkerGapTimer = null;
  let staleSeasonCardSettledLayer = null;
  // History route of the last full classification; see ensureHistoryProfileClassified.
  let historyClassifiedPathname = '';
  let historyClassifiedLayer = null;
  let historySidebarRefreshTimer = null;
  let historySettleTimer = null;
  let historySettleDeadline = 0;
  let historySettledPathname = '';
  let lastProfileNickname = '';
  let lastProfilePathname = '';
  let lastProfileMarkerPathname = '';
  let profileSurfaceRepairTimer = null;
  let passiveHistoryMarkerTimer = null;
  let historyMatchMarkRetryTimer = null;
  let historyMatchLateMountTimer = null;
  let historyMatchGlassDirty = false;
  let historyMatchMarkDeadline = 0;
  let historyMatchMarkRows = null;
  let historyMatchMarkRowIndex = 0;
  // Match link and text each win/loss mark was read from. A full pass keeps a
  // mark while both are unchanged: stripping it left the row "unmarked", so the
  // next FACEIT text update in it queued another full pass (~150 ms) every ~2 s.
  const matchResultRowText = new WeakMap();
  const getMatchResultRowSource = (row) => `${row.getAttribute('href')}\n${row.textContent}`;
  let historyMatchMarkRetryCount = 0;
  let historyMatchMarkStableAt = 0;
  let lastHistoryMatchMarkAt = 0;
  let mutationApplyTimer = null;
  let mutationGlassTimer = null;
  let passiveLayerRetryTimer = null;
  let passiveLayerRetryCount = 0;
  let fullscreenLayerRetryTimer = null;
  let fullscreenLayerRetryCount = 0;
  let fullscreenMarkerGapRetryTimer = null;
  let fullscreenMarkerGapRetryCount = 0;
  let noBackgroundShellRetryTimer = null;
  let noBackgroundShellRetryCount = 0;
  let missingLayerRetryTimer = null;
  let missingLayerRetryCount = 0;
  let ownProfileCropModal = null;
  let ownProfileCropImage = null;
  let ownProfileCrop = null;
  let activeOwnProfileCropDrag = null;
  let ownProfileCropPreviousFocus = null;
  let ownProfileUploadBlob = null;
  let ownProfilePresetSettings = null;
  let ownProfileMediaObjectUrl = '';
  let ownProfileMediaStartMs = 0;
  let ownProfileMediaDurationMs = PROFILE_BACKGROUND_MAX_DURATION_MS;
  let ownProfileAnimatedDecoder = null;
  let ownProfileAnimatedTimeline = [];
  let ownProfileAnimatedPlaybackFrame = 0;
  let ownProfileAnimatedDecodePending = false;
  let ownProfileAnimatedPlaybackStartedAt = 0;
  let ownProfileAnimatedGeneration = 0;
  let ownProfileMediaPreparationFile = null;
  let ownProfileMediaPreparationTimer = 0;
  let ownProfileMediaThumbnailController = null;
  let ownProfileVideoPreviewPlaying = false;
  // Admin/media uploads keep their audio, so their preview plays it at the
  // shared «Громкость» (extensionSoundVolume) after the play click.
  let ownProfileVideoPreviewAudio = false;
  // The source has an audio track; the sound toggle decides whether it stays.
  let ownProfileVideoHasAudio = false;
  let ownProfileVideoKeepAudio = true;
  let ownProfileVideoPreviewVolume = 0.25;
  let cancelOwnProfileUpload = null;
  let ownProfileSavePending = false;
  let ownProfileUnconfirmedUploadPlayerId = '';
  let profileBackgroundExtensionEnabled = true;
  let profileBackgroundMotionDisabled = false;
  let profileBackgroundPresentationTimer = null;
  let backgroundDiagnosticKey = '';

  function initializeProfileBackground() {
    readLocalFullscreenFromStorage();
    chrome.storage.local.get(
      [
        EXTENSION_ENABLED_STORAGE_KEY,
        ...LOCAL_SECTION_HIDE_OPTIONS.map(({ key }) => key),
        HIDE_PROFILE_BUTTONS_STORAGE_KEY,
        HIDE_PROFILE_CARD_STORAGE_KEY,
        HIDE_PROFILE_DESCRIPTION_STORAGE_KEY,
        HIDE_GAME_HISTORY_STORAGE_KEY,
        HIDE_RECENT_ACTIVITY_STORAGE_KEY,
        HIDE_GUEST_BOOK_STORAGE_KEY,
        HIDE_BEST_MOMENTS_STORAGE_KEY,
        HIDE_SEASON_GLOW_STORAGE_KEY,
        HIDE_SEASON_RECAP_STORAGE_KEY,
        ...LEVEL_ACCENT_OPTIONS.map(({ key }) => key),
        MOTION_DISABLED_STORAGE_KEY,
      ],
      (settings) => {
        profileBackgroundExtensionEnabled = settings[EXTENSION_ENABLED_STORAGE_KEY] !== false;
        applyNavigationAccents();
        for (const { key } of LOCAL_SECTION_HIDE_OPTIONS) {
          localSectionHideSettings.set(key, settings[key] === true);
        }
        applyLocalSectionVisibility();
        profileBackgroundMotionDisabled = settings[MOTION_DISABLED_STORAGE_KEY] === true;
        applyLocalProfileHideSettings(settings);
        if (!profileBackgroundExtensionEnabled) {
          recordProfileBackgroundRenderState('disabled');
          clearRemotePremiumTimers();
          clearProfileBackgroundState();
          removeOwnProfileBackgroundUploadButton();
          updateProfileBackgroundLoadStatus();

          return;
        }
        refreshProfileCustomizationViewerSettings();
      }
    );

    chrome.storage.onChanged?.addListener((changes, areaName) => {
      if (areaName !== 'local') return;
      for (const { key } of LOCAL_SECTION_HIDE_OPTIONS) {
        if (changes[key]) localSectionHideSettings.set(key, changes[key].newValue === true);
      }
      for (const { key, className } of LEVEL_ACCENT_OPTIONS) {
        if (!changes[key]) continue;
        levelAccentSettings.set(key, changes[key].newValue !== false);
        setProfileBackgroundRootClass(className, levelAccentSettings.get(key));
      }
      if (changes[EXTENSION_ENABLED_STORAGE_KEY]) {
        profileBackgroundExtensionEnabled =
          changes[EXTENSION_ENABLED_STORAGE_KEY].newValue !== false;
        syncOwnProfilePreviewMotion();
        applyNavigationAccents();
      }
      applyLocalSectionVisibility();
      if (LOCAL_SECTION_HIDE_OPTIONS.some(({ key, route }) => route === 'lobby' && changes[key])) {
        // Remove or restore glass fill children when a background is hidden/shown.
        queueProfileBackgroundPresentationApply();
      }
      if (changes[EXTENSION_ENABLED_STORAGE_KEY]) {
        if (!profileBackgroundExtensionEnabled) {
          profileCustomizationPreviewSettings = null;
          resetOwnProfileUploadButtonRetry();
          recordProfileBackgroundRenderState('disabled');
          clearRemotePremiumTimers();
          clearProfileBackgroundState();
          removeOwnProfileBackgroundUploadButton();

          return;
        }
        refreshProfileCustomizationViewerSettings(true);
      }
      if (changes[FULLSCREEN_STORAGE_KEY]) {
        localFullscreen = changes[FULLSCREEN_STORAGE_KEY].newValue === true;
        // Мгновенное применение (Админ, 2026-09-06): раньше обновлялась
        // только переменная — перекраска ждала следующего apply-прохода
        // (на тихой странице мутаций нет, помогал только F5).
        applyProfileBackgroundFullscreenModeChange();
      }
      if (changes[MOTION_DISABLED_STORAGE_KEY]) {
        profileBackgroundMotionDisabled = changes[MOTION_DISABLED_STORAGE_KEY].newValue === true;
        applyProfileBackground();
      }
      // «Мой фон для пустых профилей» — локальная (2026-09-06): прямая
      // реакция на storage (тумблер больше не дёргает сервер-синк).
      const fallbackChange = changes[OWN_FALLBACK_SETTING_KEY];
      const scopeChange = changes[VISIBILITY_SCOPE_SETTING_KEY];
      const fallbackChanged = fallbackChange && fallbackChange.oldValue !== fallbackChange.newValue;
      const scopeChanged = scopeChange && scopeChange.oldValue !== scopeChange.newValue;

      if (fallbackChanged) {
        ownFallbackSettingChange += 1;
        ownFallbackEnabled = fallbackChange.newValue !== false;
      }
      if (scopeChanged) {
        visibilityScopeSettingChange += 1;
        profileBackgroundVisibilityScope = normalizeProfileBackgroundVisibilityScope(
          scopeChange.newValue
        );
      }
      const authChanged = [
        FACEIT_AUTH_REQUEST_ID_STORAGE_KEY,
        FACEIT_AUTH_PLAYER_ID_STORAGE_KEY,
      ].some((key) => changes[key] && changes[key].oldValue !== changes[key].newValue);
      const revisionChange = changes[PROFILE_CUSTOMIZATION_CLOUD_REVISION_STORAGE_KEY];
      const revisionChanged = revisionChange && revisionChange.oldValue !== revisionChange.newValue;

      // Firefox may notify even when storage.set writes the same value.
      // A status response must not invalidate itself forever on that notification.
      if (authChanged || revisionChanged) {
        if (authChanged) profileCustomizationPreviewSettings = null;
        if (!profileCustomizationPreviewSettings) profileCustomizationViewerSettingsReady = false;
        if (
          revisionChanged &&
          isOwnProfileNickname(getNicknameFromProfileUrl(location.pathname) || '')
        ) {
          remoteCustomizationRequestKey = '';
        }
        if (authChanged) {
          resetOwnProfileUploadButtonRetry();
          ownFallbackProfile = null;
          profileCustomizationViewerPlayerId = '';
          profileCustomizationViewerNickname = '';
          if (!remoteCustomizationRequestKey && remoteCustomizationNickname) {
            clearRemoteProfileCustomization();
          }
        }
        recordProfileBackgroundDiagnostic('viewer-invalidated', {
          background_reason: authChanged ? 'account-changed' : 'revision-changed',
        });
        refreshProfileCustomizationViewerSettings(true);
      } else if (scopeChanged && scopeChange.newValue === undefined) {
        // Removing the browser override restores the saved account scope.
        refreshProfileCustomizationViewerSettings(true);
      }
      if (authChanged || revisionChanged || fallbackChanged || scopeChanged) {
        applyProfileBackground();
        if (fallbackChanged || scopeChanged) scheduleRemotePremiumTimers();
      }
      if (
        changes[HIDE_PROFILE_BUTTONS_STORAGE_KEY] ||
        changes[HIDE_PROFILE_CARD_STORAGE_KEY] ||
        changes[HIDE_PROFILE_DESCRIPTION_STORAGE_KEY] ||
        changes[HIDE_GAME_HISTORY_STORAGE_KEY] ||
        changes[HIDE_RECENT_ACTIVITY_STORAGE_KEY] ||
        changes[HIDE_GUEST_BOOK_STORAGE_KEY] ||
        changes[HIDE_BEST_MOMENTS_STORAGE_KEY] ||
        changes[HIDE_SEASON_GLOW_STORAGE_KEY] ||
        changes[HIDE_SEASON_RECAP_STORAGE_KEY]
      ) {
        chrome.storage.local.get(
          [
            HIDE_PROFILE_BUTTONS_STORAGE_KEY,
            HIDE_PROFILE_CARD_STORAGE_KEY,
            HIDE_PROFILE_DESCRIPTION_STORAGE_KEY,
            HIDE_GAME_HISTORY_STORAGE_KEY,
            HIDE_RECENT_ACTIVITY_STORAGE_KEY,
            HIDE_GUEST_BOOK_STORAGE_KEY,
            HIDE_BEST_MOMENTS_STORAGE_KEY,
            HIDE_SEASON_GLOW_STORAGE_KEY,
            HIDE_SEASON_RECAP_STORAGE_KEY,
          ],
          (settings) => {
            applyLocalProfileHideSettings(settings);
            // Hide toggles must remount markers; reusable-layer short-circuit would
            // leave description/game-history marks stale or missing.
            forceNextProfileSurfaceScan = true;
            applyProfileBackground();
          }
        );
      }
    });
    chrome.runtime.onMessage?.addListener((message, _sender, sendResponse) => {
      if (message?.type === 'fesProfileCardCapture') {
        if (message.phase === 'render' || message.phase === 'download') {
          (message.phase === 'render'
            ? renderProfileCardCapture(message)
            : downloadProfileCardPng(message)
          ).then(sendResponse, () => sendResponse({ ok: false }));

          return true;
        }
        if (message.phase === 'restore' || message.phase === 'ping') {
          if (message.phase === 'restore') restoreProfileCardCapture();
          // prepared: this document still holds the capture layout.
          sendResponse({ ok: true, prepared: Boolean(restoreProfileCardCaptureState) });

          return false;
        }
        prepareProfileCardCapture().then(sendResponse, () => sendResponse({ ok: false }));

        return true;
      }
      if (message?.type === 'fesProfileBackgroundCropOpen') {
        openOwnProfileBackgroundCropModal();
        sendResponse({ ok: true });

        return false;
      }
      if (message?.type !== 'fesProfileCustomizationPreviewApply') return;
      sendResponse(applyPopupProfileCustomization(message));

      return false;
    });
    window.addEventListener('online', () => {
      profileCustomizationViewerSettingsReady = false;
      remoteCustomizationRequestKey = '';
      refreshProfileCustomizationViewerSettings(true);
    });
    document.addEventListener('visibilitychange', handleRemotePremiumVisibilityChange);
    // Debounce mutations hard. On history we repair only newly mounted table
    // surfaces or unmarked MatchLink rows (attribute writes used to re-enter).
    let ignoreMutationsUntil = 0;
    let ignoredMutationRecheckTimer = null;

    // The window only suppresses feedback from our own attribute writes; a
    // FACEIT mount landing in it (late Best moments after SPA return) was lost.
    // Re-check once after the window and apply only when markers need work.
    const scheduleIgnoredMutationRecheck = () => {
      if (ignoredMutationRecheckTimer) return;
      ignoredMutationRecheckTimer = setTimeout(
        () => {
          ignoredMutationRecheckTimer = null;
          if (
            !getProfileBackgroundRouteMode(location.pathname).startsWith('profile-') ||
            isProfileHistoryRoute(location.pathname)
          ) {
            return;
          }
          const layer = getCurrentProfileBackgroundLayer() || lastProfileLayer;

          scheduleMatchLinkResultMarkPass(false);
          if (layer && needsReusableProfileBackgroundMarkerRepair(layer)) {
            scheduleProfileBackgroundApply();
          }
        },
        Math.max(0, ignoreMutationsUntil - Date.now()) + 50
      );
    };

    const isIgnoredProfileObserverNode = (node, includeBackdrop = true) => {
      const element =
        node?.nodeType === 1 ? /** @type {Element} */ (node) : node?.parentElement || null;

      // Trackers add <script>/<noscript> to head/body seconds after load; they
      // render nothing, yet each one cost a full profile marking pass.
      if (element?.tagName === 'SCRIPT' || element?.tagName === 'NOSCRIPT') return true;
      const selector = includeBackdrop
        ? '.fes-root, [data-fes-profile-live-rim], [data-fes-profile-background-backdrop], [data-fes-profile-background-fullscreen-backdrop], [role="tooltip"], .recharts-tooltip-wrapper'
        : '.fes-root, [data-fes-profile-live-rim], [role="tooltip"], .recharts-tooltip-wrapper';

      return Boolean(element?.closest?.(selector));
    };
    const isIgnoredProfileObserverMutation = (mutation) => {
      if (isProfileGlassScrollbarMutation(mutation)) return true;
      if (isIgnoredProfileObserverNode(mutation.target, true)) return true;
      if (mutation.type === 'childList') {
        const added = Array.from(mutation.addedNodes);
        const removed = Array.from(mutation.removedNodes);

        // Never suppress removal of our own backdrop from a FACEIT container:
        // React reconciliation removals must still trigger backdrop recovery.
        if (
          (added.length || removed.length) &&
          added.every((node) => isIgnoredProfileObserverNode(node, true)) &&
          removed.every((node) => isIgnoredProfileObserverNode(node, false))
        ) {
          return true;
        }
      }

      return false;
    };

    const profileObserver = new MutationObserver((mutations) => {
      mutations = mutations.filter((mutation) => {
        if (mutation.type !== 'characterData') {
          // The scrollbar, extension roots, backdrops and chart tooltips manage
          // their own lifecycle and must not re-trigger profile background passes.
          return !isIgnoredProfileObserverMutation(mutation);
        }
        const panel = mutation.target.parentElement?.closest(
          '[class*="Matchmaking__PlayBarContainer-sc-"] [class*="ErrorPanel__Container-sc-"]'
        );

        return (
          mutationsContainUnmarkedMatchSurface([mutation]) ||
          (getProfileBackgroundRouteMode(location.pathname) === 'matchmaking' &&
            panel &&
            (panel.hasAttribute(MATCHMAKING_ANTICHEAT_ATTRIBUTE) ||
              MATCHMAKING_ANTICHEAT_TEXT.test(panel.textContent || ''))) ||
          mutation.target.parentElement?.closest(`[${AVATAR_ACTIONS_ATTRIBUTE}='true']`)
        );
      });
      if (!mutations.length) return;
      // Path can change via SPA without our history hooks seeing it first.
      if (location.pathname !== lastProfilePathname) {
        notifyProfilePathChange();

        return;
      }
      scheduleMutationGlassApply();
      const onHistory = isProfileHistoryRoute(location.pathname);
      const hasNewUnmarkedMatchSurface = mutationsContainUnmarkedMatchSurface(mutations);
      const currentProfileLayer = onHistory
        ? null
        : getCurrentProfileBackgroundLayer() || lastProfileLayer;
      const hasProfileAvatarActionRemount =
        !onHistory &&
        getProfileBackgroundRouteMode(location.pathname) === 'profile-surface' &&
        mutationsContainProfileAvatarActionRemount(mutations, currentProfileLayer);

      if (hasNewUnmarkedMatchSurface) {
        historyMatchMarkStableAt = 0;
        scheduleMatchLinkResultMarkPass(false);
      }
      if (onHistory) {
        if (historySettleTimer) scheduleHistorySettlePass();
        scheduleHistorySidebarRefresh();

        return;
      }
      if (
        getProfileBackgroundRouteMode(location.pathname) === 'matchmaking' &&
        document.documentElement.classList.contains(MATCHMAKING_CLASS_NAME) &&
        !document.querySelector(`[${MATCHMAKING_LAYER_ATTRIBUTE}] [${BACKDROP_ATTRIBUTE}]`)
      ) {
        scheduleProfileBackgroundApply();

        return;
      }
      if (hasProfileAvatarActionRemount) {
        resetUnresolvedProfileMarkerGap();
        scheduleProfileSurfaceMarkerRepair(currentProfileLayer);

        return;
      }
      if (Date.now() < ignoreMutationsUntil) {
        scheduleIgnoredMutationRecheck();

        return;
      }
      if (mutationApplyTimer) return;

      mutationApplyTimer = setTimeout(() => {
        mutationApplyTimer = null;
        if (isProfileHistoryRoute(location.pathname)) {
          scheduleMatchLinkResultMarkPass(false);

          return;
        }
        if (getProfileBackgroundRouteMode(location.pathname) === 'profile-surface') {
          scheduleMatchLinkResultMarkPass(false);
        }
        scheduleProfileBackgroundApply();
      }, 500);
    });

    // Fullscreen backgrounds skip mutation-driven applies, and queue cards mount
    // or switch variant classes after the first pass. Keep the accent mirror in
    // step with the play bar and top navigation; the mirror node lives outside them.
    let matchmakingAccentSyncTimer = null;
    let matchmakingAccentSyncPending = false;
    let matchmakingMatchFoundPending = false;

    const matchmakingObserver = new MutationObserver((mutations) => {
      markMatchmakingGameUpdateNotices();
      markMatchmakingSeasonNotices();
      if (!document.documentElement.classList.contains(MATCHMAKING_CLASS_NAME)) return;
      // The lazy "Match found" modal mounts in a portal outside the play bar.
      matchmakingMatchFoundPending ||= mutations.some(
        (mutation) =>
          (mutation.target.nodeType === Node.TEXT_NODE
            ? mutation.target.parentElement
            : /** @type {Element} */ (mutation.target)
          )?.closest?.(MATCHMAKING_DIALOG_SELECTOR) ||
          [...mutation.addedNodes].some(
            (node) =>
              /** @type {Element} */ (node).matches?.(MATCHMAKING_DIALOG_SELECTOR) ||
              /** @type {Element} */ (node).querySelector?.(MATCHMAKING_DIALOG_SELECTOR)
          )
      );
      matchmakingAccentSyncPending ||= mutations.some(
        (mutation) =>
          (mutation.target.nodeType === Node.TEXT_NODE
            ? mutation.target.parentElement
            : /** @type {Element} */ (mutation.target)
          )?.closest?.(MATCHMAKING_PLAY_BAR_SELECTOR) ||
          /** @type {Element} */ (mutation.target).closest?.(MATCHMAKING_TOP_BAR_SELECTOR) ||
          (document.documentElement.classList.contains(LOBBY_CLASS_NAME) &&
            /** @type {Element} */ (mutation.target).closest?.(LOBBY_SURFACE_SELECTOR)) ||
          [...mutation.addedNodes].some((node) => {
            const element = /** @type {Element} */ (node);

            return (
              element.matches?.(MATCHMAKING_PLAY_BAR_SELECTOR) ||
              element.querySelector?.(MATCHMAKING_PLAY_BAR_SELECTOR) ||
              element.matches?.(MATCHMAKING_TOP_BAR_SELECTOR) ||
              element.querySelector?.(MATCHMAKING_TOP_BAR_SELECTOR) ||
              (document.documentElement.classList.contains(LOBBY_CLASS_NAME) &&
                (element.matches?.(LOBBY_SURFACE_SELECTOR) ||
                  element.querySelector?.(LOBBY_SURFACE_SELECTOR)))
            );
          })
      );
      if (
        matchmakingAccentSyncTimer ||
        !(matchmakingAccentSyncPending || matchmakingMatchFoundPending)
      ) {
        return;
      }
      matchmakingAccentSyncTimer = setTimeout(() => {
        const syncAccent = matchmakingAccentSyncPending;
        const markMatchFound = matchmakingMatchFoundPending;

        matchmakingAccentSyncTimer = null;
        matchmakingAccentSyncPending = false;
        matchmakingMatchFoundPending = false;
        if (!document.documentElement.classList.contains(MATCHMAKING_CLASS_NAME)) return;
        if (syncAccent) {
          syncMatchmakingNativeAccentRules(
            document.documentElement.classList.contains(LOBBY_CLASS_NAME)
          );
        }
        if (markMatchFound) markMatchmakingMatchFound();
      }, 250);
    });

    // Expose so mark pass can suppress observer feedback from setAttribute.
    globalThis.__fesIgnoreProfileMutationsUntil = (until) => {
      ignoreMutationsUntil = until;
    };

    // SPA tab switches (Итоги ↔ История матчей).
    const notifyProfilePathChange = () => {
      if (
        globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended() ||
        location.pathname === lastProfilePathname
      )
        return;
      lastProfilePathname = location.pathname;
      resetOwnProfileUploadButtonRetry();
      faceitAbsoluteNamespace.profileCopyFeature?.dismissStaleCopyDialog();
      recoverProfileCustomizationViewerSettings();
      applyLocalSectionVisibility();
      forceNextProfileSurfaceScan = true;
      resetUnresolvedProfileMarkerGap();
      // A new visit to history classifies and settles again.
      historyClassifiedPathname = '';
      historySettledPathname = '';
      clearTimeout(historySettleTimer);
      historySettleTimer = null;
      if (passiveHistoryMarkerTimer) {
        clearTimeout(passiveHistoryMarkerTimer);
        passiveHistoryMarkerTimer = null;
      }
      cancelMatchLinkResultMarkPass();
      if (mutationApplyTimer) {
        clearTimeout(mutationApplyTimer);
        mutationApplyTimer = null;
      }
      clearTimeout(mutationGlassTimer);
      mutationGlassTimer = null;
      historyMatchMarkRetryCount = 0;
      historyMatchMarkStableAt = 0;
      lastHistoryMatchMarkAt = 0;
      if (applyTimer) {
        clearTimeout(applyTimer);
        applyTimer = null;
      }
      const pathname = location.pathname;

      applyTimer = setTimeout(() => {
        applyTimer = null;
        if (location.pathname !== pathname) return;
        applyProfileBackground();
        // Direct mark + one delayed pass (table may mount late after SPA).
        if (typeof globalThis.__fesIgnoreProfileMutationsUntil === 'function') {
          globalThis.__fesIgnoreProfileMutationsUntil(Date.now() + 500);
        }
        markMatchLinkResultSurfaces();
        scheduleMatchLinkResultMarkPass(true);
        historyMatchLateMountTimer = setTimeout(() => {
          historyMatchLateMountTimer = null;
          if (location.pathname !== pathname) return;
          markMatchLinkResultSurfaces();
          scheduleMatchLinkResultMarkPass(true);
        }, 800);
      }, 120);
    };

    lastProfilePathname = location.pathname;
    window.addEventListener('popstate', notifyProfilePathChange);
    // Колонка FACEIT зависит от вьюпорта — держим метрики блоков актуальными.
    window.addEventListener('resize', () => {
      if (!globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended())
        syncProfileMainColumnMetrics();
    });
    const wrapHistory = () => {
      if (/** @type {any} */ (history.pushState).__fesWrapped) return;
      const originalPushState = history.pushState.bind(history);
      const originalReplaceState = history.replaceState.bind(history);
      const wrappedPush = (...args) => {
        originalPushState(...args);
        notifyProfilePathChange();
      };
      const wrappedReplace = (...args) => {
        originalReplaceState(...args);
        notifyProfilePathChange();
      };

      wrappedPush.__fesWrapped = true;
      wrappedReplace.__fesWrapped = true;
      history.pushState = wrappedPush;
      history.replaceState = wrappedReplace;
    };

    let historyWrapInterval = null;
    let pathPollInterval = null;
    const syncProfilePowerSaving = () => {
      const powerSaving = faceitAbsoluteNamespace.matchPowerSaving;
      const suspended = powerSaving?.isSuspended();

      if (suspended && historyWrapInterval !== null) {
        profileObserver.disconnect();
        matchmakingObserver.disconnect();
        clearInterval(historyWrapInterval);
        clearInterval(pathPollInterval);
        historyWrapInterval = null;
        pathPollInterval = null;
        clearTimeout(matchmakingAccentSyncTimer);
        matchmakingAccentSyncTimer = null;
        matchmakingAccentSyncPending = false;
        matchmakingMatchFoundPending = false;
        clearTimeout(applyTimer);
        applyTimer = null;
        clearTimeout(mutationApplyTimer);
        mutationApplyTimer = null;
        clearTimeout(mutationGlassTimer);
        mutationGlassTimer = null;
        cancelMatchLinkResultMarkPass();
        clearTimeout(profileSurfaceRepairTimer);
        profileSurfaceRepairTimer = null;
        clearTimeout(historySettleTimer);
        historySettleTimer = null;
        clearTimeout(historySidebarRefreshTimer);
        historySidebarRefreshTimer = null;
        // Resume re-classifies history from scratch rather than trusting state
        // recorded before the suspension.
        historyClassifiedPathname = '';
        historySettledPathname = '';
        pauseRemoteProfileCustomizationLookup();
        clearRemotePremiumTimers();
      } else if (!suspended && historyWrapInterval === null) {
        profileObserver.observe(document.documentElement, {
          childList: true,
          characterData: true,
          subtree: true,
        });
        matchmakingObserver.observe(document.documentElement, {
          attributeFilter: ['class'],
          childList: true,
          characterData: true,
          subtree: true,
        });
        wrapHistory();
        // Next may replace history methods after load. Poll as a fallback.
        historyWrapInterval = setInterval(wrapHistory, 10000);
        pathPollInterval = setInterval(notifyProfilePathChange, 2000);
      }
    };

    syncProfilePowerSaving();
    faceitAbsoluteNamespace.matchPowerSaving?.subscribe(() => {
      syncProfilePowerSaving();
      syncOwnProfilePreviewMotion();
      if (!profileBackgroundExtensionEnabled) return;
      if (faceitAbsoluteNamespace.matchPowerSaving.isSuspended()) {
        applyProfileGlassVariables(getActiveProfileBackgroundSettings());
        const image = getActiveProfileBackgroundImage();
        const style = document.documentElement.style;

        if (image)
          style.setProperty(
            '--fes-profile-background-image',
            `url("${image.replaceAll('"', '%22')}")`
          );
        else style.removeProperty('--fes-profile-background-image');
        updateProfileBackgroundLoadStatus();

        return;
      }
      forceNextProfileSurfaceScan = true;
      notifyProfilePathChange();
      applyProfileBackground();
      scheduleRemotePremiumTimers();
    });
  }

  function mutationsContainUnmarkedMatchSurface(mutations) {
    for (const mutation of mutations) {
      const target =
        mutation.target instanceof HTMLElement ? mutation.target : mutation.target?.parentElement;

      if (
        (mutation.type === 'characterData' || mutation.type === 'childList') &&
        target?.closest(
          `a[class*="MatchLink-sc-"]:not([${MATCH_HISTORY_RESULT_ATTRIBUTE}="win"]):not([${MATCH_HISTORY_RESULT_ATTRIBUTE}="loss"])`
        )
      ) {
        return true;
      }
      for (const node of mutation.addedNodes) {
        if (!(node instanceof HTMLElement)) continue;
        const className = String(node.className || '');

        if (
          /MatchLink-sc-/.test(className) &&
          node.getAttribute(MATCH_HISTORY_RESULT_ATTRIBUTE) !== 'win' &&
          node.getAttribute(MATCH_HISTORY_RESULT_ATTRIBUTE) !== 'loss'
        ) {
          return true;
        }
        if (
          node.querySelector?.(`a[class*="MatchLink-sc-"]:not([${MATCH_HISTORY_RESULT_ATTRIBUTE}])`)
        ) {
          return true;
        }
        const table = /MatchTable-sc-/.test(className)
          ? node
          : node.querySelector?.('[class*="MatchTable-sc-"]');
        const header = /MatchTableHeaderRow-sc-/.test(className)
          ? node
          : table?.querySelector?.('[class*="MatchTableHeaderRow-sc-"]') ||
            node.querySelector?.('[class*="MatchTableHeaderRow-sc-"]');

        if (!table && !header) continue;

        const shell = table?.parentElement;

        if (
          shell?.getAttribute(RECENT_MATCHES_ATTRIBUTE) !== 'true' ||
          header?.getAttribute(MATCH_HISTORY_HEADER_ATTRIBUTE) !== 'true'
        ) {
          return true;
        }
      }
      for (const node of mutation.removedNodes) {
        if (!(node instanceof HTMLElement)) continue;
        if (
          node.getAttribute(RECENT_MATCHES_ATTRIBUTE) === 'true' ||
          node.getAttribute(MATCH_HISTORY_HEADER_ATTRIBUTE) === 'true' ||
          node.querySelector?.(
            `[${RECENT_MATCHES_ATTRIBUTE}='true'], [${MATCH_HISTORY_HEADER_ATTRIBUTE}='true']`
          )
        ) {
          return true;
        }
      }
    }

    return false;
  }

  function mutationsContainProfileAvatarActionRemount(mutations, layer) {
    if (!(layer instanceof HTMLElement)) return false;
    const ownedSurfaceSelector = `[${AVATAR_ACTIONS_ATTRIBUTE}='true']`;
    const hasCurrentMarker = Boolean(
      layer.isConnected !== false && layer.querySelector(ownedSurfaceSelector)
    );

    for (const mutation of mutations) {
      const targetElement =
        mutation.target instanceof HTMLElement ? mutation.target : mutation.target.parentElement;

      if (
        targetElement instanceof HTMLElement &&
        layer.contains(targetElement) &&
        targetElement.closest(ownedSurfaceSelector) &&
        (mutation.type === 'childList' || mutation.type === 'characterData')
      ) {
        return true;
      }
      const mutationWithinLayer =
        mutation.target === layer ||
        (mutation.target instanceof HTMLElement && layer.contains(mutation.target));

      for (const node of mutation.removedNodes) {
        if (!(node instanceof HTMLElement)) continue;
        if (
          node === layer ||
          node.contains(layer) ||
          (mutationWithinLayer &&
            (node.getAttribute(AVATAR_ACTIONS_ATTRIBUTE) === 'true' ||
              node.querySelector?.(ownedSurfaceSelector)))
        ) {
          return true;
        }
      }
      if (!mutationWithinLayer || hasCurrentMarker || layer.isConnected === false) continue;
      for (const node of mutation.addedNodes) {
        if (!(node instanceof HTMLElement) || !layer.contains(node)) continue;
        const candidates = [
          ...(node.matches?.('div') ? [node] : []),
          ...Array.from(node.querySelectorAll?.('div') || []),
        ];

        for (const candidate of candidates) {
          if (
            !layer.contains(candidate) ||
            candidate.getAttribute(AVATAR_ACTIONS_ATTRIBUTE) === 'true'
          ) {
            continue;
          }
          if (isProfileAvatarActionTextSurface(candidate, layer)) return true;
        }
      }
    }

    return false;
  }

  function applyLocalProfileHideSettings(settings) {
    profileButtonsHidden = Boolean(settings[HIDE_PROFILE_BUTTONS_STORAGE_KEY]);
    profileCardHidden = Boolean(settings[HIDE_PROFILE_CARD_STORAGE_KEY]);
    profileDescriptionHidden = Boolean(settings[HIDE_PROFILE_DESCRIPTION_STORAGE_KEY]);
    gameHistoryHidden = Boolean(settings[HIDE_GAME_HISTORY_STORAGE_KEY]);
    recentActivityHidden = Boolean(settings[HIDE_RECENT_ACTIVITY_STORAGE_KEY]);
    guestBookHidden = Boolean(settings[HIDE_GUEST_BOOK_STORAGE_KEY]);
    bestMomentsHidden = Boolean(settings[HIDE_BEST_MOMENTS_STORAGE_KEY]);
    seasonGlowHidden = Boolean(settings[HIDE_SEASON_GLOW_STORAGE_KEY]);
    seasonRecapHidden = Boolean(settings[HIDE_SEASON_RECAP_STORAGE_KEY]);
    for (const { key } of LEVEL_ACCENT_OPTIONS) {
      if (key in settings) levelAccentSettings.set(key, settings[key] !== false);
    }
  }

  function applyLocalSectionVisibility() {
    const routeMode = getProfileBackgroundRouteMode(location.pathname);

    const onHome = HOME_ROUTE_PATTERN.test(location.pathname);
    // Главная и matchmaking делят режим фона, но не скрытия блоков.
    const routeMatches = {
      profile: routeMode.startsWith('profile-'),
      home: onHome,
      lobby: LOBBY_ROUTE_PATTERN.test(location.pathname),
      matchmaking:
        routeMode === 'matchmaking' && !onHome && !LOBBY_ROUTE_PATTERN.test(location.pathname),
    };

    for (const { key, className, route } of LOCAL_SECTION_HIDE_OPTIONS) {
      const matchesRoute = routeMatches[route] === true;

      document.documentElement.classList.toggle(
        className,
        profileBackgroundExtensionEnabled &&
          matchesRoute &&
          localSectionHideSettings.get(key) === true
      );
    }
    markMatchmakingSeasonNotices();
    markMatchmakingGameUpdateNotices();
  }

  // Marks while either status bar toggle is active: the game update rule skips the marked
  // season line, the season rule hides only it.
  let matchmakingSeasonNoticeMarked = false;

  function markMatchmakingSeasonNotices() {
    const root = document.documentElement.classList;
    const marking =
      root.contains('fes-hide-matchmaking-season-notice') ||
      root.contains('fes-hide-matchmaking-game-update');

    if (!marking && !matchmakingSeasonNoticeMarked) return;
    matchmakingSeasonNoticeMarked = marking;
    for (const bar of document.querySelectorAll(MATCHMAKING_STATUS_BAR_SELECTOR)) {
      const season = marking && MATCHMAKING_SEASON_NOTICE_TEXT.test(bar.textContent || '');

      if (season === bar.hasAttribute(MATCHMAKING_SEASON_NOTICE_ATTRIBUTE)) continue;
      if (season) bar.setAttribute(MATCHMAKING_SEASON_NOTICE_ATTRIBUTE, 'true');
      else bar.removeAttribute(MATCHMAKING_SEASON_NOTICE_ATTRIBUTE);
    }
  }

  // Marks only while the hide toggle is active, so the panel keeps its native
  // surface handling otherwise; independent of any matchmaking background.
  let matchmakingGameUpdateMarked = false;

  function markMatchmakingGameUpdateNotices() {
    const hiding = document.documentElement.classList.contains('fes-hide-matchmaking-game-update');

    if (!hiding && !matchmakingGameUpdateMarked) return;
    matchmakingGameUpdateMarked = hiding;
    for (const panel of document.querySelectorAll(
      `${MATCHMAKING_PLAY_BAR_SELECTOR} [class*="ErrorPanel__Container-sc-"]`
    )) {
      const text = panel.textContent || '';
      // AntiCheat notices explain why queueing is blocked; they always stay visible.
      const update =
        hiding &&
        Boolean(panel.querySelector('svg[color="caution"]')) &&
        MATCHMAKING_GAME_UPDATE_TEXT.test(text) &&
        !MATCHMAKING_ANTICHEAT_TEXT.test(text) &&
        !panel.hasAttribute(MATCHMAKING_ANTICHEAT_ATTRIBUTE) &&
        !panel.querySelector('a[href^="https://anticheat-client.faceit-cdn.net/"]');

      if (update === panel.hasAttribute(MATCHMAKING_GAME_UPDATE_ATTRIBUTE)) continue;
      if (update) panel.setAttribute(MATCHMAKING_GAME_UPDATE_ATTRIBUTE, 'true');
      else panel.removeAttribute(MATCHMAKING_GAME_UPDATE_ATTRIBUTE);
    }
  }

  function applyProfileBackground() {
    if (globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended()) return;

    return faceitAbsoluteNamespace.pageDiagnostics
      ? faceitAbsoluteNamespace.pageDiagnostics.measure(
          'profile-background',
          applyProfileBackgroundMeasured
        )
      : applyProfileBackgroundMeasured();
  }

  function applyProfileBackgroundMeasured() {
    applyLocalSectionVisibility();
    if (!profileBackgroundExtensionEnabled) {
      recordProfileBackgroundRenderState('disabled');
      clearRemotePremiumTimers();
      clearProfileBackgroundState();
      removeOwnProfileBackgroundUploadButton();
      updateProfileBackgroundLoadStatus();

      return;
    }
    clearTimeout(applyTimer);
    applyTimer = null;
    lastApplyAt = Date.now();
    const routeMode = getProfileBackgroundRouteMode(location.pathname);
    const nickname = getNicknameFromProfileUrl(location.pathname) || '';

    if (routeMode !== 'matchmaking') clearMatchmakingBackground();
    if (routeMode !== 'profile-passive-subroute') passiveLayerRetryCount = 0;
    refreshRemoteProfileCustomization(routeMode, nickname);
    updateProfileBackgroundLoadStatus();
    if (routeMode === 'non-player') {
      recordProfileBackgroundRenderState('not-profile');
      clearProfileBackgroundState();

      return;
    }
    applyProfileBackgroundVariables();
    const activeBackgroundImage = getActiveProfileBackgroundImage();

    if (routeMode === 'matchmaking') {
      applyMatchmakingBackground(activeBackgroundImage);

      return;
    }
    if (!activeBackgroundImage) {
      let reason = remoteBackgroundImage ? 'visibility-filtered' : 'no-active-image';

      if (!profileCustomizationViewerSettingsReady) {
        reason = profileCustomizationViewerSettingsRequest ? 'settings-loading' : 'settings-error';
      }
      recordProfileBackgroundRenderState(reason);
      faceitAbsoluteNamespace.profileBackgroundEffects?.clear();
      applyProfileBackgroundShell(nickname, () => {
        ensureOwnProfileBackgroundUploadButton(routeMode, nickname);
        // The shell owns surface marking even while the image is still loading.
        if (routeMode === 'profile-surface' || isProfileHistoryRoute(location.pathname)) {
          scheduleMatchLinkResultMarkPass(true);
        }
      });

      return;
    }
    const imageVarValue = `url("${activeBackgroundImage.replaceAll('"', '%22')}")`;

    if (typeof setRootCssProperty === 'function') {
      setRootCssProperty('--fes-profile-background-image', imageVarValue);
    } else {
      document.documentElement.style.setProperty('--fes-profile-background-image', imageVarValue);
    }
    recordProfileBackgroundRenderState('image-selected');
    queueProfileBackgroundPresentationApply();

    const forceProfileSurfaceScan = forceNextProfileSurfaceScan;

    forceNextProfileSurfaceScan = false;
    if (isProfileBackgroundFullscreenActive()) {
      if (typeof resetMissingLayerRetry === 'function') resetMissingLayerRetry();
      applyFullscreenProfileBackground(nickname, forceProfileSurfaceScan);
      // Overview "Недавние матчи" rows remount on SPA return — always re-mark.
      if (routeMode === 'profile-surface' || isProfileHistoryRoute(location.pathname)) {
        scheduleMatchLinkResultMarkPass(true);
      }

      return;
    }
    if (routeMode === 'profile-passive-subroute') {
      if (typeof resetMissingLayerRetry === 'function') resetMissingLayerRetry();
      applyPassiveProfileBackground(forceProfileSurfaceScan);

      return;
    }
    const rootClasses = [CLASS_NAME, IMAGE_CLASS_NAME];
    // Before the checks below read layout, like the nodes: see addProfileBackgroundRootClasses.
    const addedRootClasses = addProfileBackgroundRootClasses(rootClasses);
    // An image that arrives before any backdrop finds the marks of the shell pass:
    // add the nodes and keep the marks. Blocks may have mounted since that pass, so
    // here an open gap or an unmarked block always means a full pass, settled or not.
    const fromShell =
      !forceProfileSurfaceScan &&
      !document.querySelector(`[${BACKDROP_ATTRIBUTE}]`) &&
      hasMarkedProfileBackgroundShell(nickname);

    if (fromShell) insertProfileBackgroundNodes(lastProfileLayer);
    const canReuseShell =
      fromShell &&
      isVisibleElement(lastProfileLayer) &&
      !hasCriticalReusableProfileBackgroundMarkerGap(lastProfileLayer) &&
      !hasUnmarkedCurrentSeasonCard(lastProfileLayer) &&
      !hasUnmarkedNativeProfileWrapper(lastProfileLayer);
    const canReuseLayer =
      !forceProfileSurfaceScan &&
      !fromShell &&
      hasReusableProfileBackgroundLayer(nickname) &&
      // Критичных маркеров нет (аватар-карточка и т.п.) — ремонт бессмыслен:
      // он не умеет ставить их с нуля на догидратированном DOM. Падаем в
      // полную разметку — она самолечится на следующих apply-проходах,
      // пока FACEIT не домонтирует профиль.
      !hasActionableProfileMarkerGap(lastProfileLayer) &&
      !(
        lastProfileLayer !== staleSeasonCardSettledLayer &&
        hasUnmarkedCurrentSeasonCard(lastProfileLayer)
      );

    if (canReuseShell || canReuseLayer) {
      if (typeof resetMissingLayerRetry === 'function') resetMissingLayerRetry();
      const repaired = repairReusableProfileBackgroundMarkers(lastProfileLayer);

      // Tabs that mounted after the shell pass: the repair does not look for them.
      if (canReuseShell) {
        markPassiveProfileChromeSurfaces(lastProfileLayer);
        markActiveProfilePrimaryTab(lastProfileLayer);
      }
      scheduleUnresolvedProfileMarkerGapRetry();
      if (!repaired) ensureOwnProfileBackgroundUploadButton(routeMode, nickname);
      scheduleMatchLinkResultMarkPass(true);

      return;
    }
    const layer = findProfileBackgroundLayer();

    if (layer) {
      if (typeof resetMissingLayerRetry === 'function') resetMissingLayerRetry();
      markProfileBackgroundLayers(
        layer,
        rootClasses,
        () => {
          lastProfileLayer = layer;
          lastProfileNickname = nickname;
          noteProfileMarkerGapAfterFullPass(layer);
          // A full pass marks every hydrated season card; if one stays unmarked,
          // do not let it force another full pass on this layer.
          staleSeasonCardSettledLayer = hasUnmarkedCurrentSeasonCard(layer) ? layer : null;
          scheduleMatchLinkResultMarkPass(true);
        },
        addedRootClasses,
        insertProfileBackgroundNodes
      );
    } else {
      recordProfileBackgroundRenderState('profile-layer-missing');
      if (typeof scheduleMissingLayerRetry === 'function' && missingLayerRetryCount < 3) {
        clearProfileBackgroundState({ preserveMedia: true, keepLayerRetry: true });
        scheduleMissingLayerRetry();
      } else {
        if (typeof resetMissingLayerRetry === 'function') resetMissingLayerRetry();
        clearProfileBackgroundState();
      }
    }
  }

  function applyProfileBackgroundFullscreenModeChange() {
    if (globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended()) return;
    if (getProfileBackgroundRouteMode(location.pathname) === 'matchmaking') {
      applyProfileBackground();

      return;
    }
    if (!profileBackgroundExtensionEnabled) {
      clearProfileBackgroundState();
      removeOwnProfileBackgroundUploadButton();

      return;
    }
    applyProfileBackgroundVariables();
    const activeBackgroundImage = getActiveProfileBackgroundImage();

    if (
      !activeBackgroundImage ||
      getProfileBackgroundRouteMode(location.pathname) === 'non-player'
    ) {
      if (
        !activeBackgroundImage &&
        getProfileBackgroundRouteMode(location.pathname) !== 'non-player'
      ) {
        applyProfileBackgroundShell(getNicknameFromProfileUrl(location.pathname) || '');
      } else {
        clearProfileBackgroundState();
      }

      return;
    }
    document.documentElement.style.setProperty(
      '--fes-profile-background-image',
      `url("${activeBackgroundImage.replaceAll('"', '%22')}")`
    );
    document.documentElement.classList.add(CLASS_NAME, IMAGE_CLASS_NAME);
    // Выключение полного экрана: полноэкранный backdrop живёт на body и
    // пережил бы переход — обычный путь его не убирает (только clear-state).
    if (!isProfileBackgroundFullscreenActive()) removeFullscreenProfileBackgroundBackdrop();
    const nickname = getNicknameFromProfileUrl(location.pathname) || '';
    const layer = findReusableProfileBackgroundLayer(nickname);

    if (layer) {
      setProfileBackgroundAttribute(layer, LAYER_ATTRIBUTE);
      ensureProfileBackgroundBackdrop(layer);
      lastProfileLayer = layer;
      lastProfileNickname = nickname;
    } else if (!isProfileBackgroundFullscreenActive()) {
      applyProfileBackground();

      return;
    } else {
      scheduleFullscreenProfileLayerRetry(nickname);
    }
    if (isProfileBackgroundFullscreenActive()) ensureFullscreenProfileBackgroundBackdrop();
    queueProfileBackgroundPresentationApply();
  }

  function applyPopupProfileCustomization(message) {
    const source = resolveActiveProfileBackgroundSource();
    const previousSettings =
      getActiveProfileBackgroundSettings(source) || createDefaultRemoteProfileBackgroundSettings();
    const settings = message.settings
      ? normalizeRemoteProfileCustomizationSettings({ settings: message.settings })
      : null;
    const viewingOwnProfile = Boolean(
      source.asset && !source.isOwnFallback && isOwnProfileBackgroundDescriptor()
    );

    profileCustomizationPreviewSettings = message.previewActive !== false ? settings : null;
    if (!settings) {
      applyProfileBackground();

      return { ok: true };
    }
    if (message.previewActive === false) {
      if (viewingOwnProfile) remoteProfileBackgroundSettings = settings;
      if (ownFallbackProfile) ownFallbackProfile = { ...ownFallbackProfile, settings };
    }
    // Navigation accents belong to the viewer on every route.
    applyNavigationAccents(settings[OUTLINE_COLOR_STORAGE_KEY]);
    if (!source.asset || (!viewingOwnProfile && !source.isOwnFallback)) {
      return { ok: true, applied: false };
    }
    applyProfileCustomizationPreviewSettings(settings, previousSettings);

    return { ok: true, applied: true };
  }

  function applyProfileCustomizationPreviewSettings(nextSettings, previousSettings) {
    if (globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended()) return;
    if (previousSettings[FULLSCREEN_STORAGE_KEY] !== nextSettings[FULLSCREEN_STORAGE_KEY]) {
      applyProfileBackgroundFullscreenModeChange();

      return;
    }
    applyProfileGlassVariables(nextSettings);
    applyLobbyAccentContrast(
      nextSettings[OUTLINE_COLOR_STORAGE_KEY],
      nextSettings[CARD_OPACITY_STORAGE_KEY]
    );
    const style = document.documentElement.style;

    for (const [key, property] of [
      [BACKDROP_OPACITY_STORAGE_KEY, '--fes-profile-background-backdrop-opacity'],
      [PANEL_OPACITY_STORAGE_KEY, '--fes-profile-background-panel-opacity'],
      [CARD_OPACITY_STORAGE_KEY, '--fes-profile-background-card-opacity'],
      [OUTLINE_OPACITY_STORAGE_KEY, '--fes-profile-background-outline-opacity'],
      [OUTLINE_WIDTH_STORAGE_KEY, '--fes-profile-background-outline-width'],
      [OUTLINE_COLOR_STORAGE_KEY, '--fes-profile-background-outline-rgb'],
    ]) {
      if (
        previousSettings[key] === nextSettings[key] &&
        !(
          key === OUTLINE_COLOR_STORAGE_KEY &&
          previousSettings[DESATURATE_STORAGE_KEY] !== nextSettings[DESATURATE_STORAGE_KEY]
        )
      )
        continue;
      let value = String(nextSettings[key]);

      if (key === OUTLINE_WIDTH_STORAGE_KEY) value = `${nextSettings[key]}px`;
      if (key === OUTLINE_COLOR_STORAGE_KEY) {
        value = profilePaintRgb(nextSettings[key], nextSettings[DESATURATE_STORAGE_KEY] === true);
        style.setProperty('--fes-profile-outline-paint-contrast', profilePaintContrast(value));
      }

      style.setProperty(property, value);
    }
    setProfileBackgroundRootClass(
      PROFILE_DESATURATE_CLASS_NAME,
      nextSettings[DESATURATE_STORAGE_KEY] === true
    );
    setProfileBackgroundRootClass(
      MATCH_HISTORY_RESULT_OUTLINES_CLASS_NAME,
      nextSettings[MATCH_HISTORY_RESULT_OUTLINES_STORAGE_KEY] === true
    );
    applyProfileOutlineGlow(nextSettings, nextSettings[DESATURATE_STORAGE_KEY] === true);
    applyProfileTextColor(nextSettings[TEXT_COLOR_STORAGE_KEY]);
    applyProfileTextGlow(nextSettings);
    applyProfileFont(nextSettings[FONT_ASSET_STORAGE_KEY]);
    queueProfileBackgroundPresentationApply();
  }

  function applyProfileBackgroundRouteChange() {
    profileCustomizationPreviewSettings = null;
    backgroundDiagnosticKey = '';
    if (globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended()) return;
    if (!profileBackgroundExtensionEnabled) {
      clearProfileBackgroundState();
      removeOwnProfileBackgroundUploadButton();

      return;
    }
    const routeMode = getProfileBackgroundRouteMode(location.pathname);

    refreshRemoteProfileCustomization(
      routeMode,
      getNicknameFromProfileUrl(location.pathname) || ''
    );
    updateProfileBackgroundLoadStatus();

    if (routeMode !== 'profile-surface') {
      applyProfileBackground();

      return;
    }
    applyProfileBackgroundVariables();
    const activeBackgroundImage = getActiveProfileBackgroundImage();

    if (!activeBackgroundImage) {
      const nickname = getNicknameFromProfileUrl(location.pathname) || '';

      applyProfileBackgroundShell(nickname, () =>
        ensureOwnProfileBackgroundUploadButton(routeMode, nickname)
      );

      return;
    }
    document.documentElement.style.setProperty(
      '--fes-profile-background-image',
      `url("${activeBackgroundImage.replaceAll('"', '%22')}")`
    );
    document.documentElement.classList.add(CLASS_NAME, IMAGE_CLASS_NAME);
    const nickname = getNicknameFromProfileUrl(location.pathname) || '';
    const layer = findReusableProfileBackgroundLayer(nickname);

    if (layer && isProfileBackgroundLayer(layer)) {
      lastProfileLayer = layer;
      lastProfileNickname = nickname;
      scheduleProfileSurfaceMarkerRepair(layer);

      return;
    }
    forceNextProfileSurfaceScan = true;
    scheduleProfileBackgroundApply();
  }

  // `afterShell` runs once the shell is in place, after a deferred marking tail too.
  function applyProfileBackgroundShell(nickname, afterShell = null) {
    const forceProfileSurfaceScan = forceNextProfileSurfaceScan;
    const hadImage = document.documentElement.classList.contains(IMAGE_CLASS_NAME);

    forceNextProfileSurfaceScan = false;
    document.documentElement.style.removeProperty('--fes-profile-background-image');
    document.documentElement.classList.remove(IMAGE_CLASS_NAME);
    removeProfileBackgroundBackdrop();

    // A shell deliberately has no backdrop. Keep the same hydration/route
    // invalidation as the image path before reusing its surface markers.
    if (
      !forceProfileSurfaceScan &&
      !hadImage &&
      hasReusableProfileBackgroundShell(nickname) &&
      !hasActionableProfileMarkerGap(lastProfileLayer) &&
      !(
        lastProfileLayer !== staleSeasonCardSettledLayer &&
        hasUnmarkedCurrentSeasonCard(lastProfileLayer)
      )
    ) {
      repairReusableProfileBackgroundMarkers(lastProfileLayer);
      markPassiveProfileChromeSurfaces(lastProfileLayer);
      markActiveProfilePrimaryTab(lastProfileLayer);
      scheduleUnresolvedProfileMarkerGapRetry();
      document.documentElement.classList.add(CLASS_NAME);
      noBackgroundShellRetryCount = 0;
      afterShell?.();

      return;
    }
    const rootClasses = [CLASS_NAME];
    const addedRootClasses = addProfileBackgroundRootClasses(rootClasses);
    const layer = findProfileBackgroundLayer();

    if (!layer) {
      clearProfileBackgroundState({ keepNoBackgroundRetry: true });
      scheduleNoBackgroundProfileShellRetry(nickname);
      afterShell?.();

      return;
    }
    markProfileBackgroundLayers(
      layer,
      rootClasses,
      () => {
        lastProfileLayer = layer;
        lastProfileNickname = nickname;
        noteProfileMarkerGapAfterFullPass(layer);
        staleSeasonCardSettledLayer = hasUnmarkedCurrentSeasonCard(layer) ? layer : null;
        noBackgroundShellRetryCount = 0;
        afterShell?.();
      },
      addedRootClasses
    );
  }

  function clearProfileBackgroundState(options = {}) {
    cancelPendingProfileMarkingTail();
    diagnosticLiveRim = null;
    document.documentElement.classList.remove('fes-profile-material-glass');
    document.documentElement.style.removeProperty('--fes-profile-background-panel-rgb');
    document.documentElement.style.removeProperty('--fes-profile-background-card-rgb');
    faceitAbsoluteNamespace.profileLiveRim?.clear();
    faceitAbsoluteNamespace.profileGlassScrollbar?.clear();
    clearMatchmakingBackground();
    clearProfileBackgroundLayers();
    clearProfileBackgroundShellState(options);
    applyProfileTextColor('');
    applyProfileTextGlow(null);
    applyProfileFont('');
  }

  // Re-applies keep the "Match found" marks: they record native orange, which a
  // repainted (or transitioning) element can no longer report when re-measured.
  function clearMatchmakingBackground(keepMatchFound = false) {
    const matchFound = keepMatchFound
      ? ''
      : `, [${MATCHMAKING_MATCH_FOUND_ATTRIBUTE}], [${MATCHMAKING_MATCH_FOUND_PAINT_ATTRIBUTE}]`;

    document.documentElement.classList.remove(MATCHMAKING_CLASS_NAME, LOBBY_CLASS_NAME);
    document
      .querySelectorAll(
        `[${MATCHMAKING_LAYER_ATTRIBUTE}], [${MATCHMAKING_SHELL_ATTRIBUTE}], [${MATCHMAKING_ANTICHEAT_ATTRIBUTE}], [${MATCHMAKING_CURRENT_MATCH_ATTRIBUTE}], [${MATCHMAKING_INVITATION_ACTION_ATTRIBUTE}]${matchFound}`
      )
      .forEach((element) => {
        removeProfileBackgroundAttribute(element, MATCHMAKING_LAYER_ATTRIBUTE);
        removeProfileBackgroundAttribute(element, MATCHMAKING_SHELL_ATTRIBUTE);
        removeProfileBackgroundAttribute(element, MATCHMAKING_ANTICHEAT_ATTRIBUTE);
        removeProfileBackgroundAttribute(element, MATCHMAKING_CURRENT_MATCH_ATTRIBUTE);
        removeProfileBackgroundAttribute(element, MATCHMAKING_INVITATION_ACTION_ATTRIBUTE);
        if (keepMatchFound) return;
        removeProfileBackgroundAttribute(element, MATCHMAKING_MATCH_FOUND_ATTRIBUTE);
        removeProfileBackgroundAttribute(element, MATCHMAKING_MATCH_FOUND_PAINT_ATTRIBUTE);
      });
    if (!keepMatchFound) matchmakingPaintChecked = new WeakMap();
  }

  function collectMatchmakingNativeAccentRules(rules, classes, output, lobby = false) {
    for (const rule of rules) {
      if (rule.selectorText && rule.style) {
        const selectorClasses = rule.selectorText.match(/\.[\w-]+/g) || [];

        if (!selectorClasses.some((name) => classes.has(name.slice(1)))) continue;
        const declarations = [];
        let filledAccent = false;

        for (let index = 0; index < rule.style.length; index += 1) {
          const property = rule.style[index];
          let value = rule.style.getPropertyValue(property);

          // FACEIT's filled button has a separate lighter hover/focus shade.
          LOBBY_NATIVE_HOVER_ORANGE.lastIndex = 0;
          const hoverAccent = lobby && LOBBY_NATIVE_HOVER_ORANGE.test(value);

          MATCHMAKING_NATIVE_ORANGE.lastIndex = 0;
          if (!hoverAccent && !MATCHMAKING_NATIVE_ORANGE.test(value)) continue;
          if (
            lobby &&
            /^(background|background-color)$/.test(property) &&
            /^(#ff4b00|#ff5500|#ff612b|rgb\(255,\s*(?:(75|85),\s*0|97,\s*43)\))$/i.test(
              value.trim()
            )
          )
            filledAccent = true;
          let accent = MATCHMAKING_TEXT_PAINT_PROPERTY.test(property)
            ? 'var(--fes-matchmaking-accent-text)'
            : 'var(--fes-matchmaking-accent)';

          if (lobby) accent = 'rgb(var(--fes-profile-background-outline-rgb, 255, 255, 255))';
          if (hoverAccent) {
            value = value.replace(
              LOBBY_NATIVE_HOVER_ORANGE,
              `color-mix(in srgb, ${accent}, white 12%)`
            );
          }
          const priority = rule.style.getPropertyPriority(property) ? ' !important' : '';

          declarations.push(
            `${property}: ${value.replace(MATCHMAKING_NATIVE_ORANGE, (_, alpha) =>
              alpha === undefined
                ? accent
                : `rgba(var(--fes-profile-background-outline-rgb, 255, 255, 255), ${alpha})`
            )}${priority}`
          );
        }
        if (filledAccent) declarations.push('color: var(--fes-lobby-accent-contrast, #111214)');
        if (declarations.length) {
          const paint = declarations.join('; ');
          // Mirrored hover rules must not overtake later native disabled paint.
          const body =
            lobby && !rule.selectorText.includes('::')
              ? `&:where(:not(:disabled, [aria-disabled="true"])) { ${paint} }`
              : paint;

          output.push(`${rule.selectorText} { ${body} }`);
        }
      } else if (rule.cssRules && (rule.media || rule.type === CSSRule.SUPPORTS_RULE)) {
        const nested = [];

        collectMatchmakingNativeAccentRules(rule.cssRules, classes, nested, lobby);
        if (nested.length) {
          const condition = rule.media
            ? `@media ${rule.media.mediaText}`
            : `@supports ${rule.conditionText}`;

          output.push(`${condition} { ${nested.join('\n')} }`);
        }
      }
    }
  }

  // FACEIT rotates its styled-components class hashes between deploys, so the
  // top navigation, play bar and room's orange variants cannot be pinned
  // in content.css. Mirror the native orange declarations of the generated
  // classes those components currently use, from the readable inline sheets,
  // scoped to their native containers. :where() keeps each mirror at the
  // native specificity, so native disabled/hover variants still win as before;
  // placing it after the source sheet makes the mirror win the tie.
  function syncMatchmakingNativeAccentRules(lobby = false) {
    markMatchmakingCurrentMatch();
    const styleId = lobby ? LOBBY_ACCENT_STYLE_ID : MATCHMAKING_ACCENT_STYLE_ID;
    const scope = lobby
      ? `html.${LOBBY_CLASS_NAME} ${LOBBY_SURFACE_SELECTOR}`
      : `html.${MATCHMAKING_CLASS_NAME} :is(${MATCHMAKING_PLAY_BAR_SELECTOR}, ${MATCHMAKING_TOP_BAR_SELECTOR})`;
    let style = document.getElementById(styleId);
    const rules = [];
    let lastSource = null;
    const classes = new Set();

    for (const element of document.querySelectorAll(
      lobby
        ? `${LOBBY_SURFACE_SELECTOR} *`
        : `${MATCHMAKING_PLAY_BAR_SELECTOR} :is(${MATCHMAKING_ACCENT_COMPONENTS}), ${MATCHMAKING_TOP_BAR_SELECTOR} [class*="Highlight-sc-"]`
    )) {
      const className = /** @type {HTMLElement | SVGElement} */ (element).className;

      for (const name of String(
        typeof className === 'string' ? className : className.baseVal
      ).split(/\s+/)) {
        // Hash classes only; readable component ids are stable and shared.
        if (name && !name.includes('__') && !name.includes('-sc-')) classes.add(name);
      }
    }
    const sourceStyles = Array.from(document.querySelectorAll('style')).filter(
      (source) => ![MATCHMAKING_ACCENT_STYLE_ID, LOBBY_ACCENT_STYLE_ID].includes(source.id)
    );
    const readStyleRuleCount = (node) => {
      try {
        return node.sheet?.cssRules?.length || 0;
      } catch {
        return 0;
      }
    };
    const cacheKey = `${lobby ? 1 : 0}|${Array.from(classes).sort().join(' ')}|${sourceStyles.length}|${sourceStyles.reduce((sum, node) => sum + (node.textContent?.length || 0) + readStyleRuleCount(node), 0)}`;
    const cached =
      typeof matchmakingAccentRuleCache !== 'undefined'
        ? matchmakingAccentRuleCache.get(styleId)
        : null;

    if (
      cached &&
      cached.key === cacheKey &&
      style?.isConnected &&
      (cached.lastSource
        ? cached.lastSource.isConnected && cached.lastSource.nextSibling === style
        : style.parentNode === (document.head || document.documentElement))
    ) {
      return;
    }
    for (const source of sourceStyles) {
      const before = rules.length;

      try {
        collectMatchmakingNativeAccentRules(source.sheet?.cssRules || [], classes, rules, lobby);
      } catch {
        continue;
      }
      if (rules.length > before) lastSource = source;
    }
    const text = rules.length ? `:where(${scope}) {\n${rules.join('\n')}\n}` : '';

    if (!style) {
      style = document.createElement('style');
      style.id = styleId;
    }
    if (style.textContent !== text) style.textContent = text;
    const parent = lastSource?.parentNode || document.head || document.documentElement;

    if (lastSource ? lastSource.nextSibling !== style : style.parentNode !== parent) {
      if (lastSource) lastSource.after(style);
      else parent.append(style);
    }
    if (typeof matchmakingAccentRuleCache !== 'undefined') {
      matchmakingAccentRuleCache.set(styleId, { key: cacheKey, lastSource });
    }
  }

  function markMatchmakingCurrentMatch() {
    const marked = new Set();

    for (const bar of document.querySelectorAll(MATCHMAKING_PLAY_BAR_SELECTOR)) {
      for (const button of bar.querySelectorAll('button, a[href]')) {
        if (/^(?:комната матча|match room)$/i.test(button.textContent.trim())) {
          setProfileBackgroundAttribute(button, MATCHMAKING_CURRENT_MATCH_ATTRIBUTE, 'button');
          marked.add(button);
        }
      }
      for (const panel of bar.querySelectorAll('[class*="ErrorPanel__Container-sc-"]')) {
        const content = panel.querySelector('[class*="ErrorPanel__Content-sc-"]') || panel;

        if (
          /^(?:ты в текущем матче|you(?:'re| are) in (?:an ongoing|a current|a) match)(?=\s|$)/i.test(
            content.textContent.trim()
          )
        ) {
          setProfileBackgroundAttribute(panel, MATCHMAKING_CURRENT_MATCH_ATTRIBUTE, 'notice');
          marked.add(panel);
        }
      }
    }
    for (const element of document.querySelectorAll(`[${MATCHMAKING_CURRENT_MATCH_ATTRIBUTE}]`)) {
      if (!marked.has(element)) {
        removeProfileBackgroundAttribute(element, MATCHMAKING_CURRENT_MATCH_ATTRIBUTE);
      }
    }
  }

  function markMatchmakingInvitationActions() {
    // The native dialog's invitation footer is a sibling of its heading block.
    // Keep discovery inside that footer, never across neighboring dialogs.
    for (const heading of document.querySelectorAll(
      '[class*="style__PrimaryText-sc-7fad38c5-4"]'
    )) {
      const panel = heading.closest('[role="dialog"]');
      const footer = panel?.querySelector('[class*="style__StyledFooter-sc-7fad38c5-3"]');

      if (!footer || footer.closest('[role="dialog"]') !== panel) continue;
      const buttons = [...footer.querySelectorAll('button')].filter(
        (button) => button.closest('[role="dialog"]') === panel
      );
      const accept = buttons.find((button) =>
        /^(?:accept|принять)$/i.test(button.textContent.trim())
      );
      const decline = buttons.find((button) =>
        /^(?:decline|отклонить)$/i.test(button.textContent.trim())
      );

      if (!accept || !decline) continue;
      setProfileBackgroundAttribute(accept, MATCHMAKING_INVITATION_ACTION_ATTRIBUTE, 'accept');
      setProfileBackgroundAttribute(decline, MATCHMAKING_INVITATION_ACTION_ATTRIBUTE, 'decline');
    }
    // Compact party invitations use a Rider rather than the modal dialog.
    const riderSelector = '[class*="Rider__Container-sc-d20451a9-1"]';

    for (const body of document.querySelectorAll(
      '[class*="styles__RiderContainer-sc-90fcad04-1"]'
    )) {
      const panel = body.closest(riderSelector);
      const actions = panel?.querySelector('[class*="Rider__ButtonHolder-sc-d20451a9-4"]');

      if (!actions || actions.closest(riderSelector) !== panel) continue;
      const accept = [...actions.children].find(
        (button) =>
          button.matches('button') &&
          /^(?:accept invitation|accept invite|принять приглашение)$/i.test(
            button.textContent.trim()
          )
      );

      if (accept) {
        setProfileBackgroundAttribute(accept, MATCHMAKING_INVITATION_ACTION_ATTRIBUTE, 'accept');
      }
    }
  }

  function isMatchmakingNativeOrangePaint(value) {
    const match = /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/.exec(value || '');

    if (!match) return false;
    const [red, green, blue] = match.slice(1, 4).map(Number);

    return (
      red === 255 &&
      green >= 75 &&
      green <= 100 &&
      blue <= 45 &&
      (match[4] === undefined || Number(match[4]) >= 0.5)
    );
  }

  // FACEIT's "Match found" modal is lazy-loaded with rotating class hashes and
  // has no stable component name. Identify it like auto-accept does (title plus
  // a lone Accept action) and record which elements render native orange, so
  // content.css can repaint exactly those with the outline accent. Paint marks
  // are only added: once repainted, the computed orange is gone by design.
  let matchmakingPaintChecked = new WeakMap();

  function markMatchmakingMatchFound() {
    const collectSpacedText = (node) => {
      if (!node) return '';
      if (node.nodeType === 3) return node.textContent || '';
      if (node.nodeType !== 1 || node.tagName === 'STYLE' || node.tagName === 'SCRIPT') return '';

      return Array.from(node.childNodes || [], collectSpacedText).join(' ');
    };

    for (const dialog of document.querySelectorAll(MATCHMAKING_DIALOG_SELECTOR)) {
      if (!dialog.hasAttribute(MATCHMAKING_MATCH_FOUND_ATTRIBUTE)) {
        const normalize = (value) =>
          String(value || '')
            .trim()
            .replace(/\s+/g, ' ')
            .toLowerCase();
        const text = normalize(collectSpacedText(dialog));

        // Same recognition as auto-accept, so both features agree on the modal.
        if (
          !/\bmatch found\b|матч найден|найден матч|матч готов/.test(text) ||
          ![...dialog.querySelectorAll('button, [role="button"]')].some((button) =>
            [button.textContent, button.getAttribute('aria-label')].some((label) =>
              /^(?:accept(?: match)?|принять(?: матч)?)$/.test(normalize(label))
            )
          )
        ) {
          continue;
        }
        setProfileBackgroundAttribute(dialog, MATCHMAKING_MATCH_FOUND_ATTRIBUTE);
      }
      const pendingPaintWrites = [];

      for (const element of [dialog, ...dialog.querySelectorAll('*')]) {
        if (element.hasAttribute(MATCHMAKING_MATCH_FOUND_PAINT_ATTRIBUTE)) continue;
        const signature = `${element.getAttribute?.('class') || ''}|${element.getAttribute?.('style') || ''}`;

        if (matchmakingPaintChecked.get(element) === signature) continue;
        const style = getComputedStyle(element);
        const paint = [];

        if (
          isMatchmakingNativeOrangePaint(style.backgroundColor) ||
          (style.backgroundImage || '').match(MATCHMAKING_NATIVE_ORANGE)
        ) {
          paint.push(element.closest('button, [role="button"]') ? 'action' : 'fill');
        }
        if (isMatchmakingNativeOrangePaint(style.color)) paint.push('text');
        if (
          ['Top', 'Right', 'Bottom', 'Left'].some(
            (side) =>
              parseFloat(style[`border${side}Width`]) > 0 &&
              isMatchmakingNativeOrangePaint(style[`border${side}Color`])
          )
        ) {
          paint.push('border');
        }
        if (isMatchmakingNativeOrangePaint(style.fill)) paint.push('svg-fill');
        if (isMatchmakingNativeOrangePaint(style.stroke)) paint.push('svg-stroke');
        for (const pseudo of ['before', 'after']) {
          const pseudoStyle = getComputedStyle(element, `::${pseudo}`);

          if (
            pseudoStyle.content !== 'none' &&
            (isMatchmakingNativeOrangePaint(pseudoStyle.backgroundColor) ||
              (pseudoStyle.backgroundImage || '').match(MATCHMAKING_NATIVE_ORANGE))
          ) {
            paint.push(pseudo);
          }
        }
        matchmakingPaintChecked.set(element, signature);
        if (paint.length) pendingPaintWrites.push({ element, value: paint.join(' ') });
      }
      for (const { element, value } of pendingPaintWrites) {
        setProfileBackgroundAttribute(element, MATCHMAKING_MATCH_FOUND_PAINT_ATTRIBUTE, value);
      }
    }
  }

  function applyMatchmakingBackground(image) {
    removeOwnProfileBackgroundUploadButton();
    const main = document.querySelector('main, [role="main"]');
    const layer =
      document.querySelector('[data-testid="canvas-holder"], [class*="CanvasHolder-sc-"]') || main;

    if (!image) {
      if (typeof resetMissingLayerRetry === 'function') resetMissingLayerRetry();
      if (
        typeof hasActiveProfileBackgroundDomState !== 'function' ||
        hasActiveProfileBackgroundDomState()
      ) {
        clearProfileBackgroundState();
      }

      return;
    }
    if (!layer) {
      if (typeof scheduleMissingLayerRetry === 'function' && missingLayerRetryCount < 3) {
        if (
          typeof hasActiveProfileBackgroundDomState !== 'function' ||
          hasActiveProfileBackgroundDomState()
        ) {
          clearProfileBackgroundState({ preserveMedia: true, keepLayerRetry: true });
        }
        scheduleMissingLayerRetry();

        return;
      }
      if (typeof resetMissingLayerRetry === 'function') resetMissingLayerRetry();
      if (
        typeof hasActiveProfileBackgroundDomState !== 'function' ||
        hasActiveProfileBackgroundDomState()
      ) {
        clearProfileBackgroundState();
      }

      return;
    }
    if (typeof resetMissingLayerRetry === 'function') resetMissingLayerRetry();
    if (!document.documentElement.classList.contains(MATCHMAKING_CLASS_NAME)) {
      clearProfileBackgroundState({ preserveMedia: true });
    }
    // Mark only the layout path to main, never the matchmaking cards inside it.
    clearMatchmakingBackground(true);
    for (let shell = main; shell && layer.contains(shell); shell = shell.parentElement) {
      if (shell === layer) break;
      setProfileBackgroundAttribute(shell, MATCHMAKING_SHELL_ATTRIBUTE);
    }
    setProfileBackgroundAttribute(layer, MATCHMAKING_LAYER_ATTRIBUTE);
    // Launch-required notices have no download link. Theme only AntiCheat panels.
    document
      .querySelectorAll(
        '[class*="Matchmaking__PlayBarContainer-sc-"] [class*="ErrorPanel__Container-sc-"]'
      )
      .forEach((panel) => {
        if (MATCHMAKING_ANTICHEAT_TEXT.test(panel.textContent || '')) {
          setProfileBackgroundAttribute(panel, MATCHMAKING_ANTICHEAT_ATTRIBUTE);
        }
      });
    markMatchmakingInvitationActions();
    document.documentElement.classList.add(MATCHMAKING_CLASS_NAME);
    markMatchmakingMatchFound();
    const onLobby = LOBBY_ROUTE_PATTERN.test(location.pathname);

    document.documentElement.classList.toggle(LOBBY_CLASS_NAME, onLobby);
    // Entry clears the previous route's material; restore the lobby's own palette.
    if (onLobby) applyProfileBackgroundVariables();
    syncMatchmakingNativeAccentRules(onLobby);
    // Вход на страницу сбрасывает состояние выше — возвращаем цвет текста фона.
    const source = resolveActiveProfileBackgroundSource();
    const activeSettings = getActiveProfileBackgroundSettings(source);

    applyProfileTextColor(activeSettings?.[TEXT_COLOR_STORAGE_KEY], source);
    applyProfileTextGlow(activeSettings, source);
    applyProfileFont(activeSettings?.[FONT_ASSET_STORAGE_KEY], source);
    document.documentElement.style.setProperty(
      '--fes-profile-background-image',
      `url("${image.replaceAll('"', '%22')}")`
    );
    const fullscreen = isProfileBackgroundFullscreenActive();

    setProfileBackgroundRootClass(FULLSCREEN_CLASS_NAME, fullscreen);
    if (fullscreen) {
      for (
        let shell = layer.parentElement;
        shell && shell !== document.body;
        shell = shell.parentElement
      ) {
        setProfileBackgroundAttribute(shell, MATCHMAKING_SHELL_ATTRIBUTE);
      }
      ensureFullscreenProfileBackgroundBackdrop();
    } else {
      removeFullscreenProfileBackgroundBackdrop();
    }
    ensureProfileBackgroundBackdrop(layer);
    queueProfileBackgroundPresentationApply();
    scheduleRemotePremiumTimers();
  }

  function clearProfileBackgroundShellState(options = {}) {
    cancelMatchLinkResultMarkPass();
    clearTimeout(passiveHistoryMarkerTimer);
    passiveHistoryMarkerTimer = null;
    clearTimeout(profileSurfaceRepairTimer);
    profileSurfaceRepairTimer = null;
    clearTimeout(passiveLayerRetryTimer);
    passiveLayerRetryTimer = null;
    passiveLayerRetryCount = 0;
    clearTimeout(fullscreenLayerRetryTimer);
    fullscreenLayerRetryTimer = null;
    fullscreenLayerRetryCount = 0;
    clearTimeout(fullscreenMarkerGapRetryTimer);
    fullscreenMarkerGapRetryTimer = null;
    fullscreenMarkerGapRetryCount = 0;
    if (!options.keepNoBackgroundRetry) {
      clearTimeout(noBackgroundShellRetryTimer);
      noBackgroundShellRetryTimer = null;
      noBackgroundShellRetryCount = 0;
    }
    if (!options.keepLayerRetry && typeof resetMissingLayerRetry === 'function') {
      resetMissingLayerRetry();
    }
    document.documentElement.classList.remove(CLASS_NAME);
    document.documentElement.classList.remove(IMAGE_CLASS_NAME);
    document.documentElement.classList.remove(FULLSCREEN_CLASS_NAME);
    document.documentElement.classList.remove(PASSIVE_SUBROUTE_CLASS_NAME);
    if (!options.preserveMedia) {
      document.documentElement.style.removeProperty('--fes-profile-background-image');
      clearTimeout(profileBackgroundPresentationTimer);
      profileBackgroundPresentationTimer = null;
      faceitAbsoluteNamespace.profileBackgroundEffects?.clear();
      removeProfileBackgroundBackdrop();
    }
    lastProfileLayer = null;
    lastProfileNickname = '';
  }

  function ensureOwnProfileBackgroundUploadButton(routeMode, nickname) {
    if (typeof URL === 'undefined') return;
    if (/** @type {any} */ (globalThis).FACEIT_ABSOLUTE_PRELOAD_CHECK) return;

    if (routeMode === 'non-player' || !nickname || !isOwnProfileNickname(nickname)) {
      removeOwnProfileBackgroundUploadButton();
      scheduleOwnProfileUploadButtonRetry(routeMode, nickname);

      return;
    }
    if (profileButtonsHidden) {
      resetOwnProfileUploadButtonRetry();
      removeOwnProfileBackgroundUploadButton();

      return;
    }
    const host = /** @type {HTMLElement | null} */ (
      findVisibleProfileContainer?.() ||
        document.querySelector('main') ||
        document.querySelector("[role='main']") ||
        document.querySelector(`[${LAYER_ATTRIBUTE}='true']`) ||
        document.body
    );

    if (!host) {
      scheduleOwnProfileUploadButtonRetry(routeMode, nickname);

      return;
    }
    const uploadHost = getOwnProfileUploadHost(host);

    if (!uploadHost) {
      removeOwnProfileBackgroundUploadButton();
      scheduleOwnProfileUploadButtonRetry(routeMode, nickname);

      return;
    }
    const hostRect = uploadHost.getBoundingClientRect();

    if (hostRect.width < 104 || hostRect.height < 28) {
      scheduleOwnProfileUploadButtonRetry(routeMode, nickname);

      return;
    }
    resetOwnProfileUploadButtonRetry();
    const button = getOrCreateOwnProfileBackgroundUploadButton();

    // 2026-09-10 (4-я итерация, по dump'у Администратора): кнопки — последние
    // дети хоста (проверено месяцами), а ряд-режим хоста включаем
    // АТРИБУТОМ в тот же момент: :has(> :nth-child(3)) на добавленном
    // ребёнке в его Chromium не пере-инвалидируется (host оставался column).
    // 2026-09-11: «Библиотека фонов» возвращена — обе кнопки в хост, каждая
    // своей строкой во всю ширину (width:100% у детей inline-режима).
    recordOwnProfileActionsHostDiagnostic();
    const libraryButton = document.querySelector(`[${OWN_LIBRARY_BUTTON_ATTRIBUTE}]`);
    const shareButton = document.querySelector(`[${OWN_SHARE_BUTTON_ATTRIBUTE}]`);
    const layer =
      document.querySelector(`[${LAYER_ATTRIBUTE}='true']`) ||
      uploadHost.closest(`[${LAYER_ATTRIBUTE}='true']`) ||
      null;

    // Actions/host may appear only after ownership is confirmed — finish sidebar marks now.
    // The history card is measured before the buttons go in: an insert restyles the page.
    if (layer instanceof HTMLElement) forceMarkGameHistorySurfaces(layer);
    if (button.parentElement !== uploadHost) uploadHost.append(button);
    if (libraryButton && libraryButton.parentElement !== uploadHost) {
      uploadHost.append(libraryButton);
    }
    if (shareButton && shareButton.parentElement !== uploadHost) {
      uploadHost.append(shareButton);
    }
    setProfileBackgroundAttribute(uploadHost, INLINE_ACTIONS_ATTRIBUTE);
    if (layer instanceof HTMLElement) forceMarkAvatarCardFromActions(layer);
  }

  let ownProfileUploadRetryTimer = null;
  let ownProfileUploadRetryCount = 0;

  function resetOwnProfileUploadButtonRetry() {
    clearTimeout(ownProfileUploadRetryTimer);
    ownProfileUploadRetryTimer = null;
    ownProfileUploadRetryCount = 0;
  }

  function scheduleOwnProfileUploadButtonRetry(routeMode, nickname) {
    if (ownProfileUploadRetryTimer) return;
    if (ownProfileUploadRetryCount >= 8) return;
    if (routeMode === 'non-player' || !nickname) return;
    const pathname = location.pathname;

    ownProfileUploadRetryCount += 1;
    ownProfileUploadRetryTimer = setTimeout(() => {
      ownProfileUploadRetryTimer = null;
      if (!profileBackgroundExtensionEnabled || location.pathname !== pathname) return;
      const activeRoute = getProfileBackgroundRouteMode(location.pathname);
      const activeNickname = getNicknameFromProfileUrl(location.pathname) || nickname;
      const layer =
        document.querySelector(`[${LAYER_ATTRIBUTE}='true']`) ||
        findProfileBackgroundLayer() ||
        null;

      ensureOwnProfileBackgroundUploadButton(activeRoute, activeNickname);
      if (layer instanceof HTMLElement) {
        forceMarkGameHistorySurfaces(layer);
        forceMarkAvatarCardFromActions(layer);
      }
    }, 700);
  }

  /** @returns {HTMLButtonElement} */
  function getOrCreateOwnProfileBackgroundUploadButton() {
    const existing = document.querySelector(`[${OWN_UPLOAD_BUTTON_ATTRIBUTE}]`);

    if (existing instanceof HTMLButtonElement) return existing;
    const button = document.createElement('button');

    button.type = 'button';
    button.className = 'fes-profile-background-upload-button';
    domUtils.replaceChildrenFromSafeHtml(
      button,
      `
      <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
        <path d="M12 16V4m0 0L8 8m4-4 4 4M5 14v5h14v-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
      </svg>
      <span>${globalThis.FACEIT_ABSOLUTE.i18n.literal('Кастомизация')}</span>
    `
    );
    button.setAttribute(OWN_UPLOAD_BUTTON_ATTRIBUTE, 'true');
    button.addEventListener('click', handleOwnProfileBackgroundAction);
    document.body.append(button);
    globalThis.FACEIT_ABSOLUTE.i18n.localizeOwned(button);

    // «Библиотека фонов» (Админ, 2026-09-05 fc07cb5; возвращена 2026-09-11
    // по прямому требованию «где кнопка библиотеки?»): создаётся рядом с
    // «Загрузить фон», а ensure ставит ОБЕ в хост — каждая своей строкой
    // во всю ширину (старый баг fc07cb5 — append в body без размещения —
    // закрыт общей постановкой ensure).
    const libraryButton = document.createElement('button');

    libraryButton.type = 'button';
    libraryButton.className = 'fes-profile-background-upload-button';
    domUtils.replaceChildrenFromSafeHtml(
      libraryButton,
      `
      <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
      </svg>
      <span>${globalThis.FACEIT_ABSOLUTE.i18n.literal('Библиотека фонов')}</span>
    `
    );
    libraryButton.setAttribute(OWN_LIBRARY_BUTTON_ATTRIBUTE, 'true');
    libraryButton.addEventListener('click', handleOwnProfileLibraryAction);
    document.body.append(libraryButton);
    globalThis.FACEIT_ABSOLUTE?.i18n?.localizeOwned?.(libraryButton);

    const shareButton = document.createElement('button');

    shareButton.type = 'button';
    shareButton.className = 'fes-profile-background-upload-button';
    domUtils.replaceChildrenFromSafeHtml(
      shareButton,
      `
      <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
        <circle cx="18" cy="5" r="3" fill="none" stroke="currentColor" stroke-width="2"></circle>
        <circle cx="6" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"></circle>
        <circle cx="18" cy="19" r="3" fill="none" stroke="currentColor" stroke-width="2"></circle>
        <path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path>
      </svg>
      <span>${globalThis.FACEIT_ABSOLUTE?.i18n?.literal?.('Поделиться стилем') || 'Поделиться стилем'}</span>
    `
    );
    shareButton.setAttribute(OWN_SHARE_BUTTON_ATTRIBUTE, 'true');
    shareButton.addEventListener('click', () => void handleOwnProfileShareAction(shareButton));
    document.body.append(shareButton);
    globalThis.FACEIT_ABSOLUTE?.i18n?.localizeOwned?.(shareButton);

    return button;
  }

  function flashOwnProfileActionLabel(button, text, durationMs = 2200) {
    const span = button?.querySelector?.('span');

    if (!span) return;
    const previous = button.dataset.fesOriginalLabel || span.textContent;

    button.dataset.fesOriginalLabel = previous;
    span.textContent = text;
    clearTimeout(Number(button.dataset.fesFlashTimer) || 0);
    button.dataset.fesFlashTimer = String(
      setTimeout(() => {
        if (span.isConnected && button.dataset.fesOriginalLabel) {
          span.textContent = button.dataset.fesOriginalLabel;
        }
      }, durationMs)
    );
  }

  async function handleOwnProfileShareAction(shareButton) {
    const literal = globalThis.FACEIT_ABSOLUTE?.i18n?.literal;
    const styleShare = globalThis.FES_STYLE_SHARE;
    const language = globalThis.FACEIT_ABSOLUTE?.i18n?.getCurrentLang?.() || 'ru';
    const libraryItemId =
      remoteProfileBackgroundDescriptor?.library_item_id ||
      remoteProfileCopySnapshot?.libraryItemId ||
      '';
    const settings = profileCustomizationPreviewSettings || remoteProfileBackgroundSettings;
    const shareUrl = styleShare?.buildShareUrl
      ? styleShare.buildShareUrl({ libraryItemId, settings, language })
      : 'https://faceit.eelworg.ru/profile-library/?ref=profile_share';
    const shareText = styleShare?.buildShareText
      ? styleShare.buildShareText({ shareUrl, translateLiteral: literal })
      : shareUrl;

    try {
      await navigator.clipboard.writeText(shareText);
      flashOwnProfileActionLabel(
        shareButton,
        literal?.('Ссылка скопирована') || 'Ссылка скопирована'
      );
    } catch {
      flashOwnProfileActionLabel(
        shareButton,
        literal?.('Не удалось скопировать') || 'Не удалось скопировать'
      );
    }
  }

  // The popup's PNG card is a screenshot of this tab (activeTab). Before it is
  // taken, our page buttons hide and the profile scrolls to the top; the reply
  // is the content area, so FACEIT's sidebar and the scrollbar stay outside.
  const PROFILE_CARD_CAPTURE_CLASS = 'fes-profile-card-capture';
  let restoreProfileCardCaptureState = null;

  function restoreProfileCardCapture() {
    const restore = restoreProfileCardCaptureState;

    restoreProfileCardCaptureState = null;
    restore?.();
  }

  // FACEIT paints skeleton bars and an avatar spinner until the profile data
  // arrive; images in view must have loaded too. Only what is shown counts,
  // and after 8 s the card takes the profile as it is: one click, one card.
  async function waitForProfileCardContentLoaded(content) {
    const root = content || document.body;
    const isShown = (element) => {
      if (element.checkVisibility && !element.checkVisibility({ visibilityProperty: true })) {
        return false;
      }
      const rect = element.getBoundingClientRect();

      return (
        rect.width > 0 &&
        rect.height > 0 &&
        rect.bottom > 0 &&
        rect.top < window.innerHeight &&
        rect.right > 0 &&
        rect.left < window.innerWidth
      );
    };
    const isLoading = () =>
      Array.from(root.querySelectorAll('[class*="skeleton" i], [class*="spinner" i]')).some(
        isShown
      ) || Array.from(root.querySelectorAll('img')).some((img) => !img.complete && isShown(img));
    const deadline = Date.now() + 8000;

    while (isLoading() && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    // Loaded cards fade in.
    await new Promise((resolve) => setTimeout(resolve, 300));
  }

  // The background worker hands back the screenshot; the page renders the card
  // (canvas needs a document) and returns it for the popup to download. When
  // the popup has closed, the background asks this fresh page to download it.
  const PROFILE_CARD_PNG_DATA_URL = /^data:image\/png;base64,/i;

  async function renderProfileCardCapture(message) {
    const styleShare = globalThis.FES_STYLE_SHARE;

    if (
      !styleShare?.generateProfileCardPngBlob ||
      !PROFILE_CARD_PNG_DATA_URL.test(String(message?.screenshotUrl || ''))
    ) {
      return { ok: false };
    }
    const blob = await styleShare.generateProfileCardPngBlob({
      screenshotUrl: message.screenshotUrl,
      rect: message.rect,
      viewportWidth: message.viewportWidth,
      iconUrl: chrome.runtime.getURL('icons/icon128.png'),
    });
    const pngDataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });

    return { ok: true, pngDataUrl };
  }

  async function downloadProfileCardPng(message) {
    const styleShare = globalThis.FES_STYLE_SHARE;
    const pngDataUrl = String(message?.pngDataUrl || '');

    const blob = PROFILE_CARD_PNG_DATA_URL.test(pngDataUrl)
      ? styleShare?.dataImageUrlToBlob?.(pngDataUrl)
      : null;

    if (!blob || !styleShare?.deliverCardPngBlob) return { ok: false };

    // No clipboard here: without a click on the page Chrome would ask for it.
    await styleShare.deliverCardPngBlob(blob, message.nickname, { copy: false });

    return { ok: true };
  }

  async function prepareProfileCardCapture() {
    restoreProfileCardCapture();
    const nickname = getNicknameFromProfileUrl(location.pathname) || '';

    if (!nickname) return { ok: false, reason: 'not-profile' };
    const content = document.getElementById('canvas-body');
    const scroller =
      content instanceof HTMLElement && content.scrollHeight > content.clientHeight
        ? content
        : document.scrollingElement;
    const previousScrollTop = scroller ? scroller.scrollTop : 0;
    // A popup closed mid-capture never sends restore.
    const restoreTimer = setTimeout(restoreProfileCardCapture, 15000);

    restoreProfileCardCaptureState = () => {
      clearTimeout(restoreTimer);
      document.documentElement.classList.remove(PROFILE_CARD_CAPTURE_CLASS);
      if (scroller) scroller.scrollTop = previousScrollTop;
    };
    document.documentElement.classList.add(PROFILE_CARD_CAPTURE_CLASS);
    if (scroller) scroller.scrollTop = 0;
    // A hidden tab runs no animation frames; the timer keeps prepare from stalling.
    await new Promise((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(resolve));
      setTimeout(resolve, 250);
    });
    await new Promise((resolve) => setTimeout(resolve, 200));
    await waitForProfileCardContentLoaded(content instanceof HTMLElement ? content : null);

    const contentArea = (
      content instanceof HTMLElement
        ? content
        : getCurrentProfileBackgroundLayer() || document.documentElement
    ).getBoundingClientRect();
    const contentWidth = content instanceof HTMLElement ? content.clientWidth : contentArea.width;
    const left = Math.max(0, contentArea.left);
    const top = Math.max(0, contentArea.top);
    const right = Math.min(window.innerWidth, contentArea.left + contentWidth);
    const bottom = Math.min(window.innerHeight, contentArea.bottom);

    if (right - left < 200 || bottom - top < 150) {
      restoreProfileCardCapture();

      return { ok: false, reason: 'no-contentArea' };
    }

    return {
      ok: true,
      nickname,
      viewportWidth: window.innerWidth,
      rect: { x: left, y: top, width: right - left, height: bottom - top },
    };
  }

  function handleOwnProfileLibraryAction() {
    // The library page opens in the extension's language.
    const url = new URL('https://faceit.eelworg.ru/profile-library/');

    url.searchParams.set('lang', globalThis.FACEIT_ABSOLUTE.i18n.getCurrentLang());
    window.open(url.href, '_blank', 'noopener');
  }

  function handleOwnProfileBackgroundAction() {
    // Кнопка всегда ведёт в поп-ап (вкладка «Фон») — и для авторизации,
    // и для дальнейших действий; прямой запуск кроп-модалки остаётся
    // у сообщения 'fesProfileBackgroundCropOpen' из поп-апа.
    const showError = (error) => {
      const invalidated =
        !chrome.runtime?.id ||
        /extension context invalidated/i.test(String(error?.message || error));

      window.alert(
        invalidated
          ? globalThis.FACEIT_ABSOLUTE.i18n.literal(
              'FACEIT Absolute обновлено. Обновите вкладку FACEIT и нажмите «Кастомизация» снова.'
            )
          : globalThis.FACEIT_ABSOLUTE.i18n.literal(
              'Не удалось открыть настройки фона. Откройте FACEIT Absolute через значок расширения.'
            )
      );
    };

    try {
      if (!chrome.runtime?.id) {
        showError();

        return;
      }
      chrome.runtime.sendMessage({ type: 'fesProfileCustomizationOpen' }, (response) => {
        // Read lastError in the callback so failed messaging is handled by this UI.
        const error = chrome.runtime.lastError;

        if (error || response?.ok === false) showError(error || response.error);
      });
    } catch (error) {
      // Reload can invalidate the context after the id check, before sendMessage.
      showError(error);
    }
  }

  /** @returns {HTMLInputElement} */
  function getOrCreateOwnProfileBackgroundUploadInput() {
    const existing = ownProfileCropModal.querySelector(`[${OWN_UPLOAD_INPUT_ATTRIBUTE}]`);

    if (existing instanceof HTMLInputElement) return existing;
    const input = document.createElement('input');

    input.type = 'file';
    input.hidden = true;
    input.accept =
      '.jpg,.jpeg,.png,.webp,.gif,.mp4,image/jpeg,image/png,image/webp,image/gif,video/mp4';
    input.setAttribute(OWN_UPLOAD_INPUT_ATTRIBUTE, 'true');
    input.addEventListener('change', handleOwnProfileBackgroundUpload);
    ownProfileCropModal.append(input);

    return input;
  }

  async function handleOwnProfileBackgroundUpload(event) {
    const input = event.currentTarget;
    const file = input?.files?.[0];

    if (!file) return;
    try {
      await prepareOwnProfileBackgroundCrop(file);
    } catch (error) {
      if (error?.name === 'AbortError' || ownProfileMediaPreparationFile !== file) return;
      showOwnProfileBackgroundCropError(
        error.message || globalThis.FACEIT_ABSOLUTE.i18n.literal('Ошибка')
      );
    } finally {
      input.value = '';
    }
  }

  let ownProfileActionsHostDiagnosticPath = '';

  function recordOwnProfileActionsHostDiagnostic() {
    const path = location.pathname;

    if (path === ownProfileActionsHostDiagnosticPath) return;
    ownProfileActionsHostDiagnosticPath = path;
    try {
      chrome.runtime.sendMessage({
        type: 'fesExtensionDiagnosticRecord',
        payload: {
          category: 'own_actions_host',
          status: 'ok',
        },
      });
    } catch {
      // Diagnostics must never block button placement after an extension reload.
    }
  }

  function removeOwnProfileBackgroundUploadButton() {
    document.querySelector(`[${OWN_UPLOAD_BUTTON_ATTRIBUTE}]`)?.remove();
    document.querySelector(`[${OWN_LIBRARY_BUTTON_ATTRIBUTE}]`)?.remove();
    document.querySelector(`[${OWN_SHARE_BUTTON_ATTRIBUTE}]`)?.remove();
    document.querySelector(`[${OWN_CARD_BUTTON_ATTRIBUTE}]`)?.remove();
    for (const host of document.querySelectorAll(`[${INLINE_ACTIONS_ATTRIBUTE}]`)) {
      removeProfileBackgroundAttribute(host, INLINE_ACTIONS_ATTRIBUTE);
    }
  }

  function isSupportedOwnProfileBackgroundFile(file) {
    if (SUPPORTED_PROFILE_BACKGROUND_TYPES.has(file.type)) return true;
    const extension = String(file.name || '')
      .toLowerCase()
      .match(/\.([^.]+)$/)?.[1];

    return ['jpg', 'jpeg', 'png', 'webp', 'gif', 'mp4'].includes(extension);
  }

  // GIF всегда анимирован для наших целей; WebP проверяем на чанки
  // ANIM/ANMF (те же маркеры, что на сервере).
  async function isAnimatedOwnProfileBackgroundFile(file) {
    if (file.type === 'video/mp4' || /\.mp4$/i.test(String(file.name || ''))) return true;
    if (file.type === 'image/gif') return true;
    if (file.type !== 'image/webp' && !/\.webp$/i.test(String(file.name || ''))) return false;
    const head = new Uint8Array(await file.slice(0, 128).arrayBuffer());
    const ascii = String.fromCharCode(...head);
    const riff = head.length >= 12 && ascii.startsWith('RIFF') && ascii.slice(8, 12) === 'WEBP';

    if (!riff) return false;
    if (ascii.includes('ANIM')) return true;

    try {
      const full = new Uint8Array(await file.arrayBuffer());
      const tail = String.fromCharCode(...full.subarray(0, Math.min(full.length, 512 * 1024)));

      return tail.includes('ANMF');
    } catch {
      return false;
    }
  }

  function openOwnProfileBackgroundCropModal() {
    if (!profileCustomizationViewerSettingsReady && !ownProfileUnconfirmedUploadPlayerId)
      refreshProfileCustomizationViewerSettings();
    const modal = getOrCreateOwnProfileBackgroundCropModal();

    if (modal.matches(':modal')) return;
    if (modal.open) modal.close();

    ownProfileCropPreviousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    let target = ownProfileMediaPreparationFile ? 'replace' : 'pick';

    if (ownProfileUnconfirmedUploadPlayerId) target = 'close';
    const control = modal.querySelector(`[data-fes-profile-background-crop-${target}]`);

    control.setAttribute('autofocus', '');
    modal.hidden = false;
    modal.showModal();
    control.removeAttribute('autofocus');
  }

  function getOrCreateOwnProfileBackgroundCropModal() {
    if (ownProfileCropModal) {
      if (!ownProfileCropModal.isConnected) {
        document.body.append(ownProfileCropModal);
        globalThis.FACEIT_ABSOLUTE.i18n.localizeOwned(ownProfileCropModal);
      }

      return ownProfileCropModal;
    }
    const modal = document.createElement('dialog');
    const t = globalThis.FACEIT_ABSOLUTE.i18n.literal;

    modal.className = 'fes-profile-background-crop-modal';
    modal.setAttribute('aria-labelledby', 'fes-profile-background-crop-title');
    modal.hidden = true;
    modal.dataset.fesCropPhase = 'idle';
    domUtils.replaceChildrenFromSafeHtml(
      modal,
      `
      <div class="fes-profile-background-crop-panel" tabindex="-1">
        <header class="fes-profile-background-crop-header">
          <div class="fes-profile-background-crop-heading">
            <h2 id="fes-profile-background-crop-title">${t('Загрузка фона')}</h2>
          </div>
          <button type="button" data-fes-profile-background-crop-close aria-label="${t('Закрыть')}">×</button>
        </header>
        <div class="fes-profile-background-crop-drop" data-fes-profile-background-crop-drop>
          <span>${t('Перетащите изображение или видео сюда, либо выберите файл')}</span>
          <button type="button" data-fes-profile-background-crop-pick>${t('Выбрать файл')}</button>
          <small data-fes-profile-background-crop-formats>${t('JPG, PNG, GIF, WebP · MP4 до 50 МиБ')}</small>
        </div>
        <div class="fes-profile-background-crop-file" hidden>
          <span class="fes-profile-background-crop-file-icon" aria-hidden="true">▤</span>
          <div class="fes-profile-background-crop-file-info">
            <strong data-fes-profile-background-crop-filename data-fes-user-content></strong>
            <small data-fes-profile-background-crop-filemeta></small>
          </div>
          <button type="button" data-fes-profile-background-crop-replace>${t('Заменить')}</button>
        </div>
        <div class="fes-profile-background-crop-preview" hidden>
          <div class="fes-profile-background-crop-stage">
            <canvas width="640" height="360" data-fes-profile-background-crop-preview role="application" aria-label="${t('Рамка кадра 16:9')}" aria-describedby="fes-profile-background-crop-frame-hint" inert></canvas>
            <video muted playsinline preload="auto" data-fes-profile-background-media-preview></video>
            <img alt="" data-fes-profile-background-media-image />
            <span class="fes-profile-background-crop-ratio" aria-hidden="true">16:9</span>
            <button type="button" data-fes-profile-background-crop-play aria-label="${t('Воспроизвести отрезок')}" aria-pressed="false" hidden></button>
            <button type="button" data-fes-profile-background-crop-sound aria-label="${t('Оставить звук')}" aria-pressed="true" hidden></button>
            <span class="fes-profile-background-crop-busy-overlay" aria-hidden="true" hidden></span>
          </div>
          <small id="fes-profile-background-crop-frame-hint" data-fes-profile-background-crop-frame-hint>${t('Перетащите рамку 16:9, тяните край или угол для размера')}<br />${t('Стрелки двигают рамку. Shift + ↑ увеличивает, Shift + ↓ уменьшает.')}</small>
          <div class="fes-profile-background-media-trim" hidden>
            <div class="fes-profile-background-media-trim-heading">
              <strong>${t('Отрезок')}</strong>
              <span data-fes-profile-background-media-value></span>
            </div>
            <div class="fes-profile-background-media-timeline">
              <canvas width="480" height="54" class="fes-profile-background-media-thumbnails" aria-hidden="true"></canvas>
              <span class="fes-profile-background-media-selection" aria-hidden="true"></span>
              <input type="range" min="0" step="1" data-fes-profile-background-media-start aria-label="${t('Начало отрезка')}" />
              <input type="range" min="0" step="1" data-fes-profile-background-media-end aria-label="${t('Конец отрезка')}" />
            </div>
            <div class="fes-profile-background-media-ticks" aria-hidden="true"></div>
            <div class="fes-profile-background-media-time-fields">
              <label><span>${t('Начало')}</span><input type="text" data-fes-profile-background-media-start-time /></label>
              <label><span>${t('Конец')}</span><input type="text" data-fes-profile-background-media-end-time /></label>
            </div>
            <small>${t('Потяните границы или укажите время вручную')} · <span data-fes-profile-background-media-limit></span></small>
          </div>
        </div>
        <div class="fes-profile-background-crop-progress" hidden>
          <div class="fes-profile-background-crop-progress-header">
            <strong role="status" data-fes-profile-background-crop-progress-status></strong>
            <span data-fes-profile-background-crop-percent aria-hidden="true"></span>
          </div>
          <progress max="100" aria-label="${t('Ход публикации')}"></progress>
          <small class="fes-profile-background-crop-progress-detail"></small>
          <ol class="fes-profile-background-crop-progress-steps">
            <li data-fes-upload-step="uploading">${t('Загрузка')}</li>
            <li data-fes-upload-step="processing">${t('Обработка')}</li>
            <li data-fes-upload-step="success">${t('Готово')}</li>
          </ol>
          <small class="fes-profile-background-crop-progress-notice">${t('Кнопки временно недоступны. Дождитесь завершения обработки.')}</small>
        </div>
        <div class="fes-profile-background-crop-feedback" role="status" data-fes-profile-background-crop-status hidden></div>
        <button type="button" data-fes-profile-background-crop-error-ack hidden>${t('Понятно')}</button>
        <button type="button" data-fes-profile-background-crop-check-status hidden>${t('Проверить статус')}</button>
        <div class="fes-profile-background-crop-actions">
          <button type="button" data-fes-profile-background-crop-save disabled>${t('Опубликовать')}</button>
          <button type="button" data-fes-profile-background-crop-cancel>${t('Отмена')}</button>
        </div>
      </div>
    `
    );
    const pickFile = () => {
      if (canSelectOwnProfileBackgroundFile()) getOrCreateOwnProfileBackgroundUploadInput().click();
    };

    modal
      .querySelectorAll(
        '[data-fes-profile-background-crop-pick], [data-fes-profile-background-crop-replace]'
      )
      .forEach((button) => button.addEventListener('click', pickFile));
    modal
      .querySelector('[data-fes-profile-background-crop-error-ack]')
      ?.addEventListener('click', acknowledgeOwnProfileBackgroundCropError);
    modal
      .querySelector('[data-fes-profile-background-crop-check-status]')
      ?.addEventListener('click', reconcileOwnProfileBackgroundUpload);
    modal
      .querySelector('[data-fes-profile-background-crop-drop]')
      ?.addEventListener('click', (event) => {
        if (!(event.target instanceof Element && event.target.closest('button'))) {
          pickFile();
        }
      });
    modal
      .querySelector('[data-fes-profile-background-crop-save]')
      ?.addEventListener('click', saveOwnProfileBackgroundCrop);
    modal
      .querySelectorAll(
        '[data-fes-profile-background-crop-cancel], [data-fes-profile-background-crop-close]'
      )
      .forEach((button) =>
        button.addEventListener('click', () => closeOwnProfileBackgroundCropModal())
      );
    modal.addEventListener('click', (event) => {
      if (event.target === modal) closeOwnProfileBackgroundCropModal();
    });
    modal.addEventListener('cancel', (event) => {
      event.preventDefault();
      closeOwnProfileBackgroundCropModal();
    });
    modal.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeOwnProfileBackgroundCropModal();
      }
      if (event.key !== 'Tab') return;
      const controls = /** @type {HTMLElement[]} */ (
        Array.from(
          modal.querySelectorAll(
            'button:not(:disabled), input:not(:disabled), canvas[tabindex="0"]'
          )
        )
      ).filter((control) => !control.closest('[hidden]'));
      const first = controls[0];
      const last = controls.at(-1);
      const focused = document.activeElement;

      if (
        !first ||
        !controls.some((control) => control === focused) ||
        (event.shiftKey ? focused === first : focused === last)
      ) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
    });
    modal.addEventListener('dragover', handleOwnProfileBackgroundCropDrag);
    modal.addEventListener('dragleave', handleOwnProfileBackgroundCropDrag);
    modal.addEventListener('drop', handleOwnProfileBackgroundCropDrop);
    const canvas = modal.querySelector('[data-fes-profile-background-crop-preview]');

    canvas.addEventListener('keydown', adjustOwnProfileBackgroundCropWithKeyboard);
    canvas.addEventListener('pointerdown', startOwnProfileBackgroundCropDrag);
    canvas.addEventListener('pointermove', dragOwnProfileBackgroundCrop);
    canvas.addEventListener('pointerup', stopOwnProfileBackgroundCropDrag);
    canvas.addEventListener('pointercancel', stopOwnProfileBackgroundCropDrag);
    for (const edge of ['start', 'end']) {
      modal
        .querySelector(`[data-fes-profile-background-media-${edge}]`)
        ?.addEventListener('input', (event) => {
          if (event.currentTarget instanceof HTMLInputElement)
            updateOwnProfileVideoTrim(edge, event.currentTarget.valueAsNumber);
        });
      const field = /** @type {HTMLInputElement} */ (
        modal.querySelector(`[data-fes-profile-background-media-${edge}-time]`)
      );
      const commit = () => updateOwnProfileVideoTrim(edge, parseOwnProfileMediaTime(field.value));

      field.addEventListener('change', commit);
      field.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        commit();
      });
    }
    const video = modal.querySelector('[data-fes-profile-background-media-preview]');

    video.addEventListener('timeupdate', loopOwnProfileVideoSegment);
    video.addEventListener('ended', loopOwnProfileVideoSegment);
    const playButton = modal.querySelector('[data-fes-profile-background-crop-play]');

    renderOwnProfilePreviewPlayButton(playButton, false);
    playButton?.addEventListener('click', toggleOwnProfileVideoPreview);
    modal
      .querySelector('[data-fes-profile-background-crop-sound]')
      ?.addEventListener('click', toggleOwnProfileVideoKeepAudio);
    document.body.append(modal);
    globalThis.FACEIT_ABSOLUTE.i18n.localizeOwned(modal);
    ownProfileCropModal = modal;

    return modal;
  }

  function handleOwnProfileBackgroundCropDrag(event) {
    event.preventDefault();
    if (!canSelectOwnProfileBackgroundFile()) return;
    ownProfileCropModal?.classList.toggle('is-dragging', event.type === 'dragover');
  }

  async function handleOwnProfileBackgroundCropDrop(event) {
    event.preventDefault();
    ownProfileCropModal?.classList.remove('is-dragging');
    if (!canSelectOwnProfileBackgroundFile()) return;
    const file = event.dataTransfer?.files?.[0];

    if (!file) return;
    try {
      await prepareOwnProfileBackgroundCrop(file);
    } catch (error) {
      if (error?.name === 'AbortError' || ownProfileMediaPreparationFile !== file) return;
      showOwnProfileBackgroundCropError(
        error.message || globalThis.FACEIT_ABSOLUTE.i18n.literal('Ошибка')
      );
    }
  }

  async function prepareOwnProfileBackgroundCrop(file, presetSettings = null) {
    if (!canSelectOwnProfileBackgroundFile()) return;
    openOwnProfileBackgroundCropModal();
    clearOwnProfileBackgroundCropError();
    ownProfileCropModal?.classList.remove('has-image');
    ownProfileCropImage?.close?.();
    ownProfileCropImage = null;
    ownProfileCrop = null;
    ownProfileUploadBlob = null;
    ownProfilePresetSettings = null;
    releaseOwnProfileMediaPreview();
    clearOwnProfileAnimatedPreview();
    const preparationGeneration = ownProfileAnimatedGeneration;

    ownProfileMediaPreparationFile = file;
    setOwnProfileCropFile(file);
    setOwnProfileCropPhase('preparing');
    ownProfileMediaStartMs = 0;
    ownProfileMediaDurationMs = PROFILE_BACKGROUND_MAX_DURATION_MS;
    ownProfileCropModal?.classList.remove(
      'has-video',
      'has-animated-image',
      'has-animated-decoder'
    );
    if (!isSupportedOwnProfileBackgroundFile(file)) {
      throw new Error(
        globalThis.FACEIT_ABSOLUTE.i18n.literal('Поддерживаются только JPG, PNG, WebP, GIF и MP4')
      );
    }
    // Анимированный файл (grill-me 2026-09-07): без canvas — исходные байты
    // уходят на сервер (там транскод в WebP и проверка премиума).
    const animated = await isAnimatedOwnProfileBackgroundFile(file);

    assertOwnProfileMediaPreparationCurrent(preparationGeneration);
    if (animated) {
      if (file.size > PROFILE_BACKGROUND_ANIMATED_MAX_BYTES)
        throw new Error(
          globalThis.FACEIT_ABSOLUTE.i18n.literal('Анимация должна быть не больше 100 МБ')
        );
      ownProfileUploadBlob = file;
      if (file.type === 'video/mp4' || /\.mp4$/i.test(String(file.name || ''))) {
        if (file.size > PROFILE_BACKGROUND_VIDEO_MAX_BYTES) {
          throw new Error(
            globalThis.FACEIT_ABSOLUTE.i18n.literal('Видео должно быть не больше 50 МиБ')
          );
        }
        const video = ownProfileCropModal?.querySelector(
          '[data-fes-profile-background-media-preview]'
        );

        if (!(video instanceof HTMLVideoElement))
          throw new Error(globalThis.FACEIT_ABSOLUTE.i18n.literal('Видео-превью недоступно'));
        ownProfileMediaObjectUrl = URL.createObjectURL(file);
        try {
          video.src = ownProfileMediaObjectUrl;
          video.muted = true;
          video.defaultMuted = true;
          video.playsInline = true;
          const metadata = await waitForOwnProfileVideoMetadata(video);

          assertOwnProfileMediaPreparationCurrent(preparationGeneration);

          if (!isAcceptedOwnProfileBackgroundSize(metadata.videoWidth, metadata.videoHeight)) {
            throw new Error(
              globalThis.FACEIT_ABSOLUTE.i18n.literal(
                'В видео должен помещаться кадр 16:9 шириной от 720 px'
              )
            );
          }
          if (
            metadata.videoWidth * metadata.videoHeight > PROFILE_BACKGROUND_VIDEO_MAX_PIXELS ||
            Math.max(metadata.videoWidth, metadata.videoHeight) > 3840
          ) {
            throw new Error(
              globalThis.FACEIT_ABSOLUTE.i18n.literal(
                'Видео должно быть не больше 3840 × 2160 px или вертикального эквивалента'
              )
            );
          }
          if (metadata.duration * 1000 > PROFILE_BACKGROUND_MAX_SOURCE_DURATION_MS) {
            throw new Error(
              globalThis.FACEIT_ABSOLUTE.i18n.literal('Видео должно быть не длиннее 10 минут')
            );
          }

          const videoMaxDurationMs = await readOwnProfileVideoMaxDurationMs();

          assertOwnProfileMediaPreparationCurrent(preparationGeneration);
          ownProfileVideoPreviewAudio =
            videoMaxDurationMs === PROFILE_BACKGROUND_PRIVILEGED_VIDEO_MAX_DURATION_MS;
          const hasAudio =
            ownProfileVideoPreviewAudio && (await readOwnProfileVideoHasAudioTrack(file));

          assertOwnProfileMediaPreparationCurrent(preparationGeneration);
          ownProfileVideoHasAudio = hasAudio;
          ownProfileVideoKeepAudio = true;
          configureOwnProfileVideoTrim(metadata.duration, videoMaxDurationMs);
          renderOwnProfileVideoSoundButton();
          ownProfileCrop = { x: 0, y: 0, width: metadata.videoWidth, height: metadata.videoHeight };
          ownProfileCropModal?.classList.add('has-image', 'has-video');
          setOwnProfileCropFile(file, 'Видео', formatOwnProfileMediaTime(ownProfileMediaTotalMs()));
          setOwnProfileCropPhase('ready');
          void renderOwnProfileVideoThumbnails(ownProfileMediaObjectUrl, metadata.duration);

          return;
        } catch (error) {
          if (preparationGeneration === ownProfileAnimatedGeneration) {
            video.pause();
            video.removeAttribute('src');
            video.load();
            revokeOwnProfileMediaObjectUrl();
          }
          throw error;
        }
      }
      const animatedImage = ownProfileCropModal?.querySelector(
        '[data-fes-profile-background-media-image]'
      );

      if (animatedImage instanceof HTMLImageElement) {
        ownProfileMediaObjectUrl = URL.createObjectURL(file);
      }
      try {
        const decoded = await prepareOwnProfileAnimatedPreview(file, preparationGeneration);

        assertOwnProfileMediaPreparationCurrent(preparationGeneration);

        configureOwnProfileVideoTrim(decoded.durationMs / 1000);
        ownProfileCropModal.querySelector('.fes-profile-background-media-ticks').hidden =
          !decoded.sourceDurationKnown;
        if (!isAcceptedOwnProfileBackgroundSize(decoded.width, decoded.height)) {
          throw new Error(
            globalThis.FACEIT_ABSOLUTE.i18n.literal(
              'В анимации должен помещаться кадр 16:9 шириной от 720 px'
            )
          );
        }
        ownProfileCrop = {
          x: 0,
          y: 0,
          width: decoded.width,
          height: decoded.height,
        };
        ownProfileCropModal?.classList.add(
          'has-image',
          decoded.exact ? 'has-animated-decoder' : 'has-animated-image'
        );
        setOwnProfileCropFile(
          file,
          'Анимация',
          decoded.sourceDurationKnown ? formatOwnProfileMediaTime(ownProfileMediaTotalMs()) : ''
        );
        setOwnProfileCropPhase('ready');
        syncOwnProfilePreviewMotion();
        let previewStatus = globalThis.FACEIT_ABSOLUTE.i18n.literal(
          'Анимация: выбранный отрезок, кадр по центру 16:9'
        );

        if (!decoded.exact) {
          previewStatus = decoded.sourceDurationKnown
            ? globalThis.FACEIT_ABSOLUTE.i18n.literal(
                'Точное превью отрезка недоступно; сервер применит выбранные границы'
              )
            : globalThis.FACEIT_ABSOLUTE.i18n.literal(
                'Точное превью и длительность недоступны; начало и длину проверит сервер'
              );
        }
        setOwnProfileCropStatus(previewStatus);

        return;
      } catch (error) {
        if (preparationGeneration === ownProfileAnimatedGeneration) {
          revokeOwnProfileMediaObjectUrl();
        }
        throw error;
      }
    }
    if (file.size > PROFILE_BACKGROUND_MAX_BYTES)
      throw new Error(globalThis.FACEIT_ABSOLUTE.i18n.literal('Файл должен быть не больше 100 МБ'));
    const image = await decodeOwnProfileBackgroundImage(file);

    if (preparationGeneration !== ownProfileAnimatedGeneration) {
      image.close?.();
      assertOwnProfileMediaPreparationCurrent(preparationGeneration);
    }
    const { width, height } = image;

    if (!isAcceptedOwnProfileBackgroundSize(width, height)) {
      image.close?.();
      const band = Math.round(getOwnProfileBackgroundCropBandWidth(width, height));

      showOwnProfileBackgroundCropError(
        `Изображение ${width}×${height} отклонено. В картинке должен помещаться кадр 16:9 шириной от 720 px — сейчас только ${band} px. Вертикальные и квадратные картинки подходят: из них берётся полоса, и её можно двигать.`
      );

      return;
    }
    if (width * height > PROFILE_BACKGROUND_MAX_PIXELS) {
      image.close?.();
      throw new Error(
        globalThis.FACEIT_ABSOLUTE.i18n.literal('Изображение должно быть не больше 40 мегапикселей')
      );
    }
    ownProfileCropImage = image;
    ownProfilePresetSettings = presetSettings;
    ownProfileCrop = getCenteredOwnProfileBackgroundCrop(
      ownProfileCropImage.width,
      ownProfileCropImage.height
    );
    renderOwnProfileBackgroundCropPreview();
    ownProfileCropModal?.classList.add('has-image');
    setOwnProfileCropFile(file, 'Изображение', `${width} × ${height}`);
    setOwnProfileCropPhase('ready');
  }

  function waitForOwnProfileVideoMetadata(video, signal = AbortSignal.timeout(15_000)) {
    return new Promise((resolve, reject) => {
      const cleanup = () => {
        video.removeEventListener('loadedmetadata', done);
        video.removeEventListener('error', fail);
        video.removeEventListener('abort', fail);
        signal.removeEventListener('abort', fail);
      };
      const done = () => {
        cleanup();
        if (
          !Number.isFinite(video.duration) ||
          video.duration <= 0 ||
          !video.videoWidth ||
          !video.videoHeight
        ) {
          reject(new Error(globalThis.FACEIT_ABSOLUTE.i18n.literal('Не удалось прочитать MP4')));

          return;
        }
        resolve(video);
      };
      const fail = () => {
        cleanup();
        reject(new Error(globalThis.FACEIT_ABSOLUTE.i18n.literal('Не удалось прочитать MP4')));
      };

      signal.throwIfAborted();
      video.addEventListener('loadedmetadata', done, { once: true });
      video.addEventListener('error', fail, { once: true });
      video.addEventListener('abort', fail, { once: true });
      signal.addEventListener('abort', fail, { once: true });
      video.load();
    });
  }

  async function prepareOwnProfileAnimatedPreview(file, generation) {
    if (typeof globalThis.ImageDecoder !== 'function') {
      const image = await decodeOwnProfileBackgroundImage(file);

      if (generation !== ownProfileAnimatedGeneration) {
        image.close?.();
        assertOwnProfileMediaPreparationCurrent(generation);
      }
      const result = {
        exact: false,
        durationMs: PROFILE_BACKGROUND_MAX_SOURCE_DURATION_MS,
        sourceDurationKnown: false,
        width: image.width,
        height: image.height,
      };

      image.close?.();

      return result;
    }
    const data = await file.arrayBuffer();

    assertOwnProfileMediaPreparationCurrent(generation);
    const decoder = new globalThis.ImageDecoder({
      data,
      type: getOwnProfileBackgroundBlobMimeType(file),
    });

    ownProfileAnimatedDecoder = decoder;

    try {
      await decoder.tracks.ready;
      assertOwnProfileMediaPreparationCurrent(generation);
      const frameCount = Number(decoder.tracks.selectedTrack?.frameCount || 0);

      if (!Number.isSafeInteger(frameCount) || frameCount < 1 || frameCount > 480) {
        throw new Error(
          globalThis.FACEIT_ABSOLUTE.i18n.literal('Анимация должна содержать от 1 до 480 кадров')
        );
      }
      const timeline = [];
      let durationMs = 0;
      let width = 0;
      let height = 0;

      for (let frameIndex = 0; frameIndex < frameCount; frameIndex += 1) {
        assertOwnProfileMediaPreparationCurrent(generation);
        const result = await decoder.decode({ frameIndex, completeFramesOnly: true });

        if (generation !== ownProfileAnimatedGeneration) {
          result.image.close();
          assertOwnProfileMediaPreparationCurrent(generation);
        }
        const frameDurationMs = Math.max(10, Number(result.image.duration || 0) / 1000);

        width ||= Number(result.image.displayWidth || result.image.codedWidth || 0);
        height ||= Number(result.image.displayHeight || result.image.codedHeight || 0);
        if (frameIndex === 0) {
          if (!isAcceptedOwnProfileBackgroundSize(width, height)) {
            result.image.close();
            throw new Error(
              globalThis.FACEIT_ABSOLUTE.i18n.literal(
                'В анимации должен помещаться кадр 16:9 шириной от 720 px'
              )
            );
          }
          if (width * height > PROFILE_BACKGROUND_MAX_PIXELS) {
            result.image.close();
            throw new Error(
              globalThis.FACEIT_ABSOLUTE.i18n.literal(
                'Анимация должна быть не больше 40 мегапикселей в кадре'
              )
            );
          }
        }
        timeline.push({ frameIndex, startMs: durationMs, durationMs: frameDurationMs });
        durationMs += frameDurationMs;
        result.image.close();
        if (durationMs > PROFILE_BACKGROUND_MAX_SOURCE_DURATION_MS) {
          throw new Error(
            globalThis.FACEIT_ABSOLUTE.i18n.literal('Анимация должна быть не длиннее 10 минут')
          );
        }
      }
      assertOwnProfileMediaPreparationCurrent(generation);
      ownProfileAnimatedTimeline = timeline;

      return {
        exact: true,
        durationMs: Math.round(durationMs),
        sourceDurationKnown: true,
        width,
        height,
      };
    } catch (error) {
      decoder.close();
      if (ownProfileAnimatedDecoder === decoder) ownProfileAnimatedDecoder = null;
      if (generation !== ownProfileAnimatedGeneration) {
        assertOwnProfileMediaPreparationCurrent(generation);
      }
      throw error;
    }
  }

  function assertOwnProfileMediaPreparationCurrent(generation) {
    if (generation === ownProfileAnimatedGeneration) return;
    const error = new Error(globalThis.FACEIT_ABSOLUTE.i18n.literal('Подготовка отменена'));

    error.name = 'AbortError';
    throw error;
  }

  function syncOwnProfilePreviewMotion() {
    if (!ownProfileCropModal?.isConnected || ownProfileCropModal.hidden) return;
    const stopped =
      !profileBackgroundExtensionEnabled ||
      globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isActive();
    const video = ownProfileCropModal.querySelector('[data-fes-profile-background-media-preview]');
    const image = ownProfileCropModal.querySelector('[data-fes-profile-background-media-image]');

    if (stopped) {
      ownProfileMediaThumbnailController?.abort();
      cancelAnimationFrame(ownProfileAnimatedPlaybackFrame);
      ownProfileAnimatedPlaybackFrame = 0;
      if (video instanceof HTMLVideoElement) video.pause();
      image?.removeAttribute('src');

      return;
    }
    if (ownProfileCropModal.classList.contains('has-animated-decoder') && ownProfileAnimatedDecoder)
      startOwnProfileAnimatedPreview();
    if (ownProfileMediaObjectUrl && ownProfileCropModal.classList.contains('has-animated-image'))
      image?.setAttribute('src', ownProfileMediaObjectUrl);
    if (video instanceof HTMLVideoElement && ownProfileVideoPreviewPlaying)
      video.play().catch(() => {});
  }

  function renderOwnProfilePreviewPlayButton(button, playing) {
    if (!(button instanceof HTMLElement)) return;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const label = globalThis.FACEIT_ABSOLUTE.i18n.literal(
      playing ? 'Приостановить отрезок' : 'Воспроизвести отрезок'
    );

    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    path.setAttribute('d', playing ? 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z' : 'M8 5.5v13l10.5-6.5z');
    svg.append(path);
    button.replaceChildren(svg);
    button.setAttribute('aria-pressed', String(playing));
    button.setAttribute('aria-label', label);
    button.title = label;
  }

  function toggleOwnProfileVideoPreview() {
    if (!canSelectOwnProfileBackgroundFile()) return;
    const video = ownProfileCropModal?.querySelector('[data-fes-profile-background-media-preview]');
    const button = ownProfileCropModal?.querySelector('[data-fes-profile-background-crop-play]');

    if (!(video instanceof HTMLVideoElement) || !button) return;
    ownProfileVideoPreviewPlaying = !ownProfileVideoPreviewPlaying;
    renderOwnProfilePreviewPlayButton(button, ownProfileVideoPreviewPlaying);
    if (ownProfileVideoPreviewPlaying) {
      // The click is the user gesture that allows audible playback.
      video.volume = ownProfileVideoPreviewVolume;
      video.muted = !isOwnProfileVideoPreviewAudible();
      syncOwnProfilePreviewMotion();
    } else video.pause();
  }

  function isOwnProfileVideoPreviewAudible() {
    return (
      ownProfileVideoPreviewAudio && ownProfileVideoKeepAudio && ownProfileVideoPreviewVolume > 0
    );
  }

  // Admin/media keep the source audio unless they switch it off here.
  function toggleOwnProfileVideoKeepAudio() {
    if (!canSelectOwnProfileBackgroundFile() || !ownProfileVideoHasAudio) return;
    const video = ownProfileCropModal?.querySelector('[data-fes-profile-background-media-preview]');

    ownProfileVideoKeepAudio = !ownProfileVideoKeepAudio;
    renderOwnProfileVideoSoundButton();
    if (video instanceof HTMLVideoElement && ownProfileVideoPreviewPlaying) {
      video.muted = !isOwnProfileVideoPreviewAudible();
    }
  }

  function renderOwnProfileVideoSoundButton() {
    const modal = ownProfileCropModal;
    const button = modal?.querySelector('[data-fes-profile-background-crop-sound]');

    if (!(button instanceof HTMLElement)) return;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const label = globalThis.FACEIT_ABSOLUTE.i18n.literal('Оставить звук');

    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    path.setAttribute(
      'd',
      ownProfileVideoKeepAudio
        ? 'M4 9v6h4l5 4V5L8 9H4Zm12.5-.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12'
        : 'M4 9v6h4l5 4V5L8 9H4Zm12 0 5 6m0-6-5 6'
    );
    svg.append(path);
    button.replaceChildren(svg);
    button.setAttribute('aria-pressed', String(ownProfileVideoKeepAudio));
    button.setAttribute('aria-label', label);
    button.title = label;
    if (ownProfileVideoPreviewAudio) {
      modal.querySelector('[data-fes-profile-background-media-limit]').textContent =
        globalThis.FACEIT_ABSOLUTE.i18n.literal(
          ownProfileVideoKeepAudio ? 'до 60 c, со звуком' : 'до 60 c, без звука'
        );
    }
  }

  // An MP4 has sound when a track in its moov box uses the 'soun' handler.
  async function readOwnProfileVideoHasAudioTrack(file) {
    try {
      for (let offset = 0; offset + 8 <= file.size; ) {
        const header = new DataView(await file.slice(offset, offset + 16).arrayBuffer());
        const type = String.fromCharCode(
          header.getUint8(4),
          header.getUint8(5),
          header.getUint8(6),
          header.getUint8(7)
        );
        let size = header.getUint32(0);
        let headerSize = 8;

        if (size === 1) {
          if (header.byteLength < 16) return false;
          size = Number(header.getBigUint64(8));
          headerSize = 16;
        } else if (size === 0) size = file.size - offset;
        if (!Number.isSafeInteger(size) || size < headerSize) return false;
        if (type === 'moov') {
          if (size > 32 * 1024 * 1024) return false;
          const moov = new TextDecoder('latin1').decode(
            await file.slice(offset + headerSize, offset + size).arrayBuffer()
          );

          return /hdlr[\s\S]{8}soun/.test(moov);
        }
        offset += size;
      }
    } catch {
      // An unreadable header shows no sound toggle; the server decides anyway.
    }

    return false;
  }

  function startOwnProfileAnimatedPreview() {
    ownProfileAnimatedPlaybackStartedAt = performance.now();
    if (ownProfileAnimatedPlaybackFrame) return;
    const generation = ownProfileAnimatedGeneration;
    const tick = (now) => {
      ownProfileAnimatedPlaybackFrame = 0;
      if (
        generation !== ownProfileAnimatedGeneration ||
        !ownProfileAnimatedDecoder ||
        !profileBackgroundExtensionEnabled ||
        globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isActive()
      )
        return;
      void drawOwnProfileAnimatedPreview(now, generation);
      ownProfileAnimatedPlaybackFrame = requestAnimationFrame(tick);
    };

    ownProfileAnimatedPlaybackFrame = requestAnimationFrame(tick);
  }

  async function drawOwnProfileAnimatedPreview(now, generation) {
    if (ownProfileAnimatedDecodePending || !ownProfileAnimatedDecoder) return;
    const canvas = ownProfileCropModal?.querySelector('[data-fes-profile-background-crop-preview]');

    if (!(canvas instanceof HTMLCanvasElement)) return;
    const segmentDuration = ownProfileMediaDurationMs;
    const targetMs =
      ownProfileMediaStartMs + ((now - ownProfileAnimatedPlaybackStartedAt) % segmentDuration);
    const frame =
      ownProfileAnimatedTimeline.find(
        (item) => targetMs >= item.startMs && targetMs < item.startMs + item.durationMs
      ) || ownProfileAnimatedTimeline.at(-1);

    if (!frame) return;
    ownProfileAnimatedDecodePending = true;
    try {
      const result = await ownProfileAnimatedDecoder.decode({
        frameIndex: frame.frameIndex,
        completeFramesOnly: true,
      });

      if (
        generation !== ownProfileAnimatedGeneration ||
        !profileBackgroundExtensionEnabled ||
        globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isActive()
      ) {
        result.image.close();

        return;
      }
      const context = canvas.getContext('2d');
      const width = Number(result.image.displayWidth || result.image.codedWidth || 1);
      const height = Number(result.image.displayHeight || result.image.codedHeight || 1);
      const source = getCenteredOwnProfileBackgroundCrop(width, height);

      context?.clearRect(0, 0, canvas.width, canvas.height);
      context?.drawImage(
        result.image,
        source.x,
        source.y,
        source.width,
        source.height,
        0,
        0,
        canvas.width,
        canvas.height
      );
      result.image.close();
    } catch {
      // Ошибка отдельного кадра не должна запускать retry lifecycle.
    } finally {
      ownProfileAnimatedDecodePending = false;
    }
  }

  function clearOwnProfileAnimatedPreview() {
    ownProfileAnimatedGeneration += 1;
    cancelAnimationFrame(ownProfileAnimatedPlaybackFrame);
    ownProfileAnimatedPlaybackFrame = 0;
    ownProfileAnimatedDecodePending = false;
    ownProfileAnimatedTimeline = [];
    ownProfileAnimatedDecoder?.close();
    ownProfileAnimatedDecoder = null;
  }

  function ownProfileMediaTotalMs() {
    return Number(ownProfileCropModal?.dataset.fesMediaTotalMs || 0);
  }

  function formatOwnProfileMediaTime(ms) {
    const minutes = String(Math.floor(ms / 60_000)).padStart(2, '0');
    const seconds = String(Math.floor(ms / 1000) % 60).padStart(2, '0');
    const fraction = String(ms % 1000)
      .padStart(3, '0')
      .replace(/0$/, '');

    return `${minutes}:${seconds}.${fraction}`;
  }

  function parseOwnProfileMediaTime(value) {
    const text = value.trim().replace(',', '.');
    const timestamp = /^(\d+):([0-5]?\d(?:\.\d{1,3})?)$/.exec(text);

    if (timestamp) return Math.round((Number(timestamp[1]) * 60 + Number(timestamp[2])) * 1000);

    return /^\d+(?:\.\d{1,3})?$/.test(text) ? Math.round(Number(text) * 1000) : NaN;
  }

  // The server enforces the same ceiling; this only widens the trim control.
  async function readOwnProfileVideoMaxDurationMs() {
    try {
      const stored = await chrome.storage.local.get([
        PROFILE_MEDIA_PRIVILEGES_STORAGE_KEY,
        FACEIT_AUTH_PLAYER_ID_STORAGE_KEY,
        'extensionSoundVolume',
      ]);
      const volume =
        stored.extensionSoundVolume === undefined ? 25 : Number(stored.extensionSoundVolume);

      ownProfileVideoPreviewVolume = Number.isFinite(volume)
        ? Math.min(100, Math.max(0, volume)) / 100
        : 0.25;
      /** @type {{faceit_player_id?: string, video_max_duration_ms?: number} | undefined} */
      let privileges = /** @type {any} */ (stored[PROFILE_MEDIA_PRIVILEGES_STORAGE_KEY]);
      const playerId = String(stored[FACEIT_AUTH_PLAYER_ID_STORAGE_KEY] || '');

      // Not read yet for this account: the status request stores it.
      if (playerId && privileges?.faceit_player_id !== playerId) {
        const response = await chrome.runtime.sendMessage({
          type: 'fesProfileCustomizationStatusGet',
        });

        if (response?.ok === true && response.data?.faceit_player_id === playerId)
          privileges = { ...response.data.media_privileges, faceit_player_id: playerId };
      }
      if (
        playerId &&
        privileges?.faceit_player_id === playerId &&
        Number(privileges.video_max_duration_ms) >=
          PROFILE_BACKGROUND_PRIVILEGED_VIDEO_MAX_DURATION_MS
      )
        return PROFILE_BACKGROUND_PRIVILEGED_VIDEO_MAX_DURATION_MS;
    } catch {
      // Without stored privileges the standard 30-second selection applies.
    }

    return PROFILE_BACKGROUND_VIDEO_MAX_DURATION_MS;
  }

  function configureOwnProfileVideoTrim(
    durationSeconds,
    maxDurationMs = PROFILE_BACKGROUND_MAX_DURATION_MS
  ) {
    const totalMs = Math.max(1, Math.round(durationSeconds * 1000));
    const modal = ownProfileCropModal;

    if (!modal) return;
    modal.dataset.fesMediaTotalMs = String(totalMs);
    modal.dataset.fesMediaMaxDurationMs = String(maxDurationMs);
    let limitText = 'до 8 c';

    if (maxDurationMs === PROFILE_BACKGROUND_VIDEO_MAX_DURATION_MS) limitText = 'до 30 c';
    if (maxDurationMs === PROFILE_BACKGROUND_PRIVILEGED_VIDEO_MAX_DURATION_MS)
      limitText = 'до 60 c, со звуком';
    modal.querySelector('[data-fes-profile-background-media-limit]').textContent =
      globalThis.FACEIT_ABSOLUTE.i18n.literal(limitText);
    const ticks = modal.querySelector('.fes-profile-background-media-ticks');

    ticks.hidden = false;
    ticks.replaceChildren(
      ...Array.from({ length: 4 }, (_, index) => {
        const tick = document.createElement('span');

        tick.textContent = formatOwnProfileMediaTime(Math.round((totalMs * index) / 3));

        return tick;
      })
    );
    ownProfileMediaStartMs = 0;
    ownProfileMediaDurationMs = Math.min(maxDurationMs, totalMs);
    renderOwnProfileVideoTrim();
  }

  function updateOwnProfileVideoTrim(edge, valueMs) {
    if (!canSelectOwnProfileBackgroundFile()) return;
    const totalMs = ownProfileMediaTotalMs();

    if (!totalMs) return;
    if (Number.isFinite(valueMs)) {
      const minimumMs = Math.min(250, totalMs);
      const maxDurationMs = Number(ownProfileCropModal.dataset.fesMediaMaxDurationMs);
      let endMs = ownProfileMediaStartMs + ownProfileMediaDurationMs;

      if (edge === 'start') {
        ownProfileMediaStartMs = clamp(valueMs, 0, totalMs - minimumMs);
      } else {
        endMs = valueMs;
      }
      endMs = clamp(
        endMs,
        ownProfileMediaStartMs + minimumMs,
        Math.min(totalMs, ownProfileMediaStartMs + maxDurationMs)
      );
      ownProfileMediaDurationMs = endMs - ownProfileMediaStartMs;
    }
    renderOwnProfileVideoTrim();
  }

  function renderOwnProfileVideoTrim() {
    const modal = ownProfileCropModal;
    const totalMs = ownProfileMediaTotalMs();
    const endMs = ownProfileMediaStartMs + ownProfileMediaDurationMs;
    const timeline = modal.querySelector('.fes-profile-background-media-timeline');

    timeline.style.setProperty('--fes-trim-start', `${(ownProfileMediaStartMs / totalMs) * 100}%`);
    timeline.style.setProperty('--fes-trim-end', `${(endMs / totalMs) * 100}%`);
    timeline.classList.toggle(
      'is-compact-selection',
      (endMs - ownProfileMediaStartMs) / totalMs < 0.06
    );
    for (const [edge, ms] of [
      ['start', ownProfileMediaStartMs],
      ['end', endMs],
    ]) {
      const control = modal.querySelector(`[data-fes-profile-background-media-${edge}]`);
      const field = modal.querySelector(`[data-fes-profile-background-media-${edge}-time]`);
      const time = formatOwnProfileMediaTime(ms);

      control.max = String(totalMs);
      control.value = String(ms);
      control.setAttribute('aria-valuetext', time);
      field.value = time;
    }
    const i18n = globalThis.FACEIT_ABSOLUTE.i18n;
    const selectedSeconds = new Intl.NumberFormat(i18n.getCurrentLang(), {
      minimumFractionDigits: 2,
      maximumFractionDigits: 3,
    }).format(ownProfileMediaDurationMs / 1000);

    modal.querySelector('[data-fes-profile-background-media-value]').textContent = i18n
      .literal('{duration} с выбрано')
      .replace('{duration}', selectedSeconds);
    ownProfileAnimatedPlaybackStartedAt = performance.now();
    const video = modal.querySelector('[data-fes-profile-background-media-preview]');

    if (video instanceof HTMLVideoElement && Number.isFinite(video.duration)) {
      video.currentTime = ownProfileMediaStartMs / 1000;
    }
  }

  async function renderOwnProfileVideoThumbnails(source, duration) {
    if (
      !profileBackgroundExtensionEnabled ||
      globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isActive()
    )
      return;
    const canvas = ownProfileCropModal?.querySelector('.fes-profile-background-media-thumbnails');

    if (!(canvas instanceof HTMLCanvasElement)) return;
    const context = canvas.getContext('2d');

    if (!context) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]);
    const video = document.createElement('video');

    ownProfileMediaThumbnailController = controller;
    video.preload = 'auto';
    video.src = source;
    try {
      await waitForOwnProfileVideoMetadata(video, signal);
      const count = 8;
      const tile = canvas.width / count;
      const sourceWidth = Math.min(video.videoWidth, (video.videoHeight * tile) / canvas.height);
      const sourceHeight = Math.min(video.videoHeight, (video.videoWidth * canvas.height) / tile);

      for (let index = 0; index < count; index += 1) {
        await new Promise((resolve, reject) => {
          signal.throwIfAborted();
          const cleanup = () => {
            video.removeEventListener('seeked', onSeeked);
            video.removeEventListener('error', onAbort);
            signal.removeEventListener('abort', onAbort);
          };
          const onSeeked = () => {
            cleanup();
            resolve(undefined);
          };
          const onAbort = () => {
            cleanup();
            reject(signal.reason);
          };

          video.addEventListener('seeked', onSeeked, { once: true });
          video.addEventListener('error', onAbort, { once: true });
          signal.addEventListener('abort', onAbort, { once: true });
          video.currentTime = (duration * (index + 0.5)) / count;
        });
        signal.throwIfAborted();
        context.drawImage(
          video,
          (video.videoWidth - sourceWidth) / 2,
          (video.videoHeight - sourceHeight) / 2,
          sourceWidth,
          sourceHeight,
          tile * index,
          0,
          tile,
          canvas.height
        );
      }
    } catch {
      // The trim controls work without a filmstrip on browsers that cannot seek these frames.
    } finally {
      video.removeAttribute('src');
      video.load();
      if (ownProfileMediaThumbnailController === controller)
        ownProfileMediaThumbnailController = null;
    }
  }
  function loopOwnProfileVideoSegment(event) {
    const video = event.currentTarget;

    if (
      !(video instanceof HTMLVideoElement) ||
      !Number.isFinite(video.duration) ||
      !ownProfileVideoPreviewPlaying ||
      !profileBackgroundExtensionEnabled ||
      globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isActive()
    )
      return;
    const startSeconds = ownProfileMediaStartMs / 1000;
    const endSeconds = (ownProfileMediaStartMs + ownProfileMediaDurationMs) / 1000;

    if (video.ended || video.currentTime < startSeconds || video.currentTime >= endSeconds) {
      video.currentTime = startSeconds;
      video.play().catch(() => {});
    }
  }

  function releaseOwnProfileMediaPreview() {
    ownProfileMediaThumbnailController?.abort();
    ownProfileMediaThumbnailController = null;
    ownProfileVideoPreviewPlaying = false;
    ownProfileVideoPreviewAudio = false;
    ownProfileVideoHasAudio = false;
    ownProfileVideoKeepAudio = true;
    if (ownProfileCropModal) {
      const play = ownProfileCropModal.querySelector('[data-fes-profile-background-crop-play]');
      const thumbnails = ownProfileCropModal.querySelector(
        '.fes-profile-background-media-thumbnails'
      );

      renderOwnProfilePreviewPlayButton(play, false);
      if (thumbnails instanceof HTMLCanvasElement) {
        thumbnails.getContext('2d')?.clearRect(0, 0, thumbnails.width, thumbnails.height);
      }
      const animatedImage = ownProfileCropModal.querySelector(
        '[data-fes-profile-background-media-image]'
      );

      if (animatedImage instanceof HTMLImageElement) animatedImage.removeAttribute('src');
      const video = ownProfileCropModal.querySelector(
        '[data-fes-profile-background-media-preview]'
      );

      if (video instanceof HTMLVideoElement) {
        video.pause();
        video.removeAttribute('src');
        video.load();
      }
    }
    revokeOwnProfileMediaObjectUrl();
  }

  function revokeOwnProfileMediaObjectUrl() {
    if (!ownProfileMediaObjectUrl) return;
    URL.revokeObjectURL(ownProfileMediaObjectUrl);
    ownProfileMediaObjectUrl = '';
  }

  function getOwnProfileBackgroundCropBandWidth(width, height) {
    // Центрированный кадр 16:9 ограничен меньшей из сторон: шириной картинки
    // или высотой, растянутой до 16:9 (для вертикальных исходников).
    return Math.min(width, height * (16 / 9));
  }

  function isAcceptedOwnProfileBackgroundSize(width, height) {
    return getOwnProfileBackgroundCropBandWidth(width, height) >= PROFILE_BACKGROUND_MIN_CROP_WIDTH;
  }

  function renderOwnProfileBackgroundCropPreview() {
    const canvas = ownProfileCropModal?.querySelector('[data-fes-profile-background-crop-preview]');

    if (!(canvas instanceof HTMLCanvasElement) || !ownProfileCropImage || !ownProfileCrop) return;
    const context = canvas.getContext('2d');

    if (!context) return;
    drawOwnProfileBackgroundCropGrid(context, canvas, ownProfileCropImage, ownProfileCrop);
  }

  function adjustOwnProfileBackgroundCropWithKeyboard(event) {
    if (
      !canSelectOwnProfileBackgroundFile() ||
      !ownProfileCropImage ||
      !ownProfileCrop ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    )
      return;
    const direction = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
    };

    if (!Object.hasOwn(direction, event.key)) return;
    const [x, y] = direction[event.key];

    if (event.shiftKey && !y) return;
    event.preventDefault();
    event.stopPropagation();
    const step = Math.max(
      1,
      Math.round(
        getOwnProfileBackgroundCropBandWidth(
          ownProfileCropImage.width,
          ownProfileCropImage.height
        ) / 50
      )
    );

    if (event.shiftKey) resizeOwnProfileBackgroundCrop(ownProfileCrop.width - y * step);
    else moveOwnProfileBackgroundCrop(ownProfileCrop.x + x * step, ownProfileCrop.y + y * step);
  }

  function startOwnProfileBackgroundCropDrag(event) {
    if (!canSelectOwnProfileBackgroundFile()) return;
    if (!ownProfileCropImage || !ownProfileCrop) return;
    activeOwnProfileCropDrag = {
      mode: getOwnProfileBackgroundCropPointerMode(event),
    };
    event.currentTarget?.setPointerCapture?.(event.pointerId);
    moveOwnProfileBackgroundCropToPointer(event);
  }

  function dragOwnProfileBackgroundCrop(event) {
    if (!canSelectOwnProfileBackgroundFile()) return;
    if (!activeOwnProfileCropDrag) {
      updateOwnProfileBackgroundCropCursor(event);

      return;
    }
    moveOwnProfileBackgroundCropToPointer(event);
  }

  function stopOwnProfileBackgroundCropDrag(event) {
    activeOwnProfileCropDrag = null;
    event.currentTarget?.releasePointerCapture?.(event.pointerId);
    updateOwnProfileBackgroundCropCursor(event);
  }

  function moveOwnProfileBackgroundCropToPointer(event) {
    const canvas = ownProfileCropModal?.querySelector('[data-fes-profile-background-crop-preview]');

    if (!(canvas instanceof HTMLCanvasElement) || !ownProfileCropImage || !ownProfileCrop) return;
    const point = getOwnProfileBackgroundImagePoint(canvas, ownProfileCropImage, event);

    if (!point) return;
    if (activeOwnProfileCropDrag?.mode === 'resize') {
      resizeOwnProfileBackgroundCropToPoint(point);

      return;
    }
    moveOwnProfileBackgroundCrop(
      point.x - ownProfileCrop.width / 2,
      point.y - ownProfileCrop.height / 2
    );
  }

  function moveOwnProfileBackgroundCrop(x, y) {
    ownProfileCrop.x = clamp(x, 0, ownProfileCropImage.width - ownProfileCrop.width);
    ownProfileCrop.y = clamp(y, 0, ownProfileCropImage.height - ownProfileCrop.height);
    renderOwnProfileBackgroundCropPreview();
  }

  function resizeOwnProfileBackgroundCropToPoint(point) {
    if (!ownProfileCropImage || !ownProfileCrop) return;
    const centerX = ownProfileCrop.x + ownProfileCrop.width / 2;
    const centerY = ownProfileCrop.y + ownProfileCrop.height / 2;
    const ratio = PROFILE_BACKGROUND_STANDARD_WIDTH / PROFILE_BACKGROUND_STANDARD_HEIGHT;

    resizeOwnProfileBackgroundCrop(
      Math.max(Math.abs(point.x - centerX) * 2, Math.abs(point.y - centerY) * 2 * ratio)
    );
  }

  function resizeOwnProfileBackgroundCrop(targetWidth) {
    const maxCrop = getCenteredOwnProfileBackgroundCrop(
      ownProfileCropImage.width,
      ownProfileCropImage.height
    );
    const centerX = ownProfileCrop.x + ownProfileCrop.width / 2;
    const centerY = ownProfileCrop.y + ownProfileCrop.height / 2;
    const ratio = PROFILE_BACKGROUND_STANDARD_WIDTH / PROFILE_BACKGROUND_STANDARD_HEIGHT;
    const maxWidth = Math.min(
      maxCrop.width,
      centerX * 2,
      (ownProfileCropImage.width - centerX) * 2,
      centerY * 2 * ratio,
      (ownProfileCropImage.height - centerY) * 2 * ratio
    );
    const minWidth = Math.min(maxWidth, maxCrop.width * 0.25);
    const width = clamp(targetWidth, minWidth, maxWidth);
    const height = width / ratio;

    ownProfileCrop = {
      x: clamp(centerX - width / 2, 0, ownProfileCropImage.width - width),
      y: clamp(centerY - height / 2, 0, ownProfileCropImage.height - height),
      width,
      height,
    };
    renderOwnProfileBackgroundCropPreview();
  }

  async function saveOwnProfileBackgroundCrop() {
    if (
      !canSelectOwnProfileBackgroundFile() ||
      (!ownProfileCropImage && !ownProfileUploadBlob) ||
      !ownProfileCrop
    )
      return;
    ownProfileSavePending = true;
    setOwnProfileCropPhase('preparing');
    const generation = ownProfileAnimatedGeneration;
    let phase = 'settings';
    const initialPlayerId = profileCustomizationViewerPlayerId;

    try {
      if (!profileCustomizationViewerSettingsReady) {
        await refreshProfileCustomizationViewerSettings();
        if (!profileCustomizationViewerSettingsReady && profileCustomizationViewerSettingsRequest) {
          await profileCustomizationViewerSettingsRequest.promise;
        }
      }
      if (initialPlayerId && initialPlayerId !== profileCustomizationViewerPlayerId) {
        throw new Error(
          globalThis.FACEIT_ABSOLUTE.i18n.literal('Аккаунт изменился. Выберите файл заново.')
        );
      }
      const settings = {
        ...getSerializableActiveProfileBackgroundSettings(),
        ...ownProfilePresetSettings,
      };
      const settingsPlayerId = profileCustomizationViewerPlayerId;

      phase = 'prepare';
      const blob =
        ownProfileUploadBlob ||
        (await standardizeOwnProfileBackgroundImage(ownProfileCropImage, ownProfileCrop));

      phase = 'upload';
      assertOwnProfileMediaPreparationCurrent(generation);
      await syncOwnProfileBackgroundCrop(blob, settings, settingsPlayerId);
      assertOwnProfileMediaPreparationCurrent(generation);
      setOwnProfileCropPhase('success');
      void refreshProfileCustomizationViewerSettings(true);
      recordProfileBackgroundDiagnostic('save-ok');
      remoteCustomizationRequestKey = '';
      await new Promise((resolve) => window.setTimeout(resolve, 500));
      if (generation === ownProfileAnimatedGeneration) {
        closeOwnProfileBackgroundCropModal(true);
        applyProfileBackground();
      }
    } catch (error) {
      recordProfileBackgroundDiagnostic('save-error', { background_phase: phase });
      if (generation === ownProfileAnimatedGeneration) {
        setOwnProfileCropPhase(ownProfileUnconfirmedUploadPlayerId ? 'unknown' : 'error');
        setOwnProfileCropStatus(error.message || globalThis.FACEIT_ABSOLUTE.i18n.literal('Ошибка'));
        ownProfileCropModal
          ?.querySelector(
            ownProfileUnconfirmedUploadPlayerId
              ? '[data-fes-profile-background-crop-close]'
              : '[data-fes-profile-background-crop-save]'
          )
          ?.focus();
      }
      if (phase === 'upload' && !ownProfileUnconfirmedUploadPlayerId)
        void refreshProfileCustomizationViewerSettings(true);
    } finally {
      ownProfileSavePending = false;
    }
  }

  function syncOwnProfileBackgroundCrop(blob, settings, settingsPlayerId) {
    const diagnosticId = globalThis.FES_BACKGROUND_DIAGNOSTICS?.id();

    globalThis.FES_BACKGROUND_DIAGNOSTICS?.record('user-action', {
      surface: 'profile',
      operation: 'upload',
      correlation_id: diagnosticId,
      target_profile: settingsPlayerId,
      outcome: 'pending',
      reason: 'user-action',
    });

    return new Promise((resolve, reject) => {
      chrome.storage.local.get(
        [FACEIT_AUTH_REQUEST_ID_STORAGE_KEY, FACEIT_AUTH_PLAYER_ID_STORAGE_KEY],
        async (stored) => {
          const storageError = chrome.runtime.lastError;

          if (storageError || !stored) {
            reject(new Error(globalThis.FACEIT_ABSOLUTE.i18n.literal('Ошибка загрузки')));

            return;
          }
          const authRequestId = String(stored[FACEIT_AUTH_REQUEST_ID_STORAGE_KEY] || '').trim();

          if (!authRequestId) {
            recordProfileBackgroundDiagnostic('upload-rejected', {
              background_reason: 'disconnected',
            });
            reject(new Error(globalThis.FACEIT_ABSOLUTE.i18n.literal('Подключите FACEIT аккаунт')));

            return;
          }
          if (
            !profileCustomizationViewerSettingsReady ||
            !settingsPlayerId ||
            settingsPlayerId !== stored[FACEIT_AUTH_PLAYER_ID_STORAGE_KEY]
          ) {
            recordProfileBackgroundDiagnostic('upload-rejected', {
              background_reason: 'account-changed',
            });
            reject(
              new Error(
                globalThis.FACEIT_ABSOLUTE.i18n.literal(
                  'Аккаунт изменился. Дождитесь загрузки настроек и повторите сохранение.'
                )
              )
            );

            return;
          }
          let port;

          try {
            port = chrome.runtime.connect({ name: 'fesProfileBackgroundUpload' });
          } catch (error) {
            reject(error);

            return;
          }

          const controller = new AbortController();
          let commitSent = false;
          let commitKeepaliveTimer = 0;
          let phase = 'start';
          const cancelUpload = () => {
            clearInterval(commitKeepaliveTimer);
            // Local disconnect does not notify this end's onDisconnect listeners.
            // Settle the pending acknowledgement before closing its port.
            controller.abort();
            try {
              port.postMessage({ type: 'cancel' });
            } catch {
              // The worker may already have disconnected.
            } finally {
              port.disconnect();
            }
          };

          cancelOwnProfileUpload = cancelUpload;

          try {
            setOwnProfileCropPhase('uploading');
            const ready = await sendProfileBackgroundUploadPortMessage(
              port,
              {
                type: 'start',
                diagnostic_id: diagnosticId,
                mime_type: getOwnProfileBackgroundBlobMimeType(blob),
                byte_size: blob.size,
                payload: {
                  auth_request_id: authRequestId,
                  settings,
                  start_ms: ownProfileUploadBlob ? ownProfileMediaStartMs : undefined,
                  duration_ms: ownProfileUploadBlob ? ownProfileMediaDurationMs : undefined,
                  keep_audio:
                    ownProfileUploadBlob && ownProfileVideoHasAudio && !ownProfileVideoKeepAudio
                      ? false
                      : undefined,
                },
              },
              null,
              controller.signal
            );
            const chunkBytes = Number(ready.chunk_bytes);

            if (!Number.isSafeInteger(chunkBytes) || chunkBytes < 1 || chunkBytes > 786432) {
              throw new Error(
                globalThis.FACEIT_ABSOLUTE.i18n.literal(
                  'Сервис загрузки вернул неверный размер части'
                )
              );
            }

            phase = 'chunks';
            for (let offset = 0, index = 0; offset < blob.size; offset += chunkBytes, index += 1) {
              const data = bytesToBase64(
                new Uint8Array(await blob.slice(offset, offset + chunkBytes).arrayBuffer())
              );

              await sendProfileBackgroundUploadPortMessage(
                port,
                { type: 'chunk', index, data },
                null,
                controller.signal
              );
              setOwnProfileCropPhase(
                'uploading',
                Math.min(offset + chunkBytes, blob.size),
                blob.size
              );
            }
            controller.signal.throwIfAborted();
            commitSent = true;
            phase = 'commit';
            setOwnProfileCropPhase('uploading');
            // Port messages keep the MV3 worker alive while its PUT waits for
            // admission and sends the body. After 202 its receipt polling does.
            commitKeepaliveTimer = window.setInterval(() => {
              try {
                port.postMessage({ type: 'ping' });
              } catch (error) {
                clearInterval(commitKeepaliveTimer);
                controller.abort(error);
              }
            }, 15_000);
            await sendProfileBackgroundUploadPortMessage(
              port,
              { type: 'commit' },
              () => {
                clearInterval(commitKeepaliveTimer);
                setOwnProfileCropPhase('processing');
              },
              controller.signal
            );
            resolve();
          } catch (error) {
            const unknown = commitSent && !error?.mutationOutcomeKnown;

            globalThis.FES_BACKGROUND_DIAGNOSTICS?.record('upload-result', {
              surface: 'profile',
              operation: 'upload',
              correlation_id: diagnosticId,
              http_status: Number(error?.status),
              conflict: Number(error?.status) === 412,
              outcome: unknown ? 'unknown' : 'rejected',
            });
            recordProfileBackgroundDiagnostic('upload-error', {
              background_phase: phase,
              outcome: unknown ? 'unknown' : 'rejected',
            });
            if (unknown) ownProfileUnconfirmedUploadPlayerId = settingsPlayerId;
            reject(
              unknown
                ? new Error(
                    globalThis.FACEIT_ABSOLUTE.i18n.literal(
                      'Сохранение не подтверждено. Проверьте статус профиля перед новой загрузкой.'
                    )
                  )
                : error
            );
          } finally {
            clearInterval(commitKeepaliveTimer);
            if (cancelOwnProfileUpload === cancelUpload) cancelOwnProfileUpload = null;
            port.disconnect();
          }
        }
      );
    });
  }

  function sendProfileBackgroundUploadPortMessage(
    port,
    message,
    onProcessing = null,
    signal = null
  ) {
    return new Promise((resolve, reject) => {
      signal?.throwIfAborted();
      const cleanup = () => {
        port.onMessage.removeListener(onMessage);
        port.onDisconnect.removeListener(onDisconnect);
        signal?.removeEventListener('abort', onAbort);
      };
      const onAbort = () => {
        cleanup();
        reject(signal.reason);
      };
      const onMessage = (response) => {
        if (message.type === 'commit' && response?.ok && response.type === 'processing') {
          onProcessing?.();

          return;
        }
        cleanup();
        if (!response?.ok) {
          const error = /** @type {Error & { mutationOutcomeKnown?: boolean, status?: number }} */ (
            new Error(response?.error || globalThis.FACEIT_ABSOLUTE.i18n.literal('Ошибка загрузки'))
          );

          error.mutationOutcomeKnown = response?.mutationOutcomeKnown === true;
          if (
            Number.isInteger(response?.status) &&
            response.status >= 100 &&
            response.status <= 599
          )
            error.status = response.status;
          reject(error);

          return;
        }
        resolve(response);
      };
      const onDisconnect = () => {
        cleanup();
        reject(new Error(globalThis.FACEIT_ABSOLUTE.i18n.literal('Соединение загрузки прервано')));
      };

      port.onMessage.addListener(onMessage);
      port.onDisconnect.addListener(onDisconnect);
      signal?.addEventListener('abort', onAbort, { once: true });
      try {
        port.postMessage(message);
      } catch (error) {
        cleanup();
        reject(error);
      }
    });
  }

  function bytesToBase64(bytes) {
    let binary = '';

    for (let offset = 0; offset < bytes.length; offset += 0x8000) {
      // Firefox content wrappers can deny TypedArray species constructor reads.
      // Copy indexed bytes into a local array without subarray's cross-realm lookup.
      const chunk = [];

      for (let index = offset; index < Math.min(bytes.length, offset + 0x8000); index += 1) {
        chunk.push(bytes[index]);
      }
      binary += String.fromCharCode(...chunk);
    }

    return btoa(binary);
  }

  function getOwnProfileBackgroundBlobMimeType(blob) {
    const declaredType = String(blob?.type || '')
      .trim()
      .toLowerCase();

    if (declaredType) return declaredType;
    const fileName = blob instanceof File ? blob.name.toLowerCase() : '';

    if (fileName.endsWith('.mp4')) return 'video/mp4';
    if (fileName.endsWith('.gif')) return 'image/gif';
    if (fileName.endsWith('.png')) return 'image/png';
    if (fileName.endsWith('.jpg') || fileName.endsWith('.jpeg')) return 'image/jpeg';

    return 'image/webp';
  }

  function isOwnProfileCropBusy() {
    return ownProfileCropModal?.classList.contains('is-busy') === true;
  }

  function canSelectOwnProfileBackgroundFile() {
    return (
      !ownProfileSavePending &&
      !ownProfileUnconfirmedUploadPlayerId &&
      !isOwnProfileCropBusy() &&
      !ownProfileCropModal?.classList.contains('has-error')
    );
  }

  function setOwnProfileCropFile(file, type = '', description = '') {
    const modal = ownProfileCropModal;
    const filename = modal.querySelector('[data-fes-profile-background-crop-filename]');
    const metadata = modal.querySelector('[data-fes-profile-background-crop-filemeta]');

    filename.textContent = file.name;
    filename.title = file.name;
    metadata.textContent = [type && globalThis.FACEIT_ABSOLUTE.i18n.literal(type), description]
      .filter(Boolean)
      .join(' · ');
  }

  function setOwnProfileCropPhase(phase, uploadedBytes = 0, totalBytes = 0) {
    const modal = ownProfileCropModal;

    if (!modal) return;
    const i18n = globalThis.FACEIT_ABSOLUTE.i18n;

    window.clearTimeout(ownProfileMediaPreparationTimer);
    ownProfileMediaPreparationTimer = 0;
    if (phase === 'preparing' && !ownProfileSavePending) {
      const generation = ownProfileAnimatedGeneration;

      ownProfileMediaPreparationTimer = window.setTimeout(() => {
        if (generation !== ownProfileAnimatedGeneration) return;
        showOwnProfileBackgroundCropError(
          i18n.literal('Не удалось подготовить файл за 30 секунд. Попробуйте другой файл.')
        );
      }, 30_000);
    }
    const wasBusy = isOwnProfileCropBusy();
    const phaseLabels = {
      preparing: ['Готовим файл', 'Подготовка…'],
      uploading: ['Загружаем файл', 'Загрузка…'],
      processing: ['Обрабатываем фон', 'Обработка…'],
      success: ['Фон опубликован', 'Готово'],
    };
    const labels = phaseLabels[phase];
    const busy = Boolean(labels);
    const fileError = modal.classList.contains('has-error');
    const hasFile = Boolean(ownProfileMediaPreparationFile && !fileError);
    const hasPreview = modal.classList.contains('has-image');
    const video = modal.classList.contains('has-video');
    const animated =
      modal.classList.contains('has-animated-decoder') ||
      modal.classList.contains('has-animated-image');
    const locked = busy || phase === 'unknown';
    const save = modal.querySelector('[data-fes-profile-background-crop-save]');
    const checkStatus = modal.querySelector('[data-fes-profile-background-crop-check-status]');
    const preview = modal.querySelector('.fes-profile-background-crop-preview');
    const cropCanvas = modal.querySelector('[data-fes-profile-background-crop-preview]');
    const canEditCrop = hasPreview && ownProfileCropImage !== null && !locked && !fileError;
    const actions = modal.querySelector('.fes-profile-background-crop-actions');
    const progress = modal.querySelector('.fes-profile-background-crop-progress');

    modal.dataset.fesCropPhase = phase;
    modal.classList.toggle('is-busy', busy);
    modal.classList.remove('is-dragging');
    preview.hidden = !hasPreview;
    preview.setAttribute('aria-busy', String(busy));
    actions.setAttribute('aria-busy', String(busy));
    modal.querySelector('[data-fes-profile-background-crop-drop]').hidden =
      hasFile || fileError || phase === 'unknown';
    modal.querySelector('.fes-profile-background-crop-file').hidden = !hasFile;
    modal.querySelector('[data-fes-profile-background-crop-frame-hint]').hidden = !canEditCrop;
    cropCanvas.toggleAttribute('inert', !canEditCrop);
    if (canEditCrop) cropCanvas.setAttribute('tabindex', '0');
    else cropCanvas.removeAttribute('tabindex');
    modal.querySelector('.fes-profile-background-media-trim').hidden = busy || !(video || animated);
    modal.querySelector('.fes-profile-background-crop-busy-overlay').hidden = !busy;
    modal.querySelector('[data-fes-profile-background-crop-play]').hidden = !video;
    modal.querySelector('[data-fes-profile-background-crop-sound]').hidden =
      !video || !ownProfileVideoHasAudio;
    modal.querySelector('[data-fes-profile-background-crop-error-ack]').hidden = !fileError;
    modal.querySelectorAll('button, input').forEach((control) => {
      if (control !== checkStatus) control.toggleAttribute('disabled', locked);
    });
    for (const action of ['close', 'cancel']) {
      modal.querySelector(`[data-fes-profile-background-crop-${action}]`).disabled = busy;
    }
    checkStatus.hidden = phase !== 'unknown';
    save.disabled = locked || !hasPreview;
    save.textContent = i18n.literal(labels?.[1] || 'Опубликовать');
    if (phase !== 'error' && phase !== 'unknown') setOwnProfileCropStatus('');
    progress.hidden = !busy;
    if (busy) {
      const percent = totalBytes > 0 ? Math.round((uploadedBytes * 100) / totalBytes) : null;
      const bar = progress.querySelector('progress');
      const detail = progress.querySelector('.fes-profile-background-crop-progress-detail');
      const status = progress.querySelector('[data-fes-profile-background-crop-progress-status]');
      const title = i18n.literal(labels[0]);

      if (status.textContent !== title) status.textContent = title;
      progress.querySelector('[data-fes-profile-background-crop-percent]').textContent =
        percent === null ? '' : `${percent}%`;
      if (percent === null) bar.removeAttribute('value');
      else bar.value = percent;
      bar.hidden = phase === 'success';
      let description = '';

      if (totalBytes > 0) {
        const megabytes = new Intl.NumberFormat(i18n.getCurrentLang(), {
          maximumFractionDigits: 1,
        });

        description = i18n
          .literal('Передано {sent} из {total} МиБ')
          .replace('{sent}', megabytes.format(uploadedBytes / 1_048_576))
          .replace('{total}', megabytes.format(totalBytes / 1_048_576));
      } else if (phase === 'processing') {
        description = i18n.literal(
          ownProfileUploadBlob ? 'Подготавливаем выбранный отрезок' : 'Подготавливаем кадр'
        );
      }
      detail.textContent = description;
      detail.hidden = !detail.textContent;
      progress.querySelectorAll('[data-fes-upload-step]').forEach((step) => {
        if (step.getAttribute('data-fes-upload-step') === phase)
          step.setAttribute('aria-current', 'step');
        else step.removeAttribute('aria-current');
      });
    }
    if (busy && !wasBusy) modal.querySelector('.fes-profile-background-crop-panel').focus();
    if (phase === 'ready' && wasBusy)
      modal.querySelector('[data-fes-profile-background-crop-replace]').focus();
  }

  async function reconcileOwnProfileBackgroundUpload(event) {
    const button = event.currentTarget;
    const playerId = ownProfileUnconfirmedUploadPlayerId;

    if (!playerId || button.disabled) return;
    button.disabled = true;
    try {
      const { [FACEIT_AUTH_PLAYER_ID_STORAGE_KEY]: before } = await chrome.storage.local.get(
        FACEIT_AUTH_PLAYER_ID_STORAGE_KEY
      );

      if (before !== playerId) return;
      const response = await chrome.runtime.sendMessage({
        type: 'fesProfileCustomizationStatusGet',
      });
      const pendingKey = `fesPendingProfileMutation:${playerId}`;
      const stored = await chrome.storage.local.get([
        FACEIT_AUTH_PLAYER_ID_STORAGE_KEY,
        pendingKey,
      ]);
      const after = stored[FACEIT_AUTH_PLAYER_ID_STORAGE_KEY];
      const outcome = response?.data?.pending_save?.outcome;

      if (
        response?.ok !== true ||
        response.data?.faceit_player_id !== playerId ||
        after !== playerId
      )
        return;
      const terminal = ['succeeded', 'rejected'].includes(outcome);
      // Status/viewer consumers may already have consumed the terminal receipt.
      // A successful status read with no receipt and no durable pending marker
      // establishes no unresolved save remains, but cannot identify its outcome.
      const settledElsewhere =
        (response.data.pending_save === null || response.data.pending_save === undefined) &&
        !Object.hasOwn(stored, pendingKey);

      if (!terminal && !settledElsewhere) return;
      ownProfileUnconfirmedUploadPlayerId = '';
      if (outcome === 'succeeded') {
        closeOwnProfileBackgroundCropModal();
        remoteCustomizationRequestKey = '';
        void refreshProfileCustomizationViewerSettings(true);
        applyProfileBackground();
      } else {
        setOwnProfileCropPhase(ownProfileCrop ? 'error' : 'idle');
        setOwnProfileCropStatus(
          globalThis.FACEIT_ABSOLUTE.i18n.literal(
            settledElsewhere
              ? 'Проверьте фон профиля перед новой публикацией.'
              : 'Сохранение отклонено. Вы можете опубликовать фон снова.'
          )
        );
        if (!ownProfileCropModal.hidden) {
          ownProfileCropModal
            .querySelector(
              ownProfileCrop
                ? '[data-fes-profile-background-crop-save]'
                : '[data-fes-profile-background-crop-pick]'
            )
            .focus();
        }
      }
    } catch {
      // Keep publication locked until the service returns a terminal receipt.
    } finally {
      button.disabled = false;
    }
  }

  function closeOwnProfileBackgroundCropModal(completed = false) {
    if (!completed && isOwnProfileCropBusy()) return;
    cancelOwnProfileUpload?.();
    cancelOwnProfileUpload = null;
    ownProfileCropImage?.close?.();
    ownProfileCropImage = null;
    ownProfileCrop = null;
    ownProfileUploadBlob = null;
    ownProfilePresetSettings = null;
    ownProfileMediaPreparationFile = null;
    releaseOwnProfileMediaPreview();
    clearOwnProfileAnimatedPreview();
    activeOwnProfileCropDrag = null;
    if (ownProfileCropModal) {
      ownProfileCropModal.close();
      ownProfileCropModal.hidden = true;
      ownProfileCropModal.classList.remove(
        'has-image',
        'has-video',
        'has-animated-image',
        'has-animated-decoder'
      );
      delete ownProfileCropModal.dataset.fesMediaTotalMs;
    }
    clearOwnProfileBackgroundCropError();
    setOwnProfileCropPhase(ownProfileUnconfirmedUploadPlayerId ? 'unknown' : 'idle');
    if (
      ownProfileCropPreviousFocus?.isConnected &&
      document.activeElement !== ownProfileCropPreviousFocus
    )
      ownProfileCropPreviousFocus.focus();
    ownProfileCropPreviousFocus = null;
  }

  function showOwnProfileBackgroundCropError(message) {
    openOwnProfileBackgroundCropModal();
    ownProfileCropModal?.classList.remove(
      'has-image',
      'has-video',
      'has-animated-image',
      'has-animated-decoder'
    );
    ownProfileUploadBlob = null;
    ownProfileCrop = null;
    ownProfileMediaPreparationFile = null;
    releaseOwnProfileMediaPreview();
    clearOwnProfileAnimatedPreview();
    ownProfileCropModal?.classList.add('has-error');
    setOwnProfileCropPhase('error');
    setOwnProfileCropStatus(message);
    ownProfileCropModal?.querySelector('[data-fes-profile-background-crop-error-ack]')?.focus();
  }

  function acknowledgeOwnProfileBackgroundCropError() {
    if (isOwnProfileCropBusy()) return;
    clearOwnProfileBackgroundCropError();
    setOwnProfileCropPhase('idle');
    ownProfileCropModal?.querySelector('[data-fes-profile-background-crop-pick]')?.focus();
  }

  function clearOwnProfileBackgroundCropError() {
    ownProfileCropModal?.classList.remove('has-error');
  }

  function setOwnProfileCropStatus(text) {
    const status = ownProfileCropModal?.querySelector('[data-fes-profile-background-crop-status]');

    if (!status) return;
    const phase = ownProfileCropModal.dataset.fesCropPhase;

    status.setAttribute('role', phase === 'error' || phase === 'unknown' ? 'alert' : 'status');
    status.textContent = text;
    status.hidden = !text;
  }

  function getOwnProfileUploadHost(profileRoot) {
    const nestedLayer = profileRoot.matches?.(`[${LAYER_ATTRIBUTE}='true']`)
      ? profileRoot
      : profileRoot.querySelector?.(`[${LAYER_ATTRIBUTE}='true']`);
    const actionRoot =
      (nestedLayer instanceof HTMLElement && nestedLayer) ||
      getCurrentProfileBackgroundLayer() ||
      profileRoot;
    // Из ПОМЕЧЕННЫХ видимых хостов берём САМЫЙ ВНУТРЕННИЙ (min area): на
    // вариантах раскладки метка могла встать и на ряд, и на его колонку-предок
    // — document-order find() возвращал ВНЕШНЮЮ, обёртка кнопок уезжала в
    // колонку, а нативный ряд без 3-го ребёнка складывался в столбец
    // (Администратор, 2026-09-10: нативные кнопки сложились стопкой).
    // ФИЛЬТР ПО СОДЕРЖИМОМУ (урок «кнопка в конце страницы»): слепой min-area
    // выбирал случайный мелкий помеченный блок внизу страницы — хост обязан
    // содержать видимый «Редактировать профиль» (edit profile), это признак
    // именно ряда действий на СВОЁМ профиле.
    const markedHosts = Array.from(
      actionRoot.querySelectorAll(`[${AVATAR_ACTIONS_ATTRIBUTE}='true']`)
    ).filter(
      (element) =>
        element instanceof HTMLElement &&
        isVisibleElement(element) &&
        !isProfileAvatarActionPortalSurface(element, actionRoot)
    );
    const actionHosts = markedHosts.filter((element) =>
      hasVisibleProfileEditControlWithin(element)
    );
    const markedHost = (actionHosts.length ? actionHosts : markedHosts).sort(
      (a, b) => area(a) - area(b)
    )[0];

    if (markedHost) return markedHost;

    // FACEIT layout updates sometimes leave actions unmarked on first paint.
    // Recover from edit/share labels or the avatar-card sibling band so the
    // "Загрузить фон" button still mounts on own profiles.
    const textHost = Array.from(actionRoot.querySelectorAll('div')).find(
      (element) =>
        element instanceof HTMLElement &&
        isVisibleElement(element) &&
        isProfileAvatarActionTextSurface(element, actionRoot)
    );

    if (textHost) {
      markProfileAvatarActionSurface(textHost);

      return textHost;
    }

    const avatarCard = actionRoot.querySelector(`[${AVATAR_CARD_ATTRIBUTE}='true']`);

    if (avatarCard?.parentElement instanceof HTMLElement) {
      markAvatarActionSurface(avatarCard);
      const siblingHost = Array.from(
        avatarCard.parentElement.querySelectorAll(`[${AVATAR_ACTIONS_ATTRIBUTE}='true']`)
      ).find((element) => element instanceof HTMLElement && isVisibleElement(element));

      if (siblingHost) return siblingHost;
    }

    return null;
  }

  function drawOwnProfileBackgroundCropGrid(context, canvas, image, crop) {
    const view = getOwnProfileBackgroundImageViewBox(canvas, image);
    const scale = view.width / image.width;
    const cropRect = {
      x: view.x + crop.x * scale,
      y: view.y + crop.y * scale,
      width: crop.width * scale,
      height: crop.height * scale,
    };

    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, view.x, view.y, view.width, view.height);
    context.save();
    context.fillStyle = 'rgba(0, 0, 0, 0.48)';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(
      image,
      crop.x,
      crop.y,
      crop.width,
      crop.height,
      cropRect.x,
      cropRect.y,
      cropRect.width,
      cropRect.height
    );
    context.strokeStyle =
      getComputedStyle(canvas).getPropertyValue('--fes-crop-accent').trim() ||
      DEFAULT_OUTLINE_COLOR;
    context.lineWidth = 2;
    context.strokeRect(cropRect.x + 1, cropRect.y + 1, cropRect.width - 2, cropRect.height - 2);
    context.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    context.lineWidth = 1;
    for (let index = 1; index < 3; index += 1) {
      const x = cropRect.x + (cropRect.width * index) / 3;
      const y = cropRect.y + (cropRect.height * index) / 3;

      context.beginPath();
      context.moveTo(x, cropRect.y);
      context.lineTo(x, cropRect.y + cropRect.height);
      context.moveTo(cropRect.x, y);
      context.lineTo(cropRect.x + cropRect.width, y);
      context.stroke();
    }
    context.restore();
  }

  function getOwnProfileBackgroundImagePoint(canvas, image, event) {
    const view = getOwnProfileBackgroundImageViewBox(canvas, image);
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;

    if (x < view.x || x > view.x + view.width || y < view.y || y > view.y + view.height) {
      return null;
    }

    return {
      x: ((x - view.x) / view.width) * image.width,
      y: ((y - view.y) / view.height) * image.height,
    };
  }

  function getOwnProfileBackgroundCropPointerMode(event) {
    if (!ownProfileCropImage || !ownProfileCrop) return 'move';
    const rect = getOwnProfileBackgroundCropCanvasRect(
      event.currentTarget,
      ownProfileCropImage,
      ownProfileCrop
    );

    if (!rect) return 'move';
    const canvasRect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - canvasRect.left) / canvasRect.width) * event.currentTarget.width;
    const y = ((event.clientY - canvasRect.top) / canvasRect.height) * event.currentTarget.height;
    const nearEdge =
      Math.abs(x - rect.x) <= 10 ||
      Math.abs(x - rect.x - rect.width) <= 10 ||
      Math.abs(y - rect.y) <= 10 ||
      Math.abs(y - rect.y - rect.height) <= 10;

    return nearEdge ? 'resize' : 'move';
  }

  function updateOwnProfileBackgroundCropCursor(event) {
    const canvas = event.currentTarget;

    if (!(canvas instanceof HTMLCanvasElement)) return;
    canvas.style.cursor =
      getOwnProfileBackgroundCropPointerMode(event) === 'resize' ? 'nwse-resize' : 'move';
  }

  function getOwnProfileBackgroundCropCanvasRect(canvas, image, crop) {
    if (!(canvas instanceof HTMLCanvasElement)) return null;
    const view = getOwnProfileBackgroundImageViewBox(canvas, image);
    const scale = view.width / image.width;

    return {
      x: view.x + crop.x * scale,
      y: view.y + crop.y * scale,
      width: crop.width * scale,
      height: crop.height * scale,
    };
  }

  function getOwnProfileBackgroundImageViewBox(canvas, image) {
    const scale = Math.min(canvas.width / image.width, canvas.height / image.height);
    const width = image.width * scale;
    const height = image.height * scale;

    return {
      x: (canvas.width - width) / 2,
      y: (canvas.height - height) / 2,
      width,
      height,
    };
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  async function standardizeOwnProfileBackgroundImage(image, crop) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');

    if (!context) throw new Error('Canvas unavailable');
    // Small crops are upscaled to the 1280×720 minimum; larger crops keep
    // detail up to 1920×1080 on the API's 16:9, 32-pixel width grid.
    canvas.width = clamp(
      Math.floor(Math.min(Math.round(crop.width), PROFILE_BACKGROUND_MAX_WIDTH) / 32) * 32,
      PROFILE_BACKGROUND_STANDARD_WIDTH,
      PROFILE_BACKGROUND_MAX_WIDTH
    );
    canvas.height = (canvas.width * 9) / 16;
    context.drawImage(
      image,
      crop.x,
      crop.y,
      crop.width,
      crop.height,
      0,
      0,
      canvas.width,
      canvas.height
    );
    // Preserve the decoded crop losslessly. The API validates it and performs
    // the single final WebP encoding, avoiding a second lossy compression.
    const blob = await canvasToBlob(canvas, 'image/png');

    if (!blob || blob.size > PROFILE_BACKGROUND_MAX_BYTES)
      throw new Error(
        globalThis.FACEIT_ABSOLUTE.i18n.literal('Не удалось подготовить фон до допустимого размера')
      );

    return blob;
  }

  async function decodeOwnProfileBackgroundImage(file) {
    if ('createImageBitmap' in window) {
      try {
        return await createImageBitmap(file);
      } catch {
        // Fall back to Image below.
      }
    }

    return new Promise((resolve, reject) => {
      const image = new Image();
      const url = URL.createObjectURL(file);

      image.onload = () => {
        URL.revokeObjectURL(url);
        resolve(image);
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(
          new Error(
            globalThis.FACEIT_ABSOLUTE.i18n.literal('Изображение повреждено или не читается')
          )
        );
      };
      image.src = url;
    });
  }

  function getCenteredOwnProfileBackgroundCrop(width, height) {
    const targetRatio = PROFILE_BACKGROUND_STANDARD_WIDTH / PROFILE_BACKGROUND_STANDARD_HEIGHT;
    const sourceRatio = width / height;

    if (sourceRatio > targetRatio) {
      const cropWidth = height * targetRatio;

      return { x: (width - cropWidth) / 2, y: 0, width: cropWidth, height };
    }
    const cropHeight = width / targetRatio;

    return { x: 0, y: (height - cropHeight) / 2, width, height: cropHeight };
  }

  function canvasToBlob(canvas, mimeType, quality) {
    return new Promise((resolve) => {
      canvas.toBlob(resolve, mimeType, quality);
    });
  }

  // History used to get its one full classification only from the no-background
  // shell pass, i.e. only when the image arrived after the first apply; otherwise
  // its sidebar stayed native (activity calendar, description, guest book). Run
  // that same single pass whatever the timing; later history applies stay light.
  function ensureHistoryProfileClassified() {
    if (historyClassifiedPathname === location.pathname && historyClassifiedLayer?.isConnected) {
      return;
    }
    const layer = findProfileBackgroundLayer();

    if (layer) markProfileBackgroundLayers(layer);
  }

  // Activity calendar cells hydrate after the section itself; cells that appear
  // after the section was marked kept FACEIT's native paint next to themed ones.
  function getRecentActivitySurfaces(root) {
    return root ? Array.from(root.querySelectorAll(`[${RECENT_ACTIVITY_ATTRIBUTE}='true']`)) : [];
  }

  function hasUnmarkedRecentActivityCells(root) {
    return getRecentActivitySurfaces(root).some((surface) =>
      Array.from(surface.querySelectorAll('div, span, i, button')).some(
        (element) =>
          !element.hasAttribute(RECENT_ACTIVITY_CELL_ATTRIBUTE) &&
          isRecentActivityCell(element, surface)
      )
    );
  }

  function refreshRecentActivityCalendars(root) {
    if (!hasUnmarkedRecentActivityCells(root)) return;
    for (const surface of getRecentActivitySurfaces(root)) {
      markRecentActivityParts(surface);
      markRecentActivityCells(surface);
    }
  }

  // The single history classification often runs while the sidebar is still
  // hydrating, so avatar card, description and guest-book marks varied per load.
  // Re-run it once per visit after the layer has been quiet for 1.5 s (at most
  // 5 s after the first classification); history applies otherwise stay light.
  function scheduleHistorySettlePass() {
    if (historySettledPathname === location.pathname) return;
    const now = Date.now();
    const pathname = location.pathname;

    if (!historySettleTimer) historySettleDeadline = now + HISTORY_SETTLE_MAX_DELAY_MS;
    clearTimeout(historySettleTimer);
    historySettleTimer = setTimeout(
      () => {
        historySettleTimer = null;
        if (location.pathname !== pathname) return;
        if (globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended()) return;
        if (!profileBackgroundExtensionEnabled) return;
        if (!isProfileHistoryRoute(location.pathname)) return;
        if (historySettledPathname === location.pathname) return;
        historySettledPathname = location.pathname;
        const layer = findProfileBackgroundLayer();

        if (!layer) return;
        // The full pass clears every marker document-wide, including the light
        // path's layer, chrome, info cards, active tab and row results. With an
        // image, re-run the normal apply: it is light now that this visit is
        // classified, and it rebuilds what its mode owns. Without one the shell
        // apply would run its own full passes, so keep this single one.
        markProfileBackgroundLayers(layer);
        if (getActiveProfileBackgroundImage()) {
          applyProfileBackground();
        } else {
          lastProfileLayer = layer;
          lastProfileNickname = getNicknameFromProfileUrl(location.pathname) || '';
        }
        markMatchLinkResultSurfaces();
        scheduleMatchLinkResultMarkPass(true);
      },
      Math.max(0, Math.min(HISTORY_SETTLE_QUIET_MS, historySettleDeadline - now))
    );
  }

  function scheduleHistorySidebarRefresh() {
    if (historySidebarRefreshTimer) return;
    historySidebarRefreshTimer = setTimeout(() => {
      historySidebarRefreshTimer = null;
      if (globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended()) return;
      if (!isProfileHistoryRoute(location.pathname)) return;
      refreshRecentActivityCalendars(getCurrentProfileBackgroundLayer() || lastProfileLayer);
    }, 500);
  }

  function applyPassiveProfileBackground(forceMarkerRepair = false) {
    if (isProfileHistoryRoute(location.pathname)) ensureHistoryProfileClassified();
    // On history keep the layer this visit classified; a fresh passive lookup
    // sometimes moved it to an outer shell, so the final layer varied per load.
    const layer =
      (isProfileHistoryRoute(location.pathname) &&
      historyClassifiedPathname === location.pathname &&
      historyClassifiedLayer?.isConnected &&
      isPassiveProfileMarkerLayer(historyClassifiedLayer)
        ? historyClassifiedLayer
        : null) || findPassiveProfileBackgroundLayer();

    if (!layer) {
      schedulePassiveProfileLayerRetry();

      return;
    }

    passiveLayerRetryCount = 0;
    document.documentElement.classList.add(CLASS_NAME, IMAGE_CLASS_NAME);
    clearStaleProfileBackgroundLayers(layer);
    setProfileBackgroundAttribute(layer, LAYER_ATTRIBUTE);
    lastProfileLayer = layer;
    lastProfileNickname = getNicknameFromProfileUrl(location.pathname) || '';
    ensureProfileBackgroundBackdrop(layer);
    markPassiveProfileChromeSurfaces(layer);
    markPassiveProfileInfoCardSurfaces(layer);

    if (isProfileHistoryRoute(location.pathname)) {
      markActiveProfilePrimaryTab(layer);
      refreshRecentActivityCalendars(layer);
      markMatchLinkResultSurfaces();
      scheduleMatchLinkResultMarkPass(false);

      return;
    }

    repairReusableProfileBackgroundMarkers(layer, forceMarkerRepair);
    applyNativeProfileBackgroundOverrides(layer);
    schedulePassiveProfileHistoryMarkerPass(false);
    scheduleMatchLinkResultMarkPass(true);
  }

  function applyFullscreenProfileBackground(nickname, forceMarkerRepair = false) {
    // Same single history classification as the light path, before the layer is chosen.
    if (isProfileHistoryRoute(location.pathname)) ensureHistoryProfileClassified();
    // Before the lookup reads layout, see addProfileBackgroundRootClasses.
    addProfileBackgroundRootClasses([CLASS_NAME, IMAGE_CLASS_NAME]);
    // Реюз слоя только без критичных пробелов: на медленной холодной загрузке
    // первый find может вернуть PrimaryContent (аватар-сайдбар вне него и ещё
    // не смонтирован) — с pinned-слоем аватар не размечается никогда. При
    // пробеле ищем слой заново: гидратированный DOM даёт оболочку с сайдбаром.
    const reusableLayer = hasReusableProfileBackgroundLayer(nickname) ? lastProfileLayer : null;
    const markerLayer =
      (reusableLayer && !hasCriticalReusableProfileBackgroundMarkerGap(reusableLayer)
        ? reusableLayer
        : null) || findProfileBackgroundLayer();

    clearStaleProfileBackgroundLayers(markerLayer);
    if (!markerLayer) {
      ensureFullscreenProfileBackgroundBackdrop();
      scheduleFullscreenProfileLayerRetry(nickname);
      lastProfileLayer = null;
      lastProfileNickname = nickname;
      scheduleMatchLinkResultMarkPass(true);

      return;
    }
    fullscreenLayerRetryCount = 0;
    setProfileBackgroundAttribute(markerLayer, LAYER_ATTRIBUTE);
    ensureProfileBackgroundBackdrop(markerLayer);
    ensureFullscreenProfileBackgroundBackdrop();
    // On history keep this cheap: heavy repair freezes long match tables.
    if (isProfileHistoryRoute(location.pathname)) {
      markActiveProfilePrimaryTab(markerLayer);
      refreshRecentActivityCalendars(markerLayer);
      lastProfileLayer = markerLayer;
      lastProfileNickname = nickname;
      scheduleMatchLinkResultMarkPass(true);

      return;
    }
    const repaired = repairReusableProfileBackgroundMarkers(markerLayer, forceMarkerRepair);

    applyNativeProfileBackgroundOverrides(markerLayer);
    // Fullscreen never runs a full marking pass. Nav chrome used to be marked
    // only when a no-background shell pass happened to run before the image
    // was known; mark it here so it does not depend on that timing.
    markPassiveProfileChromeSurfaces(markerLayer);
    lastProfileLayer = markerLayer;
    lastProfileNickname = nickname;
    scheduleMatchLinkResultMarkPass(true);
    // A retry deferred by the backoff repaired nothing and must not extend it.
    if (repaired || !hasCriticalReusableProfileBackgroundMarkerGap(markerLayer)) {
      noteProfileMarkerGapAfterFullPass(markerLayer);
    }
    if (hasCriticalReusableProfileBackgroundMarkerGap(markerLayer)) {
      scheduleFullscreenMarkerGapRetry(nickname);
    } else {
      clearTimeout(fullscreenMarkerGapRetryTimer);
      fullscreenMarkerGapRetryTimer = null;
      fullscreenMarkerGapRetryCount = 0;
    }
  }

  // Холодная загрузка: ремонт мог пройти до гидратации FACEIT (аватар-карточка/
  // секции ещё не смонтированы), а мутации к моменту готовности DOM уже
  // закончились — пассивное ожидание не самолечится. Тикаем сами, пока
  // критичные маркеры не появятся (ограниченно).
  function scheduleFullscreenMarkerGapRetry(nickname) {
    if (fullscreenMarkerGapRetryTimer) return;
    if (fullscreenMarkerGapRetryCount >= 8) return;
    fullscreenMarkerGapRetryCount += 1;
    fullscreenMarkerGapRetryTimer = setTimeout(() => {
      fullscreenMarkerGapRetryTimer = null;
      if (!isProfileBackgroundFullscreenActive() || !getActiveProfileBackgroundImage()) {
        fullscreenMarkerGapRetryCount = 0;

        return;
      }
      const routeMode = getProfileBackgroundRouteMode(location.pathname);

      if (routeMode === 'non-player' || isProfileHistoryRoute(location.pathname)) {
        fullscreenMarkerGapRetryCount = 0;

        return;
      }
      const layer = lastProfileLayer;

      if (!layer || layer.isConnected === false) {
        fullscreenMarkerGapRetryCount = 0;

        return;
      }
      if (!hasCriticalReusableProfileBackgroundMarkerGap(layer)) {
        fullscreenMarkerGapRetryCount = 0;

        return;
      }
      applyFullscreenProfileBackground(
        nickname || getNicknameFromProfileUrl(location.pathname) || ''
      );
    }, 1500);
  }

  function scheduleFullscreenProfileLayerRetry(nickname) {
    if (fullscreenLayerRetryTimer) return;
    if (fullscreenLayerRetryCount >= 3) return;
    fullscreenLayerRetryCount += 1;
    fullscreenLayerRetryTimer = setTimeout(() => {
      fullscreenLayerRetryTimer = null;
      if (
        isProfileBackgroundFullscreenActive() &&
        getActiveProfileBackgroundImage() &&
        getProfileBackgroundRouteMode(location.pathname) !== 'non-player'
      ) {
        applyFullscreenProfileBackground(
          nickname || getNicknameFromProfileUrl(location.pathname) || ''
        );
      }
    }, 800);
  }

  function scheduleNoBackgroundProfileShellRetry(nickname) {
    if (noBackgroundShellRetryTimer) return;
    if (noBackgroundShellRetryCount >= 3) return;
    noBackgroundShellRetryCount += 1;
    noBackgroundShellRetryTimer = setTimeout(() => {
      noBackgroundShellRetryTimer = null;
      if (!profileBackgroundExtensionEnabled || getActiveProfileBackgroundImage()) return;
      const routeMode = getProfileBackgroundRouteMode(location.pathname);
      const nextNickname = nickname || getNicknameFromProfileUrl(location.pathname) || '';

      if (routeMode === 'non-player') return;
      applyProfileBackgroundShell(nextNickname, () =>
        ensureOwnProfileBackgroundUploadButton(routeMode, nextNickname)
      );
    }, 800);
  }

  function resetMissingLayerRetry() {
    clearTimeout(missingLayerRetryTimer);
    missingLayerRetryTimer = null;
    missingLayerRetryCount = 0;
  }

  function scheduleMissingLayerRetry() {
    if (missingLayerRetryTimer) return true;
    if (missingLayerRetryCount >= 3) return false;
    missingLayerRetryCount += 1;
    missingLayerRetryTimer = setTimeout(() => {
      missingLayerRetryTimer = null;
      applyProfileBackground();
    }, 800);

    return true;
  }

  function schedulePassiveProfileLayerRetry() {
    if (passiveLayerRetryTimer) return;
    if (passiveLayerRetryCount >= 3) return;
    passiveLayerRetryCount += 1;
    passiveLayerRetryTimer = setTimeout(() => {
      passiveLayerRetryTimer = null;
      if (getProfileBackgroundRouteMode(location.pathname) === 'profile-passive-subroute') {
        applyPassiveProfileBackground();
      }
    }, 800);
  }

  function schedulePassiveProfileHistoryMarkerPass(includeHistory = true) {
    if (getProfileBackgroundRouteMode(location.pathname) !== 'profile-passive-subroute') return;
    if (passiveHistoryMarkerTimer) return;
    const pathname = location.pathname;

    passiveHistoryMarkerTimer = setTimeout(() => {
      passiveHistoryMarkerTimer = null;
      if (location.pathname !== pathname) return;
      if (getProfileBackgroundRouteMode(location.pathname) !== 'profile-passive-subroute') return;

      // History: only mark match rows. Full repair/sidebar scans are too heavy
      // for a long scrollable table and caused multi-second freezes.
      if (isProfileHistoryRoute(location.pathname)) {
        markMatchLinkResultSurfaces();
        scheduleMatchLinkResultMarkPass(false);

        return;
      }

      if (isProfileBackgroundFullscreenActive()) {
        applyFullscreenProfileBackground(getNicknameFromProfileUrl(location.pathname) || '');

        return;
      }
      const layer = getCurrentProfileBackgroundLayer() || findPassiveProfileBackgroundLayer();

      if (!layer) return;
      markPassiveProfileChromeSurfaces(layer);
      markPassiveProfileInfoCardSurfaces(layer);
      if (!includeHistory) return;
      repairReusableProfileBackgroundMarkers(layer);
      applyNativeProfileBackgroundOverrides(layer);
    }, 600);
  }

  /**
   * Lightweight win/loss marks for MatchLink rows on overview (Недавние матчи)
   * and history. Skips already-marked rows; does not re-scan on every mutation.
   *
   * @param {boolean} [force] Request an earlier pass without postponing pending work.
   */
  function scheduleMatchLinkResultMarkPass(force = false) {
    if (
      !profileBackgroundExtensionEnabled ||
      globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended()
    ) {
      cancelMatchLinkResultMarkPass();

      return;
    }
    // Keep marker navigation separate so it cannot consume a pending background route change.
    if (location.pathname !== lastProfileMarkerPathname) {
      cancelMatchLinkResultMarkPass();
      lastProfileMarkerPathname = location.pathname;
      historyMatchMarkStableAt = 0;
      historyMatchMarkRetryCount = 0;
      lastHistoryMatchMarkAt = 0;
      force = true;
    }

    const routeMode = getProfileBackgroundRouteMode(location.pathname);
    const onHistory = isProfileHistoryRoute(location.pathname);
    const onOverview = routeMode === 'profile-surface';

    if (!onHistory && !onOverview) {
      cancelMatchLinkResultMarkPass();

      return;
    }
    const hasUnmarkedMatchRows = hasUnmarkedMatchLinkResultSurface();

    // History stays quiet once its rows are marked.
    if (
      !force &&
      historyMatchMarkStableAt &&
      Date.now() - historyMatchMarkStableAt < 8000 &&
      !hasUnmarkedMatchRows
    ) {
      return;
    }
    if (!force && Date.now() - lastHistoryMatchMarkAt < 900 && !hasUnmarkedMatchRows) return;
    queueMatchLinkResultMarkPass(force ? 100 : 700);
  }

  function cancelMatchLinkResultMarkPass() {
    clearTimeout(historyMatchLateMountTimer);
    historyMatchLateMountTimer = null;
    historyMatchGlassDirty = false;
    clearTimeout(historyMatchMarkRetryTimer);
    historyMatchMarkRetryTimer = null;
    historyMatchMarkDeadline = 0;
    historyMatchMarkRows = null;
    historyMatchMarkRowIndex = 0;
    historyMatchMarkRetryCount = 0;
    historyMatchMarkStableAt = 0;
  }

  function queueMatchLinkResultMarkPass(delay) {
    const deadline = Date.now() + delay;

    if (historyMatchMarkRetryTimer && historyMatchMarkDeadline <= deadline) return;
    clearTimeout(historyMatchMarkRetryTimer);
    historyMatchMarkDeadline = deadline;
    const pathname = location.pathname;

    historyMatchMarkRetryTimer = setTimeout(() => {
      historyMatchMarkRetryTimer = null;
      historyMatchMarkDeadline = 0;
      if (
        !profileBackgroundExtensionEnabled ||
        globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended() ||
        location.pathname !== pathname
      ) {
        cancelMatchLinkResultMarkPass();

        return;
      }
      lastHistoryMatchMarkAt = Date.now();
      if (typeof globalThis.__fesIgnoreProfileMutationsUntil === 'function') {
        globalThis.__fesIgnoreProfileMutationsUntil(Date.now() + 400);
      }
      markMatchLinkResultSurfaces();
      // Finish this snapshot in bounded slices, including unreadable rows.
      if (historyMatchMarkRows) {
        queueMatchLinkResultMarkPass(100);

        return;
      }
      const stillUnmarked = hasUnmarkedMatchLinkResultSurface();

      // Retry late result text a finite number of times, not once per batch.
      if (stillUnmarked && historyMatchMarkRetryCount < 3) {
        historyMatchMarkRetryCount += 1;
        queueMatchLinkResultMarkPass(800);

        return;
      }
      historyMatchMarkRetryCount = 0;
      if (!stillUnmarked) historyMatchMarkStableAt = Date.now();
    }, delay);
  }

  function scheduleProfileSurfaceMarkerRepair(layer, attempt = 0) {
    if (profileSurfaceRepairTimer) return;
    profileSurfaceRepairTimer = setTimeout(() => {
      profileSurfaceRepairTimer = null;
      if (getProfileBackgroundRouteMode(location.pathname) !== 'profile-surface') return;
      if (!layer || layer.isConnected === false || !isProfileBackgroundLayer(layer)) {
        forceNextProfileSurfaceScan = true;
        scheduleProfileBackgroundApply();

        return;
      }
      setProfileBackgroundAttribute(layer, LAYER_ATTRIBUTE);
      ensureProfileBackgroundBackdrop(layer);
      repairReusableProfileBackgroundMarkers(layer);
      // Retry only until the geometry-owning avatar/action band is committed.
      // Optional late sections wake their own bounded repair from real DOM
      // candidates and must not keep moving the already-stable profile layout.
      if (attempt < 5 && hasCriticalReusableProfileBackgroundMarkerGap(layer)) {
        scheduleProfileSurfaceMarkerRepair(layer, attempt + 1);
      }
    }, 1400);
  }

  function findMatchHistoryTableSurfaces() {
    const routeMode = getProfileBackgroundRouteMode(location.pathname);

    if (!isProfileHistoryRoute(location.pathname) && routeMode !== 'profile-surface') {
      return { header: null, shell: null };
    }
    const table = document.querySelector('[class*="MatchTable-sc-"]');

    return {
      header: table?.querySelector('[class*="MatchTableHeaderRow-sc-"]') || null,
      shell: table?.parentElement || null,
    };
  }

  function hasCurrentMatchHistoryTableSurfaces() {
    const { header, shell } = findMatchHistoryTableSurfaces();

    return Boolean(
      shell?.getAttribute(RECENT_MATCHES_ATTRIBUTE) === 'true' &&
      header?.getAttribute(MATCH_HISTORY_HEADER_ATTRIBUTE) === 'true'
    );
  }

  function markMatchHistoryTableSurfaces() {
    const { header, shell } = findMatchHistoryTableSurfaces();
    const targets = new Set([header, shell].filter(Boolean));
    let changed = 0;

    for (const element of document.querySelectorAll(
      `[${RECENT_MATCHES_ATTRIBUTE}='true'], [${MATCH_HISTORY_HEADER_ATTRIBUTE}='true']`
    )) {
      if (targets.has(element)) continue;
      if (element.hasAttribute(RECENT_MATCHES_ATTRIBUTE)) {
        removeProfileBackgroundAttribute(element, RECENT_MATCHES_ATTRIBUTE);
        changed += 1;
      }
      if (element.hasAttribute(MATCH_HISTORY_HEADER_ATTRIBUTE)) {
        removeProfileBackgroundAttribute(element, MATCH_HISTORY_HEADER_ATTRIBUTE);
        changed += 1;
      }
    }

    if (shell) {
      removeProfileBackgroundAttribute(shell, WRAPPER_ATTRIBUTE);
      removeProfileBackgroundAttribute(shell, CARD_ATTRIBUTE);
      if (shell.getAttribute(RECENT_MATCHES_ATTRIBUTE) !== 'true') {
        setProfileBackgroundAttribute(shell, RECENT_MATCHES_ATTRIBUTE);
        changed += 1;
      }
    }
    if (header) {
      removeProfileBackgroundAttribute(header, WRAPPER_ATTRIBUTE);
      removeProfileBackgroundAttribute(header, CARD_ATTRIBUTE);
      header.removeAttribute(MATCH_HISTORY_RESULT_ATTRIBUTE);
      if (header.getAttribute(MATCH_HISTORY_HEADER_ATTRIBUTE) !== 'true') {
        setProfileBackgroundAttribute(header, MATCH_HISTORY_HEADER_ATTRIBUTE);
        changed += 1;
      }
    }

    return changed;
  }

  function markMatchLinkResultSurfaces() {
    if (
      !profileBackgroundExtensionEnabled ||
      globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended()
    ) {
      cancelMatchLinkResultMarkPass();

      return 0;
    }
    const routeMode = getProfileBackgroundRouteMode(location.pathname);

    if (!isProfileHistoryRoute(location.pathname) && routeMode !== 'profile-surface') {
      cancelMatchLinkResultMarkPass();

      return 0;
    }
    if (location.pathname !== lastProfileMarkerPathname) {
      cancelMatchLinkResultMarkPass();
      lastProfileMarkerPathname = location.pathname;
    }
    const tableSurfaceChanges = markMatchHistoryTableSurfaces();

    // Prefer unmarked links only — scrolling history reuses many already-marked rows.
    if (!historyMatchMarkRows) {
      historyMatchMarkRows = document.querySelectorAll(
        `a[class*="MatchLink-sc-"]:not([${MATCH_HISTORY_RESULT_ATTRIBUTE}="win"]):not([${MATCH_HISTORY_RESULT_ATTRIBUTE}="loss"])`
      );
      historyMatchMarkRowIndex = 0;
    }
    const unmarked = [];
    const end = Math.min(historyMatchMarkRowIndex + 60, historyMatchMarkRows.length);

    while (historyMatchMarkRowIndex < end) {
      unmarked.push(historyMatchMarkRows[historyMatchMarkRowIndex++]);
    }
    if (historyMatchMarkRowIndex >= historyMatchMarkRows.length) {
      historyMatchMarkRows = null;
      historyMatchMarkRowIndex = 0;
    }

    const changed = tableSurfaceChanges + (unmarked.length ? markMatchLinkRows(unmarked) : 0);

    // Result markers can arrive after the first background/glass pass.
    // Refresh the existing decoration once their native cells become eligible.
    historyMatchGlassDirty ||= changed > 0;
    if (!historyMatchMarkRows && historyMatchGlassDirty) {
      historyMatchGlassDirty = false;
      applyMeasuredProfileGlass();
    }

    return changed;
  }

  function markMatchLinkRows(rows) {
    if (
      !profileBackgroundExtensionEnabled ||
      globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended()
    )
      return 0;
    let changed = 0;

    for (const row of rows) {
      if (!(row instanceof HTMLElement) || row.isConnected === false) continue;
      const prev = row.getAttribute(MATCH_HISTORY_RESULT_ATTRIBUTE);

      // Skip expensive token scan when already marked.
      if (prev === 'win' || prev === 'loss') continue;
      const result = getMatchHistoryResult(row);

      if (!result || result === prev) continue;
      setProfileBackgroundAttribute(row, MATCH_HISTORY_RESULT_ATTRIBUTE, result);
      matchResultRowText.set(row, getMatchResultRowSource(row));
      if (row.hasAttribute(CARD_ATTRIBUTE)) {
        removeProfileBackgroundAttribute(row, CARD_ATTRIBUTE);
      }
      changed += 1;
    }

    return changed;
  }

  // Reads no layout, so a caller can still write before its first read.
  function hasMarkedProfileBackgroundShell(nickname) {
    const layer = findReusableProfileBackgroundLayer(nickname);

    return Boolean(
      layer &&
      lastProfileNickname === nickname &&
      layer.getAttribute(LAYER_ATTRIBUTE) === 'true' &&
      hasReusableProfileBackgroundMarkers(layer)
    );
  }

  function hasReusableProfileBackgroundShell(nickname) {
    return hasMarkedProfileBackgroundShell(nickname) && isVisibleElement(lastProfileLayer);
  }

  function hasReusableProfileBackgroundLayer(nickname) {
    return (
      lastProfileLayer &&
      lastProfileLayer.isConnected !== false &&
      lastProfileNickname === nickname &&
      document.querySelector(`[${BACKDROP_ATTRIBUTE}]`) &&
      hasReusableProfileBackgroundMarkers(lastProfileLayer)
    );
  }

  function hasReusableProfileBackgroundMarkers(layer) {
    return Boolean(
      layer.querySelector(
        `[${WRAPPER_ATTRIBUTE}], [${CARD_ATTRIBUTE}], [${AVATAR_CARD_ATTRIBUTE}], [${AVATAR_ACTIONS_ATTRIBUTE}], [${BEST_MOMENTS_ATTRIBUTE}]`
      )
    );
  }

  function repairReusableProfileBackgroundMarkers(layer, force = false) {
    if (!layer) return false;
    clearMisclassifiedProfileLayoutShells();
    clearInvalidProfileAvatarActionSurfaceMarks(layer);
    clearMisclassifiedBestMomentsMarks(layer);
    markProfileEloAreaGradients(layer);
    const needsRepair = needsReusableProfileBackgroundMarkerRepair(layer);

    if (!force && !needsRepair) return false;
    markAvatarActionSurfaces(layer);
    markAvatarCardSurfaces(layer);
    markProfileSidebarSections(layer);
    markNativeProfileBackgroundWrappers(layer);
    applyNativeProfileBackgroundOverrides(layer);
    ensureOwnProfileBackgroundUploadButton(
      getProfileBackgroundRouteMode(location.pathname),
      getNicknameFromProfileUrl(location.pathname) || lastProfileNickname || ''
    );
    // markProfileSidebarSections already ran game-history, description and divider passes;
    // re-run avatar-card recovery in case ensureOwnProfileBackgroundUploadButton marked actions.
    forceMarkAvatarCardFromActions(layer);
    // Cells of an already marked calendar are refreshed directly: the section
    // scan skips a calendar that outgrew its size bounds, which would otherwise
    // keep the repair need open forever.
    refreshRecentActivityCalendars(layer);

    return true;
  }

  function needsReusableProfileBackgroundMarkerRepair(layer) {
    return needsNonMatchReusableProfileBackgroundMarkerRepair(layer);
  }

  function needsNonMatchReusableProfileBackgroundMarkerRepair(layer) {
    return (
      getMisclassifiedProfileLayoutShells().length > 0 ||
      hasActionableProfileMarkerGap(layer) ||
      hasUnmarkedProfileSidebarSectionSurface(layer) ||
      hasUnmarkedBestMomentsGrid(layer) ||
      hasUnmarkedSeasonRecapPromoSurface(layer) ||
      hasMisclassifiedNativeSeason8Surface(layer) ||
      hasUnmarkedCurrentSeasonCard(layer) ||
      hasUnmarkedTeamCardSection(layer) ||
      hasUnmarkedRecentActivityCells(layer)
    );
  }

  function hasUnmarkedProfileSidebarSectionSurface(layer) {
    if (
      getNativeGuestBookProfileSections(layer).some(
        (section) => section.getAttribute(GUEST_BOOK_ATTRIBUTE) !== 'true'
      )
    ) {
      return true;
    }
    const missingDescription = !hasCoreProfileDescriptionMark(layer);
    const missingRecentActivity = !layer.querySelector(`[${RECENT_ACTIVITY_ATTRIBUTE}='true']`);
    const missingGameHistory = !layer.querySelector(`[${GAME_HISTORY_ATTRIBUTE}='true']`);
    const missingGuestBook = !layer.querySelector(`[${GUEST_BOOK_ATTRIBUTE}='true']`);

    if (!missingDescription && !missingRecentActivity && !missingGameHistory && !missingGuestBook) {
      return false;
    }

    return Array.from(layer.querySelectorAll('div, section, article, aside')).some((section) => {
      const rect = section.getBoundingClientRect();

      if (rect.width < 160 || rect.width > 420 || rect.height < 40) {
        return false;
      }
      const fitsSidebarCard = rect.height <= 520;
      const fitsGuestBook = missingGuestBook && rect.width >= 200 && rect.height >= 100;

      if (!fitsSidebarCard && !fitsGuestBook) {
        return false;
      }
      const text = normalizeProfileCardText(section.textContent || '');

      if (fitsGuestBook && isGuestBookProfileSection(text, rect)) return true;

      if (!fitsSidebarCard) {
        return false;
      }

      if (hasBoundedPhrase(text, 'участник с') || hasBoundedPhrase(text, 'member since')) {
        if (!missingDescription || isMixedSidebarDescriptionShell(text)) return false;
        const descriptionSurface = findProfileDescriptionSurface(section, layer);
        const surfaceText = normalizeProfileCardText(descriptionSurface.textContent || '');

        return !isMixedSidebarDescriptionShell(surfaceText);
      }
      if (
        missingRecentActivity &&
        (hasBoundedPhrase(text, 'недавняя активность') ||
          hasBoundedPhrase(text, 'recent activity')) &&
        rect.height <= 360
      ) {
        return true;
      }
      if (
        missingGameHistory &&
        (hasBoundedPhrase(text, 'история игр') ||
          hasBoundedPhrase(text, 'game history') ||
          hasBoundedPhrase(text, 'games histories')) &&
        rect.height >= 80 &&
        rect.height <= 420 &&
        (hasBoundedPhrase(text, 'cs2') ||
          hasBoundedPhrase(text, 'cs go') ||
          hasBoundedPhrase(text, 'cs:go') ||
          hasBoundedPhrase(text, 'csgo') ||
          hasBoundedPhrase(text, 'матч'))
      ) {
        return true;
      }

      return false;
    });
  }

  function hasCoreProfileDescriptionMark(layer) {
    return Array.from(layer.querySelectorAll(`[${PROFILE_DESCRIPTION_ATTRIBUTE}='true']`)).some(
      (element) => {
        const text = normalizeProfileCardText(element.textContent || '');

        return hasBoundedPhrase(text, 'участник с') || hasBoundedPhrase(text, 'member since');
      }
    );
  }

  // Mutation-driven passes treat a gap the last full pass on this layer left
  // open as settled until its backoff expires (1, 2, 4, 8, 16 s, then only new
  // evidence: route change, forced scan, new layer or avatar-action remount).
  // Without this every page mutation re-ran a 0.5-1 s full marking pass when
  // the viewer has no avatar action buttons.
  function hasActionableProfileMarkerGap(layer) {
    if (!hasCriticalReusableProfileBackgroundMarkerGap(layer)) return false;

    return layer !== unresolvedMarkerGapLayer || Date.now() >= unresolvedMarkerGapRetryAt;
  }

  function noteProfileMarkerGapAfterFullPass(layer) {
    if (!layer || !hasCriticalReusableProfileBackgroundMarkerGap(layer)) {
      resetUnresolvedProfileMarkerGap();

      return;
    }
    unresolvedMarkerGapDelay =
      layer === unresolvedMarkerGapLayer
        ? unresolvedMarkerGapDelay * 2
        : UNRESOLVED_MARKER_GAP_INITIAL_DELAY_MS;
    unresolvedMarkerGapLayer = layer;
    unresolvedMarkerGapRetryAt =
      unresolvedMarkerGapDelay > UNRESOLVED_MARKER_GAP_MAX_DELAY_MS
        ? Infinity
        : Date.now() + unresolvedMarkerGapDelay;
  }

  // An apply deferred by the backoff would otherwise be lost when it carried
  // the last hydration mutation; wake once at expiry while the gap is open.
  function scheduleUnresolvedProfileMarkerGapRetry() {
    const delay = unresolvedMarkerGapRetryAt - Date.now();

    if (
      unresolvedMarkerGapTimer ||
      !unresolvedMarkerGapLayer ||
      !Number.isFinite(delay) ||
      delay <= 0 ||
      !hasCriticalReusableProfileBackgroundMarkerGap(unresolvedMarkerGapLayer)
    ) {
      return;
    }
    unresolvedMarkerGapTimer = setTimeout(() => {
      unresolvedMarkerGapTimer = null;
      scheduleProfileBackgroundApply();
    }, delay);
  }

  function resetUnresolvedProfileMarkerGap() {
    clearTimeout(unresolvedMarkerGapTimer);
    unresolvedMarkerGapTimer = null;
    unresolvedMarkerGapLayer = null;
    unresolvedMarkerGapRetryAt = 0;
    unresolvedMarkerGapDelay = 0;
  }

  function hasCriticalReusableProfileBackgroundMarkerGap(layer) {
    return (
      !layer.querySelector(`[${AVATAR_CARD_ATTRIBUTE}='true']`) ||
      !layer.querySelector(`[${AVATAR_ACTIONS_ATTRIBUTE}='true']`) ||
      hasCriticalOwnProfileBackgroundUploadGap(layer)
    );
  }

  function hasCriticalOwnProfileBackgroundUploadGap(layer) {
    const nickname = getNicknameFromProfileUrl(location.pathname) || '';

    if (profileButtonsHidden || !nickname || !isOwnProfileNickname(nickname)) return false;
    const actionHost = Array.from(
      layer.querySelectorAll(`[${AVATAR_ACTIONS_ATTRIBUTE}='true']`)
    ).find(
      (element) =>
        element instanceof HTMLElement &&
        isVisibleElement(element) &&
        !isProfileAvatarActionPortalSurface(element, layer)
    );
    const upload = document.querySelector(`[${OWN_UPLOAD_BUTTON_ATTRIBUTE}]`);

    return !actionHost || upload?.parentElement !== actionHost;
  }

  function markPassiveProfileInfoCardSurfaces(layer) {
    const cards = Array.from(layer.querySelectorAll('div, section, article, aside')).filter(
      (element) => isPassiveProfileInfoCardSurface(element, layer)
    );

    for (const card of cards.slice(0, MAX_MARKED_SURFACES)) {
      removeProfileBackgroundAttribute(card, WRAPPER_ATTRIBUTE);
      setProfileBackgroundAttribute(card, CARD_ATTRIBUTE);
    }
  }

  function markPassiveProfileChromeSurfaces(layer) {
    const chromeSurfaces = Array.from(layer.querySelectorAll('div, nav, section')).filter(
      isPassiveProfileChromeSurface
    );

    for (const surface of chromeSurfaces.slice(0, 8)) {
      removeProfileBackgroundAttribute(surface, WRAPPER_ATTRIBUTE);
      removeProfileBackgroundAttribute(surface, CARD_ATTRIBUTE);
      setProfileBackgroundAttribute(surface, CHROME_ATTRIBUTE);
    }
  }

  function markNativeProfileBackgroundWrappers(layer) {
    const layerArea = area(layer);

    // Сначала снимаем ВСЕ устоявшиеся season-strip маркеры — документо-широко:
    // после same-route remount слой может лежать ВНУТРИ бывшего shell, и
    // layer-скоуп не увидит ложный маркер на внешнем Content/MainContent.
    for (const stale of document.querySelectorAll(`[${SEASON_STRIP_ATTRIBUTE}='true']`)) {
      removeProfileBackgroundAttribute(stale, SEASON_STRIP_ATTRIBUTE);
    }

    const wrappers = Array.from(layer.querySelectorAll('div, section, article, aside')).filter(
      (element) =>
        isNativeProfileBackgroundWrapper(element) ||
        isClassStableProfileWrapperSurface(element, layerArea)
    );

    for (const wrapper of wrappers.slice(0, MAX_WRAPPER_SURFACES)) {
      setProfileBackgroundAttribute(wrapper, WRAPPER_ATTRIBUTE);
      removeProfileBackgroundAttribute(wrapper, CARD_ATTRIBUTE);
      wrapper.removeAttribute(MATCH_HISTORY_RESULT_ATTRIBUTE);
      if (isSeasonStripSurface(wrapper, layer))
        setProfileBackgroundAttribute(wrapper, SEASON_STRIP_ATTRIBUTE);
    }

    markSeasonChromeSurfaces(layer);
    markTeamCardSurfaces(layer);
  }

  // Узкий классификатор season-strip поверхности. descendant-wide textContent
  // тут запрещён: широкие Content/MainContent shells наследуют текст вложенного
  // Season 8 блока и получали magenta-рамку на всю страницу. Разрешаем только
  // собственный текст элемента (или его кратчайшей прямой подписи) + строгие
  // геометрические пределы полосы.
  function isSeasonStripSurface(element, layer) {
    if (!(element instanceof HTMLElement) || element === layer) return false;

    const rect = element.getBoundingClientRect();

    if (rect.width < 160 || rect.width > 520 || rect.height < 28 || rect.height > 200) {
      return false;
    }
    if (area(element) > area(layer) * 0.08) return false;

    // Внешние shells (Content/MainContent/body/canvas/profile-layer) и любые
    // контейнеры размером с layer целиком — явное отклонение.
    if (rect.width >= layer.getBoundingClientRect().width * 0.9) return false;
    if (element.hasAttribute(LAYER_ATTRIBUTE)) return false;

    const ownText = normalizeProfileCardText(element.textContent || '');

    // Собственный (не унаследованный) заголовок Season 8: текст помещается в
    // краткой прямой подписи — сам элемент или один ближайший child-заголовок.
    if (hasBoundedPhrase(ownText, 'season 8')) {
      // Проверяем, что «season 8» действительно в прямой подписи, а не в
      // глубоко вложенном контенте: собственный текст без потомков-карточек.
      for (const child of element.querySelectorAll('*')) {
        if (child.children.length === 0) continue;
        const childText = normalizeProfileCardText(child.textContent || '');

        if (
          childText.length > 0 &&
          !hasBoundedPhrase(childText, 'season 8') &&
          child.getBoundingClientRect().height > rect.height * 0.5
        ) {
          // Большой потомок без season-текста = strip только «носит» заголовок
          // рядом с чужим контентом — недостаточно структурной связи.
          return false;
        }
      }

      return true;
    }

    return false;
  }

  function markSeasonChromeSurfaces(layer) {
    const marked = new Set();

    // 1) Explicit placement/calibration card by title text (smallest matching shell).
    const placement = Array.from(layer.querySelectorAll('div, section, article'))
      .filter((element) => isSeasonChromeSurface(element, layer))
      .sort((a, b) => area(a) - area(b));

    if (placement[0]) {
      setProfileBackgroundAttribute(placement[0], SEASON_CHROME_ATTRIBUTE);
      marked.add(placement[0]);
    }

    // 2) Dark-bordered siblings of GraphDivider (same parent stack as Season 8/9).
    for (const divider of layer.querySelectorAll('[class*="GraphDivider"]')) {
      const parent = divider.parentElement;

      if (!parent || !layer.contains(parent)) continue;

      for (const child of Array.from(parent.children)) {
        if (!(child instanceof HTMLElement) || marked.has(child)) continue;
        if (child === divider) continue;
        if (!isDarkBorderedSeasonPanel(child)) continue;
        setProfileBackgroundAttribute(child, SEASON_CHROME_ATTRIBUTE);
        marked.add(child);
      }
    }

    // 3) Season 9 / current-season native card shells (black frame under rank block).
    for (const card of layer.querySelectorAll(CURRENT_SEASON_CARD_SELECTOR)) {
      if (marked.has(card) || !isCurrentSeasonCardSurface(card)) continue;
      setProfileBackgroundAttribute(card, SEASON_CHROME_ATTRIBUTE);
      marked.add(card);
    }

    for (const element of layer.querySelectorAll(`[${SEASON_CHROME_ATTRIBUTE}='true']`)) {
      if (!marked.has(element)) {
        removeProfileBackgroundAttribute(element, SEASON_CHROME_ATTRIBUTE);
      }
    }
  }

  function isDarkBorderedSeasonPanel(element) {
    const rect = element.getBoundingClientRect();

    if (rect.width < 480 || rect.width > 1400 || rect.height < 50 || rect.height > 280) {
      return false;
    }

    const style = globalThis.getComputedStyle?.(element);
    const borderWidth = Number.parseFloat(style?.borderTopWidth || '0');

    if (!(borderWidth > 0)) return false;

    const borderColor = String(style?.borderTopColor || '');

    // Native FACEIT dark frame rgb(36,36,36) and near-blacks.
    return /rgb\(\s*(0|1\d|2\d|3[0-6])\s*,\s*(0|1\d|2\d|3[0-6])\s*,\s*(0|1\d|2\d|3[0-6])/i.test(
      borderColor
    );
  }

  function isCurrentSeasonCardSurface(card) {
    if (!(card instanceof HTMLElement)) return false;
    const rect = card.getBoundingClientRect();

    if (rect.width < 480 || rect.width > 1400 || rect.height < 50 || rect.height > 320)
      return false;
    const text = normalizeProfileCardText(card.textContent || '');

    return (
      hasBoundedPhrase(text, 'season') ||
      hasBoundedPhrase(text, 'сезон') ||
      hasBoundedPhrase(text, 'без ранга') ||
      hasBoundedPhrase(text, 'нет ранга') ||
      hasBoundedPhrase(text, 'no rank')
    );
  }

  // The current-season card hydrates late. A full pass that ran before it
  // filled in picked the wrong wrapper/card surfaces around it, and repair
  // never revisits that choice, so an unmarked hydrated card means the layer's
  // classification is stale. Any overrides run marks the card, ending the state.
  function hasUnmarkedCurrentSeasonCard(layer) {
    return Array.from(layer.querySelectorAll(CURRENT_SEASON_CARD_SELECTOR)).some(
      (card) => !card.hasAttribute(SEASON_CHROME_ATTRIBUTE) && isCurrentSeasonCardSurface(card)
    );
  }

  function isSeasonChromeSurface(element, layer) {
    if (!(element instanceof HTMLElement) || element === layer) return false;
    if (element.hasAttribute(SEASON_STRIP_ATTRIBUTE) || element.hasAttribute(WRAPPER_ATTRIBUTE)) {
      return false;
    }

    const rect = element.getBoundingClientRect();

    if (rect.width < 480 || rect.width > 1400 || rect.height < 60 || rect.height > 280) {
      return false;
    }

    const text = normalizeProfileCardText(element.textContent || '');

    // Avoid marking huge shells that only mention season 9 in nested results.
    if (
      hasBoundedPhrase(text, 'недавние результаты') ||
      hasBoundedPhrase(text, 'recent results') ||
      hasBoundedPhrase(text, 'недавние матчи') ||
      hasBoundedPhrase(text, 'recent matches')
    ) {
      return false;
    }

    return (
      hasBoundedPhrase(text, 'калибровочные') ||
      hasBoundedPhrase(text, 'placement matches') ||
      hasBoundedPhrase(text, 'placement') ||
      /LastSeasonCard/i.test(String(element.className || ''))
    );
  }

  function isProfileLayoutShell(element) {
    const layoutClass = /(?:MainContent|PrimaryContent|MainSection)-sc-/;

    // Layout columns inherit panel headings while FACEIT hydrates their children.
    // They must never become painted panels, even when initially short enough.
    return (
      layoutClass.test(String(element.className || '')) ||
      Array.from(element.children || []).some((child) =>
        layoutClass.test(String(child.className || ''))
      )
    );
  }

  function getMisclassifiedProfileLayoutShells() {
    return Array.from(
      document.querySelectorAll(`[${WRAPPER_ATTRIBUTE}], [${CARD_ATTRIBUTE}]`)
    ).filter(isProfileLayoutShell);
  }

  function clearMisclassifiedProfileLayoutShells() {
    for (const element of getMisclassifiedProfileLayoutShells()) {
      removeProfileBackgroundAttribute(element, WRAPPER_ATTRIBUTE);
      removeProfileBackgroundAttribute(element, CARD_ATTRIBUTE);
    }
  }

  function isClassStableProfileWrapperSurface(element, layerArea) {
    if (isProfileLayoutShell(element)) return false;
    const rect = element.getBoundingClientRect();

    if (rect.width < 480 || rect.height < 80 || area(element) > layerArea * 0.4) return false;

    return hasSeason8ProfileText(element) || hasRussianRecentResultsText(element);
  }

  // Карточка команды в основной колонке («DINERO LFO … 6 Участников» + правая
  // половина с итогом лиги): нативный сплошной #121212 и белая 5% рамка
  // читаются чёрной плашкой на фоновом фото (Администратор, 2026-09-10,
  // neiter). Классификатор структурный — FACEIT ротирует class-хэши
  // (SectionContainer-7261c825 / CardContainer-aa422016), а ссылки
  // /teams/ и /league|championship|tournament/ и подпись состава стабильны.
  function markTeamCardSurfaces(layer) {
    const marked = new Set();

    for (const element of layer.querySelectorAll('div, section')) {
      if (!isTeamCardSectionSurface(element, layer)) continue;
      setProfileBackgroundAttribute(element, TEAM_SECTION_ATTRIBUTE);
      marked.add(element);

      // Половины — прямые дети ссылок команды/лиги внутри секции: структурный
      // якорь стабильнее проверки computed-стилей (после нашей же покраски
      // классификация по «нативной заливке» начинает мигать).
      for (const card of element.querySelectorAll(
        "a[href*='/teams/'] > div, a[href*='/league/'] > div, a[href*='/championship'] > div, a[href*='/tournament'] > div"
      )) {
        if (!isTeamCardSurface(card)) continue;
        setProfileBackgroundAttribute(card, TEAM_CARD_ATTRIBUTE);
        marked.add(card);
      }
    }

    for (const element of layer.querySelectorAll(
      `[${TEAM_SECTION_ATTRIBUTE}='true'], [${TEAM_CARD_ATTRIBUTE}='true']`
    )) {
      if (!marked.has(element)) {
        removeProfileBackgroundAttribute(element, TEAM_SECTION_ATTRIBUTE);
        removeProfileBackgroundAttribute(element, TEAM_CARD_ATTRIBUTE);
      }
    }
  }

  // The team card hydrates after an SPA profile switch, once the full pass has
  // finished. Report it so the mutation-driven repair marks it instead of
  // leaving FACEIT's native section frame around both halves.
  function hasUnmarkedTeamCardSection(layer) {
    for (const link of layer.querySelectorAll("a[href*='/teams/']")) {
      if (link.closest(`[${TEAM_SECTION_ATTRIBUTE}='true']`)) continue;
      for (
        let element = link.parentElement;
        element && element !== layer;
        element = element.parentElement
      ) {
        if (element.matches('div, section') && isTeamCardSectionSurface(element, layer))
          return true;
      }
    }

    return false;
  }

  function isTeamCardSectionSurface(element, layer) {
    if (!(element instanceof HTMLElement) || element === layer) return false;
    if (
      element.hasAttribute(SEASON_CHROME_ATTRIBUTE) ||
      element.hasAttribute(RECENT_MATCHES_ATTRIBUTE) ||
      element.hasAttribute(GAME_HISTORY_ATTRIBUTE) ||
      element.hasAttribute(BEST_MOMENTS_ATTRIBUTE)
    ) {
      return false;
    }

    // Внешняя секция помечается первой (document order) — вложенные обёртки
    // (CardsRow/Slot с теми же ссылками и текстом) секциями не становятся.
    // Собственной метки тут нет сознательно: повторный проход должен
    // классифицировать помеченную секцию заново, иначе dedupe-фаза начнёт
    // снимать/возвращать метку попеременно (осцилляция).
    if (element.parentElement?.closest(`[${TEAM_SECTION_ATTRIBUTE}='true']`)) return false;

    const rect = element.getBoundingClientRect();

    if (rect.width < 400 || rect.width > 1400 || rect.height < 48 || rect.height > 200) {
      return false;
    }

    const text = normalizeProfileCardText(element.textContent || '');

    if (!hasBoundedPhrase(text, 'участн') && !hasBoundedPhrase(text, 'member')) return false;
    if (!element.querySelector("a[href*='/teams/']")) return false;

    return Boolean(
      element.querySelector("a[href*='/league/'], a[href*='/championship'], a[href*='/tournament']")
    );
  }

  // Половина карточки команды: прямой ребёнок ссылки команды/лиги, ширина
  // доли строки секции. Ссылочная привязка + геометрия стабильнее
  // computed-стилей: после нашей покраски «нативная заливка» мигает.
  // Собственной метки (TEAM_CARD) тут нет: повторный проход обязан
  // переклассифицировать помеченную половину, иначе dedupe-фаза осциллирует.
  function isTeamCardSurface(element) {
    if (!(element instanceof HTMLElement)) return false;
    if (element.hasAttribute(TEAM_SECTION_ATTRIBUTE)) return false;

    const rect = element.getBoundingClientRect();

    return rect.width >= 240 && rect.width <= 760 && rect.height >= 40 && rect.height <= 180;
  }

  function hasMisclassifiedNativeSeason8Surface(layer) {
    return Boolean(
      Array.from(layer.querySelectorAll(`[${CARD_ATTRIBUTE}='true']`)).find((element) =>
        isNativeSeason8Surface(element)
      )
    );
  }

  function hasUnmarkedBestMomentsGrid(layer) {
    return Boolean(
      Array.from(layer.querySelectorAll('div')).find((element) => {
        const className = String(element.className || '');

        return /HighlightsGrid/.test(className) && !element.hasAttribute(BEST_MOMENTS_ATTRIBUTE);
      })
    );
  }

  function hasUnmarkedMatchLinkResultSurface() {
    const routeMode = getProfileBackgroundRouteMode(location.pathname);

    if (!isProfileHistoryRoute(location.pathname) && routeMode !== 'profile-surface') {
      return false;
    }
    if (!hasCurrentMatchHistoryTableSurfaces()) return true;
    // One cheap selector instead of scanning every link + attrs.
    const anyLink = document.querySelector('a[class*="MatchLink-sc-"]');

    if (!anyLink) return true;

    return Boolean(
      document.querySelector(
        `a[class*="MatchLink-sc-"]:not([${MATCH_HISTORY_RESULT_ATTRIBUTE}="win"]):not([${MATCH_HISTORY_RESULT_ATTRIBUTE}="loss"])`
      )
    );
  }

  function normalizeProfileBackgroundAssetUrl(value) {
    try {
      const url = new URL(String(value || '').trim());

      return REMOTE_CUSTOMIZATION_ALLOWED_ASSET_ORIGINS.has(url.origin) ? url.href : '';
    } catch {
      return '';
    }
  }

  function getOwnFallbackProfileAssetUrl() {
    const ownFaceitPlayerId = String(ownFallbackProfile?.faceit_player_id || '').trim();

    return ownFaceitPlayerId
      ? normalizeRemoteProfileCustomizationAssetUrl(ownFallbackProfile, ownFaceitPlayerId)
      : '';
  }

  // Рендер-резолвер (Админ, 2026-09-06): scope-решение живёт ЗДЕСЬ, а не в
  // fetch — fetch завершается до гидратации кнопки «ДРУЗЬЯ», и друг на
  // холодной загрузке опознавался как чужой (f3c615f). Политика: чужой фон
  // виден только внутри scope; пустое место (нет фона или вне scope) занимает
  // МОЙ фон при включённом «мой фон для пустых профилей», иначе натив.
  function resolveActiveProfileBackgroundSource() {
    const onMatchmaking = getProfileBackgroundRouteMode(location.pathname) === 'matchmaking';

    if (
      profileTryOn &&
      !onMatchmaking &&
      (profileTryOn.viewerPlayerId === null ||
        profileTryOn.viewerPlayerId === profileCustomizationViewerPlayerId) &&
      profileTryOn.nickname ===
        normalizeNicknameForProfileCustomization(getNicknameFromProfileUrl(location.pathname) || '')
    ) {
      const presentation = normalizeProfileBackgroundPresentation(
        profileTryOn.descriptor,
        profileTryOn.asset
      );

      presentation.diagnostic.source = 'try-on';

      return (diagnosticBackgroundSource = {
        asset: presentation.asset,
        settings: profileTryOn.settings,
        presentation,
        descriptor: profileTryOn.descriptor,
        isOwnFallback: false,
      });
    }
    const targetAsset =
      profileCustomizationViewerSettingsReady &&
      !onMatchmaking &&
      remoteCustomizationNickname ===
        normalizeNicknameForProfileCustomization(
          getNicknameFromProfileUrl(location.pathname) || ''
        ) &&
      shouldRenderRemoteProfileBackground()
        ? remoteBackgroundImage
        : '';

    if (targetAsset) {
      const presentation = normalizeProfileBackgroundPresentation(
        remoteProfileBackgroundDescriptor,
        targetAsset
      );

      presentation.diagnostic.source = 'owner';
      presentation.audioOwner = String(remoteProfileBackgroundDescriptor?.faceit_player_id || '');

      return (diagnosticBackgroundSource = {
        asset: presentation.asset,
        settings:
          profileCustomizationPreviewSettings && isOwnProfileBackgroundDescriptor()
            ? profileCustomizationPreviewSettings
            : remoteProfileBackgroundSettings,
        presentation,
        descriptor: remoteProfileBackgroundDescriptor,
        isOwnFallback: false,
      });
    }
    const ownAsset =
      profileCustomizationViewerSettingsReady &&
      (onMatchmaking ||
        (ownFallbackEnabled &&
          (remoteCustomizationLoadState === 'empty' ||
            remoteCustomizationLoadState === 'unavailable' ||
            (remoteBackgroundImage && !shouldRenderRemoteProfileBackground()))))
        ? getOwnFallbackProfileAssetUrl()
        : '';

    if (!ownAsset) {
      return (diagnosticBackgroundSource = {
        asset: '',
        settings: null,
        presentation: null,
        descriptor: null,
        isOwnFallback: false,
      });
    }

    const presentation = normalizeProfileBackgroundPresentation(ownFallbackProfile, ownAsset);

    presentation.audioOwner = String(profileCustomizationViewerPlayerId || 'self');
    presentation.diagnostic = {
      ...presentation.diagnostic,
      target_profile: onMatchmaking
        ? undefined
        : remoteProfileBackgroundDescriptor?.faceit_player_id ||
          remoteProfileCopySnapshot?.faceitPlayerId,
      source: 'own-fallback',
    };

    return (diagnosticBackgroundSource = {
      asset: presentation.asset,
      settings:
        profileCustomizationPreviewSettings ||
        normalizeRemoteProfileCustomizationSettings(ownFallbackProfile),
      presentation,
      descriptor: ownFallbackProfile,
      isOwnFallback: true,
    });
  }

  function getActiveProfileBackgroundImage() {
    const source = resolveActiveProfileBackgroundSource();
    const powerSavingAnimated =
      globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isActive() &&
      source.presentation?.diagnostic?.animated;
    const poster = source.presentation?.poster;
    const usablePoster =
      !powerSavingAnimated ||
      ((source.presentation.diagnostic.selected === 'poster' || poster !== source.asset) &&
        !/\.gif(?:$|[?#])/i.test(poster || ''));

    return source.presentation?.isVideo || powerSavingAnimated
      ? (usablePoster && poster) ||
          'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="16" height="9"%3E%3Cpath fill="%2316161b" d="M0 0h16v9H0z"/%3E%3C/svg%3E'
      : source.asset;
  }

  function updateProfileBackgroundLoadStatus() {
    const routeMode = getProfileBackgroundRouteMode(location.pathname);
    let state = remoteCustomizationLoadState;

    if (
      !profileBackgroundExtensionEnabled ||
      routeMode === 'non-player' ||
      routeMode === 'matchmaking'
    ) {
      document.querySelector('[data-fes-profile-background-status]')?.remove();
      document.documentElement.removeAttribute('data-fes-profile-background-load-state');

      return;
    }
    if (!profileCustomizationViewerSettingsReady) {
      state = profileCustomizationViewerSettingsRequest ? 'loading' : 'unavailable';
    } else {
      const source = resolveActiveProfileBackgroundSource();

      if (source.asset && state === 'empty') state = 'ready';
      if (
        state === 'ready' &&
        !globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isActive() &&
        (source.presentation?.isVideo ||
          (source.presentation?.diagnostic?.media_type === 'video/mp4' &&
            source.presentation?.diagnostic?.selected === 'poster'))
      )
        state = profileBackgroundMediaState;
    }
    document.documentElement.setAttribute('data-fes-profile-background-load-state', state);
    let status = document.querySelector('[data-fes-profile-background-status]');

    // Failures and a profile with no customization stay invisible: nothing is
    // announced; the page keeps the stand-in background or FACEIT's own.
    if (['ready', 'idle', 'empty', 'unavailable', 'error'].includes(state)) {
      status?.remove();

      return;
    }
    if (!status && document.body) {
      status = document.createElement('div');
      status.setAttribute('data-fes-profile-background-status', 'true');
      status.setAttribute('role', 'status');
      status.setAttribute('aria-live', 'polite');
      document.body.append(status);
    }
    if (status) {
      const text = globalThis.FACEIT_ABSOLUTE.i18n.literal('Загружаем оформление профиля…');

      if (status.textContent !== text) status.textContent = text;
    }
  }

  function onMediaState(state, asset) {
    if (resolveActiveProfileBackgroundSource().presentation?.asset !== asset) return;
    profileBackgroundMediaState = state;
    updateProfileBackgroundLoadStatus();
  }

  function normalizeProfileBackgroundPresentation(descriptor, asset) {
    const assetDescriptor =
      descriptor?.asset_descriptor && typeof descriptor.asset_descriptor === 'object'
        ? descriptor.asset_descriptor
        : descriptor || {};
    const render =
      descriptor?.render && typeof descriptor.render === 'object' ? descriptor.render : {};
    const contentType = String(
      assetDescriptor.content_type || assetDescriptor.mime_type || descriptor?.content_type || ''
    ).toLowerCase();
    const poster = normalizeProfileBackgroundAssetUrl(
      render.poster_url || descriptor?.poster_url || assetDescriptor.poster_url || ''
    );
    const premiumActive = isProfileBackgroundPremiumActive(descriptor);
    const animationAsset =
      globalThis.FACEIT_ABSOLUTE?.config?.premiumSubscriptionEnabled === false
        ? normalizeProfileBackgroundAssetUrl(assetDescriptor.asset_url || assetDescriptor.url) ||
          asset
        : asset;
    const isVideo = contentType === 'video/mp4' || /\.mp4(?:$|[?#])/i.test(animationAsset);
    const isAnimated =
      isVideo ||
      render.animated === true ||
      descriptor?.animated === true ||
      assetDescriptor.animated === true ||
      contentType === 'image/gif' ||
      /\.gif(?:$|[?#])/i.test(animationAsset) ||
      Number(assetDescriptor.duration_ms || descriptor?.duration_ms || 0) > 0;
    const motionReduced =
      profileBackgroundMotionDisabled ||
      globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
    const renderedAsset =
      (!premiumActive || motionReduced) && isAnimated && poster ? poster : animationAsset;
    let mediaType = 'unknown';
    let diagnosticReason = 'animation-allowed';

    if (isVideo) mediaType = 'video/mp4';
    if (['video/mp4', 'image/gif', 'image/webp', 'image/png', 'image/jpeg'].includes(contentType))
      mediaType = contentType;
    if (!premiumActive) diagnosticReason = 'premium-inactive';
    if (motionReduced) diagnosticReason = 'system-reduced-motion';
    if (profileBackgroundMotionDisabled) diagnosticReason = 'local-motion-disabled';
    if ((!premiumActive || motionReduced) && !poster) diagnosticReason = 'poster-unavailable';
    if (!isAnimated) diagnosticReason = 'static-media';

    return {
      asset: renderedAsset,
      poster,
      isVideo: isVideo && premiumActive && !motionReduced,
      // Audio is kept only for uploads of groups admin/media (api has_audio).
      hasAudio: isVideo && premiumActive && !motionReduced && assetDescriptor.has_audio === true,
      audioOwner: '',
      audioTitle:
        typeof assetDescriptor.sound_title === 'string'
          ? assetDescriptor.sound_title.trim().slice(0, 80)
          : '',
      premiumActive,
      diagnostic: {
        ...globalThis.FES_BACKGROUND_DIAGNOSTICS?.profile(descriptor),
        surface: 'profile',
        media_type: mediaType,
        animated: isAnimated,
        motion_disabled: profileBackgroundMotionDisabled,
        reduced_motion:
          globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true,
        premium_active: premiumActive,
        selected: renderedAsset === poster && poster ? 'poster' : 'original',
        reason: diagnosticReason,
        evidence: 'unobserved',
      },
    };
  }

  function getProfileBackgroundPremiumUntil(descriptor) {
    const assetDescriptor =
      descriptor?.asset_descriptor && typeof descriptor.asset_descriptor === 'object'
        ? descriptor.asset_descriptor
        : {};
    const value = String(descriptor?.premium_until || assetDescriptor.premium_until || '').trim();
    const timestamp = Date.parse(value);

    return Number.isFinite(timestamp) ? timestamp : Number.NaN;
  }

  function isProfileBackgroundPremiumActive(descriptor) {
    if (globalThis.FACEIT_ABSOLUTE?.config?.premiumSubscriptionEnabled === false) return true;
    const render =
      descriptor?.render && typeof descriptor.render === 'object' ? descriptor.render : {};
    const premiumUntil = getProfileBackgroundPremiumUntil(descriptor);

    return Number.isFinite(premiumUntil)
      ? premiumUntil > Date.now()
      : descriptor?.premium_active === true || render.premium_active === true;
  }

  function hasSavedPremiumProfileBackgroundChoice(descriptor) {
    if (!descriptor || typeof descriptor !== 'object') return false;
    const assetDescriptor =
      descriptor.asset_descriptor && typeof descriptor.asset_descriptor === 'object'
        ? descriptor.asset_descriptor
        : {};
    const render =
      descriptor.render && typeof descriptor.render === 'object' ? descriptor.render : {};
    const settings = getRemoteProfileCustomizationSettingsSource(descriptor) || {};
    const contentType = String(
      assetDescriptor.content_type || assetDescriptor.mime_type || descriptor.content_type || ''
    ).toLowerCase();

    return (
      descriptor.premium_required === true ||
      assetDescriptor.premium_required === true ||
      descriptor.animated === true ||
      assetDescriptor.animated === true ||
      render.animated === true ||
      contentType === 'video/mp4' ||
      contentType === 'image/gif' ||
      Number(assetDescriptor.duration_ms || descriptor.duration_ms || 0) > 0 ||
      ['stars', 'glow', 'parallax'].includes(settings[EFFECT_STORAGE_KEY])
    );
  }

  function canPresentProfileBackground() {
    return (
      profileBackgroundExtensionEnabled && !globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isActive()
    );
  }

  function queueProfileBackgroundPresentationApply(withEffects = true) {
    clearTimeout(profileBackgroundPresentationTimer);
    profileBackgroundPresentationTimer = null;
    if (!canPresentProfileBackground()) return;
    profileBackgroundPresentationTimer = setTimeout(() => {
      profileBackgroundPresentationTimer = null;
      if (!canPresentProfileBackground()) return;
      const present = () => {
        if (withEffects) applyProfileBackgroundEffects();
        applyLocalProfileGlass();
      };

      if (faceitAbsoluteNamespace.pageDiagnostics) {
        faceitAbsoluteNamespace.pageDiagnostics.measureSlow('other', present);
      } else {
        present();
      }
    }, 0);
  }

  function applyProfileBackgroundEffects() {
    const source = resolveActiveProfileBackgroundSource();
    const host = isProfileBackgroundFullscreenActive()
      ? document.querySelector(`[${FULLSCREEN_BACKDROP_ATTRIBUTE}='true']`)
      : document.querySelector(`[${BACKDROP_ATTRIBUTE}='true']`);

    if (!host && typeof missingLayerRetryTimer !== 'undefined' && missingLayerRetryTimer !== null) {
      return;
    }
    const settings = source.presentation?.premiumActive
      ? source.settings
      : { ...source.settings, [EFFECT_STORAGE_KEY]: 'none', [PARALLAX_STORAGE_KEY]: false };

    faceitAbsoluteNamespace.profileBackgroundEffects?.apply({
      host,
      settings,
      presentation: source.presentation,
      motionDisabled: profileBackgroundMotionDisabled,
    });
  }

  // Inserting the backdrop or the effects restyles the whole page. Done before the marking
  // tail, whose reads need a restyle anyway, both share that one. The glass reads the
  // finished marks, so it stays queued.
  function insertProfileBackgroundNodes(layer) {
    ensureProfileBackgroundBackdrop(layer);
    if (profileBackgroundPresentationTimer === null || !canPresentProfileBackground()) return;
    queueProfileBackgroundPresentationApply(false);
    try {
      applyProfileBackgroundEffects();
    } catch (error) {
      // Still reported, but a failed effect must not cost the page its marks.
      setTimeout(() => {
        throw error;
      }, 0);
    }
  }

  function isProfileGlassScrollbarMutation(mutation) {
    const track = '.fes-profile-glass-scroll-track';
    const target = /** @type {Element} */ (mutation.target);

    return (
      target.closest?.(track) ||
      (mutation.type === 'childList' &&
        [...mutation.addedNodes, ...mutation.removedNodes].every((node) =>
          /** @type {Element} */ (node).matches?.(track)
        ))
    );
  }

  function scheduleMutationGlassApply() {
    if (
      mutationGlassTimer !== null ||
      !profileBackgroundExtensionEnabled ||
      !document.documentElement.classList.contains('fes-profile-material-glass')
    )
      return;
    // Keep late glass surfaces eligible on routes that skip full background applies.
    mutationGlassTimer = setTimeout(() => {
      mutationGlassTimer = null;
      applyMeasuredProfileGlass();
    }, 100);
  }

  function applyMeasuredProfileGlass() {
    if (faceitAbsoluteNamespace.pageDiagnostics) {
      faceitAbsoluteNamespace.pageDiagnostics.measureSlow('profile-glass', applyLocalProfileGlass);
    } else {
      applyLocalProfileGlass();
    }
  }

  function applyLocalProfileGlass() {
    const root = document.documentElement;
    const routeMode = getProfileBackgroundRouteMode(location.pathname);
    const profile = routeMode === 'profile-surface' || routeMode === 'profile-passive-subroute';
    const matchmaking = routeMode === 'matchmaking';
    const active =
      profileBackgroundExtensionEnabled &&
      !globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isActive() &&
      ((profile && root.classList.contains(CLASS_NAME)) ||
        (matchmaking && root.classList.contains(MATCHMAKING_CLASS_NAME)));
    const layer = active
      ? document.querySelector(
          `[${profile ? LAYER_ATTRIBUTE : MATCHMAKING_LAYER_ATTRIBUTE}='true']`
        )
      : null;
    const hasBackground = active && (matchmaking || root.classList.contains(IMAGE_CLASS_NAME));
    const settings = getActiveProfileBackgroundSettings();
    const glass = active && settings?.[MATERIAL_MODE_STORAGE_KEY] === 'glass';

    try {
      const scrollbarState = {
        /** @type {((pendingDefs?: unknown) => void) | null} */
        commit: null,
        ran: false,
      };
      const scrollbarOptions = {
        layer,
        enabled: glass && profile,
        hasBackground,
      };

      faceitAbsoluteNamespace.profileLiveRim?.update({
        layer,
        enabled: glass,
        hasBackground,
        beforeWrite: () => {
          scrollbarState.ran = true;
          const result = faceitAbsoluteNamespace.profileGlassScrollbar?.update({
            ...scrollbarOptions,
            deferCommit: true,
          });

          scrollbarState.commit = typeof result === 'function' ? result : null;
        },
        afterWrite: (pendingDefs) => {
          if (scrollbarState.commit) {
            scrollbarState.commit(pendingDefs);
            scrollbarState.commit = null;
          }
        },
      });
      if (scrollbarState.commit) {
        scrollbarState.commit();
      } else if (!scrollbarState.ran) {
        faceitAbsoluteNamespace.profileGlassScrollbar?.update(scrollbarOptions);
      }
      diagnosticLiveRim = glass
        ? document.querySelector("[data-fes-profile-live-rim='true']:not([hidden])")
        : null;
    } catch {
      // A failed decorative enhancement must leave ordinary frames/scrolling.
      diagnosticLiveRim = null;
      faceitAbsoluteNamespace.profileLiveRim?.clear();
      faceitAbsoluteNamespace.profileGlassScrollbar?.clear();
    }
  }

  let localFullscreen = null;

  function readLocalFullscreenFromStorage() {
    chrome.storage.local.get([FULLSCREEN_STORAGE_KEY], (stored) => {
      const next = stored[FULLSCREEN_STORAGE_KEY] === true;

      if (next === localFullscreen) return;
      localFullscreen = next;
      // Гонка холодной загрузки (Админ, 2026-09-06): первый apply-проход
      // мог отрисовать фон по null-значению (fullscreen=false), событие
      // storage-change при этом не приходит — значение не менялось.
      // Если слой уже стоит в неправильном режиме, перекидываем сразу.
      if (
        next &&
        (document.documentElement.classList.contains(CLASS_NAME) ||
          document.documentElement.classList.contains(MATCHMAKING_CLASS_NAME) ||
          lastProfileLayer)
      ) {
        applyProfileBackgroundFullscreenModeChange();
      }
    });
  }

  // Профиль «мой» — player_id из URL против авторизованного.
  function isOwnProfileForVisibility() {
    // DOM-сигнал собственности («Редактировать профиль»/ник страницы) —
    // надёжен и без ответа сервера о своём профиле (офлайн/без фона),
    // иначе scope=friends прятал бы собственный профиль.
    const nickname = getNicknameFromProfileUrl(location.pathname) || '';

    if (nickname && isOwnProfileNickname(nickname)) return true;
    const myPlayerId = ownFallbackProfile?.faceit_player_id;
    const match = location.pathname.match(/players\/([^/]+)/);

    return Boolean(myPlayerId && match && decodeURIComponent(match[1]) === myPlayerId);
  }

  // Друг: в карточке профиля кнопка с подписью «Друзья»/«Friends»
  // (тот же маркер, что у кнопки копирования; глобальная навигация
  // «Друзья» сверху отсекается требованием CardContent в предках).
  function isFriendProfileForVisibility() {
    return Array.from(document.querySelectorAll('button')).some((button) => {
      const label = (button.textContent || '').trim().slice(0, 32);

      if (!/^(друзья|friends)$/i.test(label)) return false;
      /** @type {HTMLElement | null} */
      let node = button;

      for (let level = 0; level < 6 && node; level += 1) {
        if (typeof node.className === 'string' && node.className.includes('CardContent'))
          return true;
        node = node.parentElement;
      }

      return false;
    });
  }

  function isOwnProfileBackgroundDescriptor() {
    const owner = remoteProfileBackgroundDescriptor?.faceit_player_id;

    // The FACEIT site session can belong to a different account from the extension.
    return Boolean(owner && owner === profileCustomizationViewerPlayerId);
  }

  function normalizeProfileBackgroundVisibilityScope(scope) {
    return scope === 'own' || scope === 'friends' ? scope : 'all';
  }

  function shouldRenderRemoteProfileBackground() {
    if (profileBackgroundVisibilityScope === 'all') return true;
    if (isOwnProfileForVisibility()) return true;

    return profileBackgroundVisibilityScope === 'friends' && isFriendProfileForVisibility();
  }

  function getActiveProfileBackgroundSettings(source = resolveActiveProfileBackgroundSource()) {
    if (!source.asset) return null;
    const base =
      source.settings ||
      (source.isOwnFallback
        ? normalizeRemoteProfileCustomizationSettings(ownFallbackProfile)
        : null) ||
      createDefaultRemoteProfileBackgroundSettings();

    // Полный экран — ЛОКАЛЬНАЯ настройка (Админ, 2026-09-05): сервер
    // ключ больше не хранит. До завершения чтения — false (дефолт),
    // onChanged подхватит актуальное значение миллисекундами позже.
    const fullscreenValue = localFullscreen === true;

    return {
      ...base,
      [FULLSCREEN_STORAGE_KEY]: fullscreenValue,
    };
  }

  function getSerializableActiveProfileBackgroundSettings() {
    if (!profileCustomizationViewerSettingsReady || !profileCustomizationViewerPlayerId) {
      throw new Error(
        globalThis.FACEIT_ABSOLUTE.i18n.literal(
          'Дождитесь загрузки настроек подключённого аккаунта.'
        )
      );
    }
    const nickname = getNicknameFromProfileUrl(location.pathname) || '';
    const settings =
      (nickname &&
      isOwnProfileNickname(nickname) &&
      remoteProfileBackgroundDescriptor?.faceit_player_id === profileCustomizationViewerPlayerId
        ? getActiveProfileBackgroundSettings()
        : null) ||
      (ownFallbackProfile
        ? normalizeRemoteProfileCustomizationSettings(ownFallbackProfile)
        : null) ||
      createDefaultRemoteProfileBackgroundSettings();

    return { ...settings, [OWN_FALLBACK_SETTING_KEY]: ownFallbackEnabled };
  }

  function isProfileBackgroundFullscreenActive() {
    const activeSettings = getActiveProfileBackgroundSettings();

    return activeSettings ? Boolean(activeSettings[FULLSCREEN_STORAGE_KEY]) : backgroundFullscreen;
  }

  function createDefaultRemoteProfileBackgroundSettings() {
    return {
      [FULLSCREEN_STORAGE_KEY]: DEFAULT_BACKGROUND_FULLSCREEN,
      [BACKDROP_OPACITY_STORAGE_KEY]: DEFAULT_BACKDROP_OPACITY,
      [PANEL_OPACITY_STORAGE_KEY]: DEFAULT_PANEL_OPACITY,
      [CARD_OPACITY_STORAGE_KEY]: DEFAULT_CARD_OPACITY,
      [PANEL_COLOR_STORAGE_KEY]: '',
      [CARD_COLOR_STORAGE_KEY]: '',
      [OUTLINE_OPACITY_STORAGE_KEY]: DEFAULT_OUTLINE_OPACITY,
      [OUTLINE_WIDTH_STORAGE_KEY]: DEFAULT_OUTLINE_WIDTH,
      [OUTLINE_COLOR_STORAGE_KEY]: DEFAULT_OUTLINE_COLOR,
      [MATERIAL_MODE_STORAGE_KEY]: 'normal',
      [TEXT_COLOR_STORAGE_KEY]: '',
      [FONT_ASSET_STORAGE_KEY]: '',
      [MATCH_HISTORY_RESULT_OUTLINES_STORAGE_KEY]: DEFAULT_MATCH_HISTORY_RESULT_OUTLINES,
      [OUTLINE_GLOW_STORAGE_KEY]: false,
      [OUTLINE_GLOW_INTENSITY_STORAGE_KEY]: DEFAULT_OUTLINE_GLOW_INTENSITY,
      [TEXT_GLOW_STORAGE_KEY]: false,
      [TEXT_GLOW_INTENSITY_STORAGE_KEY]: DEFAULT_OUTLINE_GLOW_INTENSITY,
      [DESATURATE_STORAGE_KEY]: false,
      [PARALLAX_STORAGE_KEY]: false,
      [EFFECT_STORAGE_KEY]: 'none',
      [EFFECT_COLOR_STORAGE_KEY]: '#dbeafe',
      [EFFECT_INTENSITY_STORAGE_KEY]: 0.55,
    };
  }

  function getDiagnosticContext() {
    const source = diagnosticBackgroundSource;
    const root = document.documentElement;
    const applied =
      profileBackgroundExtensionEnabled &&
      (root.classList.contains(CLASS_NAME) ||
        root.classList.contains(MATCHMAKING_CLASS_NAME) ||
        root.classList.contains(LOBBY_CLASS_NAME));
    const diagnostic = source?.presentation?.diagnostic || {};

    const material = root.classList.contains('fes-profile-material-glass') ? 'glass' : 'normal';
    const sourceName = source?.isOwnFallback ? 'own-fallback' : 'owner';

    return {
      ...diagnostic,
      material: applied ? material : 'none',
      source: applied && source?.asset ? sourceName : 'native-faceit',
      selected: applied && source?.asset ? diagnostic.selected : 'none',
      motion_disabled: profileBackgroundMotionDisabled,
      reduced_motion: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true,
      fallback_enabled: ownFallbackEnabled,
      settings_ready: profileCustomizationViewerSettingsReady,
      extension_enabled: profileBackgroundExtensionEnabled,
      premium_active: source?.presentation?.premiumActive === true,
      visibility: profileBackgroundVisibilityScope,
      animated_background:
        applied && diagnostic.selected === 'original' && diagnostic.animated === true,
      live_rim: applied && diagnosticLiveRim?.isConnected === true && !diagnosticLiveRim.hidden,
    };
  }

  function recordProfileBackgroundDiagnostic(
    status,
    details = {},
    origin = faceitAbsoluteNamespace.pageDiagnostics?.context()
  ) {
    try {
      chrome.runtime.sendMessage(
        {
          type: 'fesExtensionDiagnosticRecord',
          payload: {
            category: 'profile-background',
            status,
            ts: Date.now(),
            details: globalThis.FES_BACKGROUND_DIAGNOSTICS?.entry(status, { ...origin, ...details })
              ?.details,
          },
        },
        () => {
          void chrome.runtime.lastError;
        }
      );
    } catch {
      // Diagnostics must never block rendering or saving.
    }
  }

  function recordProfileBackgroundRenderState(reason) {
    const state = `${getProfileBackgroundRouteMode(location.pathname)}:${reason}`;

    recordBackgroundSelection(reason);
    if (state === profileBackgroundDiagnosticState) return;
    profileBackgroundDiagnosticState = state;
    recordProfileBackgroundDiagnostic('render-state', { render_state: reason });
  }

  function recordBackgroundSelection(reason) {
    try {
      const onMatchmaking = getProfileBackgroundRouteMode(location.pathname) === 'matchmaking';
      const source = resolveActiveProfileBackgroundSource();
      let sourceName = 'native-faceit';
      let sourceReason = ownFallbackEnabled ? 'fallback-empty' : 'fallback-disabled';

      if (source.asset) {
        sourceName = 'owner';
        sourceReason = 'owner-visible';
      }
      if (source.isOwnFallback) {
        sourceName = 'own-fallback';
        sourceReason = !onMatchmaking && remoteBackgroundImage ? 'owner-filtered' : 'owner-empty';
      }
      if (!profileCustomizationViewerSettingsReady) sourceReason = 'settings-loading';
      const rendered =
        profileBackgroundExtensionEnabled &&
        reason !== 'not-profile' &&
        Boolean(getActiveProfileBackgroundImage());

      if (!rendered) {
        sourceName = 'native-faceit';
        if (source.presentation?.isVideo && !source.presentation.poster)
          sourceReason = 'poster-unavailable';
        if (!profileBackgroundExtensionEnabled) sourceReason = 'extension-disabled';
        if (reason === 'not-profile') sourceReason = 'route-changed';
      }
      const mediaDiagnostic = {
        ...source.presentation?.diagnostic,
        selected: rendered ? source.presentation?.diagnostic.selected : 'none',
        reason: rendered ? source.presentation?.diagnostic.reason : sourceReason,
      };
      const diagnostic = {
        ...mediaDiagnostic,
        surface: 'profile',
        target_profile: onMatchmaking
          ? undefined
          : remoteProfileBackgroundDescriptor?.faceit_player_id ||
            remoteProfileCopySnapshot?.faceitPlayerId,
        source: sourceName,
        visibility: profileBackgroundVisibilityScope,
        fallback_enabled: ownFallbackEnabled,
        settings_ready: profileCustomizationViewerSettingsReady,
        extension_enabled: profileBackgroundExtensionEnabled,
        owner_available: onMatchmaking ? false : Boolean(remoteBackgroundImage),
        reason: sourceReason,
      };

      const key = JSON.stringify([location.pathname, diagnostic, mediaDiagnostic]);

      if (key === backgroundDiagnosticKey) return;
      backgroundDiagnosticKey = key;
      globalThis.FES_BACKGROUND_DIAGNOSTICS?.record('source-selected', diagnostic);
      globalThis.FES_BACKGROUND_DIAGNOSTICS?.record('media-selected', {
        ...mediaDiagnostic,
        surface: 'profile',
        target_profile: diagnostic.target_profile,
        source: diagnostic.source,
      });
    } catch {
      // Selection diagnostics must never change rendering.
    }
  }

  function recoverProfileCustomizationViewerSettings() {
    if (
      profileBackgroundExtensionEnabled &&
      !profileCustomizationViewerSettingsReady &&
      !profileCustomizationViewerSettingsRequest &&
      getProfileBackgroundRouteMode(location.pathname) !== 'non-player'
    ) {
      refreshProfileCustomizationViewerSettings();
    }
  }

  function refreshProfileCustomizationViewerSettings(force = false) {
    if (force) {
      if (!profileCustomizationPreviewSettings) profileCustomizationViewerSettingsReady = false;
      profileCustomizationViewerSettingsRequest?.cancel();
    }
    if (profileCustomizationViewerSettingsRequest && !force) {
      return profileCustomizationViewerSettingsRequest.promise;
    }
    if (!chrome.runtime?.id) return Promise.resolve(false);
    const requestId = ++profileCustomizationViewerSettingsRequestId;
    const fallbackChange = ownFallbackSettingChange;
    const scopeChange = visibilityScopeSettingChange;
    const diagnosticOrigin = faceitAbsoluteNamespace.pageDiagnostics?.capture();
    const finishMeasurement = faceitAbsoluteNamespace.pageDiagnostics?.beginRequest(
      'config',
      diagnosticOrigin
    );
    const started = Date.now();
    let resolve;
    const promise = new Promise((done) => {
      resolve = done;
    });

    let settled = false;
    const finish = (status, details = {}) => {
      if (settled) return;
      settled = true;
      const expectedDiscard =
        status === 'viewer-discarded' && details?.background_reason === 'superseded';

      finishMeasurement?.(status === 'viewer-ready' || expectedDiscard ? null : new Error(status));
      if (requestId === profileCustomizationViewerSettingsRequestId) {
        profileCustomizationViewerSettingsRequest = null;
        updateProfileBackgroundLoadStatus();
      }
      recordProfileBackgroundDiagnostic(
        status,
        { ...details, request_seq: requestId, duration_ms: Date.now() - started },
        diagnosticOrigin
      );
      resolve(
        profileCustomizationViewerSettingsReady &&
          requestId === profileCustomizationViewerSettingsRequestId
      );
    };

    profileCustomizationViewerSettingsRequest = {
      promise,
      cancel: () => finish('viewer-discarded', { background_reason: 'superseded' }),
    };
    recordProfileBackgroundDiagnostic(
      'viewer-start',
      { request_seq: requestId, viewer_invalidated: force },
      diagnosticOrigin
    );

    const onResponse = (response) => {
      // Consume lastError even for stale replies; transport failure is not empty settings.
      const runtimeError = chrome.runtime.lastError;

      if (!chrome.runtime.id || requestId !== profileCustomizationViewerSettingsRequestId) {
        finish('viewer-discarded', {
          background_reason: !chrome.runtime.id ? 'context-invalidated' : 'superseded',
        });

        return;
      }
      if (runtimeError || response?.ok !== true) {
        finish(runtimeError ? 'viewer-transport-error' : 'viewer-error');

        return;
      }
      const nextOwnFallbackProfile =
        response?.ok && response.data?.own_profile ? response.data.own_profile : null;
      const nextOwnFallbackEnabled =
        fallbackChange === ownFallbackSettingChange
          ? response.data?.show_own_background_for_empty_profiles === true
          : ownFallbackEnabled;
      const nextVisibilityScope =
        scopeChange === visibilityScopeSettingChange
          ? normalizeProfileBackgroundVisibilityScope(
              response.data?.profile_background_visibility_scope
            )
          : profileBackgroundVisibilityScope;
      const revision =
        response?.ok &&
        Number.isSafeInteger(Number(response.data?.revision)) &&
        Number(response.data?.revision) > 0
          ? Number(response.data.revision)
          : 0;
      const changed =
        profileCustomizationViewerRevision !== revision ||
        ownFallbackEnabled !== nextOwnFallbackEnabled ||
        profileBackgroundVisibilityScope !== nextVisibilityScope ||
        JSON.stringify(ownFallbackProfile) !== JSON.stringify(nextOwnFallbackProfile);

      ownFallbackProfile = nextOwnFallbackProfile;
      applyNavigationAccents(
        normalizeRemoteProfileCustomizationSettings(ownFallbackProfile)[OUTLINE_COLOR_STORAGE_KEY]
      );
      ownFallbackEnabled = nextOwnFallbackEnabled;
      profileBackgroundVisibilityScope = nextVisibilityScope;
      profileCustomizationViewerRevision = revision;
      profileCustomizationViewerSettingsReady = response?.ok === true;
      profileCustomizationViewerPlayerId =
        response?.ok && response.data?.connected === true
          ? String(response.data.faceit_player_id || '').trim()
          : '';
      profileCustomizationViewerNickname =
        response?.ok && response.data?.connected === true
          ? String(response.data.faceit_nickname || '').trim()
          : '';
      if (profileCustomizationViewerSettingsReady && profileTryOn?.viewerPlayerId === null) {
        profileTryOn.viewerPlayerId = profileCustomizationViewerPlayerId;
      }
      finish('viewer-ready', {
        viewer_connected: Boolean(profileCustomizationViewerPlayerId),
        viewer_offline: response.data?.offline === true,
        viewer_own_available: Boolean(nextOwnFallbackProfile),
        revision,
      });
      scheduleRemotePremiumTimers();
      if (changed) {
        // Public target discovery runs independently; viewer changes repaint its policy.
        if (
          remoteBackgroundImage ||
          getProfileBackgroundRouteMode(location.pathname) !== 'non-player'
        ) {
          refreshRemoteProfileCustomization(
            getProfileBackgroundRouteMode(location.pathname),
            getNicknameFromProfileUrl(location.pathname) || ''
          );
          // Scope/showOwn могли смениться при НЕИЗМЕННЫХ данных сервера:
          // ранний return applyRemoteProfileCustomizationResult не перерисует
          // (asset и настройки совпали) — перекрашиваем сразу сами.
          applyProfileBackground();

          return;
        }
      }
      applyProfileBackground();
    };

    try {
      chrome.runtime.sendMessage(
        { type: 'fesProfileCustomizationViewerSettingsGet', request_id: requestId },
        onResponse
      );
    } catch (error) {
      finish('viewer-send-error');
      // Reload can invalidate the context between the id check and sendMessage.
      if (!/extension context invalidated/i.test(String(error?.message || error))) throw error;
    }

    return promise;
  }

  function refreshRemoteProfileCustomization(routeMode, nickname, backgroundRefresh = false) {
    if (globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended()) return;
    if (routeMode === 'non-player' || !nickname) {
      if (
        routeMode === 'matchmaking' &&
        remoteCustomizationLoadState === 'ready' &&
        remoteBackgroundImage &&
        remoteCustomizationNickname
      ) {
        suspendRemoteProfileCustomization();
      } else {
        clearRemoteProfileCustomization();
      }

      return;
    }
    if (typeof getProfileCustomizationFetchBackendJson() !== 'function') {
      scheduleRemoteProfileCustomizationBackendRetry();

      return;
    }
    if (!profileCustomizationViewerSettingsReady) {
      // Only bootstrap automatically. A failed request is retried by an explicit
      // account/connection change or editor action, never every DOM mutation.
      if (profileCustomizationViewerSettingsRequestId === 0) {
        refreshProfileCustomizationViewerSettings();
      }
    }
    remoteCustomizationBackendRetryCount = 0;
    const requestKey = normalizeNicknameForProfileCustomization(nickname);

    if (requestKey === remoteCustomizationRequestKey) return;
    const hasSavedSameNickname =
      remoteCustomizationNickname === requestKey &&
      remoteCustomizationLoadState === 'ready' &&
      Boolean(remoteBackgroundImage);
    // The own background already stands in for this unreachable target: ask again
    // behind it without a loading status.
    const standingIn =
      remoteCustomizationNickname === requestKey && remoteCustomizationLoadState === 'unavailable';
    const wasSuspended =
      typeof remoteCustomizationSuspended !== 'undefined' && remoteCustomizationSuspended;

    if (typeof remoteCustomizationSuspended !== 'undefined') {
      remoteCustomizationSuspended = false;
    }
    const previousNickname = remoteCustomizationNickname;
    const rawOwnFallbackNickname =
      typeof ownFallbackProfile !== 'undefined'
        ? ownFallbackProfile?.nickname || ownFallbackProfile?.faceit_nickname || ''
        : '';
    const ownFallbackNickname = rawOwnFallbackNickname
      ? normalizeNicknameForProfileCustomization(rawOwnFallbackNickname)
      : '';
    const viewerNickname =
      typeof profileCustomizationViewerNickname !== 'undefined' &&
      profileCustomizationViewerNickname
        ? normalizeNicknameForProfileCustomization(profileCustomizationViewerNickname)
        : '';
    const matchesOwnFallbackAccount = viewerNickname
      ? viewerNickname === requestKey
      : typeof isOwnProfileNickname === 'function' && isOwnProfileNickname(nickname);
    const ownFallbackAsset =
      !hasSavedSameNickname &&
      profileCustomizationViewerSettingsReady &&
      matchesOwnFallbackAccount &&
      (!ownFallbackNickname || ownFallbackNickname === requestKey) &&
      typeof getOwnFallbackProfileAssetUrl === 'function'
        ? getOwnFallbackProfileAssetUrl()
        : '';

    if (ownFallbackAsset) {
      if (previousNickname && previousNickname !== requestKey) {
        profileBackgroundMediaState = 'loading';
      }
      remoteCustomizationNickname = requestKey;
      remoteBackgroundImage = ownFallbackAsset;
      remoteProfileBackgroundSettings =
        typeof normalizeRemoteProfileCustomizationSettings === 'function'
          ? normalizeRemoteProfileCustomizationSettings(ownFallbackProfile)
          : null;
      remoteProfileBackgroundDescriptor = ownFallbackProfile;
      remoteProfileCopySnapshot = null;
      remoteCustomizationLoadState = 'ready';
      cancelRemoteProfileCustomizationTransientRetry();
    }
    const keepPresentation =
      (hasSavedSameNickname && (backgroundRefresh || wasSuspended)) || Boolean(ownFallbackAsset);

    if (remoteCustomizationNickname !== requestKey) {
      remoteBackgroundImage = '';
      remoteProfileBackgroundSettings = null;
      remoteProfileBackgroundDescriptor = null;
      remoteProfileCopySnapshot = null;
      profileBackgroundMediaState = 'loading';
      faceitAbsoluteNamespace.profileBackgroundEffects?.clear();
      removeProfileBackgroundBackdrop();
      cancelRemoteProfileCustomizationTransientRetry();
    }
    remoteCustomizationNickname = requestKey;
    if (!keepPresentation && !standingIn) remoteCustomizationLoadState = 'loading';
    remoteCustomizationRequestKey = requestKey;
    // A retry still waiting belongs to the previous request: left in place it would
    // only find itself stale and block this request's own retry.
    clearTimeout(remoteCustomizationTransientRetryTimer);
    remoteCustomizationTransientRetryTimer = null;
    fetchRemoteProfileCustomization(
      nickname,
      requestKey,
      ++remoteCustomizationRequestId,
      keepPresentation,
      Boolean(ownFallbackAsset)
    );
  }

  function suspendRemoteProfileCustomization() {
    clearTimeout(remoteCustomizationBackendRetryTimer);
    remoteCustomizationBackendRetryTimer = null;
    cancelRemoteProfileCustomizationTransientRetry();
    clearRemotePremiumTimers();
    remoteCustomizationRequestKey = '';
    remoteCustomizationRequestId += 1;
    remoteCustomizationSuspended = true;
  }

  function clearRemoteProfileCustomization() {
    remoteProfileCopySnapshot = null;
    clearTimeout(remoteCustomizationBackendRetryTimer);
    remoteCustomizationBackendRetryTimer = null;
    cancelRemoteProfileCustomizationTransientRetry();
    clearRemotePremiumTimers();
    remoteCustomizationRequestKey = '';
    remoteCustomizationNickname = '';
    remoteCustomizationLoadState = 'idle';
    remoteCustomizationSuspended = false;
    remoteCustomizationRequestId += 1;
    if (!remoteBackgroundImage && !remoteProfileBackgroundSettings) return;
    remoteBackgroundImage = '';
    remoteProfileBackgroundSettings = null;
    remoteProfileBackgroundDescriptor = null;
  }

  async function fetchRemoteProfileCustomization(
    nickname,
    requestKey,
    requestId,
    keepPresentation = false,
    retryOnFailure = false
  ) {
    if (globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended()) return;
    const originalFetch = getProfileCustomizationFetchBackendJson();
    const origin = faceitAbsoluteNamespace.pageDiagnostics?.capture();
    const recordDiagnostic = (status, details = {}) =>
      recordProfileBackgroundDiagnostic(status, { request_seq: requestId, ...details }, origin);
    const fetchJson =
      typeof originalFetch === 'function'
        ? (...args) =>
            faceitAbsoluteNamespace.pageDiagnostics
              ? faceitAbsoluteNamespace.pageDiagnostics.trackRequest(
                  'profile',
                  () => originalFetch(...args),
                  origin
                )
              : originalFetch(...args)
        : originalFetch;
    const started = Date.now();
    // Only an unreachable API (no HTTP answer) or a 5xx can recover on its own; a 4xx
    // or a response the worker or this page rejects is final.
    const isOutage = (error) => error?.transport === true || Number(error?.statusCode) >= 500;
    const reportLoadFailure = (retry, outage = false) => {
      if (keepPresentation) {
        if (retry && retryOnFailure) {
          scheduleRemoteProfileCustomizationTransientRetry(
            nickname,
            requestKey,
            requestId,
            true,
            outage
          );
        }
        scheduleRemotePremiumTimers();

        return;
      }
      // An unreachable or failing API never shows as broken: the viewer's own kept
      // background stands in (as for an empty profile) and quiet retries replace it
      // with the player's own design once it loads.
      remoteCustomizationLoadState = 'unavailable';
      updateProfileBackgroundLoadStatus();
      applyProfileBackground();
      if (retry) {
        scheduleRemoteProfileCustomizationTransientRetry(
          nickname,
          requestKey,
          requestId,
          false,
          outage
        );
      }
    };

    recordDiagnostic('public-start');

    if (typeof fetchJson !== 'function') {
      reportLoadFailure(false);

      return;
    }
    let faceitPlayerId = '';

    try {
      faceitPlayerId = await readCachedProfileCustomizationPlayerId(nickname, true);
      if (!isCurrentRemoteProfileCustomizationRequest(nickname, requestKey, requestId)) return;
      let identitySource = 'browser-cache';
      let identityTiming = {};
      // The server's owner index answers without FACEIT: a miss, or an owner without
      // a design, is the authoritative empty result; unknown falls back to identity.
      const indexed = faceitPlayerId
        ? undefined
        : await readProfileIndexEntry(nickname, (request) =>
            faceitAbsoluteNamespace.pageDiagnostics
              ? faceitAbsoluteNamespace.pageDiagnostics.trackRequest('profile', request, origin, {
                  ignoreError: (error) => [404, 503].includes(Number(error?.statusCode)),
                })
              : request()
          );

      if (!isCurrentRemoteProfileCustomizationRequest(nickname, requestKey, requestId)) return;
      if (indexed === null || indexed?.customization === false) {
        recordDiagnostic('public-identity-ready', {
          duration_ms: Date.now() - started,
          identity_source: indexed ? 'player-index' : 'player-index-miss',
        });
        recordDiagnostic('public-result', {
          duration_ms: Date.now() - started,
          customization_ms: 0,
          background_active: false,
        });
        remoteProfileCopySnapshot = {
          nickname: normalizeNicknameForProfileCustomization(nickname),
          faceitPlayerId: indexed?.playerId || '',
          allowCopy: true,
          hasActive: false,
        };
        cancelRemoteProfileCustomizationTransientRetry();
        applyRemoteProfileCustomizationResult('', null, null, requestKey, requestId);

        return;
      }
      if (indexed) {
        faceitPlayerId = indexed.playerId;
        identitySource = 'player-index';
      }

      if (!faceitPlayerId) {
        const identity = await fetchJson(`/player/${encodeURIComponent(nickname)}/identity`);

        if (
          normalizeNicknameForProfileCustomization(identity?.player?.nickname) !== requestKey ||
          !isProfileCustomizationPlayerId(identity?.player?.playerId)
        ) {
          throw new Error('Invalid player identity response');
        }
        faceitPlayerId = identity.player.playerId;
        identityTiming = identity.identityTiming || {};
        identitySource = identityTiming.source || 'network';
      }
      if (!isProfileCustomizationPlayerId(faceitPlayerId))
        throw new Error('Invalid cached player identity');
      if (!isCurrentRemoteProfileCustomizationRequest(nickname, requestKey, requestId)) return;
      recordDiagnostic('public-identity-ready', {
        duration_ms: Date.now() - started,
        identity_source: identitySource,
        identity_cache_ms: Number(identityTiming.cacheMs) || 0,
        identity_queue_ms: Number(identityTiming.queueMs) || 0,
        identity_pacing_ms: Number(identityTiming.pacingMs) || 0,
        identity_faceit_ms: Number(identityTiming.faceitMs) || 0,
        identity_retry_ms: Number(identityTiming.retryMs) || 0,
        identity_joined_ms: Number(identityTiming.inFlightMs) || 0,
      });
    } catch (error) {
      if (!isCurrentRemoteProfileCustomizationRequest(nickname, requestKey, requestId)) return;
      recordDiagnostic(
        error?.statusCode === 404 ? 'public-player-not-found' : 'public-identity-error',
        { duration_ms: Date.now() - started, http_status: Number(error?.statusCode) }
      );
      // Missing identity cannot establish that the player has no customization.
      reportLoadFailure(error?.statusCode !== 404, isOutage(error));

      return;
    }
    const customizationStarted = Date.now();

    recordDiagnostic('public-customization-start');
    try {
      const descriptor = await fetchJson(
        `/extension/profile-customizations/${encodeURIComponent(faceitPlayerId)}`
      );

      if (!isCurrentRemoteProfileCustomizationRequest(nickname, requestKey, requestId)) return;
      if (!descriptor || typeof descriptor !== 'object' || !('customization' in descriptor)) {
        throw new Error('Invalid profile customization response');
      }
      if (
        descriptor.customization !== null &&
        (!descriptor.customization ||
          typeof descriptor.customization !== 'object' ||
          Array.isArray(descriptor.customization) ||
          String(descriptor.customization.faceit_player_id || '') !== faceitPlayerId)
      ) {
        throw new Error('Invalid profile customization identity');
      }
      const customization = getRemoteProfileCustomizationDescriptor(descriptor);
      const assetUrl = normalizeRemoteProfileCustomizationAssetUrl(customization, faceitPlayerId);

      if (
        !assetUrl &&
        [customization?.status, customization?.state].some((value) =>
          ['active', 'approved_active'].includes(value)
        )
      ) {
        throw new Error('Active profile customization media invalid');
      }
      const settings = assetUrl ? normalizeRemoteProfileCustomizationSettings(customization) : null;

      recordDiagnostic('public-result', {
        duration_ms: Date.now() - started,
        customization_ms: Date.now() - customizationStarted,
        background_active: Boolean(assetUrl),
      });

      remoteProfileCopySnapshot = {
        nickname: normalizeNicknameForProfileCustomization(nickname),
        faceitPlayerId,
        allowCopy: customization?.allow_copy !== false,
        hasActive: Boolean(assetUrl),
        libraryItemId:
          typeof customization?.library_item_id === 'string' ? customization.library_item_id : '',
      };

      // Терминальный исход: success или authoritative empty — ретраи стоп.
      cancelRemoteProfileCustomizationTransientRetry();
      // Fetch хранит ТОЛЬКО истину цели (Админ, 2026-09-06): scope-решение
      // и подмена своим фоном живут в рендер-резолвере
      // resolveActiveProfileBackgroundSource — он читает живой DOM (кнопка
      // «ДРУЗЬЯ» на холодной загрузке появляется ПОЗЖЕ fetch).
      applyRemoteProfileCustomizationResult(
        assetUrl,
        settings,
        customization,
        requestKey,
        requestId
      );
    } catch (error) {
      if (!isCurrentRemoteProfileCustomizationRequest(nickname, requestKey, requestId)) return;
      recordDiagnostic('public-error', {
        duration_ms: Date.now() - started,
        customization_ms: Date.now() - customizationStarted,
      });
      reportLoadFailure(true, isOutage(error));
    }
  }

  function isCurrentRemoteProfileCustomizationRequest(nickname, requestKey, requestId) {
    return (
      !globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended() &&
      requestId === remoteCustomizationRequestId &&
      requestKey === remoteCustomizationRequestKey &&
      normalizeNicknameForProfileCustomization(nickname) ===
        normalizeNicknameForProfileCustomization(getNicknameFromProfileUrl(location.pathname) || '')
    );
  }

  function isProfileCustomizationPlayerId(value) {
    return (
      typeof value === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
    );
  }

  function cancelRemoteProfileCustomizationTransientRetry() {
    clearTimeout(remoteCustomizationTransientRetryTimer);
    remoteCustomizationTransientRetryTimer = null;
    remoteCustomizationTransientRetryCount = 0;
  }

  function pauseRemoteProfileCustomizationLookup() {
    clearTimeout(remoteCustomizationBackendRetryTimer);
    remoteCustomizationBackendRetryTimer = null;
    if (
      remoteCustomizationLoadState === 'loading' ||
      remoteCustomizationLoadState === 'unavailable' ||
      remoteCustomizationTransientRetryTimer !== null
    ) {
      // Preserve the loaded presentation. Reapply will request the current
      // profile once, and any late response from this attempt is stale.
      remoteCustomizationRequestKey = '';
      remoteCustomizationRequestId += 1;
    }
    clearTimeout(remoteCustomizationTransientRetryTimer);
    remoteCustomizationTransientRetryTimer = null;
  }

  function scheduleRemoteProfileCustomizationTransientRetry(
    nickname,
    requestKey,
    requestId,
    keepPresentation = false,
    outage = false
  ) {
    if (!isCurrentRemoteProfileCustomizationRequest(nickname, requestKey, requestId)) return;
    if (remoteCustomizationTransientRetryTimer) return;
    // Behind a stand-in during an API outage keep asking at the slow pace until the
    // target answers; an answer that will not change (4xx, rejected) keeps the cap.
    const unbounded = outage && remoteCustomizationLoadState === 'unavailable';

    if (
      !unbounded &&
      remoteCustomizationTransientRetryCount >= REMOTE_CUSTOMIZATION_TRANSIENT_RETRY_MAX
    ) {
      return;
    }

    const attempt = remoteCustomizationTransientRetryCount + 1;
    // Behind a stand-in, ask again after the worker's offline window, not inside it.
    const delay =
      remoteCustomizationLoadState === 'unavailable'
        ? REMOTE_CUSTOMIZATION_UNAVAILABLE_RETRY_MS
        : REMOTE_CUSTOMIZATION_TRANSIENT_RETRY_BACKOFF_MS;

    remoteCustomizationTransientRetryTimer = setTimeout(() => {
      remoteCustomizationTransientRetryTimer = null;

      // Поколение/маршрут сменились, пока ждали — поздний ответ не применяется.
      if (!isCurrentRemoteProfileCustomizationRequest(nickname, requestKey, requestId)) return;
      // A hidden tab stops the open-ended outage retries; showing it again asks for
      // the target (handleRemotePremiumVisibilityChange).
      if (unbounded && document.hidden) return;

      remoteCustomizationTransientRetryCount = attempt;
      // A seeded or stand-in own background is already on screen: retry without a
      // loading status.
      if (!keepPresentation && remoteCustomizationLoadState !== 'unavailable') {
        remoteCustomizationLoadState = 'loading';
      }
      fetchRemoteProfileCustomization(
        nickname,
        requestKey,
        requestId,
        keepPresentation,
        keepPresentation
      );
    }, delay);
  }

  function readCachedProfileCustomizationPlayerId(nickname, freshOnly = false) {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage(
          { type: 'fesProfileCustomizationCachedPlayerIdGet', nickname, freshOnly },
          (response) => {
            resolve(
              chrome.runtime.lastError || !response?.ok ? '' : String(response.playerId || '')
            );
          }
        );
      } catch {
        // Перезагрузка/обновление расширения при открытой вкладке инвалидирует
        // контекст — sendMessage бросает синхронно в executor'е. Пустой id =
        // честное «кэша нет» (транзиент-ретрай выше догрузит), не журнал-ошибка.
        resolve('');
      }
    });
  }

  function applyRemoteProfileCustomizationResult(
    assetUrl,
    settings,
    descriptor,
    requestKey,
    requestId
  ) {
    if (
      requestId !== remoteCustomizationRequestId ||
      requestKey !== remoteCustomizationRequestKey
    ) {
      globalThis.FES_BACKGROUND_DIAGNOSTICS?.record('response-discarded', {
        ...globalThis.FES_BACKGROUND_DIAGNOSTICS?.profile(descriptor),
        surface: 'profile',
        operation: 'read',
        outcome: 'discarded',
        reason: 'request-superseded',
      });

      return;
    }
    remoteCustomizationLoadState = assetUrl ? 'ready' : 'empty';
    updateProfileBackgroundLoadStatus();
    if (
      typeof profileCustomizationViewerPlayerId !== 'undefined' &&
      profileCustomizationViewerPlayerId &&
      descriptor &&
      descriptor.faceit_player_id === profileCustomizationViewerPlayerId &&
      typeof ownFallbackProfile !== 'undefined'
    ) {
      const nextRevision = Number(descriptor.revision || 0);
      const currentRevision = Number(ownFallbackProfile?.revision || 0);

      if (!ownFallbackProfile || nextRevision >= currentRevision) {
        ownFallbackProfile = descriptor;
      }
    }
    if (
      remoteBackgroundImage === assetUrl &&
      JSON.stringify(remoteProfileBackgroundSettings) === JSON.stringify(settings) &&
      JSON.stringify(remoteProfileBackgroundDescriptor) === JSON.stringify(descriptor)
    ) {
      scheduleRemotePremiumTimers();

      return;
    }
    remoteBackgroundImage = assetUrl;
    remoteProfileBackgroundSettings = settings;
    remoteProfileBackgroundDescriptor = descriptor;
    scheduleRemotePremiumTimers();
    applyProfileBackground();
  }

  function clearRemotePremiumTimers() {
    clearTimeout(remotePremiumExpiryTimer);
    clearTimeout(remotePremiumRefreshTimer);
    remotePremiumExpiryTimer = null;
    remotePremiumRefreshTimer = null;
  }

  function scheduleRemotePremiumTimers() {
    clearRemotePremiumTimers();
    if (globalThis.FACEIT_ABSOLUTE?.config?.premiumSubscriptionEnabled === false) return;
    if (
      globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended() ||
      document.hidden ||
      !profileBackgroundExtensionEnabled ||
      getProfileBackgroundRouteMode(location.pathname) === 'non-player'
    ) {
      return;
    }
    const descriptor = resolveActiveProfileBackgroundSource().descriptor;
    const premiumUntil = getProfileBackgroundPremiumUntil(descriptor);
    const premiumActive = isProfileBackgroundPremiumActive(descriptor);

    if (premiumActive && premiumUntil > Date.now()) {
      remotePremiumExpiryTimer = setTimeout(
        () => {
          remotePremiumExpiryTimer = null;
          refreshResolvedPremiumProfileSource();
          applyProfileBackground();
          scheduleRemotePremiumTimers();
        },
        Math.min(2_147_000_000, premiumUntil - Date.now() + 25)
      );
    }
    if (premiumActive || !hasSavedPremiumProfileBackgroundChoice(descriptor)) return;
    remotePremiumRefreshTimer = setTimeout(() => {
      remotePremiumRefreshTimer = null;
      if (
        document.hidden ||
        !profileBackgroundExtensionEnabled ||
        getProfileBackgroundRouteMode(location.pathname) === 'non-player'
      ) {
        return;
      }
      refreshResolvedPremiumProfileSource();
    }, REMOTE_PREMIUM_REFRESH_MS);
  }

  function refreshResolvedPremiumProfileSource() {
    const source = resolveActiveProfileBackgroundSource();

    // A stand-in for an unreachable target is not the answer: ask for the target again.
    if (source.isOwnFallback && remoteCustomizationLoadState !== 'unavailable') {
      void refreshProfileCustomizationViewerSettings().then((ready) => {
        if (ready) scheduleRemotePremiumTimers();
      });

      return;
    }
    remoteCustomizationRequestKey = '';
    refreshRemoteProfileCustomization(
      getProfileBackgroundRouteMode(location.pathname),
      getNicknameFromProfileUrl(location.pathname) || '',
      Boolean(source.asset)
    );
  }

  function handleRemotePremiumVisibilityChange() {
    if (globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended()) return;
    if (document.hidden) {
      clearRemotePremiumTimers();

      return;
    }
    if (
      !profileBackgroundExtensionEnabled ||
      getProfileBackgroundRouteMode(location.pathname) === 'non-player'
    ) {
      return;
    }
    if (!profileCustomizationViewerSettingsReady) {
      recoverProfileCustomizationViewerSettings();
    } else {
      refreshResolvedPremiumProfileSource();
    }
    applyProfileBackground();
  }

  function getRemoteProfileCustomizationDescriptor(value) {
    return value?.customization && typeof value.customization === 'object'
      ? value.customization
      : value;
  }

  function normalizeRemoteProfileCustomizationSettings(descriptor) {
    const rawSettings = globalThis.FES_PROFILE_MATERIAL_SETTINGS.migrate(
      getRemoteProfileCustomizationSettingsSource(descriptor)
    );
    const settings = createDefaultRemoteProfileBackgroundSettings();

    if (!rawSettings) return settings;

    settings[MATERIAL_MODE_STORAGE_KEY] =
      rawSettings[MATERIAL_MODE_STORAGE_KEY] === 'glass' ? 'glass' : 'normal';
    for (const key of [PANEL_COLOR_STORAGE_KEY, CARD_COLOR_STORAGE_KEY]) {
      settings[key] = normalizeOutlineColor(rawSettings[key], '');
    }
    settings[FULLSCREEN_STORAGE_KEY] = Boolean(rawSettings[FULLSCREEN_STORAGE_KEY]);
    settings[BACKDROP_OPACITY_STORAGE_KEY] = normalizeOpacity(
      rawSettings[BACKDROP_OPACITY_STORAGE_KEY],
      DEFAULT_BACKDROP_OPACITY
    );
    settings[PANEL_OPACITY_STORAGE_KEY] = normalizeOpacity(
      rawSettings[PANEL_OPACITY_STORAGE_KEY],
      DEFAULT_PANEL_OPACITY
    );
    settings[CARD_OPACITY_STORAGE_KEY] = normalizeOpacity(
      rawSettings[CARD_OPACITY_STORAGE_KEY],
      DEFAULT_CARD_OPACITY
    );
    settings[OUTLINE_OPACITY_STORAGE_KEY] = normalizeOpacity(
      rawSettings[OUTLINE_OPACITY_STORAGE_KEY],
      DEFAULT_OUTLINE_OPACITY
    );
    settings[OUTLINE_WIDTH_STORAGE_KEY] = normalizeOutlineWidth(
      rawSettings[OUTLINE_WIDTH_STORAGE_KEY],
      DEFAULT_OUTLINE_WIDTH
    );
    settings[OUTLINE_COLOR_STORAGE_KEY] = normalizeOutlineColor(
      rawSettings[OUTLINE_COLOR_STORAGE_KEY],
      DEFAULT_OUTLINE_COLOR
    );
    settings[TEXT_COLOR_STORAGE_KEY] = normalizeOutlineColor(
      rawSettings[TEXT_COLOR_STORAGE_KEY],
      ''
    );
    settings[FONT_ASSET_STORAGE_KEY] = FONT_ASSET_PATTERN.test(
      String(rawSettings[FONT_ASSET_STORAGE_KEY] || '')
    )
      ? rawSettings[FONT_ASSET_STORAGE_KEY]
      : '';
    settings[MATCH_HISTORY_RESULT_OUTLINES_STORAGE_KEY] =
      rawSettings[MATCH_HISTORY_RESULT_OUTLINES_STORAGE_KEY] !== false;
    settings[OUTLINE_GLOW_STORAGE_KEY] = rawSettings[OUTLINE_GLOW_STORAGE_KEY] === true;
    settings[OUTLINE_GLOW_INTENSITY_STORAGE_KEY] = normalizeOpacity(
      rawSettings[OUTLINE_GLOW_INTENSITY_STORAGE_KEY],
      DEFAULT_OUTLINE_GLOW_INTENSITY
    );
    settings[TEXT_GLOW_STORAGE_KEY] = rawSettings[TEXT_GLOW_STORAGE_KEY] === true;
    settings[TEXT_GLOW_INTENSITY_STORAGE_KEY] = normalizeOpacity(
      rawSettings[TEXT_GLOW_INTENSITY_STORAGE_KEY],
      DEFAULT_OUTLINE_GLOW_INTENSITY
    );
    settings[PARALLAX_STORAGE_KEY] =
      rawSettings[PARALLAX_STORAGE_KEY] === true ||
      (rawSettings[PARALLAX_STORAGE_KEY] === undefined &&
        rawSettings[EFFECT_STORAGE_KEY] === 'parallax');
    settings[DESATURATE_STORAGE_KEY] = rawSettings[DESATURATE_STORAGE_KEY] === true;
    settings[EFFECT_STORAGE_KEY] = ['none', 'stars', 'glow'].includes(
      rawSettings[EFFECT_STORAGE_KEY]
    )
      ? rawSettings[EFFECT_STORAGE_KEY]
      : 'none';
    settings[EFFECT_COLOR_STORAGE_KEY] = normalizeOutlineColor(
      rawSettings[EFFECT_COLOR_STORAGE_KEY],
      '#dbeafe'
    );
    settings[EFFECT_INTENSITY_STORAGE_KEY] = normalizeOpacity(
      rawSettings[EFFECT_INTENSITY_STORAGE_KEY],
      0.55
    );

    return settings;
  }

  function getRemoteProfileCustomizationSettingsSource(descriptor) {
    if (!descriptor || typeof descriptor !== 'object') return null;
    if (descriptor.settings && typeof descriptor.settings === 'object') return descriptor.settings;
    if (
      descriptor.asset_descriptor?.settings &&
      typeof descriptor.asset_descriptor.settings === 'object'
    ) {
      return descriptor.asset_descriptor.settings;
    }
    if (
      EFFECT_STORAGE_KEY in descriptor ||
      EFFECT_COLOR_STORAGE_KEY in descriptor ||
      EFFECT_INTENSITY_STORAGE_KEY in descriptor
    ) {
      return descriptor;
    }

    return null;
  }

  function normalizeRemoteProfileCustomizationAssetUrl(descriptor, faceitPlayerId) {
    if (!descriptor || typeof descriptor !== 'object') return '';
    const source = String(descriptor.source || '');
    const profileContract = String(descriptor.profile_contract || '');
    const isLegacyRemoteCustomization = source === 'remote' && !profileContract;
    const isCanonicalProfileCustomization =
      (source === 'synced_profile' || source === 'profile_library_apply') &&
      profileContract === 'player_profile_customizations_v1';

    if (!isLegacyRemoteCustomization && !isCanonicalProfileCustomization) return '';
    if (String(descriptor.faceit_player_id || '') !== String(faceitPlayerId)) return '';
    const status = String(descriptor.status || '');
    const state = String(descriptor.state || '');
    const activeStatus = isCanonicalProfileCustomization ? 'active' : 'approved_active';

    if (status !== activeStatus && state !== activeStatus) return '';
    if ((status && status !== activeStatus) || (state && state !== activeStatus)) {
      return '';
    }

    return getAllowedRemoteProfileCustomizationAssetUrl(descriptor.asset_url);
  }

  function getProfileCustomizationFetchBackendJson() {
    return faceitAbsoluteNamespace.backend?.fetchBackendJson;
  }

  /**
   * @param {string} nickname Nickname from the profile URL.
   * @param {Function} track Wraps the network request for page diagnostics.
   * @returns {Promise<object|null|undefined>} Index entry, `null` for "no design and
   *   no clan tag", `undefined` when the index cannot answer.
   */
  async function readProfileIndexEntry(nickname, track) {
    const lookup = faceitAbsoluteNamespace.backend?.lookupPlayerIndex;

    if (typeof lookup !== 'function') return undefined;
    try {
      const found = await lookup([nickname], track);
      const key = normalizeNicknameForProfileCustomization(nickname);

      return found?.has(key) ? found.get(key) : undefined;
    } catch {
      return undefined;
    }
  }

  function scheduleRemoteProfileCustomizationBackendRetry() {
    if (remoteCustomizationBackendRetryTimer || remoteCustomizationBackendRetryCount >= 10) return;
    remoteCustomizationBackendRetryCount += 1;
    remoteCustomizationBackendRetryTimer = setTimeout(() => {
      remoteCustomizationBackendRetryTimer = null;
      applyProfileBackground();
    }, 300);
  }

  function getAllowedRemoteProfileCustomizationAssetUrl(value) {
    try {
      const url = new URL(String(value || ''));

      if (url.protocol !== 'https:') return '';
      if (!REMOTE_CUSTOMIZATION_ALLOWED_ASSET_ORIGINS.has(url.origin)) return '';

      return url.href;
    } catch {
      return '';
    }
  }

  function isOwnProfileNickname(nickname) {
    if (!nickname) return false;
    const normalizedPathNickname = normalizeNicknameForProfileCustomization(nickname);
    const ownNickname =
      typeof getOwnNicknameFromFaceitPage === 'function' ? getOwnNicknameFromFaceitPage() : '';

    return Boolean(
      ownNickname &&
      normalizeNicknameForProfileCustomization(ownNickname) === normalizedPathNickname
    );
  }

  // Признак КОНКРЕТНОГО ряда действий (не любого блока с меткой): внутри
  // есть видимый edit-контроль. Отсекает случайные мелкие помеченные блоки
  // (урок «кнопка в конце страницы», 2026-09-10).
  function hasVisibleProfileEditControlWithin(container) {
    for (const element of container.querySelectorAll('a, button, [role="button"], span')) {
      if (!element.getClientRects?.().length) continue;
      if (element.closest?.('.fes-root')) continue;

      const text = String(element.textContent || '')
        .trim()
        .replace(/\s+/g, ' ');
      const aria = String(element.getAttribute?.('aria-label') || '').trim();
      const title = String(element.getAttribute?.('title') || '').trim();

      if (
        [text, aria, title].some((value) =>
          /^(edit profile|редактировать профиль|ред\. профиль)$/i.test(value)
        )
      ) {
        return true;
      }
    }

    return false;
  }

  function normalizeNicknameForProfileCustomization(value) {
    return String(value || '')
      .trim()
      .toLowerCase();
  }

  function normalizeOpacity(value, fallback) {
    const opacity = Number(value);

    return Number.isFinite(opacity) ? Math.min(Math.max(opacity, 0), 1) : fallback;
  }

  function normalizeOutlineWidth(value, fallback) {
    const width = Number(value);

    return Number.isFinite(width) ? Math.min(Math.max(width, 0), 6) : fallback;
  }

  function normalizeOutlineColor(value, fallback) {
    const color = String(value || '').trim();

    return /^#[0-9a-f]{6}$/i.test(color) ? color.toLowerCase() : fallback;
  }

  function hexToRgb(value) {
    const color = normalizeOutlineColor(value, '#ffffff');

    return `${parseInt(color.slice(1, 3), 16)}, ${parseInt(color.slice(3, 5), 16)}, ${parseInt(
      color.slice(5, 7),
      16
    )}`;
  }

  // Нативная колонка профиля плавает по ширине и позиции (1030–1092px по
  // вьюпорту), а видимые карточки FACEIT утоплены в неё на внутренний
  // паддинг. Меряем видимую карточку сезонной колонки (точка отсчёта —
  // края контента FACEIT), фолбэк — сама колонка. Вызывается из нескольких
  // точек: холодный старт, каждый apply-проход (мутации DOM) и resize —
  // plain location.reload() должен получать те же значения.

  // Латч метрик колонки: источник не понижается (карточка > фолбэк), новое
  // значение подтверждается двумя последовательными проходами. Замер — от
  // самого широкого видимого кандидата (реальная колонка шире копии
  // ContextualView-оверлея; скрытые копии дают width 0). Через
  // route-reset НЕ сбрасываем: flicker никнейма в SPA-переходе обнулял латч
  // каждые ~2.6с и впускал rank-1 фолбэк — чередование 1092/1074
  // (verifier addendum 92). Мгновенное boot-значение даёт sessionStorage-кэш
  // ширины профиля (карточки FACEIT рендерятся только на 9-11й секунде —
  // без кэша блоки сидели на фолбэке 1074/9 всё это время).
  const PROFILE_COLUMN_METRICS_CACHE_PREFIX = 'fes-profile-column-metrics:';

  function readCachedColumnMetricsState() {
    const nickname = getNicknameFromProfileUrl(location.pathname);

    if (!nickname) return { rank: 0, width: 0, pendingWidth: 0 };
    try {
      const raw = window.sessionStorage.getItem(
        PROFILE_COLUMN_METRICS_CACHE_PREFIX + nickname.toUpperCase()
      );
      const cached = raw ? JSON.parse(raw) : null;

      if (
        cached &&
        Number.isFinite(cached.width) &&
        cached.width >= 600 &&
        Number.isFinite(cached.left) &&
        cached.left >= 0
      ) {
        // Кэш писан только с карточного замера (rank 2) — фолбэк его не
        // перебьёт, первое же подтверждение реальных карточек проверит.
        return { rank: 2, width: Math.round(cached.width), pendingWidth: 0, left: cached.left };
      }
    } catch {
      /* приватный режим/квота — холодный старт */
    }

    return { rank: 0, width: 0, pendingWidth: 0 };
  }

  let profileColumnMetricsState = readCachedColumnMetricsState();

  // Холодная загрузка: вар в DOM ещё пуст, а карточки придут только на
  // 9-11й секунде — пишем кэшированное значение сразу (оно писано только
  // с карточного замера прошлого визита этого профиля).
  if (profileColumnMetricsState.rank === 2) {
    document.documentElement.style.setProperty(
      '--fes-profile-background-main-column-width',
      `${profileColumnMetricsState.width}px`
    );
    document.documentElement.style.setProperty(
      '--fes-profile-background-main-column-left',
      `${profileColumnMetricsState.left}px`
    );
  }

  function persistColumnMetrics(width, left) {
    const nickname = getNicknameFromProfileUrl(location.pathname);

    if (!nickname) return;
    try {
      window.sessionStorage.setItem(
        PROFILE_COLUMN_METRICS_CACHE_PREFIX + nickname.toUpperCase(),
        JSON.stringify({ width, left })
      );
    } catch {
      /* приватный режим/квота — просто без кэша */
    }
  }

  function findVisibleColumnCandidate(selector) {
    let best = null;
    let bestWidth = 0;
    const searchRoot =
      faceitAbsoluteNamespace.profilePlacement?.getContextualViewContentRoot() || document;

    for (const candidate of searchRoot.querySelectorAll(selector)) {
      if (!isVisibleElement(candidate)) continue;
      const rect = candidate.getBoundingClientRect();

      if (rect.width < 600) continue;
      if (rect.width > bestWidth) {
        best = candidate;
        bestWidth = rect.width;
      }
    }

    return best;
  }

  // Reads only. The variables these metrics feed size only our .fes-inline
  // blocks, so a caller may measure before its own root writes: each write
  // followed by a read forced a whole-document style recalc (two per first pass).
  function measureProfileMainColumnMetrics() {
    // Замер НЕ зависит от того, где сейчас стоит наш root: в ранней
    // гидрации он может быть stranded в копии ContextualView-оверлея
    // (SPA рендерит профиль дважды), и скоп от root мерял колонку
    // оверлея — мусор 1074/444 при реальных 1092/0 (verifier RUN2,
    // addendum 91). Дискриминатор копий: реальная колонка — САМАЯ
    // широкая из видимых (скрытые копии дают width 0 и пропускаются).
    const cardHit = findVisibleColumnCandidate(
      "[class*='CardStack-sc'] [class*='LastSeasonCard'], [class*='CardStack-sc'] [class*='Card-sc-e4af1aca']"
    );
    const nativeColumn =
      cardHit ||
      findVisibleColumnCandidate("[class*='MainSection']") ||
      findVisibleColumnCandidate("[class*='CardStack-sc']");

    if (!nativeColumn) return null;

    const columnRect = nativeColumn.getBoundingClientRect();
    const columnWidth = Math.round(columnRect.width);

    if (columnWidth < 600) return null;

    // Left — отступ карточки от своего контейнера (stack/MainSection):
    // позиция страницы и перемещения нашего root на значение не влияют.
    const container =
      nativeColumn.closest("[class*='CardStack-sc']") ||
      nativeColumn.closest("[class*='MainSection']") ||
      nativeColumn.parentElement;
    const columnLeft = container
      ? Math.round(columnRect.x - container.getBoundingClientRect().x)
      : 0;

    return { sourceRank: cardHit ? 2 : 1, columnWidth, columnLeft };
  }

  function syncProfileMainColumnMetrics(metrics = measureProfileMainColumnMetrics()) {
    if (!metrics) return;
    const { sourceRank, columnWidth, columnLeft } = metrics;
    const state = profileColumnMetricsState;

    // Источник не понижается: после удачного замера по нативной карточке
    // фолбэк (MainSection/CardStack, исторические 1074/9) игнорируется.
    if (sourceRank < state.rank) return;

    // Монотонность в пределах загрузки страницы: подтверждённую карточную
    // ширину не понижают значения мельче на полосу скроллбара (~18px) —
    // это скроллбар-деградация или гидратационные копии карточек (1074
    // против 1092, verifier addendum 93: rank-2-класс в окне гидрации
    // проходил двухпроходное подтверждение). Реальное изменение лейаута
    // (>24px, например ресайз окна) проходит обычным подтверждением.
    if (sourceRank === 2 && state.rank === 2) {
      const smallerBy = state.width - columnWidth;

      if (smallerBy > 0 && smallerBy <= 24) return;
    }

    // Чередующиеся значения (фидбек-цикл) не подтверждаются двумя проходами
    // подряд — вар замирает на последнем стабильном значении, layout
    // успокаивается, замеры сходятся. Первый замер и апгрейд источника
    // пишутся сразу (быстрый первый paint).
    if (columnWidth !== state.width && sourceRank === state.rank) {
      if (state.pendingWidth !== columnWidth) {
        state.pendingWidth = columnWidth;

        return;
      }
    }

    const html = document.documentElement;

    html.style.setProperty('--fes-profile-background-main-column-width', `${columnWidth}px`);

    // Диагностика (по флагу): имена boot-писателей ширины одним reload'ом.
    if (window.sessionStorage.getItem('fes-debug-column-metrics') === '1') {
      console.info(
        `[fes-col-metrics] w=${columnWidth} l=${columnLeft} rank=${sourceRank} t=${Math.round(performance.now())}ms`,
        new Error('trace').stack
      );
    }

    if (columnLeft >= 0) {
      html.style.setProperty('--fes-profile-background-main-column-left', `${columnLeft}px`);
    }

    persistColumnMetrics(columnWidth, columnLeft >= 0 ? columnLeft : 0);
    profileColumnMetricsState = { rank: sourceRank, width: columnWidth, pendingWidth: 0 };
  }

  function applyNavigationAccents(color = navigationAccentColor) {
    const root = document.documentElement;

    navigationAccentColor = normalizeOutlineColor(color, DEFAULT_OUTLINE_COLOR);
    root.classList.toggle('fes-navigation-accents-enabled', profileBackgroundExtensionEnabled);
    if (!profileBackgroundExtensionEnabled) {
      root.style.removeProperty('--fes-navigation-accent');
      root.style.removeProperty('--fes-navigation-accent-source');
      root.style.removeProperty('--fes-navigation-accent-contrast');

      return;
    }
    ensureGameBadgeFilter();
    scheduleGameBadgeInk();
    root.style.setProperty('--fes-navigation-accent', navigationAccentColor);
    root.style.setProperty('--fes-navigation-accent-source', navigationAccentColor);
    root.style.setProperty(
      '--fes-navigation-accent-contrast',
      getLobbyAccentContrast(navigationAccentColor, 1, '#060606')
    );
  }

  // Profile game badges (selector left of «Итоги» and its menu) are SVGs of a colored circle
  // with a white mark. content.css fills their square with the accent and passes the image
  // through this filter: a pixel's darkest channel tells how much of the white mark covers it
  // (each game's circle has a channel at or below 0.28), so the mark keeps its own antialiased
  // edges and is flooded with --fes-game-badge-ink. Static markup, added once.
  const GAME_BADGE_FILTER_ID = 'fes-game-badge-ink';
  const ACCENT_TINT_FILTER_ID = 'fes-accent-tint';
  const ACCENT_LOGO_FILTER_ID = 'fes-accent-logo-tint';
  const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
  // Each channel copied into r, g and b; alpha kept.
  const GAME_BADGE_CHANNELS = [
    ['red', '1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 0 0 0 1 0'],
    ['green', '0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 0 0 1 0'],
    ['blue', '0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 0 1 0'],
  ];
  // WCAG 1.4.11: the mark needs 3:1 against its square, else it takes black or white.
  const GAME_BADGE_MIN_CONTRAST = 3;
  let gameBadgeInkFrame = 0;

  function ensureGameBadgeFilter() {
    if (document.getElementById(GAME_BADGE_FILTER_ID)) return;
    const node = (name, attributes) => {
      const element = document.createElementNS(SVG_NAMESPACE, name);

      for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);

      return element;
    };
    const svg = node('svg', { 'aria-hidden': 'true', focusable: 'false', class: 'fes-svg-defs' });
    const filter = node('filter', {
      id: GAME_BADGE_FILTER_ID,
      x: '0',
      y: '0',
      width: '1',
      height: '1',
      'color-interpolation-filters': 'sRGB',
    });

    filter.append(
      ...GAME_BADGE_CHANNELS.map(([result, values]) =>
        node('feColorMatrix', { in: 'SourceGraphic', type: 'matrix', values, result })
      ),
      node('feBlend', { in: 'red', in2: 'green', mode: 'darken', result: 'redGreen' }),
      node('feBlend', { in: 'redGreen', in2: 'blue', mode: 'darken', result: 'darkest' }),
      // Coverage = (darkest - 0.28) / 0.72 as alpha.
      node('feColorMatrix', {
        in: 'darkest',
        type: 'matrix',
        values: '0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.389 0 0 0 -0.389',
        result: 'mark',
      }),
      node('feFlood', { result: 'ink' }),
      node('feComposite', { in: 'ink', in2: 'mark', operator: 'in' })
    );
    // Accent tint for FACEIT's blue match-search spinner: the blue channel (1 at #00A3FF,
    // 0.4 at #004166) scales the accent flood, alpha stays the source's.
    const tint = node('filter', {
      id: ACCENT_TINT_FILTER_ID,
      x: '0',
      y: '0',
      width: '1',
      height: '1',
      'color-interpolation-filters': 'sRGB',
    });

    tint.append(
      node('feColorMatrix', {
        in: 'SourceGraphic',
        type: 'matrix',
        values: '0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 0 1 0',
        result: 'level',
      }),
      node('feFlood', { result: 'accent' }),
      node('feBlend', { in: 'accent', in2: 'level', mode: 'multiply', result: 'painted' }),
      node('feComposite', { in: 'painted', in2: 'SourceAlpha', operator: 'in' })
    );
    // Accent tint for club avatars of any colour: the brightest channel scales the accent
    // flood, so a saturated or white logo takes the full accent and its dark parts stay dark.
    const logoTint = node('filter', {
      id: ACCENT_LOGO_FILTER_ID,
      x: '0',
      y: '0',
      width: '1',
      height: '1',
      'color-interpolation-filters': 'sRGB',
    });

    // Opaque channel copies, so the blends compare plain channel values and soft logo edges
    // take no accent fringe; SourceAlpha restores the edges at the end.
    logoTint.append(
      ...GAME_BADGE_CHANNELS.map(([result, values]) =>
        node('feColorMatrix', {
          in: 'SourceGraphic',
          type: 'matrix',
          values: values.replace(/1 0$/, '0 1'),
          result,
        })
      ),
      node('feBlend', { in: 'red', in2: 'green', mode: 'lighten', result: 'redGreen' }),
      node('feBlend', { in: 'redGreen', in2: 'blue', mode: 'lighten', result: 'level' }),
      node('feFlood', { result: 'accent' }),
      node('feBlend', { in: 'accent', in2: 'level', mode: 'multiply', result: 'painted' }),
      node('feComposite', { in: 'painted', in2: 'SourceAlpha', operator: 'in' })
    );
    svg.append(filter, tint, logoTint);
    (document.body || document.documentElement).append(svg);
    scheduleGameBadgeInk();
  }

  /**
   * @param {string} value Computed CSS color: rgb()/rgba() or color(srgb …).
   * @returns {number[] | null} sRGB channels 0–255, or null when absent or transparent.
   */
  function readComputedRgb(value) {
    const match = /(rgba?|color)\(([^)]+)\)/.exec(value || '');

    if (!match) return null;
    const parts = match[2].split(/[\s,/]+/).filter(Boolean);
    const isSrgb = match[1] === 'color';

    if (isSrgb && parts.shift() !== 'srgb') return null;
    const [red, green, blue, alpha = 1] = parts.map(Number);

    return alpha > 0 ? [red, green, blue].map((part) => part * (isSrgb ? 255 : 1)) : null;
  }

  function relativeLuminance(rgb) {
    return rgb.reduce((sum, channel, index) => {
      const value = Math.min(255, Math.max(0, channel)) / 255;
      const linear = value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;

      return sum + linear * [0.2126, 0.7152, 0.0722][index];
    }, 0);
  }

  // The ink is the text color while it reads on the square, else the square's contrast color.
  // Both come resolved from probes content.css colors (the defs <svg> and the filter), so every
  // source of the square color (accent, profile outline, desaturation) is already applied.
  function syncGameBadgeInk() {
    gameBadgeInkFrame = 0;
    const filter = document.getElementById(GAME_BADGE_FILTER_ID);
    const fill = filter && readComputedRgb(getComputedStyle(filter.parentElement).color);

    if (!fill) return;
    const text = readComputedRgb(getComputedStyle(filter).color);
    const fillLuminance = relativeLuminance(fill);
    const textLuminance = text ? relativeLuminance(text) : fillLuminance;
    const ratio =
      (Math.max(fillLuminance, textLuminance) + 0.05) /
      (Math.min(fillLuminance, textLuminance) + 0.05);
    let ink = fillLuminance > 0.179 ? '#060606' : '#ffffff';

    if (text && ratio >= GAME_BADGE_MIN_CONTRAST) ink = `rgb(${text.map(Math.round).join(', ')})`;
    // Only the filter reads the ink: on the root the write would restyle the whole page.
    filter.parentElement.style.setProperty('--fes-game-badge-ink', ink);
  }

  function scheduleGameBadgeInk() {
    if (gameBadgeInkFrame || !document.getElementById(GAME_BADGE_FILTER_ID)) return;
    gameBadgeInkFrame = requestAnimationFrame(syncGameBadgeInk);
  }

  function getLobbyAccentContrast(color, opacity = 1, darkColor = '#111214') {
    const channels = hexToRgb(color).split(',').map(Number);
    const luminance = channels.reduce((sum, channel, index) => {
      const value = (channel * opacity + 21 * (1 - opacity)) / 255;
      const linear = value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;

      return sum + linear * [0.2126, 0.7152, 0.0722][index];
    }, 0);

    return luminance > 0.179 ? darkColor : '#ffffff';
  }

  function applyLobbyAccentContrast(color, opacity) {
    const style = document.documentElement.style;

    style.setProperty('--fes-lobby-accent-contrast', getLobbyAccentContrast(color));
    style.setProperty(
      '--fes-matchmaking-button-contrast',
      getLobbyAccentContrast(color, 1, '#000000')
    );
    style.setProperty('--fes-lobby-card-accent-contrast', getLobbyAccentContrast(color, opacity));
  }

  // Soft halo in the outline color around every outlined surface; the popup's
  // strength (0–1) widens and brightens it. Without a visible outline (width or
  // opacity 0) there is nothing to glow, matching the live rim. `desaturate` is
  // the flag the ring itself is painted with.
  function applyProfileOutlineGlow(settings, desaturate) {
    const style = document.documentElement.style;
    const width = settings ? Number(settings[OUTLINE_WIDTH_STORAGE_KEY]) : 0;
    const opacity = settings ? Number(settings[OUTLINE_OPACITY_STORAGE_KEY]) : 0;
    const active = settings?.[OUTLINE_GLOW_STORAGE_KEY] === true && width > 0 && opacity > 0;
    const strength = active
      ? normalizeOpacity(
          settings[OUTLINE_GLOW_INTENSITY_STORAGE_KEY],
          DEFAULT_OUTLINE_GLOW_INTENSITY
        )
      : 0;
    const blur = Math.round((8 + 4 * width) * (0.5 + strength));
    const spread = Math.ceil(width / 2);
    const shape = `0 0 ${blur}px ${spread}px`;
    const alpha = Math.min(1, (0.45 + 0.55 * opacity) * 2 * strength);
    const rgb = active ? profilePaintRgb(settings[OUTLINE_COLOR_STORAGE_KEY], desaturate) : '';
    const paint = (value) => `rgba(${rgb}, ${value.toFixed(2)})`;
    // The edge glows both ways: an outer halo and a softer inner one along the ring.
    const innerBlur = Math.round(blur * 0.75);
    const outer = `${shape} ${paint(alpha)}`;
    const inner = `inset 0 0 ${innerBlur}px 0 ${paint(alpha * 0.7)}`;
    const set = (name, value, off) =>
      style.setProperty(`--fes-profile-background-outline-glow${name}`, active ? value : off);

    // Classic panels take both layers; a live surface casts the outer one while its
    // fill (which covers the surface's own inset paint) carries the inner one.
    set('', `${outer}, ${inner}`, '0 0 #0000');
    set('-outer', outer, '0 0 #0000');
    set('-inner', inner, 'inset 0 0 #0000');
    // Match rows sit 4px apart and lobby columns keep only 12px of room, so there the
    // halo stays short. The header and plain rows take the panel color; result rows
    // mix their own win/loss color.
    const rowBlur = Math.min(blur, 10);
    const rowShape = `0 0 ${rowBlur}px ${spread}px`;
    const rowInnerShape = `inset 0 0 ${Math.min(innerBlur, 10)}px 0`;
    const rowOuter = `${rowShape} ${paint(alpha)}`;
    const rowInner = `${rowInnerShape} ${paint(alpha * 0.7)}`;

    set('-row', `${rowOuter}, ${rowInner}`, '0 0 #0000');
    set('-row-outer', rowOuter, '0 0 #0000');
    set('-row-inner', rowInner, 'inset 0 0 #0000');
    set('-row-shape', rowShape, '0 0 0 0');
    set('-row-inner-shape', rowInnerShape, 'inset 0 0 0 0');
    style.setProperty(
      '--fes-profile-background-outline-glow-mix',
      `${Math.round(Math.min(1, 1.4 * strength) * 100)}%`
    );
    style.setProperty(
      '--fes-profile-background-outline-glow-mix-inner',
      `${Math.round(Math.min(1, 1.4 * strength) * 65)}%`
    );
    // A native 1px border painted as the ring's outer pixel sits outside both
    // halos; it adds the inner halo's edge strength (about half its alpha) so the
    // ring has no dark seam. A zero-width outline keeps that border invisible.
    if (!settings) {
      style.removeProperty('--fes-profile-background-outline-edge-opacity');
    } else {
      const ring = width > 0 && opacity > 0 ? Math.min(1, opacity) : 0;
      const edge = active ? alpha * 0.35 : 0;

      style.setProperty(
        '--fes-profile-background-outline-edge-opacity',
        (1 - (1 - ring) * (1 - edge)).toFixed(3)
      );
    }
    // Room the scrolling profile column keeps beside its panels so halos are not cut;
    // capped below FACEIT's 40px gap to the side column so it never covers it.
    style.setProperty(
      '--fes-profile-background-outline-glow-room',
      `${active ? Math.min(36, blur + spread) : 0}px`
    );
    setProfileBackgroundRootClass(OUTLINE_GLOW_CLASS_NAME, active);
  }

  /**
   * @param {string} paintRgb Rendered "r, g, b" outline paint from profilePaintRgb.
   * @returns {string} Readable text colour for a surface filled with that paint.
   */
  function profilePaintContrast(paintRgb) {
    const hex = paintRgb
      .split(',')
      .map((channel) => Number(channel).toString(16).padStart(2, '0'))
      .join('');

    return getLobbyAccentContrast(`#${hex}`);
  }

  // Convert rendered paint only; owner settings retain their original colors.
  /**
   * @param {string} color Saved hexadecimal color.
   * @param {boolean} desaturate Whether the active profile requests grayscale.
   * @returns {string}
   */

  function profilePaintRgb(color, desaturate) {
    const rgb = hexToRgb(color);
    const route = getProfileBackgroundRouteMode(location.pathname);

    if (!desaturate || !['profile-surface', 'profile-passive-subroute'].includes(route)) return rgb;
    const [r, g, b] = rgb.split(',').map(Number);
    const gray = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);

    return `${gray}, ${gray}, ${gray}`;
  }

  function applyProfileGlassVariables(settings) {
    const root = document.documentElement;
    const route = getProfileBackgroundRouteMode(location.pathname);
    const glass =
      settings?.[MATERIAL_MODE_STORAGE_KEY] === 'glass' &&
      !globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isActive();

    root.classList.toggle('fes-profile-material-glass', glass);
    const values = settings || createDefaultRemoteProfileBackgroundSettings();
    const desaturate = values[DESATURATE_STORAGE_KEY] === true;

    // Unset colors retain each surface's native shade. Ordinary colors must not
    // tint glass fallbacks or leak into home/matchmaking after a route change.
    for (const [key, property] of [
      [PANEL_COLOR_STORAGE_KEY, '--fes-profile-background-panel-rgb'],
      [CARD_COLOR_STORAGE_KEY, '--fes-profile-background-card-rgb'],
    ]) {
      const color =
        !glass &&
        (route === 'profile-surface' ||
          route === 'profile-passive-subroute' ||
          LOBBY_ROUTE_PATTERN.test(location.pathname))
          ? normalizeOutlineColor(values[key], '')
          : '';

      if (color) root.style.setProperty(property, profilePaintRgb(color, desaturate));
      else root.style.removeProperty(property);
    }

    for (const [key, property] of [
      [PANEL_OPACITY_STORAGE_KEY, '--fes-profile-glass-panel-strength'],
      [CARD_OPACITY_STORAGE_KEY, '--fes-profile-glass-card-strength'],
      [OUTLINE_OPACITY_STORAGE_KEY, '--fes-profile-glass-edge-strength'],
      [OUTLINE_WIDTH_STORAGE_KEY, '--fes-profile-glass-edge-width'],
      [PANEL_COLOR_STORAGE_KEY, '--fes-profile-glass-panel-rgb'],
      [CARD_COLOR_STORAGE_KEY, '--fes-profile-glass-card-rgb'],
      [OUTLINE_COLOR_STORAGE_KEY, '--fes-profile-glass-edge-rgb'],
      [OUTLINE_OPACITY_STORAGE_KEY, '--fes-profile-glass-tint-opacity'],
    ]) {
      let value = String(values[key]);

      if (
        [PANEL_COLOR_STORAGE_KEY, CARD_COLOR_STORAGE_KEY, OUTLINE_COLOR_STORAGE_KEY].includes(key)
      )
        value = profilePaintRgb(
          values[key] || (key === PANEL_COLOR_STORAGE_KEY ? '#080808' : '#151515'),
          desaturate
        );
      if (key === OUTLINE_WIDTH_STORAGE_KEY) value = `${values[key]}px`;
      root.style.setProperty(property, value);
    }
  }

  function applyProfileBackgroundVariables() {
    const source = resolveActiveProfileBackgroundSource();
    const activeSettings = getActiveProfileBackgroundSettings(source);
    const routeMode = getProfileBackgroundRouteMode(location.pathname);
    // Measured before the root writes below: paint variables never move the native column.
    const columnMetrics =
      routeMode !== 'non-player' && routeMode !== 'matchmaking'
        ? measureProfileMainColumnMetrics()
        : null;

    applyProfileGlassVariables(activeSettings);
    // Outline styling also applies when the viewed profile has no custom background.
    const outlineSettings =
      activeSettings ||
      (ownFallbackProfile ? normalizeRemoteProfileCustomizationSettings(ownFallbackProfile) : null);

    applyNavigationAccents();
    const activeBackdropOpacity = activeSettings
      ? activeSettings[BACKDROP_OPACITY_STORAGE_KEY]
      : backdropOpacity;
    const activePanelOpacity = activeSettings
      ? activeSettings[PANEL_OPACITY_STORAGE_KEY]
      : panelOpacity;
    const activeCardOpacity = activeSettings
      ? activeSettings[CARD_OPACITY_STORAGE_KEY]
      : cardOpacity;
    const activeOutlineOpacity = outlineSettings
      ? outlineSettings[OUTLINE_OPACITY_STORAGE_KEY]
      : outlineOpacity;
    const activeOutlineWidth = outlineSettings
      ? outlineSettings[OUTLINE_WIDTH_STORAGE_KEY]
      : outlineWidth;
    const activeOutlineColor = outlineSettings
      ? outlineSettings[OUTLINE_COLOR_STORAGE_KEY]
      : outlineColor;

    applyLobbyAccentContrast(activeOutlineColor, activeCardOpacity);
    const activeMatchHistoryResultOutlines = activeSettings
      ? activeSettings[MATCH_HISTORY_RESULT_OUTLINES_STORAGE_KEY]
      : matchHistoryResultOutlines;
    const activeDesaturate = activeSettings
      ? activeSettings[DESATURATE_STORAGE_KEY] === true
      : false;

    const setRootVar = (name, value) => {
      const style = document.documentElement?.style;

      if (!style) return;
      const nextValue = String(value);

      if (style.getPropertyValue?.(name) === nextValue) return;
      style.setProperty(name, nextValue);
    };

    setRootVar('--fes-profile-background-backdrop-opacity', String(activeBackdropOpacity));
    setRootVar('--fes-profile-background-panel-opacity', String(activePanelOpacity));
    setRootVar('--fes-profile-background-card-opacity', String(activeCardOpacity));
    setRootVar('--fes-profile-background-outline-opacity', String(activeOutlineOpacity));
    setRootVar('--fes-profile-background-outline-width', `${activeOutlineWidth}px`);
    const outlinePaint = profilePaintRgb(activeOutlineColor, activeDesaturate);

    setRootVar('--fes-profile-background-outline-rgb', outlinePaint);
    // Text on outline-filled surfaces needs contrast against the painted (maybe grey) colour.
    setRootVar('--fes-profile-outline-paint-contrast', profilePaintContrast(outlinePaint));
    syncProfileMainColumnMetrics(columnMetrics);
    setProfileBackgroundRootClass(
      FULLSCREEN_CLASS_NAME,
      routeMode !== 'matchmaking' && isProfileBackgroundFullscreenActive()
    );
    setProfileBackgroundRootClass(
      PASSIVE_SUBROUTE_CLASS_NAME,
      routeMode === 'profile-passive-subroute'
    );
    setProfileBackgroundRootClass(HIDE_PROFILE_BUTTONS_CLASS_NAME, profileButtonsHidden);
    setProfileBackgroundRootClass(HIDE_PROFILE_CARD_CLASS_NAME, profileCardHidden);
    setProfileBackgroundRootClass(HIDE_PROFILE_DESCRIPTION_CLASS_NAME, profileDescriptionHidden);
    setProfileBackgroundRootClass(HIDE_GAME_HISTORY_CLASS_NAME, gameHistoryHidden);
    setProfileBackgroundRootClass(HIDE_RECENT_ACTIVITY_CLASS_NAME, recentActivityHidden);
    setProfileBackgroundRootClass(HIDE_GUEST_BOOK_CLASS_NAME, guestBookHidden);
    setProfileBackgroundRootClass(HIDE_BEST_MOMENTS_CLASS_NAME, bestMomentsHidden);
    setProfileBackgroundRootClass(HIDE_SEASON_GLOW_CLASS_NAME, seasonGlowHidden);
    setProfileBackgroundRootClass(HIDE_SEASON_RECAP_CLASS_NAME, seasonRecapHidden);
    for (const { key, className } of LEVEL_ACCENT_OPTIONS) {
      setProfileBackgroundRootClass(className, levelAccentSettings.get(key));
    }
    setProfileBackgroundRootClass(
      MATCH_HISTORY_RESULT_OUTLINES_CLASS_NAME,
      activeMatchHistoryResultOutlines
    );
    // Glow belongs to the outline: same (own-fallback aware) settings and ring paint.
    applyProfileOutlineGlow(outlineSettings, activeDesaturate);
    setProfileBackgroundRootClass(PROFILE_DESATURATE_CLASS_NAME, activeDesaturate);
    applyProfileTextColor(activeSettings ? activeSettings[TEXT_COLOR_STORAGE_KEY] : '', source);
    applyProfileTextGlow(activeSettings, source);
    applyProfileFont(activeSettings ? activeSettings[FONT_ASSET_STORAGE_KEY] : '', source);
  }

  // Свой шрифт профиля: @font-face со ссылкой на файл по хешу содержимого.
  // Значение приходит из чужих публичных настроек, поэтому в URL попадает
  // только строка, прошедшая строгий шаблон.
  function applyProfileFont(asset, activeSource) {
    const fontAsset = FONT_ASSET_PATTERN.test(String(asset || '')) ? String(asset) : '';
    let style = document.querySelector(`style[${FONT_STYLE_ATTRIBUTE}]`);
    const source = fontAsset ? activeSource || resolveActiveProfileBackgroundSource() : null;

    setProfileBackgroundRootClass(PROFILE_FONT_CLASS_NAME, Boolean(fontAsset));
    setProfileBackgroundRootClass(
      PROFILE_FONT_SCOPED_CLASS_NAME,
      Boolean(fontAsset) && isForeignProfileCustomization(source)
    );
    // Выключение снимает только класс корня: узел <style> остаётся (неиспользуемый
    // @font-face не загружается), иначе вставка и удаление узла в одном проходе
    // будили бы собственный MutationObserver и запускали следующий проход.
    if (!fontAsset) return;
    if (style?.getAttribute(FONT_STYLE_ATTRIBUTE) === fontAsset) return;
    if (!style) {
      style = document.createElement('style');
      (document.head || document.documentElement).append(style);
    }
    style.setAttribute(FONT_STYLE_ATTRIBUTE, fontAsset);
    style.textContent = `@font-face{font-family:"FES Profile Font";src:url("${FONT_ASSET_BASE_URL}${fontAsset}") format("${
      FONT_FORMAT_HINTS[fontAsset.slice(fontAsset.lastIndexOf('.') + 1)]
    }");font-display:swap}`;
  }

  // Цвет текста действует только вместе с активным фоном; разметку тонов
  // ведёт profile-text-color.js по классу корня.
  // A viewed owner's font and text color belong to their profile, not FACEIT
  // navigation/chat. The viewer's own customization, including the own-background
  // fallback, stays global.
  function isForeignProfileCustomization(source) {
    return (
      !source?.isOwnFallback &&
      (profileCustomizationViewerPlayerId
        ? source?.descriptor?.faceit_player_id !== profileCustomizationViewerPlayerId
        : !isOwnProfileForVisibility())
    );
  }

  function applyProfileTextColor(color, activeSource) {
    const textColor = normalizeOutlineColor(color, '');
    const source = textColor ? activeSource || resolveActiveProfileBackgroundSource() : null;

    setProfileBackgroundRootClass(PROFILE_TEXT_COLOR_CLASS_NAME, Boolean(textColor));
    setProfileBackgroundRootClass(
      PROFILE_TEXT_COLOR_SCOPED_CLASS_NAME,
      Boolean(textColor) && isForeignProfileCustomization(source)
    );
    if (textColor) {
      document.documentElement.style.setProperty(
        '--fes-profile-text-color-rgb',
        profilePaintRgb(
          textColor,
          document.documentElement.classList.contains(PROFILE_DESATURATE_CLASS_NAME)
        )
      );
    } else {
      document.documentElement.style.removeProperty('--fes-profile-text-color-rgb');
    }
  }

  // Text glow: a soft halo around the profile's text, in the chosen text color where
  // that color paints and in each element's own FACEIT color elsewhere. The popup's
  // strength (0–1) widens and brightens it. Like the text color, the viewer's own glow
  // covers the whole page (navigation card, matchmaking); a viewed owner's stays in
  // their profile layer.
  function applyProfileTextGlow(settings, activeSource) {
    const active = settings?.[TEXT_GLOW_STORAGE_KEY] === true;

    setProfileBackgroundRootClass(
      TEXT_GLOW_SCOPED_CLASS_NAME,
      active &&
        isForeignProfileCustomization(activeSource || resolveActiveProfileBackgroundSource())
    );
    const strength = active
      ? normalizeOpacity(settings[TEXT_GLOW_INTENSITY_STORAGE_KEY], DEFAULT_OUTLINE_GLOW_INTENSITY)
      : 0;
    const style = document.documentElement.style;

    style.setProperty('--fes-profile-text-glow-blur', `${Math.round(2 + 12 * strength)}px`);
    style.setProperty(
      '--fes-profile-text-glow-mix',
      `${Math.round(Math.min(1, 0.3 + 0.9 * strength) * 100)}%`
    );
    setProfileBackgroundRootClass(TEXT_GLOW_CLASS_NAME, active);
  }

  function setProfileBackgroundRootClass(className, enabled) {
    if (enabled) {
      document.documentElement.classList.add(className);
    } else {
      document.documentElement.classList.remove(className);
    }
    // Root classes and the color variables set beside them decide the badge square and ink.
    scheduleGameBadgeInk();
  }

  function getProfileBackgroundBackdropHost(layer) {
    if (
      !layer ||
      layer.hasAttribute(MATCHMAKING_LAYER_ATTRIBUTE) ||
      isProfileBackgroundFullscreenActive()
    )
      return layer;

    // The native canvas around #canvas-wrapper: CanvasHolder before FACEIT's 2026-12
    // redesign, <main> in the new shell. Only an ancestor of the layer counts.
    const legacy = layer.closest("[class*='CanvasHolder-sc-1fbfad92']");

    if (legacy) return legacy;
    const canvas = document.getElementById('canvas-wrapper')?.parentElement;

    return canvas?.tagName === 'MAIN' && canvas.contains(layer) ? canvas : layer;
  }

  function ensureProfileBackgroundBackdrop(layer) {
    const host = getProfileBackgroundBackdropHost(layer);
    const existingBackdrop = document.querySelector(`[${BACKDROP_ATTRIBUTE}]`);

    if (existingBackdrop) {
      if (existingBackdrop.parentElement !== host) host.prepend(existingBackdrop);

      return existingBackdrop;
    }
    const backdrop = document.createElement('div');

    backdrop.setAttribute(BACKDROP_ATTRIBUTE, 'true');
    host.prepend(backdrop);

    return backdrop;
  }

  function removeProfileBackgroundBackdrop() {
    document.querySelector(`[${BACKDROP_ATTRIBUTE}]`)?.remove();
    removeFullscreenProfileBackgroundBackdrop();
  }

  function removeFullscreenProfileBackgroundBackdrop() {
    document.querySelector(`[${FULLSCREEN_BACKDROP_ATTRIBUTE}]`)?.remove();
  }

  function ensureFullscreenProfileBackgroundBackdrop() {
    const existingBackdrop = document.querySelector(`[${FULLSCREEN_BACKDROP_ATTRIBUTE}]`);

    if (existingBackdrop) {
      if (existingBackdrop.parentElement !== document.body) document.body.prepend(existingBackdrop);

      return existingBackdrop;
    }
    const backdrop = document.createElement('div');

    backdrop.setAttribute(FULLSCREEN_BACKDROP_ATTRIBUTE, 'true');
    document.body.prepend(backdrop);

    return backdrop;
  }

  function clearStaleProfileBackgroundLayers(activeLayer) {
    for (const element of document.querySelectorAll(`[${LAYER_ATTRIBUTE}]`)) {
      if (element !== activeLayer) removeProfileBackgroundAttribute(element, LAYER_ATTRIBUTE);
    }
    const backdropHost = getProfileBackgroundBackdropHost(activeLayer);
    const backdrops = [...document.querySelectorAll(`[${BACKDROP_ATTRIBUTE}]`)];

    if (!backdropHost) {
      for (const backdrop of backdrops) backdrop.remove();

      return;
    }

    let hostBackdrop =
      backdrops.find((backdrop) => backdrop.parentElement === backdropHost) || null;

    for (const backdrop of backdrops) {
      if (backdrop === hostBackdrop) continue;
      if (!hostBackdrop) {
        backdropHost.prepend(backdrop);
        hostBackdrop = backdrop;
      } else {
        backdrop.remove();
      }
    }
  }

  function setRootCssProperty(name, value) {
    const style = document.documentElement?.style;

    if (!style) return;
    const nextValue = String(value);

    if (style.getPropertyValue?.(name) === nextValue) return;
    style.setProperty(name, nextValue);
  }

  function hasActiveProfileBackgroundDomState() {
    const root = document.documentElement;

    if (!root) return Boolean(lastProfileLayer);

    return Boolean(
      lastProfileLayer ||
      root.classList.contains(CLASS_NAME) ||
      root.classList.contains(IMAGE_CLASS_NAME) ||
      root.classList.contains(MATCHMAKING_CLASS_NAME) ||
      root.classList.contains(LOBBY_CLASS_NAME) ||
      root.classList.contains(FULLSCREEN_CLASS_NAME) ||
      root.classList.contains(PASSIVE_SUBROUTE_CLASS_NAME) ||
      root.classList.contains('fes-profile-material-glass') ||
      root.classList.contains(PROFILE_TEXT_COLOR_CLASS_NAME) ||
      root.classList.contains(TEXT_GLOW_CLASS_NAME) ||
      root.classList.contains(PROFILE_FONT_CLASS_NAME) ||
      root.style?.getPropertyValue?.('--fes-profile-background-image') ||
      root.style?.getPropertyValue?.('--fes-profile-background-panel-rgb') ||
      root.style?.getPropertyValue?.('--fes-profile-background-card-rgb')
    );
  }

  function scheduleProfileBackgroundApply() {
    if (isApplyingProfileBackground) return;
    if (
      !profileBackgroundExtensionEnabled ||
      globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended()
    )
      return;
    const routeMode = getProfileBackgroundRouteMode(location.pathname);

    if (routeMode === 'non-player') return;
    if (
      routeMode === 'matchmaking' &&
      !getActiveProfileBackgroundImage() &&
      !(typeof hasActiveProfileBackgroundDomState === 'function'
        ? hasActiveProfileBackgroundDomState()
        : true)
    ) {
      return;
    }
    if (
      !getActiveProfileBackgroundImage() &&
      remoteCustomizationRequestKey &&
      hasStableNoBackgroundProfileShell()
    ) {
      scheduleMatchLinkResultMarkPass(false);
      scheduleUnresolvedProfileMarkerGapRetry();

      return;
    }
    if (
      isProfileBackgroundFullscreenActive() &&
      !shouldScheduleFullscreenProfileBackgroundApply()
    ) {
      scheduleUnresolvedProfileMarkerGapRetry();

      return;
    }
    if (
      routeMode === 'profile-passive-subroute' &&
      !shouldSchedulePassiveProfileBackgroundApply()
    ) {
      return;
    }
    if (applyTimer) return;
    applyTimer = setTimeout(
      () => {
        applyTimer = null;
        applyProfileBackground();
      },
      Math.max(100, APPLY_MIN_INTERVAL_MS - (Date.now() - lastApplyAt))
    );
  }

  function shouldScheduleFullscreenProfileBackgroundApply() {
    if (forceNextProfileSurfaceScan) return true;
    const backdrop = document.querySelector(`[${FULLSCREEN_BACKDROP_ATTRIBUTE}]`);

    if (!backdrop || backdrop.parentElement !== document.body) return true;
    // History / overview match outlines: mutations use lightweight mark pass only.
    if (isProfileHistoryRoute(location.pathname)) return false;
    if (
      getProfileBackgroundRouteMode(location.pathname) === 'profile-surface' &&
      hasUnmarkedMatchLinkResultSurface()
    ) {
      // Match rows use their lightweight pass. Continue through the profile
      // predicates so the same mutation cannot strand another late surface.
      scheduleMatchLinkResultMarkPass(false);
    }
    const markerLayer = getCurrentProfileBackgroundLayer();

    if (!markerLayer) return true;
    if (markerLayer.getAttribute(LAYER_ATTRIBUTE) !== 'true') return true;
    if (lastProfileLayer !== markerLayer) return true;
    // Холодная загрузка: первый ремонт мог пройти до гидратации FACEIT
    // (аватар-карточка/секции отсутствуют). Пока критичные маркеры не
    // стоят — разрешаем повторные apply, ремонт самолечится.
    if (hasActionableProfileMarkerGap(markerLayer)) return true;
    // Поздно гидратированная optional-секция получает один mutation-driven
    // apply, но не продлевает critical-only таймерные repair-циклы.
    if (needsNonMatchReusableProfileBackgroundMarkerRepair(markerLayer)) return true;

    return false;
  }

  function shouldSchedulePassiveProfileBackgroundApply() {
    // History page: mutations only need row marks, not a full passive apply.
    if (isProfileHistoryRoute(location.pathname)) {
      scheduleMatchLinkResultMarkPass(false);

      return false;
    }
    const layer = getCurrentProfileBackgroundLayer();

    if (!layer) return true;
    if (layer.getAttribute(LAYER_ATTRIBUTE) !== 'true') return true;
    if (!document.querySelector(`[${BACKDROP_ATTRIBUTE}]`)) return true;
    schedulePassiveProfileHistoryMarkerPass(false);

    return false;
  }

  function getCurrentProfileBackgroundLayer() {
    if (
      lastProfileLayer &&
      lastProfileLayer !== document.body &&
      lastProfileLayer.isConnected !== false
    ) {
      return lastProfileLayer;
    }

    return document.querySelector(`[${LAYER_ATTRIBUTE}='true']`);
  }

  function hasStableNoBackgroundProfileShell() {
    if (forceNextProfileSurfaceScan) return false;
    if (!document.documentElement.classList.contains(CLASS_NAME)) return false;
    if (document.documentElement.classList.contains(IMAGE_CLASS_NAME)) return false;
    const nickname = getNicknameFromProfileUrl(location.pathname) || '';

    return Boolean(
      hasReusableProfileBackgroundShell(nickname) &&
      !hasNoBackgroundProfileShellMarkerGap(lastProfileLayer)
    );
  }

  function hasNoBackgroundProfileShellMarkerGap(layer) {
    return (
      needsReusableProfileBackgroundMarkerRepair(layer) || hasUnmarkedGuestBookProfileSection(layer)
    );
  }

  function getProfileBackgroundRouteMode(pathname) {
    // Own-profile presentation is shared by home, matchmaking and CS2 rooms.
    if (
      OWN_BACKGROUND_ROUTE_PATTERN.test(String(pathname || '')) ||
      LOBBY_ROUTE_PATTERN.test(String(pathname || ''))
    ) {
      return 'matchmaking';
    }
    const nickname = getNicknameFromProfileUrl(pathname);

    if (!nickname) return 'non-player';
    const segments = String(pathname || '')
      .split('/')
      .filter(Boolean);
    const playerIndex = segments.indexOf('players');

    if (playerIndex < 0 || segments[playerIndex + 1] !== nickname) return 'non-player';
    if (!segments[playerIndex + 2]) return 'profile-surface';
    if (segments[playerIndex + 2] === 'cs2' && !segments[playerIndex + 3]) {
      return 'profile-surface';
    }

    return 'profile-passive-subroute';
  }

  function findPassiveProfileBackgroundLayer() {
    const reusableLayer = findReusableProfileBackgroundLayer(
      getNicknameFromProfileUrl(location.pathname) || ''
    );

    if (reusableLayer && isPassiveProfileMarkerLayer(reusableLayer)) return reusableLayer;

    return (
      getProfileSearchRoots()
        .flatMap((root) => Array.from(root.querySelectorAll('div, section, article, aside')))
        .filter(
          (element) => isProfileBackgroundLayer(element) && isPassiveProfileMarkerLayer(element)
        )
        .sort((a, b) => area(b) - area(a))[0] || null
    );
  }

  function findReusableProfileBackgroundLayer(nickname) {
    if (
      !lastProfileLayer ||
      lastProfileLayer === document.body ||
      lastProfileLayer.isConnected === false
    ) {
      return null;
    }
    if (nickname && lastProfileNickname && lastProfileNickname !== nickname) return null;
    const activeContent = faceitAbsoluteNamespace.profilePlacement?.getContextualViewContentRoot();

    if (activeContent && !activeContent.contains(lastProfileLayer)) return null;

    return lastProfileLayer;
  }

  function isProfileHistoryRoute(pathname) {
    const segments = String(pathname || '')
      .split('/')
      .filter(Boolean);
    const playerIndex = segments.indexOf('players');

    return (
      playerIndex >= 0 &&
      segments[playerIndex + 2] === 'cs2' &&
      segments[playerIndex + 3] === 'history'
    );
  }

  function setProfileBackgroundAttribute(element, attribute, value = 'true') {
    if (element.getAttribute(attribute) !== value) element.setAttribute(attribute, value);
  }

  function removeProfileBackgroundAttribute(element, attribute) {
    if (element.hasAttribute(attribute)) element.removeAttribute(attribute);
  }

  // FACEIT's CardContent around the portrait card or its buttons loses its frame. The
  // shell gets its own mark: a :has() test on the marks inside it made Chromium restyle
  // the whole page each time one of them was written.
  function syncAvatarShellMarks() {
    const shells = new Set();

    for (const element of document.querySelectorAll(
      `[${AVATAR_CARD_ATTRIBUTE}='true'], [${AVATAR_ACTIONS_ATTRIBUTE}='true']`
    )) {
      let parent = element.parentElement?.closest("[class*='CardContent']");

      while (parent) {
        shells.add(parent);
        parent = parent.parentElement?.closest("[class*='CardContent']");
      }
    }
    for (const shell of document.querySelectorAll(`[${AVATAR_SHELL_ATTRIBUTE}]`)) {
      if (!shells.has(shell)) shell.removeAttribute(AVATAR_SHELL_ATTRIBUTE);
    }
    for (const shell of shells) setProfileBackgroundAttribute(shell, AVATAR_SHELL_ATTRIBUTE);
  }

  function getProfileMarksSelector() {
    return `[${LAYER_ATTRIBUTE}], [${WRAPPER_ATTRIBUTE}], [${CARD_ATTRIBUTE}], [${AVATAR_CARD_ATTRIBUTE}], [${PROFILE_CARD_EXTRA_ATTRIBUTE}], [${AVATAR_ACTIONS_ATTRIBUTE}], [${FOREIGN_ACTIONS_ATTRIBUTE}], [${PROFILE_DESCRIPTION_ATTRIBUTE}], [${RECENT_ACTIVITY_ATTRIBUTE}], [${RECENT_ACTIVITY_CELL_ATTRIBUTE}], [${RECENT_ACTIVITY_CALENDAR_ATTRIBUTE}], [${RECENT_ACTIVITY_FOOTER_ATTRIBUTE}], [${GAME_HISTORY_ATTRIBUTE}], [${SIDEBAR_DIVIDER_ATTRIBUTE}], [${GUEST_BOOK_ATTRIBUTE}], [${BEST_MOMENTS_ATTRIBUTE}], [${RECENT_MATCHES_ATTRIBUTE}], [${SEASON_STRIP_ATTRIBUTE}], [${SEASON_CHROME_ATTRIBUTE}], [${SEASON_RECAP_ATTRIBUTE}], [${TEAM_SECTION_ATTRIBUTE}], [${TEAM_CARD_ATTRIBUTE}], [${CHROME_ATTRIBUTE}], [${PROFILE_ELO_AREA_GRADIENT_ATTRIBUTE}], [${PRIMARY_PROFILE_TAB_ACTIVE_ATTRIBUTE}], [${MATCH_HISTORY_RESULT_ATTRIBUTE}], [${MATCH_HISTORY_HEADER_ATTRIBUTE}]`;
  }

  // A marking pass keeps two kinds of marks that its own reads never see, so
  // removing and re-adding them only forced a whole-document style recalc
  // (measured ~4 ms each per pass on a live profile):
  // - the layer mark on the layer it re-marks first thing anyway;
  // - activity cell marks (fixed-size squares: CSS repaints only their own
  //   background). markRecentActivityCells removes a mark itself before reading
  //   a cell's native colour; marks it does not confirm are removed at the end
  //   of the pass (finishProfileMarkingPassCells).
  function clearProfileBackgroundLayers(keepLayer = null, keepActivityCells = false) {
    document.querySelectorAll(getProfileMarksSelector()).forEach((element) => {
      if (element !== keepLayer) removeProfileBackgroundAttribute(element, LAYER_ATTRIBUTE);
      removeProfileBackgroundAttribute(element, WRAPPER_ATTRIBUTE);
      removeProfileBackgroundAttribute(element, CARD_ATTRIBUTE);
      removeProfileBackgroundAttribute(element, AVATAR_CARD_ATTRIBUTE);
      removeProfileBackgroundAttribute(element, PROFILE_CARD_EXTRA_ATTRIBUTE);
      removeProfileBackgroundAttribute(element, AVATAR_ACTIONS_ATTRIBUTE);
      removeProfileBackgroundAttribute(element, FOREIGN_ACTIONS_ATTRIBUTE);
      removeProfileBackgroundAttribute(element, PROFILE_DESCRIPTION_ATTRIBUTE);
      removeProfileBackgroundAttribute(element, RECENT_ACTIVITY_ATTRIBUTE);
      if (!keepActivityCells) {
        removeProfileBackgroundAttribute(element, RECENT_ACTIVITY_CELL_ATTRIBUTE);
      }
      removeProfileBackgroundAttribute(element, RECENT_ACTIVITY_CALENDAR_ATTRIBUTE);
      removeProfileBackgroundAttribute(element, RECENT_ACTIVITY_FOOTER_ATTRIBUTE);
      removeProfileBackgroundAttribute(element, GAME_HISTORY_ATTRIBUTE);
      removeProfileBackgroundAttribute(element, SIDEBAR_DIVIDER_ATTRIBUTE);
      removeProfileBackgroundAttribute(element, GUEST_BOOK_ATTRIBUTE);
      removeProfileBackgroundAttribute(element, BEST_MOMENTS_ATTRIBUTE);
      removeProfileBackgroundAttribute(element, RECENT_MATCHES_ATTRIBUTE);
      removeProfileBackgroundAttribute(element, SEASON_STRIP_ATTRIBUTE);
      removeProfileBackgroundAttribute(element, SEASON_CHROME_ATTRIBUTE);
      removeProfileBackgroundAttribute(element, SEASON_RECAP_ATTRIBUTE);
      removeProfileBackgroundAttribute(element, TEAM_SECTION_ATTRIBUTE);
      removeProfileBackgroundAttribute(element, TEAM_CARD_ATTRIBUTE);
      removeProfileBackgroundAttribute(element, CHROME_ATTRIBUTE);
      removeProfileBackgroundAttribute(element, PROFILE_ELO_AREA_GRADIENT_ATTRIBUTE);
      removeProfileBackgroundAttribute(element, PRIMARY_PROFILE_TAB_ACTIVE_ATTRIBUTE);
      // A marking pass (keepLayer) keeps a win/loss mark its row text still
      // backs; a full clear (state teardown) always strips it.
      if (
        !keepLayer ||
        !/MatchLink-sc-/.test(String(element.className || '')) ||
        matchResultRowText.get(element) !== getMatchResultRowSource(element)
      ) {
        removeProfileBackgroundAttribute(element, MATCH_HISTORY_RESULT_ATTRIBUTE);
      }
      removeProfileBackgroundAttribute(element, MATCH_HISTORY_HEADER_ATTRIBUTE);
    });
    syncAvatarShellMarks();
  }

  function finishProfileMarkingPassCells(confirmed) {
    for (const cell of document.querySelectorAll(`[${RECENT_ACTIVITY_CELL_ATTRIBUTE}]`)) {
      if (!confirmed.has(cell)) cell.removeAttribute(RECENT_ACTIVITY_CELL_ATTRIBUTE);
    }
  }

  function cancelPendingProfileMarkingTail() {
    if (!pendingProfileMarkingTail) return;
    clearTimeout(pendingProfileMarkingTail.timer);
    pendingProfileMarkingTail = null;
  }

  // The layer lookup and the surface selection both read layout, so the root classes go on
  // before the first of them: adding them in between restyled the whole page twice.
  // Returns the classes a deferred pass has to take off again.
  function addProfileBackgroundRootClasses(names) {
    const { classList } = document.documentElement;
    const added = names.filter((name) => !classList.contains(name));

    classList.add(...names);

    return added;
  }

  // A full pass must stay one task once the page shows our marks: its selection
  // reads clean (unmarked) styles, so a frame painted between clearing and
  // re-marking would flash native surfaces. On a cold page (no profile marks
  // yet) a pass whose selection already used its budget leaves the DOM as it
  // found it and writes every mark, then runs `afterPass`, in the next task:
  // no frame shows a partial pass, and the marks end up the same.
  function markProfileBackgroundLayers(
    layer,
    rootClasses = [],
    afterPass = null,
    addedRootClasses = [],
    beforeTail = null
  ) {
    cancelPendingProfileMarkingTail();
    const now = () => globalThis.performance?.now?.() ?? Date.now();
    const startedAt = now();
    const rootClassList = document.documentElement.classList;
    const canDefer =
      typeof afterPass === 'function' && !document.querySelector(getProfileMarksSelector());
    let deferred = false;

    isApplyingProfileBackground = true;
    const outerPassCells = profileMarkingPassCells;
    const passCells = new Set();

    profileMarkingPassCells = passCells;
    try {
      clearProfileBackgroundLayers(layer, true);
      setProfileBackgroundAttribute(layer, LAYER_ATTRIBUTE);
      // Cached classifiers run only in its selection phase, before the upload
      // button can insert text; keep later passes outside this cache.
      withProfileSurfaceTextCache(() => {
        const selection = markOpaqueSurfaces(layer, !canDefer);

        deferred = canDefer && now() - startedAt >= PROFILE_MARKING_TASK_BUDGET_MS;
        if (deferred) {
          layer.removeAttribute(LAYER_ATTRIBUTE);
          if (addedRootClasses.length) rootClassList.remove(...addedRootClasses);
          // Presentation looks up the backdrop `beforeTail` creates: run it after.
          const presentationQueued = profileBackgroundPresentationTimer !== null;

          clearTimeout(profileBackgroundPresentationTimer);
          profileBackgroundPresentationTimer = null;
          deferProfileMarkingTail(layer, selection, rootClasses, afterPass, () => {
            if (presentationQueued) queueProfileBackgroundPresentationApply();
            beforeTail?.(layer);
          });

          return;
        }
        if (canDefer) writeOpaqueSurfaceMarks(selection);
        beforeTail?.(layer);
        markOpaqueSurfacesTail(layer);
      });
      if (!deferred) finishProfileMarkingPass(layer);
    } finally {
      profileMarkingPassCells = outerPassCells;
      if (!deferred) finishProfileMarkingPassCells(passCells);
      // A nested pass's cells stay marked for the enclosing pass too.
      for (const cell of passCells) outerPassCells?.add(cell);
      setTimeout(() => {
        isApplyingProfileBackground = false;
      }, 0);
    }
    if (!deferred) afterPass?.();

    return layer;
  }

  function finishProfileMarkingPass(layer) {
    markPassiveProfileChromeSurfaces(layer);
    if (isProfileHistoryRoute(location.pathname)) {
      historyClassifiedPathname = location.pathname;
      historyClassifiedLayer = layer;
      scheduleHistorySettlePass();
    }
  }

  function deferProfileMarkingTail(layer, selection, rootClasses, afterPass, beforeTail) {
    const tail = { timer: null, pathname: location.pathname };

    pendingProfileMarkingTail = tail;
    tail.timer = setTimeout(() => {
      if (pendingProfileMarkingTail !== tail) return;
      pendingProfileMarkingTail = null;
      // The first half wrote nothing, so a stale selection just starts over.
      if (
        globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended() ||
        !layer.isConnected ||
        location.pathname !== tail.pathname ||
        document.querySelector(getProfileMarksSelector())
      ) {
        isApplyingProfileBackground = false;
        scheduleProfileBackgroundApply();

        return;
      }
      const run = () => {
        const passCells = new Set();

        isApplyingProfileBackground = true;
        profileMarkingPassCells = passCells;
        try {
          if (rootClasses.length) document.documentElement.classList.add(...rootClasses);
          setProfileBackgroundAttribute(layer, LAYER_ATTRIBUTE);
          withProfileSurfaceTextCache(() => {
            writeOpaqueSurfaceMarks(selection);
            beforeTail();
            markOpaqueSurfacesTail(layer);
          });
          finishProfileMarkingPass(layer);
        } finally {
          profileMarkingPassCells = null;
          finishProfileMarkingPassCells(passCells);
          setTimeout(() => {
            isApplyingProfileBackground = false;
          }, 0);
        }
        afterPass();
      };

      if (faceitAbsoluteNamespace.pageDiagnostics) {
        faceitAbsoluteNamespace.pageDiagnostics.measure('profile-surface-marks', run);
      } else {
        run();
      }
    }, 0);
  }

  function findProfileBackgroundLayer() {
    return (
      findProfileLayoutLayer() || findProfileRouteFallbackLayer() || findProfileLayerByNickname()
    );
  }

  function getBroadProfileRoots() {
    return new Set(
      [
        document.querySelector('main'),
        document.querySelector("[role='main']"),
        document.querySelector('#__next'),
        document.querySelector('#root'),
      ].filter(Boolean)
    );
  }

  // New FACEIT profile grid keeps the avatar/game-history sidebar outside
  // PrimaryContent. Prefer the smallest shell that still wraps both columns.
  function findProfileLayoutLayer() {
    const nickname = getNicknameFromProfileUrl(location.pathname);

    if (!nickname) return null;
    const normalizedNickname = nickname.toLowerCase();
    const broadRoots = typeof getBroadProfileRoots === 'function' ? getBroadProfileRoots() : null;
    const run = () =>
      getProfileSearchRoots()
        .flatMap((root) => Array.from(root.querySelectorAll('div, section, article, aside')))
        .filter((element) => isProfileLayoutLayer(element, normalizedNickname, broadRoots))
        .sort((a, b) => area(a) - area(b))[0] || null;

    return typeof withProfilePassLayoutCache === 'function'
      ? withProfilePassLayoutCache(run)
      : run();
  }

  function isProfileLayoutLayer(element, normalizedNickname, broadRoots = null) {
    if (broadRoots ? broadRoots.has(element) : isBroadProfileRoot(element)) return false;

    const rect =
      typeof getCachedRect === 'function'
        ? getCachedRect(element)
        : element.getBoundingClientRect();

    // Must be wide enough for left sidebar + primary column.
    if (rect.width < 900 || rect.height < 420) return false;
    if (isViewportWideProfileShell(element, rect)) return false;
    if (!isVisibleElement(element)) return false;

    const text = String(element.textContent || '').toLowerCase();

    if (!text.includes(normalizedNickname)) return false;

    const hasSidebar =
      text.includes('история игр') ||
      text.includes('game history') ||
      text.includes('недавняя активность') ||
      text.includes('recent activity') ||
      text.includes('участник с') ||
      text.includes('member since');
    const hasMainColumn =
      text.includes('season') ||
      text.includes('сезон') ||
      text.includes('winrate') ||
      text.includes('elo') ||
      text.includes('недавние результаты') ||
      text.includes('recent results') ||
      text.includes('demo') ||
      text.includes('матчмейкинг') ||
      text.includes('matchmaking');

    return hasSidebar && hasMainColumn;
  }

  function isViewportWideProfileShell(element, precomputedRect = null) {
    const rect =
      precomputedRect ||
      (typeof getCachedRect === 'function'
        ? getCachedRect(element)
        : element.getBoundingClientRect());
    const viewportWidth = Math.max(
      document.documentElement.clientWidth || 0,
      globalThis.window?.innerWidth || 0
    );

    return viewportWidth > 0 && rect.left <= 40 && rect.width >= viewportWidth * 0.94;
  }

  function getProfileSearchRoots() {
    const activeContent = faceitAbsoluteNamespace.profilePlacement?.getContextualViewContentRoot();

    if (activeContent) return [activeContent];

    return [
      document.querySelector('main'),
      document.querySelector("[role='main']"),
      document.querySelector('#__next'),
      document.querySelector('#root'),
    ].filter(Boolean);
  }

  function containsProfileContent(element) {
    const nickname = getNicknameFromProfileUrl(location.pathname);
    const text = String(element.textContent || '').toLowerCase();

    return Boolean(
      nickname && text.includes(nickname.toLowerCase()) && containsProfileSurfaceText(text)
    );
  }

  function containsProfileSurfaceText(text) {
    return (
      text.includes('matches') ||
      text.includes('match') ||
      text.includes('stats') ||
      text.includes('season') ||
      text.includes('матч') ||
      text.includes('сезон')
    );
  }

  function withProfilePassLayoutCache(operation) {
    if (profilePassLayoutCache) return operation();
    profilePassLayoutCache = {
      rects: new WeakMap(),
      styles: new WeakMap(),
      overlay: new WeakMap(),
      panelAncestor: new WeakMap(),
    };
    try {
      return operation();
    } finally {
      profilePassLayoutCache = null;
    }
  }

  function getCachedRect(element) {
    const cache =
      typeof profilePassLayoutCache !== 'undefined' ? profilePassLayoutCache?.rects : null;

    if (cache?.has(element)) return cache.get(element);
    const rect = element.getBoundingClientRect();

    cache?.set(element, rect);

    return rect;
  }

  function getCachedComputedStyle(element) {
    const cache =
      typeof profilePassLayoutCache !== 'undefined' ? profilePassLayoutCache?.styles : null;

    if (cache?.has(element)) return cache.get(element);
    const style = getComputedStyle(element);

    cache?.set(element, style);

    return style;
  }

  // A synchronous marking pass sees fixed page text: its own writes are
  // attributes only. Memoize text classification for that pass; otherwise every
  // container re-classifies all descendants from whole-subtree text, which made
  // profile-render take seconds on ordinary profiles.
  function withProfileSurfaceTextCache(operation) {
    if (profileSurfaceTextCache) return operation();
    profileSurfaceTextCache = {
      cardContent: new WeakMap(),
      transparent: new WeakMap(),
      nativeCard: new WeakMap(),
      hasCardDescendant: null,
      descendants: null,
      layer: null,
    };
    try {
      return operation();
    } finally {
      profileSurfaceTextCache = null;
    }
  }

  function isProfileBackgroundCardContent(element) {
    const cache = profileSurfaceTextCache?.cardContent;

    if (cache?.has(element)) return cache.get(element);
    const result = classifyProfileBackgroundCardContent(element);

    cache?.set(element, result);

    return result;
  }

  function classifyProfileBackgroundCardContent(element) {
    const rawText = getProfileCardText(element);

    // Normalization keeps every letter, digit and slash, so more of them than
    // the limit already rules the card out without normalizing a large subtree.
    if (
      rawText.length > PROFILE_CARD_TEXT_LIMIT &&
      exceedsProfileCardWordCharacters(rawText, PROFILE_CARD_TEXT_LIMIT)
    ) {
      return false;
    }
    const text = normalizeProfileCardText(rawText);

    if (!text || text.length > PROFILE_CARD_TEXT_LIMIT) return false;

    return (
      PROFILE_CARD_PHRASES.some((phrase) => hasBoundedPhrase(text, phrase)) ||
      PROFILE_CARD_METRICS.some((metric) => hasBoundedPhrase(text, metric)) ||
      hasKdrMetric(text)
    );
  }

  function exceedsProfileCardWordCharacters(text, limit) {
    const wordCharacter = /[\p{L}\p{N}/]/gu;
    let count = 0;

    while (wordCharacter.exec(text)) {
      count += 1;
      if (count > limit) return true;
    }

    return false;
  }

  function getProfileCardText(element) {
    const childNodes = Array.from(element.childNodes || []);
    const ownText = childNodes
      .filter((node) => node.nodeType === 3)
      .map((node) => node.textContent || '')
      .join(' ');

    return ownText.trim() || String(element.textContent || '');
  }

  function normalizeProfileCardText(value) {
    const source = String(value || '');
    // A pass normalizes the same subtree text many times; identical input gives
    // identical output, so memoize long strings for the current synchronous
    // task only (cleared by a microtask; disabled where none is available).
    const memoHost = /** @type {any} */ (normalizeProfileCardText);
    const memo = source.length >= 64 && typeof queueMicrotask === 'function' ? memoHost.memo : null;

    if (memo?.has(source)) return memo.get(source);
    const plain = source
      .toLowerCase()
      .replace(/[^\p{L}\p{N}/]+/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    // Detectors match Russian/English FACEIT labels; other FACEIT locales are
    // rewritten to those English phrases. Absent in source-extracted tests.
    const normalized = globalThis.FACEIT_ABSOLUTE_FACEIT_UI_PHRASES?.canonicalize(plain) ?? plain;

    if (source.length >= 64 && typeof queueMicrotask === 'function') {
      if (!memoHost.memo) {
        memoHost.memo = new Map();
        queueMicrotask(() => {
          memoHost.memo = null;
        });
      }
      memoHost.memo.set(source, normalized);
    }

    return normalized;
  }

  function hasBoundedPhrase(text, phrase) {
    // Phrases are a fixed set checked ~6·10^4 times per pass: normalize each
    // once. The memo lives on the function so source-extracted tests keep it.
    const normalized = /** @type {any} */ (hasBoundedPhrase).normalizedPhrases ?? new Map();

    /** @type {any} */ (hasBoundedPhrase).normalizedPhrases = normalized;
    // Stored phrases are Russian/English: normalize them without the FACEIT
    // locale rewrite, so the cache never depends on the page language.
    if (!normalized.has(phrase)) {
      normalized.set(
        phrase,
        String(phrase)
          .toLowerCase()
          .replace(/[^\p{L}\p{N}/]+/gu, ' ')
          .replace(/\s+/g, ' ')
          .trim()
      );
    }

    return text.includes(normalized.get(phrase));
  }

  function hasProfileCardPhraseText(element) {
    const text = normalizeProfileCardText(getProfileCardText(element));

    return PROFILE_CARD_PHRASES.some((phrase) => hasBoundedPhrase(text, phrase));
  }

  function hasSeason8ProfileText(element) {
    return hasDeepProfilePhrase(element, 'season 8');
  }

  function hasRussianRecentResultsText(element) {
    return hasDeepProfilePhrase(element, 'недавние результаты');
  }

  function hasDeepProfilePhrase(element, phrase) {
    return hasBoundedPhrase(normalizeProfileCardText(element.textContent || ''), phrase);
  }

  function hasKdrMetric(text) {
    return /(^|[^\p{L}\p{N}])k\s*\/\s*d(?!\s*\/\s*a)($|[^\p{L}\p{N}])/u.test(text);
  }

  function findProfileLayerByNickname() {
    const nickname = getNicknameFromProfileUrl(location.pathname);

    if (!nickname) return null;
    const normalizedNickname = nickname.toLowerCase();
    const nicknameElement = getProfileSearchRoots()
      .flatMap((root) => Array.from(root.querySelectorAll('h1, h2, h3, strong, span')))
      .find(
        (element) =>
          String(element.textContent || '')
            .trim()
            .toLowerCase() === normalizedNickname
      );
    let current = nicknameElement?.parentElement || null;
    let best = null;

    for (let depth = 0; depth < 10 && current; depth += 1) {
      if (isProfileBackgroundLayer(current) && !isBroadProfileRoot(current)) best = current;
      current = current.parentElement;
    }

    return best;
  }

  function isProfileBackgroundLayer(element) {
    if (!element) return false;
    const rect = element.getBoundingClientRect();

    return rect.width >= 520 && rect.height >= 260 && containsProfileContent(element);
  }

  function isPassiveProfileMarkerLayer(element) {
    const className = String(element.className || '');
    const rect = element.getBoundingClientRect();
    const viewportWidth = Math.max(
      document.documentElement.clientWidth || 0,
      globalThis.window?.innerWidth || 0
    );
    const isViewportShell =
      viewportWidth > 0 && rect.left <= 120 && rect.width >= viewportWidth * 0.85;

    return (
      element.id !== '__next' &&
      element.id !== '__next__modal_root__' &&
      !isBroadProfileRoot(element) &&
      !isViewportShell &&
      element.id !== 'canvas-wrapper' &&
      element.id !== 'canvas-body' &&
      element !== document.getElementById('canvas-wrapper')?.parentElement &&
      !/Wrapper-sc-1fbfad92|CanvasHolder-sc-1fbfad92|Wrapper-sc-b3b4f312|Body-sc-b3b4f312|styles__(?:Frame|Shell)-sc-/.test(
        className
      )
    );
  }

  function buildCardDescendantAncestorSet(descendants, layer) {
    const ancestors = new WeakSet();

    for (const element of descendants) {
      if (!isProfileBackgroundCardContent(element)) continue;
      let parent = element.parentElement;

      while (parent && parent !== layer && !ancestors.has(parent)) {
        ancestors.add(parent);
        parent = parent.parentElement;
      }
    }

    return ancestors;
  }

  function markOpaqueSurfaces(layer, writeMarks = true) {
    const selection = withProfilePassLayoutCache(() => {
      const layerArea = area(layer);
      const ancestorScanCache = createProfileAncestorScanCache(layer);
      const descendants = Array.from(layer.querySelectorAll('div, section, article, aside'));

      if (profileSurfaceTextCache) {
        profileSurfaceTextCache.descendants = descendants;
        profileSurfaceTextCache.layer = layer;
        profileSurfaceTextCache.hasCardDescendant = null;
      }
      const candidates = descendants.filter((element) => isSurfaceCandidate(element, layer));
      const wrapperCandidates = Array.from(
        new Set([...candidates, ...descendants.filter(isNativeProfileBackgroundWrapper)])
      );
      const wrappers = wrapperCandidates
        .filter((element) => isProfileSurfaceWrapper(element, layer, layerArea))
        .sort((a, b) => area(b) - area(a))
        .slice(0, 8);
      const fallbackWrappers = wrappers.length
        ? wrappers
        : descendants
            .filter((element) => isProfileSurfaceWrapper(element, layer, layerArea))
            .sort((a, b) => area(b) - area(a))
            .slice(0, 8);
      const placementLayer =
        typeof findVisibleProfileContainer === 'function' ? findVisibleProfileContainer() : null;
      const wrapperHint = placementLayer || findProfileLayerByNickname();
      const selectedWrapper =
        (wrapperHint && fallbackWrappers.find((element) => element.contains(wrapperHint))) ||
        fallbackWrappers[0];
      const surfaces = descendants
        .map((element, index) => ({
          element,
          index,
          preferred: Boolean(selectedWrapper?.contains(element)),
        }))
        .filter(
          ({ element }) =>
            hasCardSurfaceGeometry(element, layer) &&
            !isProfileLayoutShell(element) &&
            element !== selectedWrapper &&
            element !== placementLayer &&
            !fallbackWrappers.includes(element) &&
            !isSeasonRecapPromoSurface(element) &&
            !isExtensionSurface(element) &&
            !isNativeSeasonInternalElement(element, layer) &&
            (!isNativeProfileBackgroundInternalSurface(element, layer, ancestorScanCache) ||
              isPassNativeProfileBackgroundCardSurface(element, layer, ancestorScanCache))
        )
        .map(({ element, index, preferred }) => ({
          element,
          index,
          preferred,
          explicit: isProfileBackgroundCardContent(element),
          season8: hasSeason8ProfileText(element),
          phrase: hasProfileCardPhraseText(element),
          russianRecent: hasRussianRecentResultsText(element),
          nestedProfileCard: hasProfilePanelAncestor(element, layer),
          avatarCard: isAvatarCardSurface(element, layer),
          nativeCard: isPassNativeProfileBackgroundCardSurface(element, layer, ancestorScanCache),
        }))
        .filter(
          ({
            element,
            explicit,
            season8,
            russianRecent,
            nestedProfileCard,
            avatarCard,
            nativeCard,
          }) =>
            (nativeCard ||
              selectedWrapper?.contains(element) ||
              season8 ||
              russianRecent ||
              nestedProfileCard ||
              avatarCard) &&
            isCardSurface(element, layer, nativeCard || explicit || nestedProfileCard || avatarCard)
        )
        .sort(
          (a, b) =>
            Number(b.season8) - Number(a.season8) ||
            Number(b.nestedProfileCard) - Number(a.nestedProfileCard) ||
            Number(b.avatarCard) - Number(a.avatarCard) ||
            Number(b.nativeCard) - Number(a.nativeCard) ||
            Number(b.russianRecent) - Number(a.russianRecent) ||
            Number(b.phrase) - Number(a.phrase) ||
            Number(b.explicit) - Number(a.explicit) ||
            Number(b.preferred) - Number(a.preferred) ||
            a.index - b.index ||
            area(a.element) - area(b.element)
        );
      const nativeCards = Array.from(
        new Set(layer.querySelectorAll('div, section, article, aside, a'))
      )
        .filter(
          (element) =>
            !isNativeProfileBackgroundIgnoredSurface(element, layer, ancestorScanCache) &&
            isPassNativeProfileBackgroundCardSurface(element, layer, ancestorScanCache)
        )
        .map((element, index) => ({
          element,
          index: surfaces.length + index,
          preferred: true,
          explicit: true,
          season8: false,
          phrase: false,
          russianRecent: false,
          nestedProfileCard: false,
          avatarCard: false,
          nativeCard: true,
        }));
      const seenSurfaceElements = new Set(surfaces.map((item) => item.element));

      for (const entry of nativeCards) {
        if (!seenSurfaceElements.has(entry.element)) {
          seenSurfaceElements.add(entry.element);
          surfaces.push(entry);
        }
      }
      const avatarCards = surfaces
        .filter((entry) => entry.avatarCard)
        .slice(0, 1)
        .map(({ element }) => element);
      const selectedWrappersList = surfaces
        .filter((entry) => isPanelSurface(entry.element, layer, entry))
        .slice(
          0,
          Math.max(0, Math.min(MAX_WRAPPER_SURFACES, MAX_MARKED_SURFACES - avatarCards.length))
        )
        .map(({ element }) => element);
      const remainingCardSlots = Math.max(
        0,
        MAX_MARKED_SURFACES - selectedWrappersList.length - avatarCards.length
      );
      const cards = surfaces
        .filter(
          (entry) =>
            !selectedWrappersList.includes(entry.element) && !avatarCards.includes(entry.element)
        )
        .slice(0, remainingCardSlots)
        .map(({ element }) => element);
      // Filter portrait banners while layout/styles are still clean, before writing attributes.
      const paintableCardsList = cards.filter((surface) => !shouldNeverReceiveCardPaint(surface));

      return { selectedWrappers: selectedWrappersList, paintableCards: paintableCardsList };
    });

    if (writeMarks) writeOpaqueSurfaceMarks(selection);

    return selection;
  }

  function writeOpaqueSurfaceMarks(selection) {
    for (const surface of selection.selectedWrappers) {
      if (surface.isConnected) setProfileBackgroundAttribute(surface, WRAPPER_ATTRIBUTE);
    }
    for (const surface of selection.paintableCards) {
      if (surface.isConnected) setProfileBackgroundAttribute(surface, CARD_ATTRIBUTE);
    }
  }

  // Everything after the surface selection: reads here see the selection's marks.
  function markOpaqueSurfacesTail(layer) {
    // Single authoritative portrait mark (clears any earlier multi-marks).
    markAvatarActionSurfaces(layer);
    markAvatarCardSurfaces(layer);
    stripCardPaintFromPortraitSurfaces(layer);
    markProfileSidebarSections(layer);
    applyNativeProfileBackgroundOverrides(layer);
    ensureOwnProfileBackgroundUploadButton(
      getProfileBackgroundRouteMode(location.pathname),
      getNicknameFromProfileUrl(location.pathname) || lastProfileNickname || ''
    );
    // Upload-host recovery may mark avatar-actions after the first pass.
    forceMarkAvatarCardFromActions(layer);
    stripCardPaintFromPortraitSurfaces(layer);
  }

  function shouldNeverReceiveCardPaint(element) {
    if (!(element instanceof HTMLElement)) return true;
    if (element.hasAttribute(AVATAR_CARD_ATTRIBUTE)) return true;
    if (hasPortraitBannerArtwork(element)) return true;
    if (/CardContent/i.test(String(element.className || ''))) return true;

    const rect = element.getBoundingClientRect();

    // Tall sidebar portrait shell with a circular avatar photo.
    if (
      rect.width >= 180 &&
      rect.width <= 440 &&
      rect.height >= 200 &&
      rect.height <= 640 &&
      element.querySelector?.('[class*="AvatarHolder"], [class*="StyledAvatar"], img')
    ) {
      return true;
    }

    return false;
  }

  function stripCardPaintFromPortraitSurfaces(layer) {
    if (!layer) return;

    for (const element of layer.querySelectorAll(`[${CARD_ATTRIBUTE}='true']`)) {
      if (shouldNeverReceiveCardPaint(element)) {
        removeProfileBackgroundAttribute(element, CARD_ATTRIBUTE);
      }
    }
  }

  function hasPortraitBannerArtwork(element) {
    if (!(element instanceof HTMLElement)) return false;
    const style = globalThis.getComputedStyle?.(element);

    return /url\(/i.test(String(style?.backgroundImage || ''));
  }

  function clearAvatarCardMarks(layer, keep = null) {
    const root = layer || document;

    for (const element of root.querySelectorAll(`[${AVATAR_CARD_ATTRIBUTE}='true']`)) {
      if (element === keep) continue;
      removeProfileBackgroundAttribute(element, AVATAR_CARD_ATTRIBUTE);
    }
    syncAvatarShellMarks();
  }

  function markAvatarCardSurfaces(layer) {
    const avatarCardCandidates = Array.from(layer.querySelectorAll('div')).filter((element) =>
      isAvatarCardSurface(element, layer)
    );

    avatarCardCandidates.sort((a, b) => {
      const artDelta = Number(hasPortraitBannerArtwork(b)) - Number(hasPortraitBannerArtwork(a));

      if (artDelta) return artDelta;

      const aShell = /CardContent/i.test(String(a.className || '')) ? 1 : 0;
      const bShell = /CardContent/i.test(String(b.className || '')) ? 1 : 0;

      if (aShell !== bShell) return aShell - bShell;

      // Prefer classic tall portrait over tiny strips.
      const aHeight = a.getBoundingClientRect().height;
      const bHeight = b.getBoundingClientRect().height;

      if (Math.abs(bHeight - aHeight) > 24) return bHeight - aHeight;

      return area(a) - area(b);
    });

    let avatarCard = avatarCardCandidates[0];

    if (!avatarCard) {
      avatarCard = findAvatarCardNearActions(layer);
    }

    // Слой может не содержать аватар-сайдбар (новый грид FACEIT держит его
    // вне PrimaryContent, а общая оболочка «слишком широкая» для finder'а).
    // Ищем карточку по документу с теми же содержательными guard'ами.
    if (!avatarCard) {
      const nickname = getNicknameFromProfileUrl(location.pathname);

      if (nickname) {
        const nicknameText = normalizeProfileCardText(nickname);

        avatarCard =
          Array.from(document.querySelectorAll('div')).find((element) => {
            const className = String(element.className || '');

            if (/CardContent|SecondaryContent|OtherContent/i.test(className)) return false;

            const rect = element.getBoundingClientRect();

            if (!element.querySelector('img')) return false;
            if (rect.width < 180 || rect.width > 440) return false;
            if (rect.height < 220 || rect.height > 620) return false;

            const text = normalizeProfileCardText(element.textContent || '');

            if (hasBoundedPhrase(text, 'редактировать профиль')) return false;
            if (hasBoundedPhrase(text, 'ред. профиль')) return false;
            if (hasBoundedPhrase(text, 'edit profile')) return false;
            if (hasBoundedPhrase(text, 'загрузить фон')) return false;

            return (
              text === nicknameText ||
              (text.includes(nicknameText) && text.length <= nicknameText.length + 96) ||
              hasPortraitBannerArtwork(element)
            );
          }) || null;
      }
    }

    if (!avatarCard) return;

    // Exactly one portrait mark: preserve the authoritative banner marker and
    // remove only stale alternatives so stable repairs emit no attribute writes.
    clearAvatarCardMarks(layer, avatarCard);
    // Drop solid card paint if it was applied earlier in the same pass.
    removeProfileBackgroundAttribute(avatarCard, CARD_ATTRIBUTE);
    setProfileBackgroundAttribute(avatarCard, AVATAR_CARD_ATTRIBUTE);
    syncAvatarShellMarks();
    markAvatarCardOuterChrome(avatarCard);
    markAvatarActionSurface(avatarCard);
    markAvatarCardShellChrome(avatarCard);
  }

  function findAvatarCardNearActions(layer) {
    const actions = layer.querySelector(`[${AVATAR_ACTIONS_ATTRIBUTE}='true']`);
    const nicknameText = normalizeProfileCardText(
      getNicknameFromProfileUrl(location.pathname) || ''
    );

    if (!actions) return null;

    const looksLikeAvatarCard = (element) => {
      if (!(element instanceof HTMLElement) || element === actions) return false;
      if (/CardContent/i.test(String(element.className || ''))) return false;
      const rect = element.getBoundingClientRect();

      if (rect.width < 160 || rect.width > 440 || rect.height < 36 || rect.height > 640) {
        return false;
      }
      const text = normalizeProfileCardText(element.textContent || '');
      const hasImage = Boolean(element.querySelector('img'));
      const mentionsNickname = Boolean(nicknameText) && text.includes(nicknameText);

      return hasPortraitBannerArtwork(element) || hasImage || mentionsNickname;
    };

    let sibling = actions.previousElementSibling;

    while (sibling) {
      if (looksLikeAvatarCard(sibling)) return sibling;
      sibling = sibling.previousElementSibling;
    }

    // Walk a couple parents: compact redesign nests edit/share separately.
    let parent = actions.parentElement;

    for (let depth = 0; depth < 3 && parent && parent !== layer; depth += 1) {
      for (const child of Array.from(parent.children)) {
        if (looksLikeAvatarCard(child)) return child;
      }
      if (looksLikeAvatarCard(parent) && parent.querySelector('img')) return parent;
      parent = parent.parentElement;
    }

    // Last resort: portrait image holder near the action band.
    const actionRect = actions.getBoundingClientRect();
    const portrait = Array.from(layer.querySelectorAll('img')).find((image) => {
      const rect = image.getBoundingClientRect();

      return (
        rect.width >= 72 &&
        rect.height >= 72 &&
        rect.width <= 220 &&
        Math.abs(rect.left - actionRect.left) <= 120 &&
        rect.bottom <= actionRect.top + 24
      );
    });

    if (portrait) {
      let current = portrait.parentElement;

      for (let depth = 0; depth < 5 && current && current !== layer; depth += 1) {
        if (looksLikeAvatarCard(current)) return current;
        current = current.parentElement;
      }
    }

    return null;
  }

  function markAvatarCardShellChrome(avatarCard) {
    // Intentionally do not mark CardContent / SecondaryContent as "extra".
    // Those shells own the native portrait artwork (background-image). Clearing
    // them removes the profile card artwork entirely.
    void avatarCard;
  }

  function markProfileAvatarActionSurface(surface) {
    setProfileBackgroundAttribute(surface, AVATAR_ACTIONS_ATTRIBUTE);
    syncAvatarShellMarks();
    const nickname = getNicknameFromProfileUrl(location.pathname) || '';
    const hasForeignAction = Array.from(surface.querySelectorAll('a, button')).some((control) => {
      const label = String(control.textContent || '')
        .trim()
        .replace(/\s+/g, ' ');

      return /^(?:add friend|friends|message|добавить (?:друга|в друзья)|друзья|написать)(?:\s|$)/i.test(
        label
      );
    });

    if (
      hasForeignAction &&
      !isOwnProfileNickname(nickname) &&
      !hasVisibleProfileEditControlWithin(surface)
    ) {
      setProfileBackgroundAttribute(surface, FOREIGN_ACTIONS_ATTRIBUTE);
    } else {
      removeProfileBackgroundAttribute(surface, FOREIGN_ACTIONS_ATTRIBUTE);
    }
  }

  function markAvatarActionSurface(avatarCard) {
    const parent = avatarCard.parentElement;

    if (!parent) return;

    const siblingsAfterAvatar = Array.from(parent.children).slice(
      Array.from(parent.children).indexOf(avatarCard) + 1
    );
    const actionSurfaces = siblingsAfterAvatar.filter(
      (element) =>
        element.tagName.toLowerCase() === 'div' &&
        element.querySelector('a, button') &&
        isAvatarActionSurface(element, avatarCard)
    );

    for (const actionSurface of actionSurfaces) {
      markProfileAvatarActionSurface(actionSurface);
    }
  }

  function markAvatarActionSurfaces(layer) {
    clearInvalidProfileAvatarActionSurfaceMarks(layer);
    const actionSurfaces = Array.from(layer.querySelectorAll('div'))
      .filter((element) => isProfileAvatarActionTextSurface(element, layer))
      .sort((a, b) => area(a) - area(b));

    for (const actionSurface of actionSurfaces) {
      markProfileAvatarActionSurface(actionSurface);
    }
  }

  function clearInvalidProfileAvatarActionSurfaceMarks(layer) {
    for (const element of document.querySelectorAll(`[${AVATAR_ACTIONS_ATTRIBUTE}='true']`)) {
      if (!(element instanceof HTMLElement)) continue;
      if (!layer.contains(element) || isProfileAvatarActionPortalSurface(element, layer)) {
        removeProfileBackgroundAttribute(element, AVATAR_ACTIONS_ATTRIBUTE);
        removeProfileBackgroundAttribute(element, FOREIGN_ACTIONS_ATTRIBUTE);
      } else {
        markProfileAvatarActionSurface(element);
      }
    }
    syncAvatarShellMarks();
  }

  function isProfileAvatarActionPortalSurface(element, layer) {
    if (!(element instanceof HTMLElement)) return false;
    if (layer instanceof HTMLElement && !layer.contains(element)) return true;

    return Boolean(
      element.closest?.(
        "dialog, [role='dialog'], [aria-modal='true'], [data-dialog-type='TRAY'], [data-dialog-type='tray']"
      )
    );
  }

  function isProfileAvatarActionTextSurface(element, layer = null) {
    if (isProfileAvatarActionPortalSurface(element, layer)) return false;
    const rect = element.getBoundingClientRect();
    const text = normalizeProfileCardText(element.textContent || '');

    return (
      rect.width >= 140 &&
      rect.width <= 480 &&
      rect.height >= 28 &&
      rect.height <= 240 &&
      element.querySelector('a, button') &&
      (((hasBoundedPhrase(text, 'редактировать профиль') ||
        hasBoundedPhrase(text, 'ред. профиль') ||
        hasBoundedPhrase(text, 'edit profile')) &&
        (hasBoundedPhrase(text, 'поделиться') || hasBoundedPhrase(text, 'share'))) ||
        hasBoundedPhrase(text, 'добавить друга') ||
        hasBoundedPhrase(text, 'add friend') ||
        hasBoundedPhrase(text, 'друзья') ||
        hasBoundedPhrase(text, 'friends') ||
        hasBoundedPhrase(text, 'написать') ||
        hasBoundedPhrase(text, 'message'))
    );
  }

  function markProfileSidebarSections(layer) {
    const sections = Array.from(layer.querySelectorAll('div, section, article, aside'));
    const guestBookSections = sections.filter((section) => {
      const rect = section.getBoundingClientRect();

      if (rect.height < 100 || rect.width < 200 || rect.width > 420) return false;

      return isGuestBookProfileSection(normalizeProfileCardText(section.textContent || ''), rect);
    });
    const nativeGuestBookSections = getNativeGuestBookProfileSections(layer);
    // A titled native section is the guestbook; a box inside it qualified only
    // while its comments were still loading. Marking it then depended on a later
    // unrelated pass to clear it again.
    const guestBookSurfaces = new Set(
      guestBookSections.filter(
        (section) =>
          !guestBookSections.some((child) => child !== section && section.contains(child)) &&
          !nativeGuestBookSections.some((native) => native !== section && native.contains(section))
      )
    );

    // Native guestbook headings can outlive a hidden body; mark the whole section
    // without depending on its current height or generic card/wrapper paint.
    for (const section of nativeGuestBookSections) {
      guestBookSurfaces.add(section);
      // A Col host outside div/section/article/aside never reaches the loop
      // below; mark it here so the gap probes cannot stay open forever.
      setProfileBackgroundAttribute(section, GUEST_BOOK_ATTRIBUTE);
    }

    for (const section of sections) {
      // Guestbooks grow with their comments; only mark the innermost section,
      // never a mixed sidebar or a shell wrapping extra promo surfaces.
      if (guestBookSurfaces.has(section)) {
        setProfileBackgroundAttribute(section, GUEST_BOOK_ATTRIBUTE);
        continue;
      }
      const rect = section.getBoundingClientRect();

      if (rect.width < 160 || rect.width > 420 || rect.height < 40 || rect.height > 520) continue;
      // Use full textContent: redesigned cards put labels only in nested nodes.
      const text = normalizeProfileCardText(section.textContent || '');

      if (hasBoundedPhrase(text, 'участник с') || hasBoundedPhrase(text, 'member since')) {
        // Skip shells that also wrap neighboring sidebar sections (games history, etc.).
        if (isMixedSidebarDescriptionShell(text)) continue;

        // Keep the tight description shell — never promote into a parent that also
        // wraps game history / activity (that shell gets stripped later and hide fails).
        const descriptionSurface = findProfileDescriptionSurface(section, layer);
        const surfaceText = normalizeProfileCardText(descriptionSurface.textContent || '');

        if (isMixedSidebarDescriptionShell(surfaceText)) continue;

        setProfileBackgroundAttribute(descriptionSurface, PROFILE_DESCRIPTION_ATTRIBUTE);
        markProfileDescriptionIconRows(
          layer,
          getProfileDescriptionIconAnchor(descriptionSurface, layer)
        );
        continue;
      }
      if (
        hasBoundedPhrase(text, 'недавняя активность') ||
        hasBoundedPhrase(text, 'recent activity')
      ) {
        // Prefer the compact activity card, not a tall parent that also wraps
        // neighboring sidebar blocks.
        if (rect.height <= 360) {
          const surface = findProfileSidebarSectionSurface(section, layer);

          setProfileBackgroundAttribute(surface, RECENT_ACTIVITY_ATTRIBUTE);
          markRecentActivityParts(surface);
          markRecentActivityCells(surface);
        }
        continue;
      }
      if (
        hasBoundedPhrase(text, 'история игр') ||
        hasBoundedPhrase(text, 'game history') ||
        hasBoundedPhrase(text, 'games histories')
      ) {
        // Require a games card (title + CS2/CS:GO rows), not a 50px title strip.
        // Single-game profiles are ~100–130px tall; multi-game taller.
        if (
          rect.height >= 80 &&
          rect.height <= 420 &&
          (hasBoundedPhrase(text, 'cs2') ||
            hasBoundedPhrase(text, 'cs go') ||
            hasBoundedPhrase(text, 'cs:go') ||
            hasBoundedPhrase(text, 'csgo') ||
            hasBoundedPhrase(text, 'матч'))
        ) {
          const surface = findProfileSidebarSectionSurface(section, layer);

          setProfileBackgroundAttribute(surface, GAME_HISTORY_ATTRIBUTE);
        }
        continue;
      }
    }
    markProfileDescriptionBadgeShowcases(layer);
    markBestMomentsSection(layer, sections);
    // Hard pass: redesigned SPA sometimes leaves sections unmarked after first paint.
    forceMarkGameHistorySurfaces(layer);
    stripDescriptionMarksFromGameHistory(layer);
    forceMarkDescriptionSurfaces(layer);
    // Dividers need final description / games marks for placement checks.
    markSidebarDividers(layer);
    markSeasonChromeSurfaces(layer);
    markSeasonRecapSurfaces(layer);
    forceMarkAvatarCardFromActions(layer);
  }

  function getNativeGuestBookProfileSections(layer) {
    const sections = new Set();
    const guestBookTitle = /^(?:гостевая книга|guest ?book)(?:\s*\d+)?$/;
    // Each title-level node counts as at most one sidebar section kind, and
    // only on an exact title match: free-form comment text rendered in a
    // span/heading node must not suppress marking.
    const getTitleKind = (text) => {
      if (guestBookTitle.test(text)) return 'guestBook';
      if (/^(?:история игр|game history|games histories)(?:\s*\d+)?$/.test(text)) {
        return 'gameHistory';
      }
      if (/^(?:недавняя активность|recent activity)(?:\s*\d+)?$/.test(text)) {
        return 'recentActivity';
      }
      if (/^(?:участник с|member since)(?:\s|$)/.test(text)) return 'description';

      return null;
    };

    for (const title of layer.querySelectorAll(
      "aside[class*='SecondaryContent-sc-'] :is(span, h2, h3, h4, h5, h6)"
    )) {
      const text = normalizeProfileCardText(title.textContent || '');

      if (!guestBookTitle.test(text)) continue;
      const sidebar = title.closest("aside[class*='SecondaryContent-sc-']");
      const section = title.closest("[class*='Col-sc-']");

      if (!section || section === sidebar || !sidebar.contains(section)) {
        continue;
      }
      const titleKinds = new Set();

      for (const node of section.querySelectorAll('span, h2, h3, h4, h5, h6')) {
        const kind = getTitleKind(normalizeProfileCardText(node.textContent || ''));

        if (kind) titleKinds.add(kind);
      }
      if (titleKinds.size > 1) continue;
      sections.add(section);
    }

    return Array.from(sections);
  }

  function hasUnmarkedGuestBookProfileSection(layer) {
    if (
      getNativeGuestBookProfileSections(layer).some(
        (section) => section.getAttribute(GUEST_BOOK_ATTRIBUTE) !== 'true'
      )
    ) {
      return true;
    }
    if (layer.querySelector(`[${GUEST_BOOK_ATTRIBUTE}='true']`)) return false;

    return Array.from(layer.querySelectorAll('div, section, article, aside')).some((section) => {
      const rect = section.getBoundingClientRect();

      if (rect.height < 100 || rect.width < 200 || rect.width > 420) return false;
      const text = normalizeProfileCardText(section.textContent || '');

      return isGuestBookProfileSection(text, rect);
    });
  }

  function isGuestBookProfileSection(text, rect) {
    return (
      (hasBoundedPhrase(text, 'гостевая книга') ||
        hasBoundedPhrase(text, 'guest book') ||
        hasBoundedPhrase(text, 'guestbook')) &&
      rect.height >= 100 &&
      rect.width >= 200 &&
      rect.width <= 420 &&
      !isMixedProfileSidebarSectionShell(text) &&
      // Заполненная книга: счётчик в заголовке («Гостевая книга (1)») и/или
      // ссылка «Смотреть все»; пустая — маркеры пустоты. Без них карточка
      // с реальными комментариями не маркировалась и не скрывалась тумблером.
      (/гостев[ао][яй]?\s*книг[ае]?\s*\(\d+\)|(?:guest ?book)\s*\(\d+\)/i.test(text) ||
        hasBoundedPhrase(text, 'смотреть все') ||
        hasBoundedPhrase(text, 'see all') ||
        hasBoundedPhrase(text, 'пуста') ||
        hasBoundedPhrase(text, 'empty') ||
        hasBoundedPhrase(text, 'постов') ||
        hasBoundedPhrase(text, 'posts') ||
        hasBoundedPhrase(text, 'пока нет') ||
        hasBoundedPhrase(text, 'no posts'))
    );
  }

  function isSeasonRecapPromoSurface(element) {
    // Order-independent twin of the markSeasonRecapSurfaces filter: the promo tile
    // is owned by the season-recap marker and must never receive wrapper/card paint.
    if (element.hasAttribute?.(SEASON_RECAP_ATTRIBUTE)) return true;
    const rect = element.getBoundingClientRect();

    if (rect.width < 160 || rect.width > 420 || rect.height < 60 || rect.height > 160) {
      return false;
    }
    const text = normalizeProfileCardText(element.textContent || '');
    const hasRecap =
      hasBoundedPhrase(text, 'season 8 recap') ||
      hasBoundedPhrase(text, 'season recap') ||
      hasBoundedPhrase(text, 'итоги сезона') ||
      (hasBoundedPhrase(text, 'season 8') && hasBoundedPhrase(text, 'recap'));
    const hasReload = hasBoundedPhrase(text, 'перезагрузка') || hasBoundedPhrase(text, 'reload');

    return hasRecap && hasReload;
  }

  function hasUnmarkedSeasonRecapPromoSurface(layer) {
    if (document.querySelector(`[${SEASON_RECAP_ATTRIBUTE}='true']`)) return false;

    return getSeasonRecapPromoCandidates(layer).length > 0;
  }

  function getSeasonRecapPromoCandidates(layer) {
    const candidates = new Set(layer.querySelectorAll('a, button, div, section, article'));

    // When active sidebar toggles alter layout, FACEIT can choose a reusable
    // main-content layer that excludes this sibling promo. The class narrows
    // discovery only; text and size still own the marker boundary.
    for (const element of document.querySelectorAll("[class*='Banners-sc-']")) {
      candidates.add(element);
    }

    return Array.from(candidates).filter((element) => isSeasonRecapPromoSurface(element));
  }

  function markSeasonRecapSurfaces(layer) {
    // Sidebar promo tile: "Season 8 recap" / "Перезагрузка".
    // Prefer the full banner shell (~90px), not the nested title column (~49px).
    const nodes = getSeasonRecapPromoCandidates(layer)
      .filter((element) => {
        const rect = element.getBoundingClientRect();

        if (rect.width < 160 || rect.width > 420 || rect.height < 60 || rect.height > 160) {
          return false;
        }
        const text = normalizeProfileCardText(element.textContent || '');

        // Avoid shells that also wrap member-since / game history / guest book.
        if (
          hasBoundedPhrase(text, 'участник с') ||
          hasBoundedPhrase(text, 'история игр') ||
          hasBoundedPhrase(text, 'гостевая книга') ||
          hasBoundedPhrase(text, 'недавняя активность')
        ) {
          return false;
        }
        const hasRecap =
          hasBoundedPhrase(text, 'season 8 recap') ||
          hasBoundedPhrase(text, 'season recap') ||
          hasBoundedPhrase(text, 'итоги сезона') ||
          (hasBoundedPhrase(text, 'season 8') && hasBoundedPhrase(text, 'recap'));
        const hasReload =
          hasBoundedPhrase(text, 'перезагрузка') || hasBoundedPhrase(text, 'reload');

        return hasRecap && hasReload;
      })
      .sort((a, b) => area(b) - area(a));

    const recap = nodes[0] || null;

    for (const element of document.querySelectorAll(`[${SEASON_RECAP_ATTRIBUTE}='true']`)) {
      if (element !== recap) removeProfileBackgroundAttribute(element, SEASON_RECAP_ATTRIBUTE);
    }
    if (recap) setProfileBackgroundAttribute(recap, SEASON_RECAP_ATTRIBUTE);
  }

  function findProfileDescriptionSurface(section, layer) {
    let surface = section;
    let current = section.parentElement;

    while (current && current !== layer) {
      const rect = current.getBoundingClientRect();
      const parentText = normalizeProfileCardText(current.textContent || '');

      if (
        current.hasAttribute(AVATAR_CARD_ATTRIBUTE) ||
        current.hasAttribute(WRAPPER_ATTRIBUTE) ||
        current.hasAttribute(CARD_ATTRIBUTE) ||
        current.hasAttribute(GAME_HISTORY_ATTRIBUTE) ||
        current.hasAttribute(RECENT_ACTIVITY_ATTRIBUTE) ||
        rect.width < 160 ||
        rect.width > 420 ||
        rect.height < 40 ||
        rect.height > 280 ||
        isDescriptionGameHistoryText(parentText) ||
        hasBoundedPhrase(parentText, 'недавняя активность') ||
        hasBoundedPhrase(parentText, 'recent activity') ||
        hasBoundedPhrase(parentText, 'гостевая книга') ||
        hasBoundedPhrase(parentText, 'guest book') ||
        hasBoundedPhrase(parentText, 'guestbook')
      ) {
        break;
      }

      surface = current;
      current = current.parentElement;
    }

    return surface;
  }

  function forceMarkDescriptionSurfaces(layer) {
    // Ensure the member-since / bio block itself is marked even if walk-up failed.
    if (hasCoreProfileDescriptionMark(layer)) return;

    const nodes = Array.from(layer.querySelectorAll('div, section, article'))
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        const text = normalizeProfileCardText(element.textContent || '');

        return (
          rect.width >= 160 &&
          rect.width <= 420 &&
          rect.height >= 40 &&
          rect.height <= 220 &&
          (hasBoundedPhrase(text, 'участник с') || hasBoundedPhrase(text, 'member since')) &&
          !isMixedSidebarDescriptionShell(text) &&
          !isDescriptionGameHistoryText(text)
        );
      })
      .sort((a, b) => area(a) - area(b));

    if (!nodes[0]) return;

    setProfileBackgroundAttribute(nodes[0], PROFILE_DESCRIPTION_ATTRIBUTE);
    markProfileDescriptionIconRows(layer, getProfileDescriptionIconAnchor(nodes[0], layer));
  }

  function stripDescriptionMarksFromGameHistory(layer) {
    // Description icon-row heuristics can falsely tag CS2/CS:GO rows.
    for (const games of layer.querySelectorAll(`[${GAME_HISTORY_ATTRIBUTE}='true']`)) {
      removeProfileBackgroundAttribute(games, PROFILE_DESCRIPTION_ATTRIBUTE);
      for (const nested of games.querySelectorAll(`[${PROFILE_DESCRIPTION_ATTRIBUTE}='true']`)) {
        removeProfileBackgroundAttribute(nested, PROFILE_DESCRIPTION_ATTRIBUTE);
      }
    }

    for (const element of layer.querySelectorAll(`[${PROFILE_DESCRIPTION_ATTRIBUTE}='true']`)) {
      const text = normalizeProfileCardText(element.textContent || '');

      // Drop mixed shells (description + games/activity) and pure game-history false positives.
      if (isMixedSidebarDescriptionShell(text) || isDescriptionGameHistoryText(text)) {
        removeProfileBackgroundAttribute(element, PROFILE_DESCRIPTION_ATTRIBUTE);
      }
    }
  }

  function isMixedSidebarDescriptionShell(text) {
    return (
      hasBoundedPhrase(text, 'история игр') ||
      hasBoundedPhrase(text, 'game history') ||
      hasBoundedPhrase(text, 'недавняя активность') ||
      hasBoundedPhrase(text, 'recent activity') ||
      hasBoundedPhrase(text, 'гостевая книга') ||
      hasBoundedPhrase(text, 'guest book') ||
      hasBoundedPhrase(text, 'guestbook')
    );
  }

  function isMixedProfileSidebarSectionShell(text) {
    const sectionCount = [
      hasBoundedPhrase(text, 'участник с') || hasBoundedPhrase(text, 'member since'),
      hasBoundedPhrase(text, 'история игр') ||
        hasBoundedPhrase(text, 'game history') ||
        hasBoundedPhrase(text, 'games histories'),
      hasBoundedPhrase(text, 'недавняя активность') || hasBoundedPhrase(text, 'recent activity'),
      hasBoundedPhrase(text, 'гостевая книга') ||
        hasBoundedPhrase(text, 'guest book') ||
        hasBoundedPhrase(text, 'guestbook'),
    ].filter(Boolean).length;

    return sectionCount > 1;
  }

  // A bio may name the game ("CS:GO player"): inside a member-since block only
  // the games card's match counts reveal a wrapped game history.
  function isDescriptionGameHistoryText(text) {
    if (!hasBoundedPhrase(text, 'участник с') && !hasBoundedPhrase(text, 'member since')) {
      return isGameHistoryText(text);
    }

    return (
      (hasBoundedPhrase(text, 'матчей') || hasBoundedPhrase(text, 'matches')) &&
      isGameHistoryText(text)
    );
  }

  function isGameHistoryText(text) {
    return (
      hasBoundedPhrase(text, 'история игр') ||
      hasBoundedPhrase(text, 'game history') ||
      hasBoundedPhrase(text, 'cs2') ||
      hasBoundedPhrase(text, 'cs go') ||
      hasBoundedPhrase(text, 'cs:go') ||
      hasBoundedPhrase(text, 'csgo') ||
      // Require match-count wording with a game title, not bare "matches" in other blocks.
      ((hasBoundedPhrase(text, 'матчей') || hasBoundedPhrase(text, 'matches')) &&
        (hasBoundedPhrase(text, 'cs2') ||
          hasBoundedPhrase(text, 'cs go') ||
          hasBoundedPhrase(text, 'cs:go') ||
          hasBoundedPhrase(text, 'csgo') ||
          hasBoundedPhrase(text, 'история игр') ||
          hasBoundedPhrase(text, 'game history')))
    );
  }

  function forceMarkGameHistorySurfaces(layer) {
    const marked = Array.from(layer.querySelectorAll(`[${GAME_HISTORY_ATTRIBUTE}='true']`));
    const hasCompleteGameHistoryText = (element) => {
      const text = normalizeProfileCardText(element.textContent || '');

      return (
        !isMixedProfileSidebarSectionShell(text) &&
        (hasBoundedPhrase(text, 'история игр') ||
          hasBoundedPhrase(text, 'game history') ||
          hasBoundedPhrase(text, 'games histories')) &&
        (hasBoundedPhrase(text, 'cs2') ||
          hasBoundedPhrase(text, 'cs go') ||
          hasBoundedPhrase(text, 'csgo') ||
          hasBoundedPhrase(text, 'матч'))
      );
    };
    // A hidden card has no geometry. Keep its verified full-card marker instead
    // of unhiding it to measure it on every maintenance pass.
    const hiddenCard = gameHistoryHidden ? marked.find(hasCompleteGameHistoryText) : null;

    if (hiddenCard) {
      for (const element of marked) {
        if (element !== hiddenCard)
          removeProfileBackgroundAttribute(element, GAME_HISTORY_ATTRIBUTE);
      }

      return;
    }

    const nodes = Array.from(layer.querySelectorAll('div, section, aside'))
      .filter((element) => {
        const rect = element.getBoundingClientRect();

        // Single-game profiles are ~100–130px; multi-game (CS2+CS:GO) taller.
        // Prefer shells that include the title + at least one game row.
        return (
          rect.width >= 160 &&
          rect.width <= 420 &&
          rect.height >= 80 &&
          rect.height <= 420 &&
          hasCompleteGameHistoryText(element)
        );
      })
      // Prefer the largest complete card, not a collapsed title strip.
      .sort((a, b) => area(b) - area(a));

    // Only replace stale alternatives. Removing the correct marker first
    // changes display and forces layout while measuring the candidates.
    for (const element of marked) {
      if (element !== nodes[0]) removeProfileBackgroundAttribute(element, GAME_HISTORY_ATTRIBUTE);
    }
    if (nodes[0]) setProfileBackgroundAttribute(nodes[0], GAME_HISTORY_ATTRIBUTE);
  }

  function forceMarkAvatarCardFromActions(layer) {
    // Only mark a compact nickname strip when the tall portrait card is missing.
    // Prefer not to paint over native banner artwork.
    if (layer.querySelector(`[${AVATAR_CARD_ATTRIBUTE}='true']`)) return;

    const nicknameText = normalizeProfileCardText(
      getNicknameFromProfileUrl(location.pathname) || ''
    );
    const actionNodes = Array.from(
      layer?.querySelectorAll?.(`[${AVATAR_ACTIONS_ATTRIBUTE}='true']`) || []
    ).filter((element) => !isProfileAvatarActionPortalSurface(element, layer));

    const isAvatarCandidate = (element, actions) => {
      if (!(element instanceof HTMLElement) || element === actions) return false;
      if (actions.contains(element) || element.contains(actions)) return false;
      // Never mark the outer CardContent shell — that is not the banner card.
      if (/CardContent/i.test(String(element.className || ''))) return false;

      const rect = element.getBoundingClientRect();

      // Avoid marking the full left column shell (kills portrait + games layout).
      if (rect.height > 480 || rect.width > 420) return false;

      const text = normalizeProfileCardText(element.textContent || '');
      const hasImage = Boolean(element.querySelector?.('img'));
      const mentionsNickname = Boolean(nicknameText) && text.includes(nicknameText);

      return hasImage || mentionsNickname || hasPortraitBannerArtwork(element);
    };

    const scoreCandidate = (element) => {
      const rect = element.getBoundingClientRect();

      return (
        Number(hasPortraitBannerArtwork(element)) * 1_000_000 +
        Number(Boolean(element.querySelector?.('img'))) * 1000 +
        rect.height
      );
    };

    for (const actions of actionNodes) {
      let current = actions;
      let best = null;

      // Walk up a few parents: edit/share may be nested under the action host.
      for (let depth = 0; depth < 5 && current; depth += 1) {
        const parent = current.parentElement;

        if (!parent) break;

        for (const child of Array.from(parent.children)) {
          if (!isAvatarCandidate(child, actions)) continue;
          if (!best || scoreCandidate(child) > scoreCandidate(best)) best = child;
        }

        current = parent;
      }

      if (best) {
        clearAvatarCardMarks(layer, best);
        removeProfileBackgroundAttribute(best, CARD_ATTRIBUTE);
        setProfileBackgroundAttribute(best, AVATAR_CARD_ATTRIBUTE);
        syncAvatarShellMarks();

        return;
      }
    }
  }

  function markRecentActivityParts(surface) {
    const children = Array.from(surface.children).filter(
      (element) => element instanceof HTMLElement
    );

    let calendar =
      children.find((element) => /Card-sc-|styles__Card-/i.test(String(element.className || ''))) ||
      null;

    if (!calendar) {
      calendar =
        children.find((element) => {
          const rect = element.getBoundingClientRect();

          return (
            rect.height >= 72 &&
            Boolean(
              element.querySelector(
                '[class*="Cell-"], [class*="Graph-"], [class*="MonthLabel"], [class*="MonthLabels"]'
              )
            )
          );
        }) || null;
    }

    const footerNodes = new Set();

    if (calendar) {
      setProfileBackgroundAttribute(calendar, RECENT_ACTIVITY_CALENDAR_ATTRIBUTE);
    }

    for (const child of children) {
      if (child === calendar) continue;

      const text = normalizeProfileCardText(child.textContent || '');

      if (
        hasBoundedPhrase(text, 'сыгранных') ||
        hasBoundedPhrase(text, 'matches played') ||
        hasBoundedPhrase(text, 'played matches') ||
        hasBoundedPhrase(text, 'матчей') ||
        hasBoundedPhrase(text, 'matches')
      ) {
        setProfileBackgroundAttribute(child, RECENT_ACTIVITY_FOOTER_ATTRIBUTE);
        footerNodes.add(child);
      }
    }

    // Panel opacity belongs on the calendar card only; remove only stale marks
    // so a stable repair does not rewrite the selected calendar/footer nodes.
    for (const element of surface.querySelectorAll(
      `[${RECENT_ACTIVITY_CALENDAR_ATTRIBUTE}], [${RECENT_ACTIVITY_FOOTER_ATTRIBUTE}]`
    )) {
      if (element !== calendar) {
        removeProfileBackgroundAttribute(element, RECENT_ACTIVITY_CALENDAR_ATTRIBUTE);
      }
      if (!footerNodes.has(element)) {
        removeProfileBackgroundAttribute(element, RECENT_ACTIVITY_FOOTER_ATTRIBUTE);
      }
    }
  }

  function markRecentActivityCells(surface) {
    const surfaceRect = surface.getBoundingClientRect();
    const cells = Array.from(surface.querySelectorAll('div, span, i, button')).filter((element) =>
      isRecentActivityCell(element, surface, surfaceRect)
    );
    const dirty = [];

    // Phase 1: clear our themed attribute from all dirty cells in one batch so
    // Phase 2 triggers a single style recalculation instead of one per cell.
    for (const cell of cells) {
      // Reuse the native level until React changes the cell's native paint inputs.
      // New/recycled cells must be read without our themed marker influencing CSS.
      const signature = JSON.stringify([cell.getAttribute('class'), cell.getAttribute('style')]);
      const native = recentActivityNativeCells.get(cell);

      if (!native || native.signature !== signature) {
        if (cell.hasAttribute(RECENT_ACTIVITY_CELL_ATTRIBUTE)) {
          removeProfileBackgroundAttribute(cell, RECENT_ACTIVITY_CELL_ATTRIBUTE);
        }
        dirty.push({ cell, signature });
      }
    }

    // Phase 2: read native background colors together while styles are clean.
    for (const entry of dirty) {
      const style = globalThis.getComputedStyle?.(entry.cell);

      recentActivityNativeCells.set(entry.cell, {
        signature: entry.signature,
        intensity: readRecentActivityIntensity(String(style?.backgroundColor || '')),
      });
    }

    // Phase 3: write only changed cell attributes.
    for (const cell of cells) {
      const intensity = recentActivityNativeCells.get(cell)?.intensity || 0;
      const nextValue = intensity > 0 ? `active-${intensity}` : 'idle';

      if (cell.getAttribute(RECENT_ACTIVITY_CELL_ATTRIBUTE) !== nextValue) {
        setProfileBackgroundAttribute(cell, RECENT_ACTIVITY_CELL_ATTRIBUTE, nextValue);
      }
      profileMarkingPassCells?.add(cell);
    }
  }

  function readRecentActivityIntensity(background) {
    const match = String(background || '')
      .replace(/\s+/g, '')
      .match(/^rgba?\((\d+),(\d+),(\d+)(?:,([0-9.]+))?\)$/i);

    if (!match) return 0;

    const red = Number(match[1]);
    const green = Number(match[2]);
    const blue = Number(match[3]);
    const alpha = match[4] === undefined ? 1 : Number(match[4]);

    if (!Number.isFinite(alpha) || alpha < 0.05) return 0;
    if (red <= 40 && green <= 40 && blue <= 40) return 0;
    if (red >= 220 && green >= 220 && blue >= 220 && alpha < 0.2) return 0;

    // Map original FACEIT purple intensity to 1..4 shade steps.
    const strength = Math.max(red, green, blue) / 255;
    const score = Math.min(Math.max(strength * alpha, 0), 1);

    if (score < 0.2) return 1;
    if (score < 0.4) return 2;
    if (score < 0.7) return 3;

    return 4;
  }

  function isRecentActivityCell(element, surface, precomputedSurfaceRect = null) {
    if (element === surface) return false;
    if (element.querySelector('img, svg, a, button, input')) return false;

    // Weekday/month labels are same-sized as cells but must stay plain text.
    const className = String(element.className || '');

    if (/DayLabel|DayLabels|MonthLabel|MonthLabels/i.test(className)) return false;
    if (String(element.textContent || '').trim()) return false;

    const rect = element.getBoundingClientRect();
    const surfaceRect = precomputedSurfaceRect || surface.getBoundingClientRect();

    return (
      rect.width >= 4 &&
      rect.width <= 20 &&
      rect.height >= 4 &&
      rect.height <= 20 &&
      Math.abs(rect.width - rect.height) <= 6 &&
      rect.left >= surfaceRect.left - 4 &&
      rect.right <= surfaceRect.right + 4 &&
      rect.top >= surfaceRect.top - 4 &&
      rect.bottom <= surfaceRect.bottom + 4
    );
  }

  function markSidebarDividers(layer) {
    // Drop previous marks first: a bad divider mark with height:1px collapses the
    // whole left profile column (banner + games + activity stacked).
    for (const element of layer.querySelectorAll(`[${SIDEBAR_DIVIDER_ATTRIBUTE}='true']`)) {
      element.removeAttribute(SIDEBAR_DIVIDER_ATTRIBUTE);
    }

    // Prefer the hairline immediately under the description block (next sibling).
    for (const description of layer.querySelectorAll(`[${PROFILE_DESCRIPTION_ATTRIBUTE}='true']`)) {
      // Only use the core member-since / bio shell as the anchor.
      const text = normalizeProfileCardText(description.textContent || '');

      if (!hasBoundedPhrase(text, 'участник с') && !hasBoundedPhrase(text, 'member since')) {
        continue;
      }

      let sibling = description.nextElementSibling;

      for (let depth = 0; depth < 4 && sibling; depth += 1) {
        if (isHairlineDividerElement(sibling)) {
          setProfileBackgroundAttribute(sibling, SIDEBAR_DIVIDER_ATTRIBUTE);
          break;
        }
        const siblingRect = sibling.getBoundingClientRect();

        // Stop if we hit real content (games history / activity).
        if (siblingRect.height > 8) break;
        sibling = sibling.nextElementSibling;
      }
    }

    const candidates = Array.from(layer.querySelectorAll('div, hr, span')).filter((element) =>
      isSidebarDividerSurface(element, layer)
    );

    for (const candidate of candidates) {
      setProfileBackgroundAttribute(candidate, SIDEBAR_DIVIDER_ATTRIBUTE);
    }
  }

  function isHairlineDividerElement(element) {
    if (!(element instanceof HTMLElement)) return false;
    const rect = element.getBoundingClientRect();

    if (!(rect.height > 0 && rect.height <= 3 && rect.width >= 120 && rect.width <= 420)) {
      return false;
    }
    if (String(element.textContent || '').trim()) return false;
    if (element.querySelector('img, svg, a, button, input, canvas')) return false;

    return true;
  }

  function isSidebarDividerSurface(element, layer) {
    if (
      element.hasAttribute(AVATAR_CARD_ATTRIBUTE) ||
      element.hasAttribute(AVATAR_ACTIONS_ATTRIBUTE) ||
      element.hasAttribute(RECENT_ACTIVITY_ATTRIBUTE) ||
      element.hasAttribute(GAME_HISTORY_ATTRIBUTE) ||
      element.hasAttribute(GUEST_BOOK_ATTRIBUTE) ||
      element.hasAttribute(PROFILE_DESCRIPTION_ATTRIBUTE) ||
      element.hasAttribute(PROFILE_CARD_EXTRA_ATTRIBUTE)
    ) {
      return false;
    }

    const rect = element.getBoundingClientRect();

    // Hard requirement: only hairline nodes. Never mark bordered sections —
    // height:1px CSS on those crushed the entire profile sidebar.
    if (!(rect.height > 0 && rect.height <= 3 && rect.width >= 120 && rect.width <= 420)) {
      return false;
    }

    // Skip nodes that still contain real content (text / controls / images).
    const text = String(element.textContent || '').trim();

    if (text.length > 0) return false;
    if (element.querySelector('img, svg, a, button, input, canvas')) return false;

    const avatarCard = layer.querySelector(`[${AVATAR_CARD_ATTRIBUTE}='true']`);
    const gameHistory = layer.querySelector(`[${GAME_HISTORY_ATTRIBUTE}='true']`);
    const description = layer.querySelector(`[${PROFILE_DESCRIPTION_ATTRIBUTE}='true']`);
    const avatarBottom = avatarCard?.getBoundingClientRect().bottom || 0;
    const descRect = description?.getBoundingClientRect();
    const gamesRect = gameHistory?.getBoundingClientRect();
    // Hidden games (display:none) report 0×0 — treat as absent for placement.
    const gamesVisible = Boolean(gameHistory && gamesRect && gamesRect.height > 0);
    const anchor = description || (gamesVisible ? gameHistory : null) || avatarCard;

    if (!anchor) return false;

    const anchorRect = anchor.getBoundingClientRect();

    if (Math.abs(rect.left - anchorRect.left) > 48) return false;
    if (rect.top < avatarBottom - 8) return false;

    // Prefer the hairline under the description block (between description and games).
    // FACEIT often leaves ~20–30px margin under the bio before the hairline.
    if (descRect && descRect.height > 0) {
      const upper = gamesVisible ? gamesRect.top + 16 : descRect.bottom + 80;

      return rect.top >= descRect.bottom - 16 && rect.top <= upper;
    }

    if (gamesVisible) {
      return rect.top <= gamesRect.bottom + 8;
    }

    return true;
  }

  function findProfileSidebarSectionSurface(section, layer) {
    let surface = section;
    let current = section.parentElement;

    while (current && current !== layer) {
      const rect = current.getBoundingClientRect();
      const text = normalizeProfileCardText(current.textContent || '');

      if (
        current.hasAttribute(AVATAR_CARD_ATTRIBUTE) ||
        current.hasAttribute(WRAPPER_ATTRIBUTE) ||
        current.hasAttribute(CARD_ATTRIBUTE) ||
        isMixedProfileSidebarSectionShell(text) ||
        rect.width < 160 ||
        rect.width > 420 ||
        rect.height < 40 ||
        rect.height > 420
      ) {
        break;
      }
      surface = current;
      current = current.parentElement;
    }

    return surface;
  }

  function getProfileDescriptionIconAnchor(surface, layer) {
    const rect = surface.getBoundingClientRect();

    if (rect.width > 0 && rect.height > 0) return surface;

    const parent = surface.parentElement;

    if (!parent || parent === layer) return surface;

    const parentRect = parent.getBoundingClientRect();

    if (
      parentRect.width >= 160 &&
      parentRect.width <= 420 &&
      parentRect.height >= 40 &&
      parentRect.height <= 420
    ) {
      return parent;
    }

    return surface;
  }

  function markProfileDescriptionIconRows(layer, descriptionSurface) {
    const descriptionRect = descriptionSurface.getBoundingClientRect();
    const candidates = Array.from(layer.querySelectorAll('div, section, article')).filter(
      (element) => isProfileDescriptionIconRow(element, descriptionRect)
    );

    for (const candidate of candidates) {
      setProfileBackgroundAttribute(candidate, PROFILE_DESCRIPTION_ATTRIBUTE);
    }
  }

  function markProfileDescriptionBadgeShowcases(layer) {
    // Путь 2 (Админ, 2026-09-10): якорь — локализованная кнопка «Все
    // значки»/«All badges». На части профилей (neiter) avatar-actions нет
    // вовсе, а старый reject-by-button не позволял пометить контейнер
    // никогда: скрывалась только img-сетка, кнопка оставалась сиротой.
    const badgeButtons = Array.from(layer.querySelectorAll('button')).filter((button) => {
      const text = normalizeProfileCardText(button.textContent || '');

      return hasBoundedPhrase(text, 'все значки') || hasBoundedPhrase(text, 'all badges');
    });
    const seen = new Set();

    for (const button of badgeButtons) {
      const showcase = resolveProfileDescriptionBadgeShowcaseContainer(button);

      if (!showcase || seen.has(showcase)) continue;
      if (!isProfileDescriptionBadgeShowcaseContainer(showcase)) continue;
      seen.add(showcase);
      setProfileBackgroundAttribute(showcase, PROFILE_DESCRIPTION_ATTRIBUTE);
    }

    // Путь 1 (исторический): img-гриды без кнопок, якорь avatar-actions.
    const actionSurface = layer.querySelector(`[${AVATAR_ACTIONS_ATTRIBUTE}='true']`);

    if (!actionSurface) return;

    const actionRect = actionSurface.getBoundingClientRect();
    const candidates = Array.from(layer.querySelectorAll('div, section, article')).filter(
      (element) => isProfileDescriptionBadgeShowcase(element, actionRect)
    );

    for (const candidate of candidates) {
      setProfileBackgroundAttribute(candidate, PROFILE_DESCRIPTION_ATTRIBUTE);
    }
  }

  // Контейнер значков = ближайший предок кнопки, накрывающий и img-сетку,
  // и саму кнопку (сайдбар-габариты: у neiter 300x118, сетка 282x64 +
  // кнопка 123x28 сиблингами).
  function resolveProfileDescriptionBadgeShowcaseContainer(button) {
    let node = button.parentElement;

    while (node && node !== document.body) {
      if (node.tagName === 'DIV' || node.tagName === 'SECTION' || node.tagName === 'ARTICLE') {
        const rect = node.getBoundingClientRect();

        if (
          rect.width >= 160 &&
          rect.width <= 420 &&
          rect.height >= 40 &&
          rect.height <= 260 &&
          node.querySelectorAll('img').length >= 4
        ) {
          return node;
        }
      }
      node = node.parentElement;
    }

    return null;
  }

  function isProfileDescriptionBadgeShowcaseContainer(element) {
    if (
      element.hasAttribute(AVATAR_ACTIONS_ATTRIBUTE) ||
      element.hasAttribute(AVATAR_CARD_ATTRIBUTE) ||
      element.hasAttribute(GAME_HISTORY_ATTRIBUTE) ||
      element.hasAttribute(GUEST_BOOK_ATTRIBUTE) ||
      element.hasAttribute(RECENT_ACTIVITY_ATTRIBUTE) ||
      hasProfileBackgroundAncestorAttribute(element, AVATAR_CARD_ATTRIBUTE) ||
      hasProfileBackgroundAncestorAttribute(element, GAME_HISTORY_ATTRIBUTE)
    ) {
      return false;
    }

    const rect = element.getBoundingClientRect();
    const text = normalizeProfileCardText(element.textContent || '');

    if (isGameHistoryText(text)) return false;

    // Внутри только значки и кнопка: длинного описательного текста нет.
    return (
      text.length <= 60 &&
      rect.width >= 160 &&
      rect.width <= 420 &&
      rect.height >= 40 &&
      rect.height <= 260 &&
      element.querySelectorAll('img').length >= 4
    );
  }

  function isProfileDescriptionBadgeShowcase(element, actionRect) {
    if (
      element.hasAttribute(AVATAR_ACTIONS_ATTRIBUTE) ||
      element.hasAttribute(AVATAR_CARD_ATTRIBUTE) ||
      element.hasAttribute(GAME_HISTORY_ATTRIBUTE) ||
      hasProfileBackgroundAncestorAttribute(element, AVATAR_CARD_ATTRIBUTE) ||
      hasProfileBackgroundAncestorAttribute(element, GAME_HISTORY_ATTRIBUTE) ||
      element.querySelector('a, button') ||
      !element.querySelector('img')
    ) {
      return false;
    }

    const rect = element.getBoundingClientRect();
    const text = normalizeProfileCardText(element.textContent || '');

    if (isGameHistoryText(text)) return false;

    return (
      text.length <= 80 &&
      rect.width >= 48 &&
      rect.width <= actionRect.width + 48 &&
      rect.height >= 32 &&
      rect.height <= 120 &&
      Math.abs(rect.left - actionRect.left) <= 48 &&
      rect.top >= actionRect.top + actionRect.height + 8 &&
      rect.top <= actionRect.top + actionRect.height + 260
    );
  }

  function isProfileDescriptionIconRow(element, descriptionRect) {
    if (
      element.hasAttribute(AVATAR_ACTIONS_ATTRIBUTE) ||
      element.hasAttribute(AVATAR_CARD_ATTRIBUTE) ||
      element.hasAttribute(GAME_HISTORY_ATTRIBUTE) ||
      hasProfileBackgroundAncestorAttribute(element, AVATAR_CARD_ATTRIBUTE) ||
      hasProfileBackgroundAncestorAttribute(element, GAME_HISTORY_ATTRIBUTE) ||
      element.hasAttribute(RECENT_ACTIVITY_ATTRIBUTE) ||
      element.hasAttribute(GUEST_BOOK_ATTRIBUTE)
    ) {
      return false;
    }

    const rect = element.getBoundingClientRect();
    const text = normalizeProfileCardText(element.textContent || '');

    if (isGameHistoryText(text)) return false;

    const containsProfileIconContent = Boolean(element.querySelector('a, button, img, svg'));

    // Stay inside/near the description block — do not reach into game history.
    return (
      containsProfileIconContent &&
      text.length <= 80 &&
      rect.width >= 24 &&
      rect.width <= descriptionRect.width + 48 &&
      rect.height >= 16 &&
      rect.height <= 80 &&
      rect.left >= descriptionRect.left - 24 &&
      rect.left <= descriptionRect.left + descriptionRect.width + 12 &&
      rect.top >= descriptionRect.top - 4 &&
      rect.top <= descriptionRect.bottom + 12
    );
  }

  function hasProfileBackgroundAncestorAttribute(element, attribute) {
    let current = element.parentElement;

    while (current) {
      if (current.hasAttribute(attribute)) return true;
      current = current.parentElement;
    }

    return false;
  }

  function markBestMomentsSection(layer, sections) {
    clearMisclassifiedBestMomentsMarks(layer);

    for (const section of sections) {
      if (!isBestMomentsSurface(section, layer)) continue;
      setProfileBackgroundAttribute(section, BEST_MOMENTS_ATTRIBUTE);

      const rect = section.getBoundingClientRect();

      // Матчер может зацепить строку-заголовок (h<=80), а нативная чёрная
      // рамка висит на оболочке секции с сеткой хайлайтов — поднимаемся
      // до неё и маркируем тоже.
      if (rect.height > 80) continue;
      let shell = section.parentElement;

      for (let depth = 0; shell && shell !== layer.parentElement && depth < 6; depth += 1) {
        if (isProfileLayoutShell(shell)) break;
        const shellRect = shell.getBoundingClientRect();
        const hasGrid = shell.querySelector(
          "[class*='HighlightsGrid'], [class*='HighlightCard'], [class*='MomentCard']"
        );

        if (hasGrid && shellRect.width >= 480) {
          setProfileBackgroundAttribute(shell, BEST_MOMENTS_ATTRIBUTE);

          break;
        }
        if (shellRect.height > 900) break;
        shell = shell.parentElement;
      }
    }
  }

  function clearMisclassifiedBestMomentsMarks(layer) {
    for (const element of layer.querySelectorAll(`[${BEST_MOMENTS_ATTRIBUTE}='true']`)) {
      const text = normalizeProfileCardText(element.textContent || '');

      if (isProfileLayoutShell(element) || hasMixedBestMomentsProfileContent(text)) {
        removeProfileBackgroundAttribute(element, BEST_MOMENTS_ATTRIBUTE);
      }
    }
  }

  function hasMixedBestMomentsProfileContent(text) {
    const hasTitle =
      hasBoundedPhrase(text, 'лучшие моменты') || hasBoundedPhrase(text, 'best moments');
    const hasOtherProfileSections =
      hasBoundedPhrase(text, 'матчмейкинг') ||
      hasBoundedPhrase(text, 'matchmaking') ||
      hasBoundedPhrase(text, 'недавние результаты') ||
      hasBoundedPhrase(text, 'recent results');

    return hasTitle && hasOtherProfileSections;
  }

  function isBestMomentsSurface(element, layer) {
    if (isProfileLayoutShell(element)) return false;
    const rect = element.getBoundingClientRect();
    const text = normalizeProfileCardText(element.textContent || '');

    if (rect.width < 480 || area(element) > area(layer) * 0.25) return false;

    const hasTitle =
      hasBoundedPhrase(text, 'лучшие моменты') || hasBoundedPhrase(text, 'best moments');
    const hasHighlights =
      hasBoundedPhrase(text, 'хайлайт') ||
      hasBoundedPhrase(text, 'highlight') ||
      hasBoundedPhrase(text, 'view all videos');
    const hasEmptyHighlights =
      hasBoundedPhrase(text, 'нет доступных хайлайтов') ||
      hasBoundedPhrase(text, 'у этого игрока нет хайлайтов') ||
      hasBoundedPhrase(text, 'no highlights available') ||
      hasBoundedPhrase(text, 'this player has no highlights');

    if (hasMixedBestMomentsProfileContent(text)) return false;

    return (
      hasEmptyHighlights ||
      (hasTitle && (hasHighlights || rect.height <= 80)) ||
      /HighlightsGrid/.test(String(element.className || ''))
    );
  }

  function isAvatarActionSurface(element, avatarCard) {
    const rect = element.getBoundingClientRect();
    const avatarRect = avatarCard.getBoundingClientRect();

    return (
      rect.width >= avatarRect.width * 0.7 &&
      rect.width <= avatarRect.width * 1.2 &&
      rect.height >= 28 &&
      rect.height <= 220 &&
      Math.abs(rect.left - avatarRect.left) <= 36 &&
      rect.top >= avatarRect.top + avatarRect.height - 64 &&
      rect.top <= avatarRect.top + avatarRect.height + 140
    );
  }

  function hasNativeMatchTableAncestor(element, layer) {
    let current = element.parentElement;

    while (current && current !== layer) {
      if (/MatchTable/.test(String(current.className || ''))) return true;
      current = current.parentElement;
    }

    return false;
  }

  // Selection-phase only: markers written later in the pass may change geometry.
  function isPassNativeProfileBackgroundCardSurface(element, layer, ancestorScanCache) {
    const cache = profileSurfaceTextCache?.nativeCard;

    if (cache?.has(element)) return cache.get(element);
    const result = isNativeProfileBackgroundCardSurface(element, layer, ancestorScanCache);

    cache?.set(element, result);

    return result;
  }

  function isNativeProfileBackgroundCardSurface(element, layer, ancestorScanCache = null) {
    const className = String(element.className || '');

    return (
      (/Box-sc-6c4bdb5a|StatItem-sc-(?:c3bc981d|feb359eb)|Container-sc-feb359eb/.test(className) &&
        hasRecentResultsAncestor(element, layer, ancestorScanCache)) ||
      isPassiveProfileInfoCardSurface(element, layer) ||
      (NATIVE_MATCH_ROW_CLASS.test(className) &&
        (hasNativeMatchTableAncestor(element, layer) ||
          isInsideNativeMatchTableBounds(element, layer, ancestorScanCache)))
    );
  }

  function isPassiveProfileInfoCardSurface(element, layer) {
    if (getProfileBackgroundRouteMode(location.pathname) !== 'profile-passive-subroute')
      return false;
    const className = String(element.className || '');
    const hasStatClass =
      /FaceitRating__Rating(?:Box|Holder)|Stats(?:Grid|List)|StatItem|Box-sc-/i.test(className);
    const hasGenericCardClass = /Card|Container-sc-/i.test(className);

    const rect = element.getBoundingClientRect();
    const layerRect = layer.getBoundingClientRect();
    const text = normalizeProfileCardText(element.textContent || '');
    const ownText = normalizeProfileCardText(getProfileCardText(element));
    const hasOwnPassiveSectionText =
      hasBoundedPhrase(ownText, 'friends') ||
      hasBoundedPhrase(ownText, 'друзья') ||
      hasBoundedPhrase(ownText, 'clubs') ||
      hasBoundedPhrase(ownText, 'клубы') ||
      hasBoundedPhrase(ownText, 'guest book') ||
      hasBoundedPhrase(ownText, 'гостевая книга');
    const hasPassiveStatText =
      /\d/.test(text) ||
      hasBoundedPhrase(text, 'rating') ||
      hasBoundedPhrase(text, 'statistics') ||
      hasBoundedPhrase(text, 'статистика');
    const hasOwnPassiveStatText =
      /\d/.test(ownText) ||
      hasBoundedPhrase(ownText, 'rating') ||
      hasBoundedPhrase(ownText, 'statistics') ||
      hasBoundedPhrase(ownText, 'статистика');

    // Never paint solid card chrome onto top profile nav tabs (e.g. «Гостевая книга»).
    if (isPassiveProfileChromeSurface(element)) return false;
    if (rect.top < 160 && rect.height <= 70 && rect.width <= 280) return false;
    if (
      hasBoundedPhrase(ownText, 'гостевая книга') ||
      hasBoundedPhrase(ownText, 'guest book') ||
      hasBoundedPhrase(ownText, 'игры') ||
      hasBoundedPhrase(ownText, 'друзья') ||
      hasBoundedPhrase(ownText, 'инвентарь')
    ) {
      // Tab labels only — not the sidebar guest-book empty state (taller).
      if (rect.height <= 70) return false;
    }

    return (
      rect.width >= 120 &&
      rect.width <= layerRect.width + 8 &&
      rect.height >= 28 &&
      rect.height <= 280 &&
      area(element) <= area(layer) * 0.25 &&
      ((hasStatClass && hasPassiveStatText) ||
        (hasGenericCardClass && hasOwnPassiveSectionText) ||
        (hasOwnPassiveSectionText && hasOwnPassiveStatText))
    );
  }

  function isPassiveProfileChromeSurface(element) {
    const text = normalizeProfileCardText(element.textContent || '');
    const rect = element.getBoundingClientRect();
    const className = String(element.className || '');

    // Explicit FACEIT nav shells (primary tabs / subnav under them).
    if (
      /NavBar|PrimaryNav|SecondaryNav|TabsContainer|TabList/i.test(className) &&
      rect.height <= 120 &&
      rect.width >= 280
    ) {
      return true;
    }
    const hasProfileTabNav =
      hasBoundedPhrase(text, 'итоги') &&
      (hasBoundedPhrase(text, 'история матчей') || hasBoundedPhrase(text, 'match history'));
    const hasProfilePrimaryNav =
      hasBoundedPhrase(text, 'игры') &&
      hasBoundedPhrase(text, 'друзья') &&
      (hasBoundedPhrase(text, 'видео') || hasBoundedPhrase(text, 'гостевая книга')) &&
      hasBoundedPhrase(text, 'инвентарь');
    const hasEnglishProfilePrimaryNav =
      hasBoundedPhrase(text, 'games') &&
      hasBoundedPhrase(text, 'friends') &&
      hasBoundedPhrase(text, 'inventory');

    return (
      (rect.height <= 100 &&
        (hasProfileTabNav || hasProfilePrimaryNav || hasEnglishProfilePrimaryNav)) ||
      (rect.height <= 200 && (hasProfilePrimaryNav || hasEnglishProfilePrimaryNav))
    );
  }

  function markActiveProfilePrimaryTab(layer) {
    const currentPath = normalizeProfilePrimaryTabPath(location.pathname);
    const primaryTabs = Array.from(layer.querySelectorAll('a[href]'))
      .map((link) => ({
        button: link.querySelector("button[class*='Primary__PrimaryContainer-sc-']"),
        linkPath: normalizeProfilePrimaryTabPath(link.getAttribute('href')),
      }))
      .filter(({ button, linkPath }) => button && linkPath);
    let activeButton = null;
    let activePathLength = -1;

    for (const { button, linkPath } of primaryTabs) {
      if (
        (currentPath === linkPath || currentPath.startsWith(`${linkPath}/`)) &&
        linkPath.length > activePathLength
      ) {
        activeButton = button;
        activePathLength = linkPath.length;
      }
    }

    for (const { button } of primaryTabs) {
      if (button === activeButton) {
        if (button.getAttribute(PRIMARY_PROFILE_TAB_ACTIVE_ATTRIBUTE) !== 'true') {
          setProfileBackgroundAttribute(button, PRIMARY_PROFILE_TAB_ACTIVE_ATTRIBUTE);
        }
      } else if (button.hasAttribute(PRIMARY_PROFILE_TAB_ACTIVE_ATTRIBUTE)) {
        removeProfileBackgroundAttribute(button, PRIMARY_PROFILE_TAB_ACTIVE_ATTRIBUTE);
      }
    }
  }

  function normalizeProfilePrimaryTabPath(path) {
    if (!path) return '';

    try {
      const url = new URL(path, location.origin);

      if (url.origin !== location.origin) return '';

      return url.pathname.replace(/\/+$/, '') || '/';
    } catch {
      return '';
    }
  }

  function findNativeMatchTables(layer) {
    return Array.from(layer.querySelectorAll('div')).filter((candidate) =>
      /MatchTable-sc-/.test(String(candidate.className || ''))
    );
  }

  // Called for most surfaces in every pass; rescanning every layer div per call
  // made it the costliest predicate. A pass's scan cache lives for one
  // synchronous loop over one layer, whose marker writes never add or remove
  // tables, so its list is exact. Table geometry is still read per call
  // because markers can change layout.
  function isInsideNativeMatchTableBounds(element, layer, scanCache = null) {
    const rect = element.getBoundingClientRect();
    const tables = scanCache
      ? (scanCache.matchTables ??= findNativeMatchTables(layer))
      : findNativeMatchTables(layer);

    return tables.some((table) => {
      const tableRect = table.getBoundingClientRect();

      return (
        rect.left >= tableRect.left - 4 &&
        rect.left + rect.width <= tableRect.left + tableRect.width + 4 &&
        rect.top >= tableRect.top - 4 &&
        rect.top <= tableRect.top + tableRect.height + 4
      );
    });
  }

  function isNativeProfileBackgroundWrapper(element) {
    if (isProfileLayoutShell(element)) return false;
    const className = String(element.className || '');
    const text = normalizeProfileCardText(element.textContent || '');
    const isCurrentSeasonStack =
      /CardStack-sc-c712ebfd/.test(className) &&
      (hasBoundedPhrase(text, 'season') || hasBoundedPhrase(text, 'сезон')) &&
      (hasBoundedPhrase(text, 'recent performance') ||
        hasBoundedPhrase(text, 'recent results') ||
        hasBoundedPhrase(text, 'недавние результаты'));

    return (
      isNativeSeason8Surface(element) ||
      isCurrentSeasonStack ||
      (/Container-sc-c3bc981d/.test(className) &&
        hasBoundedPhrase(text, 'недавние результаты') &&
        hasBoundedPhrase(text, 'последние матчи'))
    );
  }

  function hasUnmarkedNativeProfileWrapper(layer) {
    return Array.from(layer.querySelectorAll(NATIVE_PROFILE_WRAPPER_SELECTOR)).some(
      (element) =>
        !element.hasAttribute(WRAPPER_ATTRIBUTE) && isNativeProfileBackgroundWrapper(element)
    );
  }

  function hasNativeCurrentSeasonStackAncestor(element, layer) {
    let current = element.parentElement;

    while (current && current !== layer) {
      if (
        /CardStack-sc-c712ebfd/.test(String(current.className || '')) &&
        isNativeProfileBackgroundWrapper(current)
      ) {
        return true;
      }
      current = current.parentElement;
    }

    return false;
  }

  function isNativeSeason8Surface(element) {
    return (
      /Container-sc-2780f5b3/.test(String(element.className || '')) &&
      hasSeason8ProfileText(element)
    );
  }

  function applyNativeProfileBackgroundOverrides(layer) {
    // Мутационный проход: колонка могла отрисоваться позже холодного старта —
    // обновляем метрики каждый раз (дёшево: два getBoundingClientRect).
    clearMisclassifiedProfileLayoutShells();
    syncProfileMainColumnMetrics();
    markActiveProfilePrimaryTab(layer);
    markMatchHistoryTableSurfaces();
    const ancestorScanCache = createProfileAncestorScanCache(layer);
    const descendants = Array.from(layer.querySelectorAll('div, section, article, aside, a'));

    for (const element of descendants) {
      const className = String(element.className || '');

      // Стат-блоки сезонной колонки несут собственную покраску (CSS по
      // StatItem/RatingCardContainer) — generic card-paint только мешает.
      if (/StatItem-sc-35a46334|RatingCardContainer-sc-35a46334/.test(className)) {
        removeProfileBackgroundAttribute(element, WRAPPER_ATTRIBUTE);
        removeProfileBackgroundAttribute(element, CARD_ATTRIBUTE);
      }

      if (isNativeProfileBackgroundIgnoredSurface(element, layer, ancestorScanCache)) {
        removeProfileBackgroundAttribute(element, WRAPPER_ATTRIBUTE);
        removeProfileBackgroundAttribute(element, CARD_ATTRIBUTE);
        // Keep win/loss outlines on MatchLink rows.
        if (
          !/MatchLink-sc-/.test(className) &&
          element.hasAttribute?.(MATCH_HISTORY_RESULT_ATTRIBUTE) !== false
        ) {
          element.removeAttribute(MATCH_HISTORY_RESULT_ATTRIBUTE);
        }
        continue;
      }

      if (isNativeProfileBackgroundWrapper(element)) {
        setProfileBackgroundAttribute(element, WRAPPER_ATTRIBUTE);
        removeProfileBackgroundAttribute(element, CARD_ATTRIBUTE);
        if (element.hasAttribute?.(MATCH_HISTORY_RESULT_ATTRIBUTE) !== false) {
          element.removeAttribute(MATCH_HISTORY_RESULT_ATTRIBUTE);
        }
        continue;
      }

      if (isNativeProfileBackgroundCardSurface(element, layer, ancestorScanCache)) {
        removeProfileBackgroundAttribute(element, WRAPPER_ATTRIBUTE);
        // Match table rows are display:table-row — never paint as cards
        // (overflow/radius/position breaks column alignment).
        if (/MatchTableHeaderRow/i.test(className)) {
          removeProfileBackgroundAttribute(element, CARD_ATTRIBUTE);
          if (element.hasAttribute?.(MATCH_HISTORY_RESULT_ATTRIBUTE) !== false) {
            element.removeAttribute(MATCH_HISTORY_RESULT_ATTRIBUTE);
          }
          continue;
        }
        if (isNativeMatchRowSurface(element, layer) || isNativeHistoryMatchRowSurface(element)) {
          removeProfileBackgroundAttribute(element, CARD_ATTRIBUTE);
          markMatchHistoryResult(element);
          continue;
        }
        setProfileBackgroundAttribute(element, CARD_ATTRIBUTE);
        continue;
      }

      if (
        /FaceitRating__RatingHolder|styles__Row-sc-574cca67|styles__Col-sc-574cca67/.test(
          className
        ) &&
        hasRecentResultsAncestor(element, layer, ancestorScanCache)
      ) {
        removeProfileBackgroundAttribute(element, WRAPPER_ATTRIBUTE);
        removeProfileBackgroundAttribute(element, CARD_ATTRIBUTE);
      }

      if (isNativeMatchRowSurface(element, layer)) {
        removeProfileBackgroundAttribute(element, WRAPPER_ATTRIBUTE);
        removeProfileBackgroundAttribute(element, CARD_ATTRIBUTE);
        markMatchHistoryResult(element);
      }
    }
    removeDuplicateNestedWrapperMarkers(layer);
    markProfileEloAreaGradients(layer);
    markSeasonChromeSurfaces(layer);
    markTeamCardSurfaces(layer);
  }

  function markProfileEloAreaGradients(layer) {
    const activeGradients = new Set();
    const areaPaths = layer.querySelectorAll(
      `[${WRAPPER_ATTRIBUTE}='true'] path.recharts-area-area[fill^='url(#']`
    );

    for (const areaPath of areaPaths) {
      const gradientId = /^url\(#([^)]+)\)$/.exec(areaPath.getAttribute('fill') || '')?.[1];
      const svg = areaPath.closest('svg');

      if (!gradientId || !svg) continue;
      const gradient = Array.from(svg.querySelectorAll('linearGradient[id]')).find(
        (candidate) => candidate.id === gradientId
      );

      if (gradient) activeGradients.add(gradient);
    }

    for (const gradient of layer.querySelectorAll(`[${PROFILE_ELO_AREA_GRADIENT_ATTRIBUTE}]`)) {
      if (!activeGradients.has(gradient)) {
        removeProfileBackgroundAttribute(gradient, PROFILE_ELO_AREA_GRADIENT_ATTRIBUTE);
      }
    }

    for (const gradient of activeGradients) {
      setProfileBackgroundAttribute(gradient, PROFILE_ELO_AREA_GRADIENT_ATTRIBUTE);
    }
  }

  function removeDuplicateNestedWrapperMarkers(layer) {
    const wrappers = Array.from(layer.querySelectorAll(`[${WRAPPER_ATTRIBUTE}='true']`));

    for (const wrapper of wrappers) {
      const parentWrapper = findParentWrapperMarker(wrapper, layer);

      if (parentWrapper && hasSameProfileBackgroundBox(wrapper, parentWrapper)) {
        removeProfileBackgroundAttribute(wrapper, WRAPPER_ATTRIBUTE);
      }
    }
  }

  function findParentWrapperMarker(element, layer) {
    let current = element.parentElement;

    while (current && current !== layer) {
      if (current.getAttribute(WRAPPER_ATTRIBUTE) === 'true') return current;
      current = current.parentElement;
    }

    return null;
  }

  function hasSameProfileBackgroundBox(a, b) {
    const first = a.getBoundingClientRect();
    const second = b.getBoundingClientRect();

    return (
      Math.abs(first.left - second.left) <= 2 &&
      Math.abs(first.top - second.top) <= 2 &&
      Math.abs(first.width - second.width) <= 2 &&
      Math.abs(first.height - second.height) <= 2
    );
  }

  function isNativeMatchRowSurface(element, layer) {
    const className = String(element.className || '');

    if (!NATIVE_MATCH_ROW_CLASS.test(className)) return false;
    if (!hasNativeMatchTableAncestor(element, layer)) return false;

    const rect = element.getBoundingClientRect();

    return rect.width >= 700 && rect.height >= 28 && rect.height <= 90;
  }

  function isNativeHistoryMatchRowSurface(element) {
    const className = String(element.className || '');

    if (!NATIVE_MATCH_ROW_CLASS.test(className)) return false;
    // History page may mount rows before a MatchTable ancestor class is ready.
    const hasTableAncestor =
      hasNativeMatchTableAncestor(element, document.body) ||
      Boolean(element.closest?.('[class*="MatchTable"]'));

    if (!hasTableAncestor && !/MatchLink-sc-/.test(className)) return false;
    const rect = element.getBoundingClientRect();

    // History tables can be slightly narrower than the overview recent-matches block.
    return rect.width >= 480 && rect.height >= 28 && rect.height <= 100;
  }

  function markMatchHistoryResult(row) {
    const result = getMatchHistoryResult(row);

    if (result) {
      setProfileBackgroundAttribute(row, MATCH_HISTORY_RESULT_ATTRIBUTE, result);
      matchResultRowText.set(row, getMatchResultRowSource(row));
    } else row.removeAttribute(MATCH_HISTORY_RESULT_ATTRIBUTE);
  }

  function getMatchHistoryResult(row) {
    // Prefer short badge labels (W / П / L) over the full row blob — FACEIT often
    // glues score text ("W13:8") which breaks naive token equality.
    const badgeNodes = Array.from(row.querySelectorAll('span, div, p, strong')).filter(
      (element) => {
        const raw = String(element.textContent || '').trim();

        return raw.length > 0 && raw.length <= 12;
      }
    );

    // Russian FACEIT uses «П» for both победа and поражение. Its native badge
    // color disambiguates them; treating every «П» as a loss paints wins red.
    for (const badge of badgeNodes) {
      if (!/^п(?:$|\d)/.test(normalizeProfileCardText(badge.textContent || ''))) continue;
      const style = getComputedStyle(badge);

      for (const color of [style.backgroundColor, style.color]) {
        const channels = String(color || '')
          .match(/^rgba?\(([^)]+)\)$/)?.[1]
          .split(',')
          .map(Number);

        if (!channels || channels.length < 3 || channels[3] === 0) continue;
        const [red, green, blue] = channels;

        if (green > red + 40 && green > blue + 40) return 'win';
        if (red > green + 40 && red > blue + 40) return 'loss';
      }
    }
    const labels = [
      ...badgeNodes.map((element) => normalizeProfileCardText(element.textContent || '')),
      normalizeProfileCardText(row.textContent || ''),
    ];
    const tokens = labels.flatMap((text) => text.split(' ').filter(Boolean));

    if (
      tokens.some(
        (text) =>
          text === 'w' ||
          text === 'win' ||
          text === 'победа' ||
          text === 'wins' ||
          /^w\d/.test(text)
      )
    ) {
      return 'win';
    }
    if (
      tokens.some(
        (text) =>
          text === 'l' ||
          text === 'loss' ||
          text === 'поражение' ||
          text === 'lose' ||
          text === 'losses' ||
          /^l\d/.test(text)
      )
    ) {
      return 'loss';
    }

    return '';
  }

  function createProfileAncestorScanCache(layer) {
    return {
      matchTables: null,
      maximumPanelArea: area(layer) * 0.3,
      normalizedText: new WeakMap(),
      recentMatchPanels: new WeakMap(),
      recentResults: new WeakMap(),
    };
  }

  function getNormalizedProfileAncestorText(element, scanCache) {
    if (!scanCache) return normalizeProfileCardText(element.textContent || '');
    if (scanCache.normalizedText.has(element)) {
      return scanCache.normalizedText.get(element);
    }
    const text = normalizeProfileCardText(element.textContent || '');

    scanCache.normalizedText.set(element, text);

    return text;
  }

  function hasRecentResultsAncestor(element, layer, scanCache = null) {
    if (scanCache?.recentResults.has(element)) return scanCache.recentResults.get(element);
    let current = element.parentElement;
    const maximumPanelArea = scanCache?.maximumPanelArea ?? area(layer) * 0.3;

    while (current && current !== layer) {
      const rect = current.getBoundingClientRect();

      if (rect.width >= 480 && rect.height >= 80 && area(current) <= maximumPanelArea) {
        const text = getNormalizedProfileAncestorText(current, scanCache);

        if (
          hasBoundedPhrase(text, 'recent results') ||
          hasBoundedPhrase(text, 'недавние результаты')
        ) {
          scanCache?.recentResults.set(element, true);

          return true;
        }
      }
      current = current.parentElement;
    }

    scanCache?.recentResults.set(element, false);

    return false;
  }

  function isNativeProfileBackgroundInternalSurface(element, layer, ancestorScanCache = null) {
    const className = String(element.className || '');

    if (
      NATIVE_RECENT_RESULTS_INTERNAL_CLASS.test(className) &&
      hasRecentResultsAncestor(element, layer, ancestorScanCache)
    ) {
      return true;
    }

    if (
      NATIVE_MATCH_TABLE_INTERNAL_CLASS.test(className) &&
      hasRecentMatchPanelAncestor(element, layer, ancestorScanCache)
    ) {
      return true;
    }

    if (isNativeSeasonInternalElement(element, layer)) {
      return true;
    }

    return false;
  }

  function isNativeSeasonInternalElement(element, layer) {
    return (
      NATIVE_SEASON_INTERNAL_CLASS.test(String(element.className || '')) &&
      hasSeason8Ancestor(element, layer)
    );
  }

  function isNativeProfileBackgroundIgnoredSurface(element, layer, ancestorScanCache = null) {
    const className = String(element.className || '');
    const text = normalizeProfileCardText(getProfileCardText(element));
    const rect = element.getBoundingClientRect();

    if (isProfileLayoutShell(element) || isSeasonRecapPromoSurface(element)) {
      return true;
    }

    // FACEIT owns the structure and paint of these descendants. Generic card
    // markers split the native table and turn chart internals into nested boxes.
    if (
      hasNativeMatchTableAncestor(element, layer) ||
      hasNativeCurrentSeasonStackAncestor(element, layer)
    ) {
      return true;
    }

    if (hasBoundedPhrase(text, 'недавние матчи') && hasBoundedPhrase(text, 'full match history')) {
      return true;
    }

    if (
      (NATIVE_RECENT_RESULTS_INTERNAL_CLASS.test(className) ||
        (hasBoundedPhrase(text, 'avg skill level') &&
          hasBoundedPhrase(text, 'avg swing') &&
          rect.width >= 700) ||
        (hasBoundedPhrase(text, '1351') &&
          hasBoundedPhrase(text, '1489') &&
          hasBoundedPhrase(text, '1530') &&
          rect.width <= 280)) &&
      hasRecentResultsAncestor(element, layer, ancestorScanCache)
    ) {
      return true;
    }

    return (
      /MatchTable-sc-|MatchTableHead-sc-/.test(className) &&
      hasRecentMatchPanelAncestor(element, layer, ancestorScanCache)
    );
  }

  function hasSeason8Ancestor(element, layer) {
    let current = element.parentElement;

    while (current && current !== layer) {
      if (hasSeason8ProfileText(current)) return true;
      current = current.parentElement;
    }

    return false;
  }

  function hasRecentMatchPanelAncestor(element, layer, scanCache = null) {
    if (scanCache?.recentMatchPanels.has(element)) {
      return scanCache.recentMatchPanels.get(element);
    }
    let current = element.parentElement;
    const maximumPanelArea = scanCache?.maximumPanelArea ?? area(layer) * 0.3;

    while (current && current !== layer) {
      const rect = current.getBoundingClientRect();

      if (rect.width >= 480 && rect.height >= 80 && area(current) <= maximumPanelArea) {
        const text = getNormalizedProfileAncestorText(current, scanCache);

        if (
          hasBoundedPhrase(text, 'recent matches') ||
          hasBoundedPhrase(text, 'недавние матчи') ||
          hasBoundedPhrase(text, 'match history') ||
          hasBoundedPhrase(text, 'история матчей')
        ) {
          scanCache?.recentMatchPanels.set(element, true);

          return true;
        }
      }
      current = current.parentElement;
    }

    scanCache?.recentMatchPanels.set(element, false);

    return false;
  }

  function isAvatarCardSurface(element, layer) {
    const nickname = getNicknameFromProfileUrl(location.pathname);
    const rect = element.getBoundingClientRect();
    const text = normalizeProfileCardText(element.textContent || '');
    const nicknameText = normalizeProfileCardText(nickname);
    const className = String(element.className || '');
    const hasAvatarImage = Boolean(element.querySelector('img'));
    const style = globalThis.getComputedStyle?.(element);
    const hasCardChrome =
      Number.parseFloat(style?.borderTopWidth || '0') > 0 ||
      String(style?.boxShadow || 'none') !== 'none' ||
      hasPortraitBannerArtwork(element) ||
      (String(style?.backgroundColor || '').startsWith('rgb') &&
        !String(style?.backgroundColor || '').includes('rgba(0, 0, 0, 0)'));

    // Outer CardContent wraps portrait + buttons — never treat as the banner card.
    if (/CardContent|SecondaryContent|OtherContent/i.test(className)) return false;

    if (
      !nickname ||
      !hasAvatarImage ||
      rect.width < 180 ||
      rect.width > 440 ||
      area(element) > area(layer) * 0.28
    ) {
      return false;
    }

    // Action band under the portrait is not the card itself.
    if (
      hasBoundedPhrase(text, 'редактировать профиль') ||
      hasBoundedPhrase(text, 'ред. профиль') ||
      hasBoundedPhrase(text, 'edit profile') ||
      hasBoundedPhrase(text, 'загрузить фон')
    ) {
      return false;
    }

    const mentionsNickname =
      text === nicknameText ||
      (text.includes(nicknameText) && text.length <= nicknameText.length + 96);

    if (!mentionsNickname && !hasPortraitBannerArtwork(element)) return false;

    // Classic tall portrait card (banner art preferred).
    if (rect.height >= 220 && rect.height <= 620) return true;

    // Compact FACEIT header card/strip (nickname + clipped portrait).
    return rect.height >= 40 && rect.height <= 220 && hasCardChrome;
  }

  function markAvatarCardOuterChrome(avatarCard) {
    // Do not promote parents to profile-card-extra. FACEIT stores the banner
    // artwork on those parents; stripping their background removes the card.
    void avatarCard;
  }

  function hasProfilePanelAncestor(element, layer) {
    const cache =
      typeof profilePassLayoutCache !== 'undefined' ? profilePassLayoutCache?.panelAncestor : null;
    const layerAreaLimit = area(layer) * 0.24;
    const visited = cache ? [] : null;
    let current = element.parentElement;
    let found = false;

    while (current && current !== layer) {
      if (cache?.has(current)) {
        found = cache.get(current);
        break;
      }
      visited?.push(current);
      const rect =
        typeof getCachedRect === 'function'
          ? getCachedRect(current)
          : current.getBoundingClientRect();

      if (
        rect.width >= 480 &&
        rect.height >= 100 &&
        rect.width * rect.height <= layerAreaLimit &&
        (hasSeason8ProfileText(current) ||
          hasRussianRecentResultsText(current) ||
          hasProfileCardPhraseText(current))
      ) {
        found = true;
        break;
      }
      current = current.parentElement;
    }

    if (visited) {
      for (const node of visited) cache.set(node, found);
    }

    return found;
  }

  function isPanelSurface(element, layer, metadata) {
    const rect =
      typeof getCachedRect === 'function'
        ? getCachedRect(element)
        : element.getBoundingClientRect();
    const layerArea = area(layer);

    return (
      !metadata.nativeCard &&
      rect.width >= 480 &&
      rect.height >= 100 &&
      rect.width * rect.height <= layerArea * 0.24 &&
      (metadata.season8 || metadata.phrase || metadata.explicit)
    );
  }

  function isProfileSurfaceWrapper(element, layer, layerArea) {
    const rect =
      typeof getCachedRect === 'function'
        ? getCachedRect(element)
        : element.getBoundingClientRect();
    const layerRect =
      typeof getCachedRect === 'function' ? getCachedRect(layer) : layer.getBoundingClientRect();

    if (rect.width < 120 || rect.height < 60) return false;
    if (rect.width > layerRect.width * 1.02) return false;
    if (rect.width * rect.height < layerArea * 0.28) return false;
    if (isOverlaySurface(element, layer)) return false;

    return (
      containsProfileContent(element) ||
      isTransparentProfileContainer(element) ||
      isNativeProfileBackgroundWrapper(element)
    );
  }

  function isCardSurface(element, layer, explicit) {
    return hasCardSurfaceGeometry(element, layer) && (explicit || isOpaqueSurface(element, layer));
  }

  function hasCardSurfaceGeometry(element, layer) {
    const rect =
      typeof getCachedRect === 'function'
        ? getCachedRect(element)
        : element.getBoundingClientRect();
    const layerRect =
      typeof getCachedRect === 'function' ? getCachedRect(layer) : layer.getBoundingClientRect();

    if (rect.width < 120 || rect.height < 40) return false;
    if (isTinyMetricLabel(element)) return false;
    if (rect.width * rect.height > layerRect.width * layerRect.height * 0.24) return false;
    if (rect.width > layerRect.width * 1.02 || rect.height > layerRect.height * 1.02) return false;

    return !isOverlaySurface(element, layer);
  }

  function isTinyMetricLabel(element) {
    const text = normalizeProfileCardText(getProfileCardText(element));

    return ['k/d/a', 'k / d / a', 'kda'].includes(text);
  }

  function isSurfaceCandidate(element, layer) {
    if (isExtensionSurface(element) || !isSurfaceBox(element, layer)) return false;

    return isOpaqueSurface(element, layer) || isTransparentProfileContainer(element);
  }

  function isOpaqueSurface(element, layer) {
    if (!isSurfaceBox(element, layer)) return false;
    const style =
      typeof getCachedComputedStyle === 'function'
        ? getCachedComputedStyle(element)
        : getComputedStyle(element);

    return getBackgroundAlpha(style.backgroundColor) >= 0.18;
  }

  function isTransparentProfileContainer(element) {
    const cache =
      typeof profileSurfaceTextCache !== 'undefined' ? profileSurfaceTextCache?.transparent : null;

    if (cache?.has(element)) return cache.get(element);
    let hasCardDescendant =
      typeof profileSurfaceTextCache !== 'undefined'
        ? profileSurfaceTextCache?.hasCardDescendant
        : null;

    if (
      !hasCardDescendant &&
      typeof profileSurfaceTextCache !== 'undefined' &&
      profileSurfaceTextCache?.descendants &&
      typeof buildCardDescendantAncestorSet === 'function'
    ) {
      hasCardDescendant = buildCardDescendantAncestorSet(
        profileSurfaceTextCache.descendants,
        profileSurfaceTextCache.layer
      );
      profileSurfaceTextCache.hasCardDescendant = hasCardDescendant;
    }
    const result = hasCardDescendant
      ? hasCardDescendant.has(element) &&
        containsProfileSurfaceText(String(element.textContent || '').toLowerCase())
      : containsProfileSurfaceText(String(element.textContent || '').toLowerCase()) &&
        Array.from(element.querySelectorAll('div, section, article, aside')).some(
          isProfileBackgroundCardContent
        );

    cache?.set(element, result);

    return result;
  }

  function isSurfaceBox(element, layer) {
    const rect =
      typeof getCachedRect === 'function'
        ? getCachedRect(element)
        : element.getBoundingClientRect();
    const layerRect =
      typeof getCachedRect === 'function' ? getCachedRect(layer) : layer.getBoundingClientRect();

    if (rect.width < 120 || rect.height < 60) return false;
    if (rect.width > layerRect.width * 1.02 || rect.height > layerRect.height * 1.02) return false;

    return !isOverlaySurface(element, layer);
  }

  function isExtensionSurface(element) {
    let current = element;

    while (current) {
      if (current === document.documentElement || current === document.body) {
        current = current.parentElement;
        continue;
      }
      // Same as splitting on whitespace and testing each token's prefix,
      // without allocating per ancestor (this walk runs for every surface).
      if (/(?:^|\s)fes-/.test(String(current.className || ''))) return true;
      current = current.parentElement;
    }

    return false;
  }

  function isOverlaySurface(element, layer) {
    const cache =
      typeof profilePassLayoutCache !== 'undefined' ? profilePassLayoutCache?.overlay : null;
    const visited = cache ? [] : null;
    let current = element;
    let overlay = false;

    while (current && current !== layer) {
      if (cache?.has(current)) {
        overlay = cache.get(current);
        break;
      }
      visited?.push(current);
      const role = String(current.getAttribute('role') || '');
      const className = String(current.className || '');

      if (
        ['dialog', 'menu', 'listbox'].includes(role) ||
        current.getAttribute('aria-modal') === 'true' ||
        current.hasAttribute('popover') ||
        /(modal|popover|tooltip|toast|dropdown|menu)/i.test(className) ||
        ['fixed', 'sticky'].includes(
          (typeof getCachedComputedStyle === 'function'
            ? getCachedComputedStyle(current)
            : getComputedStyle(current)
          ).position
        )
      ) {
        overlay = true;
        break;
      }
      current = current.parentElement;
    }

    if (visited) {
      for (const node of visited) cache.set(node, overlay);
    }

    return overlay;
  }

  function isBroadProfileRoot(element) {
    return (
      element === document.querySelector('main') ||
      element === document.querySelector("[role='main']") ||
      element === document.querySelector('#__next') ||
      element === document.querySelector('#root')
    );
  }

  function findProfileRouteFallbackLayer() {
    const broadRoots = typeof getBroadProfileRoots === 'function' ? getBroadProfileRoots() : null;
    const run = () =>
      getProfileSearchRoots()
        .flatMap((root) => Array.from(root.querySelectorAll('div, section, article, aside')))
        .filter((element) => isProfileRouteFallbackLayer(element, broadRoots))
        .sort((a, b) => {
          const aRect =
            typeof getCachedRect === 'function' ? getCachedRect(a) : a.getBoundingClientRect();
          const bRect =
            typeof getCachedRect === 'function' ? getCachedRect(b) : b.getBoundingClientRect();

          return (
            bRect.width * bRect.height - aRect.width * aRect.height || bRect.width - aRect.width
          );
        })[0] || null;

    return typeof withProfilePassLayoutCache === 'function'
      ? withProfilePassLayoutCache(run)
      : run();
  }

  function isProfileRouteFallbackLayer(element, broadRoots = null) {
    if (broadRoots ? broadRoots.has(element) : isBroadProfileRoot(element)) return false;
    const rect =
      typeof getCachedRect === 'function'
        ? getCachedRect(element)
        : element.getBoundingClientRect();

    // Prefer shells wide enough to include the left profile sidebar; the old
    // left>=120 rule selected PrimaryContent only and dropped avatar markers.
    if (!(rect.width >= 900 && rect.height >= 260)) return false;
    if (isViewportWideProfileShell(element, rect)) return false;
    if (!isVisibleElement(element) || !containsProfileContent(element)) return false;

    return true;
  }

  function area(element) {
    const rect =
      typeof getCachedRect === 'function'
        ? getCachedRect(element)
        : element.getBoundingClientRect();

    return rect.width * rect.height;
  }

  function getBackgroundAlpha(value) {
    const color = String(value || '')
      .trim()
      .toLowerCase();

    if (!color || color === 'transparent') return 0;
    const match = color.match(/^(?:rgba?|color)\((.+)\)$/i);

    if (!match) return 0;
    const body = match[1].trim();
    const slashAlpha = body.match(/\/\s*([^\s,)]+%?)\s*$/);

    if (slashAlpha) return parseCssAlpha(slashAlpha[1], 0);
    const parts = body.split(',').map((part) => part.trim());

    return parts.length >= 4 ? parseCssAlpha(parts[3], 0) : 1;
  }

  function parseCssAlpha(value, fallback) {
    const alpha = String(value || '').trim();
    const number = Number.parseFloat(alpha);

    if (!Number.isFinite(number)) return fallback;

    return Math.min(Math.max(alpha.endsWith('%') ? number / 100 : number, 0), 1);
  }

  function getRemoteProfileCopySnapshot() {
    if (
      !profileCustomizationViewerSettingsReady ||
      remoteProfileCopySnapshot?.nickname !==
        normalizeNicknameForProfileCustomization(getNicknameFromProfileUrl(location.pathname) || '')
    )
      return null;
    // Фон цели скрыт scope'ом «чьи фоны я вижу» (или подменён своим) —
    // кнопка копирования чужого фона не показывается (Админ, 2026-09-06).
    if (!shouldRenderRemoteProfileBackground()) return null;

    return remoteProfileCopySnapshot;
  }

  /**
   * Show a public library preset on the viewer's own profile until reload.
   *
   * @param {string} nickname Profile owner resolved from the FACEIT site session.
   * @param {object} customization Public library item customization.
   * @returns {'started' | 'disabled' | 'invalid'} Try-on outcome.
   */
  function startProfileTryOn(nickname, customization) {
    const key = normalizeNicknameForProfileCustomization(nickname);
    const asset = getAllowedRemoteProfileCustomizationAssetUrl(customization?.asset_url);

    if (!profileBackgroundExtensionEnabled) return 'disabled';
    if (!key || !asset) return 'invalid';
    const assetDescriptor =
      customization.asset_descriptor && typeof customization.asset_descriptor === 'object'
        ? { ...customization.asset_descriptor, premium_until: '' }
        : customization.asset_descriptor;
    const render =
      customization.render && typeof customization.render === 'object' ? customization.render : {};

    profileTryOn = {
      nickname: key,
      // A viewer connecting (or switching) in this tab ends the try-on.
      viewerPlayerId: profileCustomizationViewerSettingsReady
        ? profileCustomizationViewerPlayerId
        : null,
      asset,
      // Motion is what the preset demonstrates, so the try-on plays it without Premium.
      // The library owner is not the viewer: keep their ids out of ownership checks.
      descriptor: {
        ...customization,
        faceit_player_id: '',
        owner_faceit_player_id: '',
        asset_descriptor: assetDescriptor,
        premium_active: true,
        premium_until: '',
        render: { ...render, premium_active: true },
      },
      settings: normalizeRemoteProfileCustomizationSettings(customization),
    };
    applyProfileBackground();

    return 'started';
  }

  /**
   * Show the viewer's own locally stored photo on their profile until reload.
   *
   * @param {string} nickname Profile owner resolved from the FACEIT site session.
   * @param {string} dataUrl JPEG data URL from the extension's storage.local.
   * @returns {'started' | 'disabled' | 'invalid'} Try-on outcome.
   */
  function startProfileTryOnImage(nickname, dataUrl) {
    const key = normalizeNicknameForProfileCustomization(nickname);
    const asset = String(dataUrl || '');

    if (!profileBackgroundExtensionEnabled) return 'disabled';
    if (!key || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(asset)) return 'invalid';
    // The data URL itself, not a blob: Firefox does not paint a content-script
    // blob URL from the extension stylesheet (live check, 2026-11-20).
    profileTryOn = {
      nickname: key,
      viewerPlayerId: profileCustomizationViewerSettingsReady
        ? profileCustomizationViewerPlayerId
        : null,
      asset,
      descriptor: {
        faceit_player_id: '',
        owner_faceit_player_id: '',
        content_type: 'image/jpeg',
        asset_descriptor: { content_type: 'image/jpeg' },
        premium_active: true,
        premium_until: '',
        render: { premium_active: true },
      },
      settings: createDefaultRemoteProfileBackgroundSettings(),
    };
    applyProfileBackground();

    return 'started';
  }

  faceitAbsoluteNamespace.registerModule(
    'profileBackgroundFeature',
    Object.freeze({
      startProfileTryOn,
      startProfileTryOnImage,
      initializeProfileBackground,
      getDiagnosticContext,
      applyProfileBackground,
      applyProfileBackgroundRouteChange,
      syncProfileMainColumnMetrics,
      getRemoteProfileCopySnapshot,
      isOwnProfileNickname,
      getOwnProfileUploadHost,
      findVisibleProfileContainer,
      onMediaState,
    })
  );

  if (!globalThis.FACEIT_ABSOLUTE_PRELOAD_CHECK) initializeProfileBackground();
})();
