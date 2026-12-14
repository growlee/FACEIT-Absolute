(() => {
  const contentRouteUtils = (() => {
    function decodeRouteSegment(segment) {
      if (!segment) return null;
      try {
        return decodeURIComponent(segment);
      } catch {
        return null;
      }
    }

    function getNicknameFromProfileUrl(pathname) {
      const parts = pathname.split('/').filter(Boolean);
      const playersIndex = parts.indexOf('players');

      if (playersIndex === -1) return null;

      return decodeRouteSegment(parts[playersIndex + 1]);
    }

    function getRoomIdFromUrl(pathname) {
      const parts = pathname.split('/').filter(Boolean);
      const roomIndex = parts.indexOf('room');

      if (roomIndex === -1) return null;

      return decodeRouteSegment(parts[roomIndex + 1]);
    }

    function isProfileOverviewRoute(pathname = location.pathname) {
      const parts = pathname.split('/').filter(Boolean);
      const playersIndex = parts.indexOf('players');

      if (playersIndex === -1 || !parts[playersIndex + 1]) return true;

      const gameOrSection = parts[playersIndex + 2] || '';
      const subSection = parts[playersIndex + 3] || '';

      return !gameOrSection || (gameOrSection === 'cs2' && !subSection);
    }

    function getSafeFaceitMatchUrl(value) {
      try {
        const url = new URL(String(value || ''), 'https://www.faceit.com');

        if (url.protocol !== 'https:' || url.hostname !== 'www.faceit.com') return null;
        if (!url.pathname.includes('/room/') && !url.pathname.includes('/match/')) return null;

        return url.href;
      } catch {
        return null;
      }
    }

    function isLikelyNickname(value) {
      const text = String(value || '').trim();

      if (text.length < 2 || text.length > 32) return false;
      if (/\s/.test(text)) return false;

      return /^[a-z0-9_-]+$/i.test(text);
    }

    const chromeRootSelector = [
      'header',
      'nav',
      '[role="banner"]',
      '[role="navigation"]',
      '[role="menu"]',
      '[role="menubar"]',
      '[data-testid*="account" i]',
      '[data-testid*="avatar" i]',
      '[data-testid*="header" i]',
      '[data-testid*="menu" i]',
      '[data-testid*="nav" i]',
      '[data-testid*="profile" i]',
      '[data-testid*="user" i]',
    ].join(', ');
    const accountSignalPattern =
      /account|current[-_ ]?user|own[-_ ]?profile|my[-_ ]?profile|your profile/i;
    const ownProfileEditPattern = /^(edit profile|редактировать профиль|ред\. профиль)$/i;
    const nicknameUiWords = new Set([
      'account',
      'avatar',
      'close',
      'faceit',
      'for',
      'friends',
      'go',
      'header',
      'help',
      'home',
      'login',
      'logout',
      'menu',
      'my',
      'nav',
      'navigation',
      'notifications',
      'of',
      'open',
      'play',
      'premium',
      'profile',
      'settings',
      'shop',
      'signin',
      'signup',
      'to',
      'user',
      'view',
      'your',
    ]);

    function isVisibleElement(element) {
      return Boolean(element?.getClientRects?.().length);
    }

    function isInProfileBody(element) {
      return Boolean(
        element?.closest?.(
          'main, [role="main"], article, #canvas-body, #canvas-wrapper, [class*="MainContent"]'
        )
      );
    }

    function hasAccountChromeSignal(element) {
      const values = [
        element?.id,
        element?.className,
        element?.getAttribute?.('aria-label'),
        element?.getAttribute?.('data-testid'),
        element?.getAttribute?.('title'),
      ];

      return values.some((value) => accountSignalPattern.test(String(value || '')));
    }

    function getNicknameFromText(value) {
      const text = String(value || '').trim();

      if (!text) return '';
      if (isLikelyNickname(text) && !nicknameUiWords.has(text.toLowerCase())) return text;

      if (!/\b(account|for|of|profile|user|view|your)\b/i.test(text)) return '';

      const tokens = text.match(/[a-z0-9_-]{2,32}/gi) || [];

      for (const token of tokens.reverse()) {
        if (isLikelyNickname(token) && !nicknameUiWords.has(token.toLowerCase())) return token;
      }

      return '';
    }

    function readAccountChromeText(element) {
      if (
        !isVisibleElement(element) ||
        isInProfileBody(element) ||
        element.closest?.('[data-testid="current-user-status"]') ||
        !hasAccountChromeSignal(element)
      ) {
        return '';
      }

      return (
        getNicknameFromText(element.textContent) ||
        getNicknameFromText(element.getAttribute?.('aria-label')) ||
        getNicknameFromText(element.getAttribute?.('title'))
      );
    }

    const ownProfileEditNicknames = new WeakMap();

    function getOwnProfileNicknameFromEditAction() {
      const nickname = getNicknameFromProfileUrl(new URL(location.href).pathname);

      if (!nickname || !isLikelyNickname(nickname)) return '';

      for (const element of document.querySelectorAll(
        'a, button, [role="button"], span, [aria-label], [title]'
      )) {
        // Our local hide option must not erase FACEIT's ownership signal.
        const hiddenByExtension =
          document.documentElement?.matches?.(
            '.fes-profile-background-enabled.profile-background-hide-profile-buttons'
          ) && element.closest?.('[data-fes-profile-background-avatar-actions="true"]');

        if (!isVisibleElement(element) && !hiddenByExtension) continue;
        if (element.closest?.('.fes-root')) continue;

        const text = String(element.textContent || '')
          .trim()
          .replace(/\s+/g, ' ');
        const aria = String(element.getAttribute?.('aria-label') || '').trim();
        const title = String(element.getAttribute?.('title') || '').trim();

        if ([text, aria, title].some((value) => ownProfileEditPattern.test(value))) {
          const knownNickname = ownProfileEditNicknames.get(element);

          if (knownNickname) return knownNickname;
          // A hidden action can survive a SPA route change. Bind it to the
          // native profile heading, never to the new URL alone.
          const headingNickname = Array.from(document.querySelectorAll('h1'))
            .filter((heading) => !heading.closest?.('.fes-root'))
            .map((heading) => String(heading.textContent || '').trim())
            .find(isLikelyNickname);
          const detectedNickname = headingNickname || (isVisibleElement(element) ? nickname : '');

          if (!detectedNickname) continue;
          ownProfileEditNicknames.set(element, detectedNickname);

          return detectedNickname;
        }
      }

      return '';
    }

    function getOwnNicknameFromFaceitPage() {
      const roots = Array.from(document.querySelectorAll(chromeRootSelector));
      const readVisiblePlayerLink = (link) => {
        const nickname = getNicknameFromProfileUrl(
          new URL(link.getAttribute('href') || '', location.href).pathname
        );

        return nickname &&
          isLikelyNickname(nickname) &&
          isVisibleElement(link) &&
          !isInProfileBody(link) &&
          (hasAccountChromeSignal(link) ||
            Boolean(
              link.closest?.(
                '[data-testid*="account" i], [data-testid*="current-user" i], [data-testid*="current_user" i]'
              )
            ))
          ? nickname
          : '';
      };

      for (const root of roots) {
        for (const link of root.querySelectorAll('a[href*="/players/"]')) {
          const nickname = readVisiblePlayerLink(link);

          if (nickname) return nickname;
        }

        for (const element of root.querySelectorAll(
          '[aria-label], [title], [data-testid], button, [role="button"], [role="menuitem"]'
        )) {
          const nickname = readAccountChromeText(element);

          if (nickname) return nickname;
        }

        if (hasAccountChromeSignal(root)) {
          const nickname = readAccountChromeText(root);

          if (nickname) return nickname;
        }
      }

      for (const link of document.querySelectorAll('a[href*="/players/"]')) {
        if (isInProfileBody(link)) continue;

        const nickname = readVisiblePlayerLink(link);

        if (nickname) return nickname;
      }

      for (const element of document.querySelectorAll(
        '[aria-label], [title], [data-testid], button, [role="button"], [role="menuitem"]'
      )) {
        const nickname = readAccountChromeText(element);

        if (nickname) return nickname;
      }

      const ownProfileNickname = getOwnProfileNicknameFromEditAction();

      if (ownProfileNickname) return ownProfileNickname;

      return '';
    }

    let sessionNickname = '';
    let sessionNicknamePromise = null;

    async function getOwnNicknameFromFaceitSession() {
      if (sessionNickname) return sessionNickname;
      if (sessionNicknamePromise) return sessionNicknamePromise;

      sessionNicknamePromise = fetch('/api/users/v1/sessions/me', {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      })
        .then(async (response) => {
          if (!response.ok) return '';

          const data = await response.json();
          const nickname = String(data?.payload?.nickname || '').trim();

          if (!isLikelyNickname(nickname)) return '';
          sessionNickname = nickname;

          return nickname;
        })
        .catch(() => '')
        .finally(() => {
          sessionNicknamePromise = null;
        });

      return sessionNicknamePromise;
    }

    function retryOwnNicknameFromFaceitPage(root, targetNickname, onDetected) {
      const retryUntil = Date.now() + 8000;
      const retry = () => {
        const activeNickname = getNicknameFromProfileUrl(location.pathname);

        if (
          !root.isConnected ||
          activeNickname?.toLowerCase() !== targetNickname.toLowerCase() ||
          Date.now() >= retryUntil
        )
          return;
        if (getOwnNicknameFromFaceitPage()) return onDetected();
        setTimeout(retry, 500);
      };

      setTimeout(retry, 500);
    }

    return Object.freeze({
      getNicknameFromProfileUrl,
      getOwnNicknameFromFaceitPage,
      getOwnNicknameFromFaceitSession,
      isProfileOverviewRoute,
      retryOwnNicknameFromFaceitPage,
      getRoomIdFromUrl,
      getSafeFaceitMatchUrl,
      isLikelyNickname,
    });
  })();

  const faceitAbsoluteNamespace = (globalThis.FACEIT_ABSOLUTE ||= {});

  faceitAbsoluteNamespace.registerModule('routeUtils', contentRouteUtils);
  globalThis.FACEIT_ABSOLUTE_ROUTE_UTILS = /** @type {any} */ (contentRouteUtils);
})();
