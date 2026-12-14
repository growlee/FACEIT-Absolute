(() => {
  const FES_CONTENT_ALLOWED_BACKEND = 'https://faceit-api.eelworg.ru';

  const contentBackend = (() => {
    const allowedBackendPaths = [
      /^\/health$/,
      /^\/match\/[^/?#]+\/(?:map-stats|lobby-stats)\?(?:period|periods)=/,
      /^\/player\/[^/?#]+\/profile-stats\?periods=/,
      /^\/player\/[^/?#]+\/identity$/,
      /^\/extension\/player-index\?nicknames=[^&#]+$/,
      /^\/extension\/profile-customizations\/[^/?#]+$/,
      /^\/encounters\?me=[^&]+&target=[^&]+&pending=1$/,
    ];

    function isAllowedBackendPath(path) {
      return allowedBackendPaths.some((pattern) => pattern.test(path));
    }

    function fetchBackendJson(path, options = {}) {
      if (!isAllowedBackendPath(path)) {
        return Promise.reject(new Error('Unsupported backend path'));
      }

      return new Promise((resolve, reject) => {
        let retried = false;
        const send = () => {
          if (!chrome.runtime?.id) {
            reject(new Error('Extension context invalidated. Reload the FACEIT page.'));

            return;
          }
          try {
            chrome.runtime.sendMessage(
              { type: 'fesBackendGet', path, bypassCache: Boolean(options.bypassCache) },
              (response) => {
                const transportError = chrome.runtime.lastError?.message;

                if (transportError) {
                  // Only this read-only GET may be replayed after a worker/channel loss.
                  // HTTP failures and backend timeouts are authoritative responses.
                  if (
                    !retried &&
                    chrome.runtime.id &&
                    /message (?:channel|port) closed|receiving end does not exist/i.test(
                      transportError
                    )
                  ) {
                    retried = true;
                    send();

                    return;
                  }
                  reject(new Error(transportError));

                  return;
                }
                if (!response?.ok) {
                  const error = /** @type {Error & {statusCode?: number; transport?: boolean}} */ (
                    new Error(response?.error || 'Backend request failed')
                  );

                  error.statusCode = response?.statusCode;
                  error.transport = response?.transport === true;
                  reject(error);

                  return;
                }
                resolve(response.data);
              }
            );
          } catch (error) {
            reject(error);
          }
        };

        send();
      });
    }

    /**
     * @param {import('../../../types/demo-contracts.js').DemoSessionRequest} payload Profile identity hints; OAuth remains authoritative.
     * @returns {Promise<import('../../../types/demo-contracts.js').DemoSession>}
     */
    function createDemoUploadSession(payload = {}) {
      // U2: сессию выдаёт фон расширения с OAuth-заголовком — прямой POST
      // больше не проходит (сервер требует подписанную сессию игрока).
      return sendRuntimeMessage(
        { type: 'fesDemoUploadSessionCreate', payload },
        'Demo upload session failed'
      );
    }

    async function uploadDemoFile(payload = {}) {
      const sessionId = String(payload.uploadSessionId || '').trim();
      const token = String(payload.uploadSessionToken || '').trim();
      const fileName = String(payload.fileName || '').trim();
      const contentType = 'application/octet-stream';
      const bytes = payload.bytes;

      if (!sessionId || !token) throw new Error('Demo upload session is required');
      if (!(bytes instanceof ArrayBuffer) && !(bytes instanceof Blob)) {
        throw new Error('Demo upload bytes are required');
      }

      return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();

        xhr.open('POST', new URL('/demo-uploads', FES_CONTENT_ALLOWED_BACKEND).href);
        xhr.setRequestHeader('Accept', 'application/json');
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);
        xhr.setRequestHeader('Content-Type', contentType);
        xhr.setRequestHeader('X-Demo-File-Name', fileName);
        xhr.setRequestHeader('X-Demo-Upload-Session-Id', sessionId);
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable && typeof payload.onProgress === 'function') {
            payload.onProgress({ loaded: event.loaded, total: event.total });
          }
        };
        xhr.onload = () => {
          if (xhr.status < 200 || xhr.status >= 300) {
            reject(new Error(readDemoUploadXhrError(xhr)));

            return;
          }

          try {
            resolve(JSON.parse(xhr.responseText || '{}'));
          } catch {
            reject(new Error('demo_upload_failed'));
          }
        };
        xhr.onerror = () => reject(new Error('demo_upload_failed'));
        xhr.send(bytes);
      });
    }

    function readDemoUploadXhrError(xhr) {
      try {
        return (
          readDemoUploadError(JSON.parse(xhr.responseText || '{}')) ||
          xhr.statusText ||
          'demo_upload_failed'
        );
      } catch {
        return xhr.statusText || 'demo_upload_failed';
      }
    }

    function getDemoUploadStatus(payload = {}) {
      const cleanJobId = cleanDemoUploadHeader(payload.jobId);
      const sessionId = cleanDemoUploadHeader(payload.uploadSessionId);
      const token = cleanDemoUploadHeader(payload.uploadSessionToken);

      if (!cleanJobId || !sessionId || !token) {
        return Promise.reject(new Error('upload_session_required'));
      }

      return readContentBackendJson(
        new URL(`/demo-uploads/${encodeURIComponent(cleanJobId)}`, FES_CONTENT_ALLOWED_BACKEND),
        {
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
            'X-Demo-Upload-Session-Id': sessionId,
          },
        }
      );
    }

    function getBackendHealth() {
      return readContentBackendJson(new URL('/health', FES_CONTENT_ALLOWED_BACKEND));
    }

    async function readContentBackendJson(url, options = {}) {
      if (url.origin !== FES_CONTENT_ALLOWED_BACKEND) throw new Error('Blocked backend origin');
      const response = await fetch(url.href, options);
      const body = await readJsonBody(response);

      if (!response.ok) {
        throw new Error(readDemoUploadError(body) || `Backend API ${response.status}`);
      }

      return body;
    }

    async function readJsonBody(response) {
      try {
        return await response.json();
      } catch {
        return {};
      }
    }

    function readDemoUploadError(body) {
      return String(body?.failureClass || body?.error || '').trim();
    }

    function cleanDemoUploadHeader(value) {
      return String(value || '')
        .trim()
        .replace(/[\r\n]/g, '')
        .slice(0, 512);
    }

    /**
     * @template {import('../../../types/demo-contracts.js').ContentRuntimeMessage} M
     * @param {M} message Command with its matching payload.
     * @param {string} fallbackError Safe UI error.
     * @returns {Promise<import('../../../types/demo-contracts.js').ContentRuntimeResult<M>>}
     */
    function sendRuntimeMessage(message, fallbackError) {
      return new Promise((resolve, reject) => {
        /** @param {import('../../../types/demo-contracts.js').RuntimeReply<import('../../../types/demo-contracts.js').ContentRuntimeResult<M>> | undefined} response Background validates successful session JSON before replying. */
        function onResponse(response) {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message));

            return;
          }
          if (!response || response.ok !== true) {
            reject(
              new Error(response?.ok === false ? response.error || fallbackError : fallbackError)
            );

            return;
          }
          resolve(response.data);
        }
        chrome.runtime.sendMessage(message, onResponse);
      });
    }

    function mergeBackendProfileData(...items) {
      return items.reduce(
        (result, item) => ({
          ...result,
          player: {
            ...(result.player || {}),
            ...(item.player || {}),
          },
          periods: {
            ...(result.periods || {}),
            ...(item.periods || {}),
          },
        }),
        {}
      );
    }

    // Index-only nickname batch (server player-index.js): one request for up to 40
    // names. A hit carries the player ID, design flag and clan tag; `null` means the
    // player has neither. Unverified owners stay unknown (`undefined`) and are asked
    // again. The whole lookup resolves to `null` while the index is unavailable, so
    // callers keep their per-nickname path.
    const PLAYER_INDEX_BATCH = 40;
    const PLAYER_INDEX_TTL_MS = 60000;
    // Unverified owners: the server re-checks them in the background within seconds.
    const PLAYER_INDEX_UNVERIFIED_TTL_MS = 15000;
    const playerIndexEntries = new Map();
    let playerIndexUnavailableUntil = 0;

    function normalizePlayerIndexNickname(value) {
      const nickname = String(value || '')
        .trim()
        .toLowerCase();

      // The server rejects whitespace, control and format characters for the whole batch.
      return nickname.length <= 64 && /^[^\s\p{Cc}\p{Cf},&#%]+$/u.test(nickname) ? nickname : '';
    }

    function readPlayerIndexEntry(player) {
      const playerId = String(player?.player_id || '').toLowerCase();
      const tag = player?.clan_tag;

      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(playerId))
        return null;

      return {
        playerId,
        nickname: String(player.nickname || ''),
        customization: player.customization === true,
        clanTag:
          tag && typeof tag.text === 'string' && typeof tag.color === 'string'
            ? { text: tag.text, color: tag.color }
            : null,
      };
    }

    function requestPlayerIndex(keys, now, track) {
      const request = Promise.resolve(
        track(() =>
          fetchBackendJson(
            `/extension/player-index?nicknames=${keys.map(encodeURIComponent).join(',')}`
          )
        )
      ).then((data) => {
        if (!Array.isArray(data?.players) || !Array.isArray(data?.unverified))
          throw new Error('Invalid player index response');
        const found = new Map();

        for (const player of data.players) {
          const entry = readPlayerIndexEntry(player);
          const key = normalizePlayerIndexNickname(player?.nickname);

          // A malformed row is unknown, never a confirmed "no design".
          if (key) found.set(key, entry || undefined);
        }
        for (const key of data.unverified.map(normalizePlayerIndexNickname))
          if (key && !found.has(key)) found.set(key, undefined);

        return found;
      });

      request.catch((error) => {
        // 503 (not ready), 404 (older server) or 400: keep the old path for a while.
        playerIndexUnavailableUntil =
          Date.now() + ([400, 404, 503].includes(error?.statusCode) ? 300000 : 30000);
        for (const key of keys)
          if (playerIndexEntries.get(key)?.request === request) playerIndexEntries.delete(key);
      });
      for (const key of keys) {
        const value = request.then((found) => (found.has(key) ? found.get(key) : null));
        const entry = { expires: now + PLAYER_INDEX_TTL_MS, request, value };

        playerIndexEntries.delete(key);
        playerIndexEntries.set(key, entry);
        // Unknown owners are asked again shortly, not on every DOM-driven pass.
        value.then(
          (result) => {
            if (result === undefined && playerIndexEntries.get(key) === entry)
              entry.expires = Math.min(entry.expires, Date.now() + PLAYER_INDEX_UNVERIFIED_TTL_MS);
          },
          () => {}
        );
      }
      while (playerIndexEntries.size > 500)
        playerIndexEntries.delete(playerIndexEntries.keys().next().value);
    }

    /**
     * @param {string[]} nicknames FACEIT nicknames.
     * @param {(request: () => Promise<any>) => Promise<any>} [track] Wraps the network
     *   request (page diagnostics).
     * @returns {Promise<Map<string, object|null|undefined>|null>} Lower-case nickname →
     *   entry, `null` (no design/tag) or `undefined` (unverified); `null` if unavailable.
     */
    async function lookupPlayerIndex(nicknames, track = (request) => request()) {
      if (Date.now() < playerIndexUnavailableUntil) return null;
      const now = Date.now();
      const keys = [...new Set(nicknames.map(normalizePlayerIndexNickname).filter(Boolean))];
      const missing = keys.filter((key) => !(playerIndexEntries.get(key)?.expires > now));

      for (let start = 0; start < missing.length; start += PLAYER_INDEX_BATCH)
        requestPlayerIndex(missing.slice(start, start + PLAYER_INDEX_BATCH), now, track);
      try {
        const values = await Promise.all(keys.map((key) => playerIndexEntries.get(key)?.value));

        return new Map(keys.map((key, index) => [key, values[index]]));
      } catch {
        return null;
      }
    }

    function forgetPlayerIndex() {
      playerIndexEntries.clear();
    }

    return Object.freeze({
      lookupPlayerIndex,
      forgetPlayerIndex,
      fetchBackendJson,
      getBackendHealth,
      createDemoUploadSession,
      uploadDemoFile,
      getDemoUploadStatus,
      mergeBackendProfileData,
    });
  })();

  const faceitAbsoluteNamespace = (globalThis.FACEIT_ABSOLUTE ||= {});

  faceitAbsoluteNamespace.registerModule('backend', contentBackend);
})();
