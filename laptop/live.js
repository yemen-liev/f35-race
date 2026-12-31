// The picture alone, for a streaming program on a computer: the game itself, as it is at its own address, with no panel beside it.
// The link brings everything it needs, so nothing has to be typed or touched in there. The control page on the phone does the rest.
import { apply, store, unpack } from './pack.js';

// Some programs drop what comes after the # of a link. The second link of the page that makes them says it after a ? as well.
const given = await unpack(location.hash) ?? await unpack(location.search), copied = location.search === '?window', frame = document.getElementById('game'), note = document.getElementById('note');
if (given) history.replaceState(null, '', location.pathname + '?window');      // the key does not stay in sight in an address bar; and whoever copies the address from there is told it is not the link
if (given) {
  store.set('user', given.user); store.set('key', given.key);
  if (given.code) store.set('remote', { on: true, code: given.code });
  if (given.own && store.get('laptop') !== given.s) { apply(given.own); store.set('laptop', given.s); }      // once for each link: what the race has earned since is not undone
}

const AGAIN = 45e3, LATER = 300e3, LONG = 7200e3;      // between tries while no stream is on, and after two hours of that
let tried = 0, been = false, since = Date.now(), quiet = 0;

function look() {
  const w = frame.contentWindow, $ = id => w.document.getElementById(id);
  if (!w.game || !$('wait').hidden) return;                          // still loading
  if (!quiet) { quiet = Date.now(); w.dispatchEvent(new w.Event('pointerup')); }       // sound: a streaming program lets a page play without a touch
  const on = $('status').className === 'ok', idle = $('leave').hidden, said = $('status').textContent;
  if (on) { been = true; since = Date.now(); }
  const wrong = idle && tried && /المفتاح|اسم الحساب|اسم المستخدم|الصق/.test(said);       // trying again would not help
  if (idle && !wrong && $('user').value && $('key').value && Date.now() - tried > (Date.now() - since < LONG ? AGAIN : LATER)) { tried = Date.now(); $('join').requestSubmit(); }
  const mute = Date.now() - quiet > 6000 && $('sound').checked && /✗ الصوت متوقف/.test($('ready').textContent);
  const say = been ? '' : !$('user').value || !$('key').value ? (copied ? 'هذا عنوان نافذة المشاهدة. ارجع لصفحة التجهيز واضغط «انسخ الرابط».' : 'الرابط وصل ناقص. من صفحة التجهيز انسخ «الرابط الثاني».') : wrong ? said
    : innerWidth > innerHeight ? 'المقاس مو مضبوط. في إعدادات المصدر اكتب العرض 1080 والارتفاع 1920.' : mute ? 'الصوت متوقف. اضغط على الصورة مرة.' : '';
  note.hidden = !say; if (note.textContent !== say) note.textContent = say;
}

frame.addEventListener('load', () => {
  const d = frame.contentDocument;
  if (!d?.getElementById('stage')) return;
  d.head.append(Object.assign(d.createElement('style'), { textContent: 'html,body{background:#000!important}aside,#gear{display:none!important}' }));
  d.body.classList.add('clean');
  frame.classList.add('on');
});
frame.src = '../index.html';
setInterval(() => { try { look(); } catch (e) { console.error(e); } }, 1000);
