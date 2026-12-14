(() => {
  const faceitAbsoluteNamespace = globalThis.FACEIT_ABSOLUTE;
  const routeUtils = /** @type {any} */ (faceitAbsoluteNamespace?.routeUtils);
  const HEARTBEAT_INTERVAL_MS = 60 * 60 * 1000;
  let lastHeartbeatAttemptAt = 0;
  let lastHeartbeatAttemptNickname = '';
  let lastUrl = location.href;

  if (!routeUtils?.getOwnNicknameFromFaceitPage) {
    throw new Error('[FACEIT ABSOLUTE] heartbeat requires routing preload');
  }

  if (/** @type {any} */ (globalThis).FACEIT_ABSOLUTE_PRELOAD_CHECK) return;

  // Выключенное расширение не должно бить маячками: стартуем только при
  // включённом тумблере. Выключение делает location.reload() (content.js),
  // поэтому dispose-путь не нужен; start() вызывается повторно при включении
  // без перезагрузки.
  let extensionEnabled = false;
  let heartbeatInterval = null;
  let heartbeatTimer = null;
  const powerSaving = faceitAbsoluteNamespace?.matchPowerSaving;

  function startHeartbeat() {
    if (!extensionEnabled || powerSaving?.isSuspended()) {
      clearInterval(heartbeatInterval);
      clearTimeout(heartbeatTimer);
      heartbeatInterval = heartbeatTimer = null;

      return;
    }
    if (heartbeatInterval !== null) return;
    lastUrl = location.href;
    scheduleHeartbeat();
    heartbeatInterval = setInterval(checkHeartbeatRoute, 2000);
  }

  chrome.storage.local.get('extensionEnabled', (settings) => {
    extensionEnabled = settings.extensionEnabled !== false;
    startHeartbeat();
  });

  chrome.storage.onChanged?.addListener((changes, areaName) => {
    if (areaName !== 'local' || !changes.extensionEnabled) return;
    extensionEnabled = changes.extensionEnabled.newValue !== false;
    startHeartbeat();
  });

  powerSaving?.subscribe(startHeartbeat);
  faceitAbsoluteNamespace?.registerModule?.('heartbeatFeature', Object.freeze({ startHeartbeat }));

  function checkHeartbeatRoute() {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      scheduleHeartbeat();

      return;
    }

    if (Date.now() - lastHeartbeatAttemptAt >= HEARTBEAT_INTERVAL_MS) scheduleHeartbeat();
  }

  function scheduleHeartbeat() {
    if (heartbeatTimer !== null) return;
    heartbeatTimer = setTimeout(() => {
      heartbeatTimer = null;
      if (!powerSaving?.isSuspended()) sendHeartbeat();
    }, 500);
  }

  function sendHeartbeat() {
    const nickname = routeUtils.getOwnNicknameFromFaceitPage();
    const profileBackgroundJson = getProfileBackgroundJson();
    const now = Date.now();

    if (
      nickname === lastHeartbeatAttemptNickname &&
      now - lastHeartbeatAttemptAt < HEARTBEAT_INTERVAL_MS
    ) {
      return;
    }

    lastHeartbeatAttemptAt = now;
    lastHeartbeatAttemptNickname = nickname || '';
    recordHeartbeatDiagnostic('send', Boolean(profileBackgroundJson));
    try {
      chrome.runtime.sendMessage(
        {
          type: 'fesExtensionHeartbeatPost',
          payload: {
            nickname: nickname || undefined,
            profile_background_json: profileBackgroundJson || undefined,
          },
        },
        (response) => {
          const runtimeError = chrome.runtime.lastError?.message || '';

          if (runtimeError) {
            // Normal after extension reload/update — do not surface as uncaught.
            if (isExtensionContextInvalidated(runtimeError)) return;
            recordHeartbeatDiagnostic('error', false, { reason: 'transport' });

            return;
          }
          if (response?.ok !== true || response.data?.skipped) {
            if (!response?.data?.skipped) recordHeartbeatDiagnostic('error');

            return;
          }
          recordHeartbeatDiagnostic('ok');
        }
      );
    } catch (error) {
      if (isExtensionContextInvalidated(error)) return;
      recordHeartbeatDiagnostic('error', false, { reason: 'transport' });
    }
  }

  function isExtensionContextInvalidated(error) {
    const message = String(error?.message || error || '');

    return /extension context invalidated|context invalidated/i.test(message);
  }

  function getProfileBackgroundJson() {
    const stateValue = faceitAbsoluteNamespace?.state?.profileBackgroundJson;
    const globalValue = globalThis.FACEIT_ABSOLUTE_PROFILE_BACKGROUND_JSON;
    const value = stateValue ?? globalValue;

    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  }

  function recordHeartbeatDiagnostic(
    status,
    hasProfileBackgroundJson = false,
    details = undefined
  ) {
    try {
      const raw = {
        ts: Date.now(),
        category: 'heartbeat',
        status,
        count: hasProfileBackgroundJson ? 1 : 0,
        ...(details ? { details } : {}),
      };
      const payload = globalThis.FES_BACKGROUND_DIAGNOSTICS?.prepare
        ? globalThis.FES_BACKGROUND_DIAGNOSTICS.prepare(raw, 'content')
        : raw;

      chrome.runtime.sendMessage(
        {
          type: 'fesExtensionDiagnosticRecord',
          payload,
        },
        () => {
          void chrome.runtime.lastError;
        }
      );
    } catch {
      // Diagnostics must never block heartbeat.
    }
  }
})();
