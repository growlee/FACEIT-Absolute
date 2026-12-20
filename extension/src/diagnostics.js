(() => {
  // Packager stamps these literals: an orphaned content script must identify
  // its own bytes rather than read the new worker's manifest after an update.
  const version = '2.1.0'; // diagnostic-version
  const build = 'source-background-diagnostics-v1'; // diagnostic-build
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const enums = {
    chat_kind: ['map', 'auto', 'auto-all', 'manual'],
    chat_channel: ['team', 'all'],
    map_id: [
      'dust2',
      'mirage',
      'inferno',
      'ancient',
      'nuke',
      'anubis',
      'overpass',
      'train',
      'vertigo',
    ],
    chat_stage: ['discovery', 'eligibility', 'delivery'],
    chat_outcome: ['pending', 'confirmed', 'not-sent', 'unknown'],
    chat_reason: [
      'no-map',
      'veto-visible',
      'disabled',
      'empty',
      'already-confirmed',
      'no-input',
      'room-owner-changed',
      'team-chat-unavailable',
      'delivery-timeout',
      'confirmed-after-timeout',
      'confirmed-before-dispatch',
      'dispatch-suppressed',
      'composer-has-draft-or-attachment',
      'dispatch-failed',
      'native-value-setter',
      'wrong-button',
      'cross-tab-claim',
      'composer-changed',
      'send-button-click',
      'send-enter-keydown',
      'confirmed',
      'dispatch-start',
      'delivery-attempt',
      'attempts-exhausted',
      'route-discarded',
    ],
    render_state: [
      'disabled',
      'not-profile',
      'visibility-filtered',
      'no-active-image',
      'settings-loading',
      'settings-error',
      'image-selected',
      'profile-layer-missing',
    ],
    background_reason: [
      'account-changed',
      'revision-changed',
      'disconnected',
      'superseded',
      'context-invalidated',
    ],
    background_phase: ['settings', 'prepare', 'upload', 'start', 'chunks', 'commit'],
    identity_source: [
      'browser-cache',
      'faceit',
      'cache',
      'network',
      'in-flight',
      'fresh-cache',
      'stale-fallback',
      'index',
      'index-verified',
      'player-index',
      'player-index-miss',
    ],
    surface: ['profile', 'popup', 'library'],
    page_type: ['profile', 'lobby', 'matchmaking', 'library', 'other'],
    material: ['normal', 'glass', 'none'],
    // profile-render is the label (up to 3.3.1) shared by the four profile handlers below.
    handler: [
      'route-mutations',
      'route-change',
      'profile-render',
      'profile-mount',
      'profile-background',
      'profile-surface-marks',
      'profile-glass',
      'profile-stats',
      'scroll',
      'other',
    ],
    request_kind: ['profile', 'stats', 'encounters', 'config', 'other'],
    navigation_type: ['navigate', 'reload', 'back_forward', 'prerender', 'unknown'],
    block: ['profile', 'stats', 'encounters', 'lobby'],
    measurement_scope: ['page', 'extension'],
    producer: ['content', 'popup', 'worker'],
    source: ['owner', 'own-fallback', 'native-faceit', 'try-on'],
    visibility: ['all', 'friends', 'own'],
    media_type: ['video/mp4', 'image/gif', 'image/webp', 'image/png', 'image/jpeg', 'unknown'],
    selected: ['original', 'preview', 'poster', 'none'],
    reason: [
      'animation-allowed',
      'local-motion-disabled',
      'system-reduced-motion',
      'premium-inactive',
      'static-media',
      'poster-unavailable',
      'owner-visible',
      'owner-filtered',
      'owner-empty',
      'fallback-disabled',
      'fallback-empty',
      'settings-loading',
      'extension-disabled',
      'route-changed',
      'media-changed',
      'popup-preview-policy',
      'document-hidden',
      'panel-hidden',
      'playing',
      'paused',
      'network-or-decode',
      'timeout',
      'play-rejected',
      'time-advanced',
      'time-not-advanced',
      'time-inconclusive',
      'request-superseded',
      'revision-older',
      'revision-missing',
      'accepted',
      'unchanged',
      'controls-preserved',
      'transport',
      'invalid-response',
      'http-error',
      'reconciled',
      'snapshot',
      'user-action',
      'statistics-missing',
      'callback-mismatch',
    ],
    // FACEIT login funnel: which step ended and the server's coded outcome.
    auth_step: ['start', 'callback', 'finalize', 'status'],
    auth_error: [
      'access_denied',
      'oauth_denied',
      'oauth_code_missing',
      'oauth_exchange_failed',
      'auth_not_found',
      'auth_expired',
      'other',
    ],
    read_source: ['network', 'fresh-cache', 'stale-fallback'],
    operation: ['upload', 'apply', 'save', 'read'],
    outcome: ['pending', 'accepted', 'rejected', 'unknown', 'discarded'],
    evidence: ['unobserved', 'clock-only'],
    gpu_adapter: ['hardware', 'software', 'none', 'unsupported'],
    error_name: [
      'AbortError',
      'NotAllowedError',
      'NotSupportedError',
      'NetworkError',
      'EncodingError',
      'UnknownError',
    ],
  };
  const numbers = [
    'chat_attempt',
    'discovery_attempt',
    'request_seq',
    'customization_ms',
    'identity_cache_ms',
    'identity_queue_ms',
    'identity_pacing_ms',
    'identity_faceit_ms',
    'identity_retry_ms',
    'identity_joined_ms',
    'route_seq',
    'viewport_width',
    'viewport_height',
    'duration_ms',
    'elapsed_ms',
    'frame_gap_max_ms',
    'frame_gap_count',
    'scroll_delta_max',
    'scroll_samples',
    'content_height_delta_max',
    'content_width_delta_max',
    'handler_max_ms',
    'handler_count',
    'long_frame_count',
    'long_frame_max_ms',
    'long_frame_total_ms',
    'long_frame_blocking_ms',
    'long_frame_script_ms',
    'long_frame_forced_ms',
    'long_frame_render_ms',
    'long_frame_style_layout_ms',
    'device_pixel_ratio',
    'request_count',
    'error_count',
    'timeout_count',
    'ready_ms',
    'sample_count',
    'window_ms',
    'navigation_duration_ms',
    'revision',
    'expected_revision',
    'accepted_revision',
    'current_revision',
    'http_status',
    'media_error',
    'ready_state',
    'network_state',
    'time_before',
    'time_after',
  ];
  const booleans = [
    'map_enabled',
    'message_present',
    'background_active',
    'viewer_connected',
    'viewer_offline',
    'viewer_own_available',
    'viewer_invalidated',
    'statistics_enabled',
    'encounters_enabled',
    'animated_background',
    'live_rim',
    'animated',
    'motion_disabled',
    'reduced_motion',
    'fallback_enabled',
    'settings_ready',
    'extension_enabled',
    'owner_available',
    'premium_active',
    'paused',
    'conflict',
  ];
  const serverErrors = new Set([
    'profile_revision_precondition_failed',
    'profile_revision_precondition_required',
    'profile_revision_precondition_invalid',
    'profile_background_submissions_disabled',
    'profile_backgrounds_disabled',
    'profile_asset_file_missing',
    'profile_asset_upload_overloaded',
    'profile_asset_upload_body_timeout',
    'auth_invalid',
    'auth_expired',
    'auth_revoked',
    'auth_verification_unavailable',
    'stale_revision',
    'revision_conflict',
    'profile_revision_conflict',
    'auth_required',
    'reconnect_required',
    'feature_unavailable',
    'asset_unavailable',
    'invalid_response',
    'backend_unavailable',
    'reconciliation_required',
    'profile_mutation_pending',
    'mutation_outcome_unknown',
    'extension_timeout',
    'extension_unavailable',
    'bridge_error',
    'faceit_player_id_mismatch',
    'profile_font_missing',
    'profile_mutation_id_invalid',
    'profile_mutation_rejected',
    'profile_background_conversion_failed',
    'profile_background_job_interrupted',
    'profile_asset_duration_ms_invalid',
    'profile_asset_invalid_data',
    'profile_asset_keep_audio_invalid',
    'profile_asset_mime_mismatch',
    'profile_asset_start_ms_invalid',
    'profile_asset_too_large',
    'profile_asset_unsupported_type',
    'invalid_asset_descriptor',
    'invalid_settings',
    'invalid_request',
  ]);
  // Profile save validation answers with English sentences; keep only their class.
  /** @type {Array<[RegExp, string]>} */
  const serverErrorClasses = [
    [/^asset_descriptor\b/, 'invalid_asset_descriptor'],
    [
      /^(?:settings\b|visibility\b|local profile settings\b|unsupported profile background\b|profileBackground|showOwnBackground)/,
      'invalid_settings',
    ],
    [/^(?:body must\b|auth_session\b|client_id\b|faceit_player_id\b)/, 'invalid_request'],
  ];

  /**
   * @param {unknown} value Server `error` field.
   * @returns {string | undefined} Allowlisted code, a validation class, `other`, or nothing.
   */
  function serverErrorCode(value) {
    if (typeof value !== 'string' || !value) return undefined;
    if (serverErrors.has(value)) return value;

    return serverErrorClasses.find(([pattern]) => pattern.test(value))?.[1] || 'other';
  }

  /**
   * @param {Record<string, any>} value Untrusted structured fields.
   * @returns {Record<string, any>} Allowlisted fields.
   */
  function clean(value = {}) {
    /** @type {Record<string, any>} */
    const result = {};

    if (!value || typeof value !== 'object' || Array.isArray(value)) return result;
    for (const [key, allowed] of Object.entries(enums)) {
      if (allowed.includes(value[key])) result[key] = value[key];
    }
    for (const key of numbers) {
      if (
        typeof value[key] === 'number' &&
        Number.isFinite(value[key]) &&
        value[key] >= 0 &&
        value[key] <= Number.MAX_SAFE_INTEGER
      )
        result[key] = value[key];
    }
    for (const key of booleans) {
      if (typeof value[key] === 'boolean') result[key] = value[key];
    }
    for (const key of [
      'target_profile',
      'asset_id',
      'expected_asset_id',
      'accepted_asset_id',
      'library_item_id',
    ]) {
      if (typeof value[key] === 'string' && uuid.test(value[key]))
        result[key] = value[key].toLowerCase();
    }
    if (
      typeof value.correlation_id === 'string' &&
      /^diag-[0-9a-f-]{36}$/i.test(value.correlation_id) &&
      uuid.test(value.correlation_id.slice(5))
    )
      result.correlation_id = value.correlation_id;
    if (
      typeof value.page_id === 'string' &&
      value.page_id.startsWith('diag-') &&
      uuid.test(value.page_id.slice(5))
    )
      result.page_id = value.page_id;
    const errorCode = serverErrorCode(value.error_code);

    if (errorCode) result.error_code = errorCode;
    for (const key of ['producer_version', 'worker_version']) {
      if (typeof value[key] === 'string' && /^\d+(?:\.\d+){1,3}$/.test(value[key]))
        result[key] = value[key];
    }
    for (const key of ['producer_build', 'worker_build']) {
      if (
        typeof value[key] === 'string' &&
        (/^[0-9a-f]{8,40}$/i.test(value[key]) || value[key] === 'source-background-diagnostics-v1')
      )
        result[key] = value[key];
    }

    return result;
  }

  // Every transport uses the same positive projection, including on the server.
  // Free text remains in the explicit complaint field, never diagnostic rows.
  const categories = new Set([
    'roomChat',
    'heartbeat',
    'config',
    'feedback',
    'moderation',
    'auth',
    'profile-background',
    'profile-customization',
    'background-diagnostic',
    'roomHydration',
    'roomStats',
    'session',
    'user-action',
    'diagnostics',
    'redacted',
  ]);
  const statuses = new Set([
    'no-map',
    'veto-visible',
    'disabled',
    'empty',
    'already-confirmed',
    'no-input',
    'delivery-timeout',
    'confirmed-after-timeout',
    'confirmed-before-dispatch',
    'dispatch-suppressed',
    'dispatch-failed',
    'wrong-button',
    'confirmed',
    'dispatch-start',
    'delivery-attempt',
    'attempts-exhausted',
    'route-discarded',
    'viewer-invalidated',
    'viewer-start',
    'viewer-ready',
    'viewer-discarded',
    'viewer-transport-error',
    'viewer-error',
    'viewer-send-error',
    'public-start',
    'public-identity-ready',
    'public-player-not-found',
    'public-no-player',
    'public-identity-error',
    'public-customization-start',
    'public-result',
    'public-error',
    'render-state',
    'save-ok',
    'save-error',
    'upload-rejected',
    'upload-error',
    'ok',
    'error',
    'send',
    'synced',
    'active',
    'pending',
    'approved',
    'rejected',
    'connected',
    'disconnected',
    'connecting',
    'expired',
    'self-sync-error',
    'library-submitted',
    'library-submit-error',
    'profile-copy-error',
    'viewer-cache-fallback',
    'poll-request-lost',
    'session-lost',
    'poll-error',
    'preview-send-error',
    'mutation-start',
    'server-response',
    'mutation-outcome',
    'mutation-receipt',
    'response-applied',
    'profile-read',
    'source-selected',
    'media-selected',
    'video-playing',
    'video-clock',
    'video-pause',
    'media-error',
    'play-rejected',
    'video-created',
    'video-removed',
    'user-action',
    'upload-result',
    'apply-result',
    'response-discarded',
    'read-result',
    'save-result',
    'page-start',
    'route-change',
    'page-hidden',
    'page-restored',
    'page-performance',
    'extension-reload',
    'request-complete',
    'block-ready',
    'handler-slow',
    'popup-open',
    'settings-snapshot',
    'setting-change',
    'submitted',
    'export',
    'preload-start',
    'preload-complete',
    'preload-incomplete',
    'redacted',
  ]);

  function timestamp(value) {
    return Number.isSafeInteger(value) && value >= 0 && value <= Date.now() + 300000 ? value : 0;
  }
  function important(row) {
    const discardedStatus =
      /discarded/.test(row?.status || '') &&
      !(row?.status === 'viewer-discarded' && row?.details?.background_reason === 'superseded');

    return (
      performanceAnomaly(row) ||
      // Rare login funnel steps explain removals right after a FACEIT login;
      // the routine per-poll `pending` row stays ordinary context.
      (row?.category === 'auth' &&
        !(row.status === 'pending' && row.details?.auth_step === 'status')) ||
      /error|rejected|timeout|reload/.test(row?.status || '') ||
      discardedStatus ||
      row?.details?.outcome === 'rejected' ||
      row?.details?.outcome === 'unknown' ||
      row?.details?.error_count > 0 ||
      row?.details?.timeout_count > 0
    );
  }
  function performanceAnomaly(row) {
    return (
      row?.status === 'handler-slow' ||
      (row?.status === 'page-performance' &&
        (row.details?.frame_gap_count > 0 ||
          row.details?.frame_gap_max_ms >= 50 ||
          row.details?.handler_max_ms >= 50 ||
          row.details?.long_frame_max_ms >= 200))
    );
  }
  function retentionClass(row) {
    if (performanceAnomaly(row)) return 1;

    return important(row) ? 0 : 2;
  }
  // Half the available rows preserve errors, a quarter performance anomalies,
  // and a quarter ordinary context. Empty classes lend their spare capacity.
  // The oldest row in the most over-quota class goes first; ties keep arrival
  // order. The pending writer queue and every projection share this selector.
  function evictionIndex(rows, capacity) {
    const errors = Math.ceil(capacity / 2);
    const performance = Math.floor((capacity - errors) / 2);
    const quotas = [errors, performance, capacity - errors - performance];
    const counts = [0, 0, 0];
    const classes = rows.map((row) => retentionClass(row));

    for (const kind of classes) counts[kind]++;
    const excess = counts.map((count, kind) => count - quotas[kind]);
    const largest = Math.max(...excess);

    return classes.findIndex((kind) => excess[kind] === largest);
  }
  function project(row, automatic = false) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) return null;
    const details = clean(row.details);

    if (automatic) {
      for (const key of [
        'target_profile',
        'asset_id',
        'expected_asset_id',
        'accepted_asset_id',
        'library_item_id',
        'correlation_id',
      ])
        delete details[key];
    }
    const result = {
      ts: timestamp(row.ts),
      category: categories.has(row.category) ? row.category : 'redacted',
      status: statuses.has(row.status) ? row.status : 'redacted',
      details,
    };

    for (const key of ['received_at', 'last_received_at', 'last_ts']) {
      if (timestamp(row[key])) result[key] = row[key];
    }
    for (const key of ['count', 'period', 'repeats']) {
      if (Number.isSafeInteger(row[key]) && row[key] >= 0 && row[key] <= 1000000)
        result[key] = row[key];
    }
    if (
      typeof row.version === 'string' &&
      /^\d+(?:\.\d+){1,3}(?:\+[a-z0-9._-]{1,48})?$/i.test(row.version)
    )
      result.version = row.version.slice(0, 64);

    return result;
  }
  function projectLogs(rows, automatic = false, limit = 80) {
    if (!Array.isArray(rows)) return [];
    const bounded = rows
      .slice(-208)
      .map((row) => project(row, automatic))
      .filter(Boolean);
    const size = Math.max(1, Math.min(80, Number.isSafeInteger(limit) ? limit : 80));

    // Shrink the quotas with a byte-constrained result as well as a row cap.
    while (bounded.length > size || JSON.stringify(bounded).length > (automatic ? 24000 : 48000)) {
      bounded.splice(evictionIndex(bounded, Math.min(size, bounded.length - 1)), 1);
    }

    return bounded;
  }
  function cleanCoverage(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    /** @type {Record<string, any>} */
    const result = {};

    if (value.schema === 2) result.schema = 2;
    for (const key of [
      'captured_at',
      'first_received_at',
      'last_received_at',
      'retained_from',
      'retained_to',
    ]) {
      if (timestamp(value[key])) result[key] = value[key];
    }
    for (const key of ['retained_count', 'evicted', 'coalesced', 'dropped', 'projection_omitted']) {
      if (
        Number.isSafeInteger(value[key]) &&
        value[key] >= 0 &&
        value[key] <= Number.MAX_SAFE_INTEGER
      )
        result[key] = value[key];
    }
    for (const key of ['legacy', 'incomplete'])
      if (typeof value[key] === 'boolean') result[key] = value[key];

    return result;
  }

  function id() {
    try {
      return `diag-${crypto.randomUUID()}`;
    } catch {
      return undefined;
    }
  }

  function profile(value) {
    const data =
      value?.profile || value?.customization || value?.active_customization || value || {};

    return clean({
      target_profile: data.faceit_player_id,
      asset_id: data.asset_id || data.asset_descriptor?.asset_id,
      revision: value?.revision ?? data.revision,
    });
  }

  let contextProvider;

  function setContextProvider(provider) {
    contextProvider = typeof provider === 'function' ? provider : undefined;
  }

  function entry(status, details, producer = 'content') {
    let context = {};

    try {
      if (producer === 'content') context = contextProvider?.() || {};
    } catch {
      /* Context collection must not affect the product. */
    }

    return {
      ts: Date.now(),
      category: 'background-diagnostic',
      status,
      details: clean({
        ...context,
        ...details,
        producer,
        producer_version: version,
        producer_build: build,
      }),
    };
  }

  function prepare(value = {}, producer = 'content') {
    const stamped = entry(value.status, value.details, producer);

    return project({ ...value, ts: value.ts || stamped.ts, details: stamped.details });
  }

  function record(status, details, producer = 'content') {
    try {
      globalThis.chrome.runtime.sendMessage(
        { type: 'fesExtensionDiagnosticRecord', payload: entry(status, details, producer) },
        () => {
          void globalThis.chrome.runtime.lastError;
        }
      );
    } catch {
      /* Diagnostics are optional and never affect the product. */
    }
  }

  // Observe existing media only. No load(), play(), extra request, frame loop,
  // timeupdate listener or retry. One finite clock sample per media attachment.
  function observeVideo(video, details, producer = 'content') {
    let contextDetails = details;
    let timer;
    let sampled = false;
    let stopped = false;
    let last = '';
    let transitions = 0;
    const snapshot = () => ({
      ...contextDetails,
      ready_state: video.readyState,
      network_state: video.networkState,
      paused: video.paused,
    });
    const emit = (status, extra = {}) => {
      try {
        if (!stopped && transitions < 16 && status !== last) {
          last = status;
          transitions++;
          record(status, { ...snapshot(), ...extra }, producer);
        }
      } catch {
        /* Observation must not affect media. */
      }
    };
    const playing = () => {
      emit('video-playing', { reason: 'playing', evidence: 'unobserved' });
      if (sampled || stopped) return;
      sampled = true;
      const before = video.currentTime;

      timer = setTimeout(() => {
        try {
          if (!stopped && video.isConnected) {
            const after = video.currentTime;

            emit('video-clock', {
              time_before: before,
              time_after: after,
              // A loop or seek can move the clock backwards; equal samples
              // can span a complete loop. Neither proves stalled playback.
              reason: after > before ? 'time-advanced' : 'time-inconclusive',
              evidence: 'clock-only',
            });
          }
        } catch {
          /* Best effort. */
        }
      }, 1200);
    };
    const pause = () => {
      clearTimeout(timer);
      emit('video-pause', { reason: 'paused' });
    };
    const mediaError = () => {
      clearTimeout(timer);
      emit('media-error', { reason: 'network-or-decode', media_error: video.error?.code });
    };

    video.addEventListener('playing', playing);
    video.addEventListener('pause', pause);
    video.addEventListener('error', mediaError);
    emit('video-created', { evidence: 'unobserved' });

    return {
      update(nextDetails) {
        contextDetails = nextDetails;
      },
      rejected(error) {
        if (
          error?.name === 'AbortError' &&
          (stopped ||
            !video.isConnected ||
            Boolean(/** @type {any} */ (globalThis).document?.hidden) ||
            !video.currentSrc)
        ) {
          return;
        }
        emit('play-rejected', {
          reason: 'play-rejected',
          error_name: enums.error_name.includes(error?.name) ? error.name : 'UnknownError',
        });
      },
      stop(reason = 'media-changed') {
        if (stopped) return;
        clearTimeout(timer);
        emit('video-removed', { reason });
        stopped = true;
        video.removeEventListener('playing', playing);
        video.removeEventListener('pause', pause);
        video.removeEventListener('error', mediaError);
      },
    };
  }

  const automaticModules = new Set([
    'background.js',
    'content.js',
    'popup.js',
    'src/popup/audio-library.js',
    'src/popup/i18n.js',
    'src/popup/translations/de.js',
    'src/popup/translations/en.js',
    'src/popup/translations/es.js',
    'src/popup/translations/fi.js',
    'src/popup/translations/fr.js',
    'src/popup/translations/kk.js',
    'src/popup/translations/pl.js',
    'src/popup/translations/pt.js',
    'src/popup/translations/ro.js',
    'src/popup/translations/tr.js',
    'src/popup/translations/uk.js',
    'src/popup/translations/uz.js',
    'src/popup/translations/vi.js',
    'src/popup/translations/zh.js',
    'src/popup/matchmaking-button-text.js',
    'src/popup/veto-auto-ban.js',
    'src/background/audio-library.js',
    'src/background/chat-images.js',
    'src/popup/lobby-images.js',
    'src/content/constants.js',
    'src/content/features/audio-chat-transport.js',
    'src/content/features/audio-chat.js',
    'src/content/features/auto-accept.js',
    'src/content/features/auto-reload.js',
    'src/content/features/demo-upload.js',
    'src/content/features/faceit-auth-completion.js',
    'src/content/features/faceit-auth-redirect-bridge.js',
    'src/content/features/heartbeat.js',
    'src/content/features/lobby-cards.js',
    'src/content/features/map-chat.js',
    'src/content/features/matchmaking-button-text.js',
    'src/content/features/page-diagnostics.js',
    'src/content/features/patch-notes.js',
    'src/shared/patch-notes.js',
    'src/popup/info-extras.js',
    'src/content/features/player-notes.js',
    'src/content/features/profile-auto-blocks.js',
    'src/content/features/profile-background-effects.js',
    'src/content/features/profile-background.js',
    'src/content/features/profile-copy.js',
    'src/content/features/profile-encounters.js',
    'src/content/features/profile-glass-optics.js',
    'src/content/features/profile-glass-scrollbar.js',
    'src/content/features/profile-library-apply.js',
    'src/content/features/profile-live-rim.js',
    'src/content/features/profile-mounting.js',
    'src/content/features/profile-placement.js',
    'src/content/features/profile-stats.js',
    'src/content/features/profile-text-color.js',
    'src/content/features/referral-welcome.js',
    'src/content/features/report-automation.js',
    'src/content/features/room-forecast.js',
    'src/content/features/level-progress.js',
    'src/content/features/player-insights.js',
    'src/content/features/veto-auto-ban.js',
    'src/content/features/statistics-lifecycle.js',
    'src/content/features/statistics-settings.js',
    'src/content/features/runtime-config.js',
    'src/content/render/map-stats.js',
    'src/content/render/profile.js',
    'src/content/render/progress.js',
    'src/content/state.js',
    'src/content/utils/backend.js',
    'src/content/utils/dom.js',
    'src/content/utils/faceit-ui-phrases.js',
    'src/content/translations/de.js',
    'src/content/translations/en.js',
    'src/content/translations/es.js',
    'src/content/translations/fi.js',
    'src/content/translations/fr.js',
    'src/content/translations/kk.js',
    'src/content/translations/pl.js',
    'src/content/translations/pt.js',
    'src/content/translations/ro.js',
    'src/content/translations/ru.js',
    'src/content/translations/tr.js',
    'src/content/translations/uk.js',
    'src/content/translations/uz.js',
    'src/content/translations/vi.js',
    'src/content/translations/zh.js',
    'src/content/utils/i18n.js',
    'src/content/utils/routing.js',
    'src/content/utils/stats.js',
    'src/diagnostics.js',
    'src/shared/audio-codec.js',
    'src/shared/clan-tags.js',
    'src/shared/elo-forecast.js',
    'src/shared/level-progress.js',
    'src/shared/player-insights.js',
    'src/shared/runtime-config.js',
    'src/background/clan-tags.js',
    'src/content/features/clan-tags.js',
    'src/popup/clan-tags.js',
    'src/shared/extension-language.js',
    'src/shared/profile-material-settings.js',
    'src/popup/dom-check.js',
  ]);
  const automaticCodes = new Set([
    'own_exception',
    'own_rejection',
    'profile_operation_refused',
    'popup_dom_incomplete',
  ]);
  // Popup elements spread through popup.html, in document order. Every one exists in a
  // complete popup document; src/popup/dom-check.js reports which are absent.
  const popupDomAnchors = [
    'extensionLanguageSelect',
    'extensionEnabled',
    'fesAudioPreview',
    'autoAllChatMessageText',
    'statisticsProfilePlayerEnabled',
    'statisticsLevelProgressEnabled',
    'faceitAuthConnect',
    'faceitAuthLogout',
    'profileBackgroundFileLabel',
    'profileBackgroundTextColor',
    'matchmakingButtonText',
    'autoErrorReportsEnabled',
    'extensionVersionValue',
    'settingsSearchInput',
  ];
  const popupDomReadyStates = ['loading', 'interactive', 'complete'];

  /**
   * Coarse browser of an automatic report. Edge and other Chromium browsers also
   * send `Chrome/`, so the specific token is checked first.
   *
   * @param {unknown} userAgent Navigator user agent.
   * @returns {{name: string, version?: string}} Browser name and version.
   */
  function automaticBrowser(userAgent) {
    const value = String(userAgent || '');

    /** @type {[string, RegExp][]} */
    const patterns = [
      ['Edge', /\bEdg\/([0-9.]+)/],
      ['Firefox', /\bFirefox\/([0-9.]+)/],
      ['Chrome', /\bChrome\/([0-9.]+)/],
    ];

    for (const [name, pattern] of patterns) {
      const match = value.match(pattern);

      if (match) return { name, version: match[1] };
    }

    return { name: 'unknown' };
  }

  /**
   * Bounded popup document shape for popup_dom_incomplete: counts and known ids only.
   *
   * @param {any} value Untrusted producer value.
   * @returns {{ready_state: string, body_children: number, html_kib: number, missing: string[]}} Projection.
   */
  function projectPopupDom(value) {
    const count = (number, max) =>
      Number.isSafeInteger(number) && number >= 0 ? Math.min(max, number) : 0;
    const missing = Array.isArray(value?.missing) ? value.missing : [];

    return {
      ready_state: popupDomReadyStates.includes(value?.ready_state) ? value.ready_state : 'unknown',
      body_children: count(value?.body_children, 10000),
      html_kib: count(value?.html_kib, 100000),
      missing: popupDomAnchors.filter((anchor) => missing.includes(anchor)),
    };
  }
  const automaticSettings = [
    'extensionEnabled',
    'autoErrorReportsEnabled',
    'profileBackgroundMotionDisabled',
    'autoAcceptMatch',
    'autoConnectServer',
  ];

  function automaticSignature(value) {
    return JSON.stringify([
      value.producer_version,
      value.producer_build,
      value.module,
      value.code,
      value.location,
    ]);
  }
  function projectAutomaticReport(value) {
    if (
      !value ||
      value.schema !== 1 ||
      !uuid.test(value.report_id || '') ||
      !automaticModules.has(value.module) ||
      !automaticCodes.has(value.code)
    )
      return null;
    const location = String(value.location || '');
    const suffix = location.slice(value.module.length);

    if (!location.startsWith(value.module) || !/^:[1-9][0-9]{0,6}:[1-9][0-9]{0,6}$/.test(suffix))
      return null;
    const versions = clean(value);

    if (
      !versions.producer_version ||
      !versions.producer_build ||
      !versions.worker_version ||
      !versions.worker_build
    )
      return null;
    const first = timestamp(value.first_seen);
    const last = timestamp(value.last_seen);

    if (!first || last < first || !Number.isSafeInteger(value.occurrences) || value.occurrences < 1)
      return null;
    const settings = {};

    for (const key of automaticSettings)
      if (typeof value.settings?.[key] === 'boolean') settings[key] = value.settings[key];
    const browser = {};

    if (['Chrome', 'Firefox', 'Edge', 'unknown'].includes(value.browser?.name))
      browser.name = value.browser.name;
    if (/^\d+(?:\.\d+){0,3}$/.test(value.browser?.version || ''))
      browser.version = value.browser.version;
    const result = {
      schema: 1,
      report_id: value.report_id.toLowerCase(),
      code: value.code,
      module: value.module,
      location,
      producer_version: versions.producer_version,
      producer_build: versions.producer_build,
      worker_version: versions.worker_version,
      worker_build: versions.worker_build,
      browser,
      page_type: [...enums.page_type, 'popup', 'worker'].includes(value.page_type)
        ? value.page_type
        : 'other',
      settings,
      first_seen: first,
      last_seen: last,
      occurrences: Math.min(1000000, value.occurrences),
      logs: projectLogs(value.logs, true, 32),
      coverage: cleanCoverage(value.coverage),
    };

    if (value.code === 'popup_dom_incomplete') result.dom = projectPopupDom(value.dom);
    result.signature = automaticSignature(result);
    const bytes = () => new TextEncoder().encode(JSON.stringify(result)).length;

    while (bytes() > 16384 && result.logs.length) {
      result.logs.shift();
    }
    const omitted = Math.max(
      0,
      (Array.isArray(value.logs) ? value.logs.length : 0) - result.logs.length
    );

    if (omitted) {
      result.coverage.incomplete = true;
      result.coverage.projection_omitted = Math.min(
        1000000,
        (result.coverage.projection_omitted || 0) + omitted
      );
    }
    const starts = result.logs.map((row) => row.received_at || row.ts).filter(Boolean);
    const ends = result.logs
      .map((row) => row.last_received_at || row.received_at || row.ts)
      .filter(Boolean);

    result.coverage.retained_count = result.logs.length;
    result.coverage.retained_from = starts.length ? Math.min(...starts) : 0;
    result.coverage.retained_to = ends.length ? Math.max(...ends) : 0;

    return bytes() <= 16384 ? result : null;
  }

  // Producers admit before collecting context or messaging. Ten tiny counters,
  // no per-event storage, timer, raw exception text or deferred delivery queue.
  function createAutomaticProducer({ enabled, emit, now = Date.now }) {
    const groups = new Map();
    let overflowUntil = 0;

    return (code, module, location, pageType = 'other', dom = undefined) => {
      if (
        !enabled() ||
        !automaticCodes.has(code) ||
        !automaticModules.has(module) ||
        !location.startsWith(module) ||
        !/^:[1-9][0-9]{0,6}:[1-9][0-9]{0,6}$/.test(location.slice(module.length))
      )
        return false;
      const time = now();
      const key = JSON.stringify([code, module, location]);
      const previous = groups.get(key);

      if (previous && time - previous.first_seen < 86400000) {
        previous.occurrences = Math.min(1000000, previous.occurrences + 1);
        previous.last_seen = time;

        return false;
      }
      if (!previous && groups.size >= 10) {
        if (time < overflowUntil) return false;
        for (const [oldKey, group] of groups)
          if (time - group.first_seen >= 86400000) groups.delete(oldKey);
        if (groups.size >= 10) {
          overflowUntil = time + 86400000;

          return false;
        }
      }
      const group = { first_seen: time, last_seen: time, occurrences: 1 };

      groups.set(key, group);
      try {
        emit({
          code,
          module,
          location,
          page_type: pageType,
          producer_version: version,
          producer_build: build,
          ...group,
          ...(dom ? { dom } : {}),
        });
      } catch {
        /* Optional reporting. */
      }

      return true;
    };
  }
  function isAutomaticReportingEnabled(value) {
    return value === undefined || value === true;
  }
  let automaticEnabled = false;

  try {
    globalThis.chrome?.storage?.local.get('autoErrorReportsEnabled', (stored) => {
      automaticEnabled =
        !globalThis.chrome.runtime.lastError &&
        isAutomaticReportingEnabled(stored?.autoErrorReportsEnabled);
    });
    globalThis.chrome?.storage?.onChanged?.addListener((changes, area) => {
      if (area === 'local' && changes.autoErrorReportsEnabled)
        automaticEnabled = isAutomaticReportingEnabled(changes.autoErrorReportsEnabled.newValue);
    });
  } catch {
    /* Disabled without storage. */
  }
  const automaticEvent = createAutomaticProducer({
    enabled: () => automaticEnabled,
    emit(payload) {
      if (payload.page_type === 'other') {
        try {
          const type = contextProvider?.()?.page_type;

          if (enums.page_type.includes(type)) payload.page_type = type;
        } catch {
          /* Missing page context cannot interrupt error reporting. */
        }
      }
      if (globalThis.FES_BACKGROUND_DIAGNOSTICS?.automaticWorkerEvent) {
        void globalThis.FES_BACKGROUND_DIAGNOSTICS.automaticWorkerEvent(payload);
      } else {
        globalThis.chrome.runtime.sendMessage({ type: 'fesAutomaticError', payload }, () => {
          void globalThis.chrome.runtime.lastError;
        });
      }
    },
  });

  function ownException(event, rejection = false) {
    try {
      const error = rejection ? event.reason : event.error;

      if (
        !error ||
        ![
          'Error',
          'TypeError',
          'ReferenceError',
          'SyntaxError',
          'RangeError',
          'URIError',
          'EvalError',
        ].includes(error.name)
      )
        return false;
      // Only the first stack frame can establish ownership. A later frame in
      // our code does not make a third-party failure an extension exception.
      // Inspect bounded text locally only; it never enters retained context.
      const message = typeof error.message === 'string' ? error.message.slice(0, 512) : '';
      const expected = [
        'Failed to fetch',
        'Load failed',
        'Network request failed',
        'NetworkError when attempting to fetch resource.',
        'Backend request failed',
        'Extension context invalidated.',
        'auth_required',
        'auth_expired',
        'auth_invalid',
        'auth_revoked',
        'reconnect_required',
        'Unauthorized',
      ];

      if (expected.includes(message) || /^Backend request failed(?::| \([0-9]{3}\))/.test(message))
        return false;
      const origin = globalThis.chrome.runtime.getURL('');
      const stack = typeof error.stack === 'string' ? error.stack.slice(0, 8192) : '';
      const frame = stack
        .split('\n')
        .find((line) => /(?:at |@).*(?:https?:|(?:chrome|moz)-extension:)/.test(line));
      const source = rejection
        ? frame?.match(/(?:https?|chrome-extension|moz-extension):\/\/[^\s)]+/)?.[0]
        : event.filename;

      if (typeof source !== 'string' || source.length > 512 || !source.startsWith(origin))
        return false;
      const match = source
        .slice(source.indexOf(origin) + origin.length)
        .match(/^([^\s):]+\.js)(?::([0-9]+):([0-9]+))?/);

      if (
        !match ||
        !automaticModules.has(match[1]) ||
        match[1] === 'src/automatic-errors.js' ||
        match[1] === 'src/diagnostics.js'
      )
        return false;
      const line = rejection ? Number(match[2]) : Number(event.lineno);
      const column = rejection ? Number(match[3]) : Number(event.colno);

      if (!line || !column) return false;
      let pageType = 'other';

      if (!globalThis.document) pageType = 'worker';
      else if (globalThis.location?.pathname === '/popup.html') pageType = 'popup';

      return automaticEvent(
        rejection ? 'own_rejection' : 'own_exception',
        match[1],
        `${match[1]}:${line}:${column}`,
        pageType
      );
    } catch {
      return false;
    }
  }
  globalThis.addEventListener?.('error', (event) => {
    ownException(event);
  });
  globalThis.addEventListener?.('unhandledrejection', (event) => {
    ownException(event, true);
  });

  globalThis.FES_BACKGROUND_DIAGNOSTICS = {
    isAutomaticReportingEnabled,
    automaticModules,
    automaticCodes,
    automaticSettings,
    popupDomAnchors,
    automaticBrowser,
    automaticSignature,
    projectAutomaticReport,
    createAutomaticProducer,
    automaticEvent,
    ownException,
    clean,
    serverErrorCode,
    project,
    projectLogs,
    cleanCoverage,
    important,
    evictionIndex,
    setContextProvider,
    id,
    profile,
    entry,
    prepare,
    record,
    observeVideo,
    version,
    build,
  };
})();
