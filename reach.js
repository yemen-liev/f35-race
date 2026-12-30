// Is TikTok still showing the stream to new people? Only TikTok knows, and it promises no reader of the stream to say so. Nothing is guessed here:
// a penalty is told only on TikTok's own word, should it pass by (kind, reason, when it ends). Beside it stand bare facts: how many come in every minute,
// how many that was earlier in this stream or in the ones before it, and when somebody last came from the For You page, which proves it is shown there.
const MIN = 60e3, SPAN = 5, LEAST = 3;                  // minutes looked at together; fewer arrivals a minute than LEAST are too few to judge by
const middle = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; }, sum = a => a.reduce((x, y) => x + y, 0);

export class Reach {
  /** `d`: what save() gave. `past` holds the usual arrivals a minute of earlier streams, the latest last. */
  constructor(d) { this.who = ''; this.past = []; this.reset(); this.load(d); }
  reset() { this.rows = []; this.total = this.last = null; this.word = null; this.fed = 0; }
  /** Connected to a stream. The same one goes on after a short break; another one starts from nothing, and what the last one was like is kept; another account has no past. */
  begin(who, now) {
    const same = this.who === who, heard = this.rows.at(-1)?.at;
    if (same && heard !== undefined && now / MIN - heard < 12) return;
    if (!same) this.past = []; else { const w = this.worth(); if (w) this.past = [...this.past, w].slice(-8); }
    this.who = who; this.reset();
  }

  row(now) {                                            // one to a minute in which the stream was heard at all
    const at = Math.floor(now / MIN), r = this.rows.at(-1);
    if (r?.at === at) return r;
    const next = { at, came: 0, seen: 0, joins: 0, known: 0, feed: 0 };
    this.rows.push(next); if (this.rows.length > 240) this.rows.shift();
    return next;
  }
  /** Every few seconds: how many watch, and how many have come in since the stream began. */
  room(viewers, total, now) {
    const r = this.row(now); r.seen = viewers;
    if (!(total > 0)) return;
    // after a break in the link the difference holds minutes nobody counted
    if (this.total !== null && total >= this.total && now - this.last < 90e3) r.came += total - this.total;
    this.total = total; this.last = now;
  }
  /** Somebody came in. `feed`: true from the For You page, false from elsewhere, null where TikTok did not say. */
  join(feed, now) { const r = this.row(now); r.joins++; if (feed !== null) { r.known++; if (feed) { r.feed++; this.fed = now; } } }
  /** TikTok's own word: { kind, reason, end } — `end` in ms, 0 where it is not told. */
  official(word) { this.word = word; }

  /** Arrivals a minute over some rows: from TikTok's total where it gives one, otherwise from the people announced. */
  static rate(rows) { return rows.length ? Math.max(sum(rows.map(r => r.came)), sum(rows.map(r => r.joins))) / rows.length : 0; }
  static share(rows) { const n = sum(rows.map(r => r.known)); return n >= 8 ? sum(rows.map(r => r.feed)) / n : null; }

  /** What was usual: the middle of the five-minute rates before the latest five, or of the streams before this one. */
  usual(rows) {
    const old = rows.slice(0, -SPAN), here = []; for (let i = SPAN; i <= old.length; i++) here.push(Reach.rate(old.slice(i - SPAN, i)));
    return here.length >= 3 ? middle(here) : this.past.length ? middle(this.past) : 0;
  }
  read(now) {
    const w = this.word;
    if (w && !(w.end && w.end < now)) return { level: w.kind === 'stop' ? 'cut' : w.kind === 'other' ? 'word' : 'sure', kind: w.kind, reason: w.reason, end: w.end };
    const rows = this.rows.filter(r => r.at < Math.floor(now / MIN)), late = rows.slice(-SPAN), rate = Reach.rate(late), usual = this.usual(rows), feed = Reach.share(late), fed = Reach.share(rows.slice(0, -SPAN));
    const told = { rate: rows.length ? Math.round(rate) : null, usual: Math.round(usual), feed: feed === null ? null : Math.round(feed * 100), ago: this.fed ? Math.max(0, Math.floor((now - this.fed) / MIN)) : null };
    const known = rows.length >= (this.past.length ? SPAN : SPAN * 2 + 2);      // enough minutes to say what is usual
    if (!known) told.usual = null;
    if (known && fed !== null && fed >= .3 && feed !== null && feed <= .03) return { level: 'drop', why: 'feed', ...told };
    if (known && usual >= LEAST && rate <= usual * .25) return { level: 'drop', why: 'rate', ...told };
    return { level: this.fed && now - this.fed < SPAN * MIN ? 'seen' : 'none', ...told };
  }
  /** What this stream adds to the past, once it was long enough to tell. */
  worth() { return this.rows.length >= SPAN * 2 ? middle(this.rows.slice(SPAN - 1).map((_, i) => Reach.rate(this.rows.slice(i, i + SPAN)))) : null; }
  save() { return { who: this.who, past: this.past, rows: this.rows.slice(-120), total: this.total, last: this.last, word: this.word, fed: this.fed }; }
  load(d) { if (d && Array.isArray(d.rows) && Array.isArray(d.past)) Object.assign(this, { who: String(d.who ?? ''), past: d.past.filter(Number.isFinite), rows: d.rows, total: d.total ?? null, last: d.last ?? null, word: d.word ?? null, fed: d.fed ?? 0 }); }
}
