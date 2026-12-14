(() => {
  'use strict';

  // Popup «Примерить на моём профиле»: the worker grants this tab one try-on.
  // Find the FACEIT site account, open its profile, then show the preset in
  // memory only. The grant is consumed there, so a reload resets the profile.
  const faceitAbsoluteNamespace = globalThis.FACEIT_ABSOLUTE;
  const { getNicknameFromProfileUrl, getOwnNicknameFromFaceitSession } =
    faceitAbsoluteNamespace.routeUtils;
  const NOTICE_ATTRIBUTE = 'data-fes-profile-try-on-notice';
  // Cloudflare's «Just a moment…» check is served at the FACEIT URL, so this
  // script runs on it too. The grant is touched only in a document that started
  // as the FACEIT site: a passed check loads a new one, where this script runs
  // again within the worker's grant lifetime.
  const CHALLENGE_SELECTOR = [
    'script[src*="/cdn-cgi/challenge-platform/"]',
    '#challenge-form',
    '#challenge-running',
    '#challenge-success-text',
    '#challenge-error-text',
    '.cf-turnstile',
  ].join(', ');
  const CHALLENGE_TITLE =
    /just a moment|один момент|security verification|checking your browser|attention required/i;
  const PAGE_WAIT_MS = 2 * 60_000;
  const PAGE_POLL_MS = 500;

  if (
    globalThis.FACEIT_ABSOLUTE_PRELOAD_CHECK ||
    globalThis.self !== globalThis.top ||
    !chrome.runtime?.id
  )
    return;

  function claim(phase) {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage({ type: 'fesProfileTryOnClaim', phase }, (response) => {
          resolve(chrome.runtime.lastError || !response?.ok ? null : response.data || null);
        });
      } catch {
        resolve(null);
      }
    });
  }

  function literal(value) {
    return faceitAbsoluteNamespace.i18n?.literal?.(value) || value;
  }

  function createLinkButton(label) {
    const button = document.createElement('button');

    button.type = 'button';
    button.textContent = literal(label);
    Object.assign(button.style, {
      padding: '0',
      border: '0',
      background: 'none',
      color: '#f1f2f3',
      font: 'inherit',
      textDecoration: 'underline',
      textUnderlineOffset: '2px',
      cursor: 'pointer',
    });

    return button;
  }

  function sendToWorker(message, callback) {
    try {
      chrome.runtime.sendMessage(message, (response) =>
        callback(chrome.runtime.lastError ? null : response)
      );
    } catch {
      // Extension context invalidated after an update.
      callback(null);
    }
  }

  // «подключите FACEIT в расширении» opens the popup on the Customization tab;
  // the worker already accepts this request from a top FACEIT frame.
  function createCustomizationButton(label) {
    const button = createLinkButton(label);

    button.addEventListener('click', (event) => {
      // The notice lives in the page DOM: only the viewer's own click counts.
      if (!event.isTrusted) return;
      sendToWorker({ type: 'fesProfileCustomizationOpen' }, (response) => {
        if (response?.ok !== true) {
          showNotice(
            'Примерка FACEIT Absolute',
            'Не удалось открыть настройки фона. Откройте FACEIT Absolute через значок расширения.'
          );
        }
      });
    });

    return button;
  }

  function describeApplyFailure(response) {
    if (response?.status === 'expired') return 'Примерка устарела. Примерьте фон ещё раз.';
    if (response?.status === 'reconnect_required')
      return 'Подключите FACEIT в расширении заново и попробуйте ещё раз.';
    if (response?.error === 'premium_required_for_library_background')
      return 'Этот фон доступен с FACEIT Absolute Premium.';
    if (response?.status === 'account_changed')
      return 'Расширение подключено к другому аккаунту FACEIT. Примерьте фон ещё раз.';
    if (response?.error === 'profile_mutation_pending')
      return 'Предыдущее изменение фона ещё не завершилось. Примерьте фон ещё раз чуть позже.';

    return 'Попробуйте ещё раз на странице библиотеки фонов.';
  }

  // «установите его» applies the tried library item through the worker, the
  // same canonical apply as the library page's «Применить».
  function createApplyButton(label, button = createLinkButton(label)) {
    let busy = false;

    button.addEventListener('click', (event) => {
      if (busy || !event.isTrusted) return;
      busy = true;
      Object.assign(button.style, { opacity: '0.6', cursor: 'progress' });
      sendToWorker({ type: 'fesProfileTryOnApply' }, (response) => {
        if (response?.ok === true) {
          showNotice('Фон установлен', 'Он останется после обновления страницы.');
        } else {
          showNotice('Не удалось установить фон', describeApplyFailure(response));
        }
      });
    });

    return button;
  }

  // A button in the notice's own row, styled like the popup's buttons.
  function createNoticeButton(label, primary) {
    const button = document.createElement('button');

    button.type = 'button';
    button.textContent = literal(label);
    Object.assign(button.style, {
      padding: '9px 16px',
      border: '0',
      borderRadius: '8px',
      // A darker accent than the popup's: white 15px text needs 4.5:1 contrast.
      background: primary ? '#c94300' : 'rgba(255, 255, 255, 0.1)',
      color: '#ffffff',
      font: "600 15px/1.2 Inter, 'Segoe UI', Arial, sans-serif",
      cursor: 'pointer',
    });

    return button;
  }

  // The first-background offer after a FACEIT connection: keep the shown preset
  // in one click, or pick another one in the library (in the extension's language).
  function showFirstBackgroundNotice() {
    const apply = createApplyButton('', createNoticeButton('Установить этот фон', true));
    const other = createNoticeButton('Выбрать другой', false);

    other.addEventListener('click', (event) => {
      if (!event.isTrusted) return;
      const url = new URL('https://faceit.eelworg.ru/profile-library/');
      const language = faceitAbsoluteNamespace.i18n?.getCurrentLang?.();

      if (language) url.searchParams.set('lang', language);
      window.open(url.href, '_blank', 'noopener');
    });
    showNotice(
      'Так может выглядеть ваш профиль',
      'Это фон из библиотеки FACEIT Absolute. Пока его видите только вы.',
      null,
      [apply, other]
    );
  }

  // The worker adds the extension's connected FACEIT nickname to the grant. Only
  // the account shown here can keep this background, so another one (or none)
  // still gets the connect hint.
  function isConnectedAs(grant, nickname) {
    const connected = grant?.connectedNickname;

    return (
      typeof connected === 'string' &&
      (!connected || connected.toLowerCase() === nickname.toLowerCase())
    );
  }

  function showNotice(title, detail, action = null, buttons = []) {
    const previous = document.querySelector(`[${NOTICE_ATTRIBUTE}]`);
    // A notice replaced from its own button keeps keyboard focus on the new one.
    const hadFocus = Boolean(previous?.contains(document.activeElement));

    previous?.remove();
    const notice = document.createElement('div');
    const text = document.createElement('div');
    const heading = document.createElement('strong');
    const body = document.createElement('span');
    const close = document.createElement('button');

    notice.setAttribute(NOTICE_ATTRIBUTE, '');
    notice.setAttribute('role', 'status');
    Object.assign(notice.style, {
      position: 'fixed',
      // Inset on both sides: centred without shrinking to half the viewport.
      top: '16px',
      left: '16px',
      right: '16px',
      width: 'fit-content',
      margin: '0 auto',
      zIndex: '2147483000',
      display: 'flex',
      alignItems: 'center',
      gap: '18px',
      maxWidth: '720px',
      padding: '16px 16px 16px 22px',
      border: '1px solid rgba(255, 255, 255, 0.12)',
      borderRadius: '12px',
      background: 'rgba(23, 24, 25, 0.94)',
      boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
      color: '#f1f2f3',
      font: "500 15px/1.45 Inter, 'Segoe UI', Arial, sans-serif",
    });
    Object.assign(text.style, { display: 'grid', gap: '5px' });
    Object.assign(heading.style, {
      color: '#dce3ea',
      font: 'inherit',
      fontSize: '18px',
      fontWeight: '650',
    });
    Object.assign(body.style, { color: '#9aa3ad', textWrap: 'pretty' });
    heading.textContent = literal(title);
    // The second sentence starts its own line: the hint reads as one line.
    const [first, ...rest] = literal(detail).split(/(?<=\.) /);

    body.textContent = first;
    if (rest.length) body.append(document.createElement('br'), rest.join(' '));
    if (action) {
      // The link and its full stop stay together on one line.
      const tail = document.createElement('span');

      tail.style.whiteSpace = 'nowrap';
      tail.append(action, '.');
      body.append(' ', tail);
    }
    close.type = 'button';
    close.textContent = '×';
    close.setAttribute('aria-label', literal('Закрыть'));
    Object.assign(close.style, {
      flex: '0 0 auto',
      width: '38px',
      height: '38px',
      border: '0',
      borderRadius: '8px',
      background: 'rgba(255, 255, 255, 0.08)',
      color: '#f1f2f3',
      font: "22px/1 Inter, 'Segoe UI', Arial, sans-serif",
      cursor: 'pointer',
    });
    close.addEventListener('click', () => notice.remove());
    text.append(heading, body);
    if (buttons.length) {
      const row = document.createElement('div');

      Object.assign(row.style, {
        display: 'flex',
        flexWrap: 'wrap',
        gap: '10px',
        marginTop: '8px',
      });
      row.append(...buttons);
      text.append(row);
    }
    notice.append(text, close);
    document.body.append(notice);
    if (hadFocus) close.focus();
  }

  // 'challenge' while Cloudflare's check is shown; 'loading' until the profile
  // shows the owner's nickname (script text, such as the check's own copy of
  // the URL, does not count); 'ready' on the FACEIT site.
  function readPage(nickname) {
    if (CHALLENGE_TITLE.test(document.title) || document.querySelector(CHALLENGE_SELECTOR))
      return 'challenge';
    if (!document.body) return 'loading';
    if (nickname && !document.body.innerText.toLowerCase().includes(nickname.toLowerCase()))
      return 'loading';

    return 'ready';
  }

  async function waitForPage(nickname, until) {
    for (;;) {
      const state = readPage(nickname);

      if (state !== 'loading' || Date.now() >= until) return state;
      await new Promise((resolve) => setTimeout(resolve, PAGE_POLL_MS));
    }
  }

  async function run() {
    const until = Date.now() + PAGE_WAIT_MS;

    // Not even a peek on the check. The extension's features started on its
    // markup, so a profile swapped into this document does not show a try-on:
    // the grant waits for the next document (Cloudflare's own navigation or
    // a reload) within its lifetime.
    if ((await waitForPage('', until)) !== 'ready') return;
    const peeked = await claim('peek');

    if (!peeked) return;
    // The extension's own first-background offer stays silent when it fails.
    const offered = peeked.firstBackground === true;
    const ownNickname = await getOwnNicknameFromFaceitSession();

    if (!ownNickname) {
      await claim('drop');
      if (!offered) showNotice('Примерка недоступна', 'Войдите на FACEIT, чтобы примерить фон.');

      return;
    }
    const pageNickname = getNicknameFromProfileUrl(location.pathname) || '';

    if (pageNickname.toLowerCase() !== ownNickname.toLowerCase()) {
      // The offer belongs to the profile the connection opened; another FACEIT
      // site account, or a later visit elsewhere in this tab, is not led away.
      if (offered) {
        await claim('drop');

        return;
      }
      const language =
        location.pathname.match(/^\/([a-z]{2}(?:-[a-z]{2,4})?)(?:\/|$)/i)?.[1] || 'ru';

      location.replace(`/${language}/players/${encodeURIComponent(ownNickname)}`);

      return;
    }
    const page = await waitForPage(ownNickname, until);

    // A check shown again keeps the grant for the document that follows it.
    if (page === 'challenge') return;
    if (page !== 'ready') {
      await claim('drop');
      if (!offered) showNotice('Примерка недоступна', 'Не удалось загрузить фон для примерки.');

      return;
    }
    // The viewer left the profile while it loaded: do not pull them back later.
    if (
      (getNicknameFromProfileUrl(location.pathname) || '').toLowerCase() !==
      ownNickname.toLowerCase()
    ) {
      await claim('drop');

      return;
    }
    const grant = await claim('take');
    const canApply =
      isConnectedAs(grant, ownNickname) && grant.canApply === true && grant.connectedNickname;

    // An offer that cannot be kept from the notice is not shown at all.
    if (offered && !canApply) return;
    const feature = faceitAbsoluteNamespace.profileBackgroundFeature;
    let outcome = 'invalid';

    if (grant?.ownImageDataUrl) {
      outcome = feature?.startProfileTryOnImage?.(ownNickname, grant.ownImageDataUrl) || 'invalid';
    } else if (grant?.customization) {
      outcome = feature?.startProfileTryOn?.(ownNickname, grant.customization) || 'invalid';
    }

    if (offered) {
      if (outcome === 'started') showFirstBackgroundNotice();
    } else if (outcome === 'started' && isConnectedAs(grant, ownNickname)) {
      // A library item is applied from here; the own photo is set in the popup.
      showNotice(
        'Примерка FACEIT Absolute',
        'Фон сбросится при обновлении страницы. Чтобы этого не произошло, пожалуйста,',
        canApply ? createApplyButton('установите его') : createCustomizationButton('установите его')
      );
    } else if (outcome === 'started') {
      showNotice(
        'Примерка FACEIT Absolute',
        'Видите только вы. Чтобы сохранить фон,',
        createCustomizationButton('подключите FACEIT в расширении')
      );
    } else if (outcome === 'disabled') {
      showNotice('Примерка недоступна', 'Включите FACEIT Absolute, чтобы примерить фон.');
    } else {
      showNotice('Примерка недоступна', 'Не удалось загрузить фон для примерки.');
    }
  }

  void run();
})();
