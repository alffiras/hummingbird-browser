'use strict';
const path = require('path');

/* No light line around a page window: Windows' backdrop goes, and the border has the page's own colour (build/edge/edge.c). Without it, and on other systems, Electron's way colours the border alone. */
let paint = null;
if (process.platform === 'win32') try { const f = require(process.env.HUMMINGBIRD_EDGE || path.join(process.resourcesPath, 'hummingbird-edge.node')); if (typeof f === 'function') paint = f; } catch {}

/** `tone` as #rrggbb. */
function edge(win, tone) {
  win.setAccentColor?.(tone);
  return !!paint?.(win.getNativeWindowHandle(), parseInt(tone.slice(1), 16));
}

const kept = new Map(); // one for each size: new ones each second pile up, 10 to 30 MB of them, before they are cleared away
/** A piece of the screen as it looks, in the screen's own pixels (blue, green, red, nothing), or null where that can't be read. It holds until the next one. */
function piece(x, y, w, h) {
  if (!paint?.behind) return null;
  const n = w * h * 4;
  if (!kept.has(n)) { if (kept.size > 7) kept.clear(); kept.set(n, Buffer.alloc(n)); }
  return paint.behind(kept.get(n), x, y, w, h) ? kept.get(n) : null;
}

const whites = new Map();
/** How bright white is in such a piece of screen `d`, of 255. With HDR on Windows hands out a darker screen than there is: 141 was read on a real PC, where
    a page was white. The brightest that was ever `seen` there says it better. */
function white(d, seen = 0) {
  if (!(d.colorDepth > 24 || /PQ|HLG|HDR/.test(d.colorSpace))) return 255;
  const w = Math.min(255, Math.max(whites.get(d.id) || 141, seen));
  whites.set(d.id, w);
  return w;
}

/** Windows only lets a program come to the front after a key or a button was pressed in it, and the wheel is neither (build/edge/edge.c). */
const raise = (win, how) => paint.raise(win.getNativeWindowHandle(), how);
const inUse = (win) => (paint?.raise ? raise(win, 0) : win.isFocused());
const ready = (win) => { if (paint?.raise) raise(win, 1); };
function toFront(win) {
  if (paint?.raise) return raise(win, 2);
  if (win.isFocused()) return true;
  win.setAlwaysOnTop(true); win.setAlwaysOnTop(false); win.moveTop(); win.focus();
  return false;
}

/** Whether a window that belongs on top of everything has to be put there again. `own`: those of the browser may lie over it. Where that can't be seen, yes. */
const covered = (win, own) => (paint?.covered ? paint.covered(win.getNativeWindowHandle(), own ? 1 : 0) : true);

module.exports = { edge, piece, white, inUse, ready, toFront, covered };
