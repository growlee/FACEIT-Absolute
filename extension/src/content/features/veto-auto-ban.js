(() => {
  // Veto auto-ban with cancel (adoption plan M7, Administrator 2026-11-25). Opt-in and free.
  // On the user's own captain turn it shows a 3-second cancellable notice, then clicks the
  // ban control of the first still-available map or location from the user's ordered list.
  // Any doubt (whose turn, unknown or repeated names, several controls) means no click.
  // Only the packaged selectors below are used: remote runtime selectors never reach here.
  const namespace = globalThis.FACEIT_ABSOLUTE;

  if (!namespace?.i18n || !namespace?.config || !namespace?.domUtils) {
    throw new Error('[FACEIT ABSOLUTE] veto auto-ban dependencies are not initialized.');
  }

  const { t } = namespace.i18n;
  const { isVisibleElement } = namespace.domUtils;
  const api = /** @type {typeof chrome} */ (
    /** @type {any} */ (globalThis).browser || globalThis.chrome
  );
  const ENABLED_KEY = 'vetoAutoBanEnabled';
  const MAP_LIST_KEY = 'vetoMapBanList';
  const SERVER_LIST_KEY = 'vetoServerBanList';
  const STORAGE_KEYS = [ENABLED_KEY, MAP_LIST_KEY, SERVER_LIST_KEY, 'extensionEnabled'];
  // FACEIT veto DOM, packaged. A veto row is a match preference card (FACEIT's PreferenceCard,
  // the same card the room keeps for the chosen map and server after the veto); flag images
  // mark locations and game images mark maps. Rows are read from the whole room: the veto list
  // container has no stable name, and any unexpected enabled control in a row means no click.
  const VETO_ITEM = '[data-testid="matchPreference"]';
  const VETO_ITEM_NAME = '[class*="MiddleSlotWrapper"] [class*="styles__Name"]';
  const SERVER_MARK = '[src*="/flags/"]';
  const MAP_MARK = '[src*="/games/"]';
  const DISABLED_SCOPE = 'fieldset[disabled], [inert], [hidden], [aria-disabled="true"]';
  const OWN_SCOPE = '[data-fes-owned], [class^="fes-"], [class*=" fes-"]';
  // A ban control must name the ban in one of FACEIT's interface languages: whole words
  // only, so "banner" or a lone Pick never qualify. A label that also says pick is refused.
  // FACEIT's own labels (packages.intl.ban / pick, read from its locale bundles 2026-11-25)
  // come first: the Russian ban button says «Блок», the Ukrainian «Заборонити».
  const BAN_WORDS = new Set([
    'ban',
    'блок',
    'заборонити',
    'bann',
    'prohibir',
    'bannir',
    'banir',
    'banla',
    'zákaz',
    'estä',
    'baniraj',
    'забрана',
    'stäng',
    'larangan',
    'cấm',
    'المنع',
    '接続を禁止',
    '금지',
    'แบน',
    '封禁',
    'бан',
    'банить',
    'забанить',
    'заблокировать',
    'забанити',
    'banear',
    'bannen',
    'zbanuj',
    'banuj',
    'yasakla',
    'interzice',
  ]);
  const PICK_WORDS = new Set([
    'pick',
    'выбрать',
    'вибір',
    'wahl',
    'elección',
    'choisir',
    'escolher',
    'escolha',
    'seç',
    'wskazanie',
    'vyber',
    'valitse',
    'odaberi',
    'kiválasztás',
    'избери',
    'välj',
    'kutip',
    'piliin',
    'chọn',
    'قطف',
    '選抜',
    '선택',
    'เลือก',
    '挑选',
    'пик',
    'обрати',
    'wybierz',
    'wählen',
  ]);
  const TOAST_ID = 'fes-veto-auto-ban-toast';
  const DONE_MS = 3000;
  const COUNTDOWN_SECONDS = 3;
  const POLL_MS = 1000;
  const MAX_LIST = 32;
  const powerSaving = namespace.matchPowerSaving;
  const normalize = (value) =>
    String(value ?? '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  const mapAliases = new Map();

  for (const map of namespace.config.mapPool || []) {
    const aliases = [map.name, map.id, `de_${map.id}`, ...(map.id === 'dust2' ? ['dust 2'] : [])];

    for (const alias of aliases) mapAliases.set(normalize(alias), map.id);
  }
  const locations = new Map(
    (namespace.config.vetoLocations || []).map((name) => [normalize(name), name])
  );
  const known = { map: new Set(mapAliases.values()), server: new Set(locations.values()) };
  const settings = { [ENABLED_KEY]: false, [MAP_LIST_KEY]: [], [SERVER_LIST_KEY]: [] };
  /** @type {null | {key: string, room: string, path: string, button: Element, label: string, root: HTMLElement, message: HTMLElement, count: HTMLElement, cancel: HTMLElement, timer: any, left: number}} */
  let pending = null;
  // Turn already acted on (clicked or cancelled); a click also waits for a turn change.
  let settledKey = '';
  // Room of the last click until its veto shows no enabled control again. Fail-safe: if
  // FACEIT gives the user two own turns in a row without ever showing the controls off in
  // between, the second turn is intentionally left to the user.
  let awaitingIdle = '';
  let pollTimer = null;
  let disposed = false;
  // After an extension reload, update or disable this script's listeners are dead; it then
  // stays off for good, whatever its last known settings were.
  let orphaned = false;

  function contextAvailable() {
    if (orphaned) return false;
    try {
      orphaned = !api?.runtime?.id;
    } catch {
      orphaned = true;
    }

    return !orphaned;
  }

  const enabled = () =>
    !disposed &&
    contextAvailable() &&
    settings[ENABLED_KEY] === true &&
    settings.extensionEnabled !== false &&
    Boolean(namespace.runtimeConfig) &&
    !namespace.runtimeConfig.isDisabled('vetoAutoBan');
  const active = () => enabled() && !powerSaving?.isSuspended();

  function roomId() {
    const id = location.pathname.match(/^\/[a-z]{2}(?:-[a-z]{2,4})?\/cs2\/room\/([^/]+)\/?$/i)?.[1];

    return globalThis.FES_MATCH_POWER_SAVING?.isMatchId?.(id) ? id : '';
  }

  function readList(kind, value) {
    if (!Array.isArray(value)) return [];
    const ids = value.filter((item) => typeof item === 'string' && known[kind].has(item));

    return [...new Set(ids)].slice(0, MAX_LIST);
  }

  const identify = (kind, label) =>
    (kind === 'map' ? mapAliases : locations).get(normalize(label)) || '';

  function readKind(item) {
    const server = Boolean(item.querySelector(SERVER_MARK));
    const map = Boolean(item.querySelector(MAP_MARK));

    if (server === map) return null;

    return server ? 'server' : 'map';
  }

  function readName(item) {
    const names = item.querySelectorAll(VETO_ITEM_NAME);

    return names.length === 1 ? names[0].textContent || '' : null;
  }

  function isBanControl(button) {
    // NFC and combining marks keep accented and Thai words whole.
    const words = [button.textContent, button.getAttribute('aria-label'), button.title].flatMap(
      (value) =>
        normalize(value)
          .normalize('NFC')
          .split(/[^\p{L}\p{M}\p{N}]+/u)
    );

    return words.some((word) => BAN_WORDS.has(word)) && !words.some((word) => PICK_WORDS.has(word));
  }

  // A control the extension itself put into the row. Only the row and what is inside it count:
  // the extension also marks <html> and other page ancestors with fes- classes, and those
  // say nothing about the button (matching them hid every FACEIT ban button).
  function isOwnControl(button, item) {
    const own = button.closest(OWN_SCOPE);

    return Boolean(own) && item.contains(own);
  }

  // The row's enabled, visible ban control as a list of zero or one; null when the row also
  // offers any other enabled control or more than one ban control.
  function enabledControls(item) {
    const controls = [...item.querySelectorAll('button')].filter(
      (button) =>
        !isOwnControl(button, item) &&
        !button.disabled &&
        !button.hasAttribute('disabled') &&
        !button.closest(DISABLED_SCOPE) &&
        isVisibleElement(button)
    );

    return controls.length > 1 || (controls.length === 1 && !isBanControl(controls[0]))
      ? null
      : controls;
  }

  // The ban to make now, or null when this is not clearly the user's own turn.
  function plan() {
    const room = roomId();

    if (!room) return null;
    const items = document.querySelectorAll(VETO_ITEM);
    const rows = [];

    for (const item of items) {
      const controls = enabledControls(item);

      if (!controls) return null;
      rows.push({ item, kind: readKind(item), label: readName(item), button: controls[0] });
    }
    const live = rows.filter((row) => row.button);

    if (!live.length) return { idle: true };
    // Our turn shows enabled ban controls of exactly one recognised kind.
    const kind = live[0].kind;

    if (!kind || live.some((row) => row.kind !== kind)) return null;
    const byId = new Map();

    for (const row of rows.filter((entry) => entry.kind === kind)) {
      const id = row.label === null ? '' : identify(kind, row.label);

      if (!id || byId.has(id)) return null;
      byId.set(id, row);
    }
    const order = kind === 'map' ? settings[MAP_LIST_KEY] : settings[SERVER_LIST_KEY];
    const available = live.map((row) => identify(kind, row.label)).sort();
    const key = `${room}|${kind}|${available.join(',')}`;

    for (const id of order) {
      const row = byId.get(id);

      if (row?.button) return { key, room, button: row.button, label: row.label.trim() };
    }

    return { key, room, button: null };
  }

  function removeToast() {
    document.getElementById(TOAST_ID)?.remove();
  }

  // Escape cancels from anywhere on the page while a countdown runs, not only in the notice.
  function onEscape(event) {
    if (event.key !== 'Escape' || !pending) return;
    stopPending(true);
  }

  // keepRoot leaves the notice in place for the result announcement.
  function stopPending(suppress, keepRoot = false) {
    if (!pending) return;
    clearTimeout(pending.timer);
    document.removeEventListener('keydown', onEscape, true);
    if (suppress) settledKey = pending.key;
    if (!keepRoot) pending.root.remove();
    pending = null;
  }

  function announceDone(entry) {
    entry.count.remove();
    entry.cancel.remove();
    entry.message.textContent = t('vetoAutoBanDone', { name: entry.label });
    setTimeout(() => entry.root.remove(), DONE_MS);
  }

  function showToast(label, onCancel) {
    removeToast();
    const root = document.createElement('div');
    const message = document.createElement('p');
    const count = document.createElement('span');
    const cancel = document.createElement('button');

    root.id = TOAST_ID;
    root.className = 'fes-veto-toast';
    root.dataset.fesOwned = 'veto-auto-ban';
    root.setAttribute('role', 'group');
    root.setAttribute('aria-label', t('vetoAutoBanTitle'));
    count.className = 'fes-veto-toast__count';
    count.setAttribute('aria-hidden', 'true');
    count.textContent = t('vetoAutoBanCountdown', { seconds: COUNTDOWN_SECONDS });
    message.className = 'fes-veto-toast__message';
    message.setAttribute('role', 'status');
    message.setAttribute('aria-live', 'polite');
    cancel.type = 'button';
    cancel.className = 'fes-veto-toast__cancel';
    cancel.textContent = t('vetoAutoBanCancel');
    cancel.addEventListener('click', onCancel);
    root.append(message, count, cancel);
    (document.body || document.documentElement).append(root);
    // Filled after insertion so the live region announces it once; the countdown is silent.
    message.textContent = t('vetoAutoBanToast', { name: label, seconds: COUNTDOWN_SECONDS });

    return { root, message, count, cancel };
  }

  function start(next) {
    stopPending(false);
    const entry = {
      key: next.key,
      room: next.room,
      path: location.pathname,
      button: next.button,
      label: next.label,
      left: COUNTDOWN_SECONDS,
      timer: null,
      ...showToast(next.label, () => {
        if (pending === entry) stopPending(true);
      }),
    };

    document.addEventListener('keydown', onEscape, true);
    const step = () => {
      if (pending !== entry) return;
      entry.left -= 1;
      if (entry.left > 0) {
        entry.count.textContent = t('vetoAutoBanCountdown', { seconds: entry.left });
        entry.timer = setTimeout(step, 1000);
      } else void fire(entry);
    };

    pending = entry;
    entry.timer = setTimeout(step, 1000);
  }

  function stillValid(entry) {
    const now = active() ? plan() : null;

    return (
      pending === entry &&
      now?.key === entry.key &&
      now.button === entry.button &&
      now.room === entry.room &&
      location.pathname === entry.path &&
      entry.button.isConnected
    );
  }

  // Everything is checked again right before the only click of this turn, including the
  // stored setting itself; an unreadable storage means no click.
  async function fire(entry) {
    let stored = null;

    try {
      if (stillValid(entry))
        stored = await api.storage.local.get([ENABLED_KEY, 'extensionEnabled']);
    } catch {
      stored = null;
    }
    const valid =
      stored?.[ENABLED_KEY] === true && stored.extensionEnabled !== false && stillValid(entry);

    stopPending(false, valid);
    if (!valid) return;
    settledKey = entry.key;
    awaitingIdle = entry.room;
    /** @type {HTMLElement} */ (entry.button).click();
    announceDone(entry);
  }

  function poll() {
    if (!active()) {
      sync();

      return;
    }
    const next = plan();

    if (next?.idle || (awaitingIdle && roomId() !== awaitingIdle)) awaitingIdle = '';
    if (pending && (next?.key !== pending.key || next?.button !== pending.button))
      stopPending(false);
    if (!next?.button || pending || awaitingIdle || next.key === settledKey) return;
    start(next);
  }

  function sync() {
    const on = active();

    if (!on) {
      stopPending(false);
      removeToast();
    }
    if (on && pollTimer === null) pollTimer = setInterval(poll, POLL_MS);
    if (!on && pollTimer !== null) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  function apply(values) {
    for (const name of STORAGE_KEYS) {
      if (!Object.hasOwn(values, name)) continue;
      if (name === MAP_LIST_KEY) settings[name] = readList('map', values[name]);
      else if (name === SERVER_LIST_KEY) settings[name] = readList('server', values[name]);
      else settings[name] = values[name];
    }
  }

  namespace.registerModule('vetoAutoBan', Object.freeze({ enabled, plan, poll }));
  if (globalThis.FACEIT_ABSOLUTE_PRELOAD_CHECK) return;
  api.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !STORAGE_KEYS.some((name) => changes[name])) return;
    apply(
      Object.fromEntries(
        STORAGE_KEYS.filter((name) => changes[name]).map((name) => [name, changes[name].newValue])
      )
    );
    sync();
  });
  // The remote kill switch (M3) and match power saving stop it without a reload.
  namespace.runtimeConfig?.subscribe?.(sync);
  powerSaving?.subscribe?.(sync);
  globalThis.addEventListener?.('pagehide', () => {
    disposed = true;
    sync();
  });
  globalThis.addEventListener?.('pageshow', () => {
    disposed = false;
    sync();
  });
  void Promise.resolve(api.storage.local.get(STORAGE_KEYS))
    .then((stored) => {
      apply(Object.fromEntries(STORAGE_KEYS.map((name) => [name, stored?.[name]])));
      sync();
    })
    .catch(() => {});
})();
