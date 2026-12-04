'use strict';
const shareButton = document.getElementById('share');
const message = document.getElementById('message');
const manualUrl = document.getElementById('url');
const video = document.querySelector('video');
const url = document.querySelector('link[rel="canonical"]').href + '?utm_source=share';
const params = new URLSearchParams(location.search);
const sources = new Set(['youtube', 'youtube_profile', 'youtube_long', 'instagram', 'tiktok', 'reddit', 'discord', 'x', 'bluesky', 'facebook', 'press', 'creator', 'share', 'studio', 'direct']);
const incoming = params.get('utm_source');
let source = sources.has(incoming) ? incoming : 'direct';
if (source === 'youtube_long') {
  const cut = { dr30_yt_branch: 'branch', dr30_yt_garage: 'garage' };
  const content = params.get('utm_content');
  if (Object.hasOwn(cut, content)) source += '_' + cut[content];
}
const sent = new Set();

function measure(action) {
  if (sent.has(action) || location.hostname !== 'spaceplantcorporationofficial.github.io' ||
      incoming === 'qa' || params.has('qa') || navigator.globalPrivacyControl ||
      navigator.doNotTrack === '1' || window.doNotTrack === '1') return;
  sent.add(action);
  const event = 'dr_mercy_' + action + '_' + source;
  const body = JSON.stringify({ site: 'dead-rain-mercy', event, path: '/dead-rain/mercy/',
    source: 'dr_mercy_' + source, medium: 'organic', campaign: 'mercy_launch' });
  fetch('https://spaceplant-hub.spaceplant-roadops.workers.dev/api/t', {
    method: 'POST', body, credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true
  }).catch(() => {});
}

measure('view');
document.getElementById('store').addEventListener('click', () => measure('store'));
video.addEventListener('playing', () => measure('play'));
function measureCompletion() {
  if (!Number.isFinite(video.duration) || video.duration <= 0 || sent.has('finish')) return;
  let watched = 0;
  for (let i = 0; i < video.played.length; i++) watched += video.played.end(i) - video.played.start(i);
  if (watched >= video.duration * 0.9) measure('finish');
}
video.addEventListener('timeupdate', measureCompletion);
video.addEventListener('ended', measureCompletion);

shareButton.hidden = false;
shareButton.addEventListener('click', async () => {
  message.textContent = '';
  manualUrl.hidden = true;
  if (navigator.share) {
    try {
      await navigator.share({ title: document.title, url });
      measure('share');
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    message.textContent = 'Preview link copied.';
    measure('share');
  } catch {
    manualUrl.value = url;
    manualUrl.hidden = false;
    manualUrl.select();
    message.textContent = 'Copy the selected link.';
  }
});

document.querySelector('.watch').addEventListener('click', () => {
  video.play().catch(() => {});
});
