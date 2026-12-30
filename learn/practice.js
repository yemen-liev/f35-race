// The practice race the try-out controls: the game's own rules (rules.js) with made-up viewers, and the same answers the game gives the second phone.
import { COUNTRIES, DEFAULT_GIFTS, GIFTS, Race, DEFAULT_LINEUP, lineup } from './rules.js';

const index = id => COUNTRIES.findIndex(c => c.id === id);
const race = new Race(COUNTRIES, {}, () => {}, lineup(DEFAULT_LINEUP).map(c => index(c.id)));
const settings = race.settings, BOOT = Math.random().toString(36).slice(2, 10), done = new Map();
let n = 0, sound = true, speak = null, heardAt = 0;
// what else the control changes, kept here as the game keeps it; the stream's own numbers are made up like its viewers
const more = { engine: true, songsOn: true, icons: true, mix: { fx: 50, song: 75, talk: 70 }, own: {}, gifts: { ...DEFAULT_GIFTS } };
const files = new Map(), comments = [], given = [];
let watching = 214, coins = 0, count = 0, told = '', givenTold = '', givenN = 0, chatN = 0, chatTold = 0;
const setup = () => ({ k: 'setup', ...more, launch: settings.launch, comment: settings.comment, likesPerPoint: settings.likesPerPoint, seen: [] });
function rest(answer) {
  const text = JSON.stringify(setup());
  if (text !== told) { told = text; answer(JSON.parse(text)); }
  const list = given.slice(0, 20).map(l => [l.n, l.name, '', l.gift.ar, l.gift.img ?? '', l.count, l.points, COUNTRIES[l.country]?.id ?? '']), row = JSON.stringify(list);
  if (row !== givenTold) { givenTold = row; const paid = new Map(); for (const l of given) { const k = l.name.replace(/[\s@]/g, '').toLowerCase(); paid.set(k, (paid.get(k) ?? 0) + l.count); } answer({ k: 'given', list, paid: [...paid] }); }
  if (chatTold < chatN) { answer({ k: 'chat', list: comments.filter(l => l[0] > chatTold) }); chatTold = chatN; }
}
race.start();        // lined up and waiting for the first support, as the game opens

// how the stream is seen, made up too: people coming in, then a drop in their number, then TikTok's own word, so that each can be looked at
const opened = Date.now(), REACHES = [[45, () => ({ level: 'seen', rate: 31, usual: 34, feed: 62 })], [30, () => ({ level: 'drop', why: 'rate', rate: 5, usual: 34, feed: 8 })], [30, () => ({ level: 'sure', kind: 'hidden', reason: 'مثال للتجربة', end: opened + 864e5 })]];
function reach() { let t = (Date.now() - opened) / 1000 % 105; for (const [long, tell] of REACHES) if ((t -= long) < 0) return tell(); return REACHES[0][1](); }
function state() {
  const held = [...race.viewers].filter(([, v]) => v.country < 0 && v.pending > 0).reverse();
  return { k: 'state', boot: BOOT, n: ++n, now: Date.now(), phase: race.phase, left: Math.max(0, Math.ceil(race.left)), live: false, coin: settings.coin, sound, raceSeconds: settings.raceSeconds, autoNext: !!settings.autoNext, air: 'idle', airNote: '', reach: reach(), viewers: watching, coins, gifts: count,
    row: race.ranking().map(i => [COUNTRIES[i].id, race.points[i], race.bank[i]]), held: held.slice(0, 20).map(([key, v]) => [key, v.name ?? '', v.pending]), more: Math.max(0, held.length - 20) };
}
/** Does what the second phone asked. Returns '' when done, or why not. */
function act(m) {
  const c = index(m.country);
  if (m.do === 'start') { if (race.phase !== 'lobby' && race.phase !== 'wait') return 'السباق بدأ قبل'; race.start(true); }
  else if (m.do === 'stop') { if (race.phase === 'lobby' || race.phase === 'wait') return 'لا يوجد سباق الآن'; race.stop(false); }
  else if (m.do === 'support') {
    const coins = Math.round(+m.coins);
    if (c < 0 || !(coins >= 1 && coins <= 1e6)) return 'الدولة أو العدد غير صحيح';
    if (m.as && race.phase === 'podium') return 'انتظر حتى ينتهي عرض الفائز';
    race.add(c, Math.round(coins * settings.coin), { type: 'gift' });
  } else if (m.do === 'move') {
    const l = given.find(x => x.n === m.n);
    if (c < 0 || !l) return 'هذا الدعم غير موجود الآن';
    if (l.country === c) return 'دعمه في هذه الدولة أصلًا';
    race.shift(l.user, l.name, l.country, c, l.points, l.book); l.country = c; l.book = race.phase === 'race' ? race.fans : race.nextFans;
  } else if (m.do === 'assign') {
    if (c < 0) return 'الدولة غير معروفة';
    if (!race.assign(String(m.key), c)) return 'هذا الدعم وصل دولته قبل';
  } else if (m.do === 'set' && m.what === 'sound') sound = !!m.to;
  else if (m.do === 'set' && m.what === 'autoNext') settings.autoNext = !!m.to;
  else if (m.do === 'set' && m.what === 'raceSeconds' && [60, 120, 180, 300].includes(m.to)) settings.raceSeconds = m.to;
  else if (m.do === 'set' && ['engine', 'icons'].includes(m.what)) more[m.what] = !!m.to;
  else if (m.do === 'set' && m.what === 'songs') more.songsOn = !!m.to;
  else if (m.do === 'set' && m.what === 'mix' && m.key in more.mix) more.mix[m.key] = m.to;
  else if (m.do === 'set' && m.what === 'launch') settings.launch = m.to;
  else if (m.do === 'set' && ['comment', 'likesPerPoint', 'coin'].includes(m.what)) settings[m.what] = Math.min(1000, Math.max(m.what === 'comment' ? 0 : 1, Math.round(m.to)));
  else if (m.do === 'earned') coins = count = 0;
  else if (m.do === 'gift') {
    if (c < 0) return 'الدولة غير معروفة';
    const other = Object.keys(more.gifts).find(id => m.gift && more.gifts[id] === m.gift), was = more.gifts[m.country];
    if (other && other !== m.country) { if (was) more.gifts[other] = was; else delete more.gifts[other]; }
    if (m.gift) more.gifts[m.country] = m.gift; else delete more.gifts[m.country];
  } else if (m.do === 'part') { if (!files.has(m.file)) files.set(m.file, new Set()); files.get(m.file).add(m.i); if (m.i >= m.n) return 'ملف غير صالح'; }
  else if (m.do === 'song') { if (!files.delete(m.file)) return 'لم يصل الملف كاملاً. حاول مرة ثانية'; more.own[m.country] = m.name; setTimeout(() => speak?.({ k: 'note', text: '✓ انحفظت الأغنية (تجربة: لا يوجد صوت هنا)' }), 900); }
  else if (m.do === 'songDrop') { if (!more.own[m.country]) return 'ما لها أغنية منك'; delete more.own[m.country]; }
  else return 'أمر غير معروف';
  return '';
}
export function hearFromControl(m, answer) {
  speak = answer; heardAt = Date.now();
  if (m.k === 'cmd') {
    if (!done.has(m.id)) { let why; try { why = act(m); } catch (e) { console.error(e); why = 'تعذّر التنفيذ'; } done.set(m.id, why); }      // an order said again is not done again
    answer({ k: 'ack', re: m.id, ok: !done.get(m.id), why: done.get(m.id) });
  }
  if (m.k === 'ask') { told = givenTold = ''; chatTold = Math.max(0, chatN - 30); }
  answer(state()); rest(answer);
}

/* ---------- made-up viewers, so there is something to see ---------- */
const NAMES = ['مشاهد 12', 'نجم الليل', 'أبو سيف', 'Lina_x', 'صقر الجزيرة', 'Moha.77', 'ريم', 'Captain_A', 'ورد', 'فهد 9', 'Nour', 'بدر'], WAITING = ['سلطان', 'Dana.k', 'أبو خالد', 'Yousef7'];      // one name to a viewer
const OTHERS = ['egypt', 'morocco', 'iraq', 'kuwait', 'qatar', 'algeria', 'jordan'].filter(id => index(id) >= 0);
const pick = list => list[Math.floor(Math.random() * list.length)];
let who = 0;
function viewer() {
  const user = 'v' + (who = (who + 1) % NAMES.length), name = NAMES[who], roll = Math.random();      // the same viewer keeps the same name
  const flying = race.active.map(i => COUNTRIES[i]), country = Math.random() < .12 && OTHERS.length ? COUNTRIES[index(pick(OTHERS))] : pick(flying);
  const say = text => { comments.push([++chatN, name, text]); if (comments.length > 40) comments.shift(); };
  watching = Math.max(40, watching + Math.round((Math.random() - .45) * 14));
  if (Math.random() < .35) say(pick(['يلا يا أبطال', 'السلام عليكم', 'متى السباق الجاي؟', 'قوية', 'حماس 🔥', 'سلام من جدة']));
  if (roll < .5) { say(country.name); race.handle({ type: 'comment', user, name, text: country.name }); }
  else if (roll < .8) race.handle({ type: 'like', user, name, count: 5 + Math.floor(Math.random() * 40) });
  else { const c = pick([1, 1, 5, 10, 30, 99]); coins += c; count++; race.handle({ type: 'gift', user, name, coins: c });
    const v = race.viewers.get(user); if (v.country >= 0) { given.unshift({ n: ++givenN, user, name, gift: pick(GIFTS.filter(g => g.img)), count: c, points: c * settings.coin, country: v.country, book: race.phase === 'race' ? race.fans : race.nextFans }); given.length = Math.min(given.length, 20); } }      // whoever has named no country yet waits for one
}
let last = Date.now(), nextViewer = 0;
setInterval(() => {
  const now = Date.now(), dt = Math.min(1, (now - last) / 1000); last = now;
  race.tick(dt);
  if (now > nextViewer && ['wait', 'countdown', 'race'].includes(race.phase) && (race.phase !== 'wait' || race.viewers.size < 4)) {
    nextViewer = now + 900 + Math.random() * 2200;
    if (race.phase !== 'wait') viewer();
    else race.handle({ type: 'gift', user: 'w' + race.viewers.size, name: WAITING[race.viewers.size % WAITING.length], coins: pick([5, 10, 30]) });      // before the start: support that waits for a country, nothing that would start the race by itself
  }
}, 250);
setInterval(() => { if (speak && Date.now() - heardAt < 12000) { speak(state()); rest(speak); } }, 1000);
