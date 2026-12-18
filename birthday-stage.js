(() => {
  const button = document.querySelector('.menu-toggle');
  const menu = document.getElementById('party-nav');
  const sky = document.getElementById('party-stars');
  const confetti = document.getElementById('menu-confetti');
  if (!button || !menu || !sky || !confetti) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(hover: none) and (pointer: coarse)');
  const skyCtx = sky.getContext('2d');
  const partyCtx = confetti.getContext('2d');
  const palette = ['#b65591','#a371cd','#dca052','#df7796','#76a89b','#ce7999'];
  const rand = (i) => {const n = Math.sin(i * 127.1 + 31.7) * 43758.5453; return n - Math.floor(n);};
  const stars = Array.from({length: 37}, (_, i) => ({
    x:rand(i+1), y:rand(i+51), r:2.1+rand(i+101)*6, phase:rand(i+151)*6.28, color:palette[i%6]
  }));
  const pieces = Array.from({length: 67}, (_, i) => ({
    x:rand(i+251), y:rand(i+451), drift:(rand(i+551)-.5)*105, r:2.1+rand(i+651)*4.5,
    spin:(rand(i+751)-.5)*3.3, color:palette[i%6], star:i%7===0
  }));
  const main=document.querySelector('main');
  const skip=document.querySelector('.skip');
  const skyStart=performance.now()+(mobile.matches ? 2260 : 0);
  let frame=0, skyEnd=skyStart+4300, menuOpened=0, open=false;
  let wake=0, scrollUntil=0;
  let skyDirty=true, drawnSky=-Infinity, hadConfetti=false;
  const fit = (canvas, ctx) => {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const maxScale=mobile.matches ? (canvas===sky ? 1 : 1.5) : 2;
    const scale=Math.min(devicePixelRatio||1,maxScale);
    if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
      canvas.width=Math.round(w*scale); canvas.height=Math.round(h*scale);
    }
    ctx?.setTransform(scale,0,0,scale,0,0);
    return [w,h];
  };
  let sw=0,sh=0,pw=0,ph=0;
  function size(){
    [sw,sh]=fit(sky,skyCtx); [pw,ph]=fit(confetti,partyCtx);
    skyDirty=true;
    queue();
  }
  function star(ctx,r){
    ctx.beginPath();
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4-Math.PI/2,d=i%2?r*.27:r;
      if(i) ctx.lineTo(Math.cos(a)*d,Math.sin(a)*d);
      else ctx.moveTo(Math.cos(a)*d,Math.sin(a)*d);
    }
    ctx.closePath();ctx.fill();
  }
  function paint(now){
    frame=0;
    const animate=!reduced.matches && !document.body.classList.contains('paused');
    const t=animate?now/1000:0;
    const skyReady=open || (now>=Math.max(skyStart,scrollUntil) && !document.documentElement.classList.contains('touch-reading'));
    if(skyCtx&&(skyDirty||(animate&&skyReady&&now<skyEnd&&now-drawnSky>=24))){
      skyDirty=false;
      drawnSky=now;
      skyCtx.clearRect(0,0,sw,sh);
      for(const s of stars){
        skyCtx.save();
        skyCtx.translate(s.x*sw+Math.sin(t*.68+s.phase)*6,s.y*sh+Math.cos(t*.55+s.phase)*8);
        skyCtx.rotate(Math.sin(t*.5+s.phase)*.38);
        skyCtx.fillStyle=s.color;skyCtx.globalAlpha=.31+Math.sin(t*1.6+s.phase)*.15;
        star(skyCtx,s.r);skyCtx.restore();
      }
    }
    const p=(now-menuOpened)/1000;
    const raining=animate&&open&&p<4.2;
    if(partyCtx&&(raining||hadConfetti)){
      partyCtx.clearRect(0,0,pw,ph);
      if(raining) for(const c of pieces){
        const t2=p-c.y*.85;
        if(t2<0)continue;
        const x=c.x*pw+Math.sin(t2*2+c.y*6)*22+c.drift*t2;
        const y=-18+t2*(ph*.34+c.y*50);
        if(y>ph+14)continue;
        partyCtx.save();partyCtx.translate(x,y);partyCtx.rotate(c.y*4+t2*c.spin);
        partyCtx.fillStyle=c.color;partyCtx.globalAlpha=.86*Math.min(1,Math.max(0,4.2-p));
        if(c.star)star(partyCtx,c.r*1.6);
        else partyCtx.fillRect(-c.r/2,-c.r*.7,c.r,c.r*1.75);
        partyCtx.restore();
      }
    }
    hadConfetti=raining;
    if(animate&&!document.hidden){
      if(raining || (skyReady && now<skyEnd)) queue();
      else if(now<skyStart) scheduleSky(skyStart-now);
    }
  }
  function queue(){ if(!frame) frame=requestAnimationFrame(paint); }
  function scheduleSky(delay){
    clearTimeout(wake);
    wake=window.setTimeout(queue,delay);
  }
  function setOpen(value, focus=false){
    open=value;
    menu.classList.toggle('is-open',open);
    menu.inert=!open;
    if(main)main.inert=open;
    if(skip)skip.inert=open;
    document.documentElement.classList.toggle("party-menu-open",open);
    if(open)menu.scrollTop=0;
    button.setAttribute('aria-expanded',String(open));
    button.setAttribute('aria-label',open?'Cerrar menú':'Abrir menú');
    if(open){menuOpened=performance.now();skyEnd=menuOpened+4300;}
    if(focus)button.focus({preventScroll:true});
    queue();
  }
  button.addEventListener('click',()=>setOpen(!open));
  menu.addEventListener('click',event=>{ if(event.target.closest('a')) setOpen(false,menu.contains(document.activeElement)); });
  menu.addEventListener('wheel',event=>event.stopPropagation(),{passive:true});
  document.addEventListener('keydown',event=>{
    if(!open)return;
    if(event.key==='Escape'){event.preventDefault();setOpen(false,true);return;}
    if(event.key==='Tab'){
      const links=menu.querySelectorAll('a[href]');
      if(event.shiftKey&&document.activeElement===button){event.preventDefault();links[links.length-1]?.focus();}
      else if(!event.shiftKey&&document.activeElement===links[links.length-1]){event.preventDefault();button.focus();}
    }
  });
  document.addEventListener('pointerdown',event=>{
    if(open&&!menu.contains(event.target)&&!button.contains(event.target)) setOpen(false);
  });
  document.addEventListener('focusin',event=>{
    if(open&&!menu.contains(event.target)&&!button.contains(event.target)) setOpen(false);
  });
  window.addEventListener('scroll',()=>{
    const now=performance.now();
    if(mobile.matches && !open){
      scrollUntil=now+160;
      skyEnd=scrollUntil+1350;
      scheduleSky(scrollUntil-now);
    } else {
      skyEnd=now+1350;
      queue();
    }
  },{passive:true});
  document.addEventListener('portfolio-touch-settled',()=>{
    if(mobile.matches) scheduleSky(Math.max(0,scrollUntil-performance.now()));
  });
  window.addEventListener('resize',size,{passive:true});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)queue();});
  document.addEventListener('portfolio-motion-change',()=>{skyDirty=true;skyEnd=performance.now()+1350;queue();});
  size();
})();
