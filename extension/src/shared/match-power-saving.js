/* eslint jsdoc/require-jsdoc: off -- Shared pure policy contract, loaded in both extension worlds. */
(() => {
  const TTL = 90000;
  const REFRESH_MS = 25000;
  const KEY = 'matchPowerSavingMode';
  const SNAPSHOT_KEY = 'fesMatchPowerSavingSession';
  const isPlayerId = (value) =>
    typeof value === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
  const isMatchId = (value) =>
    typeof value === 'string' &&
    /^(?:1-)?[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
  const mode = (value) => (value === 'effects' || value === 'pause' ? value : 'off');
  const activeStates = new Set(['READY', 'ONGOING', 'PAUSED']);
  const inactiveStates = new Set([
    'SCHEDULED',
    'CHECK_IN',
    'CAPTAIN_PICK',
    'SUBSTITUTION',
    'VOTING',
    'CONFIGURING',
    'MANUAL_RESULT',
    'FINISHED',
    'CANCELLED',
    'ABORTED',
  ]);

  // FACEIT's groupByState response is a dictionary of arrays, including {} for no matches.
  function candidates(payload) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
    const groups = Object.values(payload);

    if (groups.some((group) => !Array.isArray(group))) return null;
    const matches = groups.flat();

    if (
      matches.some(
        (match) =>
          !isMatchId(match?.id) ||
          (!activeStates.has(match.state) && !inactiveStates.has(match.state))
      )
    )
      return null;

    return matches.filter((match) => activeStates.has(match.state)).slice(0, 4);
  }

  function ownMatch(match, accountId, matchId) {
    if (!match || match.id !== matchId || !isPlayerId(accountId)) return 'unknown';
    if (inactiveStates.has(match.state)) return 'idle';
    if (!activeStates.has(match.state) || !match.teams || typeof match.teams !== 'object')
      return 'unknown';
    const teams = Object.values(match.teams);

    if (!teams.length || teams.some((team) => !Array.isArray(team?.roster))) return 'unknown';

    return teams.some(
      (team) =>
        team.roster.some((player) => player.id === accountId && !player.hasLeft) ||
        (Array.isArray(team.substitutes) &&
          team.substitutes.some(
            (player) => player.id === accountId && player.playing === true && !player.hasLeft
          ))
    )
      ? 'in-match'
      : 'idle';
  }

  function view(snapshot, settings, now = Date.now()) {
    const selected = mode(settings?.[KEY]);
    const enabled = settings?.extensionEnabled !== false && selected !== 'off';
    const valid =
      snapshot?.state === 'idle' ||
      (snapshot?.state === 'in-match' &&
        isPlayerId(snapshot.accountId) &&
        isMatchId(snapshot.matchId));
    const fresh =
      valid &&
      Number.isFinite(snapshot?.confirmedAt) &&
      snapshot.confirmedAt > 0 &&
      snapshot.confirmedAt <= now &&
      now - snapshot.confirmedAt < TTL;
    const state =
      fresh && ['in-match', 'idle'].includes(snapshot?.state) ? snapshot.state : 'unknown';
    const active = enabled && state === 'in-match';
    let reason = active ? 'own-match' : 'no-match';

    if (snapshot?.uncertain) reason = 'stale';
    if (snapshot?.reason === 'signed-out') reason = 'signed-out';
    if (!fresh) reason = 'unavailable';
    if (selected === 'off') reason = 'disabled';
    if (settings?.extensionEnabled === false) reason = 'extension-disabled';

    return {
      mode: selected,
      state,
      active,
      suspended: active && selected === 'pause',
      reason,
      confirmedAt: fresh ? snapshot.confirmedAt : 0,
      expiresAt: fresh ? snapshot.confirmedAt + TTL : 0,
    };
  }

  function accept(previous, observation, now = Date.now()) {
    if (observation?.state === 'no-session') {
      return { state: 'unknown', accountId: '', matchId: '', confirmedAt: 0 };
    }
    if (observation?.state === 'signed-out') {
      return { state: 'idle', reason: 'signed-out', accountId: '', matchId: '', confirmedAt: now };
    }
    const accountId = isPlayerId(observation?.accountId) ? observation.accountId : '';

    if (accountId && observation.state === 'idle') {
      return { state: 'idle', reason: 'no-match', accountId, matchId: '', confirmedAt: now };
    }
    if (accountId && observation.state === 'in-match' && isMatchId(observation.matchId)) {
      return {
        state: 'in-match',
        reason: 'own-match',
        accountId,
        matchId: observation.matchId,
        confirmedAt: now,
      };
    }
    // A new verified account invalidates the previous account immediately, even if its match lookup fails.
    if (accountId && accountId !== previous?.accountId) {
      return { state: 'unknown', accountId, matchId: '', confirmedAt: 0 };
    }

    return previous ? { ...previous, uncertain: true } : null;
  }

  globalThis.FES_MATCH_POWER_SAVING = Object.freeze({
    TTL,
    REFRESH_MS,
    KEY,
    SNAPSHOT_KEY,
    isPlayerId,
    isMatchId,
    mode,
    view,
    accept,
    candidates,
    ownMatch,
  });
})();
