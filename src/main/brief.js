'use strict';
/* Two or three words out of a description: "Many small figurines are arranged in rows" are "Small figurines". Pinterest and others describe their pictures in
   whole sentences, and nobody wants those as the name of a file. What comes first in such a sentence is what the picture shows; all after it says where it is
   or what it does. A real name or title, such as that of a product or a place, is no description and stays whole. */

const set = (s) => new Set(s.trim().split(/\s+/));
const ARTICLE = set('a an the this these that those my our your his her their its some any'), FEW = 3;
/** Said before what is meant. */
const AMOUNT = /^(?:(?:many|several|various|multiple|numerous|different|assorted|lots|plenty|types|kinds|sorts|variety|bunch|lot|number|series|couple|few|array|assortment|collection|set|pieces?)(?: of)? )(?=\S)/i;
const START = /^(?:there (?:is|are)|here (?:is|are)|it is|it['’]s|this is|these are|the words?|words?|the phrase|someone(?: is)?|somebody(?: is)?)\s+(?=\S)/i;
/** "Interior of a house" is a house, and "a drawing of a cat" a cat drawing. */
const SEEN = /^(?:(?:the |an? )?(?:(?:aerial|top|side|front|back|rear|inside|outside|low angle|high angle|wide|night|bird['’]s eye) )?(?:interior|exterior|inside|outside|views?|close-?\s?ups?(?: (?:shot|view|photo|picture))?|shot|angle|side|front|back|top|bottom|middle|center|centre|edge|corner|rows?|piles?|image|photo(?:graph)?|picture|part|half|end) of )(?=\S)/i;
const ANGLE = set('interior exterior inside outside view views close-up closeup close shot angle side front back top bottom middle center centre edge corner row rows pile image photo photograph picture part half end shape style version example rest'), MADE = set('drawing painting sketch illustration logo screenshot statue sculpture poster render rendering cartoon map model figurine portrait silhouette diagram cover advertisement ad');
/** Where something is: here the words about the thing itself end. */
const PLACE = set('with without in on at by from near under over above behind beside besides between into onto through against around along during for to towards toward across inside outside underneath beneath below among within off next upon out up down via per like while as but or if so because when where who whom whose which that and of not together alone');
const IS = set('is are was were be been being has have had can could will would may might must should do does did gets got goes sits stands lies looks shows says reads features depicts contains');
/** What it does. The first can have a thing after them, the others only a place. */
const DOES = set('wearing holding playing riding eating drinking using reading carrying showing featuring containing displaying doing making having including depicting pulling pushing driving taking watching cutting feeding hugging kissing touching pouring catching chasing');
const RESTS = set('sitting standing lying laying walking running looking hanging flying jumping leaning resting posing smiling floating swimming sleeping dancing going coming growing working waiting facing staring peeking climbing crawling parked arranged surrounded covered filled made placed displayed decorated painted stacked lined seen shown written attached topped dressed stuck wrapped tied lit built set carved printed mounted designed inspired taken drawn sewn knitted scattered grouped gathered perched seated leading opening pointing rising setting shining blooming hidden located situated connected separated divided');
const COLOUR = set('black white red orange yellow green blue purple pink brown gray grey gold silver beige');
const VERY = set('very really so quite extremely super just');
const plain = (w) => w.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
const ends = (w) => { const p = plain(w); return p === '' || PLACE.has(p) || IS.has(p) || DOES.has(p) || ARTICLE.has(p) || /ly$/.test(p) && p.length > 6; };

/** Whether these words are a name or a title: most of them have a capital letter. */
function title(l) { const w = l.slice(1).filter((x) => !PLACE.has(plain(x)) && !ARTICLE.has(plain(x)) && /\p{L}/u.test(x)); return w.length > 0 && w.filter((x) => /^[^\p{L}]*\p{Lu}/u.test(x)).length / w.length > 0.5; }
/** Part of a name: a capital letter, or a number as in "air max 90". */
const own = (w) => /^\p{Lu}|\d/u.test(w);

/** The thing at the beginning of `l`: its words, and how many were used up. */
function thing(l) {
  const out = []; let i = 0;
  while (i < l.length && (ARTICLE.has(plain(l[i])) || VERY.has(plain(l[i])))) i++;
  for (; i < l.length; i++) {
    const w = l[i], p = plain(w), next = l[i + 1];
    if (p === 'and' && COLOUR.has(plain(l[i - 1] || '')) && COLOUR.has(plain(next || ''))) { out.push(w); continue; }
    if (out.length ? ends(w) || (RESTS.has(p) && (!next || ends(next))) : PLACE.has(p) || IS.has(p)) break;
    out.push(w.replace(/[,;.!]+$/, ''));
    if (/[,;.!]$/.test(w) && out.length > 1) { i++; break; }
  }
  return [out, i];
}
/** At most three of them: the last ones say what it is, those before only how it is. A name in it stays whole. */
const least = (l) => { if (l.slice(1).some(own)) return l; const k = l.slice(-FEW); return plain(k[0]) === 'and' ? l.slice(-FEW - 1) : k; }; // black and white cat

const SMALL = { top: 'on', front: 'by', next: 'by', beside: 'by', near: 'by', behind: 'behind', under: 'under', over: 'over', in: 'in', on: 'on', at: 'at', with: 'with', by: 'by', from: 'from', inside: 'in', into: 'in', onto: 'on', through: 'in', against: 'on', across: 'in' };
/** What every such thing has: it only helps with a word more, "with long hair". */
const BLAND = set('hair eyes eye face clothes clothing outfit seats windows walls floor floors doors background sides body skin legs arms');
/** What comes after the thing, in two words: "on shelf", "with flowers", "holding cat". */
function more(l) {
  let spare = [];
  for (let i = 0; i < l.length; i++) {
    const p = plain(l[i]);
    if (!DOES.has(p) && !SMALL[p]) { if (IS.has(p) || /ing$/.test(p) || RESTS.has(p) || ARTICLE.has(p) || ends(l[i])) continue; break; }
    let how = DOES.has(p) ? p : SMALL[p], at = i + 1;
    if (/^(on|at)$/.test(p) && plain(l[at] || '') === 'top') { how = 'on'; at++; }
    if (p === 'in' && plain(l[at] || '') === 'front') { how = 'by'; at++; }
    while (/^(of|to|up|out)$/.test(plain(l[at] || ''))) at++;
    let [what, n] = thing(l.slice(at));
    if (ANGLE.has(plain(what.at(-1) || '')) && plain(l[at + n] || '') === 'of') what = thing(l.slice(at + n + 1))[0];
    if (!what.length || ANGLE.has(plain(what.at(-1))) || /^(it|them|him|her|each|other)$/.test(plain(what.at(-1)))) break;
    if (BLAND.has(plain(what.at(-1)))) { if (!spare.length && what.length > 1 && !AMOUNT.test(what.join(' '))) spare = [how, ...what.slice(-2)]; i = at + n - 1; while (i + 1 < l.length && !DOES.has(plain(l[i + 1])) && !SMALL[plain(l[i + 1])]) i++; continue; }
    const named = what.filter((w) => /^\p{Lu}/u.test(w));
    return [how, ...(named.length ? named : what.slice(-1))];
  }
  return spare;
}

function english(l) {
  while (l.length > 1 && (DOES.has(plain(l[0])) || /^(up|down|out)$/.test(plain(l[0])))) l = l.slice(1); // someone is holding up a phone
  const [first, n] = thing(l), rest = l.slice(n), head = plain(first.at(-1) || '');
  if (!first.length) return l.slice(0, FEW);
  if (plain(rest[0] || '') === 'of' || (MADE.has(head) && plain(rest[0] || '') === 'for')) {
    const [what] = thing(rest.slice(1));
    if (what.length) {
      if (ANGLE.has(head) || /^(row|pile|group|set)s?$/.test(head) && what.length > 1) return english(rest.slice(1));
      if (MADE.has(head)) return [...(what.slice(1).some(own) ? what : what.slice(-2)), first.at(-1)];
      return first.length + what.length < 3 ? [...first, 'of', ...what] : least(what); // cup of coffee, but orange juice
    }
  }
  if (plain(rest[0] || '') === 'and') { const [two] = thing(rest.slice(1)); if (first.length + two.length < 3 && two.length) return [...first, 'and', ...two]; }
  return first.length === 1 && !/^\d/.test(first[0]) ? [...first, ...more(rest)] : least(first);
}

const AR = /[\u0600-\u06ff]/, AR_PLACE = /^(?:و?(?:على|في|من|مع|إلى|الى|عن|أمام|امام|بجانب|خلف|فوق|تحت|حول|داخل|بين|أثناء|عند|قرب)|[يت](?:جلس|قف|مشي|ركض|حمل|رتدي|لعب|نام|طير|ظهر|حتوي)|التي|الذي|وهو|وهي|هو|هي)$/, AR_AMOUNT = /^(?:هناك |توجد |يوجد )?(?:(?:العديد|الكثير|مجموعة|عدد|صورة|صور)(?: كبيرة?| كبير)? (?:من |ل)?)/;
/** In Arabic the thing itself stands first as well, and how it is after it. */
function arabic(s) { const l = s.replace(AR_AMOUNT, '').split(' '), at = l.findIndex((w, i) => i > 0 && AR_PLACE.test(w)); return (at < 0 ? l : l.slice(0, at)).slice(0, FEW + (at < 0 && l.length === FEW + 1 ? 1 : 0)); }

/** Shortens what a page says about a picture. */
function brief(text) {
  let s = String(text || '').trim();
  const all = s.split(' ');
  if (AR.test(s)) return all.length > FEW ? arabic(s).join(' ').replace(/[،,؛]$/, '') : s;
  if (/^(how|what|why|when|where|who)\b/i.test(s)) return s;
  const one = (t) => t.split(/ [-–—] | \(/).reduce((a, x) => (a.includes(' ') ? a : `${a} - ${x}`)); // without what a site adds behind it
  if (title(all)) return s.length > 40 ? one(s) : s;
  s = one(s).replace(START, '');
  for (let was = ''; was !== s;) { was = s; s = s.replace(SEEN, '').replace(/^(?:an?|the) (?=\S)/i, '').replace(AMOUNT, ''); }
  const l = s.split(' ').filter(Boolean);
  if (l.length < 2 || (l.length <= FEW && !l.some((w) => IS.has(plain(w)) || ARTICLE.has(plain(w))) && !PLACE.has(plain(l.at(-1))))) return s;
  if (l.length > 5 && !l.some((w) => PLACE.has(plain(w)) || IS.has(plain(w)) || ARTICLE.has(plain(w)) || DOES.has(plain(w))) && /[^\x00-\x7f]/.test(s)) return l.slice(0, 4).join(' '); // another language
  return english(l).join(' ').replace(/[,;]$/, '') || s;
}

module.exports = { brief };
