const audio = document.getElementById('audio-engine');
let playlist = [];
let currentIndex = -1;
let likes = JSON.parse(localStorage.getItem('ym_likes') || '[]');
let offlineTracks = [];
let isShuffle = false;
let isRepeat = false;
let sleepTimeout = null;

document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.target).classList.add('active');
  });
});

document.querySelectorAll('.sub-tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.sub-tab').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('likes-list').classList.toggle('hidden', btn.dataset.sub !== 'likes');
    document.getElementById('offline-list').classList.toggle('hidden', btn.dataset.sub !== 'offline');
  });
});

async function fetchTracks(query, containerId) {
  const container = document.getElementById(containerId);
  container.innerHTML = '<p class="empty-hint">Загрузка волны...</p>';
  try {
    const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
    const data = await res.json();
    renderTrackList(data.tracks || [], containerId);
    return data.tracks || [];
  } catch (e) {
    container.innerHTML = '<p class="empty-hint">Ошибка сети. Проверьте интернет.</p>';
    return [];
  }
}

function renderTrackList(tracks, containerId) {
  const container = document.getElementById(containerId);
  container.innerHTML = '';
  if (!tracks.length) {
    container.innerHTML = '<p class="empty-hint">Ничего не найдено</p>';
    return;
  }

  tracks.forEach((track, idx) => {
    const el = document.createElement('div');
    el.className = 'track-item';
    if (playlist[currentIndex]?.id === track.id) el.classList.add('active');
    el.innerHTML = `
      <img src="${track.cover}" alt="" />
      <div class="track-meta">
        <div class="track-name">${track.title}</div>
        <div class="track-artist">${track.artist}</div>
      </div>
      <span class="track-dur">${track.duration || ''}</span>
    `;
    el.addEventListener('click', () => {
      playlist = tracks;
      playTrack(idx);
    });
    container.appendChild(el);
  });
}

function playTrack(index) {
  if (index < 0 || index >= playlist.length) return;
  currentIndex = index;
  const track = playlist[currentIndex];

  audio.src = track.url;
  audio.play().catch(() => {});

  document.getElementById('mini-player').classList.remove('hidden');
  document.getElementById('mini-cover').src = track.cover;
  document.getElementById('mini-title').textContent = track.title;
  document.getElementById('mini-artist').textContent = track.artist;

  document.getElementById('full-cover').src = track.cover;
  document.getElementById('full-title').textContent = track.title;
  document.getElementById('full-artist').textContent = track.artist;

  updateLikeButtons();
  updatePlayState(true);
  setupMediaSession(track);
}

function updatePlayState(isPlaying) {
  const icon = isPlaying ? '❚❚' : '▶';
  document.getElementById('mini-play').textContent = icon;
  document.getElementById('btn-play-pause').textContent = icon;
  document.getElementById('wave-play-icon').textContent = icon;
  document.getElementById('btn-my-wave').classList.toggle('playing', isPlaying);
  document.getElementById('wave-status').textContent = isPlaying ? 'Играет ваш поток' : 'Нажми, чтобы слушать';
}

function togglePlay() {
  if (!audio.src) {
    if (playlist.length) playTrack(0);
    return;
  }
  if (audio.paused) {
    audio.play();
    updatePlayState(true);
  } else {
    audio.pause();
    updatePlayState(false);
  }
}

function nextTrack() {
  if (!playlist.length) return;
  if (isShuffle) {
    playTrack(Math.floor(Math.random() * playlist.length));
  } else {
    playTrack((currentIndex + 1) % playlist.length);
  }
}

function prevTrack() {
  if (!playlist.length) return;
  playTrack((currentIndex - 1 + playlist.length) % playlist.length);
}

function setupMediaSession(track) {
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artist,
      album: 'Моя Волна',
      artwork: [{ src: track.cover, sizes: '512x512', type: 'image/png' }]
    });
    navigator.mediaSession.setActionHandler('play', togglePlay);
    navigator.mediaSession.setActionHandler('pause', togglePlay);
    navigator.mediaSession.setActionHandler('previoustrack', prevTrack);
    navigator.mediaSession.setActionHandler('nexttrack', nextTrack);
  }
}

function toggleLike() {
  const track = playlist[currentIndex];
  if (!track) return;
  const exists = likes.findIndex(t => t.id === track.id);
  if (exists >= 0) {
    likes.splice(exists, 1);
  } else {
    likes.unshift(track);
  }
  localStorage.setItem('ym_likes', JSON.stringify(likes));
  updateLikeButtons();
  renderLikes();
}

function updateLikeButtons() {
  const track = playlist[currentIndex];
  const isLiked = track && likes.some(t => t.id === track.id);
  ['mini-like', 'full-like'].forEach(id => {
    const btn = document.getElementById(id);
    btn.textContent = isLiked ? '♥' : '♡';
    btn.classList.toggle('liked', isLiked);
  });
}

function renderLikes() {
  document.getElementById('likes-count').textContent = likes.length;
  renderTrackList(likes, 'likes-list');
}

document.getElementById('file-upload').addEventListener('change', (e) => {
  const files = Array.from(e.target.files);
  files.forEach(file => {
    const blobUrl = URL.createObjectURL(file);
    offlineTracks.unshift({
      id: 'local_' + Date.now() + Math.random(),
      title: file.name.replace(/\.[^/.]+$/, ''),
      artist: 'Локальный файл',
      duration: 'MP3',
      url: blobUrl,
      cover: 'https://placehold.co'
    });
  });
  document.getElementById('offline-count').textContent = offlineTracks.length;
  renderTrackList(offlineTracks, 'offline-list');
});

document.getElementById('btn-my-wave').addEventListener('click', () => {
  if (!audio.src) {
    playTrack(0);
  } else {
    togglePlay();
  }
});

document.querySelectorAll('.chip').forEach(chip => {
  chip.addEventListener('click', async () => {
    document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    const tracks = await fetchTracks(chip.dataset.query, 'wave-list');
    if (tracks.length) {
      playlist = tracks;
      playTrack(0);
    }
  });
});

document.getElementById('search-btn').addEventListener('click', () => {
  const q = document.getElementById('search-input').value.trim();
  if (q) fetchTracks(q, 'search-results');
});

document.getElementById('search-input').addEventListener('keypress', (e) => {
  if (e.key === 'Enter') document.getElementById('search-btn').click();
});

document.getElementById('mini-play').addEventListener('click', togglePlay);
document.getElementById('btn-play-pause').addEventListener('click', togglePlay);
document.getElementById('btn-next').addEventListener('click', nextTrack);
document.getElementById('btn-prev').addEventListener('click', prevTrack);
document.getElementById('mini-like').addEventListener('click', toggleLike);
document.getElementById('full-like').addEventListener('click', toggleLike);

document.getElementById('open-full-player').addEventListener('click', () => {
  document.getElementById('full-player').classList.add('open');
});
document.getElementById('close-full-player').addEventListener('click', () => {
  document.getElementById('full-player').classList.remove('open');
});

document.getElementById('btn-shuffle').addEventListener('click', (e) => {
  isShuffle = !isShuffle;
  e.target.style.color = isShuffle ? '#ffcc00' : '#fff';
});

document.getElementById('btn-repeat').addEventListener('click', (e) => {
  isRepeat = !isRepeat;
  audio.loop = isRepeat;
  e.target.style.color = isRepeat ? '#ffcc00' : '#fff';
});

document.getElementById('sleep-timer-btn').addEventListener('click', () => {
  if (sleepTimeout) {
    clearTimeout(sleepTimeout);
    sleepTimeout = null;
    alert('Таймер сна отключен');
  } else {
    sleepTimeout = setTimeout(() => {
      audio.pause();
      updatePlayState(false);
    }, 30 * 60 * 1000);
    alert('Музыка выключится через 30 минут');
  }
});

audio.addEventListener('timeupdate', () => {
  if (!audio.duration) return;
  const pct = (audio.currentTime / audio.duration) * 100;
  document.getElementById('seek-bar').value = pct;
  document.getElementById('mini-progress').style.width = pct + '%';
  document.getElementById('current-time').textContent = formatTime(audio.currentTime);
  document.getElementById('total-time').textContent = formatTime(audio.duration);
});

document.getElementById('seek-bar').addEventListener('input', (e) => {
  if (audio.duration) {
    audio.currentTime = (e.target.value / 100) * audio.duration;
  }
});

audio.addEventListener('ended', () => {
  if (!isRepeat) nextTrack();
});

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

(async () => {
  renderLikes();
  const initialTracks = await fetchTracks('популярная музыка', 'wave-list');
  playlist = initialTracks;
})();
