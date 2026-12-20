(() => {
  // One `[class*=…]` inside any :has() of content.css makes Chromium restyle the whole
  // page on every class change, even for features that are off. content.css therefore
  // tests this mark inside :has(), and this module mirrors FACEIT's class names into it.
  // scripts/check-css-has.mjs keeps both sides in step.
  const namespace = globalThis.FACEIT_ABSOLUTE;
  // Not data-fes-*: auto blocks, auto accept and auto connect read that prefix as
  // "an extension node", and these are FACEIT's own nodes.
  const MARK = 'data-faceit-part';
  const MARKS = Object.freeze({
    'account-avatar': "[class*='SidebarAvatarComponent-sc-']",
    'account-small': "[class*='SmallContainer-sc-55c6db1b-0']",
    'account-wrapper': "[class*='Wrapper-sc-b0024b78-1']",
    'avatar-frame': "[class*='AvatarFrame']",
    'avatar-holder': "[class*='AvatarHolder']",
    'avatar-overlay': "[class*='Avatar__OverlayContainer-sc-']",
    'card-stack': "[class*='CardStack-sc-c712ebfd']",
    campaign: "[class*='styles__CampaignContainer-sc-bbacc300-0']",
    column: "[class*='styles__Column-sc-']",
    'elo-block': "[class*='styles__EloBlock-sc-e4af1aca']",
    'elo-container': "[class*='styles__Container-sc-2780f5b3']",
    'error-actions': "[class*='ErrorPanel__Actions-sc-']",
    'game-selector': "[class*='SelectedGameSelectorButton__Container-sc-']",
    'hover-content': "[class*='Desktop__HoverContent-sc-']",
    'league-link': "[class*='LeagueRegistrationWidgetView-'][class*='__link']",
    logo: "[class*='LogoContainer-sc-']",
    'main-section': "[class*='MainSection-sc-']",
    'map-icon': "[class*='SelectedMapIcon-sc-']",
    'match-status': "[class*='MatchStatusIndicatorWrapper-sc-']",
    mission: "[class*='styles__MissionContainer-sc-bbacc300-1']",
    'play-card': "[class*='styles__StyledCard-sc-571a2f32-2']",
    'play-radio': "[class*='styles__InteractiveRadio-sc-571a2f32-0']",
    'player-background': "[class*='ListContentPlayer__Background-']",
    recap: "[class*='RecapOverline-sc-']",
    'roster-stats': "[class*='RosterPlayerStatsV2__Container']",
    shell: "[class*='styles__Shell-sc-']",
    slot: "[class*='Slot-sc-']",
    'styled-avatar': "[class*='StyledAvatar']",
    'view-content': "[class*='ContextualView__Content-sc-']",
    'view-overlay': "[class*='ContextualView__CustomOverlay-sc-']",
  });
  const entries = Object.entries(MARKS);
  const anyMark = entries.map(([, selector]) => selector).join(',');

  function mark(element) {
    const value = element.matches(anyMark)
      ? entries
          .filter(([, selector]) => element.matches(selector))
          .map(([name]) => name)
          .join(' ')
      : null;

    if (element.getAttribute(MARK) === value) return;
    if (value === null) element.removeAttribute(MARK);
    else element.setAttribute(MARK, value);
  }

  function markTree(root) {
    mark(root);
    // Marked nodes too: a class can change while a subtree is detached.
    root.querySelectorAll(`${anyMark},[${MARK}]`).forEach(mark);
  }

  // Runs as a microtask, so new FACEIT nodes are marked before their first paint. It also
  // stays on while match power saving pauses the features: the styles still apply then.
  const observer = new MutationObserver((mutations) => {
    for (const { type, target, addedNodes } of mutations) {
      if (type === 'attributes') mark(/** @type {Element} */ (target));
      else
        for (const node of addedNodes)
          if (node.nodeType === Node.ELEMENT_NODE && node.isConnected)
            markTree(/** @type {Element} */ (node));
    }
  });

  markTree(document.documentElement);
  observer.observe(document.documentElement, {
    attributeFilter: ['class'],
    childList: true,
    subtree: true,
  });
  namespace.registerModule('cssMarks', Object.freeze({ MARK, MARKS }));
})();
