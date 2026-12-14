(() => {
  // «Попробуй без подключения»: pick a public preset or the viewer's own photo
  // and let the worker open the viewer's FACEIT profile with it. Nothing is
  // saved on the server; see profile-try-on.js.
  const tryOn = globalThis.FES_PROFILE_TRY_ON_PRESETS;
  const presets = tryOn?.presets || [];
  const group = document.querySelector('#profileTryOnPresets');
  const button = /** @type {HTMLButtonElement | null} */ (
    document.querySelector('#profileTryOnStart')
  );
  const hint = document.querySelector('#profileTryOnStatus');
  const disabledHint = document.querySelector('#profileTryOnDisabled');
  const error = document.querySelector('#profileTryOnError');
  const own = document.querySelector('#profileTryOnOwn');
  const upload = /** @type {HTMLButtonElement | null} */ (
    document.querySelector('#profileTryOnUpload')
  );
  const ownOption = document.querySelector('#profileTryOnOwnOption');
  const ownInput = /** @type {HTMLInputElement | null} */ (ownOption?.querySelector('input'));
  const ownImage = /** @type {HTMLImageElement | null} */ (
    document.querySelector('#profileTryOnOwnImage')
  );
  const ownActions = document.querySelector('#profileTryOnOwnActions');
  const replace = document.querySelector('#profileTryOnReplace');
  const remove = document.querySelector('#profileTryOnDelete');
  const file = /** @type {HTMLInputElement | null} */ (document.querySelector('#profileTryOnFile'));
  const uploadError = document.querySelector('#profileTryOnUploadError');

  if (
    !group ||
    !button ||
    !hint ||
    !disabledHint ||
    !error ||
    !own ||
    !upload ||
    !ownOption ||
    !ownInput ||
    !ownImage ||
    !ownActions ||
    !replace ||
    !remove ||
    !file ||
    !uploadError ||
    presets.length === 0
  )
    return;

  const OWN_IMAGE_MAX_SIDE = 1920;
  const OWN_IMAGE_MAX_INPUT_BYTES = 25 * 1024 * 1024;
  // Decoded RGBA stays under ~160 MB: a tiny PNG can declare huge dimensions.
  const OWN_IMAGE_MAX_PIXELS = 40_000_000;
  const literal = (value) => globalThis.FES_POPUP_I18N?.literal?.(value) || value;

  const posterImages = [];

  presets.forEach((preset, index) => {
    const label = document.createElement('label');
    const input = document.createElement('input');
    const number = document.createElement('span');
    const image = document.createElement('img');

    input.type = 'radio';
    input.name = 'profileTryOnPreset';
    input.value = preset.id;
    input.checked = index === 0;
    // The static «Фон» label is localized by the popup i18n; the digit needs none.
    number.id = `profileTryOnPreset${index + 1}`;
    number.className = 'visually-hidden';
    number.textContent = String(index + 1);
    input.setAttribute('aria-labelledby', `profileTryOnPresetName ${number.id}`);
    image.alt = '';
    image.width = 480;
    image.height = 270;
    image.decoding = 'async';
    posterImages.push([image, preset.poster]);
    label.append(input, image, number);
    group.insertBefore(label, own);
  });

  // Chrome shows the action popup only after its load event; a stalled poster
  // request (API unreachable) would keep the popup from opening at all. Also skip
  // fetching posters while the Customization tab is inactive.
  const panel = group.closest('[data-panel]');
  let postersScheduled = false;
  const loadPosters = () => {
    for (const [image, src] of posterImages) image.src = src;
  };
  const schedulePosters = () => {
    if (postersScheduled) return;
    postersScheduled = true;
    if (document.readyState === 'complete') loadPosters();
    else addEventListener('load', loadPosters, { once: true });
  };

  if (!panel || panel.classList.contains('is-active')) {
    schedulePosters();
  } else {
    const panelObserver = new MutationObserver(() => {
      if (!panel.classList.contains('is-active')) return;
      panelObserver.disconnect();
      schedulePosters();
    });

    panelObserver.observe(panel, { attributes: true, attributeFilter: ['class'] });
  }

  let extensionEnabled = true;
  let starting = false;
  let saving = false;
  const render = () => {
    button.disabled = starting || saving || !extensionEnabled;
    hint.hidden = !extensionEnabled;
    disabledHint.hidden = extensionEnabled;
  };

  const showOwnImage = (dataUrl) => {
    const present = tryOn.isOwnImage(dataUrl);

    if (present) ownImage.src = dataUrl;
    else ownImage.removeAttribute('src');
    upload.hidden = present;
    ownOption.hidden = !present;
    ownActions.hidden = !present;
    if (!present && ownInput.checked) {
      /** @type {HTMLInputElement | null} */ (group.querySelector('input')).checked = true;
    }
  };

  const showUploadError = (message) => {
    uploadError.textContent = message ? literal(message) : '';
    uploadError.hidden = !message;
  };

  /**
   * Downscale to at most 1920 px and re-encode as JPEG: storage.local is small,
   * and re-encoding drops metadata (EXIF location) from the stored copy.
   *
   * @param {File} source Image picked by the viewer.
   * @returns {Promise<string>} JPEG data URL accepted by isOwnImage.
   */
  async function encodeOwnImage(source) {
    if (!/^image\/(?:png|jpeg|webp)$/.test(source.type)) throw new Error('type');
    if (source.size > OWN_IMAGE_MAX_INPUT_BYTES) throw new Error('size');
    const url = URL.createObjectURL(source);
    const image = new Image();

    try {
      // Loading reads the header; pixels decode only when drawn below.
      image.src = url;
      await image.decode();
    } finally {
      URL.revokeObjectURL(url);
    }
    const { naturalWidth: width, naturalHeight: height } = image;

    if (!width || !height || width * height > OWN_IMAGE_MAX_PIXELS) throw new Error('size');
    const scale = Math.min(1, OWN_IMAGE_MAX_SIDE / Math.max(width, height));
    const canvas = document.createElement('canvas');

    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d');

    context.fillStyle = '#0f1011';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.86, 0.72, 0.6]) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);

      if (tryOn.isOwnImage(dataUrl)) return dataUrl;
    }
    throw new Error('size');
  }

  chrome.storage.local.get(['extensionEnabled', tryOn.OWN_IMAGE_STORAGE_KEY], (stored) => {
    extensionEnabled = stored?.extensionEnabled !== false;
    showOwnImage(stored?.[tryOn.OWN_IMAGE_STORAGE_KEY]);
    render();
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes[tryOn.OWN_IMAGE_STORAGE_KEY]) {
      showOwnImage(changes[tryOn.OWN_IMAGE_STORAGE_KEY].newValue);
    }
    if (!changes.extensionEnabled) return;
    extensionEnabled = changes.extensionEnabled.newValue !== false;
    render();
  });

  upload.addEventListener('click', () => file.click());
  replace.addEventListener('click', () => file.click());
  remove.addEventListener('click', async () => {
    showUploadError('');
    try {
      await chrome.storage.local.remove(tryOn.OWN_IMAGE_STORAGE_KEY);
      showOwnImage('');
      // The focused button is gone: keep keyboard focus on the same tile.
      upload.focus();
    } catch {
      showUploadError('Не удалось удалить фото.');
    }
  });
  file.addEventListener('change', async () => {
    const source = file.files?.[0];

    file.value = '';
    if (!source || saving) return;
    saving = true;
    showUploadError('');
    render();
    try {
      const dataUrl = await encodeOwnImage(source);

      await chrome.storage.local.set({ [tryOn.OWN_IMAGE_STORAGE_KEY]: dataUrl });
      showOwnImage(dataUrl);
      ownInput.checked = true;
      ownInput.focus();
    } catch (failure) {
      showUploadError(
        failure?.message === 'type'
          ? 'Выберите изображение PNG, JPEG или WebP.'
          : 'Не удалось сохранить фото. Выберите другое изображение.'
      );
    } finally {
      saving = false;
      render();
    }
  });

  button.addEventListener('click', () => {
    const selected = /** @type {HTMLInputElement | null} */ (group.querySelector('input:checked'))
      ?.value;

    if (!selected || !extensionEnabled) return;
    starting = true;
    error.hidden = true;
    render();
    chrome.runtime.sendMessage(
      selected === 'own'
        ? { type: 'fesProfileTryOnStart', ownImage: true }
        : { type: 'fesProfileTryOnStart', libraryItemId: selected },
      (response) => {
        starting = false;
        error.hidden = !chrome.runtime.lastError && response?.ok === true;
        render();
      }
    );
  });
})();
