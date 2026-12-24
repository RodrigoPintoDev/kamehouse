// Lets the app open without a connection. Always asks the network first, so updates show straight away.
const CACHE = 'shelf-13';
const COVERS = 'shelf-covers'; // game covers never change, so each is only fetched once
const SLOW_MS = 4000;
const FONTS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];
const wanted = (url) => (url.origin === location.origin && !/^\/(api|anime-list|_vercel)/.test(url.pathname)) || FONTS.includes(url.origin);

async function keep(request, response, cache = CACHE) {
  if (response.ok) (await caches.open(cache)).put(request, response.clone());
  return response;
}

async function answer(request) {
  const saved = await caches.match(request, { ignoreSearch: request.mode === 'navigate' });
  const fresh = fetch(request).then((response) => keep(request, response));
  if (!saved) return fresh;
  const slow = new Promise((resolve) => { setTimeout(resolve, SLOW_MS, saved); });
  return Promise.race([fresh, slow]).catch(() => saved);
}

const cover = async (request) => await caches.match(request) ?? keep(request, await fetch(request), COVERS);

addEventListener('install', () => skipWaiting());
addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const name of await caches.keys()) if (name !== CACHE && name !== COVERS) await caches.delete(name);
  await clients.claim();
})()));
addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (wanted(url)) e.respondWith(answer(e.request));
  else if ((url.host === 'upload.wikimedia.org' && e.request.mode === 'cors') || url.pathname === '/_vercel/image') e.respondWith(cover(e.request));
});
addEventListener('message', (e) => e.waitUntil((async () => {
  const urls = [...new Set([...e.data, '/data/pops.json'])].filter((u) => wanted(new URL(u, location.origin)));
  await Promise.allSettled(urls.map(async (u) => keep(u, await fetch(u))));
})()));

// Notifications, sent by api/daily.js.
addEventListener('push', (e) => {
  const { title, text, link } = e.data.json();
  e.waitUntil(registration.showNotification(title, { body: text, icon: '/icons/192.png', badge: '/icons/badge.png', data: link }));
});
addEventListener('notificationclick', (e) => {
  e.notification.close();
  const link = e.notification.data ?? '', outside = link.startsWith('https://');
  const address = outside ? link : `/${link}`;
  e.waitUntil((async () => {
    const [open] = await clients.matchAll({ type: 'window' });
    if (!open || outside) return clients.openWindow(address);
    await open.focus();
    return open.navigate(address);
  })());
});
