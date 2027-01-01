// A page that is left open, or that comes back from the phone's memory as it was, would go on without what has been changed on
// the site since. keepFresh() has the page look whether its own files on the site are still the ones it was made of: at its start,
// whenever it is brought back to the front, and every two minutes. When they are not, it fetches them anew and loads itself again,
// at a moment when nothing is being typed or pressed. It never loads itself twice for the same files, nor more than twice in ten minutes.
// `once`: it looks at its start only. That is for a page that is on a stream: opened again it is the newest, and it is never taken away in the middle.
const EVERY = 120e3, QUIET = 6e3, KEY = 'f35race.fresh';
const here = location.href.split(/[?#]/)[0], base = new URL('./', here).href;
const seen = () => performance.getEntriesByType('resource').filter(e => e.name.startsWith(base) && e.name.split(/[?#]/)[0].endsWith('.js'));
/** A file as the site (or the browser's own copy of it) has it: its length and a sum of its bytes. */
async function mark(url, cache) {
  const r = await fetch(url, { cache }); if (!r.ok) throw new Error(r.status);
  const b = new Uint8Array(await r.arrayBuffer()); let h = 2166136261;
  for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 16777619);
  return b.length + '.' + (h >>> 0);
}
/** What this tab remembers of the times it has loaded itself again (kept through those loads). null: it cannot keep anything, and so never does it. */
const memory = {
  get() { try { return JSON.parse(sessionStorage.getItem(KEY)) ?? { sign: '', times: [] }; } catch { return null; } },
  set(m) { try { sessionStorage.setItem(KEY, JSON.stringify(m)); return sessionStorage.getItem(KEY) !== null; } catch { return false; } },
};

export function keepFresh({ every = EVERY, quiet = QUIET, once = false } = {}) {
  let files = null;      // the files this page is made of: itself and the scripts it has loaded from beside it
  // how long each of them was when this page was made of it, where the browser tells: the surest sign of a page made of older files
  const nav = performance.getEntriesByType('navigation')[0], length = u => (u === here ? nav : seen().find(e => e.name.split(/[?#]/)[0] === u))?.decodedBodySize || 0;
  let made = null, busy = false, going = false, touched = 0, trust = true;
  try { trust = localStorage.getItem(KEY + '.lengths') !== 'no'; } catch { /* a private window */ }
  for (const t of ['pointerdown', 'keydown', 'input']) addEventListener(t, () => { touched = Date.now(); }, true);
  const typing = () => { const e = document.activeElement; return /^(INPUT|TEXTAREA)$/.test(e?.tagName ?? '') && !/^(checkbox|radio|range|button)$/.test(e.type) && !!e.value; };

  async function look() {
    if (busy || going || document.hidden || navigator.onLine === false) return;
    busy = true;
    try {
      files ??= [...new Set([here, ...seen().map(e => e.name.split(/[?#]/)[0])])];
      made ??= Promise.all(files.map(u => mark(u, 'force-cache'))); made.catch(() => { made = null; });
      const was = await made, now = await Promise.all(files.map(u => mark(u, 'no-cache'))), sign = now.join(' '), m = memory.get();
      const older = trust && files.some((u, i) => { const n = length(u); return n > 0 && n !== +now[i].split('.')[0]; });
      if (m && m.sign === sign && older) { trust = false; try { localStorage.setItem(KEY + '.lengths', 'no'); } catch { /* */ } }      // it has just been loaded for these very files: this browser's lengths are not to be believed
      else if (m && m.sign !== sign && (older || now.some((v, i) => v !== was[i])) && m.times.filter(t => Date.now() - t < 600e3).length < 2) again(sign, m);
    } catch { /* the network did not answer: it looks again later */ } finally { busy = false; }
  }
  function again(sign, m) {
    going = true;
    const go = async () => {
      if (typing() || Date.now() - touched < quiet) { setTimeout(go, 1000); return; }
      if (!memory.set({ sign, times: [...m.times.filter(t => Date.now() - t < 600e3), Date.now()] })) { going = false; return; }
      await Promise.all(files.map(u => fetch(u, { cache: 'reload' }).catch(() => {})));      // the browser's own copies are renewed first, or it would make the page of them once more
      location.reload();
    };
    go();
  }
  setTimeout(look, 1500); if (once) return;
  setInterval(look, every);
  document.addEventListener('visibilitychange', look); addEventListener('pageshow', e => { if (e.persisted) look(); }); addEventListener('online', look);
}
