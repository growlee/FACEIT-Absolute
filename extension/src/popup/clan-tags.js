(() => {
  const api = globalThis.browser || globalThis.chrome;
  const form = document.querySelector('#clanTagForm');

  if (!form) return;
  const editor = document.querySelector('#clanTagEditor');
  const section = document.querySelector('#customizationClanTags');
  const visibility = document.querySelector('#clanTagVisibilityScope');
  const visibilityKey = 'clanTagVisibilityScope';
  let visibilityChanged = false;
  const placement = document.querySelector('#clanTagPlacement');
  const avatarPosition = document.querySelector('#clanTagAvatarPosition');
  const avatarPositionRow = document.querySelector('#clanTagAvatarPositionRow');
  const placementKey = 'clanTagPlacement';
  const positionKey = 'clanTagAvatarPosition';
  const fontSize = document.querySelector('#clanTagFontSize');
  const fontSizeKey = 'clanTagFontSize';
  let fontSizeTimer;
  const normalizeFontSize = globalThis.FES_CLAN_TAGS.normalizeFontSize;
  const normalizePosition = (value) =>
    Number.isFinite(value) && value >= 0 && value <= 100 ? Math.round(value) : 100;
  let viewerWrites = 0;
  let viewerReadVersion = 0;
  let positionTimer;

  const showPlacement = (value) => {
    placement.value = value === 'below-avatar' ? 'below-avatar' : 'avatar';
    avatarPositionRow.hidden = placement.value !== 'avatar';
  };
  const readViewerSettings = () => {
    if (viewerWrites) return;
    const version = ++viewerReadVersion;

    api.storage.local.get(
      { [placementKey]: 'avatar', [positionKey]: 100, [fontSizeKey]: 100 },
      (data) => {
        if (api.runtime.lastError || viewerWrites || version !== viewerReadVersion) return;
        showPlacement(data[placementKey]);
        if (positionTimer === undefined)
          avatarPosition.value = String(normalizePosition(data[positionKey]));
        if (fontSize && fontSizeTimer === undefined) {
          fontSize.value = String(normalizeFontSize(data[fontSizeKey]));
          fontSize.disabled = false;
        }
        placement.disabled = false;
        avatarPosition.disabled = false;
      }
    );
  };
  const writeViewerSetting = (key, value) => {
    viewerWrites++;
    api.storage.local.set({ [key]: value }, () => {
      // An onChanged payload can belong to an older local write.
      viewerWrites--;
      readViewerSettings();
    });
  };
  const savePosition = () => {
    if (positionTimer === undefined) return;
    clearTimeout(positionTimer);
    positionTimer = undefined;
    writeViewerSetting(positionKey, Number(avatarPosition.value));
  };

  const saveFontSize = () => {
    if (fontSizeTimer === undefined) return;
    clearTimeout(fontSizeTimer);
    fontSizeTimer = undefined;
    writeViewerSetting(fontSizeKey, normalizeFontSize(Number(fontSize.value)));
  };

  if (fontSize) {
    fontSize.addEventListener('input', () => {
      if (fontSizeTimer === undefined) fontSizeTimer = setTimeout(saveFontSize, 80);
    });
    fontSize.addEventListener('change', saveFontSize);
    globalThis.addEventListener('pagehide', saveFontSize);
  }
  if (editor && section) {
    editor.append(form);
    section.hidden = false;
  }
  if (visibility) {
    api.storage.local.get({ [visibilityKey]: 'all' }, (data) => {
      if (api.runtime.lastError) return;
      if (!visibilityChanged) visibility.value = data[visibilityKey] === 'own' ? 'own' : 'all';
      visibility.disabled = false;
    });
    visibility.addEventListener('change', () => {
      visibilityChanged = true;
      api.storage.local.set({ [visibilityKey]: visibility.value === 'own' ? 'own' : 'all' });
    });
  }
  if (placement && avatarPosition && avatarPositionRow) {
    readViewerSettings();
    placement.addEventListener('change', () => {
      savePosition();
      showPlacement(placement.value);
      writeViewerSetting(placementKey, placement.value);
    });
    avatarPosition.addEventListener('input', () => {
      if (positionTimer === undefined) positionTimer = setTimeout(savePosition, 80);
    });
    avatarPosition.addEventListener('change', savePosition);
    globalThis.addEventListener('pagehide', savePosition);
  }
  const text = document.querySelector('#clanTagText');
  const color = document.querySelector('#clanTagColor');
  const status = document.querySelector('#clanTagStatus');
  const reset = document.querySelector('#clanTagColorReset');
  const shareActions = document.querySelector('#clanTagShareActions');
  const shareButton = document.querySelector('#clanTagShareButton');

  function syncShareVisibility(value) {
    if (shareActions) shareActions.hidden = !String(value || '').trim();
    globalThis.FES_STYLE_SHARE_SYNC?.();
  }
  const controls = [...form.querySelectorAll('input,button')];
  let playerId = '';
  let generation = 0;
  let requested = null;
  let sequence = 0;
  let ready = false;
  let textTimer;
  let composing = false;
  const cancelTextSave = () => {
    clearTimeout(textTimer);
    textTimer = undefined;
  };
  const same = (a, b) => a?.text === b?.text && a?.color === b?.color;
  const draft = () => globalThis.FES_CLAN_TAGS.normalize({ text: text.value, color: color.value });
  const lock = (value) =>
    controls.forEach((control) => {
      control.disabled = value;
    });
  const literal = (value) => globalThis.FES_POPUP_I18N?.literal(value) || value;
  let statusMessage = '';
  let statusNeedsCheck = false;
  const renderStatus = () => {
    const request = /^Не удалось выполнить запрос \((\d{3})\)\.$/.exec(statusMessage);
    const message = request
      ? literal('Не удалось выполнить запрос ({status}).').replace('{status}', request[1])
      : literal(statusMessage);

    status.textContent = [
      message,
      statusNeedsCheck ? literal('Откройте настройки заново для проверки.') : '',
    ]
      .filter(Boolean)
      .join(' ');
    status.hidden = !statusMessage;
  };
  const announce = (message, needsCheck = false) => {
    statusMessage = message;
    statusNeedsCheck = needsCheck;
    renderStatus();
  };
  const errorMessage = (error, fallback) => {
    const message = error?.message || '';

    return globalThis.FES_POPUP_I18N?.has(message) ||
      /^Не удалось выполнить запрос \(\d{3}\)\.$/.test(message)
      ? message
      : fallback;
  };

  globalThis.FES_EXTENSION_LANGUAGE?.subscribe(renderStatus);
  globalThis.FES_EXTENSION_LANGUAGE?.ready.then(renderStatus);

  /**
   * Send one existing clan-tag request without retrying uncertain results.
   *
   * @param {object} message Existing worker message.
   * @returns {Promise<object>} Confirmed worker response.
   */
  function send(message) {
    return new Promise((resolve, reject) => {
      api.runtime.sendMessage(message, (response) => {
        if (api.runtime.lastError) {
          reject(
            new Error('Связь с расширением прервана. Откройте настройки заново для проверки.')
          );

          return;
        }
        if (!response?.ok) {
          reject(new Error(response?.error || 'Ошибка сохранения'));

          return;
        }
        resolve(response.data);
      });
    });
  }

  /** Hydrate the current account before enabling any writes. */
  async function load() {
    cancelTextSave();
    composing = false;
    const current = ++generation;

    playerId = '';
    requested = null;
    ready = false;
    form.removeAttribute('aria-busy');
    lock(true);
    syncShareVisibility('');
    announce('Загрузка клантега…');
    try {
      const data = await send({ type: 'fesClanTagOwn' });

      if (current !== generation) return;
      playerId = data.player_id;
      requested = data.tag;
      text.value = data.tag.text;
      color.value = data.tag.color;
      ready = true;
      announce('');
      lock(false);
      syncShareVisibility(data.tag.text);
    } catch (error) {
      if (current === generation) announce(errorMessage(error, 'Не удалось загрузить клантег.'));
    }
  }

  /** Commit a completed edit; the worker owns requests after the popup closes. */
  async function save() {
    cancelTextSave();
    if (!ready || composing) return;
    const tag = draft();

    if (!tag) {
      announce('До 24 символов, без управляющих знаков.');

      return;
    }
    if (same(tag, requested)) return;
    requested = tag;
    const current = generation;
    const requestSequence = ++sequence;

    form.setAttribute('aria-busy', 'true');
    announce('Сохранение…');
    try {
      const data = await send({ type: 'fesClanTagSave', playerId, tag });

      if (current !== generation || requestSequence !== sequence) return;
      // A response must not overwrite text entered while the request was pending.
      if (same(draft(), tag)) {
        text.value = data.tag.text;
        // Leave an open native picker alone when the confirmed color already matches.
        if (color.value.toUpperCase() !== data.tag.color.toUpperCase())
          color.value = data.tag.color;
      }
      form.removeAttribute('aria-busy');
      announce(draft() ? '' : 'До 24 символов, без управляющих знаков.');
      syncShareVisibility(data.tag.text);
    } catch (error) {
      if (current !== generation) return;
      ready = false;
      cancelTextSave();
      form.removeAttribute('aria-busy');
      lock(true);
      const message = errorMessage(error, 'Не удалось сохранить клантег.');

      announce(message, !/Откройте настройки/.test(message));
    }
  }

  if (shareButton) {
    shareButton.addEventListener('click', async () => {
      const textToShare =
        globalThis.FES_STYLE_SHARE_BUILD_TEXT?.() ||
        'https://faceit.eelworg.ru/profile-library/?ref=profile_share';

      try {
        await navigator.clipboard.writeText(textToShare);
        announce('Ссылка и текст для лобби скопированы');
      } catch {
        announce('Не удалось скопировать ссылку');
      }
    });
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    save();
  });
  text.addEventListener('input', (event) => {
    cancelTextSave();
    if (ready && !event.isComposing && !composing) textTimer = setTimeout(save, 800);
  });
  text.addEventListener('compositionstart', () => {
    composing = true;
    cancelTextSave();
  });
  text.addEventListener('compositionend', () => {
    composing = false;
    if (ready) {
      cancelTextSave();
      textTimer = setTimeout(save, 800);
    }
  });
  text.addEventListener('change', save);
  globalThis.addEventListener('pagehide', save);
  color.addEventListener('input', save);
  color.addEventListener('change', save);
  reset.addEventListener('click', () => {
    if (!ready) return;
    color.value = '#ff5500';
    save();
  });
  api.storage.onChanged.addListener((changes, area) => {
    if (
      area === 'local' &&
      (changes[placementKey] || changes[positionKey] || changes[fontSizeKey]) &&
      placement &&
      avatarPosition &&
      avatarPositionRow
    )
      readViewerSettings();
    if (area === 'local' && changes[visibilityKey] && visibility) {
      visibilityChanged = true;
      visibility.value = changes[visibilityKey].newValue === 'own' ? 'own' : 'all';
    }
    if (area === 'local' && (changes.faceitAuthFaceitPlayerId || changes.faceitAuthStatus))
      void load();
  });
  void load();
})();
