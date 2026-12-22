(() => {
  const namespace = (globalThis.FACEIT_ABSOLUTE ||= {});
  const PROPERTY = '--fes-profile-glass-refraction';
  const ATTRIBUTE = 'data-fes-glass-optics';
  const SVG = 'http://www.w3.org/2000/svg';
  const states = new WeakMap();
  let sequence = 0;

  const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));
  const number = (value, fallback) => (Number.isFinite(Number(value)) ? Number(value) : fallback);

  function geometry(options) {
    const width = number(options.width, 0);
    const height = number(options.height, 0);

    if (width <= 0 || height <= 0) return null;
    const radius = clamp(number(options.radius, 0), 0, Math.min(width, height) / 2);
    const edgeWidth = clamp(number(options.edgeWidth, 2), 0.5, Math.min(width, height) / 2);
    const ratio = Math.min(1, 2048 / Math.max(width, height), Math.sqrt(524288 / (width * height)));

    // Do not silently turn a narrow optical edge into an undersampled stripe.
    if (1 / ratio > Math.max(1, edgeWidth / 2)) return null;

    return {
      width,
      height,
      radius,
      edgeWidth,
      columns: Math.ceil(width * ratio),
      rows: Math.ceil(height * ratio),
    };
  }

  function mapPixels(shape, context) {
    const { width, height, radius, edgeWidth, columns, rows } = shape;
    const image = context.createImageData(columns, rows);

    for (let row = 0; row < rows; row++) {
      const y = ((row + 0.5) / rows - 0.5) * height;

      for (let column = 0; column < columns; column++) {
        const x = ((column + 0.5) / columns - 0.5) * width;
        const qx = Math.abs(x) - width / 2 + radius;
        const qy = Math.abs(y) - height / 2 + radius;
        const ox = Math.max(qx, 0);
        const oy = Math.max(qy, 0);
        const length = Math.hypot(ox, oy);
        const distance = length + Math.min(Math.max(qx, qy), 0) - radius;
        // Rounded-rectangle signed-distance gradient. The medial axis is only
        // ambiguous in the interior, where the smooth envelope has vanished.
        let nx = qx > qy ? Math.sign(x) : 0;
        let ny = qy > qx ? Math.sign(y) : 0;

        if (length) {
          nx = (Math.sign(x) * ox) / length;
          ny = (Math.sign(y) * oy) / length;
        }
        const t = clamp(1 + distance / edgeWidth, 0, 1);
        const envelope = t * t * (3 - 2 * t);
        const offset = (row * columns + column) * 4;

        image.data[offset] = Math.round(128 + 127 * nx * envelope);
        image.data[offset + 1] = Math.round(128 + 127 * ny * envelope);
        image.data[offset + 2] = 128;
        image.data[offset + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
  }

  function makeFilter(document, shape, deferAppend) {
    const canvas = document.createElement('canvas');

    canvas.width = shape.columns;
    canvas.height = shape.rows;
    try {
      const context = canvas.getContext('2d');

      if (!context) return null;
      mapPixels(shape, context);
      const url = canvas.toDataURL('image/png');
      const svg = document.createElementNS(SVG, 'svg');
      const filter = document.createElementNS(SVG, 'filter');
      const image = document.createElementNS(SVG, 'feImage');
      const transfer = document.createElementNS(SVG, 'feComponentTransfer');
      const displacement = document.createElementNS(SVG, 'feDisplacementMap');
      let id;

      do id = `fes-profile-glass-optics-${++sequence}`;
      while (document.getElementById(id));
      svg.setAttribute('data-fes-profile-glass-optics-defs', 'true');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('focusable', 'false');
      svg.setAttribute('width', '0');
      svg.setAttribute('height', '0');
      svg.style.cssText = 'position:absolute;pointer-events:none;overflow:hidden';
      filter.id = id;
      filter.setAttribute('filterUnits', 'userSpaceOnUse');
      filter.setAttribute('primitiveUnits', 'userSpaceOnUse');
      filter.setAttribute('x', '0');
      filter.setAttribute('y', '0');
      filter.setAttribute('width', String(shape.width));
      filter.setAttribute('height', String(shape.height));
      filter.setAttribute('color-interpolation-filters', 'sRGB');
      image.setAttribute('href', url);
      image.setAttribute('x', '0');
      image.setAttribute('y', '0');
      image.setAttribute('width', String(shape.width));
      image.setAttribute('height', String(shape.height));
      image.setAttribute('preserveAspectRatio', 'none');
      image.setAttribute('result', 'geometry');
      transfer.setAttribute('in', 'geometry');
      transfer.setAttribute('result', 'normals');
      // Exact neutral 128 -> 0.5, so the interior has zero displacement,
      // rather than the small uniform offset from ordinary 8-bit encoding.
      for (const channel of ['R', 'G']) {
        const func = document.createElementNS(SVG, `feFunc${channel}`);

        func.setAttribute('type', 'linear');
        func.setAttribute('slope', String(255 / 254));
        func.setAttribute('intercept', String(-1 / 254));
        transfer.append(func);
      }
      displacement.setAttribute('in', 'SourceGraphic');
      displacement.setAttribute('in2', 'normals');
      displacement.setAttribute('xChannelSelector', 'R');
      displacement.setAttribute('yChannelSelector', 'G');
      filter.append(image, transfer, displacement);
      svg.append(filter);
      // A root sibling of the painted body/profile avoids their backdrop roots.
      if (Array.isArray(deferAppend)) deferAppend.push(svg);
      else document.documentElement.append(svg);

      return { svg, displacement, value: `url("#${id}")` };
    } finally {
      // The PNG is now owned by feImage; release the temporary pixel buffer.
      canvas.width = 0;
      canvas.height = 0;
    }
  }

  function remove(rim) {
    const state = states.get(rim);

    if (!state) return;
    state.filter?.svg.remove();
    if (rim.style.getPropertyValue(PROPERTY) === state.value) {
      if (state.previous) rim.style.setProperty(PROPERTY, state.previous, state.priority);
      else rim.style.removeProperty(PROPERTY);
    }
    if (rim.getAttribute(ATTRIBUTE) === state.mode) {
      if (state.attribute === null) rim.removeAttribute(ATTRIBUTE);
      else rim.setAttribute(ATTRIBUTE, state.attribute);
    }
    states.delete(rim);
  }

  function update(rim, options = {}) {
    if (!rim?.style || !rim.ownerDocument) return;
    if (namespace.matchPowerSaving?.isActive()) {
      remove(rim);

      return;
    }
    let state = states.get(rim);

    if (!state) {
      state = {
        previous: rim.style.getPropertyValue(PROPERTY),
        priority: rim.style.getPropertyPriority(PROPERTY),
        attribute: rim.getAttribute(ATTRIBUTE),
      };
      states.set(rim, state);
    }
    const strength = clamp(number(options.strength, 0), 0, 1);
    const shape = geometry(options);
    // Gecko URL backdrop filtering remains explicitly fallback until visual
    // rendering is proven. CSS.supports alone is not that proof.
    const gecko =
      /Gecko\//u.test(globalThis.navigator?.userAgent || '') &&
      !/like Gecko/u.test(globalThis.navigator?.userAgent || '');
    const key = !gecko && shape && strength > 0 ? JSON.stringify(shape) : '';

    if (key !== state.key || (state.filter && !state.filter.svg.isConnected)) {
      state.filter?.svg.remove();
      state.filter = null;
      state.key = key;
      if (key) {
        try {
          state.filter = makeFilter(rim.ownerDocument, shape, options.deferAppend);
        } catch {
          // Canvas/SVG resource failure degrades to the existing blur material.
        }
      }
    }
    if (state.filter)
      state.filter.displacement.setAttribute(
        'scale',
        String(Math.min(24, 3 * shape.edgeWidth) * strength)
      );
    state.value = state.filter?.value || 'blur(0px)';
    state.mode = state.filter ? 'refractive' : 'fallback';
    rim.style.setProperty(PROPERTY, state.value);
    rim.setAttribute(ATTRIBUTE, state.mode);

    return state.filter ? shape.edgeWidth : number(options.baseEdgeWidth, options.edgeWidth);
  }

  namespace.profileGlassOptics = { update, remove };
})();
