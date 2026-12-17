'use strict';
const list = document.getElementById('project-list');
const projects = window.portfolioProjects ?? [];
projects.forEach((p, i) => {
  const article = document.createElement('article');
  article.className = 'project project--' + p.kind + (i === 0 ? ' project--featured' : '');
  const detail = p.detailImage ? `<img class="project-shot project-shot--detail" src="${p.detailImage}" alt="${p.detailAlt}" width="366" height="202" loading="lazy" decoding="async">` : '';
  article.innerHTML = `<figure class="project-media"><div class="project-frames"><img class="project-shot" src="${p.image}" alt="${p.imageAlt}" width="${p.imageWidth}" height="${p.imageHeight}" loading="lazy" decoding="async">${detail}</div><figcaption>${p.caption}</figcaption></figure><div class="project-info"><p class="project-category">${p.category}</p><h3>${p.title}</h3><p class="project-summary">${p.subtitle}</p><div class="tags">${p.tags.map((t) => `<span class="tag">${t}</span>`).join('')}</div><button type="button" aria-label="Ver proyecto: ${p.title}"><img src="assets/project-button-open.webp?v=2" width="560" height="213" alt="" decoding="async"></button></div>`;
  article
    .querySelector('button')
    .addEventListener('click', () => openProject(i));
  list.append(article);
});
document.getElementById('project-fallback').hidden = projects.length > 0;
const dialog = document.getElementById('project-dialog');
function openProject(i) {
  if (dialog.open) return;
  const p = projects[i];
  document.getElementById('dialog-status').textContent = p.category;
  document.getElementById('dialog-title').textContent = p.title;
  document.getElementById('dialog-description').textContent = p.description;
  document.getElementById('dialog-next').textContent = p.next;
  const site = document.getElementById('dialog-site');
  if (p.site) site.href = p.site;
  else site.removeAttribute('href');
  site.hidden = !p.site;
  document.getElementById('dialog-tags').replaceChildren(
    ...p.tags.map((t) => {
      const s = document.createElement('span');
      s.className = 'tag';
      s.textContent = t;
      return s;
    })
  );
  const shots = [{ src: p.image, alt: p.imageAlt, width: p.imageWidth, height: p.imageHeight, caption: p.detailImage ? 'Sala · Detalle de la comanda' : p.caption }];
  if (p.detailImage) shots.push({ src: p.detailImage, alt: p.detailAlt, width: 366, height: 202, caption: 'Cocina · La misma comanda' });
  const gallery = document.getElementById('dialog-gallery');
  gallery.classList.toggle('has-two-shots', shots.length === 2);
  gallery.replaceChildren(...shots.map(({ src, alt, width, height, caption }) => {
    const figure = document.createElement('figure');
    const image = new Image();
    image.src = src;
    image.alt = alt;
    image.width = width;
    image.height = height;
    image.decoding = 'async';
    const label = document.createElement('figcaption');
    label.textContent = caption;
    figure.append(image, label);
    return figure;
  }));
  document.dispatchEvent(new Event('portfolio-freeze-cards'));
  dialog.showModal();
  dialog.scrollTop = 0;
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
let scrollPending = false;
let currentNavigation;
let navStops = [];

function measureNavigation() {
  navStops = navSections.map(section => ({
    id: section.id,
    top: section.id === 'inicio' ? 0 : layoutTop(section)
  }));
  updateNavigation();
}
function updateNavigation() {
  scrollPending = false;
  const readingLine = window.scrollY + window.innerHeight * .38;
  let current = 'inicio';
  for (const stop of navStops) {
    if (stop.top <= readingLine) current = stop.id;
    else break;
  }
  if (currentNavigation === current) return;
  currentNavigation = current;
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
window.addEventListener('resize', measureNavigation);
const navResize = new ResizeObserver(measureNavigation);
navSections.forEach(section => navResize.observe(section));
dialog.addEventListener('close', () =>
  document.body.classList.remove('dialog-open')
);
new MutationObserver(() => {
  document.body.classList.toggle('dialog-open', dialog.open);
  if (dialog.open) stopSectionJourney();
}).observe(dialog, { attributes: true, attributeFilter: ['open'] });

// A finite animation owns each explicit section jump. Native scroll never leaves a veil behind.
const touchDeck = matchMedia('(hover: none) and (pointer: coarse)');
const contentSections = document.querySelectorAll(
  '#cv, #proyectos, #sobre-mi, #tecnologias, #contacto'
);
const scrollSections = [document.querySelector('.hero-intro'), ...contentSections];
const stopTolerance = 7;
let journey = null;
let journeyFrame = 0;
let wheelGesture = null;

function clearJourneyPaint() {
  document.documentElement.classList.remove('section-journey');
}

function cardTravel(phase, state, progress = 0) {
  if (!state) return;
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
  cancelAnimationFrame(journeyFrame);
  const state = {
    fromIndex, toIndex, beginning, destination, returnTo,
    direction: Math.sign(destination - beginning),
    duration: Math.min(780, Math.max(510, 430 + Math.abs(destination - beginning) * 0.30))
  };
  journey = state;
  document.documentElement.classList.add('section-journey');
  let first = null;
  cardTravel('start', state);
  let lastScroll = beginning;

  function tick(now) {
    if (journey !== state) return;
    if (paused || dialog.open || document.hidden) { stopSectionJourney(); return; }
    first ??= now;
    const t = Math.min(1, (now - first) / state.duration);
    const ease = t * t * t * (t * (6 * t - 15) + 10);
    const top = Math.round(beginning + (destination - beginning) * ease);
    if (top !== lastScroll) {
      window.scrollTo({ top, behavior: 'instant' });
      lastScroll = top;
    }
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

document.addEventListener('portfolio-motion-change', () => {
  if (paused) stopSectionJourney();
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
  if (touchDeck.matches || document.documentElement.classList.contains("party-menu-open") || paused || dialog.open || document.documentElement.classList.contains('toolbox-open') || !event.cancelable || event.ctrlKey || event.metaKey ||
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
{
  const page = document.documentElement;
  const footer = document.querySelector('footer');
  const edgeTolerance = 16;
  let touch = null;
  let measureFrame = 0, readingFrame = 0, pendingRead = null;
  function paintReading() {
    readingFrame = 0;
    if (pendingRead === null) return;
    if (Math.abs(window.scrollY - pendingRead) >= 1) {
      window.scrollTo({ top: pendingRead, behavior: 'instant' });
    }
    pendingRead = null;
  }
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
    if (readingFrame) cancelAnimationFrame(readingFrame);
    paintReading();
    page.classList.remove('touch-reading');
    return gesture;
  }
  function ready() {
    return touchDeck.matches && !dialog.open && !page.classList.contains('party-menu-open') && !page.classList.contains('toolbox-open');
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
      pendingRead = Math.max(here.start, Math.min(here.end, origin + dy));
      if (!readingFrame) readingFrame = requestAnimationFrame(paintReading);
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
  if (!link || touchDeck.matches || paused || dialog.open || event.button || event.metaKey || event.ctrlKey ||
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
measureNavigation();

// Animate the selected box from its own position into the centre stage.
{
  const theatre = document.getElementById('toolbox-dialog');
  const scene = theatre.querySelector('.toolbox-scene');
  const veil = theatre.querySelector('.toolbox-veil');
  const exitBox = theatre.querySelector('.toolbox-dismiss');
  const stageArt = exitBox.querySelector('.toolbox-art');
  const items = theatre.querySelector('#toolbox-items');
  const confetti = theatre.querySelector('.toolbox-confetti');
  const palette = ['#d34771','#e8a82d','#8858ad','#469485','#ee8367','#ffcf59'];
  // One short burst; translate and fade only, so it does not shift the layout.
  const paths = [[-121,-76],[-105,-116],[-85,-53],[-73,-133],[-55,-91],[-35,-144],[-22,-108],[-5,-153],
    [16,-125],[24,-80],[43,-143],[64,-105],[81,-70],[100,-117],[123,-66]];
  confetti.replaceChildren(...paths.map(([x,y], i) => {
    const piece = document.createElement('i');
    const ink = palette[i % palette.length];
    const spin = (i % 2 ? 1 : -1) * (180 + (i % 5) * 55);
    piece.style.cssText = '--dx:' + x + 'px;--dy:' + y + 'px;--spin:' + spin +
      'deg;--delay:' + (i % 5) * 17 + 'ms;--paper:' + ink;
    if (i % 3 === 0) piece.classList.add('is-dot');
    return piece;
  }));
  const heading = theatre.querySelector('#toolbox-open-title');
  const root = document.documentElement;
  let source = null, movement = null, closing = false, liftTimer = 0, returnTimer = 0;
  const centre = rect => ({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
  function flightPose() {
    const start = source.querySelector('.toolbox-art').getBoundingClientRect();
    const end = stageArt.getBoundingClientRect();
    const frame = scene.getBoundingClientRect();
    const from = centre(start), to = centre(end);
    scene.style.transformOrigin = (to.x-frame.left) + 'px ' + (to.y-frame.top) + 'px';
    return 'translate(' + (from.x-to.x) + 'px,' + (from.y-to.y) + 'px) scale(' + start.width / end.width + ')';
  }
  function showBox(button, fromPointer) {
    if (theatre.open) return;
    const arriving = journey && sectionStops().find(stop =>
      scrollSections[stop.index].id === 'tecnologias');
    stopSectionJourney();
    if (arriving) window.scrollTo({ top: arriving.start, behavior: 'instant' });
    document.dispatchEvent(new Event('portfolio-freeze-cards'));
    source = button;
    const label = button.querySelector('.toolbox-title').textContent.trim();
    heading.textContent = label;
    exitBox.setAttribute('aria-label', 'Cerrar caja de ' + label);
    items.replaceChildren(document.getElementById('toolbox-' + button.dataset.box).content.cloneNode(true));
    theatre.classList.toggle('has-four-tools', items.childElementCount === 4);
    theatre.classList.toggle('is-pointer-open', fromPointer);
    theatre.showModal();
    root.classList.add('toolbox-open');
    source.classList.add('is-on-stage');
    // Establish the transparent backdrop first, then fade it in.
    getComputedStyle(veil).opacity;
    theatre.classList.add('is-stage-active');
    if (!paused && scene.animate) {
      movement = scene.animate([{transform:flightPose(),opacity:.86},{transform:'none',opacity:1}],
        {duration:420,easing:'cubic-bezier(.22,.72,.24,1)'});
      liftTimer = window.setTimeout(() => theatre.classList.add('is-unboxed'),280);
    } else theatre.classList.add('is-unboxed');
  }
  function closeBox() {
    if (!theatre.open || closing) return;
    closing = true;
    clearTimeout(liftTimer);
    theatre.classList.add('is-toolbox-closing');
    theatre.classList.remove('is-unboxed');
    const pose = getComputedStyle(scene).transform;
    movement?.cancel();
    if (paused || !scene.animate || !source) { theatre.close(); return; }
    // Let the lid settle before flying back. Keep the backdrop alive until
    // the animated box exactly reaches the artwork still reserved in the grid.
    scene.style.transform = pose;
    returnTimer = window.setTimeout(() => {
      if (!theatre.open) return;
      if (paused) { theatre.close(); return; }
      scene.style.removeProperty('transform');
      const destination = flightPose();
      theatre.classList.remove('is-stage-active');
      movement = scene.animate([{transform:pose,opacity:1},{transform:destination,opacity:1}],
        {duration:460,easing:'cubic-bezier(.44,.04,.32,1)',fill:'forwards'});
      movement.finished.then(() => theatre.close(), () => {});
    }, 175);
  }
  document.querySelectorAll('.toolbox-launch').forEach(button =>
    button.addEventListener('click', event => showBox(button, event.detail > 0)));
  theatre.addEventListener('keydown', event => {
    if (event.key === 'Tab') theatre.classList.remove('is-pointer-open');
  });
  exitBox.addEventListener('click', closeBox);
  theatre.addEventListener('click', event => { if (event.target === theatre || event.target === veil) closeBox(); });
  theatre.addEventListener('cancel', event => { event.preventDefault(); closeBox(); });
  theatre.addEventListener('close', () => {
    clearTimeout(liftTimer);
    clearTimeout(returnTimer);
    movement?.cancel();
    movement = null;
    scene.style.removeProperty('transform');
    closing = false;
    theatre.classList.remove('is-unboxed','is-stage-active','is-toolbox-closing','has-four-tools','is-pointer-open');
    root.classList.remove('toolbox-open');
    source?.classList.remove('is-on-stage');
    source?.focus({ preventScroll: true });
    source = null;
  });
}
