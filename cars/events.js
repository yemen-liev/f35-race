// Turns TikTok LIVE messages into the three events the game understands.
// Field names differ between versions of tiktok-live-connector, so both are read:
// 2.6 sends content / count / gift, earlier ones comment / likeCount / giftDetails.

const combos = new Map(); // running gift streaks: key -> how many were already counted, when, and whether it was closed
const STREAK = 15000;      // ms of silence after which the same key is a new streak, where TikTok gave the streak no number
const prices = new Map();  // gift -> [coins, name, streaks]: a message may come without its gift's details
const people = new Map();  // every sign of a viewer -> the one the game knows them by: one message carries a number, another only a name

const trim = (map, most) => { if (map.size > most) map.delete(map.keys().next().value); };
const number = x => { const s = String(x ?? ''); return s === '0' ? '' : s; };

// pictures come only from TikTok's own picture servers
function picture(data, g) {
  const im = g.image ?? g.icon ?? {};
  return ours([data.giftPictureUrl, g.giftPictureUrl, im.giftPictureUrl, im.urlList, im.url, im.mUrls, im.urls]);
}
const faceOf = u => ours([u.avatarThumb, u.avatarMedium, u.avatarLarge, u.profilePicture, u.profilePictureUrl].flatMap(a => a?.urlList ?? a?.url ?? a?.urls ?? a ?? []));
function ours(list) {
  return list.flat().find(u => typeof u === 'string' && /^https:\/\/[\w.-]+\.(tiktokcdn(-\w+)?|ibyteimg)\.com\//.test(u)) ?? '';
}

function who(data) {
  const u = data.user ?? {};
  const signs = [number(u.id) || number(u.userId), u.displayId || u.uniqueId || ''].map(String), keys = [signs[0], signs[1] && '@' + signs[1]].filter(Boolean);
  const [id] = signs, alias = people.get('@' + signs[1]);
  const rec = (id ? people.get(id) ?? (alias && (!alias.id || alias.id === id) ? alias : null) : alias) ?? { user: signs.find(Boolean) ?? '', id: '' };
  if (id) rec.id = id;
  const user = rec.user;
  for (const k of keys) { people.delete(k); people.set(k, rec); trim(people, 20000); }
  // a name of nothing but invisible characters would be saluted as an empty line
  const shown = [u.nickname, u.displayId, u.uniqueId].map(n => String(n ?? '').replace(/[\p{Cf}\p{Zl}\p{Zp}\u3164\u115f\u1160\uffa0]/gu, '').replace(/\s+/g, ' ').trim()).find(Boolean) ?? 'مشاهد';
  const face = faceOf(u);
  return user ? { user, name: [...shown].slice(0, 24).join(''), ...(face && { face }) } : null;
}

export function fromComment(data) {
  const w = who(data), text = data.content ?? data.comment;
  return w && text ? { type: 'comment', ...w, text: String(text).slice(0, 200) } : null;
}

export function fromLike(data) {
  const w = who(data), count = Number(data.count ?? data.likeCount ?? 0);
  return w && count > 0 && Number.isFinite(count) ? { type: 'like', ...w, count } : null;
}

/** How many are watching now, and how many have come in altogether: TikTok says so every few seconds. Not an event of the race. */
export function fromRoom(data) {
  const n = Number(data.viewerCount ?? data.total);
  return Number.isFinite(n) && n >= 0 ? { type: 'room', viewers: Math.round(n), ...(Number(data.totalUser) > 0 && { total: Number(data.totalUser) }) } : null;
}

/** Somebody came in, and from where: the For You page (true), anywhere else (false), or not told (null). */
export function fromMember(data) {
  if (![undefined, 0, 1, 'MEMBER_MESSAGE_ACTION_UNKNOWN', 'MEMBER_MESSAGE_ACTION_ENTER'].includes(data.action)) return null;
  const from = String(data.clientEnterSource ?? '').toLowerCase();
  return { type: 'join', from, feed: !from ? null : /follow/.test(from) ? false : /hot|for_?you|recommend|live_merge|feed/.test(from) };
}

// what TikTok can do to a stream, by its number and by its name
const PENALTY = { 1: 'stop', 3: 'hidden', 4: 'ban', 70: 'few' }, NAMED = [[/INTERRUPT_ROOM/, 'stop'], [/(^|_|ID)NR$/, 'hidden'], [/BAN_WEBCAST/, 'ban'], [/VIEWER_LIMIT/, 'few']];
/** TikTok's own word about a penalty: its kind, its reason, and when it ends (ms; 0: not told). Or that the stream was suspended. */
export function fromPenalty(data) {
  const p = data.punishInfo, id = p?.punishTypeId, action = data.action;
  const kind = p && (PENALTY[id] ?? NAMED.find(([r]) => r.test(String(id)))?.[1] ?? (Number(id) > 0 || p.punishReason || p.showReason ? 'other' : ''));
  if (!kind) return action === 4 || /SUSPENDED/.test(String(action)) ? { type: 'penalty', kind: 'stop', reason: '', end: 0 } : null;
  const when = [p.endTimeV2, p.endTime].map(Number).find(n => n > 1e9) ?? 0, long = Number(p.duration);
  return { type: 'penalty', kind, reason: String(p.showReason || p.punishReason || '').slice(0, 160), end: when ? (when > 1e12 ? when : when * 1000) : long > 0 && long < 1e8 ? Date.now() + long * 1000 : 0 };
}

/** A streak repeats with a growing count, so only the new gifts in it are passed on. */
export function fromGift(data) {
  const w = who(data), g = data.gift ?? data.giftDetails ?? {}, id = number(data.giftId) || number(g.id) || number(g.giftId);
  if (!w || !(id || g.name || g.giftName)) return null;
  const known = prices.get(id), coins = Number(g.diamondCount) || known?.[0] || 1, name = String(g.name || g.giftName || known?.[1] || 'هدية');       // a gift is never worth nothing
  const group = number(data.groupId), kind = g.type ?? g.giftType ?? known?.[2], streaks = kind === undefined ? !!group : Number(kind) === 1;
  if (id && Number(g.diamondCount) > 0) { prices.set(id, [coins, name, streaks ? 1 : 0]); trim(prices, 1000); }
  let count = Math.max(1, Number(data.repeatCount) || 1);
  if (streaks) {
    // TikTok numbers most streaks. Without a number, a count that starts again, or one after the closing message, is a new streak
    const key = [w.user, id || name, group].join('|'), was = combos.get(key), at = Date.now(), end = data.repeatEnd === true || Number(data.repeatEnd) > 0;
    if (end && was && !was.end && !(Number(data.repeatCount) > 0)) count = was.n;
    const gap = was ? at - was.at : 0;
    const same = was && (group || (was.end ? gap < STREAK && (end ? count === was.n : count > 1 && count <= was.n)
      : gap < 90000 && (count > was.n || (count === was.n && (end || gap < STREAK)) || (count > 1 && gap < STREAK)))), seen = same ? was.n : 0;
    combos.delete(key);
    combos.set(key, { n: Math.max(seen, count), at, end: end || !!(same && was.end) });
    trim(combos, 5000);
    count -= seen;
  }
  return count > 0 && Number.isFinite(coins * count) ? { type: 'gift', ...w, coins: coins * count, gift: name, id, price: coins, pic: picture(data, g) } : null;
}

/** The streaks still running, to be kept with the race: after the page was closed they go on from where they were. */
export const streaks = () => [...combos].filter(([, c]) => Date.now() - c.at < 90000);
export const resume = list => { for (const [k, c] of list ?? []) if (!combos.has(k)) combos.set(k, c); };
