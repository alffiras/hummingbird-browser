'use strict';
/* The browser's own shortcuts. Anything else a key does belongs to the page. */

/* the ones the person can change. 'seek' works in every app. An empty one does nothing */
const USUAL = { seek: 'Ctrl S', find: 'Ctrl F', close: 'Ctrl W', reopen: 'Ctrl Shift T', clip: 'Ctrl Shift S', bigger: 'Ctrl Plus', smaller: 'Ctrl Minus' };
/* the ones that stay */
const FIXED = { F5: 'Reload', 'Ctrl F5': 'Reload', 'Ctrl R': 'Reload', 'Ctrl Shift R': 'Reload', F11: 'Full screen', 'Ctrl P': 'Print', 'Ctrl 0': 'Usual text size', 'Ctrl C': 'Copy', 'Ctrl X': 'Cut', 'Ctrl V': 'Paste', 'Ctrl Z': 'Undo', 'Ctrl A': 'Select all', 'Alt Left': 'Back', 'Alt Right': 'Forward', 'Alt F4': 'Close the window', 'Alt Tab': 'Windows' };

/* A letter counts as it is written on the key (on a French keyboard Ctrl Z is where W is elsewhere, and must not close the page).
   A key without a Latin letter, as while typing Arabic, goes by its place. */
const letterOf = (key, code) => (/^[a-z]$/i.test(key) ? key.toUpperCase() : /^Key([A-Z])$/.exec(code)?.[1] || '');

/* The keys with a sign on them have a letter in Arabic, and then go by their place as well: what was chosen while typing Arabic works while typing English. */
const SIGNS = { Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\' };

/** A pressed key by name, such as "Ctrl Shift T". `written`: as it is written on the key, which is how a sign was kept before. */
function chordOf({ key, code = '', control, meta, alt, shift }, written) {
  const k = /^(?:Digit(\d)|Arrow(\w+)|(F\d+))$/.exec(code), name = letterOf(key, code) || (k ? k[1] || k[2] || k[3] : code === 'Space' ? 'Space' : { Equal: 'Plus', NumpadAdd: 'Plus', Minus: 'Minus', NumpadSubtract: 'Minus', Backquote: 'Backquote' }[code] || (!written && /^[^\0-\u024f]$/.test(key) && SIGNS[code]) || (String(key).length === 1 ? String(key).toUpperCase() : String(key)));
  return [(control || meta) && 'Ctrl', alt && 'Alt', shift && 'Shift', name].filter(Boolean).join(' ');
}
const keyFor = (name, own = {}) => own[name] ?? USUAL[name];
/** What a shortcut already does, or an empty text when it is free. */
function takenBy(chord, own = {}, but = '') {
  const other = Object.keys(USUAL).find((n) => n !== but && chord && keyFor(n, own) === chord);
  return other || (FIXED[chord] ? `=${FIXED[chord]}` : /^Alt [1-9]$/.test(chord) ? '=Go to a room' : '');
}

function usual({ key, code, control, meta, alt, shift }) {
  const ctrl = control || meta, L = letterOf(key, code);
  if (key === 'Escape') return 'esc';
  if (key === 'F5') return ctrl || shift ? 'reload-hard' : 'reload';
  if (key === 'F11') return 'full';
  if (alt && !ctrl) {
    if (key === 'ArrowLeft') return 'back';
    if (key === 'ArrowRight') return 'forward';
    const n = /^Digit([1-9])$/.exec(code);
    return n ? `room-${n[1]}` : null;
  }
  if (!ctrl || alt) return null;
  if (shift) return L === 'T' ? 'reopen' : L === 'S' ? 'clip' : L === 'R' ? 'reload-hard' : code === 'Equal' || key === '+' ? 'bigger' : null;
  if (L === 'R') return 'reload';
  if (/^[SKTL]$/.test(L)) return 'seek'; // the last three are habits from other browsers
  if (L === 'F') return 'find';
  if (L === 'W') return 'close';
  if (L === 'P') return 'print';
  if (code === 'Equal' || key === '+' || code === 'NumpadAdd') return 'bigger';
  if (code === 'Minus' || key === '-' || code === 'NumpadSubtract') return 'smaller';
  if (code === 'Digit0' || code === 'Numpad0') return 'normal';
  return null;
}

/* once for each press, however long the keys are held: full screen would come and go, and a page be printed over and over */
const ONCE = /^(seek|close|reopen|clip|reload|reload-hard|print|full)$/;

/** `own` holds the shortcuts the person changed. */
function actionFor(i, own = {}) {
  if (i.type === 'keyUp' && /^(Control|Alt|Meta)$/.test(i.key)) return 'up'; // pressed so fast that the bar has no keyboard yet: it must hear that the keys were let go
  if (i.type !== 'keyDown') return null;
  const c = chordOf(i), w = chordOf(i, true);
  for (const n of ['seek', 'find', 'close', 'reopen', 'clip', 'bigger', 'smaller']) if (own[n] !== undefined && (own[n] === c || own[n] === w)) return i.isAutoRepeat && ONCE.test(n) ? 'none' : n;
  const does = usual(i);
  if (own[does] !== undefined && (does !== 'seek' || c === USUAL.seek)) return null;
  return i.isAutoRepeat && ONCE.test(does) ? 'none' : does;
}

if (typeof module !== 'undefined') module.exports = { actionFor, chordOf, keyFor, takenBy, USUAL }; // the bar loads this file too
