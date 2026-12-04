'use strict';
const video = document.querySelector('video');
measure('page_view');
video.addEventListener('playing', () => measure('video_play'), {once:true});
video.addEventListener('ended', () => measure('video_complete'), {once:true});
