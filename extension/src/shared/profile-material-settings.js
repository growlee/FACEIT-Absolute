(() => {
  const aliases = [
    ['PanelOpacity', 'GlassPanelStrength'],
    ['CardOpacity', 'GlassCardStrength'],
    ['OutlineOpacity', 'GlassEdgeTintOpacity'],
    ['OutlineWidth', 'GlassEdgeWidth'],
    ['PanelColor', 'GlassPanelColor'],
    ['CardColor', 'GlassCardColor'],
    ['OutlineColor', 'GlassEdgeColor'],
  ];

  globalThis.FES_PROFILE_MATERIAL_SETTINGS = Object.freeze({
    migrate(settings) {
      const migrated = { ...settings };
      const glass =
        migrated.profileBackgroundMaterialMode === 'glass' &&
        migrated.profileBackgroundMaterialSchema !== 1;

      for (const [canonicalSuffix, legacySuffix] of aliases) {
        const canonical = `profileBackground${canonicalSuffix}`;
        const legacy = `profileBackground${legacySuffix}`;

        if (
          Object.prototype.hasOwnProperty.call(migrated, legacy) &&
          (glass || !Object.prototype.hasOwnProperty.call(migrated, canonical))
        ) {
          migrated[canonical] = migrated[legacy];
        }
        delete migrated[legacy];
      }
      // Tint/shared opacity defines the unified edge. Strength-only historical
      // settings still import, but cannot override an explicit opacity (even 0).
      if (
        !Object.prototype.hasOwnProperty.call(migrated, 'profileBackgroundOutlineOpacity') &&
        Object.prototype.hasOwnProperty.call(migrated, 'profileBackgroundGlassEdgeStrength')
      )
        migrated.profileBackgroundOutlineOpacity = migrated.profileBackgroundGlassEdgeStrength;
      delete migrated.profileBackgroundGlassEdgeStrength;
      delete migrated.profileBackgroundMaterialSchema;

      return migrated;
    },
    // Response-only aliases keep already installed clients compatible. The marker
    // makes native empty colors unambiguous for new clients; it is never persisted.
    forLegacyClients(settings) {
      const compatible = { ...settings, profileBackgroundMaterialSchema: 1 };

      for (const [canonicalSuffix, legacySuffix] of aliases) {
        const canonical = `profileBackground${canonicalSuffix}`;

        if (!Object.prototype.hasOwnProperty.call(settings, canonical)) continue;
        let value = settings[canonical];

        if (value === '' && canonicalSuffix === 'PanelColor') value = '#080808';
        if (value === '' && canonicalSuffix === 'CardColor') value = '#151515';
        compatible[`profileBackground${legacySuffix}`] = value;
      }
      if (Object.prototype.hasOwnProperty.call(settings, 'profileBackgroundOutlineOpacity'))
        compatible.profileBackgroundGlassEdgeStrength = settings.profileBackgroundOutlineOpacity;

      return compatible;
    },
  });
})();
