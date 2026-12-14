(() => {
  const playerId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  /**
   * Validate a public clan tag before rendering or saving it.
   *
   * @param {object} value Untrusted tag.
   * @returns {object|null} Normalized tag or rejection.
   */
  function normalize(value) {
    if (!value || typeof value.text !== 'string' || typeof value.color !== 'string') return null;
    const text = value.text.normalize('NFC').trim();

    if ([...text].length > 24 || /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(text)) return null;
    if (!/^#[0-9a-f]{6}$/i.test(value.color)) return null;

    return { text, color: value.color.toUpperCase() };
  }
  globalThis.FES_CLAN_TAGS = Object.freeze({
    normalize,
    normalizeFontSize: (value) =>
      Number.isFinite(value) && value >= 75 && value <= 150 ? Math.round(value / 5) * 5 : 100,
    isPlayerId: (id) => typeof id === 'string' && playerId.test(id),
  });
})();
