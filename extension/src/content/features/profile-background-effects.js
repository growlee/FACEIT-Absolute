(() => {
  const namespace = (globalThis.FACEIT_ABSOLUTE ||= {});
  const EFFECTS = new Set(['none', 'stars', 'glow', 'parallax']);
  const EFFECT_ATTRIBUTE = 'data-fes-profile-background-effect';
  const MEDIA_ATTRIBUTE = 'data-fes-profile-background-media';
  const MAX_BASE_STARS = 48;
  const MAX_TRAIL_STARS = 64;
  const TRAIL_SPREAD_RADIUS = 220;
  const MAX_CANVAS_PIXELS = 1_400_000;
  const DRAW_BUDGET_MS = 8;
  const AMBIENT_FRAME_MS = 1000 / 30;
  const VIDEO_RETRY_DELAYS_MS = [2000, 8000, 30000];
  let state = null;
  const mediaDiagnostics = new WeakMap();
  const mediaCleanup = new WeakMap();
  const mediaRetries = new WeakMap();

  function clamp(value, min, max) {
    const number = Number(value);

    return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : min;
  }

  function normalizeColor(value) {
    const color = String(value || '').trim();

    return /^#[0-9a-f]{6}$/i.test(color) ? color.toLowerCase() : '#dbeafe';
  }

  function normalizeSettings(settings = {}) {
    const effect = EFFECTS.has(settings.profileBackgroundEffect)
      ? settings.profileBackgroundEffect
      : 'none';

    return {
      effect: effect === 'parallax' ? 'none' : effect,
      parallax:
        settings.profileBackgroundParallax === true ||
        (settings.profileBackgroundParallax === undefined && effect === 'parallax'),
      color: normalizeColor(settings.profileBackgroundEffectColor),
      intensity: clamp(settings.profileBackgroundEffectIntensity, 0, 1),
    };
  }

  function hexToRgb(color) {
    return [1, 3, 5].map((offset) => Number.parseInt(color.slice(offset, offset + 2), 16));
  }

  function createSeededRandom(seed) {
    let value = seed >>> 0;

    return () => {
      value = (value * 1664525 + 1013904223) >>> 0;

      return value / 4294967296;
    };
  }

  function resizeCanvas(current, forceDraw = false) {
    if (!current.canvas?.isConnected || document.hidden) return;
    const rect = current.host.getBoundingClientRect();
    const pixelBudgetRatio = Math.sqrt(MAX_CANVAS_PIXELS / Math.max(1, rect.width * rect.height));
    const ratio = Math.min(globalThis.devicePixelRatio || 1, 1.5, pixelBudgetRatio);
    const width = clamp(Math.floor(rect.width * ratio), 1, MAX_CANVAS_PIXELS);
    const height = clamp(Math.floor(rect.height * ratio), 1, Math.floor(MAX_CANVAS_PIXELS / width));

    const resized = current.canvas.width !== width || current.canvas.height !== height;

    if (resized) {
      current.canvas.width = width;
      current.canvas.height = height;
      current.canvas.style.width = `${Math.max(1, rect.width)}px`;
      current.canvas.style.height = `${Math.max(1, rect.height)}px`;
      current.ratio = ratio;
      current.meteor = null;
      current.trailStars = [];
      buildBaseStars(current);
    }
    if (resized || forceDraw || current.drawCount === 0) draw(current, performance.now());
  }

  function buildBaseStars(current) {
    const random = createSeededRandom(0xface17);
    const limit = current.degraded ? Math.floor(MAX_BASE_STARS / 2) : MAX_BASE_STARS;
    const count = Math.min(limit, Math.round(12 + current.settings.intensity * 36));

    current.baseStars = Array.from({ length: count }, () => ({
      x: random() * current.canvas.width,
      y: random() * current.canvas.height,
      radius: 0.45 + random() * 1.25,
      alpha: 0.18 + random() * (0.42 + current.settings.intensity * 0.24),
      phase: random() * 16_000,
      period: 10_000 + random() * 10_000,
    }));
  }

  function drawStar(context, star, rgb, alpha, x = star.x, y = star.y) {
    context.beginPath();
    context.arc(x, y, star.radius, 0, Math.PI * 2);
    context.fillStyle = `rgba(${rgb.join(',')},${clamp(alpha, 0, 1)})`;
    context.fill();
  }

  function drawMeteor(current, now) {
    if (current.motionDisabled || current.degraded || current.settings.intensity === 0) return;
    if (now >= current.nextMeteorAt && !current.meteor) {
      current.meteor = {
        x: current.canvas.width * (0.15 + Math.random() * 0.65),
        y: current.canvas.height * (0.06 + Math.random() * 0.35),
        createdAt: now,
      };
    }
    const meteor = current.meteor;

    if (!meteor) return;
    const progress = (now - meteor.createdAt) / 1100;

    if (progress >= 1) {
      current.meteor = null;
      current.nextMeteorAt = now + 12_000 + Math.random() * 12_000;

      return;
    }
    const { context, ratio } = current;
    const x = meteor.x + progress * 260 * ratio;
    const y = meteor.y + progress * 160 * ratio;
    const alpha = Math.sin(progress * Math.PI) * (0.35 + current.settings.intensity * 0.35);
    const tailX = x - 85 * ratio;
    const tailY = y - 52 * ratio;
    const gradient = context.createLinearGradient(tailX, tailY, x, y);

    gradient.addColorStop(0, `rgba(${current.rgb.join(',')},0)`);
    gradient.addColorStop(1, `rgba(${current.rgb.join(',')},${alpha})`);
    context.beginPath();
    context.moveTo(tailX, tailY);
    context.lineTo(x, y);
    context.strokeStyle = gradient;
    context.lineWidth = Math.max(0.5, ratio);
    context.stroke();
    drawStar(context, { x, y, radius: 1.2 * ratio }, current.rgb, alpha);
  }

  function draw(current, now) {
    if (!current.context || document.hidden) return;
    const startedAt = performance.now();
    const { context, canvas } = current;

    if (hasAmbientMotion(current)) {
      current.ambientTimeMs += clamp(now - current.lastDrawAt, 0, 100);
    }
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (current.settings.effect === 'stars') {
      for (const star of current.baseStars) {
        const phase = ((now + star.phase) % star.period) / star.period;
        const twinkle =
          !current.motionDisabled && !current.degraded && phase < 0.2
            ? Math.sin((phase / 0.2) * Math.PI) * 0.55 * current.settings.intensity
            : 0;
        const drift = (current.ambientTimeMs / 1000) * (2 + star.radius * 2) * current.ratio;
        const x = (star.x + drift * 0.65) % canvas.width;
        const y = (star.y + drift) % canvas.height;

        drawStar(context, star, current.rgb, star.alpha + twinkle, x, y);
      }
      drawMeteor(current, now);
      current.trailStars = current.trailStars.filter((star) => now - star.createdAt < star.life);
      for (const star of current.trailStars) {
        const progress = (now - star.createdAt) / star.life;

        drawStar(context, star, current.rgb, (1 - progress) * star.alpha);
      }
    }
    const elapsed = Math.max(0, performance.now() - startedAt);

    current.drawCount += 1;
    current.drawCpuTotalMs += elapsed;
    current.drawCpuMaxMs = Math.max(current.drawCpuMaxMs, elapsed);
    current.drawCpuSamples.push(elapsed);
    if (current.drawCpuSamples.length > 120) current.drawCpuSamples.shift();
    current.overBudgetDraws = elapsed > DRAW_BUDGET_MS ? current.overBudgetDraws + 1 : 0;
    if (!current.degraded && current.overBudgetDraws >= 3) {
      current.degraded = true;
      current.root.classList.toggle('is-degraded', true);
      current.baseStars.splice(Math.floor(MAX_BASE_STARS / 2));
      current.trailStars.splice(0, Math.max(0, current.trailStars.length - MAX_TRAIL_STARS / 2));
      current.meteor = null;
      scheduleFrame(current);
    }
    current.lastDrawAt = now;
    if (current.trailStars.length || hasAmbientMotion(current)) scheduleFrame(current);
  }

  function hasAmbientMotion(current) {
    return (
      current.settings.effect === 'stars' &&
      !current.motionDisabled &&
      !current.degraded &&
      current.settings.intensity > 0
    );
  }

  function scheduleFrame(current) {
    if (current.frame || document.hidden) return;
    current.frame = requestAnimationFrame((now) => {
      current.frame = 0;
      if (now - current.lastDrawAt < AMBIENT_FRAME_MS) {
        scheduleFrame(current);

        return;
      }
      draw(current, now);
    });
  }

  function handlePointerMove(current, event) {
    if (document.hidden || current.motionDisabled || event.pointerType === 'touch') return;
    const rect = current.host.getBoundingClientRect();
    const inside =
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom;

    if (!inside) {
      if (current.pointerInside) {
        current.pointerInside = false;
        current.root.style.setProperty('--fes-effect-x', '50%');
        current.root.style.setProperty('--fes-effect-y', '50%');
        current.root.style.setProperty('--fes-parallax-x', '0px');
        current.root.style.setProperty('--fes-parallax-y', '0px');
      }

      return;
    }
    current.pointerInside = true;
    const x = ((event.clientX - rect.left) / Math.max(1, rect.width)) * current.canvas.width;
    const y = ((event.clientY - rect.top) / Math.max(1, rect.height)) * current.canvas.height;
    const nx = clamp((event.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
    const ny = clamp((event.clientY - rect.top) / Math.max(1, rect.height), 0, 1);

    current.root.style.setProperty('--fes-effect-x', `${Math.round(nx * 100)}%`);
    current.root.style.setProperty('--fes-effect-y', `${Math.round(ny * 100)}%`);
    current.root.style.setProperty(
      '--fes-parallax-x',
      `${(current.settings.parallax ? (nx - 0.5) * -14 : 0).toFixed(2)}px`
    );
    current.root.style.setProperty(
      '--fes-parallax-y',
      `${(current.settings.parallax ? (ny - 0.5) * -10 : 0).toFixed(2)}px`
    );

    if (current.settings.effect !== 'stars') return;
    const now = performance.now();
    const distance = Math.hypot(x - current.lastPointerX, y - current.lastPointerY);

    if (now - current.lastTrailAt < 28 && distance < 8 * current.ratio) return;
    current.lastTrailAt = now;
    current.lastPointerX = x;
    current.lastPointerY = y;
    const random = Math.random;
    const burst = 1 + Math.round(current.settings.intensity * 2);

    for (let index = 0; index < burst; index += 1) {
      const angle = random() * Math.PI * 2;
      const spread = Math.sqrt(random()) * TRAIL_SPREAD_RADIUS * current.ratio;

      current.trailStars.push({
        x: x + Math.cos(angle) * spread,
        y: y + Math.sin(angle) * spread,
        radius: (0.8 + random() * 1.8) * current.ratio,
        alpha: 0.42 + current.settings.intensity * 0.5,
        createdAt: now,
        life: 620 + random() * 760,
      });
    }
    const trailLimit = current.degraded ? MAX_TRAIL_STARS / 2 : MAX_TRAIL_STARS;

    if (current.trailStars.length > trailLimit) {
      current.trailStars.splice(0, current.trailStars.length - trailLimit);
    }
    scheduleFrame(current);
  }

  // Profile music: MP4 backgrounds of groups admin/media may carry audio. The
  // popup sets the volume (extensionSoundVolume, shared with lobby sounds) and
  // whether it starts by itself (profileMusicMode: on, once or off; older
  // builds stored only profileMusicAutoplay). "once" stops the sound after its
  // first full playback until a page reload or a click on the speaker. A
  // speaker control on the page mutes once per click; a mute is remembered per
  // profile owner (profileMusicMutedPlayers), so that owner stays silent until unmuted.
  const MUSIC_VOLUME_KEY = 'extensionSoundVolume';
  const MUSIC_AUTOPLAY_KEY = 'profileMusicAutoplay';
  const MUSIC_MODE_KEY = 'profileMusicMode';
  const MUSIC_MODES = new Set(['on', 'once', 'off']);
  const MUSIC_MUTED_KEY = 'profileMusicMutedPlayers';
  const MUSIC_DEFAULT_VOLUME = 25;
  const MUSIC_MAX_REMEMBERED = 500;
  const MUSIC_ATTRIBUTE = 'data-fes-profile-music';
  const music = {
    volume: MUSIC_DEFAULT_VOLUME,
    // «Единоразово» is the default (Administrator, 2026-11-26).
    mode: 'once',
    // Owners whose sound already played through once in "once" mode.
    onceDone: new Set(),
    playedSeconds: 0,
    lastTime: 0,
    railObserver: /** @type {ResizeObserver | null} */ (null),
    mutedOwners: /** @type {Record<string, number>} */ ({}),
    // Owners unmuted by a click in this page session (autoplay off or once).
    listenedOwners: new Set(),
    // A mute without an owner (library try-on) lasts for this page only.
    anonymousMuted: false,
    video: /** @type {HTMLVideoElement | null} */ (null),
    owner: '',
    // Track name from the asset (sound_title), shown in the speaker tooltip.
    title: '',
    control: /** @type {HTMLElement | null} */ (null),
    waitingForActivation: false,
  };

  function musicText(text) {
    return namespace.i18n?.literal?.(text) || text;
  }

  function normalizeMusicVolume(value) {
    const number = value === undefined ? MUSIC_DEFAULT_VOLUME : Number(value);

    return Number.isFinite(number)
      ? Math.min(100, Math.max(0, Math.round(number)))
      : MUSIC_DEFAULT_VOLUME;
  }

  function normalizeMutedOwners(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    const entries = Object.entries(value)
      .filter(([owner, at]) => owner && owner.length <= 128 && Number.isFinite(Number(at)))
      .sort((left, right) => Number(right[1]) - Number(left[1]))
      .slice(0, MUSIC_MAX_REMEMBERED);

    return Object.fromEntries(entries.map(([owner, at]) => [owner, Number(at)]));
  }

  function musicStorage() {
    try {
      return globalThis.chrome?.runtime?.id ? globalThis.chrome.storage?.local : null;
    } catch {
      return null;
    }
  }

  function readMusicMode(mode, autoplay) {
    if (MUSIC_MODES.has(mode)) return mode;

    return autoplay === false ? 'off' : 'once';
  }

  function isMusicMuted() {
    const key = music.owner || '*';

    if (music.owner && music.mutedOwners[music.owner]) return true;
    if (!music.owner && music.anonymousMuted) return true;
    if (music.listenedOwners.has(key)) return false;
    if (music.mode === 'off') return true;

    return music.mode === 'once' && music.onceDone.has(key);
  }

  // "once": count audible playback (across the loop) up to one full duration.
  function trackMusicPlayback() {
    const video = music.video;

    if (!video) return;
    const now = video.currentTime;
    const duration = video.duration;
    let delta = now - music.lastTime;

    music.lastTime = now;
    if (
      music.mode !== 'once' ||
      !Number.isFinite(duration) ||
      duration <= 0 ||
      video.muted ||
      music.volume === 0 ||
      music.listenedOwners.has(music.owner || '*')
    )
      return;
    if (delta < 0) delta += duration;
    if (delta <= 0 || delta > 2) return;
    music.playedSeconds += delta;
    if (music.playedSeconds >= duration - 0.3) {
      music.onceDone.add(music.owner || '*');
      syncMusic();
    }
  }

  // Top right, just left of FACEIT's account rail, whose width can change.
  function placeMusicControl() {
    const rail = document.querySelector("[class*='AccountSidebarHolder']");
    const width = rail instanceof HTMLElement ? rail.getBoundingClientRect().width : 0;

    // Without the rail (other layouts) the stylesheet default applies.
    if (width > 0)
      music.control?.style.setProperty('--fes-profile-music-right', `${Math.round(width) + 16}px`);
    else music.control?.style.removeProperty('--fes-profile-music-right');
    if (rail && !music.railObserver && typeof ResizeObserver === 'function') {
      music.railObserver = new ResizeObserver(placeMusicControl);
      music.railObserver.observe(rail);
    }
  }

  function hasMusicActivation() {
    const activation = /** @type {any} */ (navigator).userActivation;

    return activation ? activation.hasBeenActive === true : true;
  }

  function waitForMusicActivation() {
    if (music.waitingForActivation) return;
    music.waitingForActivation = true;
    const resume = (event) => {
      music.waitingForActivation = false;
      for (const type of ['pointerdown', 'keydown']) {
        document.removeEventListener(type, resume, true);
      }
      // A gesture on the control itself is handled by its click or input,
      // which then starts the sound instead of muting it.
      if (music.control?.contains(/** @type {Node} */ (event?.target))) return;
      syncMusic();
    };

    for (const type of ['pointerdown', 'keydown']) {
      document.addEventListener(type, resume, { capture: true, passive: true });
    }
  }

  function syncMusic() {
    const video = music.video;

    // Runs before the new video joins the page, so its first play() is already correct.
    if (!video) return;
    const wantsSound = !isMusicMuted() && music.volume > 0;

    video.volume = music.volume / 100;
    if (!wantsSound) {
      video.muted = true;
    } else if (!hasMusicActivation()) {
      // After a reload there is no user gesture yet. A video that has not
      // started may still be allowed to autoplay with sound (Chrome's media
      // engagement); its first play() tries, and a refusal re-mutes it in
      // playMusicVideo. A playing muted video would be paused by unmuting, so
      // it stays muted. Either way the first click or key press turns sound on.
      const tried = video.dataset.fesMusicTried;

      if (!tried && video.paused) {
        video.dataset.fesMusicTried = 'pending';
        video.muted = false;
      } else if (tried === 'allowed') {
        // The browser already accepted sound for this video.
        video.muted = false;
      } else if (tried !== 'pending') {
        // Leave a pending first play() unmuted until the browser answers.
        video.muted = true;
      }
      waitForMusicActivation();
    } else {
      // createMedia starts playback; a refused unmuted play() re-mutes there.
      video.muted = false;
    }
    renderMusicControl();
  }

  // play() for the background video: a refused autoplay with sound retries
  // muted once and waits for a gesture instead of reporting a load error.
  function playMusicVideo(video, failed) {
    return video.play().then(
      () => {
        if (video.dataset.fesMusicTried === 'pending')
          video.dataset.fesMusicTried = video.muted ? 'refused' : 'allowed';
        renderMusicControl();
      },
      (error) => {
        if (video.dataset.fesMusicTried === 'pending') video.dataset.fesMusicTried = 'refused';
        if (error?.name === 'NotAllowedError' && video.dataset.fesMusicRetried !== 'true') {
          video.dataset.fesMusicRetried = 'true';
          video.muted = true;
          waitForMusicActivation();
          renderMusicControl();

          return video.play().catch(failed);
        }
        failed(error);
      }
    );
  }

  function isMusicAudible() {
    return Boolean(music.video && !music.video.muted && music.volume > 0);
  }

  function musicIcon(muted) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');

    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    path.setAttribute(
      'd',
      muted
        ? 'M4 9v6h4l5 4V5L8 9H4Zm12 0 5 6m0-6-5 6'
        : 'M4 9v6h4l5 4V5L8 9H4Zm12.5-.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12'
    );
    svg.append(path);

    return svg;
  }

  function renderMusicControl() {
    const control = music.control;

    if (!control) return;
    const button = control.querySelector('button');
    const range = control.querySelector('input');
    // Drawn from what is actually heard, also while waiting for a first gesture.
    const silent = !isMusicAudible();
    const label = musicText(silent ? 'Включить звук профиля' : 'Выключить звук профиля');

    control.setAttribute('aria-label', musicText('Музыка профиля'));
    control.setAttribute('data-fes-profile-music-muted', String(silent));
    const tooltip = music.title ? `${label} · ${music.title}` : label;

    if (button.getAttribute('aria-label') !== tooltip) {
      button.setAttribute('aria-label', tooltip);
      button.title = tooltip;
    }
    if (button.dataset.fesProfileMusicIcon !== String(silent)) {
      button.dataset.fesProfileMusicIcon = String(silent);
      button.replaceChildren(musicIcon(silent));
    }
    if (document.activeElement !== range) range.value = String(music.volume);
    range.setAttribute('aria-label', musicText('Громкость'));
    range.setAttribute('aria-valuetext', `${music.volume}%`);
  }

  function rememberMusicMute(muted) {
    const owner = music.owner;

    if (!owner) return;
    const next = { ...music.mutedOwners };

    if (muted) next[owner] = Date.now();
    else delete next[owner];
    music.mutedOwners = normalizeMutedOwners(next);
    musicStorage()
      ?.set({ [MUSIC_MUTED_KEY]: music.mutedOwners })
      .catch(() => {});
  }

  function toggleMusic() {
    const muted = isMusicAudible();

    if (muted) music.listenedOwners.delete(music.owner || '*');
    else music.listenedOwners.add(music.owner || '*');
    if (!music.owner) music.anonymousMuted = muted;
    rememberMusicMute(muted);
    if (!muted && music.volume === 0) {
      music.volume = MUSIC_DEFAULT_VOLUME;
      musicStorage()
        ?.set({ [MUSIC_VOLUME_KEY]: music.volume })
        .catch(() => {});
    }
    syncMusic();
  }

  function createMusicControl() {
    const control = document.createElement('div');
    const button = document.createElement('button');
    const range = document.createElement('input');

    control.setAttribute(MUSIC_ATTRIBUTE, 'true');
    control.setAttribute('role', 'group');
    button.type = 'button';
    button.addEventListener('click', toggleMusic);
    range.type = 'range';
    range.min = '0';
    range.max = '100';
    range.step = '5';
    range.addEventListener('input', () => {
      music.volume = normalizeMusicVolume(range.value);
      // Moving the volume is a request to hear this profile.
      if (isMusicMuted() && music.volume > 0) {
        music.listenedOwners.add(music.owner || '*');
        music.anonymousMuted = false;
        rememberMusicMute(false);
      }
      syncMusic();
    });
    range.addEventListener('change', () => {
      musicStorage()
        ?.set({ [MUSIC_VOLUME_KEY]: normalizeMusicVolume(range.value) })
        .catch(() => {});
    });
    control.append(button, range);

    return control;
  }

  function attachMusic(video, presentation) {
    if (!video) return;
    if (presentation?.hasAudio !== true) {
      if (music.video === video) detachMusic(video);

      return;
    }
    const owner = String(presentation.audioOwner || '').slice(0, 128);

    if (music.video !== video || music.owner !== owner) {
      music.video?.removeEventListener('timeupdate', trackMusicPlayback);
      video.addEventListener('timeupdate', trackMusicPlayback);
      music.playedSeconds = 0;
      music.lastTime = video.currentTime || 0;
    }
    music.video = video;
    music.owner = owner;
    music.title = String(presentation.audioTitle || '').slice(0, 80);
    if (!music.control) {
      music.control = createMusicControl();
      document.body?.append(music.control);
      globalThis.addEventListener('resize', placeMusicControl, { passive: true });
    }
    placeMusicControl();
    syncMusic();
  }

  function detachMusic(video) {
    if (video && music.video !== video) return;
    music.video?.removeEventListener('timeupdate', trackMusicPlayback);
    music.video = null;
    music.owner = '';
    music.control?.remove();
    music.control = null;
    music.railObserver?.disconnect();
    music.railObserver = null;
    globalThis.removeEventListener('resize', placeMusicControl);
  }

  (() => {
    const storage = musicStorage();

    if (!storage) return;
    const keys = [MUSIC_VOLUME_KEY, MUSIC_MODE_KEY, MUSIC_AUTOPLAY_KEY, MUSIC_MUTED_KEY];
    const changed = new Set();

    try {
      globalThis.chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local') return;
        for (const key of keys) if (changes[key]) changed.add(key);
        if (changes[MUSIC_VOLUME_KEY])
          music.volume = normalizeMusicVolume(changes[MUSIC_VOLUME_KEY].newValue);
        if (changes[MUSIC_MODE_KEY] || changes[MUSIC_AUTOPLAY_KEY])
          globalThis.chrome.storage.local
            .get([MUSIC_MODE_KEY, MUSIC_AUTOPLAY_KEY])
            .then((stored) => {
              music.mode = readMusicMode(stored[MUSIC_MODE_KEY], stored[MUSIC_AUTOPLAY_KEY]);
              syncMusic();
            })
            .catch(() => {});
        if (changes[MUSIC_MUTED_KEY])
          music.mutedOwners = normalizeMutedOwners(changes[MUSIC_MUTED_KEY].newValue);
        if (keys.some((key) => changes[key])) syncMusic();
      });
      storage
        .get(keys)
        .then((stored) => {
          if (!changed.has(MUSIC_VOLUME_KEY))
            music.volume = normalizeMusicVolume(stored[MUSIC_VOLUME_KEY]);
          if (!changed.has(MUSIC_MODE_KEY) && !changed.has(MUSIC_AUTOPLAY_KEY))
            music.mode = readMusicMode(stored[MUSIC_MODE_KEY], stored[MUSIC_AUTOPLAY_KEY]);
          if (!changed.has(MUSIC_MUTED_KEY))
            music.mutedOwners = normalizeMutedOwners(stored[MUSIC_MUTED_KEY]);
          syncMusic();
        })
        .catch(() => {});
    } catch {
      // An invalidated extension context leaves profile music muted.
    }
    globalThis.FES_EXTENSION_LANGUAGE?.subscribe?.(renderMusicControl);
  })();

  // Reloads a background video that lost its connection: a bounded series per element.
  // A cut download is code 2. A reload that still cannot connect can also end as code 4,
  // like a missing file, so code 4 only counts inside a series that code 2 has started.
  function createVideoRetry(video, reload) {
    let attempts = 0;
    let timer = null;
    let waiting = false;

    const run = () => {
      timer = null;
      waiting = document.hidden || globalThis.navigator?.onLine === false;
      if (waiting) return;
      attempts += 1;
      reload();
    };
    const resume = () => {
      if (waiting) run();
    };

    globalThis.addEventListener('online', resume);

    return {
      failed() {
        const code = video.error?.code;

        if (timer !== null || waiting || attempts >= VIDEO_RETRY_DELAYS_MS.length) return;
        if (code !== 2 && !(code === 4 && attempts > 0)) return;
        timer = setTimeout(run, VIDEO_RETRY_DELAYS_MS[attempts]);
      },
      pending: () => timer !== null || waiting,
      resume,
      stop() {
        clearTimeout(timer);
        attempts = VIDEO_RETRY_DELAYS_MS.length;
        globalThis.removeEventListener('online', resume);
      },
    };
  }

  function createMedia(root, presentation, motionDisabled) {
    if (!presentation?.asset) return null;
    const media = document.createElement('div');
    const diagnostic = { ...presentation.diagnostic };
    const notify = (status) => {
      if (state?.media !== media) return;
      media.setAttribute('data-fes-profile-background-media-state', status);
      namespace.profileBackgroundFeature?.onMediaState?.(status, presentation.asset);
    };

    if (motionDisabled && diagnostic.animated) {
      diagnostic.selected = presentation.poster ? 'poster' : 'original';
      diagnostic.reduced_motion =
        globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
      diagnostic.reason = presentation.poster ? 'system-reduced-motion' : 'poster-unavailable';
      if (presentation.diagnostic?.motion_disabled && presentation.poster)
        diagnostic.reason = 'local-motion-disabled';
    }
    globalThis.FES_BACKGROUND_DIAGNOSTICS?.record('media-selected', diagnostic);

    media.setAttribute(MEDIA_ATTRIBUTE, 'true');
    if (presentation.isVideo && !motionDisabled) {
      const video = document.createElement('video');
      let firstFrame = null;
      const ready = () => {
        firstFrame = null;
        if (video.readyState >= 2 && video.videoWidth > 0) notify('ready');
      };
      const loaded = () => {
        if (firstFrame !== null) return;
        firstFrame = video.requestVideoFrameCallback
          ? video.requestVideoFrameCallback(ready)
          : requestAnimationFrame(ready);
      };
      const cancelFirstFrame = () => {
        if (firstFrame === null) return;
        if (video.cancelVideoFrameCallback) video.cancelVideoFrameCallback(firstFrame);
        else cancelAnimationFrame(firstFrame);
        firstFrame = null;
      };
      const play = (retrying = false) =>
        playMusicVideo(video, (error) => {
          // Hiding the tab or leaving the page interrupts a retry: not a failure.
          if (retrying && error?.name === 'AbortError') return;
          mediaDiagnostics.get(video)?.rejected(error);
          if (error?.name !== 'AbortError') failed();
        });
      // The state stays 'error' (poster shown, no loading notice) until a frame arrives.
      const retry = createVideoRetry(video, () => {
        cancelFirstFrame();
        if (music.video === video) music.lastTime = 0;
        delete video.dataset.fesMusicRetried;
        video.load();
        play(true);
      });
      const failed = () => {
        notify('error');
        retry.failed();
      };

      mediaRetries.set(video, retry);
      media.style.backgroundImage = presentation.poster
        ? `url("${String(presentation.poster).replaceAll('"', '%22')}")`
        : '';
      media.setAttribute('data-fes-profile-background-media-state', 'loading');
      namespace.profileBackgroundFeature?.onMediaState?.('loading', presentation.asset);
      video.addEventListener('loadeddata', loaded);
      video.addEventListener('error', failed);
      mediaCleanup.set(video, () => {
        video.removeEventListener('loadeddata', loaded);
        video.removeEventListener('error', failed);
        retry.stop();
        mediaRetries.delete(video);
        cancelFirstFrame();
      });

      video.src = presentation.asset;
      video.poster = presentation.poster || '';
      video.autoplay = true;
      video.loop = true;
      video.muted = true;
      video.defaultMuted = true;
      video.playsInline = true;
      video.preload = 'metadata';
      video.setAttribute('aria-hidden', 'true');
      video.tabIndex = -1;
      try {
        const observer = globalThis.FES_BACKGROUND_DIAGNOSTICS?.observeVideo(video, diagnostic);

        if (observer) mediaDiagnostics.set(video, observer);
      } catch {
        /* Diagnostics must not affect playback. */
      }
      media.append(video);
      // Sets the remembered mute and volume before the first play() call.
      attachMusic(video, presentation);
      if (!document.hidden) play();
    } else {
      const image = motionDisabled ? presentation.poster || presentation.asset : presentation.asset;

      media.style.backgroundImage = `url("${String(image).replaceAll('"', '%22')}")`;
      if (
        presentation.isVideo ||
        (presentation.diagnostic?.media_type === 'video/mp4' &&
          presentation.diagnostic?.selected === 'poster')
      ) {
        const poster = document.createElement('img');
        const loaded = () => notify(poster.naturalWidth > 0 ? 'ready' : 'error');
        const failed = () => notify('error');

        media.setAttribute('data-fes-profile-background-media-state', 'loading');
        namespace.profileBackgroundFeature?.onMediaState?.('loading', presentation.asset);
        poster.addEventListener('load', loaded);
        poster.addEventListener('error', failed);
        mediaCleanup.set(media, () => {
          poster.removeEventListener('load', loaded);
          poster.removeEventListener('error', failed);
          poster.removeAttribute('src');
        });
        poster.src = image;
      }
    }
    root.append(media);

    return media;
  }

  function clear() {
    if (!state) return;
    cancelAnimationFrame(state.frame);
    globalThis.removeEventListener('pointermove', state.onPointerMove);
    globalThis.removeEventListener('resize', state.onResize);
    document.removeEventListener('visibilitychange', state.onVisibilityChange);
    state.motionQuery?.removeEventListener?.('change', state.onMotionPreferenceChange);
    mediaCleanup.get(state.media)?.();
    mediaCleanup.delete(state.media);
    const video = state.media?.querySelector('video');

    if (video) {
      detachMusic(video);
      mediaCleanup.get(video)?.();
      mediaCleanup.delete(video);
      mediaDiagnostics.get(video)?.stop('media-changed');
      mediaDiagnostics.delete(video);
      video.pause();
      video.removeAttribute('src');
      video.load();
    }
    state.root.remove();
    state = null;
  }

  /**
   * @param {{
   *   host?: HTMLElement | null,
   *   settings?: Record<string, unknown>,
   *   presentation?: { asset?: string, poster?: string, isVideo?: boolean, hasAudio?: boolean, audioOwner?: string, audioTitle?: string, diagnostic?: Record<string, unknown> } | null,
   *   motionDisabled?: boolean
   * }} options Effect request.
   */
  function apply({ host, settings, presentation, motionDisabled = false } = {}) {
    if (namespace.matchPowerSaving?.isActive()) {
      clear();

      return;
    }
    const normalized = normalizeSettings(settings);
    const motionQuery = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
    const reducedMotion = motionQuery?.matches === true;
    const staticMode = motionDisabled || reducedMotion;
    const staticVideoPoster =
      presentation?.diagnostic?.media_type === 'video/mp4' &&
      presentation?.diagnostic?.selected === 'poster';
    const enabled = host instanceof HTMLElement && presentation?.asset;
    const key = enabled
      ? [
          presentation.asset,
          presentation.isVideo,
          staticMode,
          staticMode ? presentation.poster || presentation.asset : '',
        ].join('|')
      : '';

    if (
      !enabled ||
      (normalized.effect === 'none' &&
        !normalized.parallax &&
        !presentation.isVideo &&
        !staticVideoPoster)
    ) {
      clear();

      return;
    }
    const mediaState = state?.media?.getAttribute('data-fes-profile-background-media-state');
    const hostChanged =
      Boolean(state) &&
      (state.host !== host || ('parentElement' in state.root && state.root.parentElement !== host));

    const page = globalThis.location?.pathname;

    // After its own retries a failed element stays failed: the next page gets a fresh one.
    // A fullscreen host outlives the page, so the host alone does not show a page change.
    if (state?.key === key && !(mediaState === 'error' && (hostChanged || state.page !== page))) {
      const changed = JSON.stringify(state.settings) !== JSON.stringify(normalized);

      if (hostChanged) {
        host.append(state.root);
        state.host = host;
      }
      state.page = page;
      state.settings = normalized;
      state.rgb = hexToRgb(normalized.color);
      state.requestSettings = settings;
      state.presentation = presentation;
      state.requestMotionDisabled = motionDisabled;
      state.root.setAttribute(EFFECT_ATTRIBUTE, normalized.effect);
      state.root.setAttribute('data-fes-profile-background-parallax', String(normalized.parallax));
      state.root.style.setProperty('--fes-effect-color', normalized.color);
      state.root.style.setProperty('--fes-effect-intensity', String(normalized.intensity));
      if (!normalized.parallax) {
        state.root.style.setProperty('--fes-parallax-x', '0px');
        state.root.style.setProperty('--fes-parallax-y', '0px');
      }
      if (changed) {
        cancelAnimationFrame(state.frame);
        state.frame = 0;
        state.meteor = null;
        state.trailStars = [];
        buildBaseStars(state);
      }
      try {
        const video = state.media?.querySelector('video');

        mediaDiagnostics.get(video)?.update(presentation.diagnostic);
        // The same asset can belong to another owner (a shared library background).
        if (video) attachMusic(video, presentation);
        if (video) {
          video.poster = presentation.poster || '';
          state.media.style.backgroundImage = presentation.poster
            ? `url("${String(presentation.poster).replaceAll('"', '%22')}")`
            : '';
          // Re-attaching or reparenting a <video> pauses playback in browsers.
          if (!document.hidden && video.paused && !mediaRetries.get(video)?.pending()) {
            playMusicVideo(video, (error) => {
              mediaDiagnostics.get(video)?.rejected(error);
            });
          }
        } else if (state.media) {
          const image = staticMode ? presentation.poster || presentation.asset : presentation.asset;

          state.media.style.backgroundImage = `url("${String(image).replaceAll('"', '%22')}")`;
        }
      } catch {
        /* Updating observation context must not affect media reuse. */
      }
      // A reused element fires no new load events, while the page resets its media state
      // on an owner change: report the state the element already has.
      if (mediaState) {
        namespace.profileBackgroundFeature?.onMediaState?.(mediaState, presentation.asset);
      }
      resizeCanvas(state, changed || hostChanged);

      return;
    }
    clear();
    const root = document.createElement('div');
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');

    root.setAttribute(EFFECT_ATTRIBUTE, normalized.effect);
    root.setAttribute('data-fes-profile-background-parallax', String(normalized.parallax));
    root.style.setProperty('--fes-effect-color', normalized.color);
    root.style.setProperty('--fes-effect-intensity', String(normalized.intensity));
    root.classList.toggle('is-static', staticMode);

    const media = createMedia(root, presentation, staticMode);

    canvas.setAttribute('aria-hidden', 'true');
    root.append(canvas);
    host.append(root);

    const current = {
      host,
      page,
      root,
      canvas,
      context,
      media,
      settings: normalized,
      requestSettings: settings,
      presentation,
      requestMotionDisabled: motionDisabled,
      motionDisabled: staticMode,
      rgb: hexToRgb(normalized.color),
      baseStars: [],
      trailStars: [],
      meteor: null,
      nextMeteorAt: performance.now() + 8000 + Math.random() * 6000,
      ambientTimeMs: 0,
      lastDrawAt: 0,
      frame: 0,
      ratio: 1,
      lastTrailAt: 0,
      lastPointerX: -100,
      lastPointerY: -100,
      pointerInside: false,
      motionQuery,
      degraded: false,
      overBudgetDraws: 0,
      drawCount: 0,
      drawCpuTotalMs: 0,
      drawCpuMaxMs: 0,
      drawCpuSamples: [],
      key,
    };

    current.onPointerMove = (event) => handlePointerMove(current, event);
    current.onResize = () => resizeCanvas(current);
    current.onMotionPreferenceChange = () =>
      apply({
        host: current.host,
        settings: current.requestSettings,
        presentation: current.presentation,
        motionDisabled: current.requestMotionDisabled,
      });
    current.onVisibilityChange = () => {
      const video = current.media?.querySelector('video');

      if (document.hidden) {
        cancelAnimationFrame(current.frame);
        current.frame = 0;
        current.meteor = null;
        current.trailStars = [];
        video?.pause();
      } else {
        current.nextMeteorAt = performance.now() + 8000 + Math.random() * 6000;
        if (mediaRetries.get(video)?.pending()) mediaRetries.get(video).resume();
        else if (video)
          playMusicVideo(video, (error) => {
            mediaDiagnostics.get(video)?.rejected(error);
            if (state === current && error?.name !== 'AbortError') {
              current.media.setAttribute('data-fes-profile-background-media-state', 'error');
              namespace.profileBackgroundFeature?.onMediaState?.(
                'error',
                current.presentation.asset
              );
            }
          });
        resizeCanvas(current, true);
      }
    };
    state = current;
    globalThis.addEventListener('pointermove', current.onPointerMove, { passive: true });
    globalThis.addEventListener('resize', current.onResize, { passive: true });
    document.addEventListener('visibilitychange', current.onVisibilityChange);
    motionQuery?.addEventListener?.('change', current.onMotionPreferenceChange);
    resizeCanvas(current);
  }

  namespace.matchPowerSaving?.subscribe(() => {
    if (namespace.matchPowerSaving.isActive()) clear();
  });

  namespace.profileBackgroundEffects = {
    apply,
    clear,
    normalizeSettings,
    limits: Object.freeze({
      baseStars: MAX_BASE_STARS,
      trailStars: MAX_TRAIL_STARS,
      canvasPixels: MAX_CANVAS_PIXELS,
      drawBudgetMs: DRAW_BUDGET_MS,
    }),
    getDebugState: () => {
      if (!state) return null;
      const samples = [...state.drawCpuSamples].sort((left, right) => left - right);
      const p95 = samples[Math.max(0, Math.ceil(samples.length * 0.95) - 1)] || 0;

      return {
        effect: state.settings.effect,
        baseStars: state.baseStars.length,
        trailStars: state.trailStars.length,
        meteor: Boolean(state.meteor),
        motionDisabled: state.motionDisabled,
        canvasPixels: state.canvas.width * state.canvas.height,
        drawBudgetMs: DRAW_BUDGET_MS,
        degraded: state.degraded,
        drawCount: state.drawCount,
        drawCpuTotalMs: state.drawCpuTotalMs,
        drawCpuMaxMs: state.drawCpuMaxMs,
        drawCpuP95Ms: p95,
      };
    },
  };
})();
