// Нүүрний hero-ийн нээлт, үе шаттай схем зураг, 3D дүрслэлийг хойшлуулж ачаалагч.
// Схем зураг нь тайлбар — инженерийн тооцоо хийдэггүй.
(() => {
 const root=document.getElementById('pb-hero');if(!root)return;
 const mount=root.querySelector('.pb-stage'), windowEl=root.querySelector('.pb-window');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let animations=[],visible=false,started=false,finished=false,ready=false,time=0,last=null,raf=0;
 function emit(name,detail){mount.dispatchEvent(new CustomEvent(name,{bubbles:true,detail}));}
 function announceReady(){
  if(ready)return;ready=true;mount.dataset.stageReady='true';
  emit('pb:stage-ready',{mount});
 }
 function visibility(){
  const active=visible&&!document.hidden;
  mount.dataset.sceneActive=String(active);
  emit('pb:scene-visibility',{active,reducedMotion:reduced.matches});
 }
 function add(el,frames,delay,duration,easing='linear'){
  const a=el.animate(frames,{delay,duration,easing,fill:'both'});a.pause();a.currentTime=0;animations.push(a);
 }
 function complete(){
  animations.forEach(a=>a.cancel());animations=[];finished=true;
  cancelAnimationFrame(raf);raf=0;last=null;announceReady();
 }
 function start(){
  started=true;
  if(reduced.matches){complete();return;}
  root.querySelectorAll('.pb-grid line').forEach((el,i)=>{
   const axis=i<5?'Y':'X';
   add(el,[{transform:`scale${axis}(0)`,opacity:0},{transform:`scale${axis}(1)`,opacity:1}],i*70,900,'cubic-bezier(.2,.65,.3,1)');
  });
  add(windowEl,[{clipPath:'inset(49.8% 0 49.8% 0)'},{clipPath:'inset(0% 0 0% 0)'}],1460,900,'cubic-bezier(.2,.75,.2,1)');
  root.querySelectorAll('.pb-chip').forEach((el,i)=>add(el,[{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'translateY(0)'}],2360+i*110,380,'ease-out'));
 }
 function sync(){
  if(!visible||document.hidden||finished){cancelAnimationFrame(raf);raf=0;last=null;return;}
  if(!started)start();
  if(!finished&&!raf)raf=requestAnimationFrame(frame);
 }
 function frame(now){
  raf=0;time+=last===null?0:Math.min(now-last,64);last=now;
  animations.forEach(a=>a.currentTime=time);
  if(time>=2360)announceReady();
  if(time>=2960)complete();else sync();
 }
 new IntersectionObserver(entries=>{
  visible=entries[0].isIntersecting;visibility();sync();
 },{threshold:0}).observe(windowEl);
 document.addEventListener('visibilitychange',()=>{visibility();sync();});
 reduced.addEventListener('change',()=>{
  if(reduced.matches)complete();
  visibility();sync();
 });
})();
(() => {
 const root=document.getElementById('pa-hero'); if(!root)return;
 const $=s=>root.querySelector(s), $$=s=>[...root.querySelectorAll(s)];
 const svg=$('.pa-drawing'), plate=$('.pa-plate'), wire=$('.pa-conductor'), dot=$('.pa-dot');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'), fine=matchMedia('(hover: hover) and (pointer: fine)');
 const phone=matchMedia('(max-width:700px)');
 const fit=()=>{const w=document.querySelector('.paw-scene svg');svg.setAttribute('viewBox',phone.matches?'314 60 634 280':'60 60 880 280');if(w)w.setAttribute('viewBox',phone.matches?'314 100 634 180':'60 100 880 180');};
 phone.addEventListener('change',fit);document.addEventListener('DOMContentLoaded',fit);fit();
 const rail=$$('[data-pa-step]'), pause=$('.pa-motion'), cursor=$('.pa-cursor'), status=$('.pa-status');
 const starts=[0,1200,2150,3500], end=4200, length=wire.getTotalLength();
 const descriptions=['Трасс · газрын профиль ба пикетийн жишээ.','Тулгуур · тулгуурын цэгүүд газрын профиль дээр.','Дамжуулагч · унжилтыг алгаслын дунд харуулна.','Габарит · хэмжээс гурав дахь алгаслын дунд.'];
 const traced=new Set();
 let animations=[], elapsed=0, travel=0, running=false, started=false, visible=false, paused=false, raf=0, last=null, selected=-1;
 function select(i){
  if(selected===i)return; selected=i;
  rail.forEach((b,j)=>j===i?b.setAttribute('aria-current','step'):b.removeAttribute('aria-current'));
  status.textContent=descriptions[i];
 }
 function clear(){animations.forEach(a=>a.cancel());animations=[];traced.forEach(el=>{el.style.strokeDasharray='';el.style.strokeDashoffset='';});traced.clear();}
 function add(el,frames,delay,duration,easing='linear'){
  const a=el.animate(frames,{delay,duration,easing,fill:'both'});a.pause();a.currentTime=elapsed;animations.push(a);
 }
 function fade(el,delay,duration=250){add(el,[{opacity:0},{opacity:1}],delay,duration);}
 function trace(el,delay,duration,spans=false){
  const ctm=svg.getScreenCTM(),k=ctm?Math.hypot(ctm.a,ctm.b):1,n=el.getTotalLength()*k;el.style.strokeDasharray=`${n} ${n}`;el.style.strokeDashoffset='0';traced.add(el);
  let frames=[{strokeDashoffset:n,offset:0},{strokeDashoffset:0,offset:1}];
  if(spans){
   const atX=x=>{let lo=0,hi=n/k;for(let i=0;i<30;i++){const mid=(lo+hi)/2;el.getPointAtLength(mid).x<x?lo=mid:hi=mid;}return k*(lo+hi)/2;};
   const a=n-atX(366.67),b=n-atX(633.33);
   frames=[{strokeDashoffset:n,offset:0},{strokeDashoffset:a,offset:.30},{strokeDashoffset:a,offset:.35},{strokeDashoffset:b,offset:.65},{strokeDashoffset:b,offset:.70},{strokeDashoffset:0,offset:1}];
  }
  add(el,frames,delay,duration);
 }
 function build(i=0){
  clear();started=true;paused=false;pause.setAttribute('aria-pressed','false');pause.textContent='Түр зогсоох';
  dot.style.display='none';travel=0;elapsed=starts[i];select(i);
  if(reduced.matches){running=false;sync();return;}
  running=true;
  $$('.pa-grid path').forEach((el,j)=>trace(el,j*70,400));
  trace($('.pa-ground'),350,600);fade($('.pa-pickets'),950,250);
  $$('.pa-tower').forEach((el,j)=>add(el,[{transform:'scaleY(0)',opacity:0},{transform:'scaleY(1)',opacity:1}],1200+j*170,390,'cubic-bezier(.2,.7,.2,1)'));
  trace($('.pa-earth'),2150,650,true);trace(wire,2700,800,true);
  fade($('.pa-span-chip'),3050);fade($('.pa-sag-chip'),3300);
  trace($('.pa-clearance'),3500,380);fade($('.pa-clear-chip'),3880,320);
  sync();
 }
 function sync(){
  const go=visible&&!document.hidden&&!paused&&!reduced.matches&&started;
  if(!go){cancelAnimationFrame(raf);raf=0;last=null;return;}
  if(!raf)raf=requestAnimationFrame(frame);
 }
 function frame(now){
  raf=0;const dt=last===null?0:Math.min(now-last,64);last=now;
  if(running){
   elapsed=Math.min(end,elapsed+dt);animations.forEach(a=>a.currentTime=elapsed);
   select(elapsed<1200?0:elapsed<2150?1:elapsed<3500?2:3);
   if(elapsed===end){running=false;clear();travel=0;}
  }else{
   travel=(travel+dt)%7300;
   if(travel<6000){
    const p=wire.getPointAtLength(length*travel/6000);
    dot.style.display='block';dot.setAttribute('transform',`translate(${p.x} ${p.y})`);
   }else dot.style.display='none';
  }
  sync();
 }
 rail.forEach((b,i)=>b.addEventListener('click',()=>build(i)));
 $('.pa-replay').addEventListener('click',()=>build(0));
 pause.addEventListener('click',()=>{
  paused=!paused;pause.setAttribute('aria-pressed',String(paused));
  pause.textContent=paused?'Үргэлжлүүлэх':'Түр зогсоох';sync();
 });
 const startAt=.35;
 const observer=new IntersectionObserver(entries=>{
  const entry=entries[0];visible=entry.isIntersecting;
  if(visible&&entry.intersectionRatio>=startAt&&!started){if(reduced.matches){started=true;select(3);}else build(0);}else sync();
 },{threshold:startAt?[0,startAt]:0});
 observer.observe(plate);
 document.addEventListener('visibilitychange',sync);
 reduced.addEventListener('change',()=>{
  if(reduced.matches){clear();running=false;dot.style.display='none';select(3);}
  sync();
 });
 const snaps=[100,233.33,366.67,500,633.33,766.67,900];
 plate.addEventListener('pointermove',event=>{
  if(!fine.matches||reduced.matches)return;
  const matrix=svg.getScreenCTM();if(!matrix)return;
  const p=svg.createSVGPoint();p.x=event.clientX;p.y=event.clientY;
  const x=p.matrixTransform(matrix.inverse()).x;
  const index=snaps.reduce((best,v,i)=>Math.abs(v-x)<Math.abs(snaps[best]-x)?i:best,0);
  cursor.setAttribute('transform',`translate(${snaps[index]} 0)`);
  cursor.querySelector('text').textContent=index%2?'алгаслын дунд':'тулгуур';cursor.style.opacity='1';
 });
 plate.addEventListener('pointerleave',()=>cursor.style.opacity='0');
 fine.addEventListener('change',()=>cursor.style.opacity='0');
 select(3);
})();
(() => {
  const mount = document.querySelector(".pb-stage");
  if (!mount) return;
  let loaded = false;
  const load = () => {
    if (loaded) return;
    loaded = true;
    const script = document.createElement("script");
    script.src = "assets/hero-3d.js";
    document.body.append(script);
  };
  if (mount.dataset.stageReady === "true") load();
  else mount.addEventListener("pb:stage-ready", load, { once: true });
})();
