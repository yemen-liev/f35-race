// The room under the game: a starry sky, where game.js shows the one who has given most, and beside it a film that plays over and over.
// The host turns it on in the settings and picks the film from the phone; it is kept there, and stays from one stream to the next.
// In the film's place the host's own camera can stand: opened and closed by a button there, which on the air shows itself only for a moment, when that place is touched.
// Only the picture is taken: the voice goes to the stream from the phone's own microphone, and here it would come back as an echo.
const disk = () => new Promise((done, fail) => { const r = indexedDB.open('f35-under', 1); r.onupgradeneeded = () => r.result.createObjectStore('film'); r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error); });
const ask = async (mode, f) => { const s = (await disk()).transaction('film', mode).objectStore('film'); return new Promise((done, fail) => { const r = f(s); r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error); }); };

/** `frame` holds the game and the room; `asset` finds the game's own files. */
export function room(frame, asset) {
  const box = frame.querySelector('#under'), film = box.querySelector('video'), own = asset('../assets/under_film.mp4');
  let on = false, url = '';
  film.muted = film.loop = film.playsInline = true;
  const play = () => { if (on && film.src && film.paused) film.play().catch(() => {}); };
  const show = src => { const last = url; url = src; film.src = src; if (on) film.play().catch(() => {}); if (last) URL.revokeObjectURL(last); };
  const whole = path => fetch(path).then(r => { if (!r.ok) throw new Error('film'); return r.blob(); }).then(b => URL.createObjectURL(new Blob([b], { type: 'video/mp4' })));      // not in pieces: it goes on without the network
  const ours = () => whole(own);
  const kept = ask('readonly', s => s.get('film')).catch(() => null);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) play(); });
  addEventListener('pointerup', () => { play(); });      // a phone saving power waits for a touch

  // the camera
  const cam = Object.assign(document.createElement('video'), { id: 'cam', muted: true, autoplay: true, playsInline: true, hidden: true }), key = Object.assign(document.createElement('button'), { id: 'camKey', type: 'button' }), word = Object.assign(document.createElement('p'), { id: 'camNote', hidden: true }); word.setAttribute('role', 'status');
  let stream = null, wanted = false, busy = false, hide, still;
  const label = () => { key.textContent = busy ? 'جاري الفتح…' : wanted ? 'أقفل الكاميرا' : 'افتح الكاميرا'; key.classList.toggle('shut', !wanted); };
  const peek = () => { key.classList.add('seen'); clearTimeout(hide); hide = setTimeout(() => key.classList.remove('seen'), 3500); };
  const tell = text => { word.textContent = text; word.hidden = !text; clearTimeout(still); if (text) still = setTimeout(() => { word.hidden = true; }, 7000); };
  const let_go = () => { for (const t of stream?.getTracks() ?? []) { t.onended = null; t.stop(); } stream = null; cam.srcObject = null; cam.hidden = true; };
  const WHY = { NotAllowedError: 'الكاميرا غير مسموحة هنا. اسمح بها، أو افتح الرابط من Safari', NotFoundError: 'ما لقينا كاميرا في هذا الجهاز', NotReadableError: 'الكاميرا مشغولة في تطبيق ثاني' };
  async function open() {
    if (busy || stream) return;
    busy = wanted = true; label(); tell('');
    try {
      const got = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 }, frameRate: { ideal: 30 } } });
      if (!wanted || !on) { got.getTracks().forEach(t => t.stop()); return; }
      stream = got; cam.srcObject = got; cam.hidden = false; await cam.play().catch(() => {});
      got.getVideoTracks()[0].onended = () => { let_go(); again(); };      // the phone took it away: a call, or another application
    } catch (e) { wanted = false; tell(WHY[e?.name] ?? 'الكاميرا ما تفتح هنا. افتح الرابط من Safari'); }
    finally { busy = false; label(); }
  }
  const shut = () => { wanted = false; let_go(); label(); tell(''); };
  const again = () => { if (wanted && on && !stream && !document.hidden) open(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (stream && stream.getVideoTracks()[0]?.readyState === 'ended') let_go(); again(); if (stream) cam.play().catch(() => {}); });
  key.addEventListener('click', e => { e.stopPropagation(); peek(); wanted ? shut() : open(); });
  for (const e of [film, cam]) e.addEventListener('click', peek);
  label(); box.append(cam, key, word);

  return {
    get on() { return on; },
    /** On the air the button is not left standing in the picture: it comes with a touch. */
    air(live) { box.classList.toggle('air', live); },
    async turn(want) {
      on = want; frame.classList.toggle('split', on); box.hidden = !on;
      const feed = frame.querySelector('#feed'), home = on ? box : frame.querySelector('#stage'); if (feed && feed.parentNode !== home) home.append(feed);      // who supported whom: over the stars, now that aircraft fly at the foot of the picture
      if (!on) { film.pause(); shut(); return; }
      box.querySelector('img').src = asset('../assets/under_stars.webp');
      if (!url) { const f = await kept, src = f ? URL.createObjectURL(f) : await ours().catch(() => ''); if (src && !url) show(src); }
      play();
    },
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
