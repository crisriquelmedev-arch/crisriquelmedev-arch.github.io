(() => {
  const root = document.documentElement;
  const hero = document.querySelector('.hero-intro');
  const portrait = document.querySelector('.hero-cutout');
  const name = document.querySelector('.balloon-name');
  const card = document.querySelector('.resume-card');
  if (!hero || !portrait || !name || !card) return;

  const media = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0, visible = false, firstPaint = false, clearance = 0;
  const shouldAnimate = () => !media.matches && !document.body.classList.contains('paused');
  root.classList.toggle('portrait-motion', shouldAnimate());

  function measure() {
    const seam = hero.getBoundingClientRect().bottom - 19;
    const free = seam - name.getBoundingClientRect().bottom - 21;
    clearance = Math.max(0, Math.floor(free));
    const value = clearance + 'px';
    if (hero.style.getPropertyValue('--hero-clearance') !== value) {
      hero.style.setProperty('--hero-clearance',value);
    }
    queue();
  }
  function paint() {
    frame = 0;
    const limit = visible ? 44 : 17;
    const ready = !!root.dataset.balloonReady || !shouldAnimate();
    visible = firstPaint && ready && window.scrollY < limit && clearance > 44;
    if (ready) root.classList.remove('portrait-intro-pending');
    root.classList.toggle('show-hero-cutout',visible);
    root.classList.toggle('portrait-away',window.scrollY > 24 || clearance <= 44);
    // Keep an ordinary focusable link while visible; don't leave it floating over the next card.
    portrait.inert = !visible && (!ready || window.scrollY > 24 || clearance <= 44);
  }
  function queue() { if (!frame) frame = requestAnimationFrame(paint); }

  function start() {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      firstPaint = true;
      paint();
    }));
  }
  const img = portrait.querySelector('img');
  if (img.complete) start();
  else {
    img.addEventListener('load',start,{once:true});
    img.addEventListener('error',start,{once:true});
  }
  new IntersectionObserver(([entry], observer) => {
    if (!entry.isIntersecting) return;
    card.classList.add('portrait-arrived');
    observer.disconnect();
  },{threshold:.16}).observe(card);
  const sizes = new ResizeObserver(measure);
  sizes.observe(hero);
  sizes.observe(name);
  document.addEventListener('portfolio-balloon-ready',queue);
  addEventListener('scroll',queue,{passive:true});
  addEventListener('resize',measure,{passive:true});
  document.addEventListener('portfolio-motion-change',()=>{
    root.classList.toggle('portrait-motion',shouldAnimate());
    queue();
  });
  media.addEventListener('change',()=>{
    root.classList.toggle('portrait-motion',shouldAnimate());
    queue();
  });
  measure();
})();