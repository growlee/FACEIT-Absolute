/* eslint jsdoc/require-jsdoc: off, camelcase: off -- Classic extension module and existing bridge protocol conventions. */
/* Personal sounds stay local unless explicitly submitted through the trusted popup. */
(() => {
  const DB_NAME = 'faceit-absolute-audio-v1';
  const API_ORIGIN = 'https://faceit-api.eelworg.ru';
  const SITE_ORIGIN = 'https://faceit.eelworg.ru';
  const MAX_SOURCE_BYTES = 1048576;
  const MAX_PNG_BYTES = 3 * 1024 * 1024;
  const WINDOW_MS = 30000;
  const CONFIRMATION_TTL_MS = 120000;
  const IMAGE_UNKNOWN_TTL_MS = 10 * 60000;
  const MAX_CONFIRMATIONS = 16;
  const AUTO_SEND_SETTINGS = { team: 'fesAudioAutoSendTeam', all: 'fesAudioAutoSendAll' };
  const AUDIO_SETTINGS = {
    autoplay: 'fesAudioAutoplay',
    autoSendTeam: AUTO_SEND_SETTINGS.team,
    autoSendAll: AUTO_SEND_SETTINGS.all,
  };
  let dbPromise;
  let preparation = Promise.resolve();
  let playbackClaims = Promise.resolve();

  function fail(code) {
    throw Object.assign(new Error(code), { code });
  }

  function openDatabase() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);

      request.onupgradeneeded = () => {
        request.result.createObjectStore('sounds', { keyPath: 'id' });
        request.result.createObjectStore('meta');
      };
      request.onsuccess = () => {
        request.result.onversionchange = () => {
          request.result.close();
          dbPromise = undefined;
        };
        resolve(request.result);
      };
      request.onerror = () => {
        dbPromise = undefined;
        reject(Object.assign(new Error('storage_failed'), { code: 'storage_failed' }));
      };
      request.onblocked = () => {
        dbPromise = undefined;
        reject(Object.assign(new Error('storage_failed'), { code: 'storage_failed' }));
      };
    });

    return dbPromise;
  }

  // All quota, selection and eviction decisions execute in one IDB transaction.
  async function transaction(change, receiptKey) {
    const database = await openDatabase();

    return new Promise((resolve, reject) => {
      const tx = database.transaction(['sounds', 'meta'], 'readwrite');
      const sounds = tx.objectStore('sounds');
      const meta = tx.objectStore('meta');
      const stateRequest = meta.get('state');
      const soundsRequest = sounds.getAll();
      const receiptRequest = receiptKey ? meta.get(receiptKey) : null;
      let ready = 0;
      let result;
      let error;
      const apply = () => {
        if (++ready !== (receiptRequest ? 3 : 2)) return;
        const state = stateRequest.result || {
          selectedId: null,
          sequence: 0,
          rate: null,
          seen: [],
        };

        try {
          result = change(state, soundsRequest.result, sounds, receiptRequest?.result, meta);
          meta.put(state, 'state');
        } catch (caught) {
          error = caught;
          tx.abort();
        }
      };

      stateRequest.onsuccess = apply;
      soundsRequest.onsuccess = apply;
      if (receiptRequest) receiptRequest.onsuccess = apply;
      tx.oncomplete = () => resolve(result);
      tx.onabort = tx.onerror = () =>
        reject(
          error?.code
            ? error
            : Object.assign(new Error('storage_failed'), { code: 'storage_failed' })
        );
    });
  }

  function toBase64(bytes) {
    let result = '';

    for (let start = 0; start < bytes.length; start += 8192) {
      result += String.fromCharCode(...bytes.subarray(start, start + 8192));
    }

    return btoa(result);
  }

  function fromBase64(value, limit = MAX_SOURCE_BYTES) {
    if (typeof value !== 'string' || value.length > 4 * Math.ceil(limit / 3))
      fail('audio_too_large');
    if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value))
      fail('audio_invalid');
    const raw = atob(value);

    if (!raw.length || raw.length > limit) fail('audio_too_large');

    return Uint8Array.from(raw, (character) => character.charCodeAt(0));
  }

  function publicItem(item, includeBytes = false) {
    if (!item) return null;
    const result = {
      id: item.id,
      name: item.name,
      duration: item.duration,
      mime: item.mime,
      codec: item.codec,
      sha256: item.sha256,
    };

    if (includeBytes) result.bytesBase64 = toBase64(item.bytes);

    return result;
  }

  async function notify(api, selectedId) {
    await api.storage.local.set({
      fesAudioLibraryRevision: crypto.randomUUID(),
      fesAudioSelectedId: selectedId,
    });
  }

  async function prepare(api, bytes, options) {
    const operation = preparation
      .catch(() => {})
      .then(async () => {
        if (globalThis.AudioContext || globalThis.webkitAudioContext) {
          return globalThis.FES_AUDIO_CODEC.prepare(bytes, options);
        }
        if (!api.offscreen) fail('audio_unavailable');
        const hostUrl = api.runtime.getURL('src/audio-host.html');
        const contexts = await api.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] });

        if (contexts.some((context) => context.documentUrl !== hostUrl)) fail('audio_unavailable');
        if (!contexts.length) {
          await api.offscreen.createDocument({
            url: 'src/audio-host.html',
            reasons: ['BLOBS'],
            justification:
              'Validate and prepare a user-selected local audio Blob for a PNG message.',
          });
        }
        try {
          const response = await api.runtime.sendMessage({
            type: 'fesAudioHostPrepare',
            bytesBase64: toBase64(bytes),
            ...options,
          });

          if (!response?.ok || !response.audio) fail(response?.error || 'audio_unavailable');

          return { ...response.audio, bytes: fromBase64(response.audio.bytesBase64) };
        } finally {
          await api.offscreen.closeDocument().catch(() => {});
        }
      });

    preparation = operation;

    return operation;
  }

  async function importSound(api, bytes, options) {
    const audio = await prepare(api, bytes, options);

    if (!/^[a-f0-9]{64}$/.test(audio.originalHash) || !/^[a-f0-9]{64}$/.test(audio.sha256))
      fail('audio_invalid');
    const selectedId = await transaction((state, items, sounds) => {
      const id = audio.originalHash;
      const item = {
        ...audio,
        id,
        originalBytes: bytes,
        name: String(audio.name || options.name || 'Audio').slice(0, 120),
        sequence: ++state.sequence,
      };

      delete item.bytesBase64;
      sounds.put(item);
      const others = items
        .filter((sound) => sound.id !== id)
        .sort((a, b) => b.sequence - a.sequence);

      for (const old of others.slice(4)) sounds.delete(old.id);
      state.selectedId = id;

      return id;
    });

    // The committed IDB state is authoritative even if this UI notification fails.
    await notify(api, selectedId).catch(() => {});

    return selectedId;
  }

  async function boundedFetch(url, limit, contentType, timeoutMs = 20000) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      // Redirects are rejected before contacting a new origin, including HTTPS downgrades.
      const response = await fetch(url, {
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        signal: controller.signal,
      });

      if (!response.ok || response.url !== url) fail('audio_unavailable');
      if (
        contentType &&
        !response.headers.get('content-type')?.toLowerCase().startsWith(contentType)
      )
        fail('audio_invalid');
      const declaredLength = Number(response.headers.get('content-length'));

      if (declaredLength > limit) fail('audio_too_large');
      const reader = response.body?.getReader();

      if (!reader) fail('audio_unavailable');
      const chunks = [];
      let length = 0;

      while (true) {
        const chunk = await reader.read();

        if (chunk.done) break;
        length += chunk.value.length;
        if (length > limit) {
          await reader.cancel();
          fail('audio_too_large');
        }
        chunks.push(chunk.value);
      }
      const bytes = new Uint8Array(length);
      let offset = 0;

      for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.length;
      }

      return bytes;
    } finally {
      clearTimeout(timeout);
    }
  }

  async function importCatalogSound(api, soundId) {
    if (typeof soundId !== 'string' || !/^[a-z0-9_-]{1,64}$/.test(soundId)) fail('invalid_request');
    const metadataUrl = `${API_ORIGIN}/extension/audio-library/${soundId}`;
    const metadataBytes = await boundedFetch(metadataUrl, 8192, 'application/json');
    let metadata;

    try {
      metadata = JSON.parse(new TextDecoder().decode(metadataBytes));
    } catch {
      fail('audio_invalid');
    }
    const fileUrl = `${metadataUrl}/file`;

    if (
      metadata.sound_id !== soundId ||
      metadata.file_url !== fileUrl ||
      !Number.isInteger(metadata.bytes) ||
      metadata.bytes <= 0 ||
      !Number.isFinite(metadata.duration) ||
      metadata.duration <= 0 ||
      !/^[a-f0-9]{64}$/.test(metadata.sha256) ||
      !['audio/wav', 'audio/mpeg'].includes(metadata.mime) ||
      typeof metadata.name_ru !== 'string' ||
      typeof metadata.name_en !== 'string'
    )
      fail('audio_invalid');
    if (metadata.bytes > MAX_SOURCE_BYTES) fail('audio_too_large');
    if (metadata.duration > 30) fail('audio_too_long');
    const bytes = await boundedFetch(fileUrl, MAX_SOURCE_BYTES);
    const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))]
      .map((value) => value.toString(16).padStart(2, '0'))
      .join('');

    if (bytes.length !== metadata.bytes || hash !== metadata.sha256) fail('audio_invalid');
    // The extension language in effect (stored choice, else the browser
    // default of src/shared/extension-language.js); sound names are ru or en.
    const extensionLanguage = globalThis.FES_EXTENSION_LANGUAGE;

    await extensionLanguage?.ready;
    const language =
      extensionLanguage?.getLanguage() ||
      (await api.storage.local.get('extensionLanguage')).extensionLanguage ||
      'en';

    return importSound(api, bytes, {
      name: language === 'ru' ? metadata.name_ru : metadata.name_en,
      mime: metadata.mime,
    });
  }

  function senderUrl(api, sender) {
    if (sender?.id !== api.runtime.id || (sender.frameId !== undefined && sender.frameId !== 0))
      return null;
    try {
      return new URL(sender.url || '');
    } catch {
      return null;
    }
  }

  function faceitTab(api, sender) {
    const documentUrl = senderUrl(api, sender);

    if (documentUrl?.origin !== 'https://www.faceit.com' || sender.frameId !== 0) return null;
    // sender.url stays at the content script's document-entry URL across SPA
    // navigation. The browser-provided top-level tab URL tracks the current room.
    // Require both origins; never accept a route supplied by the page/message.
    let url;

    try {
      url = new URL(sender.tab?.url || '');
    } catch {
      return null;
    }

    return url.origin === documentUrl.origin && Number.isInteger(sender.tab?.id)
      ? { url, tabId: sender.tab.id }
      : null;
  }

  function roomContext(api, sender) {
    const tab = faceitTab(api, sender);
    const match = tab?.url.pathname.match(
      /^\/(?:[a-z]{2}(?:-[a-z]{2,4})?\/)?cs2\/room\/([a-zA-Z0-9-]+)\/?$/
    );

    return match ? { roomId: match[1], tabId: tab.tabId } : null;
  }

  function isPopup(api, sender) {
    return senderUrl(api, sender)?.href === api.runtime.getURL('popup.html');
  }

  function validIdentity(value) {
    return typeof value === 'string' && /^[a-zA-Z0-9._:@/-]{1,180}$/.test(value);
  }

  function rateStatus(rate, now) {
    return rate?.start && now < rate.start + WINDOW_MS && rate.count >= 3
      ? rate.start + WINDOW_MS - now
      : 0;
  }

  async function reservation(message, context, api) {
    const autoChannel = message.autoChannel;
    // Lobby images are automatic only and are checked against the local image
    // store. They use their own send lock and rate window, so an unconfirmed
    // image never blocks sounds; room receipts still prevent any replay.
    const image = message.media === 'image';

    if (autoChannel !== undefined && !['team', 'all'].includes(autoChannel))
      fail('invalid_request');
    if (message.media !== undefined && !image) fail('invalid_request');
    if (image && message.op === 'reserve' && !autoChannel) fail('invalid_request');
    const images = image ? globalThis.FES_CHAT_IMAGES_BACKGROUND : null;

    if (image && !images) fail('invalid_request');
    const setting = AUTO_SEND_SETTINGS[autoChannel];
    // An image is sendable while its lobby item is on and still holds that image.
    const imageHashes = image && autoChannel ? await images.sendableHashes(api, autoChannel) : [];
    const autoEnabled = image
      ? imageHashes.length > 0
      : setting && (await api.storage.local.get(setting))[setting] === true;
    const receiptKey = setting
      ? `${image ? 'auto-image' : 'auto-send'}:${context.roomId}`
      : undefined;
    const receiptField = (sha) => (image ? `${autoChannel}:${sha}` : autoChannel);
    const available = (items, state, sha) =>
      image
        ? imageHashes.includes(sha)
        : items.some((item) => item.id === state.selectedId && item.sha256 === sha);

    return transaction((state, items, _sounds, autoReceipt, meta) => {
      const now = Date.now();

      const rateKey = image ? 'imageRate' : 'rate';

      state[rateKey] ||= { start: 0, count: 0, pending: null };
      const rate = state[rateKey];

      // An image dispatch whose message was never observed may expire: its room
      // receipt was consumed at dispatch, so the same image is never sent again.
      if (
        image &&
        rate.pending &&
        rate.pending.state !== 'reserved' &&
        now - rate.pending.createdAt > IMAGE_UNKNOWN_TTL_MS
      )
        rate.pending = null;
      const pending = rate.pending;

      // Keep committed confirmations across worker restarts and concurrent callers.
      rate.confirmations = (rate.confirmations || [])
        .filter((receipt) => now < receipt.confirmedAt + CONFIRMATION_TTL_MS)
        .slice(-MAX_CONFIRMATIONS);

      if (message.op === 'status') {
        const imagePending = state.imageRate?.pending;

        return {
          ok: true,
          cooldownMs: rateStatus(rate, now),
          confirmed: rate.confirmations.some(
            (receipt) =>
              receipt.token === message.token &&
              receipt.roomId === context.roomId &&
              receipt.chatId === message.chatId
          ),
          reservation:
            pending && pending.roomId === context.roomId && pending.chatId === message.chatId
              ? { ...pending }
              : null,
          ...(image
            ? {}
            : {
                imageReservation:
                  imagePending &&
                  imagePending.state !== 'reserved' &&
                  now - imagePending.createdAt <= IMAGE_UNKNOWN_TTL_MS &&
                  imagePending.roomId === context.roomId &&
                  imagePending.chatId === message.chatId
                    ? { ...imagePending }
                    : null,
              }),
        };
      }
      if (message.op === 'reserve') {
        if (
          message.roomId !== context.roomId ||
          !validIdentity(message.chatId) ||
          !/^[a-f0-9]{64}$/.test(message.sha256 || '') ||
          !Array.isArray(message.baselineIds) ||
          message.baselineIds.length > 1000 ||
          !message.baselineIds.every(validIdentity)
        )
          fail('invalid_request');
        if (autoChannel) {
          if (autoReceipt?.[receiptField(message.sha256)])
            return { ok: false, error: 'auto_already_dispatched' };
          if (!autoEnabled || !available(items, state, message.sha256))
            return { ok: false, error: 'auto_unavailable' };
        }
        // A reservation that never reached dispatch can expire safely. An unknown dispatch cannot.
        if (pending && pending.state === 'reserved' && now - pending.createdAt > 120000)
          rate.pending = null;
        if (rate.pending) return { ok: false, error: 'send_pending', cooldownMs: 0 };
        const cooldownMs = rateStatus(rate, now);

        if (cooldownMs) return { ok: false, error: 'audio_cooldown', cooldownMs };
        const token = crypto.randomUUID();

        rate.pending = {
          token,
          state: 'reserved',
          roomId: context.roomId,
          chatId: message.chatId,
          ownerTabId: context.tabId,
          createdAt: now,
          baselineIds: message.baselineIds,
          sha256: message.sha256,
          ...(autoChannel ? { autoChannel } : {}),
          ...(image ? { media: 'image' } : {}),
        };

        return { ok: true, token, cooldownMs: 0 };
      }
      if (message.op === 'settle' && message.outcome === 'confirmed') {
        if (
          !validIdentity(message.chatId) ||
          !validIdentity(message.messageId) ||
          (message.roomId !== undefined && message.roomId !== context.roomId)
        )
          fail('invalid_request');
        if (
          rate.confirmations.some(
            (receipt) =>
              receipt.token === message.token &&
              receipt.roomId === context.roomId &&
              receipt.chatId === message.chatId &&
              receipt.messageId === message.messageId
          )
        )
          return { ok: true, cooldownMs: rateStatus(rate, now) };
      }
      if (!pending || pending.token !== message.token || pending.roomId !== context.roomId)
        fail('invalid_request');
      if (message.op === 'cancelBeforeNative') {
        if (pending.ownerTabId !== context.tabId || pending.state === 'unknown')
          fail('invalid_request');
        rate.pending = null;

        return { ok: true, released: true };
      }
      if (message.op === 'dispatch') {
        if (
          pending.ownerTabId !== context.tabId ||
          pending.state !== 'reserved' ||
          pending.autoChannel !== autoChannel ||
          (pending.media === 'image') !== image
        )
          fail('invalid_request');
        if (autoChannel) {
          if (!autoEnabled || !available(items, state, pending.sha256))
            return { ok: false, error: 'auto_unavailable' };
          // Consume the room/channel before entering the native callback. A lost
          // dispatch response must never let another tab send it again.
          meta.put({ ...autoReceipt, [receiptField(pending.sha256)]: true }, receiptKey);
        }
        pending.state = 'dispatched';

        return { ok: true };
      }
      if (message.op !== 'settle' || !['confirmed', 'failed', 'unknown'].includes(message.outcome))
        fail('invalid_request');
      if (message.outcome === 'confirmed') {
        if (
          message.chatId !== pending.chatId ||
          pending.baselineIds.includes(message.messageId) ||
          pending.state === 'reserved'
        )
          fail('invalid_request');
        if (!rate.start || now >= rate.start + WINDOW_MS) {
          rate.start = now;
          rate.count = 0;
        }
        ++rate.count;
        rate.confirmations.push({
          token: pending.token,
          roomId: pending.roomId,
          chatId: pending.chatId,
          messageId: message.messageId,
          confirmedAt: now,
        });
        rate.confirmations = rate.confirmations.slice(-MAX_CONFIRMATIONS);
        rate.pending = null;
      } else if (message.outcome === 'failed') {
        if (pending.ownerTabId !== context.tabId) fail('invalid_request');
        // Caller may release only a known failed upload/send, never a timeout.
        rate.pending = null;
      } else {
        pending.state = 'unknown';
      }

      return { ok: true, cooldownMs: rateStatus(rate, now), released: !rate.pending };
    }, receiptKey);
  }

  async function playback(message, context, api) {
    if (
      message.roomId !== context.roomId ||
      !validIdentity(message.chatId) ||
      !validIdentity(message.messageId) ||
      !/^[a-zA-Z0-9-]{8,100}$/.test(message.claimId || '') ||
      typeof message.manual !== 'boolean'
    )
      fail('invalid_request');
    // Serialize the complete stop/ack/grant boundary, including its asynchronous step.
    const claim = playbackClaims.then(() => claimPlayback(message, context, api));

    playbackClaims = claim.catch(() => {});

    return claim;
  }

  async function claimPlayback(message, context, api) {
    const admission = await transaction((state) => {
      const now = Date.now();
      const key = `${context.roomId}|${message.chatId}|${message.messageId}`;

      state.seen ||= [];
      const previous = state.playback;

      if (!message.manual && state.seen.includes(key)) return { ok: true, play: false };
      if (!message.manual && previous?.expiresAt > now) {
        return {
          ok: true,
          play: false,
          busy: true,
          waitMs: previous.expiresAt - now,
          leaseId: previous.leaseId,
        };
      }

      // Seeking backward can outlast this scheduling deadline. Expiry alone
      // never proves that the previous tab has stopped its native media.
      return { previous: previous || null };
    });

    if (admission.ok) return admission;
    if (admission.previous) {
      let stopTimer;
      const stopped = await Promise.race([
        api.tabs
          .sendMessage(admission.previous.tabId, {
            type: 'fesAudioPlaybackStop',
            leaseId: admission.previous.leaseId,
            claimId: admission.previous.claimId,
          })
          .catch(() => null)
          .then(async (reply) => {
            if (
              reply?.ok === true &&
              reply.stopped === true &&
              reply.leaseId === admission.previous.leaseId
            )
              return reply;
            // A closed tab cannot keep playing. A missing receiver in an open
            // tab is uncertain and retains the lease rather than allowing echo.
            const tabs = await api.tabs.query({});

            return tabs.some((tab) => tab.id === admission.previous.tabId)
              ? reply
              : { ok: true, stopped: true, leaseId: admission.previous.leaseId };
          })
          .catch(() => null),
        new Promise((resolve) => {
          stopTimer = setTimeout(() => resolve(null), 5000);
        }),
      ]);

      clearTimeout(stopTimer);

      if (
        stopped?.ok !== true ||
        stopped.stopped !== true ||
        stopped.leaseId !== admission.previous.leaseId
      )
        return {
          ok: true,
          play: false,
          busy: true,
          waitMs: Math.max(250, admission.previous.expiresAt - Date.now()),
        };
    }

    return transaction((state) => {
      const now = Date.now();
      const key = `${context.roomId}|${message.chatId}|${message.messageId}`;

      // A release may clear the old lease while its stop acknowledgment is in flight.
      if (state.playback && state.playback.leaseId !== admission.previous?.leaseId)
        return {
          ok: true,
          play: false,
          busy: true,
          waitMs: Math.max(250, state.playback.expiresAt - now),
        };
      if (!state.seen.includes(key)) state.seen.push(key);
      state.seen = state.seen.slice(-4096);
      const leaseId = crypto.randomUUID();

      state.playback = {
        leaseId,
        claimId: message.claimId,
        tabId: context.tabId,
        expiresAt: now + 35000,
      };

      return { ok: true, play: true, leaseId };
    });
  }

  function audioSettings(settings) {
    return {
      autoplay: settings.fesAudioAutoplay !== false,
      autoSendTeam: settings.fesAudioAutoSendTeam === true,
      autoSendAll: settings.fesAudioAutoSendAll === true,
    };
  }

  async function library(message, api, sender, options) {
    const popup = isPopup(api, sender);

    if (!popup && !roomContext(api, sender)) fail('invalid_request');
    if (
      !['list', 'get', 'getSelected', 'import', 'select', 'delete', 'settings', 'submit'].includes(
        message.op
      )
    )
      fail('invalid_request');
    if (!popup && !['list', 'getSelected'].includes(message.op)) fail('invalid_request');
    if (message.op === 'submit') {
      if (
        Object.keys(message).sort().join(',') !== 'id,op,type' ||
        typeof message.id !== 'string' ||
        !/^[a-f0-9]{64}$/.test(message.id)
      )
        fail('invalid_request');
      if (typeof options.submitSound !== 'function') fail('audio_unavailable');
      const source = await transaction((_state, items) => {
        const item = items.find((sound) => sound.id === message.id);

        if (!item) fail('invalid_request');
        const bytes = item.originalBytes || item.bytes;

        if (!(bytes instanceof Uint8Array) || !bytes.length) fail('audio_invalid');
        if (bytes.length > MAX_SOURCE_BYTES) fail('audio_too_large');

        return { name: String(item.name || 'Audio').slice(0, 120), bytesBase64: toBase64(bytes) };
      });
      const response = await options.submitSound(source);

      if (
        response?.ok !== true ||
        !['pending', 'published', 'rejected'].includes(response.item?.status) ||
        typeof response.item.id !== 'string' ||
        !response.item.id ||
        typeof response.duplicate !== 'boolean'
      )
        fail('audio_submission_unknown');

      // Return only the receipt fields required by the popup, never account credentials.
      return {
        ok: true,
        item: { id: response.item.id, status: response.item.status },
        duplicate: response.duplicate,
      };
    }
    if (message.op === 'import')
      await importSound(api, fromBase64(message.bytesBase64), {
        name: message.name,
        mime: message.mime,
      });
    if (message.op === 'settings') {
      const fields = Object.keys(message).filter((key) => key !== 'type' && key !== 'op');

      if (
        !fields.length ||
        fields.some(
          (key) => !Object.hasOwn(AUDIO_SETTINGS, key) || typeof message[key] !== 'boolean'
        )
      )
        fail('invalid_request');
      const values = Object.fromEntries(fields.map((key) => [AUDIO_SETTINGS[key], message[key]]));
      const previous = await api.storage.local.get(Object.values(AUDIO_SETTINGS));

      await api.storage.local.set(values);

      return { ok: true, ...audioSettings({ ...previous, ...values }) };
    }
    const result = await transaction((state, items, sounds) => {
      if (message.op === 'select') {
        if (!items.some((item) => item.id === message.id)) fail('invalid_request');
        state.selectedId = message.id;
      } else if (message.op === 'delete') {
        if (!items.some((item) => item.id === message.id)) fail('invalid_request');
        sounds.delete(message.id);
        items = items.filter((item) => item.id !== message.id);
        if (state.selectedId === message.id) state.selectedId = null;
      }
      if (!items.some((item) => item.id === state.selectedId)) state.selectedId = null;
      if (message.op === 'get' || message.op === 'getSelected') {
        return {
          item: publicItem(
            items.find(
              (item) => item.id === (message.op === 'get' ? message.id : state.selectedId)
            ),
            true
          ),
        };
      }

      return {
        items: items.sort((a, b) => b.sequence - a.sequence).map((item) => publicItem(item)),
        selectedId: state.selectedId,
      };
    });

    if (message.op === 'select' || message.op === 'delete')
      await notify(api, result.selectedId).catch(() => {});
    const settings = await api.storage.local.get(Object.values(AUDIO_SETTINGS));

    return { ok: true, ...result, ...audioSettings(settings) };
  }

  function appearanceAsset(value) {
    if (typeof value !== 'string' || value.length > 2048) return '';
    try {
      const url = new URL(value);

      return [API_ORIGIN, 'https://faceit-cdn.eelworg.ru'].includes(url.origin) &&
        !url.username &&
        !url.password &&
        !url.hash
        ? url.href
        : '';
    } catch {
      return '';
    }
  }

  // Read the same public profile that supplies FACEIT's appearance. Do not use
  // the status/recovery operation: opening this page must not reconcile saves,
  // refresh authentication, or write extension settings.
  async function siteAppearance(api) {
    const keys = [
      'faceitAuthStatus',
      'faceitAuthFaceitPlayerId',
      'faceitAuthRevocationPending',
      'profileBackgroundMotionDisabled',
    ];
    const stored = await api.storage.local.get(keys);
    const playerId = stored.faceitAuthFaceitPlayerId;

    if (
      stored.faceitAuthStatus !== 'connected' ||
      stored.faceitAuthRevocationPending ||
      typeof playerId !== 'string' ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(playerId)
    )
      return null;
    const bytes = await boundedFetch(
      `${API_ORIGIN}/extension/profile-customizations/${playerId}`,
      65536,
      'application/json',
      5000
    );
    const profile = JSON.parse(new TextDecoder().decode(bytes)).customization;
    // Recheck identity after the asynchronous read so logout/account switching
    // cannot expose the previous account's appearance to a newly opened page.
    const current = await api.storage.local.get(keys);

    if (
      current.faceitAuthStatus !== 'connected' ||
      current.faceitAuthRevocationPending ||
      current.faceitAuthFaceitPlayerId !== playerId ||
      !profile ||
      profile.faceit_player_id !== playerId ||
      profile.profile_contract !== 'player_profile_customizations_v1' ||
      !['synced_profile', 'profile_library_apply'].includes(profile.source) ||
      profile.status !== 'active' ||
      (profile.state && profile.state !== 'active')
    )
      return null;
    const asset = appearanceAsset(profile.asset_url);

    if (!asset) return null;
    const settings =
      profile.settings && typeof profile.settings === 'object' ? profile.settings : {};
    const descriptor = profile.asset_descriptor || {};
    const poster = appearanceAsset(
      profile.render?.poster_url || profile.poster_url || descriptor.poster_url
    );
    const video =
      profile.render?.animated !== false &&
      (/\.mp4(?:$|[?])/i.test(asset) ||
        (asset !== poster && (descriptor.content_type || profile.content_type) === 'video/mp4'));
    const color = (value, fallback) =>
      /^#[a-f0-9]{6}$/i.test(value) ? value.toLowerCase() : fallback;
    const outlineColor = color(settings.profileBackgroundOutlineColor, '#d66f4d');
    const motionDisabled = current.profileBackgroundMotionDisabled === true;
    let background = { type: video ? 'video' : 'image', url: asset, ...(poster ? { poster } : {}) };

    if (video && motionDisabled) background = poster ? { type: 'image', url: poster } : null;

    return {
      background,
      surfaceColor: color(
        settings.profileBackgroundCardColor || settings.profileBackgroundPanelColor,
        '#131210'
      ),
      textColor: color(settings.profileBackgroundTextColor, '#f1ece6'),
      accentColor: outlineColor,
      outlineColor,
      tileOpacity:
        typeof settings.profileBackgroundCardOpacity === 'number' &&
        Number.isFinite(settings.profileBackgroundCardOpacity)
          ? Math.max(0, Math.min(1, settings.profileBackgroundCardOpacity))
          : 0.68,
    };
  }

  async function siteBridge(message, api, sender) {
    const url = senderUrl(api, sender);
    const request = message.payload;

    if (
      !sender.tab ||
      url?.origin !== SITE_ORIGIN ||
      url.pathname !== '/audio-library/' ||
      !request ||
      typeof request !== 'object' ||
      Array.isArray(request)
    )
      fail('invalid_request');
    const fields =
      request.op === 'audio_apply'
        ? ['bridge_version', 'op', 'request_id', 'sound_id']
        : ['bridge_version', 'op', 'request_id'];

    if (
      Object.keys(request).sort().join(',') !== fields.sort().join(',') ||
      request.bridge_version !== 1 ||
      !/^[a-zA-Z0-9._:-]{1,128}$/.test(request.request_id || '') ||
      !['audio_state', 'audio_apply'].includes(request.op)
    )
      fail('invalid_request');
    const response = { bridge_version: 1, request_id: request.request_id, op: request.op };

    if (request.op === 'audio_state') {
      const appearance = await siteAppearance(api).catch(() => null);

      return { ...response, ok: true, status: 'ok', data: { supported: true, appearance } };
    }
    try {
      await importCatalogSound(api, request.sound_id);

      return {
        ...response,
        ok: true,
        status: 'ok',
        data: { saved: true, sound_id: request.sound_id },
      };
    } catch (error) {
      return { ...response, ok: false, status: 'error', error: error.code || 'audio_unavailable' };
    }
  }

  function install(api, options = {}) {
    api.runtime.onMessage.addListener((message, sender, respond) => {
      if (
        !message ||
        ![
          'fesAudioLibrary',
          'fesAudioPopupOpen',
          'fesAudioImageFetch',
          'fesAudioSendReservation',
          'fesAudioPlaybackClaim',
          'fesAudioPlaybackRelease',
          'fesAudioSiteBridge',
        ].includes(message.type)
      )
        return false;
      const run = async () => {
        if (message.type === 'fesAudioLibrary') return library(message, api, sender, options);
        if (message.type === 'fesAudioSiteBridge') return siteBridge(message, api, sender);
        let context;

        if (message.type === 'fesAudioSendReservation' && message.op === 'cancelBeforeNative') {
          const tab = faceitTab(api, sender);

          if (!tab || !/^[a-zA-Z0-9-]+$/.test(message.roomId || '')) fail('invalid_request');

          context = { roomId: message.roomId, tabId: tab.tabId };
        } else if (message.type === 'fesAudioPlaybackRelease') {
          // The owned media is disposed after SPA navigation out of the room.
          // The exact lease and originating tab still fence the release below.
          context = faceitTab(api, sender);
        } else context = roomContext(api, sender);
        if (!context) fail('invalid_request');
        if (message.type === 'fesAudioSendReservation') {
          const result = await reservation(message, context, api);

          if (result.released) {
            void api.tabs
              .query({ url: 'https://www.faceit.com/*' })
              .then((tabs) =>
                Promise.allSettled(
                  tabs.map((tab) => api.tabs.sendMessage(tab.id, { type: 'fesAudioSendAvailable' }))
                )
              )
              .catch(() => {});
          }

          return result;
        }
        if (message.type === 'fesAudioPlaybackClaim') return playback(message, context, api);
        if (message.type === 'fesAudioPlaybackRelease') {
          const result = await transaction((state) => {
            if (
              state.playback?.leaseId === message.leaseId &&
              state.playback.tabId === context.tabId
            ) {
              state.playback = null;

              return { ok: true, released: true };
            }

            return { ok: true, released: false };
          });

          if (result.released) {
            const tabs = await api.tabs.query({ url: 'https://www.faceit.com/*' });

            await Promise.allSettled(
              tabs.map((tab) => api.tabs.sendMessage(tab.id, { type: 'fesAudioPlaybackAvailable' }))
            );
          }

          return result;
        }
        if (message.type === 'fesAudioPopupOpen') {
          await api.storage.local.set({ activePopupTab: 'general', fesAudioPopupFocus: true });
          await api.action.openPopup();

          return { ok: true };
        }
        let url;

        try {
          url = new URL(message.url);
        } catch {
          fail('invalid_request');
        }
        if (
          url.origin !== 'https://distribution.faceit-cdn.net' ||
          !/^\/images\/[a-zA-Z0-9_-]+\.png$/.test(url.pathname) ||
          url.search ||
          url.hash
        )
          fail('invalid_request');
        const bytes = await boundedFetch(url.href, MAX_PNG_BYTES, 'image/png');

        return { ok: true, bytesBase64: toBase64(bytes) };
      };

      run()
        .then(respond)
        .catch((error) =>
          respond({
            ok: false,
            error:
              error.code ||
              (message.type === 'fesAudioPopupOpen' ? 'popup_unavailable' : 'audio_unavailable'),
          })
        );

      return true;
    });
  }

  globalThis.FES_AUDIO_BACKGROUND = Object.freeze({ install, rateStatus, fromBase64, toBase64 });
})();
