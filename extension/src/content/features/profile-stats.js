(() => {
  const faceitAbsoluteNamespace = (globalThis.FACEIT_ABSOLUTE ||= {});
  const { config, state, backend, domUtils, profilePlacement, profileRender, i18n, routeUtils } =
    faceitAbsoluteNamespace;

  if (
    !config ||
    !state ||
    !backend ||
    !domUtils ||
    !profilePlacement ||
    !profileRender ||
    !i18n ||
    !routeUtils
  ) {
    throw new Error(
      '[FACEIT ABSOLUTE] profile stats dependencies must load before features/profile-stats.js'
    );
  }

  const {
    profileInitialPeriod: FES_PROFILE_INITIAL_PERIOD,
    profilePeriods: FES_PROFILE_PERIODS,
    profileEloDeltaSource: FES_PROFILE_ELO_DELTA_SOURCE,
  } = config;
  const { mergeBackendProfileData } = backend;
  const fetchBackendJson = (...args) =>
    faceitAbsoluteNamespace.pageDiagnostics
      ? faceitAbsoluteNamespace.pageDiagnostics.trackRequest('stats', () =>
          backend.fetchBackendJson(...args)
        )
      : backend.fetchBackendJson(...args);
  const { replaceChildrenFromSafeHtml } = domUtils;
  const { findSeasonCard } = profilePlacement;
  const { renderBackendProfileLoading, renderBackendProfileStats } = profileRender;
  const { t, escapeHtml } = i18n;
  const { getOwnNicknameFromFaceitPage, getOwnNicknameFromFaceitSession } = routeUtils;

  const profileLoads = new Map();
  const isPlayerStatsEnabled = () =>
    faceitAbsoluteNamespace.statisticsSettings?.isEnabled('statisticsProfilePlayerEnabled') ===
    true;

  function stopProfileStats(root) {
    for (const [activeRoot, load] of profileLoads) {
      if (root && root !== activeRoot && !root.contains?.(activeRoot)) continue;
      load.stopped = true;
      for (const timer of load.timers) clearTimeout(timer);
      profileLoads.delete(activeRoot);
    }
  }

  async function loadProfileStats(root, targetNickname) {
    const diagnosticOrigin = faceitAbsoluteNamespace.pageDiagnostics?.capture();

    await faceitAbsoluteNamespace.statisticsSettings?.ready;
    if (!isPlayerStatsEnabled() || !isCurrentProfileRequest(root, targetNickname)) return;
    stopProfileStats(root);
    const load = { stopped: false, timers: new Set() };

    profileLoads.set(root, load);
    const isCurrent = () => !load.stopped && isCurrentProfileRequest(root, targetNickname);
    const content = root.querySelector('.fes-content');

    try {
      const myNickname =
        getOwnNicknameFromFaceitPage() || (await getOwnNicknameFromFaceitSession());

      if (!isCurrent()) return;
      // Свой профиль: сравнивать не с кем — тумблер «Сравнить» не показываем.
      const isOwnProfile =
        Boolean(myNickname) && myNickname.toLowerCase() === targetNickname.toLowerCase();
      const compareAvailable =
        Boolean(myNickname) && myNickname.toLowerCase() !== targetNickname.toLowerCase();
      let compareEnabled = false;
      let compareLoading = false;
      let compareData = null;
      let compareRequestId = 0;
      let mergedData = null;
      let periodsSettled = false;
      let periodsFailed = false;

      const getProfileRenderOptions = (data) => {
        const loadedPeriod = Math.max(
          ...Object.keys(data?.periods || {})
            .map(Number)
            .filter((period) => Number.isFinite(period))
        );

        return {
          isLoading:
            !periodsSettled && FES_PROFILE_PERIODS.some((period) => !data?.periods?.[period]),
          loadFailed: periodsFailed,
          loaded: Number.isFinite(loadedPeriod) ? loadedPeriod : FES_PROFILE_INITIAL_PERIOD,
          total: Math.max(...FES_PROFILE_PERIODS),
        };
      };

      // Форма последних матчей (R3): W/L читаем из нативной таблицы матчей
      // («Недавние результаты») — тот же список, чью иконографию копирует hero.
      // Маркеры локализованы: en = W/L, ru = В/П — приводим к каноническим W/L.
      // Скоуп: только ячейки внутри строки-ссылки на матч (a[href*="/room/"]) —
      // иначе в выборку попадает мини-полоса «Недавние результаты» у левел-виджета
      // (пара бейджей без ссылок, хронологический порядок) и дублирует матчи.
      const recentFormWinMarkers = new Set(['W', 'В', 'V']);
      const recentFormLossMarkers = new Set(['L', 'П']);
      const normalizeRecentFormMarker = (rawMarker) => {
        const marker = (rawMarker || '').trim().toUpperCase();

        if (recentFormWinMarkers.has(marker)) return 'W';
        if (recentFormLossMarkers.has(marker)) return 'L';

        return null;
      };

      const collectRecentForm = () => {
        const ownRoot = document.getElementById('faceit-encounter-stats-root');
        const seenMatchLinks = new Set();

        return [...document.querySelectorAll('[class*="Score__Result-sc"]')]
          .map((element) => {
            const marker = normalizeRecentFormMarker(element.textContent);
            const matchLink = element.closest('a[href*="/room/"]');

            if (!marker || !matchLink || ownRoot?.contains(element)) return null;
            const href = matchLink.getAttribute('href') || '';

            if (seenMatchLinks.has(href)) return null;

            seenMatchLinks.add(href);

            return marker;
          })
          .filter((marker) => marker !== null)
          .slice(0, 10);
      };
      let recentForm = collectRecentForm();
      let recentFormRetriesLeft = 3;

      const armRecentFormRetry = () => {
        if (!isCurrent() || recentFormRetriesLeft <= 0 || recentForm.length >= 10) return;
        recentFormRetriesLeft -= 1;
        const timer = setTimeout(() => {
          load.timers.delete(timer);
          if (!isCurrent()) return;
          const next = collectRecentForm();

          if (next.length > recentForm.length) {
            recentForm = next;
            renderCurrent(getSelectedProfilePeriod(content) || FES_PROFILE_INITIAL_PERIOD, {
              ...getProfileRenderOptions(mergedData),
            });
          }
          armRecentFormRetry();
        }, 3500);

        load.timers.add(timer);
      };

      armRecentFormRetry();

      // Основной источник полосы — форма из ответа бэкенда (полная выборка
      // периода, до 10 матчей независимо от того, сколько строк отрендерила
      // нативная таблица). Нативная таблица остаётся фолбэком до прихода данных
      // и для старого кэша без поля form.
      const backendRecentForm = (data) => {
        const periods = data?.periods || {};
        const largestPeriod = Object.keys(periods)
          .map(Number)
          .filter((period) => Number.isFinite(period) && Array.isArray(periods[period]?.form))
          .sort((a, b) => b - a)[0];

        return largestPeriod !== undefined ? periods[largestPeriod].form.slice(0, 10) : null;
      };

      const renderCurrent = (selectedPeriod, renderOptions = {}) => {
        // Ретрай формы (armRecentFormRetry, +3.5с) может выстрелить раньше
        // первого ответа бэкенда при холодной агрегации — статы из null
        // рендерить нельзя (data.player), лоадер уже на экране.
        if (!isCurrent() || !mergedData) return;

        const render = () =>
          renderBackendProfileStats(content, mergedData, selectedPeriod, {
            findSeasonCard,
            compareAvailable,
            isOwnProfile,
            recentForm: backendRecentForm(mergedData) || recentForm,
            compareData,
            compareEnabled,
            compareLoading,
            onPeriodChange: (period) => {
              if (compareEnabled) return loadComparePeriod(period, renderOptions);
              renderCurrent(period, renderOptions);
            },
            onCompareChange: (enabled, period) => {
              compareEnabled = enabled;
              if (!enabled) {
                compareRequestId += 1;
                compareLoading = false;

                return renderCurrent(period, renderOptions);
              }
              loadComparePeriod(period, renderOptions);
            },
            ...renderOptions,
          });
        const result = faceitAbsoluteNamespace.pageDiagnostics
          ? faceitAbsoluteNamespace.pageDiagnostics.measure(
              'profile-render',
              render,
              diagnosticOrigin
            )
          : render();

        faceitAbsoluteNamespace.pageDiagnostics?.ready('stats', diagnosticOrigin);

        return result;
      };

      const refreshTargetEloDeltas = (baseData, periods) => {
        if (!isCurrent()) return;
        enrichProfileEloDeltas(baseData, periods)
          .then((enrichedData) => {
            if (!isCurrent()) return;
            mergedData = mergeBackendProfileData(mergedData, enrichedData);
            renderCurrent(getSelectedProfilePeriod(content) || FES_PROFILE_INITIAL_PERIOD, {
              ...getProfileRenderOptions(mergedData),
            });
          })
          .catch(() => {});
      };

      const refreshCompareEloDeltas = (baseData, period, requestId) => {
        if (!isCurrent()) return;
        enrichProfileEloDeltas(baseData, [period])
          .then((enrichedData) => {
            if (!isCurrent()) return;
            if (requestId !== compareRequestId) return;
            compareData = compareData
              ? mergeBackendProfileData(compareData, enrichedData)
              : enrichedData;
            if ((getSelectedProfilePeriod(content) || period) === period) {
              renderCurrent(period, getProfileRenderOptions(mergedData));
            }
          })
          .catch(() => {});
      };

      const loadComparePeriod = async (period, renderOptions = {}) => {
        if (!isCurrent()) return;
        const requestId = (compareRequestId += 1);

        compareLoading = false;
        if (!compareAvailable || !myNickname || compareData?.periods?.[period]) {
          return renderCurrent(period, renderOptions);
        }

        compareLoading = true;
        renderCurrent(period, renderOptions);
        try {
          const periodData = await fetchBackendJson(
            `/player/${encodeURIComponent(myNickname)}/profile-stats?periods=${period}`
          );
          const clearedPeriodData = clearUntrustedEloDeltas(periodData, [period]);

          if (!isCurrent()) return;
          if (requestId !== compareRequestId) return;
          compareData = compareData
            ? mergeBackendProfileData(compareData, clearedPeriodData)
            : clearedPeriodData;
          refreshCompareEloDeltas(clearedPeriodData, period, requestId);
        } catch (error) {
          console.warn('[FACEIT ABSOLUTE] profile compare failed', {
            nickname: myNickname,
            periods: [period],
            message: error.message || String(error),
          });
        } finally {
          if (requestId === compareRequestId) compareLoading = false;
        }

        if (
          isCurrent() &&
          requestId === compareRequestId &&
          (getSelectedProfilePeriod(content) || period) === period
        ) {
          renderCurrent(period, renderOptions);
        }
      };

      if (!isCurrent()) return;
      renderBackendProfileLoading(content, 0, FES_PROFILE_INITIAL_PERIOD);
      const initialData = await fetchBackendJson(
        `/player/${encodeURIComponent(targetNickname)}/profile-stats?periods=${FES_PROFILE_INITIAL_PERIOD}`
      );
      const clearedInitialData = clearUntrustedEloDeltas(initialData, [FES_PROFILE_INITIAL_PERIOD]);

      if (!isCurrent()) return;
      mergedData = clearedInitialData;
      renderCurrent(FES_PROFILE_INITIAL_PERIOD, {
        isLoading: true,
        loaded: FES_PROFILE_INITIAL_PERIOD,
        total: Math.max(...FES_PROFILE_PERIODS),
      });
      refreshTargetEloDeltas(clearedInitialData, [FES_PROFILE_INITIAL_PERIOD]);
      loadMissingProfilePeriods(
        targetNickname,
        () => mergedData,
        isCurrent,
        (nextData) => {
          mergedData = nextData;
          const selectedPeriod = getSelectedProfilePeriod(content) || FES_PROFILE_INITIAL_PERIOD;
          const renderOptions = getProfileRenderOptions(mergedData);

          renderCurrent(selectedPeriod, renderOptions);
          if (compareEnabled) loadComparePeriod(selectedPeriod, renderOptions);
        }
      ).then((failed) => {
        if (!isCurrent()) return;
        periodsSettled = true;
        periodsFailed = failed;
        renderCurrent(
          getSelectedProfilePeriod(content) || FES_PROFILE_INITIAL_PERIOD,
          getProfileRenderOptions(mergedData)
        );
      });
    } catch (error) {
      if (!isCurrent()) return;
      replaceChildrenFromSafeHtml(
        content,
        `
        <div class="fes-empty">
          <strong>${escapeHtml(t('loadFailed'))}</strong>
          <span>${escapeHtml(error.message || 'Request failed.')}</span>
        </div>
      `
      );
    }
  }

  async function loadMissingProfilePeriods(targetNickname, getMergedData, isCurrent, onData) {
    let failed = false;

    // Keep independent cache hits and failures, but do not flood the upstream
    // queue with three overlapping history/stat requests after first render.
    for (const period of FES_PROFILE_PERIODS.filter(
      (value) => value !== FES_PROFILE_INITIAL_PERIOD
    )) {
      if (!isCurrent()) return failed;
      if (getMergedData()?.periods?.[period]) continue;
      try {
        const periodData = await fetchBackendJson(
          `/player/${encodeURIComponent(targetNickname)}/profile-stats?periods=${period}`
        );

        if (!isCurrent()) return failed;
        const clearedPeriodData = clearUntrustedEloDeltas(periodData, [period]);

        onData(mergeBackendProfileData(getMergedData(), clearedPeriodData));
        enrichProfileEloDeltas(clearedPeriodData, [period])
          .then((enrichedPeriodData) => {
            if (!isCurrent()) return;
            onData(mergeBackendProfileData(getMergedData(), enrichedPeriodData));
          })
          .catch(() => {});
      } catch (error) {
        if (!isCurrent()) return failed;
        failed = true;
        console.warn(
          `[FACEIT ABSOLUTE] profile period failed: nickname=${targetNickname} period=${period} message=${error.message || String(error)}`
        );
      }
    }

    return failed;
  }

  function isCurrentProfileRequest(root, targetNickname) {
    if (faceitAbsoluteNamespace.matchPowerSaving?.isSuspended()) return false;

    return (
      isPlayerStatsEnabled() && root.isConnected && state.currentProfileNickname === targetNickname
    );
  }

  function getSelectedProfilePeriod(content) {
    const card = content.closest?.('.fes-card--profile') || content;
    const period = Number(card.querySelector('.fes-period__button.is-active')?.dataset.period);

    return Number.isFinite(period) ? period : null;
  }

  const ELO_TIMELINE_CACHE_TTL_MS = 60 * 1000;
  const eloTimelineCache = new Map();

  async function enrichProfileEloDeltas(data, periods) {
    const cleanPeriods = periods
      .map((period) => Number(period))
      .filter((period) => Number.isFinite(period) && period > 0);
    const clearedData = clearUntrustedEloDeltas(data, cleanPeriods);
    const playerId = clearedData?.player?.playerId;
    const currentElo = nullableFaceitElo(clearedData?.player?.elo);

    if (!cleanPeriods.length) return data;
    if (!playerId || currentElo === null) return clearedData;

    try {
      const rawTimelineRows = await fetchFaceitEloTimeline(
        playerId,
        Math.max(...cleanPeriods) + 20
      );
      const periodsWithElo = { ...(clearedData.periods || {}) };

      for (const period of cleanPeriods) {
        const periodStats = periodsWithElo[period];
        const eloWindow = pickTimelineWindowEloDelta(
          rawTimelineRows,
          period,
          currentElo,
          periodStats?.eloBaselineMatchId
        );

        if (!eloWindow) continue;

        periodsWithElo[period] = {
          ...periodStats,
          eloDelta: eloWindow.delta,
          eloDeltaSource: FES_PROFILE_ELO_DELTA_SOURCE,
          eloCurrent: eloWindow.current,
          eloBaseline: eloWindow.baseline,
          eloBaselinePeriod: period,
          eloBaselineMatchId: eloWindow.baselineMatchId,
        };
      }

      return {
        ...clearedData,
        periods: periodsWithElo,
      };
    } catch {
      return clearedData;
    }
  }

  function clearUntrustedEloDeltas(data, periods) {
    if (!data?.periods || !periods.length) return data;

    const periodsWithoutFallbackElo = { ...data.periods };

    for (const period of periods) {
      if (!periodsWithoutFallbackElo[period]) continue;

      periodsWithoutFallbackElo[period] = {
        ...periodsWithoutFallbackElo[period],
        eloDelta: null,
        eloDeltaSource: null,
        eloBaseline: null,
      };
    }

    return {
      ...data,
      periods: periodsWithoutFallbackElo,
    };
  }

  async function fetchFaceitEloTimeline(playerId, size) {
    if (!isPlayerStatsEnabled()) return [];
    const cacheKey = `${playerId}:${size}`;
    const cached = eloTimelineCache.get(cacheKey);

    if (cached && cached.expiresAt > Date.now()) return cached.request;
    if (cached) eloTimelineCache.delete(cacheKey);

    const request = new Promise((resolve, reject) => {
      chrome.runtime.sendMessage(
        { type: 'fesFaceitEloTimelineGet', playerId, size },
        (response) => {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message));

            return;
          }
          if (!response?.ok) {
            reject(new Error(response?.error || 'FACEIT timeline request failed'));

            return;
          }
          resolve(pickTimelineRows(response.data));
        }
      );
    }).catch((error) => {
      eloTimelineCache.delete(cacheKey);
      throw error;
    });

    eloTimelineCache.set(cacheKey, {
      request,
      expiresAt: Date.now() + ELO_TIMELINE_CACHE_TTL_MS,
    });

    return request;
  }

  function normalizeTimelineRow(row) {
    return {
      matchId: row?.matchId || row?.match_id || row?.id || null,
      date: nullableNumber(row?.date || row?.played_on || row?.finished_at || row?.created_at),
      elo: nullableNumber(row?.elo ?? row?.faceit_elo ?? row?.faceitElo ?? row?.rating),
    };
  }

  function pickTimelineWindowEloDelta(rawRows, period, currentElo, baselineMatchId) {
    const numericPeriod = Number(period);
    const normalizedCurrentElo = nullableNumber(currentElo);
    const normalizedBaselineMatchId = String(baselineMatchId || '').trim();

    if (
      !Array.isArray(rawRows) ||
      !Number.isInteger(numericPeriod) ||
      numericPeriod <= 0 ||
      normalizedCurrentElo === null ||
      !normalizedBaselineMatchId ||
      !rawRows.length
    ) {
      return null;
    }

    const timelineRows = rawRows.map(normalizeTimelineRow);
    const seenDates = new Set();
    let baseline = null;
    let baselineIndex = -1;

    for (let index = 0; index < timelineRows.length; index += 1) {
      const row = timelineRows[index];

      if (!row.matchId || row.date === null) return null;
      if (seenDates.has(row.date)) return null;
      seenDates.add(row.date);

      if (index > 0 && timelineRows[index - 1].date <= row.date) return null;

      if (row.matchId === normalizedBaselineMatchId) {
        baseline = row;
        baselineIndex = index;
        break;
      }
    }

    const current = timelineRows[0];

    if (!baseline || current.elo === null || baseline.elo === null) return null;
    if (baselineIndex <= 0) return null;
    if (current.elo !== normalizedCurrentElo) return null;

    return {
      delta: current.elo - baseline.elo,
      current: current.elo,
      baseline: baseline.elo,
      baselineMatchId: baseline.matchId || null,
    };
  }

  function pickTimelineRows(data) {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.payload)) return data.payload;
    if (Array.isArray(data?.items)) return data.items;
    if (Array.isArray(data?.payload?.items)) return data.payload.items;
    if (Array.isArray(data?.payload?.results)) return data.payload.results;
    if (Array.isArray(data?.results)) return data.results;
    if (Array.isArray(data?.data)) return data.data;

    return [];
  }

  function nullableNumber(value) {
    if (value === null || value === undefined || value === '') return null;
    const parsed = Number(value);

    return Number.isFinite(parsed) ? parsed : null;
  }

  function nullableFaceitElo(value) {
    const parsed = nullableNumber(value);

    return parsed !== null && parsed >= 1 && parsed <= 10000 ? parsed : null;
  }

  faceitAbsoluteNamespace.registerModule(
    'profileStatsFeature',
    Object.freeze({
      loadProfileStats,
      stopProfileStats,
      pickTimelineWindowEloDelta,
      clearUntrustedEloDeltas,
    })
  );
})();
