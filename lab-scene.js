import { createMorph } from './lab-geometry.js';
import { createRenderer } from './lab-renderer.js';

const stage = document.querySelector('.lab-stage');
const canvas = stage.querySelector('canvas');
const poster = stage.querySelector('.lab-poster');
const choices = document.querySelector('.lab-shapes');
const buttons = [...choices.querySelectorAll('button')];
const reset = document.getElementById('lab-reset');
const instruction = document.getElementById('lab-instruction');
const technique = document.getElementById('lab-tech');
const shapes = ['esfera', 'cubo', 'anillos'];
const defaultYaw = -.52;
const defaultPitch = .34;
const defaultLight = 1.15;
const morph = createMorph();

let renderer;
let initialized = false;
let visible = false;
let paused = document.body.classList.contains('paused');
let selected = 0;
let frame = null;
let previous = null;
let dirty = true;
let needsResize = true;
let entrance = paused ? 1 : 0;
let yaw = defaultYaw;
let pitch = defaultPitch;
let light = defaultLight;
let throwX = 0;
let throwY = 0;
let pointer = null;

const bound = (value, limit) => Math.min(limit, Math.max(-limit, value));

function renderMode(nextRenderer) {
  renderer = nextRenderer;
  stage.dataset.renderer = renderer ? 'webgl' : 'static';
  stage.tabIndex = renderer ? 0 : -1;
  reset.disabled = !renderer;
  if (!renderer) showPoster();
  instruction.textContent = renderer
    ? 'Arrastra para girar. Elige otra forma.'
    : 'Elige otra forma para ver su vista estática.';
  technique.textContent = renderer ? 'WebGL2 · geometría implícita' : 'Vista estática · render de WebGL2';
  dirty = needsResize = true;
}

function initRenderer() {
  initialized = true;
  try {
    renderMode(createRenderer(canvas));
  } catch (error) {
    console.warn('Laboratorio visual: no se pudo iniciar WebGL2.', error);
    renderMode(null);
  }
  schedule();
}

function schedule() {
  if (frame !== null || !renderer || !visible || document.hidden) return;
  if (dirty || !paused || morph.active) frame = requestAnimationFrame(draw);
}

function stop() {
  if (frame !== null) cancelAnimationFrame(frame);
  frame = previous = null;
}

function advanceEntrance(delta) {
  entrance = Math.min(1, entrance + delta / 1.15);
}

function draw(time) {
  frame = null;
  if (!renderer || !visible || document.hidden) return;
  const delta = previous === null ? 0 : Math.min(.05, (time - previous) / 1000);
  previous = time;

  if (needsResize) {
    renderer.resize(canvas.clientWidth, canvas.clientHeight, devicePixelRatio);
    needsResize = false;
  }
  if (!paused) {
    advanceEntrance(delta);
    light = (light + delta * .54) % (Math.PI * 8);
    if (!pointer?.dragging) {
      yaw += delta * (.155 + throwX);
      pitch = bound(pitch + delta * throwY, 1.22);
      const damping = Math.exp(-delta * 12);
      throwX *= damping;
      throwY *= damping;
    }
  }
  morph.advance(delta);
  renderer.draw(morph.weights, yaw, pitch, light, entrance);
  dirty = false;
  schedule();
}

function invalidate() {
  dirty = true;
  schedule();
}

function showPoster() {
  const path = `assets/lab-${shapes[selected]}.webp`;
  if (poster.getAttribute('src') !== path) poster.src = path;
}

function select(index) {
  if (index === selected) return;
  selected = index;
  morph.select(index, Boolean(renderer && visible && !document.hidden && !paused));
  buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  if (!renderer) showPoster();
  invalidate();
}

function rotate(x, y) {
  yaw += x;
  pitch = bound(pitch + y, 1.22);
  invalidate();
}

function endPointer(event) {
  if (!pointer || (event && pointer.id !== event.pointerId)) return;
  const moving = pointer.dragging && event?.type === 'pointerup' &&
    event.timeStamp - pointer.time < 85 && !paused;
  throwX = moving ? pointer.speedX : 0;
  throwY = moving ? pointer.speedY : 0;
  const id = pointer.id;
  pointer = null;
  stage.classList.remove('is-dragging');
  if (stage.hasPointerCapture(id)) stage.releasePointerCapture(id);
}

stage.addEventListener('pointerdown', (event) => {
  if (!renderer || !event.isPrimary || event.button !== 0 || pointer) return;
  const dragging = event.pointerType !== 'touch';
  pointer = {
    id: event.pointerId, dragging, x: event.clientX, y: event.clientY,
    time: event.timeStamp, speedX: 0, speedY: 0
  };
  throwX = throwY = 0;
  if (dragging) {
    stage.setPointerCapture(event.pointerId);
    stage.classList.add('is-dragging');
  }
});

stage.addEventListener('pointermove', (event) => {
  if (!pointer || pointer.id !== event.pointerId) return;
  const dx = event.clientX - pointer.x;
  const dy = event.clientY - pointer.y;
  if (!pointer.dragging) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 7) return;
    if (Math.abs(dy) >= Math.abs(dx)) {
      endPointer();
      return;
    }
    pointer.dragging = true;
    stage.setPointerCapture(event.pointerId);
    stage.classList.add('is-dragging');
  }
  const scale = 4.2 / Math.max(260, Math.min(stage.clientWidth, stage.clientHeight));
  const elapsed = Math.max(.012, (event.timeStamp - pointer.time) / 1000);
  const x = dx * scale;
  const y = dy * scale;
  pointer.speedX = bound(x / elapsed, 3.2);
  pointer.speedY = bound(y / elapsed, 2.6);
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.time = event.timeStamp;
  rotate(x, y);
});

for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  stage.addEventListener(event, endPointer);
}
// A touch can leave before the horizontal gesture has earned pointer capture.
stage.addEventListener('pointerleave', (event) => {
  if (!pointer?.dragging) endPointer(event);
});

stage.addEventListener('keydown', (event) => {
  const turns = {
    ArrowLeft: [-.19, 0], ArrowRight: [.19, 0],
    ArrowUp: [0, -.19], ArrowDown: [0, .19]
  };
  if (!renderer || !Object.hasOwn(turns, event.key)) return;
  event.preventDefault();
  rotate(...turns[event.key]);
});

choices.disabled = false;
buttons.forEach((button, i) => button.addEventListener('click', () => select(i)));
reset.addEventListener('click', () => {
  endPointer();
  yaw = defaultYaw;
  pitch = defaultPitch;
  light = defaultLight;
  invalidate();
});

document.addEventListener('portfolio-motion-change', () => {
  paused = document.body.classList.contains('paused');
  stop();
  if (paused) {
    entrance = 1;
    throwX = throwY = 0;
    morph.finish();
  }
  invalidate();
});

canvas.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  stop();
  endPointer();
  entrance = 1;
  morph.finish();
  renderMode(null);
});
canvas.addEventListener('webglcontextrestored', initRenderer);

new ResizeObserver(() => {
  needsResize = true;
  invalidate();
}).observe(canvas);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting && entry.intersectionRatio > 0;
  if (!visible) {
    stop();
    endPointer();
    return;
  }
  if (!initialized) initRenderer();
  else schedule();
}).observe(stage);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stop();
    endPointer();
  } else {
    previous = null;
    schedule();
  }
});
