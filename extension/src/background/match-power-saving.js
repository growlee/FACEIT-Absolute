/* eslint jsdoc/require-jsdoc: off -- Packaged extension worker module. */
(() => {
  const FACEIT_ORIGIN = 'https://www.faceit.com';
  // One shared website session only. Never apply a regular-window match to a
  // private window or Firefox container, which can authenticate another account.
  const supportedTab = (tab) =>
    tab?.incognito !== true && (!tab?.cookieStoreId || tab.cookieStoreId === 'firefox-default');

  function install(api) {
    const policy = globalThis.FES_MATCH_POWER_SAVING;
    const settings = {};
    let snapshot = null;
    let pending = null;
    let generation = 0;
    let revision = 0;
    let lastAttempt = null;
    let persisted = Promise.resolve();

    const enabled = () =>
      policy.mode(settings[policy.KEY]) !== 'off' && settings.extensionEnabled !== false;
    const ready = Promise.all([
      api.storage.local
        .get([policy.KEY, 'extensionEnabled'])
        .then((stored) => {
          for (const key of [policy.KEY, 'extensionEnabled']) {
            if (!Object.hasOwn(settings, key)) settings[key] = stored[key];
          }
        })
        .catch(() => {}),
      api.storage.session
        .get(policy.SNAPSHOT_KEY)
        .then((stored) => {
          if (generation === 0) snapshot = stored[policy.SNAPSHOT_KEY] || null;
        })
        .catch(() => {}),
    ]).then(() => {
      if (!enabled()) {
        snapshot = null;

        return;
      }
      const attempt = snapshot?.attemptedAt ?? snapshot?.confirmedAt;

      if (Number.isFinite(attempt) && attempt >= 0 && attempt <= Date.now()) lastAttempt = attempt;
    });

    function isContent(sender) {
      if (
        sender?.id !== api.runtime.id ||
        sender.frameId !== 0 ||
        !Number.isInteger(sender.tab?.id) ||
        sender.tab.id < 0
      )
        return false;
      if (!supportedTab(sender.tab)) return false;
      try {
        return (
          new URL(sender.url).origin === FACEIT_ORIGIN &&
          (!sender.origin || sender.origin === FACEIT_ORIGIN)
        );
      } catch {
        return false;
      }
    }
    const isPopup = (sender) =>
      sender?.id === api.runtime.id &&
      !sender.tab &&
      sender.url === api.runtime.getURL('popup.html');
    const getState = async () => {
      await ready;

      return policy.view(snapshot, settings);
    };

    const popupState = async () => {
      await ready;
      const tabs = await api.tabs.query({ active: true, currentWindow: true }).catch(() => []);

      return policy.view(tabs.some((tab) => !supportedTab(tab)) ? null : snapshot, settings);
    };

    function persistSnapshot() {
      const publishedGeneration = generation;
      const value = snapshot;

      persisted = persisted
        .then(() => {
          if (value && publishedGeneration !== generation) return undefined;

          return value
            ? api.storage.session.set({ [policy.SNAPSHOT_KEY]: value })
            : api.storage.session.remove(policy.SNAPSHOT_KEY);
        })
        .catch(() => {});
    }

    async function broadcast() {
      const current = ++revision;
      const publishedGeneration = generation;
      const tabs = await api.tabs.query({ url: FACEIT_ORIGIN + '/*' }).catch(() => []);

      if (current !== revision || publishedGeneration !== generation) return;
      const message = { type: 'fesMatchPowerSavingState', state: policy.view(snapshot, settings) };

      void popupState()
        .then((state) => api.runtime.sendMessage({ ...message, state }))
        .catch(() => {});
      await Promise.all(
        tabs
          .filter(supportedTab)
          .map((tab) => api.tabs.sendMessage(tab.id, message, { frameId: 0 }).catch(() => {}))
      );
    }

    async function refresh(tabId, force) {
      await ready;
      if (!enabled()) return getState();
      if (pending) return pending;
      const now = Date.now();

      if (lastAttempt !== null && now - lastAttempt < (force ? 5000 : policy.REFRESH_MS))
        return getState();
      lastAttempt = now;
      const startedGeneration = generation;

      pending = (async () => {
        let timeout;
        let observation;

        try {
          observation = await Promise.race([
            api.tabs.sendMessage(tabId, { type: 'fesMatchPowerSavingObserve' }, { frameId: 0 }),
            new Promise((_, reject) => {
              timeout = setTimeout(() => reject(new Error('observation_timeout')), 16000);
            }),
          ]);
        } catch {
          observation = null;
        } finally {
          clearTimeout(timeout);
        }
        if (startedGeneration === generation) {
          snapshot = { ...policy.accept(snapshot, observation), attemptedAt: now };
          persistSnapshot();
          await broadcast();
        }

        return getState();
      })().finally(() => {
        pending = null;
      });

      return pending;
    }

    api.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (
        message?.type === 'fesMatchPowerSavingGetState' &&
        (isContent(sender) || isPopup(sender))
      ) {
        (isPopup(sender) ? popupState() : getState()).then(sendResponse);

        return true;
      }
      if (message?.type === 'fesMatchPowerSavingRefresh' && isContent(sender)) {
        refresh(sender.tab.id, message.force === true).then(sendResponse, () =>
          sendResponse(policy.view(snapshot, settings))
        );

        return true;
      }

      return false;
    });
    api.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local' || (!changes[policy.KEY] && !changes.extensionEnabled)) return;
      if (changes[policy.KEY]) settings[policy.KEY] = changes[policy.KEY].newValue;
      if (changes.extensionEnabled) settings.extensionEnabled = changes.extensionEnabled.newValue;
      generation++;
      lastAttempt = null;
      if (
        (changes[policy.KEY] && policy.mode(settings[policy.KEY]) === 'off') ||
        changes.extensionEnabled?.newValue === false
      ) {
        snapshot = null;
        persistSnapshot();
      }
      void ready.then(broadcast).catch(() => {});
    });

    return Object.freeze({
      getState,
      isSuspended: async (tab) => supportedTab(tab) && (await getState()).suspended,
    });
  }

  globalThis.FES_MATCH_POWER_SAVING_BACKGROUND = Object.freeze({ install });
})();
