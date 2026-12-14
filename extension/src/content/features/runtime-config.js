(() => {
  // Content view of the remote runtime config (M3). The background stores the server copy;
  // this module only reads it, validates it with the shared contract and reports which
  // packaged features are switched off and which display anchors are overridden.
  const namespace = (globalThis.FACEIT_ABSOLUTE ||= {});
  const contract = globalThis.FES_RUNTIME_CONFIG;
  const listeners = new Set();
  /** @type {ReturnType<NonNullable<typeof contract>['normalize']>} */
  let config = null;

  if (!contract) throw new Error('[FACEIT ABSOLUTE] runtime config contract is not loaded.');
  const version = (() => {
    try {
      return chrome.runtime.getManifest().version;
    } catch {
      return '0';
    }
  })();

  function apply(stored) {
    const next = contract.normalize(stored?.value);
    const before = JSON.stringify(config);

    config = next;
    if (JSON.stringify(config) === before) return;
    for (const listener of listeners) {
      try {
        listener();
      } catch {
        // One feature's reaction must not stop the others.
      }
    }
  }

  namespace.registerModule(
    'runtimeConfig',
    Object.freeze({
      isDisabled: (feature) => contract.isDisabled(config, feature, version),
      selectors: (id) => contract.selectorList(config, id, version),
      revision: () => config?.revision ?? null,
      subscribe(listener) {
        listeners.add(listener);

        return () => listeners.delete(listener);
      },
    })
  );

  if (globalThis.FACEIT_ABSOLUTE_PRELOAD_CHECK) return;
  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes[contract.STORAGE_KEY])
        apply(changes[contract.STORAGE_KEY].newValue);
    });
    chrome.storage.local.get(contract.STORAGE_KEY, (stored) => {
      if (!chrome.runtime.lastError) apply(stored?.[contract.STORAGE_KEY]);
    });
    // The background refreshes at most once per REFRESH_MS; these are only nudges.
    const nudge = () => {
      try {
        chrome.runtime.sendMessage({ type: 'fesRuntimeConfigRefresh' }, () => {
          void chrome.runtime.lastError;
        });
      } catch {
        clearInterval(timer);
      }
    };
    const timer = setInterval(nudge, contract.REFRESH_MS);

    nudge();
  } catch {
    // An invalidated extension context keeps the packaged behaviour.
  }
})();
