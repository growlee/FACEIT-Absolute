/* eslint jsdoc/require-jsdoc: off -- Shared pure runtime-config contract, covered by check-runtime-config. */
(() => {
  // Remote runtime config v1 (adoption plan M3, Administrator 2026-11-22): data only and
  // disable-only. It can switch packaged features off and replace display anchors from a
  // closed registry. It never enables a feature, never carries code, URLs, CSS or regular
  // expressions, and its selectors are never used by click/automation paths.
  // Keep in sync with api/runtime-config-schema.js (scripts/check-runtime-config.mjs).
  const SCHEMA = 1;
  const MAX_BYTES = 8192;
  const STORAGE_KEY = 'fesRuntimeConfig';
  const REFRESH_MS = 15 * 60 * 1000;
  const FEATURES = Object.freeze([
    'roomForecast',
    'autoAccept',
    'autoConnect',
    'reportAutomation',
    'mapChat',
    'levelProgress',
    'playerForm',
    'playerRoles',
    'vetoAutoBan',
    'patchNotes',
  ]);
  // Packaged values are the fallback whenever an override is absent or matches nothing.
  const SELECTORS = Object.freeze({
    roomStack: '[class*="Overview__Stack-"], [class*="styles__Stack-"]',
    finishedContainer: '[class*="Finished__Container-"]',
    // The 2026-12 sidebar keeps the account row at its foot; the older rail kept the
    // avatar at its top.
    accountNav:
      '[class*="styles__Shell-sc-"] > * > aside [class*="_accountRow"], [class*="styles__TopContent"] > [class*="NavSectionItem__Wrapper"]',
  });
  const MAX_KILLS = 32;
  const MAX_SELECTOR_LENGTH = 256;
  const MAX_SELECTOR_PARTS = 4;
  // Plain compound selectors only: no parentheses (so no :has/:is/:not), braces, @ or escapes.
  const SELECTOR_CHARS = /^[A-Za-z0-9_\-\s[\]="'*^$|~.#>+,]+$/;
  const VERSION = /^\d{1,4}(?:\.\d{1,5}){0,3}$/;

  const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
  const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

  function compareVersions(left, right) {
    const a = String(left).split('.').map(Number);
    const b = String(right).split('.').map(Number);

    for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
      const difference = (a[index] || 0) - (b[index] || 0);

      if (difference) return difference < 0 ? -1 : 1;
    }

    return 0;
  }

  function isValidSelector(value) {
    if (typeof value !== 'string') return false;
    const selector = value.trim();
    const parts = selector.split(',');

    return (
      selector.length > 0 &&
      selector.length <= MAX_SELECTOR_LENGTH &&
      SELECTOR_CHARS.test(selector) &&
      parts.length <= MAX_SELECTOR_PARTS &&
      parts.every((part) => part.trim().length > 0)
    );
  }

  // Optional inclusive version window; an invalid bound rejects the entry.
  function readRange(entry) {
    const range = {};

    for (const key of ['min_version', 'max_version']) {
      if (!has(entry, key) || entry[key] === null) continue;
      if (typeof entry[key] !== 'string' || !VERSION.test(entry[key])) return null;
      range[key] = entry[key];
    }

    return range;
  }

  /**
   * Lenient reader for the extension: unknown or invalid entries are skipped, valid ones kept.
   *
   * @param {unknown} raw `runtime` section of GET /extension/config.
   * @returns {null | {schema: 1, revision: number, kill: Array<{feature: string, min_version?: string,
   *   max_version?: string}>, selectors: Record<string, {value: string, min_version?: string,
   *   max_version?: string}>}} Normalised config, or null when it is not a v1 object.
   */
  function normalize(raw) {
    if (!isObject(raw) || raw.schema !== SCHEMA) return null;
    let size = MAX_BYTES + 1;

    try {
      size = JSON.stringify(raw).length;
    } catch {
      return null;
    }
    if (size > MAX_BYTES) return null;
    const revision =
      Number.isSafeInteger(raw.revision) && raw.revision >= 0 ? Number(raw.revision) : 0;
    const kill = [];
    const selectors = {};

    for (const entry of Array.isArray(raw.kill) ? raw.kill.slice(0, MAX_KILLS) : []) {
      if (!isObject(entry) || !FEATURES.includes(entry.feature)) continue;
      const range = readRange(entry);

      if (range) kill.push({ feature: entry.feature, ...range });
    }
    if (isObject(raw.selectors)) {
      for (const id of Object.keys(SELECTORS)) {
        const entry = raw.selectors[id];

        if (!isObject(entry) || !isValidSelector(entry.value)) continue;
        const range = readRange(entry);

        if (range) selectors[id] = { value: entry.value.trim(), ...range };
      }
    }

    return { schema: SCHEMA, revision, kill, selectors };
  }

  function appliesTo(entry, version) {
    if (entry.min_version && compareVersions(version, entry.min_version) < 0) return false;

    return !(entry.max_version && compareVersions(version, entry.max_version) > 0);
  }

  function isDisabled(config, feature, version) {
    return Boolean(
      config?.kill?.some((entry) => entry.feature === feature && appliesTo(entry, version))
    );
  }

  // Override first (when it applies to this version), then the packaged selector.
  function selectorList(config, id, version) {
    if (!has(SELECTORS, id)) return [];
    const override = config?.selectors?.[id];

    return override && appliesTo(override, version) && override.value !== SELECTORS[id]
      ? [override.value, SELECTORS[id]]
      : [SELECTORS[id]];
  }

  globalThis.FES_RUNTIME_CONFIG = Object.freeze({
    SCHEMA,
    MAX_BYTES,
    STORAGE_KEY,
    REFRESH_MS,
    FEATURES,
    SELECTORS,
    compareVersions,
    isValidSelector,
    normalize,
    isDisabled,
    selectorList,
  });
})();
