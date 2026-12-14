(() => {
  const faceitAbsoluteNamespace = globalThis.FACEIT_ABSOLUTE;

  if (
    !faceitAbsoluteNamespace?.backend ||
    !faceitAbsoluteNamespace?.domUtils ||
    !faceitAbsoluteNamespace?.i18n ||
    !faceitAbsoluteNamespace?.progressRender
  ) {
    throw new Error('[FACEIT ABSOLUTE] demo upload dependencies are not initialized.');
  }

  const {
    fetchBackendJson,
    getBackendHealth,
    createDemoUploadSession,
    uploadDemoFile,
    getDemoUploadStatus,
  } = faceitAbsoluteNamespace.backend;
  const { replaceChildrenFromSafeHtml } = faceitAbsoluteNamespace.domUtils;
  const { t } = faceitAbsoluteNamespace.i18n;
  const { renderProgress } = faceitAbsoluteNamespace.progressRender;
  const DEMO_UPLOAD_EFFECTIVE_MAX_BYTES = 300 * 1024 * 1024;
  let demoUploadCapabilityPromise = null;
  // Зеркалит DEMO_UPLOAD_MAX_ATTEMPTS на сервере (окружение недоступно из
  // контента; при расхождении показываем консервативно то же число).
  const DEMO_UPLOAD_MAX_ATTEMPTS_LABEL = 3;
  const demoUploadStages = Object.freeze({
    sessionCreate: Object.freeze({
      id: 'session_create',
      label: 'Creating upload session',
      internalServerError: 'Backend failed while creating upload session',
    }),
    uploadCreate: Object.freeze({
      id: 'upload_create',
      label: 'Uploading demo',
      internalServerError: 'Backend failed while staging upload',
    }),
    statusGet: Object.freeze({
      id: 'status_get',
      label: 'Checking status',
      internalServerError: 'Backend failed while checking upload status',
    }),
  });

  const dashboards = new Map();
  const powerSaving = faceitAbsoluteNamespace.matchPowerSaving;
  const suspended = () => powerSaving?.isSuspended() === true;
  const isDemosEnabled = () =>
    faceitAbsoluteNamespace.statisticsSettings?.isEnabled('statisticsProfileDemosEnabled') === true;

  function disposeDemoUploadDashboard(root) {
    for (const [activeRoot, dispose] of dashboards) {
      if (!root || root === activeRoot || root.contains?.(activeRoot)) dispose();
    }
  }

  function initializeDemoUploadDashboard(root, nickname) {
    if (suspended() || !isDemosEnabled() || root.isConnected === false) return;
    disposeDemoUploadDashboard(root);
    const input = root.querySelector('.fes-demo-upload input[type="file"]');
    const status = root.querySelector('.fes-demo-upload__status');
    const metrics = {
      queue: root.querySelector('[data-demo-upload-metric="queue"]'),
      parse: root.querySelector('[data-demo-upload-metric="parse"]'),
      result: root.querySelector('[data-demo-upload-metric="result"]'),
    };
    const heatmapRoot = root.querySelector('[data-demo-upload-heatmap]');
    const processingProgress = root.querySelector('[data-demo-upload-processing]');
    const limitMetric = root.querySelector('[data-demo-upload-metric="limit"]');
    let session = null;
    let pollTimer = 0;
    let pendingJobId = null;
    let pollGeneration = 0;
    let capabilitySettled = false;
    let capabilityGeneration = 0;
    let runtimePaused = false;
    let demoUploadsAvailable = false;
    let effectiveLimitBytes = DEMO_UPLOAD_EFFECTIVE_MAX_BYTES;
    let currentJob = null;
    let selectedHeatmapPlayer = '';
    let heatmapRenderId = 0;
    let disposed = false;
    let lifecycleObserver = null;
    const listeners = [];
    const listen = (element, type, handler) => {
      element.addEventListener?.(type, handler);
      listeners.push(() => element.removeEventListener?.(type, handler));
    };
    let currentStage =
      /** @type {{ id: string; label: string; internalServerError: string } | null} */ (null);

    if (!input || !status) return;

    const isDashboardCurrent = () => !disposed && isDemosEnabled() && root.isConnected !== false;
    const setText = (element, value) => {
      if (isDashboardCurrent() && element)
        element.textContent = sanitizeDemoUploadText(
          globalThis.FACEIT_ABSOLUTE.i18n.literal(value)
        );
    };
    const setStatus = (value) => setText(status, value);
    const setUploadProgress = (loaded, total) => {
      if (!isDashboardCurrent()) return;
      replaceChildrenFromSafeHtml(status, renderProgress(loaded, total));
    };
    const setProcessingProgress = (visible) => {
      if (isDashboardCurrent() && processingProgress) processingProgress.hidden = !visible;
    };
    const formatDemoUploadLimit = (bytes = effectiveLimitBytes) =>
      `${Math.floor(Number(bytes || DEMO_UPLOAD_EFFECTIVE_MAX_BYTES) / 1024 / 1024)} MB`;
    const formatDemoUploadTooLarge = () =>
      t('demoUploadTooLarge', { limit: formatDemoUploadLimit() });
    const setEffectiveLimit = (bytes = DEMO_UPLOAD_EFFECTIVE_MAX_BYTES) => {
      const value = Number(bytes);

      effectiveLimitBytes =
        Number.isSafeInteger(value) && value > 0 ? value : DEMO_UPLOAD_EFFECTIVE_MAX_BYTES;
      setText(limitMetric, formatDemoUploadLimit());
    };
    const setStage = (stage) => {
      currentStage = stage;
      setStatus(stage.label);
    };
    const setInputDisabled = (disabled) => {
      if (isDashboardCurrent()) input.disabled = disabled;
    };
    const checkDemoUploadCapability = async () => {
      if (!isDashboardCurrent() || suspended()) return false;
      const generation = capabilityGeneration;

      demoUploadCapabilityPromise ||= getBackendHealth().catch((error) => {
        demoUploadCapabilityPromise = null;
        throw error;
      });
      const health = await demoUploadCapabilityPromise;

      if (!isDashboardCurrent() || generation !== capabilityGeneration) return false;
      const features = health?.features || {};
      const uploadLimit = Number(features.demoUploadMaxBytes || features.uploadMaxBytes);
      const parserLimit = Number(features.demoUploadParserMaxBytes || features.demoParserMaxBytes);
      const limits = [uploadLimit, parserLimit].filter((value) => Number.isSafeInteger(value));

      setEffectiveLimit(limits.length ? Math.min(...limits) : DEMO_UPLOAD_EFFECTIVE_MAX_BYTES);

      return health?.features?.demoUploads === true;
    };
    const markDemoUploadUnavailable = () => {
      demoUploadsAvailable = false;
      setInputDisabled(true);
      setStatus(t('demoUploadBackendUnavailable'));
      setText(metrics.result, t('demoUploadBackendNotDeployed'));
      setProcessingProgress(false);
      setHeatmapContent(null);
    };
    const stopPolling = () => {
      if (pollTimer) clearTimeout(pollTimer);
      pollTimer = 0;
    };
    const dispose = () => {
      if (disposed) return;
      disposed = true;
      stopPolling();
      lifecycleObserver?.disconnect();
      lifecycleObserver = null;
      for (const removeListener of listeners) removeListener();
      listeners.length = 0;
      dashboards.delete(root);
    };

    dashboards.set(root, dispose);
    listeners.push(
      globalThis.FES_EXTENSION_LANGUAGE.subscribe(() => {
        if (!isDashboardCurrent() || suspended()) return;
        globalThis.FACEIT_ABSOLUTE.i18n.refreshLabels(root);
        if (currentJob) renderJob(currentJob);
        else globalThis.FACEIT_ABSOLUTE.i18n.localizeOwned(status);
      })
    );

    if (typeof MutationObserver === 'function' && document.documentElement) {
      lifecycleObserver = new MutationObserver(() => {
        if (!root.isConnected) dispose();
      });
      lifecycleObserver.observe(document.documentElement, { childList: true, subtree: true });
    }
    const failureResultLabel = () => t('demoUploadFailedShort');
    const formatSeconds = (ms) => `${Math.round(Number(ms) / 1000)}s`;
    const formatDemoUploadFailure = (value, stage = currentStage) => {
      const raw = String(value || '');
      const json = raw.match(/\{.*\}$/)?.[0];
      let code = raw;

      if (json) {
        try {
          code = JSON.parse(json).error || raw;
        } catch {
          code = raw;
        }
      }

      if (String(code || '').toLowerCase() === 'internal server error') {
        return stage?.internalServerError || t('demoUploadBackendFailed');
      }

      // Backend failure code → message id.
      const failureCopy = {
        demo_upload_failed: 'demoUploadFailed',
        parser_error: 'demoUploadParseFailed',
        raw_retention_expired: 'demoUploadExpired',
        storage_limit: 'demoUploadStorageFull',
        active_demo_upload_exists: 'demoUploadBusy',
        demo_upload_api_unavailable: 'demoUploadApiUnavailable',
        demo_upload_not_found: 'demoUploadStatusGone',
        upload_session_invalid: 'demoUploadSessionExpired',
        upload_session_required: 'demoUploadSessionExpired',
        auth_required: 'demoUploadConnectFaceit',
        auth_invalid: 'demoUploadConnectFaceit',
        auth_expired: 'demoUploadReconnectFaceit',
        auth_not_configured: 'demoUploadUnavailable',
        player_identity_mismatch: 'demoUploadOwnProfileOnly',
        session_rate_limited: 'demoUploadRateLimited',
        player_not_found: 'demoUploadPlayerNotFound',
        'player not found': 'demoUploadPlayerNotFound',
        invalid_file_name: 'demoUploadFileName',
        unsupported_content_type: 'demoUploadFileType',
        invalid_player_id: 'demoUploadOpenOwnProfile',
        player_id_mismatch: 'demoUploadOpenOwnProfile',
        own_profile_required: 'demoUploadFromOwnProfile',
        explicit_origin_required: 'demoUploadNotConfigured',
        'not found': 'demoUploadRouteNotFound',
      };
      const normalizedCode = String(code || '').toLowerCase();

      if (normalizedCode === 'demo_parse_file_too_large_for_parser') {
        return formatDemoUploadTooLarge();
      }
      const known = failureCopy[normalizedCode];

      if (known) return t(known);

      // Неизвестный код — объясняем и сохраняем причину для диагностики.
      const reason = String(code || '').replaceAll('_', ' ') || 'unknown error';

      return t('demoUploadUnknownFailure', { reason });
    };
    const formatStatus = (job) => {
      const jobStatus = String(job.status || '').toLowerCase();

      // Ретрай идёт — не показываем страшный failure-текст последней попытки.
      if (jobStatus === 'retryable_failed') {
        return t('demoUploadRetrying', {
          attempts: Number(job.attempts || 1),
          max: DEMO_UPLOAD_MAX_ATTEMPTS_LABEL,
        });
      }
      if (job.result?.failureClass) return formatDemoUploadFailure(job.result.failureClass);
      if (job.error) return formatDemoUploadFailure(job.error);
      if (jobStatus === 'terminal_failed') return t('demoUploadFailedPermanently');
      if (jobStatus === 'failed') {
        return formatDemoUploadFailure('demo_upload_failed');
      }
      if (['queued', 'pending', 'uploaded', 'processing', 'active'].includes(jobStatus)) {
        return globalThis.FACEIT_ABSOLUTE.i18n.literal('Processing / parsing');
      }

      return job.status || 'uploaded';
    };
    const formatResult = (job) => {
      if (String(job.status || '').toLowerCase() === 'retryable_failed') {
        return formatStatus(job);
      }
      if (job.result?.failureClass) return formatDemoUploadFailure(job.result.failureClass);
      if (job.error) return formatDemoUploadFailure(job.error);
      if (job.result?.map) {
        return t('demoUploadResultSummary', {
          map: job.result.map,
          players: Array.isArray(job.result.players) ? job.result.players.length : 0,
          samples: job.result.samples || 0,
        });
      }

      if (job.result?.deduped) return t('demoUploadDeduped');

      return job.status || '-';
    };
    const getHeatmapBins = (heatmap) =>
      heatmap?.status === 'ready' && Array.isArray(heatmap.bins)
        ? heatmap.bins.filter(
            (bin) => Number.isFinite(bin.x) && Number.isFinite(bin.y) && Number(bin.weight) > 0
          )
        : [];
    const normalizeHeatmapPlayerToken = (value) =>
      String(value || '')
        .trim()
        .toLowerCase();
    const formatHeatmapTeamLabel = (team) => {
      const value = String(team || '').trim();
      const number = value.match(/^Team\s+([23])$/i)?.[1] || (/^[23]$/.test(value) ? value : '');

      if (number === '2') return globalThis.FACEIT_ABSOLUTE.i18n.literal('Team A');
      if (number === '3') return globalThis.FACEIT_ABSOLUTE.i18n.literal('Team B');

      return value;
    };
    const heatmapPlayerTokens = (player) =>
      [
        player?.steamId,
        player?.playerSteamId,
        player?.playerId,
        player?.name,
        player?.nickname,
        player?.playerName,
        typeof player === 'string' ? player : '',
      ]
        .map(normalizeHeatmapPlayerToken)
        .filter(Boolean);
    const heatmapMatchesPlayer = (heatmap, playerToken) => {
      const token = normalizeHeatmapPlayerToken(playerToken);

      if (!token || !heatmap) return false;

      const tokens = heatmapPlayerTokens({
        steamId: heatmap?.playerSteamId || heatmap?.steamId,
        name: heatmap?.playerName || heatmap?.player,
        nickname: heatmap?.nickname,
      });

      return tokens.length > 0 && tokens.includes(token);
    };
    const normalizeHeatmapPlayers = (job) => {
      const result = job.result || {};
      const players = [
        ...(Array.isArray(result.players) ? result.players : []),
        ...(Array.isArray(result.heatmap?.players) ? result.heatmap.players : []),
      ];
      const seen = new Set();

      return players
        .map((player, index) => {
          const steamId = String(
            player?.steamId || player?.playerSteamId || player?.playerId || ''
          );
          const name = String(player?.nickname || player?.name || player?.playerName || '');
          const token = steamId || name;
          const side = String(player?.side || player?.teamSide || '').toUpperCase();
          const team = formatHeatmapTeamLabel(
            player?.teamName ||
              player?.team ||
              (Number.isFinite(Number(player?.teamNumber)) ? player.teamNumber : '')
          );
          const details = [side, team].filter(Boolean).join(' · ');

          if (!token || seen.has(normalizeHeatmapPlayerToken(token))) return null;
          seen.add(normalizeHeatmapPlayerToken(token));

          return {
            token,
            name,
            label: `${name || `${globalThis.FACEIT_ABSOLUTE.i18n.literal('Игрок')} ${index + 1}`}${details ? ` · ${details}` : ''}`,
          };
        })
        .filter(Boolean);
    };
    const hasRenderableHeatmapPlayer = (job, heatmap, playerToken) => {
      const result = job.result || {};
      const hasRenderableBins = (candidate) => getHeatmapBins(candidate).length > 0;
      const cachedHeatmap = resolveCachedPlayerHeatmap(job, playerToken);

      return (
        (heatmapMatchesPlayer(heatmap, playerToken) && hasRenderableBins(heatmap)) ||
        (heatmapMatchesPlayer(result.heatmap, playerToken) && hasRenderableBins(result.heatmap)) ||
        (heatmapMatchesPlayer(job.heatmap, playerToken) && hasRenderableBins(job.heatmap)) ||
        hasRenderableBins(cachedHeatmap)
      );
    };
    const getRenderableHeatmapPlayers = (job, heatmap) =>
      normalizeHeatmapPlayers(job).filter((player) =>
        hasRenderableHeatmapPlayer(job, heatmap, player.token)
      );
    const hasHeatmapPlayerOption = (job, playerToken) => {
      const token = normalizeHeatmapPlayerToken(playerToken);

      return normalizeHeatmapPlayers(job).some(
        (player) => normalizeHeatmapPlayerToken(player.token) === token
      );
    };
    const resolveSelectedHeatmapPlayer = (job, heatmap) => {
      const players = normalizeHeatmapPlayers(job);
      const preferredPlayer = players.find((player) =>
        heatmapPlayerTokens(player).includes(normalizeHeatmapPlayerToken(nickname))
      );
      const renderablePlayers = getRenderableHeatmapPlayers(job, heatmap);
      const preferredRenderablePlayer = renderablePlayers.find(
        (player) =>
          normalizeHeatmapPlayerToken(player.token) ===
          normalizeHeatmapPlayerToken(preferredPlayer?.token)
      );
      const matchingPlayer = players.find((player) => heatmapMatchesPlayer(heatmap, player.token));

      return (
        preferredRenderablePlayer?.token ||
        renderablePlayers[0]?.token ||
        preferredPlayer?.token ||
        matchingPlayer?.token ||
        heatmapPlayerTokens(heatmap)[0] ||
        players[0]?.token ||
        ''
      );
    };
    const heatmapWithMap = (job, heatmap) => {
      if (!heatmap) return null;
      const result = job.result || {};

      return result.map && !heatmap.map && !heatmap.mapId
        ? { ...heatmap, mapId: result.map }
        : heatmap;
    };
    const resolveCachedPlayerHeatmap = (job, playerToken) => {
      const result = job.result || {};
      const keyed =
        result.heatmapsByPlayer || result.playerHeatmapsBySteamId || result.playerHeatmaps;
      const candidates = [
        ...(Array.isArray(result.heatmaps) ? result.heatmaps : []),
        ...(Array.isArray(result.playerHeatmaps) ? result.playerHeatmaps : []),
      ];

      if (keyed && typeof keyed === 'object' && !Array.isArray(keyed)) {
        for (const [key, heatmap] of Object.entries(keyed)) {
          if (
            normalizeHeatmapPlayerToken(key) === normalizeHeatmapPlayerToken(playerToken) ||
            heatmapMatchesPlayer(heatmap, playerToken)
          ) {
            return heatmapWithMap(job, heatmap);
          }
        }
      }

      return heatmapWithMap(
        job,
        candidates.find((heatmap) => heatmapMatchesPlayer(heatmap, playerToken))
      );
    };
    const resolveHeatmap = (job, playerToken = selectedHeatmapPlayer) => {
      const result = job.result || {};
      const selected = normalizeHeatmapPlayerToken(playerToken);
      const cachedHeatmap = selected ? resolveCachedPlayerHeatmap(job, selected) : null;

      if (cachedHeatmap) return cachedHeatmap;
      if (result.heatmap) {
        if (!selected || heatmapMatchesPlayer(result.heatmap, selected))
          return heatmapWithMap(job, result.heatmap);
      }
      if (job.heatmap && (!selected || heatmapMatchesPlayer(job.heatmap, selected)))
        return heatmapWithMap(job, job.heatmap);
      if (!selected && Array.isArray(result.bins))
        return { status: 'ready', mapId: result.map, bins: result.bins };

      return null;
    };
    const heatColor = (value) => {
      if (value < 0.18) return '#0073ff';
      if (value < 0.38) return '#00dcff';
      if (value < 0.58) return '#00ff6e';
      if (value < 0.78) return '#ffe600';

      return '#ff2d00';
    };
    const missingHeatmapLabel = globalThis.FACEIT_ABSOLUTE.i18n.literal('нет heatmap');
    const formatSideMeta = (sideLabel, sideHeatmap) => {
      const samples = sideHeatmap.samples || sideHeatmap.bins.length || 0;
      const rounds = sideHeatmap.rounds || sideHeatmap.roundCount || 0;
      const cells = sideHeatmap.cells || sideHeatmap.bins.length || 0;
      const deaths = (sideHeatmap.killDeath?.deaths || []).reduce(
        (total, cluster) => total + (Number(cluster.count) || 1),
        0
      );

      if (!samples && !cells) return t('demoHeatmapNoPositions', { side: sideLabel });

      return t('demoHeatmapSummary', { samples, rounds, cells, deaths });
    };
    const normalizeHeatmapMapId = (mapId) =>
      String(mapId || '')
        .trim()
        .toLowerCase()
        .replace(/^de_/, '');
    const heatmapAssetUrl = (path) => {
      if (!path) return '';
      if (/^(?:https?:|data:|chrome-extension:)/i.test(path)) return path;

      const assetPath = String(path).replace(/^\/+/, '');

      return typeof chrome !== 'undefined' && chrome.runtime?.getURL
        ? chrome.runtime.getURL(assetPath)
        : assetPath;
    };
    const getHeatmapMapId = (heatmap) => {
      const map = heatmap?.map;

      return normalizeHeatmapMapId(
        heatmap?.mapId || map?.mapId || map?.id || map?.name || (typeof map === 'string' ? map : '')
      );
    };
    const getHeatmapRadarUrl = (heatmap) => {
      const radarPath =
        heatmap?.map?.radar || heatmap?.map?.image || heatmap?.radar || heatmap?.image;
      const mapId = getHeatmapMapId(heatmap);

      return heatmapAssetUrl(radarPath || (mapId ? `maps/radar/${mapId}.png` : ''));
    };
    const normalizeLegacyHeatmapPoint = (bin, bounds) => {
      const x =
        bounds.maxX === bounds.minX
          ? 512
          : 72 + ((bin.x - bounds.minX) / (bounds.maxX - bounds.minX)) * 880;
      const y =
        bounds.maxY === bounds.minY
          ? 512
          : 72 + ((bin.y - bounds.minY) / (bounds.maxY - bounds.minY)) * 880;

      return { x, y };
    };
    const getSideHeatmap = (heatmap, side) => {
      const key = side.toLowerCase();
      const sideHeatmap = heatmap?.sides?.[key] || heatmap?.binsBySide?.[key];

      return {
        ...(sideHeatmap || {}),
        bins: getHeatmapBins(sideHeatmap || {}),
        killDeath: sideHeatmap?.killDeath || { kills: [], deaths: [] },
      };
    };
    const appendMarkerLine = (group, x1, y1, x2, y2) => {
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');

      line.setAttribute('x1', String(Math.round(x1)));
      line.setAttribute('y1', String(Math.round(y1)));
      line.setAttribute('x2', String(Math.round(x2)));
      line.setAttribute('y2', String(Math.round(y2)));
      group.appendChild(line);
    };
    const renderClusterMarker = (layer, cluster, type) => {
      const x = Math.max(0, Math.min(1024, Number(cluster.x)));
      const y = Math.max(0, Math.min(1024, Number(cluster.y)));
      const count = Math.max(1, Number(cluster.count) || 1);

      if (!Number.isFinite(x) || !Number.isFinite(y)) return;

      const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');

      group.setAttribute(
        'class',
        type === 'kill' ? 'fes-demo-upload__kill-marker' : 'fes-demo-upload__death-marker'
      );
      title.textContent = `${type === 'kill' ? globalThis.FACEIT_ABSOLUTE.i18n.literal('Kills') : globalThis.FACEIT_ABSOLUTE.i18n.literal('Deaths')} x${count}`;
      group.appendChild(title);

      if (type === 'kill') {
        const ring = document.createElementNS('http://www.w3.org/2000/svg', 'circle');

        ring.setAttribute('cx', String(Math.round(x)));
        ring.setAttribute('cy', String(Math.round(y)));
        ring.setAttribute('r', '12');
        group.appendChild(ring);
        appendMarkerLine(group, x - 15, y, x + 15, y);
        appendMarkerLine(group, x, y - 15, x, y + 15);
      } else {
        appendMarkerLine(group, x - 13, y - 13, x + 13, y + 13);
        appendMarkerLine(group, x + 13, y - 13, x - 13, y + 13);
      }

      if (count > 1) {
        const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');

        text.setAttribute('x', String(Math.round(x + 18)));
        text.setAttribute('y', String(Math.round(y + 7)));
        text.textContent = String(count);
        group.appendChild(text);
      }
      layer.appendChild(group);
    };
    const renderHeatmapPanel = (heatmap, sideName, sideHeatmap, maxWeight, metaText) => {
      const wrapper = document.createElement('div');
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
      const filter = document.createElementNS('http://www.w3.org/2000/svg', 'filter');
      const blur = document.createElementNS('http://www.w3.org/2000/svg', 'feGaussianBlur');
      const bins = sideHeatmap.bins;
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;

      for (const bin of bins) {
        if (bin.x < minX) minX = bin.x;
        if (bin.x > maxX) maxX = bin.x;
        if (bin.y < minY) minY = bin.y;
        if (bin.y > maxY) maxY = bin.y;
      }
      const isRadarProjection = heatmap?.projection === 'radar';
      const radarUrl = getHeatmapRadarUrl(heatmap);
      const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
      const underlay = document.createElementNS('http://www.w3.org/2000/svg', 'image');
      const heatLayer = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      const markerLayer = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      const clipPath = document.createElementNS('http://www.w3.org/2000/svg', 'clipPath');
      const clipRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      const heading = document.createElement('div');
      const label = document.createElement('strong');
      const meta = document.createElement('span');
      const filterId = `fes-demo-heatmap-blur-${++heatmapRenderId}`;
      const clipId = `fes-demo-heatmap-clip-${heatmapRenderId}`;

      wrapper.className = 'fes-demo-upload__heatmap-panel';
      heading.className = 'fes-demo-upload__heatmap-panel-head';
      label.textContent = globalThis.FACEIT_ABSOLUTE.i18n.literal(sideName);
      meta.textContent = metaText;
      heading.appendChild(label);
      heading.appendChild(meta);
      svg.setAttribute('viewBox', '0 0 1024 1024');
      svg.setAttribute('role', 'img');
      const heatmapTitle = t('demoHeatmapTitle', {
        side: globalThis.FACEIT_ABSOLUTE.i18n.literal(sideName),
      });

      svg.setAttribute('aria-label', heatmapTitle);
      title.textContent = sideHeatmap.popularPosition?.label || heatmapTitle;
      svg.appendChild(title);
      filter.setAttribute('id', filterId);
      filter.setAttribute('filterUnits', 'userSpaceOnUse');
      filter.setAttribute('x', '0');
      filter.setAttribute('y', '0');
      filter.setAttribute('width', '1024');
      filter.setAttribute('height', '1024');
      blur.setAttribute('stdDeviation', '8');
      filter.appendChild(blur);
      clipPath.setAttribute('id', clipId);
      clipRect.setAttribute('x', '0');
      clipRect.setAttribute('y', '0');
      clipRect.setAttribute('width', '1024');
      clipRect.setAttribute('height', '1024');
      clipPath.appendChild(clipRect);
      defs.appendChild(filter);
      defs.appendChild(clipPath);
      svg.appendChild(defs);
      if (radarUrl) {
        underlay.setAttribute('href', radarUrl);
        underlay.setAttributeNS('http://www.w3.org/1999/xlink', 'href', radarUrl);
        underlay.setAttribute('x', '0');
        underlay.setAttribute('y', '0');
        underlay.setAttribute('width', '1024');
        underlay.setAttribute('height', '1024');
        underlay.setAttribute('preserveAspectRatio', 'xMidYMid meet');
        svg.appendChild(underlay);
      }
      heatLayer.setAttribute('filter', `url(#${filterId})`);
      heatLayer.setAttribute('clip-path', `url(#${clipId})`);
      markerLayer.setAttribute('clip-path', `url(#${clipId})`);

      for (const bin of [...bins].sort(
        (a, b) => (Number(a.weight) || 0) - (Number(b.weight) || 0)
      )) {
        const weight = Number(bin.weight) || 0;
        const value = Math.min(1, weight / maxWeight);
        const point = isRadarProjection
          ? { x: Math.max(0, Math.min(1024, bin.x)), y: Math.max(0, Math.min(1024, bin.y)) }
          : normalizeLegacyHeatmapPoint(bin, { minX, maxX, minY, maxY });
        const glow = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        const radius = 34 + Math.sqrt(value) * 24;

        glow.setAttribute('cx', String(Math.round(point.x)));
        glow.setAttribute('cy', String(Math.round(point.y)));
        glow.setAttribute('r', String(Math.round(radius)));
        glow.setAttribute('fill', heatColor(value));
        glow.setAttribute('fill-opacity', String(Math.min(0.82, 0.22 + value * 0.58)));
        heatLayer.appendChild(glow);
      }

      svg.appendChild(heatLayer);
      for (const cluster of sideHeatmap.killDeath.kills || []) {
        renderClusterMarker(markerLayer, cluster, 'kill');
      }
      for (const cluster of sideHeatmap.killDeath.deaths || []) {
        renderClusterMarker(markerLayer, cluster, 'death');
      }
      svg.appendChild(markerLayer);
      wrapper.appendChild(heading);
      wrapper.appendChild(svg);

      return wrapper;
    };
    const hasClusters = (sides, key) =>
      sides.some((side) => (side.killDeath?.[key] || []).length > 0);
    const renderHeatmapLegend = (sides) => {
      const legend = document.createElement('div');
      const items = [
        [
          globalThis.FACEIT_ABSOLUTE.i18n.literal('Плотность позиций: мало -> много'),
          'linear-gradient(90deg, #0073ff, #00ff6e, #ffe600, #ff2d00)',
        ],
      ];

      if (hasClusters(sides, 'kills'))
        items.push([globalThis.FACEIT_ABSOLUTE.i18n.literal('Килл: где умер враг'), '#ff7a22']);
      if (hasClusters(sides, 'deaths'))
        items.push([globalThis.FACEIT_ABSOLUTE.i18n.literal('Смерть: где умер игрок'), '#9c5cff']);
      items.push([
        globalThis.FACEIT_ABSOLUTE.i18n.literal('Серый: freeze-time не учитывается'),
        '#aab2bb',
      ]);

      legend.className = 'fes-demo-upload__heatmap-legend';
      items.forEach(([text, color]) => {
        const item = document.createElement('span');
        const swatch = document.createElement('i');

        swatch.setAttribute('aria-hidden', 'true');
        swatch.style.background = color;
        item.appendChild(swatch);
        item.appendChild(document.createTextNode(text));
        legend.appendChild(item);
      });

      return legend;
    };
    const renderHeatmapPlayerSelect = (job, heatmap) => {
      const players = normalizeHeatmapPlayers(job);

      if (players.length < 2) return null;
      if (!selectedHeatmapPlayer)
        selectedHeatmapPlayer = resolveSelectedHeatmapPlayer(job, heatmap);

      const label = document.createElement('label');
      const select = document.createElement('select');

      label.className = 'fes-demo-upload__player';
      label.appendChild(document.createTextNode(globalThis.FACEIT_ABSOLUTE.i18n.literal('Игрок')));
      for (const player of players) {
        const option = document.createElement('option');
        const hasHeatmap = hasRenderableHeatmapPlayer(job, heatmap, player.token);

        option.value = player.token;
        option.setAttribute('data-fes-user-content', '');
        option.textContent = hasHeatmap ? player.label : `${player.label} · ${missingHeatmapLabel}`;
        option.disabled = false;
        option.selected =
          normalizeHeatmapPlayerToken(player.token) ===
          normalizeHeatmapPlayerToken(selectedHeatmapPlayer);
        select.appendChild(option);
      }
      select.addEventListener('change', () => {
        if (!isDashboardCurrent()) return;
        selectedHeatmapPlayer = select.value;
        if (currentJob) renderResult(currentJob);
      });
      label.appendChild(select);

      return label;
    };
    const renderHeatmapEmpty = (job, heatmap, message) => {
      const wrapper = document.createElement('div');
      const playerSelect = renderHeatmapPlayerSelect(job, heatmap);
      const empty = document.createElement('div');

      wrapper.className = 'fes-demo-upload__heatmap-preview';
      empty.className = 'fes-demo-upload__heatmap-empty';
      empty.textContent = message;
      if (playerSelect) wrapper.appendChild(playerSelect);
      wrapper.appendChild(empty);

      return wrapper;
    };
    const renderHeatmapResult = (job, heatmap, bins) => {
      const wrapper = document.createElement('div');
      const playerSelect = renderHeatmapPlayerSelect(job, heatmap);
      const tSide = getSideHeatmap(heatmap, 't');
      const ctSide = getSideHeatmap(heatmap, 'ct');
      const sideBinsAvailable = tSide.bins.length || ctSide.bins.length;
      const fallbackSide = { bins, killDeath: { kills: [], deaths: [] } };
      const maxWeight = Math.max(
        ...[...(sideBinsAvailable ? [...tSide.bins, ...ctSide.bins] : bins)].map(
          (bin) => Number(bin.weight) || 0
        ),
        1
      );
      const panels = document.createElement('div');

      wrapper.className = 'fes-demo-upload__heatmap-preview';
      panels.className = 'fes-demo-upload__heatmap-panels';
      if (playerSelect) wrapper.appendChild(playerSelect);
      panels.appendChild(
        renderHeatmapPanel(
          heatmap,
          'T side',
          sideBinsAvailable ? tSide : fallbackSide,
          maxWeight,
          formatSideMeta('T', sideBinsAvailable ? tSide : fallbackSide)
        )
      );
      panels.appendChild(
        renderHeatmapPanel(
          heatmap,
          'CT side',
          sideBinsAvailable ? ctSide : { bins: [], killDeath: { kills: [], deaths: [] } },
          maxWeight,
          formatSideMeta('CT', sideBinsAvailable ? ctSide : { bins: [] })
        )
      );
      wrapper.appendChild(panels);
      wrapper.appendChild(renderHeatmapLegend([tSide, ctSide]));

      return wrapper;
    };
    const heatmapDiagnostic = (job, heatmap, heatmapBins) => {
      if (!job.result?.map) return '';
      if (
        !heatmap ||
        heatmap.status === 'missing' ||
        heatmap.status !== 'ready' ||
        !heatmapBins.length
      )
        return globalThis.FACEIT_ABSOLUTE.i18n.literal(
          'Для этого демо или выбранного игрока нет per-player heatmap. Запустите reparse или откройте более новую обработку демо.'
        );

      return '';
    };
    const setHeatmapContent = (node) => {
      if (!isDashboardCurrent() || !heatmapRoot) return;
      heatmapRoot.textContent = '';
      if (!node) {
        heatmapRoot.hidden = true;

        return;
      }
      heatmapRoot.hidden = false;
      heatmapRoot.appendChild(node);
    };
    const renderResult = (job) => {
      currentJob = job;
      let heatmap = resolveHeatmap(job);
      let heatmapBins = getHeatmapBins(heatmap);

      setText(metrics.result, formatResult(job));
      if (!hasHeatmapPlayerOption(job, selectedHeatmapPlayer)) selectedHeatmapPlayer = '';
      if (!selectedHeatmapPlayer)
        selectedHeatmapPlayer = resolveSelectedHeatmapPlayer(job, heatmap);
      if (selectedHeatmapPlayer) {
        heatmap = resolveHeatmap(job, selectedHeatmapPlayer);
        heatmapBins = getHeatmapBins(heatmap);
      }
      if (heatmapBins.length > 0) {
        setHeatmapContent(renderHeatmapResult(job, heatmap, heatmapBins));

        return;
      }

      const diagnostic = heatmapDiagnostic(job, heatmap, heatmapBins);

      setHeatmapContent(diagnostic ? renderHeatmapEmpty(job, heatmap, diagnostic) : null);
    };
    const isTerminal = (jobStatus) =>
      ['complete', 'completed', 'terminal_failed', 'failed', 'failure', 'error'].includes(
        String(jobStatus || '').toLowerCase()
      );
    const renderJob = (job) => {
      if (!isDashboardCurrent()) return;
      const parseDurationMs = [
        job.parse_duration_ms,
        job.result?.metrics?.parserTotalDurationMs,
        job.result?.metrics?.parserAttemptDurationMs,
      ].find((value) => Number.isFinite(value) && value >= 0);

      setText(
        metrics.queue,
        job.queue_duration_ms ? formatSeconds(job.queue_duration_ms) : job.status
      );
      setText(
        metrics.parse,
        parseDurationMs !== undefined ? formatSeconds(parseDurationMs) : job.status
      );
      renderResult(job);
      setStatus(formatStatus(job));
      setProcessingProgress(!isTerminal(job.status));
    };
    const poll = async (jobId) => {
      pendingJobId = jobId;
      if (suspended()) return;
      const generation = ++pollGeneration;

      if (!session || !isDashboardCurrent()) {
        dispose();

        return;
      }
      try {
        setStage(demoUploadStages.statusGet);
        const job = await getDemoUploadStatus({
          jobId,
          uploadSessionId: session.uploadSessionId,
          uploadSessionToken: session.uploadSessionToken,
        });

        if (generation !== pollGeneration) return;
        if (!isDashboardCurrent()) {
          dispose();

          return;
        }
        renderJob(job);
        if (!isTerminal(job.status)) {
          pollTimer = setTimeout(() => poll(jobId), 2500);
        } else {
          pendingJobId = null;
          lifecycleObserver?.disconnect();
          lifecycleObserver = null;
        }
      } catch (error) {
        if (generation !== pollGeneration) return;
        pendingJobId = null;
        if (!isDashboardCurrent()) {
          dispose();

          return;
        }
        setStatus(formatDemoUploadFailure(error.message || 'Demo upload status failed'));
        setProcessingProgress(false);
        setHeatmapContent(null);
      }
    };

    setInputDisabled(true);
    setStatus(t('demoUploadCheckingBackend'));
    setEffectiveLimit();
    setProcessingProgress(false);
    const loadCapability = () => {
      const generation = ++capabilityGeneration;
      const current = () => generation === capabilityGeneration && isDashboardCurrent();

      checkDemoUploadCapability()
        .then((available) => {
          if (!current()) return;
          capabilitySettled = true;
          if (!available) {
            markDemoUploadUnavailable();

            return;
          }

          demoUploadsAvailable = true;
          setInputDisabled(false);
          setStatus(t('demoUploadWaiting'));
        })
        .catch(() => {
          if (!current()) return;
          capabilitySettled = true;
          markDemoUploadUnavailable();
        });
    };

    loadCapability();
    const unsubscribe = powerSaving?.subscribe(() => {
      if (suspended()) {
        if (runtimePaused) return;
        runtimePaused = true;
        capabilityGeneration += 1;
        pollGeneration += 1;
        stopPolling();
        lifecycleObserver?.disconnect();

        return;
      }
      if (!runtimePaused) return;
      runtimePaused = false;
      if (!isDashboardCurrent()) return dispose();
      lifecycleObserver?.observe(document.documentElement, { childList: true, subtree: true });
      if (!capabilitySettled) loadCapability();
      if (pendingJobId) void poll(pendingJobId);
    });

    if (unsubscribe) listeners.push(unsubscribe);

    // Drag&drop: зона принимает файлы перетаскиванием — тот же путь, что и
    // выбор через input (drop -> files -> событие change).
    const dropZone = input.closest('.fes-demo-upload__drop');

    if (dropZone instanceof HTMLElement) {
      listen(dropZone, 'dragenter', (event) => {
        if (!isDashboardCurrent()) return;
        event.preventDefault();
        dropZone.classList.add('is-dragging');
      });
      listen(dropZone, 'dragover', (event) => {
        if (isDashboardCurrent()) event.preventDefault();
      });
      listen(dropZone, 'dragleave', (event) => {
        if (!isDashboardCurrent()) return;
        if (event.relatedTarget instanceof Node && dropZone.contains(event.relatedTarget)) return;
        dropZone.classList.remove('is-dragging');
      });
      listen(dropZone, 'drop', (event) => {
        if (!isDashboardCurrent()) return;
        event.preventDefault();
        dropZone.classList.remove('is-dragging');
        const dropped = event.dataTransfer?.files?.[0];

        if (!dropped) return;
        input.files = event.dataTransfer.files;
        input.dispatchEvent(new Event('change'));
      });
    }

    listen(input, 'change', async () => {
      if (!isDashboardCurrent() || suspended()) return;
      const file = input.files?.[0];

      stopPolling();
      pollGeneration += 1;
      pendingJobId = null;
      currentJob = null;
      selectedHeatmapPlayer = '';
      setHeatmapContent(null);
      setProcessingProgress(false);
      if (!file) return;
      if (!demoUploadsAvailable) {
        markDemoUploadUnavailable();
        input.value = '';

        return;
      }
      if (Number(file.size || 0) > effectiveLimitBytes) {
        setStatus(formatDemoUploadTooLarge());
        setText(metrics.result, failureResultLabel());
        input.value = '';

        return;
      }

      try {
        setInputDisabled(true);
        const profile = await fetchBackendJson(
          `/player/${encodeURIComponent(nickname)}/profile-stats?periods=5`
        );

        if (!isDashboardCurrent()) return;
        setStage(demoUploadStages.sessionCreate);
        session = await createDemoUploadSession({
          nickname,
          visibleNickname: nickname,
          playerId: profile?.player?.playerId,
        });
        if (!isDashboardCurrent()) return;
        setStage(demoUploadStages.uploadCreate);
        setText(metrics.result, 'uploading');
        setUploadProgress(0, file.size || 0);
        const job = await uploadDemoFile({
          uploadSessionId: session.uploadSessionId,
          uploadSessionToken: session.uploadSessionToken,
          fileName: file.name,
          contentType: file.type || 'application/octet-stream',
          bytes: file,
          onProgress: ({ loaded, total }) => setUploadProgress(loaded, total || file.size || 0),
        });

        if (!isDashboardCurrent()) return;
        setUploadProgress(file.size || 1, file.size || 1);
        setStatus(globalThis.FACEIT_ABSOLUTE.i18n.literal('Processing / parsing'));
        setProcessingProgress(true);
        renderJob(job);
        if (job.jobId) poll(job.jobId);
      } catch (error) {
        if (!isDashboardCurrent()) return;
        setStatus(formatDemoUploadFailure(error.message || 'Demo upload failed'));
        setText(metrics.result, 'failed');
        setProcessingProgress(false);
        setHeatmapContent(null);
      } finally {
        if (isDashboardCurrent()) {
          setInputDisabled(!demoUploadsAvailable);
          input.value = '';
        }
      }
    });
  }

  function sanitizeDemoUploadText(value) {
    return String(value || '-')
      .split(/\r?\n/, 1)[0]
      .replace(/\s+at\s+.*/i, '')
      .slice(0, 120);
  }

  faceitAbsoluteNamespace.registerModule(
    'demoUploadFeature',
    Object.freeze({
      initializeDemoUploadDashboard,
      disposeDemoUploadDashboard,
      hasDemoUploadDashboard: (root) => dashboards.has(root),
    })
  );
})();
