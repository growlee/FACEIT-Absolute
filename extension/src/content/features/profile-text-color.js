(() => {
  'use strict';

  // Цвет текста оформления (Админ, 2026-10-10): почти белый текст получает
  // выбранный цвет, нейтральный серый — его оттенок по исходной яркости, а
  // цветной (красный/зелёный/оранжевый) и тёмный текст на цветных плашках не
  // меняются. FACEIT задаёт цвет на каждом компоненте отдельно через хеши
  // styled-components, поэтому классифицируем вычисленный color, а не селекторы.
  // Красим через -webkit-text-fill-color: свойство color остаётся родным, и
  // каждый проход читает исходный цвет FACEIT без снятия своей покраски.
  // Включается классом корня, который ставит profile-background.js.
  if (globalThis.FACEIT_ABSOLUTE_PRELOAD_CHECK) return;

  const ENABLED_CLASS = 'fes-profile-text-color-enabled';
  // Чужой цвет текста ограничен слоем просматриваемого профиля (класс ставит
  // profile-background.js); свой остаётся на всей странице.
  const SCOPED_CLASS = 'fes-profile-text-color-scoped';
  // Text glow also needs the marks: gradient (clip) text must not get a halo through
  // its transparent glyphs. Like the color, the own glow covers the page and a viewed
  // owner's (scoped) glow only their profile layer.
  const GLOW_CLASS = 'fes-profile-text-glow';
  const GLOW_SCOPED_CLASS = 'fes-profile-text-glow-scoped';
  const POWER_SAVING_CLASS = 'fes-match-power-saving';
  const LAYER_SELECTOR = "[data-fes-profile-background-layer='true']";
  const TONE_ATTRIBUTE = 'data-fes-text-tone';
  // FACEIT cuts long labels (nickname, clan tag, stat names) with overflow: hidden and
  // an ellipsis, which also cuts the glow into a box. Marked labels get clip room; the
  // value lists the auto minimums (w, h) that must stay 0 so a flex/grid label still shrinks.
  const ROOM_ATTRIBUTE = 'data-fes-text-glow-room';
  const CLIPPING_OVERFLOW = new Set(['hidden', 'clip']);
  const ROOM_HOST_DEPTH = 3;
  // Каналы нейтрального цвета почти равны; серые подписи расширения
  // (170,178,187) тоже считаются нейтральными.
  const NEUTRAL_CHROMA_MAX = 24;
  // Замеры FACEIT 2026-10-10: 241/255 — основной текст, 204 и 167 — вторичный,
  // 93 и 56 — приглушённый, 6 — тёмный текст на цветных плашках (не тонируется).
  const TONES = [
    { level: 225, tone: 'full' },
    { level: 190, tone: 'high' },
    { level: 130, tone: 'mid' },
    { level: 48, tone: 'low' },
  ];
  const SKIPPED_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'OPTION']);
  const PLATE_DEPTH = 4;
  const PASS_DEBOUNCE_MS = 200;
  const PASS_MIN_INTERVAL_MS = 1000;
  const observers = [];
  const powerSaving = globalThis.FACEIT_ABSOLUTE?.matchPowerSaving;
  let passTimer = null;
  let lastPassAt = 0;
  let marked = false;

  // Вычисленный цвет: rgb()/rgba() либо color(srgb …) — так браузер отдаёт color-mix().
  function parseColor(value) {
    const match = /(rgba?|color)\(([^)]+)\)/.exec(value || '');

    if (!match) return null;
    const parts = match[2].split(/[\s,/]+/).filter(Boolean);
    const isSrgb = match[1] === 'color';

    if (isSrgb && parts.shift() !== 'srgb') return null;
    const [red, green, blue, alpha = 1] = parts.map(Number);
    const scale = isSrgb ? 255 : 1;
    const channels = [red * scale, green * scale, blue * scale];

    if (![...channels, alpha].every(Number.isFinite)) return null;

    return {
      max: Math.max(...channels),
      chroma: Math.max(...channels) - Math.min(...channels),
      alpha,
    };
  }

  // Цвета палитры повторяются, а кэш живёт только до следующего прохода.
  function readColor(value, colors) {
    if (!colors.has(value)) colors.set(value, parseColor(value));

    return colors.get(value);
  }

  // Текст на цветной плашке (оранжевая кнопка, зелёный бейдж) оставляем родным:
  // свой цвет на ней потерял бы контраст. Ищем ближайший непрозрачный фон.
  function sitsOnColoredPlate(element, style, plates, colors) {
    for (
      let node = element, depth = 0;
      node && depth < PLATE_DEPTH;
      node = node.parentElement, depth += 1
    ) {
      let colored = plates.get(node);

      if (colored === undefined) {
        const backgroundStyle = node === element ? style : getComputedStyle(node);
        const background = readColor(backgroundStyle.backgroundColor, colors);

        colored =
          !background || background.alpha < 0.5 ? null : background.chroma > NEUTRAL_CHROMA_MAX;
        plates.set(node, colored);
      }
      if (colored !== null) return colored;
    }

    return false;
  }

  function classifyTone(element, plates, colors) {
    const style = getComputedStyle(element);

    // Градиентный текст (background-clip: text) красит сам FACEIT: своя пометка
    // держит заливку прозрачной и выводит узел из-под правила сброса наследования.
    if (String(style.webkitBackgroundClip || style.backgroundClip).includes('text')) return 'clip';
    const color = readColor(style.color, colors);

    if (!color || color.chroma > NEUTRAL_CHROMA_MAX) return '';
    const level = color.max * color.alpha;
    const tone = TONES.find((entry) => level >= entry.level)?.tone || '';

    return tone && sitsOnColoredPlate(element, style, plates, colors) ? '' : tone;
  }

  function clearAll() {
    if (!marked) return;
    marked = false;
    for (const element of document.querySelectorAll(`[${TONE_ATTRIBUTE}], [${ROOM_ATTRIBUTE}]`)) {
      element.removeAttribute(TONE_ATTRIBUTE);
      element.removeAttribute(ROOM_ATTRIBUTE);
    }
  }

  // Only a single-line ellipsis label that clips on both axes and is not scrolled:
  // clamped or collapsed blocks and scroll boxes keep hiding what they hide.
  // Read with the marks removed, so this is FACEIT's own overflow, not ours. Inline-level
  // labels are left alone: clip (unlike hidden) moves an inline-block's baseline.
  function readGlowRoom(element) {
    const style = getComputedStyle(element);

    if (
      style.textOverflow !== 'ellipsis' ||
      style.display.startsWith('inline') ||
      !(style.textWrapMode === 'nowrap' || ['nowrap', 'pre'].includes(style.whiteSpace)) ||
      !CLIPPING_OVERFLOW.has(style.overflowX) ||
      !CLIPPING_OVERFLOW.has(style.overflowY) ||
      element.scrollLeft ||
      element.scrollTop
    ) {
      return null;
    }

    return [style.minWidth === 'auto' && 'w', style.minHeight === 'auto' && 'h']
      .filter(Boolean)
      .join(' ');
  }

  // The label that clips may wrap its text in plain inline spans (season titles: a Text
  // span inside the ellipsis block). Inline boxes cannot clip, so the label is the
  // nearest ancestor that is not display: inline.
  function readGlowRoomHost(element) {
    let node = element;

    for (let depth = 0; node && depth <= ROOM_HOST_DEPTH; depth += 1) {
      if (getComputedStyle(node).display !== 'inline') return node;
      node = node.parentElement;
    }

    return null;
  }

  function collectGlowRoom(element, hosts, changes) {
    const host = readGlowRoomHost(element);

    if (!host || hosts.has(host)) return;
    hosts.add(host);
    const room = readGlowRoom(host);

    if (room !== null) changes.push({ element: host, room });
  }

  function collectTones(root, seen, changes, plates, colors, glow) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const hosts = new Set();

    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const element = node.parentElement;

      if (!element || seen.has(element) || !node.nodeValue.trim()) continue;
      if (SKIPPED_TAGS.has(element.tagName)) continue;
      seen.add(element);
      if (glow) collectGlowRoom(element, hosts, changes);
      // Hover-цвет временный: размеченный узел под курсором не переоцениваем, иначе
      // подсветка «замёрзнет» как тон. Новый узел размечаем сразу (текст под курсором
      // не должен оставаться родным), а после ухода курсора его проверит следующий проход.
      if (element.hasAttribute(TONE_ATTRIBUTE) && element.matches(':hover')) continue;
      const tone = classifyTone(element, plates, colors);

      if ((element.getAttribute(TONE_ATTRIBUTE) || '') !== tone) changes.push({ element, tone });
    }
  }

  // In-match power saving drops the page-wide glow (CSS), so glow alone no longer
  // widens the walk to the whole match room.
  function isPageWide(classes) {
    return (
      (classes.contains(ENABLED_CLASS) && !classes.contains(SCOPED_CLASS)) ||
      (classes.contains(GLOW_CLASS) &&
        !classes.contains(GLOW_SCOPED_CLASS) &&
        !classes.contains(POWER_SAVING_CLASS))
    );
  }

  // A re-render (period switch, tab change) inserts labels with FACEIT's own clipping
  // overflow; waiting for the debounced pass paints their halo boxed in for up to a
  // second. The observer callback runs before the next paint, so new labels get their
  // room there. Only added subtrees are read; tones stay on the debounced pass.
  function markAddedGlowRoom(records) {
    const classes = document.documentElement.classList;

    if (!classes.contains(GLOW_CLASS)) return;
    const pageWide = isPageWide(classes);
    const seen = new Set();
    const hosts = new Set();
    const changes = [];

    for (const record of records) {
      for (const node of record.addedNodes) {
        const root = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;

        if (!(root instanceof Element) || !root.isConnected) continue;
        if (!pageWide && !root.closest(LAYER_SELECTOR)) continue;
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);

        for (let text = walker.currentNode; text; text = walker.nextNode()) {
          const element = text.nodeType === Node.TEXT_NODE ? text.parentElement : null;

          if (!element || seen.has(element) || !text.nodeValue.trim()) continue;
          if (SKIPPED_TAGS.has(element.tagName)) continue;
          seen.add(element);
          const host = readGlowRoomHost(element);

          if (!host || hosts.has(host) || host.hasAttribute(ROOM_ATTRIBUTE)) continue;
          hosts.add(host);
          const room = readGlowRoom(host);

          if (room !== null) changes.push({ element: host, room });
        }
      }
    }
    for (const { element, room } of changes) element.setAttribute(ROOM_ATTRIBUTE, room);
  }

  function isActive() {
    const classes = document.documentElement.classList;

    return classes.contains(ENABLED_CLASS) || classes.contains(GLOW_CLASS);
  }

  function runPass() {
    passTimer = null;
    lastPassAt = Date.now();
    if (!document.body || !isActive()) {
      clearAll();

      return;
    }
    const seen = new Set();
    const changes = [];
    const plates = new Map();
    const colors = new Map();
    const classes = document.documentElement.classList;
    const roots = !isPageWide(classes)
      ? [...document.querySelectorAll(LAYER_SELECTOR)].filter(
          (layer) => !layer.parentElement?.closest(LAYER_SELECTOR)
        )
      : [document.body];

    // Room marks change overflow, so they come off before the read and go back below,
    // within this task: one extra style recalculation, nothing is painted in between.
    for (const element of document.querySelectorAll(`[${ROOM_ATTRIBUTE}]`)) {
      element.removeAttribute(ROOM_ATTRIBUTE);
    }
    // Сначала только чтение стилей, запись атрибутов — после: без пересчёта на каждом узле.
    // Пометки вне обойдённых корней снимает очистка ниже.
    for (const root of roots) {
      collectTones(root, seen, changes, plates, colors, classes.contains(GLOW_CLASS));
    }
    for (const change of changes) {
      if ('room' in change) {
        change.element.setAttribute(ROOM_ATTRIBUTE, change.room);
      } else if (change.tone) {
        change.element.setAttribute(TONE_ATTRIBUTE, change.tone);
      } else {
        change.element.removeAttribute(TONE_ATTRIBUTE);
      }
    }
    // Узел, из которого React убрал текст, свою пометку больше не заслуживает.
    for (const element of document.querySelectorAll(`[${TONE_ATTRIBUTE}]`)) {
      if (!seen.has(element)) element.removeAttribute(TONE_ATTRIBUTE);
    }
    marked = true;
  }

  function schedulePass() {
    if (powerSaving?.isSuspended()) return;
    // После перезагрузки расширения старый инстанс отключается (как в profile-auto-blocks.js).
    if (!chrome.runtime?.id) {
      for (const observer of observers) observer.disconnect();
      document.removeEventListener('pointerover', schedulePass, true);

      return;
    }
    if (passTimer) return;
    // Выключенный цвет не должен держать таймеры на каждой мутации страницы.
    if (!marked && !isActive()) return;
    const wait = Math.max(PASS_DEBOUNCE_MS, lastPassAt + PASS_MIN_INTERVAL_MS - Date.now());

    passTimer = setTimeout(runPass, wait);
  }

  // childList и class: новые узлы и смена состояния компонента (React меняет
  // className на том же узле). Собственный атрибут тона проход не перезапускает.
  observers.push(
    new MutationObserver((records) => {
      if (chrome.runtime?.id && !powerSaving?.isSuspended()) markAddedGlowRoom(records);
      schedulePass();
    })
  );
  function syncObservers() {
    if (powerSaving?.isSuspended()) {
      for (const observer of observers) observer.disconnect();
      clearTimeout(passTimer);
      passTimer = null;
      document.removeEventListener('pointerover', schedulePass, true);

      return;
    }
    observers[0].observe(document.documentElement, {
      attributeFilter: ['class'],
      attributes: true,
      childList: true,
      subtree: true,
    });
    // Уход курсора не даёт мутаций: узлы, пропущенные под hover, добирает проход по движению.
    document.addEventListener('pointerover', schedulePass, { capture: true, passive: true });
    schedulePass();
  }

  powerSaving?.subscribe(syncObservers);
  syncObservers();
})();
