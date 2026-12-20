// Spanish FACEIT-page strings: `keys` by message id, `literals` by Russian source text.
// Format is enforced by scripts/check-extension-translations.mjs.
(globalThis.FES_CONTENT_TRANSLATIONS ||= {}).es = Object.freeze({
  keys: Object.freeze({
    title: 'Partidas en común con {nickname}',
    preparing: 'Preparando el historial de enfrentamientos...',
    setupRequired: 'Falta configurar',
    setupRequiredBody: 'Inicia sesión en FACEIT para que la extensión detecte tu nick.',
    ownProfile: 'Este es tu perfil',
    ownProfileBody: 'Abre el perfil de otro jugador para ver su historial de partidas en común.',
    loadingDetails: 'Cargando detalles de partidas {loaded}/{total}...',
    loadingProgress: 'Cargadas {loaded}/{total}',
    noMatches: 'No hay partidas en común',
    noMatchesBody: 'No se encontraron partidas en común con {nickname}.',
    loadFailed: 'No se pudieron cargar las estadísticas',
    matches: 'Partidas',
    wins: 'Victorias',
    winrate: 'Winrate',
    sameTeam: 'Mismo equipo',
    opposite: 'Rivales',
    sharedMatches: 'Partidas en común',
    teammate: 'Compañero',
    opponent: 'Rival',
    showAll: 'Mostrar todo',
    hide: 'Ocultar',
    match: 'Partida',
    encounterKicker: 'Historial de enfrentamientos',
    demoUploadKicker: 'Laboratorio de demos',
    demoUploadTitle: 'Tus demos subidas',
    demoUploadDropTitle: 'Arrastra tu archivo de demo aquí',
    demoUploadDropHint: 'o haz clic para buscarlo · .dem .zst .gz hasta 300 MB',
    demoUploadWaiting: 'Arrastra tu archivo de demo aquí o haz clic para buscarlo',
    demoUploadCheckingBackend: 'Comprobando el servidor de subida de demos...',
    demoUploadBackendUnavailable: 'El servidor de subida de demos todavía no está desplegado',
    demoUploadBackendNotDeployed: 'El servidor de subida de demos todavía no está desplegado',
    demoUploadLimit: 'Límite',
    demoUploadQueue: 'Cola',
    demoUploadParse: 'Análisis',
    demoUploadResult: 'Resultado',
    audioChatSend: 'Enviar audio',
    audioChatDraft: 'El texto cambió o hay otro adjunto seleccionado. Tu borrador se conservó.',
    audioChatPopup: 'Abre la extensión desde la barra del navegador → Sonidos.',
    audioChatFailed: 'No se pudo enviar el audio.',
    audioChatUnknown:
      'Se desconoce el resultado del envío. Otro envío queda bloqueado hasta confirmarlo.',
    audioChatCooldown: 'Vuelve a enviar en {seconds} s',
    audioChatPlay: 'Reproducir',
    audioChatPause: 'Pausa',
    audioChatSeek: 'Posición de reproducción',
    audioChatSeconds: 's',
    audioChatBlocked:
      'El navegador bloqueó la reproducción automática. Presiona Reproducir para activar el sonido.',
    demoUploadTooLarge: 'La demo supera el límite de procesamiento. Máximo: {limit}',
    demoUploadFailedShort: 'falló',
    demoUploadBackendFailed: 'El servidor falló durante la subida de la demo',
    demoUploadFailed: 'Falló la subida',
    demoUploadParseFailed: 'Falló el análisis',
    demoUploadExpired: 'La subida expiró antes de procesarse',
    demoUploadStorageFull: 'El almacenamiento de subidas está lleno',
    demoUploadBusy: 'Todavía se está procesando otra demo',
    demoUploadApiUnavailable: 'La API de subida de demos no está disponible',
    demoUploadStatusGone: 'El estado de la subida ya no está disponible',
    demoUploadSessionExpired: 'La sesión de subida expiró',
    demoUploadConnectFaceit:
      'Conecta tu cuenta de FACEIT en la configuración de la extensión para subir demos',
    demoUploadReconnectFaceit:
      'Vuelve a conectar tu cuenta de FACEIT en la configuración de la extensión',
    demoUploadUnavailable: 'La subida de demos no está disponible por el momento',
    demoUploadOwnProfileOnly: 'Solo puedes subir demos en tu propio perfil',
    demoUploadRateLimited: 'Demasiados intentos de subida — vuelve a intentarlo más tarde',
    demoUploadPlayerNotFound: 'No se encontró el perfil de FACEIT; revisa el nick',
    demoUploadFileName: 'Usa .dem, .dem.zst, .zst o .dem.gz',
    demoUploadFileType: 'Tipo de archivo de demo no compatible',
    demoUploadOpenOwnProfile: 'Abre tu propio perfil de FACEIT',
    demoUploadFromOwnProfile: 'Sube demos desde tu propio perfil de FACEIT',
    demoUploadNotConfigured:
      'El servidor de subida de demos no está configurado para esta extensión',
    demoUploadRouteNotFound: 'No se encontró la ruta de subida o el perfil de FACEIT',
    demoUploadUnknownFailure:
      'Falló la subida: {reason}. Revisa el formato del archivo (.dem/.zst/.gz hasta 300 MB) y vuelve a intentarlo',
    demoUploadRetrying: 'Problema al procesar — reintentando (intento {attempts} de {max})',
    demoUploadFailedPermanently: 'La subida falló definitivamente',
    demoUploadResultSummary: '{map} · {players} jugadores · {samples} muestras',
    demoUploadDeduped: 'ya procesada',
    demoHeatmapNoPositions: 'No hay posiciones en vivo para {side}',
    demoHeatmapSummary:
      'Posiciones en vivo tras el freeze: {samples} · Rondas: {rounds} · Celdas del heatmap: {cells} · Muertes: {deaths}',
    demoHeatmapTitle: 'Heatmap de la demo: {side}',
    profileKicker: 'Estadísticas del jugador',
    profileStatsFor: '{nickname}',
    profileLoading: 'Cargando estadísticas del perfil...',
    profileLoadingProgress: 'Cargando estadísticas {loaded}/{total}...',
    compareWithMine: 'Comparar',
    compareMine: 'Mías',
    compareLoading: 'Cargando...',
    compareSetupRequired: 'Inicia sesión en FACEIT',
    periodLabel: 'Cantidad de partidas',
    mapStats: 'Estadísticas por mapa',
    mapStatsWaiting: 'Esperando las estadísticas del jugador de {period} partidas...',
    mapStatsLoading: 'Cargando estadísticas por mapa...',
    mapStatsUnavailable:
      'No se pudieron cargar los mapas. Haz clic en la cantidad de partidas para reintentar.',
    serverConnectionErrorBody:
      'Las estadísticas por mapa no están disponibles por el momento. Lo intentaremos más tarde.',
    mapPlayerBreakdown: 'Desglose de mapas por jugador',
    forecastTitle: 'Pronóstico de la partida',
    forecastTeamFallback: 'Equipo {number}',
    forecastAvgElo: 'ELO prom.',
    forecastParty: 'Grupo {groups}',
    forecastSolo: 'Sin grupo',
    forecastPartyAria: 'Grupos en el equipo, jugadores: {groups}',
    forecastEloGap: 'Diferencia de ELO',
    forecastEloAria: 'Unos {win} ELO más por victoria y {loss} ELO menos por derrota',
    forecastChanceAria:
      'Probabilidad de victoria: {first} {firstPercent}%, {second} {secondPercent}%',
    levelProgressTitle: 'Progreso de nivel',
    levelProgressToNext: '{elo} ELO para el nivel {level}',
    levelProgressMax: 'Nivel máximo',
    levelProgressTopPlace: 'Puesto {place} en el top 1000 de {region}',
    levelProgressTopGap: '{elo} ELO para el top 1000 de {region}',
    insightsTitle: 'Estadísticas de {nickname}',
    insightsWinShort: 'V',
    insightsLossShort: 'D',
    insightsStreakWinShort: '{count}V',
    insightsStreakLossShort: '{count}D',
    insightsRecentSr: 'Últimas partidas: {wins} victorias de {total}',
    insightsStreakWin: 'Racha de victorias: {count}',
    insightsStreakLoss: 'Racha de derrotas: {count}',
    insightsToday: 'Hoy',
    insightsYesterday: 'Ayer',
    insightsDayShort: '{day}: {verdict}',
    insightsDaySr:
      '{day}: {verdict}. Partidas: {games}, victorias: {wins}, K/D {kd}, K/R {kr}, dispersión de K/D {spread} %',
    insightsVerdictStrong: 'muy fuerte',
    insightsVerdictConsistent: 'constante',
    insightsVerdictPeaks: 'con picos',
    insightsVerdictUneven: 'irregular',
    insightsVerdictWeak: 'flojo',
    insightsRatingShort: 'Rating {rating}',
    insightsRwsShort: 'RWS {rws}',
    insightsRatingSr: 'FACEIT Rating {rating} en las últimas {matches} partidas',
    insightsRatingRwsSr: 'FACEIT Rating {rating}, RWS {rws} en las últimas {matches} partidas',
    insightsTrendUp: 'K/D en 10 partidas {short} — mayor que en {matches} ({long})',
    insightsTrendDown: 'K/D en 10 partidas {short} — menor que en {matches} ({long})',
    insightsTrendFlat: 'K/D en 10 partidas {short} — igual que en {matches} ({long})',
    insightsRoleSr: 'Rol: {role}',
    insightsRoleHint: 'Aproximado, según las estadísticas totales de FACEIT',
    insightsPeakShort: 'Máx. {elo}',
    insightsPeakSr: 'ELO máximo en CS2: {elo}',
    roleSniper: 'Francotirador',
    roleEntry: 'Entry',
    roleClutcher: 'Clutcher',
    roleSupport: 'Soporte',
    roleRifler: 'Rifler',
    vetoAutoBanTitle: 'Auto-ban en el veto',
    vetoAutoBanToast: 'Auto-ban: {name} en {seconds} s. Pulsa «Cancelar» para elegir tú.',
    vetoAutoBanCountdown: '{seconds} s',
    vetoAutoBanCancel: 'Cancelar',
    vetoAutoBanDone: 'Baneado: {name}',
    noMapPlayerBreakdown: 'Sin datos de jugadores',
    playerColumn: 'Jugador',
    mapsColumn: 'M',
    winsColumn: 'V',
    wrColumn: 'WR',
    kdColumn: 'KD',
    skillLevel: 'Nivel',
    elo: 'Elo',
    kills: 'Kills',
    selectReportPlayer: 'Seleccionar',
    unselectReportPlayer: 'Seleccionado',
    reportSelected: 'Seleccionados',
    sendReport: 'Enviar',
    reportPanelTitle: 'Reportes de jugadores',
    reportReasonGriefing: 'Griefing',
    reportReasonCheating: 'Trampas',
    reportReasonSmurfing: 'Smurf',
    reportReasonToxicity: 'Toxicidad',
    reportDone: 'Reporte enviado',
    reportFailed: 'No se pudo enviar el reporte',
    reportSending: 'Enviando...',
    playerNote: 'Nota sobre el jugador',
    playerNotePlaceholder: 'Nota sobre el jugador',
    save: 'Guardar',
    clear: 'Borrar',
    close: 'Cerrar',
    testChat: 'Probar chat',
  }),
  literals: Object.freeze({
    'Создаём сессию загрузки': 'Creando sesión de subida',
    'Бэкенд не справился с созданием сессии загрузки':
      'El servidor falló al crear la sesión de subida',
    'Загружаем демо': 'Subiendo demo',
    'Бэкенд не справился с подготовкой загрузки': 'El servidor falló al preparar la subida',
    'Проверяем статус': 'Comprobando estado',
    'Бэкенд не справился с проверкой статуса загрузки':
      'El servidor falló al comprobar el estado de la subida',
    'Обработка / парсинг': 'Procesamiento / análisis',
    'В процессе': 'EN VIVO',
    Винрейт: 'Winrate',
    'Последние результаты': 'Forma reciente',
    'Команда A': 'Equipo A',
    'Команда B': 'Equipo B',
    Убийства: 'Kills',
    Смерти: 'Muertes',
    загрузка: 'subiendo',
    ошибка: 'falló',
    'в очереди': 'en cola',
    обработка: 'procesando',
    готово: 'lista',
    загружено: 'subida',
    ожидание: 'pendiente',
    активно: 'activa',
    'готово полностью': 'completa',
    завершено: 'finalizada',
    'Сторона T': 'Lado T',
    'Сторона CT': 'Lado CT',
    Кастомизация: 'Personalización',
    'Библиотека фонов': 'Biblioteca de fondos',
    'Скопировать — войдите в расширении': 'Copiar — inicia sesión en la extensión',
    'Скопировать настройки': 'Copiar configuración',
    'Откройте поп-ап расширения и войдите в FACEIT':
      'Abre la ventana de la extensión e inicia sesión en FACEIT',
    'Скопировать настройки профиля?': '¿Copiar la configuración del perfil?',
    'Будут скопированы фон и заданные настройки оформления. Ваш режим, шрифт и личные настройки сохранятся.':
      'Se copiarán el fondo y los ajustes de apariencia indicados. Se conservarán tu modo, tu fuente y tu configuración personal.',
    Отмена: 'Cancelar',
    Скопировать: 'Copiar',
    'Расширение обновлено — перезагружаем страницу…':
      'Extensión actualizada — recargando la página…',
    'Копируем…': 'Copiando…',
    'Не удалось скопировать': 'No se pudo copiar',
    'Владелец запретил копирование': 'El dueño desactivó la copia',
    'Слишком часто — попробуйте через минуту': 'Demasiadas solicitudes — intenta en un minuto',
    'Расширение обновлено — перезагрузите страницу': 'Extensión actualizada — recarga la página',
    'Прокрутка профиля': 'Desplazamiento del perfil',
    'Не удалось создать ночное небо': 'No se pudo crear el cielo nocturno',
    'нет heatmap': 'sin heatmap',
    'Плотность позиций: мало -> много': 'Densidad de posiciones: baja -> alta',
    'Килл: где умер враг': 'Kill: dónde murió el enemigo',
    'Смерть: где умер игрок': 'Muerte: dónde murió el jugador',
    'Серый: freeze-time не учитывается': 'Gris: sin contar el freeze time',
    Игрок: 'Jugador',
    'Для этого демо или выбранного игрока нет per-player heatmap. Запустите reparse или откройте более новую обработку демо.':
      'No hay heatmap por jugador para esta demo o este jugador. Vuelve a analizarla o abre un procesamiento más reciente de la demo.',
    'FACEIT Absolute обновлено. Обновите вкладку FACEIT и нажмите «Кастомизация» снова.':
      'FACEIT Absolute se actualizó. Recarga la pestaña de FACEIT y vuelve a hacer clic en Personalización.',
    'Не удалось открыть настройки фона. Откройте FACEIT Absolute через значок расширения.':
      'No se pudo abrir la configuración del fondo. Abre FACEIT Absolute desde el ícono de la extensión.',
    Ошибка: 'Error',
    'Поддерживаются только JPG, PNG, WebP, GIF и MP4': 'Solo se admiten JPG, PNG, WebP, GIF y MP4',
    'Анимация должна быть не больше 100 МБ': 'La animación no debe superar los 100 MB',
    'Готовим...': 'Preparando...',
    'Видео-превью недоступно': 'Vista previa del video no disponible',
    'В видео должен помещаться кадр 16:9 шириной от 720 px':
      'El video debe admitir un encuadre 16:9 de al menos 720 px de ancho',
    'Видео должно быть не больше 40 мегапикселей в кадре':
      'Los fotogramas del video no deben superar los 40 megapíxeles',
    'Видео должно быть не длиннее 10 минут': 'El video no debe durar más de 10 minutos',
    'Видео: выберите отрезок до 30 секунд · до 1080p, 30 FPS и 20 МиБ':
      'Video: elige hasta 30 segundos · hasta 1080p, 30 FPS y 20 MiB',
    'Видео должно быть не больше 50 МиБ': 'El video no debe superar los 50 MiB',
    'Видео должно быть не больше 3840 × 2160 px или вертикального эквивалента':
      'El video no debe superar 3840 × 2160 px o su equivalente vertical',
    'JPG, PNG, GIF, WebP · MP4 до 50 МиБ': 'JPG, PNG, GIF, WebP · MP4 hasta 50 MiB',
    'до 30 c': 'hasta 30 s',
    'до 60 c, со звуком': 'hasta 60 s, con sonido',
    'до 60 c, без звука': 'hasta 60 s, sin sonido',
    'Оставить звук': 'Mantener el sonido',
    'Музыка профиля': 'Música del perfil',
    'Включить звук профиля': 'Activar sonido del perfil',
    'Выключить звук профиля': 'Silenciar sonido del perfil',
    Громкость: 'Volumen',
    'В анимации должен помещаться кадр 16:9 шириной от 720 px':
      'La animación debe admitir un encuadre 16:9 de al menos 720 px de ancho',
    'Анимация: выбранный отрезок, кадр по центру 16:9':
      'Animación: fragmento elegido, encuadre 16:9 centrado',
    'Точное превью отрезка недоступно; сервер применит выбранные границы':
      'No hay vista previa exacta del fragmento; el servidor aplicará los límites elegidos',
    'Точное превью и длительность недоступны; начало и длину проверит сервер':
      'No hay vista previa ni duración exactas; el servidor validará el inicio y la duración',
    'Файл должен быть не больше 100 МБ': 'El archivo no debe superar los 100 MB',
    'Изображение должно быть не больше 40 мегапикселей':
      'La imagen no debe superar los 40 megapíxeles',
    'Кадр 16:9': 'Encuadre 16:9',
    'Не удалось прочитать MP4': 'No se pudo leer el MP4',
    'Анимация должна содержать от 1 до 480 кадров':
      'La animación debe tener entre 1 y 480 fotogramas',
    'Анимация должна быть не больше 40 мегапикселей в кадре':
      'Los fotogramas de la animación no deben superar los 40 megapíxeles',
    'Анимация должна быть не длиннее 10 минут': 'La animación no debe durar más de 10 minutos',
    'Подготовка отменена': 'Preparación cancelada',
    'Сохраняем...': 'Guardando...',
    'Аккаунт изменился. Выберите файл заново.': 'La cuenta cambió. Vuelve a elegir el archivo.',
    'Фон выбран': 'Fondo seleccionado',
    'Подключите FACEIT аккаунт': 'Conecta tu cuenta de FACEIT',
    'Аккаунт изменился. Дождитесь загрузки настроек и повторите сохранение.':
      'La cuenta cambió. Espera a que cargue la configuración y vuelve a guardar.',
    'Сервис загрузки вернул неверный размер части':
      'El servicio de subida devolvió un tamaño de bloque no válido',
    'Сохранение не подтверждено. Проверьте статус профиля перед новой загрузкой.':
      'No se confirmó el guardado. Revisa el estado del perfil antes de volver a subir.',
    'Ошибка загрузки': 'Error de subida',
    'Соединение загрузки прервано': 'Se interrumpió la conexión de subida',
    'Перетащите изображение или видео сюда, либо выберите файл':
      'Suelta una imagen o un video aquí, o elige un archivo',
    'Не удалось подготовить фон до допустимого размера':
      'No se pudo ajustar el fondo al límite de tamaño',
    'Изображение повреждено или не читается': 'La imagen está dañada o no se puede leer',
    'Не удалось загрузить оформление профиля': 'No se pudo cargar la personalización del perfil',
    'Загружаем оформление профиля…': 'Cargando la personalización del perfil…',
    'Дождитесь загрузки настроек подключённого аккаунта.':
      'Espera a que cargue la configuración de la cuenta conectada.',
    'Редактор фона профиля': 'Editor del fondo del perfil',
    'JPG, PNG, GIF, WebP, MP4 · до 100 МБ': 'JPG, PNG, GIF, WebP, MP4 · hasta 100 MB',
    'Выбрать файл': 'Elegir archivo',
    Понятно: 'Entendido',
    'Перетащите рамку 16:9, тяните край или угол для размера':
      'Arrastra el encuadre 16:9; cambia su tamaño desde los bordes o las esquinas',
    'Рамка кадра 16:9': 'Encuadre de recorte 16:9',
    'Стрелки двигают рамку. Shift + ↑ увеличивает, Shift + ↓ уменьшает.':
      'Las flechas mueven el encuadre. Shift + ↑ lo agranda y Shift + ↓ lo achica.',
    Начало: 'Inicio',
    'Фон профиля': 'Fondo del perfil',
    'Загрузка фона': 'Subida de fondo',
    Закрыть: 'Cerrar',
    'Примерка FACEIT Absolute': 'Prueba de FACEIT Absolute',
    'Примерка недоступна': 'Prueba no disponible',
    'Видите только вы. Чтобы сохранить фон,': 'Solo tú lo ves. Para conservar este fondo,',
    'подключите FACEIT в расширении': 'conecta FACEIT en la extensión',
    'Фон сбросится при обновлении страницы. Чтобы этого не произошло, пожалуйста,':
      'El fondo se restablece al recargar la página. Para conservarlo,',
    'установите его': 'aplícalo',
    'Фон установлен': 'Fondo aplicado',
    'Он останется после обновления страницы.': 'Se mantiene al recargar la página.',
    'Так может выглядеть ваш профиль': 'Así podría verse tu perfil',
    'Это фон из библиотеки FACEIT Absolute. Пока его видите только вы.':
      'Este fondo es de la biblioteca de FACEIT Absolute. Por ahora solo tú lo ves.',
    'Установить этот фон': 'Aplicar este fondo',
    'Выбрать другой': 'Elegir otro',
    'Не удалось установить фон': 'No se pudo aplicar el fondo',
    'Примерка устарела. Примерьте фон ещё раз.': 'La prueba expiró. Vuelve a probar el fondo.',
    'Подключите FACEIT в расширении заново и попробуйте ещё раз.':
      'Vuelve a conectar FACEIT en la extensión y vuelve a intentarlo.',
    'Этот фон доступен с FACEIT Absolute Premium.': 'Este fondo requiere FACEIT Absolute Premium.',
    'Предыдущее изменение фона ещё не завершилось. Примерьте фон ещё раз чуть позже.':
      'El cambio de fondo anterior todavía no terminó. Vuelve a probarlo en un rato.',
    'Расширение подключено к другому аккаунту FACEIT. Примерьте фон ещё раз.':
      'La extensión está conectada a otra cuenta de FACEIT. Vuelve a probar el fondo.',
    'Попробуйте ещё раз на странице библиотеки фонов.':
      'Vuelve a intentarlo en la página de la biblioteca de fondos.',
    'Войдите на FACEIT, чтобы примерить фон.': 'Inicia sesión en FACEIT para probar un fondo.',
    'Не удалось загрузить фон для примерки.': 'No se pudo cargar el fondo de prueba.',
    'Включите FACEIT Absolute, чтобы примерить фон.':
      'Activa FACEIT Absolute para probar un fondo.',
    Заменить: 'Reemplazar',
    'Воспроизвести отрезок': 'Reproducir fragmento',
    'Приостановить отрезок': 'Pausar fragmento',
    Отрезок: 'Fragmento',
    'Начало отрезка': 'Inicio del fragmento',
    'Конец отрезка': 'Fin del fragmento',
    Конец: 'Fin',
    'Потяните границы или укажите время вручную': 'Arrastra los límites o escribe los tiempos',
    'Ход публикации': 'Progreso de la publicación',
    Загрузка: 'Subida',
    Обработка: 'Procesamiento',
    Готово: 'Listo',
    'Кнопки временно недоступны. Дождитесь завершения обработки.':
      'Los controles están desactivados por el momento. Espera a que termine el procesamiento.',
    Опубликовать: 'Publicar',
    'Проверить статус': 'Comprobar estado',
    Видео: 'Video',
    Анимация: 'Animación',
    Изображение: 'Imagen',
    '{duration} с выбрано': '{duration} s seleccionados',
    'Готовим файл': 'Preparando archivo',
    'Не удалось подготовить файл за 30 секунд. Попробуйте другой файл.':
      'No se pudo preparar el archivo en 30 segundos. Prueba con otro archivo.',
    'Подготовка…': 'Preparando…',
    'Загружаем файл': 'Subiendo archivo',
    'Загрузка…': 'Subiendo…',
    'Обрабатываем фон': 'Procesando fondo',
    'Обработка…': 'Procesando…',
    'Фон опубликован': 'Fondo publicado',
    'Передано {sent} из {total} МиБ': 'Transferidos {sent} de {total} MiB',
    'Подготавливаем выбранный отрезок': 'Preparando el fragmento elegido',
    'Подготавливаем кадр': 'Preparando el encuadre',
    'Сохранение отклонено. Вы можете опубликовать фон снова.':
      'Se rechazó la publicación. Puedes volver a publicar el fondo.',
    'Проверьте фон профиля перед новой публикацией.':
      'Revisa el fondo de tu perfil antes de volver a publicar.',
    Длина: 'Duración',
    'до 8 c': 'hasta 8 s',
    Сохранить: 'Guardar',
    'Все изменения': 'Todos los cambios',
    'FACEIT Absolute обновлён до': 'FACEIT Absolute se actualizó a',
    'Откройте расширение через его значок в браузере и выберите «Информация»':
      'Abre la extensión desde su ícono en el navegador y elige “Información”',
    'В библиотеке теперь доступны [фоны со звуком](librarySound), настройки [проигрывания музыки](general#profileMusicMode) прилагаются.':
      'La biblioteca ya tiene [fondos con sonido](librarySound), con ajustes de [reproducción de música](general#profileMusicMode) incluidos.',
    'Большое обновление [статистики в лобби](statistics#statistics-lobby-settings): предматчевая форма игрока, результаты последних игр, максимальный рейтинг, роль игрока, RWS, прогноз матча.':
      'Gran actualización de las [estadísticas del lobby](statistics#statistics-lobby-settings): forma previa a la partida, resultados recientes, rating máximo, rol del jugador, RWS y pronóstico de la partida.',
    'Расширение [локализовано](general#extensionLanguageSelect) на 14 языках.':
      'La extensión está [traducida](general#extensionLanguageSelect) a 14 idiomas.',
    'Под аватарку теперь можно добавить [прогресс уровня](statistics#statisticsLevelProgressEnabled).':
      'Ahora puedes añadir el [progreso de nivel](statistics#statisticsLevelProgressEnabled) bajo tu avatar.',
    'Добавлена функция [автобана карт](maps#vetoAutoBanEnabled) в лобби.':
      'Añadido el [auto-ban de mapas](maps#vetoAutoBanEnabled) en el lobby.',
    'К [сообщениям в чате](maps#autoTeamChatMessageEnabled) теперь можно **добавлять изображения**.':
      'Ahora los [mensajes del chat](maps#autoTeamChatMessageEnabled) pueden **incluir imágenes**.',
    'Настроек стало **очень много**, поэтому теперь есть [поиск](search) по ним.':
      'Ahora hay **muchísimos ajustes**, así que puedes [buscarlos](search).',
    'Доступна [история обращений](info#feedbackHistory), в которую теперь будут приходить ответы.':
      'Ya está disponible el [historial de consultas](info#feedbackHistory), donde ahora llegarán las respuestas.',
    'Добавлены [дополнительные настройки](background#customizationLevelColors) кастомизации профиля.':
      'Añadidos [más ajustes](background#customizationLevelColors) de personalización del perfil.',
    'Добавлена возможность включить **внешнее свечение** у [обводки](background#profileBackgroundOutlineGlow) и [текста](background#profileBackgroundTextGlow).':
      'Ahora puedes activar un **brillo exterior** en el [contorno](background#profileBackgroundOutlineGlow) y el [texto](background#profileBackgroundTextGlow).',
    '**Исправлено**: улучшена оптимизация библиотеки фонов.':
      '**Corregido**: mejor rendimiento de la biblioteca de fondos.',
    '**Исправлено**: улучшена работа FACEIT с расширением.':
      '**Corregido**: FACEIT funciona mejor con la extensión.',
    '**Исправлено**: прочие фиксы и улучшения.': '**Corregido**: otras correcciones y mejoras.',
    'Новая **обработка фонов**: видео стали чётче, а изображения теперь сохраняются в разрешении до 1080p вместо прежних 720p. Действует только на [новые загрузки](background#profileBackgroundFileLabel)':
      'Nuevo **procesamiento de fondos**: los vídeos se ven más nítidos y las imágenes ahora conservan hasta 1080p en lugar de los 720p anteriores. Solo se aplica a las [nuevas subidas](background#profileBackgroundFileLabel)',
    'Обновлено [меню загрузки](background#customizationBackground) фона':
      '[Menú de subida](background#customizationBackground) del fondo renovado',
    'Добавлена [автоотправка звуков](audio#fesAudioAutoSendTeam) при заходе в лобби':
      '[Envío automático de sonidos](audio#fesAudioAutoSendTeam) al entrar en el lobby',
    'Добавлено [автоподключение](general#autoConnectServer) к матчу из лобби':
      '[Conexión automática](general#autoConnectServer) a la partida desde el lobby',
    'У **клантегов** теперь можно выбрать [расположение](background#clanTagPlacement) и [размер шрифта](background#clanTagFontSize)':
      'Ahora puedes elegir la [ubicación](background#clanTagPlacement) y el [tamaño de fuente](background#clanTagFontSize) de los **tags de clan**',
    'Добавлен [режим энергосбережения](general#matchPowerSavingMode): во время матча работа расширения **останавливается** частично или полностью':
      'Nuevo [modo de ahorro de energía](general#matchPowerSavingMode): durante la partida la extensión se **detiene** parcial o totalmente',
    'В [библиотеке фонов](background#profileLibrarySection) появился выбор сортировки':
      'La [biblioteca de fondos](background#profileLibrarySection) ahora permite elegir el orden',
    '**Исправлено**: [чёрно-белый режим](background#profileBackgroundDesaturate) работает правильно, в том числе с включённой [обводкой результатов матчей](background#profileBackgroundMatchHistoryResultOutlines)':
      '**Corregido**: el [modo blanco y negro](background#profileBackgroundDesaturate) funciona bien, también con los [contornos de resultados de partidas](background#profileBackgroundMatchHistoryResultOutlines) activados',
    '**Исправлено**: [шрифт на кнопке «Найти матч»](background#matchmakingButtonText) подстраивается под размер кнопки и длину своего текста':
      '**Corregido**: la [fuente del botón “Buscar partida”](background#matchmakingButtonText) se ajusta al tamaño del botón y a la longitud de tu texto',
    '**Исправлено**: множественные подвисания расширения':
      '**Corregido**: varios bloqueos de la extensión',
    '**Исправлено**: общие улучшения производительности и обработки элементов FACEIT':
      '**Corregido**: mejoras generales de rendimiento y del manejo de los elementos de FACEIT',
    'В [библиотеке](background#profileLibrarySection) теперь действует **автоматический режим предпросмотра фонов**: если монитор небольшой и плитки слишком крупные, предпросмотр показывает отдельную область изображения':
      'La [biblioteca](background#profileLibrarySection) ahora tiene un **modo de vista previa automático para fondos**: en monitores pequeños, donde las miniaturas son demasiado grandes, la vista previa muestra una zona aparte de la imagen',
    'Добавлена полноценная **кастомизация лобби**: цвета, прозрачность, [скрытие блоков](background#visibilityLobbyTab)':
      '**Personalización completa del lobby**: colores, transparencia, [ocultar bloques](background#visibilityLobbyTab)',
    'Добавлены [клантеги](background#customizationClanTags): любое название и любой цвет. Для стримеров есть [отключение отображения](background#clanTagVisibilityScope) чужих клантегов':
      'Se añadieron los [tags de clan](background#customizationClanTags): cualquier nombre y cualquier color. Los streamers pueden [desactivar la visualización](background#clanTagVisibilityScope) de los tags de clan de otros',
    'Длительность загружаемых видео **увеличена** с 8 до 30 секунд':
      'La duración de los vídeos subidos **aumentó** de 8 a 30 segundos',
    'Теперь кнопку «Найти матч» можно [переименовать](background#matchmakingButtonText)':
      'Ahora puedes [cambiar el nombre](background#matchmakingButtonText) del botón “Buscar partida”',
    'Добавлена [автоотправка логов при сбое](info#autoErrorReportsEnabled). В логах **нет важных данных** FACEIT: они касаются только расширения и помогают быстрее исправлять баги':
      'Nuevo [envío automático de registros en caso de fallo](info#autoErrorReportsEnabled). Los registros **no contienen datos sensibles** de FACEIT: solo se refieren a la extensión y ayudan a corregir errores más rápido',
    '**Исправлено**: при переходе из лобби в профиль чёрный фон больше не перекрывает свой фон профиля':
      '**Corregido**: al pasar del lobby a un perfil, un fondo negro ya no tapa el fondo personalizado',
    '**Исправлено**: [автопик позиций](maps#matchSettingsMaps) при входе в лобби и после выбора карты':
      '**Corregido**: la [selección automática de posiciones](maps#matchSettingsMaps) al entrar en el lobby y tras elegir el mapa',
    '**Исправлено**: небольшие баги, общие улучшения производительности':
      '**Corregido**: errores menores y mejoras generales de rendimiento',
    '**Фон профиля** больше не перезагружается при переходе между своим профилем, главной, поиском матча и лобби; собственный фон подхватывается сразу и кэшируется браузером.':
      'El **fondo de perfil** ya no se recarga al cambiar entre tu perfil, inicio, matchmaking y sala; tu propio fondo se carga de inmediato y el navegador lo guarda en caché.',
    '**Быстрее профиль и лобби**: ускорена отрисовка фона и акцентов профиля, объединены запросы статистики за 5/10/20 матчей, недавняя форма больше не задерживает остальные данные, исправлен опрос прогноза.':
      '**Perfil y sala más rápidos**: renderizado de fondo y acentos del perfil acelerado, solicitudes de estadísticas de 5/10/20 partidas unificadas, la forma reciente ya no retrasa el resto de datos y se corrigió la consulta del pronóstico.',
    '**Исправлено**: повторная попытка загрузки фона после сбоя и корректный статус при повторном использовании видео.':
      '**Corregido**: reintento de carga del fondo tras un fallo y estado correcto al reutilizar un vídeo.',
    '**Исправлено**: защита всплывающего окна расширения от неполной загрузки (в том числе в Edge) и устранена ошибка [автоподключения](general#autoConnectServer) в старых вкладках после обновления.':
      '**Corregido**: protección de la ventana emergente de la extensión frente a cargas incompletas (incluido en Edge) y error de [conexión automática](general#autoConnectServer) en pestañas antiguas tras actualizar.',
    '**Исправлено**: очистка таймеров и медиаресурсов, кэш и квоты звуков и прочие исправления стабильности.':
      '**Corregido**: limpieza de temporizadores y recursos multimedia, caché y cuotas de sonidos y otras mejoras de estabilidad.',
    'Расширение **адаптировано под новый интерфейс** FACEIT.':
      'La extensión se ha **adaptado a la nueva interfaz** de FACEIT.',
    'Улучшена **производительность**.': 'Mejor **rendimiento**.',
    'Различные **мелкие улучшения**.': 'Varias **mejoras menores**.',
    '**Исправлено**: после обновления сайта FACEIT вместо фона профиля отображался чёрный экран.':
      '**Corregido**: tras una actualización del sitio de FACEIT, se mostraba una pantalla negra en lugar del fondo del perfil.',
    'Поделиться стилем': 'Compartir estilo',
    'Чтобы видеть мой фон и клан-тег в лобби': 'Para ver mi fondo y etiqueta de clan en el lobby',
    'Ссылка скопирована': 'Enlace copiado',
    'Небольшие улучшения **визуала** и **производительности**.':
      'Pequeñas mejoras **visuales** y de **rendimiento**.',
    'Теперь фоном можно **поделиться с друзьями**.':
      'Ahora puedes **compartir un fondo con tus amigos**.',
    'Улучшена **работа расширения**.': 'Se ha mejorado el **funcionamiento de la extensión**.',
    'Добавлен **финский язык**.': 'Se ha añadido el **idioma finés**.',
  }),
});
