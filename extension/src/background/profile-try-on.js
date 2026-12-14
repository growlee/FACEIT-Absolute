/* eslint jsdoc/require-jsdoc: off -- Packaged extension worker module. */
(() => {
  // A try-on is a one-shot grant for the tab the popup opened. The FACEIT page
  // peeks it while it finds the owner's profile and takes it once on that
  // profile, so a reload finds nothing and shows the real profile again.
  const KEY_PREFIX = 'fesProfileTryOn:';
  const TTL_MS = 2 * 60_000;
  const MAX_PEEKS = 3;
  // After a library try-on the tab may keep that one item: «установите его» in
  // the notice applies it while the notice can still be open.
  const APPLY_PREFIX = 'fesProfileTryOnApply:';
  const APPLY_TTL_MS = 30 * 60_000;
  const FACEIT_HOME_URL = 'https://www.faceit.com/';
  // The popup offers fixed presets; the public library page offers any of its
  // items, so its grants carry only a well-formed id the backend then resolves.
  const LIBRARY_ITEM_ID = /^[A-Za-z0-9_-]{3,64}$/;
  // One click opens one tab: repeated page events within this window are refused.
  const LIBRARY_START_INTERVAL_MS = 2_000;

  function install(
    api,
    {
      isPopupSender,
      isLibrarySender,
      isFaceitSender,
      fetchLibraryItem,
      readConnectedAccount,
      applyLibraryItem,
      onTryOnShown,
    }
  ) {
    const presets = globalThis.FES_PROFILE_TRY_ON_PRESETS;
    const sessionStorage = api.storage?.session;

    if (!presets || !sessionStorage) return;

    let operation = Promise.resolve();
    let lastLibraryStartAt = -Infinity;
    const serialize = (task) => {
      const pending = operation.then(task);

      operation = pending.catch(() => {});

      return pending;
    };

    api.tabs?.onRemoved?.addListener((tabId) => {
      void sessionStorage
        .remove([`${KEY_PREFIX}${tabId}`, `${APPLY_PREFIX}${tabId}`])
        .catch(() => {});
    });

    // The viewer's own photo lives only in storage.local (written by the popup).
    async function readOwnImage() {
      const key = presets.OWN_IMAGE_STORAGE_KEY;
      const value = (await api.storage.local.get(key))[key];

      if (!presets.isOwnImage(value)) throw new Error('Own image is unavailable');

      return value;
    }

    async function start(grant) {
      if (grant.ownImage) await readOwnImage();
      const tab = await api.tabs.create({ url: FACEIT_HOME_URL, active: true });

      if (!Number.isInteger(tab?.id)) throw new Error('Tab was not created');
      await sessionStorage.set({
        [`${KEY_PREFIX}${tab.id}`]: { ...grant, expiresAt: Date.now() + TTL_MS, peeks: 0 },
      });
    }

    const isValidGrant = (entry) =>
      entry.ownImage === true ||
      presets.isPresetId(entry.libraryItemId) ||
      (entry.library === true &&
        typeof entry.libraryItemId === 'string' &&
        LIBRARY_ITEM_ID.test(entry.libraryItemId));

    async function claim(tabId, phase) {
      const key = `${KEY_PREFIX}${tabId}`;
      const entry = (await sessionStorage.get(key))[key];

      if (!entry || !isValidGrant(entry) || !(entry.expiresAt > Date.now()) || phase === 'drop') {
        if (entry) await sessionStorage.remove(key);

        return null;
      }
      if (phase === 'peek') {
        if (entry.peeks >= MAX_PEEKS) {
          await sessionStorage.remove(key);

          return null;
        }
        await sessionStorage.set({ [key]: { ...entry, peeks: entry.peeks + 1 } });

        return entry.ownImage ? { ownImage: true } : readLibraryGrant(entry);
      }
      // Consume before the network read: a reload during it must not reapply.
      await sessionStorage.remove(key);

      return entry.ownImage
        ? { ownImage: true, take: true }
        : { ...readLibraryGrant(entry), take: true };
    }

    const readLibraryGrant = (entry) =>
      entry.firstBackground === true
        ? { libraryItemId: entry.libraryItemId, firstBackground: true }
        : { libraryItemId: entry.libraryItemId };

    // After a FACEIT connection the success page opens the profile in this tab:
    // an account that never had a background sees the first preset there, shown
    // to the viewer only, with one click to keep it. The tab's own grant wins.
    function offerFirstBackground(tabId) {
      if (!Number.isInteger(tabId) || tabId <= 0) return Promise.resolve(false);
      const key = `${KEY_PREFIX}${tabId}`;

      return serialize(async () => {
        if ((await sessionStorage.get(key))[key]) return false;
        await sessionStorage.set({
          [key]: {
            libraryItemId: presets.presets[0].id,
            firstBackground: true,
            expiresAt: Date.now() + TTL_MS,
            peeks: 0,
          },
        });

        return true;
      });
    }

    // One apply at a time per tab: the entry is taken before the network call.
    async function takeApplyItem(tabId) {
      const key = `${APPLY_PREFIX}${tabId}`;
      const entry = (await sessionStorage.get(key))[key];

      await sessionStorage.remove(key);
      if (
        !entry ||
        !(entry.expiresAt > Date.now()) ||
        typeof entry.libraryItemId !== 'string' ||
        !LIBRARY_ITEM_ID.test(entry.libraryItemId) ||
        typeof entry.faceitPlayerId !== 'string' ||
        !entry.faceitPlayerId
      )
        return null;

      return entry;
    }

    // Runs outside the grant queue so a slow backend does not hold other tabs.
    async function loadPreset(libraryItemId) {
      const customization = (await fetchLibraryItem(libraryItemId))?.customization;

      if (
        !customization ||
        typeof customization !== 'object' ||
        customization.library_item_id !== libraryItemId
      ) {
        throw new Error('Invalid library item');
      }

      return { libraryItemId, customization };
    }

    api.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message?.type === 'fesProfileTryOnStart') {
        const fromLibrary = isLibrarySender?.(sender) === true;
        let grant = null;

        if (fromLibrary) {
          grant = { libraryItemId: message.libraryItemId, library: true };
        } else if (isPopupSender(sender)) {
          grant =
            message.ownImage === true
              ? { ownImage: true }
              : { libraryItemId: message.libraryItemId };
        }
        if (!grant || !isValidGrant(grant)) return false;
        if (fromLibrary) {
          if (Date.now() - lastLibraryStartAt < LIBRARY_START_INTERVAL_MS) {
            sendResponse({ ok: false, error: 'Try-on already started' });

            return false;
          }
          lastLibraryStartAt = Date.now();
        }
        serialize(() => start(grant)).then(
          () => sendResponse({ ok: true }),
          (error) => sendResponse({ ok: false, error: error?.message || 'Try-on failed' })
        );

        return true;
      }
      if (message?.type === 'fesProfileTryOnApply') {
        if (!isFaceitSender(sender) || sender.frameId !== 0 || !Number.isInteger(sender.tab?.id))
          return false;
        serialize(() => takeApplyItem(sender.tab.id))
          .then((entry) =>
            entry
              ? applyLibraryItem(entry.libraryItemId, entry.faceitPlayerId)
              : { ok: false, status: 'expired' }
          )
          .then(
            (result) =>
              sendResponse({
                ok: result?.ok === true,
                status: String(result?.status || ''),
                error: String(result?.error || ''),
              }),
            () => sendResponse({ ok: false, status: 'error', error: '' })
          );

        return true;
      }
      if (message?.type !== 'fesProfileTryOnClaim') return false;
      if (
        !isFaceitSender(sender) ||
        sender.frameId !== 0 ||
        !Number.isInteger(sender.tab?.id) ||
        !['peek', 'take', 'drop'].includes(message.phase)
      )
        return false;
      serialize(() => claim(sender.tab.id, message.phase))
        .then((grant) => {
          if (!grant?.take) return grant;

          if (grant.ownImage)
            return readOwnImage().then((ownImageDataUrl) => ({ ownImageDataUrl }));

          return loadPreset(grant.libraryItemId).then((data) =>
            grant.firstBackground ? { ...data, firstBackground: true } : data
          );
        })
        .then(async (data) => {
          if (!data?.customization && !data?.ownImageDataUrl) return data;
          // The notice tells a connected viewer how to keep the background.
          const account = await Promise.resolve()
            .then(() => readConnectedAccount?.())
            .catch(() => null);
          const connectedNickname = account?.nickname;

          if (typeof connectedNickname !== 'string') return data;
          // A library item can be applied from the notice, bound to this account;
          // the own photo cannot, nor an account without a known identity.
          const canApply =
            Boolean(data.libraryItemId && connectedNickname && account.faceitPlayerId) &&
            typeof applyLibraryItem === 'function' &&
            (await sessionStorage
              .set({
                [`${APPLY_PREFIX}${sender.tab.id}`]: {
                  libraryItemId: data.libraryItemId,
                  faceitPlayerId: account.faceitPlayerId,
                  expiresAt: Date.now() + APPLY_TTL_MS,
                },
              })
              .then(
                () => true,
                () => false
              ));

          return { ...data, connectedNickname, canApply };
        })
        .then(
          (data) => {
            // The first-background preview is the extension's offer, not the viewer's try-on.
            if ((data?.customization || data?.ownImageDataUrl) && !data.firstBackground)
              onTryOnShown?.();
            sendResponse({ ok: true, data });
          },
          () => sendResponse({ ok: false })
        );

      return true;
    });

    return Object.freeze({ offerFirstBackground });
  }
  globalThis.FES_PROFILE_TRY_ON_BACKGROUND = Object.freeze({ install });
})();
