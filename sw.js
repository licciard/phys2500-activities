/* The phone app used to live at the top of this site and has moved to phone/.
   This file only removes the old offline cache from phones that installed it there. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => {
  e.waitUntil(caches.delete("phys2500-v0.1.0")
    .then(() => self.registration.unregister())
    .then(() => self.clients.matchAll({type: "window"}))
    .then(cs => cs.forEach(c => c.navigate(c.url))));
});
