(() => {
  'use strict';

  if (
    window !== window.top ||
    location.origin !== 'https://faceit-api.eelworg.ru' ||
    location.pathname !== '/extension/auth/faceit/callback'
  )
    return;

  // A login that did not finish: its page names the extension; make the name a link.
  const link = document.getElementById('open-extension');

  if (link) {
    const status = document.getElementById('open-extension-status');

    link.setAttribute('href', '#');
    link.addEventListener('click', (event) => {
      event.preventDefault();
      if (!event.isTrusted) return;
      if (status) status.textContent = '';
      chrome.runtime.sendMessage({ type: 'fesFaceitAuthPopupOpen' }, (reply) => {
        if ((chrome.runtime.lastError || reply?.ok !== true) && status)
          status.textContent = status.dataset.failed || '';
      });
    });

    return;
  }

  const requestId = document.body?.dataset.fesAuthRequestId || '';
  const completionCode = document.body?.dataset.fesAuthCompletionCode || '';

  if (!/^[0-9a-f-]{36}$/i.test(requestId) || !/^[A-Za-z0-9_-]{43}$/.test(completionCode)) return;

  // No page events and no bearer response. The worker checks the originating
  // pending request and tab before redeeming this single-use callback proof.
  /** @type {import('../../../types/faceit-auth.js').AuthCommands['fesFaceitAuthComplete']} */
  const message = {
    type: 'fesFaceitAuthComplete',
    auth_request_id: requestId,
    completion_code: completionCode,
  };

  chrome.runtime.sendMessage(message, () => {
    void chrome.runtime.lastError;
  });
})();
