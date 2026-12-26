// Cashout / bust / top flow logic through game.js, incl. error cases and
// money accounting (bet deducted by caller, payout = bet x ladder).
"use strict";
const MATH = require("../math.js");
const Fair = require("../fairness.js");
const { createGame } = require("../game.js");

let fails = 0;
function check(name, cond, extra) {
  console.log((cond ? "PASS" : "FAIL") + " " + name + (extra ? " — " + extra : ""));
  if (!cond) fails++;
}
function throws(name, fn) {
  let t = false;
  try { fn(); } catch (e) { t = true; }
  check(name, t);
}

// Find a seed/nonce with a wanted safe/bust pattern in a mode (pick sack 3).
function findNonce(mode, safeFloors, bustNext) {
  const serverSeed = "cd".repeat(32), clientSeed = "flow";
  for (let nonce = 1; nonce < 500000; nonce++) {
    let ok = true;
    for (let f = 0; f < safeFloors; f++) {
      if (Fair.deriveFloor(serverSeed, clientSeed, nonce, f, mode.coalPerFloor[f]).coal) { ok = false; break; }
    }
    if (ok && bustNext &&
        !Fair.deriveFloor(serverSeed, clientSeed, nonce, safeFloors, mode.coalPerFloor[safeFloors]).coal) ok = false;
    if (ok) return { serverSeed, clientSeed, nonce };
  }
  throw new Error("no nonce found");
}

const classic = MATH.modeById("classic");

// --- cashout after floor 1 ---
{
  const { serverSeed, clientSeed, nonce } = findNonce(classic, 1, false);
  const g = createGame(MATH, Fair);
  let balance = 10000;
  g.start("classic", 10, serverSeed, clientSeed, nonce);
  balance -= 10;
  check("commitment published at start", g.state.commitment === Fair.commitment(serverSeed));
  check("cashout value 0 before floor 1", g.cashoutValue() === 0);
  throws("cashOut before clearing a floor throws", () => g.cashOut());
  const r = g.pick(2);
  check("floor 1 safe", r.safe && g.state.clearedFloors === 1 && g.state.phase === "climbing");
  check("next multiplier is floor 2 ladder", g.nextMultiplier() === classic.ladderBp[1] / 10000);
  const payout = g.cashOut();
  balance += payout;
  check("cashout payout = bet x ladderBp[0]/10000",
    payout === Math.round(10 * classic.ladderBp[0] / 10000 * 100) / 100, "payout " + payout);
  check("phase cashout", g.state.phase === "cashout");
  check("balance accounting", balance === 10000 - 10 + payout);
  throws("pick after cashout throws", () => g.pick(0));
  throws("double cashout throws", () => g.cashOut());
}

// --- bust on floor 3 after clearing 2 ---
{
  const { serverSeed, clientSeed, nonce } = findNonce(classic, 2, true);
  const g = createGame(MATH, Fair);
  g.start("classic", 50, serverSeed, clientSeed, nonce);
  g.pick(2); g.pick(2);
  check("banked value before bust > bet", g.cashoutValue() > 50);
  const r = g.pick(2);
  check("floor 3 coal", !r.safe && g.state.phase === "bust");
  check("bust payout 0", g.state.payout === 0);
  check("cleared stays 2", g.state.clearedFloors === 2);
  check("picks recorded", JSON.stringify(g.state.picks) === "[2,2,2]");
  throws("cashOut after bust throws", () => g.cashOut());
  throws("pick after bust throws", () => g.pick(1));
}

// --- top floor auto-pays (easy) ---
{
  const easy = MATH.modeById("easy");
  const { serverSeed, clientSeed, nonce } = findNonce(easy, 10, false);
  const g = createGame(MATH, Fair);
  g.start("easy", 20, serverSeed, clientSeed, nonce);
  for (let f = 0; f < 10; f++) g.pick(2);
  check("phase top after floor 10", g.state.phase === "top");
  check("top payout = bet x maxWin", g.state.payout ===
    Math.round(20 * easy.maxWinBp / 10000 * 100) / 100, "payout " + g.state.payout);
  throws("pick after top throws", () => g.pick(0));
}

// --- hard mode big ladder + rounding ---
{
  const hard = MATH.modeById("hard");
  const { serverSeed, clientSeed, nonce } = findNonce(hard, 3, false);
  const g = createGame(MATH, Fair);
  g.start("hard", 7, serverSeed, clientSeed, nonce);
  g.pick(0); g.pick(4); g.pick(1);
  const payout = g.cashOut();
  check("hard floor 3 payout", payout === Math.round(7 * hard.ladderBp[2] / 10000 * 100) / 100,
    "payout " + payout + " (" + (hard.ladderBp[2] / 10000) + "x)");
}

// --- invalid inputs ---
{
  const g = createGame(MATH, Fair);
  throws("unknown mode throws", () => g.start("nope", 10, "ab".repeat(32), "c", 1));
  throws("zero bet throws", () => g.start("easy", 0, "ab".repeat(32), "c", 1));
  throws("pick while idle throws", () => g.pick(0));
  g.start("easy", 10, "ab".repeat(32), "c", 1);
  throws("pick out of range throws", () => g.pick(5));
  throws("negative pick throws", () => g.pick(-1));
  g.reset();
  check("reset to idle", g.state.phase === "idle" && g.state.clearedFloors === 0);
}

// --- every mode: full-climb payout equals maxWinBp at floor 10 ---
for (const m of MATH.modes) {
  const { serverSeed, clientSeed, nonce } = findNonce(m, 10, false);
  const g = createGame(MATH, Fair);
  g.start(m.id, 10, serverSeed, clientSeed, nonce);
  for (let f = 0; f < 10; f++) g.pick(2);
  check(m.id + " top payout = 10 x " + (m.maxWinBp / 10000) + "x",
    g.state.phase === "top" && g.state.payout === Math.round(10 * m.maxWinBp / 10000 * 100) / 100);
}

console.log(fails === 0 ? "\nALL FLOW TESTS PASS" : "\n" + fails + " FAILURES");
process.exit(fails ? 1 : 0);
