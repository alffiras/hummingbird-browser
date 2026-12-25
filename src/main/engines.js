'use strict';
/* Where searches go. `words` completes what is typed and `icon` gives the picture of a suggested site; without them only
   sites the browser already knows are suggested, and nothing is sent while typing. */
const ENGINES = {
  duck: { name: 'DuckDuckGo', search: 'https://duckduckgo.com/?q=', words: 'https://duckduckgo.com/ac/?type=list&q=', icon: (host) => `https://icons.duckduckgo.com/ip3/${host}.ico` },
  brave: { name: 'Brave', search: 'https://search.brave.com/search?q=' },
  google: { name: 'Google', search: 'https://www.google.com/search?q=', words: 'https://www.google.com/complete/search?client=chrome&ie=utf-8&oe=utf-8&q=', icon: (host) => `https://www.google.com/s2/favicons?sz=64&domain=${host}` },
};
const engine = (key) => ENGINES[key] || ENGINES.google;
const searchFor = (key, text) => engine(key).search + encodeURIComponent(String(text).trim());

module.exports = { engine, searchFor };
