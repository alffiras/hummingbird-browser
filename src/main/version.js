'use strict';
/* Versions are 1.11.0 for everyone, and 1.11.0-test.2 for one that is still being tried. */
const parts = (v) => { const [, a, b, c, t] = /^(\d+)\.(\d+)\.(\d+)(?:-test\.(\d+))?$/.exec(v) || [0, 0, 0, 0, 0]; return [a, b, c, t ?? Infinity].map(Number); };
/** 1.10.0 is newer than 1.9.3, and 1.11.0 is newer than every test of 1.11.0. */
exports.newer = (a, b) => { const [x, y] = [parts(a), parts(b)], i = x.findIndex((n, k) => n !== y[k]); return i >= 0 && x[i] > y[i]; };
/** For people: "1.11.0, test 2". */
exports.said = (v) => v.replace('-test.', ', test ');
