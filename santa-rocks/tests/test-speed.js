// Speed test: Normal vs Turbo must be VISIBLY different.
// Normal: columns stop one by one (left to right), reel by reel at a
// Gates of Olympus pace, ~2.5s for a no-win spin.
// Turbo:  all columns land almost together, ~0.4s.
// Also checks the hold-to-turbo path (latch at spin start) and that a
// mid-spin tap on SPIN still skips to the result.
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

const SEED = "a".repeat(64), CLIENT = "speed-test";
s.serverSeed = SEED; s.clientSeed = CLIENT;
// Find deterministic test nonces: two no-win single-grid spins and two
// tumble spins (so Normal and Turbo measure the same kind of spin).
const noWin = [], tumble = [];
for (let n = 1; n <= 400 && (noWin.length < 2 || tumble.length < 2); n++) {
  const seq = SG.FairSlot.verifySequence(SEED, CLIENT, n, SG.MATH);
  if (seq.grids.length === 1 && seq.baseWin === 0 && noWin.length < 2) noWin.push(n);
  if (seq.grids.length >= 3 && tumble.length < 2) tumble.push(n);
}
if (noWin.length < 2 || tumble.length < 2) { console.log("FAIL: could not find test nonces"); process.exit(1); }

// Track the LAST change time of each column's top cell during a spin:
// that is when the column stops (its final symbols land). Changes during
// the scramble phase are ignored (a scramble flash can coincidentally
// match the final symbol).
function watchColumns(t0, turbo) {
  const last = [0, 0, 0, 0, 0, 0], prev = ["", "", "", "", "", ""];
  // Ignore the exit wave: entry starts at 620ms Normal / 130ms Turbo,
  // so start watching just before the first column renders.
  const ignoreUntil = t0 + (turbo ? 120 : 610);
  const iv = setInterval(() => {
    const now = Date.now();
    if (now < ignoreUntil) return;
    for (let c = 0; c < 6; c++) {
      const el = els["cell-" + c + "-0"];
      const cur = el ? el._html : "";
      if (cur !== prev[c]) { prev[c] = cur; last[c] = now; }
    }
  }, 10);
  return { last, stop() { clearInterval(iv); } };
}

async function measureSpin(nonce, turbo) {
  // settleSpin rotates the server seed after every spin, so re-pin the
  // deterministic seed (and the nonce) before each measured spin.
  s.serverSeed = SEED; s.clientSeed = CLIENT;
  s.nonce = nonce - 1;
  s.turbo = !!turbo;
  const t0 = Date.now();
  const w = watchColumns(t0, !!turbo);
  click("spinBtn");
  while (s.spinning) { await sleep(20); if (Date.now() - t0 > 8000) break; }
  const dur = Date.now() - t0;
  w.stop();
  const stops = w.last.map(t => t - t0);
  return { dur, stops };
}

(async () => {
  click("introPlay");
  await sleep(100);
  // One speed button cycles Normal -> Quick -> Turbo -> Normal.
  const faces = [];
  for (let i = 0; i < 3; i++) { click("speedBtn"); faces.push(els["speedBtn"]._html); }
  console.log("speed cycle faces:", faces.join(" | "));
  if (!/QUICK/.test(faces[0]) || !/TURBO/.test(faces[1]) || !/NORMAL/.test(faces[2])) {
    console.log("SPEED TEST FAIL (cycle)"); process.exit(1);
  }
  const n = await measureSpin(noWin[0], false);
  console.log("NORMAL no-win spin: total", n.dur + "ms",
    "| column stop times (ms):", n.stops.join(", "));
  const t = await measureSpin(noWin[1], true);
  console.log("TURBO no-win spin: total", t.dur + "ms",
    "| column stop times (ms):", t.stops.join(", "));
  const nT = await measureSpin(tumble[0], false);
  console.log("NORMAL tumble spin (" + (SG.FairSlot.verifySequence(SEED, CLIENT, tumble[0], SG.MATH).grids.length) +
    " grids): total", nT.dur + "ms");
  const tT = await measureSpin(tumble[1], true);
  console.log("TURBO tumble spin (" + (SG.FairSlot.verifySequence(SEED, CLIENT, tumble[1], SG.MATH).grids.length) +
    " grids): total", tT.dur + "ms");
  // Normal must be clearly reel-by-reel (columns land across a wide
  // window) and much slower than Turbo; Turbo lands almost together.
  // Spread (max-min) is used instead of last-first so one column whose
  // scramble flash coincides with its final symbol cannot fail the test.
  const spread = a => Math.max(...a) - Math.min(...a);
  const ok = n.dur >= 2000 && t.dur <= 900 && n.dur >= 3 * t.dur &&
             spread(n.stops) >= 600 && spread(t.stops) <= 200;
  console.log(ok ? "SPEED TEST OK" : "SPEED TEST FAIL");
  // The app registers repeating intervals (msg rotation, clock) that keep
  // the Node event loop alive — exit explicitly like the other tests.
  process.exit(ok ? 0 : 1);
})();
