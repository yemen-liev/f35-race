// The race of cars: loaded before game.js, it brings its own racers to the same runway, sunset, palms and rules.
import * as THREE from '../assets/three.module.min.js';
import { burning } from '../show.js';
import { shape, lacquer, whirled } from './car.js';
import { light as daylight, under, glow, flame as burner, flameOf, spit, tend } from './lights.js';
import { direct, push, turnOf, greet } from './direct.js';
import { Smoke, Marks } from './smoke.js';
import { K, still, moved } from './motion.js';
import { land } from './land.js';
import { sound } from './sound.js';

export const CARS = {                                // who made each model; all are shown in the settings (models/README.md has the links and licences)
  lc710: 'لاندكروزر 71', gclass2: 'جي كلاس', defender0: 'ديفندر', wrangler0: 'رانجلر', pajero1: 'باجيرو', sclass0: 'إس كلاس', eclass0: 'إي كلاس', bmwm1: 'بي إم M3', rollsroyce0: 'رولز رويس قوست',
  p9110: 'بورش 911', ferrari2: 'فيراري 348', camaro3: 'كمارو', corvette0: 'كورفيت', gtr3: 'جي تي آر', accord0: 'أكورد', tucson1: 'توسان',
};
const DRIVES = {
  saudi: 'lc710', yemen: 'defender0', uae: 'gclass2', kuwait: 'camaro3', qatar: 'sclass0', oman: 'wrangler0', bahrain: 'corvette0', iraq: 'bmwm1', egypt: 'eclass0', jordan: 'tucson1', syria: 'accord0', lebanon: 'p9110',
  palestine: 'gtr3', morocco: 'tucson1', algeria: 'ferrari2', tunisia: 'rollsroyce0', libya: 'gclass2', sudan: 'lc710', turkey: 'bmwm1', japan: 'gtr3', germany: 'p9110', france: 'corvette0', usa: 'camaro3', uk: 'rollsroyce0', italy: 'ferrari2', southkorea: 'tucson1',
};
const QUIET = still();                                // its company drives along calmly, whatever the car itself is up to
const IDS = Object.keys(CARS), carOf = (id, at) => DRIVES[id] ?? IDS[at * 7 % IDS.length];

/* ---------- the cars ---------- */
async function hatch(scene, texture, load, asset, sparks) {
  const { mat: flame, own } = burner(), smoke = new Smoke(scene), marks = new Marks(scene), none = new THREE.BufferGeometry(), v = new THREE.Vector3(); none.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); daylight(scene);
  // its light shape is drawn for the shadow and for nothing else
  const hooks = m => { m.castShadow = true; m.onBeforeShadow = () => { const c = m.geometry.userData.car; if (c) m.geometry.setDrawRange(c.i, c.si); }; m.onAfterShadow = () => { const c = m.geometry.userData.car; if (c) m.geometry.setDrawRange(0, c.i); }; };
  const make = (c, index = 0) => {
    const id = carOf(c.id, index), map = texture(`cars/flags/${c.id}.webp`), hues = [...new Set(c.colors)].filter(x => x !== '#ffffff' && x !== '#15110f');
    const root = new THREE.Group(), body = new THREE.Mesh(none, new THREE.MeshBasicMaterial()), fire = new THREE.Group(), blaze = own(burning(hues[0] ?? '#ff8a1e'), hues[1] ? burning(hues[1]) : new THREE.Color(1, 1, 1)), trails = [new THREE.Object3D(), new THREE.Object3D()];
    body.scale.setScalar(K); hooks(body); fire.add(new THREE.Mesh(none, blaze), new THREE.Object3D()); fire.visible = false;
    const extra = new THREE.Group(); root.add(body, extra, fire, new THREE.Group(), new THREE.Group(), ...trails); root.visible = false; scene.add(root);
    const made = { map, root, paint: body.material, fire, blaze, trails, load: new THREE.Group(), car: id, axles: null };
    const fetched = (n = 0) => shape(id, asset).catch(e => { if (n > 3) throw e; return new Promise(r => setTimeout(r, 1500 * (n + 1))).then(() => fetched(n + 1)); });      // a weak network: asked for again
    made.coming = fetched().then(async car => {
      let photo = null; if (car.map) { photo = await load.loadAsync(car.map); photo.colorSpace = THREE.SRGBColorSpace; photo.anisotropy = 8; }
      body.geometry = car.geo; body.material = lacquer(car, map, photo); made.head = car.head;
      const u = body.material.userData, discs = new THREE.Mesh(whirled(car), lacquer(car, map, null, u)); discs.scale.setScalar(K); discs.visible = false; extra.add(under(car, u), discs, glow(car, u)); fire.children[0].geometry = flameOf(car); blaze.uniforms.lean = u.lean;      // what lies under it, its wheels when they turn fast, the glow of its lamps
      const j = made.racer ?? made; j.paint = body.material; j.head = car.head;
    }).catch(e => { console.warn(e); });
    return made;
  };
  // a copy of a car (its escort, its company in the show) puts on the car it goes with
  const wear = (g, j) => { const m = g.children[0]; m.geometry = j.root.children[0].geometry; m.material = j.root.children[0].material; hooks(m); const a = g.children[1], b = j.root.children[1]; if (a.children[0]?.material !== b.children[0]?.material) a.clear().add(...b.children.map(x => x.clone())); g.children[2].children[0].geometry = j.fire.children[0].geometry; };
  const tip = (j, k, out) => out.set(0, -9 * K, 0);                              // the lines of light an aircraft draws from its wings: a car has none, so they lie under the road
  /** Everything a car does on the road in one frame: flame, wheels, smoke. `keep` remembers for a copy of it. */
  function drive(j, root, fire, win, dt, run, keep, clock, racing) {
    const s = root.scale.x, main = root === j.root, left = (j.fireTo ?? -9) - clock, push = !main ? 0 : win ? spit(keep, j.push ?? 0, dt) : Math.max(Math.min(1, left / .35), Math.min(1, (j.boost - .35) * 1.4));
    const on = Math.max(0, Math.min(1, push)), long = fire.children[0].geometry.userData.long ?? 1; fire.visible = main ? on > .04 : !win && j.fire.visible;      // its company in the race burns with it, in the show it drives on quietly
    if (main && fire.visible) { const f = fire.children[0].material.uniforms; f.on.value = 1; f.reach.value = win ? .25 + .4 * on : (.95 + 1.75 * on) * long; f.trace.value = j.worn >= 3 ? .6 : .22; }
    if (dt <= 0) return;
    const b = main ? moved(j.body ??= still(), root, j.head, dt, run, win ? j.at ?? null : null) : QUIET, u = j.paint.userData;
    if (main && u?.spin) { u.spin.value.set(b.front, b.rear); u.turn.value = b.steer; u.lean.value.set(b.roll, b.pitch, b.heave); u.lamps.value = 1 + 1.6 * b.brake; }
    tend(root, main ? b : null, u, win ? on : on * long, dt);
    // each tyre that slides smokes and draws its line; all four are kept apart
    const p = keep.wasAt ??= root.position.clone(); v.copy(root.position).sub(p).divideScalar(dt); v.y = 0; if (v.length() > 700) v.set(0, 0, 0); p.copy(root.position);
    const launch = main && racing > 0 && racing < 1.1 ? (1.1 - racing) * 15 : 0, wheels = keep.wheels ??= [0, 1, 2, 3].map(() => ({ smoke: {}, mark: {}, at: new THREE.Vector3() }));
    wheels.forEach((w, i) => {
      const rearward = i > 1, slip = Math.max(b.slide[i], rearward ? launch : 0), much = root.visible && main ? Math.max(0, Math.min(1, (slip - (win ? 1.6 : 3)) / (win ? 9 : 12))) : 0;      // the winner's company in the show drives straight
      w.at.set((i % 2 ? .78 : -.78) * K, .1, (j.head?.axles[rearward ? 1 : 0][0] ?? (rearward ? 1.35 : -1.35)) * K).multiplyScalar(s).applyQuaternion(root.quaternion).add(root.position); w.at.y = .1;
      marks.tyre(w.mark, w.at, .42 * s, much, run); if (much > 0) smoke.tyre(w.smoke, w.at, v, much, dt, root, win);
    });
  }
  const tick = (dt, run, px) => { daylight(scene); smoke.tick(dt, run, px); marks.tick(run); };
  /** The second and the third drive up beside the camera, throw the car to one side and the other before their flag, and are gone ahead. */
  function light(r, t, off, home) {
    const come = off ? 0 : Math.max(0, 1 - t / 1.6) ** 2, u = off ? t : Math.max(0, t - 3.25), [x, z, yaw] = greet(off ? 99 : t - .85);
    r.position.set(x - 1.6, 0, 66 * come + z - 9 - 62 * u * u).add(home); r.quaternion.fromArray(turnOf(yaw));
  }
  return { make, flame, wear, tip, drive, light, tick, shade: (m = new THREE.Group()) => m };
}

globalThis.RACE = { ground: true, land, sound, hatch, film: direct, push, sounds: ['cars/pass.mp3', 'cars/engine.mp3'], guards: 'سيارتا حراسة' };
