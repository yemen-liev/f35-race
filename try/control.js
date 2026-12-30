// The host's second phone. It shows the race on the broadcasting phone and sends it orders through remote.js;
// the game answers every order, and a button is done only when that answer has come. See "the host's second phone" in game.js.
import { Link, relays, tidy, grouped } from './remote.js';
import { COUNTRIES, normalize } from './rules.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('f35race.control.' + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('f35race.control.' + k, JSON.stringify(v)); } catch { /* a private window: it is typed again next time */ } },
};
const num = n => Math.round(n).toLocaleString('en-US');
const of = id => COUNTRIES.find(c => c.id === id);
const flag = c => el('img', { src: `../assets/flag_${c.id}.png`, alt: '' });
const pressed = (b, on) => b.setAttribute('aria-pressed', String(!!on)), isPressed = b => b.getAttribute('aria-pressed') === 'true';
const LONG = [[60, 'دقيقة'], [120, 'دقيقتان'], [180, '3 دقائق'], [300, '5 دقائق']], QUICK = [1, 5, 10, 50, 100, 500];
const PHASE = { lobby: 'لا يوجد سباق الآن', wait: 'الطائرات جاهزة وتنتظر أول دعم', countdown: 'العد التنازلي', race: 'السباق شغّال', finish: 'خط النهاية', podium: 'عرض الفائز' };

let link = null, code = '', state = null, heardAt = 0, skew = 0, up = 0, hello = 0;
let target = '', extra = [], openKey = '', sureAt = 0;
const waiting = new Map();                         // orders the game has not answered yet
const answering = () => Date.now() - heardAt < 5000;

/* ---------- the link ---------- */
function join(next) {
  link?.close(); clearInterval(hello);
  code = next; state = null; heardAt = up = 0;
  store.set('code', code);
  link = new Link({ code, role: 'control', brokers: relays(location), hear, tell: n => { up = n; if (n) link.send({ k: 'hello' }); paint(); } });
  link.open().catch(() => say('هذا المتصفح لا يدعم الربط. افتح الصفحة من Safari أو Chrome.'));
  hello = setInterval(() => { link.send({ k: 'hello' }); paint(); }, 3000);      // the game speaks only while somebody listens
  paint();
}
function hear(m) {
  if (m.k === 'ack') { waiting.get(m.re)?.(m.ok, m.why); return; }
  if (m.k !== 'state' || (state && m.boot === state.boot && m.n <= state.n)) return;
  state = m; heardAt = Date.now(); skew = m.now - Date.now();      // orders are dated by the game's own clock: the two phones need not agree on the time
  paint();
}
/** Sends an order and waits for the game's answer: said twice more if none comes, and given up after five seconds. */
function order(what, button) {
  return new Promise(done => {
    if (!link || !answering()) return done({ ok: false, why: 'اللعبة لا تجيب الآن' });
    const message = () => ({ k: 'cmd', at: Date.now() + skew, ...what });
    let id, again;
    const end = (ok, why) => { clearInterval(again); clearTimeout(late); waiting.delete(id); done({ ok, why }); };
    const late = setTimeout(() => end(false, 'لم يصل الأمر. حاول مرة ثانية'), 5000);
    link.send(message()).then(first => { id = first; waiting.set(id, end); again = setInterval(() => link.send(message(), id), 1500); });
  }).then(r => {
    button?.classList.remove('busy');
    say(r.ok ? '✓ وصل' : '✗ ' + (r.why || 'لم يتم'), r.ok);
    return r.ok;
  });
}
/** A press: the button waits, dimmed, until the game has answered. */
const press = (button, what) => { if (button.classList.contains('busy')) return Promise.resolve(false); button.classList.add('busy'); return order(what, button); };

let toastTimer;
function say(text, ok = false) {
  $('toast').textContent = text; $('toast').className = ok ? 'ok' : '';
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').textContent = ''; }, ok ? 1400 : 3500);
}

/* ---------- what is shown ---------- */
const drawn = {};
/** Builds a part again only when what it shows has changed, so nothing moves under a finger. */
function part(name, sign, build) { const s = JSON.stringify(sign); if (drawn[name] !== s) { drawn[name] = s; build(); } }
const racing = () => ['race', 'finish', 'podium'].includes(state?.phase);
const clock = s => s.phase === 'race' ? `${Math.floor(s.left / 60)}:${String(s.left % 60).padStart(2, '0')}` : s.phase === 'countdown' && s.left > 0 ? String(s.left) : '';

function paint() {
  const paired = !!code, on = answering();
  $('pair').hidden = paired; $('board').hidden = !paired;
  $('link').textContent = !paired ? 'غير مربوط' : on ? 'متصل باللعبة' : up ? 'اللعبة لا تجيب' : 'جاري الاتصال…';
  $('link').className = paired && on ? 'ok' : paired ? 'bad' : '';
  if (!paired) return;
  $('mine').textContent = grouped(code);
  $('alert').hidden = on;
  $('alert').textContent = up ? 'اللعبة لا تجيب. تأكد أن اللعبة مفتوحة في جوال البث، وأن «التحكم من جوال ثاني» مشغّل في إعداداتها بنفس الكود.' : 'هذا الجوال لم يتصل بخط التحكم بعد. تأكد من الإنترنت.';
  const lock = () => { for (const b of document.querySelectorAll('#board button:not(#change)')) if (!b.dataset.own) b.disabled = !on; };      // nothing can be pressed that would not arrive
  $('raceCard').hidden = $('live').hidden = !state;        // until the game has spoken there is nothing to show
  if (!state) return lock();
  const s = state, ids = s.row.map(r => r[0]);

  $('phase').textContent = PHASE[s.phase] ?? '';
  $('clock').textContent = clock(s);
  const stop = !['lobby', 'wait'].includes(s.phase), sure = stop && Date.now() < sureAt;
  $('go').textContent = !stop ? (s.phase === 'wait' ? 'انطلق الآن' : 'ابدأ السباق') : sure ? 'اضغط مرة ثانية للإيقاف' : 'أوقف السباق';
  $('go').classList.toggle('sure', stop && !sure);
  $('onair').textContent = s.live ? 'اللعبة متصلة ببث تيك توك' : 'اللعبة غير متصلة ببث: ما تفعله هنا تجربة';

  part('rows', [s.row, racing()], () => {
    const rows = racing() ? s.row : s.row.slice().sort((a, b) => b[2] - a[2]);
    $('rows').replaceChildren(...rows.map(([id, points, bank], i) => {
      const c = of(id); if (!c) return '';
      const waits = !racing() && bank > 0;
      return el('li', {}, el('i', { textContent: i + 1 }), flag(c), el('span', { textContent: c.name }), el('b', {}, ...(waits ? [el('small', { textContent: 'للسباق القادم' })] : []), num(racing() ? points : bank)));
    }));
    if (!rows.length) $('rows').replaceChildren(el('li', { className: 'none', textContent: 'لا توجد طائرات في السباق.' }));
  });

  extra = extra.filter(id => !ids.includes(id));
  part('picks', [ids, extra, target], () => $('picks').replaceChildren(...[...ids, ...extra].map(id => {
    const c = of(id); if (!c) return '';
    const b = el('button', { type: 'button' }, flag(c), el('span', { textContent: c.name }));
    b.dataset.own = 1; pressed(b, id === target);
    b.addEventListener('click', () => { target = id === target ? '' : id; paint(); });
    return b;
  })));
  const coins = Math.round(+$('coins').value), fine = coins >= 1 && coins <= 1e6;
  $('worth').textContent = fine ? `= ${num(coins * s.coin)} نقطة` : '';
  $('give').disabled = !on || !fine || !of(target);
  $('give').textContent = of(target) ? `ادعم ${of(target).name}` : 'اختر دولة';

  $('heldCount').textContent = s.held.length ? `(${num(s.held.length + s.more)})` : '';
  if (!s.held.some(h => h[0] === openKey)) openKey = '';
  part('held', [s.held, s.more, openKey, ids], () => {
    $('held').replaceChildren(...s.held.map(([key, name, points]) => {
      const who = el('button', { className: 'who', type: 'button' }, el('bdi', { textContent: name || 'مشاهد' }), el('b', { textContent: '+' + num(points) }));
      who.addEventListener('click', () => { openKey = openKey === key ? '' : key; paint(); });
      const li = el('li', { className: key === openKey ? 'open' : '' }, who);
      if (key === openKey) li.append(el('div', { className: 'flags' }, ...ids.map(id => {
        const c = of(id), b = el('button', { type: 'button' }, flag(c), el('span', { textContent: c.name }));
        b.addEventListener('click', () => press(b, { do: 'assign', key, country: id }));
        return b;
      })));
      return li;
    }), ...(s.more ? [el('li', { className: 'none', textContent: `و${num(s.more)} غيرهم` })] : []));
    if (!s.held.length) $('held').replaceChildren(el('li', { className: 'none', textContent: 'لا يوجد دعم ينتظر.' }));
  });

  pressed($('sound'), s.sound);
  pressed($('autoNext'), s.autoNext);
  for (const b of $('long').querySelectorAll('button')) pressed(b, +b.value === s.raceSeconds);
  lock();
}

/* ---------- what is pressed ---------- */
$('go').addEventListener('click', () => {
  if (!state) return;
  if (['lobby', 'wait'].includes(state.phase)) return press($('go'), { do: 'start' });
  if (Date.now() > sureAt) { sureAt = Date.now() + 3000; paint(); setTimeout(paint, 3100); return; }      // stopping a race takes two presses
  sureAt = 0; press($('go'), { do: 'stop' });
});
$('give').addEventListener('click', () => { const coins = Math.round(+$('coins').value); if (of(target) && coins >= 1) press($('give'), { do: 'support', country: target, coins }); });
$('coins').addEventListener('input', paint);
$('quick').append(...QUICK.map(n => { const b = el('button', { type: 'button', textContent: n }); b.addEventListener('click', () => { $('coins').value = n; paint(); }); return b; }));
$('long').querySelector('div').append(...LONG.map(([v, text]) => { const b = el('button', { type: 'button', value: v, textContent: text }); b.addEventListener('click', () => press(b, { do: 'set', what: 'raceSeconds', to: v })); return b; }));
for (const id of ['sound', 'autoNext']) $(id).addEventListener('click', () => press($(id), { do: 'set', what: id, to: !isPressed($(id)) }));
// any country of the game, found as it is typed: part of a name, Arabic or English
$('seek').addEventListener('input', () => {
  const t = normalize($('seek').value.trim());
  $('found').replaceChildren(...(t ? COUNTRIES.filter(c => c.words.some(w => normalize(w).includes(t))).slice(0, 6) : []).map(c => {
    const b = el('button', { type: 'button' }, flag(c), c.name);
    b.dataset.own = 1;
    b.addEventListener('click', () => { if (!state?.row.some(r => r[0] === c.id) && !extra.includes(c.id)) extra.push(c.id); target = c.id; $('seek').value = ''; $('found').replaceChildren(); paint(); });
    return b;
  }));
});
$('pairForm').addEventListener('submit', e => {
  e.preventDefault();
  const next = tidy($('code').value);
  if (!next) { $('pairNote').textContent = 'الكود عشرة حروف وأرقام، كما يظهر في إعدادات اللعبة.'; return; }
  $('pairNote').textContent = ''; $('code').value = '';
  join(next);
});
$('change').addEventListener('click', () => { link?.close(); clearInterval(hello); link = null; code = ''; state = null; store.set('code', ''); paint(); $('code').focus(); });
addEventListener('online', () => link?.wake());
document.addEventListener('visibilitychange', () => { if (!document.hidden && link) { link.wake(); link.send({ k: 'hello' }); } });
setInterval(paint, 1000);

// the link the game gives carries the code after the #: it is taken from the address at once, and kept on this phone
const given = tidy(location.hash.slice(1));
if (given) history.replaceState(null, '', location.pathname + location.search);
if (given || tidy(store.get('code'))) join(given || tidy(store.get('code'))); else paint();
