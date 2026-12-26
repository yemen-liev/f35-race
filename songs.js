// The leader's song. The game ships an instrumental recording for each country where a free one
// exists (assets/songs.json); the host can put a song of their own in its place from the panel.
const LONG = 45, RATE = 24000;                     // seconds kept from the host's song, and its sample rate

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
    this.now = null; this.want = null; this.since = 0; this.quietUntil = 0;
    this.ready = Promise.all([
      fetch(asset('assets/songs.json')).then(r => r.json()).then(j => { this.list = j; }).catch(() => {}),
      ask('readonly', s => s.getAllKeys()).then(async keys => { for (const k of keys) this.own[k] = await ask('readonly', s => s.get(k)); }).catch(() => {}),
    ]);
  }

  /** Keep up to 45 seconds of the host's file, from the second they choose. It stays on this device. */
  async keep(id, file, from, audio) {
    const all = await audio.decodeAudioData(await file.arrayBuffer());
    const start = Math.max(0, Math.min(from || 0, all.duration - 5)), secs = Math.min(LONG, all.duration - start);
    const off = new OfflineAudioContext(1, Math.ceil(secs * RATE), RATE), src = off.createBufferSource();
    src.buffer = all; src.connect(off.destination); src.start(0, start);
    const d = (await off.startRendering()).getChannelData(0), pcm = new Int16Array(d.length);
    // every song at a similar loudness, whatever the file was
    let sum = 0, peak = .001;
    for (const v of d) { sum += v * v; peak = Math.max(peak, Math.abs(v)); }
    const k = Math.min(.98 / peak, .16 / Math.max(.001, Math.sqrt(sum / d.length)));
    for (let i = 0; i < d.length; i++) pcm[i] = d[i] * k * 32767;
    const song = { name: file.name, pcm };
    this.own[id] = song; this.cache.delete(id);
    if (this.now?.id === id) this.stop();
    await ask('readwrite', s => s.put(song, id));
  }

  async drop(id) {
    delete this.own[id]; this.cache.delete(id);
    if (this.now?.id === id) this.stop();
    await ask('readwrite', s => s.delete(id));
  }

  has(id) { return !!(this.own[id] || this.list[id]); }

  buffer(id, audio) {
    if (!this.cache.has(id)) this.cache.set(id, (async () => {
      if (!this.own[id]) return audio.decodeAudioData(await (await fetch(this.asset(`assets/song_${id}.mp3`))).arrayBuffer());
      const { pcm } = this.own[id], b = audio.createBuffer(1, pcm.length, RATE), d = b.getChannelData(0);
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
      src.start();
      Object.assign(mine, { src, gain });
    } catch { this.cache.delete(id); mine.failed = true; }
  }

  /** The commentator is talking: the song steps back for that long. */
  hush(audio, secs) { this.quietUntil = Math.max(this.quietUntil, audio.currentTime + secs); }

  /** Every frame: which country's song should be heard, and how loud. A lead has to last a moment before the song changes. */
  tick(audio, id, loud, dt, hold = 1.2) {
    if (!audio) return;
    if (id && !this.has(id)) id = null;
    this.since = id === this.want ? this.since + dt : 0;
    this.want = id;
    if (id !== (this.now?.id ?? null) && this.since > (id ? hold : 0)) id ? this.play(id, audio) : this.stop(1.5);
    this.now?.gain?.gain.setTargetAtTime(audio.currentTime < this.quietUntil ? loud * .28 : loud, audio.currentTime, .15);
  }
}
