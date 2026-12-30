'use strict';
/* What is typed into search as a question with one answer: a sum, percent, money, units, the time in a city, the days to a date. Nothing of it leaves this PC.
   answer(text, { now, rates, home }) gives null, or { v: the answer to show, unit, copy: what Enter copies, ask: the question in words, more: [[value, name], ...], sure }.
   sure: it can hardly mean anything else, so the answer stands first. Else it may as well be a search (7/11, 24/7, 35mm): then the web stays first and the
   answer stands small below. With = before or after it, it is always sure. A word that isn't known here makes it no question at all: "35$ headphones".
   Money needs `rates`, how much of each currency one dollar is; without them the answer has `wait` and no value. */
const answer = (() => {
  const digits = (s) => s.replace(/[٠-٩]/g, (c) => c.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, (c) => c.charCodeAt(0) - 0x6f0).replace(/٫/g, '.').replace(/٬/g, ',').replace(/٪/g, '%');
  /* ---------- money ---------- */
  const MONEY = {
    USD: ['US dollar', '$', 'usd', 'us$', 'dollar', 'dollars', 'دولار', 'دولارات'], SAR: ['Saudi riyal', 'sar', 'sr', 'riyal', 'riyals', '\u20c1', '﷼', 'ريال', 'ريالات', 'ر.س'], EUR: ['Euro', '€', 'eur', 'euro', 'euros', 'يورو'], GBP: ['British pound', '£', 'gbp', 'استرليني'],
    AED: ['UAE dirham', 'aed', 'dirham', 'dirhams', 'درهم'], KWD: ['Kuwaiti dinar', 'kwd'], BHD: ['Bahraini dinar', 'bhd'], QAR: ['Qatari riyal', 'qar'], OMR: ['Omani rial', 'omr'], JOD: ['Jordanian dinar', 'jod'], EGP: ['Egyptian pound', 'egp'], TRY: ['Turkish lira', '₺', 'lira', 'ليرة'],
    JPY: ['Japanese yen', '¥', 'jpy', 'yen'], CNY: ['Chinese yuan', 'cny', 'rmb', 'yuan'], INR: ['Indian rupee', '₹', 'inr', 'rupee', 'rupees'], PKR: ['Pakistani rupee', 'pkr'], CHF: ['Swiss franc', 'chf'], CAD: ['Canadian dollar', 'cad'], AUD: ['Australian dollar', 'aud'], KRW: ['South Korean won', '₩', 'krw'], RUB: ['Russian ruble', '₽', 'rub'],
  };
  const COIN = new Map(Object.entries(MONEY).flatMap(([k, [, ...l]]) => l.map((w) => [w, k]))), SIGN = [...COIN.keys()].filter((w) => /^[^\p{L}\d.]+$/u.test(w) || w === 'us$').map((w) => w.replace(/\$/g, '\\$')).join('|');
  const nameOf = (k) => MONEY[k]?.[0] || k;
  /* ---------- units: kind, how much of the first one it is, how it is written, its name ---------- */
  const UNITS = [
    ['len', 0.001, 'mm', 'Millimetres', 'millimeter millimeters millimetre millimetres ملم مم مليمتر'], ['len', 0.01, 'cm', 'Centimetres', 'centimeter centimeters centimetre centimetres سم سنتيمتر'], ['len', 1, 'm', 'Metres', 'meter meters metre metres متر امتار'], ['len', 1000, 'km', 'Kilometres', 'kilometer kilometers kilometre kilometres كم كيلومتر'],
    ['len', 0.0254, 'in', 'Inches', 'inch inches " ” انش بوصة'], ['len', 0.3048, 'ft', 'Feet', 'foot feet \' ’ قدم'], ['len', 0.9144, 'yd', 'Yards', 'yard yards'], ['len', 1609.344, 'mi', 'Miles', 'mile miles ميل'],
    ['mass', 0.001, 'g', 'Grams', 'gram grams غرام جرام'], ['mass', 1, 'kg', 'Kilograms', 'kilo kilos kilogram kilograms كيلو كجم كغ'], ['mass', 0.45359237, 'lb', 'Pounds', 'lbs pound pounds رطل'], ['mass', 0.028349523125, 'oz', 'Ounces', 'ounce ounces'], ['mass', 1000, 't', 'Tonnes', 'tonne tonnes طن'],
    ['area', 1, 'm²', 'Square metres', 'm2 sqm'], ['area', 0.09290304, 'ft²', 'Square feet', 'ft2 sqft'], ['area', 1e4, 'ha', 'Hectares', 'hectare hectares'], ['area', 4046.8564224, 'ac', 'Acres', 'acre acres'], ['area', 1e6, 'km²', 'Square kilometres', 'km2'], ['area', 1e-4, 'cm²', 'Square centimetres', 'cm2'],
    ['vol', 1, 'l', 'Litres', 'liter liters litre litres لتر'], ['vol', 0.001, 'ml', 'Millilitres', 'milliliter milliliters millilitre millilitres مل'], ['vol', 3.785411784, 'gal', 'US gallons', 'gallon gallons'], ['vol', 0.2365882365, 'cups', 'US cups', 'cup'], ['vol', 1000, 'm³', 'Cubic metres', 'm3'],
    ['speed', 1, 'km/h', 'Kilometres an hour', 'kmh kph'], ['speed', 1.609344, 'mph', 'Miles an hour', ''], ['speed', 3.6, 'm/s', 'Metres a second', ''],
    ['temp', 1, '°C', 'Celsius', 'c celsius'], ['temp', 2, '°F', 'Fahrenheit', 'f fahrenheit'],
    ['time', 1, 's', 'Seconds', 'sec second seconds ثانية'], ['time', 60, 'min', 'Minutes', 'mins minute minutes دقيقة'], ['time', 3600, 'h', 'Hours', 'hour hours ساعة'], ['time', 86400, 'd', 'Days', 'day days يوم'], ['time', 604800, 'w', 'Weeks', 'week weeks اسبوع'],
    ['data', 1, 'KB', 'Kilobytes', ''], ['data', 1024, 'MB', 'Megabytes', ''], ['data', 1048576, 'GB', 'Gigabytes', ''], ['data', 1073741824, 'TB', 'Terabytes', ''],
  ].map(([kind, k, short, name, more]) => ({ kind, k, short, name, all: [short.toLowerCase(), ...more.split(' ').filter(Boolean)] }));
  const UNIT = new Map(UNITS.flatMap((u) => u.all.map((w) => [w, u]))), of = (s) => UNITS.find((u) => u.short === s);
  /* what one becomes when nothing else is said, and what stands beside the answer */
  const TO = { mm: 'cm', cm: 'mm', m: 'ft', km: 'mi', in: 'cm', ft: 'm', yd: 'm', mi: 'km', g: 'oz', kg: 'lb', lb: 'kg', oz: 'g', t: 'kg', 'm²': 'ft²', 'ft²': 'm²', ha: 'm²', ac: 'm²', 'km²': 'm²', 'cm²': 'm²', l: 'gal', ml: 'cups', gal: 'l', cups: 'ml', 'm³': 'l', 'km/h': 'mph', mph: 'km/h', 'm/s': 'km/h', '°C': '°F', '°F': '°C' };
  const BESIDE = { len: ['cm', 'm', 'in', 'ft', 'mm'], mass: ['kg', 'lb', 'oz', 'g'], area: ['m²', 'ft²', 'ha'], vol: ['l', 'ml', 'cups', 'gal'], speed: ['km/h', 'mph', 'm/s'], temp: [], time: ['min', 'h', 'd', 's'], data: ['MB', 'GB', 'TB'] };
  const turn = (n, a, b) => (a.kind === 'temp' ? (a === b ? n : a.k === 2 ? (n - 32) / 1.8 : n * 1.8 + 32) : n * a.k / b.k);
  /* ---------- times ---------- */
  const CITY = { riyadh: 'Asia/Riyadh', jeddah: 'Asia/Riyadh', makkah: 'Asia/Riyadh', mecca: 'Asia/Riyadh', medina: 'Asia/Riyadh', dammam: 'Asia/Riyadh', dubai: 'Asia/Dubai', 'abu dhabi': 'Asia/Dubai', doha: 'Asia/Qatar', kuwait: 'Asia/Kuwait', manama: 'Asia/Bahrain', muscat: 'Asia/Muscat', amman: 'Asia/Amman', beirut: 'Asia/Beirut', cairo: 'Africa/Cairo', istanbul: 'Europe/Istanbul',
    london: 'Europe/London', dublin: 'Europe/Dublin', paris: 'Europe/Paris', berlin: 'Europe/Berlin', madrid: 'Europe/Madrid', barcelona: 'Europe/Madrid', rome: 'Europe/Rome', milan: 'Europe/Rome', amsterdam: 'Europe/Amsterdam', brussels: 'Europe/Brussels', vienna: 'Europe/Vienna', zurich: 'Europe/Zurich', stockholm: 'Europe/Stockholm', oslo: 'Europe/Oslo', copenhagen: 'Europe/Copenhagen', athens: 'Europe/Athens', lisbon: 'Europe/Lisbon', moscow: 'Europe/Moscow',
    'new york': 'America/New_York', nyc: 'America/New_York', boston: 'America/New_York', washington: 'America/New_York', miami: 'America/New_York', toronto: 'America/Toronto', chicago: 'America/Chicago', houston: 'America/Chicago', denver: 'America/Denver', 'los angeles': 'America/Los_Angeles', 'san francisco': 'America/Los_Angeles', seattle: 'America/Los_Angeles', vancouver: 'America/Vancouver', 'mexico city': 'America/Mexico_City', 'sao paulo': 'America/Sao_Paulo',
    karachi: 'Asia/Karachi', delhi: 'Asia/Kolkata', mumbai: 'Asia/Kolkata', bangkok: 'Asia/Bangkok', singapore: 'Asia/Singapore', 'kuala lumpur': 'Asia/Kuala_Lumpur', jakarta: 'Asia/Jakarta', manila: 'Asia/Manila', 'hong kong': 'Asia/Hong_Kong', shanghai: 'Asia/Shanghai', beijing: 'Asia/Shanghai', seoul: 'Asia/Seoul', tokyo: 'Asia/Tokyo', sydney: 'Australia/Sydney', melbourne: 'Australia/Melbourne', auckland: 'Pacific/Auckland', gmt: 'UTC', utc: 'UTC' };
  /** How many minutes a place is ahead of the world's time at a moment. */
  const ahead = (t, zone) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(t).map((x) => [x.type, +x.value])); return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(t / 6e4) * 6e4) / 6e4); };
  const clock = (m) => { const x = ((m % 1440) + 1440) % 1440, h = Math.floor(x / 60); return `${h % 12 || 12}:${String(x % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  const cap = (s) => s.replace(/(^| )\p{L}/gu, (c) => c.toUpperCase()), MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  const monthOf = (w) => (w.length > 2 ? MONTHS.findIndex((x) => x === w || x.slice(0, 3) === w || (w === 'sept' && x === 'september')) : -1);

  const round = (n) => (Math.abs(n) >= 1 || !n ? Math.round(n * 100) / 100 : +n.toPrecision(3)), write = (n) => { const r = round(n); if (!Number.isFinite(n)) return null; if (Math.abs(n) < 1e15) return r.toLocaleString('en', { maximumFractionDigits: 10 }); const [d, e] = n.toExponential(3).split('e+'); return `${+d} × 10${[...e].map((c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join('')}`; };
  /** A sum of digits and signs, read here and never run as code. NaN when it is none. */
  function sum(s) {
    const T = s.match(/\d+(?:\.\d+)?|\.\d+|[-+*/^()%]/g); let i = 0, deep = 0;
    if (!T || T.join('') !== s) return NaN;
    const atom = () => { const t = T[i++]; if (t === '(') { if (++deep > 40) return NaN; const v = add(); deep--; return T[i++] === ')' ? v : NaN; } return /^[\d.]/.test(t || '') ? +t : NaN; };
    const post = () => { let v = atom(); while (T[i] === '%') { i++; v /= 100; } return v; };
    const pow = () => { const v = post(); return T[i] === '^' ? (i++, v ** sign()) : v; };
    const sign = () => { let k = 1; while (T[i] === '-' || T[i] === '+') if (T[i++] === '-') k = -k; return k * pow(); }; // -2^2 is -4, as on paper
    const mul = () => { let v = sign(); while (T[i] === '*' || T[i] === '/') v = T[i++] === '*' ? v * sign() : v / sign(); return v; };
    const add = () => { let v = mul(); while (T[i] === '+' || T[i] === '-') { const k = T[i++] === '+' ? 1 : -1, at = i, w = mul(); v += k * (T[at + 1] === '%' && i === at + 2 ? v * w : w); } return v; }; // 200+15% is 230
    const v = add(); return i === T.length ? v : NaN;
  }

  const N = '(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?|\\.\\d+)', num = (s) => +s.replace(/,/g, ''), INTO = '(?:\\s+(?:to|in|into|as|الى|إلى|ب)\\s*(\\S.*))?';
  const PERCENT = new RegExp(`^${N}\\s?%\\s(of|off|من)\\s${N}$`), FIRST = new RegExp(`^(${SIGN})\\s?${N}${INTO}$`), LATER = new RegExp(`^(-?)${N}\\s?([^\\d\\s,]+?[²³23]?)${INTO}$`), FEET = new RegExp(`^(\\d+)\\s?(?:'|’|ft|feet)\\s?${N}\\s?(?:"|”|''|in|inch|inches)?${INTO}$`);
  return function answer(text, { now = new Date(), rates = null, home = 'SAR' } = {}) {
    let t = digits(String(text ?? '')).trim().toLowerCase().replace(/\s+/g, ' ');
    if (!t || t.length > 90) return null;
    const asked = /=$|^=/.test(t); t = t.replace(/^=\s*|\s*=$/g, '');
    const out = (n, o) => { const v = typeof n === 'number' ? write(n) : n; return v === null ? null : { v, copy: typeof n === 'number' ? (Math.abs(n) < 1e15 ? v.replace(/,/g, '') : String(+n.toPrecision(10))) : v, unit: '', more: [], ...o, sure: asked || o.sure !== false }; };
    let m;
    if ((m = /^([^=]+)= ?-?[\d.,]+$/.exec(t))) { const a = answer(m[1], { now, rates, home }); return a?.kind === 'sum' ? { ...a, sure: false } : null; } // 1+1=2 has its answer already

    /* ---------- a sum ---------- */
    const s = t.replace(/[×✕]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/(\d)\s*x\s*(?=\d)/g, '$1*'), bare = s.replace(/\s/g, '');
    if (/^[\d.,+\-*/^()%]+$/.test(bare) && /^[-+(]*[\d.]/.test(bare) && /[\d%)][-+*/^]+\(*[-+]*[\d.(]/.test(bare) && !/[\d.)]\s+[\d.(]/.test(s)) {
      const flat = bare.replace(/(\d),(?=\d{3}(?!\d))/g, '$1');
      if (flat.includes(',')) return null;
      const phone = /^\+|^\(?\d+\)?(-\d+){2,}$|^\(?0\d+\)?-\d+$|^\d{3,}-\d{4,}$|^\(\d+\)\d/.test(flat), date = /^\d{1,4}([-/])\d{1,2}\1\d{1,4}$/.test(flat), years = /^(19|20)\d\d[-/]((19|20)\d\d|\d\d)$/.test(flat);
      if (!asked && (phone || date || years)) return null;
      return out(sum(flat), { kind: 'sum', ask: `${bare.replace(/([-+*/^])/g, (c, _, i) => (i && /[\d%)]/.test(bare[i - 1]) ? ` ${c} ` : c)).replace(/\*/g, '×').replace(/\//g, '÷').replace(/ \^ /g, '^')} =`, sure: !(/^\d+[-/]\d+$/.test(flat) || (/x/.test(t) && !/[-+/^(]/.test(flat))) }); // 7/11, 24/7, 3-2, 4x4
    }
    if ((m = PERCENT.exec(t))) { const p = num(m[1]), n = num(m[3]), off = m[2] === 'off'; return out(off ? n * (1 - p / 100) : p / 100 * n, { kind: 'percent', ask: off ? `${write(n)} with ${m[1]}% off` : `${m[1]}% of ${write(n)}` }); }

    /* ---------- the time somewhere ---------- */
    if ((m = /^(\d{1,2})(?::([0-5]\d))? ?(am|pm|a\.m\.|p\.m\.)(?: (?:in|at))? ([a-z ]+)$/.exec(t) || /^()(?:the )?()time (?:now )?in()? ([a-z ]+)$/.exec(t)) && Object.hasOwn(CITY, m[4]) && (!m[1] || (+m[1] && +m[1] < 13))) {
      const there = ahead(+now, CITY[m[4]]), here = -now.getTimezoneOffset(), city = m[4].length < 4 ? m[4].toUpperCase() : cap(m[4]);
      if (!m[1]) return out(clock(Math.floor(now / 6e4) + there), { kind: 'time', ask: `Now in ${city}` });
      const at = (+m[1] % 12 + (m[3][0] === 'p' ? 12 : 0)) * 60 + +(m[2] || 0), mine = at - there + here, d = Math.floor(mine / 1440);
      return out(clock(mine), { kind: 'time', unit: d ? (d > 0 ? 'the next day' : 'the day before') : '', ask: `${clock(at)} in ${city}, here` });
    }
    if ((m = /^(?:how many )?days (?:to|until|till) (?:(\d{1,2}) ([a-z]+)|([a-z]+) (\d{1,2}))$/.exec(t))) {
      const mo = monthOf(m[2] || m[3]), day = +(m[1] || m[4]), today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
      let to = null;
      for (let y = now.getFullYear(); mo >= 0 && day && y < now.getFullYear() + 9; y++) { const d = new Date(Date.UTC(y, mo, day)); if (d.getUTCMonth() === mo && +d >= today) { to = d; break; } } // 29 February waits for its year
      if (!to) return null;
      const n = Math.round((to - today) / 864e5);
      return out(n, { kind: 'days', unit: n === 1 ? 'day' : 'days', ask: `To ${day} ${cap(MONTHS[mo])} ${to.getUTCFullYear()}` });
    }

    /* ---------- money and units ---------- */
    if ((m = FEET.exec(t))) { // 5'10"
      const b = m[3] ? UNIT.get(m[3].trim()) : of('cm');
      if (!b || b.kind !== 'len') return null;
      const k = +m[1] * 0.3048 + num(m[2]) * 0.0254;
      return out(k / b.k, { kind: 'unit', unit: b.short, ask: `${m[1]} ft ${m[2]} in`, more: BESIDE.len.map(of).filter((u) => u !== b && u.short !== 'ft' && u.short !== 'in').slice(0, 3).map((u) => [write(k / u.k), u.name]), sure: !!m[3] || /['’]/.test(t) });
    }
    m = FIRST.exec(t); m = m ? [m[0], '', m[2], m[1], m[3]] : LATER.exec(t);
    if (!m) return null;
    const n = num(m[2]) * (m[1] ? -1 : 1), a = m[3], b = m[4]?.trim(), code = (w) => COIN.get(w) || (/^[a-z]{3}$/.test(w || '') && rates && Object.hasOwn(rates, w.toUpperCase()) ? w.toUpperCase() : null);
    let from = COIN.get(a), to = b && code(b);
    if (b && to && !from) from = /^pounds?$/.test(a) ? 'GBP' : code(a); // 20 pounds are money only when they become money; so are 50 nok
    if (from && !b) to = from === home ? (home === 'USD' ? 'EUR' : 'USD') : home;
    if (from && (!b || to) && from !== to && n >= 0) {
      const o = { kind: 'money', unit: to, ask: `${write(n)} ${from}`, from, to, sure: a !== 'sr' || !!b };
      if (!rates) return { v: '', copy: '', more: [], ...o, wait: true, sure: asked || o.sure };
      if (!rates[from] || !rates[to]) return null;
      const get = (k) => n * rates[k] / rates[from];
      return out(get(to), { ...o, more: [home, 'USD', 'EUR', 'GBP', 'AED'].filter((k, i, l) => k !== from && k !== to && rates[k] && l.indexOf(k) === i).slice(0, 3).map((k) => [write(get(k)), nameOf(k)]) });
    }
    const x = UNIT.get(a), y = b ? UNIT.get(b) : null;
    if (!x || (m[1] && x.kind !== 'temp') || (b && (!y || y === x || y.kind !== x.kind))) return null;
    const z = y || of(TO[x.short]);
    if (!z || (!b && !asked && (a.length < 2 || x.kind === 'time' || x.kind === 'data'))) return null; // 5g, 4k, 30 days, 16gb
    return out(turn(n, x, z), { kind: 'unit', unit: z.short, ask: `${write(n)} ${x.kind === 'temp' ? x.short : Math.abs(n) === 1 ? x.name.toLowerCase().replace(/^feet$/, 'foot').replace(/^inches$/, 'inch').replace(/s( |$)/, '$1') : x.name.toLowerCase().replace(/^us /, 'US ')}`, more: BESIDE[x.kind].map(of).filter((u) => u !== x && u !== z).map((u) => [turn(n, x, u), u.name]).filter(([v]) => Math.abs(v) >= 0.001 && Math.abs(v) < 1e9).slice(0, 3).map(([v, l]) => [write(v), l]), sure: !!b }); // 35mm is a film as well, 20ft a container
  };
})();
if (typeof module !== 'undefined') module.exports = { answer };
