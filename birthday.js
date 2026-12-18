(() => {
  const stage = document.querySelector('.balloon-stage');
  if (!stage) return;
  const firstCard = document.querySelector(".birthday-deck > .birthday-card");

  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const touch = matchMedia('(hover: none) and (pointer: coarse)');
  // Stable per-letter variation: adjacent letters do not share a phase or period.
  const variant = (i, k) => {
    let n = Math.imul(i + 11, 0x45d9f3b) ^ Math.imul(k + 37, 0x27d4eb2d);
    n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const letters = Array.from(stage.querySelectorAll('.balloon-letter'), (el, i) => ({
    el, i, x: 0, y: 0, vx: 0, vy: 0, cx: 0, cy: 0, w: 0, h: 0, compression: 0, pressure: 0, lastOpacity: null,
    liftPhase: variant(i, 0) * 2 * Math.PI, liftRate: .66 + variant(i, 1) * 1.03,
    liftRange: 2.4 + variant(i, 2) * 2.6,
    driftPhase: variant(i, 3) * 2 * Math.PI, driftRate: .58 + variant(i, 4) * .63,
    turnPhase: variant(i, 5) * 2 * Math.PI, turnRate: .61 + variant(i, 6) * .92,
    landDelay: variant(i, 7) * .12, landStrength: 28 + variant(i, 8) * 9
  }));
  const rows = Array.from(stage.querySelectorAll('.balloon-word'), row =>
    letters.filter(letter => letter.el.parentNode === row));
  let raf = 0, idleTimer = 0, coverFrame = 0, last = 0, age = 0;
  let activeUntil = performance.now() + 4700, onScreen = true;
  let width = 0, height = 0, mobileRise = 0, coveredAtY = window.scrollY;
  let entered = false, pointer = null, tapUntil = 0, covered = false;

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const ease = t => t * t * t * (t * (6 * t - 15) + 10);
  const shouldRun = () => !media.matches && !document.body.classList.contains('paused') && onScreen && !covered && !document.hidden;

  function measure() {
    // All coordinates are in stage space, independent of animated transforms.
    const origin = stage.getBoundingClientRect();
    const parent = letters[0]?.el.offsetParent?.getBoundingClientRect() ?? origin;
    width = stage.clientWidth;
    height = stage.clientHeight;
    mobileRise = Math.min(420, Math.max(height + 175, innerHeight * .48));
    for (const b of letters) {
      b.w = b.el.offsetWidth;
      b.h = b.el.offsetHeight;
      b.cx = b.el.offsetLeft + parent.left - origin.left + b.w * .5;
      b.cy = b.el.offsetTop + parent.top - origin.top + b.h * .53;
    }
  }

  const sideFor = b => b.i % 2 ? 1 : -1;

  function pushFromGrab(dt) {
    if (!held) return;
    const { balloon: hand, priorX, priorY, dx, dy } = held;
    const x = hand.cx + hand.x + hand.fx + priorX + dx;
    const y = hand.cy + hand.y + hand.fy + priorY + dy;
    const fromX = held.contactX ?? x, fromY = held.contactY ?? y;
    const sx = x - fromX, sy = y - fromY;
    held.contactX = x;
    held.contactY = y;
    let touching = 0;
    for (const b of letters) {
      if (b === hand) continue;
      const rx = (hand.w + b.w) * .46;
      const ry = (hand.h + b.h) * .30;
      if (!rx || !ry) continue;
      const bx = b.cx + b.x + b.fx, by = b.cy + b.y + b.fy;
      const ax = (bx - fromX) / rx, ay = (by - fromY) / ry;
      const ux = sx / rx, uy = sy / ry;
      // Check the whole pointer path, so a quick swipe cannot skip a balloon.
      const speed2 = ux * ux + uy * uy;
      const t = speed2 > .00001 ? clamp((ax * ux + ay * uy) / speed2, 0, 1) : 0;
      const ex = (bx - x) / rx, ey = (by - y) / ry;
      const end2 = ex * ex + ey * ey;
      const nx = ax - t * ux, ny = ay - t * uy;
      const closest2 = nx * nx + ny * ny;
      if (closest2 >= 1) continue;
      const flag = 1 << b.i;
      if (end2 < 1) touching |= flag;
      const swept = end2 >= 1;
      let pushX = swept ? sx : bx - x, pushY = swept ? sy : by - y;
      let length = Math.hypot(pushX, pushY);
      if (length < 1) {
        pushX = sx; pushY = sy; length = Math.hypot(sx, sy);
      }
      if (length < .1) continue;
      const overlap = 1 - Math.sqrt(swept ? closest2 : end2);
      const closing = Math.max(0, (sx * pushX + sy * pushY) / length / Math.max(dt, .012));
      const hit = !(held.touching & flag) || swept ? Math.min(125, overlap * 42 + closing * .21) : 0;
      const force = hit + overlap * 132 * dt;
      const normalX = pushX / length, normalY = pushY / length;
      b.vx += normalX * force;
      b.vy += normalY * force;
      if (!swept) {
        const give = Math.min(4, overlap * Math.min(rx, ry) * .16);
        b.x += normalX * give;
        b.y += normalY * give;
      }
      b.compression = Math.max(b.compression, Math.min(.055, overlap * .095));
    }
    held.touching = touching;
  }

  let portraitNotified = false;
  function notifyPortrait() {
    if (portraitNotified) return;
    portraitNotified = true;
    document.documentElement.dataset.balloonReady = 'true';
    document.dispatchEvent(new Event('portfolio-balloon-ready'));
  }

  function tick(now) {
    raf = 0;
    if (!shouldRun()) { last = 0; return; }
    const phone = touch.matches;
    const interval = last ? (now - last) / 1000 : 1 / 60;
    // Keep the rise on real time on phones, even when frames are dropped.
    const elapsed = Math.min(interval, phone ? .25 : .09);
    const dt = Math.min(elapsed, phone ? .05 : .032);
    last = now;
    age += elapsed;
    const t = age;
    const touchExpired = pointer?.touch && now > tapUntil;
    if (touchExpired) pointer = null;
    for (const b of letters) {
      const delay = phone ? 0
        : b.i % 5 * .065 + (b.i >= 8 ? .105 : 0);
      const progress = entered ? 1 : clamp((t - delay) / (phone ? 1.23 : 1.48), 0, 1);
      // One continuous transform: the drift is already active as the flight settles.
      const flight = phone ? (1 - progress) ** 2 * (1 + 1.35 * progress) : 1 - ease(progress);
      const side = sideFor(b);
      b.fx = side * (phone ? Math.min(width * .072, 38) : Math.min(width * .105, 78)) * flight;
      b.fy = (phone ? mobileRise : Math.min(290, height * .9 + 140)) * (.79 + b.i % 4 * .07) * flight;
      b.land = 0;
      if (phone && t > .78 && t < 2.03) {
        // Blend a small overshoot into the rise itself. The envelope has zero
        // velocity at its ends, so the existing drift never needs to restart.
        const u = clamp((t - .78 - b.landDelay) / 1.12, 0, 1);
        const edge = u * (1 - u);
        const wave = 16 * edge * edge * (1 - 2 * u);
        b.land = wave * b.landStrength * (wave > 0 ? 1 : .34);
        b.fy -= b.land;
        b.fx += side * b.land * .22;
      }
      b.progress = progress;
      b.compression *= Math.exp(-dt * 11);
      const bob = phone ? Math.sin(t * b.liftRate + b.liftPhase) * Math.min(b.liftRange, b.h * .08)
        : Math.sin(t * 1.18 + b.i * .79) * Math.min(4, b.h * .065);
      const sway = Math.sin(phone ? t * b.driftRate + b.driftPhase : t * .93 + b.i * .94) * 1.65;
      b.vx += ((sway - b.x) * 20 - b.vx * 4.65) * dt;
      b.vy += ((bob - b.y) * 24 - b.vy * 5.2) * dt;

      if (pointer && flight < .18) {
        const dx = b.cx + b.x - pointer.x;
        const dy = b.cy + b.y - pointer.y;
        const radius = clamp(b.w * 1.18, 30, 106);
        const distance = Math.hypot(dx, dy * .77);
        if (distance < radius) {
          const force = (1 - distance / radius) ** 2 * 1490;
          b.pressure += (1 - b.pressure) * Math.min(1, dt * 13);
          const applied = force * b.pressure;
          b.vx += (Math.abs(dx) < 6 ? pointer.dir * .82 : dx / Math.max(distance, 1)) * applied * dt;
          b.vy += clamp(dy / Math.max(distance, 1), -1, 1) * applied * .46 * dt;
        }
      }
      b.pressure *= Math.exp(-dt * 3);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }

    pushFromGrab(dt);

    // Adjacent balloons keep their order and exchange momentum on contact.
    if (t > .92 || entered) {
      for (let pass = 0; pass < 3; pass++) for (const row of rows) {
        for (let i = 1; i < row.length; i++) {
          const a = row[i-1], b = row[i];
          if (a === held?.balloon || b === held?.balloon) continue;
          if (Math.abs(a.cy + a.y - b.cy - b.y) > Math.min(a.h,b.h) * .55) continue;
          const minGap = (a.w + b.w) * (phone ? .486 : .474);
          const overlap = minGap - (b.cx + b.x - a.cx - a.x);
          if (overlap <= 0) continue;
          a.x -= overlap * .47; b.x += overlap * .47;
          if (pass === 0) {
            const rub = clamp((b.vy - a.vy) * .19, -20, 20);
            a.vy += rub; b.vy -= rub;
            const squeeze = clamp(overlap / Math.min(a.w,b.w) * .46, 0, .058);
            a.compression = Math.max(a.compression, squeeze);
            b.compression = Math.max(b.compression, squeeze);
          }
          const closing = a.vx - b.vx;
          if (closing > 0) {
            const impulse = closing * .535;
            a.vx -= impulse; b.vx += impulse;
          }
        }
      }
    }

    for (const b of letters) {
      const limit = clamp(b.w * .50, 11, 42);
      b.x = clamp(b.x, Math.max(-limit, b.w*.43 - b.cx), Math.min(limit, width - b.cx - b.w*.43));
      b.y = clamp(b.y, -21, 21);
      const tilt = Math.sin(phone ? t * b.turnRate + b.turnPhase : t * 1.15 + b.i * 1.9) * 1.9 + clamp(b.vx * .04, -9, 9);
      const flightTilt = b.fx * (phone ? .13 : .20) - sideFor(b) * b.land * .14;
      const squash = phone ? b.compression * .3 : b.compression;
      b.el.style.transform = 'translate3d(' + (b.x+b.fx).toFixed(2) + 'px,' + (b.y+b.fy).toFixed(2) + 'px,0) rotate(' + (tilt+flightTilt).toFixed(2) + 'deg) scale(' + (1-squash).toFixed(3) + ',' + (1+squash*.4).toFixed(3) + ')';
      if (!entered) {
        const opacity = ease(clamp(b.progress * 2.45, 0, 1));
        if (opacity !== b.lastOpacity) {
          b.lastOpacity = opacity;
          b.el.style.opacity = String(opacity);
        }
      }
    }
    if (!entered && age >= (phone ? 1.25 : 2.0)) {
      entered = true;
      for (const b of letters) b.el.style.removeProperty('opacity');
    }
    if (!portraitNotified && age >= (phone ? 2.03 : 2.0)) notifyPortrait();
    if (entered && now >= activeUntil) {
      // Smooth idle sway at about 30 fps without a second callback just to skip a frame.
      idleTimer = window.setTimeout(() => {
        idleTimer = 0;
        if (shouldRun()) raf = requestAnimationFrame(tick);
      }, 17);
    } else raf = requestAnimationFrame(tick);
  }

  function update() {
    clearTimeout(idleTimer);
    idleTimer = 0;
    cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
    if (media.matches || document.body.classList.contains('paused')) {
      entered = true;
      notifyPortrait();
      pointer = null;
      for (const b of letters) {
        b.x = b.y = b.vx = b.vy = b.compression = b.pressure = 0;
        b.el.style.removeProperty('transform');
        b.el.style.removeProperty('opacity');
      }
    } else if (shouldRun()) {
      measure();
      raf = requestAnimationFrame(tick);
    }
  }

  function point(event, touch = false) {
    if (!shouldRun() || held) return;
    const rect = stage.getBoundingClientRect();
    const x = event.clientX - rect.left;
    pointer = { x, y: event.clientY - rect.top, dir: Math.sign(x - (pointer?.x ?? x - 1)) || pointer?.dir || 1, touch };
    activeUntil = performance.now() + 1900;
    if (touch) tapUntil = performance.now() + 180;
    clearTimeout(idleTimer);
    idleTimer = 0;
    if (!raf) raf = requestAnimationFrame(tick);
  }

  // The decoration follows a deliberate grab, without claiming normal mobile swipes.
  const hero = stage.closest('.hero-intro');
  let held = null, pending = null, holdTimer = 0, dragFrame = 0;

  const canGrab = () => entered && !!hero && shouldRun() &&
    !document.documentElement.classList.contains('party-menu-open');
  function clearPending() {
    clearTimeout(holdTimer);
    pending = null;
  }
  function grab(el, id, type, x, y) {
    if (!canGrab() || held) return;
    const rect = el.getBoundingClientRect();
    const area = hero.getBoundingClientRect();
    const [priorX = 0, priorY = 0] = getComputedStyle(el).translate
      .split(' ').map(value => parseFloat(value) || 0);
    held = {
      el, id, type, x, y, priorX, priorY, dx: 0, dy: 0,
      balloon: letters.find(b => b.el === el), touching: 0,
      left: Math.max(area.left, 0) + 6 - rect.left,
      right: Math.min(area.right, innerWidth) - 6 - rect.right,
      top: Math.max(area.top, 0) + 8 - rect.top,
      bottom: Math.min(area.bottom, innerHeight) - 8 - rect.bottom
    };
    pointer = null;
    held.contactX = held.balloon.cx + held.balloon.x + held.balloon.fx + priorX;
    held.contactY = held.balloon.cy + held.balloon.y + held.balloon.fy + priorY;
    el.classList.remove('balloon-returning');
    el.style.translate = `${priorX}px ${priorY}px`;
    el.classList.add('balloon-held');
  }
  function moveGrab(x, y) {
    if (!held) return;
    activeUntil = performance.now() + 260;
    held.dx = clamp(x - held.x, Math.min(held.left, 0), Math.max(held.right, 0));
    held.dy = clamp(y - held.y, Math.min(held.top, 0), Math.max(held.bottom, 0));
    if (dragFrame) return;
    dragFrame = requestAnimationFrame(() => {
      dragFrame = 0;
      if (held) held.el.style.translate = `${held.priorX + held.dx}px ${held.priorY + held.dy}px`;
    });
  }
  function releaseGrab() {
    clearPending();
    if (!held) return;
    const { el } = held;
    held = null;
    cancelAnimationFrame(dragFrame);
    dragFrame = 0;
    el.classList.remove('balloon-held');
    el.classList.add('balloon-returning');
    el.style.removeProperty('translate');
  }
  stage.addEventListener('pointerdown', event => {
    const el = event.target.closest('.balloon-letter');
    if (!el || event.pointerType === 'touch' || event.button || !canGrab()) return;
    event.preventDefault();
    grab(el, event.pointerId, 'pointer', event.clientX, event.clientY);
    if (held?.id === event.pointerId) el.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointermove', event => {
    if (held?.type === 'pointer' && held.id === event.pointerId)
      moveGrab(event.clientX, event.clientY);
  }, {passive: true});
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    stage.addEventListener(type, event => {
      if (held?.type === 'pointer' && held.id === event.pointerId) releaseGrab();
    });
  }
  stage.addEventListener('touchstart', event => {
    clearPending();
    const el = event.target.closest('.balloon-letter');
    if (!el || event.touches.length !== 1 || !canGrab()) return;
    const finger = event.touches[0];
    pending = { el, id: finger.identifier, x: finger.clientX, y: finger.clientY };
    holdTimer = window.setTimeout(() => {
      const start = pending;
      clearPending();
      if (start) grab(start.el, start.id, 'touch', start.x, start.y);
    }, 215);
  }, {passive: true});
  stage.addEventListener('touchmove', event => {
    const drag = held?.type === 'touch' ? held : pending;
    if (!drag) return;
    if (event.touches.length !== 1) { releaseGrab(); return; }
    const finger = event.touches[0];
    if (finger.identifier !== drag.id) return;
    if (held?.type !== 'touch') {
      if (Math.hypot(finger.clientX - drag.x, finger.clientY - drag.y) > 8) clearPending();
      return;
    }
    if (!event.cancelable) { releaseGrab(); return; }
    event.preventDefault();
    event.stopImmediatePropagation();
    moveGrab(finger.clientX, finger.clientY);
  }, {capture: true, passive: false});
  for (const type of ['touchend', 'touchcancel']) {
    window.addEventListener(type, event => {
      if (pending || (held?.type === 'touch' &&
          (type === 'touchcancel' || [...event.changedTouches].some(p => p.identifier === held.id)))) releaseGrab();
    }, {capture: true, passive: true});
  }
  stage.addEventListener('contextmenu', event => {
    if ((held || pending) && event.target.closest('.balloon-letter')) event.preventDefault();
  });
  window.addEventListener('blur', releaseGrab);
  document.addEventListener('visibilitychange', releaseGrab);
  document.addEventListener('portfolio-motion-change', releaseGrab);
  media.addEventListener('change', releaseGrab);

  function checkCover() {
    coverFrame = 0;
    coveredAtY = window.scrollY;
    const next = !!firstCard && firstCard.getBoundingClientRect().top <= stage.getBoundingClientRect().top + 8;
    if (covered === next) return;
    covered = next;
    if (covered) pointer = null;
    update();
  }
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    if (covered && y >= coveredAtY) { coveredAtY = y; return; }
    if (!coverFrame) coverFrame = requestAnimationFrame(checkCover);
  }, {passive:true});
  window.addEventListener('resize', checkCover, {passive:true});
  stage.addEventListener('pointermove', event => { if (event.pointerType !== 'touch') point(event); }, { passive: true });
  stage.addEventListener('pointerleave', () => { if (!pointer?.touch) pointer = null; });
  stage.addEventListener('pointercancel', () => { pointer = null; });
  stage.addEventListener('pointerdown', event => point(event, event.pointerType === 'touch'), { passive: true });
  document.addEventListener('portfolio-motion-change', update);
  media.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);
  new ResizeObserver(measure).observe(stage);
  new IntersectionObserver(([entry]) => {
    if (onScreen === entry.isIntersecting) return;
    onScreen = entry.isIntersecting;
    if (!onScreen) pointer = null;
    update();
  }).observe(stage);
  checkCover();
  update();
})();
