// The sound of a film. Phones refuse to open a video as a sound file, so its sound is lifted out here: the boxes of an MP4 or MOV are read,
// the sound's own frames are copied, untouched, into a plain AAC (or MP3) stream, and the part the owner trimmed away is told apart.
const RATES = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];

const name = (d, at) => String.fromCharCode(d.getUint8(at), d.getUint8(at + 1), d.getUint8(at + 2), d.getUint8(at + 3));
const big = (d, at) => d.getUint32(at) * 2 ** 32 + d.getUint32(at + 4);
/** The boxes between two places: [name, where its content starts, where it ends]. */
function* boxes(d, from, to) {
  while (from + 8 <= to) {
    let size = d.getUint32(from), head = 8;
    if (size === 1) { if (from + 16 > to) return; size = big(d, from + 8); head = 16; }
    if (!size) size = to - from;
    if (size < head) return;
    yield [name(d, from + 4), from + head, Math.min(to, from + size)];
    from += size;
  }
}
const child = (d, box, ...path) => path.reduce((b, n) => b && [...boxes(d, b[1], b[2])].find(x => x[0] === n), box);

/** What the frames are: read from the box that describes the sound. */
function codec(d, stsd) {
  const [kind, from, to] = [...boxes(d, stsd[1] + 8, stsd[2])][0] ?? [];
  if (kind !== 'mp4a') return null;
  let at = from + [28, 44, 64][d.getUint16(from + 8)];                 // QuickTime writes longer descriptions
  const all = [...boxes(d, at, to)], wave = all.find(b => b[0] === 'wave'), esds = all.find(b => b[0] === 'esds') ?? (wave && child(d, wave, 'esds'));
  if (!esds) return null;
  at = esds[1] + 4;
  const tag = () => { const t = d.getUint8(at++); let n = 0, b; do { b = d.getUint8(at++); n = n << 7 | b & 127; } while (b & 128); return [t, n]; };
  tag(); const flags = d.getUint8(at + 2); at += 3;
  if (flags & 128) at += 2;
  if (flags & 64) at += 1 + d.getUint8(at);
  if (flags & 32) at += 2;
  tag(); const type = d.getUint8(at); at += 13;
  if (type === 0x69 || type === 0x6b) return { mp3: true };
  if (at >= esds[2]) return null;
  tag();
  let bit = 0;
  const read = n => { let v = 0; while (n--) { v = v << 1 | d.getUint8(at + (bit >> 3)) >> 7 - (bit & 7) & 1; bit++; } return v; };
  let object = read(5); if (object === 31) object = 32 + read(6);
  let rate = read(4);
  if (rate === 15) { const hz = read(24); rate = RATES.reduce((best, r, i) => Math.abs(r - hz) < Math.abs(RATES[best] - hz) ? i : best, 0); }
  return { object: object >= 1 && object <= 4 ? object : 2, rate, channels: read(4) || 2 };       // a "high efficiency" stream is a plain one with additions that players find by themselves
}

/** Where every frame lies in the file, as [place, size], from the tables of an ordinary film. */
function table(d, stbl) {
  const get = n => child(d, stbl, n), stsz = get('stsz'), stsc = get('stsc'), co = get('stco') ?? get('co64');
  if (!stsz || !stsc || !co) return [];
  const same = d.getUint32(stsz[1] + 4), count = d.getUint32(stsz[1] + 8), chunks = d.getUint32(co[1] + 4), runs = d.getUint32(stsc[1] + 4), out = [];
  for (let c = 1, run = 0; c <= chunks && out.length < count; c++) {
    while (run + 1 < runs && d.getUint32(stsc[1] + 8 + (run + 1) * 12) <= c) run++;
    let place = co[0] === 'co64' ? big(d, co[1] + 8 + (c - 1) * 8) : d.getUint32(co[1] + 8 + (c - 1) * 4);
    for (let k = d.getUint32(stsc[1] + 12 + run * 12); k > 0 && out.length < count; k--) {
      const size = same || d.getUint32(stsz[1] + 12 + out.length * 4);
      out.push([place, size]); place += size;
    }
  }
  return out;
}
/** The same for one piece of a film that was written in pieces. */
function piece(d, start, id, usual) {
  const out = [];
  for (const traf of boxes(d, 0, d.byteLength)) {
    if (traf[0] !== 'traf') continue;
    const tfhd = child(d, traf, 'tfhd'), f = d.getUint32(tfhd[1]);
    if (d.getUint32(tfhd[1] + 4) !== id) continue;
    let at = tfhd[1] + 8, base = start, each = usual;
    if (f & 1) { base = big(d, at); at += 8; }
    if (f & 2) at += 4;
    if (f & 8) at += 4;
    if (f & 16) each = d.getUint32(at);
    let place = base;
    for (const run of boxes(d, traf[1], traf[2])) {
      if (run[0] !== 'trun') continue;
      const g = d.getUint32(run[1]), n = d.getUint32(run[1] + 4);
      let p = run[1] + 8;
      if (g & 1) { place = base + d.getInt32(p); p += 4; }
      if (g & 4) p += 4;
      for (let k = 0; k < n; k++) {
        if (g & 256) p += 4;
        let size = each;
        if (g & 512) { size = d.getUint32(p); p += 4; }
        if (g & 1024) p += 4;
        if (g & 2048) p += 4;
        out.push([place, size]); place += size;
      }
    }
  }
  return out;
}

/**
 * The sound of an MP4 or MOV file: { film, bytes, from, long }. `film`: it has a picture too. `bytes`: its sound as a stream a browser opens,
 * null when there is none it knows (`mute`: none at all). `from` and `long`: the seconds of it that are heard, after trimming. Null for any other kind of file.
 */
export async function soundOf(file) {
  const view = async (a, b) => new DataView(await file.slice(a, b).arrayBuffer());
  let moov = null; const pieces = [];
  for (let at = 0; at + 8 <= file.size;) {                              // only the index is read: a film may be hundreds of megabytes
    const d = await view(at, at + 16), kind = name(d, 4);
    let size = d.getUint32(0), head = 8;
    if (size === 1 && d.byteLength === 16) { size = big(d, 8); head = 16; }
    if (!size) size = file.size - at;
    if (size < head || (at === 0 && !['ftyp', 'moov', 'wide', 'mdat', 'free', 'skip'].includes(kind))) break;
    if (kind === 'moov') moov = await view(at + head, at + size);
    if (kind === 'moof') pieces.push([at, await view(at + head, at + size)]);
    at += size;
  }
  if (!moov) return null;
  const d = moov, all = [...boxes(d, 0, d.byteLength)], tracks = all.filter(b => b[0] === 'trak').map(trak => {
    const mdia = child(d, trak, 'mdia'), hdlr = mdia && child(d, mdia, 'hdlr');
    return { trak, mdia, type: hdlr && name(d, hdlr[1] + 8) };
  }), film = tracks.some(t => t.type === 'vide'), none = { film, mute: !tracks.some(t => t.type === 'soun'), bytes: null, from: 0, long: Infinity };
  for (const { trak, mdia, type } of tracks) {
    const stbl = type === 'soun' && child(d, mdia, 'minf', 'stbl'), stsd = stbl && child(d, stbl, 'stsd'), how = stsd && codec(d, stsd);
    if (!how) continue;
    const tkhd = child(d, trak, 'tkhd'), id = d.getUint32(tkhd[1] + (d.getUint8(tkhd[1]) ? 20 : 12));
    const mvex = all.find(b => b[0] === 'mvex'), trex = mvex && [...boxes(d, mvex[1], mvex[2])].find(b => b[0] === 'trex' && d.getUint32(b[1] + 4) === id);
    const frames = [...table(d, stbl), ...pieces.flatMap(([at, p]) => piece(p, at, id, trex ? d.getUint32(trex[1] + 16) : 0))].filter(([, n]) => n > 0 && n < 8185);
    if (!frames.length) continue;

    // what was trimmed away is still in the file; a list says which part is shown
    const time = b => d.getUint32(b[1] + (d.getUint8(b[1]) ? 20 : 12)), elst = child(d, trak, 'edts', 'elst');
    let from = 0, long = Infinity;
    if (elst) {
      const wide = d.getUint8(elst[1]), step = wide ? 20 : 12, mvhd = all.find(b => b[0] === 'mvhd');
      for (let k = 0, n = d.getUint32(elst[1] + 4); k < n; k++) {
        const at = elst[1] + 8 + k * step, span = wide ? big(d, at) : d.getUint32(at), start = wide ? Number(d.getBigInt64(at + 8)) : d.getInt32(at + 4);
        if (start < 0) continue;                                        // an empty wait before the sound
        from = start / time(child(d, mdia, 'mdhd'));
        if (span) long = span / time(mvhd);
        break;
      }
    }

    // the frames lie in long runs between the pictures: each run is read once
    const extra = how.mp3 ? 0 : 7, bytes = new Uint8Array(frames.reduce((n, [, size]) => n + size + extra, 0));
    let to = 0;
    for (let i = 0; i < frames.length;) {
      let j = i, end = frames[i][0] + frames[i][1];
      while (j + 1 < frames.length && frames[j + 1][0] >= frames[j][0] && frames[j + 1][0] - end < 65536 && frames[j + 1][0] - frames[i][0] < 4e6) { j++; end = frames[j][0] + frames[j][1]; }
      const run = new Uint8Array(await file.slice(frames[i][0], end).arrayBuffer());
      for (const start = frames[i][0]; i <= j; i++) {
        const [place, size] = frames[i], whole = size + 7;
        if (extra) { bytes.set([255, 241, how.object - 1 << 6 | how.rate << 2 | how.channels >> 2, (how.channels & 3) << 6 | whole >> 11, whole >> 3 & 255, (whole & 7) << 5 | 31, 252], to); to += 7; }
        bytes.set(run.subarray(place - start, place - start + size), to); to += size;
      }
    }
    return { film, bytes: bytes.buffer, from, long };
  }
  return none;
}
