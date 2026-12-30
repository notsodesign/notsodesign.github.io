(()=>{
 const rail=document.querySelector('.rail'), track=rail.firstElementChild;
 const pause=document.querySelector('#pause'), motion=matchMedia('(prefers-reduced-motion: reduce)');
 let paused=motion.matches,hover=false,visible=false,speed=0,last=0,rest=0;
 let drag=null, moved=false, tween=null, width=0;
 function clone(){
   const el=track.cloneNode(true);
   el.setAttribute('aria-hidden','true');
   el.querySelectorAll('a').forEach(a=>a.tabIndex=-1);
   return el;
 }
 rail.prepend(clone());rail.append(clone());
 function size(){
   const fraction=width?rail.scrollLeft/width:1;
   width=track.getBoundingClientRect().width;
   rail.scrollLeft=width*fraction;tween=null;
 }
 size();addEventListener('resize',size);
 const wrap=x=>width+((x%width)+width)%width;
 function setPaused(value){
   paused=value;
   pause.textContent=value?'▶':'Ⅱ';
   pause.setAttribute('aria-label',value?'자동 재생 시작':'자동 재생 멈춤');
   if(value)speed=0;
 }
 setPaused(paused);pause.onclick=()=>setPaused(!paused);
 motion.addEventListener('change',()=>setPaused(motion.matches));
 function manual(){setPaused(true);tween=null;rest=0}
 function step(dir){
   const stride=width/track.children.length;
   const start=wrap(rail.scrollLeft);
   const dest=width+(Math.round((start-width)/stride)+dir)*stride;
   manual();
   rail.scrollLeft=start;
   if(motion.matches)rail.scrollLeft=wrap(dest);
   else tween={start,dest,time:performance.now()};
 }
 document.querySelector('#prev-note').onclick=()=>step(-1);
 document.querySelector('#next-note').onclick=()=>step(1);
 rail.onkeydown=e=>{
   if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();step(e.key==='ArrowRight'?1:-1)}
 };
 rail.onpointerenter=e=>hover=e.pointerType==='mouse';
 rail.onpointerleave=()=>hover=false;
 rail.ondragstart=e=>e.preventDefault();
 rail.onpointerdown=e=>{
   moved=false;
   if(e.button!==0)return;
   drag={id:e.pointerId,x:e.clientX,left:rail.scrollLeft};
 };
 rail.onpointermove=e=>{
   if(!drag||e.pointerId!==drag.id)return;
   const dx=drag.x-e.clientX;
   if(Math.abs(dx)<5&&!moved)return;
   if(!moved){manual();moved=true}
   if(e.pointerType==='touch')return;
   rail.setPointerCapture(e.pointerId);rail.classList.add('dragging');
   rail.scrollLeft=wrap(drag.left+dx);
 };
 function release(){drag=null;rail.classList.remove('dragging')}
 addEventListener('pointerup',release);addEventListener('pointercancel',release);
 rail.addEventListener('click',e=>{if(moved&&e.detail)e.preventDefault()},true);
 rail.addEventListener('wheel',e=>{
   if(Math.abs(e.deltaX)>Math.abs(e.deltaY)||e.shiftKey)manual();
 },{passive:true});
 let touchStart;
 rail.addEventListener('touchstart',e=>{touchStart=e.touches[0].clientX},{passive:true});
 rail.addEventListener('touchmove',e=>{
   if(Math.abs(e.touches[0].clientX-touchStart)>5)manual();
 },{passive:true});
 rail.addEventListener('scroll',()=>{
   if(!width||drag||tween)return;
   if(rail.scrollLeft<width*.45)rail.scrollLeft+=width;
   else if(rail.scrollLeft>width*1.75)rail.scrollLeft-=width;
 },{passive:true});
 rail.onfocusin=e=>{if(e.target.matches(':focus-visible'))manual()};
 if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>visible=entry.isIntersecting).observe(rail);
 else visible=true;
 function tick(now){
   const dt=Math.min(50,now-last);last=now;
   if(tween){
     const t=Math.min(1,(now-tween.time)/340);
     rail.scrollLeft=tween.start+(tween.dest-tween.start)*(1-(1-t)**3);
     if(t===1){rail.scrollLeft=wrap(tween.dest);tween=null}
   }else if(!paused&&visible&&!drag&&!rail.closest('.awaiting')){
     const goal=hover?0:36;
     speed+=(goal-speed)*(1-Math.exp(-dt/(goal?330:95)));
     rest+=speed*dt/1000;
     if(rest>=1){rail.scrollLeft+=Math.floor(rest);rest%=1}
   }
   requestAnimationFrame(tick);
 }
 requestAnimationFrame(tick);
})();
