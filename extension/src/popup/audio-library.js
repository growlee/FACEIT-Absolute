(() => {
  const $ = (id) => document.getElementById(id);

  // A popup document loaded without this section skips only the audio library.
  if (
    [
      'fesAudioSection',
      'fesAudioPreview',
      'fesAudioAutoplay',
      'fesAudioAutoSendTeam',
      'fesAudioAutoSendAll',
      'fesAudioStatus',
      'fesAudioImport',
      'fesAudioFile',
      'fesAudioSelected',
      'fesAudioCurrent',
      'fesAudioItems',
    ].some((id) => !$(id))
  )
    return;
  const ui = globalThis.FES_POPUP_I18N;
  const language = globalThis.FES_EXTENSION_LANGUAGE;
  const section = $('fesAudioSection');
  const preview = $('fesAudioPreview');
  const settings = {
    autoplay: { input: $('fesAudioAutoplay'), storageKey: 'fesAudioAutoplay', defaultValue: true },
    autoSendTeam: {
      input: $('fesAudioAutoSendTeam'),
      storageKey: 'fesAudioAutoSendTeam',
      defaultValue: false,
    },
    autoSendAll: {
      input: $('fesAudioAutoSendAll'),
      storageKey: 'fesAudioAutoSendAll',
      defaultValue: false,
    },
  };
  const waveformWidth = 168;

  preview.controls = false;

  let state = { items: [], selectedId: null };
  let busy = false;
  let requestId = 0;
  let previewUrl = null;
  let previewId = null;
  let previewLoadingId = null;
  let previewRequestId = 0;
  let errorKey = null;

  const errors = {
    audio_too_large: 'Файл превышает 1 МиБ.',
    audio_source_too_large: 'Файл превышает 1 МиБ.',
    audio_too_long: 'Звук длиннее 30 секунд.',
    audio_invalid: 'Не удалось прочитать аудиофайл.',
    audio_unsupported: 'Аудиоформат не поддерживается.',
    audio_capacity: 'Звук не помещается в карточку.',
    audio_compression_unavailable: 'Браузер не поддерживает сжатие аудио для этой карточки.',
    audio_compression_failed: 'Не удалось сжать аудио. Выберите другой файл.',
    audio_compression_too_large: 'Сжатый звук не помещается в карточку. Выберите другой файл.',
    audio_unavailable: 'Библиотека звуков недоступна.',
    storage_failed: 'Не удалось сохранить звук.',
    invalid_request: 'Некорректный запрос.',
    audio_auth_required: 'Подключите FACEIT в расширении, чтобы отправить звук.',
    audio_submission_failed: 'Не удалось отправить заявку.',
    audio_submission_unknown:
      'Сервер не подтвердил заявку. Проверьте библиотеку перед повторной отправкой.',
  };

  /**
   * Send one library operation and accept only confirmed success.
   *
   * @param {string} op Library operation.
   * @param {object} values Operation arguments.
   * @returns {Promise<any>} Confirmed response.
   */
  function rpc(op, values = {}) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({ type: 'fesAudioLibrary', op, ...values }, (response) => {
        if (chrome.runtime.lastError || !response?.ok) {
          reject(new Error(response?.error || 'audio_unavailable'));
        } else resolve(response);
      });
    });
  }
  /**
   * Show a localized operation error.
   *
   * @param {Error} error Operation error.
   */
  function showError(error) {
    errorKey = errors[error?.message] || errors.audio_unavailable;
    $('fesAudioStatus').textContent = ui.literal(errorKey);
  }
  /** Release the local preview and its object URL. */
  function stopPreview() {
    previewRequestId += 1;
    preview.pause();
    preview.removeAttribute('src');
    preview.load();
    preview.hidden = true;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = null;
    previewId = null;
    previewLoadingId = null;
  }
  /**
   * Format sound duration as minutes and seconds.
   *
   * @param {number} seconds Sound duration.
   * @returns {string} Display duration.
   */
  function duration(seconds) {
    const value = Math.max(0, Number(seconds) || 0);

    return `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, '0')}`;
  }
  /**
   * Create an accessible action button.
   *
   * @param {string} label Label key.
   * @param {Function} action Action handler.
   * @returns {HTMLButtonElement} Action button.
   */
  function button(label, action) {
    const node = document.createElement('button');

    node.type = 'button';
    node.textContent = ui.literal(label);
    node.disabled = busy || previewLoadingId !== null;
    node.setAttribute('aria-label', ui.literal(label));
    node.title = ui.literal(label);
    node.addEventListener('click', action);

    return node;
  }
  /**
   * Create a decorative action icon.
   *
   * @param {string} path SVG path.
   * @returns {SVGElement} Decorative glyph.
   */
  function icon(path) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const shape = document.createElementNS('http://www.w3.org/2000/svg', 'path');

    node.setAttribute('viewBox', '0 0 24 24');
    node.setAttribute('aria-hidden', 'true');
    shape.setAttribute('d', path);
    node.append(shape);

    return node;
  }
  /** Update the highlighted portion of the active waveform from the media clock. */
  function updatePreviewProgress() {
    const clip = section.querySelector(
      '.audio-item[data-playing="true"] .audio-item__waveform rect'
    );

    if (!clip) return;
    const { currentTime, duration: mediaDuration } = preview;
    const progress =
      Number.isFinite(currentTime) && Number.isFinite(mediaDuration) && mediaDuration > 0
        ? Math.max(0, Math.min(1, currentTime / mediaDuration))
        : 0;

    clip.setAttribute('width', String(progress * waveformWidth));
  }
  /** Display settings confirmed by local storage. */
  function renderSettings() {
    for (const { input, value, defaultValue } of Object.values(settings)) {
      input.checked = value ?? defaultValue;
      input.disabled = value === undefined || busy || previewLoadingId !== null;
    }
  }
  /** Refresh localized labels while preserving controls. */
  function render() {
    renderSettings();
    $('fesAudioImport').disabled = busy || previewLoadingId !== null;
    $('fesAudioSelected').textContent = state.items.some((item) => item.id === state.selectedId)
      ? ''
      : ui.literal('Звук не выбран');
    const rows = state.items.slice(0, 5).map((item, index) => {
      const row = document.createElement('div');

      row.className = 'audio-item';
      row.dataset.selected = String(item.id === state.selectedId);
      row.dataset.playing = String(item.id === previewId && previewLoadingId === null);
      row.dataset.loading = String(item.id === previewLoadingId);
      const header = document.createElement('div');

      header.className = 'audio-item__header';
      const name = document.createElement('span');

      name.className = 'audio-item__name';
      // A sound name is the user's text, never a label to translate.
      name.dataset.fesUserContent = '';
      name.textContent = item.name;
      const time = document.createElement('span');

      time.className = 'audio-item__duration';
      time.textContent = duration(item.duration);
      header.append(name, time);
      const player = document.createElement('div');

      player.className = 'audio-item__preview';
      const playing = item.id === previewId;
      const listen = button(playing ? 'Остановить' : 'Слушать', () => play(item.id));

      listen.className = 'audio-item__play';
      listen.setAttribute('aria-pressed', String(playing));
      listen.replaceChildren(icon(playing ? 'M6 6h12v12H6Z' : 'm8 4 12 8-12 8Z'));
      // A decorative motif with a highlight clipped to the elapsed playback.
      const waveform = icon(
        Array.from({ length: 28 }, (_, barIndex) => {
          const height = [6, 12, 22, 28, 14, 8, 12][barIndex % 7];

          return `M${barIndex * 6 + 3} ${(32 - height) / 2}v${height}`;
        }).join(' ')
      );
      const base = waveform.firstElementChild;
      const highlight = base.cloneNode();
      const clipPath = document.createElementNS(waveform.namespaceURI, 'clipPath');
      const clip = document.createElementNS(waveform.namespaceURI, 'rect');
      const clipId = `fesAudioWaveformClip${index}`;

      waveform.setAttribute('class', 'audio-item__waveform');
      waveform.setAttribute('viewBox', `0 0 ${waveformWidth} 32`);
      waveform.setAttribute('preserveAspectRatio', 'none');
      base.setAttribute('class', 'audio-item__waveform-base');
      clipPath.setAttribute('id', clipId);
      clip.setAttribute('width', '0');
      clip.setAttribute('height', '32');
      clipPath.append(clip);
      highlight.setAttribute('clip-path', `url(#${clipId})`);
      waveform.append(clipPath, highlight);
      player.append(listen, waveform);
      const actions = document.createElement('div');

      actions.className = 'audio-item__actions';
      const selected = item.id === state.selectedId;
      const select = button(selected ? 'Выбран' : 'Выбрать', () =>
        mutate('select', { id: item.id })
      );

      select.className = 'audio-item__select';
      select.disabled = selected || select.disabled;
      select.prepend(icon(selected ? 'm5 12 4 4L19 6' : 'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z'));
      const remove = button('Удалить', () => mutate('delete', { id: item.id }));

      remove.className = 'audio-item__delete';
      remove.setAttribute('aria-label', ui.literal('Удалить'));
      remove.title = ui.literal('Удалить');
      remove.replaceChildren(icon('M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7'));
      const submit = button('В библиотеку', () => submitSound(item.id));

      submit.className = 'audio-item__submit';
      submit.prepend(icon('M4 5v14M8 7v12M12 5v14m4-13 4 13'));
      actions.append(select, submit, remove);
      row.append(header, player, actions);

      return row;
    });

    $('fesAudioCurrent').replaceChildren(...rows.filter((row) => row.dataset.selected === 'true'));
    $('fesAudioItems').replaceChildren(...rows.filter((row) => row.dataset.selected !== 'true'));
    updatePreviewProgress();
    $('fesAudioStatus').textContent = errorKey ? ui.literal(errorKey) : '';
  }
  /** Read the latest confirmed library metadata. */
  async function refresh() {
    const current = ++requestId;

    try {
      const response = await rpc('list');

      if (current !== requestId) return;
      if (!Array.isArray(response.items)) throw new Error('audio_unavailable');
      state = {
        items: response.items,
        selectedId: response.selectedId,
      };
      const activePreviewId = previewLoadingId || previewId;

      if (activePreviewId && !state.items.some((item) => item.id === activePreviewId))
        stopPreview();
      render();
    } catch (error) {
      if (current === requestId) showError(error);
    }
  }
  /**
   * Serialize a mutation and update the affected controls after confirmation.
   *
   * @param {string} op Library operation.
   * @param {object} values Operation arguments.
   */
  async function mutate(op, values) {
    if (busy || previewLoadingId !== null) return;
    const settingKey = op === 'settings' ? Object.keys(values)[0] : null;
    const setting = settings[settingKey];
    const lastChange = setting?.lastChange;

    busy = true;
    errorKey = null;
    render();
    try {
      const response = await rpc(op, values);

      if (setting) {
        if (typeof response[settingKey] !== 'boolean') throw new Error('storage_failed');
        // A storage notification may already have applied a newer write.
        if (setting.lastChange === lastChange) setting.value = response[settingKey];
      } else await refresh();
    } catch (error) {
      showError(error);
    } finally {
      busy = false;
      render();
    }
  }
  /**
   * Submit by local ID and show only the server-confirmed moderation outcome.
   *
   * @param {string} id Local sound identifier.
   */
  async function submitSound(id) {
    if (busy || previewLoadingId !== null) return;
    busy = true;
    errorKey = null;
    render();
    try {
      const response = await rpc('submit', { id });
      const status = response.item?.status;

      if (
        !['pending', 'published', 'rejected'].includes(status) ||
        typeof response.duplicate !== 'boolean'
      )
        throw new Error('audio_submission_unknown');
      if (status === 'rejected') errorKey = 'Этот звук отклонён модератором.';
      else if (response.duplicate)
        errorKey =
          status === 'published'
            ? 'Этот звук уже есть в библиотеке.'
            : 'Заявка на этот звук уже ожидает проверки.';
      else errorKey = status === 'published' ? 'Звук добавлен в библиотеку' : 'Заявка отправлена';
    } catch (error) {
      showError(error);
    } finally {
      busy = false;
      render();
    }
  }
  /**
   * Preview locally stored audio without sending it.
   *
   * @param {string} id Local sound identifier.
   */
  async function play(id) {
    if (busy || previewLoadingId !== null) return;
    if (previewId === id) {
      stopPreview();
      render();

      return;
    }
    stopPreview();
    const current = previewRequestId;

    previewLoadingId = id;
    errorKey = null;
    render();
    try {
      const { item } = await rpc('get', { id });

      if (current !== previewRequestId) return;
      if (!item || item.id !== id || typeof item.bytesBase64 !== 'string')
        throw new Error('audio_unavailable');
      const bytes = Uint8Array.from(atob(item.bytesBase64), (value) => value.charCodeAt(0));

      previewUrl = URL.createObjectURL(new Blob([bytes], { type: item.mime }));
      previewId = id;
      preview.src = previewUrl;
      await preview.play();
    } catch (error) {
      if (current === previewRequestId) {
        stopPreview();
        showError(error);
        render();
      }
    } finally {
      if (current === previewRequestId) {
        previewLoadingId = null;
        render();
      }
    }
  }
  preview.addEventListener('timeupdate', updatePreviewProgress);
  preview.addEventListener('durationchange', updatePreviewProgress);
  preview.addEventListener('ended', () => {
    stopPreview();
    render();
  });
  preview.addEventListener('error', () => {
    if (!previewId) return;
    stopPreview();
    showError(new Error('audio_unavailable'));
    render();
  });
  $('fesAudioImport').addEventListener('click', () => $('fesAudioFile').click());
  $('fesAudioFile').addEventListener('change', async (event) => {
    const file = event.target.files?.[0];

    event.target.value = '';
    if (!file || busy || previewLoadingId !== null) return;
    if (file.size > 1048576) {
      showError(new Error('audio_too_large'));

      return;
    }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = '';

      for (let offset = 0; offset < bytes.length; offset += 8192) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
      }
      await mutate('import', { bytesBase64: btoa(binary), name: file.name, mime: file.type });
    } catch (error) {
      showError(error);
    }
  });
  for (const [key, setting] of Object.entries(settings)) {
    const { input } = setting;

    input.addEventListener('change', () => {
      const next = input.checked;

      input.checked = setting.value ?? setting.defaultValue;
      if (!input.disabled) mutate('settings', { [key]: next });
    });
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    for (const setting of Object.values(settings)) {
      const change = changes[setting.storageKey];

      if (!change) continue;
      setting.lastChange = change;
      setting.value = typeof change.newValue === 'boolean' ? change.newValue : setting.defaultValue;
    }
    renderSettings();
    if (changes.fesAudioLibraryRevision) refresh();
    if (changes.fesAudioPopupFocus?.newValue) focusAudio();
  });
  /** Open Sounds and focus the audio section. */
  function focusAudio() {
    document.querySelector('[data-tab="audio"]').click();
    section.scrollIntoView({ block: 'start' });
    section.focus({ preventScroll: true });
    chrome.storage.local.remove('fesAudioPopupFocus');
  }
  renderSettings();
  chrome.storage.local.get(
    ['fesAudioPopupFocus', ...Object.values(settings).map((setting) => setting.storageKey)],
    (data) => {
      if (chrome.runtime.lastError) return;
      for (const setting of Object.values(settings)) {
        const value = data[setting.storageKey];

        setting.value ??= typeof value === 'boolean' ? value : setting.defaultValue;
      }
      renderSettings();
      if (data.fesAudioPopupFocus) focusAudio();
    }
  );
  language.subscribe(render);
  language.ready.then(refresh);
  window.addEventListener('pagehide', stopPreview);
})();
