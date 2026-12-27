'use strict';
const path = require('path');

/* A page reaches the edge of its window left, right and below, and the border there has the page's own colour (build/edge/edge.c). Without it, and on other systems, Electron's way colours the border alone. */
let paint = null;
if (process.platform === 'win32') try { const f = require(process.env.HUMMINGBIRD_EDGE || path.join(process.resourcesPath, 'hummingbird-edge.node')); if (typeof f === 'function') paint = f; } catch {}

/** `tone` as #rrggbb. */
function edge(win, tone) {
  win.setAccentColor?.(tone);
  return !!paint?.(win.getNativeWindowHandle(), parseInt(tone.slice(1), 16));
}

module.exports = { edge };
