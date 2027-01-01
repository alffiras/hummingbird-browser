'use strict';
/* Versions are 1.11.0 for everyone, and 1.11.0-test.2 for one that is still being tried. */
const parts = (v) => { const [, a, b, c, t] = /^(\d+)\.(\d+)\.(\d+)(?:-test\.(\d+))?$/.exec(v) || [0, 0, 0, 0, 0]; return [a, b, c, t ?? Infinity].map(Number); };
/** 1.10.0 is newer than 1.9.3, and 1.11.0 is newer than every test of 1.11.0. */
exports.newer = (a, b) => { const [x, y] = [parts(a), parts(b)], i = x.findIndex((n, k) => n !== y[k]); return i >= 0 && x[i] > y[i]; };
/** For people: "1.11.0, test 2". 1.12 was put right, and grew by all that was made as 1.13, and is still called 1.12; only a higher number brings it to those who have an earlier one.
   What came after that one goes on from 1.12.3, the last small number people have seen: 1.13.1 is 1.12.4, 1.13.2 is 1.12.5. */
const NAMES = { '1.12.1': '1.12', '1.12.2': '1.12', '1.12.3': '1.12', '1.13.0': '1.12' };
exports.said = (v) => { const [n, t] = v.split('-test.'); return (NAMES[n] || n.replace(/^1\.13\.(\d+)$/, (_, k) => `1.12.${+k + 3}`)) + (t ? `, test ${t}` : ''); };
