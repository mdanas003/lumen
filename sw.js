// Offline support: cache the app shell so Lumen opens with no connection.
const CACHE = "lumen-v7";
const SHELL = ["/", "/index.html", "/css/styles.css", "/js/app.js", "/js/offline.js", "/js/srs.js", "/js/samples.js", "/js/speech.js", "/js/syllables.js", "/js/align.js", "/js/progress.js", "/js/readalong.js", "/js/focus.js", "/js/wizard.js", "/js/share.js", "/js/coach.js", "/js/learn.js", "/js/write.js", "/js/planner.js", "/js/tutor.js", "/js/school.js", "/js/viva.js", "/js/aicheck.js", "/shield.html", "/icon.svg", "/manifest.webmanifest"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.pathname.startsWith("/api/")) return;
  // Network first, so updates arrive; cache as fallback (also caches fonts and pdf.js once seen).
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok && (url.origin === location.origin || /fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net/.test(url.host))) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request).then((r) => r ?? (e.request.mode === "navigate" ? caches.match("/index.html") : undefined)))
  );
});
