'use strict';
/* Sites like YouTube forbid scripts to write HTML. The browser's own questions (world 1207) would have to obey that too, unless they have rules of their own. */
require('electron').webFrame.setIsolatedWorldInfo(1207, { name: 'Hummingbird', securityOrigin: location.origin, csp: "script-src 'self'" });
