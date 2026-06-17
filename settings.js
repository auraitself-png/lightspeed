/* ============================================================
   Light-speed — settings.js
   Settings page actions
============================================================ */

document.getElementById("clear-library-btn").addEventListener("click", () => {
  if (!confirm("This will delete all liked songs and playlists. Continue?")) return;
  localStorage.removeItem("ls_liked");
  localStorage.removeItem("ls_playlists");
  library.renderLibrary();
  alert("Library cleared.");
});

document.getElementById("clear-cache-btn").addEventListener("click", async () => {
  if (!confirm("Clear the app cache? The page will reload.")) return;
  if ("caches" in window) {
    const keys = await caches.keys();
    await Promise.all(keys.map(k => caches.delete(k)));
  }
  if ("serviceWorker" in navigator) {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.map(r => r.unregister()));
  }
  window.location.reload();
});

/* ── Greeting on Home based on time of day ── */
function setGreeting() {
  const h = new Date().getHours();
  const greeting = h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  document.querySelector("#view-home .view-title").textContent = greeting;
}
setGreeting();