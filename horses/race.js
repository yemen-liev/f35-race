// The rules of the race of horses, and nothing of its picture: who cheers for which country, and what a comment, likes and a
// gift are worth. A hundred points are one run from the left to the line; the points are never taken back, so the number of
// runs a country has finished is its points over a hundred.
import { findCountry, sameGift } from '../rules.js';

export const LAP = 100;
export const RATE = { comment: 1, likes: 10, coin: 3 };      // points for a comment; likes for one point; points for a coin

/**
 * lanes: [{ c: a country of rules.js, gift: its own gift or undefined }], from the top lane down.
 * rate: what things are worth, as RATE; the host may change it while the race runs.
 */
export function makeRace(lanes, rate = { ...RATE }) {
  const list = lanes.map(l => l.c), pts = lanes.map(() => 0), viewers = new Map();
  /** One thing the stream brought. Answers where it went: { lane, points, push } (push: a gift, whose giver comes up behind the horse), or null. */
  function take(ev) {
    if (!ev || !ev.user) return null;
    const v = viewers.get(ev.user) ?? {};
    let points = 0, push = false;
    if (ev.type === 'comment') {
      const i = findCountry(ev.text ?? '', list);
      if (i >= 0) v.lane = i;                         // a viewer who writes a country is with it from then on
      if (v.lane !== undefined) points = rate.comment;
    } else if (ev.type === 'like') {
      const n = Number(ev.count);
      if (v.lane !== undefined && n > 0 && Number.isFinite(n)) { v.likes = (v.likes ?? 0) + n; points = Math.floor(v.likes / rate.likes); v.likes -= points * rate.likes; }
    } else if (ev.type === 'gift') {
      const coins = Number(ev.coins), own = lanes.findIndex(l => l.gift && sameGift(l.gift, ev));
      if (own >= 0) v.lane = own;                     // a country's own gift is its name, said with a gift
      if (coins > 0 && Number.isFinite(coins)) {
        if (v.lane !== undefined) { points = Math.round(coins * rate.coin); push = true; }
        else { v.pending = (v.pending ?? 0) + Math.round(coins * rate.coin); v.name = String(ev.name ?? ''); }      // no gift is lost: it waits until its giver has a country
      }
    } else return null;
    if (v.lane !== undefined && v.pending) { points += v.pending; push = true; delete v.pending; delete v.name; }      // what waited goes with them
    viewers.delete(ev.user); viewers.set(ev.user, v);
    if (viewers.size > 20000) viewers.delete(viewers.keys().next().value);
    if (v.lane === undefined) return null;
    pts[v.lane] += points;
    return { lane: v.lane, points, push };
  }
  /** The host gives a country to a viewer whose gifts wait for one: they go to it now, and whatever the viewer sends later. */
  function assign(user, lane) {
    const v = viewers.get(user);
    if (!v || v.lane !== undefined || !(v.pending > 0) || !(lane >= 0 && lane < lanes.length)) return null;
    const points = v.pending; v.lane = lane; delete v.pending; delete v.name;
    pts[lane] += points;
    return { lane, points, push: true };
  }
  return {
    pts, viewers, take, assign, rate,
    /** Whose gifts wait for a country, the latest first: [user, name, points]. */
    held: () => [...viewers].filter(([, v]) => v.lane === undefined && v.pending > 0).reverse().map(([user, v]) => [user, v.name ?? '', v.pending]),
    /** Who cheers for which country, to be kept from one stream to the next, and brought back. */
    choices: () => [...viewers].filter(([, v]) => v.lane !== undefined).map(([user, v]) => [user, lanes[v.lane].c.id]),
    recall(kept) { for (const [user, id] of kept ?? []) { const i = lanes.findIndex(l => l.c.id === id); if (i >= 0 && typeof user === 'string' && !viewers.has(user)) viewers.set(user, { lane: i }); } },
    wins: i => Math.floor(pts[i] / LAP),
    /** What is kept from one stream to the next: the points of each country, by its name in the files. */
    keep: () => Object.fromEntries(lanes.map((l, i) => [l.c.id, pts[i]]).filter(([, p]) => p > 0)),
    load(kept) { lanes.forEach((l, i) => { const p = Number(kept?.[l.c.id]); if (p > 0 && Number.isFinite(p)) pts[i] = Math.floor(p); }); },
  };
}
