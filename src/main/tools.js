'use strict';
const fs = require('fs');
const path = require('path');
const { app, clipboard, nativeImage, nativeTheme } = require('electron');
const { hostOf } = require('./address');
const { freeName } = require('./rules');

const READABILITY = fs.readFileSync(require.resolve('@mozilla/readability/Readability.js'), 'utf8');
const WORLD = 1207; // the reading view runs apart from the page's own scripts

/** The tools that act on a page: clips, colours, reading view, text size and night mode. */
class Tools {
  constructor(B) {
    this.B = B;
    this.dir = path.join(app.getPath('userData'), 'clips');
    fs.mkdirSync(this.dir, { recursive: true });
    B.on('page-arrived', (id) => { const at = B.find(id), wait = at?.p.jump; if (!wait) return; delete at.p.jump; setTimeout(() => this.scroll(id, wait), 700); });
    this.night(B.S.night);
  }

  run(id) { return this.B.live.get(id ?? this.B.page()?.id); }

  /* clips: `rect` is in the page's own view */
  async clip(id, rect) {
    const run = this.run(id), at = this.B.find(id);
    if (!run || !at) return false;
    const img = await run.wc.capturePage(round(rect));
    if (img.isEmpty()) return false;
    const { S } = this.B, name = `${Date.now()}`, zoom = run.wc.getZoomFactor();
    const top = await run.wc.executeJavaScript('window.scrollY').catch(() => 0);
    fs.writeFileSync(this.file(name), img.toPNG());
    S.clips.push({ id: name, url: at.p.url, title: at.p.title, y: Math.max(0, Math.round(Number(top) + rect.y / zoom - 80)), thumb: jpeg(img, 320) });
    while (S.clips.length > 24) this.dropClip(S.clips[0].id);
    this.B.changed();
    return true;
  }

  file(id) { return path.join(this.dir, `${String(id).replace(/\D/g, '')}.png`); }
  async clipPicture(src) { // a picture on a page, from its right-click menu
    const p = this.B.page(), run = this.run();
    if (!run) return false;
    const box = await run.wc.executeJavaScript(`(()=>{const i=[...document.images].find((i)=>i.currentSrc===${JSON.stringify(src)}&&i.getBoundingClientRect().bottom>0);if(!i)return null;const r=i.getBoundingClientRect(),z=${run.wc.getZoomFactor()};const x=Math.max(0,r.left),y=Math.max(0,r.top);return{x:x*z,y:y*z,width:(Math.min(innerWidth,r.right)-x)*z,height:(Math.min(innerHeight,r.bottom)-y)*z}})()`).catch(() => null);
    return box && box.width > 4 && box.height > 4 ? this.clip(p.id, box) : false;
  }

  openClip(id) {
    const c = this.B.S.clips.find((x) => x.id === id);
    if (!c) return;
    const open = this.B.room().pages.find((p) => p.url === c.url);
    if (open && this.B.live.has(open.id)) { this.B.show(open.id); this.scroll(open.id, c.y); return; }
    const p = open || this.B.add(c.url, this.B.room(), { title: c.title });
    p.jump = c.y;
    this.B.show(p.id);
  }

  copyClip(id) { const img = nativeImage.createFromPath(this.file(id)); if (!img.isEmpty()) clipboard.writeImage(img); return !img.isEmpty(); }
  saveClip(id) { const to = freeName(this.B.folder(), 'Clip.png'); fs.copyFileSync(this.file(id), to); return to; }
  dropClip(id) { const { S } = this.B; S.clips = S.clips.filter((c) => c.id !== id); fs.rm(this.file(id), { force: true }, () => {}); this.B.changed(); }

  scroll(id, y) { this.run(id)?.wc.executeJavaScript(`window.scrollTo({top:${Number(y) || 0},behavior:'smooth'})`).catch(() => {}); }

  /* colours */
  async palette() {
    const img = await this.run()?.wc.capturePage().catch(() => null);
    if (!img || img.isEmpty()) return [];
    const b = img.resize({ width: 72, height: 48, quality: 'good' }).toBitmap(), seen = new Map();
    for (let i = 0; i < b.length; i += 4) {
      const c = [b[i + 2], b[i + 1], b[i]], k = c.map((v) => v >> 5).join();
      const o = seen.get(k) || { n: 0, sum: [0, 0, 0] };
      o.n++; c.forEach((v, j) => { o.sum[j] += v; });
      seen.set(k, o);
    }
    const all = [...seen.values()].map(({ n, sum }) => { const c = sum.map((v) => v / n); return { c, w: Math.sqrt(n) * (1 + (Math.max(...c) - Math.min(...c)) / 60) }; }).sort((x, y) => y.w - x.w);
    const out = [];
    for (const { c } of all) if (out.length < 6 && out.every((o) => Math.hypot(...o.map((v, j) => v - c[j])) > 42)) out.push(c);
    return out.map(toHex);
  }

  async pick(id, x, y) {
    const img = await this.run(id)?.wc.capturePage({ x: Math.floor(x), y: Math.floor(y), width: 1, height: 1 }).catch(() => null);
    if (!img || img.isEmpty()) return null;
    const b = img.toBitmap(), c = toHex([b[2], b[1], b[0]]), { S } = this.B;
    S.picked = [...S.picked.filter((v) => v !== c), c].slice(-14);
    clipboard.writeText(c);
    this.B.changed();
    return c;
  }

  /* reading view: the article is laid over the page, so closing it leaves the page as it was */
  async read() {
    const run = this.run();
    if (!run) return false;
    const night = this.B.S.night, code = run.reading
      ? "document.getElementById('hummingbird-reader')?.remove(); document.documentElement.style.removeProperty('overflow'); true"
      : `${READABILITY};(${reader})(${night})`;
    const ok = await run.wc.executeJavaScriptInIsolatedWorld(WORLD, [{ code }]).catch(() => false);
    if (ok) { run.reading = !run.reading; this.B.changed(); }
    return ok;
  }

  zoom(step) {
    const run = this.run(), host = hostOf(this.B.page()?.url);
    if (!run) return;
    if (this.B.room().secret) { run.wc.setZoomFactor(step === 0 ? this.B.zoomOf() : Math.max(0.5, Math.min(3, Math.round((run.wc.getZoomFactor() + step) * 10) / 10))); return this.B.changed(); } // not kept
    const { zoom } = this.B.S, base = this.B.zoomOf(), z = step === 0 ? base : Math.max(0.5, Math.min(3, Math.round(((zoom[host] || base) + step) * 10) / 10));
    if (z === base) delete zoom[host]; else zoom[host] = z;
    for (const [id, r] of this.B.live) if (hostOf(this.B.find(id)?.p.url) === host) r.wc.setZoomFactor(z);
    this.B.changed();
  }

  /* night: sites with their own dark look use it, the rest are darkened by the engine */
  night(on, source = on ? 'dark' : 'light') {
    this.B.S.night = on;
    this.nightAt = Date.now();
    if (nativeTheme.themeSource !== source) nativeTheme.themeSource = source;
    for (const r of this.B.live.values()) this.darken(r, on);
    this.B.window.paint();
    this.B.changed();
  }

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

const toHex = (c) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
const jpeg = (img, width) => `data:image/jpeg;base64,${img.resize({ width: Math.min(width, img.getSize().width) }).toJPEG(76).toString('base64')}`;
const round = (r) => ({ x: Math.max(0, Math.round(r.x)), y: Math.max(0, Math.round(r.y)), width: Math.max(1, Math.round(r.width)), height: Math.max(1, Math.round(r.height)) });

module.exports = { Tools };
