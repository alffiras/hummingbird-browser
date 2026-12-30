'use strict';
/* What the person has in the browser, for search: every note, every file that was downloaded and every clip in which all typed words stand. */
const { SEEN } = require('./downloads');
const { finds, wordsOf, bare } = require('../ui/cards');

const MOST = 6, WRITTEN = ['note', 'todo', 'quote', 'colour'];

class Mine {
  constructor(B, { notes, folders }) { Object.assign(this, { B, notes, folders }); }

  /** The best first: the name begins with it, then the name has it, then what is written; of equal ones the newest. */
  best(list, typed, nameOf, textOf, at) {
    const first = wordsOf(typed)[0], out = [];
    for (const x of list) {
      const name = nameOf(x) || '';
      const n = finds(name, typed) ? (bare(name).startsWith(first) ? 0 : 1) : finds(`${name} ${textOf(x)}`, typed) ? 2 : 9;
      if (n < 9) out.push([n, at(x) || 0, x]);
    }
    return out.sort((a, b) => a[0] - b[0] || b[1] - a[1]).slice(0, MOST).map(([, , x]) => x);
  }
  /** A long text only around the first typed word. */
  near(t = '', typed) { if (t.length < 600) return t; const l = t.toLowerCase(), i = Math.max(0, ...wordsOf(typed).map((w) => l.indexOf(w)).filter((n) => n > 0).slice(0, 1)); return `${i > 60 ? '…' : ''}${t.slice(Math.max(0, i - 60), i + 400)}`; }

  find(typed) {
    const none = { notes: [], files: [], clips: [], dir: '' };
    if (typeof typed !== 'string' || typed.length > 80 || !wordsOf(typed).some((w) => w.length > 1)) return none; // one letter is in everything
    const { B, notes, folders } = this, secret = !!B.room().secret;
    const cards = this.best(notes.data.cards.filter((c) => !c.gone), typed, (c) => c.t, (c) => [(c.x || '').slice(0, 20000), c.by, c.mine, (c.words || '').slice(0, 8000), c.site, c.from, c.tags.join(' '), (c.items || []).map((i) => i[0]).join(' ')].join(' '), (c) => c.at);
    const homes = new Map(); // the folder a note lies in
    if (cards.length) for (const f of folders.list) if (f.n) for (const c of folders.cards(f.id)) if (!homes.has(c.id)) homes.set(c.id, f);
    const files = this.best(B.downs.list.filter((d) => d.is === 'done' && d.file && (!d.secret || secret) && !B.downs.gone.has(d.id)), typed, (d) => d.name, () => '', (d) => d.at);
    const clips = this.best(B.S.clips, typed, (c) => c.title, (c) => c.words || '', (c) => c.at || +c.id);
    return {
      notes: cards.map((c) => ({ id: c.id, k: c.k, t: c.t, x: this.near(c.x, typed), items: c.items?.slice().sort((a, b) => finds(b[0], typed) - finds(a[0], typed)).slice(0, 4), cols: c.cols, by: c.by, small: c.small, w: c.w, h: c.h, site: c.site, web: !!c.url && !WRITTEN.includes(c.k), folder: homes.get(c.id)?.id || '', name: homes.get(c.id)?.name || '' })),
      files: files.map((d) => ({ id: d.id, name: d.name, site: d.site, seen: SEEN(d.file) })), clips: clips.map((c) => ({ id: c.id, rev: c.rev, t: c.title, x: finds(c.title || '', typed) ? '' : this.near(c.words, typed), shape: c.box?.w / c.box?.h || 1.6 })), dir: cards.some((c) => c.small) ? notes.does.noteDir() : '',
    };
  }
}
module.exports = { Mine };
