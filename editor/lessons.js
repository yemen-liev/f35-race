// The lessons, one after the other. A step is a line to type, what it does, and how it is known to be there.
// `ok` may find what is written with other words or spaces: what matters is the tag, not the sentence in it.
// A rule of the style is there when its value (a colour, unless told otherwise) is written to the end, up to its ; or its }.
const rule = (tag, what, value = '#[\\da-f]{3,8}|[a-z]{3,}') => new RegExp(`<style>(?:[\\s\\S]*[\\s}])?${tag}\\s*\\{(?:[^}]*[\\s;])?${what}\\s*:\\s*(?:${value})\\s*[;}][\\s\\S]*</style>`, 'i');
export const LESSONS = [
  {
    name: 'الدرس 1: أول صفحة',
    steps: [
      { type: '<!DOCTYPE html>', why: 'يقول للمتصفح: هذي صفحة ويب حديثة.', ok: /<!doctype\s+html\s*>/i },
      { type: '<html lang="ar" dir="rtl">', why: 'تبدأ الصفحة. لغتها عربي واتجاهها من اليمين.', ok: /<html(?=[^>]*\slang="ar")(?=[^>]*\sdir="rtl")[^>]*>/i },
      { type: '<meta charset="utf-8">', why: 'عشان العربي يطلع حروف صحيحة، مو رموز.', ok: /<meta\s+charset="utf-8"\s*\/?>/i },
      { type: '<meta name="viewport" content="width=device-width">', why: 'يخلي الصفحة على مقاس الجوال.', ok: /<meta(?=[^>]*\sname="viewport")(?=[^>]*\scontent="width=device-width[^"]*")[^>]*>/i },
      { type: '<title>لوحتي</title>', why: 'الاسم اللي يطلع في تبويب المتصفح.', ok: /<title>[^<]*\S[^<]*<\/title>/i },
      { type: '<h1>لوحة التحكم</h1>', why: 'عنوان كبير. شوفه يطلع تحت.', ok: /<h1>[^<]*\S[^<]*<\/h1>/i },
      { type: '<p>أول صفحة أكتبها بيدي</p>', why: 'سطر كلام عادي.', ok: /<p>[^<]*\S[^<]*<\/p>/i },
      { type: '</html>', why: 'تنتهي الصفحة. العلامة / معناها: سكّر اللي فتحته.', ok: /<\/html\s*>/i },
      { say: 'تمرين: زد سطر <p> ثاني قبل </html> واكتب فيه اسمك.', ok: /(<p>[^<]*\S[^<]*<\/p>[\s\S]*){2}/i },
    ],
  },
  {
    name: 'الدرس 2: الألوان',
    steps: [
      { type: '<style>', why: 'هنا نكتب الألوان. حطه في سطر جديد تحت <title>.', ok: /<style>/i },
      { type: '</style>', why: 'سكّره في السطر اللي تحته. الباقي كله نكتبه بينهم.', ok: /<style>[\s\S]*<\/style>/i },
      { type: 'body { background: #0f0906; }', why: 'اكتبه بين الاثنين. body الصفحة كلها، و background لون الخلفية.', ok: rule('body', 'background(?:-color)?') },
      { type: 'color: #f7ecd9;', why: 'اختفى الكلام لأنه أسود على غامق. color لون الكلام، زده قبل } في سطر body.', ok: rule('body', 'color') },
      { type: 'h1 { color: #e6bd6a; }', why: 'في سطر جديد تحته. h1 العنوان، وخلّيناه ذهبي.', ok: rule('h1', 'color') },
      { say: 'تمرين: اكتب لحالك سطر يخلي p لونه أخضر. رقم الأخضر #5fd39a', ok: rule('p', 'color') },
    ],
  },
  {
    name: 'الدرس 3: الزر',
    steps: [
      { type: '<button>ابدأ السباق</button>', why: 'اكتبه في سطر جديد تحت آخر <p>. الكلام اللي بينهم يطلع على الزر.', ok: /<button\b[^>]*>[^<]*\S[^<]*<\/button>/i },
      { type: 'button { background: #e6bd6a; }', why: 'ارجع فوق، في سطر جديد قبل </style>. لوّنّا الزر ذهبي.', ok: rule('button', 'background(?:-color)?') },
      { type: 'font-size: 20px;', why: 'زده قبل } في سطر button. حجم الكلام اللي على الزر.', ok: rule('button', 'font-size', '\\d+px') },
      { type: 'padding: 14px 24px;', why: 'زده بعده. يكبّر الزر حول الكلام: 14 فوق وتحت، و 24 يمين ويسار.', ok: rule('button', 'padding', '\\d+px(?:\\s+\\d+px)*') },
      { type: 'border: 0;', why: 'زده بعده. يشيل الخط اللي حول الزر.', ok: rule('button', 'border', '0|none') },
      { type: 'border-radius: 14px;', why: 'زده بعده. يدوّر الزوايا، وكل ما كبر الرقم دارت أكثر.', ok: rule('button', 'border-radius', '\\d+px') },
      { type: `onclick="this.textContent = 'GO'"`, why: 'زده داخل <button بعد مسافة وقبل >. معناه: لما ينضغط، غيّر كلامه. اضغط الزر وجرّب.', ok: /<button\b[^>]*\sonclick="\s*this\.textContent\s*=\s*'[^'"]*[^'"\s][^'"]*'\s*;?\s*"[^>]*>/ },
      { say: 'تمرين: غيّر لون الكلام اللي على الزر. زد color ورقم لون من عندك، قبل } في سطر button.', ok: rule('button', 'color') },
    ],
  },
];
