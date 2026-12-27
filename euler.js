// Reads a TikTok LIVE straight from the browser through Euler Stream's WebSocket service,
// for phones, where server.js cannot run. The viewer's own API key stays on their device.
import { fromComment, fromGift, fromLike } from './events.js';

const MAP = { WebcastChatMessage: fromComment, WebcastLikeMessage: fromLike, WebcastGiftMessage: fromGift };
// close code -> [message, seconds before trying again, or 0 to stop]
const CODES = {
  4005: ['انتهى البث.', 0],
  4400: ['اسم الحساب غير صحيح.', 0],
  4401: ['المفتاح غير صحيح. انسخه كاملاً من موقع eulerstream.com.', 0],
  4403: ['المفتاح لا يسمح بهذا الاتصال.', 0],
  4404: ['البث غير مفتوح الآن. ابدأ البث أولاً.', 20],
  4429: ['عدد الاتصالات تجاوز حد المفتاح.', 60],
};

const seen = new Set();   // ids of messages already counted: a reconnect may send some again
function fresh(data) {
  const id = data?.common?.msgId ?? data?.msgId;
  if (!id) return true;
  if (seen.has(id)) return false;
  seen.add(id);
  if (seen.size > 5000) seen.delete(seen.values().next().value);
  return true;
}

/** One frame is either a bundle {messages:[...]} or a single {type, data}. */
export function readFrame(text) {
  let frame;
  try { frame = JSON.parse(text); } catch { return []; }
  const list = Array.isArray(frame?.messages) ? frame.messages : [frame];
  return list.map(m => MAP[m?.type] && fresh(m.data) ? MAP[m.type](m.data ?? {}) : null).filter(Boolean);
}

export class EulerLink {
  constructor(onEvent, onStatus, Socket = globalThis.WebSocket) { Object.assign(this, { onEvent, onStatus, Socket, tries: 0, patience: 120 }); }

  connect(user, key) {
    this.close();
    this.user = user;
    this.tries = 0;
    this.patience = 120;
    this.open(user, key);
  }

  open(user, key) {
    this.onStatus({ state: 'connecting', user, message: '' });
    const query = new URLSearchParams({ uniqueId: user, apiKey: key, 'features.schemaVersion': 'v3' });
    let ws, up = false, settle;
    const ready = () => { if (up || this.ws !== ws) return; up = true; this.tries = 0; this.onStatus({ state: 'connected', user, message: '' }); };
    const fail = (message, wait) => {
      clearTimeout(settle);
      if (this.ws !== ws) return;
      this.ws = null;
      clearTimeout(this.silence);
      if (!wait) return this.onStatus({ state: message === CODES[4005][0] ? 'ended' : 'failed', user, message });
      this.onStatus({ state: 'retrying', user, message: `${message} إعادة المحاولة بعد ${wait} ثانية.` });
      this.timer = setTimeout(() => this.open(user, key), wait * 1000);
    };
    try { ws = this.ws = new this.Socket('wss://ws.eulerstream.com?' + query); }
    catch { ws = this.ws; return fail('المتصفح منع الاتصال.', 0); }
    // a refusal arrives as a close right after opening, so wait for data or a quiet moment
    // a phone that changes network may never hear that its link died, so long silence means: link again
    const listen = () => { clearTimeout(this.silence); this.silence = setTimeout(() => {
      if (this.ws !== ws) return;
      this.patience = Math.min(900, this.patience * 2);
      this.close();
      this.open(user, key);
    }, this.patience * 1000); };
    ws.onopen = () => { listen(); settle = setTimeout(ready, 4000); };
    ws.onmessage = e => { if (this.ws !== ws) return; this.patience = 120; listen(); const list = readFrame(e.data); if (list.length) ready(); for (const ev of list) try { this.onEvent(ev); } catch (err) { console.error(err); } };      // one odd event must not lose the rest of its bundle
    ws.onclose = e => {
      const [message, wait] = CODES[e.code] ?? ['انقطع الاتصال.', Math.min(60, 5 * 2 ** this.tries++)];
      fail(message, wait);
    };
  }

  close() {
    clearTimeout(this.timer); clearTimeout(this.silence);
    const old = this.ws;
    this.ws = null;
    if (old) { old.onopen = old.onmessage = old.onclose = null; old.close(); }
  }
}
