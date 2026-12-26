'use strict';
/* Moving in from another browser: its bookmark folders become rooms and its history joins ours. It only ever adds, and can be taken back. */
const fs = require('fs');
const path = require('path');
const { app, nativeImage } = require('electron');
const others = require('./others');
const { hostOf, tidy } = require('./address');
const { picture } = require('./icons');

const DAY = 864e5;
const ROOMS = 8; // picked beforehand; more is theirs to choose
const COLORS = ['#2f6bff', '#2f9e6b', '#ec5fa0', '#f7c62f', '#8e6bf2', '#1fa4c4', '#e5484d', '#a5754b', '#ff8a3d'];
/* a folder's name says which icon its room gets */
const ICONS = [['work', /\b(work|jobs?|office|clients?|business|career)\b/], ['cap', /\b(uni\w*|school|college|stud(y|ies)|course\w*|class\w*|lectures?|learn\w*|thesis)\b/], ['ruler', /\b(archi\w*|plans?|drafting|cad)\b/], ['tower', /\b(buildings?|construction|real estate|houses?)\b/], ['cube', /\b(3d|models?|render\w*|rhino|blender)\b/],
  ['paint', /\b(art\w*|design\w*|graphics?|inspiration|illustrat\w*|fonts?|ui|ux)\b/], ['music', /\b(music|songs?|audio|podcasts?|radio)\b/], ['film', /\b(films?|movies?|videos?|tv|series|shows?|anime|watch|youtube|stream\w*)\b/], ['game', /\b(gam(es?|ing)|steam|mods?)\b/], ['cart', /\b(shop\w*|store|buy|wish ?list|deals)\b/], ['gift', /\b(gifts?|presents?)\b/],
  ['plane', /\b(travel\w*|trips?|holidays?|vacation|flights?|hotels?)\b/], ['map', /\b(places|maps?|cities)\b/], ['camera', /\b(photo\w*|cameras?|pictures?|images?)\b/], ['code', /\b(cod(e|ing)|dev\w*|programming|github|web|tools?|software|apps?)\b/], ['food', /\b(food|recipes?|cook\w*|kitchen|restaurants?)\b/], ['cup', /\b(coffee|cafes?)\b/], ['chat', /\b(social|chat|forums?|friends|communit\w*)\b/], ['people', /\b(family|people|team|kids)\b/],
  ['money', /\b(money|bank\w*|financ\w*|invest\w*|crypto|tax\w*|bills?)\b/], ['news', /\b(news|articles?|magazines?|blogs?)\b/], ['book', /\b(read\w*|books?|docs?|research|papers?|library|reference|wiki)\b/], ['flask', /\b(science|physics|chemistry|biology|lab)\b/], ['gym', /\b(gym|fitness|workouts?)\b/], ['ball', /\b(sports?|football|soccer|basketball)\b/], ['car', /\b(cars?|autos?|vehicles?)\b/],
  ['health', /\b(health|medical|doctors?)\b/], ['mail', /\b(e?mail|inbox)\b/], ['bulb', /\b(ideas?|projects?|diy)\b/], ['cloud', /\b(cloud|drive|hosting)\b/], ['paw', /\b(pets?|cats?|dogs?|animals?)\b/], ['leaf', /\b(garden\w*|plants?|nature)\b/], ['heart', /\b(fav\w*|loved?|personal|me|mine|private)\b/], ['home', /\bhome\b/]];
const iconFor = (name) => ICONS.find(([, r]) => r.test(name.toLowerCase()))?.[0] || 'star';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

class MoveIn {
  /** `fresh` when nothing was ever saved here: then the browser offers this by itself, once. */
  constructor(B, { icons, settings, fresh }) {
    Object.assign(this, { B, icons, settings });
    this.pc = app.isPackaged ? '' : process.env.HUMMINGBIRD_PC; // the tests bring a made-up PC
    this.room = path.join(app.getPath('userData'), 'moving'); // copies are read here and gone a moment later
    this.found = []; this.held = new Map(); this.last = null;
    if (fresh) B.S.welcome = true;
    fs.rm(this.room, { recursive: true, force: true }, () => {}); // left behind if the PC went off in the middle
  }

  /** Whether to greet someone new. Not once anything was opened here. */
  get greet() { const { S, past } = this.B; return !!S.welcome && !past.list.length && !S.rooms.some((r) => r.pages.length); }
  met() { delete this.B.S.welcome; this.B.save(); }

  async find() {
    this.found = (await others.find(this.pc)).slice(0, 6);
    return Promise.all(this.found.map(async (o, i) => ({ id: `from${i}`, name: o.name, who: o.who, marks: await others.marks(o), face: await this.face(o) })));
  }

  async face({ exe, logo }) {
    if (logo) { const b = await fs.promises.readFile(logo).catch(() => null), src = b && picture(b); if (src) return src; }
    if (exe) { const img = await app.getFileIcon(exe, { size: 'large' }).catch(() => nativeImage.createEmpty()); if (!img.isEmpty()) return img.toDataURL(); }
    return '';
  }

  /** What could come along from one of them. */
  async look(id) {
    const o = this.found[+String(id).slice(4)], { B } = this;
    if (!o) return null;
    if (!this.held.get(id) || this.held.get(id).held) this.held.set(id, await others.read(o, this.room));
    const h = this.held.get(id), home = B.S.rooms.find((r) => !r.secret), used = new Set(h.past.map((x) => hostOf(x.url)));
    h.list = [...(h.loose.length ? [{ name: home && !home.sites.length ? home.name : 'Bookmarks', links: h.loose }] : []), ...h.folders];
    /* the ones whose sites were visited most stand ready */
    const worth = h.list.map((f, i) => [f.links.filter((x) => used.has(hostOf(x.url))).length + Math.min(f.links.length, 9) / 10 + (f.links === h.loose ? 1e4 : 0), i]).sort((a, b) => b[0] - a[0]).slice(0, ROOMS).map(([, i]) => i);
    const taken = new Set(B.S.rooms.map((r) => r.color));
    let c = 0;
    h.looks = h.list.map((f) => { const r = this.known(f.name); if (r) return { icon: r.icon, color: r.color, clear: r.clear }; while (taken.has(COLORS[c % 9]) && c < 9) c++; return { icon: iconFor(f.name), color: COLORS[c++ % 9], clear: false }; });
    return { folders: h.list.map((f, i) => ({ i, name: f.name, n: f.links.length, on: worth.includes(i), ...h.looks[i] })), pages: B.past.lacks(this.recent(h.past)).length, never: B.S.history === 0, held: h.held };
  }

  known(name) { const n = name.slice(0, 24).trim().toLowerCase(); return this.B.S.rooms.find((r) => !r.secret && r.name.toLowerCase() === n); }
  /** No older than this browser is told to remember. */
  recent(list) { const { history: days } = this.B.S; return days < 0 ? list : list.filter((x) => x.t > Date.now() - days * DAY); }

  async take(id, picks, past) {
    const h = this.held.get(id), { B } = this;
    if (!h?.list || !Array.isArray(picks)) return null;
    const did = this.last = { rooms: [], sites: [], pages: new Map(), hosts: new Set(), on: true }, out = [];
    for (const i of new Set(picks)) {
      const f = h.list[i];
      if (!f) continue;
      let r = this.known(f.name);
      if (!r) { r = B.addRoom({ name: f.name, ...h.looks[i] }); did.rooms.push(r.id); }
      const have = new Set(r.sites.map((x) => tidy(x.url))), add = f.links.filter((x) => !have.has(tidy(x.url))).map((x) => ({ url: x.url, name: x.name, icon: B.S.hosts[hostOf(x.url)] || '' }));
      r.sites.push(...add); did.sites.push([r.id, new Set(add.map((x) => x.url))]);
      const twin = out.find((x) => x.id === r.id); // two long names can end up the same
      if (twin) twin.n += add.length; else out.push({ id: r.id, name: r.name, icon: r.icon, color: r.color, clear: r.clear, n: add.length });
    }
    if (past) for (const x of B.past.bring(this.recent(h.past))) did.pages.set(x.url, x.t);
    B.changed();
    this.dress(this.found[+id.slice(4)], did).catch(() => {});
    return { rooms: out, sites: did.sites.reduce((n, [, s]) => n + s.size, 0), pages: did.pages.size };
  }

  /** The sites' pictures come from the other browser too, so no site hears of it. The first ones of each room go first. */
  async dress(from, did) {
    const { S } = this.B, lists = did.sites.map(([, s]) => [...s]), urls = [];
    for (let i = 0; urls.length < 250 && lists.some((l) => l.length > i); i++) for (const l of lists) if (l[i] && !S.hosts[hostOf(l[i])]) urls.push(l[i]);
    const got = await others.faces(from, urls.slice(0, 250), this.room);
    for (const [host, { data, size }] of got) {
      const href = picture(data);
      if (!did.on) return;
      if (!href || S.hosts[host]) continue;
      did.hosts.add(host);
      await this.icons.fromPage(host, [{ href, size }]);
      await wait(40); // the bar draws each one; this leaves it time to move
    }
  }

  /** Everything the last move brought goes again. What was here before, or came since, stays. */
  undo() {
    const { B, last: did } = this, { S } = B;
    if (!did) return;
    this.last = null; did.on = false;
    for (const [id, urls] of did.sites) { const r = S.rooms.find((x) => x.id === id); if (r) r.sites = r.sites.filter((x) => !urls.has(x.url)); }
    for (const id of did.rooms) { const r = S.rooms.find((x) => x.id === id); if (r && !r.pages.length && !r.sites.length) B.deleteRoom(id); }
    this.settings.lose((x) => did.pages.get(x.url) === x.t);
    const used = new Set([...B.past.list, ...S.pins, ...S.rooms.flatMap((r) => [...r.sites, ...r.pages]), ...S.words].map((x) => hostOf(x.url)));
    for (const h of did.hosts) if (!used.has(h)) delete S.hosts[h];
    this.icons.tidy();
    B.changed();
  }

  /** The window closed: nothing that was read stays in memory. */
  rest() { this.held.clear(); this.last = null; }

  get does() { return { moveFind: () => this.find(), moveLook: (id) => this.look(id), moveTake: (id, picks, past) => this.take(String(id), picks, !!past), moveUndo: () => this.undo(), moveMet: () => this.met(), moveRest: () => this.rest() }; }
}

module.exports = { MoveIn, iconFor };
