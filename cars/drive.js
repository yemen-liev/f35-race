// The race of cars, tried without a stream: a made-up audience drives, and whoever opens the page may write the name of a car and drive with them.
const $ = id => document.getElementById(id), pick = a => a[Math.floor(Math.random() * a.length)];
document.body.classList.add('clean');
/** A made-up picture for a made-up person. */
const face = h => { const c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256), fill = (style, draw) => { x.fillStyle = style; x.beginPath(); draw(); x.fill(); }; g.addColorStop(0, `hsl(${h} 46% 52%)`); g.addColorStop(1, `hsl(${h + 30} 52% 24%)`); x.fillStyle = g; x.fillRect(0, 0, 256, 256); fill('#fff', () => x.arc(128, 104, 46, 0, 7)); fill('#fff', () => x.ellipse(128, 246, 88, 82, 0, 0, 7)); return c.toDataURL(); };
const crowd = [['أبو فهد', 'شاص بيج'], ['نورة', 'جي كلاس اسود'], ['سالم', 'ديفندر'], ['ليان', 'بورش'], ['خالد', 'كمارو اصفر'], ['مريم', 'رولز رويس'], ['يوسف', 'جي تي ار'], ['ريم', 'فيراري'], ['عمر', 'باجيرو'], ['هند', 'كورفيت']].map(([name, car], i) => ({ who: { user: 'c' + i, name, face: face(i * 137 % 360) }, car }));
let on = false, since = 0, me = null;
const take = ev => window.game.take(ev), give = (who, coins) => take({ ...who, type: 'gift', id: '5655', gift: 'Rose', coins, price: 1 }), here = who => window.game.race.seatOf(who.user) >= 0;
setInterval(() => {
  const g = window.game; if (!on || document.hidden || g.race.phase === 'podium') return; since++;
  if (since === 4) { take({ ...crowd[0].who, type: 'comment', text: crowd[0].car }); return give(crowd[0].who, 5); }      // the first of them, soon after the page opens
  if (g.race.phase === 'wait' && since < 7 || since < 4) return;
  const all = crowd.slice(0, me ? 6 : 5), p = pick(all), r = Math.random();
  if (!here(p.who) || r < .12) take({ ...p.who, type: 'comment', text: p.car }); else if (r < .72) take({ ...p.who, type: 'like', count: 3 + Math.floor(Math.random() * 14) }); else give(p.who, pick([1, 1, 3, 5, 10]));
}, 1000);

/* ---------- the line under the picture ---------- */
const kept = k => { try { return localStorage.getItem('f35cars.try.' + k) ?? ''; } catch { return ''; } }, keep = (k, v) => { try { localStorage.setItem('f35cars.try.' + k, v); } catch { /* typed again next time */ } };
const line = document.createElement('form'); line.id = 'try'; line.autocomplete = 'off';
line.innerHTML = '<input id="tryName" maxlength="24" placeholder="اسمك" aria-label="اسمك"><input id="tryCar" maxlength="40" placeholder="اكتب اسم سيارتك" aria-label="اسم سيارتك" enterkeyhint="send"><button id="tryIn">ادخل</button><button id="tryGo" type="button" hidden>انطلق</button><output id="tryNote"></output>';
document.getElementById('stage').append(line); $('tryName').value = kept('name'); let clear;
const note = text => { $('tryNote').textContent = text; clearTimeout(clear); clear = setTimeout(() => { $('tryNote').textContent = ''; }, 4500); };
line.addEventListener('submit', e => {
  e.preventDefault(); if (!window.game || !on) return; const text = $('tryCar').value.trim(), name = $('tryName').value.trim() || 'ضيف';
  if (!globalThis.RACE.crew.read(text)) return note('اكتب اسم السيارة لحاله، ومعه لونها إذا حبيت: جي كلاس أسود');
  me = { user: 'me', name, face: face(28) }; keep('name', name); take({ ...me, type: 'comment', text }); $('tryCar').value = ''; $('tryCar').placeholder = 'غيّر سيارتك';  $('tryGo').hidden = false; $('tryName').hidden = true; document.activeElement?.blur();
});
$('tryGo').addEventListener('click', () => { if (me) give(me, 5); });
// the moving pictures of the route
let parcel; window.MOVING = async k => 'data:image/webp;base64,' + (await (parcel ??= fetch('assets/moving_gifts.json').then(r => r.json())))[k];
const ready = setInterval(() => { if (!$('wait').hidden || !window.game?.jets.length) return; clearInterval(ready); $('raceSeconds').value = '60'; $('raceSeconds').dispatchEvent(new Event('change')); on = true; }, 150);
