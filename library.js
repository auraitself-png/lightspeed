/* ============================================================
   Light-speed — library.js
   Liked Songs + custom playlists, all stored in localStorage
   Drag-to-reorder with touch support
============================================================ */

const library = (() => {

  /* ── Storage keys ── */
  const KEYS = {
    liked     : "ls_liked",
    playlists : "ls_playlists",
  };

  /* ── Load / Save ── */
  function loadLiked() {
    try { return JSON.parse(localStorage.getItem(KEYS.liked)) ?? []; }
    catch { return []; }
  }
  function saveLiked(tracks) {
    localStorage.setItem(KEYS.liked, JSON.stringify(tracks));
  }
  function loadPlaylists() {
    try { return JSON.parse(localStorage.getItem(KEYS.playlists)) ?? []; }
    catch { return []; }
  }
  function savePlaylists(pls) {
    localStorage.setItem(KEYS.playlists, JSON.stringify(pls));
  }

  /* ── Liked Songs ── */
  function isLiked(trackId) {
    return loadLiked().some(t => t.id === trackId);
  }
  function toggleLike(track) {
    const liked = loadLiked();
    const idx   = liked.findIndex(t => t.id === track.id);
    if (idx >= 0) liked.splice(idx, 1);
    else          liked.unshift(track);
    saveLiked(liked);
    renderLibrary();
  }

  /* ── Playlists ── */
  function createPlaylist(name, coverDataUrl) {
    const pls = loadPlaylists();
    pls.push({ id: `pl_${Date.now()}`, name, cover: coverDataUrl || "", tracks: [] });
    savePlaylists(pls);
    renderLibrary();
  }
  function addTrackToPlaylist(playlistId, track) {
    const pls = loadPlaylists();
    const pl  = pls.find(p => p.id === playlistId);
    if (!pl) return;
    if (!pl.tracks.some(t => t.id === track.id)) pl.tracks.unshift(track);
    savePlaylists(pls);
    // Refresh playlist detail if it's open
    if (document.getElementById("view-playlist").classList.contains("active")) {
      const title = document.getElementById("playlist-view-title").textContent;
      if (title === pl.name) openPlaylist(playlistId);
    }
  }
  function removeTrackFromPlaylist(playlistId, trackId) {
    const pls = loadPlaylists();
    const pl  = pls.find(p => p.id === playlistId);
    if (!pl) return;
    pl.tracks = pl.tracks.filter(t => t.id !== trackId);
    savePlaylists(pls);
    openPlaylist(playlistId);
  }
  function reorderPlaylist(playlistId, fromIndex, toIndex) {
    const pls = loadPlaylists();
    const pl  = pls.find(p => p.id === playlistId);
    if (!pl) return;
    const [moved] = pl.tracks.splice(fromIndex, 1);
    pl.tracks.splice(toIndex, 0, moved);
    savePlaylists(pls);
  }

  /* ════════════════════════════════════════
     RENDER LIBRARY (playlist grid)
  ════════════════════════════════════════ */
  function renderLibrary() {
    const grid  = document.getElementById("playlist-grid");
    const liked = loadLiked();
    const pls   = loadPlaylists();
    grid.innerHTML = "";

    /* ── Liked Songs card ── */
    const likedCard = document.createElement("div");
    likedCard.className = "playlist-card liked-card";
    likedCard.innerHTML = `
      <div class="playlist-card-art-placeholder">♥</div>
      <div class="playlist-card-info">
        <p class="playlist-card-name">Liked Songs</p>
        <p class="playlist-card-count">${liked.length} song${liked.length !== 1 ? "s" : ""}</p>
      </div>
    `;
    likedCard.addEventListener("click", () => openLikedSongs());
    grid.appendChild(likedCard);

    /* ── Custom playlists ── */
    pls.forEach(pl => {
      const card = document.createElement("div");
      card.className = "playlist-card";
      card.innerHTML = `
        ${pl.cover
          ? `<img class="playlist-card-art" src="${pl.cover}" alt="${escHtml(pl.name)}" />`
          : `<div class="playlist-card-art-placeholder" style="background:var(--surface-3);font-size:2rem">🎵</div>`
        }
        <div class="playlist-card-info">
          <p class="playlist-card-name">${escHtml(pl.name)}</p>
          <p class="playlist-card-count">${pl.tracks.length} song${pl.tracks.length !== 1 ? "s" : ""}</p>
        </div>
      `;
      card.addEventListener("click", () => openPlaylist(pl.id));
      grid.appendChild(card);
    });
  }

  /* ════════════════════════════════════════
     PLAYLIST DETAIL VIEW
  ════════════════════════════════════════ */
  let currentPlaylistId = null;  // Track which playlist detail is open

  function openLikedSongs() {
    currentPlaylistId = "liked";
    const liked = loadLiked();
    document.getElementById("playlist-view-title").textContent = "Liked Songs";
    document.getElementById("playlist-hero-art").src = "";
    document.getElementById("playlist-hero-art").style.background =
      "linear-gradient(135deg, #4f2d84, var(--accent))";
    document.getElementById("playlist-hero-count").textContent =
      `${liked.length} song${liked.length !== 1 ? "s" : ""}`;

    renderPlaylistTracks(liked, "liked");
    navigate("playlist");
  }

  function openPlaylist(playlistId) {
    currentPlaylistId = playlistId;
    const pls = loadPlaylists();
    const pl  = pls.find(p => p.id === playlistId);
    if (!pl) return;

    document.getElementById("playlist-view-title").textContent = pl.name;
    const heroArt = document.getElementById("playlist-hero-art");
    if (pl.cover) {
      heroArt.src = pl.cover;
      heroArt.style.background = "";
    } else {
      heroArt.src = "";
      heroArt.style.background = "var(--surface-2)";
    }
    document.getElementById("playlist-hero-count").textContent =
      `${pl.tracks.length} song${pl.tracks.length !== 1 ? "s" : ""}`;

    renderPlaylistTracks(pl.tracks, playlistId);
    navigate("playlist");
  }

  function renderPlaylistTracks(tracks, playlistId) {
    const container = document.getElementById("playlist-track-list");
    container.innerHTML = "";

    if (!tracks.length) {
      container.innerHTML = `<p style="color:var(--text-muted);text-align:center;padding:32px 16px">No songs yet.<br>Heart tracks to add them here.</p>`;
      return;
    }

    tracks.forEach((track, index) => {
      const card = document.createElement("div");
      card.className = "track-card";
      card.dataset.index = index;
      card.setAttribute("draggable", playlistId !== "liked");

      card.innerHTML = `
        <img class="track-thumb"
          src="${track.artUrl || window.PLACEHOLDER}"
          alt="${escHtml(track.title)}"
          loading="lazy"
          onerror="this.src='${window.PLACEHOLDER}'"
        />
        <div class="track-info">
          <p class="track-name">${escHtml(track.title)}</p>
          <p class="track-artist">${escHtml(track.artist)}</p>
        </div>
        <div class="track-actions">
          <button class="track-action-btn remove-btn" aria-label="Remove" data-track-id="${track.id}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
          ${playlistId !== "liked" ? `<span class="drag-handle" aria-label="Reorder">⠿</span>` : ""}
        </div>
      `;

      // Play track
      card.addEventListener("click", e => {
        if (e.target.closest(".track-action-btn") || e.target.closest(".drag-handle")) return;
        window.appState.queue = tracks;
        window.loadTrack(index);
      });

      // Remove button
      card.querySelector(".remove-btn").addEventListener("click", e => {
        e.stopPropagation();
        if (playlistId === "liked") {
          const liked = loadLiked().filter(t => t.id !== track.id);
          saveLiked(liked);
          openLikedSongs();
          renderLibrary();
        } else {
          removeTrackFromPlaylist(playlistId, track.id);
        }
      });

      container.appendChild(card);
    });

    // Enable drag-to-reorder for custom playlists
    if (playlistId !== "liked") {
      enableDragToReorder(container, playlistId);
    }

    // Play all button
    document.getElementById("play-all-btn").onclick = () => {
      if (!tracks.length) return;
      window.appState.queue = [...tracks];
      window.loadTrack(0);
    };
  }

  /* ════════════════════════════════════════
     DRAG TO REORDER (touch + mouse)
  ════════════════════════════════════════ */
  function enableDragToReorder(container, playlistId) {
    let dragSrc = null;

    container.querySelectorAll(".drag-handle").forEach(handle => {
      const card = handle.closest(".track-card");

      /* ── Touch drag ── */
      handle.addEventListener("touchstart", e => {
        dragSrc = card;
        card.classList.add("dragging");
        e.preventDefault();
      }, { passive: false });

      handle.addEventListener("touchmove", e => {
        if (!dragSrc) return;
        e.preventDefault();
        const touch  = e.touches[0];
        const target = document.elementFromPoint(touch.clientX, touch.clientY)?.closest(".track-card");
        if (target && target !== dragSrc) {
          container.querySelectorAll(".track-card").forEach(c => c.classList.remove("drag-over"));
          target.classList.add("drag-over");
        }
      }, { passive: false });

      handle.addEventListener("touchend", e => {
        if (!dragSrc) return;
        const touch    = e.changedTouches[0];
        const target   = document.elementFromPoint(touch.clientX, touch.clientY)?.closest(".track-card");
        const cards    = [...container.querySelectorAll(".track-card")];
        const fromIdx  = cards.indexOf(dragSrc);
        const toIdx    = target ? cards.indexOf(target) : -1;

        if (toIdx >= 0 && fromIdx !== toIdx) {
          reorderPlaylist(playlistId, fromIdx, toIdx);
          openPlaylist(playlistId);
        }
        dragSrc.classList.remove("dragging");
        container.querySelectorAll(".track-card").forEach(c => c.classList.remove("drag-over"));
        dragSrc = null;
      });

      /* ── Mouse drag (desktop testing) ── */
      card.addEventListener("dragstart", e => {
        dragSrc = card;
        card.classList.add("dragging");
        e.dataTransfer.effectAllowed = "move";
      });
      card.addEventListener("dragover", e => {
        e.preventDefault();
        if (card !== dragSrc) {
          container.querySelectorAll(".track-card").forEach(c => c.classList.remove("drag-over"));
          card.classList.add("drag-over");
        }
      });
      card.addEventListener("drop", e => {
        e.preventDefault();
        const cards   = [...container.querySelectorAll(".track-card")];
        const fromIdx = cards.indexOf(dragSrc);
        const toIdx   = cards.indexOf(card);
        if (fromIdx !== toIdx) {
          reorderPlaylist(playlistId, fromIdx, toIdx);
          openPlaylist(playlistId);
        }
      });
      card.addEventListener("dragend", () => {
        card.classList.remove("dragging");
        container.querySelectorAll(".track-card").forEach(c => c.classList.remove("drag-over"));
        dragSrc = null;
      });
    });
  }

  /* ════════════════════════════════════════
     NEW PLAYLIST MODAL
  ════════════════════════════════════════ */
  let pendingCoverDataUrl = "";

  document.getElementById("new-playlist-btn").addEventListener("click", openNewPlaylistModal);

  function openNewPlaylistModal() {
    pendingCoverDataUrl = "";
    document.getElementById("playlist-name-input").value = "";
    document.getElementById("photo-preview").src = "";
    document.getElementById("photo-preview").classList.add("hidden");
    document.getElementById("photo-placeholder").classList.remove("hidden");
    document.getElementById("modal-new-playlist").classList.remove("hidden");
  }

  document.getElementById("cancel-playlist-btn").addEventListener("click", () => {
    document.getElementById("modal-new-playlist").classList.add("hidden");
  });

  document.getElementById("confirm-playlist-btn").addEventListener("click", () => {
    const name = document.getElementById("playlist-name-input").value.trim();
    if (!name) {
      document.getElementById("playlist-name-input").focus();
      return;
    }
    createPlaylist(name, pendingCoverDataUrl);
    document.getElementById("modal-new-playlist").classList.add("hidden");
  });

  /* Photo picker */
  document.getElementById("photo-picker").addEventListener("click", () => {
    document.getElementById("photo-input").click();
  });
  document.getElementById("photo-input").addEventListener("change", e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      pendingCoverDataUrl = ev.target.result;
      document.getElementById("photo-preview").src = pendingCoverDataUrl;
      document.getElementById("photo-preview").classList.remove("hidden");
      document.getElementById("photo-placeholder").classList.add("hidden");
    };
    reader.readAsDataURL(file);
  });

  /* Close modal on overlay tap */
  document.getElementById("modal-new-playlist").addEventListener("click", e => {
    if (e.target === document.getElementById("modal-new-playlist")) {
      document.getElementById("modal-new-playlist").classList.add("hidden");
    }
  });

  /* ════════════════════════════════════════
     ADD TO PLAYLIST MODAL
  ════════════════════════════════════════ */
  let pendingTrack = null;

  function openAddToPlaylist(track) {
    pendingTrack = track;
    const list = document.getElementById("add-to-playlist-list");
    const pls  = loadPlaylists();
    list.innerHTML = "";

    if (!pls.length) {
      list.innerHTML = `<p style="color:var(--text-muted);text-align:center;padding:16px">No playlists yet.<br>Create one in Your Library.</p>`;
    } else {
      pls.forEach(pl => {
        const item = document.createElement("div");
        item.className = "add-playlist-item";
        item.innerHTML = `
          ${pl.cover
            ? `<img src="${pl.cover}" alt="${escHtml(pl.name)}" />`
            : `<div style="width:44px;height:44px;border-radius:8px;background:var(--surface-3);display:grid;place-items:center;font-size:1.3rem;flex-shrink:0">🎵</div>`
          }
          <span>${escHtml(pl.name)}</span>
        `;
        item.addEventListener("click", () => {
          addTrackToPlaylist(pl.id, track);
          document.getElementById("modal-add-to-playlist").classList.add("hidden");
        });
        list.appendChild(item);
      });
    }
    document.getElementById("modal-add-to-playlist").classList.remove("hidden");
  }

  document.getElementById("cancel-add-btn").addEventListener("click", () => {
    document.getElementById("modal-add-to-playlist").classList.add("hidden");
  });
  document.getElementById("modal-add-to-playlist").addEventListener("click", e => {
    if (e.target === document.getElementById("modal-add-to-playlist")) {
      document.getElementById("modal-add-to-playlist").classList.add("hidden");
    }
  });

  /* ── Back button in playlist view ── */
  document.getElementById("playlist-back").addEventListener("click", () => {
    navigate("library");
    renderLibrary();
  });

  /* ── Initial render ── */
  renderLibrary();

  /* ── Public API ── */
  return { isLiked, toggleLike, openAddToPlaylist, renderLibrary, loadLiked, loadPlaylists, saveLiked, savePlaylists };

})();

window.library = library;