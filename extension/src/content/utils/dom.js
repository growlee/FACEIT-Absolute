(() => {
  const contentDomUtils = (() => {
    const forbiddenHtmlElements = new Set([
      'base',
      'embed',
      'foreignobject',
      'iframe',
      'link',
      'meta',
      'object',
      'script',
      'style',
      'template',
    ]);
    const urlAttributeNames = new Set([
      'action',
      'formaction',
      'href',
      'poster',
      'src',
      'xlink:href',
    ]);

    function normalizeText(value) {
      return String(value || '')
        .trim()
        .replace(/\s+/g, ' ')
        .toLowerCase();
    }

    function isVisibleElement(element) {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);

      return (
        rect.width > 0 &&
        rect.height > 0 &&
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        Number(style.opacity || 1) > 0
      );
    }

    function getDocumentTop(element) {
      const rect = element.getBoundingClientRect();
      let top = rect.top + (globalThis.scrollY || document.documentElement?.scrollTop || 0);
      let ancestor = element.parentElement;

      while (ancestor && ancestor !== document.body && ancestor !== document.documentElement) {
        top += ancestor.scrollTop || 0;
        ancestor = ancestor.parentElement;
      }

      return top;
    }

    function replaceChildrenFromSafeHtml(target, html) {
      if (!target?.replaceChildren) {
        throw new TypeError('replaceChildrenFromSafeHtml requires a DOM element target');
      }
      const parsed = new DOMParser().parseFromString(String(html ?? ''), 'text/html');

      assertSafeHtmlFragment(parsed.documentElement);
      target.replaceChildren(
        ...Array.from(parsed.body.childNodes, (node) => document.importNode(node, true))
      );
    }

    function assertSafeHtmlFragment(root) {
      for (const element of root.querySelectorAll('*')) {
        const tagName = element.localName.toLowerCase();

        if (forbiddenHtmlElements.has(tagName)) {
          throw new Error(`Unsafe HTML element rejected: ${tagName}`);
        }

        for (const attribute of Array.from(element.attributes)) {
          const name = attribute.name.toLowerCase();
          const compactValue = Array.from(attribute.value)
            .filter((character) => character.codePointAt(0) > 32)
            .join('')
            .toLowerCase();

          if (/^on/i.test(name) || name === 'srcdoc') {
            throw new Error(`Unsafe HTML attribute rejected: ${name}`);
          }
          if (urlAttributeNames.has(name) && /^(?:data|javascript|vbscript):/.test(compactValue)) {
            throw new Error(`Unsafe HTML URL rejected: ${name}`);
          }
          if (name === 'style' && !isAllowedInlineStyle(element, attribute.value)) {
            throw new Error('Unsafe inline style rejected');
          }
        }
      }
    }

    function isAllowedInlineStyle(element, value) {
      return (
        element.classList.contains('fes-progress__bar') &&
        /^width\s*:\s*-?\d+(?:\.\d+)?%\s*;?$/i.test(String(value).trim())
      );
    }

    return Object.freeze({
      getDocumentTop,
      normalizeText,
      isVisibleElement,
      replaceChildrenFromSafeHtml,
    });
  })();

  const styleShareHelper = (() => {
    const SUPPORTED_SHARE_LANGUAGES = new Set(
      'ru en pl uk de tr es ro fr pt zh vi kk uz fi'.split(' ')
    );
    const HEX_COLOR = /^#([0-9a-f]{6})$/i;

    function normalizeLanguage(language) {
      const candidate = String(language || '')
        .trim()
        .toLowerCase();

      return SUPPORTED_SHARE_LANGUAGES.has(candidate) ? candidate : 'en';
    }

    function parseRgbTriplet(value, fallback = '255,255,255') {
      const raw = String(value || '').trim();

      if (HEX_COLOR.test(raw)) {
        return [
          Number.parseInt(raw.slice(1, 3), 16),
          Number.parseInt(raw.slice(3, 5), 16),
          Number.parseInt(raw.slice(5, 7), 16),
        ].join(',');
      }
      const parts = raw.split(',').map((part) => Number(part.trim()));

      if (
        parts.length === 3 &&
        parts.every((num) => Number.isFinite(num) && num >= 0 && num <= 255)
      ) {
        return parts.map((num) => Math.round(num)).join(',');
      }

      return fallback;
    }

    function clampNum(value, min, max, fallback) {
      const num = Number(value);

      if (!Number.isFinite(num)) return fallback;

      return Math.min(max, Math.max(min, Number(num.toFixed(2))));
    }

    function buildShareUrl({ libraryItemId = '', settings = null, language = 'ru' } = {}) {
      const lang = normalizeLanguage(language);
      const cleanId = typeof libraryItemId === 'string' ? libraryItemId.trim() : '';

      if (/^[a-z0-9_-]{3,80}$/i.test(cleanId)) {
        const cfg = settings && typeof settings === 'object' ? settings : {};
        const rgb = parseRgbTriplet(cfg.profileBackgroundOutlineColor, '255,255,255');
        const w = String(clampNum(cfg.profileBackgroundOutlineWidth, 0, 6, 1));
        const o = String(clampNum(cfg.profileBackgroundOutlineOpacity, 0, 1, 0.2));
        const p = String(clampNum(cfg.profileBackgroundCardOpacity, 0, 1, 0.68));
        const b = String(clampNum(cfg.profileBackgroundBackdropOpacity, 0, 1, 0.55));
        const langQuery = lang !== 'ru' ? `&lang=${encodeURIComponent(lang)}` : '';

        return `https://faceit.eelworg.ru/profile-library/?bg=${encodeURIComponent(cleanId)}&c=${rgb}&w=${w}&o=${o}&p=${p}&b=${b}&ref=profile_share${langQuery}`;
      }

      // The library page reads ref and swaps its install link for the share campaign;
      // the home pages do not, so a share without a library item lands there too.
      return lang === 'ru'
        ? 'https://faceit.eelworg.ru/profile-library/?ref=profile_share'
        : `https://faceit.eelworg.ru/profile-library/?ref=profile_share&lang=${encodeURIComponent(lang)}`;
    }

    function buildShareText({ shareUrl, translateLiteral }) {
      const prompt = 'Чтобы видеть мой фон и клан-тег в лобби';
      const localized = typeof translateLiteral === 'function' ? translateLiteral(prompt) : prompt;

      return `${localized}: ${shareUrl}`;
    }

    // Decoded in place: a page's CSP can refuse fetch(data:) from a content script.
    function dataImageUrlToBlob(url) {
      const match = /^data:(image\/[a-z0-9.+-]+);base64,([a-z0-9+/=\s]+)$/i.exec(String(url || ''));

      if (!match || typeof atob !== 'function' || typeof Blob !== 'function') return null;
      const binary = atob(match[2].replace(/\s+/g, ''));
      const bytes = new Uint8Array(binary.length);

      for (let index = 0; index < binary.length; index += 1)
        bytes[index] = binary.charCodeAt(index);

      return new Blob([bytes], { type: match[1].toLowerCase() });
    }

    async function loadCardImageSource(url) {
      if (typeof url !== 'string' || !url.trim() || typeof fetch !== 'function') return null;
      let parsed;

      try {
        parsed = new URL(url);
      } catch {
        return null;
      }
      if (!['data:', 'chrome-extension:', 'moz-extension:'].includes(parsed.protocol)) {
        return null;
      }
      if (parsed.protocol === 'data:' && !parsed.href.startsWith('data:image/')) return null;
      try {
        let blob = dataImageUrlToBlob(parsed.href);

        if (!blob) {
          const response = await fetch(parsed.href, { signal: AbortSignal.timeout(5000) });

          if (!response.ok) return null;
          blob = await response.blob();
        }

        if (typeof createImageBitmap === 'function') {
          return await createImageBitmap(blob);
        }
        if (typeof Image === 'function' && typeof URL?.createObjectURL === 'function') {
          const objectUrl = URL.createObjectURL(blob);

          return await new Promise((resolve) => {
            const img = new Image();

            img.onload = () => {
              URL.revokeObjectURL(objectUrl);
              resolve(img);
            };
            img.onerror = () => {
              URL.revokeObjectURL(objectUrl);
              resolve(null);
            };
            img.src = objectUrl;
          });
        }
      } catch {
        return null;
      }

      return null;
    }

    function closeCardBitmap(source) {
      if (source && typeof source.close === 'function') {
        try {
          source.close();
        } catch {
          /* ignore */
        }
      }
    }

    function drawRoundedRectPath(ctx, x, y, width, height, radius) {
      const r = Math.min(radius, width / 2, height / 2);

      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + width, y, x + width, y + height, r);
      ctx.arcTo(x + width, y + height, x, y + height, r);
      ctx.arcTo(x, y + height, x, y, r);
      ctx.arcTo(x, y, x + width, y, r);
      ctx.closePath();
    }

    // The card is the captured profile area (from its top, at most 16:10) with
    // the store tile's caption: a bottom shade, the logo, FACEIT ABSOLUTE and a
    // logo-red bar. rect is in CSS pixels of a viewport viewportWidth wide.
    async function generateProfileCardPngBlob({
      screenshotUrl = '',
      rect = null,
      viewportWidth = 0,
      iconUrl = '',
    } = {}) {
      if (typeof document === 'undefined') throw new Error('Canvas requires a document context');
      const [shot, iconSource] = await Promise.all([
        loadCardImageSource(screenshotUrl),
        loadCardImageSource(iconUrl),
      ]);

      try {
        if (!shot) throw new Error('Screenshot is unavailable');
        const shotWidth = Number(shot.width || shot.naturalWidth || 0);
        const shotHeight = Number(shot.height || shot.naturalHeight || 0);

        if (!(shotWidth > 0 && shotHeight > 0)) throw new Error('Screenshot is empty');
        const scale = Number(viewportWidth) > 0 ? shotWidth / Number(viewportWidth) : 1;
        let sx = 0;
        let sy = 0;
        let sw = shotWidth;
        let sh = shotHeight;

        if (rect && Number(rect.width) > 0 && Number(rect.height) > 0) {
          sx = Math.min(shotWidth - 1, Math.max(0, Math.round(Number(rect.x) * scale)));
          sy = Math.min(shotHeight - 1, Math.max(0, Math.round(Number(rect.y) * scale)));
          sw = Math.max(1, Math.min(shotWidth - sx, Math.round(Number(rect.width) * scale)));
          sh = Math.max(1, Math.min(shotHeight - sy, Math.round(Number(rect.height) * scale)));
        }
        sh = Math.min(sh, Math.round(sw * 0.625));
        const outScale = Math.min(1, 1920 / sw);
        const width = Math.max(1, Math.round(sw * outScale));
        const height = Math.max(1, Math.round(sh * outScale));
        const canvas = document.createElement('canvas');

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');

        if (!ctx) throw new Error('Canvas 2D context is unavailable');
        ctx.drawImage(shot, sx, sy, sw, sh, 0, 0, width, height);

        const shade = ctx.createLinearGradient(0, 0, 0, height);

        shade.addColorStop(0.4, 'rgba(11, 13, 18, 0)');
        shade.addColorStop(0.72, 'rgba(11, 13, 18, 0.7)');
        shade.addColorStop(1, 'rgba(11, 13, 18, 0.98)');
        ctx.fillStyle = shade;
        ctx.fillRect(0, 0, width, height);

        const fontSize = Math.round(Math.min(72, Math.max(24, width * 0.034)));
        const logoSize = iconSource ? fontSize * 2 : 0;
        const pad = Math.round(fontSize * 0.75);
        const logoTop = height - pad - fontSize * 2;
        const textX = pad + (logoSize ? logoSize + Math.round(fontSize * 0.47) : 0);
        const barHeight = Math.max(3, Math.round(fontSize * 0.13));
        const textY = logoTop + fontSize - Math.round((fontSize * 0.27 + barHeight) / 2);

        if (iconSource) ctx.drawImage(iconSource, pad, logoTop, logoSize, logoSize);
        ctx.font = `800 ${fontSize}px system-ui, -apple-system, Segoe UI, sans-serif`;
        if ('letterSpacing' in ctx) ctx.letterSpacing = `${Math.round(fontSize * 0.027)}px`;
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('FACEIT ABSOLUTE', textX, textY);
        drawRoundedRectPath(
          ctx,
          textX,
          textY + Math.round(fontSize * 0.6),
          Math.round(fontSize * 1.87),
          barHeight,
          barHeight / 2
        );
        ctx.fillStyle = '#F80000';
        ctx.fill();

        return await new Promise((resolve, reject) => {
          canvas.toBlob((blob) => {
            if (blob) resolve(blob);
            else reject(new Error('PNG encode failed'));
          }, 'image/png');
        });
      } finally {
        closeCardBitmap(shot);
        closeCardBitmap(iconSource);
      }
    }

    async function copyAndDownloadCardPng(options) {
      return deliverCardPngBlob(await generateProfileCardPngBlob(options), options?.nickname);
    }

    // Copies the card image when the clipboard allows it and downloads it.
    async function deliverCardPngBlob(blob, nickname, { copy = true } = {}) {
      let copiedImage = false;

      try {
        if (
          copy &&
          typeof ClipboardItem === 'function' &&
          typeof navigator?.clipboard?.write === 'function'
        ) {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          copiedImage = true;
        }
      } catch {
        copiedImage = false;
      }

      const rawNick = String(nickname || 'profile')
        .trim()
        .replace(/[^a-z0-9_-]+/gi, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 32);
      const fileName = `faceit-absolute-${rawNick || 'profile'}.png`;

      if (typeof URL?.createObjectURL === 'function' && typeof document !== 'undefined') {
        const objectUrl = URL.createObjectURL(blob);
        const anchor = document.createElement('a');

        anchor.href = objectUrl;
        anchor.download = fileName;
        anchor.rel = 'noopener';
        anchor.click();
        setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
      }

      return { downloaded: true, copiedImage };
    }

    return Object.freeze({
      buildShareUrl,
      buildShareText,
      generateProfileCardPngBlob,
      copyAndDownloadCardPng,
      deliverCardPngBlob,
      dataImageUrlToBlob,
    });
  })();

  globalThis.FES_STYLE_SHARE = styleShareHelper;
  const faceitAbsoluteNamespace = (globalThis.FACEIT_ABSOLUTE ||= {});

  faceitAbsoluteNamespace.registerModule('domUtils', contentDomUtils);
  faceitAbsoluteNamespace.registerModule('styleShare', styleShareHelper);
})();
