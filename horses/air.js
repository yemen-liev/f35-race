// The race of horses on the host's own stream, and under the host's hand. The stream is read as the aircraft game reads it
// (euler.js, events.js), with the same account and key, kept in this device. The control page (../control.html) drives this
// game through remote.js as it drives the other, on a line of its own found by the same code, so the two games never hear each
// other's orders. Nothing of this runs in the page for trying the game out.
import { EulerLink, counted, recount } from '../euler.js';
import { streaks, resume } from '../events.js';
import { Reach } from '../reach.js';
import { COUNTRIES, GIFTS, sameGift } from '../rules.js';
import { makeMusic } from './music.js';

const $ = id => document.getElementById(id);
const store = {
  get(k, d = null) { try { return JSON.parse(localStorage.getItem('f35race.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('f35race.' + k, JSON.stringify(v)); } catch { /* a browser that keeps nothing: the race goes on */ } },
};
const LIMITS = { comments: [0, 1000], likes: [0, 100000], coin: [1, 1000], lap: [5, 100000] }, NAMES = { commentsPerPoint: 'comments', likesPerPoint: 'likes', coin: 'coin', lap: 'lap' };      // the host's own words for what things are worth, and between which numbers
const VERSION = 5;                                  // told to the control page, which says so when this page is an older one than it needs
const COMPUTER = !/Android|iPhone|iPad|iPod/.test(navigator.userAgent) && !(/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const ONLY = 'هذا الخيار للعبة الطيران فقط', recent = at => Date.now() - at < 600e3;

export function begin(game) {
  const { race, lanes } = game, laneOf = id => lanes.findIndex(l => l.c.id === id);

  /* ---------- what is kept in this device: the points of every country, who cheers for which, what things are worth, the countries' gifts ---------- */
  const worth = store.get('horses.settings', {}) ?? {};
  if (worth.comment === 0 && worth.comments === undefined) worth.comments = 0;      // kept by an earlier version: comments worth nothing
  for (const k in LIMITS) if (Number.isFinite(worth[k]) && worth[k] >= LIMITS[k][0] && worth[k] <= LIMITS[k][1]) race.rate[k] = Math.round(worth[k]);
  const seen = [].concat(store.get('horses.seen', []) ?? []).filter(g => g?.id && g.name).slice(0, 60), all = () => [...GIFTS, ...seen];
  game.seat([].concat(store.get('horses.lanes', []) ?? []).map(id => COUNTRIES.find(c => c.id === id)));      // the countries the host has put in the lanes
  const own = store.get('horses.gifts', {}) ?? {};
  /** The gift the host gave a country, its usual one where the host said nothing (`undefined`), or none (`null`): never one another lane has. */
  const giftOf = (id, l) => { const g = own[id] === null ? null : own[id] ? all().find(g => g.id === own[id]) : undefined; return g && lanes.some(x => x !== l && x.gift?.id === g.id) ? null : g; };
  for (const l of lanes) { const g = giftOf(l.c.id, l); if (g !== undefined) l.gift = g ?? undefined; }
  /* the sound: the pop of a gift and the host's songs, each as loud as the host says */
  const snd = { on: true, fx: 100, song: 60, songs: true, ...store.get('horses.sound', {}) }, pieces = new Map();
  const music = makeMusic();
  const tune = () => { game.popLoud(snd.on ? snd.fx / 100 : 0); music.set({ on: !!(snd.on && snd.songs), level: snd.song / 100 }); };
  tune(); game.onwake = a => music.wake(a); game.singing = () => music.sounding; if (game.audio) music.wake(game.audio);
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
  /** Opens the link to the stream with the account this device has. Answers '' or what is missing, in words for the host. */
  function direct() {
    const why = begun(); if (why) complain(why);
    return why;
  }
  function begun() {
    const user = $('user').value.trim().replace(/^.*tiktok\.com\//, '').replace(/^@/, '').replace(/[/?].*$/, ''), key = $('key').value.trim();
    if (!/^[\w.]{2,30}$/.test(user)) return 'اكتب اسم المستخدم بالإنجليزية كما يظهر في حسابك.';
    if (!key) return 'الصق مفتاح Euler Stream أولاً.';
    store.set('user', user); store.set('key', key);
    euler.connect(user, key);
    return '';
  }
  const undo = () => { euler.close(); status({ state: 'idle' }); };
  // The link the control page makes may bring the account with it (#u=…&k=…, which a browser sends to no server; or after the ? where a
  // program cuts a link at its #). It is taken once, leaves the address at once, and the same link opened again undoes nothing set since.
  const link = k => new URLSearchParams(location.search).get(k) ?? new URLSearchParams(location.hash.slice(1)).get(k), asked = link('c'), came = { user: link('u'), key: link('k') };
  if (came.user && came.key) {
    const text = came.user + ' ' + came.key;
    if (store.get('horses.came') !== text) { store.set('user', came.user); store.set('key', came.key); store.set('horses.came', text); }
    try { history.replaceState(null, '', location.pathname + (asked ? '?c=' + encodeURIComponent(asked) : '')); } catch { /* it stays in the address: on this device only */ }
  }
  $('user').value = store.get('user') ?? came.user ?? ''; $('key').value = store.get('key') ?? came.key ?? '';
  $('join').addEventListener('submit', e => { e.preventDefault(); direct(); });
  $('leave').addEventListener('click', undo);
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
  // The game's own link may carry the code (…/horses/?c=CODE, or after a #): opened on any device and by any program, it is the same
  // game for the same control page, with nothing to type and nothing to read off this screen.
  if (asked) { far.code = asked; far.on = far.link = true; }
  // On a computer that was given the link, the page is the race and nothing else: no wheel, no panel. Whatever there is to set or to
  // press is on the control page. The sound is asked for at once: a streaming program lets a page play without a touch.
  if (COMPUTER && far.on && far.link) { document.body.classList.add('only'); setTimeout(() => dispatchEvent(new Event('pointerup')), 0); }
  // The wheel is there for the host, not for the viewers: it shows for a few seconds when the page opens and after a touch, and not at all on a stream.
  let idle = 0; const stir = () => { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => document.body.classList.add('idle'), 5000); };
  addEventListener('pointerdown', stir); stir();
  addEventListener('hashchange', () => { if (link('c') && location.hash) location.reload(); });      // the link opened in the tab that already shows the race: taken as at any opening
  $('gear').addEventListener('click', () => { document.body.classList.remove('clean'); $('panel').hidden = false; handTell(); });
  $('clean')?.addEventListener('click', () => { document.body.classList.add('clean'); shut(); document.documentElement.requestFullscreen?.().catch(() => {}); });      // the whole screen for the stream, as in the other game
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
    return { k: 'state', game: 'horses', boot: BOOT, n: ++handN, now: Date.now(), phase: 'race', left: 0, live: connected, coin: race.rate.coin, lap: race.rate.lap, sound: !!snd.on, raceSeconds: 0, autoNext: false,
      air: onAir.state, airNote: onAir.note, reach: connected || reach.word ? reach.read(Date.now()) : { level: 'off' }, viewers: connected ? watching : null, coins: earned.coins, gifts: earned.gifts,
      row: [...lanes].sort((a, b) => a.row - b.row).map(l => [l.c.id, race.pts[l.n], race.wins(l.n)]), held: held.slice(0, 20), more: Math.max(0, held.length - 20) };
  }
  const setup = () => ({ k: 'setup', game: 'horses', v: VERSION, acct: { user: $('user').value, has: !!$('key').value },      // whose stream, and whether its key is here; never the key
    engine: false, songsOn: !!snd.songs, icons: true, mix: { fx: snd.fx, song: snd.song, talk: 0 }, launch: 'off', comment: 1, commentsPerPoint: race.rate.comments, likesPerPoint: race.rate.likes, own: {},
    songs: music.list(), songNow: music.now, songStuck: music.stuck, heard: game.audio?.state === 'running',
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
    } else if (m.do === 'air') {                    // the host links the game to the stream, or cuts it, from the control page
      if (!m.on) { undo(); return ''; }
      const user = typeof m.user === 'string' && /^[\w.]{2,30}$/.test(m.user) ? m.user : '', same = !user || user.toLowerCase() === $('user').value.toLowerCase();
      if (!$('key').value) return 'المفتاح ما وصل لصفحة اللعبة. انسخ رابط اللعبة من «الحساب» وافتحه هناك';
      if (same && ['connecting', 'connected', 'retrying'].includes(onAir.state)) return '';
      if (!same) $('user').value = user;
      return direct();
    } else if (m.do === 'set' && Object.hasOwn(NAMES, m.what)) {
      const k = NAMES[m.what], to = Math.round(+m.to);
      if (!(to >= LIMITS[k][0] && to <= LIMITS[k][1])) return `الرقم من ${LIMITS[k][0]} إلى ${LIMITS[k][1]}`;
      if (k === 'lap') { if (to !== race.rate.lap) game.relap(to); } else race.rate[k] = to;
      store.set('horses.settings', { ...race.rate });
    } else if (m.do === 'set' && (m.what === 'sound' || m.what === 'songsOn')) { snd[m.what === 'sound' ? 'on' : 'songs'] = !!m.to; store.set('horses.sound', snd); tune(); }
    else if (m.do === 'set' && m.what === 'mix' && (m.key === 'fx' || m.key === 'song')) {
      const to = Math.round(+m.to); if (!(to >= 0 && to <= 100)) return 'الرقم غير صحيح';
      snd[m.key] = to; store.set('horses.sound', snd); tune();
    } else if (m.do === 'pop') {                    // the host tries the sound of a gift
      if (game.audio?.state !== 'running') return 'الصوت ينتظر لمسة وحدة على شاشة السباق في جهاز البث';
      if (!snd.on || !snd.fx) return 'الصوت مكتوم من هذه الصفحة';
      game.pop();
    } else if (m.do === 'zero') { game.zero(); store.set('horses.points', race.keep()); }      // the race begins again: every country from nothing
    else if (m.do === 'lane') {                     // another country takes a lane: the one that leaves keeps its points for the day it is back
      const c = COUNTRIES.find(c => c.id === m.to);
      if (i < 0) return NOT;
      if (!c) return 'الدولة غير معروفة';
      if (laneOf(c.id) >= 0) return 'هذه الدولة في السباق';
      game.setCountry(lanes[i], c, giftOf(c.id, lanes[i])).catch(e => console.error(e));
      store.set('horses.lanes', lanes.map(l => l.c.id));
    } else if (m.do === 'part') return handPart(m);
    else if (m.do === 'song') {                     // every piece has come: one more song, after the ones there are
      const file = handFile(m.file, m.name, m.type);
      if (!file) return 'لم يصل الملف كاملاً. حاول مرة ثانية';
      music.add(file).then(saved => handSay(saved ? '✓ انحفظت الأغنية في جهاز البث' : '✓ الأغنية تعمل حتى تُغلق صفحة السباق: المتصفح لم يسمح بالحفظ'),
        e => handSay(e?.message === 'many' ? '✗ وصلت أقصى عدد من الأغاني. احذف واحدة أول' : '✗ جهاز البث ما قدر يشغّل هذا الملف. جرّب ملف صوت مثل MP3'));
    } else if (m.do === 'songDrop') { if (!music.drop(+m.song)) return 'الأغنية غير موجودة'; }
    else if (m.do === 'songPlay') {
      if (!snd.on) return 'الصوت مقفول. شغّله من «الصوت»';
      if (!snd.songs) { snd.songs = true; store.set('horses.sound', snd); tune(); }
      if (!music.choose(+m.song)) return 'الأغنية غير موجودة';
    } else if (m.do === 'gift') {                   // a country's own gift, or none: its name is enough then
      const g = m.gift ? all().find(x => x.id === String(m.gift)) : undefined;
      if (i < 0) return NOT;
      if (m.gift && !g) return 'الهدية غير معروفة';
      const other = g ? lanes.find(l => l.gift?.id === g.id) : null, mine = lanes[i];
      if (other && other !== mine) game.setGift(other, mine.gift);      // two countries never share a gift: they change places
      game.setGift(mine, g);
      store.set('horses.gifts', Object.assign(own, Object.fromEntries(lanes.map(l => [l.c.id, l.gift?.id ?? null]))));      // and of the countries that are out of the race, what was said before
    } else if (m.do === 'earned') { earned.coins = earned.gifts = 0; }      // the count of the stream's coins starts again
    else if (m.do === 'start' || m.do === 'stop') return 'سباق الخيل لا يتوقف';
    else if (['set', 'move'].includes(m.do)) return ONLY;
    else return 'أمر غير معروف';
    keep();
    return '';
  }
  /** A file from the second phone comes in pieces, each one answered; a piece said twice is kept once. */
  function handPart(m) {
    const n = Math.round(+m.n), k = Math.round(+m.i);
    if (typeof m.file !== 'string' || !(n >= 1 && n <= 1400) || !(k >= 0 && k < n) || typeof m.data !== 'string' || m.data.length > 70000) return 'ملف غير صالح';
    if (!pieces.has(m.file)) { for (const old of pieces.keys()) if (pieces.size >= 2) pieces.delete(old); pieces.set(m.file, Array(n).fill(null)); }      // one file at a time, or two: an abandoned one makes way
    const list = pieces.get(m.file);
    if (list.length !== n) return 'ملف غير صالح';
    list[k] ??= Uint8Array.from(atob(m.data), ch => ch.charCodeAt(0));
    return '';
  }
  /** The whole file, once every piece is here; null until then. It is handed over once. */
  function handFile(id, name, type = '') {
    const list = pieces.get(id);
    if (!list || list.some(p => !p)) return null;
    pieces.delete(id);
    return new File(list, String(name || 'أغنية').slice(0, 80), { type: String(type).slice(0, 40) });
  }
  const handSay = text => hand?.send({ k: 'note', text });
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
    const code = kit.tidy(far.code) || kit.tidy(store.get('remote')?.code) || kit.newCode();      // a link with a broken code: the one kept here stands
    if (code !== far.code || store.get('remote')?.code !== code || !store.get('remote')?.on) { far.code = code; store.set('remote', far); }
    if (asked && store.get('remote')?.code === code) try { history.replaceState(null, '', location.pathname); } catch { /* it stays in the address: no harm */ }      // kept on this device: it need not stay in sight in an address bar
    const mine = hand = new kit.Link({ code: far.code + ' horses', role: 'game', brokers: kit.relays(location), hear: handHear, tell: n => { if (hand === mine) { handUp = n; handTell(); } } });
    handBeat = setInterval(() => { if (near()) { mine.send(state()); handMore(); } if (!$('panel').hidden) handTell(); }, 1000);
    handTell();
    await mine.open();
  }
  function handOff() { clearInterval(handBeat); hand?.close(); hand = null; handUp = handSeen = 0; handSent.setup = ''; handTell(); }
  const handStart = () => handOn().catch(e => { console.error(e); handOff(); handTell(true); });
  $('remoteOn').checked = far.on;
  $('remoteOn').addEventListener('change', e => { far.on = e.target.checked; store.set('remote', far); if (far.on) handStart(); else handOff(); });
  const here = location.href.split(/[?#]/)[0];
  for (const [id, link] of [['remoteCopy', () => new URL('../control.html', here).href + '?g=horses#' + far.code], ['gameCopy', () => here + '?c=' + far.code]]) {
    const b = $(id), name = b.textContent;
    b.addEventListener('click', async () => {
      if (!far.code) return;
      try { await navigator.clipboard.writeText(link()); b.textContent = '✓ انتسخ الرابط'; setTimeout(() => { b.textContent = name; }, 2500); }
      catch { $('remoteLink').hidden = false; $('remoteLink').value = link(); $('remoteLink').select(); }
    });
  }
  addEventListener('online', () => hand?.wake());
  // A device that slept can come back holding lines that are dead and do not know it, and the control page would wait on them:
  // back in sight after a while, or after its clock stood still (a screen that slept), every line is opened anew.
  let left = 0, ticked = Date.now(), anewAt = 0;
  const anew = () => {
    if (!hand || Date.now() - anewAt < 3000) return; anewAt = Date.now();
    for (const w of hand.wires) { const old = w.ws; w.ws = null; w.up = false; w.tries = 0; try { old?.close(); } catch { /* gone already */ } w.open(); }
    hand.count();
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) left = Date.now(); else if (left && Date.now() - left > 8000) anew(); else hand?.wake(); });
  setInterval(() => { const now = Date.now(), gap = now - ticked; ticked = now; if (gap > 10000 && !document.hidden) anew(); }, 2000);
  if (far.on) handStart();
  import('../fresh.js').then(m => m.keepFresh({ once: true })).catch(() => {});      // opened again, the page is the newest there is; while it is on a stream it is left alone
  game.air = { get connected() { return connected; }, get aired() { return aired; }, earned, state, setup, handDo, live, keep };
}
