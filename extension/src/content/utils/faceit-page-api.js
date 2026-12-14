(() => {
  const namespace = (globalThis.FACEIT_ABSOLUTE ||= {});

  if (namespace.faceitPageApi) return;

  const DEFAULT_TIMEOUT_MS = 10000;
  const MAX_MATCHES = 8;
  /** @type {{ at: number, value: any } | null} */
  let cachedSession = null;
  /** @type {Promise<any> | null} */
  let sessionInFlight = null;
  /** @type {Map<string, { at: number, value: any }>} */
  const cachedMatches = new Map();
  /** @type {Map<string, Promise<any>>} */
  const matchInFlight = new Map();

  async function fetchSameOriginJson(
    path,
    { timeoutMs = DEFAULT_TIMEOUT_MS, noStore = false } = {}
  ) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(path, {
        credentials: 'same-origin',
        ...(noStore ? { cache: 'no-store' } : {}),
        signal: controller.signal,
      });

      if (!response.ok) {
        const error = /** @type {Error & { status?: number }} */ (
          new Error(`faceit_page_api_${response.status}`)
        );

        error.status = response.status;
        throw error;
      }
      const body = await response.json();

      return body && Object.hasOwn(body, 'payload') ? body.payload : body;
    } finally {
      clearTimeout(timeout);
    }
  }

  function rememberMatch(roomId, value) {
    if (!roomId || !value || typeof value !== 'object') return;
    cachedMatches.delete(roomId);
    cachedMatches.set(roomId, { at: Date.now(), value });
    while (cachedMatches.size > MAX_MATCHES) {
      cachedMatches.delete(cachedMatches.keys().next().value);
    }
  }

  function publishSession(session) {
    if (!session || typeof session !== 'object') return;
    cachedSession = { at: Date.now(), value: session };
  }

  function publishMatch(roomId, detail) {
    const id = String(roomId || '').trim();

    if (id && detail && typeof detail === 'object') rememberMatch(id, detail);
  }

  function getCachedMatch(roomId) {
    const id = String(roomId || '').trim();

    return id ? (cachedMatches.get(id)?.value ?? null) : null;
  }

  /**
   * Reads the signed-in FACEIT session with short TTL and in-flight deduplication
   * for display modules. Safety-critical callers must keep `no-store` reads.
   *
   * @param {{ maxAgeMs?: number, timeoutMs?: number }} [options] Cache age and request timeout.
   * @returns {Promise<any>} Session payload.
   */
  function readSession(options = {}) {
    const maxAgeMs = Number.isFinite(options.maxAgeMs) ? Math.max(0, options.maxAgeMs) : 15000;
    const timeoutMs = Number.isFinite(options.timeoutMs) ? options.timeoutMs : DEFAULT_TIMEOUT_MS;

    if (maxAgeMs > 0 && cachedSession && Date.now() - cachedSession.at < maxAgeMs) {
      return Promise.resolve(cachedSession.value);
    }
    if (maxAgeMs > 0 && sessionInFlight) return sessionInFlight;

    const request = fetchSameOriginJson('/api/users/v1/sessions/me', {
      timeoutMs,
      noStore: maxAgeMs === 0,
    })
      .then((session) => {
        if (session && typeof session === 'object') {
          cachedSession = { at: Date.now(), value: session };
        }

        return session;
      })
      .catch((error) => {
        if (error?.status === 401) cachedSession = null;
        throw error;
      })
      .finally(() => {
        if (sessionInFlight === request) sessionInFlight = null;
      });

    if (maxAgeMs > 0) sessionInFlight = request;

    return request;
  }

  /**
   * Reads `/api/match/v4/match/{roomId}` with short TTL and in-flight deduplication
   * for display modules (room-forecast, player-insights).
   *
   * @param {string} roomId FACEIT match id.
   * @param {{ maxAgeMs?: number, timeoutMs?: number }} [options] Cache age and request timeout.
   * @returns {Promise<any>} Session payload.
   */
  function readMatch(roomId, options = {}) {
    const id = String(roomId || '').trim();

    if (!id) return Promise.reject(new Error('invalid_match_id'));
    const maxAgeMs = Number.isFinite(options.maxAgeMs) ? Math.max(0, options.maxAgeMs) : 10000;
    const timeoutMs = Number.isFinite(options.timeoutMs) ? options.timeoutMs : DEFAULT_TIMEOUT_MS;
    const cached = cachedMatches.get(id);

    if (maxAgeMs > 0 && cached && Date.now() - cached.at < maxAgeMs) {
      return Promise.resolve(cached.value);
    }
    if (maxAgeMs > 0 && matchInFlight.has(id)) return matchInFlight.get(id);

    const request = fetchSameOriginJson(`/api/match/v4/match/${encodeURIComponent(id)}`, {
      timeoutMs,
      noStore: maxAgeMs === 0,
    })
      .then((detail) => {
        rememberMatch(id, detail);

        return detail;
      })
      .finally(() => {
        if (matchInFlight.get(id) === request) matchInFlight.delete(id);
      });

    if (maxAgeMs > 0) matchInFlight.set(id, request);

    return request;
  }

  namespace.registerModule(
    'faceitPageApi',
    Object.freeze({
      readSession,
      readMatch,
      getCachedMatch,
      publishSession,
      publishMatch,
    })
  );
})();
