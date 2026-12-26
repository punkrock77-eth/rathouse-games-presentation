// Headless test of app.js game logic in Node.
// Usage: node test-app.js
const fs = require("fs");
const path = require("path");
const dir = "/home/hatch/workspace/games/santa-rocks-v3";
eval(fs.readFileSync(path.join(dir, "math.js"), "utf8"));
eval(fs.readFileSync(path.join(dir, "fairness.js"), "utf8"));
eval(fs.readFileSync(path.join(dir, "app.js"), "utf8"));
const MATH = globalThis.SANTA_ROCKS_MATH;
const SlotGame = globalThis.SlotGame;
const ORDER = MATH.symbolOrder;

// 1. evaluateGrid on a hand-built grid: 9 TREE, 8 SOCK, rest mixed.
const grid = [];
for (let r = 0; r < 5; r++) grid.push(new Array(6).fill(ORDER.indexOf("BELL")));
for (let i = 0; i < 9; i++) grid[Math.floor(i / 6)][i % 6] = ORDER.indexOf("TREE");
for (let i = 0; i < 8; i++) grid[4][i % 6] = ORDER.indexOf("SOCK");
// (overwrites some cells; recount below)
const counts = {};
grid.flat().forEach(c => { counts[c] = (counts[c] || 0) + 1; });
const ev = SlotGame.evaluateGrid(grid);
console.log("hand grid counts:", JSON.stringify(counts), "roundWin:", ev.roundWin);
// Expected: TREE count + SOCK count from the final layout; verify against paytable.
let expect = 0;
for (const code of ["TREE", "GIFT", "SNOW", "REIN", "CAND", "BELL", "FLAK", "SOCK"]) {
  const idx = ORDER.indexOf(code);
  const cnt = counts[idx] || 0;
  if (cnt >= 8) expect += MATH.paytable[code][cnt >= 12 ? 2 : (cnt >= 10 ? 1 : 0)];
}
console.log("expected roundWin:", expect, "match:", Math.abs(ev.roundWin - expect) < 1e-9);

// 2. resolveSpinSequence consistency: baseWin must equal the sum of the
//    per-snapshot round wins; spinWin must equal baseWin x mult (capped).
const seed = "0123456789abcdef".repeat(4);
let triggers = 0, multSpins = 0, checked = 0;
for (let nonce = 1; nonce <= 300; nonce++) {
  const seq = SlotGame.resolveSpinSequence(seed, "natal2026", nonce);
  let sum = 0;
  seq.grids.forEach(s => { sum += s.eval.roundWin; });
  if (Math.abs(sum - seq.baseWin) > 1e-9) {
    console.log("MISMATCH baseWin at nonce", nonce, sum, seq.baseWin);
    process.exit(1);
  }
  const factor = seq.multSum > 0 ? seq.multSum : 1;
  const expectWin = Math.min(seq.baseWin * factor, MATH.maxWinMultiplier);
  if (Math.abs(expectWin - seq.spinWin) > 1e-9) {
    console.log("MISMATCH spinWin at nonce", nonce, expectWin, seq.spinWin);
    process.exit(1);
  }
  if (seq.trigger) triggers++;
  if (seq.multSum > 0) multSpins++;
  checked++;
}
console.log(`checked ${checked} sequences: triggers=${triggers} (~1 in ${(checked / Math.max(triggers, 1)).toFixed(0)}), ` +
            `spins with a multiplier orb=${multSpins}`);
console.log("APP LOGIC OK");
