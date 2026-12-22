(() => {
  const namespace = (globalThis.FACEIT_ABSOLUTE ||= {});
  const SURFACE = 'data-fes-profile-live-surface';
  // CSS declares the category beside the actual opacity paint, including
  // automatically discovered blocks. Semantic table rows keep a cell host.
  const MATERIAL_CATEGORY = '--fes-profile-material-surface';
  const SELECTOR = 'div, section, article, aside, header, li, main, a, td, th';
  const surfaces = new Map();
  const ROW = 'data-fes-profile-live-row';
  const CELL = 'data-fes-profile-live-cell';
  let current = null;
  let forcedColors = null;
  let geometryObserver = null;
  let geometryFrame = null;
  let geometryForced = false;
  let settledGeometry = '';

  // Not attributed by long animation frames: content-script time has to be timed here.
  function measureGlass(operation) {
    if (namespace.pageDiagnostics) {
      namespace.pageDiagnostics.measureSlow('profile-glass', operation);
    } else operation();
  }

  function queueGeometry() {
    geometryForced = true;
    queueGeometryFrame();
  }

  // Scrolling moves every surface together. Only a sticky or late child changes the
  // picture, so a scroll frame reads the boxes and rewrites the glass if they differ.
  function queueGeometryFrame() {
    if (geometryFrame !== null || !current) return;
    geometryFrame = requestAnimationFrame(() => {
      geometryFrame = null;
      if (!current) return;
      const forced = geometryForced;

      geometryForced = false;
      measureGlass(() => {
        if (forced) {
          syncGeometry();

          return;
        }
        // Fill and rim are out of flow: the sync below does not change these boxes.
        const geometry = readGeometry();

        if (geometry === settledGeometry) return;
        syncGeometry();
        settledGeometry = geometry;
      });
    });
  }

  // Sizes, and positions relative to the enclosing surface. Reads only.
  function readGeometry() {
    const boxes = new Map();
    const values = [];
    const push = (...items) => {
      for (const item of items) values.push(Math.round((item || 0) * 100));
    };

    for (const [element, parts] of surfaces) {
      boxes.set(element, {
        host: element.getBoundingClientRect(),
        row: parts.row?.getBoundingClientRect(),
      });
    }
    for (const [element, { host, row }] of boxes) {
      const outer = boxes.get(element.parentElement?.closest(`[${SURFACE}='true']`))?.host;
      const box = row || host;

      push(host.width, host.height, box.width, box.height);
      push(box.left - host.left, box.top - host.top);
      if (outer) push(box.left - outer.left, box.top - outer.top);
    }

    return values.join();
  }

  function supported() {
    return Boolean(
      globalThis.CSS?.supports?.('backdrop-filter', 'blur(2px) saturate(2.1) brightness(1.7)') &&
      CSS.supports('mask-composite', 'exclude') &&
      CSS.supports('mask-image', 'linear-gradient(#fff 0 0)') &&
      !forcedColors?.matches
    );
  }

  function remove(element, parts) {
    element.removeAttribute(SURFACE);
    element.removeAttribute(CELL);
    geometryObserver?.unobserve(element);
    parts.fill.remove();
    namespace.profileGlassOptics?.remove(parts.rim);
    parts.rim.remove();
    for (const [name, previous] of parts.properties) {
      if (previous.value) element.style.setProperty(name, previous.value, previous.priority);
      else element.style.removeProperty(name);
    }
    surfaces.delete(element);
    if (parts.row) {
      parts.row.removeAttribute(ROW);
      geometryObserver?.unobserve(parts.row);
      for (const cell of parts.cells) {
        cell.removeAttribute(CELL);
        geometryObserver?.unobserve(cell);
      }
    }
  }

  function clear() {
    for (const [element, parts] of surfaces) remove(element, parts);
    forcedColors?.removeEventListener?.('change', onColorsChange);
    forcedColors = null;
    geometryObserver?.disconnect();
    geometryObserver = null;
    globalThis.removeEventListener?.('scroll', queueGeometryFrame, true);
    globalThis.removeEventListener?.('resize', queueGeometry);
    if (geometryFrame !== null) globalThis.cancelAnimationFrame?.(geometryFrame);
    geometryFrame = null;
    geometryForced = false;
    settledGeometry = '';
    current = null;
  }

  function onColorsChange() {
    if (current) update(current);
  }

  function hasBackdropRoot(element) {
    for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) {
      const style = getComputedStyle(ancestor);

      if (
        (Number(style.opacity) < 1 &&
          !(
            ancestor === element &&
            element.getAttribute('data-fes-auto-surface') === 'decor' &&
            document.documentElement.classList.contains('fes-profile-material-glass')
          )) ||
        (style.filter && style.filter !== 'none') ||
        (style.backdropFilter && style.backdropFilter !== 'none') ||
        (style.maskImage && style.maskImage !== 'none') ||
        (style.clipPath && style.clipPath !== 'none') ||
        (style.mixBlendMode && style.mixBlendMode !== 'normal') ||
        /(?:^|,)\s*(?:opacity|filter|backdrop-filter|mask|mask-image|clip-path|mix-blend-mode)\s*(?:,|$)/u.test(
          style.willChange || ''
        )
      )
        return true;
    }

    return false;
  }

  function historyRow(element) {
    const row = element.parentElement;

    return row?.matches(
      "[data-fes-profile-background-match-header='true'], [data-fes-profile-background-match-result]"
    ) && /MatchTable(?:Header)?Cell/.test(element.className || '')
      ? row
      : null;
  }

  function excluded(element) {
    const result = element.closest('[data-fes-profile-background-match-result]');
    const display = getComputedStyle(element).display;

    return (
      (document.documentElement.classList.contains('profile-background-hide-profile-card') &&
        element.matches("[data-fes-profile-background-avatar-card='true']")) ||
      element.matches("[class*='CardStack-sc-']") ||
      element.closest('[role="dialog"], [aria-modal="true"]') ||
      element.matches('button, input, select, textarea, img, svg, canvas, video, [role="img"]') ||
      element.closest('[role="menu"], [role="listbox"], [role="tooltip"]') ||
      (/^table(?:-|$)/.test(display) && display !== 'table-cell') ||
      (result &&
        (historyRow(element) !== result ||
          document.documentElement.classList.contains(
            'profile-background-match-history-result-outlines'
          )))
    );
  }

  function update(options) {
    const { layer, enabled, hasBackground, beforeWrite, afterWrite } = options;

    if (
      namespace.matchPowerSaving?.isActive() ||
      !enabled ||
      !hasBackground ||
      !layer?.isConnected
    ) {
      clear();

      return;
    }
    current = { layer, enabled, hasBackground };
    if (!geometryObserver && globalThis.ResizeObserver) {
      geometryObserver = new ResizeObserver(queueGeometry);
      globalThis.addEventListener?.('scroll', queueGeometryFrame, true);
      globalThis.addEventListener?.('resize', queueGeometry);
    }
    if (!forcedColors) {
      forcedColors = globalThis.matchMedia?.('(forced-colors: active)');
      forcedColors?.addEventListener?.('change', onColorsChange);
    }
    if (!supported()) {
      for (const [element, parts] of surfaces) remove(element, parts);

      return;
    }
    const rootStyle = getComputedStyle(document.documentElement);
    const glass = document.documentElement.classList.contains('fes-profile-material-glass');
    const signature =
      [
        '--fes-profile-glass-edge-width',
        '--fes-profile-glass-edge-strength',
        '--fes-profile-glass-panel-strength',
        '--fes-profile-glass-card-strength',
        ...(!glass
          ? ['--fes-profile-background-panel-rgb', '--fes-profile-background-card-rgb']
          : []),
      ]
        .map((key) => rootStyle.getPropertyValue(key))
        .join('|') + `|${glass}`;
    const width = Number.parseFloat(rootStyle.getPropertyValue('--fes-profile-glass-edge-width'));
    const opacity = Number.parseFloat(
      rootStyle.getPropertyValue('--fes-profile-glass-edge-strength')
    );
    const panelStrength =
      Number.parseFloat(rootStyle.getPropertyValue('--fes-profile-glass-panel-strength')) || 0;
    const cardStrength =
      Number.parseFloat(rootStyle.getPropertyValue('--fes-profile-glass-card-strength')) || 0;
    const categories = new Map();

    for (const element of layer.querySelectorAll(SELECTOR)) {
      const row = historyRow(element);
      const category = getComputedStyle(row || element)
        .getPropertyValue(MATERIAL_CATEGORY)
        .trim();

      if (category === 'panel' || category === 'card') categories.set(element, category);
    }
    const candidates = new Set(categories.keys());
    const isPanel = (element) => categories.get(element) === 'panel';
    const strength = (element) => (isPanel(element) ? panelStrength : cardStrength);
    const edgeActive = width > 0 && opacity > 0;

    const toRemove = [];

    for (const [element, parts] of surfaces) {
      if (
        !candidates.has(element) ||
        parts.signature !== signature ||
        parts.category !== categories.get(element) ||
        element.getAttribute(SURFACE) !== 'true' ||
        parts.fill.parentElement !== element ||
        parts.rim.parentElement !== element ||
        excluded(element) ||
        parts.row !== historyRow(element) ||
        (parts.row &&
          (parts.row.firstElementChild !== element ||
            parts.cells.length !== parts.row.children.length ||
            parts.cells.some(
              (cell, index) =>
                parts.row.children[index] !== cell ||
                cell.getAttribute(CELL) !== 'true' ||
                hasBackdropRoot(cell)
            ) ||
            element.getAttribute(CELL) !== 'true' ||
            parts.row.getAttribute(ROW) !== 'true' ||
            getComputedStyle(element).display !== 'table-cell' ||
            getComputedStyle(parts.row).display !== 'table-row')) ||
        hasBackdropRoot(element) ||
        !(edgeActive || strength(element) > 0)
      ) {
        toRemove.push([element, parts]);
      }
    }
    for (const [element, parts] of toRemove) remove(element, parts);

    // Phase 1 (read-only): evaluate candidate geometry and computed styles before any DOM writes.
    const toAdd = [];

    for (const element of candidates) {
      if (surfaces.has(element) || !(edgeActive || strength(element) > 0)) continue;
      if (
        excluded(element) ||
        /MatchLink|MatchTableHeaderRow/.test(element.className || '') ||
        hasBackdropRoot(element)
      )
        continue;
      const row = historyRow(element);

      // A logical row owns one surface, hosted by its first existing cell.
      if (row && (row.firstElementChild !== element || [...row.children].some(hasBackdropRoot)))
        continue;
      const rect = (row || element).getBoundingClientRect();

      if (rect.width < 24 || rect.height < 24) continue;
      const style = getComputedStyle(element);
      const rowStyle = row ? getComputedStyle(row) : null;

      if (row && (style.display !== 'table-cell' || rowStyle.display !== 'table-row')) continue;

      toAdd.push({
        element,
        row,
        cells: row ? [...row.children] : [],
        category: categories.get(element),
        surfaceStrength: strength(element),
        panel: isPanel(element),
        background: row ? rowStyle.background : style.background,
        position: style.position === 'static' ? 'relative' : style.position,
        zIndex: style.zIndex === 'auto' ? '0' : style.zIndex,
        borders: ['Top', 'Right', 'Bottom', 'Left'].map(
          (side) => Number.parseFloat(style[`border${side}Width`]) || 0
        ),
      });
    }

    // Phase 2 (write-only): attach fill/rim nodes and inline properties without reading layout.
    for (const plan of toAdd) {
      const {
        element,
        row,
        cells,
        category,
        surfaceStrength,
        panel,
        background,
        position,
        zIndex,
        borders,
      } = plan;
      const properties = new Map();
      const set = (name, value) => {
        if (!properties.has(name))
          properties.set(name, {
            value: element.style.getPropertyValue(name),
            priority: element.style.getPropertyPriority(name),
          });
        element.style.setProperty(name, value);
      };
      const fill = document.createElement('div');
      const rim = document.createElement('div');

      fill.setAttribute('data-fes-profile-live-fill', 'true');
      rim.setAttribute('data-fes-profile-live-rim', 'true');
      fill.setAttribute('aria-hidden', 'true');
      rim.setAttribute('aria-hidden', 'true');
      // Keep the original background paint inside the edge, without a backdrop
      // filter on the panel or its content. No pseudo-element is appropriated.
      fill.style.background = background;
      fill.setAttribute('data-fes-profile-glass-strength', String(surfaceStrength));
      fill.style.setProperty('--fes-live-glass-strength', String(surfaceStrength));
      fill.style.setProperty(
        '--fes-live-glass-rgb',
        `var(--fes-profile-glass-${panel ? 'panel' : 'card'}-rgb, 18, 18, 18)`
      );
      const fullMaterial = glass && surfaceStrength > 0;

      if (fullMaterial) rim.setAttribute('data-fes-profile-glass-material', 'true');
      rim.hidden = !edgeActive;
      set('--fes-live-position', position);
      set('--fes-live-z-index', row ? 'auto' : zIndex);
      const edge = edgeActive ? 'var(--fes-profile-glass-edge-width, 2px)' : '0px';
      // The rim extends over native borders; expose only its remaining inner
      // width to the real backdrop, rather than painting the fill beneath it.
      const fillInsets = (edges) =>
        edges.map((value, i) => `max(0px, calc(${value} - ${borders[i]}px))`).join(' ');

      set('--fes-live-fill-inset', fillInsets([edge, edge, edge, edge]));
      for (let i = 0; i < 4; i++)
        set(`--fes-live-rim-${['top', 'right', 'bottom', 'left'][i]}`, `${-borders[i]}px`);
      if (row) {
        row.setAttribute(ROW, 'true');
        geometryObserver?.observe(row);
        for (const cell of cells) {
          cell.setAttribute(CELL, 'true');
          geometryObserver?.observe(cell);
        }
      }
      element.append(fill, rim);
      geometryObserver?.observe(element);
      element.setAttribute(SURFACE, 'true');
      surfaces.set(element, {
        fill,
        rim,
        properties,
        signature,
        category,
        strength: surfaceStrength,
        fullMaterial,
        row,
        cells,
        edgeWidth: width,
        edgeStrength: opacity,
        borders,
      });
    }
    syncGeometry(beforeWrite, afterWrite);
  }

  function syncGeometry(beforeWrite, afterWrite) {
    settledGeometry = '';
    // Only the child silhouette is removed from parent paint. Expanding holes
    // for blur kernels exposes a visible raw-backdrop halo outside the child.
    // Luminance masking unions overlapping cutouts without double filtering or
    // introducing a backdrop root on any content-owning ancestor.
    // Phase 1 (read-only): measure every surface, row, rim and direct child surface once.
    const surfaceKeys = [...surfaces.keys()];
    const plans = [];

    for (const [element, parts] of surfaces) {
      const hostBox = element.getBoundingClientRect();
      // DOM rectangles include zoom/transforms; filter dimensions use local CSS px.
      const hostStyle = getComputedStyle(element);
      const contentWidth = Number.parseFloat(hostStyle.width);
      const localWidth =
        contentWidth +
        (hostStyle.boxSizing === 'border-box'
          ? 0
          : ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'].reduce(
              (sum, key) => sum + (Number.parseFloat(hostStyle[key]) || 0),
              0
            ));
      // offsetWidth rounds fractional table columns, amplifying that error over
      // a whole row. Computed border-box width retains subpixel precision.
      const scale = localWidth > 0 ? hostBox.width / localWidth : 1;
      let rowGeom = null;

      if (parts.row) {
        const box = parts.row.getBoundingClientRect();
        const firstStyle = getComputedStyle(parts.cells[0]);
        const lastStyle = getComputedStyle(parts.cells.at(-1));
        const rowRadius = Math.max(
          ...['TopLeft', 'BottomLeft'].map(
            (corner) => Number.parseFloat(firstStyle[`border${corner}Radius`]) || 0
          ),
          ...['TopRight', 'BottomRight'].map(
            (corner) => Number.parseFloat(lastStyle[`border${corner}Radius`]) || 0
          )
        );
        const left =
          ((box.left || 0) - (hostBox.left || 0)) / scale -
          (Number.parseFloat(hostStyle.borderLeftWidth) || 0);
        const top =
          ((box.top || 0) - (hostBox.top || 0)) / scale -
          (Number.parseFloat(hostStyle.borderTopWidth) || 0);

        rowGeom = {
          box,
          rowRadius,
          left,
          top,
          width: box.width / scale,
          height: box.height / scale,
        };
      }
      const rimBox = parts.rim.getBoundingClientRect();
      const rimStyle = getComputedStyle(parts.rim);
      const opticalWidth = rowGeom ? Math.max(0, rowGeom.width) : rimBox.width / scale;
      const opticalHeight = rowGeom ? Math.max(0, rowGeom.height) : rimBox.height / scale;
      const radiusValue = rimStyle.borderTopLeftRadius || rimStyle.borderRadius || '0';
      const rimRadius = radiusValue.endsWith('%')
        ? (Number.parseFloat(radiusValue) * Math.min(opticalWidth, opticalHeight)) / 100
        : Number.parseFloat(radiusValue) || 0;
      const opticalRadius = rowGeom ? rowGeom.rowRadius : rimRadius;
      const descendants = surfaceKeys.filter(
        (child) =>
          child !== element && child.parentElement?.closest(`[${SURFACE}='true']`) === element
      );
      const childMetrics = [];

      for (const child of descendants) {
        const box = (surfaces.get(child).row || child).getBoundingClientRect();

        if (!(box.width > 0 && box.height > 0)) continue;
        const style = getComputedStyle(child);
        const radius = (value, size) =>
          value?.endsWith('%')
            ? (Number.parseFloat(value) * size) / 100
            : Number.parseFloat(value) || 0;
        const corners = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map((corner) => {
          const values = String(style[`border${corner}Radius`] || style.borderRadius || '0').split(
            /\s+/
          );

          return [
            Math.min(box.width / 2, radius(values[0], box.width)),
            Math.min(box.height / 2, radius(values[1] || values[0], box.height)),
          ];
        });

        childMetrics.push({ box, corners });
      }
      plans.push({
        element,
        parts,
        hostBox,
        scale,
        rowGeom,
        opticalWidth,
        opticalHeight,
        opticalRadius,
        childMetrics,
      });
    }

    // Phase 2 (write-only + single batched SVG defs append): apply geometry, optics and masks.
    const pendingDefs = [];

    beforeWrite?.(pendingDefs);

    for (const plan of plans) {
      const {
        parts,
        hostBox,
        scale,
        rowGeom,
        opticalWidth,
        opticalHeight,
        opticalRadius,
        childMetrics,
      } = plan;

      if (rowGeom) {
        for (const [paint, inset] of [
          [parts.rim, 0],
          [parts.fill, parts.rim.hidden ? 0 : parts.edgeWidth],
        ]) {
          paint.style.inset = 'auto';
          paint.style.left = `${rowGeom.left + inset}px`;
          paint.style.top = `${rowGeom.top + inset}px`;
          paint.style.width = `${Math.max(0, rowGeom.width - inset * 2)}px`;
          paint.style.height = `${Math.max(0, rowGeom.height - inset * 2)}px`;
          paint.style.borderRadius = `${Math.max(0, rowGeom.rowRadius - inset)}px`;
        }
      }
      const opticalInset =
        namespace.profileGlassOptics?.update(parts.rim, {
          width: opticalWidth,
          height: opticalHeight,
          radius: opticalRadius,
          // A bevel needs room for a continuous displacement field. The stored
          // width still controls its narrow tint contour, not the inward lens.
          edgeWidth: Math.min(12, parts.edgeWidth * 4),
          baseEdgeWidth: parts.edgeWidth,
          strength: parts.rim.hidden ? 0 : parts.edgeStrength,
          deferAppend: pendingDefs,
        }) ?? parts.edgeWidth;
      // Glass owns one full-size filtered plane. Cutting the fill back by the
      // bevel width creates an abrupt clear band around the darker interior.
      // The rim now contributes only its narrow tint/highlight on that plane.
      const inset = parts.rim.hidden || parts.fullMaterial ? 0 : opticalInset;

      parts.fill.style.setProperty(
        '--fes-profile-glass-refraction',
        parts.fullMaterial
          ? parts.rim.style.getPropertyValue('--fes-profile-glass-refraction') || 'blur(0px)'
          : 'blur(0px)'
      );
      parts.rim.style.padding = `${opticalInset}px`;

      let rect;

      if (rowGeom) {
        const fillLeft = rowGeom.left + inset;
        const fillTop = rowGeom.top + inset;
        const fillWidth = Math.max(0, opticalWidth - inset * 2);
        const fillHeight = Math.max(0, opticalHeight - inset * 2);

        parts.fill.style.left = `${fillLeft}px`;
        parts.fill.style.top = `${fillTop}px`;
        parts.fill.style.width = `${fillWidth}px`;
        parts.fill.style.height = `${fillHeight}px`;
        parts.fill.style.borderRadius = `${Math.max(0, rowGeom.rowRadius - inset)}px`;
        rect = {
          left: (rowGeom.box.left || 0) + inset * scale,
          top: (rowGeom.box.top || 0) + inset * scale,
          width: fillWidth * scale,
          height: fillHeight * scale,
        };
      } else {
        const padTop = parts.fullMaterial ? 0 : Math.max(parts.borders[0], inset);
        const padRight = parts.fullMaterial ? 0 : Math.max(parts.borders[1], inset);
        const padBottom = parts.fullMaterial ? 0 : Math.max(parts.borders[2], inset);
        const padLeft = parts.fullMaterial ? 0 : Math.max(parts.borders[3], inset);

        parts.fill.style.inset = parts.borders
          .map((border) => `${parts.fullMaterial ? -border : Math.max(0, inset - border)}px`)
          .join(' ');
        parts.fill.style.borderRadius = `${Math.max(0, opticalRadius - inset)}px`;
        rect = {
          left: (hostBox.left || 0) + padLeft * scale,
          top: (hostBox.top || 0) + padTop * scale,
          width: Math.max(0, (hostBox.width || 0) - (padLeft + padRight) * scale),
          height: Math.max(0, (hostBox.height || 0) - (padTop + padBottom) * scale),
        };
      }

      const holes = [];

      for (const { box, corners } of childMetrics) {
        const left = box.left - rect.left;
        const top = box.top - rect.top;
        const right = left + box.width;
        const bottom = top + box.height;
        const [tl, tr, br, bl] = corners;
        const arc = (radii, endX, endY) => {
          const [x, y] = radii;

          return x > 0 && y > 0 ? `A${x} ${y} 0 0 1 ${endX} ${endY}` : `L${endX} ${endY}`;
        };
        const path = `M${left + tl[0]} ${top} H${right - tr[0]} ${arc(tr, right, top + tr[1])}
          V${bottom - br[1]} ${arc(br, right - br[0], bottom)} H${left + bl[0]}
          ${arc(bl, left, bottom - bl[1])} V${top + tl[1]} ${arc(tl, left + tl[0], top)} Z`;

        holes.push(`<path fill="black" d="${path}"/>`);
      }
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${rect.width}" height="${rect.height}"><rect width="100%" height="100%" fill="white"/>${holes.join('')}</svg>`;
      const mask = holes.length ? `url("data:image/svg+xml,${encodeURIComponent(svg)}")` : '';

      if (parts.fill.style.maskImage !== mask) {
        parts.fill.style.maskImage = mask;
        parts.fill.style.maskMode = mask ? 'luminance' : '';
        parts.fill.style.maskSize = mask ? '100% 100%' : '';
        parts.fill.style.maskRepeat = mask ? 'no-repeat' : '';
      }
    }
    try {
      afterWrite?.(pendingDefs);
    } finally {
      if (pendingDefs.length) {
        const fragment = document.createDocumentFragment();

        fragment.append(...pendingDefs);
        document.documentElement.append(fragment);
      }
    }
  }

  namespace.matchPowerSaving?.subscribe(() => {
    if (namespace.matchPowerSaving.isActive()) clear();
  });

  namespace.profileLiveRim = {
    update,
    clear,
    refresh: () => {
      if (!current) return;
      try {
        measureGlass(() => update(current));
      } catch {
        clear();
      }
    },
  };
})();
