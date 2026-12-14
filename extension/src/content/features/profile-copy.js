(() => {
  'use strict';

  const faceitAbsoluteNamespace = globalThis.FACEIT_ABSOLUTE;
  const { getNicknameFromProfileUrl } = faceitAbsoluteNamespace.routeUtils;
  const profileBackgroundFeature = faceitAbsoluteNamespace.profileBackgroundFeature || {};
  const { getRemoteProfileCopySnapshot, isOwnProfileNickname, getOwnProfileUploadHost } =
    profileBackgroundFeature;

  const COPY_BUTTON_ATTRIBUTE = 'data-fes-profile-copy-button';
  const COPY_DIALOG_ATTRIBUTE = 'data-fes-profile-copy-dialog';
  // Владелец кнопки: перезагрузка расширения оставляет в DOM кнопку мёртвого
  // инстанса (его мост уже бросает/виснет) — chrome.runtime.id у дублей одной
  // записи одинаков, поэтому идентифицируем САМ инстанс скрипта (Админ,
  // 2026-08-30: «не работает копирование» после обновления).
  const COPY_BUTTON_OWNER_ATTRIBUTE = 'data-fes-profile-copy-owner';
  const COPY_BUTTON_SEEN_ATTRIBUTE = 'data-fes-profile-copy-seen';
  const COPY_BUTTON_LOCKED_ATTRIBUTE = 'data-fes-profile-copy-locked';
  const COPY_BUTTON_CLAIM_TIMEOUT_MS = 5000;
  const COPY_INSTANCE_TOKEN = `fes-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  let authAvailabilityCache = { at: 0, connected: false };
  let copyBusy = false;
  let copyDialogContext = null;
  let copyGeneration = 0;
  const powerSaving = faceitAbsoluteNamespace.matchPowerSaving;

  if (typeof getNicknameFromProfileUrl !== 'function' || !getRemoteProfileCopySnapshot) return;
  // Прелоад-валидация гейта исполняет файлы без document — выходим.
  if (globalThis.FACEIT_ABSOLUTE_PRELOAD_CHECK) return;
  // Controlled page inputs may copy their draft into defaultValue. Conservatively
  // keep recovery manual after any trusted edit; only the page knows when it was saved.
  let copyPageHasUserEdits = false;

  function rememberPageEdit(event) {
    if (
      event.isTrusted &&
      event.target instanceof Element &&
      event.target.closest('input, textarea, select, [contenteditable]')
    )
      copyPageHasUserEdits = true;
  }

  document.addEventListener('input', rememberPageEdit, true);
  document.addEventListener('change', rememberPageEdit, true);

  function isCopyButtonAvailable() {
    const nickname = getNicknameFromProfileUrl(location.pathname);

    if (!nickname) return false;
    // Кнопка живёт только на ЧУЖИХ профилях: свой профиль копировать нечем.
    if (isOwnProfileNickname && isOwnProfileNickname(nickname)) return false;

    const snapshot = getRemoteProfileCopySnapshot();

    // Нет активного фона у цели или владелец запретил копирование (Админ,
    // 2026-08-29: allow_copy=false => кнопка СКРЫТА) — кнопки нет.
    if (!snapshot?.hasActive || snapshot.allowCopy === false) return false;
    if (snapshot.nickname !== nickname.trim().toLowerCase()) return false;

    return true;
  }

  function isRuntimeAlive() {
    // Осиротевший content script (расширение перезагрузили с открытым табом):
    // runtime.id исчезает, а sendMessage бросает «Extension context
    // invalidated» в журнал ошибок расширения (Админ, 2026-08-30) — проверяем
    // ДО отправки и тихо гасим.
    return Boolean(chrome.runtime?.id);
  }

  function handleOrphanedRuntime() {
    // Перезагрузка записи расширения НЕ пере-инжектит скрипты в открытые
    // табы: старый скрипт становится зомби — клики доходят до диалога, но
    // умирают до сети («все также не починил», 2026-08-31). Осиротевший таб
    // сам перезагружается ОДИН раз — свежая страница получает живой скрипт.
    try {
      // A background recovery must not discard a chat draft, form edit or file selection.
      if (hasUnsavedPageInput()) return;
      const KEY = 'fesCopyOrphanReloadAt';
      const last = Number(sessionStorage.getItem(KEY) || 0);

      if (Date.now() - last < 30_000) return;
      sessionStorage.setItem(KEY, String(Date.now()));
      location.reload();
    } catch {
      // sessionStorage недоступен — молчим.
    }
  }

  function hasUnsavedPageInput() {
    if (copyPageHasUserEdits) return true;
    if (document.activeElement?.matches('input, textarea, select, [contenteditable]')) return true;

    return Array.from(document.querySelectorAll('input, textarea, select, [contenteditable]')).some(
      (element) => {
        if (element instanceof HTMLInputElement)
          return (
            element.value !== element.defaultValue ||
            element.checked !== element.defaultChecked ||
            Boolean(element.files?.length)
          );
        if (element instanceof HTMLTextAreaElement) return element.value !== element.defaultValue;
        if (element instanceof HTMLSelectElement) {
          const options = Array.from(element.options);
          const hasExplicitDefault = options.some((option) => option.defaultSelected);
          const implicitDefault =
            !element.multiple && !hasExplicitDefault
              ? options.find(
                  (option) =>
                    !option.disabled && !option.parentElement?.closest('optgroup[disabled]')
                )
              : null;

          return options.some(
            (option) => option.selected !== (option.defaultSelected || option === implicitDefault)
          );
        }

        return (
          element.getAttribute('contenteditable') !== 'false' &&
          Boolean(element.textContent?.trim())
        );
      }
    );
  }

  function isExtensionContextInvalidatedError(error) {
    const message = String(error?.message || error || '');

    return /extension context invalidated|context invalidated/i.test(message);
  }

  function readAuthAvailability(callback) {
    const generation = copyGeneration;

    if (!isRuntimeAlive()) {
      // Мёртвый runtime = этот скрипт осиротел при перезагрузке расширения:
      // таб сам перезагрузится один раз и получит живой скрипт. Проверка до
      // кэша — зомби ловится первым же тиком (≤2с), а не на границе 30с.
      handleOrphanedRuntime();
      authAvailabilityCache = { at: Date.now(), connected: false };
      callback(false);

      return;
    }
    // 30с-кэш: клик всё равно перепроверит на сервере; это только видимость.
    if (Date.now() - authAvailabilityCache.at < 30_000) {
      callback(authAvailabilityCache.connected);

      return;
    }
    try {
      chrome.runtime.sendMessage({ type: 'fesProfileCopyAvailability' }, (response) => {
        if (generation !== copyGeneration) {
          void chrome.runtime.lastError;

          return;
        }
        if (chrome.runtime.lastError || !response) {
          if (isExtensionContextInvalidatedError(chrome.runtime.lastError)) {
            handleOrphanedRuntime();

            return;
          }
          // Ответа нет — неизвестность: состояние кнопки не меняем и НЕ кэшируем
          // (следующий тик переспросит; кэшировать отказ значило бы запирать
          // кнопку на 30с при живой сессии, Админ 2026-08-30).

          return;
        }
        if (response.ok !== true) {
          // Фон не смог прочитать сессию (холодный SW) — тоже неизвестность.

          return;
        }
        const connected = Boolean(response.data?.connected);

        authAvailabilityCache = { at: Date.now(), connected };
        callback(connected);
      });
    } catch (error) {
      if (isExtensionContextInvalidatedError(error)) {
        handleOrphanedRuntime();

        return;
      }
      // Гонка перезагрузки расширения: отправка уже невозможна — не кэшируем.
    }
  }

  // Кнопка встаёт ПОД основные действия профиля — якорь = минимальный общий
  // предок нативных кнопок действий (Админ, 2026-08-30). Живые подписи FACEIT
  // (addendum 105): RU «Добавить друга» (не «в друзей»!), «Написать» в этом
  // лейауте иконочная. На профиле ДРУГА кнопка читает «ДРУЗЬЯ» (addendum 107,
  // скриншот Админа) — но «Друзья» ещё и пункт глобальной навигации сверху
  // страницы, поэтому маркер «друзья» пускается только внутри карточки профиля.
  const PROFILE_ACTION_BUTTON_MARKERS = [
    /^добавить друг/i,
    /^add friend/i,
    /^написать/i,
    /^message/i,
    /^друзья/i,
    /^friends/i,
  ];

  function isProfileCardButton(button) {
    // Действия живут в карточке профиля (styled-components держит семантическое
    // имя CardContent при ротации хешей); навигационные «Друзья» сверху — нет.
    let node = button;

    for (let level = 0; level < 6 && node; level += 1) {
      if (typeof node.className === 'string' && node.className.includes('CardContent')) return true;
      node = node.parentElement;
    }

    return false;
  }

  function findProfileActionsRow() {
    const actionButtons = Array.from(document.querySelectorAll('button')).filter((button) => {
      const label = (button.textContent || '').trim().slice(0, 32);

      return (
        PROFILE_ACTION_BUTTON_MARKERS.some((marker) => marker.test(label)) &&
        isProfileCardButton(button)
      );
    });

    if (!actionButtons.length) return null;
    let row = /** @type {HTMLElement} */ (actionButtons[0]);

    while (row.parentElement && !actionButtons.every((button) => row.contains(button))) {
      row = row.parentElement;
    }

    // Одиночное совпадение: общий предок = сама кнопка — поднимаемся на её ряд,
    // чтобы вставка after() встала ПОД все действия, а не рядом по горизонтали.
    if (actionButtons.some((button) => button === row) && row.parentElement)
      row = row.parentElement;

    return row && row.parentElement ? row : null;
  }

  function ensureCopyButton() {
    dismissStaleCopyDialog();
    if (copyBusy || powerSaving?.isSuspended()) return;
    if (!isCopyButtonAvailable()) {
      removeCopyButton();

      return;
    }
    const requestContext = getCopyButtonContext();

    readAuthAvailability((connected) => {
      if (!isCopyButtonContextCurrent(requestContext)) return;
      if (!connected) {
        ensureLockedCopyButton();

        return;
      }
      const existing = document.querySelector(`[${COPY_BUTTON_ATTRIBUTE}]`);

      if (existing) {
        const own = existing.getAttribute(COPY_BUTTON_OWNER_ATTRIBUTE) === COPY_INSTANCE_TOKEN;

        if (own && existing.hasAttribute(COPY_BUTTON_LOCKED_ATTRIBUTE)) {
          // Сессия появилась — меняем подсказку на рабочую кнопку.
          existing.remove();
        } else {
          if (own) {
            existing.setAttribute(COPY_BUTTON_SEEN_ATTRIBUTE, String(Date.now()));

            return;
          }
          if (!isStaleCopyButton(existing)) return;

          // Кнопка от мёртвого инстанса (перезагрузка расширения / дубль-запись):
          // её мост умер, клик виснет на «Копируем…» — забираем кнопку себе.
          existing.remove();
        }
      }
      const host =
        (getOwnProfileUploadHost && getOwnProfileUploadHost(document)) ||
        document.querySelector("[class*='MainSection']") ||
        document.body;

      if (!host) return;
      buildCopyButton({ locked: false });
    });
  }

  function getCopyButtonContext() {
    const snapshot = getRemoteProfileCopySnapshot();

    return Object.freeze({
      pathname: location.pathname,
      nickname: getNicknameFromProfileUrl(location.pathname)?.trim().toLowerCase() || '',
      targetPlayerId: String(snapshot?.faceitPlayerId || ''),
    });
  }

  function isCopyButtonContextCurrent(context) {
    if (!context || location.pathname !== context.pathname || !isCopyButtonAvailable())
      return false;
    const current = getCopyButtonContext();

    return (
      current.nickname === context.nickname && current.targetPlayerId === context.targetPlayerId
    );
  }

  function isStaleCopyButton(button) {
    // Живой инстанс-владелец обновляет seen каждый тик (2с). Мёртвый
    // (осиротевший скрипт старой загрузки) — не обновляет никогда: его кнопка
    // подлежит перехвату после COPY_BUTTON_CLAIM_TIMEOUT_MS.
    const seenAt = Number(button.getAttribute(COPY_BUTTON_SEEN_ATTRIBUTE) || 0);

    return Date.now() - seenAt >= COPY_BUTTON_CLAIM_TIMEOUT_MS;
  }

  function buildCopyButton({ locked }) {
    const button = document.createElement('button');

    button.type = 'button';
    button.className = 'fes-profile-background-upload-button';
    button.setAttribute(COPY_BUTTON_ATTRIBUTE, 'true');
    button.setAttribute(COPY_BUTTON_OWNER_ATTRIBUTE, COPY_INSTANCE_TOKEN);
    button.setAttribute(COPY_BUTTON_SEEN_ATTRIBUTE, String(Date.now()));
    if (locked) {
      button.setAttribute(COPY_BUTTON_LOCKED_ATTRIBUTE, 'true');
      button.title = globalThis.FACEIT_ABSOLUTE.i18n.literal(
        'Откройте поп-ап расширения и войдите в FACEIT'
      );
      faceitAbsoluteNamespace.domUtils.replaceChildrenFromSafeHtml(
        button,
        `
        <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
          <rect x="5" y="11" width="14" height="9" rx="2" fill="none" stroke="currentColor" stroke-width="2"></rect>
          <path d="M8 11V7a4 4 0 0 1 8 0v4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path>
        </svg>
        <span>${globalThis.FACEIT_ABSOLUTE.i18n.literal('Скопировать — войдите в расширении')}</span>
      `
      );
      button.addEventListener('click', openExtensionPopupForAuth);
    } else {
      faceitAbsoluteNamespace.domUtils.replaceChildrenFromSafeHtml(
        button,
        `
        <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
          <rect x="9" y="9" width="11" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="2"></rect>
          <path d="M5 15V6a2 2 0 0 1 2-2h9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
        </svg>
        <span>${globalThis.FACEIT_ABSOLUTE.i18n.literal('Скопировать настройки')}</span>
      `
      );
      button.addEventListener('click', openCopyConfirm);
    }
    globalThis.FACEIT_ABSOLUTE.i18n.localizeOwned(button);
    const actionRow = findProfileActionsRow();

    if (actionRow) actionRow.after(button);
    else {
      const host =
        (getOwnProfileUploadHost && getOwnProfileUploadHost(document)) ||
        document.querySelector("[class*='MainSection']") ||
        document.body;

      if (!host) return null;
      host.append(button);
    }

    return button;
  }

  function ensureLockedCopyButton() {
    // Нет сессии расширения: раньше кнопка исчезала МОЛЧА — пользователь видел
    // «копирование не работает», не понимая причины (Админ, 2026-08-30). Теперь
    // на месте остаётся замковая подсказка, клик открывает поп-ап с входом.
    const existing = document.querySelector(`[${COPY_BUTTON_ATTRIBUTE}]`);

    if (existing) {
      const own = existing.getAttribute(COPY_BUTTON_OWNER_ATTRIBUTE) === COPY_INSTANCE_TOKEN;

      if (own) {
        existing.setAttribute(COPY_BUTTON_SEEN_ATTRIBUTE, String(Date.now()));
        if (existing.hasAttribute(COPY_BUTTON_LOCKED_ATTRIBUTE)) return;

        existing.remove();
      } else {
        if (!isStaleCopyButton(existing)) return;

        existing.remove();
      }
    }
    buildCopyButton({ locked: true });
  }

  function openExtensionPopupForAuth() {
    // Тот же жест, что у кнопки «Загрузить фон»: открывает поп-ап, где чип
    // сессии предлагает вход в FACEIT (Chrome 127+).
    try {
      chrome.runtime.sendMessage({ type: 'fesProfileCustomizationOpen' }, () => {
        if (isExtensionContextInvalidatedError(chrome.runtime.lastError)) {
          handleOrphanedRuntime();

          return;
        }
        void chrome.runtime.lastError;
      });
    } catch (error) {
      if (isExtensionContextInvalidatedError(error)) {
        handleOrphanedRuntime();

        return;
      }
      // Осиротевший контекст — следующий тик переставит кнопку.
    }
  }

  function removeCopyButton() {
    const existing = document.querySelector(`[${COPY_BUTTON_ATTRIBUTE}]`);

    if (!existing) return;
    const own = existing.getAttribute(COPY_BUTTON_OWNER_ATTRIBUTE) === COPY_INSTANCE_TOKEN;

    // Чужую ЖИВУЮ кнопку не трогаем (параллельная запись расширения);
    // свою и заглохшую чужую — убираем.
    if (own || isStaleCopyButton(existing)) existing.remove();
  }

  function removeCopyDialog() {
    copyDialogContext = null;
    document.querySelector(`[${COPY_DIALOG_ATTRIBUTE}]`)?.remove();
  }

  function dismissStaleCopyDialog() {
    if (copyDialogContext && !isCopyButtonContextCurrent(copyDialogContext)) removeCopyDialog();
  }

  function openCopyConfirm() {
    if (powerSaving?.isSuspended()) return;
    removeCopyDialog();
    if (!isCopyButtonAvailable()) return;
    const context = getCopyButtonContext();

    if (!context.targetPlayerId) return;
    copyDialogContext = context;
    const overlay = document.createElement('div');

    overlay.setAttribute(COPY_DIALOG_ATTRIBUTE, 'true');
    overlay.className = 'fes-profile-copy-dialog';
    const panel = document.createElement('div');

    panel.className = 'fes-profile-copy-dialog__panel';
    const title = document.createElement('p');

    title.textContent = globalThis.FACEIT_ABSOLUTE.i18n.literal('Скопировать настройки профиля?');
    title.className = 'fes-profile-copy-dialog__title';
    const warning = document.createElement('p');

    warning.textContent = globalThis.FACEIT_ABSOLUTE.i18n.literal(
      'Будут скопированы фон и заданные настройки оформления. Ваш режим, шрифт и личные настройки сохранятся.'
    );
    warning.className = 'fes-profile-copy-dialog__warning';
    const actions = document.createElement('div');

    actions.className = 'fes-profile-copy-dialog__actions';
    const cancel = document.createElement('button');

    cancel.type = 'button';
    cancel.textContent = globalThis.FACEIT_ABSOLUTE.i18n.literal('Отмена');
    cancel.className = 'fes-profile-copy-dialog__cancel';
    cancel.addEventListener('click', removeCopyDialog);
    const confirm = document.createElement('button');

    confirm.type = 'button';
    confirm.textContent = globalThis.FACEIT_ABSOLUTE.i18n.literal('Скопировать');
    confirm.className = 'fes-profile-copy-dialog__confirm';
    confirm.addEventListener('click', () => runProfileCopy(context, overlay));
    actions.append(cancel, confirm);
    panel.append(title, warning, actions);
    overlay.append(panel);
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) removeCopyDialog();
    });
    document.body.append(overlay);
    globalThis.FACEIT_ABSOLUTE.i18n.localizeOwned(overlay);
    confirm.focus();
  }

  function runProfileCopy(context, overlay) {
    if (powerSaving?.isSuspended() || copyBusy || !overlay.isConnected) return;
    if (!isCopyButtonContextCurrent(context)) {
      removeCopyDialog();

      return;
    }
    copyBusy = true;
    const status = overlay.querySelector('.fes-profile-copy-dialog__warning');

    if (!isRuntimeAlive()) {
      copyBusy = false;
      if (status)
        status.textContent = globalThis.FACEIT_ABSOLUTE.i18n.literal(
          'Расширение обновлено — перезагружаем страницу…'
        );
      handleOrphanedRuntime();

      return;
    }
    if (status) status.textContent = globalThis.FACEIT_ABSOLUTE.i18n.literal('Копируем…');
    try {
      chrome.runtime.sendMessage(
        {
          type: 'fesProfileLibraryCopy',
          payload: { target_faceit_player_id: context.targetPlayerId },
        },
        (response) => {
          copyBusy = false;
          if (chrome.runtime.lastError || !response?.ok) {
            if (isExtensionContextInvalidatedError(chrome.runtime.lastError)) {
              if (status)
                status.textContent = globalThis.FACEIT_ABSOLUTE.i18n.literal(
                  'Расширение обновлено — перезагружаем страницу…'
                );
              handleOrphanedRuntime();

              return;
            }
            const error = String(response?.error || chrome.runtime.lastError?.message || '');
            let copyErrorText =
              error || globalThis.FACEIT_ABSOLUTE.i18n.literal('Не удалось скопировать');

            if (error.includes('copy_disabled'))
              copyErrorText = globalThis.FACEIT_ABSOLUTE.i18n.literal(
                'Владелец запретил копирование'
              );
            else if (error.includes('rate limit')) {
              copyErrorText = globalThis.FACEIT_ABSOLUTE.i18n.literal(
                'Слишком часто — попробуйте через минуту'
              );
            }
            if (status) status.textContent = copyErrorText;

            return;
          }
          if (overlay.isConnected) removeCopyDialog();
        }
      );
    } catch (error) {
      copyBusy = false;
      if (isExtensionContextInvalidatedError(error)) {
        if (status)
          status.textContent = globalThis.FACEIT_ABSOLUTE.i18n.literal(
            'Расширение обновлено — перезагружаем страницу…'
          );
        handleOrphanedRuntime();

        return;
      }
      if (status)
        status.textContent = globalThis.FACEIT_ABSOLUTE.i18n.literal(
          'Расширение обновлено — перезагрузите страницу'
        );
    }
  }

  let copyInterval = null;

  function syncCopyRuntime() {
    if (powerSaving?.isSuspended()) {
      copyGeneration += 1;
      clearInterval(copyInterval);
      copyInterval = null;
    } else if (copyInterval === null) {
      copyInterval = setInterval(ensureCopyButton, 2000);
      ensureCopyButton();
    }
  }

  faceitAbsoluteNamespace.registerModule(
    'profileCopyFeature',
    Object.freeze({ dismissStaleCopyDialog })
  );
  powerSaving?.subscribe(syncCopyRuntime);
  syncCopyRuntime();
})();
