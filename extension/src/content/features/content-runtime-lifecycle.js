(() => {
  const namespace = globalThis.FACEIT_ABSOLUTE;
  // A hidden tab runs no animation frames: flush queued mutations on a timer instead.
  const HIDDEN_MUTATION_FLUSH_MS = 250;

  // FACEIT dropped one of our room surfaces: repair it before the next paint, not a frame later.
  const roomSurfaceRemoved = (mutations) =>
    Boolean(namespace.state?.currentRoomId) &&
    Boolean(namespace.lobbyCards?.mutationsContainOwnedRoomSurfaceRemoval(mutations));

  function create({
    routeMutations,
    urgentMutations = roomSurfaceRemoved,
    routeChange,
    ensureFaceitAbsoluteMounted,
    pause,
    resume,
  }) {
    const { matchPowerSaving: powerSaving, state: fesState } = namespace;
    let routeInterval = null;
    let mountInterval = null;
    let navigationTimer = null;
    let mutationFrame = null;
    let mutationTimer = null;
    let pendingMutations = [];
    let hasRun = false;
    const lobbyCardDelays = new Set();

    // FACEIT re-renders timers and queue counters many times per frame. Handle all
    // records of one frame in a single call. Urgent records (a removed extension
    // surface) flush at once, so the repair they schedule still lands before paint.
    function queueRouteMutations(mutations) {
      for (const mutation of mutations) pendingMutations.push(mutation);
      if (urgentMutations?.(mutations)) return flushRouteMutations();
      if (mutationTimer !== null) return;
      mutationFrame = requestAnimationFrame(flushRouteMutations);
      mutationTimer = setTimeout(flushRouteMutations, HIDDEN_MUTATION_FLUSH_MS);
    }

    function cancelRouteMutations() {
      if (mutationFrame !== null) cancelAnimationFrame(mutationFrame);
      clearTimeout(mutationTimer);
      mutationFrame = mutationTimer = null;
      pendingMutations = [];
    }

    function flushRouteMutations() {
      const mutations = pendingMutations;

      cancelRouteMutations();
      if (mutations.length && !powerSaving?.isSuspended()) routeMutations(mutations);
    }

    function activate() {
      window.addEventListener('unhandledrejection', (event) => {
        const message = event.reason?.message || String(event.reason || '');

        if (message.includes('Failed to fetch') || message.includes('Backend request failed')) {
          event.preventDefault();
          console.warn('[FACEIT ABSOLUTE] handled async request error', message);
        }
      });
      window.addEventListener('popstate', queueRouteChange);
      powerSaving?.subscribe(syncRuntime);
      syncRuntime();
    }

    function syncRuntime() {
      if (powerSaving?.isSuspended()) {
        if (routeInterval === null) return;
        clearInterval(routeInterval);
        clearInterval(mountInterval);
        clearTimeout(navigationTimer);
        routeInterval = mountInterval = navigationTimer = null;
        fesState.routeObserver?.disconnect();
        fesState.routeObserver = null;
        cancelRouteMutations();
        pause();
        for (const finish of lobbyCardDelays) finish();

        return;
      }
      if (routeInterval !== null) return;
      const resumed = hasRun;

      hasRun = true;
      resume(resumed);
      fesState.routeObserver = new MutationObserver(queueRouteMutations);

      fesState.routeObserver.observe(document.documentElement, {
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: [
          'aria-hidden',
          'aria-label',
          'class',
          'data-state',
          'data-testid',
          'hidden',
          'open',
          'style',
        ],
        subtree: true,
      });

      routeInterval = setInterval(routeChange, 500);
      mountInterval = setInterval(ensureFaceitAbsoluteMounted, 2000);
    }

    function queueRouteChange() {
      if (powerSaving?.isSuspended() || navigationTimer !== null) return;
      navigationTimer = setTimeout(() => {
        navigationTimer = null;
        routeChange();
      }, 0);
    }

    function delay(ms) {
      return new Promise((resolve) => {
        const timer = setTimeout(finish, ms);

        function finish() {
          clearTimeout(timer);
          lobbyCardDelays.delete(finish);
          resolve();
        }

        lobbyCardDelays.add(finish);
      });
    }

    return { activate, delay };
  }

  namespace.registerModule('contentRuntimeLifecycle', Object.freeze({ create }));
})();
