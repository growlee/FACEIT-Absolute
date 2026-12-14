/* global FES_AUDIO_NATIVE_V3 */
(() => {
  'use strict';

  const namespace = (globalThis.FACEIT_ABSOLUTE ||= {});

  namespace.audioChat = { initializeAudioChat: syncAudioRuntime, sendRoomSounds, sendRoomImages };
  if (globalThis.FACEIT_ABSOLUTE_PRELOAD_CHECK) return;
  const nativeGrant = crypto.randomUUID();
  const isolatedNative = typeof (/** @type {any} */ (globalThis).cloneInto) === 'function';
  let nativeBinding;
  let nativeInstalled = false;
  const MAX_COMPOSER_RETRIES = 3;
  const pending = new Map();
  const pendingRpc = new Set();
  const chats = new Map();
  const decoded = new Map();
  const invalid = new Set();
  const busy = new Set();
  let automaticRoom = '';
  const automaticChannels = new Set();
  // Lobby images admitted in this room, keyed by channel and image hash.
  const automaticImages = new Set();
  const readyAudioChats = new Set();
  const waitingComposerChannels = new Set();
  const composerRetries = new Map();
  let waitingForReservation = false;
  let automaticCooldownTimer = null;
  // Lobby images wait separately, so an image pass never drops a sound's wake.
  const imageWaits = { composer: new Set(), reservation: false, cooldown: null };
  const players = new Set();
  const playbackQueue = [];
  let claimingPlayback = false;
  let queueTimer = null;
  let playbackGeneration = 0;
  let active = null;
  const pendingClaims = new Map();
  let initialized = false;
  let extensionEnabled = false;
  let autoplay = false;
  // Popup «Громкость» (extensionSoundVolume, 0-100, default 25) also sets
  // profile music in profile-background-effects.js.
  const DEFAULT_SOUND_VOLUME = 25;
  let soundVolume = DEFAULT_SOUND_VOLUME / 100;
  let runtimeRoom = '';
  let pageHidden = false;
  let scanning = false;
  let scanAgain = false;
  let scanTimer = null;
  let cooldownTimer = null;
  let roomObserving = false;
  let scanObserver = null;
  let scanGeneration = 0;
  let contextInvalidated = false;
  const powerSaving = namespace.matchPowerSaving;
  const suspended = () =>
    !contextAvailable() || !extensionEnabled || pageHidden || powerSaving?.isSuspended() === true;

  function language() {
    return (
      globalThis.FES_EXTENSION_LANGUAGE?.getLanguage?.() ||
      namespace.i18n?.getCurrentLang?.() ||
      'en'
    );
  }
  // Message ids `audioChat<Key>` live in src/content/translations/<lang>.js.
  function text(key, values = {}) {
    return namespace.i18n.t(`audioChat${key.charAt(0).toUpperCase()}${key.slice(1)}`, values);
  }
  function roomId() {
    return location.pathname.match(/\/room\/([a-zA-Z0-9._:@-]+)(?:\/|$)/)?.[1] || '';
  }
  function invalidateContext() {
    if (contextInvalidated) return;
    contextInvalidated = true;
    scanGeneration += 1;
    playbackGeneration += 1;
    playbackQueue.length = 0;
    scanObserver?.disconnect();
    clearTimeout(scanTimer);
    clearTimeout(queueTimer);
    clearTimeout(automaticCooldownTimer);
    clearTimeout(imageWaits.cooldown);
    clearTimeout(cooldownTimer);
    roomObserving = false;
    scanTimer = queueTimer = cooldownTimer = null;
    for (const resolve of pending.values()) resolve({ ok: false, error: 'context-invalidated' });
    pending.clear();
    for (const resolve of pendingRpc) resolve({ ok: false });
    pendingRpc.clear();
    clearRoomAudio();
  }
  function contextAvailable() {
    if (contextInvalidated) return false;
    try {
      if (chrome.runtime?.id) return true;
    } catch {
      // The API can disappear while an old page survives an extension reload.
    }
    invalidateContext();

    return false;
  }
  function rpc(type, data = {}) {
    if (!contextAvailable()) return Promise.resolve({ ok: false });

    return new Promise((resolve) => {
      const finish = (result) => {
        pendingRpc.delete(finish);
        resolve(result);
      };

      pendingRpc.add(finish);
      try {
        chrome.runtime.sendMessage({ type, ...data }, (result) => {
          const error = chrome.runtime?.lastError;

          if (/extension context invalidated/i.test(error?.message || '')) invalidateContext();
          finish(!contextAvailable() || error ? { ok: false } : result || { ok: false });
        });
      } catch (error) {
        if (/extension context invalidated/i.test(String(error?.message || error)))
          invalidateContext();
        finish({ ok: false });
      }
    });
  }
  function native(op, owner, data = {}) {
    if (!contextAvailable()) return Promise.resolve({ ok: false });
    nativeBinding ||= bindNative().then((bound) => {
      if (!bound.ok) nativeBinding = undefined;

      return bound;
    });

    return nativeBinding.then((bound) =>
      bound.ok && contextAvailable()
        ? requestNative(op, owner, data)
        : { ok: false, error: 'transport-unavailable' }
    );
  }
  async function bindNative() {
    if (!isolatedNative && !nativeInstalled) {
      const installed = await requestNative('install');

      if (!installed.ok || !contextAvailable()) return { ok: false };
      nativeInstalled = true;
    }

    return requestNative('bind');
  }
  function requestNative(op, owner, data = {}) {
    const requestId = crypto.randomUUID();
    const serialized = JSON.stringify({
      version: 2,
      requestId,
      op,
      ...(owner ? { owner: owner.id, chatId: owner.chatId } : {}),
      ...data,
      ...(op === 'upload' ? { automatic: data.automatic === true } : {}),
    });

    return new Promise((resolve) => {
      let finished = false;
      const finish = (result) => {
        if (finished) return;
        finished = true;
        pending.delete(requestId);
        clearTimeout(timer);
        resolve(result);
      };
      const timer = setTimeout(() => finish({ ok: false, error: 'transport-timeout' }), 4000);
      const receive = (value) => {
        if (finished || typeof value !== 'string' || value.length > 4_200_000) return;
        try {
          const response = JSON.parse(value);

          if (
            response.version === 2 &&
            response.requestId === requestId &&
            response.op === op &&
            validNativeResult(op, owner, response.result)
          )
            finish(response.result);
        } catch {
          // No public fallback: an invalid or missing reply retains uncertainty.
        }
      };

      pending.set(requestId, finish);
      try {
        if (isolatedNative) {
          // Firefox runs the packaged adapter and its completion in ISOLATED.
          FES_AUDIO_NATIVE_V3(nativeGrant, requestId, op, serialized, receive);
        } else {
          chrome.runtime.sendMessage(
            { type: 'fesAudioNative', grant: nativeGrant, request: serialized },
            (reply) => {
              const error = chrome.runtime?.lastError;

              if (/extension context invalidated/i.test(error?.message || '')) invalidateContext();
              if (error || !reply?.ok) {
                finish({ ok: false, error: 'transport-unavailable' });

                return;
              }
              receive(reply.reply);
            }
          );
        }
      } catch {
        finish({ ok: false, error: 'transport-unavailable' });
      }
    });
  }
  function validNativeResult(op, owner, result) {
    if (result?.ok === false) return typeof result.error === 'string';
    if (result?.ok !== true) return false;
    if (op === 'scan') {
      return (
        Array.isArray(result.owners) &&
        result.owners.every(
          (item) =>
            typeof item?.id === 'string' &&
            /^audio-[1-9]\d*$/.test(item.id) &&
            typeof item.chatId === 'string' &&
            item.chatId.length > 0
        )
      );
    }
    if (op === 'inspect') {
      const isMessageId = (id) => typeof id === 'string' && /^[A-Z0-9]{8,40}$/.test(id);

      return (
        result.chatId === owner.chatId &&
        typeof result.draft === 'string' &&
        typeof result.pending === 'boolean' &&
        typeof result.disabled === 'boolean' &&
        typeof result.attachmentReady === 'boolean' &&
        [true, false, null].includes(result.history?.ready) &&
        Array.isArray(result.history.ids) &&
        result.history.ids.every(isMessageId) &&
        Array.isArray(result.rows) &&
        result.rows.every(
          (row) =>
            isMessageId(row?.id) &&
            typeof row.own === 'boolean' &&
            typeof row.visible === 'boolean' &&
            Array.isArray(row.images) &&
            row.images.every(
              (image) =>
                typeof image?.url === 'string' &&
                /^https:\/\/distribution\.faceit-cdn\.net\/images\/[a-zA-Z0-9_-]+\.png$/.test(
                  image.url
                )
            )
        )
      );
    }

    return op !== 'send' || result.dispatched === true;
  }
  function note(button, key, token) {
    if (!button.isConnected) return;
    const ownerId = CSS.escape(button.dataset.fesAudioButton || '');
    const composer = document.querySelector(`[data-fes-audio-owner="${ownerId}"]`);

    if (!composer?.contains(button)) return;
    let status = /** @type {HTMLSpanElement} */ (
      document.querySelector(`[data-fes-audio-status="${ownerId}"]`)
    );

    if (!status) {
      status = document.createElement('span');
      status.className = 'fes-audio-chat-status';
      status.dataset.fesAudioStatus = ownerId;
      status.setAttribute('role', 'status');
      composer.insertAdjacentElement('afterend', status);
    }
    if (token) status.dataset.fesAudioReservation = token;
    else delete status.dataset.fesAudioReservation;
    status.dataset.fesAudioText = key;
    status.textContent = text(key);
  }
  function base64(bytes) {
    let raw = '';

    for (let index = 0; index < bytes.length; index += 16384) {
      const chunk = [];
      const end = Math.min(bytes.length, index + 16384);

      // Firefox page-backed typed arrays deny species/constructor access in subarray().
      for (let offset = index; offset < end; offset++) chunk.push(bytes[offset]);
      raw += String.fromCharCode(...chunk);
    }

    return btoa(raw);
  }
  function fromBase64(value) {
    return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
  }
  async function audioFor(url) {
    if (invalid.has(url)) return null;
    if (!decoded.has(url)) {
      const promise = (async () => {
        const result = await rpc('fesAudioImageFetch', { url });

        if (!result.ok || typeof result.bytesBase64 !== 'string') return null;
        let value;

        try {
          value = await globalThis.FES_AUDIO_CODEC.inspectImage(
            new Blob([fromBase64(result.bytesBase64)], { type: 'image/png' })
          );
        } catch {
          invalid.add(url);

          return null;
        }

        return value;
      })().catch(() => null);

      decoded.set(url, promise);
    }
    const value = await decoded.get(url);

    if (!value) {
      decoded.delete(url);
    }
    // Bound page-lifetime decoded image/audio retention.
    while (decoded.size > 80) decoded.delete(decoded.keys().next().value);
    while (invalid.size > 200) invalid.delete(invalid.values().next().value);

    return value;
  }
  async function reconcile(owner, rows, reservation, current = () => true) {
    if (!reservation?.token || !reservation.sha256 || !Array.isArray(reservation.baselineIds))
      return false;
    const lobbyImage = reservation.media === 'image';

    for (const row of rows) {
      if (!row.own || reservation.baselineIds.includes(row.id)) continue;
      for (const image of row.images) {
        // Only one image send can be pending, and FACEIT may re-encode the file,
        // so the first own new image message after the baseline confirms it.
        if (!lobbyImage) {
          const audio = await audioFor(image.url);

          if (!current()) return;
          if (audio?.sha256 !== reservation.sha256) continue;
        }
        const result = await rpc('fesAudioSendReservation', {
          op: 'settle',
          token: reservation.token,
          outcome: 'confirmed',
          chatId: owner.chatId,
          messageId: row.id,
          ...(lobbyImage ? { media: 'image' } : {}),
        });

        if (!current()) return;
        if (lobbyImage) return result.ok === true;
        const button = /** @type {HTMLButtonElement} */ (
          document.querySelector(`[data-fes-audio-button="${CSS.escape(owner.id)}"]`)
        );

        if (button && result.cooldownMs > 0)
          button.dataset.fesAudioCooldownUntil = String(Date.now() + result.cooldownMs);

        if (result.ok === true) {
          const status = /** @type {HTMLSpanElement} */ (
            document.querySelector(`[data-fes-audio-status="${CSS.escape(owner.id)}"]`)
          );

          if (
            status?.dataset.fesAudioText === 'unknown' &&
            (!status.dataset.fesAudioReservation ||
              status.dataset.fesAudioReservation === reservation.token)
          )
            status.remove();
        }

        return result.ok === true;
      }
    }

    return false;
  }
  async function send(owner, button, automatic = null) {
    if (suspended()) return;
    if (busy.has(owner.id)) {
      automatic?.defer('composer');

      return;
    }
    busy.add(owner.id);
    if (button) button.disabled = true;
    const currentRoom = roomId();
    const generation = scanGeneration;
    const currentRoomActive = () =>
      !suspended() && scanGeneration === generation && roomId() === currentRoom;
    const current = () => currentRoomActive() && (!automatic || automatic.current());
    const lobbyImage = automatic?.image || null;
    const media = lobbyImage ? { media: 'image' } : {};
    const autoFields = automatic ? { autoChannel: automatic.channel, ...media } : {};
    let reservation = null;
    let uploadId = null;
    let dispatched = false;
    let automaticConsumed = false;

    try {
      const selected = lobbyImage
        ? { ok: true, item: lobbyImage }
        : automatic?.selected || (await rpc('fesAudioLibrary', { op: 'getSelected' }));

      if (!current()) return;
      if (!selected.ok) throw new Error('failed');
      if (!selected.item) {
        if (automatic) return;
        const opened = await rpc('fesAudioPopupOpen');

        if (current() && !opened.ok && button) note(button, 'popup');

        return;
      }
      const before = await native('inspect', owner);

      if (!current()) return;
      if (!before.ok || before.pending || before.disabled || (automatic && before.draft !== '')) {
        automatic?.defer('composer');
        if (!automatic && button) note(button, 'draft');

        return;
      }
      let bytes;

      if (lobbyImage) bytes = fromBase64(lobbyImage.bytesBase64);
      else {
        const prepared = { ...selected.item, bytes: fromBase64(selected.item.bytesBase64) };
        const card = await globalThis.FES_AUDIO_CODEC.encodeCard(prepared, language());

        bytes = new Uint8Array(await card.arrayBuffer());
      }

      if (!current()) return;
      reservation = await rpc('fesAudioSendReservation', {
        op: 'reserve',
        roomId: currentRoom,
        chatId: owner.chatId,
        baselineIds: before.rows.map((row) => row.id),
        sha256: selected.item.sha256,
        ...autoFields,
      });
      if (!reservation.ok) {
        if (!current()) return;
        if (automatic) {
          if (reservation.error === 'send_pending') automatic.defer('reservation');
          if (reservation.error === 'audio_cooldown')
            automatic.defer('cooldown', reservation.cooldownMs);

          return reservation.error === 'auto_already_dispatched';
        }
        if (button && reservation.cooldownMs > 0) {
          button.dataset.fesAudioCooldownUntil = String(Date.now() + reservation.cooldownMs);
          refreshLanguage();
        } else if (button) note(button, 'unknown');

        return;
      }
      if (!current()) throw new Error('canceled');
      uploadId = crypto.randomUUID();
      const upload = await native('upload', owner, {
        uploadId,
        bytesBase64: base64(bytes),
        draft: before.draft,
        ...(automatic ? { automatic: true } : {}),
      });

      if (!current()) throw new Error('canceled');
      // Upload uncertainty preserves the native attachment, but no send was requested yet.
      if (!upload.ok) throw new Error('failed');
      const start = Date.now();
      let ready;

      while (Date.now() - start < 15000) {
        if (!current()) throw new Error('canceled');
        ready = await native('inspect', owner);
        if (!current()) throw new Error('canceled');
        if (!ready.ok) throw new Error('unknown');
        if (ready.draft !== before.draft) throw new Error('draft');
        if (ready.attachmentReady && !ready.disabled) break;
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      if (!ready?.attachmentReady || ready.disabled) throw new Error('unknown');
      const admission = await rpc('fesAudioSendReservation', {
        op: 'dispatch',
        token: reservation.token,
        ...autoFields,
      });

      if (!admission.ok) {
        // No native send was invoked. A committed automatic receipt still
        // prevents replay if the dispatch admission response was lost.
        automaticConsumed = Boolean(automatic && !admission.error);
        throw new Error('failed');
      }
      automaticConsumed = Boolean(automatic);
      if (!current()) throw new Error('canceled');
      dispatched = true;
      const result = await native('send', owner, { uploadId });

      if (!result.ok) {
        // Preserve native pre-callback refusal handling. This public MAIN-world
        // channel is not authenticated; shape validation cannot prevent a valid forgery.
        if (
          result.dispatched === false &&
          ['not-room', 'owner-changed', 'attachment-not-ready', 'native-send-unavailable'].includes(
            result.error
          )
        )
          dispatched = false;
        throw new Error(dispatched ? 'unknown' : 'failed');
      }
      const confirmStart = Date.now();

      while (currentRoomActive() && Date.now() - confirmStart < 15000) {
        const status = await native('inspect', owner);

        if (!status.ok || !currentRoomActive()) break;
        if (
          await reconcile(
            owner,
            status.rows,
            {
              ...reservation,
              ...media,
              sha256: selected.item.sha256,
              baselineIds: before.rows.map((row) => row.id),
            },
            currentRoomActive
          )
        )
          return automaticConsumed;
        await new Promise((resolve) => setTimeout(resolve, 400));
      }
      throw new Error('unknown');
    } catch (error) {
      if (!dispatched && uploadId) await native('abandon', owner, { uploadId });
      if (reservation?.ok)
        await rpc('fesAudioSendReservation', {
          ...(dispatched
            ? { op: 'settle', outcome: 'unknown' }
            : { op: 'cancelBeforeNative', roomId: currentRoom }),
          token: reservation.token,
          ...media,
        });
      if (currentRoomActive() && dispatched && reservation?.ok) {
        const confirmed = await rpc('fesAudioSendReservation', {
          op: 'status',
          token: reservation.token,
          chatId: owner.chatId,
          ...media,
        });

        if (confirmed.ok && confirmed.confirmed) return automaticConsumed;
      }
      let reason = dispatched ? 'unknown' : 'failed';

      if (error.message === 'draft') reason = 'draft';
      if (
        currentRoomActive() &&
        button &&
        (!automatic || dispatched) &&
        error.message !== 'canceled'
      )
        note(button, reason, reservation?.token);

      return automaticConsumed;
    } finally {
      busy.delete(owner.id);
      if (currentRoomActive()) {
        if (button) button.disabled = false;
        if (!automatic) wakeAutomaticSounds('composer');
      }
      schedule();
    }
  }
  async function stop(player = active) {
    if (!player) return;
    player.audio.pause();
    if (active === player) active = null;
    const leaseId = player.leaseId;

    player.leaseId = null;
    if (leaseId) await rpc('fesAudioPlaybackRelease', { leaseId, claimId: player.claimId });
    if (leaseId) void drainPlayback();
  }
  async function play(player, manual) {
    const available = () =>
      !suspended() && !player.disposed && player.wrapper.isConnected && player.roomId === roomId();

    if (!available()) return;
    if (manual) {
      const request = ++playbackGeneration;

      playbackQueue.length = 0;
      clearTimeout(queueTimer);
      queueTimer = null;
      await stop();
      if (!available() || request !== playbackGeneration) return;
    } else if (active) return { busy: true, waitMs: 35000 };
    const generation = playbackGeneration;
    const claimId = crypto.randomUUID();
    const pendingClaim = { claimId, canceled: false };

    pendingClaims.set(claimId, pendingClaim);
    let claim;

    try {
      claim = await rpc('fesAudioPlaybackClaim', {
        claimId,
        roomId: player.roomId,
        chatId: player.chatId,
        messageId: player.messageId,
        manual,
      });
    } finally {
      pendingClaims.delete(claimId);
    }

    if (!claim.ok || !claim.play) {
      if (!manual) {
        let reason = 'claim-skipped';

        if (!claim.ok) reason = 'claim-error';
        else if (claim.busy) reason = 'claim-busy';
        player.wrapper.dataset.fesAudioPlayback = reason;
      }

      return claim;
    }
    if (!available() || pendingClaim.canceled || generation !== playbackGeneration) {
      if (!manual) player.wrapper.dataset.fesAudioPlayback = 'claim-canceled';
      await rpc('fesAudioPlaybackRelease', { leaseId: claim.leaseId, claimId });

      return { ok: true, play: false };
    }
    player.claimId = claimId;
    player.leaseId = claim.leaseId;
    active = player;
    try {
      if (player.audio.ended) player.audio.currentTime = 0;
      await player.audio.play();
      if (!manual) player.wrapper.dataset.fesAudioPlayback = 'started';
      player.hint.textContent = '';
    } catch (error) {
      if (!manual)
        player.wrapper.dataset.fesAudioPlayback =
          error?.name === 'NotAllowedError' ? 'browser-blocked' : 'play-failed';
      await stop(player);
      player.hint.dataset.fesAudioText = 'blocked';
      player.hint.textContent = text('blocked');
    }

    return claim;
  }
  async function drainPlayback() {
    if (suspended() || claimingPlayback || active || !playbackQueue.length) return;
    claimingPlayback = true;
    const generation = playbackGeneration;

    try {
      while (!active && playbackQueue.length) {
        const player = playbackQueue[0];

        if (
          !autoplay ||
          document.visibilityState !== 'visible' ||
          !player.wrapper.isConnected ||
          !player.wrapper.getClientRects().length ||
          player.roomId !== roomId()
        ) {
          player.wrapper.dataset.fesAudioPlayback = 'queue-no-longer-eligible';
          playbackQueue.shift();
          continue;
        }
        const claim = await play(player, false);

        if (suspended() || generation !== playbackGeneration) return;
        if (claim?.busy) {
          if (queueTimer) clearTimeout(queueTimer);
          queueTimer = setTimeout(
            () => {
              queueTimer = null;
              void drainPlayback();
            },
            Math.min(35000, Math.max(250, Number(claim.waitMs) || 35000))
          );
          break;
        }
        playbackQueue.shift();
      }
    } finally {
      claimingPlayback = false;
      // The old claim's release notification may have arrived while the drain was busy.
      if (generation !== playbackGeneration && playbackQueue.length) void drainPlayback();
    }
  }
  function queuePlayback(player) {
    if (playbackQueue.length < 40 && !playbackQueue.includes(player)) {
      playbackQueue.push(player);
      player.wrapper.dataset.fesAudioPlayback = 'queued';
    } else if (!playbackQueue.includes(player))
      player.wrapper.dataset.fesAudioPlayback = 'queue-full';
    void drainPlayback();
  }
  function receivePlaybackStop(message, sendResponse) {
    const claim = pendingClaims.get(message.claimId);

    if (claim) claim.canceled = true;
    const player = active;

    if (player?.leaseId === message.leaseId && player.claimId === message.claimId) {
      // Pause synchronously before acknowledging the relinquished lease.
      player.audio.pause();
      active = null;
      player.leaseId = null;
    }
    sendResponse({ ok: true, stopped: true, leaseId: message.leaseId });

    return true;
  }
  function audioIcon(paused = true) {
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');

    icon.setAttribute('viewBox', '0 0 24 24');
    icon.setAttribute('aria-hidden', 'true');
    icon.setAttribute('focusable', 'false');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');

    path.setAttribute('fill', 'currentColor');
    path.setAttribute('d', paused ? 'M8 5v14l11-7z' : 'M6 5h4v14H6zm8 0h4v14h-4z');
    icon.append(path);

    return icon;
  }
  function createPlayer(image, audio, owner, row) {
    const wrapper = document.createElement('div');

    wrapper.className = 'fes-audio-player';
    wrapper.setAttribute('data-fes-owned', 'audio-player');
    // Keep player controls local even when the message row handles preview clicks.
    wrapper.addEventListener('click', (event) => event.stopPropagation());
    const control = document.createElement('button');

    control.type = 'button';
    const progress = document.createElement('input');

    progress.type = 'range';
    progress.min = '0';
    progress.max = String(audio.duration);
    progress.step = 'any';
    progress.value = '0';
    const duration = document.createElement('span');
    const hint = document.createElement('span');

    hint.className = 'fes-audio-player-hint';
    hint.setAttribute('role', 'status');
    const bytes = audio.bytes instanceof Uint8Array ? audio.bytes : fromBase64(audio.bytesBase64);
    const url = URL.createObjectURL(new Blob([bytes], { type: audio.mime }));
    const media = new Audio(url);

    media.hidden = true;
    media.preload = 'metadata';
    media.volume = soundVolume;
    const player = {
      wrapper,
      control,
      progress,
      duration,
      hint,
      audio: media,
      url,
      chatId: owner.chatId,
      messageId: row.id,
      roomId: roomId(),
      disposed: false,
      leaseId: null,
    };
    const refresh = () => {
      const state = media.paused ? 'play' : 'pause';

      if (control.dataset.fesAudioControl !== state) {
        control.replaceChildren(audioIcon(media.paused));
        control.dataset.fesAudioControl = state;
      }
      const controlLabel = text(state);
      const seekLabel = text('seek');

      if (control.getAttribute('aria-label') !== controlLabel)
        control.setAttribute('aria-label', controlLabel);
      if (control.title !== controlLabel) control.title = controlLabel;
      if (progress.getAttribute('aria-label') !== seekLabel)
        progress.setAttribute('aria-label', seekLabel);
      const total =
        Number.isFinite(media.duration) && media.duration > 0 ? media.duration : audio.duration;
      const elapsed = media.ended ? total : Math.min(total, media.currentTime || 0);
      const format = (seconds) => seconds.toLocaleString(language(), { maximumFractionDigits: 1 });

      if (progress.max !== String(total)) progress.max = String(total);
      if (progress.valueAsNumber !== elapsed) progress.value = String(elapsed);
      const timestamp = `${format(elapsed)} / ${format(total)} ${text('seconds')}`;

      if (duration.textContent !== timestamp) duration.textContent = timestamp;
    };

    control.addEventListener('click', () => {
      if (media.paused) void play(player, true);
      else void stop(player);
    });
    progress.addEventListener('input', () => {
      media.currentTime = Number(progress.value);
      refresh();
    });
    for (const event of [
      'loadedmetadata',
      'durationchange',
      'timeupdate',
      'play',
      'pause',
      'ended',
    ])
      media.addEventListener(event, refresh);
    media.addEventListener('ended', () => void stop(player));
    media.addEventListener('pause', () => {
      if (player.leaseId) void stop(player);
    });
    media.addEventListener('error', () => void stop(player));
    wrapper.append(media, control, progress, duration, hint);
    const preview = image.closest('button, a');
    const replacement =
      preview &&
      preview.closest('[data-fes-audio-message]') === image.closest('[data-fes-audio-message]') &&
      preview.querySelectorAll('img').length === 1 &&
      !preview.textContent.trim()
        ? preview
        : image;

    // Author styles can override `hidden`. Hide the entire native preview and
    // put controls outside it, without removing nodes owned by React.
    replacement.setAttribute('data-fes-audio-replaced', '');
    image.hidden = true;
    replacement.insertAdjacentElement('afterend', wrapper);
    const caption = replacement.previousElementSibling;

    if (
      caption?.matches('span[id^="message-text-"]') &&
      !caption.textContent.trim() &&
      !caption.querySelector('img, video, audio, button, a, input')
    ) {
      caption.setAttribute('data-fes-audio-replaced', '');
      player.caption = caption;
    }
    player.replacement = replacement;
    player.refresh = refresh;
    player.image = image;
    players.add(player);
    refresh();

    return player;
  }
  function disposePlayer(player) {
    player.disposed = true;
    players.delete(player);
    void stop(player);
    player.audio.removeAttribute('src');
    player.audio.load();
    URL.revokeObjectURL(player.url);
    player.wrapper.remove();
    player.image.hidden = false;
    player.replacement.removeAttribute('data-fes-audio-replaced');
    player.caption?.removeAttribute('data-fes-audio-replaced');
  }
  function clearRoomAudio() {
    playbackQueue.length = 0;
    for (const player of players) disposePlayer(player);
    chats.clear();
    document
      .querySelectorAll('.fes-audio-send, .fes-audio-chat-status')
      .forEach((node) => node.remove());
  }
  function newMessageIds(history, rows, nativeHistory) {
    // A stable DOM anchor alone cannot distinguish delayed initial history from arrivals.
    if (history.hydrated !== true || nativeHistory?.ready !== true) return new Set();
    const anchorIndex = rows.findIndex((row) => row.id === history.lastId);

    // An empty chat needs confirmed native hydration before its first arrival.
    // Missing/changed renderer evidence never guesses that history is live.
    if (!history.lastId) {
      return history.initiallyEmpty && nativeHistory?.ready === true
        ? new Set(rows.filter((row) => !history.seen.has(row.id)).map((row) => row.id))
        : new Set();
    }
    // Only append after the previous stable row; prepend/missing anchors stay silent.
    if (anchorIndex < 0) return new Set();

    return new Set(
      rows
        .slice(anchorIndex + 1)
        .filter((row) => !history.seen.has(row.id))
        .map((row) => row.id)
    );
  }
  async function scan() {
    const currentRoom = roomId();

    if (suspended() || !currentRoom) return;
    if (scanning) {
      scanAgain = true;

      return;
    }
    syncAutomaticRoom(currentRoom);
    const generation = scanGeneration;
    const current = () => !suspended() && generation === scanGeneration && roomId() === currentRoom;

    if (!globalThis.FES_AUDIO_CODEC) {
      document.documentElement?.setAttribute('data-fes-audio-client', 'codec-unavailable');

      return;
    }
    document.documentElement?.setAttribute('data-fes-audio-client', 'scan-requested');
    scanning = true;
    try {
      const result = await native('scan');

      if (!current()) return;

      let diagnostic = result.error === 'transport-timeout' ? 'transport-timeout' : 'scan-refused';

      if (result.ok) diagnostic = result.owners.length ? 'owners-found' : 'owners-empty';
      document.documentElement?.setAttribute('data-fes-audio-client', diagnostic);
      if (!result.ok) return;
      for (const player of players) {
        if (player.wrapper.isConnected && player.image.isConnected) continue;
        disposePlayer(player);
      }
      const ownerIds = new Set(result.owners.map((owner) => owner.id));
      const chatIds = new Set(result.owners.map((owner) => owner.chatId));

      for (const id of readyAudioChats) {
        if (!chatIds.has(id)) readyAudioChats.delete(id);
      }

      for (const element of document.querySelectorAll('.fes-audio-send')) {
        const button = /** @type {HTMLButtonElement} */ (element);

        if (ownerIds.has(button.dataset.fesAudioButton)) continue;
        const legacyStatus = button.nextElementSibling;

        if (legacyStatus?.matches('.fes-audio-chat-status')) legacyStatus.remove();
        button.remove();
      }
      for (const element of document.querySelectorAll('[data-fes-audio-status]')) {
        const status = /** @type {HTMLSpanElement} */ (element);

        if (!ownerIds.has(status.dataset.fesAudioStatus)) status.remove();
      }
      for (const owner of result.owners) {
        const attachment = document.querySelector(
          `[data-fes-audio-attachment="${CSS.escape(owner.id)}"]`
        );

        if (!attachment) continue;
        let button = /** @type {HTMLButtonElement} */ (
          document.querySelector(`[data-fes-audio-button="${CSS.escape(owner.id)}"]`)
        );

        if (!button) {
          button = document.createElement('button');
          button.type = 'button';
          button.className = 'fes-audio-send';
          button.dataset.fesAudioButton = owner.id;
          button.append(audioIcon());
          button.addEventListener('click', (event) => {
            // The shared page DOM must not turn a synthetic click into access
            // to the user's selected local sound. Automatic sends have their
            // separate opt-in path and durable room/channel admission.
            if (!event.isTrusted) return;
            event.preventDefault();
            event.stopPropagation();
            void send(owner, button);
          });
          const anchor = attachment.closest('button') || attachment;

          anchor.insertAdjacentElement('beforebegin', button);
        }
        const status = await native('inspect', owner);

        if (!current()) return;
        if (
          status.ok &&
          status.draft === '' &&
          !status.pending &&
          !status.disabled &&
          !busy.has(owner.id)
        ) {
          if (!readyAudioChats.has(owner.chatId)) {
            readyAudioChats.add(owner.chatId);
            wakeReadyComposer(owner);
          }
        } else readyAudioChats.delete(owner.chatId);
        if (!status.ok) continue;
        const chatKey = `${roomId()}:${owner.chatId}`;
        let history = chats.get(chatKey);

        if (!history) {
          history = { seen: new Set(), lastId: '' };
          chats.set(chatKey, history);
        }
        if (!history.hydrated && status.history?.ready === true) {
          history.hydrated = true;
          history.initiallyEmpty = status.history.ids.length === 0 && status.rows.length === 0;
          for (const id of status.history.ids) history.seen.add(id);
        }
        const newIds = newMessageIds(history, status.rows, status.history);
        const notice = /** @type {HTMLSpanElement} */ (
          document.querySelector(`[data-fes-audio-status="${CSS.escape(owner.id)}"]`)
        );
        const noticeToken =
          notice?.dataset.fesAudioText === 'unknown'
            ? notice.dataset.fesAudioReservation
            : undefined;
        const pendingSend = await rpc('fesAudioSendReservation', {
          op: 'status',
          roomId: roomId(),
          chatId: owner.chatId,
          token: noticeToken,
        });

        if (!current()) return;
        if (
          pendingSend.ok &&
          pendingSend.confirmed &&
          noticeToken &&
          notice?.dataset.fesAudioText === 'unknown' &&
          notice.dataset.fesAudioReservation === noticeToken
        )
          notice.remove();
        if (pendingSend.ok && pendingSend.reservation)
          await reconcile(owner, status.rows, pendingSend.reservation, current);
        if (current() && pendingSend.ok && pendingSend.imageReservation)
          await reconcile(owner, status.rows, pendingSend.imageReservation, current);
        if (!current()) return;
        if (pendingSend.cooldownMs > 0)
          button.dataset.fesAudioCooldownUntil = String(Date.now() + pendingSend.cooldownMs);
        for (const row of status.rows) {
          const fresh = newIds.has(row.id);
          let freshness = 'fresh';

          if (!history.hydrated) freshness = 'history-unhydrated';
          else if (status.history?.ready !== true) freshness = 'history-unready';
          else if (!fresh) {
            freshness = 'not-after-anchor';
            if (history.seen.has(row.id)) freshness = 'already-seen';
            else if (history.lastId && !status.rows.some((entry) => entry.id === history.lastId))
              freshness = 'anchor-missing';
          }

          history.seen.add(row.id);
          for (const item of row.images) {
            const scope = document.querySelector(
              `[data-fes-audio-scope="${CSS.escape(owner.id)}"]`
            );
            const rowElement =
              scope &&
              Array.from(scope.querySelectorAll('[data-fes-audio-message]')).find(
                (node) => node.getAttribute('data-fes-audio-message') === row.id
              );
            const image =
              rowElement &&
              Array.from(rowElement.querySelectorAll('img')).find(
                (node) => !node.hidden && node.getAttribute('data-fes-audio-original') === item.url
              );

            if (!image || image.nextElementSibling?.classList.contains('fes-audio-player'))
              continue;
            const audio = await audioFor(item.url);

            if (!current()) return;
            if (!audio || !image.isConnected) continue;
            const player = createPlayer(image, audio, owner, row);

            // Preserve the decision at creation, before later scans mark this row seen.
            // Fixed labels expose no chat IDs, message content or personal settings beyond ON/OFF.
            let reason = freshness;

            if (fresh) {
              reason = 'eligible';
              if (!row.visible) reason = 'row-hidden';
              else if (!autoplay) reason = 'setting-off';
              else if (document.visibilityState !== 'visible') reason = 'document-hidden';
            }
            player.wrapper.dataset.fesAudioAutoplay = reason;
            if (fresh && row.visible && autoplay && document.visibilityState === 'visible')
              queuePlayback(player);
          }
        }
        if (status.rows.length) history.lastId = status.rows.at(-1).id;
        while (history.seen.size > 1000) history.seen.delete(history.seen.values().next().value);
        while (chats.size > 20) chats.delete(chats.keys().next().value);
      }
      refreshLanguage();
    } finally {
      scanning = false;
      if (scanAgain || !current()) {
        scanAgain = false;
        schedule();
      }
    }
  }
  function refreshLanguage() {
    clearTimeout(cooldownTimer);
    cooldownTimer = null;
    if (suspended()) return;
    let hasCooldown = false;

    for (const button of /** @type {HTMLButtonElement[]} */ (
      Array.from(document.querySelectorAll('.fes-audio-send'))
    )) {
      const remaining = Math.ceil(
        (Number(button.dataset.fesAudioCooldownUntil || 0) - Date.now()) / 1000
      );
      const label = remaining > 0 ? text('cooldown', { seconds: remaining }) : text('send');

      if (remaining > 0) hasCooldown = true;
      if (button.title !== label) button.title = label;
      if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label);
      if (!busy.has(button.dataset.fesAudioButton) && button.disabled !== remaining > 0)
        button.disabled = remaining > 0;
    }
    if (hasCooldown) cooldownTimer = setTimeout(refreshLanguage, 1000);
    for (const node of /** @type {HTMLElement[]} */ (
      Array.from(document.querySelectorAll('[data-fes-audio-text]'))
    )) {
      const label = text(node.dataset.fesAudioText);

      if (node.textContent !== label) node.textContent = label;
    }
    for (const player of players) player.refresh();
  }
  function schedule() {
    if (suspended() || !roomId() || scanTimer !== null) return;
    scanTimer = setTimeout(() => {
      scanTimer = null;
      void scan();
    }, 150);
  }
  function initializeAudioChat() {
    if (initialized || suspended() || !roomId()) return;
    initialized = true;
    document.documentElement?.setAttribute('data-fes-audio-client', 'initializing');
    try {
      chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (!contextAvailable()) return;
        if (message.type === 'fesAudioSendAvailable') wakeAutomaticSounds('reservation');
        if (message.type === 'fesAudioPlaybackStop')
          return receivePlaybackStop(message, sendResponse);
        if (message.type === 'fesAudioPlaybackAvailable') {
          if (queueTimer) {
            clearTimeout(queueTimer);
            queueTimer = null;
          }
          void drainPlayback();
        }
      });
    } catch (error) {
      if (!/extension context invalidated/i.test(String(error?.message || error))) throw error;
      invalidateContext();

      return;
    }
    if (!contextAvailable()) return;
    (globalThis.FES_EXTENSION_LANGUAGE || namespace.i18n)?.subscribe?.(refreshLanguage);
    scanObserver = new MutationObserver((records) => {
      if (
        records.some(
          (record) =>
            !(
              /** @type {Element} */ (record.target).closest?.(
                '.fes-audio-player, .fes-audio-send, .fes-audio-chat-status'
              )
            )
        )
      )
        schedule();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') void stop();
      schedule();
    });
    document.addEventListener('input', (event) => {
      const input = /** @type {HTMLTextAreaElement} */ (event.target);

      if (input.value === '' && input.closest?.('[data-fes-audio-owner]'))
        wakeAutomaticSounds('composer');
    });
    window.addEventListener('pagehide', () => {
      pageHidden = true;
      syncAudioRuntime();
    });
    window.addEventListener('pageshow', (event) => {
      if (!event.persisted) return;
      pageHidden = false;
      syncAudioRuntime();
    });
    syncAudioRuntime();
    document.documentElement?.setAttribute('data-fes-audio-client', 'ready');
    schedule();
  }
  function syncAutomaticRoom(room) {
    if (automaticRoom === room) return;
    automaticRoom = room;
    automaticChannels.clear();
    automaticImages.clear();
    readyAudioChats.clear();
    waitingComposerChannels.clear();
    composerRetries.clear();
    waitingForReservation = false;
    clearTimeout(automaticCooldownTimer);
    automaticCooldownTimer = null;
    imageWaits.composer.clear();
    imageWaits.reservation = false;
    clearTimeout(imageWaits.cooldown);
    imageWaits.cooldown = null;
  }
  function wakeAutomaticSounds(reason) {
    if (suspended() || roomId() !== automaticRoom) return;
    if (reason === 'composer') {
      if (!waitingComposerChannels.size && !imageWaits.composer.size) return;
      waitingComposerChannels.clear();
      imageWaits.composer.clear();
    } else if (reason === 'reservation') {
      if (!waitingForReservation && !imageWaits.reservation) return;
      waitingForReservation = false;
      imageWaits.reservation = false;
    }
    namespace.mapChatAutomation?.wakeRoomSounds();
  }
  function wakeReadyComposer(owner) {
    const waitingChannels = new Set([...waitingComposerChannels, ...imageWaits.composer]);

    if (!waitingChannels.size) return;
    const roomContext = namespace.lobbyCards.resolveRoomSurfaceContext(automaticRoom);
    const { findAudioChatInput } = namespace.reportAutomation;

    for (const channel of waitingChannels) {
      // A ready opposite composer can unblock a previously refused tab switch.
      const input =
        findAudioChatInput(roomContext.owner, channel) ||
        findAudioChatInput(roomContext.owner, channel === 'team' ? 'all' : 'team');

      if (
        input?.closest('[data-fes-audio-owner]')?.getAttribute('data-fes-audio-owner') === owner.id
      ) {
        wakeAutomaticSounds('composer');
        break;
      }
    }
  }
  function deferAutomaticSound(reason, cooldownMs, channel) {
    if (reason === 'composer') waitingComposerChannels.add(channel);
    else if (reason === 'reservation') waitingForReservation = true;
    else if (cooldownMs > 0 && automaticCooldownTimer === null) {
      automaticCooldownTimer = setTimeout(() => {
        automaticCooldownTimer = null;
        wakeAutomaticSounds('cooldown');
      }, cooldownMs);
    }
  }
  function deferAutomaticImage(reason, cooldownMs, channel) {
    if (reason === 'composer') imageWaits.composer.add(channel);
    else if (reason === 'reservation') imageWaits.reservation = true;
    else if (cooldownMs > 0 && imageWaits.cooldown === null) {
      imageWaits.cooldown = setTimeout(() => {
        imageWaits.cooldown = null;
        wakeAutomaticSounds('cooldown');
      }, cooldownMs);
    }
  }
  function markAutomatic(value) {
    // Diagnostic only: the last automatic-sound outcome, never message content.
    document.documentElement?.setAttribute('data-fes-audio-auto', value);
  }
  function deferUnresolvedComposer(channel, defer = deferAutomaticSound) {
    // An already-ready composer never re-enters readiness. Forgetting readiness
    // makes the next scan wake a retry; that forced reset is bounded, while a
    // genuine later readiness transition can still wake the channel.
    const retries = composerRetries.get(channel) || 0;

    if (retries >= MAX_COMPOSER_RETRIES) {
      markAutomatic(`${channel}:composer-exhausted`);
    } else {
      markAutomatic(`${channel}:composer-retry`);
      composerRetries.set(channel, retries + 1);
      readyAudioChats.clear();
    }
    defer('composer', 0, channel);
  }
  async function sendRoomSounds(room, roomContext, canSend) {
    if (suspended() || roomId() !== room) return;
    syncAutomaticRoom(room);
    const generation = scanGeneration;
    const currentRoomActive = () =>
      !suspended() && scanGeneration === generation && roomId() === room;
    const available = (channel) =>
      currentRoomActive() &&
      automaticCooldownTimer === null &&
      !automaticChannels.has(channel) &&
      canSend(channel);

    if (!available('team') && !available('all')) return;
    waitingComposerChannels.clear();
    waitingForReservation = false;
    const selected = await rpc('fesAudioLibrary', { op: 'getSelected' });

    if (!selected.ok || !selected.item) return;
    const { findAudioChatInput, openRoomChatInput } = namespace.reportAutomation;

    for (const channel of ['team', 'all']) {
      const eligible = () => available(channel);

      if (!eligible()) continue;
      const input = await openRoomChatInput(roomContext, channel, eligible);

      if (!eligible()) continue;
      if (!input) {
        deferUnresolvedComposer(channel);

        continue;
      }
      const scanned = await native('scan');
      const composer = input.closest('[data-fes-audio-owner]');
      const owner = scanned.owners?.find(
        (candidate) =>
          candidate.id === composer?.getAttribute('data-fes-audio-owner') &&
          candidate.chatId === composer?.getAttribute('data-fes-audio-chat')
      );
      const current = () =>
        eligible() &&
        input.isConnected &&
        composer?.getAttribute('data-fes-audio-owner') === owner?.id &&
        composer?.getAttribute('data-fes-audio-chat') === owner?.chatId &&
        findAudioChatInput(roomContext.owner, channel) === input;

      if (!owner || !current()) {
        if (eligible()) deferUnresolvedComposer(channel);

        continue;
      }
      const button = /** @type {HTMLButtonElement|null} */ (
        composer.querySelector(`[data-fes-audio-button="${CSS.escape(owner.id)}"]`)
      );
      const defer = (reason, cooldownMs) => {
        if (reason === 'composer') readyAudioChats.delete(owner.chatId);
        deferAutomaticSound(reason, cooldownMs, channel);
      };

      if (
        (await send(owner, button, { channel, selected, current, defer })) &&
        currentRoomActive()
      ) {
        automaticChannels.add(channel);
        markAutomatic(`${channel}:admitted`);
      }
    }
  }
  // Local lobby images reuse the native chat upload and its durable room
  // receipts. Each item's image is sent once per room and channel: the team
  // message image, then the selected map's position image; the all chat image.
  async function sendRoomImages(room, roomContext, canSend, mapId = '') {
    if (suspended() || roomId() !== room) return;
    syncAutomaticRoom(room);
    const generation = scanGeneration;
    const currentRoomActive = () =>
      !suspended() && scanGeneration === generation && roomId() === room;
    // The item's own switch, read live: turning it off cancels its image.
    const itemOn = (slot) => {
      const state = namespace.state;

      if (slot === 'team') return state?.currentRoomAutoChatSettings?.enabled === true;
      if (slot === 'all') return state?.currentRoomAllChatSettings?.enabled === true;

      return state?.currentRoomMapChatSettings?.[slot.slice(4)]?.enabled === true;
    };
    const pendingImage = (channel, slot, sha256) =>
      currentRoomActive() &&
      imageWaits.cooldown === null &&
      itemOn(slot) &&
      !automaticImages.has(`${channel}:${sha256}`) &&
      canSend(channel);
    // Hashes first: bytes are read only for an image that is about to be sent.
    const listed = await rpc('fesChatImages', { op: 'auto' });

    if (!listed.ok || !Array.isArray(listed.items) || !currentRoomActive()) return;
    const { findAudioChatInput, openRoomChatInput } = namespace.reportAutomation;
    const slotOrder = {
      team: ['team', ...(mapId ? [`map:${mapId}`] : [])],
      all: ['all'],
    };

    imageWaits.reservation = false;
    for (const channel of ['team', 'all']) {
      const images = slotOrder[channel]
        .map((slot) => listed.items.find((item) => item?.slot === slot))
        .filter(Boolean);

      for (const { slot, sha256 } of images) {
        if (typeof sha256 !== 'string') continue;
        const eligible = () => pendingImage(channel, slot, sha256);

        if (!eligible()) continue;
        imageWaits.composer.delete(channel);
        const input = await openRoomChatInput(roomContext, channel, eligible);

        if (!eligible()) break;
        if (!input) {
          deferUnresolvedComposer(channel, deferAutomaticImage);
          break;
        }
        const scanned = await native('scan');
        const composer = input.closest('[data-fes-audio-owner]');
        const owner = scanned.owners?.find(
          (candidate) =>
            candidate.id === composer?.getAttribute('data-fes-audio-owner') &&
            candidate.chatId === composer?.getAttribute('data-fes-audio-chat')
        );
        const current = () =>
          eligible() &&
          input.isConnected &&
          composer?.getAttribute('data-fes-audio-owner') === owner?.id &&
          composer?.getAttribute('data-fes-audio-chat') === owner?.chatId &&
          findAudioChatInput(roomContext.owner, channel) === input;

        if (!owner || !current()) {
          if (eligible()) deferUnresolvedComposer(channel, deferAutomaticImage);
          break;
        }
        const image = await rpc('fesChatImages', { op: 'image', sha256 });

        if (!current()) break;
        // A deleted image is skipped; a read failure waits for a later wake.
        if (!image.ok) {
          if (image.error === 'image_missing') continue;
          break;
        }
        const defer = (reason, cooldownMs) => {
          if (reason === 'composer') readyAudioChats.delete(owner.chatId);
          deferAutomaticImage(reason, cooldownMs, channel);
        };
        // A false result means the image waits for a later wake; keep the order.
        const admitted = await send(owner, null, {
          channel,
          image: { sha256, bytesBase64: image.bytesBase64 },
          current,
          defer,
        });

        if (!admitted || !currentRoomActive()) break;
        automaticImages.add(`${channel}:${sha256}`);
        markAutomatic(`${channel}:image-admitted`);
      }
    }
  }
  function syncAudioRuntime() {
    const room = roomId();
    const nextRoom = extensionEnabled && !pageHidden ? room : '';
    const changed = runtimeRoom !== nextRoom;

    if (changed) {
      runtimeRoom = nextRoom;
      scanGeneration += 1;
      playbackGeneration += 1;
      clearRoomAudio();
      syncAutomaticRoom(nextRoom);
    }

    if (suspended() || !nextRoom) {
      if (!roomObserving) return;
      scanGeneration += 1;
      playbackGeneration += 1;
      playbackQueue.length = 0;
      scanObserver?.disconnect();
      clearTimeout(scanTimer);
      clearTimeout(queueTimer);
      clearTimeout(cooldownTimer);
      roomObserving = false;
      scanTimer = queueTimer = cooldownTimer = null;
      void stop();

      return;
    }
    if (!initialized) return initializeAudioChat();
    if (roomObserving) {
      if (changed) schedule();

      return;
    }
    scanObserver.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['disabled', 'readonly', 'aria-busy', 'aria-selected'],
    });
    roomObserving = true;
    refreshLanguage();
    schedule();
  }

  function readSoundVolume(value) {
    const number = value === undefined ? DEFAULT_SOUND_VOLUME : Number(value);

    return Number.isFinite(number) ? Math.min(100, Math.max(0, number)) / 100 : 0.25;
  }

  function applySoundVolume(value) {
    soundVolume = readSoundVolume(value);
    for (const player of players) {
      if (player.audio instanceof HTMLMediaElement) player.audio.volume = soundVolume;
    }
  }

  function readAudioSettings() {
    if (!contextAvailable()) return;
    const keys = ['extensionEnabled', 'fesAudioAutoplay', 'extensionSoundVolume'];
    const changed = new Set();

    try {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local') return;
        for (const key of keys) {
          if (changes[key]) changed.add(key);
        }
        if (changes.fesAudioAutoplay) autoplay = changes.fesAudioAutoplay.newValue !== false;
        if (changes.extensionSoundVolume) applySoundVolume(changes.extensionSoundVolume.newValue);
        if (changes.extensionEnabled) {
          extensionEnabled = changes.extensionEnabled.newValue !== false;
          syncAudioRuntime();
        }
      });
      chrome.storage.local.get(keys, (settings) => {
        const error = chrome.runtime?.lastError;

        if (!contextAvailable()) return;
        if (error) {
          if (/extension context invalidated/i.test(error.message)) invalidateContext();

          return;
        }
        if (!changed.has('fesAudioAutoplay')) autoplay = settings.fesAudioAutoplay !== false;
        if (!changed.has('extensionSoundVolume')) applySoundVolume(settings.extensionSoundVolume);
        if (!changed.has('extensionEnabled'))
          extensionEnabled = settings.extensionEnabled !== false;
        syncAudioRuntime();
      });
    } catch (error) {
      if (!/extension context invalidated/i.test(String(error?.message || error))) throw error;
      invalidateContext();
    }
  }

  powerSaving?.subscribe(syncAudioRuntime);
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', readAudioSettings, { once: true });
  else readAudioSettings();
})();
