(() => {
  const faceitAbsoluteNamespace = (globalThis.FACEIT_ABSOLUTE ||= {});
  const { config, state, domUtils, reportAutomation, lobbyCards } = faceitAbsoluteNamespace;

  if (!config || !state || !domUtils || !reportAutomation || !lobbyCards) {
    throw new Error(
      '[FACEIT ABSOLUTE] config, state, dom utils, report automation, and lobby cards must load before features/map-chat.js'
    );
  }

  const { mapPool: FES_MAP_POOL, lobbyStatsClass: FES_LOBBY_STATS_CLASS } = config;
  const { normalizeText } = domUtils;
  const { appendChatDiagnostic, captureChatDiagnostic, purgeChatDeliveries, sendChatMessage } =
    reportAutomation;
  const { queryRoomSurfaceElements, resolveRoomSurfaceContext } = lobbyCards;
  const SENT_CHAT_KEYS_STORAGE_KEY = 'roomChatSentKeys';
  const AUTO_SOUND_SETTINGS = { team: 'fesAudioAutoSendTeam', all: 'fesAudioAutoSendAll' };
  const AUDIO_REVISION_KEY = 'fesAudioLibraryRevision';
  const IMAGE_REVISION_KEY = 'fesChatImagesRevision';
  const IMAGE_SLOTS_KEY = 'fesChatImageSlots';
  const MAX_SENT_CHAT_KEYS = 120;
  const CHAT_RETRY_DELAY_MS = 2000;
  const MAX_CHAT_DELIVERY_ATTEMPTS = 4;
  const MAX_MAP_DISCOVERY_ATTEMPTS = 8;
  const CHAT_DELIVERY_TIMEOUT_MS = 5000;
  const CHAT_INPUT_TIMEOUT_MS = 8000;
  const CHAT_PENDING_TTL_MS =
    MAX_CHAT_DELIVERY_ATTEMPTS *
      (CHAT_INPUT_TIMEOUT_MS + CHAT_DELIVERY_TIMEOUT_MS + CHAT_RETRY_DELAY_MS) +
    CHAT_RETRY_DELAY_MS;
  let activeRoomChatId = '';
  const powerSaving = faceitAbsoluteNamespace.matchPowerSaving;
  let generation = 0;
  let audioGeneration = 0;
  const automaticSounds = { team: false, all: false };
  // Item slots holding a local image; the worker checks the item switches.
  let imageSlots = [];
  const imageItemsOn = () =>
    imageSlots.some((slot) => {
      if (slot === 'team') return state.currentRoomAutoChatSettings?.enabled === true;
      if (slot === 'all') return state.currentRoomAllChatSettings?.enabled === true;

      return state.currentRoomMapChatSettings?.[String(slot).slice(4)]?.enabled === true;
    });
  const automaticRoomMedia = () => automaticSounds.team || automaticSounds.all || imageItemsOn();

  function initializeMapChatAutomation() {
    powerSaving?.subscribe(() => {
      if (!powerSaving.isSuspended()) return;
      generation += 1;
      clearTimeout(state.currentRoomMapChatTimer);
      state.currentRoomMapChatTimer = null;
      state.currentRoomMapChatTimerDelay = 0;
      state.currentRoomMapChatWakePending = false;
      state.currentRoomMapChatWakeDelay = 0;
    });
    chrome.storage.local.get(
      [
        'mapChatMessages',
        'autoTeamChatMessageEnabled',
        'autoTeamChatMessageText',
        'autoAllChatMessageEnabled',
        'autoAllChatMessageText',
        ...Object.values(AUTO_SOUND_SETTINGS),
        IMAGE_SLOTS_KEY,
        SENT_CHAT_KEYS_STORAGE_KEY,
      ],
      (settings) => {
        state.currentRoomMapChatSettings = normalizeMapChatSettings(settings.mapChatMessages);
        state.currentRoomAutoChatSettings = normalizeAutoChatSettings(settings);
        state.currentRoomAllChatSettings = normalizeAutoChatSettings(settings, 'all');
        state.roomChatSentKeys = normalizeSentChatKeys(settings[SENT_CHAT_KEYS_STORAGE_KEY]);
        for (const [channel, key] of Object.entries(AUTO_SOUND_SETTINGS))
          automaticSounds[channel] = settings[key] === true;
        imageSlots = Array.isArray(settings[IMAGE_SLOTS_KEY]) ? settings[IMAGE_SLOTS_KEY] : [];
        scheduleMapChatAutomation();
      }
    );
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'local') return;
      if (changes.mapChatMessages) {
        state.currentRoomMapChatSettings = normalizeMapChatSettings(
          changes.mapChatMessages.newValue
        );
        state.lastRoomMapChatKey = '';
      }
      if (changes.autoTeamChatMessageEnabled || changes.autoTeamChatMessageText) {
        state.currentRoomAutoChatSettings = normalizeAutoChatSettings({
          autoTeamChatMessageEnabled:
            changes.autoTeamChatMessageEnabled?.newValue ??
            state.currentRoomAutoChatSettings.enabled,
          autoTeamChatMessageText:
            changes.autoTeamChatMessageText?.newValue ?? state.currentRoomAutoChatSettings.text,
        });
        state.lastRoomAutoChatKey = '';
      }
      if (changes.autoAllChatMessageEnabled || changes.autoAllChatMessageText) {
        state.currentRoomAllChatSettings = normalizeAutoChatSettings(
          {
            enabled:
              changes.autoAllChatMessageEnabled?.newValue ??
              state.currentRoomAllChatSettings.enabled,
            text: changes.autoAllChatMessageText?.newValue ?? state.currentRoomAllChatSettings.text,
          },
          'all'
        );
        state.lastRoomAllChatKey = '';
      }
      if (changes[SENT_CHAT_KEYS_STORAGE_KEY]) {
        state.roomChatSentKeys = normalizeSentChatKeys(
          changes[SENT_CHAT_KEYS_STORAGE_KEY].newValue
        );
      }
      const audioChanged =
        changes[AUDIO_REVISION_KEY] ||
        changes[IMAGE_REVISION_KEY] ||
        changes[IMAGE_SLOTS_KEY] ||
        Object.values(AUTO_SOUND_SETTINGS).some((key) => changes[key]);

      if (audioChanged) {
        audioGeneration += 1;
        for (const [channel, key] of Object.entries(AUTO_SOUND_SETTINGS)) {
          if (changes[key]) automaticSounds[channel] = changes[key].newValue === true;
        }
        if (changes[IMAGE_SLOTS_KEY]) {
          const slots = changes[IMAGE_SLOTS_KEY].newValue;

          imageSlots = Array.isArray(slots) ? slots : [];
        }
      }
      if (
        !changes.mapChatMessages &&
        !changes.autoTeamChatMessageEnabled &&
        !changes.autoTeamChatMessageText &&
        !changes.autoAllChatMessageEnabled &&
        !changes.autoAllChatMessageText &&
        !changes[SENT_CHAT_KEYS_STORAGE_KEY] &&
        !audioChanged
      )
        return;
      scheduleMapChatAutomation();
    });
  }

  function normalizeMapChatSettings(value) {
    const settings = value && typeof value === 'object' ? value : {};

    return Object.fromEntries(
      FES_MAP_POOL.map((map) => {
        const item = settings[map.id] || {};

        return [
          map.id,
          {
            enabled: Boolean(item.enabled),
            text: String(item.text || '').trim(),
          },
        ];
      })
    );
  }

  function wakeMapChatDiscovery() {
    // Veto can outlast the initial bounded scan. Native room mutations wake
    // discovery without resetting delivery attempts or starting another poll loop.
    if (state.currentRoomMapChatDiscoveryAttempts >= MAX_MAP_DISCOVERY_ATTEMPTS) {
      scheduleMapChatAutomation();
    }
  }

  function wakeRoomSounds() {
    if (automaticRoomMedia()) scheduleMapChatAutomation();
  }

  function scheduleMapChatAutomation(delayMs = 500) {
    if (powerSaving?.isSuspended() || faceitAbsoluteNamespace.runtimeConfig?.isDisabled('mapChat'))
      return;
    syncRoomChatRoute();
    if (!state.currentRoomId) return;
    if (state.currentRoomMapChatSending) {
      state.currentRoomMapChatWakePending = true;
      state.currentRoomMapChatWakeDelay = Math.min(
        Number(state.currentRoomMapChatWakeDelay) || delayMs,
        delayMs
      );

      return;
    }
    if (state.currentRoomMapChatTimer) {
      if (delayMs >= Number(state.currentRoomMapChatTimerDelay || delayMs)) return;
      clearTimeout(state.currentRoomMapChatTimer);
    }
    state.currentRoomMapChatTimerDelay = delayMs;
    state.currentRoomMapChatTimer = setTimeout(() => {
      state.currentRoomMapChatTimer = null;
      state.currentRoomMapChatTimerDelay = 0;
      runRoomChatAutomations().catch((error) => {
        console.warn('[FACEIT ABSOLUTE] room chat automation failed', {
          message: error.message || String(error),
        });
      });
    }, delayMs);
  }

  async function runRoomChatAutomations() {
    if (powerSaving?.isSuspended()) return;
    syncRoomChatRoute();
    if (!state.currentRoomId) return;
    if (state.currentRoomMapChatSending) {
      state.currentRoomMapChatWakePending = true;

      return;
    }
    state.currentRoomMapChatSending = true;
    const current = generation;
    const room = String(state.currentRoomId);

    try {
      await runAutoTeamChatAutomation();
      if (current !== generation) return;
      await runAutoTeamChatAutomation('all');
      if (current !== generation) return;
      await runMapChatAutomation();
      if (
        current !== generation ||
        room !== String(state.currentRoomId || '') ||
        !automaticRoomMedia()
      )
        return;
      const roomContext = resolveRoomSurfaceContext(room);
      const audio = audioGeneration;
      const mediaAllowed = (enabled) => (channel) =>
        current === generation &&
        audio === audioGeneration &&
        enabled[channel] &&
        room === String(state.currentRoomId || '') &&
        resolveRoomSurfaceContext(room).key === roomContext.key;

      if (automaticSounds.team || automaticSounds.all)
        await faceitAbsoluteNamespace.audioChat?.sendRoomSounds(
          room,
          roomContext,
          mediaAllowed(automaticSounds)
        );
      if (current === generation && room === String(state.currentRoomId || '') && imageItemsOn())
        await faceitAbsoluteNamespace.audioChat?.sendRoomImages?.(
          room,
          roomContext,
          mediaAllowed({ team: true, all: true }),
          state.currentRoomSelectedMap?.roomId === room ? state.currentRoomSelectedMap.mapId : ''
        );
    } finally {
      state.currentRoomMapChatSending = false;
      if (state.currentRoomMapChatWakePending) {
        const delayMs = Number(state.currentRoomMapChatWakeDelay) || 0;

        state.currentRoomMapChatWakePending = false;
        state.currentRoomMapChatWakeDelay = 0;
        scheduleMapChatAutomation(delayMs);
      }
    }
  }

  async function runAutoTeamChatAutomation(channel = 'team') {
    if (!state.currentRoomId) return;
    const allChat = channel === 'all';
    const kind = allChat ? 'auto-all' : 'auto';
    const lastKeyField = allChat ? 'lastRoomAllChatKey' : 'lastRoomAutoChatKey';
    const setting =
      (allChat ? state.currentRoomAllChatSettings : state.currentRoomAutoChatSettings) || {};
    const message = String(setting.text || '').trim();
    const diagnostic = captureChatDiagnostic({
      chat_kind: kind,
      chat_channel: channel,
      chat_stage: 'eligibility',
      map_enabled: Boolean(setting.enabled),
      message_present: Boolean(message),
    });

    if (!setting.enabled) {
      recordRoomChatDiagnostic(kind, 'disabled', diagnostic);

      return;
    }
    if (!message) {
      recordRoomChatDiagnostic(kind, 'empty', diagnostic);

      return;
    }
    const roomId = String(state.currentRoomId || '');
    const sendKey = `${roomId}:${kind}:${message}`;

    if (wasRoomChatSent(sendKey) || sendKey === state[lastKeyField]) {
      recordRoomChatDiagnostic(kind, 'already-confirmed', diagnostic);

      return;
    }
    if (!canAttemptRoomChat(sendKey, diagnostic)) return;
    const roomContext = resolveRoomSurfaceContext(roomId);

    diagnostic.chat_attempt = (getRoomChatAttempts()[sendKey]?.count || 0) + 1;
    recordRoomChatDiagnostic(kind, 'delivery-attempt', diagnostic);
    const delivered = await sendChatMessage(message, {
      channel,
      diagnosticContext: diagnostic,
      deliveryKey: sendKey,
      inputTimeoutMs: CHAT_INPUT_TIMEOUT_MS,
      pendingTtlMs: CHAT_PENDING_TTL_MS,
      roomOwner: roomContext.owner,
      timeoutMs: CHAT_DELIVERY_TIMEOUT_MS,
    });

    if (
      roomId !== String(state.currentRoomId || '') ||
      resolveRoomSurfaceContext(roomId).key !== roomContext.key
    ) {
      recordRoomChatDiagnostic(diagnostic.chat_kind, 'route-discarded', diagnostic, 'unknown');
      purgeChatDeliveries({ deliveryKey: sendKey });

      return;
    }
    if (delivered) {
      state[lastKeyField] = sendKey;
      markRoomChatSent(sendKey);
    } else {
      markRoomChatAttempt(sendKey);
      finishFailedRoomChatAttempt(sendKey, diagnostic);
    }
  }

  async function runMapChatAutomation() {
    if (!state.currentRoomId || faceitAbsoluteNamespace.runtimeConfig?.isDisabled('mapChat'))
      return;
    const roomContext = resolveRoomSurfaceContext(String(state.currentRoomId || ''));
    let diagnostic = captureChatDiagnostic({
      chat_kind: 'map',
      chat_channel: 'team',
      chat_stage: 'discovery',
      discovery_attempt: Number(state.currentRoomMapChatDiscoveryAttempts || 0) + 1,
    });

    if (isMapVetoPoolVisible(roomContext.owner)) {
      recordRoomChatDiagnostic('map', 'veto-visible', diagnostic);
      scheduleRoomMapDiscoveryRetry();

      return;
    }
    const selectedMap = findSelectedRoomMap(roomContext.owner);

    if (!selectedMap) {
      recordRoomChatDiagnostic('map', 'no-map', diagnostic);
      scheduleRoomMapDiscoveryRetry();

      return;
    }
    state.currentRoomMapChatDiscoveryAttempts = 0;
    state.currentRoomSelectedMap = {
      roomId: String(state.currentRoomId || ''),
      mapId: selectedMap.id,
    };
    const setting = state.currentRoomMapChatSettings[selectedMap.id];
    const message = String(setting?.text || '').trim();

    diagnostic = {
      ...diagnostic,
      chat_stage: 'eligibility',
      map_id: selectedMap.id,
      map_enabled: Boolean(setting?.enabled),
      message_present: Boolean(message),
    };

    if (!setting?.enabled) {
      recordRoomChatDiagnostic('map', 'disabled', diagnostic);

      return;
    }
    if (!message) {
      recordRoomChatDiagnostic('map', 'empty', diagnostic);

      return;
    }
    const roomId = String(state.currentRoomId || '');
    const sendKey = `${roomId}:${selectedMap.id}:${message}`;

    if (wasRoomChatSent(sendKey) || sendKey === state.lastRoomMapChatKey) {
      recordRoomChatDiagnostic('map', 'already-confirmed', diagnostic);

      return;
    }
    if (!canAttemptRoomChat(sendKey, diagnostic)) return;
    diagnostic.chat_attempt = (getRoomChatAttempts()[sendKey]?.count || 0) + 1;
    recordRoomChatDiagnostic('map', 'delivery-attempt', diagnostic);
    const delivered = await sendChatMessage(message, {
      diagnosticContext: diagnostic,
      deliveryKey: sendKey,
      inputTimeoutMs: CHAT_INPUT_TIMEOUT_MS,
      pendingTtlMs: CHAT_PENDING_TTL_MS,
      roomOwner: roomContext.owner,
      timeoutMs: CHAT_DELIVERY_TIMEOUT_MS,
    });

    if (
      roomId !== String(state.currentRoomId || '') ||
      resolveRoomSurfaceContext(roomId).key !== roomContext.key
    ) {
      recordRoomChatDiagnostic(diagnostic.chat_kind, 'route-discarded', diagnostic, 'unknown');
      purgeChatDeliveries({ deliveryKey: sendKey });

      return;
    }
    if (delivered) {
      state.lastRoomMapChatKey = sendKey;
      markRoomChatSent(sendKey);
    } else {
      markRoomChatAttempt(sendKey);
      finishFailedRoomChatAttempt(sendKey, diagnostic);
    }
  }

  function wasRoomChatSent(sendKey) {
    return Boolean(state.roomChatSentKeys?.[sendKey]);
  }

  function markRoomChatSent(sendKey) {
    const nextSentKeys = pruneSentChatKeys({
      ...(state.roomChatSentKeys || {}),
      [sendKey]: Date.now(),
    });

    state.roomChatSentKeys = nextSentKeys;
    chrome.storage.local.set({ [SENT_CHAT_KEYS_STORAGE_KEY]: nextSentKeys });
  }

  function canAttemptRoomChat(sendKey, diagnostic) {
    const attempt = getRoomChatAttempts()[sendKey];

    if (!attempt) return true;
    if (attempt.count >= MAX_CHAT_DELIVERY_ATTEMPTS) {
      recordRoomChatDiagnostic(
        diagnostic.chat_kind,
        'attempts-exhausted',
        {
          ...diagnostic,
          chat_attempt: attempt.count,
        },
        'unknown'
      );
      purgeChatDeliveries({ deliveryKey: sendKey });

      return false;
    }
    const remainingDelay = CHAT_RETRY_DELAY_MS - (Date.now() - attempt.timestamp);

    if (remainingDelay > 0) {
      scheduleMapChatAutomation(remainingDelay);

      return false;
    }

    return true;
  }

  function markRoomChatAttempt(sendKey) {
    const attempts = getRoomChatAttempts();
    const previous = attempts[sendKey] || { count: 0, timestamp: 0 };

    attempts[sendKey] = {
      count: previous.count + 1,
      timestamp: Date.now(),
    };
  }

  function finishFailedRoomChatAttempt(sendKey, diagnostic) {
    const attempt = getRoomChatAttempts()[sendKey];

    if (!attempt) return;
    if (attempt.count >= MAX_CHAT_DELIVERY_ATTEMPTS) {
      recordRoomChatDiagnostic(
        diagnostic.chat_kind,
        'attempts-exhausted',
        {
          ...diagnostic,
          chat_attempt: attempt.count,
        },
        'unknown'
      );
      purgeChatDeliveries({ deliveryKey: sendKey });

      return;
    }
    scheduleMapChatAutomation(CHAT_RETRY_DELAY_MS);
  }

  function syncRoomChatRoute() {
    const roomId = String(state.currentRoomId || '');

    if (roomId === activeRoomChatId) return;
    if (activeRoomChatId) purgeChatDeliveries({ roomId: activeRoomChatId });
    activeRoomChatId = roomId;
    state.currentRoomMapChatWakePending = false;
    state.currentRoomMapChatWakeDelay = 0;
  }

  function scheduleRoomMapDiscoveryRetry() {
    state.currentRoomMapChatDiscoveryAttempts ||= 0;
    if (state.currentRoomMapChatDiscoveryAttempts >= MAX_MAP_DISCOVERY_ATTEMPTS) return;
    state.currentRoomMapChatDiscoveryAttempts += 1;
    scheduleMapChatAutomation(CHAT_RETRY_DELAY_MS);
  }

  function getRoomChatAttempts() {
    state.roomChatAttemptKeys ||= {};

    return state.roomChatAttemptKeys;
  }

  function recordRoomChatDiagnostic(kind, reason, origin = {}, outcome) {
    try {
      /** @type {{chat_kind: string, chat_outcome: string, chat_reason?: string, chat_stage?: string}} */
      const details = {
        ...origin,
        chat_kind: kind,
        chat_outcome: outcome || (reason === 'already-confirmed' ? 'confirmed' : 'not-sent'),
      };

      if (!['delivery-attempt', 'attempts-exhausted', 'route-discarded'].includes(reason))
        details.chat_reason = reason;
      if (['delivery-attempt', 'attempts-exhausted', 'route-discarded'].includes(reason))
        details.chat_stage = 'delivery';
      if (reason === 'delivery-attempt') {
        details.chat_stage = 'delivery';
        details.chat_outcome = 'pending';
      }
      const diagnosticKey = `${state.currentRoomId}:${reason}:${JSON.stringify(details)}`;

      state.roomChatDiagnosticKeys ||= new Set();
      if (state.roomChatDiagnosticKeys.has(diagnosticKey)) return;
      state.roomChatDiagnosticKeys.add(diagnosticKey);
      void appendChatDiagnostic({ status: reason, details });
    } catch {
      // Diagnostics must never affect room automation.
    }
  }

  function normalizeSentChatKeys(value) {
    if (!value || typeof value !== 'object') return {};

    return pruneSentChatKeys(value);
  }

  function pruneSentChatKeys(value) {
    return Object.fromEntries(
      Object.entries(value)
        .map(([key, timestamp]) => ({
          key: String(key),
          timestamp: Number(timestamp) || 0,
        }))
        .filter((item) => item.key)
        .sort((left, right) => right.timestamp - left.timestamp)
        .slice(0, MAX_SENT_CHAT_KEYS)
        .map((item) => [item.key, item.timestamp])
    );
  }

  function normalizeAutoChatSettings(value, channel = 'team') {
    const prefix = channel === 'all' ? 'autoAllChatMessage' : 'autoTeamChatMessage';

    return {
      enabled: Boolean(value?.[`${prefix}Enabled`] ?? value?.enabled),
      text: String(value?.[`${prefix}Text`] ?? value?.text ?? '').trim(),
    };
  }

  function findSelectedRoomMap(owner) {
    const label = findRoomMapLabel(owner);

    if (!label) return null;
    const excluded = `.${FES_LOBBY_STATS_CLASS}, .fes-map-stats, .fes-room-actions, a[href*="/players/"], [class*="ListContentPlayer__"], [class*="Nickname__"], [data-message-id], [data-chat-message-id]`;
    const selector = 'img[alt], [aria-label], [title], h1, h2, h3, h4, span, p, div';

    for (
      let current = label, depth = 0;
      current && depth < 8;
      current = current.parentElement, depth++
    ) {
      const rect = current.getBoundingClientRect();

      if (rect.width > 760 || rect.height > 260) break;
      const maps = new Set();

      for (const element of [current, ...current.querySelectorAll(selector)]) {
        if (element.closest(excluded)) continue;
        const candidateRect = element.getBoundingClientRect();

        if (candidateRect.width < 20 || candidateRect.height < 10) continue;
        const map = readMapLabel(element);

        if (map) maps.add(map);
      }

      if (maps.size > 0) return maps.size === 1 ? maps.values().next().value : null;
      if (current === owner) break;
    }

    return null;
  }

  function isMapVetoPoolVisible(owner) {
    const bodyText = normalizeText(
      owner === document ? document.body?.textContent || '' : owner?.textContent || ''
    );

    if (!hasVetoText(bodyText)) return false;

    const visibleMaps = new Set();

    for (const element of queryRoomSurfaceElements(
      owner,
      'img[alt], [aria-label], [title], span, div'
    )) {
      if (element.closest?.(`.${FES_LOBBY_STATS_CLASS}, .fes-map-stats, .fes-room-actions`))
        continue;

      const rect = element.getBoundingClientRect?.();

      if (!rect || rect.width < 20 || rect.height < 10) continue;
      if (rect.width > 760 || rect.height > 260) continue;

      const map = readMapLabel(element);

      if (map) visibleMaps.add(map.id);
      if (visibleMaps.size >= 3) return true;
    }

    return false;
  }

  function hasVetoText(text) {
    return [
      'veto',
      'ban',
      'pick',
      '\u0431\u0430\u043d',
      '\u0431\u0430\u043d\u0438\u0442',
      '\u0432\u044b\u0431\u0438\u0440',
      '\u043f\u0438\u043a',
      '\u043a\u0430\u0440\u0442',
    ].some((marker) => text.includes(marker));
  }

  function findRoomMapLabel(owner) {
    return (
      queryRoomSurfaceElements(owner, 'h1, h2, h3, h4, span, p, div').find((element) => {
        if (element.closest?.(`.${FES_LOBBY_STATS_CLASS}, .fes-map-stats, .fes-room-actions`))
          return false;
        const text = normalizeText(element.textContent);
        const rect = element.getBoundingClientRect();

        return (
          rect.width >= 32 &&
          rect.width <= 180 &&
          rect.height >= 10 &&
          rect.height <= 48 &&
          (text === 'карта' || text === 'map')
        );
      }) || null
    );
  }

  function readMapLabel(element) {
    const labels = [
      element.textContent,
      element.getAttribute?.('alt'),
      element.getAttribute?.('aria-label'),
      element.getAttribute?.('title'),
    ].map((value) => normalizeText(value || ''));

    return FES_MAP_POOL.find((map) =>
      labels.some(
        (label) =>
          label === normalizeText(map.name) ||
          label === map.id ||
          label === `de_${map.id}` ||
          (map.id === 'dust2' && label === 'dust 2')
      )
    );
  }

  faceitAbsoluteNamespace.registerModule(
    'mapChatAutomation',
    Object.freeze({
      initializeMapChatAutomation,
      scheduleMapChatAutomation,
      wakeMapChatDiscovery,
      wakeRoomSounds,
    })
  );
})();
