'use strict';
/* Whether it is dark outside, without asking where the person is: the PC's time zone names a city, and that is near enough. */
const ZONES = require('./zones.json'); // time zone -> [latitude, longitude], from the public time zone database

const here = () => ZONES[Intl.DateTimeFormat().resolvedOptions().timeZone] || [30, -new Date().getTimezoneOffset() / 4];

/** How high the sun stands, in degrees. Good to about a minute of sunset. */
function height(t, [lat, lon] = here()) {
  const R = Math.PI / 180, d = t / 864e5 - 10957.5, g = (357.529 + 0.98560028 * d) * R, l = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R, e = 23.439 * R;
  const turn = (280.46061837 + 360.98564736629 * d + lon) * R - Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)), up = Math.asin(Math.sin(e) * Math.sin(l));
  return Math.asin(Math.sin(lat * R) * Math.sin(up) + Math.cos(lat * R) * Math.cos(up) * Math.cos(turn)) / R;
}
const isDark = (t = Date.now(), at) => height(t, at) < -0.833;

/** The next sunset, or null where the sun does not set today. */
function sunset(from = Date.now(), at = here()) {
  for (let t = from, was = isDark(t, at); t < from + 864e5; t += 60000) { const now = isDark(t, at); if (now && !was) return t; was = now; }
  return null;
}

module.exports = { isDark, sunset };
