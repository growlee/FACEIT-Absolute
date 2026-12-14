(() => {
  const namespace = (globalThis.FACEIT_ABSOLUTE ||= {});
  const powerSaving = namespace.matchPowerSaving;
  const key = 'matchmakingButtonText';
  const playBar = '[class*="Matchmaking__PlayBarContainer-"]';
  const route =
    /^\/(?:[a-z]{2,3}(?:-[a-z0-9]{2,4})?\/)?matchmaking(?:\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}(?:\/[^/]+)?)?\/?$/i;
  const nativeLabel = /^(?:найти матч|find (?:a )?match)$/i;
  const replacements = new Map();
  const searchAttribute = 'data-fes-matchmaking-search-button';
  const marked = new Set();
  const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
  const changedBeforeRead = new Set();
  let text = '';
  let enabled = true;
  let observer = null;
  let timer = null;
  let pendingRecords = [];
  const observation = {
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['aria-label'],
    subtree: true,
  };

  function restore(button, entry) {
    restoreSize(entry);
    // React owns the nodes and state labels. Never replace its current content.
    if (entry.node.nodeValue === entry.applied) entry.node.nodeValue = entry.original;
    if (entry.aria !== null && button.getAttribute('aria-label') === entry.applied) {
      button.setAttribute('aria-label', entry.aria);
    }
    replacements.delete(button);
  }

  function restoreSize(entry) {
    if (!entry.size) return;
    for (const { element, properties } of entry.size) {
      for (const [property, value, priority] of properties) {
        if (value) element.style.setProperty(property, value, priority);
        else element.style.removeProperty(property);
      }
    }
    entry.size = null;
  }

  function fit(button, entry) {
    restoreSize(entry);
    if (!button.clientWidth || !document.createRange) return;
    const element = entry.node.parentElement;
    const properties = [
      'font-size',
      'white-space',
      'line-height',
      'overflow-wrap',
      ...(element === button ? [] : ['max-width', 'min-width', 'display']),
    ].map((property) => [
      property,
      element.style.getPropertyValue(property),
      element.style.getPropertyPriority(property),
    ]);
    const base = parseFloat(getComputedStyle(element).fontSize);
    const style = getComputedStyle(button);
    let available =
      button.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);

    // Reserve native icons and gaps without replacing any React-owned nodes.
    if (element === button) {
      for (const sibling of button.children) available -= sibling.getBoundingClientRect().width;
      available -= (parseFloat(style.columnGap) || 0) * button.children.length;
    }
    for (let child = element; child !== button; child = child.parentElement) {
      const parent = child.parentElement;
      const siblings = [...parent.children].filter((sibling) => sibling !== child);

      for (const sibling of siblings) available -= sibling.getBoundingClientRect().width;
      available -= (parseFloat(getComputedStyle(parent).columnGap) || 0) * siblings.length;
    }
    if (!(available > 0) || !button.clientHeight || !(base > 0)) return;
    entry.size = [{ element, properties }];
    const paddingTop = parseFloat(style.paddingTop);
    const paddingBottom = parseFloat(style.paddingBottom);

    // FACEIT leaves only 16px for text in a 48px button. Keep its outer size,
    // but allow wrapped labels to use the vertical space inside that button.
    if (paddingTop > 4 || paddingBottom > 4) {
      entry.size.push({
        element: button,
        properties: ['height', 'padding-top', 'padding-bottom'].map((property) => [
          property,
          button.style.getPropertyValue(property),
          button.style.getPropertyPriority(property),
        ]),
      });
      button.style.setProperty('height', style.height, 'important');
      button.style.setProperty('padding-top', `${Math.min(paddingTop, 4)}px`, 'important');
      button.style.setProperty('padding-bottom', `${Math.min(paddingBottom, 4)}px`, 'important');
    }
    const availableHeight =
      button.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);

    element.style.setProperty('white-space', 'normal', 'important');
    element.style.setProperty('overflow-wrap', 'anywhere', 'important');
    element.style.setProperty('line-height', '1.05', 'important');
    if (element !== button) {
      element.style.setProperty('max-width', `${available}px`, 'important');
      element.style.setProperty('min-width', '0', 'important');
      element.style.setProperty('display', 'inline-block', 'important');
    }
    const range = document.createRange();

    range.selectNodeContents(entry.node);
    const fits = () => {
      const bounds = range.getBoundingClientRect();
      const height = element === button ? bounds.height : element.getBoundingClientRect().height;

      return bounds.width <= available - 0.5 && Math.max(height, bounds.height) <= availableHeight;
    };

    if (!fits()) {
      // Wrap first, then fit the rendered lines within both button dimensions.
      let low = 1;
      let high = base;

      for (let step = 0; step < 10; step += 1) {
        const size = (low + high) / 2;

        element.style.setProperty('font-size', `${size}px`, 'important');
        if (fits()) low = size;
        else high = size;
      }
      element.style.setProperty('font-size', `${low}px`, 'important');
    }
  }

  function apply() {
    if (powerSaving?.isSuspended()) return;
    const records = [...pendingRecords, ...(observer?.takeRecords() || [])];

    pendingRecords = [];
    // Observe only site writes, including writes equal to our custom text.
    // Drain them before disconnecting so a storage event cannot hide a React update.
    observer?.disconnect();
    for (const [button, entry] of replacements) {
      const textWritten =
        !button.contains(entry.node) ||
        records.some((record) => record.type === 'characterData' && record.target === entry.node);
      const ariaWritten = records.some(
        (record) => record.type === 'attributes' && record.target === button
      );

      if (textWritten || ariaWritten) {
        restoreSize(entry);
        if (!textWritten && entry.node.nodeValue === entry.applied) {
          entry.node.nodeValue = entry.original;
        }
        if (
          textWritten &&
          !ariaWritten &&
          entry.aria !== null &&
          button.getAttribute('aria-label') === entry.applied
        ) {
          button.setAttribute('aria-label', button.textContent.trim());
        }
        replacements.delete(button);
      }
    }
    const active = enabled && text && route.test(location.pathname);

    for (const [button, entry] of replacements) {
      if (
        !active ||
        !button.isConnected ||
        !button.closest(playBar) ||
        !button.contains(entry.node) ||
        entry.node.nodeValue !== entry.applied ||
        button.textContent.trim() !== entry.applied ||
        (entry.aria !== null && button.getAttribute('aria-label') !== entry.applied)
      ) {
        restore(button, entry);
      } else if (entry.applied !== text) {
        entry.node.nodeValue = text;
        if (entry.aria !== null) button.setAttribute('aria-label', text);
        entry.applied = text;
      }
    }
    for (const button of active ? document.querySelectorAll(`${playBar} button`) : []) {
      if (replacements.has(button) || !nativeLabel.test(button.textContent.trim())) continue;
      const aria = button.getAttribute('aria-label');

      if (aria && !nativeLabel.test(aria.trim())) continue;
      const walker = document.createTreeWalker(button, NodeFilter.SHOW_TEXT);

      while (walker.nextNode()) {
        const node = walker.currentNode;

        if (!nativeLabel.test(node.nodeValue.trim()) || node.parentElement.closest('svg')) continue;
        const entry = {
          node,
          original: node.nodeValue,
          applied: text,
          aria: aria !== null && nativeLabel.test(aria.trim()) ? aria : null,
        };

        replacements.set(button, entry);
        node.nodeValue = text;
        if (entry.aria !== null) button.setAttribute('aria-label', text);
        break;
      }
    }
    const searchButtons = new Set();

    for (const button of enabled && route.test(location.pathname)
      ? document.querySelectorAll(`${playBar} button`)
      : []) {
      if (replacements.has(button) || nativeLabel.test(button.textContent.trim())) {
        searchButtons.add(button);
        if (!marked.has(button)) {
          button.setAttribute(searchAttribute, 'true');
          marked.add(button);
          resizeObserver?.observe(button);
        }
      }
    }
    for (const button of marked) {
      if (searchButtons.has(button)) continue;
      button.removeAttribute(searchAttribute);
      marked.delete(button);
      resizeObserver?.unobserve(button);
    }
    for (const [button, entry] of replacements) fit(button, entry);
    if (enabled) observer?.observe(document.documentElement, observation);
  }

  function schedule() {
    if (powerSaving?.isSuspended()) return;
    if (timer !== null) return;
    timer = setTimeout(() => {
      timer = null;
      apply();
    }, 50);
  }

  function update(settings) {
    if (Object.hasOwn(settings, key)) {
      text = typeof settings[key] === 'string' ? settings[key].trim().slice(0, 80) : '';
    }
    if (Object.hasOwn(settings, 'extensionEnabled')) enabled = settings.extensionEnabled !== false;
    observer ||= new MutationObserver((records) => {
      if (
        records.some((record) => {
          const target = /** @type {Element} */ (
            record.target.nodeType === 1 ? record.target : record.target.parentElement
          );

          return (
            target?.closest?.(playBar) ||
            [...record.addedNodes, ...record.removedNodes].some((node) => {
              const element = /** @type {Element} */ (node);

              return (
                element.nodeType === 1 &&
                (element.matches(playBar) || element.querySelector(playBar))
              );
            })
          );
        })
      ) {
        pendingRecords.push(...records);
        schedule();
      }
    });
    apply();
  }

  namespace.registerModule('matchmakingButtonText', { apply });
  if (globalThis.FACEIT_ABSOLUTE_PRELOAD_CHECK) return;
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    const settings = {};

    for (const name of [key, 'extensionEnabled']) {
      if (!changes[name]) continue;
      changedBeforeRead.add(name);
      settings[name] = changes[name].newValue;
    }
    if (Object.keys(settings).length) update(settings);
  });
  chrome.storage.local.get([key, 'extensionEnabled'], (settings) => {
    if (chrome.runtime.lastError) return;
    for (const name of changedBeforeRead) delete settings[name];
    update(settings);
  });
  powerSaving?.subscribe(() => {
    if (!powerSaving.isSuspended()) return apply();
    clearTimeout(timer);
    timer = null;
    pendingRecords.push(...(observer?.takeRecords() || []));
    observer?.disconnect();
  });
  window.addEventListener('popstate', schedule);
  window.addEventListener('resize', schedule);
  document.fonts?.addEventListener('loadingdone', schedule);
})();
