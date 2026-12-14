(() => {
  const namespace = globalThis.FACEIT_ABSOLUTE;
  const state = namespace.state;
  const { rootId: FES_ROOT_ID } = namespace.config;
  const { normalizeText } = namespace.domUtils;
  const { isProfileOverviewRoute } = namespace.routeUtils;
  const { getActiveProfileNickname, canReuseProfileBlock, ensureProfileRootPlacement } =
    namespace.profilePlacement;
  const { profileFeaturesEnabled } = namespace.statisticsLifecycle;
  const statisticsSettings = namespace.statisticsSettings;
  let profileInsertionGeneration = 0;
  let profileReconciliationGeneration = 0;
  let profileInsertionTimer = null;
  let profileInsertionRetryTimer = null;
  let profileInsertionNickname = '';
  let insertInlineBlock;
  let resumeProfileRoot = null;
  const suspended = () => namespace.matchPowerSaving?.isSuspended() === true;

  function initializeProfileMounting(insert) {
    insertInlineBlock = insert;
  }
  function ensureProfileBlock(targetNickname) {
    if (suspended()) return;
    if (!profileFeaturesEnabled()) {
      removeInlineBlock();

      return;
    }
    if (!isProfileOverviewRoute(location.pathname)) {
      removeInlineBlock();
      state.currentProfileNickname = targetNickname;

      return;
    }

    const root = document.querySelector(`#${FES_ROOT_ID}`);
    const mountedNickname = root?.getAttribute('data-fes-profile-nickname') || '';
    const isSameProfile = root && normalizeText(mountedNickname) === normalizeText(targetNickname);

    // Инвариант размещения: тот же профиль и root видим — проверяем позицию на
    // каждом штатном maintenance-проходе; ранний fallback anchor обязан
    // вытесняться поздним каноническим (Season/MainSection) переносом того же узла.
    if (isSameProfile && canReuseProfileBlock(root)) {
      ensureProfileRootPlacement(root, targetNickname);
      reconcileProfileSlots(root, targetNickname);

      return;
    }

    state.currentProfileNickname = targetNickname;
    if (root) removeInlineBlock();
    waitForProfileLayout(targetNickname);
  }

  function reconcileProfileSlots(root, targetNickname, resolvedSection) {
    if (suspended()) return;
    const playerEnabled = statisticsSettings.isEnabled('statisticsProfilePlayerEnabled');
    let player = root.querySelector('.fes-card--profile');
    const mountedSection = root.getAttribute('data-fes-profile-section') || '';
    let encounters = root.querySelector('.fes-card--encounters');
    const sectionEnabled = (section) =>
      section &&
      statisticsSettings.isEnabled(
        section === 'demos' ? 'statisticsProfileDemosEnabled' : 'statisticsProfileEncountersEnabled'
      );
    const appendSlot = (selector, options) => {
      const shell = document.createElement('div');

      namespace.domUtils.replaceChildrenFromSafeHtml(
        shell,
        namespace.profileRender.renderInlineBlocks(targetNickname, options)
      );
      const slot = shell.querySelector(selector);

      if (selector === '.fes-card--profile') root.prepend(slot);
      else root.appendChild(slot);

      return slot;
    };

    if (!playerEnabled && player) {
      namespace.profileStatsFeature.stopProfileStats(player);
      player.remove();
    } else if (playerEnabled && !player) {
      player = appendSlot('.fes-card--profile', { playerEnabled: true });
      void namespace.profileStatsFeature.loadProfileStats(player, targetNickname);
    }
    if (encounters && !sectionEnabled(mountedSection)) {
      namespace.profileEncountersFeature.stopEncounterStats(encounters);
      namespace.demoUploadFeature?.disposeDemoUploadDashboard?.(encounters);
      encounters.remove();
      encounters = null;
      root.dataset.fesProfileSection = '';
    }
    if (resolvedSection === undefined) {
      const generation = profileInsertionGeneration;
      const reconciliation = ++profileReconciliationGeneration;

      void namespace.profileEncountersFeature
        .resolveProfileSection(targetNickname)
        .then((section) => {
          if (
            generation === profileInsertionGeneration &&
            reconciliation === profileReconciliationGeneration &&
            root.isConnected &&
            getActiveProfileNickname() === targetNickname
          )
            reconcileProfileSlots(root, targetNickname, section);
        })
        .catch(() => {});

      return;
    }
    const section = sectionEnabled(resolvedSection) ? resolvedSection : null;

    if (encounters && mountedSection !== (section || '')) {
      namespace.profileEncountersFeature.stopEncounterStats(encounters);
      namespace.demoUploadFeature?.disposeDemoUploadDashboard?.(encounters);
      encounters.remove();
      encounters = null;
    }
    root.dataset.fesProfileSection = section || '';
    if (section && !encounters) {
      encounters = appendSlot('.fes-card--encounters', { playerEnabled: false, section });
      void namespace.profileEncountersFeature.loadEncounterStats(encounters, targetNickname);
    }
  }

  function waitForProfileLayout(targetNickname, refresh = false) {
    if (suspended()) return;
    if (!profileFeaturesEnabled()) {
      removeInlineBlock();

      return;
    }
    if (
      !refresh &&
      profileInsertionNickname === targetNickname &&
      (state.profileInsertObserver || profileInsertionTimer)
    )
      return;
    removeInlineBlock();
    const generation = profileInsertionGeneration;

    profileInsertionNickname = targetNickname;
    void namespace.profileEncountersFeature
      .resolveProfileSection(targetNickname)
      .then((section) => {
        if (
          generation !== profileInsertionGeneration ||
          !profileFeaturesEnabled() ||
          getActiveProfileNickname() !== targetNickname
        )
          return;
        const options = {
          playerEnabled: statisticsSettings.isEnabled('statisticsProfilePlayerEnabled'),
          section,
        };

        if (!options.playerEnabled && !section) return;
        if (insertInlineBlock(targetNickname, options)) return;
        state.profileInsertObserver = new MutationObserver(() => {
          if (generation !== profileInsertionGeneration || profileInsertionRetryTimer !== null)
            return;
          profileInsertionRetryTimer = setTimeout(() => {
            profileInsertionRetryTimer = null;
            if (
              generation === profileInsertionGeneration &&
              insertInlineBlock(targetNickname, options)
            ) {
              cancelProfileInsertion();
            }
          }, 50);
        });
        state.profileInsertObserver.observe(document.body, { childList: true, subtree: true });
        profileInsertionTimer = setTimeout(() => {
          if (generation === profileInsertionGeneration) cancelProfileInsertion();
        }, 10000);
      })
      .catch(() => {
        if (generation === profileInsertionGeneration) profileInsertionNickname = '';
      });
  }

  function cancelProfileInsertion() {
    profileInsertionGeneration += 1;
    profileInsertionNickname = '';
    clearTimeout(profileInsertionTimer);
    profileInsertionTimer = null;
    clearTimeout(profileInsertionRetryTimer);
    profileInsertionRetryTimer = null;
    state.profileInsertObserver?.disconnect();
    state.profileInsertObserver = null;
  }

  function pauseProfileMounting() {
    cancelProfileInsertion();
    resumeProfileRoot = document.getElementById(FES_ROOT_ID);
    namespace.profileStatsFeature.stopProfileStats?.();
    namespace.profileEncountersFeature.stopEncounterStats?.(undefined, true);
  }

  function resumeProfileMounting() {
    const root = resumeProfileRoot;
    const nickname = getActiveProfileNickname();

    resumeProfileRoot = null;
    if (!nickname || !isProfileOverviewRoute(location.pathname)) return;
    if (!root?.isConnected) {
      if (!document.getElementById(FES_ROOT_ID)) waitForProfileLayout(nickname);

      return;
    }
    if (normalizeText(root.dataset.fesProfileNickname) !== normalizeText(nickname)) return;
    const player = root.querySelector('.fes-card--profile');
    const encounters = root.querySelector('.fes-card--encounters');

    if (player) void namespace.profileStatsFeature.loadProfileStats(player, nickname);
    if (encounters && !namespace.demoUploadFeature?.hasDemoUploadDashboard?.(encounters))
      void namespace.profileEncountersFeature.loadEncounterStats(encounters, nickname);
    reconcileProfileSlots(root, nickname);
  }

  function removeInlineBlock() {
    cancelProfileInsertion();
    const root = document.querySelector(`#${FES_ROOT_ID}`);

    namespace.profileStatsFeature.stopProfileStats?.();
    namespace.profileEncountersFeature.stopEncounterStats?.();
    namespace.demoUploadFeature?.disposeDemoUploadDashboard?.();
    root?.remove();
  }

  namespace.registerModule(
    'profileMounting',
    Object.freeze({
      initializeProfileMounting,
      ensureProfileBlock,
      waitForProfileLayout,
      removeInlineBlock,
      reconcileProfileSlots,
      pauseProfileMounting,
      resumeProfileMounting,
    })
  );
})();
