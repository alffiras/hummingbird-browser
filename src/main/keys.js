'use strict';

/** The browser's own shortcuts. Anything else a key does belongs to the page. */
function actionFor({ type, key, code, control, meta, alt, shift, isAutoRepeat }) {
  if (type === 'keyUp') return key === 'Alt' ? 'settle' : null;
  if (type !== 'keyDown') return null;
  const ctrl = control || meta, k = String(key).toLowerCase(), is = (c, l) => code === c || k === l;
  if (key === 'Escape') return 'esc';
  if (key === 'F5') return ctrl || shift ? 'reload-hard' : 'reload';
  if (key === 'F11') return 'full';
  if (alt && !ctrl) {
    if (key === 'ArrowLeft') return 'back';
    if (key === 'ArrowRight') return 'forward';
    if (is('KeyQ', 'q')) return shift ? 'flick-back' : 'flick';
    const n = /^Digit([1-9])$/.exec(code);
    return n ? `room-${n[1]}` : null;
  }
  if (!ctrl || alt) return null;
  if (shift) return is('KeyT', 't') ? 'reopen' : is('KeyR', 'r') ? 'reload-hard' : is('Equal', '+') ? 'bigger' : null;
  if (is('KeyR', 'r') || is('KeyK', 'k') || is('KeyT', 't') || is('KeyL', 'l')) return isAutoRepeat ? 'none' : 'seek';
  if (is('KeyF', 'f')) return 'find';
  if (is('KeyW', 'w')) return isAutoRepeat ? 'none' : 'close';
  if (is('KeyP', 'p')) return 'print';
  if (code === 'Equal' || key === '+' || code === 'NumpadAdd') return 'bigger';
  if (code === 'Minus' || code === 'NumpadSubtract') return 'smaller';
  if (code === 'Digit0' || code === 'Numpad0') return 'normal';
  return null;
}

if (typeof module !== 'undefined') module.exports = { actionFor }; // the bar loads this file too
