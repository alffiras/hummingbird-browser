'use strict';
/* What is new, offered after an update by a button beside the circle (src/ui/tell.js). A change people can see gets a line here, with the version it came in, or last had something new to show:
   NEWS is walked through one by one, each with a small scene of its own (src/ui/news/scenes.js, by its id), MORE is the list
   at the end. A version with nothing here only says that it was updated. {seek} and {clip} become the person's own shortcuts. */
const { app } = require('electron');
const { newer } = require('./version');
const { keyFor } = require('./keys');

const NEWS = [
  { id: 'pages', in: '1.11.0-test.5', name: 'Pages', title: 'Switch pages with one click', text: 'Point at a page in the strip to see it first, and click to go there. Pull it out, and it has a window of its own.' },
  { id: 'notes', in: '1.11.0-test.5', name: 'Notes', title: 'Notes that tag themselves', text: 'Right-click a picture or a page to keep it. It is tagged by what is in it, and a tag, a colour or a word finds it again.' },
  { id: 'clips', in: '1.11.0-test.5', name: 'Clips', title: 'Clip it, mark it, paste it', text: '{clip} draws a box. Arrows, shapes, text and blur are right under the clip, and once pasted it clears itself away.' },
  { id: 'search', in: '1.11.0-test.5', name: 'Search', title: 'Search and switch from any app', text: 'Press {seek} wherever you are, and type. Or keep it down and press the letter again to go through your open pages.' },
  { id: 'move', in: '1.11.0-test.2', name: 'Moving in', title: 'Bring your old browser along', text: 'Drop it on the circle. Its bookmarks become rooms, and its history comes too. Start it in Settings, This PC.' },
  { id: 'close', in: '1.11.0-test.1', name: 'Closing', title: 'Shake the circle, and all is closed', text: 'Each white dot is an open page. A shake closes them in every room, with nothing left running.' },
];
const MORE = [
  { in: '1.11.0-test.7', icon: 'pages', text: 'Drag a page from the top bar to the left or right side for two side by side, or outside the window for a new one' },
  { in: '1.11.0-test.6', icon: 'save', text: 'Site icons are sharp and keep their own shape' },
  { in: '1.11.0-test.6', icon: 'tools', text: 'A saved site dragged to the pinned ones moves there' },
  { in: '1.11.0-test.6', icon: 'colour', text: 'Picking a colour shows it in a circle first, enlarged, with its code' },
  { in: '1.11.0-test.6', icon: 'reload', text: 'A button beside the circle says when an update is ready, and then what is new in it' },
  { in: '1.11.0-test.6', icon: 'note', text: 'Notes beside the bar has a search, and its cards open under the pointer' },
  { in: '1.11.0-test.5', icon: 'pages', text: 'Rooms you bring along go into the bar by themselves' },
  { in: '1.11.0-test.5', icon: 'neww', text: 'Windows Snap works: drag a window to an edge, or press the Windows key with an arrow' },
  { in: '1.11.0-test.5', icon: 'pages', text: 'Two pages side by side are shown whole, also in a narrow window' },
  { in: '1.11.0-test.5', icon: 'save', text: 'Right-click a page at the top to save it to any of your rooms' },
  { in: '1.11.0-test.5', icon: 'read', text: 'Settings, Memory names every part of the browser that Task Manager lists' },
  { in: '1.11.0-test.5', icon: 'note', text: 'Right-click a picture, a link or a site to add it to Notes' },
  { in: '1.11.0-test.3', icon: 'neww', text: 'Right-click a page to open it in a window of its own, or to duplicate it' },
  { in: '1.11.0-test.3', icon: 'sound', text: 'A small speaker shows which page you are hearing' },
  { in: '1.11.0-test.1', icon: 'pages', text: 'A page opened behind the others stays silent until you go to it' },
  { in: '1.11.0-test.1', icon: 'tools', text: 'Two clicks on the circle open the bar with names' },
  { in: '1.11.0-test.3', icon: 'down', text: 'Each room can save its downloads in a folder you choose' },
  { in: '1.11.0-test.5', icon: 'tools', text: 'The settings have more room, with everything in line' },
  { in: '1.11.0-test.1', icon: 'shut', text: 'The cross closes a window with its pages. Minimise keeps them' },
];
const MOST = 7; // scenes in one go, for someone who skipped a few versions

class News {
  /** `was` is the version that ran here last, empty on a new PC: someone new has seen nothing yet, so nothing is new. */
  constructor(B, was, now = app.getVersion()) {
    Object.assign(this, { B, now });
    /* the first time this exists, a test version shows everything since the last one for everyone */
    this.from = B.S.told || (was ? was.replace(/-test\.\d+$/, '-test.0') : now);
    this.waiting = this.since(this.from).length > 0;
    if (!this.waiting) this.told();
  }

  since(v, list = [...NEWS, ...MORE]) { return list.filter((x) => newer(x.in, v) && !newer(x.in, this.now)); }

  /** What to show: all that came since the last time, or, when asked for from the settings, all of the newest version that has any. */
  get(again) {
    const had = [...NEWS, ...MORE].filter((x) => !newer(x.in, this.now)), last = had.reduce((a, x) => (newer(x.in, a) ? x.in : a), '0.0.0').split('.').slice(0, 2).join('.'), key = (n) => keyFor(n, this.B.S.keys).replace(/ /g, ' + ');
    const from = again ? `${last}.0-test.0` : this.from, words = (t) => t.replace(/\{(\w+)\}/g, (_, n) => key(n) || (n === 'seek' ? 'The search button' : 'The Clip icon'));
    const items = this.since(from, NEWS).slice(0, MOST).map((x) => ({ ...x, text: x.id === 'search' && !key('seek') ? 'Give it a shortcut in Settings, Keys. It works in every app.' : words(x.text) }));
    return { version: again ? last : this.now.replace(/-test\.\d+$/, '').replace(/\.0$/, ''), items, more: this.since(from, MORE).map((x) => ({ ...x, text: words(x.text) })), keys: { seek: keyFor('seek', this.B.S.keys), clip: keyFor('clip', this.B.S.keys) } };
  }

  told() { this.waiting = false; if (this.B.S.told !== this.now) { this.B.S.told = this.now; this.B.save(); } }
  /** The newest version that has something to tell. */
  static get last() { return [...NEWS, ...MORE].reduce((a, x) => (newer(x.in, a) ? x.in : a), '0.0.0'); }
  get does() { return { news: (again) => this.get(!!again), newsTold: () => { this.told(); this.B.changed(); } }; }
}

module.exports = { News };
