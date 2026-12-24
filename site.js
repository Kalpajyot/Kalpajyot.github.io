const root = document.documentElement;
const themeToggle = document.querySelector('.theme-toggle');

if (themeToggle) {
  const updateThemeButton = () => {
    const isDark = root.dataset.theme === 'dark';
    themeToggle.textContent = isDark ? 'Light mode' : 'Dark mode';
    themeToggle.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
  };

  const syncTheme = () => {
    try {
      root.dataset.theme = localStorage.getItem('theme') === 'dark' ? 'dark' : 'light';
    } catch {
      // Keep the current theme when browser storage is unavailable.
    }
    updateThemeButton();
  };

  updateThemeButton();
  window.addEventListener('pageshow', syncTheme);
  window.addEventListener('storage', event => {
    if (event.key === 'theme' || event.key === null) syncTheme();
  });
  themeToggle.addEventListener('click', () => {
    const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = theme;
    try {
      localStorage.setItem('theme', theme);
    } catch {
      // Theme switching still works when browser storage is unavailable.
    }
    updateThemeButton();
  });
}

const menuToggle = document.querySelector('.menu-toggle');
const navLinks = document.querySelector('.nav-links');

if (menuToggle && navLinks) {
  const page = window.location.pathname.split('/').pop() || 'index.html';
  const links = navLinks.querySelectorAll('a');
  const brand = document.querySelector('.brand');
  const navigation = menuToggle.closest('nav');

  const updateCurrentLink = () => {
    const activePage = page === 'research.html' && window.location.hash === '#resources'
      ? 'research.html#resources'
      : page;

    for (const link of [brand, ...links]) {
      if (link.getAttribute('href') === activePage) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    }
  };

  const setMenuOpen = (open) => {
    navLinks.classList.toggle('open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
  };

  updateCurrentLink();
  window.addEventListener('hashchange', updateCurrentLink);
  menuToggle.addEventListener('click', () => setMenuOpen(!navLinks.classList.contains('open')));
  links.forEach(link => link.addEventListener('click', () => setMenuOpen(false)));

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && navLinks.classList.contains('open')) {
      setMenuOpen(false);
      menuToggle.focus();
    }
  });

  document.addEventListener('pointerdown', event => {
    if (navLinks.classList.contains('open') && !navigation.contains(event.target)) {
      setMenuOpen(false);
    }
  });

  window.matchMedia('(min-width: 901px)').addEventListener('change', event => {
    if (event.matches) setMenuOpen(false);
  });
}

// Ambient sound: a soft generated pad, off by default and only started by the visitor.
const soundToggle = document.querySelector('.sound-toggle');
const AudioCtx = window.AudioContext || window.webkitAudioContext;

if (soundToggle && AudioCtx) {
  const MASTER_LEVEL = 0.07;
  const CHORDS = [
    [45, 52, 57, 60, 64], // A minor
    [41, 48, 55, 57, 64], // F major 7
    [43, 50, 55, 59, 62], // G major
    [40, 47, 55, 59, 64]  // E minor 7
  ];
  const CHIME_NOTES = [69, 72, 74, 76, 79, 81];
  const midiToHz = note => 440 * 2 ** ((note - 69) / 12);

  let ctx = null;
  let master = null;
  let pad = null;
  let reverbSend = null;
  let voices = [];
  let chordTimer = 0;
  let chimeTimer = 0;
  let chordIndex = 0;
  let wanted = false;

  const readPreference = () => {
    try { return localStorage.getItem('ambientSound') === 'on'; } catch { return false; }
  };
  const savePreference = on => {
    try { localStorage.setItem('ambientSound', on ? 'on' : 'off'); } catch { /* storage unavailable */ }
  };

  const makeImpulse = (seconds, decay) => {
    const length = Math.floor(ctx.sampleRate * seconds);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let channel = 0; channel < 2; channel += 1) {
      const data = impulse.getChannelData(channel);
      for (let i = 0; i < length; i += 1) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** decay;
      }
    }
    return impulse;
  };

  const build = () => {
    ctx = new AudioCtx();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    const reverb = ctx.createConvolver();
    reverb.buffer = makeImpulse(4.5, 2.6);
    const wet = ctx.createGain();
    wet.gain.value = 0.55;
    reverb.connect(wet).connect(master);
    reverbSend = reverb;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 850;
    filter.Q.value = 0.4;
    const sweep = ctx.createOscillator();
    const sweepDepth = ctx.createGain();
    sweep.frequency.value = 0.04;
    sweepDepth.gain.value = 320;
    sweep.connect(sweepDepth).connect(filter.frequency);
    sweep.start();

    pad = ctx.createGain();
    pad.gain.value = 1;
    pad.connect(filter);
    filter.connect(master);
    filter.connect(reverb);

    voices = CHORDS[0].map((note, i) => {
      const gain = ctx.createGain();
      gain.gain.value = 0.05;
      const swell = ctx.createOscillator();
      const swellDepth = ctx.createGain();
      swell.frequency.value = 0.05 + i * 0.017;
      swellDepth.gain.value = 0.025;
      swell.connect(swellDepth).connect(gain.gain);
      swell.start();
      gain.connect(pad);

      const oscillators = [[-5, 'sine'], [5, 'triangle']].map(([cents, type]) => {
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.value = midiToHz(note);
        osc.detune.value = cents;
        osc.connect(gain);
        osc.start();
        return osc;
      });
      return oscillators;
    });
  };

  const nextChord = () => {
    chordIndex = (chordIndex + 1) % CHORDS.length;
    const now = ctx.currentTime;
    CHORDS[chordIndex].forEach((note, i) => {
      voices[i].forEach(osc => osc.frequency.setTargetAtTime(midiToHz(note), now, 2.2));
    });
  };

  const chime = () => {
    const now = ctx.currentTime;
    const note = CHIME_NOTES[Math.floor(Math.random() * CHIME_NOTES.length)];
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = midiToHz(note);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 4);
    osc.connect(gain);
    gain.connect(reverbSend);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + 4.1);
  };

  const scheduleChime = () => {
    chimeTimer = window.setTimeout(() => {
      if (ctx && ctx.state === 'running') chime();
      scheduleChime();
    }, 5000 + Math.random() * 7000);
  };

  const stopTimers = () => {
    window.clearInterval(chordTimer);
    window.clearTimeout(chimeTimer);
  };

  const updateButton = () => {
    const playing = Boolean(ctx) && ctx.state === 'running' && wanted;
    const pending = wanted && !playing;
    soundToggle.setAttribute('aria-pressed', String(wanted));
    soundToggle.textContent = playing ? 'Sound on' : pending ? 'Resume sound' : 'Sound off';
    soundToggle.setAttribute('aria-label', playing ? 'Turn ambient sound off' : 'Play ambient sound');
    soundToggle.title = pending ? 'Ambient sound resumes on your next click or key press' : '';
  };

  const fadeTo = (level, seconds) => {
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(level, now + seconds);
  };

  const start = async () => {
    if (!ctx) build();
    try { await ctx.resume(); } catch { /* blocked until a user gesture */ }
    if (ctx.state !== 'running' || !wanted || document.hidden) { updateButton(); return; }
    fadeTo(MASTER_LEVEL, 3);
    stopTimers();
    chordTimer = window.setInterval(nextChord, 18000);
    scheduleChime();
    updateButton();
  };

  const stop = (seconds = 1.2) => {
    stopTimers();
    if (ctx && ctx.state === 'running') {
      fadeTo(0, seconds);
      const context = ctx;
      window.setTimeout(() => {
        if (context.state === 'running' && (!wanted || document.hidden)) context.suspend().then(updateButton);
      }, seconds * 1000 + 100);
    }
    updateButton();
  };

  const resumeOnGesture = event => {
    if (event.target.closest && event.target.closest('.sound-toggle')) return;
    if (wanted && (!ctx || ctx.state !== 'running')) start();
  };

  soundToggle.hidden = false;
  soundToggle.addEventListener('click', () => {
    const playing = Boolean(ctx) && ctx.state === 'running' && wanted;
    wanted = !playing;
    savePreference(wanted);
    if (wanted) start(); else stop();
  });
  document.addEventListener('pointerdown', resumeOnGesture, true);
  document.addEventListener('keydown', resumeOnGesture, true);
  document.addEventListener('visibilitychange', () => {
    if (!wanted) return;
    if (document.hidden) stop(0.4); else start();
  });
  window.addEventListener('pagehide', () => { if (ctx && ctx.state === 'running') stop(0.2); });
  window.addEventListener('pageshow', event => {
    if (event.persisted) { wanted = readPreference(); if (wanted) start(); else updateButton(); }
  });
  window.addEventListener('storage', event => {
    if (event.key === 'ambientSound' && event.newValue !== 'on' && wanted) { wanted = false; stop(); }
  });

  wanted = readPreference();
  updateButton();
  if (wanted) start();
}
