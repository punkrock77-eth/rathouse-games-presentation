// Math ladder vs the verified model.json — exact equality, plus analytic RTP.
"use strict";
const fs = require("fs");
const path = require("path");
const MATH = require("../math.js");
const model = JSON.parse(fs.readFileSync(
  path.join(process.env.HOME, "workspace/games/house-engine-draft/chimney-climb/model.json"), "utf8"));

let fails = 0;
function check(name, cond, extra) {
  console.log((cond ? "PASS" : "FAIL") + " " + name + (extra ? " — " + extra : ""));
  if (!cond) fails++;
}
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

check("rtpBp", MATH.rtpBp === model.rtpBp && MATH.rtpBp === 9741);
check("floors/tiles", MATH.floors === model.floors && MATH.tilesPerFloor === model.tilesPerFloor);
check("mode ids/order", eq(MATH.modes.map(m => m.id), model.modes.map(m => m.id)));

for (const mm of model.modes) {
  const m = MATH.modeById(mm.id);
  check(mm.id + " coalPerFloor exact", eq(m.coalPerFloor, mm.coalPerFloor));
  check(mm.id + " ladderBp exact", eq(m.ladderBp, mm.ladderBp));
  check(mm.id + " maxWinBp exact", m.maxWinBp === mm.maxWinBp &&
    m.maxWinBp === m.ladderBp[9], (m.maxWinBp / 10000) + "x");
  check(mm.id + " multipliers match model",
    mm.multipliers.every((x, i) => Math.abs(x - m.ladderBp[i] / 10000) < 1e-9));
  // Analytic RTP at every cashout floor: survival x ladder ~= 97.41%
  // (bp rounding keeps it within 0.02pp).
  let worst = 0;
  for (let f = 1; f <= 10; f++) {
    const rtp = MATH.survivalProb(m, f) * m.ladderBp[f - 1] / 10000;
    worst = Math.max(worst, Math.abs(rtp - 0.9741));
  }
  check(mm.id + " analytic RTP every floor ~= 97.41%", worst < 0.0002,
    "worst deviation " + (worst * 100).toFixed(4) + "pp");
  // Ladder strictly increasing.
  check(mm.id + " ladder increasing",
    m.ladderBp.every((v, i) => i === 0 || v > m.ladderBp[i - 1]));
}

console.log(fails === 0 ? "\nALL MATH TESTS PASS" : "\n" + fails + " FAILURES");
process.exit(fails ? 1 : 0);
