(() => {
  const faceitAbsoluteNamespace = (globalThis.FACEIT_ABSOLUTE ||= {});
  const { config, state, domUtils, i18n, lobbyCards } = faceitAbsoluteNamespace;

  if (!config || !state || !domUtils || !i18n || !lobbyCards) {
    throw new Error(
      '[FACEIT ABSOLUTE] config, state, dom utils, i18n, and lobby cards must load before features/report-automation.js'
    );
  }

  const { lobbyStatsClass: FES_LOBBY_STATS_CLASS } = config;
  const { normalizeText, isVisibleElement } = domUtils;
  const { t, escapeHtml } = i18n;
  const { isElementWithinRoomSurfaceOwner, queryRoomSurfaceElements, resolveRoomSurfaceContext } =
    lobbyCards;
  const reportReasons = Object.freeze([
    { id: 'griefing', labelKey: 'reportReasonGriefing' },
    { id: 'cheating', labelKey: 'reportReasonCheating' },
    { id: 'smurfing', labelKey: 'reportReasonSmurfing' },
    { id: 'toxicity', labelKey: 'reportReasonToxicity' },
  ]);
  const reportReasonMatchers = Object.freeze({
    cheating: [
      'cheat',
      '\u0447\u0438\u0442',
      '\u043c\u043e\u0448\u0435\u043d',
      'fraud',
      'software',
      'hack',
    ],
    griefing: [
      'grief',
      'troll',
      'sabotage',
      '\u0433\u0440\u0438\u0444',
      '\u043c\u0435\u0448\u0430',
      '\u0442\u0440\u043e\u043b',
    ],
    smurfing: ['smurf', '\u0441\u043c\u0443\u0440\u0444'],
    toxicity: [
      'abuse',
      'verbal',
      'toxic',
      '\u043e\u0441\u043a\u043e\u0440\u0431',
      '\u0442\u043e\u043a\u0441',
      'harass',
    ],
  });
  const callbacks = {
    findLobbyPlayerCard: null,
    applyCurrentLobbyStats: null,
    refreshRoomActionsPanel: null,
  };
  const DEBUG_PREFIX = '[FACEIT ABSOLUTE report/chat]';
  const WARN_PREFIX = '[FACEIT ABSOLUTE report]';
  const CHAT_DELIVERY_TIMEOUT_MS = 5000;
  const CHAT_INPUT_TIMEOUT_MS = 8000;
  const CHAT_PENDING_TTL_MS = 15000;
  const pendingChatDeliveries = new Map();
  const powerSaving = faceitAbsoluteNamespace.matchPowerSaving;
  let chatDispatchGeneration = 0;

  powerSaving?.subscribe(() => {
    if (powerSaving.isSuspended()) chatDispatchGeneration += 1;
  });
  let activeReportTransaction = null;
  let reportStatus = null;

  i18n.subscribe?.(() => {
    if (reportStatus && state.currentRoomReportStatus === reportStatus.text)
      setReportStatus(reportStatus.key, reportStatus.nickname);
  });
  const REPORT_ACTION_TEXT_MATCHERS = Object.freeze([
    'report',
    '\u043f\u043e\u0436\u0430\u043b\u043e\u0432',
    '\u0436\u0430\u043b\u043e\u0431',
    '\u0434\u043e\u043b\u043e\u0436',
  ]);

  function initializeReportAutomation({
    findLobbyPlayerCard,
    applyCurrentLobbyStats,
    refreshRoomActionsPanel,
  }) {
    callbacks.findLobbyPlayerCard = findLobbyPlayerCard;
    callbacks.applyCurrentLobbyStats = applyCurrentLobbyStats;
    callbacks.refreshRoomActionsPanel = refreshRoomActionsPanel;
  }

  function renderReportReasonOptions() {
    return reportReasons
      .map(
        (reason) => `
          <option value="${escapeHtml(reason.id)}" ${state.currentRoomReportReason === reason.id ? 'selected' : ''}>
            ${escapeHtml(t(reason.labelKey))}
          </option>
        `
      )
      .join('');
  }

  function getReportPlayerByNickname(nickname) {
    const normalized = normalizeText(nickname);

    if (!normalized) return null;
    for (const player of state.currentRoomReportPlayers.values()) {
      if (normalizeText(player.nickname) === normalized) return player;
    }

    return null;
  }

  const selectionEnabled = () =>
    faceitAbsoluteNamespace.statisticsSettings?.isEnabled('statisticsLobbySelectionEnabled') ===
    true;

  function toggleReportPlayer(nickname) {
    if (!selectionEnabled()) return;
    const normalizedNickname = normalizeText(nickname);
    const player =
      state.currentRoomLobbyPlayers.find(
        (item) => normalizeText(item.nickname) === normalizedNickname
      ) || createClientReportPlayer(nickname);

    if (!player) return;
    if (state.currentRoomReportPlayers.has(player.playerId)) {
      state.currentRoomReportPlayers.delete(player.playerId);
    } else {
      state.currentRoomReportPlayers.set(player.playerId, {
        playerId: player.playerId,
        nickname: player.nickname,
      });
    }
    refreshReportControls();
  }

  function createClientReportPlayer(nickname) {
    const cleanNickname = String(nickname || '').trim();
    const normalizedNickname = normalizeText(cleanNickname);

    if (!normalizedNickname) return null;

    return {
      playerId: `client:${normalizedNickname}`,
      nickname: cleanNickname,
    };
  }

  function setReportReason(reason) {
    state.currentRoomReportReason = reason || 'griefing';
    refreshReportControls();
  }

  async function sendSelectedReports() {
    if (
      faceitAbsoluteNamespace.matchPowerSaving?.isSuspended() ||
      !selectionEnabled() ||
      faceitAbsoluteNamespace.runtimeConfig?.isDisabled('reportAutomation')
    )
      return false;
    const players = Array.from(state.currentRoomReportPlayers.values());
    const roomId = String(state.currentRoomId || '');
    const roomContext = roomId
      ? resolveRoomSurfaceContext(roomId, state.currentRoomSurfaceOwner)
      : null;

    debug('sendSelectedReports:start', {
      roomId: state.currentRoomId,
      reason: state.currentRoomReportReason,
      players,
    });
    if (activeReportTransaction) {
      warnReportFailure('report-transaction-already-running', {
        roomId,
      });

      return false;
    }
    if (!players.length || !roomId || !roomContext?.key) {
      warnReportFailure('missing-selection-or-room', {
        roomId: state.currentRoomId,
        selectedPlayers: players.length,
      });

      return false;
    }
    const transaction = Object.freeze({
      token: Symbol('report-transaction'),
      roomId,
      owner: roomContext.owner,
      ownerKey: roomContext.key,
      reason: state.currentRoomReportReason,
      selectionSignature: getReportSelectionSignature(),
    });

    activeReportTransaction = transaction;
    setReportStatus('reportSending');
    try {
      for (const player of players) {
        if (
          !isReportTransactionCurrent(transaction) ||
          faceitAbsoluteNamespace.runtimeConfig?.isDisabled('reportAutomation')
        )
          return false;
        const card =
          state.currentRoomLobbyCardsByPlayerId.get(player.playerId) ||
          findSelectedReportPlayerCard(player) ||
          callbacks.findLobbyPlayerCard?.(player.nickname) ||
          findKnownReportPlayerCard(player);

        if (!isReportTransactionCardCurrent(transaction, card)) return false;
        debug('sendSelectedReports:player', {
          player,
          hasCard: Boolean(card),
          cardText: summarizeText(card?.textContent),
        });
        let sent = false;

        try {
          sent = await sendNativeFaceitReport(card, player, transaction);
        } catch (error) {
          warnReportFailure('unexpected-error', {
            player,
            message: error?.message || String(error),
          });
        }

        if (!isReportTransactionCurrent(transaction)) return false;
        if (!sent) {
          debug('sendSelectedReports:failed', { player });
          setReportStatus('reportFailed', player.nickname);

          return false;
        }
      }
      if (!isReportTransactionCurrent(transaction)) return false;
      state.currentRoomReportPlayers.clear();
      setReportStatus('reportDone');

      return true;
    } finally {
      if (activeReportTransaction === transaction) {
        activeReportTransaction = null;
        refreshReportControls();
      }
    }
  }

  async function sendNativeFaceitReport(card, player, transaction) {
    if (!isReportTransactionCardCurrent(transaction, card) || !surfaceHasPlayer(card, player)) {
      warnReportFailure('missing-card', { player });

      return false;
    }
    revealNativeReportActions(card);
    await delay(220);
    if (!isReportTransactionCardCurrent(transaction, card)) return false;
    let buttons = findNativeReportButtons(card);

    if (!buttons.length) {
      buttons = await findNativeReportButtonsByTooltip(card, transaction);
      if (!isReportTransactionCardCurrent(transaction, card)) return false;
    }

    if (!buttons.length) {
      buttons = await findNativeReportButtonsFromProfileSurface(card, player, transaction);
      if (!isReportTransactionCardCurrent(transaction, card)) return false;
    }

    debug('sendNativeFaceitReport:candidates', {
      player,
      count: buttons.length,
      candidates: buttons.map(describeElement),
    });
    if (!buttons.length) {
      warnReportFailure('no-native-report-candidates', {
        player,
        card: describeElement(card),
        actionScan: summarizeNativeActionScan(card),
      });

      return false;
    }
    for (const [index, button] of buttons.entries()) {
      if (!isReportTransactionCurrent(transaction)) return false;
      debug('sendNativeFaceitReport:clickCandidate', {
        player,
        index,
        candidate: describeElement(button),
      });
      const clickedCandidate = clickElement(button, transaction);

      if (!clickedCandidate) {
        warnReportFailure('candidate-click-failed', {
          player,
          index,
          candidate: describeElement(button),
        });
        continue;
      }
      let dialog = await waitForReportDialog(900, transaction, player);

      if (!isReportTransactionCurrent(transaction)) return false;

      if (!dialog) {
        const menuReportAction = findVisibleActionByText(REPORT_ACTION_TEXT_MATCHERS, {
          preferFloating: true,
          root: findPlayerReportSurface(player, card) || card,
        });

        debug('sendNativeFaceitReport:menuReportAction', {
          player,
          index,
          action: describeElement(menuReportAction),
        });
        const clickedMenuAction = clickElement(menuReportAction, transaction);

        if (!clickedMenuAction) {
          warnReportFailure('menu-report-action-missing', {
            player,
            index,
            candidate: describeElement(button),
          });
        }
        dialog = await waitForReportDialog(1400, transaction, player);
        if (!isReportTransactionCurrent(transaction)) return false;
      }

      if (dialog) {
        debug('sendNativeFaceitReport:dialogFound', {
          player,
          index,
          dialog: describeElement(dialog),
          dialogText: summarizeText(dialog?.textContent),
        });

        const reasonSelected = chooseReportReason(transaction.reason, dialog, transaction);

        await delay(150);
        if (!isReportTransactionCurrent(transaction)) return false;
        dialog = findReportDialogContainer(player);
        if (!reasonSelected || !dialog || !isReportReasonSelected(transaction.reason, dialog)) {
          warnReportFailure('reason-not-selected', { player, reason: transaction.reason });

          return false;
        }
        debug('sendNativeFaceitReport:afterReason', {
          reasonSelected,
          dialog: describeElement(dialog),
          dialogText: summarizeText(dialog?.textContent),
        });
        const acknowledgements = collectReportAcknowledgements(player, dialog);
        const submitClicked = clickReportSubmitButton(dialog, transaction);

        debug('sendNativeFaceitReport:afterSubmitClick', {
          player,
          index,
          submitClicked,
        });
        if (!submitClicked) {
          warnReportFailure('submit-button-missing', {
            player,
            index,
            dialog: describeElement(dialog),
            dialogText: summarizeText(dialog?.textContent),
          });
          closeReportDialog(dialog, transaction);
          await delay(150);
          if (!isReportTransactionCurrent(transaction)) return false;

          continue;
        }

        const success = await waitForReportSuccess(
          player,
          7000,
          transaction,
          dialog,
          acknowledgements
        );

        if (!isReportTransactionCurrent(transaction)) return false;

        debug('sendNativeFaceitReport:successResult', { player, index, success });

        if (!success) {
          warnReportFailure('success-timeout', {
            player,
            index,
            candidate: describeElement(button),
          });
        }

        return success;
      }
      debug('sendNativeFaceitReport:noDialog', { player, index });
      warnReportFailure('dialog-not-found', {
        player,
        index,
        candidate: describeElement(button),
      });
      closeReportDialog(findReportDialogContainer(player), transaction);
      await delay(150);
      if (!isReportTransactionCurrent(transaction)) return false;
    }

    warnReportFailure('all-candidates-failed', { player, candidateCount: buttons.length });

    return false;
  }

  function findSelectedReportPlayerCard(player) {
    const nickname = normalizeText(player?.nickname);
    const inputs = Array.from(document.querySelectorAll('input[data-report-player]')).filter(
      (input) => normalizeText(input.getAttribute('data-report-player')) === nickname
    );
    const checkedInputs = inputs.filter((input) => /** @type {HTMLInputElement} */ (input).checked);

    for (const input of [...checkedInputs, ...inputs]) {
      const card = findReportPlayerCardFromControl(input, player);

      if (card) return card;
    }

    return null;
  }

  function findKnownReportPlayerCard(player) {
    const nickname = normalizeText(player?.nickname);

    for (const card of document.querySelectorAll('[data-fes-report-nickname]')) {
      if (normalizeText(card.getAttribute('data-fes-report-nickname')) === nickname) {
        return /** @type {HTMLElement} */ (card);
      }
    }

    for (const card of state.currentRoomLobbyCardsByPlayerId.values()) {
      if (isReportPlayerCard(card, player)) return card;
    }

    return null;
  }

  function findReportPlayerCardFromControl(control, player) {
    let current = control;

    for (let depth = 0; depth < 8 && current?.parentElement; depth += 1) {
      current = current.parentElement;
      if (isReportPlayerCard(current, player)) return current;
    }

    return null;
  }

  function isReportPlayerCard(card, player) {
    if (!card || card.nodeType !== Node.ELEMENT_NODE) return false;
    if (card.closest?.('.fes-room-actions')) return false;
    const nickname = normalizeText(player?.nickname);

    if (!nickname) return false;
    const storedNickname = normalizeText(card.getAttribute?.('data-fes-report-nickname'));
    const text = normalizeText(card.textContent);
    const rect = card.getBoundingClientRect?.();
    const hasLobbySurface = Boolean(
      card.querySelector?.(
        [
          `.${FES_LOBBY_STATS_CLASS}`,
          '.fes-lobby-controls',
          'input[data-report-player]',
          'a[href*="/players/" i]',
        ].join(', ')
      )
    );

    return Boolean(
      rect &&
      rect.width >= 180 &&
      rect.width <= 700 &&
      rect.height >= 48 &&
      rect.height <= 420 &&
      hasLobbySurface &&
      (storedNickname === nickname || text.includes(nickname))
    );
  }

  async function findNativeReportButtonsFromProfileSurface(card, player, transaction) {
    const triggers = findPlayerProfileTriggers(card, player);

    debug('findNativeReportButtonsFromProfileSurface:triggers', {
      player,
      triggers: triggers.slice(0, 6).map(describeElement),
    });
    for (const trigger of triggers.slice(0, 4)) {
      if (!isReportTransactionCurrent(transaction)) return [];
      hoverElement(trigger);
      await delay(240);
      if (!isReportTransactionCurrent(transaction)) return [];
      let surface = findPlayerReportSurface(player, card);

      if (!surface) {
        const clicked = clickProfileTrigger(trigger, transaction);

        debug('findNativeReportButtonsFromProfileSurface:open', {
          player,
          trigger: describeElement(trigger),
          clicked,
        });
        surface = await waitForPlayerReportSurface(player, card, 1200, transaction);
        if (!isReportTransactionCurrent(transaction)) return [];
      }
      if (!surface) continue;
      revealNativeReportActions(surface);
      await delay(220);
      if (!isReportTransactionCurrent(transaction)) return [];
      let buttons = findNativeReportButtons(surface);

      if (!buttons.length) {
        buttons = await findNativeReportButtonsByTooltip(surface, transaction);
        if (!isReportTransactionCurrent(transaction)) return [];
      }
      debug('findNativeReportButtonsFromProfileSurface:surface', {
        player,
        surface: describeElement(surface),
        buttons: buttons.map(describeElement),
      });
      if (buttons.length) return buttons;
    }

    warnReportFailure('profile-surface-report-candidates-missing', {
      player,
      triggers: triggers.slice(0, 6).map(describeElement),
      surfaces: summarizePlayerReportSurfaces(player, card),
    });

    return [];
  }

  async function waitForReportDialog(timeoutMs, transaction, player) {
    const startedAt = Date.now();

    while (Date.now() - startedAt < timeoutMs) {
      if (!isReportTransactionCurrent(transaction)) return null;
      const dialog = findReportDialogContainer(player);

      if (dialog) return dialog;
      await delay(100);
      if (!isReportTransactionCurrent(transaction)) return null;
    }

    return null;
  }

  function findNativeReportButtons(card) {
    const { actions, rawElements, statsRect } = collectNativeReportActions(card);

    const scoredCandidates = actions
      .filter((element) => {
        const rect = element.getBoundingClientRect();

        return rect.width >= 8 && rect.height >= 8 && isVisibleElement(element);
      })
      .map((element) => {
        const rect = element.getBoundingClientRect();
        const label = normalizeText(getElementSemanticLabel(element));
        const href = String(
          element.getAttribute('href') || element.closest('a')?.getAttribute('href') || ''
        );
        const hasReportText = hasReportActionText(label);
        const isProfileLink = isPlayerProfileLink(href);
        const hasWrongActionText = hasNonReportActionText(label);

        if (
          !hasReportText ||
          isProfileLink ||
          hasWrongActionText ||
          isExtensionReportAction(element)
        )
          return null;
        let score = 220;

        if (rect.width <= 64 && rect.height <= 64) score += 35;
        if (rect.width <= 24 && rect.height <= 24) score += 20;
        if (!statsRect || rect.bottom <= statsRect.top + 12) score += 20;
        if (element.querySelector('svg')) score += 12;
        score += Math.max(0, 24 - Math.abs(rect.width - rect.height));

        return { element: /** @type {HTMLElement} */ (element), rect, score };
      })
      .filter(Boolean)
      .filter((candidate) => candidate.score > 20)
      .sort((left, right) => right.score - left.score || right.rect.left - left.rect.left);

    debug('findNativeReportButtons:scan', {
      rawElements: rawElements.length,
      uniqueActions: actions.length,
      scored: scoredCandidates.length,
      topCandidates: scoredCandidates.slice(0, 8).map((candidate) => ({
        score: candidate.score,
        element: describeElement(candidate.element),
      })),
    });

    return scoredCandidates.map((candidate) => candidate.element);
  }

  function surfaceHasPlayer(surface, player) {
    const nickname = normalizeText(player?.nickname);

    if (!nickname || !surface) return false;
    const links = Array.from(surface.querySelectorAll('a[href*="/players/" i]'));
    const linkedNames = links.map((link) => {
      try {
        return normalizeText(
          decodeURIComponent(
            new URL(link.getAttribute('href'), location.href).pathname.match(
              /\/players\/([^/]+)/i
            )?.[1] || ''
          )
        );
      } catch {
        return '';
      }
    });

    if (linkedNames.some((name) => name !== nickname)) return false;
    const label = normalizeText(surface.textContent);
    let offset = label.indexOf(nickname);

    while (offset !== -1) {
      const before = label[offset - 1] || '';
      const after = label[offset + nickname.length] || '';

      if (!/[\p{L}\p{N}_-]/u.test(before) && !/[\p{L}\p{N}_-]/u.test(after)) return true;
      offset = label.indexOf(nickname, offset + 1);
    }

    return linkedNames.length > 0 && linkedNames.every((name) => name === nickname);
  }

  function getReportActionMatchers() {
    return REPORT_ACTION_TEXT_MATCHERS;
  }

  async function findNativeReportButtonsByTooltip(card, transaction) {
    const { actions } = collectNativeReportActions(card);
    const tooltipCandidates = actions
      .filter((element) => {
        if (isExtensionReportAction(element)) return false;
        const rect = element.getBoundingClientRect();
        const href = String(
          element.getAttribute('href') || element.closest('a')?.getAttribute('href') || ''
        );
        const label = normalizeText(getElementSemanticLabel(element));

        return (
          rect.width >= 8 &&
          rect.height >= 8 &&
          rect.width <= 72 &&
          rect.height <= 72 &&
          isVisibleElement(element) &&
          !isPlayerProfileLink(href) &&
          !hasNonReportActionText(label)
        );
      })
      .sort(
        (left, right) => right.getBoundingClientRect().left - left.getBoundingClientRect().left
      );

    for (const action of tooltipCandidates) {
      if (!isReportTransactionCurrent(transaction)) return [];
      hoverElement(action);
      await delay(180);
      if (!isReportTransactionCurrent(transaction)) return [];
      const tooltip = findVisibleReportTooltip(action);

      debug('findNativeReportButtonsByTooltip:hover', {
        action: describeElement(action),
        tooltip: describeElement(tooltip),
      });
      if (tooltip) return [action];
    }

    return [];
  }

  function collectNativeReportActions(card) {
    const statsRoot = card.querySelector(`.${FES_LOBBY_STATS_CLASS}`);
    const statsRect = statsRoot?.getBoundingClientRect();
    const rawElements = Array.from(
      card.querySelectorAll(
        [
          'button',
          "[role='button']",
          'a',
          'svg',
          '[aria-label]',
          '[aria-describedby]',
          '[aria-haspopup]',
          '[title]',
          '[data-testid]',
          '[data-test-id]',
          '[data-qa]',
          '[tabindex]',
        ].join(', ')
      )
    );
    const actions = [];
    const seen = new Set();

    for (const element of rawElements) {
      if (statsRoot?.contains(element) || isExtensionReportAction(element)) continue;
      const action = getClickableElement(
        element.closest("button, [role='button'], a, [tabindex]") || findClickableAncestor(element)
      );

      if (
        !action ||
        statsRoot?.contains(action) ||
        isExtensionReportAction(action) ||
        seen.has(action)
      )
        continue;
      seen.add(action);
      actions.push(action);
    }

    return { actions, rawElements, statsRect };
  }

  function revealNativeReportActions(card) {
    hoverElement(card);
    const hoverTargets = Array.from(card.querySelectorAll('a, button, [role="button"], img')).slice(
      0,
      8
    );

    for (const target of hoverTargets) hoverElement(target);
  }

  function findPlayerProfileTriggers(card, player) {
    const nickname = normalizeText(player?.nickname);
    const candidates = Array.from(
      card.querySelectorAll(
        [
          'a[href*="/players/" i]',
          'button',
          '[role="button"]',
          '[tabindex]',
          'img',
          'div',
          'span',
        ].join(', ')
      )
    )
      .filter((element) => {
        if (!isVisibleElement(element)) return false;
        if (isExtensionReportAction(element)) return false;
        if (element.closest(`.${FES_LOBBY_STATS_CLASS}`)) return false;
        const rect = element.getBoundingClientRect();

        return rect.width >= 12 && rect.height >= 12;
      })
      .map((element) => {
        const action =
          element.closest('a[href*="/players/" i], button, [role="button"], [tabindex]') ||
          findClickableAncestor(element) ||
          element;
        const rect = action.getBoundingClientRect();
        const href = String(
          action.getAttribute('href') || action.closest('a')?.getAttribute('href') || ''
        );
        const label = normalizeText(getElementLabel(action));
        const context = normalizeText(getAncestorText(action, 3));
        let score = 0;

        if (isPlayerProfileLink(href)) score += 220;
        if (nickname && label.includes(nickname)) score += 180;
        if (nickname && context.includes(nickname)) score += 120;
        if (element.tagName?.toLowerCase() === 'img') score += 60;
        if (rect.width <= 72 && rect.height <= 72) score += 35;
        if (hasNonReportActionText(label) || hasReportActionText(label)) score -= 180;
        if (
          rect.right > card.getBoundingClientRect().right - 72 &&
          rect.top < card.getBoundingClientRect().top + 52
        )
          score -= 90;

        return { action: /** @type {HTMLElement} */ (action), score, rect };
      })
      .filter((candidate) => candidate.score > 0)
      .sort((left, right) => right.score - left.score || left.rect.left - right.rect.left);
    const seen = new Set();

    return candidates
      .map((candidate) => candidate.action)
      .filter((action) => {
        if (seen.has(action)) return false;
        seen.add(action);

        return true;
      });
  }

  async function waitForPlayerReportSurface(player, sourceCard, timeoutMs, transaction) {
    const startedAt = Date.now();

    while (Date.now() - startedAt < timeoutMs) {
      if (!isReportTransactionCurrent(transaction)) return null;
      const surface = findPlayerReportSurface(player, sourceCard);

      if (surface) return surface;
      await delay(100);
      if (!isReportTransactionCurrent(transaction)) return null;
    }

    return null;
  }

  function findPlayerReportSurface(player, sourceCard) {
    const nickname = normalizeText(player?.nickname);
    const candidates = Array.from(
      document.querySelectorAll(
        [
          '[role="dialog"]',
          '[role="menu"]',
          '[aria-modal="true"]',
          '[data-testid*="popover" i]',
          '[data-testid*="modal" i]',
          '[data-testid*="profile" i]',
          '[class*="popover" i]',
          '[class*="modal" i]',
          '[class*="menu" i]',
          '[class*="drawer" i]',
          '[class*="profile" i]',
          'section',
          'div',
        ].join(', ')
      )
    )
      .filter((element) => {
        if (!isVisibleElement(element)) return false;
        if (isExtensionReportAction(element)) return false;
        if (element.closest(`.${FES_LOBBY_STATS_CLASS}`)) return false;
        if (sourceCard && (element === sourceCard || sourceCard.contains(element))) return false;
        const rect = element.getBoundingClientRect();

        if (rect.width < 120 || rect.height < 44) return false;
        if (rect.width > window.innerWidth * 0.92 && rect.height > window.innerHeight * 0.86)
          return false;
        const label = normalizeText(getElementSemanticLabel(element));
        const hasNickname = Boolean(nickname && label.includes(nickname));
        const hasReportText = hasReportActionText(label);
        const hasReportAction = Boolean(
          Array.from(
            element.querySelectorAll('button, [role="button"], a, [tabindex], label')
          ).find(
            (action) =>
              !isExtensionReportAction(action) &&
              hasReportActionText(normalizeText(getElementSemanticLabel(action)))
          )
        );

        return (
          surfaceHasPlayer(element, player) && (hasNickname || hasReportText || hasReportAction)
        );
      })
      .map((element) => {
        const rect = element.getBoundingClientRect();
        const label = normalizeText(getElementSemanticLabel(element));
        let score = 0;

        if (hasReportActionText(label)) score += 120;
        if (nickname && label.includes(nickname)) score += 80;
        if (element.getAttribute('role') === 'dialog') score += 80;
        if (element.getAttribute('role') === 'menu') score += 60;
        if (isFloatingElement(element)) score += 60;
        if (rect.top > 0 && rect.left > 0) score += 15;

        return { element, area: rect.width * rect.height, score };
      })
      .filter((candidate) => candidate.score >= 60)
      .sort((left, right) => right.score - left.score || left.area - right.area);

    const semantic = candidates.filter(({ element }) =>
      element.matches('[role="dialog"], [role="menu"], [aria-modal="true"]')
    );
    const pool = semantic.length ? semantic : candidates;
    const surfaces = pool.filter(
      ({ element }) =>
        !pool.some((other) => other.element !== element && element.contains(other.element))
    );

    return /** @type {HTMLElement | null} */ (surfaces.length === 1 ? surfaces[0].element : null);
  }

  function clickProfileTrigger(trigger, transaction) {
    if (!isReportTransactionCurrent(transaction)) return false;
    const anchor = trigger.closest?.('a[href*="/players/" i]');

    if (!anchor) return clickElement(trigger, transaction);

    return dispatchSyntheticClickWithoutDefault(/** @type {HTMLElement} */ (anchor), transaction);
  }

  function dispatchSyntheticClickWithoutDefault(target, transaction) {
    if (!isReportTransactionCurrent(transaction) || !target || !isVisibleElement(target))
      return false;
    const preventDefault = (event) => {
      event.preventDefault();
    };

    target.addEventListener('click', preventDefault, { capture: true, once: true });
    target.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1 })
    );
    target.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    target.dispatchEvent(
      new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 1 })
    );
    target.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
    target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));

    return true;
  }

  function findClickableAncestor(element) {
    let current = element;

    for (let depth = 0; depth < 4 && current?.parentElement; depth += 1) {
      if (getComputedStyle(current).cursor === 'pointer') return current;
      current = current.parentElement;
    }

    return null;
  }

  function getClickableElement(element) {
    if (!element || element.nodeType !== Node.ELEMENT_NODE) return null;
    if (element instanceof HTMLElement) return element;

    return element.closest?.('button, [role="button"], a, [tabindex]') || element.parentElement;
  }

  function clickElement(element, transaction = null) {
    const target = getClickableElement(element);

    if (
      (transaction && !isReportTransactionCurrent(transaction)) ||
      !target ||
      !isVisibleElement(target)
    )
      return false;
    target.focus?.({ preventScroll: true });
    target.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1 })
    );
    target.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    target.dispatchEvent(
      new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 1 })
    );
    target.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));

    if (typeof target.click === 'function') {
      target.click();
    } else {
      target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    }

    return true;
  }

  function hoverElement(element) {
    if (!element || !isVisibleElement(element)) return false;
    const target = /** @type {HTMLElement} */ (element);

    target.dispatchEvent(
      new PointerEvent('pointerover', { bubbles: true, cancelable: true, pointerId: 1 })
    );
    target.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, cancelable: true }));
    target.dispatchEvent(
      new PointerEvent('pointerenter', { bubbles: true, cancelable: true, pointerId: 1 })
    );
    target.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true, cancelable: true }));
    target.focus?.({ preventScroll: true });

    return true;
  }

  function chooseReportReason(reason, dialog, transaction) {
    if (!isReportTransactionCurrent(transaction)) return false;
    const matchers = reportReasonMatchers[reason] || [];
    const option = dialog ? findVisibleActionByText(matchers, { root: dialog }) : null;

    debug('chooseReportReason', {
      reason,
      matchers,
      dialog: describeElement(dialog),
      option: describeElement(option),
    });
    if (option) {
      clickElement(option, transaction);

      return true;
    }

    const select = dialog ? findReportReasonSelect(dialog, matchers) : null;

    if (select) {
      select.dispatchEvent(new Event('input', { bubbles: true }));
      select.dispatchEvent(new Event('change', { bubbles: true }));
      debug('chooseReportReason:select', {
        select: describeElement(select),
        value: select.value,
      });

      return true;
    }

    return false;
  }

  function isReportReasonSelected(reason, dialog) {
    const matchers = reportReasonMatchers[reason] || [];
    const selected = Array.from(
      dialog.querySelectorAll(
        'select, input:checked, [aria-checked="true"], [aria-selected="true"], [data-state="checked"]'
      )
    );

    return selected.some((element) => {
      const label =
        element.tagName === 'SELECT'
          ? Array.from(element.options)
              .filter((option) => option.selected || option.value === element.value)
              .map((option) => `${option.textContent} ${option.value}`)
              .join(' ')
          : `${getElementSemanticLabel(element)} ${element.value || ''} ${element.closest('label')?.textContent || ''}`;

      return matchers.some((matcher) => normalizeText(label).includes(matcher));
    });
  }

  function clickReportSubmitButton(dialog, transaction) {
    if (!isReportTransactionCurrent(transaction)) return false;
    const button = findVisibleActionByText(
      [
        'submit',
        'send report',
        'report player',
        'send',
        '\u043e\u0442\u043f\u0440\u0430\u0432\u0438\u0442\u044c',
      ],
      {
        root: dialog,
        buttonsOnly: true,
      }
    );

    debug('clickReportSubmitButton', {
      dialog: describeElement(dialog),
      button: describeElement(button),
    });
    clickElement(button, transaction);

    return Boolean(button);
  }

  function collectReportAcknowledgements(player, dialog) {
    const ownedDialog = surfaceHasPlayer(dialog, player) ? dialog : null;
    const candidates = new Set([
      ownedDialog,
      ...Array.from(
        ownedDialog?.querySelectorAll('[role="status"], [role="alert"], p, span, div') || []
      ),
      ...Array.from(document.querySelectorAll('[role="status"], [role="alert"]')).filter(
        (element) => surfaceHasPlayer(element, player)
      ),
    ]);

    return new Map(
      Array.from(candidates)
        .filter((element) => element && isVisibleElement(element))
        .map((element) => [
          element,
          normalizeText(element.textContent)
            .match(/report (?:submitted|sent)|жалоба отправлена/g)
            ?.join('|') || '',
        ])
    );
  }

  async function waitForReportSuccess(player, timeoutMs, transaction, dialog, baseline) {
    const startedAt = Date.now();

    while (Date.now() - startedAt < timeoutMs) {
      if (!isReportTransactionCurrent(transaction)) return false;
      const current = collectReportAcknowledgements(player, dialog);

      for (const [element, text] of current) {
        if (!text || baseline.get(element) === text || Array.from(baseline.values()).includes(text))
          continue;
        if (
          !element.isConnected ||
          (!dialog.contains(element) && !surfaceHasPlayer(element, player))
        )
          continue;
        if (/report (submitted|sent)|жалоба отправлена/.test(text)) {
          closeReportDialog(dialog, transaction);

          return true;
        }
      }
      await delay(250);
    }

    debug('waitForReportSuccess:timeout', { nickname: player.nickname });

    return false;
  }

  function closeReportDialog(dialog, transaction = null) {
    if (!dialog || (transaction && !isReportTransactionCurrent(transaction))) return;
    const button = findVisibleActionByText(
      [
        'close',
        'cancel',
        '\u0437\u0430\u043a\u0440\u044b\u0442\u044c',
        '\u043e\u0442\u043c\u0435\u043d',
      ],
      { root: dialog, buttonsOnly: true }
    );

    clickElement(button, transaction);
  }

  function findVisibleActionByText(matchers, options = {}) {
    const normalizedMatchers = matchers.map(normalizeText).filter(Boolean);
    const root = options.root || document;
    const selector = options.buttonsOnly
      ? "button, [role='button'], a"
      : "button, [role='button'], [role='tab'], label, li, a, div, span";
    const elements = (
      options.roomOwner
        ? queryRoomSurfaceElements(options.roomOwner, selector)
        : Array.from(root.querySelectorAll(selector))
    ).filter((element) => {
      if (element.closest(`.${FES_LOBBY_STATS_CLASS}`)) return false;
      if (element.closest('.fes-room-actions')) return false;
      if (isExtensionReportAction(element)) return false;
      if (!isVisibleElement(element)) return false;
      const label = normalizeText(getElementSemanticLabel(element));

      return normalizedMatchers.some((matcher) => label.includes(matcher));
    });
    const element = elements
      .map((item) => {
        const action = item.closest("button, [role='button'], [role='tab'], label, li, a") || item;

        if (isExtensionReportAction(action)) return null;
        const rect = action.getBoundingClientRect();
        const label = normalizeText(getElementSemanticLabel(action));
        const context = normalizeText(getAncestorSemanticText(action, 4));
        let score = 0;

        if (hasTeamText(label)) score += 80;
        if (hasChatText(label) || hasChatText(context)) score += 40;
        if (hasGlobalText(label) || hasGlobalText(context)) score -= 70;
        if (action.getAttribute('role') === 'tab') score += 30;
        if (options.preferLowerPage && rect.top > window.innerHeight * 0.35) score += 20;
        if (options.preferFloating && isFloatingElement(action)) score += 120;
        if (options.preferFloating && rect.width > window.innerWidth * 0.8) score -= 120;
        if (options.buttonsOnly && action.hasAttribute('disabled')) score -= 500;
        if (options.buttonsOnly && action.getAttribute('aria-disabled') === 'true') score -= 500;

        return { action, area: rect.width * rect.height, score };
      })
      .filter(Boolean)
      .filter((item) => item.area > 0 && item.score > -400)
      .sort((left, right) => right.score - left.score || left.area - right.area)[0]?.action;

    return /** @type {HTMLElement | null} */ (element || null);
  }

  function findReportDialogContainer(player) {
    const candidates = Array.from(
      document.querySelectorAll(
        [
          '[role="dialog"]',
          '[aria-modal="true"]',
          '[data-testid*="modal" i]',
          '[data-testid*="report" i]',
          '[class*="modal" i]',
          '[class*="dialog" i]',
          '[class*="popover" i]',
          '[class*="menu" i]',
          'div',
          'section',
        ].join(', ')
      )
    )
      .filter((element) => {
        if (!isVisibleElement(element) || !surfaceHasPlayer(element, player)) return false;
        if (element.closest('.fes-room-actions')) return false;
        if (element.closest(`.${FES_LOBBY_STATS_CLASS}`)) return false;
        if (element.querySelector('.fes-room-actions')) return false;
        if (element.querySelector(`.${FES_LOBBY_STATS_CLASS}`)) return false;
        const rect = element.getBoundingClientRect();

        if (rect.width < 240 || rect.height < 120) return false;
        if (rect.width > window.innerWidth * 0.92 && rect.height > window.innerHeight * 0.86)
          return false;
        const text = normalizeText(element.textContent);

        return (
          text.includes('report') ||
          text.includes('reason') ||
          text.includes('\u0436\u0430\u043b\u043e\u0431') ||
          text.includes('\u043f\u0440\u0438\u0447\u0438\u043d')
        );
      })
      .map((element) => {
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        let score = 0;

        if (element.getAttribute('role') === 'dialog') score += 100;
        if (element.getAttribute('aria-modal') === 'true') score += 100;
        if (normalizeText(element.getAttribute('data-testid')).includes('report')) score += 90;
        if (isFloatingElement(element)) score += 80;
        if (style.position === 'fixed') score += 40;
        if (rect.left > 20 && rect.right < window.innerWidth - 20) score += 20;
        if (rect.top > 20 && rect.bottom < window.innerHeight - 20) score += 20;

        return { element, area: rect.width * rect.height, score };
      })
      .sort((left, right) => right.score - left.score || left.area - right.area);

    const semantic = candidates.filter(({ element }) =>
      element.matches('[role="dialog"], [role="menu"], [aria-modal="true"]')
    );
    const pool = semantic.length ? semantic : candidates;
    const dialogs = pool.filter(
      ({ element }) =>
        !pool.some((other) => other.element !== element && element.contains(other.element))
    );

    return /** @type {HTMLElement | null} */ (dialogs.length === 1 ? dialogs[0].element : null);
  }

  function findVisibleReportTooltip(anchor) {
    const matchers = getReportActionMatchers();
    const candidates = Array.from(
      document.querySelectorAll(
        [
          '[role="tooltip"]',
          '[data-testid*="tooltip" i]',
          '[class*="tooltip" i]',
          '[class*="popover" i]',
          'div',
          'span',
        ].join(', ')
      )
    )
      .filter((element) => {
        if (!isVisibleElement(element)) return false;
        if (isExtensionReportAction(element)) return false;
        if (element.closest('.fes-room-actions')) return false;
        if (element.closest(`.${FES_LOBBY_STATS_CLASS}`)) return false;
        const rect = element.getBoundingClientRect();

        if (rect.width < 18 || rect.height < 10 || rect.width > 420 || rect.height > 180)
          return false;
        if (!isTooltipNearAction(element, anchor)) return false;
        const text = normalizeText(getElementSemanticLabel(element));

        return matchers.some((matcher) => text.includes(matcher));
      })
      .sort((left, right) => {
        const leftRole = left.getAttribute('role') === 'tooltip' ? 1 : 0;
        const rightRole = right.getAttribute('role') === 'tooltip' ? 1 : 0;

        return (
          rightRole - leftRole ||
          left.getBoundingClientRect().width - right.getBoundingClientRect().width
        );
      });

    return /** @type {HTMLElement | null} */ (candidates[0] || null);
  }

  function isTooltipNearAction(tooltip, action) {
    const tooltipRect = tooltip?.getBoundingClientRect?.();
    const actionRect = action?.getBoundingClientRect?.();

    if (!tooltipRect || !actionRect) return false;
    const horizontalGap = Math.max(
      0,
      actionRect.left - tooltipRect.right,
      tooltipRect.left - actionRect.right
    );
    const verticalGap = Math.max(
      0,
      actionRect.top - tooltipRect.bottom,
      tooltipRect.top - actionRect.bottom
    );
    const centerDx = Math.abs(
      (tooltipRect.left + tooltipRect.right) / 2 - (actionRect.left + actionRect.right) / 2
    );
    const centerDy = Math.abs(
      (tooltipRect.top + tooltipRect.bottom) / 2 - (actionRect.top + actionRect.bottom) / 2
    );

    return horizontalGap <= 180 && verticalGap <= 140 && centerDx <= 260 && centerDy <= 180;
  }

  function findReportReasonSelect(dialog, matchers) {
    const selects = Array.from(dialog.querySelectorAll('select')).filter(isVisibleElement);

    for (const select of selects) {
      const options = Array.from(select.options || []);
      const option = options.find((item) => {
        const label = normalizeText(`${item.textContent} ${item.value}`);

        return matchers.some((matcher) => label.includes(normalizeText(matcher)));
      });

      if (option) {
        select.value = option.value;

        return /** @type {HTMLSelectElement} */ (select);
      }
    }

    return null;
  }

  function isFloatingElement(element) {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    const zIndex = Number.parseInt(style.zIndex, 10);

    return (
      style.position === 'fixed' ||
      style.position === 'absolute' ||
      Number.isFinite(zIndex) ||
      (rect.left > 0 &&
        rect.top > 0 &&
        rect.right < window.innerWidth &&
        rect.bottom < window.innerHeight)
    );
  }

  async function sendChatMessage(
    message,
    {
      channel = 'team',
      diagnosticContext = {},
      deliveryKey = '',
      inputTimeoutMs = CHAT_INPUT_TIMEOUT_MS,
      pendingTtlMs = CHAT_PENDING_TTL_MS,
      roomOwner = null,
      timeoutMs = CHAT_DELIVERY_TIMEOUT_MS,
    } = {}
  ) {
    const diagnostic = captureChatDiagnostic({
      chat_kind: 'manual',
      ...diagnosticContext,
      chat_channel: channel,
      chat_stage: 'delivery',
      message_present: Boolean(String(message || '').trim()),
    });
    const recordDiagnostic = (reason, detail = '', outcome) =>
      recordChatDeliveryDiagnostic(reason, detail, diagnostic, outcome);

    const generation = chatDispatchGeneration;
    const canDispatch = () => !powerSaving?.isSuspended() && generation === chatDispatchGeneration;

    if (!canDispatch()) return false;
    debug('sendChatMessage:start', { channel });
    if (channel !== 'team' && channel !== 'all') return false;
    const normalizedMessage = normalizeText(message);
    const roomId = String(state.currentRoomId || '');
    const roomContext = resolveRoomSurfaceContext(roomId);
    const { owner } = roomContext;

    if (!normalizedMessage) {
      recordDiagnostic('empty');

      return false;
    }
    if (roomOwner && owner !== roomOwner) {
      recordDiagnostic('no-input', 'room-owner-changed');

      return false;
    }
    if (isTeamChatUnavailable(owner)) {
      debug('sendChatMessage:teamChatUnavailable');
      recordDiagnostic('no-input', 'team-chat-unavailable');

      return false;
    }
    if (channel === 'team') switchToTeamChat(owner);
    else findChatHeading(owner, channel)?.click();
    const input = /** @type {HTMLElement & { value?: string }} */ (
      await waitForChatInput(inputTimeoutMs, roomContext, channel, canDispatch)
    );

    if (!canDispatch()) return false;
    debug('sendChatMessage:input', { input: describeElement(input) });
    if (!input) {
      recordDiagnostic('no-input');

      return false;
    }
    if (!isRoomChatSurfaceContextCurrent(roomContext)) {
      recordDiagnostic('no-input', 'room-owner-changed');

      return false;
    }
    const teamHeading = findChatHeading(owner, channel);
    const pendingKey = String(deliveryKey || `${roomId}:${channel}:${normalizedMessage}`);

    purgeExpiredChatDeliveries();
    const pendingDelivery = pendingChatDeliveries.get(pendingKey);
    // The baseline includes unowned identical rows, so identical messages already
    // shown never confirm our delivery. An identical teammate row arriving after
    // our dispatch still can; the same text is then visible in chat anyway.
    const currentMessages = findExactOutboundChatMessages(message, input, teamHeading, true);

    if (
      pendingDelivery?.roomId === roomId &&
      pendingDelivery.ownerKey === roomContext.key &&
      pendingDelivery.channel === channel
    ) {
      const delivered =
        hasNewExactOutboundChatMessage(
          message,
          input,
          teamHeading,
          pendingDelivery.baselineMessageIds,
          true
        ) ||
        (await waitForChatDelivery(
          message,
          input,
          teamHeading,
          pendingDelivery.baselineMessageIds,
          timeoutMs
        ));

      if (!isRoomChatSurfaceContextCurrent(roomContext)) {
        deletePendingChatDelivery(pendingKey);
        recordDiagnostic('delivery-timeout', 'room-owner-changed');

        return false;
      }
      if (delivered) {
        deletePendingChatDelivery(pendingKey);
        recordDiagnostic('confirmed-after-timeout');

        return true;
      }
      recordDiagnostic('delivery-timeout');

      return false;
    }
    if (pendingDelivery) {
      recordDiagnostic('dispatch-suppressed', '', 'unknown');

      return false;
    }
    const baselineMessageIds = new Set(currentMessages.map((item) => item.id));
    const previousInputValue = input.value ?? input.textContent ?? '';

    const composer = input.closest?.('form') || findChatComposer(input) || input.parentElement;

    if (String(previousInputValue).trim() || hasPendingChatAttachment(composer)) {
      recordDiagnostic('dispatch-suppressed', 'composer-has-draft-or-attachment');

      return false;
    }
    const restoreDraft = () => {
      if ((input.value ?? input.textContent ?? '') === message)
        setNativeChatValue(input, previousInputValue);
    };

    input.focus();
    if (!setNativeChatValue(input, message)) {
      restoreDraft();
      recordDiagnostic('dispatch-failed', 'native-value-setter');

      return false;
    }
    await delay(0);
    if (!canDispatch()) {
      restoreDraft();

      return false;
    }
    if (hasNewExactOutboundChatMessage(message, input, teamHeading, baselineMessageIds)) {
      recordDiagnostic('confirmed-before-dispatch');

      return true;
    }
    const sendButton = findChatSendButton(input, teamHeading, owner);
    const enterComposer = !sendButton && isEnterChatComposer(input, teamHeading, owner);

    debug('sendChatMessage:sendButton', { sendButton: describeElement(sendButton) });
    if (!sendButton && !enterComposer) {
      restoreDraft();
      recordDiagnostic('wrong-button');

      return false;
    }
    if (
      !isRoomChatSurfaceContextCurrent(roomContext) ||
      !isElementWithinRoomSurfaceOwner(input, owner) ||
      findChatInput(owner, channel) !== input
    ) {
      restoreDraft();
      recordDiagnostic('no-input', 'room-owner-changed');

      return false;
    }
    if (deliveryKey && !(await claimRoomChatDispatch(roomId, deliveryKey))) {
      if ((input.value ?? input.textContent ?? '') === message)
        setNativeChatValue(input, previousInputValue);
      recordDiagnostic('dispatch-suppressed', 'cross-tab-claim');

      return false;
    }
    // A recorded cross-tab claim stays consumed even when suspension prevents the click.
    if (
      !canDispatch() ||
      !isRoomChatSurfaceContextCurrent(roomContext) ||
      findChatInput(owner, channel) !== input ||
      (input.value ?? input.textContent ?? '') !== message
    ) {
      restoreDraft();
      recordDiagnostic('no-input', 'composer-changed');

      return false;
    }
    deletePendingChatDelivery(pendingKey);
    const pending = {
      baselineMessageIds,
      channel,
      expiresAt: Date.now() + Math.max(CHAT_PENDING_TTL_MS, pendingTtlMs, timeoutMs * 2),
      ownerKey: roomContext.key,
      roomId,
      expiryTimer: null,
    };

    pending.expiryTimer = setTimeout(() => {
      if (pendingChatDeliveries.get(pendingKey) === pending) {
        pendingChatDeliveries.delete(pendingKey);
      }
    }, pending.expiresAt - Date.now());
    pendingChatDeliveries.set(pendingKey, pending);
    recordDiagnostic('dispatch-start', '', 'pending');
    try {
      if (sendButton) sendButton.click();
      else {
        input.dispatchEvent(
          new KeyboardEvent('keydown', {
            key: 'Enter',
            code: 'Enter',
            bubbles: true,
            cancelable: true,
            composed: true,
          })
        );
      }
    } catch {
      recordDiagnostic(
        'dispatch-failed',
        sendButton ? 'send-button-click' : 'send-enter-keydown',
        'unknown'
      );

      return false;
    }
    const delivered = await waitForChatDelivery(
      message,
      input,
      teamHeading,
      baselineMessageIds,
      timeoutMs
    );

    if (!isRoomChatSurfaceContextCurrent(roomContext)) {
      deletePendingChatDelivery(pendingKey);
      recordDiagnostic('delivery-timeout', 'room-owner-changed');

      return false;
    }
    if (!delivered) {
      recordDiagnostic('delivery-timeout');

      return false;
    }
    deletePendingChatDelivery(pendingKey);
    recordDiagnostic('confirmed');

    return true;
  }

  function claimRoomChatDispatch(roomId, deliveryKey) {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage(
          { type: 'fesRoomChatDispatchClaim', roomId, deliveryKey },
          (response) => {
            resolve(
              !chrome.runtime.lastError && response?.ok === true && response.claimed === true
            );
          }
        );
      } catch {
        resolve(false);
      }
    });
  }

  function setNativeChatValue(input, message) {
    try {
      if (input.isContentEditable) {
        input.focus();
        input.textContent = message;
      } else {
        const prototype = input.matches?.('textarea')
          ? globalThis.HTMLTextAreaElement?.prototype
          : globalThis.HTMLInputElement?.prototype;
        const descriptor = prototype ? Object.getOwnPropertyDescriptor(prototype, 'value') : null;

        descriptor?.set?.call(input, message);
      }
      input.dispatchEvent(
        new InputEvent('input', { bubbles: true, inputType: 'insertText', data: message })
      );
      input.dispatchEvent(new Event('change', { bubbles: true }));

      return (
        normalizeText(input.isContentEditable ? input.textContent : input.value) ===
        normalizeText(message)
      );
    } catch {
      return false;
    }
  }

  function waitForChatDelivery(message, input, teamHeading, baselineMessageIds, timeoutMs = 5000) {
    const section = findTeamChatSection(input, teamHeading);

    if (!section) return Promise.resolve(false);

    return new Promise((resolve) => {
      let settled = false;
      const finish = (delivered) => {
        if (settled) return;
        settled = true;
        observer.disconnect();
        clearTimeout(timer);
        resolve(delivered);
      };
      const inspect = () => {
        const delivered = hasNewExactOutboundChatMessage(
          message,
          input,
          teamHeading,
          baselineMessageIds,
          true
        );

        if (delivered) finish(true);
      };
      const observer = new MutationObserver(inspect);
      const timer = setTimeout(() => finish(false), timeoutMs);

      observer.observe(section, { childList: true, subtree: true, characterData: true });
      inspect();
    });
  }

  function hasNewExactOutboundChatMessage(
    message,
    input,
    teamHeading,
    baselineMessageIds,
    allowUnowned = false
  ) {
    return findExactOutboundChatMessages(message, input, teamHeading, allowUnowned).some(
      (item) => !baselineMessageIds.has(item.id)
    );
  }

  // FACEIT keeps message ownership only in React props, which this isolated
  // world cannot read; its rows expose just a server-stable data-message-id.
  // After our own dispatch, a new exact-text row with such an id and no foreign
  // marker is our delivery. Pre-dispatch checks stay on explicit ownership.
  function findExactOutboundChatMessages(message, input, teamHeading, allowUnowned = false) {
    const section = findTeamChatSection(input, teamHeading);
    const normalizedMessage = normalizeText(message);

    if (!section || !normalizedMessage) return [];

    return Array.from(section.querySelectorAll('div, li, p, span')).flatMap((element) => {
      if (!isVisibleElement(element) || element.contains(input)) return [];
      if (normalizeText(element.textContent) !== normalizedMessage) return [];
      if (
        Array.from(element.children).some(
          (child) => normalizeText(child.textContent) === normalizedMessage
        )
      )
        return [];
      const row = findStrictNativeOutboundChatRow(element, section, allowUnowned);
      const id = row ? getStableChatMessageId(row) : '';

      return row && id ? [{ element: row, id }] : [];
    });
  }

  function findStrictNativeOutboundChatRow(messageElement, section, allowUnowned = false) {
    let current = messageElement;
    let unowned = null;

    // Same reach as the audio transport's live-verified image-to-row walk.
    for (let depth = 0; current && current !== section && depth < 8; depth += 1) {
      if (isStrictNativeOutboundChatRow(current)) return current;
      if (allowUnowned && !unowned && getStableChatMessageId(current)) unowned = current;
      current = current.parentElement;
    }

    return unowned && isUnmarkedNativeChatRow(unowned) ? unowned : null;
  }

  function readChatRowOwnership(element) {
    const direction = normalizeText(element.getAttribute?.('data-message-direction'));
    const author = normalizeText(
      [
        element.getAttribute?.('data-author'),
        element.getAttribute?.('data-sender'),
        element.getAttribute?.('data-testid'),
        element.className,
      ].join(' ')
    );
    const tokens = new Set(author.split(/[^a-z0-9]+/).filter(Boolean));
    const selfValues = ['data-is-self', 'data-self', 'data-own-message'].map((attribute) =>
      normalizeText(element.getAttribute?.(attribute))
    );
    const marked = (markers) =>
      markers.some((marker) => direction === marker || tokens.has(marker));

    if (marked(['incoming', 'inbound', 'received']) || selfValues.includes('false')) return 'other';
    if (marked(['outgoing', 'outbound', 'sent', 'self', 'own', 'mine'])) return 'own';
    if (selfValues.includes('true')) return 'own';

    return direction ? 'other' : 'unknown';
  }

  function isUnmarkedNativeChatRow(element) {
    if (element.closest?.('[data-fes-owned], .fes-room-actions, .fes-map-stats')) return false;

    // Only server-stable IDs qualify; transient optimistic IDs never confirm a send.
    return (
      /^[A-Z0-9]{8,40}$/.test(getStableChatMessageId(element)) &&
      readChatRowOwnership(element) === 'unknown'
    );
  }

  function isStrictNativeOutboundChatRow(element) {
    if (!element || element.closest?.('[data-fes-owned], .fes-room-actions, .fes-map-stats')) {
      return false;
    }

    return readChatRowOwnership(element) === 'own' && Boolean(getStableChatMessageId(element));
  }

  function getStableChatMessageId(element) {
    const directId = [
      element.getAttribute?.('data-message-id'),
      element.getAttribute?.('data-chat-message-id'),
    ]
      .map((value) => String(value || '').trim())
      .find(Boolean);

    return directId || '';
  }

  function findTeamChatSection(input, teamHeading, strict = false) {
    if (!input || !teamHeading) return null;
    const tabbed = teamHeading.matches('button[aria-selected], [role="tab"], [aria-controls]');

    if (tabbed) {
      if (teamHeading.getAttribute('aria-selected') !== 'true') return null;
      const panelIds = String(teamHeading.getAttribute('aria-controls') || '')
        .split(/\s+/)
        .filter(Boolean);
      const panels = panelIds
        .map((id) => document.getElementById(id))
        .filter((panel) => panel?.contains(input) && isVisibleElement(panel));

      return panels.length === 1 ? panels[0] : null;
    }
    if (strict) {
      const sectionSelector = 'section, aside, [role="region"], [role="tabpanel"]';
      const opposite = getChatHeadingChannel(teamHeading) === 'all' ? 'team' : 'all';
      const hasOppositeHeading = (scope) =>
        findStructuralChatHeadings(scope).some(
          (heading) => getChatHeadingChannel(heading) === opposite
        );
      const section = teamHeading.closest(sectionSelector);

      if (!section && !input.closest(sectionSelector)) {
        // FACEIT renders stacked room/team chats as plain div panels titled by
        // structural h6 headings. Scope to the nearest shared ancestor; it must
        // not also contain the other channel's structural heading.
        let current = input.parentElement;

        for (let depth = 0; current && depth < 12; depth += 1) {
          if (current === document.body || current === document.documentElement) return null;
          if (current.contains(teamHeading)) return hasOppositeHeading(current) ? null : current;
          current = current.parentElement;
        }

        return null;
      }
      if (!section || input.closest(sectionSelector) !== section) return null;

      return hasOppositeHeading(section) ? null : section;
    }
    let current = input.parentElement;

    for (let depth = 0; current && depth < 12; depth += 1) {
      if (current.contains?.(teamHeading) && current.contains?.(input)) {
        if (current === document.body || current === document.documentElement) return null;
        const allChat = hasGlobalText(normalizeText(getElementSemanticLabel(teamHeading)));
        const oppositeHeading = Array.from(
          current.querySelectorAll('button, [role="tab"], h1, h2, h3, strong, div, span')
        ).some((element) => {
          if (
            element === teamHeading ||
            teamHeading.contains(element) ||
            isChatHistoryElement(element) ||
            !isVisibleElement(element)
          )
            return false;
          if (element.querySelector('textarea, input, [contenteditable="true"]')) return false;
          const text = normalizeText(getElementSemanticLabel(element));

          return hasChatText(text) && (allChat ? hasTeamText(text) : hasGlobalText(text));
        });

        return oppositeHeading ? null : current;
      }
      current = current.parentElement;
    }

    return null;
  }

  async function waitForChatInput(
    timeoutMs = 8000,
    roomContext = null,
    channel = 'team',
    canDispatch = () => true,
    findInput = findChatInput
  ) {
    const startedAt = Date.now();

    while (Date.now() - startedAt < timeoutMs) {
      if (!canDispatch() || (roomContext && !isRoomChatSurfaceContextCurrent(roomContext)))
        return null;
      const input = findInput(roomContext?.owner, channel);

      if (input) return input;
      if (isTeamChatUnavailable(roomContext?.owner)) return null;
      await delay(300);
    }

    return null;
  }

  function findAudioChatInput(owner, channel) {
    return findChatInput(owner, channel, true);
  }

  async function openRoomChatInput(roomContext, channel, canDispatch) {
    if (!canDispatch() || !isRoomChatSurfaceContextCurrent(roomContext)) return null;
    const { owner } = roomContext;
    const input = findAudioChatInput(owner, channel);

    if (input) return input;
    const otherInput = /** @type {HTMLElement & { value?: string }} */ (
      findAudioChatInput(owner, channel === 'team' ? 'all' : 'team')
    );

    if (
      otherInput &&
      ((otherInput.value ?? otherInput.textContent ?? '') !== '' ||
        hasPendingChatAttachment(
          otherInput.closest('form') || findChatComposer(otherInput) || otherInput.parentElement
        ))
    )
      return null;
    const heading = findStructuralChatHeading(owner, channel);

    if (!heading) return null;
    if (heading.matches('button, [role="tab"], [role="button"], [aria-controls]')) heading.click();

    return waitForChatInput(
      CHAT_INPUT_TIMEOUT_MS,
      roomContext,
      channel,
      canDispatch,
      findAudioChatInput
    );
  }

  function findChatInput(
    owner = resolveRoomSurfaceContext(state.currentRoomId).owner,
    channel = 'team',
    strict = false
  ) {
    const teamHeading = strict
      ? findStructuralChatHeading(owner, channel)
      : findChatHeading(owner, channel);
    const teamHeadingRect = teamHeading?.getBoundingClientRect();

    if (!teamHeading || !teamHeadingRect) return null;
    if (teamHeading.getAttribute('aria-selected') === 'false') return null;

    const candidates = Array.from(
      queryRoomSurfaceElements(owner, 'textarea, input[type="text"], [contenteditable="true"]')
    )
      .filter((element) => {
        if (!isVisibleElement(element)) return false;
        if (!isInsideTeamChatSection(element, teamHeading, owner, strict)) return false;
        const rect = element.getBoundingClientRect();

        return rect.width >= 120 && rect.height >= 18;
      })
      .map((element) => {
        const label = normalizeText(getElementLabel(element));
        const container = findChatContainer(element);
        const containerText = normalizeText(getElementLabel(container));
        const rect = element.getBoundingClientRect();
        let score = 0;

        if (hasChatText(label)) score += 10;
        if (channel === 'team') {
          if (hasTeamText(label) || hasTeamText(containerText)) score += 120;
          if (hasGlobalText(label) || hasGlobalText(containerText)) score -= 240;
        } else {
          if (hasGlobalText(label) || hasGlobalText(containerText)) score += 120;
          if (hasTeamText(label) || hasTeamText(containerText)) score -= 240;
        }
        if (hasChatText(containerText)) score += 12;
        if (hasNegotiationRoomText(label)) score += 20;
        if (rect.top > teamHeadingRect.top) score += 180;
        if (rect.top < teamHeadingRect.top) score -= 180;
        if (rect.top > window.innerHeight * 0.45) score += 20;

        return { element, score };
      })
      .filter((item) => item.score > 0)
      .sort((left, right) => right.score - left.score);

    debug('findChatInput:candidates', {
      teamHeading: describeElement(teamHeading),
      count: candidates.length,
      candidates: candidates.slice(0, 8).map((item) => ({
        score: item.score,
        element: describeElement(item.element),
      })),
    });

    return candidates.length === 1 ? candidates[0].element : null;
  }

  function isInsideTeamChatSection(element, teamHeading, owner, strict = false) {
    if (!findTeamChatSection(element, teamHeading, strict)) return false;
    const inputRect = element.getBoundingClientRect();
    const headingRect = teamHeading.getBoundingClientRect();
    const nextHeading = findNextChatSectionHeading(teamHeading, owner, strict);

    if (inputRect.top <= headingRect.top) return false;
    if (nextHeading && inputRect.top >= nextHeading.getBoundingClientRect().top) return false;

    const containerText = normalizeText(getElementLabel(findChatContainer(element)));

    const allChat = hasGlobalText(normalizeText(getElementSemanticLabel(teamHeading)));

    if (allChat ? hasTeamText(containerText) : hasGlobalText(containerText)) return false;

    return true;
  }

  function findNextChatSectionHeading(teamHeading, owner, strict = false) {
    const teamTop = teamHeading.getBoundingClientRect().top;

    return (
      (strict
        ? findStructuralChatHeadings(owner)
        : queryRoomSurfaceElements(owner, 'button, [role="tab"], div, span, h1, h2, h3, strong')
      )
        .filter((element) => {
          if (
            element === teamHeading ||
            isChatHistoryElement(element) ||
            !isVisibleElement(element)
          )
            return false;
          const rect = element.getBoundingClientRect();
          const text = normalizeText(getElementSemanticLabel(element));

          return (
            rect.top > teamTop &&
            hasChatText(text) &&
            (hasTeamText(text) || hasGlobalText(text)) &&
            !element.contains(teamHeading) &&
            !teamHeading.contains(element)
          );
        })
        .sort((left, right) => left.getBoundingClientRect().top - right.getBoundingClientRect().top)
        .at(0) || null
    );
  }

  function findChatSendButton(input, teamHeading, owner) {
    const section = findTeamChatSection(input, teamHeading);
    const inputForm = input.closest?.('form');

    if (!section) return null;
    const composer = inputForm && section.contains(inputForm) ? inputForm : findChatComposer(input);

    if (!composer || !section.contains(composer)) return null;
    const candidates = Array.from(composer.querySelectorAll("button, [role='button']")).filter(
      (button) => {
        if (!isVisibleElement(button) || !isInsideTeamChatSection(button, teamHeading, owner))
          return false;
        const label = normalizeText(getElementSemanticLabel(button));
        const explicitSend =
          label === 'send' ||
          label === 'send message' ||
          label === '\u043e\u0442\u043f\u0440\u0430\u0432\u0438\u0442\u044c' ||
          label ===
            '\u043e\u0442\u043f\u0440\u0430\u0432\u0438\u0442\u044c \u0441\u043e\u043e\u0431\u0449\u0435\u043d\u0438\u0435';
        const sameFormSubmit =
          inputForm && button.closest?.('form') === inputForm && button.type === 'submit';

        return explicitSend || sameFormSubmit;
      }
    );

    return candidates.length === 1 ? candidates[0] : null;
  }

  function findChatComposer(input) {
    let current = input.parentElement;

    for (let depth = 0; current && depth < 5; depth += 1) {
      if (current.querySelectorAll?.("button, [role='button']").length > 0) return current;
      current = current.parentElement;
    }

    return null;
  }

  function isEnterChatComposer(input, teamHeading, owner) {
    if (
      !input.matches?.('textarea[enterkeyhint="send"]') ||
      input.disabled ||
      input.readOnly ||
      input.getAttribute('aria-disabled') === 'true' ||
      !isInsideTeamChatSection(input, teamHeading, owner)
    )
      return false;
    const section = findTeamChatSection(input, teamHeading);
    const composer = input.closest?.('form') || findChatComposer(input) || input.parentElement;

    // FACEIT declares Enter-to-send on the textarea; layout classes, rows and
    // optional attachment/emoji controls are not part of that contract.
    return Boolean(
      composer &&
      section?.contains(composer) &&
      composer.querySelectorAll('textarea, input[type="text"], [contenteditable="true"]').length ===
        1
    );
  }

  function purgeExpiredChatDeliveries() {
    const now = Date.now();
    const roomId = String(state.currentRoomId || '');

    for (const [key, pending] of pendingChatDeliveries) {
      if (pending.expiresAt <= now || pending.roomId !== roomId) deletePendingChatDelivery(key);
    }
  }

  function purgeChatDeliveries({ deliveryKey = '', roomId = '' } = {}) {
    const exactKey = String(deliveryKey || '');
    const exactRoomId = String(roomId || '');

    for (const [key, pending] of pendingChatDeliveries) {
      if ((exactKey && key === exactKey) || (exactRoomId && pending.roomId === exactRoomId)) {
        deletePendingChatDelivery(key);
      }
    }
  }

  function deletePendingChatDelivery(key) {
    const pending = pendingChatDeliveries.get(key);

    if (!pending) return;
    clearTimeout(pending.expiryTimer);
    pendingChatDeliveries.delete(key);
  }

  function captureChatDiagnostic(details = {}) {
    try {
      return (
        globalThis.FES_BACKGROUND_DIAGNOSTICS?.prepare({
          category: 'roomChat',
          status: 'delivery-attempt',
          details,
        })?.details || details
      );
    } catch {
      return details;
    }
  }

  function recordChatDeliveryDiagnostic(reason, detail = '', origin = {}, outcome) {
    let chatOutcome = outcome;

    if (!chatOutcome) {
      chatOutcome = 'not-sent';
      if (reason.startsWith('confirmed')) chatOutcome = 'confirmed';
      else if (reason === 'delivery-timeout') chatOutcome = 'unknown';
    }
    /** @type {{chat_outcome: string, chat_reason?: string}} */
    const details = { ...origin, chat_outcome: chatOutcome };

    if (reason !== 'dispatch-start') details.chat_reason = detail || reason;

    void appendChatDiagnostic({
      status: reason,
      details,
    });
  }

  function appendChatDiagnostic({ status = '', details = {} } = {}) {
    // The background owns the shared log. Capture context synchronously before
    // dispatch so a later route cannot relabel an asynchronous chat result.
    try {
      const payload = globalThis.FES_BACKGROUND_DIAGNOSTICS?.prepare({
        category: 'roomChat',
        status,
        details,
      });

      if (payload) {
        // The callback overload is typed as void; optional Promise handling is intentional.
        const pending = /** @type {Promise<unknown> | undefined} */ (
          /** @type {unknown} */ (
            chrome.runtime.sendMessage({ type: 'fesExtensionDiagnosticRecord', payload }, () => {
              void chrome.runtime.lastError;
            })
          )
        );

        pending?.catch?.(() => {});
      }
    } catch {
      // Diagnostics are optional and never affect chat automation.
    }

    return Promise.resolve();
  }

  function findChatContainer(input) {
    let current = input;

    for (let depth = 0; depth < 6 && current?.parentElement; depth += 1) {
      const text = normalizeText(getElementLabel(current));

      if (hasChatText(text) || hasTeamText(text) || hasGlobalText(text)) return current;
      current = current.parentElement;
    }

    return input.parentElement;
  }

  function switchToTeamChat(owner) {
    const tab = /** @type {HTMLElement | null} */ (findTeamChatTab(owner));

    debug('switchToTeamChat', { tab: describeElement(tab) });
    tab?.click();
  }

  function findTeamChatTab(owner) {
    const heading = findTeamChatHeading(owner);

    if (heading) return heading;

    return findVisibleActionByText(
      [
        'team chat',
        'team',
        'party',
        '\u043a\u043e\u043c\u0430\u043d\u0434\u043d\u044b\u0439 \u0447\u0430\u0442',
        '\u043a\u043e\u043c\u0430\u043d\u0434',
      ],
      {
        preferLowerPage: true,
        roomOwner: owner,
        root: owner,
      }
    );
  }

  function findTeamChatHeading(owner) {
    const heading =
      queryRoomSurfaceElements(owner, 'button, [role="tab"], div, span, h1, h2, h3, strong')
        .filter((element) => {
          if (isChatHistoryElement(element) || !isVisibleElement(element)) return false;
          const text = normalizeText(getElementLabel(element));

          return (
            text.includes('team chat') ||
            text.includes(
              '\u043a\u043e\u043c\u0430\u043d\u0434\u043d\u044b\u0439 \u0447\u0430\u0442'
            )
          );
        })
        .sort((left, right) => left.getBoundingClientRect().top - right.getBoundingClientRect().top)
        .at(-1) || null;

    return heading?.closest('button, [role="tab"]') || heading;
  }

  function getChatHeadingChannel(element) {
    const label = normalizeText(
      element.getAttribute('aria-label') ||
        getReferencedLabel(element, 'aria-labelledby').trim() ||
        element.textContent
    );

    if (/^(?:team chat|party chat|командный чат)$/u.test(label)) return 'team';
    if (
      /^(?:all chat|global chat|match chat|room chat|общий чат|чат (?:комнаты|матча|для всех))$/u.test(
        label
      )
    )
      return 'all';

    return '';
  }

  function isChatHistoryElement(element) {
    return Boolean(element.closest('[data-message-id], [data-chat-message-id], [role="log"]'));
  }

  function findStructuralChatHeadings(owner) {
    const controls = 'button, [role="tab"], [role="button"], [aria-controls]';
    const headings = queryRoomSurfaceElements(
      owner,
      `${controls}, h1, h2, h3, h4, h5, h6, [role="heading"]`
    )
      .map((element) => element.closest(controls) || element)
      .filter(
        (element) =>
          isVisibleElement(element) &&
          !isChatHistoryElement(element) &&
          !element.closest('[data-chat-input-surface="true"]') &&
          !element.querySelector('textarea, input, [contenteditable="true"]') &&
          getChatHeadingChannel(element)
      );

    return [...new Set(headings)];
  }

  function findStructuralChatHeading(owner, channel) {
    const headings = findStructuralChatHeadings(owner).filter(
      (heading) => getChatHeadingChannel(heading) === channel
    );
    const tabs = headings.filter((heading) =>
      heading.matches('button[aria-selected], [role="tab"], [aria-controls]')
    );
    const candidates = tabs.length ? tabs : headings;

    return candidates.length === 1 ? candidates[0] : null;
  }

  function findChatHeading(owner, channel) {
    if (channel === 'team') return findTeamChatHeading(owner);
    if (channel !== 'all') return null;
    const headings = queryRoomSurfaceElements(
      owner,
      'button, [role="tab"], h1, h2, h3, strong, div, span'
    ).filter((element) => {
      if (isChatHistoryElement(element) || !isVisibleElement(element)) return false;
      const text = normalizeText(getElementSemanticLabel(element));

      return (
        hasGlobalText(text) &&
        hasChatText(text) &&
        !hasTeamText(text) &&
        !element.querySelector('textarea, input, [contenteditable="true"]') &&
        !Array.from(element.children).some((child) =>
          hasGlobalText(normalizeText(getElementSemanticLabel(child)))
        )
      );
    });

    const controls = [
      ...new Set(headings.map((heading) => heading.closest('button, [role="tab"]') || heading)),
    ];

    return controls.length === 1 ? controls[0] : null;
  }

  function hasPendingChatAttachment(composer) {
    if (!composer) return true;

    return (
      Array.from(composer.querySelectorAll('input[type="file"]')).some(
        (input) => input.files?.length
      ) ||
      Boolean(
        composer.querySelector(
          '[data-attachment-id], [data-uploading="true"], [data-testid*="attachment-preview"], [data-testid*="image-preview"], img, video, audio'
        )
      )
    );
  }

  function getElementLabel(element) {
    if (!element) return '';

    return [
      element.textContent,
      element.getAttribute?.('aria-label'),
      getReferencedLabel(element, 'aria-labelledby'),
      getReferencedLabel(element, 'aria-describedby'),
      element.getAttribute?.('placeholder'),
      element.getAttribute?.('title'),
      element.getAttribute?.('data-testid'),
      element.getAttribute?.('data-test-id'),
      element.getAttribute?.('data-qa'),
      element.getAttribute?.('data-tooltip'),
      element.getAttribute?.('data-tooltip-content'),
      element.className,
    ].join(' ');
  }

  function getElementSemanticLabel(element) {
    if (!element) return '';

    return [
      element.textContent,
      element.getAttribute?.('aria-label'),
      getReferencedLabel(element, 'aria-labelledby'),
      getReferencedLabel(element, 'aria-describedby'),
      element.getAttribute?.('placeholder'),
      element.getAttribute?.('title'),
      element.getAttribute?.('data-testid'),
      element.getAttribute?.('data-test-id'),
      element.getAttribute?.('data-qa'),
      element.getAttribute?.('data-tooltip'),
      element.getAttribute?.('data-tooltip-content'),
    ].join(' ');
  }

  function getReferencedLabel(element, attribute) {
    const ids = String(element?.getAttribute?.(attribute) || '')
      .split(/\s+/)
      .filter(Boolean);

    return ids.map((id) => document.getElementById(id)?.textContent || '').join(' ');
  }

  function getAncestorText(element, maxDepth) {
    const parts = [];
    let current = element;

    for (let depth = 0; depth < maxDepth && current; depth += 1) {
      parts.push(getElementLabel(current));
      current = current.parentElement;
    }

    return parts.join(' ');
  }

  function getAncestorSemanticText(element, maxDepth) {
    const parts = [];
    let current = element;

    for (let depth = 0; depth < maxDepth && current; depth += 1) {
      parts.push(getElementSemanticLabel(current));
      current = current.parentElement;
    }

    return parts.join(' ');
  }

  function hasChatText(text) {
    return (
      text.includes('chat') ||
      text.includes('message') ||
      text.includes('\u043f\u0435\u0440\u0435\u0433\u043e\u0432\u043e\u0440') ||
      text.includes('\u0447\u0430\u0442') ||
      text.includes('\u0441\u043e\u043e\u0431\u0449')
    );
  }

  function hasNegotiationRoomText(text) {
    return text.includes(
      '\u043a\u043e\u043c\u043d\u0430\u0442\u0430 \u0434\u043b\u044f \u043f\u0435\u0440\u0435\u0433\u043e\u0432\u043e\u0440\u043e\u0432'
    );
  }

  function hasTeamText(text) {
    return (
      text.includes('team') ||
      text.includes('party') ||
      text.includes('\u043a\u043e\u043c\u0430\u043d\u0434')
    );
  }

  function hasGlobalText(text) {
    // Match channel names as words: the neutral input label "сообщений" is not "общий".
    return /(?:^|[^\p{L}\p{N}])(?:global|(?:all|match|room) chat|общий(?: чат)?|чат (?:комнаты|матча|для всех)|всем)(?=$|[^\p{L}\p{N}])/u.test(
      text
    );
  }

  function hasReportActionText(text) {
    return getReportActionMatchers().some((matcher) => text.includes(matcher));
  }

  function hasNonReportActionText(text) {
    return (
      text.includes('block') ||
      text.includes('\u0431\u043b\u043e\u043a') ||
      text.includes('like') ||
      text.includes('\u043b\u0430\u0439\u043a') ||
      text.includes('friend') ||
      text.includes('\u0434\u0440\u0443\u0437')
    );
  }

  function isPlayerProfileLink(href) {
    return /\/players\//i.test(String(href || ''));
  }

  function isExtensionReportAction(element) {
    return Boolean(
      element?.closest?.(
        [
          '.fes-room-actions',
          '.fes-lobby-controls',
          '.fes-lobby-report-check',
          '.fes-player-note-button',
          '.fes-player-note-popover',
        ].join(', ')
      )
    );
  }

  function isTeamChatUnavailable(owner) {
    return queryRoomSurfaceElements(owner, 'div, span, p, strong').some((element) => {
      if (!isVisibleElement(element)) return false;
      const text = normalizeText(getElementLabel(element));
      const rect = element.getBoundingClientRect();

      return (
        rect.width >= 80 &&
        rect.height >= 10 &&
        (text.includes(
          '\u0432\u044b \u043d\u0435 \u0443\u0447\u0430\u0441\u0442\u043d\u0438\u043a \u043c\u0430\u0442\u0447\u0430'
        ) ||
          text.includes('not a match participant') ||
          text.includes('not participant'))
      );
    });
  }

  function isRoomChatSurfaceContextCurrent(roomContext) {
    if (!roomContext?.key) return false;

    return resolveRoomSurfaceContext(String(state.currentRoomId || '')).key === roomContext.key;
  }

  function getReportSelectionSignature() {
    return Array.from(state.currentRoomReportPlayers.values())
      .map((player) => [String(player?.playerId || ''), normalizeText(player?.nickname)].join(':'))
      .sort()
      .join('|');
  }

  function isReportTransactionCurrent(transaction) {
    if (!selectionEnabled() || !transaction || activeReportTransaction !== transaction)
      return false;
    if (String(state.currentRoomId || '') !== transaction.roomId) return false;
    if (state.currentRoomReportReason !== transaction.reason) return false;
    if (getReportSelectionSignature() !== transaction.selectionSignature) return false;

    return resolveRoomSurfaceContext(transaction.roomId).key === transaction.ownerKey;
  }

  function isReportTransactionCardCurrent(transaction, card) {
    return Boolean(
      card &&
      isReportTransactionCurrent(transaction) &&
      isElementWithinRoomSurfaceOwner(card, transaction.owner)
    );
  }

  function isReportSending() {
    return Boolean(activeReportTransaction);
  }

  function setReportStatus(key, nickname = '') {
    const text = nickname ? `${t(key)}: ${nickname}` : t(key);

    reportStatus = { key, nickname, text };
    state.currentRoomReportStatus = text;
    refreshReportControls();
  }

  function refreshReportControls() {
    callbacks.applyCurrentLobbyStats?.();
    callbacks.refreshRoomActionsPanel?.();
  }

  function delay(ms) {
    return new Promise((resolve) => {
      setTimeout(resolve, ms);
    });
  }

  function debug(message, data = null) {
    try {
      if (localStorage.getItem('faceitAbsoluteDebugChat') !== '1') return;
      if (data === null) {
        console.info(DEBUG_PREFIX, message);
      } else {
        console.info(DEBUG_PREFIX, message, data);
      }
    } catch {
      // Diagnostics must never break room automation.
    }
  }

  function warnReportFailure(code, data = {}) {
    try {
      console.warn(WARN_PREFIX, code, sanitizeReportLogData(data));
    } catch {
      // Diagnostics must never break room automation.
    }
  }

  function sanitizeReportLogData(data) {
    if (!data || typeof data !== 'object') return data;

    return {
      ...data,
      cardText: summarizeText(data.cardText),
      dialogText: summarizeText(data.dialogText),
      bodyText: summarizeText(data.bodyText),
    };
  }

  function summarizeNativeActionScan(card) {
    const { actions, rawElements } = collectNativeReportActions(card);

    return {
      rawElements: rawElements.length,
      uniqueActions: actions.length,
      actions: actions.slice(0, 10).map((element) => {
        const href = String(
          element.getAttribute('href') || element.closest('a')?.getAttribute('href') || ''
        );
        const label = normalizeText(getElementSemanticLabel(element));

        return {
          element: describeElement(element),
          hasReportText: hasReportActionText(label),
          hasNonReportText: hasNonReportActionText(label),
          isProfileLink: isPlayerProfileLink(href),
        };
      }),
    };
  }

  function summarizePlayerReportSurfaces(player, sourceCard) {
    const nickname = normalizeText(player?.nickname);

    return Array.from(
      document.querySelectorAll(
        [
          '[role="dialog"]',
          '[role="menu"]',
          '[data-testid*="popover" i]',
          '[data-testid*="modal" i]',
          '[class*="popover" i]',
          '[class*="modal" i]',
          '[class*="menu" i]',
          '[class*="profile" i]',
        ].join(', ')
      )
    )
      .filter((element) => {
        if (!isVisibleElement(element)) return false;
        if (isExtensionReportAction(element)) return false;
        if (sourceCard && (element === sourceCard || sourceCard.contains(element))) return false;

        return true;
      })
      .slice(0, 8)
      .map((element) => {
        const label = normalizeText(getElementLabel(element));

        return {
          element: describeElement(element),
          hasNickname: Boolean(nickname && label.includes(nickname)),
          hasReportText: hasReportActionText(label),
        };
      });
  }

  function describeElement(element) {
    if (!element) return null;
    const rect = element.getBoundingClientRect?.();

    return {
      tag: element.tagName?.toLowerCase?.() || '',
      role: element.getAttribute?.('role') || '',
      ariaLabel: element.getAttribute?.('aria-label') || '',
      title: element.getAttribute?.('title') || '',
      testId: element.getAttribute?.('data-testid') || '',
      className: String(element.className || '').slice(0, 160),
      text: summarizeText(element.textContent),
      rect: rect
        ? {
            x: Math.round(rect.x),
            y: Math.round(rect.y),
            width: Math.round(rect.width),
            height: Math.round(rect.height),
          }
        : null,
    };
  }

  function summarizeText(value) {
    return String(value || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 220);
  }

  faceitAbsoluteNamespace.registerModule(
    'reportAutomation',
    Object.freeze({
      getReportPlayerByNickname,
      appendChatDiagnostic,
      captureChatDiagnostic,
      findAudioChatInput,
      findChatInput,
      initializeReportAutomation,
      openRoomChatInput,
      renderReportReasonOptions,
      purgeChatDeliveries,
      sendChatMessage,
      sendSelectedReports,
      isReportSending,
      setReportReason,
      toggleReportPlayer,
    })
  );
})();
