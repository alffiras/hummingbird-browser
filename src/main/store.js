'use strict';
const fs = require('fs');

/** A JSON file that is saved a moment after it changes, and never left half written. */
class Store {
  constructor(file, fallback) {
    this.file = file;
    this.timer = null;
    this.data = fallback;
    try {
      this.data = { ...fallback, ...JSON.parse(fs.readFileSync(file, 'utf8')) };
    } catch (e) {
      // A damaged file is kept aside, so nothing the person saved is thrown away.
      if (e.code !== 'ENOENT') { try { fs.renameSync(file, `${file}.${Date.now()}.damaged`); } catch {} }
    }
  }

  save() {
    if (!this.timer) this.timer = setTimeout(() => this.flush(), 400);
  }

  flush() {
    clearTimeout(this.timer);
    this.timer = null;
    const tmp = `${this.file}.tmp`;
    try {
      fs.writeFileSync(tmp, JSON.stringify(this.data, (k, v) => (v?.secret ? { ...v, pages: [], panes: [], split: null, closed: [] } : v))); // a private room is saved without what is open in it
      fs.renameSync(tmp, this.file);
    } catch (e) {
      console.error('Could not save', this.file, e.message);
    }
  }
}

module.exports = { Store };
