(() => {
  const namespace = (globalThis.FACEIT_ABSOLUTE ||= {});
  const ACTIVE = 'data-fes-profile-glass-scroll-owner';
  let state = null;
  let nextId = 0;

  function supported() {
    const supports = globalThis.CSS?.supports;

    return Boolean(
      supports &&
      (supports('backdrop-filter', 'blur(2px)') ||
        supports('-webkit-backdrop-filter', 'blur(2px)')) &&
      (supports('mask-composite', 'exclude') || supports('-webkit-mask-composite', 'xor')) &&
      !globalThis.matchMedia?.('(forced-colors: active)').matches
    );
  }

  function scrollable(element) {
    const overflow = getComputedStyle(element).overflowY;

    return /^(auto|scroll|overlay)$/u.test(overflow);
  }

  function discover(layer) {
    if (layer.closest('[role="dialog"], dialog, [aria-modal="true"]')) return null;
    // The live profile's whole-page canvas body is inside CanvasHolder; the narrower
    // PrimaryContent subtree is an independent inner scroller and must stay native.
    const canvasBody = layer.querySelector('#canvas-body');

    if (canvasBody) return canvasBody;
    for (let element = layer; element; element = element.parentElement) {
      if (scrollable(element)) return element;
    }
    const root = document.scrollingElement;

    // Root scrolling is considered only when it contains the supplied profile layer.
    if (root?.contains(layer)) {
      return root;
    }

    return null;
  }

  function locked(container) {
    const elements = [container];

    if (container === document.scrollingElement) elements.push(document.body);

    const modal = document.querySelector('dialog[open], [aria-modal="true"]');
    const modalBox = modal?.getBoundingClientRect();

    return (
      Boolean(modalBox?.width && modalBox.height) ||
      elements.some((element) => /^(hidden|clip)$/u.test(getComputedStyle(element).overflowY))
    );
  }

  function clear() {
    const previous = state;

    state = null;
    if (!previous) return;
    if (previous.frame !== null) cancelAnimationFrame(previous.frame);
    previous.resizeObserver?.disconnect();
    previous.lockObserver?.disconnect();
    previous.modalObserver?.disconnect();
    for (const remove of previous.listeners) remove();
    if (previous.drag) {
      try {
        previous.thumb.releasePointerCapture(previous.drag.pointerId);
      } catch {
        // Capture may already have been released by the browser.
      }
    }
    namespace.profileGlassOptics?.remove(previous.rim);
    previous.track.remove();
    if (previous.container.getAttribute(ACTIVE) === previous.id) {
      previous.container.removeAttribute(ACTIVE);
    }
    if (previous.assignedId && previous.container.id === previous.id) {
      previous.container.removeAttribute('id');
    }
  }

  function suspend() {
    if (!state) return false;
    const { container, track, thumb, drag, id } = state;

    state.drag = null;
    if (drag) {
      try {
        thumb.releasePointerCapture(drag.pointerId);
      } catch {
        // Browser cancellation may have released capture first.
      }
    }
    namespace.profileGlassOptics?.remove(state.rim);
    track.remove();
    if (container.getAttribute(ACTIVE) === id) container.removeAttribute(ACTIVE);

    return false;
  }

  function observeContent() {
    if (!state?.resizeObserver) return;
    const { container, layer, track, resizeObserver, observedContent } = state;
    const targets = new Set([container, layer]);

    // The backdrop does not measure content growth. Observe the actual canvas
    // content wrappers and their immediate sections, excluding our own fixed DOM.
    for (const child of container.children) {
      if (child === track) continue;
      targets.add(child);
      for (const section of child.children) targets.add(section);
    }
    for (const element of observedContent) {
      if (!targets.has(element)) {
        resizeObserver.unobserve(element);
        observedContent.delete(element);
      }
    }
    for (const element of targets) {
      if (observedContent.has(element)) continue;
      resizeObserver.observe(element);
      observedContent.add(element);
    }
  }

  function observeModals() {
    if (!state?.modalObserver) return;
    const observer = state.modalObserver;

    observer.disconnect();
    // Existing native dialogs open without child-list or scroll-lock mutations.
    // Watch only modal state in the subtree, then visibility on actual dialogs.
    observer.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ['open', 'aria-modal'],
    });
    for (const modal of document.querySelectorAll('dialog, [role="dialog"], [aria-modal]')) {
      observer.observe(modal, {
        attributes: true,
        attributeFilter: ['open', 'aria-modal', 'class', 'style', 'hidden', 'aria-hidden'],
      });
    }
  }

  function listen(target, name, handler, options) {
    const safeHandler = (event) => {
      try {
        handler(event);
      } catch {
        clear();
      }
    };

    target.addEventListener(name, safeHandler, options);
    state.listeners.push(() => target.removeEventListener(name, safeHandler, options));
  }

  function geometry(deferCommit = false) {
    const current = state;
    const empty = deferCommit ? null : false;

    if (!current) return empty;
    const { container, layer, track, thumb, rim } = current;

    if (!layer.isConnected || !container.isConnected) {
      clear();

      return empty;
    }
    if (!supported() || locked(container)) {
      suspend();

      return empty;
    }
    const rootStyle = getComputedStyle(document.documentElement);

    const rimHidden = !(
      Number.parseFloat(rootStyle.getPropertyValue('--fes-profile-glass-edge-width') || '0') > 0 &&
      Number.parseFloat(rootStyle.getPropertyValue('--fes-profile-glass-edge-strength') || '0') > 0
    );
    const baseEdgeWidth = Math.min(
      3,
      Number.parseFloat(rootStyle.getPropertyValue('--fes-profile-glass-edge-width')) || 0
    );
    const edgeStrength =
      Number.parseFloat(rootStyle.getPropertyValue('--fes-profile-glass-edge-strength')) || 0;
    const fullscreenBackdrop = document.querySelector(
      '[data-fes-profile-background-fullscreen-backdrop]'
    );
    // The native canvas: CanvasHolder, or <main> around #canvas-wrapper since the 2026-12 shell.
    const shellCanvas = document.getElementById('canvas-wrapper')?.parentElement;
    const canvas =
      layer.closest('[class*="CanvasHolder-sc-1fbfad92"]') ||
      (shellCanvas?.tagName === 'MAIN' && shellCanvas.contains(layer) ? shellCanvas : null);
    const backdrop =
      fullscreenBackdrop ||
      canvas?.querySelector(':scope > [data-fes-profile-background-backdrop]') ||
      layer.querySelector('[data-fes-profile-background-backdrop]');

    if (!backdrop?.isConnected) {
      suspend();

      return empty;
    }
    // Preserve native canvas bounds for cropped image hosts, including the
    // legacy descendant backdrop. Video uses the same canvas-sized surface.
    const rootClasses = document.documentElement.classList;
    const paintedCanvas =
      !fullscreenBackdrop &&
      rootClasses.contains('fes-profile-background-enabled') &&
      !rootClasses.contains('profile-background-fullscreen') &&
      canvas &&
      /url\(/iu.test(getComputedStyle(canvas).backgroundImage);
    const painted = (paintedCanvas ? canvas : backdrop).getBoundingClientRect();
    const box = container.getBoundingClientRect();
    const viewport = globalThis.visualViewport;
    const viewportTop = viewport?.offsetTop || 0;
    const viewportLeft = viewport?.offsetLeft || 0;
    const viewportBottom = viewportTop + (viewport?.height || globalThis.innerHeight);
    const viewportRight = viewportLeft + (viewport?.width || globalThis.innerWidth);
    const root = container === document.scrollingElement;
    const top = Math.max(viewportTop, painted.top, root ? viewportTop : box.top);
    const bottom = Math.min(viewportBottom, painted.bottom, root ? viewportBottom : box.bottom);
    const right = Math.min(viewportRight, painted.right, root ? viewportRight : box.right);
    const left = Math.max(viewportLeft, painted.left, root ? viewportLeft : box.left);
    const height = bottom - top - 8;
    const max = Math.max(0, container.scrollHeight - container.clientHeight);

    if (!max || height < 40 || right - left < 24) {
      suspend();

      return empty;
    }
    const length = Math.min(
      height,
      Math.max(36, (height * container.clientHeight) / container.scrollHeight)
    );
    const travel = Math.max(0, height - length);
    const value = Math.min(max, Math.max(0, container.scrollTop));

    const commit = (pendingDefs) => {
      if (state !== current || !layer.isConnected || !container.isConnected) return false;
      rim.hidden = rimHidden;
      current.metrics = { max, travel, length, top: top + 4, height };
      track.style.top = `${top + 4}px`;
      track.style.left = `${right - 24}px`;
      track.style.height = `${height}px`;
      thumb.style.height = `${length}px`;
      thumb.style.transform = `translateY(${travel ? (value / max) * travel : 0}px)`;
      thumb.setAttribute('aria-valuemax', String(max));
      thumb.setAttribute('aria-valuenow', String(Math.round(value)));
      // Resume only after a usable background/viewport/overflow was established.
      // The detached track retains its handlers while ON, but is never focusable.
      if (!track.isConnected) container.append(track);
      // Do not suppress a native control until the styled overlay has measurable geometry.
      let measured = track.getBoundingClientRect();

      // FACEIT's CanvasHolder uses contain: layout paint, so a fixed descendant
      // is positioned from that padding box rather than the viewport. Keep the
      // overlay in its native scroller for wheel/touch chaining, but correct the
      // containing-block translation before suppressing the native scrollbar.
      const offsetX = measured.left - (right - 24);
      const offsetY = measured.top - (top + 4);

      if (Math.abs(offsetX) > 0.5 || Math.abs(offsetY) > 0.5) {
        track.style.left = `${right - 24 - offsetX}px`;
        track.style.top = `${top + 4 - offsetY}px`;
        measured = track.getBoundingClientRect();
      }

      if (
        getComputedStyle(track).position !== 'fixed' ||
        measured.width < 20 ||
        measured.width > 28 ||
        Math.abs(measured.height - height) > 2 ||
        Math.abs(measured.left - (right - 24)) > 2 ||
        Math.abs(measured.top - (top + 4)) > 2 ||
        !thumb.setPointerCapture
      ) {
        return suspend();
      }
      if (rim.hidden) namespace.profileGlassOptics?.remove(rim);
      else {
        const rimStyle = getComputedStyle(rim);
        const rimWidth = Number.parseFloat(rimStyle.width) || 8;
        const rimHeight = Number.parseFloat(rimStyle.height) || length;
        const opticalInset = namespace.profileGlassOptics?.update(rim, {
          width: rimWidth,
          height: rimHeight,
          radius: rimWidth / 2,
          edgeWidth: baseEdgeWidth * 4,
          baseEdgeWidth,
          strength: edgeStrength,
          deferAppend: pendingDefs,
        });

        rim.style.padding = `${opticalInset ?? baseEdgeWidth}px`;
      }
      container.setAttribute(ACTIVE, current.id);

      return true;
    };

    return deferCommit ? commit : commit();
  }

  function schedule() {
    if (!state || state.frame !== null) return;
    state.frame = requestAnimationFrame(() => {
      if (!state) return;
      state.frame = null;
      try {
        geometry();
      } catch {
        clear();
      }
    });
  }

  function move(value) {
    if (!state || !geometry()) return;
    state.container.scrollTop = Math.min(state.metrics.max, Math.max(0, value));
    schedule();
  }

  function endDrag(event) {
    if (!state?.drag || event.pointerId !== state.drag.pointerId) return;
    const { thumb, drag } = state;

    state.drag = null;
    try {
      thumb.releasePointerCapture(drag.pointerId);
    } catch {
      // lostpointercapture/pointercancel may have already released it.
    }
  }

  /**
   * Update the scrollbar for the current profile layer.
   *
   * @param {{layer?: HTMLElement, enabled?: boolean, hasBackground?: boolean, deferCommit?: boolean}} options Current surface.
   * @returns {boolean|((pendingDefs?: Element[]) => boolean)|null} Visibility flag, or deferred commit callback/null when `deferCommit` is true.
   */
  function update({ layer, enabled, hasBackground, deferCommit = false } = {}) {
    try {
      if (
        namespace.matchPowerSaving?.isActive() ||
        !enabled ||
        !hasBackground ||
        !layer?.isConnected
      ) {
        clear();

        return deferCommit ? null : false;
      }
      const container = discover(layer);

      if (!container) {
        clear();

        return deferCommit ? null : false;
      }
      if (state?.container === container && state.layer === layer) {
        observeContent();
        observeModals();

        return geometry(deferCommit);
      }
      clear();
      const track = document.createElement('div');
      const thumb = document.createElement('div');
      const rim = document.createElement('span');
      const assignedId = !container.id;
      let id = container.id;

      if (assignedId) {
        do {
          id = `fes-profile-scroll-${++nextId}`;
        } while (document.getElementById(id));
        container.id = id;
      }
      state = {
        container,
        layer,
        track,
        thumb,
        rim,
        id,
        assignedId,
        listeners: [],
        frame: null,
        drag: null,
        resizeObserver: /** @type {ResizeObserver|null} */ (null),
        lockObserver: /** @type {MutationObserver|null} */ (null),
        modalObserver: /** @type {MutationObserver|null} */ (null),
        observedContent: new Set(),
      };
      track.className = 'fes-profile-glass-scroll-track';
      thumb.className = 'fes-profile-glass-scroll-thumb';
      rim.className = 'fes-profile-glass-scroll-rim';
      rim.setAttribute('aria-hidden', 'true');
      thumb.tabIndex = 0;
      thumb.setAttribute('role', 'scrollbar');
      thumb.setAttribute(
        'aria-label',
        globalThis.FACEIT_ABSOLUTE.i18n.literal('Прокрутка профиля')
      );
      thumb.setAttribute('aria-controls', id);
      thumb.setAttribute('aria-orientation', 'vertical');
      thumb.setAttribute('aria-valuemin', '0');
      thumb.append(rim);
      track.append(thumb);
      globalThis.FACEIT_ABSOLUTE.i18n.localizeOwned(thumb);
      // Keep native wheel/touch scroll chaining on the actual scroller, including
      // when the pointer is over the track. No wheel handler or synthetic physics.
      listen(container, 'scroll', schedule, { passive: true });
      listen(globalThis, 'resize', schedule, { passive: true });
      if (globalThis.visualViewport) {
        listen(globalThis.visualViewport, 'resize', schedule, { passive: true });
        listen(globalThis.visualViewport, 'scroll', schedule, { passive: true });
      }
      const forcedColors = globalThis.matchMedia?.('(forced-colors: active)');

      if (forcedColors?.addEventListener) listen(forcedColors, 'change', schedule);
      listen(thumb, 'pointerdown', (event) => {
        if (event.button !== 0 || !geometry()) return;
        event.preventDefault();
        thumb.focus({ preventScroll: true });
        thumb.setPointerCapture(event.pointerId);
        state.drag = { pointerId: event.pointerId, y: event.clientY, value: container.scrollTop };
      });
      listen(thumb, 'pointermove', (event) => {
        if (state?.drag?.pointerId !== event.pointerId || !geometry()) return;
        const { drag, metrics } = state;

        move(
          drag.value +
            (metrics.travel ? ((event.clientY - drag.y) / metrics.travel) * metrics.max : 0)
        );
      });
      for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        listen(thumb, name, endDrag);
      }
      listen(track, 'pointerdown', (event) => {
        if (event.target !== track || event.button !== 0 || !geometry()) return;
        event.preventDefault();
        thumb.focus({ preventScroll: true });
        const { top, length, travel, max } = state.metrics;

        move(travel ? ((event.clientY - top - length / 2) / travel) * max : 0);
      });
      listen(thumb, 'keydown', (event) => {
        if (event.target !== thumb || event.altKey || event.ctrlKey || event.metaKey || !geometry())
          return;
        const page = container.clientHeight * 0.9;
        const commands = { ArrowUp: -40, ArrowDown: 40, PageUp: -page, PageDown: page };

        if (event.key === 'Home' || event.key === 'End') {
          event.preventDefault();
          move(event.key === 'Home' ? 0 : state.metrics.max);
        } else if (Object.hasOwn(commands, event.key)) {
          event.preventDefault();
          move(container.scrollTop + commands[event.key]);
        }
      });
      if (globalThis.ResizeObserver) {
        state.resizeObserver = new ResizeObserver(schedule);
        observeContent();
      }
      if (globalThis.MutationObserver) {
        // Lock changes are often style/class-only and never reach the parent's
        // content lifecycle observer. This observes no subtree and does no discovery.
        state.lockObserver = new MutationObserver(schedule);
        for (const element of new Set([container, document.documentElement, document.body])) {
          state.lockObserver.observe(element, {
            attributes: true,
            attributeFilter: ['class', 'style'],
          });
        }
        state.modalObserver = new MutationObserver(schedule);
        observeModals();
      }

      return geometry(deferCommit);
    } catch {
      clear();

      return deferCommit ? null : false;
    }
  }

  namespace.matchPowerSaving?.subscribe(() => {
    if (namespace.matchPowerSaving.isActive()) clear();
  });

  namespace.profileGlassScrollbar = { update, clear };
})();
