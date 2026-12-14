// Search tab: finds popup settings by their visible names. A switch or a list is
// changed right in the result; any other setting opens in its own tab.
(() => {
  const literal = globalThis.FES_POPUP_I18N?.literal || ((value) => value);
  const input = /** @type {HTMLInputElement|null} */ (
    document.getElementById('settingsSearchInput')
  );
  const list = document.getElementById('settingsSearchResults');
  const status = document.getElementById('settingsSearchStatus');
  const panel = document.querySelector('[data-panel="search"]');

  if (!input || !list || !status || !panel) return;
  const LIMIT = 40;
  const CONTROLS = 'input, select, textarea, button, summary';
  // Nested elements whose text does not name the control around them.
  const NOT_NAME =
    'select, option, output, script, style, svg, input, textarea, button, [aria-hidden="true"], [role="status"]';
  /** @type {{ entry: Entry, mirror: HTMLInputElement|HTMLSelectElement }[]} */
  let rendered = [];

  /**
   * @typedef {object} Entry
   * @property {HTMLElement} control Original popup control.
   * @property {'switch'|'pressed'|'select'|'go'} kind How the result changes it.
   * @property {string} name Setting name.
   * @property {string} path Tab and sections holding the setting.
   * @property {string} text Normalized searchable text.
   */

  /**
   * Lower-case text with collapsed spaces, «ё» matched as «е».
   *
   * @param {string} value Text.
   * @returns {string} Comparable text.
   */
  const normalize = (value) =>
    String(value || '')
      .toLocaleLowerCase()
      .replace(/ё/g, 'е')
      .replace(/\s+/g, ' ')
      .trim();
  const clean = (value) =>
    String(value || '')
      .replace(/\s+/g, ' ')
      .trim();

  /**
   * Visible text of an element without the text of nested controls and icons.
   *
   * @param {Element|null} root Element.
   * @param {string} [skip] Nested elements left out.
   * @returns {string} Text of the element itself.
   */
  function textOf(root, skip = NOT_NAME) {
    if (!root) return '';
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let text = '';

    while (walker.nextNode()) {
      const skipped = walker.currentNode.parentElement?.closest(skip);

      if (!skipped || skipped === root || !root.contains(skipped)) {
        text += ` ${walker.currentNode.nodeValue}`;
      }
    }

    return clean(text);
  }

  /**
   * Texts of the elements an attribute refers to by id.
   *
   * @param {Element} element Element holding the attribute.
   * @param {string} attribute `aria-labelledby` or `aria-describedby`.
   * @returns {string} Joined texts.
   */
  function referenced(element, attribute) {
    return clean(
      (element.getAttribute(attribute) || '')
        .split(/\s+/)
        .map((id) => document.getElementById(id))
        .filter((target) => target && target.getAttribute('role') !== 'status')
        .map((target) => textOf(target))
        .join(' ')
    );
  }

  /**
   * Accessible name of a popup control.
   *
   * @param {HTMLElement} control Input, list, button or summary.
   * @returns {string} Name shown to the user.
   */
  function nameOf(control) {
    // A section summary is named by its heading, without the subtitle below it.
    if (control.matches('summary'))
      return textOf(control.querySelector('strong') || control, `${NOT_NAME}, small`);
    const labels = /** @type {HTMLInputElement} */ (control).labels;

    return (
      referenced(control, 'aria-labelledby') ||
      clean(control.getAttribute('aria-label')) ||
      (labels?.length ? textOf(labels[0]) : '') ||
      (control.matches('button') ? textOf(control) : '') ||
      clean(control.getAttribute('title') || control.getAttribute('placeholder')) ||
      textOf(control.closest('.setting, .range-row, .hide-list__item, .map-row'))
    );
  }

  /**
   * Tab and section names above a control, outermost first.
   *
   * @param {HTMLElement} control Setting control.
   * @param {Element} tabPanel Popup tab panel holding it.
   * @returns {string} Path such as «Кастомизация › Просмотр».
   */
  function pathOf(control, tabPanel) {
    const parts = [];

    for (let node = control.parentElement; node && node !== tabPanel; node = node.parentElement) {
      if (node.matches('details')) {
        const summary = node.querySelector(':scope > summary');

        if (summary && summary !== control) parts.unshift(nameOf(summary));
      } else if (node.matches('[role="tabpanel"][aria-labelledby]')) {
        parts.unshift(referenced(node, 'aria-labelledby'));
        const heading = node.parentElement?.querySelector(':scope > h3');

        if (heading) parts.unshift(textOf(heading));
      }
    }
    const tab = document.querySelector(`.tab[data-tab="${tabPanel.getAttribute('data-panel')}"]`);

    parts.unshift(clean(tab?.getAttribute('data-title')));

    return parts.filter(Boolean).join(' › ');
  }

  /**
   * Whether a control is shown in the popup. Hidden only inside an unselected
   * «Скрытие блоков» section counts as shown: opening the result selects it.
   * Rows hidden by the popup's own rules (account-only groups, a disabled
   * auto-ban, an effect set to none) are not offered.
   *
   * @param {HTMLElement} control Setting control.
   * @param {Element} tabPanel Popup tab panel holding it.
   * @returns {boolean} Whether it is shown in the popup.
   */
  function isOffered(control, tabPanel) {
    for (let node = control; node && node !== tabPanel; node = node.parentElement) {
      const sectionTab =
        node.hidden &&
        node.matches('[role="tabpanel"]') &&
        node.id &&
        document.querySelector(`[role="tab"][aria-controls="${node.id}"]`);

      if (!sectionTab && (node.hidden || getComputedStyle(node).display === 'none')) return false;
    }

    return true;
  }

  /**
   * How a result changes a control.
   *
   * @param {HTMLElement} control Setting control.
   * @returns {Entry['kind']} Switch, pressed chip, list or open-only.
   */
  function kindOf(control) {
    if (control.matches('input[type="checkbox"]')) return 'switch';
    if (control.matches('button.visibility-chip[aria-pressed]')) return 'pressed';
    // A picker whose value is only used by its own button is opened, not set.
    if (control.matches('select:not([multiple]):not([data-search-go])')) return 'select';

    return 'go';
  }

  /**
   * Current searchable settings in popup order, one per name and path.
   *
   * @returns {Entry[]} Settings found in the popup.
   */
  function collect() {
    const entries = [];
    const seen = new Set();

    for (const tabPanel of document.querySelectorAll('.content [data-panel]')) {
      if (tabPanel === panel) continue;
      for (const element of tabPanel.querySelectorAll(CONTROLS)) {
        const control = /** @type {HTMLElement} */ (element);

        if (
          control.matches(
            // Help questions and the language list's own button are not settings.
            'input[type="hidden"], input[type="search"], [role="tab"], [data-map-clear], select *, .customization-faq summary, .customization-trust__more > summary'
          ) ||
          !isOffered(control, tabPanel)
        )
          continue;
        const name = nameOf(control);
        const path = pathOf(control, tabPanel);
        const key = `${normalize(name)}\n${normalize(path)}`;

        if (name.length < 2 || seen.has(key)) continue;
        seen.add(key);
        const hint = [
          referenced(control, 'aria-describedby'),
          clean(control.getAttribute('title')),
          control.matches('summary') ? textOf(control.querySelector('small')) : '',
        ].join(' ');

        entries.push({
          control,
          kind: kindOf(control),
          name,
          path,
          text: normalize(`${name} ${path} ${hint}`),
        });
      }
    }

    return entries;
  }

  /**
   * Settings matching every word of the query, best name matches first.
   *
   * @param {string} query Search text.
   * @returns {Entry[]} Matches.
   */
  function search(query) {
    const words = normalize(query).split(' ').filter(Boolean);
    const whole = words.join(' ');

    if (!words.length) return [];

    return collect()
      .filter((entry) => words.every((word) => entry.text.includes(word)))
      .map((entry, order) => {
        const name = normalize(entry.name);
        let rank = 3;

        if (name.startsWith(whole)) rank = 0;
        else if (name.includes(whole)) rank = 1;
        else if (words.every((word) => name.includes(word))) rank = 2;

        return { entry, order, rank };
      })
      .sort((a, b) => a.rank - b.rank || a.order - b.order)
      .map(({ entry }) => entry);
  }

  const isDisabled = (control) =>
    Boolean(
      /** @type {HTMLInputElement} */ (control).disabled ||
      control.closest('fieldset[disabled]') ||
      control.getAttribute('aria-disabled') === 'true'
    );
  const isOn = (entry) =>
    entry.kind === 'pressed'
      ? entry.control.getAttribute('aria-pressed') === 'true'
      : /** @type {HTMLInputElement} */ (entry.control).checked;

  /** Show the current state of the original controls in the results. */
  function sync() {
    for (const { entry, mirror } of rendered) {
      if (!entry.control.isConnected) continue;
      const disabled = isDisabled(entry.control);

      // Write only changes: a same-value `disabled` write is still an attribute
      // mutation and would wake the state observer below again.
      if (mirror.disabled !== disabled) mirror.disabled = disabled;
      if (mirror instanceof HTMLInputElement) mirror.checked = isOn(entry);
      else mirror.value = /** @type {HTMLSelectElement} */ (entry.control).value;
    }
  }

  /**
   * Change the original control the way the popup user would.
   *
   * @param {Entry} entry Setting.
   * @param {HTMLInputElement|HTMLSelectElement} mirror Result control.
   */
  function apply(entry, mirror) {
    if (!entry.control.isConnected || isDisabled(entry.control)) {
      sync();

      return;
    }
    if (mirror instanceof HTMLSelectElement) {
      const select = /** @type {HTMLSelectElement} */ (entry.control);

      select.value = mirror.value;
      select.dispatchEvent(new Event('input', { bubbles: true }));
      select.dispatchEvent(new Event('change', { bubbles: true }));
    } else entry.control.click();
    // Handlers may refuse the change or update it after storage replies.
    setTimeout(sync, 0);
  }

  /**
   * Result control that changes the setting in place, when it has one.
   *
   * @param {Entry} entry Setting.
   * @returns {HTMLElement|null} Switch, list or nothing.
   */
  function mirrorOf(entry) {
    /** @type {HTMLInputElement|HTMLSelectElement} */
    let mirror;
    let shown;

    if (entry.kind === 'switch' || entry.kind === 'pressed') {
      mirror = document.createElement('input');
      mirror.type = 'checkbox';
      shown = document.createElement('label');
      shown.className = 'switch';
      const slider = document.createElement('span');

      slider.className = 'slider';
      shown.append(mirror, slider);
    } else if (entry.kind === 'select') {
      mirror = document.createElement('select');
      mirror.className = 'map-text settings-search__select';
      for (const option of /** @type {HTMLSelectElement} */ (entry.control).options) {
        mirror.add(new Option(clean(option.textContent), option.value, false, false));
        mirror.options[mirror.options.length - 1].disabled = option.disabled;
      }
      shown = mirror;
    } else return null;
    mirror.setAttribute('aria-label', entry.name);
    mirror.addEventListener('change', () => apply(entry, mirror));
    rendered.push({ entry, mirror });

    return shown;
  }

  /**
   * One search result: the setting name opens it, a switch or list changes it.
   *
   * @param {Entry} entry Setting.
   * @returns {HTMLLIElement} Result row.
   */
  function row(entry) {
    const item = document.createElement('li');
    const go = document.createElement('button');
    const name = document.createElement('span');
    const path = document.createElement('span');

    item.className = 'settings-search__item';
    // Labels are copied in the current language; a language change re-renders them.
    item.dataset.fesUserContent = '';
    go.type = 'button';
    go.className = 'settings-search__go';
    go.title = literal('Показать настройку');
    name.className = 'settings-search__name';
    name.textContent = entry.name;
    path.className = 'settings-search__path';
    path.textContent = entry.path;
    go.append(name, path);
    go.addEventListener('click', () => {
      if (globalThis.FES_POPUP_REVEAL?.(entry.control)) return;
      // Come back to the results: showing the tab re-renders them, then say why.
      /** @type {HTMLElement|null} */ (document.querySelector('.tab[data-tab="search"]'))?.click();
      setTimeout(() => {
        status.textContent = literal('Эта настройка сейчас недоступна.');
      }, 0);
    });
    item.append(go);
    const mirror = mirrorOf(entry);

    if (mirror) item.append(mirror);
    else item.classList.add('settings-search__item--go');

    return item;
  }

  /** Show the results for the current query. */
  function render() {
    const query = input.value;
    const results = search(query);

    rendered = [];
    list.setAttribute('aria-label', literal('Найденные настройки'));
    list.replaceChildren(...results.slice(0, LIMIT).map(row));
    sync();
    if (!normalize(query)) status.textContent = '';
    else if (!results.length) status.textContent = literal('Ничего не найдено');
    else status.textContent = `${literal('Найдено настроек')}: ${results.length}`;
  }

  /** Focus the field whenever the search tab is shown. */
  function onPanelShown() {
    if (!panel.classList.contains('is-active')) return;
    render();
    input.focus({ preventScroll: true });
  }

  input.addEventListener('input', render);
  input.addEventListener('keydown', (event) => {
    const first = /** @type {HTMLButtonElement|null} */ (
      list.querySelector('.settings-search__go')
    );

    if (event.key === 'Enter' && first) {
      event.preventDefault();
      first.click();
    } else if (event.key === 'ArrowDown' && first) {
      event.preventDefault();
      first.focus();
    }
  });
  // Arrow keys move between result names; Escape returns to the field.
  list.addEventListener('keydown', (event) => {
    const names = Array.from(list.querySelectorAll('.settings-search__go'));
    const index = names.indexOf(/** @type {Element} */ (event.target));

    if (index < 0) return;
    const next = { ArrowDown: index + 1, ArrowUp: index - 1 }[event.key];

    if (event.key === 'Escape') {
      event.preventDefault();
      input.focus();
    } else if (next !== undefined) {
      event.preventDefault();
      /** @type {HTMLElement} */ (names[next] || input).focus();
    }
  });
  new MutationObserver(onPanelShown).observe(panel, {
    attributes: true,
    attributeFilter: ['class'],
  });
  chrome.storage.onChanged.addListener(() => setTimeout(sync, 0));
  // Popup modules disable and re-enable their controls while they work (the audio
  // tab while it saves) without a storage change: follow the originals' states.
  let syncQueued = false;

  new MutationObserver((records) => {
    if (!rendered.length || syncQueued) return;
    // The results' own controls live in the panel; only originals matter.
    if (records.every((record) => panel.contains(record.target))) return;
    syncQueued = true;
    queueMicrotask(() => {
      syncQueued = false;
      sync();
    });
  }).observe(document.querySelector('.content') || document.body, {
    attributes: true,
    attributeFilter: ['disabled', 'aria-disabled', 'aria-pressed'],
    subtree: true,
  });
  globalThis.FES_EXTENSION_LANGUAGE?.subscribe?.(() => {
    if (!panel.classList.contains('is-active')) return;
    const focused = panel.contains(document.activeElement);

    render();
    // A language chosen from a result re-renders that result: keep focus in the tab.
    if (focused && !panel.contains(document.activeElement)) input.focus();
  });
  onPanelShown();
})();
