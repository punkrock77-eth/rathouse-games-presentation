// Headless UI test of the Pragmatic-model flows: intro, buy confirm,
// triggering spin, CONGRATULATIONS overlay, FS start, spin skip.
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
(async () => {
  console.log("intro shown on load:", els["introOverlay"].style.display === "flex");
  click("introPlay");
  console.log("intro hidden after tap:", els["introOverlay"].style.display === "none");
  // Spin skip: start a spin, tap SPIN again mid-spin -> settles fast.
  click("spinBtn");
  await sleep(600);
  console.log("spinning mid-way:", s.spinning, "| spinBtn shows stop square:", els["spinBtn"].textContent === "■");
  click("spinBtn"); // skip
  await sleep(300);
  console.log("after skip: spinning=", s.spinning, "nonce=", s.nonce, "history=", s.history.length);
  if (s.spinning) { console.log("FAIL: skip did not settle"); process.exit(1); }
  // Buy Bonus flow.
  const balBefore = s.balance;
  click("buyBtn");
  console.log("buy modal opens:", els["buyModal"].style.display === "flex", "| price shown:", els["buyPrice"].textContent);
  click("buyConfirm");
  await sleep(400);
  console.log("balance deducted 2500 (100x bet 25):", s.balance === balBefore - 2500, "(bal", s.balance, ")");
  if (s.balance !== balBefore - 2500) { console.log("FAIL: buy price not 100x"); process.exit(1); }
  // Poll for the CONGRATULATIONS overlay (Skip Screens auto-dismisses it
  // after 1.6s, so catch it while it is up). A long trigger spin can take
  // a while to settle, so allow up to 20s.
  let sawCongrats = false, sawPending = null;
  for (let i = 0; i < 100; i++) {
    await sleep(200);
    if (els["congratsOverlay"].style.display === "flex") { sawCongrats = true; sawPending = s.pendingFs; break; }
    if (s.freeSpinsLeft > 0) break; // already auto-dismissed into FS
  }
  const h = s.history[0];
  console.log("buy spin recorded: trigger=", h.scat >= 3, "scat=", h.scat, "nonce=", h.nonce);
  console.log("congrats overlay seen:", sawCongrats, "| pendingFs at that moment:", sawPending);
  if (!sawCongrats || sawPending !== 15) { console.log("FAIL: congrats flow, pending=" + sawPending); process.exit(1); }
  if (h.scat < 3) { console.log("FAIL: buy spin has no scatters"); process.exit(1); }
  // Tap the banner -> Free Spins start (or it already auto-dismissed).
  click("congratsOverlay");
  await sleep(300);
  console.log("after tap: overlay hidden:", els["congratsOverlay"].style.display === "none",
    "| freeSpinsLeft:", s.freeSpinsLeft, "| buyBtn BONUS ACTIVE:", els["buyBtn"].innerHTML.includes("BONUS ACTIVE"));
  if (s.freeSpinsLeft !== 15) { console.log("FAIL: bought FS did not start with 15, left=" + s.freeSpinsLeft); process.exit(1); }
  if (s.globalMult !== 3) { console.log("FAIL: bought globalMult should start x3, got " + s.globalMult); process.exit(1); }
  if (!s.boughtFs) { console.log("FAIL: boughtFs flag not set"); process.exit(1); }
  console.log("bought round: 15 FS, globalMult x3, boughtFs on");
  await sleep(500);
  console.log("FS auto-playing (spinning):", s.spinning);
  console.log("BUY FLOW OK");
  process.exit(0);
})().catch(e => { console.error("FAIL:", e); process.exit(1); });
