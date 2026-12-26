"use strict";
/* Eggs Born — original mines-style demo. Grid of eggs in nests; safe egg hatches a chick,
   trap egg hides a worm. Cash out any time after the first pick.
   Math (ours, synced to the submitted game): multiplier(k safe picks) =
   floor(0.9741 * C(N,k)/C(N-T,k) * 10000)/10000 (basis-point flooring),
   ladder stops before exceeding the 50,000x cap and the final offered
   pick auto-collects. RTP 97.41% nominal (97.4008%-97.4100% after
   flooring in the submitted setups).
   All art/code/text original; layout/mechanic genre-equivalent only. */
const RTP = 0.9741;
const CAP_MULT = 50000;
const PRESETS = { easy: .04, medium: .11, hard: .24, extreme: .41 };
const BETS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];

const $ = id => document.getElementById(id);
const fmt = n => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
const fmtMult = m => (m >= 1000 ? fmt(m) : m.toFixed(4).replace(/0+$/, "").replace(/\.$/, ".0")) + "x";

/* ---------- original SVG art ---------- */
const eggSVG = `<img src="assets/egg.webp" alt="" draggable="false">`;

const chickSVG = `<img src="assets/chick-tile.webp" alt="" draggable="false">`;

const wormSVG = `<img src="assets/worm-tile.webp" alt="" draggable="false">`;

const mascotSVG = `<img src="assets/chick-mascot.webp" alt="" draggable="false">`;

/* ---------- math ---------- */
function multFor(N, T, k) {
  if (k <= 0) return 0;
  let ratio = 1;
  for (let i = 0; i < k; i++) ratio *= (N - i) / (N - T - i);
  return Math.floor(RTP * ratio * 10000) / 10000;
}
// Ladder cap, same rule as the submitted game: the ladder stops before
// the multiplier would exceed 50,000x, and surviving the final offered
// pick auto-collects that top multiplier.
function topPick(N, T) {
  let k = 0;
  while (k < N - T && multFor(N, T, k + 1) <= CAP_MULT) k++;
  return k;
}
const topMult = (N, T) => multFor(N, T, topPick(N, T));
const riskPct = (N, T) => Math.round(T / N * 100);

/* ---------- audio (produced synth) ---------- */
let AC = null, soundOn = true;
function audio() { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === "suspended") AC.resume(); return AC; }
function tone(freq, t0, dur, type = "sine", gain = .16, slideTo) {
  if (!soundOn) return;
  const ac = audio(), o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, ac.currentTime + t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + t0 + dur);
  g.gain.setValueAtTime(0, ac.currentTime + t0);
  g.gain.linearRampToValueAtTime(gain, ac.currentTime + t0 + .012);
  g.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + t0 + dur);
  o.connect(g).connect(ac.destination); o.start(ac.currentTime + t0); o.stop(ac.currentTime + t0 + dur + .05);
}
const sfx = {
  click: () => tone(660, 0, .07, "triangle", .1),
  start: () => [523, 659, 784].forEach((f, i) => tone(f, i * .07, .16, "triangle", .13)),
  hatch: k => { const base = 620 * Math.pow(1.059, Math.min(k, 14)); tone(base, 0, .14, "sine", .16); tone(base * 1.5, .06, .18, "sine", .14); tone(1560, .02, .05, "square", .035); },
  bust: () => { tone(420, 0, .18, "sine", .18, 180); tone(300, .14, .2, "sine", .18, 120); tone(210, .3, .34, "triangle", .18, 60); tone(90, .05, .5, "sine", .14, 45); },
  cash: big => [523, 659, 784, 1047, ...(big ? [1319, 1568] : [])].forEach((f, i) => tone(f, i * .09, .3, "triangle", .15)),
  flip: i => tone(420 + (i % 8) * 40, 0, .06, "triangle", .05),
};

/* ---------- state ---------- */
const S = {
  balance: 10000, betIdx: 3, nests: 25, traps: 4, preset: null,
  playing: false, revealing: false, trapsSet: new Set(), picks: 0, bet: 0, history: [],
};
const bet = () => BETS[S.betIdx];

/* ---------- rendering ---------- */
function renderBoard() {
  const cols = Math.sqrt(S.nests), board = $("board");
  board.style.gridTemplateColumns = `repeat(${cols},1fr)`;
  board.style.setProperty("--cols", cols);
  board.classList.toggle("playing", S.playing);
  board.innerHTML = "";
  for (let i = 0; i < S.nests; i++) {
    const b = document.createElement("button");
    b.className = "tile"; b.dataset.i = i; b.style.setProperty("--i", i); b.innerHTML = eggSVG;
    b.setAttribute("aria-label", "Nest " + (i + 1));
    b.disabled = !S.playing;
    b.addEventListener("click", () => pick(i, b));
    board.appendChild(b);
  }
}
let lastBalance = null;
function renderHUD() {
  $("betVal").textContent = fmt(bet());
  const bal = $("balanceVal");
  bal.textContent = fmt(S.balance);
  if (lastBalance !== null && lastBalance !== S.balance) {
    bal.classList.remove("tick"); void bal.offsetWidth; bal.classList.add("tick");
  }
  lastBalance = S.balance;
  $("diffVal").innerHTML = `<img src="assets/worm-tile.webp" alt="Worms">x${S.traps}<img src="assets/chick-tile.webp" alt="Chicks">x${S.nests - S.traps}`;
  $("betMinus").disabled = S.playing || S.betIdx === 0;
  $("betPlus").disabled = S.playing || S.betIdx === BETS.length - 1;
  const h = $("history"); h.innerHTML = "";
  const last = S.history.slice(-6);
  for (let i = 0; i < 6; i++) {
    const chip = document.createElement("i");
    const v = last[i];
    chip.textContent = v === undefined ? "0x" : fmtMult(v);
    if (v > 0) chip.className = "win";
    h.appendChild(chip);
  }
}
function renderSettings() {
  document.querySelectorAll("#presetGrid button").forEach(b =>
    b.classList.toggle("sel", b.dataset.preset === S.preset));
  document.querySelectorAll("#nestChips button").forEach(b =>
    b.classList.toggle("sel", +b.dataset.nests === S.nests));
  document.querySelectorAll("#trapChips button").forEach(b =>
    b.classList.toggle("sel", +b.dataset.traps === S.traps));
  $("trapVal").textContent = S.traps;
  const risk = riskPct(S.nests, S.traps);
  $("riskPct").textContent = risk + "%";
  $("minWin").textContent = fmtMult(multFor(S.nests, S.traps, 1));
  $("maxWin").textContent = fmtMult(topMult(S.nests, S.traps));
  const lit = Math.max(1, Math.round(risk / 50 * 8));
  [...$("riskBar").children].forEach((seg, i) => {
    seg.className = i < lit ? "on" + Math.min(5, 1 + Math.floor(i / 8 * 5)) : "";
  });
}
function setStatus(text, mult) {
  $("statusText").textContent = text;
  const el = $("multText");
  if ((mult || "") !== el.textContent) {
    el.textContent = mult || "";
    el.classList.remove("tick"); void el.offsetWidth; el.classList.add("tick");
  }
}
function fxBurst(tile, kind) {
  const b = document.createElement("span");
  b.className = "burst " + kind;
  b.innerHTML = kind === "hatch" ? "✦ ✦ ✦" : "✦ ✦";
  tile.appendChild(b);
  setTimeout(() => b.remove(), 700);
}
function stamp(main, sub, win) {
  const el = $("stamp");
  el.className = win ? "win" : "lose";
  el.innerHTML = `<b>${main}</b>` + (sub ? `<span>${sub}</span>` : "");
  el.hidden = false;
}
let moodTimer = null;
const MOODS = ["idle", "anticipate", "hop", "celebrate", "scared"];
function mascotMood(cls, holdMs) {
  const m = $("mascot");
  clearTimeout(moodTimer);
  m.classList.remove(...MOODS); void m.offsetWidth;
  m.classList.add(cls || (S.playing ? "anticipate" : "idle"));
  if (holdMs) moodTimer = setTimeout(() => mascotMood(null), holdMs);
}

/* ---------- game flow ---------- */
function startRound() {
  if (S.playing || S.revealing) return;
  if (S.balance < bet()) { setStatus("Not enough balance — lower your bet."); return; }
  audio(); sfx.start();
  S.balance -= bet(); S.bet = bet();
  S.playing = true; S.picks = 0;
  const idx = [...Array(S.nests).keys()];
  const rnd = new Uint32Array(S.nests); crypto.getRandomValues(rnd);
  idx.sort((a, b) => rnd[a] - rnd[b]);
  S.trapsSet = new Set(idx.slice(0, S.traps));
  $("stamp").hidden = true; mascotMood("anticipate");
  renderBoard(); renderHUD();
  const btn = $("actionBtn");
  btn.textContent = "PICK AN EGG"; btn.className = "cashout"; btn.disabled = true;
  setStatus(`${S.traps} worms hiding in ${S.nests} nests. Pick an egg!`,
    "Next " + fmtMult(multFor(S.nests, S.traps, 1)));
}
function pick(i, tile) {
  if (!S.playing || tile.disabled) return;
  audio();
  if (S.trapsSet.has(i)) return bust(tile);
  S.picks++;
  tile.disabled = true; tile.classList.add("picked"); tile.innerHTML = chickSVG + `<span class="crack" aria-hidden="true"></span>`; fxBurst(tile, "hatch");
  sfx.hatch(S.picks);
  const mNow = multFor(S.nests, S.traps, S.picks);
  if (mNow >= 5) mascotMood("celebrate", 1700); else mascotMood("hop", 600);
  const m = multFor(S.nests, S.traps, S.picks);
  const safeLeft = S.nests - S.traps - S.picks;
  const btn = $("actionBtn");
  btn.disabled = false;
  btn.textContent = `CASH OUT ${fmt(Math.floor(S.bet * m * 100) / 100)}`;
  if (S.picks >= topPick(S.nests, S.traps)) return endRound(true, m, "MAX WIN!");
  setStatus(`Chick hatched! ${safeLeft} safe eggs left.`,
    fmtMult(m) + " · Next " + fmtMult(multFor(S.nests, S.traps, S.picks + 1)));
}
function bust(tile) {
  S.playing = false;
  tile.classList.add("bust"); tile.innerHTML = wormSVG; fxBurst(tile, "bust");
  sfx.bust(); mascotMood("scared", 1550);
  setStatus("A worm! Your bet is gone.", "0x");
  revealAll(tile);
  finish(0, "WORM ATTACK!", `-${fmt(S.bet)}`);
}
function cashOut() {
  if (!S.playing || S.picks === 0) return;
  const m = multFor(S.nests, S.traps, S.picks);
  endRound(true, m, m >= 10 ? "BIG WIN!" : "CASHED OUT");
}
function endRound(won, m, title) {
  S.playing = false;
  const payout = Math.floor(S.bet * m * 100) / 100;
  S.balance += payout;
  sfx.cash(m >= 10); mascotMood("celebrate", 1750);
  setStatus(`You banked ${fmtMult(m)}.`, "+" + fmt(payout));
  revealAll(null);
  finish(m, title, "+" + fmt(payout));
}
function revealAll(except) {
  S.revealing = true;
  const tiles = [...document.querySelectorAll(".tile")];
  tiles.forEach((t, n) => {
    t.disabled = true;
    if (t === except || t.classList.contains("picked")) return;
    setTimeout(() => {
      const trap = S.trapsSet.has(+t.dataset.i);
      t.classList.add("revealed"); if (trap) t.classList.add("trap");
      t.innerHTML = trap ? wormSVG : chickSVG;
      sfx.flip(n);
    }, 350 + n * 26);
  });
  setTimeout(() => { S.revealing = false; }, 350 + tiles.length * 26 + 60);
}
function finish(m, title, sub) {
  S.history.push(m);
  stamp(title, sub, m > 0);
  const btn = $("actionBtn");
  btn.textContent = "START GAME"; btn.className = ""; btn.disabled = false;
  renderHUD();
}

/* ---------- settings ---------- */
function applyPreset(name) {
  S.preset = name;
  S.traps = Math.max(1, Math.min(S.nests - 1, Math.round(S.nests * PRESETS[name])));
  syncSetup();
}
function syncSetup() {
  S.traps = Math.max(1, Math.min(S.nests - 1, S.traps));
  if (!S.playing) renderBoard();
  renderHUD(); renderSettings();
}

/* ---------- wiring ---------- */
$("mascot").innerHTML = mascotSVG;
$("splashMascot").innerHTML = mascotSVG;
$("splashStart").addEventListener("click", () => {
  audio(); sfx.start();
  const sp = $("splash");
  sp.classList.add("leaving");
  setTimeout(() => { sp.hidden = true; sp.classList.remove("leaving"); }, 230);
  mascotMood("hop", 600);
});
$("nestIcon").innerHTML = eggSVG;
$("wormIcon").innerHTML = wormSVG;
$("actionBtn").addEventListener("click", () => { S.playing ? cashOut() : startRound(); });
$("betMinus").addEventListener("click", () => { if (S.betIdx > 0) S.betIdx--; sfx.click(); renderHUD(); });
$("betPlus").addEventListener("click", () => { if (S.betIdx < BETS.length - 1) S.betIdx++; sfx.click(); renderHUD(); });
$("diffCtl").addEventListener("click", () => { if (!S.playing) { renderSettings(); $("settings").hidden = false; } });
$("rulesBtn").addEventListener("click", () => { $("rules").hidden = false; });
$("soundBtn").addEventListener("click", e => {
  soundOn = !soundOn; e.currentTarget.classList.toggle("off", !soundOn);
  if (soundOn) sfx.click();
});
document.querySelectorAll("[data-close]").forEach(b =>
  b.addEventListener("click", () => b.closest(".modal").hidden = true));
$("settingsDone").addEventListener("click", () => { $("settings").hidden = true; sfx.click(); });
document.querySelectorAll(".modal").forEach(m =>
  m.addEventListener("click", e => { if (e.target === m) m.hidden = true; }));
document.querySelectorAll("#presetGrid button").forEach(b =>
  b.addEventListener("click", () => { sfx.click(); applyPreset(b.dataset.preset); }));
document.querySelectorAll("#nestChips button").forEach(b =>
  b.addEventListener("click", () => {
    sfx.click(); S.nests = +b.dataset.nests;
    if (S.preset) applyPreset(S.preset); else syncSetup();
  }));
document.querySelectorAll("#trapChips button").forEach(b =>
  b.addEventListener("click", () => { sfx.click(); S.preset = null; S.traps = +b.dataset.traps; syncSetup(); }));
$("trapMinus").addEventListener("click", () => { sfx.click(); S.preset = null; S.traps--; syncSetup(); });
$("trapPlus").addEventListener("click", () => { sfx.click(); S.preset = null; S.traps++; syncSetup(); });

renderBoard(); renderHUD(); renderSettings();
