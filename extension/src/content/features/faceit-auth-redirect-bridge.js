(() => {
  const AUTHORIZE_ORIGIN = 'https://accounts.faceit.com';
  const AUTHORIZE_PATH = '/api/v1/authorize';
  const BACKEND_CALLBACK = 'https://faceit-api.eelworg.ru/extension/auth/faceit/callback';
  let didRedirect = false;

  function isAuthorizeUrl(value) {
    try {
      const url = new URL(String(value || ''), location.href);

      return url.origin === AUTHORIZE_ORIGIN && url.pathname === AUTHORIZE_PATH;
    } catch {
      return false;
    }
  }

  function maybeRedirectToBackendCallback(payload) {
    if (didRedirect || !payload || typeof payload !== 'object') return;
    if (payload.redirect_uri !== BACKEND_CALLBACK) return;
    if (typeof payload.code !== 'string' || typeof payload.state !== 'string') return;

    didRedirect = true;

    const callbackUrl = new URL(BACKEND_CALLBACK);

    callbackUrl.searchParams.set('code', payload.code);
    callbackUrl.searchParams.set('state', payload.state);
    location.assign(callbackUrl.href);
  }

  function getFetchRequestUrl(request) {
    if (request && typeof request === 'object' && 'url' in request) return request.url;

    return request;
  }

  const originalFetch = window.fetch;

  if (typeof originalFetch === 'function') {
    window.fetch = async (...args) => {
      const response = await originalFetch(...args);
      const requestUrl = getFetchRequestUrl(args[0]);

      if (isAuthorizeUrl(requestUrl) || isAuthorizeUrl(response.url)) {
        response
          .clone()
          .json()
          .then(maybeRedirectToBackendCallback)
          .catch(() => {});
      }

      return response;
    };
  }

  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;
  const authorizeRequests = new WeakSet();

  XMLHttpRequest.prototype.open = function open(method, url, ...rest) {
    if (isAuthorizeUrl(url)) {
      authorizeRequests.add(this);
    } else {
      authorizeRequests.delete(this);
    }

    return originalOpen.call(this, method, url, ...rest);
  };

  XMLHttpRequest.prototype.send = function send(...args) {
    if (authorizeRequests.has(this)) {
      this.addEventListener(
        'loadend',
        () => {
          try {
            if (this.responseType === 'json') {
              maybeRedirectToBackendCallback(this.response);

              return;
            }
            if (
              (this.responseType === '' || this.responseType === 'text') &&
              typeof this.responseText === 'string' &&
              this.responseText
            ) {
              maybeRedirectToBackendCallback(JSON.parse(this.responseText));
            }
          } catch {
            // Ignore non-JSON or unreadable authorize responses.
          }
        },
        { once: true }
      );
    }

    return originalSend.apply(this, args);
  };
})();
