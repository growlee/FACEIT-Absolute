(() => {
  const faceitAbsoluteNamespace = (globalThis.FACEIT_ABSOLUTE ||= {});
  const { config, backend, domUtils, i18n, profileRender, demoUploadFeature, routeUtils } =
    faceitAbsoluteNamespace;

  if (
    !config ||
    !backend ||
    !domUtils ||
    !i18n ||
    !profileRender ||
    !demoUploadFeature ||
    !routeUtils
  ) {
    throw new Error(
      '[FACEIT ABSOLUTE] profile encounters dependencies must load before features/profile-encounters.js'
    );
  }

  const { demoUploadDashboardEnabled: FES_DEMO_UPLOAD_DASHBOARD_ENABLED } = config;

  const fetchBackendJson = (...args) =>
    faceitAbsoluteNamespace.pageDiagnostics
      ? faceitAbsoluteNamespace.pageDiagnostics.trackRequest('encounters', () =>
          backend.fetchBackendJson(...args)
        )
      : backend.fetchBackendJson(...args);
  const { replaceChildrenFromSafeHtml } = domUtils;
  const { t, escapeHtml } = i18n;
  const { renderDemoUploadShell, renderLoadingProgress, renderResults } = profileRender;
  const { initializeDemoUploadDashboard } = demoUploadFeature;
  const { getOwnNicknameFromFaceitPage, getOwnNicknameFromFaceitSession } = routeUtils;

  const ENCOUNTER_POLL_DEADLINE_MS = 5 * 60 * 1000;
  const encounterLoads = new Map();
  const isSectionEnabled = (section) =>
    faceitAbsoluteNamespace.statisticsSettings?.isEnabled(
      section === 'demos' ? 'statisticsProfileDemosEnabled' : 'statisticsProfileEncountersEnabled'
    ) === true;

  const suspended = () => faceitAbsoluteNamespace.matchPowerSaving?.isSuspended() === true;

  async function resolveProfileSection(targetNickname) {
    await faceitAbsoluteNamespace.statisticsSettings?.ready;
    if (suspended() || (!isSectionEnabled('demos') && !isSectionEnabled('encounters'))) return null;
    const myNickname = getOwnNicknameFromFaceitPage() || (await getOwnNicknameFromFaceitSession());

    if (suspended() || !myNickname) return null;
    const section =
      myNickname.toLowerCase() === targetNickname.toLowerCase() ? 'demos' : 'encounters';

    return isSectionEnabled(section) && (section !== 'demos' || FES_DEMO_UPLOAD_DASHBOARD_ENABLED)
      ? section
      : null;
  }

  function stopEncounterStats(root, preserveDashboard = false) {
    for (const [activeRoot, load] of encounterLoads) {
      if (root && root !== activeRoot && !root.contains?.(activeRoot)) continue;
      load.stopped = true;
      clearTimeout(load.timer);
      encounterLoads.delete(activeRoot);
      if (!preserveDashboard) demoUploadFeature.disposeDemoUploadDashboard?.(activeRoot);
    }
  }

  async function loadEncounterStats(root, targetNickname) {
    const diagnosticOrigin = faceitAbsoluteNamespace.pageDiagnostics?.capture();

    await faceitAbsoluteNamespace.statisticsSettings?.ready;
    if (!isSectionEnabled('demos') && !isSectionEnabled('encounters')) return;
    if (!isEncounterContextCurrent(root, targetNickname)) return;
    stopEncounterStats(root);
    const load = { stopped: false, timer: 0, section: null };

    encounterLoads.set(root, load);
    const isCurrent = () =>
      !load.stopped &&
      isEncounterContextCurrent(root, targetNickname) &&
      (load.section
        ? isSectionEnabled(load.section)
        : isSectionEnabled('demos') || isSectionEnabled('encounters'));
    const content = root.querySelector('.fes-content');

    try {
      const myNickname =
        getOwnNicknameFromFaceitPage() || (await getOwnNicknameFromFaceitSession());

      if (!isCurrent()) return;
      if (!myNickname) {
        replaceChildrenFromSafeHtml(
          content,
          `
          <div class="fes-empty">
            <strong>${escapeHtml(t('setupRequired'))}</strong>
            <span>${escapeHtml(t('setupRequiredBody'))}</span>
          </div>
        `
        );
        if (root.dataset.fesOwnNicknameRetry !== 'true') {
          root.dataset.fesOwnNicknameRetry = 'true';
          const retryUntil = Date.now() + 8000;
          const retry = () => {
            if (!isCurrent() || Date.now() >= retryUntil) return;
            if (getOwnNicknameFromFaceitPage()) {
              return loadEncounterStats(root, targetNickname);
            }
            load.timer = setTimeout(retry, 500);
          };

          load.timer = setTimeout(retry, 500);
        }

        return;
      }

      load.section =
        myNickname.toLowerCase() === targetNickname.toLowerCase() ? 'demos' : 'encounters';
      if (!isCurrent()) {
        root.hidden = true;

        return;
      }
      root.hidden = false;
      if (myNickname.toLowerCase() === targetNickname.toLowerCase()) {
        if (FES_DEMO_UPLOAD_DASHBOARD_ENABLED) {
          replaceChildrenFromSafeHtml(root, renderDemoUploadShell());
          initializeDemoUploadDashboard(root, targetNickname);

          return;
        }

        replaceChildrenFromSafeHtml(
          content,
          `
          <div class="fes-empty">
            <strong>${escapeHtml(t('ownProfile'))}</strong>
            <span>${escapeHtml(t('ownProfileBody'))}</span>
          </div>
        `
        );

        return;
      }

      renderLoadingProgress(content, 0, 1);
      const data = await fetchEncounters(myNickname, targetNickname, content, isCurrent);

      if (!data || !isCurrent()) return;
      const rows = data.rows || [];

      if (!rows.length) {
        replaceChildrenFromSafeHtml(
          content,
          `
          <div class="fes-empty">
            <strong>${escapeHtml(t('noMatches'))}</strong>
            <span>${escapeHtml(t('noMatchesBody', { nickname: targetNickname }))}</span>
          </div>
        `
        );
        faceitAbsoluteNamespace.pageDiagnostics?.ready('encounters', diagnosticOrigin);

        return;
      }

      renderResults(content, rows, {
        isLoading: false,
        loaded: rows.length,
        total: normalizeEncounterTotal(data.total, rows.length),
      });
      faceitAbsoluteNamespace.pageDiagnostics?.ready('encounters', diagnosticOrigin);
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

  // A first scan with many shared matches outlasts one 20-second request: the API
  // answers 202 with progress while it keeps scanning, and the card polls it.
  async function fetchEncounters(myNickname, targetNickname, content, isCurrent) {
    const path = `/encounters?me=${encodeURIComponent(myNickname)}&target=${encodeURIComponent(targetNickname)}&pending=1`;
    const deadline = Date.now() + ENCOUNTER_POLL_DEADLINE_MS;
    let data = await fetchBackendJson(path);

    while (data?.status === 'pending') {
      if (!isCurrent()) return null;
      if (Date.now() >= deadline) throw new Error('Request timed out.');
      const loaded = Number(data.progress?.loaded);
      const total = Number(data.progress?.total);

      if (Number.isSafeInteger(total) && total > 0 && Number.isSafeInteger(loaded))
        renderLoadingProgress(content, Math.min(Math.max(loaded, 0), total), total);
      const delay = Math.min(Math.max(Number(data.retryAfterMs) || 0, 1000), 10000);

      await new Promise((resolve) => setTimeout(resolve, delay));
      if (!isCurrent()) return null;
      data = await fetchBackendJson(path);
    }

    return data;
  }

  function isEncounterContextCurrent(root, targetNickname) {
    if (suspended()) return false;
    const profileRoot = root?.closest?.('[data-fes-profile-nickname]');

    return Boolean(
      root?.isConnected &&
      profileRoot?.isConnected &&
      profileRoot.dataset.fesProfileNickname ===
        String(targetNickname || '')
          .trim()
          .toLowerCase()
    );
  }

  function normalizeEncounterTotal(value, rowCount) {
    const total = Number(value);

    return Number.isSafeInteger(total) && total >= rowCount ? total : rowCount;
  }

  faceitAbsoluteNamespace.registerModule(
    'profileEncountersFeature',
    Object.freeze({ loadEncounterStats, stopEncounterStats, resolveProfileSection })
  );
})();
