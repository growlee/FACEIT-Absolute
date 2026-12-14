(() => {
  if (window.top !== window || location.pathname !== '/referrals/welcome') return;
  // Only the API-rendered welcome page carries this tag; any other page there binds nothing.
  const visitTag = document.querySelector('meta[name="referral-visit"]');

  if (!visitTag) return;
  const button = /** @type {HTMLButtonElement} */ (document.getElementById('open-customization'));
  const status = document.getElementById('customization-status');

  // The page carries its status messages in its own language; older pages are Russian.
  const copy = (element, name, fallback) => element.dataset?.[name] || fallback;

  if (button && status) {
    const ready = copy(status, 'ready', 'Кастомизация откроется в поп-апе расширения.');

    button.disabled = false;
    status.textContent = ready;
    button.addEventListener('click', (event) => {
      if (!event.isTrusted || button.disabled) return;
      button.disabled = true;
      chrome.runtime.sendMessage({ type: 'fesReferralCustomizationOpen' }, (reply) => {
        const failed = chrome.runtime.lastError || reply?.ok !== true;

        button.disabled = false;
        status.textContent = failed
          ? copy(
              status,
              'failed',
              'Не удалось открыть поп-ап. Открой расширение через его значок в браузере и выбери «Кастомизация».'
            )
          : ready;
      });
    });
  }
  const visitId = visitTag.getAttribute('content') || null;

  chrome.runtime.sendMessage({ type: 'fesReferralWelcome', visit_id: visitId }, (reply) => {
    const message = document.getElementById('referral-status');
    const failed = chrome.runtime.lastError || reply?.ok !== true;

    if (!message) return;
    if (failed)
      message.textContent = copy(
        message,
        'failed',
        'Источник не удалось сохранить. Расширением можно пользоваться.'
      );
    else
      message.textContent = visitId
        ? copy(message, 'invited', 'Приглашение обработано. Можно начинать!')
        : copy(message, 'unknown', 'Можно начинать! Источник приглашения неизвестен.');
  });
})();
