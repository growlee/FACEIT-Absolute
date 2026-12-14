(() => {
  const faceitAbsoluteNamespace = globalThis.FACEIT_ABSOLUTE;

  if (
    !faceitAbsoluteNamespace?.config ||
    !faceitAbsoluteNamespace?.i18n ||
    !faceitAbsoluteNamespace?.statsUtils ||
    !faceitAbsoluteNamespace?.progressRender
  ) {
    throw new Error('[FACEIT ABSOLUTE] map stats render dependencies are not initialized.');
  }

  const { mapImages: FES_MAP_IMAGES } = faceitAbsoluteNamespace.config;
  const { t, escapeHtml } = faceitAbsoluteNamespace.i18n;
  const { formatStatValue, kdClass, winrateClass } = faceitAbsoluteNamespace.statsUtils;

  // Every map-panel render starts here: the match forecast slot, then the period control.
  function renderMapStatsHeader(periodControl) {
    const forecast = faceitAbsoluteNamespace.roomForecast?.renderRoomForecast(
      faceitAbsoluteNamespace.state?.currentRoomId ?? null
    );

    return `${forecast || ''}${periodControl}`;
  }

  function renderMapStatsContent(data, selectedPeriod, periodControl) {
    const maps = data.maps || [];
    const period = Number(data.period || selectedPeriod);
    const refreshing = Boolean(data.refreshing || data.stale);

    return `
      ${renderMapStatsHeader(periodControl)}
      <div class="fes-map-stats__head">
        ${renderMapStatsTitle()}
      </div>
      ${
        refreshing
          ? `<div class="fes-map-stats__loading">
              <div class="fes-status">${faceitAbsoluteNamespace.i18n.label('mapStatsLoading')}</div>
              ${faceitAbsoluteNamespace.progressRender.renderProgress(Math.max(1, Math.round(period * 0.6)), period)}
            </div>`
          : ''
      }
      <div class="fes-map-stats__list">
        ${maps.map(renderMapStatsRow).join('')}
      </div>
    `;
  }

  function renderMapStatsLoadingContent(
    period,
    periodControl,
    message = 'mapStatsLoading',
    loaded = Math.max(1, Math.round(period * 0.6))
  ) {
    return `
      ${renderMapStatsHeader(periodControl)}
      <div class="fes-map-stats__head">
        ${renderMapStatsTitle()}
      </div>
      <div class="fes-map-stats__skeleton-area">
        <div class="fes-map-stats__loading fes-map-stats__loading--skeleton">
          <div class="fes-status">${faceitAbsoluteNamespace.i18n.label(message, { period })}</div>
          ${faceitAbsoluteNamespace.progressRender.renderProgress(loaded, period)}
        </div>
        ${renderMapStatsSkeletonRows()}
      </div>
    `;
  }

  function renderMapStatsUnavailable(periodControl) {
    return `
      ${renderMapStatsHeader(periodControl)}
      <div class="fes-map-stats__head">${renderMapStatsTitle()}</div>
      <div class="fes-status" role="status">${faceitAbsoluteNamespace.i18n.label('mapStatsUnavailable')}</div>
    `;
  }

  function renderMapStatsTitle() {
    return `<span class="fes-map-stats__title">${faceitAbsoluteNamespace.i18n.label('mapStats')}</span>`;
  }

  function renderMapStatsSkeletonRows() {
    return `
      <div class="fes-map-stats__list fes-map-stats__list--skeleton" aria-hidden="true">
        ${Array.from({ length: 8 }, () => '<div class="fes-map-card fes-map-card--skeleton"></div>').join('')}
      </div>
    `;
  }

  // The room page always shows faction1 on the left. A map-stats payload whose left side
  // holds faction2's roster (a cached reply built in the other team order) is turned over,
  // using the team keys of the lobby-stats reply's players.
  function alignMapSides(mapStats, lobbyStats) {
    const players = (lobbyStats?.players || []).filter((player) => player?.nickname);
    const teamByNickname = new Map(players.map((player) => [player.nickname, player.teamKey]));
    const leftNickname = (mapStats?.maps || [])
      .flatMap((map) => map?.left?.players || [])
      .find((player) => teamByNickname.has(player.nickname))?.nickname;

    if (teamByNickname.get(leftNickname) !== 'faction2') return mapStats;

    return {
      ...mapStats,
      maps: mapStats.maps.map((map) => ({ ...map, left: map.right, right: map.left })),
    };
  }

  function renderMapStatsRow(row) {
    const mapId = row.mapId || row.id;

    return `
      <article class="fes-map-card fes-map-card--${escapeHtml(mapId)}" data-fes-map-id="${escapeHtml(mapId)}">
        ${renderMapSide(row.left, 'left')}
        <div class="fes-map-card__center">
          <strong>${escapeHtml(row.name)}</strong>
        </div>
        ${renderMapSide(row.right, 'right')}
      </article>
    `;
  }

  function renderMapSide(side = {}, sideName = 'left') {
    side = side || {};
    const players = side.players || [];
    const playedCount = side.played ?? 0;
    const played = `<strong>${escapeHtml(playedCount)}</strong>`;
    const wins = `<span class="fes-map-card__wins">${escapeHtml(side.wins ?? 0)}W</span>`;
    // Нет матчей на карте — серый прочерк вместо красного 0% (Админ, 2026-08-29).
    const winrate = playedCount
      ? `<em class="${winrateClass(side.winrate ?? 0)}">${escapeHtml(side.winrate ?? 0)}%</em>`
      : `<em class="${winrateClass(null)}">—</em>`;

    return `
      <div class="fes-map-card__side fes-map-card__side--${escapeHtml(sideName)}">
        ${sideName === 'right' ? `${winrate}${wins}${played}${renderMapInfo(players)}` : `${renderMapInfo(players)}${played}${wins}${winrate}`}
      </div>
    `;
  }

  function renderMapInfo(players) {
    return `
      <span class="fes-map-card__info" tabindex="0" aria-label="${escapeHtml(t('mapPlayerBreakdown'))}" data-fes-i18n-aria-label="mapPlayerBreakdown">
        i
        <span class="fes-map-card__tooltip" role="tooltip">
          <span class="fes-map-card__tooltip-head">
            <strong>${globalThis.FACEIT_ABSOLUTE.i18n.label('playerColumn')}</strong>
            <span>
              <b>${globalThis.FACEIT_ABSOLUTE.i18n.label('mapsColumn')}</b>
              <b>${globalThis.FACEIT_ABSOLUTE.i18n.label('winsColumn')}</b>
              <b>${globalThis.FACEIT_ABSOLUTE.i18n.label('wrColumn')}</b>
              <b>${globalThis.FACEIT_ABSOLUTE.i18n.label('kdColumn')}</b>
            </span>
          </span>
          ${players.length ? players.map(renderMapPlayerTooltipRow).join('') : `<span>${globalThis.FACEIT_ABSOLUTE.i18n.label('noMapPlayerBreakdown')}</span>`}
        </span>
      </span>
    `;
  }

  function renderMapPlayerTooltipRow(player) {
    const played = player.played || 0;
    const winrate = played ? (player.winrate ?? 0) : null;
    const kd = played ? player.kd : null;

    return `
      <span class="fes-map-card__tooltip-row">
        <strong>${escapeHtml(player.nickname)}</strong>
        <span>
          <b>${played ? escapeHtml(played) : '-'}</b>
          <b>${played ? `${escapeHtml(player.wins ?? 0)}W` : '-'}</b>
          <b class="${winrateClass(winrate)}">${played ? `${escapeHtml(winrate)}%` : '-'}</b>
          <b class="${kdClass(kd)}">${played ? `${escapeHtml(formatStatValue(kd, 2))}` : '-'}</b>
        </span>
      </span>
    `;
  }

  function hydrateMapTooltips(root) {
    hydrateMapImages(root);
    root.querySelectorAll('.fes-map-card__info').forEach((trigger) => {
      const source = trigger.querySelector('.fes-map-card__tooltip');

      if (!source) return;

      const show = () => showMapTooltip(trigger, source);
      const hide = hideMapTooltip;

      trigger.addEventListener('mouseenter', show);
      trigger.addEventListener('focus', show);
      trigger.addEventListener('mouseleave', hide);
      trigger.addEventListener('blur', hide);
    });
  }

  function hydrateMapImages(root) {
    root.querySelectorAll('.fes-map-card[data-fes-map-id]').forEach((card) => {
      const imageUrl = getMapImageUrl(card.getAttribute('data-fes-map-id'));

      card.style.setProperty('--fes-map-image', imageUrl ? `url("${imageUrl}")` : 'none');
    });
  }

  function showMapTooltip(trigger, source) {
    hideMapTooltip();

    const tooltip = source.cloneNode(true);

    tooltip.className = 'fes-map-card__tooltip fes-map-card__tooltip--floating';
    document.body.appendChild(tooltip);

    const rect = trigger.getBoundingClientRect();
    const tooltipRect = tooltip.getBoundingClientRect();
    const margin = 8;
    const isRight = trigger.closest('.fes-map-card__side--right');
    const preferredLeft = isRight ? rect.right - tooltipRect.width : rect.left;
    const left = Math.max(
      margin,
      Math.min(preferredLeft, window.innerWidth - tooltipRect.width - margin)
    );
    const top = Math.max(
      margin,
      Math.min(rect.bottom + 6, window.innerHeight - tooltipRect.height - margin)
    );

    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
  }

  function hideMapTooltip() {
    document
      .querySelectorAll('.fes-map-card__tooltip--floating')
      .forEach((tooltip) => tooltip.remove());
  }

  function getMapImageUrl(mapId) {
    const path = FES_MAP_IMAGES[mapId] || FES_MAP_IMAGES.mirage;

    try {
      return chrome.runtime.getURL(path);
    } catch (error) {
      if (isExtensionContextInvalidated(error)) return '';

      throw error;
    }
  }

  function isExtensionContextInvalidated(error) {
    const message = String(error?.message || error || '');

    return /extension context invalidated|context invalidated/i.test(message);
  }

  faceitAbsoluteNamespace.registerModule(
    'mapStatsRender',
    Object.freeze({
      renderMapStatsHeader,
      renderMapStatsUnavailable,
      renderMapStatsContent,
      renderMapStatsLoadingContent,
      alignMapSides,
      renderMapStatsRow,
      renderMapStatsSkeletonRows,
      renderMapStatsTitle,
      hydrateMapTooltips,
    })
  );
  Object.freeze(faceitAbsoluteNamespace);
})();
