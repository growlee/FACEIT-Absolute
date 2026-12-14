(() => {
  const day = 86400000;
  const stateKey = 'fesAutomaticErrorsV1';

  function createWorker({
    storage,
    snapshot,
    fetch: transport,
    endpoint,
    now = Date.now,
    randomUUID = () => crypto.randomUUID(),
    browser = {},
    timeoutMs = 8000,
    setTimer = setTimeout,
    clearTimer = clearTimeout,
    // Browser-level consent (Firefox AMO technicalAndInteraction); other builds allow by default.
    consent = async () => true,
  }) {
    const helper = globalThis.FES_BACKGROUND_DIAGNOSTICS;
    let chain = Promise.resolve();
    const seen = new Map();
    let overflowUntil = 0;
    let senderActive = false;

    function receive(event) {
      if (
        !event ||
        !helper.automaticCodes.has(event.code) ||
        !helper.automaticModules.has(event.module)
      )
        return Promise.resolve(false);
      // Validate untrusted producers before retaining or queuing anything.
      const candidate = helper.projectAutomaticReport({
        ...event,
        schema: 1,
        report_id: '00000000-0000-4000-8000-000000000001',
        worker_version: helper.version,
        worker_build: helper.build,
        browser,
        settings: {},
        logs: [],
        coverage: {},
      });

      if (!candidate) return Promise.resolve(false);
      const time = now();
      const key = candidate.signature;
      const previous = seen.get(key);

      if (previous && time - previous.first_seen < day) {
        previous.occurrences = Math.min(1000000, previous.occurrences + 1);
        previous.last_seen = time;

        return Promise.resolve(false);
      }
      if (!previous && seen.size >= 10) {
        if (time < overflowUntil) return Promise.resolve(false);
        for (const [oldKey, group] of seen) if (time - group.first_seen >= day) seen.delete(oldKey);
        if (seen.size >= 10) {
          overflowUntil = time + day;

          return Promise.resolve(false);
        }
      }
      const local = { first_seen: time, last_seen: time, occurrences: candidate.occurrences };

      seen.set(key, local);
      const operation = chain
        .catch(() => {})
        .then(async () => {
          const stored = await storage.get([
            stateKey,
            'autoErrorReportsEnabled',
            'fesReferralInstallV1',
            ...helper.automaticSettings,
          ]);

          if (
            !helper.isAutomaticReportingEnabled(stored.autoErrorReportsEnabled) ||
            !(await consent())
          ) {
            seen.delete(key);

            return false;
          }
          const identity = stored.fesReferralInstallV1;

          if (
            !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
              identity?.instance_id || ''
            ) ||
            !/^[0-9a-f]{64}$/i.test(identity?.instance_key || '')
          )
            return false;
          const current = now();
          const raw = stored[stateKey] || {};
          const attempts = (Array.isArray(raw.attempts) ? raw.attempts : [])
            .filter(
              (attempt) =>
                Number.isSafeInteger(attempt.at) &&
                attempt.at > current - day &&
                typeof attempt.signature === 'string'
            )
            .slice(-5);

          if (
            attempts.length >= 5 ||
            attempts.some((attempt) => attempt.signature === key) ||
            (Number.isSafeInteger(raw.blocked_until) && raw.blocked_until > current)
          )
            return false;
          const groups = (Array.isArray(raw.groups) ? raw.groups : [])
            .filter(
              (group) =>
                typeof group.signature === 'string' &&
                Number.isSafeInteger(group.last_seen) &&
                group.last_seen > current - day &&
                group.signature !== key
            )
            .slice(-9);

          groups.push({ signature: key, ...local });
          attempts.push({ signature: key, at: current });
          const state = {
            schema: 1,
            groups,
            attempts,
            blocked_until: Number.isSafeInteger(raw.blocked_until) ? raw.blocked_until : 0,
          };

          // Durable admission precedes context and transport, including unknown outcomes.
          await storage.set({ [stateKey]: state });
          const context = await snapshot();
          const report = helper.projectAutomaticReport({
            ...candidate,
            report_id: randomUUID(),
            settings: stored,
            ...local,
            logs: context.rows,
            coverage: context.coverage,
          });

          if (!report) return false;
          // A user disabling during snapshot collection prevents a new attempt.
          if (
            !helper.isAutomaticReportingEnabled(
              (await storage.get(['autoErrorReportsEnabled'])).autoErrorReportsEnabled
            ) ||
            !(await consent())
          )
            return false;
          const controller = new AbortController();
          let timer;

          senderActive = true;
          try {
            // Race bounds even a broken transport which ignores AbortSignal.
            const response = await Promise.race([
              Promise.resolve().then(() =>
                transport(endpoint, {
                  method: 'POST',
                  signal: controller.signal,
                  headers: {
                    'Content-Type': 'application/json',
                    'X-FES-Instance-Id': identity.instance_id,
                    'X-FES-Instance-Key': identity.instance_key,
                  },
                  body: JSON.stringify(report),
                })
              ),
              new Promise((_, reject) => {
                timer = setTimer(() => {
                  controller.abort();
                  reject(new Error('automatic_report_timeout'));
                }, timeoutMs);
              }),
            ]);

            if (response.status === 429) {
              const header = response.headers?.get('Retry-After');
              const seconds = /^\d+$/.test(header || '') ? Number(header) : NaN;
              const until = Number.isFinite(seconds)
                ? now() + Math.min(seconds, 7 * 86400) * 1000
                : Date.parse(header || '');

              if (Number.isFinite(until) && until > now()) {
                state.blocked_until = Math.min(until, now() + 7 * day);
                await storage.set({ [stateKey]: state });
              }
            }

            return response.ok === true;
          } catch {
            return false;
          } finally {
            clearTimer(timer);
            senderActive = false;
          }
        })
        .catch(() => false);

      chain = operation.then(() => {});

      return operation;
    }

    return { receive, isSending: () => senderActive };
  }
  globalThis.FES_AUTOMATIC_ERRORS = { createWorker, stateKey };
})();
