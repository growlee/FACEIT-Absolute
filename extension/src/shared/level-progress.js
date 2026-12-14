/* eslint jsdoc/require-jsdoc: off -- Shared pure level contract, covered by check-level-progress. */
(() => {
  // FACEIT CS2 skill levels by ELO (adoption plan M4): level N starts at LEVEL_FLOORS[N - 1].
  // Level 1 covers everything up to 500; ELO never falls below 100 on FACEIT.
  const LEVEL_FLOORS = Object.freeze([100, 501, 751, 901, 1051, 1201, 1351, 1531, 1751, 2001]);
  const MAX_LEVEL = LEVEL_FLOORS.length;
  const TOP_PLACES = 1000;

  const isElo = (value) =>
    typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 100000;

  function levelFor(elo) {
    let level = 1;

    while (level < MAX_LEVEL && elo >= LEVEL_FLOORS[level]) level += 1;

    return level;
  }

  /**
   * Progress inside the current level, display only.
   *
   * @param {unknown} elo Current FACEIT CS2 ELO.
   * @returns {null | {level: number, max: boolean, next: number | null, toNext: number | null,
   *   percent: number}}
   */
  function progress(elo) {
    if (!isElo(elo)) return null;
    const level = levelFor(elo);

    if (level === MAX_LEVEL) return { level, max: true, next: null, toNext: null, percent: 100 };
    const floor = LEVEL_FLOORS[level - 1];
    const next = LEVEL_FLOORS[level];
    const share = (Math.max(elo, floor) - floor) / (next - floor);

    return {
      level,
      max: false,
      next,
      toNext: next - elo,
      percent: Math.min(100, Math.max(0, Math.round(share * 100))),
    };
  }

  /**
   * Regional top-1000 status for a level-10 player.
   *
   * @param {unknown} place Regional place, or null when unknown.
   * @param {unknown} markElo ELO of the 1000th place, or null when unknown.
   * @param {unknown} elo Player's ELO.
   * @returns {null | {kind: 'place', place: number} | {kind: 'gap', elo: number}}
   */
  function topStatus(place, markElo, elo) {
    if (Number.isInteger(place) && place >= 1 && place <= TOP_PLACES)
      return { kind: 'place', place };
    if (!isElo(markElo) || !isElo(elo)) return null;

    // One point above the 1000th place is the least that can move the player into the top.
    return { kind: 'gap', elo: Math.max(1, markElo - elo + 1) };
  }

  globalThis.FES_LEVEL_PROGRESS = Object.freeze({
    LEVEL_FLOORS,
    MAX_LEVEL,
    TOP_PLACES,
    levelFor,
    progress,
    topStatus,
  });
})();
