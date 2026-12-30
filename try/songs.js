// The leader's song. The game ships an instrumental recording for each country where a free one
// exists (../assets/songs.json); the host can put a song of their own in its place from the panel.
import { soundOf } from './film.js';

const LONG = 420, RATE = 24000;                    // seconds kept from the host's song (the whole of it, up to 7 minutes), and its sample rate

const disk = new Promise((done, fail) => {
  const r = indexedDB.open('f35-race', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('songs');
  r.onsuccess = () => done(r.result);
  r.onerror = () => fail(r.error);
});
disk.catch(() => {});
const ask = async (mode, f) => {
  const store = (await disk).transaction('songs', mode).objectStore('songs');
  return new Promise((done, fail) => { const r = f(store); r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error); });
};

/** Opens a sound file or a film, whatever it is: its sound, and the seconds of it between which it is heard. `audio`: a running context, `tell`: hears how far a slow one has come. */
async function open(file, audio, tell) {
  const all = sound => ({ sound, first: 0, last: sound.duration }), decode = bytes => new OfflineAudioContext(1, 1, RATE).decodeAudioData(bytes);
  const inside = await soundOf(file).catch(() => null), whole = async () => all(await decode(await file.arrayBuffer())), lifted = async () => {
    const sound = await decode(inside.bytes), first = inside.from < sound.duration ? inside.from : 0;
    return { sound, first, last: Math.min(sound.duration, first + inside.long) };
  }, last = async () => all(await listen(file, audio, tell));
  if (inside?.mute) throw new Error('silent');
  for (const way of !inside?.bytes ? [whole, last] : inside.film ? [lifted, whole, last] : [whole, lifted, last]) try { return await way(); } catch (e) { if (way === last) throw e; }
}
/** The last resort, for what the phone plays but will not open: it is played once, unheard, and written down as it goes. */
async function listen(file, audio, tell = () => {}) {
  if (audio?.state !== 'running') throw new Error('unknown');
  const el = document.createElement('video'), url = URL.createObjectURL(file), parts = [], step = Math.max(1, Math.floor(audio.sampleRate / RATE));
  let src, tap;
  try {
    el.playsInline = true; el.src = url;
    await new Promise((done, fail) => { el.onloadedmetadata = done; el.onerror = () => fail(new Error('unknown')); setTimeout(() => fail(new Error('unknown')), 15000); el.load(); });
    src = audio.createMediaElementSource(el); tap = audio.createScriptProcessor(4096, 1, 1);
    tap.onaudioprocess = e => {
      if (el.paused || !el.currentTime) return;
      const d = e.inputBuffer.getChannelData(0), p = new Float32Array(Math.floor(d.length / step));
      for (let i = 0; i < p.length; i++) { let v = 0; for (let k = 0; k < step; k++) v += d[i * step + k]; p[i] = v / step; }
      parts.push(p);
    };
    src.connect(tap).connect(audio.destination);      // what it passes on is silence
    await el.play();
    await new Promise((done, fail) => {
      let was = -1, still = 0;
      const look = setInterval(() => {
        still = el.currentTime === was ? still + 1 : 0; was = el.currentTime;
        tell(Math.min(99, Math.round(was / Math.min(LONG, el.duration || LONG) * 100)));
        if (el.ended || was >= LONG) { clearInterval(look); done(); } else if (el.error || still > 20) { clearInterval(look); fail(new Error('unknown')); }
      }, 500);
    });
  } finally { el.pause(); src?.disconnect(); tap?.disconnect(); el.removeAttribute('src'); URL.revokeObjectURL(url); }
  const size = parts.reduce((n, p) => n + p.length, 0), pcm = new Float32Array(size), sampleRate = audio.sampleRate / step;
  let at = 0, most = 0;
  for (const p of parts) { pcm.set(p, at); at += p.length; for (const v of p) most = Math.max(most, Math.abs(v)); }
  if (most < .001) throw new Error('silent');
  return { sampleRate, length: size, duration: size / sampleRate, numberOfChannels: 1, getChannelData: () => pcm };
}

export class Songs {
  constructor(asset) {
    this.asset = asset;
    this.list = {}; this.own = {}; this.cache = new Map();
    this.now = null; this.want = null; this.since = 0;
    this.ready = Promise.all([
      fetch(asset('../assets/songs.json')).then(r => r.json()).then(j => { this.list = j; }).catch(() => {}),
      ask('readonly', s => s.getAllKeys()).then(async keys => { for (const k of keys) this.own[k] = { name: (await ask('readonly', s => s.get(k))).name }; }).catch(() => {}),
    ]);
  }

  /** Keep the host's file, from the second they choose. It stays on this device. Resolves to whether it was saved. */
  async keep(id, file, from, audio, tell) {
    const { sound: all, first, last } = await open(file, audio, tell);
    const start = Math.floor(Math.max(first, Math.min(first + (from || 0), last - 5)) * all.sampleRate), n = Math.min(LONG * all.sampleRate, Math.floor(last * all.sampleRate) - start);
    const sides = Array.from({ length: all.numberOfChannels }, (_, c) => all.getChannelData(c)), at = i => { let v = 0; for (const s of sides) v += s[start + i]; return v / sides.length; };
    // every song at a similar loudness, whatever the file was
    let sum = 0, peak = .001;
    for (let i = 0; i < n; i++) { const v = at(i); sum += v * v; peak = Math.max(peak, Math.abs(v)); }
    const k = Math.min(.98 / peak, .16 / Math.max(.001, Math.sqrt(sum / n))), pcm = new Int16Array(n);
    for (let i = 0; i < n; i++) pcm[i] = at(i) * k * 32767;
    const song = { name: file.name, pcm, rate: Math.round(all.sampleRate) };
    this.own[id] = song;                                       // at once: the country may be singing right now, and must not go back to its anthem
    this.cache.delete(id);
    if (this.now?.id === id) this.stop();
    const saved = await ask('readwrite', s => s.put(song, id)).then(() => true, () => false);   // false: plays now, but this browser keeps nothing
    if (saved && this.own[id] === song) this.own[id] = { name: song.name };       // once on the disk it need not fill the memory too
    return saved;
  }

  async drop(id) {
    delete this.own[id]; this.cache.delete(id);
    if (this.now?.id === id) this.stop();
    await ask('readwrite', s => s.delete(id));
  }

  has(id) { return !!(this.own[id] || this.list[id]); }

  buffer(id, audio) {
    if (this.cache.has(id)) { const b = this.cache.get(id); this.cache.delete(id); this.cache.set(id, b); }       // the one used last goes to the end
    for (const old of this.cache.keys()) if (this.cache.size > 3 && old !== id) this.cache.delete(old);         // whole songs are large: a few at a time
    if (!this.cache.has(id)) this.cache.set(id, (async () => {
      if (!this.own[id]) return audio.decodeAudioData(await (await fetch(this.asset(`../assets/song_${id}.mp3`))).arrayBuffer());
      const { pcm, rate = RATE } = this.own[id].pcm ? this.own[id] : await ask('readonly', s => s.get(id)), b = audio.createBuffer(1, pcm.length, rate), d = b.getChannelData(0);
      for (let i = 0; i < pcm.length; i++) d[i] = pcm[i] / 32768;
      return b;
    })());
    return this.cache.get(id);
  }

  stop(fade = .7) {
    if (!this.now) return;
    const { src, gain, audio } = this.now;
    this.now = null;
    gain?.gain.setTargetAtTime(0, audio.currentTime, fade / 3);
    try { src?.stop(audio.currentTime + fade); } catch { /* not started yet */ }
  }

  async play(id, audio) {
    this.stop();
    const mine = this.now = { id, audio };
    try {
      const b = await this.buffer(id, audio);
      if (this.now !== mine) return;               // another country took the lead meanwhile
      const src = audio.createBufferSource(), gain = audio.createGain();
      src.buffer = b; src.loop = true;
      gain.gain.value = 0;
      src.connect(gain).connect(this.out ?? audio.destination);
      src.start();                                 // from its beginning to its end, and again, for as long as they lead
      Object.assign(mine, { src, gain });
    } catch { this.cache.delete(id); mine.failed = true; }
  }

  /** Every frame: which country's song should be heard, and how loud. A lead has to last a moment before the song changes. */
  tick(audio, id, loud, dt, hold = 1.2) {
    if (!audio) return;
    if (id && !this.has(id)) id = this.has('common') ? 'common' : null;      // one music for all that have none of their own
    this.since = id === this.want ? this.since + dt : 0;
    this.want = id;
    if (id !== (this.now?.id ?? null) && this.since > (id ? hold : 0)) id ? this.play(id, audio) : this.stop(1.5);
    this.now?.gain?.gain.setTargetAtTime(loud, audio.currentTime, .15);
  }
}
