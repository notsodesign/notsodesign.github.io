(()=>{
 const root=document.querySelector('#work'), path=root.querySelector('.journey'), pin=path.firstElementChild;
 const cards=Array.from(pin.querySelectorAll('.case'));
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const clamp=v=>Math.max(0,Math.min(v,1));
 const ease=v=>{v=clamp(v);return v*v*(3-2*v)};
 let travel=0,top=0,frame=0,active=-1;
 // Keep the full description together regardless of text wrapping.
 const blocks=cards.map(card=>Array.from(card.querySelectorAll('.meta,h3,.full-copy')));
 const source=blocks.map(group=>group.map(el=>el.innerHTML));
 let groups=[];
 function resetGroups(){
   if(!groups.length)return;
   blocks.forEach((group,i)=>group.forEach((el,k)=>{
     el.innerHTML=source[i][k];
     el.style.removeProperty('min-height');
   }));
   groups=[];
 }
 function buildGroups(){
   groups=blocks.map((group,i)=>group.map((el,k)=>{
     const tag=k===2?'div':'span';
     const mask=document.createElement(tag), content=document.createElement(tag);
     mask.className='roll-window';
     content.className='roll-line';
     content.innerHTML=source[i][k];
     mask.append(content);
     el.replaceChildren();
     el.append(mask);
     return content;
   }));
   // Equal travel for matching blocks prevents overlap or a shifting CTA.
   const heights=groups[0].map((_,k)=>Math.max(...groups.map(group=>group[k].getBoundingClientRect().height)));
   groups.forEach(group=>group.forEach((el,k)=>el.style.minHeight=heights[k]+'px'));
 }
 // Scroll chooses a complete project. Small reversals near a boundary
 // do not restart the transition. Never change the user's scroll position.
 let phase=0,target=0,from=0,started=0,duration=0;
 function draw(now){
   frame=0;
   if(!travel)return;
   const p=clamp((top-path.getBoundingClientRect().top)/travel);
   const instant=now===undefined || document.hidden;
   if(instant){
     phase=target=Math.round(p*2);
     duration=0;
   }else{
     let next=target;
     while(next<2 && p>=(next+.5)/2)next++;
     while(next>0 && p<(next*500-295)/1000)next--;
     if(next!==target){
       from=phase;
       target=next;
       started=now;
       duration=Math.min(540,Math.max(180,460*Math.abs(target-from)));
     }
     if(!duration)return;
     const progress=clamp((now-started)/duration);
     phase=from+(target-from)*progress;
     if(progress<1)frame=requestAnimationFrame(draw);
     else{phase=target;duration=0}
   }
   const index=Math.round(phase);
   if(active!==index){
     const focus=cards.includes(document.activeElement);
     cards.forEach((a,i)=>{a.inert=i!==index;a.classList.toggle('active',i===index)});
     if(focus)cards[index].focus({preventScroll:true});
     active=index;
   }
   cards.forEach((a,i)=>{
     const delta=i-phase;
     a.style.setProperty('--rise',100*ease(delta)+'%');
     groups[i].forEach((line,row)=>{
       const delay=.04*row;
       const move=t=>ease((t-delay)/.92);
       const offset=move(phase-i+1)+move(phase-i)-1;
       line.style.setProperty('--roll',-offset*100+'%');
     });
   });
 }
 function measure(){
   if(frame)cancelAnimationFrame(frame);
   frame=0;duration=0;
   resetGroups();
   if(reduced.matches || innerWidth<1200 || matchMedia('(pointer:coarse) and (hover:none)').matches){
     root.classList.remove('pinned');
     cards.forEach(a=>{a.inert=false;a.classList.remove('active')});
     travel=0;active=-1;
     return;
   }
   root.classList.add('pinned');
   buildGroups();
   top=parseFloat(getComputedStyle(pin).top);
   travel=path.offsetHeight-pin.offsetHeight;
   if(reduced.matches||!Number.isFinite(top)||pin.offsetHeight+top>innerHeight+0.5){
     resetGroups();
     root.classList.remove('pinned');
     cards.forEach(a=>{a.inert=false;a.classList.remove('active')});
     travel=0;active=-1;
   }
   draw();
 }
 addEventListener('scroll',()=>{if(!frame&&travel)frame=requestAnimationFrame(draw)},{passive:true});
 addEventListener('resize',measure);
 addEventListener('pageshow',measure);
 reduced.addEventListener('change',measure);
 document.fonts.ready.then(measure);
 measure();
})();
