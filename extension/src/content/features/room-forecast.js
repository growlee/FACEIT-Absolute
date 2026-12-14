(() => {
  const namespace = globalThis.FACEIT_ABSOLUTE;
  const policy = globalThis.FES_ELO_FORECAST;

  if (!namespace?.i18n || !namespace?.domUtils || !namespace?.statisticsSettings || !policy) {
    throw new Error('[FACEIT ABSOLUTE] room forecast dependencies are not initialized.');
  }

  const { t, escapeHtml, label } = namespace.i18n;
  const setSafeHtml = namespace.domUtils.replaceChildrenFromSafeHtml;
  const SETTING = 'statisticsLobbyForecastEnabled';
  const ROOT_CLASS = 'fes-room-forecast';
  const REQUEST_TIMEOUT_MS = 10000;
  const RETRY_AFTER_MS = 20000;
  // Network failures and early-room polls are capped separately: about 5 minutes of
  // CAPTAIN_PICK/VOTING may pass before FACEIT fills the team stats.
  const MAX_FAILURES = 3;
  const MAX_POLLS = 15;
  const MAX_ROOMS = 8;
  // Terminal match states will never receive new team probability updates.
  // Any non-terminal state (including READY/ONGOING/MATCHMAKING before FACEIT fills
  // winProbability or roster ELO) keeps polling up to MAX_POLLS instead of locking done: true.
  const TERMINAL_STATES = new Set(['FINISHED', 'CANCELLED', 'ABORTED']);
  /** @type {Map<string, {status: 'loading' | 'ready' | 'failed', view: ReturnType<typeof policy.forecast>, failures: number, polls: number, done: boolean, retryAt: number}>} */
  const rooms = new Map();

  const enabled = () =>
    namespace.statisticsSettings.isEnabled(SETTING) &&
    !namespace.runtimeConfig?.isDisabled('roomForecast');
  const suspended = () => Boolean(globalThis.FACEIT_ABSOLUTE?.matchPowerSaving?.isSuspended());

  function remember(roomId, entry) {
    rooms.delete(roomId);
    rooms.set(roomId, entry);
    while (rooms.size > MAX_ROOMS) rooms.delete(rooms.keys().next().value);
  }

  async function readFaceit(path) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(path, { credentials: 'same-origin', signal: controller.signal });

      if (!response.ok) throw new Error('room_forecast_unavailable');
      const body = await response.json();

      return body?.payload ?? body;
    } finally {
      clearTimeout(timeout);
    }
  }

  const readMatch = (roomId, isRetry = false) =>
    namespace.faceitPageApi
      ? namespace.faceitPageApi.readMatch(roomId, {
          maxAgeMs: isRetry ? 0 : 10000,
          timeoutMs: REQUEST_TIMEOUT_MS,
        })
      : readFaceit(`/api/match/v4/match/${encodeURIComponent(roomId)}`);
  /** @type {Promise<string | null> | null} */
  let viewer = null;

  // The signed-in player decides whose side the ELO gap is shown from; one read per page.
  function readViewerId() {
    // A failed or anonymous read is not cached, so the next room load asks again.
    viewer ||= (
      namespace.faceitPageApi
        ? namespace.faceitPageApi.readSession({ maxAgeMs: 60000, timeoutMs: REQUEST_TIMEOUT_MS })
        : readFaceit('/api/users/v1/sessions/me')
    )
      .then((session) => (typeof session?.id === 'string' && session.id ? session.id : null))
      .catch(() => null)
      .then((id) => {
        if (!id) viewer = null;

        return id;
      });

    return viewer;
  }

  const currentRoom = () => namespace.state?.currentRoomId ?? null;

  // One timer per pending retry; it only fires for the room still on screen.
  function scheduleRetry(roomId) {
    setTimeout(() => {
      if (currentRoom() === roomId && !suspended()) refresh(roomId, true);
    }, RETRY_AFTER_MS);
  }

  function load(roomId) {
    const current = rooms.get(roomId);

    if (current?.status === 'loading' || suspended()) return;
    if (
      current &&
      (current.done ||
        current.failures >= MAX_FAILURES ||
        current.polls >= MAX_POLLS ||
        Date.now() < current.retryAt)
    )
      return;
    const failures = current?.failures || 0;
    const polls = (current?.polls || 0) + 1;
    const view = current?.view ?? null;

    remember(roomId, { status: 'loading', view, failures, polls, done: false, retryAt: 0 });
    Promise.all([readMatch(roomId, polls > 1), readViewerId()])
      .then(([detail, viewerId]) => {
        const next = policy.forecast(detail, viewerId);
        const waiting =
          (!next || next.teams[0].winPercent === null) && !TERMINAL_STATES.has(detail?.state);

        // retryAt leaves 1 s of slack so a timer that fires slightly early still reloads.
        remember(roomId, {
          status: 'ready',
          view: next,
          failures,
          polls,
          done: !waiting,
          retryAt: waiting ? Date.now() + RETRY_AFTER_MS - 1000 : 0,
        });
        if (waiting) scheduleRetry(roomId);
      })
      .catch(() => {
        remember(roomId, {
          status: 'failed',
          view,
          failures: failures + 1,
          polls,
          done: false,
          retryAt: Date.now() + RETRY_AFTER_MS - 1000,
        });
        scheduleRetry(roomId);
      })
      .finally(() => refresh(roomId));
  }

  // Positive: the viewer's (or left) team has the higher average ELO.
  function gapTone(value) {
    if (value > 0) return 'ahead';

    return value < 0 ? 'behind' : 'even';
  }

  function formatSigned(value) {
    if (value > 0) return `+${value}`;

    return value < 0 ? `−${Math.abs(value)}` : '0';
  }

  // Premades from the roster's party ids: «Пати 3+2», or «Без пати» for five solo players.
  function renderParties(parties) {
    if (!Array.isArray(parties)) return '';
    if (!parties.length)
      return `<span class="${ROOT_CLASS}__party">${escapeHtml(t('forecastSolo'))}</span>`;
    const groups = parties.join('+');

    return `<span class="${ROOT_CLASS}__party ${ROOT_CLASS}__party--premade"><span aria-hidden="true">${escapeHtml(
      t('forecastParty', { groups })
    )}</span><span class="${ROOT_CLASS}__sr">${escapeHtml(
      t('forecastPartyAria', { groups: parties.join(', ') })
    )}</span></span>`;
  }

  function renderTeam(team, index) {
    const side = index === 0 ? 'left' : 'right';
    const name = team.name || t('forecastTeamFallback', { number: index + 1 });
    const chance =
      team.winPercent === null
        ? ''
        : `<strong class="${ROOT_CLASS}__chance">${escapeHtml(team.winPercent)}%</strong>`;
    const elo =
      team.eloWin === null
        ? ''
        : `<span class="${ROOT_CLASS}__elo"><span aria-hidden="true">≈ <b class="${ROOT_CLASS}__win">${escapeHtml(
            formatSigned(team.eloWin)
          )}</b> / <b class="${ROOT_CLASS}__loss">${escapeHtml(
            formatSigned(team.eloLoss)
          )}</b></span><span class="${ROOT_CLASS}__sr">${escapeHtml(
            t('forecastEloAria', { win: team.eloWin, loss: Math.abs(team.eloLoss) })
          )}</span></span>`;
    const average =
      team.avgElo === null
        ? ''
        : `<span class="${ROOT_CLASS}__avg">${label('forecastAvgElo')} <b>${escapeHtml(team.avgElo)}</b></span>`;

    return `<div class="${ROOT_CLASS}__team ${ROOT_CLASS}__team--${side}">
      <span class="${ROOT_CLASS}__name">${escapeHtml(name)}</span>
      ${chance}${elo}${average}${renderParties(team.parties)}
    </div>`;
  }

  function renderBody(view) {
    const [first, second] = view.teams;
    const hasChance = first.winPercent !== null;
    const bar = hasChance
      ? `<progress class="${ROOT_CLASS}__bar" max="100" value="${escapeHtml(first.winPercent)}" aria-label="${escapeHtml(
          t('forecastChanceAria', {
            first: first.name || t('forecastTeamFallback', { number: 1 }),
            firstPercent: first.winPercent,
            second: second.name || t('forecastTeamFallback', { number: 2 }),
            secondPercent: second.winPercent,
          })
        )}"></progress>`
      : '';
    const gap =
      view.eloGap === null
        ? ''
        : `<span class="${ROOT_CLASS}__gap">${label('forecastEloGap')} <b class="${ROOT_CLASS}__gap-value ${ROOT_CLASS}__gap-value--${gapTone(view.eloGap)}">${escapeHtml(formatSigned(view.eloGap))}</b></span>`;

    return `${renderTeam(first, 0)}
      <div class="${ROOT_CLASS}__center">
        <span class="${ROOT_CLASS}__title">${label('forecastTitle')}</span>
        ${bar}${gap}
      </div>
      ${renderTeam(second, 1)}`;
  }

  /**
   * Re-renders mounted forecast slots for one room; the map-stats header owns placement.
   *
   * @param {string} roomId FACEIT match id.
   * @param {boolean} [reload] Fetch again when a retry is due.
   */
  function refresh(roomId, reload = false) {
    if (suspended()) return;
    if (reload && enabled()) load(roomId);
    const view = rooms.get(roomId)?.view ?? null;

    document.querySelectorAll(`.${ROOT_CLASS}`).forEach((element) => {
      if (/** @type {HTMLElement} */ (element).dataset.fesForecastRoom !== roomId) return;
      const html = enabled() && view ? renderBody(view) : '';

      /** @type {HTMLElement} */ (element).hidden = !html;
      setSafeHtml(element, html);
    });
  }

  /**
   * Returns the forecast slot for the room header and starts its load when enabled.
   * The hidden slot is kept while disabled so that switching on fills it in place.
   *
   * @param {string | null} roomId FACEIT match id from the route.
   * @returns {string} Safe HTML, or an empty string for a non-match route.
   */
  function renderRoomForecast(roomId) {
    if (!policy.isMatchId(roomId)) return '';
    if (enabled()) load(roomId);
    const view = enabled() ? (rooms.get(roomId)?.view ?? null) : null;
    const body = view ? renderBody(view) : '';

    return `<div class="${ROOT_CLASS}" data-fes-forecast-room="${escapeHtml(roomId)}" role="group" aria-label="${escapeHtml(
      t('forecastTitle')
    )}"${body ? '' : ' hidden'}>${body}</div>`;
  }

  namespace.statisticsSettings.subscribe((keys) => {
    if (!keys.includes(SETTING) || suspended()) return;
    const roomId = currentRoom();

    if (enabled() && policy.isMatchId(roomId)) load(roomId);
    for (const id of new Set([...rooms.keys(), roomId])) if (id) refresh(id);
  });
  // A remote kill switch hides mounted blocks without a reload.
  namespace.runtimeConfig?.subscribe?.(() => {
    if (suspended()) return;
    const roomId = currentRoom();

    // Lifting the switch loads the open room at once, as switching the setting on does.
    if (enabled() && policy.isMatchId(roomId)) load(roomId);
    for (const id of new Set([...rooms.keys(), roomId])) if (id) refresh(id);
  });
  // Names in aria labels are plain text, so a language switch re-renders mounted slots.
  namespace.i18n.subscribe?.(() => {
    if (suspended()) return;
    for (const roomId of rooms.keys()) refresh(roomId);
  });
  // Leaving power saving resumes any forecast load/render skipped while suspended.
  namespace.matchPowerSaving?.subscribe?.(() => {
    if (suspended()) return;
    const roomId = currentRoom();

    if (enabled() && policy.isMatchId(roomId)) load(roomId);
    for (const id of new Set([...rooms.keys(), roomId])) if (id) refresh(id);
  });

  namespace.registerModule(
    'roomForecast',
    Object.freeze({ SETTING, enabled, renderRoomForecast, refresh })
  );
})();
