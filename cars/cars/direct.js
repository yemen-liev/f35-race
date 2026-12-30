// How the cars move when they show off: the leader's moves in the race and the winner's twenty seconds, with the camera that films them.
import * as THREE from '../assets/three.module.min.js';
import { follow } from '../show.js';
import { driven, read } from './motion.js';

/* ---------- moves and the winner's show, places and turns, 60 a second, laid out as show.json holds them ---------- */
const FPS = 60;
export const soft = k => (k = Math.max(0, Math.min(1, k))) * k * k * (10 - 15 * k + 6 * k * k), bump = (t, a, b, c, d) => soft((t - a) / (b - a)) * (1 - soft((t - c) / (d - c)));
export const turnOf = (yaw, roll = 0, pitch = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')).toArray();
const film = (secs, f) => Array.from({ length: Math.round(secs * FPS) + 1 }, (_, i) => f(i / FPS));
// a smooth way through places kept at their seconds
function way(keys) {
  const v = (i, a) => { const p = keys[Math.max(0, i - 1)], q = keys[Math.min(keys.length - 1, i + 1)]; return i === 0 || i === keys.length - 1 ? 0 : (q[a] - p[a]) / (q[0] - p[0]); };
  return t => { let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1], h = b[0] - a[0], k = Math.max(0, Math.min(1, (t - a[0]) / h)), k2 = k * k, k3 = k2 * k;
    return [1, 2, 3].map(n => a[n] * (2 * k3 - 3 * k2 + 1) + v(i, n) * h * (k3 - 2 * k2 + k) + b[n] * (3 * k2 - 2 * k3) + v(i + 1, n) * h * (k3 - k2)); };
}
const move = (secs, x, yaw, z = () => 0) => ({ at: film(secs, t => [x(t / secs), 0, z(t / secs)]), turn: film(secs, t => turnOf(yaw(t / secs))) });
const surge = move(2.8, () => 0, () => 0, k => -11 * bump(k, .04, .3, .45, 1));      // a push forward and back into its place
// the slides a car has room for in its lane were driven beforehand too (make/drift.py): 'swing' throws the tail out once, 'wag' to one side and the other, 'greet' the same wider, for the second and the third. side -1 mirrors one
const LEAD = 5.2, THERE = 4.6, KEPT = 30;            // units in a metre of the leader and of a car beside the camera; pictures a second the figures are kept at
let figures = null;
const done = (name, side, t, metre) => { const [x, z, yaw] = figures[name]; return [side * metre * read(x, t, KEPT) / 1000, metre * read(z, t, KEPT) / 1000, side * read(yaw, t, KEPT) / 1000]; };
// first it draws ahead, so that its tail has room beside whoever comes next, and when it is straight again it falls back into its place
const FIRST = .65, AHEAD = 15, slide = (name, side) => { const own = (figures[name][0].length - 1) / KEPT, secs = own + FIRST + .3, all = film(secs, t => { const p = done(name, side, Math.max(0, Math.min(own, t - FIRST)), LEAD); p[1] -= AHEAD * bump(t, 0, 1.4, secs - 1.6, secs); return p; }); return { at: all.map(([x, z]) => [x, 0, z]), turn: all.map(p => turnOf(p[2])) }; };
const moves = () => figures ? { loop: surge, climb: slide('swing', 1), barrel: slide('swing', -1), wave: slide('wag', 1), roll: slide('wag', -1), double: slide('wag', 1) } : { loop: surge, climb: surge, barrel: surge, wave: surge, roll: surge, double: surge };
/** The second and the third greet with a slide to each side: how far to the right and back, and the turn, `t` seconds after they begin. */
export const greet = t => figures ? done('greet', 1, t, THERE) : [0, 0, 0];

// The winner's twenty seconds are driven beforehand (drift.json, see make/drift.py): over the line, on the brakes, a flick into a long slide, the weight thrown over into a slide the other way, that one wound up into two rounds, and out of them again.
const SECS = 20;
// the camera is a car with a skilled operator, driving with the winner: seconds, degrees from behind it, height, distance (a tall phone needs 50 to hold a whole car with air round it)
const crane = way([[0, 0, 42, 52], [.8, 20, 38, 53], [1.6, 60, 36, 60], [2.5, 116, 30, 70], [3.5, 149, 11, 61], [4.5, 166, 5.6, 58], [5.5, 172, 6, 58], [6.6, 167, 8, 64], [8, 154, 14, 74], [9.6, 136, 21, 77], [11.2, 111, 28, 81], [12.4, 76, 27, 84], [13.4, 41, 17, 71], [14.6, 14, 10.5, 59], [16.4, -9, 9, 57], [17.7, -15, 8, 57], [SECS, -18.9, 7.1, 49]]);
const orbit = t => { const sum = [0, 0, 0]; for (let n = -6; n <= 6; n++) crane(t + n * .06).forEach((x, a) => { sum[a] += x * (7 - Math.abs(n)) / 49; }); return sum; };      // no corner where one key hands over to the next
const heading = (e, a) => Math.atan2(a[0] - e[0], -(a[2] - e[2]));
const FLAGH = 76, SKY = 270, ROAD = [-34, 51], NEAR = 2.4, FAR = 1.55;       // ROAD: how far to either side of the middle the camera may stand, clear of the palms; NEAR: seen from behind, the near end of a car is the wide one, so the camera points a little behind its middle

/** The part of the film that hangs on the drive. Before the drive has arrived the winner just drives on. */
function drama(show, d) {
  const N = SECS * FPS, jet = film(SECS, t => { const i = Math.round(t * FPS); return d ? [d.x[i], 0, d.z[i]] : [0, 0, 0]; }), jetTurn = film(SECS, t => turnOf(d ? d.yaw[Math.round(t * FPS)] : 0)), pace = film(SECS, t => d ? d.pace[Math.round(t * FPS)] : 185 - 80 * soft(t / 6));
  // where the operator points: at the middle of the car's way about now, so the picture is on its way before the car is; the rounds are framed as a whole
  const even = (row, t, wide) => { let sum = 0, all = 0; for (let n = -3; n <= 3; n += .15) { const w = Math.exp(-n * n / 2); sum += read(row, t + n * wide, FPS) * w; all += w; } return sum / all; };
  const middle = film(SECS, t => { const wide = .3 + .2 * bump(t, 6.2, 8.4, 10.6, 12.4), on = soft(t / .8), at = t - .16 * bump(t, 11.6, 12.3, 12.8, 13.6); return d ? [even(d.x, at, wide) * on, 0, even(d.z, at, wide) * on] : [0, 0, 0]; });
  const winEye = film(SECS, t => { const [a, h, r] = orbit(t), c = middle[Math.round(t * FPS)], w = a * Math.PI / 180, x = c[0] * .6 + Math.sin(w) * r; return [x > ROAD[1] - 8 ? ROAD[1] - 8 * Math.exp(-(x - ROAD[1] + 8) / 8) : x, h, c[2] * .6 + Math.cos(w) * r]; }), winAim = middle.map((c, i) => [c[0], 3.4, c[2] + NEAR * soft((i / FPS - 14.6) / 4)]);
  // beside the line of the car for as long as the greetings last, so that a car coming up from behind passes the lens and not through it; then slowly round to its other side
  const rest = t => { const a = -.33 + .07 * soft(t / 4.5) + .83 * soft((t - 4.5) / 8.5); return [49 * Math.sin(a), 7.1 + 1.4 * soft(t / 12), 49 * Math.cos(a)]; }, restEye = film(12, rest), restAim = film(12, () => [0, 3.4, NEAR]), last = rest(0); for (const f of [0, 1]) winEye[winEye.length - 1 - f] = [...last];
  const inSky = (e, a, far = SKY, turn = 0) => { const h = heading(e, a) + turn; return [e[0] + Math.sin(h) * far, 0, e[2] - Math.cos(h) * far]; };
  // the shells keep the seconds, sizes, kinds and colours they have over the runway, and open in the sky the camera looks at: so far off that their stars are out before the cars get there
  const cues = {}; for (const [name, eye, aim] of [['show', winEye, winAim], ['salute', restEye, restAim], ['rest', restEye, restAim]]) { let k = 0; cues[name] = show.cues[name].filter(c => c[4] > 12).map((c, i, all) => {
    const twin = all[i - 1]?.[0] === c[0] || all[i + 1]?.[0] === c[0], f = Math.min(eye.length - 1, Math.round(c[0] * FPS)), side = twin ? (all[i - 1]?.[0] === c[0] ? 1 : -1) : k % 2 ? 1 : -1; if (!twin || side > 0) k++;
    const p = inSky(eye[f], aim[f], 215 * FAR, side * (.13 + .11 * (k * .618 % 1))); return [c[0], p[0], (58 + 62 * (k * .382 % 1)) * FAR, p[2], Math.min(48, c[4] * .8) * FAR, c[5], c[6]]; }); }
  const beside = (x, z) => film(SECS, t => [x, 0, z - 330 * (1 - soft((t - 14.2) / 3.2)) - 420 * Math.max(0, (t - 18.3) / 1.7) ** 2]), level = film(SECS, () => turnOf(0));
  return { jet, jetTurn, winEye, winAim, restEye, restAim, pace, rest: film(12, () => [0, 0, 0]), restTurn: film(12, t => turnOf(.05 * Math.sin(t * 1.3))),
    wing: beside(-10.5, -21), wingTurn: level, outer: beside(-19.5, -46), outerTurn: level, middle: 0, cues, showFlag: film(SECS, t => { const f = Math.round(t * FPS), p = inSky(winEye[f], winAim[f]); return [p[0], FLAGH, p[2]]; }), heroFlag: (p => [p[0], FLAGH, p[2]])(inSky(rest(2.3), [0, 0, 0])) };
}

export function direct(show) {
  const turnsOf = show.drift, all = { ...show, fps: FPS, ...drama(show), drift: film(16, t => follow(turnsOf, show.fps, t, new THREE.Vector3()).toArray()),
    beside: 15, startEye: film(6, way([[0, 1, 6.5, -27], [2.4, 1.05, 9, -19], [4.4, .7, 50, 30], [6, 0, 116, 70]])), startAim: film(6, way([[0, .34, 3, 1], [2.4, .3, 3, 1], [6, 0, 0, 14]])),      // the line-up from the end of the row, noses in front; then up and round behind it
    closeEye: film(4, way([[0, 9, 27, 52], [1.6, 7, 17, 45], [4, -3, 14, 42]])), closeAim: film(4, () => [0, 3, -4]),
    moves: moves() };
  const put = d => { if (globalThis.game?.race.phase === 'podium') return setTimeout(put, 1000, d); figures = d.figures; Object.assign(all, drama(show, d), { moves: moves() }); }; driven.then(put, () => {}); return all;
}

const POPS = [[.7, .16], [4.42, .2], [15.0, .14], [16.1, .2]];      // unburnt fuel goes off in the pipes when the foot comes off, or at a change of gear
/** How hard the winner's car pushes at a moment of its show. */
export const push = (part, t) => part === 'show' ? Math.max(...POPS.map(([a, b]) => b * bump(t, a, a + .05, a + .07, a + .2))) : part === 'results' ? bump(t, 5.9, 5.98, 6.05, 6.3) : part === 'salute' ? bump(t, 2.95, 3.03, 3.1, 3.35) : 0;
