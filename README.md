# Floating Bar

A Windows browser that is only a floating bar. Pages get a window when one is open, and it goes away with the last one.

- `src/main` runs the app: `browser.js` rooms and pages, `window.js` the page window, `page.js` each website, `rules.js` permissions and downloads, `tools.js` clips, colours, reading view, text size and night mode, `main.js` puts it together.
- `src/ui` is the bar, drawn in a see-through window over the desktop. `src/shell` is what stands over and under the pages: a slim strip in the page's own colour with the arrows and window buttons, the arrows that swap two pages, and error messages.
- `src/main/shield.js` keeps sites from tracking: it blocks what EasyList and EasyPrivacy name (matched by Ghostery's open engine), refuses cookies from companies the person never visited, and with `src/preload/veil.js` tells pages less about the PC. YouTube is left alone and sign-in pages see the browser as it is. The lists come with the app (`npm run lists`) and are fetched again every three days. Their licence: GPLv3 or CC BY-SA 3.0, https://easylist.to
- `src/main/update.js` keeps it new: it looks at this repository's releases every four hours, checks what it fetched against GitHub's checksum, and installs it on closing, on Restart, or while nobody is at the PC. `.github/workflows/release.yml` makes those releases: every day it takes the newest Electron (`build/engine.js`), runs all tests, and releases only when they pass. To release a change of your own, raise the version in `package.json` and push.
- What it remembers is in `%APPDATA%\Floating Bar`.

## Work on it

    npm ci
    npm run lists            # fetches the lists of trackers; they are not kept in the repository
    npm start
    npm test                 # needs a display; on Linux: test/desk.sh test/t3.js runs a small desktop
    npm run dist             # makes dist/Floating-Bar-Setup-<version>.exe, on Linux or Mac

If `npm start` says Electron is missing behind a proxy: `ELECTRON_GET_USE_PROXY=1 node node_modules/electron/install.js`.
The installer is not signed, so Windows SmartScreen warns the first time.
