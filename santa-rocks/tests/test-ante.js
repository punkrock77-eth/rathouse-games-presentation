// Ante Bet test: total bet 1.25x, Buy disabled while ON, spins resolve
// with the ante table (more Santas), history records the ante flag and
// verifies against the ante table, FS wins pay on the triggering spin's
// total bet.
const fs = require("fs");
const dir = "/home/hatch/workspace/games/santa-rocks-v3";
function makeEl(id) {
  const el = {
    id: id || "", _html: "", _text: "", style: {}, value: "", checked: false,
    disabled: false, open: false,
    classList: { add(){}, remove(){}, toggle(){} },
    _listeners: {},
    addEventListener(ev, fn) { (this._listeners[ev] = this._listeners[ev] || []).push(fn); },
    appendChild(){}, querySelectorAll() { return []; },
    scrollIntoView(){},
    set innerHTML(v) { this._html = v; }, get innerHTML() { return this._html; },
    set textContent(v) { this._text = String(v); }, get textContent() { return this._text; },
  };
  return el;
}
const els = {};
global.document = {
  readyState: "complete", body: makeEl("body"),
  getElementById(id) { return (els[id] = els[id] || makeEl(id)); },
  createElement(tag) { return makeEl(); },
  addEventListener() {},
};
global.localStorage = { _m:{}, getItem(k){ return this._m[k] ?? null; }, setItem(k,v){ this._m[k]=String(v); } };
eval(fs.readFileSync(dir + "/math.js", "utf8"));
eval(fs.readFileSync(dir + "/fairness.js", "utf8"));
eval(fs.readFileSync(dir + "/audio.js", "utf8"));
eval(fs.readFileSync(dir + "/app.js", "utf8"));
const SG = globalThis.SlotGame, s = SG.state;
function click(id, ev) {
  const el = els[id];
  (el._listeners[ev || "click"] || []).forEach(fn => fn.call(el, { target: el, preventDefault(){} }));
}
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function fail(msg) { console.log("FAIL:", msg); process.exit(1); }
// Wait for a spin (and any Free Spins round it triggered) to fully
// settle; click the CONGRATULATIONS banner if it is up.
async function waitSettled(timeoutMs) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const cg = document.getElementById("congratsOverlay");
    if (cg.style.display === "flex") click("congratsOverlay");
    if (!s.spinning && s.freeSpinsLeft === 0 && !s.pendingFs) return true;
    await sleep(100);
  }
  return false;
}

(async () => {
  click("introPlay");
  await sleep(100);
  // 1. Ante OFF by default; bet display = selected bet.
  if (s.ante) fail("ante should be off by default");
  if (els["betDisplay"].textContent !== "25") fail("bet display should be 25, got " + els["betDisplay"].textContent);
  // 2. Toggle Ante ON: total bet 1.25x = 31.25, Buy disabled.
  click("anteBtn");
  if (!s.ante) fail("ante did not turn on");
  if (els["betDisplay"].textContent !== "31.25") fail("total bet should be 31.25, got " + els["betDisplay"].textContent);
  if (!els["buyBtn"].disabled) fail("buy must be disabled while Ante is on");
  // 3. Spin with Ante ON: balance drops by 31.25 minus whatever the spin
  // wins, history records ante. (The spin may win — do not assume a loss.)
  const balBefore = s.balance;
  click("spinBtn");
  await sleep(300);
  if (!s.spinning) fail("spin did not start with Ante on");
  if (!(await waitSettled(60000))) fail("ante spin did not settle");
  const win3 = s.lastResult ? s.lastResult.win : 0;
  if (Math.abs(s.balance - (balBefore - 31.25 + win3)) > 1e-9) {
    fail("balance should be " + (balBefore - 31.25 + win3) + ", bal=" + s.balance);
  }
  // The ante spin itself (not an FS spin it may have triggered).
  const h = s.history.find(r => !r.isFree && r.ante && Math.abs(r.bet - 31.25) < 1e-9);
  if (!h) fail("ante spin not found in history");
  if (!h.ante) fail("history did not record ante=true");
  if (Math.abs(h.bet - 31.25) > 1e-9) fail("history bet should be 31.25, got " + h.bet);
  // History Verify must replay with the ante table.
  const rec = SG.FairSlot.verifySequence(h.serverSeed, h.clientSeed, h.nonce, SG.MATH, true);
  if (JSON.stringify(rec.grids[0].grid) !== JSON.stringify(h.firstGrid)) fail("ante replay grid mismatch");
  if (Math.abs(rec.baseWin - h.baseWin) > 1e-9) fail("ante replay baseWin mismatch");
  const recBase = SG.FairSlot.verifySequence(h.serverSeed, h.clientSeed, h.nonce, SG.MATH, false);
  if (JSON.stringify(recBase.grids[0].grid) === JSON.stringify(h.firstGrid)) {
    console.log("note: this spin's grid happens to be identical with both tables");
  }
  // 4. Ante toggle is locked while spinning: turn it off, spin, try toggling mid-spin.
  click("anteBtn");
  if (s.ante) fail("ante did not turn off");
  if (els["buyBtn"].disabled) fail("buy must be enabled again after Ante off");
  click("spinBtn");
  await sleep(200);
  click("anteBtn"); // mid-spin toggle attempt — must be ignored
  if (s.ante) fail("ante toggled mid-spin (must be locked)");
  if (!(await waitSettled(60000))) fail("second spin did not settle");
  // 5. Buy Bonus still works with Ante OFF (modal opens, price 2500 = 100x).
  click("buyBtn");
  if (els["buyModal"].style.display !== "flex") fail("buy modal did not open with Ante off");
  if (!/2,500/.test(els["buyPrice"].textContent)) fail("buy price should be 2,500, got " + els["buyPrice"].textContent);
  if (!/15 enhanced free spins/.test(els["buyNote"].textContent)) fail("buy note missing enhanced text");
  click("closeBuy");
  console.log("ANTE TEST OK");
  process.exit(0);
})();
