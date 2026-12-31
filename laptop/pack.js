// What a stream link carries after its #: the account, its Euler Stream key, the code of the control page, and what the host
// has set in the game on this device. A browser never sends that part of an address to any server.
export const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('f35race.' + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('f35race.' + k, JSON.stringify(v)); return true; } catch { return false; } },
};

const some = o => o && typeof o === 'object' && Object.keys(o).length ? o : undefined;
const won = o => some(Object.fromEntries(Object.entries(o ?? {}).filter(([, n]) => n > 0)));
const KEPT = ['settings', 'starters', 'gifts2', 'icons', 'songs', 'sound', 'engine', 'mix.fx', 'mix.song'];

/** The host's settings and the levels of the countries, as the game keeps them on this device; null when there are none. */
export function gather() {
  const own = {}, real = store.get('real');                         // `real`: the true record, set aside while a rehearsal runs
  for (const k of KEPT) { const v = store.get(k); if (v !== null) own[k] = v; }
  if (store.get('levels3')) { own.xp = won(real?.xp ?? store.get('xp')); own.wins = won(real?.wins ?? store.get('wins')); }
  if (!store.get('points3')) delete own.settings;                  // written by an older game, in points that count differently now
  return some(JSON.parse(JSON.stringify(own))) ?? null;
}

/** Puts them where the game reads them. A level never goes down: of the one here and the one that came, the higher stays. */
export function apply(own) {
  const best = (a, b) => { const out = { ...a }; for (const [k, n] of Object.entries(b ?? {})) if (Number.isFinite(n)) out[k] = Math.max(out[k] ?? 0, n); return out; };
  for (const k of KEPT) if (own[k] !== undefined) store.set(k, own[k]);
  for (const k of ['coin20', 'points2', 'points3', 'levels3']) store.set(k, true);
  const real = store.get('real');
  store.set('xp', best(store.get('xp'), own.xp)); store.set('wins', best(store.get('wins'), own.wins));
  if (real) store.set('real', { ...real, xp: best(real.xp, own.xp), wins: best(real.wins, own.wins) });
}

const letters = bytes => btoa(Array.from(bytes, b => String.fromCharCode(b)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const bytes = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const through = async (data, way) => new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(way)).arrayBuffer());

export async function pack({ user, key, code, own }) {
  const q = new URLSearchParams({ u: user, k: key, c: code });
  if (own) {
    const plain = new TextEncoder().encode(JSON.stringify(own));
    q.set('s', globalThis.CompressionStream ? 'z' + letters(await through(plain, new CompressionStream('deflate-raw'))) : 'p' + letters(plain));
  }
  return q.toString();
}

/** What pack() wrote, or null when it is not a whole link. `s` is given back as it came, to tell a new link from the same one. */
export async function unpack(text) {
  const q = new URLSearchParams(text.replace(/^[#?]/, '')), user = q.get('u'), key = q.get('k'), s = q.get('s');
  if (!user || !key) return null;
  let own = null;
  if (s) try {
    const raw = bytes(s.slice(1));
    own = JSON.parse(new TextDecoder().decode(s[0] === 'z' ? await through(raw, new DecompressionStream('deflate-raw')) : raw));
  } catch { /* the settings were cut short: the stream itself still works */ }
  return { user, key, code: q.get('c') ?? '', own, s };
}

/** The account as TikTok knows it, out of whatever was pasted; '' when it is not one. */
export function account(text) {
  const user = String(text).trim().replace(/^.*tiktok\.com\//, '').replace(/^@/, '').replace(/[/?].*$/, '');
  return /^[\w.]{2,30}$/.test(user) ? user : '';
}
