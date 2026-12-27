'use strict';
const path = require('path');
const { screen } = require('electron');

/* A picture on the screen that stays while the graphics process ends and a new one starts (build/cover/cover.c). Only on Windows. */
let cover = null;
if (process.platform === 'win32') try { const f = require(process.env.HUMMINGBIRD_COVER || path.join(process.resourcesPath, 'hummingbird-cover.node')); if (typeof f === 'function') cover = f; } catch {}

/** Lays `image`, taken of `box` in the window `win`, over that place, or takes it away again without them. True when it is there. */
function lay(win, box, image) {
  if (!cover) return false;
  if (!win) return cover();
  const o = win.getContentBounds(), at = screen.dipToScreenPoint({ x: o.x + box.x, y: o.y + box.y }), { width, height } = image.getSize();
  return cover(Math.round(at.x), Math.round(at.y), width, height, image.toBitmap());
}

module.exports = { lay };
