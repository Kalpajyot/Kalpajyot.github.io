// A deliberately simple evidence accumulator with a commitment threshold.
const decision = document.getElementById('decision-demo');
const clueButtons = decision.querySelectorAll('[data-clue]');
const decisionMarker = decision.querySelector('.decision-marker');
const decisionStatus = decision.querySelector('.lab-status');
const threshold = 4;
let evidence = 0;

function updateDecision() {
  const committed = Math.abs(evidence) === threshold;
  decisionMarker.style.setProperty('--balance', `${50 + evidence / threshold * 46}%`);
  clueButtons.forEach(button => button.setAttribute('aria-disabled', String(committed)));
  if (committed) decisionStatus.textContent = `Decision reached: ${evidence < 0 ? 'left' : 'right'}. Reset to try another sequence.`;
  else if (evidence === 0) decisionStatus.textContent = 'The evidence is balanced. Add a clue to continue.';
  else decisionStatus.textContent = `${Math.abs(evidence)} of ${threshold} evidence steps toward ${evidence < 0 ? 'left' : 'right'}. Add another clue.`;
}

clueButtons.forEach(button => button.addEventListener('click', () => {
  if (Math.abs(evidence) === threshold) return;
  evidence += Number(button.dataset.clue);
  updateDecision();
}));
decision.querySelector('.lab-reset').addEventListener('click', () => {
  evidence = 0;
  updateDecision();
});

// Move a cartoon hand to the currently selected goal, including after a change.
const control = document.getElementById('control-demo');
const reachStage = control.querySelector('.reach-stage');
const reachStatus = control.querySelector('.lab-status');
const reachButton = control.querySelector('.reach-start-button');
let goalY = 30;
let reachStarted = false;
let reachTimer;

function reachTarget(message) {
  clearTimeout(reachTimer);
  reachStage.style.setProperty('--hand-x', '82%');
  reachStage.style.setProperty('--hand-y', `${goalY}%`);
  reachStatus.textContent = message;
  const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1100;
  reachTimer = setTimeout(() => { reachStatus.textContent = 'Target reached. Shift the target to see another correction.'; }, duration);
}

reachButton.addEventListener('click', () => {
  reachStarted = true;
  reachButton.disabled = true;
  reachTarget('The hand is moving toward the goal…');
});
control.querySelector('.reach-shift-button').addEventListener('click', () => {
  goalY = goalY === 30 ? 72 : 30;
  reachStage.style.setProperty('--goal-y', `${goalY}%`);
  if (reachStarted) reachTarget('The target has shifted. The hand adjusts its path…');
  else reachStatus.textContent = 'The target has shifted. Start your reach when ready.';
});
control.querySelector('.lab-reset').addEventListener('click', () => {
  clearTimeout(reachTimer);
  goalY = 30;
  reachStarted = false;
  reachButton.disabled = false;
  reachStage.dataset.resetting = '';
  reachStage.removeAttribute('style');
  // Apply the reset position immediately before restoring the transition.
  reachStage.getBoundingClientRect();
  delete reachStage.dataset.resetting;
  reachStatus.textContent = 'Ready to reach the target.';
});

// Synthetic, unitless features and a nearest-pattern classifier for illustration.
const decoding = document.getElementById('decoding-demo');
const chart = decoding.querySelector('.signal-chart');
const patternButtons = decoding.querySelectorAll('[data-pattern]');
const noiseSlider = decoding.querySelector('.noise-slider');
const noiseValue = decoding.querySelector('.noise-value');
const decodingStatus = decoding.querySelector('.lab-status');
const patterns = {
  rest: [20, 22, 17, 20, 24, 18, 22, 19],
  prepare: [20, 27, 32, 40, 51, 57, 64, 69],
  move: [22, 30, 49, 83, 96, 82, 69, 48]
};
const noiseShape = [12, -34, 45, -35, -48, 40, -44, 38];
const names = { rest: 'Rest-like', prepare: 'Preparation-like', move: 'Movement-like' };
let pattern = 'rest';
const bars = patterns.rest.map(() => {
  const bar = document.createElement('span');
  bar.className = 'signal-bar';
  bar.setAttribute('aria-hidden', 'true');
  chart.append(bar);
  return bar;
});

function updateDecoding() {
  const noise = Number(noiseSlider.value);
  const features = patterns[pattern].map((value, index) => Math.max(0, Math.min(100, value + noiseShape[index] * noise / 100)));
  bars.forEach((bar, index) => bar.style.setProperty('--value', `${features[index]}%`));
  const distances = Object.entries(patterns).map(([name, template]) => [name, template.reduce((sum, value, index) => sum + (value - features[index]) ** 2, 0)]);
  distances.sort((a, b) => a[1] - b[1]);
  const predicted = distances[0][0];
  noiseValue.value = `${noise}%`;
  chart.setAttribute('aria-label', `Synthetic features: ${features.map(value => Math.round(value)).join(', ')}`);
  decodingStatus.textContent = `Toy prediction: ${names[predicted]}${predicted === pattern ? '. The current pattern matches the selected class.' : '. Noise has changed the model’s classification.'}`;
  patternButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.pattern === pattern)));
}

patternButtons.forEach(button => button.addEventListener('click', () => { pattern = button.dataset.pattern; updateDecoding(); }));
noiseSlider.addEventListener('input', updateDecoding);
decoding.querySelector('.lab-reset').addEventListener('click', () => { pattern = 'rest'; noiseSlider.value = '0'; updateDecoding(); });
updateDecoding();

// Animated drift diffusion model: noisy evidence ramps toward one of two thresholds.
const ddm = document.getElementById('ddm-demo');
if (ddm) {
  const canvas = ddm.querySelector('.ddm-canvas');
  const g = canvas.getContext('2d');
  const response = ddm.querySelector('.ddm-response');
  const status = ddm.querySelector('.ddm-status');
  const playButton = ddm.querySelector('.ddm-play');
  const stepButton = ddm.querySelector('.ddm-step');
  const sliders = { v: ddm.querySelector('.ddm-drift'), a: ddm.querySelector('.ddm-bound'), s: ddm.querySelector('.ddm-noise') };
  const defaults = { v: '1.5', a: '1', s: '1' };
  const stat = { n: ddm.querySelector('.ddm-n'), right: ddm.querySelector('.ddm-right'), rt: ddm.querySelector('.ddm-rt') };
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const T_MAX = 2;      // seconds shown on the time axis
  const Y_MAX = 1.75;     // evidence range shown
  const DT = 0.001;       // simulation step (s)
  const SPEED = 0.5;      // simulated seconds per real second
  const HOLD = 0.9;       // pause after a decision (real seconds)
  const BIN = 0.1;        // histogram bin width (s)
  const MAX_GHOSTS = 18;

  let params = { v: 1.5, a: 1, s: 1 };
  let trial = null;
  let ghosts = [];
  let results = [];
  let playing = !reducedMotion.matches;
  let visible = false;
  let stepping = false;
  let holdLeft = 0;
  let frame = 0;
  let lastTime = 0;
  let size = { w: 0, h: 0 };
  let colors = {};

  const gauss = () => {
    let u = 0;
    while (u === 0) u = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random());
  };

  const readColors = () => {
    const css = getComputedStyle(ddm);
    const get = name => css.getPropertyValue(name).trim();
    colors = { right: get('--teal-ink'), left: get('--coral-ink'), text: get('--text'), muted: get('--muted'), line: get('--line'), gold: get('--gold'), paper: get('--comic-paper') };
  };

  const layout = () => {
    const w = size.w;
    const h = size.h;
    const band = Math.max(34, h * 0.14);
    const left = 40;
    const right = w - 14;
    const top = band + 8;
    const bottom = h - band - 26;
    return {
      w, h, band, left, right, top, bottom,
      x: t => left + (t / T_MAX) * (right - left),
      y: e => (top + bottom) / 2 - (e / Y_MAX) * (bottom - top) / 2
    };
  };

  const newTrial = () => {
    trial = { x: 0, t: 0, pts: [[0, 0]], done: false, choice: null };
    response.classList.remove('is-visible');
  };

  const finishTrial = choice => {
    trial.done = true;
    trial.choice = choice;
    results.push({ t: trial.t, choice });
    ghosts.push({ pts: trial.pts, choice });
    if (ghosts.length > MAX_GHOSTS) ghosts.shift();
    holdLeft = HOLD;

    const ms = Math.round(trial.t * 1000);
    if (choice) {
      response.textContent = `${choice === 'right' ? 'Move right ➡️' : '⬅️ Move left'} · ${ms} ms`;
      response.dataset.choice = choice;
      response.classList.add('is-visible');
    }
    const n = results.length;
    const decided = results.filter(r => r.choice);
    const rights = decided.filter(r => r.choice === 'right').length;
    stat.n.textContent = String(n);
    stat.right.textContent = decided.length ? `${Math.round(rights / decided.length * 100)}%` : '–';
    stat.rt.textContent = decided.length ? `${Math.round(decided.reduce((sum, r) => sum + r.t, 0) / decided.length * 1000)} ms` : '–';
    status.textContent = choice === 'right'
      ? `Trial ${n}: evidence ramped up to the right threshold after ${ms} ms, so a rightward movement is triggered.`
      : choice === 'left'
        ? `Trial ${n}: noise pushed the evidence down to the left threshold after ${ms} ms, an error despite the rightward drift.`
        : `Trial ${n}: no threshold was reached within ${T_MAX} s, so no movement was made.`;
    canvas.setAttribute('aria-label', `Drift diffusion model after ${n} trials: ${stat.right.textContent} right choices, mean decision time ${stat.rt.textContent}.`);
  };

  const advance = seconds => {
    const steps = Math.round(seconds / DT);
    const { v, a, s } = params;
    const k = s * Math.sqrt(DT);
    for (let i = 0; i < steps && !trial.done; i += 1) {
      trial.x += v * DT + k * gauss();
      trial.t += DT;
      if (Math.round(trial.t * 1000) % 4 === 0) trial.pts.push([trial.t, trial.x]);
      if (trial.x >= a || trial.x <= -a) {
        trial.x = Math.max(-a, Math.min(a, trial.x));
        trial.pts.push([trial.t, trial.x]);
        finishTrial(trial.x > 0 ? 'right' : 'left');
      } else if (trial.t >= T_MAX) {
        trial.pts.push([trial.t, trial.x]);
        finishTrial(null);
      }
    }
  };

  const path = (L, pts) => {
    g.beginPath();
    pts.forEach(([t, e], i) => (i ? g.lineTo(L.x(t), L.y(e)) : g.moveTo(L.x(t), L.y(e))));
  };

  const draw = () => {
    if (!size.w) return;
    const L = layout();
    const { a, v } = params;
    g.clearRect(0, 0, L.w, L.h);
    g.font = '600 11px "DM Sans", Arial, sans-serif';
    g.textBaseline = 'middle';

    // Decision-time histograms: right choices above, left choices below.
    const bins = Math.round(T_MAX / BIN);
    const up = new Array(bins).fill(0);
    const down = new Array(bins).fill(0);
    results.forEach(r => {
      if (!r.choice) return;
      const b = Math.min(bins - 1, Math.floor(r.t / BIN));
      (r.choice === 'right' ? up : down)[b] += 1;
    });
    const peak = Math.max(4, ...up, ...down);
    const binW = L.x(BIN) - L.x(0);
    const yUp = L.y(a);
    const yDown = L.y(-a);
    g.globalAlpha = 0.5;
    up.forEach((c, i) => {
      if (!c) return;
      const hgt = (c / peak) * (yUp - 6);
      g.fillStyle = colors.right;
      g.fillRect(L.x(i * BIN) + 1, yUp - hgt, binW - 2, hgt);
    });
    down.forEach((c, i) => {
      if (!c) return;
      const hgt = (c / peak) * (L.h - 26 - yDown - 6);
      g.fillStyle = colors.left;
      g.fillRect(L.x(i * BIN) + 1, yDown, binW - 2, hgt);
    });
    g.globalAlpha = 1;

    // Time axis.
    g.fillStyle = colors.muted;
    g.textAlign = 'center';
    for (let t = 0; t <= T_MAX + 1e-9; t += 0.5) g.fillText(`${t.toFixed(1)} s`, L.x(t), L.h - 11);

    // Start line and evidence axis label.
    g.strokeStyle = colors.line;
    g.lineWidth = 1;
    g.setLineDash([4, 5]);
    g.beginPath(); g.moveTo(L.left, L.y(0)); g.lineTo(L.right, L.y(0)); g.stroke();
    g.setLineDash([]);
    g.save();
    g.translate(13, L.y(0));
    g.rotate(-Math.PI / 2);
    g.textAlign = 'center';
    g.fillStyle = colors.muted;
    g.fillText('Accumulated evidence', 0, 0);
    g.restore();

    // Thresholds.
    [[a, colors.right, 'Right threshold', -9], [-a, colors.left, 'Left threshold', 9]].forEach(([e, c, label, dy]) => {
      g.strokeStyle = c;
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(L.left, L.y(e)); g.lineTo(L.right, L.y(e)); g.stroke();
      g.fillStyle = c;
      g.textAlign = 'right';
      g.fillText(label, L.right - 2, L.y(e) + dy);
    });

    // Earlier trials as faint traces.
    g.lineWidth = 1.2;
    ghosts.forEach(gh => {
      g.globalAlpha = 0.22;
      g.strokeStyle = gh.choice === 'right' ? colors.right : gh.choice === 'left' ? colors.left : colors.muted;
      path(L, gh.pts);
      g.stroke();
    });
    g.globalAlpha = 1;

    // Average ramp: the drift alone, without noise.
    const tHit = v > 0 ? Math.min(T_MAX, a / v) : T_MAX;
    g.strokeStyle = colors.gold;
    g.lineWidth = 2.5;
    g.setLineDash([7, 6]);
    g.beginPath(); g.moveTo(L.x(0), L.y(0)); g.lineTo(L.x(tHit), L.y(v * tHit)); g.stroke();
    g.setLineDash([]);

    // Current trial.
    if (trial) {
      const c = trial.choice === 'right' ? colors.right : trial.choice === 'left' ? colors.left : colors.text;
      g.strokeStyle = c;
      g.lineWidth = 2.4;
      g.lineJoin = 'round';
      path(L, trial.pts.concat([[trial.t, trial.x]]));
      g.stroke();
      const hx = L.x(trial.t);
      const hy = L.y(trial.x);
      if (trial.done && trial.choice) {
        g.strokeStyle = c;
        g.lineWidth = 1;
        g.setLineDash([3, 4]);
        g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx, L.h - 22); g.stroke();
        g.setLineDash([]);
        g.fillStyle = c;
        g.beginPath(); g.arc(hx, hy, 9, 0, Math.PI * 2); g.globalAlpha = 0.25; g.fill(); g.globalAlpha = 1;
      }
      g.fillStyle = colors.gold;
      g.strokeStyle = colors.text;
      g.lineWidth = 1.5;
      g.beginPath(); g.arc(hx, hy, 5, 0, Math.PI * 2); g.fill(); g.stroke();
    }

    // Starting point.
    g.fillStyle = colors.text;
    g.beginPath(); g.arc(L.x(0), L.y(0), 3.5, 0, Math.PI * 2); g.fill();
  };

  const running = () => visible && !document.hidden && (playing || stepping);

  const tick = now => {
    frame = 0;
    const elapsed = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (holdLeft > 0) {
      holdLeft -= elapsed;
      if (holdLeft <= 0) {
        if (playing) newTrial();
        else stepping = false;
      }
    } else if (trial && !trial.done) {
      advance(reducedMotion.matches ? T_MAX : elapsed * SPEED);
    } else if (playing) {
      newTrial();
    }
    draw();
    if (running()) frame = requestAnimationFrame(tick);
  };

  const kick = () => {
    if (!frame && running()) {
      lastTime = performance.now();
      frame = requestAnimationFrame(tick);
    }
  };

  const setPlaying = on => {
    playing = on;
    playButton.textContent = on ? 'Pause' : 'Play';
    playButton.setAttribute('aria-pressed', String(on));
    status.setAttribute('aria-live', on ? 'off' : 'polite');
    kick();
  };

  const resetRun = () => {
    stepping = false;
    results = [];
    ghosts = [];
    holdLeft = 0;
    stat.n.textContent = '0';
    stat.right.textContent = '–';
    stat.rt.textContent = '–';
    newTrial();
    draw();
    kick();
  };

  const readParams = () => {
    params = { v: Number(sliders.v.value), a: Number(sliders.a.value), s: Number(sliders.s.value) };
    sliders.v.nextElementSibling.value = params.v.toFixed(1);
    sliders.a.nextElementSibling.value = params.a.toFixed(2);
    sliders.s.nextElementSibling.value = params.s.toFixed(1);
  };

  Object.values(sliders).forEach(slider => slider.addEventListener('input', () => {
    readParams();
    status.textContent = 'Parameters changed. The decision-time distribution starts again from zero.';
    resetRun();
  }));
  playButton.addEventListener('click', () => setPlaying(!playing));
  stepButton.addEventListener('click', () => {
    setPlaying(false);
    holdLeft = 0;
    stepping = true;
    newTrial();
    kick();
  });
  ddm.querySelector('.lab-reset').addEventListener('click', () => {
    Object.entries(defaults).forEach(([key, value]) => { sliders[key].value = value; });
    readParams();
    status.textContent = 'Evidence starts at zero and drifts toward the right threshold, with random noise added every millisecond.';
    resetRun();
    setPlaying(!reducedMotion.matches);
  });

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    const dpr = window.devicePixelRatio || 1;
    size = { w: rect.width, h: rect.height };
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    readColors();
    draw();
  };

  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(entries => {
    visible = entries.some(entry => entry.isIntersecting);
    if (visible) kick();
  }).observe(canvas);
  document.addEventListener('visibilitychange', kick);
  new MutationObserver(() => { readColors(); draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  readParams();
  setPlaying(playing);
  newTrial();
}
