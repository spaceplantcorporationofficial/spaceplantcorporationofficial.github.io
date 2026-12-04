'use strict';
const params = new URLSearchParams(location.search);
const known = ['studio','games','press','x','youtube','tiktok','tiktok_a','tiktok_b','reddit','bluesky','instagram','facebook','share','hub','embed','indexnow','news','social','playnewt','openplayer','qa'];
const raw = params.get('utm_source') || '';
const referrals = {
  'spaceplant-hub.spaceplant-roadops.workers.dev':'hub', 'openplayer.one':'openplayer', 'playnewt.com':'playnewt',
  'x.com':'x', 't.co':'x', 'youtube.com':'youtube', 'www.youtube.com':'youtube',
  'youtu.be':'youtube','m.youtube.com':'youtube','tiktok.com':'tiktok','www.tiktok.com':'tiktok','vm.tiktok.com':'tiktok',
  'instagram.com':'instagram','www.instagram.com':'instagram','l.instagram.com':'instagram','twitter.com':'x'
};
const referrerHost = document.referrer ? new URL(document.referrer).hostname : '';
const source = known.includes(raw) ? raw : raw === 'spaceplant-hub' ? 'hub' : referrals[referrerHost] || 'direct';
function measure(event) {
  if (source === 'qa' || location.hostname !== 'spaceplantcorporationofficial.github.io' || navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
  const watchCut = document.querySelector('#choose-cut')?.value;
  const measurementPath = watchCut ? location.pathname + '?cut=' + encodeURIComponent(watchCut) : location.pathname;
  const body = JSON.stringify({site:'happy-little-pile',event,path:measurementPath,source:'hlp_dec4_'+source,medium:'organic',campaign:'find_the_trio'});
  fetch('https://spaceplant-hub.spaceplant-roadops.workers.dev/api/t', {method:'POST',body,keepalive:true,credentials:'omit',referrerPolicy:'no-referrer'}).catch(()=>{});
}

document.querySelectorAll('[data-store]').forEach(link => {
  link.addEventListener('click', () => measure('app_store_click'));
});
if (source !== 'direct') {
  for (const link of document.querySelectorAll('[data-campaign-link], .lang')) {
    const destination = new URL(link.href);
    destination.searchParams.set('utm_source', source);
    link.href = destination.href;
  }
}
