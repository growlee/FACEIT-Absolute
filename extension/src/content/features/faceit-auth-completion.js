(() => {
  'use strict';

  if (
    window !== window.top ||
    location.origin !== 'https://faceit-api.eelworg.ru' ||
    location.pathname !== '/extension/auth/faceit/callback'
  )
    return;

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
