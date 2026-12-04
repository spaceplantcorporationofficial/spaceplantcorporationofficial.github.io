'use strict';
const es = document.documentElement.lang === 'es';
const words = es ? {
  toys:['pato','fresa','estrella','taza','cristal','nube'], round:'Ronda', coordinate:'casilla',
  start:'Toca las tres copias del mismo juguete.', selected:'seleccionados', no:'Casi. Prueba con tres juguetes iguales.',
  win:'¡Trío encontrado!', end:'¡Tres de tres! Te espera un montón nuevo cada día en la app.', retry:'Volver a jugar', next:'Siguiente ronda',
  share:'¿Puedes encontrar los tres juguetes iguales?', copied:'Enlace copiado.', copy:'Copia este enlace'
} : {
  toys:['duck','strawberry','star','teacup','crystal','cloud'], round:'Round', coordinate:'square',
  start:'Tap all three copies of the same toy.', selected:'selected', no:'Almost! Try three toys of the same kind.',
  win:'You found the trio!', end:'Three for three! A fresh daily pile is waiting in the app.', retry:'Play again', next:'Next round',
  share:'Can you find the three matching toys?', copied:'Link copied.', copy:'Copy this link'
};
const rounds = [[0,1,2,1,3,4,5,0,1],[4,0,3,1,4,2,4,5,3],[2,5,3,0,1,5,3,3,4]];
const board = document.querySelector('#board'), feedback = document.querySelector('#feedback'), next = document.querySelector('#next');
const params = new URLSearchParams(location.search);
const known = ['studio','games','press','x','youtube','reddit','bluesky','instagram','facebook','share','hub','embed','indexnow','news','social','playnewt','openplayer','qa'];
const raw = params.get('utm_source') || '';
const referrals = {
  'spaceplant-hub.spaceplant-roadops.workers.dev':'hub', 'openplayer.one':'openplayer', 'playnewt.com':'playnewt',
  'x.com':'x', 't.co':'x', 'youtube.com':'youtube', 'www.youtube.com':'youtube'
};
const referrerHost = document.referrer ? new URL(document.referrer).hostname : '';
const source = known.includes(raw) ? raw : raw === 'spaceplant-hub' ? 'hub' : referrals[referrerHost] || 'direct';
function measure(event) {
  if (source === 'qa' || location.hostname !== 'spaceplantcorporationofficial.github.io' || navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
  const body = JSON.stringify({site:'happy-little-pile',event,path:location.pathname,source:'hlp_dec4_'+source,medium:'organic',campaign:'find_the_trio'});
  fetch('https://spaceplant-hub.spaceplant-roadops.workers.dev/api/t', {method:'POST',body,keepalive:true,credentials:'omit',referrerPolicy:'no-referrer'}).catch(()=>{});
}
let round = 0;
function showRound() {
  document.querySelector('#round').textContent = words.round+' '+(round+1)+' / '+rounds.length;
  board.replaceChildren();
  rounds[round].forEach((toy,i)=>{
    const btn = document.createElement('button');
    btn.type='button'; btn.dataset.toy=String(toy); btn.setAttribute('aria-pressed','false');
    btn.setAttribute('aria-label',words.toys[toy]+', '+words.coordinate+' '+(i+1));
    btn.style.backgroundPosition=(toy%3*50)+'% '+(toy<3?0:100)+'%';
    board.append(btn);
  });
  feedback.textContent=words.start;next.hidden=true;
}
board.addEventListener('click', e=>{
  const tile=e.target.closest('button');
  if(!tile || tile.disabled)return;
  tile.setAttribute('aria-pressed',String(tile.getAttribute('aria-pressed')!=='true'));
  const chosen=[...board.querySelectorAll('[aria-pressed="true"]')];
  if(chosen.length<3){feedback.textContent=chosen.length+' / 3 '+words.selected;return;}
  if(!chosen.every(b=>b.dataset.toy===tile.dataset.toy)){
    chosen.forEach(b=>b.setAttribute('aria-pressed','false')); feedback.textContent=words.no;return;
  }
  for(const b of board.children)b.disabled=true;
  const last=round===rounds.length-1;
  feedback.textContent=last?words.end:words.win;next.textContent=last?words.retry:words.next;next.hidden=false;
  if(last)measure('challenge_complete');
  next.focus({preventScroll:true});
});
next.addEventListener('click',()=>{round=(round+1)%rounds.length;showRound();board.firstElementChild.focus({preventScroll:true});});
document.querySelectorAll('[data-store]').forEach(a=>a.addEventListener('click',()=>measure('app_store_click')));
const language=document.querySelector('.lang'); if(source!=='direct')language.search='?utm_source='+source;
const share=document.querySelector('#share');
share.hidden=false;
share.addEventListener('click',async()=>{
  const url=new URL(document.querySelector('link[rel=canonical]').href);url.searchParams.set('utm_source','share');
  try{
    if(navigator.share){await navigator.share({title:'Happy Little Pile',text:words.share,url:url.href});}
    else{await navigator.clipboard.writeText(url.href);document.querySelector('#share-state').textContent=words.copied;}
    measure('share_click');
  }catch(e){if(e.name!=='AbortError'){const manual=document.querySelector('#share-url');manual.hidden=false;manual.href=url.href;manual.textContent=words.copy;}}
});
showRound();measure('page_view');
