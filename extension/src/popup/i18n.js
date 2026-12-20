(() => {
  const language = globalThis.FES_EXTENSION_LANGUAGE;
  // Per-language dictionaries (src/popup/translations/<lang>.js) keyed by the
  // Russian source text; missing entries fall back to English, then to source.
  const SOURCE_LANGUAGE = 'ru';
  const FALLBACK_LANGUAGE = 'en';
  const translations = (globalThis.FES_POPUP_TRANSLATIONS ||= {});
  const loading = new Map();
  let mapCache = null;

  function maps() {
    const dictionaries = Object.values(translations);

    if (mapCache?.count !== dictionaries.length) {
      mapCache = {
        count: dictionaries.length,
        sources: new Set(dictionaries.flatMap(Object.keys)),
        reverse: new Map(
          dictionaries.flatMap((dictionary) =>
            Object.entries(dictionary).map(([source, value]) => [value, source])
          )
        ),
      };
    }

    return mapCache;
  }
  const translate = (source) =>
    language.getLanguage() === SOURCE_LANGUAGE
      ? source
      : (translations[language.getLanguage()]?.[source] ??
        translations[FALLBACK_LANGUAGE]?.[source] ??
        source);
  const normalized = (value) => String(value).replace(/\s+/g, ' ').trim();

  /**
   * Translate an extension-owned literal.
   *
   * @param {string} value Extension label.
   * @returns {string} Localized label.
   */
  function literal(value) {
    if (language.getLanguage() === SOURCE_LANGUAGE) return value;
    const key = normalized(value);

    if (!maps().sources.has(key)) return value;
    const translated = translate(key);

    return String(value).includes(key) ? String(value).replace(key, translated) : translated;
  }

  /**
   * Load a non-English popup dictionary on demand when needed.
   *
   * @param {string} code Supported language code.
   * @returns {Promise<boolean>} True when the dictionary is ready to use.
   */
  function loadDictionary(code) {
    if (
      !code ||
      code === SOURCE_LANGUAGE ||
      (language.supported && !language.supported.includes(code)) ||
      translations[code]
    ) {
      return Promise.resolve(Boolean(code === SOURCE_LANGUAGE || translations[code]));
    }
    if (loading.has(code)) return loading.get(code);
    const target =
      typeof document?.createElement === 'function'
        ? document.head || document.documentElement
        : null;

    if (!target || typeof globalThis.chrome?.runtime?.getURL !== 'function') {
      return Promise.resolve(false);
    }
    const promise = new Promise((resolve) => {
      const script = document.createElement('script');

      script.src = chrome.runtime.getURL(`src/popup/translations/${code}.js`);
      script.onload = () => {
        script.remove();
        loading.delete(code);
        const loaded = Boolean(translations[code]);

        // A script that registered nothing falls back like a failed load: render()
        // was held back while it loaded and nothing else would run it.
        if (language.getLanguage() === code) {
          if (loaded && typeof language.refresh === 'function') language.refresh();
          else render();
        }
        resolve(loaded);
      };
      script.onerror = () => {
        script.remove();
        loading.delete(code);
        if (language.getLanguage() === code) render();
        resolve(false);
      };
      target.append(script);
    });

    loading.set(code, promise);

    return promise;
  }
  const bindings = new Map();
  const attributes = new Map();
  // Each supported language is offered in its own name, independent of the
  // current interface language, so a reader can always find their language.
  const picker = document.querySelector('#extensionLanguageSelect');
  // Language tag of a dictionary whose code names more than one variant.
  const tagOf = (code) => ({ pt: 'pt-BR', zh: 'zh-Hans' })[code] || code;
  // Pre-sorted native names avoid Intl.DisplayNames and Intl.Collator startup cost.
  const OWN_NAMES = {
    de: 'Deutsch',
    en: 'English',
    es: 'Español',
    fr: 'Français',
    uz: 'O‘zbek',
    pl: 'Polski',
    pt: 'Português (Brasil)',
    ro: 'Română',
    fi: 'Suomi',
    vi: 'Tiếng Việt',
    tr: 'Türkçe',
    kk: 'Қазақ тілі',
    ru: 'Русский',
    uk: 'Українська',
    zh: '简体中文',
  };
  const OWN_ORDER = Object.keys(OWN_NAMES);
  const ownName = (code) => {
    if (Object.hasOwn(OWN_NAMES, code)) return OWN_NAMES[code];
    const tag = tagOf(code);

    try {
      const name = new Intl.DisplayNames([tag], { type: 'language' }).of(tag) || code;

      return name.charAt(0).toLocaleUpperCase(tag) + name.slice(1);
    } catch {
      return code;
    }
  };

  // Flag left of each name (icons/flags): English uses the UK flag, the Latin
  // American Spanish dictionary the Argentine one, Portuguese the Brazilian one.
  const FLAGS = { en: 'gb', uk: 'ua', es: 'ar', pt: 'br', zh: 'cn', vi: 'vn', kk: 'kz' };
  const flagPath = (code) => `icons/flags/${FLAGS[code] || code}.svg`;
  const flag = (code) => {
    const image = document.createElement('img');

    image.className = 'language-flag';
    image.decoding = 'async';
    image.src = flagPath(code);
    image.alt = '';
    image.setAttribute('aria-hidden', 'true');

    return image;
  };
  // A customizable select shows the flags in the list and in the closed field;
  // elsewhere only the chosen language's flag is shown next to the field.
  const customizable = Boolean(picker && globalThis.CSS?.supports?.('appearance', 'base-select'));
  const pickerFlag = picker && !customizable ? flag(language.getLanguage()) : null;
  const showPickerFlag = () => {
    if (!pickerFlag) return;
    const nextSrc = flagPath(picker.value);

    if (pickerFlag.getAttribute('src') !== nextSrc) pickerFlag.src = nextSrc;
  };
  const field = [];

  if (customizable) {
    // The closed field repeats the chosen option, flag included.
    const button = document.createElement('button');

    button.append(document.createElement('selectedcontent'));
    field.push(button);
  } else if (pickerFlag) {
    pickerFlag.classList.add('language-flag--field');
    picker.before(pickerFlag);
  }
  // Alphabetical by own name with one fixed collation (Latin, then Cyrillic,
  // then Chinese), so the order does not change with the interface language.
  let byName = [];

  if (picker) {
    const supported = language.supported || [];
    const entries = supported.map((code) => [code, ownName(code)]);

    if (supported.every((code) => Object.hasOwn(OWN_NAMES, code))) {
      byName = entries.sort(
        ([first], [second]) => OWN_ORDER.indexOf(first) - OWN_ORDER.indexOf(second)
      );
    } else {
      const collator = new Intl.Collator('en');

      byName = entries.sort(([, first], [, second]) => collator.compare(first, second));
    }
  }

  picker?.replaceChildren(
    ...field,
    ...byName.map(([code, ownLabel]) => {
      const option = document.createElement('option');
      const name = document.createElement('span');

      option.value = code;
      option.lang = tagOf(code);
      name.textContent = ownLabel;
      option.append(flag(code), name);

      return option;
    })
  );

  // Text that is never translated: code, typed input, the language names and user content.
  const excluded =
    'script,style,textarea,#extensionLanguageSelect,[data-fes-user-content],#profileLibrarySubmitTags,#fesAudioItems';
  // Source key of a label written in any supported language, or undefined.
  const sourceOf = (value) => {
    const key = normalized(value);
    const { sources, reverse } = maps();

    return sources.has(key) ? key : reverse.get(key);
  };
  // Source key of the displayed text. An already bound key wins while the text is
  // one of its own translations, since some English values serve two Russian sources.
  const keyFor = (current, original) => {
    const ownText =
      original !== undefined &&
      (current === original ||
        Object.values(translations).some(
          (dictionary) => normalized(dictionary[original] ?? '') === current
        ));

    return ownText ? original : sourceOf(current);
  };
  const bindText = (node) => {
    const current = normalized(node.nodeValue);

    if (!current || node.parentElement?.closest(excluded)) return;
    // render() rewrites bound nodes too; keep their key instead of guessing it again.
    const key = keyFor(current, bindings.get(node));

    if (key) bindings.set(node, key);
  };
  const TRANSLATABLE_ATTRIBUTES = ['title', 'aria-label', 'placeholder', 'data-title'];
  const ATTR_SELECTOR = '[title],[aria-label],[placeholder],[data-title]';

  /**
   * Capture popup text and accessible attributes so language changes update them.
   *
   * @param {Element | DocumentFragment} root Popup root, fragment or added element.
   */
  function capture(root) {
    if (!root || typeof document.createTreeWalker !== 'function') return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);

    while (walker.nextNode()) bindText(walker.currentNode);
    const candidates = [
      ...(root.getAttribute ? [root] : []),
      ...(root.querySelectorAll ? root.querySelectorAll(ATTR_SELECTOR) : []),
    ];

    // Attributes of form controls (placeholders) are labels; only user content is skipped.
    for (const element of candidates) {
      if (element.closest('[data-fes-user-content]')) continue;
      const known = attributes.get(element) || {};
      const rows = {};

      for (const attribute of TRANSLATABLE_ATTRIBUTES) {
        const key = keyFor(normalized(element.getAttribute(attribute) || ''), known[attribute]);

        if (key) rows[attribute] = key;
      }
      if (Object.keys(rows).length) attributes.set(element, rows);
    }
  }

  let captured = false;

  /** Refresh localized labels while preserving controls. */
  function render() {
    const currentLanguage = language.getLanguage();

    if (currentLanguage !== SOURCE_LANGUAGE) ensureCaptured();
    if (picker && picker.value !== currentLanguage) picker.value = currentLanguage;
    showPickerFlag();
    // Wait until an in-flight lazy dictionary lands before flipping <html lang>
    // or running a full fallback pass across every node.
    if (
      currentLanguage !== SOURCE_LANGUAGE &&
      !translations[currentLanguage] &&
      loading.has(currentLanguage)
    ) {
      return;
    }
    const nextDocumentLang = tagOf(currentLanguage);

    if (document.documentElement.lang !== nextDocumentLang) {
      document.documentElement.lang = nextDocumentLang;
    }
    if (captured) {
      for (const [node, original] of bindings) {
        if (node.isConnected && !node.parentElement?.closest('[data-fes-user-content]')) {
          const current = normalized(node.nodeValue);
          const key = keyFor(current, original);

          if (key || current === original) {
            // Keep whitespace separating this label from adjacent inline content.
            const nextValue = node.nodeValue.replace(/\S(?:[\s\S]*\S)?/, () =>
              literal(key || original)
            );

            if (nextValue !== node.nodeValue) node.nodeValue = nextValue;
          }
        } else bindings.delete(node);
      }
      for (const [element, rows] of attributes) {
        if (!element.isConnected || element.closest('[data-fes-user-content]')) {
          attributes.delete(element);
          continue;
        }
        for (const [attribute, original] of Object.entries(rows)) {
          const key = keyFor(normalized(element.getAttribute(attribute) || ''), original);
          const nextAttribute = key ? literal(key) : null;

          if (nextAttribute && element.getAttribute(attribute) !== nextAttribute) {
            element.setAttribute(attribute, nextAttribute);
          }
        }
      }
      // Only these extension status prefixes may contain a user nickname or count.
      for (const [selector, key] of [
        ['#faceitAuthStatus,#faceitAuthConnectedStatus', 'Подключен'],
        ['#diagnosticLogStatus', 'Экспортировано записей'],
      ]) {
        for (const element of document.querySelectorAll(selector)) {
          const text = element.textContent;
          const prefixes = [
            key,
            ...Object.values(translations).map((dictionary) => dictionary[key]),
          ].filter(Boolean);
          const prefix = prefixes.find((value) => text.startsWith(`${value}:`));

          if (prefix) {
            const nextText = `${literal(key)}${text.slice(prefix.length)}`;

            if (nextText !== text) element.textContent = nextText;
          }
        }
      }
    }
    // Site pages with translations open in the extension's language.
    for (const link of document.querySelectorAll(
      'a[href^="https://faceit.eelworg.ru/profile-library/"]'
    )) {
      const currentHref = link.getAttribute('href');
      // Other parameters stay (the release notes open the library on ?tag=sound).
      const url = new URL(currentHref);

      url.searchParams.set('lang', currentLanguage);
      if (url.href !== currentHref) link.setAttribute('href', url.href);
    }
    const active = document.querySelector('.tab.is-active');
    const title = document.querySelector('#popupSectionTitle');
    const nextTitle = active?.getAttribute('data-title');

    if (active && title && nextTitle !== null && title.textContent !== nextTitle) {
      title.textContent = nextTitle;
    }
  }
  // Popup code writes labels with literal(); bind every text node it adds or
  // changes anywhere, so a later language change translates it as well.
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'characterData') bindText(record.target);
      for (const node of record.addedNodes || []) {
        if (node.nodeType === 3) bindText(node);
        else if (node.nodeType === 1) capture(node);
      }
    }
  });

  function ensureCaptured() {
    if (captured) return;
    captured = true;
    capture(document.body);
    observer.observe(document.body, { childList: true, characterData: true, subtree: true });
  }
  // Source language matches the static HTML, so defer the full-DOM walk until needed.
  if (language.getLanguage() !== SOURCE_LANGUAGE) ensureCaptured();
  language.subscribe((code) => {
    void loadDictionary(code);
    render();
  });
  language.ready.then(() => {
    void loadDictionary(language.getLanguage());
    render();
  });
  picker?.addEventListener('change', async () => {
    const status = document.querySelector('#extensionLanguageStatus');

    showPickerFlag();
    void loadDictionary(picker.value);
    try {
      await language.setLanguage(picker.value);
      status.textContent = '';
    } catch {
      // Show the language that is still in effect next to the error.
      picker.value = language.getLanguage();
      showPickerFlag();
      status.textContent = literal('Не удалось сохранить язык.');
    }
  });
  const has = (value) => maps().sources.has(normalized(value));
  const captureIfActive = (root) => {
    if (captured) capture(root);
  };

  globalThis.FES_POPUP_I18N = Object.freeze({
    capture: captureIfActive,
    has,
    literal,
    render,
    translations,
  });
})();
