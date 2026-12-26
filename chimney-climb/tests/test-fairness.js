// Fairness: SHA-256/HMAC vs Node crypto, replay of sampled rounds in all
// modes (0 mismatches), cosmetic-coal consistency, draw uniformity sanity.
"use strict";
const crypto = require("crypto");
const MATH = require("../math.js");
const Fair = require("../fairness.js");
const { createGame } = require("../game.js");

let fails = 0;
function check(name, cond, extra) {
  console.log((cond ? "PASS" : "FAIL") + " " + name + (extra ? " — " + extra : ""));
  if (!cond) fails++;
}

// 1. Primitives match Node crypto exactly.
for (const s of ["", "chimney", "0123456789abcdef".repeat(4), "client:7:0"]) {
  check("sha256 " + JSON.stringify(s.slice(0, 12)),
    Fair.sha256Hex(s) === crypto.createHash("sha256").update(s).digest("hex"));
}
const seed0 = "ab".repeat(32);
check("hmac-sha256",
  Fair.hmacSha256Hex(seed0, "santa:1:0") ===
  crypto.createHmac("sha256", Buffer.from(seed0, "hex")).update("santa:1:0").digest("hex"));
check("commitment = sha256(serverSeed)", Fair.commitment(seed0) === Fair.sha256Hex(seed0));
check("randomHex 32 bytes", /^[0-9a-f]{64}$/.test(Fair.randomHex(32)));

// Deterministic PRNG for reproducible sampling.
let s = 0xC0FFEE;
function rnd() { s = (s * 1664525 + 1013904223) >>> 0; return s / 0x100000000; }
function rndHex(bytes) {
  let out = "";
  for (let i = 0; i < bytes; i++) out += Math.floor(rnd() * 256).toString(16).padStart(2, "0");
  return out;
}

// 2. Replay sampled rounds in every mode: play through game.js with a
// random cashout strategy, then verifyRound must reproduce result,
// cleared floors, payout, per-floor outcomes and cosmetic coal exactly.
let rounds = 0, mismatches = 0;
const results = { bust: 0, cashout: 0, top: 0 };
for (const m of MATH.modes) {
  for (let i = 0; i < 600; i++) {
    const serverSeed = rndHex(32);
    const clientSeed = "player-" + Math.floor(rnd() * 1e6);
    const nonce = 1 + Math.floor(rnd() * 1e6);
    const bet = [1, 10, 25, 100][Math.floor(rnd() * 4)];
    const cashAt = 1 + Math.floor(rnd() * 10); // intended cashout floor
    const game = createGame(MATH, Fair);
    game.start(m.id, bet, serverSeed, clientSeed, nonce);
    while (game.state.phase === "climbing") {
      if (game.state.clearedFloors >= cashAt) { game.cashOut(); break; }
      game.pick(Math.floor(rnd() * 5));
    }
    const st = game.state;
    const v = Fair.verifyRound(serverSeed, clientSeed, nonce, m, st.picks);
    rounds++;
    results[st.phase]++;
    const payoutFromBp = Math.round(bet * v.payoutBp / 100) / 100;
    let ok = v.result === st.phase && v.clearedFloors === st.clearedFloors &&
      payoutFromBp === st.payout && Fair.commitment(serverSeed) === st.commitment &&
      v.floors.length === st.floorResults.length;
    for (let f = 0; ok && f < v.floors.length; f++) {
      const a = v.floors[f], b = st.floorResults[f];
      ok = a.safe === b.safe && a.r === b.r && a.pick === b.pick &&
        JSON.stringify(a.coalPositions) === JSON.stringify(b.coalPositions);
    }
    if (!ok) {
      mismatches++;
      if (mismatches <= 3) console.log("  mismatch", m.id, nonce, st.phase, v.result);
    }
  }
}
check("replay " + rounds + " sampled rounds, 0 mismatches", mismatches === 0,
  JSON.stringify(results));

// 3. Cosmetic coal: right count, in range, consistent with outcome.
let cosmeticBad = 0, cosmeticChecked = 0;
for (const m of MATH.modes) {
  for (let i = 0; i < 400; i++) {
    const serverSeed = rndHex(32), clientSeed = "cos", nonce = i + 1;
    for (let f = 0; f < 10; f++) {
      const coal = m.coalPerFloor[f];
      const pick = Math.floor(rnd() * 5);
      const d = Fair.deriveFloor(serverSeed, clientSeed, nonce, f, coal);
      const set = Fair.deriveCosmeticCoal(serverSeed, clientSeed, nonce, f, coal, pick, d.coal);
      cosmeticChecked++;
      const uniq = new Set(set);
      if (set.length !== coal || uniq.size !== coal ||
          set.some(p => p < 0 || p > 4) ||
          (d.coal && !set.includes(pick)) || (!d.coal && set.includes(pick))) cosmeticBad++;
    }
  }
}
check("cosmetic coal consistent (" + cosmeticChecked + " floors)", cosmeticBad === 0);

// 4. Outcome draw uniformity: r in 0..4 roughly uniform; safe rate per
// coal count matches (5-coal)/5 within 4 sigma.
for (const coal of [1, 2, 3, 4]) {
  const N = 60000;
  let safe = 0;
  const counts = [0, 0, 0, 0, 0];
  for (let i = 0; i < N; i++) {
    const d = Fair.deriveFloor(seed0, "uniformity", i + 1, 0, coal);
    counts[d.r]++;
    if (!d.coal) safe++;
  }
  const p = (5 - coal) / 5;
  const sigma = Math.sqrt(p * (1 - p) / N);
  check("safe rate coal=" + coal + " ~= " + p,
    Math.abs(safe / N - p) < 4 * sigma, "observed " + (safe / N).toFixed(4));
  const chi = counts.reduce((acc, c) => acc + Math.pow(c - N / 5, 2) / (N / 5), 0);
  check("r uniform coal=" + coal + " (chi2 < 18.5)", chi < 18.5, "chi2=" + chi.toFixed(2));
}

console.log(fails === 0 ? "\nALL FAIRNESS TESTS PASS" : "\n" + fails + " FAILURES");
process.exit(fails ? 1 : 0);
