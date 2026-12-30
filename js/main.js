const hero=document.getElementById('hero');
const layer=document.getElementById('dots');
const ring=document.getElementById('ring');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const spacing=16;
let dots=[];
let tx=-999,ty=-999,mx=-999,my=-999,px=-999,py=-999,wasOutside=true,lastFrame=performance.now();


const chars=[];document.querySelectorAll('[data-magnetic]').forEach(line=>{
  const original=line.textContent;
  line.textContent='';
  [...original].forEach((ch,index)=>{
    
    const span=document.createElement('span');
    span.className='char';
    span.textContent=ch===' ' ? '\u00A0' : ch;
    line.appendChild(span);
    chars.push({e:span,x:0,y:0});
  });
});
const coarse=matchMedia('(hover:none), (pointer:coarse)');
let touchInput=coarse.matches;
hero.addEventListener('pointerdown',e=>{touchInput=e.pointerType==='touch'});
function moveType(){if(reduced || touchInput)return;
  const hr=hero.getBoundingClientRect();
  // Cursor proximity lifts a continuous section of the word upward.
  // No velocity/spring physics: interpolation removes rebound and wobble.
  const raw=chars.map(c=>{
    const r=c.e.getBoundingClientRect(),cx=r.left+r.width/2-c.x,cy=r.top+r.height/2-c.y;
    if(tx<-500)return 0;
    const pxg=tx+hr.left,pyg=ty+hr.top;
    const dx=cx-pxg,dy=cy-pyg;
    const dist=Math.hypot(dx,dy),radius=175;
    if(dist>=radius)return 0;
    const f=1-dist/radius;
    return -24*(f*f*(3-2*f));
  });
  const lift=raw.map((_,i)=>{let sum=0,weight=0;for(let j=Math.max(0,i-4);j<=Math.min(chars.length-1,i+4);j++){const d=Math.abs(i-j),w=[1,.82,.58,.34,.16][d];sum+=raw[j]*w;weight+=w}return sum/weight});
  for(let i=0;i<chars.length;i++){const c=chars[i];c.x+=(0-c.x)*.16;c.y+=(lift[i]-c.y)*.16;c.e.style.transform=`translate3d(${c.x.toFixed(2)}px,${c.y.toFixed(2)}px,0)`}
}
function build(){
  layer.innerHTML='';
  dots=[];
  const r=hero.getBoundingClientRect(),cols=Math.ceil(r.width/spacing)+2,rows=Math.ceil(r.height/spacing)+2;
  const frag=document.createDocumentFragment();
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    const e=document.createElement('i');
    e.className='dot';
    const dx=x*spacing,dy=y*spacing;
    e.style.left=dx+'px';
    e.style.top=dy+'px';
    frag.appendChild(e);
    dots.push({e,x:dx,y:dy,a:0,ox:0,oy:0,sc:1,active:false});
  }
  layer.appendChild(frag);
}
// A local wave on the original dot grid. Web Animations restore the live trail on finish.
hero.addEventListener('click', e=>{
  if(reduced || e.target!==hero || hero.classList.contains('inspecting')) return;
  const box=hero.getBoundingClientRect();
  for(const d of dots){
    const x=d.x+box.left-e.clientX,y=d.y+box.top-e.clientY,r=Math.hypot(x,y)||1;
    if(r>175)continue;
    const k=1-r/175;
    d.e.animate([{}, {offset:.33,opacity:.38*k,transform:
      `translate(${x/r*4*k}px,${y/r*4*k}px) scale(${1+.55*k})`}, {}],
      {delay:r*2.1,duration:520,easing:'ease-in-out'});
  }
});
let heroVisible=true;
if(typeof IntersectionObserver!=='undefined'){
  new IntersectionObserver(([entry])=>{heroVisible=entry.isIntersecting}).observe(hero);
}
function frame(now=performance.now()){
  if(!heroVisible){requestAnimationFrame(frame);return}
  const dt=Math.min(.05,Math.max(.001,(now-lastFrame)/1000));
  lastFrame=now;
  const pointerActive=!touchInput && tx>-500;
  const ax=px,ay=py;
  if(pointerActive){
    const follow=1-Math.exp(-9*dt);
    mx+=(tx-mx)*follow;
    my+=(ty-my)*follow;
  }
  const vx=mx-px,vy=my-py;
  px=mx;py=my;
  const stepDist=Math.hypot(vx,vy);
  const speed=Math.min(stepDist/(dt*60),24);
  const len=stepDist||1,nx=vx/len,ny=vy/len;
  const radius=84+speed*1.4;
  const segX=mx-ax,segY=my-ay,segLenSq=segX*segX+segY*segY;
  const minX=Math.min(ax,mx)-radius,maxX=Math.max(ax,mx)+radius;
  const minY=Math.min(ay,my)-radius,maxY=Math.max(ay,my)+radius;
  const attack=1-Math.exp(-24*dt);
  const fade=Math.exp(-1.75*dt);
  const pushFade=Math.exp(-5.5*dt);

  for(const d of dots){
    const inBounds=pointerActive&&d.x>=minX&&d.x<=maxX&&d.y>=minY&&d.y<=maxY;
    if(!d.active&&!inBounds)continue;

    let targetA=0,near=0;
    if(inBounds){
      const t=segLenSq>.0001?Math.max(0,Math.min(1,((d.x-ax)*segX+(d.y-ay)*segY)/segLenSq)):0;
      const qx=ax+segX*t,qy=ay+segY*t;
      const dist=Math.hypot(d.x-qx,d.y-qy);
      if(dist<radius){
        const k=1-dist/radius;
        targetA=k*k*.52;
      }
      const headDist=Math.hypot(d.x-mx,d.y-my);
      if(headDist<76)near=1-headDist/76;
    }

    // Hold the cursor path with fast rise and slow exponential fade-out.
    if(targetA>d.a){
      d.a+=(targetA-d.a)*attack;
    }else{
      d.a=targetA+(d.a-targetA)*fade;
    }

    const targetOx=nx*near*2.4,targetOy=ny*near*2.4;
    if(near>0){
      d.ox+=(targetOx-d.ox)*attack;
      d.oy+=(targetOy-d.oy)*attack;
    }else{
      d.ox*=pushFade;
      d.oy*=pushFade;
    }
    const targetSc=1+Math.max(near*.5,d.a*.75);
    d.sc+=(targetSc-d.sc)*(targetSc>d.sc?attack:(1-fade));

    if(d.a<.002&&targetA===0){
      if(d.active){
        d.a=0;d.ox=0;d.oy=0;d.sc=1;d.active=false;
        d.e.style.opacity='0';
        d.e.style.transform='translate(0px,0px) scale(1)';
      }
    }else{
      d.active=true;
      d.e.style.opacity=d.a.toFixed(3);
      d.e.style.transform=`translate(${d.ox.toFixed(2)}px,${d.oy.toFixed(2)}px) scale(${d.sc.toFixed(3)})`;
    }
  }
  ring.style.left=mx+'px';
  ring.style.top=my+'px';
  moveType();
  requestAnimationFrame(frame);
}
hero.addEventListener('pointermove',e=>{
  touchInput=e.pointerType==='touch';
  if(touchInput){tx=ty=-999;return}
  const r=hero.getBoundingClientRect();
  tx=e.clientX-r.left;
  ty=e.clientY-r.top;
  if(wasOutside){mx=tx;my=ty;px=mx;py=my;wasOutside=false;}
  hero.classList.add('active');
});
hero.addEventListener('pointerleave',()=>{
  tx=ty=-999;
  wasOutside=true;
  hero.classList.remove('active');
});
new ResizeObserver(build).observe(hero);
build();
if(!reduced)requestAnimationFrame(frame);


const radialSymbol=document.getElementById('radialSymbol');
if(radialSymbol && !matchMedia('(prefers-reduced-motion: reduce)').matches){
  let pointerX=-9999,pointerY=-9999;
  let symbolY=0,rot=0,last=performance.now();

  hero.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch')return;
    pointerX=e.clientX;
    pointerY=e.clientY;
  },{passive:true});
  hero.addEventListener('pointerleave',()=>{
    pointerX=pointerY=-9999;
  });

  function animateSymbol(now){
    if(!heroVisible){requestAnimationFrame(animateSymbol);return}
    const dt=Math.min(34,now-last);
    last=now;

    // getBoundingClientRect includes our current Y transform, so subtract it
    // to recover the symbol's stable layout center every frame.
    const r=radialSymbol.getBoundingClientRect();
    const cx=r.left+r.width/2;
    const cy=r.top+r.height/2-symbolY;
    const d=Math.hypot(pointerX-cx,pointerY-cy);
    const radius=175; // exactly the same proximity radius as the letters
    const f=d<radius ? 1-d/radius : 0;
    const eased=f*f*(3-2*f);
    const targetY=-14*eased;
    symbolY+=(targetY-symbolY)*.16;

    // Entire symbol remains rigid: no ray-level transforms or scaling.
    rot+=.006*dt;
    radialSymbol.style.transform=`translate3d(0,${symbolY.toFixed(2)}px,0) rotate(${rot.toFixed(2)}deg)`;
    requestAnimationFrame(animateSymbol);
  }
  requestAnimationFrame(animateSymbol);
}

const introName=document.querySelector('.name-row');
const introProduct=document.querySelector('.product-row');
const introDesigner=document.querySelector('.designer');
requestAnimationFrame(()=>{
  requestAnimationFrame(()=>{
    hero.classList.add('grid-ready');
    introName?.classList.add('intro-reveal');
    introProduct?.classList.add('intro-reveal');
    introDesigner?.classList.add('intro-reveal');
    hero.classList.add('intro-ready');
  });
});

/* Project capsule autoplay — independent from the hero/symbol animation loops. */
(() => {
  const capsule = document.getElementById('projectCapsule');
  if (!capsule || capsule.dataset.autoplayBound === 'true') return;
  capsule.dataset.autoplayBound = 'true';

  const slides = [...capsule.querySelectorAll('img')];
  if (slides.length < 2) return;

  slides.forEach((img, i) => {
    img.style.position = 'absolute';
    img.style.inset = '0';
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.objectFit = 'cover';
    img.style.opacity = i === 0 ? '1' : '0';
    img.style.transform = i === 0 ? 'scale(1)' : 'scale(1.035)';
    img.style.transition = 'opacity .72s ease, transform 1.1s ease';
    img.style.willChange = 'opacity, transform';
  });

  let index = 0;
  let timer = null;

  const show = next => {
    slides.forEach((img, i) => {
      const active = i === next;
      img.style.opacity = active ? '1' : '0';
      img.style.transform = active ? 'scale(1)' : 'scale(1.035)';
      img.style.zIndex = active ? '2' : '1';
    });
    index = next;
    capsule.setAttribute('aria-label',slides[index].alt+' 프로젝트 열기'); capsule.dataset.name=slides[index].alt.replace(' project preview','');
  };

  const start = () => {
    clearInterval(timer);
    if((!touchInput && capsule.matches(':hover,:focus-visible')) || hero.classList.contains('inspecting') || reduced)return;
    timer = setInterval(() => show((index + 1) % slides.length), 3200);
  };
  const stop = () => clearInterval(timer);

  
  capsule.onclick=()=>location.href=slides[index].dataset.href;
  capsule.onfocus=stop;
  capsule.onblur=start;
  hero.addEventListener('lenschange',start);
  capsule.addEventListener('pointerenter', stop);
  capsule.addEventListener('pointerleave', start);
  show(0);
  start();
})();


// Both switches share a theme and keep the original dark default.
const menu=document.querySelector('#mobileMenu');
const opener=document.querySelector('.menu-open');
const switches=[document.querySelector('#themeToggle'),document.querySelector('#menuTheme')];
function applyTheme(dark){
  document.documentElement.dataset.theme=dark?'dark':'light';
  document.body.classList.toggle('dark',dark);
  switches.forEach(el=>{
    el.setAttribute('aria-pressed',String(dark));
    el.setAttribute('aria-label','다크 모드');
  });
}
let pref='dark';
try{pref=localStorage.getItem('dl-theme')||pref}catch{}
applyTheme(pref!=='light');
switches.forEach(el=>el.addEventListener('click',()=>{
  applyTheme(document.documentElement.dataset.theme!=='dark');
  try{localStorage.setItem('dl-theme',document.documentElement.dataset.theme)}catch{}
}));
opener.addEventListener('click',()=>{
  opener.setAttribute('aria-expanded','true');
  menu.showModal();
});
menu.addEventListener('close',()=>opener.setAttribute('aria-expanded','false'));
menu.querySelector('.menu-close').addEventListener('click',()=>menu.close());
menu.querySelectorAll('a').forEach(a=>a.onclick=()=>menu.close());

const copyMail=document.querySelector('#copy'), msg=document.querySelector('#notice');
let resetCopy;
copyMail.onclick=async()=>{
  const link=document.querySelector('.mail a');
  try{
    await navigator.clipboard.writeText(link.textContent);
    copyMail.classList.add('done');
    hero.dispatchEvent(new Event('mailcopied'));
    msg.textContent='이메일 주소를 복사했어요.';
  }catch{
    const range=document.createRange();range.selectNodeContents(link);
    getSelection().removeAllRanges();getSelection().addRange(range);
    msg.textContent='선택된 주소를 직접 복사해 주세요.';
  }
  clearTimeout(resetCopy);
  resetCopy=setTimeout(()=>{msg.textContent='';copyMail.classList.remove('done')},2600);
};
matchMedia('(min-width:768px)').addEventListener('change',e=>{if(e.matches && menu.open)menu.close()});
// Borrow the cat's lens. Only the visible layout is copied, never the dot grid.
(() => {
  const cat=hero.querySelector('.observer'), lens=document.querySelector('#zoom');
  const world=lens.firstElementChild;
  const back=document.querySelector('#returnLens');
  // Fallback percentages are used only before layout is available.
  const treasures=[
    ['yarn',76,34,77,23,76,-10,
      '<path class="blue" fill="none" d="M52 71C68 106 104 63 79 65S89 100 106 76"/><path class="blue" d="M9 48C8 5 75 2 76 46S11 97 9 48Z"/><path fill="none" d="M13 34Q49 32 67 70M23 23Q53 24 75 54M11 54Q26 40 35 39M16 67Q33 48 46 48M29 77Q37 64 56 58M49 17L43 27M63 23L55 32"/>'],
    ['bones',52,17,49,15,72,14,
      '<path d="M7 48Q18 24 39 31L36 66Q18 68 7 48ZM38 49L84 46M48 36L53 49L47 60M63 35L68 47L62 59M82 46L100 31L99 60Z"/><circle class="ink" cx="24" cy="44" r="4"/>'],
    ['mouse',14,56,17,55,73,-9,
      '<path fill="none" d="M72 62C110 81 110 23 94 36Q85 45 103 49"/><path d="M8 62Q34 28 58 35C82 39 90 73 58 73Q24 73 8 62Z"/><path d="M42 45C18 16 69 10 57 40"/><circle class="ink" cx="31" cy="54" r="5"/><circle class="blue" cx="9" cy="62" r="4"/>'],
    ['tracks',28,76,30,70,68,18,
      '<g class="ink"><path d="M18 73Q28 49 42 71Q52 88 34 82Q11 88 18 73ZM59 30Q71 9 83 32Q90 46 72 42Q51 47 59 30Z"/><circle cx="12" cy="61" r="3"/><circle cx="27" cy="51" r="4"/><circle cx="44" cy="55" r="3"/><circle cx="54" cy="20" r="3"/><circle cx="67" cy="10" r="4"/><circle cx="84" cy="15" r="3"/></g>'],
    ['box',15,85,17,88,86,-6,
      '<path d="M12 52L94 49L88 90L19 87Z"/><path d="M18 52L16 9L39 24Q53 19 65 24L91 8L86 56Z"/><ellipse cx="36" cy="42" rx="17" ry="18"/><ellipse cx="71" cy="40" rx="16" ry="18"/><g class="ink"><circle cx="41" cy="43" r="11"/><circle cx="76" cy="41" r="10"/></g><path d="M12 54L94 52L103 65L54 69L49 58L43 68L4 65Z"/><path class="blue" d="M47 68H59V82L53 78L47 82Z"/>'],
    ['stars',18,18,18,18,54,-12,
      '<path class="blue" d="M45 12L56 40L85 43L61 59L65 87L43 70L18 81L28 56L8 34L36 38Z"/><path d="M86 9L89 20L100 23L89 26L85 36L83 25L73 21L83 19Z"/>'],
    ['milk',87,57,85,55,77,6,
      '<path d="M39 61C49 47 98 49 89 66Q117 75 87 79Q71 95 52 82Q15 81 39 61Z"/><g transform="rotate(-54 39 46)"><path d="M18 74L19 31L29 20V12H53V21L61 32V73Z"/><path class="blue" d="M19 34H61V61H19Z"/><path d="M19 31H61M29 21H53M46 45Q36 29 36 49Q38 59 47 51Z"/></g><circle cx="94" cy="44" r="4"/>'],
    ['kitten',85,18,66,89,72,10,
      '<path d="M42 62Q19 88 57 87Q79 91 70 62M68 84C105 94 94 60 84 73L75 83"/><path d="M9 14L36 27Q50 22 71 27L97 11L91 49C85 82 17 80 13 51Z"/><ellipse cx="31" cy="49" rx="20" ry="21"/><ellipse cx="73" cy="48" rx="20" ry="22"/><g class="ink"><ellipse cx="25" cy="50" rx="13" ry="16"/><ellipse cx="67" cy="49" rx="13" ry="16"/></g>']
  ];
  const help=document.querySelector('.lens-help');
  let helpTimer, explained=false, finger=false;
  const allItems=treasures.slice();
  let spots=new Map();
  function layoutTreasures(){
    const h=hero.getBoundingClientRect(), w=h.width, height=h.height;
    const boxes=['.name-row','.product-row','.designer','.intro','.observer'].map(selector=>{
      const b=hero.querySelector(selector).getBoundingClientRect();
      return {x:b.left-h.left,y:b.top-h.top,w:b.width,h:b.height};
    });
    const [name,product,designer,intro,kitty]=boxes;
    const small=w<768;
    const placed=[], result=new Map();
    // Preferred edges of the real text and illustration, in discovery order.
    const anchors={
      yarn:[kitty,small?'bottom':'right',.59],
      tracks:[designer,small?'bottom':'right',.35],
      milk:[intro,'bottom',.68],
      box:[designer,small?'top':'left',.64],
      mouse:[product,small?'bottom':'left',.26],
      bones:[product,small?'top':'right',.7],
      stars:[name,'top',.24],
      kitten:[name,small?'top':'right',.78]
    };
    for(const key of Object.keys(anchors)){
      if(!treasures.some(item=>item[0]===key))continue;
      const [box,edge,t]=anchors[key];
      const item=treasures.find(v=>v[0]===key);
      const size=Math.min(item[5],Math.max(48,Math.min(86,w*.13)));
      const r=size*.54, gap=r+(small?7:13);
      const x0=edge==='left'?box.x-gap:edge==='right'?box.x+box.w+gap:box.x+t*box.w;
      const y0=edge==='top'?box.y-gap:edge==='bottom'?box.y+box.h+gap:box.y+t*box.h;
      let best=Infinity,point;
      for(let y=r+10;y<height-r-12;y+=6){
        for(let x=r+8;x<w-r-8;x+=6){
          let score=(x-x0)**2+(y-y0)**2;
          if(score>=best)continue;
          for(const b of boxes){
            const dx=Math.max(b.x-x,0,x-b.x-b.w),dy=Math.max(b.y-y,0,y-b.y-b.h);
            score+=150*Math.max(0,r+3-Math.hypot(dx,dy))**2;
          }
          for(const p of placed)score+=80*Math.max(0,r+p.r+(small?12:28)-Math.hypot(x-p.x,y-p.y))**2;
          if(score<best){best=score;point={x,y,r}}
        }
      }
      if(point){
        placed.push(point);
        result.set(key,[100*point.x/w,100*point.y/height]);
      }
    }
    return result;
  }
  function locationOf(item){
    return spots.get(item[0]) || (hero.clientWidth<768 ? item.slice(3,5) : item.slice(1,3));
  }
  const ending=document.querySelector('#contact');
  const portfolio=document.querySelector('main .portfolio'), mirror=lens.querySelector('.mirror'),finds=lens.querySelector('.finds');
  const work=document.querySelector('#work'),pin=work.querySelector('.pin'),rail=document.querySelector('.rail');
  const extra=[
   ['#work .pin',66,9,'pencil','<path d="M16 80 68 13 90 30 38 90 12 94Z"/><path class="blue" d="M60 22 71 9Q92 14 94 28L83 39Z"/><path d="M16 80 37 90M30 74 66 34"/>'],
   ['#work .pin',89,87,'clip','<path fill="none" d="M83 37 48 79C21 110 0 76 21 53L55 15C80-11 111 20 87 49L55 85M69 35 39 70Q29 74 32 63L66 23"/>'],
   ['#work .pin',26,89,'tape','<path d="M9 43C10 6 73 4 78 38L80 57 100 57 100 84H42C21 84 8 71 9 43Z"/><circle cx="43" cy="45" r="17"/><path class="blue" d="M12 56Q34 73 57 58H99L99 83H40Q17 82 12 56Z"/><path d="M69 59V71M81 60V67M91 59V72"/>'],
   ['.notes',41,10,'book','<path d="M54 27Q31 11 8 23L11 81Q36 70 55 88Q79 76 101 80L98 17Q75 12 54 27L55 88"/><path class="blue" d="M72 18V51L80 43 88 49V16Z"/>'],
   ['.notes',81,90,'coffee','<path d="M16 40H81L74 76Q47 95 23 76ZM80 45Q114 46 77 67"/><path fill="none" d="M34 29Q23 21 35 10M56 29Q44 20 57 7M9 89H92"/>'],
   ['.notes',16,87,'pen-nib','<path d="M12 89 24 38 56 25 78 47 68 79Z"/><path class="blue" d="M45 25 63 9 96 43 82 58Z"/><path d="M13 88 42 59"/><circle cx="45" cy="55" r="6" class="ink"/>'],
   ['#about',23,47,'glasses','<path d="M8 41Q19 24 44 36Q53 80 22 74Q6 70 8 41ZM63 36Q86 28 100 39Q103 73 80 74Q58 72 63 36ZM46 44Q53 36 63 44"/><path class="blue" fill="none" d="M17 53 25 44M73 53 81 44"/>'],
   ['#about',38,78,'camera','<path d="M9 31Q10 23 20 24L34 24 40 13 64 12 71 24 94 23Q101 23 100 35L98 76Q98 85 88 85L16 84Q7 84 8 73Z"/><circle cx="53" cy="54" r="23" class="blue"/><circle cx="53" cy="54" r="13"/><path d="M79 35H90M17 17H25"/>'],['#about',71,12,'sprout','<path d="M52 58Q45 32 62 18"/><path class="blue" d="M50 45Q14 49 11 14Q50 12 50 45ZM55 35Q59 5 94 10Q93 39 55 35Z"/><path d="M25 57H81L74 91H32ZM21 50H84V61H21Z"/><path d="M45 74h1M60 74h1" stroke-width="6"/>'],
   ['#contact',16,44,'plane','<path d="M8 49 102 10 68 90 47 67 30 82 30 58Z"/><path class="blue" d="M30 58 102 10 47 67 30 82Z"/>'],
   ['#contact',83,52,'letter','<path d="M8 25 99 20 102 79 10 84Z"/><path d="M9 26 54 59 99 21M10 82 41 50M100 78 70 48"/><path class="blue" d="M53 47C34 31 22 55 54 70C82 47 66 34 53 47Z"/>'],
   ['#contact',64,36,'heart','<path fill="#ff8799" d="M53 88C-28 26 28-6 52 32C85-11 133 40 53 88Z"/>']
  ];
  let items=[],step=0,raf=0,x=0,y=0,drag=null,links=[],pinCopy,railCopy,closeTimer;
  const found=new Set();
  function celebrate(){
    clearTimeout(closeTimer);
    ending.classList.add('delighted');
    closeTimer=setTimeout(()=>ending.classList.remove('delighted'),2200);
  }
  hero.addEventListener('mailcopied',celebrate);
  function setup(){
    spots=layoutTreasures();
    items=treasures.map(t=>[hero,...locationOf(t),t[0],t[7],t[5],t[6]]);
    for(const [sel,u,v,key,svg] of extra){
      const anchor=document.querySelector(sel);
      if(sel==='.notes'&&key==='book'){items.push([anchor,51,6,key,svg,62,8]);continue}
      items.push([anchor,u,v,key,svg||allItems.find(t=>t[0]===key)[7],62,items.length%2?11:-9]);
    }
    finds.innerHTML=items.map(([, , ,key,svg,size,angle],i)=>
      '<svg aria-hidden="true" class="lost-item" data-item="'+key+'" viewBox="0 0 110 100" style="width:'+size+'px;transform:translate(-50%,-50%) rotate('+angle+'deg)"><g>'+svg+'</g><path class="glint" d="M79 12h20M89 2v20"/></svg>').join('');
    const copy=portfolio.cloneNode(true);
    copy.querySelectorAll('[id]').forEach(n=>{n.classList.add('mirror-'+n.id);n.removeAttribute('id')});
    copy.querySelectorAll('.awaiting,.entering').forEach(n=>n.classList.remove('awaiting','entering'));
    copy.querySelectorAll('img').forEach(n=>n.loading='eager');
    mirror.replaceChildren(copy);
    pinCopy=copy.querySelector('.pin');railCopy=copy.querySelector('.rail');
    const select='.case,.roll-line,details,.observer,.ending';
    const nodes=copy.querySelectorAll(select);
    links=Array.from(portfolio.querySelectorAll(select),(el,i)=>[el,nodes[i]]).filter(pair=>pair[1]);
  }
  function point(item,rect){
    return [rect.left+rect.width*item[1]/100,rect.top+rect.height*item[2]/100];
  }
  function place(cx,cy,touch=false){
    const r=lens.offsetWidth/2;
    x=touch?Math.max(r+5,Math.min(innerWidth-r-5,cx)):cx;
    y=touch?Math.max(r+76,Math.min(innerHeight-r-80,cy)):cy;
    lens.style.left=x-r+'px';lens.style.top=y-r+'px';
  }
  function render(){
    if(lens.hidden)return;
    const r=lens.offsetWidth/2,scale=finger?1.32:1.45;
    const h=hero.getBoundingClientRect(), b=portfolio.getBoundingClientRect();
    const rects=new Map([[hero,h]]);
    for(const item of items)if(!rects.has(item[0]))rects.set(item[0],item[0].getBoundingClientRect());
    const shift=(u,v)=>'translate3d('+(r+(u-x)*scale)+'px,'+(r+(v-y)*scale)+'px,0) scale('+scale+')';
    world.style.transform=shift(h.left,h.top);
    mirror.style.width=h.width+'px';
    mirror.style.transform=shift(h.left,b.top);
    if(y+r>b.top){
      if(work.classList.contains('pinned')){
        const dy=rects.get(pin).top-work.getBoundingClientRect().top;
        pinCopy.style.translate='0 '+dy+'px';
      }
      railCopy.scrollLeft=rail.scrollLeft;
      for(const [el,c] of links){
        if(el.matches('details')){if(c.open!==el.open)c.open=el.open;continue}
        if(el.classList.contains('case')||el.classList.contains('roll-line')){
          if(c.style.cssText!==el.style.cssText)c.style.cssText=el.style.cssText;
          c.classList.toggle('active',el.classList.contains('active'));
        }else{
          for(const k of ['petted','delighted'])c.classList.toggle(k,el.classList.contains(k));
        }
      }
    }
    items.forEach((item,i)=>{
      const [u,v]=point(item,rects.get(item[0])),dx=(u-x)*scale,dy=(v-y)*scale;
      const el=finds.children[i],distance=Math.hypot(dx,dy);
      el.style.display=distance<r+50?'block':'none';
      if(distance>r+50)return;
      el.style.left=r+dx+'px';el.style.top=r+dy+'px';
      if(distance<r*.78&&!found.has(i)&&!lens.classList.contains('away')){
        found.add(i);el.classList.add('discovered');
      }
    });
    raf=requestAnimationFrame(render);
  }
  function jump(){
    const item=items[step],pos=()=>point(item,item[0].getBoundingClientRect());
    const [,v]=pos();
    if(v<145||v>innerHeight-110)window.scrollBy({top:v-innerHeight*.52,behavior:'instant'});
    lens.classList.remove('away');place(...pos());
  }
  // Capture the actual pose, including an unfinished stroke, before the lens changes hands.
  let reactions=[];
  const poseParts=['.cat-head','.forepaw','.happy','.pet-heart','.open-eye','.glass .open-eye','.pupil','.glass .pupil','.teary','.teary > path:last-child'];
  function capturePose(){
    return poseParts.map(selector=>{
      const style=getComputedStyle(cat.querySelector(selector));
      return {transform:style.transform,opacity:style.opacity};
    });
  }
  function wake(pose){
    const timing=[
      [115,470],[215,460],[120,165],[0,120],
      [0,125],[0,125],[0,125],[0,125],[245,320],[525,315]
    ];
    // Apply the same timeline to the cat under the lens and the one on the page.
    for(const face of [cat,world.querySelector('.observer')]){
      poseParts.forEach((selector,i)=>{
        const el=face.querySelector(selector);
        const [delay,duration]=timing[i];
        const to=i===8||i===9 ? {opacity:1,transform:'none'} :
          i>=4 ? {opacity:0,transform:'scaleY(.08)'} :
          i>=2 ? {opacity:0,transform:pose[i].transform} : {transform:'none',opacity:1};
        const animation=el.animate([pose[i],to],{
          delay,duration,fill:'backwards',easing:'cubic-bezier(.35,0,.2,1)'
        });
        reactions.push(animation);
      });
    }
  }
  function toggle(on, event){
    if(on===!lens.hidden)return;
    reactions.forEach(a=>a.cancel());
    reactions=[];
    const pose=on && event?.currentTarget===cat && !reduced && cat.classList.contains('petted') ? capturePose() : null;
    hero.classList.toggle('waking',!!pose);
    hero.classList.toggle('inspecting',on);
    world.classList.toggle('inspecting',on);
    ending.classList.toggle('inspecting',on);
    document.body.classList.toggle('borrowing',on);
    cat.setAttribute('aria-pressed',String(on));
    cat.setAttribute('aria-label',on?'돋보기 돌려주기':'돋보기 빌리기');
    lens.hidden=back.hidden=!on;
    hero.dispatchEvent(new Event('lenschange'));
    world.replaceChildren();
    clearTimeout(helpTimer);
    help.hidden=true;
    if(!on){
      finger=false;

      cancelAnimationFrame(raf);raf=0;drag=null;
      mirror.replaceChildren();finds.replaceChildren();
      lens.classList.remove('touch-lens','away');
      if(event?.type==='keydown'||document.activeElement===back) cat.focus({preventScroll:true});
      celebrate();
      return;
    }
    clearTimeout(closeTimer);ending.classList.remove('delighted');
    finger=event?.pointerType==='touch'||(touchInput && event?.detail>0);
    treasures.splice(0,treasures.length,...allItems.filter(item=>hero.clientWidth>=768||!['milk','stars'].includes(item[0])));
    if(finger && !explained){
      explained=true;help.hidden=false;
      helpTimer=setTimeout(()=>{help.hidden=true},2300);
    }
    world.inert=true;
    world.style.width=hero.clientWidth+'px';
    world.style.height=hero.clientHeight+'px';
    for(const selector of ['.grid','.page']){
      const copy=hero.querySelector(selector).cloneNode(true);
      copy.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));
      world.append(copy);
    }
    lens.classList.toggle('touch-lens',finger);
    setup();
    raf=requestAnimationFrame(render);
    if(pose)wake(pose);
    // Pointer activation starts at the click. Keyboard activation starts on a treasure.
    if(event?.detail>0 || event?.pointerType){
      step=-1;
      place(event.clientX,event.clientY,finger);
    }else{
      step=0;
      jump();
    }
  }
  {
    const el=cat;
    el.addEventListener('pointerdown',e=>{
      if(e.pointerType==='mouse'&&e.button===0)e.preventDefault();
    });
    el.addEventListener('click',e=>{
      if(el.consumeStroke?.()&&e.detail)return;
      toggle(lens.hidden,e);
    });
    el.addEventListener('keydown',e=>{
      if(e.key==='Enter'||e.key===' '){
        e.preventDefault();if(!e.repeat)toggle(lens.hidden,e);
      }
    });
  }
  const capsule=hero.querySelector('.project-capsule');
  capsule.addEventListener('keydown',e=>{
    if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)capsule.click()}
  });
  back.addEventListener('click',e=>toggle(false,e));
  lens.addEventListener('pointerdown',e=>{
    if(!finger)return;
    drag={id:e.pointerId,dx:x-e.clientX,dy:y-e.clientY};
    lens.setPointerCapture(e.pointerId);help.hidden=true;
  });
  lens.addEventListener('pointermove',e=>{
    if(drag&&drag.id===e.pointerId)place(e.clientX+drag.dx,e.clientY+drag.dy,true);
  });
  lens.addEventListener('lostpointercapture',()=>drag=null);
  function checkControl(target){
    const control=target?.closest('.subnav,button,summary,.more,.mail,.view-project,.toplink,.project-capsule,.scroll,.observer,.story,.case h3');
    lens.classList.toggle('away',!!control);
  }
  document.addEventListener('pointermove',e=>{
    if(lens.hidden||finger||e.pointerType==='touch')return;
    checkControl(e.target);
    place(e.clientX,e.clientY);
  },{passive:true});
  addEventListener('scroll',()=>{
    if(!lens.hidden&&!finger)checkControl(document.elementFromPoint(x,y));
  },{passive:true});
  document.addEventListener('keydown',e=>{
    if(lens.hidden||document.querySelector('dialog[open]'))return;
    if(e.key==='Escape'){toggle(false,e);return}
    if(e.key.startsWith('Arrow')&&!e.target.closest('.rail')){
      e.preventDefault();
      const previous=/Left|Up/.test(e.key);
      if(step<0&&previous)step=0;
      step=(step+(previous?-1:1)+items.length)%items.length;
      jump();
    }
  });
  let lastWidth=window.innerWidth;
  window.addEventListener('resize',()=>{
    if(!lens.hidden && (lastWidth!==window.innerWidth||!finger))toggle(false);
    else if(!lens.hidden)place(x,y,true);
    lastWidth=window.innerWidth;
  });
})();
// Count deliberate back-and-forth strokes, ignoring jitter and single passes.
document.querySelectorAll('main .observer').forEach(cat=>{
  let ignoreCatClick=false;
  cat.consumeStroke=()=>{const old=ignoreCatClick;ignoreCatClick=false;return old};
  const trail=[];
  let timer;
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function reset(){trail.length=0;}
  function settle(){
    clearTimeout(timer);
    cat.classList.remove('petted');
    reset();
  }
  function enjoy(){
    cat.classList.add('petted');
    clearTimeout(timer);
    timer=setTimeout(settle,2200);
  }
  if(cat.closest('.ending')){
    cat.addEventListener('click',enjoy);
    cat.addEventListener('keydown',e=>{
      if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)enjoy()}
    });
  }
  let touchStart;
  cat.addEventListener('pointerdown',e=>{
    ignoreCatClick=false;
    if(e.pointerType!=='touch')return;
    reset();
    cat.setPointerCapture(e.pointerId);
    touchStart={x:e.clientX,y:e.clientY,t:e.timeStamp};
    trail.push(touchStart);
  });
  cat.addEventListener('pointerup',()=>{touchStart=null;reset()});
  cat.addEventListener('pointercancel',()=>{touchStart=null;ignoreCatClick=false;reset()});
  cat.addEventListener('pointerleave',reset);
  hero.addEventListener('lenschange',settle);
  cat.addEventListener('pointermove',e=>{
    if((hero.contains(cat)&&hero.classList.contains('inspecting')) || (e.pointerType==='touch'&&!touchStart))return;
    const point={x:e.clientX,y:e.clientY,t:e.timeStamp};
    if(touchStart && distance(point,touchStart)>8)ignoreCatClick=true;
    const prev=trail[trail.length-1];
    if(prev && point.t-prev.t>520)reset();
    while(trail.length && point.t-trail[0].t>1250)trail.shift();
    if(trail.length && distance(point,prev)<4)return;
    trail.push(point);
    const limit=Math.max(12,Math.min(24,cat.getBoundingClientRect().width*.23));
    // A return stroke or loop travels substantially farther than its chord.
    let path=0,reach=0;
    for(let i=trail.length-2;i>=0;i--){
      path+=distance(trail[i],trail[i+1]);
      const chord=distance(trail[i],point);
      reach=Math.max(reach,chord);
      if(path>=2*limit && reach>=limit*.8 && chord<=path*.52){
        enjoy();
        trail.splice(0,trail.length-1);
        break;
      }
    }
  });
});

// Follow the cursor in page coordinates, including when the wheel is moving.
(()=>{
 if(reduced)return;
 const page=document.querySelector('main>.portfolio');
 let x=-500,y=-500,frame=0,fade;
 function draw(){
   frame=0;
   const r=page.getBoundingClientRect();
   const target=document.elementFromPoint(x,y);
   const strength=target?.closest('#contact') ? 0.36 :
     target?.closest('#about') ? 0.26 : target?.closest('.notes') ? 0.18 : 0.21;
   page.style.setProperty('--dx',x-r.left+'px');
   page.style.setProperty('--dy',y-r.top+'px');
   page.style.setProperty('--power',y<r.top-160?0:strength);
 }
 function queue(){if(!frame)frame=requestAnimationFrame(draw)}
 document.addEventListener('pointermove',e=>{x=e.clientX;y=e.clientY;queue()},{passive:true});
 document.addEventListener('pointerdown',e=>{clearTimeout(fade);x=e.clientX;y=e.clientY;queue()},{passive:true});
 document.addEventListener('pointerup',e=>{if(e.pointerType==='touch')fade=setTimeout(()=>{x=y=-500;queue()},600)});
 addEventListener('scroll',queue,{passive:true});
 document.documentElement.addEventListener('pointerleave',()=>{x=y=-500;queue()});
})();