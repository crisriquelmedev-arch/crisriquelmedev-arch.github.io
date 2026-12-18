(() => {
  const stage = document.querySelector('.balloon-stage');
  if (!stage) return;
  const firstCard = document.querySelector(".birthday-deck > .birthday-card");

  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(hover: none) and (pointer: coarse)');
  const letters = Array.from(stage.querySelectorAll('.balloon-letter'), (el, i) => ({
    el, i, x: 0, y: 0, vx: 0, vy: 0, cx: 0, cy: 0, w: 0, h: 0, compression: 0, pressure: 0
  }));
  const rows = Array.from(stage.querySelectorAll('.balloon-word'), row =>
    letters.filter(letter => letter.el.parentNode === row));
  let raf = 0, idleTimer = 0, coverFrame = 0, last = 0, age = 0;
  let activeUntil = performance.now() + 4700, onScreen = true;
  let width = 0, height = 0, coveredAtY = window.scrollY;
  let entrance = null;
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
    for (const b of letters) {
      b.w = b.el.offsetWidth;
      b.h = b.el.offsetHeight;
      b.cx = b.el.offsetLeft + parent.left - origin.left + b.w * .5;
      b.cy = b.el.offsetTop + parent.top - origin.top + b.h * .53;
    }
  }

  function cancelEntrance() {
    const group = entrance;
    entrance = null;
    group?.forEach(animation => animation.cancel());
  }

  function flyIn() {
    if (entrance || entered) return;
    const group = letters.map(b => {
      const row = b.i >= 8 ? 1 : 0;
      const delay = b.i % 8 * 82 + row * 290;
      const startX = (b.i % 2 ? 1 : -1) * Math.min(width * .105, 78);
      const startY = Math.min(415, height + 205) * (.93 + b.i % 4 * .025);
      const frames = Array.from({length: 21}, (_, i) => {
        const p = i / 20;
        const flight = 1 - ease(p);
        return {
          offset: p,
          transform: `translate3d(${startX * flight}px,${startY * flight}px,0) rotate(${startX * flight * .20}deg)`,
          opacity: ease(clamp((p - .09) / .42, 0, 1))
        };
      });
      return b.el.animate(frames, { duration: 1330, delay, fill: 'both' });
    });
    entrance = group;
    Promise.all(group.map(animation => animation.finished)).then(() => {
      if (entrance !== group) return;
      entered = true;
      cancelEntrance();
      age = 0;
      if (shouldRun()) raf = requestAnimationFrame(tick);
    }, () => {});
  }

  function tick(now) {
    raf = 0;
    if (!shouldRun()) { last = 0; return; }
    const elapsed = last ? Math.min((now - last) / 1000, .09) : 1 / 60;
    const dt = Math.min(elapsed, .032);
    last = now;
    age += elapsed;
    const t = age;
    const touchExpired = pointer?.touch && now > tapUntil;
    if (touchExpired) pointer = null;
    for (const b of letters) {
      const delay = b.i % 5 * .065 + (b.i >= 8 ? .105 : 0);
      const progress = entered ? 1 : clamp((t - delay) / 1.48, 0, 1);
      const flight = 1 - ease(progress);
      const side = b.i % 2 ? 1 : -1;
      b.fx = side * Math.min(width * .105, 78) * flight;
      b.fy = Math.min(290, height * .9 + 140) * (.79 + b.i % 4 * .07) * flight;
      b.progress = progress;
      b.compression *= Math.exp(-dt * 11);
      const bob = Math.sin(t * 1.18 + b.i * .79) * Math.min(4, b.h * .065);
      const sway = Math.sin(t * .93 + b.i * .94) * 1.65;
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

    // Adjacent balloons keep their order and exchange momentum on contact.
    if (t > .92 || entered) {
      for (let pass = 0; pass < 3; pass++) for (const row of rows) {
        for (let i = 1; i < row.length; i++) {
          const a = row[i-1], b = row[i];
          if (Math.abs(a.cy + a.y - b.cy - b.y) > Math.min(a.h,b.h) * .55) continue;
          const minGap = (a.w + b.w) * .474;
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
      const tilt = Math.sin(t * 1.15 + b.i * 1.9) * 1.9 + clamp(b.vx * .04, -9, 9);
      const flightTilt = b.fx * .20;
      b.el.style.transform = 'translate3d(' + (b.x+b.fx).toFixed(2) + 'px,' + (b.y+b.fy).toFixed(2) + 'px,0) rotate(' + (tilt+flightTilt).toFixed(2) + 'deg) scale(' + (1-b.compression).toFixed(3) + ',' + (1+b.compression*.4).toFixed(3) + ')';
      if (!entered) b.el.style.opacity = String(ease(clamp(b.progress * 2.45,0,1)));
    }
    if (!entered && age >= 2.0) {
      entered = true;
      for (const b of letters) b.el.style.removeProperty('opacity');
    }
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
    stage.classList.toggle('is-balloon-active', shouldRun());
    if (media.matches || document.body.classList.contains('paused')) {
      cancelEntrance();
      entered = true;
      pointer = null;
      for (const b of letters) {
        b.x = b.y = b.vx = b.vy = b.compression = b.pressure = 0;
        b.el.style.removeProperty('transform');
        b.el.style.removeProperty('opacity');
      }
    } else if (shouldRun()) {
      measure();
      if (mobile.matches && !entered && typeof stage.animate === 'function') flyIn();
      else raf = requestAnimationFrame(tick);
    } else if (entrance) {
      cancelEntrance();
      entered = true;
    }
  }

  function point(event, touch = false) {
    if (!shouldRun() || entrance) return;
    const rect = stage.getBoundingClientRect();
    const x = event.clientX - rect.left;
    pointer = { x, y: event.clientY - rect.top, dir: Math.sign(x - (pointer?.x ?? x - 1)) || pointer?.dir || 1, touch };
    activeUntil = performance.now() + 1900;
    if (touch) tapUntil = performance.now() + 180;
    clearTimeout(idleTimer);
    idleTimer = 0;
    if (!raf) raf = requestAnimationFrame(tick);
  }

  function checkCover() {
    coverFrame = 0;
    coveredAtY = window.scrollY;
    const next = !mobile.matches && !!firstCard && firstCard.getBoundingClientRect().top <= stage.getBoundingClientRect().top + 8;
    if (covered === next) return;
    covered = next;
    if (covered) pointer = null;
    update();
  }
  window.addEventListener('scroll', () => {
    if (mobile.matches) return;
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
    onScreen = entry.isIntersecting;
    if (!onScreen) pointer = null;
    update();
  }).observe(stage);
  checkCover();
  update();
})();
