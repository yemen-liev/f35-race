// The picture, sound and controls. The rules live in rules.js.
import * as THREE from './assets/three.module.min.js';
import { EulerLink, raw, counted, recount } from './euler.js';
import { streaks, resume } from './events.js';
import { Trails, Arms, Drones, Fireworks, Rings, Sparks, burning, flames, follow, glowing } from './show.js';
import { Songs } from './songs.js';
import { keepAll } from './store.js';
import { LAST, LAUNCH, PODIUM, SALUTE, need, step, levelOf, ahead, apart, COUNTRIES as ALL, DEFAULTS, MAX, Race, GIFTS, sameGift, said, righted, nameKey, SENTENCE, findCountry, bare, lineup, normalize } from './rules.js';
import { Reach } from './reach.js';

const $ = id => document.getElementById(id);
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('f35race.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('f35race.' + k, JSON.stringify(v)); return true; } catch { return false; } }, // false: private window
};
const COUNTRIES = ALL, starters = () => lineup(store.get('starters') ?? location.hash.slice(1).split('-')).map(c => ALL.indexOf(c));
const BEASTS = globalThis.RACE ?? null;         // another kind of race: dragon/dragon.js brings its racers and its world; none: aircraft over the runway
const LANE = 9.2, SPEED = 290, CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const num = n => Math.round(n).toLocaleString('en-US');
const short = n => n < 1e4 ? num(n) : n < 1e6 ? Math.floor(n / 100) / 10 + 'K' : Math.floor(n / 1e4) / 100 + 'M';      // never more than there is
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const asset = path => globalThis.ASSETS?.[path] ?? path;   // the one-file build carries its assets inside
const icon = c => { const im = el('img', { loading: 'lazy', src: asset(`assets/flag_${c.id}.png`), alt: '' }); im.dataset.file = `flag_${c.id}.png`; return im; };
const flag = i => icon(COUNTRIES[i]);
// A flag or gift of the column comes alive: its looping picture takes the place of the still one as soon as it is here.
const loopOf = path => globalThis.MOVING ? globalThis.MOVING(path) : Promise.resolve(asset(`assets/${path}.webp`));      // the try-out carries them in bundles
function enliven(im) {
  if (CALM || !im || im.dataset.live) return im;
  const file = im.dataset.file ?? im.getAttribute('src'), m = /(flag|gift)_(\w+)\.(png|webp)$/.exec(file); im.dataset.live = 1;
  if (m) {
    const next = new Image(), path = `${m[1] === 'flag' ? 'wave' : 'glow'}_${m[2]}`; next.onload = () => { im.src = next.src; im.classList.add('moves'); };
    loopOf(path).then(src => { next.src = src; }).catch(() => {});
  }
  return im;
}
/** Finds countries as the host types: any part of a name, Arabic or English. */
const seek = text => { const t = normalize(text.trim()); return c => !t || c.words.some(w => normalize(w).includes(t)); };
// The ones viewers are most likely to know: the invitation and the pretend audience call on these.
const KNOWN = COUNTRIES.map((c, i) => i < 22 || ['somalia', 'mauritania', 'iran', 'pakistan', 'india', 'indonesia', 'malaysia', 'usa', 'uk', 'russia', 'china', 'southkorea', 'brazil', 'argentina', 'spain', 'italy', 'portugal', 'netherlands', 'sweden', 'canada', 'mexico', 'australia', 'nigeria', 'senegal', 'ethiopia'].includes(c.id) ? i : -1).filter(i => i >= 0);
// golden words and digits modelled in Blender
const gold = (name, alt) => el('img', { className: 'gold', src: asset(`assets/gold_${name}.webp`), alt });
const digits = text => { const s = el('span', { className: 'digits', role: 'img', ariaLabel: text }, ...[...text].map(c => gold(c === ',' ? 'dcomma' : 'd' + c, ''))); return s; };

for (const n of ['red', 'dark', 'cream']) $('stage').style.setProperty('--' + n + '-board', `url("${asset(`assets/ui_${n}.webp`)}")`);

// Nothing on screen may ask for gifts: TikTok can restrict a stream for it.
const saved = store.get('settings', {});
if (saved.launch === 'gift') delete saved.launch;
delete saved.doubleEnd;
if (!store.get('coin20')) { delete saved.coin; store.set('settings', saved); store.set('coin20', true); }
if (!store.get('points2')) { for (const k of ['coin', 'comment', 'likesPerPoint']) delete saved[k]; store.set('settings', saved); store.set('points2', true); }   // 3 a comment, 1 a like
if (!store.get('points3')) { delete saved.coin; store.set('settings', saved); store.set('points3', true); }       // now 30 a coin
const race = new Race(COUNTRIES, saved, onRace, starters());
let wins = store.get('wins', {});            // by country id, so changing the line-up keeps them
if (Array.isArray(wins)) wins = Object.fromEntries(wins.map((w, i) => [ALL[i].id, w]));
function setRecord(w, x) {                   // races won, and the points of those it ended among the first three: a country's level comes from them
  wins = w;
  COUNTRIES.forEach((c, i) => { race.wins[i] = w[c.id] ?? 0; });
  race.setXp(COUNTRIES.map(c => x[c.id] ?? 0));
}
if (!store.get('levels3')) {                 // a coin gives three times the points now and a level asks for three times as many: what each country had keeps it on its level
  const more = xp => Object.fromEntries(Object.entries(xp ?? {}).map(([id, n]) => [id, n * 3])), real = store.get('real');
  store.set('xp', more(store.get('xp', {}))); if (real) store.set('real', { ...real, xp: more(real.xp) });
  store.set('levels3', true);
}
setRecord(wins, store.get('xp', {}));
navigator.storage?.persist?.().catch(() => {});     // levels stay from one broadcast to the next: ask the phone not to clear them by itself
// Gifts: the list, any other one-coin gift seen on a stream, and which one belongs to each country.
const seen = [].concat(store.get('seenGifts', []) ?? []).filter(g => g?.id && g.name), pics = store.get('giftPics', {}), ownGifts = store.get('gifts2', {});
const allGifts = () => [...GIFTS, ...seen];
COUNTRIES.forEach((c, i) => { if (ownGifts[c.id] === null) race.gifts[i] = undefined; else race.gifts[i] = allGifts().find(g => g.id === ownGifts[c.id]) ?? race.gifts[i]; });
race.gifts.forEach((g, i) => { if (g && race.gifts.findIndex(o => o?.id === g.id) < i) race.gifts[i] = allGifts().find(o => !race.gifts.some(h => h?.id === o.id)) ?? g; });      // no two countries share a gift
const giftIcon = g => {
  if (!g) return el('i', { className: 'gift', hidden: true });      // a country without a gift of its own: its name brings it in
  const sign = () => el('i', { className: 'gift', textContent: g.icon ?? '🎁' }), pic = g.img ? asset(g.img) : pics[g.id];
  if (!pic) return sign();
  const im = el('img', { className: 'gift', src: pic, alt: g.name }); if (g.img) im.dataset.file = g.img;
  im.addEventListener('error', () => im.replaceWith(sign()));     // no picture: the sign stands in
  return im;
};
/** Keeps the real picture of every one-coin gift that arrives, and offers unknown ones in the settings. */
function learn(ev) {
  if (ev.type !== 'gift' || !ev.id || ev.price !== 1) return;
  const own = allGifts().find(g => sameGift(g, ev)), known = !!own, id = own?.id ?? ev.id;
  if (own?.img) return;
  if (!known && seen.length < 60) { seen.push({ id: ev.id, name: ev.gift, ar: ev.gift }); store.set('seenGifts', seen); }
  const fresh = ev.pic && pics[id] !== ev.pic;
  if (fresh) { pics[id] = ev.pic; store.set('giftPics', pics); }
  if (fresh || !known) giftsChanged();
}
const keepWins = () => { COUNTRIES.forEach((c, i) => { wins[c.id] = race.wins[i]; }); store.set('wins', wins); store.set('xp', xpNow()); };
const xpNow = () => Object.fromEntries(COUNTRIES.map((c, i) => [c.id, race.xp[i]]));
// what a rehearsal wins or loses is taken back when a real stream begins, also after the game was closed in between
function rehearse() { rehearsed = true; if (!store.get('real')) store.set('real', { wins: { ...wins }, xp: xpNow() }); }
// a race with points of a real stream is never wiped by a touch: only a rehearsal the host agrees to ends it
let aired = '';
function mayRehearse() {
  if (!aired) return true;
  if (!confirm('نقاط البث ما زالت في السباق، والتجربة تمسحها. تبدأ التجربة؟')) return false;
  aired = '';
  store.set('race', null);
  race.forget();
  return true;
}
let connected = false, bots = false, rehearsed = false;

/* What arrived and where it went, for the panel: the host can see that nothing is lost. */
const came = { comment: 0, like: 0, gift: 0 }, log = [];
// What the stream itself brought, for the host's second phone: the coins of its gifts, how many are watching, the latest comments, and how the link to it stands.
const given = [];                                  // the latest gifts of viewers, one entry to a streak: whose, what, and where it went
const earned = { coins: 0, gifts: 0 }, chat = [], onAir = { state: 'idle', note: '' };
let watching = null, chatN = 0, givenN = 0;
const reach = new Reach(store.get('reach')), roads = {};      // whether TikTok still brings new people (reach.js), and the ways they came by, as TikTok names them
const givers = new Map(), giver = nameKey;      // who has given in this stream, by name, and how many coins
let where = null;
function take(ev) {
  where = [];
  meet(ev);
  race.handle(ev);
  came[ev.type] += ev.type === 'like' ? ev.count : ev.type === 'gift' ? Math.max(1, Math.round(ev.coins / (ev.price || ev.coins || 1))) : where.some(d => d.type === 'comment') ? 1 : 0;
  const to = where.filter(d => d.type === 'gift').at(-1);
  if (to) for (const l of log) if (!l.to && l.ev.user === ev.user) l.to = { ...to, points: l.points };       // their country is known now: what waited has gone to it
  if (ev.type === 'gift') { log.unshift({ ev, to, points: Math.round(ev.coins * race.settings.coin) }); log.length = Math.min(log.length, 40); }
  if (to) for (const l of given) if (l.country < 0 && l.user === ev.user) Object.assign(l, { country: to.country, book: bookOf(to) });
  if (ev.type === 'gift') jot(ev, to);
  where = null;
  if ($('panel').classList.contains('open')) showCame();
}
const bookOf = to => to.banked ? race.nextFans : race.fans;
function jot(ev, to) {
  const count = Math.max(1, Math.round(ev.coins / (ev.price || ev.coins || 1))), points = Math.round(ev.coins * race.settings.coin), country = to?.country ?? -1, book = to ? bookOf(to) : null, last = given.find(l => l.user === ev.user);
  if (points <= 0) return;
  if (giver(ev.name)) givers.set(giver(ev.name), (givers.get(giver(ev.name)) ?? 0) + ev.coins);
  if (last && last.gift === (ev.gift ?? '') && last.id === (ev.id ?? '') && last.country === country && last.book === book) { last.count += count; last.points += points; last.coins += ev.coins; return; }
  given.unshift({ n: ++givenN, user: ev.user, name: ev.name, gift: ev.gift ?? '', id: ev.id ?? '', pic: ev.pic ?? '', count, coins: ev.coins, points, country, book });
  given.length = Math.min(given.length, 30);
}
let cameSoon = 0;
function showCame() {
  cameSoon ||= setTimeout(() => {
    cameSoon = 0;
    $('came').textContent = `وصل: ${came.gift.toLocaleString('en')} هدية، ${came.comment.toLocaleString('en')} تعليق باسم دولة، ${came.like.toLocaleString('en')} إعجاب`;
    $('log').replaceChildren(...log.map(({ ev, to }) => {
      const known = allGifts().find(g => sameGift(g, ev)), n = Math.round(ev.coins / (ev.price || ev.coins || 1));
      const line = el('li'), left = el('span', { textContent: `${known?.ar ?? ev.gift ?? 'هدية'}${n > 1 ? ' ×' + n : ''} من ` });
      left.append(el('bdi', { textContent: ev.name }));
      line.append(left, el('b', { textContent: to ? `${COUNTRIES[to.country].name} +${to.points.toLocaleString('en')}${to.banked ? ' (السباق القادم)' : ''}` : 'تنتظر اسم دولته' }));
      return line;
    }));
  }, 300);
}

/* ---------- 3D scene: the course scrolls, the jets hold formation ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = !BEASTS;                // over the clouds there is no ground for a shadow to fall on
const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#cf7b42', 260, 620);
const camera = new THREE.PerspectiveCamera(50, 9 / 16, 1, 900);
const air = new THREE.HemisphereLight('#f3f0ff', '#a8703f', 1.5), sun = new THREE.DirectionalLight('#fff0d8', 3);
scene.add(air);
sun.position.set(-62, 80, 40);
sun.castShadow = !BEASTS;
sun.shadow.mapSize.set(3072, 2304);                 // as fine as it was, over a longer stretch: whoever leads flies far ahead, and its shadow must be whole
Object.assign(sun.shadow.camera, { left: -152, right: 75, top: 115, bottom: -95, near: 1, far: 260 });
scene.add(sun);

const load = new THREE.TextureLoader();
const texture = (src, repeat) => {
  const t = load.load(asset(src));
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
};
// the sunset made in Blender lights the aircraft and is the sky they climb into
const heavens = BEASTS?.heavens(scene, texture), sky = heavens?.sky ?? texture('assets/sky.webp');
if (BEASTS) { camera.far = 9000; air.color.set('#dcebff'); air.groundColor.set('#b9cfe6'); sun.color.set('#fff6e6'); }
sky.mapping = THREE.EquirectangularReflectionMapping;
scene.background = scene.environment = sky;
scene.backgroundRotation.y = scene.environmentRotation.y = Math.PI / 2;
scene.environmentIntensity = .75;
const fireworks = new Fireworks(scene), sparks = new Sparks(scene, 7000), drones = new Drones(scene), GOLD = glowing('#ffc04a');
// a flag's lights: its colours and gold; white only where there is little else, since fire is white already
const festive = colors => { const all = [...new Set(colors)], bright = all.filter(c => c !== '#ffffff'); return [...(bright.length > 1 ? bright : all), '#ffc04a'].map(glowing); };
const rings = new Rings(scene);
let show = null;                                   // paths keyed in Blender, from show.json
const COURSE = 10;                                   // lanes the runway is wide
const rush = { value: 0 };                          // 0 still, 1 at full race speed
const sandMap = BEASTS ? new THREE.Texture() : texture('assets/sand.jpg', [14, 14]);
// the tile is a grey noise: tint it between two sands
const sandMat = new THREE.MeshLambertMaterial({ map: sandMap });
sandMat.onBeforeCompile = s => { s.uniforms.rush = rush; s.fragmentShader = 'uniform float rush;\n' + s.fragmentShader.replace('#include <map_fragment>',
  // at speed the grains smear into streaks along the way: the same sand, stretched eight times
  'float g=mix(texture2D(map,vMapUv).r,texture2D(map,vMapUv*vec2(1.,.12)).r,rush); float h=texture2D(map,vMapUv*.23).r; diffuseColor.rgb=mix(vec3(.40,.22,.11),vec3(.66,.43,.24),smoothstep(.02,.5,mix(g,h,.4)));'); };
// the course is an airport's runway through that sand: tar and stones, worn, with the joints it was laid in and the rubber of landings (asphalt.py)
const EDGELINE = COURSE * LANE / 2, runwayMat = new THREE.MeshLambertMaterial({ map: sandMap }), tarmac = { value: BEASTS ? new THREE.Texture() : texture('assets/asphalt.jpg', [1, 1]) };
tarmac.value.colorSpace = THREE.NoColorSpace;
runwayMat.onBeforeCompile = s => {
  sandMat.onBeforeCompile(s); s.uniforms.tarmac = tarmac;
  s.fragmentShader = 'uniform sampler2D tarmac;\n' + s.fragmentShader.replace('#include <color_fragment>', `
  vec2 at=vMapUv; float x=abs(at.x*100.-700.);
  float stone=mix(texture2D(tarmac,at*5.).r,texture2D(tarmac,at*vec2(5.,.6)).r,rush);        // at speed the stones run into lines
  vec3 t=texture2D(tarmac,at).rgb; float far=texture2D(tarmac,at*vec2(.31,.17)+.37).g;       // and once more, large, so that the tile does not show
  vec3 road=vec3(.150,.150,.158)*(.62+.90*stone)*(.45+1.1*mix(t.g,far,.4)); road=mix(road,vec3(.035,.035,.04),t.b*.75);
  float line=smoothstep(.75,.55,abs(x-${EDGELINE.toFixed(1)})); road=mix(road,vec3(.80,.78,.72)*(.8+.4*stone),line*.92);
  diffuseColor.rgb=mix(road,diffuseColor.rgb,smoothstep(${(EDGELINE + 2).toFixed(1)},${(EDGELINE + 4).toFixed(1)},x+(h-.3)*5.));
#include <color_fragment>`);
};
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), runwayMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
if (!BEASTS) scene.add(ground);

const moving = []; // things that scroll towards the camera and wrap round
const dummy = new THREE.Object3D();
function field(geo, mat, places, period, shadow) {
  const m = new THREE.InstancedMesh(geo, mat, places.length);
  places.forEach((p, i) => { dummy.position.set(...p); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); });
  m.castShadow = !!shadow;
  m.frustumCulled = false;
  scene.add(m);
  moving.push([m, period]);
  return m;
}
const white = new THREE.MeshLambertMaterial({ color: '#f7f2e8' });
const EDGE = COURSE * LANE / 2 + 6, rows = [...Array(24)].map((_, i) => -560 + i * 30), long = rows.filter((_, i) => i % 2 === 0);
const lanes = BEASTS ? new THREE.Object3D() : field(new THREE.BoxGeometry(.7, .1, 30), white, long.flatMap(z => [...Array(COURSE)].map((_, k) => [(k - COURSE / 2) * LANE, .08, z])), 60);

if (!BEASTS) { // date palms along both edges of the runway. Their leaves, trunk and dates were made in Blender and laid flat on one sheet (palm.py)
  const at = [], uv = [], normal = [], tint = [], index = [], TOP = 7.6, crown = new THREE.Vector3(0, TOP - .6, 0), n = new THREE.Vector3();
  const chance = (k => () => (k = k * 16807 % 2147483647) / 2147483647)(77), about = (a, b) => a + (b - a) * chance();
  const put = (p, u, v, shade, out) => { at.push(p.x, p.y, p.z); uv.push(u / 1024, 1 - v / 1024); n.copy(out ?? n.subVectors(p, crown).setY(n.y + 1.2)).normalize(); normal.push(n.x, n.y, n.z); tint.push(shade, shade, shade); return at.length / 3 - 1; };
  const quad = (a, b, c, d) => index.push(a, b, c, a, c, d);
  // a leaf: a strip that bends down along its length, its two sides raised like a shallow boat
  const leaf = (turn, up, long, droop, row, shade) => {
    const out = new THREE.Vector3(Math.cos(turn), 0, Math.sin(turn)), side = new THREE.Vector3(-out.z, 0, out.x), p = out.clone().multiplyScalar(.1).add({ x: 0, y: TOP - .1 + .2 * Math.max(0, Math.sin(up)), z: 0 }), lean = about(-.3, .3), q = new THREE.Vector3(); let last;
    for (let i = 0; i <= 7; i++) {
      const s = i / 7, a = up - droop * s ** 1.5, lift = new THREE.Vector3().addScaledVector(out, -Math.sin(a)).setY(Math.cos(a)), wide = .52, over = side.clone().multiplyScalar(Math.cos(lean)).addScaledVector(lift, Math.sin(lean)), roof = lift.clone().multiplyScalar(Math.cos(lean)).addScaledVector(side, -Math.sin(lean));
      const now = [-1, 0, 1].map(k => put(q.copy(p).addScaledVector(over, k * wide * .93).addScaledVector(roof, k ? .2 : 0), 26 + s * 990, row + 144 + k * 143, shade * (.5 + .5 * Math.min(1, s * 2.2))));
      if (last) for (const k of [0, 1]) quad(last[k], now[k], now[k + 1], last[k + 1]);
      last = now; p.addScaledVector(out, Math.cos(a) * long / 7); p.y += Math.sin(a) * long / 7;
    }
  };
  for (let i = 0, A = 58; i < A; i++) { const k = i / (A - 1); leaf(i * 2.39996 + about(-.1, .1), (86 - 98 * k ** .85) * Math.PI / 180 + about(-.08, .08), about(3, 3.6) * (.72 + .28 * Math.min(1, k * 3)), about(.75, 1.15) + .25 * k, 0, 1.4 - .4 * k); }
  for (let i = 0; i < 12; i++) leaf(i * 2.39996 + .7, -.66 + about(-.2, .2), about(2, 2.7), about(.7, 1), 288, .9);
  for (let i = 0; i < 7; i++) {        // dates, each bunch two crossed pictures
    const t = i * 2.39996 + 5.2, c = new THREE.Vector3(Math.cos(t) * .62, TOP - .15, Math.sin(t) * .62);
    for (const r of [t, t + Math.PI / 2]) { const d = new THREE.Vector3(Math.cos(r) * .45, 0, Math.sin(r) * .45), low = new THREE.Vector3(0, -1.45, 0), out = new THREE.Vector3(Math.cos(t), .4, Math.sin(t)); quad(...[[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([k, l]) => put(c.clone().addScaledVector(d, k).addScaledVector(low, l), 268 + k * 139, 577 + l * 446, 1.25, out))); }
  }
  let ring; for (let i = 0; i <= 6; i++) {        // the trunk
    const s = i / 6, y = -.3 + (TOP + .1) * s, r = .25 + .11 * Math.exp(-Math.max(y, 0) * 2.2) + .14 * Math.max(0, s - .75);
    const now = [...Array(11)].map((_, k) => { const a = k / 10 * 2 * Math.PI, out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)); return put(out.clone().multiplyScalar(r).setY(y), 10 + 108 * Math.abs(k / 5 - 1), 1020 - 440 * s, 1.35 - .75 * Math.max(0, s - .8) / .2, out); });
    if (ring) for (let k = 0; k < 10; k++) quad(ring[k], now[k], now[k + 1], ring[k + 1]);
    ring = now;
  }
  const g = new THREE.BufferGeometry(); for (const [k, v, size] of [['position', at, 3], ['normal', normal, 3], ['uv', uv, 2], ['color', tint, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, size)); g.setIndex(index);
  const mat = new THREE.MeshLambertMaterial({ map: texture('assets/palm.webp'), vertexColors: true, alphaTest: .42, side: THREE.DoubleSide });
  // a leaf is lit the same from either side, as light shines through it
  mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;'); };
  const two = [-1, 1].flatMap(side => [0, 1].map(k => [side, k, about(0, 6.28), about(1.95, 2.3)]));        // two different ones on each side, over and over
  const palms = field(g, mat, long.filter((_, i) => i % 2 === 0).flatMap(z => two.map(([side, k, , size]) => [side * (EDGELINE + 9), 0, z + k * 60 + side * 6])), 120, true);
  for (let i = 0; i < palms.count; i++) { const [side, k, turn, size] = two[i % 4]; palms.getMatrixAt(i, dummy.matrix); dummy.position.setFromMatrixPosition(dummy.matrix); dummy.rotation.set(-.03 * k, turn, -.05 * side); dummy.scale.setScalar(size); dummy.updateMatrix(); palms.setMatrixAt(i, dummy.matrix); }
  dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1);
}

// streaks of air rushing past, faster than the ground; the harder the race, the clearer they are
const airMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
const wind = field(new THREE.BoxGeometry(.13, .05, 34), airMat, [...Array(26)].flatMap(() => {
  const x = (Math.random() - .5) * 110, y = 5 + Math.random() * 34, z = Math.random() * 240;
  return [-560, -320, -80].map(from => [x, y, from + z]);
}), 240);
moving.at(-1)[3] = 2.1;

if (!BEASTS) { // hills on both sides, periodic along the course so the wrap cannot be seen
  const L = 360, g = new THREE.PlaneGeometry(260, L * 3, 26, 108).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), a = p.getZ(i) / L * 2 * Math.PI, d = (x + 130) / 260;
    const wave = 1 + .45 * Math.sin(a * 2 + x * .05) + .3 * Math.sin(a * 5 - x * .09) + .1 * Math.sin(a * 9 + x * .12);
    p.setY(i, Math.max(0, d - .06) ** 1.25 * 95 * wave - .6);
  }
  const u = g.attributes.uv;
  for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) / 100, p.getZ(i) / 90);
  g.computeVertexNormals();
  const hillMap = texture('assets/sand.jpg', [1, 1]);
  const mat = sandMat.clone();
  mat.map = hillMap; mat.onBeforeCompile = sandMat.onBeforeCompile;
  for (const s of [1, -1]) {
    const m = new THREE.Mesh(g, mat);
    if (s < 0) m.rotation.y = Math.PI;
    m.position.x = s * (EDGE + 142);
    scene.add(m);
    moving.push([m, L, -150]);
  }
}

// The winner's fireworks: rockets climb from below, burst around the aircraft in its flag's colours.
const BRIGHT = ['#36c5ff', '#b04bff', '#3dff7a', '#ff4fa0'].map(glowing);
let wonAt = 0, rockets = [], flash = 0, veiled = 0, boarded = '';
const flashLight = new THREE.PointLight('#ffffff', 0, 0, 0);
scene.add(flashLight);
// the display's colours: two from the flag, gold, and four that go with any flag
function paintParty(colors) { const own = festive(colors); near = [own[0], own[own.length > 2 ? 1 : 0], GOLD, ...BRIGHT]; }
function shell(k) {
  fireworks.burst(k.at, k.size, k.color, k.kind, k.other, GOLD);
  flash = 1;
  flashLight.color.setRGB(k.color.r, k.color.g, k.color.b);
  flashLight.position.copy(k.at);
  boom(.5);
}
// The display is written in airshow.py: every shell has its second, its place, its size and its colour. What it opens into comes from here, one after the other.
const SKY = ['peony', 'saturn', 'chrysanthemum', 'dahlia', 'palm', 'crackle', 'atom'], CLIMB = 1.25;                  // seconds a shell takes from the ground
let program = [], cue = 0, near = [], opened = 0;
function display(name) { program = show && !CALM ? show.cues[name].filter(c => c[4] > 12) : []; cue = 0; }      // nothing goes off on the ground
function celebrate(t, run, dt) {
  const move = run / dt;
  for (; cue < program.length && t >= program[cue][0] - CLIMB; cue++) {   // it leaves the ground early, to break on time
    const [when, x, y, z, size, kind, color] = program[cue], long = Math.max(.3, when - t), twin = program[cue - 1]?.[0] === when;
    const at = new THREE.Vector3(x, y, z - move * long).add(home);
    at.y = Math.max(at.y, size * 1.5);                                    // it breaks high: not one star reaches the ground at once
    const low = Math.min(at.y - 1, size * 3.6);
    if (!twin) opened++;                                                  // two at the same second are a pair
    const c = near[(color + (opened % 3 ? 0 : 3)) % near.length], other = near[(color + 1 + opened % 4) % near.length];
    rockets.push({ at, t: 0, long, size, kind: kind === 'willow' ? 'willow' : SKY[opened % SKY.length], color: c, other });
    fireworks.rise(at, low, long, size, GOLD);
  }
  for (const k of rockets) k.at.z += run;         // shells hang still in the air while the flight goes past them
  rockets = rockets.filter(k => (k.t += dt) < k.long || shell(k));
}

function gate(src, color) {
  const g = new THREE.Group(), w = EDGE * 2 + 6, body = new THREE.MeshLambertMaterial({ color });
  for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(3, 34, 3), body); leg.position.set(s * w / 2, 17, 0); if (!BEASTS) g.add(leg); }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(w, 9), new THREE.MeshBasicMaterial({ map: texture(src) }));
  sign.position.set(0, 33, 1.6); sign.rotation.x = -.35;
  const beam = new THREE.Mesh(new THREE.BoxGeometry(w, 9.6, 1.6), body);
  beam.position.y = 33; beam.rotation.x = -.35; beam.castShadow = true;
  const line = new THREE.Group();
  const cell = new THREE.PlaneGeometry(3, 3).rotateX(-Math.PI / 2), ink = new THREE.MeshLambertMaterial({ color: '#1c1512' });
  const cols = Math.floor(COURSE * LANE / 3);
  for (const [mat, k] of [[white, 0], [ink, 1]]) {
    const at = [];
    for (let i = 0; i < cols; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2 === k) at.push([(i - cols / 2 + .5) * 3, .16, j * 3]);
    const im = new THREE.InstancedMesh(cell, mat, at.length);
    at.forEach((q, i) => { dummy.position.set(...q); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
    im.frustumCulled = false;
    line.add(im);
  }
  g.add(beam, sign, line);
  g.visible = false;
  scene.add(g);
  return g;
}
const startGate = gate('assets/banner_start.png', '#c8102e'), endGate = gate('assets/banner_finish.png', '#f7f2e8');

/* ---------- aircraft ---------- */
const guard = [], jets = [], BEHIND = 170;                     // an aircraft for each country that has flown; those not in the race wait out of sight behind the camera
let makeJet, beasts;
const jetOf = i => jets[i] ??= makeJet(COUNTRIES[i]);          // the world is large: a country's aircraft is made the first time it flies
let flameMat, arms, shade, dyed;
async function loadJets() {
  fetch(asset('assets/show.json')).then(r => r.json()).then(d => { show = d; }).catch(() => {});
  if (BEASTS) {
    dyed = new Trails(scene, 120);
    beasts = await BEASTS.hatch(scene, texture, load, asset);
    flameMat = beasts.flame; shade = (m = new THREE.Group()) => m;
    makeJet = c => raise(c, beasts.make(c));
    muster();
    return;
  }
  const [model, weapons, low] = await Promise.all(['f35', 'arms', 'f35_low'].map(async n => (await fetch(asset(`assets/${n}.json`))).json()));
  dyed = new Trails(scene, 120);
  arms = new Arms(scene, weapons, sparks, dyed, (at, what) => what === 'light' ? rocket(at.x) : clack(at.x));
  const build = part => {
    const g = new THREE.BufferGeometry();
    for (const [k, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3], ['finish', 3]]) if (part[k]) g.setAttribute(k, new THREE.Float32BufferAttribute(part[k], size));
    g.setIndex(part.index);
    return g;
  };
  const skin = build(model.paint), parts = build(model.parts), canopy = build(model.glass), outline = build(low);
  // a light mesh is drawn for the shadow and for nothing else
  outline.setDrawRange(0, 0);
  const dark = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  shade = (m = new THREE.Mesh(outline, dark)) => {              // a copy of an aircraft needs its two hooks again
    m.castShadow = true;
    m.onBeforeShadow = () => outline.setDrawRange(0, Infinity);
    m.onAfterShadow = () => outline.setDrawRange(0, 0);
    return m;
  };
  const partMat = arms.mat;
  // the surface every paint shares, made in Blender: its joints and fasteners, its wear, how rough it is, and the pale formation lights
  const plate = src => { const t = texture(src); t.colorSpace = THREE.NoColorSpace; return t; };
  const relief = plate('assets/skin_relief.webp'), surface = plate('assets/skin_surface.webp');
  const worn = s => { s.fragmentShader = s.fragmentShader
    .replace('#include <map_fragment>', '#include <map_fragment>\n vec3 skin=texture2D(roughnessMap,vRoughnessMapUv).rgb; skin.b=smoothstep(.45,.75,skin.b); float pale=min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)); diffuseColor.rgb=mix(diffuseColor.rgb*min(1.05,skin.r*1.14)*(1.-.2*pale),vec3(.62,.67,.36),skin.b);')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=vec3(.5,.62,.26)*skin.b;'); };
  // tinted glass over the pilot
  const glass = new THREE.MeshPhysicalMaterial({ color: '#8a5418', roughness: .04, metalness: .25, clearcoat: 1, clearcoatRoughness: .03, transparent: true, opacity: .42, depthWrite: false });
  const { mat, own, geos } = flames(src => load.load(asset(src)));
  flameMat = mat;
  const wake = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .22, depthWrite: false, side: THREE.DoubleSide });
  const throat = new THREE.CircleGeometry(.47, 20).translate(0, 0, 7.02), hot = new THREE.MeshBasicMaterial({ color: '#fff1d6' });       // the glow inside the nozzle
  const trailGeo = new THREE.BoxGeometry(.16, .05, 26).translate(0, 0, 13);
  makeJet = c => {
    const map = texture(`assets/paint_${c.id}.webp`);
    const root = new THREE.Group(), fire = new THREE.Group();
    const body = new THREE.Mesh(skin, new THREE.MeshPhysicalMaterial({ map, normalMap: relief, roughnessMap: surface, roughness: 1, clearcoat: .45, clearcoatRoughness: .16, side: THREE.DoubleSide }));
    body.material.onBeforeCompile = worn;
    const rest = new THREE.Mesh(parts, partMat);
    rest.add(new THREE.Mesh(canopy, glass));
    const hues = [...new Set(c.colors)].filter(x => x !== '#ffffff' && x !== '#15110f'), blaze = own(burning(hues[0]), hues[1] ? burning(hues[1]) : new THREE.Color(1, 1, 1));   // black cannot burn; white follows a single colour
    fire.add(...geos.map(geo => new THREE.Mesh(geo, blaze)), new THREE.Mesh(throat, hot));
    const trails = [-5.2, 5.2].map(x => { const t = new THREE.Mesh(trailGeo, wake); t.position.set(x, 0, 3); return t; });
    const load = new THREE.Mesh(arms.loads[arms.full], arms.mat);
    root.add(body, rest, fire, load, shade(), ...trails);
    root.scale.setScalar(.92);
    root.visible = false;
    scene.add(root);
    return raise(c, { paint: body.material, root, fire, blaze, trails, load, map });
  };
  muster();
}
// What a racer remembers, whatever it is made of.
function raise(c, made) {
  const j = { ...made, own: [made.blaze.uniforms.near.value, made.blaze.uniforms.far.value], inks: inks(c.colors), mates: null, light: festive(c.colors), pairs: arms?.full ?? 0, firedAt: -9, sum: 0, gave: false, popAt: -9, burstAt: -9, move: null, size: 1, ringAt: 0, cheered: false, moved: false, seat: new THREE.Vector3(), x: null, vx: 0, asked: 0, ready: false, z: BEHIND, vz: 0, boost: 0, roll: 0, seed: COUNTRIES.indexOf(c) * 1.7, sx: 0, sy: 0 };
  j.name = gold(c.id, '');             // its name for the winner's show, fetched early
  songs.ready.then(() => { if (navigator.serviceWorker?.controller && songs.list[c.id] && !songs.own[c.id]) fetch(asset(`assets/song_${c.id}.mp3`)).then(r => r.arrayBuffer()).catch(() => {}); });    // and its anthem, which is then kept
  return j;
}
function muster() {
  race.active.forEach(jetOf);
  for (const side of [-1, 1]) {                      // the two small aircraft that join a leader who holds on
    const g = jetOf(race.active[0]).root.clone();
    g.remove(...g.children.slice(4));                    // body, parts, flame and missiles; no ribbons
    g.add(shade());
    g.userData = { side };
    scene.add(g);
    guard.push(g);
  }
}

/* ---------- what a level brings: only looks, never points ---------- */
// 10: smoke in the flag's colours. 20: two aircraft behind it. 30: a royal flame. 40, the last: its black and gold badge.
const PERKS = ['', 'دخان بألوان العلم', BEASTS?.guards ?? 'طائرتا حراسة', 'اللهب الملكي'];
let trial = 0;                                     // the host looks at them before a stream; never on air
const shownLevel = i => trial && !connected && race.active.includes(i) ? trial : race.levels[i], perk = i => Math.floor(shownLevel(i) / 10);
function inks(colors) {                            // the flag's stripes from wing to wing, as the screen shows them
  const all = [...new Set(colors)], c = all.length === 1 ? [all[0], '#ffffff', all[0]] : all.length === 2 ? [all[0], all[1], all[0]] : all.slice(0, 4);
  return c.map(x => { const [r, g, b] = new THREE.Color(x).convertLinearToSRGB().toArray(); return { r, g, b }; });
}
const ROYAL = [burning('#8a1fff'), burning('#ffb400')], ROYALS = [glowing('#a640ff'), glowing('#c98bff'), GOLD];
function dress(j, n) {                             // puts on what its level has earned
  if (j.worn === n) return;
  j.worn = n;
  const [near, far] = n >= 3 ? ROYAL : j.own;
  j.blaze.uniforms.near.value = near; j.blaze.uniforms.far.value = far;
}
// Smoke like a display team's, in the flag's colours. It leaves by the two small wings beside the nozzle and streams back, straight while
// the flight is straight and bending with every turn, and the flame between them stays clear; in the winner's show it hangs in the air it flew through, so a loop is drawn in the sky.
const WIND = 62;                                   // how fast the air takes it back
const LIFT = 4;                                    // how much higher the two fly
function stripes(j, root, moved, life, show) {
  const n = j.inks.length, from = j.puffs ??= [], f = lie(j, root, beat);
  j.reach = [-1, 1].map((wing, w) => { const far = show ? 1e9 : clear(j, wing), was = j.reach?.[w] ?? far; return far < was ? Math.max(far, was - moved * 3) : Math.min(far, was + moved * .6); });      // in quickly, out slowly
  for (let k = 0; k < n * 2; k++) {
    const wing = k < n ? -1 : 1, c = wing < 0 ? k : 2 * n - 1 - k, s = root.scale.x;           // the whole flag on each side, mirrored
    const at = v3.set(0, 0, 6.8).multiplyScalar(s).applyQuaternion(root.quaternion).add(root.position).addScaledVector(f.side, wing * mix(3.1, 1.6, c / (n - 1)) * s * f.in);
    let r = from[k];
    if (r) { r.at.z += moved; if (show) r.at.y -= fall * beat; }
    if (!r || r.show !== show || r.band.closed || r.at.distanceTo(at) > 40) r = from[k] = { show, at: new THREE.Vector3(), band: dyed.open(j.inks[c], life, 1, 1) };
    r.at.copy(at);
    if (!r.band) { from[k] = null; continue; }
    Object.assign(r.band, { life, wide: 1.9 / n * s, soft: .5 * s, wind: show ? 0 : WIND, reach: show ? 1e9 : j.reach[wing < 0 ? 0 : 1] });
    dyed.feed(r.band, at);
  }
}
// How far back the smoke of one wing may go: not onto an aircraft that flies behind it.
function clear(j, wing) {
  let far = 60 * j.root.scale.x + 12;
  for (const i of race.active) {
    const o = jets[i], back = o.seat.z - j.seat.z, a = j.root.scale.x, b = o.root.scale.x;
    if (o === j || !o.root.visible || back < 1 || Math.abs(o.seat.x - j.seat.x - wing * 2.35 * a) > 1.2 * a + 5.2 * b) continue;
    far = Math.min(far, Math.max(3 * a, back - 7.4 * a - 8.5 * b));
  }
  return far;
}
// How far to each side they may fly: only in its own share of the way to the aircraft beside it, so no two pairs ever mix.
function room(j) {
  let x = 3;
  for (const i of race.active) {
    const o = jets[i], away = Math.abs(o.seat.z - j.seat.z);
    if (o === j || !o.root.visible || away > 26) continue;
    const gap = Math.abs(o.seat.x - j.seat.x), a = j.root.scale.x, b = o.root.scale.x;
    x = Math.min(x, Math.min(gap * a / (a + b), o.seat.z > j.seat.z + 2 ? gap - 5.9 * b : 99) / a - 2.2);
  }
  return Math.max(.2, x);
}
function mates(j, dt, on, close, now = true) {     // the two behind it, left and right of its tail and higher, in its own colours
  j.off = on ? Math.max(0, (j.off || 0) - dt * 2) : (j.off || 0) + dt;      // `now` false: they break away instead of being gone
  if (!on && (now || j.off >= 2 || !j.mates?.[0].visible)) { j.off = 0; if (j.mates) for (const m of j.mates) m.visible = false; j.flank = null; return; }
  if (on && close && !j.mates?.[0].visible) j.off = 2;               // in the show they come in from the sides
  j.mates ??= [-1, 1].map(side => {
    const m = guard[0].clone();
    shade(m.children[4]);
    m.children[0].material = j.paint; m.children[2].children.slice(0, -1).forEach(x => { x.material = j.blaze; });
    m.userData = { side };
    scene.add(m);
    return m;
  });
  const p = j.root.position, k = 1 - Math.exp(-dt * 3.5);
  if (!j.flank) { j.flank = p.clone(); j.flank.z += 60; }
  const f = j.flank;
  j.nearer = Math.max(0, Math.min(1, (j.nearer ?? (close ? 1 : 0)) + (close ? 1 : -1) * dt / 1.1));     // from the race into the winner's show without a jump
  const c = soft(j.nearer);
  const to = Math.max(j.seat.z, p.z), held = race.phase === 'race' || race.phase === 'finish';
  if (!held && to - f.z > 30) f.z = to + 20;                           // a new race: they come up with it from behind, never waiting out ahead of the line
  f.x += (j.seat.x - f.x) * (1 - Math.exp(-dt * 12)); f.y += (j.seat.y - f.y) * k;
  f.z += held ? Math.min(45 * dt, (to - f.z) * k) : (to - f.z) * k;    // in a race, never back faster than smoke drifts
  { const w = room(j), s = j.spread ?? 1.9; j.spread = s + (w - s) * (w < s ? 1 - Math.exp(-dt * 10) : k); }      // in quickly, out slowly
  const fit = Math.min(1, (j.spread + 2.2) / 4.05), wide = Math.max(j.spread, 1.85 * fit);      // little room: the pair is drawn that much smaller rather than over a neighbour
  for (const m of j.mates) {
    const { side } = m.userData, bob = Math.sin(clock * 1.7 + side + j.seed) * .3, size = j.root.scale.x;
    m.visible = j.root.visible;
    m.position.set(side * wide, bob * .4 + LIFT, 15.5).multiplyScalar(size).add(f);
    m.rotation.set(0, 0, j.roll * .8);
    if (j.move?.level) { follow(j.move.turn, show.fps, Math.max(0, j.move.t - .12), twist); if (side < 0) { twist.y *= -1; twist.z *= -1; } m.quaternion.multiply(twist); }
    if (c) { m.position.lerp(back.set(side * 9, bob - 1, 13).multiplyScalar(size).applyQuaternion(j.root.quaternion).add(p), c); m.quaternion.slerp(j.root.quaternion, c); }
    m.scale.setScalar(Math.min(size, 1.2) * .34 * fit * (1 - c) + size * .55 * c);
    if (j.off) { const e = (j.off / 2) ** 2.6, turn = soft(j.off / 1.1); if (c < .5) m.position.z += 130 * e; else { m.position.x += side * 60 * e; m.position.y += 14 * soft(j.off / 1.4); m.position.z += 26 * e; m.rotation.set(.12 * turn, -side * .7 * turn, -side * 1.2 * turn); } }      // in a race straight back along its own lane, past nobody; in the show up and out to the side
    if (m.visible) burn(j, m, m.children[2], false, dt, 0, m.userData);
  }
}
function perks(dt, run, order, won, act) {
  const many = order.filter(i => (race.phase === 'finish' ? jets[i].perk ?? 0 : perk(i)) >= 2).slice(0, 4);
  jets.forEach((j, i) => {
    if (race.phase !== 'finish') j.perk = perk(i);                      // a level reached on the line opens its perk in the show, not in the middle of the picture
    const n = race.active.includes(i) ? j.perk ?? perk(i) : 0, seen = j.root.visible && j.ready;
    if (!seen) { j.puffs = null; if (j.mates) mates(j, dt, false); if (n || j.worn) dress(j, n); return; }
    dress(j, n);
    const show = won && flying;
    if (n >= 3) j.blaze.uniforms.on.value = 1;
    mates(j, dt, many.includes(i) && !CALM && !(show && (act.part === 'salute' || act.part === 'show' && act.t > 12.2)), show, CALM || n < 2 || won && act.part === 'results');
    if (n >= 1 && !CALM) { const hang = show && i === race.result?.winner; stripes(j, j.root, show ? run : WIND * dt, hang ? 2.4 : .68, hang); } else j.puffs = null;
  });
  dyed?.tick(dt, won && flying ? run : 62 * dt, camera, fall * dt);
}

/* ---------- what the race tells the screen ---------- */
function onRace(kind, d) {
  if (kind === 'cheer') where?.push(d);
  if (kind === 'cheer') {
    if (!makeJet || !race.active.includes(d.country)) return;
    const j = jetOf(d.country), gift = d.type === 'gift';
    j.boost = Math.min(3, j.boost + (gift ? .9 : .3) + Math.log10(1 + d.points) * .5);
    if (gift) { applause(d.country); credit(d); if (BEASTS) breathe(j, 1.3); }
    const coins = gift ? d.points / race.settings.coin : 0;
    if (gift && race.phase === 'race' && race.ranking()[0] === d.country) {      // only the one in front fires: more support for it sends a pair of missiles off, a great deal sends all six
      j.charge = (j.charge || 0) + coins;
      const pairs = coins >= 500 ? 3 : coins >= 100 ? 2 : j.charge >= 10 ? 1 : 0;
      if (pairs) { j.armed = Math.min(3, (j.armed || 0) + pairs); j.charge = 0; }
    }
    j.cheered = true;
    j.sum += d.points; j.gave ||= gift; j.late = d.banked;                              // shown together a moment later: a storm of support must not slow the phone
    if (gift) {
      // every gift sets off a firework in the flag's colours above its aircraft
      const p = j.root.position, c = j.light[Math.floor(Math.random() * j.light.length)];
      if (race.phase !== 'podium' && (clock > j.burstAt + .35 || coins >= 50)) { j.burstAt = clock; fireworks.burst(v3.set(p.x, p.y + 4, p.z - 21), Math.min(16, 7 + Math.log10(1 + d.points) * 2.6), c, coins >= 15 ? 'chrysanthemum' : 'peony', GOLD, GOLD, .45); }
      if (coins >= 50) shout(d.country, d.name, d.points);
      beep(520, .1); beep(780, .16, .1);
    } else beep(300 + d.country % 22 * 22, .05, 0, .04);
  }
  else if (kind === 'enter') { showBanner(flag(d.country), COUNTRIES[d.country].name + ' تدخل السباق'); beep(440, .14); beep(660, .14, .12); beep(880, .3, .24); if (makeJet) jetOf(d.country).boost = 3; }
  else if (kind === 'full') { if (clock - lastFull > 4) { lastFull = clock; announce(d.country, 'تدخل السباق القادم'); } }
  // 'choose', support with no country yet: it waits for one without a word. Nothing on this screen asks anybody to write or to give
  else if (kind === 'lead') {
    if (clock - lastLead > 5 && clock - lastShout > 2.6) { lastLead = clock; announce(d.country, 'في الصدارة'); }
  }
  else if (kind === 'launch') showBanner(flag(d.country), el('bdi', { textContent: d.name || COUNTRIES[d.country].name }), d.name ? ' أطلق السباق' : ' أطلقت السباق');
  else if (kind === 'phase') { phase(d.phase); if (aired) keep(); }
}

const mic = () => { const m = el('i', { className: 'mic' }); m.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.500a3.700 3.700 0 0 0-3.700 3.700v5.400a3.700 3.700 0 0 0 7.400 0V6.200A3.700 3.700 0 0 0 12 2.500z"/><path d="M5.300 11.500a6.700 6.700 0 0 0 13.400 0M12 18.200v3.300M8.500 21.500h7"/></svg>'; return m; };
// Who has just supported whom: up to three lines on the left, under the aircraft. A streak of gifts is one line that stays.
const credits = [];
let quiet = false;                                  // a line of its own is about to say it
if (!$('feed')) $('stage').append(el('div', { id: 'feed' }));        // the page of an earlier version may still be on the phone for one visit
function credit(d) {                               // `d.words`: the host's own sentence instead, from the second phone, behind a microphone
  if (!(d.name || d.words) || quiet || race.phase === 'podium') return;
  const key = d.country + ' ' + (d.words ?? d.user ?? d.name); let c = credits.find(x => x.key === key);
  if (!c) {
    c = { key, p: d.words ? el('p', { className: 'said' }, flag(d.country), mic(), el('span', { dir: 'auto', textContent: d.words })) : el('p', {}, flag(d.country), el('bdi', { textContent: d.name }), el('span', { textContent: 'دعم ' + COUNTRIES[d.country].name })) };
    credits.push(c); $('feed').append(c.p); if (d.words) { const t = c.p.lastChild, k = t.clientWidth / t.scrollWidth; if (k < 1) t.style.fontSize = Math.max(.72, k * .98) + 'em'; }     // a long one is written a little smaller
    while (credits.length > 3) drop(credits[0]);
  }
  clearTimeout(c.timer); c.timer = setTimeout(drop, 5000, c);
}
function drop(c) { clearTimeout(c.timer); c.p.remove(); const i = credits.indexOf(c); if (i >= 0) credits.splice(i, 1); }

let pops = 0;
function pop(j, text, gift) {
  if (pops > 24 || j.sx < 0 || j.sx > W) return;
  pops++;
  const p = el('div', { className: 'pop big' + (gift ? ' bonus' : ''), textContent: text });
  const top = j.sy - (gift ? 30 : 4), least = (under + .015) * H + berth + W * .11;     // it rises by 11% of the width: from no higher than keeps it clear of the words above
  const aside = top < least ? (j.sx > W / 2 ? -1 : 1) * W * .17 : 0;            // there it goes up beside the aircraft, not over it
  p.style.left = Math.max(W * .07, Math.min(W * .93, j.sx + aside + (Math.random() - .5) * (aside ? 8 : 26))) + 'px';
  p.style.top = Math.max(top, least) + 'px';
  $('pops').append(p);
  setTimeout(() => { p.remove(); pops--; }, 1500);
}
const faces = new Map(), WORTH = 30;               // viewer -> the address of the picture, kept for this evening only. WORTH: points it takes, one gift
function meet(ev) { if (ev?.user && ev.face) { faces.delete(ev.user); faces.set(ev.user, ev.face); if (faces.size > 4000) faces.delete(faces.keys().next().value); } }
const GAP = .012;                                  // between the leader's nose and what TikTok covers, in widths of the picture
/** A supporter for a frame: the picture (the first letter where there is none), the name's line, and what fits the name to the plate once it all stands. */
function person(f, i) {
  const src = faces.get(f.user) ?? '', name = el('bdi', { textContent: f.name }), line = el('p', {}, name), letter = el('span', { textContent: [...f.name][0] ?? '' }), seen = [letter];
  letter.style.background = COUNTRIES[i].colors[0];
  if (src) { const im = el('img', { className: 'who', src, alt: '', referrerPolicy: 'no-referrer' }); im.addEventListener('error', () => im.remove()); seen.push(im); }
  // a long name is written smaller, down to what can still be read; then its last letters give way
  const fit = box => {
    const wide = () => name.getBoundingClientRect().width / box.getBoundingClientRect().width, fits = k => { line.style.setProperty('--fit', k); return wide() <= .44; };
    if (!fits(1)) for (const k of [.92, .84, .76, .7]) if (fits(k)) break;
    for (let n = [...f.name].length - 1; n > 3 && wide() > .44; n--) name.textContent = [...f.name].slice(0, n).join('').trim() + '…';
  };
  return [seen, line, fit];
}
// Whoever has given most to the country in front, ahead of its aircraft: the picture of their account in the golden frame made in Blender, the lion on top, the
// name on its plate. It stands upright and still between the medals and the aircraft's nose, and goes only where the aircraft goes. Where the medals have left it
// too little room the leader flies so much lower, and the last one as much (see frameCrew).
const FACE = .16;                                  // how wide the frame is, in widths of the picture
let mate = null, berth = 0, brow = 0, rested = 0, looked = -9;  // berth: how far the frame keeps the leader down the picture; brow: where the medals end
function patron(dt) {
  const j = race.phase === 'race' && $('photos')?.checked && !BEASTS && lead >= 0 && jets[lead]?.root.visible ? jets[lead] : null;
  if (!j || clock > looked + .4 || clock < looked) {
    looked = clock;
    const f = j && race.best().get(lead), key = f?.points >= WORTH ? [lead, f.user, f.name, faces.get(f.user)].join('|') : '';
    if (key !== (mate?.key ?? '')) { mate?.box.remove(); mate = key ? framed(f, lead, key) : null; }
  }
  const s = FACE * W, want = mate ? Math.max(0, brow + W * .008 + s * .911 - W * .006 - foot - W * GAP) : 0;
  berth += (want - berth) * Math.min(1, dt * 2.5); rested += ((mate ? 1 : 0) - rested) * Math.min(1, dt * 1.5);      // the camera does not sway while there is a frame: it would sway with it
  if (!mate) return;
  v3.copy(j.seat); v3.z -= 8 * j.root.scale.x; v3.project(camera);
  const y = Math.max((1 - v3.y) / 2 * H + W * .006, brow + W * .006 + s * .911), right = !$('pad').hidden && y > $('pad').offsetTop ? W * .755 : W * .985, x = Math.max(W * .015 + s / 2, Math.min(right - s / 2, (v3.x + 1) / 2 * W));
  // once the aircraft has arrived in front; and it goes and comes in its place, so a close look of the camera does not drag it along
  mate.on = v3.z < 1 && !(shot?.near > 0) && y < foot + berth + W * (mate.on ? .12 : .035) && (mate.on || berth > want - W * .015);
  mate.box.style.opacity = mate.on ? 1 : 0;
  if (mate.on) mate.box.style.transform = `translate(${(x - s / 2).toFixed(2)}px,${(y - s * .934).toFixed(2)}px)`;
}
function framed(f, i, key) {
  const art = kind => el('img', { className: kind, src: asset(`assets/face_${kind}1.webp`), alt: '' }), [seen, line, fit] = person(f, i), box = el('div', { className: 'face' }, art('glow'), ...seen, art('frame'), art('shine'), art('ember'), line);
  box.style.setProperty('--s', FACE * 100); box.style.opacity = 0; $('faces').append(box); fit(box);
  return { box, key };
}
// How many points each country has, small, behind its aircraft's tail: so whoever gave sees what it came to, and how far the next one ahead is. A tag is a small
// relative of the medals: dark in its flag's own colour, with a thin light edge. While the column of flags is on they stand there, and for a close look they leave.
// It stands where its aircraft belongs, not where that rocks or rolls to: nothing of it moves until the aircraft itself flies elsewhere. And should a neighbour's
// wing or tag come where it stands, it gives way a little along its own flame, or aside.
const TAIL = 14, ROOM = 10, ASIDE = .008;           // how far behind the middle of its aircraft a tag stands and how much further back it may go, in the aircraft's own measure; a step to the side, in widths of the picture
const HULL = [[1.7, -8.4, -3], [5.5, -3.8, 3], [3.9, 3, 8.2]];         // an aircraft from above, for keeping clear of it: nose, wings, tail. Half its width, from, to
const hulls = new Float32Array(MAX * 12), stood = new Float32Array(MAX * 4);
let parted = -9;
function toned(colors) {                           // the flag's first real colour, as the edge of a tag and as its ground
  const k = new THREE.Color(), q = {}, c = colors.find(c => { k.set(c).getHSL(q, THREE.SRGBColorSpace); return q.s > .25 && q.l > .1 && q.l < .92; });
  if (!c) return ['#a9adb3', '#232427'];
  const s = Math.min(.68, q.s); let l = Math.min(.5, q.l);
  while (k.setHSL(q.h, s, l, THREE.SRGBColorSpace), .2126 * k.r + .7152 * k.g + .0722 * k.b < .18 && l < .8) l += .01;       // every edge as light as the others: a dark red and a dark blue too
  return ['#' + k.getHexString(), '#' + k.setHSL(q.h, s * .72, .115, THREE.SRGBColorSpace).getHexString()];
}
function screened(x, y, z) { v3.set(x, y, z).project(camera); v3.x = (v3.x + 1) / 2 * W; v3.y = (1 - v3.y) / 2 * H; return v3; }
function over(at, o, l, t, r, b) { return Math.max(0, Math.min(Math.min(r, at[o + 2]) - Math.max(l, at[o]), Math.min(b, at[o + 3]) - Math.max(t, at[o + 1]))); }      // how deep a box reaches into the one written at `o`
function part() {                                  // each tag's place among all the others
  const n = race.active.length;
  race.active.forEach((i, s) => HULL.forEach(([half, from, to], m) => {
    const j = jets[i], k = j.root.scale.x, o = s * 12 + m * 4; if (!j.tail) return void hulls.fill(-999, o, o + 4);
    screened(j.spot.x - half * k, j.spot.y, j.spot.z + from * k); hulls[o] = v3.x - 1; hulls[o + 1] = v3.y - 1;
    screened(j.spot.x + half * k, j.spot.y, j.spot.z + to * k); hulls[o + 2] = v3.x + 1; hulls[o + 3] = v3.y + 1;
  }));
  race.active.forEach((i, s) => {
    const j = jets[i], t = j.tail, put = s * 4; stood.fill(-999, put, put + 4); if (!t) return;
    const own = TAIL + 3 * (j.size - 1) / (BIG - 1), was = t.go;          // the leader's flame is longer: as far along it as on the others
    const w = t.wide * W / 2 + 1, h = t.tall * W / 2 + 1; let least = Infinity;
    for (let d = 0; d < ROOM * 4 && Math.ceil(d / 2) / 2 < least; d++) {          // nearest first: 0, half a step back, half a step ahead, and so on; ahead only as far as its own tail
      const far = own + Math.ceil(d / 2) / 2 * (d % 2 ? 1 : -1); if (far < TAIL - 3) continue;
      const { x, y } = screened(j.spot.x, j.spot.y, j.spot.z + far * j.root.scale.x);
      for (let side = -2; side <= 2; side++) {
        const at = x + side * ASIDE * W; let bad = 0;
        for (let m = 0; m < n; m++) if (m !== s) { for (let q = 0; q < 12; q += 4) bad += over(hulls, m * 12 + q, at - w, y - h, at + w, y + h); if (m < s) bad += 1.5 * over(stood, m * 4, at - w, y - h, at + w, y + h); }
        const cost = bad * 10 + Math.abs(far - own) + Math.abs(side) * 1.6 + Math.abs(far - was) * .1;       // where it is already, if that is as good
        if (cost < least) { least = cost; t.go = far; t.off = side * ASIDE; stood[put] = at - w; stood[put + 1] = y - h; stood[put + 2] = at + w; stood[put + 3] = y + h; }
      }
    }
  });
}
function tails(dt) {
  const on = $('tails') && $('pad').hidden && (race.phase === 'race' || race.phase === 'finish') && !(shot?.near > 0), sharp = Math.min(devicePixelRatio || 1, 3);
  jets.forEach((j, i) => {
    let t = j.tail;
    if (!on || !j.root.visible || !race.active.includes(i)) {
      if (t && !t.left) { t.left = clock; t.box.style.opacity = 0; } else if (t && (clock > t.left + .4 || clock < t.left)) { t.box.remove(); j.tail = null; }
      return;
    }
    const points = race.points[i];
    if (!t) {
      const box = $('tails').appendChild(el('b')), [edge, fill] = toned(COUNTRIES[i].colors); box.style.cssText = `--edge:${edge};--fill:${fill}`;
      t = j.tail = { box, points, text: '', wide: 0, tall: 0, go: TAIL, off: 0, far: 0, aside: 0, x: 0, y: 0, left: 0, lit: -9, bright: false }; parted = -9;
    } else if (t.left) { t.left = 0; t.box.style.opacity = 1; }
    if (t.points !== points || !t.text) {
      if (points - t.points >= WORTH && clock > t.lit + .8) t.lit = clock;       // a gift lights it up for a moment; a like or a word does not
      const text = short(t.points = points);
      if (t.text !== text) { t.box.textContent = t.text = text; t.wide = t.box.offsetWidth / W; t.tall = t.box.offsetHeight / W; }
    }
    const bright = clock >= t.lit && clock < t.lit + .15; if (t.bright !== bright) t.box.classList.toggle('lit', t.bright = bright);
  });
  if (!on) return;
  if (clock > parted + .2 || clock < parted) { parted = clock; part(); }
  for (const i of race.active) {
    const j = jets[i], t = j.tail; if (!t || t.left) continue;
    const k = t.far ? Math.min(1, dt * 4) : 1; if (k === 1) t.box.style.opacity = 1; t.far += (t.go - t.far) * k; t.aside += (t.off - t.aside) * k;
    screened(j.spot.x, j.spot.y, j.spot.z + t.far * j.root.scale.x);
    const x = v3.x + (t.aside - t.wide / 2) * W, y = v3.z > 1 ? 2 * H : v3.y - t.tall / 2 * W;                // out of the picture while it is behind the camera
    if (Math.abs(x - t.x) * sharp < .7 && Math.abs(y - t.y) * sharp < .7) continue;                            // on whole dots of the screen, so the digits stay crisp, and never to and fro between two
    t.x = Math.round(x * sharp) / sharp; t.y = Math.round(y * sharp) / sharp; t.box.style.transform = `translate(${t.x}px,${t.y}px)`;
  }
}
// The camera sways a little: the leader follows it slowly, so its nose stays at the very top wherever it flies.
function atTop(dt) {
  const j = jets[lead];
  if (race.phase !== 'race' || shot?.near > .05 || !j?.root.visible || Math.abs(j.vz) >= 6 || Math.abs(j.z - FRONT * CLOSER) >= 12) return;
  nudge = Math.max(-14, Math.min(14, nudge + (noseOf(j) - foot - berth - W * GAP) / W * 120 * Math.min(.05, dt)));
}
// how far down the screen its nose is; its own place, also while it flies a figure
function noseOf(j) { v3.copy(j.seat); v3.z -= 8 * j.root.scale.x; return (1 - v3.project(camera).y) / 2 * H; }
let shoutTimer, lastLead = -9, lastFull = -9, lastShout = -9;
function shout(country, name, points) { lastShout = clock; showBanner(...(name ? [el('bdi', { textContent: name }), ' يطلق ' + COUNTRIES[country].name] : [COUNTRIES[country].name + ' تنطلق ']), flag(country), el('bdi', { dir: 'ltr', textContent: '+' + num(points) })); }      // support the host gives from the second phone has no name
/** Support that was put right: the aircraft it now sends off flies in the name of whoever gave it. */
function flew(name, country) { if (!['countdown', 'race'].includes(race.phase) || !race.active.includes(country)) return; lastShout = clock; showBanner(flag(country), el('bdi', { textContent: name }), ' أطلق ' + COUNTRIES[country].name); }
function announce(country, text) { showBanner(...(country >= 0 ? [flag(country), COUNTRIES[country].name + ' '] : []), text); }
// During a race the first aircraft flies at the very top: the board stands beside it, on the side with more room, clear of the column of flags.
let board = null;
function beside(dt) {
  const b = $('banner'), j = race.phase === 'race' && lead >= 0 && jets[lead]?.root.visible && jets[lead].sx > 0 ? jets[lead] : null, L = W * .02, R = W * .75;
  if (b.hidden) return;
  if (!j) { if (board !== 0) { board = 0; b.style.transform = ''; } return; }
  if (!board) { b.style.transform = ''; board = { wide: b.offsetWidth, mid: b.offsetLeft + b.offsetWidth / 2, left: j.sx > (L + R) / 2 }; }
  const from = board.left ? L : j.sx + W * .1, to = board.left ? j.sx - W * .1 : R, s = Math.min(1, Math.max(.55, (to - from) / board.wide));
  const x = Math.max(L + board.wide * s / 2, Math.min(R - board.wide * s / 2, (from + to) / 2)) - board.mid;
  board.x = board.x === undefined ? x : mix(board.x, x, Math.min(1, dt * 6)); board.s = board.s === undefined ? s : mix(board.s, s, Math.min(1, dt * 6));
  b.style.transform = `translateX(${board.x.toFixed(1)}px) scale(${board.s.toFixed(3)})`;
}
function showBanner(...kids) {
  $('banner').replaceChildren(...kids);
  $('banner').hidden = false; board = null;
  clearTimeout(shoutTimer);
  shoutTimer = setTimeout(() => { $('banner').hidden = true; }, 2600);
}

function phase(p) {
  cut(p);
  $('podium').hidden = p !== 'podium';
  $('stage').classList.toggle('won', p === 'podium');
  $('count').hidden = p !== 'countdown';
  if (p === 'wait') awake();
  if (p === 'lobby') { keepWins(); tally(); }
  $('pops').hidden = $('feed').hidden = p === 'podium';
  view();
  $('go').textContent = p === 'lobby' ? 'ابدأ السباق' : p === 'wait' ? 'انطلق الآن' : 'أوقف السباق';
  if (p === 'lobby' || p === 'wait') { startGate.visible = endGate.visible = false; }
  if (p === 'countdown') { startGate.visible = true; endGate.visible = false; lastTick = 0; $('count').replaceChildren(); awake(); }
  if (p === 'race') { lastLead = clock; beep(1100, .5); flyBy(.6); jets.forEach((j, i) => { j.boost = 1.6; j.cheered = race.points[i] > 0; j.moved = false; j.armed = j.charge = 0; j.firedAt = -9; }); }
  if (p === 'finish') keepWins();                  // at once: the game may be closed before the winner's show
  if (p === 'finish') { const j = jets[race.ranking()[0]]; if (show?.moves && !CALM && j?.ready && Math.max(...race.points) > 0) start(j, 'double');       // a victory roll towards the line
    endGate.visible = true; endGate.position.z = -SPEED * 3 + (jets[lead]?.z ?? 0) + 84 * (20 + Math.max(74, crew * 23 + 10)) / 282; beep(880, .25); beep(1100, .5, .25); }
  if (p === 'podium') podium();
}

function podium() {
  const { winner, points } = race.result;
  keepWins();
  tally();
  const next = el('footer', { textContent: race.settings.autoNext ? (race.settings.launch === 'off' ? 'السباق القادم بعد لحظات' : '') : 'شكراً لكل من شجّع' });
  if (winner < 0) {
    $('podium').replaceChildren(el('div', { className: 'crown' }, el('h1', {}, gold('nobody', 'لا فائز')), el('b', { textContent: 'لم تحصل أي دولة على تشجيع' }), el('div', { className: 'card' }, next)));
    return;
  }
  const c = COUNTRIES[winner], { from, to } = race.result.xp[winner];
  climb = climber(winner, from, to);
  parts = {
    crown: el('div', { className: 'crown' }, el('h1', {}, el('img', { className: 'cup', src: asset('assets/ui_trophy.webp'), alt: 'الفائز بالسباق' }), gold(c.id, c.name), flag(winner), digits(num(points[winner]))), climb.node),
    card: el('div', { className: 'card' }, el('ol', {}, ...race.result.heroes.map(h =>
      el('li', {}, el('img', { src: asset(`assets/ui_medal${h.place}.webp`), alt: h.place }), flag(h.country), el('div', {}, el('span', { textContent: COUNTRIES[h.country].name }), el('bdi', { textContent: h.name })), rise(h.country)))), next),
  };
  onNow = '';
  jets.forEach(j => { j.tip = null; });
  for (const w of wings) scene.remove(w);
  const j = jets[winner];
  wings = CALM ? [] : [0, 1, 2, 3].map(() => { const w = j.root.clone(); shade(w.children[4]); w.userData = { fire: w.children[j.root.children.indexOf(j.fire)] }; w.children.slice(-j.trails.length).forEach(t => { t.visible = false; }); w.visible = false; scene.add(w); return w; });
  wonAt = clock;
  [523, 659, 784, 1047].forEach((hz, k) => beep(hz, k === 3 ? .9 : .25, k * .16, .16));
}
// The winner's points are counted into its level in front of everyone: a full level opens the next one and the rest goes on.
let climb = null;
// The level on the winner's board: a pilot's wings around a shield, made in Blender, another for every ten levels.
const rank = n => { const e = el('span', { className: 'rank' }, el('b', { textContent: n })); e.style.setProperty('--rank', `url("${asset(`assets/ui_rank${Math.floor(n / 10)}.webp`)}")`); return e; };
function climber(i, from, to) {
  const a = levelOf(from), b = levelOf(to), frac = (xp, n) => n >= LAST ? 1 : (xp - need(n)) / step(n), start = a + frac(from, a), end = b + frac(to, b), time = 3 + Math.min(5, (b - a) * .8);
  const now = el('div'), bar = el('div', { className: 'bar' }), count = el('bdi', { dir: 'ltr' }), line = el('p'), next = el('div');
  bar.append(count);
  let level = 0, last = '';
  return {
    node: el('div', { className: 'climb' }, el('div', { className: 'lane' }, now, bar, next), line),
    at(t) {                                        // seconds since the win
      const k = Math.min(1, Math.max(0, (t - 2.5) / time)), done = k === 1, at = start + (end - start) * k, n = done ? b : Math.min(b, Math.floor(at));
      if (n !== level) {
        const up = level && n > level;
        level = n;
        const mark = rank(n);
        now.replaceChildren(mark);
        next.replaceChildren(rank(Math.min(LAST, n + 1))); next.classList.toggle('peak', n >= LAST);
        if (up) { mark.classList.add('up'); [523, 659, 784, 1047].forEach((hz, m) => beep(hz, m === 3 ? .5 : .14, m * .09, .12)); }
      }
      const part = n >= LAST ? 1 : done ? frac(to, n) : Math.max(0, at - n), text = n >= LAST ? 'أعلى ليفل' : `${num(part * step(n))} / ${num(step(n))}`;
      if (text === last && !done) return;
      last = count.textContent = text;
      bar.style.setProperty('--part', part.toFixed(4));
      const news = !done ? `+${num(to - from)} نقطة لليفل` : a >= LAST ? 'في أعلى ليفل' : b >= LAST ? 'وصلت أعلى ليفل' : Math.floor(b / 10) > Math.floor(a / 10) ? `دخلت ليفل ${b} وفتحت: ${PERKS[Math.floor(b / 10)]}` : b > a ? `دخلت ليفل ${b} ومعها ${num(to - need(b))} نقطة` : `باقي ${num(need(b + 1) - to)} نقطة على ليفل ${b + 1}`;
      if (line.textContent !== news) line.replaceChildren(...news.split(/([+\d,]+)/).map((x, k) => k % 2 ? el('b', { dir: 'ltr', textContent: x }) : x));      // its numbers in gold
    },
  };
}
// The films of the last page, one for one, two or three supporters: fetched while the winner has its show, so that it starts at once.
const reels = {};
async function roll(n) {
  if (!n || CALM || reels[n]) return;
  (roll.still ??= new Image()).src = asset(`assets/film_still${n}.webp`);
  try { const r = await fetch(asset(`assets/film_seal${n}.mp4`)); if (r.ok) reels[n] = URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'video/mp4' })); } catch { /* the page stands without it */ }
}
// The podium in parts: the winner's display, a light one for the second and the third, the results, and last a page for the best supporters of the three.
let parts = {}, onNow = '', wings = [];
function nextAct(act) {
  const name = act.part + (act.i ?? '');
  if (name === onNow) return;
  onNow = name;
  const winner = race.result.winner;
  if (act.part === 'salute') {
    const { country, place } = act.hero, c = COUNTRIES[country];
    paintParty(c.colors);
    display('salute');
    drones.paint(flag(country));
    flyBy(.35);
    $('podium').replaceChildren(el('div', { className: 'also' }, el('img', { src: asset(`assets/ui_medal${place}.webp`), alt: '' }), el('div', {}, el('p', { textContent: place === 2 ? 'المركز الثاني' : 'المركز الثالث' }), el('b', {}, c.name, flag(country)))));
  } else if (act.part === 'page') {
    // a film made with Remotion (gift/src/Seal.tsx) of the three frames of Blender coming down like seals, the bronze one first and the gold one last;
    // it is the same for everybody: each supporter's picture and name are laid into the frames here, once theirs has come to rest
    const all = race.result.heroes, n = all.length, last = .85 * (n - 1) + (n > 1 ? .1 : 0), boxes = all.map((h, k) => {
      const [seen, line, fit] = person(h, h.country), at = k ? .85 * (n - 1 - k) : last;
      const box = el('div', { className: 'spot at' + (k + 1) }, el('div', { className: 'hole' }, ...seen), line, el('small', {}, el('img', { src: asset(`assets/ui_medal${h.place}.webp`), alt: h.place }), COUNTRIES[h.country].name, flag(h.country)));
      box.style.setProperty('--at', at + 's');
      box.firstChild.style.maskImage = box.firstChild.style.webkitMaskImage = `url(${asset('assets/face_hole.webp')})`;      // the picture stays behind the lion and the leaves
      return { box, fit, at };
    });
    const still = () => el('img', { className: 'reel', src: asset(`assets/film_still${n}.webp`), alt: '' }), stand = el('div', { className: 'stand of' + n }, ...boxes.map(b => b.box)), page = el('div', { className: 'seal' }, stand);
    let begun = false;
    const begin = moving => {
      if (begun || !page.isConnected) return;
      begun = true; page.classList.add(moving ? 'on' : 'rest');
      if (moving) boxes.forEach(b => sealed(b.at, b.at === last ? 1 : .5)); else boom(.6);
      [784, 988, 1175].forEach((hz, k) => beep(hz, k === 2 ? .7 : .2, (moving ? last + 1.1 : .1) + k * .13, .12));
    };
    $('podium').replaceChildren(page);
    boxes.forEach(b => b.fit(b.box));
    if (CALM || !reels[n]) { stand.prepend(still()); begin(false); }
    else {
      const reel = el('video', { className: 'reel', src: reels[n], muted: true, playsInline: true }), fail = () => { if (!begun) { reel.replaceWith(still()); begin(false); } };
      reel.setAttribute('muted', ''); reel.setAttribute('playsinline', '');
      reel.addEventListener('playing', () => begin(true), { once: true }); reel.addEventListener('error', fail, { once: true });
      stand.prepend(reel); reel.play().catch(fail); setTimeout(fail, 900);       // a phone that will not play it shows the same page at rest
    }
  } else {
    parts.crown.style.setProperty('--wait', act.part === 'show' ? '1s' : '0s');   // first the aircraft, then the board
    if (act.part === 'show') drones.paint(flag(winner));
    if (act.part === 'show') roll(race.result.heroes.length);
    paintParty(COUNTRIES[winner].colors);
    display(act.part === 'show' ? 'show' : 'rest');
    if (act.part === 'show') parts.card.remove(); else parts.crown.append(parts.card);      // the results open inside the same board
    if (parts.crown.parentNode !== $('podium') || $('podium').children.length > 1) $('podium').replaceChildren(parts.crown);
  }
}
// A country's level, with a colour of its own from every tenth: bronze, silver, gold, royal and, at the very top, legend.
const badge = (i, up = false, level = race.levels[i]) => el('b', { className: 'lv ' + ['bronze', 'silver', 'goldlv', 'royal', 'legend'][Math.floor(level / 10)], dir: 'ltr', textContent: `LV ${level}${up ? ' ▲' : ''}` });
// ▲: its points of this race lifted it; beside it, how many they were
const rise = i => { const x = race.result.xp[i]; const up = levelOf(x.to) > levelOf(x.from); return el('span', { className: 'rise' }, ...up ? [badge(i, true)] : [], el('small', { dir: 'ltr', textContent: '+' + short(x.to - x.from) })); };
/** The three that came first most often, above everything: medal, flag and how many times. */
const MEDALS = [['#ffe14a', '#46400f', '#d8322c', '#8f1713', '#f7b733', '#c9801a'], ['#d4d4d4', '#383838', '#3fa9e8', '#1d5fa8', '#d3d6da', '#8b9098'], ['#c98345', '#38240e', '#46b53c', '#1f7320', '#ee8a50', '#b2562a']];
const medal = (n, [, , band, back, disc, rim]) => `<svg viewBox="0 0 64 64" aria-hidden="true"><g stroke="#0b0906" stroke-width="5" stroke-linejoin="round"><path d="M14 4h36L38 32H26z"/><path d="M4 4h16l20 30-10 8z"/><path d="M60 4H44L24 34l10 8z"/><circle cx="32" cy="45" r="15.5"/></g><path d="M14 4h36L38 32H26z" fill="${back}"/><path d="M4 4h16l20 30-10 8z" fill="${band}"/><path d="M9.5 4h5l20.5 33-3 2.500z" fill="#fff"/><path d="M60 4H44L24 34l10 8z" fill="${band}"/><path d="M54.5 4h-5L29 37l3 2.500z" fill="#fff"/><circle cx="32" cy="45" r="15.5" fill="${disc}"/><circle cx="32" cy="45" r="11.5" fill="none" stroke="${rim}" stroke-width="2"/><text x="32" y="51.5" text-anchor="middle" font-family="Tajawal,sans-serif" font-weight="700" font-size="18" fill="${rim}" stroke="${rim}">${n}</text></svg>`;
function medals() {
  const on = !BEASTS, best = COUNTRIES.map((_, i) => i).filter(i => race.wins[i] > 0).sort((a, b) => race.wins[b] - race.wins[a] || race.xp[b] - race.xp[a]);      // as often: the higher level first
  $('stage').classList.toggle('medals', on); $('medals').hidden = !on;
  if (on) $('medals').replaceChildren(...MEDALS.map((m, n) => { const i = best[n], box = el('div', { innerHTML: medal(n + 1, m) }); box.style.cssText = `--edge:${m[0]};--fill:${m[1]}`; if (i >= 0) box.append(Object.assign(flag(i), { loading: 'eager' }), el('b', { className: race.wins[i] > 999 ? 'long' : '', textContent: short(race.wins[i]) })); return box; }));
}
function tally() {
  medals();
  const won = COUNTRIES.map((_, i) => i).filter(i => race.wins[i] > 0 || race.xp[i] > 0).sort((a, b) => race.xp[b] - race.xp[a] || race.wins[b] - race.wins[a]);
  $('tally').replaceChildren(...(won.length ? won.map(i => el('li', {}, flag(i), COUNTRIES[i].name, badge(i), el('b', { textContent: race.wins[i] }))) : [el('li', { textContent: 'لم يفز أحد بعد' })]));
}

/* ---------- sound ---------- */
let audio, out, hum, engine, engines;       // out: where every sound but the songs goes
// Three controls of the host's: the aircraft and the rest of the game, the leader's song, and the commentator of the rehearsal.
const MIX = { fx: 50, song: 75, talk: 70 }, mixer = {};
const mixed = k => store.get('mix.' + k, MIX[k]), power = k => k === 'talk' ? (mixed(k) / MIX.talk) ** 2 * .85 : (mixed(k) / 100) ** 2;       // the voice at its middle setting is as loud as one at a microphone
function setMix(k, v) {
  store.set('mix.' + k, v);
  document.querySelectorAll(`[data-mix=${k}]`).forEach(r => { r.value = v; });
  mixer[k]?.gain.setTargetAtTime(power(k), audio.currentTime, .05);
}
function wake() {
  if (!$('sound').checked) return;
  if (audio) { motors(); return; }
  try {
    audio = new (window.AudioContext ?? window.webkitAudioContext)();
    // the silent switch of an iPhone mutes a page's sounds unless it says it is playing media; the player in awake() says it on an older one
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    // The host talks over the game: all it plays has room cut out of it where a voice is understood
    for (const k in MIX) { mixer[k] = audio.createGain(); mixer[k].gain.value = power(k); }
    out = mixer.fx;
    const speech = audio.createBiquadFilter(), body = audio.createBiquadFilter();
    speech.type = body.type = 'peaking';
    speech.frequency.value = 2400; speech.Q.value = .55; speech.gain.value = -9;
    body.frequency.value = 480; body.Q.value = .8; body.gain.value = -4;
    mixer.fx.connect(speech); mixer.song.connect(speech);
    speech.connect(body).connect(audio.destination);
    songs.out = mixer.song;
    const top = audio.createDynamicsCompressor();     // turned up, the voice gets fuller and does not crackle
    Object.entries({ threshold: -6, knee: 4, ratio: 12, attack: .002, release: .12 }).forEach(([k, v]) => { top[k].value = v; });
    mixer.talk.connect(top).connect(audio.destination);
    hum = audio.createGain();
    hum.gain.value = 0;
    engines = audio.createDynamicsCompressor();     // several going by at once stay below the song
    Object.entries({ threshold: -16, knee: 6, ratio: 8, attack: .01, release: .3 }).forEach(([k, v]) => { engines[k].value = v; });
    const level = audio.createGain();
    level.gain.value = .6;                           // a browser's compressor also makes everything louder
    engines.connect(level).connect(out);
    hum.connect(engines);
    motors();
  } catch { audio = null; }
}
// Real F-35 engines: the steady roar, and one going by. If they did not arrive, the next touch asks again.
function motors() {
  if (engine) return;
  motors.busy ??= Promise.all((BEASTS?.sounds ?? ['assets/pass.mp3', 'assets/engine.mp3']).map(async n => audio.decodeAudioData(await (await fetch(asset(n))).arrayBuffer()))).then(([pass, roar]) => {
    flyBy.sound = pass;
    engine = audio.createBufferSource();
    Object.assign(engine, { buffer: roar, loop: true, loopStart: .2, loopEnd: 9.2 });      // the copy at the end hides the gap a compressed file starts with
    engine.connect(hum);
    engine.start(0, .2);
  }).catch(() => {}).finally(() => { motors.busy = null; });
}
async function trySound() {
  const tell = text => { $('soundNote').textContent = text; };
  if (!$('sound').checked || !$('engine').checked) return tell('الصوت مقفل. فعّل «الصوت» و«صوت محركات الطائرات» ثم حاول مرة ثانية.');
  wake(); awake();
  tell('لحظة…');
  await Promise.race([motors.busy, new Promise(r => setTimeout(r, 8000))]);
  for (let n = 0; n < 10 && audio?.state !== 'running'; n++) await new Promise(r => setTimeout(r, 100));
  if (audio?.state !== 'running') return tell('الجوال يمنع الصوت الآن. المس الزر مرة ثانية، وإذا بقي كذا أغلق اللعبة وافتحها.');
  if (!flyBy.sound) return tell('لم يصل ملف الصوت. تأكد من الإنترنت ثم حاول مرة ثانية.');
  flyBy.next = 0;
  flyBy(1);
  tell('الصوت يعمل الآن. إذا لم تسمعه فارفع صوت الجوال وألغِ الوضع الصامت.');
}
function boom(vol) {                                 // a shell going off: a burst of low noise
  if (audio?.state !== 'running' || !$('sound').checked) return;
    const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
  s.buffer = noise(); s.playbackRate.value = .5 + Math.random() * .4;
  f.type = 'lowpass'; f.frequency.value = 700 + Math.random() * 900;
  g.gain.value = vol * .55;
  s.connect(f).connect(g).connect(out);
  s.start();
}
function sealed(wait, strength) {                    // a heavy golden seal: the air as it falls, the blow, and the metal ringing on
  if (audio?.state !== 'running' || !$('sound').checked) return;
  const after = .42, t = audio.currentTime + wait, hit = t + after, all = audio.createGain(), voice = (node, from, points, stop) => { const g = audio.createGain(); g.gain.setValueAtTime(.0001, from); for (const [at, v] of points) g.gain.exponentialRampToValueAtTime(v, from + at); node.connect(g).connect(all); return stop; };
  all.gain.value = strength; all.connect(out);
  const air = audio.createBufferSource(), band = audio.createBiquadFilter(); air.buffer = hiss(); band.type = 'bandpass'; band.Q.value = 1.1; band.frequency.setValueAtTime(300, t); band.frequency.exponentialRampToValueAtTime(2600, hit);
  voice(air.connect(band), t, [[after * .92, .30], [after + .03, .0001]]); air.start(t); air.stop(hit + .05);
  const blow = audio.createBufferSource(), low = audio.createBiquadFilter(); blow.buffer = noise(); blow.playbackRate.value = .75; low.type = 'lowpass'; low.frequency.setValueAtTime(3200, hit); low.frequency.exponentialRampToValueAtTime(260, hit + .22);
  voice(blow.connect(low), hit, [[.004, .5], [.55, .0001]]); blow.start(hit); blow.stop(hit + .6);
  const body = audio.createOscillator(); body.frequency.setValueAtTime(190, hit); body.frequency.exponentialRampToValueAtTime(58, hit + .24); voice(body, hit, [[.012, .42], [.5, .0001]]); body.start(hit); body.stop(hit + .55);
  [[418, .11, 2.6], [631, .08, 2.2], [1153, .06, 1.8], [1702, .04, 1.3], [2610, .025, .8]].forEach(([hz, v, long]) => { const o = audio.createOscillator(); o.frequency.value = hz; voice(o, hit, [[.02, v], [long, .0001]]); o.start(hit); o.stop(hit + long + .05); });
}
const noise = () => noise.made ??= (() => { const b = audio.createBuffer(1, audio.sampleRate, audio.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 5; return b; })();
const hiss = () => hiss.made ??= (() => { const b = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate), d = b.getChannelData(0); let low = 0; for (let i = 0; i < d.length; i++) { low += (Math.random() * 2 - 1 - low) * .35; d[i] = low * 1.6; } return b; })();      // two seconds of even, soft noise
const loud = () => audio?.state === 'running' && $('sound').checked && $('engine').checked;
const pan = x => { const p = audio.createStereoPanner(); p.pan.value = Math.max(-.6, Math.min(.6, x / 40)); p.connect(out); return p; };
function clack(x) {                                 // a missile let go: the latch, and the rail ringing
  if (!loud()) return;
  const t = audio.currentTime, side = pan(x), s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain(), o = audio.createOscillator(), og = audio.createGain();
  s.buffer = noise(); s.playbackRate.value = 2.4; f.type = 'bandpass'; f.frequency.value = 2100; f.Q.value = 2.5;
  g.gain.setValueAtTime(.3, t); g.gain.exponentialRampToValueAtTime(.001, t + .09);
  s.connect(f).connect(g).connect(side); s.start(t); s.stop(t + .12);
  o.type = 'triangle'; o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(70, t + .16);
  og.gain.setValueAtTime(.22, t); og.gain.exponentialRampToValueAtTime(.001, t + .2);
  o.connect(og).connect(side); o.start(t); o.stop(t + .22);
}
function rocket(x) {                                // a motor lighting: a crack, a deep thump, then a roar that tears away ahead and falls in pitch
  if (!loud()) return;
  const t = audio.currentTime, side = pan(x), part = (buffer, rate, type, q) => { const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain(); s.buffer = buffer; s.playbackRate.setValueAtTime(rate, t); f.type = type; f.Q.value = q; s.connect(f).connect(g).connect(side); return { s, f, g }; };
  const crack = part(noise(), 3, 'highpass', .7), roar = part(hiss(), 1.25, 'bandpass', .9), air = part(hiss(), 1.6, 'highpass', .5), thump = audio.createOscillator(), tg = audio.createGain();
  crack.f.frequency.value = 2600; crack.g.gain.setValueAtTime(.5, t); crack.g.gain.exponentialRampToValueAtTime(.001, t + .07);
  roar.f.frequency.setValueAtTime(2400, t); roar.f.frequency.exponentialRampToValueAtTime(900, t + .45); roar.f.frequency.exponentialRampToValueAtTime(210, t + 1.9);
  roar.s.playbackRate.exponentialRampToValueAtTime(.5, t + 1.9);                                  // it runs away: lower as it goes
  roar.g.gain.setValueAtTime(.001, t); roar.g.gain.exponentialRampToValueAtTime(.95, t + .05); roar.g.gain.exponentialRampToValueAtTime(.5, t + .5); roar.g.gain.exponentialRampToValueAtTime(.001, t + 1.95);
  air.f.frequency.setValueAtTime(4200, t); air.g.gain.setValueAtTime(.001, t); air.g.gain.exponentialRampToValueAtTime(.2, t + .04); air.g.gain.exponentialRampToValueAtTime(.001, t + 1.1);
  thump.type = 'sine'; thump.frequency.setValueAtTime(130, t); thump.frequency.exponentialRampToValueAtTime(42, t + .5);
  tg.gain.setValueAtTime(.001, t); tg.gain.exponentialRampToValueAtTime(.7, t + .02); tg.gain.exponentialRampToValueAtTime(.001, t + .6);
  thump.connect(tg).connect(side);
  crack.s.start(t); crack.s.stop(t + .1); roar.s.start(t, Math.random() * .5); roar.s.stop(t + 1.98); air.s.start(t, Math.random() * .5); air.s.stop(t + 1.15); thump.start(t); thump.stop(t + .65);
}
function flyBy(vol, x = 0) {                        // an aircraft tearing past, heard from its side of the picture
  if (audio?.state !== 'running' || !flyBy.sound || !$('sound').checked || !$('engine').checked || clock < (flyBy.next ?? 0)) return;
  flyBy.next = clock + (BEASTS ? 5 : 1.4);                         // many at once would only be noise
  const s = audio.createBufferSource(), g = audio.createGain(), side = audio.createStereoPanner?.();
  s.buffer = flyBy.sound; s.playbackRate.value = .92 + Math.random() * .2;
  g.gain.value = vol;
  if (side) { side.pan.value = Math.max(-.7, Math.min(.7, x / 40)); s.connect(g).connect(side).connect(engines); } else s.connect(g).connect(engines);
  s.start();
}
function beep(hz, len, delay = 0, vol = .12) {
  if (audio?.state !== 'running' || !$('sound').checked || (!delay && clock < beep.next)) return;   // a silenced phone must not save them up
  if (!delay) beep.next = clock + .08;
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + delay;
  o.frequency.value = hz; o.type = 'triangle';
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
  o.connect(g).connect(out);
  o.start(t); o.stop(t + len);
}

beep.next = 0;

const songs = new Songs(asset);

/* ---------- frame loop ---------- */
let W = 0, H = 0, clock = 0, lastTick = 0;
const iPhone = /iPhone|iPad|iPod/.test(navigator.userAgent) || /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
const SHARP = 2.5;                                 // the picture stays this sharp on every phone, always: the host wants the shine, so nothing here lowers it
// a page in the iPhone's browser begins below the clock, and the stream shows that strip too: so much less is left to keep clear for TikTok's buttons
if (/iPhone/.test(navigator.userAgent) && !navigator.standalone && window === window.top) document.documentElement.style.setProperty('--strip', (screen.height > 800 ? 47 : 20) + 'px');
// Opened from its icon it begins below the clock too. There the medals alone go up by as much, to the line where TikTok's buttons end (so the host drew it); all else stays where it is
let lift = 0;
function raise3() {
  const clockBar = navigator.standalone && window === window.top ? screen.height - innerHeight : 0;
  lift = clockBar > 0 && clockBar < 70 ? clockBar : 0; document.documentElement.style.setProperty('--lift', lift + 'px');
}
raise3(); addEventListener('resize', raise3);
function fit() {
  const s = $('stage'), w = s.clientWidth, h = s.clientHeight;
  if (w === W && h === H) return;
  W = w; H = h;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, SHARP));
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  // taller phones see more sky and sand, never fewer aircraft
  camera.fov = 2 * Math.atan(Math.tan(25 * Math.PI / 180) * Math.max(1, 9 / 16 / camera.aspect)) * 180 / Math.PI;
  camera.updateProjectionMatrix();
}
const v3 = new THREE.Vector3(), back = new THREE.Vector3();
const EYE = new THREE.Vector3(), LOOK = new THREE.Vector3();
// the camera steps back as aircraft join; `crew` follows their number smoothly
let crew = race.active.length, CLOSER = 1, FRONT = -44, REAR = 50, measured = 0, under = .16, foot = 0, lowered = 0, nudge = 0, lead = -1;   // lead: whose aircraft is first, -1 before anyone has points
function frameCrew(dt) {
  crew += (race.active.length + (lead < 0 ? 0 : .8) - crew) * Math.min(1, dt * 1.8);
  CLOSER = Math.max(.62, Math.min(1, (crew + 3) / 13));
  EYE.set(0, 158 * CLOSER, 128 * CLOSER); LOOK.set(0, 0, 0);
  // how far ahead there is room: a leader's nose just below what TikTok covers, whatever the height of the screen
  if (clock > measured || !H) { measured = clock + 1; foot = H ? $('slot').getBoundingClientRect().top - $('stage').getBoundingClientRect().top : 0; under = H ? (foot + (race.phase === 'race' ? 0 : $('slot').offsetHeight) + W * GAP) / H : .14; }
  if (H && clock === measured - 1 && $('medals').offsetHeight) lowered = ($('slot').getBoundingClientRect().top - $('medals').getBoundingClientRect().top - lift) / H;
  if (H && clock === measured - 1) brow = $('medals').offsetHeight ? $('medals').getBoundingClientRect().bottom - $('stage').getBoundingClientRect().top : foot;
  const up = Math.atan((1 - 2 * (under + berth / H - .004 - .055)) * Math.tan(camera.fov * Math.PI / 360)), nose = EYE.z - (EYE.y - 20) / Math.tan(Math.max(.3, Math.atan2(EYE.y, EYE.z) - up));
  FRONT = Math.max(-170, Math.min(20, (nose + 11 - nudge) / CLOSER));
  // as far as the medals and the frame push the leader down the picture, so far down goes the last: the course between them stays as long as it was
  const down = Math.atan2(EYE.y, EYE.z), low = Math.tan(Math.atan2(EYE.y - 20, EYE.z - 50 * CLOSER) - down) + 2 * (lowered + berth / H) * Math.tan(camera.fov * Math.PI / 360);
  REAR = lowered ? (EYE.z - (EYE.y - 20) / Math.tan(down + Math.atan(low))) / CLOSER : 50;
  lanes.position.x += ((race.active.length % 2 ? LANE / 2 : 0) - lanes.position.x) * Math.min(1, dt * 1.8);
}
frameCrew(1);
const eye = EYE.clone(), look = LOOK.clone(), eyeTo = eye.clone(), lookTo = look.clone(), aim = look.clone();
let offset = '', quick = false, hard = false, before = '', pose = null, turns = 0, slide = 0, aside = 0, shown = '', cutAt = -9, home = null, flying = false, night = 0, pace = 1;
function cut(p) {                                   // a new shot starts from the picture on screen now
  hard = before === 'podium' && p !== 'podium' && flying && !!home; before = p;      // but after the win, high in the sky, the course is simply there: behind a short fade
  if (hard) {
    fireworks.clear(); dyed.clear(); night = 0;
    const row = p === 'wait' || p === 'lobby' ? 0 : REAR * CLOSER;
    for (const j of Object.values(jets)) { if (j.flew) j.z = row; j.x = j.puffs = j.flank = null; j.vz = j.nearer = j.off = j.sum = 0; j.size = 1; j.move = j.tip = null; j.mates?.forEach(m => { m.visible = false; }); }
  }
  if (p !== 'podium' && p !== 'countdown' && p !== 'race' && p !== 'lobby' && p !== 'wait') return;
  eye.copy(camera.position); look.copy(aim);
  quick = p === 'countdown' && race.left <= LAUNCH;      // started by a supporter: straight from the line-up to the view of the course, in one move
  cutAt = clock; home = null; rockets = []; flying = !!show && !CALM;
}

// How far down the picture a point is, 0 at the top and 1 at the bottom, before the picture is moved up or down.
const spotOn = new THREE.Vector3(), seenAt = p => { spotOn.copy(p); camera.updateMatrixWorld(); spotOn.project(camera); return spotOn.z > 1 ? .39 : (1 - spotOn.y) / 2 - slide; };
// Put an aircraft on one of the paths keyed in Blender; the mirrored one flies on the other side.
const turned = new THREE.Quaternion(), facing = new THREE.Matrix4();
function fly(root, path, act, mirror) {
  const secs = path === 'rest' ? Math.min(act.t, 11.9) : act.t;
  follow(show[path], show.fps, secs, back);
  follow(show[path + 'Turn'], show.fps, secs, turned);
  if (path === 'outer') back.x = show.middle + (back.x - show.middle) * .82;      // the outer two inside the picture
  if (mirror) { back.x = 2 * show.middle - back.x; turned.y *= -1; turned.z *= -1; }
  root.position.copy(home).add(back);
  root.quaternion.copy(turned);
}
// The winner's three flights are one: each takes over the place, the speed, the turn and the roll the last one ended with, if that was in the picture.
const relative = new THREE.Quaternion(), facingNow = new THREE.Quaternion(), rolled = new THREE.Quaternion(), LEVEL = new THREE.Quaternion(), AXIS = new THREE.Vector3(0, 0, 1);
const glide = new THREE.Vector3();       // the climb of the show dies away, camera and all, instead of stopping dead
let updraft = 0, fall = 0;                           // the aircraft itself seems to climb on: what the camera loses, the air takes over, and the smoke goes on streaming down as it did
function carry(act) {
  if (act.part === 'show' || pose?.part !== 'show' || CALM) return;
  const end = (path, i) => v3.fromArray(show[path][i + 1]).sub(back.fromArray(show[path][i])).multiplyScalar(show.fps);
  glide.copy(end('winEye', show.winEye.length - 2)).sub(end('restEye', 0));
  updraft = glide.y;
}
// The light show of the second and the third: it climbs in from below, hangs there before its flag swinging softly, and pulls away over the right.
// `off`: the one before it, leaving.
function light(r, t, off) {
  const come = off ? 0 : 1 - soft(t / 1.5), in_ = off ? 0 : soft(t / 1.6), swing = t * 1.9, u = off ? t : Math.max(0, t - 3);
  r.position.fromArray(show.jet.at(-1)).add(home);
  r.position.x += in_ * 4.5 * Math.sin(swing) + 26 * u * u - 16 * come; r.position.y += in_ * 3 * Math.sin(swing * .5) + 22 * u * u - 66 * come * (1 + come);
  across.set(1, 0, 0); back.set(0, .955, -.296); v3.crossVectors(across, back);
  r.quaternion.setFromRotationMatrix(facing.makeBasis(across, v3, back.negate()));
  r.rotateY(-.10 * in_ * Math.cos(swing) - .5 * soft(u / 1.3) - .3 * come); r.rotateZ(-.34 * in_ * Math.cos(swing) - .8 * soft(u / 1.1) - 2.4 * come);
}
// Where the winner's paths have it at `t`; and at the end of the results it is off, over the right.
function station(r, part, t) {
  fly(r, part === 'show' ? 'jet' : 'rest', { t });
  if (part === 'results' && race.salutes().length) { const come = 1 - soft(t / 1.6); r.position.y -= 80 * come; r.position.x -= 30 * come; }      // back again after the others
  if (part === 'results') { const u = Math.max(0, t - PODIUM + 1.9); if (u) { r.position.x += 26 * u * u; r.position.z -= 14 * u * u; r.rotateZ(-1.1 * soft(u / 1.2)); } }
}
function winner(j, act) {
  const r = j.root, part = act.part;
  station(r, part, act.t);
  if (pose?.part !== part) {
    spotOn.copy(j.was).project(camera);
    const long = part === 'show' ? .5 : 1.4, on = Math.abs(spotOn.x) < 1.3 && Math.abs(spotOn.y) < 1.2 && spotOn.z < 1, last = pose, spin = last?.spin ?? 0;
    pose = { part, long, on, since: clock, at: new THREE.Vector3(), turn: j.faced.clone(), go: last?.go ?? new THREE.Vector3(), spin: 0 };
    // what is left of the last flight: how far off its place, how much faster, how turned; the roll goes on the way it went and runs out
    spotOn.copy(r.position); facingNow.copy(r.quaternion);
    station(r, part, act.t + .02); pose.fast = r.position.clone().sub(spotOn).multiplyScalar(-50);
    r.position.copy(spotOn); r.quaternion.copy(facingNow);
    pose.off = j.was.clone().addScaledVector(pose.go, beat).sub(r.position);
    if (last) pose.fast.add(pose.go).sub(glide); else pose.fast.set(0, 0, 0);
    relative.copy(r.quaternion).invert().multiply(pose.turn);
    const now = 2 * Math.atan2(relative.z, relative.w), roll = now + spin * beat;
    pose.swing = relative.clone().multiply(rolled.setFromAxisAngle(AXIS, -now));
    pose.roll = roll; pose.rate = spin;
    pose.end = 2 * Math.PI * Math.round((roll + spin * long / 2) / (2 * Math.PI));
    if (spin && Math.abs(pose.end - roll) < Math.abs(spin) * long / 3) pose.end += 2 * Math.PI * Math.sign(spin);
  }
  const u = clock - pose.since, x = Math.min(1, u / pose.long), k = 1 - soft(x);
  if (pose.on && k > 0) {
    r.position.addScaledVector(pose.off, k).addScaledVector(pose.fast, k * u);
    const y = 1 - x, roll = pose.roll * (1 + 2 * x) * y * y + pose.rate * pose.long * x * y * y + pose.end * x * x * (3 - 2 * x);
    r.quaternion.multiply(relative.slerpQuaternions(LEVEL, pose.swing, k)).multiply(rolled.setFromAxisAngle(AXIS, roll));
  }
  // remembered for the next flight
  v3.copy(r.position).sub(home);
  if (pose.seen && beat > 0) { pose.go.copy(v3).sub(pose.at).divideScalar(beat); relative.copy(pose.turn).invert().multiply(r.quaternion); let a = 2 * Math.atan2(relative.z, relative.w); if (a > Math.PI) a -= 2 * Math.PI; else if (a < -Math.PI) a += 2 * Math.PI; pose.spin = a / beat; }
  pose.at.copy(v3); pose.turn.copy(r.quaternion); pose.seen = true;
}
// Unpacking an aircraft's picture takes a phone longer than one frame: done aside, before it is drawn for the first time.
let turn = Promise.resolve();
function unpack(j) {
  turn = turn.then(async () => {
    for (let n = 0; n < 40 && !j.map.image; n++) await new Promise(r => setTimeout(r, 50));
    await Promise.race([j.map.image?.decode?.().catch(() => {}), new Promise(r => setTimeout(r, 800))]);
    if (j.flew) renderer.initTexture(j.map);
    j.ready = true;
    await new Promise(r => setTimeout(r, 40));
  });
}
// Whoever leads the race shows off: it rolls round itself, twice the faster one on taking the lead or when supported, and again every few seconds. Nothing but
// rolls, on the spot: it never leaves its lane nor climbs, so its supporter's frame stands still. Keyed in Blender.
const BIG = 1.4;                                    // the leader is drawn this much larger, and its neighbours make room
const ROLLS = ['roll', 'double'];
let due = 0, grand = false, figures = 0, taken = false, shot = null, again = 0, thunder = 0, zoomed = 0;
function start(j, name) {
  const m = show.moves[name];
  j.move = { ...m, level: true, t: 0, secs: (m.at.length - 1) / show.fps };
}
const inView = j => j.ready && show?.closeEye && !CALM && !shot && clock > again && race.left > 9;
function showOff(first) {
  if (first !== lead) { taken = lead >= 0 && first >= 0; thunder = taken ? clock + .25 : 0; lead = first; grand = true; due = clock + (taken ? 1.15 : .9); }
  const j = jets[first];
  if (thunder && clock > thunder) { thunder = 0; if (j?.ready && !CALM) boom(.6); }
  if (j && (j.armed ? !j.move : taken && clock > due - .4) && inView(j)) {      // the camera goes in for a look, or to see the missiles off
    shot = { j, i: first, t: 0, near: 0, side: j.x > 0 ? -1 : 1 };
    again = clock + (taken ? 12 : 16);
  }
  if (!j || !show?.moves || CALM || clock < due || j.move || j.armed || !j.ready || race.left < 4.5) return;      // level again before the finish line
  start(j, grand || shot ? 'double' : ROLLS[figures++ % ROLLS.length]);
  grand = taken = false;
  due = clock + j.move.secs + 4.5 + Math.random() * 2;
}
function applause(country) {                       // support for the leader brings its next figure forward
  if (country !== lead) return;
  grand = true;
  due = Math.min(due, clock + (jets[lead].move ? jets[lead].move.secs - jets[lead].move.t + 1.5 : .4));
}
// Two seconds beside the new leader and back; it turns back early if the lead is lost.
function closeUp(dt) {
  const { j, i, side } = shot, stay = race.phase === 'race' && i === lead && (shot.t < 2.9 || shot.t < 4.2 && clock < j.firedAt + 1.5);
  shot.t += dt;
  shot.near = Math.max(0, Math.min(1, shot.near + dt * (stay ? 1.15 : -.95)));
  if (!stay && !shot.near || !j.root.visible) { shot = null; return; }
  const n = shot.near, k = zoomed = n * n * n * (10 - 15 * n + 6 * n * n);
  follow(show.closeEye, show.fps, shot.t, v3); v3.x *= side;
  back.copy(j.root.position).sub(j.seat);                            // where its figure has taken it
  eyeTo.lerp(v3.add(j.seat).addScaledVector(back, .55), k);
  follow(show.closeAim, show.fps, shot.t, v3);
  lookTo.lerp(v3.add(j.seat).addScaledVector(back, .9), k);
}
function figure(j, dt) {
  const m = j.move;
  if (!m) return;
  m.t += dt;
  if (m.t >= m.secs) { j.move = null; return; }
  follow(m.turn, show.fps, m.t, turned); turned.x = turned.y = 0;    // round its own length alone: the nose stays where it is
  j.root.quaternion.multiply(turned.normalize());
}
// After the line the others break away from the winner: one after the other they bank, turn out and are gone past the edge of the picture.
function leave(j, i) {
  if (!flying || CALM || !home) return false;
  const side = j.x < jets[race.result.winner].x ? -1 : 1, t = clock - wonAt - .12 * race.ranking().indexOf(i), k = soft(t / 1.1), p = j.root.position;
  if (t > 3.2) return false;
  if (t > 0) {
    p.x += side * (6 * t * k + 19 * t * t * k); p.y += 5 * t * k; p.z -= 9 * t * k;
    j.root.rotation.set(mix(j.root.rotation.x, .12, k), -side * .75 * k, mix(j.root.rotation.z, -side * 1.15, k));
    j.boost = 1.2;
  }
  j.seat.copy(p);
  return true;
}
// Three rings on an aircraft's first move in a race, and three more whenever support sends it forward fast, however much it was.
function ringed(j) {
  const fast = -j.vz > 5.5 * CLOSER;
  if (race.phase !== 'race' || CALM || !j.cheered || j.moved && !fast || clock < j.ringAt || j.z > 70) return;
  j.cheered = false; j.moved = true;
  j.ringAt = clock + rings.burst(j.root);
  flyBy(fast ? .42 : .3, j.x);
}
// Whoever holds the lead for HOLD seconds is joined by two small aircraft in the same colours; they break away when the lead is lost.
const HOLD = 20, soft = k => (k = Math.max(0, Math.min(1, k))) * k * k * (10 - 15 * k + 6 * k * k), mix = THREE.MathUtils.lerp;
const spot = new THREE.Vector3(), twist = new THREE.Quaternion();
let holder = -1, held = 0, host = null, away = false, joined = 0;
function escort(dt, first, over) {
  if (first !== holder || race.phase === 'wait' || race.phase === 'countdown') { holder = first; held = 0; } else if (race.phase === 'race') held += dt;      // every race counts from its own start
  const j = jets[first], want = held > HOLD && j?.ready && !CALM && !j.mates?.[0].visible;      // one that has its own already needs no others
  if (over) { if (host && !away) { away = true; joined = clock; } }      // the winner's own show takes over
  else if (!host && want) {
    host = j; away = false; joined = clock; spot.copy(j.seat); flyBy(.3, j.x);
    for (const g of guard) { g.children[0].material = j.root.children[0].material; g.children[2].children.slice(0, -1).forEach(m => { m.material = j.blaze; }); }
  } else if (host && !away && (!want || j !== host)) { away = true; joined = clock; }
  const t = clock - joined;
  if (host && away && t > 2.4) host = null;
  if (host && !away) {                               // they follow where a figure takes the leader, a little late, and stay level
    const near = 1 - Math.exp(-dt * 3.5);
    spot.x += (host.root.position.x - spot.x) * near;
    spot.y += (host.seat.y - spot.y) * near;
    spot.z += (Math.max(host.seat.z, host.root.position.z) - spot.z) * near;
  }
  for (const g of guard) {
    g.visible = !!host;
    if (!host) continue;
    const { side } = g.userData, fit = host.root.scale.x / host.size, bob = Math.sin(clock * 1.7 + side) * .4;
    if (away) {                                      // up and out to the side
      const e = (t / 2.4) ** 2.6, turn = soft((t - .25) / 1.1);
      g.position.set(side * (3.9 + 62 * e), bob - 1 + 20 * soft(t / 1.1), 18 + 18 * soft(t / 1.1) + 14 * e);
      g.rotation.set(.12 * turn, -side * .75 * turn, -side * 1.25 * turn);
    } else {                                         // in from behind the camera, wide first and then closing up
      const e = soft(t / 2.8), x = Math.max(0, Math.min(1, (t / 2.8 - .3) / .7)), close = soft(x);
      g.position.set(side * mix(20, 3.9, close), bob + mix(9, -1, e), mix(130 - spot.z, 18, e));
      g.rotation.set(0, side * .22 * Math.sin(Math.PI * close), side * .8 * Math.sin(Math.PI * close) + Math.sin(clock * 1.1 + side) * .05);
      if (host.move?.level && t > 2.8) {             // a roll of the leader is flown by all three, mirrored left and right
        follow(host.move.turn, show.fps, Math.max(0, host.move.t - .12), twist);
        if (side < 0) { twist.y *= -1; twist.z *= -1; }
        g.quaternion.multiply(twist);
      }
    }
    g.position.multiplyScalar(fit).add(spot);
    g.scale.setScalar(.48 * fit);
    burn(host, g, g.children[2], false, dt, 0, g.userData);
  }
}
// Support for the leader fires a pair of missiles that race away into the distance, never at another aircraft; seven seconds later the aircraft is loaded again.
function launch(j) {
  if (BEASTS) return breathe(j, 2.4);
  if (!arms || CALM || !j.pairs || !j.root.visible || j.move || clock < j.firedAt + .7) return false;
  arms.fire(j.root, j.pairs);
  j.load.geometry = arms.loads[--j.pairs];
  j.firedAt = clock;
  if (j === jets[lead]) due = Math.max(due, clock + 1.7);      // the leader holds still and watches them go
  return true;
}
// A dragon breathes fire ahead of it: when it is supported, now and then on its own, and again and again in the winner's show.
function breathe(j, secs) {
  if (CALM || clock < (j.fireTo ?? -9)) return false;
  j.fireAt = clock; j.fireTo = clock + secs; if (secs > 2) flyBy(.6, j.x ?? 0);
  return true;
}
function blow(j, root, fire, win, dt, run, count) {
  const t = clock - (j.fireAt ?? -9), left = (j.fireTo ?? -9) - clock, on = Math.max(0, Math.min(1, t / .22, left / .35)), s = root.scale.x, m = beasts.mouth(j, back), flick = 1 + .06 * Math.sin(clock * 23 + j.seed * 7);
  if (win && left < -1.5 || !win && racingNow() && clock > (j.nextFire ??= clock + 3 + 9 * Math.random())) { breathe(j, win ? 2.2 : 1.1); j.nextFire = clock + 8 + 9 * Math.random(); }
  fire.visible = on > .02;
  if (fire.visible) {
    const long = (.55 + .5 * on) * flick * (win ? 1.25 : 1), wide = (.55 + .45 * on) * (win ? 1.2 : 1);
    fire.scale.set(wide, wide, long); fire.position.set(m.x, m.y - .1, m.z + .35 + 7 * long);
    count.due = Math.min(12, (count.due ?? 0) + dt * 90 * on);
    for (; count.due >= 1; count.due--) {
      const at = v3.copy(beasts.mouth(j, v3)).multiplyScalar(s).applyQuaternion(root.quaternion).add(root.position), way = back.set((Math.random() - .5) * .3, (Math.random() - .5) * .3, -1).applyQuaternion(root.quaternion), speed = 30 + Math.random() * 30;
      sparks.emit(at.x, at.y, at.z, way.x * speed, way.y * speed, way.z * speed, .3 + Math.random() * .4, .7, j.light[Math.floor(Math.random() * j.light.length)]);
    }
  }
  if (win && !CALM) tips(j, root, count, s, run, count === j ? 1.6 : 1);
}
const racingNow = () => race.phase === 'race' && !CALM;
function reload(j) {
  if (BEASTS) return;
  if (j.pairs < arms.full && clock > j.firedAt + (j.armed && !j.pairs ? 2.2 : 7)) { j.pairs = arms.full; j.load.geometry = arms.loads[arms.full]; }      // sooner when it still owes a pair
}
// two ribbons of light in the flag's colours, from its wing tips
function ribbons(j, dt) { tips(j, j.root, j, j.size, 95 * dt, j.move ? 1 : .5, 95 / 62); }
// Which way its smoke lies: across the aircraft, and turning with it in every bend, but not twisted when it rolls round itself. The two sides are
// alike, so after half a roll it lies as before; `in` is how much closer together the two are while the wings stand on edge.
const across = new THREE.Vector3(), nose = new THREE.Vector3();
function lie(keep, root, dt) {
  const f = keep.lie ??= { side: new THREE.Vector3(), in: 1, at: -9 };
  if (f.at === clock) return f;
  across.set(1, 0, 0).applyQuaternion(root.quaternion); nose.set(0, 0, -1).applyQuaternion(root.quaternion);
  if (clock - f.at > .25) { f.side.copy(across); f.in = 1; }
  f.at = clock;
  f.side.addScaledVector(nose, -f.side.dot(nose)).normalize();
  let on = f.side.dot(across);
  if (on < 0) { across.negate(); on = -on; }
  const spin = (keep.rolls ??= 0) + (Math.acos(Math.min(1, Math.abs(across.dot(keep.wasSide ??= across.clone())))) / Math.max(dt, 1e-3) - keep.rolls) * Math.min(1, dt * 12);
  keep.rolls = spin; keep.wasSide.copy(across);
  f.side.lerp(across, Math.min(1, dt * 5 / (1 + 4 * spin * spin))).normalize();      // a bend is followed, a roll is not
  f.in += (.85 + .15 * on - f.in) * Math.min(1, dt * 14);
  return f;
}
// One fine unbroken line from each wing tip, left in the air it flew through.
function tips(j, root, keep, size, moved, life, slip = 1) {
  const from = keep.tip ??= [null, null], f = lie(keep, root, beat);
  for (let k = 0; k < 2; k++) {
    const at = beasts ? beasts.tip(j, k, v3).multiplyScalar(size).applyQuaternion(root.quaternion).add(root.position) : v3.set(0, 0, 3).multiplyScalar(size).applyQuaternion(root.quaternion).add(root.position).addScaledVector(f.side, (k ? 4.7 : -4.7) * size * f.in);
    let r = from[k];
    if (r) r.at.z += moved;
    if (!r || r.band.closed || r.at.distanceTo(at) > 40) {
      const band = dyed.open(j.light[k % j.light.length], life, .12 * size, 2 * size, slip);
      if (!band) { from[k] = null; continue; }
      r = from[k] = { at: new THREE.Vector3(), band };
    }
    r.at.copy(at); r.band.life = life;
    dyed.feed(r.band, at);
  }
}
// Flame and sparks from the nozzle; a winner also draws its path in the sky from both wing tips.
function burn(j, root, fire, win, dt, run, count = j) {
  if (BEASTS) return blow(j, root, fire, win, dt, run, count);
  const grown = win ? 0 : (j.size - 1) / (BIG - 1);  // the leader burns longer and wider
  const f = .8 + j.boost * .5 + Math.sin(clock * 19 + j.seed * 7) * .04 + (win ? .35 : rush.value * .55 + grown * .5) + (j.worn >= 3 ? .4 : 0), wide = 1 + j.boost * .3 + grown * .35 + (j.worn >= 3 ? .25 : 0);
  const tail = back.set(0, 0, 1).applyQuaternion(root.quaternion).z, long = f * (1 - .45 * grown * Math.max(0, -tail));    // shorter while a loop turns it towards the flags
  fire.scale.z = long;
  fire.children[0].material.uniforms.wide.value = Math.min(1.55, wide * .85);
  fire.position.z = 7 * (1 - long);
  const lights = j.worn >= 3 ? ROYALS : j.light, color = () => lights[Math.floor(Math.random() * lights.length)];
  count.due = Math.min(24, (count.due ?? 0) + dt * (win ? 300 : 60 + j.boost * 120) * (CALM ? .3 : 1));
  for (; count.due >= 1; count.due--) {            // they leave the way the aircraft points
    back.set((Math.random() - .5) * .28, (Math.random() - .5) * .28, 1).applyQuaternion(root.quaternion);
    const speed = 34 + Math.random() * 34, at = v3.set(0, 0, 7.4 * root.scale.x).applyQuaternion(root.quaternion).add(root.position);
    sparks.emit(at.x, at.y, at.z, back.x * speed, back.y * speed, back.z * speed, .35 + Math.random() * (win ? .75 : .4), win ? .62 : 1 + j.boost * .35, color());
  }
  if (!win || CALM) return;
  tips(j, root, count, root.scale.x, run, count === j ? 1.6 : 1);
}

// A phone hands out frames a little early or late; moving by the average, with the difference paid back slowly, keeps every step equal.
let beat = 1 / 60, owed = 0;
function even(real) {
  if (real > .1) { owed = 0; return .1; }          // a real stop: go on from here
  beat += (real - beat) * .08;
  owed += real - beat;
  const back = owed * .06;
  owed -= back;
  return Math.max(0, beat + back);
}

// The show is flown by the race's clock, which jumps with every frame that comes late; here it runs as evenly as everything else.
let played = { part: '', t: 0 };
function steady(act, dt) {
  const t = played.t + dt, off = act.t - t;
  act.t = act.part === played.part && act.i === played.i && Math.abs(off) < .15 ? t + off * .04 : act.t;
  played = act;
  return act;
}
function frame(real) {
  const dt = even(real);
  fit();
  clock += dt;
  for (let s = Math.min(1, real); s > 0; s -= .1) race.tick(Math.min(.1, s));   // a slow phone skips pictures, not seconds
  const racing = race.phase === 'race' || race.phase === 'finish', won = race.phase === 'podium' && race.result?.winner >= 0;
  const now = steady(race.act(), dt), star = now.part === 'salute' ? now.hero.country : race.result?.winner, act = now.part === 'page' ? { part: 'results', t: PODIUM } : now;      // behind the last page the sky stands as the results left it
  if (won) nextAct(now);
  if (won && flying && act.part === 'show') { const k = [.3, 3.2, 8.7, 12.6, 17.8].filter(t => act.t > t).length; if (k !== turns) { if (k > turns) flyBy(.45); turns = k; } } else turns = 0;      // his turns, loop, formation and break are heard
  // after the win the ground passes at the speed of the camera ship
  pace += ((race.phase === 'wait' ? .3 : 1) - pace) * Math.min(1, dt * 4);   // waiting aircraft hold back, then the support sends them off
  const run = dt * (won && flying ? show.pace[Math.min(show.pace.length - 1, Math.round((act.part === 'show' ? act.t : 99) * show.fps))] : SPEED * pace);
  const passed = run + (won && flying ? dt * (SPEED - show.pace[0]) * Math.exp(-2.5 * (clock - wonAt)) : 0);      // behind the line the ground slows down, it does not do so at once
  for (const [m, period, base = 0, rate = 1] of moving) m.position.z = base + ((m.position.z - base + passed * rate) % period);
  wind.visible = !won && !CALM;
  airMat.opacity = .55 * rush.value * rush.value * Math.max(0, 1 - 2 * (shot?.near ?? 0));      // none right in front of the lens
  sandMap.offset.y = (sandMap.offset.y + passed / 100) % 100;    // every sampling scale is a whole number per 100
  rush.value += ((won ? 0 : racing ? .8 : .3) - rush.value) * Math.min(1, dt * 2);
  // the start gate arrives as the countdown ends, the finish gate as the race does
  if (startGate.visible) {
    startGate.position.z = race.phase === 'countdown' ? 10 - race.left * SPEED : startGate.position.z + run;
    if (startGate.position.z > 190) startGate.visible = false;
  }
  if (endGate.visible && (endGate.position.z += passed) > 190) endGate.visible = false;

  frameCrew(dt);
  const order = race.ranking(), top = race.points[order[0]], far = ahead(order.map(i => race.points[i]), WORTH);
  if (top >= WORTH) far[0] = 1;                       // whoever leads flies at the very top of the picture, right below TikTok's buttons
  showOff(race.phase === 'race' && top > 0 ? order[0] : -1);
  const first = racing && top > 0 ? order[0] : -1, throne = race.active.indexOf(first);
  if (won) home ??= jets[race.result.winner].root.position.clone(); else { pose = null; glide.set(0, 0, 0); }
  if (won && flying) { carry(act); home.addScaledVector(glide, Math.min(dt, act.t)); glide.multiplyScalar(Math.exp(-dt / .55)); if (act.part === 'results') updraft *= Math.exp(-dt / 1.1); fall = act.part === 'show' ? 0 : Math.max(0, updraft - glide.y); } else updraft = fall = 0;
  race.active.forEach(jetOf);
  // its lane; and once somebody has flown ahead, those beside the room it leaves move into it a little, so their wings keep clear
  const crews = race.active.length, lanesOf = race.active.map((_, s) => (s - (crews - 1) / 2) * LANE + (throne < 0 ? 0 : (Math.sign(s - throne) - (crews - 1 - 2 * throne) / crews) * 2.1));   // the row as a whole stays in the middle
  const seats = racing && top > 0 ? apart(race.active.map((c, s) => { const j = jets[c], size = j.size * (j.wide || 1); return { lane: lanesOf[s], z: j.z, half: 5.3 * size, far: 15 * size }; }), LANE * .85, 2.5) : lanesOf;
  jets.forEach((j, i) => {
    // its place on the course is its points: it goes forward with support, stays there, and the order on screen is the ranking
    const place = order.indexOf(i), slot = race.active.indexOf(i);
    if (slot < 0) {
      if (j.flew && j.root.visible && !won && j.z < BEHIND) {              // it withdraws: banks away to its side and falls behind the camera
        const p = j.root.position, side = p.x < 0 ? -1 : 1;
        j.move = j.tip = null; j.armed = j.charge = 0;
        j.vz = Math.max(0, j.vz) + 85 * dt; j.z += j.vz * dt;
        p.set(p.x + side * (6 + j.vz * .22) * dt, p.y - 3 * dt, j.z);
        j.roll += (-side * .7 - j.roll) * Math.min(1, dt * 3);
        j.root.rotation.set(0, 0, CALM ? 0 : j.roll);
        j.blaze.uniforms.on.value = 0;
        burn(j, j.root, j.fire, false, dt, run);
        return;
      }
      if (j.flew) { j.flew = j.root.visible = false; j.map.dispose(); }      // its picture leaves the graphics memory
      j.x = null; j.z = BEHIND; j.vz = j.grew = 0; j.tip = j.move = j.flank = null; j.size = 1;
      return;
    }
    if (!j.flew) { j.flew = true; j.ready = false; j.asked = clock; unpack(j); }
    if (!j.ready && clock - j.asked < 2) { j.root.visible = false; j.x = null; j.z = Math.max(j.z, race.phase === 'wait' ? 0 : BEHIND); return; }
    const lane = won ? j.lane ?? lanesOf[slot] : j.lane = seats[slot];
    const star1 = won && star === i;
    j.size += ((i === first ? BIG : star1 ? 1.15 : 1) - j.size) * Math.min(1, dt * (i === first ? 1.4 : star1 ? .8 : 3));      // it grows once its neighbours have made room
    const grown = (j.size - 1) / (BIG - 1);
    if (j.x === null) { j.x = lane; j.vx = 0; }
    j.vx += ((lane - j.x) * 5 - j.vx * 4.2) * dt;
    j.x += j.vx * dt;
    let goal = race.phase === 'wait' || race.phase === 'lobby' ? 0 : (REAR - (racing || race.phase === 'podium' ? (REAR - FRONT) * far[place] : 0)) * CLOSER;
    if (race.phase === 'finish' && place === 0) goal = Math.max(goal - 6 * CLOSER, FRONT * CLOSER);
    j.vz += ((goal - j.z) * 6.8 - j.vz * 5.2) * dt;                    // straight there: neither past it nor back
    j.z += j.vz * dt;
    ringed(j);
    reload(j);
    if (won) { j.sum = 0; j.gave = false; }
    if (j.sum && clock > j.popAt + (race.active.length > 6 ? .9 : .4)) { pop(j, (race.phase === 'finish' && j.late ? 'السباق القادم ' : '') + '\u2066+' + short(j.sum) + '\u2069', j.gave); j.sum = 0; j.gave = false; j.popAt = clock; }
    if (place) j.armed = j.charge = 0;                                 // it lost the lead: its missiles stay on the wing, and its count starts again
    if (j.armed && race.phase === 'race' && j.z < 70) { if (!(shot ? shot.j === j && shot.near < .55 && shot.t < 2 : place === 0 && !j.move && inView(j)) && launch(j)) j.armed--; else if (j.move && j.move.t > j.move.secs - .1) j.move = null; }
    const high = (slot % 2) * 4 + grown * 4;                          // a higher one looks further ahead: drawn that much back
    j.boost *= Math.exp(-dt * 1.1);
    const win = won && star === i, calm = won ? 1 : 1 - grown, sway = Math.sin(clock * 1.1 + j.seed) * calm;      // the leader does not rock: the frame ahead of it stands still
    j.roll += (sway * .1 - Math.max(-.5, Math.min(.5, j.vx * .05)) - j.roll) * Math.min(1, dt * 4);
    (j.was ??= new THREE.Vector3()).copy(j.root.position); (j.faced ??= new THREE.Quaternion()).copy(j.root.quaternion);
    const near = 1 - .0033 * Math.max(0, j.z) / CLOSER;               // further back is nearer the camera: drawn in by as much, so the row fits the picture
    j.root.position.set((j.x + sway * .5) * near, 14 + high + Math.sin(clock * 1.4 + j.seed * 2) * .7 * calm, j.z + high * .9);
    j.grew = mix(j.grew ?? 0, race.phase === 'race' || race.phase === 'finish' ? far[place] : 0, Math.min(1, dt * 1.5));      // the further forward, the larger
    const show1 = Math.max(1, Math.min(1.31, 1.11 + .0515 * Math.log(Math.max(1, race.points[i]) / 300)));      // the winner flies its show in the size its points give, however near the race was
    j.wide = win || race.phase === 'finish' && place === 0 ? mix(j.wide ?? show1, show1, Math.min(1, dt * (win ? 5 : 1.2))) : 1 + .0018 * Math.max(0, -j.z) / CLOSER + .3 * j.grew;
    j.root.scale.setScalar(j.size * near * j.wide);      // and far ahead it must not look small
    j.root.rotation.set(Math.max(-.3, Math.min(.3, j.vz * -.006)), 0, CALM ? 0 : j.roll);
    j.seat.copy(j.root.position); (j.spot ??= new THREE.Vector3()).set(j.x * near, 14 + high, j.z + high * .9);      // spot: the same without the rocking
    if (won) j.move = null; else figure(j, dt);
    const off = flying && act.part === 'salute' && act.i === 0 && i === race.result.winner && act.t < 1.8;
    if (win && flying && act.part === 'salute') light(j.root, act.t, false);
    else if (off) { pose = null; light(j.root, act.t, true); }
    else if (win && flying) winner(j, act);
    else if (win) j.root.position.copy(home);
    const gone = off || won && !win && leave(j, i);
    j.root.visible = !won || win || gone;
    j.trails.forEach(t => { t.visible = !(won && flying) && !j.move; t.scale.z = .6 + rush.value * 1.5 + j.boost * .3; });   // straight streaks would stay stiff through a loop
    j.blaze.uniforms.on.value = grown;
    if (BEASTS) j.flap.value += dt * BEASTS.BEAT * (.92 - .14 * grown + .28 * Math.min(1.6, j.boost));      // harder beats when it is supported, slower ones for the big one
    if (j.root.visible) burn(j, j.root, j.fire, win, dt, run);
    if (!won) { if (i === first && !CALM) ribbons(j, dt); else j.tip = null; }
  });
  perks(dt, run, race.ranking(), won, act);
  escort(dt, first, won);
  rings.tick(dt, !won);
  arms?.tick(dt);
  wings.forEach((w, k) => {
    const j = jets[race.result?.winner];
    w.visible = won && flying && act.part === 'show' && act.t > 12.4;
    if (w.visible) { w.scale.copy(j.root.scale); fly(w, k < 2 ? 'wing' : 'outer', act, k % 2 === 1); burn(j, w, w.userData.fire, true, dt, run, w.userData); }
  });

  heavens?.tick(run, scene.backgroundIntensity);

  // light falls as the winner climbs, so the fireworks can shine
  const dusk = won && !CALM ? Math.min(1, (clock - wonAt) / 3) : 0;
  night += (dusk - night) * Math.min(1, dt * 2.5);
  scene.backgroundIntensity = 1 - .58 * night; scene.environmentIntensity = 1 - .2 * night;       // the sun goes down for the fireworks
  flash *= Math.exp(-dt * 5);
  sun.intensity = 3 - 1.1 * night; air.intensity = 1.5 - .5 * night;
  flashLight.intensity = flash * 1.3 * night;
  if (flameMat) flameMat.uniforms.t.value = clock * 22 % 8;

  if (won && home && endGate.position.z > home.z + 6) endGate.visible = false;
  // the camera plays the moves keyed in Blender, easing into each from wherever it was
  const since = clock - cutAt;
  if (won) {
    if (flying && home) {
      const { part, t } = act, [e, a] = part === 'show' ? ['winEye', 'winAim'] : ['restEye', 'restAim'], nth = act.i ?? race.salutes().length, secs = part === 'show' ? t : part === 'salute' && nth % 2 ? SALUTE - t : t + (part === 'results' ? nth % 2 * SALUTE : 0);      // there and back, so that each has the flag in the middle
      follow(show[e], show.fps, secs, eyeTo).add(home);
      follow(show[a], show.fps, secs, lookTo).add(home);
      celebrate(t, run, dt);
    } else { const p = home ?? jets[star].root.position; eyeTo.set(p.x + 4, p.y + 46, p.z + 28); lookTo.set(p.x, p.y, p.z + 3); }
  } else {
    eyeTo.copy(EYE); lookTo.copy(LOOK);
    if (show && !CALM) {
      if (race.phase === 'wait' || race.phase === 'countdown' && !quick) {      // waiting: slowly along the line-up and back
        const t = race.phase === 'wait' ? 1.2 - 1.2 * Math.cos(since * .35) : 6 - race.left, s = Math.max(0, Math.min(1, (t - 2.4) / 3.4)), k = s * s * (3 - 2 * s), half = crew * LANE / 2;
        eyeTo.lerpVectors(follow(show.startEye, show.fps, t, v3).multiply(back.set(half, 1, 1)), EYE, k);
        lookTo.lerpVectors(follow(show.startAim, show.fps, t, v3).multiply(back.set(half, 1, 1)), LOOK, k);
      } else eyeTo.addScaledVector(follow(show.drift, show.fps, clock % 16, v3), Math.min(1, since / 3) * CLOSER * (1 - rested));
    }
    zoomed = 0;
    if (shot) closeUp(dt);
  }
  const ease = hard ? 1 : Math.min(1, since / (race.phase === 'countdown' ? quick ? LAUNCH * .95 : .7 : 1)), k = ease * ease * (3 - 2 * ease);
  camera.position.lerpVectors(eye, eyeTo, k);
  if (quick && !hard && race.phase === 'countdown') { const round = 4 * k * (1 - k) * CLOSER; camera.position.x += (eye.x < 0 ? -70 : 70) * round; camera.position.y += 62 * round; }      // up and round the side of the line-up, which stays in the picture
  aim.lerpVectors(look, lookTo, k);
  camera.lookAt(aim);
  // seen from high above there is no sky to fade into: the sand keeps one colour up to the edge of the picture
  const above = won ? 0 : soft((v3.subVectors(camera.position, aim).normalize().y - .62) / .12) * Math.max(0, CLOSER - .4); scene.fog.near = 260 + 460 * above; scene.fog.far = 620 + 560 * above;
  const dark = won && flying && act.part === 'results' ? soft((act.t - PODIUM + .5) / .42) : hard ? 1 - soft((since - .08) / .6) : 0;
  if (dark !== veiled) { veiled = dark; $('veil').style.opacity = dark; }
  const board = now.part === 'page' ? 1 : won ? 1 - dark : ''; if (board !== boarded) $('podium').style.opacity = boarded = board;
  // during a race the picture sits a little lower, under the results a little higher, clear of the comments; and beside the column of flags a little to the left
  const lower = race.phase === 'countdown' || race.phase === 'race' || race.phase === 'finish' ? .055 : won && flying && home ? Math.max(-.3, Math.min(0, (act.part === 'results' ? .47 : camera.aspect > .6 ? .49 : .39) - seenAt(act.part === 'show' || !show ? jets[star].root.position : v3.fromArray(act.part === 'salute' ? show.jet.at(-1) : show.rest[Math.min(show.rest.length - 1, Math.round(act.t * show.fps))]).add(home)))) : 0, left = won || $('pad').hidden ? 0 : .05;
  if (hard && since < .05) { slide = lower; aside = left; }
  const k25 = Math.min(1, dt * 2.5), raise = slide - (won ? 0 : .22 * zoomed);      // the close look is lifted clear of the comments
  slide += (lower - slide) * k25; aside += (left - aside) * k25;
  const put = `${W} ${H} ${(aside * W).toFixed(2)} ${(raise * H).toFixed(2)}`;
  if (put !== offset) { offset = put; camera.setViewOffset(W, H, aside * W, -raise * H, W, H); }
  fireworks.tick(dt, won && flying ? run : 0, 2 * Math.tan(camera.fov * Math.PI / 360) / (H * renderer.getPixelRatio()));
  const flagUp = won && flying && (act.part === 'show' ? act.t > 12.4 && act.t < 17.6 : act.part === 'salute' && act.t > .1 && act.t < SALUTE - .75);
  if (won && flying && home) {
    if (act.part === 'show') follow(show.showFlag, show.fps, act.t, v3); else v3.fromArray(show.heroFlag);
    v3.add(home);
    drones.place(v3, turned.setFromRotationMatrix(facing.lookAt(eyeTo, v3, camera.up)), 2 * 200 * Math.tan(25 * Math.PI / 180) * 9 / 16 * .84);
  }
  drones.tick(dt, flagUp ? 1 : 0, H * renderer.getPixelRatio() / 2);
  sparks.tick(dt, H * renderer.getPixelRatio() / 2, won && flying ? run : 0);
  renderer.render(scene, camera);

  jets.forEach(j => {                              // where a "+300" rises from: just ahead of the nose
    v3.copy(j.root.position); v3.z -= 9 * j.size;
    v3.project(camera);
    const behind = v3.z > 1;                       // passed by the camera during a close look: nothing to point at
    j.sx = behind ? -999 : (v3.x + 1) / 2 * W; j.sy = (1 - v3.y) / 2 * H;
  });
  atTop(dt);
  patron(dt);
  tails(dt);
  beside(dt);
  // one row above the aircraft: every flag, the country's gift and its points
  const seated = race.active.join();
  if (seated !== shown) {
    shown = seated;
    $('pad').style.setProperty('--n', race.active.length);
    $('pad').replaceChildren(...race.active.map(i => totals[i].parentNode));
  }
  const early = race.phase === 'wait' || race.phase === 'countdown';          // what waits for the start is seen at once
  for (const i of race.active) { const t = short(early ? race.bank[i] : race.points[i]); if (totals[i].textContent !== t) totals[i].textContent = t; }
  order.forEach((i, at) => {                         // the column in order of rank
    const row = totals[i].parentNode;
    if (row.dataset.at !== String(at)) { row.dataset.at = at; row.style.setProperty('--at', at); }
    row.classList.toggle('first', at === 0 && top > 0);
  });
  if (race.phase === 'podium') climb?.at(clock - wonAt);
  if (race.phase !== 'finish' && (clock > signed + .4 || clock < signed)) {                      // the level over each flag
    signed = clock;
    for (const i of race.active) {
      totals[i].parentNode.querySelectorAll('img').forEach(enliven);
      const n = shownLevel(i), old = signs[i];
      if (old.dataset.level !== String(n)) { const b = badge(i, false, n); if (n > old.dataset.level) { b.classList.add('up'); setTimeout(() => b.classList.remove('up'), 1600); } b.dataset.level = n; old.replaceWith(b); signs[i] = b; }
    }
  }
  const waiting = race.phase === 'wait';
  $('ways').hidden = !waiting;
  $('ways').style.visibility = $('banner').hidden ? '' : 'hidden';
  if (waiting) invite();
  hud();
  // whoever leads is heard: their song during the race, and the winner's until the next one
  const singer = !$('sound').checked || !$('songs').checked ? -1 : won ? race.result.winner : racing && top > 0 ? order[0] : -1;
  songs.tick(audio, singer < 0 ? null : COUNTRIES[singer].id, won ? .85 : .6, dt, won ? .1 : 1.2);
  if (hum) {                                        // the roar sits under the song and rises with the leader's push
    const on = $('sound').checked && $('engine').checked && race.phase !== 'lobby', push = Math.min(1, (jets[lead]?.boost ?? 0) / 2);
    hum.gain.setTargetAtTime(on ? (songs.now ? .14 : .3) * (race.phase === 'wait' ? .6 : 1 + .35 * push) : .0001, audio.currentTime, .3);
    engine?.playbackRate.setTargetAtTime(.9 + .1 * rush.value + .1 * push, audio.currentTime, .3);
  }
}

function hud() {
  const left = Math.ceil(race.left);
  // the route on the left: the leader's flag climbs to the finish line, beside it the time left to win
  const on = race.phase === 'race' || race.phase === 'finish';
  $('route').hidden = !on;
  if (on) {
    const secs = race.phase === 'race' ? left : 0, first = race.ranking()[0], who = race.points[first] > 0 ? first : -1, key = who + ':' + secs;
    $('route').style.setProperty('--p', race.phase === 'race' ? Math.min(1, Math.max(0, 1 - race.left / race.length)).toFixed(3) : 1);
    if ($('spot').dataset.key !== key) {
      $('spot').dataset.key = key;
      const same = $('spot').dataset.who === String(who) && $('spot').querySelector('img');      // the flag stays while its country leads, so its sway is not broken off every second
      $('spot').dataset.who = who;
      if (same) $('spot').querySelector('b').remove(); else $('spot').replaceChildren(...(who < 0 ? [] : [enliven(flag(who))]));
      $('spot').append(el('b', { textContent: `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` }));
    }
  }
  if (race.phase === 'race' && left <= 5 && left > 0 && left !== lastTick) { lastTick = left; beep(660, .12); }
  if (race.phase === 'countdown') {
    const n = Math.ceil(race.left);
    if (n !== lastTick) { lastTick = n; $('count').replaceChildren(...(n <= 3 && n > 0 ? [gold('count' + n, n)] : [])); if (n <= 3) beep(660, .15); }
  }
}

/* ---------- controls ---------- */
const settings = race.settings;
for (const id of ['raceSeconds', 'comment', 'likesPerPoint', 'coin']) {
  $(id).value = settings[id];
  $(id).addEventListener('change', () => {
    const e = $(id), v = Math.round(+e.value);
    settings[id] = Number.isFinite(v) && e.value !== '' ? Math.min(+(e.max || 600), Math.max(+(e.min || 0), v)) : DEFAULTS[id];
    e.value = settings[id];
    store.set('settings', settings);
  });
}
$('launch').value = settings.launch;
$('launch').addEventListener('change', e => { settings.launch = e.target.value; store.set('settings', settings); if (race.phase === 'wait') race.start(); });
for (const id of ['autoNext']) {
  $(id).checked = settings[id];
  $(id).addEventListener('change', e => { settings[id] = e.target.checked; store.set('settings', settings); });
}

// The host's own songs: one per country, kept on this device.
const showGifts = () => $('pad').classList.toggle('plain', !$('icons').checked);
if (!CALM) (async () => {                              // the route comes alive once all three of its pictures are here
  const all = await Promise.all(['rail', 'flow', 'finish'].map(k => new Promise((done, fail) => { const im = new Image(); im.alt = ''; im.onload = () => done(im); im.onerror = fail; loopOf('route_' + k).then(src => { im.src = src; }, fail); })));
  const [rail, flow, end] = all, long = el('i', {}, flow), box = $('route'); rail.className = 'rail'; end.className = 'end';
  box.prepend(rail, long, end); box.classList.add('alive');
})().catch(() => {});
if ($('column')) {                                   // the column of flags and points: off unless the host turns it on
  $('column').checked = store.get('column', false); $('pad').hidden = !$('column').checked;
  $('column').addEventListener('change', e => { store.set('column', e.target.checked); $('pad').hidden = !e.target.checked; });
}
$('icons').checked = store.get('icons', true); showGifts();
$('icons').addEventListener('change', () => { store.set('icons', $('icons').checked); showGifts(); });
for (const id of ['songs', 'sound', 'engine', 'taps', 'photos'].filter($)) {      // the page of an earlier version, on the phone for one visit, has no `photos`
  $(id).checked = store.get(id, true); $(id).addEventListener('change', e => store.set(id, e.target.checked)); }
const songOf = $('songOf');
const songList = () => {
  const was = songOf.value, rest = { id: 'common', name: 'باقي الدول (موسيقى واحدة)' }, list = [...COUNTRIES.filter(seek($('songSeek').value)), ...($('songSeek').value.trim() ? [] : [rest])];
  songOf.replaceChildren(...list.map(c => el('option', { value: c.id, textContent: c.name })));
  if (list.some(c => c.id === was)) songOf.value = was;
};
songList();
$('songSeek').addEventListener('input', () => { songList(); songNote(); });
function songNote(text) {
  const id = songOf.value, own = songs.own[id];
  $('songNote').textContent = !id ? 'ما فيه دولة بهذا الاسم.' : text ?? (own ? `أغنيتك: ${own.name}` : id === 'common' ? 'موسيقى السباق، لكل دولة ما لها نشيد' : songs.list[id] ? 'النشيد الوطني (موسيقى)' : 'ما لها نشيد بعد، فتشتغل لها موسيقى السباق');
  $('songDrop').hidden = !own;
}
songOf.addEventListener('change', () => songNote());
songs.ready.then(() => songNote());
$('songFile').addEventListener('change', async e => {
  const [file] = e.target.files, id = songOf.value;
  if (!file || !id) return;
  wake();
  songNote('جاري الحفظ…');
  try { await songs.keep(id, file, +$('songFrom').value, audio, done => songNote(`جاري أخذ الصوت من الملف… ${done}%. خل اللعبة مفتوحة.`)) ? songNote() : songNote(`أغنيتك: ${file.name}. تعمل حتى تغلق اللعبة، لأن المتصفح لا يسمح بالحفظ.`); }
  catch (e) { songNote(e?.message === 'silent' ? 'ما لقينا صوتاً تقدر اللعبة تقرأه في هذا الفيديو. جرّب فيديو ثاني، أو ملف صوت مثل MP3.' : 'تعذّر فتح هذا الملف. إذا كان الجوال نفسه يشغّله، أغلق اللعبة وافتحها وحاول مرة ثانية.'); }
  e.target.value = '';
});
$('songDrop').addEventListener('click', async () => { await songs.drop(songOf.value).catch(() => {}); songNote(); });

// Who is on the course from the start; everyone else joins by comment.
const picked = new Set(race.starters.map(i => COUNTRIES[i].id));
const count = () => {
  $('picked').textContent = `${picked.size} من ${MAX}`;
  $('apply').disabled = picked.size < 2 || (picked.size === race.starters.length && race.starters.every(i => picked.has(COUNTRIES[i].id)));
};
const chips = ALL.map(c => {
  const b = el('button', { type: 'button', ariaPressed: String(picked.has(c.id)) }, icon(c), c.name);
  b.addEventListener('click', () => {
    if (!picked.delete(c.id) && picked.size < MAX) picked.add(c.id);
    b.ariaPressed = String(picked.has(c.id));
    count();
  });
  return b;
});
$('teams').append(...chips);
$('teamSeek').addEventListener('input', e => { const fits = seek(e.target.value); ALL.forEach((c, i) => { chips[i].hidden = !fits(c); }); $('teams').scrollTop = 0; });
$('apply').addEventListener('click', () => {
  store.set('starters', [...picked]);
  race.choose([...picked].map(id => COUNTRIES.findIndex(c => c.id === id)));
  if (race.phase === 'wait' || race.phase === 'lobby') { const p = race.phase; race.start(); if (p === 'lobby') race.stop(); }   // else from the next race
  count();
});
count();

// Countries that can still come in, a few at a time.
const found = g => !!(g.img || pics[g.id] || seen.includes(g));      // known to be on offer to this audience
let invited = '';
function invite() {
  const out = KNOWN.filter(i => !race.active.includes(i)), k = Math.floor(Math.max(0, clock) / 4) * 3;
  const three = [...new Set([0, 1, 2].map(n => out[(k + n) % out.length]))].filter(i => i >= 0), key = three.join();
  if (key === invited) return;
  invited = key;
  $('ways').replaceChildren(...three.map(i => el('span', {}, flag(i), COUNTRIES[i].name)));
}
// The host's choice of gifts; two countries never share one, so taking a gift hands the old one over.
function giftsChanged() {
  COUNTRIES.forEach((c, i) => totals[i].parentNode.querySelector('.gift').replaceWith(giftIcon(race.gifts[i])));
  giftRows();
}
function giveGift(i, g) {
  const other = g ? race.gifts.indexOf(g) : -1;
  if (other >= 0) race.gifts[other] = race.gifts[i];
  race.gifts[i] = g;
  store.set('gifts2', Object.fromEntries(COUNTRIES.map((x, k) => [x.id, race.gifts[k]?.id ?? null])));
  giftsChanged();
}
function giftRows() {                              // those that have a gift; any other country once it is looked for
  if (!$('giftBox').open) return;
  const text = $('giftSeek').value, fits = seek(text);
  $('gifts').replaceChildren(...COUNTRIES.map((c, i) => [c, i]).filter(([c, i]) => fits(c) && (text.trim() || race.gifts[i])).slice(0, 40).map(([c, i]) => {
    const pick = el('select', { ariaLabel: 'هدية ' + c.name }, el('option', { value: '', textContent: 'بدون هدية (الاسم يكفي)', selected: !race.gifts[i] }), ...[['موجودة في تيك توك عندك', true], ['غير مؤكدة', false]].map(([label, sure]) => el('optgroup', { label },
      ...allGifts().filter(g => found(g) === sure).map(g => el('option', { value: g.id, selected: g === race.gifts[i], textContent: `${g.icon ?? '🎁'} ${g.ar}${g.ar === g.name ? '' : ' · ' + g.name}` })))));
    pick.addEventListener('change', () => giveGift(i, allGifts().find(x => x.id === pick.value)));
    return el('label', { className: 'row' }, el('span', {}, icon(c), c.name), pick);
  }));
}
$('giftBox').addEventListener('toggle', giftRows);
$('giftSeek').addEventListener('input', giftRows);

const signs = [];                                 // each country's level, on top of its flag: the points stand alone below it, so neither is taken for the other
let signed = -1;
const totals = COUNTRIES.map((c, i) => {
  const points = el('b', { textContent: '0' }), b = el('button', { type: 'button', title: c.name }, signs[i] = badge(i), flag(i), giftIcon(race.gifts[i]), points);
  b.addEventListener('click', () => tap(i));
  return points;
});
giftsChanged();
function tap(i) {
  if (connected || aired || !race.active.includes(i) || !$('taps').checked) return;                     // on air, only the audience moves the jets
  wake();
  rehearse();
  race.add(i, 5, { type: 'tap', name: '' });
}
function view() {
  $('demo').hidden = connected || !bots;
}
// Try it as a viewer would: name a country, tap likes, send a gift.
$('guest').addEventListener('submit', e => {
  e.preventDefault();
  const user = 'guest', name = 'ضيف التجربة', text = $('guestText').value.trim(), what = e.submitter?.value ?? 'comment';
  if (connected || !text || !mayRehearse()) return;
  if (race.phase === 'lobby') race.start();
  const c = findCountry(text, COUNTRIES);
  if (c < 0) { $('guestNote').textContent = 'لم أجد هذه الدولة في اللعبة.'; return; }
  if (what === 'comment' && !bare(text, COUNTRIES[c])) { $('guestNote').textContent = 'هذا التعليق ما ينحسب. ينحسب اسم الدولة إذا انكتب لحاله.'; return; }
  rehearse();
  $('guestNote').textContent = '';
  take({ type: 'comment', user, name, text: COUNTRIES[c].name });
  if (what === 'likes') take({ type: 'like', user, name, count: 100 });
  if (what === 'gift') take({ type: 'gift', user, name, coins: 10 });
  $('panel').classList.remove('open');
});
$('bots').addEventListener('change', e => { bots = e.target.checked &&= !connected && mayRehearse(); view(); });
$('go').addEventListener('click', () => { wake(); $('panel').classList.remove('open'); if (race.phase === 'lobby' || race.phase === 'wait') race.start(true); else race.stop(!!aired);
  awake();
});
$('sound').addEventListener('change', wake);
$('soundTry').addEventListener('click', trySound);
document.querySelectorAll('[data-mix]').forEach(r => { r.value = mixed(r.dataset.mix); r.addEventListener('input', () => setMix(r.dataset.mix, +r.value)); });
/* A rehearsal of talking over the game: pretend viewers, the leader's song, and a recorded commentator in the host's place, over and over until it is stopped. */
let talk = null;
function hush() {
  if (!talk) return;
  try { talk.src?.stop(); } catch { /* not started yet */ }
  clearTimeout(talk.timer);
  if (talk.bots) $('bots').checked = bots = false;
  talk = null;
  $('talkBar').hidden = true;
  view();
}
async function rehearseTalk() {
  if (connected || talk) return;
  if (!$('sound').checked) { $('soundNote').textContent = 'الصوت مقفل. فعّل «الصوت» أولاً.'; return; }
  if (!mayRehearse()) return;
  wake(); awake();
  const mine = talk = { bots: !bots };
  $('bots').checked = bots = true;
  $('talkBar').hidden = false;
  $('panel').classList.remove('open');
  rehearse();
  if (race.phase === 'lobby' || race.phase === 'wait') race.start(true);
  view();
  try {
    const voice = rehearseTalk.voice ??= await audio.decodeAudioData(await (await fetch(asset('assets/talk.mp3'))).arrayBuffer());
    const say = () => {
      if (talk !== mine) return;
      mine.src = audio.createBufferSource();
      mine.src.buffer = voice;
      mine.src.connect(mixer.talk);
      mine.src.onended = () => { mine.timer = setTimeout(say, 2500); };
      mine.src.start();
    };
    mine.timer = setTimeout(say, 2500);
  } catch { hush(); $('soundNote').textContent = 'لم يصل صوت المعلّق. تأكد من الإنترنت ثم حاول مرة ثانية.'; }
}
$('talkTry').addEventListener('click', rehearseTalk);
$('talkStop').addEventListener('click', hush);
for (const t of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, () => { wake(); awake(); });   // a race started by a viewer has sound once the host has touched the screen
$('gear').addEventListener('click', () => { document.body.classList.remove('clean'); if ($('panel').classList.toggle('open')) showCame(); });
$('close').addEventListener('click', () => $('panel').classList.remove('open'));
// The folders of the panel: opening one closes the last, and its top stays in view.
for (const f of document.querySelectorAll('.fold')) f.addEventListener('toggle', () => {
  if (!f.open) return;
  document.querySelectorAll('.fold[open]').forEach(o => { if (o !== f) o.open = false; });
  $('panel').scrollTop += f.getBoundingClientRect().top - $('panel').getBoundingClientRect().top - 12;
});
$('clean').addEventListener('click', () => {
  document.body.classList.add('clean');
  $('panel').classList.remove('open');
  document.documentElement.requestFullscreen?.().catch(() => {});
});
// A stream must not end because the phone dimmed its screen. The first request has to come from a touch, so every touch asks, whatever the game is doing.
// An iPhone also plays a black, silent film out of sight: it holds the screen where the request is refused, and sound past the silent switch.
let lock, asking = false, film, heard = 0, stuck = 0;
const holds = () => lock && !lock.released, plays = () => film && !film.paused;
const awake = () => {
  if (document.hidden) return;
  if (audio && audio.state !== 'running') audio.resume().catch(() => {});   // iPhone pauses sound when apps switch
  if (iPhone || !navigator.wakeLock) {
    if (!film) {
      film = el('video', { id: 'film', src: asset('assets/awake.mp4'), playsInline: true });
      film.setAttribute('playsinline', '');
      film.addEventListener('timeupdate', () => { if (film.currentTime > 18) film.currentTime = 0; });      // `loop` would let the screen sleep
      film.addEventListener('ended', () => { film.currentTime = 0; film.play().catch(() => {}); });
      document.body.append(film);
    }
    if (film.paused) film.play().catch(() => {});
  }
  tellReady();
  if (asking || holds() || !navigator.wakeLock) return;
  asking = true;
  navigator.wakeLock.request('screen').then(l => { lock = l; }, () => {}).then(() => { asking = false; tellReady(); });
};
// what the host needs to know before going live
function tellReady() {
  $('ready').textContent = `${holds() || plays() ? '✓ الشاشة لن تنام' : '✗ الشاشة قد تنام: المس الشاشة مرة'}\n${!$('sound').checked ? '✗ الصوت مقفل من الإعدادات' : audio?.state === 'running' ? '✓ الصوت يعمل' : '✗ الصوت متوقف: المس الشاشة مرة'}`;
}
// starting a broadcast or a call can take the sound or the screen away without a word
setInterval(() => {
  if (document.hidden) return;
  if (audio?.state === 'running') {
    stuck = audio.currentTime === heard ? stuck + 1 : 0;
    heard = audio.currentTime;
    if (stuck === 2) { stuck = 0; audio.suspend().then(() => audio.resume()).catch(() => {}); }
  }
  if (audio || film || lock) awake();
  tellReady();
}, 2500);
document.addEventListener('visibilitychange', awake);
$('trial').addEventListener('change', e => { trial = +e.target.value; });
$('reset').addEventListener('click', () => { race.wins.fill(0); race.setXp(COUNTRIES.map(() => 0)); wins = {}; store.set('real', null); keepWins(); tally(); });
addEventListener('keydown', e => {
  if (/INPUT|SELECT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyH') document.body.classList.toggle('clean');
  if (/^Digit\d$/.test(e.code)) tap((+e.code[5] + 9) % 10);
});

// Pretend audience for rehearsals; always labelled on screen and off while connected.
setInterval(() => {
  if (!bots || connected || race.phase === 'lobby' || document.hidden || !race.active.length || (race.phase === 'wait' && clock - cutAt < 5)) return;
  rehearse();
  // most back a country already flying, now and then one brings a new aircraft
  const r = Math.random(), fresh = race.active.length < MAX && Math.random() < .04, k = Math.floor(Math.random() * 4);
  const country = fresh ? (Math.random() < .6 ? KNOWN[Math.floor(Math.random() * KNOWN.length)] : Math.floor(Math.random() * COUNTRIES.length)) : race.active[Math.floor(Math.random() * race.active.length)];
  const v = { user: `bot${country}-${k}`, name: 'مشاهد ' + (country * 4 + k + 1), country };
  take({ ...v, type: 'comment', text: COUNTRIES[v.country].name });
  if (r < .45) take({ ...v, type: 'like', count: 5 + Math.floor(Math.random() * 40) });
  else if (r < .58) take({ ...v, type: 'gift', coins: [1, 1, 5, 10, 30, 100][Math.floor(Math.random() * 6)] });
}, 420);

/* ---------- link to the stream: through server.js on a computer, directly on a phone ---------- */
function status({ state, user, message }) {
  const text = { idle: 'غير متصل', connecting: 'جاري الاتصال…', connected: `متصل ببث ${user}@`, retrying: message, ended: message, failed: message }[state] ?? message;
  $('status').textContent = text;
  $('status').className = state === 'connected' ? 'ok' : state === 'retrying' || state === 'failed' ? 'bad' : '';
  $('leave').hidden = state === 'idle' || state === 'ended' || state === 'failed';
  if (user && !$('user').value) $('user').value = user;
  const before = connected;
  onAir.state = state; onAir.note = state === 'connected' || state === 'idle' ? '' : String(message || text || '');
  if (state !== 'connected') watching = null;
  connected = state === 'connected' || (connected && (state === 'retrying' || state === 'connecting'));
  if (connected && !before) { trial = 0; $('trial').value = '0';                      // on air: the pretend audience and its points go
    hush();
    $('bots').checked = bots = false;
    if (rehearsed) { rehearsed = false; race.forget(); [...credits].forEach(drop); }
    came.comment = came.like = came.gift = log.length = given.length = 0;
    const real = store.get('real');
    if (real) { setRecord(real.wins, real.xp ?? {}); store.set('real', null); keepWins(); tally(); }
    const who = String(user || $('user').value || '?').toLowerCase();
    if (aired !== who) givers.clear();
    if (aired && aired !== who) { race.forget(); earned.coins = earned.gifts = 0; chat.length = 0; }     // another account: another audience
    aired = who; reach.begin(who, Date.now());
    race.recall(store.get('viewers', []), recent(store.get('viewersAt', 0)));         // whoever named a country in an earlier broadcast need not do it again
  }
  view();
}
const post = (path, body = {}) => fetch('/api/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
$('user').value = store.get('user', '');
$('join').addEventListener('submit', async e => {
  e.preventDefault();
  store.set('user', $('user').value);
  if (!local) return direct();
  try { const r = await post('connect', { user: $('user').value }); if (!r.ok) complain((await r.json()).message); }
  catch { complain(STOPPED); }
});
const complain = message => { $('status').textContent = message; $('status').className = 'bad'; };   // the link itself has not changed
const STOPPED = 'برنامج اللعبة متوقف. شغّل start.bat من جديد.';
$('leave').addEventListener('click', () => {
  if (local) return post('disconnect').catch(() => complain(STOPPED));
  euler.close();
  connected = false;
  status({ state: 'idle' });
});
const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const live = ev => {
  if (ev.type === 'room') { watching = ev.viewers; reach.room(ev.viewers, ev.total, Date.now()); return; }
  if (ev.type === 'join') { reach.join(ev.feed, Date.now()); if (ev.from && (roads[ev.from] || Object.keys(roads).length < 40)) roads[ev.from] = (roads[ev.from] ?? 0) + 1; return; }
  if (ev.type === 'penalty') { reach.official(ev); return; }
  take(ev); learn(ev);
  if (ev.type === 'gift') { earned.coins += ev.coins; earned.gifts += Math.max(1, Math.round(ev.coins / (ev.price || ev.coins || 1))); }
  else if (ev.type === 'comment') { chat.push([++chatN, ev.name, ev.text.slice(0, 140)]); if (chat.length > 40) chat.shift(); }
};
const recent = at => Date.now() - at < 600e3;
let kept = '';
function keep() {                                  // the race and its viewers' countries (the latest 3000) stay in this device: the phone may close the page at any moment
  if (!aired) return;
  const now = race.choices().slice(-3000), text = JSON.stringify(now);
  store.set('race', { at: Date.now(), who: aired, on: connected, race: race.save(), streaks: streaks(), counted: counted(), earned, givers: [...givers].slice(-500) });
  store.set('viewersAt', Date.now()); store.set('reach', reach.save());
  if (text !== kept) { kept = text; store.set('viewers', now); }
}
setInterval(() => { if (connected) keep(); }, 2000);
addEventListener('pagehide', () => { if (connected) keep(); });
document.addEventListener('visibilitychange', () => { if (connected && document.hidden) keep(); });
/** The page was closed in the middle of a broadcast: the race goes on from where it was, and the link is opened again. */
function restore() {
  const d = store.get('race');
  if (!d || !recent(d.at) || !race.load(d.race)) return false;
  aired = d.who;
  if (d.earned) Object.assign(earned, d.earned);
  for (const [k, n] of d.givers ?? []) givers.set(k, n);
  resume(d.streaks); recount(d.counted);
  race.recall(store.get('viewers', []), true);
  if (d.on && !local && $('key').value && $('user').value) direct();
  return true;
}
let keptXp = JSON.stringify(xpNow());
const keepLevels = () => { const t = JSON.stringify(xpNow()); if (t !== keptXp) { keptXp = t; keepWins(); } };
setInterval(keepLevels, 3000);                     // the phone may close the game at any moment: no point is lost
addEventListener('pagehide', keepLevels);
document.addEventListener('visibilitychange', keepLevels);
const euler = new EulerLink(live, status);
addEventListener('online', () => euler.wake());
document.addEventListener('visibilitychange', () => { if (!document.hidden) euler.wake(8000); });
$('rawCopy').addEventListener('click', async () => {
  const ways = Object.entries(roads).sort((a, b) => b[1] - a[1]).map(([w, n]) => `${w} ${n}`).join(', '), text = [...raw, ...(ways ? ['came by: ' + ways] : [])].join('\n');
  if (!text) { $('rawNote').textContent = 'لم تصل هدايا من البث بعد.'; return; }
  try { await navigator.clipboard.writeText(text); $('rawNote').textContent = 'انتسخ. الصقه في المحادثة.'; }
  catch { $('rawText').hidden = false; $('rawText').value = text; $('rawText').select(); $('rawNote').textContent = 'انسخ النص من المربع.'; }
});
function direct() {
  const user = $('user').value.trim().replace(/^.*tiktok\.com\//, '').replace(/^@/, '').replace(/[/?].*$/, ''), key = $('key').value.trim();
  if (!/^[\w.]{2,30}$/.test(user)) return complain('اكتب اسم المستخدم بالإنجليزية كما يظهر في حسابك.');
  if (!key) return complain('الصق مفتاح Euler Stream أولاً.');
  store.set('key', key);
  euler.connect(user, key);
}
if (local) {
  const es = new EventSource('/api/events');
  es.addEventListener('status', e => status(JSON.parse(e.data)));
  es.onerror = () => complain(STOPPED);
  es.addEventListener('live', e => live(JSON.parse(e.data)));
} else if (window.claude) { $('link').hidden = true; $('nolink').hidden = false; } // previews cannot open connections
else { $('keyRow').hidden = false; $('key').value = store.get('key', ''); $('keyHelp').hidden = !!$('key').value; }

/* ---------- the host's second phone: control.html drives this game through remote.js. Until it is turned on in the panel none of this runs, and remote.js is not even fetched ---------- */
const far = { on: false, code: '', ...store.get('remote', {}) }, BOOT = Math.random().toString(36).slice(2, 10);
let hand = null, handKit = null, handUp = 0, handSeen = 0, handN = 0, handBeat = 0;
const handNear = () => Date.now() - handSeen < 12000;
function handTell(failed) {
  $('remoteBox').hidden = !far.on;
  if (!far.on) return;
  $('remoteCode').textContent = far.code ? far.code.slice(0, 5) + '-' + far.code.slice(5) : '…';
  $('remoteNote').textContent = failed ? '✗ تعذّر تشغيل التحكم. تأكد من الإنترنت، ثم أطفئه وشغّله من جديد.'
    : (handUp ? '✓ اللعبة متصلة بخط التحكم' : '✗ اللعبة لم تتصل بخط التحكم بعد. تأكد من الإنترنت') + '\n' + (handNear() ? '✓ الجوال الثاني متصل الآن' : '✗ الجوال الثاني غير متصل الآن');
  $('remoteNote').className = !failed && handUp && handNear() ? 'ok' : '';
}
/** What the second phone shows: the race as it stands, whose support waits for a country, and the switches. */
function handState() {
  const held = [...race.viewers].filter(([, v]) => v.country < 0 && v.pending > 0).reverse();
  return { k: 'state', boot: BOOT, n: ++handN, now: Date.now(), phase: race.phase, left: Math.max(0, Math.ceil(race.left)), live: connected, coin: settings.coin, sound: $('sound').checked, raceSeconds: settings.raceSeconds, autoNext: !!settings.autoNext,
    air: onAir.state, airNote: onAir.note, reach: connected || reach.word ? reach.read(Date.now()) : { level: 'off' }, viewers: connected ? watching : null, coins: earned.coins, gifts: earned.gifts,
    row: race.ranking().map(i => [COUNTRIES[i].id, race.points[i], race.bank[i]]), held: held.slice(0, 20).map(([key, v]) => [key, v.name ?? '', v.pending]), more: Math.max(0, held.length - 20) };
}
/** The rest of what the second phone can change. It is sent when asked for, and again whenever any of it has changed, from either phone. */
function handSetup() {
  return { k: 'setup', engine: $('engine').checked, songsOn: $('songs').checked, icons: $('icons').checked, mix: { fx: mixed('fx'), song: mixed('song'), talk: mixed('talk') },
    launch: settings.launch, comment: settings.comment, likesPerPoint: settings.likesPerPoint,
    own: Object.fromEntries(Object.entries(songs.own).map(([id, s]) => [id, String(s.name ?? '')])),
    gifts: Object.fromEntries(COUNTRIES.map((c, i) => [c.id, race.gifts[i]?.id]).filter(([, g]) => g)), seen: seen.map(g => [g.id, g.ar || g.name]) };
}
/** A file from the second phone comes in pieces, each one answered; a piece said twice is kept once. */
const PIECES = 400, pieces = new Map();
function handPart(m) {
  const n = Math.round(+m.n), i = Math.round(+m.i);
  if (typeof m.file !== 'string' || !(n >= 1 && n <= PIECES) || !(i >= 0 && i < n) || typeof m.data !== 'string' || m.data.length > 70000) return 'ملف غير صالح';
  if (!pieces.has(m.file)) { for (const k of pieces.keys()) if (pieces.size >= 2) pieces.delete(k); pieces.set(m.file, Array(n).fill(null)); }      // one file at a time, or two: an abandoned one makes way
  const list = pieces.get(m.file);
  if (list.length !== n) return 'ملف غير صالح';
  list[i] ??= Uint8Array.from(atob(m.data), ch => ch.charCodeAt(0));
  return '';
}
/** The whole file, once every piece is here; null until then. It is handed over once. */
function handFile(id, name, type = '') {
  const list = pieces.get(id);
  if (!list || list.some(p => !p)) return null;
  pieces.delete(id);
  return new File(list, String(name || 'song').slice(0, 80), { type: String(type).slice(0, 40) });
}
const clean = (t, n) => [...String(t ?? '').replace(/[\p{Cf}\p{Zl}\p{Zp}\p{Cc}]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, n).join('');
/** The gift of an entry in `given`, as the list knows it, or as the stream described it. */
const giftSeen = l => allGifts().find(g => sameGift(g, { id: l.id, gift: l.gift })) ?? { id: l.id, name: l.gift, ar: l.gift };
const handSay = text => hand?.send({ k: 'note', text });
/** Does what the second phone asked. Returns '' when done, or why not, in words for the host. */
function handDo(m) {
  const c = COUNTRIES.findIndex(x => x.id === m.country);
  if (m.do === 'start') { if (race.phase !== 'lobby' && race.phase !== 'wait') return 'السباق بدأ قبل'; wake(); race.start(true); awake(); }
  else if (m.do === 'stop') { if (race.phase === 'lobby' || race.phase === 'wait') return 'لا يوجد سباق الآن'; race.stop(!!aired); }
  else if (m.do === 'support') {                   // counts as a gift of that many coins from nobody: no supporter's name comes of it
    const coins = Math.round(+m.coins);
    if (c < 0 || !(coins >= 1 && coins <= 1e6)) return 'الدولة أو العدد غير صحيح';
    if (!connected && !aired) rehearse();          // off the air it is a rehearsal like any other: what it wins is taken back when a stream begins
    const points = Math.round(coins * settings.coin), mine = m.as === 'name', words = clean(m.text, SENTENCE) || 'دعم ' + COUNTRIES[c].name, whose = mine ? righted(words, givers, coins) : '';
    if (mine && said(words) && !((givers.get(giver(said(words))) ?? 0) >= coins)) return `${said(words)} ما دعم بهذا العدد في هذا البث. غيّر الجملة`;
    if (mine && race.phase === 'podium') return 'انتظر حتى ينتهي عرض الفائز';      // nothing is written over it
    where = []; race.add(c, points, { type: 'gift' }); const to = where.at(-1); where = null;      // with no name: the boards and the winner's supporters are for viewers, the host's words are in the line below
    if (mine) { credit({ country: c, words }); if (whose) { givers.set(giver(whose), givers.get(giver(whose)) - coins); flew(whose, c); } }
    log.unshift({ ev: { gift: 'دعم يدوي', name: mine ? words : 'جوال التحكم', coins }, to, points }); log.length = Math.min(log.length, 40);
  } else if (m.do === 'assign') {                  // a viewer whose gifts wait for a country is given one
    if (c < 0) return 'الدولة غير معروفة';
    where = []; const held = race.assign(String(m.key), c), to = where.filter(d => d.type === 'gift').at(-1); where = null;
    if (!held) return 'هذا الدعم وصل دولته قبل';
    for (const l of log) if (!l.to && l.ev.user === m.key) l.to = { ...to, points: l.points };
    if (to) for (const l of given) if (l.country < 0 && l.user === m.key) Object.assign(l, { country: c, book: bookOf(to) });
  } else if (m.do === 'move') {                    // a viewer's own gifts went to a country they did not mean
    const l = given.find(x => x.n === m.n);
    if (c < 0 || !l) return 'هذا الدعم غير موجود الآن';
    if (l.country === c) return 'دعمه في هذه الدولة أصلًا';
    if (race.phase === 'podium') return 'انتظر حتى ينتهي عرض الفائز';
    const from = l.country; let to;
    where = []; quiet = true;
    try { if (from < 0) race.assign(l.user, c); else race.shift(l.user, l.name, from, c, l.points, l.book); to = where.filter(d => d.type === 'gift').at(-1); } finally { where = null; quiet = false; }
    if (!to) return 'هذا الدعم وصل دولته قبل';
    for (const x of from < 0 ? given.filter(x => x.country < 0 && x.user === l.user) : [l]) Object.assign(x, { country: c, book: bookOf(to) });
    for (const x of log) if (x.ev.user === l.user && (x.ev.gift ?? '') === l.gift && (from < 0 ? !x.to : x.to?.country === from)) x.to = { ...to, points: x.points };
    credit({ country: c, name: l.name, user: l.user }); flew(l.name, c);
  } else if (m.do === 'set' && m.what === 'sound') { $('sound').checked = !!m.to; wake(); tellReady(); }
  else if (m.do === 'set' && m.what === 'autoNext') { settings.autoNext = $('autoNext').checked = !!m.to; store.set('settings', settings); }
  else if (m.do === 'set' && m.what === 'raceSeconds' && [...$('raceSeconds').options].some(o => +o.value === m.to)) { settings.raceSeconds = m.to; $('raceSeconds').value = m.to; store.set('settings', settings); }
  // the rest goes the way of the panel itself: the switch is turned or the number written there, and what the panel does on a change is done
  else if (m.do === 'set' && ['engine', 'songs', 'icons'].includes(m.what)) { if ($(m.what).checked !== !!m.to) $(m.what).click(); }
  else if (m.do === 'set' && m.what === 'mix' && Object.hasOwn(MIX, m.key) && m.to >= 0 && m.to <= 100) setMix(m.key, Math.round(m.to));
  else if (m.do === 'set' && m.what === 'launch' && [...$('launch').options].some(o => o.value === m.to)) { $('launch').value = m.to; $('launch').dispatchEvent(new Event('change')); }
  else if (m.do === 'set' && ['comment', 'likesPerPoint', 'coin'].includes(m.what) && Number.isFinite(+m.to)) { $(m.what).value = Math.round(+m.to); $(m.what).dispatchEvent(new Event('change')); }
  else if (m.do === 'gift') {                      // a country's own gift, or none: its name is enough then
    const g = m.gift ? allGifts().find(x => x.id === String(m.gift)) : undefined;
    if (c < 0 || (m.gift && !g)) return 'الدولة أو الهدية غير معروفة';
    giveGift(c, g);
  } else if (m.do === 'earned') { earned.coins = earned.gifts = 0; }      // the count of the stream's coins starts again
  else if (m.do === 'part') { const why = handPart(m); if (why) return why; return ''; }
  else if (m.do === 'song') {                      // every piece has come: the song is the country's from now on, cut and kept as one chosen on this phone is
    const id = m.country === 'common' ? 'common' : COUNTRIES[c]?.id, file = id && handFile(m.file, m.name, m.type);
    if (!id) return 'الدولة غير معروفة';
    if (!file) return 'لم يصل الملف كاملاً. حاول مرة ثانية';
    wake();
    songs.keep(id, file, Math.max(0, Math.min(600, +m.from || 0)), audio).then(saved => { songNote(); handSay(saved ? '✓ انحفظت الأغنية في جوال البث' : '✓ الأغنية تعمل حتى تغلق اللعبة: المتصفح لم يسمح بالحفظ'); },
      e => handSay(e?.message === 'silent' ? '✗ ما لقينا صوتاً في هذا الملف. جرّب ملف صوت مثل MP3' : '✗ تعذّر فتح هذا الملف في جوال البث. جرّب ملف صوت مثل MP3'));
  } else if (m.do === 'songDrop') {
    const id = m.country === 'common' ? 'common' : COUNTRIES[c]?.id;
    if (!id || !songs.own[id]) return 'ما لها أغنية منك';
    songs.drop(id).catch(() => {}).then(() => songNote());
  }
  else return 'أمر غير معروف';
  if (aired) keep();
  if ($('panel').classList.contains('open')) showCame();
  return '';
}
function handHear(m) {
  handSeen = Date.now();
  if (m.k === 'cmd') {
    let why;
    try { why = handKit.timely(m) ? handDo(m) : 'ساعة أحد الجوالين غير مضبوطة'; } catch (e) { console.error(e); why = 'تعذّر التنفيذ'; }
    hand?.send({ k: 'ack', re: m.id, ok: !why, why });
    if (m.do === 'part') return;                   // a file is many pieces: the race is not told again after each
  }
  if (m.k === 'ask') { handSent.setup = handSent.given = ''; handSent.chat = Math.max(0, chatN - 30); }      // a phone that has just come: everything again
  hand?.send(handState());
  handMore();
}
/** The setup when it is not what was last sent, and the comments that came since: only while the second phone listens. */
const handSent = { setup: '', given: '', chat: 0 };
function handMore() {
  if (!hand || !handNear()) return;
  const text = JSON.stringify(handSetup());
  if (text !== handSent.setup) { handSent.setup = text; hand.send(JSON.parse(text)); }
  const list = given.slice(0, 20).map(l => { const g = giftSeen(l); return [l.n, l.name, faces.get(l.user) ?? '', g.ar || g.name, g.img ?? pics[g.id] ?? l.pic, l.count, l.points, COUNTRIES[l.country]?.id ?? '']; }), paid = [...givers].slice(-200), row = JSON.stringify([list, paid]);
  if (row !== handSent.given) { handSent.given = row; hand.send({ k: 'given', list, paid }); }
  if (handSent.chat > chatN) handSent.chat = 0;
  if (handSent.chat < chatN) { hand.send({ k: 'chat', list: chat.filter(l => l[0] > handSent.chat).slice(-12) }); handSent.chat = chatN; }
}
async function handOn() {
  if (hand || !far.on) return;
  handKit ??= await import('./remote.js');
  if (hand || !far.on) return;
  if (!handKit.tidy(far.code)) { far.code = handKit.newCode(); store.set('remote', far); }
  const mine = hand = new handKit.Link({ code: far.code, role: 'game', brokers: handKit.relays(location), hear: handHear, tell: n => { if (hand === mine) { handUp = n; handTell(); } } });
  handBeat = setInterval(() => { if (handNear()) { mine.send(handState()); handMore(); } if ($('panel').classList.contains('open')) handTell(); }, 1000);
  handTell();
  await mine.open();
}
function handOff() { clearInterval(handBeat); hand?.close(); hand = null; handUp = handSeen = 0; handSent.setup = handSent.given = ''; handTell(); }
const handStart = () => handOn().catch(e => { console.error(e); handOff(); handTell(true); });
if (!$('remoteOn')) { /* the page of an earlier version may still be on the phone for one visit: it has no such switch */ }
else if (globalThis.ASSETS || window.claude) { $('remoteOn').disabled = true; $('remoteNo').hidden = false; }      // a try-out copy cannot open connections
else {
  $('remoteOn').checked = far.on;
  $('remoteOn').addEventListener('change', e => { far.on = e.target.checked; store.set('remote', far); if (far.on) handStart(); else handOff(); });
  $('remoteNew').addEventListener('click', () => { handOff(); far.code = ''; $('remoteLink').hidden = true; handStart(); });
  $('remoteCopy').addEventListener('click', async () => {
    if (!far.code) return;
    const link = new URL('control.html', location.href.split(/[?#]/)[0]).href + '#' + far.code;
    try { await navigator.clipboard.writeText(link); $('remoteCopy').textContent = '✓ انتسخ الرابط'; setTimeout(() => { $('remoteCopy').textContent = 'انسخ رابط صفحة التحكم'; }, 2500); }
    catch { $('remoteLink').hidden = false; $('remoteLink').value = link; $('remoteLink').select(); }
  });
  addEventListener('online', () => hand?.wake());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) hand?.wake(); });
  if (far.on) handStart();
}

/* ---------- start ---------- */
let ready;   // pictures first shown at the start and the win, fetched early so a weak network cannot spoil them
tally(); view();
// The whole game is fetched the first time it is opened and kept on the phone. On a slow network the host may go in and let the rest follow.
let slow;
const saving = keepAll(share => {
  slow ??= setTimeout(() => { $('skip').hidden = false; }, 12000);
  $('keep').hidden = false; $('kept').value = share; $('keptNote').textContent = Math.floor(share * 100) + '%';
}, new Promise(go => $('skip').addEventListener('click', go))).then(() => { clearTimeout(slow); $('keep').hidden = true; });
saving.then(loadJets).then(() => {
  $('wait').hidden = true;
  ready = [...['count1', 'count2', 'count3', 'nobody', 'dcomma', ...[...'0123456789'].map(d => 'd' + d)].map(n => `gold_${n}`), 'ui_trophy', 'ui_rank0', 'ui_rank1', 'ui_rank2', 'ui_rank3', 'ui_rank4', 'ui_medal1', 'ui_medal2', 'ui_medal3'].map(n => el('img', { src: asset(`assets/${n}.webp`) }));
  if (restore()) { /* on from where it was */ } else if (settings.launch === 'off') phase('lobby'); else race.start();   // lined up and waiting for the first support
  let last = performance.now();
  const loop = now => { requestAnimationFrame(loop); const s = (now - last) / 1000; last = now; frame(s); };
  requestAnimationFrame(loop);
}).catch(err => { console.error(err); $('load').textContent = 'تعذّر تحميل اللعبة. حدّث الصفحة.'; });
window.game = { take, live, status, earned, reach, roads, race, jets, songs, camera, get dyed() { return dyed; }, get guard() { return guard; } };
