// RTP simulation per mode: fixed cashout strategies, fast PRNG (the HMAC
// stream itself is uniformity-tested in test-fairness.js). Observed RTP
// must sit within the 95% CI of 97.41% (checked at 4 sigma to be stable).
"use strict";
const MATH = require("../math.js");

let fails = 0;
function check(name, cond, extra) {
  console.log((cond ? "PASS" : "FAIL") + " " + name + (extra ? " — " + extra : ""));
  if (!cond) fails++;
}

// mulberry32
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Strategies: cash out at a floor with sane survival in each mode, plus
// a "always climb to the top" run where variance allows.
const strategies = {
  easy: [3, 6, 10],
  classic: [3, 5, 7],
  medium: [2, 4, 6],
  hard: [1, 2, 3]
};
const N = 1500000;

for (const m of MATH.modes) {
  for (const cashAt of strategies[m.id]) {
    const rnd = mulberry32(1234567 + cashAt * 977 + m.id.length * 131);
    let sum = 0, sumSq = 0;
    for (let i = 0; i < N; i++) {
      let alive = true;
      for (let f = 0; f < cashAt; f++) {
        const r = Math.floor(rnd() * 5); // uniform 0..4, coal if r < coal
        if (r < m.coalPerFloor[f]) { alive = false; break; }
      }
      const pay = alive ? m.ladderBp[cashAt - 1] / 10000 : 0;
      sum += pay; sumSq += pay * pay;
    }
    const mean = sum / N;
    const sd = Math.sqrt(sumSq / N - mean * mean);
    const se = sd / Math.sqrt(N);
    const analytic = MATH.survivalProb(m, cashAt) * m.ladderBp[cashAt - 1] / 10000;
    check(m.id + " cash@" + cashAt + " RTP in CI of 97.41%",
      Math.abs(mean - 0.9741) < 4 * se,
      "sim " + (mean * 100).toFixed(3) + "% ±" + (1.96 * se * 100).toFixed(3) +
      "pp (95% CI), analytic " + (analytic * 100).toFixed(4) + "%");
  }
}

console.log(fails === 0 ? "\nALL RTP TESTS PASS" : "\n" + fails + " FAILURES");
process.exit(fails ? 1 : 0);
