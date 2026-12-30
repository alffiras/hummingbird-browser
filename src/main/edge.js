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

let px = null; // always the same one: new ones each second pile up, 10 to 30 MB of them, before they are cleared away
/** A piece of the screen as it looks, in the screen's own pixels (blue, green, red, nothing), or null where that can't be read. It holds until the next one. */
function piece(x, y, w, h) {
  if (!paint?.behind) return null;
  if (px?.length !== w * h * 4) px = Buffer.alloc(w * h * 4);
  return paint.behind(px, x, y, w, h) ? px : null;
}

module.exports = { edge, piece };
