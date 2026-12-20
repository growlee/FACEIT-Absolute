// Romanian FACEIT-page strings: `keys` by message id, `literals` by Russian source text.
// Format is enforced by scripts/check-extension-translations.mjs.
(globalThis.FES_CONTENT_TRANSLATIONS ||= {}).ro = Object.freeze({
  keys: Object.freeze({
    title: 'Meciuri comune cu {nickname}',
    preparing: 'Se pregătește istoricul întâlnirilor...',
    setupRequired: 'Configurare necesară',
    setupRequiredBody: 'Autentificați-vă pe FACEIT pentru ca extensia să vă detecteze nickname-ul.',
    ownProfile: 'Acesta este profilul dvs.',
    ownProfileBody: 'Deschideți profilul altui jucător pentru a vedea istoricul meciurilor comune.',
    loadingDetails: 'Se încarcă detaliile meciurilor {loaded}/{total}...',
    loadingProgress: 'Încărcate {loaded}/{total}',
    noMatches: 'Nu s-au găsit meciuri comune',
    noMatchesBody: 'Nu s-au găsit meciuri comune cu {nickname}.',
    loadFailed: 'Statisticile nu au putut fi încărcate',
    matches: 'Meciuri',
    wins: 'Victorii',
    winrate: 'Rată de victorie',
    sameTeam: 'Aceeași echipă',
    opposite: 'Adversari',
    sharedMatches: 'Meciuri comune',
    teammate: 'Coechipier',
    opponent: 'Adversar',
    showAll: 'Afișați tot',
    hide: 'Ascundeți',
    match: 'Meci',
    encounterKicker: 'Istoricul întâlnirilor',
    demoUploadKicker: 'Laborator demo',
    demoUploadTitle: 'Demo-urile încărcate de dvs.',
    demoUploadDropTitle: 'Trageți fișierul demo aici',
    demoUploadDropHint: 'sau faceți clic pentru a alege · .dem .zst .gz până la 300 MB',
    demoUploadWaiting: 'Trageți fișierul demo aici sau faceți clic pentru a alege',
    demoUploadCheckingBackend: 'Se verifică serverul de încărcare demo...',
    demoUploadBackendUnavailable: 'Serverul de încărcare demo nu este încă implementat',
    demoUploadBackendNotDeployed: 'Serverul de încărcare demo nu este încă implementat',
    demoUploadLimit: 'Limită',
    demoUploadQueue: 'Coadă',
    demoUploadParse: 'Analiză',
    demoUploadResult: 'Rezultat',
    audioChatSend: 'Trimiteți audio',
    audioChatDraft: 'Textul s-a schimbat sau este selectat alt atașament. Ciorna a fost păstrată.',
    audioChatPopup: 'Deschideți extensia din bara de instrumente a browserului → Sunete.',
    audioChatFailed: 'Audio nu a putut fi trimis.',
    audioChatUnknown:
      'Rezultatul trimiterii este necunoscut. O nouă trimitere este blocată până la confirmare.',
    audioChatCooldown: 'Trimiteți din nou peste {seconds}s',
    audioChatPlay: 'Redați',
    audioChatPause: 'Pauză',
    audioChatSeek: 'Poziția redării',
    audioChatSeconds: 's',
    audioChatBlocked:
      'Browserul a blocat redarea automată. Apăsați Redați pentru a activa sunetul.',
    demoUploadTooLarge: 'Fișierul demo depășește limita de procesare. Maximum: {limit}',
    demoUploadFailedShort: 'eșuat',
    demoUploadBackendFailed: 'Serverul a eșuat în timpul încărcării demo-ului',
    demoUploadFailed: 'Încărcarea a eșuat',
    demoUploadParseFailed: 'Analiza a eșuat',
    demoUploadExpired: 'Încărcarea a expirat înainte de procesare',
    demoUploadStorageFull: 'Spațiul de stocare pentru încărcări este plin',
    demoUploadBusy: 'Alt demo încărcat este încă în procesare',
    demoUploadApiUnavailable: 'API-ul de încărcare demo este indisponibil',
    demoUploadStatusGone: 'Starea încărcării demo-ului nu mai este disponibilă',
    demoUploadSessionExpired: 'Sesiunea de încărcare a expirat',
    demoUploadConnectFaceit:
      'Conectați contul FACEIT în setările extensiei pentru a încărca demo-uri',
    demoUploadReconnectFaceit: 'Reconectați contul FACEIT în setările extensiei',
    demoUploadUnavailable: 'Încărcarea demo-urilor este temporar indisponibilă',
    demoUploadOwnProfileOnly: 'Încărcarea demo-urilor este disponibilă doar pe propriul profil',
    demoUploadRateLimited: 'Prea multe încercări de încărcare — încercați mai târziu',
    demoUploadPlayerNotFound: 'Profilul FACEIT nu a fost găsit; verificați nickname-ul',
    demoUploadFileName: 'Folosiți .dem, .dem.zst, .zst sau .dem.gz',
    demoUploadFileType: 'Tip de fișier demo neacceptat',
    demoUploadOpenOwnProfile: 'Deschideți propriul profil FACEIT',
    demoUploadFromOwnProfile: 'Încărcați demo-uri din propriul profil FACEIT',
    demoUploadNotConfigured:
      'Serverul de încărcare demo nu este configurat pentru această extensie',
    demoUploadRouteNotFound: 'Ruta de încărcare sau profilul FACEIT nu a fost găsit',
    demoUploadUnknownFailure:
      'Încărcarea a eșuat: {reason}. Verificați formatul fișierului (.dem/.zst/.gz până la 300 MB) și reîncercați',
    demoUploadRetrying:
      'Eroare temporară de procesare — se reîncearcă (încercarea {attempts} din {max})',
    demoUploadFailedPermanently: 'Încărcarea a eșuat definitiv',
    demoUploadResultSummary: '{map} · {players} jucători · {samples} eșantioane',
    demoUploadDeduped: 'deja procesat',
    demoHeatmapNoPositions: 'Nu există poziții live pentru {side}',
    demoHeatmapSummary:
      'Poziții live după freeze: {samples} · Runde: {rounds} · Celule heatmap: {cells} · Decese: {deaths}',
    demoHeatmapTitle: 'Heatmap demo {side}',
    profileKicker: 'Statisticile jucătorului',
    profileStatsFor: '{nickname}',
    profileLoading: 'Se încarcă statisticile profilului...',
    profileLoadingProgress: 'Se încarcă statisticile {loaded}/{total}...',
    compareWithMine: 'Comparați',
    compareMine: 'Ale mele',
    compareLoading: 'Se încarcă...',
    compareSetupRequired: 'Autentificați-vă pe FACEIT',
    periodLabel: 'Număr de meciuri',
    mapStats: 'Statistici pe hărți',
    mapStatsWaiting: 'Se așteaptă statisticile jucătorilor pentru {period} meciuri...',
    mapStatsLoading: 'Se încarcă statisticile pe hărți...',
    mapStatsUnavailable:
      'Hărțile nu au putut fi încărcate. Faceți clic pe numărul de meciuri pentru a reîncerca.',
    serverConnectionErrorBody:
      'Statisticile pe hărți sunt temporar indisponibile. Vom reîncerca mai târziu.',
    mapPlayerBreakdown: 'Detalii pe hărți ale jucătorilor',
    forecastTitle: 'Prognoza meciului',
    forecastTeamFallback: 'Echipa {number}',
    forecastAvgElo: 'ELO mediu',
    forecastParty: 'Grup {groups}',
    forecastSolo: 'Fără grup',
    forecastPartyAria: 'Grupuri în echipă, jucători: {groups}',
    forecastEloGap: 'Diferență ELO',
    forecastEloAria:
      'Aproximativ plus {win} ELO pentru victorie și minus {loss} ELO pentru înfrângere',
    forecastChanceAria: 'Șansa de victorie: {first} {firstPercent}%, {second} {secondPercent}%',
    levelProgressTitle: 'Progresul nivelului',
    levelProgressToNext: '{elo} ELO până la nivelul {level}',
    levelProgressMax: 'Nivel maxim',
    levelProgressTopPlace: 'Locul {place} în top 1000 {region}',
    levelProgressTopGap: '{elo} ELO până la top 1000 {region}',
    insightsTitle: 'Statisticile lui {nickname}',
    insightsWinShort: 'V',
    insightsLossShort: 'Î',
    insightsStreakWinShort: '{count}V',
    insightsStreakLossShort: '{count}Î',
    insightsRecentSr: 'Meciuri recente: {wins} victorii din {total}',
    insightsStreakWin: 'Serie de victorii: {count}',
    insightsStreakLoss: 'Serie de înfrângeri: {count}',
    insightsToday: 'Azi',
    insightsYesterday: 'Ieri',
    insightsDayShort: '{day}: {verdict}',
    insightsDaySr:
      '{day}: {verdict}. Meciuri: {games}, victorii: {wins}, K/D {kd}, K/R {kr}, dispersia K/D {spread}%',
    insightsVerdictStrong: 'foarte puternic',
    insightsVerdictConsistent: 'constant',
    insightsVerdictPeaks: 'cu vârfuri',
    insightsVerdictUneven: 'inconstant',
    insightsVerdictWeak: 'slab',
    insightsRatingShort: 'Rating {rating}',
    insightsRwsShort: 'RWS {rws}',
    insightsRatingSr: 'FACEIT Rating {rating} în ultimele {matches} meciuri',
    insightsRatingRwsSr: 'FACEIT Rating {rating}, RWS {rws} în ultimele {matches} meciuri',
    insightsTrendUp: 'K/D în 10 meciuri {short} — mai mare decât în {matches} ({long})',
    insightsTrendDown: 'K/D în 10 meciuri {short} — mai mic decât în {matches} ({long})',
    insightsTrendFlat: 'K/D în 10 meciuri {short} — la fel ca în {matches} ({long})',
    insightsRoleSr: 'Rol: {role}',
    insightsRoleHint: 'Aproximativ, după statisticile FACEIT totale',
    insightsPeakShort: 'Max. {elo}',
    insightsPeakSr: 'ELO maxim în CS2: {elo}',
    roleSniper: 'Lunetist',
    roleEntry: 'Entry',
    roleClutcher: 'Clutcher',
    roleSupport: 'Suport',
    roleRifler: 'Rifler',
    vetoAutoBanTitle: 'Auto-ban la veto',
    vetoAutoBanToast: 'Auto-ban: {name} în {seconds} s. Apasă «Anulează» ca să alegi singur.',
    vetoAutoBanCountdown: '{seconds} s',
    vetoAutoBanCancel: 'Anulează',
    vetoAutoBanDone: 'Banat: {name}',
    noMapPlayerBreakdown: 'Nu există date despre jucători',
    playerColumn: 'Jucător',
    mapsColumn: 'M',
    winsColumn: 'V',
    wrColumn: 'WR',
    kdColumn: 'KD',
    skillLevel: 'Nivel',
    elo: 'Elo',
    kills: 'Kill-uri',
    selectReportPlayer: 'Selectați',
    unselectReportPlayer: 'Selectat',
    reportSelected: 'Selectat',
    sendReport: 'Trimiteți',
    reportPanelTitle: 'Raportări jucători',
    reportReasonGriefing: 'Griefing',
    reportReasonCheating: 'Fraudă',
    reportReasonSmurfing: 'Smurf',
    reportReasonToxicity: 'Toxicitate',
    reportDone: 'Raport trimis',
    reportFailed: 'Raportul nu a putut fi trimis',
    reportSending: 'Se trimite...',
    playerNote: 'Notă despre jucător',
    playerNotePlaceholder: 'Notă despre jucător',
    save: 'Salvați',
    clear: 'Ștergeți',
    close: 'Închideți',
    testChat: 'Chat de test',
  }),
  literals: Object.freeze({
    'Создаём сессию загрузки': 'Se creează sesiunea de încărcare',
    'Бэкенд не справился с созданием сессии загрузки':
      'Serverul a eșuat la crearea sesiunii de încărcare',
    'Загружаем демо': 'Se încarcă demo-ul',
    'Бэкенд не справился с подготовкой загрузки': 'Serverul a eșuat la pregătirea încărcării',
    'Проверяем статус': 'Se verifică starea',
    'Бэкенд не справился с проверкой статуса загрузки':
      'Serverul a eșuat la verificarea stării încărcării',
    'Обработка / парсинг': 'Procesare / analiză',
    'В процессе': 'LIVE',
    Винрейт: 'Rată de victorie',
    'Последние результаты': 'Forma recentă',
    'Команда A': 'Echipa A',
    'Команда B': 'Echipa B',
    Убийства: 'Kill-uri',
    Смерти: 'Decese',
    загрузка: 'se încarcă',
    ошибка: 'eșuat',
    'в очереди': 'în coadă',
    обработка: 'în procesare',
    готово: 'gata',
    загружено: 'încărcat',
    ожидание: 'în așteptare',
    активно: 'activ',
    'готово полностью': 'complet',
    завершено: 'finalizat',
    'Сторона T': 'Partea T',
    'Сторона CT': 'Partea CT',
    Кастомизация: 'Personalizare',
    'Библиотека фонов': 'Biblioteca de fundaluri',
    'Скопировать — войдите в расширении': 'Copiați — autentificați-vă în extensie',
    'Скопировать настройки': 'Copiați setările',
    'Откройте поп-ап расширения и войдите в FACEIT':
      'Deschideți fereastra extensiei și autentificați-vă pe FACEIT',
    'Скопировать настройки профиля?': 'Copiați setările profilului?',
    'Будут скопированы фон и заданные настройки оформления. Ваш режим, шрифт и личные настройки сохранятся.':
      'Vor fi copiate fundalul și setările de aspect specificate. Modul, fontul și setările dvs. personale vor fi păstrate.',
    Отмена: 'Anulați',
    Скопировать: 'Copiați',
    'Расширение обновлено — перезагружаем страницу…': 'Extensie actualizată — se reîncarcă pagina…',
    'Копируем…': 'Se copiază…',
    'Не удалось скопировать': 'Nu s-a putut copia',
    'Владелец запретил копирование': 'Proprietarul a dezactivat copierea',
    'Слишком часто — попробуйте через минуту': 'Prea multe cereri — încercați peste un minut',
    'Расширение обновлено — перезагрузите страницу': 'Extensie actualizată — reîncărcați pagina',
    'Прокрутка профиля': 'Derularea profilului',
    'Не удалось создать ночное небо': 'Cerul nocturn nu a putut fi creat',
    'нет heatmap': 'fără heatmap',
    'Плотность позиций: мало -> много': 'Densitatea pozițiilor: scăzută -> ridicată',
    'Килл: где умер враг': 'Kill: unde a murit inamicul',
    'Смерть: где умер игрок': 'Deces: unde a murit jucătorul',
    'Серый: freeze-time не учитывается': 'Gri: freeze time exclus',
    Игрок: 'Jucător',
    'Для этого демо или выбранного игрока нет per-player heatmap. Запустите reparse или откройте более новую обработку демо.':
      'Nu există heatmap per jucător pentru acest demo sau jucător. Reanalizați-l sau deschideți un rezultat mai nou al procesării demo-ului.',
    'FACEIT Absolute обновлено. Обновите вкладку FACEIT и нажмите «Кастомизация» снова.':
      'FACEIT Absolute a fost actualizat. Reîncărcați fila FACEIT și faceți din nou clic pe Personalizare.',
    'Не удалось открыть настройки фона. Откройте FACEIT Absolute через значок расширения.':
      'Setările fundalului nu au putut fi deschise. Deschideți FACEIT Absolute din pictograma extensiei.',
    Ошибка: 'Eroare',
    'Поддерживаются только JPG, PNG, WebP, GIF и MP4':
      'Sunt acceptate doar JPG, PNG, WebP, GIF și MP4',
    'Анимация должна быть не больше 100 МБ': 'Animația nu trebuie să depășească 100 MB',
    'Готовим...': 'Se pregătește...',
    'Видео-превью недоступно': 'Previzualizarea video este indisponibilă',
    'В видео должен помещаться кадр 16:9 шириной от 720 px':
      'Videoclipul trebuie să cuprindă un cadru 16:9 de cel puțin 720 px lățime',
    'Видео должно быть не больше 40 мегапикселей в кадре':
      'Cadrele video nu trebuie să depășească 40 de megapixeli',
    'Видео должно быть не длиннее 10 минут': 'Videoclipul nu trebuie să depășească 10 minute',
    'Видео: выберите отрезок до 30 секунд · до 1080p, 30 FPS и 20 МиБ':
      'Video: alegeți până la 30 de secunde · până la 1080p, 30 FPS și 20 MiB',
    'Видео должно быть не больше 50 МиБ': 'Videoclipul nu trebuie să depășească 50 MiB',
    'Видео должно быть не больше 3840 × 2160 px или вертикального эквивалента':
      'Videoclipul nu trebuie să depășească 3840 × 2160 px sau echivalentul vertical',
    'JPG, PNG, GIF, WebP · MP4 до 50 МиБ': 'JPG, PNG, GIF, WebP · MP4 până la 50 MiB',
    'до 30 c': 'până la 30 s',
    'до 60 c, со звуком': 'până la 60 s, cu sunet',
    'до 60 c, без звука': 'până la 60 s, fără sunet',
    'Оставить звук': 'Păstrează sunetul',
    'Музыка профиля': 'Muzica profilului',
    'Включить звук профиля': 'Pornește sunetul profilului',
    'Выключить звук профиля': 'Oprește sunetul profilului',
    Громкость: 'Volum',
    'В анимации должен помещаться кадр 16:9 шириной от 720 px':
      'Animația trebuie să cuprindă un cadru 16:9 de cel puțin 720 px lățime',
    'Анимация: выбранный отрезок, кадр по центру 16:9':
      'Animație: segmentul selectat, cadru 16:9 centrat',
    'Точное превью отрезка недоступно; сервер применит выбранные границы':
      'Previzualizarea exactă a segmentului este indisponibilă; serverul va aplica limitele selectate',
    'Точное превью и длительность недоступны; начало и длину проверит сервер':
      'Previzualizarea exactă și durata sunt indisponibile; serverul va verifica începutul și lungimea',
    'Файл должен быть не больше 100 МБ': 'Fișierul nu trebuie să depășească 100 MB',
    'Изображение должно быть не больше 40 мегапикселей':
      'Imaginea nu trebuie să depășească 40 de megapixeli',
    'Кадр 16:9': 'Cadru 16:9',
    'Не удалось прочитать MP4': 'Fișierul MP4 nu a putut fi citit',
    'Анимация должна содержать от 1 до 480 кадров':
      'Animația trebuie să conțină între 1 și 480 de cadre',
    'Анимация должна быть не больше 40 мегапикселей в кадре':
      'Cadrele animației nu trebuie să depășească 40 de megapixeli',
    'Анимация должна быть не длиннее 10 минут': 'Animația nu trebuie să depășească 10 minute',
    'Подготовка отменена': 'Pregătire anulată',
    'Сохраняем...': 'Se salvează...',
    'Аккаунт изменился. Выберите файл заново.': 'Contul s-a schimbat. Alegeți din nou fișierul.',
    'Фон выбран': 'Fundal selectat',
    'Подключите FACEIT аккаунт': 'Conectați contul FACEIT',
    'Аккаунт изменился. Дождитесь загрузки настроек и повторите сохранение.':
      'Contul s-a schimbat. Așteptați încărcarea setărilor și salvați din nou.',
    'Сервис загрузки вернул неверный размер части':
      'Serviciul de încărcare a returnat o dimensiune invalidă a fragmentului',
    'Сохранение не подтверждено. Проверьте статус профиля перед новой загрузкой.':
      'Salvarea nu a fost confirmată. Verificați starea profilului înainte de o nouă încărcare.',
    'Ошибка загрузки': 'Eroare de încărcare',
    'Соединение загрузки прервано': 'Conexiunea de încărcare s-a întrerupt',
    'Перетащите изображение или видео сюда, либо выберите файл':
      'Trageți o imagine sau un videoclip aici ori alegeți un fișier',
    'Не удалось подготовить фон до допустимого размера':
      'Fundalul nu a putut fi pregătit în limita de dimensiune',
    'Изображение повреждено или не читается': 'Imaginea este deteriorată sau nu poate fi citită',
    'Не удалось загрузить оформление профиля': 'Personalizarea profilului nu a putut fi încărcată',
    'Загружаем оформление профиля…': 'Se încarcă personalizarea profilului…',
    'Дождитесь загрузки настроек подключённого аккаунта.':
      'Așteptați încărcarea setărilor contului conectat.',
    'Редактор фона профиля': 'Editorul fundalului de profil',
    'JPG, PNG, GIF, WebP, MP4 · до 100 МБ': 'JPG, PNG, GIF, WebP, MP4 · până la 100 MB',
    'Выбрать файл': 'Alegeți fișierul',
    Понятно: 'Am înțeles',
    'Перетащите рамку 16:9, тяните край или угол для размера':
      'Trageți cadrul 16:9; redimensionați-l din margini sau colțuri',
    'Рамка кадра 16:9': 'Cadru de decupare 16:9',
    'Стрелки двигают рамку. Shift + ↑ увеличивает, Shift + ↓ уменьшает.':
      'Folosiți săgețile pentru a muta cadrul. Shift + ↑ îl mărește, iar Shift + ↓ îl micșorează.',
    Начало: 'Început',
    'Фон профиля': 'Fundalul profilului',
    'Загрузка фона': 'Încărcarea fundalului',
    Закрыть: 'Închideți',
    'Примерка FACEIT Absolute': 'Probă FACEIT Absolute',
    'Примерка недоступна': 'Proba este indisponibilă',
    'Видите только вы. Чтобы сохранить фон,': 'Doar dvs. îl vedeți. Pentru a păstra acest fundal,',
    'подключите FACEIT в расширении': 'conectați FACEIT în extensie',
    'Фон сбросится при обновлении страницы. Чтобы этого не произошло, пожалуйста,':
      'Fundalul se resetează la reîncărcarea paginii. Pentru a-l păstra,',
    'установите его': 'aplicați-l',
    'Фон установлен': 'Fundal aplicat',
    'Он останется после обновления страницы.': 'Rămâne după reîncărcarea paginii.',
    'Так может выглядеть ваш профиль': 'Așa ar putea arăta profilul dumneavoastră',
    'Это фон из библиотеки FACEIT Absolute. Пока его видите только вы.':
      'Acest fundal provine din biblioteca FACEIT Absolute. Deocamdată doar dumneavoastră îl vedeți.',
    'Установить этот фон': 'Aplicați acest fundal',
    'Выбрать другой': 'Alegeți altul',
    'Не удалось установить фон': 'Fundalul nu a putut fi aplicat',
    'Примерка устарела. Примерьте фон ещё раз.': 'Proba a expirat. Probați din nou fundalul.',
    'Подключите FACEIT в расширении заново и попробуйте ещё раз.':
      'Reconectați FACEIT în extensie și încercați din nou.',
    'Этот фон доступен с FACEIT Absolute Premium.':
      'Acest fundal necesită FACEIT Absolute Premium.',
    'Предыдущее изменение фона ещё не завершилось. Примерьте фон ещё раз чуть позже.':
      'Modificarea anterioară a fundalului nu s-a încheiat încă. Probați-l din nou puțin mai târziu.',
    'Расширение подключено к другому аккаунту FACEIT. Примерьте фон ещё раз.':
      'Extensia este conectată la alt cont FACEIT. Probați din nou fundalul.',
    'Попробуйте ещё раз на странице библиотеки фонов.':
      'Încercați din nou pe pagina bibliotecii de fundaluri.',
    'Войдите на FACEIT, чтобы примерить фон.':
      'Autentificați-vă pe FACEIT pentru a proba un fundal.',
    'Не удалось загрузить фон для примерки.': 'Fundalul de probă nu a putut fi încărcat.',
    'Включите FACEIT Absolute, чтобы примерить фон.':
      'Activați FACEIT Absolute pentru a proba un fundal.',
    Заменить: 'Înlocuiți',
    'Воспроизвести отрезок': 'Redați selecția',
    'Приостановить отрезок': 'Pune fragmentul pe pauză',
    Отрезок: 'Segment',
    'Начало отрезка': 'Începutul segmentului',
    'Конец отрезка': 'Sfârșitul segmentului',
    Конец: 'Sfârșit',
    'Потяните границы или укажите время вручную': 'Trageți marginile sau introduceți timpii',
    'Ход публикации': 'Progresul publicării',
    Загрузка: 'Încărcare',
    Обработка: 'Procesare',
    Готово: 'Gata',
    'Кнопки временно недоступны. Дождитесь завершения обработки.':
      'Comenzile sunt temporar dezactivate. Așteptați finalizarea procesării.',
    Опубликовать: 'Publicați',
    'Проверить статус': 'Verificați starea',
    Видео: 'Video',
    Анимация: 'Animație',
    Изображение: 'Imagine',
    '{duration} с выбрано': '{duration} s selectate',
    'Готовим файл': 'Se pregătește fișierul',
    'Не удалось подготовить файл за 30 секунд. Попробуйте другой файл.':
      'Fișierul nu a putut fi pregătit în 30 de secunde. Încercați alt fișier.',
    'Подготовка…': 'Se pregătește…',
    'Загружаем файл': 'Se încarcă fișierul',
    'Загрузка…': 'Se încarcă…',
    'Обрабатываем фон': 'Se procesează fundalul',
    'Обработка…': 'Se procesează…',
    'Фон опубликован': 'Fundal publicat',
    'Передано {sent} из {total} МиБ': 'Transferat {sent} din {total} MiB',
    'Подготавливаем выбранный отрезок': 'Se pregătește selecția',
    'Подготавливаем кадр': 'Se pregătește cadrul',
    'Сохранение отклонено. Вы можете опубликовать фон снова.':
      'Publicarea a fost respinsă. Puteți publica din nou fundalul.',
    'Проверьте фон профиля перед новой публикацией.':
      'Verificați fundalul profilului înainte de a publica din nou.',
    Длина: 'Lungime',
    'до 8 c': 'până la 8 s',
    Сохранить: 'Salvați',
    'Все изменения': 'Toate modificările',
    'FACEIT Absolute обновлён до': 'FACEIT Absolute a fost actualizat la',
    'Откройте расширение через его значок в браузере и выберите «Информация»':
      'Deschideți extensia din pictograma sa din browser și alegeți „Informații”',
    'В библиотеке теперь доступны [фоны со звуком](librarySound), настройки [проигрывания музыки](general#profileMusicMode) прилагаются.':
      'În bibliotecă sunt acum disponibile [fundaluri cu sunet](librarySound), împreună cu setări pentru [redarea muzicii](general#profileMusicMode).',
    'Большое обновление [статистики в лобби](statistics#statistics-lobby-settings): предматчевая форма игрока, результаты последних игр, максимальный рейтинг, роль игрока, RWS, прогноз матча.':
      'Actualizare mare a [statisticilor din lobby](statistics#statistics-lobby-settings): forma jucătorului înainte de meci, rezultatele ultimelor jocuri, ratingul maxim, rolul jucătorului, RWS și prognoza meciului.',
    'Расширение [локализовано](general#extensionLanguageSelect) на 14 языках.':
      'Extensia este [tradusă](general#extensionLanguageSelect) în 14 limbi.',
    'Под аватарку теперь можно добавить [прогресс уровня](statistics#statisticsLevelProgressEnabled).':
      'Sub avatar poți adăuga acum [progresul nivelului](statistics#statisticsLevelProgressEnabled).',
    'Добавлена функция [автобана карт](maps#vetoAutoBanEnabled) в лобби.':
      'A fost adăugat [auto-banul hărților](maps#vetoAutoBanEnabled) în lobby.',
    'К [сообщениям в чате](maps#autoTeamChatMessageEnabled) теперь можно **добавлять изображения**.':
      'La [mesajele din chat](maps#autoTeamChatMessageEnabled) se pot acum **adăuga imagini**.',
    'Настроек стало **очень много**, поэтому теперь есть [поиск](search) по ним.':
      'Setările sunt acum **foarte multe**, așa că le poți [căuta](search).',
    'Доступна [история обращений](info#feedbackHistory), в которую теперь будут приходить ответы.':
      'Este disponibil [istoricul solicitărilor](info#feedbackHistory), unde vor sosi acum răspunsurile.',
    'Добавлены [дополнительные настройки](background#customizationLevelColors) кастомизации профиля.':
      'Au fost adăugate [setări suplimentare](background#customizationLevelColors) pentru personalizarea profilului.',
    'Добавлена возможность включить **внешнее свечение** у [обводки](background#profileBackgroundOutlineGlow) и [текста](background#profileBackgroundTextGlow).':
      'Acum poți activa o **strălucire exterioară** pentru [contur](background#profileBackgroundOutlineGlow) și [text](background#profileBackgroundTextGlow).',
    '**Исправлено**: улучшена оптимизация библиотеки фонов.':
      '**Remediat**: performanță mai bună a bibliotecii de fundaluri.',
    '**Исправлено**: улучшена работа FACEIT с расширением.':
      '**Remediat**: FACEIT funcționează mai bine cu extensia.',
    '**Исправлено**: прочие фиксы и улучшения.': '**Remediat**: alte remedieri și îmbunătățiri.',
    'Новая **обработка фонов**: видео стали чётче, а изображения теперь сохраняются в разрешении до 1080p вместо прежних 720p. Действует только на [новые загрузки](background#profileBackgroundFileLabel)':
      'Nouă **procesare a fundalurilor**: videoclipurile sunt mai clare, iar imaginile păstrează acum până la 1080p în loc de vechile 720p. Se aplică doar [încărcărilor noi](background#profileBackgroundFileLabel)',
    'Обновлено [меню загрузки](background#customizationBackground) фона':
      '[Meniul de încărcare](background#customizationBackground) a fundalului a fost reînnoit',
    'Добавлена [автоотправка звуков](audio#fesAudioAutoSendTeam) при заходе в лобби':
      '[Trimitere automată a sunetelor](audio#fesAudioAutoSendTeam) la intrarea în lobby',
    'Добавлено [автоподключение](general#autoConnectServer) к матчу из лобби':
      '[Conectare automată](general#autoConnectServer) la meci din lobby',
    'У **клантегов** теперь можно выбрать [расположение](background#clanTagPlacement) и [размер шрифта](background#clanTagFontSize)':
      'Pentru **tagurile de clan** puteți alege acum [poziția](background#clanTagPlacement) și [dimensiunea fontului](background#clanTagFontSize)',
    'Добавлен [режим энергосбережения](general#matchPowerSavingMode): во время матча работа расширения **останавливается** частично или полностью':
      'Nou [mod de economisire a energiei](general#matchPowerSavingMode): în timpul meciului extensia se **oprește** parțial sau complet',
    'В [библиотеке фонов](background#profileLibrarySection) появился выбор сортировки':
      '[Biblioteca de fundaluri](background#profileLibrarySection) permite acum alegerea sortării',
    '**Исправлено**: [чёрно-белый режим](background#profileBackgroundDesaturate) работает правильно, в том числе с включённой [обводкой результатов матчей](background#profileBackgroundMatchHistoryResultOutlines)':
      '**Remediat**: [modul alb-negru](background#profileBackgroundDesaturate) funcționează corect, inclusiv cu [contururile rezultatelor meciurilor](background#profileBackgroundMatchHistoryResultOutlines) activate',
    '**Исправлено**: [шрифт на кнопке «Найти матч»](background#matchmakingButtonText) подстраивается под размер кнопки и длину своего текста':
      '**Remediat**: [fontul de pe butonul „Găsește meci”](background#matchmakingButtonText) se adaptează la dimensiunea butonului și la lungimea textului dumneavoastră',
    '**Исправлено**: множественные подвисания расширения':
      '**Remediat**: multiple blocări ale extensiei',
    '**Исправлено**: общие улучшения производительности и обработки элементов FACEIT':
      '**Remediat**: îmbunătățiri generale ale performanței și ale procesării elementelor FACEIT',
    'В [библиотеке](background#profileLibrarySection) теперь действует **автоматический режим предпросмотра фонов**: если монитор небольшой и плитки слишком крупные, предпросмотр показывает отдельную область изображения':
      '[Biblioteca](background#profileLibrarySection) are acum un **mod automat de previzualizare a fundalurilor**: pe un monitor mic, unde plăcile sunt prea mari, previzualizarea arată o zonă separată a imaginii',
    'Добавлена полноценная **кастомизация лобби**: цвета, прозрачность, [скрытие блоков](background#visibilityLobbyTab)':
      '**Personalizare completă a lobby-ului**: culori, transparență, [ascunderea blocurilor](background#visibilityLobbyTab)',
    'Добавлены [клантеги](background#customizationClanTags): любое название и любой цвет. Для стримеров есть [отключение отображения](background#clanTagVisibilityScope) чужих клантегов':
      'Au fost adăugate [tagurile de clan](background#customizationClanTags): orice nume și orice culoare. Streamerii pot [dezactiva afișarea](background#clanTagVisibilityScope) tagurilor de clan ale altora',
    'Длительность загружаемых видео **увеличена** с 8 до 30 секунд':
      'Durata videoclipurilor încărcate a fost **mărită** de la 8 la 30 de secunde',
    'Теперь кнопку «Найти матч» можно [переименовать](background#matchmakingButtonText)':
      'Acum puteți [redenumi](background#matchmakingButtonText) butonul „Găsește meci”',
    'Добавлена [автоотправка логов при сбое](info#autoErrorReportsEnabled). В логах **нет важных данных** FACEIT: они касаются только расширения и помогают быстрее исправлять баги':
      'A fost adăugată [trimiterea automată a jurnalelor la eroare](info#autoErrorReportsEnabled). Jurnalele **nu conțin date sensibile** FACEIT: privesc doar extensia și ajută la remedierea mai rapidă a erorilor',
    '**Исправлено**: при переходе из лобби в профиль чёрный фон больше не перекрывает свой фон профиля':
      '**Remediat**: la trecerea din lobby în profil, un fundal negru nu mai acoperă fundalul personalizat',
    '**Исправлено**: [автопик позиций](maps#matchSettingsMaps) при входе в лобби и после выбора карты':
      '**Remediat**: [alegerea automată a pozițiilor](maps#matchSettingsMaps) la intrarea în lobby și după alegerea hărții',
    '**Исправлено**: небольшие баги, общие улучшения производительности':
      '**Remediat**: erori minore și îmbunătățiri generale ale performanței',
    '**Фон профиля** больше не перезагружается при переходе между своим профилем, главной, поиском матча и лобби; собственный фон подхватывается сразу и кэшируется браузером.':
      '**Fundalul profilului** nu se mai reîncarcă la trecerea între propriul profil, pagina principală, căutarea meciului și lobby; propriul fundal este preluat imediat și păstrat în cache de browser.',
    '**Быстрее профиль и лобби**: ускорена отрисовка фона и акцентов профиля, объединены запросы статистики за 5/10/20 матчей, недавняя форма больше не задерживает остальные данные, исправлен опрос прогноза.':
      '**Profil și lobby mai rapide**: randare accelerată pentru fundal și accentele profilului, cereri comasate pentru statisticile pe 5/10/20 meciuri, forma recentă nu mai întârzie celelalte date, interogarea prognozei a fost corectată.',
    '**Исправлено**: повторная попытка загрузки фона после сбоя и корректный статус при повторном использовании видео.':
      '**Remediat**: reîncercarea încărcării fundalului după o eroare și stare corectă la reutilizarea unui videoclip.',
    '**Исправлено**: защита всплывающего окна расширения от неполной загрузки (в том числе в Edge) и устранена ошибка [автоподключения](general#autoConnectServer) в старых вкладках после обновления.':
      '**Remediat**: protecția ferestrei extensiei împotriva încărcării incomplete (inclusiv în Edge) și eliminarea erorii de [conectare automată](general#autoConnectServer) în filele vechi după actualizare.',
    '**Исправлено**: очистка таймеров и медиаресурсов, кэш и квоты звуков и прочие исправления стабильности.':
      '**Remediat**: curățarea cronometrelor și a resurselor media, cache-ul și cotele pentru sunete și alte remedieri de stabilitate.',
    'Расширение **адаптировано под новый интерфейс** FACEIT.':
      'Extensia a fost **adaptată la noua interfață** FACEIT.',
    'Улучшена **производительность**.': '**Performanță** îmbunătățită.',
    'Различные **мелкие улучшения**.': 'Diverse **îmbunătățiri minore**.',
    '**Исправлено**: после обновления сайта FACEIT вместо фона профиля отображался чёрный экран.':
      '**Remediat**: după o actualizare a site-ului FACEIT, în locul fundalului de profil apărea un ecran negru.',
    'Поделиться стилем': 'Distribuie stilul',
    'Чтобы видеть мой фон и клан-тег в лобби':
      'Pentru a-mi vedea fundalul și tag-ul de clan în lobby',
    'Ссылка скопирована': 'Link copiat',
    'Небольшие улучшения **визуала** и **производительности**.':
      'Mici îmbunătățiri **vizuale** și de **performanță**.',
    'Теперь фоном можно **поделиться с друзьями**.':
      'Acum un fundal poate fi **partajat cu prietenii**.',
    'Улучшена **работа расширения**.': '**Funcționarea extensiei** a fost îmbunătățită.',
    'Добавлен **финский язык**.': 'A fost adăugată **limba finlandeză**.',
  }),
});
