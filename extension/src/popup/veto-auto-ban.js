(() => {
  // Popup settings of the veto auto-ban (adoption plan M7): an off-by-default toggle and two
  // ordered lists of packaged map ids and location names, stored in chrome.storage.local.
  const toggle = /** @type {HTMLInputElement | null} */ (
    document.getElementById('vetoAutoBanEnabled')
  );

  if (!toggle) return;
  const literal = (value) => globalThis.FES_POPUP_I18N?.literal?.(value) ?? value;
  const config = globalThis.FACEIT_ABSOLUTE?.config || {};
  const MAX_LIST = 32;
  // Packaged flags (icons/flags) for the country each FACEIT location is in.
  const FLAGS = Object.freeze({
    Netherlands: 'nl',
    Germany: 'de',
    UK: 'gb',
    France: 'fr',
    Sweden: 'se',
    Finland: 'fi',
    Moscow: 'ru',
    Yekaterinburg: 'ru',
    Novosibirsk: 'ru',
    Vladivostok: 'ru',
    Kazakhstan: 'kz',
    Chicago: 'us',
    Dallas: 'us',
    Denver: 'us',
    'San Jose': 'us',
    Virginia: 'us',
    'Sao Paulo': 'br',
    'Buenos Aires': 'ar',
    Santiago: 'cl',
    Lima: 'pe',
  });
  const assetUrl = (path) => {
    try {
      return chrome.runtime.getURL(path);
    } catch {
      return path;
    }
  };

  /**
   * Picture for one list item: the map's packaged image or the location's country flag.
   *
   * @param {'map' | 'server'} kind List kind.
   * @param {string} value Map id or location name.
   * @returns {HTMLImageElement | null} Decorative image, or null when none is packaged.
   */
  function badge(kind, value) {
    const path =
      kind === 'map'
        ? config.mapImages?.[value]
        : FLAGS[value] && `icons/flags/${FLAGS[value]}.svg`;

    if (!path) return null;
    const image = document.createElement('img');

    image.className = `veto-auto-ban__badge${kind === 'server' ? ' veto-auto-ban__badge--flag' : ''}`;
    image.src = assetUrl(path);
    image.alt = '';
    image.setAttribute('aria-hidden', 'true');

    return image;
  }
  const kinds = {
    map: {
      key: 'vetoMapBanList',
      items: document.getElementById('vetoMapBanItems'),
      select: /** @type {HTMLSelectElement} */ (document.getElementById('vetoMapBanAdd')),
      add: /** @type {HTMLButtonElement} */ (document.getElementById('vetoMapBanAddButton')),
      choose: 'Выберите карту',
      options: (config.mapPool || []).map((map) => ({ value: map.id, label: map.name })),
      values: [],
    },
    server: {
      key: 'vetoServerBanList',
      items: document.getElementById('vetoServerBanItems'),
      select: /** @type {HTMLSelectElement} */ (document.getElementById('vetoServerBanAdd')),
      add: /** @type {HTMLButtonElement} */ (document.getElementById('vetoServerBanAddButton')),
      choose: 'Выберите сервер',
      options: (config.vetoLocations || []).map((name) => ({ value: name, label: name })),
      values: [],
    },
  };
  const changedBeforeRead = new Set();
  // The map pool the admin panel enables (lobby.enabled_maps, kept by the popup under this key,
  // as for «Позиции на картах»). Maps outside it are neither offered nor listed, but stay stored,
  // so they come back if the admin enables them again. Unknown or empty pool: every map.
  const POOL_KEY = config.enabledMapIdsStorageKey || 'enabledMapIds';
  /** @type {Set<string> | null} */
  let pool = null;
  const readPool = (value) => {
    const ids = Array.isArray(value) ? value.filter((id) => typeof id === 'string') : [];
    const known = ids.filter((id) => kinds.map.options.some((option) => option.value === id));

    return known.length ? new Set(known) : null;
  };
  const inPool = (kind, value) => kind !== 'map' || !pool || pool.has(value);
  const shown = (kind) => kinds[kind].values.filter((value) => inPool(kind, value));
  let loaded = false;

  /**
   * Keep known, unique packaged values in their stored order.
   *
   * @param {'map' | 'server'} kind List kind.
   * @param {unknown} value Stored value.
   * @returns {string[]} Clean ordered list.
   */
  function sanitize(kind, value) {
    const allowed = new Set(kinds[kind].options.map((option) => option.value));

    return Array.isArray(value)
      ? [...new Set(value.filter((item) => typeof item === 'string' && allowed.has(item)))].slice(
          0,
          MAX_LIST
        )
      : [];
  }

  const labelOf = (kind, value) =>
    kinds[kind].options.find((option) => option.value === value)?.label || value;

  /**
   * Build one row control with an accessible name that includes the item.
   *
   * @param {string} text Visible symbol.
   * @param {string} label Accessible name.
   * @param {string} action Row action id.
   * @param {boolean} disabled Whether the action is unavailable.
   * @returns {HTMLButtonElement} Control.
   */
  function button(text, label, action, disabled) {
    const element = document.createElement('button');

    element.type = 'button';
    element.className = 'veto-auto-ban__button veto-auto-ban__button--icon';
    element.textContent = text;
    element.setAttribute('aria-label', label);
    element.title = label;
    element.dataset.vetoAction = action;
    element.disabled = disabled;

    return element;
  }

  /**
   * Drag handle of one row: a pointer drag moves the row, and with keyboard focus the up and
   * down arrows move it one place, so ordering never needs a pointer.
   *
   * @param {string} label Item name for the accessible name.
   * @returns {HTMLButtonElement} Handle.
   */
  function grip(label) {
    const element = document.createElement('button');
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');

    element.type = 'button';
    element.className = 'veto-auto-ban__drag';
    element.dataset.vetoAction = 'drag';
    element.setAttribute('aria-label', `${literal('Переместить')}: ${label}`);
    element.setAttribute('aria-describedby', 'vetoAutoBanDragHint');
    element.setAttribute('aria-keyshortcuts', 'ArrowUp ArrowDown');
    element.title = literal('Перетащите или используйте стрелки вверх и вниз');
    icon.setAttribute('viewBox', '0 0 24 24');
    icon.setAttribute('aria-hidden', 'true');
    for (const [cx, cy] of [
      [9, 6],
      [15, 6],
      [9, 12],
      [15, 12],
      [9, 18],
      [15, 18],
    ]) {
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');

      dot.setAttribute('cx', String(cx));
      dot.setAttribute('cy', String(cy));
      dot.setAttribute('r', '1.6');
      icon.append(dot);
    }
    element.append(icon);

    return element;
  }

  /**
   * Rebuild one ordered list and its add picker.
   *
   * @param {'map' | 'server'} kind List kind.
   * @param {{value: string | undefined, action: string} | null} focus Keyboard focus to restore.
   */
  function render(kind, focus) {
    const entry = kinds[kind];
    const rows = shown(kind).map((value, index) => {
      const row = document.createElement('li');
      const order = document.createElement('span');
      const name = document.createElement('span');
      const label = labelOf(kind, value);
      const picture = badge(kind, value);

      row.className = 'veto-auto-ban__row';
      row.dataset.vetoValue = value;
      order.className = 'veto-auto-ban__order';
      order.textContent = String(index + 1);
      order.setAttribute('aria-hidden', 'true');
      name.className = 'veto-auto-ban__name';
      name.textContent = label;
      row.append(grip(label), order);
      if (picture) row.append(picture);
      row.append(name, button('×', `${literal('Убрать')}: ${label}`, 'remove', false));

      return row;
    });

    if (!rows.length) {
      const empty = document.createElement('li');

      empty.className = 'veto-auto-ban__empty';
      empty.textContent = literal('Список пуст');
      rows.push(empty);
    }
    entry.items.replaceChildren(...rows);
    const left = entry.options.filter(
      (option) => inPool(kind, option.value) && !entry.values.includes(option.value)
    );
    const placeholder = document.createElement('option');

    placeholder.value = '';
    placeholder.textContent = literal(entry.choose);
    entry.select.replaceChildren(
      placeholder,
      ...left.map((option) => {
        const element = document.createElement('option');

        element.value = option.value;
        element.textContent = option.label;

        return element;
      })
    );
    // Editing waits for the stored lists, so an early add cannot overwrite them.
    entry.select.disabled = !loaded || !left.length;
    entry.add.disabled = !loaded || !left.length;
    if (!focus) return;
    const row = [...entry.items.children].find(
      (item) => /** @type {HTMLElement} */ (item).dataset.vetoValue === focus.value
    );
    const candidates = row
      ? [focus.action, 'drag', 'remove'].map((action) =>
          row.querySelector(`[data-veto-action="${action}"]`)
        )
      : [];
    const target =
      candidates.find((element) => element && !element.disabled) ||
      entry.items.querySelector('[data-veto-action="remove"]') ||
      (entry.select.disabled ? toggle : entry.select);

    /** @type {HTMLElement} */ (target).focus();
  }

  /**
   * Store a new order of the shown items and redraw it; items hidden by the map pool keep their
   * place after them.
   *
   * @param {'map' | 'server'} kind List kind.
   * @param {string[]} visible New ordered list of the shown items.
   * @param {{value: string | undefined, action: string} | null} focus Keyboard focus to restore.
   */
  function save(kind, visible, focus) {
    const hidden = kinds[kind].values.filter((value) => !inPool(kind, value));
    const values = sanitize(kind, [...visible, ...hidden]);

    kinds[kind].values = values;
    render(kind, focus);
    chrome.storage.local.set({ [kinds[kind].key]: values });
  }

  // Reorder motion: neighbours slide into their new places (FLIP) and the dragged row
  // settles under the pointer; none of it runs when the system asks for reduced motion.
  const MOVE_MS = 160;
  const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const animated = () => !reducedMotion?.matches && typeof Element.prototype.animate === 'function';

  /**
   * Top edge of every row, by stored value.
   *
   * @param {HTMLElement} list Rendered list.
   * @returns {Map<string, number>} Row tops before a reorder.
   */
  function rowTops(list) {
    return new Map(
      [...list.querySelectorAll('[data-veto-value]')].map((item) => [
        /** @type {HTMLElement} */ (item).dataset.vetoValue || '',
        item.getBoundingClientRect().top,
      ])
    );
  }

  /**
   * Slide rows from their old tops to the new layout.
   *
   * @param {HTMLElement} list Rendered list.
   * @param {Map<string, number>} before Row tops captured before the reorder.
   * @param {Element | null} skip Row that follows the pointer itself.
   */
  function slideRows(list, before, skip) {
    if (!animated()) return;
    for (const item of list.querySelectorAll('[data-veto-value]')) {
      const from = before.get(/** @type {HTMLElement} */ (item).dataset.vetoValue || '');

      if (item === skip || from === undefined) continue;
      const shift = from - item.getBoundingClientRect().top;

      if (Math.abs(shift) < 1) continue;
      item.animate([{ transform: `translateY(${shift}px)` }, { transform: 'none' }], {
        duration: MOVE_MS,
        easing: 'cubic-bezier(0.2, 0, 0, 1)',
      });
    }
  }

  for (const [kind, entry] of Object.entries(kinds)) {
    entry.items.addEventListener('click', (event) => {
      const control = /** @type {HTMLElement} */ (event.target).closest?.('[data-veto-action]');
      const row = /** @type {HTMLElement | null} */ (control?.closest('[data-veto-value]'));

      if (!control || !row) return;
      const values = shown(kind);
      const index = values.indexOf(row.dataset.vetoValue);
      const action = control.getAttribute('data-veto-action');

      if (index < 0 || action !== 'remove') return;
      values.splice(index, 1);
      save(kind, values, { value: values[Math.min(index, values.length - 1)], action: 'remove' });
    });
    // Keyboard reordering on the focused handle.
    entry.items.addEventListener('keydown', (event) => {
      const handle = /** @type {HTMLElement} */ (event.target).closest?.(
        '[data-veto-action="drag"]'
      );
      const row = /** @type {HTMLElement | null} */ (handle?.closest('[data-veto-value]'));
      const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];

      if (!handle || !row || !step) return;
      event.preventDefault();
      const values = shown(kind);
      const index = values.indexOf(row.dataset.vetoValue);
      const target = index + step;

      if (index < 0 || target < 0 || target >= values.length) return;
      [values[index], values[target]] = [values[target], values[index]];
      const before = rowTops(entry.items);

      save(kind, values, { value: row.dataset.vetoValue, action: 'drag' });
      slideRows(entry.items, before, null);
    });
    // Pointer drag: the card is lifted out of the list into a fixed layer, so it can be carried
    // anywhere in the popup (edges included) without widening the page; a dashed slot keeps its
    // place, neighbours slide aside, and on release the card settles into the slot.
    entry.items.addEventListener('pointerdown', (event) => {
      const handle = /** @type {HTMLElement} */ (event.target).closest?.(
        '[data-veto-action="drag"]'
      );
      const row = /** @type {HTMLElement | null} */ (handle?.closest('[data-veto-value]'));

      if (!handle || !row || event.button !== 0) return;
      event.preventDefault();
      const list = entry.items;
      const value = row.dataset.vetoValue || '';
      const box = row.getBoundingClientRect();
      const grabX = event.clientX - box.left;
      const grabY = event.clientY - box.top;
      const slot = document.createElement('li');
      const place = (/** @type {number} */ x, /** @type {number} */ y) => {
        row.style.left = `${x - grabX}px`;
        row.style.top = `${y - grabY}px`;
      };
      const renumber = () => {
        let position = 0;

        for (const item of list.children) {
          if (item === slot) position += 1;
          else if (/** @type {HTMLElement} */ (item).dataset.vetoValue) position += 1;
          else continue;
          const order = (item === slot ? row : item).querySelector('.veto-auto-ban__order');

          if (order) order.textContent = String(position);
        }
      };

      slot.className = 'veto-auto-ban__slot';
      slot.style.height = `${box.height}px`;
      slot.setAttribute('aria-hidden', 'true');
      list.insertBefore(slot, row);
      row.classList.add('is-dragging');
      row.style.width = `${box.width}px`;
      place(event.clientX, event.clientY);
      document.body.append(row);
      const move = (/** @type {PointerEvent} */ next) => {
        place(next.clientX, next.clientY);
        // Hidden lists (the toggle was switched off mid-drag) have no layout to aim at.
        if (!toggle.checked) return;
        const before = [...list.querySelectorAll('[data-veto-value]')].find((item) => {
          const rect = item.getBoundingClientRect();

          return next.clientY < rect.top + rect.height / 2;
        });

        if (before ? slot.nextElementSibling === before : list.lastElementChild === slot) return;
        const tops = rowTops(list);

        list.insertBefore(slot, before || null);
        slideRows(list, tops, null);
        renumber();
      };
      const finish = (/** @type {PointerEvent} */ last) => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', finish);
        window.removeEventListener('pointercancel', finish);
        const order = [...list.children]
          .map((item) =>
            item === slot ? value : /** @type {HTMLElement} */ (item).dataset.vetoValue || ''
          )
          .filter(Boolean);
        const done = () => {
          row.remove();
          slot.remove();
          // Switching the toggle off mid-drag cancels the drag and keeps the stored order.
          if (
            last.type === 'pointerup' &&
            toggle.checked &&
            order.join(',') !== shown(kind).join(',')
          )
            save(kind, sanitize(kind, order), { value, action: 'drag' });
          else render(kind, { value, action: 'drag' });
        };
        const from = row.getBoundingClientRect();
        const to = slot.getBoundingClientRect();

        if (!animated() || last.type !== 'pointerup' || !toggle.checked) return done();
        row
          .animate(
            [
              { transform: 'scale(1.03)' },
              { transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(1)` },
            ],
            { duration: MOVE_MS, easing: 'cubic-bezier(0.2, 0, 0, 1)', fill: 'forwards' }
          )
          .finished.then(done, done);
      };

      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', finish);
      window.addEventListener('pointercancel', finish);
    });
    entry.add.addEventListener('click', () => {
      const value = entry.select.value;

      if (!value || entry.values.includes(value)) return;
      save(kind, [...shown(kind), value], null);
      (entry.select.disabled ? toggle : entry.select).focus();
    });
  }

  toggle.addEventListener('change', () => {
    chrome.storage.local.set({ vetoAutoBanEnabled: toggle.checked });
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes.vetoAutoBanEnabled) {
      changedBeforeRead.add('vetoAutoBanEnabled');
      toggle.checked = changes.vetoAutoBanEnabled.newValue === true;
    }
    if (changes[POOL_KEY]) {
      pool = readPool(changes[POOL_KEY].newValue);
      render('map', null);
    }
    for (const [kind, entry] of Object.entries(kinds)) {
      if (!changes[entry.key]) continue;
      changedBeforeRead.add(entry.key);
      const next = sanitize(kind, changes[entry.key].newValue);

      if (next.join('\n') !== entry.values.join('\n')) {
        entry.values = next;
        render(kind, null);
      }
    }
  });
  // Labels built here include list names, so they are rebuilt on a language change.
  globalThis.FES_EXTENSION_LANGUAGE?.subscribe?.(() => {
    for (const kind of Object.keys(kinds)) render(kind, null);
  });
  for (const kind of Object.keys(kinds)) render(kind, null);
  chrome.storage.local.get(
    ['vetoAutoBanEnabled', POOL_KEY, ...Object.values(kinds).map((entry) => entry.key)],
    (settings) => {
      if (chrome.runtime.lastError) return;
      pool = readPool(settings[POOL_KEY]);
      if (!changedBeforeRead.has('vetoAutoBanEnabled'))
        toggle.checked = settings.vetoAutoBanEnabled === true;
      loaded = true;
      for (const [kind, entry] of Object.entries(kinds)) {
        if (!changedBeforeRead.has(entry.key)) entry.values = sanitize(kind, settings[entry.key]);
        render(kind, null);
      }
      toggle.disabled = false;
    }
  );
})();
