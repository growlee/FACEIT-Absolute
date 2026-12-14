(() => {
  const faceitAbsoluteNamespace = (globalThis.FACEIT_ABSOLUTE ||= {});
  const contentI18n = faceitAbsoluteNamespace.i18n;

  if (!contentI18n) {
    throw new Error(
      '[FACEIT ABSOLUTE] src/content/utils/i18n.js must load before render/progress.js'
    );
  }

  const { t, escapeHtml } = contentI18n;

  function renderProgress(loaded, total) {
    const percent = total ? Math.round((loaded / total) * 100) : 0;

    return `
    <div class="fes-progress" aria-label="${escapeHtml(t('loadingProgress', { loaded, total }))}">
      <div class="fes-progress__meta">
        <span>${globalThis.FACEIT_ABSOLUTE.i18n.label('loadingProgress', { loaded, total })}</span>
        <strong>${percent}%</strong>
      </div>
      <div class="fes-progress__track">
        <div class="fes-progress__bar" style="width: ${percent}%"></div>
      </div>
    </div>
  `;
  }

  function renderCompactProgress(loaded, total) {
    const percent = total ? Math.round((loaded / total) * 100) : 0;

    return `
    <div class="fes-progress fes-progress--compact" aria-label="${escapeHtml(t('loadingProgress', { loaded, total }))}">
      <div class="fes-progress__track">
        <div class="fes-progress__bar" style="width: ${percent}%"></div>
      </div>
    </div>
  `;
  }

  const progressRender = Object.freeze({
    renderProgress,
    renderCompactProgress,
  });

  faceitAbsoluteNamespace.registerModule('progressRender', progressRender);
  globalThis.FACEIT_ABSOLUTE_PROGRESS_RENDER = /** @type {any} */ (progressRender);
})();
