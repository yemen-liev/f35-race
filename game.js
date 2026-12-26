// The picture, sound and controls. The rules live in rules.js.
import * as THREE from './assets/three.module.min.js';
import { EulerLink } from './euler.js';
import { Drones, Fireworks, Sparks, flames, follow, glowing, shape } from './show.js';
import { Songs } from './songs.js';
import { COUNTRIES as ALL, SALUTE, DEFAULTS, MAX, Race, GIFTS, sameGift, findCountry, lineup } from './rules.js';

const $ = id => document.getElementById(id);
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('f35race.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('f35race.' + k, JSON.stringify(v)); return true; } catch { return false; } }, // false: private window
};
const COUNTRIES = ALL, starters = () => lineup(store.get('starters') ?? location.hash.slice(1).split('-')).map(c => ALL.indexOf(c));
const LANE = 9.2, SPEED = 185, CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const num = n => Math.round(n).toLocaleString('en-US');
const short = n => n < 1e4 ? num(n) : n.toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const asset = path => globalThis.ASSETS?.[path] ?? path;   // the one-file build carries its assets inside
const icon = c => el('img', { src: asset(`assets/flag_${c.id}.png`), alt: '' });
const flag = i => icon(COUNTRIES[i]);
// golden words and digits modelled in Blender
const gold = (name, alt) => el('img', { className: 'gold', src: asset(`assets/gold_${name}.webp`), alt });
const digits = text => { const s = el('span', { className: 'digits', role: 'img', ariaLabel: text }, ...[...text].map(c => gold(c === ',' ? 'dcomma' : 'd' + c, ''))); return s; };

for (const n of ['red', 'dark', 'cream']) $('stage').style.setProperty('--' + n + '-board', `url("${asset(`assets/ui_${n}.webp`)}")`);

const INVITE = 'حط اسم بلدك وادخل التحدي';       // nothing on screen may ask for gifts: TikTok can restrict a stream for it
const saved = store.get('settings', {});
if (saved.launch === 'gift') delete saved.launch;
delete saved.doubleEnd;
if (!store.get('coin20')) { delete saved.coin; store.set('settings', saved); store.set('coin20', true); }   // a coin is now worth 20 points
const race = new Race(COUNTRIES, saved, onRace, starters());
let wins = store.get('wins', {});            // by country id, so changing the line-up keeps them
if (Array.isArray(wins)) wins = Object.fromEntries(wins.map((w, i) => [ALL[i].id, w]));
COUNTRIES.forEach((c, i) => { race.wins[i] = wins[c.id] ?? 0; });
// Gifts: the list, any other one-coin gift seen on a stream, and which one belongs to each country.
const seen = store.get('seenGifts', []).filter(g => g?.id && g.name), pics = store.get('giftPics', {}), ownGifts = store.get('gifts2', {});
const allGifts = () => [...GIFTS, ...seen];
COUNTRIES.forEach((c, i) => { race.gifts[i] = allGifts().find(g => g.id === ownGifts[c.id]) ?? race.gifts[i]; });
const giftIcon = g => {
  const sign = () => el('i', { className: 'gift', textContent: g.icon ?? '🎁' }), pic = g.img ? asset(g.img) : pics[g.id];
  if (!pic) return sign();
  const im = el('img', { className: 'gift', src: pic, alt: g.name });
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
const keepWins = () => { COUNTRIES.forEach((c, i) => { wins[c.id] = race.wins[i]; }); store.set('wins', wins); };
let connected = false, bots = false, rehearsed = false;

/* ---------- 3D scene: the course scrolls, the jets hold formation ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true });
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#cf7b42', 260, 620);
const camera = new THREE.PerspectiveCamera(50, 9 / 16, 1, 900);
const air = new THREE.HemisphereLight('#f3f0ff', '#a8703f', 1.5), sun = new THREE.DirectionalLight('#fff0d8', 3);
scene.add(air);
sun.position.set(-62, 80, 40);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 95, bottom: -95, near: 1, far: 260 });
scene.add(sun);

const load = new THREE.TextureLoader();
const texture = (src, repeat) => {
  const t = load.load(asset(src));
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
};
// the sunset made in Blender lights the aircraft and is the sky they climb into
const sky = texture('assets/sky.webp');
sky.mapping = THREE.EquirectangularReflectionMapping;
scene.background = scene.environment = sky;
scene.backgroundRotation.y = scene.environmentRotation.y = Math.PI / 2;
scene.environmentIntensity = .75;
const fireworks = new Fireworks(scene, src => load.load(asset(src))), sparks = new Sparks(scene, 7000), drones = new Drones(scene), GOLD = glowing('#ffc04a');
// a flag's lights: its colours and gold; white only where there is little else, since fire is white already
const festive = colors => { const all = [...new Set(colors)], bright = all.filter(c => c !== '#ffffff'); return [...(bright.length > 1 ? bright : all), '#ffc04a'].map(glowing); };
let show = null;                                   // paths keyed in Blender, from show.json
const rush = { value: 0 };                          // 0 still, 1 at full race speed
const sandMap = texture('assets/sand.jpg', [14, 14]);
// the tile is a grey noise: tint it between two sands
const sandMat = new THREE.MeshLambertMaterial({ map: sandMap });
sandMat.onBeforeCompile = s => { s.uniforms.rush = rush; s.fragmentShader = 'uniform float rush;\n' + s.fragmentShader.replace('#include <map_fragment>',
  // at speed the grains smear into streaks along the way: the same sand, stretched eight times
  'float g=mix(texture2D(map,vMapUv).r,texture2D(map,vMapUv*vec2(1.,.12)).r,rush); float h=texture2D(map,vMapUv*.23).r; diffuseColor.rgb=mix(vec3(.40,.22,.11),vec3(.66,.43,.24),smoothstep(.02,.5,mix(g,h,.4)));'); };
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), sandMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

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
const white = new THREE.MeshLambertMaterial({ color: '#f7f2e8' }), red = new THREE.MeshLambertMaterial({ color: '#c8102e' });
const EDGE = MAX * LANE / 2 + 6, rows = [...Array(24)].map((_, i) => -560 + i * 30), long = rows.filter((_, i) => i % 2 === 0);
const lanes = field(new THREE.BoxGeometry(.7, .1, 30), white, long.flatMap(z => [...Array(MAX + 3)].map((_, k) => [(k - MAX / 2 - 1) * LANE, .08, z])), 60);
// one side at a time, so the course can widen as aircraft join
const posts = [-1, 1].flatMap(side => [0, 1].map(odd => Object.assign(field(new THREE.BoxGeometry(2.6, 4, 2.6), odd ? red : white,
  long.filter((_, i) => i % 2 === 0).flatMap(z => [0, 1, 2, 3, 4].filter(k => k % 2 === odd).map(k => [0, 2 + 4 * k, z])), 120, true), { side })));

// streaks of air rushing past, faster than the ground; the harder the race, the clearer they are
const airMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
const wind = field(new THREE.BoxGeometry(.13, .05, 34), airMat, [...Array(26)].flatMap(() => {
  const x = (Math.random() - .5) * 110, y = 5 + Math.random() * 34, z = Math.random() * 240;
  return [-560, -320, -80].map(from => [x, y, from + z]);
}), 240);
moving.at(-1)[3] = 2.1;

{ // hills on both sides, periodic along the course so the wrap cannot be seen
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
const BRIGHT = ['#36c5ff', '#b04bff'].map(glowing);
let wonAt = 0, rockets = [], flash = 0;
const flashLight = new THREE.PointLight('#ffffff', 0, 0, 0);
scene.add(flashLight);
// the display's five colours: two from the flag, gold, and two that go with any flag
function paintParty(colors) { const own = festive(colors); near = [own[0], own[own.length > 2 ? 1 : 0], GOLD, ...BRIGHT]; }
function shell(at, size, color, kind) {
  fireworks.burst(at, size, color, kind, kind ? 2.3 : 1.7);
  flash = 1;
  flashLight.color.setRGB(color.r, color.g, color.b);
  flashLight.position.copy(at);
  boom(size > 15 ? .5 : .25);
}
// The firework display is written in airshow.py: every shell has its second, its place, its size, its kind and its colour.
let program = [], cue = 0, near = [];
function display(name) { program = show && !CALM ? show.cues[name] : []; cue = 0; }
function celebrate(t, run, dt) {
  const { rise } = show.cues, move = run / dt;
  for (; cue < program.length && t >= program[cue][0] - rise; cue++) {   // a rocket leaves early, to arrive on time
    const [when, x, y, z, size, kind, color] = program[cue], low = size < 12;
    rockets.push({ at: new THREE.Vector3(x, y, z - move * (when - t)).add(home), t: 0, long: Math.max(.05, when - t), climb: low ? 6 : size * 2.2, size, kind, color: near[color], low });
  }
  for (const k of rockets) k.at.z += run;         // shells hang still in the air while the flight goes past them
  rockets = rockets.filter(k => {
    k.t += dt;
    const p = Math.min(1, k.t / k.long);
    v3.copy(k.at); v3.y -= k.climb * (1 - p) ** 2;
    for (let i = 0; i < 2; i++) sparks.emit(v3.x, v3.y - i * .8, v3.z, (Math.random() - .5) * 3, -6, (Math.random() - .5) * 3, .5, k.size * .045, GOLD);
    if (p < 1) return true;
    if (k.kind === 'burst' || k.kind === 'willow') shell(k.at, k.size, k.color, k.kind === 'willow' ? 1 : 0);
    else { shape(sparks, k.kind, k.at, k.size * .8, [k.color, k.color, GOLD], camera); flash = 1; boom(.5); }
    return false;
  });
}

function gate(src, color) {
  const g = new THREE.Group(), w = EDGE * 2 + 6, body = new THREE.MeshLambertMaterial({ color });
  for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(3, 34, 3), body); leg.position.set(s * w / 2, 17, 0); g.add(leg); }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(w, 9), new THREE.MeshBasicMaterial({ map: texture(src) }));
  sign.position.set(0, 33, 1.6); sign.rotation.x = -.35;
  const beam = new THREE.Mesh(new THREE.BoxGeometry(w, 9.6, 1.6), body);
  beam.position.y = 33; beam.rotation.x = -.35; beam.castShadow = true;
  const line = new THREE.Group();
  const cell = new THREE.PlaneGeometry(3, 3).rotateX(-Math.PI / 2), ink = new THREE.MeshLambertMaterial({ color: '#1c1512' });
  const cols = Math.floor(MAX * LANE / 3);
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
const jets = [], BEHIND = 170;                     // every country's aircraft; those not in the race wait out of sight behind the camera
let flameMat;
async function loadJets() {
  fetch(asset('assets/show.json')).then(r => r.json()).then(d => { show = d; }).catch(() => {});
  const model = await (await fetch(asset('assets/f35.json'))).json();
  const build = part => {
    const g = new THREE.BufferGeometry();
    for (const [k, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) if (part[k]) g.setAttribute(k, new THREE.Float32BufferAttribute(part[k], size));
    g.setIndex(part.index);
    return g;
  };
  const skin = build(model.paint), parts = build(model.parts);
  const partMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .22, metalness: .55, side: THREE.DoubleSide });
  const { mat, geos } = flames(src => load.load(asset(src)));
  flameMat = mat;
  const wake = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .22, depthWrite: false, side: THREE.DoubleSide });
  const trailGeo = new THREE.BoxGeometry(.16, .05, 26).translate(0, 0, 13);
  // the cone of vapour round an aircraft that breaks away: open at the back, thickest at its rim
  const coneGeo = new THREE.CylinderGeometry(1.2, 6.4, 7, 28, 1, true).rotateX(Math.PI / 2);
  const coneMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { a: { value: 0 } },
    vertexShader: 'varying vec2 p; void main(){ p=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float a; varying vec2 p; void main(){ float k=1.-p.y; gl_FragColor=vec4(1.,1.,1.,a*smoothstep(0.,.75,k)*smoothstep(1.,.86,k)); }' });
  COUNTRIES.forEach((c, i) => {
    const map = texture(`assets/paint_${c.id}.png`);
    const root = new THREE.Group(), fire = new THREE.Group();
    const body = new THREE.Mesh(skin, new THREE.MeshPhysicalMaterial({ map, roughness: .42, clearcoat: 1, clearcoatRoughness: .07, side: THREE.DoubleSide }));
    const rest = new THREE.Mesh(parts, partMat);
    body.castShadow = rest.castShadow = true;
    fire.add(...geos.map(geo => new THREE.Mesh(geo, mat)));
    const trails = [-5.2, 5.2].map(x => { const t = new THREE.Mesh(trailGeo, wake); t.position.set(x, 0, 3); return t; });
    const cone = new THREE.Mesh(coneGeo, coneMat());
    cone.visible = false;
    root.add(cone, body, rest, fire, ...trails);
    root.scale.setScalar(.92);
    root.visible = false;
    scene.add(root);
    const j = { light: festive(c.colors), root, fire, trails, cone, burst: 0, push: 0, map, x: null, vx: 0, asked: 0, ready: false, z: BEHIND, vz: 0, boost: 0, roll: 0, seed: i * 1.7, sx: 0, sy: 0 };
    jets.push(j);
  });
}

/* ---------- what the race tells the screen ---------- */
function onRace(kind, d) {
  if (kind === 'cheer') {
    const j = jets[d.country], gift = d.type === 'gift';
    if (!j || !race.active.includes(d.country)) return;
    j.boost = Math.min(3, j.boost + (gift ? .9 : .3) + Math.log10(1 + d.points) * .5);
    if (gift) j.burst = 1;
    if (gift) j.push += Math.min(70, 20 + 14 * Math.log10(1 + d.points));       // a gift is a push that can be seen
    if (d.type !== 'tap' || pops < 14) pop(j, '+' + num(d.points), gift);
    if (gift) {
      say(d.country, d.name, 'يدعم ' + COUNTRIES[d.country].name);
      // every gift sets off a firework in the flag's colours above its aircraft
      const p = j.root.position, c = j.light[Math.floor(Math.random() * j.light.length)];
      if (race.phase !== 'podium') fireworks.burst(v3.set(p.x, p.y + 4, p.z - 21), Math.min(16, 7 + Math.log10(1 + d.points) * 2.6), c, d.points >= 300 ? 1 : 0, 1.3);
      if (d.points >= 1000) shout(d.country, d.name, d.points);
      beep(520, .1); beep(780, .16, .1);
    } else beep(300 + d.country * 22, .05, 0, .04);
  } else if (kind === 'join') say(d.country, d.name, 'يشجع ' + COUNTRIES[d.country].name);
  else if (kind === 'enter') { showBanner(flag(d.country), COUNTRIES[d.country].name + ' تدخل السباق'); beep(440, .14); beep(660, .14, .12); beep(880, .3, .24); if (jets[d.country]) jets[d.country].boost = 3; }
  else if (kind === 'full') { if (clock - lastFull > 4) { lastFull = clock; say(d.country, d.name, 'تدخل طائرتكم السباق القادم'); } }
  else if (kind === 'choose') say(-1, d.name, INVITE);
  else if (kind === 'lead') {
    if (clock - lastLead > 5) { lastLead = clock; announce(d.country, 'في الصدارة'); }
  }
  else if (kind === 'launch') showBanner(flag(d.country), el('bdi', { textContent: d.name || COUNTRIES[d.country].name }), d.name ? ' أطلق السباق' : ' أطلقت السباق');
  else if (kind === 'phase') phase(d.phase);
}

let pops = 0;
function pop(j, text, gift) {
  if (pops > 40) return;
  pops++;
  const p = el('div', { className: 'pop big' + (gift ? ' bonus' : ''), textContent: text });
  p.style.left = j.sx + (Math.random() - .5) * 26 + 'px';
  p.style.top = j.sy - (gift ? 30 : 4) + 'px';                                // the two never lie on each other
  $('pops').append(p);
  setTimeout(() => { p.remove(); pops--; }, 1500);
}
function say(country, name, text) {
  const p = el('p', {}, ...(country >= 0 ? [flag(country)] : []), el('bdi', { textContent: name }), el('span', { textContent: text }));
  $('feed').append(p);
  while ($('feed').children.length > 3) $('feed').firstChild.remove();
  setTimeout(() => p.remove(), 5000);
}
let shoutTimer, lastLead = -9, lastFull = -9;
function shout(country, name, points) { showBanner(el('bdi', { textContent: name }), ' يطلق ' + COUNTRIES[country].name, flag(country), el('bdi', { dir: 'ltr', textContent: '+' + num(points) })); }
function announce(country, text) { showBanner(...(country >= 0 ? [flag(country), COUNTRIES[country].name + ' '] : []), text); }
function showBanner(...kids) {
  $('banner').replaceChildren(...kids);
  $('banner').hidden = false;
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
  if (p === 'wait' || p === 'countdown') race.undecided().slice(-3).forEach(name => say(-1, name, INVITE));   // said during the show, when nobody saw it
  $('pops').hidden = $('feed').hidden = p === 'podium';
  view();
  $('go').textContent = p === 'lobby' ? 'ابدأ السباق' : p === 'wait' ? 'انطلق الآن' : 'أوقف السباق';
  if (p === 'lobby' || p === 'wait') { startGate.visible = endGate.visible = false; }
  if (p === 'countdown') { startGate.visible = true; endGate.visible = false; lastTick = 0; $('count').replaceChildren(); awake(); }
  if (p === 'race') { lastLead = clock; beep(1100, .5); jets.forEach(j => { j.boost = 1.6; j.burst = 1; }); }
  if (p === 'finish') { endGate.visible = true; endGate.position.z = -SPEED * 3; beep(880, .25); beep(1100, .5, .25); }
  if (p === 'podium') podium();
}

function podium() {
  const { winner, points } = race.result;
  keepWins();
  tally();
  const next = el('footer', { textContent: race.settings.autoNext ? (race.settings.launch === 'off' ? 'السباق القادم بعد لحظات' : INVITE) : 'شكراً لكل من شجّع' });
  if (winner < 0) {
    $('podium').replaceChildren(el('div', { className: 'crown' }, el('h1', {}, gold('nobody', 'لا فائز')), el('b', { textContent: 'لم تحصل أي دولة على تشجيع' })),
      el('div', { className: 'card' }, next));
    return;
  }
  const c = COUNTRIES[winner];
  parts = {
    crown: el('div', { className: 'crown' }, el('h1', {}, el('img', { className: 'cup', src: asset('assets/ui_trophy.webp'), alt: 'الفائز بالسباق' }), gold(c.id, c.name), flag(winner), digits(num(points[winner])))),
    card: el('div', { className: 'card' }, el('ol', {}, ...race.result.heroes.map(h =>
      el('li', {}, el('img', { src: asset(`assets/ui_medal${h.place}.webp`), alt: h.place }), flag(h.country), el('span', { textContent: COUNTRIES[h.country].name }), el('bdi', { textContent: h.name })))), next),
  };
  onNow = '';
  jets.forEach(j => { j.tip = null; });
  for (const w of wings) scene.remove(w);
  const j = jets[winner];
  wings = CALM ? [] : [0, 1, 2, 3].map(() => { const w = j.root.clone(); w.userData = { fire: w.children[j.root.children.indexOf(j.fire)] }; w.children.slice(-j.trails.length).forEach(t => { t.visible = false; }); w.visible = false; scene.add(w); return w; });
  wonAt = clock;
  [523, 659, 784, 1047].forEach((hz, k) => beep(hz, k === 3 ? .9 : .25, k * .16, .16));
}
// The podium in parts: the winner's display, a salute to each supporter, then the results.
let parts = {}, onNow = '', wings = [];
function nextAct(act) {
  const name = act.part + (act.i ?? '');
  if (name === onNow) return;
  onNow = name;
  const winner = race.result.winner;
  if (act.part === 'salute') {
    const h = act.hero, c = COUNTRIES[h.country];
    paintParty(c.colors);
    display('salute');
    drones.paint(flag(h.country));
    $('podium').replaceChildren(el('div', { className: 'hero' }, el('p', {}, `${['المركز الأول', 'المركز الثاني', 'المركز الثالث'][h.place - 1]} · أفضل داعم`, flag(h.country)), el('bdi', { textContent: h.name })));
    [784, 988, 1175].forEach((hz, k) => beep(hz, k === 2 ? .7 : .2, k * .13, .12));
  } else {
    parts.crown.style.setProperty('--wait', act.part === 'show' ? '1s' : '0s');   // first the aircraft, then the board
    if (act.part === 'show') drones.paint(flag(winner));
    paintParty(COUNTRIES[winner].colors);
    display(act.part === 'show' ? 'show' : 'rest');
    $('podium').replaceChildren(...act.part === 'show' ? [parts.crown] : [parts.crown, parts.card]);
  }
}
function tally() {
  const won = COUNTRIES.map((_, i) => i).filter(i => race.wins[i] > 0).sort((a, b) => race.wins[b] - race.wins[a]);
  $('tally').replaceChildren(...(won.length ? won.map(i => el('li', {}, flag(i), COUNTRIES[i].name, el('b', { textContent: race.wins[i] }))) : [el('li', { textContent: 'لم يفز أحد بعد' })]));
}

/* ---------- sound ---------- */
let audio, hum;
function wake() {
  if (audio || !$('sound').checked) return;
  try {
    audio = new AudioContext();
    const len = audio.sampleRate * 3, buf = audio.createBuffer(1, len, audio.sampleRate), d = buf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < len; i++) { b = b * .985 + (Math.random() * 2 - 1) * .05; d[i] = b * Math.min(1, i / 4000, (len - i) / 4000); }
    const src = audio.createBufferSource();
    src.buffer = buf; src.loop = true;
    hum = audio.createGain();
    hum.gain.value = 0;
    src.connect(hum).connect(audio.destination);
    src.start();
  } catch { audio = null; }
}
function boom(vol) {                                 // a shell going off: a burst of low noise
  if (audio?.state !== 'running' || !$('sound').checked) return;
  boom.noise ??= (() => { const b = audio.createBuffer(1, audio.sampleRate, audio.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 5; return b; })();
  const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
  s.buffer = boom.noise; s.playbackRate.value = .5 + Math.random() * .4;
  f.type = 'lowpass'; f.frequency.value = 700 + Math.random() * 900;
  g.gain.value = vol * .55;
  s.connect(f).connect(g).connect(audio.destination);
  s.start();
}
function beep(hz, len, delay = 0, vol = .12) {
  if (audio?.state !== 'running' || !$('sound').checked) return;   // a silenced phone must not save them up
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + delay;
  o.frequency.value = hz; o.type = 'triangle';
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
  o.connect(g).connect(audio.destination);
  o.start(t); o.stop(t + len);
}

const songs = new Songs(asset);

/* ---------- frame loop ---------- */
let W = 0, H = 0, clock = 0, lastTick = 0;
let sharp = 2, spent = 0, drawn = 0, tried = null, settled = false;
function keepSmooth(dt) {                        // a slow phone gets fewer pixels rather than a stuttering race
  spent += dt; drawn++;
  if (spent < 4) return;
  const rate = drawn / spent, full = Math.min(sharp, devicePixelRatio || 1);
  if (tried && rate < tried.rate * 1.12) { sharp = tried.sharp; tried = null; settled = true; W = 0; }        // no gain (a phone saving power draws 30 a second whatever we do): back to sharp
  else if (!settled && rate < 50 && full > 1) { tried = { rate, sharp: full }; sharp = Math.max(1, full - .4); W = 0; }
  else tried = null;
  spent = drawn = 0;
}
function fit() {
  const s = $('stage'), w = s.clientWidth, h = s.clientHeight;
  if (w === W && h === H) return;
  W = w; H = h;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, sharp));
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  // taller phones see more sky and sand, never fewer aircraft
  camera.fov = 2 * Math.atan(Math.tan(25 * Math.PI / 180) * Math.max(1, 9 / 16 / camera.aspect)) * 180 / Math.PI;
  camera.updateProjectionMatrix();
}
const v3 = new THREE.Vector3(), back = new THREE.Vector3();
const EYE = new THREE.Vector3(), LOOK = new THREE.Vector3();
// the camera steps back as aircraft join; `crew` follows their number smoothly
let crew = race.active.length, CLOSER = 1;
function frameCrew(dt) {
  crew += (race.active.length - crew) * Math.min(1, dt * 1.8);
  const full = Math.max(0, Math.min(1, crew - 8)), wide = 1 + .12 * full, edge = crew * LANE / 2 + 6;   // a full line-up needs room beside the route on the left
  CLOSER = Math.max(.62, Math.min(1, (crew + 3) / 13));
  EYE.set(-4 * full, 158 * CLOSER * wide, 128 * CLOSER * wide); LOOK.set(-4 * full, 0, 0);   // the front row stays below the boards
  for (const m of posts) m.position.x = m.side * edge;
  lanes.position.x += ((race.active.length % 2 ? LANE / 2 : 0) - lanes.position.x) * Math.min(1, dt * 1.8);
}
frameCrew(1);
const eye = EYE.clone(), look = LOOK.clone(), eyeTo = eye.clone(), lookTo = look.clone(), aim = look.clone();
let slide = 0, shown = '', cutAt = -9, home = null, flying = false, night = 0, pace = 1;
function cut(p) {                                   // a new shot starts from the picture on screen now
  if (p !== 'podium' && p !== 'countdown' && p !== 'race' && p !== 'lobby' && p !== 'wait') return;
  eye.copy(camera.position); look.copy(aim);
  cutAt = clock; home = null; rockets = []; flying = !!show && !CALM;
}

// Put an aircraft on one of the paths keyed in Blender; the mirrored one flies on the other side.
const turned = new THREE.Quaternion(), facing = new THREE.Matrix4();
function fly(root, path, act, mirror) {
  const secs = path === 'rest' ? Math.min(act.t, 11.9) : act.t;
  follow(show[path], show.fps, secs, back);
  follow(show[path + 'Turn'], show.fps, secs, turned);
  if (mirror) { back.x = 2 * show.middle - back.x; turned.y *= -1; turned.z *= -1; }
  root.position.copy(home).add(back);
  root.quaternion.copy(turned);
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
// Flame and sparks from the nozzle; a winner also draws its path in the sky from both wing tips.
function burn(j, root, fire, win, dt, run, count = j) {
  const f = .8 + j.boost * .5 + Math.sin(clock * 19 + j.seed * 7) * .04 + (win ? .35 : rush.value * .55), wide = 1 + j.boost * .3;
  fire.scale.set(wide, wide, f);
  fire.position.z = 7 * (1 - f);
  const color = () => j.light[Math.floor(Math.random() * j.light.length)];
  count.due = Math.min(24, (count.due ?? 0) + dt * (win ? 300 : 60 + j.boost * 120) * (CALM ? .3 : 1));
  for (; count.due >= 1; count.due--) {            // they leave the way the aircraft points
    back.set((Math.random() - .5) * .28, (Math.random() - .5) * .28, 1).applyQuaternion(root.quaternion);
    const speed = 34 + Math.random() * 34, at = v3.set(0, 0, 7.4).applyQuaternion(root.quaternion).add(root.position);
    sparks.emit(at.x, at.y, at.z, back.x * speed, back.y * speed, back.z * speed, .35 + Math.random() * (win ? .75 : .4), win ? .62 : 1 + j.boost * .35, color());
  }
  if (!win || CALM) return;
  const from = count.tip ??= [null, null];
  [-4.7, 4.7].forEach((x, k) => {
    const at = new THREE.Vector3(x, 0, 3).applyQuaternion(root.quaternion).add(root.position), was = from[k];
    if (was) was.z += run;
    const n = was ? Math.min(12, Math.ceil(was.distanceTo(at) / (count === j ? .8 : 1.6))) : 0;
    for (let s = 0; s < n; s++) {
      v3.lerpVectors(was, at, (s + Math.random()) / n);
      sparks.emit(v3.x, v3.y, v3.z, 0, 0, 0, (count === j ? 1.5 : .9) + Math.random() * .3, .55, j.light[k % j.light.length], 0);
    }
    from[k] = at;
  });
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

function frame(real) {
  const dt = even(real);
  keepSmooth(Math.min(.1, real));
  fit();
  clock += dt;
  for (let s = Math.min(1, real); s > 0; s -= .1) race.tick(Math.min(.1, s));   // a slow phone skips pictures, not seconds
  const racing = race.phase === 'race' || race.phase === 'finish', won = race.phase === 'podium' && race.result?.winner >= 0;
  const act = race.act(), star = act.part === 'salute' ? act.hero.country : race.result?.winner;
  if (won) nextAct(act);
  // after the win the ground passes at the speed of the camera ship
  pace += ((race.phase === 'wait' ? .3 : 1) - pace) * Math.min(1, dt * 4);   // waiting aircraft hold back, then the support sends them off
  const run = dt * (won && flying ? show.pace[Math.min(show.pace.length - 1, Math.round((act.part === 'show' ? act.t : 99) * show.fps))] : SPEED * pace);
  for (const [m, period, base = 0, rate = 1] of moving) m.position.z = base + ((m.position.z - base + run * rate) % period);
  wind.visible = !won && !CALM;
  airMat.opacity = .55 * rush.value * rush.value;
  sandMap.offset.y = (sandMap.offset.y + run / 100) % 100;    // every sampling scale is a whole number per 100
  rush.value += ((won ? 0 : racing ? .8 : .3) - rush.value) * Math.min(1, dt * 2);
  // the start gate arrives as the countdown ends, the finish gate as the race does
  if (startGate.visible) {
    startGate.position.z = race.phase === 'countdown' ? 10 - race.left * SPEED : startGate.position.z + run;
    if (startGate.position.z > 190) startGate.visible = false;
  }
  if (endGate.visible && (endGate.position.z += run) > 190) endGate.visible = false;

  frameCrew(dt);
  const order = race.ranking(), top = race.points[order[0]], scale = Math.max(80, top * .45), spread = 1 - Math.exp(-top / 120);
  jets.forEach((j, i) => {
    // distance behind the leader always follows the points, so the order on screen is the ranking
    const place = order.indexOf(i), slot = race.active.indexOf(i);
    if (slot < 0) {
      if (j.flew) { j.flew = j.root.visible = false; j.map.dispose(); }      // its picture leaves the graphics memory
      j.x = null; j.z = BEHIND; j.vz = 0; j.tip = null;
      return;
    }
    if (!j.flew) { j.flew = true; j.ready = false; j.asked = clock; unpack(j); }
    if (!j.ready && clock - j.asked < 2) { j.root.visible = false; j.x = null; j.z = Math.max(j.z, race.phase === 'wait' ? 0 : BEHIND); return; }
    const lane = (slot - (race.active.length - 1) / 2) * LANE;
    if (j.x === null) { j.x = lane; j.vx = 0; }
    j.vx += ((lane - j.x) * 5 - j.vx * 4.2) * dt;
    j.x += j.vx * dt;
    let goal = racing || race.phase === 'podium' ? (60 * (1 - Math.exp(-(top - race.points[i]) / scale)) + place * 1.6 - 40) * spread * CLOSER : 0;
    if (race.phase === 'finish' && place === 0) goal -= 6 * CLOSER;
    const shove = j.push * (1 - Math.exp(-dt * 5));                    // the push of a gift, spread over a moment
    j.push -= shove;
    j.vz += ((goal - j.z) * 3.2 - j.vz * 3) * dt - shove;
    j.z += j.vz * dt;
    j.boost *= Math.exp(-dt * 1.1);
    j.burst = Math.max(0, j.burst - dt * 1.25);
    j.cone.visible = j.burst > 0 && !won;
    if (j.cone.visible) { const g = 1 - j.burst; j.cone.material.uniforms.a.value = Math.min(1, g * 8) * j.burst * .85; j.cone.scale.set(.8 + g * .5, .8 + g * .5, .8 + g * .9); j.cone.position.z = -1 + g * 6; }
    const win = won && star === i, sway = Math.sin(clock * 1.1 + j.seed);
    j.roll += (sway * .1 - Math.max(-.5, Math.min(.5, j.vx * .05)) - j.roll) * Math.min(1, dt * 4);
    j.root.position.set(j.x + sway * .5, 14 + (slot % 2) * 4 + Math.sin(clock * 1.4 + j.seed * 2) * .7, j.z);
    j.root.rotation.set(j.vz * -.006, 0, CALM ? 0 : j.roll);
    if (won && race.result.winner === i) home ??= j.root.position.clone();
    if (win && flying) fly(j.root, act.part === 'show' ? 'jet' : act.part === 'salute' ? 'hero' : 'rest', act);
    else if (win) j.root.position.copy(home);
    j.root.visible = !won || win;
    j.trails.forEach(t => { t.visible = !(won && flying); t.scale.z = .6 + rush.value * 1.5 + j.boost * .3; });   // straight streaks would stay stiff through a loop
    if (j.root.visible) burn(j, j.root, j.fire, win, dt, run);
  });
  wings.forEach((w, k) => {
    const j = jets[race.result?.winner];
    w.visible = won && flying && act.part === 'show' && act.t > 12.4;
    if (w.visible) { fly(w, k < 2 ? 'wing' : 'outer', act, k % 2 === 1); burn(j, w, w.userData.fire, true, dt, run, w.userData); }
  });

  // light falls as the winner climbs, so the fireworks can shine
  const dusk = won && !CALM ? Math.min(1, (clock - wonAt) / 3) : 0;
  night += (dusk - night) * Math.min(1, dt * 2.5);
  flash *= Math.exp(-dt * 5);
  sun.intensity = 3 - 1.1 * night; air.intensity = 1.5 - .5 * night;
  flashLight.intensity = flash * 1.3 * night;
  if (flameMat) flameMat.uniforms.t.value = clock * 22 % 8;

  if (won && home && endGate.position.z > home.z + 6) endGate.visible = false;
  for (const m of posts) m.visible = !won;    // a post must not pass between the camera and the winner
  // the camera plays the moves keyed in Blender, easing into each from wherever it was
  const since = clock - cutAt;
  if (won) {
    if (flying && home) {
      const { part, t } = act, [e, a] = part === 'show' ? ['winEye', 'winAim'] : ['restEye', 'restAim'], after = t + SALUTE * (part === 'salute' ? act.i : race.result.heroes.length), secs = part === 'show' ? t : after < 3 ? after : 3 + (after - 3) % 8;
      follow(show[e], show.fps, secs, eyeTo).add(home);
      follow(show[a], show.fps, secs, lookTo).add(home);
      celebrate(t, run, dt);
    } else { const p = home ?? jets[star].root.position; eyeTo.set(p.x + 4, p.y + 46, p.z + 28); lookTo.set(p.x, p.y, p.z + 3); }
  } else {
    eyeTo.copy(EYE); lookTo.copy(LOOK);
    if (show && !CALM) {
      if (race.phase === 'countdown' || race.phase === 'wait') {      // waiting: slowly along the line-up and back
        const t = race.phase === 'wait' ? 1.2 - 1.2 * Math.cos(since * .35) : 6 - race.left, s = Math.max(0, Math.min(1, (t - 2.4) / 3.4)), k = s * s * (3 - 2 * s), half = crew * LANE / 2;
        eyeTo.lerpVectors(follow(show.startEye, show.fps, t, v3).multiply(back.set(half, 1, 1)), EYE, k);
        lookTo.lerpVectors(follow(show.startAim, show.fps, t, v3).multiply(back.set(half, 1, 1)), LOOK, k);
      } else eyeTo.addScaledVector(follow(show.drift, show.fps, clock % 16, v3), Math.min(1, since / 3) * CLOSER);
    }
  }
  const ease = Math.min(1, since / (race.phase === 'countdown' ? .7 : 1)), k = ease * ease * (3 - 2 * ease);
  camera.position.lerpVectors(eye, eyeTo, k);
  aim.lerpVectors(look, lookTo, k);
  camera.lookAt(aim);
  // during a race the picture sits a little lower, so the flags never lie on the leader
  const inviting = race.phase === 'countdown' || race.phase === 'race' || race.phase === 'finish' ? .055 : 0;
  if (Math.abs(inviting - slide) > 1e-4) { slide += (inviting - slide) * Math.min(1, dt * 2.5); camera.setViewOffset(W, H, 0, -slide * H, W, H); }
  fireworks.tick(dt, won && flying ? run : 0);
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
    v3.copy(j.root.position); v3.z -= 9;
    v3.project(camera);
    j.sx = (v3.x + 1) / 2 * W; j.sy = (1 - v3.y) / 2 * H;
  });
  // one row above the aircraft: every flag, the country's gift and its points
  const seated = race.active.join();
  if (seated !== shown) {
    shown = seated;
    $('pad').style.setProperty('--n', race.active.length);
    $('pad').replaceChildren(...race.active.map(i => totals[i].parentNode));
  }
  for (const i of race.active) { const t = short(race.points[i]); if (totals[i].textContent !== t) totals[i].textContent = t; }
  const running = race.phase === 'countdown' || race.phase === 'race' || race.phase === 'finish';
  const room = race.phase === 'wait' || ((race.phase === 'countdown' || race.phase === 'race') && race.active.length < MAX);
  $('call').style.visibility = room && $('banner').hidden ? '' : 'hidden';         // its place stays, so the flags never move; news uses it for a moment
  $('ways').hidden = race.phase !== 'wait';
  if ($('call').hidden === (running || room)) $('call').hidden = !(running || room);
  if (room) invite();
  hud();
  // whoever leads is heard: their song during the race, and the winner's until the next one
  const singer = !$('sound').checked || !$('songs').checked ? -1 : won ? star : racing && top > 0 ? order[0] : -1;
  songs.tick(audio, singer < 0 ? null : COUNTRIES[singer].id, won ? .85 : .6, dt, won ? .1 : 1.2);
  if (hum) hum.gain.setTargetAtTime($('sound').checked && race.phase !== 'lobby' ? (songs.now ? .25 : .55) : .0001, audio.currentTime, .4);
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
      $('spot').replaceChildren(...(who < 0 ? [] : [flag(who)]), el('b', { textContent: `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` }));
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
$('callText').textContent = INVITE;
$('launch').value = settings.launch;
$('launch').addEventListener('change', e => { settings.launch = e.target.value; store.set('settings', settings); if (race.phase === 'wait') race.start(); });
for (const id of ['autoNext']) {
  $(id).checked = settings[id];
  $(id).addEventListener('change', e => { settings[id] = e.target.checked; store.set('settings', settings); });
}

// The host's own songs: one per country, kept on this device.
const showGifts = () => $('pad').classList.toggle('plain', !$('icons').checked);
$('icons').checked = store.get('icons', true); showGifts();
$('icons').addEventListener('change', () => { store.set('icons', $('icons').checked); showGifts(); });
for (const id of ['songs', 'sound', 'taps']) { $(id).checked = store.get(id, true); $(id).addEventListener('change', e => store.set(id, e.target.checked)); }
const songOf = $('songOf');
songOf.append(...COUNTRIES.map(c => el('option', { value: c.id, textContent: c.name })));
function songNote(text) {
  const id = songOf.value, own = songs.own[id];
  $('songNote').textContent = text ?? (own ? `أغنيتك: ${own.name}` : songs.list[id] ? 'النشيد الوطني (موسيقى)' : 'لا توجد أغنية لهذه الدولة بعد');
  $('songDrop').hidden = !own;
}
songOf.addEventListener('change', () => songNote());
songs.ready.then(() => songNote());
$('songFile').addEventListener('change', async e => {
  const [file] = e.target.files, id = songOf.value;
  if (!file) return;
  wake();
  songNote('جاري الحفظ');
  try { await songs.keep(id, file, +$('songFrom').value, audio ?? new OfflineAudioContext(1, 1, 24000)) ? songNote() : songNote(`أغنيتك: ${file.name}. تعمل حتى تغلق اللعبة، لأن المتصفح لا يسمح بالحفظ.`); }
  catch { songNote('تعذّر فتح هذا الملف. اختر ملف صوت مثل MP3 أو M4A.'); }
  e.target.value = '';
});
$('songDrop').addEventListener('click', async () => { await songs.drop(songOf.value).catch(() => {}); songNote(); });

// Who is on the course from the start; everyone else joins by comment.
const picked = new Set(race.starters.map(i => COUNTRIES[i].id));
const count = () => {
  $('picked').textContent = `${picked.size} من ${MAX}`;
  $('apply').disabled = picked.size < 2 || (picked.size === race.starters.length && race.starters.every(i => picked.has(COUNTRIES[i].id)));
};
$('teams').append(...ALL.map(c => {
  const b = el('button', { type: 'button', ariaPressed: String(picked.has(c.id)) }, icon(c), c.name);
  b.addEventListener('click', () => {
    if (!picked.delete(c.id) && picked.size < MAX) picked.add(c.id);
    b.ariaPressed = String(picked.has(c.id));
    count();
  });
  return b;
}));
$('apply').addEventListener('click', () => {
  store.set('starters', [...picked]);
  race.starters = [...picked].map(id => COUNTRIES.findIndex(c => c.id === id));
  if (race.phase === 'wait' || race.phase === 'lobby') { const p = race.phase; race.start(); if (p === 'lobby') race.stop(); }   // else from the next race
  count();
});
count();

// Countries that can still come in, a few at a time.
const found = g => !!(g.img || pics[g.id] || seen.includes(g));      // known to be on offer to this audience
let invited = '';
function invite() {
  const out = COUNTRIES.map((_, i) => i).filter(i => !race.active.includes(i)), k = Math.floor(Math.max(0, clock) / 4) * 3;
  const three = [...new Set([0, 1, 2].map(n => out[(k + n) % out.length]))].filter(i => i >= 0), key = three.join();
  if (key === invited) return;
  invited = key;
  $('ways').replaceChildren(...three.map(i => el('span', {}, flag(i), COUNTRIES[i].name)));
}
// The host's choice of gifts; two countries never share one, so taking a gift hands the old one over.
function giftsChanged() {
  COUNTRIES.forEach((c, i) => totals[i].parentNode.querySelector('.gift').replaceWith(giftIcon(race.gifts[i])));
  invited = '';
  $('gifts').replaceChildren(...COUNTRIES.map((c, i) => {
    const pick = el('select', { ariaLabel: 'هدية ' + c.name }, ...[['موجودة في تيك توك عندك', true], ['غير مؤكدة', false]].map(([label, sure]) => el('optgroup', { label },
      ...allGifts().filter(g => found(g) === sure).map(g => el('option', { value: g.id, selected: g === race.gifts[i], textContent: `${g.icon ?? '🎁'} ${g.ar}${g.ar === g.name ? '' : ' · ' + g.name}` })))));
    pick.addEventListener('change', () => {
      const g = allGifts().find(x => x.id === pick.value), other = race.gifts.indexOf(g);
      if (other >= 0) race.gifts[other] = race.gifts[i];
      race.gifts[i] = g;
      store.set('gifts2', Object.fromEntries(COUNTRIES.map((x, k) => [x.id, race.gifts[k].id])));
      giftsChanged();
    });
    return el('label', { className: 'row' }, el('span', {}, icon(c), c.name), pick);
  }));
}

const totals = COUNTRIES.map((c, i) => {
  const points = el('b', { textContent: '0' }), b = el('button', { type: 'button', title: c.name }, flag(i), giftIcon(race.gifts[i]), points);
  b.addEventListener('click', () => tap(i));
  return points;
});
giftsChanged();
function tap(i) {
  if (connected || !race.active.includes(i) || !$('taps').checked) return;                     // on air, only the audience moves the jets
  wake();
  rehearsed = true;
  race.add(i, 5, { type: 'tap', name: '' });
}
function view() {
  $('demo').hidden = connected || !bots;
}
// Try it as a viewer would: name a country, tap likes, send a gift.
$('guest').addEventListener('submit', e => {
  e.preventDefault();
  const user = 'guest', name = 'أنت', text = $('guestText').value.trim(), what = e.submitter?.value ?? 'comment';
  if (connected || !text) return;
  if (race.phase === 'lobby') race.start();
  const c = findCountry(text, COUNTRIES);
  if (c < 0) { $('guestNote').textContent = 'لم أجد هذه الدولة في اللعبة.'; return; }
  rehearsed = true;
  $('guestNote').textContent = '';
  if (what === 'own') race.handle({ type: 'gift', user: user + c, name, coins: 1, id: race.gifts[c].id });      // no name written: the gift alone brings the country in
  else race.handle({ type: 'comment', user, name, text });
  if (what === 'likes') race.handle({ type: 'like', user, name, count: 100 });
  if (what === 'gift') race.handle({ type: 'gift', user, name, coins: 10 });
  $('panel').classList.remove('open');
});
$('bots').addEventListener('change', e => { bots = e.target.checked; view(); });
$('go').addEventListener('click', () => { wake(); $('panel').classList.remove('open'); if (race.phase === 'lobby' || race.phase === 'wait') race.start(true); else race.stop();
  awake();
});
$('sound').addEventListener('change', wake);
for (const t of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, () => { wake(); awake(); });   // a race started by a viewer has sound once the host has touched the screen
$('gear').addEventListener('click', () => { document.body.classList.remove('clean'); $('panel').classList.toggle('open'); });
$('close').addEventListener('click', () => $('panel').classList.remove('open'));
$('clean').addEventListener('click', () => {
  document.body.classList.add('clean');
  $('panel').classList.remove('open');
  document.documentElement.requestFullscreen?.().catch(() => {});
});
// a stream must not end because the phone dimmed its screen
let lock, asking = false;
const awake = () => {
  if (audio && audio.state !== 'running' && !document.hidden) audio.resume().catch(() => {});   // iPhone pauses sound when apps switch
  if (document.hidden || race.phase === 'lobby' || asking || (lock && !lock.released) || !navigator.wakeLock) return;
  asking = true;
  navigator.wakeLock.request('screen').then(l => { lock = l; }, () => {}).then(() => { asking = false; });
};
document.addEventListener('visibilitychange', awake);
$('reset').addEventListener('click', () => { race.wins.fill(0); wins = {}; keepWins(); tally(); });
addEventListener('keydown', e => {
  if (/INPUT|SELECT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyH') document.body.classList.toggle('clean');
  if (/^Digit\d$/.test(e.code)) tap((+e.code[5] + 9) % 10);
});

// Pretend audience for rehearsals; always labelled on screen and off while connected.
setInterval(() => {
  if (!bots || connected || race.phase === 'lobby' || document.hidden || (race.phase === 'wait' && clock - cutAt < 5)) return;
  rehearsed = true;
  // most back a country already flying, now and then one brings a new aircraft
  const r = Math.random(), fresh = race.active.length < MAX && Math.random() < .04, k = Math.floor(Math.random() * 4);
  const country = fresh ? Math.floor(Math.random() * COUNTRIES.length) : race.active[Math.floor(Math.random() * race.active.length)];
  const v = { user: `bot${country}-${k}`, name: 'مشاهد ' + (country * 4 + k + 1), country };
  race.handle({ ...v, type: 'comment', text: COUNTRIES[v.country].name });
  if (r < .45) race.handle({ ...v, type: 'like', count: 5 + Math.floor(Math.random() * 40) });
  else if (r < .58) race.handle({ ...v, type: 'gift', coins: [1, 1, 5, 10, 30, 100][Math.floor(Math.random() * 6)] });
}, 420);

/* ---------- link to the stream: through server.js on a computer, directly on a phone ---------- */
function status({ state, user, message }) {
  const text = { idle: 'غير متصل', connecting: 'جاري الاتصال…', connected: `متصل ببث ${user}@`, retrying: message, ended: message, failed: message }[state] ?? message;
  $('status').textContent = text;
  $('status').className = state === 'connected' ? 'ok' : state === 'retrying' || state === 'failed' ? 'bad' : '';
  $('leave').hidden = state === 'idle' || state === 'ended' || state === 'failed';
  if (user && !$('user').value) $('user').value = user;
  const before = connected;
  connected = state === 'connected' || (connected && (state === 'retrying' || state === 'connecting'));
  if (connected && !before) {                      // on air: the pretend audience and its points go
    $('bots').checked = bots = false;
    $('feed').replaceChildren();
    if (rehearsed) { rehearsed = false; race.forget(); }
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
const live = ev => { learn(ev); race.handle(ev); };
const euler = new EulerLink(live, status);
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
else { $('keyRow').hidden = $('keyHelp').hidden = false; $('key').value = store.get('key', ''); }

/* ---------- start ---------- */
let ready;   // pictures first shown at the start and the win, fetched early so a weak network cannot spoil them
tally(); view();
loadJets().then(() => {
  $('wait').hidden = true;
  ready = [...['count1', 'count2', 'count3', 'nobody', 'dcomma', ...[...'0123456789'].map(d => 'd' + d), ...COUNTRIES.map(c => c.id)].map(n => `gold_${n}`), 'ui_trophy', 'ui_medal1', 'ui_medal2', 'ui_medal3'].map(n => el('img', { src: asset(`assets/${n}.webp`) }));
  if (settings.launch === 'off') phase('lobby'); else race.start();   // lined up and waiting for the first support
  let last = performance.now();
  const loop = now => { requestAnimationFrame(loop); const s = (now - last) / 1000; last = now; frame(s); };
  requestAnimationFrame(loop);
}).catch(err => { console.error(err); $('load').textContent = 'تعذّر تحميل اللعبة. حدّث الصفحة.'; });
window.game = { race, jets, songs };
