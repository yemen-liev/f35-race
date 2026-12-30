// Keeps the whole game on the phone: everything is fetched once, with a bar showing how far it has come, and opened from
// there afterwards. Later only what has changed is fetched. The anthems wait: each is kept the first time its country flies.
// sw.js hands the saved files to the page. Where a browser allows none of this, the game simply loads as any page does.
const BOX = 'f35race-files', NOTE = 'saved.json';
const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('late')), ms))]);

/** `tell(share)` hears how much of a download is done, `skip` settles when the host will not wait for the rest. Resolves to whether files are kept here. */
export async function keepAll(tell, skip) {
  return false;      // the try-out registers no worker and keeps nothing
  if (globalThis.ASSETS || globalThis.claude || !navigator.serviceWorker || !globalThis.caches) return false;
  try {
    await soon(navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready), 5000);
    const box = await caches.open(BOX), had = await box.match(NOTE).then(r => r?.json()).catch(() => null) ?? {};
    const files = await soon(fetch('files.json', { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }), 5000).catch(() => null);
    if (!files) return true;                                        // no network just now: what is saved will do
    const there = new Set((await box.keys()).map(r => new URL(r.url).pathname.split('/').slice(-2).join('/')));
    const old = [...there].filter(f => f.startsWith('../assets/') && (!files[f] || had[f] && had[f] !== files[f][0]));
    const note = () => box.put(NOTE, new Response(JSON.stringify(had)));
    for (const f of old) if (!files[f] || files[f][2]) { await box.delete(f); delete had[f]; }
    // an anthem is saved by sw.js as it is first heard: from now on it counts as this version
    for (const f in files) if (files[f][2] && there.has(f) && !old.includes(f)) had[f] = files[f][0];
    const wanted = Object.keys(files).filter(f => !files[f][2] && !(there.has(f) && had[f] === files[f][0]));
    const all = wanted.reduce((n, f) => n + files[f][1], 0);
    let done = 0, since = 0;
    const one = async f => {
      for (let go = 0; go < 3; go++) try {
        const r = await fetch(`${f}?v=${files[f][0]}`, { cache: 'no-store' });
        if (!r.ok) throw new Error(r.status);
        const bytes = await r.arrayBuffer();
        if (bytes.byteLength !== files[f][1]) throw new Error('another version');
        await box.put(f, new Response(bytes, { headers: { 'Content-Type': r.headers.get('Content-Type') ?? '' } }));
        had[f] = files[f][0]; done += files[f][1];
        tell(done / all);
        if (++since % 40 === 0) await note();                       // closed half way: it goes on from here
        return;
      } catch { await new Promise(r => setTimeout(r, 600 * (go + 1))); }
    };
    if (wanted.length) tell(0);
    const rest = (async () => { const line = [...wanted]; await Promise.all(Array.from({ length: 6 }, async () => { while (line.length) await one(line.shift()); })); await note(); })();
    await Promise.race([rest, skip]);
    rest.catch(() => {});
    return true;
  } catch (e) { console.info('kept nothing:', e?.message); return false; }
}
