(() => {
  const faceitAbsoluteNamespace = globalThis.FACEIT_ABSOLUTE;

  if (
    !faceitAbsoluteNamespace?.config ||
    !faceitAbsoluteNamespace?.domUtils ||
    !faceitAbsoluteNamespace?.routeUtils
  ) {
    throw new Error('[FACEIT ABSOLUTE] profile placement dependencies are not initialized.');
  }

  const {
    rootId: FES_ROOT_ID,
    lobbyStatsClass: FES_LOBBY_STATS_CLASS,
    mapStatsId: FES_MAP_STATS_ID,
  } = faceitAbsoluteNamespace.config;
  const { normalizeText, isVisibleElement } = faceitAbsoluteNamespace.domUtils;
  const { getNicknameFromProfileUrl, isLikelyNickname } = faceitAbsoluteNamespace.routeUtils;

  // Ранг anchor-а: поздний канонический anchor обязан вытеснять ранний
  // fallback, но слабый anchor не должен понижать уже занятую позицию.
  // NAV (5) — каноническая граница «после игровой навигации, до контента»
  // (Администратор, 2026-08-29: [TopSection → НАШИ → MainSection]).
  const PLACEMENT_RANK_NAV = 5;
  const PLACEMENT_RANK_SEASON = 4;
  const PLACEMENT_RANK_RECENT = 3;
  const PLACEMENT_RANK_FALLBACK = 2;
  const PLACEMENT_RANK_NICKNAME = 1;
  const PLACEMENT_RANK_MAIN = 0;
  const PLACEMENT_RANK_DATA = 'data-fes-placement-rank';
  // Profile tab labels are at most a dozen characters; longer raw text cannot match.
  const PROFILE_LABEL_MAX_RAW_LENGTH = 200;
  const PROFILE_STRONG_LABELS = new Set([
    'Игровые часы',
    'Инвентарь',
    'клубы',
    'команды',
    'guestbook',
    'inventory',
    'clubs',
    'teams',
  ]);
  const PROFILE_SECONDARY_LABELS = new Set([
    'игры',
    'друзья',
    'видео',
    'games',
    'friends',
    'videos',
  ]);
  // Native profile controls: tab labels and the game selector ("C" badge placeholder
  // + "CS2" reads as "CCS2") pass the nickname text test but never name the player.
  const PROFILE_CONTROL_SELECTOR = 'button, [role="button"], [role="tab"], [aria-haspopup]';

  // Семантика игровой навигации профиля (RU/EN табы). Детектор структурный:
  // короткая широкая строка с ≥2 РАЗНЫМИ таб-лейблами — не хэши классов.
  const GAME_NAV_TAB_TEXTS = new Set([
    'итоги',
    'обзор',
    'история матчей',
    'видео',
    'турниры',
    'статистика',
    'cs2',
    'counter-strike',
    'overview',
    'match history',
    'history',
    'matches',
    'video',
    'tournaments',
    'statistics',
  ]);

  // Колонка профиля живёт под MainContent. CanvasHolder/Wrapper-b3b4f312 —
  // ГЛОБАЛЬНЫЕ обёртки всей страницы (предки и колонки, и оверлеев), ими
  // отличить нельзя. Признак «не в колонке» = нет MainContent в цепочке
  // предков, когда MainContent вообще есть в документе. Root, оказавшийся
  // вне колонки (SPA-навигация клала его в ContextualView-подобный сабтри),
  // висел ПОВЕРХ страницы с «защищённым» рангом (Администратор,
  // 2026-08-27; verifier e9cd218c: kawaiijp, rank 3, полный экран).
  const PROFILE_COLUMN_PATTERN = /MainContent/i;
  let profileColumnPresenceCache = { at: 0, value: false };

  function canReuseProfileBlock(root) {
    const activeContent = getContextualViewContentRoot();

    return (!activeContent || activeContent.contains(root)) && isVisibleElement(root);
  }

  // FACEIT keeps the previous page mounted below this native SPA portal.
  // Scope discovery to the open content, never infer the active copy by size.
  function getContextualViewContentRoot() {
    const portals = document.querySelectorAll('#canvas-wrapper > [data-base-ui-portal]');

    for (const portal of Array.from(portals).reverse()) {
      const content = portal.querySelector(
        ':scope > [class*="ContextualView__CustomOverlay-sc-"] ~ [role="dialog"][data-open][data-dialog-type="LEAF"] > [class*="ContextualView__Content-sc-"]'
      );

      if (content) return content;
    }

    return null;
  }

  function closestByClassPattern(element, pattern) {
    let current = element?.parentElement;

    while (current) {
      if (pattern.test(String(current.className || ''))) return current;
      current = current.parentElement;
    }

    return null;
  }

  function documentHasProfileColumn() {
    // Мемо на 1с: файндеры сканируют тысячи элементов, а проходы обслуживания
    // идут каждые 2с — без кэша querySelector звался бы на каждый элемент.
    const now = Date.now();

    if (now - profileColumnPresenceCache.at > 1000) {
      profileColumnPresenceCache = {
        at: now,
        value: document.querySelector("[class*='MainContent']") !== null,
      };
    }

    return profileColumnPresenceCache.value;
  }

  function isInsideProfileColumn(element) {
    return closestByClassPattern(element, PROFILE_COLUMN_PATTERN) !== null;
  }

  function isColumnAnchorAcceptable(anchor) {
    if (!anchor) return false;
    const activeContent = getContextualViewContentRoot();

    if (activeContent && !activeContent.contains(anchor)) return false;
    // Нет MainContent в документе (сменил сигнатуру/чужая страница) —
    // не срываем размещение совсем, работаем по-легаси.
    if (!documentHasProfileColumn()) return true;
    const dialog = anchor.closest('[role="dialog"], [aria-modal="true"]');

    if (dialog && dialog !== activeContent?.parentElement) return false;

    return isInsideProfileColumn(anchor);
  }

  function isRootStrandedOutsideColumn(root) {
    if (!root || root.isConnected === false) return false;
    const activeContent = getContextualViewContentRoot();

    if (activeContent && !activeContent.contains(root)) return true;
    if (!documentHasProfileColumn()) return false;

    return !isInsideProfileColumn(root);
  }

  // Root внутри сезонного стека НИЖЕ карточек (наш блок обязан быть первым
  // в группе карточек). Карточка-сосед: широкая (>500px) и не-полоска
  // (>40px высоты — полоса прошлого сезона 52px тоже карточка) — как в climb.
  function isRootBelowCardsInStack(root) {
    if (!root?.parentElement) return false;
    if (!closestByClassPattern(root, /CardStack/i)) return false;

    let sibling = root.previousElementSibling;

    for (let depth = 0; depth < 6 && sibling; depth += 1) {
      if (
        sibling.closest &&
        sibling.closest(`#${FES_ROOT_ID}, #${FES_MAP_STATS_ID}, .${FES_LOBBY_STATS_CLASS}`)
      ) {
        sibling = sibling.previousElementSibling;

        continue;
      }
      const rect = sibling.getBoundingClientRect();

      if (rect.width > 500 && rect.height > 40) return true;
      sibling = sibling.previousElementSibling;
    }

    return false;
  }

  function findProfilePlacement(targetNickname, profileRoot = null) {
    if (profileRoot) return ensureProfileRootPlacement(profileRoot, targetNickname);

    const root = findProfileSearchRoot();

    if (!root) return null;

    // Каноническая граница (Администратор, 2026-08-29): наша группа —
    // после игровой навигации и до основного контента:
    // [TopSection → НАШИ → MainSection(Season/Recent)].
    const navBoundary = findProfileGameNavigationBoundary(root);

    if (navBoundary) return navBoundary;

    const seasonCard = findSeasonCard(root);

    if (seasonCard && isColumnAnchorAcceptable(seasonCard)) {
      return {
        anchor: seasonCard,
        // Наши блоки — ПЕРВЫЕ в колонке: вставляемся ПЕРЕД сезонной карточкой
        // (Администратор, 2026-08-25: порядок «наши → Season → Недавние»).
        position: 'beforebegin',
        rank: PLACEMENT_RANK_SEASON,
      };
    }

    const recentHeading = findTextElement(
      [
        'Недавние результаты',
        'Последние результаты',
        'Recent results',
        'Последние матчи',
        'Recent matches',
      ],
      root
    );

    if (recentHeading && isColumnAnchorAcceptable(recentHeading)) {
      const recentBlock = findRecentStatsCard(recentHeading);
      const anchor = climbRecentAnchorAboveCardGroup(recentBlock || recentHeading);

      if (isColumnAnchorAcceptable(anchor)) {
        return {
          anchor,
          position: 'beforebegin',
          rank: PLACEMENT_RANK_RECENT,
        };
      }
    }

    const fallbackProfileBlock = findProfileFallbackBlock(root);

    if (fallbackProfileBlock && isColumnAnchorAcceptable(fallbackProfileBlock)) {
      return clampToCardStackStart({
        anchor: fallbackProfileBlock,
        position: 'afterend',
        rank: PLACEMENT_RANK_FALLBACK,
      });
    }

    const nicknameBlock = findProfileNicknameBlock(root, targetNickname);

    if (nicknameBlock && isColumnAnchorAcceptable(nicknameBlock)) {
      return clampToCardStackStart({
        anchor: nicknameBlock,
        position: 'afterend',
        rank: PLACEMENT_RANK_NICKNAME,
      });
    }

    if (root !== document) return null;

    const main = document.querySelector('main') || document.querySelector("[role='main']");

    if (!main) return null;

    const candidates = Array.from(main.querySelectorAll('section, article, div')).filter(
      (element) => {
        if (!isColumnAnchorAcceptable(element)) return false;
        const rect = element.getBoundingClientRect();

        return rect.width > 520 && rect.height > 80;
      }
    );

    return clampToCardStackStart({
      anchor: candidates[0] || main.firstElementChild || main,
      position: 'afterend',
      rank: PLACEMENT_RANK_MAIN,
    });
  }

  // Слабые якоря (fallback/nickname/main, вставка afterend) не имеют права
  // класть наш блок НИЖЕ карточек внутри сезонного стека — инвариант
  // [наши → Season → Recent]. Якорь внутри CardStack → целимся в начало
  // стека (verifier live-catch 2026-08-29, Pryzen92: fallback rank 2 оставил
  // root под Season 8/9 на неопределённое время).
  function clampToCardStackStart(placement) {
    const stack = placement.anchor ? closestByClassPattern(placement.anchor, /CardStack/i) : null;

    if (!stack) return placement;

    return { ...placement, anchor: stack, position: 'afterbegin' };
  }

  function isGameNavigationRow(element) {
    if (!element || typeof element.getBoundingClientRect !== 'function') return false;
    const rect = element.getBoundingClientRect();

    if (rect.width <= 500 || rect.height <= 0 || rect.height > 120) return false;

    const tabTexts = new Set();

    for (const leaf of element.querySelectorAll('span, a, button, li')) {
      if (leaf.querySelector('span, a, button, li')) continue;
      const text = normalizeText(leaf.textContent);

      if (text && text.length <= 24 && GAME_NAV_TAB_TEXTS.has(text)) tabTexts.add(text);
      if (tabTexts.size >= 2) return true;
    }

    return false;
  }

  function findProfileGameNavigationBoundary(root = document) {
    const rows = root.querySelectorAll('div, nav, ul, section');

    for (const row of rows) {
      if (row.closest(`#${FES_ROOT_ID}, #${FES_MAP_STATS_ID}, .${FES_LOBBY_STATS_CLASS}`)) {
        continue;
      }
      if (!isColumnAnchorAcceptable(row)) continue;
      if (!isGameNavigationRow(row)) continue;

      // Структурное подтверждение: следом за навигацией идёт крупный
      // контентный sibling (MainSection-подобный), который мы не пересекаем.
      let sibling = row.nextElementSibling;

      while (sibling) {
        const rect = sibling.getBoundingClientRect();

        if (rect.width > 500 && rect.height >= 400) {
          return { anchor: row, position: 'afterend', rank: PLACEMENT_RANK_NAV };
        }
        if (rect.height > 0 && rect.height < 400) {
          sibling = sibling.nextElementSibling;

          continue;
        }

        break;
      }
    }

    return null;
  }

  // Root выше игровой навигации = сломанный порядок, чинится независимо от
  // записанного ранга. Сравнение по ПОРЯДКУ ДОКУМЕНТА, не по координатам:
  // sticky/fixed навигация при скролле даёт viewport-координатам расходиться
  // с DOM-порядком, и rect-сравнение гоняло бы перенос каждый проход
  // (code-review 2026-08-29). DOCUMENT_POSITION_PRECEDING = 2:
  // navRow.compareDocumentPosition(root) возвращает её, когда root СТОИТ
  // РАНЬШЕ навигации.
  function isRootAboveGameNavigation(root, placement) {
    if (placement.rank !== PLACEMENT_RANK_NAV) return false;
    const navRow = placement.anchor;

    if (!navRow || navRow === root || navRow.contains(root) || root.contains(navRow)) {
      return false;
    }
    if (typeof navRow.compareDocumentPosition !== 'function') return false;

    return (navRow.compareDocumentPosition(root) & 2) !== 0;
  }

  function ensureProfileRootPlacement(root, targetNickname) {
    const placement = findProfilePlacement(targetNickname);

    if (!placement?.anchor?.parentElement) return root;
    if (placement.anchor === root || root.contains(placement.anchor)) return root;
    if (placement.anchor.contains(root)) return root;

    // Ранг защищает: СТРОГО меньший ранг не двигается; РАВНЫЙ ранг — стики,
    // двигаем только при нарушенном инварианте положения. Равный ранг «знает
    // лучше» лишь когда root вне колонки (SPA положил его в ContextualView)
    // или root сидит НИЖЕ карточек внутри сезонного стека (addendum 58,
    // kawaiijp). Без стики равный ранг пинг-понгил root между двумя
    // конкурирующими якорями каждые 2с (Администратор «прыгают блоки»,
    // AlexDwayne, verifier cb1a4835).
    const currentRank = Number(root.getAttribute(PLACEMENT_RANK_DATA) || '-1');
    const rootConnected = root.isConnected !== false;
    const strandedInOverlay = rootConnected && isRootStrandedOutsideColumn(root);
    // Постоянный инвариант, ДО early-return «уже на месте»: root ниже реальных
    // карточек внутри CardStack — чинится любым проходом обслуживания, даже
    // если ранг/позиция формально совпали (Pryzen92 2026-08-29: fallback rank 2
    // держал root под Season 8/9 вечно — in-place возврат срабатывал раньше
    // проверки). Beforebegin сезонного якоря по определению выше карточек —
    // исключение сохранено.
    const misorderedInStack =
      rootConnected && placement.rank !== PLACEMENT_RANK_SEASON && isRootBelowCardsInStack(root);
    // Инвариант навигации: root НЕ может стоять выше игровой навигации —
    // ранг не защищает позицию «перед вкладками» (Pryzen92 2026-08-29:
    // rank-3 recent-якорь с climb через границу вставлял root над TopSection).
    const misorderedBeforeNav = rootConnected && isRootAboveGameNavigation(root, placement);

    if (!misorderedInStack && !misorderedBeforeNav) {
      if (placement.position === 'afterend' && placement.anchor.nextElementSibling === root) {
        root.setAttribute(PLACEMENT_RANK_DATA, String(placement.rank));

        return root;
      }
      if (
        placement.position === 'beforebegin' &&
        placement.anchor.previousElementSibling === root
      ) {
        root.setAttribute(PLACEMENT_RANK_DATA, String(placement.rank));

        return root;
      }
      if (placement.position === 'afterbegin' && placement.anchor.firstElementChild === root) {
        root.setAttribute(PLACEMENT_RANK_DATA, String(placement.rank));

        return root;
      }
    }

    if (
      !strandedInOverlay &&
      !misorderedInStack &&
      !misorderedBeforeNav &&
      rootConnected &&
      currentRank >= placement.rank
    ) {
      return root;
    }

    // Переносим тот же DOM node: insertAdjacentElement перемещает узел,
    // сохраняя детей, загруженную статистику и обработчики событий.
    placement.anchor.insertAdjacentElement(placement.position, root);
    root.setAttribute(PLACEMENT_RANK_DATA, String(placement.rank));

    return root;
  }

  // Недавний якорь по умолчанию указывает на контейнер «Недавние результаты»
  // ВНУТРИ сезонного стека — вставка beforebegin клала наш блок ниже сезонных
  // карточек (verifier addendum 58, kawaiijp SPA: [LastSeason, Season, OURS,
  // Recent]). Поднимаем якорь над однородной группой карточек того же
  // контейнера: наш блок обязан быть первым в группе.
  function climbRecentAnchorAboveCardGroup(anchor) {
    let node = anchor;

    for (let depth = 0; depth < 5; depth += 1) {
      let previous = node?.previousElementSibling;

      // Наш root в группе — прозрачен: это тот самый блок, который двигаем.
      if (
        previous &&
        previous.closest(`#${FES_ROOT_ID}, #${FES_MAP_STATS_ID}, .${FES_LOBBY_STATS_CLASS}`)
      ) {
        previous = previous.previousElementSibling;
      }

      if (!previous) break;
      const previousRect = previous.getBoundingClientRect();
      const nodeRect = node.getBoundingClientRect();

      if (previousRect.width < 500 || previousRect.height < 40) break;
      // Игровая навигация (CS2/Итоги/История матчей…) — не карточка группы:
      // climb не пересекает верхнюю границу контента (Pryzen92 2026-08-29:
      // нав-строка 42px прошла порог >40 и anchor стал TopSection).
      if (isGameNavigationRow(previous)) break;
      if (Math.abs(previousRect.width - nodeRect.width) > 120) break;
      node = previous;
    }

    return node;
  }

  function findProfileNicknameBlock(root, targetNickname) {
    if (!targetNickname) return null;
    const normalizedNickname = normalizeText(targetNickname);
    const nicknameElement = Array.from(root.querySelectorAll('h1, h2, h3, strong, span'))
      .filter((element) => {
        if (!isVisibleElement(element)) return false;
        if (element.closest(`#${FES_ROOT_ID}, #${FES_MAP_STATS_ID}, .${FES_LOBBY_STATS_CLASS}`))
          return false;

        return normalizeText(element.textContent) === normalizedNickname;
      })
      .sort((a, b) => {
        const aRect = a.getBoundingClientRect();
        const bRect = b.getBoundingClientRect();

        return aRect.top - bRect.top || aRect.left - bRect.left;
      })[0];

    if (!nicknameElement) return null;

    let current = nicknameElement.parentElement;
    let fallback = null;

    for (let depth = 0; depth < 10 && current?.parentElement; depth += 1) {
      const rect = current.getBoundingClientRect();
      const text = normalizeText(current.textContent);

      if (
        rect.width >= 520 &&
        rect.height >= 120 &&
        rect.height <= 620 &&
        (text.includes('матчи') ||
          text.includes('победы') ||
          text.includes('matches') ||
          text.includes('wins') ||
          text.includes('сезон') ||
          text.includes('season'))
      ) {
        fallback = current;
      }

      current = current.parentElement;
    }

    return fallback;
  }

  function findProfileSearchRoot() {
    const activeContent = getContextualViewContentRoot();

    if (activeContent) return activeContent;
    if (getNicknameFromProfileUrl(location.pathname)) return document;

    return findVisibleProfileContainer();
  }

  function findSeasonCard(root = document) {
    const elements = Array.from(root.querySelectorAll('h1, h2, h3, h4, span, p, div'));
    // Перебираем ВСЕ season-лейблы (Pryzen92, 2026-08-29: первый DOM-матч —
    // компактная полоса прошлого сезона 52px, её ancestor-climb проваливается,
    // а полноценная Season 9 (144px) ниже так и не проверялась → побеждал
    // recent-fallback). Среди валидных берём самую ВЫСОКУЮ карточку —
    // полноценный текущий сезон, не первый DOM-лейбл.
    const seasonLabels = elements.filter((element) => {
      if (!isColumnAnchorAcceptable(element)) return false;
      const text = element.textContent?.trim().replace(/\s+/g, ' ') || '';
      const rect = element.getBoundingClientRect();

      return (
        rect.width >= 40 &&
        rect.width <= 260 &&
        rect.height >= 8 &&
        rect.height <= 60 &&
        /^(SEASON|СЕЗОН)\s+\d+/i.test(text)
      );
    });

    let bestCard = null;
    let bestCardHeight = 0;

    for (const seasonLabel of seasonLabels) {
      const card = climbSeasonLabelToCard(seasonLabel);

      if (!card) continue;
      // Зеркальный гвард recent-пути: чип «Season 9» ВНУТРИ недавней
      // карточки (она выше настоящей сезонной) поднимал её до season-якоря
      // «tallest-wins» — root ложился между Season и Recent (code-review
      // 2026-08-29).
      const cardText = normalizeText(card.textContent);

      if (/(недавние результаты|последние матчи|recent results|recent matches)/.test(cardText)) {
        continue;
      }
      const cardHeight = card.getBoundingClientRect().height;

      if (cardHeight > bestCardHeight) {
        bestCard = card;
        bestCardHeight = cardHeight;
      }
    }

    return bestCard ? findSeasonPlacementAnchor(bestCard) : null;
  }

  function climbSeasonLabelToCard(seasonLabel) {
    let card = seasonLabel.parentElement || seasonLabel;

    for (let depth = 0; depth < 8 && card.parentElement; depth += 1) {
      const rect = card.getBoundingClientRect();
      const style = getComputedStyle(card);
      const hasCardShape =
        parseFloat(style.borderRadius) >= 4 ||
        style.borderColor !== 'rgba(0, 0, 0, 0)' ||
        style.backgroundColor !== 'rgba(0, 0, 0, 0)';

      // Кап 640 (не 420): у некоторых профилей сезонная карточка высокая
      // (kawaiijp ~590: прогресс калибровки), старый кап отвергал её —
      // побеждал recent-якорь и наш блок ложился НИЖЕ сезонных карточек
      // (verifier addendum 57). 640 = кап anchor-обхода ниже.
      if (rect.width > 700 && rect.height > 140 && rect.height < 640 && hasCardShape) {
        return card;
      }

      card = card.parentElement;
    }

    return null;
  }

  function findSeasonPlacementAnchor(card) {
    let anchor = card;

    for (let depth = 0; depth < 4 && anchor.parentElement; depth += 1) {
      const parent = anchor.parentElement;
      const rect = parent.getBoundingClientRect();
      const text = normalizeText(parent.textContent);

      if (
        rect.width < 700 ||
        rect.height < 140 ||
        rect.height > 640 ||
        text.includes('recent results') ||
        text.includes('recent matches') ||
        text.includes('недавние результаты') ||
        text.includes('последние матчи')
      )
        break;

      if (text.includes('season') || text.includes('сезон')) anchor = parent;
    }

    return anchor;
  }

  function findTextElement(labels, root = document) {
    const normalizedLabels = labels.map((label) => label.toLowerCase());
    const elements = Array.from(root.querySelectorAll('h1, h2, h3, h4, span, p, div'));

    return elements.find((element) => {
      if (!isColumnAnchorAcceptable(element)) return false;
      const text = element.textContent?.trim().toLowerCase() || '';
      const rect = element.getBoundingClientRect();

      if (rect.width < 40 || rect.width > 420 || rect.height < 10 || rect.height > 80) return false;

      return normalizedLabels.some((label) => text.includes(label));
    });
  }

  function findRecentStatsCard(element) {
    let current = element;
    let bestCard = null;

    for (let depth = 0; depth < 10 && current.parentElement; depth += 1) {
      const rect = current.getBoundingClientRect();
      const style = getComputedStyle(current);
      // Карточка = реальная форма: радиус, заливка или НАСТОЯЩАЯ рамка.
      // Непрозрачный borderColor при borderWidth:0 — это MainSection-обёртка
      // (Pryzen92: 1098.81px высотой ложно проходила кап <1100 и становилась
      // «карточкой», уводя climb за границу контента).
      const borderWidth = parseFloat(style.borderLeftWidth || style.borderWidth) || 0;
      const hasCardShape =
        parseFloat(style.borderRadius) >= 4 ||
        style.backgroundColor !== 'rgba(0, 0, 0, 0)' ||
        (style.borderColor !== 'rgba(0, 0, 0, 0)' && borderWidth > 0);

      // Кап 1100 сохранён (реальные recent-карточки бывают высокими);
      // MainSection-фейк отсекается формой (borderWidth:0) и season-текстом
      // ниже, а не капом (code-review 2026-08-29).
      if (rect.width > 700 && rect.height > 300 && rect.height < 1100 && hasCardShape) {
        // Контейнер с сезонным контентом внутри — не recent-карточка.
        const text = normalizeText(current.textContent);

        if (!/(season|сезон)\s*\d/.test(text)) bestCard = current;
      }

      current = current.parentElement;
    }

    return bestCard;
  }

  function getActiveProfileNickname() {
    return getNicknameFromProfileUrl(location.pathname) || getVisibleProfileNickname();
  }

  function getVisibleProfileNickname() {
    const pathNickname = getNicknameFromProfileUrl(location.pathname);

    if (pathNickname) return pathNickname;
    const profileContainer = findVisibleProfileContainer();

    if (!profileContainer) return null;
    const tabNickname = getProfileTabNickname(profileContainer);

    if (tabNickname) return tabNickname;

    const candidates = Array.from(profileContainer.querySelectorAll('h1, h2, strong, span'))
      .filter((element) => {
        // Text checks first: they need no layout.
        const text = String(element.textContent || '').trim();

        if (!isLikelyNickname(text)) return false;
        const normalized = normalizeText(text);

        if (
          normalized.includes('игровая комната') ||
          normalized.includes('match room') ||
          normalized.includes('team_') ||
          PROFILE_STRONG_LABELS.has(normalized) ||
          PROFILE_SECONDARY_LABELS.has(normalized)
        )
          return false;
        if (element.closest(`#${FES_ROOT_ID}, #${FES_MAP_STATS_ID}, .${FES_LOBBY_STATS_CLASS}`))
          return false;
        if (element.closest(PROFILE_CONTROL_SELECTOR)) return false;
        if (!isVisibleElement(element)) return false;
        const rect = element.getBoundingClientRect();

        return rect.width >= 30 && rect.width <= 320 && rect.height >= 16 && rect.height <= 72;
      })
      .sort((a, b) => {
        const aRect = a.getBoundingClientRect();
        const bRect = b.getBoundingClientRect();

        return aRect.top - bRect.top || aRect.left - bRect.left;
      });

    return candidates[0]?.textContent?.trim() || null;
  }

  /**
   * The profile's own tab links (Games, Friends, ...) route to /players/<nickname>.
   *
   * @param {Element} profileContainer Detected profile container.
   * @returns {string|null} Nickname from the first tab link, if any.
   */
  function getProfileTabNickname(profileContainer) {
    for (const link of profileContainer.querySelectorAll('a[href*="/players/"]')) {
      const label = normalizeText(link.textContent);

      if (!PROFILE_STRONG_LABELS.has(label) && !PROFILE_SECONDARY_LABELS.has(label)) continue;
      const nickname = getNicknameFromProfileUrl(
        String(link.getAttribute('href') || '').split(/[?#]/)[0]
      );

      if (isLikelyNickname(nickname)) return nickname;
    }

    return null;
  }

  function findVisibleProfileContainer() {
    const strongLabels = PROFILE_STRONG_LABELS;
    const secondaryLabels = PROFILE_SECONDARY_LABELS;
    const labelElements = [];

    const searchRoot = getContextualViewContentRoot() || document;

    // Match the text first: style and geometry reads force layout, and this runs on
    // DOM changes of every FACEIT page, where almost no element is a profile tab label.
    for (const element of searchRoot.querySelectorAll('a, button, span')) {
      const rawText = element.textContent;

      if (!rawText || rawText.length > PROFILE_LABEL_MAX_RAW_LENGTH) continue;
      const text = normalizeText(rawText);

      if (!strongLabels.has(text) && !secondaryLabels.has(text)) continue;
      if (!isVisibleElement(element)) continue;
      const rect = element.getBoundingClientRect();

      if (rect.width < 20 || rect.width > 220 || rect.height < 8 || rect.height > 50) continue;
      labelElements.push({ element, text });
    }

    const containers = new Map();

    for (const item of labelElements) {
      let current = item.element.parentElement;

      for (let depth = 0; depth < 8 && current; depth += 1) {
        const rect = current.getBoundingClientRect();

        if (rect.width >= 700 && rect.height >= 260 && rect.top >= -40) {
          const record = containers.get(current) || { strong: 0, secondary: 0 };

          if (strongLabels.has(item.text)) record.strong += 1;
          if (secondaryLabels.has(item.text)) record.secondary += 1;
          containers.set(current, record);
        }
        current = current.parentElement;
      }
    }

    for (const [container, hits] of containers.entries()) {
      if (hits.strong >= 2 && hits.strong + hits.secondary >= 4) return container;
    }

    return null;
  }

  function findProfileFallbackBlock(root = document) {
    const blocks = Array.from(root.querySelectorAll('section, article, div'))
      .filter((element) => {
        if (element.closest(`#${FES_ROOT_ID}, #${FES_MAP_STATS_ID}, .${FES_LOBBY_STATS_CLASS}`))
          return false;
        if (!isColumnAnchorAcceptable(element)) return false;
        const text = normalizeText(element.textContent);
        const rect = element.getBoundingClientRect();

        return (
          rect.width > 520 &&
          rect.height > 100 &&
          rect.height < 520 &&
          (text.includes('season') ||
            text.includes('матчи') ||
            text.includes('победы') ||
            text.includes('matches') ||
            text.includes('сезон') ||
            text.includes('wins'))
        );
      })
      .sort((a, b) => {
        const aRect = a.getBoundingClientRect();
        const bRect = b.getBoundingClientRect();

        return aRect.top - bRect.top;
      });

    return blocks[0] || null;
  }

  faceitAbsoluteNamespace.registerModule(
    'profilePlacement',
    Object.freeze({
      canReuseProfileBlock,
      getContextualViewContentRoot,
      findProfilePlacement,
      ensureProfileRootPlacement,
      findSeasonCard,
      findTextElement,
      findVisibleProfileContainer,
      getActiveProfileNickname,
      getVisibleProfileNickname,
    })
  );
})();
