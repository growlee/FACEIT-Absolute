(() => {
  const faceitAbsoluteNamespace = (globalThis.FACEIT_ABSOLUTE ||= {});
  const { config, domUtils } = faceitAbsoluteNamespace;

  if (!config || !domUtils) {
    throw new Error(
      '[FACEIT ABSOLUTE] config and dom utils must load before features/lobby-cards.js'
    );
  }

  const {
    rootId: FES_ROOT_ID,
    lobbyStatsClass: FES_LOBBY_STATS_CLASS,
    mapStatsId: FES_MAP_STATS_ID,
    mapPool: FES_MAP_POOL = [],
  } = config;
  const { getDocumentTop, normalizeText, isVisibleElement } = domUtils;
  const FES_ROOM_ACTIONS_ID = 'faceit-room-actions-root';
  const FES_LOBBY_CONTROLS_CLASS = 'fes-lobby-controls';
  const FES_LOBBY_ADDON_HOST_CLASS = 'fes-lobby-player-addon-host';
  const EXTENSION_OWNED_SELECTOR = [
    `#${FES_ROOT_ID}`,
    `#${FES_MAP_STATS_ID}`,
    `#${FES_ROOM_ACTIONS_ID}`,
    `.${FES_LOBBY_STATS_CLASS}`,
    `.${FES_LOBBY_CONTROLS_CLASS}`,
    '.fes-player-note-button',
    '.fes-player-note-popover',
  ].join(', ');
  const ROOM_EXTENSION_OWNED_SELECTOR = [
    EXTENSION_OWNED_SELECTOR,
    `.${FES_LOBBY_ADDON_HOST_CLASS}`,
  ].join(', ');
  const ROOM_DIALOG_SELECTOR = '[role="dialog"], dialog, [aria-modal="true"]';
  const ROOM_NATIVE_SURFACE_SELECTOR = [
    'div[class*="styles__Holder-sc-3a6c9dc6"]',
    '[class*="Finished__Container"]',
  ].join(', ');
  const ROOM_EARLY_MAP_SEMANTICS = Object.freeze(
    Array.from(
      new Set(
        [
          ...FES_MAP_POOL.flatMap(({ id, name }) => [normalizeText(id), normalizeText(name)]),
          'vertigo',
        ].filter(Boolean)
      )
    ).flatMap((mapName) => {
      const semantic = normalizeEarlyRoomMapSemantic(mapName);

      return semantic ? [semantic, `${semantic}d0`] : [];
    })
  );
  const roomSurfaceOwnerTokens = new WeakMap();
  let nextRoomSurfaceOwnerToken = 1;

  function findCurrentRoomSurfaceOwner(preferredOwner = null) {
    const roomDialogs = Array.from(document.querySelectorAll(ROOM_DIALOG_SELECTOR)).filter(
      (dialog) =>
        dialog?.isConnected &&
        isVisibleElement(dialog) &&
        normalizeText(dialog.getAttribute?.('aria-hidden')) !== 'true' &&
        (dialog === preferredOwner ||
          dialog.querySelector(ROOM_NATIVE_SURFACE_SELECTOR) ||
          findEarlyRoomDialogPlacement(dialog))
    );
    const hitTestedDialogs = roomDialogs.filter((dialog) => isCurrentRoomDialogOwner(dialog, true));
    const dialogs = hitTestedDialogs.length
      ? hitTestedDialogs
      : roomDialogs.filter((dialog) => dialog === preferredOwner);

    if (!dialogs.length) return document;
    if (dialogs.length === 1) return dialogs[0];

    return dialogs
      .map((dialog, index) => ({
        dialog,
        index,
        zIndex: Number.parseInt(globalThis.getComputedStyle?.(dialog)?.zIndex || '0', 10) || 0,
      }))
      .sort((left, right) => left.zIndex - right.zIndex || left.index - right.index)
      .at(-1).dialog;
  }

  function findEarlyRoomDialogPlacement(dialog) {
    const placement =
      findMatchMapPanelPlacement(dialog) || findStandaloneEarlyRoomMapPlacement(dialog);
    const anchor = placement?.anchor;

    if (!anchor) return null;
    const panelText = normalizeText(anchor.textContent);
    const labeledMapMatch = panelText.match(/(?:^|\s)(?:map|карта)\s*[:-]?\s*(.+)$/u);
    const labeledMapValue = labeledMapMatch?.[1] || '';
    const strongMapElement = anchor.querySelector?.('strong');
    const strongMapValue = normalizeText(strongMapElement?.textContent);
    const hasMapLabelElement = Array.from(
      anchor.querySelectorAll?.('h1,h2,h3,h4,span,p,div') || []
    ).some((element) => ['map', 'карта'].includes(normalizeText(element.textContent)));
    const hasMapLabelContext =
      hasMapLabelElement || panelText.includes('map') || panelText.includes('карта');
    const structuredMapValue = ['map', 'карта'].includes(
      normalizeText(strongMapElement?.previousElementSibling?.textContent)
    )
      ? strongMapValue
      : '';
    let semanticCandidates = hasMapLabelContext ? [] : [strongMapValue];

    if (labeledMapMatch) semanticCandidates = [labeledMapValue];
    if (structuredMapValue) semanticCandidates = [structuredMapValue];
    semanticCandidates = semanticCandidates.map(normalizeEarlyRoomMapSemantic).filter(Boolean);

    return semanticCandidates.some((semantic) => ROOM_EARLY_MAP_SEMANTICS.includes(semantic))
      ? placement
      : null;
  }

  function normalizeEarlyRoomMapSemantic(value) {
    return normalizeText(value).replace(/[\s_-]+/g, '');
  }

  function findStandaloneEarlyRoomMapPlacement(owner) {
    if (!owner || owner === document || !owner.matches?.(ROOM_DIALOG_SELECTOR)) return null;
    const strongCandidates = Array.from(owner?.querySelectorAll?.('strong') || []);

    for (const strong of strongCandidates) {
      const strongText = normalizeText(strong.textContent);
      const semantic = normalizeEarlyRoomMapSemantic(strongText);

      if (
        !semantic.endsWith('d0') ||
        !ROOM_EARLY_MAP_SEMANTICS.includes(semantic) ||
        !isVisibleElement(strong) ||
        isExtensionOwnedElement(strong)
      )
        continue;

      let anchor = strong.parentElement;

      for (let depth = 0; depth < 4 && anchor && anchor !== owner; depth += 1) {
        if (normalizeEarlyRoomMapSemantic(anchor.textContent) !== semantic) break;
        const rect = anchor.getBoundingClientRect();

        if (
          rect.width >= 260 &&
          rect.width <= 760 &&
          rect.height >= 54 &&
          rect.height <= 260 &&
          getDocumentTop(anchor) > 120 &&
          isElementWithinRoomSurfaceOwner(anchor, owner)
        )
          return { anchor, position: 'afterend' };

        anchor = anchor.parentElement;
      }
    }

    return null;
  }

  function isCurrentRoomDialogOwner(dialog, precheckedVisible = false) {
    if (
      !dialog?.isConnected ||
      (!precheckedVisible &&
        (!isVisibleElement(dialog) ||
          normalizeText(dialog.getAttribute?.('aria-hidden')) === 'true'))
    )
      return false;
    if (dialog.matches?.(':modal')) return true;
    if (typeof document.elementsFromPoint !== 'function') return true;
    const rect = dialog.getBoundingClientRect();
    const left = Math.max(0, rect.left);
    const right = Math.min(globalThis.innerWidth || rect.right, rect.right);
    const top = Math.max(0, rect.top);
    const bottom = Math.min(globalThis.innerHeight || rect.bottom, rect.bottom);

    if (right <= left || bottom <= top) return false;
    const points = [
      [(left + right) / 2, (top + bottom) / 2],
      [left + (right - left) * 0.25, top + Math.min(80, (bottom - top) / 4)],
      [left + (right - left) * 0.75, top + Math.min(80, (bottom - top) / 4)],
    ];

    return points.some(([x, y]) => {
      const topElement = document.elementsFromPoint(x, y)[0];

      return topElement === dialog || dialog.contains(topElement);
    });
  }

  function resolveRoomSurfaceContext(roomId, preferredOwner = null) {
    const owner = findCurrentRoomSurfaceOwner(preferredOwner);

    return Object.freeze({ owner, key: `${roomId}:${getRoomSurfaceOwnerToken(owner)}` });
  }

  function getRoomSurfaceOwnerToken(owner) {
    if (owner === document) return 'document';
    if (!roomSurfaceOwnerTokens.has(owner)) {
      roomSurfaceOwnerTokens.set(owner, `portal-${nextRoomSurfaceOwnerToken++}`);
    }

    return roomSurfaceOwnerTokens.get(owner);
  }

  function isElementWithinRoomSurfaceOwner(element, owner) {
    if (!element || !owner) return false;
    if (owner !== document) return element === owner || owner.contains(element);

    return element.isConnected && !element.closest?.(ROOM_DIALOG_SELECTOR);
  }

  function queryRoomSurfaceElements(owner, selector) {
    const root = owner || document;
    const elements = Array.from(root.querySelectorAll(selector));

    if (root !== document && root.matches?.(selector)) elements.unshift(root);

    return elements.filter((element) => isElementWithinRoomSurfaceOwner(element, root));
  }

  function queryRoomSurfaceElement(owner, selector) {
    return queryRoomSurfaceElements(owner, selector)[0] || null;
  }

  function publishRoomRuntimeIdentity() {
    document.documentElement.dataset.fesRoomRuntimeExtensionId = chrome.runtime.id;
    document.documentElement.dataset.fesRoomRuntimeVersion = chrome.runtime.getManifest().version;
    document.documentElement.dataset.fesRoomLobbyCardsSha256 = config.lobbyCardsSourceSha256;
  }

  function scanClientLobbyPlayers(owner = findCurrentRoomSurfaceOwner()) {
    const playersByKey = new Map();
    const cards = queryRoomSurfaceElements(owner, 'article, section, li, div').filter((element) => {
      if (isExtensionOwnedElement(element)) return false;
      if (!isVisibleElement(element)) return false;
      const rect = element.getBoundingClientRect();

      return rect.width >= 220 && rect.width <= 820 && rect.height >= 48 && rect.height <= 420;
    });

    for (const card of cards) {
      const nickname = extractLobbyCardNickname(card);

      if (!nickname) continue;
      const playerOwner = resolveStrictLobbyPlayerCard(card, nickname, owner);

      if (!playerOwner || !isReportableLobbyCard(playerOwner, nickname)) continue;

      const key = normalizeText(nickname);
      const previous = playersByKey.get(key);
      const previousRect = previous?.card.getBoundingClientRect();
      const rect = playerOwner.getBoundingClientRect();

      if (!previous || rect.height < previousRect.height)
        playersByKey.set(key, { card: playerOwner, nickname });
    }

    for (const player of scanRosterLobbyPlayers(owner)) {
      const key = normalizeText(player.nickname);

      playersByKey.set(key, player);
    }

    return Array.from(playersByKey.values()).sort(
      (left, right) =>
        left.card.getBoundingClientRect().top - right.card.getBoundingClientRect().top ||
        left.card.getBoundingClientRect().left - right.card.getBoundingClientRect().left
    );
  }

  function scanRosterLobbyPlayers(owner = findCurrentRoomSurfaceOwner()) {
    const players = [];
    const rosterCards = queryRoomSurfaceElements(
      owner,
      [
        'div[class*="RosterParty__PartyStart"]',
        'div[class*="RosterParty__PartyConnector"]',
        'div[class*="RosterParty__PartyEnd"]',
        'div[class*="ListContentPlayer__Background"]',
        'div[class*="styles__Holder-sc-3a6c9dc6"]',
      ].join(', ')
    );

    for (const element of rosterCards) {
      if (isExtensionOwnedElement(element)) continue;
      if (!isVisibleElement(element)) continue;
      const card = findRosterLobbyCardHost(element);

      if (!card || !isVisibleElement(card)) continue;
      const rect = card.getBoundingClientRect();

      if (rect.width < 220 || rect.width > 840 || rect.height < 48 || rect.height > 160) continue;
      if (getDocumentTop(card) <= 120) continue;
      if (isMatchPreferenceCard(card)) continue;
      if (!isRosterLobbyPlayerCard(card)) continue;
      const nickname = extractRosterLobbyNickname(card);

      if (!nickname) continue;
      players.push({ card, nickname });
    }

    return players;
  }

  function findRosterLobbyCardHost(element) {
    return (
      element.closest('div[class*="styles__Holder-sc-3a6c9dc6"]') ||
      findLobbyPartyPlayerCard(element)?.querySelector(
        'div[class*="styles__Holder-sc-3a6c9dc6"]'
      ) ||
      element.closest('div[class*="ListContentPlayer__Background"]') ||
      element
    );
  }

  function findLobbyPartyPlayerCard(element) {
    return element?.closest?.(
      [
        'div[class*="RosterParty__PartyStart"]',
        'div[class*="RosterParty__PartyConnector"]',
        'div[class*="RosterParty__PartyEnd"]',
      ].join(', ')
    );
  }

  function isRosterLobbyPlayerCard(card) {
    if (!card?.matches?.('div[class*="styles__Holder-sc-3a6c9dc6"]')) return false;
    if (!card.querySelector('div[class*="ListContentPlayer__Background"]')) return false;
    if (!findRosterPlayerIdentityElement(card)) return false;

    return Boolean(
      card.querySelector('[class*="RosterPlayerStatsV2__Container"]') ||
      card.querySelector('[class*="ListContentPlayer__Body"]')
    );
  }

  function resolveStrictLobbyPlayerCard(card, nickname = '', roomOwner = null) {
    if (!card || isExtensionOwnedElement(card)) return null;
    const normalizedNickname = normalizeText(nickname || extractLobbyCardNickname(card));
    const candidates = [
      card.matches?.('div[class*="styles__Holder-sc-3a6c9dc6"]') ? card : null,
      card.closest?.('div[class*="styles__Holder-sc-3a6c9dc6"]'),
      card.querySelector?.('div[class*="styles__Holder-sc-3a6c9dc6"]'),
    ].filter(Boolean);

    for (const candidate of [...new Set(candidates)]) {
      const owner = /** @type {HTMLElement} */ (candidate);

      if (roomOwner && !isElementWithinRoomSurfaceOwner(owner, roomOwner)) continue;
      if (isExtensionOwnedElement(owner) || isSharedLobbyWrapper(owner)) continue;
      if (!isVisibleElement(owner) || isMatchPreferenceCard(owner)) continue;
      if (!owner.querySelector('div[class*="ListContentPlayer__Background"]')) continue;
      if (
        !owner.querySelector('[class*="RosterPlayerStatsV2__Container"]') &&
        !owner.querySelector('[class*="ListContentPlayer__Body"]')
      )
        continue;
      const identity = findRosterPlayerIdentityElement(owner);
      const identityNickname = getRosterPlayerIdentityNickname(identity);
      const expectedNickname = normalizedNickname || identityNickname;

      if (!identity || !identityNickname || identityNickname !== expectedNickname) continue;
      const linkedNicknames = new Set(
        Array.from(owner.querySelectorAll('a[href*="/players/"]'))
          .map((link) => getPlayerLinkNickname(link))
          .filter(Boolean)
      );

      if (linkedNicknames.size > 0) {
        if (linkedNicknames.size !== 1 || !linkedNicknames.has(expectedNickname)) continue;

        return owner;
      }

      return owner;
    }

    return null;
  }

  function getPlayerLinkNickname(element) {
    return normalizeText(readLobbyProfileLink(element) || '');
  }

  function getRosterPlayerIdentityNickname(element) {
    const linkedNickname = getPlayerLinkNickname(element);

    if (linkedNickname) return linkedNickname;
    if (!element?.matches?.('[class*="Nickname__Name"]')) return '';

    return normalizeText(extractLobbyNickname(element));
  }

  function extractRosterLobbyNickname(card) {
    const nicknameElement = findRosterPlayerIdentityElement(card);

    return nicknameElement ? extractLobbyNickname(nicknameElement) : '';
  }

  function findRosterPlayerIdentityElement(card) {
    const body = card?.querySelector?.('[class*="ListContentPlayer__Body"]');

    if (!body) return null;
    const profileLink = body.querySelector?.('a[href*="/players/"]');

    if (profileLink) return profileLink;
    const nicknameElements = Array.from(
      body.querySelectorAll?.('[class*="Nickname__Name"]') || []
    ).filter((element) => Boolean(getRosterPlayerIdentityNickname(element)));

    return nicknameElements.length === 1 ? nicknameElements[0] : null;
  }

  function findLobbyPlayerCard(nickname, owner = findCurrentRoomSurfaceOwner()) {
    const normalizedNickname = normalizeText(nickname);
    const scannedCard =
      scanClientLobbyPlayers(owner).find(
        (player) => normalizeText(player.nickname) === normalizedNickname
      )?.card || null;

    return scannedCard || findLobbyPlayerCardByText(nickname, owner);
  }

  function findLobbyPlayerCardByText(nickname, owner = findCurrentRoomSurfaceOwner()) {
    const normalizedNickname = normalizeText(nickname);
    const elements = queryRoomSurfaceElements(owner, 'a, span, div, strong').filter((element) => {
      if (element.closest(`#${FES_ROOT_ID}, #${FES_MAP_STATS_ID}, #${FES_ROOM_ACTIONS_ID}`))
        return false;
      if (isExtensionOwnedElement(element)) return false;
      const rect = element.getBoundingClientRect();

      if (rect.width < 18 || rect.height < 8 || rect.width > 820 || rect.height > 140) return false;
      const text = normalizeText(element.textContent);

      return text === normalizedNickname || text.includes(normalizedNickname);
    });
    let fallback = null;

    for (const element of elements) {
      const card = findLobbyCardContainer(element, normalizedNickname);

      if (!card) continue;
      const playerOwner = resolveStrictLobbyPlayerCard(card, normalizedNickname, owner);

      if (!playerOwner) continue;
      const text = normalizeText(playerOwner.textContent);

      if (hasKnownLobbyFields(text)) return playerOwner;
      fallback ||= playerOwner;
    }

    return fallback;
  }

  function findLobbyCardContainer(element, normalizedNickname) {
    let current = element.parentElement;
    let fallback = null;

    for (let depth = 0; current && depth < 8; depth += 1, current = current.parentElement) {
      if (current.closest(`#${FES_ROOT_ID}, #${FES_MAP_STATS_ID}, #${FES_ROOM_ACTIONS_ID}`))
        return null;
      const rect = current.getBoundingClientRect();
      const text = getLobbyCardText(current);

      if (
        rect.width >= 220 &&
        rect.width <= 840 &&
        rect.height >= 48 &&
        rect.height <= 440 &&
        getDocumentTop(current) > 120 &&
        text.includes(normalizedNickname)
      ) {
        fallback = current;
        if (hasKnownLobbyFields(text)) return current;
      }
    }

    return fallback;
  }

  function findLobbyCardNickname(card, knownPlayers = []) {
    const root = card.querySelector(`.${FES_LOBBY_STATS_CLASS}`);
    const textElements = Array.from(card.querySelectorAll('a, span, strong, div')).filter(
      (element) => {
        if (root?.contains(element)) return false;
        if (isExtensionOwnedElement(element)) return false;
        const text = String(element.textContent || '').trim();
        const rect = element.getBoundingClientRect();

        return (
          text && rect.width >= 20 && rect.height >= 8 && rect.width <= 520 && rect.height <= 120
        );
      }
    );
    const player = knownPlayers.find((item) => {
      const normalized = normalizeText(item.nickname);

      return textElements.some((element) =>
        normalizeText(element.textContent).includes(normalized)
      );
    });

    if (player?.nickname) return player.nickname;

    for (const element of textElements) {
      const nickname = extractLobbyNickname(element);

      if (nickname) return nickname;
    }

    return '';
  }

  function extractLobbyCardNickname(card) {
    const cardRect = card.getBoundingClientRect();
    const elements = Array.from(card.querySelectorAll('a, span, strong, div')).filter((element) => {
      if (isExtensionOwnedElement(element)) return false;
      const rect = element.getBoundingClientRect();

      return rect.top - cardRect.top >= 0 && rect.top - cardRect.top <= 92;
    });

    for (const element of elements) {
      const nickname = extractLobbyNickname(element);

      if (nickname) return nickname;
    }

    return '';
  }

  function readLobbyProfileLink(element) {
    const link = element?.matches?.('a[href*="/players/"]')
      ? element
      : element?.querySelector?.('a[href*="/players/"]');
    const href = link?.getAttribute?.('href') || element?.getAttribute?.('href') || '';
    const match = href.match(/\/players\/([^/?#]+)/i);

    if (!match) return null;
    try {
      return decodeURIComponent(match[1]);
    } catch {
      return '';
    }
  }

  function extractLobbyNickname(element) {
    const nickname = String(readLobbyProfileLink(element) ?? getOwnText(element)).trim();

    if (!/^[\w.-]{2,32}$/u.test(nickname) || /^\d+$/.test(nickname)) return '';
    if (/^team_/iu.test(nickname)) return '';
    if (['adr', 'hs', 'wr', 'kd', 'k/d', 'elo', 'cs2'].includes(normalizeText(nickname))) return '';

    return nickname;
  }

  function getOwnText(element) {
    return Array.from(element.childNodes || [])
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => node.nodeValue || '')
      .join('');
  }

  function isReportableLobbyCard(card, nickname) {
    return Boolean(resolveStrictLobbyPlayerCard(card, nickname));
  }

  function isMatchPreferenceCard(card, text = getLobbyCardText(card)) {
    if (card.closest?.('[class*="Preferences__"]')) return true;
    const hasPreferenceTitle = Boolean(
      card.closest?.('[class*="TitleWithStats__"]') ||
      card.querySelector?.('[class*="TitleWithStats__"]')
    );

    return (
      hasPreferenceTitle &&
      ['сервер', 'server', 'карта', 'map', 'veto'].some((item) => text.includes(item))
    );
  }

  function isSharedLobbyWrapper(element) {
    return String(element?.className || '').includes('RosterParty');
  }

  function hasRosterPlayerClass(card) {
    return (
      /(?:Roster|ListContentPlayer|Nickname)__/u.test(String(card.className || '')) ||
      Boolean(
        card.querySelector(
          '[class*="Roster__"], [class*="ListContentPlayer__"], [class*="Nickname__"]'
        )
      )
    );
  }

  function hasKnownLobbyFields(text) {
    return (
      text.includes('adr') ||
      text.includes('k/d') ||
      text.includes('матчи') ||
      text.includes('matches') ||
      text.includes('последние матчи') ||
      text.includes('elo')
    );
  }

  function placeLobbyStatsRoot(card, root) {
    const nativeStats = findNativeLobbyStats(card);
    const outerCard = nativeStats ? findLobbyOuterPlayerCard(card) : null;
    const background = outerCard ? findLobbyPlayerBackground(outerCard) : null;

    if (nativeStats && outerCard && background?.parentElement === outerCard) {
      outerCard.insertBefore(root, background.nextSibling);

      return;
    }

    if (nativeStats && nativeStats !== root && nativeStats.parentElement === card)
      card.insertBefore(root, nativeStats);
    else card.appendChild(root);
  }

  function findPlacedLobbyStatsRoot(card) {
    const outerCard = findLobbyOuterPlayerCard(card);
    const roots = Array.from(outerCard?.children || []).filter((child) =>
      child.classList?.contains(FES_LOBBY_STATS_CLASS)
    );

    roots.slice(1).forEach((root) => root.remove());

    return roots[0] || null;
  }

  function findLobbyOuterPlayerCard(card) {
    return card?.closest?.('div[class*="styles__Holder-sc-3a6c9dc6"]') || null;
  }

  function findLobbyPlayerBackground(card) {
    return Array.from(card?.children || []).find((child) =>
      /ListContentPlayer__Background/u.test(String(child.className || ''))
    );
  }

  function findNativeLobbyStats(card) {
    return Array.from(card.children || []).find((child) => {
      const text =
        child.classList?.contains(FES_LOBBY_STATS_CLASS) ||
        child.classList?.contains(FES_LOBBY_CONTROLS_CLASS)
          ? ''
          : normalizeText(child.textContent);

      return (
        (text.includes('всего') && text.includes('последние матчи')) ||
        (text.includes('total') && text.includes('last matches'))
      );
    });
  }

  function isExtensionOwnedElement(element) {
    return Boolean(element.closest(EXTENSION_OWNED_SELECTOR));
  }

  function mutationsContainRoomSurfaceChange(mutations = []) {
    const surfaceSelector = `#${FES_ROOM_ACTIONS_ID}, #${FES_MAP_STATS_ID}`;
    const placementPattern =
      /(?:^|\s)(?:карта|map|veto|ready|running|ongoing|готов|ожидание|сообщить о сервере|report server)(?:\s|$)/i;
    const playerSelector = '[class*="Holder-sc-3a6c9dc6"], a[href*="/players/"]';
    const nativePlayerOwnerSelector = 'div[class*="styles__Holder-sc-3a6c9dc6"]';
    const addonHostSelector = `.${FES_LOBBY_ADDON_HOST_CLASS}`;
    const requiredAddonChildSelector = `.${FES_LOBBY_STATS_CLASS}, .${FES_LOBBY_CONTROLS_CLASS}, .fes-player-note-button`;
    const rootDocumentElement = globalThis.document?.documentElement || null;
    const rootBodyElement = globalThis.document?.body || null;
    /** @type {Document | Element | null} */
    let roomOwner = null;
    /** @type {Map<Element, boolean>} */
    const inspectedElements = new Map();

    for (const mutation of mutations) {
      const removedNodes = mutation.type === 'childList' ? mutation.removedNodes : null;
      let removedSurfaceSet = null;
      let removedAddonSurface = null;

      if (removedNodes?.length) {
        removedSurfaceSet = new Set();
        for (const node of removedNodes) {
          removedSurfaceSet.add(node);
          if (removedAddonSurface) continue;
          const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;

          if (element?.matches?.(`${addonHostSelector}, ${requiredAddonChildSelector}`))
            removedAddonSurface = element;
        }
      }
      const nativeRemovalTarget = mutation.target?.matches?.(nativePlayerOwnerSelector)
        ? mutation.target
        : null;
      const addonHostRemovalTarget = mutation.target?.matches?.(addonHostSelector)
        ? mutation.target
        : null;
      const hostNickname = addonHostRemovalTarget
        ? normalizeText(addonHostRemovalTarget.getAttribute?.('data-fes-report-nickname'))
        : '';

      if (
        (removedAddonSurface?.matches?.(addonHostSelector) && nativeRemovalTarget) ||
        (removedAddonSurface?.matches?.(requiredAddonChildSelector) &&
          addonHostRemovalTarget &&
          resolveStrictLobbyPlayerCard(addonHostRemovalTarget, hostNickname) ===
            addonHostRemovalTarget.parentElement)
      )
        return true;

      let hasNativeChildChange = false;
      const childEntries = [];

      if (mutation.type === 'childList') {
        for (const node of mutation.addedNodes || []) {
          if (!hasNativeChildChange && !isExtensionOwnedRoomSurfaceNode(node))
            hasNativeChildChange = true;
          childEntries.push(node);
        }
        for (const node of removedNodes || []) {
          if (!hasNativeChildChange && !isExtensionOwnedRoomSurfaceNode(node))
            hasNativeChildChange = true;
          childEntries.push(node);
        }
      }

      let entries = [mutation.target];
      let targetIndex = -1;

      if (mutation.type === 'childList') {
        if (hasNativeChildChange) {
          targetIndex = childEntries.length;
          entries = [...childEntries, mutation.target];
        } else {
          entries = childEntries;
        }
      }

      for (let index = 0; index < entries.length; index++) {
        const node = entries[index];
        const isChildListTarget = index === targetIndex;
        const element = node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;

        if (!element) continue;
        const isRemovedSurface =
          removedSurfaceSet?.has(node) &&
          (element.matches?.(surfaceSelector) || element.querySelector?.(surfaceSelector));

        if (isRemovedSurface) return true;
        if (element.closest?.(surfaceSelector) || isExtensionOwnedRoomSurfaceNode(element))
          continue;

        const attributeValue = mutation.attributeName
          ? element.getAttribute?.(mutation.attributeName)
          : '';

        if (attributeValue && placementPattern.test(normalizeText(attributeValue).slice(0, 1200)))
          return true;

        const previousFullScan = inspectedElements.get(element);

        if (previousFullScan === true || (isChildListTarget && previousFullScan === false))
          continue;
        inspectedElements.set(element, !isChildListTarget);

        const stack = element.closest?.('[class*="Overview__Stack-"], [class*="styles__Stack-"]');

        // styles__Stack is a generic name: only a stack of the current room wakes repair.
        if (stack) {
          roomOwner ??= findCurrentRoomSurfaceOwner() || document;
          if (isElementWithinRoomSurfaceOwner(stack, roomOwner)) return true;
        }
        if (element === rootDocumentElement || element === rootBodyElement) continue;
        if (
          isChildListTarget
            ? element.matches?.(playerSelector) || element.closest?.(playerSelector)
            : element.matches?.(playerSelector) || element.querySelector?.(playerSelector)
        )
          return true;

        const rawText = typeof element.textContent === 'string' ? element.textContent : '';
        const boundedText = rawText.length > 2400 ? rawText.trimStart().slice(0, 2400) : rawText;
        const text = boundedText ? normalizeText(boundedText).slice(0, 1200) : '';

        if (text && placementPattern.test(text)) return true;
      }
    }

    return false;
  }

  function mutationsContainOwnedRoomSurfaceRemoval(mutations = []) {
    for (const mutation of mutations) {
      if (mutation.type !== 'childList') continue;
      for (const node of mutation.removedNodes) {
        const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;

        if (
          element?.matches?.(ROOM_EXTENSION_OWNED_SELECTOR) ||
          element?.querySelector?.(ROOM_EXTENSION_OWNED_SELECTOR)
        )
          return true;
      }
    }

    return false;
  }

  function findMapStatsPlacement(owner = findCurrentRoomSurfaceOwner()) {
    // Finished rooms keep native actions and late campaign cards in this stack.
    // Append to the stack, rather than splitting its native Finished container.
    // FACEIT renamed the centre stack (Overview__Stack → styles__Stack, seen 2026-11-22).
    // Display-only anchors may be overridden remotely (M3); the packaged selector stays the
    // fallback, and an override that throws or matches nothing is skipped.
    const anchorSelectors = (id, packaged) => {
      const list = globalThis.FACEIT_ABSOLUTE?.runtimeConfig?.selectors?.(id);

      return list?.length ? list : [packaged];
    };
    // A remote anchor must never put the panel inside a native control: a click on the
    // panel would then trigger FACEIT's own button or link.
    const insideControl = (element) =>
      Boolean(
        element?.closest?.(
          'a, button, [role="button"], input, select, textarea, label, summary, [contenteditable]'
        )
      );
    // The generic styles__Stack name needs the nearest stack inside this room surface.
    const ownedStack = (element) => {
      for (const selector of anchorSelectors(
        'roomStack',
        '[class*="Overview__Stack-"], [class*="styles__Stack-"]'
      )) {
        let stack = null;

        try {
          stack = element?.closest?.(selector) || null;
        } catch {
          continue;
        }
        if (
          stack &&
          !insideControl(stack) &&
          isElementWithinRoomSurfaceOwner(stack, owner || document)
        )
          return stack;
      }

      return null;
    };
    let finished = null;

    for (const selector of anchorSelectors(
      'finishedContainer',
      '[class*="Finished__Container-"]'
    )) {
      try {
        finished =
          queryRoomSurfaceElements(owner, selector).find((node) => !insideControl(node)) || null;
      } catch {
        finished = null;
      }
      if (finished) break;
    }
    const centerStack = ownedStack(finished);

    if (centerStack) return { anchor: centerStack, position: 'beforeend' };
    const mapPanelPlacement =
      findMatchMapPanelPlacement(owner) || findStandaloneEarlyRoomMapPlacement(owner);

    if (mapPanelPlacement) {
      const stack = ownedStack(mapPanelPlacement.anchor);

      return stack ? { anchor: stack, position: 'beforeend' } : mapPanelPlacement;
    }
    const actionPlacement = findMatchActionPlacement(owner);

    if (actionPlacement) {
      const stack = ownedStack(actionPlacement.anchor);

      return stack ? { anchor: stack, position: 'beforeend' } : actionPlacement;
    }
    const preMapPlacement = findPreMapLobbyPlacement(owner);

    if (preMapPlacement) return preMapPlacement;
    const anchorText = findRoomTextElement(
      [
        'Пожаловаться на сервер',
        'Сообщить о сервере',
        'Report server',
        'В очереди матчей',
        'Matchmaking',
      ],
      owner
    );

    if (!anchorText) return null;
    const clickable = anchorText.closest("a, button, [role='button']");

    if (clickable?.parentElement) return { anchor: clickable, position: 'afterend' };
    let anchor = anchorText;

    for (let depth = 0; depth < 5 && anchor.parentElement && anchor !== owner; depth += 1) {
      const rect = anchor.getBoundingClientRect();

      if (rect.width >= 280 && rect.width <= 560 && rect.height >= 20 && rect.height <= 120) {
        return { anchor, position: 'afterend' };
      }
      if (anchor.parentElement === owner) break;
      anchor = anchor.parentElement;
    }

    return { anchor: anchorText, position: 'afterend' };
  }

  function findMatchMapPanelPlacement(owner) {
    const labels = ['карта', 'map'];
    const candidates = queryRoomSurfaceElements(owner, 'h1,h2,h3,h4,span,p,div').filter(
      (element) => !element.closest(`#${FES_ROOM_ACTIONS_ID}, #${FES_MAP_STATS_ID}`)
    );
    const exactCandidates = candidates.filter((element) => {
      const text = normalizeText(element.textContent);
      const rect = element.getBoundingClientRect();

      return (
        labels.includes(text) &&
        rect.width > 0 &&
        rect.width <= 420 &&
        rect.height >= 10 &&
        rect.height <= 80
      );
    });
    const broadCandidates = candidates.filter((element) => {
      const text = normalizeText(element.textContent);
      const rect = element.getBoundingClientRect();

      return (
        !labels.includes(text) &&
        rect.width >= 40 &&
        rect.width <= 420 &&
        rect.height >= 10 &&
        rect.height <= 80 &&
        labels.some((label) => text.includes(label))
      );
    });

    for (const label of [...exactCandidates, ...broadCandidates]) {
      const placement = findMatchMapPanelPlacementFromLabel(label, owner);

      if (placement) return placement;
    }

    return null;
  }

  function findMatchMapPanelPlacementFromLabel(label, owner) {
    let current = label;
    let best = null;

    for (let depth = 0; depth < 8 && current.parentElement && current !== owner; depth += 1) {
      const rect = current.getBoundingClientRect();
      const text = normalizeText(current.textContent);
      const hasMapContext =
        text.includes('карта') ||
        text.includes('map') ||
        ['dust2', 'mirage', 'inferno', 'nuke', 'ancient', 'anubis', 'vertigo', 'overpass'].some(
          (mapName) => text.includes(mapName)
        );
      const hasLobbyStatsText =
        text.includes('количество матчей') ||
        text.includes('kills') ||
        text.includes('k/d') ||
        text.includes('adr');

      if (
        hasMapContext &&
        !hasLobbyStatsText &&
        rect.width >= 260 &&
        rect.width <= 760 &&
        rect.height >= 54 &&
        rect.height <= 260 &&
        getDocumentTop(current) > 120
      ) {
        best = current;
      }
      if (current.parentElement === owner) break;
      current = current.parentElement;
    }

    return best?.parentElement && isElementWithinRoomSurfaceOwner(best, owner)
      ? { anchor: best, position: 'afterend' }
      : null;
  }

  function findMatchActionPlacement(owner) {
    const actionText = findRoomTextElement(
      ['Смотреть демо', 'Watch demo', 'К подбору игроков', 'To player matching'],
      owner
    );

    if (!actionText) return null;
    const action = actionText.closest("a, button, [role='button']") || actionText;

    return action.parentElement ? { anchor: action, position: 'beforebegin' } : null;
  }

  function findRoomTextElement(labels, owner) {
    const normalizedLabels = labels.map((label) => normalizeText(label));

    return (
      queryRoomSurfaceElements(owner, 'button, a, h1, h2, h3, h4, span, p, div').find((element) => {
        if (isExtensionOwnedElement(element) || !isVisibleElement(element)) return false;
        const text = normalizeText(element.textContent);

        return normalizedLabels.some((label) => text === label || text.includes(label));
      }) || null
    );
  }

  function findPreMapLobbyPlacement(owner = findCurrentRoomSurfaceOwner()) {
    const holderSelector = 'div[class*="styles__Holder-sc-3a6c9dc6"]';
    const nativeHolders = queryRoomSurfaceElements(owner, holderSelector).filter((holder) =>
      isVisibleElement(holder)
    );

    if (nativeHolders.length < 2) return null;
    let sharedAncestor = nativeHolders[0];

    while (sharedAncestor && !nativeHolders.every((element) => sharedAncestor.contains(element))) {
      sharedAncestor = sharedAncestor.parentElement;
    }
    if (!sharedAncestor) return null;
    const columns = Array.from(sharedAncestor.children || []);
    const playerColumns = columns.filter((column) =>
      nativeHolders.some((holder) => column.contains(holder))
    );

    if (playerColumns.length < 2) return null;
    const playerCenters = playerColumns.map((column) => {
      const rect = column.getBoundingClientRect();

      return rect.x + rect.width / 2;
    });
    const leftPlayerCenter = Math.min(...playerCenters);
    const rightPlayerCenter = Math.max(...playerCenters);
    const centerColumn = columns.find((column) => {
      if (nativeHolders.some((holder) => column.contains(holder))) return false;
      const rect = column.getBoundingClientRect();
      const center = rect.x + rect.width / 2;

      return (
        center > leftPlayerCenter &&
        center < rightPlayerCenter &&
        rect.width >= 260 &&
        rect.width <= 760 &&
        rect.height >= 180 &&
        getDocumentTop(column) > 120
      );
    });

    if (!centerColumn) return null;
    const nativeOwners = Array.from(centerColumn.children || []).filter(
      (element) => element.id !== FES_ROOM_ACTIONS_ID && element.id !== FES_MAP_STATS_ID
    );
    const anchor = nativeOwners
      .flatMap((surface) => [surface, ...Array.from(surface.children || [])])
      .find((element) => {
        const rect = element.getBoundingClientRect();

        return (
          rect.width >= 260 &&
          rect.width <= 760 &&
          rect.height >= 54 &&
          rect.height <= 260 &&
          getDocumentTop(element) > 120
        );
      });

    if (anchor?.parentElement) return { anchor, position: 'afterend' };
    const currentOwner = nativeOwners[0] || centerColumn;

    return { anchor: currentOwner, position: 'beforeend' };
  }

  function isExtensionOwnedRoomSurfaceNode(node) {
    const element = node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;

    return Boolean(element?.closest?.(ROOM_EXTENSION_OWNED_SELECTOR));
  }

  function getLobbyCardText(card) {
    const clone = card.cloneNode(true);

    clone.querySelectorAll(EXTENSION_OWNED_SELECTOR).forEach((element) => element.remove());

    return normalizeText(clone.textContent);
  }

  function isLobbyAddonSurfaceComplete(
    hostClass,
    owner = findCurrentRoomSurfaceOwner(),
    ownerKey = '',
    requiredAddons = null
  ) {
    const { stats = true, selection = true, comments = true } = requiredAddons || {};
    const hosts = queryRoomSurfaceElements(owner, `.${hostClass}`);
    const nicknames = new Set();
    const owners = new Set();

    if (hosts.length !== 10) return false;
    for (const host of hosts) {
      const nickname = normalizeText(host.getAttribute('data-fes-report-nickname'));
      const playerOwner = resolveStrictLobbyPlayerCard(host, nickname, owner);

      if (
        !nickname ||
        !playerOwner ||
        host.parentElement !== playerOwner ||
        (ownerKey && host.getAttribute('data-room-owner-key') !== ownerKey) ||
        nicknames.has(nickname) ||
        owners.has(playerOwner) ||
        (stats && !host.querySelector(`:scope > .${FES_LOBBY_STATS_CLASS}`)) ||
        (selection && !host.querySelector(`:scope > .${FES_LOBBY_CONTROLS_CLASS}`)) ||
        (comments && !host.querySelector(':scope > .fes-player-note-button'))
      )
        return false;
      nicknames.add(nickname);
      owners.add(playerOwner);
    }

    return nicknames.size === 10 && owners.size === 10;
  }

  function isCanonicalLobbyAddonHost(host, activeNicknames, owner, ownerKey = '') {
    const nickname = normalizeText(host?.getAttribute('data-fes-report-nickname'));
    const nativeOwner = resolveStrictLobbyPlayerCard(host, nickname, owner);

    if (
      !nickname ||
      !activeNicknames?.has(nickname) ||
      !isElementWithinRoomSurfaceOwner(host, owner) ||
      (ownerKey && host.getAttribute('data-room-owner-key') !== ownerKey) ||
      !nativeOwner ||
      nativeOwner !== host.parentElement
    )
      return false;

    return (
      Array.from(nativeOwner.children).find(
        (element) =>
          element.classList?.contains(FES_LOBBY_ADDON_HOST_CLASS) &&
          normalizeText(element.getAttribute('data-fes-report-nickname')) === nickname
      ) === host
    );
  }

  function isRoomSurfacePairComplete(roomId, owner = findCurrentRoomSurfaceOwner(), ownerKey = '') {
    const actionsRoots = queryRoomSurfaceElements(owner, `#${FES_ROOM_ACTIONS_ID}`);
    const mapRoots = queryRoomSurfaceElements(owner, `#${FES_MAP_STATS_ID}`);

    return Boolean(
      actionsRoots.length === 1 &&
      mapRoots.length === 1 &&
      actionsRoots[0].getAttribute('data-room-id') === roomId &&
      mapRoots[0].getAttribute('data-room-id') === roomId &&
      (!ownerKey || actionsRoots[0].getAttribute('data-room-owner-key') === ownerKey) &&
      (!ownerKey || mapRoots[0].getAttribute('data-room-owner-key') === ownerKey) &&
      actionsRoots[0].nextElementSibling === mapRoots[0]
    );
  }

  faceitAbsoluteNamespace.registerModule(
    'lobbyCards',
    Object.freeze({
      findLobbyCardNickname,
      findLobbyPartyPlayerCard,
      findLobbyPlayerCard,
      findCurrentRoomSurfaceOwner,
      findMapStatsPlacement,
      findPreMapLobbyPlacement,
      findPlacedLobbyStatsRoot,
      isElementWithinRoomSurfaceOwner,
      isCanonicalLobbyAddonHost,
      isLobbyAddonSurfaceComplete,
      isRoomSurfacePairComplete,
      isLobbyRosterCard: hasRosterPlayerClass,
      mutationsContainOwnedRoomSurfaceRemoval,
      mutationsContainRoomSurfaceChange,
      placeLobbyStatsRoot,
      publishRoomRuntimeIdentity,
      queryRoomSurfaceElement,
      queryRoomSurfaceElements,
      resolveStrictLobbyPlayerCard,
      resolveRoomSurfaceContext,
      scanClientLobbyPlayers,
    })
  );
})();
