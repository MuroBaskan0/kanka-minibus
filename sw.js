// Kanka Minibüs çevrimdışı önbelleği (site-yap.ps1 üretir, elle değiştirme). Sürüm: fb8ccb3c4b82
const V = 'kanka-fb8ccb3c4b82', L = ['./', 'icon.png','index.html','js/admin.js','js/audio.js','js/carplay.js','js/cevirme.js','js/city.js','js/editor.js','js/foot.js','js/game.js','js/gfx.js','js/mapdata.js','js/mapdata-bursa.js','js/mods.js','js/online.js','js/people.js','js/phone.js','js/polis.js','js/roads.js','js/traffic.js','js/util.js','js/van.js','js/world.js','js/yt.js','manifest.webmanifest','muzik/h1.webm','muzik/h2.webm','muzik/h3.webm','muzik/h4.webm','style.css','three.min.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(L)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(K => Promise.all(K.filter(k => k.startsWith('kanka-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()).then(() => self.clients.matchAll({ includeUncontrolled: true })).then(C => C.forEach(c => c.postMessage('hazir')))));
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(caches.open(V).then(c => c.match(r, { ignoreSearch: true }).then(h => h || (r.mode === 'navigate' ? c.match('index.html') : null)).then(h => h || fetch(r))));
});