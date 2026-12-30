// Who drives in the race of cars: the supporters themselves. A viewer writes the name of a car and it joins the race with their name and picture; what they give pushes it, and nobody else's.
// The rules of the race stay those of rules.js, which counts places on a list; here a place of the list is a seat, and its driver changes.
import { Race, normalize, levelOf, MAX } from '../rules.js';

export const CARS = {                                // who made each model is told in models/README.md and in the settings
  lc710: 'لاندكروزر', gclass3: 'جي كلاس', defender0: 'ديفندر', wrangler0: 'رانجلر', pajero1: 'باجيرو', sclass0: 'إس كلاس', eclass0: 'إي كلاس', bmwm1: 'بي إم M3', rollsroyce0: 'رولز رويس',
  p9110: 'بورش 911', ferrari2: 'فيراري', camaro3: 'كمارو', corvette0: 'كورفيت', gtr3: 'جي تي آر', accord0: 'أكورد', camry0: 'كامري', tucson1: 'توسان',
};
const IDS = Object.keys(CARS);

/* ---------- paint: colours real cars are sold in. `lights`: what its fireworks and its coloured smoke take from it ---------- */
export const PAINTS = {
  white: { hex: '#e9e8e3', lights: ['#fff1d6', '#8fc7ff'], words: 'ابيض بيضاء بيضا لؤلؤي white pearl' }, black: { hex: '#0b0c0e', lights: ['#ffb547', '#dfe8ff'], words: 'اسود سوداء سودا black' },
  silver: { hex: '#a9adb0', lights: ['#dbe7f5', '#7fb2ff'], words: 'فضي فضيه سلفر silver' }, grey: { hex: '#4c5156', lights: ['#a9c4e6', '#ffc77a'], words: 'رمادي رماديه رصاصي رصاصيه تيتانيوم grey gray' },
  sand: { hex: '#bfa479', lights: ['#ffd08a', '#ff9a4a'], words: 'بيج رملي رمليه صحراوي beige sand' }, red: { hex: '#8f0b12', lights: ['#ff3b30', '#ffb089'], words: 'احمر حمراء حمرا red' },
  wine: { hex: '#3f0a15', lights: ['#ff4a6b', '#ffb547'], words: 'عنابي عنابيه خمري burgundy maroon' }, blue: { hex: '#123a86', lights: ['#3f8dff', '#9fe0ff'], words: 'ازرق زرقاء زرقا blue' },
  navy: { hex: '#0c1a36', lights: ['#4d86ff', '#dfe8ff'], words: 'كحلي كحليه نيلي navy' }, green: { hex: '#16382a', lights: ['#3ddc84', '#d8ffb0'], words: 'اخضر خضراء خضرا green' },
  olive: { hex: '#454733', lights: ['#c9d36a', '#ffd08a'], words: 'زيتي زيتيه عسكري olive' }, yellow: { hex: '#dba600', lights: ['#ffd400', '#ff9a1f'], words: 'اصفر صفراء صفرا yellow' },
  orange: { hex: '#bf4a08', lights: ['#ff8a1e', '#ffd08a'], words: 'برتقالي برتقاليه orange' }, brown: { hex: '#3d291b', lights: ['#ff9a4a', '#ffd9a0'], words: 'بني بنيه brown' }, gold: { hex: '#9c7a3a', lights: ['#ffc04a', '#fff1d6'], words: 'ذهبي ذهبيه gold' },
};
// what each is mostly seen in, the likeliest first: the next one is taken when the same car is there in that colour already
const SOLD = {
  lc710: 'sand white silver red navy', gclass3: 'black white grey olive navy', rr0: 'white black grey navy', defender0: 'green white grey sand black', wrangler0: 'red yellow black white orange', pajero1: 'white silver green sand', sclass0: 'black silver white navy', eclass0: 'silver black white grey',
  bmwm1: 'blue white grey black yellow', rollsroyce0: 'black white wine navy', p9110: 'yellow red silver black blue', ferrari2: 'red yellow black white', camaro3: 'yellow black red orange white', corvette0: 'red blue white black yellow', gtr3: 'silver blue white orange black', accord0: 'white silver grey black', camry0: 'white black silver red grey blue', tucson1: 'blue white silver red',
};

/* ---------- the names people write. `*`: a make alone, which gives way to a model named beside it ---------- */
const NAMES = {
  lc710: 'شاص|شاصي|شاص تويوتا|جيب شاص|شاص ونيت|لاند كروزر|لاندكروزر|لاند كروز|لاندكروز|لانكروزر|لندكروزر|لند كروزر|لاند كروسر|لاندكروسر|جيب لاندكروزر|جيب|جيب ربع|جيب صالون|برادو|هايلكس|هايلوكس|هيلوكس|هايلكس غمارتين|غمارتين|غمارة|ونيت|وانيت|ددسن|فورتشنر|اف جي|في اكس ار|جي اكس ار|لاندكروزر 71|لكزس جيب|تاهو|سوبربان|يوكن|جمس|سييرا|سلفرادو|اف 150|رابتور|land cruiser|landcruiser|lc|lc70|lc71|lc79|lc300|shas|prado|hilux|fortuner|fj|vxr|gxr|lx|lx570|lx600|tahoe|suburban|yukon|gmc|silverado|raptor|f150|*تويوتا|*toyota',
  gclass3: 'جي كلاس|جيكلاس|جي كلاسك|جي كلس|جي كلاص|جيب مرسيدس|مرسيدس جي كلاس|جي 63|جي63|جي 500|جي واجن|جي واغن|g class|gclass|g wagon|gwagon|g wagen|g63|g 63|g500|g 500|amg g63',
  rr0: 'رنج|رنج روفر|رنجروفر|رينج|رينج روفر|رينجروفر|رنج سبورت|رنج روفر سبورت|فوج|رنج فوج|رنج فوق|رينج فوج|فيلار|ايفوك|روفر|range|range rover|rangerover|vogue|velar|evoque',
  defender0: 'ديفندر|دفندر|ديفيندر|دفيندر|لاند روفر|لاندروفر|لاند روفر ديفندر|لاندروفر ديفندر|ديسكفري|defender|land rover|landrover',
  wrangler0: 'رانجلر|رانقلر|رنجلر|رنقلر|رانغلر|رانجلير|جيب رانجلر|جيب رانقلر|روبيكون|جلاديتور|قلاديتور|برونكو|wrangler|rubicon|gladiator|jeep|bronco',
  pajero1: 'باجيرو|باجرو|بجيرو|باجيروو|باجير|ميتسوبيشي باجيرو|باترول|نيسان باترول|فتك|في تك|سفاري|سوبر سفاري|نيسان سفاري|باثفايندر|اكس تيرا|اكستيرا|مونتيرو|pajero|montero|patrol|safari|vtc|xterra|pathfinder|*ميتسوبيشي|*متسوبيشي|*mitsubishi',
  sclass0: 'اس كلاس|اسكلاس|اس كلاص|مرسيدس اس كلاس|اس 500|اس500|اس 580|شبح|الشبح|بانوراما|مايباخ|لكزس|لكسز|لكزز|جينيسس|جنسس|s class|sclass|s500|s 500|s580|s63|maybach|lexus|ls|ls460|genesis|*مرسيدس|*مرسيدس بنز|*بنز|*mercedes|*mercedes benz|*benz|*amg',
  eclass0: 'اي كلاس|ايكلاس|مرسيدس اي كلاس|اي 200|اي 300|اي200|اي300|سي كلاس|سي 200|سي200|سي 300|e class|eclass|e200|e 200|e300|e 300|e350|e63|c class|cclass|c200|c300|c63|اودي|audi|a4|a6|a8',
  bmwm1: 'ام 3|ام3|ام 4|ام4|ام 5|ام5|بي ام ام 3|بي ام 3|بي ام m3|بي ام دبليو ام 3|m3|m4|m5|m 3|m 4|m 5|bmw m3|bmw m4|bmw m5|الفئه السابعه|الفئه الخامسه|*بي ام|*بي ام دبليو|*بي ام دبل يو|*بيام|*بمو|*بي ام دبليوه|*bmw|*bm',
  rollsroyce0: 'رولز|رولز رويس|رولزرويس|رولس|رولس رويس|رولز رايز|رولز رايس|روز رايس|رولزرايس|روز رايز|روزرايز|روز رويس|رولزرايز|قوست|غوست|جوست|فانتوم|كولينان|كولنان|بنتلي|بنتلي كونتيننتال|بنتايجا|rolls|rolls royce|rollsroyce|ghost|phantom|cullinan|bentley|bentayga',
  p9110: 'بورش|بورشه|بورشا|بورش 911|بورشه 911|911|كاريرا|كاريرا اس|تيربو اس|جي تي 3|كايمان|بوكستر|تايكان|باناميرا|بنميرا|كايين|بورش ماكان|بورش كاين|بورش كايين|بورش باناميرا|بورش تايكان|porsche|porsche 911|carrera|gt3|gt3 rs|taycan|panamera|cayenne|macan|cayman',
  ferrari2: 'فيراري|فراري|فيرارى|فيرري|فيراري 348|348|لمبرقيني|لمبرجيني|لمبورجيني|لامبورجيني|لامبورغيني|لمبورغيني|لامبورقيني|لمبو|لامبو|اوروس|هوراكان|افنتادور|مكلارين|ماكلارين|بوغاتي|بوقاتي|بوجاتي|شيرون|فايرون|كونيسيج|ferrari|lamborghini|lambo|urus|huracan|aventador|mclaren|bugatti|chiron',
  camaro3: 'كمارو|كامارو|كمارو اس اس|كاميرو|كمرو|موستنج|موستنق|موستانج|موستانق|موستنغ|فورد موستنج|تشالنجر|شالنجر|تشلنجر|شلنجر|دودج تشالنجر|تشارجر|شارجر|دودج تشارجر|دودج شارجر|هيلكات|camaro|mustang|challenger|charger|hellcat|dodge challenger|dodge charger|*شفروليه|*شيفروليه|*شفرليه|*دودج|*فورد|*chevrolet|*chevy|*dodge|*ford',
  corvette0: 'كورفيت|كورفت|كورفيتت|كرفت|كورفيت سي 8|سي 8|سي8|corvette|c8|c7|vette|فايبر|viper',
  gtr3: 'جي تي ار|جيتيار|نيسان جي تي ار|جي تي ار نيسان|سكاي لاين|سكايلاين|سوبرا|تويوتا سوبرا|نيسان زد|زد 350|زد 370|زد 400|350 زد|370 زد|ار 35|ار 34|gtr|gt r|r35|r34|nissan gtr|skyline|supra|toyota supra|350z|370z|400z|rx7|rx 7|*نيسان|*nissan',
  accord0: 'اكورد|هوندا اكورد|سيفيك|سيفك|هوندا سيفيك|كورولا|كرولا|افالون|سوناتا|سوناتا هيونداي|النترا|ازيرا|التيما|مكسيما|ماكسيما|صني|سنترا|مازدا|مازدا 6|يارس|كيا|كي 5|كيه فايف|اوبتيما|سيراتو|ماليبو|كابرس|كابريس|توروس|كراون|لومينا|accord|honda accord|civic|corolla|avalon|sonata|elantra|azera|altima|maxima|sunny|sentra|mazda|yaris|kia|k5|optima|cerato|malibu|caprice|lumina|taurus|*هوندا|*honda',
  camry0: 'كامري|كمري|كامرى|كمرى|كاميري|تويوتا كامري|كامري تويوتا|كامري هايبرد|كامري هايبرد تويوتا|كامري جراند|كامري سبورت|camry|toyota camry|camry hybrid|toyota camry hybrid|camry xv80|camri',
  tucson1: 'توسان|توكسون|توسون|هيونداي توسان|سانتافي|سنتافي|سانتا في|باليسيد|بالسيد|كريتا|سبورتاج|سورينتو|سيلتوس|راف فور|راف 4|راف4|كرولا كروس|سي ار في|كوليوس|اكستريل|اكس تريل|جيتور|جيلي|شانجان|هافال|تيجو|شيري تيجو|ام جي|اكسبلورر|تراكس|كابتيفا|tucson|santafe|santa fe|palisade|creta|sportage|sorento|rav4|rav 4|crv|koleos|xtrail|x trail|jetour|geely|changan|haval|chery|mg|explorer|*هيونداي|*هونداي|*هيونداى|*hyundai',
};
const spell = text => normalize(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const WORDS = new Map(), HUES = new Map(); let LONG = 1;
for (const [car, all] of Object.entries(NAMES)) for (const w of all.split('|')) { const make = w[0] === '*', words = spell(w.replace('*', '')); LONG = Math.max(LONG, words.length); WORDS.set(words.join(' '), { car, make }); }
for (const [hue, p] of Object.entries(PAINTS)) for (const w of p.words.split(' ')) HUES.set(spell(w).join(' '), hue);
// words that go with a car's name and say nothing else: "my car", "I want", "its colour", a year
const BESIDE = new Set(spell('سيارة سياره سيارتي سيارتى موتر موتري عربيه عربيتي ابي ابغى ابغي اريد بدي ودي احب عندي حقي دخل دخلني دخلوني دخلو ادخل بدخل لون لونها لونه موديل فل كامل انا يا هات عطني اعطني ابو اوتوماتيك جديد جديده my car a the i want color colour model with new please'));
const close = (a, b) => {                              // one letter wrong, missing or too many
  if (Math.abs(a.length - b.length) > 1) return false; let i = 0, j = a.length, k = b.length; while (i < j && i < k && a[i] === b[i]) i++; while (j > i && k > i && a[j - 1] === b[k - 1]) j--, k--; return j - i <= 1 && k - i <= 1;
};
const alone = [...WORDS].filter(([w]) => w.length > 5 && !w.includes(' '));
const known = words => { const w = words.join(' '); return WORDS.get(w) ?? (words[0].length > 3 && words[0].startsWith('ال') ? WORDS.get(w.slice(2)) : undefined); };

/** The car a comment names, and its colour if it says one: { car, hue }. null for any comment that says something else as well: talk about cars brings none in. */
export function carNamed(text) {
  const words = spell(text); if (words.length > 8) return null;
  let found = null, hue = null;
  for (let i = 0; i < words.length;) {
    let hit, n = Math.min(LONG, words.length - i); for (; n > 0; n--) if ((hit = known(words.slice(i, i + n)))) break;
    const w = words[i], bare = w.length > 4 && w.startsWith('ال') ? w.slice(2) : w;
    if (!hit && (HUES.has(w) || HUES.has(bare))) { hue ??= HUES.get(w) ?? HUES.get(bare); i++; continue; }
    if (!hit && (BESIDE.has(w) || /^\d+$/.test(w))) { i++; continue; }
    if (!hit && bare.length > 5) { hit = alone.find(([name]) => close(name, bare))?.[1]; n = 1; }
    if (!hit) return null;
    if (found && !found.make && !hit.make && found.car !== hit.car) return null;       // two cars: which one?
    if (!found || found.make) found = hit;
    i += Math.max(1, n);
  }
  return found && { car: CARS[found.car] ? found.car : 'defender0', hue };
}

/* ---------- the seats ---------- */
export const SEATS = 16, LEFT = 9;                   // more than MAX: those who wait for the next race have one too. LEFT: seconds until the seat of a car that left is given to another, it is still driving out of the picture
const empty = k => ({ id: 'd' + k, user: '', name: '', car: IDS[k % IDS.length], hue: 'white', colors: PAINTS.white.lights, words: [], next: null });
export const seats = () => Array.from({ length: SEATS }, (_, k) => empty(k));
const BOOK = 3000;                                   // drivers whose level is kept on the phone

export class Drivers extends Race {
  constructor(list, settings, notify) {
    super(list, settings, notify, []);
    this.gifts = list.map(() => undefined);          // no gift belongs to anybody: every gift pushes its sender's own car
    this.gone = list.map(() => -99); this.paid = list.map(() => 0); this.time = 0;
    this.book = new Map();                           // driver -> [points for the level, races won, name]
  }

  /** The seat a viewer has, or -1. */
  seatOf(user) { return user ? this.list.findIndex(c => c.user === user) : -1; }

  /** The colour for one more of a car: the one asked for, or the likeliest that none of the others there has. */
  paint(car, hue, seat = -1) {
    if (PAINTS[hue]) return hue;
    const sold = SOLD[car].split(' '), there = this.list.filter((c, i) => i !== seat && c.user && c.car === car && (this.active.includes(i) || this.bank[i] > 0)).map(c => c.hue);
    return sold.find(h => !there.includes(h)) ?? sold[there.length % sold.length];
  }

  /** A car for whoever gives without having named one: another than those that are there. */
  any(user) {
    const there = new Set(this.active.map(i => this.list[i].car)), free = IDS.filter(id => !there.has(id)), all = free.length ? free : IDS;
    let n = 7; for (const ch of String(user)) n = (n * 31 + ch.codePointAt(0)) >>> 0; return { car: all[n % all.length], hue: null };
  }

  /** Gives a viewer a seat with this car, or the one they have; -1 when every seat is taken. */
  board(user, name, want) {
    let i = this.seatOf(user); const v = this.viewer(user);
    if (i < 0) {
      for (let k = 0; k < this.list.length; k++) {   // a new seat, else the one whose driver has been quiet longest, never of somebody who races or waits with points
        if (this.active.includes(k) || this.bank[k] > 0 || this.time - this.gone[k] < LEFT) continue;
        if (i < 0 || this.seen[k] < this.seen[i]) i = k;
      }
      if (i < 0) return -1;
      this.release(i);
      want ??= v.car ? { car: v.car, hue: v.hue } : this.any(user);
      Object.assign(this.list[i], { user, name });
      const [xp = 0, won = 0] = this.book.get(user) ?? []; this.xp[i] = xp; this.levels[i] = levelOf(xp); this.wins[i] = won; this.points[i] = this.reached[i] = this.missed[i] = this.paid[i] = 0; this.seen[i] = ++this.stamp;
      v.country = i; this.drive(i, want);
    } else {
      const c = this.list[i]; if (name) c.name = name; v.country = i;
      if (want && (want.car !== c.car || want.hue && want.hue !== c.hue)) {
        if (this.active.includes(i) && ['race', 'finish', 'podium'].includes(this.phase)) { c.next = want; this.notify('swap', { country: i, name, car: want.car }); }      // in the middle of a race nobody changes cars
        else this.drive(i, want);
      }
    }
    return i;
  }
  drive(i, want) {
    const c = this.list[i], v = this.viewer(c.user); c.next = null;
    c.hue = this.paint(want.car, want.hue, i); c.car = want.car; c.colors = PAINTS[c.hue].lights; v.car = c.car; v.hue = c.hue;
    this.notify('crew', { country: i });
  }
  release(i) {
    const c = this.list[i]; if (!c.user) return;
    this.write(i); const v = this.viewers.get(c.user); if (v) v.country = -1;
    for (const book of [this.fans, this.nextFans]) for (const [k, f] of book) if (f.country === i) book.delete(k);
    Object.assign(c, empty(i));
  }

  handle(ev) {
    const v = this.viewer(ev.user); v.name = ev.name;
    if (ev.type === 'comment') {
      const want = carNamed(ev.text); if (!want) return;
      const known = this.seatOf(ev.user), i = this.board(ev.user, ev.name, want);
      if (i < 0) { v.car = want.car; v.hue = this.paint(want.car, want.hue); this.notify('full', { country: -1, name: ev.name }); return; }
      if (known < 0) this.notify('join', { country: i, name: ev.name });
      if (!this.enlist(i, ev.name) && !(this.settings.comment > 0) && ['wait', 'countdown', 'race'].includes(this.phase)) this.notify('full', { country: i, name: ev.name });
      this.add(i, this.settings.comment, ev); this.waited(v, i, ev);
    } else if (ev.type === 'like') {
      v.likes += ev.count; if (!v.car && !v.pending || v.likes < this.settings.likesPerPoint) return;      // likes wait until their sender has named a car
      const i = this.board(ev.user, ev.name); if (i >= 0) this.waited(v, i, ev);
    } else if (ev.type === 'gift') {
      const pts = Math.round(ev.coins * this.settings.coin); if (pts <= 0) return;
      v.gave = true; const i = this.board(ev.user, ev.name);
      if (i < 0) { v.pending += pts; this.notify('full', { country: -1, name: ev.name }); return; }      // nothing is lost: it counts with the next thing they do
      this.room(i, pts); this.paid[i] += pts; this.add(i, pts, ev); this.waited(v, i, ev);
    }
  }
  /** Every place is taken and a giver comes: a driver who has given nothing goes back to the next race, with all that was counted for them. */
  room(i, pts) {
    if (this.active.includes(i) || this.active.length < MAX || !['wait', 'countdown', 'race'].includes(this.phase)) return;
    const live = this.phase === 'race', sum = k => live ? this.points[k] : this.bank[k], [out] = this.active.filter(k => !this.paid[k] && sum(k) < pts).sort((a, b) => sum(a) - sum(b) || this.seen[a] - this.seen[b]);
    if (out === undefined) return;
    if (live && this.points[out]) {
      this.bank[out] += this.points[out]; this.points[out] = 0; this.banked[out] = ++this.stamp;
      for (const [k, f] of this.fans) if (f.country === out) { this.nextFans.set(k, { ...f, points: f.points + (this.nextFans.get(k)?.points ?? 0) }); this.fans.delete(k); }
      this.recalled();
    }
    this.out(out); this.notify('leave', { country: out });
  }
  /** What a viewer gave while there was no seat, and their likes. */
  waited(v, i, ev) { const held = v.pending; v.pending = 0; if (held) this.add(i, held, { ...ev, type: 'gift' }); this.likes(v, ev); }
  giftOf() { return -1; }
  assign() { return 0; }
  shift() { return 0; }

  enlist(i, name) {
    const were = this.active.slice(), on = super.enlist(i, name);
    for (const k of were) if (!this.active.includes(k)) this.gone[k] = this.time;
    return on;
  }
  /** Who drives in the next race: first those who gave in the last one or since, then whoever has waited longest for a place, then the others who had points. Whoever had none comes back with a word or a like. */
  seat() {
    if (this.result) for (const i of this.active.slice()) if (!this.points[i] && !this.bank[i]) this.out(i);
    for (const [user, v] of [...this.viewers].filter(([, v]) => v.pending > 0)) {      // who gave while no seat was free
      const i = this.board(user, v.name); if (i < 0) break; const held = v.pending; v.pending = 0; this.paid[i] += held; this.add(i, held, { type: 'gift', user, name: v.name });
    }
    const all = [...new Set([...this.active, ...this.bank.keys()])].filter(i => this.active.includes(i) || this.bank[i] > 0), first = i => (this.paid[i] > 0 ? 2 : 0) + (this.bank[i] > 0 ? 1 : 0);
    const go = new Set(all.slice().sort((a, b) => first(b) - first(a) || this.missed[b] - this.missed[a] || this.points[b] - this.points[a] || this.banked[a] - this.banked[b]).slice(0, MAX));
    for (const i of this.active.slice()) if (!go.has(i)) this.out(i);
    this.active = all.filter(i => go.has(i)); this.paid = this.paid.map((p, i) => this.bank[i] > 0 ? p : 0);
    this.list.forEach((c, i) => { if (c.next) this.drive(i, c.next); });
  }
  out(i) { this.active.splice(this.active.indexOf(i), 1); this.gone[i] = this.time; }
  enter(phase, seconds) { if (phase === 'countdown' && !this.active.length) super.enter('wait', 0); else super.enter(phase, seconds); }      // an empty road waits for its first car
  tick(dt) { this.time += dt; super.tick(dt); }

  forget() {
    this.list.forEach((c, i) => { this.write(i); Object.assign(c, empty(i)); }); this.fans = new Map(); this.result = null;
    if (this.phase === 'race' || this.phase === 'finish' || this.phase === 'podium') this.points.fill(0);
    this.paid.fill(0); super.forget();
  }

  /* what the phone keeps */
  choices() { return [...this.viewers].filter(([, v]) => v.car || v.pending || v.likes).map(([user, v]) => [user, v.car ?? '', v.hue ?? '', +v.gave, v.pending, v.name ?? '', v.likes]); }
  recall(choices, same = false) {
    for (const [user, car, hue, gave, pending, name, likes] of choices) {
      const fresh = !this.viewers.has(user); if (!CARS[car] && !same) continue;
      const v = this.viewer(user); if (CARS[car] && !v.car) { v.car = car; v.hue = hue; }
      if (same && fresh) Object.assign(v, { gave: !!gave, pending: pending || 0, name, likes: likes || 0 });
    }
  }
  save() { return { ...super.save(), crew: this.list.map(({ user, name, car, hue, next }) => user ? { user, name, car, hue, next } : null) }; }
  load(d) {
    if (d?.ids !== this.list.map(c => c.id).join() || d.crew?.length !== this.list.length) return false;
    this.list.forEach((c, i) => { const s = d.crew[i]; Object.assign(c, empty(i)); if (!s || !CARS[s.car]) return; Object.assign(c, s, { colors: (PAINTS[s.hue] ?? PAINTS.white).lights }); Object.assign(this.viewer(s.user), { country: i, car: s.car, hue: s.hue, name: s.name }); });
    this.read(); const { crew, ...rest } = d; const on = super.load(rest); this.list.forEach((c, i) => { if (c.user) this.notify('crew', { country: i }); }); return on;
  }
  write(i) { const c = this.list[i]; if (c.user && (this.xp[i] || this.wins[i])) { this.book.delete(c.user); this.book.set(c.user, [this.xp[i], this.wins[i], c.name]); } }
  read() { this.list.forEach((c, i) => { const [xp = 0, won = 0] = this.book.get(c.user) ?? []; this.xp[i] = xp; this.levels[i] = levelOf(xp); this.wins[i] = won; }); }
  /** Every driver's level and wins, [driver, points, wins, name], and back again. */
  records() {
    this.list.forEach((_, i) => this.write(i));
    if (this.book.size > BOOK) this.book = new Map([...this.book].sort((a, b) => b[1][0] - a[1][0]).slice(0, BOOK));
    return [...this.book].map(([user, r]) => [user, ...r]);
  }
  recorded(all) { this.book = new Map((Array.isArray(all) ? all : []).map(([user, ...r]) => [user, r])); this.read(); }
}
