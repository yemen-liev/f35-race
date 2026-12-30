// The link between the game and the host's second phone (control.html). Both pages are plain files on a web host, so they
// meet at free public MQTT brokers: each page connects to all of them, says everything on all, and hears each message once.
// Everything is sealed under a key made from the code the two phones share. A broker sees a topic of random letters and noise.

export const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt', 'wss://mqtt.eclipseprojects.io/mqtt'];
/** The brokers to meet at. A test on this computer may name its own in the address (?relay=ws://…); anywhere else that is ignored. */
export function relays(loc) {
  const own = /^(localhost|127\.0\.0\.1)$/.test(loc.hostname) ? (new URLSearchParams(loc.search).get('relay') ?? '').split(',').filter(u => /^wss?:\/\//.test(u)) : [];
  return own.length ? own : BROKERS;
}

const enc = new TextEncoder(), dec = new TextDecoder();
const join = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
const random = n => crypto.getRandomValues(new Uint8Array(n));

/* ---------- the code the two phones share ---------- */
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', LONG = 10;       // none that look alike: no I, L, O, 0 or 1
export function newCode() {
  let code = '';
  while (code.length < LONG) for (const b of random(16)) if (b < 248 && code.length < LONG) code += LETTERS[b % 31];      // 248 = 8 × 31: every letter as likely as any other
  return code;
}
/** What was typed or pasted, as the code it means: any case, with or without the dash, also with Arabic digits. '' when it is not a whole code. */
export function tidy(text) {
  const code = [...String(text ?? '').toUpperCase().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))].filter(c => LETTERS.includes(c)).join('');
  return code.length === LONG ? code : '';
}
export const grouped = code => code.slice(0, 5) + '-' + code.slice(5);

/** From the code: the key everything is sealed under, and the name of the place where the two meet. */
export async function keysOf(code) {
  const from = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('f35race second phone 1'), iterations: 150000 }, from, 384));
  return { key: await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']), topic: [...bits.slice(32)].map(b => b.toString(16).padStart(2, '0')).join('') };
}
/** `way` is who speaks, 'g' the game or 'c' the control: what one of them said cannot be played back as the other's. */
export async function seal(key, message, way) {
  const iv = random(12);
  return join(iv, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(way) }, key, enc.encode(JSON.stringify(message)))));
}
/** The message, or null for anything not sealed under this key by that speaker. */
export async function unseal(key, bytes, way) {
  try { return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12), additionalData: enc.encode(way) }, key, bytes.slice(12)))); }
  catch { return null; }
}

/* ---------- whether to listen ---------- */
/** Lets each message through once: the brokers each bring a copy, and a copy played back later is still a copy. */
export class Once {
  constructor(most = 600) { this.most = most; this.seen = new Set(); }
  first(m) {
    if (!m || typeof m.id !== 'string' || !m.id || this.seen.has(m.id)) return false;
    this.seen.add(m.id);
    if (this.seen.size > this.most) this.seen.delete(this.seen.values().next().value);
    return true;
  }
}
/** An order is obeyed only close to the moment it was given, by the listener's own clock. */
export const OLD = 30000;
export const timely = (m, now = Date.now()) => Number.isFinite(m?.at) && Math.abs(now - m.at) <= OLD;

/* ---------- MQTT 3.1.1, as much of it as this needs ---------- */
const text = s => { const b = enc.encode(s); return join(Uint8Array.of(b.length >> 8, b.length & 255), b); };
const pack = (head, ...parts) => {
  const body = join(...parts), long = [];
  let n = body.length;
  do { const d = n % 128; n = Math.floor(n / 128); long.push(n ? d | 128 : d); } while (n);
  return join(Uint8Array.of(head, ...long), body);
};
export const mqtt = {
  connect: (id, alive = 45) => pack(0x10, text('MQTT'), Uint8Array.of(4, 2, alive >> 8, alive & 255), text(id)),      // a clean session, nothing kept at the broker
  subscribe: (n, topic) => pack(0x82, Uint8Array.of(n >> 8, n & 255), text(topic), Uint8Array.of(0)),
  publish: (topic, bytes) => pack(0x30, text(topic), bytes),
  ping: () => Uint8Array.of(0xC0, 0),
  /** The topic and bytes of a PUBLISH that arrived. */
  published(p) { const n = p.body[0] << 8 | p.body[1]; return { topic: dec.decode(p.body.subarray(2, 2 + n)), bytes: p.body.subarray(2 + n + (p.flags & 6 ? 2 : 0)) }; },
};
/** Takes bytes as they come, in whatever pieces, and hands over each whole packet: { type, flags, body }. */
export function reader(each) {
  let held = new Uint8Array(0);
  return bytes => {
    held = held.length ? join(held, bytes) : bytes;
    for (;;) {
      let n = 0, i = 1, times = 1, b;
      do {
        if (i >= held.length) return;
        if (i > 4) throw new Error('not MQTT');
        b = held[i++]; n += (b & 127) * times; times *= 128;
      } while (b & 128);
      if (held.length < i + n) return;
      each({ type: held[0] >> 4, flags: held[0] & 15, body: held.slice(i, i + n) });
      held = held.slice(i + n);
    }
  };
}

/* ---------- the link ---------- */
export class Link {
  /**
   * `role`: 'game' or 'control'; each hears only the other. `hear(message)` gets what the other said, once;
   * `tell(n)` how many brokers it is linked to, whenever that changes.
   */
  constructor({ code, role, brokers = BROKERS, hear, tell = () => {}, Socket = globalThis.WebSocket }) {
    Object.assign(this, { code, brokers, hear, tell, Socket, says: role === 'game' ? 'g' : 'c', hears: role === 'game' ? 'c' : 'g', wires: [], once: new Once(), up: 0, closed: false });
  }
  async open() {
    this.keys = await keysOf(this.code);
    if (!this.closed) for (const url of this.brokers) this.wire(url);
    return this;
  }
  wire(url) {
    const w = { url, tries: 0, ws: null, up: false, timer: 0, beat: 0 };
    this.wires.push(w);
    const again = () => { if (!this.closed) w.timer = setTimeout(w.open, Math.min(15000, 1000 * 2 ** w.tries++) * (.7 + .6 * Math.random())); };
    w.open = () => {
      clearTimeout(w.timer); clearInterval(w.beat);
      if (this.closed) return;
      let ws;
      try { ws = new this.Socket(url, 'mqtt'); } catch { return again(); }
      ws.binaryType = 'arraybuffer';
      w.ws = ws; w.heard = Date.now();
      const read = reader(p => {
        w.heard = Date.now();
        if (p.type === 2) { if (p.body[1] === 0) ws.send(mqtt.subscribe(1, `f35r/${this.keys.topic}/${this.hears}`)); else ws.close(); }       // welcomed: now listen
        else if (p.type === 9) { if (p.body[2] & 128) return ws.close(); w.up = true; w.tries = 0; this.count(); }
        else if (p.type === 3) this.got(mqtt.published(p).bytes);
      });
      ws.onopen = () => ws.send(mqtt.connect('f35' + [...random(12)].map(b => LETTERS[b % 31]).join('')));
      ws.onmessage = e => { try { read(new Uint8Array(e.data)); } catch { ws.close(); } };
      ws.onerror = () => {};
      ws.onclose = () => { if (w.ws !== ws) return; clearInterval(w.beat); w.ws = null; w.up = false; this.count(); again(); };
      // a broker that has gone silent is left and looked for again
      w.beat = setInterval(() => { if (Date.now() - w.heard > (ws.readyState === 1 ? 50000 : 12000)) ws.close(); else if (ws.readyState === 1) ws.send(mqtt.ping()); }, 20000);
    };
    w.open();
  }
  count() {
    const up = this.wires.filter(w => w.up).length;
    if (up !== this.up) { this.up = up; this.tell(up); }
  }
  async got(bytes) {
    const m = await unseal(this.keys.key, bytes, this.hears);
    if (!this.closed && this.once.first(m)) this.hear(m);
  }
  /**
   * Says it on every broker that is linked. Resolves to the message's id; with `id`, says an earlier one again.
   * `by`: a number sends it through one broker only, a different one for each number: the pieces of a file need not travel four times.
   */
  async send(message, id = [...random(9)].map(b => LETTERS[b % 31]).join(''), by) {
    if (!this.keys || this.closed) return id;
    const packet = mqtt.publish(`f35r/${this.keys.topic}/${this.says}`, await seal(this.keys.key, { at: Date.now(), ...message, id }, this.says));
    const up = this.wires.filter(w => w.up && w.ws?.readyState === 1);
    for (const w of Number.isInteger(by) && up.length ? [up[by % up.length]] : up) try { w.ws.send(packet); } catch { /* it closes by itself */ }
    return id;
  }
  /** The phone was away or offline: look for the brokers now rather than after the wait. */
  wake() { for (const w of this.wires) if (!w.ws) { w.tries = 0; w.open(); } }
  close() {
    this.closed = true;
    for (const w of this.wires) { clearTimeout(w.timer); clearInterval(w.beat); const ws = w.ws; w.ws = null; w.up = false; try { ws?.close(); } catch { /* gone already */ } }
    this.count();
  }
}
