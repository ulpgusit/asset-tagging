// Menyimpan aplikasi dan peta yang pernah dibuka supaya bisa dipakai tanpa sinyal.
const APP = 'app-v39', TILES = 'peta-v1', MAX_TILES = 4000;
const LEAFLET = ['https://unpkg.com/leaflet@1.9.4/dist/leaflet.css', 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'];
const SHELL = ['./', 'index.html', 'app.js', 'foto.js', 'area.js', 'ekspor.js', 'peta.js', 'sld.js', 'cek.js', 'xlsx.js', 'sqlite.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(APP).then(c => c.addAll([...SHELL.map(u => new Request(u, {cache: 'reload'})), ...LEAFLET]))); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('app-v') && k !== APP) await caches.delete(k);
  await clients.claim();
})()));

let puts = 0;
async function tile(req) {
  const c = await caches.open(TILES), hit = await c.match(req.url);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) {
    c.put(req.url, res.clone()).catch(() => {});
    if (++puts % 200 === 0) c.keys().then(k => k.slice(0, Math.max(0, k.length - MAX_TILES)).forEach(x => c.delete(x)));
  }
  return res;
}
// Pakai salinan di HP dulu, lalu perbarui di belakang layar untuk pembukaan berikutnya.
async function shell(e) {
  const c = await caches.open(APP), hit = await c.match(e.request, {ignoreSearch: true});
  const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
  if (!hit) return net;
  e.waitUntil(net.catch(() => {}));
  return hit;
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.hostname === 'tile.openstreetmap.org' || u.hostname === 'server.arcgisonline.com') e.respondWith(tile(e.request));
  else if (u.origin === location.origin || LEAFLET.includes(u.href)) e.respondWith(shell(e));
});
