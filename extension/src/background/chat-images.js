/* eslint jsdoc/require-jsdoc: off -- Classic extension module, mirrors audio-library.js. */
/* Lobby chat images stay on this computer. Only the FACEIT room chat receives them. */
/* One image per lobby item: the team and all chat messages and each map position. */
(() => {
  const DB_NAME = 'faceit-absolute-chat-images-v1';
  // The native chat transport refuses base64 payloads above 4,000,000 characters.
  const MAX_PNG_BYTES = 2_900_000;
  const MAX_SIDE = 4096;
  const REVISION_KEY = 'fesChatImagesRevision';
  // Non-secret slot list so the room coordinator knows whether to ask at all.
  const SLOTS_KEY = 'fesChatImageSlots';
  const ITEM_SETTINGS = [
    'autoTeamChatMessageEnabled',
    'autoAllChatMessageEnabled',
    'mapChatMessages',
  ];
  // Popup previews are 28 px; twice that stays sharp on high-density screens.
  const PREVIEW_SIDE = 56;
  let dbPromise;
  /** @type {Map<string, Promise<Uint8Array>>} Preview bytes by image hash. */
  const previews = new Map();
  /** @type {Promise<Array<{id: string, sha256: string}>> | null} */
  let metaCache = null;

  function fail(code) {
    throw Object.assign(new Error(code), { code });
  }

  function openDatabase() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      const failed = () => {
        dbPromise = undefined;
        reject(Object.assign(new Error('storage_failed'), { code: 'storage_failed' }));
      };

      request.onupgradeneeded = () => {
        request.result.createObjectStore('images', { keyPath: 'id' });
      };
      request.onsuccess = () => {
        request.result.onversionchange = () => {
          request.result.close();
          dbPromise = undefined;
        };
        resolve(request.result);
      };
      request.onerror = failed;
      request.onblocked = failed;
    });

    return dbPromise;
  }

  async function withStore(mode, change) {
    const database = await openDatabase();

    return new Promise((resolve, reject) => {
      const tx = database.transaction('images', mode);
      const store = tx.objectStore('images');
      const all = store.getAll();
      let result;
      let error;

      all.onsuccess = () => {
        try {
          result = change(all.result, store);
        } catch (caught) {
          error = caught;
          tx.abort();
        }
      };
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

  function fromBase64(value) {
    if (typeof value !== 'string' || value.length > 4 * Math.ceil(MAX_PNG_BYTES / 3))
      fail('image_too_large');
    if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value))
      fail('image_invalid');
    const raw = atob(value);

    if (!raw.length) fail('image_invalid');
    if (raw.length > MAX_PNG_BYTES) fail('image_too_large');

    return Uint8Array.from(raw, (character) => character.charCodeAt(0));
  }

  // Accept only a real PNG: signature, then an IHDR chunk with bounded dimensions.
  function pngSize(bytes) {
    const signature = [137, 80, 78, 71, 13, 10, 26, 10];

    if (bytes.length < 33 || signature.some((byte, index) => bytes[index] !== byte))
      fail('image_invalid');
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

    if (view.getUint32(8) !== 13 || String.fromCharCode(...bytes.subarray(12, 16)) !== 'IHDR')
      fail('image_invalid');
    const width = view.getUint32(16);
    const height = view.getUint32(20);

    if (!width || !height || width > MAX_SIDE || height > MAX_SIDE) fail('image_invalid');

    return { width, height };
  }

  async function sha256(bytes) {
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));

    return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
  }

  function cleanName(value) {
    // Drop control characters from the stored file name.
    const name = Array.from(String(value || ''))
      .filter((character) => character.charCodeAt(0) > 31 && character.charCodeAt(0) !== 127)
      .join('')
      .trim()
      .slice(0, 80);

    return name || 'image.png';
  }

  function validSlot(slot) {
    return (
      typeof slot === 'string' &&
      (slot === 'team' || slot === 'all' || /^map:[a-z0-9]{2,20}$/.test(slot))
    );
  }

  // Map position images go to the team chat with the map message.
  function slotChannel(slot) {
    return slot === 'all' ? 'all' : 'team';
  }

  function publicItem(item) {
    return {
      slot: item.id,
      name: item.name,
      width: item.width,
      height: item.height,
      bytes: item.bytes.length,
      sha256: item.sha256,
    };
  }

  // A small PNG for the popup instead of the stored image (up to 2.9 MB each).
  // Without canvas support the stored image itself is the preview.
  async function scaledPreview(bytes) {
    if (typeof OffscreenCanvas !== 'function' || typeof createImageBitmap !== 'function')
      return bytes;
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));

    try {
      const scale = Math.min(1, PREVIEW_SIDE / Math.max(bitmap.width, bitmap.height));

      if (scale === 1) return bytes;
      const canvas = new OffscreenCanvas(
        Math.max(1, Math.round(bitmap.width * scale)),
        Math.max(1, Math.round(bitmap.height * scale))
      );

      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);

      return new Uint8Array(
        await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer()
      );
    } finally {
      bitmap.close();
    }
  }

  function previewOf(item) {
    if (!previews.has(item.sha256))
      previews.set(
        item.sha256,
        scaledPreview(item.bytes).catch(() => item.bytes)
      );

    return previews.get(item.sha256);
  }

  async function listItems() {
    const items = await rows();
    const kept = new Set(items.map((item) => item.sha256));

    for (const hash of previews.keys()) if (!kept.has(hash)) previews.delete(hash);

    return Promise.all(
      items.map(async (item) => ({
        ...publicItem(item),
        previewBase64: toBase64(await previewOf(item)),
      }))
    );
  }

  async function rows() {
    return withStore('readonly', (items) => items.filter((item) => validSlot(item.id)));
  }

  // Slot and hash of every stored image, without bytes; refreshed after writes.
  // The first read of a worker also drops rows of an older layout.
  function meta() {
    metaCache ||= withStore('readwrite', (items, store) => {
      const valid = [];

      for (const item of items) {
        if (validSlot(item.id)) valid.push({ id: item.id, sha256: item.sha256 });
        else store.delete(item.id);
      }

      return valid;
    }).catch((error) => {
      metaCache = null;
      throw error;
    });

    return metaCache;
  }

  async function readOne(id) {
    const database = await openDatabase();

    return new Promise((resolve, reject) => {
      const request = database.transaction('images', 'readonly').objectStore('images').get(id);

      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () =>
        reject(Object.assign(new Error('storage_failed'), { code: 'storage_failed' }));
    });
  }

  async function notify(api) {
    metaCache = null;
    const slots = (await meta()).map((item) => item.id).sort();

    await api.storage.local.set({ [REVISION_KEY]: Date.now(), [SLOTS_KEY]: slots });
  }

  // Images of items whose own switch is on; the item switch is the only control.
  async function enabledRows(api) {
    const settings = await api.storage.local.get(ITEM_SETTINGS);
    const maps =
      settings.mapChatMessages && typeof settings.mapChatMessages === 'object'
        ? settings.mapChatMessages
        : {};
    const enabled = (slot) => {
      if (slot === 'team') return settings.autoTeamChatMessageEnabled === true;
      if (slot === 'all') return settings.autoAllChatMessageEnabled === true;

      return maps[slot.slice(4)]?.enabled === true;
    };

    return (await meta()).filter((item) => enabled(item.id));
  }

  async function sendableHashes(api, channel) {
    return (await enabledRows(api))
      .filter((item) => slotChannel(item.id) === channel)
      .map((item) => item.sha256);
  }

  async function set(api, message) {
    if (!validSlot(message.slot)) fail('invalid_request');
    const bytes = fromBase64(message.bytesBase64);
    const { width, height } = pngSize(bytes);
    const item = {
      id: message.slot,
      name: cleanName(message.name),
      bytes,
      sha256: await sha256(bytes),
      width,
      height,
      createdAt: Date.now(),
    };

    await withStore('readwrite', (_items, store) => store.put(item));
    metaCache = null;
    await notify(api);

    return publicItem(item);
  }

  async function remove(api, slot) {
    if (!validSlot(slot)) fail('invalid_request');
    await withStore('readwrite', (items, store) => {
      if (!items.some((item) => item.id === slot)) fail('image_missing');
      store.delete(slot);
    });
    metaCache = null;
    await notify(api);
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

  function isPopup(api, sender) {
    return senderUrl(api, sender)?.href === api.runtime.getURL('popup.html');
  }

  // Only a top-level FACEIT match room may read the image bytes.
  function isRoomTab(api, sender) {
    const documentUrl = senderUrl(api, sender);

    if (documentUrl?.origin !== 'https://www.faceit.com' || sender.frameId !== 0) return false;
    try {
      const url = new URL(sender.tab?.url || '');

      return (
        url.origin === documentUrl.origin &&
        /^\/(?:[a-z]{2}(?:-[a-z]{2,4})?\/)?cs2\/room\/[a-zA-Z0-9-]+\/?$/.test(url.pathname)
      );
    } catch {
      return false;
    }
  }

  async function handle(message, api, sender) {
    if (message.op === 'auto' || message.op === 'image') {
      if (!isRoomTab(api, sender)) fail('invalid_request');
      const enabled = await enabledRows(api);

      if (message.op === 'auto')
        return {
          ok: true,
          items: enabled.map((item) => ({ slot: item.id, sha256: item.sha256 })),
        };
      if (typeof message.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(message.sha256))
        fail('invalid_request');
      const entry = enabled.find((candidate) => candidate.sha256 === message.sha256);
      const item = entry && (await readOne(entry.id));

      if (!item || item.sha256 !== message.sha256) fail('image_missing');

      return { ok: true, sha256: item.sha256, bytesBase64: toBase64(item.bytes) };
    }
    if (!isPopup(api, sender)) fail('invalid_request');
    if (message.op === 'list') return { ok: true, items: await listItems() };
    if (message.op === 'set') return { ok: true, item: await set(api, message) };
    if (message.op === 'delete') {
      await remove(api, message.slot);

      return { ok: true };
    }
    fail('invalid_request');
  }

  function install(api) {
    api.runtime.onMessage.addListener((message, sender, respond) => {
      if (message?.type !== 'fesChatImages') return false;
      handle(message, api, sender)
        .then(respond)
        .catch((error) => respond({ ok: false, error: error.code || 'image_unavailable' }));

      return true;
    });
  }

  globalThis.FES_CHAT_IMAGES_BACKGROUND = Object.freeze({
    install,
    sendableHashes,
    pngSize,
    validSlot,
    limits: { bytes: MAX_PNG_BYTES, side: MAX_SIDE },
  });
})();
