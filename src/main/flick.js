'use strict';
/* Hold and flick. The right button held down on a page opens the four round buttons of its menu around the pointer (openFlick in src/ui/app.js): move a
   little towards one and let go. src/preload/page.js watches the button and says which way the pointer went. Let go in the middle, the menu opens as ever.
   Windows asks for that menu when the button comes up, other systems when it goes down. There it waits here until it is known what the press becomes. */
class Flick {
  /** `tell` draws it, `look` says what lies there (or null: not here), `menu` opens the usual one. */
  constructor({ tell, look, menu, early = process.platform !== 'win32' }) { Object.assign(this, { tell, look, menu, early }); this.on = null; this.kept = null; this.down = 0; this.quiet = 0; }

  /** The right button went down or came up on page `id`. */
  press(id, down) {
    if (down) { this.stop(); this.quiet = 0; this.kept = null; this.down = this.early ? id : 0; return; }
    this.down = 0;
    if (!this.on) this.pass();
  }

  pass() { const k = this.kept; this.kept = null; if (k && Date.now() >= this.quiet) this.menu(...k); }

  /** The engine asks for the menu. True when it has to wait, or when the press was something else already. */
  takes(id, d) {
    if (this.on || this.down === id) { this.kept = [id, d]; return true; }
    return Date.now() < this.quiet;
  }

  hear(id, what, more) {
    if (what === 'on') { const on = this.on = { id }; on.ready = Promise.resolve(this.look(id, more)).then((d) => { if (this.on !== on && !on.ends) return; on.shown = !!d; if (d) this.tell('on', d); }, () => {}); return; }
    const on = this.on;
    if (on?.id !== id) return;
    if (what === 'way') { on.way = [0, 1, 2, 3].includes(more) ? more : -1; on.ready.then(() => { if (on.shown && (this.on === on || on.ends)) this.tell('way', on.way); }); }
    if (what === 'off') this.stop(); // the site uses the button itself, or another one was pressed as well
    if (what !== 'end') return;
    this.on = null; on.ends = true;
    if (on.way >= 0) this.quiet = Date.now() + 400; // the menu Windows still asks for
    on.ready.then(() => {
      const picked = on.shown && on.way >= 0;
      if (on.shown) this.tell('end', picked);
      if (picked) this.kept = null; else { this.quiet = 0; this.pass(); }
    });
  }

  /** Nothing comes of it: neither a button nor the menu. */
  stop() { const on = this.on; if (!on) return false; this.on = this.kept = null; this.quiet = Date.now() + 5000; if (on.shown) this.tell('end', false); return true; }
}
module.exports = { Flick };
