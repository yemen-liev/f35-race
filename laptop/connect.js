// On the control page: links the game to the stream when the game is the picture on the laptop (live.js), where nothing can be pressed.
// The page knows nothing of this. Where no laptop answers, nothing of it is ever seen, and after a while nobody is asked any more.
import { line } from './line.js';

const $ = id => document.getElementById(id), el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const mine = k => { try { return JSON.parse(localStorage.getItem('f35race.control.' + k)); } catch { return null; } }, keep = (k, v) => { try { localStorage.setItem('f35race.control.' + k, JSON.stringify(v)); } catch { /* found again next time */ } };

// The account is not asked for here: it came to the laptop inside its link.
document.head.append(el('style', { textContent: `
#air{margin-top:10px;min-height:52px;border-radius:15px;background:none;border:1px solid var(--gold);color:var(--gold-hi);font-size:18px;padding:6px 12px 2px;width:100%}#air.off{min-height:40px;border-color:var(--line);color:var(--muted);font-size:15px}
#airSaid{font-size:13.5px;line-height:1.5;color:var(--amber);text-align:center;margin-top:8px}#airSaid:empty{display:none}` }));
const button = el('button', { id: 'air', type: 'button', hidden: true }), said = el('p', { id: 'airSaid', role: 'status' });
button.dataset.own = said.dataset.own = 1;                          // the page itself dims every other button when the game is silent
$('onair').after(button, said);

let wire = null, code = '', state = null, heard = 0, skew = 0, began = 0, busy = null, sure = 0;
/** The game chosen at the top of the page, and when: the laptop shows the one chosen last, whichever phone chose it. */
const chosen = () => ({ g: mine('game') === 'horses' ? 'horses' : 'f35', gAt: +mine('gameAt') || 0 }), hello = () => wire?.send({ k: 'hello', ...chosen() });
const there = () => state && Date.now() - heard < 9000;

function follow() {                                 // the code this page is linked by, whenever it changes
  const now = mine('code') || '';
  if (now !== code) { wire?.close(); wire = null; code = now; state = null; heard = 0; began = Date.now(); }
  if (!code) return paint();
  const known = mine('laptop') === code, look = known || Date.now() - began < 25000;
  if (look && !wire) { const mineNow = wire = line(code, 'control', m => { if (wire === mineNow) hear(m); }, n => { if (n) hello(); }); wire.open().catch(() => {}); }
  else if (!look && wire) { wire.close(); wire = null; }          // no laptop: the phone's own game is the one controlled
  else if (!document.hidden) hello();
  paint();
}
function hear(m) {
  if (m.k !== 'laptop') return;
  state = m; heard = Date.now(); skew = m.now - heard; keep('laptop', code);
  if (busy && m.got === busy.n) busy = null;
  paint();
}
/** Says it until the laptop has answered, for twelve seconds at most. */
async function order(k) {
  const message = { k, n: Math.random().toString(36).slice(2) }, at = Date.now();
  busy = { n: message.n, k }; paint();
  while (busy?.n === message.n && Date.now() - at < 12000) { wire?.send({ ...message, ...chosen(), at: Date.now() + skew }); await new Promise(r => setTimeout(r, 1500)); }
  if (busy?.n === message.n) { busy = null; said.textContent = 'ما وصل الأمر للابتوب. حاول مرة ثانية.'; said.dataset.until = Date.now() + 5000; }
  paint();
}
function paint() {
  const on = there(), s = state;
  button.hidden = !on; if (!on) { if (!(said.dataset.until > Date.now())) said.textContent = ''; return; }
  const cut = s.on || s.wanted && s.has && !s.wrong, stop = Date.now() < sure;
  button.className = cut && !busy ? 'off' : ''; button.disabled = !!busy || !s.ready || !!s.g && s.g !== chosen().g; button.dataset.does = cut ? 'off' : 'on';
  button.textContent = s.g && s.g !== chosen().g ? 'جاري تبديل اللعبة في اللابتوب…' : !s.ready ? 'اللعبة تتحمّل في اللابتوب…' : busy ? (busy.k === 'on' ? 'جاري الاتصال…' : 'جاري قطع الاتصال…') : cut ? (stop ? 'اضغط مرة ثانية لقطع الاتصال' : s.on ? 'اقطع الاتصال بالبث' : 'وقّف المحاولة') : 'اتصل بالبث';
  if (said.dataset.until > Date.now()) return;
  const why = s.on || busy || /^جاري/.test(s.said) || $('onair').textContent.includes(s.said) ? '' : s.said;      // the page says most of it itself, above the button
  said.textContent = s.wrong && !busy ? `${why} عدّله في صفحة اللابتوب، والصق الرابط الجديد.`.trim() : why;
}
button.addEventListener('click', () => {
  if (!there() || busy) return;
  if (button.dataset.does === 'off') { if (state.on && Date.now() > sure) { sure = Date.now() + 3000; paint(); setTimeout(paint, 3100); return; } sure = 0; return order('off'); }
  if (!state.has) { said.textContent = 'الحساب ما وصل مع الرابط. افتح صفحة اللابتوب، وجهّز الرابط والصقه من جديد.'; said.dataset.until = Date.now() + 9000; return; }
  order('on');
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) { began = Date.now(); wire?.wake(); follow(); } });
setInterval(follow, 2500); setInterval(paint, 1000); follow();
