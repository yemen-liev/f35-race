// Makes the stream link out of what the host types here, or out of what the game already keeps on this device.
import { account, gather, pack, store } from './pack.js';
import { grouped, newCode, tidy } from '../remote.js';
import { EulerLink } from '../euler.js';

const $ = id => document.getElementById(id);
const say = (text, how = '') => { $('said').textContent = text; $('said').className = how; };
$('user').value = store.get('user') ?? ''; $('key').value = store.get('key') ?? '';

// the code a control phone is already linked by stays, so that phone has nothing to change
let paired = ''; try { paired = JSON.parse(localStorage.getItem('f35race.control.code')); } catch { /* none on this device */ }
const code = tidy(store.get('remote')?.code) || tidy(paired) || tidy(store.get('laptopCode')) || newCode();

/** Asks Euler Stream once. No stream on the air is the right answer too: the name and the key were accepted. */
let test;
function check(user, key) {
  test?.close();
  say('أتأكد من الحساب والمفتاح…');
  const mine = test = new EulerLink(() => {}, ({ state, message }) => {
    if (test !== mine || state === 'connecting') return;
    clearTimeout(late); queueMicrotask(() => mine.close());
    if (state === 'connected') say('✓ الحساب والمفتاح شغّالين، والبث مفتوح الآن.', 'ok');
    else if (/البث غير مفتوح|انتهى البث/.test(message)) say('✓ الحساب والمفتاح شغّالين.', 'ok');
    else if (/اسم الحساب|المفتاح غير صحيح|المفتاح لا يسمح/.test(message)) say(message, 'bad');
    else say('ما قدرت أتأكد من المفتاح الآن. الرابط جاهز وتقدر تجربه.', 'bad');
  });
  const late = setTimeout(() => { if (test === mine) { mine.close(); say('ما قدرت أتأكد من المفتاح الآن. الرابط جاهز وتقدر تجربه.', 'bad'); } }, 12000);
  mine.connect(user, key);
}

/** The square a phone's camera reads: the address of the control page with its code. */
function square(text) {
  const q = globalThis.qrcode?.(0, 'M'); if (!q) return;
  q.addData(text); q.make();
  const n = q.getModuleCount(), all = n + 8; let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
  $('qr').innerHTML = `<svg viewBox="0 0 ${all} ${all}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${all}v${all}H0z"/><path fill="#1a110b" d="${d}"/></svg>`;
}

// A window of its own in the shape of a phone, as tall as this screen allows: the game at the left, the control page beside it.
const tall = Math.max(560, Math.min(960, screen.availHeight - 110)), across = Math.round(tall * 9 / 16);
for (const [id, name, w, left] of [['open', 'f35game', across, 20], ['board', 'f35control', 430, across + 60]]) $(id).addEventListener('click', e => {
  if (innerWidth <= 560) return;                                     // on a phone it opens as any page
  const win = window.open($(id).href, name, `popup=yes,width=${w},height=${tall},left=${left},top=20`);
  if (win) { e.preventDefault(); win.focus(); }
});

let second = '';
async function make() {
  const user = account($('user').value), key = $('key').value.trim();
  for (const id of ['made', 'how', 'phone']) $(id).hidden = true;
  if (!user) return say('اكتب اسم المستخدم بالإنجليزية كما يظهر في حسابك.', 'bad');
  if (!key) return say('الصق مفتاح Euler Stream أولاً.', 'bad');
  $('user').value = user;
  store.set('user', user); store.set('key', key); store.set('laptopCode', code);
  const own = gather(), link = new URL('live.html', location.href.split(/[?#]/)[0]).href + '#' + await pack({ user, key, code, own });
  $('link').value = $('open').href = link; second = link.replace('#', '?');
  $('with').textContent = own?.xp ? 'ومعه إعداداتك وليفل الدول من هذا الجهاز.' : own ? 'ومعه إعداداتك من هذا الجهاز.' : '';
  const panel = new URL('../control.html', location.href).href;
  $('panel').href = panel; $('board').href = `${panel}#${code}`;      // the control page takes the code from its address and keeps it
  square(`${panel}#${code}`);
  $('code').textContent = grouped(code);
  for (const id of ['made', 'how', 'phone']) $(id).hidden = false;
  check(user, key);
}
$('form').addEventListener('submit', e => { e.preventDefault(); make(); });
for (const [id, name, text] of [['copy', 'انسخ الرابط', () => $('open').href], ['copy2', 'انسخ الرابط الثاني', () => second]]) $(id).addEventListener('click', async () => {
  $('link').value = text();
  try { await navigator.clipboard.writeText(text()); $(id).textContent = '✓ انتسخ'; setTimeout(() => { $(id).textContent = name; }, 2500); }
  catch { $('link').focus(); $('link').select(); $(id).textContent = 'انسخه من المربع'; }
});
if ($('user').value && $('key').value) make();
