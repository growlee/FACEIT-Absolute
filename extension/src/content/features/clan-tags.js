(() => {
  const api = globalThis.browser || chrome;
  const contract = globalThis.FES_CLAN_TAGS;
  const names = new Map();
  const tags = new Map();
  const mounted = new Map();
  let enabled = true;
  let settingsReady = false;
  let visibilityScope = 'all';
  let tagPlacement = 'avatar';
  let avatarPosition = 100;
  let fontScale = 1;
  let ownPlayerId = '';
  let authStatus = '';
  const changedBeforeRead = new Set();
  const settingDefaults = {
    extensionEnabled: true,
    clanTagVisibilityScope: 'all',
    clanTagPlacement: 'avatar',
    clanTagAvatarPosition: 100,
    clanTagFontSize: 100,
    faceitAuthFaceitPlayerId: '',
    faceitAuthStatus: '',
  };
  const canView = (id) =>
    visibilityScope !== 'own' ||
    (authStatus === 'connected' && ownPlayerId && id?.toLowerCase() === ownPlayerId);
  let timer;
  let epoch = 0;
  let refreshInterval = null;
  const powerSaving = globalThis.FACEIT_ABSOLUTE?.matchPowerSaving;
  let tooltip;
  let tooltipOwner;
  const nickname = (value) =>
    String(value || '')
      .trim()
      .toLowerCase();

  function hideTooltip() {
    tooltip?.remove();
    tooltipOwner?.removeAttribute('aria-describedby');
    tooltip = null;
    tooltipOwner = null;
  }
  function showTooltip(badge) {
    if (powerSaving?.isSuspended()) return;
    hideTooltip();
    const text = badge.querySelector('.fes-clan-tag-text');

    if (!text || text.scrollWidth <= text.clientWidth) return;
    const style = getComputedStyle(badge);

    tooltip = document.createElement('span');
    tooltip.className = 'fes-clan-tag fes-clan-tag-tooltip';
    tooltip.id = 'fes-clan-tag-tooltip';
    tooltip.setAttribute('role', 'tooltip');
    tooltip.textContent = badge.textContent;
    tooltip.style.font = style.font;
    tooltip.style.color = style.color;
    tooltip.style.textShadow = style.textShadow;
    tooltip.style.background = style.getPropertyValue('--fes-clan-backing');
    document.body.append(tooltip);
    tooltipOwner = badge;
    badge.setAttribute('aria-describedby', tooltip.id);
    const rect = badge.getBoundingClientRect();
    const box = tooltip.getBoundingClientRect();
    const margin = 8;
    const left = Math.max(margin, Math.min(rect.left, innerWidth - box.width - margin));
    const top = rect.top - box.height - 6;

    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${Math.max(margin, Math.min(top >= margin ? top : rect.bottom + 6, innerHeight - box.height - margin))}px`;
  }

  function schedule() {
    if (powerSaving?.isSuspended()) return;
    clearTimeout(timer);
    timer = setTimeout(refresh, 120);
  }
  function fromUrl(url) {
    try {
      const parsed = new URL(url, location.href);

      return parsed.origin === location.origin
        ? decodeURIComponent(parsed.pathname.match(/\/players\/([^/]+)/)?.[1] || '')
        : '';
    } catch {
      return '';
    }
  }
  async function identity(name) {
    const key = nickname(name);

    const cached = names.get(key);

    if (cached && cached.expires > Date.now()) return cached.value;
    const entry = { expires: Date.now() + 60000, value: null };
    const pending = globalThis.FACEIT_ABSOLUTE.backend
      .fetchBackendJson(`/player/${encodeURIComponent(name)}/identity`)
      .then((data) => {
        if (
          nickname(data?.player?.nickname) !== key ||
          !contract.isPlayerId(data?.player?.playerId)
        )
          throw new Error('Invalid identity');

        // An offline last-known identity is used once, never kept as confirmed.
        entry.expires = data.identityTiming?.source === 'stale-fallback' ? 0 : Date.now() + 600000;

        return data.player.playerId;
      });

    entry.value = pending;
    names.set(key, entry);
    if (names.size > 100) names.delete(names.keys().next().value);

    return pending;
  }
  function read(id) {
    const cached = tags.get(id);

    if (cached && Date.now() - cached.time < 60000) return cached.value;
    const value = new Promise((resolve, reject) =>
      api.runtime.sendMessage({ type: 'fesClanTagRead', playerId: id }, (response) => {
        if (api.runtime.lastError || !response?.ok || response.data?.player_id !== id) {
          reject(new Error('Clan tag unavailable'));

          return;
        }
        const tag = contract.normalize(response.data.tag);

        if (!tag) {
          reject(new Error('Invalid clan tag'));

          return;
        }
        resolve(tag);
      })
    );

    tags.set(id, { time: Date.now(), value });
    if (tags.size > 100) tags.delete(tags.keys().next().value);

    return value;
  }
  function targets() {
    const result = new Map();
    const profileName = fromUrl(location.href);

    if (profileName)
      for (const node of document.querySelectorAll('h1')) {
        if (
          !node.closest('[id^="faceit-enhancer"], .fes-clan-tag') &&
          nickname(node.textContent) === nickname(profileName)
        )
          result.set(node, profileName);
      }
    // Native lobby/party names can be non-link nodes, including with statistics disabled.
    for (const node of document.querySelectorAll(
      '[class*="Nickname__Name"], [class*="styles__Nickname-"]'
    )) {
      if (node.closest('[id^="faceit-enhancer"], .fes-clan-tag')) continue;
      const name = node.textContent.trim();

      if (/^[a-z0-9_-]{2,32}$/i.test(name)) result.set(node, name);
      if (result.size >= 40) break;
    }
    for (const link of document.querySelectorAll('a[href*="/players/"]')) {
      const name = fromUrl(/** @type {HTMLAnchorElement} */ (link).href);

      if (!name || link.closest('[id^="faceit-enhancer"], .fes-clan-tag')) continue;
      const node =
        [...link.querySelectorAll('[class*="Nickname__Name"],span')]
          .reverse()
          .find((item) => nickname(item.textContent) === nickname(name)) || link;

      if (nickname(node.textContent) === nickname(name)) result.set(node, name);
      if (result.size >= 40) break;
    }
    for (const node of result.keys()) {
      if ([...result.keys()].some((other) => other !== node && node.contains(other)))
        result.delete(node);
    }

    return result;
  }
  function placement(node, name) {
    // Stop at the first avatar-bearing group. Never borrow another player's avatar
    // from a team/list ancestor when this name has no local portrait.
    let scope = node.parentElement;

    for (let depth = 0; scope && scope !== document.body && depth < 8; depth++) {
      const avatars = scope.querySelectorAll('[class*="Avatar__AvatarHolder"]');

      if (avatars.length > 1) return null;
      if (avatars.length === 1) {
        const avatar = avatars[0];
        const owner = avatar.closest('a[href*="/players/"]');

        if (owner && nickname(fromUrl(owner.href)) !== nickname(name)) return null;
        if (
          [...scope.querySelectorAll('a[href*="/players/"]')].some(
            (link) =>
              nickname(fromUrl(/** @type {HTMLAnchorElement} */ (link).href)) !== nickname(name)
          )
        )
          return null;
        const namesInScope = scope.querySelectorAll(
          '[class*="Nickname__Name"], [class*="styles__Nickname-"], h1'
        );

        if ([...namesInScope].some((item) => nickname(item.textContent) !== nickname(name)))
          return null;
        const inline = /\/room\//.test(location.pathname);
        let slot = avatar;

        // Reserve the row below the complete native portrait/frame branch,
        // without wrapping it or changing its dimensions.
        while (slot.parentElement !== scope) slot = slot.parentElement;

        return { avatar, slot, inline, container: inline ? node.parentElement : avatar };
      }
      scope = scope.parentElement;
    }

    return null;
  }
  // Keep the chosen text color; adjust only the section-colored backing.
  // An opaque backing makes contrast independent of the portrait and wallpaper.
  function applyContrast(badge, avatar, color) {
    const luminance = (rgb) =>
      rgb.reduce((sum, channel, index) => {
        const value = channel / 255;
        const linear = value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;

        return sum + linear * [0.2126, 0.7152, 0.0722][index];
      }, 0);
    const foreground = luminance(color.match(/[a-f0-9]{2}/gi).map((part) => parseInt(part, 16)));
    const contrast = (rgb) => {
      const background = luminance(rgb);

      return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
    };
    const style = getComputedStyle(avatar);
    const glass = document.documentElement.classList.contains('fes-profile-material-glass');
    const variable = glass ? '--fes-profile-glass-panel-rgb' : '--fes-profile-background-panel-rgb';
    const channels = style.getPropertyValue(variable).trim().split(/[ ,]+/).map(Number);
    const base =
      channels.length === 3 && channels.every((v) => Number.isFinite(v) && v >= 0 && v <= 255)
        ? channels
        : [8, 8, 8];
    const edge = foreground > 0.179 ? 0 : 255;
    let background = base;

    for (let step = 1; contrast(background) < 4.5 && step <= 20; step++)
      background = base.map((channel) => Math.round(channel + ((edge - channel) * step) / 20));
    badge.style.setProperty('--fes-clan-backing', `rgb(${background.join(',')})`);
    badge.style.setProperty('--fes-clan-outline', edge ? '#fff' : '#000');
  }
  function clearReservation(entry) {
    if (!entry.reservedSlot) return;
    delete entry.reservedSlot.dataset.fesClanReserve;
    entry.reservedSlot.style.removeProperty('--fes-clan-native-margin');
    entry.reservedSlot.style.removeProperty('--fes-clan-reserve');
    entry.reservedSlot = null;
  }
  function applyLayout(entry) {
    if (powerSaving?.isSuspended()) return;
    const { badge, avatar, slot, node } = entry;

    if (entry.inline) {
      const style = getComputedStyle(node);

      badge.style.font = style.font;
      badge.style.fontSize = `${parseFloat(style.fontSize) * fontScale}px`;
      badge.style.lineHeight =
        style.lineHeight === 'normal' ? 'normal' : `${parseFloat(style.lineHeight) * fontScale}px`;

      return;
    }
    const height = avatar.clientHeight;
    const lineHeight = Math.min(16, height * 0.25) * fontScale;
    const padding = Math.min(2, height * 0.025);
    const style = getComputedStyle(avatar);
    const topBorder = parseFloat(style.borderTopWidth) || 0;
    const bottomBorder = parseFloat(style.borderBottomWidth) || 0;
    const horizontalOffset =
      ((parseFloat(style.borderRightWidth) || 0) - (parseFloat(style.borderLeftWidth) || 0)) / 2;

    avatar.dataset.fesClanAvatar = tagPlacement;
    badge.dataset.fesClanPlacement = tagPlacement;
    badge.style.setProperty('--fes-clan-font-size', `${Math.min(12, height * 0.2) * fontScale}px`);
    badge.style.setProperty('--fes-clan-line-height', `${lineHeight}px`);
    badge.style.setProperty('--fes-clan-padding', `${padding}px`);
    badge.style.setProperty('--fes-clan-position', `${avatarPosition}%`);
    // Absolute positioning uses the padding box; align to the visible outer border.
    badge.style.setProperty(
      '--fes-clan-edge-offset',
      `${-topBorder + (avatarPosition / 100) * (topBorder + bottomBorder + 3)}px`
    );
    badge.style.setProperty('--fes-clan-bottom-border', `${bottomBorder}px`);
    badge.style.setProperty('--fes-clan-horizontal-offset', `${horizontalOffset}px`);
    badge.style.setProperty('--fes-clan-shift', `${-avatarPosition}%`);
    if (tagPlacement === 'below-avatar') {
      const avatarRect = avatar.getBoundingClientRect();
      const nameRect = node.getBoundingClientRect();
      const previousReserve = parseFloat(slot.style.getPropertyValue('--fes-clan-reserve')) || 0;
      const besideAvatar = nameRect.bottom > avatarRect.top && nameRect.top < avatarRect.bottom;
      // Reuse FACEIT's native gap instead of adding a second full row to it.
      // Subtract our previous contribution so repeated layout passes cannot drift.
      const nativeGap = Math.max(0, nameRect.top - avatarRect.bottom - previousReserve);
      const badgeHeight = lineHeight + padding * 2;
      const gap = besideAvatar ? 6 : Math.min(6, Math.max(2, (nativeGap - badgeHeight) / 2));
      const reserve = besideAvatar
        ? badgeHeight + gap
        : Math.max(0, badgeHeight + gap * 2 - nativeGap);

      badge.style.setProperty('--fes-clan-below-gap', `${gap}px`);
      if (entry.reservedSlot !== slot) {
        clearReservation(entry);
        slot.style.setProperty('--fes-clan-native-margin', getComputedStyle(slot).marginBottom);
        entry.reservedSlot = slot;
        slot.dataset.fesClanReserve = '';
      }
      slot.style.setProperty('--fes-clan-reserve', `${reserve}px`);
    } else clearReservation(entry);
  }
  function remove(node) {
    const entry = mounted.get(node);

    if (entry) {
      if (tooltipOwner === entry.badge) hideTooltip();
      clearReservation(entry);
      entry.badge.remove();
      delete node.dataset.fesClanName;
      delete entry.avatar.dataset.fesClanAvatar;
    }
    mounted.delete(node);
  }
  async function refresh() {
    if (powerSaving?.isSuspended()) return;
    const current = ++epoch;
    const found = enabled && settingsReady ? targets() : new Map();
    const places = new Map();
    const used = new Set();

    for (const [node, name] of found) {
      const place = placement(node, name);

      if (place && !used.has(place.avatar)) {
        used.add(place.avatar);
        places.set(node, place);
      }
    }

    for (const [node, entry] of mounted)
      if (
        !node.isConnected ||
        !canView(entry.playerId) ||
        nickname(found.get(node)) !== entry.name ||
        places.get(node)?.avatar !== entry.avatar ||
        places.get(node)?.slot !== entry.slot ||
        places.get(node)?.inline !== entry.inline ||
        places.get(node)?.container !== entry.container ||
        entry.badge.parentElement !== entry.container ||
        (entry.inline && entry.badge.nextSibling !== node)
      )
        remove(node);
    // One index request per pass; names it cannot answer keep the per-name path.
    const indexed = places.size
      ? await globalThis.FACEIT_ABSOLUTE.backend
          .lookupPlayerIndex?.([...places.keys()].map((node) => found.get(node)))
          ?.catch(() => null)
      : null;

    if (current !== epoch) return;
    await Promise.allSettled(
      [...places].map(async ([node, place]) => {
        const name = found.get(node);

        try {
          const key = nickname(name);
          let id;
          let tag;

          if (indexed?.has(key)) {
            const entry = indexed.get(key);

            // An owner the server could not re-check yet: keep a shown badge, or ask
            // the per-name path (which confirms synchronously) when none is shown.
            // A shown badge is kept for at most ten minutes since it was last confirmed.
            if (entry === undefined && Date.now() - (mounted.get(node)?.confirmedAt || 0) < 600000)
              return;
            // Not in the owner index: the player has no clan tag.
            if (entry === null) {
              remove(node);

              return;
            }
          }
          if (indexed?.has(key) && indexed.get(key)) {
            const entry = indexed.get(key);

            id = entry.playerId;
            if (!canView(id)) {
              remove(node);

              return;
            }
            tag = contract.normalize(entry.clanTag || { text: '', color: '#FF5500' });
            if (!tag) throw new Error('Invalid clan tag');
          } else {
            id = await identity(name);
            if (current !== epoch) return;
            if (!canView(id)) {
              remove(node);

              return;
            }
            tag = await read(id);
          }

          if (
            current !== epoch ||
            !enabled ||
            !canView(id) ||
            !node.isConnected ||
            nickname(node.textContent) !== nickname(name) ||
            placement(node, name)?.avatar !== place.avatar ||
            placement(node, name)?.container !== place.container
          )
            return;
          if (!tag.text) {
            remove(node);

            return;
          }
          let badge = mounted.get(node)?.badge;

          if (!badge) {
            badge = document.createElement('span');
            badge.className = 'fes-clan-tag';
            badge.dataset.fesClanPlacement = place.inline ? 'nickname' : 'avatar';
            badge.tabIndex = 0;
            badge.addEventListener('mouseenter', () => showTooltip(badge));
            badge.addEventListener('mouseleave', hideTooltip);
            badge.addEventListener('focus', () => showTooltip(badge));
            badge.addEventListener('blur', hideTooltip);
            const text = document.createElement('span');

            text.className = 'fes-clan-tag-text';
            badge.append('[', text, ']');
            if (place.inline) node.before(badge);
            else place.avatar.append(badge);
            mounted.set(node, { badge, node, name: nickname(name), playerId: id, ...place });
          }
          mounted.get(node).playerId = id;
          mounted.get(node).confirmedAt = Date.now();
          if (place.inline) node.dataset.fesClanName = '';
          applyLayout(mounted.get(node));
          const text = badge.querySelector('.fes-clan-tag-text');

          if (text.textContent !== tag.text) {
            if (tooltipOwner === badge) hideTooltip();
            text.textContent = tag.text;
          }
          applyContrast(badge, place.avatar, tag.color);
          if (badge.dataset.color !== tag.color) {
            badge.style.color = tag.color;
            badge.dataset.color = tag.color;
          }
          if (tooltipOwner === badge) showTooltip(badge);
        } catch {
          if (current === epoch) remove(node);
        }
      })
    );
  }
  const observer = new MutationObserver((records) => {
    if (
      records.some(
        (record) =>
          !record.target.parentElement?.closest('.fes-clan-tag') &&
          !(/** @type {Element} */ (record.target).closest?.('.fes-clan-tag')) &&
          (record.type !== 'childList' ||
            [...record.addedNodes, ...record.removedNodes].some(
              (node) =>
                !(
                  node.nodeType === 1 &&
                  /** @type {Element} */ (node).classList.contains('fes-clan-tag')
                )
            ))
      )
    )
      schedule();
  });

  const materialObserver = new MutationObserver(schedule);

  function syncObservers() {
    if (powerSaving?.isSuspended()) {
      epoch += 1;
      observer.disconnect();
      materialObserver.disconnect();
      clearTimeout(timer);
      clearInterval(refreshInterval);
      refreshInterval = null;
      hideTooltip();

      return;
    }
    if (refreshInterval !== null) return;
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['href'],
    });
    materialObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['style', 'class'],
    });
    refreshInterval = setInterval(() => {
      if (!document.hidden) schedule();
    }, 60000);
    schedule();
  }
  function updateSettings(data) {
    if (Object.hasOwn(data, 'clanTagFontSize'))
      fontScale = contract.normalizeFontSize(data.clanTagFontSize) / 100;
    if (Object.hasOwn(data, 'clanTagPlacement'))
      tagPlacement = data.clanTagPlacement === 'below-avatar' ? 'below-avatar' : 'avatar';
    if (Object.hasOwn(data, 'clanTagAvatarPosition')) {
      const value = data.clanTagAvatarPosition;

      avatarPosition =
        typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100
          ? Math.round(value)
          : 100;
    }
    if (
      Object.keys(data).every((key) =>
        ['clanTagPlacement', 'clanTagAvatarPosition', 'clanTagFontSize'].includes(key)
      )
    ) {
      hideTooltip();
      for (const entry of mounted.values()) applyLayout(entry);

      return;
    }
    if (Object.hasOwn(data, 'extensionEnabled')) enabled = data.extensionEnabled !== false;
    if (Object.hasOwn(data, 'clanTagVisibilityScope'))
      visibilityScope = data.clanTagVisibilityScope === 'own' ? 'own' : 'all';
    if (Object.hasOwn(data, 'faceitAuthFaceitPlayerId'))
      ownPlayerId = contract.isPlayerId(data.faceitAuthFaceitPlayerId)
        ? data.faceitAuthFaceitPlayerId.toLowerCase()
        : '';
    if (Object.hasOwn(data, 'faceitAuthStatus')) authStatus = data.faceitAuthStatus;
    // Invalidate pending reads immediately, before the debounced DOM refresh.
    epoch++;
    for (const [node, entry] of mounted) {
      if (!enabled || !canView(entry.playerId)) remove(node);
      else applyLayout(entry);
    }
    schedule();
  }
  api.storage.local.get(settingDefaults, (data) => {
    if (api.runtime.lastError) return;
    for (const key of changedBeforeRead) delete data[key];
    settingsReady = true;
    updateSettings(data);
  });
  api.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    const settings = {};

    for (const key of Object.keys(settingDefaults)) {
      if (!changes[key]) continue;
      changedBeforeRead.add(key);
      settings[key] = changes[key].newValue;
    }
    if (Object.keys(settings).length) updateSettings(settings);
    if (changes.fesClanTagUpdatedAt) {
      tags.clear();
      globalThis.FACEIT_ABSOLUTE.backend?.forgetPlayerIndex?.();
      schedule();
    }
  });
  powerSaving?.subscribe(syncObservers);
  syncObservers();
  addEventListener('popstate', schedule);
  addEventListener('resize', () => {
    hideTooltip();
    schedule();
  });
  addEventListener('scroll', hideTooltip, true);
  addEventListener('popstate', hideTooltip);
  addEventListener('keydown', (event) => {
    if (event.key === 'Escape') hideTooltip();
  });
})();
