// Lets the app open without a connection. Always asks the network first, so updates show straight away.
const CACHE = 'shelf-1';
const SLOW_MS = 4000;
const FONTS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];
const wanted = (url) => (url.origin === location.origin && !/^\/(api|anime-list)/.test(url.pathname)) || FONTS.includes(url.origin);

async function keep(request, response) {
  if (response.ok) (await caches.open(CACHE)).put(request, response.clone());
  return response;
}

async function answer(request) {
  const saved = await caches.match(request, { ignoreSearch: request.mode === 'navigate' });
  const fresh = fetch(request).then((response) => keep(request, response));
  if (!saved) return fresh;
  const slow = new Promise((resolve) => { setTimeout(resolve, SLOW_MS, saved); });
  return Promise.race([fresh, slow]).catch(() => saved);
}

addEventListener('install', () => skipWaiting());
addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const name of await caches.keys()) if (name !== CACHE) await caches.delete(name);
  await clients.claim();
})()));
addEventListener('fetch', (e) => {
  if (e.request.method === 'GET' && wanted(new URL(e.request.url))) e.respondWith(answer(e.request));
});
addEventListener('message', (e) => e.waitUntil((async () => {
  const urls = [...new Set([...e.data, '/data/pops.json'])].filter((u) => wanted(new URL(u, location.origin)));
  await Promise.allSettled(urls.map(async (u) => keep(u, await fetch(u))));
})()));
