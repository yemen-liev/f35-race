// The host's own songs for the race of horses: a few files, played one after the other and round again (one alone is played
// over and over). They are for the whole race, not one for each country. The files stay in this device, as they are: nothing is
// cut or made smaller, the browser plays them as it plays any song. A page may make no sound before it has been touched: the
// songs wait for the same first touch as the rest of the sound (game.js).
const KINDS = { mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', flac: 'audio/flac', weba: 'audio/webm', webm: 'video/webm', mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime' };      // for a file that comes without saying what it is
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
  let on = true, level = .6, now = null, url = '', turn = 0, failed = 0, stuck = false, gain = null, woke = false, sound = null;
  el.preload = 'auto'; el.setAttribute('playsinline', '');
  // The player is made quieter by itself wherever a browser lets it be: then the songs need nothing else, and are heard even while
  // the rest of the game's sound is held back. An iPhone does not let it: there alone they go through the game's own sound, and
  // only where that is not silenced by the switch on the phone's side (audioSession). On an older iPhone they play at their full loudness.
  el.volume = .5; const own = el.volume === .5; el.volume = 1;
  const note = () => { store.set('horses.songs', songs); el.loop = songs.length === 1; tell(); };
  const loud = () => { if (gain) gain.gain.value = level; else if (own) el.volume = level; el.muted = !gain && !own && level === 0; };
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
  // A phone may stop the player without a word (a call, another player): what should be heard is begun again. A song that stays
  // stopped all the same is said to wait for a touch.
  let idle = 0;
  setInterval(() => { if (!on || now === null || document.hidden || el.src !== url || !el.paused || el.ended) { if (idle) { idle = 0; tell(); } return; } if (++idle === 2) tell(); if (!stuck) play(); }, 2500);

  return {
    ready,
    /** For the control page: the songs in their order, which is on now, whether they wait for a touch on the game's screen. */
    list: () => songs.map(s => [s.id, s.name]), get now() { return now; }, get stuck() { return (stuck || idle >= 2) && on && songs.length > 0; }, get sounding() { return on && songs.length > 0; }, get on() { return on; },
    set({ on: to, level: much }) {
      if (much !== undefined) { level = Math.max(0, Math.min(1, +much || 0)); loud(); }
      if (to !== undefined && !!to !== on) { on = !!to; if (on) go(); else { turn++; el.pause(); } tell(); }
    },
    /** The first touch on the page, and every one after: the songs may sound now. While the host has no songs, nothing of the sound is touched here. */
    wake(audio) {
      sound = audio ?? sound;
      if (!on || !songs.length) return;
      if (sound && !gain && !own && navigator.audioSession) try { const src = sound.createMediaElementSource(el); gain = sound.createGain(); src.connect(gain).connect(sound.destination); loud(); } catch { gain = null; }
      // A phone lets a player begin only in the very moment of a touch, and a song is first fetched from where it is kept, which
      // is a moment later: so the player is begun now, on a moment of silence, and the song may follow.
      if (!woke && now === null) { woke = true; el.src = QUIET; el.play().catch(() => { woke = false; }); }
      if (now === null || el.paused) go();
    },
    /** A file from the host. Resolves to whether it was written down (false: it plays until the page is closed); throws 'many' or 'unknown'. */
    async add(file) {
      if (songs.length >= MOST) throw new Error('many');
      const bytes = await file.arrayBuffer(), type = String(file.type || KINDS[/\.([a-z0-9]{2,5})$/i.exec(file.name ?? '')?.[1].toLowerCase()] || '').slice(0, 40), name = String(file.name || 'أغنية').replace(/\.[a-z0-9]{2,5}$/i, '').slice(0, 60) || 'أغنية';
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
