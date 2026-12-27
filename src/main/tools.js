'use strict';
const fs = require('fs');
const { clipboard, nativeTheme } = require('electron');
const { hostOf } = require('./address');

const READABILITY = fs.readFileSync(require.resolve('@mozilla/readability/Readability.js'), 'utf8');
const AROUND = 240; // how much of the page around the pointer is looked at while a colour is picked
const WORLD = 1207; // the reading view runs apart from the page's own scripts

/** The tools that act on a page: colours, reading view, text size and night mode. */
class Tools {
  constructor(B) {
    this.B = B;
    B.on('page-arrived', (id) => { const at = B.find(id), wait = at?.p.jump; if (!wait) return; delete at.p.jump; setTimeout(() => this.scroll(id, wait), 700); });
    this.night(B.S.night);
  }

  run(id) { return this.B.live.get(id ?? this.B.page()?.id); }

  scroll(id, y) { this.run(id)?.wc.executeJavaScript(`window.scrollTo({top:${Number(y) || 0},behavior:'smooth'})`).catch(() => {}); }

  /* colours */
  async palette() {
    const img = await this.run()?.wc.capturePage().catch(() => null);
    return !img || img.isEmpty() ? [] : colours(img, 6);
  }

  /** The piece of page `id` around a place on it, with every dot as the screen shows it, for the circle that goes along while a colour is picked. */
  async near(id, x, y) {
    const run = this.run(id);
    if (!run) return null;
    /* it starts and ends on a whole dot at every usual size of the screen (125%, 150%), or its dots would be blended with their neighbours */
    const { width, height } = run.view.getBounds(), cut = (v, all) => { const a = Math.max(0, Math.min(Math.floor(v / 4) * 4 - AROUND / 2, Math.floor((all - AROUND) / 4) * 4)); return [a, v < a + AROUND ? Math.min(AROUND, all - a) : all - a]; };
    const [l, w] = cut(x, width), [t, h] = cut(y, height), img = await run.wc.capturePage({ x: l, y: t, width: w, height: h }).catch(() => null);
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
  async read() {
    const run = this.run();
    if (!run) return false;
    const night = this.B.S.night, code = run.reading
      ? "document.getElementById('hummingbird-reader')?.remove(); document.documentElement.style.removeProperty('overflow'); true"
      : `${READABILITY};(${reader})(${night})`;
    const ok = await run.wc.executeJavaScriptInIsolatedWorld(WORLD, [{ code }]).catch(() => false);
    if (ok) { run.reading = !run.reading; this.B.changed(); this.tinted(); }
    return ok;
  }

  /** Text size of the page in front, or of page `id`: a step larger or smaller, 0 for the usual. The new size in percent. */
  zoom(step, id = this.B.page()?.id) {
    const { B } = this, at = B.find(id), run = B.live.get(id);
    if (!at || !run) return 0;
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

  /* night: sites with their own dark look use it, the rest are darkened by the engine */
  night(on, source = on ? 'dark' : 'light') {
    this.B.S.night = on;
    this.nightAt = Date.now();
    if (nativeTheme.themeSource !== source) nativeTheme.themeSource = source;
    for (const r of this.B.live.values()) this.darken(r, on);
    for (const W of this.B.windows.values()) W.paint();
    this.B.changed();
    this.tinted();
  }

  /** A page has another colour now, so the strip above it takes that at once. */
  tinted() { for (const ms of [60, 300]) setTimeout(() => { for (const W of this.B.windows.values()) if (W.visible) for (const id of W.shown) W.look(id); }, ms); }

  async darken(run, on = this.B.S.night) {
    const { wc, view } = run, bug = wc.debugger;
    view.setBackgroundColor(on ? '#141414' : '#ffffff');
    try {
      if (on) { if (!bug.isAttached()) bug.attach(); await bug.sendCommand('Emulation.setAutoDarkModeOverride', { enabled: true }); } else if (bug.isAttached()) bug.detach();
    } catch {}
  }
}

/* Runs in the page, in a world of its own. */
function reader(night) {
  const art = new Readability(document.cloneNode(true), { charThreshold: 300 }).parse(); // eslint-disable-line no-undef
  if (!art || !art.content || art.length < 300) return false;
  const doc = new DOMParser().parseFromString(art.content, 'text/html');
  for (const el of doc.querySelectorAll('script,style,iframe,form,object,embed,link')) el.remove();
  for (const el of doc.querySelectorAll('*')) for (const a of [...el.attributes]) if (/^on|^style$|^class$/i.test(a.name)) el.removeAttribute(a.name);
  const host = document.createElement('div');
  host.id = 'hummingbird-reader';
  const root = host.attachShadow({ mode: 'closed' }), css = new CSSStyleSheet();
  const [bg, ink, link] = night ? ['#141414', '#ececf2', '#9db7ff'] : ['#ffffff', '#1c1d22', '#1f4fd8'];
  css.replaceSync(`:host{all:initial;position:fixed;inset:0;z-index:2147483647;overflow:auto;background:${bg};color:${ink};color-scheme:${night ? 'dark' : 'light'}}
    main{max-width:38em;margin:auto;padding:72px 24px 160px;font:19px/1.65 Georgia,'Times New Roman',serif;overflow-wrap:anywhere}
    h1{font-size:38px;line-height:1.15;margin:0 0 .5em}h2,h3{line-height:1.25;margin:1.5em 0 .4em}p{margin:0 0 1em}a{color:${link}}
    img,video{max-width:100%;height:auto;border-radius:6px}pre{overflow:auto}figure{margin:1.5em 0}figcaption,.by{font-size:16px;opacity:.75}table{border-collapse:collapse}td,th{border:1px solid;padding:6px 10px}`);
  root.adoptedStyleSheets = [css];
  const page = document.createElement('main'), h = document.createElement('h1');
  page.dir = art.dir || 'auto';
  h.textContent = art.title || document.title;
  page.append(h);
  if (art.byline) { const by = document.createElement('p'); by.className = 'by'; by.textContent = art.byline; page.append(by); }
  page.append(...doc.body.childNodes);
  root.append(page);
  document.documentElement.append(host);
  document.documentElement.style.setProperty('overflow', 'hidden', 'important'); // one scrollbar, not two
  return true;
}

/** The colours a picture is made of, the ones that stand out first. */
function colours(img, most) {
  const b = img.resize({ width: 72, height: 48, quality: 'good' }).toBitmap(), seen = new Map();
  for (let i = 0; i < b.length; i += 4) {
    const c = [b[i + 2], b[i + 1], b[i]], k = c.map((v) => v >> 5).join();
    const o = seen.get(k) || { n: 0, sum: [0, 0, 0] };
    o.n++; c.forEach((v, j) => { o.sum[j] += v; });
    seen.set(k, o);
  }
  const all = [...seen.values()].map(({ n, sum }) => { const c = sum.map((v) => v / n); return { c, w: Math.sqrt(n) * (1 + (Math.max(...c) - Math.min(...c)) / 60) }; }).sort((x, y) => y.w - x.w);
  const out = [];
  for (const { c } of all) if (out.length < most && out.every((o) => Math.hypot(...o.map((v, j) => v - c[j])) > 42)) out.push(c);
  return out.map(toHex);
}

const toHex = (c) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

module.exports = { Tools, colours, ARTICLE: READABILITY };
