// Hands the page the files kept on this phone (see store.js). The game itself, its pages and rules, is always asked for anew
// first, so a new version shows at once; the saved one stands in when the network does not answer.
const BOX = 'f35race-files', base = new URL('./', self.location).href;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

const kept = async req => {
  const url = req.url.split(/[?#]/)[0], box = await caches.open(BOX), hit = await box.match(url);
  if (hit) return hit;
  const r = await fetch(req);
  if (r.status === 200 && /\.mp3$|\/(wave|glow)_\w+\.webp$/.test(url)) await box.put(url, r.clone()).catch(() => {});      // an anthem or a moving flag, wanted for the first time
  return r;
};
const newest = async req => {
  const url = req.url.split(/[?#]/)[0], box = await caches.open(BOX);
  const net = fetch(url, { cache: 'no-cache' }).then(async r => { if (r.status === 200 && !r.redirected) await box.put(url, r.clone()).catch(() => {}); return r; });
  const late = new Promise(done => setTimeout(done, 4000)).then(() => box.match(url)).then(r => r ?? net);
  return Promise.race([net, late]).then(async r => r.ok ? r : await box.match(url) ?? r, async err => { const r = await box.match(url); if (r) return r; throw err; });
};
self.addEventListener('fetch', e => {
  const req = e.request, path = req.url.startsWith(base) ? req.url.slice(base.length).split(/[?#]/)[0] : null;
  if (req.method !== 'GET' || path === null || req.headers.has('range') || req.url.includes('?v=')) return;
  if (/^assets\/[\w.-]+$/.test(path)) { if (!path.endsWith('.mp4')) e.respondWith(kept(req)); }      // a film is asked for in pieces: left to the browser
  else if (/^((index|control)\.html|[\w-]+\.js)?$/.test(path) && path !== 'sw.js') e.respondWith(newest(req));
});
