'use strict';
const fs = require('fs');

/** Virus scanners and backups hold a file for a moment, right when the PC starts too. That is no damage, so it is asked for again. */
function read(file) {
  for (let n = 0; ; n++) {
    try { return fs.readFileSync(file, 'utf8').replace(/^\ufeff/, ''); } catch (e) {
      if (e.code === 'ENOENT' || n >= 15) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200);
    }
  }
}

/** A JSON file that is saved a moment after it changes, and never left half written. */
class Store {
  constructor(file, fallback) {
    this.file = file;
    this.timer = null;
    this.data = fallback;
    try {
      this.data = { ...fallback, ...JSON.parse(read(file)) };
      for (const [k, v] of Object.entries(fallback)) if (v && typeof v === 'object' && !(this.data[k] && typeof this.data[k] === 'object' && Array.isArray(this.data[k]) === Array.isArray(v))) this.data[k] = v; // a list that is none
    } catch (e) {
      // A damaged file is kept aside, so nothing the person saved is thrown away.
      if (e.code !== 'ENOENT') { this.damaged = true; this.aside = `${file}.${Date.now()}.damaged`; try { this.away(); } catch {} }
    }
  }

  /** While something still holds that file, nothing takes its place. */
  away() { if (!this.aside) return; if (fs.existsSync(this.file)) fs.renameSync(this.file, this.aside); this.aside = ''; }

  save() {
    if (!this.timer) this.timer = setTimeout(() => this.flush(), 400);
  }

  /** Whether it is on the disk now. When it can't be saved, because the disk is full or another program holds the file, it is tried again. */
  flush() {
    clearTimeout(this.timer);
    this.timer = null;
    const tmp = `${this.file}.tmp`;
    try {
      this.away();
      // a private room is saved without what is open in it, also as a phone, and no room with the pages that were closed when no history is kept
      fs.writeFileSync(tmp, JSON.stringify(this.data, (k, v) => (k === 'phones' && Array.isArray(v) ? v.filter((p) => !p.secret) : v?.secret ? { ...v, pages: [], panes: [], split: null, closed: [] } : this.data.history === 0 && v?.closed?.length ? { ...v, closed: [] } : v)), { flush: true }); // on the disk before it takes the old one's place, also when the power goes
      fs.renameSync(tmp, this.file);
      return true;
    } catch (e) {
      console.error('Could not save', this.file, e.message);
      this.timer = setTimeout(() => this.flush(), 5000);
      return false;
    }
  }
}

module.exports = { Store };
