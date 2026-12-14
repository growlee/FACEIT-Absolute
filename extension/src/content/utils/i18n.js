(() => {
  const contentI18n = (() => {
    function getCurrentLang() {
      return globalThis.FES_EXTENSION_LANGUAGE.getLanguage();
    }

    // Per-language dictionaries (src/content/translations/<lang>.js). Russian is
    // the source language; missing entries fall back to English, then to source.
    // The manifest loads only ru and en: compiling all 14 on every FACEIT page
    // cost ~5 ms of load time. Any other language is injected on demand by the
    // background (fesContentTranslation) and the page re-renders once it arrives.
    const SOURCE_LANGUAGE = 'ru';
    const FALLBACK_LANGUAGE = 'en';
    const translations = (globalThis.FES_CONTENT_TRANSLATIONS ||= {});
    const requested = new Set();
    let literalMaps = null;

    // Source and reverse literal maps over every loaded dictionary, rebuilt when
    // one is added: switching languages maps the text on screen back to its
    // Russian source through the dictionary of the language shown so far.
    function maps() {
      const dictionaries = Object.values(translations);

      if (literalMaps?.count !== dictionaries.length) {
        literalMaps = {
          count: dictionaries.length,
          source: new Set(
            dictionaries.flatMap((dictionary) => Object.keys(dictionary.literals || {}))
          ),
          reverse: new Map(
            dictionaries.flatMap((dictionary) =>
              Object.entries(dictionary.literals || {}).map(([source, value]) => [value, source])
            )
          ),
        };
      }

      return literalMaps;
    }

    function originalLiteral(value) {
      const { source, reverse } = maps();

      return source.has(value) ? value : reverse.get(value);
    }

    function loadDictionary(language) {
      if (translations[language] || requested.has(language)) return;
      if (typeof globalThis.chrome?.runtime?.sendMessage !== 'function') return;
      requested.add(language);
      try {
        chrome.runtime.sendMessage({ type: 'fesContentTranslation', language }, (response) => {
          void chrome.runtime.lastError;
          // A failed load may be retried by the next language change.
          if (!response?.ok || !translations[language]) {
            requested.delete(language);

            return;
          }
          if (getCurrentLang() === language) globalThis.FES_EXTENSION_LANGUAGE.refresh();
        });
      } catch {
        // An invalidated extension context keeps the English fallback.
        requested.delete(language);
      }
    }

    function translateLiteral(source, language = getCurrentLang()) {
      if (language === SOURCE_LANGUAGE) return source;

      return (
        translations[language]?.literals?.[source] ??
        translations[FALLBACK_LANGUAGE]?.literals?.[source] ??
        source
      );
    }

    function literal(value) {
      const original = originalLiteral(value);

      return original ? translateLiteral(original) : value;
    }
    const ownedRoots = new Set();
    const ownedRootRefs = new WeakSet();

    function localizeOwned(root) {
      if (!root) return;
      if (!ownedRootRefs.has(root)) {
        for (const ref of ownedRoots) {
          if (!ref.deref()) ownedRoots.delete(ref);
        }
        ownedRootRefs.add(root);
        ownedRoots.add(new WeakRef(root));
      }
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);

      while (walker.nextNode()) {
        const node = walker.currentNode;

        if (
          node.parentElement?.closest(
            'textarea,input,option,audio,video,canvas,[data-fes-user-content]'
          )
        )
          continue;
        const key = node.nodeValue.trim();
        const original = originalLiteral(key);

        if (original) {
          const value = literal(original);

          if (key !== value) node.nodeValue = node.nodeValue.replace(key, value);
        }
      }
      for (const element of [root, ...root.querySelectorAll('*')]) {
        for (const attribute of ['title', 'aria-label']) {
          const key = element.getAttribute(attribute);
          const original = originalLiteral(key);

          if (original) element.setAttribute(attribute, literal(original));
        }
      }
    }
    // After the stored choice is read, so a browser default that the user
    // overrode is not loaded for nothing.
    void globalThis.FES_EXTENSION_LANGUAGE.ready.then(() => loadDictionary(getCurrentLang()));
    globalThis.FES_EXTENSION_LANGUAGE.subscribe((language) => {
      loadDictionary(language);
      refreshLabels(document);
      for (const ref of ownedRoots) {
        const root = ref.deref();

        if (root?.isConnected) localizeOwned(root);
        else if (!root) ownedRoots.delete(ref);
      }
    });

    function t(key, values = {}) {
      const template =
        translations[getCurrentLang()]?.keys?.[key] ||
        translations[FALLBACK_LANGUAGE]?.keys?.[key] ||
        key;

      // One pass, so a value (a map name or backend code) is inserted verbatim:
      // never read as a `$` pattern or as another placeholder.
      return template.replace(/\{(\w+)\}/g, (placeholder, name) =>
        Object.hasOwn(values, name) ? String(values[name]) : placeholder
      );
    }

    function escapeHtml(value) {
      return String(value)
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
    }

    function label(key, values = {}) {
      return `<span data-fes-i18n-key="${escapeHtml(key)}" data-fes-i18n-values="${escapeHtml(JSON.stringify(values))}">${escapeHtml(t(key, values))}</span>`;
    }

    function refreshLabels(root) {
      if (!root) return;
      root.querySelectorAll('.fes-lobby-report-check').forEach((control) => {
        const key = control.querySelector('input')?.checked
          ? 'unselectReportPlayer'
          : 'selectReportPlayer';

        control.setAttribute('title', t(key));
        control.setAttribute('aria-label', t(key));
        const text = control.querySelector('span');

        if (text) text.textContent = t(key);
      });
      for (const element of root.querySelectorAll('[data-fes-i18n-key]')) {
        try {
          const values = JSON.parse(element.getAttribute('data-fes-i18n-values') || '{}');

          element.textContent = t(element.getAttribute('data-fes-i18n-key'), values);
        } catch {
          // Leave an unrecognized marker untouched.
        }
      }
      for (const attribute of ['aria-label', 'title', 'placeholder']) {
        const marker = `data-fes-i18n-${attribute}`;

        for (const element of root.querySelectorAll(`[${marker}]`)) {
          element.setAttribute(attribute, t(element.getAttribute(marker)));
        }
      }
    }

    return Object.freeze({
      t,
      getCurrentLang,
      literal,
      localizeOwned,
      label,
      refreshLabels,
      subscribe: globalThis.FES_EXTENSION_LANGUAGE.subscribe,
      escapeHtml,
    });
  })();

  const faceitAbsoluteNamespace = (globalThis.FACEIT_ABSOLUTE ||= {});

  faceitAbsoluteNamespace.registerModule('i18n', contentI18n);
  globalThis.FACEIT_ABSOLUTE_I18N = /** @type {any} */ (contentI18n);
})();
