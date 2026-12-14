/* eslint jsdoc/require-jsdoc: off -- Shared pure forecast contract, covered by check-elo-forecast. */
(() => {
  // FACEIT CS2 base Elo change is 50 × (1 − expected score); the real change also
  // depends on personal performance, so the result is labelled as an estimate.
  const BASE_ELO_SWING = 50;
  const FACTIONS = Object.freeze(['faction1', 'faction2']);

  const isMatchId = (value) =>
    typeof value === 'string' &&
    /^(?:1-)?[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);

  const probability = (value) =>
    typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1 ? value : null;

  function averageElo(roster) {
    if (!Array.isArray(roster) || roster.length === 0) return null;
    const values = roster.map((player) => player?.elo);

    // One unknown rating makes the team average misleading, so none is shown.
    if (!values.every((elo) => typeof elo === 'number' && Number.isFinite(elo) && elo > 0))
      return null;

    return Math.round(values.reduce((sum, elo) => sum + elo, 0) / values.length);
  }

  /**
   * Party sizes of one team from the roster's `partyId` (premades), largest first; a solo
   * player has a party of one and is left out. Null when FACEIT sent no party ids.
   *
   * @param {unknown} roster Team roster.
   * @returns {number[] | null} Sizes of the parties with two or more players.
   */
  function parties(roster) {
    if (!Array.isArray(roster) || !roster.length) return null;
    const ids = roster.map((player) =>
      typeof player?.partyId === 'string' && player.partyId ? player.partyId : null
    );

    if (ids.every((id) => id === null)) return null;
    /** @type {Map<string, number>} */
    const sizes = new Map();

    for (const id of ids) if (id) sizes.set(id, (sizes.get(id) || 0) + 1);

    return [...sizes.values()].filter((size) => size >= 2).sort((a, b) => b - a);
  }

  // An empty name lets the renderer show its own localized fallback.
  const teamName = (team) => (typeof team?.name === 'string' ? team.name.trim().slice(0, 64) : '');

  /**
   * Builds a display-only forecast from a FACEIT match payload. Uses only FACEIT's
   * own winProbability: a local Elo formula on averages overstates the favourite.
   *
   * The ELO gap is the viewer's team minus the opponent when the viewer plays in
   * the match, otherwise the first (left) team minus the second.
   *
   * @param {unknown} detail `/api/match/v4/match/{id}` payload.
   * @param {string | null} [viewerId] FACEIT player id of the signed-in viewer.
   * @returns {null | {teams: Array<{name: string, avgElo: number | null, winPercent: number | null,
   *   eloWin: number | null, eloLoss: number | null, parties: number[] | null}>,
   *   eloGap: number | null, viewerTeam: 0 | 1 | null}}
   */
  function forecast(detail, viewerId = null) {
    const teams = /** @type {any} */ (detail)?.teams;

    if (!teams || typeof teams !== 'object') return null;
    const [first, second] = FACTIONS.map((key) => teams[key]);

    if (!first || !second) return null;
    const firstChance = probability(first.stats?.winProbability);
    const secondChance = probability(second.stats?.winProbability);
    const total = firstChance !== null && secondChance !== null ? firstChance + secondChance : 0;
    const share = total > 0 ? firstChance / total : null;
    const firstPercent = share === null ? null : Math.round(share * 100);
    const shares = share === null ? [null, null] : [share, 1 - share];
    const percents = firstPercent === null ? [null, null] : [firstPercent, 100 - firstPercent];
    const averages = [averageElo(first.roster), averageElo(second.roster)];

    if (share === null && averages.some((value) => value === null)) return null;
    const viewerTeam =
      typeof viewerId === 'string' && viewerId
        ? [first, second].findIndex(
            (team) => Array.isArray(team.roster) && team.roster.some((p) => p?.id === viewerId)
          )
        : -1;
    const own = viewerTeam === -1 ? 0 : viewerTeam;

    return {
      teams: [first, second].map((team, index) => {
        const expected = shares[index];

        return {
          name: teamName(team),
          avgElo: averages[index],
          winPercent: percents[index],
          eloWin:
            expected === null ? null : Math.max(1, Math.round(BASE_ELO_SWING * (1 - expected))),
          eloLoss: expected === null ? null : -Math.max(1, Math.round(BASE_ELO_SWING * expected)),
          parties: parties(team.roster),
        };
      }),
      eloGap: averages.every((value) => value !== null) ? averages[own] - averages[1 - own] : null,
      viewerTeam: viewerTeam === -1 ? null : viewerTeam,
    };
  }

  globalThis.FES_ELO_FORECAST = Object.freeze({ BASE_ELO_SWING, isMatchId, parties, forecast });
})();
