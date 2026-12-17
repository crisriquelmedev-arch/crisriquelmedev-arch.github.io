'use strict';
const list = document.getElementById('project-list');
const projects = window.portfolioProjects ?? [];
projects.forEach((p, i) => {
  const article = document.createElement('article');
  article.className = 'project';
  const visual =
    p.kind === 'api'
      ? `<div class="code-block"><small>Petición de ejemplo</small>${p.code}<span class="line"></span><span class="line"></span></div>`
      : p.kind === 'metrics'
        ? '<div class="bars">' +
          [32, 58, 43, 84, 66, 97]
            .map((h) => `<span style="--height:${h}%"></span>`)
            .join('') +
          '</div>'
        : '<div class="orbit"><span>run();</span></div>';
  article.innerHTML = `<div class="project-media" aria-hidden="true"><div class="project-visual ${p.kind}">${visual}<span class="visual-label">${p.label}</span></div></div><div class="project-info"><div class="project-category">${p.category}</div><h3>${p.title}</h3><p>${p.subtitle}</p><div class="tags">${p.tags.map((t) => `<span class="tag">${t}</span>`).join('')}</div><button type="button" aria-label="Ver ficha de ${p.title}">Ver ficha <span aria-hidden="true">＋</span></button></div>`;
  article
    .querySelector('button')
    .addEventListener('click', () => openProject(i));
  list.append(article);
});
document.getElementById('project-fallback').hidden = projects.length > 0;
const dialog = document.getElementById('project-dialog');
function openProject(i) {
  const p = projects[i];
  document.getElementById('dialog-status').textContent = p.category;
  document.getElementById('dialog-title').textContent = p.title;
  document.getElementById('dialog-description').textContent = p.description;
  document.getElementById('dialog-next').textContent = p.next;
  document.getElementById('dialog-tags').replaceChildren(
    ...p.tags.map((t) => {
      const s = document.createElement('span');
      s.className = 'tag';
      s.textContent = t;
      return s;
    })
  );
  if (dialog.open) return;
  suppressCardFocus = true;
  lastDialogCard = document.activeElement?.closest('.project') ?? null;
  document.body.classList.add('clear-card-focus');
  dialog.showModal();
  updateProjectPresentation();
  dialogMotion('open');
}

const dialogMotionPreference = matchMedia('(prefers-reduced-motion: reduce)');
let dialogAnimation;
let dialogClosing = false;

function dialogMotion(mode) {
  const opening = mode === 'open';
  if (!opening && (!dialog.open || dialogClosing)) return;
  dialogClosing = !opening;
  const current = getComputedStyle(dialog);
  const from = { opacity: current.opacity, transform: current.transform };
  dialogAnimation?.cancel();
  dialog.classList.toggle('is-closing', !opening);
  if (dialogMotionPreference.matches || !dialog.animate) {
    if (!opening) dialog.close();
    return;
  }
  dialogAnimation = dialog.animate(
    opening
      ? [{ opacity: 0, transform: 'translateY(12px) scale(0.975)' }, { opacity: 1, transform: 'none' }]
      : [from, { opacity: 0, transform: 'translateY(8px) scale(0.985)' }],
    { duration: opening ? 330 : 210, easing: opening ? 'cubic-bezier(0.22, 1, 0.36, 1)' : 'ease-in-out', fill: 'both' }
  );
  dialogAnimation.onfinish = () => {
    dialogAnimation.cancel();
    dialogAnimation = null;
    if (!opening) dialog.close();
  };
}

dialog.addEventListener('close', () => {
  dialogAnimation?.cancel();
  dialogAnimation = null;
  dialogClosing = false;
  dialog.classList.remove('is-closing');
});
dialogMotionPreference.addEventListener('change', ({ matches }) => {
  if (!matches) return;
  dialogAnimation?.cancel();
  dialogAnimation = null;
  if (dialogClosing && dialog.open) dialog.close();
});
dialog.querySelector('.close').addEventListener('click', () => dialogMotion('close'));
dialog.addEventListener('cancel', (event) => {
  event.preventDefault();
  dialogMotion('close');
});
dialog.addEventListener('click', (e) => {
  if (e.target === dialog) {
    const r = dialog.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      dialogMotion('close');
  }
});
function clock() {
  document.getElementById('clock').textContent = new Intl.DateTimeFormat(
    'es-ES',
    {
      timeZone: 'Europe/Madrid',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }
  ).format(new Date());
}
clock();
setInterval(clock, 60000);
document.getElementById('year').textContent = new Date().getFullYear();
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
let paused = reduce.matches;
let pausedByUser = false;
const motion = document.getElementById('motion');
const motionLabel = document.getElementById('motion-label');

function sync() {
  paused = pausedByUser || reduce.matches;
  motionLabel.textContent = reduce.matches
    ? 'Movimiento reducido'
    : paused
      ? 'Activar movimiento'
      : 'Pausar movimiento';
  motion.disabled = reduce.matches;
  motion.setAttribute('aria-pressed', String(paused));
  document.body.classList.toggle('paused', paused);
  document.dispatchEvent(new Event('portfolio-motion-change'));
}
sync();
motion.onclick = () => {
  pausedByUser = !pausedByUser;
  sync();
};
reduce.addEventListener('change', sync);

// Keep the menu aligned with the section being read, without changing the URL on scroll.
const navLinks = [...document.querySelectorAll('nav a')];
const navSections = navLinks.map((a) =>
  document.querySelector(a.getAttribute('href'))
);
const projectLayers = [...document.querySelectorAll('.project')].map((project) => ({
  project, visual: project.querySelector('.project-visual')
}));
let scrollPending = false;

const focusSurroundings = projectLayers.map(({ project }) => project);
let mutedContent = new Set();
let suppressCardFocus = false;
let lastDialogCard = null;

function updateProjectPresentation() {
  const height = window.innerHeight;
  const amount = window.innerWidth <= 760 ? 5 : 10;
  const centers = projectLayers.map(({ project }) => project.getBoundingClientRect());
  const readingLine = height * 0.53;
  const atReadingLine = (rect) =>
    rect.top + 16 <= readingLine && rect.bottom - 16 >= readingLine;
  const wide = window.innerWidth >= 1024;
  const singledOut = wide ? projectLayers.find(({ project }) =>
    project.matches(':hover')
  ) ?? projectLayers.find(({ project }) =>
    project.contains(document.activeElement) && document.activeElement.matches(':focus-visible')
  ) : null;
  const active = !paused && !dialog.open && !suppressCardFocus ? (
    singledOut?.project || projectLayers[centers.findIndex(atReadingLine)]?.project
  ) : null;
  // With three cards abreast, keep all three sharp until one is hovered or focused.
  const muted = new Set(active ? focusSurroundings.filter((el) => {
    if (el === active || el.contains(document.activeElement) ||
        (wide && !singledOut && el.classList.contains('project'))) return false;
    const rect = el.getBoundingClientRect();
    return rect.bottom > -40 && rect.top < height + 40;
  }) : []);
  projectLayers.forEach(({ visual }, index) => {
    const rect = centers[index];
    const progress = (height / 2 - (rect.top + rect.height / 2)) / ((height + rect.height) / 2);
    const shift = paused ? 0 : Math.max(-1, Math.min(1, progress)) * amount;
    const value = shift.toFixed(2) + 'px';
    if (visual.style.getPropertyValue('--project-drift') !== value)
      visual.style.setProperty('--project-drift', value);
  });
  for (const el of mutedContent) if (!muted.has(el)) el.classList.remove('is-project-muted');
  for (const el of muted) if (!mutedContent.has(el)) el.classList.add('is-project-muted');
  mutedContent = muted;
}

function onCardPointerChange() {
  if (window.innerWidth >= 1024) requestAnimationFrame(updateProjectPresentation);
}
projectLayers.forEach(({ project }) => {
  project.addEventListener('pointerenter', onCardPointerChange, { passive: true });
  project.addEventListener('pointerleave', onCardPointerChange, { passive: true });
});

// Native close restores focus to the trigger. Keep the cards clear until fresh input.
function releaseCardFocus(event) {
  if (!suppressCardFocus || dialog.open || !event.isTrusted) return;
  if (event.type === 'pointermove' && event.target.closest?.('.project') === lastDialogCard) return;
  if (event.type === 'keydown' && !['Tab', 'PageUp', 'PageDown', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
  suppressCardFocus = false;
  lastDialogCard = null;
  document.body.classList.remove('clear-card-focus');
  requestAnimationFrame(updateProjectPresentation);
}
window.addEventListener('pointermove', releaseCardFocus, { passive: true });
window.addEventListener('wheel', releaseCardFocus, { passive: true });
window.addEventListener('touchstart', releaseCardFocus, { passive: true });
document.addEventListener('keydown', releaseCardFocus);

function updateNavigation() {
  scrollPending = false;
  updateProjectPresentation();
  let current = null;
  for (const section of navSections) {
    if (section.getBoundingClientRect().top <= window.innerHeight * 0.38)
      current = section.id;
  }
  navLinks.forEach((a) => {
    if (a.hash === '#' + current) a.setAttribute('aria-current', 'location');
    else a.removeAttribute('aria-current');
  });
}
window.addEventListener(
  'scroll',
  () => {
    if (!scrollPending) {
      scrollPending = true;
      requestAnimationFrame(updateNavigation);
    }
  },
  { passive: true }
);
window.addEventListener('resize', updateNavigation);
dialog.addEventListener('close', () =>
  document.body.classList.remove('dialog-open')
);
new MutationObserver(() => {
  document.body.classList.toggle('dialog-open', dialog.open);
  if (dialog.open) stopSectionJourney();
  updateProjectPresentation();
}).observe(dialog, { attributes: true, attributeFilter: ['open'] });

// A finite animation owns each explicit section jump. Native scroll never leaves a veil behind.
const partyDeck = document.documentElement.classList.contains('party-edition');
const touchDeck = matchMedia('(hover: none) and (pointer: coarse)');
const contentSections = document.querySelectorAll(
  '#cv, #geometria, #proyectos, #sobre-mi, #tecnologias, #contacto'
);
const mist = document.querySelector('.section-mist');
const scrollSections = [document.querySelector('.hero-intro'), ...contentSections];
const stopTolerance = 7;
let journey = null;
let journeyFrame = 0;
let wheelGesture = null;

function clearJourneyPaint() {
  for (const section of scrollSections) {
    section.style.removeProperty('translate');
    section.style.removeProperty('opacity');
  }
  mist.style.removeProperty('--mist-opacity');
  mist.style.removeProperty('--mist-offset');
  document.documentElement.classList.remove('section-journey');
}

function cardTravel(phase, state, progress = 0) {
  if (!partyDeck || !state) return;
  document.dispatchEvent(new CustomEvent('portfolio-card-travel', {
    detail: { phase, card: scrollSections[state.toIndex], direction: state.direction, progress }
  }));
}

function stopSectionJourney() {
  cardTravel('cancel', journey);
  cancelAnimationFrame(journeyFrame);
  journeyFrame = 0;
  journey = null;
  wheelGesture = null;
  clearJourneyPaint();
}

function startSectionJourney(fromIndex, toIndex, destination, endFocus = null, returnTo = window.scrollY) {
  const beginning = window.scrollY;
  if (Math.abs(beginning - destination) < 2) return;
  const from = scrollSections[fromIndex];
  const to = scrollSections[toIndex];
  if (!from || !to || from === to) return;
  const initial = new Map([from, to].map((section) => {
    const [x = 0, y = 0] = section.style.translate.split(' ').map(value => parseFloat(value) || 0);
    return [section, [x, y, Number(section.style.opacity || 1)]];
  }));
  cancelAnimationFrame(journeyFrame);
  for (const section of scrollSections) {
    if (section !== from && section !== to) {
      section.style.removeProperty('translate');
      section.style.removeProperty('opacity');
    }
  }
  const state = {
    fromIndex, toIndex, beginning, destination, returnTo,
    direction: Math.sign(destination - beginning),
    duration: Math.min(780, Math.max(510, 430 + Math.abs(destination - beginning) * 0.30))
  };
  journey = state;
  document.documentElement.classList.add('section-journey');
  let first = null;
  cardTravel('start', state);
  const x = Math.min(116, innerWidth * 0.085);
  const y = Math.min(64, innerHeight * 0.075);

  function tick(now) {
    if (journey !== state) return;
    if (paused || dialog.open || document.hidden) { stopSectionJourney(); return; }
    first ??= now;
    const t = Math.min(1, (now - first) / state.duration);
    const ease = partyDeck ? t * t * t * (t * (6 * t - 15) + 10) : t * t * (3 - 2 * t);
    const pulse = Math.sin(Math.PI * t);
    const blend = Math.min(1, t / 0.24);
    const mix = (a, b) => a + (b - a) * blend;
    if (!partyDeck) for (const [section, k] of [[from, -pulse * 0.86], [to, pulse]]) {
      const strength = k * state.direction;
      const [oldX, oldY, oldOpacity] = initial.get(section);
      section.style.translate = mix(oldX, x * strength).toFixed(2) + 'px ' +
        mix(oldY, y * strength).toFixed(2) + 'px';
      section.style.opacity = mix(oldOpacity, 1 - 0.33 * Math.abs(k)).toFixed(3);
    }
    if (!partyDeck) {
      mist.style.setProperty('--mist-opacity', (0.54 * Math.sin(Math.PI * ease)).toFixed(3));
      mist.style.setProperty('--mist-offset', (state.direction * (0.5 - ease) * 128).toFixed(2) + 'px');
    }
    window.scrollTo({ top: beginning + (destination - beginning) * ease, behavior: 'instant' });
    cardTravel('tick', state, t);

    if (t < 1) {
      journeyFrame = requestAnimationFrame(tick);
    } else {
      cardTravel('finish', state, 1);
      journey = null;
      journeyFrame = 0;
      clearJourneyPaint();
      if (endFocus) {
        if (!endFocus.hasAttribute('tabindex')) endFocus.setAttribute('tabindex', '-1');
        endFocus.focus({ preventScroll: true });
      }
    }
  }
  journeyFrame = requestAnimationFrame(tick);
}

document.addEventListener('focusin', updateProjectPresentation);
document.addEventListener('portfolio-motion-change', () => {
  if (paused) stopSectionJourney();
  updateProjectPresentation();
});
window.addEventListener('touchstart', () => { if (journey) stopSectionJourney(); }, { passive: true });
window.addEventListener('popstate', stopSectionJourney);
document.addEventListener('visibilitychange', () => { if (document.hidden && journey) stopSectionJourney(); });

function layoutTop(element) {
  let top = 0;
  for (let node = element; node; node = node.offsetParent) top += node.offsetTop;
  return top;
}

function sectionStops() {
  const offset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  const stops = [];
  scrollSections.forEach((element, index) => {
    const top = layoutTop(element);
    const start = index === 0 ? 0 : Math.min(max, Math.max(0, top - offset));
    // Short end sections can share the maximum scroll position. Avoid a dead step.
    if (stops.length && start - stops.at(-1).start <= stopTolerance) return;
    const readEnd = Math.min(max, Math.max(start, top + element.offsetHeight - window.innerHeight));
    stops.push({ start, readEnd, index });
  });
  return stops;
}

function stepByWheel(event) {
  if ((partyDeck && touchDeck.matches) || document.documentElement.classList.contains("party-menu-open") || paused || dialog.open || !event.cancelable || event.ctrlKey || event.metaKey ||
      event.altKey || event.shiftKey || !event.deltaY ||
      Math.abs(event.deltaX) > Math.abs(event.deltaY) ||
      event.target.closest?.('input, textarea, select, [contenteditable]')) return;

  const direction = Math.sign(event.deltaY);
  const now = performance.now();
  const y = window.scrollY;
  if (journey) {
    event.preventDefault();
    if (direction !== journey.direction && Math.abs(y - journey.beginning) > stopTolerance) {
      const movement = journey;
      wheelGesture = { direction, time: now };
      startSectionJourney(movement.toIndex, movement.fromIndex, movement.returnTo, null, movement.destination);
    } else {
      wheelGesture = { direction, time: now };
    }
    return;
  }
  if (wheelGesture && direction === wheelGesture.direction && now - wheelGesture.time < 135) {
    wheelGesture.time = now;
    event.preventDefault();
    return;
  }
  wheelGesture = null;

  const stops = sectionStops();
  let current = 0;
  while (current + 1 < stops.length && stops[current + 1].start <= y + stopTolerance) current++;
  const { start, readEnd } = stops[current];
  const stride = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
  const projected = y + event.deltaY * stride;

  if (direction > 0 && current > 0 && y < readEnd - stopTolerance) {
    if (projected > readEnd) {
      event.preventDefault();
      window.scrollTo({ top: readEnd, behavior: 'instant' });
    }
    return;
  }
  if (direction < 0 && readEnd - start > stopTolerance * 2 && y > start + stopTolerance) {
    if (projected < start) {
      event.preventDefault();
      window.scrollTo({ top: start, behavior: 'instant' });
    }
    return;
  }

  const next = stops[current + direction];
  if (!next || Math.abs(next.start - y) <= stopTolerance) return;
  event.preventDefault();
  wheelGesture = { direction, time: now };
  startSectionJourney(stops[current].index, next.index, next.start);
}
window.addEventListener('wheel', stepByWheel, { passive: false });

// Keep native scrolling for reading. At a section edge, require a deliberate
// swipe before starting the next snap, rather than letting momentum decide.
if (partyDeck) {
  const page = document.documentElement;
  const footer = document.querySelector('footer');
  const edgeTolerance = 16;
  let touch = null;
  let measureFrame = 0;
  function touchStops() {
    const padding = getComputedStyle(page);
    const topPadding = parseFloat(padding.scrollPaddingTop) || 0;
    const bottomPadding = parseFloat(padding.scrollPaddingBottom) || 0;
    const max = Math.max(0, page.scrollHeight - innerHeight);
    const clamp = y => Math.max(0, Math.min(max, y));
    return [...scrollSections, footer].map((element, index) => {
      const top = layoutTop(element);
      const start = index === 0 ? 0 : element === footer ? max : clamp(top - topPadding);
      const end = index === 0 || element === footer ? start :
        Math.max(start, clamp(top + element.offsetHeight - innerHeight + bottomPadding));
      return { element, start, end };
    });
  }
  function markReadingEnds() {
    measureFrame = 0;
    if (!touchDeck.matches) return;
    for (const { element, start, end } of touchStops()) {
      if (element.matches('.birthday-card')) element.classList.toggle('has-reading-end', end - start > 24);
    }
  }
  function queueReadingEnds() {
    if (!measureFrame) measureFrame = requestAnimationFrame(markReadingEnds);
  }
  const sizes = new ResizeObserver(queueReadingEnds);
  scrollSections.forEach(section => {
    if (section.matches('.birthday-card')) {
      const stop = document.createElement('span');
      stop.className = 'touch-reading-end';
      stop.setAttribute('aria-hidden', 'true');
      section.append(stop);
    }
    sizes.observe(section);
  });
  window.addEventListener('resize', queueReadingEnds, { passive: true });
  touchDeck.addEventListener('change', queueReadingEnds);
  queueReadingEnds();
  function clearTouch() {
    const gesture = touch;
    touch = null;
    page.classList.remove('touch-reading');
    return gesture;
  }
  function ready() {
    return touchDeck.matches && !dialog.open && !page.classList.contains('party-menu-open');
  }
  window.addEventListener('touchstart', event => {
    clearTouch();
    if (!ready() || event.touches.length !== 1 ||
        event.target.closest?.('input, textarea, select, [contenteditable], [role="slider"]')) return;
    const y = window.scrollY, stops = touchStops();
    const current = stops.findIndex(({start,end}) => y >= start - edgeTolerance && y <= end + edgeTolerance);
    if (current < 0) return;
    const here = stops[current];
    const down = Math.abs(y - here.end) <= edgeTolerance ? stops[current + 1]?.start : null;
    const up = Math.abs(y - here.start) <= edgeTolerance ? stops[current - 1]?.end : null;
    const canRead = here.end - here.start > 24;
    if (up == null && down == null && !canRead) return;
    const finger = event.touches[0];
    touch = { id: finger.identifier, x: finger.clientX, y: finger.clientY,
      origin: y, here, up, down, canRead, reading: false, direction: 0 };
  }, { passive: true });
  window.addEventListener('touchmove', event => {
    if (!touch) return;
    if (!ready() || event.touches.length !== 1 || !event.cancelable) { clearTouch(); return; }
    const finger = event.touches[0];
    const dy = touch.y - finger.clientY, dx = finger.clientX - touch.x;
    if (!touch.direction) {
      if (Math.max(Math.abs(dy), Math.abs(dx)) < 4) return;
      const direction = Math.sign(dy);
      if (Math.abs(dx) * 1.25 >= Math.abs(dy)) { clearTouch(); return; }
      if ((direction > 0 ? touch.down : touch.up) == null) {
        if (!touch.canRead) { clearTouch(); return; }
        touch.reading = true;
        page.classList.add('touch-reading');
      }
      touch.direction = direction;
    }
    event.preventDefault();
    if (touch.reading) {
      // Stay within the same card throughout this reading gesture, even on a fast flick.
      const { origin, here } = touch;
      window.scrollTo({ top: Math.max(here.start, Math.min(here.end, origin + dy)), behavior: 'instant' });
    }
  }, { passive: false });
  window.addEventListener('touchend', event => {
    const gesture = clearTouch();
    if (!gesture?.direction || gesture.reading || !ready() || event.touches.length) return;
    const finger = [...event.changedTouches].find(point => point.identifier === gesture.id);
    if (!finger) return;
    const distance = (gesture.y - finger.clientY) * gesture.direction;
    const threshold = Math.min(88, Math.max(62, innerHeight * 0.1));
    if (distance < threshold || distance < Math.abs(finger.clientX - gesture.x) * 1.25) return;
    const destination = gesture.direction > 0 ? gesture.down : gesture.up;
    window.scrollTo({ top: destination, behavior: paused ? 'instant' : 'smooth' });
  }, { passive: true });
  window.addEventListener('touchcancel', clearTouch, { passive: true });
}
document.addEventListener('click', (event) => {
  const link = event.target.closest?.('.hero-scroll, nav a[href^="#"], .logo, .footer-top a[href^="#"]');
  if (!link || (partyDeck && touchDeck.matches) || paused || dialog.open || event.button || event.metaKey || event.ctrlKey ||
      event.shiftKey || event.altKey) return;
  const id = link.hash.slice(1);
  const target = id === 'inicio' ? scrollSections[0] : scrollSections.find(section => section.id === id);
  const stops = sectionStops();
  const end = stops.find(stop => scrollSections[stop.index] === target);
  if (!end || Math.abs(end.start - scrollY) < 2) return;
  const start = stops.reduce((found, stop) => stop.start <= scrollY + stopTolerance ? stop : found, stops[0]);
  if (start.index === end.index) return;
  event.preventDefault();
  if (location.hash !== link.hash) history.pushState(null, '', link.hash);
  startSectionJourney(start.index, end.index, end.start, event.detail === 0 ? target : null);
});
updateNavigation();
