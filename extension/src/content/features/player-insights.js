(() => {
  // Form, trend, role (adoption plan M5/M6) and peak ELO of each room player, shown inside
  // the player's own stats card. Opt-in and display only: the worker reads FACEIT's public
  // stats without cookies; this module never clicks and never uses remote selectors.
  const namespace = globalThis.FACEIT_ABSOLUTE;
  const policy = globalThis.FES_PLAYER_INSIGHTS;

  if (!namespace?.i18n || !namespace?.statisticsSettings || !policy) {
    throw new Error('[FACEIT ABSOLUTE] player insights dependencies are not initialized.');
  }

  const { t } = namespace.i18n;
  const FORM_SETTING = 'statisticsLobbyFormEnabled';
  const ROLES_SETTING = 'statisticsLobbyRolesEnabled';
  const PEAK_SETTING = 'statisticsLobbyPeakEloEnabled';
  const RATING_SETTING = 'statisticsLobbyRatingEnabled';
  const ROOT_CLASS = 'fes-lobby-insights';
  const MAX_ROOMS = 4;
  const MAX_PLAYERS = 10;
  // The worker caches the match list for 10 min; a room is asked again after that.
  const ROOM_REFRESH_MS = 10 * 60 * 1000;
  const RETRY_MS = 2 * 60 * 1000;
  // Players FACEIT did not answer for (rate limit, outage) are asked again, at most this often.
  const MAX_RETRIES = 3;
  // Cards rendered before the API roster carry `client:<nickname>` placeholders; only FACEIT
  // ids reach the worker, which rejects the whole request otherwise.
  const PLAYER_ID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
  const ROLE_KEYS = Object.freeze({
    sniper: 'roleSniper',
    entry: 'roleEntry',
    clutcher: 'roleClutcher',
    support: 'roleSupport',
    rifler: 'roleRifler',
  });
  const ARROWS = Object.freeze({ up: '↗', down: '↘', flat: '→' });
  const VERDICT_KEYS = Object.freeze({
    strong: 'insightsVerdictStrong',
    consistent: 'insightsVerdictConsistent',
    peaks: 'insightsVerdictPeaks',
    uneven: 'insightsVerdictUneven',
    weak: 'insightsVerdictWeak',
  });
  /**
   * @typedef {{matches: unknown, totals: unknown, peak: {peak: number | null} | null,
   *   rating: {rating: number | null, rws: number | null, matches: number} | null}} PlayerData
   * @typedef {object} RoomEntry
   * @property {string} key Sorted player ids of the roster.
   * @property {'loading' | 'ready' | 'failed'} status Read state.
   * @property {number} at Time of the last state change.
   * @property {boolean} form Whether the match list was asked for.
   * @property {boolean} roles Whether lifetime totals were asked for.
   * @property {boolean} peak Whether the peak ELO was asked for.
   * @property {boolean} rating Whether FACEIT Rating and RWS were asked for.
   * @property {Record<string, PlayerData>} players Answers keyed by player id.
   * @property {number} retries Timed retries made so far.
   */
  /** @type {Map<string, RoomEntry>} */
  const rooms = new Map();

  const formEnabled = () =>
    namespace.statisticsSettings.isEnabled(FORM_SETTING) &&
    !namespace.runtimeConfig?.isDisabled('playerForm');
  const rolesEnabled = () =>
    namespace.statisticsSettings.isEnabled(ROLES_SETTING) &&
    !namespace.runtimeConfig?.isDisabled('playerRoles');
  // No separate remote kill switch: the form's one stops the peak too, without an API change.
  const peakEnabled = () =>
    namespace.statisticsSettings.isEnabled(PEAK_SETTING) &&
    !namespace.runtimeConfig?.isDisabled('playerForm');
  // Same data family as the peak: the form's kill switch stops it too.
  const ratingEnabled = () =>
    namespace.statisticsSettings.isEnabled(RATING_SETTING) &&
    !namespace.runtimeConfig?.isDisabled('playerForm');
  const anyEnabled = () => formEnabled() || rolesEnabled() || peakEnabled() || ratingEnabled();
  const suspended = () => Boolean(namespace.matchPowerSaving?.isSuspended?.());
  const normalize = (value) =>
    String(value || '')
      .trim()
      .toLowerCase();

  /** @type {Set<string>} */
  const rosterLookups = new Set();
  /** @type {Map<string, number>} */
  const rosterLookupRetryAfter = new Map();
  const ROSTER_LOOKUP_RETRY_MS = 15000;

  function rosterFromMatch(detail) {
    const teams = detail?.teams;

    if (!teams || typeof teams !== 'object') return [];
    const players = [];

    for (const key of ['faction1', 'faction2']) {
      for (const player of Array.isArray(teams[key]?.roster) ? teams[key].roster : []) {
        if (typeof player?.id !== 'string' || !PLAYER_ID.test(player.id)) continue;
        players.push({
          playerId: player.id,
          nickname: player.nickname || '',
          elo: player.elo ?? null,
        });
      }
    }

    return players.slice(0, MAX_PLAYERS);
  }

  function roomPlayers() {
    const lobbyPlayers = Array.isArray(namespace.state?.currentRoomLobbyPlayers)
      ? namespace.state.currentRoomLobbyPlayers
      : [];
    const verified = lobbyPlayers
      .filter((player) => typeof player?.playerId === 'string' && PLAYER_ID.test(player.playerId))
      .slice(0, MAX_PLAYERS);

    if (verified.length) return verified;
    const roomId = namespace.state?.currentRoomId;

    return roomId ? rosterFromMatch(namespace.faceitPageApi?.getCachedMatch?.(roomId)) : [];
  }

  function recentFromBackendForm(player) {
    const form =
      player?.periods?.[20]?.form ||
      player?.periods?.[10]?.form ||
      player?.periods?.[5]?.form ||
      player?.stats?.form;

    if (!Array.isArray(form) || !form.length) return null;
    const wins = form
      .filter((entry) => entry === 'W' || entry === 'L')
      .map((entry) => entry === 'W');

    if (!wins.length) return null;
    let count = 0;

    while (count < wins.length && wins[count] === wins[0]) count += 1;

    return {
      results: wins.slice(0, policy.RECENT_MATCHES),
      streak: { win: wins[0], count },
    };
  }

  function remember(roomId, entry) {
    rooms.delete(roomId);
    rooms.set(roomId, entry);
    while (rooms.size > MAX_ROOMS) rooms.delete(rooms.keys().next().value);
  }

  function request(roomId, playerIds, form, roles, peak, rating) {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage(
          {
            type: 'fesPlayerInsights',
            roomId,
            playerIds,
            matches: form,
            totals: roles,
            peak,
            rating,
          },
          (response) => {
            resolve(!chrome.runtime.lastError && response?.ok ? response.data : null);
          }
        );
      } catch {
        resolve(null);
      }
    });
  }

  // One request per room and roster; a hidden tab waits until it is shown again.
  function load() {
    const roomId = namespace.state?.currentRoomId;
    const form = formEnabled();
    const roles = rolesEnabled();
    const peak = peakEnabled();
    const rating = ratingEnabled();
    const players = roomPlayers();

    if (!roomId || (!form && !roles && !peak && !rating) || suspended() || document.hidden) return;
    if (!players.length) {
      if (
        namespace.faceitPageApi?.readMatch &&
        !rosterLookups.has(roomId) &&
        Date.now() >= (rosterLookupRetryAfter.get(roomId) || 0) &&
        /^(?:1-)?[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(roomId)
      ) {
        rosterLookups.add(roomId);
        namespace.faceitPageApi
          .readMatch(roomId, { maxAgeMs: 10000 })
          .then(() => {
            rosterLookupRetryAfter.delete(roomId);
            if (namespace.state?.currentRoomId === roomId) sync();
          })
          .catch(() => {
            rosterLookupRetryAfter.set(roomId, Date.now() + ROSTER_LOOKUP_RETRY_MS);
          })
          .finally(() => rosterLookups.delete(roomId));
      }

      return;
    }
    const ids = players.map((player) => player.playerId.toLowerCase());
    const key = [...ids].sort().join(',');
    const current = rooms.get(roomId);
    const age = Date.now() - (current?.at || 0);

    if (
      current?.key === key &&
      (current.form || !form) &&
      (current.roles || !roles) &&
      (current.peak || !peak) &&
      (current.rating || !rating) &&
      (current.status === 'loading' ||
        (current.status === 'ready' && age < ROOM_REFRESH_MS) ||
        (current.status === 'failed' && age < RETRY_MS))
    )
      return;
    const previous = current?.key === key ? current.players : {};
    const retries = current?.key === key && current.status === 'failed' ? current.retries : 0;
    // Keep what earlier answers knew; a player FACEIT skipped this time is asked again.
    const merged = { ...previous };
    /** @type {RoomEntry} */
    const entry = {
      key,
      status: 'loading',
      at: Date.now(),
      form,
      roles,
      peak,
      rating,
      players: merged,
      retries,
    };
    const absorb = (data) => {
      if (rooms.get(roomId) !== entry) return;
      for (const [id, part] of Object.entries(data || {})) {
        merged[id] = {
          matches: part?.matches ?? merged[id]?.matches ?? null,
          totals: part?.totals ?? merged[id]?.totals ?? null,
          peak: part?.peak ?? merged[id]?.peak ?? null,
          rating: part?.rating ?? merged[id]?.rating ?? null,
        };
      }
      refresh();
    };

    remember(roomId, entry);
    // Lifetime totals come in one batch; match lists (`form`), ratings and peaks are each
    // requested per player so every card renders incrementally without waiting for the
    // slowest player in the room.
    void Promise.all([
      roles ? request(roomId, ids, false, true, false, false).then(absorb) : null,
      ...(form
        ? ids.map((id) => request(roomId, [id], true, false, false, false).then(absorb))
        : []),
      ...(rating
        ? ids.map((id) => request(roomId, [id], false, false, false, true).then(absorb))
        : []),
      ...(peak
        ? ids.map((id) => request(roomId, [id], false, false, true, false).then(absorb))
        : []),
    ]).then(() => {
      if (rooms.get(roomId) !== entry) return;
      const complete = ids.every(
        (id) =>
          (!form || merged[id]?.matches) &&
          (!roles || merged[id]?.totals) &&
          (!peak || merged[id]?.peak) &&
          (!rating || merged[id]?.rating)
      );
      const retry = !complete && retries < MAX_RETRIES;

      remember(roomId, {
        key,
        status: retry ? 'failed' : 'ready',
        at: Date.now(),
        form,
        roles,
        peak,
        rating,
        players: merged,
        retries: retries + (retry ? 1 : 0),
      });
      refresh();
      // A finished room may never re-render its cards, so the retry is timed here.
      if (retry)
        setTimeout(() => {
          if (rooms.get(roomId)?.key === key && namespace.state?.currentRoomId === roomId) sync();
        }, RETRY_MS + 1000);
    });
  }

  function span(className, text) {
    const element = document.createElement('span');

    element.className = `${ROOT_CLASS}__${className}`;
    element.textContent = text;

    return element;
  }

  function buildForm(recent) {
    const line = span('form', '');
    const wins = recent.results.filter(Boolean).length;
    const parts = [
      t('insightsRecentSr', { wins, total: recent.results.length }),
      t(recent.streak.win ? 'insightsStreakWin' : 'insightsStreakLoss', {
        count: recent.streak.count,
      }),
    ];

    for (const win of recent.results) {
      const result = span(
        win ? 'result--win' : 'result--loss',
        t(win ? 'insightsWinShort' : 'insightsLossShort')
      );

      result.classList.add(`${ROOT_CLASS}__result`);
      line.append(result);
    }
    if (recent.streak.count >= 2)
      line.append(
        span(
          'streak',
          t(recent.streak.win ? 'insightsStreakWinShort' : 'insightsStreakLossShort', {
            count: recent.streak.count,
          })
        )
      );

    return { element: line, text: parts.join('. ') };
  }

  function buildDay(day) {
    const verdict = t(VERDICT_KEYS[day.verdict] || 'insightsVerdictUneven');
    const label = t(day.day === 'today' ? 'insightsToday' : 'insightsYesterday');
    const text = t('insightsDaySr', {
      day: label,
      verdict,
      games: day.games,
      wins: day.wins,
      kd: day.kd,
      kr: day.kr,
      spread: day.kdSpread ?? 0,
    });
    const element = span('day', t('insightsDayShort', { day: label, verdict }));

    element.classList.add(`${ROOT_CLASS}__day--${day.verdict}`);
    element.title = text;

    return { element, text };
  }

  function buildTrend(trend) {
    const keys = { up: 'insightsTrendUp', down: 'insightsTrendDown', flat: 'insightsTrendFlat' };
    const text = t(keys[trend.direction], {
      short: trend.shortKd,
      long: trend.longKd,
      matches: trend.longMatches,
    });
    const element = span('trend', `K/D ${ARROWS[trend.direction]}`);

    element.classList.add(`${ROOT_CLASS}__trend--${trend.direction}`);
    element.title = text;

    return { element, text };
  }

  function buildRole(role) {
    const name = t(ROLE_KEYS[role.role] || 'roleRifler');
    const text = `${t('insightsRoleSr', { role: name })}. ${t('insightsRoleHint')}`;
    const element = span('role', name);

    element.classList.add(`${ROOT_CLASS}__role--${role.role}`);
    element.title = text;

    return { element, text };
  }

  /**
   * @param {{peak: number | null} | null} peak Worker answer from FACEIT's season summary.
   * @param {unknown} currentElo ELO from the room roster; the peak is never below it.
   * @returns {null | {element: HTMLElement, text: string}} Peak chip.
   */
  function buildPeak(peak, currentElo) {
    const values = [peak?.peak, Number(currentElo)].filter(
      (value) => Number.isInteger(value) && value > 0
    );

    if (!peak || !values.length) return null;
    const elo = Math.max(.../** @type {number[]} */ (values));
    const text = t('insightsPeakSr', { elo });
    const element = span('peak', t('insightsPeakShort', { elo }));
    // Coloured like FACEIT's own level badge for that ELO (the text still says the ELO).
    const level = globalThis.FES_LEVEL_PROGRESS?.levelFor?.(elo);

    if (Number.isInteger(level)) element.dataset.level = String(level);
    element.title = text;

    return { element, text };
  }

  /**
   * @param {{rating: number | null, rws: number | null, matches: number} | null} rating Worker
   *   answer from FACEIT's per-match rating list.
   * @returns {null | {element: HTMLElement, text: string}} Rating chip.
   */
  function buildRating(rating) {
    if (!rating || typeof rating.rating !== 'number') return null;
    const values = { rating: rating.rating.toFixed(2), matches: rating.matches };
    const hasRws = typeof rating.rws === 'number';
    const short = [t('insightsRatingShort', values)];

    if (hasRws) short.push(t('insightsRwsShort', { rws: rating.rws.toFixed(1) }));
    const text = t(hasRws ? 'insightsRatingRwsSr' : 'insightsRatingSr', {
      ...values,
      rws: hasRws ? rating.rws.toFixed(1) : '',
    });
    const element = span('rating', short.join(' · '));

    element.title = text;

    return { element, text };
  }

  function view(player) {
    const room = rooms.get(namespace.state?.currentRoomId || '');
    const data = room?.players?.[player.playerId.toLowerCase()] || null;
    const parts = [];
    const peak = peakEnabled() ? buildPeak(data?.peak ?? null, player.elo) : null;
    const rating = ratingEnabled() ? buildRating(data?.rating ?? null) : null;

    if (formEnabled()) {
      const recent = policy.recent(data?.matches) || recentFromBackendForm(player);
      const trend = policy.trend(data?.matches);

      if (recent) parts.push(buildForm(recent));
      // Right after the recent results (Administrator 2026-11-30), first without them.
      if (peak) parts.push(peak);
      if (rating) parts.push(rating);
      for (const day of policy.days(data?.matches, Date.now())) parts.push(buildDay(day));
      if (trend) parts.push(buildTrend(trend));
    } else {
      if (peak) parts.push(peak);
      if (rating) parts.push(rating);
    }
    if (rolesEnabled()) {
      const role = policy.role(data?.totals);

      if (role) parts.push(buildRole(role));
    }

    return parts;
  }

  function fill(element) {
    const nickname = element.dataset.fesInsightsPlayer || '';
    const player = roomPlayers().find((item) => normalize(item.nickname) === nickname);
    const parts = player && !suspended() ? view(player) : [];
    const signature = parts.map((part) => part.text).join('|');

    if (element.dataset.fesInsightsSignature === signature && element.childElementCount) return;
    element.dataset.fesInsightsSignature = signature;
    element.replaceChildren();
    element.hidden = !parts.length;
    if (!parts.length) return;
    for (const part of parts) {
      part.element.setAttribute('aria-hidden', 'true');
      element.append(part.element);
    }
    // The visible letters and arrows are hidden from assistive tech; this says the same.
    element.append(span('sr', parts.map((part) => part.text).join('. ')));
    element.setAttribute('aria-label', t('insightsTitle', { nickname: player?.nickname || '' }));
  }

  /**
   * Called by the room cards after they (re)write a player's stats root.
   *
   * @param {Element | null} root `.fes-lobby-stats` element.
   * @param {string | undefined} nickname Player nickname of the card; read from the host when absent.
   */
  function hydrate(root, nickname) {
    nickname ||= root?.parentElement?.getAttribute('data-fes-report-nickname') || '';
    if (!root || !nickname) return;
    let element = /** @type {HTMLElement | null} */ (root.querySelector(`:scope > .${ROOT_CLASS}`));

    if (!anyEnabled()) {
      element?.remove();

      return;
    }
    if (!element) {
      element = document.createElement('div');
      element.className = ROOT_CLASS;
      element.setAttribute('role', 'group');
      element.hidden = true;
      root.append(element);
    }
    element.dataset.fesInsightsPlayer = normalize(nickname);
    load();
    fill(element);
  }

  function refresh() {
    document.querySelectorAll(`.${ROOT_CLASS}`).forEach((element) => {
      if (!anyEnabled()) element.remove();
      else fill(/** @type {HTMLElement} */ (element));
    });
  }

  // The room was left: queued worker reads for its players are dropped. An unfinished
  // or failed entry is forgotten too, so coming back reads the room again at once instead
  // of waiting for the retry timer with the dropped answers.
  function leave() {
    const roomId = namespace.state?.currentRoomId || '';

    if (rooms.get(roomId)?.status !== 'ready') rooms.delete(roomId);
    try {
      chrome.runtime.sendMessage({ type: 'fesPlayerInsightsCancel' }, () => {
        void chrome.runtime.lastError;
      });
    } catch {
      // The extension context is gone (update); nothing is queued for it any more.
    }
  }

  // Switching a setting on (or lifting a kill switch) in an open room has no card re-render
  // to hook into, so every mounted stats root is hydrated here.
  function sync() {
    if (suspended()) return;
    load();
    if (anyEnabled())
      document.querySelectorAll('.fes-lobby-stats').forEach((root) => hydrate(root, ''));
    refresh();
  }

  namespace.registerModule(
    'playerInsights',
    Object.freeze({
      FORM_SETTING,
      ROLES_SETTING,
      PEAK_SETTING,
      RATING_SETTING,
      formEnabled,
      rolesEnabled,
      peakEnabled,
      ratingEnabled,
      hydrate,
      refresh,
      leave,
    })
  );
  if (globalThis.FACEIT_ABSOLUTE_PRELOAD_CHECK) return;
  namespace.statisticsSettings.subscribe((keys) => {
    if (
      [FORM_SETTING, ROLES_SETTING, PEAK_SETTING, RATING_SETTING].some((key) => keys.includes(key))
    )
      sync();
  });
  namespace.runtimeConfig?.subscribe?.(sync);
  namespace.i18n.subscribe?.(() => {
    document.querySelectorAll(`.${ROOT_CLASS}`).forEach((element) => {
      /** @type {HTMLElement} */ (element).dataset.fesInsightsSignature = '';
    });
    refresh();
  });
  namespace.matchPowerSaving?.subscribe?.(sync);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) sync();
  });
})();
