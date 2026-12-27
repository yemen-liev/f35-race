// The leader's song. The game ships an instrumental recording for each country where a free one
// exists (assets/songs.json); the host can put a song of their own in its place from the panel.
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

export class Songs {
  constructor(asset) {
    this.asset = asset;
    this.list = {}; this.own = {}; this.cache = new Map();
    this.now = null; this.want = null; this.since = 0;
    this.ready = Promise.all([
      fetch(asset('assets/songs.json')).then(r => r.json()).then(j => { this.list = j; }).catch(() => {}),
      ask('readonly', s => s.getAllKeys()).then(async keys => { for (const k of keys) this.own[k] = { name: (await ask('readonly', s => s.get(k))).name }; }).catch(() => {}),
    ]);
  }

  /** Keep the host's file, from the second they choose. It stays on this device. Resolves to whether it was saved. */
  async keep(id, file, from) {
    const all = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await file.arrayBuffer());
    const start = Math.floor(Math.max(0, Math.min(from || 0, all.duration - 5)) * all.sampleRate), n = Math.min(LONG * all.sampleRate, all.length - start);
    const sides = Array.from({ length: all.numberOfChannels }, (_, c) => all.getChannelData(c)), at = i => { let v = 0; for (const s of sides) v += s[start + i]; return v / sides.length; };
    // every song at a similar loudness, whatever the file was
    let sum = 0, peak = .001;
    for (let i = 0; i < n; i++) { const v = at(i); sum += v * v; peak = Math.max(peak, Math.abs(v)); }
    const k = Math.min(.98 / peak, .16 / Math.max(.001, Math.sqrt(sum / n))), pcm = new Int16Array(n);
    for (let i = 0; i < n; i++) pcm[i] = at(i) * k * 32767;
    const song = { name: file.name, pcm, rate: all.sampleRate };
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
      if (!this.own[id]) return audio.decodeAudioData(await (await fetch(this.asset(`assets/song_${id}.mp3`))).arrayBuffer());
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
      src.connect(gain).connect(audio.destination);
      src.start();                                 // from its beginning to its end, and again, for as long as they lead
      Object.assign(mine, { src, gain });
    } catch { this.cache.delete(id); mine.failed = true; }
  }

  /** Every frame: which country's song should be heard, and how loud. A lead has to last a moment before the song changes. */
  tick(audio, id, loud, dt, hold = 1.2) {
    if (!audio) return;
    if (id && !this.has(id)) id = null;
    this.since = id === this.want ? this.since + dt : 0;
    this.want = id;
    if (id !== (this.now?.id ?? null) && this.since > (id ? hold : 0)) id ? this.play(id, audio) : this.stop(1.5);
    this.now?.gain?.gain.setTargetAtTime(loud, audio.currentTime, .15);
  }
}
