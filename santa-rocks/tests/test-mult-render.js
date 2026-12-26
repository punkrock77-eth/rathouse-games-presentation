// Multiplier rendering test: a real spin whose first grid contains a
// MULT orb must show the ×N badge in that cell's HTML (and the win
// message must carry the MULTIPLIER line when the orb pays).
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

const SEED = "b".repeat(64), CLIENT = "mult-test";
s.serverSeed = SEED; s.clientSeed = CLIENT;
// Find a nonce whose FIRST grid has a MULT orb AND a paying win (so the
// MULTIPLIER line must appear in the win message).
let nonce = null, multVal = 0;
for (let n = 1; n <= 500 && !nonce; n++) {
  const seq = SG.FairSlot.verifySequence(SEED, CLIENT, n, SG.MATH);
  if (seq.multSum > 0 && seq.baseWin > 0) { nonce = n; multVal = seq.multSum; }
}
if (!nonce) { console.log("FAIL: no mult+win nonce found"); process.exit(1); }
(async () => {
  click("introPlay");
  await sleep(100);
  s.turbo = true;
  s.nonce = nonce - 1;
  // Re-pin the seed (settleSpin rotates it, but this is the first spin).
  s.serverSeed = SEED;
  click("spinBtn");
  while (s.spinning) await sleep(30);
  await sleep(200);
  let badges = [];
  for (let c = 0; c < 6; c++) for (let r = 0; r < 5; r++) {
    const html = (els["cell-" + c + "-" + r] || {})._html || "";
    const m = html.match(/mult-badge tier-(low|mid|high|max)">×(\d+)</);
    if (m) badges.push("cell-" + c + "-" + r + ": ×" + m[2] + " (" + m[1] + ")");
  }
  const msgHtml = (els["message"] || {})._html || "";
  console.log("nonce", nonce, "multSum", multVal, "| badges on grid:", badges.join(", ") || "NONE");
  console.log("win message has MULTIPLIER line:", /win-mult">⭐ MULTIPLIER ×\d+/.test(msgHtml));
  const ok = badges.length > 0 && /win-mult">⭐ MULTIPLIER ×\d+/.test(msgHtml);
  console.log(ok ? "MULT RENDER OK" : "MULT RENDER FAIL");
  process.exit(ok ? 0 : 1);
})();
