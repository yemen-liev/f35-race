// The picture alone, for a streaming program on a computer: the game itself, as it is at its own address, with no panel beside it.
// The link brings the account, so nothing has to be typed or touched in there. The control page on the phone does the rest,
// linking the game to the stream too (connect.js): it only says «link» or «cut». The account stays here and is never said on that line.
import { apply, store, unpack } from './pack.js';
import { tidy, timely } from '../remote.js';
import { line } from './line.js';

// Some programs drop what comes after the # of a link. The second link of the page that makes them says it after a ? as well.
const given = await unpack(location.hash) ?? await unpack(location.search), copied = location.search === '?window', frame = document.getElementById('game'), note = document.getElementById('note');
if (given) history.replaceState(null, '', location.pathname + '?window');      // the key does not stay in sight in an address bar; and whoever copies the address from there is told it is not the link
if (given) {
  store.set('user', given.user); store.set('key', given.key);
  if (given.code) store.set('remote', { on: true, code: given.code });
  if (given.own && store.get('laptop') !== given.s) { apply(given.own); store.set('laptop', given.s); }      // once for each link: what the race has earned since is not undone
}

const AGAIN = 45e3, LATER = 300e3, LONG = 7200e3, DAY = 12 * 3600e3;      // between tries while no stream is on, and after two hours of that; how long a press of «link» holds if the program opens this page again
let wanted = Date.now() - (store.get('laptopOn') ?? 0) < DAY, tried = 0, been = false, since = Date.now(), quiet = 0, now = { ready: false };
// Which game is the picture: the race of aircraft, or the race of horses. The control page chooses; the one chosen last is shown, and shown again the next time this page opens.
const GAMES = { f35: '../index.html', horses: '../horses/index.html' };
let shown = store.get('laptopGame') === 'horses' ? 'horses' : 'f35';
function show(game, at) {
  if (!Object.hasOwn(GAMES, game) || !(at > (store.get('laptopGameAt') ?? 0))) return;
  store.set('laptopGameAt', at);
  if (game === shown) return;
  shown = game; store.set('laptopGame', game);
  tried = quiet = 0; since = Date.now(); now = { ready: false };      // the other game begins from nothing: if the host had asked for the stream, it is linked again as soon as the game is up
  frame.classList.remove('on'); frame.src = GAMES[game];
}

function look() {
  const w = frame.contentWindow, $ = id => w.document.getElementById(id);
  if (!w.game || !$('wait').hidden) { now = { ready: false }; return; }       // still loading
  if (!quiet) { quiet = Date.now(); w.dispatchEvent(new w.Event('pointerup')); }       // sound: a streaming program lets a page play without a touch
  const on = $('status').className === 'ok', idle = $('leave').hidden, said = $('status').textContent, has = !!($('user').value && $('key').value);
  if (on) { been = true; since = Date.now(); }
  const wrong = idle && tried && /المفتاح|اسم الحساب|اسم المستخدم|الصق/.test(said);       // trying again would not help
  if (wanted && idle && !wrong && has && Date.now() - tried > (Date.now() - since < LONG ? AGAIN : LATER)) { tried = Date.now(); $('join').requestSubmit(); }
  now = { ready: true, on, wrong: !!wrong, wanted, has, said: on || !tried || said === 'غير متصل' ? '' : said };
  const mute = Date.now() - quiet > 6000 && $('sound').checked && /✗ الصوت متوقف/.test($('ready').textContent);
  const say = been ? '' : !has ? (copied ? 'هذا عنوان نافذة المشاهدة. ارجع لصفحة التجهيز واضغط «انسخ الرابط».' : 'الرابط وصل ناقص. من صفحة التجهيز انسخ «الرابط الثاني».') : wrong ? said
    : innerWidth > innerHeight ? 'المقاس مو مضبوط. في إعدادات المصدر اكتب العرض 1080 والارتفاع 1920.' : mute ? 'الصوت متوقف. اضغط على الصورة مرة.' : '';
  note.hidden = !say; if (note.textContent !== say) note.textContent = say;
}

/* ---------- the control page ---------- */
let wire, got = '';
function hear(m) {
  if (m.g) show(m.g, +m.gAt);
  if ((m.k === 'on' || m.k === 'off') && m.n && m.n !== got && timely(m) && now.ready) {
    const $ = id => frame.contentWindow.document.getElementById(id);
    got = m.n; wanted = m.k === 'on'; store.set('laptopOn', wanted ? Date.now() : 0);
    if (!wanted && !$('leave').hidden) $('leave').click();
    tried = 0; since = Date.now(); look();
  }
  wire.send({ k: 'laptop', now: Date.now(), got, g: shown, ...now });
}
const code = tidy(store.get('remote')?.code);
if (code) { wire = line(code, 'game', hear); wire.open().catch(e => console.error(e)); }

frame.addEventListener('load', () => {
  const d = frame.contentDocument;
  if (!d?.getElementById('stage')) return;
  d.head.append(Object.assign(d.createElement('style'), { textContent: 'html,body{background:#000!important}aside,#gear{display:none!important}' }));
  d.body.classList.add('clean');
  frame.classList.add('on');
});
frame.src = GAMES[shown];
setInterval(() => { try { look(); } catch (e) { console.error(e); } }, 1000);
