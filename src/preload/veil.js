'use strict';
/* Runs before a site's own code, in every frame. It makes this PC look like many others, gives the site a picture
   reading that is good only here and today, and closes the gaps where ads were. In a page that was opened behind the one
   on screen it also keeps everything from playing until that page is opened. */
const { contextBridge, ipcRenderer, webFrame } = require('electron');

const told = /^(https?|about|blob|data):/.test(location.protocol) ? ipcRenderer.sendSync('veil', location.href) : null;
if (told?.no) { try { contextBridge.executeInMainWorld({ func: unasked, args: [told.no] }); } catch {} }
if (told) { try { contextBridge.executeInMainWorld({ func: prompts, args: [(text, value) => ipcRenderer.sendSync('page:prompt', text, value)] }); } catch {} }
if (told?.seed || told?.mute || told?.agent) { try { contextBridge.executeInMainWorld({ func: veil, args: [told.seed, told.mute, told.agent, told.phone] }); } catch {} }
if (told?.hold) { try { contextBridge.executeInMainWorld({ func: hold, args: [ipcRenderer.invoke('veil:held')] }); } catch {} }
if (told?.phone) { try { contextBridge.executeInMainWorld({ func: loudness, args: [told.loud, (f) => { ipcRenderer.on('phone:loud', (_, k) => f(k)); }] }); } catch {} }
if (told?.fonts) webFrame.insertCSS(told.fonts, { cssOrigin: 'user' });
if (told?.hide) tidyUp();
if (told?.phone) swipes();
/* Windows shows a film as a surface of its own, under the window, and leaves a hole for it: at the phone's round corners it comes out square there, as
   nothing solid lies around them. One that goes through a filter, even one that changes nothing, is drawn with the page. */
if (told?.phone) webFrame.insertCSS('video:not(:fullscreen,:fullscreen *){filter:brightness(1)}', { cssOrigin: 'user' });
if (told?.store) { try { if (!sessionStorage.length) for (const [k, v] of JSON.parse(told.store)) sessionStorage.setItem(k, v); } catch {} } // the page was asleep

/** Runs inside the page. The engine has no prompt() and stops the page's script with a fault; the bar asks instead. */
function prompts(ask) {
  window.prompt = new Proxy(window.prompt, { apply: (t, self, [text = '', value = '']) => ask(String(text), String(value)) });
}

/** Runs inside the page. The engine knows only yes and no, so to a site nobody was asked about yet it says that it was refused, and many
    sites then never ask. Such a site hears that it may ask, as in any browser; `no` is what the person did refuse. */
function unasked(no) {
  const { apply, getOwnPropertyDescriptor: desc, defineProperty } = Reflect, said = new Set(no);
  const asks = { geolocation: 'geolocation', notifications: 'notifications', video_capture: 'camera', audio_capture: 'microphone', clipboard_read: 'clipboard-read', midi: 'midi' }; // the engine's own names
  const change = (o, name, part, f) => { const d = o && desc(o, name); if (d?.[part]) defineProperty(o, name, { ...d, [part]: new Proxy(d[part], { apply: (t, self, args) => f(apply(t, self, args), self) }) }); };
  change(window.PermissionStatus?.prototype, 'state', 'get', (v, self) => (v === 'denied' && asks[self.name] && !said.has(asks[self.name]) ? 'prompt' : v));
  if (!isSecureContext) return;
  change(window.Notification, 'permission', 'get', (v) => (v === 'denied' && !said.has('notifications') ? 'default' : v));
  change(window.Notification, 'requestPermission', 'value', (p) => p?.then?.((v) => { if (v === 'denied') said.add('notifications'); return v; }) ?? p);
}

/** Runs inside the page, so it can use nothing from outside itself. */
function veil(seed, mute, agent, phone) {
  const names = new WeakMap(), dressed = new WeakSet(), { apply, getOwnPropertyDescriptor: desc, defineProperty } = Object.assign({}, { apply: Reflect.apply, getOwnPropertyDescriptor: Object.getOwnPropertyDescriptor, defineProperty: Object.defineProperty });

  function dress(win) {
    if (!win || dressed.has(win)) return;
    dressed.add(win);
    /** Puts `fn(call, self, args)` in place of a method. It answers to the same name and shape as the one it replaces. */
    const wrap = (real, fn) => { const p = new win.Proxy(real, { apply: (t, self, args) => fn(() => apply(t, self, args), self, args) }); names.set(p, real); return p; };
    const method = (on, name, fn) => { const d = on && desc(on, name); if (d?.value) defineProperty(on, name, { ...d, value: wrap(d.value, fn) }); };
    const getter = (on, name, fn) => { const d = on && desc(on, name); if (d?.get) defineProperty(on, name, { ...d, get: wrap(d.get, fn) }); };
    const setter = (on, name, fn) => { const d = on && desc(on, name); if (d?.set) defineProperty(on, name, { ...d, set: wrap(d.set, fn) }); };
    method(win.Function.prototype, 'toString', (call, self, args) => { const real = names.get(self); return real ? apply(names.get(win.Function.prototype.toString), real, args) : call(); });

    if (mute) { // another company's frame
      getter(win.Document.prototype, 'cookie', (call) => { call(); return ''; });
      setter(win.Document.prototype, 'cookie', () => undefined);
      for (const [n, v] of [['set'], ['delete'], ['get', null], ['getAll', []]]) method(win.CookieStore?.prototype, n, () => win.Promise.resolve(v));
    }
    if (agent) { // Google's sign-in, see src/main/agent.js
      getter(win.Navigator.prototype, 'userAgent', (call) => { call(); return agent; });
      getter(win.Navigator.prototype, 'appVersion', (call) => { call(); return agent.replace('Mozilla/', ''); });
    }
    if (!seed) return;

    if (!('globalPrivacyControl' in win.navigator)) defineProperty(win.Navigator.prototype, 'globalPrivacyControl', { get: () => true, enumerable: true, configurable: true });

    /* ---------- the PC ---------- */
    /* Cameras and microphones: a page that may not use them hears only that there are some, as in any browser. Looking for the
       real ones would also start a process of its own for nothing. */
    const may = (name) => win.navigator.permissions.query({ name }).then((s) => s.state === 'granted', () => false);
    method(win.MediaDevices?.prototype, 'enumerateDevices', (call) => win.Promise.all([may('camera'), may('microphone')]).then((l) => (l.includes(true) ? call() : ['audioinput', 'videoinput', 'audiooutput'].map((kind) => {
      const about = { deviceId: '', kind, label: '', groupId: '' }, d = win.Object.create((kind === 'audiooutput' ? win.MediaDeviceInfo : win.InputDeviceInfo).prototype);
      for (const k in about) defineProperty(d, k, { value: about[k], enumerable: true });
      return defineProperty(d, 'toJSON', { value: () => ({ ...about }) });
    }))));
    getter(win.Navigator.prototype, 'hardwareConcurrency', (call) => { call(); return [6, 8, 10, 12, 14, 16, 20, 24][(seed >>> 7) % 8]; }); // another number on each site, so two sites can't compare
    getter(win.Navigator.prototype, 'deviceMemory', (call) => { call(); return 8; });
    const sizes = [[1920, 1080], [2560, 1440], [3840, 2160]];
    const screenOf = () => { const t = win; return t.document.fullscreenElement ? null : phone ? [t.innerWidth, t.innerHeight] : sizes.find(([w, h]) => t.innerWidth <= w && t.innerHeight <= h); };
    const S = win.Screen.prototype;
    getter(S, 'width', (call) => { const v = call(); return screenOf()?.[0] ?? v; });
    getter(S, 'availWidth', (call) => { const v = call(); return screenOf()?.[0] ?? v; });
    getter(S, 'height', (call) => { const v = call(); return screenOf()?.[1] ?? v; });
    getter(S, 'availHeight', (call) => { const v = call(), s = screenOf(); return s ? s[1] - (phone ? 0 : 48) : v; });
    getter(S, 'availLeft', (call) => { const v = call(); return screenOf() ? 0 : v; });
    getter(S, 'availTop', (call) => { const v = call(); return screenOf() ? 0 : v; });
    for (const n of ['screenX', 'screenY', 'screenLeft', 'screenTop']) getter(win, n, (call) => { const v = call(); return screenOf() ? 0 : v; });

    /* the graphics card: its maker is kept, because maps and 3D sites choose by it, and the model becomes a common one */
    const cards = [
      [/nvidia/i, 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002504) Direct3D11 vs_5_0 ps_5_0, D3D11)'],
      [/amd|radeon/i, 'ANGLE (AMD, AMD Radeon RX 580 2048SP (0x00006FDF) Direct3D11 vs_5_0 ps_5_0, D3D11)'],
      [/intel/i, 'ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)'],
    ];
    for (const G of [win.WebGLRenderingContext, win.WebGL2RenderingContext]) method(G?.prototype, 'getParameter', (call, self, args) => { const v = call(); return args[0] === 37446 && typeof v === 'string' ? cards.find(([maker]) => maker.test(v))?.[1] || v : v; });

    /* ---------- the stand-ins for this PC's own fonts (shield.js) are no fonts of the page, and their names are not told ---------- */
    const F = win.FontFaceSet?.prototype, own = (l) => l.filter((f) => f.unicodeRange !== 'U+10FFFD');
    if (F) {
      const { values } = F, all = (set) => { const l = []; const i = apply(values, set, []); for (let x = i.next(); !x.done; x = i.next()) l.push(x.value); return own(l); };
      getter(F, 'size', (call, self) => { call(); return all(self).length; });
      method(F, 'values', (call, self) => all(self).values()); method(F, 'keys', (call, self) => all(self).values()); method(F, win.Symbol.iterator, (call, self) => all(self).values());
      method(F, 'entries', (call, self) => all(self).map((f) => [f, f]).values());
      method(F, 'forEach', (call, self, [f, me]) => { for (const x of all(self)) apply(f, me, [x, x, self]); });
      for (const n of ['check', 'load']) { const real = F[n]; method(F, n, (call, self, args) => (args.length > 1 ? apply(real, self, [args[0], String(args[1]).replaceAll('\u{10FFFD}', '') || ' ']) : call())); }
    }

    /* ---------- pictures: a few points on the edges of shapes change by one step, too little to see ---------- */
    const stir = (d, w) => {
      let x = (seed ^ (d.length * 2654435761)) >>> 0 || 1;
      const next = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x; }, n = d.length / 4;
      if (n < 256) return false;
      let any = false;
      for (let k = 0; k < 48; k++) {
        const r = next(), from = r % n, to = Math.min(n, from + 600);
        for (let i = Math.max(from, 1); i < to; i++) {
          const j = i * 4, a = d[j + 3];
          if (!a || (d[j] === d[j - 4] && d[j + 1] === d[j - 3] && d[j + 2] === d[j - 2] && a === d[j - 1])) continue; // a flat colour stays exact
          if (a === 255) d[j + (r >>> 8) % 3] ^= 1; else d[j + 3] = Math.max(1, a ^ 1);
          any = true;
          break;
        }
      }
      return any;
    };
    const P2 = win.CanvasRenderingContext2D.prototype, O2 = win.OffscreenCanvasRenderingContext2D?.prototype;
    const read = P2.getImageData, draw = P2.drawImage, putData = P2.putImageData, context = win.HTMLCanvasElement.prototype.getContext, make = win.Document.prototype.createElement;
    for (const C of [P2, O2]) method(C, 'getImageData', (call) => { const v = call(); if (v.data instanceof win.Uint8ClampedArray) stir(v.data); return v; });
    /** The same picture with its points stirred, or null when it can't be read; then the site gets what it would have got anyway. */
    const twin = (canvas) => {
      const { width, height } = canvas;
      if (width * height < 256 || width * height > 4e7) return null;
      try {
        const c = apply(make, win.document, ['canvas']);
        c.width = width; c.height = height;
        const g = apply(context, c, ['2d']);
        apply(draw, g, [canvas, 0, 0]);
        const v = apply(read, g, [0, 0, width, height]);
        if (!stir(v.data)) return null;
        apply(putData, g, [v, 0, 0]);
        return c;
      } catch { return null; }
    };
    const H = win.HTMLCanvasElement.prototype;
    for (const n of ['toDataURL', 'toBlob']) { const real = H[n]; method(H, n, (call, self, args) => { const c = self instanceof win.HTMLCanvasElement && twin(self); return c ? apply(real, c, args) : call(); }); }

    /* ---------- sound: only sound worked out in silence is read this way ---------- */
    const heard = new WeakSet();
    const hum = (b) => { if (b && !heard.has(b)) { heard.add(b); for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c), by = 1 + (seed % 9973 + 1) * 1e-9; for (let i = seed % 7; i < d.length; i += 7) d[i] = d[i] * by + (d[i] ? 1.2e-7 * ((seed >>> 3) % 5 - 2) : 0); } } return b; };
    getter(win.OfflineAudioCompletionEvent?.prototype, 'renderedBuffer', (call) => hum(call()));
    method(win.OfflineAudioContext?.prototype, 'startRendering', (call) => { const p = call(); return p?.then ? p.then(hum) : p; });

    /* an empty frame made by the page is a way around all this, so it gets the same */
    const inner = (w) => { try { if (w?.document && w.location.protocol === 'about:') dress(w); } catch {} return w; };
    getter(win.HTMLIFrameElement.prototype, 'contentWindow', (call) => inner(call()));
    getter(win.HTMLIFrameElement.prototype, 'contentDocument', (call) => { const v = call(); if (v) inner(v.defaultView); return v; });
  }
  dress(window);
}

/** Runs inside the page. What wants to play waits, as if it were still loading, and starts when `opened` resolves. After that
    every part of the page is the original again. */
function hold(opened) {
  const { apply, construct, getOwnPropertyDescriptor: desc, defineProperty } = Reflect, M = HTMLMediaElement.prototype, A = window.AudioContext?.prototype, on = EventTarget.prototype.addEventListener;
  const { play, pause } = M, { resume, suspend } = A || {}, back = [];
  const waiting = new Map(); // a video, sound or audio context that wants to play -> the promises the page got for it
  let held = true;
  const change = (o, name, part, traps) => {
    const d = o && desc(o, name);
    if (!d?.[part]) return;
    const now = new Proxy(d[part], traps);
    defineProperty(o, name, { ...d, [part]: now });
    back.push(() => { if (desc(o, name)?.[part] === now) defineProperty(o, name, d); }); // unless the page has put something of its own there
  };
  const later = (x) => new Promise((yes, no) => { waiting.set(x, [...(waiting.get(x) || []), [yes, no]]); });
  const start = (kind) => ({ apply: (f, x, args) => (held && x instanceof kind ? later(x) : apply(f, x, args)) });
  const stop = { apply: (f, x, args) => { const l = waiting.get(x); waiting.delete(x); l?.forEach(([, no]) => no(new DOMException('The play() request was interrupted.', 'AbortError'))); return apply(f, x, args); } };
  change(M, 'play', 'value', start(HTMLMediaElement));
  change(M, 'pause', 'value', stop);
  change(M, 'load', 'value', stop);
  change(M, 'paused', 'get', { apply: (f, x, args) => { const v = apply(f, x, args); return waiting.has(x) ? false : v; } });

  /* autoplay starts without play(), so it is stopped as it starts; the page does not hear of that */
  const caught = (e) => {
    const x = e.target;
    if (!held || !e.isTrusted || !(x instanceof HTMLMediaElement)) return;
    if (e.type === 'pause') { if (waiting.has(x)) e.stopImmediatePropagation(); return; }
    if (!waiting.has(x)) waiting.set(x, []);
    apply(pause, x, []);
  };
  const watch = (x) => { for (const t of ['play', 'pause']) apply(on, x, [t, caught, true]); return x; };
  watch(window);
  change(Element.prototype, 'attachShadow', 'value', { apply: (f, x, args) => watch(apply(f, x, args)) }); // events in there don't come out
  change(M, 'autoplay', 'set', { apply: (f, x, args) => { if (held && x instanceof HTMLMediaElement) watch(x); return apply(f, x, args); } }); // nor from a sound that is not in the page

  if (A) {
    for (const name of ['AudioContext', 'webkitAudioContext']) change(window, name, 'value', { construct: (f, args, as) => { const x = construct(f, args, as); if (held) { waiting.set(x, []); apply(suspend, x, []).catch(() => {}); } return x; } });
    change(A, 'resume', 'value', start(window.AudioContext));
    change(A, 'suspend', 'value', stop);
  }

  opened.then(() => {
    held = false;
    for (const f of back) f();
    for (const [x, l] of waiting) apply(x instanceof HTMLMediaElement ? play : resume, x, []).then(() => l.forEach(([yes]) => yes()), (e) => l.forEach(([, no]) => no(e)));
    waiting.clear();
  }, () => {});
}

/** Runs inside the page. A phone has a volume of its own (src/main/phone.js), and the engine has none for one page alone. So all that sounds in here
    is made `k` times as loud as the site wants it, and the site still reads what it has set itself. */
function loudness(k, changed) {
  const { apply, construct, getOwnPropertyDescriptor: desc, defineProperty } = Reflect, M = HTMLMediaElement.prototype, on = EventTarget.prototype.addEventListener, vol = desc(M, 'volume');
  const wants = new WeakMap(), routed = new WeakSet(), all = new Set(); // what the site has set; those whose sound goes through the site's own mixer, where it is turned down instead
  const change = (o, name, part, traps) => { const d = o && desc(o, name); if (d?.[part]) defineProperty(o, name, { ...d, [part]: new Proxy(d[part], traps) }); };
  const put = (x) => { const v = wants.get(x) * (routed.has(x) ? 1 : k); if (Math.abs(apply(vol.get, x, []) - v) > 1e-6) apply(vol.set, x, [v]); };
  const meet = (x) => { if (!(x instanceof HTMLMediaElement)) return; if (!wants.has(x)) { wants.set(x, apply(vol.get, x, [])); all.add(new WeakRef(x)); } put(x); };
  change(M, 'volume', 'get', { apply: (f, x, args) => { const v = apply(f, x, args); return wants.get(x) ?? v; } });
  change(M, 'volume', 'set', { apply: (f, x, args) => { const v = +args[0]; if (!(x instanceof HTMLMediaElement) || !(v >= 0 && v <= 1)) return apply(f, x, args); meet(x); wants.set(x, v); put(x); } });
  change(M, 'play', 'value', { apply: (f, x, args) => { meet(x); return apply(f, x, args); } });
  change(M, 'autoplay', 'set', { apply: (f, x, args) => { meet(x); return apply(f, x, args); } });
  const watch = (x) => { for (const t of ['loadstart', 'play']) apply(on, x, [t, (e) => meet(e.target), true]); return x; };
  watch(window);
  change(Element.prototype, 'attachShadow', 'value', { apply: (f, x, args) => watch(apply(f, x, args)) }); // events in there don't come out

  /* sound that the site mixes itself */
  const gains = new Map(), A = window.AudioContext;
  if (A) {
    const { connect } = AudioNode.prototype, { createGain } = BaseAudioContext.prototype;
    const last = (c) => { let g = gains.get(c); if (!g) { g = apply(createGain, c, []); g.gain.value = k; apply(connect, g, [c.destination]); gains.set(c, g); } return g; };
    const instead = (args) => (args[0] instanceof AudioDestinationNode && args[0].context instanceof A ? [last(args[0].context), ...args.slice(1)] : args);
    change(AudioNode.prototype, 'connect', 'value', { apply: (f, x, args) => { const to = instead(args), r = apply(f, x, to); return to === args ? r : args[0]; } });
    change(AudioNode.prototype, 'disconnect', 'value', { apply: (f, x, args) => apply(f, x, instead(args)) });
    change(A.prototype, 'close', 'value', { apply: (f, x, args) => { gains.delete(x); return apply(f, x, args); } });
    const mixed = (x) => { meet(x); if (wants.has(x)) { routed.add(x); put(x); } };
    change(A.prototype, 'createMediaElementSource', 'value', { apply: (f, x, args) => { const r = apply(f, x, args); mixed(args[0]); return r; } });
    change(window, 'MediaElementAudioSourceNode', 'value', { construct: (f, args, as) => { const r = construct(f, args, as); mixed(args[1]?.mediaElement); return r; } });
  }
  changed((to) => {
    k = to;
    for (const x of document.querySelectorAll('video,audio')) meet(x);
    for (const w of all) { const x = w.deref(); if (x) put(x); else all.delete(w); }
    for (const g of gains.values()) g.gain.value = k;
  });
}

/** Asks for the styles that hide what is left of ads: once for the site, then for names that turn up later. */
function tidyUp() {
  const known = new Set();
  let first = true, waiting = false;
  const look = async (roots, alone = []) => {
    const classes = [], ids = [], hrefs = [], add = (list, kind, v) => { if (v && !known.has(kind + v)) { known.add(kind + v); list.push(v); } };
    for (const all of [alone, ...[...roots].map((r) => [r, ...r.querySelectorAll('[id],[class],a[href]')])]) {
      for (const el of all) { if (el.id) add(ids, '#', String(el.id)); for (const c of el.classList || []) add(classes, '.', c); if (el.localName === 'a') add(hrefs, '>', el.href); }
    }
    if (!first && !classes.length && !ids.length && !hrefs.length) return;
    const seen = { classes, ids, hrefs, first };
    first = false;
    try { const css = await ipcRenderer.invoke('veil:hide', location.href, seen); if (css) webFrame.insertCSS(css, { cssOrigin: 'user' }); } catch {}
  };
  look([]);
  addEventListener('DOMContentLoaded', () => {
    look([document]);
    let fresh = new Set(), changed = new Set();
    new MutationObserver((list) => {
      for (const m of list) { if (m.type === 'attributes') changed.add(m.target); else for (const n of m.addedNodes) if (n.nodeType === 1) fresh.add(n); }
      if (waiting || !(fresh.size + changed.size)) return;
      waiting = true;
      setTimeout(() => requestIdleCallback(() => { waiting = false; const now = fresh.size > 400 ? [document] : fresh, same = changed; fresh = new Set(); changed = new Set(); look(now, same); }, { timeout: 1000 }), 250);
    }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'id'] });
  });
}

/* On a phone a finger pushes rows such as stories to the side, and many of them have no other way. In a page's phone version the mouse does so too: it
   holds the row and pushes. Up and down stays with the wheel, and a picture pulled up or down can still be taken to the bar. */
function swipes() {
  const row = (e) => /auto|scroll/.test(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 1, strip = (e) => /hidden|clip/.test(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 40 && e.clientWidth > 120;
  const own = (e) => /^(input|textarea|select|canvas|embed|object)$/.test(e.localName) || e.isContentEditable || e.draggable === true && !/^(a|img)$/.test(e.localName) || e.role === 'slider';
  let g = null, after = 0, rolling = 0;
  /** What the pointer holds that goes sideways: a row that scrolls, or pictures that the site moves itself when it is told of a finger. */
  const held = (l) => { for (const e of l) { if (own(e)) return null; if (e === document.body || e === document.documentElement) break; if (row(e)) return { row: e }; } return l.slice(0, 3).some((e) => /^(img|video)$/.test(e.localName) || e.querySelector?.(':scope > img')) && l.slice(0, 10).some(strip) ? { finger: l[0] } : null; };
  const touch = (type, e) => {
    const t = new Touch({ identifier: 1, target: g.finger, clientX: e.clientX, clientY: g.y, screenX: e.screenX, screenY: g.y, pageX: e.clientX + scrollX, pageY: g.y + scrollY, force: 1 }), on = type === 'touchend' ? [] : [t];
    g.finger.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, composed: true, touches: on, targetTouches: on, changedTouches: [t] }));
  };
  const free = (l, was) => { for (const [k, v] of Object.entries(was)) l.style.setProperty(k, v); };
  const begin = (e) => {
    g.on = true; getSelection()?.removeAllRanges();
    if (g.finger) return touch('touchstart', { clientX: g.x, screenX: e.screenX });
    const { style } = g.row, css = { 'scroll-snap-type': 'none', 'scroll-behavior': 'auto', 'user-select': 'none' };
    g.snap = getComputedStyle(g.row).scrollSnapType; g.was = Object.fromEntries(Object.keys(css).map((k) => [k, style.getPropertyValue(k)]));
    free(g.row, css); g.from = g.row.scrollLeft; g.x = e.clientX;
  };
  /** Let go: the row rolls on as it was thrown, and rests where the site wants it to. */
  const end = (e) => {
    const { row: l, was, way, on } = g, last = way.at(-1), first = way.find(([t]) => t > last?.[0] - 90) || last;
    if (!on) return void (g = null);
    after = performance.now();
    if (g.finger) { touch('touchend', e); return void (g = null); }
    const v = last && performance.now() - last[0] < 60 && last[0] > first[0] ? (first[1] - last[1]) / (last[0] - first[0]) : 0, a = l.scrollLeft, snap = /^(x|both|inline)/.test(g.snap);
    let to = a + v * 300;
    if (snap) {
      const box = l.getBoundingClientRect(), pad = parseFloat(getComputedStyle(l).scrollPaddingLeft) || 0, stops = [...l.querySelectorAll(':scope > *, :scope > * > *')].slice(0, 400).flatMap((c) => { const [y, x = y] = getComputedStyle(c).scrollSnapAlign.split(' '), r = c.getBoundingClientRect(); return x === 'start' ? [a + r.left - box.left - pad] : x === 'center' ? [a + r.left - box.left - (box.width - r.width) / 2] : x === 'end' ? [a + r.right - box.right] : []; });
      if (stops.length) to = stops.reduce((m, x) => (Math.abs(x - to) < Math.abs(m - to) ? x : m));
    }
    g = null;
    const t0 = performance.now(), ms = Math.abs(to - a) < 2 ? 0 : 420, turn = ++rolling;
    const step = () => { const k = ms ? Math.min(1, (performance.now() - t0) / ms) : 1; l.scrollLeft = a + (to - a) * (1 - (1 - k) ** 3); if (k < 1 && turn === rolling) requestAnimationFrame(step); else free(l, was); };
    step();
  };
  addEventListener('mousedown', (e) => { if (g?.on) end(e); g = null; after = 0; if (!e.isTrusted || e.button || e.ctrlKey || e.shiftKey || e.altKey) return; rolling++; const what = held(e.composedPath().filter((n) => n instanceof Element)); if (what) g = { ...what, x: e.clientX, y: e.clientY, way: [], e }; }, true);
  addEventListener('mousemove', (e) => {
    if (!g || !e.isTrusted) return;
    if (!(e.buttons & 1)) return end(e);
    if (!g.on) {
      const dx = Math.abs(e.clientX - g.x), dy = Math.abs(e.clientY - g.y);
      if (g.e.defaultPrevented && g.row) return void (g = null); // the site moves it by itself
      if (Math.max(dx, dy) < 4) return;
      if (dy > dx) return void (g = null);
      begin(e);
    }
    g.way.push([performance.now(), e.clientX]); if (g.way.length > 12) g.way.shift();
    if (g.finger) touch('touchmove', e); else g.row.scrollLeft = g.from + g.x - e.clientX;
  }, true);
  addEventListener('mouseup', (e) => { if (g && e.isTrusted) end(e); }, true);
  /* a link or a picture in the row isn't lifted, unless it goes up or down */
  addEventListener('dragstart', (e) => { if (!g || !e.isTrusted) return; if (g.on || Math.abs(e.clientX - g.x) >= Math.abs(e.clientY - g.y)) { e.preventDefault(); e.stopImmediatePropagation(); } else g = null; }, true);
  addEventListener('click', (e) => { if (!e.isTrusted || performance.now() - after > 300) return; after = 0; e.preventDefault(); e.stopImmediatePropagation(); }, true); // it was no click on what lies there
}
