/* Simpanan berkas permainan. Versinya ikut angka ?v= di index.html, jadi versi baru selalu diunduh ulang. */
const NAME = 'pos-batas' + self.location.search;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('pos-batas') && k !== NAME) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url), own = u.href.startsWith(self.registration.scope), font = /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (r.method !== 'GET' || !own && !font) return;
  e.respondWith((async () => {
    const c = await caches.open(NAME), save = async () => { const a = await fetch(r); if (a.ok) await c.put(r, a.clone()); return a; };
    /* halaman utama selalu diambil baru; simpanan hanya dipakai saat tanpa internet */
    if (r.mode === 'navigate') return save().catch(async () => (await c.match(r, { ignoreSearch: true })) || Response.error());
    return (await c.match(r)) || save();
  })());
});
