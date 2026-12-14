(() => {
  // Two most-used public library backgrounds (current_users, 2026-11-17); the
  // third tile is the viewer's own photo. Preset media stays on the backend: the
  // package only carries the ids and posters. The own photo never leaves the
  // browser: the popup stores a downscaled JPEG data URL in storage.local.
  const presets = Object.freeze(
    [
      {
        id: '94a981f5-9b96-451c-9242-b6695c424eb0',
        poster:
          'https://faceit-api.eelworg.ru/extension/profile-assets/submitted/4992a108-eade-4d39-91b2-2313a5542603/background.library-poster.webp?v=c3be3926de57c117',
      },
      {
        id: '34fc571d-caed-417f-b0d3-5958a85e38ff',
        poster:
          'https://faceit-api.eelworg.ru/extension/profile-assets/submitted/d6754df3-75a8-4be7-8cbd-a0f36ab4ccfa/background.library-poster.webp?v=04964f10c80b778b',
      },
    ].map((preset) => Object.freeze(preset))
  );

  const OWN_IMAGE_STORAGE_KEY = 'fesProfileTryOnOwnImage';
  // ~2.2 MB of JPEG; keeps a few photos' worth of headroom in the 10 MB quota.
  const OWN_IMAGE_MAX_CHARS = 3_000_000;

  globalThis.FES_PROFILE_TRY_ON_PRESETS = Object.freeze({
    presets,
    isPresetId: (id) => presets.some((preset) => preset.id === id),
    OWN_IMAGE_STORAGE_KEY,
    OWN_IMAGE_MAX_CHARS,
    isOwnImage: (value) =>
      typeof value === 'string' &&
      value.length <= OWN_IMAGE_MAX_CHARS &&
      /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value),
  });
})();
