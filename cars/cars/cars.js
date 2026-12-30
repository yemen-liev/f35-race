// The race of cars: loaded before game.js, it brings its own racers to the same runway, sunset, palms and rules.
import * as THREE from '../assets/three.module.min.js';
import { burning } from '../show.js';
import { shape, spare, lacquer, whirled } from './car.js';
import { light as daylight, under, glow, flame as burner, flameOf, spit, bursts, tend } from './lights.js';
import { direct, push, soft, turnOf, greet } from './direct.js';
import { Smoke, Marks } from './smoke.js';
import { K, still, moved } from './motion.js';
import { land } from './land.js';
import { sound } from './sound.js';
import { Tag } from './tags.js';
import { CARS, Drivers, PAINTS, carNamed, seats } from './drivers.js';

const QUIET = still();                                // its company drives along calmly, whatever the car itself is up to

/* ---------- the cars ---------- */
async function hatch(scene, texture, load, asset, sparks) {
  const { mat: flame, own } = burner(), smoke = new Smoke(scene), marks = new Marks(scene), none = new THREE.BufferGeometry(), v = new THREE.Vector3(); none.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); daylight(scene);
  // its light shape is drawn for the shadow and for nothing else
  const hooks = m => { m.castShadow = true; m.onBeforeShadow = () => { const c = m.geometry.userData.car; if (c) m.geometry.setDrawRange(c.i, c.si); }; m.onAfterShadow = () => { const c = m.geometry.userData.car; if (c) m.geometry.setDrawRange(0, c.i); }; };
  const coat = hue => { const c = new THREE.Color(PAINTS[hue].hex).convertLinearToSRGB(); return [c.r * 255, c.g * 255, c.b * 255, 255]; };      // a paint is a picture of one point
  /** Whose car it is, on the road behind it. */
  const tags = new Map(), sign = (j, name, letter, face) => tags.get(j.root).tag.write(name, letter, face);
  /** The car of a seat; `c` tells which, and its paint. When another driver takes the seat it is dressed anew by `suit`. */
  const make = c => {
    const map = new THREE.DataTexture(new Uint8Array(4), 1, 1); map.colorSpace = THREE.SRGBColorSpace;
    const root = new THREE.Group(), body = new THREE.Mesh(none, new THREE.MeshBasicMaterial()), fire = new THREE.Group(), blaze = own(new THREE.Color(), new THREE.Color()), trails = [new THREE.Object3D(), new THREE.Object3D()];
    body.scale.setScalar(K); hooks(body); fire.add(new THREE.Mesh(none, blaze), new THREE.Object3D()); fire.visible = false;
    root.add(body, new THREE.Group(), fire, new THREE.Group(), new THREE.Group(), ...trails); root.visible = false; scene.add(root);
    const made = { map, root, paint: body.material, fire, blaze, trails, load: new THREE.Group(), car: null, axles: null }; tags.set(root, { tag: new Tag(scene), seen: false, tail: 8.5 }); suit(made, c); return made;
  };
  function suit(j, c) {
    const { root, map, blaze, fire } = j, [body, extra] = root.children, id = c.car, set = p => { Object.assign(j, p); if (j.racer) Object.assign(j.racer, p); };
    map.image.data.set(coat(c.hue)); map.needsUpdate = true; blaze.uniforms.near.value = burning(c.colors[0]); blaze.uniforms.far.value = burning(c.colors[1]);
    if (root.userData.car === id) return; root.userData.car = id; set({ car: id });
    const fetched = (n = 0) => shape(id, asset).then(async car => { if (car.map) await (car.photo ??= load.loadAsync(car.map).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }, e => { car.photo = null; throw e; })); return car; }).catch(e => { if (n > 3) return spare(); return new Promise(r => setTimeout(r, 1500 * (n + 1))).then(() => fetched(n + 1)); });      // a weak network: asked for again
    set({ coming: fetched().then(async car => {
      const photo = await car.photo ?? null; if (root.userData.car !== id) return;                 // the seat has changed hands meanwhile
      for (const m of [body, ...extra.children]) { m.material.dispose(); if (m !== body && !m.geometry.userData.kept) m.geometry.dispose(); }
      body.geometry = car.geo; body.material = lacquer(car, map, photo);
      const u = body.material.userData, turning = whirled(car), discs = new THREE.Mesh(turning, lacquer(car, map, null, u)), low = under(car, u); turning.userData.kept = low.geometry.userData.kept = true; discs.scale.setScalar(K); discs.visible = false; extra.clear().add(low, discs, glow(car, u)); fire.children[0].geometry = flameOf(car); blaze.uniforms.lean = u.lean;      // what lies under it, its wheels when they turn fast, the glow of its lamps
      set({ paint: body.material, head: car.head });
    }).catch(e => { console.warn(e); }) });
  }
  // a copy of a car (its escort, its company in the show) puts on the car it goes with
  const wear = (g, j) => { const m = g.children[0]; m.geometry = j.root.children[0].geometry; m.material = j.root.children[0].material; hooks(m); const a = g.children[1], b = j.root.children[1]; if (a.children[0]?.material !== b.children[0]?.material) a.clear().add(...b.children.map(x => x.clone())); g.children[2].children[0].geometry = j.fire.children[0].geometry; };
  const tip = (j, k, out) => out.set(0, -9 * K, 0);                              // the lines of light an aircraft draws from its wings: a car has none, so they lie under the road
  /** Everything a car does on the road in one frame: flame, wheels, smoke. `keep` remembers for a copy of it. */
  function drive(j, root, fire, win, dt, run, keep, clock, racing) {
    const s = root.scale.x, main = root === j.root; if (main && !win) j.at = null; const left = (j.fireTo ?? -9) - clock, push = !main ? 0 : win ? spit(keep, j.push ?? 0, dt) : bursts(keep, Math.max(Math.min(1, left / .35), Math.min(1, (j.boost - .35) * 1.4)), dt);
    const on = Math.max(0, Math.min(1, push)), long = fire.children[0].geometry.userData.long ?? 1; fire.visible = main ? on > .04 : !win && j.fire.visible;      // its company in the race burns with it, in the show it drives on quietly
    if (main && fire.visible) { const f = fire.children[0].material.uniforms; f.on.value = 1; f.reach.value = win ? .25 + .4 * on : (.95 + 1.75 * on) * long; f.trace.value = j.worn >= 3 ? .6 : .22; }
    if (main) { const t = tags.get(root); t.seen = !win && root.visible; t.tail = 1.5 + K * (j.head?.box[1][2] ?? 2.4); }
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
  const tick = (dt, run, px) => { daylight(scene); smoke.tick(dt, run, px); marks.tick(run); for (const [root, t] of tags) { t.tag.tick(root, t.tail, t.seen, dt); t.seen = false; } };
  /** The second and the third come past the camera in the next lane, pull over in front of it, throw the car to one side and the other before their flag, and are gone ahead. */
  function light(r, t, off, home) {
    const come = off ? 0 : Math.max(0, 1 - t / 1.6) ** 2, u = off ? t : Math.max(0, t - 3.25), k = off ? 1 : Math.max(0, Math.min(1, (t - .3) / 1.25)), over = 5.5 * (1 - soft(k)), [x, z, yaw] = greet(off ? 99 : t - .95);
    r.position.set(x + .7 + over, 0, 66 * come + z - 12 - 62 * u * u).add(home); r.quaternion.fromArray(turnOf(yaw + (k > 0 && k < 1 ? 5.5 * 30 * k * k * (1 - k) ** 2 / 1.25 / 150 : 0)));      // its nose points where it goes
  }
  const clear = () => { smoke.age.fill(99); marks.ink.array.fill(0); marks.ink.clearUpdateRanges(); marks.ink.needsUpdate = true; };
  return { make, suit, sign, clear, flame, wear, tip, drive, light, tick, shade: (m = new THREE.Group()) => m };
}

globalThis.RACE = { ground: true, crew: { Race: Drivers, list: seats(), cars: CARS, paints: PAINTS, read: carNamed }, land, sound, hatch, film: direct, push, sounds: ['cars/pass.mp3', 'cars/engine.mp3'], guards: 'سيارتا حراسة' };
