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
matchMedia('(min-width:768px)').addEventListener('change',e=>{if(e.matches && menu.open)menu.close()});
const dialog=document.querySelector('#preview');
if(dialog){
  const [close,prev,next]=dialog.querySelectorAll('button');
  const pieces=[...document.querySelectorAll('.piece')];
  let current=0;
  function preview(i){
    current=(i+pieces.length)%pieces.length;
    const item=pieces[current], title=item.querySelector('strong').textContent;
    dialog.querySelector('img').src=item.querySelector('img').src;
    dialog.querySelector('img').alt=title+' 디자인 시안';
    dialog.querySelector('h2').textContent=title;
    dialog.querySelector('p').textContent=item.dataset.desc;
    dialog.querySelector('small').textContent='DESIGN LAB  /  '+item.querySelector('small').textContent;
    dialog.querySelector('footer span').textContent=String(current+1).padStart(2,'0')+' / '+String(pieces.length).padStart(2,'0');
    dialog.scrollTop=0;
  }
  pieces.forEach((item,i)=>item.onclick=()=>{preview(i);dialog.showModal()});
  close.onclick=()=>dialog.close();
  prev.onclick=()=>preview(current-1);
  next.onclick=()=>preview(current+1);
  dialog.onkeydown=e=>{if(e.key==='ArrowRight')next.click();if(e.key==='ArrowLeft')prev.click()};
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
  
}