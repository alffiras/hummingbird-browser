'use strict';
const { isWeb, isPractice, tidy, hostOf } = require('./address');

/** For comparing: without the marks over and under letters, and with one way to write those that people mix up in Arabic. Like fold in the bar and in Notes. */
const fold = (s) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u0640\u064b-\u065f\u0670]/g, '').replace(/ة/g, 'ه').replace(/ى/g, 'ي');

/** Pages visited before, so search can offer them. */
class Past {
  constructor(store) { this.store = store; this.list = store.data.list = store.data.list.filter((x) => isWeb(x?.url)); this.off = () => false; }

  /** `was` is the address this one takes the place of, when a page renames itself again and again. That is one visit, or it would push all others out. */
  visit(url, title, was) {
    if (this.off() || isPractice(url)) return;
    const key = tidy(url), old = was && tidy(was) !== key ? this.list.findIndex((x) => x.url === was && x.n === 1) : -1;
    if (old >= 0) this.list.splice(old, 1);
    const i = this.list.findIndex((x) => tidy(x.url) === key);
    const x = i >= 0 ? this.list.splice(i, 1)[0] : { url, title: '', n: 0 };
    x.n++; x.t = Date.now(); if (title) x.title = title.slice(0, 200);
    this.list.unshift(x);
    this.list.length = Math.min(this.list.length, 3000);
    this.store.save();
  }

  name(url, title, ms) { const x = this.list.slice(0, 60).find((y) => tidy(y.url) === tidy(url)); if (x && title) { x.title = title; this.store.save(ms); } }

  /** Best matches first: the address starts with it, then visited often and lately. */
  match(text, n = 5) {
    const words = fold(text).split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const score = (x) => {
      const host = hostOf(x.url), hay = fold(`${x.title} ${x.url}`);
      if (!words.every((w) => hay.includes(w))) return 0;
      return 1 + (host.startsWith(words[0]) ? 20 : 0) + Math.min(x.n, 20) + Math.max(0, 10 - (Date.now() - x.t) / 864e5) + (new URL(x.url).pathname === '/' ? 6 : 0);
    };
    return this.list.map((x) => [score(x), x]).filter(([s]) => s).sort((a, b) => b[0] - a[0]).slice(0, n).map(([, x]) => ({ url: x.url, title: x.title || hostOf(x.url), n: x.n }));
  }

  /** Pages from elsewhere that are not known here, as many as there is room for. */
  lacks(list) { const seen = new Set(this.list.map((x) => tidy(x.url))); return list.filter((x) => !seen.has(tidy(x.url)) && seen.add(tidy(x.url))).slice(0, Math.max(0, 3000 - this.list.length)); }

  /** Adds those, and hands them back. What is here already stays as it is. */
  bring(list) {
    const add = this.lacks(list);
    if (add.length) { this.list = this.store.data.list = [...this.list, ...add].sort((a, b) => b.t - a.t); this.store.save(); }
    return add;
  }

  /** Takes out what `gone` says, and hands it back. */
  drop(gone) { const out = this.list.filter(gone); if (out.length) { this.list = this.store.data.list = this.list.filter((x) => !out.includes(x)); this.store.save(); } return out; }
}

module.exports = { Past };
