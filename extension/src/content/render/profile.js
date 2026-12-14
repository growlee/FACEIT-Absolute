(() => {
  const faceitAbsoluteNamespace = globalThis.FACEIT_ABSOLUTE;

  if (
    !faceitAbsoluteNamespace?.config ||
    !faceitAbsoluteNamespace?.domUtils ||
    !faceitAbsoluteNamespace?.i18n ||
    !faceitAbsoluteNamespace?.progressRender ||
    !faceitAbsoluteNamespace?.routeUtils ||
    !faceitAbsoluteNamespace?.statsUtils
  ) {
    throw new Error('[FACEIT ABSOLUTE] profile render dependencies are not initialized.');
  }

  const {
    visibleRows: FES_VISIBLE_ROWS,
    profileInitialPeriod: FES_PROFILE_INITIAL_PERIOD,
    profilePeriods: FES_PROFILE_PERIODS,
  } = faceitAbsoluteNamespace.config;
  const { replaceChildrenFromSafeHtml } = faceitAbsoluteNamespace.domUtils;
  const { t, escapeHtml } = faceitAbsoluteNamespace.i18n;
  const { renderProgress, renderCompactProgress } = faceitAbsoluteNamespace.progressRender;
  const { getSafeFaceitMatchUrl } = faceitAbsoluteNamespace.routeUtils;
  const {
    profileKdClass,
    winrateClass,
    adrClass,
    avgKillsClass,
    levelClass,
    normalizeBackendStats,
  } = faceitAbsoluteNamespace.statsUtils;

  function renderProfileShell(targetNickname) {
    return `
      <div class="fes-inline__head">
        <div class="fes-inline__head-main">
          <div class="fes-kicker">${globalThis.FACEIT_ABSOLUTE.i18n.label('profileKicker')}</div>
          <h2 class="fes-title fes-profile-title">
            <span class="fes-profile-title__text">${globalThis.FACEIT_ABSOLUTE.i18n.label('profileStatsFor', { nickname: targetNickname })}</span>
            <span class="fes-profile-title__compare-slot" data-profile-compare-slot></span>
          </h2>
        </div>
        <div class="fes-profile-header-actions" data-profile-header-actions></div>
      </div>
      <div class="fes-content">
        <div class="fes-status">${globalThis.FACEIT_ABSOLUTE.i18n.label('profileLoading')}</div>
      </div>
    `;
  }

  function renderEncounterShell(targetNickname) {
    return `
      <div class="fes-inline__head">
        <div>
          <div class="fes-kicker">${globalThis.FACEIT_ABSOLUTE.i18n.label('encounterKicker')}</div>
          <h2 class="fes-title">${globalThis.FACEIT_ABSOLUTE.i18n.label('title', { nickname: targetNickname })}</h2>
        </div>
        <div class="fes-pill">CS2</div>
      </div>
      <div class="fes-content">
        <div class="fes-status">${globalThis.FACEIT_ABSOLUTE.i18n.label('preparing')}</div>
      </div>
    `;
  }

  function renderInlineBlocks(targetNickname, options = {}) {
    const enabled = (key) => faceitAbsoluteNamespace.statisticsSettings?.isEnabled(key) === true;
    const playerEnabled =
      enabled('statisticsProfilePlayerEnabled') && options.playerEnabled !== false;
    const section = options.section || null;
    const sectionEnabled =
      section &&
      enabled(
        section === 'demos' ? 'statisticsProfileDemosEnabled' : 'statisticsProfileEncountersEnabled'
      );

    return `
      ${
        playerEnabled
          ? `<section class="fes-inline fes-card--profile">
        ${renderProfileShell(targetNickname)}
      </section>`
          : ''
      }
      ${
        sectionEnabled
          ? `<section class="fes-inline fes-card--encounters">
        ${section === 'demos' ? renderDemoUploadShell() : renderEncounterShell(targetNickname)}
      </section>`
          : ''
      }
    `;
  }

  function renderDemoUploadShell() {
    return `
      <div class="fes-inline__head">
        <div class="fes-inline__head-main">
          <div class="fes-kicker">${globalThis.FACEIT_ABSOLUTE.i18n.label('demoUploadKicker')}</div>
          <h2 class="fes-title">${globalThis.FACEIT_ABSOLUTE.i18n.label('demoUploadTitle')}</h2>
        </div>
        <div class="fes-pill">LAB</div>
      </div>
      <div class="fes-content">
        <div class="fes-demo-upload">
          <label class="fes-demo-upload__drop">
            <input
              class="fes-demo-upload__input"
              type="file"
              accept=".dem,.dem.zst,.zst,.dem.gz,.gz"
            />
            <svg class="fes-demo-upload__icon" aria-hidden="true" focusable="false" viewBox="0 0 48 48">
              <path
                d="M24 30V12m0 0-8 8m8-8 8 8M10 32v4a2 2 0 0 0 2 2h24a2 2 0 0 0 2-2v-4"
                fill="none"
                stroke="currentColor"
                stroke-width="2.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              ></path>
            </svg>
            <span class="fes-demo-upload__copy">
              <strong class="fes-demo-upload__status">${globalThis.FACEIT_ABSOLUTE.i18n.label('demoUploadDropTitle')}</strong>
              <span class="fes-demo-upload__hint">${globalThis.FACEIT_ABSOLUTE.i18n.label('demoUploadDropHint')}</span>
            </span>
          </label>
          <div class="fes-demo-upload__processing" data-demo-upload-processing hidden>
            <div class="fes-progress fes-progress--compact" aria-label="${escapeHtml(globalThis.FACEIT_ABSOLUTE.i18n.literal('Processing / parsing'))}">
              <div class="fes-progress__meta">
                <span>${escapeHtml(globalThis.FACEIT_ABSOLUTE.i18n.literal('Processing / parsing'))}</span>
                <strong>${escapeHtml(globalThis.FACEIT_ABSOLUTE.i18n.literal('LIVE'))}</strong>
              </div>
              <div class="fes-progress__track">
                <div class="fes-progress__bar"></div>
              </div>
            </div>
          </div>
          <div class="fes-summary fes-demo-upload__summary">
            <div class="fes-metric"><span>${globalThis.FACEIT_ABSOLUTE.i18n.label('demoUploadLimit')}</span><strong data-demo-upload-metric="limit">300 MB</strong></div>
            <div class="fes-metric"><span>${globalThis.FACEIT_ABSOLUTE.i18n.label('demoUploadQueue')}</span><strong data-demo-upload-metric="queue">-</strong></div>
            <div class="fes-metric"><span>${globalThis.FACEIT_ABSOLUTE.i18n.label('demoUploadParse')}</span><strong data-demo-upload-metric="parse">-</strong></div>
            <div class="fes-metric"><span>${globalThis.FACEIT_ABSOLUTE.i18n.label('demoUploadResult')}</span><strong data-demo-upload-metric="result">-</strong></div>
          </div>
          <div class="fes-demo-upload__heatmap" data-demo-upload-heatmap hidden></div>
        </div>
      </div>
    `;
  }

  function renderLoadingProgress(content, loaded, total) {
    replaceChildrenFromSafeHtml(
      content,
      `<div class="fes-loading">
        <div class="fes-status">${globalThis.FACEIT_ABSOLUTE.i18n.label('loadingDetails', { loaded, total })}</div>
        ${renderProgress(loaded, total)}
      </div>`
    );
  }

  function normalizeEncounterSide(side) {
    return side === 'sameTeam' || side === 'В команде' ? 'sameTeam' : 'opponent';
  }

  function renderResults(content, rows, state) {
    const encounterRows = rows.map((row) => ({
      ...row,
      side: normalizeEncounterSide(row.side),
    }));
    const wins = encounterRows.filter((row) => row.result === 'Win').length;
    const teammate = encounterRows.filter((row) => row.side === 'sameTeam').length;
    const opponent = encounterRows.length - teammate;
    const hasMore = encounterRows.length > FES_VISIBLE_ROWS;
    const canExpand = hasMore && !state.isLoading;
    const winrate = encounterRows.length ? Math.round((wins / encounterRows.length) * 100) : 0;
    const total = Number.isSafeInteger(state.total)
      ? Math.max(state.total, encounterRows.length)
      : encounterRows.length;

    replaceChildrenFromSafeHtml(
      content,
      `
      <div class="fes-summary">
        <div class="fes-metric"><span>${globalThis.FACEIT_ABSOLUTE.i18n.label('matches')}</span><strong>${escapeHtml(total)}</strong></div>
        <div class="fes-metric"><span>${globalThis.FACEIT_ABSOLUTE.i18n.label('wins')}</span><strong>${wins} <small class="fes-kd ${winrateClass(winrate)}">(${winrate}%)</small></strong></div>
        <div class="fes-metric"><span>${globalThis.FACEIT_ABSOLUTE.i18n.label('sameTeam')}</span><strong>${teammate}</strong></div>
        <div class="fes-metric"><span>${globalThis.FACEIT_ABSOLUTE.i18n.label('opposite')}</span><strong>${opponent}</strong></div>
      </div>
      <div class="fes-list-head">
        <span>${globalThis.FACEIT_ABSOLUTE.i18n.label('sharedMatches')}</span>
        ${canExpand ? `<button class="fes-expand" type="button" aria-expanded="false">${globalThis.FACEIT_ABSOLUTE.i18n.label('showAll')}</button>` : ''}
      </div>
      <div class="fes-list">
        ${encounterRows.slice(0, FES_VISIBLE_ROWS).map(renderMatchRow).join('')}
      </div>
      ${state.isLoading ? renderProgress(state.loaded, state.total) : ''}
    `
    );

    const expandButton = content.querySelector('.fes-expand');
    const list = content.querySelector('.fes-list');

    expandButton?.addEventListener('click', () => {
      const expanded = !expandButton.classList.contains('is-expanded');

      expandButton.classList.toggle('is-expanded', expanded);
      expandButton.setAttribute('aria-expanded', String(expanded));
      expandButton.textContent = expanded ? t('hide') : t('showAll');
      replaceChildrenFromSafeHtml(
        list,
        (expanded ? encounterRows : encounterRows.slice(0, FES_VISIBLE_ROWS))
          .map(renderMatchRow)
          .join('')
      );
    });
  }

  function renderBackendProfileLoading(content, loaded = 0, total = FES_PROFILE_INITIAL_PERIOD) {
    replaceChildrenFromSafeHtml(
      content,
      `<div class="fes-loading">
        <div class="fes-status">${globalThis.FACEIT_ABSOLUTE.i18n.label('profileLoadingProgress', { loaded, total })}</div>
        ${renderProgress(loaded, total)}
      </div>`
    );
  }

  function renderBackendProfileStats(content, data, selectedPeriod, options = {}) {
    const player = data.player || {};
    const periods = data.periods || {};
    const period = periods[selectedPeriod] ? selectedPeriod : Number(Object.keys(periods)[0] || 5);
    const stats = normalizeBackendStats(periods[period]);
    const compareStats = options.compareData?.periods?.[period]
      ? normalizeBackendStats(options.compareData.periods[period])
      : null;
    const playerElo = normalizeFaceitElo(player.elo);
    const compareElo = normalizeFaceitElo(options.compareData?.player?.elo);
    const compareEnabled = Boolean(options.compareEnabled);
    const compareAvailable = Boolean(options.compareAvailable);
    const compareDisabled = !compareAvailable || options.compareLoading;

    updateProfileTitle(content, player.nickname || data.nickname || '-');

    // Шапка (R4): тумблер «Сравнить» — к нику, периоды — направо вместо CS2.
    const card = content.closest('.fes-card--profile');

    card?.classList.toggle('is-compare', compareEnabled);

    const compareSlot = card?.querySelector('[data-profile-compare-slot]');

    if (compareSlot) {
      replaceChildrenFromSafeHtml(
        compareSlot,
        options.isOwnProfile
          ? ''
          : `<label class="fes-profile-compare ${compareDisabled ? 'is-disabled' : ''}">
            <input type="checkbox" data-profile-compare aria-label="${escapeHtml(t('compareWithMine'))}" data-fes-i18n-aria-label="compareWithMine" ${compareEnabled ? 'checked' : ''} ${compareDisabled && !compareEnabled ? 'disabled' : ''} />
            <span class="fes-profile-compare__switch"></span>
            <span class="fes-profile-compare__label">${globalThis.FACEIT_ABSOLUTE.i18n.label('compareWithMine')}</span>
          </label>`
      );
    }

    const headerActions = card?.querySelector('[data-profile-header-actions]');

    if (headerActions) {
      replaceChildrenFromSafeHtml(
        headerActions,
        `<div class="fes-period__buttons" role="group" aria-label="${escapeHtml(t('periodLabel'))}" data-fes-i18n-aria-label="periodLabel">
          ${FES_PROFILE_PERIODS.map(
            (value) => `
            <button class="fes-period__button ${value === period ? 'is-active' : ''}" type="button" data-period="${value}" aria-pressed="${value === period}" ${!periods[value] ? 'disabled' : ''}>
              ${value}
            </button>
          `
          ).join('')}
        </div>`
      );
    }

    replaceChildrenFromSafeHtml(
      content,
      `
      <section class="fes-profile-stats">
      <div class="fes-profile-grid">
        ${renderHeroMetric({
          winrate: formatWinrate(stats.winrate),
          winrateClass: winrateClass(stats.winrateValue),
          recentForm: options.recentForm || [],
          compareValue: compareStats && formatWinrate(compareStats.winrate),
          compareValueClass: winrateClass(compareStats?.winrateValue ?? null),
          compareDiff: formatDifference(compareStats?.winrateValue, stats.winrateValue, 0, '%'),
          compareEnabled,
          compareLoading: options.compareLoading,
        })}
        ${renderProfileMetric({
          label: t('kills'),
          value: stats.avgKills,
          valueClass: avgKillsClass(stats.avgKillsValue),
          best: stats.bestKills,
          bestClass: avgKillsClass(stats.bestKillsValue),
          compareValue: compareStats?.avgKills,
          compareValueClass: avgKillsClass(compareStats?.avgKillsValue ?? null),
          compareDiff: formatDifference(compareStats?.avgKillsValue, stats.avgKillsValue, 1),
          compareEnabled,
          compareLoading: options.compareLoading,
        })}
        ${renderProfileMetric({
          label: 'Elo',
          // Дубли «Elo» в строке числа убраны (Админ, 2026-09-05):
          // подпись снизу остаётся единственной.
          value: `${playerElo ?? '-'}`,
          valueClass: getEloClass(playerElo, player.skillLevel),
          best: formatSignedDifference(stats.eloDeltaValue),
          bestClass: differenceClass(stats.eloDeltaValue),
          // Скобки у изменения Эло (Админ, 2026-09-05): (+37), а не +37.
          bestWrapped: true,
          compareValue: compareElo !== null ? `${compareElo}` : null,
          compareValueClass: getEloClass(compareElo, options.compareData?.player?.skillLevel),
          compareDiff: formatDifference(compareElo, playerElo, 0),
          compareEnabled,
          compareLoading: options.compareLoading,
        })}
        ${renderProfileMetric({
          label: 'K/D',
          value: stats.kd,
          valueClass: profileKdClass(stats.kdValue),
          best: stats.bestKd,
          bestClass: profileKdClass(stats.bestKdValue),
          compareValue: compareStats?.kd,
          compareValueClass: profileKdClass(compareStats?.kdValue ?? null),
          compareDiff: formatDifference(compareStats?.kdValue, stats.kdValue, 2),
          compareEnabled,
          compareLoading: options.compareLoading,
        })}
        ${renderProfileMetric({
          label: 'ADR',
          value: stats.adr,
          valueClass: adrClass(stats.adrValue),
          best: stats.bestAdr,
          bestClass: adrClass(stats.bestAdrValue),
          compareValue: compareStats?.adr,
          compareValueClass: adrClass(compareStats?.adrValue ?? null),
          compareDiff: formatDifference(compareStats?.adrValue, stats.adrValue, 1),
          compareEnabled,
          compareLoading: options.compareLoading,
        })}
      </div>
      ${compareEnabled && !compareAvailable ? `<div class="fes-profile-compare__status">${globalThis.FACEIT_ABSOLUTE.i18n.label('compareSetupRequired')}</div>` : ''}
      ${options.loadFailed ? `<div class="fes-profile-compare__status" role="status">${globalThis.FACEIT_ABSOLUTE.i18n.label('loadFailed')}</div>` : ''}
      ${options.isLoading ? renderCompactProgress(options.loaded || FES_PROFILE_INITIAL_PERIOD, options.total || Math.max(...FES_PROFILE_PERIODS)) : ''}
      </section>
    `
    );

    // Контролы живут в шапке секции — листенеры вешаем на card, не на content.
    card?.querySelectorAll('.fes-period__button').forEach((button) => {
      button.addEventListener('click', () => {
        if (button.disabled) return;
        const nextPeriod = Number(button.dataset.period);

        if (typeof options.onPeriodChange === 'function') {
          options.onPeriodChange(nextPeriod);

          return;
        }
        renderBackendProfileStats(content, data, nextPeriod, options);
      });
    });

    card?.querySelector('[data-profile-compare]')?.addEventListener('change', (event) => {
      const checkbox = /** @type {HTMLInputElement} */ (event.currentTarget);

      options.onCompareChange?.(checkbox.checked, period);
    });
  }

  // Hero-тайл (Администратор, 2026-08-26 R3): Winrate крупно + форма последних
  // матчей W/L ячейками в духе нативных «Недавних результатов».
  function formatWinrate(value) {
    return value === null ? '-' : `${value}%`;
  }

  function renderHeroMetric({
    winrate,
    winrateClass: valueClass,
    recentForm,
    compareValue,
    compareValueClass,
    compareDiff,
    compareEnabled,
    compareLoading,
  }) {
    const formCells = (Array.isArray(recentForm) ? recentForm : [])
      .filter((entry) => entry === 'W' || entry === 'L')
      .slice(0, 10)
      .map(
        (entry) => `
        <span class="fes-hero-form__cell ${entry === 'W' ? 'is-win' : 'is-loss'}">${entry}</span>
      `
      )
      .join('');

    return `
      <article class="fes-profile-metric fes-profile-metric--hero">
        <div class="fes-metric-primary">
          <div class="fes-metric-line">
            <strong class="fes-metric-value fes-kd ${valueClass || 'fes-kd-neutral'}">${escapeHtml(winrate)}</strong>
          </div>
          <span class="fes-metric-label">${globalThis.FACEIT_ABSOLUTE.i18n.label('winrate')}</span>
        </div>
        ${formCells ? `<div class="fes-hero-form" aria-label="${escapeHtml(globalThis.FACEIT_ABSOLUTE.i18n.literal('Recent form'))}">${formCells}</div>` : ''}
        ${renderCompareValue({
          value: compareValue ?? '-',
          valueClass: compareValueClass,
          diff: compareDiff,
          isLoading: compareEnabled && compareLoading,
          isEnabled: compareEnabled,
        })}
      </article>
    `;
  }

  function renderProfileMetric({
    label,
    value,
    valueClass,
    best,
    bestClass,
    bestWrapped = true,
    compareValue,
    compareValueClass,
    compareDiff,
    compareEnabled,
    compareLoading,
  }) {
    const hasBest = best !== null && best !== undefined;

    return `
      <article class="fes-profile-metric fes-profile-metric--quad">
        <div class="fes-metric-primary">
          <div class="fes-metric-line">
            <strong class="fes-metric-value fes-kd ${valueClass || 'fes-kd-neutral'}">${escapeHtml(value)}</strong>
            ${
              hasBest
                ? `<small class="fes-metric-best fes-kd ${bestClass || 'fes-kd-neutral'}">${bestWrapped ? `(${escapeHtml(best)})` : escapeHtml(best)}</small>`
                : ''
            }
          </div>
          <span class="fes-metric-label">${escapeHtml(label)}</span>
        </div>
        ${renderCompareValue({
          value: compareValue ?? '-',
          valueClass: compareValueClass,
          diff: compareDiff,
          isLoading: compareEnabled && compareLoading,
          isEnabled: compareEnabled,
        })}
      </article>
    `;
  }

  function renderCompareValue({ value, valueClass, diff, isLoading, isEnabled }) {
    if (!isEnabled) return '';

    if (isLoading) {
      return `
        <div class="fes-metric-compare-row">
          <span class="fes-metric-mine">${globalThis.FACEIT_ABSOLUTE.i18n.label('compareLoading')}</span>
        </div>
      `;
    }

    return `
      <div class="fes-metric-compare-row">
        <span class="fes-metric-mine">
          <span class="fes-metric-mine__label">${globalThis.FACEIT_ABSOLUTE.i18n.label('compareMine')}</span>
          <span class="fes-kd ${valueClass || 'fes-kd-neutral'}">${escapeHtml(value)}</span>
        </span>
        <em class="fes-metric-diff ${differenceClass(diff.value)}">${escapeHtml(diff.shortLabel)}</em>
      </div>
    `;
  }

  function formatDifference(left, right, digits, suffix = '') {
    if (left === null || left === undefined || right === null || right === undefined) {
      return { value: null, shortLabel: '-' };
    }
    const value = Number(left) - Number(right);
    const sign = value > 0 ? '+' : '';

    return {
      value,
      shortLabel: `(${sign}${value.toFixed(digits)}${suffix})`,
    };
  }

  function formatSignedDifference(value) {
    if (value === null || value === undefined) return null;
    const number = Number(value);

    if (!Number.isFinite(number)) return null;

    return `${number > 0 ? '+' : ''}${Math.round(number)}`;
  }

  function differenceClass(value) {
    if (value === null) return 'fes-kd-neutral';
    if (value > 0) return 'fes-kd-good';
    if (value < 0) return 'fes-kd-bad';

    return 'fes-kd-neutral';
  }

  function updateProfileTitle(content, nickname) {
    const card = content.closest('.fes-card--profile');
    const titleText = card?.querySelector('.fes-profile-title__text');

    if (titleText) {
      titleText.textContent = t('profileStatsFor', { nickname });
    }
  }

  function getEloClass(elo, level) {
    return levelClass(Number(level) || inferFaceitLevel(elo));
  }

  function normalizeFaceitElo(elo) {
    const value = Number(elo);

    return Number.isFinite(value) && value >= 1 && value <= 10000 ? Math.round(value) : null;
  }

  function inferFaceitLevel(elo) {
    const value = Number(elo);

    if (!Number.isFinite(value)) return 1;
    if (value <= 500) return 1;
    if (value <= 750) return 2;
    if (value <= 900) return 3;
    if (value <= 1050) return 4;
    if (value <= 1200) return 5;
    if (value <= 1350) return 6;
    if (value <= 1530) return 7;
    if (value <= 1750) return 8;
    if (value <= 2000) return 9;

    return 10;
  }

  function renderMatchRow(row) {
    const resultClass = row.result === 'Win' ? 'fes-win' : 'fes-loss';
    const rowResultClass = row.result === 'Win' ? 'fes-row--win' : 'fes-row--loss';
    const resultLabel = row.result === 'Win' ? 'W' : 'L';
    const matchUrl = getSafeFaceitMatchUrl(row.matchUrl);
    const sideLabel = row.side === 'sameTeam' ? t('teammate') : t('opponent');
    const matchLink = matchUrl
      ? `<a class="fes-row__link" href="${escapeHtml(matchUrl)}" target="_blank" rel="noreferrer">${globalThis.FACEIT_ABSOLUTE.i18n.label('match')}</a>`
      : `<span class="fes-row__link is-disabled">${globalThis.FACEIT_ABSOLUTE.i18n.label('match')}</span>`;

    return `
      <div class="fes-row ${rowResultClass}">
        <div class="fes-row__date">${escapeHtml(row.date)}</div>
        <div class="fes-row__score">
          <span class="${resultClass}">${resultLabel}</span>
          <strong>${escapeHtml(row.score)}</strong>
        </div>
        <div class="fes-row__meta">
          <strong>${escapeHtml(row.map)}</strong>
          <span>${escapeHtml(sideLabel)}</span>
        </div>
        ${renderPlayerCell(row.myNickname, row.myStats, row.myKd)}
        ${renderPlayerCell(row.targetNickname, row.targetStats, row.targetKd)}
        ${matchLink}
      </div>
    `;
  }

  function renderPlayerCell(nickname, stats, kd) {
    const kdColorClass = profileKdClass(kd);

    return `
      <div class="fes-row__player">
        <span>${escapeHtml(nickname)}</span>
        <strong>
          <span class="fes-kda">${escapeHtml(stats.kda)}</span>
          ${stats.kd ? `<span class="fes-kd ${kdColorClass}">${escapeHtml(stats.kd)}</span>` : ''}
        </strong>
      </div>
    `;
  }

  faceitAbsoluteNamespace.registerModule(
    'profileRender',
    Object.freeze({
      renderProfileShell,
      renderEncounterShell,
      renderInlineBlocks,
      renderDemoUploadShell,
      renderLoadingProgress,
      renderResults,
      renderBackendProfileLoading,
      renderBackendProfileStats,
    })
  );
})();
