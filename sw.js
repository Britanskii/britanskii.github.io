// Чтобы сбросить кэш у всех сразу, увеличь номер версии.
const CACHE = 'kntr-links-v4';
const PREFIX = 'kntr-links-'; // чужие кэши на этом же домене не трогаем
const ROOT = new URL('./', self.registration.scope).href;
const KNTR = ROOT + 'kntr/';
const RINRIN = ROOT + 'rinrin/';

// Адрес без ?utm=... и index.html, либо null, если это не наш файл
const own = href => {
  const u = new URL(href);
  const url = (u.origin + u.pathname).replace(/index\.html$/, '');
  const ok = url === ROOT || url === KNTR || url === KNTR + 'favicon.svg' || url === RINRIN ||
    /^(favicon\.svg|art-[sl]\.(avif|webp))$/.test(url.startsWith(RINRIN) ? url.slice(RINRIN.length) : '');
  return ok ? url : null;
};

const save = async url => {
  const res = await fetch(url, { cache: 'no-cache' });
  if (res.ok) await (await caches.open(CACHE)).put(url, res.clone());
  return res;
};

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll([ROOT, KNTR, KNTR + 'favicon.svg'])));
});

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys())
    if (k.startsWith(PREFIX) && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

// Страница Ринрин присылает список уже загруженных файлов
self.addEventListener('message', e => {
  if (!Array.isArray(e.data)) return;
  const urls = [...new Set(e.data.map(String).filter(u => u.startsWith(ROOT)).map(own).filter(Boolean))];
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(urls.map(async u => {
    if (!await c.match(u)) await c.add(u).catch(() => {});
  }))));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(ROOT)) return;
  const url = own(e.request.url);
  if (!url) return;
  const fresh = save(url); // сначала кэш, обновление в фоне
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(caches.open(CACHE).then(c => c.match(url)).then(hit => hit || fresh));
});
