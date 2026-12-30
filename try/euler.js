// Reads a TikTok LIVE straight from the browser through Euler Stream's WebSocket service,
// for phones, where server.js cannot run. The viewer's own API key stays on their device.
import { fromComment, fromGift, fromLike, fromMember, fromPenalty, fromRoom } from './events.js';

const MAP = { WebcastChatMessage: fromComment, WebcastLikeMessage: fromLike, WebcastGiftMessage: fromGift, WebcastRoomUserSeqMessage: fromRoom, WebcastMemberMessage: fromMember,
  WebcastControlMessage: fromPenalty, WebcastPerceptionMessage: fromPenalty, WebcastAccessRecallMessage: fromPenalty };
// close code -> [message, seconds before trying again, or 0 to stop]
const CODES = {
  4005: ['انتهى البث.', 20],
  4400: ['اسم الحساب غير صحيح.', 0],
  4401: ['المفتاح غير صحيح. انسخه كاملاً من موقع eulerstream.com.', 0],
  4403: ['المفتاح لا يسمح بهذا الاتصال.', 0],
  4404: ['البث غير مفتوح الآن. ابدأ البث أولاً.', 20],
  4429: ['عدد الاتصالات تجاوز حد المفتاح.', 60],
};

const AGAIN = [1, 2, 5, 10, 20, 40, 60];    // seconds before each new try: a gift sent while the link is down is lost, so the first ones come at once
const OVER = 600e3;                         // a stream that ended may start again: it is waited for this long

/** What TikTok wrote about the last gifts, without anyone's name, to find out why one was not counted. */
export const raw = [];
const nobody = new Map();
function note(d, ev) {
  const g = d.gift ?? d.giftDetails ?? {}, who = String(d.user?.id ?? d.user?.displayId ?? '');
  if (!nobody.has(who)) nobody.set(who, nobody.size + 1);
  raw.push([new Date().toISOString().slice(11, 19), 'v' + nobody.get(who), g.name ?? g.giftName, d.giftId, 'x' + d.repeatCount, 'batch ' + d.groupCount, 'combo ' + d.comboCount, 'end ' + d.repeatEnd, 'type ' + (g.type ?? g.giftType), 'coins ' + g.diamondCount, 'group ' + String(d.groupId ?? '').slice(-6), 'msg ' + String(d.common?.msgId ?? d.msgId ?? '').slice(-6), 'counted ' + (ev?.coins ?? 0)].join(' | '));
  if (raw.length > 300) raw.shift();
}

const LIGHT = new Set(['WebcastMemberMessage', 'WebcastControlMessage', 'WebcastPerceptionMessage', 'WebcastAccessRecallMessage']);      // not remembered: they would push the gifts out of the memory below
const seen = new Set();   // ids of messages already counted: a reconnect may send some again
export function fresh(data) {
  const id = String(data?.common?.msgId ?? data?.msgId ?? '');
  if (!id || id === '0') return true;
  if (seen.has(id)) return false;
  seen.add(id);
  if (seen.size > 5000) seen.delete(seen.values().next().value);
  return true;
}

/** The latest messages counted, to be kept with the race. */
export const counted = () => [...seen].slice(-400);
export const recount = list => { for (const id of list ?? []) seen.add(id); };

/** One frame is either a bundle {messages:[...]} or a single {type, data}. */
export function readFrame(text) {
  let frame;
  // long numbers lose their last digits when read, and two messages would look like one: they are read as text
  try { frame = JSON.parse(text.replace(/(":\s*)(\d{16,})(?=\s*[,}])/g, '$1"$2"')); } catch { try { frame = JSON.parse(text); } catch { return []; } }
  const list = Array.isArray(frame?.messages) ? frame.messages : [frame];
  return list.map(m => {
    try {
      if (!MAP[m?.type]) return null;
      const numbered = m.type === 'WebcastGiftMessage' && !/^0?$/.test(m.data?.groupId ?? '') && Number((m.data.gift ?? m.data.giftDetails)?.type ?? 1) === 1;      // a numbered streak is told apart by its own count
      const ev = numbered || LIGHT.has(m.type) || fresh(m.data) ? MAP[m.type](m.data ?? {}) : null;
      if (m.type === 'WebcastGiftMessage') try { note(m.data ?? {}, ev); } catch { /* only a record: the gift counts all the same */ }
      return ev;
    } catch (e) { console.error(e); return null; }               // one odd message must not lose the rest of its bundle
  }).filter(Boolean);
}

export class EulerLink {
  constructor(onEvent, onStatus, Socket = globalThis.WebSocket) { Object.assign(this, { onEvent, onStatus, Socket, tries: 0, patience: 45, gap: 0 }); }

  connect(user, key) {
    this.close();
    this.user = user;
    this.key = key;
    this.tries = this.over = this.gap = 0;
    this.patience = 45;
    this.open(user, key);
  }

  open(user, key) {
    this.onStatus({ state: 'connecting', user, message: '' });
    const query = new URLSearchParams({ uniqueId: user, apiKey: key, 'features.schemaVersion': 'v3' });
    let ws, up = false, settle;
    const ready = () => { if (up || this.ws !== ws) return; up = true; this.tries = this.over = 0; this.onStatus({ state: 'connected', user, message: '' }); };
    const fail = (message, wait) => {
      clearTimeout(settle);
      if (this.ws !== ws) return;
      this.ws = null;
      clearTimeout(this.silence);
      if (!wait) return this.onStatus({ state: message === CODES[4005][0] ? 'ended' : 'failed', user, message });
      this.onStatus({ state: 'retrying', user, message: `${message} إعادة المحاولة بعد ${wait} ثانية.` });
      this.timer = setTimeout(() => { this.timer = null; this.open(user, key); }, wait * 1000);
    };
    try { ws = this.ws = new this.Socket('wss://ws.eulerstream.com?' + query); }
    catch { ws = this.ws; return fail('المتصفح منع الاتصال.', 0); }
    // a refusal arrives as a close right after opening, so wait for data or a quiet moment
    // a phone that changes network may never hear that its link died, so long silence means: link again
    // how long is told from this stream itself: a quiet room is not a dead link
    const listen = () => { this.heard = Date.now(); clearTimeout(this.silence); this.silence = setTimeout(() => {
      if (this.ws !== ws) return;
      this.patience = Math.min(900, this.patience * 2);
      this.close();
      this.open(user, key);
    }, this.patience * 1000); };
    ws.onopen = () => { listen(); settle = setTimeout(ready, 4000); };
    ws.onmessage = e => { if (this.ws !== ws) return; this.gap = Math.max(this.gap, Date.now() - this.heard); this.patience = Math.min(900, Math.max(45, this.gap / 500)); listen(); const list = readFrame(e.data); if (list.length) ready(); for (const ev of list) try { this.onEvent(ev); } catch (err) { console.error(err); } };      // one odd event must not lose the rest of its bundle
    ws.onclose = e => {
      let [message, wait] = CODES[e.code] ?? ['انقطع الاتصال.', AGAIN[Math.min(this.tries++, AGAIN.length - 1)]];
      if (e.code === 4005) this.over ||= Date.now();
      if (this.over && [4005, 4404].includes(e.code) && Date.now() - this.over > OVER) [message, wait] = CODES[4005], wait = 0;
      fail(message, wait);
    };
  }

  /** The phone is back on a network, or the game back on the screen: no waiting for the next try, nor for a link that may have died. */
  wake(quiet = 0) {
    if (!this.user || !(this.ws ? Date.now() - this.heard > quiet : this.timer)) return;
    this.close();
    this.open(this.user, this.key);
  }

  close() {
    clearTimeout(this.timer); this.timer = null; clearTimeout(this.silence);
    const old = this.ws;
    this.ws = null;
    if (old) { old.onopen = old.onmessage = old.onclose = null; old.close(); }
  }
}
