// French FACEIT-page strings: `keys` by message id, `literals` by Russian source text.
// Format is enforced by scripts/check-extension-translations.mjs.
(globalThis.FES_CONTENT_TRANSLATIONS ||= {}).fr = Object.freeze({
  keys: Object.freeze({
    title: 'Matchs en commun avec {nickname}',
    preparing: 'Préparation de l’historique des rencontres...',
    setupRequired: 'Configuration requise',
    setupRequiredBody: 'Connectez-vous à FACEIT pour que l’extension puisse détecter votre pseudo.',
    ownProfile: 'C’est votre profil',
    ownProfileBody: 'Ouvrez le profil d’un autre joueur pour voir vos matchs en commun.',
    loadingDetails: 'Chargement des détails des matchs {loaded}/{total}...',
    loadingProgress: 'Chargés : {loaded}/{total}',
    noMatches: 'Aucun match en commun trouvé',
    noMatchesBody: 'Aucun match en commun avec {nickname} n’a été trouvé.',
    loadFailed: 'Impossible de charger les stats',
    matches: 'Matchs',
    wins: 'Victoires',
    winrate: 'Winrate',
    sameTeam: 'Même équipe',
    opposite: 'Adversaires',
    sharedMatches: 'Matchs en commun',
    teammate: 'Coéquipier',
    opponent: 'Adversaire',
    showAll: 'Tout afficher',
    hide: 'Masquer',
    match: 'Match',
    encounterKicker: 'Historique des rencontres',
    demoUploadKicker: 'Labo démos',
    demoUploadTitle: 'Vos imports de démos',
    demoUploadDropTitle: 'Glissez votre démo ici',
    demoUploadDropHint: 'ou cliquez pour parcourir · .dem .zst .gz jusqu’à 300 Mo',
    demoUploadWaiting: 'Glissez votre démo ici ou cliquez pour parcourir',
    demoUploadCheckingBackend: 'Vérification du serveur d’import de démos...',
    demoUploadBackendUnavailable: 'Le serveur d’import de démos n’est pas encore déployé',
    demoUploadBackendNotDeployed: 'Le serveur d’import de démos n’est pas encore déployé',
    demoUploadLimit: 'Limite',
    demoUploadQueue: 'File d’attente',
    demoUploadParse: 'Analyse',
    demoUploadResult: 'Résultat',
    audioChatSend: 'Envoyer un audio',
    audioChatDraft:
      'Le texte a changé ou une autre pièce jointe est sélectionnée. Votre brouillon est conservé.',
    audioChatPopup: 'Ouvrez l’extension depuis la barre d’outils du navigateur → Sons.',
    audioChatFailed: 'Impossible d’envoyer l’audio.',
    audioChatUnknown:
      'Le résultat de l’envoi est inconnu. Tout nouvel envoi est bloqué jusqu’à confirmation.',
    audioChatCooldown: 'Renvoyer dans {seconds} s',
    audioChatPlay: 'Lecture',
    audioChatPause: 'Pause',
    audioChatSeek: 'Position de lecture',
    audioChatSeconds: 's',
    audioChatBlocked:
      'Le navigateur a bloqué la lecture automatique. Appuyez sur Lecture pour activer le son.',
    demoUploadTooLarge: 'La démo dépasse la limite de traitement. Maximum : {limit}',
    demoUploadFailedShort: 'échec',
    demoUploadBackendFailed: 'Erreur du serveur pendant l’import de la démo',
    demoUploadFailed: 'Échec de l’import',
    demoUploadParseFailed: 'Échec de l’analyse',
    demoUploadExpired: 'L’import a expiré avant le traitement',
    demoUploadStorageFull: 'Le stockage des imports est plein',
    demoUploadBusy: 'Un autre import de démo est encore en cours de traitement',
    demoUploadApiUnavailable: 'L’API d’import de démos est indisponible',
    demoUploadStatusGone: 'Le statut de l’import n’est plus disponible',
    demoUploadSessionExpired: 'La session d’import a expiré',
    demoUploadConnectFaceit:
      'Connectez votre compte FACEIT dans les paramètres de l’extension pour importer des démos',
    demoUploadReconnectFaceit: 'Reconnectez votre compte FACEIT dans les paramètres de l’extension',
    demoUploadUnavailable: 'L’import de démos est temporairement indisponible',
    demoUploadOwnProfileOnly: 'L’import de démos n’est disponible que sur votre propre profil',
    demoUploadRateLimited: 'Trop de tentatives d’import — réessayez plus tard',
    demoUploadPlayerNotFound: 'Profil FACEIT introuvable ; vérifiez le pseudo',
    demoUploadFileName: 'Utilisez .dem, .dem.zst, .zst ou .dem.gz',
    demoUploadFileType: 'Type de fichier de démo non pris en charge',
    demoUploadOpenOwnProfile: 'Ouvrez votre propre profil FACEIT',
    demoUploadFromOwnProfile: 'Importez les démos depuis votre propre profil FACEIT',
    demoUploadNotConfigured:
      'Le serveur d’import de démos n’est pas configuré pour cette extension',
    demoUploadRouteNotFound: 'Route d’import ou profil FACEIT introuvable',
    demoUploadUnknownFailure:
      'Échec de l’import : {reason}. Vérifiez le format du fichier (.dem/.zst/.gz jusqu’à 300 Mo) et réessayez',
    demoUploadRetrying: 'Petit souci de traitement — nouvelle tentative ({attempts} sur {max})',
    demoUploadFailedPermanently: 'L’import a définitivement échoué',
    demoUploadResultSummary: '{map} · {players} joueurs · {samples} échantillons',
    demoUploadDeduped: 'déjà traité',
    demoHeatmapNoPositions: 'Aucune position en jeu pour {side}',
    demoHeatmapSummary:
      'Positions en jeu après le freeze time : {samples} · Rounds : {rounds} · Cellules de heatmap : {cells} · Morts : {deaths}',
    demoHeatmapTitle: 'Heatmap de la démo {side}',
    profileKicker: 'Statistiques du joueur',
    profileStatsFor: '{nickname}',
    profileLoading: 'Chargement des stats du profil...',
    profileLoadingProgress: 'Chargement des stats {loaded}/{total}...',
    compareWithMine: 'Comparer',
    compareMine: 'Moi',
    compareLoading: 'Chargement...',
    compareSetupRequired: 'Connectez-vous à FACEIT',
    periodLabel: 'Nombre de matchs',
    mapStats: 'Statistiques par map',
    mapStatsWaiting: 'En attente des stats des joueurs sur {period} matchs...',
    mapStatsLoading: 'Chargement des statistiques par map...',
    mapStatsUnavailable:
      'Impossible de charger les maps. Cliquez sur le nombre de matchs pour réessayer.',
    serverConnectionErrorBody:
      'Les statistiques par map sont temporairement indisponibles. Nous réessaierons plus tard.',
    mapPlayerBreakdown: 'Détail des maps par joueur',
    forecastTitle: 'Pronostic du match',
    forecastTeamFallback: 'Équipe {number}',
    forecastAvgElo: 'ELO moyen',
    forecastParty: 'Groupe {groups}',
    forecastSolo: 'Sans groupe',
    forecastPartyAria: 'Groupes dans l’équipe, joueurs : {groups}',
    forecastEloGap: 'Écart d’ELO',
    forecastEloAria:
      'Environ plus {win} ELO en cas de victoire et moins {loss} ELO en cas de défaite',
    forecastChanceAria:
      'Chances de victoire : {first} {firstPercent} %, {second} {secondPercent} %',
    levelProgressTitle: 'Progression de niveau',
    levelProgressToNext: '{elo} ELO avant le niveau {level}',
    levelProgressMax: 'Niveau maximum',
    levelProgressTopPlace: '{place}e place du top 1000 {region}',
    levelProgressTopGap: '{elo} ELO avant le top 1000 {region}',
    noMapPlayerBreakdown: 'Aucune donnée joueur',
    playerColumn: 'Joueur',
    mapsColumn: 'M',
    winsColumn: 'V',
    wrColumn: 'WR',
    kdColumn: 'KD',
    skillLevel: 'Niveau',
    elo: 'Elo',
    kills: 'Kills',
    selectReportPlayer: 'Choisir',
    unselectReportPlayer: 'Choisi',
    reportSelected: 'Choisis',
    sendReport: 'Envoyer',
    reportPanelTitle: 'Signalements de joueurs',
    reportReasonGriefing: 'Anti-jeu',
    reportReasonCheating: 'Triche',
    reportReasonSmurfing: 'Smurf',
    reportReasonToxicity: 'Toxicité',
    reportDone: 'Signalement envoyé',
    reportFailed: 'Échec du signalement',
    reportSending: 'Envoi...',
    playerNote: 'Note sur le joueur',
    playerNotePlaceholder: 'Note sur le joueur',
    save: 'Enregistrer',
    clear: 'Effacer',
    close: 'Fermer',
    testChat: 'Chat de test',
    insightsTitle: 'Statistiques de {nickname}',
    insightsWinShort: 'V',
    insightsLossShort: 'D',
    insightsStreakWinShort: '{count}V',
    insightsStreakLossShort: '{count}D',
    insightsRecentSr: 'Derniers matchs : {wins} victoires sur {total}',
    insightsStreakWin: 'Série de victoires : {count}',
    insightsStreakLoss: 'Série de défaites : {count}',
    insightsToday: 'Aujourd’hui',
    insightsYesterday: 'Hier',
    insightsDayShort: '{day} : {verdict}',
    insightsDaySr:
      '{day} : {verdict}. Matchs : {games}, victoires : {wins}, K/D {kd}, K/R {kr}, dispersion du K/D {spread} %',
    insightsVerdictStrong: 'très fort',
    insightsVerdictConsistent: 'régulier',
    insightsVerdictPeaks: 'avec des pics',
    insightsVerdictUneven: 'irrégulier',
    insightsVerdictWeak: 'faible',
    insightsRatingShort: 'Rating {rating}',
    insightsRwsShort: 'RWS {rws}',
    insightsRatingSr: 'FACEIT Rating {rating} sur les {matches} derniers matchs',
    insightsRatingRwsSr: 'FACEIT Rating {rating}, RWS {rws} sur les {matches} derniers matchs',
    insightsTrendUp: 'K/D sur 10 matchs {short} — plus élevé que sur {matches} ({long})',
    insightsTrendDown: 'K/D sur 10 matchs {short} — plus bas que sur {matches} ({long})',
    insightsTrendFlat: 'K/D sur 10 matchs {short} — identique à {matches} matchs ({long})',
    insightsRoleSr: 'Rôle : {role}',
    insightsRoleHint: 'Approximatif, d’après les statistiques FACEIT globales',
    insightsPeakShort: 'Max {elo}',
    insightsPeakSr: 'ELO maximal en CS2 : {elo}',
    roleSniper: 'Sniper',
    roleEntry: 'Entry',
    roleClutcher: 'Clutcher',
    roleSupport: 'Support',
    roleRifler: 'Rifler',
    vetoAutoBanTitle: 'Auto-ban au veto',
    vetoAutoBanToast:
      'Auto-ban : {name} dans {seconds} s. Appuyez sur « Annuler » pour choisir vous-même.',
    vetoAutoBanCountdown: '{seconds} s',
    vetoAutoBanCancel: 'Annuler',
    vetoAutoBanDone: 'Banni : {name}',
  }),
  literals: Object.freeze({
    'Создаём сессию загрузки': 'Création de la session d’import',
    'Бэкенд не справился с созданием сессии загрузки':
      'Erreur du serveur lors de la création de la session d’import',
    'Загружаем демо': 'Import de la démo',
    'Бэкенд не справился с подготовкой загрузки':
      'Erreur du serveur lors de la préparation de l’import',
    'Проверяем статус': 'Vérification du statut',
    'Бэкенд не справился с проверкой статуса загрузки':
      'Erreur du serveur lors de la vérification du statut de l’import',
    'Обработка / парсинг': 'Traitement / analyse',
    'В процессе': 'LIVE',
    Винрейт: 'Winrate',
    'Последние результаты': 'Forme récente',
    'Команда A': 'Équipe A',
    'Команда B': 'Équipe B',
    Убийства: 'Kills',
    Смерти: 'Morts',
    загрузка: 'import',
    ошибка: 'échec',
    'в очереди': 'en file d’attente',
    обработка: 'traitement',
    готово: 'prêt',
    загружено: 'importé',
    ожидание: 'en attente',
    активно: 'actif',
    'готово полностью': 'terminé entièrement',
    завершено: 'terminé',
    'Сторона T': 'Côté T',
    'Сторона CT': 'Côté CT',
    Кастомизация: 'Personnalisation',
    'Библиотека фонов': 'Bibliothèque de fonds',
    'Скопировать — войдите в расширении': 'Copier — connectez-vous dans l’extension',
    'Скопировать настройки': 'Copier les paramètres',
    'Откройте поп-ап расширения и войдите в FACEIT':
      'Ouvrez la fenêtre de l’extension et connectez-vous à FACEIT',
    'Скопировать настройки профиля?': 'Copier les paramètres du profil ?',
    'Будут скопированы фон и заданные настройки оформления. Ваш режим, шрифт и личные настройки сохранятся.':
      'Le fond et les paramètres d’apparence définis seront copiés. Votre mode, votre police et vos paramètres personnels seront conservés.',
    Отмена: 'Annuler',
    Скопировать: 'Copier',
    'Расширение обновлено — перезагружаем страницу…':
      'Extension mise à jour — rechargement de la page…',
    'Копируем…': 'Copie…',
    'Не удалось скопировать': 'Impossible de copier',
    'Владелец запретил копирование': 'Le propriétaire a désactivé la copie',
    'Слишком часто — попробуйте через минуту': 'Trop de requêtes — réessayez dans une minute',
    'Расширение обновлено — перезагрузите страницу': 'Extension mise à jour — rechargez la page',
    'Прокрутка профиля': 'Défilement du profil',
    'Не удалось создать ночное небо': 'Impossible de créer le ciel nocturne',
    'нет heatmap': 'pas de heatmap',
    'Плотность позиций: мало -> много': 'Densité des positions : faible -> forte',
    'Килл: где умер враг': 'Kill : lieu de la mort de l’ennemi',
    'Смерть: где умер игрок': 'Mort : lieu de la mort du joueur',
    'Серый: freeze-time не учитывается': 'Gris : freeze time non pris en compte',
    Игрок: 'Joueur',
    'Для этого демо или выбранного игрока нет per-player heatmap. Запустите reparse или откройте более новую обработку демо.':
      'Aucune heatmap par joueur n’est disponible pour cette démo ou ce joueur. Relancez l’analyse ou ouvrez un traitement plus récent de la démo.',
    'FACEIT Absolute обновлено. Обновите вкладку FACEIT и нажмите «Кастомизация» снова.':
      'FACEIT Absolute a été mis à jour. Rechargez l’onglet FACEIT et cliquez à nouveau sur « Personnalisation ».',
    'Не удалось открыть настройки фона. Откройте FACEIT Absolute через значок расширения.':
      'Impossible d’ouvrir les paramètres du fond. Ouvrez FACEIT Absolute via l’icône de l’extension.',
    Ошибка: 'Erreur',
    'Поддерживаются только JPG, PNG, WebP, GIF и MP4':
      'Seuls les formats JPG, PNG, WebP, GIF et MP4 sont pris en charge',
    'Анимация должна быть не больше 100 МБ': 'L’animation ne doit pas dépasser 100 Mo',
    'Готовим...': 'Préparation...',
    'Видео-превью недоступно': 'Aperçu vidéo indisponible',
    'В видео должен помещаться кадр 16:9 шириной от 720 px':
      'La vidéo doit contenir un cadre 16:9 d’au moins 720 px de large',
    'Видео должно быть не больше 40 мегапикселей в кадре':
      'Les images de la vidéo ne doivent pas dépasser 40 mégapixels',
    'Видео должно быть не длиннее 10 минут': 'La vidéo ne doit pas dépasser 10 minutes',
    'Видео: выберите отрезок до 30 секунд · до 1080p, 30 FPS и 20 МиБ':
      'Vidéo : choisissez jusqu’à 30 secondes · jusqu’à 1080p, 30 FPS et 20 Mio',
    'Видео должно быть не больше 50 МиБ': 'La vidéo ne doit pas dépasser 50 Mio',
    'Видео должно быть не больше 3840 × 2160 px или вертикального эквивалента':
      'La vidéo ne doit pas dépasser 3840 × 2160 px ou l’équivalent en portrait',
    'JPG, PNG, GIF, WebP · MP4 до 50 МиБ': 'JPG, PNG, GIF, WebP · MP4 jusqu’à 50 Mio',
    'до 30 c': 'jusqu’à 30 s',
    'до 60 c, со звуком': 'jusqu’à 60 s, avec son',
    'до 60 c, без звука': 'jusqu’à 60 s, sans son',
    'Оставить звук': 'Garder le son',
    'Музыка профиля': 'Musique du profil',
    'Включить звук профиля': 'Activer le son du profil',
    'Выключить звук профиля': 'Couper le son du profil',
    Громкость: 'Volume',
    'В анимации должен помещаться кадр 16:9 шириной от 720 px':
      'L’animation doit contenir un cadre 16:9 d’au moins 720 px de large',
    'Анимация: выбранный отрезок, кадр по центру 16:9':
      'Animation : segment choisi, cadre 16:9 centré',
    'Точное превью отрезка недоступно; сервер применит выбранные границы':
      'Aperçu exact du segment indisponible ; le serveur appliquera les limites choisies',
    'Точное превью и длительность недоступны; начало и длину проверит сервер':
      'Aperçu exact et durée indisponibles ; le serveur vérifiera le début et la longueur',
    'Файл должен быть не больше 100 МБ': 'Le fichier ne doit pas dépasser 100 Mo',
    'Изображение должно быть не больше 40 мегапикселей':
      'L’image ne doit pas dépasser 40 mégapixels',
    'Кадр 16:9': 'Cadre 16:9',
    'Не удалось прочитать MP4': 'Impossible de lire le MP4',
    'Анимация должна содержать от 1 до 480 кадров': 'L’animation doit contenir de 1 à 480 images',
    'Анимация должна быть не больше 40 мегапикселей в кадре':
      'Les images de l’animation ne doivent pas dépasser 40 mégapixels',
    'Анимация должна быть не длиннее 10 минут': 'L’animation ne doit pas dépasser 10 minutes',
    'Подготовка отменена': 'Préparation annulée',
    'Сохраняем...': 'Enregistrement...',
    'Аккаунт изменился. Выберите файл заново.':
      'Le compte a changé. Choisissez à nouveau le fichier.',
    'Фон выбран': 'Fond sélectionné',
    'Подключите FACEIT аккаунт': 'Connectez votre compte FACEIT',
    'Аккаунт изменился. Дождитесь загрузки настроек и повторите сохранение.':
      'Le compte a changé. Attendez le chargement des paramètres et enregistrez à nouveau.',
    'Сервис загрузки вернул неверный размер части':
      'Le service d’import a renvoyé une taille de fragment invalide',
    'Сохранение не подтверждено. Проверьте статус профиля перед новой загрузкой.':
      'L’enregistrement n’a pas été confirmé. Vérifiez le statut du profil avant un nouvel import.',
    'Ошибка загрузки': 'Erreur d’import',
    'Соединение загрузки прервано': 'Connexion d’import interrompue',
    'Перетащите изображение или видео сюда, либо выберите файл':
      'Déposez une image ou une vidéo ici, ou choisissez un fichier',
    'Не удалось подготовить фон до допустимого размера':
      'Impossible de ramener le fond à une taille autorisée',
    'Изображение повреждено или не читается': 'L’image est endommagée ou illisible',
    'Не удалось загрузить оформление профиля':
      'Impossible de charger la personnalisation du profil',
    'Загружаем оформление профиля…': 'Chargement de la personnalisation du profil…',
    'Дождитесь загрузки настроек подключённого аккаунта.':
      'Attendez le chargement des paramètres du compte connecté.',
    'Редактор фона профиля': 'Éditeur du fond de profil',
    'JPG, PNG, GIF, WebP, MP4 · до 100 МБ': 'JPG, PNG, GIF, WebP, MP4 · jusqu’à 100 Mo',
    'Выбрать файл': 'Choisir un fichier',
    Понятно: 'Compris',
    'Перетащите рамку 16:9, тяните край или угол для размера':
      'Déplacez le cadre 16:9 ; tirez un bord ou un coin pour le redimensionner',
    'Рамка кадра 16:9': 'Cadre de recadrage 16:9',
    'Стрелки двигают рамку. Shift + ↑ увеличивает, Shift + ↓ уменьшает.':
      'Les flèches déplacent le cadre. Shift + ↑ l’agrandit, Shift + ↓ le réduit.',
    Начало: 'Début',
    'Фон профиля': 'Fond du profil',
    'Загрузка фона': 'Import du fond',
    Закрыть: 'Fermer',
    'Примерка FACEIT Absolute': 'Essai FACEIT Absolute',
    'Примерка недоступна': 'Essai indisponible',
    'Видите только вы. Чтобы сохранить фон,': 'Vous seul le voyez. Pour garder ce fond,',
    'подключите FACEIT в расширении': 'connectez FACEIT dans l’extension',
    'Фон сбросится при обновлении страницы. Чтобы этого не произошло, пожалуйста,':
      'Le fond sera réinitialisé au rechargement de la page. Pour le garder,',
    'установите его': 'appliquez-le',
    'Фон установлен': 'Fond appliqué',
    'Он останется после обновления страницы.': 'Il restera après le rechargement de la page.',
    'Так может выглядеть ваш профиль': 'Voici à quoi pourrait ressembler votre profil',
    'Это фон из библиотеки FACEIT Absolute. Пока его видите только вы.':
      'Ce fond vient de la bibliothèque FACEIT Absolute. Pour l’instant, vous seul le voyez.',
    'Установить этот фон': 'Appliquer ce fond',
    'Выбрать другой': 'En choisir un autre',
    'Не удалось установить фон': 'Impossible d’appliquer le fond',
    'Примерка устарела. Примерьте фон ещё раз.': 'L’essai a expiré. Essayez à nouveau le fond.',
    'Подключите FACEIT в расширении заново и попробуйте ещё раз.':
      'Reconnectez FACEIT dans l’extension et réessayez.',
    'Этот фон доступен с FACEIT Absolute Premium.': 'Ce fond nécessite FACEIT Absolute Premium.',
    'Предыдущее изменение фона ещё не завершилось. Примерьте фон ещё раз чуть позже.':
      'Le changement de fond précédent n’est pas encore terminé. Réessayez le fond un peu plus tard.',
    'Расширение подключено к другому аккаунту FACEIT. Примерьте фон ещё раз.':
      'L’extension est connectée à un autre compte FACEIT. Essayez à nouveau le fond.',
    'Попробуйте ещё раз на странице библиотеки фонов.':
      'Réessayez depuis la page de la bibliothèque de fonds.',
    'Войдите на FACEIT, чтобы примерить фон.': 'Connectez-vous à FACEIT pour essayer un fond.',
    'Не удалось загрузить фон для примерки.': 'Impossible de charger le fond à essayer.',
    'Включите FACEIT Absolute, чтобы примерить фон.':
      'Activez FACEIT Absolute pour essayer un fond.',
    Заменить: 'Remplacer',
    'Воспроизвести отрезок': 'Lire le segment',
    'Приостановить отрезок': 'Mettre l’extrait en pause',
    Отрезок: 'Segment',
    'Начало отрезка': 'Début du segment',
    'Конец отрезка': 'Fin du segment',
    Конец: 'Fin',
    'Потяните границы или укажите время вручную':
      'Tirez les bornes ou saisissez les temps à la main',
    'Ход публикации': 'Progression de la publication',
    Загрузка: 'Import',
    Обработка: 'Traitement',
    Готово: 'Terminé',
    'Кнопки временно недоступны. Дождитесь завершения обработки.':
      'Les commandes sont temporairement désactivées. Attendez la fin du traitement.',
    Опубликовать: 'Publier',
    'Проверить статус': 'Vérifier le statut',
    Видео: 'Vidéo',
    Анимация: 'Animation',
    Изображение: 'Image',
    '{duration} с выбрано': '{duration} s sélectionnées',
    'Готовим файл': 'Préparation du fichier',
    'Не удалось подготовить файл за 30 секунд. Попробуйте другой файл.':
      'Le fichier n’a pas pu être préparé en 30 secondes. Essayez un autre fichier.',
    'Подготовка…': 'Préparation…',
    'Загружаем файл': 'Import du fichier',
    'Загрузка…': 'Import…',
    'Обрабатываем фон': 'Traitement du fond',
    'Обработка…': 'Traitement…',
    'Фон опубликован': 'Fond publié',
    'Передано {sent} из {total} МиБ': '{sent} Mio sur {total} transférés',
    'Подготавливаем выбранный отрезок': 'Préparation du segment choisi',
    'Подготавливаем кадр': 'Préparation du cadre',
    'Сохранение отклонено. Вы можете опубликовать фон снова.':
      'La publication a été refusée. Vous pouvez publier le fond à nouveau.',
    'Проверьте фон профиля перед новой публикацией.':
      'Vérifiez le fond de votre profil avant de publier à nouveau.',
    Длина: 'Durée',
    'до 8 c': 'jusqu’à 8 s',
    Сохранить: 'Enregistrer',
    'Все изменения': 'Tous les changements',
    'FACEIT Absolute обновлён до': 'FACEIT Absolute mis à jour vers la version',
    'Откройте расширение через его значок в браузере и выберите «Информация»':
      'Ouvrez l’extension via son icône dans le navigateur et choisissez « Informations »',
    'В библиотеке теперь доступны [фоны со звуком](librarySound), настройки [проигрывания музыки](general#profileMusicMode) прилагаются.':
      'La bibliothèque propose désormais des [fonds avec son](librarySound), avec les réglages de [lecture de la musique](general#profileMusicMode).',
    'Большое обновление [статистики в лобби](statistics#statistics-lobby-settings): предматчевая форма игрока, результаты последних игр, максимальный рейтинг, роль игрока, RWS, прогноз матча.':
      'Grosse mise à jour des [statistiques du lobby](statistics#statistics-lobby-settings) : forme d’avant-match, derniers résultats, classement maximal, rôle du joueur, RWS et pronostic du match.',
    'Расширение [локализовано](general#extensionLanguageSelect) на 14 языках.':
      'L’extension est [traduite](general#extensionLanguageSelect) en 14 langues.',
    'Под аватарку теперь можно добавить [прогресс уровня](statistics#statisticsLevelProgressEnabled).':
      'Vous pouvez désormais ajouter la [progression de niveau](statistics#statisticsLevelProgressEnabled) sous votre avatar.',
    'Добавлена функция [автобана карт](maps#vetoAutoBanEnabled) в лобби.':
      'Ajout de l’[auto-ban des cartes](maps#vetoAutoBanEnabled) dans le lobby.',
    'К [сообщениям в чате](maps#autoTeamChatMessageEnabled) теперь можно **добавлять изображения**.':
      'Les [messages du chat](maps#autoTeamChatMessageEnabled) peuvent désormais **contenir des images**.',
    'Настроек стало **очень много**, поэтому теперь есть [поиск](search) по ним.':
      'Les réglages sont désormais **très nombreux**, vous pouvez donc les [rechercher](search).',
    'Доступна [история обращений](info#feedbackHistory), в которую теперь будут приходить ответы.':
      'L’[historique des demandes](info#feedbackHistory) est disponible et recevra désormais les réponses.',
    'Добавлены [дополнительные настройки](background#customizationLevelColors) кастомизации профиля.':
      'Ajout de [réglages supplémentaires](background#customizationLevelColors) pour personnaliser le profil.',
    'Добавлена возможность включить **внешнее свечение** у [обводки](background#profileBackgroundOutlineGlow) и [текста](background#profileBackgroundTextGlow).':
      'Vous pouvez désormais activer une **lueur extérieure** sur le [contour](background#profileBackgroundOutlineGlow) et le [texte](background#profileBackgroundTextGlow).',
    '**Исправлено**: улучшена оптимизация библиотеки фонов.':
      '**Corrigé** : meilleures performances de la bibliothèque de fonds.',
    '**Исправлено**: улучшена работа FACEIT с расширением.':
      '**Corrigé** : FACEIT fonctionne mieux avec l’extension.',
    '**Исправлено**: прочие фиксы и улучшения.':
      '**Corrigé** : autres corrections et améliorations.',
    'Новая **обработка фонов**: видео стали чётче, а изображения теперь сохраняются в разрешении до 1080p вместо прежних 720p. Действует только на [новые загрузки](background#profileBackgroundFileLabel)':
      'Nouveau **traitement des fonds** : les vidéos sont plus nettes et les images conservent désormais jusqu’à 1080p au lieu de 720p. Ne s’applique qu’aux [nouveaux envois](background#profileBackgroundFileLabel)',
    'Обновлено [меню загрузки](background#customizationBackground) фона':
      '[Menu d’envoi](background#customizationBackground) du fond repensé',
    'Добавлена [автоотправка звуков](audio#fesAudioAutoSendTeam) при заходе в лобби':
      '[Envoi automatique de sons](audio#fesAudioAutoSendTeam) à l’entrée dans le lobby',
    'Добавлено [автоподключение](general#autoConnectServer) к матчу из лобби':
      '[Connexion automatique](general#autoConnectServer) au match depuis le lobby',
    'У **клантегов** теперь можно выбрать [расположение](background#clanTagPlacement) и [размер шрифта](background#clanTagFontSize)':
      'Vous pouvez désormais choisir la [position](background#clanTagPlacement) et la [taille de police](background#clanTagFontSize) des **tags de clan**',
    'Добавлен [режим энергосбережения](general#matchPowerSavingMode): во время матча работа расширения **останавливается** частично или полностью':
      'Nouveau [mode d’économie d’énergie](general#matchPowerSavingMode) : pendant un match, l’extension **s’arrête** en partie ou complètement',
    'В [библиотеке фонов](background#profileLibrarySection) появился выбор сортировки':
      'La [bibliothèque de fonds](background#profileLibrarySection) propose désormais un choix de tri',
    '**Исправлено**: [чёрно-белый режим](background#profileBackgroundDesaturate) работает правильно, в том числе с включённой [обводкой результатов матчей](background#profileBackgroundMatchHistoryResultOutlines)':
      '**Corrigé** : le [mode noir et blanc](background#profileBackgroundDesaturate) fonctionne correctement, y compris avec les [contours des résultats de match](background#profileBackgroundMatchHistoryResultOutlines) activés',
    '**Исправлено**: [шрифт на кнопке «Найти матч»](background#matchmakingButtonText) подстраивается под размер кнопки и длину своего текста':
      '**Corrigé** : la [police du bouton « Trouver un match »](background#matchmakingButtonText) s’adapte à la taille du bouton et à la longueur de votre texte',
    '**Исправлено**: множественные подвисания расширения':
      '**Corrigé** : plusieurs blocages de l’extension',
    '**Исправлено**: общие улучшения производительности и обработки элементов FACEIT':
      '**Corrigé** : améliorations générales des performances et du traitement des éléments FACEIT',
    'В [библиотеке](background#profileLibrarySection) теперь действует **автоматический режим предпросмотра фонов**: если монитор небольшой и плитки слишком крупные, предпросмотр показывает отдельную область изображения':
      'La [bibliothèque](background#profileLibrarySection) dispose désormais d’un **mode d’aperçu automatique des fonds** : sur un petit écran où les vignettes sont trop grandes, l’aperçu montre une zone distincte de l’image',
    'Добавлена полноценная **кастомизация лобби**: цвета, прозрачность, [скрытие блоков](background#visibilityLobbyTab)':
      '**Personnalisation complète du lobby** : couleurs, transparence, [masquage des blocs](background#visibilityLobbyTab)',
    'Добавлены [клантеги](background#customizationClanTags): любое название и любой цвет. Для стримеров есть [отключение отображения](background#clanTagVisibilityScope) чужих клантегов':
      'Ajout des [tags de clan](background#customizationClanTags) : n’importe quel nom et n’importe quelle couleur. Les streamers peuvent [désactiver l’affichage](background#clanTagVisibilityScope) des tags de clan des autres',
    'Длительность загружаемых видео **увеличена** с 8 до 30 секунд':
      'Durée des vidéos envoyées **augmentée** de 8 à 30 secondes',
    'Теперь кнопку «Найти матч» можно [переименовать](background#matchmakingButtonText)':
      'Vous pouvez désormais [renommer](background#matchmakingButtonText) le bouton « Trouver un match »',
    'Добавлена [автоотправка логов при сбое](info#autoErrorReportsEnabled). В логах **нет важных данных** FACEIT: они касаются только расширения и помогают быстрее исправлять баги':
      'Nouvel [envoi automatique des journaux en cas d’erreur](info#autoErrorReportsEnabled). Les journaux ne contiennent **aucune donnée sensible** de FACEIT : ils ne concernent que l’extension et aident à corriger les bugs plus vite',
    '**Исправлено**: при переходе из лобби в профиль чёрный фон больше не перекрывает свой фон профиля':
      '**Corrigé** : en passant du lobby à un profil, un fond noir ne recouvre plus le fond personnalisé',
    '**Исправлено**: [автопик позиций](maps#matchSettingsMaps) при входе в лобби и после выбора карты':
      '**Corrigé** : [choix automatique des positions](maps#matchSettingsMaps) à l’entrée dans le lobby et après le choix de la carte',
    '**Исправлено**: небольшие баги, общие улучшения производительности':
      '**Corrigé** : petits bugs et améliorations générales des performances',
    '**Фон профиля** больше не перезагружается при переходе между своим профилем, главной, поиском матча и лобби; собственный фон подхватывается сразу и кэшируется браузером.':
      'L’**arrière-plan du profil** ne se recharge plus lors du passage entre votre profil, l’accueil, le matchmaking et le salon ; votre propre arrière-plan se charge immédiatement et est mis en cache par le navigateur.',
    '**Быстрее профиль и лобби**: ускорена отрисовка фона и акцентов профиля, объединены запросы статистики за 5/10/20 матчей, недавняя форма больше не задерживает остальные данные, исправлен опрос прогноза.':
      '**Profil et salon plus rapides** : rendu de l’arrière-plan et des accents du profil accéléré, requêtes de statistiques sur 5/10/20 matchs regroupées, la forme récente ne retarde plus les autres données et l’interrogation de prévision a été corrigée.',
    '**Исправлено**: повторная попытка загрузки фона после сбоя и корректный статус при повторном использовании видео.':
      '**Corrigé** : nouvelle tentative de chargement de l’arrière-plan après une erreur et statut exact lors de la réutilisation d’une vidéo.',
    '**Исправлено**: защита всплывающего окна расширения от неполной загрузки (в том числе в Edge) и устранена ошибка [автоподключения](general#autoConnectServer) в старых вкладках после обновления.':
      '**Corrigé** : protection de la fenêtre contextuelle de l’extension contre un chargement incomplet (y compris dans Edge) et correction d’une erreur de [connexion automatique](general#autoConnectServer) dans les anciens onglets après une mise à jour.',
    '**Исправлено**: очистка таймеров и медиаресурсов, кэш и квоты звуков и прочие исправления стабильности.':
      '**Corrigé** : nettoyage des minuteurs et ressources multimédias, cache et quotas audio et autres correctifs de stabilité.',
    'Расширение **адаптировано под новый интерфейс** FACEIT.':
      'L’extension a été **adaptée à la nouvelle interface** de FACEIT.',
    'Улучшена **производительность**.': 'Meilleures **performances**.',
    'Различные **мелкие улучшения**.': 'Diverses **petites améliorations**.',
    '**Исправлено**: после обновления сайта FACEIT вместо фона профиля отображался чёрный экран.':
      '**Corrigé** : après une mise à jour du site FACEIT, un écran noir apparaissait à la place du fond de profil.',
    'Поделиться стилем': 'Partager le style',
    'Чтобы видеть мой фон и клан-тег в лобби':
      'Pour voir mon fond et mon tag de clan dans le salon',
    'Ссылка скопирована': 'Lien copié',
    'Небольшие улучшения **визуала** и **производительности**.':
      'Petites améliorations **visuelles** et de **performances**.',
    'Теперь фоном можно **поделиться с друзьями**.':
      'Vous pouvez désormais **partager un fond avec vos amis**.',
    'Улучшена **работа расширения**.': '**Fonctionnement de l’extension** amélioré.',
    'Добавлен **финский язык**.': 'Ajout de la **langue finnoise**.',
  }),
});
