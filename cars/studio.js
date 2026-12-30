// The game as it is broadcast, tried without a stream: a made-up audience supports.
import { COUNTRIES, GIFTS, DEFAULT_GIFTS } from './rules.js';
const $ = id => document.getElementById(id), pick = a => a[Math.floor(Math.random() * a.length)];
document.body.classList.add('clean');
/** A made-up picture for a made-up person. */
const face = (name, h) => { const c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256), fill = (style, draw) => { x.fillStyle = style; x.beginPath(); draw(); x.fill(); }; g.addColorStop(0, `hsl(${h} 46% 52%)`); g.addColorStop(1, `hsl(${h + 30} 52% 24%)`); x.fillStyle = g; x.fillRect(0, 0, 256, 256); fill('#fff', () => x.arc(128, 104, 46, 0, 7)); fill('#fff', () => x.ellipse(128, 246, 88, 82, 0, 0, 7)); return c.toDataURL(); };
const NAMES = ['أبو فهد', 'نورة', 'سالم', 'ليان', 'خالد', 'مريم', 'يوسف', 'ريم', 'عمر', 'هند', 'فيصل', 'سارة'], HOMES = ['السعودية', 'اليمن', 'الإمارات', 'مصر', 'العراق', 'المغرب', 'قطر', 'الكويت'];
const crowd = NAMES.map((name, i) => ({ who: { user: 'c' + i, name, face: face(name, i * 137 % 360) }, home: HOMES[i % HOMES.length] }));
let on = false, since = 0;
const give = ({ who, home }, n) => { const c = COUNTRIES.find(c => c.name === home), g = GIFTS.find(g => g.id === DEFAULT_GIFTS[c.id]); if (g) window.game.take({ ...who, type: 'gift', id: g.id, gift: g.name, coins: n, price: 1 }); };
setInterval(() => {
  const g = window.game; if (!on || document.hidden || g.race.phase === 'podium') return; since++;
  if (since === 3) return give(crowd[0], 5);                                    // the first supporter, soon after the page opens
  if (g.race.phase === 'wait' && since < 6) return;
  const p = pick(crowd), r = Math.random();
  if (r < .4) g.take({ ...p.who, type: 'comment', text: p.home }); else if (r < .84) g.take({ ...p.who, type: 'like', count: 3 + Math.floor(Math.random() * 14) }); else give(p, pick([1, 1, 3, 5, 10]));
}, 1000);
// the moving flags and gifts, a bundle at a time
const parcels = {}, parcel = n => parcels[n] ??= fetch(`assets/moving${n === '' ? '' : '_' + n}.json`).then(r => r.json());
window.MOVING = async k => 'data:image/webp;base64,' + (await parcel(/^(glow|route)/.test(k) ? 'gifts' : (await parcel(''))[k]))[k];
const ready = setInterval(() => { if (!$('wait').hidden || !window.game?.jets.length) return; clearInterval(ready); $('raceSeconds').value = '60'; $('raceSeconds').dispatchEvent(new Event('change')); on = true; }, 150);
