/* eslint jsdoc/require-jsdoc: off -- Shared pure insight contract, covered by check-player-insights. */
(() => {
  // Player form, trend and role for the room cards (adoption plan M5/M6). The input is
  // FACEIT's public match list (newest first) and lifetime totals, already reduced by the
  // worker; every result is display only and falls back to null on thin data.
  const RECENT_MATCHES = 5;
  // Today and yesterday are calendar days in the viewer's time zone; a verdict needs at
  // least two matches with K/D and K/R on that day.
  const DAY_MIN_MATCHES = 2;
  const DAY_MS = 24 * 60 * 60 * 1000;
  const VERDICTS = Object.freeze(['strong', 'consistent', 'peaks', 'uneven', 'weak']);
  const TREND_SHORT = 10;
  const TREND_LONG = 50;
  const TREND_MIN_MATCHES = 30;
  const TREND_UP = 1.1;
  const TREND_DOWN = 0.9;
  // Roles need enough rounds with FACEIT's extended stats to mean anything.
  const ROLE_MIN_ROUNDS = 500;
  const ROLE_MIN_KILLS = 300;
  const CLUTCH_MIN_TRIES = 30;
  const ROLES = Object.freeze(['sniper', 'entry', 'clutcher', 'support', 'rifler']);

  const finite = (value) => typeof value === 'number' && Number.isFinite(value);
  const ratio = (part, whole) => (finite(part) && finite(whole) && whole > 0 ? part / whole : null);
  const round = (value, digits) => (finite(value) ? Number(value.toFixed(digits)) : null);

  function cleanRows(rows) {
    if (!Array.isArray(rows)) return [];

    return rows.filter(
      (row) => row && finite(row.at) && (row.win === true || row.win === false) && finite(row.kd)
    );
  }

  function average(rows, field) {
    const values = rows.map((row) => row[field]).filter(finite);

    return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  }

  /**
   * Last results and the current streak, newest first.
   *
   * @param {unknown} rows Match rows `{at, win, kd, ...}`.
   * @returns {null | {results: boolean[], streak: {win: boolean, count: number}}} Form.
   */
  function recent(rows) {
    const clean = cleanRows(rows);

    if (!clean.length) return null;
    let count = 0;

    while (count < clean.length && clean[count].win === clean[0].win) count += 1;

    return {
      results: clean.slice(0, RECENT_MATCHES).map((row) => row.win),
      streak: { win: clean[0].win, count },
    };
  }

  // Spread of K/D within the day: standard deviation over the mean, in percent.
  function spread(values) {
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;

    if (!(mean > 0)) return null;
    const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length;

    return (Math.sqrt(variance) / mean) * 100;
  }

  /**
   * Verdict for one day's matches. Thresholds follow common CS2 reading of K/D and K/R:
   * strong above 1.25 / 0.9, consistent above 1.1 / 0.75, weak below 0.85 / 0.65; a day
   * between those with a single big game (K/D 1.5+ or K/R 1+) has peaks, otherwise it is
   * uneven.
   *
   * @param {{kd: number, kr: number, win: boolean}[]} day Matches of one day.
   * @returns {{verdict: string, games: number, wins: number, kd: number, kr: number,
   *   kdSpread: number | null}} Verdict with the averages behind it.
   */
  function judgeDay(day) {
    const kd = /** @type {number} */ (average(day, 'kd'));
    const kr = /** @type {number} */ (average(day, 'kr'));
    const peak = day.some((row) => row.kd > 1.5 || row.kr > 1);
    let verdict = 'uneven';

    if (kd > 1.25 && kr > 0.9) verdict = 'strong';
    else if (kd > 1.1 && kr > 0.75) verdict = 'consistent';
    else if (peak && kd >= 0.85 && kr >= 0.65) verdict = 'peaks';
    else if (kd < 0.85 || kr < 0.65) verdict = 'weak';

    return {
      verdict,
      games: day.length,
      wins: day.filter((row) => row.win).length,
      kd: /** @type {number} */ (round(kd, 2)),
      kr: /** @type {number} */ (round(kr, 2)),
      kdSpread: round(spread(day.map((row) => row.kd)), 0),
    };
  }

  /**
   * Today's and yesterday's verdicts, from the matches finished on each calendar day.
   *
   * @param {unknown} rows Match rows `{at, win, kd, kr, ...}`, newest first.
   * @param {number} now Current time in ms.
   * @param {number} [offsetMinutes] Fixed `Date#getTimezoneOffset()` (minutes, UTC minus
   *   local) for checks; without it the runtime's local midnights are used.
   * @returns {Array<{day: 'today' | 'yesterday', verdict: string, games: number, wins: number,
   *   kd: number, kr: number, kdSpread: number | null}>} Days with enough matches, today first.
   */
  function days(rows, now, offsetMinutes) {
    if (!finite(now) || (offsetMinutes !== undefined && !finite(offsetMinutes))) return [];
    let todayStart;
    let yesterdayStart;

    if (offsetMinutes === undefined) {
      // Local midnights, so a day across a DST switch keeps its real length.
      const midnight = new Date(now);

      midnight.setHours(0, 0, 0, 0);
      todayStart = midnight.getTime();
      midnight.setDate(midnight.getDate() - 1);
      yesterdayStart = midnight.getTime();
    } else {
      const offset = offsetMinutes * 60 * 1000;

      todayStart = Math.floor((now - offset) / DAY_MS) * DAY_MS + offset;
      yesterdayStart = todayStart - DAY_MS;
    }
    const clean = cleanRows(rows).filter((row) => finite(row.kr) && row.at <= now);

    return [
      ['today', todayStart, now + 1],
      ['yesterday', yesterdayStart, todayStart],
    ].flatMap(([day, start, end]) => {
      const matches = clean.filter((row) => row.at >= start && row.at < end);

      return matches.length >= DAY_MIN_MATCHES ? [{ day, ...judgeDay(matches) }] : [];
    });
  }

  /**
   * K/D over the last 10 matches against the last 50.
   *
   * @param {unknown} rows Match rows, newest first.
   * @returns {null | {direction: 'up' | 'down' | 'flat', shortKd: number, longKd: number,
   *   longMatches: number}} Short and long K/D with the direction.
   */
  function trend(rows) {
    const clean = cleanRows(rows).slice(0, TREND_LONG);

    if (clean.length < TREND_MIN_MATCHES) return null;
    const shortKd = average(clean.slice(0, TREND_SHORT), 'kd');
    const longKd = average(clean, 'kd');

    if (!finite(shortKd) || !finite(longKd) || longKd <= 0) return null;
    const share = shortKd / longKd;
    let direction = 'flat';

    if (share >= TREND_UP) direction = 'up';
    else if (share <= TREND_DOWN) direction = 'down';

    return {
      direction,
      shortKd: round(shortKd, 2),
      longKd: round(longKd, 2),
      longMatches: clean.length,
    };
  }

  /**
   * Approximate playing role from lifetime totals. The thresholds are this project's own
   * reading of FACEIT's extended stats, not a FACEIT classification.
   *
   * @param {unknown} totals Lifetime totals reduced by the worker.
   * @returns {null | {role: string, metrics: Record<string, number | null>}} Role name with the
   *   ratios behind it.
   */
  function role(totals) {
    const value = /** @type {Record<string, unknown>} */ (totals || {});
    const read = (key) => (finite(value[key]) ? /** @type {number} */ (value[key]) : null);
    const rounds = read('rounds');
    const kills = read('kills');

    if (!finite(rounds) || !finite(kills) || rounds < ROLE_MIN_ROUNDS || kills < ROLE_MIN_KILLS)
      return null;
    const tries = (wins, count) =>
      finite(read(count)) && read(count) >= CLUTCH_MIN_TRIES
        ? ratio(read(wins), read(count))
        : null;
    const metrics = {
      sniperShare: ratio(read('sniperKills'), kills),
      entryRate: ratio(read('entryCount'), rounds),
      entrySuccess: ratio(read('entryWins'), read('entryCount')),
      clutch1v1: tries('oneV1Wins', 'oneV1Count'),
      clutch1v2: tries('oneV2Wins', 'oneV2Count'),
      flashesPerRound: ratio(read('flashCount'), rounds),
      utilityPerRound: ratio(read('utilityDamage'), rounds),
    };
    const at = (key, min) => finite(metrics[key]) && metrics[key] >= min;
    let name = 'rifler';

    if (at('sniperShare', 0.2)) name = 'sniper';
    else if (at('entryRate', 0.28) && at('entrySuccess', 0.45)) name = 'entry';
    else if (at('clutch1v1', 0.5) || at('clutch1v2', 0.3)) name = 'clutcher';
    else if (at('flashesPerRound', 0.45) || at('utilityPerRound', 7)) name = 'support';

    return {
      role: name,
      metrics: Object.fromEntries(
        Object.entries(metrics).map(([key, metric]) => [key, round(metric, 2)])
      ),
    };
  }

  globalThis.FES_PLAYER_INSIGHTS = Object.freeze({
    ROLES,
    VERDICTS,
    RECENT_MATCHES,
    recent,
    days,
    trend,
    role,
  });
})();
