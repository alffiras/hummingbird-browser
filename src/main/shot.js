'use strict';
const { nativeImage } = require('electron');

/** A picture of what `wc` shows, or of the part `r` of it, pixel for pixel. Up to Electron 45 its size is told in pixels; from 46 on in
    the units of the page, which are larger on a screen at 125 % or more. Here it is always pixels. */
async function shoot(wc, r) {
  const img = await (r ? wc.capturePage(r) : wc.capturePage()), [k = 1] = img.getScaleFactors();
  if (img.isEmpty() || k === 1) return img;
  const px = img.toBitmap(), sizes = fits(px.length / 4, img.getSize(), k);
  return sizes.length === 1 ? nativeImage.createFromBitmap(px, sizes[0]) : nativeImage.createFromBuffer(img.toPNG()); // that takes longer, but is always right
}

/** The sizes in pixels that `n` pixels can have, when the size was told as `s`, rounded, at the scale `k`. */
function fits(n, s, k) {
  const sizes = [], near = (v, to) => Math.abs(v - to * k) < k + 1;
  for (let w = Math.max(1, Math.floor((s.width - 1) * k) - 1); w <= Math.ceil((s.width + 1) * k) + 1; w++) if (n % w === 0 && near(w, s.width) && near(n / w, s.height)) sizes.push({ width: w, height: n / w });
  return sizes;
}

module.exports = { shoot, fits };
