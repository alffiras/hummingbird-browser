'use strict';
/** Pressing `el` takes hold of the phone. The button may also be let go where this view doesn't hear of it, so every step tells that it is still held. */
function hold(el, what, then = () => {}) {
  let held = false;
  const { tell } = window.phone, drop = () => { if (!held) return; held = false; then(false); tell('drop'); };
  el.addEventListener('pointerdown', (e) => { if (e.button) return; el.setPointerCapture(e.pointerId); held = true; then(true); tell(...what()); });
  el.addEventListener('pointermove', (e) => { if (held) { if (e.buttons & 1) tell('held'); else drop(); } });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, drop);
}
