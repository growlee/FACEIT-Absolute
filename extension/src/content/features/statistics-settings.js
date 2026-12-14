(() => {
  const namespace = (globalThis.FACEIT_ABSOLUTE ||= {});
  const keys = Object.freeze([
    'statisticsLobbyPlayersEnabled',
    'statisticsLobbyMapsEnabled',
    'statisticsLobbyCommentsEnabled',
    'statisticsLobbySelectionEnabled',
    'statisticsLobbyForecastEnabled',
    'statisticsLobbyFormEnabled',
    'statisticsLobbyRolesEnabled',
    'statisticsLobbyPeakEloEnabled',
    'statisticsLobbyRatingEnabled',
    'statisticsProfilePlayerEnabled',
    'statisticsProfileDemosEnabled',
    'statisticsProfileEncountersEnabled',
    'statisticsLevelProgressEnabled',
  ]);
  const enabled = new Map(keys.map((key) => [key, false]));
  const listeners = new Set();
  const changedBeforeRead = new Set();
  let hydrated = false;
  let resolveReady = () => {};
  const ready = new Promise((resolve) => {
    resolveReady = () => resolve(undefined);
  });

  namespace.registerModule('statisticsSettings', {
    keys,
    ready,
    isEnabled(key) {
      return hydrated && enabled.get(key) === true;
    },
    subscribe(listener) {
      listeners.add(listener);

      return () => listeners.delete(listener);
    },
  });

  if (globalThis.FACEIT_ABSOLUTE_PRELOAD_CHECK) {
    hydrated = true;
    resolveReady();

    return;
  }

  // Listen before reading: a popup change must win over an older storage snapshot.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    const changedKeys = [];

    for (const key of keys) {
      if (!Object.prototype.hasOwnProperty.call(changes, key)) continue;
      if (!hydrated) changedBeforeRead.add(key);
      const value = changes[key].newValue === true;

      if (enabled.get(key) === value) continue;
      enabled.set(key, value);
      changedKeys.push(key);
    }
    if (!hydrated || !changedKeys.length) return;
    for (const listener of listeners) listener(changedKeys);
  });

  chrome.storage.local.get([...keys], (settings) => {
    const readFailed = Boolean(chrome.runtime.lastError);

    for (const key of keys) {
      if (!changedBeforeRead.has(key)) enabled.set(key, !readFailed && settings[key] === true);
    }
    hydrated = true;
    changedBeforeRead.clear();
    resolveReady();
  });
})();
