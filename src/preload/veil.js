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
if (told?.fonts) webFrame.insertCSS(told.fonts, { cssOrigin: 'user' });
if (told?.hide) tidyUp();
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
