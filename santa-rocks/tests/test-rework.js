// Rework math test: orb tables (base 2-500, FS 2-1000, bought 1-1000),
// bought FS exactly one guaranteed orb, 1000x reachable, buy config,
// ante FS uses natural FS table, replay determinism.
const fs = require("fs");
const dir = "/home/hatch/workspace/games/santa-rocks-v3";
eval(fs.readFileSync(dir + "/math.js", "utf8"));
eval(fs.readFileSync(dir + "/fairness.js", "utf8"));
const M = globalThis.SANTA_ROCKS_MATH, F = globalThis.FairSlot;
function fail(m) { console.log("FAIL:", m); process.exit(1); }
const mean = (v, w) => v.reduce((a, x, i) => a + x * w[i], 0) / w.reduce((a, b) => a + b, 0);
if (Math.abs(mean(M.multiplierValues, M.multiplierWeights) - 4.29) > 1e-9) fail("base orb mean");
if (Math.abs(mean(M.multiplierFreeValues, M.multiplierFreeWeights) - 4.2901) > 1e-3) fail("free orb mean preserved");
if (Math.abs(mean(M.multiplierBuyValues, M.multiplierBuyWeights) - 1.2485) > 1e-3) fail("buy orb mean");
if (M.multiplierValues.at(-1) !== 500) fail("base orb max 500");
if (M.multiplierFreeValues.at(-1) !== 1000) fail("free orb max 1000");
if (M.multiplierBuyValues[0] !== 1 || M.multiplierBuyValues.at(-1) !== 1000) fail("buy orb 1-1000");
if (!(M.buyBonus.price === 100 && M.buyBonus.spins === 15 && M.buyBonus.startMult === 3 && M.buyBonus.retriggerSpins === 5)) fail("buy config");
const seed = "cd".repeat(32);
// 1000x reachable in free + buy tables via direct draws
let sawFree1000 = false, sawBuy1000 = false;
for (let d = 0; d < 400000 && !(sawFree1000 && sawBuy1000); d++) {
  if (!sawFree1000 && F.deriveMultValue(seed, "rework", 1, d, M, "free") === 1000) sawFree1000 = true;
  if (!sawBuy1000 && F.deriveMultValue(seed, "rework", 2, d, M, "buy") === 1000) sawBuy1000 = true;
}
if (!sawFree1000) fail("1000x not drawn from free table");
if (!sawBuy1000) fail("1000x not drawn from buy table");
// Bought FS: exactly one orb, value in buy table, replay identical
for (let n = 1; n <= 300; n++) {
  const s = F.verifySequence(seed, "rework", n, M, false, { freeSpin: true, bought: true });
  const vals = s.grids.at(-1).mult.flat().filter(v => v > 0);
  if (vals.length !== 1) fail("bought spin orb count " + vals.length + " nonce " + n);
  if (!M.multiplierBuyValues.includes(vals[0])) fail("bought orb value " + vals[0]);
  if (!s.guaranteed || s.guaranteed.value !== vals[0]) fail("guaranteed record");
  const s2 = F.verifySequence(seed, "rework", n, M, false, { freeSpin: true, bought: true });
  if (JSON.stringify(s.grids[0]) !== JSON.stringify(s2.grids[0])) fail("bought replay mismatch");
}
// Natural FS orbs come from free table; base orbs never exceed 500
for (let n = 1; n <= 500; n++) {
  const b = F.verifySequence(seed, "rework", n, M, false);
  b.grids.at(-1).mult.flat().forEach(v => { if (v > 500) fail("base orb >500: " + v); });
  const f = F.verifySequence(seed, "rework", n, M, true, { freeSpin: true });
  f.grids.at(-1).mult.flat().forEach(v => { if (v > 0 && !M.multiplierFreeValues.includes(v)) fail("ante FS orb not in free table: " + v); });
}
console.log("REWORK TEST OK (tables, 1000x, bought exactly-one, replay, ante FS table)");
process.exit(0);
