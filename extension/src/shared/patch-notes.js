// Release notes shown in the popup «Информация» tab and once on FACEIT after an
// update. Russian is the source text; translations live in the popup and content
// dictionaries, and `npm run check:translations` requires every item in every
// language of both. Newest release first.
//
// Markup inside an item:
//   **ключевые слова**           — highlighted words;
//   [текст](tab#elementId)       — a link to a popup tab and, optionally, one
//                                  setting in it (tab ids: general, audio, maps,
//                                  statistics, background, info, search);
//   [текст](librarySound)        — a project site page from PAGES, opened in a new
//                                  tab in the extension language.
// Plain text stays regular weight. A translation keeps the same link targets.
(() => {
  const TABS = Object.freeze([
    'general',
    'audio',
    'maps',
    'statistics',
    'background',
    'info',
    'search',
  ]);
  const TARGET = /^([a-z]+)(?:#([A-Za-z][\w-]{0,63}))?$/;
  // Site pages a note may open instead of a popup tab (fixed project URLs only).
  const PAGES = Object.freeze({
    librarySound: 'https://faceit.eelworg.ru/profile-library/?tag=sound',
  });
  const MARKUP = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  const notes = Object.freeze([
    Object.freeze({
      version: '3.5.0',
      items: Object.freeze(['Улучшена **работа расширения**.', 'Добавлен **финский язык**.']),
    }),
    Object.freeze({
      version: '3.4.0',
      items: Object.freeze([
        'Небольшие улучшения **визуала** и **производительности**.',
        'Теперь фоном можно **поделиться с друзьями**.',
      ]),
    }),
    Object.freeze({
      version: '3.3.1',
      items: Object.freeze([
        '**Исправлено**: после обновления сайта FACEIT вместо фона профиля отображался чёрный экран.',
      ]),
    }),
    Object.freeze({
      version: '3.3.0',
      items: Object.freeze(['Улучшена **производительность**.', 'Различные **мелкие улучшения**.']),
    }),
    Object.freeze({
      version: '3.2.0',
      items: Object.freeze([
        'Расширение **адаптировано под новый интерфейс** FACEIT.',
        'Различные **мелкие улучшения**.',
      ]),
    }),
    Object.freeze({
      version: '3.1.0',
      items: Object.freeze([
        '**Фон профиля** больше не перезагружается при переходе между своим профилем, главной, поиском матча и лобби; собственный фон подхватывается сразу и кэшируется браузером.',
        '**Быстрее профиль и лобби**: ускорена отрисовка фона и акцентов профиля, объединены запросы статистики за 5/10/20 матчей, недавняя форма больше не задерживает остальные данные, исправлен опрос прогноза.',
        '**Исправлено**: повторная попытка загрузки фона после сбоя и корректный статус при повторном использовании видео.',
        '**Исправлено**: защита всплывающего окна расширения от неполной загрузки (в том числе в Edge) и устранена ошибка [автоподключения](general#autoConnectServer) в старых вкладках после обновления.',
        '**Исправлено**: очистка таймеров и медиаресурсов, кэш и квоты звуков и прочие исправления стабильности.',
      ]),
    }),
    Object.freeze({
      version: '3.0.0',
      items: Object.freeze([
        'В библиотеке теперь доступны [фоны со звуком](librarySound), настройки [проигрывания музыки](general#profileMusicMode) прилагаются.',
        'Большое обновление [статистики в лобби](statistics#statistics-lobby-settings): предматчевая форма игрока, результаты последних игр, максимальный рейтинг, роль игрока, RWS, прогноз матча.',
        'Расширение [локализовано](general#extensionLanguageSelect) на 14 языках.',
        'Под аватарку теперь можно добавить [прогресс уровня](statistics#statisticsLevelProgressEnabled).',
        'Добавлена функция [автобана карт](maps#vetoAutoBanEnabled) в лобби.',
        'К [сообщениям в чате](maps#autoTeamChatMessageEnabled) теперь можно **добавлять изображения**.',
        'Настроек стало **очень много**, поэтому теперь есть [поиск](search) по ним.',
        'Доступна [история обращений](info#feedbackHistory), в которую теперь будут приходить ответы.',
        'Добавлены [дополнительные настройки](background#customizationLevelColors) кастомизации профиля.',
        'Добавлена возможность включить **внешнее свечение** у [обводки](background#profileBackgroundOutlineGlow) и [текста](background#profileBackgroundTextGlow).',
        '**Исправлено**: улучшена оптимизация библиотеки фонов.',
        '**Исправлено**: улучшена работа FACEIT с расширением.',
        '**Исправлено**: прочие фиксы и улучшения.',
      ]),
    }),
    Object.freeze({
      version: '2.7.0',
      items: Object.freeze([
        'Новая **обработка фонов**: видео стали чётче, а изображения теперь сохраняются в разрешении до 1080p вместо прежних 720p. Действует только на [новые загрузки](background#profileBackgroundFileLabel)',
        'Обновлено [меню загрузки](background#customizationBackground) фона',
        'Добавлена [автоотправка звуков](audio#fesAudioAutoSendTeam) при заходе в лобби',
        'Добавлено [автоподключение](general#autoConnectServer) к матчу из лобби',
        'У **клантегов** теперь можно выбрать [расположение](background#clanTagPlacement) и [размер шрифта](background#clanTagFontSize)',
        'Добавлен [режим энергосбережения](general#matchPowerSavingMode): во время матча работа расширения **останавливается** частично или полностью',
        'В [библиотеке фонов](background#profileLibrarySection) появился выбор сортировки',
        '**Исправлено**: [чёрно-белый режим](background#profileBackgroundDesaturate) работает правильно, в том числе с включённой [обводкой результатов матчей](background#profileBackgroundMatchHistoryResultOutlines)',
        '**Исправлено**: [шрифт на кнопке «Найти матч»](background#matchmakingButtonText) подстраивается под размер кнопки и длину своего текста',
        '**Исправлено**: множественные подвисания расширения',
        '**Исправлено**: общие улучшения производительности и обработки элементов FACEIT',
      ]),
    }),
    Object.freeze({
      version: '2.6.0',
      items: Object.freeze([
        'В [библиотеке](background#profileLibrarySection) теперь действует **автоматический режим предпросмотра фонов**: если монитор небольшой и плитки слишком крупные, предпросмотр показывает отдельную область изображения',
        'Добавлена полноценная **кастомизация лобби**: цвета, прозрачность, [скрытие блоков](background#visibilityLobbyTab)',
        'Добавлены [клантеги](background#customizationClanTags): любое название и любой цвет. Для стримеров есть [отключение отображения](background#clanTagVisibilityScope) чужих клантегов',
        'Длительность загружаемых видео **увеличена** с 8 до 30 секунд',
        'Теперь кнопку «Найти матч» можно [переименовать](background#matchmakingButtonText)',
        'Добавлена [автоотправка логов при сбое](info#autoErrorReportsEnabled). В логах **нет важных данных** FACEIT: они касаются только расширения и помогают быстрее исправлять баги',
        '**Исправлено**: при переходе из лобби в профиль чёрный фон больше не перекрывает свой фон профиля',
        '**Исправлено**: [автопик позиций](maps#matchSettingsMaps) при входе в лобби и после выбора карты',
        '**Исправлено**: небольшие баги, общие улучшения производительности',
      ]),
    }),
  ]);

  /**
   * Validate a popup link target.
   *
   * @param {string} value Target such as `maps#autoTeamChatMessageText`.
   * @returns {{tab: string, id: string} | null} Parsed target.
   */
  function target(value) {
    const match = TARGET.exec(String(value || ''));

    return match && TABS.includes(match[1]) ? { tab: match[1], id: match[2] || '' } : null;
  }

  /**
   * Split an item into plain text, highlighted words and popup links.
   *
   * @param {string} text Item text with markup.
   * @returns {Array<{type: 'text'|'strong'|'link', text: string, target?: string}>} Parts.
   */
  function parse(text) {
    const parts = [];
    const source = String(text || '');
    let last = 0;

    for (const match of source.matchAll(MARKUP)) {
      if (match.index > last) parts.push({ type: 'text', text: source.slice(last, match.index) });
      if (match[1] !== undefined) parts.push({ type: 'strong', text: match[1] });
      else if (target(match[3])) parts.push({ type: 'link', text: match[2], target: match[3] });
      else if (Object.hasOwn(PAGES, match[3]))
        parts.push({ type: 'link', text: match[2], target: match[3], page: match[3] });
      else parts.push({ type: 'text', text: match[2] });
      last = match.index + match[0].length;
    }
    if (last < source.length) parts.push({ type: 'text', text: source.slice(last) });

    return parts;
  }

  globalThis.FES_PATCH_NOTES = Object.freeze({
    notes,
    parse,
    target,
    forVersion: (version) => notes.find((note) => note.version === version) || null,
    /**
     * URL of a site page target in the given interface language.
     *
     * @param {string} page Page id from PAGES.
     * @param {string} [language] Extension language code.
     * @returns {string} Absolute URL, or '' for an unknown page.
     */
    pageUrl(page, language) {
      if (!Object.hasOwn(PAGES, page)) return '';
      const url = new URL(PAGES[page]);

      if (/^[a-z]{2}$/.test(String(language || ''))) url.searchParams.set('lang', language);

      return url.href;
    },
  });
})();
