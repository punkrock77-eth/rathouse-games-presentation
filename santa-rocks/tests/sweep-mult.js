// Sweep the MULT cell weight: report base RTP + orb-spin rate.
// MULT weight rises, SOCK falls by the same amount (total stays 10000).
const fs = require("fs");
const dir = "/home/hatch/workspace/games/santa-rocks-v3";
eval(fs.readFileSync(dir + "/math.js", "utf8"));
eval(fs.readFileSync(dir + "/fairness.js", "utf8"));
const MATH0 = JSON.parse(JSON.stringify(globalThis.MATH));
function monteCarlo(multW, spins, seed) {
  const m = JSON.parse(JSON.stringify(MATH0));
  m.cellWeights["MULT"] = multW;
  m.cellWeights["SOCK"] = MATH0.cellWeights["SOCK"] - (multW - MATH0.cellWeights["MULT"]);
  let totalWin = 0, totalBet = 0, orbSpins = 0, fsTriggers = 0, spinsDone = 0;
  const rng = mulberry(seed);
  function mulberry(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  for (let i = 0; i < spins; i++) {
    const seq = globalThis.FairSlot.evaluateSequence(
      globalThis.FairSlot.deriveSequence(m, "sweep", "x", i + 1, false), m);
    totalBet += 25; totalWin += seq.spinWin * 25;
    if (seq.multSum > 0) orbSpins++;
    if (seq.trigger) fsTriggers++;
    spinsDone++;
  }
  return { rtp: (totalWin / totalBet) * 100, orbRate: (orbSpins / spinsDone) * 100, fsRate: (fsTriggers / spinsDone) * 100 };
}
const weights = process.argv.slice(2).map(Number);
for (const w of weights) {
  const r = monteCarlo(w, 200000, 777);
  console.log("MULT=" + w + " -> base RTP " + r.rtp.toFixed(2) + "%, orb-spin rate " + r.orbRate.toFixed(2) + "%, FS trigger " + r.fsRate.toFixed(3) + "%");
}
