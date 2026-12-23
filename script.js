document.addEventListener('DOMContentLoaded', () => {
  // Hide the intro screen even if the browser is slow to finish loading assets.
  const preloader = document.querySelector('.preloader');
  const dismissLoader = () => setTimeout(() => preloader?.classList.add('done'), 450);
  if (document.readyState === 'complete') dismissLoader();
  else window.addEventListener('load', dismissLoader, { once: true });
  setTimeout(() => preloader?.classList.add('done'), 2200);

  // Reveal sections as they enter the viewport.
  const revealItems = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    revealItems.forEach(item => observer.observe(item));
  } else revealItems.forEach(item => item.classList.add('visible'));

  // Mobile navigation.
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.nav-links');
  toggle?.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
  });
  nav?.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
    nav.classList.remove('open');
    toggle?.setAttribute('aria-expanded', 'false');
  }));

  // Subtle custom cursor on devices with a precise pointer.
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const dot = document.querySelector('.cursor-dot');
    const ring = document.querySelector('.cursor-ring');
    window.addEventListener('mousemove', event => {
      dot.style.left = `${event.clientX}px`;
      dot.style.top = `${event.clientY}px`;
      ring.animate({ left: `${event.clientX}px`, top: `${event.clientY}px` }, { duration: 180, fill: 'forwards' });
    });
    document.querySelectorAll('a, button').forEach(el => {
      el.addEventListener('mouseenter', () => ring.classList.add('hover'));
      el.addEventListener('mouseleave', () => ring.classList.remove('hover'));
    });
  }
});

// Flexible tethered rope simulation (Verlet-style spring chain).
(() => {
  const root = document.getElementById('spiderLanyard');
  const rope = document.getElementById('lanyardRope');
  const pendant = document.getElementById('lanyardPendant');
  if (!root || !rope || !pendant) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const N = 14, rest = 6.1, gravity = 0.11, stiffness = 0.82;
  const points = Array.from({length:N}, (_,i)=>({x:95,y:-7+i*rest,px:95,py:-7+i*rest}));
  let dragging=false, pointerId=null, target=null, last=0, raf=0, idle=0;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const anchor={x:95,y:-7};

  function curvePath() {
    let d=`M ${points[0].x} ${points[0].y}`;
    for(let i=1;i<points.length-1;i++){
      const mx=(points[i].x+points[i+1].x)/2, my=(points[i].y+points[i+1].y)/2;
      d+=` Q ${points[i].x} ${points[i].y} ${mx} ${my}`;
    }
    const p=points[N-1]; d+=` L ${p.x} ${p.y}`;
    const q=points[1];
    d+=` L ${q.x+21} ${q.y} Q ${q.x+22} ${q.y-4} ${q.x+21} ${q.y-8}`;
    return d;
  }
  function render(){
    rope.setAttribute('d',curvePath());
    const a=points[N-2], b=points[N-1];
    const angle=Math.atan2(b.x-a.x,b.y-a.y)*180/Math.PI;
    pendant.setAttribute('transform',`rotate(${clamp(angle,-38,38)} 95 112)`);
  }
  function step(t){
    const dt=Math.min(1.8,(t-(last||t))/16.67); last=t;
    idle+=dt;
    for(let i=1;i<N;i++){
      const p=points[i], vx=(p.x-p.px)*0.986, vy=(p.y-p.py)*0.986;
      p.px=p.x; p.py=p.y;
      p.x+=vx; p.y+=vy+gravity*dt*dt;
    }
    if(!dragging && !reduced){
      points[N-1].x += Math.sin(idle*.045)*.012;
    }
    if(dragging && target){
      const p=points[N-1]; p.x+=(target.x-p.x)*.42; p.y+=(target.y-p.y)*.42;
    }
    for(let k=0;k<7;k++){
      points[0].x=anchor.x; points[0].y=anchor.y;
      for(let i=0;i<N-1;i++){
        const a=points[i],b=points[i+1],dx=b.x-a.x,dy=b.y-a.y;
        const dist=Math.hypot(dx,dy)||1, diff=(dist-rest)/dist*stiffness;
        if(i===0){b.x-=dx*diff;b.y-=dy*diff;}
        else {a.x+=dx*diff*.5;a.y+=dy*diff*.5;b.x-=dx*diff*.5;b.y-=dy*diff*.5;}
      }
    }
    render();
    if(dragging || !reduced || points.some((p,i)=>i && (Math.abs(p.x-p.px)>.08||Math.abs(p.y-p.py)>.08))) raf=requestAnimationFrame(step);
    else {raf=0;last=0;}
  }
  const wake=()=>{if(!raf)raf=requestAnimationFrame(step);};
  function localPoint(e){
    const r=root.getBoundingClientRect();
    const scaleX=190/r.width, scaleY=430/r.height;
    return {x:clamp((e.clientX-r.left)*scaleX,30,160),y:clamp((e.clientY-r.top)*scaleY,35,385)};
  }
  root.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    dragging=true;pointerId=e.pointerId;target=localPoint(e);
    root.setPointerCapture(pointerId);wake();e.preventDefault();
  });
  root.addEventListener('pointermove',e=>{if(!dragging||e.pointerId!==pointerId)return;target=localPoint(e);});
  function release(e){if(!dragging)return;dragging=false;target=null;pointerId=null;wake();}
  root.addEventListener('pointerup',release);root.addEventListener('pointercancel',release);
  root.addEventListener('keydown',e=>{
    const p=points[N-1],d= e.shiftKey?14:7;
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();
    if(e.key==='ArrowLeft')p.x-=d;if(e.key==='ArrowRight')p.x+=d;
    if(e.key==='ArrowUp')p.y-=d;if(e.key==='ArrowDown')p.y+=d;
    p.px=p.x+(e.key==='ArrowLeft'?4:e.key==='ArrowRight'?-4:0);
    p.py=p.y+(e.key==='ArrowUp'?4:e.key==='ArrowDown'?-4:0);wake();
  });
  render(); if(!reduced)wake();
})();
