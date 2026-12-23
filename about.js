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
