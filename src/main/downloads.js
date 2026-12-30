'use strict';
const fs = require('fs');
const path = require('path');
const { app, nativeImage, session, shell } = require('electron');
const { hostOf, isWeb } = require('./address');

const DAY = 864e5, KEEP = 30, MOST = 500, PICTURE = path.join(__dirname, '../ui/icon.png');
const PICTURES = /\.(jpe?g|png|gif|webp|bmp|avif|heic|tiff?)$/i, FILMS = /\.(mp4|m4v|mov|mkv|webm|avi|wmv)$/i;
/* What Windows would run, install or let change it. Such a file is only shown in its folder: starting it stays the person's own step, outside the browser. */
const RUNS = /\.(exe|com|scr|pif|cpl|msi|msix|msixbundle|msp|mst|msu|appx|appxbundle|appinstaller|application|appref-ms|bat|cmd|ps1|psm1|psd1|ps1xml|vbs?|vbe|jse?|wsf|wsh|wsc|sct|hta|chm|hlp|lnk|url|website|reg|inf|scf|msc|jar|jnlp|py|pyw|dll|sys|gadget|settingcontent-ms|library-ms|search-ms|searchconnector-ms|theme|themepack|diagcab|xll|iso|img|vhdx?)$/i;

/** Whether a small picture of it can be shown. */
const SEEN = (file) => PICTURES.test(file) || FILMS.test(file);
async function thumbOf(file) {
  if (!SEEN(file)) return '';
  try {
    const img = process.platform === 'win32' ? await nativeImage.createThumbnailFromPath(file, { width: 96, height: 96 }) : nativeImage.createFromPath(file).resize({ height: 96 });
    return img.isEmpty() ? '' : img.toDataURL();
  } catch { return ''; }
}
/** Opens a file in the app that belongs to it. */
async function openFile(file, say) {
  if (RUNS.test(file)) return shell.showItemInFolder(file);
  if (await shell.openPath(file)) { say('No app here opens that kind of file'); shell.showItemInFolder(file); }
}

/** Every file that was downloaded, for the tool Downloads. The files are never touched: what leaves the list stays on the disk.
    Each has: id, at (when it began), name, file (where it is), url (where to fetch it again), site, size, is ('going', 'held', 'failed', 'stopped' or 'done').
    `items` has the engine's own part of those that are under way, or that broke off and can go on. Nothing of the private room is written down, and
    nothing at all when no history is kept: then the list lasts until the room is left, or the browser is closed. */
class Downloads {
  constructor(B, store, { send, say, unask }) {
    Object.assign(this, { B, store, send, say, unask });
    this.items = new Map(); this.again_ = new Map(); this.gone = new Set(); this.naming = new Map(); this.next = Date.now(); this.timer = 0;
    this.list = store.data.list.filter((d) => d?.file && d.id);
    for (const d of this.list) if (d.is === 'going' || d.is === 'held') d.is = 'failed'; // the browser was closed meanwhile
    this.tidy();
    B.on('loads', () => this.news());
    B.on('forget', () => { this.list = this.list.filter((d) => !d.secret || this.items.has(d.id)); this.left = true; this.changed(); });
  }

  get(id) { return this.list.find((d) => d.id === +id); }
  get off() { return this.B.S.history === 0; }

  /** A download begins. It is listed once it has a place: the person may still be asked where to. */
  add(item, { site, secret }) {
    const [url] = item.getURLChain(), old = this.get(this.again_.get(url)); // tried again: it keeps its line
    this.again_.delete(url);
    const d = old || { id: ++this.next, url: isWeb(url) ? url : '', site, ...(secret && { secret }) };
    if (!old) this.list.unshift(d);
    Object.assign(d, { at: Date.now(), name: '', file: '', size: 0, is: 'going' });
    if (secret) this.left = false;
    this.items.set(d.id, item);
    this.tell(d);
    return d;
  }
  /** Something about it changed. `is` is given when that did. */
  tell(d, is) {
    const item = this.items.get(d.id);
    if (is) d.is = is;
    if (item) {
      d.file = item.getSavePath() || d.file; d.name = path.basename(d.file);
      d.size = Math.max(item.getTotalBytes(), d.is === 'done' ? item.getReceivedBytes() : 0);
      if (/^(done|stopped)$/.test(d.is) || item.getState() === 'cancelled') this.items.delete(d.id);
    }
    if (d.is === 'done') this.gone.delete(d.id);
    if (!this.items.has(d.id) && (!d.file || (d.secret && this.left))) this.list = this.list.filter((x) => x !== d);
    if (is) this.changed(); else this.news();
  }

  /** The file gets another name, once `naming` has one (called.js); `free` makes a place of it that nothing has. Until then nobody opens it. Comes back with where it is. */
  rename(d, naming, free) {
    const from = d.file, done = (async () => {
      const name = await naming.catch(() => '');
      for (let i = 0; name && i < 4; i++) {
        try { if (!fs.existsSync(from)) break; const to = free(name); fs.renameSync(from, to); /* at once after looking, so that nothing takes the name between */ d.file = to; d.name = path.basename(to); break; } catch { await new Promise((r) => setTimeout(r, 250)); } // something is still reading it, such as the PC's guard against viruses
      }
      this.naming.delete(d.id); this.changed();
      return d.file;
    })();
    this.naming.set(d.id, done);
    return done;
  }

  changed() {
    this.tidy(); this.news();
    this.store.data.list = this.off ? [] : this.list.filter((d) => !d.secret && d.file);
    this.store.save();
  }
  /** What is too old leaves, and never more is remembered than of the pages. */
  tidy() {
    const { history } = this.B.S, from = Date.now() - (history > 0 ? Math.min(KEEP, history) : KEEP) * DAY;
    this.list = this.list.filter((d) => d.at > from || this.items.has(d.id)).slice(0, MOST);
  }
  /** The history is cleared from a time on. What is still under way stays. */
  forget(from) { this.list = this.list.filter((d) => d.at < from || d.is === 'going' || d.is === 'held'); this.changed(); }
  trim() { if (this.off) this.forget(0); else this.changed(); }

  /* ---------- for the bar ---------- */
  picture() {
    return this.list.filter((d) => d.file).map((d) => {
      const item = d.is === 'going' || d.is === 'held' ? this.items.get(d.id) : null, got = item?.getReceivedBytes() || 0, speed = d.is === 'going' && item?.getCurrentBytesPerSecond() || 0;
      return { id: d.id, at: d.at, name: d.name, site: d.site, size: d.size, is: d.is, ...(item && { got, left: speed && d.size > got ? Math.ceil((d.size - got) / speed) : 0 }), ...(this.gone.has(d.id) && { gone: true }), ...(RUNS.test(d.file) && { runs: true }), ...(SEEN(d.file) && { seen: true }), ...(!d.url && !this.items.has(d.id) && { once: true }) };
    });
  }
  news() { if (!this.timer) this.timer = setTimeout(() => { this.timer = 0; this.send('downs', this.picture()); }, 250); }
  /** Which files are still where they were put. A drive that sleeps or is far away is not waited for. */
  async look() {
    await Promise.race([Promise.all(this.list.filter((d) => d.is === 'done').map((d) => this.there(d))), new Promise((r) => setTimeout(r, 800))]);
    return this.picture();
  }
  async there(d) {
    await this.naming.get(d.id);
    const here = await fs.promises.access(d.file).then(() => true, () => false);
    if (here === this.gone.has(d.id)) { if (here) this.gone.delete(d.id); else this.gone.add(d.id); this.news(); }
    return here;
  }

  async open(d) {
    if (d.is !== 'done' || !await this.there(d)) return;
    return openFile(d.file, this.say);
  }
  hold(d) {
    const item = this.items.get(d.id);
    if (!item || !/^(going|held)$/.test(d.is)) return;
    if (d.is === 'held') item.resume(); else item.pause();
    this.tell(d, d.is === 'held' ? 'going' : 'held');
  }
  /** It goes on where it broke off if the engine still can, else from the start. */
  again(d) {
    if (d.is !== 'failed' && d.is !== 'stopped') return;
    const item = this.items.get(d.id);
    if (item?.getState() === 'interrupted') { this.tell(d, 'going'); this.unask(`down${d.id}`); this.B.loads.add(item); item.resume(); return this.B.emit('loads'); }
    if (!d.url) return;
    this.again_.set(d.url, d.id);
    (d.secret ? session.fromPartition('private') : session.defaultSession).downloadURL(d.url);
  }
  /** The cross: what is under way stops, anything else leaves the list. The file stays where it is. */
  drop(d) {
    const item = this.items.get(d.id);
    if (item && d.is !== 'failed') return item.cancel();
    this.list = this.list.filter((x) => x !== d); this.items.delete(d.id);
    if (item) { item.cancel(); this.unask(`down${d.id}`); }
    this.changed();
  }
  /** Dragged out of the bar, as a file any program takes. */
  async pull(d, wc) {
    if (d.is !== 'done' || !await this.there(d)) return;
    const small = await this.small(d), icon = small ? nativeImage.createFromDataURL(small) : await app.getFileIcon(d.file, { size: 'normal' }).catch(() => null);
    wc.startDrag({ file: d.file, icon: icon && !icon.isEmpty() ? icon : nativeImage.createFromPath(PICTURE).resize({ width: 48 }) }); // comes back when the button is let go
  }
  /** A small picture of a picture or a film. */
  async small(d) {
    await this.naming.get(d.id);
    return d.is === 'done' ? thumbOf(d.file) : '';
  }

  does(wc) {
    const on = (f) => (id) => { const d = this.get(id); return d && f(d); };
    return { downs: () => this.look(), openDown: on((d) => this.open(d)), showDown: on(async (d) => { if (await this.there(d)) shell.showItemInFolder(d.file); }), holdDown: on((d) => this.hold(d)), againDown: on((d) => this.again(d)), dropDown: on((d) => this.drop(d)), pullDown: on((d) => this.pull(d, wc)), downThumb: on((d) => this.small(d)) };
  }
}

module.exports = { Downloads, thumbOf, openFile, RUNS, SEEN };
