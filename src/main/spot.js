'use strict';
/* Asks spotter.js, a process of its own, what is on a clip that is open in the editor. It starts with the first question, and ends when the editor
   closes or nothing was asked for a while, so that nothing of it stays in memory. */
const path = require('path');
const { utilityProcess, nativeImage } = require('electron');

const REST = 90000, PATIENCE = 45000, MAY = new Set(['lines', 'faces', 'see', 'at']);

class Spot {
  constructor(file) { this.file = file; this.asked = new Map(); this.n = 0; this.id = ''; }

  /** `id` is the clip, `what` one of MAY. Nothing comes back when it can't be told; the editor then does without. */
  async ask(id, what, ...args) {
    if (!MAY.has(what) || process.env.HUMMINGBIRD_SPOT === 'off') return null;
    if (!this.at || this.id !== id) { this.end(); if (!this.start(id)) return null; }
    clearTimeout(this.rest); this.rest = setTimeout(() => this.end(), REST);
    return this.send(what, args).catch(() => null);
  }
  start(id) {
    const img = nativeImage.createFromPath(this.file(id)), { width, height } = img.getSize();
    if (img.isEmpty() || Math.min(width, height) < 8) return false;
    const at = this.at = utilityProcess.fork(path.join(__dirname, 'spotter.js'), [], { serviceName: 'Hummingbird Blur', stdio: 'ignore' });
    this.id = id;
    at.on('message', ({ id: n, v, wrong }) => { const w = this.asked.get(n); this.asked.delete(n); if (wrong) w?.[1](new Error(wrong)); else w?.[0](v); });
    at.on('exit', () => { if (this.at === at) this.end(); });
    this.send('open', [img.toBitmap(), width, height]).catch(() => {});
    return true;
  }
  send(what, args) {
    return new Promise((yes, no) => {
      const id = ++this.n, late = setTimeout(() => { if (this.asked.has(id)) this.end(); }, PATIENCE), over = (f) => (v) => { clearTimeout(late); f(v); };
      this.asked.set(id, [over(yes), over(no)]);
      this.at.postMessage({ id, what, args });
    });
  }
  end() { clearTimeout(this.rest); const { at } = this, l = [...this.asked.values()]; this.at = null; this.id = ''; this.asked.clear(); at?.kill(); for (const [, no] of l) no(new Error('gone')); }
}
module.exports = { Spot };
