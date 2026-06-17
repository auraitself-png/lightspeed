/* ============================================================
   Light-speed — app.js
   Core: Audius API + audio engine + navigation + mini player
============================================================ */

const APP_NAME = "Light-speed";

/* ── STATE ── */
const state = {
  audiusHost   : null,
  queue        : [],
  currentIndex : -1,
  isPlaying    : false,
  isSeeking    : false,
  currentView  : "home",
};

/* ── DOM ── */
const dom = {
  audio       : document.getElementById("audio-engine"),
  statusMsg   : document.getElementById("status-msg"),
  trackList   : document.getElementById("track-list"),
  trendingList: document.getElementById("trending-list"),
  searchInput : document.getElementById("search-input"),
  searchClear : document.getElementById("search-clear"),
  miniPlayer  : document.getElementById("mini-player"),
  miniArt     : document.getElementById("mini-art"),
  miniTitle   : document.getElementById("mini-title"),
  miniArtist  : document.getElementById("mini-artist"),
  miniPlay    : document.getElementById("mini-play"),
  miniNext    : document.getElementById("mini-next"),
};

/* ════════════════════════════════════════
   NAVIGATION
════════════════════════════════════════ */
function navigate(viewId) {
  document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));

  const view = document.getElementById(`view-${viewId}`);
  const btn  = document.querySelector(`.nav-btn[data-view="${viewId}"]`);
  if (view) view.classList.add("active");
  if (btn)  btn.classList.add("active");
  state.currentView = viewId;
}

document.querySelectorAll(".nav-btn").forEach(btn => {
  btn.addEventListener("click", () => navigate(btn.dataset.view));
});

document.getElementById("home-search-btn").addEventListener("click", () => {
  navigate("search");
  setTimeout(() => dom.searchInput.focus(), 200);
});

/* ════════════════════════════════════════
   AUDIUS API
════════════════════════════════════════ */
async function resolveAudiusHost() {
  try {
    const res  = await fetch("https://api.audius.co", { signal: AbortSignal.timeout(5000) });
    const json = await res.json();
    state.audiusHost = json?.data?.[0] ?? "https://discoveryprovider.audius.co";
  } catch {
    state.audiusHost = "https://discoveryprovider.audius.co";
  }
  console.log("[Audius] Host →", state.audiusHost);
}

async function searchAudius(query) {
  setStatus("Searching…");
  dom.trackList.innerHTML = "";
  try {
    const url  = `${state.audiusHost}/v1/tracks/search?query=${encodeURIComponent(query)}&limit=20&app_name=${APP_NAME}`;
    const res  = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const tracks = (json?.data ?? []).map(normalise);
    if (!tracks.length) { setStatus("No results found."); return; }
    state.queue = tracks;
    renderTrackList(tracks, dom.trackList, { showHeart: true, showMore: true });
    setStatus(`${tracks.length} tracks`);
  } catch (err) {
    setStatus("Search failed — check connection.");
    console.error(err);
  }
}

async function fetchTrending() {
  try {
    const url  = `${state.audiusHost}/v1/tracks/trending?limit=10&app_name=${APP_NAME}`;
    const res  = await fetch(url, { signal: AbortSignal.timeout(8000) });
    const json = await res.json();
    const tracks = (json?.data ?? []).map(normalise);
    if (!tracks.length) return;
    // Trending has its own queue separate from search
    renderTrackList(tracks, dom.trendingList, { showHeart: true, showMore: true, queueId: "trending" });
  } catch (err) {
    console.warn("[Audius] Trending failed:", err.message);
  }
}

/* ── Normalise ── */
function normalise(t) {
  return {
    id        : t.id,
    title     : t.title     ?? "Untitled",
    artist    : t.user?.name ?? "Unknown Artist",
    duration  : t.duration  ?? 0,
    artUrl    : t.artwork?.["480x480"] ?? t.artwork?.["150x150"] ?? "",
    streamUrl : `${state.audiusHost}/v1/tracks/${t.id}/stream?app_name=${APP_NAME}`,
  };
}

/* ════════════════════════════════════════
   RENDERING
════════════════════════════════════════ */
const PLACEHOLDER = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 52 52'%3E%3Crect width='52' height='52' fill='%231c1c1c'/%3E%3Ccircle cx='26' cy='24' r='10' fill='%23282828'/%3E%3Ccircle cx='26' cy='24' r='3.5' fill='%23333'/%3E%3C/svg%3E";

function renderTrackList(tracks, container, opts = {}) {
  container.innerHTML = "";
  const { showHeart = false, showMore = false, showDrag = false, queueId = "search" } = opts;

  tracks.forEach((track, index) => {
    const card = document.createElement("div");
    card.className = "track-card";
    card.dataset.index = index;
    card.dataset.queueId = queueId;

    const isLiked = library.isLiked(track.id);

    card.innerHTML = `
      <img class="track-thumb"
        src="${track.artUrl || PLACEHOLDER}"
        alt="${escHtml(track.title)}"
        loading="lazy"
        onerror="this.src='${PLACEHOLDER}'"
      />
      <div class="track-info">
        <p class="track-name">${escHtml(track.title)}</p>
        <p class="track-artist">${escHtml(track.artist)}</p>
      </div>
      <div class="track-actions">
        ${showHeart ? `
          <button class="track-action-btn heart-btn ${isLiked ? "liked" : ""}"
            aria-label="${isLiked ? "Unlike" : "Like"}" data-track-id="${track.id}">
            <svg viewBox="0 0 24 24" fill="${isLiked ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
            </svg>
          </button>` : ""}
        ${showMore ? `
          <button class="track-action-btn more-btn"
            aria-label="Add to playlist" data-track-index="${index}" data-queue-id="${queueId}">
            <svg viewBox="0 0 24 24" fill="currentColor">
              <circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/>
            </svg>
          </button>` : ""}
        ${showDrag ? `<span class="drag-handle" aria-label="Drag to reorder">⠿</span>` : ""}
      </div>
    `;

    // Play track on card tap (but not on button taps)
    card.addEventListener("click", e => {
      if (e.target.closest(".track-action-btn") || e.target.closest(".drag-handle")) return;
      // Set active queue to this list's tracks
      if (queueId === "trending") {
        const trendTracks = Array.from(dom.trendingList.querySelectorAll(".track-card"))
          .map(c => tracks[parseInt(c.dataset.index)]);
        state.queue = trendTracks;
      }
      loadTrack(index);
    });

    container.appendChild(card);
  });

  // Wire heart buttons
  container.querySelectorAll(".heart-btn").forEach(btn => {
    btn.addEventListener("click", e => {
      e.stopPropagation();
      const trackId = btn.dataset.trackId;
      const track   = tracks.find(t => t.id === trackId);
      if (!track) return;
      library.toggleLike(track);
      // Update button state
      const nowLiked = library.isLiked(trackId);
      btn.classList.toggle("liked", nowLiked);
      btn.querySelector("svg").setAttribute("fill", nowLiked ? "currentColor" : "none");
      btn.setAttribute("aria-label", nowLiked ? "Unlike" : "Like");
    });
  });

  // Wire more (add to playlist) buttons
  container.querySelectorAll(".more-btn").forEach(btn => {
    btn.addEventListener("click", e => {
      e.stopPropagation();
      const qId  = btn.dataset.queueId;
      const idx  = parseInt(btn.dataset.trackIndex);
      const src  = qId === "trending" ? dom.trendingList : dom.trackList;
      const list = qId === "trending"
        ? Array.from(src.querySelectorAll(".track-card")).map(c => tracks[parseInt(c.dataset.index)])
        : tracks;
      library.openAddToPlaylist(list[idx]);
    });
  });
}

function updateActiveCard(index) {
  document.querySelectorAll(".track-card").forEach((card, i) => {
    card.classList.toggle("active", i === index && card.closest("#track-list, #trending-list, #playlist-track-list"));
  });
}

/* ════════════════════════════════════════
   AUDIO ENGINE
════════════════════════════════════════ */
function loadTrack(index) {
  if (index < 0 || index >= state.queue.length) return;
  const track = state.queue[index];
  state.currentIndex = index;

  dom.audio.src = track.streamUrl;
  dom.audio.load();
  dom.audio.play()
    .then(() => {
      state.isPlaying = true;
      updateMiniPlayer(track);
      updateActiveCard(index);
      updateMediaSession(track);
    })
    .catch(err => {
      console.warn("[Audio] Play blocked:", err.message);
      updateMiniPlayer(track);
      setStatus(`Tap ▶ to play`);
    });
}

function togglePlayPause() {
  if (state.currentIndex < 0) return;
  if (dom.audio.paused) {
    dom.audio.play().then(() => { state.isPlaying = true; updateMiniPlayBtn(); });
  } else {
    dom.audio.pause();
    state.isPlaying = false;
    updateMiniPlayBtn();
  }
}

function playNext() {
  if (state.currentIndex < state.queue.length - 1) loadTrack(state.currentIndex + 1);
}
function playPrev() {
  if (state.currentIndex > 0) loadTrack(state.currentIndex - 1);
}

/* ── Audio events ── */
dom.audio.addEventListener("ended", playNext);
dom.audio.addEventListener("timeupdate", () => {
  if (!dom.audio.duration) return;
  const pct = (dom.audio.currentTime / dom.audio.duration) * 100;
  dom.miniPlayer.style.setProperty("--progress", `${pct}%`);
});
dom.audio.addEventListener("error", () => {
  setStatus("Stream error — skipping…");
  setTimeout(playNext, 1500);
});

/* ════════════════════════════════════════
   MINI PLAYER
════════════════════════════════════════ */
function updateMiniPlayer(track) {
  dom.miniArt.src          = track.artUrl || PLACEHOLDER;
  dom.miniTitle.textContent  = track.title;
  dom.miniArtist.textContent = track.artist;
  dom.miniPlayer.classList.remove("hidden");
  document.body.classList.remove("no-player");
  updateMiniPlayBtn();
}

function updateMiniPlayBtn() {
  dom.miniPlay.textContent = state.isPlaying ? "⏸" : "▶";
}

dom.miniPlay.addEventListener("click", e => { e.stopPropagation(); togglePlayPause(); });
dom.miniNext.addEventListener("click", e => { e.stopPropagation(); playNext(); });

/* ════════════════════════════════════════
   SEARCH WIRING
════════════════════════════════════════ */
dom.searchInput.addEventListener("input", () => {
  dom.searchClear.classList.toggle("hidden", !dom.searchInput.value);
});
dom.searchInput.addEventListener("keydown", e => {
  if (e.key === "Enter") searchAudius(dom.searchInput.value.trim());
});
dom.searchClear.addEventListener("click", () => {
  dom.searchInput.value = "";
  dom.searchClear.classList.add("hidden");
  dom.trackList.innerHTML = "";
  setStatus("Search for any track.");
});

/* ════════════════════════════════════════
   MEDIA SESSION — lock screen + notification controls
════════════════════════════════════════ */
function updateMediaSession(track) {
  if (!("mediaSession" in navigator)) return;

  navigator.mediaSession.metadata = new MediaMetadata({
    title : track.title,
    artist: track.artist,
    album : "Light-speed",
    artwork: track.artUrl ? [
      { src: track.artUrl, sizes: "480x480", type: "image/jpeg" },
      { src: track.artUrl, sizes: "96x96",   type: "image/jpeg" },
    ] : [],
  });

  // These handlers are what make the notification shade buttons work
  // when the screen is off or you've switched to another app
  navigator.mediaSession.setActionHandler("play", () => {
    dom.audio.play();
    state.isPlaying = true;
    updateMiniPlayBtn();
    navigator.mediaSession.playbackState = "playing";
  });
  navigator.mediaSession.setActionHandler("pause", () => {
    dom.audio.pause();
    state.isPlaying = false;
    updateMiniPlayBtn();
    navigator.mediaSession.playbackState = "paused";
  });
  navigator.mediaSession.setActionHandler("previoustrack", playPrev);
  navigator.mediaSession.setActionHandler("nexttrack",     playNext);
  navigator.mediaSession.setActionHandler("stop", () => {
    dom.audio.pause();
    state.isPlaying = false;
    updateMiniPlayBtn();
  });

  // Tell the OS the current playback position so the lock screen
  // progress bar stays accurate
  if (dom.audio.duration) {
    navigator.mediaSession.setPositionState({
      duration     : dom.audio.duration,
      playbackRate : dom.audio.playbackRate,
      position     : dom.audio.currentTime,
    });
  }

  navigator.mediaSession.playbackState = "playing";
}

// Keep position state in sync as track plays
dom.audio.addEventListener("timeupdate", () => {
  if (!dom.audio.duration || !("mediaSession" in navigator)) return;
  try {
    navigator.mediaSession.setPositionState({
      duration     : dom.audio.duration,
      playbackRate : dom.audio.playbackRate,
      position     : dom.audio.currentTime,
    });
  } catch { /* ignore if not supported */ }
});

/* ════════════════════════════════════════
   VISIBILITY — handle app going to background
════════════════════════════════════════ */
document.addEventListener("visibilitychange", () => {
  // When user comes back to the app, sync the play button state
  if (!document.hidden) {
    updateMiniPlayBtn();
    state.isPlaying = !dom.audio.paused;
    updateMiniPlayBtn();
  }
  // When going to background: do nothing — let audio keep playing.
  // The browser handles this automatically for PWAs once a user
  // gesture has started playback.
});

/* ════════════════════════════════════════
   HELPERS
════════════════════════════════════════ */
function setStatus(msg) { dom.statusMsg.textContent = msg; }
function escHtml(str) {
  return String(str)
    .replace(/&/g,"&amp;").replace(/</g,"&lt;")
    .replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}
function formatTime(s) {
  if (!s || isNaN(s)) return "0:00";
  return `${Math.floor(s/60)}:${Math.floor(s%60).toString().padStart(2,"0")}`;
}

/* ════════════════════════════════════════
   BOOT
════════════════════════════════════════ */
window.appState        = state;
window.loadTrack       = loadTrack;
window.renderTrackList = renderTrackList;
window.PLACEHOLDER     = PLACEHOLDER;
window.escHtml         = escHtml;
window.navigate        = navigate;

async function init() {
  document.body.classList.add("no-player");
  await resolveAudiusHost();
  fetchTrending();
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
}
init();
