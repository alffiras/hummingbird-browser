'use strict';
/* What is new. After a version with something in NEWS the screen (src/ui/news/news.js) opens by itself once; after one with only something in FIXES
   one page opens instead, with its number and what was fixed (src/ui/news/fixed.js), and after one with only something in MORE a button beside the circle offers it (src/ui/tell.js). A change people can see gets a line here, with the version it came in:
   NEWS   the big ones. `title` and `text` stand under its film in the intro (src/ui/news/scenes.js, by its id), `lines` are its card in the guide after it.
   HABITS what no longer works as it did: before, now. Only what someone would try in vain.
   MORE   cards without a film.
   FIXES  what was wrong and no longer is, each in one short sentence. They are said as they are: no intro, no "what's new".
          `fresh`: small new things that came with them. They stand on that page as well, and in the guide each has its card in MORE.
   A line is [what one does or sees, what comes of it]. Nothing is said twice in the guide. {seek}, {clip}, {reopen} become the person's own shortcuts,
   {hold} and {last} the keys of {seek} that stay down and the one pressed again. What names a shortcut the person took away is left out, or `bare` stands there;
   `one` is for a {seek} of a single key. `act` is a button on the card (openNews in src/ui/app.js). */
const { app } = require('electron');
const { newer } = require('./version');
const { keyFor } = require('./keys');

const V = '1.11.0-test.9';
const NEWS = [
  { id: 'circle', in: V, name: 'Circle', title: 'Click the circle once, or twice', text: 'One click opens the bar, and another closes it. A double click opens the wide bar, with your rooms, sites and tools.', lines: [
    ['Double click again', 'Back to the narrow one'],
    ['A line that fills up around the circle', 'Something is downloading. A tick means that the file is there'],
  ] },
  { id: 'pages', in: V, name: 'Pages', title: 'Your open pages moved to the top', text: 'They are no longer in the bar. Point at one to see it, click to go there, and close it with its small x.', lines: [
    ['The picture of a page', 'The link icon on it copies the link'],
    ['Drag a page left or right', 'Change the order'],
    ['Right-click a page', 'Open it in a new window, duplicate it, or add it to Notes'],
    ['A small speaker', 'A page you don’t see is playing sound'],
    ['A page opened behind the others', 'It stays silent until you go to it'],
    ['No window on the screen?', 'Hold the circle for the open pages of this room'],
  ] },
  { id: 'close', in: V, name: 'Closing', title: 'The x now closes your pages', text: 'Minimise keeps them. Shake the circle to close every page in every room. The dots around the small circle are your open pages.', lines: [
    ['More than one window open?', 'The x closes only the pages of its own window'],
    ['Closed by a shake?', 'Undo is there for 9 seconds and opens all of them again'],
    ['Closed one by mistake?', '{reopen} opens it again. Press it again for the one before'],
  ] },
  { id: 'search', in: V, name: 'Search', title: '{seek} opens the search, in every app', bare: ['Open the search from any app', 'It needs a shortcut first. Choose one in Settings, Keys.'],
    text: '{save}Type, or keep {hold} down and press {last} until you reach an open page. Then let go.', one: ['{seek} opens the search, in every app', 'Type, or click an open page. Settings, Keys changes the key.'], act: ['keys', 'Change the key'], lines: [
    ['Keep {hold} down, press {last} again', 'Go through the open pages of this room, the last used first'],
    ['Went too far?', 'Hold Shift as well, and {last} goes backwards'],
    ['To save in Word and other apps', 'Use their save button, or change the key of the search', 'save'],
  ] },
  { id: 'clips', in: V, name: 'Clips', title: 'A clip is copied at once', text: 'On a page, press {clip} and draw a box. Paste it in any app, or click its small picture first to draw on it or hide a name. Once pasted, it is deleted.',
    bare: ['A clip is copied at once', 'Press the Clip icon and draw a box. Paste it in any app, or click its small picture first to draw on it or hide a name. Once pasted, it is deleted.'], lines: [
    ['What you can add', 'Lines, arrows, shapes and text'],
    ['Blur', 'Click a name, a number or a picture to hide it'],
    ['Add to Notes', 'Keep the clip for good'],
    ['Save', 'Keep it as a picture file in your downloads'],
    ['The Clip icon in the bar', 'See your clips. Drag one into any app or folder'],
    ['Not pasted?', 'Deleted after a day, or after 1 or 5 hours: the icon above your clips. Clips from 1.10 stay until you choose a time there'],
  ] },
  { id: 'notes', in: V, name: 'Notes', title: 'Notes keep anything, and find it again', text: 'Right-click a picture, a page or a link to keep it. It gets tags by itself, such as #house or #ocean. In Notes, “See all” finds everything with that tag.', lines: [
    ['Selected text', 'Right-click it to keep it too'],
    ['The Notes icon', 'Write a note, search, and see what you kept from this site'],
    ['See all', 'Every card. Find one by kind, site, tag, colour or day'],
    ['Click a card', 'Go back to the page it came from'],
    ['A wrong tag?', 'Right-click the card and choose “Details and tags”'],
    ['Removed a card?', 'It waits under “Removed” in See all, for 30 days'],
    ['Your notes', 'They stay on this PC'],
  ] },
  { id: 'windows', in: V, name: 'Windows', title: 'Two pages, or two windows', text: 'Drag a page from the top to the left or right side to see two at once. Drop it outside the window, and it gets a window of its own.', lines: [
    ['A page you drop outside', 'It does not load again. A video just keeps playing'],
    ['Drop it on the top of another window', 'It moves there'],
    ['Drag a window to the side of the screen', 'It takes half of it. The Windows key with an arrow does the same'],
    ['Go to another room', 'You see only the windows of that room'],
  ] },
  { id: 'move', in: V, name: 'Moving in', title: 'Bring your things from Chrome or Edge', text: 'Start with “Bring my things” in Settings, This PC. Its bookmark folders become rooms, and its history comes too. Nothing changes in the other browser.', act: ['move', 'Bring my things'], lines: [
    ['Your other browsers', 'They appear around the circle. Drag one onto it'],
    ['Close the other browser first', 'Or its history may stay behind'],
    ['Passwords', 'They don’t come along. Sign in once more'],
    ['Not what you wanted?', 'Click Undo at once, before the rooms go into the bar'],
  ] },
];
const HABITS = [
  { in: V, was: 'Open pages were in the bar', now: 'They are at the top of the window' },
  { in: V, was: 'The x kept your pages', now: 'It closes them. Minimise keeps them' },
  { in: V, was: 'A shake closed the pages of one room', now: 'It closes them in every room' },
  { in: V, was: 'Ctrl + R opened the search', now: '{seek}, even if you had chosen other keys. Ctrl + R reloads the page' },
  { in: V, was: 'Ctrl + S saved your work in Word and other apps', now: 'Now it opens the search instead. You can change that key', if: 'save' },
  { in: V, was: 'Alt + Q went to the page before', now: 'Hold {hold}, press {last} two times, let go' },
  { in: V, was: 'Clips stayed until you removed them', now: 'New ones are deleted once pasted, or after a day. Add a clip to Notes to keep it' },
  { in: V, was: 'Notes was one text for each site', now: 'Notes are cards. Your old ones: Notes icon, then “See all”' },
  { in: V, was: 'The small arrow beside the circle opened the wide bar', now: 'Double-click the circle' },
  { in: V, was: 'A page could move to another room', now: 'Right-click it to save its site in that room. The page does not move' },
  { in: V, was: 'Downloads could go to a folder made for each room', now: 'You choose the folder of each room yourself, in Settings, Downloads' },
];
const W = '1.11.5-test.5', BEFORE = '1.11.4'; // 1.11.5 was tried as 1.12.0-test.1 to 4; who comes from one of those is told all that came after BEFORE
const FIXES = [
  { in: W, fresh: [
    'Open a site as a phone on top of your pages',
    'A switch opens a site as a phone every time',
    'Scroll on the circle to switch pages',
    'Hold a page’s name for quick round icons',
    'Picture in picture: a film plays on top',
    'Mute one page, a crossed speaker marks it',
    'Right-click menus are short, with round buttons',
    'A + after your open pages opens the search',
    'The search shows this room’s sites, and Ctrl + S',
    'Double-click a page’s name to edit its address',
    'Right-click a page’s name to copy its link',
    'A lock tells if a page’s connection is private',
    'A list of your downloads, among the tools',
    'Blur finds faces, things and text in pictures',
    'Notes gives far smarter tags by itself',
  ], lines: [
    'A frozen page lets you wait or close it',
    'A site’s questions show over a full-screen film',
    'YouTube keeps its own colours in night mode',
    'No gap under a large page if the taskbar is hidden',
    'Dots around the circle turn black on white',
    'Add to Notes works for pages in the back',
    'The back button takes the corner of the screen',
    'No number of unread things before a page’s name',
    'The bar becomes a circle without a delay',
    'Previews of wide pages are no longer empty',
    'Black names of sites are white at night',
    'Many more sites are easy to read at night',
  ] },
];
const MORE = [
  { in: W, icon: 'clip', name: 'Blur what you point at', lines: [
    ['Point at a face, a thing or a text in a picture or a video', 'It lights up with its exact outline. A click blurs it, one more brings it back'],
    ['Scroll', 'From a word to its line, from a face to the whole person, up to the whole picture'],
    ['Blur all faces', 'One button for every face in the clip'],
    ['Names, numbers, dates and amounts', 'Each is found by itself inside a text, in English and Arabic'],
    ['It stays with you', 'Everything is found on your own PC. No picture is sent anywhere'],
  ] },
  { in: W, icon: 'note', name: 'Smarter tags in Notes', lines: [
    ['Save a page, a picture, a clip or a note', 'It is read and looked at, and its tags say what it is about: the subject, names, places, the sort of thing'],
    ['Arabic and English', 'Both are understood, and so are most other languages'],
    ['Add a tag of your own, or take one off', 'Notes learns from it: something very much like it is tagged your way'],
    ['Your older notes', 'They get the new tags while Notes is open. Tags you added stay'],
    ['It stays with you', 'All of it happens on your own PC. Nothing is sent anywhere'],
  ] },
  { in: W, icon: 'phone', name: 'Open as phone', lines: [
    ['Right-click a page’s name or a saved site, Phone', 'The site opens in its phone version, in a small window above everything'],
    ['Turn on “Always open as phone”', 'A click on that saved site then always opens the phone. A small phone at its icon says so'],
    ['Point at it', 'Hold the line on top to move it. Close, full page and back stand beside it'],
    ['Go near a corner', 'An arc shows there. Pull it to resize the phone'],
    ['Hold a row such as stories and push it', 'It moves as with a finger'],
    ['Drag it to the side of the screen', 'It hides behind a small tab, which you can move. Click the tab and it is back beside it'],
  ] },
  { in: W, icon: 'pages', name: 'Scroll on the circle', lines: [
    ['Rest the pointer on the closed circle and scroll up', 'The page you were on before minimizing comes back'],
    ['Keep scrolling', 'The next pages, with the dots in the order of the bar above the pages. It opens when you stop'],
    ['Scroll down', 'The pages before it. After the first one, everything is minimized'],
  ] },
  { in: W, icon: 'small', name: 'Hold a page', lines: [
    ['Hold a page’s name at the top', 'Round icons open around it. Slide to one and let go'],
    ['Picture in picture', 'The film leaves its page and stays above everything, also while you use another app'],
    ['In the small window', 'Volume beside Mute. Drag it anywhere, and pull a corner to resize it'],
    ['Hide it with the line button', 'It plays on behind a small tab, which you can move'],
    ['Back to the page', 'Hold the name again, or press the button in the small window'],
    ['Mute', 'There while the page plays sound. A crossed speaker shows that you muted it'],
    ['Copy link and Add to Notes', 'For any page in the row, without opening it'],
  ] },
  { in: W, icon: 'tools', name: 'Right-click', lines: [
    ['Hold the right button', 'Four buttons open around the mouse. Move a little towards one and let go'],
    ['The same four buttons', 'Copy link, Notes, Pin and Phone stand at the top for every page, site and link'],
    ['Save to', 'All your rooms in one line. A tick shows where the site is saved. Press that room to take it out'],
    ['On a picture', 'Copy it, keep it in Notes or Clips, or download it. “This page” leads to the menu of the page'],
    ['Right-click the bar', 'All the tools are there, with Settings, Report and Quit below them'],
  ] },
  { in: W, icon: 'go', name: 'Search', lines: [
    ['The + after your open pages', 'Opens the search. Press it again to close it'],
    ['Before you type', 'The sites saved in this room stand there. Click one to open it'],
    ['While you type', 'It finds the sites of this room, the pinned ones and pages you visited before'],
  ] },
  { in: W, icon: 'link', name: 'Address', lines: [
    ['Rest on a page’s name at the top', 'Its address stands under the name. The button beside it still copies it'],
    ['Double-click the name', 'Change the address and press Enter. Esc leaves it as it was'],
    ['A closed lock', 'The connection is private: nobody on the way can read along. It does not say that the site is honest'],
    ['“Not secure”', 'Others on the way could read what you type. Such a page also has an open lock beside its name'],
  ] },
  { in: W, icon: 'down', name: 'Downloads', lines: [
    ['Right-click the bar, Downloads', 'Every file you downloaded in the last 30 days. Pin it to keep it in the bar'],
    ['Click a file', 'It opens. A program is only shown in its folder'],
    ['Drag a file', 'Drop it into any app or folder'],
    ['While it downloads', 'See how far it is, pause it or cancel it'],
    ['It didn’t finish', 'Try it again from the list'],
    ['The x', 'Takes a file off the list, but never deletes it'],
  ] },
  { in: '1.11.4', icon: 'gift', name: 'What’s new', lines: [
    ['After every update', 'This guide keeps everything from 1.11. What came later stands first, with its version'],
  ] },
  { in: '1.11.3', icon: 'gear', name: 'Updates', lines: [
    ['Settings, This PC, Version', 'The button shows how far a new version has come, says if it could not be fetched, and then offers the restart'],
  ] },
  { in: '1.11.2', icon: 'report', name: 'Report a bug or idea', lines: [
    ['Right-click what is wrong', 'Press the speech bubble beside its name, then Send. It knows which part it was, and you need no words'],
    ['Report, while you draw on a clip', 'Write what you think under it. The clip goes along as you see it'],
    ['What is sent', 'Only what you see there. Names and sites in the picture are blurred until you show them'],
  ] },
  { in: V, icon: 'pages', name: 'Rooms and the bar', lines: [
    ['The rooms window', 'Stays open while you choose. Move the mouse away to close it'],
    ['Drag a saved site to the pinned ones', 'It moves from its room to the bar, for all rooms'],
    ['“Update” beside the circle', 'A new version is ready. Click to install it'],
  ] },
  { in: V, icon: 'colour', name: 'Colours', lines: [
    ['Pick a colour', 'A magnifier shows it with its code. Click to copy the code'],
    ['Add to Notes', 'Keep the main colours of the page'],
  ] },
  { in: V, icon: 'zoom', name: 'Text size', lines: [
    ['Ctrl and the mouse wheel', 'Make the text of a page larger or smaller'],
  ] },
  { in: V, icon: 'gear', name: 'Settings', lines: [
    ['Keys', 'Change a shortcut, or remove it with its x'],
    ['Memory', 'See how much each page uses'],
  ] },
];

class News {
  /** `was` is the version that ran here last, empty on a new PC: someone new has seen nothing yet, so nothing is new. */
  constructor(B, was, now = app.getVersion()) {
    Object.assign(this, { B, now });
    /* someone who only knows an older big version, or a test of this one, is told all of it: `told` is where they stopped */
    this.from = (B.S.told && newer(B.S.told, now) ? BEFORE : B.S.told) || (was ? was.replace(/-test\.\d+$/, '-test.0') : now);
    this.waiting = this.since(this.from).length > 0;
    if (!this.waiting) this.told();
    else if (!B.S.told) { B.S.told = this.from; B.save(); } // the browser may close before it was seen, and then the version that ran here last says nothing any more
  }

  since(v, list = [...NEWS, ...HABITS, ...FIXES, ...MORE]) { return list.filter((x) => newer(x.in, v) && !newer(x.in, this.now)); }
  /** Nothing big came, but something was fixed. */
  get fixed() { return this.waiting && !this.since(this.from, NEWS).length && this.since(this.from, FIXES).length > 0; }
  /** It opens by itself: something big came or something was fixed, and it hasn't done so for this version. */
  get opens() { return this.waiting && this.B.S.shown !== this.now && this.since(this.from, [...NEWS, ...FIXES]).length > 0; }

  /** What to show: all that came since the last time. After something small, or when asked for from the settings, it is the whole guide of the big version
      it belongs to, and what came after that one stands first, each with its version (`in`). */
  get(again) {
    if (!again && this.fixed) { const l = this.since(this.from, FIXES); return { version: this.now.replace(/-test\.\d+$/, ''), fresh: l.flatMap((x) => x.fresh || []), fixed: l.flatMap((x) => x.lines) }; }
    again = !!again || (this.waiting && !this.since(this.from, NEWS).length);
    const { keys } = this.B.S, had = [...NEWS, ...HABITS, ...FIXES, ...MORE].filter((x) => !newer(x.in, this.now)), newest = (l) => l.reduce((a, x) => (newer(x.in, a) ? x.in : a), '0.0.0'), top = newest(had), last = newest(had.filter((x) => NEWS.includes(x))).split('.').slice(0, 2).join('.'), said = (v) => v.replace(/-test\.\d+$/, '').replace(/\.0$/, '');
    const say = (n) => (keyFor(n, keys) || '').replace(/ /g, ' + '), seek = say('seek').split(' + '), W = { seek: say('seek'), clip: say('clip'), reopen: say('reopen'), hold: seek.slice(0, -1).join(' + '), last: seek.at(-1) };
    W.save = W.seek === 'Ctrl + S' ? 'So it no longer saves in Word and other apps. ' : '';
    const known = (t) => [...t.matchAll(/\{(\w+)\}/g)].every(([, n]) => n === 'save' || W[n]), fill = (t) => t.replace(/\{(\w+)\}/g, (_, n) => W[n]), from = again ? `${last}.0-test.0` : this.from;
    const lines = (x) => x.lines.filter(([a, b, only]) => known(a + b) && (!only || W.save) && !(/Hold Shift/.test(b) && (!W.hold || W.hold.includes('Shift')))).map(([a, b]) => [fill(a), fill(b)]);
    const say2 = (x) => [[x.title, x.text], x.one, x.bare].find((t) => t && known(t.join())).map(fill), card = (x) => ({ ...x, lines: lines(x), one: undefined, bare: undefined, in: newer(x.in, `${last}.0`) ? said(x.in) : '', ...(x.title && (([title, text]) => ({ title, text }))(say2(x))) });
    return {
      version: said(again ? top : this.now), again, items: this.since(from, NEWS).map(card), more: this.since(from, [...MORE, ...FIXES]).sort((a, b) => newer(b.in, a.in) - newer(a.in, b.in)).map((x) => (FIXES.includes(x) ? { in: said(x.in), icon: 'tick', name: 'Fixed', fixed: x.lines } : card(x))),
      habits: this.since(from, HABITS).filter((x) => known(x.was + x.now) && (x.if !== 'save' || W.save)).map((x) => [fill(x.was), fill(x.now)]), keys: { seek: keyFor('seek', keys), clip: keyFor('clip', keys) },
    };
  }

  /** It is on the screen: from now on only the button offers it, until its end was reached. */
  shown() { if (this.B.S.shown !== this.now) { this.B.S.shown = this.now; this.B.save(); } }
  told() { this.waiting = false; if (this.B.S.told !== this.now) { this.B.S.told = this.now; this.B.save(); } }
  /** The newest version that has something to tell. */
  static get last() { return [...NEWS, ...HABITS, ...FIXES, ...MORE].reduce((a, x) => (newer(x.in, a) ? x.in : a), '0.0.0'); }
  get does() { return { news: (again) => this.get(!!again), newsShown: () => { this.shown(); this.B.changed(); }, newsTold: () => { this.told(); this.B.changed(); } }; }
}

module.exports = { News };
