'use strict';
const list = document.getElementById('project-list');
const projects = window.portfolioProjects ?? [];
function setProjectTitle(heading, project) {
  heading.classList.toggle('project-title--nycom', Boolean(project.edition));
  if (!project.edition) {
    heading.textContent = project.title;
    return;
  }
  const logo = new Image(499, 44);
  logo.src = 'assets/nycom-os-wordmark.svg';
  logo.alt = 'NYCOM OS';
  logo.decoding = 'async';
  const edition = document.createElement('span');
  edition.textContent = project.edition;
  logo.addEventListener('error', () => {
    if (logo.parentNode !== heading) return;
    heading.classList.remove('project-title--nycom');
    heading.textContent = project.title;
  }, {once: true});
  heading.replaceChildren(logo, document.createTextNode(' '), edition);
}
// Keep the source screenshots untouched. Overlay the exact wordmark only on the old branding area.
function brandedShot(shot, cover = false) {
  const logo = shot.brand === 'windows' ? 'nycom-os-wordmark.svg' : 'nycom-os-wordmark-light.svg';
  return `<div class="tpv-shot tpv-shot--${shot.brand}${cover ? ' tpv-shot--cover' : ''}"><img class="tpv-shot-image" src="${shot.src}" alt="${shot.alt}" width="${shot.width}" height="${shot.height}" loading="lazy" decoding="async"><span class="tpv-shot-brand" aria-hidden="true"><img src="assets/${logo}" width="499" height="44" alt="" decoding="async"><b>TPV</b></span></div>`;
}
function bindCarouselDrag(surface, moveSlide, tapSlide) {
  let drag = null;
  let suppressClickUntil = 0;
  surface.addEventListener('pointerdown', event => {
    if (!event.isPrimary) { drag = null; surface.classList.remove('is-dragging'); return; }
    if (event.button !== 0) return;
    suppressClickUntil = 0;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, horizontal: false };
  });
  surface.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId || drag.horizontal) return;
    const dx = Math.abs(event.clientX - drag.x);
    const dy = Math.abs(event.clientY - drag.y);
    if (dy > 12 && dy >= dx) { drag = null; return; }
    if (dx < 12 || dx <= dy * 1.25) return;
    drag.horizontal = true;
    surface.setPointerCapture(event.pointerId);
    surface.classList.add('is-dragging');
  });
  surface.addEventListener('pointerup', event => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const enough = Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(event.clientY - drag.y) * 1.25;
    if (drag.horizontal || enough) suppressClickUntil = performance.now() + 450;
    const tap = tapSlide && event.pointerType === 'touch' && !drag.horizontal &&
      Math.hypot(dx, event.clientY - drag.y) <= 8;
    drag = null;
    surface.classList.remove('is-dragging');
    if (enough) moveSlide?.(dx < 0 ? 1 : -1);
    else if (tap) { suppressClickUntil = performance.now() + 450; tapSlide(); }
  });
  for (const type of ['pointercancel', 'pointerleave', 'lostpointercapture']) {
    surface.addEventListener(type, event => {
      if (drag?.id !== event.pointerId || (type === 'pointerleave' && drag.horizontal)) return;
      drag = null;
      surface.classList.remove('is-dragging');
    });
  }
  surface.addEventListener('dragstart', event => event.preventDefault());
  surface.addEventListener('click', event => {
    if (event.detail === 0 || performance.now() >= suppressClickUntil) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
}

function renderProjectCarousel(gallery, shots) {
  let current = -1;
  const viewer = document.createElement('dialog');
  viewer.className = 'tpv-viewer';
  viewer.setAttribute('aria-label', 'Capturas ampliadas de NYCOM OS TPV');
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'tpv-viewer-close';
  close.setAttribute('aria-label', 'Cerrar captura ampliada');
  close.textContent = '×';
  close.autofocus = true;
  close.addEventListener('click', () => viewer.close());
  bindCarouselDrag(close, null, () => viewer.close());

  const inline = buildCarousel(false);
  const expanded = buildCarousel(true);
  viewer.append(close, expanded.figure, expanded.dots);
  gallery.replaceChildren(inline.figure, inline.dots, viewer);
  selectSlide(0);

  function buildCarousel(isExpanded) {
    const figure = document.createElement('figure');
    const stage = document.createElement(isExpanded ? 'div' : 'button');
    stage.className = 'tpv-carousel-stage';
    stage.id = isExpanded ? 'tpv-carousel-expanded' : 'tpv-carousel-slide';
    const openViewer = () => {
      if (viewer.open) return;
      paint(expanded);
      viewer.showModal();
    };
    if (!isExpanded) {
      stage.type = 'button';
      stage.addEventListener('click', openViewer);
    }
    const label = document.createElement('figcaption');
    label.className = 'tpv-carousel-status';
    label.setAttribute('aria-live', 'polite');
    figure.append(stage, label);
    const dots = document.createElement('div');
    dots.className = 'tpv-carousel-dots';
    dots.setAttribute('role', 'group');
    dots.setAttribute('aria-label', 'Capturas del TPV');
    const buttons = shots.map((shot, index) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.setAttribute('aria-label', `Captura ${index + 1} de ${shots.length}: ${shot.caption}`);
      dot.setAttribute('aria-controls', stage.id);
      dot.addEventListener('click', () => selectSlide(index));
      bindCarouselDrag(dot, null, () => selectSlide(index));
      return dot;
    });
    dots.append(...buttons);
    bindCarouselDrag(stage, step => selectSlide((current + step + shots.length) % shots.length),
      isExpanded ? null : openViewer);
    return { figure, stage, label, dots, buttons, isExpanded };
  }

  function paint(carousel) {
    const shot = shots[current];
    carousel.stage.innerHTML = brandedShot(shot);
    if (!carousel.isExpanded) carousel.stage.setAttribute('aria-label', `Ampliar captura: ${shot.caption}`);
    carousel.label.textContent = shot.caption;
    carousel.buttons.forEach((dot, i) => dot.setAttribute('aria-pressed', String(i === current)));
  }
  function selectSlide(index) {
    if (index === current) return;
    current = index;
    paint(inline);
    if (viewer.open) paint(expanded);
  }
  viewer.addEventListener('close', () => inline.stage.focus({preventScroll: true}));
}
projects.forEach((p, i) => {
  const article = document.createElement('article');
  article.className = 'project project--' + p.kind + (i === 0 ? ' project--featured' : '');
  const cover = p.shots ? brandedShot({src: p.image, alt: p.imageAlt, width: p.imageWidth, height: p.imageHeight, brand: 'sidebar'}, true) : `<img class="project-shot" src="${p.image}" alt="${p.imageAlt}" width="${p.imageWidth}" height="${p.imageHeight}" loading="lazy" decoding="async">`;
  article.innerHTML = `<figure class="project-media"><div class="project-frames">${cover}</div><figcaption>${p.caption}</figcaption></figure><div class="project-info"><p class="project-category">${p.category}</p><h3></h3><p class="project-summary">${p.subtitle}</p><div class="tags">${p.tags.map((t) => `<span class="tag">${t}</span>`).join('')}</div><button type="button" aria-label="Ver proyecto: ${p.title}"><img src="assets/project-button-open.webp?v=2" width="560" height="213" alt="" decoding="async"></button></div>`;
  setProjectTitle(article.querySelector('h3'), p);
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
  setProjectTitle(document.getElementById('dialog-title'), p);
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
  const gallery = document.getElementById('dialog-gallery');
  gallery.classList.toggle('has-tpv-carousel', Boolean(p.shots));
  if (p.shots) {
    renderProjectCarousel(gallery, p.shots);
  } else {
    const figure = document.createElement('figure');
    const image = new Image(p.imageWidth, p.imageHeight);
    image.src = p.image;
    image.alt = p.imageAlt;
    image.decoding = 'async';
    const label = document.createElement('figcaption');
    label.textContent = p.caption;
    figure.append(image, label);
    gallery.replaceChildren(figure);
  }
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

// Follow the finger inside tall cards and only damp movement past an edge.
{
  const page = document.documentElement;
  const footer = document.querySelector('footer');
  const bound = (value, min, max) => Math.max(min, Math.min(max, value));
  let touch = null;
  let measureFrame = 0, dragFrame = 0, settleFrame = 0, nextY = null;
  function paintDrag() {
    dragFrame = 0;
    if (nextY === null) return;
    if (Math.abs(window.scrollY - nextY) >= 1) window.scrollTo({ top: nextY, behavior: 'instant' });
    nextY = null;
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
  function ready() {
    return touchDeck.matches && !dialog.open && !page.classList.contains('party-menu-open') && !page.classList.contains('toolbox-open');
  }
  function stopIndex(stops, y) {
    const distance = stop => Math.abs(y - bound(y, stop.start, stop.end));
    return stops.reduce((best, stop, index) => distance(stop) < distance(stops[best]) ? index : best, 0);
  }
  function completeScroll() {
    settleFrame = 0;
    if (!touch?.dragging) page.classList.remove('touch-reading');
  }
  function settleTo(y, duration, easing, onComplete) {
    if (settleFrame) cancelAnimationFrame(settleFrame);
    const from = window.scrollY;
    if (paused || Math.abs(y - from) < 1) {
      window.scrollTo({ top: y, behavior: 'instant' });
      completeScroll();
      onComplete?.();
      return;
    }
    const start = performance.now();
    function settle(now) {
      if (!ready()) { completeScroll(); return; }
      const t = bound((now - start) / duration, 0, 1);
      const top = from + (y - from) * easing(t);
      window.scrollTo({ top, behavior: 'instant' });
      if (t < 1) settleFrame = requestAnimationFrame(settle);
      else {
        completeScroll();
        onComplete?.();
      }
    }
    settleFrame = requestAnimationFrame(settle);
  }
  const easeOut = t => 1 - (1 - t) ** 3;
  const easeAcross = t => t * t * (3 - 2 * t);
  function release(gesture, allowChange) {
    if (!gesture?.dragging) return;
    const stops = touchStops();
    const found = stops.findIndex(stop => stop.element === gesture.element);
    const index = found < 0 ? stopIndex(stops, window.scrollY) : found;
    const here = stops[index];
    const raw = gesture.anchor + gesture.delta;
    const pastEnd = raw - here.end, pastStart = here.start - raw;
    const threshold = bound(innerHeight * .11, 76, 96);
    if (allowChange && pastEnd >= threshold && stops[index + 1]) {
      settleTo(stops[index + 1].start, 430, easeAcross);
    } else if (allowChange && pastStart >= threshold && stops[index - 1]) {
      settleTo(stops[index - 1].end, 430, easeAcross);
    } else {
      const now = performance.now();
      const last = gesture.samples.at(-1), first = gesture.samples[0];
      // Only carry momentum inside the current section, never into the next.
      const speed = allowChange && now - last.time < 75
        ? (last.delta - first.delta) / Math.max(16, last.time - first.time) : 0;
      const carry = pastEnd > 0 || pastStart > 0 ? 0 : bound(speed * 95, -115, 115);
      settleTo(bound(raw + carry, here.start, here.end), carry ? 285 : 230, easeOut);
    }
  }
  function clearDrag() {
    const gesture = touch;
    touch = null;
    if (dragFrame) cancelAnimationFrame(dragFrame);
    paintDrag();
    return gesture;
  }
  window.addEventListener('touchstart', event => {
    const interrupted = clearDrag();
    if (!ready() || event.touches.length !== 1 ||
        event.target.closest?.('input, textarea, select, [contenteditable], [role="slider"]')) {
      release(interrupted, false);
      return;
    }
    // Leave an in-progress landing alone on a tap. A fresh vertical drag takes over.
    const finger = event.touches[0];
    touch = { id: finger.identifier, x: finger.clientX, y: finger.clientY, dragging: false };
  }, { passive: true });
  window.addEventListener('touchmove', event => {
    if (!touch) return;
    if (!ready() || event.touches.length !== 1 || !event.cancelable) {
      release(clearDrag(), false);
      return;
    }
    const finger = event.touches[0];
    if (finger.identifier !== touch.id) return;
    const delta = touch.y - finger.clientY;
    const dx = finger.clientX - touch.x;
    const now = performance.now();
    if (!touch.dragging) {
      if (Math.max(Math.abs(delta), Math.abs(dx)) < 4) return;
      if (Math.abs(dx) * 1.15 >= Math.abs(delta)) { clearDrag(); return; }
      if (settleFrame) cancelAnimationFrame(settleFrame);
      settleFrame = 0;
      const stops = touchStops(), y = window.scrollY;
      const index = stopIndex(stops, y);
      const here = stops[index];
      const anchor = bound(y, here.start, here.end);
      Object.assign(touch, { dragging: true, anchor, offset: y - anchor, element: here.element,
        start: here.start, end: here.end,
        upRoom: Math.max(0, here.start - (stops[index - 1]?.end ?? here.start)),
        downRoom: Math.max(0, (stops[index + 1]?.start ?? here.end) - here.end),
        samples: [{ delta: 0, time: now - 16 }] });
      page.classList.add('touch-reading');
    }
    event.preventDefault();
    touch.delta = delta;
    touch.samples.push({ delta, time: now });
    while (touch.samples.length > 2 && now - touch.samples[0].time > 90) touch.samples.shift();
    const raw = touch.anchor + delta;
    const edge = bound(raw, touch.start, touch.end);
    const pull = raw - edge;
    const room = pull > 0 ? touch.downRoom : touch.upRoom;
    // Small elastic preview instead of a dead stop. Never travel beyond one edge.
    const limit = Math.min(42, room * .7);
    const peek = limit ? pull * .45 / (1 + Math.abs(pull) * .45 / limit) : 0;
    const offset = touch.offset * Math.max(0, 1 - Math.abs(delta) / 80);
    nextY = edge + (paused ? 0 : peek + offset);
    if (!dragFrame) dragFrame = requestAnimationFrame(paintDrag);
  }, { passive: false });
  window.addEventListener('touchend', event => {
    const finished = clearDrag();
    const finger = [...event.changedTouches].find(point => point.identifier === finished?.id);
    release(finished, ready() && !event.touches.length && !!finger);
  }, { passive: true });
  window.addEventListener('touchcancel', () => release(clearDrag(), false), { passive: true });
  document.querySelector('.hero-scroll.hero-cutout[href^="#"]')?.addEventListener('click', event => {
    if (!ready() || event.defaultPrevented || event.button || event.metaKey ||
        event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.currentTarget;
    const section = document.getElementById(link.hash.slice(1));
    const destination = touchStops().find(stop => stop.element === section);
    if (!destination) return;
    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    page.classList.add('touch-reading');
    const endFocus = event.detail === 0 ? () => {
      if (!section.hasAttribute('tabindex')) section.setAttribute('tabindex', '-1');
      section.focus({preventScroll: true});
    } : undefined;
    settleTo(destination.start, 430, easeAcross, endFocus);
  });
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
