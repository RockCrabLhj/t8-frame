// 오프라인 캐시: 처음 열 때 전체 데이터를 저장하고, 이후엔 캐시를 먼저 보여 주며 뒤에서 새로 받아 둔다
const CACHE = 't8-frame-e7ee55ad00';
const FILES = ["./", "index.html", "ko.js", "palette.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "data/alisa.json", "data/anna.json", "data/armor-king.json", "data/asuka.json", "data/azucena.json", "data/bob.json", "data/bryan.json", "data/characters.json", "data/claudio.json", "data/clive.json", "data/devil-jin.json", "data/dragunov.json", "data/eddy.json", "data/fahkumram.json", "data/feng.json", "data/heihachi.json", "data/hwoarang.json", "data/jack-8.json", "data/jin.json", "data/jun.json", "data/kazuya.json", "data/king.json", "data/kuma.json", "data/kunimitsu.json", "data/lars.json", "data/law.json", "data/lee.json", "data/leo.json", "data/leroy.json", "data/lidia.json", "data/lili.json", "data/miary-zo.json", "data/nina.json", "data/panda.json", "data/paul.json", "data/raven.json", "data/reina.json", "data/roger-jr.json", "data/shaheen.json", "data/steve.json", "data/victor.json", "data/xiaoyu.json", "data/yoshimitsu.json", "data/zafina.json"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
