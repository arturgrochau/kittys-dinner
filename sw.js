// Keeps the whole app on the phone, so it opens without internet.
// publish.sh changes VERSION with the files. The new ones come in the background and wait until the app asks for them.
const VERSION = 'bccb786b69';
const SHELL = 'shell-' + VERSION, TILES = 'tiles';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'core.js', 'store.js', 'map.js', 'manifest.webmanifest', 'icons/180.png', 'icons/192.png',
  'icons/512.png', 'vendor/maplibre-gl.css', 'vendor/maplibre-gl.mjs', 'vendor/maplibre-gl-worker.mjs'];

self.addEventListener('install', event => event.waitUntil(
  caches.open(SHELL).then(cache => cache.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));

self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith('shell-') && name !== SHELL) await caches.delete(name);
  await self.clients.claim();
})()));

self.addEventListener('message', event => { if (event.data === 'go') self.skipWaiting(); });

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET') return;
  if (url.origin === location.origin) event.respondWith(shell(event.request));
  // Parts of the map she has already seen stay on the phone too.
  else if (url.hostname === 'tiles.openfreemap.org') {
    const work = tile(event.request);
    event.respondWith(work.then(w => w.answer));
    event.waitUntil(work.then(w => w.kept, () => {}));
  }
});

async function shell(request) {
  const cache = await caches.open(SHELL);
  return (await cache.match(request, { ignoreSearch: true }))
    ?? (request.mode === 'navigate' ? await cache.match('./') : undefined) ?? fetch(request);
}

/** `answer` goes to the map. `kept` is the saving, which may take longer and may fail when the phone is full. */
async function tile(request) {
  const cache = await caches.open(TILES), known = await cache.match(request);
  // Tiles and letters never change under the same address. The style and the tile list do.
  if (known && /\.(pbf|png)$/.test(new URL(request.url).pathname)) return { answer: known };
  const fresh = fetch(request), copy = fresh.then(response => response.clone());
  const kept = copy.then(async response => {
    if (!response.ok) return;
    await cache.put(request, response);
    const keys = await cache.keys();
    if (keys.length > 2500) await Promise.all(keys.slice(0, 500).map(k => cache.delete(k)));
  }).catch(() => {});
  return { answer: known ?? fresh, kept };
}
