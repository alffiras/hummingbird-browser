'use strict';
/* Report a bug or idea. A right-click on what is wrong knows which part it is and takes a picture of it, so sending it takes no words.
   Whatever may be personal in that picture (names, sites, notes, clips) is blurred until the person says otherwise, and a web page or its
   address goes along only when it is ticked. A clip that is being drawn on can be sent too, just as it looks, from a line right under it. Loaded by app.js on first need; it fills the bar's panel, or that line. */
{
/* what is personal in the bar's own windows, and in the trees of Notes */
const OWN = '#pop header b,[data-clipimg],.dl .kd.pic,.dl .nm>span,.tile .th,.tile>span,.pg,.li,[data-url],[data-enter] span[dir],#puck>i:not(.mark),#ttl>*,#look .th,#look .nm,#goin,#findin,.pc,#st .yes .wd,#st .words .wd,#st .rfs,#st .path b,#st [data-row="Save to"] small,#st .bub,#st .lns span,#st #about b,#st #about bdi';
const OWN_NOTES = '.sheet textarea,.card,.mini,#often,#side,#facets,#shelf,#drop,#q,#open>*';
const EDGE = 14, BLOCK = 11, PAPER = '#8b94a1'; // room around it; how coarse the blur is; what stands behind the glass

const load = async (src) => { const i = new Image(); i.src = src; await i.decode(); return i; };
const seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' ? r : null; };

window.Report = class {
  constructor(D) { this.D = D; this.text = ''; this.at = 0; }

  begin(t) { this.t = t; this.pic = this.plain = this.page = this.wrong = ''; this.bare = this.off = this.pasted = this.url = this.veiled = false; }

  /** Takes the picture of what `t` was found in: { boxes, tree, x, y }. Two of them: with everything personal blurred, and as it is. */
  async take(t) {
    this.begin(t);
    const r = t.boxes.map(seen).filter(Boolean);
    if (!r.length) return;
    const x = Math.max(0, Math.min(...r.map((o) => o.left)) - EDGE), y = Math.max(0, Math.min(...r.map((o) => o.top)) - EDGE), w = Math.min(innerWidth, Math.max(...r.map((o) => o.right)) + EDGE) - x, h = Math.min(innerHeight, Math.max(...r.map((o) => o.bottom)) + EDGE) - y;
    /* measured right before the picture, and cut to what can be seen of each */
    const veils = [...document.querySelectorAll(OWN), ...(t.tree ? t.tree.querySelectorAll(OWN_NOTES) : [])].map((e) => { const o = seen(e), c = o && e.closest('#panel,#pop,#track,.leaf,#all,#col')?.getBoundingClientRect(); if (!o) return null; const l = Math.max(o.left, c?.left ?? 0, x), u = Math.max(o.top, c?.top ?? 0, y), R = Math.min(o.right, c?.right ?? 1e5, x + w), B = Math.min(o.bottom, c?.bottom ?? 1e5, y + h); return R > l && B > u ? [l - x, u - y, R - l, B - u] : null; }).filter(Boolean);
    const src = await this.D.ask('shotBar', { x, y, w, h }).catch(() => '');
    if (!src) return;
    const i = await load(src), k = i.naturalWidth / Math.round(w), c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = i.naturalWidth; c.height = i.naturalHeight;
    g.fillStyle = PAPER; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0);
    const mark = () => { for (const [q, col] of [[5, '#161616'], [2.500, '#ffffff']]) { g.beginPath(); g.arc((t.x - x) * k, (t.y - y) * k, 15 * k, 0, 7); g.lineWidth = q * k; g.strokeStyle = col; g.stroke(); } };
    const clean = g.getImageData(0, 0, c.width, c.height);
    mark(); this.plain = c.toDataURL('image/png');
    g.putImageData(clean, 0, 0);
    for (const [l, u, W, H] of veils) {
      const s = document.createElement('canvas'), z = [l * k, u * k, W * k, H * k];
      s.width = Math.max(1, Math.round(W / BLOCK)); s.height = Math.max(1, Math.round(H / BLOCK));
      const q = s.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(c, ...z, 0, 0, s.width, s.height);
      g.drawImage(s, 0, 0, s.width, s.height, ...z);
    }
    mark(); this.pic = c.toDataURL('image/png'); this.veiled = veils.length > 0;
  }

  /** What would be sent of the picture now. */
  get picture() { return this.t.shot ? this.t.shot() : this.off ? '' : this.page || (this.bare ? this.plain : this.pic) || ''; }

  async open(box) {
    this.box = box; box.replaceChildren();
    this.about ??= await this.D.ask('reportWith');
    if (!box.isConnected) return;
    box.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) this.press(b.dataset.do); });
    box.addEventListener('input', (e) => { if (e.target.matches('textarea')) { this.text = e.target.value; this.at = Date.now(); this.can(); this.t.fit?.(); } else this.from = e.target.value; });
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && !e.shiftKey && (e.ctrlKey || e.target.matches(this.t.shot ? 'input,textarea' : 'input'))) { e.preventDefault(); this.send(); } });
    box.addEventListener('paste', (e) => { if (this.t.shot) return; const f = [...e.clipboardData.files].find((x) => /^image\//.test(x.type)); if (f) { e.preventDefault(); this.paste(f); } });
    this.from ??= this.D.S.reporter || '';
    this.draw();
    box.querySelector('textarea').focus({ preventScroll: true });
  }

  draw() {
    const { esc, ic } = this.D, { t } = this, on = this.box.querySelector('textarea') === document.activeElement, pic = this.picture;
    const tick = (what, v, label, more = '') => `<button class="tick" role="checkbox" data-do="${what}" aria-checked="${v}"><i>${ic('tick')}</i><span>${label}${more ? `<small dir="ltr" title="${esc(more)}">${esc(more)}</small>` : ''}</span></button>`;
    const name = '<input type="text" dir="auto" maxlength="80" placeholder="Your name, if you like" aria-label="Your name, if you like" autocomplete="off" spellcheck="false">', end = `<p class="along">Goes along: ${esc(this.with)}.</p><p class="no" role="status">${esc(this.wrong)}</p>`;
    this.box.innerHTML = t.shot ? `<div class="rep under"><div><button class="bk" data-do="tools" aria-label="Back to the tools" title="Back to the tools (Esc)">${ic('back')}</button><textarea dir="auto" rows="1" maxlength="5000" aria-label="What do you think?"></textarea><button class="b hot" data-do="send">Send</button></div>${name}${end}</div>` : `<div class="rep">
      ${pic ? `<figure><img src="${pic}" alt="The picture that goes along"><button class="x" data-do="off" aria-label="Leave the picture out" title="Leave the picture out">${this.D.X}</button></figure>` : ''}
      ${pic && !this.page && this.veiled ? `<button class="ln_" data-do="bare">${this.bare ? 'Blur names and sites again' : 'Names and sites are blurred. Show them'}</button>` : ''}
      <textarea dir="auto" maxlength="5000" aria-label="What is wrong, or what would you like?"></textarea>
      ${t.id && !this.pasted ? tick('page', !!this.page, 'Add a picture of the page') : !pic && this.pic ? tick('on', false, 'Add the picture') : ''}
      ${t.url ? tick('url', this.url, 'Add its address', t.url) : ''}
      ${name}
      ${end}
      <div class="btns"><button class="b hot" data-do="send">Send</button></div></div>`;
    const w = this.box.querySelector('textarea'); w.value = this.text; w.placeholder = t.shot ? 'What do you think?' : pic ? 'A bug, an idea, what you think. Or leave it empty' : 'What is wrong, or what would you like?';
    this.box.querySelector('input').value = this.from;
    this.box.querySelector('.no').hidden = !this.wrong;
    if (on) w.focus({ preventScroll: true });
    this.can();
    if (t.shot) return t.fit();
    this.D.fit();
    if (parseFloat(getComputedStyle(this.box).getPropertyValue('--mh')) < 560) { this.box.firstChild.classList.add('tight'); this.D.fit(); } // a circle in the middle of a side leaves half the screen
    if (this.wrong) this.box.parentElement.scrollTop = 1e5;
  }
  get how() { return `${this.about}, bar at the ${this.D.S.dock.e}`; }
  get with() { return `${this.t.shot ? 'the clip as it is above' : this.t.part}, ${this.how}`; }
  /** A picture says enough without a word. */
  get empty() { return !this.t.shot && !this.picture && !this.url && !this.text.trim(); }
  can() { const b = this.box.querySelector('[data-do=send]'); b.textContent = this.going ? 'Sending' : 'Send'; b.disabled = !!this.going || this.empty; }

  async press(what) {
    if (this.going) return;
    if (what === 'send') return this.send();
    if (what === 'tools') return this.t.back();
    this.wrong = '';
    if (what === 'bare') this.bare = !this.bare;
    else if (what === 'off') { if (this.page) { this.page = ''; this.pasted = false; } else this.off = true; }
    else if (what === 'on') this.off = false;
    else if (what === 'url') this.url = !this.url;
    else if (what === 'page') { const { t } = this; if (this.page) this.page = ''; else { const p = await this.D.ask('shotPage', t.id).catch(() => ''); if (this.t !== t || !this.box.isConnected) return; this.page = p; if (!p) this.wrong = 'That page can’t be pictured now'; } }
    this.draw();
    this.box.querySelector(`[data-do=${what}]`)?.focus({ preventScroll: true });
  }

  /** A picture from anywhere, such as a clip, takes the place of the one that is there. */
  async paste(f) {
    const { t } = this, u = await new Promise((done) => { const r = new FileReader(); r.onload = () => done(r.result); r.onerror = () => done(''); r.readAsDataURL(f); }), i = u && await load(u).catch(() => null);
    if (!i || this.t !== t || !this.box.isConnected || this.going) return;
    const k = Math.min(1, 2400 / i.naturalWidth), c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(i.naturalWidth * k)), height: Math.max(1, Math.round(i.naturalHeight * k)) });
    c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
    this.page = c.toDataURL('image/png'); this.pasted = true; this.off = false; this.draw();
  }

  async send() {
    if (this.going || this.empty) return;
    const { t } = this;
    this.going = true; this.wrong = ''; this.box.querySelector('.no').hidden = true; this.can();
    const is = await this.D.ask('sendReport', { part: t.part, text: this.text, from: this.from, about: this.how, page: this.url ? t.url : '', picture: this.picture }).catch(() => 'off');
    this.going = false;
    if (is === 'sent' || is === 'kept') { this.text = ''; if (this.t === t) this.pic = this.plain = this.page = ''; return this.D.done(this.t === t, is === 'kept'); }
    this.wrong = is === 'refused' ? 'This could not be taken. Try it without the picture' : 'It could not be sent. Are you online?';
    if (this.box.isConnected) this.draw(); else this.D.say(this.wrong);
  }
  /** Something half written is kept for an hour. */
  get draft() { return !!this.going || (!!this.text.trim() && Date.now() - this.at < 36e5); }
};
}
