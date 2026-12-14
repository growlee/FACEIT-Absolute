// One local image per lobby item (team chat, all chat, each map position): an
// attach icon in the item's field and a small preview once an image is set.
(() => {
  const $ = (id) => document.getElementById(id);
  const ui = globalThis.FES_POPUP_I18N;
  const fileInput = /** @type {HTMLInputElement|null} */ ($('fesChatImagesFile'));
  const status = $('fesChatImagesStatus');
  const mapRoot = $('mapChatSettings');
  const SVG = 'http://www.w3.org/2000/svg';
  const MAX_SOURCE_BYTES = 20 * 1024 * 1024;
  const MAX_PNG_BYTES = 2_900_000;
  const MAX_SIDE = 1280;

  const errors = {
    image_too_large: 'Картинка слишком большая.',
    image_invalid: 'Не удалось прочитать картинку.',
    image_missing: 'Картинка уже удалена.',
    storage_failed: 'Не удалось сохранить картинку.',
    image_unavailable: 'Картинки недоступны.',
  };

  /** @type {Map<string, {slot: string, name: string, sha256: string, previewBase64: string}>} */
  let images = new Map();
  /** @type {Map<string, string>} */
  const previews = new Map();
  let targetSlot = '';
  let busy = false;

  if (!fileInput || !status) return;

  /**
   * Send one image operation and accept only confirmed success.
   *
   * @param {string} op Operation.
   * @param {object} values Operation arguments.
   * @returns {Promise<any>} Confirmed response.
   */
  function rpc(op, values = {}) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({ type: 'fesChatImages', op, ...values }, (response) => {
        if (chrome.runtime.lastError || !response?.ok)
          reject(new Error(response?.error || 'image_unavailable'));
        else resolve(response);
      });
    });
  }

  /**
   * Show a localized status line.
   *
   * @param {string} text Russian source text.
   */
  function say(text) {
    status.textContent = text ? ui.literal(text) : '';
  }

  /**
   * Encode bytes as base64.
   *
   * @param {Uint8Array} bytes PNG bytes to encode.
   * @returns {string} Base64 text.
   */
  function toBase64(bytes) {
    let raw = '';

    for (let start = 0; start < bytes.length; start += 8192)
      raw += String.fromCharCode(...bytes.subarray(start, start + 8192));

    return btoa(raw);
  }

  /**
   * Object URL of a stored image, reused while its bytes stay the same.
   *
   * @param {{sha256: string, previewBase64: string}} item Stored image with its preview.
   * @returns {string} Object URL.
   */
  function previewUrl(item) {
    if (!previews.has(item.sha256)) {
      const bytes = Uint8Array.from(atob(item.previewBase64), (char) => char.charCodeAt(0));

      previews.set(item.sha256, URL.createObjectURL(new Blob([bytes], { type: 'image/png' })));
    }

    return previews.get(item.sha256);
  }

  /**
   * Build a decorative icon without HTML parsing.
   *
   * @param {string} path SVG path data.
   * @returns {SVGSVGElement} Icon hidden from assistive technology.
   */
  function icon(path) {
    const svg = document.createElementNS(SVG, 'svg');
    const shape = document.createElementNS(SVG, 'path');

    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    shape.setAttribute('d', path);
    svg.append(shape);

    return svg;
  }

  /**
   * Create a control button with a localized name.
   *
   * @param {string} className Button class.
   * @param {string} label Russian source label.
   * @param {Function} action Click handler.
   * @returns {HTMLButtonElement} Button.
   */
  function control(className, label, action) {
    const button = document.createElement('button');

    button.type = 'button';
    button.className = className;
    button.setAttribute('aria-label', ui.literal(label));
    button.title = ui.literal(label);
    button.disabled = busy;
    button.addEventListener('click', () => {
      if (!busy) action();
    });

    return button;
  }

  /**
   * Render one item's attach icon or preview.
   *
   * @param {HTMLElement} holder Slot element of a lobby item.
   */
  function decorate(holder) {
    const slot = holder.dataset.imageSlot || '';
    const item = images.get(slot);

    if (!item) {
      const add = control('slot-image__add', 'Прикрепить картинку', () => pick(slot));

      add.append(icon('M4 16l4.5-4.5 3.5 3.5 2.5-2.5L20 17M4 5h10M4 5v14h16v-6M18 3v6M15 6h6'));
      holder.replaceChildren(add);

      return;
    }
    const preview = control('slot-image__thumb', 'Заменить картинку', () => pick(slot));
    const image = document.createElement('img');
    const remove = control('slot-image__remove', 'Удалить картинку', () => void removeImage(slot));

    image.src = previewUrl(item);
    image.alt = '';
    preview.append(image);
    remove.append(icon('M7 7l10 10M17 7 7 17'));
    holder.replaceChildren(preview, remove);
  }

  /**
   * Render every item slot inside a root.
   *
   * @param {Document|HTMLElement} [root] Popup part to render.
   */
  function renderAll(root = document) {
    for (const holder of root.querySelectorAll('[data-image-slot]'))
      decorate(/** @type {HTMLElement} */ (holder));
    // Release previews of images that are no longer stored.
    const live = new Set([...images.values()].map((item) => item.sha256));

    for (const [sha256, url] of previews) {
      if (live.has(sha256)) continue;
      URL.revokeObjectURL(url);
      previews.delete(sha256);
    }
  }

  /** Load the stored images. */
  async function load() {
    const result = await rpc('list');

    images = new Map((result.items || []).map((item) => [item.slot, item]));
    renderAll();
  }

  /**
   * Focus a control in one item slot after its slot was re-rendered.
   *
   * @param {string} slot Item slot.
   */
  function focusSlot(slot) {
    const holder = Array.from(document.querySelectorAll('[data-image-slot]')).find(
      (element) => /** @type {HTMLElement} */ (element).dataset.imageSlot === slot
    );

    /** @type {HTMLElement|null} */ (holder?.querySelector('button'))?.focus();
  }

  /**
   * Choose a file for one item.
   *
   * @param {string} slot Item slot.
   */
  function pick(slot) {
    targetSlot = slot;
    fileInput.click();
  }

  /**
   * Convert any browser-decodable image to a bounded PNG.
   *
   * @param {File} file Chosen image.
   * @returns {Promise<Uint8Array>} PNG bytes.
   */
  async function toPng(file) {
    if (file.size > MAX_SOURCE_BYTES) throw new Error('image_too_large');
    let bitmap;

    try {
      bitmap = await createImageBitmap(file);
    } catch {
      throw new Error('image_invalid');
    }
    try {
      let scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));

      for (let attempt = 0; attempt < 6; attempt++) {
        const canvas = document.createElement('canvas');

        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));

        if (!blob) throw new Error('image_invalid');
        if (blob.size <= MAX_PNG_BYTES) return new Uint8Array(await blob.arrayBuffer());
        scale *= 0.75;
      }
    } finally {
      bitmap.close();
    }
    throw new Error('image_too_large');
  }

  /**
   * Run one stored-image change with controls disabled, then restore focus.
   *
   * @param {string} slot Item slot.
   * @param {Function} change Async change.
   * @param {string} done Russian source status on success.
   */
  async function update(slot, change, done) {
    busy = true;
    renderAll();
    say('');
    try {
      await change();
      await load();
      say(done);
    } catch (error) {
      say(errors[error.message] || errors.image_unavailable);
    } finally {
      busy = false;
      renderAll();
      focusSlot(slot);
    }
  }

  /**
   * Delete one item's image.
   *
   * @param {string} slot Item slot.
   * @returns {Promise<void>} Completion.
   */
  function removeImage(slot) {
    return update(slot, () => rpc('delete', { slot }), 'Картинка удалена.');
  }

  fileInput.addEventListener('change', () => {
    const [file] = fileInput.files || [];
    const slot = targetSlot;

    fileInput.value = '';
    if (!file || !slot) return;
    void update(
      slot,
      async () => {
        const bytes = await toPng(file);
        const name = String(file.name || '')
          .replace(/\.[a-z0-9]{1,5}$/i, '')
          .slice(0, 80);

        await rpc('set', { slot, name: `${name || 'image'}.png`, bytesBase64: toBase64(bytes) });
      },
      'Картинка сохранена.'
    );
  });
  // Map rows are rebuilt from settings; give every new row its slot controls.
  if (mapRoot) new MutationObserver(() => renderAll(mapRoot)).observe(mapRoot, { childList: true });
  window.addEventListener('pagehide', () => {
    for (const url of previews.values()) URL.revokeObjectURL(url);
  });
  load().catch((error) => say(errors[error.message] || errors.image_unavailable));
})();
