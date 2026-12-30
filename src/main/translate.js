'use strict';
/* Words go to Google Translate only when Translate is pressed, in a new page like any other. */
const ARAB = /^(AE|BH|DZ|EG|IQ|JO|KW|LB|LY|MA|MR|OM|PS|QA|SA|SD|SY|TN|YE)$/, MOST = 7000; // characters: a longer address is turned away

/** The language to translate into: words in Arabic go to English, others to Arabic for who reads it, by the languages of Windows and its country. Otherwise the first of the languages that isn't English, and with none Google decides. */
function into(text, l) {
  const many = (re) => (text.match(re) || []).length, codes = l.filter((x) => /^[a-z]{2,3}(-|$)/.test(x)).map((x) => x.split('-')[0]);
  if (many(/\p{Script=Arabic}/gu) > many(/\p{L}/gu) / 2) return codes.find((c) => c !== 'ar' && c !== 'fa' && c !== 'ur') || 'en';
  return codes.includes('ar') || l.some((x) => ARAB.test(x)) ? 'ar' : codes.find((c) => c !== 'en') || '';
}

/** Its address, and whether all of the words are in it. */
function translation(text, languages = []) {
  const to = into(text, languages), head = `https://translate.google.com/?sl=auto${to && `&tl=${to}`}&op=translate&text=`, words = [...text.trim().toWellFormed()];
  let part = '', n = 0;
  for (const c of words) { const e = encodeURIComponent(c); if (part.length + e.length > MOST) break; part += e; n++; }
  return [head + part, n === words.length];
}
module.exports = { translation };
