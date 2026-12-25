'use strict';
/* The name the browser gives itself. */
const { app } = require('electron');

let own = '';

/** Sites that see "Electron" in the browser's name often turn it away, so it goes by the engine it runs on. Like Chrome, it
    gives only the main version: the whole number is so rare that it would point at this one browser. */
function plainAgent() {
  own = app.userAgentFallback;
  app.userAgentFallback = own.replace(/\s(Electron|Hummingbird-?Browser|Hummingbird Browser)\/\S+/gi, '').replace(/(Chrome\/\d+)[\d.]*/, '$1.0.0.0');
}

/** Google's sign-in is the other way round. It checks whether a browser that sounds like Chrome is Chrome, and refuses this
    one ("This browser or app may not be secure"). It accepts it under its full name, so there, and only there, it gives that. */
const ownAgent = (url) => (/^https:\/\/accounts\.(google|youtube)\.com(:\d+)?\//.test(url) ? own : null);

module.exports = { plainAgent, ownAgent };
