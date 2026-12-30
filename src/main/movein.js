'use strict';
/* Moving in from another browser: its bookmark folders become rooms and its history joins ours. It only ever adds, and can be taken back. */
const fs = require('fs');
const path = require('path');
const { app, nativeImage, shell } = require('electron');
const others = require('./others');
const { hostOf, tidy } = require('./address');
const { picture } = require('./icons');

const DAY = 864e5;
const ROOMS = 8; // more than this many folders, and the least used ones share a room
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
    this.found = []; this.did = []; // what each move brought, the newest last
    if (fresh) B.S.welcome = true;
    fs.rm(this.room, { recursive: true, force: true }, () => {}); // left behind if the PC went off in the middle
  }

  /** Whether to greet someone new. Not once anything was opened here. */
  get greet() { const { S, past } = this.B; return !!S.welcome && !past.list.length && !S.rooms.some((r) => r.pages.length); }
  met() { delete this.B.S.welcome; this.B.save(); }

  async find() {
    this.found = (await others.find(this.pc)).slice(0, 8);
    return Promise.all(this.found.map(async (o, i) => ({ id: `from${i}`, name: o.name, who: o.who, none: o.none || '', face: await this.face(o) })));
  }

  /** Its logo: the picture made for the Start menu, the icon of its program, or the one it keeps with the profile. */
  async face({ exe, logo, at, kind }) {
    const read = async (file) => { const b = await fs.promises.readFile(file).catch(() => null); return b && picture(b); }, src = logo && await read(logo);
    if (src) return src;
    if (exe && await fs.promises.access(exe, fs.constants.R_OK).then(() => true, () => false)) { // Windows gives a blank page for one it can't open
      const img = await app.getFileIcon(exe, { size: 'large' }).catch(() => nativeImage.createEmpty()); if (!img.isEmpty()) return img.toDataURL();
    }
    return (kind === 'chrome' && await read(path.join(at, 'Google Profile.ico'))) || ''; // every browser built on Chromium calls it that
  }

  /** Which of the browsers found a program or a shortcut to one belongs to, or null when it is none. */
  which(file) {
    let exe = String(file), args = '';
    if (/\.lnk$/i.test(exe)) try { ({ target: exe, args = '' } = shell.readShortcutLink(exe)); } catch { return null; }
    const same = (o) => o.exe && o.exe.toLowerCase() === exe.toLowerCase(), name = this.found.find(same)?.name || others.nameOf(exe), who = args.match(/--profile-directory=(?:"([^"]+)"|([^\s"]+))/), dir = who?.[1] || who?.[2];
    if (!name) return null;
    const mine = this.found.filter((o) => o.name === name), o = mine.find((x) => path.basename(x.at) === dir) || mine[0];
    return { name, id: o ? `from${this.found.indexOf(o)}` : '' };
  }

  /** The rooms everything goes into: one for each folder, and one for all that is left. Links in no folder are Home's, while that is empty. */
  plan({ loose, folders, past }) {
    const { S } = this.B, home = S.rooms.find((r) => !r.secret), here = new Set(home?.sites.map((x) => tidy(x.url))), used = new Set(past.map((x) => hostOf(x.url)));
    const rest = home && !here.size ? [] : loose.filter((x) => !here.has(tidy(x.url))), out = home && !here.size && loose.length ? [{ name: home.name, links: loose }] : [];
    if (folders.length > ROOMS + 1) { // the ones whose sites were visited most stand by themselves
      const worth = (f) => (this.known(f.name) ? 1e4 : 0) + f.links.filter((x) => used.has(hostOf(x.url))).length + Math.min(f.links.length, 9) / 10;
      const top = new Set(folders.map((f) => [worth(f), f]).sort((a, b) => b[0] - a[0]).slice(0, ROOMS).map(([, f]) => f));
      out.push(...folders.filter((f) => top.has(f))); rest.push(...folders.filter((f) => !top.has(f)).flatMap((f) => f.links));
    } else out.push(...folders);
    if (rest.length) { const seen = new Set(); out.push({ name: 'Bookmarks', links: rest.filter((x) => !seen.has(tidy(x.url)) && seen.add(tidy(x.url))) }); }
    const taken = new Set(S.rooms.map((r) => r.color));
    let c = 0;
    return out.map((f) => { if (this.known(f.name)) return f; while (taken.has(COLORS[c % 9]) && c < 9) c++; return { ...f, icon: iconFor(f.name), color: COLORS[c++ % 9] }; });
  }

  known(name) { const n = name.slice(0, 24).trim().toLowerCase(); return this.B.S.rooms.find((r) => !r.secret && r.name.toLowerCase() === n); }
  /** No older than this browser is told to remember. */
  recent(list) { const { history: days } = this.B.S; return days < 0 ? list : list.filter((x) => x.t > Date.now() - days * DAY); }

  /** Everything one of them has. */
  async take(id) {
    const from = this.found[+String(id).slice(4)], { B } = this;
    if (!from) return null;
    if (from.none) return { rooms: [], sites: 0, pages: 0, none: from.none };
    const h = await others.read(from, this.room), did = { rooms: [], sites: [], pages: new Map(), hosts: new Set(), on: true }, out = [];
    for (const f of this.plan(h)) {
      let r = this.known(f.name);
      const have = new Set(r?.sites.map((x) => tidy(x.url))), add = f.links.filter((x) => !have.has(tidy(x.url))).map((x) => ({ url: x.url, name: x.name, icon: B.S.hosts[hostOf(x.url)] || '' }));
      if (!add.length) continue;
      if (!r) { r = B.addRoom(f); did.rooms.push(r.id); }
      r.sites.push(...add); did.sites.push([r.id, new Set(add.map((x) => x.url))]);
      if (!out.includes(r.id)) out.push(r.id); // two long names can end up the same
    }
    for (const x of B.past.bring(this.recent(h.past))) did.pages.set(x.url, x.t);
    B.changed();
    const sites = did.sites.reduce((n, [, l]) => n + l.size, 0), pages = did.pages.size;
    if (sites || pages) this.did.push(did);
    this.dress(from, did).catch(() => {});
    return { rooms: out, sites, pages, held: h.held, none: !h.held && !h.loose.length && !h.folders.length && !h.past.length ? 'empty' : '' };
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

  /** Everything the newest move brought goes again. What was here before, or came since, stays. */
  undo() {
    const { B } = this, { S } = B, did = this.did.pop();
    if (!did) return;
    did.on = false;
    for (const [id, urls] of did.sites) { const r = S.rooms.find((x) => x.id === id); if (r) r.sites = r.sites.filter((x) => !urls.has(x.url)); }
    for (const id of did.rooms) { const r = S.rooms.find((x) => x.id === id); if (r && !r.pages.length && !r.sites.length) B.deleteRoom(id); }
    this.settings.lose((x) => did.pages.get(x.url) === x.t);
    const used = new Set([...B.past.list, ...S.pins, ...B.inFolders(), ...S.rooms.flatMap((r) => [...r.sites, ...r.pages]), ...S.words].map((x) => hostOf(x.url)));
    for (const h of did.hosts) if (!used.has(h)) delete S.hosts[h];
    this.icons.tidy();
    B.changed();
  }

  /** It is over: what came stays, and can no longer be taken back in one go. */
  rest() { this.did = []; }

  get does() { return { moveFind: () => this.find(), moveWhich: (file) => this.which(file), moveTake: (id) => this.take(id), moveUndo: () => this.undo(), moveMet: () => this.met(), moveRest: () => this.rest() }; }
}

module.exports = { MoveIn, iconFor };
