(()=>{
 if(!('IntersectionObserver' in window)||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const targets=document.querySelectorAll('#work .pin,.notes,#about,#contact,.bottom');
 const rows=document.querySelectorAll('#work .case:not(:first-child)');
 const reveal=el=>{
   if(!el.classList.contains('awaiting'))return;
   el.classList.remove('awaiting');
   el.classList.add('entering');
   el.addEventListener('animationend',()=>el.classList.remove('entering'),{once:true});
   observer.unobserve(el);
 };
 const observer=new IntersectionObserver(entries=>{
   for(const entry of entries)if(entry.isIntersecting)reveal(entry.target);
 },{rootMargin:'0px 0px -36px 0px'});
 targets.forEach(el=>{
   el.classList.add('awaiting');
   el.addEventListener('focusin',()=>reveal(el),{once:true});
 });
 let started=false;
 function start(){
   if(started)return;
   started=true;
   targets.forEach(el=>observer.observe(el));
   if(!document.querySelector('#work').classList.contains('pinned')){
     rows.forEach(el=>{
       el.classList.add('awaiting');
       el.addEventListener('focusin',()=>reveal(el),{once:true});
       observer.observe(el);
     });
     addEventListener('resize',()=>rows.forEach(reveal),{once:true});
   }
 }
 if(scrollY>0||location.hash)start();
 else{
   addEventListener('scroll',start,{once:true,passive:true});
   setTimeout(start,innerWidth<768?1450:3350);
 }
})();
