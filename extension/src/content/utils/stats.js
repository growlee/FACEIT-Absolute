(() => {
  const faceitAbsoluteNamespace = (globalThis.FACEIT_ABSOLUTE ||= {});
  const profileEloDeltaSource = faceitAbsoluteNamespace.config?.profileEloDeltaSource;

  const contentStatsUtils = (() => {
    function formatStatValue(value, digits) {
      if (value === null || value === undefined || !Number.isFinite(Number(value))) return '-';

      return Number(value).toFixed(digits);
    }

    function kdClass(value) {
      if (value === null) return 'fes-kd-neutral';
      if (value >= 2.5) return 'fes-kd-gold';
      if (value < 0.9) return 'fes-kd-bad';
      if (value >= 1.3) return 'fes-kd-good';

      return 'fes-kd-neutral';
    }

    function profileKdClass(value) {
      if (value === null) return 'fes-kd-neutral';
      if (value >= 1.5) return 'fes-kd-gold';
      if (value < 0.9) return 'fes-kd-bad';
      if (value >= 1.3) return 'fes-kd-good';

      return 'fes-kd-neutral';
    }

    function winrateClass(value) {
      if (value === null) return 'fes-kd-neutral';
      if (value >= 75) return 'fes-kd-gold';
      if (value < 50) return 'fes-kd-bad';
      if (value > 50) return 'fes-kd-good';

      return 'fes-kd-neutral';
    }

    function adrClass(value) {
      if (value === null) return 'fes-kd-neutral';
      if (value >= 120) return 'fes-kd-gold';
      if (value < 75) return 'fes-kd-bad';
      if (value >= 86) return 'fes-kd-good';

      return 'fes-kd-neutral';
    }

    function avgKillsClass(value) {
      if (value === null) return 'fes-kd-neutral';
      if (value >= 30) return 'fes-kd-gold';
      if (value < 15) return 'fes-kd-bad';
      if (value >= 19) return 'fes-kd-good';

      return 'fes-kd-neutral';
    }

    function levelClass(level) {
      const numericLevel = Number(level);

      if (!Number.isFinite(numericLevel)) return 'is-level-white';
      if (numericLevel <= 1) return 'is-level-white';
      if (numericLevel <= 3) return 'is-level-green';
      if (numericLevel <= 7) return 'is-level-yellow';
      if (numericLevel <= 9) return 'is-level-orange';

      return 'is-level-red';
    }

    function nullableNumber(value) {
      if (value === null || value === undefined || value === '') return null;
      const parsed = Number(value);

      return Number.isFinite(parsed) ? parsed : null;
    }

    function normalizeBackendStats(stats = {}) {
      const avgKills = nullableNumber(stats.avgKills);
      const bestKills = nullableNumber(stats.bestKills);
      const kd = nullableNumber(stats.kd);
      const bestKd = nullableNumber(stats.bestKd);
      const adr = nullableNumber(stats.adr);
      const bestAdr = nullableNumber(stats.bestAdr);
      const winrate = nullableNumber(stats.winrate);
      const eloBaseline = nullableNumber(stats.eloBaseline);
      const eloCurrent = nullableNumber(stats.eloCurrent);
      const eloDeltaSource = String(stats.eloDeltaSource || '');
      const eloDelta =
        eloDeltaSource === profileEloDeltaSource && eloCurrent !== null && eloBaseline !== null
          ? nullableNumber(stats.eloDelta)
          : null;

      return {
        winrateValue: winrate,
        winrate: winrate === null ? null : Math.round(winrate),
        avgKillsValue: avgKills,
        avgKills: formatStatValue(avgKills, 1),
        bestKillsValue: bestKills,
        bestKills: bestKills === null ? '-' : String(Math.round(bestKills)),
        kdValue: kd,
        kd: formatStatValue(kd, 2),
        bestKdValue: bestKd,
        bestKd: formatStatValue(bestKd, 2),
        adrValue: adr,
        adr: formatStatValue(adr, 1),
        bestAdrValue: bestAdr,
        bestAdr: formatStatValue(bestAdr, 1),
        eloDeltaValue: eloDelta,
        eloDeltaSource,
        eloCurrentValue: eloCurrent,
        eloBaselineValue: eloBaseline,
      };
    }

    return Object.freeze({
      formatStatValue,
      kdClass,
      profileKdClass,
      winrateClass,
      adrClass,
      avgKillsClass,
      levelClass,
      normalizeBackendStats,
    });
  })();

  faceitAbsoluteNamespace.registerModule('statsUtils', contentStatsUtils);
  globalThis.FACEIT_ABSOLUTE_STATS_UTILS = /** @type {any} */ (contentStatsUtils);
})();
