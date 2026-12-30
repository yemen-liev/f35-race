// The room under the game: fireworks over a starry sky, a still picture that comes alive when somebody gives, and beside them a film that plays over and over.
// The host turns it on in the settings and picks the film from the phone; it is kept there, and stays from one stream to the next.
const disk = () => new Promise((done, fail) => { const r = indexedDB.open('f35-under', 1); r.onupgradeneeded = () => r.result.createObjectStore('film'); r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error); });
const ask = async (mode, f) => { const s = (await disk()).transaction('film', mode).objectStore('film'); return new Promise((done, fail) => { const r = f(s); r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error); }); };

/** `frame` holds the game and the room; `asset` finds the game's own files. */
export function room(frame, asset) {
  const box = frame.querySelector('#under'), film = box.querySelector('video'), sky = matchMedia('(prefers-reduced-motion: reduce)').matches ? null : box.querySelector('.sky'), own = asset('../assets/under_film.mp4');
  let on = false, url = '', lit = false, till = 0;                               // the fireworks play to the end of their round, and once more for whoever gave in the meantime
  for (const v of [film, sky]) if (v) { v.muted = true; v.loop = v === film; v.playsInline = true; }
  sky?.addEventListener('playing', () => sky.classList.add('on'));
  sky?.addEventListener('ended', () => { if (on && Date.now() < till) sky.play().catch(() => {}); else sky.classList.remove('on'); });
  const play = () => { if (on && film.src && film.paused) film.play().catch(() => {}); };
  const show = src => { const last = url; url = src; film.src = src; if (on) film.play().catch(() => {}); if (last) URL.revokeObjectURL(last); };
  const whole = path => fetch(path).then(r => { if (!r.ok) throw new Error('film'); return r.blob(); }).then(b => URL.createObjectURL(new Blob([b], { type: 'video/mp4' })));      // not in pieces: it goes on without the network
  const ours = () => whole(own);
  const kept = ask('readonly', s => s.get('film')).catch(() => null);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) play(); });
  addEventListener('pointerup', () => { play(); });      // a phone saving power waits for a touch
  return {
    async turn(want) {
      on = want; frame.classList.toggle('split', on); box.hidden = !on;
      const feed = frame.querySelector('#feed'), home = on ? box : frame.querySelector('#stage'); if (feed && feed.parentNode !== home) home.append(feed);      // who supported whom: over the stars, now that aircraft fly at the foot of the picture
      if (!on) { film.pause(); sky?.pause(); sky?.classList.remove('on'); return; }
      box.querySelector('img').src = asset('../assets/under_sky.webp');
      if (sky && !lit) { lit = true; whole(asset('../assets/under_sky.mp4')).then(src => { sky.src = src; }, () => { lit = false; }); }
      if (!url) { const f = await kept, src = f ? URL.createObjectURL(f) : await ours().catch(() => ''); if (src && !url) show(src); }
      play();
    },
    /** Somebody gave: the fireworks go off, and stand still again afterwards. */
    cheer() { if (!on || !sky?.src) return; till = Date.now() + 5000; if (sky.paused) { sky.currentTime = 0; sky.play().catch(() => {}); } },
    /** Resolves once the film is seen to play here; what the phone cannot play is refused and the one before it stays. `true`: it is kept as well. */
    async pick(file) {
      const src = URL.createObjectURL(file), probe = Object.assign(document.createElement('video'), { muted: true, playsInline: true, preload: 'auto' });
      try { await new Promise((done, fail) => { probe.onloadeddata = done; probe.onerror = () => fail(new Error('film')); setTimeout(() => fail(new Error('late')), 20000); probe.src = src; probe.load(); }); }
      catch (e) { URL.revokeObjectURL(src); throw e; }
      finally { probe.removeAttribute('src'); probe.load(); }
      show(src);
      return ask('readwrite', s => s.put(file, 'film')).then(() => true, () => false);
    },
    async reset() { await ask('readwrite', s => s.delete('film')).catch(() => {}); show(await ours()); },
  };
}
