try {
  if (typeof globalThis.importScripts === 'function')
    globalThis.importScripts('src/diagnostics.js', 'src/automatic-errors.js');
} catch {
  /* Diagnostics must never prevent worker startup. */
}
if (globalThis.FES_BACKGROUND_DIAGNOSTICS)
  globalThis.FES_BACKGROUND_DIAGNOSTICS.workerRecord = recordBackgroundDiagnostic;
if (globalThis.FES_BACKGROUND_DIAGNOSTICS)
  globalThis.FES_BACKGROUND_DIAGNOSTICS.workerRead = recordProfileBackgroundRead;

if (typeof globalThis.importScripts === 'function') {
  globalThis.importScripts(
    'src/shared/extension-language.js',
    'src/shared/audio-codec.js',
    'src/background/audio-library.js',
    'src/background/chat-images.js',
    'src/background/audio-native.js',
    'src/shared/match-power-saving.js',
    'src/background/match-power-saving.js',
    'src/background/auto-connect.js',
    'src/shared/profile-try-on-presets.js',
    'src/background/profile-try-on.js'
  );
}
const FES_ALLOWED_BACKEND = 'https://faceit-api.eelworg.ru';
// Pages people see (welcome, uninstall survey) open on the public site, which proxies them.
const FES_PUBLIC_PAGE_ORIGIN = 'https://faceit.eelworg.ru';
// Replaced by the packager; this describes the payload, never the referral visit.
const FES_PACKAGE_CHANNEL = 'development'; // package-channel
const FES_PREMIUM_SUBSCRIPTION_ENABLED = false;
// Таймаут JSON-транспорта (2026-09-10): 20с, самые тяжёлые агрегации ~5с.
const FES_BACKEND_FETCH_TIMEOUT_MS = 20_000;
// After a read gets no response, the profile chain answers offline for this long.
const FES_BACKEND_UNREACHABLE_MS = 30_000;
const FES_OFFLINE_PROFILE_PATH =
  /^\/(?:player\/[^/?#]+\/identity|extension\/profile-customizations\/[^/?#]+)$/;
let backendUnreachableUntil = 0;
const FES_BACKEND_POST_METHOD = 'POST';
const extensionApi = /** @type {typeof chrome} */ (
  /** @type {any} */ (globalThis).browser || chrome
);
const FES_TECHNICAL_DATA_PERMISSION = 'technicalAndInteraction';

if (String(FES_PACKAGE_CHANNEL) === 'firefox_amo')
  void extensionApi.runtime.setUninstallURL('').catch(() => {});

// Browser settings can revoke consent while the worker is already running.
const handleTechnicalDataPermissionChange = (change, granted) => {
  if (
    String(FES_PACKAGE_CHANNEL) !== 'firefox_amo' ||
    !change?.data_collection?.includes(FES_TECHNICAL_DATA_PERMISSION)
  )
    return;
  // The toolbar popup may close while Firefox displays its permission prompt.
  // Persist the authoritative browser event here, where its lifetime is independent.
  void extensionApi.storage.local.set({ autoErrorReportsEnabled: granted }).catch(() => {});
  // Firefox opens uninstall URLs after the addon is gone, when consent cannot
  // be rechecked. AMO therefore does not arm the automatic removal survey.
  void extensionApi.runtime.setUninstallURL('').catch(() => {});
  if (granted)
    void readReferralInstall()
      .then(async (state) => {
        if (!state) return;
        // An essential-only install may still be in flight when consent arrives.
        const previous = referralRegistration;

        await previous?.promise.catch(() => {
          if (referralRegistration === previous) referralRegistration = null;
        });
        if (await hasTechnicalDataConsent()) await ensureReferralRegistration(state);
      })
      .catch(() => {});
};

extensionApi.permissions?.onAdded?.addListener((change) =>
  handleTechnicalDataPermissionChange(change, true)
);
extensionApi.permissions?.onRemoved?.addListener((change) =>
  handleTechnicalDataPermissionChange(change, false)
);

/**
 * Firefox AMO builds send technical data only with the browser's optional
 * technicalAndInteraction consent; other channels keep their existing setting.
 *
 * @returns {Promise<boolean>} Whether diagnostics may leave the browser.
 */
async function hasTechnicalDataConsent() {
  if (String(FES_PACKAGE_CHANNEL) !== 'firefox_amo') return true;
  try {
    const granted = /** @type {{ data_collection?: string[] }} */ (
      await extensionApi.permissions.getAll()
    );

    return (
      Array.isArray(granted?.data_collection) &&
      granted.data_collection.includes(FES_TECHNICAL_DATA_PERMISSION)
    );
  } catch {
    return false;
  }
}

globalThis.FES_AUDIO_BACKGROUND?.install(extensionApi, { submitSound: submitAudioLibrarySound });
globalThis.FES_AUDIO_NATIVE_BACKGROUND?.install(extensionApi);
globalThis.FES_CHAT_IMAGES_BACKGROUND?.install(extensionApi);
const matchPowerSavingWorker = globalThis.FES_MATCH_POWER_SAVING_BACKGROUND?.install(extensionApi);

globalThis.FES_AUTO_CONNECT_BACKGROUND?.install(extensionApi);
const profileTryOnWorker = globalThis.FES_PROFILE_TRY_ON_BACKGROUND?.install(extensionApi, {
  isPopupSender: isDiagnosticPopupSender,
  isLibrarySender: (sender) =>
    sender?.frameId === 0 && isAllowedProfileLibraryBridgeSender(sender, false, 'try_on'),
  isFaceitSender,
  fetchLibraryItem: (id) => getBackendJson(`/extension/profile-library/${encodeURIComponent(id)}`),
  // The connected FACEIT nickname, '' when unknown; null when not connected.
  // The session is read only once the state says connected: a read before that
  // clears a session that a finishing authorization has just written.
  readConnectedAccount: async () => {
    const authState = await readFaceitAuthState();

    if (authState.status !== 'connected' || !(await readFaceitAuthSession())) return null;

    return { nickname: authState.nickname, faceitPlayerId: authState.faceit_player_id };
  },
  // The same canonical apply as the library page's «Применить»; it checks the
  // connection, premium access and a pending profile change itself. The tried
  // item goes only to the account that was connected when it was tried on.
  applyLibraryItem: async (libraryItemId, faceitPlayerId) => {
    const authState = await readFaceitAuthState();

    if (authState.status !== 'connected' || authState.faceit_player_id !== faceitPlayerId) {
      return { ok: false, status: 'account_changed' };
    }

    return performProfileLibraryBridgeRequest({
      bridge_version: FES_PROFILE_LIBRARY_BRIDGE_VERSION,
      op: 'apply',
      request_id: `try_on_${crypto.randomUUID()}`,
      library_item_id: libraryItemId,
      diagnostic: {},
    });
  },
  onTryOnShown: () => {
    void observeReferralLifecycleTryOn().catch(() => {});
  },
});
const FES_CACHE_SCHEMA_VERSION = 7;
const FES_PLAYER_STATS_VERSION = 6;
const FES_CACHE_PREFIX = `fesBackendCache:v${FES_CACHE_SCHEMA_VERSION}:`;
const FES_PLAYER_STATS_CACHE_PREFIX = `fesPlayerStats:v${FES_CACHE_SCHEMA_VERSION}:`;
const FES_ELO_TIMELINE_CACHE_PREFIX = `fesFaceitEloTimeline:v${FES_CACHE_SCHEMA_VERSION}:`;
const FES_PERSISTENT_CACHE_MAX_BYTES = 4 * 1024 * 1024;
const FES_PLAYER_IDENTITY_CACHE_MAX_ENTRIES = 128;
const FES_MEMORY_CACHE_MAX_ENTRIES = 256;
const FES_STORAGE_RESERVED_BYTES = 1024 * 1024;
const FES_PERSISTENT_CACHE_KEY = /^fes(?:BackendCache|PlayerStats|FaceitEloTimeline):v\d+:/;
const FES_CLIENT_ID_STORAGE_KEY = 'fesExtensionClientId';
const FES_REFERRAL_STORAGE_KEY = 'fesReferralInstallV1';
const FES_FACEIT_AUTH_REQUEST_ID_STORAGE_KEY = 'faceitAuthRequestId';
const FES_FACEIT_AUTH_STATUS_STORAGE_KEY = 'faceitAuthStatus';
const FES_FACEIT_AUTH_PLAYER_ID_STORAGE_KEY = 'faceitAuthFaceitPlayerId';
const FES_FACEIT_AUTH_NICKNAME_STORAGE_KEY = 'faceitAuthNickname';
const FES_FACEIT_AUTH_TAB_ID_STORAGE_KEY = 'faceitAuthTabId';
const FES_FACEIT_AUTH_REDIRECTED_REQUEST_ID_STORAGE_KEY = 'faceitAuthRedirectedRequestId';
// The pending login's FACEIT page and tab, so «Подключить» again reopens it
// instead of starting a second login whose callback the first tab can no longer
// finish. Kept in storage.session: it holds the OAuth state, and tab ids from
// before a browser restart may name unrelated tabs.
const FES_FACEIT_AUTH_PENDING_LOGIN_STORAGE_KEY = 'faceitAuthPendingLogin';
// The pending login whose FACEIT tab was closed before it came back.
const FES_FACEIT_AUTH_TAB_CLOSED_STORAGE_KEY = 'faceitAuthTabClosedRequestId';
// The server keeps a login request for 10 minutes; reuse it one minute less.
const FES_FACEIT_AUTH_REUSE_MS = 9 * 60 * 1000;
const FES_FACEIT_AUTH_SESSION_STORAGE_KEY = 'faceitAuthSession';
const FES_FACEIT_AUTH_SESSION_DB_NAME = 'faceit-absolute-auth-session';
const FES_FACEIT_AUTH_SESSION_DB_VERSION = 1;
const FES_FACEIT_AUTH_SESSION_STORE_NAME = 'auth-session';
const FES_FACEIT_AUTH_SESSION_RECORD_KEY = 'current';
const FES_FACEIT_AUTH_REVOCATION_RECORD_KEY = 'revocation-pending';
const FES_FACEIT_AUTH_REVOCATION_PENDING_STORAGE_KEY = 'faceitAuthRevocationPending';
const FES_FACEIT_AUTH_SESSION_RECORD_VERSION = 1;
const FES_FACEIT_AUTH_BACKGROUND_POLL_INTERVAL_MS = 2500;
const FES_FACEIT_AUTH_BACKGROUND_POLL_MAX_ATTEMPTS = 24;
const FES_PROFILE_LIBRARY_BRIDGE_VERSION = 1;
// Единый список операций моста: нормализатор запроса и эхо op в результате
// расходились — premium-операции терялись как invalid_response (2026-09-07).
const BRIDGE_LIBRARY_OPS = [
  'auth_state',
  'own_list',
  'apply',
  'premium_status',
  'premium_pay',
  'premium_sync',
];
const FES_PROFILE_LIBRARY_BRIDGE_REQUEST_TYPE = 'fesProfileLibraryBridge';
const FES_PROFILE_LIBRARY_PAGE_ORIGIN = 'https://faceit.eelworg.ru';
const FES_FACEIT_AUTH_SUCCESS_PAGE_URL = 'https://faceit.eelworg.ru/auth/success/';
// Премиум-страница (grill-me 2026-09-07): мост работает и на /premium/.
const FES_PROFILE_LIBRARY_PAGE_PATHS = new Set([
  '/profile-library/',
  '/premium/',
  '/premium/success/',
  '/premium/fail/',
]);
const FES_PROFILE_LIBRARY_BRIDGE_REQUEST_CACHE_MAX = 64;
const FES_BACKGROUND_DIAGNOSTIC_LOG_STORAGE_KEY = 'fesDiagnosticLog';
const FES_BACKGROUND_DIAGNOSTIC_LOG_MAX = 80;
const FES_PROFILE_BACKGROUND_IMAGE_STORAGE_KEY = 'profileBackgroundImage';
const FES_PROFILE_CUSTOMIZATION_CLOUD_REVISION_STORAGE_KEY = 'profileCustomizationCloudRevision';
const FES_PROFILE_CUSTOMIZATION_CLOUD_ETAG_STORAGE_KEY = 'profileCustomizationCloudEtag';
const FES_PROFILE_BACKGROUND_SERVER_SETTING_KEYS = [
  // Полный экран и «мой фон для пустых профилей» — ЛОКАЛЬНЫЕ (Админ,
  // 2026-09-05): живут только в chrome.storage, на сервер не ходят.
  'profileBackgroundBackdropOpacity',
  'profileBackgroundPanelOpacity',
  'profileBackgroundPanelColor',
  'profileBackgroundCardColor',
  'profileBackgroundMaterialMode',
  // Response-only compatibility marker; the API removes it before storage.
  'profileBackgroundMaterialSchema',
  'profileBackgroundGlassPanelStrength',
  'profileBackgroundGlassCardStrength',
  'profileBackgroundGlassEdgeStrength',
  'profileBackgroundGlassEdgeWidth',
  'profileBackgroundGlassPanelColor',
  'profileBackgroundGlassCardColor',
  'profileBackgroundGlassEdgeColor',
  'profileBackgroundGlassEdgeTintOpacity',
  'profileBackgroundCardOpacity',
  'profileBackgroundOutlineOpacity',
  'profileBackgroundOutlineWidth',
  'profileBackgroundOutlineColor',
  'profileBackgroundParallax',
  'profileBackgroundMatchHistoryResultOutlines',
  'profileBackgroundOutlineGlow',
  'profileBackgroundOutlineGlowIntensity',
  'profileBackgroundTextGlow',
  'profileBackgroundTextGlowIntensity',
  'profileBackgroundDesaturate',
  'profileBackgroundEffect',
  'profileBackgroundEffectColor',
  'profileBackgroundEffectIntensity',
  'profileBackgroundTextColor',
  'profileBackgroundFontAsset',
  // «Чьи фоны я вижу»: синхронизируется (переезжает с аккаунтом),
  // но НЕ копируется (сервер вырезает из публичной проекции).
  'profileBackgroundVisibilityScope',
];
// Легаси-пург НЕ трогает живые ключи: scope синхронизируется (живёт в
// chrome.storage + сервер), fullscreen/showOwn — локальные настройки
// (2026-09-05). Спред SERVER_KEYS сюда больше не годится — он смёл
// scope при каждом старте SW (верификатор, аддендум 153).
const FES_SYNCED_BACKGROUND_SETTING_KEYS_FOR_PURGE = [
  'profileBackgroundBackdropOpacity',
  'profileBackgroundPanelOpacity',
  'profileBackgroundPanelColor',
  'profileBackgroundCardColor',
  'profileBackgroundMaterialMode',
  'profileBackgroundGlassPanelStrength',
  'profileBackgroundGlassCardStrength',
  'profileBackgroundGlassEdgeStrength',
  'profileBackgroundGlassEdgeWidth',
  'profileBackgroundGlassPanelColor',
  'profileBackgroundGlassCardColor',
  'profileBackgroundGlassEdgeColor',
  'profileBackgroundGlassEdgeTintOpacity',
  'profileBackgroundCardOpacity',
  'profileBackgroundOutlineOpacity',
  'profileBackgroundOutlineWidth',
  'profileBackgroundOutlineColor',
  'profileBackgroundParallax',
  'profileBackgroundMatchHistoryResultOutlines',
  'profileBackgroundOutlineGlow',
  'profileBackgroundOutlineGlowIntensity',
  'profileBackgroundTextGlow',
  'profileBackgroundTextGlowIntensity',
  'profileBackgroundDesaturate',
  'profileBackgroundEffect',
  'profileBackgroundEffectColor',
  'profileBackgroundEffectIntensity',
  'profileBackgroundTextColor',
  'profileBackgroundFontAsset',
];
const FES_LEGACY_PROFILE_CUSTOMIZATION_STORAGE_KEYS = [
  FES_PROFILE_BACKGROUND_IMAGE_STORAGE_KEY,
  ...FES_SYNCED_BACKGROUND_SETTING_KEYS_FOR_PURGE,
  'profileCustomizationVisibility',
  'profileCustomizationPublishStatus',
];
// 100 MiB files need a bounded ~134 MiB Base64 envelope; transport uses chunks.
const FES_PROFILE_BACKGROUND_SUBMITTED_MAX_DATA_URL_LENGTH = 135 * 1024 * 1024;
const FES_PROFILE_LIBRARY_ALLOWED_ASSET_ORIGINS = new Set([
  FES_ALLOWED_BACKEND,
  'https://faceit-cdn.eelworg.ru',
]);
const FES_MINUTE_MS = 60 * 1000;
const FES_HOUR_MS = 60 * FES_MINUTE_MS;
const FES_DAY_MS = 24 * FES_HOUR_MS;
const FES_CACHE_POLICIES = {
  lobbyStats: {
    ttlMs: 45 * FES_MINUTE_MS,
    staleTtlMs: FES_DAY_MS,
  },
  mapStats: {
    ttlMs: 45 * FES_MINUTE_MS,
    staleTtlMs: FES_DAY_MS,
  },
  profileStats: {
    ttlMs: 30 * FES_MINUTE_MS,
    staleTtlMs: FES_DAY_MS,
  },
  // Fresh for a minute; kept 30 days (128 nicknames) only as the offline answer
  // that reaches the kept profile customization (readOfflinePlayerIdentity).
  playerIdentity: {
    ttlMs: FES_MINUTE_MS,
    staleTtlMs: 30 * FES_DAY_MS,
  },
  profileCustomization: {
    ttlMs: FES_MINUTE_MS,
    staleTtlMs: Number.MAX_SAFE_INTEGER,
  },
  encounters: {
    ttlMs: 30 * FES_MINUTE_MS,
    staleTtlMs: 7 * FES_DAY_MS,
  },
  eloTimeline: {
    ttlMs: 10 * FES_MINUTE_MS,
    staleTtlMs: FES_DAY_MS,
  },
};
const faceitAuthBackgroundPollTimers = new Map();
const faceitAuthBackgroundPollAttempts = new Map();
const faceitAuthRedirectClaims = new Set();
const profileLibraryBridgeRequests = new Map();
/** @type {Promise<unknown>} */
let faceitAuthStatusOperation = Promise.resolve();
/** @type {Promise<unknown>} */
let faceitAuthStateOperation = Promise.resolve();
/** @type {Promise<unknown>} */
let faceitAuthSessionOperation = Promise.resolve();
/** @type {Promise<unknown>} */
let profileCustomizationSelfSyncOperation = null;
let profileLibrarySubmissionOperation = null;
/** @type {Promise<unknown>} */
let profileCustomizationCloudOperation = Promise.resolve();
let activeProfileBackgroundUpload = null;
const FES_PROFILE_UPLOAD_CHUNK_BYTES = 786432;
const FES_PROFILE_UPLOAD_MAX_BYTES = 100 * 1024 * 1024;
let faceitAuthSessionGeneration = 0;
let faceitAuthLogoutPending = 0;
/** @type {Promise<string> | null} */
let extensionClientIdOperation = null;
/** @type {Promise<void> | null} */
let referralInstallOperation = null;
/** @type {Promise<unknown>} */
let roomChatDispatchOperation = Promise.resolve();
/** @type {Promise<unknown>} */
let cacheStorageOperation = Promise.resolve();

const memoryCache = new Map();
const eloTimelineMemoryCache = new Map();
const pendingRequests = new Map();

const automaticErrorWorker = globalThis.FES_AUTOMATIC_ERRORS?.createWorker({
  storage: {
    get: (keys) =>
      new Promise((resolve, reject) =>
        chrome.storage.local.get(keys, (value) =>
          chrome.runtime.lastError ? reject(new Error('automatic_storage_read')) : resolve(value)
        )
      ),
    set: (value) =>
      new Promise((resolve, reject) =>
        chrome.storage.local.set(value, () =>
          chrome.runtime.lastError ? reject(new Error('automatic_storage_write')) : resolve()
        )
      ),
  },
  snapshot: () => readDiagnosticSnapshot(true),
  fetch: (url, options) => fetch(url, options),
  endpoint: `${FES_ALLOWED_BACKEND}/extension/automatic-errors`,
  consent: hasTechnicalDataConsent,
  browser: globalThis.FES_BACKGROUND_DIAGNOSTICS?.automaticBrowser?.(
    globalThis.navigator?.userAgent
  ) || { name: 'unknown' },
});

if (globalThis.FES_BACKGROUND_DIAGNOSTICS)
  globalThis.FES_BACKGROUND_DIAGNOSTICS.automaticWorkerEvent = (event) =>
    automaticErrorWorker?.receive(event);

void purgeLegacyProfileCustomizationLocalAuthority();
void maintainPersistentCache().catch(() => {});

/**
 * Chromium does not run declared content scripts in pages that were open before the
 * install (Firefox does), so a fresh install would look inactive until a reload.
 * Runs once per install, only in complete, non-discarded FACEIT tabs, and skips a
 * document that already has this extension's content runtime.
 *
 * @param {typeof chrome} [api] Extension API (injectable for tests).
 * @returns {Promise<number>} Number of tabs that received the content scripts.
 */
async function injectContentScriptsIntoOpenFaceitTabs(api = chrome) {
  if (!api.scripting?.executeScript || !api.runtime.getURL('').startsWith('chrome-extension://'))
    return 0;
  const order = { document_start: 0, document_end: 1, document_idle: 2 };
  const groups = (api.runtime.getManifest().content_scripts || [])
    .filter(
      (group) =>
        group.matches?.length === 1 &&
        group.matches[0] === 'https://www.faceit.com/*' &&
        ['ISOLATED', undefined].includes(/** @type {{ world?: string }} */ (group).world)
    )
    .sort((a, b) => (order[a.run_at] ?? 2) - (order[b.run_at] ?? 2));
  const files = groups.flatMap((group) => group.js || []);
  const css = groups.flatMap((group) => group.css || []);
  let tabs = [];

  if (!files.length) return 0;
  try {
    tabs = await api.tabs.query({ url: 'https://www.faceit.com/*', status: 'complete' });
  } catch {
    return 0;
  }
  let injected = 0;

  for (const tab of tabs) {
    // A frozen tab may not answer until it is thawed; it stays as it is.
    if (!Number.isInteger(tab.id) || tab.discarded || /** @type {any} */ (tab).frozen) continue;

    try {
      const [probe] = await api.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => location.origin === 'https://www.faceit.com' && !globalThis.FACEIT_ABSOLUTE,
      });

      if (probe?.result !== true || typeof probe.documentId !== 'string') continue;
      // Bound to the probed document: a page that navigated meanwhile already got the
      // declared scripts from Chromium and must not receive a second copy.
      const target = { tabId: tab.id, documentIds: [probe.documentId] };

      if (css.length) await api.scripting.insertCSS({ target, files: css });
      await api.scripting.executeScript({ target, files });
      injected += 1;
    } catch {
      // A tab closed, navigated or restricted meanwhile keeps its native state.
    }
  }

  return injected;
}

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') void injectContentScriptsIntoOpenFaceitTabs().catch(() => {});
  // A fresh install starts with the welcome page, not with release notes.
  if (details.reason === 'install')
    void extensionApi.storage.local
      .set({ fesPatchNotesSeenVersion: extensionApi.runtime.getManifest().version })
      .catch(() => {});
  if (
    details.reason === 'install' ||
    (details.reason === 'update' && String(FES_PACKAGE_CHANNEL) === 'development')
  ) {
    void initializeReferralInstall(details.reason === 'install').catch(() => {});
  } else if (details.reason === 'update') {
    void readReferralInstall()
      .then(async (state) => {
        if (!state) return;
        await ensureReferralRegistration(state);
      })
      .catch(() => {});
  }
});

chrome.runtime.onConnect?.addListener(handleProfileBackgroundUploadPort);
// A closed FACEIT tab no longer needs its room's queued player reads.
chrome.tabs?.onRemoved?.addListener((tabId) => cancelPlayerInsights(tabId));

/**
 * Injects one content dictionary (src/content/translations/<language>.js) into
 * the requesting FACEIT document. The manifest preloads only ru and en, so the
 * other languages do not cost every page load their compile time.
 *
 * @param {{ language?: unknown }} message Request from src/content/utils/i18n.js.
 * @param {chrome.runtime.MessageSender} sender Requesting content script.
 * @param {typeof chrome} [api] Extension API (injectable for tests).
 * @returns {Promise<boolean>} Whether the dictionary was injected.
 */
async function injectContentTranslation(message, sender, api = chrome) {
  const language = message?.language;

  if (
    !isFaceitSender(sender) ||
    !Number.isInteger(sender.tab?.id) ||
    typeof language !== 'string' ||
    !globalThis.FES_EXTENSION_LANGUAGE?.supported.includes(language)
  )
    return false;
  // Bound to the requesting document (Chromium) or frame (Firefox).
  const target =
    typeof sender.documentId === 'string'
      ? { tabId: sender.tab.id, documentIds: [sender.documentId] }
      : { tabId: sender.tab.id, frameIds: [sender.frameId ?? 0] };

  await api.scripting.executeScript({
    target,
    files: [`src/content/translations/${language}.js`],
  });

  return true;
}

const CONTENT_DICTIONARY_SCRIPT_ID = 'fes-content-dictionary';
let contentDictionarySync = Promise.resolve();

/**
 * Keeps the interface language's content dictionary registered at
 * document_start on FACEIT pages, so it is there before the first render.
 * ru and en ship in the manifest; the on-demand injection above covers tabs
 * opened before a change. Firefox (no `scripting`) loads every dictionary
 * from its manifest instead.
 *
 * @param {typeof chrome} [api] Extension API (injectable for tests).
 * @returns {Promise<void>} Settles once the registration matches.
 */
function syncContentDictionaryScript(api = chrome) {
  contentDictionarySync = contentDictionarySync
    .then(async () => {
      const scripting = api.scripting;
      const language = globalThis.FES_EXTENSION_LANGUAGE;

      if (!scripting?.registerContentScripts || typeof language?.getLanguage !== 'function') return;
      await language.ready;
      const current = language.getLanguage();
      const files = ['ru', 'en'].includes(current)
        ? []
        : [`src/content/translations/${current}.js`];
      const [registered] = await scripting.getRegisteredContentScripts({
        ids: [CONTENT_DICTIONARY_SCRIPT_ID],
      });

      if ((registered?.js || []).join() === files.join()) return;
      if (registered)
        await scripting.unregisterContentScripts({ ids: [CONTENT_DICTIONARY_SCRIPT_ID] });
      if (files.length)
        await scripting.registerContentScripts([
          {
            id: CONTENT_DICTIONARY_SCRIPT_ID,
            matches: ['https://www.faceit.com/*'],
            js: files,
            runAt: 'document_start',
            persistAcrossSessions: true,
          },
        ]);
    })
    .catch(() => {
      // The on-demand injection still serves the dictionary.
    });

  return contentDictionarySync;
}

void syncContentDictionaryScript();
globalThis.FES_EXTENSION_LANGUAGE?.subscribe?.(() => void syncContentDictionaryScript());

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message) return false;

  if (message.type === 'fesContentTranslation') {
    injectContentTranslation(message, sender)
      .then((ok) => sendResponse({ ok }))
      .catch(() => sendResponse({ ok: false }));

    return true;
  }

  if (message.type === 'fesRoomChatDispatchClaim') {
    claimRoomChatDispatch(message, sender)
      .then((claimed) => sendResponse({ ok: true, claimed }))
      .catch(() => sendResponse({ ok: false, claimed: false }));

    return true;
  }

  if (message.type === 'fesReferralWelcome') {
    completeReferralWelcome(message, sender)
      .then(() => sendResponse({ ok: true }))
      .catch(() => sendResponse({ ok: false }));

    return true;
  }

  if (message.type === 'fesReferralCustomizationOpen') {
    if (!isReferralWelcomeSender(sender) || Object.keys(message).length !== 1) return false;
    openProfileCustomizationPopup()
      .then(() => sendResponse({ ok: true }))
      .catch(() => sendResponse({ ok: false }));

    return true;
  }

  if (message.type === 'fesFaceitAuthPopupOpen') {
    if (!isFaceitAuthCallbackSender(sender) || Object.keys(message).length !== 1) return false;
    openProfileCustomizationPopup()
      .then(() => sendResponse({ ok: true }))
      .catch(() => sendResponse({ ok: false }));

    return true;
  }

  const authHandled = handleFaceitAuthMessage(message, sender, sendResponse);

  if (authHandled !== null) return authHandled;

  if (message.type === 'fesExtensionHeartbeatPost') {
    if (!isFaceitSender(sender) || sender.frameId !== 0) return false;
    postExtensionHeartbeat(message.payload, sender.tab)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((error) => {
        recordExtensionDiagnostic({
          category: 'heartbeat',
          status: 'error',
          details: error?.heartbeatDiagnostic,
        });
        console.warn('[FACEIT ABSOLUTE] extension heartbeat failed', {
          message: error.message || String(error),
        });
        sendResponse({ ok: false, error: error.message || 'Heartbeat failed' });
      });

    return true;
  }

  if (message.type === 'fesAutomaticError') {
    if (!isDiagnosticSender(sender)) return false;
    const popup = isDiagnosticPopupSender(sender);
    const module = message.payload?.module;

    if (
      popup
        ? ![
            'popup.js',
            ...[...globalThis.FES_BACKGROUND_DIAGNOSTICS.automaticModules].filter(
              (name) => name.startsWith('src/popup/') || name.startsWith('src/shared/')
            ),
          ].includes(module)
        : !(
            module === 'content.js' ||
            module?.startsWith('src/content/') ||
            module?.startsWith('src/shared/')
          )
    )
      return false;
    Promise.resolve(automaticErrorWorker?.receive(message.payload))
      .then((ok) => sendResponse({ ok: ok === true }))
      .catch(() => sendResponse({ ok: false }));

    return true;
  }

  if (message.type === 'fesExtensionDiagnosticRecord') {
    if (!isDiagnosticSender(sender)) return false;
    if (
      isDiagnosticPopupSender(sender) &&
      message.payload?.category === 'session' &&
      message.payload?.status === 'popup-open'
    )
      scheduleReferralPopupSnapshotRefresh();
    recordExtensionDiagnostic(message.payload, sender)
      .then((ok) => sendResponse({ ok }))
      .catch(() => sendResponse({ ok: false }));

    return true;
  }

  if (
    message.type === 'fesExtensionDiagnosticSnapshot' ||
    message.type === 'fesExtensionDiagnosticClear'
  ) {
    if (!isDiagnosticPopupSender(sender)) return false;
    const operation =
      message.type === 'fesExtensionDiagnosticClear'
        ? clearDiagnosticLog()
        : readDiagnosticSnapshot();

    operation
      .then((snapshot) => sendResponse({ ok: true, snapshot }))
      .catch(() => sendResponse({ ok: false }));

    return true;
  }

  if (message.type === 'fesTechnicalDataConsentGet') {
    if (!isDiagnosticPopupSender(sender)) return false;
    hasTechnicalDataConsent()
      .then((granted) =>
        sendResponse({
          ok: true,
          channel: FES_PACKAGE_CHANNEL,
          permission: FES_TECHNICAL_DATA_PERMISSION,
          granted,
        })
      )
      .catch(() => sendResponse({ ok: false }));

    return true;
  }

  if (message.type === 'fesExtensionConfigGet') {
    fetchExtensionConfig()
      .then((data) => sendResponse({ ok: true, data, channel: FES_PACKAGE_CHANNEL }))
      .catch((error) => {
        recordExtensionDiagnostic({
          category: 'config',
          status: 'error',
        });
        sendResponse({ ok: false, error: error.message || 'Extension config request failed' });
      });

    return true;
  }

  if (message.type === FES_PROFILE_LIBRARY_BRIDGE_REQUEST_TYPE) {
    handleProfileLibraryBridgeRequest(message.payload, sender, message.diagnostic_id)
      .then(sendResponse)
      .catch(() => {
        sendResponse(
          createProfileLibraryBridgeResult(message.payload, false, 'error', null, 'bridge_error')
        );
      });

    return true;
  }

  if (message.type === 'fesExtensionFeedbackSubmit') {
    if (!isDiagnosticPopupSender(sender)) return false;
    submitExtensionFeedback(message.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((error) => {
        recordExtensionDiagnostic({
          category: 'feedback',
          status: 'error',
        });
        sendResponse({ ok: false, error: error.message || 'Feedback submission failed' });
      });

    return true;
  }

  if (message.type === 'fesPatchNotesOpen') {
    const target =
      /^(general|audio|maps|statistics|background|info|search)(?:#[A-Za-z][\w-]{0,63})?$/.exec(
        typeof message.target === 'string' ? message.target : ''
      );

    if (!isFaceitSender(sender) || Object.keys(message).length !== 2 || !target) return false;
    // The popup opens on the linked tab and highlights the linked setting.
    void (async () => {
      await extensionApi.storage.local.set({
        activePopupTab: target[1],
        fesPopupTarget: target[0],
      });
      await extensionApi.action.openPopup();
    })()
      .then(() => sendResponse({ ok: true }))
      .catch(() => sendResponse({ ok: false }));

    return true;
  }

  if (message.type === 'fesExtensionFeedbackHistory') {
    if (!isDiagnosticPopupSender(sender)) return false;
    readExtensionFeedbackHistory()
      .then((data) => sendResponse({ ok: true, data }))
      .catch((error) =>
        sendResponse({ ok: false, error: error.code || 'feedback_history_unavailable' })
      );

    return true;
  }

  if (message.type === 'fesRuntimeConfigRefresh') {
    if (!isFaceitSender(sender) || Object.keys(message).length !== 1) return false;
    void refreshRuntimeConfig().finally(() => sendResponse({ ok: true }));

    return true;
  }

  if (message.type === 'fesTopRanking') {
    if (!isFaceitSender(sender)) return false;
    readTopRanking(message.region, message.playerId)
      .then((data) => sendResponse({ ok: true, data }))
      .catch(() => sendResponse({ ok: false }));

    return true;
  }

  if (message.type === 'fesPlayerInsights') {
    if (!isFaceitSender(sender)) return false;
    readPlayerInsights(
      message.playerIds,
      {
        matches: message.matches === true,
        totals: message.totals === true,
        peak: message.peak === true,
        rating: message.rating === true,
      },
      sender?.tab?.id,
      message.roomId
    )
      .then((data) => sendResponse({ ok: true, data }))
      .catch(() => sendResponse({ ok: false }));

    return true;
  }

  if (message.type === 'fesPlayerInsightsCancel') {
    if (!isFaceitSender(sender)) return false;
    cancelPlayerInsights(sender?.tab?.id);

    return false;
  }

  if (message.type === 'fesFaceitEloTimelineGet') {
    getFaceitEloTimeline(message.playerId, message.size)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((error) => {
        sendResponse({ ok: false, error: error.message || 'FACEIT timeline request failed' });
      });

    return true;
  }

  if (message.type === 'fesProfileCustomizationSelfSync') {
    if (!isDiagnosticPopupSender(sender)) return false;

    queueOwnProfileCustomizationSync(message.payload)
      .then((data) => {
        recordExtensionDiagnostic({
          category: 'moderation',
          status: data?.customization?.status || 'synced',
        });
        sendResponse({ ok: true, data });
      })
      .catch((error) => {
        const httpStatus = Number(error?.statusCode);

        recordExtensionDiagnostic({
          category: 'moderation',
          status: 'self-sync-error',
          details: {
            reason: classifyDiagnosticErrorReason(error),
            ...(Number.isInteger(httpStatus) && httpStatus > 0 ? { http_status: httpStatus } : {}),
          },
        });
        sendResponse({
          ok: false,
          error: error.message || 'Profile customization sync failed',
          status: Number(error.statusCode) || 0,
        });
      });

    return true;
  }

  // Библиотека фонов (Админ, 2026-08-29): сабмит текущего фона в библиотеку,
  // запрос нового тега, тумблер allow_copy, список фиксированных тегов.
  if (message.type === 'fesProfileLibrarySubmit') {
    if (!isDiagnosticPopupSender(sender)) return false;
    queueOwnProfileLibrarySubmission(message.payload)
      .then((data) => {
        recordExtensionDiagnostic({
          category: 'moderation',
          status: data?.library_item?.status || 'library-submitted',
        });
        sendResponse({ ok: true, data });
      })
      .catch((error) => {
        recordExtensionDiagnostic({
          category: 'moderation',
          status: 'library-submit-error',
        });
        sendResponse({
          ok: false,
          error: error.message || 'Library submission failed',
          status: Number(error.statusCode) || 0,
        });
      });

    return true;
  }

  if (message.type === 'fesProfileLibraryTagRequest') {
    if (!isDiagnosticPopupSender(sender)) return false;
    runLibraryFlowWithSessionReauth(requestProfileLibraryTag, message.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((error) => {
        sendResponse({
          ok: false,
          error: error.message || 'Tag request failed',
          status: Number(error.statusCode) || 0,
        });
      });

    return true;
  }

  if (message.type === 'fesProfileFontUpload') {
    if (!isDiagnosticPopupSender(sender)) return false;
    runLibraryFlowWithSessionReauth(uploadProfileFont, message.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((error) => {
        sendResponse({
          ok: false,
          error: error.message || 'Font upload failed',
          status: Number(error.statusCode) || 0,
        });
      });

    return true;
  }

  if (message.type === 'fesProfileLibrarySetCopyAllowed') {
    if (!isDiagnosticPopupSender(sender)) return false;
    runLibraryFlowWithSessionReauth(setProfileLibraryCopyAllowed, message.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((error) => {
        sendResponse({
          ok: false,
          error: error.message || 'Copy preference failed',
          status: Number(error.statusCode) || 0,
        });
      });

    return true;
  }

  if (message.type === 'fesProfileLibraryCopy') {
    if (!isDiagnosticPopupSender(sender) && !(isFaceitSender(sender) && sender.frameId === 0))
      return false;
    runProfileCopyWithSelfHeal(message.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((error) => {
        recordExtensionDiagnostic({
          category: 'moderation',
          status: 'profile-copy-error',
        });
        sendResponse({
          ok: false,
          error: error.message || 'Profile copy failed',
          status: Number(error.statusCode) || 0,
        });
      });

    return true;
  }

  if (message.type === 'fesProfileCopyAvailability') {
    readFaceitAuthState()
      .then(async (authState) => {
        if (authState.status !== 'connected') {
          sendResponse({ ok: true, data: { connected: false } });

          return;
        }
        try {
          // Статус «connected» без читаемой строки сессии — ложь: кнопка будет
          // активной, а клик умрёт на 401 (Админ, 2026-08-30). Требуем сессию.
          const authSession = await readFaceitAuthSession();

          sendResponse({ ok: true, data: { connected: Boolean(authSession) } });
        } catch {
          // Сессию не удалось ПРОЧИТАТЬ (холодный SW / IndexedDB моргнул) —
          // это неизвестность, а не «нет сессии»: не запираем кнопку, следующий
          // тик переспросит.
          sendResponse({ ok: false, error: 'session read failed' });
        }
      })
      .catch(() => sendResponse({ ok: false, error: 'auth state unavailable' }));

    return true;
  }

  if (message.type === 'fesProfileLibraryTagsGet') {
    fetchProfileLibraryTags()
      .then((data) => sendResponse({ ok: true, data }))
      .catch((error) => {
        sendResponse({
          ok: false,
          error: error.message || 'Tag list failed',
          status: Number(error.statusCode) || 0,
        });
      });

    return true;
  }

  if (message.type === 'fesProfileCustomizationDelete') {
    if (!isDiagnosticPopupSender(sender)) return false;
    deleteOwnProfileCustomization(message.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((error) => {
        sendResponse({
          ok: false,
          error: error.message || 'Profile customization delete failed',
          status: Number(error.statusCode) || 0,
        });
      });

    return true;
  }

  if (message.type === 'fesProfileCustomizationStatusGet') {
    if (!isDiagnosticPopupSender(sender) && !(isFaceitSender(sender) && sender.frameId === 0))
      return false;
    getProfileCustomizationStatus()
      .then((data) => sendResponse({ ok: true, data }))
      .catch((error) => {
        recordExtensionDiagnostic({
          category: 'moderation',
          status: 'error',
          details: describeProfileStatusError(error),
        });
        sendResponse({
          ok: false,
          error: error.message || 'Profile customization status failed',
          status: Number(error.statusCode) || 0,
        });
      });

    return true;
  }

  if (message.type === 'fesProfileCustomizationOpen') {
    if (
      !isDiagnosticPopupSender(sender) &&
      !(
        sender.frameId === 0 &&
        (isFaceitSender(sender) ||
          isAllowedProfileLibraryBridgeSender(sender, true, 'open_customization'))
      )
    )
      return false;
    openProfileCustomizationPopup()
      .then(() => sendResponse({ ok: true }))
      .catch((error) => sendResponse({ ok: false, error: error.message || 'Popup unavailable' }));

    return true;
  }

  if (message.type === 'fesProfileBackgroundCropOpen') {
    if (!isDiagnosticPopupSender(sender)) return false;
    openActiveFaceitProfileBackgroundCropOverlay()
      .then(() => sendResponse({ ok: true }))
      .catch((error) =>
        sendResponse({ ok: false, error: error.message || 'Profile background editor unavailable' })
      );

    return true;
  }

  if (message.type === 'fesProfileCustomizationPreview') {
    if (!isDiagnosticPopupSender(sender)) return false;
    broadcastProfileCustomizationPreview(message.settings, message.previewActive !== false);
    sendResponse({ ok: true });

    return false;
  }

  if (message.type === 'fesProfileCustomizationViewerSettingsGet') {
    getProfileCustomizationViewerSettings()
      .then((data) => sendResponse({ ok: true, data }))
      .catch((error) => {
        sendResponse({
          ok: false,
          error: error.message || 'Profile customization viewer settings failed',
        });
      });

    return true;
  }

  if (message.type === 'fesDemoUploadSessionCreate') {
    if (!isFaceitSender(sender)) {
      sendResponse({ ok: false, error: 'Demo upload sessions are only available on FACEIT' });

      return false;
    }

    createDemoUploadSession(message.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((error) => {
        logDemoUploadRequestFailure('session_create', '/demo-uploads/session', error);
        sendResponse({ ok: false, error: error.message || 'Demo upload session failed' });
      });

    return true;
  }

  if (message.type === 'fesProfileCustomizationCachedPlayerIdGet') {
    if (!isFaceitSender(sender)) {
      sendResponse({ ok: false, error: 'Cached profile identity is only available on FACEIT' });

      return false;
    }
    readCachedProfileCustomizationPlayerId(message.nickname)
      .then((playerId) => sendResponse({ ok: true, playerId }))
      .catch((error) =>
        sendResponse({ ok: false, error: error.message || 'Cached profile identity unavailable' })
      );

    return true;
  }

  if (message.type !== 'fesBackendGet') return false;
  if (!isFaceitSender(sender) || sender.frameId !== 0) return false;
  if (!isAllowedContentBackendPath(message.path)) {
    sendResponse({ ok: false, error: 'Unsupported content backend request' });

    return false;
  }

  const powerSavingGate =
    matchPowerSavingWorker &&
    sender.frameId === 0 &&
    isFaceitSender(sender) &&
    /^\/(?:match\/[^/]+\/lobby-stats|player\/[^/]+\/profile-stats|encounters)(?:\?|$)/.test(
      message.path
    )
      ? () => matchPowerSavingWorker.isSuspended(sender.tab)
      : null;

  getBackendJson(message.path, { bypassCache: Boolean(message.bypassCache), powerSavingGate })
    .then(async (data) =>
      sendResponse({ ok: true, data: await filterDisabledMapsForPath(message.path, data) })
    )
    .catch((error) => {
      if (error.message === 'match_power_saving') {
        sendResponse({ ok: false, error: error.message });

        return;
      }
      console.warn('[FACEIT ABSOLUTE] backend request failed', {
        path: message.path,
        message: error.message || String(error),
      });
      sendResponse({
        ok: false,
        error: error.message || 'Request failed',
        statusCode: error.statusCode,
        // No HTTP answer at all: the page may wait out an outage, never a rejection.
        transport: error.transport === true,
      });
    });

  return true;
});

chrome.tabs?.onUpdated?.addListener((tabId, changeInfo) => {
  if (changeInfo.status !== 'complete') return;

  return pollPendingFaceitAuthForTab(tabId);
});

chrome.tabs?.onRemoved?.addListener((tabId) => {
  void markFaceitAuthTabClosed(tabId).catch(() => {});
});

function readReportedExtensionVersion() {
  // Browser UI shows the release version; diagnostics keep exact package identity.
  // The same helper is imported by Chrome and embedded by the Firefox packager.
  const manifest = chrome.runtime.getManifest?.();
  const version = String(manifest?.version || '');
  const buildId = String(globalThis.FES_BACKGROUND_DIAGNOSTICS?.build || '').trim();

  return buildId && buildId !== 'source-background-diagnostics-v1'
    ? `${version}+${buildId}`
    : version;
}

async function postExtensionHeartbeat(payload = {}, tab = undefined) {
  if (!(await hasTechnicalDataConsent())) return { skipped: true };
  if (matchPowerSavingWorker && (await matchPowerSavingWorker.isSuspended(tab)))
    return { skipped: true };
  const clientId = await getExtensionClientId();
  const authSession = await readFaceitAuthSession();
  const body = {
    client_id: clientId,
    auth_session: authSession,
  };
  const nickname = cleanOptionalString(payload.nickname, 64);
  const profileBackgroundJson = cleanOptionalJson(payload.profile_background_json, 20_000);

  if (nickname) body.nickname = nickname;
  if (profileBackgroundJson !== null) body.profile_background_json = profileBackgroundJson;

  if (matchPowerSavingWorker && (await matchPowerSavingWorker.isSuspended(tab)))
    return { skipped: true };
  const enabled = await extensionApi.storage.local.get('extensionEnabled');
  let referralActivity = Promise.resolve();

  if (enabled.extensionEnabled !== false) {
    // Instance activity is proof-backed and must not depend on account authentication.
    referralActivity = reportReferralActivity(clientId, authSession).catch(() => {});
  }
  const url = new URL('/extension/heartbeat', FES_ALLOWED_BACKEND);

  recordExtensionDiagnostic({
    category: 'heartbeat',
    status: 'send',
    count: profileBackgroundJson ? 1 : 0,
  });

  try {
    if (!(await hasTechnicalDataConsent())) return { skipped: true };
    body.extension_version = readReportedExtensionVersion();
    body.browser = getExtensionBrowserLabel();
    Object.assign(body, await readInterfaceLanguages());
    let response;

    try {
      response = await fetch(url.href, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(FES_BACKEND_FETCH_TIMEOUT_MS),
      });
    } catch (error) {
      // No response: profile reads answer from their cache at once (getBackendJson).
      backendUnreachableUntil = Date.now() + FES_BACKEND_UNREACHABLE_MS;
      // The timeout signal is this request's only abort source.
      throw heartbeatFailure(error, {
        reason: isAbortLike(error) ? 'timeout' : 'transport',
      });
    }

    backendUnreachableUntil = 0;
    if (!response.ok) {
      const text = await response.text().catch(() => '');
      let errorCode = '';

      try {
        errorCode = String(JSON.parse(text)?.error || '');
      } catch {
        // A non-JSON error body still reports its HTTP status.
      }
      throw heartbeatFailure(
        new Error(`Extension heartbeat ${response.status}: ${text || response.statusText}`),
        { reason: 'http-error', http_status: response.status, error_code: errorCode }
      );
    }

    let data;

    try {
      data = await response.json();
    } catch (error) {
      throw heartbeatFailure(error, {
        reason: isAbortLike(error) ? 'timeout' : 'invalid-response',
        http_status: response.status,
      });
    }

    recordExtensionDiagnostic({
      category: 'heartbeat',
      status: 'ok',
    });

    return data;
  } finally {
    // Keep the message event alive for both independent deliveries.
    await referralActivity;
  }
}

function isAbortLike(error) {
  return error?.name === 'TimeoutError' || error?.name === 'AbortError';
}

// Diagnostics keep only allowlisted fields (reason, http_status, error_code).
function heartbeatFailure(error, diagnostic) {
  const failure = error && typeof error === 'object' ? error : new Error(String(error));

  try {
    failure.heartbeatDiagnostic = diagnostic;
  } catch {
    // A frozen error still propagates; only its diagnostic reason is lost.
  }

  return failure;
}

// Regional top-1000 for the signed-in level-10 player (adoption plan M4). Public FACEIT
// ranking reads without cookies; one cached answer per region and player for 5 min, so
// every open FACEIT tab together makes at most two requests per period.
const FES_TOP_RANKING_CACHE_KEY = 'fesTopRankingCache';
const FES_TOP_RANKING_TTL_MS = 5 * 60 * 1000;

/**
 * @param {unknown} body Ranking response: a bare number or `{payload: number}`.
 * @returns {number | null} Regional place.
 */
function readRankingPlace(body) {
  const value = Number(
    typeof body === 'number' ? body : /** @type {{ payload?: unknown }} */ (body)?.payload
  );

  return Number.isInteger(value) && value >= 1 ? value : null;
}

/**
 * @param {unknown} body Ranking list: a bare array or `{payload: array}`.
 * @returns {number | null} ELO of the first listed row.
 */
function readRankingElo(body) {
  const rows = Array.isArray(body) ? body : /** @type {{ payload?: unknown }} */ (body)?.payload;
  const row = Array.isArray(rows) ? rows[0] : null;
  const elo = Number(row?.elo ?? row?.faceitElo ?? row?.faceit_elo);

  return Number.isInteger(elo) && elo >= 1 ? elo : null;
}

async function fetchFaceitRanking(path) {
  const response = await fetch(`https://api.faceit.com/ranking/v1/globalranking/cs2/${path}`, {
    method: 'GET',
    credentials: 'omit',
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(FES_BACKEND_FETCH_TIMEOUT_MS),
  });

  if (!response.ok) throw new Error(`FACEIT ranking ${response.status}`);

  return response.json();
}

async function readTopRanking(region, playerId) {
  const cleanRegion = String(region || '');
  const cleanPlayerId = String(playerId || '').toLowerCase();

  if (
    !/^[A-Z]{2,5}$/.test(cleanRegion) ||
    !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(cleanPlayerId)
  )
    throw new Error('Invalid ranking request');
  const key = `${cleanRegion}:${cleanPlayerId}`;
  const stored =
    /** @type {{ key?: string, at?: number, place?: number | null, mark?: number | null } | undefined} */ (
      (await extensionApi.storage.local.get(FES_TOP_RANKING_CACHE_KEY))?.[FES_TOP_RANKING_CACHE_KEY]
    );
  const age = Date.now() - (Number(stored?.at) || 0);

  if (stored?.key === key && age >= 0 && age < FES_TOP_RANKING_TTL_MS)
    return { place: stored.place ?? null, mark: stored.mark ?? null };
  const pendingKey = `faceit-top-ranking:${key}`;

  if (pendingRequests.has(pendingKey)) return pendingRequests.get(pendingKey);
  const request = (async () => {
    // A failed read is cached too (as unknown), so FACEIT sees at most one try per period.
    const place = await fetchFaceitRanking(`${cleanRegion}/${cleanPlayerId}`)
      .then(readRankingPlace)
      .catch(() => null);
    // `position` is zero-based: 999 is the 1000th place (checked live 2026-11-22).
    const mark =
      place !== null && place <= 1000
        ? null
        : await fetchFaceitRanking(`${cleanRegion}?limit=1&position=999`)
            .then(readRankingElo)
            .catch(() => null);

    await extensionApi.storage.local.set({
      [FES_TOP_RANKING_CACHE_KEY]: { key, at: Date.now(), place, mark },
    });

    return { place, mark };
  })().finally(() => pendingRequests.delete(pendingKey));

  pendingRequests.set(pendingKey, request);

  return request;
}

// Room player form and roles (adoption plan M5/M6) and peak ELO (Administrator
// 2026-11-29). FACEIT's public stats APIs are read without cookies, like the ranking above.
// Only reduced values are cached: the match list for 10 min and lifetime totals for 12 h in
// session storage; the peak (12 h; the chip also counts the roster's current ELO, so a rise
// since then still shows) and the rating (6 h) in local storage, because their reads are
// rate-limited and teammates come back after a browser restart; failures for 2 min.
const FES_PLAYER_INSIGHTS_CACHE_KEY = 'fesPlayerInsightsCache';
// Session storage shares its quota with the FACEIT sign-in; the cache keeps at most this many
// entries (about 3.5 KB per player) and drops expired ones on every write.
const FES_PLAYER_INSIGHTS_CACHE_MAX = 200;
// Peak and rating entries are under 100 bytes each.
const FES_PLAYER_INSIGHTS_LONG_CACHE_KEY = 'fesPlayerInsightsLongCache';
// Every statistics read rewrites the key, and local changes reach each FACEIT tab's
// storage listeners, so it stays small (about 50 KB).
const FES_PLAYER_INSIGHTS_LONG_CACHE_MAX = 500;
const FES_PLAYER_INSIGHTS_LONG_KINDS = new Set(['peak', 'rating']);
/**
 * @typedef {object} PlayerInsightsStore
 * @property {'session' | 'local'} area Storage area.
 * @property {string} key Storage key.
 * @property {number} max Entry limit.
 * @property {Promise<Map<string, {at: number, value: unknown}>> | null} cache Loaded cache.
 * @property {unknown} timer Pending persist timer.
 */
/** @type {Record<'session' | 'local', PlayerInsightsStore>} */
const playerInsightsStores = {
  session: {
    area: 'session',
    key: FES_PLAYER_INSIGHTS_CACHE_KEY,
    max: FES_PLAYER_INSIGHTS_CACHE_MAX,
    cache: null,
    timer: null,
  },
  local: {
    area: 'local',
    key: FES_PLAYER_INSIGHTS_LONG_CACHE_KEY,
    max: FES_PLAYER_INSIGHTS_LONG_CACHE_MAX,
    cache: null,
    timer: null,
  },
};
const FES_PLAYER_INSIGHTS_MATCHES_TTL_MS = 10 * 60 * 1000;
const FES_PLAYER_INSIGHTS_TOTALS_TTL_MS = 12 * 60 * 60 * 1000;
const FES_PLAYER_INSIGHTS_FAILED_TTL_MS = 2 * 60 * 1000;
// The rating is a 30-match average: one new match moves it by about a thirtieth.
const FES_PLAYER_INSIGHTS_RATING_TTL_MS = 6 * 60 * 60 * 1000;
const FES_PLAYER_INSIGHTS_MAX_PLAYERS = 10;
const FES_PLAYER_INSIGHTS_MATCHES = 50;
// FACEIT's per-match rating list answers at most 30 matches (limit=50 was refused live).
const FES_PLAYER_INSIGHTS_RATING_MATCHES = 30;
const FES_PLAYER_ID_PATTERN = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
// FACEIT's statistics service (season summary, per-match rating) allows 5 requests per
// 30 s: it answers `RateLimit-Limit: 5;w=30` with `RateLimit-Remaining` and
// `RateLimit-Reset` (seconds; checked live 2026-11-30). At 2 s and at 3 s a room with peak
// and rating on drew 429s and a second wave of chips minutes later, so the reads follow
// those headers: one read per 6 s, and when only FES_FACEIT_STATISTICS_RESERVE remains,
// the queue waits for the reset, leaving that read to FACEIT's own pages. A 429 still
// pauses for its Retry-After (at most 2 min), a 403 challenge for 2 min.
const FES_FACEIT_STATISTICS_SPACING_MS = 6000;
const FES_FACEIT_STATISTICS_RESERVE = 1;
const FES_FACEIT_STATISTICS_MAX_PAUSE_MS = 2 * 60 * 1000;
// A queued read waits out one rate-limit window; a longer pause (429, challenge) fails it
// at once and the room retries later.
const FES_FACEIT_STATISTICS_MAX_WAIT_MS = 31_000;
let faceitStatisticsQueue = Promise.resolve();
let faceitStatisticsNextAt = 0;
// The public stats API (match list, lifetime totals) is paused the same way after a 429
// or 403, so one throttled answer stops the rest of a room instead of repeating it.
let faceitStatsPausedUntil = 0;
// Both pauses outlive a suspended service worker (Chrome stops an idle one after about
// 30 s, well inside a 2 min pause), so they are kept in session storage as well.
const FES_FACEIT_PAUSE_KEY = 'fesFaceitStatisticsPause';
/** @type {Promise<void> | null} */
let faceitPausesRestored = null;
const FES_FACEIT_STATS_CONCURRENCY = 2;
let faceitStatsActive = 0;
/** @type {Array<(value?: unknown) => void>} */
const faceitStatsWaiters = [];
// The room and player ids each FACEIT tab still shows; a queued read for a room the tab
// has left is dropped (fesPlayerInsightsCancel, closed tab, another room) instead of
// spending FACEIT's rate limit.
/** @type {Map<number, {room: string, ids: Set<string>}>} */
const playerInsightsDemand = new Map();
const FES_INSIGHT_CANCELLED = 'fes-insight-cancelled';
const FES_INSIGHT_EMPTY = 'fes-insight-empty';

/**
 * @param {unknown} value Raw FACEIT stats value (string or number).
 * @returns {number | null} Finite number.
 */
function readStatNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);

  return Number.isFinite(number) ? number : null;
}

/**
 * Reduces FACEIT's public match list (`stats/v1/stats/time/users/...`) to display rows.
 * Keys checked live 2026-11-25 against the Data API: i10 result, i6 kills, c2 K/D, c10 ADR.
 *
 * @param {unknown} body Match list response.
 * @returns {{at: number, win: boolean, kills: number | null, kd: number, kr: number | null,
 *   adr: number | null}[]} Rows, newest first.
 */
function readInsightMatches(body) {
  const rows = Array.isArray(body) ? body : [];

  return rows
    .map((row) => {
      const at = readStatNumber(row?.date);
      const result = String(row?.i10 ?? '');
      const kd = readStatNumber(row?.c2);

      if (at === null || (result !== '1' && result !== '0') || kd === null) return null;

      return {
        at,
        win: result === '1',
        kills: readStatNumber(row?.i6),
        kd,
        // c3 is K/R (checked live 2026-11-30: 0.86 next to K/D 1.12, 18 kills).
        kr: readStatNumber(row?.c3),
        adr: readStatNumber(row?.c10),
      };
    })
    .filter((row) => row !== null)
    .sort((a, b) => b.at - a.at)
    .slice(0, FES_PLAYER_INSIGHTS_MATCHES);
}

/**
 * Reduces FACEIT's public lifetime stats to the totals the role rules use. The m-keys are
 * totals over rounds with extended stats, matched live against the Data API names.
 *
 * @param {unknown} body Lifetime stats response.
 * @returns {Record<string, number | null> | null} Totals keyed by role-rule input name.
 */
function readInsightTotals(body) {
  const lifetime = /** @type {{ lifetime?: Record<string, unknown> }} */ (body)?.lifetime;

  if (!lifetime || typeof lifetime !== 'object') return null;
  const keys = {
    rounds: 'm20',
    kills: 'm21',
    entryWins: 'm22',
    entryCount: 'm23',
    sniperKills: 'm24',
    oneV1Wins: 'm25',
    oneV1Count: 'm26',
    oneV2Wins: 'm27',
    oneV2Count: 'm28',
    flashCount: 'm31',
    utilityDamage: 'm32',
  };

  return Object.fromEntries(
    Object.entries(keys).map(([name, key]) => [name, readStatNumber(lifetime[key])])
  );
}

/**
 * Reduces FACEIT's per-season summary (`/api/statistics/v1/cs2/players/{id}/seasons`, the
 * source of the profile's "season high", checked live 2026-11-29) to the all-time CS2 peak:
 * the highest season high of any season. FACEIT renamed `elo_highest` to `eloHighest` while
 * this was built (both seen live 2026-11-29), so both spellings are read.
 *
 * @param {unknown} body Seasons response.
 * @returns {{ peak: number | null } | null} Peak (null for a player without seasons), or
 *   null when the answer is not a season list.
 */
function readInsightPeak(body) {
  const seasons = /** @type {{ payload?: { cs2?: { seasons?: unknown } } }} */ (body)?.payload?.cs2
    ?.seasons;

  if (!Array.isArray(seasons)) return null;
  let peak = null;

  for (const season of seasons) {
    const elo = readStatNumber(season?.eloHighest ?? season?.elo_highest);

    if (Number.isInteger(elo) && elo > 0 && (peak === null || elo > peak)) peak = elo;
  }

  // Seasons without a readable high mean another renamed field, not a player without
  // seasons: an unknown answer, retried soon, instead of 12 h of "max = current ELO".
  return peak === null && seasons.length ? null : { peak };
}

/**
 * Reduces FACEIT's per-match rating list (`/api/statistics/v1/cs2/players/{id}/match-rounds`,
 * the source of the profile's FACEIT Rating, shape checked live 2026-11-30) to the averages
 * over the last 5v5 matches, weighted by rounds played as the profile does.
 *
 * @param {unknown} body Match-rounds response.
 * @returns {{ rating: number | null, rws: number | null, matches: number } | null} Averages
 *   (null fields for a player without rated matches), or null when the answer is not a list.
 */
function readInsightRating(body) {
  const rows = /** @type {{ payload?: { cs2?: { match_rounds?: unknown } } }} */ (body)?.payload
    ?.cs2?.match_rounds;

  if (!Array.isArray(rows)) return null;
  const sums = { rating: 0, ratingRounds: 0, rws: 0, rwsRounds: 0, matches: 0 };

  for (const row of rows.slice(0, FES_PLAYER_INSIGHTS_RATING_MATCHES)) {
    if (row?.game_mode && row.game_mode !== '5v5') continue;
    const rounds = readStatNumber(row?.rounds_played);
    const weight = rounds !== null && rounds > 0 ? rounds : 1;
    const rating = readStatNumber(row?.faceit_rating);
    const rws = readStatNumber(row?.rws);

    // 0 is left out with null: an unrated match, not a real rating.
    if (rating !== null && rating > 0) {
      sums.rating += rating * weight;
      sums.ratingRounds += weight;
      sums.matches += 1;
    }
    if (rws !== null && rws >= 0) {
      sums.rws += rws * weight;
      sums.rwsRounds += weight;
    }
  }

  return {
    rating: sums.ratingRounds ? Number((sums.rating / sums.ratingRounds).toFixed(2)) : null,
    rws: sums.rwsRounds ? Number((sums.rws / sums.rwsRounds).toFixed(1)) : null,
    matches: sums.matches,
  };
}

/**
 * Waits in steps of at most 20 s with a cheap extension API call after each, so a wait for
 * the next rate-limit window (up to 31 s) never lets Chrome stop the idle worker and drop
 * the queued reads with their pending replies.
 *
 * @param {number} ms Time to wait.
 */
async function waitKeepingWorker(ms) {
  for (let left = ms; left > 0; left -= 20_000) {
    await new Promise((resolve) => setTimeout(resolve, Math.min(left, 20_000)));
    chrome.runtime?.getPlatformInfo?.()?.catch?.(() => {});
  }
}

/**
 * Load the FACEIT pauses a previous worker instance kept, once per instance.
 *
 * @returns {Promise<void>} Settles when both pauses are current.
 */
function restoreFaceitPauses() {
  faceitPausesRestored ||= (async () => {
    try {
      /** @type {{statistics?: number, stats?: number} | undefined} */
      const stored = (await extensionApi.storage.session?.get(FES_FACEIT_PAUSE_KEY))?.[
        FES_FACEIT_PAUSE_KEY
      ];
      // A pause never reaches past the longest one (clock changes, corrupt values).
      const bounded = (value) =>
        Math.min(Number(value) || 0, Date.now() + FES_FACEIT_STATISTICS_MAX_PAUSE_MS);

      faceitStatisticsNextAt = Math.max(faceitStatisticsNextAt, bounded(stored?.statistics));
      faceitStatsPausedUntil = Math.max(faceitStatsPausedUntil, bounded(stored?.stats));
    } catch {
      // Without session storage the pauses stay in memory only.
    }
  })();

  return faceitPausesRestored;
}

/** Keep the current FACEIT pauses for the next worker instance. */
function rememberFaceitPauses() {
  try {
    void extensionApi.storage.session
      ?.set({
        [FES_FACEIT_PAUSE_KEY]: {
          statistics: faceitStatisticsNextAt,
          stats: faceitStatsPausedUntil,
        },
      })
      ?.catch?.(() => {});
  } catch {
    // Best effort, like the in-memory pause.
  }
}

/**
 * One read of FACEIT's statistics service, queued behind the others and spaced by
 * FES_FACEIT_STATISTICS_SPACING_MS across every tab.
 *
 * @param {string} path Path under `/api/statistics/v1/cs2/players/`, from validated ids.
 * @param {() => boolean} [wanted] Checked right before the request; false drops the read
 *   with FES_INSIGHT_CANCELLED and leaves the spacing to the next one.
 * @returns {Promise<unknown>} Response body.
 */
function fetchFaceitStatistics(path, wanted = () => true) {
  const read = faceitStatisticsQueue.then(async () => {
    await restoreFaceitPauses();
    const wait = faceitStatisticsNextAt - Date.now();

    if (wait > FES_FACEIT_STATISTICS_MAX_WAIT_MS) throw new Error('FACEIT statistics paused');
    if (wait > 0) await waitKeepingWorker(wait);
    if (!wanted()) throw new Error(FES_INSIGHT_CANCELLED);
    faceitStatisticsNextAt = Date.now() + FES_FACEIT_STATISTICS_SPACING_MS;
    const response = await fetch(`https://www.faceit.com/api/statistics/v1/cs2/players/${path}`, {
      method: 'GET',
      credentials: 'omit',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(FES_BACKEND_FETCH_TIMEOUT_MS),
    });

    // A Cloudflare challenge (403) is not short-lived: more cookieless reads would only
    // add to it on the site the user is browsing, so it pauses for the longest time.
    const remaining = Number(response.headers?.get?.('ratelimit-remaining'));
    const reset = Number(response.headers?.get?.('ratelimit-reset'));
    const spacedUntil = faceitStatisticsNextAt;

    if (
      Number.isFinite(remaining) &&
      remaining <= FES_FACEIT_STATISTICS_RESERVE &&
      Number.isFinite(reset) &&
      reset > 0
    )
      faceitStatisticsNextAt = Math.max(
        faceitStatisticsNextAt,
        Date.now() + Math.min(reset * 1000, FES_FACEIT_STATISTICS_MAX_PAUSE_MS)
      );
    if (response.status === 403)
      faceitStatisticsNextAt = Date.now() + FES_FACEIT_STATISTICS_MAX_PAUSE_MS;
    if (response.status === 429) {
      const seconds = Number(response.headers?.get?.('retry-after'));
      const pause = Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 30_000;

      faceitStatisticsNextAt = Math.max(
        faceitStatisticsNextAt,
        Date.now() + Math.min(pause, FES_FACEIT_STATISTICS_MAX_PAUSE_MS)
      );
    }
    if (faceitStatisticsNextAt !== spacedUntil) rememberFaceitPauses();
    if (!response.ok) throw new Error(`FACEIT statistics ${response.status}`);

    return response.json();
  });

  faceitStatisticsQueue = read.catch(() => {});

  return read;
}

async function fetchFaceitStats(path, wanted = () => true) {
  await restoreFaceitPauses();
  if (!wanted()) throw new Error(FES_INSIGHT_CANCELLED);
  if (Date.now() < faceitStatsPausedUntil) throw new Error('FACEIT stats paused');
  while (faceitStatsActive >= FES_FACEIT_STATS_CONCURRENCY) {
    await new Promise((resolve) => faceitStatsWaiters.push(resolve));
  }
  faceitStatsActive += 1;
  try {
    if (!wanted()) throw new Error(FES_INSIGHT_CANCELLED);
    if (Date.now() < faceitStatsPausedUntil) throw new Error('FACEIT stats paused');
    const response = await fetch(`https://api.faceit.com/stats/v1/stats/${path}`, {
      method: 'GET',
      credentials: 'omit',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(FES_BACKEND_FETCH_TIMEOUT_MS),
    });

    if (response.status === 403)
      faceitStatsPausedUntil = Date.now() + FES_FACEIT_STATISTICS_MAX_PAUSE_MS;
    if (response.status === 429) {
      const seconds = Number(response.headers?.get?.('retry-after'));
      const pause = Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 30_000;

      faceitStatsPausedUntil = Date.now() + Math.min(pause, FES_FACEIT_STATISTICS_MAX_PAUSE_MS);
    }
    if (response.status === 403 || response.status === 429) rememberFaceitPauses();
    if (!response.ok) throw new Error(`FACEIT stats ${response.status}`);

    return response.json();
  } finally {
    faceitStatsActive -= 1;
    faceitStatsWaiters.shift()?.();
  }
}

/**
 * @param {string} kind Cached part (matches, totals, peak, rating).
 * @returns {PlayerInsightsStore} Store that keeps it.
 */
function playerInsightsStore(kind) {
  return FES_PLAYER_INSIGHTS_LONG_KINDS.has(kind)
    ? playerInsightsStores.local
    : playerInsightsStores.session;
}

/**
 * @param {string} [kind] Cached part; peak and rating live in the long local cache.
 * @returns {Promise<Map<string, {at: number, value: unknown}>>} Loaded cache.
 */
function loadPlayerInsightsCache(kind = 'matches') {
  const store = playerInsightsStore(kind);

  store.cache ||= chrome.storage[store.area]
    .get(store.key)
    .then((stored) => {
      const entries = stored?.[store.key];

      return new Map(entries && typeof entries === 'object' ? Object.entries(entries) : []);
    })
    .catch(() => new Map());

  return store.cache;
}

/**
 * Stores one entry, drops expired and oldest entries, and persists the bounded map once
 * the burst of a room's reads is over.
 *
 * @param {Map<string, {at: number, value: unknown}>} cache In-memory cache.
 * @param {string} key Entry key, kind and player id.
 * @param {unknown} value Reduced value, or null for a failed read.
 */
function writePlayerInsightsCache(cache, key, value) {
  const store = playerInsightsStore(key.slice(0, key.indexOf(':')));
  const now = Date.now();

  cache.set(key, { at: now, value });
  for (const [entryKey, entry] of cache)
    if (!(now - entry.at >= 0 && now - entry.at < FES_PLAYER_INSIGHTS_TOTALS_TTL_MS))
      cache.delete(entryKey);
  while (cache.size > store.max) {
    let oldestKey = '';
    let oldestAt = Infinity;

    for (const [entryKey, entry] of cache)
      if (entry.at < oldestAt) {
        oldestKey = entryKey;
        oldestAt = entry.at;
      }
    cache.delete(oldestKey);
  }
  clearTimeout(/** @type {any} */ (store.timer));
  store.timer = setTimeout(() => {
    chrome.storage[store.area].set({ [store.key]: Object.fromEntries(cache) }).catch(() => {});
  }, 1000);
}

/**
 * A cached part that is still fresh, or undefined when it must be read.
 *
 * @param {Map<string, {at: number, value: unknown}>} cache Loaded cache.
 * @param {'matches' | 'totals' | 'peak' | 'rating'} kind Cached part.
 * @param {string} playerId FACEIT player id.
 * @returns {unknown} Cached value (null for a recent failure) or undefined.
 */
function readFreshPlayerInsight(cache, kind, playerId) {
  const stored = cache.get(`${kind}:${playerId}`);
  const age = Date.now() - (Number(stored?.at) || 0);
  let ttl = FES_PLAYER_INSIGHTS_TOTALS_TTL_MS;

  if (kind === 'matches') ttl = FES_PLAYER_INSIGHTS_MATCHES_TTL_MS;
  if (kind === 'rating') ttl = FES_PLAYER_INSIGHTS_RATING_TTL_MS;
  if (stored?.value === null || stored?.value === undefined)
    ttl = FES_PLAYER_INSIGHTS_FAILED_TTL_MS;

  return stored && age >= 0 && age < ttl ? (stored.value ?? null) : undefined;
}

/**
 * Whether some FACEIT tab still shows this player. Reads without a tab (tests, internal
 * callers) are always wanted.
 *
 * @param {string} playerId FACEIT player id.
 * @param {number | undefined} tabId Requesting tab.
 * @returns {boolean} True to keep reading.
 */
function isPlayerInsightWanted(playerId, tabId) {
  if (!Number.isInteger(tabId)) return true;
  for (const { ids } of playerInsightsDemand.values()) if (ids.has(playerId)) return true;

  return false;
}

/**
 * One cached part (matches, peak or rating) for one player.
 *
 * @param {'matches' | 'peak' | 'rating'} kind Which cached part to read.
 * @param {string} playerId FACEIT player id.
 * @param {number} [tabId] Requesting tab; a read the tab no longer needs is dropped.
 * @returns {Promise<unknown>} Reduced value, or null when unknown.
 */
async function readPlayerInsightPart(kind, playerId, tabId) {
  const key = `${kind}:${playerId}`;
  const cache = await loadPlayerInsightsCache(kind);
  const fresh = readFreshPlayerInsight(cache, kind, playerId);

  if (fresh !== undefined) return fresh;
  const pendingKey = `faceit-player-insights:${key}`;

  if (pendingRequests.has(pendingKey)) return pendingRequests.get(pendingKey);
  if (!isPlayerInsightWanted(playerId, tabId)) return null;
  const wanted = () => isPlayerInsightWanted(playerId, tabId);
  const request = (async () => {
    /** @type {() => Promise<unknown>} */
    let read = () =>
      fetchFaceitStats(
        `time/users/${playerId}/games/cs2?page=0&size=${FES_PLAYER_INSIGHTS_MATCHES}`,
        wanted
      ).then((body) => {
        const rows = readInsightMatches(body);

        return rows.length ? rows : null;
      });

    if (kind === 'peak')
      read = () => fetchFaceitStatistics(`${playerId}/seasons`, wanted).then(readInsightPeak);
    if (kind === 'rating')
      read = () =>
        fetchFaceitStatistics(
          `${playerId}/match-rounds?limit=${FES_PLAYER_INSIGHTS_RATING_MATCHES}`,
          wanted
        ).then(readInsightRating);
    let skipNegativeCache = false;
    const attempt = () =>
      read().then((value) => value ?? Promise.reject(new Error(FES_INSIGHT_EMPTY)));
    // A spaced read that failed for a passing reason (network, timeout, 5xx, an answer
    // without the list) goes back into the queue once, about 6 s later, instead of waiting
    // for the room's 2 min retry; 403/429 pauses, 4xx and dropped reads are not repeated.
    const retryable = (error) =>
      FES_PLAYER_INSIGHTS_LONG_KINDS.has(kind) &&
      ![FES_INSIGHT_CANCELLED, 'FACEIT statistics paused'].includes(error?.message) &&
      !/^FACEIT statistics [1-4]\d\d$/.test(String(error?.message));
    const value = await attempt()
      .catch((error) => (retryable(error) ? attempt() : Promise.reject(error)))
      .catch((error) => {
        skipNegativeCache = [
          FES_INSIGHT_CANCELLED,
          'FACEIT stats paused',
          'FACEIT statistics paused',
        ].includes(error?.message);

        return null;
      });

    // A dropped read or local circuit-breaker pause is not a per-player FACEIT failure:
    // nothing is cached, so the next attempt asks again once the pause lifts.
    if (!skipNegativeCache) writePlayerInsightsCache(cache, key, value);

    return value;
  })().finally(() => pendingRequests.delete(pendingKey));

  pendingRequests.set(pendingKey, request);

  return request;
}

/**
 * Lifetime totals of several players in one request of FACEIT's batch endpoint
 * (`stats/v1/stats/users/lifetime?player_ids=…`, checked live 2026-11-30: the same fields as
 * the per-player read, answers keyed by `_id.playerId` in any order).
 *
 * @param {string[]} playerIds Validated lowercase player ids, at most 10.
 * @returns {Promise<Map<string, unknown>>} Reduced totals (null when unknown) by player id.
 */
async function readPlayerInsightTotals(playerIds) {
  const cache = await loadPlayerInsightsCache('totals');
  const result = new Map();
  const missing = [];

  for (const id of playerIds) {
    const fresh = readFreshPlayerInsight(cache, 'totals', id);

    if (fresh === undefined) missing.push(id);
    else result.set(id, fresh);
  }
  if (!missing.length) return result;
  const pendingKey = `faceit-player-insights:totals:${[...missing].sort().join(',')}`;
  let request = pendingRequests.get(pendingKey);

  if (!request) {
    request = (async () => {
      const query = missing.map((id) => `player_ids=${id}`).join('&');
      let paused = false;
      const rows = await fetchFaceitStats(`users/lifetime?game=cs2&${query}`).catch((error) => {
        paused = error?.message === 'FACEIT stats paused';

        return null;
      });
      /** @type {Map<string, unknown>} */
      const read = new Map();

      for (const row of Array.isArray(rows) ? rows : []) {
        const id = String(row?._id?.playerId || '').toLowerCase();

        if (missing.includes(id)) read.set(id, readInsightTotals({ lifetime: row }));
      }
      if (!paused) {
        for (const id of missing)
          writePlayerInsightsCache(cache, `totals:${id}`, read.get(id) ?? null);
      }

      return read;
    })().finally(() => pendingRequests.delete(pendingKey));
    pendingRequests.set(pendingKey, request);
  }
  const read = await request;

  for (const id of missing) result.set(id, read.get(id) ?? null);

  return result;
}

/**
 * Reduced public stats for the players of one room. Lifetime totals come in one batch;
 * match lists go two players at a time after the first (a throttled first answer pauses
 * the rest without a request); season and rating reads are spaced by their own queue.
 *
 * @param {unknown} playerIds FACEIT player ids.
 * @param {{ matches?: boolean, totals?: boolean, peak?: boolean, rating?: boolean }} parts
 *   Which of the match list, lifetime totals, peak ELO and FACEIT Rating to read.
 * @param {number} [tabId] Requesting tab; it is remembered as showing these players.
 * @param {unknown} [roomId] Room the tab shows; another room replaces what the tab asked for,
 *   the same room adds to it (the content asks the spaced parts one player at a time).
 * @returns {Promise<Record<string, { matches: unknown, totals: unknown, peak: unknown,
 *   rating: unknown }>>} Reduced parts keyed by lowercase player id.
 */
async function readPlayerInsights(playerIds, parts, tabId, roomId = '') {
  const ids = Array.isArray(playerIds)
    ? [...new Set(playerIds.map((id) => String(id || '').toLowerCase()))]
    : [];

  if (
    !ids.length ||
    ids.length > FES_PLAYER_INSIGHTS_MAX_PLAYERS ||
    !ids.every((id) => FES_PLAYER_ID_PATTERN.test(id)) ||
    (!parts?.matches && !parts?.totals && !parts?.peak && !parts?.rating)
  )
    throw new Error('Invalid player insights request');
  if (Number.isInteger(tabId)) {
    const room = typeof roomId === 'string' ? roomId.slice(0, 128) : '';
    const current = playerInsightsDemand.get(/** @type {number} */ (tabId));
    const known = current?.room === room ? current.ids : [];

    playerInsightsDemand.set(/** @type {number} */ (tabId), {
      room,
      ids: new Set([...known, ...ids]),
    });
  }
  const totals = parts.totals ? await readPlayerInsightTotals(ids) : new Map();
  /** @type {Record<string, { matches: unknown, totals: unknown, peak: unknown, rating: unknown }>} */
  const result = {};
  const readOne = async (id) => {
    result[id] = {
      matches: parts.matches ? await readPlayerInsightPart('matches', id, tabId) : null,
      totals: totals.get(id) ?? null,
      // The rating first: the peak chip falls back to the roster ELO, the rating has none.
      rating: parts.rating ? await readPlayerInsightPart('rating', id, tabId) : null,
      peak: parts.peak ? await readPlayerInsightPart('peak', id, tabId) : null,
    };
  };
  const queue = ids.slice(1);
  const worker = async () => {
    while (queue.length) await readOne(/** @type {string} */ (queue.shift()));
  };

  await readOne(ids[0]);
  await Promise.all([worker(), worker()]);

  return result;
}

/**
 * Forgets the players a tab showed, so its queued reads are dropped.
 *
 * @param {number | undefined} tabId Tab that left the room or closed.
 */
function cancelPlayerInsights(tabId) {
  if (Number.isInteger(tabId)) playerInsightsDemand.delete(/** @type {number} */ (tabId));
}

// Remote runtime config (M3): kept as the last good server copy. Content scripts
// validate it against the packaged contract (src/shared/runtime-config.js); here only
// the shape and size are checked so a broken or missing section never replaces it.
const FES_RUNTIME_CONFIG_KEY = 'fesRuntimeConfig';
const FES_RUNTIME_CONFIG_CHECKED_KEY = 'fesRuntimeConfigCheckedAt';
const FES_RUNTIME_CONFIG_REFRESH_MS = 15 * 60 * 1000;
const FES_RUNTIME_CONFIG_MAX_BYTES = 8192;

// Called after every successful /extension/config read. The check time is recorded even
// when the server has no (valid) runtime section, so an older API does not cause a fetch
// on every FACEIT page; it is written at most every third of the refresh period.
async function storeRuntimeConfig(config) {
  const runtime = config?.runtime;
  const stored = await extensionApi.storage.local.get([
    FES_RUNTIME_CONFIG_KEY,
    FES_RUNTIME_CONFIG_CHECKED_KEY,
  ]);
  const now = Date.now();
  const updates = {};
  let text = '';

  if (
    now - (Number(stored?.[FES_RUNTIME_CONFIG_CHECKED_KEY]) || 0) >=
    FES_RUNTIME_CONFIG_REFRESH_MS / 3
  )
    updates[FES_RUNTIME_CONFIG_CHECKED_KEY] = now;
  try {
    text = JSON.stringify(runtime ?? null);
  } catch {
    text = '';
  }
  const previous = /** @type {{ value?: unknown } | undefined} */ (
    stored?.[FES_RUNTIME_CONFIG_KEY]
  );

  if (
    runtime &&
    typeof runtime === 'object' &&
    !Array.isArray(runtime) &&
    runtime.schema === 1 &&
    text.length <= FES_RUNTIME_CONFIG_MAX_BYTES &&
    JSON.stringify(previous?.value ?? null) !== text
  )
    updates[FES_RUNTIME_CONFIG_KEY] = { value: JSON.parse(text), storedAt: now };
  if (Object.keys(updates).length) await extensionApi.storage.local.set(updates);
}

let runtimeConfigRefresh = null;

function refreshRuntimeConfig() {
  runtimeConfigRefresh ||= (async () => {
    const stored = await extensionApi.storage.local.get(FES_RUNTIME_CONFIG_CHECKED_KEY);
    const checkedAt = Number(stored?.[FES_RUNTIME_CONFIG_CHECKED_KEY]) || 0;

    if (Date.now() - checkedAt < FES_RUNTIME_CONFIG_REFRESH_MS) return;
    await fetchExtensionConfig();
  })()
    .catch(() => {})
    .finally(() => {
      runtimeConfigRefresh = null;
    });

  return runtimeConfigRefresh;
}

async function fetchExtensionConfig() {
  const data = await fetchBackend('/extension/config');

  await storeRuntimeConfig(data).catch(() => {});
  const enabledMapIds = Array.isArray(data?.lobby?.enabled_maps) ? data.lobby.enabled_maps : [];

  recordExtensionDiagnostic({
    category: 'config',
    status: 'ok',
    count: enabledMapIds.length,
  });

  return data;
}

async function submitExtensionFeedback(payload = {}) {
  const authState = await readFaceitAuthState();
  const authSession = await readFaceitAuthSession();
  const clientId = await getExtensionClientId();
  const message = cleanOptionalString(payload.message, 2000);
  const contact = cleanOptionalString(payload.contact, 256);

  // Контакты без текста — валидное обращение: логи и диагностика едут
  // в админку с тем же payload (Админ, 2026-09-28).
  if (!message && !contact) {
    throw new Error('Опишите проблему или укажите контакты перед отправкой');
  }
  if (!authSession) throw new Error('Подключите FACEIT аккаунт перед отправкой обращения');

  const snapshot = (await hasTechnicalDataConsent())
    ? await readDiagnosticSnapshot()
    : { rows: [], coverage: {} };
  const popup = payload.diagnostics?.popup || {};
  const diagnostics = {
    coverage: snapshot.coverage,
    popup: {
      faceit_auth_status: ['pending', 'connected', 'error', 'disconnected'].includes(
        popup.faceit_auth_status
      )
        ? popup.faceit_auth_status
        : 'unknown',
      map_config_status: ['ok', 'error', 'pending', 'synced', 'ready', 'loading'].includes(
        popup.map_config_status
      )
        ? popup.map_config_status
        : 'unknown',
      enabled_map_count:
        Number.isSafeInteger(popup.enabled_map_count) &&
        popup.enabled_map_count >= 0 &&
        popup.enabled_map_count <= 1000
          ? popup.enabled_map_count
          : 0,
    },
  };
  const logs = snapshot.rows;
  const technicalDataAllowed = await hasTechnicalDataConsent();
  const response = await fetch(new URL('/extension/feedback', FES_ALLOWED_BACKEND).href, {
    signal: AbortSignal.timeout(FES_BACKEND_FETCH_TIMEOUT_MS),
    method: FES_BACKEND_POST_METHOD,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      client_id: clientId,
      auth_session: authSession,
      faceit_player_id: cleanOptionalString(authState.faceit_player_id, 128),
      nickname: cleanOptionalString(authState.nickname, 64),
      contact,
      message,
      ...(technicalDataAllowed ? { browser: getExtensionBrowserLabel(), diagnostics, logs } : {}),
    }),
  });

  if (!response.ok) {
    const text = await response.text();

    throw new Error(`Extension feedback ${response.status}: ${text || response.statusText}`);
  }

  const data = await response.json();

  recordExtensionDiagnostic({
    category: 'feedback',
    status: 'ok',
  });

  return data;
}

/**
 * Read the connected user's own feedback requests and administrator replies.
 *
 * @returns {Promise<{feedback: object[]}>} Own requests, newest first.
 */
async function readExtensionFeedbackHistory() {
  const authSession = await readFaceitAuthSession();

  if (!authSession) throw Object.assign(new Error('auth_required'), { code: 'auth_required' });
  const response = await fetch(new URL('/extension/feedback/history', FES_ALLOWED_BACKEND).href, {
    signal: AbortSignal.timeout(FES_BACKEND_FETCH_TIMEOUT_MS),
    method: FES_BACKEND_POST_METHOD,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: await getExtensionClientId(), auth_session: authSession }),
  });

  if (response.status === 401 || response.status === 410)
    throw Object.assign(new Error('auth_required'), { code: 'auth_required' });
  if (!response.ok)
    throw Object.assign(new Error('feedback_history_unavailable'), {
      code: 'feedback_history_unavailable',
    });
  const data = await response.json();

  return { feedback: Array.isArray(data?.feedback) ? data.feedback.slice(0, 20) : [] };
}

/** @typedef {{instance_id: string, instance_key: string, client_id: string, installed_at: string, welcome_nonce: string, installation_channel?: string, installation_browser?: string, lifecycle_from_install?: boolean}} ReferralInstall */

const FES_REFERRAL_ACTIVITY_INTERVAL_MS = 60_000;
const FES_REFERRAL_REGISTRATION_INTERVAL_MS = 15 * 60_000;
// 463 of 1042 removals in 30 days came within 30 minutes of installing, and 344
// of them kept the empty snapshot taken at install (2026-12-12). A young
// installation refreshes it with activity, once a minute; the server allows
// 120 referral requests per instance an hour.
const FES_REFERRAL_EARLY_SNAPSHOT_WINDOW_MS = 30 * 60_000;
let referralRegistration = null;
let referralActivityReport = null;
/** @type {Promise<ReferralInstall | undefined>} */
let referralInstallIdentityOperation = Promise.resolve(undefined);
const FES_LIFECYCLE_STORAGE_KEY = 'fesLifecycleObservationV1';
let referralLifecycleWrite = Promise.resolve();
/** @typedef {{instance_id:string, version:number, revision:number, observed_at:string, attempted:boolean, tried_on?:boolean, from_install:boolean, status:string}} LifecycleObservation */

async function readReferralLifecycleObservation() {
  const stored = (await extensionApi.storage.local.get(FES_LIFECYCLE_STORAGE_KEY))[
    FES_LIFECYCLE_STORAGE_KEY
  ];
  const value = /** @type {LifecycleObservation | undefined} */ (stored);

  return value?.version === 1 && Number.isSafeInteger(value.revision) && value.revision > 0
    ? value
    : null;
}

// A single latest observation, not a diagnostic log. Never persist credentials.
// Serialization protects local revisions; the server rejects late observations.
// `attempted` and `tried_on` are sticky for the installation; a null status keeps
// the previous one.
async function recordReferralLifecycle(
  status,
  attempted = false,
  generation = null,
  revision = null,
  triedOn = false
) {
  const write = async () => {
    if (generation !== null && generation !== faceitAuthSessionGeneration) return;
    const install = await readReferralInstall();

    if (!install) return;
    const stored = await readReferralLifecycleObservation();
    const previous = stored?.instance_id === install.instance_id ? stored : null;

    if (generation !== null && generation !== faceitAuthSessionGeneration) return;
    // A heartbeat must not replace a newer OAuth outcome in the same generation.
    if (revision !== null && revision !== (previous?.revision || 0)) return;
    await extensionApi.storage.local.set({
      [FES_LIFECYCLE_STORAGE_KEY]: {
        instance_id: install.instance_id,
        version: 1,
        revision: (Number.isSafeInteger(previous?.revision) ? previous.revision : 0) + 1,
        observed_at: new Date().toISOString(),
        attempted: attempted || previous?.attempted === true,
        tried_on: triedOn || previous?.tried_on === true,
        from_install: install.lifecycle_from_install === true,
        status: status ?? previous?.status ?? 'disconnected',
      },
    });
  };
  const pending = referralLifecycleWrite.then(write, write);

  referralLifecycleWrite = pending.catch(() => {});

  return pending;
}

async function reportReferralLifecycle(authSession = null) {
  if (typeof FES_PACKAGE_CHANNEL !== 'undefined' && String(FES_PACKAGE_CHANNEL) === 'firefox_amo')
    return;
  if (!(await hasTechnicalDataConsent())) return;
  const token = authSession === null ? await readFaceitAuthSession() : authSession;

  await referralLifecycleWrite;
  const install = await readReferralInstall();
  const stored = await readReferralLifecycleObservation();

  if (!install || stored?.instance_id !== install.instance_id) return;
  if (install.installation_channel === 'firefox_amo') return;
  if (stored.from_install !== true && stored.status === 'not_attempted') return;
  if (stored.status === 'connected' && !token) return;
  const lifecycle = {
    version: stored.version,
    revision: stored.revision,
    observed_at: stored.observed_at,
    attempted: stored.attempted,
    tried_on: stored.tried_on === true,
    from_install: stored.from_install,
    status: stored.status,
  };

  await ensureReferralRegistration(install);
  // Consent may change while registration is in flight.
  if (!(await hasTechnicalDataConsent())) return;
  await sendReferralRequest('lifecycle', install, {
    lifecycle,
    ...(stored.status === 'connected' ? { auth_session: token } : {}),
  });
}

// A background try-on was shown on the owner's profile without a FACEIT
// connection. Only the sticky flag changes; the login state stays as observed.
async function observeReferralLifecycleTryOn() {
  if (await readFaceitAuthSession()) return;
  await recordReferralLifecycle(null, false, null, null, true);
  await reportReferralLifecycle();
}

async function observeReferralLifecycleActivity() {
  const generation = faceitAuthSessionGeneration;

  await referralLifecycleWrite;
  const install = await readReferralInstall();
  const observation = await readReferralLifecycleObservation();
  const stored = observation?.instance_id === install?.instance_id ? observation : null;
  const authSession = await readFaceitAuthSession();
  let status = stored?.status || 'disconnected';

  if (authSession) status = 'connected';
  else if (status === 'connected') status = 'disconnected';

  await recordReferralLifecycle(status, false, generation, stored?.revision || 0);
  await reportReferralLifecycle();
}

async function readReferralFinalizeProof() {
  if (!(await hasTechnicalDataConsent())) return {};
  await referralInstallIdentityOperation.catch(() => {});
  const install = await readReferralInstall();

  if (!install) return {};
  await ensureReferralRegistration(install).catch(() => {});
  if (!(await hasTechnicalDataConsent())) return {};

  return {
    instance_id: install.instance_id,
    instance_key: install.instance_key,
    lifecycle_from_install: install.lifecycle_from_install === true,
  };
}

async function readReferralInstall() {
  const stored = (await extensionApi.storage.local.get(FES_REFERRAL_STORAGE_KEY))[
    FES_REFERRAL_STORAGE_KEY
  ];

  if (!stored || typeof stored !== 'object') return null;
  const state = /** @type {ReferralInstall} */ (stored);

  if (
    ![state.instance_id, state.client_id, state.welcome_nonce].every(
      (value) => typeof value === 'string' && /^[0-9a-f-]{36}$/i.test(value)
    ) ||
    typeof state.instance_key !== 'string' ||
    !/^[0-9a-f]{64}$/i.test(state.instance_key) ||
    typeof state.installed_at !== 'string' ||
    !Number.isFinite(Date.parse(state.installed_at))
  )
    return null;

  return state;
}

async function initializeReferralInstall(fromInstall) {
  if (!referralInstallOperation) {
    referralInstallOperation = createReferralInstall(fromInstall).finally(() => {
      referralInstallOperation = null;
    });
  }

  return referralInstallOperation;
}

async function createReferralInstall(fromInstall) {
  referralInstallIdentityOperation = persistReferralInstallIdentity(fromInstall);
  const created = await referralInstallIdentityOperation;
  const state = created || (!fromInstall && (await readReferralInstall()));

  if (!state) return;
  if (fromInstall) {
    await recordReferralLifecycle('not_attempted', false, null, 0);
    await extensionApi.tabs.create({
      url: `${FES_PUBLIC_PAGE_ORIGIN}/referrals/welcome?welcome=${state.welcome_nonce}`,
    });
  }
  await ensureReferralRegistration(state);
  if (fromInstall) await reportReferralLifecycle('').catch(() => {});
}

async function persistReferralInstallIdentity(fromInstall) {
  const previous = (await extensionApi.storage.local.get(FES_REFERRAL_STORAGE_KEY))[
    FES_REFERRAL_STORAGE_KEY
  ];

  if (previous !== undefined) return;
  const state = {
    instance_id: crypto.randomUUID(),
    instance_key: Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) =>
      byte.toString(16).padStart(2, '0')
    ).join(''),
    // A legacy development update starts test accounting at adoption time.
    installed_at: new Date().toISOString(),
    installation_channel: FES_PACKAGE_CHANNEL,
    installation_browser: getInstallationBrowser(),
    client_id: await getExtensionClientId(),
    welcome_nonce: crypto.randomUUID(),
    lifecycle_from_install: fromInstall,
  };

  await extensionApi.storage.local.set({ [FES_REFERRAL_STORAGE_KEY]: state });

  return state;
}

async function configureReferralUninstall(state) {
  if (String(FES_PACKAGE_CHANNEL) === 'firefox_amo') {
    await extensionApi.runtime.setUninstallURL('');

    return;
  }
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`uninstall:${state.instance_key}`)
  );
  const token = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0')
  ).join('');

  const { extension_language: language } = await readInterfaceLanguages();

  // The restricted uninstall token stays in the fragment, outside HTTP URLs and access logs.
  // The survey opens in the extension's language.
  await extensionApi.runtime.setUninstallURL(
    `${FES_PUBLIC_PAGE_ORIGIN}/referrals/uninstall?lang=${language}#${state.instance_id}.${token}`
  );
}

// A later language choice also changes the survey language.
extensionApi.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !changes.extensionLanguage) return;
  void readReferralInstall()
    .then((state) => state && configureReferralUninstall(state))
    .catch(() => {});
});

async function ensureReferralRegistration(state, options = {}) {
  const consent = await hasTechnicalDataConsent();
  const version = readReportedExtensionVersion();
  const previous = referralRegistration;
  const now = Date.now();
  const installedAt = Date.parse(state.installed_at);
  const young =
    Number.isFinite(installedAt) &&
    now - installedAt >= 0 &&
    now - installedAt < FES_REFERRAL_EARLY_SNAPSHOT_WINDOW_MS;
  // The snapshot sent at install finds the diagnostic buffer empty. When the
  // first FACEIT event lands inside the 60-second cache and the next one is
  // an hour away (the content heartbeat waits out its interval), removals
  // still carry logs: []. A young installation that was registered with an
  // empty buffer therefore re-registers on the first real event, at most
  // once a minute (2026-12-22 uninstall snapshot delivery plan, step 1).
  const refresh =
    options.forceSnapshot === true &&
    young &&
    previous?.instanceId === state.instance_id &&
    (previous?.snapshotRows ?? 0) === 0 &&
    (previous?.forced !== true ||
      (previous?.completedAt !== 0 &&
        now - previous.completedAt >= FES_REFERRAL_ACTIVITY_INTERVAL_MS));

  if (
    !refresh &&
    previous?.instanceId === state.instance_id &&
    previous.version === version &&
    Date.now() < previous.expiresAt &&
    (!consent || previous.withTechnicalData !== false)
  )
    return previous.promise;

  // The server keeps the snapshot that commits last, so a forced refresh
  // serializes behind the registration it replaces: an older in-flight
  // install must never overwrite the newer snapshot.
  const start =
    refresh && previous
      ? previous.promise.then(
          () => {},
          () => {}
        )
      : Promise.resolve();
  const registration = {
    instanceId: state.instance_id,
    version,
    withTechnicalData: null,
    snapshotRows: null,
    forced: refresh,
    completedAt: 0,
    expiresAt: Infinity,
    promise: start
      .then(() => sendReferralRequest('install', state, {}, registration))
      .then(
        async (withTechnicalData) => {
          registration.completedAt = Date.now();
          await configureReferralUninstall(state).catch(() => {});
          registration.withTechnicalData = withTechnicalData;
          const age = Date.now() - Date.parse(state.installed_at);

          registration.expiresAt =
            Date.now() +
            (age >= 0 && age < FES_REFERRAL_EARLY_SNAPSHOT_WINDOW_MS
              ? FES_REFERRAL_ACTIVITY_INTERVAL_MS
              : FES_REFERRAL_REGISTRATION_INTERVAL_MS);
        },
        (error) => {
          registration.completedAt = Date.now();
          registration.expiresAt = Date.now() + FES_REFERRAL_ACTIVITY_INTERVAL_MS;
          throw error;
        }
      ),
  };

  referralRegistration = registration;

  return registration.promise;
}

const FES_REFERRAL_POPUP_SNAPSHOT_DELAY_MS = 1500;
let referralPopupSnapshotTimer = null;

// Opening the popup on a young installation must refresh the removal
// snapshot too: popup-open and settings-snapshot arrive as separate writes,
// so the send waits for both rows to land. Firefox AMO has no uninstall
// survey and must never raise a consent-free request from opening the popup,
// so the whole trigger stops there and without technical consent.
function scheduleReferralPopupSnapshotRefresh() {
  if (String(FES_PACKAGE_CHANNEL) === 'firefox_amo') return;
  clearTimeout(referralPopupSnapshotTimer);
  referralPopupSnapshotTimer = setTimeout(() => {
    referralPopupSnapshotTimer = null;
    void refreshReferralPopupSnapshot().catch(() => {});
  }, FES_REFERRAL_POPUP_SNAPSHOT_DELAY_MS);
}

async function refreshReferralPopupSnapshot() {
  if (String(FES_PACKAGE_CHANNEL) === 'firefox_amo' || !(await hasTechnicalDataConsent())) return;
  const enabled = await extensionApi.storage.local.get('extensionEnabled');

  if (enabled.extensionEnabled === false) return;
  const state = await readReferralInstall();

  if (!state) return;
  if (Date.now() - Date.parse(state.installed_at) >= FES_REFERRAL_EARLY_SNAPSHOT_WINDOW_MS) return;
  await ensureReferralRegistration(state, { forceSnapshot: true });
}

async function sendReferralRequest(operation, state, extra = {}, sink = null) {
  // Save a small pre-removal snapshot: extension storage is gone after uninstall.
  // Never upload free-form messages/details, cookies, URLs or account/session IDs.
  let metadata = {};
  let snapshotRows = 0;

  if (operation === 'install') {
    // Diagnostic logs are technical data: Firefox AMO sends them only with consent.
    const snapshot = (await hasTechnicalDataConsent())
      ? await readDiagnosticSnapshot(true)
      : { rows: [], coverage: {} };

    snapshotRows = snapshot.rows.length;
    metadata = {
      // Missing legacy provenance stays unknown, even in a newly marked package.
      installation_channel: state.installation_channel || 'unknown',
      installation_browser: state.installation_browser || 'unknown',
      package_channel: FES_PACKAGE_CHANNEL,
      extension_version: readReportedExtensionVersion(),
      browser: getExtensionBrowserLabel(),
      logs: snapshot.rows,
      coverage: snapshot.coverage,
    };
  }
  // Recheck after snapshot collection: permission can be withdrawn while it runs.
  // Registration identifiers support authenticated product requests; optional
  // environment metadata and diagnostics require separate technical consent.
  const withTechnicalData = await hasTechnicalDataConsent();

  if (!withTechnicalData) {
    if (operation === 'activity' || operation === 'lifecycle') return false;
    metadata = {};
  }
  // The registration cache needs to know whether this install actually
  // carried a diagnostic snapshot, so the first real event can force a
  // refresh when it did not.
  if (sink && operation === 'install') sink.snapshotRows = withTechnicalData ? snapshotRows : 0;
  const response = await fetch(`${FES_ALLOWED_BACKEND}/extension/referrals/${operation}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'omit',
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      instance_id: state.instance_id,
      instance_key: state.instance_key,
      client_id: state.client_id,
      installed_at: state.installed_at,
      ...metadata,
      ...extra,
    }),
  });

  if (!response.ok) throw new Error('Referral event rejected');
  const result = await response.json();

  if (result?.ok !== true) throw new Error('Invalid referral response');

  return withTechnicalData;
}

// Profile card: open the own FACEIT profile if needed, screenshot it, let the
// page render the PNG and hand it to the popup to download (an extension
// download, so FACEIT never meets the repeated-download prompt). The popup
// may close meanwhile (a new tab takes focus, a permission prompt), so the run
// lives here and a closed popup's card is downloaded by the fresh profile page.
const PROFILE_CARD_FACEIT_PAGE = /^https:\/\/www\.faceit\.com\//i;
const PROFILE_CARD_PROFILE_PAGE = /^https:\/\/www\.faceit\.com\/[^/]+\/players\/([^/?#]+)/i;
const PROFILE_CARD_FAILED = 'Не удалось создать PNG-визитку';
const PROFILE_CARD_LOADING = 'Профиль ещё загружается, попробуйте ещё раз';
let profileCardRunActive = false;
// A newer click supersedes a run still waiting for the all-sites grant (its
// popup may have closed with the prompt, so no cancel ever arrives).
let profileCardRunGeneration = 0;

function isOwnProfileCardUrl(url, nickname) {
  const match = String(url || '').match(PROFILE_CARD_PROFILE_PAGE);

  try {
    return decodeURIComponent(match?.[1] || '').toLowerCase() === nickname.toLowerCase();
  } catch {
    return false;
  }
}

// A page that never answers (hidden, frozen) must not hold the one-run lock.
function sendProfileCardPhase(tabId, payload) {
  let timer;

  return Promise.race([
    extensionApi.tabs
      .sendMessage(tabId, { type: 'fesProfileCardCapture', ...payload }, { frameId: 0 })
      .catch(() => null),
    new Promise((resolve) => {
      timer = setTimeout(() => resolve(null), 20000);
    }),
  ]).finally(() => clearTimeout(timer));
}

const waitProfileCard = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// The prepared own profile is still the document in front. Not tab.status:
// a frame loading late reports a page that is long shown as loading.
async function isProfileCardTabReady(tabId, nickname) {
  const tab = await extensionApi.tabs.get(tabId).catch(() => null);

  return Boolean(
    tab?.active &&
    isOwnProfileCardUrl(tab.url, nickname) &&
    (await sendProfileCardPhase(tabId, { phase: 'ping' }))?.prepared === true
  );
}

async function waitForProfileCardTab(tabId, nickname, freshPage) {
  const deadline = Date.now() + 30000;
  let settled = !freshPage;

  while (Date.now() < deadline) {
    const tab = await extensionApi.tabs.get(tabId).catch(() => null);

    if (!tab) return { error: PROFILE_CARD_FAILED };
    // The content script answers only once the new document is ready.
    if (isOwnProfileCardUrl(tab.url, nickname)) {
      // A just-loaded profile applies its own background after the page.
      if (!settled) {
        if (await sendProfileCardPhase(tabId, { phase: 'ping' })) {
          settled = true;
          await waitProfileCard(2000);
        } else {
          await waitProfileCard(500);
        }
        continue;
      }
      const prepared = await sendProfileCardPhase(tabId, { phase: 'prepare' });

      if (prepared?.ok) {
        if (String(prepared.nickname || '').toLowerCase() === nickname.toLowerCase()) {
          return { prepared };
        }
        await sendProfileCardPhase(tabId, { phase: 'restore' });
      } else if (prepared?.reason === 'no-contentArea') {
        // Too small a window: waiting will not fix it. Any other answer may
        // still come from the page being left.
        return { error: PROFILE_CARD_FAILED };
      }
    }
    await waitProfileCard(500);
  }

  return { error: PROFILE_CARD_LOADING };
}

// Another site needs the optional all-sites access the popup is asking for.
async function waitForProfileCardAccess(isCancelled) {
  const deadline = Date.now() + 60000;

  while (Date.now() < deadline && !isCancelled()) {
    if (await extensionApi.permissions.contains({ origins: ['<all_urls>'] }).catch(() => false)) {
      return true;
    }
    await waitProfileCard(300);
  }

  return false;
}

async function runProfileCardCapture(message, isCancelled = () => false) {
  const nickname = typeof message.nickname === 'string' ? message.nickname.trim() : '';
  const locale = /^[a-z]{2}(?:-[a-z]{2})?$/i.test(String(message.locale || ''))
    ? message.locale
    : 'en';
  const tab = Number.isInteger(message.tabId)
    ? await extensionApi.tabs.get(message.tabId).catch(() => null)
    : null;

  if (!tab?.id || !nickname || nickname.length > 64)
    return { ok: false, error: PROFILE_CARD_FAILED };
  if (message.needsAllUrls === true && !(await waitForProfileCardAccess(isCancelled))) {
    return {
      ok: false,
      error: 'Без доступа к сайтам визитку можно сделать только со страницы FACEIT',
    };
  }
  if (profileCardRunActive) return { ok: false, error: 'Визитка уже готовится…' };
  profileCardRunActive = true;
  try {
    return await captureOwnProfileCard(tab, nickname, locale);
  } finally {
    profileCardRunActive = false;
  }
}

async function captureOwnProfileCard(tab, nickname, locale) {
  const profileUrl = `https://www.faceit.com/${locale}/players/${encodeURIComponent(nickname)}`;
  let targetId = tab.id;
  let freshPage = false;

  if (!isOwnProfileCardUrl(tab.url, nickname)) {
    if (PROFILE_CARD_FACEIT_PAGE.test(String(tab.url || ''))) {
      await extensionApi.tabs.update(tab.id, { url: profileUrl });
    } else {
      const created = await extensionApi.tabs.create({
        url: profileUrl,
        active: true,
        windowId: tab.windowId,
        index: tab.index + 1,
      });

      targetId = created.id;
    }
    freshPage = true;
  } else if (!(await sendProfileCardPhase(tab.id, { phase: 'ping' }))) {
    // A tab opened before an extension update has no live content script.
    await extensionApi.tabs.reload(tab.id);
    freshPage = true;
  }

  const ready = await waitForProfileCardTab(targetId, nickname, freshPage);

  if (ready.error) return { ok: false, error: ready.error };
  let screenshotUrl = '';

  try {
    // captureVisibleTab shows whatever tab is in front: only ever the own profile.
    if (!(await isProfileCardTabReady(targetId, nickname))) {
      return { ok: false, error: PROFILE_CARD_LOADING };
    }
    const target = await extensionApi.tabs.get(targetId);

    screenshotUrl = await extensionApi.tabs.captureVisibleTab(target.windowId, { format: 'png' });
    if (!(await isProfileCardTabReady(targetId, nickname))) {
      return { ok: false, error: PROFILE_CARD_LOADING };
    }
  } catch (error) {
    if (!/activeTab|all_urls|permission/i.test(String(error?.message || ''))) {
      return { ok: false, error: PROFILE_CARD_FAILED };
    }

    // activeTab comes only from the toolbar icon and may not outlive the page we just opened.
    return {
      ok: false,
      error: freshPage
        ? 'Профиль открыт — откройте расширение значком на панели ещё раз'
        : 'Откройте расширение значком на панели браузера',
    };
  } finally {
    await sendProfileCardPhase(targetId, { phase: 'restore' });
  }

  const rendered = await sendProfileCardPhase(targetId, {
    phase: 'render',
    screenshotUrl,
    rect: ready.prepared.rect,
    viewportWidth: ready.prepared.viewportWidth,
  });

  return /^data:image\/png;base64,/i.test(String(rendered?.pngDataUrl || ''))
    ? // Only a page this run opened may download the card itself: on an older
      // page Chrome would ask about repeated downloads from FACEIT.
      { ok: true, pngDataUrl: rendered.pngDataUrl, fallbackTabId: freshPage ? targetId : null }
    : { ok: false, error: PROFILE_CARD_FAILED };
}

function handleProfileCardPort(port) {
  if (port.name !== 'fesProfileCard') return;
  if (!isDiagnosticPopupSender(port.sender)) {
    port.disconnect();

    return;
  }
  let popupOpen = true;
  let cancelled = false;

  port.onDisconnect.addListener(() => {
    popupOpen = false;
  });
  port.onMessage.addListener((message) => {
    if (message?.type === 'cancel') cancelled = true;
    if (message?.type !== 'run') return;
    const generation = (profileCardRunGeneration += 1);

    runProfileCardCapture(message, () => cancelled || generation !== profileCardRunGeneration)
      .catch(() => ({ ok: false, error: PROFILE_CARD_FAILED, pngDataUrl: '', fallbackTabId: null }))
      .then(async (result) => {
        if (popupOpen) {
          try {
            port.postMessage({ ok: result.ok, error: result.error, pngDataUrl: result.pngDataUrl });

            return;
          } catch {
            // Closed between the check and the post: the page downloads it.
          }
        }
        if (result.ok && Number.isInteger(result.fallbackTabId)) {
          await sendProfileCardPhase(result.fallbackTabId, {
            phase: 'download',
            pngDataUrl: result.pngDataUrl,
            nickname: message.nickname,
          });
        }
      });
  });
}

chrome.runtime.onConnect?.addListener(handleProfileCardPort);

function isReferralWelcomeSender(sender) {
  try {
    const url = new URL(sender?.url || '');

    return (
      sender?.id === chrome.runtime.id &&
      sender.frameId === 0 &&
      Number.isInteger(sender.tab?.id) &&
      // A welcome tab opened by an earlier version still uses the API host.
      (url.origin === FES_PUBLIC_PAGE_ORIGIN || url.origin === FES_ALLOWED_BACKEND) &&
      url.pathname === '/referrals/welcome'
    );
  } catch {
    return false;
  }
}

function isFaceitAuthCallbackSender(sender) {
  try {
    const url = new URL(sender?.url || '');

    return (
      sender?.id === chrome.runtime.id &&
      sender.frameId === 0 &&
      Number.isInteger(sender.tab?.id) &&
      url.origin === FES_ALLOWED_BACKEND &&
      url.pathname === '/extension/auth/faceit/callback'
    );
  } catch {
    return false;
  }
}

async function completeReferralWelcome(message, sender) {
  if (!isReferralWelcomeSender(sender)) throw new Error('Invalid welcome sender');
  const url = new URL(sender.url);
  const state = await readReferralInstall();

  if (!state || url.searchParams.get('welcome') !== state.welcome_nonce)
    throw new Error('Invalid welcome request');
  if (
    message.visit_id !== null &&
    (typeof message.visit_id !== 'string' || !/^[0-9a-f-]{36}$/i.test(message.visit_id))
  )
    throw new Error('Invalid visit');
  await ensureReferralRegistration(state);
  await sendReferralRequest('bind', state, { visit_id: message.visit_id });
}

async function reportReferralActivity(clientId, authSession, operation = 'activity') {
  if (operation === 'activity' && !(await hasTechnicalDataConsent())) return;
  const state = await readReferralInstall();

  if (!state || state.client_id !== clientId) return;
  if (operation === 'connect') {
    await ensureReferralRegistration(state);
    await sendReferralRequest('connect', state, { auth_session: authSession });

    return;
  }

  const now = Date.now();
  const utcDay = new Date(now).toISOString().slice(0, 10);
  const previous = referralActivityReport;

  // Keep activity observations in the server's UTC day buckets.
  if (
    previous?.instanceId === state.instance_id &&
    previous.authSession === authSession &&
    previous.utcDay === utcDay &&
    now < previous.startedAt + FES_REFERRAL_ACTIVITY_INTERVAL_MS
  )
    return previous.promise;

  const report = {
    instanceId: state.instance_id,
    authSession,
    utcDay,
    startedAt: now,
    promise: ensureReferralRegistration(state, { forceSnapshot: true })
      .then(() => sendReferralRequest('activity', state, { auth_session: authSession }))
      .then(async (sent) => {
        await observeReferralLifecycleActivity().catch(() => {});

        return sent;
      })
      .then((sent) => {
        if (!sent && referralActivityReport === report) referralActivityReport = null;
      }),
  };

  referralActivityReport = report;

  return report.promise;
}

async function getExtensionClientId() {
  if (!extensionClientIdOperation) {
    extensionClientIdOperation = initializeExtensionClientId().finally(() => {
      extensionClientIdOperation = null;
    });
  }

  return extensionClientIdOperation;
}

async function initializeExtensionClientId() {
  const stored = await extensionApi.storage.local.get(FES_CLIENT_ID_STORAGE_KEY);
  const existing = cleanOptionalString(stored[FES_CLIENT_ID_STORAGE_KEY], 36);

  if (
    existing &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(existing)
  ) {
    return existing;
  }

  const next = crypto.randomUUID();

  await extensionApi.storage.local.set({ [FES_CLIENT_ID_STORAGE_KEY]: next });

  return next;
}

function cleanOptionalString(value, maxLength) {
  if (typeof value !== 'string') return '';

  const clean = value.trim();

  return clean.length <= maxLength ? clean : '';
}

/**
 * Interface language codes for aggregate statistics: the browser UI language
 * and the extension language in effect (src/shared/extension-language.js:
 * stored choice, else the same browser default as the popup).
 *
 * @returns {Promise<{ ui_language: string, extension_language: string }>} Lower-case codes.
 */
async function readInterfaceLanguages() {
  const code = (value) =>
    String(value || '')
      .toLowerCase()
      .split(/[-_]/)[0];
  const language = globalThis.FES_EXTENSION_LANGUAGE;

  await language?.ready;

  return {
    ui_language: code(extensionApi.i18n?.getUILanguage?.()),
    extension_language: language?.getLanguage() || 'en',
  };
}

function getInstallationBrowser() {
  const name = getExtensionBrowserLabel().split(' ')[0].toLowerCase();

  return ['chrome', 'firefox', 'edge', 'opera'].includes(name) ? name : 'unknown';
}

function getExtensionBrowserLabel() {
  const userAgent = String(globalThis.navigator?.userAgent || '');
  const browsers = [
    ['Edge', /\bEdg\/([\d.]+)/],
    ['Opera', /\bOPR\/([\d.]+)/],
    ['Yandex', /\bYaBrowser\/([\d.]+)/],
    ['Vivaldi', /\bVivaldi\/([\d.]+)/],
    ['Firefox', /\bFirefox\/([\d.]+)/],
    ['Chrome', /\bChrome\/([\d.]+)/],
    ['Chromium', /\bChromium\/([\d.]+)/],
  ];

  for (const [name, pattern] of browsers) {
    const match = userAgent.match(pattern);

    if (match) return `${name} ${match[1]}`;
  }

  return 'Unknown';
}

function cleanOptionalJson(value, maxBytes) {
  if (value === undefined || value === null) return null;

  try {
    const encoded = JSON.stringify(value);

    return encoded && new TextEncoder().encode(encoded).byteLength <= maxBytes ? value : null;
  } catch {
    return null;
  }
}

async function syncOwnProfileCustomization(payload = {}, uploadContext = null) {
  const diagnostic = {
    surface: uploadContext ? 'profile' : 'popup',
    operation: uploadContext ? 'upload' : 'save',
    ...globalThis.FES_BACKGROUND_DIAGNOSTICS?.clean({ correlation_id: payload.diagnostic_id }),
  };
  const authState = await readFaceitAuthState();
  const authRequestId = String(payload.auth_request_id || '').trim();
  const faceitPlayerId = String(authState.faceit_player_id || '').trim();

  if (uploadContext) {
    uploadContext.signal.throwIfAborted();
    if (
      faceitPlayerId !== uploadContext.faceitPlayerId ||
      authState.auth_request_id !== uploadContext.authRequestId
    ) {
      throw new Error('Аккаунт изменился. Выберите файл заново.');
    }
  }

  assertConnectedProfileCustomizationAuth(authState, authRequestId);
  const authSession = await readFaceitAuthSession();
  const snapshot = await readProfileCustomizationCloudSnapshot(faceitPlayerId);
  const marker = snapshot.marker;

  Object.assign(diagnostic, {
    target_profile: faceitPlayerId,
    expected_revision: marker.revision,
    expected_asset_id: snapshot.profile?.asset_id,
  });
  globalThis.FES_BACKGROUND_DIAGNOSTICS?.workerRecord?.('mutation-start', diagnostic);
  const headers = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    Authorization: `Bearer ${authSession}`,
  };

  if (marker.etag) headers['If-Match'] = formatProfileCustomizationHttpEtag(marker.etag);

  if (uploadContext) {
    uploadContext.signal.throwIfAborted();
    const currentAuth = await readFaceitAuthState();

    if (
      currentAuth.faceit_player_id !== uploadContext.faceitPlayerId ||
      currentAuth.auth_request_id !== uploadContext.authRequestId
    ) {
      throw new Error('Аккаунт изменился. Выберите файл заново.');
    }
  }

  const assetDescriptor = buildProfileCustomizationAssetDescriptor(
    payload,
    faceitPlayerId,
    snapshot.profile
  );

  // The validated descriptor now owns this string. Do not retain a second
  // reference through the queued upload while the HTTP request is running.
  const uploadBlob = payload.asset_upload_blob;

  delete payload.asset_data_url;
  delete payload.asset_upload_blob;
  const response = await sendOwnProfileCustomizationMutation(
    new URL('/extension/profile-customizations/me', FES_ALLOWED_BACKEND).href,
    {
      method: 'PUT',
      headers,
      ...(uploadContext ? { signal: uploadContext.signal } : {}),
      body: {
        auth_request_id: authRequestId,
        auth_session: authSession,
        faceit_player_id: faceitPlayerId,
        settings: sanitizeProfileCustomizationSettings(payload.settings),
        asset_descriptor: assetDescriptor,
      },
    },
    faceitPlayerId,
    uploadContext,
    uploadBlob,
    diagnostic
  );

  if (!response.ok) {
    const error = /** @type {Error & { statusCode: number }} */ (
      new Error(formatProfileCustomizationError(response.status, await readJsonError(response)))
    );

    error.statusCode = response.status;
    throw error;
  }

  const data = await response.json();

  if (uploadContext) {
    const currentAuth = await readFaceitAuthState();

    if (
      currentAuth.faceit_player_id !== uploadContext.faceitPlayerId ||
      currentAuth.auth_request_id !== uploadContext.authRequestId
    ) {
      throw new Error('Фон сохранён для предыдущего аккаунта. Обновите профиль.');
    }
  }

  await storeAcceptedProfileCustomizationMutation(data, faceitPlayerId, diagnostic);

  return data;
}

function queueOwnProfileCustomizationSync(payload, uploadContext = null) {
  const operation = (profileCustomizationSelfSyncOperation || Promise.resolve())
    .catch(() => undefined)
    .then(() => syncOwnProfileCustomization(payload, uploadContext))
    .finally(() => {
      if (profileCustomizationSelfSyncOperation === operation) {
        profileCustomizationSelfSyncOperation = null;
      }
    });

  profileCustomizationSelfSyncOperation = operation;

  return operation;
}

function queueOwnProfileLibrarySubmission(payload) {
  if (profileLibrarySubmissionOperation) return profileLibrarySubmissionOperation;
  const operation = (profileCustomizationSelfSyncOperation || Promise.resolve())
    .catch(() => undefined)
    .then(() => runLibraryFlowWithSessionReauth(submitOwnProfileLibraryItem, payload));

  profileCustomizationSelfSyncOperation = operation;
  profileLibrarySubmissionOperation = operation.finally(() => {
    if (profileCustomizationSelfSyncOperation === operation) {
      profileCustomizationSelfSyncOperation = null;
    }
    profileLibrarySubmissionOperation = null;
  });

  return profileLibrarySubmissionOperation;
}

async function reconcilePendingProfileMutation(
  faceitPlayerId,
  authSession,
  allowProcessing = false,
  statusOnly = false
) {
  const key = `fesPendingProfileMutation:${faceitPlayerId}`;
  const pending = (await extensionApi.storage.local.get(key))[key];

  if (!pending) return null;
  if (
    typeof pending !== 'string' ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(pending)
  ) {
    throw Object.assign(new Error('Не удалось прочитать идентификатор предыдущего сохранения.'), {
      diagnosticCode: 'profile_mutation_id_invalid',
    });
  }
  const asyncJob = (await extensionApi.storage.local.get(`${key}:async`))[`${key}:async`] === true;

  // Recheck after storage awaits: a save can start while status is reading its
  // marker. The owning operation alone polls; status must never fence its PUT or
  // consume its terminal receipt. With no owner after worker restart, recover.
  if (statusOnly && (profileCustomizationSelfSyncOperation || activeProfileBackgroundUpload)) {
    return { outcome: 'processing' };
  }
  const response = await fetch(
    new URL(
      asyncJob
        ? `/extension/profile-customizations/jobs/${encodeURIComponent(pending)}`
        : `/extension/profile-customizations/mutations/${encodeURIComponent(pending)}/reconcile`,
      FES_ALLOWED_BACKEND
    ).href,
    {
      method: asyncJob ? 'GET' : 'POST',
      headers: { Authorization: `Bearer ${authSession}` },
      signal: AbortSignal.timeout(15_000),
      cache: 'no-store',
    }
  );

  if (!response.ok) {
    // Continue only the existing bounded, read-only job poll after a transient
    // gateway failure. Never replay the profile mutation or its reconcile POST.
    if (asyncJob && allowProcessing && [502, 503, 504].includes(response.status)) {
      return { outcome: 'processing' };
    }
    throw Object.assign(new Error('Результат предыдущего сохранения пока неизвестен.'), {
      diagnosticCode: 'mutation_outcome_unknown',
      // Not statusCode: the popup reads that one as an expired session on 401/410.
      diagnosticHttpStatus: response.status,
    });
  }
  const receipt = await response.json();

  if (allowProcessing && receipt?.outcome === 'processing') return receipt;
  if (!['succeeded', 'rejected'].includes(receipt?.outcome)) {
    throw Object.assign(
      new Error('Предыдущее сохранение ещё не завершено. Проверьте статус позже.'),
      { diagnosticCode: 'profile_mutation_pending' }
    );
  }
  if (receipt.outcome === 'succeeded') {
    if (!receipt.response?.profile && !receipt.response?.library_item) {
      throw Object.assign(new Error('Сервис вернул неполный результат сохранения.'), {
        diagnosticCode: 'invalid_response',
      });
    }
    const auth = await readFaceitAuthState();

    if (receipt.response.profile && auth.faceit_player_id === faceitPlayerId) {
      const current = await readProfileCustomizationCloudSnapshot(faceitPlayerId);

      // Another device can advance the profile after this receipt was committed.
      // A terminal receipt remains conclusive, but must not roll state backwards.
      if (Number(current.marker?.revision || 0) <= Number(receipt.response.profile.revision || 0)) {
        await storeAcceptedProfileCustomizationMutation(receipt.response, faceitPlayerId);
      }
    }
  }
  await extensionApi.storage.local.remove(key);
  await extensionApi.storage.local.remove(`${key}:async`);

  return receipt;
}

async function sendOwnProfileCustomizationMutation(
  url,
  options,
  faceitPlayerId,
  uploadContext,
  uploadBlob = null,
  diagnostic = {}
) {
  const authSession = await readFaceitAuthSession();
  const previous = await reconcilePendingProfileMutation(faceitPlayerId, authSession).catch(() => {
    if (uploadContext) uploadContext.mutationOutcomeKnown = false;
    throw Object.assign(new Error('Результат предыдущего сохранения пока неизвестен.'), {
      mutationOutcomeKnown: false,
    });
  });

  if (previous) {
    throw new Error(
      previous.outcome === 'succeeded'
        ? 'Предыдущее сохранение подтверждено. Профиль обновлён; новое сохранение требует нового нажатия.'
        : 'Предыдущее сохранение отклонено. Повторите сохранение.'
    );
  }
  const mutationId = crypto.randomUUID();
  const key = `fesPendingProfileMutation:${faceitPlayerId}`;
  const metadata = JSON.stringify({ ...options.body, mutation_id: mutationId });
  let body;

  if (uploadBlob instanceof Blob) {
    const encoded = new TextEncoder().encode(metadata);

    if (encoded.byteLength > 64 * 1024) throw new Error('Метаданные загрузки слишком велики.');
    const prefix = new Uint8Array(4);

    new DataView(prefix.buffer).setUint32(0, encoded.byteLength);
    body = new Blob([prefix, encoded, uploadBlob], { type: 'application/x-faceit-profile-upload' });
    options.headers = { ...options.headers, 'Content-Type': body.type };
    uploadBlob = null;
  } else {
    body = metadata;
  }

  if (options.body?.asset_descriptor) {
    delete options.body.asset_descriptor.data_url;
    delete options.body.asset_descriptor.dataUrl;
  }
  options.body = null;
  if (options.method === 'PUT') options.headers = { ...options.headers, Prefer: 'respond-async' };

  options.signal?.throwIfAborted();
  await extensionApi.storage.local.remove(`${key}:async`);
  await extensionApi.storage.local.set({ [key]: mutationId });
  if (uploadContext) uploadContext.mutationOutcomeKnown = false;
  let refusal = null;
  let diagnosticHttpStatus = 0;

  try {
    const response = await fetch(url, {
      ...options,
      body,
      signal: options.signal || AbortSignal.timeout(FES_BACKEND_FETCH_TIMEOUT_MS),
    });

    diagnosticHttpStatus = response.status;

    // Only a complete success or an explicit pre-write API refusal establishes
    // the outcome. Proxy errors and response-body failures require the receipt.
    const data = await response.json();

    if (
      response.status === 202 &&
      data?.status &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        data.job_id || ''
      )
    ) {
      // The server can coalesce equal bytes onto an earlier canonical mutation.
      await extensionApi.storage.local.set({ [key]: data.job_id, [`${key}:async`]: true });
      uploadContext?.onProcessing?.();
      // Bounded video preparation (120 s, 180 s for a 60-second admin/media
      // selection), main encode (up to 120 s), derivatives and receipt
      // transport share this wait. An expired wait never replays a PUT.
      const deadline = Date.now() + 420_000;

      while (Date.now() < deadline) {
        options.signal?.throwIfAborted();
        const receipt = await reconcilePendingProfileMutation(faceitPlayerId, authSession, true);

        if (receipt?.outcome === 'succeeded') {
          if (uploadContext) uploadContext.mutationOutcomeKnown = true;

          return { ok: true, status: 200, json: async () => receipt.response };
        }
        if (receipt?.outcome === 'rejected') {
          if (uploadContext) uploadContext.mutationOutcomeKnown = true;

          return {
            ok: false,
            status: 422,
            json: async () => ({
              error: receipt.error || 'profile_background_job_interrupted',
              message: receipt.message || 'Сохранение прервано. Повторите загрузку.',
              mutation_outcome_known: true,
            }),
          };
        }
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
      throw new Error('Фон ещё обрабатывается. Проверьте статус профиля позже.');
    }

    // Legacy structured authentication refusals are emitted before any write.
    const knownRefusal =
      data?.mutation_outcome_known === true ||
      (!response.ok && [401, 410].includes(response.status) && data?.reconnect_required === true);
    let diagnosticOutcome = 'unknown';

    if (response.ok && (data?.profile || data?.library_item)) diagnosticOutcome = 'accepted';
    if (!response.ok && knownRefusal) diagnosticOutcome = 'rejected';
    globalThis.FES_BACKGROUND_DIAGNOSTICS?.workerRecord?.('server-response', {
      ...diagnostic,
      http_status: response.status,
      conflict: response.status === 412,
      error_code: data?.error,
      accepted_asset_id: data?.profile?.asset_id,
      accepted_revision: data?.revision ?? data?.profile?.revision,
      outcome: diagnosticOutcome,
    });

    if (!response.ok) refusal = { ok: false, status: response.status, json: async () => data };

    if ((response.ok && (data?.profile || data?.library_item)) || knownRefusal) {
      await extensionApi.storage.local.remove(key);
      if (uploadContext) uploadContext.mutationOutcomeKnown = true;
    } else {
      throw new Error('Сервис не подтвердил сохранение.');
    }

    return { ok: response.ok, status: response.status, json: async () => data };
  } catch (error) {
    globalThis.FES_BACKGROUND_DIAGNOSTICS?.workerRecord?.('mutation-outcome', {
      ...diagnostic,
      outcome: 'unknown',
      reason: 'transport',
      http_status: diagnosticHttpStatus,
      conflict: diagnosticHttpStatus === 412,
    });
    error.mutationOutcomeKnown = false;
    try {
      const receipt = await reconcilePendingProfileMutation(faceitPlayerId, authSession);

      if (receipt) {
        globalThis.FES_BACKGROUND_DIAGNOSTICS?.workerRecord?.('mutation-receipt', {
          ...diagnostic,
          reason: 'reconciled',
          outcome: receipt.outcome === 'succeeded' ? 'accepted' : 'rejected',
          accepted_asset_id: receipt.response?.profile?.asset_id,
          accepted_revision: receipt.response?.revision ?? receipt.response?.profile?.revision,
        });
        if (uploadContext) uploadContext.mutationOutcomeKnown = true;
        if (receipt.outcome === 'succeeded') {
          return { ok: true, status: 200, json: async () => receipt.response };
        }
        error.message = 'Сохранение отклонено. Повторите сохранение.';
        error.mutationOutcomeKnown = true;
        if (refusal) return refusal;
      }
    } catch {
      // Leave the durable marker intact, including across worker restart.
    }
    throw error;
  }
}

// A single bounded upload lives only for this port. Worker restart or navigation
// discards partial bytes. After commit, a lost reply requires status inspection,
// since aborting the client fetch cannot undo an accepted server mutation.
function handleProfileBackgroundUploadPort(port) {
  if (port.name !== 'fesProfileBackgroundUpload') return;
  // sender.url stays at the content script's initial URL after SPA navigation.
  // sender.tab.url is Chrome's top-frame URL snapshot when this port connects.
  // The upload belongs to the authenticated account, not the viewed page.
  const pageUrl = port.sender?.tab?.url;

  if (
    !isFaceitSender(port.sender) ||
    port.sender.frameId !== 0 ||
    !Number.isInteger(port.sender.tab?.id) ||
    !isFaceitTabUrl(pageUrl)
  ) {
    port.disconnect();

    return;
  }

  const controller = new AbortController();
  let closed = false;
  let starting = false;
  let committing = false;
  let upload = null;
  let deadline = setTimeout(() => fail('Загрузка заняла слишком много времени.'), 300_000);

  function close() {
    if (closed) return;
    closed = true;
    clearTimeout(deadline);
    controller.abort();
    if (activeProfileBackgroundUpload === port) activeProfileBackgroundUpload = null;
    if (upload) upload.chunks.length = 0;
    upload = null;
  }

  function fail(
    error,
    status = 0,
    known = !committing || upload?.context.mutationOutcomeKnown === true
  ) {
    if (closed) return;
    try {
      port.postMessage({ ok: false, type: 'error', error, status, mutationOutcomeKnown: known });
    } finally {
      close();
      port.disconnect();
    }
  }

  async function receive(message) {
    if (closed) return;
    if (message?.type === 'cancel') {
      close();
      port.disconnect();

      return;
    }
    if (message?.type === 'start') {
      if (upload || starting || committing || activeProfileBackgroundUpload) {
        throw new Error('Другая загрузка уже выполняется.');
      }
      const mime = message.mime_type;

      if (
        !['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4'].includes(mime) ||
        !Number.isInteger(message.byte_size) ||
        message.byte_size < 1 ||
        message.byte_size > FES_PROFILE_UPLOAD_MAX_BYTES ||
        !message.payload ||
        typeof message.payload !== 'object' ||
        Array.isArray(message.payload) ||
        !cleanOptionalJson(message.payload, 8192)
      ) {
        throw new Error('Некорректный файл или превышен лимит 100 МБ.');
      }
      starting = true;
      activeProfileBackgroundUpload = port;
      const auth = await readFaceitAuthState();

      if (closed) return;
      assertConnectedProfileCustomizationAuth(auth, message.payload.auth_request_id);
      upload = {
        mime,
        size: message.byte_size,
        received: 0,
        chunks: [],
        payload: {
          diagnostic_id: globalThis.FES_BACKGROUND_DIAGNOSTICS?.clean({
            correlation_id: message.diagnostic_id,
          }).correlation_id,
          auth_request_id: auth.auth_request_id,
          settings: sanitizeProfileCustomizationSettings(message.payload.settings),
          ...(message.payload.start_ms !== undefined ? { start_ms: message.payload.start_ms } : {}),
          ...(message.payload.duration_ms !== undefined
            ? { duration_ms: message.payload.duration_ms }
            : {}),
          // Admin/media chose to drop the video's audio track.
          ...(message.payload.keep_audio === false ? { keep_audio: false } : {}),
        },
        context: {
          faceitPlayerId: auth.faceit_player_id,
          authRequestId: auth.auth_request_id,
          signal: controller.signal,
          mutationOutcomeKnown: true,
          onProcessing: () => {
            if (closed) return;
            // The server's processing budget starts after upload admission.
            // Time spent transferring bytes must not consume its 420-second wait.
            clearTimeout(deadline);
            deadline = setTimeout(() => fail('Обработка заняла слишком много времени.'), 480_000);
            port.postMessage({ ok: true, type: 'processing' });
          },
        },
      };
      starting = false;
      port.postMessage({ ok: true, type: 'ready', chunk_bytes: FES_PROFILE_UPLOAD_CHUNK_BYTES });

      return;
    }
    // Clients ping during an owned commit only to keep this worker alive until
    // the PUT returns; receipt polling supplies progress after 202.
    if (message?.type === 'ping' && upload && committing) return;
    if (message?.type === 'commit' && committing) return;
    if (!upload || starting || committing) throw new Error('Сначала выберите файл.');
    if (message?.type === 'chunk') {
      const expectedBytes = Math.min(FES_PROFILE_UPLOAD_CHUNK_BYTES, upload.size - upload.received);
      const encodedLength = 4 * Math.ceil(expectedBytes / 3);

      if (
        expectedBytes <= 0 ||
        message.index !== upload.chunks.length ||
        typeof message.data !== 'string' ||
        message.data.length !== encodedLength ||
        !/^[A-Za-z0-9+/]+={0,2}$/.test(message.data)
      ) {
        throw new Error('Повреждён фрагмент файла. Выберите файл заново.');
      }
      const decoded = atob(message.data);

      if (decoded.length !== expectedBytes || btoa(decoded) !== message.data) {
        throw new Error('Повреждён фрагмент файла. Выберите файл заново.');
      }
      const bytes = new Uint8Array(decoded.length);

      for (let index = 0; index < decoded.length; index++) bytes[index] = decoded.charCodeAt(index);
      upload.chunks.push(bytes);
      upload.received += expectedBytes;
      port.postMessage({ ok: true, type: 'chunk', index: message.index });

      return;
    }
    if (message?.type === 'commit') {
      if (upload.received !== upload.size) throw new Error('Файл получен не полностью.');
      committing = true;
      const payload = {
        ...upload.payload,
        asset_upload_blob: new Blob(upload.chunks, { type: upload.mime }),
      };

      upload.chunks.length = 0;
      const data = await queueOwnProfileCustomizationSync(payload, upload.context);

      if (!closed) {
        port.postMessage({ ok: true, type: 'complete', data });
        close();
        port.disconnect();
      }

      return;
    }
    throw new Error('Неизвестная операция загрузки.');
  }

  port.onDisconnect.addListener(close);
  port.onMessage.addListener((message) => {
    void receive(message).catch((error) =>
      fail(
        error.message || 'Ошибка загрузки',
        error.statusCode,
        error.mutationOutcomeKnown === true ||
          !committing ||
          upload?.context.mutationOutcomeKnown === true
      )
    );
  });
}

// --- Библиотека фонов: клиентские операции (Админ, 2026-08-29) ---

async function readProfileLibraryAuthContext(payload = {}, options = {}) {
  const authState = await readFaceitAuthState();

  // auth_request_id из поп-апа может протухнуть после любого цикла входа —
  // отсюда росло «зайдите заново чтобы загрузить фон» (Админ, 2026-09-01).
  // Реальный кредит — сессия в теле; id берём из живого состояния.
  void payload;
  void options;
  const authRequestId = String(authState.auth_request_id || '').trim();
  const faceitPlayerId = String(authState.faceit_player_id || '').trim();

  try {
    assertConnectedProfileCustomizationAuth(authState, authRequestId);
  } catch (error) {
    // Нет подключённого аккаунта = нужен ре-логин. Раньше клиентский отказ
    // нёс status 0 и самолечение копирования на него не срабатывало
    // (прод-логи 2026-08-31: клики без сессии не доходили до 401).
    error.statusCode = 401;
    error.profileLibraryAuthFailureSource = 'local';

    throw error;
  }
  const authSession = await readFaceitAuthSession();

  if (!authSession) {
    const error =
      /** @type {Error & { statusCode: number, profileLibraryAuthFailureSource: string }} */ (
        new Error('Подключите FACEIT аккаунт снова')
      );

    error.statusCode = 401;
    error.profileLibraryAuthFailureSource = 'local';
    throw error;
  }

  return { authRequestId, faceitPlayerId, authSession };
}

async function submitOwnProfileLibraryItem(payload = {}) {
  const context = await readProfileLibraryAuthContext(payload);
  const snapshot = await readProfileCustomizationCloudSnapshot(context.faceitPlayerId);

  if (
    (await extensionApi.storage.local.get(`fesPendingProfileMutation:${context.faceitPlayerId}`))[
      `fesPendingProfileMutation:${context.faceitPlayerId}`
    ]
  ) {
    const receipt = await reconcilePendingProfileMutation(
      context.faceitPlayerId,
      context.authSession
    );

    throw new Error(
      receipt?.outcome === 'succeeded'
        ? 'Предыдущая операция подтверждена. Новая отправка требует нового нажатия.'
        : 'Предыдущая операция отклонена. Повторите отправку.'
    );
  }
  // Маркер даёт etag; ТЕКУЩИЙ фон читаем явно из канонического /me —
  // статус-снапшот профиля не несёт.
  const meResponse = await fetch(
    new URL('/extension/profile-customizations/me', FES_ALLOWED_BACKEND).href,
    {
      signal: AbortSignal.timeout(FES_BACKEND_FETCH_TIMEOUT_MS),
      headers: { Accept: 'application/json', Authorization: `Bearer ${context.authSession}` },
    }
  );

  if (!meResponse.ok) {
    const error = /** @type {Error & { statusCode: number }} */ (
      new Error(formatProfileCustomizationError(meResponse.status, await readJsonError(meResponse)))
    );

    error.statusCode = meResponse.status;
    throw error;
  }
  const meData = await meResponse.json();
  const currentProfile = meData?.customization || meData?.profile || snapshot.profile;

  if (!currentProfile?.asset_url && !currentProfile?.asset_descriptor?.asset_url) {
    throw new Error('Сначала загрузите фон профиля');
  }
  const headers = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    Authorization: `Bearer ${context.authSession}`,
  };

  if (snapshot.marker.etag) {
    headers['If-Match'] = formatProfileCustomizationHttpEtag(snapshot.marker.etag);
  }
  const response = await sendOwnProfileCustomizationMutation(
    new URL('/extension/profile-library/submissions', FES_ALLOWED_BACKEND).href,
    {
      method: 'POST',
      headers,
      body: {
        auth_request_id: context.authRequestId,
        faceit_player_id: context.faceitPlayerId,
        // Сессия в теле — как у copy/tag-requests/preferences: без неё
        // сервер валидирует auth_request_id (TTL 10 минут) и через полчаса
        // после входа публикация ловит 410 auth_expired — «Подключите
        // FACEIT аккаунт заново» (Админ, 2026-09-05).
        auth_session: context.authSession,
        client_id: await getExtensionClientId(),
        settings: sanitizeProfileLibrarySettings(currentProfile.settings),
        asset_descriptor: buildProfileCustomizationAssetDescriptor(
          {},
          context.faceitPlayerId,
          currentProfile
        ),
        title: String(payload.title || '').trim(),
        category: payload.category || 'other',
        tags: Array.isArray(payload.tags) ? payload.tags : [],
        // Name of the background's audio track; the API keeps it only for media with sound.
        ...(typeof payload.sound_title === 'string'
          ? { sound_title: payload.sound_title.trim().slice(0, 80) }
          : {}),
      },
    },
    context.faceitPlayerId,
    null
  );

  if (!response.ok) {
    const error = /** @type {Error & { statusCode: number }} */ (
      new Error(formatProfileCustomizationError(response.status, await readJsonError(response)))
    );

    error.statusCode = response.status;
    throw error;
  }

  return response.json();
}

async function requestProfileLibraryTag(payload = {}) {
  const context = await readProfileLibraryAuthContext(payload);
  const response = await fetch(
    new URL('/extension/profile-library/tag-requests', FES_ALLOWED_BACKEND).href,
    {
      signal: AbortSignal.timeout(FES_BACKEND_FETCH_TIMEOUT_MS),
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${context.authSession}`,
      },
      body: JSON.stringify({
        auth_request_id: context.authRequestId,
        faceit_player_id: context.faceitPlayerId,
        // Сессия в теле: Bearer-канал мёртв на проде (как у copy/own-list).
        auth_session: context.authSession,
        client_id: await getExtensionClientId(),
        tag: String(payload.tag || '')
          .trim()
          .toLowerCase(),
      }),
    }
  );

  if (!response.ok) {
    const error = /** @type {Error & { statusCode: number }} */ (
      new Error(formatProfileCustomizationError(response.status, await readJsonError(response)))
    );

    error.statusCode = response.status;
    throw error;
  }

  return response.json();
}

async function setProfileLibraryCopyAllowed(payload = {}) {
  const context = await readProfileLibraryAuthContext(payload);
  const response = await fetch(
    new URL('/extension/profile-library/preferences', FES_ALLOWED_BACKEND).href,
    {
      signal: AbortSignal.timeout(FES_BACKEND_FETCH_TIMEOUT_MS),
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${context.authSession}`,
      },
      body: JSON.stringify({
        auth_request_id: context.authRequestId,
        faceit_player_id: context.faceitPlayerId,
        auth_session: context.authSession,
        client_id: await getExtensionClientId(),
        allow_copy: payload.allow_copy === true,
      }),
    }
  );

  if (!response.ok) {
    const error = /** @type {Error & { statusCode: number }} */ (
      new Error(formatProfileCustomizationError(response.status, await readJsonError(response)))
    );

    error.statusCode = response.status;
    throw error;
  }

  return response.json();
}

// Свой шрифт профиля: файл уходит на сервер один раз, в настройки попадает
// только ссылка на него (хеш содержимого и формат).
async function uploadProfileFont(payload = {}) {
  const fontBase64 = String(payload.font_base64 || '');

  // 2 МиБ в Base64; сервер проверяет размер и сигнатуру ещё раз.
  if (!fontBase64 || fontBase64.length > 2796204) {
    throw new Error('Шрифт должен быть не больше 2 МБ');
  }
  const context = await readProfileLibraryAuthContext(payload);
  const response = await fetch(new URL('/extension/profile-fonts', FES_ALLOWED_BACKEND).href, {
    signal: AbortSignal.timeout(FES_BACKEND_FETCH_TIMEOUT_MS),
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${context.authSession}`,
    },
    body: JSON.stringify({
      auth_request_id: context.authRequestId,
      faceit_player_id: context.faceitPlayerId,
      auth_session: context.authSession,
      client_id: await getExtensionClientId(),
      font_base64: fontBase64,
    }),
  });

  if (!response.ok) {
    const payloadError = await readJsonError(response);
    const fontErrors = {
      profile_font_too_large: 'Шрифт должен быть не больше 2 МБ',
      profile_font_unsupported: 'Нужен файл шрифта WOFF2, WOFF, TTF или OTF',
      profile_font_rate_limited: 'Слишком много загрузок шрифта. Попробуйте через час',
    };
    const error = /** @type {Error & { statusCode: number }} */ (
      new Error(
        fontErrors[String(payloadError?.error || '')] ||
          formatProfileCustomizationError(response.status, payloadError)
      )
    );

    error.statusCode = response.status;
    throw error;
  }

  return response.json();
}

// Библиотечные операции не требуют ручного перелогина: при 401 тихо
// перезаходим через куки и повторяем ОДИН раз. Личность контролируем:
// если после перезахода аккаунт ДРУГОЙ — честная ошибка, не молчаливая
// подмена (Админ, 2026-09-01: «убери постоянное требование перелогина»).
async function runLibraryFlowWithSessionReauth(run, payload = {}) {
  const generation = faceitAuthSessionGeneration;
  const before = await readFaceitAuthState().catch(() => null);
  const beforeNickname = String(before?.nickname || '').trim();

  try {
    return await run(payload);
  } catch (error) {
    if (![401, 410].includes(Number(error?.statusCode))) throw error;
    if (error?.profileLibraryAuthFailureSource === 'local') throw error;
    // A request started under an older login must not clear a newer one.
    const current = await readFaceitAuthState();

    if (
      generation !== faceitAuthSessionGeneration ||
      current.status === 'pending' ||
      current.auth_request_id !== before?.auth_request_id
    )
      throw error;

    const healed = await silentFaceitReauth().catch(() => false);

    if (!healed) throw error;

    const after = await readFaceitAuthState().catch(() => null);
    const afterNickname = String(after?.nickname || '').trim();

    if (
      healed.generation !== faceitAuthSessionGeneration ||
      after?.status !== 'connected' ||
      after.auth_request_id !== healed.authRequestId
    )
      throw error;

    if (beforeNickname && afterNickname && beforeNickname !== afterNickname) {
      await clearFaceitAuthSession().catch(() => {});
      const swapped = Object.assign(
        new Error(
          `Сессия FACEIT переключилась на ${afterNickname} — повторите под нужным аккаунтом`
        ),
        { statusCode: 401 }
      );

      throw swapped;
    }

    return run(payload);
  }
}

let silentFaceitReauthPromise = null;

async function waitForFaceitAuthConnected(timeoutMs, authRequestId, generation) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    try {
      const state = await readFaceitAuthState();

      if (generation !== faceitAuthSessionGeneration || state.auth_request_id !== authRequestId)
        return false;
      if (state.status === 'connected' && (await readFaceitAuthSession())) {
        return generation === faceitAuthSessionGeneration ? { authRequestId, generation } : false;
      }
    } catch {
      // Читается с трудом (холодный SW) — просто ждём дальше.
    }
  }

  return false;
}

// Тихий ре-логин: FACEIT-куки в браузере проводят start→callback за секунды
// без участия человека. Один общий инстанс на все конкурирующие клики.
function silentFaceitReauth() {
  if (!silentFaceitReauthPromise) {
    silentFaceitReauthPromise = (async () => {
      const starting = startFaceitAuth();
      const generation = faceitAuthSessionGeneration;
      const state = await starting;

      return waitForFaceitAuthConnected(25_000, state.auth_request_id, generation);
    })().finally(() => {
      silentFaceitReauthPromise = null;
    });
  }

  return silentFaceitReauthPromise;
}

// Копирование самолечится ТОЛЬКО без личности: тихий ре-логин входит в аккаунт
// из куков сайта и молча СМЕНИЛ бы подключённый аккаунт (Rakuzan_cs → gr0wlee,
// Админ 2026-08-31: «выкидывает из профиля»). Если личность была — честная
// ошибка и ручной вход, без автосмены.
async function runProfileCopyWithSelfHeal(payload = {}) {
  const generation = faceitAuthSessionGeneration;
  const identityBefore = await readFaceitAuthState().catch(() => null);
  const hadIdentity = Boolean(identityBefore?.faceit_player_id || identityBefore?.nickname);

  try {
    return await copyProfileFromPlayer(payload);
  } catch (error) {
    if (![401, 410].includes(Number(error?.statusCode))) throw error;
    if (error?.profileLibraryAuthFailureSource === 'local') throw error;
    if (generation !== faceitAuthSessionGeneration) throw error;

    if (hadIdentity) {
      await clearFaceitAuthSession().catch(() => {});
      const staleError = /** @type {Error & { statusCode: number }} */ (
        new Error('Сессия FACEIT устарела — войдите заново через поп-ап')
      );

      staleError.statusCode = 401;
      throw staleError;
    }

    const healed = await silentFaceitReauth().catch(() => false);

    if (!healed || healed.generation !== faceitAuthSessionGeneration) throw error;

    return copyProfileFromPlayer(payload);
  }
}

async function copyProfileFromPlayer(payload = {}) {
  const context = await readProfileLibraryAuthContext(payload, {
    allowStoredAuthRequestId: true,
  });
  const targetPlayerId = String(payload.target_faceit_player_id || '').trim();

  if (!targetPlayerId) throw new Error('Нет источник профиля');

  const snapshot = await readProfileCustomizationCloudSnapshot(context.faceitPlayerId);

  if (
    (await extensionApi.storage.local.get(`fesPendingProfileMutation:${context.faceitPlayerId}`))[
      `fesPendingProfileMutation:${context.faceitPlayerId}`
    ]
  ) {
    throw new Error(
      'Предыдущее сохранение ещё не подтверждено. Проверьте результат перед копированием.'
    );
  }
  const headers = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    Authorization: `Bearer ${context.authSession}`,
  };

  if (snapshot.marker.etag) {
    headers['If-Match'] = formatProfileCustomizationHttpEtag(snapshot.marker.etag);
  }
  const response = await fetch(
    new URL('/extension/profile-library/copy', FES_ALLOWED_BACKEND).href,
    {
      signal: AbortSignal.timeout(FES_BACKEND_FETCH_TIMEOUT_MS),
      method: 'POST',
      headers,
      body: JSON.stringify({
        auth_request_id: context.authRequestId,
        faceit_player_id: context.faceitPlayerId,
        target_faceit_player_id: targetPlayerId,
        // Тело — проверенный канал доставки сессии (validate/status); заголовок
        // Bearer оставлен для совместимости (Админ, 2026-08-30: copy 401×5).
        auth_session: context.authSession,
        client_id: await getExtensionClientId(),
      }),
    }
  );

  if (!response.ok) {
    const error = /** @type {Error & { statusCode: number}} */ (
      new Error(formatProfileCustomizationError(response.status, await readJsonError(response)))
    );

    error.statusCode = response.status;
    throw error;
  }
  const data = await response.json();

  await storeAcceptedProfileCustomizationMutation(data, context.faceitPlayerId);

  return data;
}

async function fetchProfileLibraryTags() {
  const response = await fetch(
    new URL('/extension/profile-library/tags', FES_ALLOWED_BACKEND).href,
    {
      signal: AbortSignal.timeout(FES_BACKEND_FETCH_TIMEOUT_MS),
      headers: { Accept: 'application/json' },
    }
  );

  if (!response.ok) {
    throw new Error(`Tags ${response.status}`);
  }

  return response.json();
}

async function deleteOwnProfileCustomization(payload = {}) {
  const authState = await readFaceitAuthState();
  const authRequestId = String(payload.auth_request_id || '').trim();
  const faceitPlayerId = String(authState.faceit_player_id || '').trim();

  assertConnectedProfileCustomizationAuth(authState, authRequestId);
  if (payload.faceit_player_id !== faceitPlayerId) {
    throw new Error('Аккаунт изменился. Обновите профиль перед удалением.');
  }
  // Use the profile the user confirmed. Fetching a fresh status here would
  // silently authorize deletion of a background replaced on another device.
  const marker = normalizeProfileCustomizationCloudMarker(payload, faceitPlayerId);

  if (!marker.etag) throw new Error('Обновите профиль перед удалением');
  const authSession = await readFaceitAuthSession();

  if (!authSession) throw new Error('Подключите FACEIT аккаунт снова');
  if (
    (await extensionApi.storage.local.get(`fesPendingProfileMutation:${faceitPlayerId}`))[
      `fesPendingProfileMutation:${faceitPlayerId}`
    ]
  ) {
    throw new Error(
      'Предыдущее сохранение ещё не подтверждено. Проверьте результат перед удалением.'
    );
  }
  const currentAuth = await readFaceitAuthState();

  assertConnectedProfileCustomizationAuth(currentAuth, authRequestId);
  if (currentAuth.faceit_player_id !== faceitPlayerId) {
    throw new Error('Аккаунт изменился. Обновите профиль перед удалением.');
  }
  const response = await fetch(
    new URL('/extension/profile-customizations/me', FES_ALLOWED_BACKEND).href,
    {
      signal: AbortSignal.timeout(FES_BACKEND_FETCH_TIMEOUT_MS),
      method: 'DELETE',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${authSession}`,
        'If-Match': formatProfileCustomizationHttpEtag(marker.etag),
      },
    }
  );

  if (!response.ok) {
    const error = /** @type {Error & { statusCode: number }} */ (
      new Error(formatProfileCustomizationError(response.status, await readJsonError(response)))
    );

    error.statusCode = response.status;
    throw error;
  }
  const data = await response.json();

  await storeAcceptedProfileCustomizationMutation(data, faceitPlayerId);

  return data;
}

function assertConnectedProfileCustomizationAuth(authState, authRequestId) {
  if (authState.status !== 'connected' || !authRequestId) {
    throw new Error('Подключите FACEIT аккаунт перед публикацией');
  }

  if (authRequestId !== authState.auth_request_id) {
    throw new Error('Обновите статус подключения FACEIT перед публикацией');
  }

  if (!String(authState.faceit_player_id || '').trim()) {
    throw new Error('Не удалось определить FACEIT player id подключенного аккаунта');
  }
}

async function getProfileCustomizationStatus(recoverPending = true) {
  const authState = await readFaceitAuthState();
  const authRequestId = String(authState.auth_request_id || '').trim();

  if (authState.status !== 'connected' || !authRequestId) {
    throw Object.assign(new Error('Подключите FACEIT аккаунт перед проверкой статуса'), {
      diagnosticCode: 'auth_required',
    });
  }
  let authSession = await readFaceitAuthSession();

  if (!authSession) {
    const refreshedState = await getFaceitAuthStatus(authRequestId);

    if (refreshedState.status === 'connected') authSession = await readFaceitAuthSession();
  }
  if (!authSession) {
    throw Object.assign(new Error('Подключите FACEIT аккаунт снова'), {
      diagnosticCode: 'auth_required',
    });
  }
  const pendingSave = recoverPending
    ? await reconcilePendingProfileMutation(
        String(authState.faceit_player_id || '').trim(),
        authSession,
        true,
        true
      )
    : null;
  const response = await fetch(
    new URL('/extension/profile-customizations/status', FES_ALLOWED_BACKEND).href,
    {
      signal: AbortSignal.timeout(FES_BACKEND_FETCH_TIMEOUT_MS),
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        auth_request_id: authRequestId,
        auth_session: authSession,
        client_id: await getExtensionClientId(),
      }),
    }
  );

  if (!response.ok) {
    const payload = await readJsonError(response);

    throw Object.assign(new Error(formatProfileCustomizationError(response.status, payload)), {
      statusCode: response.status,
      diagnosticCode: payload.error,
    });
  }

  const data = await response.json();

  if (pendingSave) data.pending_save = pendingSave;
  // Media rights (groups admin/media) widen the profile video editor to
  // 60 seconds with audio; the API enforces the same limit on upload.
  try {
    const privileges = data?.media_privileges;
    const playerId = String(authState.faceit_player_id || '').trim();

    await extensionApi.storage.local.set({
      fesProfileMediaPrivileges: {
        faceit_player_id: playerId,
        video_max_duration_ms:
          Number(privileges?.video_max_duration_ms) === 60_000 ? 60_000 : 30_000,
        video_audio: privileges?.video_audio === true,
      },
    });
  } catch {
    // The editor falls back to the standard 30-second selection.
  }

  if (
    !(await storeProfileCustomizationCloudState(
      data,
      String(authState.faceit_player_id || '').trim()
    ))
  ) {
    throw Object.assign(new Error('Получен устаревший статус фона; обновите профиль'), {
      diagnosticCode: 'stale_revision',
    });
  }

  return data;
}

async function getProfileCustomizationViewerSettings() {
  const authState = await readFaceitAuthState();

  if (
    authState.status !== 'connected' ||
    !String(authState.auth_request_id || '').trim() ||
    !String(authState.faceit_player_id || '').trim()
  ) {
    // Локальные настройки просмотра живут и без FACEIT-сессии
    // (аддендум 153: хардкод false прятал реальные значения).
    const localViewerSettings = await extensionApi.storage.local.get([
      'showOwnBackgroundForEmptyProfiles',
      'profileBackgroundVisibilityScope',
    ]);

    return {
      connected: false,
      faceit_nickname: '',
      revision: 0,
      etag: null,
      show_own_background_for_empty_profiles:
        localViewerSettings.showOwnBackgroundForEmptyProfiles !== false,
      profile_background_visibility_scope: ['own', 'friends', 'all'].includes(
        String(localViewerSettings.profileBackgroundVisibilityScope)
      )
        ? localViewerSettings.profileBackgroundVisibilityScope
        : 'all',
      own_profile: null,
    };
  }
  const faceitPlayerId = String(authState.faceit_player_id || '').trim();
  let status;
  let offline = false;

  try {
    status = await getProfileCustomizationStatus();
  } catch {
    offline = true;
    status = await readCache(
      `/extension/own-profile-customizations/${encodeURIComponent(faceitPlayerId)}`,
      FES_CACHE_POLICIES.profileCustomization,
      { allowStale: true }
    );
    recordExtensionDiagnostic({
      category: 'profile-background',
      status: 'viewer-cache-fallback',
    });
  }
  const profile = readProfileCustomizationProfile(status);
  const marker = normalizeProfileCustomizationCloudMarker(status, faceitPlayerId);
  // «Мой фон для пустых профилей» — ЛОКАЛЬНАЯ настройка (2026-09-05):
  // сервер ключ больше не хранит; дефолт — включено (как раньше).
  const localViewerSettings = await extensionApi.storage.local.get([
    'showOwnBackgroundForEmptyProfiles',
    'profileBackgroundVisibilityScope',
  ]);

  return {
    connected: true,
    offline,
    faceit_player_id: faceitPlayerId,
    faceit_nickname: String(authState.nickname || '').trim(),
    own_profile: profile,
    show_own_background_for_empty_profiles:
      localViewerSettings.showOwnBackgroundForEmptyProfiles !== false,
    // «Чьи фоны я вижу»: серверное значение — перенос между браузерами;
    // локальное — оперативное; локальный выигрывает, чтобы тумблер в
    // попапе реагировал мгновенно.
    profile_background_visibility_scope:
      localViewerSettings.profileBackgroundVisibilityScope ||
      profile?.settings?.profileBackgroundVisibilityScope ||
      'all',
    revision: marker.revision || 0,
    etag: marker.etag || null,
  };
}

function buildProfileCustomizationAssetDescriptor(payload, faceitPlayerId, currentProfile = null) {
  if (payload.asset_upload_blob instanceof Blob) {
    return {
      source: 'submitted',
      kind: 'image',
      content_type: payload.asset_upload_blob.type,
      ...(payload.start_ms !== undefined ? { start_ms: payload.start_ms } : {}),
      ...(payload.duration_ms !== undefined ? { duration_ms: payload.duration_ms } : {}),
      ...(payload.keep_audio === false ? { keep_audio: false } : {}),
    };
  }
  const dataUrl = cleanSubmittedProfileBackgroundDataUrl(payload.asset_data_url);

  if (dataUrl) {
    return {
      source: 'submitted',
      kind: 'image',
      content_type: readDataUrlContentType(dataUrl),
      data_url: dataUrl,
      ...(payload.start_ms !== undefined ? { start_ms: payload.start_ms } : {}),
      ...(payload.duration_ms !== undefined ? { duration_ms: payload.duration_ms } : {}),
      ...(payload.keep_audio === false ? { keep_audio: false } : {}),
    };
  }
  const currentAssetUrl = getAllowedProfileLibraryAssetUrl(
    currentProfile?.asset_url ||
      currentProfile?.asset_descriptor?.asset_url ||
      currentProfile?.asset_descriptor?.url
  );

  if (currentAssetUrl) {
    const currentDescriptor =
      currentProfile?.asset_descriptor &&
      typeof currentProfile.asset_descriptor === 'object' &&
      !Array.isArray(currentProfile.asset_descriptor)
        ? sanitizeProfileLibraryBridgeValue(currentProfile.asset_descriptor)
        : {};

    return {
      ...currentDescriptor,
      source: currentDescriptor?.source || 'remote',
      kind: 'image',
      asset_url: currentAssetUrl,
      url: currentAssetUrl,
    };
  }

  const assetUrl = new URL(
    `/extension/profile-assets/${encodeURIComponent(faceitPlayerId)}/background.svg`,
    FES_ALLOWED_BACKEND
  ).href;

  return {
    source: 'remote',
    kind: 'image',
    asset_url: assetUrl,
    url: assetUrl,
  };
}

function cleanSubmittedProfileBackgroundDataUrl(value) {
  if (
    typeof value !== 'string' ||
    value.length > FES_PROFILE_BACKGROUND_SUBMITTED_MAX_DATA_URL_LENGTH
  ) {
    return '';
  }

  return readDataUrlContentType(value) ? value : '';
}

function readDataUrlContentType(value) {
  const match = String(value || '').match(
    /^data:((?:image\/(?:jpeg|jpg|pjpeg|png|webp|gif))|video\/mp4);base64,/i
  );

  return match ? match[1].toLowerCase() : '';
}

function classifyDiagnosticErrorReason(error) {
  if (error?.name === 'TimeoutError' || /timeout|timed out/i.test(String(error?.message || ''))) {
    return 'timeout';
  }
  if (Number(error?.statusCode) >= 400) return 'http-error';

  return 'transport';
}

/**
 * @param {any} error Failed profile status read.
 * @returns {Record<string, any>} Allowlisted diagnostic fields, never the message.
 */
function describeProfileStatusError(error) {
  const httpStatus = Number(error?.statusCode || error?.diagnosticHttpStatus);
  // A refusal of our own (no login, unfinished save) is told by its code alone.
  const own = error?.diagnosticCode && !httpStatus;
  let reason = classifyDiagnosticErrorReason(error);

  if (httpStatus >= 400) reason = 'http-error';
  else if (error?.name === 'SyntaxError') reason = 'invalid-response';

  return {
    ...(own ? {} : { reason }),
    ...(error?.diagnosticCode ? { error_code: error.diagnosticCode } : {}),
    ...(Number.isInteger(httpStatus) && httpStatus > 0 ? { http_status: httpStatus } : {}),
  };
}

async function readJsonError(response) {
  try {
    const payload = await response.json();

    return payload && typeof payload === 'object' ? payload : {};
  } catch {
    return {};
  }
}

function formatProfileCustomizationError(status, payload = {}) {
  const error = String(payload.error || '').trim();

  if (['auth_required', 'auth_not_found', 'auth_expired'].includes(error)) {
    return 'Подключите FACEIT аккаунт заново перед публикацией';
  }
  if (error === 'auth_not_connected') {
    return 'Дождитесь подключения FACEIT аккаунта и повторите публикацию';
  }
  if (error === 'profile_background_submissions_disabled') {
    return 'Загрузка недоступна, вы можете установить фон из библиотеки фонов';
  }
  if (error === 'profile_font_missing') {
    return 'Файл шрифта не найден на сервере. Загрузите шрифт заново';
  }
  if (error) {
    // Server validation answers in English sentences: show only their stable class.
    const code = globalThis.FES_BACKGROUND_DIAGNOSTICS?.serverErrorCode?.(error) || 'other';

    if (['invalid_asset_descriptor', 'invalid_settings', 'invalid_request'].includes(code)) {
      return `Сервер отклонил запрос (${status}, ${code})`;
    }

    return `Публикация профиля не удалась (${status}): ${code === 'other' ? error : code}`;
  }

  return `Публикация профиля не удалась (${status})`;
}

/**
 * Runtime ingress stays unknown: Chrome's permissive message type is not validation.
 *
 * @param {unknown} value Incoming Chrome message.
 * @returns {value is import('./types/faceit-auth.js').AuthMessage}
 */
function isFaceitAuthMessage(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || !('type' in value)) {
    return false;
  }
  if (value.type === 'fesFaceitAuthStart' || value.type === 'fesFaceitAuthLogout') {
    return Object.keys(value).length === 1;
  }
  if (value.type === 'fesFaceitAuthStatusGet') {
    return (
      Object.keys(value).length === 2 &&
      'authRequestId' in value &&
      typeof value.authRequestId === 'string'
    );
  }

  return (
    value.type === 'fesFaceitAuthComplete' &&
    Object.keys(value).length === 3 &&
    'auth_request_id' in value &&
    typeof value.auth_request_id === 'string' &&
    'completion_code' in value &&
    typeof value.completion_code === 'string'
  );
}

/**
 * @param {unknown} message Incoming Chrome message.
 * @param {chrome.runtime.MessageSender} sender Browser-provided sender identity.
 * @param {(reply: import('./types/faceit-auth.js').AuthReply<import('./types/faceit-auth.js').AuthCommand>) => void} sendResponse Reply channel.
 * @returns {boolean | null} null means a different feature owns the message.
 */
function handleFaceitAuthMessage(message, sender, sendResponse) {
  if (
    !message ||
    typeof message !== 'object' ||
    !('type' in message) ||
    ![
      'fesFaceitAuthStart',
      'fesFaceitAuthStatusGet',
      'fesFaceitAuthLogout',
      'fesFaceitAuthComplete',
    ].includes(String(message.type))
  )
    return null;

  if (!isFaceitAuthMessage(message)) {
    sendResponse({ ok: false, error: 'invalid_auth_message' });

    return false;
  }
  if (message.type === 'fesFaceitAuthComplete') {
    /** @type {(reply: import('./types/faceit-auth.js').AuthReply<'fesFaceitAuthComplete'>) => void} */
    const reply = sendResponse;
    const operation = () => completeFaceitAuthCallback(message, sender);
    const pending = faceitAuthStatusOperation.then(operation, operation);

    faceitAuthStatusOperation = pending.catch(() => {});
    pending
      .then((connected) => {
        reply({ ok: true });
        if (connected) recordFaceitAuthStep('connected', { auth_step: 'finalize' });
        else void reportReferralLifecycle().catch(() => {});
      })
      .catch((error) => {
        reply({ ok: false, error: 'auth_completion_rejected' });
        if (!error?.faceitAuthIgnored)
          recordFaceitAuthStep('error', faceitAuthFailureDetails('finalize', error));
      });

    return true;
  }

  /** @type {(reply: import('./types/faceit-auth.js').AuthReply<'fesFaceitAuthStatusGet'>) => void} */
  const reply = sendResponse;

  if (!isDiagnosticPopupSender(sender)) return false;

  let operation;

  if (message.type === 'fesFaceitAuthStart') operation = startFaceitAuth();
  else if (message.type === 'fesFaceitAuthLogout') operation = logoutFaceitAuth();
  else operation = getFaceitAuthStatus(message.authRequestId);

  operation
    .then((data) => {
      reply({ ok: true, data });
      void reportReferralLifecycle().catch(() => {});
    })
    .catch((error) => {
      reply({
        ok: false,
        error: error.message || 'FACEIT auth request failed',
        status: Number(error.statusCode) || 0,
      });
      void reportReferralLifecycle().catch(() => {});
    });

  return true;
}

const FES_FACEIT_AUTH_ERROR_CODES = [
  'access_denied',
  'oauth_denied',
  'oauth_code_missing',
  'oauth_exchange_failed',
  'auth_not_found',
  'auth_expired',
];
let faceitAuthCallbackSeenRequestId = '';
let faceitAuthPollExpiredRequestId = '';
let faceitAuthSnapshotRefresh = Promise.resolve();

/**
 * Records one FACEIT login funnel step and refreshes the pre-removal snapshot,
 * so a removal right after an abandoned or failed login still carries it.
 *
 * @param {string} status Allowlisted diagnostic status.
 * @param {Record<string, unknown>} details Allowlisted diagnostic fields.
 */
function recordFaceitAuthStep(status, details) {
  recordExtensionDiagnostic({ category: 'auth', status, details });
  // Serialized: the server keeps whichever snapshot commits last, so a newer
  // step must never race an older in-flight registration.
  faceitAuthSnapshotRefresh = faceitAuthSnapshotRefresh
    .then(refreshFaceitAuthSnapshot)
    .catch(() => {})
    .then(() => reportReferralLifecycle())
    .catch(() => {});
}

async function refreshFaceitAuthSnapshot() {
  if (String(FES_PACKAGE_CHANNEL) === 'firefox_amo' || !(await hasTechnicalDataConsent())) return;
  const install = await readReferralInstall();

  if (!install) return;
  await referralRegistration?.promise.catch(() => {});
  if (referralRegistration) referralRegistration.expiresAt = 0;
  await ensureReferralRegistration(install);
}

/**
 * @param {string} step Funnel step that failed.
 * @param {any} error Thrown request or validation error.
 * @returns {Record<string, unknown>} Allowlisted failure fields.
 */
function faceitAuthFailureDetails(step, error) {
  const httpStatus = Number(error?.statusCode) || 0;
  let reason = error?.faceitAuthReason || 'invalid-response';

  if (httpStatus) reason = 'http-error';
  else if (isAbortLike(error)) reason = 'timeout';
  // fetch rejects network failures with a TypeError naming fetch (Chrome/Firefox).
  else if (error?.name === 'TypeError' && /fetch/i.test(String(error.message)))
    reason = 'transport';

  return {
    auth_step: error?.faceitAuthStep || step,
    reason,
    ...(httpStatus ? { http_status: httpStatus } : {}),
  };
}

function faceitAuthErrorCode(value) {
  const code = String(value || '');

  return FES_FACEIT_AUTH_ERROR_CODES.includes(code) ? code : 'other';
}

/** @returns {Promise<import('./types/faceit-auth.js').AuthState>} */
async function startFaceitAuth() {
  if (faceitAuthLogoutPending > 0) throw new Error('Дождитесь завершения выхода из FACEIT');
  const reopenGeneration = faceitAuthSessionGeneration;
  const reopened = await reopenPendingFaceitAuth();

  if (reopened) return reopened;
  if (faceitAuthLogoutPending > 0 || reopenGeneration !== faceitAuthSessionGeneration) {
    throw new Error('Запрос подключения FACEIT отменён');
  }
  const clearing = clearFaceitAuthSession();
  const generation = faceitAuthSessionGeneration;

  await clearing;
  await referralInstallIdentityOperation.catch(() => {});
  await recordReferralLifecycle('pending', true, generation).catch(() => {});
  void reportReferralLifecycle().catch(() => {});
  const clientId = await getExtensionClientId();
  let response;

  try {
    response = await postFaceitAuthBackendJson('/extension/auth/faceit/start', {
      client_id: clientId,
      return_to: getFaceitReturnToUrl((await getActiveTab())?.url),
    });
  } catch (error) {
    // An unsuccessful start is not evidence that a previously valid session expired.
    await recordReferralLifecycle('error', true, generation).catch(() => {});
    recordFaceitAuthStep('error', faceitAuthFailureDetails('start', error));
    throw error;
  }
  const authorizationUrl = String(response.authorization_url || '').trim();
  const authRequestId = String(response.auth_request_id || '').trim();

  if (faceitAuthLogoutPending > 0 || generation !== faceitAuthSessionGeneration) {
    throw new Error('Запрос подключения FACEIT отменён');
  }
  if (!authorizationUrl || !authRequestId) {
    throw new Error('FACEIT auth backend returned an invalid start response');
  }

  const authTab = await extensionApi.tabs.create({ url: 'about:blank' });

  try {
    if (faceitAuthLogoutPending > 0 || generation !== faceitAuthSessionGeneration) {
      throw new Error('Запрос подключения FACEIT отменён');
    }
    await extensionApi.storage.session.set({
      [FES_FACEIT_AUTH_PENDING_LOGIN_STORAGE_KEY]: {
        auth_request_id: authRequestId,
        authorization_url: authorizationUrl,
        started_at: Date.now(),
        tab_id: authTab.id,
      },
    });
    const state = await writeFaceitAuthState(
      {
        auth_request_id: authRequestId,
        status: 'pending',
        auth_tab_id: authTab?.id || 0,
      },
      generation
    );

    if (
      state.status !== 'pending' ||
      faceitAuthLogoutPending > 0 ||
      generation !== faceitAuthSessionGeneration
    ) {
      throw new Error('Запрос подключения FACEIT отменён');
    }
    await extensionApi.tabs.update(authTab.id, { url: authorizationUrl });
    if (faceitAuthLogoutPending > 0 || generation !== faceitAuthSessionGeneration) {
      throw new Error('Запрос подключения FACEIT отменён');
    }
    scheduleFaceitAuthBackgroundPoll(authRequestId);
    recordFaceitAuthStep('pending', { auth_step: 'start' });

    return state;
  } catch (error) {
    await extensionApi.tabs.remove(authTab.id).catch(() => {});
    // A logout during start is the user's cancellation, not a funnel failure.
    if (faceitAuthLogoutPending === 0 && generation === faceitAuthSessionGeneration)
      recordFaceitAuthStep('error', faceitAuthFailureDetails('start', error));
    throw error;
  }
}

/**
 * «Подключить» while a login is pending reopens that login's FACEIT page: in its
 * own tab while that tab is open, otherwise in a new one. A second login would
 * strand the first tab, whose callback no longer matches the stored request.
 *
 * @returns {Promise<import('./types/faceit-auth.js').AuthState | null>} null starts a new login.
 */
async function reopenPendingFaceitAuth() {
  const generation = faceitAuthSessionGeneration;
  const stored = await readFaceitAuthState();
  /** @type {{ auth_request_id?: unknown, authorization_url?: unknown, started_at?: unknown, tab_id?: unknown } | undefined} */
  const pending = (
    await extensionApi.storage.session.get(FES_FACEIT_AUTH_PENDING_LOGIN_STORAGE_KEY)
  )[FES_FACEIT_AUTH_PENDING_LOGIN_STORAGE_KEY];
  const requestId = stored.auth_request_id;
  const age = Date.now() - Number(pending?.started_at);
  let authorizationUrl = null;

  try {
    authorizationUrl = new URL(String(pending?.authorization_url || ''));
  } catch {
    authorizationUrl = null;
  }
  if (
    stored.status !== 'pending' ||
    !requestId ||
    pending?.auth_request_id !== requestId ||
    !(age >= 0 && age < FES_FACEIT_AUTH_REUSE_MS) ||
    authorizationUrl?.origin !== 'https://accounts.faceit.com'
  )
    return null;
  // Once FACEIT has called back, the server request can no longer take a new
  // code: the same page would only show «already used». Start a new login then.
  try {
    const response = await fetchBackend(
      `/extension/auth/faceit/status?auth_request_id=${encodeURIComponent(requestId)}`
    );

    if (response?.status !== 'pending') return null;
  } catch {
    return null;
  }
  if (generation !== faceitAuthSessionGeneration) return null;
  let tab = null;

  // Only a tab id recorded in this browser session is still the login's tab.
  if (pending.tab_id === stored.auth_tab_id && stored.auth_tab_id && !stored.auth_tab_closed) {
    tab = await extensionApi.tabs
      .update(stored.auth_tab_id, { url: authorizationUrl.href, active: true })
      .catch(() => null);
  }
  tab ||= await extensionApi.tabs.create({ url: authorizationUrl.href });
  if (!tab?.id) throw new Error('Не удалось открыть вкладку FACEIT');
  if (generation !== faceitAuthSessionGeneration) {
    throw new Error('Запрос подключения FACEIT отменён');
  }
  if (typeof tab.windowId === 'number')
    void extensionApi.windows?.update?.(tab.windowId, { focused: true })?.catch?.(() => {});
  await extensionApi.storage.session.set({
    [FES_FACEIT_AUTH_PENDING_LOGIN_STORAGE_KEY]: { ...pending, tab_id: tab.id },
  });
  await extensionApi.storage.local.remove(FES_FACEIT_AUTH_TAB_CLOSED_STORAGE_KEY);
  const state = await writeFaceitAuthState(
    { auth_request_id: requestId, status: 'pending', auth_tab_id: tab.id },
    generation,
    requestId,
    'pending'
  );

  if (state.status !== 'pending' || state.auth_request_id !== requestId) return state;
  faceitAuthBackgroundPollAttempts.delete(requestId);
  scheduleFaceitAuthBackgroundPoll(requestId);
  recordFaceitAuthStep('pending', { auth_step: 'start', reason: 'user-action' });

  return state;
}

/** The login ended: its OAuth state and tab are no longer reusable. */
async function dropFaceitAuthPendingLogin() {
  const stored = await extensionApi.storage.session
    .get(FES_FACEIT_AUTH_PENDING_LOGIN_STORAGE_KEY)
    .catch(() => ({}));

  if (stored?.[FES_FACEIT_AUTH_PENDING_LOGIN_STORAGE_KEY])
    await extensionApi.storage.session
      .remove(FES_FACEIT_AUTH_PENDING_LOGIN_STORAGE_KEY)
      .catch(() => {});
}

/**
 * The pending login's FACEIT tab closed before the user came back: the popup
 * offers a retry instead of waiting for a confirmation that cannot arrive.
 *
 * @param {number} tabId Id from `tabs.onRemoved`.
 */
async function markFaceitAuthTabClosed(tabId) {
  const generation = faceitAuthSessionGeneration;
  const state = await readFaceitAuthState();
  const requestId = state.auth_request_id;

  if (state.status !== 'pending' || !requestId || state.auth_tab_id !== Number(tabId)) return;
  if (state.auth_tab_closed || generation !== faceitAuthSessionGeneration) return;
  const marked = await runFaceitAuthStateOperation(async () => {
    const current = await readFaceitAuthStateUnlocked();

    // A reopen may have moved the login to a new tab meanwhile.
    if (
      current.status !== 'pending' ||
      current.auth_request_id !== requestId ||
      current.auth_tab_id !== Number(tabId) ||
      current.auth_tab_closed ||
      generation !== faceitAuthSessionGeneration
    )
      return false;
    await extensionApi.storage.local.set({ [FES_FACEIT_AUTH_TAB_CLOSED_STORAGE_KEY]: requestId });

    return true;
  });

  if (!marked) return;
  stopFaceitAuthBackgroundPoll(requestId);
  recordFaceitAuthStep('disconnected', {
    auth_step: faceitAuthCallbackSeenRequestId === requestId ? 'callback' : 'start',
    reason: 'user-action',
  });
}

/**
 * @param {import('./types/faceit-auth.js').AuthCommands['fesFaceitAuthComplete']} message Callback proof.
 * @param {chrome.runtime.MessageSender} sender Browser-provided sender identity.
 * @returns {Promise<boolean>} Whether this login was connected.
 */
async function completeFaceitAuthCallback(message, sender) {
  const generation = faceitAuthSessionGeneration;
  const callback = new URL(sender?.url || '');
  const stored = await readFaceitAuthState();
  const requestId = String(message.auth_request_id || '');
  const completionCode = String(message.completion_code || '');

  if (
    faceitAuthLogoutPending > 0 ||
    generation !== faceitAuthSessionGeneration ||
    sender?.id !== chrome.runtime.id ||
    sender?.frameId !== 0 ||
    callback.origin !== FES_ALLOWED_BACKEND ||
    callback.pathname !== '/extension/auth/faceit/callback' ||
    stored.status !== 'pending' ||
    !requestId ||
    stored.auth_request_id !== requestId ||
    // Any top-level tab of this installation's own pending request: the callback
    // can land outside the tab that opened FACEIT (a reopened or replaced tab).
    // The server only finalizes this client's request with its one-shot code.
    !(Number.isInteger(sender?.tab?.id) && sender.tab.id > 0) ||
    !/^[A-Za-z0-9_-]{43}$/.test(completionCode)
  ) {
    throw Object.assign(new Error('FACEIT auth callback does not belong to this login'), {
      faceitAuthStep: 'callback',
      faceitAuthReason: 'callback-mismatch',
      // A reloaded callback page after a finished login is not a failure.
      faceitAuthIgnored: stored.status === 'connected',
    });
  }
  const response = await postFaceitAuthBackendJson('/extension/auth/faceit/finalize', {
    client_id: await getExtensionClientId(),
    auth_request_id: requestId,
    ...(await readReferralFinalizeProof()),
    completion_code: completionCode,
  });

  if (generation !== faceitAuthSessionGeneration) return false;
  if (response.status !== 'connected' || !String(response.faceit_player_id || '').trim()) {
    throw new Error('FACEIT auth finalization returned an invalid response');
  }
  // A successful finalization advances this installation's server epoch, so a
  // credential left by an earlier failed logout is no longer authoritative.
  await deleteDurableFaceitAuthSession(FES_FACEIT_AUTH_REVOCATION_RECORD_KEY);
  await extensionApi.storage.local.remove(FES_FACEIT_AUTH_REVOCATION_PENDING_STORAGE_KEY);
  if (generation !== faceitAuthSessionGeneration) return false;
  await writeFaceitAuthSession(response.auth_session);
  void getExtensionClientId()
    .then((clientId) => reportReferralActivity(clientId, response.auth_session, 'connect'))
    .catch(() => {});
  if (generation !== faceitAuthSessionGeneration) {
    await clearFaceitAuthSession();

    return false;
  }
  // The success page replaces the callback page in the tab the user is in.
  const state = await writeFaceitAuthState(
    { ...stored, ...response, auth_request_id: requestId, auth_tab_id: sender.tab.id },
    generation
  );

  if (state.status !== 'connected' || generation !== faceitAuthSessionGeneration) {
    await clearFaceitAuthSession();

    return false;
  }
  stopFaceitAuthBackgroundPoll(requestId);
  await redirectFaceitAuthTabToProfile(state, stored);

  return true;
}

/**
 * @param {string} authRequestId Pending request or empty for stored identity.
 * @returns {Promise<import('./types/faceit-auth.js').AuthState>}
 */
function getFaceitAuthStatus(authRequestId = '') {
  const pending = faceitAuthStatusOperation.then(
    () => getFaceitAuthStatusUnlocked(authRequestId),
    () => getFaceitAuthStatusUnlocked(authRequestId)
  );

  faceitAuthStatusOperation = pending.catch(() => {});

  return pending;
}

/**
 * @param {string} authRequestId Pending request or empty for stored identity.
 * @returns {Promise<import('./types/faceit-auth.js').AuthState>}
 */
async function getFaceitAuthStatusUnlocked(authRequestId = '') {
  const stored = await readFaceitAuthState();
  const requestId = String(authRequestId || stored.auth_request_id || '').trim();
  const sessionGeneration = faceitAuthSessionGeneration;
  const authSession = stored.status === 'connected' ? await readFaceitAuthSession() : '';

  if (authSession) {
    let response;

    try {
      response = await postFaceitAuthBackendJson('/extension/auth/faceit/validate', {
        client_id: await getExtensionClientId(),
        auth_session: authSession,
      });
    } catch (error) {
      const current = await readFaceitAuthState();

      if (
        [401, 410].includes(Number(error?.statusCode)) &&
        sessionGeneration === faceitAuthSessionGeneration &&
        current.auth_request_id === stored.auth_request_id
      ) {
        await clearFaceitAuthSession();
        await recordReferralLifecycle('invalid', false, sessionGeneration + 1).catch(() => {});
      }

      throw error;
    }
    if (
      normalizeFaceitAuthStatus(response.status) !== 'connected' ||
      !String(response.faceit_player_id || '').trim()
    ) {
      throw new Error('FACEIT auth validation returned an invalid response');
    }
    const validatedState = await writeFaceitAuthState(
      {
        ...stored,
        status: 'connected',
        faceit_player_id: response.faceit_player_id,
        nickname: response.nickname,
      },
      sessionGeneration,
      stored.auth_request_id,
      stored.status
    );

    stopFaceitAuthBackgroundPoll(requestId);

    return validatedState;
  }
  // Connected, but the credential is gone from both stores (browser data
  // cleaned or evicted). Polling never returns a credential and the server
  // forgets a finished login, so the old path answered 404 on every page load
  // while auth features kept failing (2026-12-12 logs). Only a new login helps.
  if (
    stored.status === 'connected' &&
    faceitAuthLogoutPending === 0 &&
    sessionGeneration === faceitAuthSessionGeneration
  ) {
    const lostState = await writeFaceitAuthState(
      { status: 'disconnected', error: 'auth_session_lost' },
      sessionGeneration,
      stored.auth_request_id,
      'connected'
    );

    // A logout interrupted after it deleted the credential is not a lost session.
    if (
      lostState.status === 'disconnected' &&
      lostState.error === 'auth_session_lost' &&
      !stored.revocation_pending
    ) {
      await recordReferralLifecycle('invalid', false, sessionGeneration).catch(() => {});
      recordFaceitAuthStep('session-lost', { auth_step: 'status' });
    }

    return lostState;
  }

  if (!requestId) throw new Error('FACEIT auth request is missing');
  // Only the stored login is polled. A caller queued behind a disconnect still
  // names the cleared request, which the server would answer with 404.
  if (requestId !== stored.auth_request_id) {
    throw new Error('FACEIT auth request is stale');
  }

  let response;

  try {
    response = readFaceitAuthPollResponse(
      await fetchBackend(
        `/extension/auth/faceit/status?auth_request_id=${encodeURIComponent(requestId)}`
      )
    );
  } catch (error) {
    if (Number(error?.statusCode) === 401) {
      await writeFaceitAuthState(
        { status: 'disconnected' },
        sessionGeneration,
        requestId,
        stored.status
      );
    }

    throw error;
  }
  if (sessionGeneration !== faceitAuthSessionGeneration) {
    stopFaceitAuthBackgroundPoll(requestId);

    return {
      ...stored,
      status: 'disconnected',
      faceit_player_id: '',
      nickname: '',
      auth_tab_id: 0,
      auth_redirected_request_id: '',
      error: 'auth_stale',
    };
  }
  // Polling never grants credentials. Only the originating callback tab can
  // present the one-shot completion proof and finalize this installation.
  /** @type {import('./types/faceit-auth.js').AuthStatus} */
  let nextStatus = response.status === 'error' ? 'error' : 'disconnected';

  if (['pending', 'awaiting_confirmation'].includes(response.status)) nextStatus = 'pending';

  const nextState = await writeFaceitAuthState(
    {
      auth_request_id: requestId,
      status: nextStatus,
      auth_tab_id: stored.auth_tab_id,
      auth_redirected_request_id: stored.auth_redirected_request_id,
      error: response.error,
    },
    sessionGeneration,
    requestId,
    stored.status
  );

  const redirectedState = await redirectFaceitAuthTabToProfile(nextState, stored);
  const currentState = await readFaceitAuthState();
  const effectiveState =
    currentState.status === nextState.status ? redirectedState || nextState : currentState;

  if (effectiveState.status !== 'pending') stopFaceitAuthBackgroundPoll(requestId);
  // `awaiting_confirmation` proves the user came back from FACEIT; only the
  // callback tab's finalize can follow. Refresh the snapshot once per login.
  const callbackSeen =
    response.status === 'awaiting_confirmation' && faceitAuthCallbackSeenRequestId !== requestId;
  const details = {
    auth_step: response.status === 'awaiting_confirmation' ? 'callback' : 'status',
    ...(response.status === 'error' ? { auth_error: faceitAuthErrorCode(response.error) } : {}),
  };

  if (callbackSeen) faceitAuthCallbackSeenRequestId = requestId;
  if (callbackSeen || (stored.status === 'pending' && effectiveState.status !== 'pending'))
    recordFaceitAuthStep(effectiveState.status, details);
  else recordExtensionDiagnostic({ category: 'auth', status: effectiveState.status, details });

  return effectiveState;
}

/** @returns {Promise<import('./types/faceit-auth.js').AuthState>} */
async function logoutFaceitAuth() {
  faceitAuthSessionGeneration += 1;
  faceitAuthLogoutPending += 1;

  try {
    // Capture only the private credential, without waiting on a connected-state
    // read. Logout invalidates in-flight state writes before its first await.
    const authSession = await runFaceitAuthSessionOperation(async () => {
      const stored = await extensionApi.storage.session.get(FES_FACEIT_AUTH_SESSION_STORAGE_KEY);

      return (
        normalizeFaceitAuthSession(stored[FES_FACEIT_AUTH_SESSION_STORAGE_KEY]) ||
        (await readDurableFaceitAuthSession()) ||
        (await readDurableFaceitAuthSession(FES_FACEIT_AUTH_REVOCATION_RECORD_KEY))
      );
    });
    const clientId = await getExtensionClientId();
    const state = await readFaceitAuthState();

    stopFaceitAuthBackgroundPoll(state.auth_request_id);
    if (authSession) {
      // Never expose a failed revocation as an active login. Keep only a private
      // retry credential, including across service-worker restarts.
      await writeDurableFaceitAuthSession(authSession, FES_FACEIT_AUTH_REVOCATION_RECORD_KEY);
      await extensionApi.storage.local.set({
        [FES_FACEIT_AUTH_REVOCATION_PENDING_STORAGE_KEY]: true,
      });
    }
    const disconnectedState = await clearFaceitAuthSession();

    await recordReferralLifecycle('logged_out').catch(() => {});

    if (authSession) {
      await postFaceitAuthBackendJson('/extension/auth/faceit/logout', {
        client_id: clientId,
        auth_session: authSession,
      });
      await deleteDurableFaceitAuthSession(FES_FACEIT_AUTH_REVOCATION_RECORD_KEY);
    }
    await extensionApi.storage.local.remove(FES_FACEIT_AUTH_REVOCATION_PENDING_STORAGE_KEY);

    return { ...disconnectedState, revocation_pending: false };
  } finally {
    faceitAuthLogoutPending -= 1;
  }
}

function scheduleFaceitAuthBackgroundPoll(authRequestId, attempt = 0) {
  const requestId = String(authRequestId || '').trim();

  if (!requestId) return;
  for (const previousId of faceitAuthBackgroundPollAttempts.keys()) {
    if (previousId === requestId) continue;
    stopFaceitAuthBackgroundPoll(previousId);
    faceitAuthBackgroundPollAttempts.delete(previousId);
  }
  const completed = Math.max(attempt, faceitAuthBackgroundPollAttempts.get(requestId) || 0);

  faceitAuthBackgroundPollAttempts.set(requestId, completed);
  if (completed >= FES_FACEIT_AUTH_BACKGROUND_POLL_MAX_ATTEMPTS) {
    stopFaceitAuthBackgroundPoll(requestId);
    // The login is still pending after the whole background window: record
    // once whether the user had come back from FACEIT by then.
    if (faceitAuthPollExpiredRequestId !== requestId) {
      faceitAuthPollExpiredRequestId = requestId;
      recordFaceitAuthStep('expired', {
        auth_step: faceitAuthCallbackSeenRequestId === requestId ? 'callback' : 'status',
      });
    }

    return;
  }
  if (faceitAuthBackgroundPollTimers.has(requestId)) return;
  const delayMs = completed === 0 ? 1000 : FES_FACEIT_AUTH_BACKGROUND_POLL_INTERVAL_MS;
  const timerId = setTimeout(() => {
    faceitAuthBackgroundPollTimers.delete(requestId);

    faceitAuthBackgroundPollAttempts.set(requestId, completed + 1);

    return pollPendingFaceitAuthRequest(requestId, completed + 1);
  }, delayMs);

  faceitAuthBackgroundPollTimers.set(requestId, timerId);
}

function stopFaceitAuthBackgroundPoll(authRequestId) {
  const requestId = String(authRequestId || '').trim();
  const timerId = faceitAuthBackgroundPollTimers.get(requestId);

  if (!timerId) return;
  clearTimeout(timerId);
  faceitAuthBackgroundPollTimers.delete(requestId);
}

async function pollPendingFaceitAuthForTab(tabId) {
  const state = await readFaceitAuthState();

  if (state.status !== 'pending' || state.auth_tab_id !== Number(tabId)) return;
  await pollPendingFaceitAuthRequest(state.auth_request_id, 0);
}

async function pollPendingFaceitAuthRequest(authRequestId, attempt) {
  const requestId = String(authRequestId || '').trim();

  if (!requestId) return;
  const generation = faceitAuthSessionGeneration;

  try {
    const state = await readFaceitAuthState();

    if (state.status !== 'pending' || state.auth_request_id !== requestId) return;
    const nextState = await getFaceitAuthStatus(requestId);

    void reportReferralLifecycle().catch(() => {});

    if (
      nextState.status === 'pending' &&
      nextState.auth_request_id === requestId &&
      generation === faceitAuthSessionGeneration
    )
      scheduleFaceitAuthBackgroundPoll(requestId, attempt);
  } catch (error) {
    const statusCode = Number(error?.statusCode) || 0;

    if ([404, 410].includes(statusCode)) {
      // Запрос авторизации исчез на сервере (рестарт API / TTL): poll обязан
      // ЗАВЕРШИТЬСЯ, иначе вечный pending — поп-ап показывает вход, сессии нет
      // (2026-08-31: серия 404 после рестарта контейнера).
      stopFaceitAuthBackgroundPoll(requestId);
      const terminal = await writeFaceitAuthState(
        { status: 'disconnected', error: 'auth_request_lost' },
        generation,
        requestId,
        'pending'
      ).catch(() => null);

      if (terminal?.status === 'disconnected' && terminal.error === 'auth_request_lost')
        await recordReferralLifecycle('error', true, generation).catch(() => {});
      recordFaceitAuthStep('poll-request-lost', { auth_step: 'status', http_status: statusCode });

      return;
    }
    recordExtensionDiagnostic({
      category: 'auth',
      status: 'poll-error',
      details: faceitAuthFailureDetails('status', error),
    });
    const current = await readFaceitAuthState();

    if (
      generation === faceitAuthSessionGeneration &&
      current.status === 'pending' &&
      current.auth_request_id === requestId
    )
      scheduleFaceitAuthBackgroundPoll(requestId, attempt);
  }
}

/**
 * @template {import('./types/faceit-auth.js').AuthEndpoint} K
 * @param {import('./types/faceit-auth.js').AuthPath<K>} path Allowed auth endpoint.
 * @param {import('./types/faceit-auth.js').AuthApi[K]['request']} payload Matching request body.
 * @returns {Promise<import('./types/faceit-auth.js').AuthApi[K]['response']>}
 */
async function postFaceitAuthBackendJson(path, payload) {
  if (
    ![
      '/extension/auth/faceit/start',
      '/extension/auth/faceit/finalize',
      '/extension/auth/faceit/validate',
      '/extension/auth/faceit/logout',
    ].includes(path)
  ) {
    throw new Error('Blocked FACEIT auth endpoint');
  }

  const url = new URL(path, FES_ALLOWED_BACKEND);

  if (url.origin !== FES_ALLOWED_BACKEND) throw new Error('Blocked backend origin');

  const response = await fetch(url.href, {
    signal: AbortSignal.timeout(FES_BACKEND_FETCH_TIMEOUT_MS),
    method: FES_BACKEND_POST_METHOD,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const error = /** @type {Error & { statusCode: number }} */ (
      new Error(`FACEIT auth backend endpoint unavailable (${response.status})`)
    );

    error.statusCode = response.status;
    throw error;
  }

  /** @type {unknown} */
  const data = await response.json();

  assertFaceitAuthBackendResponse(path, data);

  return data;
}

/**
 * Validate at the JSON boundary before assigning a shared wire type.
 *
 * @template {import('./types/faceit-auth.js').AuthEndpoint} K
 * @param {import('./types/faceit-auth.js').AuthPath<K>} path Allowed auth endpoint.
 * @param {unknown} data Untrusted response JSON.
 * @returns {asserts data is import('./types/faceit-auth.js').AuthApi[K]['response']}
 */
function assertFaceitAuthBackendResponse(path, data) {
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    if (path === '/extension/auth/faceit/start') {
      let validAuthUrl = false;

      if ('authorization_url' in data && typeof data.authorization_url === 'string') {
        try {
          const parsed = new URL(data.authorization_url.trim());

          validAuthUrl =
            parsed.protocol === 'https:' &&
            parsed.origin === 'https://accounts.faceit.com' &&
            !parsed.username &&
            !parsed.password;
        } catch {
          validAuthUrl = false;
        }
      }
      if (
        validAuthUrl &&
        'auth_request_id' in data &&
        typeof data.auth_request_id === 'string' &&
        data.auth_request_id.trim() &&
        'expires_at' in data &&
        typeof data.expires_at === 'string'
      )
        return;
    } else if (path === '/extension/auth/faceit/logout') {
      if ('ok' in data && data.ok === true) return;
    } else if (
      'status' in data &&
      data.status === 'connected' &&
      'faceit_player_id' in data &&
      typeof data.faceit_player_id === 'string' &&
      data.faceit_player_id.trim() &&
      'nickname' in data &&
      (typeof data.nickname === 'string' || data.nickname === null)
    ) {
      if (path === '/extension/auth/faceit/validate' && !('auth_session' in data)) return;
      if (
        path === '/extension/auth/faceit/finalize' &&
        'auth_session' in data &&
        typeof data.auth_session === 'string' &&
        data.auth_session.trim()
      )
        return;
    }
  }
  throw new Error('FACEIT auth backend returned an invalid response');
}

/**
 * Unknown/legacy polling responses cannot grant a connected identity or bearer.
 *
 * @param {unknown} data Untrusted status JSON.
 * @returns {import('./types/faceit-auth.js').AuthPollReply | {status: 'disconnected', error?: never}}
 */
function readFaceitAuthPollResponse(data) {
  if (data && typeof data === 'object' && 'status' in data) {
    if (data.status === 'pending' || data.status === 'awaiting_confirmation') {
      return { status: data.status };
    }
    if (
      data.status === 'error' &&
      'error' in data &&
      (typeof data.error === 'string' || data.error === null)
    ) {
      return { status: 'error', error: typeof data.error === 'string' ? data.error : '' };
    }
  }

  return { status: 'disconnected' };
}

/**
 * @template T
 * @param {() => Promise<T>} operation Serialized auth-state operation.
 * @returns {Promise<T>}
 */
function runFaceitAuthStateOperation(operation) {
  const pending = faceitAuthStateOperation.then(operation, operation);

  faceitAuthStateOperation = pending.catch(() => {});

  return pending;
}

function readFaceitAuthState() {
  return runFaceitAuthStateOperation(readFaceitAuthStateUnlocked);
}

/** @returns {Promise<import('./types/faceit-auth.js').AuthState>} */
async function readFaceitAuthStateUnlocked() {
  const stored = await extensionApi.storage.local.get([
    FES_FACEIT_AUTH_REQUEST_ID_STORAGE_KEY,
    FES_FACEIT_AUTH_STATUS_STORAGE_KEY,
    FES_FACEIT_AUTH_PLAYER_ID_STORAGE_KEY,
    FES_FACEIT_AUTH_NICKNAME_STORAGE_KEY,
    FES_FACEIT_AUTH_TAB_ID_STORAGE_KEY,
    FES_FACEIT_AUTH_REDIRECTED_REQUEST_ID_STORAGE_KEY,
    FES_FACEIT_AUTH_REVOCATION_PENDING_STORAGE_KEY,
    FES_FACEIT_AUTH_TAB_CLOSED_STORAGE_KEY,
  ]);
  const requestId = String(stored[FES_FACEIT_AUTH_REQUEST_ID_STORAGE_KEY] || '').trim();
  const status = normalizeFaceitAuthStatus(stored[FES_FACEIT_AUTH_STATUS_STORAGE_KEY]);

  return {
    auth_request_id: requestId,
    status,
    // Only the current pending login's closed tab counts; an older marker is inert.
    auth_tab_closed:
      status === 'pending' &&
      Boolean(requestId) &&
      stored[FES_FACEIT_AUTH_TAB_CLOSED_STORAGE_KEY] === requestId,
    faceit_player_id: String(stored[FES_FACEIT_AUTH_PLAYER_ID_STORAGE_KEY] || '').trim(),
    nickname: String(stored[FES_FACEIT_AUTH_NICKNAME_STORAGE_KEY] || '').trim(),
    auth_tab_id: Number(stored[FES_FACEIT_AUTH_TAB_ID_STORAGE_KEY]) || 0,
    auth_redirected_request_id: String(
      stored[FES_FACEIT_AUTH_REDIRECTED_REQUEST_ID_STORAGE_KEY] || ''
    ).trim(),
    revocation_pending: Boolean(stored[FES_FACEIT_AUTH_REVOCATION_PENDING_STORAGE_KEY]),
  };
}

/**
 * @param {Partial<import('./types/faceit-auth.js').AuthState>} state Safe state update.
 * @param {number | null} expectedSessionGeneration Optional race guard.
 * @param {string | null} expectedRequestId Optional originating auth request.
 * @param {string | null} expectedStatus Optional originating auth status.
 * @returns {Promise<import('./types/faceit-auth.js').AuthState>}
 */
function writeFaceitAuthState(
  state,
  expectedSessionGeneration = null,
  expectedRequestId = null,
  expectedStatus = null
) {
  return runFaceitAuthStateOperation(() =>
    writeFaceitAuthStateUnlocked(
      state,
      expectedSessionGeneration,
      expectedRequestId,
      expectedStatus
    )
  );
}

/**
 * @param {Partial<import('./types/faceit-auth.js').AuthState>} state Safe state update.
 * @param {number | null} expectedSessionGeneration Optional race guard.
 * @param {string | null} expectedRequestId Optional originating auth request.
 * @param {string | null} expectedStatus Optional originating auth status.
 * @returns {Promise<import('./types/faceit-auth.js').AuthState>}
 */
async function writeFaceitAuthStateUnlocked(
  state,
  expectedSessionGeneration = null,
  expectedRequestId = null,
  expectedStatus = null
) {
  const current = expectedRequestId !== null ? await readFaceitAuthStateUnlocked() : null;

  if (
    (Number.isInteger(expectedSessionGeneration) &&
      expectedSessionGeneration !== faceitAuthSessionGeneration) ||
    (current &&
      (current.auth_request_id !== expectedRequestId ||
        (expectedStatus !== null && current.status !== expectedStatus)))
  ) {
    return readFaceitAuthStateUnlocked();
  }
  const status = normalizeFaceitAuthStatus(state.status);
  const safeState = {
    auth_request_id: String(state.auth_request_id || '').trim(),
    status,
    faceit_player_id: status === 'connected' ? String(state.faceit_player_id || '').trim() : '',
    nickname: status === 'connected' ? String(state.nickname || '').trim() : '',
    auth_tab_id: ['pending', 'connected'].includes(status) ? Number(state.auth_tab_id) || 0 : 0,
    auth_redirected_request_id:
      status === 'connected' ? String(state.auth_redirected_request_id || '').trim() : '',
  };

  if (
    ['pending', 'connected'].includes(safeState.status) &&
    (faceitAuthLogoutPending > 0 ||
      (Number.isInteger(expectedSessionGeneration) &&
        expectedSessionGeneration !== faceitAuthSessionGeneration))
  ) {
    return writeFaceitAuthStateUnlocked({ status: 'disconnected', error: 'auth_stale' });
  }

  await extensionApi.storage.local.set({
    [FES_FACEIT_AUTH_REQUEST_ID_STORAGE_KEY]: safeState.auth_request_id,
    [FES_FACEIT_AUTH_STATUS_STORAGE_KEY]: safeState.status,
    [FES_FACEIT_AUTH_PLAYER_ID_STORAGE_KEY]: safeState.faceit_player_id,
    [FES_FACEIT_AUTH_NICKNAME_STORAGE_KEY]: safeState.nickname,
    [FES_FACEIT_AUTH_TAB_ID_STORAGE_KEY]: safeState.auth_tab_id,
    [FES_FACEIT_AUTH_REDIRECTED_REQUEST_ID_STORAGE_KEY]: safeState.auth_redirected_request_id,
  });

  if (
    ['pending', 'connected'].includes(safeState.status) &&
    (faceitAuthLogoutPending > 0 ||
      (Number.isInteger(expectedSessionGeneration) &&
        expectedSessionGeneration !== faceitAuthSessionGeneration))
  ) {
    return writeFaceitAuthStateUnlocked({ status: 'disconnected', error: 'auth_stale' });
  }

  await recordReferralLifecycle(
    safeState.status,
    safeState.status === 'pending',
    expectedSessionGeneration
  ).catch(() => {});
  if (safeState.status !== 'pending') await dropFaceitAuthPendingLogin();
  const closedRequestId =
    safeState.status === 'pending' && safeState.auth_request_id
      ? (await extensionApi.storage.local.get(FES_FACEIT_AUTH_TAB_CLOSED_STORAGE_KEY))[
          FES_FACEIT_AUTH_TAB_CLOSED_STORAGE_KEY
        ]
      : '';

  return {
    ...safeState,
    auth_tab_closed: Boolean(closedRequestId) && closedRequestId === safeState.auth_request_id,
    error: String(state.error || '').trim(),
  };
}

/**
 * @template T
 * @param {() => Promise<T>} operation Serialized auth-session operation.
 * @returns {Promise<T>}
 */
function runFaceitAuthSessionOperation(operation) {
  const pending = faceitAuthSessionOperation.then(operation, operation);

  faceitAuthSessionOperation = pending.catch(() => {});

  return pending;
}

function writeFaceitAuthSession(value) {
  const authSession = normalizeFaceitAuthSession(value);

  if (!authSession) faceitAuthSessionGeneration += 1;

  return runFaceitAuthSessionOperation(() => writeFaceitAuthSessionUnlocked(authSession));
}

async function writeFaceitAuthSessionUnlocked(value) {
  const authSession = normalizeFaceitAuthSession(value);

  if (!authSession) {
    await clearFaceitAuthSessionAndStateUnlocked();
    throw new Error('FACEIT auth session is missing');
  }

  try {
    await writeDurableFaceitAuthSession(authSession);
    await extensionApi.storage.session.set({ [FES_FACEIT_AUTH_SESSION_STORAGE_KEY]: authSession });
  } catch (error) {
    faceitAuthSessionGeneration += 1;
    await clearFaceitAuthSessionAndStateUnlocked();
    throw error;
  }
}

function readFaceitAuthSession() {
  return runFaceitAuthSessionOperation(readFaceitAuthSessionUnlocked);
}

async function readFaceitAuthSessionUnlocked() {
  if (faceitAuthLogoutPending > 0) return '';
  const sessionGeneration = faceitAuthSessionGeneration;
  const authState = await readFaceitAuthState();
  const stored = await extensionApi.storage.session.get(FES_FACEIT_AUTH_SESSION_STORAGE_KEY);
  const storedValue = stored[FES_FACEIT_AUTH_SESSION_STORAGE_KEY];
  const authSession = normalizeFaceitAuthSession(storedValue);

  // An invalidated read must leave the credential for the queued logout to revoke.
  if (faceitAuthLogoutPending > 0 || sessionGeneration !== faceitAuthSessionGeneration) return '';
  if (authState.status !== 'connected') {
    await Promise.allSettled([
      extensionApi.storage.session.remove(FES_FACEIT_AUTH_SESSION_STORAGE_KEY),
      deleteDurableFaceitAuthSession(),
    ]);

    return '';
  }

  if (authSession) return authSession;
  if (storedValue !== undefined) {
    await extensionApi.storage.session.remove(FES_FACEIT_AUTH_SESSION_STORAGE_KEY);
  }

  const durableAuthSession = await readDurableFaceitAuthSession();

  if (!durableAuthSession || sessionGeneration !== faceitAuthSessionGeneration) {
    return '';
  }
  await extensionApi.storage.session.set({
    [FES_FACEIT_AUTH_SESSION_STORAGE_KEY]: durableAuthSession,
  });

  return sessionGeneration === faceitAuthSessionGeneration ? durableAuthSession : '';
}

function clearFaceitAuthSession() {
  faceitAuthSessionGeneration += 1;

  return runFaceitAuthSessionOperation(clearFaceitAuthSessionAndStateUnlocked);
}

async function clearFaceitAuthSessionAndStateUnlocked() {
  const results = await Promise.allSettled([
    clearFaceitAuthSessionUnlocked(),
    writeFaceitAuthState({ status: 'disconnected' }),
  ]);
  const failure = results.find((result) => result.status === 'rejected');

  if (failure) throw failure.reason;

  const stateResult = results[1];

  return stateResult.status === 'fulfilled' ? stateResult.value : undefined;
}

async function clearFaceitAuthSessionUnlocked() {
  const results = await Promise.allSettled([
    extensionApi.storage.session.remove(FES_FACEIT_AUTH_SESSION_STORAGE_KEY),
    deleteDurableFaceitAuthSession(),
  ]);
  const failure = results.find((result) => result.status === 'rejected');

  if (failure) throw failure.reason;
}

function normalizeFaceitAuthSession(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= 4096 && !/\s/.test(value)
    ? value
    : '';
}

function normalizeDurableFaceitAuthSessionRecord(
  value,
  recordKey = FES_FACEIT_AUTH_SESSION_RECORD_KEY
) {
  const expectedKeys = ['auth_session', 'key', 'version'];

  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    Object.keys(value).sort().join('|') !== expectedKeys.join('|') ||
    value.key !== recordKey ||
    value.version !== FES_FACEIT_AUTH_SESSION_RECORD_VERSION
  ) {
    return '';
  }

  return normalizeFaceitAuthSession(value.auth_session);
}

async function openFaceitAuthSessionDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(
      FES_FACEIT_AUTH_SESSION_DB_NAME,
      FES_FACEIT_AUTH_SESSION_DB_VERSION
    );

    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(FES_FACEIT_AUTH_SESSION_STORE_NAME)) {
        request.result.createObjectStore(FES_FACEIT_AUTH_SESSION_STORE_NAME, { keyPath: 'key' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('FACEIT auth session DB failed'));
    request.onblocked = () => reject(new Error('FACEIT auth session DB blocked'));
  });
}

async function runFaceitAuthSessionStore(mode, operation) {
  const database = await openFaceitAuthSessionDatabase();

  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(FES_FACEIT_AUTH_SESSION_STORE_NAME, mode);
      const request = operation(transaction.objectStore(FES_FACEIT_AUTH_SESSION_STORE_NAME));
      let result;

      request.onsuccess = () => {
        result = request.result;
      };
      request.onerror = () => reject(request.error || new Error('FACEIT auth session DB failed'));
      transaction.oncomplete = () => resolve(result);
      transaction.onerror = () =>
        reject(transaction.error || new Error('FACEIT auth session DB failed'));
      transaction.onabort = () =>
        reject(transaction.error || new Error('FACEIT auth session DB aborted'));
    });
  } finally {
    database.close();
  }
}

async function writeDurableFaceitAuthSession(
  authSession,
  recordKey = FES_FACEIT_AUTH_SESSION_RECORD_KEY
) {
  await runFaceitAuthSessionStore('readwrite', (store) =>
    store.put({
      key: recordKey,
      version: FES_FACEIT_AUTH_SESSION_RECORD_VERSION,
      auth_session: authSession,
    })
  );
}

async function readDurableFaceitAuthSession(recordKey = FES_FACEIT_AUTH_SESSION_RECORD_KEY) {
  const record = await runFaceitAuthSessionStore('readonly', (store) => store.get(recordKey));
  const authSession = normalizeDurableFaceitAuthSessionRecord(record, recordKey);

  if (record !== undefined && !authSession) await deleteDurableFaceitAuthSession(recordKey);

  return authSession;
}

async function deleteDurableFaceitAuthSession(recordKey = FES_FACEIT_AUTH_SESSION_RECORD_KEY) {
  await runFaceitAuthSessionStore('readwrite', (store) => store.delete(recordKey));
}

async function handleProfileLibraryBridgeRequest(value, sender, diagnosticId) {
  const request = normalizeProfileLibraryBridgeRequest(value);

  if (!request || !isAllowedProfileLibraryBridgeSender(sender, false, request.op)) {
    return createProfileLibraryBridgeResult(
      value,
      false,
      'invalid_request',
      null,
      'invalid_request'
    );
  }

  const signature = JSON.stringify(request);
  const existing = profileLibraryBridgeRequests.get(request.request_id);

  if (existing) {
    return existing.signature === signature
      ? existing.promise
      : createProfileLibraryBridgeResult(
          request,
          false,
          'invalid_request',
          null,
          'request_id_conflict'
        );
  }

  request.diagnostic =
    globalThis.FES_BACKGROUND_DIAGNOSTICS?.clean({ correlation_id: diagnosticId }) || {};
  const promise = performProfileLibraryBridgeRequest(request).catch(() =>
    createProfileLibraryBridgeResult(request, false, 'error', null, 'bridge_error')
  );

  profileLibraryBridgeRequests.set(request.request_id, { signature, promise });
  while (profileLibraryBridgeRequests.size > FES_PROFILE_LIBRARY_BRIDGE_REQUEST_CACHE_MAX) {
    profileLibraryBridgeRequests.delete(profileLibraryBridgeRequests.keys().next().value);
  }

  return promise;
}

async function performProfileLibraryBridgeRequest(request) {
  if (request.op === 'auth_state') {
    const auth = await readProfileLibraryBridgeAuth();

    if (auth.error) {
      return createProfileLibraryBridgeResult(request, false, 'error', null, auth.error);
    }

    return createProfileLibraryBridgeResult(
      request,
      true,
      auth.connected ? 'connected' : 'disconnected',
      // Ник — только в connected: сайт объясняет, ЧЬИ фоны показывает
      // «Мои» (2026-08-31: пустой список был необъясним).
      // try_on tells the page this build can show «Примерить» (older builds lack it).
      // No report flag: library reports are switched off (Administrator 2026-12-01).
      auth.connected
        ? { connected: true, nickname: auth.nickname || '', try_on: true }
        : { connected: false, try_on: true }
    );
  }
  const auth = await readProfileLibraryBridgeAuth();

  if (auth.error) {
    return createProfileLibraryBridgeResult(request, false, 'error', null, auth.error);
  }
  if (!auth.connected) {
    return createProfileLibraryBridgeResult(
      request,
      false,
      'reconnect_required',
      null,
      'auth_required'
    );
  }
  if (request.op === 'own_list') return fetchOwnProfileLibraryItems(request, auth.auth_session);
  if (!FES_PREMIUM_SUBSCRIPTION_ENABLED && request.op.startsWith('premium_')) {
    return createProfileLibraryBridgeResult(request, false, 'denied', null, 'feature_unavailable');
  }
  if (request.op === 'premium_status') return fetchPremiumBridgeStatus(request, auth.auth_session);
  if (request.op === 'premium_pay') return startPremiumBridgePayment(request, auth.auth_session);
  if (request.op === 'premium_sync') return syncPremiumBridgeOrders(request, auth.auth_session);

  return applyProfileLibraryItem(request, auth);
}

async function readProfileLibraryBridgeAuth() {
  const sessionGeneration = faceitAuthSessionGeneration;
  let authState = await readFaceitAuthState();
  const authSession = await readFaceitAuthSession();

  if (authState.status === 'connected' && !authSession) {
    // A public request id is not proof of login. Lost credentials require a
    // fresh user authorization, never recovery from the polling endpoint.
    await clearFaceitAuthSession();
    authState = await readFaceitAuthState();
  }

  return {
    connected:
      faceitAuthLogoutPending === 0 &&
      sessionGeneration === faceitAuthSessionGeneration &&
      authState.status === 'connected' &&
      Boolean(authSession),
    auth_session: authSession,
    faceit_player_id: String(authState.faceit_player_id || '').trim(),
    nickname: String(authState.nickname || '').trim(),
  };
}

// Премиум-мост (grill-me 2026-09-07): страница /premium читает статус и
// создаёт платёж через тот же bridge-канал; PaymentURL открывает СТРАНИЦА.
async function fetchPremiumBridgeStatus(request, authSession) {
  let response;

  try {
    response = await fetch(new URL('/extension/premium/status', FES_ALLOWED_BACKEND).href, {
      signal: AbortSignal.timeout(FES_BACKEND_FETCH_TIMEOUT_MS),
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authSession}`,
      },
      body: JSON.stringify({
        auth_session: authSession,
        client_id: await getExtensionClientId(),
      }),
    });
  } catch {
    return createProfileLibraryBridgeResult(request, false, 'error', null, 'backend_unavailable');
  }
  if (!response.ok) {
    return createProfileLibraryBridgeResult(request, false, 'error', null, 'premium_status_failed');
  }

  try {
    return createProfileLibraryBridgeResult(
      request,
      true,
      'ok',
      normalizePremiumBridgeData(await response.json(), 'status')
    );
  } catch {
    return createProfileLibraryBridgeResult(request, false, 'error', null, 'invalid_response');
  }
}

async function startPremiumBridgePayment(request, authSession) {
  let response;

  try {
    response = await fetch(new URL('/extension/premium/init', FES_ALLOWED_BACKEND).href, {
      signal: AbortSignal.timeout(FES_BACKEND_FETCH_TIMEOUT_MS),
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authSession}`,
      },
      body: JSON.stringify({
        auth_session: authSession,
        client_id: await getExtensionClientId(),
        tariff_id: request.tariff_id,
        idempotency_key: request.idempotency_key,
      }),
    });
  } catch {
    return createProfileLibraryBridgeResult(request, false, 'error', null, 'backend_unavailable');
  }
  const payload = await response.json().catch(() => ({}));

  let validPaymentUrl = false;

  if (
    payload &&
    typeof payload === 'object' &&
    typeof payload.payment_url === 'string' &&
    payload.payment_url.trim()
  ) {
    try {
      const parsed = new URL(payload.payment_url.trim());

      validPaymentUrl = parsed.protocol === 'https:' && !parsed.username && !parsed.password;
    } catch {
      validPaymentUrl = false;
    }
  }
  if (!response.ok || !validPaymentUrl) {
    return createProfileLibraryBridgeResult(request, false, 'error', null, 'premium_init_failed');
  }

  return createProfileLibraryBridgeResult(request, true, 'ok', {
    order_id: String(payload.order_id || ''),
    payment_url: String(payload.payment_url).trim(),
  });
}

async function syncPremiumBridgeOrders(request, authSession) {
  // Синк открытых ордеров (2026-09-07): страницы /premium/success|fail зовут
  // при загрузке — догоняют потерянный вебхук и закрывают отменённые платежи.
  let response;

  try {
    response = await fetch(new URL('/extension/premium/sync', FES_ALLOWED_BACKEND).href, {
      signal: AbortSignal.timeout(FES_BACKEND_FETCH_TIMEOUT_MS),
      method: 'POST',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${authSession}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        auth_session: authSession,
        client_id: await getExtensionClientId(),
      }),
    });
  } catch {
    return createProfileLibraryBridgeResult(request, false, 'error', null, 'backend_unavailable');
  }

  if (!response.ok) {
    return createProfileLibraryBridgeResult(request, false, 'error', null, 'premium_sync_failed');
  }
  try {
    return createProfileLibraryBridgeResult(
      request,
      true,
      'ok',
      normalizePremiumBridgeData(await response.json(), 'sync')
    );
  } catch {
    return createProfileLibraryBridgeResult(request, false, 'error', null, 'invalid_response');
  }
}

function normalizePremiumBridgeData(value, operation) {
  if (!value || typeof value !== 'object' || typeof value.premium_active !== 'boolean') {
    throw new Error('Invalid premium response');
  }
  const data = {
    premium_active: value.premium_active,
    premium_until:
      typeof value.premium_until === 'string' && Number.isFinite(Date.parse(value.premium_until))
        ? new Date(value.premium_until).toISOString()
        : null,
  };

  if (operation === 'sync') {
    return {
      ...data,
      checked: Math.max(0, Math.min(100, Number(value.checked) || 0)),
      applied_count: Math.max(0, Math.min(100, Number(value.applied_count) || 0)),
    };
  }

  return {
    ...data,
    payments_configured: value.payments_configured === true,
    tariffs: Array.isArray(value.tariffs)
      ? value.tariffs.slice(0, 10).map((tariff) => ({
          id: /^[a-z0-9_]{1,32}$/.test(tariff?.id) ? tariff.id : '',
          title: String(tariff?.title || '').slice(0, 80),
          amount_kopecks: Math.max(0, Number(tariff?.amount_kopecks) || 0),
          period_days: Math.max(0, Number(tariff?.period_days) || 0),
        }))
      : [],
  };
}

/**
 * Submit one locally stored sound with worker-owned authentication; never replay a POST.
 *
 * @param {{name: string, bytesBase64: string}} source Stored local sound.
 * @returns {Promise<object>} Server submission receipt.
 */
async function submitAudioLibrarySound({ name, bytesBase64 }) {
  const authSession = await readFaceitAuthSession();

  if (!authSession)
    throw Object.assign(new Error('audio_auth_required'), { code: 'audio_auth_required' });
  const clientId = await getExtensionClientId();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FES_BACKEND_FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(new URL('/audio-library/submissions', FES_ALLOWED_BACKEND).href, {
      method: 'POST',
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authSession}`,
      },
      body: JSON.stringify({
        auth_session: authSession,
        client_id: clientId,
        name,
        bytes_base64: bytesBase64,
      }),
      signal: controller.signal,
    });
    const payload = await response.json();

    if (
      response.status === 401 ||
      payload?.reconnect_required === true ||
      payload?.reconnectRequired === true ||
      payload?.revoked === true
    ) {
      await clearFaceitAuthSession();
      throw Object.assign(new Error('audio_auth_required'), { code: 'audio_auth_required' });
    }
    if (!response.ok) {
      const knownErrors = [
        'audio_too_large',
        'audio_too_long',
        'audio_invalid',
        'audio_unsupported',
      ];
      let code = response.status >= 500 ? 'audio_submission_unknown' : 'audio_submission_failed';

      if (knownErrors.includes(payload?.error)) code = payload.error;

      throw Object.assign(new Error(code), { code });
    }

    return payload;
  } catch (error) {
    if (error?.code) throw error;
    throw Object.assign(new Error('audio_submission_unknown'), {
      code: 'audio_submission_unknown',
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchOwnProfileLibraryItems(request, authSession) {
  let response;

  try {
    // POST с сессией в теле: GET не несёт тело, а Bearer-канал на проде
    // умирает 401 («Мои» пустой, 2026-08-31).
    response = await fetch(new URL('/extension/profile-library/me', FES_ALLOWED_BACKEND).href, {
      signal: AbortSignal.timeout(FES_BACKEND_FETCH_TIMEOUT_MS),
      method: 'POST',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${authSession}`,
      },
      body: JSON.stringify({
        auth_session: authSession,
        client_id: await getExtensionClientId(),
      }),
    });
  } catch {
    return createProfileLibraryBridgeResult(request, false, 'error', null, 'backend_unavailable');
  }

  if (!response.ok)
    return createAuthenticatedProfileLibraryBridgeHttpFailure(request, response.status);
  const payload = await response.json();
  const data = normalizeOwnProfileLibraryItems(payload);

  return data
    ? createProfileLibraryBridgeResult(request, true, 'ok', data)
    : createProfileLibraryBridgeResult(request, false, 'error', null, 'invalid_response');
}

async function applyProfileLibraryItem(request, auth) {
  let response;
  const diagnostic = {
    ...request.diagnostic,
    surface: 'library',
    operation: 'apply',
    target_profile: auth.faceit_player_id,
    library_item_id: request.library_item_id,
  };

  if (
    (await extensionApi.storage.local.get(`fesPendingProfileMutation:${auth.faceit_player_id}`))[
      `fesPendingProfileMutation:${auth.faceit_player_id}`
    ]
  ) {
    return createProfileLibraryBridgeResult(
      request,
      false,
      'error',
      null,
      'profile_mutation_pending'
    );
  }
  const snapshot = await readProfileLibraryApplySnapshot(request, auth.faceit_player_id);

  if (snapshot.failure) return snapshot.failure;
  const marker = snapshot.marker;

  diagnostic.expected_revision = marker.revision;
  diagnostic.expected_asset_id = snapshot.profile?.asset_id;
  globalThis.FES_BACKGROUND_DIAGNOSTICS?.workerRecord?.('mutation-start', diagnostic);
  const headers = {
    Accept: 'application/json',
    // Без Content-Type браузер помечает строку как text/plain — Fastify
    // отдаёт её строкой, валидатор тела отвечает 400 -> «Расширение
    // отклонило некорректный запрос» (Админ, 2026-09-05).
    'Content-Type': 'application/json',
    Authorization: `Bearer ${auth.auth_session}`,
  };

  if (marker.etag) headers['If-Match'] = formatProfileCustomizationHttpEtag(marker.etag);

  try {
    response = await fetch(
      new URL(
        `/extension/profile-library/${encodeURIComponent(request.library_item_id)}/apply`,
        FES_ALLOWED_BACKEND
      ).href,
      {
        signal: AbortSignal.timeout(FES_BACKEND_FETCH_TIMEOUT_MS),
        method: FES_BACKEND_POST_METHOD,
        headers,
        // Сессия в теле — проверенный канал (Bearer-фолбэк оставлен).
        body: JSON.stringify({
          auth_session: auth.auth_session,
          client_id: await getExtensionClientId(),
        }),
      }
    );
  } catch {
    globalThis.FES_BACKGROUND_DIAGNOSTICS?.workerRecord?.('mutation-outcome', {
      ...diagnostic,
      outcome: 'unknown',
      reason: 'transport',
    });

    return createProfileLibraryBridgeResult(request, false, 'error', null, 'backend_unavailable');
  }

  if (!response.ok) {
    const failure = await response.json().catch(() => ({}));
    const errorCode = globalThis.FES_BACKGROUND_DIAGNOSTICS?.clean({
      error_code: failure?.error,
    }).error_code;
    const knownRefusal =
      failure?.mutation_outcome_known === true ||
      (response.status >= 400 && response.status < 500 && errorCode && errorCode !== 'other');

    globalThis.FES_BACKGROUND_DIAGNOSTICS?.workerRecord?.('server-response', {
      ...diagnostic,
      http_status: response.status,
      conflict: response.status === 412,
      error_code: failure?.error,
      outcome: knownRefusal ? 'rejected' : 'unknown',
    });

    return createAuthenticatedProfileLibraryBridgeHttpFailure(
      request,
      response.status,
      failure?.error
    );
  }
  let payload;

  try {
    payload = await response.json();
  } catch (error) {
    globalThis.FES_BACKGROUND_DIAGNOSTICS?.workerRecord?.('mutation-outcome', {
      ...diagnostic,
      http_status: response.status,
      outcome: 'unknown',
      reason: 'invalid-response',
    });
    throw error;
  }
  const data = normalizeCanonicalProfileLibraryApply(payload, request, auth.faceit_player_id);

  diagnostic.accepted_asset_id = payload?.profile?.asset_id;
  diagnostic.accepted_revision = payload?.revision ?? payload?.profile?.revision;

  globalThis.FES_BACKGROUND_DIAGNOSTICS?.workerRecord?.('server-response', {
    ...diagnostic,
    http_status: response.status,
    outcome: data ? 'accepted' : 'unknown',
    accepted_asset_id: payload?.profile?.asset_id,
    accepted_revision: payload?.revision ?? payload?.profile?.revision,
    reason: data ? 'accepted' : 'invalid-response',
  });

  if (!data) {
    return createProfileLibraryBridgeResult(request, false, 'error', null, 'invalid_response');
  }

  try {
    await storeCanonicalProfileLibraryApply(data.profile, diagnostic);
  } catch {
    return createProfileLibraryBridgeResult(
      request,
      false,
      'error',
      null,
      'reconciliation_required'
    );
  }

  return createProfileLibraryBridgeResult(request, true, data.no_op ? 'noop' : 'ok', data);
}

async function readProfileLibraryApplySnapshot(request, faceitPlayerId) {
  try {
    const snapshot = await readProfileCustomizationCloudSnapshot(faceitPlayerId);

    return {
      marker: snapshot.marker,
      profile: snapshot.profile,
    };
  } catch (error) {
    const statusCode = Number(error?.statusCode);

    return {
      failure: Number.isInteger(statusCode)
        ? await createAuthenticatedProfileLibraryBridgeHttpFailure(request, statusCode)
        : createProfileLibraryBridgeResult(request, false, 'error', null, 'backend_unavailable'),
    };
  }
}

function createProfileLibraryBridgeHttpFailure(request, statusCode, serverError = '') {
  if (statusCode === 401) {
    return createProfileLibraryBridgeResult(
      request,
      false,
      'reconnect_required',
      null,
      'auth_required'
    );
  }
  if ([403, 404, 410].includes(statusCode)) {
    if (statusCode === 403 && serverError === 'premium_required_for_library_background') {
      return createProfileLibraryBridgeResult(
        request,
        false,
        'denied',
        null,
        'premium_required_for_library_background'
      );
    }

    return createProfileLibraryBridgeResult(request, false, 'denied', null, 'request_denied');
  }
  if (statusCode === 400) {
    return createProfileLibraryBridgeResult(
      request,
      false,
      'invalid_request',
      null,
      'invalid_request'
    );
  }
  if (statusCode === 412) {
    return createProfileLibraryBridgeResult(
      request,
      false,
      'stale_revision',
      null,
      'profile_revision_precondition_failed'
    );
  }

  return createProfileLibraryBridgeResult(request, false, 'error', null, 'backend_unavailable');
}

async function createAuthenticatedProfileLibraryBridgeHttpFailure(
  request,
  statusCode,
  serverError = ''
) {
  if (statusCode === 401) {
    await clearFaceitAuthSession();
  }

  return createProfileLibraryBridgeHttpFailure(request, statusCode, serverError);
}

function normalizeOwnProfileLibraryItems(value) {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    value.library_contract !== 'profile_library_items_v1' ||
    !Array.isArray(value.items)
  ) {
    return null;
  }

  const items = value.items.map(normalizeOwnProfileLibraryItem);

  return items.every(Boolean) ? { library_contract: 'profile_library_items_v1', items } : null;
}

function normalizeOwnProfileLibraryItem(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const libraryItemId = normalizeProfileLibraryItemId(value.library_item_id);
  const status = String(value.status || '').trim();

  if (!libraryItemId || !['published', 'pending', 'rejected', 'disabled'].includes(status)) {
    return null;
  }

  const item = {
    library_item_id: libraryItemId,
    customization_id: libraryItemId,
    status,
    library_status: status,
    actionable: status === 'published' && value.actionable === true,
    source: 'profile_library_item',
  };
  const assetUrl = getAllowedProfileLibraryAssetUrl(value.asset_url);
  const settings = sanitizeProfileLibraryBridgeValue(value.settings);
  const title = cleanOptionalString(value.title, 120);
  const tags = Array.isArray(value.tags)
    ? value.tags.filter((tag) => typeof tag === 'string' && tag).slice(0, 5)
    : [];

  if (assetUrl) item.asset_url = assetUrl;
  if (settings && typeof settings === 'object' && !Array.isArray(settings))
    item.settings = settings;
  if (title) item.title = title;
  if (tags.length) item.tags = tags;
  for (const key of ['submitted_at', 'updated_at', 'published_at']) {
    const timestamp = cleanOptionalString(value[key], 64);

    if (timestamp) item[key] = timestamp;
  }

  return item;
}

function normalizeCanonicalProfileLibraryApply(value, request, faceitPlayerId) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  if (normalizeProfileLibraryItemId(value.library_item_id) !== request.library_item_id) return null;
  const profile = normalizeCanonicalProfileLibraryProfile(
    value.profile,
    faceitPlayerId,
    request.library_item_id
  );

  if (!profile || typeof value.no_op !== 'boolean') return null;
  const revision = Number(value.revision ?? profile.revision);
  const etag = cleanOptionalString(value.etag ?? profile.etag, 160);

  return {
    library_item_id: request.library_item_id,
    profile,
    revision: Number.isSafeInteger(revision) && revision > 0 ? revision : profile.revision,
    etag: etag || profile.etag,
    no_op: value.no_op,
  };
}

function normalizeCanonicalProfileLibraryProfile(
  value,
  faceitPlayerId,
  fallbackLibraryItemId = ''
) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const profilePlayerId = cleanOptionalString(value.faceit_player_id, 128);

  if (
    value.profile_contract !== 'player_profile_customizations_v1' ||
    value.source !== 'profile_library_apply' ||
    value.status !== 'active' ||
    !profilePlayerId ||
    profilePlayerId !== faceitPlayerId
  ) {
    return null;
  }

  const assetUrl = getAllowedProfileLibraryAssetUrl(
    value.asset_url || value.asset_descriptor?.asset_url || value.asset_descriptor?.url
  );
  const settings = sanitizeProfileLibraryBridgeValue(value.settings);
  const revision = Number(value.revision);
  const etag = cleanOptionalString(value.etag, 160);
  const libraryItemId = normalizeProfileLibraryItemId(
    value.library_item_id ?? fallbackLibraryItemId
  );

  if (!assetUrl || !settings || typeof settings !== 'object' || Array.isArray(settings))
    return null;

  return {
    profile_contract: 'player_profile_customizations_v1',
    faceit_player_id: profilePlayerId,
    asset_url: assetUrl,
    settings,
    source: 'profile_library_apply',
    status: 'active',
    revision: Number.isSafeInteger(revision) && revision > 0 ? revision : null,
    etag: etag || null,
    ...(libraryItemId ? { library_item_id: libraryItemId } : {}),
  };
}

async function storeCanonicalProfileLibraryApply(profile, diagnostic) {
  await storeAcceptedProfileCustomizationMutation(
    { profile },
    profile.faceit_player_id,
    diagnostic
  );
}

async function storeAcceptedProfileCustomizationMutation(data, faceitPlayerId, diagnostic) {
  if (!(await storeProfileCustomizationCloudState(data, faceitPlayerId, diagnostic))) {
    throw new Error('Получен устаревший результат изменения фона; обновите профиль');
  }

  const profile = readProfileCustomizationProfile(data);
  const activeAssetUrl = getAllowedProfileLibraryAssetUrl(
    profile?.asset_url || profile?.asset_descriptor?.asset_url || profile?.asset_descriptor?.url
  );

  if (activeAssetUrl && (profile?.status || 'active') === 'active') {
    await extensionApi.storage.local
      .set({ fesRatingBackgroundSavedAt: Date.now() })
      .catch(() => {});
  }

  try {
    await extensionApi.storage.local.remove(FES_LEGACY_PROFILE_CUSTOMIZATION_STORAGE_KEYS);
  } catch {
    await purgeLegacyProfileCustomizationLocalAuthority();
  }
}

async function writeAcceptedProfileCustomizationCache(data, faceitPlayerId) {
  const profile = data?.profile || data?.customization || data?.active_customization || data;

  if (!profile || typeof profile !== 'object' || Array.isArray(profile)) return;

  const assetUrl = getAllowedProfileLibraryAssetUrl(
    profile?.asset_url || profile?.asset_descriptor?.asset_url || profile?.asset_descriptor?.url
  );

  if (!assetUrl) return;
  pendingRequests.delete(`/extension/profile-customizations/${encodeURIComponent(faceitPlayerId)}`);
  pendingRequests.delete(
    `/extension/own-profile-customizations/${encodeURIComponent(faceitPlayerId)}`
  );
  const cachedProfile = {
    customization: {
      ...profile,
      profile_contract: 'player_profile_customizations_v1',
      faceit_player_id: faceitPlayerId,
      asset_url: assetUrl,
      source: profile?.source || 'synced_profile',
      status: profile?.status || 'active',
    },
  };

  await writeCache(
    `/extension/profile-customizations/${encodeURIComponent(faceitPlayerId)}`,
    cachedProfile,
    FES_CACHE_POLICIES.profileCustomization
  );
  await writeCache(
    `/extension/own-profile-customizations/${encodeURIComponent(faceitPlayerId)}`,
    cachedProfile,
    FES_CACHE_POLICIES.profileCustomization
  );
}

async function storeProfileCustomizationCloudState(data, faceitPlayerId, diagnostic = {}) {
  // Serialize marker and cache writes so a delayed status cannot undo a mutation.
  const operation = async () => {
    const marker = normalizeProfileCustomizationCloudMarker(data, faceitPlayerId);
    const profile = readProfileCustomizationProfile(data);
    const stored = await extensionApi.storage.local.get([
      FES_PROFILE_CUSTOMIZATION_CLOUD_REVISION_STORAGE_KEY,
      FES_PROFILE_CUSTOMIZATION_CLOUD_ETAG_STORAGE_KEY,
    ]);
    const current = normalizeProfileCustomizationCloudMarker(
      {
        revision: stored[FES_PROFILE_CUSTOMIZATION_CLOUD_REVISION_STORAGE_KEY],
        etag: stored[FES_PROFILE_CUSTOMIZATION_CLOUD_ETAG_STORAGE_KEY],
      },
      faceitPlayerId
    );

    if (
      (!marker.revision && profile) ||
      (current.revision && (!marker.revision || marker.revision < current.revision))
    ) {
      globalThis.FES_BACKGROUND_DIAGNOSTICS?.workerRecord?.('response-discarded', {
        ...diagnostic,
        target_profile: faceitPlayerId,
        outcome: 'discarded',
        accepted_asset_id: profile?.asset_id || diagnostic?.accepted_asset_id,
        accepted_revision: marker.revision,
        current_revision: current.revision,
        reason: !marker.revision ? 'revision-missing' : 'revision-older',
      });

      return false;
    }
    const next = {};

    if (marker.revision)
      next[FES_PROFILE_CUSTOMIZATION_CLOUD_REVISION_STORAGE_KEY] = marker.revision;
    if (marker.etag) next[FES_PROFILE_CUSTOMIZATION_CLOUD_ETAG_STORAGE_KEY] = marker.etag;
    if (Object.keys(next).length) await extensionApi.storage.local.set(next);
    try {
      await writeAcceptedProfileCustomizationCache(data, faceitPlayerId);
      if (
        !getAllowedProfileLibraryAssetUrl(
          profile?.asset_url ||
            profile?.asset_descriptor?.asset_url ||
            profile?.asset_descriptor?.url
        )
      ) {
        await removeProfileCustomizationCache(faceitPlayerId);
      }
    } catch {
      // The server accepted the mutation and its revision is persisted above.
      // Cache failure must not turn that acknowledgement into a failed save.
      await removeProfileCustomizationCache(faceitPlayerId).catch(() => {});
      recordExtensionDiagnostic({ category: 'moderation', status: 'profile-cache-write-error' });
    }

    globalThis.FES_BACKGROUND_DIAGNOSTICS?.workerRecord?.('response-applied', {
      ...diagnostic,
      target_profile: faceitPlayerId,
      outcome: 'accepted',
      reason: 'accepted',
      accepted_asset_id: profile?.asset_id || diagnostic?.accepted_asset_id,
      accepted_revision: marker.revision,
    });

    return true;
  };
  const pending = profileCustomizationCloudOperation.then(operation, operation);

  profileCustomizationCloudOperation = pending.catch(() => {});

  return pending;
}

async function readProfileCustomizationCloudSnapshot(faceitPlayerId) {
  // Receipt recovery itself needs this revision comparison. Fetch canonical
  // state without recursively recovering the marker it is still settling.
  const status = await getProfileCustomizationStatus(false);

  return {
    marker: normalizeProfileCustomizationCloudMarker(status, faceitPlayerId),
    profile: readProfileCustomizationProfile(status),
  };
}

function readProfileCustomizationProfile(data) {
  const profile = data?.profile || data?.customization || data?.active_customization || null;

  return profile && typeof profile === 'object' && !Array.isArray(profile) ? profile : null;
}

function normalizeProfileCustomizationCloudMarker(data, faceitPlayerId) {
  const profile = readProfileCustomizationProfile(data) || data || {};
  const revision = Number(data?.revision ?? profile.revision);
  const etag = cleanOptionalString(data?.etag ?? profile.etag, 160);
  const expectedEtag =
    cleanOptionalString(faceitPlayerId, 128) && Number.isSafeInteger(revision) && revision > 0
      ? `profile:${faceitPlayerId}:${revision}`
      : '';

  return {
    revision: expectedEtag && etag === expectedEtag ? revision : null,
    etag: expectedEtag && etag === expectedEtag ? etag : null,
  };
}

function formatProfileCustomizationHttpEtag(etag) {
  return `"${String(etag).replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`;
}

async function purgeLegacyProfileCustomizationLocalAuthority() {
  try {
    await extensionApi.storage.local.remove(FES_LEGACY_PROFILE_CUSTOMIZATION_STORAGE_KEYS);
  } catch {
    // A later accepted mutation repeats the same cleanup.
  }
}

function sanitizeProfileLibraryBridgeValue(value, depth = 0) {
  if (depth > 5) return null;
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string') return value.length <= 1000 ? value : value.slice(0, 1000);
  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item) => sanitizeProfileLibraryBridgeValue(item, depth + 1));
  }
  if (!value || typeof value !== 'object') return null;

  return Object.fromEntries(
    Object.entries(value)
      .slice(0, 50)
      .filter(
        ([key]) =>
          /^[a-zA-Z0-9_-]{1,64}$/.test(key) &&
          !/token|secret|auth|cookie|session|password|header/i.test(key)
      )
      .map(([key, item]) => [key, sanitizeProfileLibraryBridgeValue(item, depth + 1)])
  );
}

function getAllowedProfileLibraryAssetUrl(value) {
  try {
    const url = new URL(String(value || '').trim());

    return url.protocol === 'https:' && FES_PROFILE_LIBRARY_ALLOWED_ASSET_ORIGINS.has(url.origin)
      ? url.href
      : '';
  } catch {
    return '';
  }
}

function normalizeProfileLibraryBridgeRequest(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  // premium_status/premium_pay (2026-09-07): без них в списках SW браковал
  // запросы /premium-страницы ещё до auth-гарда — страница видела только
  // invalid_response («Платёж сейчас недоступен»), до сервера не доходило.
  const op = BRIDGE_LIBRARY_OPS.includes(value.op) ? value.op : '';
  const expectedKeys = {
    apply: ['bridge_version', 'library_item_id', 'op', 'request_id'],
    premium_pay: ['bridge_version', 'op', 'request_id', 'tariff_id', 'idempotency_key'],
  }[op] || ['bridge_version', 'op', 'request_id'];
  const actualKeys = Object.keys(value).sort();

  if (
    value.bridge_version !== FES_PROFILE_LIBRARY_BRIDGE_VERSION ||
    !op ||
    actualKeys.length !== expectedKeys.length ||
    !actualKeys.every((key, index) => key === [...expectedKeys].sort()[index])
  ) {
    return null;
  }

  const requestId = normalizeProfileLibraryRequestId(value.request_id);

  if (!requestId) return null;
  if (op === 'apply') {
    const libraryItemId = normalizeProfileLibraryItemId(value.library_item_id);

    return libraryItemId
      ? {
          bridge_version: FES_PROFILE_LIBRARY_BRIDGE_VERSION,
          request_id: requestId,
          op,
          library_item_id: libraryItemId,
        }
      : null;
  }
  if (op === 'premium_pay') {
    const tariffId = String(value.tariff_id || '');
    const idempotencyKey = String(value.idempotency_key || '');

    return /^[a-z0-9_]{1,32}$/.test(tariffId) &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyKey)
      ? {
          bridge_version: FES_PROFILE_LIBRARY_BRIDGE_VERSION,
          request_id: requestId,
          op,
          tariff_id: tariffId,
          idempotency_key: idempotencyKey,
        }
      : null;
  }

  return {
    bridge_version: FES_PROFILE_LIBRARY_BRIDGE_VERSION,
    request_id: requestId,
    op,
  };
}

function createProfileLibraryBridgeResult(request, ok, status, data = null, error = '') {
  const result = {
    bridge_version: FES_PROFILE_LIBRARY_BRIDGE_VERSION,
    request_id: normalizeProfileLibraryRequestId(request?.request_id),
    op: BRIDGE_LIBRARY_OPS.includes(request?.op) ? request.op : 'auth_state',
    ok: Boolean(ok),
    status,
  };

  if (data && typeof data === 'object' && !Array.isArray(data)) result.data = data;
  if (/^[a-z0-9_]{1,64}$/.test(error)) result.error = error;

  return result;
}

function normalizeProfileLibraryRequestId(value) {
  const requestId = String(value || '').trim();

  return /^[a-zA-Z0-9._:-]{1,128}$/.test(requestId) ? requestId : '';
}

function normalizeProfileLibraryItemId(value) {
  const libraryItemId = String(value || '').trim();

  return /^[a-zA-Z0-9_-]{3,64}$/.test(libraryItemId) ? libraryItemId : '';
}

function isAllowedProfileLibraryBridgeSender(sender, allowAudioLibrary = false, operation = null) {
  try {
    const url = new URL(sender?.url || '');

    // Пресет-ссылки «Поделиться» кладут ?bg=…&c=… в URL (2026-09-04):
    // query/hash — легальное состояние страницы. Требование search===''/
    // hash==='' отбраковывало отправителя и чип показывал «Нет сессии»
    // при живой авторизации. Строгими остаются origin+path+своё расширение.
    const allowedSender =
      Boolean(chrome.runtime.id) &&
      sender?.id === chrome.runtime.id &&
      url.origin === FES_PROFILE_LIBRARY_PAGE_ORIGIN &&
      (FES_PROFILE_LIBRARY_PAGE_PATHS.has(url.pathname) ||
        (allowAudioLibrary && url.pathname === '/audio-library/'));

    if (!allowedSender || operation === null) return allowedSender;
    // Result pages only read/reconcile an existing payment. They cannot start
    // a purchase or change the profile, even with a previously cached request ID.
    const operations = {
      '/profile-library/': [
        'auth_state',
        'own_list',
        'apply',
        'premium_status',
        'open_customization',
        'try_on',
      ],
      '/audio-library/': ['open_customization'],
      '/premium/': ['auth_state', 'premium_status', 'premium_pay', 'open_customization'],
      '/premium/success/': ['auth_state', 'premium_status', 'premium_sync'],
      '/premium/fail/': ['auth_state', 'premium_status', 'premium_sync'],
    };

    return operations[url.pathname]?.includes(operation) === true;
  } catch {
    return false;
  }
}

async function redirectFaceitAuthTabToProfile(state, previousState) {
  if (state.status !== 'connected') return null;
  const sessionGeneration = faceitAuthSessionGeneration;

  if (!(await readFaceitAuthSession()) || sessionGeneration !== faceitAuthSessionGeneration) {
    return null;
  }
  const requestId = String(state.auth_request_id || '').trim();
  const nickname = String(state.nickname || '').trim();
  const tabId = Number(state.auth_tab_id || previousState.auth_tab_id) || 0;

  if (!requestId || !nickname || previousState.auth_redirected_request_id === requestId)
    return null;
  if (faceitAuthRedirectClaims.has(requestId)) return null;
  faceitAuthRedirectClaims.add(requestId);
  const currentState = await readFaceitAuthState();

  if (currentState.auth_redirected_request_id === requestId) return null;
  // The success page shows a checkmark, then opens
  // https://www.faceit.com/ru/players/<nickname> itself.
  const profileUrl = `${FES_FACEIT_AUTH_SUCCESS_PAGE_URL}?nickname=${encodeURIComponent(nickname)}`;
  // An account that never had a background (status 'none', not a removed one)
  // opens its profile with a first background to keep in one click. The status
  // is read alongside the redirect, so a slow or failed read only skips the offer.
  const neverCustomized = getProfileCustomizationStatus(false).then(
    (status) => status?.effective_status === 'none',
    () => false
  );
  let profileTab = null;

  try {
    profileTab = await extensionApi.tabs.update(tabId, { url: profileUrl, active: true });
  } catch {
    profileTab = await extensionApi.tabs.create({ url: profileUrl });
  }
  const profileTabId = profileTab?.id || tabId;

  void neverCustomized
    .then((offer) => offer && profileTryOnWorker?.offerFirstBackground(profileTabId))
    .catch(() => {});

  return writeFaceitAuthState(
    {
      ...state,
      auth_tab_id: profileTabId,
      auth_redirected_request_id: requestId,
    },
    sessionGeneration
  );
}

// One writer also serializes snapshots and clear. A reply acknowledges persistence,
// never an in-memory receipt. No timer/keepalive; one microtask batches a burst.
let diagnosticWriteChain = Promise.resolve();
let diagnosticFlushScheduled = false;
let diagnosticPending = { items: [], dropped: 0 };
let diagnosticDropped = 0;
let diagnosticQueued = 0;

function isDiagnosticPopupSender(sender) {
  return (
    sender?.id === chrome.runtime.id &&
    Boolean(sender?.url) &&
    sender.url === chrome.runtime.getURL?.('popup.html')
  );
}

function isDiagnosticSender(sender) {
  return (
    isDiagnosticPopupSender(sender) ||
    (isFaceitSender(sender) && sender.frameId === 0) ||
    isAllowedProfileLibraryBridgeSender(sender)
  );
}

function diagnosticStorageGet() {
  return new Promise((resolve, reject) =>
    chrome.storage.local.get(
      [FES_BACKGROUND_DIAGNOSTIC_LOG_STORAGE_KEY, 'fesDiagnosticCoverage'],
      (stored) =>
        chrome.runtime.lastError ? reject(new Error('diagnostic_read_failed')) : resolve(stored)
    )
  );
}

function diagnosticStorageSet(value) {
  return new Promise((resolve, reject) =>
    chrome.storage.local.set(value, () =>
      chrome.runtime.lastError ? reject(new Error('diagnostic_write_failed')) : resolve()
    )
  );
}

function diagnosticEquivalent(a, b) {
  return (
    a?.category === b?.category &&
    a?.status === b?.status &&
    a?.count === b?.count &&
    a?.period === b?.period &&
    b.received_at - (a.last_received_at || a.received_at) <= 30000 &&
    JSON.stringify(a.details) === JSON.stringify(b.details)
  );
}

function recordExtensionDiagnostic(entry = {}, sender = null) {
  try {
    const row = sanitizeDiagnosticEntry(entry);

    if (!sender) {
      row.ts ||= row.received_at;
      row.details = globalThis.FES_BACKGROUND_DIAGNOSTICS.clean({
        producer: 'worker',
        producer_version: globalThis.FES_BACKGROUND_DIAGNOSTICS.version,
        producer_build: globalThis.FES_BACKGROUND_DIAGNOSTICS.build,
        ...row.details,
      });
    }
    const previous = diagnosticPending.items.at(-1);

    if (previous && diagnosticEquivalent(previous.row, row)) {
      previous.row.repeats = Math.min(1000000, (previous.row.repeats || 1) + 1);
      previous.row.last_received_at = row.received_at;
      previous.row.last_ts = row.ts;

      return previous.promise;
    }
    if (diagnosticQueued >= 128) {
      const candidates = diagnosticPending.items.map((item) => item.row);
      const discardIndex = candidates.length
        ? globalThis.FES_BACKGROUND_DIAGNOSTICS.evictionIndex(
            [...candidates, row],
            candidates.length
          )
        : -1;

      if (discardIndex < 0 || discardIndex === candidates.length) {
        if (diagnosticPending.items.length) diagnosticPending.dropped++;
        else diagnosticDropped++;

        return Promise.resolve(false);
      }
      const removed = diagnosticPending.items.splice(discardIndex, 1)[0];

      diagnosticPending.dropped += removed.row.repeats || 1;
      diagnosticQueued--;
      removed.resolve(false);
    }
    let resolve;
    const promise = new Promise((done) => {
      resolve = done;
    });

    diagnosticQueued++;
    diagnosticPending.items.push({ row, promise, resolve });
    if (!diagnosticFlushScheduled) {
      diagnosticFlushScheduled = true;
      const batch = diagnosticPending;

      diagnosticWriteChain = diagnosticWriteChain
        .catch(() => {})
        .then(() => flushDiagnosticBatch(batch));
    }

    return promise;
  } catch {
    return Promise.resolve(false);
  }
}

function sealDiagnosticBatch() {
  diagnosticPending = { items: [], dropped: 0 };
  diagnosticFlushScheduled = false;
}

async function flushDiagnosticBatch(pending) {
  if (pending === diagnosticPending) sealDiagnosticBatch();
  const batch = pending.items;
  const dropped = diagnosticDropped + pending.dropped;

  diagnosticDropped = 0;
  if (!batch.length) return;
  try {
    const stored = await diagnosticStorageGet();
    const helper = globalThis.FES_BACKGROUND_DIAGNOSTICS;
    const old = stored[FES_BACKGROUND_DIAGNOSTIC_LOG_STORAGE_KEY];
    const rows = helper.projectLogs(old);
    const coverage = helper.cleanCoverage(stored.fesDiagnosticCoverage);

    coverage.legacy =
      coverage.legacy === true || (Array.isArray(old) && old.length > 0 && coverage.schema !== 2);
    coverage.schema = 2;
    coverage.dropped = (coverage.dropped || 0) + dropped;
    for (const { row } of batch) {
      coverage.first_received_at ||= row.received_at;
      coverage.last_received_at = row.last_received_at || row.received_at;
      coverage.coalesced = (coverage.coalesced || 0) + (row.repeats || 1) - 1;
      const last = rows.at(-1);

      if (last && diagnosticEquivalent(last, row)) {
        last.repeats = Math.min(1000000, (last.repeats || 1) + (row.repeats || 1));
        last.last_received_at = row.last_received_at || row.received_at;
        last.last_ts = row.last_ts || row.ts;
        coverage.coalesced++;
      } else rows.push(row);
    }
    const retained = helper.projectLogs(rows, false, FES_BACKGROUND_DIAGNOSTIC_LOG_MAX);

    coverage.evicted = (coverage.evicted || 0) + rows.length - retained.length;
    await diagnosticStorageSet({
      [FES_BACKGROUND_DIAGNOSTIC_LOG_STORAGE_KEY]: retained,
      fesDiagnosticCoverage: coverage,
    });
    diagnosticQueued -= batch.length;
    for (const item of batch) item.resolve(true);
  } catch {
    diagnosticDropped += dropped + batch.reduce((sum, item) => sum + (item.row.repeats || 1), 0);
    diagnosticQueued -= batch.length;
    for (const item of batch) item.resolve(false);
  }
}

function readDiagnosticSnapshot(automatic = false) {
  sealDiagnosticBatch();
  const operation = diagnosticWriteChain
    .catch(() => {})
    .then(async () => {
      const stored = await diagnosticStorageGet();
      const helper = globalThis.FES_BACKGROUND_DIAGNOSTICS;
      const raw = stored[FES_BACKGROUND_DIAGNOSTIC_LOG_STORAGE_KEY];
      const all = helper.projectLogs(raw);
      const rows = helper.projectLogs(all, automatic, automatic ? 32 : 80);
      const previous = helper.cleanCoverage(stored.fesDiagnosticCoverage);
      const times = rows.map((row) => row.received_at || row.ts).filter(Boolean);
      const endTimes = rows
        .map((row) => row.last_received_at || row.received_at || row.ts)
        .filter(Boolean);
      const coverage = {
        ...previous,
        schema: 2,
        captured_at: Date.now(),
        retained_count: rows.length,
        retained_from: times.length ? Math.min(...times) : 0,
        retained_to: endTimes.length ? Math.max(...endTimes) : 0,
        projection_omitted: all.length - rows.length,
        dropped: (previous.dropped || 0) + diagnosticDropped,
        legacy: previous.legacy === true || (all.length > 0 && previous.schema !== 2),
      };

      coverage.incomplete =
        coverage.legacy ||
        coverage.evicted > 0 ||
        coverage.dropped > 0 ||
        coverage.projection_omitted > 0;

      return { rows, coverage };
    });

  diagnosticWriteChain = operation.then(
    () => {},
    () => {}
  );

  return operation;
}

function clearDiagnosticLog() {
  sealDiagnosticBatch();
  const operation = diagnosticWriteChain
    .catch(() => {})
    .then(async () => {
      diagnosticDropped = 0;
      await diagnosticStorageSet({
        [FES_BACKGROUND_DIAGNOSTIC_LOG_STORAGE_KEY]: [],
        fesDiagnosticCoverage: { schema: 2 },
      });
    });

  diagnosticWriteChain = operation.then(
    () => {},
    () => {}
  );

  return operation;
}

function sanitizeDiagnosticEntry(entry = {}) {
  const helper = globalThis.FES_BACKGROUND_DIAGNOSTICS;
  const receipt = Date.now();
  const row = helper.project(entry) || helper.project({});

  // Unknown producer time stays unknown; receipt is not relabelled as occurrence.
  row.received_at = receipt;
  row.version = sanitizeDiagnosticText(chrome.runtime.getManifest?.().version || '', 16);
  row.details = helper.clean({
    ...row.details,
    worker_version: helper.version,
    worker_build: helper.build,
  });

  return row;
}

function recordBackgroundDiagnostic(status, details = {}) {
  try {
    if (
      status === 'server-response' &&
      details.outcome === 'rejected' &&
      ['profile_asset_file_missing'].includes(details.error_code)
    ) {
      globalThis.FES_BACKGROUND_DIAGNOSTICS?.automaticEvent(
        'profile_operation_refused',
        'background.js',
        'background.js:1:1',
        'worker'
      );
    }

    const entry = globalThis.FES_BACKGROUND_DIAGNOSTICS?.entry(status, details, 'worker');

    if (entry) recordExtensionDiagnostic(entry);
  } catch {
    // Diagnostics must never affect a request or accepted state.
  }
}

function sanitizeDiagnosticText(value, maxLength) {
  return String(value || '')
    .replace(/https?:\/\/\S+/g, '[url]')
    .replace(/[A-Za-z0-9_-]{32,}/g, '[id]')
    .slice(0, maxLength);
}

/**
 * @param {unknown} value Stored or incoming status.
 * @returns {import('./types/faceit-auth.js').AuthStatus}
 */
function normalizeFaceitAuthStatus(value) {
  const status = String(value || '').trim();

  return status === 'pending' || status === 'connected' || status === 'error'
    ? status
    : 'disconnected';
}

function getFaceitReturnToUrl(value) {
  try {
    const url = new URL(String(value || ''));

    return url.origin === 'https://www.faceit.com' ? url.href : '';
  } catch {
    return '';
  }
}

async function getActiveTab() {
  if (!chrome.tabs?.query) return null;

  const tabs = await extensionApi.tabs.query({ active: true, lastFocusedWindow: true });

  return tabs?.[0] || null;
}

async function openProfileCustomizationPopup() {
  await extensionApi.storage.local.set({ activePopupTab: 'background' });
  if (!chrome.action?.openPopup) throw new Error('Popup API unavailable');
  await extensionApi.action.openPopup();
}

async function openActiveFaceitProfileBackgroundCropOverlay() {
  const tab = await getActiveTab();

  if (!tab?.id || !isFaceitTabUrl(tab.url)) {
    // Outside FACEIT (the welcome page, any other site) the editor opens on the
    // user's own profile in a new tab next to the current one.
    const profileTab = await extensionApi.tabs.create({
      url: await getOwnFaceitProfileUrl(),
      active: true,
      ...(Number.isInteger(tab?.index) ? { index: tab.index + 1 } : {}),
      ...(Number.isInteger(tab?.windowId) ? { windowId: tab.windowId } : {}),
    });

    void openProfileBackgroundCropOverlayWhenReady(profileTab?.id).catch(() => {});

    return;
  }
  const response = await extensionApi.tabs.sendMessage(tab.id, {
    type: 'fesProfileBackgroundCropOpen',
  });

  if (!response?.ok) throw new Error(response?.error || 'Не удалось открыть редактор фона');
}

// The connected account's profile; FACEIT itself when the nickname is unknown.
async function getOwnFaceitProfileUrl() {
  const { extension_language: language } = await readInterfaceLanguages();
  const authState = await readFaceitAuthState();
  const nickname = authState.status === 'connected' ? String(authState.nickname || '').trim() : '';

  return nickname
    ? `https://www.faceit.com/${language}/players/${encodeURIComponent(nickname)}`
    : `https://www.faceit.com/${language}`;
}

// The content script answers once the page has loaded; until then the message
// has no receiver. Stops when the tab closes or leaves FACEIT. Firefox reports
// a new tab as complete with an empty URL before its navigation starts.
async function openProfileBackgroundCropOverlayWhenReady(tabId) {
  if (!Number.isInteger(tabId)) return;
  const deadline = Date.now() + 30_000;

  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const tab = await extensionApi.tabs.get(tabId).catch(() => null);

    if (!tab) return;
    if (tab.status !== 'complete' || !tab.url || tab.url === 'about:blank') continue;
    if (!isFaceitTabUrl(tab.url)) return;
    const response = await extensionApi.tabs
      .sendMessage(tabId, { type: 'fesProfileBackgroundCropOpen' })
      .catch(() => null);

    if (response?.ok) return;
  }
}

function isFaceitTabUrl(value) {
  try {
    const url = new URL(String(value || ''));

    return url.origin === 'https://www.faceit.com';
  } catch {
    return false;
  }
}

function broadcastProfileCustomizationPreview(settings, previewActive = true) {
  const safeSettings = settings ? sanitizeProfileCustomizationSettings(settings) : null;

  chrome.tabs?.query?.({ url: ['https://*.faceit.com/*'] }, (tabs) => {
    for (const tab of tabs || []) {
      if (tab.id) {
        chrome.tabs.sendMessage(
          tab.id,
          {
            type: 'fesProfileCustomizationPreviewApply',
            settings: safeSettings,
            previewActive,
          },
          () => {
            const error = chrome.runtime.lastError;

            if (error && !/Receiving end does not exist/i.test(error.message)) {
              recordExtensionDiagnostic({
                category: 'profile-customization',
                status: 'preview-send-error',
              });
            }
          }
        );
      }
    }
  });
}

function sanitizeProfileLibrarySettings(settings) {
  return Object.fromEntries(
    Object.entries(sanitizeProfileCustomizationSettings(settings)).filter(
      ([key]) =>
        !key.startsWith('profileBackgroundEffect') &&
        ![
          'profileBackgroundMaterialMode',
          'profileBackgroundFontAsset',
          'profileBackgroundParallax',
          'profileBackgroundMatchHistoryResultOutlines',
          'profileBackgroundOutlineGlow',
          'profileBackgroundOutlineGlowIntensity',
          'profileBackgroundTextGlow',
          'profileBackgroundTextGlowIntensity',
          'profileBackgroundDesaturate',
        ].includes(key)
    )
  );
}

function sanitizeProfileCustomizationSettings(settings) {
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) return {};

  // Выключенные цвет текста и шрифт — отсутствие ключа: страница профиля держит
  // пустую строку, а сервер принимает только заданное значение.
  const optionalPatterns = {
    profileBackgroundTextColor: /^#[0-9a-f]{6}$/i,
    profileBackgroundFontAsset: /^[0-9a-f]{64}\.(woff2|woff|ttf|otf)$/,
  };

  return Object.fromEntries(
    Object.entries(settings).filter(
      ([key, value]) =>
        FES_PROFILE_BACKGROUND_SERVER_SETTING_KEYS.includes(key) &&
        (!Object.hasOwn(optionalPatterns, key) ||
          (typeof value === 'string' && optionalPatterns[key].test(value)))
    )
  );
}

async function getFaceitEloTimeline(playerId, size) {
  const cleanPlayerId = String(playerId || '').trim();
  const cleanSize = Math.max(1, Math.min(100, Math.floor(Number(size) || 50)));

  if (!/^[a-f0-9-]{32,36}$/i.test(cleanPlayerId)) {
    throw new Error('Invalid FACEIT player id');
  }

  const cacheKey = `${cleanPlayerId}:${cleanSize}`;
  const cached = await readEloTimelineCache(cacheKey);

  if (cached) return cached;

  const pendingKey = `faceit-elo-timeline:${cacheKey}`;

  if (pendingRequests.has(pendingKey)) return pendingRequests.get(pendingKey);

  const request = fetch(
    `https://api.faceit.com/stats/v1/stats/time/users/${cleanPlayerId}/games/cs2?size=${cleanSize}`,
    {
      signal: AbortSignal.timeout(FES_BACKEND_FETCH_TIMEOUT_MS),
      method: 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
      },
    }
  )
    .then(async (response) => {
      if (!response.ok) {
        throw new Error(`FACEIT API ${response.status}`);
      }

      const data = await response.json();

      if (Array.isArray(data) && data.length > 0) {
        await writeEloTimelineCache(cacheKey, data);
      }

      return data;
    })
    .catch(async (error) => {
      const stale = await readEloTimelineCache(cacheKey, { allowStale: true });

      if (stale) return stale;

      throw error;
    })
    .finally(() => {
      pendingRequests.delete(pendingKey);
    });

  pendingRequests.set(pendingKey, request);

  return request;
}

async function readEloTimelineCache(key, options = {}) {
  return readTypedCache({
    key,
    storageKey: `${FES_ELO_TIMELINE_CACHE_PREFIX}${key}`,
    policy: FES_CACHE_POLICIES.eloTimeline,
    cache: eloTimelineMemoryCache,
    options,
    logPath: `eloTimeline:${key}`,
  });
}

async function writeEloTimelineCache(key, data) {
  await writeTypedCache({
    key,
    storageKey: `${FES_ELO_TIMELINE_CACHE_PREFIX}${key}`,
    policy: FES_CACHE_POLICIES.eloTimeline,
    cache: eloTimelineMemoryCache,
    data,
    sourcePath: `eloTimeline:${key}`,
  });
}

function getCachePolicy(path) {
  if (/^\/player\/[^/?#]+\/identity$/.test(path)) return FES_CACHE_POLICIES.playerIdentity;
  if (/^\/match\/[^/?#]+\/lobby-stats(?:\?|$)/.test(path)) return FES_CACHE_POLICIES.lobbyStats;
  if (/^\/match\/[^/?#]+\/map-stats(?:\?|$)/.test(path)) return FES_CACHE_POLICIES.mapStats;
  if (/^\/player\/[^/]+\/profile-stats(?:\?|$)/.test(path)) return FES_CACHE_POLICIES.profileStats;
  if (/^\/extension\/profile-customizations\/[^/?#]+(?:\?|$)/.test(path))
    return FES_CACHE_POLICIES.profileCustomization;
  if (/^\/encounters(?:\?|$)/.test(path)) return FES_CACHE_POLICIES.encounters;

  return null;
}

function getCacheEntryState(entry, policy, now = Date.now()) {
  if (!entry || entry.schemaVersion !== FES_CACHE_SCHEMA_VERSION) return 'miss';
  if (entry.expiresAt && now < entry.expiresAt) return 'fresh';
  if (entry.staleUntil && now < entry.staleUntil) return 'stale';
  if (!entry.staleUntil && entry.updatedAt && now - entry.updatedAt < policy.staleTtlMs)
    return 'stale';

  return 'expired';
}

/**
 * Reads a typed extension cache entry from memory or chrome.storage.local.
 *
 * @param {{
 *   key: string;
 *   storageKey: string;
 *   policy: { ttlMs: number; staleTtlMs: number };
 *   cache: Map<string, any>;
 *   options?: { allowStale?: boolean };
 *   logPath?: string;
 * }} params Cache lookup parameters.
 * @returns {Promise<any>} Cached payload or null.
 */
async function readTypedCache({ key, storageKey, policy, cache, options = {}, logPath }) {
  const cached = /** @type {any} */ (cache.get(key));
  const cachedState = getCacheEntryState(cached, policy);

  if (
    (cachedState === 'fresh' || (options.allowStale && cachedState === 'stale')) &&
    isUsablePlayerIdentityCache(key, cached)
  ) {
    return cached.data;
  }

  let stored;

  try {
    stored = await extensionApi.storage.local.get(storageKey);
  } catch (error) {
    console.warn('[FACEIT ABSOLUTE] cache read failed', {
      path: logPath || key,
      message: error.message || String(error),
    });

    return null;
  }

  const value = /** @type {any} */ (stored[storageKey]);
  const valueState = getCacheEntryState(value, policy);

  if (valueState !== 'fresh' && (!options.allowStale || valueState !== 'stale')) return null;
  if (!isUsablePlayerIdentityCache(key, value)) return null;
  if (isPlayerIdentityPath(key)) {
    const current = cache.get(key);

    if (
      getCacheEntryState(current, policy) === 'fresh' &&
      isUsablePlayerIdentityCache(key, current)
    ) {
      return current.data;
    }
    // Tied observation timestamps cannot retire an already accepted alias.
    for (const [alias, entry] of cache) {
      if (
        isPlayerIdentityPath(alias) &&
        isUsablePlayerIdentityCache(alias, entry) &&
        entry.data.player.playerId === value.data.player.playerId &&
        normalizeNickname(entry.data.player.nickname) !==
          normalizeNickname(value.data.player.nickname) &&
        entry.updatedAt >= value.updatedAt
      ) {
        return null;
      }
    }
  }

  rememberTypedCacheEntry(cache, key, value);

  return value.data;
}

function rememberTypedCacheEntry(cache, key, entry) {
  cache.delete(key);
  cache.set(key, entry);

  if (isPlayerIdentityPath(key)) {
    prunePlayerIdentityMemoryCache(entry.data.player);

    return;
  }

  if (cache.size <= FES_MEMORY_CACHE_MAX_ENTRIES) return;
  const entries = [...cache.keys()].filter((cachedKey) => !isPlayerIdentityPath(cachedKey));

  for (const cachedKey of entries.slice(
    0,
    Math.max(0, entries.length - FES_MEMORY_CACHE_MAX_ENTRIES)
  )) {
    cache.delete(cachedKey);
  }
}

function maintainPersistentCache(storageKey = '', entry = null) {
  const pending = cacheStorageOperation.then(() => trimPersistentCache(storageKey, entry));

  cacheStorageOperation = pending.catch(() => {});

  return pending;
}

/**
 * @param {unknown} value Stored cache metadata to validate.
 * @returns {value is {schemaVersion: number, updatedAt: number, expiresAt: number, staleUntil: number, sourcePath?: string, data?: any, player?: any}}
 */
function isPersistentCacheEntry(value) {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    'schemaVersion' in value &&
    value.schemaVersion === FES_CACHE_SCHEMA_VERSION &&
    'updatedAt' in value &&
    typeof value.updatedAt === 'number' &&
    Number.isFinite(value.updatedAt) &&
    'expiresAt' in value &&
    typeof value.expiresAt === 'number' &&
    Number.isFinite(value.expiresAt) &&
    'staleUntil' in value &&
    typeof value.staleUntil === 'number' &&
    Number.isFinite(value.staleUntil)
  );
}

function getStoredCacheBytes(key, value) {
  const encoder = new TextEncoder();

  return encoder.encode(key).byteLength + encoder.encode(JSON.stringify(value)).byteLength;
}

async function trimPersistentCache(storageKey, entry) {
  if (storageKey && !FES_PERSISTENT_CACHE_KEY.test(storageKey)) {
    throw new Error('Invalid persistent cache key');
  }
  const storage = extensionApi.storage.local;
  const snapshot = typeof storage.getKeys === 'function' ? null : await storage.get(null);
  const keys = snapshot ? Object.keys(snapshot) : await storage.getKeys();
  const cacheKeys = keys.filter((key) => FES_PERSISTENT_CACHE_KEY.test(key));
  const stored = /** @type {Record<string, any>} */ (
    snapshot || (cacheKeys.length ? await storage.get(cacheKeys) : {})
  );
  const [totalBytes, cacheBytes] = await Promise.all([
    storage.getBytesInUse(null),
    cacheKeys.length ? storage.getBytesInUse(cacheKeys) : Promise.resolve(0),
  ]);
  const quota = Number(storage.QUOTA_BYTES) || 10 * 1024 * 1024;
  const budget = Math.max(
    0,
    Math.min(
      FES_PERSISTENT_CACHE_MAX_BYTES,
      quota - FES_STORAGE_RESERVED_BYTES - Math.max(0, totalBytes - cacheBytes)
    )
  );
  const now = Date.now();
  const remove = new Set();
  const retained = [];
  let retainedBytes = 0;

  for (const key of cacheKeys) {
    const value = stored[key];

    if (key === storageKey || !isPersistentCacheEntry(value) || value.staleUntil <= now) {
      remove.add(key);
      continue;
    }
    if (
      isPlayerIdentityPath(entry?.sourcePath || '') &&
      (isPlayerIdentityPath(value.sourcePath || '') ||
        key.startsWith(FES_PLAYER_STATS_CACHE_PREFIX)) &&
      (value.data?.player || value.player)?.playerId === entry.data.player.playerId &&
      normalizeNickname((value.data?.player || value.player)?.nickname) !==
        normalizeNickname(entry.data.player.nickname)
    ) {
      remove.add(key);
      continue;
    }
    const bytes = getStoredCacheBytes(key, value);

    retained.push({ key, bytes, updatedAt: value.updatedAt });
    retainedBytes += bytes;
  }
  const entryBytes = storageKey ? getStoredCacheBytes(storageKey, entry) : 0;
  const canStore = Boolean(storageKey) && entryBytes <= budget;
  const targetBytes = budget - (canStore ? entryBytes : 0);

  const writingIdentity = isPlayerIdentityPath(entry?.sourcePath || '');

  if (retainedBytes > targetBytes || writingIdentity) {
    retained.sort(
      (left, right) => left.updatedAt - right.updatedAt || left.key.localeCompare(right.key)
    );
  }
  if (writingIdentity) {
    const identities = retained.filter((item) =>
      isPlayerIdentityPath(stored[item.key]?.sourcePath || '')
    );

    for (const cached of identities.slice(
      0,
      Math.max(0, identities.length + 1 - FES_PLAYER_IDENTITY_CACHE_MAX_ENTRIES)
    )) {
      remove.add(cached.key);
      retainedBytes -= cached.bytes;
    }
  }
  for (const cached of retained) {
    if (remove.has(cached.key)) continue;
    if (retainedBytes <= targetBytes) break;
    remove.add(cached.key);
    retainedBytes -= cached.bytes;
  }
  // A replacement need not be removed first if it fits; set replaces it atomically.
  if (canStore) remove.delete(storageKey);
  if (remove.size) await storage.remove([...remove]);
  if (!canStore) return false;
  try {
    await storage.set({ [storageKey]: entry });

    return true;
  } catch (error) {
    // Another context may save settings concurrently. Cache remains optional:
    // keep the fetched response in memory and never retry a quota failure.
    if (/quota/i.test(String(error?.message || error))) return false;
    throw error;
  }
}

async function writeTypedCache({
  key,
  storageKey,
  policy,
  cache,
  data,
  sourcePath,
  identityRequestedAt = undefined,
}) {
  const now = Date.now();
  const entry = {
    data,
    updatedAt: now,
    expiresAt: now + policy.ttlMs,
    staleUntil: now + policy.staleTtlMs,
    schemaVersion: FES_CACHE_SCHEMA_VERSION,
    sourcePath,
    ...(isPlayerIdentityPath(key) ? { identityRequestedAt } : {}),
  };

  rememberTypedCacheEntry(cache, key, entry);
  await maintainPersistentCache(storageKey, entry);
}

// Кэш profile-stats до серверной версии с полем form (statsVersion 7) не имеет
// per-match W/L — герой-полоса расширения из него строится нативной таблицей
// (только видимые строки). Такие записи считаем устаревшими и перезабираем.
function isStaleProfileStatsCache(cacheKey, data) {
  if (!cacheKey.includes('/profile-stats')) return false;

  const periods = data?.periods ? Object.values(data.periods) : [];

  return !periods.length || periods.some((period) => !Array.isArray(period?.form));
}

// Зеркало серверного фильтра выключенных карт: SW-кэш map-stats живёт 45 минут
// НА matchId — без клиентского фильтра админ-переключение не видно в уже
// закэшированной панели текущего матча (Администратор, 2026-08-27: комната
// 1-4f693eb7 показывала overpass при чистом сервере).
let enabledMapIdsState = { at: 0, ids: null };

function isMatchMapStatsPath(path) {
  return /^\/match\/[^/?#]+\/map-stats(?:\?|$)/.test(String(path || ''));
}

function isMatchLobbyStatsPath(path) {
  return /^\/match\/[^/?#]+\/lobby-stats(?:\?|$)/.test(String(path || ''));
}

async function readEnabledMapIdsCached() {
  const now = Date.now();

  if (enabledMapIdsState.ids && now - enabledMapIdsState.at < 10_000) {
    return enabledMapIdsState.ids;
  }
  try {
    const config = await fetchBackend('/extension/config');

    void storeRuntimeConfig(config).catch(() => {});
    const ids = Array.isArray(config?.lobby?.enabled_maps)
      ? config.lobby.enabled_maps.filter((id) => typeof id === 'string')
      : null;

    enabledMapIdsState = { at: now, ids: ids ? new Set(ids) : null };
  } catch {
    enabledMapIdsState = { at: now, ids: enabledMapIdsState.ids };

    return enabledMapIdsState.ids;
  }

  return enabledMapIdsState.ids;
}

async function filterDisabledMapsForPath(path, data) {
  if (isMatchLobbyStatsPath(path)) return filterDisabledMapsInLobbyStats(data);
  if (!isMatchMapStatsPath(path)) return data;
  if (!data || !Array.isArray(data.maps) || data.maps.length === 0) return data;

  let enabled;

  try {
    enabled = await readEnabledMapIdsCached();
    // Первый serve ещё без сета (фетч конфига не удался) — одна повторная
    // попытка до fail-open, чтобы первый.paint панели не остался
    // нефильтрованным из-за секундного сбоя (verifier addendum 67).
    if (!enabled) enabled = await readEnabledMapIdsCached();
  } catch {
    return data;
  }
  if (!enabled || enabled.size === 0) return data;

  const maps = data.maps.filter((map) => !map?.id || enabled.has(map.id));

  return maps.length === data.maps.length ? data : { ...data, maps };
}

// lobby-stats несёт mapStats по периодам — зеркалим фильтр и в них.
async function filterDisabledMapsInLobbyStats(data) {
  if (!data?.mapStats || typeof data.mapStats !== 'object') return data;

  let enabled;

  try {
    enabled = await readEnabledMapIdsCached();
    if (!enabled) enabled = await readEnabledMapIdsCached();
  } catch {
    return data;
  }
  if (!enabled || enabled.size === 0) return data;

  let changed = false;
  const mapStats = Object.fromEntries(
    Object.entries(data.mapStats).map(([period, entry]) => {
      if (!entry || !Array.isArray(entry.maps) || entry.maps.length === 0) return [period, entry];
      const maps = entry.maps.filter((map) => !map?.id || enabled.has(map.id));

      if (maps.length !== entry.maps.length) changed = true;

      return [period, { ...entry, maps }];
    })
  );

  return changed ? { ...data, mapStats } : data;
}

async function getBackendJson(path, options = {}) {
  if (options.powerSavingGate && (await options.powerSavingGate()))
    throw new Error('match_power_saving');
  const cacheKey = normalizeBackendPath(path);
  const cachePolicy = getCachePolicy(cacheKey);
  const bypassCache = Boolean(options.bypassCache);
  const cachedPlayerStats = bypassCache ? null : await readPlayerStatsFromRequest(cacheKey);

  if (cachedPlayerStats && !isStaleProfileStatsCache(cacheKey, cachedPlayerStats)) {
    return cachedPlayerStats;
  }

  if (cachePolicy && !bypassCache) {
    const cached = await readCache(cacheKey, cachePolicy);

    if (
      cached &&
      !isStaleProfileStatsCache(cacheKey, cached) &&
      (!isMatchLobbyStatsPath(cacheKey) || shouldCacheBackendResponse(cacheKey, cached))
    ) {
      globalThis.FES_BACKGROUND_DIAGNOSTICS?.workerRead?.(cacheKey, cached, 'fresh-cache');

      return isPlayerIdentityPath(cacheKey)
        ? { ...cached, identityTiming: { source: 'browser-cache' } }
        : cached;
    }
  }

  if (options.powerSavingGate && (await options.powerSavingGate()))
    throw new Error('match_power_saving');
  if (pendingRequests.has(cacheKey)) return pendingRequests.get(cacheKey);
  // While the API is unreachable, the viewed profile's chain (player index →
  // identity → customization) answers from the cached copy at once instead of
  // waiting another FES_BACKEND_FETCH_TIMEOUT_MS per step; the optional player index
  // (its failure is never authoritative) fails at once. Other reads keep asking the
  // network, so one slow request cannot hold back fresh statistics.
  if (!bypassCache && Date.now() < backendUnreachableUntil) {
    if (/^\/extension\/player-index\?/.test(cacheKey)) {
      throw Object.assign(new Error('Backend unreachable'), { transport: true });
    }
    if (FES_OFFLINE_PROFILE_PATH.test(cacheKey)) {
      const cached = await readBackendFallback(cacheKey, cachePolicy, { transport: true });

      if (cached) return cached;
      // Nothing kept: fail at once so the page shows its stand-in without a wait.
      throw Object.assign(new Error('Backend unreachable'), { transport: true });
    }
  }

  const identityRequestedAt = isPlayerIdentityPath(cacheKey)
    ? performance.timeOrigin + performance.now()
    : undefined;
  const request = fetchBackend(path)
    .then(async (data) => {
      backendUnreachableUntil = 0;
      if (isPlayerIdentityPath(cacheKey) && !isValidPlayerIdentity(cacheKey, data)) {
        throw new Error('Invalid player identity response');
      }
      if (
        isPlayerIdentityPath(cacheKey) &&
        hasNewerPlayerIdentityAlias(data.player, identityRequestedAt)
      ) {
        throw new Error('Superseded player identity response');
      }
      globalThis.FES_BACKGROUND_DIAGNOSTICS?.workerRead?.(cacheKey, data, 'network');
      if (cachePolicy && shouldCacheBackendResponse(cacheKey, data)) {
        try {
          const write = async () => {
            if (pendingRequests.get(cacheKey) !== request) return;
            await writeCache(cacheKey, data, cachePolicy, identityRequestedAt);
            await writeDerivedPlayerStatsCache(cacheKey, data);
          };

          if (/^\/extension\/(?:own-)?profile-customizations\//.test(cacheKey)) {
            const operation = profileCustomizationCloudOperation.then(write, write);

            profileCustomizationCloudOperation = operation.catch(() => {});
            await operation;
          } else await write();
        } catch (error) {
          console.warn('[FACEIT ABSOLUTE] backend cache write failed', {
            path: cacheKey,
            message: error.message || String(error),
          });
        }
      }

      return data;
    })
    .catch(async (error) => {
      // Only the profile chain itself (and the heartbeat) judge reachability: one slow
      // aggregation, or the optional player index alone failing, must not cut off
      // identity and customization reads that still answer.
      if (error?.transport && FES_OFFLINE_PROFILE_PATH.test(cacheKey)) {
        backendUnreachableUntil = Date.now() + FES_BACKEND_UNREACHABLE_MS;
      }
      const stale = await readBackendFallback(cacheKey, cachePolicy, error);

      if (stale) return stale;

      throw error;
    })
    .finally(() => {
      if (pendingRequests.get(cacheKey) === request) pendingRequests.delete(cacheKey);
    });

  pendingRequests.set(cacheKey, request);

  return request;
}

/**
 * The cached copy that may stand in for a failed backend read.
 *
 * @param {string} cacheKey Normalized backend path.
 * @param {{ ttlMs: number; staleTtlMs: number } | null} cachePolicy Cache policy of the path.
 * @param {{ statusCode?: number; transport?: boolean } | undefined} error Failure being replaced.
 * @returns {Promise<any>} Cached payload or null.
 */
async function readBackendFallback(cacheKey, cachePolicy, error) {
  if (!cachePolicy) return null;
  let stale = null;

  if (isPlayerIdentityPath(cacheKey)) {
    // Only an unreachable or failing API may reuse the last known identity, so the
    // kept profile customization stays reachable offline; any HTTP 4xx answer (a
    // vanished or renamed nickname) and a rejected response stay authoritative.
    if (error?.transport || Number(error?.statusCode) >= 500) {
      const identity = await readOfflinePlayerIdentity(cacheKey);

      stale = identity && { ...identity, identityTiming: { source: 'stale-fallback' } };
    }
  } else {
    stale = await readCache(cacheKey, cachePolicy, { allowStale: true });
    if (stale && isMatchLobbyStatsPath(cacheKey) && !shouldCacheBackendResponse(cacheKey, stale)) {
      stale = null;
    }
  }
  if (stale) {
    globalThis.FES_BACKGROUND_DIAGNOSTICS?.workerRead?.(
      cacheKey,
      stale,
      'stale-fallback',
      error?.statusCode
    );
  }

  return stale;
}

/**
 * The last observed identity of a nickname, kept for offline use only: ordinary
 * reads accept an identity for FES_CACHE_POLICIES.playerIdentity.ttlMs alone.
 *
 * @param {string} path Normalized `/player/<nickname>/identity` path.
 * @returns {Promise<any>} Identity payload or null.
 */
async function readOfflinePlayerIdentity(path) {
  const storageKey = `${FES_CACHE_PREFIX}${path}`;
  let stored;

  try {
    stored = (await extensionApi.storage.local.get(storageKey))[storageKey];
  } catch {
    stored = null;
  }
  for (const entry of [memoryCache.get(path), stored]) {
    const state = getCacheEntryState(entry, FES_CACHE_POLICIES.playerIdentity);

    if (
      (state === 'fresh' || state === 'stale') &&
      isValidPlayerIdentity(path, entry.data) &&
      Number.isFinite(entry.updatedAt) &&
      entry.updatedAt <= Date.now() &&
      // A rename observed later retires this nickname (trimPersistentCache drops it).
      !hasNewerPlayerIdentityAlias(entry.data.player, entry.identityRequestedAt ?? entry.updatedAt)
    ) {
      return entry.data;
    }
  }

  return null;
}

function recordProfileBackgroundRead(path, data, readSource, httpStatus) {
  try {
    const match = /^\/extension\/(?:own-)?profile-customizations\/([^/?#]+)$/.exec(path);

    if (!match) return;
    globalThis.FES_BACKGROUND_DIAGNOSTICS?.workerRecord?.('profile-read', {
      ...globalThis.FES_BACKGROUND_DIAGNOSTICS?.profile(data),
      target_profile: decodeURIComponent(match[1]),
      surface: 'profile',
      operation: 'read',
      read_source: readSource,
      http_status: httpStatus,
    });
  } catch {
    /* Read diagnostics must not affect cache behavior. */
  }
}

async function fetchBackend(path) {
  const url = new URL(path, FES_ALLOWED_BACKEND);

  if (url.origin !== FES_ALLOWED_BACKEND) {
    throw new Error('Blocked backend origin');
  }

  // Таймаут (Админ, 2026-09-10, neiter): зависший GET держал карточку
  // вечной «Загрузкой» и занимал pendingRequests до рестарта SW — на
  // странице это выглядело пустой рамкой над карточкой встреч. 20с
  // хватает самым тяжёлым агрегациям (неитер ~1.6-5с).
  const controller = new AbortController();
  const abortTimer = setTimeout(() => controller.abort(), FES_BACKEND_FETCH_TIMEOUT_MS);
  let response;

  try {
    response = await fetch(url.href, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      const text = await response.text();
      const error = /** @type {Error & { statusCode: number }} */ (
        new Error(`Backend API ${response.status}: ${text || response.statusText}`)
      );

      error.statusCode = response.status;
      throw error;
    }

    return await response.json();
  } catch (error) {
    // No response at all (timeout, refused or broken connection) marks the API
    // unreachable; an HTTP answer proves it reachable.
    const transport = !response;

    if (error && error.name === 'AbortError') {
      throw Object.assign(
        new Error(`Backend request timed out after ${FES_BACKEND_FETCH_TIMEOUT_MS}ms: ${url.href}`),
        { transport }
      );
    }
    if (error && error.statusCode) throw error;

    throw Object.assign(
      new Error(`Failed to fetch ${url.href}: ${error.message || String(error)}`),
      { transport }
    );
  } finally {
    clearTimeout(abortTimer);
  }
}

function normalizeBackendPath(path) {
  const url = new URL(path, FES_ALLOWED_BACKEND);

  if (url.origin !== FES_ALLOWED_BACKEND) {
    throw new Error('Blocked backend origin');
  }

  if (isPlayerIdentityPath(url.pathname) && !url.search) {
    const nickname = normalizeNickname(decodeURIComponent(url.pathname.split('/')[2]));

    return `/player/${encodeURIComponent(nickname)}/identity`;
  }

  return `${url.pathname}${url.search}`;
}

function claimRoomChatDispatch(message, sender) {
  if (
    !isFaceitSender(sender) ||
    sender.frameId !== 0 ||
    !Number.isInteger(sender.tab?.id) ||
    sender.tab.id < 0 ||
    typeof message.roomId !== 'string' ||
    !/^[a-z0-9-]{1,80}$/i.test(message.roomId) ||
    typeof message.deliveryKey !== 'string' ||
    !message.deliveryKey.startsWith(`${message.roomId}:`) ||
    message.deliveryKey.length > 4096
  )
    return Promise.resolve(false);

  // Only the worker writes this key. Serialize read/write across all tabs and
  // persist before granting dispatch, so a worker restart cannot grant it twice.
  const operation = async () => {
    const storageKey = 'roomChatDispatchClaims';
    const stored = await extensionApi.storage.local.get(storageKey);
    const now = Date.now();
    const claims = (Array.isArray(stored[storageKey]) ? stored[storageKey] : []).filter(
      (entry) => typeof entry?.key === 'string' && entry.timestamp > now - FES_DAY_MS
    );

    if (claims.some((entry) => entry.key === message.deliveryKey)) return false;
    // A claim records a dispatch attempt, never confirmed delivery. Do not release
    // it on timeout/tab closure: the server may already have received the message.
    await extensionApi.storage.local.set({
      [storageKey]: [...claims.slice(-119), { key: message.deliveryKey, timestamp: now }],
    });

    return true;
  };
  const pending = roomChatDispatchOperation.then(operation, operation);

  roomChatDispatchOperation = pending.catch(() => {});

  return pending;
}

function isAllowedContentBackendPath(path) {
  if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//')) return false;
  try {
    const url = new URL(path, FES_ALLOWED_BACKEND);

    return (
      url.origin === FES_ALLOWED_BACKEND &&
      !url.hash &&
      (/^\/(?:player\/[^/]+\/(?:identity|profile-stats)|match\/[^/]+\/lobby-stats|encounters|extension\/profile-customizations\/[^/]+)$/.test(
        url.pathname
      ) ||
        (url.pathname === '/extension/player-index' && /^\?nicknames=[^&]+$/.test(url.search)))
    );
  } catch {
    return false;
  }
}

function isFaceitSender(sender) {
  try {
    const url = new URL(sender?.url || '');

    return (
      sender?.id === chrome.runtime.id &&
      url.protocol === 'https:' &&
      (url.hostname === 'faceit.com' || url.hostname.endsWith('.faceit.com'))
    );
  } catch {
    return false;
  }
}

/**
 * @param {unknown} data Untrusted API JSON.
 * @returns {asserts data is import('./types/demo-contracts.js').DemoSession}
 */
function assertDemoUploadSession(data) {
  if (
    !data ||
    typeof data !== 'object' ||
    Array.isArray(data) ||
    !('status' in data) ||
    data.status !== 'session_ready' ||
    !('uploadSessionId' in data) ||
    typeof data.uploadSessionId !== 'string' ||
    !data.uploadSessionId ||
    !('uploadSessionToken' in data) ||
    typeof data.uploadSessionToken !== 'string' ||
    !data.uploadSessionToken ||
    !('expiresAt' in data) ||
    typeof data.expiresAt !== 'string' ||
    !Number.isFinite(Date.parse(data.expiresAt)) ||
    !('uploader' in data) ||
    !data.uploader ||
    typeof data.uploader !== 'object' ||
    Array.isArray(data.uploader) ||
    !('playerId' in data.uploader) ||
    typeof data.uploader.playerId !== 'string' ||
    !data.uploader.playerId ||
    !('nickname' in data.uploader) ||
    typeof data.uploader.nickname !== 'string' ||
    !data.uploader.nickname
  ) {
    throw new Error('demo_upload_session_invalid_response');
  }
}

/**
 * @param {import('./types/demo-contracts.js').DemoSessionRequest} payload Profile identity hints.
 * @returns {Promise<import('./types/demo-contracts.js').DemoSession>}
 */
async function createDemoUploadSession(payload = {}) {
  // U2: сервер выдаёт сессию только под OAuth-сессией расширения, подписанной
  // на того же игрока. Без подключённого аккаунта — fail-fast с понятным кодом.
  const authSession = await readFaceitAuthSession();

  if (!authSession) throw new Error('auth_required');

  const response = await fetch(new URL('/demo-uploads/session', FES_ALLOWED_BACKEND).href, {
    signal: AbortSignal.timeout(FES_BACKEND_FETCH_TIMEOUT_MS),
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authSession}`,
    },
    body: JSON.stringify({
      nickname: String(payload.nickname || ''),
      visibleNickname: String(payload.visibleNickname || ''),
      playerId: String(payload.playerId || ''),
    }),
  });

  if (!response.ok) {
    throw createDemoUploadHttpError(await readDemoUploadError(response), response.status);
  }

  const data = /** @type {unknown} */ (await response.json());

  assertDemoUploadSession(data);

  return data;
}

async function readDemoUploadError(response) {
  const text = await response.text();
  const parsed = parseDemoUploadErrorBody(text);

  if (
    response.status === 404 &&
    parsed?.error === 'Not Found' &&
    parsed?.message?.includes('/demo-uploads')
  ) {
    return 'demo_upload_api_unavailable';
  }

  return parsed?.error || response.statusText || 'demo_upload_failed';
}

function parseDemoUploadErrorBody(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function createDemoUploadHttpError(message, status) {
  const error = /** @type {Error & { status?: number }} */ (new Error(message));

  error.status = status;

  return error;
}

/**
 * @param {string} stage Request stage name.
 * @param {string} path Endpoint requested from the backend.
 * @param {Error & { status?: number }} error Captured exception with optional HTTP status.
 */
function logDemoUploadRequestFailure(stage, path, error) {
  console.warn('[FACEIT ABSOLUTE] demo upload request failed', {
    stage,
    path,
    status: error.status || null,
    error: error.message || String(error),
  });
}

function shouldCacheBackendResponse(path, data) {
  if (!data || typeof data !== 'object') return false;
  if (isPlayerIdentityPath(path)) return isValidPlayerIdentity(path, data);
  // A 202 progress answer of a running encounter scan is never a result.
  if (/^\/encounters(?:\?|$)/.test(path) && data.status === 'pending') return false;
  if (/^\/match\/[^/?#]+\/map-stats(?:\?|$)/.test(path) && data?.refreshing) {
    return false;
  }
  if (/^\/match\/[^/?#]+\/lobby-stats(?:\?|$)/.test(path)) {
    const url = new URL(path, FES_ALLOWED_BACKEND);
    const periods = (url.searchParams.get('periods') || url.searchParams.get('period') || '5')
      .split(',')
      .map(Number);
    const hasPlayers = Array.isArray(data.players) && data.players.length > 0;

    return (
      !data.error &&
      periods.length > 0 &&
      periods.every((period) => [5, 10, 20].includes(period)) &&
      hasPlayers &&
      periods.every((period) => {
        const maps = data.mapStats?.[period];

        return Number(maps?.period) === period && Array.isArray(maps.maps) && maps.maps.length > 0;
      }) &&
      data.players.every((player) => periods.every((period) => Boolean(player.periods?.[period])))
    );
  }
  if (/^\/player\/[^/]+\/profile-stats(?:\?|$)/.test(path)) {
    return Boolean(data.player && data.periods);
  }
  if (/^\/extension\/profile-customizations\/[^/?#]+(?:\?|$)/.test(path)) {
    return Boolean(data && typeof data === 'object' && 'customization' in data);
  }

  return true;
}

async function readCache(path, policy, options = {}) {
  return readTypedCache({
    key: path,
    storageKey: `${FES_CACHE_PREFIX}${path}`,
    policy,
    cache: memoryCache,
    options,
    logPath: path,
  });
}

async function writeCache(path, data, policy, identityRequestedAt = undefined) {
  await writeTypedCache({
    key: path,
    storageKey: `${FES_CACHE_PREFIX}${path}`,
    policy,
    cache: memoryCache,
    data,
    sourcePath: path,
    identityRequestedAt,
  });
}

async function removeProfileCustomizationCache(faceitPlayerId) {
  const path = `/extension/profile-customizations/${encodeURIComponent(faceitPlayerId)}`;
  const ownPath = `/extension/own-profile-customizations/${encodeURIComponent(faceitPlayerId)}`;

  pendingRequests.delete(path);
  pendingRequests.delete(ownPath);
  memoryCache.delete(path);
  memoryCache.delete(ownPath);
  await extensionApi.storage.local.remove([
    `${FES_CACHE_PREFIX}${path}`,
    `${FES_CACHE_PREFIX}${ownPath}`,
  ]);
}

async function readPlayerStatsFromRequest(path) {
  const request = parsePlayerStatsRequest(path);

  if (!request) return null;

  const storageKey = `${FES_PLAYER_STATS_CACHE_PREFIX}${request.nickname}`;
  const stored = await extensionApi.storage.local.get(storageKey);
  const entry = /** @type {any} */ (stored[storageKey]);

  if (!entry || entry.schemaVersion !== FES_CACHE_SCHEMA_VERSION || Date.now() >= entry.expiresAt) {
    return null;
  }

  const player = normalizeCachedPlayer(entry.player);

  if (!player || player.elo === null) return null;

  const periods = {};

  for (const period of request.periods) {
    const periodStats = entry.periods?.[period];

    if (!periodStats || periodStats.statsVersion !== FES_PLAYER_STATS_VERSION) return null;
    periods[period] = periodStats;
  }

  return {
    player,
    periods,
  };
}

async function readCachedProfileCustomizationPlayerId(nickname) {
  const normalizedNickname = normalizeNickname(nickname);

  if (!normalizedNickname) return '';
  const identityPath = `/player/${encodeURIComponent(normalizedNickname)}/identity`;
  const identity = await readCache(identityPath, FES_CACHE_POLICIES.playerIdentity);

  return identity?.player?.playerId || '';
}

function hasNewerPlayerIdentityAlias(player, requestedAt) {
  for (const [key, entry] of memoryCache) {
    if (
      isPlayerIdentityPath(key) &&
      isUsablePlayerIdentityCache(key, entry) &&
      entry.data.player.playerId === player.playerId &&
      normalizeNickname(entry.data.player.nickname) !== normalizeNickname(player.nickname) &&
      (entry.identityRequestedAt ?? entry.updatedAt) > requestedAt
    ) {
      return true;
    }
  }

  return false;
}

function isPlayerIdentityPath(path) {
  return /^\/player\/[^/?#]+\/identity$/.test(path);
}

function isPlayerIdentityUuid(value) {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}

function isValidPlayerIdentity(path, data) {
  return (
    isPlayerIdentityPath(path) &&
    isPlayerIdentityUuid(data?.player?.playerId) &&
    normalizeNickname(data?.player?.nickname) ===
      normalizeNickname(decodeURIComponent(path.split('/')[2]))
  );
}

function isUsablePlayerIdentityCache(path, entry) {
  if (!isPlayerIdentityPath(path)) return true;
  const now = Date.now();

  return (
    isValidPlayerIdentity(path, entry?.data) &&
    Number.isFinite(entry.updatedAt) &&
    entry.updatedAt > 0 &&
    entry.updatedAt <= now &&
    entry.expiresAt <= entry.updatedAt + FES_CACHE_POLICIES.playerIdentity.ttlMs &&
    now - entry.updatedAt < FES_CACHE_POLICIES.playerIdentity.ttlMs &&
    entry.expiresAt > now
  );
}

function prunePlayerIdentityMemoryCache(player) {
  const identities = [];

  for (const [key, entry] of memoryCache) {
    if (!isPlayerIdentityPath(key)) continue;
    if (
      !isUsablePlayerIdentityCache(key, entry) ||
      (entry.data.player.playerId === player.playerId &&
        normalizeNickname(entry.data.player.nickname) !== normalizeNickname(player.nickname))
    ) {
      memoryCache.delete(key);
      continue;
    }
    identities.push(key);
  }
  for (const key of identities.slice(
    0,
    Math.max(0, identities.length - FES_PLAYER_IDENTITY_CACHE_MAX_ENTRIES)
  )) {
    memoryCache.delete(key);
  }
}

async function writeDerivedPlayerStatsCache(path, data) {
  const responseData = /** @type {any} */ (data);

  if (path.startsWith('/player/')) {
    await writePlayerStatsCache(responseData.player, responseData.periods);

    return;
  }

  if (!path.startsWith('/match/')) return;

  const players = Array.isArray(responseData.players) ? responseData.players : [];

  await Promise.all(
    players.map((player) => {
      return writePlayerStatsCache(
        {
          playerId: player.playerId,
          nickname: player.nickname,
          avatar: player.avatar || '',
          country: player.country || '',
          skillLevel: player.skillLevel ?? null,
          elo: normalizeElo(player.elo),
        },
        player.periods || (player.stats ? { [responseData.period || 5]: player.stats } : null)
      );
    })
  );
}

async function writePlayerStatsCache(player, periods) {
  if (!player?.nickname || !periods || !Object.keys(periods).length) return;

  const nickname = normalizeNickname(player.nickname);
  const storageKey = `${FES_PLAYER_STATS_CACHE_PREFIX}${nickname}`;
  const stored = await extensionApi.storage.local.get(storageKey);
  const existing = /** @type {any} */ (stored[storageKey] || {});
  const now = Date.now();
  const nextPlayer = {
    ...existing.player,
    ...player,
    nickname: player.nickname,
  };
  const nextElo = normalizeElo(player.elo);
  const existingElo = normalizeElo(existing.player?.elo);

  nextPlayer.elo = nextElo ?? existingElo;

  const entry = {
    player: nextPlayer,
    periods: {
      ...(existing.periods || {}),
      ...periods,
    },
    updatedAt: now,
    expiresAt: now + FES_CACHE_POLICIES.profileStats.ttlMs,
    staleUntil: now + FES_CACHE_POLICIES.profileStats.staleTtlMs,
    schemaVersion: FES_CACHE_SCHEMA_VERSION,
  };

  await maintainPersistentCache(storageKey, entry);
}

function parsePlayerStatsRequest(path) {
  const match = path.match(/^\/player\/([^/]+)\/profile-stats(?:\?(.*))?$/);

  if (!match) return null;

  const params = new URLSearchParams(match[2] || '');
  const periods = String(params.get('periods') || '5,10,20,50')
    .split(',')
    .map((value) => Number(value.trim()))
    .filter((value) => Number.isFinite(value) && value > 0);

  return {
    nickname: normalizeNickname(decodeURIComponent(match[1])),
    periods,
  };
}

function normalizeNickname(value) {
  return String(value || '')
    .trim()
    .toLowerCase();
}

function normalizeElo(value) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < 100 || parsed > 10000) return null;

  return parsed;
}

function normalizeCachedPlayer(player) {
  if (!player || typeof player !== 'object') return null;

  return {
    ...player,
    elo: normalizeElo(player.elo),
  };
}

if (typeof globalThis.importScripts === 'function') {
  globalThis.importScripts('src/shared/clan-tags.js', 'src/background/clan-tags.js');
}
