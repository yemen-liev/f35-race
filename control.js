// The host's second phone. It shows the race on the broadcasting phone and sends it orders through remote.js;
// the game answers every order, and a button is done only when that answer has come. See "the host's second phone" in game.js.
import { Link, relays, tidy, grouped, newCode } from './remote.js';
import { COUNTRIES, GIFTS, said, nameKey, normalize } from './rules.js';
import { keepFresh } from './fresh.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('f35race.control.' + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('f35race.control.' + k, JSON.stringify(v)); } catch { /* a private window: it is typed again next time */ } },
};
const num = n => Math.round(n).toLocaleString('en-US');
const of = id => COUNTRIES.find(c => c.id === id);
const flag = c => el('img', { src: `assets/flag_${c.id}.png`, alt: '' });
const pressed = (b, on) => b.setAttribute('aria-pressed', String(!!on)), isPressed = b => b.getAttribute('aria-pressed') === 'true';
const LONG = [[60, 'دقيقة'], [120, 'دقيقتان'], [180, '3 دقائق'], [300, '5 دقائق']], QUICK = [1, 5, 10, 50, 100, 500];
const PHASE = { lobby: 'لا يوجد سباق الآن', wait: 'الطائرات جاهزة وتنتظر أول دعم', countdown: 'العد التنازلي', race: 'السباق شغّال', finish: 'خط النهاية', podium: 'عرض الفائز' };

let link = null, code = '', state = null, heardAt = 0, skew = 0, up = 0, hello = 0;
let playing = store.get('game') === 'horses' ? 'horses' : 'f35';      // which of the two games this page drives: each is on a line of its own, found by the same code
const horses = () => playing === 'horses';
let target = '', extra = [], openKey = '', sureAt = 0;
let setup = null, latest = [], paid = new Map(), talk = [];         // what else the game lets this phone change, and the latest comments
const waiting = new Map();                         // orders the game has not answered yet
const answering = () => Date.now() - heardAt < 5000;
const seenFrom = new Map(), twice = () => { const now = Date.now(); for (const [b, t] of seenFrom) if (now - t > 4000) seenFrom.delete(b); return seenFrom.size > 1; };      // pages of the race heard lately on this code

/* ---------- the link ---------- */
/** The address of this page notes the game and the code after the # (nothing of it is sent anywhere): added to the home screen or saved,
 *  it opens linked even where the browser has kept nothing. It is only a note: what this phone keeps is stronger, and a link from a game stronger still. */
function address() {
  const q = new URLSearchParams(location.search); q.delete('g');
  try { history.replaceState(history.state, '', location.pathname + (q.size ? '?' + q : '') + '#s=' + playing + (code ? '-' + code : '')); } catch { /* a browser that will not: what it keeps serves */ }
  for (const e of document.querySelectorAll('.linkText')) e.remove();      // a link shown for an earlier code is no longer the link
}
/** The link of the race of horses with this page's code in it: opened on the streaming device, it is linked to this page by itself. */
const account = () => store.get('account') ?? {};      // the host's own, typed on this page and kept on this device: it goes to the game inside its link, and never over the line between the two pages
const gameLink = (by = '#') => { const a = account(); return new URL('horses/', location.href.split(/[?#]/)[0]).href + '?c=' + code + (a.user && a.key ? by + new URLSearchParams({ u: a.user, k: a.key }) : ''); };
function join(next) {
  link?.close(); clearInterval(hello);
  code = next; state = setup = null; talk = []; latest = []; heardAt = up = 0; seenFrom.clear();
  store.set('code', code); address();
  link = new Link({ code: horses() ? code + ' horses' : code, role: 'control', brokers: relays(location), hear, tell: n => { up = n; if (n) greet(); paint(); } });
  link.open().catch(() => say('هذا المتصفح لا يدعم الربط. افتح الصفحة من Safari أو Chrome.'));
  hello = setInterval(() => { greet(); paint(); }, 3000);      // the game speaks only while somebody listens
  paint();
}
/** Until the game has told everything, everything is asked for. */
const greet = () => link?.send({ k: setup ? 'hello' : 'ask' });
function hear(m) {
  if (m.k === 'ack') { waiting.get(m.re)?.(m.ok, m.why); return; }
  if (m.k === 'setup') { setup = m; paint(); return; }
  if (m.k === 'given') { latest = m.list ?? []; paid = new Map(m.paid); paint(); return; }
  if (m.k === 'note') { const good = String(m.text).startsWith('✓'); say(String(m.text), good, good ? 3000 : 6000); return; }
  if (m.k === 'chat') {
    const last = talk.at(-1)?.[0] ?? 0;
    talk = [...talk, ...(m.list ?? []).filter(l => l[0] > last)].slice(-80);
    paint(); return;
  }
  if (m.k !== 'state' || (state && m.boot === state.boot && m.n <= state.n)) return;
  if (horses()) { seenFrom.set(m.boot, Date.now()); if (state && m.boot !== state.boot && Date.now() - heardAt < 2500) return; }      // the race open on two devices by the same link: the first stays the one shown, and the page says so
  if (state && m.boot !== state.boot) { setup = null; talk = []; latest = []; mine.n = 0; greet(); }      // the game was opened again
  state = m; heardAt = Date.now(); skew = m.now - Date.now();      // orders are dated by the game's own clock: the two phones need not agree on the time
  paint();
}
/** Sends an order and waits for the game's answer: said twice more if none comes, and given up after five seconds. */
function order(what, button) {
  return carry(what).then(r => {
    button?.classList.remove('busy');
    say(r.ok ? '✓ وصل' : '✗ ' + (r.why || 'لم يتم'), r.ok);
    return r.ok;
  });
}
function carry(what, by) {
  return new Promise(done => {
    if (!link || !answering()) return done({ ok: false, why: 'اللعبة لا تجيب الآن' });
    const message = () => ({ k: 'cmd', at: Date.now() + skew, ...what });
    let id, again;
    const end = (ok, why) => { clearInterval(again); clearTimeout(late); waiting.delete(id); done({ ok, why }); };
    const late = setTimeout(() => end(false, 'لم يصل الأمر. حاول مرة ثانية'), by === undefined ? 5000 : 12000);
    link.send(message(), undefined, by).then(first => { id = first; waiting.set(id, end); if (by === undefined) again = setInterval(() => link.send(message(), id), 1500); });
  });
}
/** A press: the button waits, dimmed, until the game has answered. */
const press = (button, what) => { if (button.classList.contains('busy')) return Promise.resolve(false); button.classList.add('busy'); return order(what, button); };

let toastTimer;
function say(text, ok = false, long = ok ? 1400 : 3500) {
  $('toast').textContent = text; $('toast').className = ok ? 'ok' : '';
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').textContent = ''; }, long);
}

/* ---------- what is shown ---------- */
const drawn = {};
/** Builds a part again only when what it shows has changed, so nothing moves under a finger. */
function part(name, sign, build) { const s = JSON.stringify(sign); if (drawn[name] !== s) { drawn[name] = s; build(); } }
const racing = () => ['race', 'finish', 'podium'].includes(state?.phase);
const clock = s => s.phase === 'race' ? `${Math.floor(s.left / 60)}:${String(s.left % 60).padStart(2, '0')}` : s.phase === 'countdown' && s.left > 0 ? String(s.left) : '';

function paint() {
  const paired = !!code, on = answering();
  document.body.classList.toggle('horses', horses());
  for (const b of $('games').children) pressed(b, b.dataset.game === playing);
  $('pair').hidden = paired; $('board').hidden = !paired;
  $('link').textContent = !paired ? 'غير مربوط' : on ? 'متصل باللعبة' : up ? 'اللعبة لا تجيب' : 'جاري الاتصال…';
  $('link').className = paired && on ? 'ok' : paired ? 'bad' : '';
  if (!paired) return open('');
  $('mine').textContent = grouped(code);
  const old = on && horses() && !!setup && !(setup.v >= 5), two = on && horses() && twice();      // the page of the horses on the streaming device is an earlier one: it does not know what this page asks of it
  $('alert').hidden = on && !old && !two; $('hLinkBox').hidden = on || !up;
  $('alert').textContent = two ? 'سباق الخيل مفتوح في جهازين بنفس الرابط. سكّره في واحد منهم، وخلّه في جهاز البث فقط.' : old ? 'صفحة سباق الخيل في جهاز البث نسخة قديمة. حدّثها هناك مرة: سكّرها وافتحها من جديد.' : up ? (horses() ? 'سباق الخيل لا يجيب. افتح رابط السباق في جهاز البث من الزر تحت: يرتبط بهذه اللوحة لحاله.' : 'اللعبة لا تجيب. تأكد أن اللعبة مفتوحة في جوال البث، وأن «التحكم من جوال ثاني» مشغّل في إعداداتها بنفس الكود.') : 'هذا الجوال لم يتصل بخط التحكم بعد. تأكد من الإنترنت.';
  const lock = () => { for (const b of document.querySelectorAll('#board button, #pages button:not(#change)')) if (!b.dataset.own) b.disabled = !on; };      // nothing can be pressed that would not arrive
  $('raceCard').hidden = $('pulse').hidden = !state;                          // until the game has spoken there is nothing to show
  for (const e of document.querySelectorAll('.tile, .more')) e.hidden = e.dataset.open !== 'foldLink' && (!state || e.classList.contains('more') && !setup);      // a game of an earlier version does not know the ones marked `more`
  if (!state) return lock();
  const s = state, ids = s.row.map(r => r[0]);

  $('phase').textContent = horses() ? 'سباق الخيل شغّال' : PHASE[s.phase] ?? '';
  $('commentWord').textContent = horses() ? 'نقاط كل تعليق' : 'نقاط كتابة اسم الدولة';
  $('clock').textContent = clock(s);
  const stop = !['lobby', 'wait'].includes(s.phase), sure = stop && Date.now() < sureAt;
  $('go').textContent = !stop ? (s.phase === 'wait' ? 'انطلق الآن' : 'ابدأ السباق') : sure ? 'اضغط مرة ثانية للإيقاف' : 'أوقف السباق';
  $('go').classList.toggle('stop', stop); $('go').classList.toggle('sure', stop && !sure);
  const cut = ['ended', 'failed', 'retrying'].includes(s.air);
  $('onair').textContent = cut && s.airNote ? s.airNote : s.live ? 'اللعبة متصلة ببث تيك توك' : 'اللعبة غير متصلة ببث: ما تفعله هنا تجربة';
  $('onair').classList.toggle('bad', cut);
  paintReach(s.reach, cut);

  const rows = racing() ? s.row : s.row.slice().sort((a, b) => b[2] - a[2]), first = rows.find(r => of(r[0]));
  part('rowsMark', first, () => $('rowsMark').replaceChildren(...(first ? [flag(of(first[0]))] : [])));      // the square itself says who leads
  part('rows', [s.row, racing(), playing], () => {
    $('rows').classList.toggle('on', racing());
    $('rows').replaceChildren(...rows.map(([id, points, bank], i) => {
      const c = of(id); if (!c) return '';
      const waits = !racing() && bank > 0;
      if (horses()) return el('li', {}, el('i', { textContent: i + 1 }), flag(c), el('span', { textContent: c.name }), Object.assign(el('b', {}, el('small', { textContent: `${num(points)} نقطة` }), `${num(bank)} فوز`), { dir: 'rtl', style: 'direction:rtl' }));      // a race of horses never ends: all the country's points, and how many times it has reached the line
      return el('li', {}, el('i', { textContent: i + 1 }), flag(c), el('span', { textContent: c.name }), el('b', {}, ...(waits ? [el('small', { textContent: 'للسباق القادم' })] : []), num(racing() ? points : bank)));
    }));
    if (!rows.length) $('rows').replaceChildren(el('li', { className: 'none', textContent: 'لا توجد طائرات في السباق.' }));
  });

  extra = extra.filter(id => !ids.includes(id));
  part('picks', [ids, extra, target], () => { for (const box of ['picks', 'hostPicks']) $(box).replaceChildren(...[...ids, ...extra].map(id => {
    const c = of(id); if (!c) return '';
    const b = el('button', { type: 'button' }, flag(c), el('span', { textContent: c.name }));
    b.dataset.own = 1; pressed(b, id === target);
    b.addEventListener('click', () => { target = id === target && box === 'picks' ? '' : id; paint(); });
    return b;
  })); });
  const coins = Math.round(+$('coins').value), fine = coins >= 1 && coins <= 1e6;
  $('worth').textContent = fine ? `= ${num(coins * s.coin)} نقطة` : '';
  $('give').disabled = !on || !fine || !of(target);
  $('give').textContent = of(target) ? `ادعم ${of(target).name}` : 'اختر دولة';
  for (const b of $('quick').children) pressed(b, +b.textContent === coins);

  $('heldCount').textContent = s.held.length ? num(s.held.length + s.more) : '';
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

  part('soundMark', s.sound, () => document.querySelector('[data-open=foldSound] use').setAttribute('href', s.sound ? '#i-sound' : '#i-mute'));
  pressed($('sound'), s.sound);
  pressed($('autoNext'), s.autoNext);
  for (const b of $('long').querySelectorAll('button')) pressed(b, +b.value === s.raceSeconds);
  $('viewers').textContent = Number.isFinite(s.viewers) ? num(s.viewers) : '—';
  $('coinsIn').textContent = num(s.coins ?? 0);
  $('share').textContent = $('moneyNow').textContent = dollars((s.coins ?? 0) * money.price / 100 * money.rate / 100);
  $('moneyOf').textContent = `نصيبك التقريبي من ${num(s.coins ?? 0)} عملة`;
  if (setup) paintSetup(setup);
  if (setup && horses()) paintHorses(setup, s);
  if (horses()) paintAir(s, on);
  lock();
}

/* ---------- linking the race of horses to the stream: pressed here, where the page of the race has nothing to press ---------- */
let cutAt = 0;
const onAirNow = s => ['connecting', 'connected', 'retrying'].includes(s?.air);
function paintAir(s, on) {
  const a = setup?.acct, mineNow = account(), user = mineNow.user || a?.user || '', linked = onAirNow(s), sure = linked && Date.now() < cutAt;
  $('hAir').hidden = !a;
  $('hGo').textContent = !linked ? 'اتصل بالبث' : sure ? 'اضغط مرة ثانية لقطع الاتصال' : s.air === 'connected' ? 'اقطع الاتصال بالبث' : 'جاري الاتصال… اضغط للإلغاء';
  $('hGo').classList.toggle('stop', linked); $('hGo').classList.toggle('sure', linked && !sure);
  part('hWho', [user], () => $('hWho').replaceChildren(...(user ? [el('span', { textContent: 'الحساب: ' }), el('bdi', { textContent: '@' + user })] : ['حساب البث'])));
  $('acNote').textContent = !on || !a ? '' : a.has ? '✓ المفتاح موجود في صفحة اللعبة' : 'المفتاح ما وصل لصفحة اللعبة بعد: انسخ الرابط وافتحه هناك.';
  $('acNote').className = 'small ' + (a?.has ? 'ok' : 'warn');
}
$('hGo').addEventListener('click', () => {
  if (onAirNow(state)) {
    if (state.air === 'connected' && Date.now() > cutAt) { cutAt = Date.now() + 3000; paint(); setTimeout(paint, 3100); return; }      // cutting a stream takes two presses
    cutAt = 0; return press($('hGo'), { do: 'air', on: false });
  }
  if (!setup?.acct?.has) { go('foldAir'); return say('اكتب الحساب والمفتاح، وافتح الرابط في الكمبيوتر'); }
  press($('hGo'), { do: 'air', on: true, user: account().user || undefined });
});
/** The account typed on its page, kept on this device. Answers whether there is a whole one to put in a link. */
function keepAccount() {
  const user = $('acUser').value.trim().replace(/^.*tiktok\.com\//, '').replace(/^@/, '').replace(/[/?].*$/, ''), key = $('acKey').value.trim();
  if (!/^[\w.]{2,30}$/.test(user)) return say('اكتب اسم المستخدم بالإنجليزية كما يظهر في حسابك.');
  $('acUser').value = user;
  if (!key && !(answering() && setup?.acct?.has)) return say('الصق مفتاح Euler Stream أولاً.');
  store.set('account', { user, ...(key && { key }) }); paint();
  if (!key) say('✓ انحفظ الاسم. ارجع واضغط «اتصل بالبث»', true, 4000);      // the key is already where the race is: nothing to carry there
  return !!key;
}
$('acLink').addEventListener('click', () => { if (keepAccount()) handOut($('acLink')); });
$('acLink2').addEventListener('click', () => { if (keepAccount()) handOut($('acLink2'), '&'); });

/* ---------- whether TikTok still shows the stream to new people: its own word, and beside it bare numbers, never a guess (reach.js) ---------- */
const PENALTY = { stop: 'أوقف البث', hidden: 'أوقف ظهور البث للناس الجدد', few: 'حدّد عدد المشاهدين', ban: 'منع الحساب من البث المباشر' };
const why = r => (r.reason ? ` السبب: ${r.reason}.` : '') + (r.end ? ` ينتهي: ${new Date(r.end).toLocaleString('ar-u-nu-latn-ca-gregory', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}.` : '');
const NONE = 'لم يصل إعلان تقييد من تيك توك.';
const REACH = {
  off: ['', 'غير متصل', () => 'تظهر الأرقام عندما تتصل اللعبة ببثك.'],
  none: ['', 'لا يوجد إعلان تقييد', () => NONE],
  seen: ['ok', 'البث ظاهر', () => 'يدخل ناس الآن من صفحة «لك». ' + NONE],
  drop: ['maybe', 'نزل الدخول', r => (r.why === 'feed' ? 'توقف الدخول من صفحة «لك». ' : `يدخل ${r.rate} في الدقيقة، والمعتاد ${r.usual}. `) + NONE],
  word: ['maybe', 'تنبيه من تيك توك', r => 'وصل تنبيه رسمي على البث.' + why(r)],
  sure: ['bad', 'عليك تقييد', r => `إعلان رسمي: تيك توك ${PENALTY[r.kind] ?? 'قيّد البث'}.` + why(r)],
  cut: ['bad', 'البث موقوف', r => 'إعلان رسمي: تيك توك أوقف البث.' + why(r)],
};
let reachWas = '';
function paintReach(r, cut) {
  $('reachTile').hidden = !r;                          // a game of an earlier version does not tell it
  if (!r) return;
  const [cls, word, text] = REACH[r.level] ?? REACH.off, warn = cls === 'maybe' || cls === 'bad', number = n => Number.isFinite(n) ? num(n) : '—';
  $('reachTile').className = 'tile ' + cls; $('reachNow').className = cls;
  $('reachWord').textContent = word; $('reachSay').textContent = text(r);
  $('reachRate').textContent = number(r.rate); $('reachUsual').textContent = number(r.usual); $('reachFeed').textContent = Number.isFinite(r.feed) ? r.feed + '%' : '—';
  if (warn && !cut) { $('onair').textContent = word + ': اضغط «الظهور» للتفاصيل'; $('onair').classList.add('bad'); }      // seen without opening anything
  if (warn && reachWas && reachWas !== r.level) say(word, false, 6000);
  reachWas = r.level;
}

/* ---------- the money: what a coin is worth and the host's part of it, kept on this phone ---------- */
const money = { rate: 38, price: 1.32, ...store.get('money') };
const dollars = n => '$' + (n >= 1000 ? num(n) : n.toFixed(n > 0 && n < 100 ? 2 : 0));
for (const id of ['rate', 'price']) {
  $(id).value = money[id];
  $(id).addEventListener('input', () => { const v = +$(id).value; if (v > 0 && v <= 100) { money[id] = v; store.set('money', money); paint(); } });
}
let zeroAt = 0;
$('earnedZero').addEventListener('click', () => {
  const b = $('earnedZero');
  if (Date.now() > zeroAt) { zeroAt = Date.now() + 3000; b.textContent = 'اضغط مرة ثانية للتأكيد'; setTimeout(() => { b.textContent = 'ابدأ العد من الصفر'; }, 3000); return; }
  zeroAt = 0; b.textContent = 'ابدأ العد من الصفر'; press(b, { do: 'earned' });
});

/* ---------- the rest of what the game lets this phone change ---------- */
const LEVELS = [['fx', 'الطائرات واللعبة'], ['song', 'الأغنية'], ['talk', 'المعلّق']], levels = {}, HORSE_LEVELS = { fx: 'فقاعة الهدية', song: 'الأغاني' };
const mic = () => { const m = el('i', { className: 'mic' }); m.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.500a3.700 3.700 0 0 0-3.700 3.700v5.400a3.700 3.700 0 0 0 7.400 0V6.200A3.700 3.700 0 0 0 12 2.500z"/><path d="M5.300 11.500a6.700 6.700 0 0 0 13.400 0M12 18.200v3.300M8.500 21.500h7"/></svg>'; return m; };
const gem = g => { const sign = () => el('i', { className: 'gem', textContent: g?.icon ?? '🎁' }); if (!g?.img) return sign(); const im = el('img', { className: 'gem', src: g.img, alt: '' }); im.addEventListener('error', () => im.replaceWith(sign())); return im; };
const gifts = () => [...GIFTS, ...(setup?.seen ?? []).map(([id, ar]) => ({ id, ar, name: ar }))];
for (const [key, name] of LEVELS) {
  const bar = el('input', { type: 'range', min: 0, max: 100, step: 5 }), n = el('b'), mute = el('button', { type: 'button', className: 'mute', textContent: 'كتم' }), word = document.createTextNode(name);
  bar.setAttribute('aria-label', 'مستوى صوت ' + name);
  const show = v => { n.textContent = v; bar.style.setProperty('--at', v + '%'); };
  const set = to => { levels[key].till = Date.now() + 2500; bar.value = to; show(to); return { do: 'set', what: 'mix', key, to }; };
  levels[key] = { till: 0, name(to) { if (word.nodeValue !== to) { word.nodeValue = to; bar.setAttribute('aria-label', 'مستوى صوت ' + to); } }, paint(v) { if (Date.now() < this.till) return; bar.value = v; show(v); pressed(mute, v === 0); if (v > 0) store.set('loud.' + key, v); } };
  bar.addEventListener('input', () => { levels[key].till = Date.now() + 2500; show(+bar.value); });      // while a finger is on it, the game's word waits
  bar.addEventListener('change', () => order(set(+bar.value)));
  mute.addEventListener('click', () => press(mute, set(isPressed(mute) ? store.get('loud.' + key) || 50 : 0)));
  $('levels').append(el('div', { className: 'level' }, el('p', {}, word, n, mute), bar));
}
$('levels').append(el('p', { className: 'small', textContent: 'صوت المعلّق يُسمع في التجربة فقط.' }));
for (const id of ['engine', 'songs', 'icons']) $(id).addEventListener('click', () => press($(id), { do: 'set', what: id, to: !isPressed($(id)) }));
for (const id of ['comment', 'likesPerPoint', 'coin']) $(id).addEventListener('change', () => { if ($(id).value !== '') order({ do: 'set', what: id, to: +$(id).value }); $(id).blur(); });
$('launch').addEventListener('change', () => order({ do: 'set', what: 'launch', to: $('launch').value }));

/** A box where a country is found by typing a part of its name. */
function finder(input, box, choose, also = []) {
  $(input).addEventListener('input', () => {
    const t = normalize($(input).value.trim());
    $(box).replaceChildren(...(t ? [...also, ...COUNTRIES].filter(c => c.words.some(w => normalize(w).includes(t))).slice(0, 6) : []).map(c => {
      const b = el('button', { type: 'button' }, ...(c.id === 'common' ? [] : [flag(c)]), c.name);
      b.dataset.own = 1;
      b.addEventListener('click', () => { $(input).value = ''; $(box).replaceChildren(); choose(c.id); paint(); });
      return b;
    }));
  });
}
/** The country support goes to: one of the race, or any other, shown beside them from then on. */
function aim(id) { if (!state?.row.some(r => r[0] === id) && !extra.includes(id)) extra.push(id); target = id; }
const COMMON = { id: 'common', name: 'باقي الدول (موسيقى واحدة)', words: ['باقي', 'موسيقى', 'common'] };
let anthems = {}, song = '', sending = false, gifted = '';
fetch('assets/songs.json').then(r => r.json()).then(j => { anthems = j; paint(); }).catch(() => {});
finder('songSeek', 'songFound', id => { song = id; }, [COMMON]);
finder('giftSeek', 'giftFound', id => { gifted = id; });

// The support to be sent with a sentence of the host's, and how much. `n`: the supporter's real gift it was filled from, moved as it stands.
const mine = { words: '', many: 1, ...store.get('gift'), n: 0 };
const keepMine = () => store.set('gift', mine), real = () => mine.n ? latest.find(l => l[0] === mine.n) : null, giver = nameKey;
const byHand = () => { mine.n = 0; keepMine(); paint(); };
function paintSetup(u) {
  const s = state;
  pressed($('engine'), u.engine); pressed($('songs'), u.songsOn); pressed($('icons'), u.icons);
  for (const [key, name] of LEVELS) { levels[key].name(horses() ? HORSE_LEVELS[key] ?? name : name); levels[key].paint(u.mix[key]); }
  for (const [id, v] of [['launch', u.launch], ['comment', u.comment], ['likesPerPoint', u.likesPerPoint], ['coin', s.coin]]) if (document.activeElement !== $(id) && +$(id).value !== v) $(id).value = v;

  // the comments, the newest first
  part('talk', talk.at(-1)?.[0] ?? 0, () => $('talk').replaceChildren(...(talk.length ? talk.toReversed().map(([, name, text]) => el('li', {}, el('bdi', { textContent: name || 'مشاهد' }), el('bdi', { textContent: text }))) : [el('li', { className: 'none', textContent: 'تظهر التعليقات هنا أول ما تصل من البث.' })])));

  // songs
  const own = Object.entries(u.own), called = id => (id === 'common' ? COMMON : of(id))?.name ?? id;
  part('mineSongs', own, () => $('mineSongs').replaceChildren(...own.map(([id, name]) => {
    const change = el('button', { type: 'button', className: 'mute', textContent: 'تعديل' });
    change.dataset.own = 1; change.addEventListener('click', () => { song = id; paint(); $('songBox').scrollIntoView({ block: 'nearest' }); });
    return el('li', {}, ...(of(id) ? [flag(of(id))] : []), el('span', {}, called(id), el('small', { textContent: ' · ' + name })), change);
  })));
  $('songBox').hidden = !song;
  part('songOf', [song, u.own[song], !!anthems[song]], () => song && $('songOf').replaceChildren(...(of(song) ? [flag(of(song))] : []), el('p', {}, called(song), el('small', { textContent: u.own[song] ? 'أغنيتك: ' + u.own[song] : song === 'common' ? 'موسيقى السباق' : anthems[song] ? 'النشيد الوطني' : 'موسيقى السباق، ما لها أغنية' }))));
  $('songDrop').hidden = !u.own[song];
  $('songPick').classList.toggle('off', sending || !answering()); $('songFile').disabled = sending || !answering();
  if (!sending) $('songPickText').textContent = u.own[song] ? 'اختر ملفًا بدل أغنيتك' : 'اختر ملف الأغنية';

  // the countries' gifts
  const all = gifts(), giftOf = id => all.find(g => g.id === u.gifts[id]), having = COUNTRIES.filter(c => u.gifts[c.id]);
  part('giftList', [u.gifts, all.length], () => $('giftList').replaceChildren(...having.map(c => {
    const g = giftOf(c.id), b = el('button', { type: 'button' }, flag(c), el('span', { textContent: c.name }), g?.ar || g?.name || '', gem(g));
    b.dataset.own = 1; b.addEventListener('click', () => { gifted = c.id; paint(); $('giftBox').scrollIntoView({ block: 'center' }); });
    return el('li', {}, b);
  })));
  $('giftBox').hidden = !gifted;
  part('giftOf', [gifted, u.gifts, all.length], () => {
    if (!gifted) return;
    $('giftOf').replaceChildren(flag(of(gifted)), el('p', { textContent: of(gifted).name }), gem(giftOf(gifted)));
    $('giftPick').replaceChildren(el('option', { value: '', textContent: 'بدون هدية' }), ...all.map(g => { const at = COUNTRIES.find(c => u.gifts[c.id] === g.id); return el('option', { value: g.id, textContent: (g.ar || g.name) + (at && at.id !== gifted ? ` (${at.name})` : '') }); }));
    $('giftPick').value = u.gifts[gifted] ?? '';
  });

  // the gift to be sent by name
  const r = real(), many = r ? r[5] : mine.many;
  const who = r ? '' : said(mine.words), untrue = who && !((paid.get(giver(who)) ?? 0) >= many);
  if (mine.n && !r) mine.n = 0;
  $('lately').hidden = !latest.length;
  part('given', [latest, mine.n], () => { const was = $('given').scrollLeft; $('given').replaceChildren(...latest.map(([n, name, face, gift, pic, count, , id]) => {
    const letter = () => el('span', { className: 'who', textContent: [...name][0] ?? '؟' }), im = face ? el('img', { className: 'who', src: face, alt: '', referrerPolicy: 'no-referrer' }) : letter();
    if (face) im.addEventListener('error', () => im.replaceWith(letter()));
    const b = el('button', { type: 'button' }, im, el('bdi', { textContent: name || 'مشاهد' }), el('small', {}, gem({ img: pic }), el('b', { dir: 'ltr', textContent: '×' + num(count) }), ...(of(id) ? [flag(of(id))] : [])));
    b.dataset.own = 1; b.title = gift; pressed(b, n === mine.n);
    b.addEventListener('click', () => { mine.n = n === mine.n ? 0 : n; if (target === id) target = ''; keepMine(); paint(); });
    return b;
  })); $('given').scrollLeft = was; });
  $('hostWho').hidden = !!r;                  // a real gift is what it is: only its country is chosen
  $('hostMuch').hidden = !!r;
  for (const b of $('hostMany').children) pressed(b, +b.value === mine.many);
  if (document.activeElement !== $('hostCount') && +$('hostCount').value !== mine.many) $('hostCount').value = mine.many;
  $('hostWorth').textContent = mine.many >= 1 ? `= ${num(mine.many * s.coin)} نقطة` : '';
  const to = of(target);
  part('hostShow', [r?.[1], mine.words, target], () => $('hostShow').replaceChildren(...(to ? [flag(to)] : []), ...(r ? [el('bdi', { textContent: r[1] })] : [mic()]), el('span', { dir: 'auto', textContent: !r && mine.words || 'دعم ' + (to ? to.name : '…') })));      // as the stream shows it, among the others
  $('hostNote').textContent = r ? 'هذا دعمه الحقيقي: ينتقل بنقاطه من الدولة الغلط إلى الدولة التي تختارها.'
    : untrue ? `«${who}» ما دعم بهذا العدد في هذا البث، فلا تكتب أنه دعم. غيّر الجملة.` : 'علامة المايك تبيّن أن الجملة منك. تنحسب النقاط للدولة التي تختارها، ولا تدخل في حساب فلوسك.';
  $('hostNote').classList.toggle('warn', !!untrue);
  const same = r && r[7] === target;
  $('hostGive').disabled = !answering() || !to || !(many >= 1) || same || !!untrue;
  $('hostGive').textContent = !to ? 'اختر الدولة' : same ? 'دعمه في هذه الدولة أصلًا' : r ? `انقل دعمه إلى ${to.name}` : `أرسل${many > 1 ? ' \u2066×' + num(many) + '\u2069' : ''} إلى ${to.name}`;
}
$('hostMany').append(...[1, 5, 10, 50, 100].map(n => { const b = el('button', { type: 'button', value: n, textContent: '×' + n }); b.dataset.own = 1; b.addEventListener('click', () => { mine.many = n; $('hostCount').value = n; byHand(); }); return b; }));
$('hostCount').addEventListener('input', () => { mine.many = Math.min(100000, Math.max(0, Math.round(+$('hostCount').value) || 0)); byHand(); });
$('hostText').value = mine.words; $('hostText').addEventListener('input', () => { mine.words = $('hostText').value.trim(); byHand(); });
finder('hostSeek', 'hostFound', aim);
$('hostGive').addEventListener('click', () => {
  const b = $('hostGive'), r = real();
  if (!of(target) || b.classList.contains('busy')) return;
  if (r) return press(b, { do: 'move', n: r[0], country: target }).then(ok => { if (ok) byHand(); });
  press(b, { do: 'support', as: 'name', text: mine.words, country: target, coins: mine.many });
});
$('giftPick').addEventListener('change', () => order({ do: 'gift', country: gifted, gift: $('giftPick').value || null }).then(ok => { if (!ok) { drawn.giftOf = ''; paint(); } }));
let dropAt = 0;
$('songDrop').addEventListener('click', () => {
  const b = $('songDrop'), rest = 'احذف أغنيتي لهذه الدولة';
  if (Date.now() > dropAt) { dropAt = Date.now() + 3000; b.textContent = 'اضغط مرة ثانية للحذف'; setTimeout(() => { b.textContent = rest; }, 3000); return; }
  dropAt = 0; b.textContent = rest; press(b, { do: 'songDrop', country: song });
});

/* ---------- what only the race of horses has: what things are worth, its songs one after the other, the countries of its lanes ---------- */
const WORTH = [['hLikes', 'likesPerPoint'], ['hComments', 'commentsPerPoint'], ['hCoin', 'coin'], ['hLap', 'lap']];
let laneOut = '', sureSong = 0, sureSongAt = 0;
function paintHorses(u, s) {
  const lap = s.lap ?? 100, worth = { likesPerPoint: u.likesPerPoint, commentsPerPoint: u.commentsPerPoint ?? 1, coin: s.coin, lap };
  for (const [id, what] of WORTH) if (document.activeElement !== $(id) && +$(id).value !== worth[what]) $(id).value = worth[what];
  $('hSum').textContent = `الجولة الواحدة = ${num(Math.ceil(lap / s.coin))} عملة` + (worth.commentsPerPoint ? `، أو ${num(lap * worth.commentsPerPoint)} تعليق` : '') + (worth.likesPerPoint ? `، أو ${num(lap * worth.likesPerPoint)} لايك` : '') + '. اكتب 0 عند اللايكات أو التعليقات إذا ما تبيها تنحسب.';

  $('hHeard').textContent = u.heard ? 'الصوت شغّال في جهاز البث. لو ما تسمعه: ارفع صوت الجهاز وشيل الصامت.' : 'الصوت ينتظر لمسة وحدة على شاشة السباق في جهاز البث.';
  $('hHeard').classList.toggle('warn', !u.heard);

  // the songs: in the order they are played, the one that is on marked
  const songs = u.songs ?? [], on = !!u.songsOn && s.sound;
  pressed($('hSongsOn'), u.songsOn);
  $('hSongsNote').textContent = !s.sound && songs.length ? 'الصوت مقفول. شغّله من «الصوت».' : u.songStuck ? 'الأغاني تنتظر لمسة وحدة على شاشة السباق في جهاز البث.' : 'تشتغل بالترتيب وتنعاد من الأولى. لو حطيت أغنية وحدة تنعاد لحالها.';
  $('hSongsNote').classList.toggle('warn', !s.sound && songs.length > 0 || !!u.songStuck);
  if (Date.now() > sureSongAt) sureSong = 0;
  part('hSongList', [songs, u.songNow, on, sureSong], () => $('hSongList').replaceChildren(...(songs.length ? songs.map(([id, name], i) => {
    const play = el('button', { type: 'button', className: 'mute', textContent: on && id === u.songNow ? 'تشتغل' : 'شغّل' }), drop = el('button', { type: 'button', className: 'mute', textContent: sureSong === id ? 'تأكيد؟' : 'حذف' });
    pressed(drop, sureSong === id);
    play.addEventListener('click', () => press(play, { do: 'songPlay', song: id }));
    drop.addEventListener('click', () => {
      if (sureSong !== id) { sureSong = id; sureSongAt = Date.now() + 3000; paint(); setTimeout(paint, 3100); return; }      // a song is long to send again: taking one away takes two presses
      sureSong = 0; press(drop, { do: 'songDrop', song: id });
    });
    return el('li', { className: on && id === u.songNow ? 'on' : '' }, el('i', { textContent: i + 1 }), el('span', { dir: 'auto', textContent: name }), play, drop);
  }) : [el('li', { className: 'none', textContent: 'ما فيه أغاني. أضف أول أغنية.' })])));
  $('hSongPick').classList.toggle('off', sending || !answering()); $('hSongFile').disabled = sending || !answering();
  if (!sending) $('hSongPickText').textContent = songs.length ? 'أضف أغنية ثانية' : 'أضف أغنية';

  // the countries of the lanes: one is pressed, and the one that comes in its place is found by typing
  const ids = s.row.map(r => r[0]);
  if (!ids.includes(laneOut)) laneOut = '';
  part('lanePicks', [ids, laneOut], () => $('lanePicks').replaceChildren(...ids.map(id => {
    const c = of(id); if (!c) return '';
    const b = el('button', { type: 'button' }, flag(c), el('span', { textContent: c.name }));
    b.dataset.own = 1; pressed(b, id === laneOut);
    b.addEventListener('click', () => { laneOut = id === laneOut ? '' : id; paint(); if (laneOut) $('laneBox').scrollIntoView({ block: 'nearest' }); });
    return b;
  })));
  $('laneBox').hidden = !laneOut;
  part('laneOf', laneOut, () => laneOut && $('laneOf').replaceChildren(flag(of(laneOut)), el('p', {}, `تطلع ${of(laneOut).name}`, el('small', { textContent: 'اكتب تحت اسم الدولة اللي تدخل مكانها' }))));
}
for (const [id, what] of WORTH) $(id).addEventListener('change', () => { if ($(id).value !== '') order({ do: 'set', what, to: +$(id).value }); $(id).blur(); });
let hZeroAt = 0;
$('hZero').addEventListener('click', () => {
  const b = $('hZero'), word = 'صفّر النقاط والانتصارات';
  if (Date.now() > hZeroAt) { hZeroAt = Date.now() + 3000; b.textContent = 'اضغط مرة ثانية للتأكيد'; setTimeout(() => { b.textContent = word; }, 3000); return; }
  hZeroAt = 0; b.textContent = word; press(b, { do: 'zero' });
});
$('hPop').addEventListener('click', () => press($('hPop'), { do: 'pop' }));
$('hSongsOn').addEventListener('click', () => press($('hSongsOn'), { do: 'set', what: 'songsOn', to: !isPressed($('hSongsOn')) }));
finder('laneSeek', 'laneFound', id => {
  const out = laneOut;
  if (!out) return;
  if (state?.row.some(r => r[0] === id)) return say('✗ هذه الدولة في السباق');
  order({ do: 'lane', country: out, to: id }).then(ok => { if (ok && laneOut === out) laneOut = ''; paint(); });
});
$('hSongFile').addEventListener('change', async () => {
  const file = $('hSongFile').files[0]; $('hSongFile').value = '';
  if (!file || sending) return;
  if (file.size > PIECE * HMOST) return say('✗ الملف كبير (أكثر من 50 ميجا). اختر ملف صوت أصغر مثل MP3', false, 6000);
  if (file.size > PIECE * MOST && !(setup?.v >= 4)) return say('✗ صفحة السباق في جهاز البث قديمة على هذا الحجم. سكّرها وافتحها من جديد، ثم أضف الأغنية', false, 8000);
  sending = true; $('hSongBar').hidden = false;
  const tell = k => { $('hSongBar').firstElementChild.style.width = k * 100 + '%'; $('hSongPickText').textContent = `جاري الإرسال ${Math.round(k * 100)}%`; };
  tell(0); paint();
  try {
    const id = await post(file, tell), r = await carry({ do: 'song', file: id, name: file.name, type: file.type });
    if (!r.ok) throw new Error(r.why);
    say('وصل الملف. جاري الحفظ في جهاز البث…', true, 8000);
  } catch (e) { say('✗ ' + (e?.message || 'لم يصل الملف'), false, 6000); }
  sending = false; $('hSongBar').hidden = true; paint();
});

/* ---------- a song goes from this phone to the other in pieces, each answered; four on the way at a time ---------- */
const PIECE = 36000, MOST = 400, HMOST = 1400;      // a file goes in pieces: about 14 MB for the aircraft game's songs, about 50 MB for the songs of the race of horses
async function post(file, tell) {
  const bytes = new Uint8Array(await file.arrayBuffer()), n = Math.ceil(bytes.length / PIECE), id = Math.random().toString(36).slice(2, 12);
  let next = 0, done = 0, why = '';
  const text = i => { let t = ''; for (const b of bytes.subarray(i * PIECE, (i + 1) * PIECE)) t += String.fromCharCode(b); return btoa(t); };
  const carrier = async () => {
    while (next < n && !why) {
      const i = next++, data = text(i);
      let r = null;
      for (let k = 0; k < 5 && !r?.ok && !why; k++) { r = await carry({ do: 'part', file: id, n, i, data }, i + k); if (!r.ok && k < 4) await new Promise(f => setTimeout(f, 400 * (k + 1))); }      // each new try goes by another road
      if (!r?.ok) why ||= r?.why || 'انقطع الإرسال'; else tell(++done / n);
    }
  };
  await Promise.all([carrier(), carrier(), carrier(), carrier()]);
  if (why) throw new Error(why);
  return id;
}
$('songFile').addEventListener('change', async () => {
  const file = $('songFile').files[0], country = song; $('songFile').value = '';
  if (!file || !country || sending) return;
  if (file.size > PIECE * MOST) return say('✗ الملف كبير (أكثر من 14 ميجا). أضفه من جوال البث نفسه', false, 6000);
  sending = true; $('songBar').hidden = false;
  const tell = k => { $('songBar').firstElementChild.style.width = k * 100 + '%'; $('songPickText').textContent = `جاري الإرسال ${Math.round(k * 100)}%`; };
  tell(0); paint();
  try {
    const id = await post(file, tell), r = await carry({ do: 'song', country, file: id, name: file.name, type: file.type, from: +$('songFrom').value || 0 });
    if (!r.ok) throw new Error(r.why);
    say('وصل الملف. جاري الحفظ في جوال البث…', true, 8000);
  } catch (e) { say('✗ ' + (e?.message || 'لم يصل الملف'), false, 6000); }
  sending = false; $('songBar').hidden = true; paint();
});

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
finder('seek', 'found', aim);
// The squares: each opens its own page under the title bar. Back is the arrow there, or the phone's own way back.
let opened = '';
function open(id) {
  if (id === opened) return;
  const was = opened; opened = id;
  for (const p of $('pages').children) p.hidden = p.id !== id;
  document.querySelector('main').inert = !!id; $('back').hidden = !id;
  $('title').textContent = id ? $(id).getAttribute('aria-label') : 'لوحة التحكم';
  if (id === 'foldAir') {                            // what this page keeps; or, on a device the game itself runs on, what the game keeps there
    const a = account(), own = k => { try { return JSON.parse(localStorage.getItem('f35race.' + k)) ?? ''; } catch { return ''; } };
    $('acUser').value = a.user || setup?.acct?.user || own('user'); $('acKey').value = a.key || own('key');
  }
  if (id) $(id).scrollTop = 0; (id ? $('back') : document.querySelector(`[data-open=${was}]`))?.focus({ preventScroll: true });
}
const go = id => { open(id); history.pushState({ page: opened }, ''); };
for (const b of document.querySelectorAll('[data-open]')) b.addEventListener('click', () => go(b.dataset.open));
$('back').addEventListener('click', () => { if (history.state?.page) history.back(); setTimeout(open, 60, ''); });
addEventListener('popstate', e => open(e.state?.page ?? ''));
if (history.state?.page) history.replaceState(null, '');      // opened again, it begins at the first page
/** The other game: its own line by the same code, and nothing of the first game's left on the page. */
function play(game) {
  if (game === playing || !['f35', 'horses'].includes(game)) return;
  playing = game; store.set('game', game); store.set('gameAt', Date.now());      // connect.js tells the laptop, which shows the game chosen last
  target = ''; extra = []; openKey = ''; mine.n = 0; song = gifted = ''; sureAt = 0;
  for (const k in drawn) delete drawn[k];
  for (const f of waiting.values()) f(false, 'تغيّرت اللعبة');
  open('');
  if (code) join(code); else { address(); paint(); }
}
for (const b of $('games').children) b.addEventListener('click', () => play(b.dataset.game));
$('pairForm').addEventListener('submit', e => {
  e.preventDefault();
  const next = tidy($('code').value);
  if (!next) { $('pairNote').textContent = 'الكود عشرة حروف وأرقام، كما يظهر في إعدادات اللعبة.'; return; }
  $('pairNote').textContent = ''; $('code').value = '';
  join(next);
});
$('change').addEventListener('click', () => { link?.close(); clearInterval(hello); link = null; code = ''; state = setup = null; store.set('code', ''); address(); paint(); $('code').focus(); });
async function handOut(b, by) {
  const name = b.dataset.name ??= b.textContent, text = gameLink(by);
  try { await navigator.clipboard.writeText(text); b.textContent = '✓ انتسخ الرابط. افتحه في جهاز البث'; setTimeout(() => { b.textContent = name; }, 3500); }
  catch {                                            // a browser that will not copy: the link is shown under the button, to be copied by hand
    let box = b.nextElementSibling; if (!box?.classList.contains('linkText')) { box = Object.assign(document.createElement('textarea'), { className: 'linkText', dir: 'ltr', readOnly: true, rows: 3 }); b.after(box); }
    box.value = text; box.select();
  }
}
$('hMake').addEventListener('click', () => { join(newCode()); handOut($('hLink')); });      // no code yet: this page makes one, and the game takes it from its link
for (const id of ['hLink', 'hLink2']) $(id).addEventListener('click', () => handOut($(id)));
addEventListener('online', () => link?.wake());
/* ---------- a phone that slept (the race of horses) ---------- */
// The host's hand is on this page through a whole stream: while it drives the race of horses, its screen is asked to stay on.
// And a phone that slept all the same can come back holding lines that are dead and do not know it: back in sight after a while,
// or after its clock stood still, every line is opened anew, so that it is linked again in a second or two.
let lock = null, asking = false, left = 0, ticked = Date.now(), anewAt = 0;
function awake() {
  if (!horses() || !link) { if (lock && !lock.released) lock.release().catch(() => {}); return; }
  if (document.hidden || asking || lock && !lock.released || !navigator.wakeLock) return;
  asking = true;
  navigator.wakeLock.request('screen').then(l => { lock = l; }, () => {}).then(() => { asking = false; if (!horses() || !link) awake(); });
}
function anew() {
  if (!link || Date.now() - anewAt < 3000) return; anewAt = Date.now();
  for (const w of link.wires) { const old = w.ws; w.ws = null; w.up = false; w.tries = 0; try { old?.close(); } catch { /* gone already */ } w.open(); }
  link.count();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { left = Date.now(); return; }
  if (link) { if (horses() && left && Date.now() - left > 8000) anew(); else link.wake(); greet(); }
  awake();
});
setInterval(() => { const now = Date.now(), gap = now - ticked; ticked = now; if (gap > 10000 && horses() && !document.hidden) { anew(); greet(); } awake(); }, 2000);
for (const t of ['pointerup', 'keydown']) addEventListener(t, awake);      // the first request has to come from a touch
setInterval(paint, 1000);

// the link the game gives carries the code after the #: it is taken from the address at once, and kept on this phone
const noted = /^#s=(f35|horses)(?:-(.*))?$/.exec(location.hash), given = noted ? '' : tidy(location.hash.slice(1)), asked = new URLSearchParams(location.search), g = asked.get('g');
if ((g === 'f35' || g === 'horses') && g !== playing) { playing = g; store.set('game', g); store.set('gameAt', Date.now()); }      // the link a game gives says which game it is
else if (g === null && noted && store.get('game') === null && noted[1] !== playing) { playing = noted[1]; store.set('game', playing); }      // this phone has kept nothing: the page's own note serves (and a laptop is not told to change its picture)
const first = given || tidy(store.get('code')) || tidy(noted?.[2]);
if (first) join(first); else { address(); paint(); }
// a link opened in the tab that already shows this page changes only what follows the #: the page is opened anew, and takes it
addEventListener('hashchange', () => { const h = location.hash; if (!/^#s=/.test(h) && tidy(h.slice(1)) && tidy(h.slice(1)) !== code) location.reload(); });
keepFresh();      // left open for days, it still takes up what is changed on the site
