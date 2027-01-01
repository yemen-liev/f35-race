// The host's own songs for the race of horses: a few files, played one after the other and round again (one alone is played
// over and over). They are for the whole race, not one for each country. The files stay in this device, as they are: nothing is
// cut or made smaller, the browser plays them as it plays any song. A page may make no sound before it has been touched: the
// songs wait for the same first touch as the rest of the sound (game.js).
const MOST = 12, QUIET = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==';
const store = {
  get(k, d = null) { try { return JSON.parse(localStorage.getItem('f35race.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('f35race.' + k, JSON.stringify(v)); } catch { /* a browser that keeps nothing */ } },
};
let disk = null;
const ask = async (mode, f) => {
  disk ??= new Promise((done, fail) => { const r = indexedDB.open('f35race-horses', 1); r.onupgradeneeded = () => r.result.createObjectStore('songs'); r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error); });
  const box = (await disk).transaction('songs', mode).objectStore('songs');
  return new Promise((done, fail) => { const r = f(box); r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error); });
};
/** Whether this browser can play the file at all: asked before it is kept. A browser that will not say in time is believed. */
const plays = (bytes, type) => new Promise(done => {
  const a = new Audio(), url = URL.createObjectURL(new Blob([bytes], { type })), end = yes => { clearTimeout(late); a.removeAttribute('src'); URL.revokeObjectURL(url); done(yes); };
  const late = setTimeout(end, 6000, true);
  a.preload = 'metadata'; a.onloadedmetadata = () => end(a.duration > 0); a.onerror = () => end(false); a.src = url; a.load();
});

/** `tell()`: called whenever what the control page shows of the songs has changed. */
export function makeMusic(tell = () => {}) {
  const el = new Audio(), held = new Map();         // `held`: the songs this browser would not write down, kept until the page is closed
  let songs = [].concat(store.get('horses.songs', []) ?? []).filter(s => Number.isFinite(s?.id) && typeof s.name === 'string').slice(0, MOST);      // [{ id, name, type }], in the order they are played
  let on = true, level = .6, now = null, url = '', turn = 0, failed = 0, stuck = false, gain = null, woke = false;
  el.preload = 'auto'; el.setAttribute('playsinline', '');
  const note = () => { store.set('horses.songs', songs); el.loop = songs.length === 1; tell(); };
  const loud = () => { if (gain) gain.gain.value = level; else el.volume = level; };
  const ready = ask('readonly', s => s.getAllKeys()).then(keys => { const n = songs.length; songs = songs.filter(s => keys.includes(s.id)); if (songs.length !== n) note(); }, () => { if (songs.length) { songs = []; note(); } }).then(() => { el.loop = songs.length === 1; if (on) go(); });

  function stop() { turn++; now = null; el.pause(); el.removeAttribute('src'); if (url) URL.revokeObjectURL(url); url = ''; tell(); }
  async function start(id) {
    const s = songs.find(x => x.id === id), mine = ++turn;
    if (!s) return stop();
    const bytes = held.get(id) ?? (await ask('readonly', b => b.get(id)).catch(() => null))?.bytes;
    if (mine !== turn) return;
    if (!bytes) return bad(mine);
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(new Blob([bytes], { type: s.type || 'audio/mpeg' }));
    now = id; el.loop = songs.length === 1; el.src = url; tell();
    await play(mine);
  }
  async function play(mine = turn) {
    try { await el.play(); if (mine === turn) { stuck = false; failed = 0; tell(); } }
    catch (e) { if (mine !== turn) return; if (e?.name === 'NotAllowedError') { stuck = true; tell(); } else if (e?.name !== 'AbortError') bad(mine); }      // not allowed: the page has not been touched yet
  }
  /** A song that will not play is passed over; when none of them will, it is silent. */
  function bad(mine) { if (mine !== turn) return; if (++failed >= songs.length) { failed = 0; return stop(); } next(); }
  function next() { if (!songs.length) return stop(); start(songs[(songs.findIndex(s => s.id === now) + 1) % songs.length].id); }
  /** What should be heard is heard: the song that was on goes on, or the first begins. */
  function go() { if (!on || !songs.length) return; if (now !== null && songs.some(s => s.id === now)) { if (el.paused) play(); } else start(songs[0].id); }
  el.addEventListener('ended', () => { if (now !== null) next(); });
  el.addEventListener('error', () => { if (now !== null && el.src === url) bad(turn); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && on && now !== null && el.paused) play(); });      // a phone stops it when another program comes up

  return {
    ready,
    /** For the control page: the songs in their order, which is on now, whether they wait for a touch on the game's screen. */
    list: () => songs.map(s => [s.id, s.name]), get now() { return now; }, get stuck() { return stuck && on && songs.length > 0; }, get on() { return on; },
    set({ on: to, level: much }) {
      if (much !== undefined) { level = Math.max(0, Math.min(1, +much || 0)); loud(); }
      if (to !== undefined && !!to !== on) { on = !!to; if (on) go(); else { turn++; el.pause(); } tell(); }
    },
    /** The first touch on the page, and every one after: the songs may sound now, through the game's own sound so that their loudness can be set on an iPhone too. */
    wake(audio) {
      if (audio && !gain) try { const src = audio.createMediaElementSource(el); gain = audio.createGain(); src.connect(gain).connect(audio.destination); el.volume = 1; loud(); } catch { gain = null; }
      if (on && songs.length) { if (now === null || el.paused) go(); }
      else if (!woke && now === null) { el.src = QUIET; el.play().then(() => { if (now === null) el.pause(); }, () => {}); }      // nothing to play yet: the touch is kept for the song that comes later
      woke = true;
    },
    /** A file from the host. Resolves to whether it was written down (false: it plays until the page is closed); throws 'many' or 'unknown'. */
    async add(file) {
      if (songs.length >= MOST) throw new Error('many');
      const bytes = await file.arrayBuffer(), type = String(file.type || '').slice(0, 40), name = String(file.name || 'أغنية').replace(/\.[a-z0-9]{2,5}$/i, '').slice(0, 60) || 'أغنية';
      if (!bytes.byteLength || !(await plays(bytes, type))) throw new Error('unknown');
      const id = Math.max(0, ...songs.map(s => s.id)) + 1;
      const saved = await ask('readwrite', b => b.put({ name, type, bytes }, id)).then(() => true, () => false);
      if (!saved) held.set(id, bytes);
      songs.push({ id, name, type }); note();
      if (on && now === null) go();
      return saved;
    },
    drop(id) {
      const i = songs.findIndex(s => s.id === id); if (i < 0) return false;
      const was = now === id; songs.splice(i, 1); held.delete(id); ask('readwrite', b => b.delete(id)).catch(() => {});
      if (was) { if (songs.length && on) start(songs[i % songs.length].id); else stop(); }
      note(); return true;
    },
    /** The host chooses which is heard now. */
    choose(id) { if (!on || !songs.some(s => s.id === id)) return false; failed = 0; start(id); return true; },
  };
}
