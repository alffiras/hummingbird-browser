'use strict';
const fs = require('fs');
const path = require('path');

/** Up to 1.5 the browser was called Floating Bar. Its folder, with the rooms, sign-ins and notes, takes the new name along at
    the first start. When something still holds it, it is used where it is and tried again next time. Returns the folder to use. */
function moved(old, now) {
  const has = (d) => fs.existsSync(path.join(d, 'browser.json'));
  if (!has(old) || has(now)) return now;
  try {
    if (fs.existsSync(now)) fs.renameSync(now, `${now}.empty-${Date.now()}`); // made by the start itself, nothing of the person's is in it
    fs.renameSync(old, now);
    return now;
  } catch { return old; }
}

module.exports = { moved };
