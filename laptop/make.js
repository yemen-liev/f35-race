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

async function make() {
  const user = account($('user').value), key = $('key').value.trim();
  for (const id of ['made', 'how', 'phone']) $(id).hidden = true;
  if (!user) return say('اكتب اسم المستخدم بالإنجليزية كما يظهر في حسابك.', 'bad');
  if (!key) return say('الصق مفتاح Euler Stream أولاً.', 'bad');
  $('user').value = user;
  store.set('user', user); store.set('key', key); store.set('laptopCode', code);
  const own = gather(), link = new URL('live.html', location.href.split(/[?#]/)[0]).href + '#' + await pack({ user, key, code, own });
  $('link').value = $('open').href = link;
  $('with').textContent = own?.xp ? 'ومعه إعداداتك وليفل الدول من هذا الجهاز.' : own ? 'ومعه إعداداتك من هذا الجهاز.' : '';
  $('panel').href = new URL('../control.html', location.href).href;
  $('code').textContent = grouped(code);
  for (const id of ['made', 'how', 'phone']) $(id).hidden = false;
  check(user, key);
}
$('form').addEventListener('submit', e => { e.preventDefault(); make(); });
$('copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('link').value); $('copy').textContent = '✓ انتسخ'; setTimeout(() => { $('copy').textContent = 'انسخ الرابط'; }, 2500); }
  catch { $('link').focus(); $('link').select(); $('copy').textContent = 'انسخه من المربع'; }
});
if ($('user').value && $('key').value) make();
