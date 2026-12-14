(() => {
  const faceitAbsoluteNamespace = (globalThis.FACEIT_ABSOLUTE ||= {});

  if (!faceitAbsoluteNamespace.registerModule) {
    Object.defineProperty(faceitAbsoluteNamespace, 'registerModule', {
      value(name, moduleValue) {
        if (Object.prototype.hasOwnProperty.call(faceitAbsoluteNamespace, name)) {
          throw new Error(`[FACEIT ABSOLUTE] content module already registered: ${name}`);
        }
        Object.defineProperty(faceitAbsoluteNamespace, name, {
          value: moduleValue,
          enumerable: true,
          configurable: false,
          writable: false,
        });
      },
      enumerable: false,
      configurable: false,
      writable: false,
    });
  }

  const contentConfig = /** @type {any} */ (
    Object.freeze({
      gameId: 'cs2',
      premiumSubscriptionEnabled: false,
      rootId: 'faceit-encounter-stats-root',
      lobbyStatsClass: 'fes-lobby-stats',
      mapStatsId: 'faceit-map-stats-root',
      lobbyCardsSourceSha256: '1c22d628ecac101b3a413dd7b4b51bea5e6d1280a534eb4da34b321ca284d88c',
      lobbyPeriods: Object.freeze([5, 10, 20]),
      defaultLobbyPeriod: 5,
      profileInitialPeriod: 5,
      profilePeriods: Object.freeze([5, 10, 20, 50]),
      profileEloDeltaSource: 'faceit-timeline-matchid',
      profileBackgroundLiveOutlineStorageKey: 'profileBackgroundLiveOutline',
      profileBackgroundGlassScrollbarStorageKey: 'profileBackgroundGlassScrollbar',
      profileBackgroundLiveOutlineDefault: false,
      profileBackgroundGlassScrollbarDefault: false,
      demoUploadDashboardEnabled: true,
      demoUploadProfileBlockEnabled: true,
      visibleRows: 5,
      mapPool: Object.freeze([
        Object.freeze({ id: 'dust2', name: 'Dust2' }),
        Object.freeze({ id: 'mirage', name: 'Mirage' }),
        Object.freeze({ id: 'nuke', name: 'Nuke' }),
        Object.freeze({ id: 'ancient', name: 'Ancient' }),
        Object.freeze({ id: 'inferno', name: 'Inferno' }),
        Object.freeze({ id: 'overpass', name: 'Overpass' }),
        Object.freeze({ id: 'anubis', name: 'Anubis' }),
        Object.freeze({ id: 'cache', name: 'Cache' }),
        Object.freeze({ id: 'vertigo', name: 'Vertigo' }),
      ]),
      // Server locations offered for the veto auto-ban list (M7), spelled as FACEIT shows
      // them in the location veto. Matching is exact (case and spacing aside).
      vetoLocations: Object.freeze([
        'Netherlands',
        'Germany',
        'UK',
        'France',
        'Sweden',
        'Finland',
        'Moscow',
        'Yekaterinburg',
        'Novosibirsk',
        'Vladivostok',
        'Kazakhstan',
        'Chicago',
        'Dallas',
        'Denver',
        'San Jose',
        'Virginia',
        'Sao Paulo',
        'Buenos Aires',
        'Santiago',
        'Lima',
      ]),
      mapImages: Object.freeze({
        dust2: 'maps/cropped/dust2.jpg',
        mirage: 'maps/cropped/mirage.jpg',
        cache: 'maps/cropped/cache.jpg',
        inferno: 'maps/cropped/inferno.jpg',
        anubis: 'maps/cropped/anubis.jpg',
        ancient: 'maps/cropped/ancient.jpg',
        nuke: 'maps/cropped/nuke.jpg',
        overpass: 'maps/cropped/overpass.jpg',
        vertigo: 'maps/cropped/vertigo.jpg',
      }),
    })
  );

  faceitAbsoluteNamespace.registerModule('config', contentConfig);
  globalThis.FACEIT_ABSOLUTE_CONFIG = contentConfig;
})();
