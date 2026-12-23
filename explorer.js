const explorer = document.querySelector('[data-explorer]');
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
  if (window.location.hash !== link.hash) {
    showObjective(id);
    window.location.hash = link.hash;
  } else {
    showObjective(id, true);
  }
});

window.addEventListener('hashchange', () => {
  const id = window.location.hash.slice(1);
  if (objectiveById.has(id)) showObjective(id, true);
  else if (!id) showObjective(objectivePanels[0].id);
});
