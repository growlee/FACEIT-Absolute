/**
 * Typed popup transport. Treat the permissive Chrome callback payload as unknown.
 *
 * @param {Exclude<import('./types/faceit-auth.js').AuthMessage, import('./types/faceit-auth.js').AuthCommands['fesFaceitAuthComplete']>} message Popup command.
 * @param {(response: import('./types/faceit-auth.js').AuthReply<'fesFaceitAuthStatusGet'>) => void} callback Validated response handler.
 */
function sendFaceitAuthMessage(message, callback) {
  chrome.runtime.sendMessage(message, (/** @type {unknown} */ response) => {
    if (chrome.runtime.lastError) {
      callback({ ok: false, error: chrome.runtime.lastError.message || 'Auth transport failed' });

      return;
    }
    callback(readFaceitAuthMessageReply(response));
  });
}

/**
 * @param {unknown} response Untrusted worker response.
 * @returns {import('./types/faceit-auth.js').AuthReply<'fesFaceitAuthStatusGet'>}
 */
function readFaceitAuthMessageReply(response) {
  if (response && typeof response === 'object' && 'ok' in response) {
    if (response.ok === false && 'error' in response && typeof response.error === 'string') {
      return {
        ok: false,
        error: response.error,
        ...('status' in response && typeof response.status === 'number'
          ? { status: response.status }
          : {}),
      };
    }
    if (response.ok === true && 'data' in response && isFaceitAuthUiState(response.data)) {
      return { ok: true, data: response.data };
    }
  }

  return { ok: false, error: 'Invalid FACEIT auth response' };
}

/**
 * @param {unknown} state Untrusted UI state.
 * @returns {state is import('./types/faceit-auth.js').AuthState}
 */
function isFaceitAuthUiState(state) {
  return Boolean(
    state &&
    typeof state === 'object' &&
    'status' in state &&
    (state.status === 'pending' ||
      state.status === 'connected' ||
      state.status === 'disconnected' ||
      state.status === 'error') &&
    'auth_request_id' in state &&
    typeof state.auth_request_id === 'string' &&
    'faceit_player_id' in state &&
    typeof state.faceit_player_id === 'string' &&
    'nickname' in state &&
    typeof state.nickname === 'string' &&
    'auth_tab_id' in state &&
    typeof state.auth_tab_id === 'number' &&
    'auth_redirected_request_id' in state &&
    typeof state.auth_redirected_request_id === 'string' &&
    (!('error' in state) || typeof state.error === 'string') &&
    (!('revocation_pending' in state) || typeof state.revocation_pending === 'boolean') &&
    !('auth_session' in state)
  );
}

(() => {
  // src/popup/dom-check.js found controls missing and already shows a reopen notice;
  // wiring a partial document would stop on the first missing control.
  if (globalThis.FES_POPUP_DOM_INCOMPLETE) return;
  const popupFaceitAbsolute = globalThis.FACEIT_ABSOLUTE;
  const premiumSubscriptionEnabled =
    popupFaceitAbsolute?.config?.premiumSubscriptionEnabled === true;

  if (premiumSubscriptionEnabled) {
    document.querySelectorAll('template[data-premium-ui]').forEach((template) => {
      const content = /** @type {DocumentFragment} */ (
        /** @type {HTMLTemplateElement} */ (template).content.cloneNode(true)
      );

      globalThis.FES_POPUP_I18N.capture(content);
      template.replaceWith(content);
    });
    globalThis.FES_POPUP_I18N.render();
  }
  const mapPool = popupFaceitAbsolute?.config?.mapPool || [];
  const { replaceChildrenFromSafeHtml } = popupFaceitAbsolute?.domUtils || {};
  const enabledMapIdsStorageKey =
    popupFaceitAbsolute?.config?.enabledMapIdsStorageKey || 'enabledMapIds';
  const FES_POPUP_BACKEND_ORIGIN = 'https://faceit-api.eelworg.ru';
  const EXTENSION_ENABLED_KEY = 'extensionEnabled';
  const extensionEnabledToggle = /** @type {HTMLInputElement} */ (
    document.querySelector('#extensionEnabled')
  );
  const autoConnectToggle = /** @type {HTMLInputElement} */ (
    document.querySelector('#autoConnectServer')
  );
  const autoAcceptToggle = /** @type {HTMLInputElement} */ (
    document.querySelector('#autoAcceptMatch')
  );
  const autoTeamChatToggle = /** @type {HTMLInputElement} */ (
    document.querySelector('#autoTeamChatMessageEnabled')
  );
  const autoTeamChatInput = /** @type {HTMLInputElement} */ (
    document.querySelector('#autoTeamChatMessageText')
  );
  const autoAllChatToggle = /** @type {HTMLInputElement} */ (
    document.querySelector('#autoAllChatMessageEnabled')
  );
  const autoAllChatInput = /** @type {HTMLInputElement} */ (
    document.querySelector('#autoAllChatMessageText')
  );
  const faceitAuthStatus = document.querySelector('#faceitAuthStatus');
  const faceitAuthConnectedStatus = document.querySelector('#faceitAuthConnectedStatus');
  const faceitAuthConnectButton = /** @type {HTMLButtonElement} */ (
    document.querySelector('#faceitAuthConnect')
  );
  const profileBackgroundVisibilityScopeSelect = /** @type {HTMLSelectElement} */ (
    document.querySelector('#profileBackgroundVisibilityScope')
  );
  const profileLibraryCopyAllowedToggle = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileLibraryCopyAllowed')
  );
  const profileLibrarySubmitTitle = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileLibrarySubmitTitle')
  );
  const profileLibraryExpandButton = /** @type {HTMLButtonElement} */ (
    document.querySelector('#profileLibraryExpandButton')
  );
  const profileLibrarySubmitSoundField = document.querySelector('#profileLibrarySubmitSoundField');
  const profileLibrarySubmitSoundTitle = /** @type {HTMLInputElement | null} */ (
    document.querySelector('#profileLibrarySubmitSoundTitle')
  );
  const profileLibrarySubmitSection = document.querySelector('#profileLibrarySubmitSection');
  const profileLibrarySubmitTagsRoot = document.querySelector('#profileLibrarySubmitTags');
  const profileLibraryTagRequestInput = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileLibraryTagRequestInput')
  );
  const profileLibraryTagRequestButton = /** @type {HTMLButtonElement} */ (
    document.querySelector('#profileLibraryTagRequestButton')
  );
  const profileLibrarySubmitButton = /** @type {HTMLButtonElement} */ (
    document.querySelector('#profileLibrarySubmitButton')
  );
  const profileLibrarySubmitStatus = document.querySelector('#profileLibrarySubmitStatus');
  const faceitAuthLogoutButton = /** @type {HTMLButtonElement} */ (
    document.querySelector('#faceitAuthLogout')
  );
  const profileBackgroundClearButton = /** @type {HTMLButtonElement} */ (
    document.querySelector('#profileBackgroundClear')
  );
  const profileStyleShareButton = /** @type {HTMLButtonElement | null} */ (
    document.querySelector('#profileStyleShareButton')
  );
  const profileStyleShareCardButton = /** @type {HTMLButtonElement | null} */ (
    document.querySelector('#profileStyleShareCardButton')
  );
  const profileStyleShareStatus = document.querySelector('#profileStyleShareStatus');
  const profileBackgroundDeleteConfirmation = /** @type {HTMLElement} */ (
    document.querySelector('#profileBackgroundDeleteConfirmation')
  );
  const profileBackgroundDeleteConfirmButton = /** @type {HTMLButtonElement} */ (
    document.querySelector('#profileBackgroundDeleteConfirm')
  );
  const profileBackgroundDeleteCancelButton = /** @type {HTMLButtonElement} */ (
    document.querySelector('#profileBackgroundDeleteCancel')
  );
  const profileBackgroundStatus = document.querySelector('#profileBackgroundStatus');
  const profileBackgroundPreview = /** @type {HTMLImageElement} */ (
    document.querySelector('#profileBackgroundPreview')
  );
  const profileBackgroundVideoPreview = /** @type {HTMLVideoElement} */ (
    document.querySelector('#profileBackgroundVideoPreview')
  );
  const profileBackgroundFileLabel = /** @type {HTMLButtonElement} */ (
    document.querySelector('#profileBackgroundFileLabel')
  );
  const premiumStatus = document.querySelector('#premiumStatus');
  const premiumDetails = document.querySelector('#premiumDetails');
  const premiumDateLabel = document.querySelector('#premiumDateLabel');
  const premiumDate = /** @type {HTMLElement} */ (document.querySelector('#premiumDate'));
  const premiumNotice = /** @type {HTMLElement} */ (document.querySelector('#premiumNotice'));
  const premiumCheckoutUnavailable = /** @type {HTMLButtonElement} */ (
    document.querySelector('#premiumCheckoutUnavailable')
  );
  const premiumCheckoutLink = /** @type {HTMLAnchorElement} */ (
    document.querySelector('#premiumCheckoutLink')
  );
  const premiumProfileButton = document.querySelector('#premiumProfileButton');
  const profileBackgroundFullscreenToggle = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileBackgroundFullscreen')
  );
  const profileBackgroundOwnFallbackToggle = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileBackgroundOwnFallback')
  );
  const profileLevelOutlineColorToggle = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileLevelOutlineColor')
  );
  const profileSeasonLevelOutlineBackgroundToggle = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileSeasonLevelOutlineBackground')
  );
  const profileEloOutlineColorToggle = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileEloOutlineColor')
  );
  const profileMatchResultOutlineColorToggle = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileMatchResultOutlineColor')
  );
  const PROFILE_MATCH_RESULT_OUTLINE_COLOR_KEY = 'profileMatchResultOutlineColor';
  // Local, on by default; mutually exclusive with the published «Обводка результатов
  // матчей», which wins while it is on (Админ, 2026-11-25).
  let profileMatchResultOutlineColorStored = true;
  const profileCustomizationOffline = document.querySelector('#profileCustomizationOffline');
  const profileCustomizationLocked = document.querySelector('#profileCustomizationLocked');
  const profileCustomizationOnline = document.querySelector('#profileCustomizationOnline');
  const profileCustomizationActiveControls = document.querySelector(
    '#profileCustomizationActiveControls'
  );
  const profileCustomizationPublishStatus = document.querySelector(
    '#profileCustomizationPublishStatus'
  );
  const diagnosticLogExportButton = document.querySelector('#diagnosticLogExport');
  const extensionVersionValue = document.querySelector('#extensionVersionValue');
  const diagnosticLogClearButton = document.querySelector('#diagnosticLogClear');
  const diagnosticLogStatus = document.querySelector('#diagnosticLogStatus');
  const extensionFeedbackText = /** @type {HTMLTextAreaElement} */ (
    document.querySelector('#extensionFeedbackText')
  );
  const extensionFeedbackContact = /** @type {HTMLInputElement} */ (
    document.querySelector('#extensionFeedbackContact')
  );
  const extensionFeedbackSubmitButton = /** @type {HTMLButtonElement} */ (
    document.querySelector('#extensionFeedbackSubmit')
  );
  const extensionFeedbackStatus = document.querySelector('#extensionFeedbackStatus');
  const profileBackgroundPanelOpacityInput = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileBackgroundPanelOpacity')
  );
  const profileBackgroundPanelOpacityValue = document.querySelector(
    '#profileBackgroundPanelOpacityValue'
  );
  const profileBackgroundBackdropOpacityInput = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileBackgroundBackdropOpacity')
  );
  const profileBackgroundBackdropOpacityValue = document.querySelector(
    '#profileBackgroundBackdropOpacityValue'
  );
  const profileBackgroundCardOpacityInput = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileBackgroundCardOpacity')
  );
  const profileBackgroundCardOpacityValue = document.querySelector(
    '#profileBackgroundCardOpacityValue'
  );
  const profileBackgroundOutlineOpacityInput = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileBackgroundOutlineOpacity')
  );
  const profileBackgroundOutlineOpacityValue = document.querySelector(
    '#profileBackgroundOutlineOpacityValue'
  );
  const profileBackgroundOutlineWidthInput = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileBackgroundOutlineWidth')
  );
  const profileBackgroundOutlineWidthValue = document.querySelector(
    '#profileBackgroundOutlineWidthValue'
  );
  const profileBackgroundOutlineColorInput = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileBackgroundOutlineColor')
  );
  const profileBackgroundOutlineControls = document.querySelector(
    '[data-profile-background-outline-controls]'
  );
  const profileBackgroundEffectSelect = /** @type {HTMLSelectElement} */ (
    document.querySelector('#profileBackgroundEffect')
  );
  const profileBackgroundEffectColorInput = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileBackgroundEffectColor')
  );
  const profileBackgroundEffectIntensityInput = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileBackgroundEffectIntensity')
  );
  const profileBackgroundEffectIntensityValue = document.querySelector(
    '#profileBackgroundEffectIntensityValue'
  );
  const profileBackgroundEffectPreview = document.querySelector('#profileBackgroundEffectPreview');
  const profileBackgroundEffectHint = /** @type {HTMLElement} */ (
    document.querySelector('#profileBackgroundEffectHint')
  );
  const profileBackgroundMotionEnabledToggle = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileBackgroundMotionEnabled')
  );
  const profileBackgroundMatchHistoryResultOutlinesToggle = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileBackgroundMatchHistoryResultOutlines')
  );
  // Outline and text glow: a synced toggle plus a strength slider (0–1) whose row
  // is shown only while that glow is on.
  const profileGlowControls = ['Outline', 'Text'].map((part) => {
    const id = `profileBackground${part}Glow`;

    return {
      key: id,
      intensityKey: `${id}Intensity`,
      toggle: /** @type {HTMLInputElement} */ (document.querySelector(`#${id}`)),
      input: /** @type {HTMLInputElement} */ (document.querySelector(`#${id}Intensity`)),
      value: document.querySelector(`#${id}IntensityValue`),
      row: /** @type {HTMLElement} */ (document.querySelector(`#${id}IntensityRow`)),
    };
  });
  const profileBackgroundHideButtonsToggle = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileBackgroundHideProfileButtons')
  );
  const profileBackgroundHideProfileCardToggle = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileBackgroundHideProfileCard')
  );
  const profileBackgroundHideDescriptionToggle = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileBackgroundHideProfileDescription')
  );
  const profileBackgroundHideGameHistoryToggle = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileBackgroundHideGameHistory')
  );
  const profileBackgroundHideRecentActivityToggle = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileBackgroundHideRecentActivity')
  );
  const profileBackgroundHideGuestBookToggle = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileBackgroundHideGuestBook')
  );
  const profileBackgroundHideBestMomentsToggle = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileBackgroundHideBestMoments')
  );
  const profileBackgroundHideSeasonGlowToggle = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileBackgroundHideSeasonGlow')
  );
  const profileBackgroundDesaturateToggle = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileBackgroundDesaturate')
  );
  const profileBackgroundHideSeasonRecapToggle = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileBackgroundHideSeasonRecap')
  );
  const mapSettingsRoot = document.querySelector('#mapChatSettings');
  const tabButtons = document.querySelectorAll('[data-tab]');
  const tabPanels = document.querySelectorAll('[data-panel]');
  const popupSectionTitle = document.querySelector('#popupSectionTitle');
  const PROFILE_BACKGROUND_FULLSCREEN_KEY = 'profileBackgroundFullscreen';
  const profileBackgroundMaterialButtons = Array.from(
    document.querySelectorAll('[data-profile-material-mode]'),
    (button) => /** @type {HTMLButtonElement} */ (button)
  );
  const profileBackgroundPanelColorInput = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileBackgroundPanelColor')
  );
  const profileBackgroundCardColorInput = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileBackgroundCardColor')
  );
  const profileBackgroundFillColorEditor = /** @type {HTMLElement} */ (
    document.querySelector('#profileBackgroundFillColorEditor')
  );
  const profileBackgroundColorResetButtons = Array.from(
    document.querySelectorAll('[data-profile-color-reset]'),
    (button) => /** @type {HTMLButtonElement} */ (button)
  );
  let profileBackgroundMaterialMode = 'normal';
  let profileBackgroundMaterialSettings = {};
  const PROFILE_BACKGROUND_VISIBILITY_SCOPE_KEY = 'profileBackgroundVisibilityScope';
  const PROFILE_BACKGROUND_BACKDROP_OPACITY_KEY = 'profileBackgroundBackdropOpacity';
  const PROFILE_BACKGROUND_TEXT_COLOR_KEY = 'profileBackgroundTextColor';
  // Тумблера нет (Админ, 2026-10-13): выбор цвета в палитре включает свой цвет
  // текста, кнопка сброса возвращает штатные цвета FACEIT.
  let profileBackgroundTextColorActive = false;
  const profileBackgroundTextColorInput = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileBackgroundTextColor')
  );
  const PROFILE_BACKGROUND_FONT_ASSET_KEY = 'profileBackgroundFontAsset';
  // Имя файла хранится только на этом устройстве: в настройки профиля уходит
  // лишь ссылка на загруженный шрифт.
  const PROFILE_BACKGROUND_FONT_LABEL_KEY = 'profileBackgroundFontLabel';
  const PROFILE_BACKGROUND_FONT_ASSET_PATTERN = /^[0-9a-f]{64}\.(woff2|woff|ttf|otf)$/;
  const PROFILE_BACKGROUND_FONT_MAX_BYTES = 2 * 1024 * 1024;
  const profileBackgroundFontName = /** @type {HTMLElement} */ (
    document.querySelector('#profileBackgroundFontName')
  );
  const profileBackgroundFontUploadButton = /** @type {HTMLButtonElement} */ (
    document.querySelector('#profileBackgroundFontUpload')
  );
  const profileBackgroundFontClearButton = /** @type {HTMLButtonElement} */ (
    document.querySelector('#profileBackgroundFontClear')
  );
  const profileBackgroundFontFileInput = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileBackgroundFontFile')
  );
  const profileBackgroundFontStatus = /** @type {HTMLElement} */ (
    document.querySelector('#profileBackgroundFontStatus')
  );
  let profileBackgroundFontAsset = '';
  let profileBackgroundFontLabel = { asset: '', name: '' };
  // Выбор шрифта, сделанный до загрузки серверных настроек: публикуется сразу
  // после неё. Диалог выбора файла возвращает фокус окну, а фокус запускает
  // повторный запрос настроек — без этого выбор терялся бы в гонке.
  let pendingProfileBackgroundFontPublish = null;
  // Popup accent mirrors the outline color; the cached value avoids a default-color flash.
  const POPUP_ACCENT_CACHE_KEY = 'popupAccentColor';

  try {
    applyPopupAccent(window.localStorage.getItem(POPUP_ACCENT_CACHE_KEY));
  } catch {
    // Storage may be unavailable; the stylesheet default stays.
  }
  const PROFILE_BACKGROUND_EFFECT_KEY = 'profileBackgroundEffect';
  const PROFILE_BACKGROUND_PARALLAX_KEY = 'profileBackgroundParallax';
  const profileBackgroundParallaxToggle = /** @type {HTMLInputElement} */ (
    document.querySelector('#profileBackgroundParallax')
  );
  const PROFILE_BACKGROUND_EFFECT_COLOR_KEY = 'profileBackgroundEffectColor';
  const PROFILE_BACKGROUND_EFFECT_INTENSITY_KEY = 'profileBackgroundEffectIntensity';
  const PROFILE_BACKGROUND_MOTION_DISABLED_KEY = 'profileBackgroundMotionDisabled';
  const PROFILE_BACKGROUND_MATCH_HISTORY_RESULT_OUTLINES_KEY =
    'profileBackgroundMatchHistoryResultOutlines';
  const PROFILE_BACKGROUND_OWN_FALLBACK_KEY = 'showOwnBackgroundForEmptyProfiles';
  const PROFILE_BACKGROUND_HIDE_BUTTONS_KEY = 'profileBackgroundHideProfileButtons';
  const PROFILE_BACKGROUND_HIDE_PROFILE_CARD_KEY = 'profileBackgroundHideProfileCard';
  const PROFILE_BACKGROUND_HIDE_DESCRIPTION_KEY = 'profileBackgroundHideProfileDescription';
  const PROFILE_BACKGROUND_HIDE_GAME_HISTORY_KEY = 'profileBackgroundHideGameHistory';
  const PROFILE_BACKGROUND_HIDE_RECENT_ACTIVITY_KEY = 'profileBackgroundHideRecentActivity';
  const PROFILE_BACKGROUND_HIDE_GUEST_BOOK_KEY = 'profileBackgroundHideGuestBook';
  const PROFILE_BACKGROUND_HIDE_BEST_MOMENTS_KEY = 'profileBackgroundHideBestMoments';
  const PROFILE_BACKGROUND_HIDE_SEASON_GLOW_KEY = 'profileBackgroundHideSeasonGlow';
  const PROFILE_BACKGROUND_DESATURATE_KEY = 'profileBackgroundDesaturate';
  const PROFILE_BACKGROUND_HIDE_SEASON_RECAP_KEY = 'profileBackgroundHideSeasonRecap';
  const localSectionHideControls = [
    'matchmakingHideLadders',
    'matchmakingHideMissions',
    'matchmakingHideGameUpdate',
    'matchmakingHideSeasonNotice',
    'homeHideBanner',
    'homeHideCentralBlock',
    'homeHideBlog',
    'lobbyHideGameUpdate',
    'lobbyHideMissions',
    'lobbyHideMapStatsBackground',
    'lobbyHideChatBackground',
    'lobbyHideRoomHeaderBackground',
    'lobbyHideMatchRoomBackground',
    'lobbyHideTeamsBackground',
  ].map((storageKey) => ({
    storageKey,
    toggle: /** @type {HTMLInputElement} */ (document.getElementById(storageKey)),
  }));

  // Chips expose the positive "shown" state; the existing checkboxes still mean "hide".
  function syncVisibilityChip(button, toggle) {
    button.setAttribute('aria-pressed', String(!toggle.checked));
  }

  function bindVisibilityChip(button, toggle) {
    syncVisibilityChip(button, toggle);
    button.addEventListener('click', () => {
      toggle.checked = !toggle.checked;
      toggle.dispatchEvent(new Event('change', { bubbles: true }));
    });
    toggle.addEventListener('change', () => syncVisibilityChip(button, toggle));
  }

  const visibilityChipControls = Array.from(
    document.querySelectorAll('[data-visibility-toggle]'),
    (element) => {
      const button = /** @type {HTMLButtonElement} */ (element);

      return {
        button,
        storageKey: button.getAttribute('data-visibility-toggle'),
        toggle: /** @type {HTMLInputElement} */ (
          document.getElementById(button.getAttribute('data-visibility-toggle'))
        ),
      };
    }
  );
  const visibilityChangesBeforeRead = new Map();
  let visibilityChipsHydrated = false;

  for (const { button, toggle } of visibilityChipControls) bindVisibilityChip(button, toggle);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    for (const { button, toggle, storageKey } of visibilityChipControls) {
      if (!changes[storageKey]) continue;
      if (!visibilityChipsHydrated) {
        visibilityChangesBeforeRead.set(storageKey, changes[storageKey].newValue === true);
      }
      toggle.checked = changes[storageKey].newValue === true;
      syncVisibilityChip(button, toggle);
    }
  });

  const visibilityTabs = Array.from(
    document.querySelectorAll('[data-visibility-tab]'),
    (button) => /** @type {HTMLButtonElement} */ (button)
  );
  let visibilityTabChosen = false;

  function activateVisibilityTab(button) {
    for (const tab of visibilityTabs) {
      const active = tab === button;

      tab.setAttribute('aria-selected', String(active));
      tab.setAttribute('tabindex', active ? '0' : '-1');
      document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
    }
  }
  for (const button of visibilityTabs) {
    button.addEventListener('click', () => {
      visibilityTabChosen = true;
      activateVisibilityTab(button);
    });
    button.addEventListener('keydown', (event) => {
      const index = visibilityTabs.indexOf(button);
      const next = {
        ArrowRight: (index + 1) % visibilityTabs.length,
        ArrowLeft: (index + visibilityTabs.length - 1) % visibilityTabs.length,
        Home: 0,
        End: visibilityTabs.length - 1,
      }[event.key];

      if (next === undefined) return;
      event.preventDefault();
      visibilityTabChosen = true;
      activateVisibilityTab(visibilityTabs[next]);
      visibilityTabs[next].focus();
    });
  }

  try {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (chrome.runtime.lastError || visibilityTabChosen || !tabs?.[0]?.url) return;
      try {
        const url = new URL(tabs[0].url);

        if (url.protocol !== 'https:' || !['www.faceit.com', 'faceit.com'].includes(url.hostname))
          return;
        const section = /^\/(?:[a-z]{2,3}(?:-[a-z0-9]{2,4})?\/)?cs2\/room\/[^/]+(?:\/|$)/i.test(
          url.pathname
        )
          ? 'lobby'
          : url.pathname
              .match(
                /^\/(?:[a-z]{2,3}(?:-[a-z0-9]{2,4})?\/)?(home|matchmaking)(?:(?<=matchmaking)\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}(?:\/[^/]+)?)?\/?$/i
              )?.[1]
              ?.toLowerCase();
        const button = visibilityTabs.find(
          (tab) => tab.getAttribute('data-visibility-tab') === section
        );

        if (button) activateVisibilityTab(button);
      } catch {
        // An unavailable or invalid tab URL leaves the markup's default section selected.
      }
    });
  } catch {
    // A failed tab query leaves the markup's default section selected.
  }

  const statisticsControls = [
    'statisticsLobbyPlayersEnabled',
    'statisticsLobbyMapsEnabled',
    'statisticsLobbyCommentsEnabled',
    'statisticsLobbySelectionEnabled',
    'statisticsLobbyForecastEnabled',
    'statisticsLobbyFormEnabled',
    'statisticsLobbyRolesEnabled',
    'statisticsLobbyPeakEloEnabled',
    'statisticsLobbyRatingEnabled',
    'statisticsProfilePlayerEnabled',
    'statisticsProfileDemosEnabled',
    'statisticsProfileEncountersEnabled',
    'statisticsLevelProgressEnabled',
  ]
    .map((storageKey) => ({
      storageKey,
      toggle: /** @type {HTMLInputElement} */ (document.getElementById(storageKey)),
    }))
    // A missing switch skips only its own setting.
    .filter(({ toggle }) => toggle);

  const statisticsChangedBeforeRead = new Set();
  let statisticsHydrated = false;

  for (const { toggle } of statisticsControls) toggle.disabled = true;
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    for (const { toggle, storageKey } of statisticsControls) {
      if (!changes[storageKey]) continue;
      if (!statisticsHydrated) statisticsChangedBeforeRead.add(storageKey);
      toggle.checked = changes[storageKey].newValue === true;
    }
  });

  // Explicit local opt-in only: missing values and legacy hide flags never enable statistics.
  chrome.storage.local.get(
    statisticsControls.map(({ storageKey }) => storageKey),
    (stored) => {
      for (const { toggle, storageKey } of statisticsControls) {
        if (!statisticsChangedBeforeRead.has(storageKey)) {
          toggle.checked = stored[storageKey] === true;
        }
        toggle.disabled = false;
      }
      statisticsHydrated = true;
      statisticsChangedBeforeRead.clear();
    }
  );
  for (const { toggle, storageKey } of statisticsControls) {
    toggle.addEventListener('change', () => {
      chrome.storage.local.set({ [storageKey]: toggle.checked });
    });
  }

  const ACTIVE_POPUP_TAB_KEY = 'activePopupTab';

  // Chips that all fit on one line share that line. Otherwise a chip whose label would
  // wrap in half a row takes the whole row, and so does a lone last half-row chip.
  // Label widths depend on the language, so they are measured.
  function layoutVisibilityChips(list) {
    const width = list.clientWidth;

    if (!width) return;
    const chips = Array.from(list.querySelectorAll('.visibility-chip')).filter(
      (chip) => !chip.hidden
    );
    const gap = parseFloat(getComputedStyle(list).columnGap) || 0;
    const half = (width - gap) / 2;

    list.classList.add('visibility-chips--measure');
    const widths = chips.map((chip) => chip.getBoundingClientRect().width);

    list.classList.remove('visibility-chips--measure');
    const oneRow =
      chips.length > 2 &&
      widths.reduce((sum, chipWidth) => sum + chipWidth, gap * (chips.length - 1)) <= width;

    // Auto tracks start at each label's width and share the rest of the line.
    list.style.gridTemplateColumns = oneRow ? `repeat(${chips.length}, auto)` : '';
    const wide = widths.map((chipWidth) => !oneRow && chipWidth > half);
    const halves = oneRow ? [] : chips.filter((_, index) => !wide[index]);
    const lone = halves.length % 2 ? halves[halves.length - 1] : null;

    chips.forEach((chip, index) =>
      chip.classList.toggle('visibility-chip--wide', wide[index] || chip === lone)
    );
  }
  for (const list of document.querySelectorAll('.visibility-chips')) {
    const details = [];

    for (let node = list.parentElement; node; node = node.parentElement) {
      if (node.tagName === 'DETAILS') details.push(/** @type {HTMLDetailsElement} */ (node));
    }
    const subpanel = /** @type {HTMLElement | null} */ (list.closest('[role="tabpanel"]'));
    const panel = list.closest('[data-panel]');
    const isVisible = () =>
      details.every((element) => element.open) &&
      !subpanel?.hidden &&
      (!panel || panel.classList.contains('is-active'));
    let measured = '';
    let rafId = 0;
    const run = () => {
      rafId = 0;
      if (!isVisible()) return;
      const width = list.clientWidth;

      if (!width) return;
      const key = `${width}|${list.textContent}`;

      if (key === measured) return;
      measured = key;
      layoutVisibilityChips(list);
    };
    // Next frame: resizing the list from its own observer callback would loop.
    const schedule = () => {
      if (rafId || !isVisible()) return;
      rafId = requestAnimationFrame(run);
    };

    new ResizeObserver((entries) => {
      if (entries.some((entry) => entry.contentRect.width > 0)) schedule();
    }).observe(list);
    new MutationObserver(schedule).observe(list, {
      subtree: true,
      childList: true,
      characterData: true,
    });
    document.fonts?.ready.then(() => {
      measured = '';
      schedule();
    });
  }
  const CUSTOMIZATION_SECTIONS_KEY = 'popupCustomizationSections';
  // Info sections share the look but not the saved state: reopening feedback history
  // on startup would load it and mark new replies as read before the user sees them.
  const customizationSections = [
    ...document.querySelectorAll(
      'details.customization-section:not(.info-feedback), details.visibility-collapse'
    ),
  ];

  chrome.storage.local.get([CUSTOMIZATION_SECTIONS_KEY], (stored) => {
    const saved = stored[CUSTOMIZATION_SECTIONS_KEY];

    for (const section of customizationSections) {
      if (section instanceof HTMLDetailsElement && typeof saved?.[section.id] === 'boolean') {
        section.open = saved[section.id];
      }
    }
    for (const section of customizationSections) {
      section.addEventListener('toggle', () => {
        chrome.storage.local.set({
          [CUSTOMIZATION_SECTIONS_KEY]: Object.fromEntries(
            customizationSections.map((item) => [item.id, item.hasAttribute('open')])
          ),
        });
      });
    }
  });
  const ENABLED_MAP_IDS_CONFIG_STATUS_KEY = 'enabledMapIdsConfigStatus';
  const ENABLED_MAP_IDS_CONFIG_UPDATED_AT_KEY = 'enabledMapIdsConfigUpdatedAt';
  const FACEIT_AUTH_REQUEST_ID_KEY = 'faceitAuthRequestId';
  const FACEIT_AUTH_STATUS_KEY = 'faceitAuthStatus';
  const FACEIT_AUTH_PLAYER_ID_KEY = 'faceitAuthFaceitPlayerId';
  const FACEIT_AUTH_NICKNAME_KEY = 'faceitAuthNickname';
  const FACEIT_AUTH_REVOCATION_PENDING_KEY = 'faceitAuthRevocationPending';
  const FACEIT_AUTH_TAB_CLOSED_KEY = 'faceitAuthTabClosedRequestId';
  // Снепшот настроек для диагностики: только ключи-флаги и числа; текстовые
  // поля пользователя (сообщение лобби, контакты) не выгружаются. Объявлен
  // здесь, а не у хелперов: recordSessionStartDiagnostic вызывается рано.
  const DIAGNOSTIC_SETTING_KEYS = [
    'extensionEnabled',
    'autoAcceptMatch',
    'autoConnectServer',
    'autoTeamChatMessageEnabled',
    'autoAllChatMessageEnabled',
    'profileBackgroundFullscreen',
    PROFILE_BACKGROUND_MOTION_DISABLED_KEY,
    PROFILE_BACKGROUND_OWN_FALLBACK_KEY,
    'profileBackgroundHideButtons',
    'profileBackgroundHideProfileCard',
    'profileBackgroundHideDescription',
    'profileBackgroundHideGameHistory',
    'profileBackgroundHideRecentActivity',
    'profileBackgroundHideGuestBook',
    'profileBackgroundHideBestMoments',
    'profileBackgroundHideSeasonGlow',
    'profileBackgroundHideSeasonRecap',
    'profileBackgroundDesaturate',
    'profileBackgroundBackdropOpacity',
    'profileBackgroundPanelOpacity',
    'profileBackgroundCardOpacity',
    'profileBackgroundOutlineOpacity',
    'profileBackgroundOutlineWidth',
    'profileBackgroundOutlineGlow',
    'profileBackgroundOutlineGlowIntensity',
    'profileBackgroundTextGlow',
    'profileBackgroundTextGlowIntensity',
    'profileBackgroundMatchHistoryResultOutlines',
  ];
  const EXTENSION_FEEDBACK_MAX_MESSAGE_LENGTH = 2000;
  const FACEIT_AUTH_POLL_INTERVAL_MS = 1500;
  const FACEIT_AUTH_POLL_MAX_ATTEMPTS = 30;
  let mapChatMessages = {};
  let enabledMapIds = [];
  let hasKnownServerMapConfig = false;
  let mapConfigStatus = '';
  let hasProfileBackground = false;
  let faceitAuthRequestId = '';
  let faceitAuthPlayerId = '';
  let faceitAuthNickname = '';
  let faceitAuthStateStatus = 'disconnected';
  // Гидратация StatusGet (verifier 92f6d96c, 2026-09-13): клик по синк-тумблеру
  // в первые секунды после открытия попапа публиковал НЕДОгидратированные
  // значения слайдеров. Публикация — только после первого успешного StatusGet.
  let profileCustomizationStatusHydrated = false;
  let faceitAuthRevocationPending = false;
  // The pending login's FACEIT tab was closed: offer a retry, not a wait.
  let faceitAuthTabClosedRequestId = '';
  let faceitAuthBusy = false;
  let faceitAuthRefreshInFlight = false;
  let faceitAuthPollTimer = 0;
  let faceitAuthPollAttempts = 0;
  let profileCustomizationSelfSyncRequestId = 0;
  let profileLibraryCopyAllowedSaving = false;
  let profileCustomizationStatusRequestId = 0;
  let profileCustomizationEditRevision = 0;
  let profileCustomizationEditPending = false;
  let profileCustomizationPreviewFrame = 0;
  let profileCustomizationPendingPreviewSettings = null;
  let profileCustomizationOfflineState = false;
  let confirmedProfileCustomization = null;
  // Draft library sound name with the background it was typed for.
  let profileLibraryDraftSound = null;
  // Groups admin/media (status media_privileges) may name a background's sound.
  let profileMediaSoundAllowed = false;
  let pendingProfileCustomizationDeletion = null;
  let backgroundPreviewDiagnosticKey = '';
  let backgroundPreviewObserver = null;
  let premiumStatusData = null;
  let premiumStatusLoading = false;

  function normalizeProfileCustomizationPublishStatus(value) {
    const status = String(value || '').trim();

    return ['local', 'pending', 'submitted', 'approved_active', 'active', 'rejected'].includes(
      status
    )
      ? status
      : 'local';
  }

  chrome.storage.local.get(
    [
      EXTENSION_ENABLED_KEY,
      'autoAcceptMatch',
      'autoConnectServer',
      'autoTeamChatMessageEnabled',
      'autoTeamChatMessageText',
      'autoAllChatMessageEnabled',
      'autoAllChatMessageText',
      'mapChatMessages',
      enabledMapIdsStorageKey,
      FACEIT_AUTH_REQUEST_ID_KEY,
      FACEIT_AUTH_STATUS_KEY,
      FACEIT_AUTH_PLAYER_ID_KEY,
      FACEIT_AUTH_NICKNAME_KEY,
      FACEIT_AUTH_REVOCATION_PENDING_KEY,
      FACEIT_AUTH_TAB_CLOSED_KEY,
      ACTIVE_POPUP_TAB_KEY,
      ENABLED_MAP_IDS_CONFIG_STATUS_KEY,
      ENABLED_MAP_IDS_CONFIG_UPDATED_AT_KEY,
      PROFILE_BACKGROUND_HIDE_BUTTONS_KEY,
      PROFILE_BACKGROUND_HIDE_PROFILE_CARD_KEY,
      PROFILE_BACKGROUND_HIDE_DESCRIPTION_KEY,
      PROFILE_BACKGROUND_HIDE_GAME_HISTORY_KEY,
      PROFILE_BACKGROUND_HIDE_RECENT_ACTIVITY_KEY,
      PROFILE_BACKGROUND_HIDE_GUEST_BOOK_KEY,
      PROFILE_BACKGROUND_HIDE_BEST_MOMENTS_KEY,
      PROFILE_BACKGROUND_HIDE_SEASON_GLOW_KEY,
      PROFILE_BACKGROUND_HIDE_SEASON_RECAP_KEY,
      ...localSectionHideControls.map(({ storageKey }) => storageKey),
      PROFILE_BACKGROUND_MOTION_DISABLED_KEY,
    ],
    (settings) => {
      extensionEnabledToggle.checked = settings[EXTENSION_ENABLED_KEY] !== false;
      for (const { toggle, storageKey } of localSectionHideControls) {
        toggle.checked = settings[storageKey] === true;
      }
      autoAcceptToggle.checked = Boolean(settings.autoAcceptMatch);
      autoConnectToggle.checked = settings.autoConnectServer === true;
      autoTeamChatToggle.checked = Boolean(settings.autoTeamChatMessageEnabled);
      autoTeamChatInput.value = String(settings.autoTeamChatMessageText || '');
      autoAllChatToggle.checked = settings.autoAllChatMessageEnabled === true;
      autoAllChatInput.value = String(settings.autoAllChatMessageText || '');
      profileBackgroundHideButtonsToggle.checked = Boolean(
        settings[PROFILE_BACKGROUND_HIDE_BUTTONS_KEY]
      );
      profileBackgroundHideProfileCardToggle.checked = Boolean(
        settings[PROFILE_BACKGROUND_HIDE_PROFILE_CARD_KEY]
      );
      profileBackgroundHideDescriptionToggle.checked = Boolean(
        settings[PROFILE_BACKGROUND_HIDE_DESCRIPTION_KEY]
      );
      profileBackgroundHideGameHistoryToggle.checked = Boolean(
        settings[PROFILE_BACKGROUND_HIDE_GAME_HISTORY_KEY]
      );
      profileBackgroundHideRecentActivityToggle.checked = Boolean(
        settings[PROFILE_BACKGROUND_HIDE_RECENT_ACTIVITY_KEY]
      );
      profileBackgroundHideGuestBookToggle.checked = Boolean(
        settings[PROFILE_BACKGROUND_HIDE_GUEST_BOOK_KEY]
      );
      profileBackgroundHideBestMomentsToggle.checked = Boolean(
        settings[PROFILE_BACKGROUND_HIDE_BEST_MOMENTS_KEY]
      );
      profileBackgroundHideSeasonGlowToggle.checked = Boolean(
        settings[PROFILE_BACKGROUND_HIDE_SEASON_GLOW_KEY]
      );
      profileBackgroundDesaturateToggle.checked =
        settings[PROFILE_BACKGROUND_DESATURATE_KEY] === true;
      if (profileBackgroundHideSeasonRecapToggle) {
        profileBackgroundHideSeasonRecapToggle.checked = Boolean(
          settings[PROFILE_BACKGROUND_HIDE_SEASON_RECAP_KEY]
        );
      }
      for (const { button, toggle, storageKey } of visibilityChipControls) {
        if (visibilityChangesBeforeRead.has(storageKey)) {
          toggle.checked = visibilityChangesBeforeRead.get(storageKey);
        }
        syncVisibilityChip(button, toggle);
        button.disabled = false;
      }
      visibilityChipsHydrated = true;
      visibilityChangesBeforeRead.clear();
      profileBackgroundMotionEnabledToggle.checked =
        settings[PROFILE_BACKGROUND_MOTION_DISABLED_KEY] !== true;
      profileBackgroundMotionEnabledToggle.disabled = false;
      applyProfileCustomizationCloudProfile(null);
      setProfileCustomizationPublishStatus('local');
      setFaceitAuthStatus({
        auth_request_id: settings[FACEIT_AUTH_REQUEST_ID_KEY],
        status: settings[FACEIT_AUTH_STATUS_KEY],
        faceit_player_id: settings[FACEIT_AUTH_PLAYER_ID_KEY],
        nickname: settings[FACEIT_AUTH_NICKNAME_KEY],
        revocation_pending: settings[FACEIT_AUTH_REVOCATION_PENDING_KEY] === true,
        auth_tab_closed:
          Boolean(settings[FACEIT_AUTH_TAB_CLOSED_KEY]) &&
          settings[FACEIT_AUTH_TAB_CLOSED_KEY] === settings[FACEIT_AUTH_REQUEST_ID_KEY],
      });
      refreshProfileCustomizationPublishStatus();
      startFaceitAuthPolling();
      if (faceitAuthStateStatus === 'connected') refreshFaceitAuthStatus();
      hasKnownServerMapConfig =
        Array.isArray(settings[enabledMapIdsStorageKey]) &&
        settings[enabledMapIdsStorageKey].length > 0;
      enabledMapIds = normalizeEnabledMapIds(settings[enabledMapIdsStorageKey], []);
      mapConfigStatus = String(settings[ENABLED_MAP_IDS_CONFIG_STATUS_KEY] || '');
      mapChatMessages = normalizeMapChatMessages(settings.mapChatMessages);
      renderMapChatSettings();
      activatePopupTab(settings[ACTIVE_POPUP_TAB_KEY], false);
      // Load saved map messages before configuration can normalize and persist them.
      refreshExtensionConfig();
    }
  );

  // --- Автопроверка обновлений (Админ, 2026-08-30): плашка «Доступна версия»,
  // закрывается до выхода СЛЕДУЮЩЕЙ версии. Источник — update-блок
  // /extension/config (сервер читает GitHub-релизы FACEIT-Absolute-Releases). ---
  const UPDATE_BANNER_DISMISSED_KEY = 'updateBannerDismissedVersion';
  const updateBanner = document.querySelector('#updateBanner');
  const updateBannerVersion = document.querySelector('#updateBannerVersion');
  const updateBannerLink = document.querySelector('#updateBannerLink');
  const updateBannerClose = document.querySelector('#updateBannerClose');

  document.querySelector('#diagnosticsBannerInfo')?.addEventListener('click', () => {
    activatePopupTab('info', true);
    const toggle = /** @type {HTMLInputElement | null} */ (
      document.querySelector('#autoErrorReportsEnabled')
    );

    toggle?.scrollIntoView({ block: 'nearest' });
    toggle?.focus({ preventScroll: true });
  });

  function isNewerExtensionVersion(latest, current) {
    const parse = (value) =>
      String(value || '')
        .trim()
        .replace(/^v/i, '')
        .split('.')
        .map((part) => Number.parseInt(part, 10));

    const a = parse(latest);
    const b = parse(current);

    if (!a.length || a.some(Number.isNaN) || b.some(Number.isNaN)) return false;
    for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
      const next = a[i] || 0;
      const mine = b[i] || 0;

      if (next > mine) return true;
      if (next < mine) return false;
    }

    return false;
  }

  // Store builds update through their store; only GitHub-channel builds see this banner.
  function isAllowedUpdateBannerUrl(value) {
    try {
      const url = new URL(value);

      return (
        url.protocol === 'https:' &&
        ((url.host === 'faceit.eelworg.ru' && /^\/r\/[A-Za-z0-9_-]{16}$/.test(url.pathname)) ||
          (url.host === 'github.com' &&
            url.pathname.startsWith('/growlee/FACEIT-Absolute/releases')))
      );
    } catch {
      return false;
    }
  }

  function showUpdateBanner(update, channel) {
    if (
      channel !== 'github' ||
      !(updateBanner instanceof HTMLElement) ||
      !update?.latest_version ||
      !isNewerExtensionVersion(update.latest_version, chrome.runtime.getManifest().version)
    ) {
      return;
    }
    chrome.storage.local.get([UPDATE_BANNER_DISMISSED_KEY], (stored) => {
      if (stored?.[UPDATE_BANNER_DISMISSED_KEY] === update.latest_version) return;
      if (updateBannerVersion) updateBannerVersion.textContent = update.latest_version;
      if (updateBannerLink instanceof HTMLAnchorElement && isAllowedUpdateBannerUrl(update.url)) {
        updateBannerLink.href = update.url;
      }
      updateBanner.hidden = false;
    });
  }

  if (updateBannerClose) {
    updateBannerClose.addEventListener('click', () => {
      const version = updateBannerVersion?.textContent || '';

      if (updateBanner instanceof HTMLElement) updateBanner.hidden = true;
      if (version) {
        chrome.storage.local.set({ [UPDATE_BANNER_DISMISSED_KEY]: version });
      }
    });
  }

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local') return;

    if (changes[enabledMapIdsStorageKey]) {
      enabledMapIds = normalizeEnabledMapIds(
        changes[enabledMapIdsStorageKey].newValue,
        hasKnownServerMapConfig ? enabledMapIds : []
      );
      mapChatMessages = normalizeMapChatMessages(mapChatMessages);
      renderMapChatSettings();
    }

    if (
      changes[FACEIT_AUTH_REQUEST_ID_KEY] ||
      changes[FACEIT_AUTH_STATUS_KEY] ||
      changes[FACEIT_AUTH_PLAYER_ID_KEY] ||
      changes[FACEIT_AUTH_NICKNAME_KEY] ||
      changes[FACEIT_AUTH_REVOCATION_PENDING_KEY] ||
      changes[FACEIT_AUTH_TAB_CLOSED_KEY]
    ) {
      const requestId = changes[FACEIT_AUTH_REQUEST_ID_KEY]
        ? changes[FACEIT_AUTH_REQUEST_ID_KEY].newValue
        : faceitAuthRequestId;

      setFaceitAuthStatus({
        auth_request_id: requestId,
        ...(changes[FACEIT_AUTH_TAB_CLOSED_KEY]
          ? {
              auth_tab_closed:
                Boolean(requestId) && changes[FACEIT_AUTH_TAB_CLOSED_KEY].newValue === requestId,
            }
          : {}),
        status: changes[FACEIT_AUTH_STATUS_KEY]
          ? changes[FACEIT_AUTH_STATUS_KEY].newValue
          : faceitAuthStateStatus,
        faceit_player_id: changes[FACEIT_AUTH_PLAYER_ID_KEY]
          ? changes[FACEIT_AUTH_PLAYER_ID_KEY].newValue
          : faceitAuthPlayerId,
        nickname: changes[FACEIT_AUTH_NICKNAME_KEY]?.newValue,
        revocation_pending: changes[FACEIT_AUTH_REVOCATION_PENDING_KEY]
          ? changes[FACEIT_AUTH_REVOCATION_PENDING_KEY].newValue === true
          : faceitAuthRevocationPending,
      });
      if (faceitAuthStateStatus === 'connected') refreshProfileCustomizationPublishStatus();
    }
  });

  autoConnectToggle.addEventListener('change', () => {
    chrome.storage.local.set({ autoConnectServer: autoConnectToggle.checked });
    recordUserSettingAction(autoConnectToggle.checked);
  });

  autoAcceptToggle.addEventListener('change', () => {
    chrome.storage.local.set({ autoAcceptMatch: autoAcceptToggle.checked });
    recordUserSettingAction(autoAcceptToggle.checked);
  });
  extensionEnabledToggle?.addEventListener('change', () => {
    chrome.storage.local.set({ [EXTENSION_ENABLED_KEY]: extensionEnabledToggle.checked });
    recordUserSettingAction(extensionEnabledToggle.checked);
  });

  autoTeamChatToggle.addEventListener('change', () => {
    chrome.storage.local.set({ autoTeamChatMessageEnabled: autoTeamChatToggle.checked });
    recordUserSettingAction(autoTeamChatToggle.checked);
  });

  autoTeamChatInput.addEventListener('input', () => {
    chrome.storage.local.set({ autoTeamChatMessageText: autoTeamChatInput.value });
  });

  autoAllChatToggle.addEventListener('change', () => {
    chrome.storage.local.set({ autoAllChatMessageEnabled: autoAllChatToggle.checked });
    recordUserSettingAction(autoAllChatToggle.checked);
  });

  autoAllChatInput.addEventListener('input', () => {
    chrome.storage.local.set({ autoAllChatMessageText: autoAllChatInput.value });
  });

  document.querySelectorAll('button[data-chat-clear]').forEach((button) => {
    button.addEventListener('click', () => {
      const input = document.getElementById(button.getAttribute('data-chat-clear') || '');

      if (!(input instanceof HTMLInputElement)) return;
      input.value = '';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.focus();
    });
  });

  faceitAuthConnectButton.addEventListener('click', () => {
    setFaceitAuthBusy(true);
    setFaceitAuthStatus(
      { status: 'pending' },
      globalThis.FES_POPUP_I18N.literal('Открываем FACEIT...')
    );
    sendFaceitAuthMessage({ type: 'fesFaceitAuthStart' }, (response) => {
      setFaceitAuthBusy(false);
      if (chrome.runtime.lastError || !response?.ok) {
        setFaceitAuthStatus(
          { status: 'error' },
          response?.error ||
            chrome.runtime.lastError?.message ||
            globalThis.FES_POPUP_I18N.literal('Не удалось начать вход')
        );

        return;
      }
      setFaceitAuthStatus(
        response.data,
        globalThis.FES_POPUP_I18N.literal('Завершите вход во вкладке FACEIT')
      );
      startFaceitAuthPolling();
    });
  });

  faceitAuthLogoutButton.addEventListener('click', () => {
    setFaceitAuthBusy(true);
    sendFaceitAuthMessage({ type: 'fesFaceitAuthLogout' }, (response) => {
      setFaceitAuthBusy(false);
      if (chrome.runtime.lastError || !response?.ok) {
        setFaceitAuthStatus(
          { status: 'error', revocation_pending: true },
          response?.error ||
            chrome.runtime.lastError?.message ||
            globalThis.FES_POPUP_I18N.literal('Не удалось выйти')
        );

        return;
      }
      setFaceitAuthStatus(response.data);
    });
  });
  diagnosticLogExportButton?.addEventListener('click', exportDiagnosticLog);
  recordSessionStartDiagnostic();
  diagnosticLogClearButton?.addEventListener('click', clearDiagnosticLog);
  extensionFeedbackSubmitButton?.addEventListener('click', submitExtensionFeedback);
  extensionFeedbackText?.addEventListener('input', updateExtensionFeedbackSubmitState);
  extensionFeedbackContact?.addEventListener('input', updateExtensionFeedbackSubmitState);
  updateExtensionFeedbackSubmitState();
  window.addEventListener('unload', stopFaceitAuthPolling);
  window.addEventListener('focus', revalidateProfileCustomization);
  window.addEventListener('online', revalidateProfileCustomization);

  profileBackgroundFileLabel.addEventListener('click', openProfileBackgroundCropOverlay);

  profileBackgroundClearButton.addEventListener('click', requestProfileCustomizationDeletion);
  profileBackgroundDeleteConfirmButton.addEventListener('click', deleteProfileCustomization);
  profileBackgroundDeleteCancelButton.addEventListener('click', cancelProfileCustomizationDeletion);

  function openProfileBackgroundCropOverlay() {
    profileBackgroundFileLabel.disabled = true;
    setProfileBackgroundStatus(
      globalThis.FES_POPUP_I18N.literal('Открываем редактор на странице FACEIT...')
    );
    chrome.runtime.sendMessage({ type: 'fesProfileBackgroundCropOpen' }, (response) => {
      profileBackgroundFileLabel.disabled = false;
      if (chrome.runtime.lastError || !response?.ok) {
        setProfileBackgroundStatus(
          response?.error ||
            chrome.runtime.lastError?.message ||
            globalThis.FES_POPUP_I18N.literal('Откройте FACEIT в активной вкладке')
        );

        return;
      }
      window.close();
    });
  }

  function queueProfileCustomizationSelfSync() {
    if (faceitAuthStateStatus !== 'connected' || !faceitAuthRequestId) return;
    // До завершения гидратации слайдеры ещё не несут серверные значения —
    // публикация затёрла бы их дефолтами (verifier 92f6d96c: backdrop
    // 0.4→0.1 улетал первым кликом). Игнор до первого StatusGet.
    if (!profileCustomizationStatusHydrated) return;
    cancelProfileCustomizationDeletion();
    const settings = getProfileCustomizationSettings();
    const editRevision = ++profileCustomizationEditRevision;
    const requestId = ++profileCustomizationSelfSyncRequestId;
    const authRequestId = faceitAuthRequestId;
    const playerId = faceitAuthPlayerId;
    const diagnosticId = globalThis.FES_BACKGROUND_DIAGNOSTICS?.id();

    globalThis.FES_BACKGROUND_DIAGNOSTICS?.record(
      'user-action',
      {
        surface: 'popup',
        operation: 'save',
        correlation_id: diagnosticId,
        ...globalThis.FES_BACKGROUND_DIAGNOSTICS?.profile(confirmedProfileCustomization),
        outcome: 'pending',
        reason: 'user-action',
      },
      'popup'
    );

    profileCustomizationEditPending = true;
    previewProfileCustomizationSettings(settings);
    chrome.runtime.sendMessage(
      {
        type: 'fesProfileCustomizationSelfSync',
        payload: {
          diagnostic_id: diagnosticId,
          auth_request_id: authRequestId,
          settings,
        },
      },
      (response) => {
        const runtimeError = chrome.runtime.lastError;

        if (
          faceitAuthStateStatus !== 'connected' ||
          authRequestId !== faceitAuthRequestId ||
          playerId !== faceitAuthPlayerId
        )
          return;
        const stale =
          requestId !== profileCustomizationSelfSyncRequestId ||
          editRevision !== profileCustomizationEditRevision;
        let diagnosticOutcome = 'unknown';

        if (!runtimeError && response?.status === 412) diagnosticOutcome = 'rejected';
        if (response?.ok) diagnosticOutcome = 'accepted';
        if (stale) diagnosticOutcome = 'discarded';
        globalThis.FES_BACKGROUND_DIAGNOSTICS?.record(
          'save-result',
          {
            surface: 'popup',
            operation: 'save',
            correlation_id: diagnosticId,
            ...globalThis.FES_BACKGROUND_DIAGNOSTICS?.profile(response?.data),
            http_status: Number(response?.status),
            conflict: Number(response?.status) === 412,
            outcome: diagnosticOutcome,
            reason: stale ? 'controls-preserved' : diagnosticOutcome,
          },
          'popup'
        );

        if (runtimeError || !response?.ok) {
          if (stale) return;
          profileCustomizationEditPending = false;
          recordExtensionDiagnostic({
            category: 'moderation',
            status: 'self-sync-error',
          });
          applyProfileCustomizationCloudProfile(confirmedProfileCustomization);
          previewProfileCustomizationSettings(
            confirmedProfileCustomization?.settings && hasProfileBackground
              ? confirmedProfileCustomization.settings
              : {},
            false
          );
          if (response?.status === 412) {
            setProfileBackgroundStatus(
              globalThis.FES_POPUP_I18N.literal(
                'Профиль изменён на другом устройстве. Повторите правку.'
              )
            );
            refreshProfileCustomizationPublishStatus();
          } else {
            setProfileBackgroundStatus(
              response?.error ||
                runtimeError?.message ||
                globalThis.FES_POPUP_I18N.literal('Не удалось сохранить')
            );
          }

          return;
        }
        // A status read started before this acknowledgement may still carry the old profile.
        profileCustomizationStatusRequestId += 1;
        premiumStatusLoading = false;
        profileCustomizationOfflineState = false;
        if (!stale) profileCustomizationEditPending = false;
        applyProfileCustomizationStatus(response.data, stale);
        if (!stale) previewProfileCustomizationSettings(getProfileCustomizationSettings(), false);
        if (
          !stale &&
          (response?.data?.active ||
            response?.data?.has_active ||
            response?.data?.profile?.asset_url ||
            response?.data?.active_customization?.asset_url)
        ) {
          void globalThis.FES_RATING_PROMPT?.notifyBackgroundSaved?.();
        }
      }
    );
  }

  function previewCurrentProfileCustomizationSettings() {
    if (!profileCustomizationStatusHydrated) return;
    profileCustomizationEditRevision += 1;
    profileCustomizationEditPending = true;
    previewProfileCustomizationSettings(getProfileCustomizationSettings());
  }

  profileBackgroundPanelOpacityInput.addEventListener('input', () => {
    saveOpacityInput(profileBackgroundPanelOpacityInput, profileBackgroundPanelOpacityValue);
  });

  profileBackgroundBackdropOpacityInput.addEventListener('input', () => {
    saveOpacityInput(profileBackgroundBackdropOpacityInput, profileBackgroundBackdropOpacityValue);
  });

  profileBackgroundCardOpacityInput.addEventListener('input', () => {
    saveOpacityInput(profileBackgroundCardOpacityInput, profileBackgroundCardOpacityValue);
  });

  profileBackgroundOutlineOpacityInput.addEventListener('input', () => {
    saveOpacityInput(profileBackgroundOutlineOpacityInput, profileBackgroundOutlineOpacityValue);
  });

  profileBackgroundOutlineWidthInput.addEventListener('input', () => {
    saveNumberInput(
      profileBackgroundOutlineWidthInput,
      profileBackgroundOutlineWidthValue,
      1,
      'px'
    );
  });

  /** @type {[HTMLInputElement, string][]} */
  const profileBackgroundFillColorControls = [
    [profileBackgroundPanelColorInput, 'profileBackgroundPanelColor'],
    [profileBackgroundCardColorInput, 'profileBackgroundCardColor'],
  ];

  for (const [input, key] of profileBackgroundFillColorControls) {
    input.addEventListener('input', () => {
      profileBackgroundMaterialSettings[key] = normalizeColor(input.value, '').toUpperCase();
      previewCurrentProfileCustomizationSettings();
    });
    input.addEventListener('change', () => {
      profileBackgroundMaterialSettings[key] = normalizeColor(input.value, '').toUpperCase();
      queueProfileCustomizationSelfSync();
    });
  }
  for (const input of [
    profileBackgroundPanelOpacityInput,
    profileBackgroundBackdropOpacityInput,
    profileBackgroundCardOpacityInput,
    profileBackgroundOutlineOpacityInput,
    profileBackgroundOutlineWidthInput,
  ]) {
    input.addEventListener('change', queueProfileCustomizationSelfSync);
  }

  profileBackgroundOutlineColorInput.addEventListener('input', () => {
    applyPopupAccent(profileBackgroundOutlineColorInput.value, true);
    previewCurrentProfileCustomizationSettings();
  });
  profileBackgroundOutlineColorInput.addEventListener('change', queueProfileCustomizationSelfSync);
  profileBackgroundTextColorInput.addEventListener('input', () => {
    profileBackgroundTextColorActive = true;
    previewCurrentProfileCustomizationSettings();
  });
  profileBackgroundTextColorInput.addEventListener('change', queueProfileCustomizationSelfSync);

  function renderProfileBackgroundFont() {
    const hasFont = Boolean(profileBackgroundFontAsset);
    const ownName =
      profileBackgroundFontLabel.asset === profileBackgroundFontAsset
        ? profileBackgroundFontLabel.name
        : '';

    profileBackgroundFontName.textContent = hasFont
      ? ownName || globalThis.FES_POPUP_I18N.literal('Свой шрифт загружен')
      : globalThis.FES_POPUP_I18N.literal('Шрифт FACEIT');
    profileBackgroundFontClearButton.disabled = !hasFont;
    applyPopupProfileFont();
  }

  // Попап показывается своим шрифтом профиля. Файл читается запросом расширения
  // (страница попапа не получает CORS-разрешения сайта), неудача оставляет
  // обычный шрифт попапа.
  let popupProfileFontAsset = '';

  function applyPopupProfileFont() {
    const asset = profileBackgroundFontAsset;

    if (asset === popupProfileFontAsset) return;
    popupProfileFontAsset = asset;
    document.documentElement.classList.remove('popup-profile-font');
    if (!asset) return;
    fetch(`${FES_POPUP_BACKEND_ORIGIN}/extension/profile-assets/fonts/${asset}`)
      .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(response.status)))
      .then((bytes) => new FontFace('FES Profile Font', bytes).load())
      .then((face) => {
        // Пока файл читался, шрифт могли сменить или сбросить.
        if (popupProfileFontAsset !== asset) return;
        for (const loaded of [...document.fonts]) {
          if (loaded.family === 'FES Profile Font') document.fonts.delete(loaded);
        }
        document.fonts.add(face);
        document.documentElement.classList.add('popup-profile-font');
      })
      .catch(() => {});
  }

  function setProfileBackgroundFontStatus(text) {
    profileBackgroundFontStatus.textContent = text ? globalThis.FES_POPUP_I18N.literal(text) : '';
  }

  chrome.storage.local.get([PROFILE_BACKGROUND_FONT_LABEL_KEY], (stored) => {
    const label = /** @type {{ asset?: unknown, name?: unknown } | undefined} */ (
      stored[PROFILE_BACKGROUND_FONT_LABEL_KEY]
    );

    if (label && typeof label.asset === 'string' && typeof label.name === 'string') {
      profileBackgroundFontLabel = { asset: label.asset, name: label.name.slice(0, 80) };
      renderProfileBackgroundFont();
    }
  });
  function publishProfileBackgroundFont(asset) {
    profileBackgroundFontAsset = asset;
    renderProfileBackgroundFont();
    if (!profileCustomizationStatusHydrated) {
      pendingProfileBackgroundFontPublish = { asset };

      return;
    }
    pendingProfileBackgroundFontPublish = null;
    queueProfileCustomizationSelfSync();
  }

  function flushPendingProfileBackgroundFontPublish() {
    if (!pendingProfileBackgroundFontPublish || !profileCustomizationStatusHydrated) return;
    publishProfileBackgroundFont(pendingProfileBackgroundFontPublish.asset);
  }

  profileBackgroundFontUploadButton.addEventListener('click', () => {
    setProfileBackgroundFontStatus('');
    profileBackgroundFontFileInput.click();
  });
  profileBackgroundFontFileInput.addEventListener('change', () => {
    const file = profileBackgroundFontFileInput.files?.[0];

    profileBackgroundFontFileInput.value = '';
    if (!file) return;
    if (!/\.(woff2|woff|ttf|otf)$/i.test(file.name)) {
      setProfileBackgroundFontStatus('Нужен файл шрифта WOFF2, WOFF, TTF или OTF');

      return;
    }
    if (file.size > PROFILE_BACKGROUND_FONT_MAX_BYTES) {
      setProfileBackgroundFontStatus('Шрифт должен быть не больше 2 МБ');

      return;
    }
    const reader = new FileReader();

    profileBackgroundFontUploadButton.disabled = true;
    setProfileBackgroundFontStatus('Загружаем шрифт…');
    reader.addEventListener('error', () => {
      profileBackgroundFontUploadButton.disabled = false;
      setProfileBackgroundFontStatus('Не удалось прочитать файл шрифта');
    });
    reader.addEventListener('load', () => {
      chrome.runtime.sendMessage(
        {
          type: 'fesProfileFontUpload',
          payload: { font_base64: String(reader.result).replace(/^data:[^,]*,/, '') },
        },
        (response) => {
          const asset = String(response?.data?.font?.asset || '');

          profileBackgroundFontUploadButton.disabled = false;
          if (
            chrome.runtime.lastError ||
            !response?.ok ||
            !PROFILE_BACKGROUND_FONT_ASSET_PATTERN.test(asset)
          ) {
            setProfileBackgroundFontStatus(
              response?.error || chrome.runtime.lastError?.message || 'Не удалось загрузить шрифт'
            );

            return;
          }
          profileBackgroundFontLabel = { asset, name: file.name.slice(0, 80) };
          chrome.storage.local.set({
            [PROFILE_BACKGROUND_FONT_LABEL_KEY]: profileBackgroundFontLabel,
          });
          setProfileBackgroundFontStatus('');
          publishProfileBackgroundFont(asset);
        }
      );
    });
    reader.readAsDataURL(file);
  });
  profileBackgroundFontClearButton.addEventListener('click', () => {
    setProfileBackgroundFontStatus('');
    publishProfileBackgroundFont('');
  });

  function previewProfileBackgroundEffect(sendPreview = true) {
    const effect = ['none', 'stars', 'glow', 'parallax'].includes(
      profileBackgroundEffectSelect.value
    )
      ? profileBackgroundEffectSelect.value
      : 'none';
    const intensity = normalizeOpacity(profileBackgroundEffectIntensityInput.value, 0.55);

    profileBackgroundEffectIntensityValue.textContent = `${Math.round(intensity * 100)}%`;
    if (profileBackgroundEffectPreview instanceof HTMLElement) {
      profileBackgroundEffectPreview.dataset.effect = effect;
      profileBackgroundEffectPreview.style.setProperty(
        '--preview-effect-color',
        normalizeColor(profileBackgroundEffectColorInput.value, '#dbeafe')
      );
      profileBackgroundEffectPreview.style.setProperty(
        '--preview-effect-intensity',
        String(intensity)
      );
    }
    if (sendPreview) previewCurrentProfileCustomizationSettings();
  }

  profileBackgroundEffectSelect.addEventListener('input', () => previewProfileBackgroundEffect());
  profileBackgroundParallaxToggle.addEventListener('change', queueProfileCustomizationSelfSync);
  // The exclusion applies only while «Обводка результатов матчей» can really be published;
  // without a connected, hydrated account the local toggle stands alone.
  const isMatchHistoryResultOutlinesPublishable = () =>
    faceitAuthStateStatus === 'connected' &&
    Boolean(faceitAuthRequestId) &&
    profileCustomizationStatusHydrated;
  const storeProfileMatchResultOutlineColor = (enabled) => {
    profileMatchResultOutlineColorStored = enabled;
    profileMatchResultOutlineColorToggle.checked = enabled;
    chrome.storage.local.set({ [PROFILE_MATCH_RESULT_OUTLINE_COLOR_KEY]: enabled });
  };

  profileBackgroundMatchHistoryResultOutlinesToggle.addEventListener('change', () => {
    if (
      profileBackgroundMatchHistoryResultOutlinesToggle.checked &&
      isMatchHistoryResultOutlinesPublishable()
    ) {
      storeProfileMatchResultOutlineColor(false);
    }
    queueProfileCustomizationSelfSync();
  });
  chrome.storage.local.get([PROFILE_MATCH_RESULT_OUTLINE_COLOR_KEY], (stored) => {
    profileMatchResultOutlineColorStored = stored[PROFILE_MATCH_RESULT_OUTLINE_COLOR_KEY] !== false;
    syncProfileMatchResultOutlineColorToggle();
  });
  profileMatchResultOutlineColorToggle.addEventListener('change', () => {
    storeProfileMatchResultOutlineColor(profileMatchResultOutlineColorToggle.checked);
    if (
      profileMatchResultOutlineColorStored &&
      profileBackgroundMatchHistoryResultOutlinesToggle.checked &&
      isMatchHistoryResultOutlinesPublishable()
    ) {
      profileBackgroundMatchHistoryResultOutlinesToggle.checked = false;
      queueProfileCustomizationSelfSync();
    }
  });

  // Both default on: once the published value is known, a conflict is resolved a
  // single time by switching the local toggle off, so popup and page agree.
  function syncProfileMatchResultOutlineColorToggle() {
    if (
      profileMatchResultOutlineColorStored &&
      profileBackgroundMatchHistoryResultOutlinesToggle.checked &&
      isMatchHistoryResultOutlinesPublishable()
    ) {
      storeProfileMatchResultOutlineColor(false);

      return;
    }
    profileMatchResultOutlineColorToggle.checked = profileMatchResultOutlineColorStored;
  }
  for (const glow of profileGlowControls) {
    glow.toggle.addEventListener('change', () => {
      // Strength is shown only while the glow is on.
      glow.row.hidden = !glow.toggle.checked;
      previewCurrentProfileCustomizationSettings();
      queueProfileCustomizationSelfSync();
    });
    glow.input.addEventListener('input', () => saveOpacityInput(glow.input, glow.value));
    glow.input.addEventListener('change', queueProfileCustomizationSelfSync);
  }
  profileBackgroundEffectSelect.addEventListener('change', queueProfileCustomizationSelfSync);
  profileBackgroundEffectColorInput.addEventListener('input', () =>
    previewProfileBackgroundEffect()
  );
  profileBackgroundEffectColorInput.addEventListener('change', queueProfileCustomizationSelfSync);
  profileBackgroundEffectIntensityInput.addEventListener('input', () =>
    previewProfileBackgroundEffect()
  );
  profileBackgroundEffectIntensityInput.addEventListener(
    'change',
    queueProfileCustomizationSelfSync
  );
  profileBackgroundMotionEnabledToggle.addEventListener('change', () => {
    chrome.storage.local.set({
      [PROFILE_BACKGROUND_MOTION_DISABLED_KEY]: !profileBackgroundMotionEnabledToggle.checked,
    });
    updateProfileBackgroundMediaPreview(confirmedProfileCustomization);
  });
  document.addEventListener('visibilitychange', syncProfileBackgroundPreviewPlayback);
  window.addEventListener('pagehide', () => updateProfileBackgroundMediaPreview(null));

  // Настройки просмотра пишутся напрямую в локальное хранилище,
  // без preview и публикации настроек профиля.
  const localViewerToggles = [
    { toggle: profileBackgroundFullscreenToggle, storageKey: PROFILE_BACKGROUND_FULLSCREEN_KEY },
    {
      toggle: profileBackgroundOwnFallbackToggle,
      storageKey: PROFILE_BACKGROUND_OWN_FALLBACK_KEY,
    },
    // Акцент уровня и ELO — локальные, по умолчанию включены (Админ, 2026-11-25).
    { toggle: profileLevelOutlineColorToggle, storageKey: 'profileLevelOutlineColor', on: true },
    {
      toggle: profileSeasonLevelOutlineBackgroundToggle,
      storageKey: 'profileSeasonLevelOutlineBackground',
      on: true,
    },
    { toggle: profileEloOutlineColorToggle, storageKey: 'profileEloOutlineColor', on: true },
  ];

  for (const { toggle, storageKey, on } of localViewerToggles) {
    chrome.storage.local.get([storageKey], (stored) => {
      if (on || storageKey === PROFILE_BACKGROUND_MATCH_HISTORY_RESULT_OUTLINES_KEY) {
        toggle.checked = stored[storageKey] !== false;
      } else if (typeof stored[storageKey] === 'boolean') toggle.checked = stored[storageKey];
    });
    toggle.addEventListener('change', () => {
      // Чисто локальная настройка (Админ, 2026-09-06): никаких серверных
      // синков — тумблер пишет только в chrome.storage, ошибки невозможны.
      chrome.storage.local.set({ [storageKey]: toggle.checked });
    });
  }
  for (const button of profileBackgroundMaterialButtons) {
    button.addEventListener('click', () => {
      captureProfileMaterialControls();
      profileBackgroundMaterialMode =
        button.getAttribute('data-profile-material-mode') === 'glass' ? 'glass' : 'normal';
      renderProfileMaterialControls();
      queueProfileCustomizationSelfSync();
    });
  }
  for (const button of profileBackgroundColorResetButtons) {
    button.addEventListener('click', (event) => {
      event.preventDefault();
      resetProfileColor(button.getAttribute('data-profile-color-reset'));
    });
  }
  // «Обесцветить» — синхронизируемый тумблер (Админ, 2026-09-12): как и
  // прочие серверные настройки — self-sync публикация.
  profileBackgroundDesaturateToggle.addEventListener('change', () => {
    queueProfileCustomizationSelfSync();
  });
  for (const { toggle, storageKey } of [
    ...localSectionHideControls,
    { toggle: profileBackgroundHideButtonsToggle, storageKey: PROFILE_BACKGROUND_HIDE_BUTTONS_KEY },
    {
      toggle: profileBackgroundHideProfileCardToggle,
      storageKey: PROFILE_BACKGROUND_HIDE_PROFILE_CARD_KEY,
    },
    {
      toggle: profileBackgroundHideDescriptionToggle,
      storageKey: PROFILE_BACKGROUND_HIDE_DESCRIPTION_KEY,
    },
    {
      toggle: profileBackgroundHideGameHistoryToggle,
      storageKey: PROFILE_BACKGROUND_HIDE_GAME_HISTORY_KEY,
    },
    {
      toggle: profileBackgroundHideRecentActivityToggle,
      storageKey: PROFILE_BACKGROUND_HIDE_RECENT_ACTIVITY_KEY,
    },
    {
      toggle: profileBackgroundHideGuestBookToggle,
      storageKey: PROFILE_BACKGROUND_HIDE_GUEST_BOOK_KEY,
    },
    {
      toggle: profileBackgroundHideBestMomentsToggle,
      storageKey: PROFILE_BACKGROUND_HIDE_BEST_MOMENTS_KEY,
    },
    {
      toggle: profileBackgroundHideSeasonGlowToggle,
      storageKey: PROFILE_BACKGROUND_HIDE_SEASON_GLOW_KEY,
    },
    {
      toggle: profileBackgroundHideSeasonRecapToggle,
      storageKey: PROFILE_BACKGROUND_HIDE_SEASON_RECAP_KEY,
    },
  ]) {
    if (!toggle) continue;
    toggle.addEventListener('change', () => {
      chrome.storage.local.set({ [storageKey]: toggle.checked });
      recordUserSettingAction(toggle.checked);
    });
  }

  tabButtons.forEach((button) => {
    button.addEventListener('click', () => {
      activatePopupTab(button.getAttribute('data-tab'), true);
    });
  });
  premiumProfileButton?.addEventListener('click', () => activatePopupTab('background', true));

  mapSettingsRoot?.addEventListener('change', (event) => {
    const target = /** @type {HTMLInputElement} */ (event.target);
    const mapId = target.dataset.mapId;

    if (!mapId || target.type !== 'checkbox') return;
    mapChatMessages[mapId] = {
      ...(mapChatMessages[mapId] || {}),
      enabled: target.checked,
    };
    saveMapChatMessages();
    updateMapChatSummary();
  });

  mapSettingsRoot?.addEventListener('input', (event) => {
    const target = /** @type {HTMLInputElement} */ (event.target);
    const mapId = target.dataset.mapId;

    if (!mapId || target.type === 'checkbox') return;
    mapChatMessages[mapId] = {
      ...(mapChatMessages[mapId] || {}),
      text: target.value,
    };
    saveMapChatMessages();
  });

  mapSettingsRoot?.addEventListener('click', (event) => {
    const button =
      event.target instanceof Element ? event.target.closest('button[data-map-clear]') : null;

    if (!(button instanceof HTMLButtonElement)) return;
    const input = button.closest('.map-row')?.querySelector('input.map-text');

    if (!(input instanceof HTMLInputElement)) return;
    input.value = '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus();
  });

  globalThis.FES_EXTENSION_LANGUAGE.subscribe(updateMapChatLabels);

  function activatePopupTab(tab, shouldPersist) {
    const requestedTab =
      !premiumSubscriptionEnabled && tab === 'premium' ? 'background' : String(tab || '').trim();
    const button =
      Array.from(tabButtons).find((item) => item.getAttribute('data-tab') === requestedTab) ||
      Array.from(tabButtons).find((item) => item.getAttribute('data-tab') === 'general') ||
      tabButtons[0];
    const activeTab = button?.getAttribute('data-tab') || '';

    if (!button || !activeTab) return;
    tabButtons.forEach((item) => {
      item.classList.toggle('is-active', item === button);
      item.setAttribute('aria-selected', String(item === button));
    });
    tabPanels.forEach((panel) => {
      panel.classList.toggle('is-active', panel.getAttribute('data-panel') === activeTab);
    });
    syncProfileBackgroundPreviewPlayback();
    if (popupSectionTitle) popupSectionTitle.textContent = button.getAttribute('data-title') || '';
    if (shouldPersist) chrome.storage.local.set({ [ACTIVE_POPUP_TAB_KEY]: activeTab });
    if (activeTab === 'background' || activeTab === 'premium') revalidateProfileCustomization();
  }

  function renderMapChatSettings() {
    if (!mapSettingsRoot) return;
    const statusHtml = mapConfigStatus
      ? `<p class="map-status">${escapeHtml(mapConfigStatus)}</p>`
      : '';
    const rowsHtml = getPopupEnabledMapPool()
      .map((map) => {
        const setting = mapChatMessages[map.id] || {};
        const imagePath = popupFaceitAbsolute.config.mapImages[map.id];
        const imageUrl = imagePath ? chrome.runtime.getURL(imagePath) : '';

        return `
        <article class="map-row">
          <div class="map-row__head">
            <span class="map-name"><img class="map-badge" src="${escapeHtml(imageUrl)}" alt="" aria-hidden="true" /><span id="map-name-${escapeHtml(map.id)}">${escapeHtml(map.name)}</span></span>
            <label class="switch" aria-label="${escapeHtml(map.name)}">
              <input data-map-id="${escapeHtml(map.id)}" type="checkbox" aria-controls="map-position-${escapeHtml(map.id)}" ${setting.enabled ? 'checked' : ''} />
              <span class="slider"></span>
            </label>
          </div>
          <div id="map-position-${escapeHtml(map.id)}" class="map-position">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>
            <input class="map-text" data-map-id="${escapeHtml(map.id)}" aria-labelledby="map-name-${escapeHtml(map.id)}" type="text" value="${escapeHtml(setting.text || '')}" placeholder="${escapeHtml(globalThis.FES_POPUP_I18N.literal('Выберите позицию'))}" />
            <button class="map-clear" type="button" data-map-clear="${escapeHtml(map.id)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
            <span class="slot-image" data-image-slot="map:${escapeHtml(map.id)}"></span>
          </div>
        </article>
      `;
      })
      .join('');

    replaceChildrenFromSafeHtml(mapSettingsRoot, `${statusHtml}${rowsHtml}`);
    updateMapChatSummary();
    updateMapChatLabels();
  }

  /**
   * Syncs the "Активные карты" counter with the current per-map toggles.
   *
   * @returns {void}
   */
  function updateMapChatSummary() {
    const maps = getPopupEnabledMapPool();
    const summary = document.getElementById('mapChatSummary');
    const count = document.getElementById('mapChatCount');

    if (!summary || !count) return;
    summary.hidden = maps.length === 0;
    count.textContent = `${maps.filter((map) => mapChatMessages[map.id]?.enabled).length} / ${maps.length}`;
  }

  /**
   * Re-labels per-map position fields and clear buttons for the active popup language.
   *
   * @returns {void}
   */
  function updateMapChatLabels() {
    const placeholder = globalThis.FES_POPUP_I18N.literal('Выберите позицию');

    mapSettingsRoot?.querySelectorAll('.map-position input.map-text').forEach((input) => {
      input.setAttribute('placeholder', placeholder);
    });
    mapSettingsRoot?.querySelectorAll('[data-map-clear]').forEach((button) => {
      const map = mapPool.find((item) => item.id === button.getAttribute('data-map-clear'));

      if (!map) return;
      const label = `${globalThis.FES_POPUP_I18N.literal('Очистить позицию')}: ${map.name}`;

      button.setAttribute('aria-label', label);
      button.setAttribute('title', label);
    });
  }

  function getPopupEnabledMapPool() {
    if (!enabledMapIds.length) return [];
    const enabledIds = new Set(enabledMapIds);

    return mapPool.filter((map) => enabledIds.has(map.id));
  }

  function normalizeEnabledMapIds(value, fallbackIds = mapPool.map((map) => map.id)) {
    const knownIds = new Set(mapPool.map((map) => map.id));
    const ids = Array.isArray(value)
      ? value.map((item) => String(item || '').trim()).filter((id) => knownIds.has(id))
      : [];

    return ids.length ? ids : fallbackIds.filter((id) => knownIds.has(id));
  }

  function normalizeMapChatMessages(value) {
    const settings = value && typeof value === 'object' ? value : {};

    return Object.fromEntries(
      mapPool.map((map) => {
        const item = settings[map.id] || {};

        return [
          map.id,
          {
            enabled: Boolean(item.enabled),
            text: String(item.text || ''),
          },
        ];
      })
    );
  }

  function saveMapChatMessages() {
    chrome.storage.local.set({ mapChatMessages });
  }

  function refreshExtensionConfig() {
    chrome.runtime.sendMessage({ type: 'fesExtensionConfigGet' }, (response) => {
      if (chrome.runtime.lastError || !response?.ok) {
        mapConfigStatus = hasKnownServerMapConfig
          ? globalThis.FES_POPUP_I18N.literal('Карты: сохраненный список, обновление недоступно')
          : globalThis.FES_POPUP_I18N.literal('Карты: конфиг недоступен');
        if (!hasKnownServerMapConfig) enabledMapIds = [];
        renderMapChatSettings();

        return;
      }
      showUpdateBanner(response.data?.update, response.channel);
      const nextEnabledMapIds = normalizeEnabledMapIds(
        response.data?.lobby?.enabled_maps,
        hasKnownServerMapConfig ? enabledMapIds : []
      );

      if (!nextEnabledMapIds.length) {
        mapConfigStatus = hasKnownServerMapConfig
          ? globalThis.FES_POPUP_I18N.literal('Карты: сохраненный список, сервер вернул пусто')
          : globalThis.FES_POPUP_I18N.literal('Карты: сервер вернул пусто');
        if (!hasKnownServerMapConfig) enabledMapIds = [];
        renderMapChatSettings();

        return;
      }
      enabledMapIds = nextEnabledMapIds;
      hasKnownServerMapConfig = true;
      mapConfigStatus = '';
      mapChatMessages = normalizeMapChatMessages(mapChatMessages);
      chrome.storage.local.set({
        [enabledMapIdsStorageKey]: enabledMapIds,
        [ENABLED_MAP_IDS_CONFIG_STATUS_KEY]: mapConfigStatus,
        [ENABLED_MAP_IDS_CONFIG_UPDATED_AT_KEY]: Date.now(),
        mapChatMessages,
      });
      renderMapChatSettings();
    });
  }

  function setOpacityInput(input, output, value, fallback) {
    const opacity = normalizeOpacity(value, fallback);

    input.value = String(opacity);
    if (output) output.textContent = `${Math.round(opacity * 100)}%`;
  }

  function saveOpacityInput(input, output) {
    const opacity = normalizeOpacity(input.value, Number(input.value));

    if (output) output.textContent = `${Math.round(opacity * 100)}%`;
    recordUserSettingAction(opacity);
    previewCurrentProfileCustomizationSettings();
  }

  function setNumberInput(input, output, value, fallback, suffix) {
    const number = normalizeNumber(value, fallback, Number(input.min), Number(input.max));

    input.value = String(number);
    if (output) output.textContent = `${number}${suffix}`;
  }

  function saveNumberInput(input, output, fallback, suffix) {
    const number = normalizeNumber(input.value, fallback, Number(input.min), Number(input.max));

    if (output) output.textContent = `${number}${suffix}`;
    recordUserSettingAction(number);
    previewCurrentProfileCustomizationSettings();
  }

  function normalizeOpacity(value, fallback) {
    const opacity = Number(value);

    return Number.isFinite(opacity) ? Math.min(Math.max(opacity, 0), 1) : fallback;
  }

  function normalizeNumber(value, fallback, min, max) {
    const number = Number(value);

    return Number.isFinite(number) ? Math.min(Math.max(number, min), max) : fallback;
  }

  function normalizeColor(value, fallback) {
    const color = String(value || '').trim();

    return /^#[0-9a-f]{6}$/i.test(color) ? color.toLowerCase() : fallback;
  }

  function getRelativeLuminance(color) {
    const [red, green, blue] = [1, 3, 5].map((index) => {
      const channel = parseInt(color.slice(index, index + 2), 16) / 255;

      return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });

    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  }

  function getContrastRatio(first, second) {
    const [light, dark] = [getRelativeLuminance(first), getRelativeLuminance(second)].sort(
      (a, b) => b - a
    );

    return (light + 0.05) / (dark + 0.05);
  }

  function mixWithWhite(color, amount) {
    return `#${[1, 3, 5]
      .map((index) => {
        const channel = parseInt(color.slice(index, index + 2), 16);

        return Math.round(channel + (255 - channel) * amount)
          .toString(16)
          .padStart(2, '0');
      })
      .join('')}`;
  }

  function applyPopupAccent(value, persist = false) {
    const color = normalizeColor(value, '');

    if (!color) return;
    const rootStyle = document.documentElement.style;
    const darkText = '#111214';
    let foreground = color;

    // Dark accents are lightened for rings/indicators so they stay visible on the popup background.
    for (
      let amount = 0.1;
      getContrastRatio(foreground, '#0f1011') < 3 && amount <= 1;
      amount += 0.1
    ) {
      foreground = mixWithWhite(color, amount);
    }
    rootStyle.setProperty('--accent', color);
    rootStyle.setProperty('--accent-fg', foreground);
    const whiteContrast = getContrastRatio(color, '#ffffff');

    // Keep the brand-like white label while it stays readable; otherwise take the stronger text.
    rootStyle.setProperty(
      '--accent-contrast',
      whiteContrast >= 3 || whiteContrast >= getContrastRatio(color, darkText)
        ? '#ffffff'
        : darkText
    );
    if (!persist) return;
    try {
      window.localStorage.setItem(POPUP_ACCENT_CACHE_KEY, color);
    } catch {
      // The accent still applies for this popup session.
    }
  }

  function renderPremiumStatus() {
    if (!premiumSubscriptionEnabled) {
      setPremiumEffectControlsEnabled(hasProfileBackground);

      return;
    }
    if (
      !premiumStatus ||
      !premiumDetails ||
      !premiumCheckoutLink ||
      !premiumDateLabel ||
      !premiumDate ||
      !premiumNotice ||
      !premiumCheckoutUnavailable
    )
      return;
    premiumCheckoutLink.hidden = true;
    premiumCheckoutUnavailable.hidden = true;
    premiumDate.hidden = true;
    premiumDate.textContent = '';
    premiumNotice.hidden = true;
    premiumNotice.textContent = '';
    premiumStatus.setAttribute('data-state', 'unavailable');
    setPremiumEffectControlsEnabled(false);
    if (faceitAuthStateStatus !== 'connected' || !faceitAuthPlayerId || !faceitAuthRequestId) {
      premiumStatus.textContent = globalThis.FES_POPUP_I18N.literal('FACEIT не подключён');
      premiumDateLabel.textContent = globalThis.FES_POPUP_I18N.literal(
        'Подключите аккаунт в настройках профиля, чтобы проверить подписку.'
      );

      return;
    }
    if (premiumStatusLoading) {
      premiumStatus.textContent = globalThis.FES_POPUP_I18N.literal('Проверяем подписку…');
      premiumDateLabel.textContent = '';

      return;
    }
    if (profileCustomizationOfflineState || !premiumStatusData) {
      premiumStatus.textContent = globalThis.FES_POPUP_I18N.literal('Статус подписки недоступен');
      premiumDateLabel.textContent = globalThis.FES_POPUP_I18N.literal(
        'Проверьте подключение и откройте вкладку ещё раз.'
      );

      return;
    }
    const until = premiumStatusData.until ? new Date(premiumStatusData.until) : null;
    const active = premiumStatusData.active && until && until > new Date();
    const inactiveLabel =
      until && until <= new Date()
        ? globalThis.FES_POPUP_I18N.literal('Подписка истекла')
        : globalThis.FES_POPUP_I18N.literal('Премиум не активен');

    premiumStatus.textContent = active
      ? globalThis.FES_POPUP_I18N.literal('Премиум активен')
      : inactiveLabel;
    setPremiumEffectControlsEnabled(Boolean(active && hasProfileBackground));
    const inactiveState = until && until <= new Date() ? 'expired' : 'inactive';

    premiumStatus.setAttribute('data-state', active ? 'active' : inactiveState);
    premiumDateLabel.textContent = until
      ? `${active ? globalThis.FES_POPUP_I18N.literal('Действует до') : globalThis.FES_POPUP_I18N.literal('Дата окончания')} `
      : globalThis.FES_POPUP_I18N.literal(
          'Оформите Premium, чтобы использовать анимированные фоны.'
        );
    premiumDate.textContent = until
      ? until.toLocaleDateString(
          globalThis.FES_EXTENSION_LANGUAGE.getLanguage() === 'en'
            ? 'en-US'
            : globalThis.FES_EXTENSION_LANGUAGE.getLanguage()
        )
      : '';
    premiumDate.hidden = !until;
    premiumCheckoutLink.textContent =
      active || until
        ? globalThis.FES_POPUP_I18N.literal('Продлить')
        : globalThis.FES_POPUP_I18N.literal('Оформить');
    premiumCheckoutLink.hidden = !premiumStatusData.paymentsConfigured;
    if (!premiumStatusData.paymentsConfigured) {
      premiumCheckoutUnavailable.textContent = premiumCheckoutLink.textContent;
      premiumCheckoutUnavailable.hidden = false;
      premiumNotice.textContent = globalThis.FES_POPUP_I18N.literal(
        'Оформление и продление пока недоступны.'
      );
      premiumNotice.hidden = false;
    }
  }

  function setPremiumEffectControlsEnabled(enabled) {
    for (const control of [
      profileBackgroundParallaxToggle,
      profileBackgroundEffectSelect,
      profileBackgroundEffectColorInput,
      profileBackgroundEffectIntensityInput,
    ]) {
      control.disabled = !enabled;
    }
    refreshProfileColorResetButtons();
    if (profileBackgroundEffectHint) {
      const unavailableHint = premiumSubscriptionEnabled
        ? globalThis.FES_POPUP_I18N.literal(
            'Эффекты доступны при активном Premium и выбранном фоне.'
          )
        : globalThis.FES_POPUP_I18N.literal('Выберите фон, чтобы включить эффекты.');

      profileBackgroundEffectHint.hidden = enabled;
      profileBackgroundEffectHint.textContent = unavailableHint;
    }
  }

  function setProfileBackgroundStatus(text) {
    if (profileBackgroundStatus) profileBackgroundStatus.textContent = text;
    setProfileBackgroundImageControlsEnabled(hasProfileBackground);
  }

  function setProfileBackgroundImageControlsEnabled(isEnabled) {
    [
      profileBackgroundFullscreenToggle,
      profileBackgroundPanelOpacityInput,
      profileBackgroundBackdropOpacityInput,
      profileBackgroundCardOpacityInput,
      profileBackgroundOutlineOpacityInput,
      profileBackgroundOutlineWidthInput,
      profileBackgroundOutlineColorInput,
      profileBackgroundPanelColorInput,
      profileBackgroundCardColorInput,
      ...profileBackgroundMaterialButtons,
    ].forEach((control) => {
      control.disabled = !isEnabled;
    });
    refreshProfileColorResetButtons();
    if (profileBackgroundOutlineControls instanceof HTMLElement) {
      profileBackgroundOutlineControls.hidden = !isEnabled;
    }
  }

  function setFaceitAuthBusy(isBusy) {
    faceitAuthBusy = isBusy;
    const isConnected = faceitAuthStateStatus === 'connected';
    const canLogout = isConnected || faceitAuthRevocationPending;

    faceitAuthConnectButton.disabled = isBusy || isConnected;
    faceitAuthLogoutButton.disabled = isBusy || !canLogout;
  }

  function setFaceitAuthStatus(state, detail = '') {
    const status = normalizeFaceitAuthStatus(state?.status);
    const requestId = String(state?.auth_request_id || '').trim();
    const nickname = String(state?.nickname || '').trim();
    const playerId = String(state?.faceit_player_id || '').trim();
    const identityChanged =
      status !== 'connected' ||
      faceitAuthStateStatus !== 'connected' ||
      playerId !== faceitAuthPlayerId ||
      requestId !== faceitAuthRequestId;
    const revocationPending = state?.revocation_pending;

    if (typeof state?.auth_tab_closed === 'boolean')
      faceitAuthTabClosedRequestId = state.auth_tab_closed ? requestId : '';
    const tabClosed =
      status === 'pending' && Boolean(requestId) && faceitAuthTabClosedRequestId === requestId;
    const labels = {
      connected:
        nickname || playerId
          ? `${globalThis.FES_POPUP_I18N.literal('Подключен')}: ${nickname || playerId}`
          : globalThis.FES_POPUP_I18N.literal('Подключен'),
      pending: tabClosed
        ? globalThis.FES_POPUP_I18N.literal('Вход не завершён: вкладка FACEIT закрыта')
        : globalThis.FES_POPUP_I18N.literal('Ожидает подтверждения'),
      error: globalThis.FES_POPUP_I18N.literal('Ошибка подключения'),
      disconnected: globalThis.FES_POPUP_I18N.literal('Не подключен'),
    };

    faceitAuthRequestId = requestId;
    faceitAuthPlayerId = status === 'connected' ? playerId : '';
    faceitAuthNickname = status === 'connected' ? nickname : '';
    faceitAuthStateStatus = status;
    if (typeof revocationPending === 'boolean') {
      faceitAuthRevocationPending = revocationPending;
    }
    if (identityChanged) {
      premiumStatusData = null;
      premiumStatusLoading = false;
      profileCustomizationStatusHydrated = false;
      profileCustomizationOfflineState = false;
      pendingProfileBackgroundFontPublish = null;
      if (profileCustomizationPreviewFrame) {
        window.cancelAnimationFrame(profileCustomizationPreviewFrame);
        profileCustomizationPreviewFrame = 0;
      }
      profileCustomizationPendingPreviewSettings = null;
      profileCustomizationSelfSyncRequestId += 1;
      profileCustomizationStatusRequestId += 1;
      profileCustomizationEditRevision += 1;
      profileCustomizationEditPending = false;
      confirmedProfileCustomization = null;
      applyProfileCustomizationCloudProfile(null);
    }

    if (faceitAuthStatus) {
      faceitAuthStatus.textContent = detail ? `${labels[status]} — ${detail}` : labels[status];
    }
    if (faceitAuthConnectedStatus) {
      faceitAuthConnectedStatus.textContent = detail
        ? `${labels[status]} — ${detail}`
        : labels[status];
    }
    if (faceitAuthConnectButton) {
      let connectLabel = globalThis.FES_POPUP_I18N.literal('Подключить FACEIT');

      if (status === 'error')
        connectLabel = globalThis.FES_POPUP_I18N.literal('Подключить FACEIT снова');
      else if (tabClosed) connectLabel = globalThis.FES_POPUP_I18N.literal('Повторить вход');
      faceitAuthConnectButton.textContent = connectLabel;
    }
    const connectedActions = profileCustomizationOnline?.querySelector?.('.auth-actions');
    const lockedActions = profileCustomizationLocked?.querySelector?.('.auth-actions');

    if (faceitAuthRevocationPending && lockedActions) {
      if (faceitAuthLogoutButton.parentElement !== lockedActions) {
        lockedActions.append(faceitAuthLogoutButton);
      }
    } else if (connectedActions && faceitAuthLogoutButton.parentElement !== connectedActions) {
      // Logout stays first in the chip, before the profile-card download.
      connectedActions.prepend(faceitAuthLogoutButton);
    }
    faceitAuthConnectButton.hidden = status === 'connected';
    faceitAuthLogoutButton.hidden = status !== 'connected' && !faceitAuthRevocationPending;
    const logoutLabel = faceitAuthLogoutButton.querySelector('[data-button-label]');

    (logoutLabel || faceitAuthLogoutButton).textContent = faceitAuthRevocationPending
      ? globalThis.FES_POPUP_I18N.literal('Повторить выход')
      : globalThis.FES_POPUP_I18N.literal('Отключить');
    faceitAuthLogoutButton.setAttribute(
      'aria-label',
      (logoutLabel || faceitAuthLogoutButton).textContent
    );
    faceitAuthLogoutButton.title = (logoutLabel || faceitAuthLogoutButton).textContent;
    const accountName = document.querySelector('#customizationAccountName');

    if (accountName) {
      accountName.toggleAttribute('data-fes-user-content', Boolean(nickname));
      accountName.textContent = nickname || globalThis.FES_POPUP_I18N.literal('FACEIT подключён');
    }
    setFaceitAuthBusy(faceitAuthBusy);
    // A closed FACEIT tab cannot confirm anything: no poll, no timeout error.
    if (status !== 'pending' || !requestId || tabClosed) stopFaceitAuthPolling();
    renderProfileCustomizationState();
  }

  function startFaceitAuthPolling() {
    stopFaceitAuthPolling();
    if (
      faceitAuthStateStatus !== 'pending' ||
      !faceitAuthRequestId ||
      faceitAuthTabClosedRequestId === faceitAuthRequestId
    )
      return;
    faceitAuthPollTimer = window.setInterval(pollFaceitAuthStatus, FACEIT_AUTH_POLL_INTERVAL_MS);
    pollFaceitAuthStatus();
  }

  function stopFaceitAuthPolling() {
    if (!faceitAuthPollTimer) return;
    window.clearInterval(faceitAuthPollTimer);
    faceitAuthPollTimer = 0;
    faceitAuthPollAttempts = 0;
  }

  function pollFaceitAuthStatus() {
    if (faceitAuthStateStatus !== 'pending' || !faceitAuthRequestId) {
      stopFaceitAuthPolling();

      return;
    }
    faceitAuthPollAttempts += 1;
    if (faceitAuthPollAttempts > FACEIT_AUTH_POLL_MAX_ATTEMPTS) {
      const requestId = faceitAuthRequestId;

      setFaceitAuthStatus(
        { auth_request_id: requestId, status: 'error' },
        globalThis.FES_POPUP_I18N.literal('Не удалось подтвердить вход. Подключите снова.')
      );

      return;
    }
    const requestId = faceitAuthRequestId;

    sendFaceitAuthMessage(
      { type: 'fesFaceitAuthStatusGet', authRequestId: requestId },
      (response) => {
        if (requestId !== faceitAuthRequestId || faceitAuthStateStatus !== 'pending') return;
        if (chrome.runtime.lastError || !response?.ok) {
          if ([401, 404, 410].includes(Number(response?.status))) {
            setFaceitAuthStatus(
              { status: 'error' },
              globalThis.FES_POPUP_I18N.literal('Сессия истекла')
            );
          }

          return;
        }
        setFaceitAuthStatus(response.data);
        refreshProfileCustomizationPublishStatus();
      }
    );
  }

  function refreshFaceitAuthStatus() {
    if (!faceitAuthRequestId || faceitAuthBusy || faceitAuthRefreshInFlight) return;
    const requestId = faceitAuthRequestId;
    const playerId = faceitAuthPlayerId;

    faceitAuthRefreshInFlight = true;
    sendFaceitAuthMessage(
      { type: 'fesFaceitAuthStatusGet', authRequestId: requestId },
      (response) => {
        faceitAuthRefreshInFlight = false;
        if (requestId !== faceitAuthRequestId || playerId !== faceitAuthPlayerId) return;
        if (chrome.runtime.lastError || !response?.ok) {
          if ([401, 404, 410].includes(Number(response?.status))) {
            setFaceitAuthStatus(
              { status: 'error' },
              globalThis.FES_POPUP_I18N.literal('Сессия истекла')
            );
          }

          return;
        }
        setFaceitAuthStatus(response.data);
        if (faceitAuthStateStatus === 'connected') refreshProfileCustomizationPublishStatus();
      }
    );
  }

  function normalizeFaceitAuthStatus(value) {
    const status = String(value || '').trim();

    return ['pending', 'connected', 'error', 'disconnected'].includes(status)
      ? status
      : 'disconnected';
  }

  function normalizeProfileMaterialSettings(settings) {
    const migrated = globalThis.FES_PROFILE_MATERIAL_SETTINGS.migrate(settings);

    return {
      profileBackgroundPanelColor: normalizeColor(
        migrated.profileBackgroundPanelColor,
        ''
      ).toUpperCase(),
      profileBackgroundCardColor: normalizeColor(
        migrated.profileBackgroundCardColor,
        ''
      ).toUpperCase(),
      profileBackgroundPanelOpacity: normalizeOpacity(
        migrated.profileBackgroundPanelOpacity ?? 0.34,
        0.34
      ),
      profileBackgroundCardOpacity: normalizeOpacity(
        migrated.profileBackgroundCardOpacity ?? 0.92,
        0.92
      ),
      profileBackgroundOutlineOpacity: normalizeOpacity(
        migrated.profileBackgroundOutlineOpacity ?? 0.22,
        0.22
      ),
      profileBackgroundOutlineWidth: normalizeNumber(
        migrated.profileBackgroundOutlineWidth ?? 1,
        1,
        0,
        6
      ),
      profileBackgroundOutlineColor: normalizeColor(
        migrated.profileBackgroundOutlineColor,
        '#FF5500'
      ),
    };
  }

  function captureProfileMaterialControls() {
    const keys = [
      'profileBackgroundPanelOpacity',
      'profileBackgroundCardOpacity',
      'profileBackgroundOutlineOpacity',
      'profileBackgroundOutlineWidth',
      'profileBackgroundOutlineColor',
    ];
    const controls = [
      profileBackgroundPanelOpacityInput,
      profileBackgroundCardOpacityInput,
      profileBackgroundOutlineOpacityInput,
      profileBackgroundOutlineWidthInput,
      profileBackgroundOutlineColorInput,
    ];

    controls.forEach((input, index) => {
      profileBackgroundMaterialSettings[keys[index]] = input.value;
    });
    // Fill colors change only through their palette events. Reading their displayed
    // native fallback here would turn the empty native-color sentinel into an override.
    profileBackgroundMaterialSettings = normalizeProfileMaterialSettings(
      profileBackgroundMaterialSettings
    );
  }

  function renderProfileMaterialControls() {
    const settings = profileBackgroundMaterialSettings;
    // Labels stay as written in popup.html: the popup i18n keeps those nodes
    // translated, and replacing them here would detach them from language changes.
    /** @type {[HTMLInputElement, Element, number | string][]} */
    const rows = [
      [
        profileBackgroundPanelOpacityInput,
        profileBackgroundPanelOpacityValue,
        settings.profileBackgroundPanelOpacity,
      ],
      [
        profileBackgroundCardOpacityInput,
        profileBackgroundCardOpacityValue,
        settings.profileBackgroundCardOpacity,
      ],
      [
        profileBackgroundOutlineOpacityInput,
        profileBackgroundOutlineOpacityValue,
        settings.profileBackgroundOutlineOpacity,
      ],
    ];

    for (const [input, output, value] of rows) setOpacityInput(input, output, value, 0);
    profileBackgroundOutlineWidthInput.max = '6';
    setNumberInput(
      profileBackgroundOutlineWidthInput,
      profileBackgroundOutlineWidthValue,
      settings.profileBackgroundOutlineWidth,
      1,
      'px'
    );
    profileBackgroundOutlineColorInput.value = settings.profileBackgroundOutlineColor;
    profileBackgroundFillColorEditor.hidden = false;
    profileBackgroundPanelColorInput.value = settings.profileBackgroundPanelColor || '#080808';
    profileBackgroundCardColorInput.value = settings.profileBackgroundCardColor || '#151515';
    for (const button of profileBackgroundMaterialButtons) {
      button.setAttribute(
        'aria-pressed',
        String(button.getAttribute('data-profile-material-mode') === profileBackgroundMaterialMode)
      );
    }
  }

  function refreshProfileColorResetButtons() {
    for (const button of profileBackgroundColorResetButtons) {
      const id = button.getAttribute('data-profile-color-reset');
      const input = /** @type {HTMLInputElement} */ (document.getElementById(id));

      // Цвет текста не зависит от фона: его палитра и сброс доступны всегда.
      button.disabled = input.disabled;
    }
  }

  function resetProfileColor(id) {
    const button = profileBackgroundColorResetButtons.find(
      (control) => control.getAttribute('data-profile-color-reset') === id
    );

    if (!button || button.disabled) return;
    captureProfileMaterialControls();
    if (id === 'profileBackgroundPanelColor' || id === 'profileBackgroundCardColor') {
      profileBackgroundMaterialSettings[id] = '';
      renderProfileMaterialControls();
    } else if (id === 'profileBackgroundOutlineColor') {
      profileBackgroundOutlineColorInput.value = '#FF5500';
      applyPopupAccent(profileBackgroundOutlineColorInput.value, true);
    } else if (id === 'profileBackgroundEffectColor') {
      profileBackgroundEffectColorInput.value = '#dbeafe';
    } else if (id === 'profileBackgroundTextColor') {
      profileBackgroundTextColorInput.value = '#ffffff';
      profileBackgroundTextColorActive = false;
    } else return;
    previewCurrentProfileCustomizationSettings();
    queueProfileCustomizationSelfSync();
    refreshProfileColorResetButtons();
  }

  function getProfileCustomizationSettings() {
    captureProfileMaterialControls();

    return {
      [PROFILE_BACKGROUND_VISIBILITY_SCOPE_KEY]: profileBackgroundVisibilityScopeSelect.value,
      [PROFILE_BACKGROUND_PARALLAX_KEY]: profileBackgroundParallaxToggle.checked,
      [PROFILE_BACKGROUND_MATCH_HISTORY_RESULT_OUTLINES_KEY]:
        profileBackgroundMatchHistoryResultOutlinesToggle.checked,
      ...Object.fromEntries(
        profileGlowControls.flatMap((glow) => [
          [glow.key, glow.toggle.checked],
          [glow.intensityKey, normalizeOpacity(glow.input.value, 0.5)],
        ])
      ),
      [PROFILE_BACKGROUND_FULLSCREEN_KEY]: profileBackgroundFullscreenToggle.checked,
      [PROFILE_BACKGROUND_BACKDROP_OPACITY_KEY]: normalizeOpacity(
        profileBackgroundBackdropOpacityInput.value,
        0.4
      ),
      ...profileBackgroundMaterialSettings,
      profileBackgroundMaterialMode,
      [PROFILE_BACKGROUND_EFFECT_KEY]: ['none', 'stars', 'glow', 'parallax'].includes(
        profileBackgroundEffectSelect.value
      )
        ? profileBackgroundEffectSelect.value
        : 'none',
      [PROFILE_BACKGROUND_EFFECT_COLOR_KEY]: normalizeColor(
        profileBackgroundEffectColorInput.value,
        '#dbeafe'
      ),
      [PROFILE_BACKGROUND_EFFECT_INTENSITY_KEY]: normalizeOpacity(
        profileBackgroundEffectIntensityInput.value,
        0.55
      ),
      [PROFILE_BACKGROUND_DESATURATE_KEY]: profileBackgroundDesaturateToggle.checked,
      [PROFILE_BACKGROUND_OWN_FALLBACK_KEY]: profileBackgroundOwnFallbackToggle.checked,
      ...(profileBackgroundFontAsset
        ? { [PROFILE_BACKGROUND_FONT_ASSET_KEY]: profileBackgroundFontAsset }
        : {}),
      // Выключенный цвет текста — отсутствие ключа: сервер хранит только заданный цвет.
      ...(profileBackgroundTextColorActive
        ? {
            [PROFILE_BACKGROUND_TEXT_COLOR_KEY]: normalizeColor(
              profileBackgroundTextColorInput.value,
              '#ffffff'
            ),
          }
        : {}),
    };
  }

  function previewProfileCustomizationSettings(settings, previewActive = true) {
    profileCustomizationPendingPreviewSettings = { settings, previewActive };
    if (profileCustomizationPreviewFrame) return;
    profileCustomizationPreviewFrame = window.requestAnimationFrame(() => {
      profileCustomizationPreviewFrame = 0;
      const nextSettings = profileCustomizationPendingPreviewSettings;

      profileCustomizationPendingPreviewSettings = null;
      if (nextSettings) {
        chrome.runtime.sendMessage({
          type: 'fesProfileCustomizationPreview',
          ...nextSettings,
        });
      }
    });
  }

  window.addEventListener('pagehide', () => {
    if (profileCustomizationPreviewFrame)
      window.cancelAnimationFrame(profileCustomizationPreviewFrame);
    chrome.runtime.sendMessage({ type: 'fesProfileCustomizationPreview', previewActive: false });
  });

  function refreshProfileCustomizationPublishStatus() {
    const requestId = ++profileCustomizationStatusRequestId;

    premiumStatusLoading = false;
    const editRevision = profileCustomizationEditRevision;

    if (faceitAuthStateStatus !== 'connected' || !faceitAuthPlayerId) {
      profileCustomizationOfflineState = false;
      renderProfileCustomizationState();

      return;
    }
    premiumStatusLoading = true;
    renderPremiumStatus();
    chrome.runtime.sendMessage({ type: 'fesProfileCustomizationStatusGet' }, (response) => {
      if (requestId !== profileCustomizationStatusRequestId) return;
      premiumStatusLoading = false;
      if (chrome.runtime.lastError || !response?.ok) {
        premiumStatusData = null;
        if ([401, 410].includes(Number(response?.status))) {
          setFaceitAuthStatus(
            { status: 'error' },
            globalThis.FES_POPUP_I18N.literal('Сессия истекла')
          );

          return;
        }
        profileCustomizationOfflineState = true;
        renderProfileCustomizationState();

        return;
      }
      profileCustomizationOfflineState = false;
      profileCustomizationStatusHydrated = true;
      // Premium belongs to the response envelope, independently of the background.
      // Mutation responses omit it, so only a fresh StatusGet replaces this state.
      const data = response.data;
      const until = data?.premium_until;
      const validUntil =
        until === null || (typeof until === 'string' && Number.isFinite(Date.parse(until)));

      premiumStatusData =
        typeof data?.premium_active === 'boolean' &&
        typeof data?.payments_configured === 'boolean' &&
        validUntil &&
        (!data.premium_active || until !== null)
          ? { active: data.premium_active, until, paymentsConfigured: data.payments_configured }
          : null;
      applyProfileCustomizationStatus(
        response.data,
        profileCustomizationEditPending || editRevision !== profileCustomizationEditRevision
      );
      flushPendingProfileBackgroundFontPublish();
    });
  }

  function revalidateProfileCustomization() {
    if (faceitAuthRequestId) refreshFaceitAuthStatus();
    refreshProfileCustomizationPublishStatus();
  }

  function renderProfileCustomizationState() {
    renderPremiumStatus();
    const connected = faceitAuthStateStatus === 'connected';
    const offline = connected && profileCustomizationOfflineState;

    if (
      pendingProfileCustomizationDeletion &&
      (!connected ||
        offline ||
        pendingProfileCustomizationDeletion.auth_request_id !== faceitAuthRequestId ||
        pendingProfileCustomizationDeletion.faceit_player_id !== faceitAuthPlayerId ||
        pendingProfileCustomizationDeletion.etag !== confirmedProfileCustomization?.etag)
    ) {
      cancelProfileCustomizationDeletion();
    }

    if (profileCustomizationOffline instanceof HTMLElement) {
      profileCustomizationOffline.hidden = !offline;
    }
    if (profileCustomizationLocked instanceof HTMLElement) {
      profileCustomizationLocked.hidden = connected || offline;
    }
    if (profileCustomizationOnline instanceof HTMLElement) {
      profileCustomizationOnline.hidden = !connected || offline;
    }
    if (profileLibraryCopyAllowedToggle) {
      profileLibraryCopyAllowedToggle.disabled =
        !connected ||
        offline ||
        !profileCustomizationStatusHydrated ||
        !hasProfileBackground ||
        profileLibraryCopyAllowedSaving;
    }
    syncProfileLibrarySubmitAvailability();
    syncProfileStyleShareControls();
  }

  function requestProfileCustomizationDeletion(event) {
    if (
      !event?.isTrusted ||
      !hasProfileBackground ||
      faceitAuthStateStatus !== 'connected' ||
      !profileCustomizationStatusHydrated ||
      profileCustomizationEditPending ||
      profileBackgroundClearButton.disabled
    )
      return;
    const revision = Number(confirmedProfileCustomization?.revision);
    const etag = confirmedProfileCustomization?.etag;

    if (
      !faceitAuthPlayerId ||
      !Number.isSafeInteger(revision) ||
      revision < 1 ||
      etag !== `profile:${faceitAuthPlayerId}:${revision}`
    )
      return;
    pendingProfileCustomizationDeletion = {
      auth_request_id: faceitAuthRequestId,
      faceit_player_id: faceitAuthPlayerId,
      revision,
      etag,
    };
    profileBackgroundDeleteConfirmation.hidden = false;
  }

  function cancelProfileCustomizationDeletion() {
    pendingProfileCustomizationDeletion = null;
    profileBackgroundDeleteConfirmation.hidden = true;
  }

  function deleteProfileCustomization(event) {
    const intent = pendingProfileCustomizationDeletion;

    if (!event?.isTrusted || !intent || profileBackgroundClearButton.disabled) return;
    cancelProfileCustomizationDeletion();
    if (
      !hasProfileBackground ||
      faceitAuthStateStatus !== 'connected' ||
      !profileCustomizationStatusHydrated ||
      profileCustomizationEditPending ||
      intent.auth_request_id !== faceitAuthRequestId ||
      intent.faceit_player_id !== faceitAuthPlayerId ||
      intent.etag !== confirmedProfileCustomization?.etag
    )
      return;
    profileBackgroundClearButton.disabled = true;
    setProfileBackgroundStatus(globalThis.FES_POPUP_I18N.literal('Удаляем фон...'));
    chrome.runtime.sendMessage(
      { type: 'fesProfileCustomizationDelete', payload: intent },
      (response) => {
        profileBackgroundClearButton.disabled = false;
        if (
          intent.auth_request_id !== faceitAuthRequestId ||
          intent.faceit_player_id !== faceitAuthPlayerId
        )
          return;
        if (chrome.runtime.lastError || !response?.ok) {
          if (response?.status === 412) {
            setProfileBackgroundStatus(
              globalThis.FES_POPUP_I18N.literal(
                'Профиль изменён на другом устройстве. Повторите удаление.'
              )
            );
            refreshProfileCustomizationPublishStatus();
          } else {
            setProfileBackgroundStatus(
              response?.error ||
                chrome.runtime.lastError?.message ||
                globalThis.FES_POPUP_I18N.literal('Не удалось удалить фон')
            );
          }

          return;
        }
        // Ответ запущенного до DELETE StatusGet больше не может вернуть удалённый фон.
        profileCustomizationStatusRequestId += 1;
        premiumStatusLoading = false;
        applyProfileCustomizationStatus(response.data);
        profileCustomizationStatusHydrated = true;
        syncProfileMatchResultOutlineColorToggle();
        setProfileBackgroundStatus(globalThis.FES_POPUP_I18N.literal('Фон удалён'));
      }
    );
  }

  function applyProfileCustomizationStatus(data = {}, preserveControls = false) {
    const previous = confirmedProfileCustomization;
    const pending = data?.pending_customization || null;
    const active = data?.active_customization || null;
    const latest = data?.latest_customization || null;
    const rawProfile = data?.profile || data?.customization || active || latest || null;
    let nextProfile =
      rawProfile && typeof rawProfile === 'object' && !Array.isArray(rawProfile)
        ? rawProfile
        : null;

    if (nextProfile && !nextProfile.library_item_id && previous?.library_item_id) {
      const sameAssetId =
        nextProfile.asset_id && previous.asset_id && nextProfile.asset_id === previous.asset_id;
      const sameAssetUrl =
        !nextProfile.asset_id &&
        !previous.asset_id &&
        nextProfile.asset_url &&
        nextProfile.asset_url === previous.asset_url;

      if (sameAssetId || sameAssetUrl) {
        nextProfile = { ...nextProfile, library_item_id: previous.library_item_id };
      }
    }

    confirmedProfileCustomization = nextProfile;
    if (data?.media_privileges)
      profileMediaSoundAllowed = data.media_privileges.video_audio === true;
    if (!preserveControls) applyProfileCustomizationCloudProfile(confirmedProfileCustomization);
    renderProfileCustomizationState();

    if (pending?.status) {
      setProfileCustomizationPublishStatus(pending.status);

      return;
    }
    if (active?.status) {
      setProfileCustomizationPublishStatus(active.status);

      return;
    }
    if (latest?.status) {
      setProfileCustomizationPublishStatus(latest.status);

      return;
    }
    setProfileCustomizationPublishStatus('local');
  }

  function applyProfileCustomizationCloudProfile(profile) {
    // Полный экран и «мой фон для пустых профилей» — ЛОКАЛЬНЫЕ
    // (Админ, 2026-09-05/06): серверный профиль их больше не перезаписывает.
    // Раньше облачный ответ прилетал ПОСЛЕ локального чтения и возвращал
    // тумблеры в серверное состояние («не выключается», «сбрасывается
    // после обновления»).
    const render = profile?.render && typeof profile.render === 'object' ? profile.render : {};
    const settings =
      profile?.settings && typeof profile.settings === 'object' && !Array.isArray(profile.settings)
        ? profile.settings
        : {};
    const scopeEditRevision = profileCustomizationEditRevision;

    chrome.storage.local.get([PROFILE_BACKGROUND_VISIBILITY_SCOPE_KEY], (stored) => {
      if (scopeEditRevision !== profileCustomizationEditRevision) return;
      const scope =
        stored[PROFILE_BACKGROUND_VISIBILITY_SCOPE_KEY] ||
        settings[PROFILE_BACKGROUND_VISIBILITY_SCOPE_KEY];

      if (['own', 'friends', 'all'].includes(scope))
        profileBackgroundVisibilityScopeSelect.value = scope;
    });
    const effectiveAssetUrl = String(profile?.asset_url || render.asset_url || '').trim();
    const hasCloudProfileBackground = Boolean(effectiveAssetUrl);

    hasProfileBackground = hasCloudProfileBackground;
    setOpacityInput(
      profileBackgroundBackdropOpacityInput,
      profileBackgroundBackdropOpacityValue,
      settings[PROFILE_BACKGROUND_BACKDROP_OPACITY_KEY],
      0.4
    );
    profileBackgroundMaterialMode =
      settings.profileBackgroundMaterialMode === 'glass' ? 'glass' : 'normal';
    profileBackgroundMaterialSettings = normalizeProfileMaterialSettings(settings);
    renderProfileMaterialControls();
    const fontAsset = String(settings[PROFILE_BACKGROUND_FONT_ASSET_KEY] || '');

    profileBackgroundFontAsset = PROFILE_BACKGROUND_FONT_ASSET_PATTERN.test(fontAsset)
      ? fontAsset
      : '';
    renderProfileBackgroundFont();
    const textColor = normalizeColor(settings[PROFILE_BACKGROUND_TEXT_COLOR_KEY], '');

    profileBackgroundTextColorActive = Boolean(textColor);
    // Без переопределения палитра показывает штатный белый цвет текста.
    profileBackgroundTextColorInput.value = textColor || '#ffffff';
    refreshProfileColorResetButtons();
    // Without a saved profile the controls show defaults, not the user's chosen accent.
    if (profile) applyPopupAccent(profileBackgroundOutlineColorInput.value, true);
    profileBackgroundParallaxToggle.checked =
      settings[PROFILE_BACKGROUND_PARALLAX_KEY] === true ||
      (settings[PROFILE_BACKGROUND_PARALLAX_KEY] === undefined &&
        settings[PROFILE_BACKGROUND_EFFECT_KEY] === 'parallax');
    profileBackgroundMatchHistoryResultOutlinesToggle.checked =
      settings[PROFILE_BACKGROUND_MATCH_HISTORY_RESULT_OUTLINES_KEY] !== false;
    syncProfileMatchResultOutlineColorToggle();
    for (const glow of profileGlowControls) {
      glow.toggle.checked = settings[glow.key] === true;
      setOpacityInput(glow.input, glow.value, settings[glow.intensityKey], 0.5);
      glow.row.hidden = !glow.toggle.checked;
    }
    profileBackgroundEffectSelect.value = ['none', 'stars', 'glow'].includes(
      settings[PROFILE_BACKGROUND_EFFECT_KEY]
    )
      ? settings[PROFILE_BACKGROUND_EFFECT_KEY]
      : 'none';
    profileBackgroundEffectColorInput.value = normalizeColor(
      settings[PROFILE_BACKGROUND_EFFECT_COLOR_KEY],
      '#dbeafe'
    );
    setOpacityInput(
      profileBackgroundEffectIntensityInput,
      profileBackgroundEffectIntensityValue,
      settings[PROFILE_BACKGROUND_EFFECT_INTENSITY_KEY],
      0.55
    );
    previewProfileBackgroundEffect(false);
    // «Обесцветить» — синк-ключ: локальная копия вычищается пургем после
    // каждого принятого паблиша, поэтому чекбокс обязан восстанавливаться
    // из подтверждённого серверного дескриптора (verifier ac30b66c:
    // без этой ноги свежий попап при серверном ON показывал ВЫКЛ —
    // выключить было нельзя).
    profileBackgroundDesaturateToggle.checked =
      settings[PROFILE_BACKGROUND_DESATURATE_KEY] === true;
    if (profileLibraryCopyAllowedToggle && !profileLibraryCopyAllowedSaving)
      profileLibraryCopyAllowedToggle.checked = profile?.allow_copy !== false;
    updateProfileBackgroundMediaPreview(profile);
    if (profileBackgroundFileLabel) {
      const label = profileBackgroundFileLabel.querySelector?.('[data-button-label]');

      (label || profileBackgroundFileLabel).textContent = hasCloudProfileBackground
        ? globalThis.FES_POPUP_I18N.literal('Заменить')
        : globalThis.FES_POPUP_I18N.literal('Загрузить');
      profileBackgroundFileLabel.setAttribute?.(
        'aria-label',
        hasCloudProfileBackground
          ? globalThis.FES_POPUP_I18N.literal('Заменить фон')
          : globalThis.FES_POPUP_I18N.literal('Загрузить фон')
      );
      profileBackgroundFileLabel.title = hasCloudProfileBackground
        ? globalThis.FES_POPUP_I18N.literal('Заменить фон')
        : globalThis.FES_POPUP_I18N.literal('Загрузить фон');
    }
    profileBackgroundClearButton.hidden = !hasCloudProfileBackground;
    if (profileCustomizationActiveControls instanceof HTMLElement) {
      profileCustomizationActiveControls.hidden = !hasCloudProfileBackground;
    }
    // Успешное состояние не подписываем (Админ, 2026-09-06): превью и так
    // показывает фон, постоянная строка о синхронизации — шум.
    setProfileBackgroundStatus('');
    renderProfileCustomizationState();
  }

  function updateProfileBackgroundMediaPreview(profile) {
    const render = profile?.render || {};
    const url = String(profile?.asset_url || render.asset_url || '').trim();
    const poster = String(profile?.poster_url || render.poster_url || '').trim();
    const isVideo = /\.mp4(?:[?#]|$)/i.test(url);
    const showVideo = isVideo && profileBackgroundMotionEnabledToggle.checked;
    let imageUrl = url;

    if (isVideo || (!profileBackgroundMotionEnabledToggle.checked && poster)) imageUrl = poster;
    recordBackgroundPreviewSelection(profile, url, poster, isVideo, showVideo, imageUrl);

    profileBackgroundPreview.hidden = showVideo || !imageUrl;
    if (imageUrl && !showVideo) profileBackgroundPreview.src = imageUrl;
    else profileBackgroundPreview.removeAttribute('src');
    profileBackgroundVideoPreview.hidden = !showVideo;
    profileBackgroundVideoPreview.poster = poster;
    if (showVideo) {
      if (profileBackgroundVideoPreview.getAttribute('src') !== url) {
        profileBackgroundVideoPreview.src = url;
        profileBackgroundVideoPreview.load();
      }
    } else if (profileBackgroundVideoPreview.hasAttribute('src')) {
      profileBackgroundVideoPreview.pause();
      profileBackgroundVideoPreview.removeAttribute('src');
      profileBackgroundVideoPreview.load();
    }
    syncProfileBackgroundPreviewPlayback();
  }

  function syncProfileBackgroundPreviewPlayback() {
    const video = profileBackgroundVideoPreview;
    const active = video.closest('[data-panel]')?.classList.contains('is-active');

    if (video.hidden || document.hidden || !active) video.pause();
    else {
      video.muted = true;
      const observer = backgroundPreviewObserver;

      video.play().catch((error) => observer?.rejected(error));
    }
  }

  function recordBackgroundPreviewSelection(profile, url, poster, isVideo, showVideo, imageUrl) {
    try {
      const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
      const animated =
        isVideo ||
        profile?.render?.animated === true ||
        profile?.asset_descriptor?.animated === true;
      let selected = imageUrl ? 'poster' : 'none';
      let diagnosticReason = reduced ? 'popup-preview-policy' : 'animation-allowed';

      if (showVideo || (imageUrl && imageUrl !== poster)) selected = 'original';
      if (!showVideo && imageUrl && imageUrl === poster) diagnosticReason = 'local-motion-disabled';
      if (!animated) diagnosticReason = 'static-media';
      const diagnostic = {
        ...globalThis.FES_BACKGROUND_DIAGNOSTICS?.profile(profile),
        surface: 'popup',
        source: profile ? 'owner' : 'native-faceit',
        animated,
        motion_disabled: !profileBackgroundMotionEnabledToggle.checked,
        reduced_motion: reduced,
        media_type: isVideo ? 'video/mp4' : profile?.asset_descriptor?.content_type || 'unknown',
        selected,
        reason: diagnosticReason,
        evidence: 'unobserved',
      };
      const key = JSON.stringify([url, poster, diagnostic]);

      if (key === backgroundPreviewDiagnosticKey) return;
      backgroundPreviewDiagnosticKey = key;
      backgroundPreviewObserver?.stop();
      backgroundPreviewObserver = null;
      globalThis.FES_BACKGROUND_DIAGNOSTICS?.record('media-selected', diagnostic, 'popup');
      if (showVideo)
        backgroundPreviewObserver = globalThis.FES_BACKGROUND_DIAGNOSTICS?.observeVideo(
          profileBackgroundVideoPreview,
          diagnostic,
          'popup'
        );
    } catch {
      /* Diagnostics must not affect popup rendering. */
    }
  }
  window.addEventListener('pagehide', () => backgroundPreviewObserver?.stop('route-changed'));

  // Контекст окружения для диагностики (без URL/токенов): версия из манифеста,
  // браузер, экран, платформа. Заполняет и строку версии в «Информации».
  function getExtensionVersion() {
    try {
      return (
        chrome.runtime.getManifest().version || globalThis.FES_POPUP_I18N.literal('неизвестно')
      );
    } catch {
      return globalThis.FES_POPUP_I18N.literal('неизвестно');
    }
  }

  function getDiagnosticEnvironmentSnapshot() {
    const version = getExtensionVersion();

    return {
      surface: 'popup',
      version,
      userAgent: sanitizeDiagnosticText(navigator.userAgent, 120),
      platform: sanitizeDiagnosticText(navigator.platform || '', 40),
      language: sanitizeDiagnosticText(navigator.language || '', 12),
      screen: `${window.screen.width}x${window.screen.height} @${window.devicePixelRatio}x`,
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      timezone: sanitizeDiagnosticText(Intl.DateTimeFormat().resolvedOptions().timeZone || '', 48),
    };
  }

  function getDiagnosticSettingsSnapshot() {
    return new Promise((resolve) => {
      chrome.storage.local.get(DIAGNOSTIC_SETTING_KEYS, (stored) => {
        const snapshot = {};

        for (const key of DIAGNOSTIC_SETTING_KEYS) {
          const value = stored[key];

          if (typeof value === 'boolean' || typeof value === 'number') {
            snapshot[key] = value;
          } else if (key === 'extensionEnabled') {
            snapshot[key] = value !== false;
          }
        }
        resolve(snapshot);
      });
    });
  }

  function recordUserSettingAction(value) {
    if (typeof value !== 'boolean' && typeof value !== 'number') return;
    recordExtensionDiagnostic({
      category: 'user-action',
      status: 'setting-change',
    });
  }

  function recordSessionStartDiagnostic() {
    if (extensionVersionValue) {
      const env = { version: getExtensionVersion() };

      extensionVersionValue.textContent = `v${env.version}`;
    }
    recordExtensionDiagnostic({
      category: 'session',
      status: 'popup-open',
    });
    getDiagnosticSettingsSnapshot().then((snapshot) => {
      recordExtensionDiagnostic({
        category: 'session',
        status: 'settings-snapshot',
        details: {
          surface: 'popup',
          extension_enabled: snapshot.extensionEnabled !== false,
          motion_disabled: snapshot[PROFILE_BACKGROUND_MOTION_DISABLED_KEY] === true,
          fallback_enabled: snapshot[PROFILE_BACKGROUND_OWN_FALLBACK_KEY] !== false,
        },
      });
    });
  }

  // Поп-ап не пишет журнал напрямую: единственный писец — background-воркер
  // ('fesExtensionDiagnosticRecord'), он сериализует чтение-запись цепочкой.
  // Прямые параллельные записи из popup/content старта гонялись с heartbeat
  // burst и теряли session-строки.
  function recordExtensionDiagnostic(entry = {}) {
    try {
      const safeEntry = sanitizeDiagnosticEntry(entry);

      chrome.runtime.sendMessage(
        { type: 'fesExtensionDiagnosticRecord', payload: safeEntry },
        () => {
          void chrome.runtime.lastError;
        }
      );
    } catch {
      // Diagnostics must never break popup UI.
    }
  }

  function sanitizeDiagnosticEntry(entry = {}) {
    return {
      ts: entry.ts || Date.now(),
      category: sanitizeDiagnosticText(entry.category, 32),
      status: sanitizeDiagnosticText(entry.status, 40),
      details:
        globalThis.FES_BACKGROUND_DIAGNOSTICS?.clean({
          producer: 'popup',
          producer_version: globalThis.FES_BACKGROUND_DIAGNOSTICS.version,
          producer_build: globalThis.FES_BACKGROUND_DIAGNOSTICS.build,
          ...entry.details,
        }) || {},
    };
  }

  function sanitizeDiagnosticText(value, maxLength) {
    return String(value || '')
      .replace(/https?:\/\/\S+/g, '[url]')
      .replace(/[A-Za-z0-9_-]{32,}/g, '[id]')
      .slice(0, maxLength);
  }

  function exportDiagnosticLog() {
    chrome.runtime.sendMessage({ type: 'fesExtensionDiagnosticSnapshot' }, (response) => {
      if (chrome.runtime.lastError || !response?.ok) {
        if (diagnosticLogStatus)
          diagnosticLogStatus.textContent =
            globalThis.FES_POPUP_I18N.literal('Не удалось отправить');

        return;
      }
      const { rows, coverage } = response.snapshot;
      const payload = {
        exportedAt: new Date().toISOString(),
        environment: getDiagnosticEnvironmentSnapshot(),
        coverage,
        rows,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');

      link.href = url;
      link.download = `faceit-absolute-diagnostics-${Date.now()}.json`;
      link.click();
      URL.revokeObjectURL(url);
      if (diagnosticLogStatus)
        diagnosticLogStatus.textContent = `${globalThis.FES_POPUP_I18N.literal('Экспортировано записей')}: ${rows.length}`;
      recordExtensionDiagnostic({
        category: 'diagnostics',
        status: 'export',
      });
    });
  }

  function clearDiagnosticLog() {
    chrome.runtime.sendMessage({ type: 'fesExtensionDiagnosticClear' }, (response) => {
      if (chrome.runtime.lastError || !response?.ok) return;
      if (diagnosticLogStatus)
        diagnosticLogStatus.textContent = globalThis.FES_POPUP_I18N.literal('Логи очищены');
    });
  }

  function submitExtensionFeedback() {
    const message = String(extensionFeedbackText?.value || '')
      .trim()
      .slice(0, EXTENSION_FEEDBACK_MAX_MESSAGE_LENGTH);
    const contact = String(extensionFeedbackContact?.value || '')
      .trim()
      .slice(0, 256);

    // Админ, 2026-09-28: обращение валидно при заполненном сообщении ИЛИ
    // контактах — жалоба может состоять из одного «Телеграм: @name».
    if (!message && !contact) {
      setExtensionFeedbackStatus(
        globalThis.FES_POPUP_I18N.literal('Заполните сообщение или контакты')
      );

      return;
    }
    setExtensionFeedbackBusy(true);
    setExtensionFeedbackStatus(globalThis.FES_POPUP_I18N.literal('Отправляем...'));
    chrome.storage.local.get(
      [
        FACEIT_AUTH_STATUS_KEY,
        FACEIT_AUTH_PLAYER_ID_KEY,
        FACEIT_AUTH_NICKNAME_KEY,
        enabledMapIdsStorageKey,
        ENABLED_MAP_IDS_CONFIG_STATUS_KEY,
      ],
      (stored) => {
        chrome.runtime.sendMessage(
          {
            type: 'fesExtensionFeedbackSubmit',
            payload: {
              message,
              contact,
              diagnostics: {
                popup: {
                  faceit_auth_status: sanitizeDiagnosticText(stored[FACEIT_AUTH_STATUS_KEY], 40),
                  map_config_status: sanitizeDiagnosticText(
                    stored[ENABLED_MAP_IDS_CONFIG_STATUS_KEY],
                    80
                  ),
                  enabled_map_count: Array.isArray(stored[enabledMapIdsStorageKey])
                    ? stored[enabledMapIdsStorageKey].length
                    : 0,
                },
              },
            },
          },
          (response) => {
            setExtensionFeedbackBusy(false);
            if (chrome.runtime.lastError || !response?.ok) {
              setExtensionFeedbackStatus(
                response?.error ||
                  chrome.runtime.lastError?.message ||
                  globalThis.FES_POPUP_I18N.literal('Не удалось отправить')
              );
              recordExtensionDiagnostic({
                category: 'feedback',
                status: 'error',
              });

              return;
            }
            if (extensionFeedbackText) extensionFeedbackText.value = '';
            if (extensionFeedbackContact) extensionFeedbackContact.value = '';
            updateExtensionFeedbackSubmitState();
            setExtensionFeedbackStatus(globalThis.FES_POPUP_I18N.literal('Отправлено'));
            recordExtensionDiagnostic({ category: 'feedback', status: 'submitted' });
            globalThis.FES_FEEDBACK_HISTORY?.refresh();
          }
        );
      }
    );
  }

  function updateExtensionFeedbackSubmitState() {
    if (!extensionFeedbackSubmitButton) return;
    // Кнопка разблокируется, когда заполнено хотя бы одно из полей
    // (сообщение или контакты); пустая форма — заблокирована.
    const hasMessage = Boolean(String(extensionFeedbackText?.value || '').trim());
    const hasContact = Boolean(String(extensionFeedbackContact?.value || '').trim());

    extensionFeedbackSubmitButton.disabled = !(hasMessage || hasContact);
  }

  function setExtensionFeedbackBusy(isBusy) {
    if (extensionFeedbackSubmitButton) extensionFeedbackSubmitButton.disabled = isBusy;
    if (!isBusy) updateExtensionFeedbackSubmitState();
  }

  function setExtensionFeedbackStatus(text) {
    if (extensionFeedbackStatus) extensionFeedbackStatus.textContent = text;
  }

  function setProfileCustomizationPublishStatus(status) {
    const normalizedStatus = normalizeProfileCustomizationPublishStatus(status);
    // Постоянные строки про «онлайн: активен/локальный» — шум (Админ,
    // 2026-09-06): текст остаётся только у состояний, требующих реакции.
    const labels = {
      pending: globalThis.FES_POPUP_I18N.literal('Фон на модерации'),
      submitted: globalThis.FES_POPUP_I18N.literal('Фон на модерации'),
      rejected: globalThis.FES_POPUP_I18N.literal('Заявка отклонена'),
    };

    if (profileCustomizationPublishStatus) {
      profileCustomizationPublishStatus.textContent = labels[normalizedStatus] || '';
    }
    recordExtensionDiagnostic({ category: 'moderation', status: normalizedStatus });
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  // --- Библиотека фонов (Админ, 2026-08-29): сабмит, теги, allow_copy ---
  const profileLibrarySelectedTags = new Set();
  let profileLibraryTagsLoaded = false;

  function setProfileLibrarySubmitStatus(text) {
    if (profileLibrarySubmitStatus) profileLibrarySubmitStatus.textContent = text || '';
  }

  // «Опубликовать» активна только при подключённом FACEIT и загруженном фоне:
  // состояние читаем по контейнерам, которые рендерит renderProfileCustomizationState
  // и applyProfileCustomizationCloudProfile.
  function syncProfileLibrarySubmitAvailability() {
    if (!(profileLibraryExpandButton instanceof HTMLButtonElement)) return;
    const authOnline =
      profileCustomizationOnline instanceof HTMLElement && !profileCustomizationOnline.hidden;
    const hasActiveProfile =
      profileCustomizationActiveControls instanceof HTMLElement &&
      !profileCustomizationActiveControls.hidden;

    const expanded =
      profileLibrarySubmitSection instanceof HTMLElement && !profileLibrarySubmitSection.hidden;

    profileLibraryExpandButton.disabled = !expanded && !(authOnline && hasActiveProfile);
    syncProfileLibrarySoundField();
  }

  function hasSavedPopupClanTag() {
    const clanInput = /** @type {HTMLInputElement | null} */ (
      document.querySelector('#clanTagText')
    );

    return Boolean(clanInput?.value?.trim());
  }

  function syncProfileStyleShareControls() {
    if (profileStyleShareButton) {
      profileStyleShareButton.hidden = !(
        faceitAuthStateStatus === 'connected' &&
        (hasProfileBackground || hasSavedPopupClanTag())
      );
    }
  }

  function buildPopupShareText() {
    const styleShare = globalThis.FES_STYLE_SHARE;
    const settings = getProfileCustomizationSettings();
    const language = globalThis.FES_EXTENSION_LANGUAGE?.getLanguage?.() || 'ru';
    const shareUrl = styleShare?.buildShareUrl
      ? styleShare.buildShareUrl({
          libraryItemId: confirmedProfileCustomization?.library_item_id || '',
          settings,
          language,
        })
      : 'https://faceit.eelworg.ru/profile-library/?ref=profile_share';

    return styleShare?.buildShareText
      ? styleShare.buildShareText({
          shareUrl,
          translateLiteral: globalThis.FES_POPUP_I18N?.literal,
        })
      : shareUrl;
  }

  globalThis.FES_STYLE_SHARE_SYNC = syncProfileStyleShareControls;
  globalThis.FES_STYLE_SHARE_BUILD_TEXT = buildPopupShareText;

  if (profileStyleShareButton) {
    profileStyleShareButton.addEventListener('click', async () => {
      const shareText = buildPopupShareText();

      try {
        await navigator.clipboard.writeText(shareText);
        if (profileStyleShareStatus) {
          profileStyleShareStatus.textContent = globalThis.FES_POPUP_I18N.literal(
            'Ссылка и текст для лобби скопированы'
          );
        }
      } catch {
        if (profileStyleShareStatus) {
          profileStyleShareStatus.textContent = globalThis.FES_POPUP_I18N.literal(
            'Не удалось скопировать ссылку'
          );
        }
      }
    });
  }

  // The card is a screenshot of the user's own FACEIT profile. The background
  // worker opens the profile if needed (same tab on FACEIT, a new tab next to
  // any other site), captures it, and the PNG comes back here to download.
  // A FACEIT tab needs only the toolbar click in Chrome (activeTab survives
  // same-origin navigation); another site, and Firefox (its activeTab ends
  // with the page), need the optional all-sites access, asked once.
  const FACEIT_PAGE_URL = /^https:\/\/www\.faceit\.com\//i;
  const OWN_PROFILE_PAGE_URL = /^https:\/\/www\.faceit\.com\/[^/]+\/players\/([^/?#]+)/i;
  const IS_FIREFOX_POPUP = typeof globalThis.browser?.runtime?.getBrowserInfo === 'function';
  let profileCardActiveTab = null;

  void chrome.tabs
    .query({ active: true, currentWindow: true })
    .then(([tab]) => {
      profileCardActiveTab = tab || null;
    })
    .catch(() => undefined);

  function isOwnProfileTabUrl(url) {
    const match = String(url || '').match(OWN_PROFILE_PAGE_URL);

    try {
      return (
        decodeURIComponent(match?.[1] || '').toLowerCase() ===
        String(faceitAuthNickname || '').toLowerCase()
      );
    } catch {
      return false;
    }
  }

  if (profileStyleShareCardButton) {
    profileStyleShareCardButton.addEventListener('click', async () => {
      const literal = globalThis.FES_POPUP_I18N.literal;
      const setStatus = (text) => {
        if (profileStyleShareStatus) profileStyleShareStatus.textContent = literal(text);
      };
      const tab = profileCardActiveTab;

      if (!faceitAuthNickname || !tab?.id) {
        setStatus('Не удалось создать PNG-визитку');

        return;
      }
      const tabUrl = String(tab.url || '');
      const needsAllUrls =
        !isOwnProfileTabUrl(tabUrl) && (IS_FIREFOX_POPUP || !FACEIT_PAGE_URL.test(tabUrl));
      // Both start in this tick: the prompt needs the click's activation and may
      // close the popup, so the background waits for the grant on its own.
      const accessRequest = needsAllUrls
        ? chrome.permissions.request({ origins: ['<all_urls>'] }).catch(() => false)
        : Promise.resolve(true);
      const port = chrome.runtime.connect({ name: 'fesProfileCard' });
      const runResult = new Promise((resolve) => {
        port.onMessage.addListener(resolve);
        port.onDisconnect.addListener(() => resolve(null));
      });
      const pageLocale = tabUrl.match(
        /^https:\/\/www\.faceit\.com\/([a-z]{2}(?:-[a-z]{2})?)\//i
      )?.[1];

      port.postMessage({
        type: 'run',
        tabId: tab.id,
        nickname: faceitAuthNickname,
        locale:
          pageLocale || (globalThis.FES_EXTENSION_LANGUAGE?.getLanguage?.() === 'ru' ? 'ru' : 'en'),
        needsAllUrls,
      });
      profileStyleShareCardButton.disabled = true;
      setStatus('Готовим PNG-визитку…');
      try {
        if (!(await accessRequest)) {
          port.postMessage({ type: 'cancel' });
          setStatus('Без доступа к сайтам визитку можно сделать только со страницы FACEIT');

          return;
        }
        const result = await runResult;

        if (!result?.ok) {
          setStatus(result?.error || 'Не удалось создать PNG-визитку');

          return;
        }
        const styleShare = globalThis.FES_STYLE_SHARE;
        const blob = styleShare?.dataImageUrlToBlob?.(result.pngDataUrl);

        if (!blob || !styleShare?.deliverCardPngBlob) throw new Error('No card');
        const delivered = await styleShare.deliverCardPngBlob(blob, faceitAuthNickname);

        setStatus(
          delivered.copiedImage ? 'PNG-визитка скачана и скопирована' : 'PNG-визитка скачана'
        );
      } catch {
        setStatus('Не удалось создать PNG-визитку');
      } finally {
        port.disconnect();
        profileStyleShareCardButton.disabled = false;
      }
    });
  }

  // Backgrounds of admin/media uploads keep their audio; its name is asked
  // only then and prefilled with the name the media already carries.
  function syncProfileLibrarySoundField() {
    if (!(profileLibrarySubmitSoundField instanceof HTMLElement) || !profileLibrarySubmitSoundTitle)
      return;
    const descriptor = confirmedProfileCustomization?.asset_descriptor;
    const hasAudio = profileMediaSoundAllowed && descriptor?.has_audio === true;
    const assetKey = hasAudio
      ? String(descriptor.asset_key || descriptor.sha256 || descriptor.asset_url || '')
      : '';

    profileLibrarySubmitSoundField.hidden = !hasAudio;
    // A typed name belongs to one background: another background starts from
    // its own stored name instead of the previous one.
    if (profileLibrarySubmitSoundTitle.dataset.assetKey !== assetKey) {
      profileLibrarySubmitSoundTitle.dataset.assetKey = assetKey;
      profileLibrarySubmitSoundTitle.value =
        hasAudio && typeof descriptor.sound_title === 'string'
          ? descriptor.sound_title.slice(0, 80)
          : '';
      if (profileLibraryDraftSound?.assetKey === assetKey && assetKey)
        profileLibrarySubmitSoundTitle.value = profileLibraryDraftSound.title;
    }
  }

  // Черновик публикации переживает закрытие поп-апа (Админ, 2026-09-01):
  // название, выбранные теги и раскрытость формы — в chrome.storage.local.
  const PROFILE_LIBRARY_DRAFT_KEY = 'profileLibraryDraft';

  function saveProfileLibraryDraft(patch) {
    try {
      chrome.storage.local.get(PROFILE_LIBRARY_DRAFT_KEY, (stored) => {
        const previous = stored?.[PROFILE_LIBRARY_DRAFT_KEY];
        const draft = {
          ...(previous && typeof previous === 'object' && !Array.isArray(previous) ? previous : {}),
          ...patch,
        };

        chrome.storage.local.set({ [PROFILE_LIBRARY_DRAFT_KEY]: draft });
      });
    } catch {
      // Черновик не критичен.
    }
  }

  function clearProfileLibraryDraft() {
    try {
      chrome.storage.local.remove(PROFILE_LIBRARY_DRAFT_KEY);
    } catch {
      // —
    }
  }

  function applyProfileLibraryDraft(draft) {
    if (!draft || typeof draft !== 'object') return;
    if (draft.title && profileLibrarySubmitTitle) profileLibrarySubmitTitle.value = draft.title;
    if (
      draft.sound &&
      typeof draft.sound.title === 'string' &&
      typeof draft.sound.assetKey === 'string'
    ) {
      profileLibraryDraftSound = {
        assetKey: draft.sound.assetKey,
        title: draft.sound.title.slice(0, 80),
      };
      if (
        profileLibrarySubmitSoundTitle &&
        profileLibrarySubmitSoundTitle.dataset.assetKey === draft.sound.assetKey
      )
        profileLibrarySubmitSoundTitle.value = profileLibraryDraftSound.title;
    }
    if (Array.isArray(draft.tags)) {
      for (const slug of draft.tags) profileLibrarySelectedTags.add(slug);
    }
    if (draft.expanded === true) {
      if (profileLibrarySubmitSection instanceof HTMLElement) {
        profileLibrarySubmitSection.hidden = false;
        profileLibrarySubmitSection.closest?.('details')?.setAttribute('open', '');
      }
      profileLibraryExpandButton.textContent = globalThis.FES_POPUP_I18N.literal('Закрыть');
      syncProfileLibrarySubmitAvailability();
      loadProfileLibraryTags();
    }
  }

  try {
    chrome.storage.local.get(PROFILE_LIBRARY_DRAFT_KEY, (stored) => {
      applyProfileLibraryDraft(stored?.[PROFILE_LIBRARY_DRAFT_KEY]);
    });
  } catch {
    // —
  }
  if (profileLibrarySubmitTitle) {
    profileLibrarySubmitTitle.addEventListener('input', () => {
      saveProfileLibraryDraft({ title: profileLibrarySubmitTitle.value });
    });
  }
  profileLibrarySubmitSoundTitle?.addEventListener('input', () => {
    profileLibraryDraftSound = {
      assetKey: profileLibrarySubmitSoundTitle.dataset.assetKey || '',
      title: profileLibrarySubmitSoundTitle.value,
    };
    saveProfileLibraryDraft({ sound: profileLibraryDraftSound });
  });

  if (profileLibraryExpandButton) {
    profileLibraryExpandButton.addEventListener('click', () => {
      // Тумблер секции (Админ, 2026-08-29): «Опубликовать» раскрывает форму
      // и сам становится «Закрыть»; повторный клик сворачивает обратно.
      const willExpand =
        profileLibrarySubmitSection instanceof HTMLElement && profileLibrarySubmitSection.hidden;

      if (willExpand) {
        syncProfileLibrarySubmitAvailability();
        if (profileLibraryExpandButton.disabled) return;
      }

      if (profileLibrarySubmitSection instanceof HTMLElement) {
        profileLibrarySubmitSection.hidden = !willExpand;
      }
      profileLibraryExpandButton.textContent = willExpand
        ? globalThis.FES_POPUP_I18N.literal('Закрыть')
        : globalThis.FES_POPUP_I18N.literal('Опубликовать');
      syncProfileLibrarySubmitAvailability();
      saveProfileLibraryDraft({ expanded: willExpand });
      if (willExpand) {
        loadProfileLibraryTags();
        profileLibrarySubmitTitle?.focus();
      }
    });
  }

  function renderProfileLibraryTags(tags) {
    if (!profileLibrarySubmitTagsRoot) return;
    profileLibrarySubmitTagsRoot.replaceChildren();
    for (const tag of tags) {
      if (!premiumSubscriptionEnabled && tag.tag_slug === 'premium') continue;
      const chip = document.createElement('button');

      chip.type = 'button';
      chip.className = 'library-tag';
      chip.textContent = tag.label || tag.tag_slug;
      chip.dataset.slug = tag.tag_slug;
      chip.setAttribute('aria-pressed', 'false');
      if (profileLibrarySelectedTags.has(chip.dataset.slug || '')) {
        chip.setAttribute('aria-pressed', 'true');
      }
      chip.addEventListener('click', () => {
        const slug = chip.dataset.slug || '';

        if (profileLibrarySelectedTags.has(slug)) {
          profileLibrarySelectedTags.delete(slug);
          chip.setAttribute('aria-pressed', 'false');
        } else if (profileLibrarySelectedTags.size < 5) {
          profileLibrarySelectedTags.add(slug);
          chip.setAttribute('aria-pressed', 'true');
        } else {
          setProfileLibrarySubmitStatus(globalThis.FES_POPUP_I18N.literal('Не больше 5 тегов'));

          return;
        }
        saveProfileLibraryDraft({ tags: [...profileLibrarySelectedTags] });
      });
      profileLibrarySubmitTagsRoot.append(chip);
    }
  }

  function loadProfileLibraryTags() {
    if (profileLibraryTagsLoaded) return;
    chrome.runtime.sendMessage({ type: 'fesProfileLibraryTagsGet' }, (response) => {
      if (chrome.runtime.lastError || !response?.ok) {
        setProfileLibrarySubmitStatus(
          globalThis.FES_POPUP_I18N.literal('Теги не загрузились — можно без них')
        );

        return;
      }
      profileLibraryTagsLoaded = true;
      renderProfileLibraryTags(response?.data?.tags || []);
    });
  }

  if (profileBackgroundVisibilityScopeSelect) {
    chrome.storage.local.get([PROFILE_BACKGROUND_VISIBILITY_SCOPE_KEY], (stored) => {
      const scope = stored[PROFILE_BACKGROUND_VISIBILITY_SCOPE_KEY];

      if (scope === 'own' || scope === 'friends' || scope === 'all')
        profileBackgroundVisibilityScopeSelect.value = scope;
    });
    profileBackgroundVisibilityScopeSelect.addEventListener('change', () => {
      const scope = profileBackgroundVisibilityScopeSelect.value;

      chrome.storage.local.set({ [PROFILE_BACKGROUND_VISIBILITY_SCOPE_KEY]: scope });
      queueProfileCustomizationSelfSync();
    });
  }
  // The legacy library endpoint stores this permission on the player's profile;
  // changing it does not create or publish a background-library entry.
  profileLibraryCopyAllowedToggle?.addEventListener('change', saveProfileLibraryCopyPermission);

  function saveProfileLibraryCopyPermission() {
    const previous = confirmedProfileCustomization?.allow_copy !== false;
    const allowed = profileLibraryCopyAllowedToggle.checked;
    const requestId = faceitAuthRequestId;
    const playerId = faceitAuthPlayerId;

    if (
      profileLibraryCopyAllowedSaving ||
      faceitAuthStateStatus !== 'connected' ||
      !profileCustomizationStatusHydrated ||
      !hasProfileBackground
    ) {
      profileLibraryCopyAllowedToggle.checked = previous;

      return;
    }
    profileLibraryCopyAllowedSaving = true;
    profileCustomizationStatusRequestId += 1;
    renderProfileCustomizationState();
    chrome.runtime.sendMessage(
      {
        type: 'fesProfileLibrarySetCopyAllowed',
        payload: { auth_request_id: requestId, allow_copy: allowed },
      },
      (response) => {
        profileLibraryCopyAllowedSaving = false;
        if (requestId !== faceitAuthRequestId || playerId !== faceitAuthPlayerId) {
          renderProfileCustomizationState();

          return;
        }
        if (
          chrome.runtime.lastError ||
          !response?.ok ||
          typeof response?.data?.allow_copy !== 'boolean'
        ) {
          profileLibraryCopyAllowedToggle.checked = previous;
          setProfileBackgroundStatus(
            response?.error ||
              chrome.runtime.lastError?.message ||
              globalThis.FES_POPUP_I18N.literal('Не вышло сохранить разрешение копирования')
          );
        } else {
          profileLibraryCopyAllowedToggle.checked = response.data.allow_copy;
          if (confirmedProfileCustomization)
            confirmedProfileCustomization.allow_copy = response.data.allow_copy;
          setProfileBackgroundStatus('');
        }
        // Supersede status reads started during the save, then hydrate from a
        // fresh response so controls recover without reopening the popup.
        refreshProfileCustomizationPublishStatus();
        renderProfileCustomizationState();
      }
    );
  }

  if (profileLibraryTagRequestButton) {
    profileLibraryTagRequestButton.addEventListener('click', () => {
      const tag = String(profileLibraryTagRequestInput?.value || '')
        .trim()
        .toLowerCase();

      if (!/^[a-z0-9-]{2,32}$/.test(tag)) {
        setProfileLibrarySubmitStatus(
          globalThis.FES_POPUP_I18N.literal('Тег: 2–32, латиница/цифры/дефис')
        );

        return;
      }
      setProfileLibrarySubmitStatus(globalThis.FES_POPUP_I18N.literal('Отправляем запрос тега…'));
      chrome.runtime.sendMessage(
        {
          type: 'fesProfileLibraryTagRequest',
          payload: { auth_request_id: faceitAuthRequestId, tag },
        },
        (response) => {
          if (chrome.runtime.lastError || !response?.ok) {
            setProfileLibrarySubmitStatus(
              response?.error ||
                chrome.runtime.lastError?.message ||
                globalThis.FES_POPUP_I18N.literal('Не вышло запросить тег')
            );

            return;
          }
          profileLibraryTagRequestInput.value = '';
          setProfileLibrarySubmitStatus(
            globalThis.FES_POPUP_I18N.literal('Запрос ушёл модератору')
          );
        }
      );
    });
  }

  if (profileLibrarySubmitButton) {
    profileLibrarySubmitButton.addEventListener('click', () => {
      const title = String(profileLibrarySubmitTitle?.value || '').trim();

      if (title.length < 3) {
        setProfileLibrarySubmitStatus(globalThis.FES_POPUP_I18N.literal('Название от 3 символов'));

        return;
      }
      // Пре-флайт убран (Админ, 2026-09-01): мёртвая сессия лечится тихим
      // перезаходом в фоне — ручной «зайдите заново» не нужен.
      profileLibrarySubmitButton.disabled = true;
      setProfileLibrarySubmitStatus(globalThis.FES_POPUP_I18N.literal('Отправляем…'));
      chrome.runtime.sendMessage(
        {
          type: 'fesProfileLibrarySubmit',
          payload: {
            auth_request_id: faceitAuthRequestId,
            title,
            tags: [...profileLibrarySelectedTags],
            ...(profileLibrarySubmitSoundField instanceof HTMLElement &&
            !profileLibrarySubmitSoundField.hidden
              ? { sound_title: String(profileLibrarySubmitSoundTitle?.value || '').trim() }
              : {}),
          },
        },
        (response) => {
          profileLibrarySubmitButton.disabled = false;
          if (chrome.runtime.lastError || !response?.ok) {
            setProfileLibrarySubmitStatus(
              response?.error ||
                chrome.runtime.lastError?.message ||
                globalThis.FES_POPUP_I18N.literal('Фон не отправился')
            );

            return;
          }
          const item = response?.data?.library_item;

          // The name is stored with the background; drop the typed draft.
          profileLibraryDraftSound = null;
          saveProfileLibraryDraft({ sound: null });
          if (item?.status === 'published') {
            setProfileLibrarySubmitStatus(
              globalThis.FES_POPUP_I18N.literal('Фон уже в библиотеке — обновили заявку')
            );
          } else {
            setProfileLibrarySubmitStatus(
              globalThis.FES_POPUP_I18N.literal('Заявка ушла модератору')
            );
            clearProfileLibraryDraft();
          }
        }
      );
    });
  }

  loadProfileLibraryTags();
})();

document.addEventListener('DOMContentLoaded', () => {
  const key = 'matchPowerSavingMode';
  const select = document.getElementById(key);

  if (!(select instanceof HTMLSelectElement)) return;
  const label = document.getElementById('matchPowerSavingLabel');
  const hint = document.getElementById('matchPowerSavingHint');
  const status = document.getElementById('matchPowerSavingStatus');
  const language = globalThis.FES_EXTENSION_LANGUAGE;
  // Russian source text; other languages come from src/popup/translations.
  const copy = {
    label: 'Энергосбережение',
    hint: 'Действует во время вашего матча. После матча обычные настройки восстановятся.',
    off: 'Выключено',
    effects: 'Без эффектов',
    pause: 'Полная пауза',
    disabled: 'Расширение выключено',
    saveFailed: 'Не удалось сохранить режим',
  };
  const text = (name) => (copy[name] ? globalThis.FES_POPUP_I18N.literal(copy[name]) : '');
  const normalizeMode = (value) => (value === 'effects' || value === 'pause' ? value : 'off');
  let mode = normalizeMode(undefined);
  let enabled = true;
  let state = '';
  let request = 0;

  const renderStatus = () => {
    status.textContent = text(state);
  };
  const translate = () => {
    label.textContent = text('label');
    hint.textContent = text('hint');
    select.title = text('hint');
    for (const option of select.options) option.textContent = text(option.value);
    renderStatus();
  };
  const renderMatchState = (reply) => {
    state = 'unknown';
    if (reply?.mode === mode) {
      if (reply.state === 'in-match' && reply.active === true) state = 'active';
      if (reply.state === 'idle') state = 'idle';
    }
    renderStatus();
  };
  const refreshStatus = () => {
    const currentRequest = ++request;

    state = enabled ? '' : 'disabled';
    renderStatus();
    if (!enabled || mode === 'off') return;
    chrome.runtime.sendMessage({ type: 'fesMatchPowerSavingGetState' }, (reply) => {
      const failed = Boolean(chrome.runtime.lastError);

      if (currentRequest !== request) return;
      renderMatchState(failed ? undefined : reply);
    });
  };

  translate();
  language.subscribe(translate);
  let modeChanged = false;
  let enabledChanged = false;

  chrome.runtime.onMessage.addListener((message, sender) => {
    if (
      sender.id !== chrome.runtime.id ||
      sender.tab ||
      message?.type !== 'fesMatchPowerSavingState' ||
      !enabled ||
      mode === 'off' ||
      message.state?.mode !== mode
    )
      return;
    request++;
    renderMatchState(message.state);
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || (!changes[key] && !changes.extensionEnabled)) return;
    if (changes[key]) {
      modeChanged = true;
      mode = normalizeMode(changes[key].newValue);
      select.value = mode;
    }
    if (changes.extensionEnabled) {
      enabledChanged = true;
      enabled = changes.extensionEnabled.newValue !== false;
    }
    refreshStatus();
  });
  chrome.storage.local.get([key, 'extensionEnabled'], (stored) => {
    if (chrome.runtime.lastError) return;
    if (!modeChanged) mode = normalizeMode(stored[key]);
    if (!enabledChanged) enabled = stored.extensionEnabled !== false;
    select.value = mode;
    select.disabled = false;
    refreshStatus();
  });
  select.addEventListener('change', () => {
    const selected = normalizeMode(select.value);

    chrome.storage.local.set({ [key]: selected }, () => {
      if (!chrome.runtime.lastError || select.value !== selected) return;
      request++;
      select.value = mode;
      state = 'saveFailed';
      renderStatus();
    });
  });
});

// Sound settings (Основное): one volume for lobby sounds and profile music,
// and whether profile music starts by itself. Content scripts read the same
// keys (src/content/features/audio-chat.js, profile-background-effects.js).
document.addEventListener('DOMContentLoaded', () => {
  const VOLUME_KEY = 'extensionSoundVolume';
  // The value a click on «Громкость» returns to after muting.
  const RESTORE_KEY = 'extensionSoundVolumeRestore';
  // profileMusicMode: on | once | off; profileMusicAutoplay mirrors it for
  // older content scripts (true for on and once).
  const MUSIC_KEY = 'profileMusicAutoplay';
  const MUSIC_MODE_KEY = 'profileMusicMode';
  const DEFAULT_VOLUME = 25;
  const volume = /** @type {HTMLInputElement | null} */ (document.getElementById(VOLUME_KEY));
  const volumeValue = document.getElementById('extensionSoundVolumeValue');
  const volumeToggle = document.getElementById('extensionSoundVolumeToggle');
  const music = /** @type {HTMLSelectElement | null} */ (
    document.getElementById('profileMusicMode')
  );

  if (!volume || !volumeValue || !volumeToggle || !music) return;
  let restoreVolume = DEFAULT_VOLUME;
  const normalizeVolume = (value) => {
    const number = Number(value);

    return Number.isFinite(number)
      ? Math.min(100, Math.max(0, Math.round(number)))
      : DEFAULT_VOLUME;
  };
  const renderVolume = (value) => {
    volume.value = String(value);
    volumeValue.textContent = `${value}%`;
    volume.setAttribute('aria-valuetext', `${value}%`);
    volume.closest('.sound-volume__row')?.setAttribute('data-muted', String(value === 0));
    volumeToggle.setAttribute('aria-pressed', String(value === 0));
  };
  const saveVolume = (value) => {
    const values = { [VOLUME_KEY]: value };

    if (value > 0) {
      restoreVolume = value;
      values[RESTORE_KEY] = value;
    }
    renderVolume(value);
    chrome.storage.local.set(values);
  };
  const readMusicMode = (mode, autoplay) => {
    if (['on', 'once', 'off'].includes(mode)) return mode;

    // «Единоразово» is the default (Administrator, 2026-11-26).
    return autoplay === false ? 'off' : 'once';
  };
  const renderMusic = (mode) => {
    music.value = mode;
  };

  renderVolume(DEFAULT_VOLUME);
  renderMusic('once');
  chrome.storage.local.get([VOLUME_KEY, RESTORE_KEY, MUSIC_KEY, MUSIC_MODE_KEY], (stored) => {
    if (chrome.runtime.lastError) return;
    const current =
      stored[VOLUME_KEY] === undefined ? DEFAULT_VOLUME : normalizeVolume(stored[VOLUME_KEY]);
    const remembered = normalizeVolume(stored[RESTORE_KEY]);

    restoreVolume = [current, remembered].find((value) => value > 0) || DEFAULT_VOLUME;
    renderVolume(current);
    renderMusic(readMusicMode(stored[MUSIC_MODE_KEY], stored[MUSIC_KEY]));
  });
  volume.addEventListener('input', () => renderVolume(normalizeVolume(volume.value)));
  volume.addEventListener('change', () => saveVolume(normalizeVolume(volume.value)));
  volumeToggle.addEventListener('click', () => {
    saveVolume(normalizeVolume(volume.value) > 0 ? 0 : restoreVolume);
  });
  music.addEventListener('change', () => {
    const mode = readMusicMode(music.value);

    chrome.storage.local.set({ [MUSIC_MODE_KEY]: mode, [MUSIC_KEY]: mode !== 'off' });
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes[VOLUME_KEY] && document.activeElement !== volume) {
      const value =
        changes[VOLUME_KEY].newValue === undefined
          ? DEFAULT_VOLUME
          : normalizeVolume(changes[VOLUME_KEY].newValue);

      if (value > 0) restoreVolume = value;
      renderVolume(value);
    }
    if (changes[MUSIC_MODE_KEY] || changes[MUSIC_KEY])
      chrome.storage.local.get([MUSIC_KEY, MUSIC_MODE_KEY], (stored) => {
        if (!chrome.runtime.lastError)
          renderMusic(readMusicMode(stored[MUSIC_MODE_KEY], stored[MUSIC_KEY]));
      });
  });
});

// Animated backgrounds show a still frame when the system asks for reduced motion.
// Say so instead of looking broken. The top notice is dismissed permanently, like the
// diagnostics notice; its copy above the Customization preview has no close button.
document.addEventListener('DOMContentLoaded', () => {
  const banner = document.getElementById('reducedMotionBanner');
  const inline = document.getElementById('customizationReducedMotionNotice');
  const closeButton = document.getElementById('reducedMotionBannerClose');
  const query = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const dismissedKey = 'reducedMotionBannerDismissed';
  const motionDisabledKey = 'profileBackgroundMotionDisabled';

  if (!banner || !inline || !closeButton || !query) return;
  const notices = [banner, inline].map((root) => {
    const part = (name) => root.querySelector(`.reduced-motion-banner__${name}`);

    return {
      title: part('title'),
      text: part('text'),
      toggle: part('toggle'),
      hint: /** @type {HTMLElement} */ (part('guide')),
      osGroup: part('os'),
      stepsList: part('steps'),
    };
  });

  if (notices.some((notice) => Object.values(notice).some((node) => !node))) return;
  // Step parts: plain text, a settings label (ui), a separator (sep) or a key hint (kbd).
  // The labels name the operating system's own settings in that language, so the
  // guide is one table per extension language; other languages use English.
  const steps = {
    ru: {
      win11: [
        ['Откройте ', { ui: 'Параметры' }, { kbd: 'Win + I' }],
        [
          'Перейдите: ',
          { ui: 'Специальные возможности' },
          { sep: true },
          { ui: 'Визуальные эффекты' },
        ],
        ['Включите ', { ui: 'Эффекты анимации' }],
        ['Обновите страницу FACEIT', { kbd: 'F5' }],
      ],
      win10: [
        ['Откройте ', { ui: 'Параметры' }, { kbd: 'Win + I' }],
        ['Перейдите: ', { ui: 'Специальные возможности' }, { sep: true }, { ui: 'Дисплей' }],
        ['Включите ', { ui: 'Показывать анимацию в Windows' }],
        ['Обновите страницу FACEIT', { kbd: 'F5' }],
      ],
      mac: [
        ['Откройте ', { ui: 'Системные настройки' }],
        ['Перейдите: ', { ui: 'Универсальный доступ' }, { sep: true }, { ui: 'Дисплей' }],
        ['Выключите ', { ui: 'Уменьшить движение' }],
        ['Обновите страницу FACEIT', { kbd: '⌘ R' }],
      ],
    },
    en: {
      win11: [
        ['Open ', { ui: 'Settings' }, { kbd: 'Win + I' }],
        ['Go to ', { ui: 'Accessibility' }, { sep: true }, { ui: 'Visual effects' }],
        ['Turn on ', { ui: 'Animation effects' }],
        ['Reload the FACEIT page', { kbd: 'F5' }],
      ],
      win10: [
        ['Open ', { ui: 'Settings' }, { kbd: 'Win + I' }],
        ['Go to ', { ui: 'Ease of Access' }, { sep: true }, { ui: 'Display' }],
        ['Turn on ', { ui: 'Show animations in Windows' }],
        ['Reload the FACEIT page', { kbd: 'F5' }],
      ],
      mac: [
        ['Open ', { ui: 'System Settings' }],
        ['Go to ', { ui: 'Accessibility' }, { sep: true }, { ui: 'Display' }],
        ['Turn off ', { ui: 'Reduce motion' }],
        ['Reload the FACEIT page', { kbd: '⌘ R' }],
      ],
    },
    pl: {
      win11: [
        ['Otwórz ', { ui: 'Ustawienia' }, { kbd: 'Win + I' }],
        ['Przejdź do: ', { ui: 'Ułatwienia dostępu' }, { sep: true }, { ui: 'Efekty wizualne' }],
        ['Włącz ', { ui: 'Efekty animacji' }],
        ['Odśwież stronę FACEIT', { kbd: 'F5' }],
      ],
      win10: [
        ['Otwórz ', { ui: 'Ustawienia' }, { kbd: 'Win + I' }],
        ['Przejdź do: ', { ui: 'Ułatwienia dostępu' }, { sep: true }, { ui: 'Ekran' }],
        ['Włącz ', { ui: 'Pokaż animacje w systemie Windows' }],
        ['Odśwież stronę FACEIT', { kbd: 'F5' }],
      ],
      mac: [
        ['Otwórz ', { ui: 'Ustawienia systemowe' }],
        ['Przejdź do: ', { ui: 'Dostępność' }, { sep: true }, { ui: 'Monitor' }],
        ['Wyłącz ', { ui: 'Ogranicz ruch' }],
        ['Odśwież stronę FACEIT', { kbd: '⌘ R' }],
      ],
    },
    uk: {
      win11: [
        ['Відкрийте ', { ui: 'Настройки' }, { kbd: 'Win + I' }],
        ['Перейдіть: ', { ui: 'Спеціальні можливості' }, { sep: true }, { ui: 'Візуальні ефекти' }],
        ['Увімкніть ', { ui: 'Ефекти анімації' }],
        ['Оновіть сторінку FACEIT', { kbd: 'F5' }],
      ],
      win10: [
        ['Відкрийте ', { ui: 'Настройки' }, { kbd: 'Win + I' }],
        ['Перейдіть: ', { ui: 'Спеціальні можливості' }, { sep: true }, { ui: 'Дисплей' }],
        ['Увімкніть ', { ui: 'Показувати анімацію у Windows' }],
        ['Оновіть сторінку FACEIT', { kbd: 'F5' }],
      ],
      mac: [
        ['Відкрийте ', { ui: 'Системні параметри' }],
        ['Перейдіть: ', { ui: 'Доступність' }, { sep: true }, { ui: 'Дисплей' }],
        ['Вимкніть ', { ui: 'Зменшити рух' }],
        ['Оновіть сторінку FACEIT', { kbd: '⌘ R' }],
      ],
    },
    de: {
      win11: [
        ['Öffne ', { ui: 'Einstellungen' }, { kbd: 'Win + I' }],
        ['Gehe zu ', { ui: 'Barrierefreiheit' }, { sep: true }, { ui: 'Visuelle Effekte' }],
        ['Aktiviere ', { ui: 'Animationseffekte' }],
        ['Lade die FACEIT-Seite neu', { kbd: 'F5' }],
      ],
      win10: [
        ['Öffne ', { ui: 'Einstellungen' }, { kbd: 'Win + I' }],
        ['Gehe zu ', { ui: 'Erleichterte Bedienung' }, { sep: true }, { ui: 'Bildschirm' }],
        ['Aktiviere ', { ui: 'Animationen in Windows anzeigen' }],
        ['Lade die FACEIT-Seite neu', { kbd: 'F5' }],
      ],
      mac: [
        ['Öffne ', { ui: 'Systemeinstellungen' }],
        ['Gehe zu ', { ui: 'Bedienungshilfen' }, { sep: true }, { ui: 'Anzeige' }],
        ['Deaktiviere ', { ui: 'Bewegung reduzieren' }],
        ['Lade die FACEIT-Seite neu', { kbd: '⌘ R' }],
      ],
    },
    tr: {
      win11: [
        ['Açın: ', { ui: 'Ayarlar' }, { kbd: 'Win + I' }],
        ['Gidin: ', { ui: 'Erişilebilirlik' }, { sep: true }, { ui: 'Görsel efektler' }],
        ['Açın: ', { ui: 'Animasyon efektleri' }],
        ['FACEIT sayfasını yenileyin', { kbd: 'F5' }],
      ],
      win10: [
        ['Açın: ', { ui: 'Ayarlar' }, { kbd: 'Win + I' }],
        ['Gidin: ', { ui: 'Erişim Kolaylığı' }, { sep: true }, { ui: 'Ekran' }],
        ['Açın: ', { ui: "Windows'da animasyonları göster" }],
        ['FACEIT sayfasını yenileyin', { kbd: 'F5' }],
      ],
      mac: [
        ['Açın: ', { ui: 'Sistem Ayarları' }],
        ['Gidin: ', { ui: 'Erişilebilirlik' }, { sep: true }, { ui: 'Ekran' }],
        ['Kapatın: ', { ui: 'Hareketi azalt' }],
        ['FACEIT sayfasını yenileyin', { kbd: '⌘ R' }],
      ],
    },
    es: {
      win11: [
        ['Abre ', { ui: 'Configuración' }, { kbd: 'Win + I' }],
        ['Ve a ', { ui: 'Accesibilidad' }, { sep: true }, { ui: 'Efectos visuales' }],
        ['Activa ', { ui: 'Efectos de animación' }],
        ['Recarga la página de FACEIT', { kbd: 'F5' }],
      ],
      win10: [
        ['Abre ', { ui: 'Configuración' }, { kbd: 'Win + I' }],
        ['Ve a ', { ui: 'Accesibilidad' }, { sep: true }, { ui: 'Pantalla' }],
        ['Activa ', { ui: 'Mostrar animaciones en Windows' }],
        ['Recarga la página de FACEIT', { kbd: 'F5' }],
      ],
      mac: [
        ['Abre ', { ui: 'Configuración del Sistema' }],
        ['Ve a ', { ui: 'Accesibilidad' }, { sep: true }, { ui: 'Pantalla' }],
        ['Desactiva ', { ui: 'Reducir movimiento' }],
        ['Recarga la página de FACEIT', { kbd: '⌘ R' }],
      ],
    },
    ro: {
      win11: [
        ['Deschideți ', { ui: 'Setări' }, { kbd: 'Win + I' }],
        ['Accesați ', { ui: 'Accesibilitate' }, { sep: true }, { ui: 'Efecte vizuale' }],
        ['Activați ', { ui: 'Efecte de animație' }],
        ['Reîncărcați pagina FACEIT', { kbd: 'F5' }],
      ],
      win10: [
        ['Deschideți ', { ui: 'Setări' }, { kbd: 'Win + I' }],
        ['Accesați ', { ui: 'Accesibilitate' }, { sep: true }, { ui: 'Afișaj' }],
        ['Activați ', { ui: 'Afișare animații în Windows' }],
        ['Reîncărcați pagina FACEIT', { kbd: 'F5' }],
      ],
      mac: [
        ['Deschideți ', { ui: 'Configurări sistem' }],
        ['Accesați ', { ui: 'Accesibilitate' }, { sep: true }, { ui: 'Afișaj' }],
        ['Dezactivați ', { ui: 'Redu mișcarea' }],
        ['Reîncărcați pagina FACEIT', { kbd: '⌘ R' }],
      ],
    },
    fr: {
      win11: [
        ['Ouvrez ', { ui: 'Paramètres' }, { kbd: 'Win + I' }],
        ['Allez dans ', { ui: 'Accessibilité' }, { sep: true }, { ui: 'Effets visuels' }],
        ['Activez ', { ui: 'Effets d’animation' }],
        ['Rechargez la page FACEIT', { kbd: 'F5' }],
      ],
      win10: [
        ['Ouvrez ', { ui: 'Paramètres' }, { kbd: 'Win + I' }],
        ['Allez dans ', { ui: 'Options d’ergonomie' }, { sep: true }, { ui: 'Affichage' }],
        ['Activez ', { ui: 'Afficher les animations dans Windows' }],
        ['Rechargez la page FACEIT', { kbd: 'F5' }],
      ],
      mac: [
        ['Ouvrez ', { ui: 'Réglages Système' }],
        ['Allez dans ', { ui: 'Accessibilité' }, { sep: true }, { ui: 'Affichage' }],
        ['Désactivez ', { ui: 'Réduire les animations' }],
        ['Rechargez la page FACEIT', { kbd: '⌘ R' }],
      ],
    },
    pt: {
      win11: [
        ['Abra ', { ui: 'Configurações' }, { kbd: 'Win + I' }],
        ['Acesse ', { ui: 'Acessibilidade' }, { sep: true }, { ui: 'Efeitos visuais' }],
        ['Ative ', { ui: 'Efeitos de animação' }],
        ['Recarregue a página do FACEIT', { kbd: 'F5' }],
      ],
      win10: [
        ['Abra ', { ui: 'Configurações' }, { kbd: 'Win + I' }],
        ['Acesse ', { ui: 'Facilidade de Acesso' }, { sep: true }, { ui: 'Vídeo' }],
        ['Ative ', { ui: 'Mostrar animações no Windows' }],
        ['Recarregue a página do FACEIT', { kbd: 'F5' }],
      ],
      mac: [
        ['Abra ', { ui: 'Ajustes do Sistema' }],
        ['Acesse ', { ui: 'Acessibilidade' }, { sep: true }, { ui: 'Tela' }],
        ['Desative ', { ui: 'Reduzir movimento' }],
        ['Recarregue a página do FACEIT', { kbd: '⌘ R' }],
      ],
    },
    zh: {
      win11: [
        ['打开', { ui: '设置' }, { kbd: 'Win + I' }],
        ['前往', { ui: '辅助功能' }, { sep: true }, { ui: '视觉效果' }],
        ['开启', { ui: '动画效果' }],
        ['刷新 FACEIT 页面', { kbd: 'F5' }],
      ],
      win10: [
        ['打开', { ui: '设置' }, { kbd: 'Win + I' }],
        ['前往', { ui: '轻松使用' }, { sep: true }, { ui: '显示' }],
        ['开启', { ui: '在 Windows 中显示动画' }],
        ['刷新 FACEIT 页面', { kbd: 'F5' }],
      ],
      mac: [
        ['打开', { ui: '系统设置' }],
        ['前往', { ui: '辅助功能' }, { sep: true }, { ui: '显示' }],
        ['关闭', { ui: '减弱动态效果' }],
        ['刷新 FACEIT 页面', { kbd: '⌘ R' }],
      ],
    },
    vi: {
      win11: [
        ['Mở ', { ui: 'Cài đặt' }, { kbd: 'Win + I' }],
        ['Đi tới ', { ui: 'Trợ năng' }, { sep: true }, { ui: 'Hiệu ứng hình ảnh' }],
        ['Bật ', { ui: 'Hiệu ứng hoạt hình' }],
        ['Tải lại trang FACEIT', { kbd: 'F5' }],
      ],
      win10: [
        ['Mở ', { ui: 'Cài đặt' }, { kbd: 'Win + I' }],
        ['Đi tới ', { ui: 'Dễ truy nhập' }, { sep: true }, { ui: 'Màn hình' }],
        ['Bật ', { ui: 'Hiển thị hoạt hình trong Windows' }],
        ['Tải lại trang FACEIT', { kbd: 'F5' }],
      ],
      mac: [
        ['Mở ', { ui: 'Cài đặt hệ thống' }],
        ['Đi tới ', { ui: 'Trợ năng' }, { sep: true }, { ui: 'Màn hình' }],
        ['Tắt ', { ui: 'Giảm chuyển động' }],
        ['Tải lại trang FACEIT', { kbd: '⌘ R' }],
      ],
    },
    kk: {
      win11: [
        ['Ашыңыз: ', { ui: 'Параметрлер' }, { kbd: 'Win + I' }],
        ['Өтіңіз: ', { ui: 'Арнайы мүмкіндіктер' }, { sep: true }, { ui: 'Көрнекі әсерлер' }],
        ['Қосыңыз: ', { ui: 'Анимация әсерлері' }],
        ['FACEIT бетін қайта жүктеңіз', { kbd: 'F5' }],
      ],
      win10: [
        ['Ашыңыз: ', { ui: 'Параметрлер' }, { kbd: 'Win + I' }],
        ['Өтіңіз: ', { ui: 'Арнайы мүмкіндіктер' }, { sep: true }, { ui: 'Дисплей' }],
        ['Қосыңыз: ', { ui: 'Windows жүйесінде анимацияны көрсету' }],
        ['FACEIT бетін қайта жүктеңіз', { kbd: 'F5' }],
      ],
      mac: [
        ['Ашыңыз: ', { ui: 'Жүйе параметрлері' }],
        ['Өтіңіз: ', { ui: 'Арнайы мүмкіндіктер' }, { sep: true }, { ui: 'Дисплей' }],
        ['Өшіріңіз: ', { ui: 'Қозғалысты азайту' }],
        ['FACEIT бетін қайта жүктеңіз', { kbd: '⌘ R' }],
      ],
    },
    uz: {
      win11: [
        ['Oching: ', { ui: 'Sozlamalar' }, { kbd: 'Win + I' }],
        ['Oʻting: ', { ui: 'Maxsus imkoniyatlar' }, { sep: true }, { ui: 'Vizual effektlar' }],
        ['Yoqing: ', { ui: 'Animatsiya effektlari' }],
        ['FACEIT sahifasini qayta yuklang', { kbd: 'F5' }],
      ],
      win10: [
        ['Oching: ', { ui: 'Sozlamalar' }, { kbd: 'Win + I' }],
        ['Oʻting: ', { ui: 'Maxsus imkoniyatlar' }, { sep: true }, { ui: 'Displey' }],
        ['Yoqing: ', { ui: 'Windowsda animatsiyani koʻrsatish' }],
        ['FACEIT sahifasini qayta yuklang', { kbd: 'F5' }],
      ],
      mac: [
        ['Oching: ', { ui: 'Tizim sozlamalari' }],
        ['Oʻting: ', { ui: 'Maxsus imkoniyatlar' }, { sep: true }, { ui: 'Displey' }],
        ['Oʻchiring: ', { ui: 'Harakatni kamaytirish' }],
        ['FACEIT sahifasini qayta yuklang', { kbd: '⌘ R' }],
      ],
    },
    fi: {
      win11: [
        ['Avaa ', { ui: 'Asetukset' }, { kbd: 'Win + I' }],
        [
          'Siirry kohtaan ',
          { ui: 'Helppokäyttöisyys' },
          { sep: true },
          { ui: 'Visuaaliset tehosteet' },
        ],
        ['Ota käyttöön ', { ui: 'Animaatiotehosteet' }],
        ['Lataa FACEIT-sivu uudelleen', { kbd: 'F5' }],
      ],
      win10: [
        ['Avaa ', { ui: 'Asetukset' }, { kbd: 'Win + I' }],
        ['Siirry kohtaan ', { ui: 'Helppokäyttöisyys' }, { sep: true }, { ui: 'Näyttö' }],
        ['Ota käyttöön ', { ui: 'Näytä animaatiot Windowsissa' }],
        ['Lataa FACEIT-sivu uudelleen', { kbd: 'F5' }],
      ],
      mac: [
        ['Avaa ', { ui: 'Järjestelmäasetukset' }],
        ['Siirry kohtaan ', { ui: 'Käyttöapu' }, { sep: true }, { ui: 'Näyttö' }],
        ['Poista käytöstä ', { ui: 'Vähennä liikettä' }],
        ['Lataa FACEIT-sivu uudelleen', { kbd: '⌘ R' }],
      ],
    },
  };
  const osLabels = { win11: 'Windows 11', win10: 'Windows 10', mac: 'macOS' };
  const userAgentData = /** @type {any} */ (navigator).userAgentData;
  const platform = String(userAgentData?.platform || navigator.platform || '');
  let os = /mac/i.test(platform) ? 'mac' : 'win11';
  let loaded = false;
  let dismissed = false;
  let motionDisabled = false;
  const svgNs = 'http://www.w3.org/2000/svg';
  const refreshIcon = () => {
    const wrap = document.createElement('span');
    const svg = document.createElementNS(svgNs, 'svg');
    const path = document.createElementNS(svgNs, 'path');

    wrap.className = 'reduced-motion-banner__refresh';
    wrap.setAttribute('aria-hidden', 'true');
    for (const [name, value] of Object.entries({
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2.6',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    }))
      svg.setAttribute(name, value);
    path.setAttribute('d', 'M20 12a8 8 0 1 1-2.34-5.66L20 8.5M20 3.5v5h-5');
    svg.append(path);
    wrap.append(svg);

    return wrap;
  };
  const renderSteps = () => {
    const items = (steps[globalThis.FES_EXTENSION_LANGUAGE.getLanguage()] ?? steps.en)[os];
    const stepItems = () =>
      items.map((parts, index) => {
        const item = document.createElement('li');
        const body = document.createElement('span');

        for (const part of parts) {
          if (typeof part === 'string') {
            body.append(part);
            continue;
          }
          const kind = ['ui', 'kbd'].find((key) => part[key]) || 'sep';
          const node = document.createElement(kind === 'ui' ? 'b' : 'span');

          node.className = `reduced-motion-banner__${kind}`;
          node.textContent = kind === 'sep' ? ' › ' : part[kind];
          if (kind === 'kbd') body.append(' ');
          body.append(node);
        }
        // The last step reloads the page: an orange refresh icon replaces its number.
        if (index === items.length - 1) {
          item.className = 'is-refresh';
          item.append(refreshIcon());
        }
        item.append(body);

        return item;
      });

    for (const { stepsList, osGroup } of notices) {
      stepsList.replaceChildren(...stepItems());
      stepsList.setAttribute(
        'aria-label',
        `${globalThis.FES_POPUP_I18N.literal('Шаги для')} ${osLabels[os]}`
      );
      for (const button of osGroup.querySelectorAll('button')) {
        button.setAttribute('aria-pressed', String(button.dataset.os === os));
      }
    }
  };
  // The extension's own "no animation" setting already explains the still frame.
  const render = () => {
    inline.hidden = !loaded || motionDisabled || !query.matches;
    banner.hidden = inline.hidden || dismissed;
  };
  const translate = () => {
    const { literal } = globalThis.FES_POPUP_I18N;

    for (const { title, text, toggle, osGroup } of notices) {
      title.textContent = literal('Анимация фонов выключена');
      text.textContent = literal('Настройки системы блокируют работу расширения');
      toggle.textContent = literal('Как включить?');
      osGroup.setAttribute('aria-label', literal('Ваша система'));
    }
    closeButton.setAttribute('aria-label', literal('Больше не показывать уведомление'));
    renderSteps();
  };

  // One system choice drives both copies.
  for (const { osGroup, toggle, hint } of notices) {
    osGroup.replaceChildren(
      ...Object.entries(osLabels).map(([key, label]) => {
        const button = document.createElement('button');

        button.type = 'button';
        button.dataset.os = key;
        button.textContent = label;
        button.addEventListener('click', () => {
          os = key;
          renderSteps();
        });

        return button;
      })
    );
    toggle.addEventListener('click', () => {
      const expanded = toggle.getAttribute('aria-expanded') !== 'true';

      toggle.setAttribute('aria-expanded', String(expanded));
      hint.hidden = !expanded;
    });
  }
  translate();
  globalThis.FES_EXTENSION_LANGUAGE.subscribe?.(translate);
  query.addEventListener?.('change', render);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes[dismissedKey]) dismissed = changes[dismissedKey].newValue === true;
    if (changes[motionDisabledKey]) motionDisabled = changes[motionDisabledKey].newValue === true;
    if (changes[dismissedKey] || changes[motionDisabledKey]) render();
  });
  chrome.storage.local.get([dismissedKey, motionDisabledKey], (stored) => {
    if (chrome.runtime.lastError) return;
    dismissed = stored?.[dismissedKey] === true;
    motionDisabled = stored?.[motionDisabledKey] === true;
    loaded = true;
    render();
  });
  closeButton.addEventListener('click', () => {
    chrome.storage.local.set({ [dismissedKey]: true }, () => {
      if (chrome.runtime.lastError) return;
      const hadFocus = banner.contains(document.activeElement);

      dismissed = true;
      render();
      // Keep keyboard focus on a surviving control instead of the hidden notice.
      if (hadFocus)
        /** @type {HTMLElement | null} */ (document.querySelector('.tab.is-active'))?.focus();
    });
  });
});

// Automatic reporting defaults on; an explicit local opt-out is always preserved.
document.addEventListener('DOMContentLoaded', () => {
  const toggle = document.getElementById('autoErrorReportsEnabled');

  if (!(toggle instanceof HTMLInputElement)) return;
  const label = document.getElementById('autoErrorReportsLabel');
  const hint = document.getElementById('autoErrorReportsHint');
  const banner = document.getElementById('diagnosticsBanner');
  const bannerText = document.getElementById('diagnosticsBannerText');
  const bannerLink = document.getElementById('diagnosticsBannerLink');
  const closeButton = document.getElementById('diagnosticsBannerClose');
  const dismissedKey = 'diagnosticsBannerDismissed';
  let enabled;
  let dismissed = false;
  // Firefox AMO: the browser's optional technicalAndInteraction consent also gates reports.
  /** @type {any} */
  const permissionsApi = globalThis.browser?.permissions || globalThis.chrome?.permissions;
  let consentPermission = '';
  let consentGranted = false;
  let consentKnown = false;
  let consentChange;
  const render = () => {
    toggle.checked =
      globalThis.FES_BACKGROUND_DIAGNOSTICS.isAutomaticReportingEnabled(enabled) && consentGranted;
    banner.hidden = !toggle.checked || dismissed;
  };
  const translate = () => {
    const { literal } = globalThis.FES_POPUP_I18N;

    label.textContent = literal('Автоотправка логов');
    hint.textContent = literal('Не передаёт чувствительные данные');
    bannerText.textContent = literal('Диагностика включена');
    bannerLink.textContent = literal('Информация →');
    closeButton.setAttribute('aria-label', literal('Больше не показывать уведомление'));
  };

  translate();
  globalThis.FES_EXTENSION_LANGUAGE.subscribe?.(translate);
  toggle.disabled = true;
  let enabledChanged = false;
  let dismissedChanged = false;

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes.autoErrorReportsEnabled) {
      enabledChanged = true;
      enabled = changes.autoErrorReportsEnabled.newValue;
    }
    if (changes[dismissedKey]) {
      dismissedChanged = true;
      dismissed = changes[dismissedKey].newValue === true;
    }
    if (changes.autoErrorReportsEnabled || changes[dismissedKey]) render();
  });
  const storageLoaded = new Promise((resolve) => {
    chrome.storage.local.get(['autoErrorReportsEnabled', dismissedKey], (stored) => {
      if (chrome.runtime.lastError) {
        resolve(false);

        return;
      }
      if (!enabledChanged) enabled = stored.autoErrorReportsEnabled;
      if (!dismissedChanged) dismissed = stored[dismissedKey] === true;
      render();
      resolve(true);
    });
  });
  // The worker re-checks consent before every send; this only mirrors it in the toggle.
  const consentLoaded = new Promise((resolve) => {
    try {
      chrome.runtime.sendMessage({ type: 'fesTechnicalDataConsentGet' }, (response) => {
        if (!chrome.runtime.lastError && response?.ok) {
          if (response.channel === 'firefox_amo') {
            consentKnown = response.permission === 'technicalAndInteraction';
            consentPermission = consentKnown ? response.permission : '';
            consentGranted = consentKnown && (consentChange ?? response.granted === true);
          } else if (['development', 'github', 'chrome_web_store'].includes(response.channel)) {
            consentKnown = true;
            consentGranted = true;
          }
        }
        resolve(true);
      });
    } catch {
      resolve(false);
    }
  });
  const onPermissionChange = (granted) => (change) => {
    if (!change?.data_collection?.includes('technicalAndInteraction')) return;
    consentChange = granted;
    if (consentPermission) consentGranted = granted;
    render();
  };

  permissionsApi?.onAdded?.addListener(onPermissionChange(true));
  permissionsApi?.onRemoved?.addListener(onPermissionChange(false));
  void Promise.all([storageLoaded, consentLoaded]).then(([storageReady]) => {
    render();
    toggle.disabled = !storageReady || !consentKnown;
  });
  closeButton.addEventListener('click', () => {
    chrome.storage.local.set({ [dismissedKey]: true }, () => {
      if (chrome.runtime.lastError) return;
      dismissedChanged = true;
      dismissed = true;
      render();
    });
  });
  toggle.addEventListener('change', () => {
    const wanted = toggle.checked;

    if (toggle.disabled || !consentKnown) {
      render();

      return;
    }
    if (!consentPermission) {
      chrome.storage.local.set({ autoErrorReportsEnabled: wanted });

      return;
    }
    // permissions.request must run directly inside this user-input handler.
    const change = { data_collection: [consentPermission] };
    let operation;

    try {
      operation = wanted ? permissionsApi.request(change) : permissionsApi.remove(change);
    } catch {
      render();

      return;
    }

    Promise.resolve(operation)
      .then((applied) => {
        consentGranted = wanted && applied === true;
        // A declined Firefox prompt leaves the stored preference untouched.
        if (!wanted || consentGranted)
          chrome.storage.local.set({ autoErrorReportsEnabled: wanted });
        render();
      })
      .catch(() => render());
  });
});
