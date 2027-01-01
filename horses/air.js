// The race of horses on the host's own stream, and under the host's hand. The stream is read as the aircraft game reads it
// (euler.js, events.js), with the same account and key, kept in this device. The control page (../control.html) drives this
// game through remote.js as it drives the other, on a line of its own found by the same code, so the two games never hear each
// other's orders. Nothing of this runs in the page for trying the game out.
import { EulerLink, counted, recount } from '../euler.js';
import { streaks, resume } from '../events.js';
import { Reach } from '../reach.js';
import { COUNTRIES, GIFTS, sameGift } from '../rules.js';

const $ = id => document.getElementById(id);
const store = {
  get(k, d = null) { try { return JSON.parse(localStorage.getItem('f35race.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('f35race.' + k, JSON.stringify(v)); } catch { /* a browser that keeps nothing: the race goes on */ } },
};
const LIMITS = { comment: [0, 1000], likes: [1, 1000], coin: [1, 1000] }, NAMES = { comment: 'comment', likesPerPoint: 'likes', coin: 'coin' };
const ONLY = 'هذا الخيار للعبة الطيران فقط', recent = at => Date.now() - at < 600e3;

export function begin(game) {
  const { race, lanes } = game, laneOf = id => lanes.findIndex(l => l.c.id === id);

  /* ---------- what is kept in this device: the points of every country, who cheers for which, what things are worth, the countries' gifts ---------- */
  const worth = store.get('horses.settings', {});
  for (const k in LIMITS) if (Number.isFinite(worth[k]) && worth[k] >= LIMITS[k][0] && worth[k] <= LIMITS[k][1]) race.rate[k] = Math.round(worth[k]);
  const seen = [].concat(store.get('horses.seen', []) ?? []).filter(g => g?.id && g.name).slice(0, 60), all = () => [...GIFTS, ...seen];
  const own = store.get('horses.gifts', {}) ?? {};
  for (const l of lanes) if (own[l.c.id] === null) l.gift = undefined; else if (own[l.c.id]) l.gift = all().find(g => g.id === own[l.c.id]) ?? l.gift;
  game.show(store.get('horses.points', {}));
  race.recall(store.get('horses.viewers', []));
  let connected = false, aired = '', rehearsed = false, watching = null, chatN = 0, keptViewers = '';
  const earned = { coins: 0, gifts: 0 }, chat = [], onAir = { state: 'idle', note: '' }, reach = new Reach(store.get('horses.reach'));
  function keep() {                                 // the phone may close the page at any moment
    if (!aired) return;
    store.set('horses.points', race.keep());
    store.set('horses.air', { at: Date.now(), who: aired, on: connected, streaks: streaks(), counted: counted(), earned });
    store.set('horses.reach', reach.save());
    const now = race.choices().slice(-3000), text = JSON.stringify(now);
    if (text !== keptViewers) { keptViewers = text; store.set('horses.viewers', now); }
  }
  setInterval(() => { if (connected) keep(); }, 2000);
  addEventListener('pagehide', keep);
  document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); });

  /* ---------- the link to the stream ---------- */
  function status({ state, user, message }) {
    const text = { idle: 'غير متصل', connecting: 'جاري الاتصال…', connected: `متصل ببث ${user}@`, retrying: message, ended: message, failed: message }[state] ?? message;
    $('status').textContent = text;
    $('status').className = state === 'connected' ? 'ok' : state === 'retrying' || state === 'failed' ? 'bad' : '';
    $('leave').hidden = state === 'idle' || state === 'ended' || state === 'failed';
    $('join').hidden = !$('leave').hidden;
    const before = connected;
    onAir.state = state; onAir.note = state === 'connected' || state === 'idle' ? '' : String(message || text || '');
    if (state !== 'connected') watching = null;
    connected = state === 'connected' || (connected && (state === 'retrying' || state === 'connecting'));
    document.body.classList.toggle('live', connected);
    if (connected && !before) {
      if (rehearsed) { rehearsed = false; game.show(store.get('horses.points', {})); }      // what the host tried before the stream is taken back: the stream begins from what was kept
      const who = String(user || $('user').value || '?').toLowerCase();
      if (aired && aired !== who) { earned.coins = earned.gifts = 0; chat.length = 0; }       // another account: another audience
      aired = who; reach.begin(who, Date.now());
    }
    if (before && !connected) keep();
  }
  const complain = message => { $('status').textContent = message; $('status').className = 'bad'; };      // the link itself has not changed
  function live(ev) {
    if (ev.type === 'room') { watching = ev.viewers; reach.room(ev.viewers, ev.total, Date.now()); return; }
    if (ev.type === 'join') { reach.join(ev.feed, Date.now()); return; }
    if (ev.type === 'penalty') { reach.official(ev); return; }
    game.take(ev);
    if (ev.type === 'gift') {
      earned.coins += ev.coins; earned.gifts += Math.max(1, Math.round(ev.coins / (ev.price || ev.coins || 1)));
      if (ev.id && ev.price === 1 && seen.length < 60 && !all().some(g => sameGift(g, ev))) { seen.push({ id: String(ev.id), name: ev.gift, ar: ev.gift, ...(ev.pic && { img: ev.pic }) }); store.set('horses.seen', seen); }      // a one-coin gift the game did not know: the host may give it to a country
    } else if (ev.type === 'comment') { chat.push([++chatN, ev.name, ev.text.slice(0, 140)]); if (chat.length > 40) chat.shift(); }
  }
  const euler = new EulerLink(live, status);
  function direct() {
    const user = $('user').value.trim().replace(/^.*tiktok\.com\//, '').replace(/^@/, '').replace(/[/?].*$/, ''), key = $('key').value.trim();
    if (!/^[\w.]{2,30}$/.test(user)) return complain('اكتب اسم المستخدم بالإنجليزية كما يظهر في حسابك.');
    if (!key) return complain('الصق مفتاح Euler Stream أولاً.');
    store.set('user', user); store.set('key', key);
    euler.connect(user, key);
  }
  $('user').value = store.get('user', ''); $('key').value = store.get('key', '');
  $('join').addEventListener('submit', e => { e.preventDefault(); direct(); });
  $('leave').addEventListener('click', () => { euler.close(); status({ state: 'idle' }); });
  addEventListener('online', () => euler.wake());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) euler.wake(8000); });
  status({ state: 'idle' });
  // the page was closed in the middle of a stream: the link is opened again, and no gift of a streak is counted twice
  const was = store.get('horses.air');
  if (was && recent(was.at)) {
    aired = String(was.who ?? ''); if (was.earned) Object.assign(earned, { coins: +was.earned.coins || 0, gifts: +was.earned.gifts || 0 });
    resume(was.streaks); recount(was.counted);
    if (was.on && $('user').value && $('key').value) direct();
  }

  /* ---------- the panel ---------- */
  const shut = () => { $('panel').hidden = true; }, far = { on: false, code: '', ...store.get('remote', {}) };
  $('gear').addEventListener('click', () => { $('panel').hidden = false; handTell(); });
  $('shut').addEventListener('click', shut); $('shade').addEventListener('click', shut);
  addEventListener('keydown', e => { if (e.key === 'Escape') shut(); });

  /* ---------- the host's second phone ---------- */
  const BOOT = Math.random().toString(36).slice(2, 10), handSent = { setup: '', chat: 0 };
  let hand = null, kit = null, handUp = 0, handSeen = 0, handN = 0, handBeat = 0;
  const near = () => Date.now() - handSeen < 12000;
  function handTell(failed) {
    $('remoteBox').hidden = !far.on;
    if (!far.on) return;
    $('remoteCode').textContent = far.code ? far.code.slice(0, 5) + '-' + far.code.slice(5) : '…';
    $('remoteNote').textContent = failed ? '✗ تعذّر تشغيل التحكم. تأكد من الإنترنت، ثم أطفئه وشغّله من جديد.'
      : (handUp ? '✓ اللعبة متصلة بخط التحكم' : '✗ اللعبة لم تتصل بخط التحكم بعد. تأكد من الإنترنت') + '\n' + (near() ? '✓ الجوال الثاني متصل الآن' : '✗ الجوال الثاني غير متصل الآن');
    $('remoteNote').className = !failed && handUp && near() ? 'ok' : '';
  }
  /** What the second phone shows: the lanes from the top down with their points and wins, whose support waits for a country, how the link stands. */
  function state() {
    const held = race.held();
    return { k: 'state', game: 'horses', boot: BOOT, n: ++handN, now: Date.now(), phase: 'race', left: 0, live: connected, coin: race.rate.coin, sound: false, raceSeconds: 0, autoNext: false,
      air: onAir.state, airNote: onAir.note, reach: connected || reach.word ? reach.read(Date.now()) : { level: 'off' }, viewers: connected ? watching : null, coins: earned.coins, gifts: earned.gifts,
      row: [...lanes].sort((a, b) => a.row - b.row).map(l => [l.c.id, race.pts[l.n], race.wins(l.n)]), held: held.slice(0, 20), more: Math.max(0, held.length - 20) };
  }
  const setup = () => ({ k: 'setup', game: 'horses', engine: false, songsOn: false, icons: true, mix: { fx: 0, song: 0, talk: 0 }, launch: 'off', comment: race.rate.comment, likesPerPoint: race.rate.likes, own: {},
    gifts: Object.fromEntries(lanes.filter(l => l.gift).map(l => [l.c.id, l.gift.id])), seen: seen.map(g => [g.id, g.ar || g.name]) });
  /** Does what the second phone asked. Returns '' when done, or why not, in words for the host. */
  function handDo(m) {
    const i = laneOf(m.country), known = COUNTRIES.some(c => c.id === m.country), NOT = known ? 'هذه الدولة ليست في سباق الخيل' : 'الدولة غير معروفة';
    if (m.do === 'support') {                       // the host's own: it moves the horse as a gift of that many coins, flies as a microphone, and is no part of the stream's money
      const coins = Math.round(+m.coins);
      if (i < 0) return NOT;
      if (!(coins >= 1 && coins <= 1e6)) return 'العدد غير صحيح';
      if (!connected && !aired) rehearsed = true;   // before any stream it is a try: taken back when the stream begins
      game.host(i, Math.round(coins * race.rate.coin));
    } else if (m.do === 'assign') {                 // a viewer whose gifts wait for a country is given one
      if (i < 0) return NOT;
      const went = race.assign(String(m.key), i);
      if (!went) return 'هذا الدعم وصل دولته قبل';
      game.fly(went, { user: String(m.key) });
    } else if (m.do === 'set' && Object.hasOwn(NAMES, m.what)) {
      const k = NAMES[m.what], to = Math.round(+m.to);
      if (!(to >= LIMITS[k][0] && to <= LIMITS[k][1])) return 'الرقم غير صحيح';
      race.rate[k] = to; store.set('horses.settings', { ...race.rate });
    } else if (m.do === 'gift') {                   // a country's own gift, or none: its name is enough then
      const g = m.gift ? all().find(x => x.id === String(m.gift)) : undefined;
      if (i < 0) return NOT;
      if (m.gift && !g) return 'الهدية غير معروفة';
      const other = g ? lanes.find(l => l.gift?.id === g.id) : null, mine = lanes[i];
      if (other && other !== mine) game.setGift(other, mine.gift);      // two countries never share a gift: they change places
      game.setGift(mine, g);
      store.set('horses.gifts', Object.fromEntries(lanes.map(l => [l.c.id, l.gift?.id ?? null])));
    } else if (m.do === 'earned') { earned.coins = earned.gifts = 0; }      // the count of the stream's coins starts again
    else if (m.do === 'start' || m.do === 'stop') return 'سباق الخيل لا يتوقف';
    else if (['set', 'move', 'part', 'song', 'songDrop'].includes(m.do)) return ONLY;
    else return 'أمر غير معروف';
    keep();
    return '';
  }
  function handHear(m) {
    handSeen = Date.now();
    if (m.k === 'cmd') {
      let why;
      try { why = kit.timely(m) ? handDo(m) : 'ساعة أحد الجوالين غير مضبوطة'; } catch (e) { console.error(e); why = 'تعذّر التنفيذ'; }
      hand?.send({ k: 'ack', re: m.id, ok: !why, why });
    }
    if (m.k === 'ask') { handSent.setup = ''; handSent.chat = Math.max(0, chatN - 30); }      // a phone that has just come: everything again
    hand?.send(state());
    handMore();
  }
  /** The setup when it is not what was last sent, and the comments that came since: only while the second phone listens. */
  function handMore() {
    if (!hand || !near()) return;
    const text = JSON.stringify(setup());
    if (text !== handSent.setup) { handSent.setup = text; hand.send(JSON.parse(text)); }
    if (handSent.chat > chatN) handSent.chat = 0;
    if (handSent.chat < chatN) { hand.send({ k: 'chat', list: chat.filter(l => l[0] > handSent.chat).slice(-12) }); handSent.chat = chatN; }
  }
  async function handOn() {
    if (hand || !far.on) return;
    kit ??= await import('../remote.js');
    if (hand || !far.on) return;
    if (!kit.tidy(far.code)) { far.code = kit.newCode(); store.set('remote', far); }
    const mine = hand = new kit.Link({ code: far.code + ' horses', role: 'game', brokers: kit.relays(location), hear: handHear, tell: n => { if (hand === mine) { handUp = n; handTell(); } } });
    handBeat = setInterval(() => { if (near()) { mine.send(state()); handMore(); } if (!$('panel').hidden) handTell(); }, 1000);
    handTell();
    await mine.open();
  }
  function handOff() { clearInterval(handBeat); hand?.close(); hand = null; handUp = handSeen = 0; handSent.setup = ''; handTell(); }
  const handStart = () => handOn().catch(e => { console.error(e); handOff(); handTell(true); });
  $('remoteOn').checked = far.on;
  $('remoteOn').addEventListener('change', e => { far.on = e.target.checked; store.set('remote', far); if (far.on) handStart(); else handOff(); });
  $('remoteCopy').addEventListener('click', async () => {
    if (!far.code) return;
    const link = new URL('../control.html', location.href.split(/[?#]/)[0]).href + '?g=horses#' + far.code;
    try { await navigator.clipboard.writeText(link); $('remoteCopy').textContent = '✓ انتسخ الرابط'; setTimeout(() => { $('remoteCopy').textContent = 'انسخ رابط لوحة التحكم'; }, 2500); }
    catch { $('remoteLink').hidden = false; $('remoteLink').value = link; $('remoteLink').select(); }
  });
  addEventListener('online', () => hand?.wake());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) hand?.wake(); });
  if (far.on) handStart();
  game.air = { get connected() { return connected; }, get aired() { return aired; }, earned, state, setup, handDo, live, keep };
}
