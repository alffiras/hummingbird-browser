'use strict';
/* What money is worth, for the answers in search. The whole list is fetched, never one currency, so nobody learns what was typed. It is asked for only when
   an amount of money is typed, at most twice a day, from a separate, empty session, and kept in rates.json for when there is no internet. */
const { app, session } = require('electron');
const { Store } = require('./store');

const TRY = !app.isPackaged && process.env.HUMMINGBIRD_RATES; // the tests have a list of their own
const FROM = TRY ? [TRY] : ['https://api.frankfurter.dev/v2/rates', 'https://open.er-api.com/v6/latest/USD'];
const FRESH = 12 * 36e5;
const REAL = new Set(Intl.supportedValuesOf('currency'));

/** Either list as { SAR: 3.75, ... }, how much one dollar is, and the day it is from. Null when it isn't one. */
function read(j) {
  const raw = Array.isArray(j) ? Object.fromEntries([...j.map((x) => [x?.quote, x?.rate]), [j[0]?.base, 1]]) : j?.rates, k = +raw?.USD, usd = {};
  if (!(k > 0)) return null;
  for (const [c, r] of Object.entries(raw)) if (REAL.has(c) && +r > 0 && Number.isFinite(r / k)) usd[c] = r / k;
  if (!usd.EUR || !usd.GBP || Object.keys(usd).length < 20) return null;
  const day = Array.isArray(j) ? j.find((x) => x?.quote === 'USD')?.date : j.time_last_update_unix && new Date(j.time_last_update_unix * 1000).toISOString().slice(0, 10);
  return { usd, day: /^\d{4}-\d\d-\d\d$/.test(day) ? day : new Date().toISOString().slice(0, 10), of: Array.isArray(j) ? 'Frankfurter' : 'Exchange Rate API' };
}

/* The money of the place the person lives. The PC's clock is set to it more often than Windows' region, which many leave at the United States. */
const PLACES = { SAR: 'SA', AED: 'AE', KWD: 'KW', QAR: 'QA', BHD: 'BH', OMR: 'OM', JOD: 'JO', EGP: 'EG', GBP: 'GB', TRY: 'TR', INR: 'IN', PKR: 'PK', JPY: 'JP', CNY: 'CN', KRW: 'KR', CAD: 'CA', AUD: 'AU', NZD: 'NZ', CHF: 'CH LI', SEK: 'SE', NOK: 'NO', DKK: 'DK', PLN: 'PL', CZK: 'CZ', HUF: 'HU', RON: 'RO', MXN: 'MX', BRL: 'BR', ZAR: 'ZA', MAD: 'MA', TND: 'TN', DZD: 'DZ', IQD: 'IQ', LBP: 'LB', YER: 'YE', MYR: 'MY', SGD: 'SG', IDR: 'ID', PHP: 'PH', THB: 'TH', HKD: 'HK', RUB: 'RU', UAH: 'UA', ILS: 'IL PS', USD: 'US', EUR: 'AT BE HR CY EE FI FR DE GR IE IT LV LT LU MT NL PT SK SI ES' };
const ZONES = { 'Asia/Riyadh': 'SA', 'Asia/Dubai': 'AE', 'Asia/Kuwait': 'KW', 'Asia/Qatar': 'QA', 'Asia/Bahrain': 'BH', 'Asia/Muscat': 'OM', 'Asia/Amman': 'JO', 'Africa/Cairo': 'EG', 'Europe/London': 'GB', 'Europe/Istanbul': 'TR', 'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Asia/Karachi': 'PK', 'Asia/Tokyo': 'JP', 'Asia/Shanghai': 'CN', 'Asia/Seoul': 'KR', 'Asia/Baghdad': 'IQ', 'Asia/Beirut': 'LB', 'Asia/Aden': 'YE', 'Africa/Casablanca': 'MA', 'Europe/Berlin': 'DE', 'Europe/Paris': 'FR', 'Europe/Madrid': 'ES', 'Europe/Rome': 'IT', 'Europe/Amsterdam': 'NL', 'Europe/Zurich': 'CH' };
function homeMoney(region, zone) {
  const at = region && region !== 'US' ? region : ZONES[zone] || region;
  return Object.keys(PLACES).find((k) => PLACES[k].split(' ').includes(at)) || 'USD';
}

class Rates {
  constructor(file) { this.store = new Store(file, { at: 0, usd: null, day: '', of: '' }); this.failed = 0; }
  get home() { return homeMoney(app.getLocaleCountryCode(), Intl.DateTimeFormat().resolvedOptions().timeZone); }
  get fresh() { const age = Date.now() - this.store.data.at; return !!this.store.data.usd && age >= 0 && age < FRESH; }
  picture() { const { usd, day, of } = this.store.data; return { usd, day, of, home: this.home, fresh: this.fresh }; }

  /** `now`: money was typed, so today's list is needed. Without it only what is here already. */
  async get(now) {
    if (now && !this.fresh && Date.now() - this.failed > (TRY ? 0 : 20000)) await (this.asking ||= this.fetch().finally(() => { this.asking = null; }));
    return this.picture();
  }
  async fetch() {
    for (const url of FROM) {
      try {
        const r = await session.fromPartition('suggestions').fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(4000) }), got = r.ok && read(JSON.parse((await r.text()).slice(0, 2e6)));
        if (got) { this.store.data = { at: Date.now(), ...got }; this.store.save(); return; }
      } catch {}
    }
    this.failed = Date.now();
  }
}

module.exports = { Rates, read, homeMoney };
