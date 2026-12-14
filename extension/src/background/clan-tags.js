/* global readFaceitAuthState, readFaceitAuthSession */
(() => {
  const api = globalThis.browser || globalThis.chrome;
  const contract = globalThis.FES_CLAN_TAGS;
  const origin = 'https://faceit-api.eelworg.ru';
  let saving = false;
  let pending = null;
  let running = null;
  let blocked = null;

  /**
   * @param {string} path API path.
   * @param {object} options Fetch options.
   * @returns {Promise<object>} Server response.
   */
  async function request(path, options = {}) {
    const response = await fetch(origin + path, {
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      ...options,
      signal: AbortSignal.timeout(15000),
    });

    if (response.status === 404) throw new Error('Общий сервис клантегов ещё не подключён.');
    if (response.status === 503)
      throw new Error('Сервис временно недоступен. Откройте настройки позднее для проверки.');
    if (response.status === 401)
      throw new Error('Подключите FACEIT-аккаунт заново в разделе «Профиль».');
    if (!response.ok) throw new Error(`Не удалось выполнить запрос (${response.status}).`);

    return response.json();
  }
  /**
   * @param {object} data Server value.
   * @param {string} id Expected account.
   * @returns {object} Validated tag.
   */
  function checked(data, id) {
    if (data?.player_id !== id || !contract.normalize(data?.tag))
      throw new Error('Некорректный ответ сервиса клантегов.');

    return { ['player_id']: id, tag: contract.normalize(data.tag) };
  }
  /**
   * @param {object} message Authorized request.
   * @returns {Promise<object>} Confirmed server value.
   */
  async function handle(message) {
    if (message.type === 'fesClanTagRead') {
      if (!contract.isPlayerId(message.playerId)) throw new Error('Invalid player ID');

      return checked(await request(`/extension/clan-tags/${message.playerId}`), message.playerId);
    }
    const auth = await readFaceitAuthState();

    if (auth.status !== 'connected' || !contract.isPlayerId(auth.faceit_player_id))
      throw new Error('Подключите FACEIT-аккаунт в разделе «Профиль».');
    if (message.type === 'fesClanTagOwn')
      return checked(
        await request(`/extension/clan-tags/${auth.faceit_player_id}`),
        auth.faceit_player_id
      );
    const tag = contract.normalize(message.tag);

    if (!tag) throw new Error('Введите до 24 символов без управляющих знаков и выберите цвет.');
    if (message.playerId !== auth.faceit_player_id)
      throw new Error('Аккаунт изменился. Откройте настройки заново.');
    if (saving) throw new Error('Дождитесь завершения сохранения.');
    saving = true;
    try {
      const session = await readFaceitAuthSession();

      if (!session) throw new Error('Подключите FACEIT-аккаунт заново.');
      const currentAuth = await readFaceitAuthState();

      if (
        currentAuth.status !== 'connected' ||
        currentAuth.faceit_player_id !== auth.faceit_player_id ||
        currentAuth.auth_request_id !== auth.auth_request_id
      )
        throw new Error('Аккаунт изменился. Откройте настройки заново.');
      let data;

      try {
        data = checked(
          await request('/extension/clan-tags/me', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session}` },
            body: JSON.stringify({ ...tag, ['auth_session']: session }),
          }),
          auth.faceit_player_id
        );
      } catch (error) {
        if (error?.name !== 'TimeoutError' && !(error instanceof TypeError)) throw error;
        // Reconcile one uncertain write with one read. Never repeat the PUT.
        try {
          data = checked(
            await request(`/extension/clan-tags/${auth.faceit_player_id}`),
            auth.faceit_player_id
          );
        } catch {
          throw new Error(
            'Ответ не получен. Откройте настройки заново, чтобы проверить сохранение.'
          );
        }
        if (data.tag.text !== tag.text || (tag.text && data.tag.color !== tag.color))
          throw new Error('Сохранение не подтверждено. Откройте настройки заново для проверки.');
      }

      // A local refresh notification cannot invalidate a confirmed server value.
      try {
        await api.storage.local.set({ fesClanTagUpdatedAt: Date.now() });
      } catch {
        // Content scripts also refresh their public tag cache every minute.
      }

      return data;
    } finally {
      saving = false;
    }
  }
  /** Drain explicit edits in the worker, independent of popup lifetime. */
  async function drain() {
    while (pending) {
      await new Promise((resolve) => setTimeout(resolve, 400));
      const batch = pending;

      pending = null;
      try {
        const data = await handle(batch.message);

        batch.waiters.forEach(({ resolve }) => resolve(data));
      } catch (error) {
        blocked = error;
        batch.waiters.forEach(({ reject }) => reject(error));
        pending?.waiters.forEach(({ reject }) => reject(error));
        pending = null;
      }
    }
  }

  /**
   * Coalesce drafts only while no write is running; never replay a failed write.
   *
   * @param {object} message Validated extension message.
   * @returns {Promise<object>} Confirmed value.
   */
  async function dispatch(message) {
    if (message.type === 'fesClanTagOwn') {
      await running;
      const data = await handle(message);

      blocked = null;

      return data;
    }
    if (message.type !== 'fesClanTagSave') return handle(message);
    if (blocked) throw blocked;
    if (!contract.normalize(message.tag)) throw new Error('Некорректный клантег.');
    if (pending && pending.message.playerId !== message.playerId)
      throw new Error('Аккаунт изменился. Откройте настройки заново.');

    return new Promise((resolve, reject) => {
      const waiters = pending?.waiters || [];

      waiters.push({ resolve, reject });
      pending = { message, waiters };
      if (!running)
        running = drain().finally(() => {
          running = null;
        });
    });
  }

  api.runtime.onMessage.addListener((message, sender, respond) => {
    if (!['fesClanTagRead', 'fesClanTagOwn', 'fesClanTagSave'].includes(message?.type))
      return false;
    const popup = sender.id === api.runtime.id && sender.url === api.runtime.getURL('popup.html');
    const page =
      sender.id === api.runtime.id &&
      sender.frameId === 0 &&
      /^https:\/\/www\.faceit\.com\//.test(sender.url || '');

    if (!popup && !(page && message.type === 'fesClanTagRead')) {
      respond({ ok: false, error: 'Forbidden' });

      return false;
    }
    const reply = (response) => {
      try {
        respond(response);
      } catch {
        // Closing the popup must not cancel an already accepted edit.
      }
    };

    dispatch(message).then(
      (data) => reply({ ok: true, data }),
      (error) => reply({ ok: false, error: error.message })
    );

    return true;
  });
})();
