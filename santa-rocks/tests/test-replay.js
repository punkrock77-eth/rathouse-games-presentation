// Node cross-check: replay the same spin sequences as verify-rtp.py [3b]
// and print them for comparison. Usage: node test-replay.js
const fs = require("fs");
const path = require("path");
const dir = "/home/hatch/workspace/games/santa-rocks-v3";
eval(fs.readFileSync(path.join(dir, "math.js"), "utf8"));
eval(fs.readFileSync(path.join(dir, "fairness.js"), "utf8"));
const MATH = globalThis.SANTA_ROCKS_MATH;
const FairSlot = globalThis.FairSlot;

function gridText(grid) {
  const names = { SCAT: "🎅", MULT: "⭐", TREE: "🌲", GIFT: "🎁", SNOW: "⛄",
                  REIN: "🦌", CAND: "🍬", BELL: "🔔", FLAK: "❄️", SOCK: "🧦" };
  return grid.map(row => row.map(c => names[MATH.symbolOrder[c]]).join(" ")).join("\n");
}

for (const [seed, client, nonce] of [
  ["0123456789abcdef".repeat(4), "natal2026", 7],
  ["ff".repeat(32), "santa", 1],
]) {
  // First draws (must match Python [3] test vectors)
  const cells = [];
  for (let d = 0; d < 6; d++) cells.push(MATH.symbolOrder[FairSlot.deriveCell(seed, client, nonce, d, MATH)]);
  const mults = [];
  for (let d = 0; d < 3; d++) mults.push(FairSlot.deriveMultValue(seed, client, nonce, d, MATH));
  console.log(`serverSeed=${seed.slice(0, 16)}... client=${client} nonce=${nonce}`);
  console.log("  first 6 cell draws :", JSON.stringify(cells));
  console.log("  first 3 mult draws :", JSON.stringify(mults));
  const rep = FairSlot.verifySequence(seed, client, nonce, MATH);
  console.log(`  replay: drawsUsed=${rep.drawsUsed} tumbleGrids=${rep.grids.length - 1} ` +
              `baseWin=${rep.baseWin} scat=${rep.scat} multSum=${rep.multSum} ` +
              `spinWin=${rep.spinWin} trigger=${rep.trigger}`);
  console.log("  initial grid:\n" + gridText(rep.grids[0].grid).split("\n").map(l => "    " + l).join("\n"));
}
console.log("NODE REPLAY OK");
