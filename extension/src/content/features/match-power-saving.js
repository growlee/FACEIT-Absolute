(() => {
  const namespace = globalThis.FACEIT_ABSOLUTE;
  const policy = /** @type {any} */ (globalThis).FES_MATCH_POWER_SAVING;
  const listeners = new Set();
  const settings = {};
  let current = policy.view(null, settings);
  let pollTimer = null;
  let expiryTimer = null;
  let pending = null;
  let generation = 0;
  let disposed = false;
  let contextInvalidated = false;
  const enabled = () =>
    !contextInvalidated &&
    !disposed &&
    settings['extensionEnabled'] !== false &&
    policy.mode(settings[policy.KEY]) !== 'off';

  function apply(value) {
    if (contextInvalidated) return;
    if (!api.runtime?.id) {
      invalidateContext();

      return;
    }
    if (!value || !['unknown', 'idle', 'in-match'].includes(value.state)) return;
    const expired = !Number.isFinite(value.expiresAt) || value.expiresAt <= Date.now();
    const active = enabled() && value.state === 'in-match' && !expired;
    const next = {
      ...value,
      mode: policy.mode(settings[policy.KEY]),
      active,
      suspended: active && settings[policy.KEY] === 'pause',
    };

    if (expired || !enabled()) {
      next.state = 'unknown';
      next.active = false;
      next.suspended = false;
      next.expiresAt = 0;
    }
    const changed =
      current.active !== next.active ||
      current.suspended !== next.suspended ||
      current.mode !== next.mode;

    current = next;
    document.documentElement?.classList.toggle('fes-match-power-saving', active);
    clearTimeout(expiryTimer);
    expiryTimer = active
      ? setTimeout(() => apply(current), Math.max(1, value.expiresAt - Date.now()))
      : null;
    if (changed)
      for (const listener of listeners) {
        try {
          listener(current);
        } catch {
          /* Isolate feature cleanup failures. */
        }
      }
  }

  namespace.registerModule(
    'matchPowerSaving',
    Object.freeze({
      isActive: () => current.active,
      isSuspended: () => current.suspended,
      getState: () => ({ ...current }),
      subscribe(listener) {
        listeners.add(listener);

        return () => listeners.delete(listener);
      },
    })
  );
  if (globalThis.FACEIT_ABSOLUTE_PRELOAD_CHECK) return;
  const api = /** @type {typeof chrome} */ (/** @type {any} */ (globalThis).browser || chrome);

  async function readJson(path, signal) {
    const response = await fetch(path, { credentials: 'same-origin', cache: 'no-store', signal });

    if (!response.ok) {
      const error = new Error('match_lookup_unavailable');

      error['status'] = response.status;
      error['sessionLookup'] = path === '/api/users/v1/sessions/me';
      throw error;
    }

    return (await response.json())?.payload;
  }

  async function observe() {
    if (!enabled()) return { state: 'unknown' };
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 14000);
    let accountId = '';

    try {
      const session = await readJson('/api/users/v1/sessions/me', controller.signal);

      namespace.faceitPageApi?.publishSession?.(session);
      accountId = policy.isPlayerId(session?.id) ? session.id : '';
      if (!accountId) return { state: 'no-session' };
      const grouped = await readJson(
        `/api/match/v1/matches/groupByState?userId=${encodeURIComponent(accountId)}`,
        controller.signal
      );
      const matches = policy.candidates(grouped);

      if (!matches) return { state: 'unknown', accountId };
      let uncertain = false;

      for (const match of matches) {
        const detail = await readJson(
          `/api/match/v4/match/${encodeURIComponent(match.id)}`,
          controller.signal
        );

        namespace.faceitPageApi?.publishMatch?.(match.id, detail);
        const state = policy.ownMatch(detail, accountId, match.id);

        if (state === 'in-match') {
          // A sign-out/account switch during the lookup must not pause the new session.
          const latest = await readJson('/api/users/v1/sessions/me', controller.signal);

          if (!policy.isPlayerId(latest?.id)) return { state: 'no-session' };
          if (latest?.id !== accountId) return { state: 'unknown', accountId: latest?.id };

          return { state, accountId, matchId: match.id };
        }
        uncertain ||= state === 'unknown';
      }

      return { state: uncertain ? 'unknown' : 'idle', accountId };
    } catch (error) {
      if (error.sessionLookup && error.status === 401) return { state: 'signed-out' };

      return { state: 'unknown', accountId };
    } finally {
      clearTimeout(timeout);
    }
  }

  function schedule() {
    clearTimeout(pollTimer);
    pollTimer = enabled()
      ? setTimeout(() => void refresh(false), document.hidden ? 45000 : policy.REFRESH_MS)
      : null;
  }

  async function refresh(force) {
    if (!enabled() || pending) return;
    const started = generation;

    try {
      if (!api.runtime?.id) {
        invalidateContext();

        return;
      }
      pending = api.runtime.sendMessage({ type: 'fesMatchPowerSavingRefresh', force });
      const value = await pending;

      if (started === generation) apply(value);
    } catch (error) {
      if (/extension context invalidated/i.test(String(error?.message || error)))
        invalidateContext();
      else apply(current);
    } finally {
      pending = null;
      schedule();
    }
  }

  function invalidateContext() {
    contextInvalidated = true;
    clearTimeout(pollTimer);
    clearTimeout(expiryTimer);
    // Do not resume other stale features when an extension reload ends this controller.
  }

  api.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (sender.id !== api.runtime.id || sender.tab) return false;
    if (message?.type === 'fesMatchPowerSavingState') {
      apply(message.state);

      return false;
    }
    if (message?.type === 'fesMatchPowerSavingObserve') {
      observe().then(sendResponse);

      return true;
    }

    return false;
  });
  api.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || (!changes[policy.KEY] && !changes.extensionEnabled)) return;
    generation++;
    if (changes[policy.KEY]) settings[policy.KEY] = changes[policy.KEY].newValue;
    if (changes.extensionEnabled) settings['extensionEnabled'] = changes.extensionEnabled.newValue;
    apply(current);
    schedule();
    // The worker receives the same storage event; let its policy update settle first.
    if (enabled())
      void api.runtime
        .sendMessage({ type: 'fesMatchPowerSavingGetState' })
        .then((value) => {
          apply(value);

          return refresh(true);
        })
        .catch(() => {});
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      apply(current);
      void refresh(true);
    }
  });
  globalThis.addEventListener('pageshow', () => {
    disposed = false;
    apply(current);
    void refresh(true);
  });
  globalThis.addEventListener('pagehide', () => {
    disposed = true;
    clearTimeout(pollTimer);
    clearTimeout(expiryTimer);
  });
  void api.storage.local
    .get([policy.KEY, 'extensionEnabled'])
    .then(async (value) => {
      for (const key of [policy.KEY, 'extensionEnabled']) {
        if (!Object.hasOwn(settings, key)) settings[key] = value[key];
      }
      apply(await api.runtime.sendMessage({ type: 'fesMatchPowerSavingGetState' }));
      await refresh(true);
    })
    .catch(() => {
      schedule();
    });
})();
