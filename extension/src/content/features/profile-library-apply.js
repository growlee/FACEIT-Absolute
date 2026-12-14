(() => {
  const ALLOWED_ORIGIN = 'https://faceit.eelworg.ru';
  const PAYMENT_RESULT_OPS = ['auth_state', 'premium_status', 'premium_sync'];
  const OPERATIONS_BY_PATH = new Map([
    [
      '/profile-library/',
      ['auth_state', 'own_list', 'apply', 'open_customization', 'premium_status', 'try_on'],
    ],
    ['/audio-library/', ['audio_state', 'audio_apply', 'open_customization']],
    ['/premium/', ['auth_state', 'premium_status', 'premium_pay', 'open_customization']],
    ['/premium/success/', PAYMENT_RESULT_OPS],
    ['/premium/fail/', PAYMENT_RESULT_OPS],
  ]);
  const GESTURE_OPS = new Set([
    'apply',
    'audio_apply',
    'premium_pay',
    'open_customization',
    'try_on',
  ]);
  const BRIDGE_VERSION = 1;
  // The worker allows 20 seconds per backend request. Applying a profile
  // also reads the current revision before sending the mutation.
  const RESPONSE_TIMEOUT_MS = 25_000;
  const RESPONSE_TIMEOUT_BY_OP = {
    auth_state: 8_000,
    audio_apply: 70_000,
    audio_state: 8_000,
    apply: 45_000,
    open_customization: 8_000,
    try_on: 8_000,
  };
  const REQUEST_EVENT = 'FACEIT_ABSOLUTE_PROFILE_LIBRARY_BRIDGE_REQUEST';
  const RESULT_EVENT = 'FACEIT_ABSOLUTE_PROFILE_LIBRARY_BRIDGE_RESULT';
  const AUTH_CHANGED_EVENT = 'FACEIT_ABSOLUTE_PROFILE_LIBRARY_AUTH_CHANGED';
  const ALLOWED_OPS = new Set([...OPERATIONS_BY_PATH.values()].flat());
  const ALLOWED_STATUSES = new Set([
    'connected',
    'disconnected',
    'ok',
    'noop',
    'denied',
    'reconnect_required',
    'stale_revision',
    'invalid_request',
    'error',
  ]);

  function publishExtensionLanguage() {
    const attribute = 'data-fes-extension-language';
    const show = (value) => {
      if (typeof value === 'string' && /^[a-z]{2}$/.test(value))
        document.documentElement.setAttribute(attribute, value);
      else document.documentElement.removeAttribute(attribute);
    };

    try {
      chrome.storage.local.get(['extensionLanguage'], (stored) => {
        if (!chrome.runtime.lastError) show(stored?.extensionLanguage);
      });
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes.extensionLanguage) show(changes.extensionLanguage.newValue);
      });
    } catch {
      // Without extension storage the page keeps its own default.
    }
  }

  // Same-document navigation may narrow this bridge's operations, never grant new ones.
  const initialOperations = readAllowedOperations();

  if (!initialOperations) return;

  // The library page follows the extension's interface language (popup
  // «Язык»). Only an explicit choice is published; without one the page uses
  // the same browser-based default as the extension (profile-library/i18n.js).
  if (initialOperations === OPERATIONS_BY_PATH.get('/profile-library/')) publishExtensionLanguage();

  window.addEventListener(REQUEST_EVENT, handleProfileLibraryBridgeRequest);
  const mediaObservers = new Map();

  window.addEventListener('FACEIT_ABSOLUTE_BACKGROUND_DIAGNOSTIC', (event) => {
    try {
      const diagnosticEvent = /** @type {CustomEvent<string>} */ (event);

      // Page data is untrusted. Only a short JSON payload and known event types
      // reach the existing worker writer; no URL, auth or response is accepted.
      if (typeof diagnosticEvent.detail !== 'string' || diagnosticEvent.detail.length > 2048)
        return;
      const value = JSON.parse(diagnosticEvent.detail);

      if (
        !['media-selected', 'media-removed', 'media-error', 'play-rejected'].includes(value.status)
      )
        return;
      const details = globalThis.FES_BACKGROUND_DIAGNOSTICS?.clean({
        ...value.details,
        surface: 'library',
      });

      globalThis.FES_BACKGROUND_DIAGNOSTICS?.record(value.status, details);
      const media = event.target;

      if (!(media instanceof HTMLVideoElement)) return;
      if (value.status === 'media-selected') {
        mediaObservers.get(media)?.stop();
        const observer = globalThis.FES_BACKGROUND_DIAGNOSTICS?.observeVideo(media, details);

        if (observer) mediaObservers.set(media, observer);
        if (mediaObservers.size > 32) {
          const oldest = mediaObservers.keys().next().value;

          mediaObservers.get(oldest)?.stop();
          mediaObservers.delete(oldest);
        }
      } else if (value.status === 'media-removed') {
        mediaObservers.get(media)?.stop();
        mediaObservers.delete(media);
      }
    } catch {
      /* Page diagnostics must never affect the bridge. */
    }
  });
  window.addEventListener('pagehide', () => {
    for (const observer of mediaObservers.values()) observer.stop('route-changed');
    mediaObservers.clear();
  });
  window.dispatchEvent(new CustomEvent(AUTH_CHANGED_EVENT));

  function readAllowedOperations() {
    try {
      const url = new URL(location.href);

      // Пресет-ссылки «Поделиться» кладут ?bg=…&c=… в URL (2026-09-04):
      // query/hash — легальное состояние страницы. Требование search===''/
      // hash==='' убивало контент-скрипт на таких ссылках: бридж молчал,
      // auth_state падал в таймаут и чип показывал «Нет сессии» при живой
      // авторизации. Строгими остаются origin+path.
      return url.origin === ALLOWED_ORIGIN ? OPERATIONS_BY_PATH.get(url.pathname) : null;
    } catch {
      return null;
    }
  }

  function isRuntimeAlive() {
    try {
      return Boolean(chrome.runtime && chrome.runtime.id);
    } catch {
      return false;
    }
  }

  function handleOrphanedRuntime() {
    // Перезагрузка расширения НЕ пере-инжектит скрипты в открытые табы:
    // осиротевший таб сам перезагружается один раз и получает живой скрипт
    // (порт фикса 1785dec из profile-copy, 2026-09-04 — до этого открытый
    // таб библиотеки навсегда терял бридж после reload расширения).
    try {
      const KEY = 'fesLibraryOrphanReloadAt';
      const last = Number(sessionStorage.getItem(KEY) || 0);

      if (Date.now() - last < 30_000) return;
      sessionStorage.setItem(KEY, String(Date.now()));
      location.reload();
    } catch {
      // sessionStorage недоступен — молчим.
    }
  }

  function handleProfileLibraryBridgeRequest(event) {
    const allowedOperations = readAllowedOperations();
    const request = normalizeProfileLibraryBridgeRequest(event?.detail);

    if (
      !request ||
      !initialOperations.includes(request.op) ||
      !allowedOperations?.includes(request.op)
    ) {
      dispatchProfileLibraryBridgeResult({
        bridge_version: BRIDGE_VERSION,
        request_id: normalizeRequestId(event?.detail?.request_id),
        op: normalizeOperation(event?.detail?.op),
        ok: false,
        status: 'invalid_request',
        error: 'invalid_request',
      });

      return;
    }
    if (GESTURE_OPS.has(request.op) && navigator.userActivation?.isActive !== true) {
      dispatchProfileLibraryBridgeResult({
        bridge_version: BRIDGE_VERSION,
        request_id: request.request_id,
        op: request.op,
        ok: false,
        status: 'denied',
        error: 'user_activation_required',
      });

      return;
    }
    if (!isRuntimeAlive()) {
      // Мёртвый runtime = скрипт осиротел при перезагрузке расширения:
      // ответить нельзя, таб перезагрузится и получит живой скрипт.
      handleOrphanedRuntime();
      dispatchProfileLibraryBridgeResult({
        bridge_version: BRIDGE_VERSION,
        request_id: request.request_id,
        op: request.op,
        ok: false,
        status: 'error',
        error: 'extension_unavailable',
      });

      return;
    }

    let settled = false;
    const diagnosticId =
      request.op === 'apply' ? globalThis.FES_BACKGROUND_DIAGNOSTICS?.id() : undefined;

    if (diagnosticId)
      globalThis.FES_BACKGROUND_DIAGNOSTICS?.record('user-action', {
        surface: 'library',
        operation: 'apply',
        correlation_id: diagnosticId,
        library_item_id: request.library_item_id,
        reason: 'user-action',
        outcome: 'pending',
      });
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      let diagnosticOutcome = 'rejected';

      if (
        [
          'extension_timeout',
          'extension_unavailable',
          'backend_unavailable',
          'invalid_response',
          'bridge_error',
          'reconciliation_required',
          'mutation_outcome_unknown',
        ].includes(result.error)
      )
        diagnosticOutcome = 'unknown';
      if (result.ok) diagnosticOutcome = 'accepted';
      if (diagnosticId)
        globalThis.FES_BACKGROUND_DIAGNOSTICS?.record('apply-result', {
          surface: 'library',
          operation: 'apply',
          correlation_id: diagnosticId,
          ...globalThis.FES_BACKGROUND_DIAGNOSTICS?.profile(result?.data),
          outcome: diagnosticOutcome,
          error_code: result.error,
          conflict: result.status === 'stale_revision',
        });
      dispatchProfileLibraryBridgeResult(result);
    };
    const fail = (error) =>
      finish({
        bridge_version: BRIDGE_VERSION,
        request_id: request.request_id,
        op: request.op,
        ok: false,
        status: 'error',
        error,
      });
    const timeoutId = setTimeout(
      () => fail('extension_timeout'),
      RESPONSE_TIMEOUT_BY_OP[request.op] ?? RESPONSE_TIMEOUT_MS
    );

    // Открытие поп-апа настроек — жест клика должен дойти до chrome.action.openPopup
    // синхронно по цепочке, поэтому этот op уходит напрямую, минуя фоновый bridge-роутер.
    if (request.op === 'open_customization') {
      try {
        chrome.runtime.sendMessage({ type: 'fesProfileCustomizationOpen' }, (response) => {
          if (chrome.runtime.lastError || !response || response.ok !== true) {
            fail('popup_unavailable');

            return;
          }
          finish({
            bridge_version: BRIDGE_VERSION,
            request_id: request.request_id,
            op: request.op,
            ok: true,
            status: 'ok',
            data: {},
          });
        });
      } catch {
        fail('extension_unavailable');
      }

      return;
    }

    // «Примерить»: the worker opens the owner's FACEIT profile in a new tab and
    // grants it one in-memory try-on, so a reload shows the saved profile again.
    if (request.op === 'try_on') {
      try {
        chrome.runtime.sendMessage(
          { type: 'fesProfileTryOnStart', libraryItemId: request.library_item_id },
          (response) => {
            if (chrome.runtime.lastError || !response || response.ok !== true) {
              fail('try_on_failed');

              return;
            }
            finish({
              bridge_version: BRIDGE_VERSION,
              request_id: request.request_id,
              op: request.op,
              ok: true,
              status: 'ok',
              data: {},
            });
          }
        );
      } catch {
        fail('extension_unavailable');
      }

      return;
    }

    try {
      chrome.runtime.sendMessage(
        {
          type: request.op.startsWith('audio_') ? 'fesAudioSiteBridge' : 'fesProfileLibraryBridge',
          payload: request,
          diagnostic_id: diagnosticId,
        },
        (response) => {
          const unavailable = Boolean(chrome.runtime.lastError);
          const result = normalizeProfileLibraryBridgeResult(response, request);

          if (result) finish(result);
          else fail(unavailable ? 'extension_unavailable' : 'invalid_response');
        }
      );
    } catch {
      fail('extension_unavailable');
    }
  }

  function normalizeProfileLibraryBridgeRequest(value) {
    if (!isRecord(value)) return null;
    const op = normalizeOperation(value.op);
    const allowedKeysByOp = {
      audio_apply: ['bridge_version', 'op', 'request_id', 'sound_id'],
      apply: ['bridge_version', 'library_item_id', 'op', 'request_id'],
      try_on: ['bridge_version', 'library_item_id', 'op', 'request_id'],
      premium_pay: ['bridge_version', 'op', 'request_id', 'tariff_id', 'idempotency_key'],
    };
    const allowedKeys = allowedKeysByOp[op] || ['bridge_version', 'op', 'request_id'];

    if (!hasExactKeys(value, allowedKeys) || value.bridge_version !== BRIDGE_VERSION) return null;
    const requestId = normalizeRequestId(value.request_id);

    if (!requestId || !op) return null;
    if (op === 'audio_apply') {
      return typeof value.sound_id === 'string' && /^[a-z0-9_-]{1,64}$/.test(value.sound_id)
        ? { bridge_version: BRIDGE_VERSION, request_id: requestId, op, sound_id: value.sound_id }
        : null;
    }
    if (op === 'apply' || op === 'try_on') {
      const libraryItemId = normalizeLibraryItemId(value.library_item_id);

      return libraryItemId
        ? {
            bridge_version: BRIDGE_VERSION,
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
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          idempotencyKey
        )
        ? {
            bridge_version: BRIDGE_VERSION,
            request_id: requestId,
            op,
            tariff_id: tariffId,
            idempotency_key: idempotencyKey,
          }
        : null;
    }

    return {
      bridge_version: BRIDGE_VERSION,
      request_id: requestId,
      op,
    };
  }

  function normalizeProfileLibraryBridgeResult(value, request) {
    if (!isRecord(value)) return null;
    if (
      value.bridge_version !== BRIDGE_VERSION ||
      value.request_id !== request.request_id ||
      value.op !== request.op ||
      typeof value.ok !== 'boolean' ||
      !ALLOWED_STATUSES.has(value.status)
    ) {
      return null;
    }
    const expectedKeys = value.ok
      ? ['bridge_version', 'data', 'ok', 'op', 'request_id', 'status']
      : ['bridge_version', 'error', 'ok', 'op', 'request_id', 'status'];

    if (!hasExactKeys(value, expectedKeys)) return null;

    const result = {
      bridge_version: BRIDGE_VERSION,
      request_id: request.request_id,
      op: request.op,
      ok: value.ok,
      status: value.status,
    };

    if (value.ok) {
      if (!isRecord(value.data)) return null;
      if (request.op === 'auth_state') {
        // Версионный перекос (2026-08-31): новый фон добавил в data nickname,
        // старый валидатор отбраковал ответ — «Мои» умер у живой сессии.
        // Отныне данные должны содержать connected: boolean, лишние ключи
        // ИГНОРИРУЮТСЯ — новые поля фона не ломают старые страницы.
        if (typeof value.data.connected !== 'boolean') return null;
        if ('nickname' in value.data && typeof value.data.nickname !== 'string') return null;
        if (value.status !== (value.data.connected ? 'connected' : 'disconnected')) return null;
      }
      result.data = value.data;

      return result;
    }
    if (typeof value.error !== 'string' || !/^[a-z0-9_]{1,64}$/.test(value.error)) return null;
    result.error = value.error;

    return result;
  }

  function dispatchProfileLibraryBridgeResult(result) {
    // Firefox page scripts cannot read extension-owned CustomEvent objects.
    // Clone only the already-normalized response; never export privileged functions.
    const cloneForPage = /** @type {any} */ (globalThis).cloneInto;
    const detail = typeof cloneForPage === 'function' ? cloneForPage(result, window) : result;

    window.dispatchEvent(new CustomEvent(RESULT_EVENT, { detail }));
  }

  function hasExactKeys(value, keys) {
    const actual = Object.keys(value).sort();
    const expected = [...keys].sort();

    return (
      actual.length === expected.length && actual.every((key, index) => key === expected[index])
    );
  }

  function isRecord(value) {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
  }

  function normalizeRequestId(value) {
    const requestId = String(value || '').trim();

    return /^[a-zA-Z0-9._:-]{1,128}$/.test(requestId) ? requestId : '';
  }

  function normalizeLibraryItemId(value) {
    const libraryItemId = String(value || '').trim();

    return /^[a-zA-Z0-9_-]{3,64}$/.test(libraryItemId) ? libraryItemId : '';
  }

  function normalizeOperation(value) {
    return ALLOWED_OPS.has(value) ? value : '';
  }
})();
