// Turns TikTok LIVE messages into the three events the game understands.
// Field names differ between versions of tiktok-live-connector, so both are read:
// 2.6 sends content / count / gift, earlier ones comment / likeCount / giftDetails.

const combos = new Map(); // running gift streaks: key -> how many were already counted

// the gift's own picture, only from TikTok's picture servers
function picture(data, g) {
  const im = g.image ?? g.icon ?? {}, all = [data.giftPictureUrl, g.giftPictureUrl, im.giftPictureUrl, im.urlList, im.url, im.mUrls, im.urls].flat();
  return all.find(u => typeof u === 'string' && /^https:\/\/[\w.-]+\.(tiktokcdn(-\w+)?|ibyteimg)\.com\//.test(u)) ?? '';
}

function who(data) {
  const u = data.user ?? {};
  const user = String(u.id || u.userId || u.displayId || u.uniqueId || '');
  return user ? { user, name: [...String(u.nickname || u.displayId || u.uniqueId || 'مشاهد')].slice(0, 24).join('') } : null;
}

export function fromComment(data) {
  const w = who(data), text = data.content ?? data.comment;
  return w && text ? { type: 'comment', ...w, text: String(text).slice(0, 200) } : null;
}

export function fromLike(data) {
  const w = who(data), count = Number(data.count ?? data.likeCount ?? 0);
  return w && count > 0 ? { type: 'like', ...w, count } : null;
}

/** A streak repeats with a growing count, so only the new gifts in it are passed on. */
export function fromGift(data) {
  const w = who(data), g = data.gift ?? data.giftDetails;
  if (!w || !g) return null;
  const coins = Number(g.diamondCount ?? 0);
  let count = Math.max(1, Number(data.repeatCount ?? 1));
  if ((g.type ?? g.giftType) === 1) {
    const key = [w.user, data.giftId, data.groupId].join('|');
    const seen = combos.get(key) ?? 0;
    combos.delete(key);
    combos.set(key, Math.max(seen, count));
    if (combos.size > 2000) combos.delete(combos.keys().next().value);
    count -= seen;
  }
  return count > 0 && coins > 0 ? { type: 'gift', ...w, coins: coins * count, gift: String(g.name || g.giftName || 'هدية'), id: String(data.giftId || g.id || g.giftId || ''), price: coins, pic: picture(data, g) } : null;
}
