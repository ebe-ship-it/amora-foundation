const assets = '__AMORA_SHELL_ASSETS__';
const cacheName = 'amora-demo-shell-__AMORA_SHELL_VERSION__';
const scope = self.registration.scope;
const shell = new Set(assets.map(path => new URL(path, scope).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll([...shell])));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('amora-demo-shell-') && key !== cacheName)
    .map(key => caches.delete(key)))));
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || !shell.has(request.url)) return;

  event.respondWith(caches.open(cacheName).then(cache => {
    // The allowlist contains identical static responses for every request origin.
    const cached = () => cache.match(request.url, { ignoreVary: true });
    if (request.mode === 'navigate') {
      return fetch(request).catch(cached);
    }
    return cached().then(response => response || fetch(request));
  }));
});
