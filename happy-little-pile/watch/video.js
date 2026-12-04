'use strict';

const cuts = {
  tiktok: {file:'find-the-trio', poster:'poster', question:'Can you spot', subject:'the trio?', prompt:'Three of these toys match. See if you can spot them before the reveal.'},
  tiktok_b: {file:'two-ducks', question:'Two ducks.', subject:'Where’s the third?', prompt:'Look closely at the little ducks. Can you pick out the matching three?'},
  x: {file:'spot-the-trio', question:'Nine seconds.', subject:'One trio.', prompt:'Look for three identical toys in this nine-second puzzle.'},
  youtube: {file:'double-round', question:'Two rounds.', subject:'Two trios.', prompt:'Find one matching set, then watch the toys change. Can you catch the second trio too?'},
  instagram: {file:'tea-break', question:'Take a little', subject:'tea break.', prompt:'Look for the matching teacups in this little toy puzzle.'}
};
const requested = params.get('cut');
const cut = Object.hasOwn(cuts, requested) ? requested : 'tiktok';
const current = cuts[cut];
const video = document.querySelector('video');
const choose = document.querySelector('#choose-cut');
const download = document.querySelector('#download-clip');
const film = './' + current.file + '.mp4';

choose.value = cut;
document.querySelector('#cut-controls').hidden = false;
document.querySelector('#question').textContent = current.question;
document.querySelector('#subject').textContent = current.subject;
document.querySelector('#prompt').textContent = current.prompt;
video.setAttribute('aria-label', current.question + ' ' + current.subject);
download.href = film;
if (cut !== 'tiktok') {
  video.height = cut === 'x' ? 1350 : 1920;
  video.style.aspectRatio = cut === 'x' ? '4 / 5' : '9 / 16';
  video.poster = './' + (current.poster || current.file) + '.jpg';
  video.querySelector('source').src = film;
  video.querySelector('a').href = film;
  video.load();
}
choose.addEventListener('change', () => {
  const destination = new URL(location.href);
  destination.searchParams.set('cut', choose.value);
  location.assign(destination);
});
measure('page_view');
download.addEventListener('click', () => measure('video_download'));
video.addEventListener('playing', () => measure('video_play'), {once:true});
video.addEventListener('ended', () => measure('video_complete'), {once:true});
