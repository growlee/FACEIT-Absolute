// Store rating request (Admin, 2026-11-22). Store and development builds only: the
// packager strips this file, its stylesheet and both popup.html tags from GitHub builds.
// Shown at most one notice at a time, a week after the current install, never with
// incentives or gated features; "Not now" waits two weeks, "Never"/"Rate" end it.
(() => {
  const STATE_KEY = 'fesRatingPromptV1';
  const INSTALL_KEY = 'fesReferralInstallV1';
  const BACKGROUND_SAVED_KEY = 'fesRatingBackgroundSavedAt';
  const DAY_MS = 86_400_000;
  const APPLY_DELAY_MS = 3 * DAY_MS;
  const FIRST_DELAY_MS = 7 * DAY_MS;
  const SNOOZE_MS = 14 * DAY_MS;
  // Other notices resolve from storage and a worker reply; let them settle first.
  const SETTLE_MS = 700;
  const STAR_PATH = 'm12 2.8 2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3-4.6-4.4 6.3-.9Z';
  const STORES = Object.freeze({
    chrome: Object.freeze({
      url: 'https://chromewebstore.google.com/detail/faceit-absolute/immjippehkkpphboodnbbchgmpabmpec/reviews',
      text: 'Оценка в Chrome Web Store поможет другим найти расширение',
    }),
    firefox: Object.freeze({
      url: 'https://addons.mozilla.org/firefox/addon/faceit-absolute/',
      text: 'Оценка в Firefox Add-ons поможет другим найти расширение',
    }),
  });

  /**
   * Store page of the package's own distribution channel.
   *
   * @param {unknown} channel Package channel reported by the worker.
   * @param {boolean} firefox Whether the popup runs in Firefox.
   * @returns {{url: string, text: string} | null} Store, or null when none applies.
   */
  function storeFor(channel, firefox) {
    if (channel === 'chrome_web_store') return STORES.chrome;
    if (channel === 'firefox_amo') return STORES.firefox;
    // Test builds follow the browser so both store paths stay checkable.
    if (channel === 'development') return firefox ? STORES.firefox : STORES.chrome;

    return null;
  }

  function isApplyDue(state, installedAt, now, backgroundSavedAt) {
    if (state?.applyTriggeredAt) return false;
    const savedAt = Number(backgroundSavedAt);

    return (
      Number.isFinite(savedAt) &&
      savedAt >= installedAt &&
      savedAt - installedAt >= APPLY_DELAY_MS &&
      now - installedAt >= APPLY_DELAY_MS
    );
  }

  /**
   * Whether the request may be shown now.
   *
   * @param {any} state Stored prompt state.
   * @param {number} installedAt Current installation time, ms.
   * @param {number} now Current time, ms.
   * @param {object} [options] Trigger options.
   * @param {number} [options.backgroundSavedAt] Timestamp when a background was saved, ms.
   * @returns {boolean} Eligibility apart from other visible notices.
   */
  function isDue(state, installedAt, now, options = {}) {
    if (state?.done) return false;
    if (!Number.isFinite(installedAt) || !Number.isFinite(now)) return false;
    const snoozedUntil = Number(state?.snoozedUntil);

    if (Number.isFinite(snoozedUntil) && now < snoozedUntil) return false;
    if (now - installedAt >= FIRST_DELAY_MS) return true;

    return isApplyDue(state, installedAt, now, options?.backgroundSavedAt);
  }

  globalThis.FES_RATING_PROMPT = Object.freeze({
    APPLY_DELAY_MS,
    BACKGROUND_SAVED_KEY,
    FIRST_DELAY_MS,
    SNOOZE_MS,
    STATE_KEY,
    isDue,
    notifyBackgroundSaved,
    storeFor,
  });

  const storage = globalThis.chrome?.storage?.local;
  const readStorage = () =>
    new Promise((resolve) => {
      try {
        storage.get([STATE_KEY, INSTALL_KEY, BACKGROUND_SAVED_KEY], (stored) =>
          resolve(globalThis.chrome.runtime.lastError ? null : stored || {})
        );
      } catch {
        resolve(null);
      }
    });
  const writeState = (state) =>
    new Promise((resolve) => {
      try {
        storage.set({ [STATE_KEY]: state }, () => resolve(!globalThis.chrome.runtime.lastError));
      } catch {
        resolve(false);
      }
    });
  const readChannel = () =>
    new Promise((resolve) => {
      try {
        // The existing popup-only reply carries the package channel; no new message type.
        globalThis.chrome.runtime.sendMessage({ type: 'fesTechnicalDataConsentGet' }, (reply) =>
          resolve(globalThis.chrome.runtime.lastError || !reply?.ok ? null : reply.channel)
        );
      } catch {
        resolve(null);
      }
    });
  const settle = () => new Promise((resolve) => setTimeout(resolve, SETTLE_MS));

  let startInFlight = false;
  let pendingRetry = false;

  /** Record a fresh background save and surface the request when eligible. */
  async function notifyBackgroundSaved() {
    if (!storage) return;
    const savedAt = Date.now();

    await new Promise((resolve) => {
      try {
        storage.set({ [BACKGROUND_SAVED_KEY]: savedAt }, () => resolve());
      } catch {
        resolve();
      }
    });
    await start({ skipSettle: true });
  }

  /**
   * Show the request once per popup when it is due and no other notice is visible.
   *
   * @param {object} [options] Display options.
   * @param {boolean} [options.skipSettle] Skip settle delay after live background save.
   */
  async function start(options = {}) {
    const skipSettle = options?.skipSettle === true;
    const notices = document.querySelector('.popup-notices');

    if (!notices || !storage || document.getElementById('ratingPrompt')) return;
    if (startInFlight) {
      if (skipSettle) pendingRetry = true;

      return;
    }
    startInFlight = true;
    pendingRetry = false;
    try {
      await show({ notices, skipSettle });
    } finally {
      startInFlight = false;
      if (pendingRetry && !document.getElementById('ratingPrompt')) {
        pendingRetry = false;
        void start({ skipSettle: true });
      }
    }
  }

  async function show({ notices, skipSettle }) {
    const [stored, channel] = await Promise.all([
      readStorage(),
      readChannel(),
      skipSettle ? Promise.resolve() : settle(),
    ]);
    const store = storeFor(
      channel,
      typeof globalThis.browser?.runtime?.getBrowserInfo === 'function'
    );

    if (!stored || !store) return;
    const now = Date.now();
    let state = stored[STATE_KEY] && typeof stored[STATE_KEY] === 'object' ? stored[STATE_KEY] : {};

    if (state.done) return;
    if (!Number.isFinite(Number(state.firstSeenAt))) {
      // Fallback start for installs without a recorded installation time.
      state = { ...state, firstSeenAt: now };
      await writeState(state);
    }
    const recorded = Date.parse(stored[INSTALL_KEY]?.installed_at);
    const installedAt = Number.isFinite(recorded) ? recorded : Number(state.firstSeenAt);
    const backgroundSavedAt = Number(stored[BACKGROUND_SAVED_KEY]);
    // The diagnostics notice is informational and stays until dismissed, which most users
    // never do; it would block this request for good. rating-prompt.css hides it while the
    // request is visible, without dismissing it.
    const yields = new Set(['ratingPrompt', 'diagnosticsBanner']);
    const othersVisible = () =>
      [...notices.children].some((notice) => !yields.has(notice.id) && !notice.hidden);

    if (
      document.getElementById('ratingPrompt') ||
      !isDue(state, installedAt, now, { backgroundSavedAt }) ||
      othersVisible()
    )
      return;
    if (!(now - installedAt >= FIRST_DELAY_MS) && !state.applyTriggeredAt) {
      state = { ...state, applyTriggeredAt: now };
      void writeState(state);
    }
    const { literal } = globalThis.FES_POPUP_I18N;
    const banner = document.createElement('div');

    banner.id = 'ratingPrompt';
    banner.className = 'update-banner rating-prompt';
    // Built with DOM calls, not markup strings (Firefox add-on review rejects innerHTML).
    const SVG = 'http://www.w3.org/2000/svg';
    const element = (tag, attributes = {}, children = [], namespace = null) => {
      const node = namespace
        ? document.createElementNS(namespace, tag)
        : document.createElement(tag);

      for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
      node.append(...children);

      return node;
    };
    const icon = (className, shapes) =>
      element(
        'svg',
        { ...(className ? { class: className } : {}), viewBox: '0 0 24 24', 'aria-hidden': 'true' },
        shapes.map(([tag, attributes]) => element(tag, attributes, [], SVG)),
        SVG
      );
    const clock = [
      ['circle', { cx: '12', cy: '12', r: '8.5' }],
      ['path', { d: 'M12 7.5V12l3 2' }],
    ];
    const cross = [
      ['circle', { cx: '12', cy: '12', r: '8.5' }],
      ['path', { d: 'm6 6 12 12' }],
    ];

    banner.append(
      icon('rating-prompt__icon', [['path', { d: STAR_PATH }]]),
      element('strong', { class: 'rating-prompt__title', id: 'ratingPromptTitle' }),
      element('p', { class: 'rating-prompt__text', id: 'ratingPromptText' }),
      element('div', { class: 'rating-prompt__actions' }, [
        element(
          'a',
          {
            class: 'rating-prompt__rate',
            id: 'ratingPromptRate',
            target: '_blank',
            rel: 'noreferrer',
          },
          [icon('', [['path', { class: 'is-filled', d: STAR_PATH }]]), element('span')]
        ),
        element(
          'button',
          { class: 'rating-prompt__action', id: 'ratingPromptLater', type: 'button' },
          [icon('', clock), element('span')]
        ),
        element(
          'button',
          {
            class: 'rating-prompt__action rating-prompt__never',
            id: 'ratingPromptNever',
            type: 'button',
          },
          [icon('', cross), element('span')]
        ),
      ])
    );
    const part = (id) => /** @type {HTMLElement} */ (banner.querySelector(`#${id}`));
    const label = (id) => /** @type {HTMLElement} */ (banner.querySelector(`#${id} > span`));
    const rate = /** @type {HTMLAnchorElement} */ (part('ratingPromptRate'));

    part('ratingPromptTitle').textContent = literal('Нравится FACEIT Absolute?');
    part('ratingPromptText').textContent = literal(store.text);
    label('ratingPromptRate').textContent = literal('Оценить');
    rate.href = store.url;
    label('ratingPromptLater').textContent = literal('Не сейчас');
    label('ratingPromptNever').textContent = literal('Никогда');

    let observer;
    const hide = () => {
      const hadFocus = banner.contains(document.activeElement);

      banner.hidden = true;
      observer?.disconnect();
      // Keep keyboard focus on a surviving control instead of the hidden notice.
      if (hadFocus)
        /** @type {HTMLElement | null} */ (document.querySelector('.tab.is-active'))?.focus();
    };
    const finish = (next) => {
      hide();

      return writeState({ ...state, ...next });
    };

    const openStore = (event) => {
      event.preventDefault();
      // Record the answer before the new tab takes focus and may close the popup.
      void finish({ done: 'rated', answeredAt: Date.now() }).then(() => {
        const tabs = globalThis.chrome?.tabs;

        if (typeof tabs?.create === 'function') tabs.create({ url: store.url });
        else globalThis.open(store.url, '_blank', 'noreferrer');
      });
    };

    rate.addEventListener('click', openStore);
    // Middle-click opens the store natively; record the answer the same way.
    rate.addEventListener('auxclick', (event) => {
      if (event.button === 1) openStore(event);
    });
    part('ratingPromptLater').addEventListener('click', () => {
      void finish({ snoozedUntil: Date.now() + SNOOZE_MS });
    });
    part('ratingPromptNever').addEventListener('click', () => {
      void finish({ done: 'never', answeredAt: Date.now() });
    });

    notices.append(banner);
    // One notice at a time: a later notice replaces this request for the session.
    observer = new MutationObserver(() => {
      if (othersVisible()) hide();
    });
    observer.observe(notices, {
      attributes: true,
      attributeFilter: ['hidden'],
      subtree: true,
      childList: true,
    });
  }

  globalThis.chrome?.storage?.onChanged?.addListener?.((changes, areaName) => {
    if (areaName === 'local' && Object.hasOwn(changes, BACKGROUND_SAVED_KEY)) {
      void start({ skipSettle: true });
    }
  });

  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', () => void start(), { once: true });
  else void start();
})();
