/* eslint jsdoc/require-jsdoc: off -- Packaged extension worker module. */
(() => {
  function install(api) {
    let operation = Promise.resolve();

    api.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message?.type !== 'fesAutoConnectClaim') return false;
      let roomId;

      try {
        const url = new URL(sender?.url);

        const currentUrl = new URL(sender.tab?.url || sender.url);

        roomId = currentUrl.pathname.match(
          /^\/[a-z]{2}(?:-[a-z]{2,4})?\/cs2\/room\/([^/]+)\/?$/i
        )?.[1];
        if (
          sender.id !== api.runtime.id ||
          sender.frameId !== 0 ||
          !Number.isInteger(sender.tab?.id) ||
          sender.tab.id < 0 ||
          sender.tab.incognito === true ||
          (sender.tab.cookieStoreId && sender.tab.cookieStoreId !== 'firefox-default') ||
          url.origin !== 'https://www.faceit.com' ||
          currentUrl.origin !== url.origin ||
          (sender.origin && sender.origin !== url.origin) ||
          !globalThis.FES_MATCH_POWER_SAVING.isMatchId(roomId) ||
          roomId !== message.roomId ||
          typeof message.manual !== 'boolean'
        )
          return false;
      } catch {
        return false;
      }

      // Only this worker writes these records. Persist BEFORE granting a click.
      // Never expire, evict or release an attempt: a missing reply is not a failed click.
      const consume = async () => {
        const key = `fesAutoConnect:${roomId.toLowerCase()}`;
        const stored = await api.storage.local.get([key, 'autoConnectServer', 'extensionEnabled']);

        if (message.manual) {
          await api.storage.local.set({ [key]: 'manual' });

          return false;
        }
        if (
          Object.hasOwn(stored, key) ||
          stored.autoConnectServer !== true ||
          stored.extensionEnabled === false
        )
          return false;
        await api.storage.local.set({ [key]: 'attempted' });

        return true;
      };
      const pending = operation.then(consume);

      operation = pending.catch(() => {});
      pending.then(
        (claimed) => sendResponse({ claimed }),
        () => sendResponse({ claimed: false })
      );

      return true;
    });
  }
  globalThis.FES_AUTO_CONNECT_BACKGROUND = Object.freeze({ install });
})();
