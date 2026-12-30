'use strict';
/* The parts of a text somebody may want to hide by themselves: a name, an address, a number, a date, an amount, a password.
   `Named.find(words)` takes the words of one text in the order they are read and gives back [{ from, to, kind }], both ends included.
   English and Arabic; Arabic has no capitals, so its names are known by what stands before them, by how they are joined, or because they are common. */
const Named = (() => {
  const months = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?', mois = 'يناير|فبراير|مارس|أبريل|ابريل|مايو|يونيو|يوليو|أغسطس|اغسطس|سبتمبر|أكتوبر|اكتوبر|نوفمبر|ديسمبر|محرم|صفر|ربيع (?:الأول|الاول|الآخر|الثاني)|جمادى (?:الأولى|الاولى|الآخرة|الثانية)|رجب|شعبان|رمضان|شوال|ذو القعدة|ذو الحجة|ذي القعدة|ذي الحجة';
  const day = '(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day|(?:mon|tue|wed|thu|fri|sat|sun)\\b\\.?|(?:الأحد|الاحد|الاثنين|الإثنين|الثلاثاء|الأربعاء|الاربعاء|الخميس|الجمعة|السبت))[,،]? ', clock = '\\d{1,2}[:.]\\d{2}(?::\\d{2})?(?: ?(?:[ap]\\.?m\\b\\.?|[صم](?!\\p{L})))?|\\d{1,2} ?[ap]\\.?m\\b\\.?';
  const money = '(?:US|A|C|HK|S)?[$€£¥₹₽₺]|﷼|(?:د\\.ب|ر\\.س|د\\.إ|د\\.ك|ر\\.ق|ر\\.ع|ج\\.م|د\\.أ)\\.?', codes = '(?:USD|EUR|GBP|BHD|BD|SAR|SR|AED|Dhs?|KWD|KD|QAR|QR|OMR|EGP|JOD|JD|INR|Rs|CHF|JPY|CNY|TRY)\\b\\.?|B\\.D\\.?', coin = `${money}|(?:dinars?|dollars?|euros?|pounds?|riyals?|dirhams?|fils|rupees?)\\b|(?:دينار|دنانير|ريال|ريالات|درهم|دراهم|دولار|جنيه|يورو|فلس)(?: (?:بحريني|سعودي|كويتي|قطري|عماني|إماراتي|اماراتي|أمريكي|امريكي|مصري|أردني)ا?)?`;
  const amount = '\\d[\\d,.٬٫]*(?: ?(?:million|billion|thousand|[mk]\\b|bn\\b|ألف|آلاف|مليون|مليار))?', place = 'flat|villa|house|building|bldg|road|rd|block|street|st|apartment|apt|unit|floor|room|suite|office|gate|p\\.? ?o\\.? ?box|شقة|فيلا|منزل|بيت|مبنى|بناية|عمارة|طريق|مجمع|شارع|قطعة|غرفة|مكتب|الدور|الطابق|ص\\.ب\\.?|صندوق بريد';
  const G = 'giu', R = [
    ['address', /(?<![^\s<(["'،:])[^\s<>()@:]+@[^\s<>()@]+\.\p{L}{2,}/giu],
    ['link', /(?:https?:\/\/|www\.)\S+/giu],
    ['handle', /(?<![\p{L}\p{N}.])@[\p{L}\p{N}_.]{2,}/gu],
    ['iban', /(?<![\p{L}\p{N}])[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,3})?(?![\p{L}\p{N}])/gu, (t) => /\d{4}/.test(t) && t.replace(/ /g, '').length > 14],
    ['card', /(?<![\d])(?:(?:\d{4}|[*•·x×#]{2,4})[ -]?){3}\d{4}(?!\d)|(?<!\d)3\d{3} \d{6} \d{5}(?!\d)|(?<!\S)(?:[*•·×]{2,}[ -]?)+\d{2,4}(?!\d)/giu],
    ['secret', new RegExp(`(?<=(?:password|passcode|passwort|pin|otp|code|username|user name|user ?id|كلمة السر|كلمة المرور|الرمز|رمز التحقق|اسم المستخدم)(?: (?:is|هو))? ?[:=] ?)[^\\s,،]{3,}`, G)],
    ['date', new RegExp(`(?<![\\p{L}\\p{N}])(?:${day})?(?:\\d{1,2}(?:st|nd|rd|th)?(?: of)? (?:${months})\\b\\.?(?:,? \\d{4})?|(?:${months})\\b\\.? \\d{1,2}(?:st|nd|rd|th)?(?!\\d)(?:,? \\d{4})?|\\d{1,2} (?:من )?(?:${mois})(?:[،,]? \\d{4}(?: ?(?:هـ|م)(?!\\p{L}))?)?|\\d{1,2}([/.-])\\d{1,2}\\1(?:\\d{4}|\\d{2})|\\d{4}([/.-])\\d{1,2}\\2\\d{1,2})(?![\\p{L}\\p{N}.]\\d)`, G)],
    ['time', new RegExp(`(?<![\\p{L}\\p{N}.:,])(?:${clock})(?: ?(?:-|–|to|until|حتى|إلى|الى) ?(?:${clock}))?(?![\\p{N}:])`, G), (t) => /:|m\b/i.test(t)],
    ['amount', new RegExp(`(?:(?<!\\p{L})(?:${money}) ?[-+]?${amount})|(?<![\\p{L}\\d.,])[-+]?${amount} ?(?:${coin})(?!\\p{L})`, G)],
    ['amount', new RegExp(`(?<![\\p{L}\\p{N}.])(?:${codes}) ?[-+]?${amount}|(?<![\\p{L}\\d.,])[-+]?${amount} ?(?:${codes})(?!\\p{L})`, 'gu')],
    ['place', new RegExp(`(?<![\\p{L}\\p{N}])(?:${place})\\.? ?(?:(?:no|number|رقم)\\b\\.? ?)?\\d+[A-Z]?\\b(?:[,،]? (?:-|–)? ?(?:${place})\\.? ?(?:(?:no|number|رقم)\\b\\.? ?)?\\d+[A-Z]?\\b)*`, G)],
    ['place', /(?<![\p{L}\p{N}])\d+[A-Za-z]? (?:\p{Lu}[\p{L}'’.-]+ ){1,3}(?:Street|St|Road|Rd|Avenue|Ave|Lane|Ln|Drive|Dr|Boulevard|Blvd|Court|Ct|Square|Sq|Way|Highway|Hwy|Terrace|Close|Crescent)(?!\p{L})/gu],
    ['number', /(?<![\p{L}\p{N}.,])(?:\+|00)?\(?\d(?:[()./ -]{0,2}\d){6,17}(?!\p{N})/gu, (t) => !/ (?:19|20)\d\d$/.test(t) || t.startsWith('+')],
    ['code', /(?<!\S)[^\s\p{L}\p{N}]{0,2}(?=[\p{L}\p{N}_/#.-]*\d)(?=(?:[^\s\d]*\d){3})[\p{L}\p{N}#][\p{L}\p{N}_/#:.-]*/gu],
    ['number', /(?<![\p{L}\p{N}])[#№]?\d[\d,.:/]*\d(?!\p{N})/gu, (t) => t.replace(/\D/g, '').length > 2],
  ];
  const LEAD = /^(Dear|Hi|Hello|Hey|The|This|That|These|Those|It|He|She|We|You|They|There|Here|From|To|By|For|With|And|Or|But|So|As|At|In|On|Of|Is|Are|Was|My|Your|Our|His|Her|Their|If|When|While|After|Before|Then|Now|Today|Yesterday|Tomorrow|Thanks|Thank|Regards|Please|Yes|No|Not|New|Re|Fwd|Sent|Call|Ask|Tell|Write|Meet|See|Send|Reply|Attn|Cc|Bcc|Subject|Name|What|Who|Why|How|Where|Which|Also|Just|All|Every|Some|Any|I|I'm|I’m|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)$/;
  const TITLE = /^(Mr|Mrs|Ms|Miss|Dr|Prof|Eng|Sir|Sheikh|Shaikh|Sheikha|Shaikha|Capt|Professor|Doctor)\.?$/, JOIN = /^(bin|bint|ibn|al|el|de|da|dos|van|von|der|den|la|le|di|abu|umm|st)$/i;
  const COMMON = new Set('محمد أحمد احمد محمود حسن حسين علي عمر عثمان خالد يوسف إبراهيم ابراهيم إسماعيل اسماعيل عبدالله عبدالرحمن عبدالعزيز عبدالكريم عبدالرحيم عبداللطيف عبدالحميد فهد فيصل سلمان سلطان ناصر نواف بدر تركي ماجد مازن مشعل مبارك جاسم جاسر قاسم كريم مصطفى طارق زياد زيد ياسر ياسين هاني هشام وليد وائل سامي سمير رامي رائد راشد حمد حمزة حامد صالح عيسى موسى سعد سعود سعيد عادل عماد عمار أيمن ايمن أنس انس أسامة اسامة بلال جابر جعفر رضا مهدي هادي عباس فراس غسان نبيل نادر منصور مروان يعقوب داود أيوب ايوب زكريا فاطمة مريم زينب خديجة عائشة سارة نورة ليلى هدى منى مها ريم رنا دانة دانا شيخة لطيفة موزة حصة أسماء اسماء آمنة امنة سلمى سمية هند هيا هيفاء نجلاء رقية حوراء بتول زهراء معصومة ندى لينا جنى حنان إيمان ايمان وفاء سعاد سميرة عبير غادة لمياء مروة ياسمين رغد شهد فرح دلال أمل امل نور سلوى نادية كوثر'.split(' '));
  const DOUBT = new Set('علي حسن سعيد أمل امل نور صالح مبارك كريم جابر ندى فرح وفاء هدى منى رضا هادي ناصر عادل سعد حنان إيمان ايمان شهد نادر بدر'.split(' ')); // these are everyday words as well
  const HAIL = /^(السيد|السيدة|الأستاذ|الاستاذ|الأستاذة|الاستاذة|الدكتور|الدكتورة|المهندس|المهندسة|الشيخ|الشيخة|الآنسة|عزيزي|عزيزتي|أخي|أختي|اسمي|الاسم|باسم|د\.|أ\.|م\.|السيد\/ة|السيد\/|يا)[:،]?$/, SMALL = /^(إلى|الى|في|من|على|عن|مع|هو|هي|كان|كانت|قد|لقد|لم|لن|لا|ما|أن|إن|ان|ثم|أو|او|هذا|هذه|الذي|التي|اليوم|أمس|العام|المكرم|المحترم|وصل|قال|هل|كيف|متى|أين|لماذا)$/, LINK = /^(بن|بنت|ابن|آل|أبو|ابو|أم|عبد)$/;
  const bare = (t) => t.replace(/^[^\p{L}\p{N}@+#]+|[^\p{L}\p{N}]+$/gu, ''), stops = (t) => /[.,;:!?،؛؟)]$/.test(t);

  function find(list) {
    const at = [], out = [], own = new Array(list.length).fill(false);
    let text = '';
    list.forEach((t) => { at.push(text.length); text += `${t} `; });
    const take = (from, to, kind) => { for (let i = from; i <= to; i++) if (own[i]) return; own.fill(true, from, to + 1); out.push({ from, to, kind }); };
    const word = (c) => { let a = 0, b = at.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (at[m] <= c) a = m; else b = m - 1; } return a; };
    if (/[\d@*•·×=:]|www\./.test(text)) for (const [kind, re, fits] of R) for (const m of text.matchAll(re)) if (m[0].trim() && (!fits || fits(m[0]))) take(word(m.index), word(m.index + m[0].trimEnd().length - 1), kind);
    const some = list.some((t) => /^\p{Ll}/u.test(t)), cap = (i) => list[i] !== undefined && !own[i] && /^\p{Lu}[\p{L}'’-]*$/u.test(bare(list[i])) && !LEAD.test(bare(list[i])), start = (i) => !i || /[.!?:؟…]["”’)]*$/.test(list[i - 1]) && !TITLE.test(list[i - 1]);
    const names = [];
    if (some) for (let i = 0; i < list.length; i++) { // in a text that isn't all capitals, a capital in the middle of it is a name
      if (!cap(i)) continue;
      let b = i, n = TITLE.test(list[i]) ? 0 : 1;
      for (;;) {
        if (stops(list[b]) && !TITLE.test(list[b]) && !/^\p{Lu}\.$/u.test(list[b])) break;
        let k = b + 1;
        while (k < b + 3 && list[k] !== undefined && JOIN.test(list[k])) k++;
        if (!cap(k)) break;
        b = k; n++;
      }
      const lone = bare(list[i]);
      if (b > i ? n > 0 && b - i < 6 : !start(i) && lone.length > 1 && !/^\p{Lu}{2,}$/u.test(lone) && !TITLE.test(list[i])) names.push([i, b]);
      i = b;
    }
    const heading = list.length > 4 && names.length > 1 && names.some(([a, b]) => a === b) && !list.some((t) => /^\p{Ll}{5}/u.test(t)); // The Best Phones are Bad for You
    if (!heading) for (const [a, b] of names) take(a, b, 'name');
    if (/[ء-ي]/.test(text)) {
      const strip = (t) => { const w = bare(t).replace(/[ًٌٍَُِّْـ]/g, ''); return COMMON.has(w) ? w : w.replace(/^[ولبف](?=.{3})/, ''); }, known = (i) => list[i] !== undefined && !own[i] && COMMON.has(strip(list[i])), more = (i) => list[i] !== undefined && !own[i] && (known(i) || LINK.test(bare(list[i])) || /^ال[ء-ي]{2,}ي$/.test(bare(list[i])));
      for (let i = 0; i < list.length; i++) {
        const hail = i > 0 && HAIL.test(list[i - 1]) && /^[ء-ي]{2,}/.test(bare(list[i])) && !HAIL.test(list[i]) && !SMALL.test(bare(list[i])), first = known(i) || (LINK.test(bare(list[i])) && /^(أبو|ابو|أم|عبد|آل)$/.test(bare(list[i])) && list[i + 1] !== undefined && !stops(list[i]));
        if (own[i] || !(hail || first)) continue;
        let b = i;
        while (b - i < 5 && !stops(list[b]) && list[b + 1] !== undefined && !own[b + 1] && (more(b + 1) || LINK.test(bare(list[b])))) b++;
        if (b === i && hail && /^ال/.test(bare(list[i - 1])) && !stops(list[i]) && list[i + 1] !== undefined && !own[i + 1] && /^(?!ال|[يتنسو])[ء-ي]{3,}/.test(bare(list[i + 1])) && !SMALL.test(bare(list[i + 1]))) b++; // Mr. and two words: the second is the family's name
        if (b > i || hail || !DOUBT.has(strip(list[i]))) take(i, b, 'name');
        i = b;
      }
    }
    return out.sort((a, b) => a.from - b.from);
  }
  return { find };
})();
if (typeof module === 'object') module.exports = { Named };
