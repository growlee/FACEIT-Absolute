(() => {
  const key = 'extensionLanguage';
  // Interface languages with dictionaries in src/popup/translations and
  // src/content/translations. Add a code here only together with its files
  // (scripts/check-extension-translations.mjs enforces this).
  // pt is Brazilian Portuguese and zh is Simplified Chinese.
  const SUPPORTED_LANGUAGES = Object.freeze([
    'ru',
    'en',
    'pl',
    'uk',
    'de',
    'tr',
    'es',
    'ro',
    'fr',
    'pt',
    'zh',
    'vi',
    'kk',
    'uz',
    'fi',
  ]);
  const FALLBACK_LANGUAGE = 'en';
  const valid = (value) => SUPPORTED_LANGUAGES.includes(value);
  // Base code of a browser language tag. Every Portuguese variant uses pt, but
  // Traditional Chinese (zh-TW, zh-HK, zh-MO, zh-Hant) does not match the
  // Simplified zh dictionary and continues to the next browser language.
  const baseLanguage = (value) => {
    const tag = String(value || '')
      .toLowerCase()
      .replace(/_/g, '-');

    return /^zh-(?:hant|tw|hk|mo)\b/.test(tag) ? '' : tag.split('-')[0];
  };
  // Without a dictionary for any browser language, users in a former Soviet
  // country get Russian and everyone else English. The country is read from a
  // region subtag (it-RU, ja-KZ), a language of those countries without its own
  // dictionary (be, hy…) or the time zone, since the extension has no IP lookup.
  const SOVIET_REGIONS = Object.freeze('RU UA BY KZ UZ KG TJ TM AZ AM GE MD LT LV EE'.split(' '));
  const SOVIET_LANGUAGES = Object.freeze(
    'be ky tg tk az hy ka lt lv et ab os tt ba cv ce sah'.split(' ')
  );
  const SOVIET_TIME_ZONE =
    /^(?:Europe\/(?:Moscow|Kaliningrad|Samara|Volgograd|Saratov|Ulyanovsk|Astrakhan|Kirov|Simferopol|Kyiv|Kiev|Uzhgorod|Zaporozhye|Minsk|Chisinau|Tiraspol|Vilnius|Riga|Tallinn)|Asia\/(?:Yekaterinburg|Omsk|Novosibirsk|Barnaul|Tomsk|Novokuznetsk|Krasnoyarsk|Irkutsk|Chita|Yakutsk|Khandyga|Vladivostok|Ust-Nera|Magadan|Sakhalin|Srednekolymsk|Kamchatka|Anadyr|Almaty|Qostanay|Qyzylorda|Aqtobe|Aqtau|Atyrau|Oral|Tashkent|Samarkand|Bishkek|Dushanbe|Ashgabat|Baku|Yerevan|Tbilisi))$/;
  /**
   * Default interface language for browser preferences and a time zone.
   *
   * @param {string[]} languages Browser languages, most preferred first.
   * @param {string | (() => string)} [timeZone] IANA time zone, or a function
   *   returning it. The function runs only when the languages do not decide:
   *   the first Intl.DateTimeFormat() in a page loads time-zone data (6-9 ms
   *   per FACEIT page load), and most browsers have a supported language.
   * @returns {string} Supported language code.
   */
  const defaultLanguage = (languages, timeZone) => {
    const tags = languages.map((value) => String(value || '').replace(/_/g, '-'));
    const own = tags.map(baseLanguage).find(valid);

    if (own) return own;
    const soviet =
      tags.some((tag) => {
        const [base, ...subtags] = tag.split('-');

        return (
          SOVIET_LANGUAGES.includes(base.toLowerCase()) ||
          subtags.some((part) => SOVIET_REGIONS.includes(part.toUpperCase()))
        );
      }) ||
      SOVIET_TIME_ZONE.test(String((typeof timeZone === 'function' ? timeZone() : timeZone) || ''));

    return soviet ? 'ru' : FALLBACK_LANGUAGE;
  };
  const timeZone = () => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      return '';
    }
  };

  const navigatorLanguages = globalThis.navigator?.languages?.length
    ? globalThis.navigator.languages
    : [globalThis.navigator?.language];
  let language = defaultLanguage(navigatorLanguages, timeZone);
  const listeners = new Set();
  const apply = (value) => {
    if (!valid(value) || language === value) return;
    language = value;
    for (const listener of listeners) listener(language);
  };
  // An absent preference uses the browser default; only an explicit selection is persisted.
  const preload = Boolean(globalThis.FACEIT_ABSOLUTE_PRELOAD_CHECK);
  const ready = preload
    ? Promise.resolve(language)
    : new Promise((resolve) => {
        chrome.storage.local.get([key], (data) => {
          if (!chrome.runtime.lastError) apply(data?.[key]);
          resolve(language);
        });
      });

  if (!preload)
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes[key]) apply(changes[key].newValue);
    });
  globalThis.FES_EXTENSION_LANGUAGE = Object.freeze({
    supported: SUPPORTED_LANGUAGES,
    defaultLanguage,
    ready,
    getLanguage: () => language,
    subscribe(listener) {
      listeners.add(listener);

      return () => listeners.delete(listener);
    },
    // Re-renders subscribers in the current language, e.g. once its content
    // dictionary has been loaded after the first render.
    refresh() {
      for (const listener of listeners) listener(language);
    },
    async setLanguage(value) {
      if (!valid(value)) throw new Error('invalid_language');
      await ready;
      await new Promise((resolve, reject) => {
        chrome.storage.local.set({ [key]: value }, () => {
          if (chrome.runtime.lastError) reject(new Error('storage_failed'));
          else resolve();
        });
      });
      apply(value);
    },
  });
})();
