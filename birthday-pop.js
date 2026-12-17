(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const touchDeck = matchMedia('(hover: none) and (pointer: coarse)');
  const root = document.documentElement;
  const allow = () => !motion.matches && !document.body.classList.contains('paused') &&
    !root.classList.contains('toolbox-open') && !document.getElementById('project-dialog').open;
  const effects = new Map(), shown = new WeakSet();
  let active = null, armed = false, previousY = window.scrollY, nativeDirection = 1;

  function run(card, frames, options, scrub = false) {
    effects.get(card)?.cancel();
    const effect = card.animate(frames, options);
    if (scrub) {
      effect.pause();
      effect.currentTime = 0;
    }
    effects.set(card, effect);
    const clear = () => { if (effects.get(card) === effect) effects.delete(card); };
    effect.finished.then(clear, clear);
    return effect;
  }

  function pose(card) {
    const { transform, opacity } = getComputedStyle(card);
    return { transform, opacity };
  }

  function pop(card, direction, scrub = false) {
    if (!card?.matches('.birthday-deck > .birthday-card') ||
        !allow() || card.contains(document.activeElement)) return null;
    // Keep snap targets stationary on touch devices; a transform moves their snap area.
    if (touchDeck.matches) {
      return run(card, [{opacity:.86},{opacity:1}], {duration:280,easing:'ease-out'});
    }
    const sign = (Number(card.dataset.popSide) || 1) * direction;
    const frames = scrub ? [
      { ...pose(card), offset: 0 },
      { transform:`translate3d(${sign * 10}px,${direction * 17}px,0) rotate(${sign * 1.5}deg) scale(.958)`, opacity:.85, offset:.39 },
      { transform:`translate3d(0,${direction * -6}px,0) rotate(${-sign * .3}deg) scale(1.012)`, opacity:1, offset:.78 },
      { transform:'none', opacity:1, offset:1 }
    ] : [
      { transform:`translate3d(${sign * 10}px,${direction * 23}px,0) rotate(${sign * 1.5}deg) scale(.953)`, opacity:.87, offset:0 },
      { transform:`translate3d(0,${direction * -6}px,0) rotate(${-sign * .3}deg) scale(1.012)`, opacity:1, offset:.74 },
      { transform:'none', opacity:1, offset:1 }
    ];
    return run(card, frames, scrub
      ? {duration:1000,fill:'both'}
      : {duration:630,easing:'cubic-bezier(.53,.04,.32,1)'}, scrub);
  }

  function settle(rebound = false) {
    if (!active) return;
    const { card, effect } = active;
    active = null;
    if (rebound && allow() && effect.playState !== 'idle') {
      const current = pose(card);
      run(card, [current,{transform:'none',opacity:1}], {duration:160,easing:'ease-out'});
    } else effect.cancel();
  }

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const card = entry.target;
      if (!entry.isIntersecting) {
        const { top, bottom } = card.getBoundingClientRect();
        // Ignore small intersections caused by the card's own bounce.
        if (top >= innerHeight || bottom <= 0) shown.delete(card);
        continue;
      }
      if (shown.has(card)) continue;
      shown.add(card);
      if (!armed || document.documentElement.classList.contains('section-journey')) continue;
      pop(card, nativeDirection);
    }
  },{rootMargin:'0px 0px 0px 0px',threshold:0});
  document.querySelectorAll('.birthday-deck > .birthday-card').forEach((card,i)=>{
    card.dataset.popSide = i % 2 ? -1 : 1;
    observer.observe(card);
  });
  document.addEventListener('portfolio-card-travel',event=>{
    const { phase, card, direction, progress } = event.detail;
    if (phase === 'start') {
      settle(true);
      if (!card?.matches('.birthday-card')) return;
      shown.add(card);
      const effect = pop(card, direction, true);
      if (effect) active = {card,effect};
    } else if (phase === 'tick' && active?.effect.playState !== 'idle' && active?.card === card) {
      active.effect.currentTime = 1000 * progress;
    } else if (phase === 'finish') settle();
    else if (phase === 'cancel') settle(true);
  });
  document.addEventListener('focusin',event=>{
    const card = event.target.closest?.('.birthday-card');
    if (card && active?.card !== card) effects.get(card)?.cancel();
  });
  function stop(force = false){
    if (force !== true && allow()) return;
    settle();
    for (const effect of effects.values()) effect.cancel();
    effects.clear();
  }
  document.addEventListener('portfolio-freeze-cards', () => stop(true));
  motion.addEventListener('change',stop);
  document.addEventListener('portfolio-motion-change',stop);
  window.addEventListener('scroll',()=>{
    const now = window.scrollY;
    if (now !== previousY) nativeDirection = Math.sign(now - previousY);
    previousY = now;
    armed = true;
  },{passive:true});
})();
