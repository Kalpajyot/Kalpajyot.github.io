// Each storyboard is a small, keyboard-accessible sequence of illustrated scenes.
document.querySelectorAll('.storyboard').forEach(board => {
  const buttons = Array.from(board.querySelectorAll('.story-step'));
  const notes = buttons.map(button => document.getElementById(button.getAttribute('aria-controls')));
  const playButton = board.querySelector('.story-play');
  const journey = board.closest('.journey-card');
  let currentStep = 0;
  let timer;

  const selectStep = index => {
    currentStep = index;
    buttons.forEach((button, position) => {
      const selected = position === index;
      button.setAttribute('aria-pressed', String(selected));
      notes[position].classList.toggle('is-current', selected);
      notes[position].setAttribute('aria-hidden', String(!selected));
    });
  };

  const stopPlaying = () => {
    clearTimeout(timer);
    timer = undefined;
    if (playButton) {
      playButton.setAttribute('aria-pressed', 'false');
      playButton.textContent = '▶ Play journey';
      journey.removeAttribute('data-playing');
    }
  };

  buttons.forEach((button, index) => {
    button.addEventListener('click', () => {
      stopPlaying();
      selectStep(index);
    });
  });

  if (playButton) {
    const advance = () => {
      if (currentStep === buttons.length - 1) {
        stopPlaying();
        return;
      }
      selectStep(currentStep + 1);
      timer = setTimeout(advance, 2400);
    };

    playButton.addEventListener('click', () => {
      if (timer !== undefined) {
        stopPlaying();
        return;
      }
      selectStep(0);
      playButton.setAttribute('aria-pressed', 'true');
      playButton.textContent = '❚❚ Pause journey';
      journey.dataset.playing = '';
      timer = setTimeout(advance, 2400);
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopPlaying();
    });
  }

  selectStep(0);
  board.dataset.ready = '';
});

const bindingDemo = document.querySelector('.binding-demo');
const bindingTrigger = bindingDemo.querySelector('.binding-trigger');
const bindingStatus = bindingDemo.querySelector('.binding-status');

bindingTrigger.addEventListener('click', () => {
  if (bindingDemo.dataset.stage === 'waiting') return;
  bindingTrigger.setAttribute('aria-disabled', 'true');
  bindingDemo.dataset.stage = 'waiting';
  bindingStatus.textContent = 'Waiting for the effect…';

  setTimeout(() => {
    bindingDemo.dataset.stage = 'outcome';
    bindingStatus.textContent = 'There it is! How much time seemed to pass?';
    bindingTrigger.removeAttribute('aria-disabled');
  }, 550);
});

const explorer = document.querySelector('#objectives');
const panelContainer = explorer.querySelector('.objective-panels');
const objectivePanels = Array.from(panelContainer.querySelectorAll('.objective-panel'));
const objectiveById = new Map(objectivePanels.map(panel => [panel.id, panel]));
const objectiveLinks = explorer.querySelectorAll('.objective-nav .objective-link');
let activeObjective;

function showObjective(id, moveFocus = false) {
  const panel = objectiveById.get(id);
  if (!panel) return;

  if (id !== activeObjective) {
    objectivePanels.forEach(item => {
      item.hidden = item !== panel;
      item.classList.toggle('is-entering', item === panel && Boolean(activeObjective));
    });
    objectiveLinks.forEach(link => {
      if (link.hash === `#${id}`) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
    activeObjective = id;
  }

  if (moveFocus) {
    panel.querySelector('h3').focus({ preventScroll: true });
    // On narrow screens the selected panel sits below the objective list.
    // Scroll it into view on desktop too if the visitor is reading further down.
    const bounds = panel.getBoundingClientRect();
    if (window.matchMedia('(max-width: 900px)').matches || bounds.top < 100 || bounds.top > window.innerHeight - 120) {
      panel.scrollIntoView({ block: 'start' });
    }
  }
}

function objectiveFromHash() {
  const id = window.location.hash.slice(1);
  return objectiveById.has(id) ? id : objectivePanels[0].id;
}

showObjective(objectiveFromHash());
panelContainer.dataset.ready = '';

if (objectiveById.has(window.location.hash.slice(1))) {
  requestAnimationFrame(() => objectiveById.get(activeObjective).scrollIntoView({ block: 'start', behavior: 'instant' }));
}

explorer.addEventListener('click', event => {
  const link = event.target.closest('[data-objective-link]');
  if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

  const id = link.hash.slice(1);
  if (!objectiveById.has(id)) return;

  event.preventDefault();
  if (window.location.hash !== link.hash) history.pushState(null, '', link.hash);
  showObjective(id, true);
});

window.addEventListener('hashchange', () => {
  const id = window.location.hash.slice(1);
  if (objectiveById.has(id)) showObjective(id, true);
  else if (!id) showObjective(objectivePanels[0].id);
});
