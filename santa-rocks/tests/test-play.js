// End-to-end test of the v3 game flow in Node with a minimal DOM stub.
// Loads math.js + fairness.js + app.js, clicks SPIN (via SlotGame.doSpin),
// waits for the animation + settle, and checks the state.
// Usage: node test-play.js
const fs = require("fs");
const path = require("path");
const dir = "/home/hatch/workspace/games/santa-rocks-v3";

function makeEl(id) {
  const el = {
    id: id || "",
    _html: "",
    _text: "",
    style: {},
    value: "",
    disabled: false,
    classList: { add() {}, remove() {}, toggle() {} },
    _listeners: {},
    addEventListener(ev, fn) { (this._listeners[ev] = this._listeners[ev] || []).push(fn); },
    appendChild() {},
    querySelectorAll() { return []; },
    set innerHTML(v) { this._html = v; },
    get innerHTML() { return this._html; },
    set textContent(v) { this._text = String(v); },
    get textContent() { return this._text; },
  };
  return el;
}

const els = {};
global.document = {
  readyState: "complete",
  getElementById(id) { return (els[id] = els[id] || makeEl(id)); },
  createElement(tag) { return makeEl(); },
  addEventListener() {},
};

eval(fs.readFileSync(path.join(dir, "math.js"), "utf8"));
eval(fs.readFileSync(path.join(dir, "fairness.js"), "utf8"));
eval(fs.readFileSync(path.join(dir, "app.js"), "utf8"));

const SlotGame = globalThis.SlotGame;
const MATH = globalThis.SANTA_ROCKS_MATH;

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function click(id) {
  const el = document.getElementById(id);
  (el._listeners["click"] || []).forEach(fn => fn.call(el, { target: el, preventDefault(){} }));
}
// Wait for a spin (and any Free Spins round it triggered) to fully
// settle. A fixed sleep is flaky: a long tumble chain or an FS trigger
// outlasts it. Click the CONGRATULATIONS banner if it is up so the FS
// round starts immediately instead of waiting for auto-dismiss.
async function waitSettled(timeoutMs) {
  const st = SlotGame.state;
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const cg = document.getElementById("congratsOverlay");
    if (cg.style.display === "flex") click("congratsOverlay");
    if (!st.spinning && st.freeSpinsLeft === 0 && !st.pendingFs) return true;
    await sleep(100);
  }
  return false;
}

(async () => {
  const s = SlotGame.state;
  console.log("initial balance:", s.balance, "bet:", s.bet, "nonce:", s.nonce);
  console.log("serverSeed set:", typeof s.serverSeed === "string" && s.serverSeed.length === 64);
  console.log("clientSeed set:", typeof s.clientSeed === "string" && s.clientSeed.length === 10);

  // Play 5 base spins (each takes ~1-3s; a long tumble chain or an FS
  // trigger takes longer, so poll until fully settled).
  for (let i = 0; i < 5; i++) {
    const before = s.balance;
    SlotGame.doSpin();
    if (!(await waitSettled(60000))) { console.log("FAIL: still spinning after spin", i + 1); process.exit(1); }
    console.log(`spin ${i + 1}: nonce=${s.nonce} balance ${before} -> ${s.balance} ` +
                `lastWin=${s.lastResult ? s.lastResult.win : "?"} ` +
                `history=${s.history.length} freeSpinsLeft=${s.freeSpinsLeft}`);
  }
  const baseSpins = s.history.filter(h => !h.isFree);
  if (baseSpins.length !== 5) { console.log("FAIL: base spins", baseSpins.length); process.exit(1); }

  // Verify the newest base spin recomputes exactly.
  const h = baseSpins[0];
  const rec = globalThis.FairSlot.verifySequence(h.serverSeed, h.clientSeed, h.nonce, MATH, !!h.ante);
  const okGrid = JSON.stringify(rec.grids[0].grid) === JSON.stringify(h.firstGrid);
  const okWin = Math.abs(rec.baseWin - h.baseWin) < 1e-9 && rec.scat === h.scat && rec.multSum === h.multSum;
  console.log("history verify (newest base spin): grid match:", okGrid, "win/scat/mult match:", okWin);
  if (!okGrid || !okWin) { console.log("FAIL: history verification"); process.exit(1); }

  console.log("PLAY TEST OK");
  process.exit(0);
})().catch(e => { console.error("FAIL:", e); process.exit(1); });
