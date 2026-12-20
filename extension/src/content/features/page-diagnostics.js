(() => {
  const namespace = (globalThis.FACEIT_ABSOLUTE ||= {});
  const WINDOW_MS = 30000;
  const SAMPLE_MS = 250;
  const pageId = globalThis.FES_BACKGROUND_DIAGNOSTICS?.id();
  let route = location.href;
  let routeSeq = 0;
  let routeStarted = performance.now();
  let windowStarted = routeStarted;
  let timer = null;
  let frame = null;
  let active = false;
  let stoppedByPageHide = false;
  let record = (entry) => {
    try {
      chrome.runtime.sendMessage({ type: 'fesExtensionDiagnosticRecord', payload: entry }, () => {
        void chrome.runtime.lastError;
      });
    } catch {
      // Diagnostics never affect page behavior.
    }
  };
  let metrics = {};
  let metricsOrigin = null;
  let previous = null;
  let scrollContainer = null;
  let discoverAfter = 0;
  const slowReported = new Set();
  const readyBlocks = new Set();
  const requests = new Map();
  // Long animation frames say where a slow frame went: page scripts, rendering,
  // style/layout. Chromium only; elsewhere the fields are absent. Content-script
  // (isolated world) time is never attributed to scripts[]: it shows up as
  // unattributed frame time, and our own handlers are measured by measure().
  const LONG_FRAMES =
    typeof PerformanceObserver === 'function' &&
    PerformanceObserver.supportedEntryTypes?.includes?.('long-animation-frame');
  let frameObserver = null;
  let frameObserving = false;
  // WebGPU adapter availability, probed once per page and only after a slow
  // window: hardware | software (fallback adapter) | none (null adapter, e.g.
  // acceleration off or a blocklisted driver) | unsupported (no WebGPU API).
  let gpuAdapter = null;
  let gpuProbe = null;

  function pageType(path) {
    if (/\/players(?:-modal)?\//.test(path)) return 'profile';
    if (/\/room\//.test(path)) return 'lobby';
    if (/\/matchmaking(?:\/|$)/.test(path)) return 'matchmaking';
    if (/profile-library/.test(path)) return 'library';

    return 'other';
  }

  function context() {
    routeChange();
    const path = location.pathname;
    const settings = namespace.statisticsSettings;

    return {
      page_id: pageId,
      route_seq: routeSeq,
      page_type: pageType(path),
      viewport_width: window.innerWidth,
      viewport_height: window.innerHeight,
      settings_ready: false,
      material: 'none',
      statistics_enabled: settings?.isEnabled('statisticsProfilePlayerEnabled') === true,
      encounters_enabled: settings?.isEnabled('statisticsProfileEncountersEnabled') === true,
      ...namespace.profileBackgroundFeature?.getDiagnosticContext?.(),
    };
  }

  function capture() {
    routeChange();
    const current = context();

    observeContext(current);

    return { ...current, _startedAt: routeStarted };
  }

  function observeContext(current) {
    const clean = globalThis.FES_BACKGROUND_DIAGNOSTICS?.clean;

    if (metricsOrigin && JSON.stringify(clean(metricsOrigin)) !== JSON.stringify(clean(current))) {
      flush();
      previous = null;

      return true;
    }

    return false;
  }

  function flushRequest(key) {
    const bucket = requests.get(key);

    requests.delete(key);
    emit(
      'request-complete',
      {
        ...bucket.metrics,
        request_kind: bucket.kind,
        window_ms: Math.max(0, performance.now() - bucket.started),
        measurement_scope: 'extension',
      },
      bucket.origin
    );
  }

  function emit(status, details = {}, origin = context()) {
    try {
      const entry = globalThis.FES_BACKGROUND_DIAGNOSTICS?.entry(status, {
        ...origin,
        ...details,
      });

      if (entry) record(entry);
    } catch {
      // Observability must not change the measured operation.
    }
  }

  function flush() {
    for (const key of requests.keys()) flushRequest(key);
    if (Object.keys(metrics).length) {
      const { handler_count, handler_max_ms, handler, ...pageMetrics } = metrics;

      for (const key of Object.keys(pageMetrics))
        if (key.startsWith('long_frame_')) pageMetrics[key] = Math.round(pageMetrics[key]);
      // The adapter is described lazily: only pages that showed jank pay for it,
      // and the class is attached to the windows that follow.
      if (metrics.long_frame_count || metrics.frame_gap_count) probeGpuAdapter();
      emit(
        'page-performance',
        {
          ...pageMetrics,
          ...(gpuAdapter ? { gpu_adapter: gpuAdapter } : {}),
          device_pixel_ratio: Math.round((window.devicePixelRatio || 1) * 100) / 100,
          window_ms: Math.max(0, performance.now() - windowStarted),
          measurement_scope: 'page',
        },
        metricsOrigin
      );
      if (handler_count)
        emit(
          'page-performance',
          {
            handler_count,
            handler_max_ms,
            handler,
            window_ms: Math.max(0, performance.now() - windowStarted),
            measurement_scope: 'extension',
          },
          metricsOrigin
        );
    }
    metrics = {};
    metricsOrigin = null;
    slowReported.clear();
    windowStarted = performance.now();
  }

  function cancelSample() {
    clearTimeout(timer);
    if (frame !== null) cancelAnimationFrame(frame);
    timer = frame = null;
    previous = null;
    scrollContainer = null;
    discoverAfter = 0;
  }

  function measuredContainer(now) {
    const root = document.scrollingElement || document.documentElement;
    // FACEIT's whole-page inner scroller. ID lookup also detects SPA replacement
    // without a subtree observer or a scan on every sample.
    const canvas = document.getElementById('canvas-body');

    if (canvas?.isConnected && !canvas.closest('[role="dialog"], dialog, [aria-modal="true"]'))
      return canvas;
    if (scrollContainer?.isConnected && now < discoverAfter) return scrollContainer;
    discoverAfter = now + 1000;
    // As in profile-glass-scrollbar, prefer the layer's scrolling ancestor over
    // narrower nested content. Discovery is bounded to one ancestor chain/sec.
    const layer = document.querySelector('[data-fes-profile-background-layer]');

    if (layer && !layer.closest('[role="dialog"], dialog, [aria-modal="true"]')) {
      for (let element = layer; element && element !== root; element = element.parentElement) {
        if (/^(auto|scroll|overlay)$/u.test(getComputedStyle(element).overflowY)) return element;
      }
    }

    return root;
  }

  function scheduleSample() {
    if (
      !active ||
      document.hidden ||
      namespace.matchPowerSaving?.isSuspended() ||
      timer !== null ||
      frame !== null
    )
      return;
    const scheduled = performance.now();

    timer = setTimeout(() => {
      timer = null;
      frame = requestAnimationFrame(() => {
        frame = null;
        if (!active || document.hidden || namespace.matchPowerSaving?.isSuspended()) return;
        routeChange();
        const now = performance.now();
        const container = measuredContainer(now);

        if (container !== scrollContainer) previous = null;
        scrollContainer = container;
        const root = container === (document.scrollingElement || document.documentElement);
        const next = {
          x: root ? window.scrollX : container.scrollLeft,
          y: root ? window.scrollY : container.scrollTop,
          height: container.scrollHeight,
          width: container.scrollWidth,
        };
        // Includes timer scheduling and the wait for a painted frame. This is
        // page-wide delay, not evidence that an extension handler caused it.
        const gap = Math.max(0, now - scheduled - SAMPLE_MS);

        const current = context();

        if (observeContext(current)) {
          previous = next;
          scheduleSample();

          return;
        }
        metricsOrigin ||= current;
        metrics.sample_count = (metrics.sample_count || 0) + 1;
        metrics.frame_gap_max_ms = Math.max(metrics.frame_gap_max_ms || 0, gap);
        metrics.frame_gap_count = (metrics.frame_gap_count || 0) + Number(gap >= 50);
        if (previous) {
          const delta = Math.max(Math.abs(next.x - previous.x), Math.abs(next.y - previous.y));

          metrics.scroll_delta_max = Math.max(metrics.scroll_delta_max || 0, delta);
          metrics.scroll_samples = (metrics.scroll_samples || 0) + Number(delta > 0);
          metrics.content_height_delta_max = Math.max(
            metrics.content_height_delta_max || 0,
            Math.abs(next.height - previous.height)
          );
          metrics.content_width_delta_max = Math.max(
            metrics.content_width_delta_max || 0,
            Math.abs(next.width - previous.width)
          );
        }
        previous = next;
        if (now - windowStarted >= WINDOW_MS) flush();
        scheduleSample();
      });
    }, SAMPLE_MS);
  }

  function recordLongFrame(entry) {
    if (!active || document.hidden || namespace.matchPowerSaving?.isSuspended()) return;
    const end = entry.startTime + entry.duration;
    let script = 0;
    let forced = 0;

    // Only page scripts longer than ~5 ms are listed; rendering-phase callbacks
    // (rAF, observers) count here and in render_ms; forced is a part of script.
    for (const item of entry.scripts || []) {
      script += item.duration || 0;
      forced += item.forcedStyleAndLayoutDuration || 0;
    }
    const styleStart = entry.styleAndLayoutStart || end;
    const current = context();

    observeContext(current);
    metricsOrigin ||= current;
    metrics.long_frame_count = (metrics.long_frame_count || 0) + 1;
    metrics.long_frame_max_ms = Math.max(metrics.long_frame_max_ms || 0, entry.duration);
    metrics.long_frame_total_ms = (metrics.long_frame_total_ms || 0) + entry.duration;
    metrics.long_frame_blocking_ms =
      (metrics.long_frame_blocking_ms || 0) + (entry.blockingDuration || 0);
    metrics.long_frame_script_ms = (metrics.long_frame_script_ms || 0) + script;
    metrics.long_frame_forced_ms = (metrics.long_frame_forced_ms || 0) + forced;
    // Rendering phase up to style: rAF/observer callbacks. style_layout runs from
    // styleAndLayoutStart to the frame end, so it also holds paint and commit.
    metrics.long_frame_render_ms =
      (metrics.long_frame_render_ms || 0) +
      (entry.renderStart ? Math.max(0, styleStart - entry.renderStart) : 0);
    metrics.long_frame_style_layout_ms =
      (metrics.long_frame_style_layout_ms || 0) +
      (entry.styleAndLayoutStart ? Math.max(0, end - entry.styleAndLayoutStart) : 0);
  }

  // Observe only while sampling runs: not hidden, suspended or stopped.
  function syncLongFrames() {
    const wanted =
      LONG_FRAMES &&
      active &&
      !document.hidden &&
      namespace.matchPowerSaving?.isSuspended() !== true;

    if (wanted === frameObserving) return;
    try {
      if (wanted) {
        frameObserver ||= new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) recordLongFrame(entry);
        });
        frameObserver.observe({ type: 'long-animation-frame' });
      } else frameObserver?.disconnect();
      frameObserving = wanted;
    } catch {
      frameObserving = false;
    }
  }

  function probeGpuAdapter() {
    if (gpuProbe) return;
    const gpu = /** @type {any} */ (globalThis.navigator)?.gpu;

    if (!gpu?.requestAdapter) {
      gpuAdapter = 'unsupported';
      gpuProbe = true;

      return;
    }
    // The adapter is only described, never opened as a device. No power
    // preference: Chrome on Windows ignores it and logs a warning.
    gpuProbe = Promise.resolve()
      .then(() => gpu.requestAdapter())
      .then((adapter) => {
        if (!adapter) gpuAdapter = 'none';
        else
          gpuAdapter =
            adapter.info?.isFallbackAdapter || adapter.isFallbackAdapter ? 'software' : 'hardware';
      })
      .catch(() => {
        gpuAdapter = 'none';
      });
  }

  function routeChange() {
    if (route === location.href) return;
    // Update the observed URL first: entry() invokes the provider during flush.
    // The outgoing window still carries its own captured origin context.
    route = location.href;
    flush();
    routeSeq += 1;
    routeStarted = performance.now();
    readyBlocks.clear();
    previous = null;
    scrollContainer = null;
    discoverAfter = 0;
    emit('route-change', { measurement_scope: 'page' });
  }

  function measure(handler, operation, origin = capture()) {
    const started = performance.now();

    try {
      return operation();
    } finally {
      const duration = Math.max(0, performance.now() - started);

      if (origin.route_seq === routeSeq) {
        metricsOrigin ||= origin;
        metrics.handler_count = (metrics.handler_count || 0) + 1;
        // The window names its slowest handler: the separate slow row may not survive eviction.
        if (duration >= (metrics.handler_max_ms || 0)) {
          metrics.handler_max_ms = duration;
          metrics.handler = handler;
        }
      }
      reportSlow(handler, duration, origin);
    }
  }

  function reportSlow(handler, duration, origin) {
    if (duration < 50 || slowReported.has(handler)) return;
    slowReported.add(handler);
    emit(
      'handler-slow',
      { handler, duration_ms: duration, measurement_scope: 'extension' },
      origin
    );
  }

  // For a pass that changes the recorded context itself: counting it in a window
  // would split that window, so only a slow pass leaves a row.
  function measureSlow(handler, operation) {
    const started = performance.now();

    try {
      return operation();
    } finally {
      const duration = Math.max(0, performance.now() - started);

      // The context is costly to build and this also wraps scroll-driven passes.
      if (duration >= 50) reportSlow(handler, duration, context());
    }
  }

  function wrap(handler, operation) {
    return (...args) => measure(handler, () => operation(...args));
  }

  function beginRequest(requestKind, origin = capture()) {
    const started = performance.now();
    let finished = false;

    return (error = null) => {
      if (finished) return;
      finished = true;
      const timeout = /timeout|timed out/i.test(String(error?.message || error?.code || ''));

      const originKey = JSON.stringify(globalThis.FES_BACKGROUND_DIAGNOSTICS?.clean(origin));
      const key = `${origin.route_seq}:${requestKind}:${originKey}`;

      if (!requests.has(key)) {
        if (requests.size >= 8) flushRequest(requests.keys().next().value);
        requests.set(key, {
          origin,
          kind: requestKind,
          started,
          metrics: {
            duration_ms: 0,
            request_count: 0,
            error_count: 0,
            timeout_count: 0,
          },
        });
      }
      const bucket = requests.get(key);

      // duration_ms is the maximum completed request duration in this bucket.
      bucket.metrics.duration_ms = Math.max(
        bucket.metrics.duration_ms,
        performance.now() - started
      );
      bucket.metrics.request_count += 1;
      bucket.metrics.error_count += Number(Boolean(error));
      bucket.metrics.timeout_count += Number(timeout);
      if (!active) flushRequest(key);
    };
  }

  async function trackRequest(requestKind, operation, origin = capture(), options = {}) {
    const finish = beginRequest(requestKind, origin);

    try {
      const value = await operation();

      finish();

      return value;
    } catch (error) {
      finish(options?.ignoreError?.(error) ? null : error);
      throw error;
    }
  }

  function ready(block, origin = capture()) {
    routeChange();
    if (origin.route_seq !== routeSeq || readyBlocks.has(block)) return;
    readyBlocks.add(block);
    emit(
      'block-ready',
      {
        block,
        ready_ms: Math.max(0, performance.now() - origin._startedAt),
        measurement_scope: 'extension',
      },
      origin
    );
  }

  function visibilityChanged() {
    if (!active) return;
    if (document.hidden) {
      flush();
      cancelSample();
      emit('page-hidden', { measurement_scope: 'page', reason: 'document-hidden' });
    } else {
      routeChange();
      windowStarted = performance.now();
      emit('page-restored', { measurement_scope: 'page' });
      scheduleSample();
    }
    syncLongFrames();
  }

  function onPageHide() {
    if (!active) return;
    stoppedByPageHide = true;
    stop(true);
  }

  function initialize(options = {}) {
    if (active) return;
    if (options.record) record = options.record;
    stoppedByPageHide = false;
    active = true;
    const navigation = /** @type {PerformanceNavigationTiming | undefined} */ (
      performance.getEntriesByType?.('navigation')?.[0]
    );

    emit('page-start', {
      measurement_scope: 'page',
      navigation_type: navigation?.type || 'unknown',
      ...(navigation?.duration > 0 ? { navigation_duration_ms: navigation.duration } : {}),
    });
    document.addEventListener('visibilitychange', visibilityChanged);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', restored);
    syncLongFrames();
    scheduleSample();
  }

  function stop(fromPageHide = false) {
    if (fromPageHide !== true) stoppedByPageHide = false;
    if (!active) return;
    flush();
    cancelSample();
    active = false;
    syncLongFrames();
  }

  function restored(event) {
    if (!event.persisted || !stoppedByPageHide) return;
    stoppedByPageHide = false;
    active = true;
    visibilityChanged();
  }

  let samplerSuspended = namespace.matchPowerSaving?.isSuspended() === true;

  namespace.matchPowerSaving?.subscribe(() => {
    const suspended = namespace.matchPowerSaving.isSuspended();

    if (suspended === samplerSuspended) return;
    samplerSuspended = suspended;
    if (suspended) {
      flush();
      cancelSample();
    } else if (active) {
      windowStarted = performance.now();
      scheduleSample();
    }
    syncLongFrames();
  });

  namespace.registerModule(
    'pageDiagnostics',
    Object.freeze({
      initialize,
      context,
      capture,
      routeChange,
      measure,
      measureSlow,
      wrap,
      beginRequest,
      trackRequest,
      ready,
      emit,
      stop,
    })
  );
  globalThis.FES_BACKGROUND_DIAGNOSTICS?.setContextProvider(context);
})();
