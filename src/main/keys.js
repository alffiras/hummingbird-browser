'use strict';
/* The browser's own shortcuts. Anything else a key does belongs to the page. */

/* the ones the person can change. 'seek' works in every app. An empty one does nothing */
const USUAL = { seek: 'Alt S', flick: 'Alt Q', find: 'Ctrl F', close: 'Ctrl W', reopen: 'Ctrl Shift T', clip: 'Ctrl Shift S', bigger: 'Ctrl Plus', smaller: 'Ctrl Minus', normal: 'Ctrl 0' };
/* the ones that stay */
const FIXED = { F5: 'Reload', 'Ctrl F5': 'Reload', 'Ctrl R': 'Reload', 'Ctrl Shift R': 'Reload', F11: 'Full screen', 'Ctrl P': 'Print', 'Ctrl C': 'Copy', 'Ctrl X': 'Cut', 'Ctrl V': 'Paste', 'Ctrl Z': 'Undo', 'Ctrl A': 'Select all', 'Alt Left': 'Back', 'Alt Right': 'Forward', 'Alt F4': 'Close the window', 'Alt Tab': 'Windows' };

/** A pressed key by name, such as "Ctrl Shift T". Letters go by their place on the keyboard, so they also work while typing Arabic. */
function chordOf({ key, code = '', control, meta, alt, shift }) {
  const k = /^(?:Key([A-Z])|Digit(\d)|Arrow(\w+)|(F\d+))$/.exec(code), name = k ? k[1] || k[2] || k[3] || k[4] : code === 'Space' ? 'Space' : { Equal: 'Plus', NumpadAdd: 'Plus', Minus: 'Minus', NumpadSubtract: 'Minus', Backquote: 'Backquote' }[code] || (String(key).length === 1 ? String(key).toUpperCase() : String(key));
  return [(control || meta) && 'Ctrl', alt && 'Alt', shift && 'Shift', name].filter(Boolean).join(' ');
}
const keyFor = (name, own = {}) => own[name] ?? USUAL[name];
/** What a shortcut already does, or an empty text when it is free. */
function takenBy(chord, own = {}, but = '') {
  const other = Object.keys(USUAL).find((n) => n !== but && chord && keyFor(n, own) === chord);
  return other || (FIXED[chord] ? `=${FIXED[chord]}` : /^Alt [1-9]$/.test(chord) ? '=Go to a room' : '');
}

function usual({ type, key, code, control, meta, alt, shift, isAutoRepeat }) {
  const ctrl = control || meta, k = String(key).toLowerCase(), is = (c, l) => code === c || k === l;
  if (key === 'Escape') return 'esc';
  if (key === 'F5') return ctrl || shift ? 'reload-hard' : 'reload';
  if (key === 'F11') return 'full';
  if (alt && !ctrl) {
    if (key === 'ArrowLeft') return 'back';
    if (key === 'ArrowRight') return 'forward';
    if (is('KeyQ', 'q')) return shift ? 'flick-back' : 'flick';
    if (is('KeyS', 's') && !shift) return isAutoRepeat ? 'none' : 'seek';
    const n = /^Digit([1-9])$/.exec(code);
    return n ? `room-${n[1]}` : null;
  }
  if (!ctrl || alt) return null;
  if (shift) return is('KeyT', 't') ? 'reopen' : is('KeyS', 's') ? 'clip' : is('KeyR', 'r') ? 'reload-hard' : is('Equal', '+') ? 'bigger' : null;
  if (is('KeyR', 'r')) return isAutoRepeat ? 'none' : 'reload';
  if (is('KeyK', 'k') || is('KeyT', 't') || is('KeyL', 'l')) return isAutoRepeat ? 'none' : 'seek'; // habits from other browsers
  if (is('KeyF', 'f')) return 'find';
  if (is('KeyW', 'w')) return isAutoRepeat ? 'none' : 'close';
  if (is('KeyP', 'p')) return 'print';
  if (code === 'Equal' || key === '+' || code === 'NumpadAdd') return 'bigger';
  if (code === 'Minus' || key === '-' || code === 'NumpadSubtract') return 'smaller';
  if (code === 'Digit0' || code === 'Numpad0') return 'normal';
  return null;
}

/** `own` holds the shortcuts the person changed. */
function actionFor(i, own = {}) {
  const flick = keyFor('flick', own);
  if (i.type === 'keyUp') return !flick ? null : (i.key === 'Alt' && /Alt/.test(flick)) || (i.key === 'Control' && !/Alt/.test(flick)) ? 'settle' : null;
  if (i.type !== 'keyDown') return null;
  const c = chordOf(i);
  for (const n of ['seek', 'flick', 'find', 'close', 'reopen', 'clip', 'bigger', 'smaller', 'normal']) if (own[n] !== undefined && own[n] === c) return i.isAutoRepeat && /^(seek|close|reopen|clip)$/.test(n) ? 'none' : n;
  if (own.flick !== undefined && i.shift && c.replace('Shift ', '') === own.flick) return 'flick-back';
  const does = usual(i), name = does === 'flick-back' ? 'flick' : does;
  return own[name] === undefined || (name === 'seek' && /^Ctrl /.test(c)) ? does : null;
}

if (typeof module !== 'undefined') module.exports = { actionFor, chordOf, keyFor, takenBy, USUAL }; // the bar loads this file too
