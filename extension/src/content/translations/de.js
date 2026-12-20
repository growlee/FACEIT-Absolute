// German FACEIT-page strings: `keys` by message id, `literals` by Russian source text.
// Format is enforced by scripts/check-extension-translations.mjs.
(globalThis.FES_CONTENT_TRANSLATIONS ||= {}).de = Object.freeze({
  keys: Object.freeze({
    title: 'Gemeinsame Matches mit {nickname}',
    preparing: 'Begegnungsverlauf wird vorbereitet...',
    setupRequired: 'Einrichtung nötig',
    setupRequiredBody: 'Melde dich bei FACEIT an, damit die Erweiterung deinen Nickname erkennt.',
    ownProfile: 'Das ist dein Profil',
    ownProfileBody:
      'Öffne das Profil eines anderen Spielers, um eure gemeinsamen Matches zu sehen.',
    loadingDetails: 'Matchdetails werden geladen {loaded}/{total}...',
    loadingProgress: 'Geladen {loaded}/{total}',
    noMatches: 'Keine gemeinsamen Matches gefunden',
    noMatchesBody: 'Keine gemeinsamen Matches mit {nickname} gefunden.',
    loadFailed: 'Statistik konnte nicht geladen werden',
    matches: 'Matches',
    wins: 'Siege',
    winrate: 'Winrate',
    sameTeam: 'Gleiches Team',
    opposite: 'Gegnerteam',
    sharedMatches: 'Gemeinsame Matches',
    teammate: 'Mitspieler',
    opponent: 'Gegner',
    showAll: 'Alle anzeigen',
    hide: 'Ausblenden',
    match: 'Match',
    encounterKicker: 'Begegnungsverlauf',
    demoUploadKicker: 'Demo-Labor',
    demoUploadTitle: 'Deine Demo-Uploads',
    demoUploadDropTitle: 'Zieh deine Demo-Datei hierher',
    demoUploadDropHint: 'oder klicke zum Auswählen · .dem .zst .gz bis 300 MB',
    demoUploadWaiting: 'Zieh deine Demo-Datei hierher oder klicke zum Auswählen',
    demoUploadCheckingBackend: 'Demo-Upload-Backend wird geprüft...',
    demoUploadBackendUnavailable: 'Demo-Upload-Backend ist noch nicht bereitgestellt',
    demoUploadBackendNotDeployed: 'Demo-Upload-Backend ist noch nicht bereitgestellt',
    demoUploadLimit: 'Limit',
    demoUploadQueue: 'Warteschlange',
    demoUploadParse: 'Analyse',
    demoUploadResult: 'Ergebnis',
    audioChatSend: 'Audio senden',
    audioChatDraft:
      'Der Text hat sich geändert oder ein anderer Anhang ist gewählt. Dein Entwurf bleibt erhalten.',
    audioChatPopup: 'Öffne die Erweiterung über die Browser-Symbolleiste → Sounds.',
    audioChatFailed: 'Audio konnte nicht gesendet werden.',
    audioChatUnknown:
      'Ob gesendet wurde, ist unklar. Weiteres Senden ist bis zur Bestätigung gesperrt.',
    audioChatCooldown: 'Erneut senden in {seconds} s',
    audioChatPlay: 'Abspielen',
    audioChatPause: 'Pause',
    audioChatSeek: 'Wiedergabeposition',
    audioChatSeconds: 's',
    audioChatBlocked:
      'Der Browser hat Autoplay blockiert. Drücke „Abspielen“, um den Ton zu aktivieren.',
    demoUploadTooLarge: 'Die Demo-Datei überschreitet das Verarbeitungslimit. Maximum: {limit}',
    demoUploadFailedShort: 'fehlgeschlagen',
    demoUploadBackendFailed: 'Backend-Fehler beim Demo-Upload',
    demoUploadFailed: 'Upload fehlgeschlagen',
    demoUploadParseFailed: 'Analyse fehlgeschlagen',
    demoUploadExpired: 'Upload vor der Verarbeitung abgelaufen',
    demoUploadStorageFull: 'Upload-Speicher ist voll',
    demoUploadBusy: 'Ein anderer Demo-Upload wird noch verarbeitet',
    demoUploadApiUnavailable: 'Demo-Upload-API ist nicht verfügbar',
    demoUploadStatusGone: 'Status des Demo-Uploads ist nicht mehr verfügbar',
    demoUploadSessionExpired: 'Upload-Sitzung abgelaufen',
    demoUploadConnectFaceit:
      'Verbinde dein FACEIT-Konto in den Einstellungen der Erweiterung, um Demos hochzuladen',
    demoUploadReconnectFaceit:
      'Verbinde dein FACEIT-Konto in den Einstellungen der Erweiterung erneut',
    demoUploadUnavailable: 'Demo-Uploads sind vorübergehend nicht verfügbar',
    demoUploadOwnProfileOnly: 'Demo-Uploads sind nur für dein eigenes Profil verfügbar',
    demoUploadRateLimited: 'Zu viele Upload-Versuche — versuch es später erneut',
    demoUploadPlayerNotFound: 'FACEIT-Profil nicht gefunden; prüfe den Nickname',
    demoUploadFileName: 'Nutze .dem, .dem.zst, .zst oder .dem.gz',
    demoUploadFileType: 'Nicht unterstützter Demo-Dateityp',
    demoUploadOpenOwnProfile: 'Öffne dein eigenes FACEIT-Profil',
    demoUploadFromOwnProfile: 'Lade Demos von deinem eigenen FACEIT-Profil hoch',
    demoUploadNotConfigured: 'Demo-Upload-Backend ist für diese Erweiterung nicht konfiguriert',
    demoUploadRouteNotFound: 'Upload-Route oder FACEIT-Profil nicht gefunden',
    demoUploadUnknownFailure:
      'Upload fehlgeschlagen: {reason}. Prüfe das Dateiformat (.dem/.zst/.gz bis 300 MB) und versuch es erneut',
    demoUploadRetrying: 'Verarbeitungsproblem — neuer Versuch ({attempts} von {max})',
    demoUploadFailedPermanently: 'Upload endgültig fehlgeschlagen',
    demoUploadResultSummary: '{map} · {players} Spieler · {samples} Samples',
    demoUploadDeduped: 'bereits verarbeitet',
    demoHeatmapNoPositions: 'Keine Live-Positionen für {side}',
    demoHeatmapSummary:
      'Live-Positionen nach Freezetime: {samples} · Runden: {rounds} · Heatmap-Zellen: {cells} · Tode: {deaths}',
    demoHeatmapTitle: 'Demo-Heatmap {side}',
    profileKicker: 'Spielerstatistik',
    profileStatsFor: '{nickname}',
    profileLoading: 'Profilstatistik wird geladen...',
    profileLoadingProgress: 'Statistik wird geladen {loaded}/{total}...',
    compareWithMine: 'Vergleichen',
    compareMine: 'Meine',
    compareLoading: 'Lädt...',
    compareSetupRequired: 'Bei FACEIT anmelden',
    periodLabel: 'Anzahl Matches',
    mapStats: 'Map-Statistik',
    mapStatsWaiting: 'Warte auf Spielerstatistik über {period} Matches...',
    mapStatsLoading: 'Map-Statistik wird geladen...',
    mapStatsUnavailable:
      'Maps konnten nicht geladen werden. Klicke auf die Anzahl Matches, um es erneut zu versuchen.',
    serverConnectionErrorBody:
      'Map-Statistik ist vorübergehend nicht verfügbar. Wir versuchen es später erneut.',
    mapPlayerBreakdown: 'Maps nach Spieler',
    forecastTitle: 'Matchprognose',
    forecastTeamFallback: 'Team {number}',
    forecastAvgElo: 'Ø ELO',
    forecastParty: 'Party {groups}',
    forecastSolo: 'Ohne Party',
    forecastPartyAria: 'Partys im Team, Spieler: {groups}',
    forecastEloGap: 'ELO-Differenz',
    forecastEloAria: 'Etwa plus {win} ELO bei Sieg und minus {loss} ELO bei Niederlage',
    forecastChanceAria: 'Siegchance: {first} {firstPercent}%, {second} {secondPercent}%',
    levelProgressTitle: 'Level-Fortschritt',
    levelProgressToNext: '{elo} ELO bis Level {level}',
    levelProgressMax: 'Maximales Level',
    levelProgressTopPlace: 'Platz {place} in den Top 1000 von {region}',
    levelProgressTopGap: '{elo} ELO bis zu den Top 1000 von {region}',
    insightsTitle: 'Statistik von {nickname}',
    insightsWinShort: 'S',
    insightsLossShort: 'N',
    insightsStreakWinShort: '{count}S',
    insightsStreakLossShort: '{count}N',
    insightsRecentSr: 'Letzte Matches: {wins} Siege von {total}',
    insightsStreakWin: 'Siegesserie: {count}',
    insightsStreakLoss: 'Niederlagenserie: {count}',
    insightsToday: 'Heute',
    insightsYesterday: 'Gestern',
    insightsDayShort: '{day}: {verdict}',
    insightsDaySr:
      '{day}: {verdict}. Matches: {games}, Siege: {wins}, K/D {kd}, K/R {kr}, K/D-Streuung {spread} %',
    insightsVerdictStrong: 'sehr stark',
    insightsVerdictConsistent: 'konstant',
    insightsVerdictPeaks: 'mit Spitzen',
    insightsVerdictUneven: 'schwankend',
    insightsVerdictWeak: 'schwach',
    insightsRatingShort: 'Rating {rating}',
    insightsRwsShort: 'RWS {rws}',
    insightsRatingSr: 'FACEIT Rating {rating} in den letzten {matches} Matches',
    insightsRatingRwsSr: 'FACEIT Rating {rating}, RWS {rws} in den letzten {matches} Matches',
    insightsTrendUp: 'K/D in 10 Matches {short} — höher als in {matches} ({long})',
    insightsTrendDown: 'K/D in 10 Matches {short} — niedriger als in {matches} ({long})',
    insightsTrendFlat: 'K/D in 10 Matches {short} — wie in {matches} ({long})',
    insightsRoleSr: 'Rolle: {role}',
    insightsRoleHint: 'Ungefähr, nach der FACEIT-Gesamtstatistik',
    insightsPeakShort: 'Max. {elo}',
    insightsPeakSr: 'Höchste CS2-ELO: {elo}',
    roleSniper: 'Sniper',
    roleEntry: 'Entry',
    roleClutcher: 'Clutcher',
    roleSupport: 'Support',
    roleRifler: 'Rifler',
    vetoAutoBanTitle: 'Auto-Ban im Veto',
    vetoAutoBanToast:
      'Auto-Ban: {name} in {seconds} s. Tippe auf «Abbrechen», um selbst zu wählen.',
    vetoAutoBanCountdown: '{seconds} s',
    vetoAutoBanCancel: 'Abbrechen',
    vetoAutoBanDone: 'Gebannt: {name}',
    noMapPlayerBreakdown: 'Keine Spielerdaten',
    playerColumn: 'Spieler',
    mapsColumn: 'M',
    winsColumn: 'S',
    wrColumn: 'WR',
    kdColumn: 'KD',
    skillLevel: 'Level',
    elo: 'Elo',
    kills: 'Kills',
    selectReportPlayer: 'Wählen',
    unselectReportPlayer: 'Gewählt',
    reportSelected: 'Gewählt',
    sendReport: 'Senden',
    reportPanelTitle: 'Spielermeldungen',
    reportReasonGriefing: 'Griefing',
    reportReasonCheating: 'Betrug',
    reportReasonSmurfing: 'Smurf',
    reportReasonToxicity: 'Toxizität',
    reportDone: 'Meldung gesendet',
    reportFailed: 'Meldung fehlgeschlagen',
    reportSending: 'Wird gesendet...',
    playerNote: 'Spielernotiz',
    playerNotePlaceholder: 'Spielernotiz',
    save: 'Speichern',
    clear: 'Leeren',
    close: 'Schließen',
    testChat: 'Testchat',
  }),
  literals: Object.freeze({
    'Создаём сессию загрузки': 'Upload-Sitzung wird erstellt',
    'Бэкенд не справился с созданием сессии загрузки':
      'Backend-Fehler beim Erstellen der Upload-Sitzung',
    'Загружаем демо': 'Demo wird hochgeladen',
    'Бэкенд не справился с подготовкой загрузки': 'Backend-Fehler beim Vorbereiten des Uploads',
    'Проверяем статус': 'Status wird geprüft',
    'Бэкенд не справился с проверкой статуса загрузки':
      'Backend-Fehler beim Prüfen des Upload-Status',
    'Обработка / парсинг': 'Verarbeitung / Analyse',
    'В процессе': 'LIVE',
    Винрейт: 'Winrate',
    'Последние результаты': 'Aktuelle Form',
    'Команда A': 'Team A',
    'Команда B': 'Team B',
    Убийства: 'Kills',
    Смерти: 'Tode',
    загрузка: 'wird hochgeladen',
    ошибка: 'fehlgeschlagen',
    'в очереди': 'in Warteschlange',
    обработка: 'in Verarbeitung',
    готово: 'bereit',
    загружено: 'hochgeladen',
    ожидание: 'ausstehend',
    активно: 'aktiv',
    'готово полностью': 'vollständig',
    завершено: 'abgeschlossen',
    'Сторона T': 'T-Seite',
    'Сторона CT': 'CT-Seite',
    Кастомизация: 'Anpassung',
    'Библиотека фонов': 'Hintergrundbibliothek',
    'Скопировать — войдите в расширении': 'Kopieren — melde dich in der Erweiterung an',
    'Скопировать настройки': 'Einstellungen kopieren',
    'Откройте поп-ап расширения и войдите в FACEIT':
      'Öffne das Popup der Erweiterung und melde dich bei FACEIT an',
    'Скопировать настройки профиля?': 'Profileinstellungen kopieren?',
    'Будут скопированы фон и заданные настройки оформления. Ваш режим, шрифт и личные настройки сохранятся.':
      'Der Hintergrund und die festgelegten Design-Einstellungen werden kopiert. Dein Modus, deine Schrift und deine persönlichen Einstellungen bleiben erhalten.',
    Отмена: 'Abbrechen',
    Скопировать: 'Kopieren',
    'Расширение обновлено — перезагружаем страницу…':
      'Erweiterung aktualisiert — Seite wird neu geladen…',
    'Копируем…': 'Wird kopiert…',
    'Не удалось скопировать': 'Kopieren fehlgeschlagen',
    'Владелец запретил копирование': 'Der Besitzer hat das Kopieren deaktiviert',
    'Слишком часто — попробуйте через минуту': 'Zu viele Anfragen — versuch es in einer Minute',
    'Расширение обновлено — перезагрузите страницу':
      'Erweiterung aktualisiert — lade die Seite neu',
    'Прокрутка профиля': 'Profil-Scrollen',
    'Не удалось создать ночное небо': 'Nachthimmel konnte nicht erstellt werden',
    'нет heatmap': 'keine Heatmap',
    'Плотность позиций: мало -> много': 'Positionsdichte: gering -> hoch',
    'Килл: где умер враг': 'Kill: wo der Gegner starb',
    'Смерть: где умер игрок': 'Tod: wo der Spieler starb',
    'Серый: freeze-time не учитывается': 'Grau: Freezetime nicht berücksichtigt',
    Игрок: 'Spieler',
    'Для этого демо или выбранного игрока нет per-player heatmap. Запустите reparse или откройте более новую обработку демо.':
      'Für diese Demo oder diesen Spieler gibt es keine Heatmap pro Spieler. Analysiere die Demo erneut oder öffne ein neueres Verarbeitungsergebnis.',
    'FACEIT Absolute обновлено. Обновите вкладку FACEIT и нажмите «Кастомизация» снова.':
      'FACEIT Absolute wurde aktualisiert. Lade den FACEIT-Tab neu und klicke erneut auf „Anpassung“.',
    'Не удалось открыть настройки фона. Откройте FACEIT Absolute через значок расширения.':
      'Hintergrundeinstellungen konnten nicht geöffnet werden. Öffne FACEIT Absolute über das Erweiterungssymbol.',
    Ошибка: 'Fehler',
    'Поддерживаются только JPG, PNG, WebP, GIF и MP4':
      'Nur JPG, PNG, WebP, GIF und MP4 werden unterstützt',
    'Анимация должна быть не больше 100 МБ': 'Die Animation darf höchstens 100 MB groß sein',
    'Готовим...': 'Wird vorbereitet...',
    'Видео-превью недоступно': 'Videovorschau nicht verfügbar',
    'В видео должен помещаться кадр 16:9 шириной от 720 px':
      'Das Video muss einen 16:9-Rahmen mit mindestens 720 px Breite füllen',
    'Видео должно быть не больше 40 мегапикселей в кадре':
      'Videobilder dürfen höchstens 40 Megapixel haben',
    'Видео должно быть не длиннее 10 минут': 'Das Video darf höchstens 10 Minuten lang sein',
    'Видео: выберите отрезок до 30 секунд · до 1080p, 30 FPS и 20 МиБ':
      'Video: wähle bis zu 30 Sekunden · bis 1080p, 30 FPS und 20 MiB',
    'Видео должно быть не больше 50 МиБ': 'Das Video darf höchstens 50 MiB groß sein',
    'Видео должно быть не больше 3840 × 2160 px или вертикального эквивалента':
      'Das Video darf höchstens 3840 × 2160 px oder das Hochformat-Äquivalent haben',
    'JPG, PNG, GIF, WebP · MP4 до 50 МиБ': 'JPG, PNG, GIF, WebP · MP4 bis 50 MiB',
    'до 30 c': 'bis 30 s',
    'до 60 c, со звуком': 'bis 60 s, mit Ton',
    'до 60 c, без звука': 'bis 60 s, ohne Ton',
    'Оставить звук': 'Ton behalten',
    'Музыка профиля': 'Profilmusik',
    'Включить звук профиля': 'Profilton einschalten',
    'Выключить звук профиля': 'Profilton stummschalten',
    Громкость: 'Lautstärke',
    'В анимации должен помещаться кадр 16:9 шириной от 720 px':
      'Die Animation muss einen 16:9-Rahmen mit mindestens 720 px Breite füllen',
    'Анимация: выбранный отрезок, кадр по центру 16:9':
      'Animation: gewählter Ausschnitt, zentrierter 16:9-Rahmen',
    'Точное превью отрезка недоступно; сервер применит выбранные границы':
      'Genaue Vorschau des Ausschnitts nicht verfügbar; der Server übernimmt die gewählten Grenzen',
    'Точное превью и длительность недоступны; начало и длину проверит сервер':
      'Genaue Vorschau und Dauer nicht verfügbar; der Server prüft Anfang und Länge',
    'Файл должен быть не больше 100 МБ': 'Die Datei darf höchstens 100 MB groß sein',
    'Изображение должно быть не больше 40 мегапикселей':
      'Das Bild darf höchstens 40 Megapixel haben',
    'Кадр 16:9': '16:9-Rahmen',
    'Не удалось прочитать MP4': 'MP4 konnte nicht gelesen werden',
    'Анимация должна содержать от 1 до 480 кадров': 'Die Animation muss 1 bis 480 Bilder enthalten',
    'Анимация должна быть не больше 40 мегапикселей в кадре':
      'Animationsbilder dürfen höchstens 40 Megapixel haben',
    'Анимация должна быть не длиннее 10 минут': 'Die Animation darf höchstens 10 Minuten lang sein',
    'Подготовка отменена': 'Vorbereitung abgebrochen',
    'Сохраняем...': 'Wird gespeichert...',
    'Аккаунт изменился. Выберите файл заново.': 'Konto geändert. Wähle die Datei erneut.',
    'Фон выбран': 'Hintergrund gewählt',
    'Подключите FACEIT аккаунт': 'Verbinde dein FACEIT-Konto',
    'Аккаунт изменился. Дождитесь загрузки настроек и повторите сохранение.':
      'Konto geändert. Warte, bis die Einstellungen geladen sind, und speichere erneut.',
    'Сервис загрузки вернул неверный размер части':
      'Der Upload-Dienst hat eine ungültige Teilgröße zurückgegeben',
    'Сохранение не подтверждено. Проверьте статус профиля перед новой загрузкой.':
      'Speichern nicht bestätigt. Prüfe den Profilstatus, bevor du erneut hochlädst.',
    'Ошибка загрузки': 'Upload-Fehler',
    'Соединение загрузки прервано': 'Upload-Verbindung unterbrochen',
    'Перетащите изображение или видео сюда, либо выберите файл':
      'Zieh ein Bild oder Video hierher oder wähle eine Datei',
    'Не удалось подготовить фон до допустимого размера':
      'Hintergrund konnte nicht auf die zulässige Größe gebracht werden',
    'Изображение повреждено или не читается': 'Bild ist beschädigt oder nicht lesbar',
    'Не удалось загрузить оформление профиля': 'Profildesign konnte nicht geladen werden',
    'Загружаем оформление профиля…': 'Profildesign wird geladen…',
    'Дождитесь загрузки настроек подключённого аккаунта.':
      'Warte, bis die Einstellungen des verbundenen Kontos geladen sind.',
    'Редактор фона профиля': 'Editor für Profilhintergrund',
    'JPG, PNG, GIF, WebP, MP4 · до 100 МБ': 'JPG, PNG, GIF, WebP, MP4 · bis 100 MB',
    'Выбрать файл': 'Datei wählen',
    Понятно: 'Alles klar',
    'Перетащите рамку 16:9, тяните край или угол для размера':
      'Zieh den 16:9-Rahmen; ändere die Größe über Kanten oder Ecken',
    'Рамка кадра 16:9': '16:9-Zuschnittrahmen',
    'Стрелки двигают рамку. Shift + ↑ увеличивает, Shift + ↓ уменьшает.':
      'Die Pfeiltasten bewegen den Rahmen. Shift + ↑ vergrößert ihn, Shift + ↓ verkleinert ihn.',
    Начало: 'Anfang',
    'Фон профиля': 'Profilhintergrund',
    'Загрузка фона': 'Hintergrund-Upload',
    Закрыть: 'Schließen',
    'Примерка FACEIT Absolute': 'FACEIT Absolute-Anprobe',
    'Примерка недоступна': 'Anprobe nicht verfügbar',
    'Видите только вы. Чтобы сохранить фон,':
      'Nur du siehst ihn. Um diesen Hintergrund zu behalten,',
    'подключите FACEIT в расширении': 'verbinde FACEIT in der Erweiterung',
    'Фон сбросится при обновлении страницы. Чтобы этого не произошло, пожалуйста,':
      'Der Hintergrund wird beim Neuladen der Seite zurückgesetzt. Um ihn zu behalten,',
    'установите его': 'übernimm ihn',
    'Фон установлен': 'Hintergrund übernommen',
    'Он останется после обновления страницы.': 'Er bleibt nach dem Neuladen der Seite erhalten.',
    'Так может выглядеть ваш профиль': 'So könnte dein Profil aussehen',
    'Это фон из библиотеки FACEIT Absolute. Пока его видите только вы.':
      'Dieser Hintergrund stammt aus der FACEIT Absolute Bibliothek. Vorerst siehst nur du ihn.',
    'Установить этот фон': 'Diesen Hintergrund übernehmen',
    'Выбрать другой': 'Einen anderen wählen',
    'Не удалось установить фон': 'Hintergrund konnte nicht übernommen werden',
    'Примерка устарела. Примерьте фон ещё раз.':
      'Die Anprobe ist abgelaufen. Probiere den Hintergrund erneut an.',
    'Подключите FACEIT в расширении заново и попробуйте ещё раз.':
      'Verbinde FACEIT in der Erweiterung neu und versuch es noch einmal.',
    'Этот фон доступен с FACEIT Absolute Premium.':
      'Dieser Hintergrund erfordert FACEIT Absolute Premium.',
    'Предыдущее изменение фона ещё не завершилось. Примерьте фон ещё раз чуть позже.':
      'Die vorherige Hintergrundänderung ist noch nicht abgeschlossen. Probiere ihn etwas später erneut an.',
    'Расширение подключено к другому аккаунту FACEIT. Примерьте фон ещё раз.':
      'Die Erweiterung ist mit einem anderen FACEIT-Konto verbunden. Probiere den Hintergrund erneut an.',
    'Попробуйте ещё раз на странице библиотеки фонов.':
      'Versuch es erneut auf der Seite der Hintergrundbibliothek.',
    'Войдите на FACEIT, чтобы примерить фон.':
      'Melde dich bei FACEIT an, um einen Hintergrund anzuprobieren.',
    'Не удалось загрузить фон для примерки.':
      'Hintergrund für die Anprobe konnte nicht geladen werden.',
    'Включите FACEIT Absolute, чтобы примерить фон.':
      'Aktiviere FACEIT Absolute, um einen Hintergrund anzuprobieren.',
    Заменить: 'Ersetzen',
    'Воспроизвести отрезок': 'Ausschnitt abspielen',
    'Приостановить отрезок': 'Ausschnitt anhalten',
    Отрезок: 'Ausschnitt',
    'Начало отрезка': 'Anfang des Ausschnitts',
    'Конец отрезка': 'Ende des Ausschnitts',
    Конец: 'Ende',
    'Потяните границы или укажите время вручную': 'Zieh die Griffe oder gib die Zeiten ein',
    'Ход публикации': 'Fortschritt der Veröffentlichung',
    Загрузка: 'Hochladen',
    Обработка: 'Verarbeitung',
    Готово: 'Fertig',
    'Кнопки временно недоступны. Дождитесь завершения обработки.':
      'Die Steuerung ist vorübergehend gesperrt. Warte, bis die Verarbeitung abgeschlossen ist.',
    Опубликовать: 'Veröffentlichen',
    'Проверить статус': 'Status prüfen',
    Видео: 'Video',
    Анимация: 'Animation',
    Изображение: 'Bild',
    '{duration} с выбрано': '{duration} s gewählt',
    'Готовим файл': 'Datei wird vorbereitet',
    'Не удалось подготовить файл за 30 секунд. Попробуйте другой файл.':
      'Die Datei konnte nicht innerhalb von 30 Sekunden vorbereitet werden. Versuch es mit einer anderen Datei.',
    'Подготовка…': 'Wird vorbereitet…',
    'Загружаем файл': 'Datei wird hochgeladen',
    'Загрузка…': 'Wird hochgeladen…',
    'Обрабатываем фон': 'Hintergrund wird verarbeitet',
    'Обработка…': 'Wird verarbeitet…',
    'Фон опубликован': 'Hintergrund veröffentlicht',
    'Передано {sent} из {total} МиБ': '{sent} von {total} MiB übertragen',
    'Подготавливаем выбранный отрезок': 'Dein Ausschnitt wird vorbereitet',
    'Подготавливаем кадр': 'Bild wird vorbereitet',
    'Сохранение отклонено. Вы можете опубликовать фон снова.':
      'Veröffentlichung abgelehnt. Du kannst den Hintergrund erneut veröffentlichen.',
    'Проверьте фон профиля перед новой публикацией.':
      'Prüfe deinen Profilhintergrund, bevor du erneut veröffentlichst.',
    Длина: 'Länge',
    'до 8 c': 'bis 8 s',
    Сохранить: 'Speichern',
    'Все изменения': 'Alle Änderungen',
    'FACEIT Absolute обновлён до': 'FACEIT Absolute aktualisiert auf',
    'Откройте расширение через его значок в браузере и выберите «Информация»':
      'Öffne die Erweiterung über ihr Browsersymbol und wähle „Infos“',
    'В библиотеке теперь доступны [фоны со звуком](librarySound), настройки [проигрывания музыки](general#profileMusicMode) прилагаются.':
      'In der Bibliothek gibt es jetzt [Hintergründe mit Ton](librarySound), samt Einstellungen für die [Musikwiedergabe](general#profileMusicMode).',
    'Большое обновление [статистики в лобби](statistics#statistics-lobby-settings): предматчевая форма игрока, результаты последних игр, максимальный рейтинг, роль игрока, RWS, прогноз матча.':
      'Großes Update der [Lobby-Statistiken](statistics#statistics-lobby-settings): Form vor dem Match, letzte Ergebnisse, Höchstwertung, Spielerrolle, RWS und Matchprognose.',
    'Расширение [локализовано](general#extensionLanguageSelect) на 14 языках.':
      'Die Erweiterung ist in 14 Sprachen [übersetzt](general#extensionLanguageSelect).',
    'Под аватарку теперь можно добавить [прогресс уровня](statistics#statisticsLevelProgressEnabled).':
      'Unter dem Avatar lässt sich jetzt der [Level-Fortschritt](statistics#statisticsLevelProgressEnabled) anzeigen.',
    'Добавлена функция [автобана карт](maps#vetoAutoBanEnabled) в лобби.':
      'Neu: [Auto-Ban von Maps](maps#vetoAutoBanEnabled) in der Lobby.',
    'К [сообщениям в чате](maps#autoTeamChatMessageEnabled) теперь можно **добавлять изображения**.':
      '[Chatnachrichten](maps#autoTeamChatMessageEnabled) können jetzt **Bilder enthalten**.',
    'Настроек стало **очень много**, поэтому теперь есть [поиск](search) по ним.':
      'Es gibt jetzt **sehr viele Einstellungen**, deshalb kann man sie [durchsuchen](search).',
    'Доступна [история обращений](info#feedbackHistory), в которую теперь будут приходить ответы.':
      'Der [Anfrageverlauf](info#feedbackHistory) ist verfügbar, dort kommen jetzt auch Antworten an.',
    'Добавлены [дополнительные настройки](background#customizationLevelColors) кастомизации профиля.':
      'Neue [zusätzliche Einstellungen](background#customizationLevelColors) für die Profilgestaltung.',
    'Добавлена возможность включить **внешнее свечение** у [обводки](background#profileBackgroundOutlineGlow) и [текста](background#profileBackgroundTextGlow).':
      'Neu: Für [Rahmen](background#profileBackgroundOutlineGlow) und [Text](background#profileBackgroundTextGlow) lässt sich ein **äußeres Leuchten** einschalten.',
    '**Исправлено**: улучшена оптимизация библиотеки фонов.':
      '**Behoben**: bessere Leistung der Hintergrundbibliothek.',
    '**Исправлено**: улучшена работа FACEIT с расширением.':
      '**Behoben**: FACEIT arbeitet besser mit der Erweiterung zusammen.',
    '**Исправлено**: прочие фиксы и улучшения.':
      '**Behoben**: weitere Fehlerbehebungen und Verbesserungen.',
    'Новая **обработка фонов**: видео стали чётче, а изображения теперь сохраняются в разрешении до 1080p вместо прежних 720p. Действует только на [новые загрузки](background#profileBackgroundFileLabel)':
      'Neue **Hintergrundverarbeitung**: Videos sind schärfer, Bilder behalten jetzt bis zu 1080p statt bisher 720p. Gilt nur für [neue Uploads](background#profileBackgroundFileLabel)',
    'Обновлено [меню загрузки](background#customizationBackground) фона':
      'Überarbeitetes [Upload-Menü](background#customizationBackground) für den Hintergrund',
    'Добавлена [автоотправка звуков](audio#fesAudioAutoSendTeam) при заходе в лобби':
      '[Sounds automatisch senden](audio#fesAudioAutoSendTeam), wenn du die Lobby betrittst',
    'Добавлено [автоподключение](general#autoConnectServer) к матчу из лобби':
      '[Automatisch verbinden](general#autoConnectServer) mit dem Match aus der Lobby',
    'У **клантегов** теперь можно выбрать [расположение](background#clanTagPlacement) и [размер шрифта](background#clanTagFontSize)':
      'Bei **Clantags** lassen sich jetzt [Position](background#clanTagPlacement) und [Schriftgröße](background#clanTagFontSize) wählen',
    'Добавлен [режим энергосбережения](general#matchPowerSavingMode): во время матча работа расширения **останавливается** частично или полностью':
      'Neuer [Energiesparmodus](general#matchPowerSavingMode): Während eines Matches **pausiert** die Erweiterung teilweise oder vollständig',
    'В [библиотеке фонов](background#profileLibrarySection) появился выбор сортировки':
      'In der [Hintergrundbibliothek](background#profileLibrarySection) lässt sich jetzt die Sortierung wählen',
    '**Исправлено**: [чёрно-белый режим](background#profileBackgroundDesaturate) работает правильно, в том числе с включённой [обводкой результатов матчей](background#profileBackgroundMatchHistoryResultOutlines)':
      '**Behoben**: Der [Schwarzweißmodus](background#profileBackgroundDesaturate) funktioniert korrekt, auch mit eingeschalteten [Umrandungen der Matchergebnisse](background#profileBackgroundMatchHistoryResultOutlines)',
    '**Исправлено**: [шрифт на кнопке «Найти матч»](background#matchmakingButtonText) подстраивается под размер кнопки и длину своего текста':
      '**Behoben**: Die [Schrift auf dem Button „Match finden“](background#matchmakingButtonText) passt sich an die Buttongröße und die Länge deines Textes an',
    '**Исправлено**: множественные подвисания расширения':
      '**Behoben**: mehrere Hänger der Erweiterung',
    '**Исправлено**: общие улучшения производительности и обработки элементов FACEIT':
      '**Behoben**: allgemeine Leistungsverbesserungen und bessere Verarbeitung von FACEIT-Elementen',
    'В [библиотеке](background#profileLibrarySection) теперь действует **автоматический режим предпросмотра фонов**: если монитор небольшой и плитки слишком крупные, предпросмотр показывает отдельную область изображения':
      'In der [Bibliothek](background#profileLibrarySection) gibt es jetzt einen **automatischen Vorschaumodus für Hintergründe**: Auf kleinen Monitoren mit zu großen Kacheln zeigt die Vorschau einen eigenen Bildausschnitt',
    'Добавлена полноценная **кастомизация лобби**: цвета, прозрачность, [скрытие блоков](background#visibilityLobbyTab)':
      'Vollständige **Lobby-Anpassung**: Farben, Transparenz, [Ausblenden von Blöcken](background#visibilityLobbyTab)',
    'Добавлены [клантеги](background#customizationClanTags): любое название и любой цвет. Для стримеров есть [отключение отображения](background#clanTagVisibilityScope) чужих клантегов':
      '[Clantags](background#customizationClanTags) hinzugefügt: beliebiger Name und beliebige Farbe. Für Streamer lässt sich die [Anzeige fremder Clantags ausschalten](background#clanTagVisibilityScope)',
    'Длительность загружаемых видео **увеличена** с 8 до 30 секунд':
      'Länge hochgeladener Videos von 8 auf 30 Sekunden **erhöht**',
    'Теперь кнопку «Найти матч» можно [переименовать](background#matchmakingButtonText)':
      'Du kannst den Button „Match finden“ jetzt [umbenennen](background#matchmakingButtonText)',
    'Добавлена [автоотправка логов при сбое](info#autoErrorReportsEnabled). В логах **нет важных данных** FACEIT: они касаются только расширения и помогают быстрее исправлять баги':
      'Neu: [Logs bei Fehlern automatisch senden](info#autoErrorReportsEnabled). Die Logs enthalten **keine sensiblen FACEIT-Daten**: Sie betreffen nur die Erweiterung und helfen, Fehler schneller zu beheben',
    '**Исправлено**: при переходе из лобби в профиль чёрный фон больше не перекрывает свой фон профиля':
      '**Behoben**: Beim Wechsel von der Lobby ins Profil verdeckt kein schwarzer Hintergrund mehr den eigenen',
    '**Исправлено**: [автопик позиций](maps#matchSettingsMaps) при входе в лобби и после выбора карты':
      '**Behoben**: [automatische Positionswahl](maps#matchSettingsMaps) beim Betreten der Lobby und nach der Kartenwahl',
    '**Исправлено**: небольшие баги, общие улучшения производительности':
      '**Behoben**: kleinere Fehler und allgemeine Leistungsverbesserungen',
    '**Фон профиля** больше не перезагружается при переходе между своим профилем, главной, поиском матча и лобби; собственный фон подхватывается сразу и кэшируется браузером.':
      'Der **Profilhintergrund** lädt beim Wechsel zwischen eigenem Profil, Startseite, Matchmaking und Lobby nicht mehr neu; der eigene Hintergrund wird sofort übernommen und vom Browser zwischengespeichert.',
    '**Быстрее профиль и лобби**: ускорена отрисовка фона и акцентов профиля, объединены запросы статистики за 5/10/20 матчей, недавняя форма больше не задерживает остальные данные, исправлен опрос прогноза.':
      '**Schnelleres Profil und Lobby**: Rendering von Hintergrund und Profilakzenten beschleunigt, Statistikabfragen für 5/10/20 Spiele zusammengeführt, aktuelle Form verzögert andere Daten nicht mehr, Prognose-Abfrage korrigiert.',
    '**Исправлено**: повторная попытка загрузки фона после сбоя и корректный статус при повторном использовании видео.':
      '**Behoben**: erneuter Ladeversuch des Hintergrunds nach einem Fehler und korrekter Status bei Wiederverwendung eines Videos.',
    '**Исправлено**: защита всплывающего окна расширения от неполной загрузки (в том числе в Edge) и устранена ошибка [автоподключения](general#autoConnectServer) в старых вкладках после обновления.':
      '**Behoben**: Erweiterungs-Popup vor unvollständigem Laden geschützt (auch in Edge) und einen Fehler bei [Auto-Connect](general#autoConnectServer) in alten Tabs nach einem Update behoben.',
    '**Исправлено**: очистка таймеров и медиаресурсов, кэш и квоты звуков и прочие исправления стабильности.':
      '**Behoben**: Bereinigung von Timern und Medienressourcen, Sound-Cache und -Kontingente sowie weitere Stabilitätskorrekturen.',
    'Расширение **адаптировано под новый интерфейс** FACEIT.':
      'Die Erweiterung wurde **an die neue FACEIT-Oberfläche angepasst**.',
    'Улучшена **производительность**.': 'Verbesserte **Leistung**.',
    'Различные **мелкие улучшения**.': 'Verschiedene **kleinere Verbesserungen**.',
    '**Исправлено**: после обновления сайта FACEIT вместо фона профиля отображался чёрный экран.':
      '**Behoben**: Nach einem Update der FACEIT-Website wurde statt des Profilhintergrunds ein schwarzer Bildschirm angezeigt.',
    'Поделиться стилем': 'Stil teilen',
    'Чтобы видеть мой фон и клан-тег в лобби':
      'Um meinen Hintergrund und Clan-Tag in der Lobby zu sehen',
    'Ссылка скопирована': 'Link kopiert',
    'Небольшие улучшения **визуала** и **производительности**.':
      'Kleine Verbesserungen bei **Optik** und **Leistung**.',
    'Теперь фоном можно **поделиться с друзьями**.':
      'Hintergründe lassen sich jetzt **mit Freunden teilen**.',
    'Улучшена **работа расширения**.': 'Die **Erweiterung funktioniert** jetzt besser.',
    'Добавлен **финский язык**.': '**Finnisch** hinzugefügt.',
  }),
});
