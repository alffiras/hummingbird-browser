'use strict';
/* What is new. After a version with something in NEWS the screen (src/ui/news/news.js) opens by itself once; after one with only something in FIXES
   one page opens instead, with its number and what was fixed (src/ui/news/fixed.js), and after one with only something in MORE a button beside the circle offers it (src/ui/tell.js). A change people can see gets a line here, with the version it came in:
   NEWS   the big ones. `title` and `text` stand under its film in the intro (src/ui/news/scenes.js, by its id), `lines` are its card in the guide after it.
          Those with `intro` are the intro, in this order; without any it takes all of its version. The others have their film in the guide only.
   HABITS what no longer works as it did: before, now. Only what someone would try in vain.
   MORE   cards without a film.
   FIXES  what was wrong and no longer is, each in one short sentence. They are said as they are: no intro, no "what's new".
          `fresh`: small new things that came with them. They stand on that page as well, and in the guide each has its card in MORE.
   A line is [what one does or sees, what comes of it]. Nothing is said twice in the guide. {seek}, {clip}, {reopen} become the person's own shortcuts,
   {hold} and {last} the keys of {seek} that stay down and the one pressed again. What names a shortcut the person took away is left out, or `bare` stands there;
   `one` is for a {seek} of a single key. `act` is a button on the card (openNews in src/ui/app.js). */
const { app } = require('electron');
const { newer, said: named } = require('./version');
const { keyFor } = require('./keys');

const V = '1.11.0-test.9', W = '1.12.0-test.6', X = '1.13.0-test.1', Y = '1.13.0-test.2', Z = '1.13.0-test.4', BEFORE = '1.11.4'; // who tried a higher number than this one is told all that came after BEFORE
const N = '1.13.0-test.6', SAME = { 1.13: '1.12' }; // what was made as 1.13 came out as 1.12, so both are one release to people
const ANEW = '1.13.0-test.8'; // who knows an earlier 1.12 is told all of it once more
const NEWS = [
  { id: 'folders', in: X, intro: 1, name: 'Folders', title: 'Folders for sites, notes and files', text: 'Everything about one thing in one place, with a sticker you choose.', lines: [
    ['Drop one saved site on another', 'They become a folder. For an empty one, press the + named Add, then Folder'],
    ['Click a folder', 'Its sites, notes and files open beside the bar. The + in it adds a site'],
    ['Put something in', 'Drag it onto the folder, or right-click it and click one of your folders'],
    ['A note', 'Click a folder on the card while you write, then Keep'],
    ['Your order', 'Drag anything in the folder to where you want it. New notes and files come first'],
    ['Drag the folder to the bar', 'It is pinned there, in every room, and stays in its own room too'],
    ['The x on something in it', 'Takes it out of the folder only. A note stays in Notes, a file stays on your PC'],
    ['Files', 'They stay where they are on your PC. The folder only remembers where'],
    ['The search', 'Click a folder there and it opens below your sites. What you type then is searched only in it'],
    ['Delete a folder', 'Its sites go back to the room. Its notes and files are kept'],
  ] },
  { id: 'answers', in: Y, intro: 1, name: 'Search', title: 'The search gives answers', text: 'Type a sum, an amount of money or a size, and the answer is there. Click Copy, or press Enter.', lines: [
    ['Open the search with {seek}', 'Type 1+1, or 15% of 240'],
    ['Money', '35$ shows it in your own money. “35$ to euro” asks for another one'],
    ['Sizes, weights and more', '43cm to mm, 5 kg to lb, 30 c to f'],
    ['A time somewhere else', '5 pm in London, or time in Tokyo'],
    ['24/7 or 35mm', 'These are searched for. Write = at the end, 24/7=, to get the sum'],
    ['Under “In your browser”', 'Your notes, downloads, clips, folders, rooms, tools and settings with that word. Click one, or go there with the arrow keys'],
    ['Without a click or an arrow', 'Enter only opens a site or searches the web'],
    ['The icon beside a web search', 'The search engine you use. Choose another one in Settings, Search'],
    ['Is it sent anywhere?', 'No. What has an answer is worked out on your PC'],
  ] },
  { id: 'hide', in: W, intro: 1, name: 'Blur', title: 'Blur exactly what you want', text: 'Point at it and scroll. Up takes more, down takes less. Then click, and it is hidden.', lines: [
    ['Press Clip in the bar, and draw a box', 'Then click its small picture, and the drop under it'],
    ['Scroll on a text', 'A name, its line, the whole text, then all that is around it'],
    ['Scroll on a picture', 'One thing, more of it, then the whole picture'],
    ['Click it again', 'It is no longer hidden'],
    ['Names, numbers, dates and amounts', 'Each is found by itself inside a text, in English and Arabic'],
    ['Faces', 'They are found by themselves too, and one button hides all of them'],
    ['Your pictures', 'They never leave your PC'],
  ] },
  { id: 'rest', in: '1.13.0-test.7', intro: 1, name: 'Memory', title: 'Pages go to sleep by themselves', text: 'Auto decides when, so the browser needs less memory. Minimise everything, and all of them sleep.', lines: [
    ['While you browse', 'Pages you are done with sleep soon, heavy ones first. The ones you use often stay awake longer'],
    ['Everything is minimised', 'Every page sleeps after 20 seconds, and the browser gives back what they used'],
    ['Go back to a page', 'It loads again. The others go on sleeping until you click them'],
    ['These stay awake', 'A page that plays sound, one you are writing in, and sites you let send notifications'],
    ['Settings, Memory', 'Choose “I choose” to set the times yourself, also to never'],
    ['What Auto learns', 'Only numbers, without the names of your sites. They stay on your PC'],
  ] },
  { id: 'scroll', in: W, intro: 1, name: 'Circle', title: 'Scroll on the circle to switch pages', text: 'Rest the mouse on the closed circle and turn the wheel.', lines: [
    ['Scroll up', 'The page you used last, then the others'],
    ['Scroll down', 'The page before it. Past the first one, every page is minimised'],
    ['The dots around the circle', 'Your open pages. The large dot is the one you are at'],
  ] },
  { id: 'flick', in: W, intro: 1, name: 'Right-click', title: 'Hold the right button, move, let go', text: 'Copy the link, keep it in Notes, pin it to the bar, or open it in phone size, all without a menu.', lines: [
    ['Not sure which one?', 'Let go in the middle, and the menu opens'],
    ['On a picture', 'Copy it, keep it in Notes or Clips, or download it'],
    ['A quick right-click', 'The menu, now shorter and always in the same order'],
    ['“Save to”', 'All your rooms in one line. A tick shows where the site is saved. Press that room to take it out'],
    ['The speech bubble beside the name', 'Report a bug or an idea'],
    ['On a site that needs the right button itself', 'Maps and games keep it. There the menu opens as before'],
  ] },
  { id: 'phone', in: W, intro: 1, name: 'Phone', title: 'See a site as on a phone', text: 'It opens in a small window on your PC, on top of everything.', lines: [
    ['Right-click a page', 'Choose Phone'],
    ['“Always open as phone”', 'Right-click a site in the bar or in a room, and it always opens this way'],
    ['In the way?', 'Push it to the edge of the screen. A small arrow brings it back'],
    ['Point at the phone', 'Close, full page, back and volume stand beside it'],
    ['Its volume', 'Press it to mute only this phone, or point at it and pull the line'],
    ['Go near a corner', 'An arc shows there. Pull it to make the phone larger or smaller'],
    ['A row such as stories', 'Hold it and push it to the side, as with a finger'],
    ['The small arrow at the side', 'Drag it up or down if it is in the way'],
  ] },
  { id: 'video', in: W, intro: 1, name: 'Video', title: 'Keep watching while you work', text: 'A video goes on in a small window, on top of every app.', lines: [
    ['Hold the left button on the page’s name', 'Slide to “Picture in picture” and let go'],
    ['Its corners', 'Pull one to make the video larger or smaller'],
    ['Back to the page', 'The button beside the x, or hold the page’s name again'],
    ['Mute', 'Also there when you hold the name of a page that plays sound'],
    ['Any page', 'Hold its name to copy its link or save it in Notes, without opening it'],
    ['The line button', 'Hides the video at the side. It plays on behind a small arrow'],
  ] },
  { id: 'text', in: Y, name: 'Select text', title: 'Select text, and put it in a folder', text: 'A menu opens above it by itself. It can also copy, search and translate.', lines: [
    ['Select text on a page', 'Hold the left button and drag over it, or double-click a word'],
    ['Save to', 'The three folders you used last. The + has the others, or makes a new one'],
    ['Search', 'Your text stands in the search. Press Enter to look it up'],
    ['Translate', 'Opens Google Translate with your text. Nothing is sent before you click it'],
    ['Ctrl + F', 'Finds the selected text on the whole page'],
    ['You don’t need the menu?', 'Click on the page or scroll, and it is gone'],
  ] },
  { id: 'keep', in: N, name: 'Clips', title: 'Put a clip in a folder with one click', text: 'Your folders wait beside every new clip. There it is a note, and you can still paste it.', lines: [
    ['Press Clip in the bar, and draw a box', 'Its small picture comes to the circle, with your folders beside it'],
    ['The round button', 'Keeps it in Notes, in no folder'],
    ['The +', 'Your other folders, or a new one'],
    ['Draw on it first', 'Click the small picture. The same folders are below it, and what you drew comes along'],
    ['Something is wrong with the browser?', 'The speech bubble in the upper left corner of the big window sends the clip to us as a report'],
  ] },
  { id: 'paste', in: N, name: 'Paste', title: 'Paste anything into Notes', text: 'Press Ctrl + V in a room or a folder, and what you copied is saved right there.', lines: [
    ['Open Notes and click “See all”', 'Then click a room or a folder on the left, and press Ctrl + V'],
    ['Text, a picture or a link', 'Each becomes a card, with its tags'],
    ['Other files', 'Open a folder first. The file stays where it is on your PC'],
    ['Remove all', 'The button beside Newest clears the place you are in. Undo brings it back'],
    ['In Removed it is “Delete all forever”', 'It is all gone at once, without waiting 30 days'],
  ] },
  { id: 'files', in: W, name: 'Downloads', title: 'All your downloads in one list', text: 'Everything you downloaded in the last 30 days.', lines: [
    ['Right-click the circle', 'Choose Downloads. The pin beside it keeps the list in the bar'],
    ['A file', 'Click it to open it, or drag it into any app'],
    ['While it downloads', 'See how far it is, pause it or cancel it'],
    ['It didn’t finish?', 'Try it again from the list'],
    ['A picture with only a number for a name', 'It is saved under a proper one, from the page or from what is on it'],
    ['A program', 'It is only shown in its folder, and never started from here'],
    ['The x', 'Takes a file off the list, but never deletes it'],
  ] },
  { id: 'plus', in: W, name: 'New page', title: 'Press +, or double-click a name', text: 'The + opens a new page. A double click on a page’s name changes its address.', lines: [
    ['After the +', 'Type, or click a site you saved in this room'],
    ['Rest the mouse on a page’s name', 'A small picture shows, with the address under it'],
    ['A closed lock beside the address', 'The connection is private. It does not say that the site is honest'],
    ['“Not secure”', 'Others on the way could read what you type there'],
    ['While you type', 'The search finds the sites of this room, the pinned ones and pages you visited before'],
  ] },
  { id: 'tags', in: W, name: 'Notes', title: 'Notes understands what you save', text: 'Everything you save gets tags, so one word finds it again.', lines: [
    ['Save a picture', 'Right-click it and choose Notes'],
    ['Find it again', 'Open Notes and type a word, in English or Arabic'],
    ['Your notes', 'They never leave your PC'],
    ['Add a tag, or take one off', 'Notes learns from it: something very much like it is tagged your way'],
    ['Your older notes', 'They get better tags while Notes is open. Tags you added stay'],
  ] },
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
    ['Download', 'The arrow down in the big window. It is a picture file in your downloads then'],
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
  { in: Y, was: 'Enter in the search could open a tool, a room or an old page', now: 'It opens a site by its name, or searches the web. Click the others, or go to them with the arrow keys' },
  { in: '1.13.0-test.6', was: '“Save” and “Copy” were words in the big window of a clip', now: 'They are icons. The arrow down is Download, the two pages are Copy' },
  { in: X, was: 'Notes had collections', now: 'They are folders now, with all that was in them. Their list in Notes is called Folders' },
  { in: Y, was: '“Find on page” was in the menu on selected text', now: 'Press Ctrl + F while the text is selected. The menu has Translate and your folders now' },
  { in: X, was: '“Add site” in the rooms window', now: 'It says Add. Then choose Site or Folder' },
  { in: W, was: 'The tools were in every right-click menu', now: 'Right-click the circle or the bar for them' },
  { in: W, was: '“Report a bug or idea” was the last line of a menu', now: 'It is the speech bubble at the top of the menu' },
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
const FIXES = [
  { in: '1.13.1', lines: [
    'In the Private room nothing you type is sent before you press Enter',
    'A card in Notes no longer loses tags when you quickly add one',
    'Select the same text again and its menu opens again',
    'A site dragged onto a pinned folder from above goes into it',
    'Paste a file with a picture in Notes, and it says where the file goes',
  ] },
  { in: Z, lines: [
    'The browser needs less memory, most of all at night',
    'WebP and GIF clips paste into other programs',
    'A new version stays ready when you shut down',
  ] },
  { in: '1.12.3', lines: [
    'Pop-ups can no longer pass as Windows messages',
  ] },
  { in: '1.12.1', lines: [
    'Pages in one strong colour no longer flash at night',
  ] },
  { in: W, lines: [
    'When a page hangs, you can wait or close it',
    'A site’s questions also show over full-screen video',
    'Page names no longer start with a number, such as (3)',
    'The bar becomes the circle without a delay',
    'The dots around the circle are easy to see on white',
    'The back button also works in the very corner of the screen',
    'No empty gap under a page when the taskbar is hidden',
    'Previews of wide pages are no longer empty',
    'Add to Notes also works for pages behind the others',
    'A saved site or a tag you removed can be brought back',
    'Deleting cards for good asks first',
    'Night mode: many more sites are easy to read',
    'Night mode: YouTube keeps its own colours',
    'Night mode: black site names are now white',
  ] },
];
const MORE = [
  { in: '1.13.0-test.5', icon: 'note', name: 'Tags', lines: [
    ['Save a clip or a page', 'Its tags say what it is called, such as #forza horizon, and where it is from, such as #steam'],
    ['From a shop', 'It gets #shopping and the maker’s name'],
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

/** A version as people read it: 1.12 for 1.12.0, and for a small one that goes by the same name. */
const said = (v) => named(v.replace(/-test\.\d+$/, '')).replace(/\.0$/, '');
/** The big version it belongs to. */
const part = (v) => { const p = v.split('.').slice(0, 2).join('.'); return SAME[p] || p; };

class News {
  /** `was` is the version that ran here last, empty on a new PC: someone new has seen nothing yet, so nothing is new. */
  constructor(B, was, now = app.getVersion()) {
    Object.assign(this, { B, now });
    /* someone who only knows an older big version, or a test of this one, is told all of it: `told` is where they stopped */
    const { told } = B.S, start = `${part(now)}.0-test.0`, tried = /-test/.test(told) && !/-test/.test(now), anew = told && newer(told, start) && ((newer(ANEW, told) && !newer(ANEW, now)) || (tried && newer(now, told))); // who tried it sees it once more when it is out
    this.from = (told && newer(told, now) ? BEFORE : anew ? start : told) || (was ? was.replace(/-test\.\d+$/, '-test.0') : now);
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
      it belongs to, and what came after that one stands first, each with its version (`in`). Who skipped a big version is told the newest; the one before has its
      own guide (`big`, as '1.11'), which a card at the end opens. */
  get(again, big) {
    if (!again && this.fixed) { const l = this.since(this.from, FIXES); return { version: said(this.now), fresh: l.flatMap((x) => x.fresh || []), fixed: l.flatMap((x) => x.lines) }; }
    again = !!again || (this.waiting && !this.since(this.from, NEWS).length);
    const { keys } = this.B.S, had = [...NEWS, ...HABITS, ...FIXES, ...MORE].filter((x) => !newer(x.in, this.now) && (!big || part(x.in) === big)), newest = (l) => l.reduce((a, x) => (newer(x.in, a) ? x.in : a), '0.0.0'), top = newest(had), last = part(newest(had.filter((x) => NEWS.includes(x)))), old = !big && part(newest(NEWS.filter((x) => !newer(x.in, this.now) && part(x.in) !== last))), label = (x) => (newer(x.in, `${last}.0`) && said(x.in) !== last ? said(x.in) : ''); // a small one may go by the name of the big one
    const say = (n) => (keyFor(n, keys) || '').replace(/ /g, ' + '), seek = say('seek').split(' + '), W = { seek: say('seek'), clip: say('clip'), reopen: say('reopen'), hold: seek.slice(0, -1).join(' + '), last: seek.at(-1) };
    W.save = W.seek === 'Ctrl + S' ? 'So it no longer saves in Word and other apps. ' : '';
    const known = (t) => [...t.matchAll(/\{(\w+)\}/g)].every(([, n]) => n === 'save' || W[n]), fill = (t) => t.replace(/\{(\w+)\}/g, (_, n) => W[n]), start = `${last}.0-test.0`, from = again || newer(start, this.from) ? start : this.from, pick = (l) => this.since(from, l).filter((x) => !big || part(x.in) === big);
    const lines = (x) => x.lines.filter(([a, b, only]) => known(a + b) && (!only || W.save) && !(/Hold Shift/.test(b) && (!W.hold || W.hold.includes('Shift')))).map(([a, b]) => [fill(a), fill(b)]);
    const say2 = (x) => [[x.title, x.text], x.one, x.bare].find((t) => t && known(t.join())).map(fill), card = (x) => ({ ...x, lines: lines(x), one: undefined, bare: undefined, in: label(x), ...(x.title && (([title, text]) => ({ title, text }))(say2(x))) });
    return {
      version: big || said(again ? top : this.now), again, old: old && old !== '0.0' ? old : '', items: pick(NEWS).map(card), more: pick([...MORE, ...FIXES]).sort((a, b) => newer(b.in, a.in) - newer(a.in, b.in)).map((x) => (FIXES.includes(x) ? { in: label(x), icon: 'tick', name: 'Fixed', fixed: x.lines } : card(x))).reduce((l, x) => { const same = x.fixed && l.find((y) => y.fixed && y.in === x.in); if (same) same.fixed = [...same.fixed, ...x.fixed]; else l.push(x); return l; }, []), // one card for all that was fixed under one name
      habits: pick(HABITS).filter((x) => known(x.was + x.now) && (x.if !== 'save' || W.save)).map((x) => [fill(x.was), fill(x.now)]), keys: { seek: keyFor('seek', keys), clip: keyFor('clip', keys) },
    };
  }

  /** It is on the screen: from now on only the button offers it, until its end was reached. */
  shown() { if (this.B.S.shown !== this.now) { this.B.S.shown = this.now; this.B.save(); } }
  told() { this.waiting = false; if (this.B.S.told !== this.now) { this.B.S.told = this.now; this.B.save(); } }
  /** The newest version that has something to tell. */
  static get last() { return [...NEWS, ...HABITS, ...FIXES, ...MORE].reduce((a, x) => (newer(x.in, a) ? x.in : a), '0.0.0'); }
  get does() { return { news: (again) => this.get(!!again, typeof again === 'string' ? again : ''), newsShown: () => { this.shown(); this.B.changed(); }, newsTold: () => { this.told(); this.B.changed(); } }; }
}

module.exports = { News };
