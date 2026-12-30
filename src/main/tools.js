'use strict';
const fs = require('fs');
const { clipboard, nativeTheme } = require('electron');
const { hostOf } = require('./address');
const { shoot } = require('./shot');

const READABILITY = fs.readFileSync(require.resolve('@mozilla/readability/Readability.js'), 'utf8');
const AROUND = 240; // how much of the page around the pointer is looked at while a colour is picked
const PDF = 'chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/'; // the engine's own viewer
const WORLD = 1207; // the reading view runs apart from the page's own scripts

/** The tools that act on a page: colours, reading view, text size and night mode. */
class Tools {
  constructor(B) {
    this.B = B;
    B.on('page-arrived', (id) => { const at = B.find(id), wait = at?.p.jump; if (!wait) return; delete at.p.jump; setTimeout(() => this.scroll(id, wait), 700); });
    B.on('page-moved', (id) => { const run = B.live.get(id); if (run.reading && placeOf(run.wc.getURL()) !== run.reading) this.read(run); }); // the site shows something else now
    this.night(B.S.night);
  }

  run(id) { return this.B.live.get(id ?? this.B.page()?.id); }

  scroll(id, y) { this.run(id)?.wc.executeJavaScript(`window.scrollTo({top:${Number(y) || 0},behavior:'smooth'})`).catch(() => {}); }

  /* colours */
  async palette() {
    const img = await shoot(this.run()?.wc).catch(() => null);
    return !img || img.isEmpty() ? [] : colours(img, 6);
  }

  /** The piece of page `id` around a place on it, with every dot as the screen shows it, for the circle that goes along while a colour is picked. */
  async near(id, x, y) {
    const run = this.run(id);
    if (!run) return null;
    /* it starts and ends on a whole dot at every usual size of the screen (125%, 150%), or its dots would be blended with their neighbours */
    const { width, height } = run.view.getBounds(), cut = (v, all) => { const a = Math.max(0, Math.min(Math.floor(v / 4) * 4 - AROUND / 2, Math.floor((all - AROUND) / 4) * 4)); return [a, v < a + AROUND ? Math.min(AROUND, all - a) : all - a]; };
    const [l, w] = cut(x, width), [t, h] = cut(y, height), img = await shoot(run.wc, { x: l, y: t, width: w, height: h }).catch(() => null);
    if (!img || img.isEmpty()) return null;
    const { width: pw, height: ph } = img.getSize(), px = img.toBitmap();
    return px.length === pw * ph * 4 ? { x: l, y: t, w, h, pw, ph, px } : null;
  }

  /** Keeps a colour that was picked, and copies it. */
  pick(c) {
    if (!/^#[0-9a-f]{6}$/.test(c)) return;
    const { S } = this.B;
    S.picked = [...S.picked.filter((v) => v !== c), c].slice(-14);
    clipboard.writeText(c);
    this.B.changed();
  }

  /* reading view: the article is laid over the page, so closing it leaves the page as it was */
  async read(run = this.run()) {
    if (!run) return false;
    if (Date.now() - run.turned < 3000) return true; // a second click before the first one is done
    run.turned = Date.now();
    const code = run.reading ? `(${unread})()` : `${READABILITY};(${reader})()`;
    const ok = await run.wc.executeJavaScriptInIsolatedWorld(WORLD, [{ code }]).catch(() => false);
    run.turned = 0;
    if (ok) { run.reading = run.reading ? false : placeOf(run.wc.getURL()); this.B.changed(); this.tinted(); }
    return ok;
  }

  /** A PDF has a size of its own, set in its viewer. True when page `id` shows one. */
  pdf(step, id) {
    const { wc } = this.run(id) || {}, viewer = wc && !wc.isDestroyed() && wc.mainFrame.framesInSubtree.find((f) => f.url.startsWith(PDF));
    viewer?.executeJavaScript(`{ const v = document.querySelector('pdf-viewer').viewport_; ${step ? `v.zoom${step > 0 ? 'In' : 'Out'}()` : 'v.setZoom(1)'}; }`).catch(() => {});
    return !!viewer;
  }
  /** Finding took the keys that scroll away from the reading view of page `wc`; it gets them back. */
  hold(wc) { if ([...this.B.live.values()].find((r) => r.wc === wc)?.reading) wc.executeJavaScriptInIsolatedWorld(WORLD, [{ code: "document.getElementById('hummingbird-reader')?.focus({ preventScroll: true })" }]).catch(() => {}); }

  /** Text size of the page in front, or of page `id`: a step larger or smaller, 0 for the usual. The new size in percent. */
  zoom(step, id = this.B.page()?.id) {
    const { B } = this, at = B.find(id), run = B.live.get(id);
    if (!at || !run || this.pdf(step, id)) return 0;
    const host = hostOf(at.p.url), { zoom } = B.S, { secret } = at.r, base = secret ? B.S.text / 100 : B.zoomOf('');
    const z = step === 0 ? base : Math.max(0.5, Math.min(3, Math.round(((secret ? run.text : zoom[host] || base) + step) * 10) / 10));
    if (secret) { run.text = z; run.size(); } // not kept
    else {
      if (z === base) delete zoom[host]; else zoom[host] = z;
      for (const [i, r] of B.live) if (hostOf(B.find(i)?.p.url) === host) { r.text = z; r.size(); }
    }
    B.changed();
    return Math.round(z * 100);
  }

  /* night: sites with their own dark look use it, the rest are darkened by the engine. One that is dark already is left alone (`dark`, from look() in src/preload/page.js). */
  night(on, source = on ? 'dark' : 'light') {
    this.B.S.night = on;
    this.nightAt = Date.now();
    if (nativeTheme.themeSource !== source) nativeTheme.themeSource = source;
    for (const [id, r] of this.B.live) { this.darken(r, on); if (!this.B.onScreen(id)) r.tone = r.edge = undefined; } // a page out of sight had its colour by the other light
    for (const rest of this.B.naps.kept.values()) rest.tone = undefined;
    for (const W of [...this.B.windows.values(), ...this.B.phones.all.values()]) W.paint();
    this.B.changed();
    this.tinted();
  }

  /** A page has another colour now, so the strip above it takes that at once. */
  tinted() { for (const ms of [60, 300, 900] /* a long page takes a while */) setTimeout(() => { for (const W of this.B.windows.values()) if (W.visible) for (const id of W.shown) W.look(id); }, ms); }

  /** The page says whether it is dark by itself, and a new one has not said it yet. */
  dark(run, is) { if (!!run.dark === is) return; run.dark = is; if (this.B.S.night) { this.darken(run); this.tinted(); } }

  async darken(run, on = this.B.S.night) {
    const { wc, view } = run, bug = wc.debugger;
    view.setBackgroundColor(on ? '#141414' : '#ffffff');
    try {
      if (run.sessions) return void await Promise.all([undefined, ...run.sessions].map((s) => bug.sendCommand('Emulation.setAutoDarkModeOverride', on ? { enabled: !!s || !run.dark } : {}, s))); // a phone, which goes on being told what it is
      if (!on) { if (bug.isAttached()) bug.detach(); return; }
      if (!run.frames) { run.frames = true; bug.on('message', (e, what, d) => { if (what === 'Target.attachedToTarget') dim(d.sessionId).catch(() => {}); }); }
      if (!bug.isAttached()) bug.attach();
      await dim();
    } catch {}
    /* a frame of another site inside the page, such as its comments, is a page of its own to the engine and has to be told as well */
    async function dim(session) {
      await Promise.all([bug.sendCommand('Emulation.setAutoDarkModeOverride', { enabled: !!session || !run.dark }, session), bug.sendCommand('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true, filter: [{ type: 'iframe' }] }, session)]);
    }
  }
}

/* Runs in the page, in a world of its own. */
function reader() {
  const art = new Readability(document.cloneNode(true), { charThreshold: 300 }).parse(); // eslint-disable-line no-undef
  if (!art || !art.content || art.length < 300) return false;
  const doc = new DOMParser().parseFromString(art.content, 'text/html');
  for (const el of doc.querySelectorAll('script,style,iframe,form,object,embed,link')) el.remove();
  for (const el of doc.querySelectorAll('*')) for (const a of [...el.attributes]) if (/^on|^style$|^class$/i.test(a.name)) el.removeAttribute(a.name);
  /* Readability leaves out a heading that repeats the title, but only knows Latin letters */
  const same = (s) => String(s).replace(/\s+/g, ' ').trim().toLowerCase(), first = doc.querySelector('h1,h2');
  if (first && same(first.textContent) === same(art.title || document.title)) first.remove();
  const host = document.createElement('div');
  host.id = 'hummingbird-reader';
  host.tabIndex = -1; // so the keys that scroll work in it at once
  const root = host.attachShadow({ mode: 'closed' }), css = new CSSStyleSheet();
  css.replaceSync(`:host{all:initial;position:fixed;inset:0;z-index:2147483647;overflow:auto;outline:none;background:#ffffff;color:#1c1d22;color-scheme:light;--link:#1f4fd8}
    @media(prefers-color-scheme:dark){:host{background:#141414;color:#ececf2;color-scheme:dark;--link:#9db7ff}}
    main{max-width:38em;margin:auto;padding:72px 24px 160px;font:19px/1.65 Georgia,'Times New Roman',serif;overflow-wrap:anywhere}
    h1{font-size:38px;line-height:1.15;margin:0 0 .5em}h2,h3{line-height:1.25;margin:1.5em 0 .4em}p{margin:0 0 1em}a{color:var(--link)}
    img,video{max-width:100%;height:auto;border-radius:6px}pre{overflow:auto}figure{margin:1.5em 0}figcaption,.by{font-size:16px;opacity:.75}table{border-collapse:collapse}td,th{border:1px solid;padding:6px 10px}`);
  root.adoptedStyleSheets = [css];
  const page = document.createElement('main'), h = document.createElement('h1');
  const many = (r) => (art.textContent.match(r) || []).length;
  page.dir = many(/[\u0590-\u08ff]/g) > many(/[a-z]/gi) ? 'rtl' : art.dir || 'auto'; // many Arabic sites say it only in their styles, and a title may begin with an English name
  h.textContent = art.title || document.title;
  page.append(h);
  if (art.byline) { const by = document.createElement('p'); by.className = 'by'; by.textContent = art.byline; page.append(by); }
  page.append(...doc.body.childNodes);
  root.append(page);
  root.addEventListener('click', (e) => { // a link to a place further down
    const a = e.target.closest('a[href]'), [to, name] = a ? a.href.split('#') : [];
    if (!name || to !== location.href.split('#')[0]) return;
    let id = name;
    try { id = decodeURIComponent(name); } catch {}
    e.preventDefault();
    [...page.querySelectorAll('[id],[name]')].find((n) => n.id === id || n.getAttribute('name') === id)?.scrollIntoView();
  });
  document.documentElement.append(host);
  document.documentElement.style.setProperty('overflow', 'hidden', 'important'); // one scrollbar, not two
  if (document.body && !document.body.inert) { document.body.inert = true; host.dataset.held = ''; } // the page under it is not searched, and Tab doesn't go there
  host.focus({ preventScroll: true });
  dispatchEvent(new Event('scroll')); // the circle shows how far it is read, from the start
  return true;
}

/* Runs there too: the page as it was. */
function unread() {
  const host = document.getElementById('hummingbird-reader');
  if (host && 'held' in host.dataset) document.body.inert = false;
  host?.remove();
  document.documentElement.style.removeProperty('overflow');
  dispatchEvent(new Event('scroll'));
  return true;
}

/** A page's address without what comes after ? and #, as sites tidy those up while they are read. */
const placeOf = (url) => url.split(/[?#]/)[0];

/** The colours a picture is made of, the ones that stand out first. They are its own dots, not blends of neighbours, so a plain colour comes out with the very code it has;
    only where no shade is common, as in a photo, it is what the shades are together. */
function colours(img, most) {
  const { width, height } = img.getSize(), b = img.toBitmap(), seen = new Map(), W = Math.min(width, 240), H = Math.min(height, 160);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (Math.floor((y + 0.5) * height / H) * width + Math.floor((x + 0.5) * width / W)) * 4, c = [b[i + 2], b[i + 1], b[i]], k = c.map((v) => v >> 5).join();
    const o = seen.get(k) || { n: 0, sum: [0, 0, 0], own: new Map() }, v = c[0] * 65536 + c[1] * 256 + c[2];
    o.n++; c.forEach((q, j) => { o.sum[j] += q; }); o.own.set(v, (o.own.get(v) || 0) + 1);
    seen.set(k, o);
  }
  const usual = ({ n, sum, own }) => { const [v, m] = [...own].reduce((a, q) => (q[1] > a[1] ? q : a)); return m > n * 0.2 ? { c: [v >> 16, v >> 8 & 255, v & 255], f: 1 } : { c: sum.map((q) => q / n), f: 0.4 }; }; // the soft edges of letters are many shades too, and come after what was really chosen
  const all = [...seen.values()].filter((o) => o.n > W * H / 1000).map((o) => { const { c, f } = usual(o); return { c, w: f * Math.sqrt(o.n) * (1 + (Math.max(...c) - Math.min(...c)) / 60) }; }).sort((x, y) => y.w - x.w);
  const out = [];
  for (const { c } of all) if (out.length < most && out.every((o) => Math.hypot(...o.map((v, j) => v - c[j])) > 42)) out.push(c);
  return out.map(toHex);
}

const toHex = (c) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

module.exports = { Tools, colours, ARTICLE: READABILITY };
