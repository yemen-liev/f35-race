// The host's second phone. It shows the race on the broadcasting phone and sends it orders through remote.js;
// the game answers every order, and a button is done only when that answer has come. See "the host's second phone" in game.js.
import { Link, relays, tidy, grouped } from './remote.js';
import { COUNTRIES, GIFTS, giftLine, normalize } from './rules.js';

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
let setup = null, latest = [], paid = new Map(), talk = [];         // what else the game lets this phone change, and the latest comments
const waiting = new Map();                         // orders the game has not answered yet
const answering = () => Date.now() - heardAt < 5000;

/* ---------- the link ---------- */
function join(next) {
  link?.close(); clearInterval(hello);
  code = next; state = setup = null; talk = []; latest = []; heardAt = up = 0;
  store.set('code', code);
  link = new Link({ code, role: 'control', brokers: relays(location), hear, tell: n => { up = n; if (n) greet(); paint(); } });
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
  $('pair').hidden = paired; $('board').hidden = !paired;
  $('link').textContent = !paired ? 'غير مربوط' : on ? 'متصل باللعبة' : up ? 'اللعبة لا تجيب' : 'جاري الاتصال…';
  $('link').className = paired && on ? 'ok' : paired ? 'bad' : '';
  if (!paired) return;
  $('mine').textContent = grouped(code);
  $('alert').hidden = on;
  $('alert').textContent = up ? 'اللعبة لا تجيب. تأكد أن اللعبة مفتوحة في جوال البث، وأن «التحكم من جوال ثاني» مشغّل في إعداداتها بنفس الكود.' : 'هذا الجوال لم يتصل بخط التحكم بعد. تأكد من الإنترنت.';
  const lock = () => { for (const b of document.querySelectorAll('#board button:not(#change)')) if (!b.dataset.own) b.disabled = !on; };      // nothing can be pressed that would not arrive
  $('raceCard').hidden = $('live').hidden = $('pulse').hidden = !state;        // until the game has spoken there is nothing to show
  for (const e of document.querySelectorAll('.more')) e.hidden = !setup;      // a game of an earlier version does not know these
  if (!state) return lock();
  const s = state, ids = s.row.map(r => r[0]);

  $('phase').textContent = PHASE[s.phase] ?? '';
  $('clock').textContent = clock(s);
  const stop = !['lobby', 'wait'].includes(s.phase), sure = stop && Date.now() < sureAt;
  $('go').textContent = !stop ? (s.phase === 'wait' ? 'انطلق الآن' : 'ابدأ السباق') : sure ? 'اضغط مرة ثانية للإيقاف' : 'أوقف السباق';
  $('go').classList.toggle('stop', stop); $('go').classList.toggle('sure', stop && !sure);
  const cut = ['ended', 'failed', 'retrying'].includes(s.air);
  $('onair').textContent = cut && s.airNote ? s.airNote : s.live ? 'اللعبة متصلة ببث تيك توك' : 'اللعبة غير متصلة ببث: ما تفعله هنا تجربة';
  $('onair').classList.toggle('bad', cut);

  const rows = racing() ? s.row : s.row.slice().sort((a, b) => b[2] - a[2]), first = rows.find(r => of(r[0]));
  part('rowsSay', [first, racing()], () => $('rowsSay').replaceChildren(...(first ? [flag(of(first[0])), el('span', { textContent: of(first[0]).name }), el('b', { textContent: num(racing() ? first[1] : first[2]) })] : [])));      // a closed fold still says who leads
  part('rows', [s.row, racing()], () => {
    $('rows').classList.toggle('on', racing());
    $('rows').replaceChildren(...rows.map(([id, points, bank], i) => {
      const c = of(id); if (!c) return '';
      const waits = !racing() && bank > 0;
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
  part('giveSay', target, () => $('giveSay').replaceChildren(...(of(target) ? [flag(of(target)), el('span', { textContent: of(target).name })] : [])));

  $('heldCount').textContent = s.held.length ? num(s.held.length + s.more) : '';
  $('heldNone').hidden = s.held.length > 0;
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

  $('keysSay').textContent = [LONG.find(l => l[0] === s.raceSeconds)?.[1], s.autoNext ? 'تلقائي' : ''].filter(Boolean).join(' · ');
  $('soundSay').textContent = s.sound ? 'شغّال' : 'مطفأ';
  pressed($('sound'), s.sound);
  pressed($('autoNext'), s.autoNext);
  for (const b of $('long').querySelectorAll('button')) pressed(b, +b.value === s.raceSeconds);
  $('viewers').textContent = Number.isFinite(s.viewers) ? num(s.viewers) : '—';
  $('coinsIn').textContent = num(s.coins ?? 0);
  $('share').textContent = $('moneyNow').textContent = $('moneySay').textContent = dollars((s.coins ?? 0) * money.price / 100 * money.rate / 100);
  $('moneyOf').textContent = `نصيبك التقريبي من ${num(s.coins ?? 0)} عملة`;
  if (setup) paintSetup(setup);
  lock();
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
const LEVELS = [['fx', 'الطائرات واللعبة'], ['song', 'الأغنية'], ['talk', 'المعلّق']], levels = {};
const gem = g => { const sign = () => el('i', { className: 'gem', textContent: g?.icon ?? '🎁' }); if (!g?.img) return sign(); const im = el('img', { className: 'gem', src: g.img, alt: '' }); im.addEventListener('error', () => im.replaceWith(sign())); return im; };
const gifts = () => [...GIFTS, ...(setup?.seen ?? []).map(([id, ar]) => ({ id, ar, name: ar }))];
for (const [key, name] of LEVELS) {
  const bar = el('input', { type: 'range', min: 0, max: 100, step: 5 }), n = el('b'), mute = el('button', { type: 'button', className: 'mute', textContent: 'كتم' });
  bar.setAttribute('aria-label', 'مستوى صوت ' + name);
  const show = v => { n.textContent = v; bar.style.setProperty('--at', v + '%'); };
  const set = to => { levels[key].till = Date.now() + 2500; bar.value = to; show(to); return { do: 'set', what: 'mix', key, to }; };
  levels[key] = { till: 0, paint(v) { if (Date.now() < this.till) return; bar.value = v; show(v); pressed(mute, v === 0); if (v > 0) store.set('loud.' + key, v); } };
  bar.addEventListener('input', () => { levels[key].till = Date.now() + 2500; show(+bar.value); });      // while a finger is on it, the game's word waits
  bar.addEventListener('change', () => order(set(+bar.value)));
  mute.addEventListener('click', () => press(mute, set(isPressed(mute) ? store.get('loud.' + key) || 50 : 0)));
  $('levels').append(el('div', { className: 'level' }, el('p', {}, name, n, mute), bar));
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
fetch('../assets/songs.json').then(r => r.json()).then(j => { anthems = j; paint(); }).catch(() => {});
finder('songSeek', 'songFound', id => { song = id; }, [COMMON]);
finder('giftSeek', 'giftFound', id => { gifted = id; });

// The gift to be sent by name: whose, the words under the name, and the gift. `n`: the supporter's real gift it was filled from, moved as it stands.
const mine = { name: '', text: 'المذيع', face: '', gift: GIFTS[0].id, many: 1, ...store.get('gift'), n: 0 };
const keepMine = () => store.set('gift', mine), real = () => mine.n ? latest.find(l => l[0] === mine.n) : null, giver = name => name.replace(/[\p{Cf}\s@]/gu, '').toLowerCase();
const byHand = () => { mine.n = 0; keepMine(); paint(); };
function paintSetup(u) {
  const s = state;
  pressed($('engine'), u.engine); pressed($('songs'), u.songsOn); pressed($('icons'), u.icons);
  for (const [key] of LEVELS) levels[key].paint(u.mix[key]);
  for (const [id, v] of [['launch', u.launch], ['comment', u.comment], ['likesPerPoint', u.likesPerPoint], ['coin', s.coin]]) if (document.activeElement !== $(id) && +$(id).value !== v) $(id).value = v;

  // the comments, the newest first
  $('talkSay').textContent = talk.length ? `${talk.at(-1)[1]}: ${talk.at(-1)[2]}` : 'لا يوجد';
  part('talk', talk.at(-1)?.[0] ?? 0, () => $('talk').replaceChildren(...(talk.length ? talk.toReversed().map(([, name, text]) => el('li', {}, el('bdi', { textContent: name || 'مشاهد' }), el('bdi', { textContent: text }))) : [el('li', { className: 'none', textContent: 'تظهر التعليقات هنا أول ما تصل من البث.' })])));

  // songs
  const own = Object.entries(u.own), called = id => (id === 'common' ? COMMON : of(id))?.name ?? id;
  $('songsSay').textContent = !u.songsOn ? 'مطفأة' : own.length ? `${num(own.length)} من عندك` : 'الأناشيد';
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
  $('giftsSay').textContent = `${num(having.length)} دولة`;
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
  const r = real(), g = r ? { id: '', ar: r[3], img: r[4] } : all.find(x => x.id === mine.gift) ?? all[0], many = r ? r[5] : mine.many, face = r ? r[2] : mine.face;
  const line = r ? { name: r[1], says: 'دعم', real: true } : giftLine(mine.name, mine.text, many, paid.get(giver(mine.name)) ?? 0);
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
  part('hostGifts', [all.length, r ? '' : mine.gift], () => {
    const was = $('hostGifts').scrollTop;
    $('hostGifts').replaceChildren(...all.map(g => { const b = el('button', { type: 'button' }, gem(g), el('span', { textContent: g.ar || g.name })); b.dataset.own = 1; pressed(b, !r && g.id === mine.gift); b.addEventListener('click', () => { mine.gift = g.id; byHand(); }); return b; }));
    $('hostGifts').scrollTop = was;
  });
  for (const id of ['hostGifts', 'hostWho']) $(id).hidden = !!r;                  // a real gift is what it is: only its country is chosen
  $('hostCount').closest('.coins').hidden = !!r;
  for (const b of $('hostMany').children) pressed(b, +b.value === mine.many);
  if (document.activeElement !== $('hostCount') && +$('hostCount').value !== mine.many) $('hostCount').value = mine.many;
  $('hostWorth').textContent = mine.many >= 1 ? `= ${num(mine.many * s.coin)} نقطة` : '';
  $('faceNow').hidden = !mine.face; if (mine.face && $('faceNow').src !== mine.face) $('faceNow').src = mine.face;
  $('hostSay').replaceChildren(el('span', { textContent: line.name }));
  const to = of(target);
  part('hostShow', [line, face, g, many, target], () => $('hostShow').replaceChildren(...(face ? [el('img', { className: 'face', src: face, alt: '', referrerPolicy: 'no-referrer' })] : []),
    el('span', {}, el('bdi', { textContent: line.name }), el('small', {}, el('bdi', { textContent: line.says }), ...(to ? [flag(to), to.name] : ['…']))), gem(g), el('b', { dir: 'ltr', textContent: '×' + num(many) })));
  $('hostNote').textContent = r ? 'هذا دعمه الحقيقي: ينتقل بنقاطه من الدولة الغلط إلى الدولة التي تختارها.'
    : (line.real ? 'هذا الاسم دعم في هذا البث، فيظهر نصك كما كتبته. ' : line.says === mine.text || !mine.name ? '' : 'هذا الاسم لم يدعم بهذا العدد في هذا البث، فتظهر كلمة «المذيع». اكتب «عكس» أو «تصحيح» ليظهر نصك وحده. ')
    + 'تنحسب النقاط للدولة التي تختارها، ولا تدخل في حساب فلوسك.';
  const same = r && r[7] === target;
  $('hostGive').disabled = !answering() || !to || !(many >= 1) || same;
  $('hostGive').textContent = !to ? 'اختر الدولة' : same ? 'دعمه في هذه الدولة أصلًا' : r ? `انقل دعمه إلى ${to.name}` : `أرسل${many > 1 ? ' \u2066×' + num(many) + '\u2069' : ''} إلى ${to.name}`;
}
$('hostMany').append(...[1, 5, 10, 50, 100].map(n => { const b = el('button', { type: 'button', value: n, textContent: '×' + n }); b.dataset.own = 1; b.addEventListener('click', () => { mine.many = n; $('hostCount').value = n; byHand(); }); return b; }));
$('hostCount').addEventListener('input', () => { mine.many = Math.min(100000, Math.max(0, Math.round(+$('hostCount').value) || 0)); byHand(); });
for (const [id, k] of [['hostName', 'name'], ['hostText', 'text']]) { $(id).value = mine[k]; $(id).addEventListener('input', () => { mine[k] = $(id).value.trim(); byHand(); }); }
finder('hostSeek', 'hostFound', aim);
$('faceFile').addEventListener('change', async () => {
  const file = $('faceFile').files[0]; $('faceFile').value = '';
  if (!file) return;
  try {
    const im = new Image();
    im.src = await new Promise((done, fail) => { const r = new FileReader(); r.onload = () => done(r.result); r.onerror = fail; r.readAsDataURL(file); }); await im.decode();
    const side = Math.min(im.naturalWidth, im.naturalHeight), c = el('canvas', { width: 144, height: 144 });      // the middle of it, small enough to send
    c.getContext('2d').drawImage(im, (im.naturalWidth - side) / 2, (im.naturalHeight - side) / 2, side, side, 0, 0, 144, 144);
    mine.face = c.toDataURL('image/jpeg', .82); byHand();
  } catch { say('✗ تعذّر فتح هذه الصورة. جرّب صورة ثانية'); }
});
$('hostGive').addEventListener('click', () => {
  const b = $('hostGive'), r = real(), g = gifts().find(x => x.id === mine.gift) ?? gifts()[0];
  if (!of(target) || b.classList.contains('busy')) return;
  if (r) return press(b, { do: 'move', n: r[0], country: target }).then(ok => { if (ok) byHand(); });
  press(b, { do: 'support', as: 'name', name: mine.name, text: mine.text, face: mine.face, gift: g.id, country: target, coins: mine.many });
});
$('giftPick').addEventListener('change', () => order({ do: 'gift', country: gifted, gift: $('giftPick').value || null }).then(ok => { if (!ok) { drawn.giftOf = ''; paint(); } }));
let dropAt = 0;
$('songDrop').addEventListener('click', () => {
  const b = $('songDrop'), rest = 'احذف أغنيتي لهذه الدولة';
  if (Date.now() > dropAt) { dropAt = Date.now() + 3000; b.textContent = 'اضغط مرة ثانية للحذف'; setTimeout(() => { b.textContent = rest; }, 3000); return; }
  dropAt = 0; b.textContent = rest; press(b, { do: 'songDrop', country: song });
});

/* ---------- a song goes from this phone to the other in pieces, each answered; four on the way at a time ---------- */
const PIECE = 36000, MOST = 400;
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
// The folds: one open at a time, and the phone remembers which. Opening one brings it into view.
const folds = [...document.querySelectorAll('details.fold')], began = Date.now();
for (const d of folds) {
  if (d.id === store.get('fold')) d.open = true;
  d.addEventListener('toggle', () => {
    if (!d.open) { if (store.get('fold') === d.id) store.set('fold', ''); return; }
    for (const other of folds) if (other !== d) other.open = false;
    store.set('fold', d.id);
    if (Date.now() - began > 1000) d.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
}
$('pairForm').addEventListener('submit', e => {
  e.preventDefault();
  const next = tidy($('code').value);
  if (!next) { $('pairNote').textContent = 'الكود عشرة حروف وأرقام، كما يظهر في إعدادات اللعبة.'; return; }
  $('pairNote').textContent = ''; $('code').value = '';
  join(next);
});
$('change').addEventListener('click', () => { link?.close(); clearInterval(hello); link = null; code = ''; state = setup = null; store.set('code', ''); paint(); $('code').focus(); });
addEventListener('online', () => link?.wake());
document.addEventListener('visibilitychange', () => { if (!document.hidden && link) { link.wake(); greet(); } });
setInterval(paint, 1000);

// the link the game gives carries the code after the #: it is taken from the address at once, and kept on this phone
const given = tidy(location.hash.slice(1));
if (given) history.replaceState(null, '', location.pathname + location.search);
if (given || tidy(store.get('code'))) join(given || tidy(store.get('code'))); else paint();
