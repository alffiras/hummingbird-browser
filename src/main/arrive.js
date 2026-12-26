'use strict';
/* Just installed: the setup's window is still there, as the icon in the middle of the screen, and flies to where the circle of
   the bar is going to be (build/setup/setup.c). It reads the place from a small file, and the bar shows itself as the icon lands. */
const fs = require('fs'), path = require('path');
const FLIGHT = 520; // ms, a little less than the flight takes

/** Says where the circle is, `at` in the screen's own pixels, and comes back when it is time to show the bar. */
async function arrive(at, dir) {
  try {
    const [x, y, size] = await Promise.race([at(), new Promise((r, no) => setTimeout(no, 1500))]);
    fs.writeFileSync(path.join(dir, 'hummingbird-circle'), `${Math.round(x)} ${Math.round(y)} ${Math.round(size)}.`);
    await new Promise((r) => setTimeout(r, FLIGHT));
  } catch {} // the bar comes either way
}

module.exports = { arrive };
