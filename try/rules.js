// Race rules with no drawing in them: who supports whom, points, and rounds.

import { WORLD } from './world.js';

const FIRST = [                                                // the ones the game began with; the rest of the world follows them
  { id: 'yemen', name: 'اليمن', words: ['اليمن', 'يمن', 'يمني', 'yemen'], flag: '🇾🇪', colors: ['#ce1126', '#ffffff', '#15110f'] },
  { id: 'uae', name: 'الإمارات', words: ['الامارات', 'امارات', 'اماراتي', 'uae', 'emirates'], flag: '🇦🇪', colors: ['#00732f', '#ffffff', '#d8000f'] },
  { id: 'kuwait', name: 'الكويت', words: ['الكويت', 'كويت', 'كويتي', 'kuwait'], flag: '🇰🇼', colors: ['#007a3d', '#ffffff', '#ce1126'] },
  { id: 'qatar', name: 'قطر', words: ['قطر', 'قطري', 'qatar'], flag: '🇶🇦', colors: ['#8a1538', '#ffffff', '#8a1538'] },
  { id: 'palestine', name: 'فلسطين', words: ['فلسطين', 'فلسطيني', 'palestine'], flag: '🇵🇸', colors: ['#007a3d', '#ffffff', '#ce1126'] },
  { id: 'algeria', name: 'الجزائر', words: ['الجزائر', 'الجزاير', 'جزائر', 'جزائري', 'algeria', 'algerie'], flag: '🇩🇿', colors: ['#006633', '#ffffff', '#d21034'] },
  { id: 'turkey', name: 'تركيا', words: ['تركيا', 'تركيه', 'اتراك', 'turkey', 'turkiye'], flag: '🇹🇷', colors: ['#e30a17', '#ffffff', '#e30a17'] },
  { id: 'japan', name: 'اليابان', words: ['اليابان', 'يابان', 'ياباني', 'japan'], flag: '🇯🇵', colors: ['#ffffff', '#bc002d', '#ffffff'] },
  { id: 'france', name: 'فرنسا', words: ['فرنسا', 'فرنسي', 'france'], flag: '🇫🇷', colors: ['#1f4fa8', '#ffffff', '#ef4135'] },
  { id: 'germany', name: 'ألمانيا', words: ['المانيا', 'الماني', 'germany', 'deutschland'], flag: '🇩🇪', colors: ['#15110f', '#dd0000', '#ffce00'] },
  { id: 'saudi', name: 'السعودية', words: ['السعودية', 'سعودية', 'سعودي', 'المملكة', 'ksa', 'saudi'], flag: '🇸🇦', colors: ['#165d31', '#ffffff', '#2c8a4e'] },
  { id: 'egypt', name: 'مصر', words: ['مصر', 'مصري', 'egypt'], flag: '🇪🇬', colors: ['#ce1126', '#ffffff', '#15110f'] },
  { id: 'iraq', name: 'العراق', words: ['العراق', 'عراق', 'عراقي', 'iraq'], flag: '🇮🇶', colors: ['#ce1126', '#ffffff', '#007a3d'] },
  { id: 'syria', name: 'سوريا', words: ['سوريا', 'سوريه', 'سوري', 'syria'], flag: '🇸🇾', colors: ['#007a3d', '#ffffff', '#ce1126'] },
  { id: 'jordan', name: 'الأردن', words: ['الاردن', 'اردن', 'اردني', 'jordan'], flag: '🇯🇴', colors: ['#007a3d', '#ffffff', '#ce1126'] },
  { id: 'oman', name: 'عُمان', words: ['عمان', 'عماني', 'oman'], flag: '🇴🇲', colors: ['#db161b', '#ffffff', '#008000'] },
  { id: 'bahrain', name: 'البحرين', words: ['البحرين', 'بحرين', 'بحريني', 'bahrain'], flag: '🇧🇭', colors: ['#ce1126', '#ffffff', '#ce1126'] },
  { id: 'morocco', name: 'المغرب', words: ['المغرب', 'مغرب', 'مغربي', 'morocco', 'maroc'], flag: '🇲🇦', colors: ['#c1272d', '#006233', '#c1272d'] },
  { id: 'tunisia', name: 'تونس', words: ['تونس', 'تونسي', 'tunisia', 'tunisie'], flag: '🇹🇳', colors: ['#e70013', '#ffffff', '#e70013'] },
  { id: 'libya', name: 'ليبيا', words: ['ليبيا', 'ليبي', 'libya'], flag: '🇱🇾', colors: ['#e70013', '#15110f', '#239e46'] },
  { id: 'sudan', name: 'السودان', words: ['السودان', 'سودان', 'سوداني', 'sudan'], flag: '🇸🇩', colors: ['#d21034', '#ffffff', '#007229'] },
  { id: 'lebanon', name: 'لبنان', words: ['لبنان', 'لبناني', 'lebanon', 'liban'], flag: '🇱🇧', colors: ['#ed1c24', '#00a651', '#ffffff'] },
];
export const COUNTRIES = [...FIRST, ...WORLD];
// One-coin gifts, one for each country: sending it is the same as writing the country's name.
// TikTok shows a gift's name in the viewer's language, so its number decides, then its name. Those with a
// picture were seen in the host's own gift list (December 2026); the rest may not be offered in every region.
export const GIFTS = [
  { id: '5655', name: 'Rose', ar: 'وردة', icon: '🌹', img: '../assets/gift_rose.webp' },
  { id: 'i-love-saudi', name: 'I Love Saudi', ar: 'أحب السعودية', icon: '💚', img: '../assets/gift_saudi.webp' },
  { id: 'i-love-uae', name: 'I Love UAE', ar: 'أحب الإمارات', icon: '❤️', img: '../assets/gift_uae.webp' },
  { id: '7934', name: 'Heart Me', ar: 'أحبني', icon: '💖', img: '../assets/gift_heartme.webp' },
  { id: '5827', name: 'Ice Cream Cone', ar: 'أيس كريم', icon: '🍦', img: '../assets/gift_ice.webp' },
  { id: '919346', name: 'Welcome Dallah', ar: 'دلة الترحيب', icon: '🫖', img: '../assets/gift_dallah.webp' },
  { id: '6784', name: 'Cake Slice', ar: 'قطعة كعك', icon: '🍰', img: '../assets/gift_cake.webp' },
  { id: '6788', name: 'Glow Stick', ar: 'عصا مضيئة', icon: '🪄', img: '../assets/gift_glow.webp' },
  { id: '5269', name: 'TikTok', ar: 'تيك توك', icon: '🎵', img: '../assets/gift_tiktok.webp' },
  { id: '6064', name: 'GG', ar: 'جبتها صح', icon: '🎮', img: '../assets/gift_gg.webp' },
  { id: '15231', name: 'Love you so much', ar: 'أحبك كثيرًا', icon: '🤗', img: '../assets/gift_loveyou.webp' },
  { id: '1444192', name: 'LIVE FEST 26', ar: 'لايف فست 26', icon: '🎶', img: '../assets/gift_livefest.webp' },
  { id: 'qatar-heart', name: 'Qatar Heart', ar: 'قلب قطر', icon: '❤️', img: '../assets/gift_qatar.webp' },
  { id: 'yalla-habibi', name: 'Yalla!habibi!', ar: 'يالا يا حبيبي!', icon: '✨', img: '../assets/gift_yalla.webp' },
  { id: 'rap-shaabi', name: 'راب أو شعبي', ar: 'راب أو شعبي', icon: '🎹', img: '../assets/gift_shaabi.webp' },
  { id: '1167779', name: 'Mantap', ar: 'ممتاز', icon: '👏', img: '../assets/gift_mantap.webp' },
  { id: '1347121', name: 'Mirwas Beat', ar: 'مرواس', icon: '🥁' },
  { id: '1347195', name: 'SEA Shell', ar: 'صدفة', icon: '🐚' },
  { id: '13651', name: 'Go Popular', ar: 'انتشار', icon: '📈' },
  { id: '1480044', name: 'Falafel', ar: 'فلافل', icon: '🧆' },
  { id: '10716', name: 'Blow a kiss', ar: 'قبلة', icon: '😘' },
  { id: '637990', name: 'Treasure Clover', ar: 'برسيم الحظ', icon: '🍀' },
  { id: '19441', name: 'Freestyle', ar: 'رقصة حرة', icon: '🕺' },
  { id: '1462838', name: 'Little Acorn', ar: 'بلوطة', icon: '🌰' },
  { id: '12355', name: 'Club Cheers', ar: 'هتاف', icon: '📣' },
  { id: '1485682', name: 'Claw', ar: 'مخلب', icon: '🐾' },
  { id: '6246', name: 'Thumbs Up', ar: 'إعجاب', icon: '👍' },
  { id: '17085', name: 'Music Album', ar: 'ألبوم موسيقى', icon: '💿' },
  { id: '6652', name: 'Lightning Bolt', ar: 'برق', icon: '⚡' },
  { id: '17712', name: 'Community Heart', ar: 'قلب المجتمع', icon: '💞' },
  { id: '5650', name: 'Wishing Bottle', ar: 'زجاجة الأمنيات', icon: '🍾' },
  { id: '7886', name: 'Music Play', ar: 'تشغيل موسيقى', icon: '🎧' },
  { id: '1374221', name: 'Eye for an Eye', ar: 'عين بعين', icon: '👁️' },
  { id: '59511', name: 'Blue Lightning', ar: 'برق أزرق', icon: '🌩️' },
];
export const DEFAULT_GIFTS = { yemen: '5655', saudi: 'i-love-saudi', uae: 'i-love-uae', egypt: '7934', iraq: '5827', kuwait: '919346', qatar: 'qatar-heart', morocco: '6788', palestine: '5269', algeria: '6064', syria: '15231', jordan: '1444192', oman: 'rap-shaabi', bahrain: '6784', sudan: '1167779', lebanon: 'yalla-habibi', tunisia: '10716', libya: '637990', turkey: '19441', japan: '1462838', france: '12355', germany: '1485682' };
/** The same gift, by number or by name (the Arabic one only where it was read from TikTok itself). */
export function sameGift(g, ev) {
  const plain = t => normalize(t ?? '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), name = plain(ev.gift);
  return (!!ev.id && g.id === String(ev.id)) || (!!name && (plain(g.name) === name || (!!g.img && plain(g.ar) === name)));
}

export const MAX = 7;                                         // aircraft in one race
export const DEFAULT_LINEUP = ['yemen', 'saudi', 'uae'];       // on the course from the start; any other country flies in when a viewer names it
/** Saved ids -> countries, ignoring anything unknown; a broken choice falls back to the default. */
export function lineup(ids) {
  const list = [...new Set(Array.isArray(ids) ? ids : [])].map(id => COUNTRIES.find(c => c.id === id)).filter(Boolean).slice(0, MAX);
  return list.length >= 2 ? list : lineup(DEFAULT_LINEUP);
}

export const DEFAULTS = { raceSeconds: 120, comment: 3, likesPerPoint: 1, coin: 30, autoNext: true, launch: 'support' };   // launch: what sends a waiting race off: 'support' (any) or 'off' (does not wait)
// Levels: the points of the first three count for their levels and what is left over goes on to the next one; the others keep theirs
// and nobody ever loses any. 600 for the first, then 1200 and 1800, each harder than the last.
export const LAST = 40;
export const step = n => Math.round(2 * n * Math.max(1, n - 2) ** .7) * 300;         // points from level n to the next
const NEED = [0, 0];                                           // points for each level, all together
for (let n = 1; n < LAST; n++) NEED.push(NEED[n] + step(n));
export const need = n => NEED[Math.min(n, LAST)];
export function levelOf(xp) { let n = 1; while (n < LAST && xp >= NEED[n + 1]) n++; return n; }
export const LAUNCH = 3; // seconds from the support that starts a race to the start
export const COUNTDOWN = 6, FINISH = 4, PODIUM = 8;
export const SHOW = 20, SALUTE = 4.5, PAGE = 6.6; // seconds: the winner's display; a light one for the second and for the third; and after the results a page for the best supporters of the three
const PLACES = 3;
const SWITCH_GAP = 30000; // ms before one viewer may change country again

// One spelling for the many ways people type Arabic.
export function normalize(text) {
  return String(text).toLowerCase().normalize('NFKD')
    .replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ئ/g, 'ي').replace(/ؤ/g, 'و')
    .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/(.)\1{2,}/gu, '$1'); // يمننننن -> يمن
}

// A name may be of several words: "South Africa", "The United Kingdom" (which is not "The Kingdom"). The longest one that fits is the one meant.
const WORDS = new Map(), FLAGS = new Map(COUNTRIES.map(c => [c.flag, c]));
const TITLES = [['jordan', 'المملكة الأردنية الهاشمية'], ['morocco', 'المملكة المغربية'], ['uae', 'united arab emirates'], ['saudi', 'saudi arabia']];
for (const c of COUNTRIES) for (const w of [...c.words, ...TITLES.filter(t => t[0] === c.id).map(t => t[1])]) WORDS.set(normalize(w).split(/[^\p{L}]+/u).join(' '), c);
const LONGEST = Math.max(...[...WORDS.keys()].map(w => w.split(' ').length));

// "for Yemen", "and Yemen", "O Yemen" in one word, and its people: "Yemenis", "the Saudis"
function spelled(word) {
  const roots = [word];
  if (word.length > 4) {
    if (word.startsWith('لل')) roots.push('ال' + word.slice(2));
    if (word.startsWith('يا')) roots.push(word.slice(2));
  }
  if (word.length > 3 && /^[وبليفك]/.test(word)) roots.push(word.slice(1));
  for (const w of roots) {
    const bare = w.replace(/^ال/, ''), people = bare.replace(/(?<=ي)(ه|ين|ون|ات)$/, '');
    const hit = WORDS.get(w) ?? (bare.length > 3 ? WORDS.get(bare) : undefined) ?? (people !== bare && people.length > 3 ? WORDS.get(people) : undefined);
    if (hit && (w === word && bare === w || hit !== SHORT)) return hit;
  }
}
const SHORT = COUNTRIES.find(c => c.id === 'mali');            // "Mali" with a letter before it is some other word: "my money", "Kamali"

const TITLE = new Set(['المملكه', 'مملكه', 'دوله', 'جمهوريه', 'الجمهوريه', 'سلطنه', 'العربيه', 'المتحده', 'الشعبيه', 'الاتحاديه', 'الاسلاميه', 'الديمقراطيه', 'arabia', 'arab', 'united', 'the', 'of', 'kingdom', 'republic', 'state']);      // parts of a full name
/** What a comment says, in order: a country for each name or flag in it, null for any other word. Parts of a full name say nothing. */
function read(text) {
  const raw = String(text).replace(/عمّان/g, 'الاردن').replace(/\u{1F3F4}[\u{E0061}-\u{E007F}]+/gu, '🇬🇧');      // Amman, not Oman; and the flags of England, Scotland and Wales
  const said = [];
  for (const part of raw.match(/\p{RI}{2}|\p{RI}|\P{RI}+/gu) ?? []) {
    if (/\p{RI}/u.test(part)) { said.push(FLAGS.get(part) ?? null); continue; }
    const words = normalize(part).split(/[^\p{L}]+/u).filter(Boolean);
    for (let i = 0; i < words.length;) {
      let hit, n = Math.min(LONGEST, words.length - i);
      for (; n > 1 && !hit; n--) { const name = words.slice(i, i + n).join(' '); hit = WORDS.get(name) ?? WORDS.get(name.replace(/^(و|يا |يا)/, '')); if (hit) break; }
      hit ??= spelled(words[i]);
      if (hit) said.push(hit); else if (!TITLE.has(words[i])) said.push(null);
      i += Math.max(1, n);
    }
  }
  return said;
}

/** Index in `list` of the country a comment names, or -1. A flag comes before any word. */
export function findCountry(text, list) {
  for (const f of String(text).match(/\p{RI}{2}/gu) ?? []) { const i = list.indexOf(FLAGS.get(f)); if (i >= 0) return i; }
  for (const c of read(text)) { const i = c ? list.indexOf(c) : -1; if (i >= 0) return i; }
  return -1;
}

/** True when a comment is nothing but that country: its name, its flag or both, with no other word. */
export const bare = (text, country) => { const said = read(text); return said.length > 0 && said.every(c => c === country); };

/**
 * The host sends support with a sentence of their own, shown just as it was typed, behind a small microphone that says who is speaking. `said()` finds the one
 * thing it may not say: that somebody gave who did not. It returns whoever is said to have given («سعد» in «سعد دعم قطر»), or '' where nobody is.
 */
const GAVE = /^و?[يت]?(دعم|كبس)(ت|وا|ون|نا)?$|^و?(ارسل|يرسل|ترسل|اهدي|يهدي|تهدي|اهدت|تبرع|يتبرع|حول|يحول)(ت|وا)?$/, NOBODY = /^(ال)?(مذيع|بث|لعبه)$|^(انا|احنا|نحن|من|اللي|الي|الذي|كل|كلنا|الجميع|تصحيح|تحويل|نقل|عكس|ارجاع|ترجيع|رجوع|تعديل|هذا|هذه|هديه|شكرا|يلا|خلونا|حمله|وصل|جاء|جا|اكبر|اقوي|اجمل|مع|و|يا|لازم)$/;
export function said(text) {
  const words = String(text).trim().split(/\s+/), bare = words.map(w => normalize(w).replace(/[^\p{L}\p{N}]/gu, '')), at = bare.findIndex((w, i) => i && GAVE.test(w));
  return at < 0 || NOBODY.test(bare[at - 1]) ? '' : words.slice(0, at).join(' ');
}
/** A supporter's name as it is compared: its letters and digits alone, so that one typed by hand meets the one TikTok shows. */
export const nameKey = name => normalize(name ?? '').replace(/[^\p{L}\p{N}]/gu, '') || String(name ?? '').replace(/[\p{Cf}\s@]/gu, '');
/**
 * Whose support the host's sentence puts right: a supporter named in «تصحيح دعم سعد», «سعد دعم قطر» or «سعد» alone, who gave that much in this stream
 * (`paid`: nameKey -> coins). '' for any other sentence: a name that is only greeted has sent nothing.
 */
export function righted(text, paid, coins) {
  const words = String(text).trim().split(/\s+/), about = /تصحيح|صحح|تحويل|عكس|نقل|رجع|رجوع|ارجاع|ترجيع|تعديل|غلط|خطا/.test(normalize(text)) || !!said(text);
  for (let n = words.length; n > 0; n--) for (let i = 0; i + n <= words.length; i++) {
    const name = words.slice(i, i + n).join(' '), key = nameKey(name);
    if ((about || n === words.length) && key && (paid.get(key) ?? 0) >= coins && !COUNTRIES.some(c => normalize(c.name) === normalize(name))) return name;
  }
  return '';
}
export const SENTENCE = 36;                        // letters of it that fit on its line
export class Race {
  /** `starters`: the countries (as indexes in `list`) on the course when a race begins. */
  constructor(list, settings = {}, notify = () => {}, starters = list.map((_, i) => i).slice(0, MAX)) {
    this.list = list;
    this.starters = starters;
    this.gifts = list.map(c => GIFTS.find(g => g.id === DEFAULT_GIFTS[c.id]));   // each country's own gift
    this.active = starters.slice();   // who flies in this race, in order of arrival
    this.settings = { ...DEFAULTS, ...settings };
    this.notify = (...a) => { try { notify(...a); } catch (e) { console.error(e); } };      // whatever goes wrong on the screen, the count goes on
    const n = list.length;
    this.points = Array(n).fill(0);
    this.reached = Array(n).fill(0);  // when each total was reached, to break ties
    this.bank = Array(n).fill(0);     // support that arrives between races counts in the next one
    this.banked = Array(n).fill(0);   // when it arrived
    this.seen = Array(n).fill(0);     // when each country was last named or supported
    this.missed = Array(n).fill(0);   // races each country has waited for a place
    this.mark = -1;                   // where the clock of `seen` stood when this race began
    this.length = this.settings.raceSeconds;
    this.wins = Array(n).fill(0);
    this.setXp(Array(n).fill(0));
    this.viewers = new Map();         // key -> { country, pending, likes }
    this.phase = 'lobby';
    this.left = 0;
    this.stamp = 0;
    this.result = null;
    this.fans = new Map();            // supporters of this race, and of the next one
    this.nextFans = new Map();
    this.leader = -1;
    this.called = null;               // the support that starts the next race
  }


  viewer(key) {
    let v = this.viewers.get(key);
    if (v) this.viewers.delete(key), this.viewers.set(key, v);       // the latest active come last: they are the ones kept on the device
    else this.viewers.set(key, v = { country: -1, pending: 0, likes: 0, moved: -Infinity, from: -1, gave: false });
    return v;
  }

  /** ev: {type:'comment',text} | {type:'like',count} | {type:'gift',coins,gift,id}, each with user and name. */
  handle(ev, now = Date.now()) {
    const v = this.viewer(ev.user);
    if (ev.type === 'comment') {
      // Only the name of a country, written by itself, counts: any other comment does nothing. The first one gives its writer their country, and all
      // their likes and gifts go to it. Until their first gift they may correct it, not again for half a minute, or straight back; after that no comment moves them
      const c = findCountry(ev.text, this.list);
      if (c < 0 || !bare(ev.text, this.list[c])) return;
      if (v.country >= 0 && c !== v.country && (v.gave || now - v.moved < SWITCH_GAP && c !== v.from)) return;
      const joined = v.country !== c;
      if (joined && v.country >= 0) { v.from = v.country; v.moved = now; }
      v.country = c;
      this.enlist(c, ev.name);
      if (joined) this.notify('join', { country: c, name: ev.name });
      this.add(c, this.settings.comment, ev);
      if (v.pending) {                // gifts sent before choosing a country
        const held = v.pending;
        v.pending = 0;
        this.add(c, held, { ...ev, type: 'gift' });
        v.gave = true;
      }
      this.likes(v, ev);              // and likes
    } else if (ev.type === 'like') {
      v.likes += ev.count;
      this.likes(v, ev);
    } else if (ev.type === 'gift') {
      const pts = Math.round(ev.coins * this.settings.coin), c = this.giftOf(ev);
      if (pts <= 0) return;
      if (c >= 0 && v.country >= 0 && c !== v.country) {       // a country's gift goes to that country and to no other; its sender's own country, and every other gift of theirs, stays as it was
        this.add(c, pts, ev);
        return;
      }
      if (c >= 0 && v.country < 0) {  // whoever has no country yet is with the one whose gift they send
        v.country = c;
        this.enlist(c, ev.name);
        this.notify('join', { country: c, name: ev.name });
        const held = v.pending;
        v.pending = 0;
        this.add(c, held, ev);
        this.likes(v, ev);
      }
      if (v.country < 0) {
        v.pending += pts;
        v.name = ev.name;
        this.notify('choose', { name: ev.name });
      } else { v.gave = true; this.add(v.country, pts, ev); }
    }
  }

  /** The country a gift belongs to: its own gift, or a heart that names it, as in "I Love UAE" or "Qatar Heart"; -1 for any other. */
  giftOf(ev) {
    const byId = this.gifts.findIndex(g => ev.id && g?.id === String(ev.id)), i = byId >= 0 ? byId : this.gifts.findIndex(g => g && sameGift(g, ev));
    if (i >= 0) return i;
    return /\b(love|heart)\b|احب|قلب/.test(normalize(ev.gift ?? '')) ? findCountry(ev.gift, this.list) : -1;
  }

  likes(v, ev) {
    if (v.country < 0) return;
    const pts = Math.floor(v.likes / this.settings.likesPerPoint);
    v.likes -= pts * this.settings.likesPerPoint;
    this.add(v.country, pts, { ...ev, type: 'like' });
  }

  /**
   * The host gives a country to a viewer whose gifts wait for one, as if the viewer had named it: what waited counts at once,
   * and all their support goes to it from now on. Returns the points that had waited; 0 when nothing of theirs waits.
   */
  assign(key, country) {
    const v = this.viewers.get(key);
    if (!v || v.country >= 0 || !(v.pending > 0) || !this.list[country]) return 0;
    const ev = { type: 'gift', user: key, name: v.name }, held = v.pending;
    this.viewer(key);                 // among the latest again: the ones kept on the device
    v.country = country;
    v.pending = 0;
    v.gave = true;
    this.enlist(country, v.name);
    this.notify('join', { country, name: v.name });
    this.add(country, held, ev);
    this.likes(v, ev);
    return held;
  }


  /**
   * A viewer's support went to a country they did not mean: the host moves it to the right one, and the viewer with it. `book`: the list of
   * supporters it was written in (`fans` or `nextFans` then); what belongs to a race that is over stays there. Returns the points taken back.
   */
  shift(user, name, from, to, pts, book) {
    if (!this.list[to] || from === to || !(pts > 0)) return 0;
    const id = user + '|' + from, now = this.phase === 'race' && (book === this.fans || (book === this.nextFans && !book.has(id))) && this.fans.has(id);
    const at = now ? this.fans : book === this.nextFans && book.has(id) ? book : null, sums = now ? this.points : this.bank, f = at?.get(id);
    const took = f ? Math.min(pts, f.points, sums[from]) : 0;
    if (took) { sums[from] -= took; if (f.points > took) at.set(id, { ...f, points: f.points - took }); else at.delete(id); }
    const v = this.viewer(user);
    v.country = to; v.gave = true;
    this.add(to, pts, { type: 'gift', user, name });
    return took;
  }

  /** A real stream begins: nothing from the rehearsal counts in it. */
  forget() {
    this.bank.fill(0);
    this.nextFans = new Map();
    this.viewers.clear();
    this.called = null;
    this.seen.fill(0);
    this.missed.fill(0);
    this.active = this.starters.slice();
    if (this.phase !== 'lobby') this.start();
  }

  /** Brings a country's aircraft into the race on now or about to start; false when there is no place left. */
  enlist(country, name) {
    this.seen[country] = ++this.stamp;
    if (this.active.includes(country)) return true;
    if (!['wait', 'countdown', 'race'].includes(this.phase)) return false;
    if (this.active.length >= MAX) {      // a full course: a country nobody supports in this race withdraws, whoever was quiet longest first
      const idle = this.active.filter(i => !this.points[i] && !this.bank[i]).sort((a, b) => this.seen[a] - this.seen[b])[0];
      if (idle === undefined) return false;
      this.active.splice(this.active.indexOf(idle), 1);
      this.notify('leave', { country: idle });
    }
    this.active.push(country);
    this.missed[country] = 0;
    if (this.phase === 'race' && this.bank[country]) {       // what waited for a place flies along with it
      this.points[country] += this.bank[country];
      this.bank[country] = 0;
      this.reached[country] = ++this.stamp;
      for (const [k, f] of this.nextFans) if (f.country === country) { this.fans.set(k, { ...f, points: f.points + (this.fans.get(k)?.points ?? 0) }); this.nextFans.delete(k); }
      this.recalled();
    }
    this.notify('enter', { country, name });
    return true;
  }

  /** Whose support sends the next race off, from what is waiting for it. */
  recalled() {
    const [next] = this.nextFans.values(), c = this.bank.findIndex(b => b > 0);
    this.called = next ? { country: next.country, name: next.name } : c >= 0 ? { country: c, name: '' } : null;
  }

  /** Who is on the course when a race is set up: the starters, everyone who flew in the last one, and every country supported since. */
  seat() {
    const held = this.bank.map((_, i) => i).filter(i => this.bank[i] > 0).sort((a, b) => this.banked[a] - this.banked[b]);
    const flown = this.chosen ? this.active.filter(i => this.seen[i] > 0) : this.active;
    this.chosen = false;
    const all = [...new Set([...this.starters, ...flown, ...held])];
    const least = (a, b) => this.points[a] - this.points[b] || this.seen[a] - this.seen[b] || all.indexOf(b) - all.indexOf(a);
    while (all.length > MAX) {            // support that waits goes before an idle country, and the least supported in the last race makes room first
      const [out] = all.filter(i => !this.bank[i]).sort(least);
      if (out === undefined) break;
      all.splice(all.indexOf(out), 1);
    }
    if (all.length > MAX) all.sort((a, b) => this.missed[b] - this.missed[a] || this.bank[b] - this.bank[a]);      // all of them have support waiting: whoever was left out goes first
    this.active = all.slice(0, MAX);
  }

  /** The host picks other starters: countries that viewers brought in stay. */
  choose(starters) {
    this.starters = starters;
    this.chosen = true;                   // the old starters nobody supports leave when the next race is set up, not in the middle of this one
  }

  /** Every viewer's country as [viewer, country id, gave, waiting points, name, likes], to be kept on the device, and back again. `same`: in the same broadcast. */
  choices() { return [...this.viewers].filter(([, v]) => v.country >= 0 || v.pending || v.likes).map(([key, v]) => [key, this.list[v.country]?.id ?? '', +v.gave, v.pending, v.pending ? v.name : '', v.likes]); }
  recall(choices, same = false) {
    for (const [key, id, gave, pending, name, likes] of choices) {
      const c = this.list.findIndex(x => x.id === id), known = this.viewers.has(key);
      if (c < 0 && !same) continue;
      const v = this.viewer(key);
      if (same && !known) Object.assign(v, { gave: !!gave, pending: pending || 0, name, likes: likes || 0 });
      if (c < 0 || v.country >= 0) continue;
      v.country = c;
      const held = v.pending;
      v.pending = 0;
      if (held) { v.gave = true; this.add(c, held, { type: 'gift', user: key, name: v.name }); }
    }
  }

  /** The race as it stands, for the device to keep, and back again after the page was closed. */
  save() {
    const { phase, left, length, active, points, reached, bank, banked, seen, missed, stamp, mark } = this;
    return { ids: this.list.map(c => c.id).join(), phase, left, length, active, points, reached, bank, banked, seen, missed, stamp, mark, fans: [...this.fans], nextFans: [...this.nextFans] };
  }
  load(d) {
    if (d?.ids !== this.list.map(c => c.id).join()) return false;
    const { phase, left, ids, fans, nextFans, ...rest } = d;
    Object.assign(this, rest, { fans: new Map(fans), nextFans: new Map(nextFans), leader: -1 });
    this.recalled();
    if (phase === 'race') { this.leader = Math.max(...this.points) > 0 ? this.ranking()[0] : -1; this.enter('race', left); }
    else if (phase === 'lobby') this.enter('lobby', 0);
    else this.start();                    // what waited is in the bank; a race that had ended has already been counted
    return true;
  }

  add(country, pts, ev) {
    if (!(pts > 0)) return;
    const seated = this.enlist(country, ev.name), live = this.phase === 'race' && seated;
    if (['wait', 'countdown', 'race'].includes(this.phase) && !seated) { this.missed[country] ||= 1; this.notify('full', { country, name: ev.name }); }   // no place left: it counts, and flies, in the next race
    if (live) {
      this.points[country] += pts;
      this.reached[country] = ++this.stamp;
    } else {
      this.bank[country] += pts;
      this.banked[country] = ++this.stamp;
      this.called ??= { country, name: ev.name };
    }
    if (ev.user) {
      const fans = live ? this.fans : this.nextFans, key = ev.user + '|' + country, f = fans.get(key) ?? { points: 0 };   // one viewer may back several countries
      fans.set(key, { user: ev.user, name: ev.name, country, points: f.points + pts });
    }
    this.notify('cheer', { country, points: pts, name: ev.name, type: ev.type, banked: !live });
    if (this.phase === 'wait' && this.called) this.launch();
    if (live) {
      const first = this.ranking()[0];
      if (first !== this.leader && this.points[first] > 0) { this.leader = first; this.notify('lead', { country: first }); }
    }
  }

  /** Country indexes from first to last. */
  ranking() {
    return this.active.slice()
      .sort((a, b) => this.points[b] - this.points[a] || this.reached[a] - this.reached[b] || a - b);
  }

  /** country -> its best supporter in this race */
  best() {
    const best = new Map();
    for (const f of this.fans.values()) if (f.points > (best.get(f.country)?.points ?? 0)) best.set(f.country, f);
    return best;
  }

  /** The best supporter of each of the first three countries, in order. */
  heroes(order) {
    const best = this.best();
    return order.slice(0, PLACES).map((c, i) => best.has(c) && { ...best.get(c), place: i + 1 }).filter(Boolean);
  }

  /** The points of every race each country ended among the first three; its level follows from them. */
  setXp(xp) {
    this.xp = xp;
    this.levels = xp.map(levelOf);
  }

  /** Who flies after the winner, a light show each: the second and the third. */
  salutes() { return this.result.heroes.filter(h => h.place > 1); }

  /** How long the podium takes: the show, the light ones, the results, and the supporters' page. */
  long() { return this.result.winner < 0 ? PODIUM : SHOW + this.salutes().length * SALUTE + PODIUM + (this.result.heroes.length ? PAGE : 0); }

  /** Which of these parts is on, and how far into it. */
  act() {
    if (this.phase !== 'podium' || !(this.result.winner >= 0)) return { part: 'results', t: 0 };
    const all = this.salutes(), t = this.long() - this.left, after = t - SHOW - all.length * SALUTE;
    if (t < SHOW) return { part: 'show', t };
    if (after < 0) { const i = Math.min(all.length - 1, Math.floor((t - SHOW) / SALUTE)); return { part: 'salute', i, hero: all[i], t: t - SHOW - i * SALUTE }; }
    return after < PODIUM || !this.result.heroes.length ? { part: 'results', t: after } : { part: 'page', t: after - PODIUM };
  }

  /** The aircraft line up; the first support sends them off, also support that came during the last show. `now` does not wait for it. */
  start(now = false) {
    this.seat();                          // looks at the points of the race before
    this.points.fill(0);
    this.reached.fill(0);
    this.result = null;
    if (this.settings.launch === 'off') this.enter('countdown', COUNTDOWN);
    else if (now || this.called) this.launch();
    else this.enter('wait', 0);
  }

  launch() {
    this.enter('countdown', LAUNCH);
    if (this.called) this.notify('launch', this.called);
  }

  /** `keep`: what this race had counted is not thrown away, the next one begins with it. */
  stop(keep = false) {
    if (keep && this.phase === 'race') {
      for (const i of this.active) if (this.points[i]) { this.bank[i] += this.points[i]; this.points[i] = 0; this.banked[i] = ++this.stamp; }
      for (const [k, f] of this.fans) this.nextFans.set(k, { ...f, points: f.points + (this.nextFans.get(k)?.points ?? 0) });
      this.fans = new Map();
      this.recalled();
    }
    this.enter('lobby', 0);
  }

  enter(phase, seconds) {
    this.phase = phase;
    this.left = seconds;
    this.notify('phase', { phase });
  }

  tick(dt) {
    if (this.phase === 'lobby' || this.phase === 'wait') return;
    this.left -= dt;
    if (this.left > 0) return;
    if (this.phase === 'countdown') {
      const flies = this.list.map((_, i) => this.active.includes(i));
      this.points = this.bank.map((b, i) => flies[i] ? b : 0);
      this.reached = this.banked.slice();
      this.length = this.settings.raceSeconds;
      this.bank = this.bank.map((b, i) => flies[i] ? 0 : b);      // support for countries without a place waits for the next race
      this.fans = new Map([...this.nextFans].filter(([, f]) => flies[f.country]));
      this.nextFans = new Map([...this.nextFans].filter(([, f]) => !flies[f.country]));
      this.leader = -1;
      this.mark = this.stamp;
      this.missed = this.missed.map((m, i) => flies[i] || !this.bank[i] ? 0 : m + 1);
      this.recalled();
      this.enter('race', this.length);
    } else if (this.phase === 'race') {
      const order = this.ranking();
      const winner = this.points[order[0]] > 0 ? order[0] : -1;   // nobody cheered: no winner
      if (winner >= 0) this.wins[winner]++;
      this.result = { order, winner, points: this.points.slice(), heroes: this.heroes(order), xp: {} };
      for (const c of order.slice(0, PLACES)) if (this.points[c] > 0) {
        const from = this.xp[c], to = this.xp[c] = from + this.points[c];
        this.levels[c] = levelOf(to);
        this.result.xp[c] = { from, to };
      }
      this.enter('finish', FINISH);
    } else if (this.phase === 'finish') {
      this.enter('podium', this.long());
    } else if (this.settings.autoNext) this.start();
    else this.stop();
  }
}

/** The points that bring an aircraft to the front, just below the flags. Beyond them it stays there and the others fall behind it. */
export const TOP = 5000;

/**
 * How far ahead each aircraft flies, from 0 (the starting row) to 1 (the front), given the points in order of rank.
 * Its own points carry it forward and keep it there; whoever is ranked higher is always a clear step ahead,
 * a longer one when the support is far apart.
 */
export function ahead(points) {
  const n = points.filter(p => p > 0).length, step = Math.min(.18, .85 / Math.max(1, n)), at = points.map(() => 0);
  for (let i = n - 1; i >= 0; i--) {
    const own = (Math.log1p(points[i] / 20) / Math.log1p(TOP / 20)) ** .6;      // 1 coin .29, 10 .61, 70 .85
    at[i] = i === n - 1 ? own : Math.max(own, at[i + 1] + step * (.5 + .5 * (1 - points[i + 1] / points[i])));
  }
  return at[0] > 1 ? at.map(a => a / at[0]) : at;
}

/**
 * The same over the whole length of the course: the last one is back at the start, the leader at the front, and the rest are strung out
 * between them, half by rank and half by how much of the leader's support they have.
 */
export function strung(points, worth = 30) {
  const n = points.length, top = points[0], last = points[n - 1], lead = Math.min(1, .4 + .6 * top / worth), none = last > 0 ? 0 : 1, flown = points.filter(p => p > 0).length;
  return points.map((p, i) => !(p > 0) ? 0 : i === 0 ? lead : lead * .92 * (.55 * (flown - 1 - i + none) / Math.max(1, n - 1) + .45 * Math.sqrt((p - last) / (top - last || 1))));
}

/**
 * Where aircraft fly side by side without touching: each keeps its lane, and those level with each other move a little
 * into the room beside them that others have left. `row` runs from left to right: { lane, z, half (its span), far (how long it is) }.
 * Nobody leaves its lane by more than `most`, changes places, or goes past the outermost lanes.
 */
export function apart(row, most, gap) {
  const x = row.map(r => r.lane), n = row.length, left = Math.min(...x), right = Math.max(...x), pairs = [];
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
    const k = Math.max(0, Math.min(1, (1.8 - Math.abs(row[a].z - row[b].z) / ((row[a].far + row[b].far) / 2)) / .6));      // 1: level, 0: clear of each other
    if (k > 0) pairs.push([a, b, (row[a].half + row[b].half + gap) * k * k * (3 - 2 * k)]);
  }
  if (!pairs.length) return x;
  for (let turn = 0; turn < 150; turn++) {           // all give way together, so what is missing is shared evenly
    const push = x.map((v, i) => (row[i].lane - v) * .02);
    for (const [a, b, need] of pairs) { const less = need - (x[b] - x[a]); if (less > 0) { push[a] -= less * .3; push[b] += less * .3; } }
    for (let i = 0; i < n; i++) x[i] = Math.max(left, row[i].lane - most, Math.min(right, row[i].lane + most, x[i] + push[i]));
  }
  return x;
}
