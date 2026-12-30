'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { pathToFileURL } = require('url');

/**
 * The icons of sites, each in a small file of its own beside browser.json. Hundreds gather there with time, and only the ones on screen are needed:
 * inside browser.json they were all held in memory twice, and written to the disk again whenever anything changed.
 * `icons` says what is known of each: its colour (tint), its shape (kind), its size (px), and `f`, how often its file was written.
 * Until that is done, or when it can't be, the picture itself (png) stands there too.
 */
class Faces {
  constructor(dir, icons) {
    Object.assign(this, { dir, icons, near: new Map(), after: Promise.resolve(), kept: () => {} });
    let there; try { there = new Set(fs.readdirSync(dir)); } catch (e) { if (e.code === 'ENOENT') there = new Set(); }
    for (const [k, i] of Object.entries(icons)) if (!i || typeof i !== 'object' || (!i.png && !(there ? there.has(this.name(k)) : i.f))) delete icons[k]; // asked for again
    const used = new Set(Object.keys(icons).map((k) => this.name(k)));
    for (const n of there || []) if (!used.has(n)) fs.unlink(path.join(dir, n), () => {});
  }

  name(key) { return `${crypto.createHash('sha1').update(key).digest('hex').slice(0, 20)}.png`; }
  file(key) { return path.join(this.dir, this.name(key)); }

  /** The ones that still stand in browser.json, from before there were files. */
  move() { for (const [k, i] of Object.entries(this.icons)) if (i.png && i.kind) this.write(k, i); }

  put(key, icon) { this.near.delete(key); this.icons[key] = { ...icon, f: this.icons[key]?.f || 0 }; this.write(key, this.icons[key]); }

  /** One after the other, so that many at once don't hold up the disk. */
  write(key, icon) {
    this.after = this.after.then(async () => {
      if (this.icons[key] !== icon || !icon.png) return;
      const to = this.file(key), tmp = `${to}.tmp`;
      try {
        await fs.promises.mkdir(this.dir, { recursive: true });
        await fs.promises.writeFile(tmp, Buffer.from(icon.png.slice(icon.png.indexOf(',') + 1), 'base64'), { flush: true });
        if (this.icons[key] !== icon) return await fs.promises.unlink(tmp);
        await fs.promises.rename(tmp, to);
        if (this.icons[key] !== icon) return this.icons[key] || await fs.promises.unlink(to); // it was let go meanwhile
        icon.f = (icon.f || 0) + 1; delete icon.png; this.kept();
      } catch (e) { console.error('Could not keep an icon', e.message); } // it stays in browser.json
    });
  }

  drop(key) { if (!this.icons[key]) return; delete this.icons[key]; this.near.delete(key); fs.unlink(this.file(key), () => {}); }

  /** For the bar, which can read the file itself. */
  shown(key) { const i = this.icons[key]; return i && { ...i, png: i.png || `${pathToFileURL(this.file(key))}?${i.f}` }; }
  all() { return Object.fromEntries(Object.keys(this.icons).map((k) => [k, this.shown(k)])); }

  /** With the picture itself. The last few stay at hand. */
  whole(key) {
    const i = this.icons[key]; if (!i || i.png) return i;
    let png = this.near.get(key);
    if (!png) { try { png = `data:image/png;base64,${fs.readFileSync(this.file(key), 'base64')}`; } catch { return undefined; } }
    this.near.delete(key); this.near.set(key, png);
    if (this.near.size > 16) this.near.delete(this.near.keys().next().value);
    return { ...i, png };
  }
}

module.exports = { Faces };
