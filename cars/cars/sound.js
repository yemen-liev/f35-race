// What is heard of the cars beside the steady engines: the tyres, and the engine of the car that shows off. All of it is cut from real recordings (make/sound.py).
// The two tables come from make/sound.py: where each grain of tyre sound lies in tyres.mp3 (second, length, kind: 0 it scrubs, 1 it goes round and squeals, 2 it slides hard, 3 its wheels spin and hop);
// where the engine's two even loops lie in revs.mp3 (under load, on the overrun) and the bangs in its pipes.
const GRAINS = [[.06,1.46,0],[1.2,1.46,0],[2.78,1.2,0],[4.1,.85,0],[5.07,1.5,1],[6.26,1.5,1],[7.45,1.5,1],[8.63,1.5,1],[9.82,1.5,1],[11.01,1.5,1],[12.2,1.5,1],[13.38,1.5,1],[14.57,1.5,1],[16.19,.99,2],[16.96,.99,2],[18.07,1.04,2],[18.88,1.04,2],[20.04,1.32,2],[21.07,1.32,2],[22.51,1.05,2],[23.68,.98,2],[24.78,1,2],[25.9,1.35,2],[27.37,.72,2],[28.21,.97,3],[28.97,.97,3],[29.72,.97,3]];
const LOOPS = [[.08, 4.745941], [5.0759, 3.733878]], POPS = [[8.98, .82], [9.86, .7], [10.62, .53]];
const TYRES = .46, ENGINE = .40, POP = .20;          // the loudest each may be: together about what the steady engines are when no song plays
const FADE = .16, EVERY = 1 / 30;                    // grains run into one another over this long; how often the sound follows the car, in seconds
const hold = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;

/** Made at the first touch: `audio` the context, `out` where to play. Returns { tick(dt, now) }, called every frame with what is to be heard:
 *  now = { on, phase, show: seconds of the winner's show or null, body: the state of the car in front (motion.js), many: how many race }. */
export function sound(audio, out, asset) {
  const gain = (to, v = 0) => { const g = audio.createGain(); g.gain.value = v; g.connect(to); return g; }, low = (to, hz) => { const f = audio.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = hz; f.Q.value = .5; f.connect(to); return f; };
  // tyres: two voices (all four, and the lower one of the wheels that slide less) through one filter; engine: load and overrun through one filter, and a gain that stutters at the limiter
  const slip = gain(out), dull = low(slip, 2500), voices = [{ to: gain(dull, .85), next: 0, last: -1 }, { to: gain(dull), next: 0, last: -1 }];
  const motor = gain(out), limit = gain(motor, 1), pipe = low(limit, 1500), pull = gain(pipe), back = gain(pipe);
  let kinds = null, revs = null, running = null, asked = false, again = 0, wait = 15;      // what arrived; the engine's sources while it runs; the files are asked for once more later if they did not come
  let due = 0, phase = null, since = 99, seen = null, stood = 9, heat = 0, own = 0, rev = .3, load = 0, was = 0, sway = 0, to = 0, turn = 0, silent = true, quiet = 0, live = false, spoken = null, foot = 1, step = 0, banged = 0, cutAt = 0, tune = 1;

  async function bring() {
    asked = true;
    try {
      const [t, r] = await Promise.all(['cars/tyres.mp3', 'cars/revs.mp3'].map(async n => { const f = await fetch(asset(n)); if (!f.ok) throw new Error(n); return audio.decodeAudioData(await f.arrayBuffer()); }));
      // every grain is a sound of its own that swells and dies by itself, so that playing one asks for nothing but its start
      const all = t.getChannelData(0), hz = t.sampleRate, made = [[], [], [], []], n = Math.round(FADE * hz);
      for (const [at, long, kind] of GRAINS) {
        const a = Math.round(at * hz), b = audio.createBuffer(1, Math.min(Math.round(long * hz), all.length - a), hz), d = b.getChannelData(0); d.set(all.subarray(a, a + d.length));
        for (let i = 0; i < n; i++) { const k = Math.sin((i + .5) / n * Math.PI / 2); d[i] *= k; d[d.length - 1 - i] *= k; }
        made[kind].push(b);
      }
      kinds = made; revs = r;
    } catch { asked = false; again = wait; wait = Math.min(300, wait * 2); }      // no network: quietly once more, each time later
  }
  bring();

  // the next grain of a voice begins where the last one fades; never the same twice running
  function grain(v, kind, rate, t) {
    if (v.next > t + .12) return;
    if (v.next > t && Math.random() < .14) { v.next += FADE + .16 * Math.random(); return; }      // a tyre bites for a moment
    const first = v.next < t - .05, from = kinds[kind]; let i = Math.floor(Math.random() * from.length); if (from[i] === v.last) i = (i + 1) % from.length;
    const s = audio.createBufferSource(), at = first ? t : v.next, skip = first ? FADE * .6 : 0; s.buffer = v.last = from[i]; s.playbackRate.value = rate; s.connect(v.to); s.start(at, skip); v.next = at + (s.buffer.duration - skip - FADE) / rate;
  }
  function start() {
    tune = .93 + .16 * Math.random();                // no two winners sound quite alike
    running = LOOPS.map(([at, long], i) => { const s = audio.createBufferSource(); s.buffer = revs; s.loop = true; s.loopStart = at; s.loopEnd = at + long; s.playbackRate.value = .5; s.connect(i ? back : pull); s.start(0, at + long * Math.random() * .9); return s; });
  }
  function stop() { for (const s of running) { s.stop(); s.disconnect(); } running = null; }
  function bang(t, loud) {
    const [at, long] = POPS[Math.floor(Math.random() * POPS.length)], s = audio.createBufferSource(), g = gain(motor, loud); s.buffer = revs; s.playbackRate.value = .85 + .25 * Math.random(); s.connect(g); s.start(t, at, long); s.onended = () => g.disconnect(); banged = 0;
  }
  // a level that dies by itself if nobody renews it: a page that is put away or stands still falls silent
  const keep = (p, v, t) => { p.cancelScheduledValues(t); p.setTargetAtTime(v, t, v ? .05 : .12); if (v) p.setTargetAtTime(0, t + .5, .1); };
  const hush = () => { const t = audio.currentTime; keep(slip.gain, 0, t); keep(motor.gain, 0, t); };
  globalThis.document?.addEventListener('visibilitychange', () => { if (document.hidden && !silent) hush(); });

  function tick(frame, now) {
    if (now.phase !== phase) { phase = now.phase; if (phase === 'race') since = 0; }
    since += frame; due += frame; if (due < EVERY) return; const dt = Math.min(.1, due); due = 0;
    if (!kinds) { if (!asked && (again -= dt) < 0) bring(); return; }
    const b = now.body, on = now.on && !globalThis.document?.hidden && !!b, t = audio.currentTime, race = phase === 'race' || phase === 'finish';
    // the show is on while its seconds go by
    stood = now.show !== null && now.show !== seen ? 0 : stood + dt; seen = now.show; const show = now.show !== null && stood < .3 && phase === 'podium';

    /* the tyres: how fast the fastest pair slides over the road, and at the start of the race all the wheels that spin */
    const s = b?.slide, rear = s ? Math.max(s[2], s[3]) : 0, front = s ? Math.max(s[0], s[1]) : 0, speed = Math.abs(b?.speed ?? 0), slide = Math.max(rear, front, phase === 'race' ? (1.1 - since) * 9 : 0);
    const place = !on ? 0 : phase === 'podium' ? 1 : race ? .55 : 0, want = slide > 1.2 ? 1 - Math.exp((1.2 - slide) / 6) : 0; heat += (want - heat) * (1 - Math.exp(-dt * (want > heat ? 16 : 6))); if (heat < .004) heat = 0;
    if ((turn -= dt) < 0) { turn = .12 + .4 * Math.random(); to = Math.random() * 2 - 1; } sway += (to - sway) * (1 - Math.exp(-dt * 7));      // the grip comes and goes
    // the engine is heard in the show, and while the second and the third slide by
    const mine = on && phase === 'podium' ? show ? 1 : rear > 1.5 ? .7 : 0 : 0; own += (mine - own) * (1 - Math.exp(-dt * (mine > own ? 6 : 2.5))); if (own < .004) own = 0;
    if (!on) heat = own = 0;
    const heard = place * heat > 0 || own > 0; if (!heard) { if (!silent) { hush(); silent = true; quiet = 0; } else if (running && (quiet += dt) > 1.2) stop(); return; } silent = false;

    if (place * heat > 0) {
      const spin = rear > 5 && rear > speed * .75 || race && since < 1.1, dice = Math.random(), high = .93 + .10 * heat + .035 * sway;
      const kind = spin && dice < .6 ? 3 : heat < .3 ? dice < .65 ? 0 : 1 : heat < .66 ? dice < .72 ? 1 : 2 : dice < .3 ? 1 : 2;
      grain(voices[0], kind, high + .05 * (Math.random() - .5), t);
      if (heat > .35) grain(voices[1], kind === 1 ? 2 : dice < .4 ? 0 : 1, high * .85 + .04 * (Math.random() - .5), t); voices[1].to.gain.setTargetAtTime(hold(heat * 1.1 - .35, 0, .6), t, .08);
      dull.frequency.setTargetAtTime(1900 + 4600 * heat + 500 * sway, t, .08);
    }
    keep(slip.gain, TYRES * place * heat ** .8 * (1 + .32 * sway), t);

    if (own > 0) {
      if (!running) start();
      // what the driver does: the car's own state once its revs are seen to move, or else a foot that stabs and lifts as one that holds a slide does
      live ||= spoken !== null && Math.abs(b.rpm - spoken) > .0008; spoken = b.rpm; let r, gas;
      if (live) { r = b.rpm; gas = hold(b.gas - b.brake); }
      else {
        if ((step -= dt) < 0) { foot = foot > .5 && Math.random() < .75 ? .1 : 1; step = foot > .5 ? .25 + .55 * Math.random() : .10 + .14 * Math.random(); }
        const top = speed < 14 ? 15 : speed < 26 ? 27 : speed < 42 ? 44 : 70; gas = heat > .1 ? foot : hold(b.gas * 1.5 - b.brake); r = heat > .1 ? .46 + .22 * heat + .22 * foot : .22 + .58 * hold(speed / top);
      }
      rev += (hold(r, .08, 1) - rev) * (1 - Math.exp(-dt * (r > rev ? 11 : 6))); load += (gas - load) * (1 - Math.exp(-dt * (gas > load ? 22 : 13)));
      const hz = (90 + 350 * rev) * tune * (1 + .008 * sway) / 300; for (const e of running) e.playbackRate.setTargetAtTime(hz, t, .03);
      pull.gain.setTargetAtTime(Math.sqrt(load), t, .03); back.gain.setTargetAtTime(.75 * Math.sqrt(1 - load), t, .04); pipe.frequency.setTargetAtTime(900 + 3200 * rev * (.35 + .65 * load), t, .05);
      banged += dt; cutAt += dt; if (was > .55 && load < .4 && rev > .5) { if (banged > 3 && Math.random() < .7) bang(t + .03, POP / ENGINE * (.55 + .45 * Math.random())); was = 0; } was = Math.max(load, was * (1 - dt * 1.4));
      if (rev > .955 && load > .8 && cutAt > 3.5) { cutAt = 0; for (let k = 0; k < 4; k++) { limit.gain.setTargetAtTime(.3, t + k * .07, .006); limit.gain.setTargetAtTime(1, t + k * .07 + .03, .008); } }      // the limiter cuts in, a moment only
    }
    keep(motor.gain, ENGINE * own * (.40 + .60 * rev) * (.36 + .64 * load), t);
  }
  return { tick };
}
