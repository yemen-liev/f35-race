// The rules of the race of horses, and nothing of its picture: who cheers for which country, and what a comment, likes and a
// gift are worth. So many points (a hundred, unless the host says otherwise) are one run from the left to the line; the points
// are never taken back, so the number of runs a country has finished is its points over that many.
import { findCountry, sameGift } from '../rules.js';

export const LAP = 100;
export const RATE = { comments: 1, likes: 10, coin: 3, lap: LAP };      // comments for one point, likes for one point (none: they are worth nothing); points for a coin; points for one run to the line
/** Points counted in runs of `from` points, said in runs of `to`: as many runs finished, and as far along the one begun. */
export const relapped = (p, from, to) => from === to ? p : Math.floor(p / from) * to + Math.min(to - 1, Math.round(p % from / from * to));

/**
 * lanes: [{ c: a country of rules.js, gift: its own gift or undefined }], from the top lane down.
 * rate: what things are worth, as RATE; the host may change it while the race runs.
 */
export function makeRace(lanes, rate = { ...RATE }) {
  const list = lanes.map(l => l.c), pts = lanes.map(() => 0), viewers = new Map();
  let away = {};                                    // the points of countries the host has taken out of the race: theirs again when they come back
  /** One thing the stream brought. Answers where it went: { lane, points, push } (push: a gift, whose giver comes up behind the horse), or null. */
  function take(ev) {
    if (!ev || !ev.user) return null;
    const v = viewers.get(ev.user) ?? {};
    let points = 0, push = false;
    if (ev.type === 'comment') {
      const i = findCountry(ev.text ?? '', list);
      if (i >= 0) v.lane = i;                         // a viewer who writes a country is with it from then on
      if (v.lane !== undefined && rate.comments > 0) { v.said = (v.said ?? 0) + 1; points = Math.floor(v.said / rate.comments); v.said -= points * rate.comments; }
    } else if (ev.type === 'like') {
      const n = Number(ev.count);
      if (v.lane !== undefined && rate.likes > 0 && n > 0 && Number.isFinite(n)) { v.likes = (v.likes ?? 0) + n; points = Math.floor(v.likes / rate.likes); v.likes -= points * rate.likes; }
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
    wins: i => Math.floor(pts[i] / rate.lap),
    /** What is kept from one stream to the next: the points of each country, by its name in the files (and how many make a run, when not a hundred). */
    keep: () => ({ ...(rate.lap !== LAP && { _lap: rate.lap }), ...Object.fromEntries([...Object.entries(away), ...lanes.map((l, i) => [l.c.id, pts[i]])].filter(([, p]) => p > 0)) }),
    /** Nothing but what was kept: a country that is not in the race now has its points again when it comes back. */
    load(kept) {
      const from = kept?._lap >= 1 ? Math.round(kept._lap) : LAP, read = id => { const p = Number(kept?.[id]); return p > 0 && Number.isFinite(p) ? relapped(Math.floor(p), from, rate.lap) : 0; };
      lanes.forEach((l, i) => { pts[i] = read(l.c.id); });
      away = Object.fromEntries(Object.keys(kept ?? {}).filter(id => id !== '_lap' && !lanes.some(l => l.c.id === id)).map(id => [id, read(id)]).filter(([, p]) => p > 0));
    },
    /** A run is so many points from now on: every country keeps the runs it has finished, and its horse stays where it is on the way. */
    relap(to) { for (let i = 0; i < pts.length; i++) pts[i] = relapped(pts[i], rate.lap, to); for (const id in away) away[id] = relapped(away[id], rate.lap, to); rate.lap = to; },
    /** Another country takes a lane: the one that leaves keeps its points for the day it comes back, and who cheered for it cheers for nobody until they write a country again. */
    swap(i, c) {
      const l = lanes[i]; if (!l || !c || lanes.some(x => x.c.id === c.id)) return false;
      if (pts[i] > 0) away[l.c.id] = pts[i];
      l.c = list[i] = c; pts[i] = away[c.id] ?? 0; delete away[c.id];
      for (const v of viewers.values()) if (v.lane === i) delete v.lane;
      return true;
    },
    /** The countries of the lanes, all at once: only at the start, while nobody has points or cheers. */
    seat(cs) { cs.forEach((c, i) => { lanes[i].c = list[i] = c; }); },
    /** Every country begins again from nothing. Who cheers for which stays. */
    zero() { pts.fill(0); away = {}; },
  };
}
