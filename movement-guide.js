const svgNamespace = 'http://www.w3.org/2000/svg';
const chapters = JSON.parse(document.getElementById('chapter-data').textContent);
const depthContent = JSON.parse(document.getElementById('depth-data').textContent);
const chapterByNumber = new Map(chapters.map(chapter => [chapter.number, chapter]));
const breadcrumbs = document.getElementById('breadcrumbs');
const overview = document.getElementById('overview');
const reader = document.getElementById('reader');
const viewer = document.getElementById('overview-viewer');
const diagram = viewer.querySelector('svg');
const zoomOut = document.getElementById('zoom-out');
const zoomIn = document.getElementById('zoom-in');
const zoomLabel = document.getElementById('zoom-level');
const zoomLevels = [1, 1.25, 1.5, 2, 3, 4, 6];
let zoomIndex = 0;
let chartObserver;
let redrawChart;
let readerPlayback;
let overviewPlayback;

const overviewCards = [
  { number: 30, x: 520, y: 203, elements: 3 },
  { number: 31, x: 700, y: 858, elements: 3 },
  { number: 32, x: 115, y: 398, elements: 4 },
  { number: 33, x: 115, y: 543, elements: 4 },
  { number: 34, x: 741, y: 389, elements: 4 },
  { number: 34, x: 745, y: 508, elements: 6, label: 'Movement Preparation' },
  { number: 35, x: 546, y: 516, elements: 7 },
  { number: 36, x: 1196, y: 516, elements: 7 },
  { number: 37, x: 1435, y: 543, elements: 4 },
  { number: 38, x: 1435, y: 398, elements: 4 },
  { number: 39, x: 128, y: 938, elements: 3 }
];

function escapeHtml(value) {
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value).replace(/[&<>"']/g, character => entities[character]);
}

function svgElement(name, attributes) {
  const element = document.createElementNS(svgNamespace, name);
  for (const [key, value] of Object.entries(attributes)) {
    element.setAttribute(key, value);
  }
  return element;
}

// Play, pause, or step through an existing conceptual pathway. The playback
// clock is illustrative; it does not represent physiological conduction times.
function playbackMarkup(title) {
  return `<section class="playback-box" aria-label="${escapeHtml(title)}">
    <div class="playback-heading">
      <h2 class="playback-title">${escapeHtml(title)}</h2>
      <div class="playback-controls">
        <button class="playback-previous" type="button" aria-label="Previous stage">←</button>
        <button class="playback-play" type="button" aria-pressed="false">▶ Play</button>
        <button class="playback-next" type="button" aria-label="Next stage">→</button>
        <output class="playback-position" aria-label="Current stage"></output>
      </div>
    </div>
    <div class="playback-track" aria-hidden="true"><span class="playback-progress"></span></div>
    <p class="playback-status" role="status"></p>
  </section>`;
}

function createPlayback(scope, stages, renderStage, stopMotion = () => {}, duration = 2600) {
  const controls = scope.querySelector('.playback-box');
  const previous = controls.querySelector('.playback-previous');
  const next = controls.querySelector('.playback-next');
  const play = controls.querySelector('.playback-play');
  const position = controls.querySelector('.playback-position');
  const progress = controls.querySelector('.playback-progress');
  const status = controls.querySelector('.playback-status');
  const selectors = scope.querySelectorAll('[data-playback-step]');
  let index = 0;
  let timer;

  function show(stageIndex, animate = true) {
    index = stageIndex;
    const stage = stages[index];
    previous.disabled = index === 0;
    next.disabled = index === stages.length - 1;
    position.value = `${index + 1} / ${stages.length}`;
    progress.style.width = `${(index + 1) / stages.length * 100}%`;
    status.textContent = stage.detail ? `${stage.label} — ${stage.detail}` : stage.label;
    selectors.forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.playbackStep) === index)));
    renderStage(stage, index, animate);
  }

  function pause() {
    clearTimeout(timer);
    timer = undefined;
    play.textContent = '▶ Play';
    play.setAttribute('aria-pressed', 'false');
    stopMotion();
  }

  function advance() {
    if (index === stages.length - 1) {
      pause();
      return;
    }
    show(index + 1);
    timer = setTimeout(advance, duration);
  }

  function select(stageIndex) {
    if (stageIndex < 0 || stageIndex >= stages.length) return;
    pause();
    show(stageIndex);
  }

  previous.addEventListener('click', () => select(index - 1));
  next.addEventListener('click', () => select(index + 1));
  selectors.forEach(button => button.addEventListener('click', () => select(Number(button.dataset.playbackStep))));
  play.addEventListener('click', () => {
    if (timer !== undefined) {
      pause();
      return;
    }
    show(index === stages.length - 1 ? 0 : index);
    play.textContent = '❚❚ Pause';
    play.setAttribute('aria-pressed', 'true');
    timer = setTimeout(advance, duration);
  });

  show(0, false);
  return { pause, refresh: () => renderStage(stages[index], index, false) };
}

function createSignalAnimator(svg, radius) {
  const layer = svgElement('g', { class: 'signal-pulses', 'aria-hidden': 'true' });
  svg.append(layer);
  let frame;

  function stop() {
    cancelAnimationFrame(frame);
    layer.replaceChildren();
  }

  function highlight(paths, animate) {
    stop();
    svg.querySelectorAll('.signal-edge-active').forEach(path => path.classList.remove('signal-edge-active'));
    paths.forEach(path => path.classList.add('signal-edge-active'));
    if (!animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const pulses = paths.map(path => {
      const dot = svgElement('circle', { r: radius, class: 'signal-pulse' });
      layer.append(dot);
      return { path, length: path.getTotalLength(), dot };
    });
    if (!pulses.length) return;

    let start;
    const draw = now => {
      if (start === undefined) start = now;
      const progress = Math.min((now - start) / 1500, 1);
      pulses.forEach(({ path, length, dot }) => {
        const point = path.getPointAtLength(length * progress);
        dot.setAttribute('cx', point.x);
        dot.setAttribute('cy', point.y);
      });
      if (progress < 1) frame = requestAnimationFrame(draw);
      else layer.replaceChildren();
    };
    frame = requestAnimationFrame(draw);
  }

  return { highlight, stop };
}

function markActiveNodes(container, nodes) {
  container.querySelectorAll('.signal-node-active').forEach(node => node.classList.remove('signal-node-active'));
  nodes.forEach(node => node.classList.add('signal-node-active'));
}

const movementStages = [
  { id: 'goal', icon: '💡', label: 'Intention & goal', detail: 'A desired action gives the sensorimotor system a goal to organize.' },
  { id: 'prepare', icon: '🧠', label: 'Motor preparation', detail: 'Cortical and modulatory circuits contribute to selecting and preparing an action.' },
  { id: 'drive', icon: '⚡', label: 'Neural drive', detail: 'Descending signals interact with spinal or brainstem circuits and motor neurons.' },
  { id: 'execute', icon: '💪', label: 'Muscle action', detail: 'Motor unit activity produces force and contributes to movement execution.' },
  { id: 'feedback', icon: '🔄', label: 'Feedback', detail: 'Sensory consequences inform correction, coordination and adaptation.' }
];

function setupOverviewPlayback() {
  const scope = document.getElementById('pathway');
  scope.querySelector('#overview-playback-controls').innerHTML = playbackMarkup('Animate a movement pathway');
  scope.querySelector('#overview-stages').innerHTML = movementStages.map((stage, index) =>
    `<button class="overview-stage" type="button" data-playback-step="${index}"><span class="stage-icon" aria-hidden="true">${stage.icon}</span><span>${escapeHtml(stage.label)}</span></button>`
  ).join('');
  const signals = createSignalAnimator(diagram, 9);
  scope.hidden = false;

  overviewPlayback = createPlayback(scope, movementStages, (stage, index, animate) => {
    const nodes = diagram.querySelectorAll(`[data-overview-node="${stage.id}"]`);
    markActiveNodes(diagram, nodes);
    signals.highlight(Array.from(diagram.querySelectorAll(`[data-overview-edge="${stage.id}"]`)), animate);
    if (animate && zoomIndex > 0 && nodes.length) {
      const bounds = nodes[0].getBoundingClientRect();
      const viewport = viewer.getBoundingClientRect();
      viewer.scrollTo({
        left: viewer.scrollLeft + bounds.left + bounds.width / 2 - viewport.left - viewport.width / 2,
        top: viewer.scrollTop + bounds.top + bounds.height / 2 - viewport.top - viewport.height / 2,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
      });
    }
  }, signals.stop);

  scope.querySelector('.playback-play').addEventListener('click', event => {
    if (event.currentTarget.getAttribute('aria-pressed') === 'true' && viewer.getBoundingClientRect().bottom > window.innerHeight) {
      scope.scrollIntoView({ block: 'start' });
    }
  });
}

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Keep the highlighted step on screen while a walkthrough plays.
function revealIfHidden(element) {
  const bounds = element.getBoundingClientRect();
  if (bounds.top < 70 || bounds.bottom > window.innerHeight - 20) {
    element.scrollIntoView({ block: 'nearest', behavior: prefersReducedMotion() ? 'instant' : 'smooth' });
  }
}

// One playback stage per flowchart row, then a final stage for any feedback loop.
function chapterStages(chapter) {
  const topics = new Map(chapter.nodes.map(topic => [topic[0], topic]));
  const stages = chapter.rows.map(row => ({
    label: row.map(id => topics.get(id)[1]).join(' + '),
    detail: row.map(id => topics.get(id)[2]).join(' · '),
    nodes: row,
    edges: chapter.edges.flatMap(([, target, kind], index) => kind !== 'return' && row.includes(target) ? [index] : [])
  }));
  const returns = chapter.edges.flatMap(([, , kind], index) => kind === 'return' ? [index] : []);
  if (returns.length) {
    stages.push({
      label: 'Feedback and learning',
      detail: 'The dashed path carries the outcome back, so later movements can be corrected or refined.',
      nodes: returns.map(index => chapter.edges[index][1]),
      edges: returns
    });
  }
  return stages;
}

function chapterHref(number, topicId, view) {
  return '#chapter-' + [number, topicId, view].filter(Boolean).join('/');
}

function linkOverviewCard({ number, x, y, elements, label }) {
  const card = diagram.querySelector('rect[x="' + x + '"][y="' + y + '"]');
  const chapter = chapterByNumber.get(number);
  const link = svgElement('a', {
    href: chapterHref(number),
    class: 'chapter-hit',
    'aria-label': 'Chapter ' + number + ' — ' + (label || chapter.title)
  });
  card.before(link);
  card.classList.add('hit-frame');

  let element = card;
  for (let index = 0; index < elements; index += 1) {
    const next = element.nextElementSibling;
    link.append(element);
    element = next;
  }

  const badgeX = x + Number(card.getAttribute('width')) - 71;
  const badge = svgElement('rect', {
    x: badgeX, y: y - 10, width: 58, height: 21, rx: 9,
    class: 'chapter-tag', 'aria-hidden': 'true'
  });
  const badgeLabel = svgElement('text', {
    x: badgeX + 29, y: y + 5, 'text-anchor': 'middle',
    class: 'chapter-tag-label', 'aria-hidden': 'true'
  });
  badgeLabel.textContent = 'Ch. ' + number;
  link.append(badge, badgeLabel);
}

function updateZoom() {
  if (overview.hidden) return;
  const { width, height } = diagram.viewBox.baseVal;
  const fitWidth = Math.min(viewer.offsetWidth, viewer.offsetHeight * width / height, width);
  const zoom = zoomLevels[zoomIndex];
  diagram.style.width = Math.floor(fitWidth * zoom) + 'px';
  zoomLabel.value = Math.round(zoom * 100) + '%';
  zoomOut.disabled = zoomIndex === 0;
  zoomIn.disabled = zoomIndex === zoomLevels.length - 1;
}

function renderBreadcrumbs(chapter, topic, view) {
  if (!chapter) {
    breadcrumbs.innerHTML = '<a href="#chapters">Browse chapters</a><span class="breadcrumb-level">Layer 1 of 5</span>';
    return;
  }

  const trail = [
    ['Movement overview', '#overview'],
    ['Chapter ' + chapter.number + ' · ' + chapter.short, chapterHref(chapter.number)]
  ];
  if (topic) {
    trail.push([topic[1], chapterHref(chapter.number, topic[0])]);
  }
  if (view) {
    trail.push(['Mechanism', chapterHref(chapter.number, topic[0], 'mechanism')]);
  }
  if (view === 'example') {
    trail.push(['Worked example']);
  }

  const separator = '<span aria-hidden="true">/</span>';
  breadcrumbs.innerHTML = trail.map(([label, href], index) => {
    if (index === trail.length - 1) return '<span aria-current="page">' + escapeHtml(label) + '</span>';
    return '<a href="' + href + '">' + escapeHtml(label) + '</a>';
  }).join(separator) + '<span class="breadcrumb-level">Layer ' + trail.length + ' of 5</span>';
}

function chapterReference(chapter) {
  return '<p class="source-line">Textbook chapter · '
    + '<a href="https://neurology.mhmedical.com/content.aspx?bookid=3024&amp;sectionid=' + chapter.section
    + '">Kandel et al., <i>Principles of Neural Science</i>, 6th ed., Ch. ' + chapter.number + '</a></p>';
}

function studyReferences(studies) {
  if (!studies?.length) return '';
  const links = studies.map(([label, href]) =>
    '<a href="' + escapeHtml(href) + '">' + escapeHtml(label) + '</a>'
  );
  return '<p class="source-line">Related research · ' + links.join(' · ') + '</p>';
}

function deeperLink(href, label, context) {
  return '<a class="depth-link" href="' + href + '"><span><strong>' + escapeHtml(label)
    + '</strong><small>' + escapeHtml(context) + '</small></span><span aria-hidden="true">→</span></a>';
}

function renderChapter(chapter) {
  const topicsById = new Map(chapter.nodes.map(topic => [topic[0], topic]));
  const rows = chapter.rows.map((row, rowIndex) => {
    const links = row.map(id => {
      const [, title, summary] = topicsById.get(id);
      const emphasis = id === 'movement-preparation' ? ' research-focus' : '';
      return '<a class="flow-node' + emphasis + '" data-topic="' + id + '" href="' + chapterHref(chapter.number, id)
        + '"><strong>' + escapeHtml(title) + '</strong><span>' + escapeHtml(summary) + '</span></a>';
    });
    return '<div class="flow-row" style="--row: ' + rowIndex + '">' + links.join('') + '</div>';
  });
  const position = chapters.indexOf(chapter);
  const previous = chapters[position - 1];
  const next = chapters[position + 1];
  const previousLink = previous
    ? '<a href="' + chapterHref(previous.number) + '">← Ch. ' + previous.number + ' · ' + escapeHtml(previous.short) + '</a>'
    : '<a href="#overview">← Movement overview</a>';
  const nextLink = next
    ? '<a href="' + chapterHref(next.number) + '">Ch. ' + next.number + ' · ' + escapeHtml(next.short) + ' →</a>'
    : '';
  const hasReturn = chapter.edges.some(([, , kind]) => kind === 'return');

  reader.innerHTML = [
    '<p class="chapter-label">Chapter ' + chapter.number + '</p>',
    '<h1 class="page-heading" tabindex="-1">' + escapeHtml(chapter.title) + '</h1>',
    '<p class="lede">' + escapeHtml(chapter.intro) + '</p>',
    '<p class="chart-instruction" id="chart-instruction">Select a block to read its notes, or press play to follow the signal through the chapter.</p>',
    playbackMarkup('Animate the signal flow'),
    '<section class="flowchart tone-' + chapter.tone + '" aria-label="Chapter flowchart" aria-describedby="chart-instruction">',
    '<svg class="flow-lines" aria-hidden="true"><defs>',
    '<marker id="flow-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#546e84"/></marker>',
    '<marker id="return-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#287789"/></marker>',
    '</defs><g class="edge-layer"></g></svg>',
    ...rows,
    '</section>',
    hasReturn ? '<p class="chart-note">Dashed arrows show feedback or learning across trials.</p>' : '',
    '<footer class="reader-footer">',
    chapterReference(chapter),
    '<nav class="page-navigation" aria-label="Adjacent chapters">' + previousLink + nextLink + '</nav>',
    '</footer>'
  ].join('\n');

  const chart = reader.querySelector('.flowchart');
  const signals = createSignalAnimator(chart.querySelector('.flow-lines'), 5);
  const rowOf = new Map(chapter.rows.flatMap((row, index) => row.map(id => [id, index])));
  let firstDraw = true;
  let lastSize = '';
  redrawChart = () => {
    drawChapterArrows(chart, chapter.edges, firstDraw ? rowOf : undefined);
    firstDraw = false;
    lastSize = chart.clientWidth + 'x' + chart.clientHeight;
    readerPlayback?.refresh();
  };
  redrawChart();
  readerPlayback = createPlayback(reader, chapterStages(chapter), (stage, index, animate) => {
    markActiveNodes(chart, stage.nodes.map(id => chart.querySelector('.flow-node[data-topic="' + id + '"]')).filter(Boolean));
    signals.highlight(stage.edges.map(edge => chart.querySelector('.flow-edge[data-edge="' + edge + '"]')).filter(Boolean), animate);
  }, signals.stop);
  // Redraw only when the chart really changes size, so the entrance animation is not cut short.
  chartObserver = new ResizeObserver(() => {
    if (chart.clientWidth + 'x' + chart.clientHeight !== lastSize) redrawChart();
  });
  chartObserver.observe(chart);
}

function drawChapterArrows(chart, edges, entranceRows) {
  const layer = chart.querySelector('.edge-layer');
  const chartRect = chart.getBoundingClientRect();
  const cards = new Map(Array.from(chart.querySelectorAll('.flow-node'), card => {
    const rect = card.getBoundingClientRect();
    return [card.dataset.topic, {
      x: rect.left + rect.width / 2 - chartRect.left - chart.clientLeft,
      y: rect.top + rect.height / 2 - chartRect.top - chart.clientTop,
      width: rect.width,
      height: rect.height
    }];
  }));

  const arrows = edges.map(([source, target, kind], index) => {
    const start = cards.get(source);
    const end = cards.get(target);
    let path;

    if (kind === 'return') {
      const lane = chart.clientWidth - 9;
      path = 'M ' + (start.x + start.width / 2) + ' ' + start.y
        + ' H ' + lane + ' V ' + end.y + ' H ' + (end.x + end.width / 2);
    } else if (kind === 'lateral') {
      path = 'M ' + (start.x + start.width / 2) + ' ' + start.y
        + ' H ' + (end.x - end.width / 2);
    } else {
      const bottom = start.y + start.height / 2;
      const top = end.y - end.height / 2;
      const middle = (top + bottom) / 2;
      path = 'M ' + start.x + ' ' + bottom + ' C ' + start.x + ' ' + middle
        + ' ' + end.x + ' ' + middle + ' ' + end.x + ' ' + top;
    }

    const edge = svgElement('path', {
      d: path,
      class: kind === 'return' ? 'flow-edge return' : 'flow-edge',
      'data-edge': index,
      'marker-end': kind === 'return' ? 'url(#return-arrow)' : 'url(#flow-arrow)'
    });
    if (entranceRows) {
      // Draw each arrow in just after the row it points to appears.
      edge.classList.add(kind === 'return' ? 'is-fading' : 'is-drawing');
      if (kind !== 'return') edge.setAttribute('pathLength', '1');
      edge.style.setProperty('--row', kind === 'return' ? entranceRows.size : entranceRows.get(target));
    }
    return edge;
  });
  layer.replaceChildren(...arrows);
}

function renderTopic(chapter, topic) {
  const [id, title, summary, bullets, sequence] = topic;
  const notes = bullets.map(bullet => {
    const [label, explanation] = bullet.split('|');
    return '<li><strong>' + escapeHtml(label) + '.</strong> ' + escapeHtml(explanation) + '</li>';
  });
  const steps = sequence?.map((step, index) =>
    '<button class="sequence-step" type="button" data-playback-step="' + index + '">' + escapeHtml(step) + '</button>');
  const caption = id === 'movement-preparation' ? 'Timing in an instructed-delay task' : 'Signal flow';
  const figure = steps
    ? '<figure class="mechanism"><figcaption>' + caption + '</figcaption>'
      + playbackMarkup('Animate the ' + caption.toLowerCase())
      + '<div class="sequence">' + steps.join('<span class="sequence-arrow" aria-hidden="true">→</span>') + '</div></figure>'
    : '';
  const depth = depthContent[chapter.number][id];

  reader.innerHTML = [
    '<p class="chapter-label">Chapter ' + chapter.number + ' · ' + escapeHtml(chapter.short) + '</p>',
    '<h1 class="page-heading" tabindex="-1">' + escapeHtml(title) + '</h1>',
    '<p class="lede">' + escapeHtml(summary) + '</p>',
    '<article class="explanation tone-' + chapter.tone + '">',
    '<h2>Key points</h2><ul>',
    ...notes,
    '</ul>',
    figure,
    '</article>',
    deeperLink(chapterHref(chapter.number, id, 'mechanism'), 'Explore the mechanism', 'Follow how the signals and actions connect.'),
    '<footer class="reader-footer">',
    chapterReference(chapter),
    studyReferences(depth.studies),
    '<nav class="page-navigation" aria-label="Return links">',
    '<a href="' + chapterHref(chapter.number) + '">← Back to the chapter flowchart</a>',
    '<a href="#overview">Movement overview</a>',
    '</nav></footer>'
  ].join('\n');

  if (sequence) {
    const stepButtons = reader.querySelectorAll('.sequence-step');
    const arrows = reader.querySelectorAll('.sequence-arrow');
    readerPlayback = createPlayback(reader, sequence.map(step => ({ label: step })), (stage, index, animate) => {
      stepButtons.forEach((button, position) => button.classList.toggle('is-done', position < index));
      arrows.forEach((arrow, position) => {
        arrow.classList.toggle('is-done', position < index);
        arrow.classList.remove('is-active');
      });
      if (animate && index > 0) {
        void arrows[index - 1].offsetWidth; // restart the arrow animation
        arrows[index - 1].classList.add('is-active');
      }
    });
  }
}

function renderMechanism(chapter, topic, depth) {
  const [id, title] = topic;
  const stages = depth.steps.map(([heading, explanation], index) =>
    '<li class="mechanism-step"><button class="step-index" type="button" data-playback-step="' + index
    + '" aria-label="Highlight step ' + (index + 1) + '">' + (index + 1) + '</button><div><h2>' + escapeHtml(heading) + '</h2><p>' + escapeHtml(explanation) + '</p></div></li>'
  );

  reader.innerHTML = [
    '<p class="chapter-label">Mechanism walkthrough</p>',
    '<h1 class="page-heading" tabindex="-1">' + escapeHtml(title) + '</h1>',
    playbackMarkup('Step through the mechanism'),
    '<ol class="mechanism-steps tone-' + chapter.tone + '" role="list">',
    ...stages,
    '</ol>',
    deeperLink(chapterHref(chapter.number, id, 'mechanism/example'), 'Read the worked example', depth.example.title),
    '<footer class="reader-footer">',
    chapterReference(chapter),
    '<nav class="page-navigation" aria-label="Return links">',
    '<a href="' + chapterHref(chapter.number, id) + '">← Back to the topic notes</a>',
    '<a href="' + chapterHref(chapter.number) + '">Chapter flowchart</a>',
    '</nav></footer>'
  ].join('\n');

  const items = Array.from(reader.querySelectorAll('.mechanism-step'));
  readerPlayback = createPlayback(reader, depth.steps.map(([heading, explanation]) => ({ label: heading, detail: explanation })), (stage, index, animate) => {
    items.forEach((item, position) => {
      item.classList.toggle('signal-node-active', position === index);
      item.classList.toggle('is-done', position < index);
    });
    if (animate) revealIfHidden(items[index]);
  });
}

function renderExample(chapter, topic, depth) {
  const [id, topicTitle] = topic;
  const { title, setup, observation, interpretation, caveat } = depth.example;
  const sections = [
    ['Setup', setup],
    ['What to look for', observation],
    ['Interpretation', interpretation],
    ['What to control for', caveat]
  ];
  const cards = sections.map(([heading, detail], index) =>
    '<section class="case-card"><h2><button class="case-step" type="button" data-playback-step="' + index + '">'
    + '<span class="case-index" aria-hidden="true">' + (index + 1) + '</span>' + heading + '</button></h2><p>' + escapeHtml(detail) + '</p></section>'
  );

  reader.innerHTML = [
    '<p class="chapter-label">Worked example · ' + escapeHtml(topicTitle) + '</p>',
    '<h1 class="page-heading" tabindex="-1">' + escapeHtml(title) + '</h1>',
    playbackMarkup('Walk through the experiment'),
    '<div class="case-grid tone-' + chapter.tone + '">',
    ...cards,
    '</div>',
    '<footer class="reader-footer">',
    chapterReference(chapter),
    studyReferences(depth.studies),
    '<nav class="page-navigation" aria-label="Return links">',
    '<a href="' + chapterHref(chapter.number, id, 'mechanism') + '">← Back to the mechanism</a>',
    '<a href="' + chapterHref(chapter.number, id) + '">Topic notes</a>',
    '</nav></footer>'
  ].join('\n');

  const caseCards = Array.from(reader.querySelectorAll('.case-card'));
  readerPlayback = createPlayback(reader, sections.map(([heading]) => ({ label: heading })), (stage, index, animate) => {
    caseCards.forEach((card, position) => {
      card.classList.toggle('signal-node-active', position === index);
      card.classList.toggle('is-done', position < index);
    });
    if (animate) revealIfHidden(caseCards[index]);
  }, () => {}, 3200);
}

function showPage(moveFocus = false) {
  readerPlayback?.pause();
  readerPlayback = undefined;
  chartObserver?.disconnect();
  chartObserver = undefined;
  redrawChart = undefined;
  const route = location.hash.match(/^#chapter-(\d+)(?:\/([a-z0-9-]+)(?:\/(mechanism)(?:\/(example))?)?)?$/);
  const chapter = route && chapterByNumber.get(Number(route[1]));
  const topic = chapter && chapter.nodes.find(([id]) => id === route[2]);
  const view = topic && (route[4] || route[3]);
  const depth = topic && depthContent[chapter.number][topic[0]];
  renderBreadcrumbs(chapter, topic, view);
  overview.hidden = Boolean(chapter);
  reader.hidden = !chapter;
  if (chapter) overviewPlayback?.pause();

  if (view === 'example') {
    renderExample(chapter, topic, depth);
  } else if (view === 'mechanism') {
    renderMechanism(chapter, topic, depth);
  } else if (topic) {
    renderTopic(chapter, topic);
  } else if (chapter) {
    renderChapter(chapter);
  } else {
    reader.replaceChildren();
    updateZoom();
  }

  const pageTitle = view === 'example' ? depth.example.title : topic ? topic[1] : chapter?.title;
  const viewLabel = view === 'mechanism' ? ' — Mechanism' : '';
  document.title = pageTitle ? pageTitle + viewLabel + ' | Neural Control of Movement' : 'Neural Control of Movement';
  if (moveFocus) {
    const heading = chapter ? reader.querySelector('h1') : document.getElementById('overview-heading');
    heading.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

diagram.setAttribute('role', 'group');
overviewCards.forEach(linkOverviewCard);
const chapterGrid = document.getElementById('chapter-grid');
const chapterSearch = document.getElementById('chapter-search');
const chapterResults = document.getElementById('chapter-results');
const topicTotal = chapters.reduce((sum, chapter) => sum + chapter.nodes.length, 0);

function chapterCard(chapter, topics, position) {
  const topicLinks = topics.map(([id, title]) =>
    '<li><a href="' + chapterHref(chapter.number, id) + '">' + escapeHtml(title) + '</a></li>'
  ).join('');
  return '<li class="chapter-card tone-' + chapter.tone + '" style="--i: ' + position + '">'
    + '<a class="chapter-main-link" href="' + chapterHref(chapter.number) + '"><span class="chapter-number">' + chapter.number + '</span>'
    + '<span><strong>' + escapeHtml(chapter.title) + '</strong><small>' + escapeHtml(chapter.intro) + '</small></span></a>'
    + '<ul class="chapter-topics" aria-label="Topics in chapter ' + chapter.number + '">' + topicLinks + '</ul></li>';
}

// Match every search word against a chapter, or against one of its topics.
function renderChapterIndex() {
  const query = chapterSearch.value.trim();
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const includesAll = text => words.every(word => text.includes(word));
  const cards = [];
  chapters.forEach(chapter => {
    const chapterText = [chapter.number, chapter.title, chapter.short, chapter.intro].join(' ').toLowerCase();
    const topics = includesAll(chapterText)
      ? chapter.nodes
      : chapter.nodes.filter(topic => includesAll(chapterText + ' ' + [topic[1], topic[2], ...topic[3], ...(topic[4] || [])].join(' ').toLowerCase()));
    if (topics.length) cards.push(chapterCard(chapter, topics, cards.length));
  });
  chapterGrid.innerHTML = cards.join('');
  if (!query) chapterResults.textContent = chapters.length + ' chapters · ' + topicTotal + ' topics. Open a chapter, or jump straight to a topic.';
  else if (cards.length) chapterResults.textContent = cards.length + (cards.length === 1 ? ' chapter matches' : ' chapters match') + ' “' + query + '”.';
  else chapterResults.textContent = 'Nothing matches “' + query + '”. Try a broader term, such as “reflex” or “cerebellum”.';
}

renderChapterIndex();
chapterSearch.addEventListener('input', renderChapterIndex);
setupOverviewPlayback();

zoomOut.addEventListener('click', () => {
  zoomIndex -= 1;
  updateZoom();
});
zoomIn.addEventListener('click', () => {
  zoomIndex += 1;
  updateZoom();
});
document.getElementById('fit').addEventListener('click', () => {
  zoomIndex = 0;
  updateZoom();
  viewer.scrollTo(0, 0);
});

document.getElementById('overview-tools').hidden = false;
window.addEventListener('resize', updateZoom);
window.addEventListener('hashchange', () => showPage(location.hash !== '#chapters'));
window.addEventListener('beforeprint', () => redrawChart?.());
showPage();
