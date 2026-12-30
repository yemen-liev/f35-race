// The lessons, one after the other. A step is a line to type, what it does, and how it is known to be there.
// `ok` may find what is written with other words or spaces: what matters is the tag, not the sentence in it.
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
];
