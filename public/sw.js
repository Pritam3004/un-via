// Offline support. Content (via.json) and pages: network first, cache as fallback. Other same-origin files: cache first.
// Only plain 200 responses are cached (never login redirects or errors), so an SSO page is never stored.
const V = 'via-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
const store = async (req, res) => { if (res.ok && !res.redirected && res.type === 'basic') (await caches.open(V)).put(req, res.clone()); return res; };
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  const fresh = r.mode === 'navigate' || u.pathname.endsWith('.json') || u.pathname.endsWith('sw.js');
  e.respondWith(fresh
    ? fetch(r).then((res) => store(r, res)).catch(async () => (await caches.match(r)) || (await caches.match(new URL('./', self.registration.scope).href)) || Response.error())
    : caches.match(r).then((hit) => hit || fetch(r).then((res) => store(r, res))));
});
