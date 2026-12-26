# Hummingbird Browser

A Windows browser that is only a floating bar. Pages get a window when one is open, and it goes away with the last one. The x in its corner closes every page of the room, minimising keeps them, and shaking the circle closes the pages of all rooms.

- `src/main` runs the app: `browser.js` rooms and pages, `window.js` the page window, `page.js` each website, `rules.js` permissions and downloads, `tools.js` clips, colours, reading view, text size and night mode, `main.js` puts it together.
- `src/ui` is the bar, drawn in a see-through window over the desktop. `src/shell` is what stands over and under the pages: a slim strip in the page's own colour with the arrows, the open pages of the room (one click shows a page, a drag moves it along, to a side or onto the pins) and the window buttons, the arrows that swap two pages, and error messages.
- Open pages are in the strip only. While no page window shows, holding the circle lists them with their names, and so do the wide bar and the rooms window. Previews and menus of the strip are drawn by the bar's window (`fromStrip` in `src/ui/app.js`), which lies over everything.
- `src/main/shield.js` keeps sites from tracking: it blocks what EasyList and EasyPrivacy name (matched by Ghostery's open engine), refuses cookies from every company but the one whose page is open, and with `src/preload/veil.js` tells pages less about the PC. YouTube is left alone and sign-in pages see the browser as it is. The lists come with the app (`npm run lists`) and are fetched again every three days. Their licence: GPLv3 or CC BY-SA 3.0, https://easylist.to
- `src/main/naps.js` puts pages that are out of sight to sleep (the last one after 5 minutes, others after 90 seconds, or in proportion to the time chosen in the settings) and brings them back with their place, history and video position. Pages that play, were typed in, hold unsaved work or may send notifications stay awake. A page that is closed leaves nothing running: `end()` in `browser.js` also closes the small windows it opened, and `sweep()` here stops its site's background worker.
- A page opened behind the one on screen is silent and plays nothing until it is opened for the first time: `page.js` keeps `run.held` until then, and `hold` in `src/preload/veil.js` makes the page's videos and sounds wait, as if they were still loading.
- `src/main/agent.js` is the name sites see: plain Chrome, except on Google's sign-in, which refuses a browser that sounds like Chrome and is not, and accepts the full name with Electron in it.
- `src/main/links.js` cleans links: click codes (fbclid, gclid and the like) are taken out, pages that only pass you on are skipped (rules from Brave's debounce list, MPL 2.0, https://github.com/brave/adblock-lists), and http becomes https, with http again after 5 seconds for a site that has nothing else.
- `src/main/settings.js` is everything the settings change, and checks each value. `src/ui/settings` is their window: the app's icon opened large (`cloth.js` the felt, `bird.js` the hummingbird, `settings.js` the seven subjects). It is loaded when it opens and thrown away when it closes. `sun.js` knows sunset from the PC's time zone, `words.js` the short words ("yt birds"), `standard.js` makes it the browser for links from other apps.
- `src/main/movein.js` brings bookmarks and history over from another browser: each bookmark folder becomes a room, and of many folders the least used share one. `others.js` finds Chrome, Edge, Brave, Firefox, Opera and Vivaldi on the PC and only ever reads them, databases from a copy that is deleted right after. `src/ui/move.js` is what the person sees, and it has no window: the browsers float beside the bar's circle, one is dropped on it, and its rooms come out around it. It shows once at the very first start, from Settings under This PC, and when a browser's own icon is dropped on the circle. Sign-ins and passwords can't come along. `test/pc.js` makes up a PC to test it on (`HUMMINGBIRD_PC`).
- `src/main/engines.js` lists the searches: Google unless another is chosen in the settings.
- The Private room has its own session in memory. Leaving it closes its pages and wipes it; nothing in it reaches browser.json or history.json.
- `src/main/update.js` keeps it new: it looks at this repository's releases every four hours, checks what it fetched against GitHub's checksum, and installs it on closing, on Restart, or while nobody is at the PC. `.github/workflows/release.yml` makes those releases: every day it takes the newest Electron (`build/engine.js`), runs all tests, and releases only when they pass. To release a change of your own, raise the version in `package.json` and push. A version that is still being tried is numbered `1.11.0-test.1`: it is built with `npm run dist`, never released, and its browser moves on by itself once 1.11.0 is out.
- What it remembers is in `%APPDATA%\Hummingbird Browser` (`Floating Bar` until 1.5, moved at the first start).

## Work on it

    npm ci
    npm run lists            # fetches the lists of trackers; they are not kept in the repository
    npm start
    npm test                 # needs a display; on Linux: test/desk.sh test/t3.js runs a small desktop
    npm run dist             # makes dist/Hummingbird-Browser-Setup-<version>.exe, on Linux or Mac

If `npm start` says Electron is missing behind a proxy: `ELECTRON_GET_USE_PROXY=1 node node_modules/electron/install.js`.
The installer is not signed, so Windows SmartScreen warns the first time.
