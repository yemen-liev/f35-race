// The race of horses: every country has a lane and a white horse lit in two colours, and the race never stops. A hundred points
// (or as many as the host says) take a horse to the line: that is one more win for its country, and it sets off again from the left. Nothing here is
// three-dimensional: the horse is sixty pictures of one stride (horse60.webp: one for every picture the screen shows in the second a
// stride takes, so it never skips), the light around each (horse60_glow.webp, at half the size: it is only a soft cloud) and the
// colour that lies on it (horse60_rim.webp), coloured as they are drawn. A weak computer draws it without effort.
// The rules are in race.js; this file is the picture.
import { COUNTRIES, GIFTS, DEFAULT_GIFTS } from '../rules.js';
import { makeRace } from './race.js';

const UP = '../';                                   // the files this game shares with the site it sits in
const TRIAL = false;                                // the page for trying the game out is built with this turned on (build_horses.mjs): a made-up audience, and nothing kept
const $ = id => document.getElementById(id), view = $('view'), ctx = view.getContext('2d');
const START = ['yemen', 'saudi', 'uae', 'kuwait', 'qatar', 'oman', 'bahrain', 'iraq', 'egypt', 'syria', 'palestine', 'jordan', 'lebanon', 'morocco', 'algeria', 'sudan'];
const FW = 384, FH = 256, FRAMES = 60, COLS = 10, STRIDE = 1, GP = 48;     // one picture of the sheet, how many there are and how many in a row, seconds for a stride; the light around the horse reaches this much further on every side
const GW = (FW + 2 * GP) / 2, GH = (FH + 2 * GP) / 2;     // one picture of the sheet of the light around the horse
const MEDALS = [['#ffe14a', '#46400f', '#d8322c', '#8f1713', '#f7b733', '#c9801a'], ['#d4d4d4', '#383838', '#3fa9e8', '#1d5fa8', '#d3d6da', '#8b9098'], ['#c98345', '#38240e', '#46b53c', '#1f7320', '#ee8a50', '#b2562a']];
const medal = (n, [, , band, back, disc, rim]) => `<svg viewBox="0 0 64 64" aria-hidden="true"><g stroke="#0b0906" stroke-width="5" stroke-linejoin="round"><path d="M14 4h36L38 32H26z"/><path d="M4 4h16l20 30-10 8z"/><path d="M60 4H44L24 34l10 8z"/><circle cx="32" cy="45" r="15.5"/></g><path d="M14 4h36L38 32H26z" fill="${back}"/><path d="M4 4h16l20 30-10 8z" fill="${band}"/><path d="M9.5 4h5l20.500 33-3 2.500z" fill="#fff"/><path d="M60 4H44L24 34l10 8z" fill="${band}"/><path d="M54.500 4h-5L29 37l3 2.500z" fill="#fff"/><circle cx="32" cy="45" r="15.5" fill="${disc}"/><circle cx="32" cy="45" r="11.5" fill="none" stroke="${rim}" stroke-width="2"/><text x="32" y="51.5" text-anchor="middle" font-family="Tajawal,sans-serif" font-weight="700" font-size="18" fill="${rim}" stroke="${rim}">${n}</text></svg>`;
const short = n => n > 9999 ? (n / 1000).toFixed(n > 99999 ? 0 : 1) + 'K' : String(n);
const picture = src => new Promise(done => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = src; });
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
function rounded(g, x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }

/* ---------- the lanes ---------- */
// what the picture keeps of each country: how far its horse is shown (it steps up to its points as each support lands, it does
// not jump), where in its stride and in its colours, and which row it runs in (the rows are in order of points)
const lanes = START.map((id, n) => ({ c: COUNTRIES.find(c => c.id === id), gift: GIFTS.find(g => g.id === DEFAULT_GIFTS[id]), n, shown: 0, speed: 0, flying: 0, wins: 0, stride: Math.random(), hue: n * 137.5 % 360, drift: Math.random(), row: n, y: n, tokens: [], queue: [], waiting: 0, turn: 0, next: -9, hit: -9, out: -9, slide: 0, rush: -9 })).filter(l => l.c);
lanes.forEach((l, i) => { l.n = l.row = l.y = i; });
const race = makeRace(lanes);
let clock = 0;
const trial = TRIAL, banners = [];
let turns = 0;
/** The rows, by points: the country with most at the top. Two with the same stay as they were. A country whose great support is still
 *  being run counts as far as the run its horse is on: it rises run by run, as its wins do, not all at once ahead of them. */
function order() { const lap = race.rate.lap, at = l => Math.min(race.pts[l.n], (l.wins + 1) * lap - 1e-6); [...lanes].sort((a, b) => at(b) - at(a) || a.row - b.row).forEach((l, r) => { l.row = r; }); }

/** Everything the stream brings comes through here: a comment, likes, a gift. */
function take(ev) {
  const went = race.take(ev);
  if (went?.points) fly(went, ev);
  return went;
}
/**
 * The support flies along the lane to the horse, and the horse steps forward as each piece lands: a gift as the lane's own
 * picture, one piece for each coin; a comment or likes as the picture of who sent them; the host's own as a microphone.
 */
function fly(went, ev = {}) {
  const l = lanes[went.lane], lap = race.rate.lap, own = !ev.host && went.push && l.gift && l.icon;
  const src = own || ev.host ? null : ev.face || null, tone = [...String(ev.user ?? '')].reduce((k, c) => (k * 31 + c.charCodeAt(0)) % 360, 7);
  const made = share => ({ share, own, src, tone, host: !!ev.host, gift: !!went.push });
  // A comment, or likes: what somebody has just done is seen at once, whatever the lane is still waiting for. It is never kept
  // behind the pieces of a great gift.
  if (!went.push) {
    const n = Math.max(1, Math.min(PER_RUN, Math.ceil(went.points / (lap / PER_RUN))));
    for (let k = 0; k < n; k++) { const q = made(went.points / n); q.at = clock + k * BEAT; l.flying += q.share; if (l.tokens.length >= 14) l.tokens.at(-1).share += q.share; else l.tokens.push(q); }
    return;
  }
  const turn = ++turns;      // the gifts waiting on a lane take turns, a piece each: a small one is not kept waiting behind a great one
  const piece = (share, rest) => {
    if (!rest && l.queue.length >= 4000) l.queue.at(-1).share += share;      // a flood of them: the last carries the rest
    else l.queue[rest ? 'unshift' : 'push']({ ...made(share), rest, turn });
    l.flying += share; l.waiting += share;
  };
  // A gift is one piece for each of its coins, and each that lands pushes the horse on: a run of a hundred points is a hundred points
  // of pieces, one after the other, then the next run has its own, until all that was given has been run. (Where a coin is worth much,
  // PER_RUN pieces at the least for each run.) Beyond what is shown run by run (SEEN runs), the rest is one piece, counted at once.
  let points = went.points; const room = Math.max(0, SEEN * lap - l.waiting);
  if (points > room + lap) { piece(points - room, true); points = room; }
  const n = Math.min(600, Math.max(went.push ? Math.round(points / race.rate.coin) : 1, Math.ceil(points / (lap / PER_RUN)), 1));
  if (points > 0) for (let k = 0; k < n; k++) piece(points / n);
}
/** The host's own support, from the control page: it moves the horse as a gift does, and flies as a microphone, never as a viewer's gift. */
function host(lane, points) { if (!lanes[lane] || !(points > 0)) return false; race.pts[lane] += points; fly({ lane, points, push: true }, { host: true }); return true; }
/** The points as they were kept, shown at once: nothing flies and nobody is announced. */
function show(kept) { race.load(kept); still(); lanes.forEach(l => { l.y = l.row; }); }
/** Every horse where its points are, at once: nothing on its way, nobody announced. */
function still() {
  lanes.forEach(rest); banners.length = 0; order(); medals();
}
const rest = l => { l.shown = race.pts[l.n]; l.speed = 0; l.wins = race.wins(l.n); l.flying = l.waiting = 0; l.tokens.length = l.queue.length = 0; l.out = -9; };
/** The host's word that a run is so many points from now on: the runs finished stay, and every horse stays where it is on the way. */
function relap(to) {
  const from = race.rate.lap; race.relap(to); to = race.rate.lap; if (to === from) return;
  // a horse still running its support keeps the runs it has shown and its place on the way, and runs on; what was in the air has landed
  lanes.forEach(l => { l.shown = Math.min(race.pts[l.n], Math.floor(l.shown / from) * to + Math.min(to * .999999, l.shown % from / from * to)); l.wins = Math.floor(l.shown / to); l.flying = l.waiting = 0; l.tokens.length = l.queue.length = 0; });
  order(); medals();
}
/** The host begins the race again: every country from nothing. */
function zero() { race.zero(); still(); }
/** The countries of the lanes as the host left them, at the start, before anything is drawn. Each has the gift it has by habit, unless a lane above has it. */
function seat(cs) {
  if (cs.length !== lanes.length || cs.some(c => !c) || new Set(cs).size !== cs.length) return false;
  race.seat(cs);
  lanes.forEach((l, i) => { const g = GIFTS.find(g => g.id === DEFAULT_GIFTS[l.c.id]); l.gift = g && !lanes.slice(0, i).some(x => x.gift === g) ? g : undefined; });
  return true;
}
/** Another country in a lane while the race runs: its flag, its name on the ground, its own gift (`gift`, or the one it has by habit, unless another lane has it). */
async function setCountry(l, c, gift) {
  if (!race.swap(l.n, c)) return false;
  const g = gift === undefined ? GIFTS.find(g => g.id === DEFAULT_GIFTS[c.id]) : gift;
  l.flag = l.flagPic = null; rest(l); for (let k = banners.length; k--;) if (banners[k].l === l) banners.splice(k, 1);      // this lane alone: the others run on as they were
  order(); medals(); if (W) dress();      // its name on the ground at once; the flag as soon as it has come
  const flag = await picture(`${UP}assets/flag_${c.id}.png`);
  if (l.c !== c) return true;                     // changed again meanwhile
  l.flag = flag; await setGift(l, g && !lanes.some(x => x !== l && x.gift === g) ? g : undefined);
  if (l.c === c && W) dress();
  return true;
}
/** A lane's own gift, or none: its picture stands at the start of the lane and flies from there. */
async function setGift(l, gift) {
  l.gift = gift; const icon = await iconOf(gift);
  if (l.gift === gift) { l.icon = icon; l.tokenPic = icon && G.tok ? token(icon, 0, G.tok, true) : null; }
}
/** The picture of a gift: one of the game's own, or one the stream showed, which is not waited for long. */
const iconOf = gift => !gift?.img ? null : /^https?:/.test(gift.img) ? Promise.race([picture(gift.img), new Promise(r => setTimeout(r, 4000, null))]) : picture(UP + gift.img);
function medals() {
  const best = lanes.filter(l => l.wins > 0).sort((a, b) => b.wins - a.wins || race.pts[b.n] - race.pts[a.n]);
  $('medals').replaceChildren(...MEDALS.map((m, n) => {
    const l = best[n], box = document.createElement('div'); box.innerHTML = medal(n + 1, m); box.style.cssText = `--edge:${m[0]};--fill:${m[1]}`;
    if (l) { const f = new Image(); f.src = `${UP}assets/flag_${l.c.id}.png`; f.alt = l.c.name; const b = document.createElement('b'); b.textContent = short(l.wins); b.className = l.wins > 999 ? 'long' : ''; box.append(f, b); }
    return box;
  }));
}

/* ---------- the picture ---------- */
let W = 0, H = 0, G = {}, white, glow, rim, cut = {}, ready = false;
const tint = sheet(1, 1), tc = tint.getContext('2d'), faces = new Map(), tokenPics = new Map();
/** The screen this page is on: how tall it is, and how much of it stands above a page. In a window of a computer the picture is all there is. */
function device(h = 0) {
  const android = /Android/.test(navigator.userAgent), ios = /iPhone|iPod/.test(navigator.userAgent), phone = window === window.top && innerWidth <= 760 && (android || ios);
  const tall = phone ? Math.max(screen.height, screen.width, h) : h;
  return { ios: phone && ios, tall, bar: !phone || document.fullscreenElement ? 0 : android ? 80 : tall < 800 ? 20 : [812, 844, 896, 926].includes(tall) ? 47 : 60 };
}
/**
 * An iPhone that comes back to this page from TikTok may tell it that it is taller than what can be seen of it (34 px on the host's,
 * measured on a picture of the stream): the whole board went down, and the last lane off the screen. A page begins under the clock
 * and can be seen to the bottom of the screen and no further: the picture is never let be taller than that.
 */
function seen() {
  const { ios, tall, bar } = device(), most = ios && innerWidth < innerHeight ? tall - bar + 'px' : '', root = document.documentElement.style;
  if (root.getPropertyValue('--seen') !== most) most ? root.setProperty('--seen', most) : root.removeProperty('--seen');
}
/**
 * What viewers see is this picture under TikTok's own buttons: two rows of them on top, and the line they write in at the bottom. So the
 * ground fills the whole picture, but the medals stand below those rows and the last lane above that line. Answers how much is kept
 * free at the top and at the bottom, in widths of the picture. A picture of 9 by 16 (a streaming program) sits between the clock
 * and the line, as the one on the recording does: its board begins .156 down and ends at the very bottom. A whole phone is taller and goes under both:
 * the rows end .205 down on a viewer's Android, as in the picture of the host's own stream, and the medals stand against them (on an iPhone they
 * end .274 down: the small words at their two ends lie over the first and the last medal); the line begins .18 up, and a lane's height is left empty above it. What a browser keeps of the screen for itself, above the page and below it, is free already.
 */
function edges(w, h) {
  if (trial) return [0, 0];
  const { tall, bar } = device(h), above = Math.min(tall - h, bar), below = tall - h - above;      // what stands above the page: an iPhone's clock; an Android's clock and the address
  const s = Math.max(0, Math.min(1, (tall / w - 16 / 9) / (2.16 - 16 / 9)));
  return [Math.max(0, .156 + .045 * s - above / w), Math.max(0, .285 * s - below / w)];
}
function size() {
  seen(); const box = $('stage').getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 3);
  if (!box.width || !box.height) return false;
  const w = Math.max(270, Math.min(1080, Math.round(box.width * dpr))), h = Math.round(w * box.height / box.width);
  if (w === W && h === H) return true;
  W = view.width = w; H = view.height = h;
  const [up, low] = edges(box.width, box.height), high = Math.round(up * W); $('stage').style.setProperty('--up', high / W * 100 + 'cqw');
  const top = high + Math.round(.115 * W), foot = trial ? Math.round(.04 * W) : Math.round(low * W), lane = (H - top - foot) / lanes.length, strip = Math.round(.032 * W);
  const dw = Math.round(Math.min(lane * 1.42, .21 * W)), dh = Math.round(dw * FH / FW), pad = dw * 40 / FW, nose = dw * 52 / FW;      // how much of its picture is empty behind the tail, and before the nose
  // the start of a lane, measured on the recording against the height of its lanes: the lane's gift at the very left, half a lane
  // high; a little further the flag; and the horse's tail a lane and a third from the edge. `behind`: between the flag and the tail it follows
  const u = dw / 1.42, fw = Math.round(.43 * u), fh = Math.round(fw * .72), icon = Math.round(.5 * u), left = .045 * u, behind = .19 * u;
  G = { top, foot, up: high, lane, strip, dw, dh, pad, fw, fh, icon, left, behind, tok: Math.round(Math.min(lane * .62, .06 * W)), from: 1.34 * u + dw / 2 - pad, to: W - strip - dw / 2 + nose };
  G.gp = Math.round(dw * GP / FW); tint.width = dw + 2 * G.gp; tint.height = dh + 2 * G.gp;
  fitSheets(); dress();
  return true;
}
/** The three sheets made once at the size of this screen, so that a picture of the horse is laid as it is, not shrunk sixty times a second: sharper, and far less work. */
function fitSheets() {
  for (const k in cut) cut[k].width = cut[k].height = 0;      // what the last size took is given back at once
  cut = {}; if (!white || !glow || !rim) return;
  const { dw, dh, gp } = G, rows = Math.ceil(FRAMES / COLS);
  const fit = (img, sw, sh, w, h) => {
    const c = sheet(COLS * w, rows * h), g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    for (let f = 0; f < FRAMES; f++) g.drawImage(img, (f % COLS) * sw, Math.floor(f / COLS) * sh, sw, sh, (f % COLS) * w, Math.floor(f / COLS) * h, w, h);
    return c;
  };
  cut = { white: fit(white, FW, FH, dw, dh), rim: fit(rim, FW, FH, dw, dh), glow: fit(glow, GW, GH, dw + 2 * gp, dh + 2 * gp) };
}
/** What does not change from one moment to the next is drawn once, at the size of this screen: the ground, the line, the flags, the names. */
function dress() {
  const { top, foot, up, lane, strip, fw, fh, tok } = G, n = lanes.length, px1 = Math.max(1, Math.round(W / 540)), row = i => Math.round(top + i * lane);
  const back = G.back = sheet(W, H), b = back.getContext('2d');
  b.fillStyle = '#0b0b0b'; b.fillRect(0, 0, W, H);
  for (let i = 0; i < n; i++) {
    const y = row(i), h = row(i + 1) - y, g = b.createLinearGradient(0, y, 0, y + h), [hi, lo] = i % 2 ? ['#34762f', '#2c6829'] : ['#4a9440', '#3f8637'];
    g.addColorStop(0, hi); g.addColorStop(1, lo); b.fillStyle = g; b.fillRect(0, y, W, h);
    b.fillStyle = '#0000002e'; b.fillRect(0, y + h - 1, W, 1);
  }
  if (!trial) for (const [y, h] of [[0, up], [H - foot, foot]]) { b.fillStyle = '#255a22'; b.fillRect(0, y, W, h); }      // the ground goes on to the edges of the screen, under TikTok's buttons
  const sq = strip / 2;                            // the line
  b.fillStyle = '#0b0b0b'; b.fillRect(W - strip - px1, top, px1, H - top - (trial ? foot : 0));
  const end = trial ? H - foot : H;
  for (let y = top, k = 0; y < end - 1; y += sq, k++) for (let c = 0; c < 2; c++) { b.fillStyle = (k + c) % 2 ? '#141414' : '#f3dc8c'; b.fillRect(Math.round(W - strip + c * sq), Math.round(y), Math.ceil(sq), Math.min(Math.ceil(sq) + 1, end - Math.round(y))); }
  // the marks between the lanes: they run back under the horses, so they are a strip wider than the screen by one step of theirs
  const span = G.span = Math.round(W / 3), marks = G.marks = sheet(W + span, H - foot), m = marks.getContext('2d'), dash = Math.round(.12 * W), thick = Math.max(2, Math.round(lane * .035));
  m.fillStyle = '#ffffff2e';
  for (let i = 0; i < n; i++) for (let k = -1; k < 5; k++) m.fillRect(Math.round(k * span + (i * .37 % 1) * span), row(i + 1) - thick - 1, dash, thick);
  // the light that sweeps a lane when its horse is hit, and the gold under its feet
  const shine = G.shine = sheet(W * .5, 4), s = shine.getContext('2d'), sg = s.createLinearGradient(0, 0, shine.width, 0);
  for (const [at, a] of [[0, 0], [.12, .16], [.2, 0], [.42, 0], [.55, .2], [.66, 0], [.8, 0], [.9, .13], [1, 0]]) sg.addColorStop(at, `rgba(255,255,255,${a})`);
  s.fillStyle = sg; s.fillRect(0, 0, shine.width, 4);
  const puff = G.puff = sheet(lane, lane), pc = puff.getContext('2d'), pg = pc.createRadialGradient(lane / 2, lane / 2, 0, lane / 2, lane / 2, lane / 2);
  pg.addColorStop(0, '#fff6a8'); pg.addColorStop(.3, '#ffd21fe6'); pg.addColorStop(.65, '#ffae0066'); pg.addColorStop(1, '#ff990000'); pc.fillStyle = pg; pc.fillRect(0, 0, lane, lane);
  tokenPics.clear();
  for (const l of lanes) {
    if (l.flag) {                                   // a small flag with round corners, leaning a little
      const a = -.12, bw = fw + 2 * px1, bh = fh + 2 * px1, c = l.flagPic = sheet(bw + bh * .16 + 4, bh + bw * .14 + 4), g = c.getContext('2d'), r = fw * .14;
      g.translate(c.width / 2, c.height / 2); g.rotate(a);
      g.fillStyle = '#10141099'; rounded(g, -bw / 2, -bh / 2 + px1, bw, bh, r + px1); g.fill();
      g.fillStyle = '#fffffff2'; rounded(g, -bw / 2, -bh / 2, bw, bh, r + px1); g.fill();
      g.save(); rounded(g, -fw / 2, -fh / 2, fw, fh, r); g.clip(); g.drawImage(l.flag, -fw / 2, -fh / 2, fw, fh); g.restore();
    }
    const px = Math.round(lane * .6), font = `${px}px Lalezar, Tajawal, sans-serif`, meter = sheet(1, 1).getContext('2d'); meter.font = font;
    const c = l.word = sheet(meter.measureText(l.c.name).width + px * .8, px * 1.5), g = c.getContext('2d');
    g.setTransform(1, 0, -.2, 1, px * .3, 0);       // leaning, as painted on the ground
    g.font = font; g.textBaseline = 'middle'; g.direction = 'rtl'; g.textAlign = 'center'; g.fillStyle = '#ffffff30'; g.fillText(l.c.name, c.width / 2 - px * .15, c.height * .54);
    l.tokenPic = l.icon ? token(l.icon, 0, tok, true) : null;
  }
}
/** A piece of support as it flies: a picture in a ring of light. The gift's own picture, or the face of who sent it; where there is none, a plain figure on a colour of their own. */
function token(img, tone, d, whole) {
  const c = sheet(d, d), g = c.getContext('2d'), r = d / 2, ring = Math.max(1.5, d * .06);
  g.fillStyle = '#ffffff40'; g.beginPath(); g.arc(r, r, r, 0, 7); g.fill();
  g.strokeStyle = '#ffffffd9'; g.lineWidth = ring; g.beginPath(); g.arc(r, r, r - ring / 2, 0, 7); g.stroke();
  g.save(); g.beginPath(); g.arc(r, r, r - ring * 1.6, 0, 7); g.clip();
  if (img && whole) { const s = d * .68; g.drawImage(img, r - s / 2, r - s / 2, s, s); }
  else if (img) { const s = Math.min(img.naturalWidth, img.naturalHeight); g.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, d, d); }
  else { g.fillStyle = `hsl(${tone},62%,46%)`; g.fillRect(0, 0, d, d); g.fillStyle = '#ffffffe6'; g.beginPath(); g.arc(r, d * .4, d * .17, 0, 7); g.fill(); g.beginPath(); g.ellipse(r, d * .98, d * .32, d * .36, 0, 0, 7); g.fill(); }
  g.restore();
  return c;
}
/** The host's own piece: a microphone, so nobody takes it for a viewer's gift. */
function mic(d) {
  const c = sheet(d, d), g = c.getContext('2d'), r = d / 2, ring = Math.max(1.5, d * .06), s = d / 24;
  g.fillStyle = '#1d2b22e6'; g.beginPath(); g.arc(r, r, r, 0, 7); g.fill();
  g.strokeStyle = '#ffffffd9'; g.lineWidth = ring; g.beginPath(); g.arc(r, r, r - ring / 2, 0, 7); g.stroke();
  g.translate(d * .19, d * .19); g.scale(s * .62, s * .62);
  g.fillStyle = '#fff'; g.fill(new Path2D('M12 2.5a3.7 3.7 0 0 0-3.7 3.7v5.4a3.7 3.7 0 0 0 7.4 0V6.2A3.7 3.7 0 0 0 12 2.5z'));
  g.strokeStyle = '#fff'; g.lineWidth = 1.9; g.lineCap = 'round'; g.stroke(new Path2D('M5.3 11.5a6.7 6.7 0 0 0 13.4 0M12 18.2v3.3'));
  return c;
}
function tokenOf(l, q) {
  if (q.own && l.tokenPic) return l.tokenPic;
  if (q.host) { let pic = tokenPics.get('host'); if (!pic) { pic = mic(G.tok); tokenPics.set('host', pic); } return pic; }
  const key = q.src && faces.get(q.src) ? q.src : 'tone' + q.tone;
  let pic = tokenPics.get(key);
  if (!pic) { pic = token(q.src ? faces.get(q.src) : null, q.tone, G.tok, false); tokenPics.set(key, pic); if (tokenPics.size > 120) tokenPics.delete(tokenPics.keys().next().value); }
  return pic;
}
/** One picture of a sheet of light (the c-th of its r-th row, w by h), in one colour (or a run of colours), laid on the picture. */
function light(img, c, r, colour, x, y, w, h) {
  tc.globalCompositeOperation = 'source-over'; tc.clearRect(0, 0, w, h); tc.drawImage(img, c * w, r * h, w, h, 0, 0, w, h);
  tc.globalCompositeOperation = 'source-in'; tc.fillStyle = colour; tc.fillRect(0, 0, w, h);
  ctx.drawImage(tint, 0, 0, w, h, x, y, w, h);
}
/** The horse: a soft cloud of light around it in the colour it has just left; itself white where the light falls on it; and in its shade the colour of the moment, which lower down turns into the colour it has just left, darker: that is what shows its shape. A little of the colour also lies on its tail, mane, muzzle and legs. hot: 1 when it is struck white, 0 in its colours. */
function horse(l, cx, cy, f, hot) {
  const { dw, dh, gp } = G, c = f % COLS, r = Math.floor(f / COLS), x = Math.round(cx - dw / 2), y = Math.round(cy - dh / 2), h = l.hue;
  light(cut.glow, c, r, `hsl(${(h + 315) % 360},100%,${66 + 34 * hot}%)`, x - gp, y - gp, dw + 2 * gp, dh + 2 * gp);
  ctx.drawImage(cut.white, c * dw, r * dh, dw, dh, x, y, dw, dh);
  const shade = tc.createLinearGradient(0, dh * .37, 0, dh * .755);
  shade.addColorStop(0, `hsl(${h},100%,${64 + 36 * hot}%)`); shade.addColorStop(1, `hsl(${(h + 315) % 360},100%,${52 + 48 * hot}%)`);
  light(cut.rim, c, r, shade, x, y, dw, dh);
}
/** The strip that says who has just won a run: the flag, the name, a crown, one more. */
function banner(q, t) {
  const age = t - q.at, a = Math.min(1, age / .12, (BANNER - age) / .25);
  if (a <= 0) return;
  const { top, lane } = G, h = Math.round(lane * .74), px = Math.round(h * .5), cy = top + lane / 2;
  ctx.font = `700 ${px}px Tajawal, "Segoe UI", sans-serif`; ctx.direction = 'rtl'; ctx.textBaseline = 'middle';
  const name = q.l.c.name, nw = ctx.measureText(name).width, plus = '+1', pw = ctx.measureText(plus).width, cr = px * 1.05, gap = px * .35, w = h + gap + nw + gap + cr + gap * .6 + pw + h * .45, x = Math.round((W - w) / 2), y = Math.round(cy - h / 2);
  ctx.globalAlpha = a;
  ctx.shadowColor = '#d6f03c'; ctx.shadowBlur = h * .3; ctx.fillStyle = '#0d3a1b'; rounded(ctx, x, y, w, h, h / 2); ctx.fill(); ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#d6f03ccc'; ctx.lineWidth = Math.max(1.5, h * .05); ctx.stroke();
  // from the right, as Arabic reads: the flag in a round, the name, the crown, one more
  let at = x + w - h / 2;
  if (q.l.flag) { const r = h / 2 - h * .08; ctx.save(); ctx.beginPath(); ctx.arc(at, cy, r, 0, 7); ctx.clip(); ctx.drawImage(q.l.flag, at - r * 4 / 3, cy - r, r * 8 / 3, r * 2); ctx.restore(); ctx.strokeStyle = '#ffffffcc'; ctx.lineWidth = Math.max(1, h * .04); ctx.beginPath(); ctx.arc(at, cy, r, 0, 7); ctx.stroke(); }
  at -= h / 2 + gap;
  ctx.fillStyle = '#fff'; ctx.textAlign = 'right'; ctx.fillText(name, at, cy + px * .08); at -= nw + gap;
  const cx = at - cr / 2, cw = cr * .9, ch = cr * .62, cyy = cy + ch * .42;          // the crown
  ctx.fillStyle = '#ffcf33'; ctx.beginPath(); ctx.moveTo(cx - cw / 2, cyy); ctx.lineTo(cx - cw / 2, cyy - ch * .8); ctx.lineTo(cx - cw / 4, cyy - ch * .42); ctx.lineTo(cx, cyy - ch); ctx.lineTo(cx + cw / 4, cyy - ch * .42); ctx.lineTo(cx + cw / 2, cyy - ch * .8); ctx.lineTo(cx + cw / 2, cyy); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c98a00'; ctx.fillRect(cx - cw / 2, cyy - ch * .16, cw, ch * .16);
  at -= cr + gap * .6;
  ctx.fillStyle = '#fff'; ctx.direction = 'ltr'; ctx.fillText(plus, at, cy + px * .08);
  ctx.globalAlpha = 1;
}
// A lane is run, never jumped, and its support flies to the horse for as long as it runs. The pieces leave one on each beat, a coin
// a piece, so a run lasts as long as the coins it takes: at the most RUN runs a second. Only when more is waiting than that pace clears
// in CLEAR seconds do pieces go together and the horse make haste, RUSH runs a second at the very most; and of a support greater still
// the last SEEN runs are shown, the rest counted at once. PER_RUN: the least pieces of a support for each run it is worth.
const RUN = .5, RUSH = 3, CLEAR = 20, SEEN = 30, PER_RUN = 6, BEAT = .085;
const BANNER = 1.5, GROUND = .5, HUES = 144, SLIDE = .3, GLIDE = 5, EASE = 3;      // seconds a winner's strip stays; how fast the ground runs back, in screens a second; degrees of colour a second; seconds for a horse to come back from the line; how briskly it takes up the points it is given, and the least it moves at while it has any to take up (points a second: too slow to be seen as a start or a stop, and it keeps the last of the way to the line short)
let last = 0, cost = 0;
function draw(now) {
  requestAnimationFrame(draw);
  const t = clock = now / 1000, dt = Math.min(.1, Math.max(0, t - last)), began = performance.now(); last = t;
  if (!ready || !size()) return;
  const { top, lane, strip, dw, pad, fw, icon, left, behind, tok, from, to, span } = G, LAP = race.rate.lap;
  let changed = false;
  ctx.drawImage(G.back, 0, 0);
  const run = t * GROUND * W;                       // how far the ground has run back
  ctx.drawImage(G.marks, -Math.round(run % span), 0);

  for (const l of lanes) {
    l.y += (l.row - l.y) * Math.min(1, dt * 11); if (Math.abs(l.row - l.y) < .002) l.y = l.row;      // a lane that has changed rows slides to its new one
    const y0 = top + l.y * lane, yc = y0 + lane / 2, i = l.n, w = l.word;
    if (w) { const way = W + w.width; ctx.drawImage(w, Math.round(W - (run + l.drift * way) % way), Math.round(y0 + (lane - w.height) / 2)); }
    const since = t - l.hit, lit = Math.max(0, 1 - since / .55);
    if (lit > 0) { ctx.globalAlpha = lit; ctx.drawImage(G.shine, Math.round(W - (t * 1.1 * W) % (W * 1.5)), Math.round(y0), G.shine.width, Math.round(lane)); ctx.globalAlpha = 1; }
    if (l.icon) ctx.drawImage(l.icon, Math.round(left), Math.round(yc - icon / 2), icon, icon);

    // it glides up to the points that have landed: it gathers speed and eases off, and support that keeps coming keeps it going, with no jerk between
    // A great support is many runs: each is run to the line, then the horse comes back to the start and sets off again with what is left.
    const landed = race.pts[i] - l.flying, gap = landed - l.shown, todo = race.pts[i] - l.shown;
    const need = todo / CLEAR, pace = Math.min(RUSH * LAP, Math.max(RUN * LAP, need)), rate = pace / LAP;      // points a second that would clear what waits in time; the pace the horse may run at
    // the next piece leaves on the beat, unless the horse is still a second's run behind those that have left: so they fly for as long
    // as it runs, run after run, and it is never left to run a long way alone
    if (l.queue.length && t >= l.next && !(t - l.out < l.slide) && (l.queue[0].rest || todo - l.waiting <= pace)) {
      let k = l.queue[0].rest ? 0 : Math.max(0, l.queue.findIndex(q => q.turn > l.turn));      // the next gift's turn; after the last, the first again
      const q = l.queue.splice(k, 1)[0], want = Math.min(pace, need) * BEAT; l.waiting -= q.share; l.turn = q.turn;
      while (!q.rest && l.queue.length && q.share + l.queue[k %= l.queue.length].share / 2 <= want) { const x = l.queue.splice(k, 1)[0]; q.share += x.share; l.waiting -= x.share; }      // a long wait ahead: pieces go together
      q.at = l.next > t - .1 ? l.next : t;      // on its own beat, not on that of the pictures drawn
      if (l.tokens.length >= 14) l.tokens[l.tokens.length - 1].share += q.share; else l.tokens.push(q);
      l.next = q.at + (q.rest ? BEAT : Math.max(BEAT, q.share / pace));
      if (!l.queue.length) l.waiting = 0;
    }
    if (t - l.out < l.slide) { /* on its way back from the line: what is left of its support waits at the start */ }
    else if (gap > 0) {
      l.speed = Math.min(pace * 1.25, Math.max(EASE * LAP / 100, l.speed + (GLIDE * GLIDE * gap - 2 * GLIDE * l.speed) * dt));      // a little faster than its support comes, to make up what it stood still for at the line
      l.shown = Math.min(landed, (Math.floor(l.shown / LAP) + 1) * LAP, l.shown + l.speed * dt);      // never past the line in one step
    } else l.speed = 0;
    let laps = Math.floor(l.shown / LAP);
    if (laps > l.wins) {
      const more = Math.min(Math.floor((landed - l.shown) / LAP), Math.floor((race.pts[i] - l.shown) / LAP) - SEEN); if (more > 0) { l.shown += more * LAP; laps += more; }
      l.wins = laps; l.out = t; l.slide = Math.max(.1, SLIDE * RUN / rate);
      if (!banners.some(q => q.l === l)) banners.push({ l, at: Math.max(t, (banners.at(-1)?.at ?? -9) + BANNER) });      // one strip for a lane at a time while it wins run after run: never a row of them waiting
      order(); changed = true;
    }
    l.stride += dt / STRIDE; l.hue = (l.hue + dt * HUES) % 360;
    const f = Math.floor(l.stride % 1 * FRAMES), p = l.shown / LAP - laps, back = t - l.out, u = Math.min(1, back / l.slide);
    const cx = from + p * (to - from) + (back < l.slide ? (to - from) * (1 - p) * (1 - u) ** 3 : 0), cy = yc - lane * .03;      // over the line, and straight back to the start
    if (todo > LAP) l.rush = t;
    const hot = Math.max(since < .32 ? 1 : 1 - (since - .32) / .4, back < .9 ? 1 : 1 - (back - .9) / .4, 1 - (t - l.rush) / .4, 0);      // white while its support lands, at the line, and all through a support of many runs      // white while support keeps landing, then back into its colours without a flicker
    const tail = cx - dw / 2 + pad - behind, fp = l.flagPic;
    if (since < .4) { const k = 1 - since / .4, s = lane * (.55 + .5 * (1 - k)); ctx.globalAlpha = k; ctx.drawImage(G.puff, Math.round(cx - s / 2), Math.round(yc + lane * .3 - s / 2), Math.round(s), Math.round(s)); ctx.globalAlpha = 1; }
    if (fp) ctx.drawImage(fp, Math.round(tail - fw + (fw - fp.width) / 2), Math.round(yc - lane * .1 - fp.height / 2));
    horse(l, cx, cy, f, hot);
    // the support on its way: from the lane's gift to the horse
    const x0 = left + icon / 2, x1 = cx - dw * .12;
    for (let k = 0; k < l.tokens.length; k++) {
      const q = l.tokens[k], age = t - q.at; if (age < 0) continue;
      const time = Math.max(.14, (x1 - x0) / (1.35 * W)), v = Math.min(1, age / time);
      if (v >= 1) { l.flying = Math.max(0, l.flying - q.share); l.hit = t; if (q.gift) pop(); l.tokens.splice(k--, 1); if (!l.tokens.length && !l.queue.length) l.flying = 0; continue; }
      ctx.drawImage(tokenOf(l, q), Math.round(x0 + (x1 - x0) * (1 - (1 - v) ** 1.6) - tok / 2), Math.round(yc - tok / 2));
    }
  }
  while (banners.length && t - banners[0].at > BANNER) banners.shift();
  if (banners.length) banner(banners[0], t);
  if (changed) medals();
  cost += (performance.now() - began - cost) * .05;
}

/* ---------- a made-up audience, for looking at the game with no stream: always said on the picture ---------- */
let quiet = false;                                  // a check of the game stops the made-up audience to count for itself
function pretend() {
  if (!trial || quiet || document.hidden) return;
  const i = Math.floor(Math.random() ** 1.6 * lanes.length), l = lanes[(i * 7 + 3) % lanes.length], k = Math.floor(Math.random() * 6), who = { user: `made-up-${l.c.id}-${k}`, name: 'مشاهد' }, r = Math.random();
  take({ ...who, type: 'comment', text: l.c.name });
  if (r < .5) take({ ...who, type: 'like', count: 10 + Math.floor(Math.random() * 50) });
  else if (r < .68) take({ ...who, type: 'gift', coins: [1, 1, 1, 5, 5, 10, 30][Math.floor(Math.random() * 7)], id: l.gift?.id, gift: l.gift?.name });
}
// in the trial, a touch on a lane is a supporter of its country
view.addEventListener('pointerdown', e => {
  if (!trial || !G.lane) return;
  const box = view.getBoundingClientRect(), row = Math.floor(((e.clientY - box.top) / box.height * H - G.top) / G.lane), l = lanes.find(l => l.row === row);
  if (l) { take({ type: 'comment', user: 'made-up-you', name: 'أنت', text: l.c.name }); take({ type: 'gift', user: 'made-up-you', name: 'أنت', coins: 8, id: l.gift?.id, gift: l.gift?.name }); }
});

/* ---------- the sound ---------- */
// One sound: the pop of a gift's bubble as it lands on its horse, a click that falls at once into a low thud, over in less than a
// tenth of a second. It is made here, not played from a file. A page may make no sound before it has been touched: the first
// touch wakes it.
let audio = null, loud = null, popSound = null, popped = 0, popLevel = 1, askedAt = -9;
function wake() {
  try {
    if (!audio) {
      audio = new (window.AudioContext ?? window.webkitAudioContext)();
      if (navigator.audioSession) navigator.audioSession.type = 'playback';      // or the silent switch of an iPhone mutes the page
      const rate = audio.sampleRate, n = Math.ceil(rate * .09), d = (popSound = audio.createBuffer(1, n, rate)).getChannelData(0), TAU = 2 * Math.PI;
      for (let i = 0; i < n; i++) {
        const u = i / rate, click = .915 * Math.sin(TAU * 871 * u + .717) * Math.exp(-u / .00255), thud = .42 * Math.sin(.134 + TAU * (20.6 * u + 6.44 * (1 - Math.exp(-u / .0503)))) * Math.exp(-u / .023);
        d[i] = (click + thud) * (1 - Math.exp(-u / .000083)) * Math.min(1, (n - i) / (rate * .008));
      }
      loud = audio.createGain(); loud.gain.value = .9 * popLevel; loud.connect(audio.destination);
      audio.onstatechange = heard;
    }
    if (audio.state !== 'running') audio.resume().then(heard, () => {});      // an iPhone also stops the sound when another program comes up
  } catch { audio = null; }
  heard();
  try { game.onwake?.(audio); } catch (e) { console.error(e); }      // the host's songs wait for the same touch (music.js)
}
/** How loud the pop is, from nothing to one: the host's word, from the control page. */
function popLoud(v) { popLevel = Math.max(0, Math.min(1, +v || 0)); if (loud) loud.gain.value = .9 * popLevel; }
/** The laptop's page reads here whether the sound is held back, and asks for one touch if it is. */
function heard() { const s = $('sound'), r = $('ready'); if (s) s.checked = true; if (r) r.textContent = audio?.state === 'running' ? '✓ الصوت يعمل' : '✗ الصوت متوقف'; }
function pop() {
  if (audio && audio.state !== 'running' && clock - askedAt > 3) { askedAt = clock; audio.resume().then(heard, () => {}); }      // held back by the phone (a call, another program): it comes back as soon as it may
  if (audio?.state !== 'running' || !popLevel || clock - popped < .03) return;      // two at the very same moment would only be one, too loud
  popped = clock; const s = audio.createBufferSource(); s.buffer = popSound; s.connect(loud); s.start();
}
for (const t of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, wake);
/* ---------- the screen ---------- */
// A stream must not end because the device dimmed its screen: the page asks for it to stay on, at every touch, whenever the page
// comes back, and now and then, since a call or another program can take it away without a word.
// Only where it cannot be asked (an older iPhone), or the device refuses even after a touch, a black, silent film plays out of sight
// and holds the screen instead. On an iPhone the film gives way to the host's songs: two players do not sound together there, and
// the film would stop the song.
const iPhone = /iPhone|iPad|iPod/.test(navigator.userAgent) || /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
let lock = null, asking = false, film = null, refused = !navigator.wakeLock, touched = false;
const held = () => !!lock && !lock.released, holds = () => held() || !!film && !film.paused;
function awake() {
  if (document.hidden) return;
  if (navigator.wakeLock && !asking && !held()) {
    asking = true;
    navigator.wakeLock.request('screen').then(l => { lock = l; refused = false; }, () => { if (touched) refused = true; }).then(() => { asking = false; reel(); });
  }
  reel();
}
function reel() {
  if (refused && !held() && !(iPhone && game.singing?.())) {
    if (!film) {
      film = Object.assign(document.createElement('video'), { id: 'film', src: `${UP}assets/awake.mp4`, playsInline: true });
      film.setAttribute('playsinline', '');
      film.addEventListener('timeupdate', () => { if (film.currentTime > 18) film.currentTime = 0; });      // `loop` would let the screen sleep
      film.addEventListener('ended', () => { film.currentTime = 0; film.play().catch(() => {}); });
      document.body.append(film);
    }
    if (film.paused) film.play().catch(() => {});
  } else if (film && !film.paused) film.pause();
  tellAwake();
}
function tellAwake() { const n = $('awakeNote'); if (n) { n.textContent = holds() ? '✓ الشاشة ما تنام والسباق مفتوح' : '✗ الشاشة قد تنام: المس الشاشة مرة'; n.className = holds() ? 'small ok' : 'small warn'; } }
for (const t of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, () => { touched = true; awake(); });
document.addEventListener('visibilitychange', awake);
// Starting a broadcast or a call can take the sound away without a word: it says it runs, and its clock stands still. Then it is
// stopped and begun again; and a sound that is held back is asked for again. As in the race of aircraft.
let clockWas = -1, stood = 0;
setInterval(() => {
  awake();
  if (document.hidden || !audio) return;
  if (audio.state !== 'running') { audio.resume().then(heard, () => {}); return; }
  stood = audio.currentTime === clockWas ? stood + 1 : 0; clockWas = audio.currentTime;
  if (stood === 2) { stood = 0; audio.suspend().then(() => audio.resume()).then(heard, () => {}); }
}, 2500);
setTimeout(awake, 0);
setTimeout(wake, 0);      // a streaming program lets a page sound with no touch: there the sound is on from the start. Elsewhere it waits for the first touch, as before
document.addEventListener('visibilitychange', () => { if (!document.hidden && audio && audio.state !== 'running') audio.resume().catch(() => {}); });

/* ---------- start ---------- */
$('try').hidden = !trial;
if (trial) lanes.forEach((l, i) => { race.pts[i] = Math.floor(Math.random() ** 2 * 420); });
lanes.forEach((l, i) => { l.shown = race.pts[i]; l.wins = race.wins(i); });
order(); lanes.forEach(l => { l.y = l.row; });
medals();
if (trial) setInterval(pretend, 320);
requestAnimationFrame(draw);
const game = { take, fly, host, show, setGift, relap, zero, seat, setCountry, popLoud, pop, onwake: null, singing: null, get awake() { return holds(); }, get audio() { return audio; }, lanes, race, order, get cost() { return cost; }, get place() { return { top: G.top, foot: G.foot, lane: G.lane }; }, get trial() { return trial; }, set quiet(on) { quiet = !!on; } };
const sheets = Promise.all(['horse60.webp', 'horse60_glow.webp', 'horse60_rim.webp'].map(picture));
// on its own address the game is linked to the host's stream and to the control page (air.js); the page for trying it out has neither
if (!trial) await import('./air.js').then(m => m.begin(game)).catch(e => console.error(e));
await Promise.all(lanes.map(async l => { const g = l.gift, [flag, icon] = await Promise.all([picture(`${UP}assets/flag_${l.c.id}.png`), iconOf(g)]); l.flag = flag; if (l.gift === g) l.icon = icon; }));
await Promise.race([document.fonts?.load('40px Lalezar', 'اليمن') ?? 0, new Promise(r => setTimeout(r, 2500))]).catch(() => {});
[white, glow, rim] = await sheets;
W = 0; ready = !!(white && glow && rim);
window.game = game;
if ($('wait')) $('wait').hidden = ready;
