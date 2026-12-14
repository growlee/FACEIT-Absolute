(() => {
  'use strict';

  // Автообнаружение блоков (Админ, 2026-10-09): FACEIT регулярно выпускает
  // новые виджеты (S9 Prestige Path, Monthly Mission на CSS-модулях,
  // контейнеры вкладки «Матчмейкинг» профиля), которые ручные селекторы с
  // хешами styled-components не узнают — они остаются сплошными чёрными и не
  // скрываются тумблерами. Модуль работает ПОСЛЕ основной разметки, на профиле
  // и на страницах поиска матча/главной, и трогает только поверхности без
  // чужих data-fes-* маркеров:
  //  1) непрозрачный нейтрально-тёмный фон -> «Прозрачность внутренних блоков»;
  //  2) виджеты заданий в шапке поиска матча помечаются без хешей классов,
  //     чтобы их скрывал тумблер «Задания».
  if (globalThis.FACEIT_ABSOLUTE_PRELOAD_CHECK) return;

  const MODES = [
    {
      enabledClass: 'fes-profile-background-enabled',
      layer: "[data-fes-profile-background-layer='true']",
    },
    {
      enabledClass: 'fes-matchmaking-background-enabled',
      layer: "[data-fes-matchmaking-background-layer='true']",
    },
  ];
  // Каркас фона, а не поверхности: не мешает автообнаружению.
  const LAYOUT_ATTRIBUTES = new Set([
    'data-fes-profile-background-layer',
    'data-fes-matchmaking-background-layer',
    'data-fes-matchmaking-background-shell',
  ]);
  const SURFACE_ATTRIBUTE = 'data-fes-auto-surface';
  const MISSION_ATTRIBUTE = 'data-fes-matchmaking-mission';
  const MISSION_CONTENT_SELECTOR = [
    "[class*='campaign' i]",
    "[class*='mission' i]",
    "[class*='LeagueRegistrationWidgetView-'][class*='__link']",
  ].join(', ');
  // Токен класса начинается с Campaign/Mission (не permission/submission).
  const MISSION_CLASS_TOKEN = /(?:^|[\s_-])(?:campaign|mission)|LeagueRegistrationWidgetView-/i;
  const MISSION_TITLE = /\b(?:prestige|mission|campaign)\b|миссия|задани/i;
  // Ключи снятого списка «Найдено на странице» (Админ, 2026-10-15) — удаляются.
  const RETIRED_STORAGE_KEYS = ['profileAutoBlocksDiscovered', 'profileAutoBlocksHidden'];
  const PASS_DEBOUNCE_MS = 500;
  const PASS_MIN_INTERVAL_MS = 1500;
  const EXCLUDED_ANCESTOR_SELECTOR = [
    "[data-fes-profile-live-fill='true']",
    "[data-fes-profile-live-rim='true']",
    "[role='dialog']",
    "[role='menu']",
    "[role='listbox']",
    "[role='tooltip']",
    "[data-fes-profile-background-avatar-card='true']",
    '[data-fes-profile-background-match-result]',
    "[class^='fes-']",
    "[class*=' fes-']",
    // Портрет: маркер avatar-card ставится не в каждом проходе.
    "[class*='Draggable']",
    "[class*='Avatar']",
  ].join(', ');

  // className на момент пометки: React переиспользует узлы, и смена класса
  // означает новое состояние, которое нужно классифицировать заново.
  const markedClassNames = new WeakMap();
  const markedNativeStyles = new WeakMap();
  let passTimer = null;
  let lastPassAt = 0;

  // Любой чужой data-fes-* маркер означает, что поверхностью владеет другой код.
  function hasForeignMarker(element) {
    for (const { name } of element.attributes) {
      if (
        name.startsWith('data-fes-') &&
        !name.startsWith('data-fes-auto-') &&
        name !== MISSION_ATTRIBUTE &&
        !LAYOUT_ATTRIBUTES.has(name) &&
        !(
          element.hasAttribute(SURFACE_ATTRIBUTE) &&
          ['data-fes-profile-live-surface', 'data-fes-profile-live-cell'].includes(name)
        )
      ) {
        return true;
      }
    }

    return false;
  }

  function parseColor(value) {
    const match = /rgba?\(([^)]+)\)/.exec(value || '');

    if (!match) return null;
    const [r, g, b, a = 1] = match[1]
      .split(/[\s,/]+/)
      .filter(Boolean)
      .map(Number);

    return { r, g, b, a };
  }

  function readOpacity(property, fallback) {
    const value = Number.parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue(property)
    );

    return Number.isFinite(value) ? value : fallback;
  }

  // Наша собственная покраска (карточки 21/0, разделы 8) — не «новая» поверхность.
  function isOurPaint(color, opacity) {
    const gray = color.r === color.g && color.g === color.b ? color.r : -1;

    return (
      (Math.abs(color.a - opacity.card) < 0.011 && (gray === 21 || gray === 0)) ||
      (Math.abs(color.a - opacity.panel) < 0.011 && gray === 8)
    );
  }

  function classifySurface(element, layerRect, opacity) {
    const rect = element.getBoundingClientRect();

    if (rect.width < 120 || rect.height < 36 || rect.width > layerRect.width + 8) return null;
    const style = getComputedStyle(element);

    if (style.position === 'fixed' || style.display.startsWith('table')) return null;
    // Hover/focus-фон временный: классифицируем в покое, иначе покраска «замёрзнет».
    if (element.matches(':hover, :focus-within, :active')) return null;
    const color = parseColor(style.backgroundColor);

    if (color && color.a >= 0.5 && !isOurPaint(color, opacity)) {
      const max = Math.max(color.r, color.g, color.b);
      const min = Math.min(color.r, color.g, color.b);

      // Только нейтральный тёмный фон: цветные плашки (W/L, кнопки, бейджи) не трогаем.
      if (max <= 64 && max - min <= 14) return 'fill';
    }
    // Декоративные градиентные подложки без текста (активная карточка сезона).
    if (
      /gradient\(/.test(style.backgroundImage) &&
      !/url\(/.test(style.backgroundImage) &&
      style.position === 'absolute' &&
      !Array.from(element.children).some(
        (child) => !child.matches('[data-fes-profile-live-fill], [data-fes-profile-live-rim]')
      ) &&
      !(element.textContent || '').trim()
    ) {
      return 'decor';
    }

    return null;
  }

  function getBlockTitle(element) {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);

    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;

      if (!parent || parent.closest('style, script, svg')) continue;
      const text = node.textContent.replace(/\s+/g, ' ').trim();

      if (text.length >= 3 && text.length <= 60 && (text.match(/\p{L}/gu) || []).length >= 3) {
        return text;
      }
    }

    return '';
  }

  function clearAll() {
    for (const element of document.querySelectorAll(`[${SURFACE_ATTRIBUTE}]`)) {
      element.removeAttribute(SURFACE_ATTRIBUTE);
    }
  }

  function markMissionWidgets() {
    for (const container of document.querySelectorAll(
      "[class*='Header__ComponentContainer-sc-']"
    )) {
      const isMission =
        Array.from(container.querySelectorAll(MISSION_CONTENT_SELECTOR)).some((element) =>
          MISSION_CLASS_TOKEN.test(String(element.className || ''))
        ) || MISSION_TITLE.test(getBlockTitle(container));

      if (isMission) {
        if (!container.hasAttribute(MISSION_ATTRIBUTE)) {
          container.setAttribute(MISSION_ATTRIBUTE, 'true');
        }
      } else {
        container.removeAttribute(MISSION_ATTRIBUTE);
      }
    }
  }

  function findActiveLayer() {
    const root = document.documentElement.classList;

    for (const mode of MODES) {
      const layer = root.contains(mode.enabledClass) && document.querySelector(mode.layer);

      if (layer) return layer;
    }

    return null;
  }

  function runPass() {
    passTimer = null;
    lastPassAt = Date.now();
    // «Задания» не зависят от фона: тумблер страницы поиска матча работает и без него.
    markMissionWidgets();
    const layer = findActiveLayer();

    if (!layer) {
      clearAll();

      return;
    }
    // Атрибуты вне текущего слоя — остатки прошлого маршрута.
    for (const element of document.querySelectorAll(`[${SURFACE_ATTRIBUTE}]`)) {
      if (!layer.contains(element)) element.removeAttribute(SURFACE_ATTRIBUTE);
    }

    const layerRect = layer.getBoundingClientRect();
    const opacity = {
      card: readOpacity('--fes-profile-background-card-opacity', 0.92),
      panel: readOpacity('--fes-profile-background-panel-opacity', 0.34),
    };

    for (const element of layer.querySelectorAll('div, section, article, aside, header, li')) {
      // closest() ограничен слоем: <html> сам несёт классы fes-*-background-enabled.
      const excluded = element.closest(EXCLUDED_ANCESTOR_SELECTOR);

      if (hasForeignMarker(element) || (excluded && layer.contains(excluded))) {
        element.removeAttribute(SURFACE_ATTRIBUTE);
        continue;
      }
      // Однажды найденная поверхность остаётся помеченной: после нашей покраски
      // её фон полупрозрачный и повторная классификация дала бы мигание.
      let kind = element.getAttribute(SURFACE_ATTRIBUTE);

      const inlineStyle = nativeStyle(element.getAttribute('style'));
      const reclassify =
        kind &&
        (markedClassNames.get(element) !== element.className ||
          markedNativeStyles.get(element) !== inlineStyle);

      if (reclassify) {
        element.removeAttribute(SURFACE_ATTRIBUTE);
        kind = null;
      }
      if (!kind) {
        // Read the native paint synchronously without removing mounted glass.
        // Its transparent-host rule would otherwise make a retained card vanish
        // until a later pass. No frame is painted while the marker is absent.
        const liveMarker = element.getAttribute('data-fes-profile-live-surface');

        if (reclassify) element.removeAttribute('data-fes-profile-live-surface');
        try {
          kind = classifySurface(element, layerRect, opacity);
        } finally {
          if (liveMarker !== null)
            element.setAttribute('data-fes-profile-live-surface', liveMarker);
        }
        if (kind) {
          element.setAttribute(SURFACE_ATTRIBUTE, kind);
          markedClassNames.set(element, element.className);
          markedNativeStyles.set(element, inlineStyle);
        }
      }
    }

    globalThis.FACEIT_ABSOLUTE?.profileLiveRim?.refresh();
  }

  const observers = [];
  const powerSaving = globalThis.FACEIT_ABSOLUTE?.matchPowerSaving;

  function schedulePass() {
    if (powerSaving?.isSuspended()) return;
    // После перезагрузки расширения старый инстанс отключается (как в profile-background.js).
    if (!chrome.runtime?.id) {
      for (const observer of observers) observer.disconnect();

      return;
    }
    if (passTimer) return;
    const wait = Math.max(PASS_DEBOUNCE_MS, lastPassAt + PASS_MIN_INTERVAL_MS - Date.now());

    passTimer = setTimeout(runPass, wait);
  }

  try {
    chrome.storage.local.remove(RETIRED_STORAGE_KEYS);
  } catch {
    // Контекст расширения инвалидирован после перезагрузки — не ломаем страницу.
  }
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local') return;
    if (changes.profileBackgroundCardOpacity || changes.profileBackgroundPanelOpacity) {
      schedulePass();
    }
  });
  // FACEIT can restyle mounted blocks without replacing their children. Ignore
  // our paint and host geometry variables so material updates cannot feed back.
  const nativeStyle = (value) => {
    const style = document.createElement('div').style;

    style.cssText = value || '';
    for (const name of Array.from(style)) {
      if (name.startsWith('--fes-live-')) style.removeProperty(name);
    }

    return style.cssText;
  };

  observers.push(
    new MutationObserver(schedulePass),
    new MutationObserver((mutations) => {
      const layer = findActiveLayer();
      const changed = mutations.some(({ target, attributeName, oldValue }) => {
        if (target !== document.documentElement && !layer?.contains(target)) return false;
        if (
          /** @type {Element} */ (target).closest(
            '[data-fes-profile-live-fill], [data-fes-profile-live-rim]'
          )
        )
          return false;
        const value = /** @type {Element} */ (target).getAttribute(attributeName);

        return attributeName === 'style'
          ? nativeStyle(oldValue) !== nativeStyle(value)
          : oldValue !== value;
      });

      if (changed) schedulePass();
    })
  );
  function syncObservers() {
    if (powerSaving?.isSuspended()) {
      for (const observer of observers) observer.disconnect();
      clearTimeout(passTimer);
      passTimer = null;

      return;
    }
    observers[0].observe(document.documentElement, { childList: true, subtree: true });
    observers[1].observe(document.documentElement, {
      attributes: true,
      attributeOldValue: true,
      attributeFilter: ['class', 'style'],
      subtree: true,
    });
    schedulePass();
  }

  powerSaving?.subscribe(syncObservers);
  syncObservers();
})();
