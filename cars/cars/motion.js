// What a car's body and wheels do on the road: how it leans, where its wheels point, how fast each tyre slides. In metres, seconds and radians.
// The winner's twenty seconds were driven beforehand (make/drift.py: a car reckoned from its tyres up, and a driver) and are read from drift.json; everything else is felt here from how the game moves the car.
import * as THREE from '../assets/three.module.min.js';

export const K = 3.3;                                // units of the course in a metre of a car, before the game draws it larger or smaller
const G = 9.81, LOCK = .66, turn = new THREE.Euler(), held = (x, a) => Math.max(-a, Math.min(a, x));

/* ---------- the drive that was reckoned beforehand ---------- */
let drive = null;
/** Resolves to the drive: { fps, n, metre, x, z, yaw, ... }, each a row of numbers, and the short figures of the race. A weak network is asked again. */
export const driven = (async () => {
  for (let n = 0; ; n++) try {
    const d = await (await fetch('cars/drift.json')).json(), all = new Uint16Array(Uint8Array.from(atob(d.data), c => c.charCodeAt(0)).buffer), o = { fps: d.fps, n: d.n, metre: d.metre, a: d.a, figures: d.figures };
    d.cols.forEach(([name, low, step], c) => { o[name] = Float32Array.from({ length: d.n }, (_, i) => low + step * all[c * d.n + i]); }); return drive = o;
  } catch (e) { if (n > 5) throw e; await new Promise(r => setTimeout(r, 1200 * (n + 1))); }
})();
driven.catch(e => console.warn(e));
/** One row of the drive at second `t`, along a smooth line through its points. */
export function read(row, t, fps = 60) {
  const last = row.length - 1, f = Math.max(0, Math.min(last - .001, t * fps)), i = Math.floor(f), k = f - i, p = row[i], q = row[i + 1], o = i ? row[i - 1] : 2 * p - q, r = i + 2 > last ? 2 * q - p : row[i + 2];
  return p + .5 * k * (q - o + k * (2 * o - 5 * p + 4 * q - r + k * (3 * (p - q) + r - o)));
}

/* ---------- any car, any moment ---------- */
/** How a car is built, from its shape: half its wheelbase in front and behind, the size of its wheels, and how much more than a low saloon it leans. */
function build(head) {
  if (head?.built) return head.built;
  const a = -(head?.axles[0][0] ?? -1.42), b = head?.axles[1][0] ?? 1.38, tall = head ? head.box[1][1] - head.box[0][1] : 1.4, wide = head ? head.box[1][0] - head.box[0][0] : 2.1;
  const made = { a, b, front: head?.axles[0][1] ?? .35, rear: head?.axles[1][1] ?? .35, soft: Math.max(.82, Math.min(1.7, (tall / wide / .68) ** 1.45)) }; if (head) head.built = made; return made;
}
/** The state of one car, kept from frame to frame. slide: metres a second over the road at front left, front right, rear left, rear right. */
export const still = () => ({ steer: 0, front: 0, rear: 0, roll: 0, pitch: 0, heave: 0, slide: [0, 0, 0, 0], speed: 0, gas: 0, brake: 0, rpm: .2, was: null });

/** One frame, from how the game moved the car: `run` is the road that went by under it. `at` is the second of the winner's show, or null. */
export function moved(b, root, head, dt, run, at) {
  if (dt <= 0) return b;
  const c = build(head), size = root.scale.x || 1, k = 1 / dt / K / size, p = root.position, base = c.a + c.b; turn.setFromQuaternion(root.quaternion, 'YXZ'); const yaw = turn.y;
  // how it went over the road since the last picture, along and across itself; a jump of the game is no movement
  const w = b.was ??= { x: p.x, z: p.z, yaw, u: 0, v: 0, spin: 0, vx: 0, vz: null, ax: 0, az: 0, dr: 0, dp: 0, mix: 0, odd: 0, own: Math.random() * 6.3, time: 0, sway: 0, nod: 0 };
  let vx = (p.x - w.x) * k, vz = (p.z - w.z - run) * k, spin = Math.atan2(Math.sin(yaw - w.yaw), Math.cos(yaw - w.yaw)) / dt; const jump = w.vz === null || Math.hypot(vx - w.vx, vz - w.vz) > 25 || Math.abs(spin) > 6; if (jump && ++w.odd > 2 || w.vz === null) { w.vx = vx; w.vz = vz; w.spin = 0; w.ax = w.az = 0; w.odd = 0; } else if (!jump) w.odd = 0; w.x = p.x; w.z = p.z; w.yaw = yaw;
  if (jump) { vx = w.vx; vz = w.vz; spin = w.spin; }
  // what the body feels: the push of the road, evened over a tenth of a second
  const e = 1 - Math.exp(-dt / .11), push = 1 / .11; if (!jump) { w.ax += ((vx - w.vx) * push - w.ax) * e; w.az += ((vz - w.vz) * push - w.az) * e; } else { w.ax *= 1 - e; w.az *= 1 - e; } w.vx += (vx - w.vx) * e; w.vz += (vz - w.vz) * e; w.spin += (spin - w.spin) * e;
  const s = Math.sin(yaw), o = Math.cos(yaw), along = -w.vx * s - w.vz * o, side = w.vx * o - w.vz * s, onward = -w.ax * s - w.az * o, across = w.ax * o - w.az * s;      // side and across: to its right
  // the front wheels follow the nose: the bend it drives, and against the slide when the tail is out
  const fast = Math.max(3, Math.abs(along)), slip = Math.atan2(side - w.spin * c.a, fast), grip = Math.abs(along) > 1.5 ? 1 : Math.abs(along) / 1.5, want = held(-slip + held(-across / G, 1) * .05, LOCK) * grip;
  const tail = side + w.spin * c.b, out = Math.max(0, Math.min(1, (Math.abs(tail) - 1.2) / 2.5)), burn = out * (4 + Math.abs(tail) * .7);
  let steer = want, roll = held(-across / G, 1.1) * .072 * c.soft, pitch = held(onward / G, 1.1) * .027 * c.soft, heave = 0, front = along * Math.cos(steer) + side * Math.sin(steer), rear = along + burn, gas = Math.max(0, Math.min(1, .32 + onward * .07 + out * .4)), brake = Math.max(0, Math.min(1, (-onward - 2.2) / 4)), rpm = Math.min(1, .3 + .55 * (Math.abs(rear) % 14) / 14);
  let fl = Math.abs(front) * .02 * out, rr = out ? Math.hypot(tail, burn) * out : 0;
  // in the show the drive is known: it takes over within a moment, and hands back as gently
  const show = at !== null && at !== undefined && drive && at < drive.n / drive.fps; w.mix = Math.max(0, Math.min(1, w.mix + (show ? dt : -dt) / .4)); const m = w.mix * w.mix * (3 - 2 * w.mix);
  if (show) w.at = at; if (m > 0) {
    const t = w.at, g = n => read(drive[n], t, drive.fps), f = 1 - m, yr = (read(drive.yaw, t + .02) - read(drive.yaw, t - .02)) / .04, scale = drive.metre / K / size;
    // another wheelbase meets the same bend at another angle: its front wheels are turned by that much
    const u = g('along'), v = g('left'), more = Math.atan2(v + yr * c.a, Math.max(1, u)) - Math.atan2(v + yr * drive.a, Math.max(1, u));
    b.known = m; steer = steer * f + held(g('steer') + more, LOCK + .06) * m; roll = roll * f + g('roll') * c.soft * m; pitch = pitch * f + g('pitch') * c.soft * m; heave = g('heave') * Math.sqrt(c.soft) * m; front = front * f + g('front') * scale * m; rear = rear * f + g('rear') * scale * m; gas = gas * f + g('gas') * m; brake = brake * f + g('brake') * m; rpm = rpm * f + g('rpm') * m;
    b.slide[0] = fl * f + g('fl') * m; b.slide[1] = fl * f + g('fr') * m; b.slide[2] = rr * f + g('rl') * m; b.slide[3] = rr * f + g('rr') * m;
  } else { b.slide[0] = b.slide[1] = fl; b.slide[2] = b.slide[3] = rr; }
  // hands and springs take their time; the drive has that in it already
  b.roll -= w.sway; b.pitch -= w.nod;
  const hands = 1 - (1 - m) * Math.exp(-dt / .09), own = (now, rate, to, soft) => { const a = (to - now) * 95 - rate * 11; return a * (1 - m); };
  b.steer += (steer - b.steer) * hands;
  for (let n = 2, h = dt / 2; n--;) { w.dr += own(b.roll, w.dr, roll) * h; w.dp += own(b.pitch, w.dp, pitch) * h; b.roll += w.dr * h; b.pitch += w.dp * h; }
  if (m > 0) { const q = 1 - (1 - m) ** 2, r0 = b.roll, p0 = b.pitch; b.roll += (roll - b.roll) * q; b.pitch += (pitch - b.pitch) * q; w.dr *= 1 - q; w.dp *= 1 - q; }
  // no road is quite even: the body never hangs wholly still on its springs. It swings about one and a half times a second, now more, now less
  const T = (w.time += dt) + w.own, live = Math.min(1, Math.abs(along) / 16) * c.soft; w.sway = live * .0034 * (Math.sin(T * 8.3) + .8 * Math.sin(T * 9.6 + 1) + .7 * Math.sin(T * 5.3 + 2)); w.nod = live * .0022 * (Math.sin(T * 9.9 + 3) + .8 * Math.sin(T * 11.3) + .6 * Math.sin(T * 6.7 + 1));
  b.roll += w.sway; b.pitch += w.nod; heave += live * .0028 * (Math.sin(T * 10.4 + 2) + .9 * Math.sin(T * 12.7 + 4));
  b.heave = heave; b.speed = along; b.gas += (gas - b.gas) * hands; b.brake += (brake - b.brake) * hands; b.rpm += (rpm - b.rpm) * hands;
  const ROUND = Math.PI * 200; b.front = (b.front - front / c.front * dt) % ROUND; b.rear = (b.rear - rear / c.rear * dt) % ROUND;
  return b;
}
