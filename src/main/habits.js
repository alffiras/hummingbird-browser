'use strict';
/* How likely it is that somebody goes back to a page they left. It is learned on this PC, in a small table of numbers: how long
   ago the page was left, whether it was the last one left, and how often they went back to it before. No address is in it.
   From that follows whether a page out of sight should stay awake (naps.js): the memory it takes until they come back is
   weighed against the wait that a sleeping page costs them then. */

const AGE = [0.5, 1, 2, 4, 8, 16, 32, 64, 240]; // minutes since it was left, up to
const FIRST = [0.5, 0.3, 0.18, 0.1, 0.06, 0.035, 0.02, 0.01, 0.005]; // the chance to go back within a minute, before anything was learned
const BEFORE = 0.35, OFTEN = [0.5, 1, 1.8]; // times that for a page left before the last one, and for one never gone back to, once, more often
const KNOWN = 4; // minutes that these guesses count for
const MUCH = 120; // minutes after which what was seen long ago begins to count less
const PRICE = 0.002; // seconds of waiting that one MB is worth for a minute

const row = (age) => { const i = AGE.findIndex((a) => age < a); return i < 0 ? AGE.length - 1 : i; };

class Habits {
  /** `kept` are the numbers from last time. */
  constructor(kept) {
    const n = AGE.length * 6;
    this.kept = Array.isArray(kept) && kept.length === n * 2 && kept.every((v) => Number.isFinite(v) && v >= 0) && kept.every((v, i) => i % 2 || v > 0) ? [...kept] : Array.from({ length: n }, (_, i) => [KNOWN, KNOWN * FIRST[Math.floor(i / 6)] * (i % 6 > 2 ? BEFORE : 1) * OFTEN[i % 3]]).flat(); // minutes seen, times gone back
  }

  at(age, rank, back) { return (row(age) * 6 + (rank > 0 ? 3 : 0) + Math.min(2, back)) * 2; }

  /** A page was out of sight for `min` more minutes. */
  stayed(age, rank, back, min) {
    const i = this.at(age, rank, back), { kept } = this;
    kept[i] += min;
    if (kept[i] > MUCH) { kept[i] /= 2; kept[i + 1] /= 2; }
  }

  /** They went back to it. */
  returned(age, rank, back) { this.kept[this.at(age, rank, back) + 1]++; }

  /** Whether a page of `mb` that takes `wait` seconds to load is worth keeping, for any stretch of time from now on. `short`: how many times more memory is worth now. */
  worth(age, rank, back, mb, wait, short = 1) {
    const cost = mb * PRICE * short;
    let here = 1, good = 0, bad = 0, from = age;
    for (let a = row(age); a < AGE.length && from < AGE.at(-1); a++) {
      const i = this.at((a ? AGE[a - 1] : 0), rank, back), chance = Math.max(1e-4, this.kept[i + 1] / this.kept[i]), gone = 1 - Math.exp(-chance * (AGE[a] - from));
      good += here * gone * wait; bad += here * cost * gone / chance;
      if (good > bad) return true;
      here *= 1 - gone; from = AGE[a];
    }
    return false;
  }
}

module.exports = { Habits };
