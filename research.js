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
