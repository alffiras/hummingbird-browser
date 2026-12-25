'use strict';
const { tidy, hostOf } = require('./address');

/** Pages visited before, so search can offer them. */
class Past {
  constructor(store) { this.store = store; this.list = store.data.list; this.off = () => false; }

  visit(url, title) {
    if (this.off()) return;
    const key = tidy(url), i = this.list.findIndex((x) => tidy(x.url) === key);
    const x = i >= 0 ? this.list.splice(i, 1)[0] : { url, title: '', n: 0 };
    x.n++; x.t = Date.now(); if (title) x.title = title.slice(0, 200);
    this.list.unshift(x);
    this.list.length = Math.min(this.list.length, 3000);
    this.store.save();
  }

  name(url, title) { const x = this.list.slice(0, 60).find((y) => tidy(y.url) === tidy(url)); if (x && title) { x.title = title; this.store.save(); } }

  /** Best matches first: the address starts with it, then visited often and lately. */
  match(text, n = 5) {
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const score = (x) => {
      const host = hostOf(x.url), hay = `${x.title} ${x.url}`.toLowerCase();
      if (!words.every((w) => hay.includes(w))) return 0;
      return 1 + (host.startsWith(words[0]) ? 20 : 0) + Math.min(x.n, 20) + Math.max(0, 10 - (Date.now() - x.t) / 864e5) + (new URL(x.url).pathname === '/' ? 6 : 0);
    };
    return this.list.map((x) => [score(x), x]).filter(([s]) => s).sort((a, b) => b[0] - a[0]).slice(0, n).map(([, x]) => ({ url: x.url, title: x.title || hostOf(x.url) }));
  }

  /** Takes out what `gone` says, and hands it back. */
  drop(gone) { const out = this.list.filter(gone); if (out.length) { this.list = this.store.data.list = this.list.filter((x) => !out.includes(x)); this.store.save(); } return out; }
}

module.exports = { Past };
