// ============================================================================
// Santa Rocks v3 — GAME LOGIC + UI (app.js)
// ----------------------------------------------------------------------------
// 6x5 PAYS-ANYWHERE slot (Sweet Bonanza / Gates of Olympus style).
// Pure win evaluation mirrors the Python verifier (verify-rtp.py) EXACTLY:
//   - 8+ of a regular symbol anywhere pays its tier (8-9 / 10-11 / 12+);
//   - winning symbols tumble away, fresh cells drop in, until no win;
//   - SCATTER and MULTIPLIER cells never tumble away;
//   - base game: spin win = base win x (sum of multiplier values) if any
//     orb is present, else x1; free spins: the orb sum of each spin is
//     ADDED to a global multiplier that persists for the whole round and
//     each free spin's win is multiplied by that global total;
//   - 3+ Santa = 10 Free Spins, 3+ Santa in Free Spins = +5 spins;
//   - orbs: base 2x-500x, free spins 2x-1000x (mean preserved);
//   - Buy Bonus 100x: triggering spin + 15 enhanced free spins, global
//     multiplier starts at x3, one guaranteed orb (1x-1000x) per bought
//     spin, retrigger +5 with the enhancement persisting;
//   - Ante Bet is demo-only (not in the House bundle); ante free spins
//     use the natural free-spin orb table;
//   - 50000x cap per spin (base) and per round (free spins).
// The whole spin sequence is derived from the provably-fair seeds with
// FairSlot.verifySequence() (fairness.js) — the game never uses
// Math.random() for outcomes (only for the scramble animation and the
// decorative snowfall). Exported for headless testing in Node.
//
// Provably-fair flow (one serverSeed per spin):
//   load      -> new serverSeed, commitment = SHA-256(serverSeed) shown
//   SPIN      -> sequence = HMAC-SHA256 draws (clientSeed:nonce:drawIndex)
//   settle    -> serverSeed is revealed in the spin history, a fresh
//                serverSeed is generated and its commitment shown.
// ============================================================================

(function (root) {
  "use strict";

  var MATH = root.SANTA_ROCKS_MATH;
  // Bundle art (premium flat illustration, WebP) — same assets as the
  // House bundle so the demo feels like the shipped game.
  var SYM_IMG = {
    SCAT: "assets/scat.webp", MULT: "assets/orb-low.webp", TREE: "assets/tree.webp",
    GIFT: "assets/gift.webp", SNOW: "assets/snow.webp", REIN: "assets/rein.webp",
    CAND: "assets/cand.webp", BELL: "assets/bell.webp", FLAK: "assets/flak.webp",
    SOCK: "assets/sock.webp"
  };
  // Orb presentation tiers, same mapping as the bundle: low 1-5 (bought
  // guaranteed orbs start at 1x), mid 6-25, high 50-250, max 500-1000.
  var ORB_TIERS = [
    { max: 5, name: "low", img: "assets/orb-low.webp" },
    { max: 25, name: "mid", img: "assets/orb-mid.webp" },
    { max: 250, name: "high", img: "assets/orb-high.webp" },
    { max: Infinity, name: "max", img: "assets/orb-max.webp" }
  ];
  function orbTier(v) {
    for (var i = 0; i < ORB_TIERS.length; i++) if (v <= ORB_TIERS[i].max) return ORB_TIERS[i];
    return ORB_TIERS[ORB_TIERS.length - 1];
  }
  // Produced-audio hook (audio.js adapter over audio/santa-audio.js).
  function sfx(name, detail) {
    if (AudioEngine && AudioEngine.play) AudioEngine.play(name, detail || {});
  }
  function symImg(code, multValue) {
    var src = (code === "MULT" && multValue > 0) ? orbTier(multValue).img : SYM_IMG[code];
    return '<img class="sym-img" draggable="false" src="' + src +
      '" alt="' + MATH.symbols[code].name_en + '">';
  }
  var FairSlot = root.FairSlot;
  var AudioEngine = root.AudioEngine || null;

  var COLS = MATH.cols, ROWS = MATH.rows;
  var REGULAR = ["TREE", "GIFT", "SNOW", "REIN", "CAND", "BELL", "FLAK", "SOCK"];
  var ORDER = MATH.symbolOrder;

  // --------------------------------------------------------------------------
  // Pure logic (no DOM)
  // --------------------------------------------------------------------------

  // Count symbols on a grid (grid = [row][col] of symbol indices) and
  // return { counts, roundWin, winners } where winners is a Set of symbol
  // indices paying this round. Mirrors verify-rtp.py exactly.
  function evaluateGrid(grid) {
    var counts = {};
    for (var i = 0; i < ORDER.length; i++) counts[i] = 0;
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) counts[grid[r][c]]++;
    }
    var roundWin = 0;
    var winners = {};
    REGULAR.forEach(function (code) {
      var idx = ORDER.indexOf(code);
      var cnt = counts[idx];
      if (cnt >= 8) {
        var tier = cnt >= 12 ? 2 : (cnt >= 10 ? 1 : 0);
        roundWin += MATH.paytable[code][tier];
        winners[idx] = true;
      }
    });
    return { counts: counts, roundWin: roundWin, winners: winners };
  }

  // Resolve one spin sequence from its seeds. Returns everything the UI
  // needs. In free spins the caller applies the global multiplier to
  // baseWin (see settleSpin); seq.spinWin is the BASE-game win
  // (baseWin x spin multiplier, capped).
  function resolveSpinSequence(serverSeed, clientSeed, nonce, ante, opts) {
    var seq = FairSlot.verifySequence(serverSeed, clientSeed, nonce, MATH, ante, opts);
    seq.grids.forEach(function (snap) {
      snap.eval = evaluateGrid(snap.grid);
    });
    return seq;
  }

  // --------------------------------------------------------------------------
  // Game state
  // --------------------------------------------------------------------------
  var state = {
    balance: MATH.startBalance,
    bet: 25,
    // Ante Bet (ala Gates Double Chance): ON = every spin costs
    // 1.25x the selected bet and Santa scatters land more often.
    ante: false,
    // Total bet of the spin that triggered the current Free Spins round
    // (FS wins are paid on that bet; the toggle is locked mid-round).
    fsBet: 25,
    nonce: 0,
    serverSeed: null,
    clientSeed: null,
    spinning: false,
    auto: false,
    autoRemaining: 0,
    autoStartBalance: 0,
    turbo: false,
    quick: false,
    holdTurbo: false,
    // Speed latched when a spin starts, so a spin keeps one speed from
    // start to settle even if the toggle is released mid-spin.
    spinSpeed: "normal",
    skipScreens: true,
    sfxOn: true,
    musicOn: true,
    batterySaver: false,
    // Buy Bonus: true while the paid triggering spin is in flight.
    buySpin: false,
    // Bought enhanced round in progress (15 FS, x3 start, guaranteed
    // orb per spin; persists through retriggers).
    boughtFs: false,
    pendingBought: false,
    // Free Spins waiting for the CONGRATULATIONS tap (or auto-dismiss
    // when Skip Screens is on).
    pendingFs: null,
    freeSpinsLeft: 0,
    freeSpinsTotal: 0,
    freeSpinsWin: 0,
    globalMult: 0,
    lastResult: null,
    history: []
  };

  function newServerSeed() {
    state.serverSeed = FairSlot.randomHex(32);
    return state.serverSeed;
  }
  function randomClientSeed() {
    return FairSlot.randomHex(5);
  }

  // --------------------------------------------------------------------------
  // DOM / UI (skipped when loaded in Node for headless testing)
  // --------------------------------------------------------------------------
  var $ = function (id) { return document.getElementById(id); };

  function fmt(n) {
    return (Math.round(n * 100) / 100).toLocaleString("en-US");
  }

  // What one spin actually costs: the selected bet, x1.25 while Ante Bet
  // is on. Every balance check, deduction, win and cap uses this (or
  // state.fsBet inside a Free Spins round).
  function totalBet() {
    return state.bet * (state.ante ? MATH.anteBetMultiplier : 1);
  }

  // Keep the body speed class in sync with the live speed: while a spin
  // is running it follows the latched spinSpeed, otherwise the toggles.
  function syncSpeedClass() {
    var bd = (typeof document !== "undefined") ? document.body : null;
    if (!bd || !bd.classList) return;
    var s = state.spinning ? state.spinSpeed
      : ((state.turbo || state.holdTurbo) ? "turbo" : (state.quick ? "quick" : "normal"));
    bd.classList.toggle("turbo", s === "turbo");
    bd.classList.toggle("quick", s === "quick");
  }

  function renderBalance() {
    if (!$("balance")) return;
    $("balance").textContent = fmt(state.balance);
    if (typeof document !== "undefined" && document.body && document.body.classList) {
      document.body.classList.toggle("spinning", !!state.spinning);
    }
    // The bet shown is the TOTAL bet (what one spin costs): the selected
    // bet, x1.25 while Ante Bet is on.
    $("betDisplay").textContent = fmt(totalBet());
    var sbv = $("setBetValue");
    if (sbv) sbv.textContent = fmt(totalBet());
    var spinBtn = $("spinBtn");
    // Pragmatic: during a spin the spin button becomes a red square
    // (stop / skip) and stays tappable — it never disables mid-spin.
    spinBtn.disabled = (!state.spinning && state.freeSpinsLeft > 0) ||
      (state.freeSpinsLeft === 0 && state.balance < totalBet());
    if (state.spinning) {
      spinBtn.textContent = "■";
      spinBtn.classList.add("stop");
    } else {
      spinBtn.classList.remove("stop");
      spinBtn.textContent = "↻";
    }
    syncSpeedClass();
    var autoBtn = $("autoBtn");
    if (autoBtn) {
      // Round icon button, ala Gates: while running it shows the spins left.
      autoBtn.innerHTML = state.auto
        ? "<b>" + (state.autoRemaining === Infinity ? "∞" : String(state.autoRemaining)) + "</b><span>AUTO</span>"
        : "⟳<span>AUTO</span>";
      autoBtn.classList.toggle("active", state.auto);
    }
    // One compact speed button cycles Normal > Quick > Turbo; its
    // arrows + label always show the current state.
    var speedBtn = $("speedBtn");
    if (speedBtn) {
      var curSpeed = currentSpeed();
      var speedFace = { normal: ["›", "NORMAL"], quick: ["››", "QUICK"], turbo: ["›››", "TURBO"] }[curSpeed];
      speedBtn.innerHTML = speedFace[0] + "<span>" + speedFace[1] + "</span>";
      speedBtn.classList.toggle("active", curSpeed !== "normal");
      if (speedBtn.setAttribute) {
        speedBtn.setAttribute("data-speed", curSpeed);
        speedBtn.setAttribute("aria-label", "Spin speed: " + speedFace[1] + ". Tap to change.");
      }
    }
    var anteBtn = $("anteBtn");
    if (anteBtn) {
      // The Ante Bet pill is locked while a spin or a Free Spins round
      // is running — one round, one table.
      anteBtn.disabled = state.spinning || state.freeSpinsLeft > 0;
      anteBtn.classList.toggle("active", state.ante);
      anteBtn.innerHTML = state.ante
        ? "👑<span>ANTE BET<br>ON • 1.25x</span>"
        : "👑<span>ANTE<br>BET</span>";
    }
    var buyBtn = $("buyBtn");
    if (buyBtn) {
      // Gates rule: the Buy button is inert while Ante Bet (Double
      // Chance) is ON. Pragmatic shows "BONUS ACTIVE" on the buy plaque
      // while the feature is running.
      buyBtn.disabled = state.spinning || state.freeSpinsLeft > 0 ||
        state.balance < MATH.buyBonus.price * state.bet || state.ante;
      buyBtn.classList.toggle("locked", state.ante);
      buyBtn.innerHTML = state.freeSpinsLeft > 0
        ? "💎<span>BONUS<br>ACTIVE</span>"
        : "💎<span>BUY<br>BONUS</span>";
    }
    var fs = $("fsBanner");
    if (state.freeSpinsLeft > 0 || state.freeSpinsTotal > 0) {
      fs.style.display = "block";
      fs.textContent = "🎅 FREE SPINS — " + state.freeSpinsLeft + " of " +
        state.freeSpinsTotal + " left • ⭐ Total Multiplier ×" + state.globalMult +
        " • FS win so far: " + fmt(state.freeSpinsWin);
    } else {
      fs.style.display = "none";
    }
    $("commitment").textContent = FairSlot.commitment(state.serverSeed) +
      (FairSlot.randomHex.usedFallback
        ? "  ⚠️ WARNING: seed generated without WebCrypto (Math.random) — not safe for audit"
        : "");
    $("nonceDisplay").textContent = String(state.nonce);
    $("clientSeedInput").value = state.clientSeed;
  }

  function cellEl(col, row) {
    return $("cell-" + col + "-" + row);
  }

  function cellHtml(code, multValue) {
    var html = symImg(code, multValue);
    if (code === "MULT" && multValue > 0) {
      html += '<span class="mult-badge tier-' + orbTier(multValue).name + '">×' + multValue + "</span>";
    }
    // The scatter portrait carries its SCATTER ribbon, like the
    // reference game's scatter (Zeus face + "SCATTER" across it).
    if (code === "SCAT") html += '<span class="scat-label">SCATTER</span>';
    return html;
  }

  // ------------------------------------------------------------------------
  // REEL FEEL (presentation only — never touches outcomes/math), aligned
  // to observed Gates of Olympus normal spin: old symbols clear downward
  // in a left-to-right wave, entry overlaps exit with the board briefly
  // almost empty, columns stagger ~140ms, symbols land bottom-to-top
  // ~70ms apart, crisp symbols (no blur/stretch/squash/dust/shake), one
  // fast ease-in drop + tiny settle. Idle symbols static; anticipation
  // audio-only. Normal no-win ~2.05s, quick ~1.09s, turbo ~0.53s.
  // Win tiers by spin win x bet: NICE >=10, BIG >=25, SUPER >=50,
  // EPIC >=100, MAX only at the 50,000x cap.
  // ------------------------------------------------------------------------
  var REEL_FEEL = {
    normal: { exitDurMs: 330, exitColStepMs: 55, exitRowStepMs: 25,
      entryStartMs: 620, colStepMs: 140, rowStepMs: 70, fallMs: 450,
      refillEntryMs: 80, winBeatMs: 180, winHoldMs: 650, tumbleOutMs: 180,
      finalHoldMs: 120, countMs: 650 },
    quick: { exitDurMs: 190, exitColStepMs: 30, exitRowStepMs: 12,
      entryStartMs: 300, colStepMs: 70, rowStepMs: 35, fallMs: 300,
      refillEntryMs: 40, winBeatMs: 90, winHoldMs: 340, tumbleOutMs: 100,
      finalHoldMs: 80, countMs: 400 },
    turbo: { exitDurMs: 110, exitColStepMs: 14, exitRowStepMs: 6,
      entryStartMs: 130, colStepMs: 30, rowStepMs: 15, fallMs: 190,
      refillEntryMs: 20, winBeatMs: 40, winHoldMs: 170, tumbleOutMs: 60,
      finalHoldMs: 50, countMs: 220 }
  };
  var WIN_TIERS = [
    { min: 100, name: "EPIC WIN", cls: "epic", dur: 1900, particles: 64 },
    { min: 50, name: "SUPER WIN", cls: "super", dur: 1500, particles: 44 },
    { min: 25, name: "BIG WIN", cls: "big", dur: 1200, particles: 30 },
    { min: 10, name: "NICE WIN", cls: "nice", dur: 900, particles: 18 }
  ];
  function winTierFor(mult, capped) {
    if (capped) return { name: "MAX WIN", cls: "max", dur: 2400, particles: 90 };
    for (var i = 0; i < WIN_TIERS.length; i++) {
      if (mult >= WIN_TIERS[i].min) return WIN_TIERS[i];
    }
    return null;
  }
  function feelSpeed() {
    return state.spinning ? state.spinSpeed
      : ((state.turbo || state.holdTurbo) ? "turbo" : (state.quick ? "quick" : "normal"));
  }
  function feelProfile() { return REEL_FEEL[feelSpeed()] || REEL_FEEL.normal; }
  function motionReduced() {
    if (state.batterySaver) return true;
    try {
      return typeof window !== "undefined" && !!window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch (e) { return false; }
  }
  function setVar(el, name, value) {
    if (!el || !el.style) return;
    if (el.style.setProperty) el.style.setProperty(name, value);
    else el.style[name] = value;
  }
  // Per-cell landing vars for the cellLand keyframes: delay shrinks
  // with row index so the bottom symbol (r = ROWS-1) starts/lands
  // first and the top symbol last (Gates bottom-to-top wave); travel
  // is from above the
  // board (new symbols) or from the survivor's old row (refills).
  function setLandVars(cell, c, r, profile, opts) {
    var delay = (ROWS - 1 - r) * profile.rowStepMs;
    var dur = profile.fallMs;
    var travel = (opts && opts.travelPct != null) ? opts.travelPct : -620;
    setVar(cell, "--delay", delay + "ms");
    setVar(cell, "--dur", dur + "ms");
    setVar(cell, "--travel", travel + "%");
    return { delay: delay, dur: dur, landMs: delay + dur };
  }

  // --- Particle layer (snow dust on landing, sparks on wins) -------------
  var fxLayerEl = null, fxCount = 0, fxGen = 0;
  var FX_MAX = 90;
  function ensureFxLayer() {
    if (fxLayerEl) return fxLayerEl;
    fxLayerEl = $("fxLayer");
    if (!fxLayerEl && typeof document !== "undefined" && document.createElement) {
      fxLayerEl = document.createElement("div");
      fxLayerEl.className = "fx-layer";
      var host = $("machine") || $("reels");
      if (host && host.appendChild) host.appendChild(fxLayerEl);
    }
    return fxLayerEl;
  }
  function clearFx() {
    fxGen++;
    fxCount = 0;
    var layer = ensureFxLayer();
    if (layer) layer.innerHTML = "";
  }
  // x/y are % of the reels box. Decorative only; capped, pointer-events
  // none, transform/opacity via WAAPI, self-removing.
  function spawnParticles(x, y, count, kind, power) {
    if (count <= 0 || motionReduced()) return;
    var layer = ensureFxLayer();
    if (!layer || !layer.appendChild || typeof document === "undefined") return;
    count = Math.min(count, FX_MAX - fxCount);
    var gen = fxGen;
    for (var i = 0; i < count; i++) {
      (function () {
        var p = document.createElement("span");
        p.className = "fx-puff" + (kind === "spark" ? " fx-spark" : "");
        var size = (kind === "spark" ? 4 : 6) + Math.random() * 7;
        p.style.left = x + "%";
        p.style.top = y + "%";
        p.style.width = size.toFixed(0) + "px";
        p.style.height = size.toFixed(0) + "px";
        layer.appendChild(p);
        fxCount++;
        var ang = Math.random() * Math.PI * 2;
        var dist = (16 + Math.random() * 36) * (power || 1);
        var dx = Math.cos(ang) * dist;
        var dy = Math.sin(ang) * dist * 0.5 - 10 * (power || 1);
        var dur = 480 + Math.random() * 280;
        var done = false;
        function cleanup() {
          if (done) return;
          done = true;
          if (p.remove) p.remove();
          if (gen === fxGen) fxCount = Math.max(0, fxCount - 1);
        }
        if (p.animate) {
          var anim = p.animate([
            { transform: "translate(-50%,-50%) scale(.6)", opacity: 0.95 },
            { transform: "translate(calc(-50% + " + (dx * 0.7).toFixed(0) + "px), calc(-50% + " +
                (dy - 8).toFixed(0) + "px)) scale(1.15)", opacity: 0.7, offset: 0.55 },
            { transform: "translate(calc(-50% + " + dx.toFixed(0) + "px), calc(-50% + " +
                (dy + 18).toFixed(0) + "px)) scale(1.5)", opacity: 0 }
          ], { duration: dur, easing: "cubic-bezier(.17,.67,.35,1)", fill: "forwards" });
          if (anim) anim.onfinish = cleanup;
        }
        setTimeout(cleanup, dur + 90);
      })();
    }
  }

  // --- Board / hero micro-reactions (one-shot, then still) ---------------
  var heroTimer = null, machineTimer = null;
  function heroReact(kind) {
    var hero = $("heroSanta");
    if (!hero || !hero.classList || motionReduced()) return;
    ["spin", "scatter", "win", "feature", "wave"].forEach(function (k) {
      hero.classList.remove("hero-react-" + k);
    });
    void hero.offsetWidth;
    hero.classList.add("hero-react-" + kind);
    if (heroTimer) clearTimeout(heroTimer);
    heroTimer = setTimeout(function () {
      hero.classList.remove("hero-react-" + kind);
      heroTimer = null;
    }, kind === "feature" ? 1100 : kind === "wave" ? 1300 : 700);
  }
  function machineImpact(kind) {
    var m = $("machine");
    if (!m || !m.classList || motionReduced()) return;
    ["scatter", "orb", "big"].forEach(function (k) {
      m.classList.remove("impact-" + k);
    });
    void m.offsetWidth;
    m.classList.add("impact-" + kind);
    if (machineTimer) clearTimeout(machineTimer);
    machineTimer = setTimeout(function () {
      m.classList.remove("impact-" + kind);
      machineTimer = null;
    }, 340);
  }

  // --- Scatter anticipation: visual + audio (Phase 2, synced with the
  // bundle): frame glow, Santa leans in, riser plays ------------------
  var anticipationAudioOn = false;
  function startAnticipationFx() {
    var m = $("machine"), hero = $("heroSanta");
    if (m && m.classList) m.classList.add("anticipating");
    if (hero && hero.classList) hero.classList.add("hero-anticipate");
    if (AudioEngine && AudioEngine.startAnticipation && !anticipationAudioOn) {
      anticipationAudioOn = true;
      AudioEngine.startAnticipation();
    }
  }
  function stopAnticipationFx() {
    var m = $("machine"), hero = $("heroSanta");
    if (m && m.classList) m.classList.remove("anticipating");
    if (hero && hero.classList) hero.classList.remove("hero-anticipate");
    if (anticipationAudioOn && AudioEngine && AudioEngine.stopAnticipation) {
      AudioEngine.stopAnticipation();
    }
    anticipationAudioOn = false;
  }
  function clearFeelState() {
    stopAnticipationFx();
    clearFx();
    hideWinStamp();
    if (heroTimer) { clearTimeout(heroTimer); heroTimer = null; }
    if (machineTimer) { clearTimeout(machineTimer); machineTimer = null; }
    var hero = $("heroSanta");
    if (hero && hero.classList) {
      ["spin", "scatter", "win", "feature", "wave"].forEach(function (k) {
        hero.classList.remove("hero-react-" + k);
      });
    }
    var m = $("machine");
    if (m && m.classList) {
      ["scatter", "orb", "big"].forEach(function (k) {
        m.classList.remove("impact-" + k);
      });
    }
  }

  function clearCellTransient(cell) {
    cell.classList.remove("win-cell");
    cell.classList.remove("dim-cell");
    cell.classList.remove("no-pop");
    cell.classList.remove("tumble-out");
    cell.classList.remove("drop-out");
    cell.classList.remove("spinning");
  }

  // Win presentation (Phase 2, synced with the bundle): winners pulse
  // inside fiery outlines, non-winners dim so the win explains itself.
  function applyWinPresentation(grid, highlight, instant) {
    var hasWin = false, i;
    if (highlight) {
      for (i in highlight) if (highlight[i]) { hasWin = true; break; }
    }
    var winIdx = 0;
    for (var c = 0; c < COLS; c++) {
      for (var r = 0; r < ROWS; r++) {
        var cell = cellEl(c, r);
        var isWin = hasWin && highlight[grid[r][c]];
        cell.classList.remove("win-cell");
        cell.classList.remove("dim-cell");
        cell.classList.remove("no-pop");
        if (isWin) { cell.classList.add("win-cell"); winIdx++; }
        else if (hasWin && ORDER[grid[r][c]] !== "SCAT" && ORDER[grid[r][c]] !== "MULT") {
          cell.classList.add("dim-cell");
        }
      }
    }
    return winIdx;
  }

  // Instant final grid (skip path): no landing animation at all.
  function renderGrid(grid, multValues, highlight) {
    for (var c = 0; c < COLS; c++) {
      for (var r = 0; r < ROWS; r++) {
        var cell = cellEl(c, r);
        var code = ORDER[grid[r][c]];
        cell.innerHTML = cellHtml(code, multValues ? multValues[r][c] : 0);
        clearCellTransient(cell);
        cell.classList.remove("land");
        cell.classList.remove("scat-cell");
        cell.classList.remove("mult-cell");
        if (code === "SCAT") cell.classList.add("scat-cell");
        if (code === "MULT") cell.classList.add("mult-cell");
        cell.title = MATH.symbols[code].name_en;
      }
    }
    applyWinPresentation(grid, highlight, true);
  }

  // Render ONE column of a grid snapshot. On refills every cell is
  // re-rendered: new symbols fall from above the board, survivors drop
  // from their previous row into the gaps (opts.sourceRows maps dest
  // row -> source row, null for new). Returns landing info + events so
  // sound and big-orb markers sync to actual landings.
  function renderColumn(c, grid, multValues, prevGrid, opts) {
    var profile = feelProfile();
    var refill = !!(opts && opts.refill);
    var info = { maxLandMs: 0, bottomLandMs: 0, scatCells: [], orbCells: [], events: [], changed: 0 };
    for (var r = 0; r < ROWS; r++) {
      var cell = cellEl(c, r);
      var code = ORDER[grid[r][c]];
      var sourceRow = opts && opts.sourceRows ? opts.sourceRows[r] : null;
      var survivor = refill && sourceRow != null;
      var moved = !refill || !survivor || sourceRow !== r;
      clearCellTransient(cell);
      cell.classList.remove("orb-hit");
      if (moved) {
        cell.innerHTML = cellHtml(code, multValues ? multValues[r][c] : 0);
        var travelPct = survivor ? -(r - sourceRow) * 112 : -620;
        var land = setLandVars(cell, c, r, profile, { travelPct: travelPct });
        if (land.landMs > info.maxLandMs) info.maxLandMs = land.landMs;
        if (land.landMs > info.bottomLandMs) info.bottomLandMs = land.landMs;
        cell.classList.remove("land");
        void cell.offsetWidth;
        cell.classList.add("land");
        info.changed++;
        if (code === "SCAT") { info.scatCells.push(r); info.events.push({ kind: "scatter", r: r, at: land.landMs }); }
        if (code === "MULT" && multValues && multValues[r][c] > 0) {
          info.orbCells.push(r);
          info.events.push({ kind: "orb", r: r, at: land.landMs, value: multValues[r][c] });
        }
      } else if (r === ROWS - 1) {
        info.bottomLandMs = profile.fallMs;
      }
      cell.classList.remove("scat-cell");
      cell.classList.remove("mult-cell");
      if (code === "SCAT") cell.classList.add("scat-cell");
      if (code === "MULT") cell.classList.add("mult-cell");
      cell.title = MATH.symbols[code].name_en;
    }
    return info;
  }

  function clearLandColumn(c) {
    for (var r = 0; r < ROWS; r++) cellEl(c, r).classList.remove("land");
  }

  // Old symbols clear downward, bottom row first within the column;
  // columns are scheduled left-to-right by the caller.
  function dropOutColumn(c) {
    var profile = feelProfile();
    for (var r = 0; r < ROWS; r++) {
      var cell = cellEl(c, r);
      cell.classList.remove("spinning");
      cell.classList.remove("win-cell");
      cell.classList.remove("dim-cell");
      cell.classList.remove("land");
      setVar(cell, "--out-delay", ((ROWS - 1 - r) * profile.exitRowStepMs) + "ms");
      setVar(cell, "--out-dur", profile.exitDurMs + "ms");
      cell.classList.remove("drop-out");
      void cell.offsetWidth;
      cell.classList.add("drop-out");
    }
  }

  // Big-multiplier marker at landing: flash, badge pop, particles and
  // a sting scaled by value, before the orb is summed anywhere.
  function showOrbMarker(c, r, value) {
    sfx("orb", { value: value, tier: value >= 1000 ? "max" : orbTier(value).name });
    if (value < 100) return;
    var cell = cellEl(c, r);
    if (cell && cell.classList) {
      cell.classList.remove("orb-hit");
      void cell.offsetWidth;
      cell.classList.add("orb-hit");
      var t = setTimeout(function () { cell.classList.remove("orb-hit"); }, 1200);
      animStaggerTimers.push(t);
    }
    var label = value >= 1000 ? value + "× EPIC MULTIPLIER!"
      : value >= 500 ? value + "× SUPER MULTIPLIER!"
      : value >= 250 ? value + "× BIG MULTIPLIER!"
      : value + "× MULTIPLIER!";
    showWinStamp(label, "", value >= 1000 ? 1500 : 1050, value >= 500 ? 3 : 2);
    spawnParticles((c + 0.5) / COLS * 100, (r + 0.5) / ROWS * 100,
      value >= 1000 ? 42 : value >= 500 ? 30 : value >= 250 ? 22 : 15,
      "spark", value >= 500 ? 1.5 : 1.15);
    if (value >= 250) heroReact("feature");
    if (value >= 1000) { sfx("win-max"); sfx("ho-ho-ho", { delay: 0.15 }); }
    else if (value >= 250) sfx("win-mega");
  }

  // Winners simply vanish; survivors stay for the refill drop.
  function markTumbleOut(grid, winners) {
    var profile = feelProfile();
    for (var c = 0; c < COLS; c++) {
      for (var r = 0; r < ROWS; r++) {
        if (!winners[grid[r][c]]) continue;
        var cell = cellEl(c, r);
        setVar(cell, "--tumble-dur", profile.tumbleOutMs + "ms");
        cell.classList.add("tumble-out");
      }
    }
  }

  function renderHistory() {
    var box = $("historyList");
    if (!box) return;
    box.innerHTML = "";
    if (state.history.length === 0) {
      box.innerHTML = "<div class='hist-empty'>No spins yet. Spin history + revealed seeds will appear here.</div>";
      return;
    }
    state.history.forEach(function (h, idx) {
      var div = document.createElement("div");
      div.className = "hist-row";
      var winTxt = h.win > 0 ? "WIN " + fmt(h.win) : "no win";
      div.innerHTML =
        "<div><b>#" + h.nonce + "</b> • bet " + fmt(h.bet) +
        (h.isFree ? " • FREE SPIN" : "") +
        (h.multSum > 0 ? " • ⭐ mult ×" + h.multSum : "") +
        (h.globalMult > 0 ? " • total mult ×" + h.globalMult : "") +
        " • " + winTxt + "<br>" +
        "<span class='mono'>server: " + h.serverSeed.slice(0, 16) + "…</span><br>" +
        "<span class='mono'>client: " + h.clientSeed + " • tumbles: " + h.tumbles + "</span></div>" +
        "<button class='mini-btn' data-idx='" + idx + "'>Verify</button>" +
        "<div class='verify-result' id='verify-" + idx + "'></div>";
      box.appendChild(div);
    });
    box.querySelectorAll(".mini-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var h = state.history[parseInt(btn.getAttribute("data-idx"), 10)];
        // The spin is replayed with the Ante Bet table when it was on —
        // the ante flag is recorded with every spin.
        var recomputed = FairSlot.verifySequence(h.serverSeed, h.clientSeed, h.nonce, MATH, !!h.ante, { freeSpin: !!h.isFree, bought: !!h.bought });
        var sameGrid = JSON.stringify(recomputed.grids[0].grid) === JSON.stringify(h.firstGrid);
        var sameWin = Math.abs(recomputed.baseWin - h.baseWin) < 1e-9 &&
                      recomputed.scat === h.scat && recomputed.multSum === h.multSum;
        var out = $("verify-" + btn.getAttribute("data-idx"));
        out.textContent = (sameGrid && sameWin)
          ? "✅ Verified: initial grid, base win " + recomputed.baseWin + "x, " +
            recomputed.scat + " scatters, mult ×" + recomputed.multSum +
            " all match the recorded spin."
          : "❌ MISMATCH! This spin failed verification — please report it.";
        out.className = "verify-result " + ((sameGrid && sameWin) ? "ok" : "bad");
      });
    });
  }

  function showMessage(html) {
    var el = $("message");
    el.innerHTML = html;
    el.style.display = "block";
  }

  function hideMessage() {
    var el = $("message");
    el.style.display = "none";
    el.innerHTML = "";
  }

  // Centre message line over the temple scene, ala Pragmatic
  // ("GOOD LUCK!" during a spin; the feature lines rotate while idle).
  // The reference template has no banner above the grid, so the feature
  // messages live here, not in a separate top banner.
  var MSG_IDLE = "WIN UP TO 50,000X BET";
  function setMsg(t) {
    var el = $("msgLine");
    if (!el || el.textContent === t) return;
    el.textContent = t;
  }
  function rotateMsg() {
    if (state.spinning) return;
    setMsg(MSG_IDLE);
  }

  // Win meter count-up (falls back to the final value with no rAF, e.g. Node).
  function countUp(el, target, dur) {
    if (typeof requestAnimationFrame === "undefined") { el.textContent = fmt(target); return; }
    var start = null, lastTick = 0;
    if (el.classList) el.classList.add("counting");
    if (AudioEngine && AudioEngine.duck) AudioEngine.duck(-6, dur / 1000);
    function frame(ts) {
      if (!start) start = ts;
      var p = Math.min((ts - start) / dur, 1);
      el.textContent = fmt(target * p);
      if (p < 1) {
        if (ts - lastTick > 130) { lastTick = ts; sfx("count-tick"); }
        requestAnimationFrame(frame);
      } else {
        el.textContent = fmt(target); sfx("count-end");
        if (el.classList) el.classList.remove("counting");
      }
    }
    requestAnimationFrame(frame);
  }

  // Win stamp over the board: tumble amount + breakdown line, counting
  // up in sync with the bottom message total.
  var stampTimer = null, stampToken = 0;
  function hideWinStamp() {
    stampToken++;
    if (stampTimer) { clearTimeout(stampTimer); stampTimer = null; }
    var el = $("winStamp");
    if (el) el.style.display = "none";
  }
  function showWinStamp(amountText, lineText, holdMs, chain) {
    var el = $("winStamp");
    if (!el) return;
    stampToken++;
    if (el.querySelector) {
      el.innerHTML = '<div class="stamp-amount"></div>' +
        (lineText ? '<div class="stamp-line"></div>' : "");
      el.querySelector(".stamp-amount").textContent = amountText;
      if (lineText) el.querySelector(".stamp-line").textContent = lineText;
    } else {
      el.textContent = amountText + (lineText ? " " + lineText : "");
    }
    el.className = "win-stamp show" + (chain >= 3 ? " chain-3" : chain === 2 ? " chain-2" : "");
    el.style.display = "flex";
    if (stampTimer) clearTimeout(stampTimer);
    var token = stampToken;
    stampTimer = setTimeout(function () {
      if (token === stampToken) { el.style.display = "none"; el.className = "win-stamp"; }
    }, holdMs || 820);
  }
  function countWinStamp(fromAmount, toAmount, breakdown, chain) {
    var profile = feelProfile();
    var betUsed = state.freeSpinsLeft > 0 ? state.fsBet : totalBet();
    var from = fromAmount * betUsed, to = toAmount * betUsed;
    showWinStamp("+" + fmt(from), breakdown, profile.winHoldMs + profile.tumbleOutMs, chain);
    var el = $("winStamp");
    var amountEl = el && el.querySelector ? el.querySelector(".stamp-amount") : null;
    var dur = motionReduced() ? 0 : profile.countMs;
    if (!dur || !amountEl || typeof requestAnimationFrame === "undefined") {
      if (amountEl) amountEl.textContent = "+" + fmt(to);
      setMsg("WIN " + fmt(to));
      return;
    }
    var token = stampToken, start = null, lastTick = 0;
    function frame(ts) {
      if (token !== stampToken) return;
      if (!start) start = ts;
      var p = Math.min((ts - start) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      var shown = from + (to - from) * eased;
      amountEl.textContent = "+" + fmt(shown);
      setMsg("WIN " + fmt(shown));
      if (p < 1) {
        if (ts - lastTick > 130) { lastTick = ts; sfx("count-tick"); }
        requestAnimationFrame(frame);
      } else {
        amountEl.textContent = "+" + fmt(to);
        setMsg("WIN " + fmt(to));
        sfx("count-end");
      }
    }
    requestAnimationFrame(frame);
  }

  var bigWinTimer = null, bigWinCount = null;
  function showBigWin(tier, amount) {
    var ov = $("bigWinOverlay");
    if (!ov) return;
    var label = typeof tier === "string" ? tier : tier.name;
    var cls = typeof tier === "string" ? "big" : tier.cls;
    var dur = typeof tier === "string" ? 1200 : tier.dur;
    var particles = typeof tier === "string" ? 30 : tier.particles;
    if (feelSpeed() === "turbo") dur = Math.round(dur / 2);
    $("bigWinLabel").textContent = label + "!";
    ov.className = "bigwin-overlay tier-" + cls;
    heroReact("feature");
    ov.style.display = "flex";
    spawnParticles(50, 42, particles, "spark", cls === "epic" || cls === "max" ? 1.8 : 1.3);
    var amountEl = $("bigWinAmount");
    var token = ++stampToken;
    var start = null, done = false;
    function finish() {
      if (done) return;
      done = true;
      bigWinCount = null;
      amountEl.textContent = fmt(amount);
    }
    bigWinCount = finish;
    if (motionReduced() || typeof requestAnimationFrame === "undefined") {
      finish();
    } else {
      if (AudioEngine && AudioEngine.duck) AudioEngine.duck(-6, dur / 1000);
      var lastTick = 0;
      (function frame(ts) {
        if (done || token !== stampToken) return;
        if (!start) start = ts;
        var p = Math.min((ts - start) / dur, 1);
        var eased = 1 - Math.pow(1 - p, 3);
        amountEl.textContent = fmt(amount * eased);
        if (p < 1) {
          if (ts - lastTick > 130) { lastTick = ts; sfx("count-tick"); }
          requestAnimationFrame(frame);
        } else { sfx("count-end"); finish(); }
      })(performance.now());
    }
    if (bigWinTimer) clearTimeout(bigWinTimer);
    bigWinTimer = setTimeout(hideBigWin, dur + 700);
  }
  function hideBigWin() {
    var ov = $("bigWinOverlay");
    if (ov) ov.style.display = "none";
    bigWinCount = null;
    if (bigWinTimer) { clearTimeout(bigWinTimer); bigWinTimer = null; }
  }

  // CONGRATULATIONS banner, ala Pragmatic: after a spin lands 3+ Santas
  // (natural trigger or a bought one), the banner shows the Free Spins
  // won and the round starts when the player taps anywhere — or on its
  // own after a short moment when Skip Screens is on.
  var congratsTimer = null;
  function showCongrats(spins, autoDelay, bought) {
    var ov = $("congratsOverlay");
    state.pendingBought = !!bought;
    if (AudioEngine) {
      if (AudioEngine.setMode) AudioEngine.setMode("fs");
      sfx("congrats"); sfx("ho-ho-ho", { delay: 0.2 });
    }
    heroReact("feature");
    if (typeof document !== "undefined" && document.body && document.body.classList) {
      document.body.classList.add("fs-mode");
    }
    var sub = $("congratsSub");
    if (sub) sub.textContent = bought
      ? "ENHANCED FREE SPINS — MULTIPLIER STARTS AT ×3, GUARANTEED ORB EVERY SPIN"
      : "STAR ORBS UP TO 1000× ADD UP AND MULTIPLY EVERY WIN";
    if (!ov) { startFreeSpins(); return; }
    state.pendingFs = spins;
    var cnt = $("congratsCount");
    if (cnt) cnt.textContent = String(spins);
    ov.style.display = "flex";
    if (congratsTimer) clearTimeout(congratsTimer);
    if (state.skipScreens) {
      congratsTimer = setTimeout(function () {
        if (state.pendingFs != null) startFreeSpins();
      }, autoDelay || 1600);
    }
  }
  function startFreeSpins() {
    if (congratsTimer) { clearTimeout(congratsTimer); congratsTimer = null; }
    var spins = state.pendingFs;
    if (spins == null) return;
    state.pendingFs = null;
    var ov = $("congratsOverlay");
    if (ov) ov.style.display = "none";
    state.freeSpinsLeft += spins;
    state.freeSpinsTotal += spins;
    state.freeSpinsWin = 0;
    state.boughtFs = !!state.pendingBought;
    state.pendingBought = false;
    // Bought rounds start at x3; natural rounds at 0.
    state.globalMult = state.boughtFs ? MATH.buyBonus.startMult : 0;
    renderBalance();
    setTimeout(function () { doSpin(); }, spd(600, 250));
  }

  function openAutoplay() {
    var m = $("autoplayModal");
    if (!m) return;
    // Sync the popup with the live state (Pragmatic: TURBO SPIN /
    // QUICK SPIN / SKIP SCREENS checkboxes + autospin slider).
    var t = $("apTurbo"); if (t) t.checked = state.turbo;
    var q = $("apQuick"); if (q) q.checked = state.quick;
    var s = $("apSkip"); if (s) s.checked = state.skipScreens;
    var sl = $("apSlider");
    if (sl) {
      var n = (state.autoRemaining && state.autoRemaining !== Infinity)
        ? state.autoRemaining : 100;
      sl.value = String(Math.max(10, Math.min(1000, n)));
      var v = $("apSliderVal"); if (v) v.textContent = String(sl.value);
      var acc = $("apAccept");
      if (acc) acc.textContent = "START AUTOPLAY (" + sl.value + ")";
    }
    m.style.display = "flex";
  }
  function closeAutoplay() {
    var m = $("autoplayModal");
    if (m) m.style.display = "none";
  }

  // Info panel (Paytable / Rules / Settings tabs, ala Gates).
  function openInfo(tab) {
    syncSettings();
    showTab(tab || "paytable");
    var m = $("infoModal");
    if (m) m.style.display = "flex";
  }
  function closeInfo() {
    var m = $("infoModal");
    if (m) m.style.display = "none";
  }
  function showTab(tab) {
    ["paytable", "rules", "settings"].forEach(function (t) {
      var el = $("tab-" + t);
      if (el) el.style.display = t === tab ? "block" : "none";
    });
    var titles = { paytable: "Paytable", rules: "Rules", settings: "Settings" };
    var h = $("infoTitle");
    if (h) h.textContent = titles[tab] || "Paytable";
    var m = $("infoModal");
    if (m && m.querySelectorAll) {
      m.querySelectorAll(".info-tab").forEach(function (b) {
        b.classList.toggle("active", b.getAttribute("data-tab") === tab);
      });
    }
  }
  // Keep the Settings toggles in sync with the real state.
  function syncSettings() {
    var mus = $("setMusic");
    if (mus) mus.checked = state.musicOn;
    var sfx = $("setSfx");
    if (sfx) sfx.checked = state.sfxOn;
    var bat = $("setBattery");
    if (bat) bat.checked = state.batterySaver;
    var intr = $("setIntro");
    if (intr) intr.checked = loadPref("show-intro", "1") === "1";
    var sbv = $("setBetValue");
    if (sbv) sbv.textContent = fmt(state.bet);
  }
  // Spin speed: ONE button cycles Normal (>) -> Quick (>>) -> Turbo
  // (>>>) -> Normal. Autoplay checkboxes drive the same state.
  function currentSpeed() {
    return state.turbo ? "turbo" : (state.quick ? "quick" : "normal");
  }
  function setSpeed(mode) {
    state.turbo = mode === "turbo";
    state.quick = mode === "quick";
    storePref("speed", mode);
    renderBalance();
  }
  function setTurbo(on) {
    setSpeed(on ? "turbo" : "normal");
  }
  function cycleSpeed() {
    var order = ["normal", "quick", "turbo"];
    setSpeed(order[(order.indexOf(currentSpeed()) + 1) % order.length]);
  }
  // Tiny preference store (demo settings only; falls back to memory
  // when storage is unavailable, e.g. Node tests).
  var prefMemory = {};
  function loadPref(key, fallback) {
    try {
      if (typeof localStorage !== "undefined") {
        var v = localStorage.getItem("santa-rocks-" + key);
        return v === null ? fallback : v;
      }
    } catch (e) { /* fall through to memory */ }
    return (key in prefMemory) ? prefMemory[key] : fallback;
  }
  function storePref(key, value) {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem("santa-rocks-" + key, value);
        return;
      }
    } catch (e) { /* fall through to memory */ }
    prefMemory[key] = value;
  }

  // Buy Bonus, ala Pragmatic (Gates / Sweet Bonanza / Sugar Rush /
  // Starlight Princess): confirming does NOT jump straight into Free
  // Spins. The credit is deducted at once, then a normal-looking spin
  // plays ("GOOD LUCK!") and the Santas land on the reels — only then
  // the CONGRATULATIONS banner appears and the Free Spins begin.
  // The triggering spin is a REAL provably-fair spin: we walk the
  // nonces forward until one triggers 3+ Santas (about 1 in 274 spins,
  // ~0.2s of searching) and play exactly that spin — its seeds and
  // nonce are recorded in the history like any other spin.
  // Priced at 100x for the ENHANCED feature (15 free spins, x3 starting
  // multiplier, guaranteed orb every spin), mirroring the House math
  // pack: measured bought-round mean 97.72x, RTP 97.41% at the price.
  function openBuy() {
    // Gates rule: Buy is inert while Ante Bet is ON.
    if (state.spinning || state.freeSpinsLeft > 0 || state.ante) return;
    var cost = MATH.buyBonus.price * state.bet;
    var m = $("buyModal");
    if (!m) { buyBonus(); return; }
    var price = $("buyPrice");
    if (price) price.textContent = fmt(cost);
    var note = $("buyNote");
    if (note) note.textContent = "Buy 15 enhanced free spins for " + fmt(cost) +
      ". The triggering spin plays first, then the free spins. The multiplier " +
      "starts at x3 and a guaranteed star orb lands on every spin.";
    m.style.display = "flex";
  }
  function closeBuy() {
    var m = $("buyModal");
    if (m) m.style.display = "none";
  }
  function buyBonus() {
    if (state.spinning || state.freeSpinsLeft > 0 || state.buyPending) return;
    state.buyPending = true; // race guard: one deduction per buy (audit fix)
    var cost = MATH.buyBonus.price * state.bet;
    if (state.balance < cost) {
      state.buyPending = false;
      sfx("error");
      showMessage("Not enough credits for Buy Bonus (" + fmt(cost) +
        "). Click <b>Reset Demo Credits</b> to refill " + fmt(MATH.startBalance) + " free credits.");
      return;
    }
    closeBuy();
    sfx("buy-confirm");
    state.balance -= cost;
    state.buySpin = true;
    // Find the next nonce whose sequence triggers 3+ Santas.
    var n = state.nonce;
    var seq = null;
    var guard = 0;
    do {
      n++;
      seq = resolveSpinSequence(state.serverSeed, state.clientSeed, n);
      guard++;
    } while (!seq.trigger && guard < 10000);
    // doSpin() increments the nonce once more, so aim one below.
    state.nonce = n - 1;
    setMsg("GOOD LUCK!");
    if (AudioEngine && state.musicOn) AudioEngine.startMusic();
    renderBalance();
    setTimeout(function () { doSpin(); }, spd(500, 200));
  }

  // Spin speed: Normal / Quick / Turbo. Three clearly different speeds
  // (ala Pragmatic's Quick Spin + Turbo Spin): Normal lets you SEE each
  // tumble (~1.1s per step, ~2.3s a spin), Quick is in between, Turbo
  // blasts through (~0.3s per step, ~0.6s a spin). The outcomes are
  // identical — only the presentation is faster. While a spin is
  // running the speed is the one latched at its start.
  function spd(normal, turbo) {
    var s = state.spinning ? state.spinSpeed
      : ((state.turbo || state.holdTurbo) ? "turbo" : (state.quick ? "quick" : "normal"));
    if (s === "turbo") return turbo;
    if (s === "quick") return Math.round((normal + turbo) / 2);
    return normal;
  }

  // Skip support for the spin animation: the red-square stop button
  // (tap the SPIN button mid-spin) jumps straight to the result — final
  // grid instantly, every transient class/timer/particle cleared.
  var animTimer = null, animSeq = null, animDone = null;
  var animStaggerTimers = [];
  function clearStaggerTimers() {
    animStaggerTimers.forEach(function (t) { clearTimeout(t); });
    animStaggerTimers = [];
  }
  function skipSpinAnimation() {
    if (!state.spinning || !animSeq) return;
    if (animTimer) { clearTimeout(animTimer); animTimer = null; }
    clearStaggerTimers();
    clearFeelState();
    var last = animSeq.grids[animSeq.grids.length - 1];
    renderGrid(last.grid, last.mult, last.eval.winners);
    var d = animDone;
    animSeq = null;
    animDone = null;
    if (d) d();
  }

  // Reveal one grid snapshot with the Gates diagonal wave: exit wave
  // left-to-right, entry overlapping it, columns ~140ms apart, symbols
  // bottom-to-top. Refills use the same choreography from the vanish.
  function renderGridStaggered(grid, multValues, highlight, prevGrid, done, prevMult, prevWinners) {
    var profile = feelProfile();
    var refill = !!prevGrid;
    var entryBase = refill ? profile.refillEntryMs : profile.entryStartMs;
    var lastSettle = entryBase + (COLS - 1) * profile.colStepMs +
      (ROWS - 1) * profile.rowStepMs + profile.fallMs;
    if (!refill) {
      for (var ec = 0; ec < COLS; ec++) {
        (function (col) {
          var t = setTimeout(function () { dropOutColumn(col); },
            col * profile.exitColStepMs);
          animStaggerTimers.push(t);
        })(ec);
      }
      // Audio-only anticipation once the second scatter lands.
      var scatLandTimes = [];
      for (var c0 = 0; c0 < COLS; c0++) {
        for (var r0 = 0; r0 < ROWS; r0++) {
          if (ORDER[grid[r0][c0]] === "SCAT") {
            scatLandTimes.push(entryBase + c0 * profile.colStepMs +
              (ROWS - 1 - r0) * profile.rowStepMs + profile.fallMs);
          }
        }
      }
      scatLandTimes.sort(function (a, b) { return a - b; });
      if (scatLandTimes.length >= 2 && scatLandTimes[1] < lastSettle - 40) {
        var at = setTimeout(startAnticipationFx, scatLandTimes[1]);
        animStaggerTimers.push(at);
      }
    }
    for (var c = 0; c < COLS; c++) {
      (function (col) {
        var sourceRows = null;
        if (refill && prevWinners) {
          var survivors = [];
          for (var r = 0; r < ROWS; r++) {
            if (!prevWinners[prevGrid[r][col]]) survivors.push(r);
          }
          sourceRows = [];
          var addCount = ROWS - survivors.length;
          for (var d = 0; d < ROWS; d++) {
            sourceRows[d] = d < addCount ? null : survivors[d - addCount];
          }
        }
        var renderAt = entryBase + col * profile.colStepMs;
        var t = setTimeout(function () {
          var info = renderColumn(col, grid, multValues, prevGrid,
            { refill: refill, prevMult: prevMult, sourceRows: sourceRows });
          if (info.changed > 0) {
            var impactT = setTimeout(function () { sfx("column-land"); },
              info.bottomLandMs);
            animStaggerTimers.push(impactT);
          }
          info.events.forEach(function (ev) {
            var et = setTimeout(function () {
              if (ev.kind === "scatter") sfx("scatter-land");
              else showOrbMarker(col, ev.r, ev.value);
            }, ev.at);
            animStaggerTimers.push(et);
          });
          var cleanT = setTimeout(function () { clearLandColumn(col); },
            info.maxLandMs + 40);
          animStaggerTimers.push(cleanT);
        }, renderAt);
        animStaggerTimers.push(t);
      })(c);
    }
    animTimer = setTimeout(function () {
      stopAnticipationFx();
      applyWinPresentation(grid, highlight, false);
      if (done) done();
    }, lastSettle + profile.winBeatMs);
  }

  // Animate one spin sequence: exit/entry wave, win outlines + stamp,
  // winners vanish, survivors drop, refills cascade. Skip settles to
  // the final grid immediately.
  function animateSequence(seq, done) {
    animSeq = seq;
    animDone = done;
    clearStaggerTimers();
    clearFeelState();
    var tumbleTotal = 0;
    (function playStep(step) {
      var snap = seq.grids[step];
      var prev = step > 0 ? seq.grids[step - 1].grid : null;
      var prevMult = step > 0 ? seq.grids[step - 1].mult : null;
      var prevWinners = step > 0 ? seq.grids[step - 1].eval.winners : null;
      renderGridStaggered(snap.grid, snap.mult, snap.eval.winners, prev, function () {
        var profile = feelProfile();
        if (snap.eval.roundWin > 0) {
          sfx("tumble-win", { chain: step + 1 });
          var parts = [];
          REGULAR.forEach(function (code) {
            var idx = ORDER.indexOf(code);
            var cnt = snap.eval.counts[idx];
            if (cnt >= 8) {
              parts.push(cnt + "X " + MATH.symbols[code].name_en.toUpperCase() +
                " PAYS " + (MATH.paytable[code][cnt >= 12 ? 2 : cnt >= 10 ? 1 : 0]).toFixed(2) + "×");
            }
          });
          countWinStamp(tumbleTotal, tumbleTotal + snap.eval.roundWin,
            parts.join(" · ") + (step > 0 ? " · TUMBLE " + (step + 1) : ""), step + 1);
          tumbleTotal += snap.eval.roundWin;
        }
        if (step < seq.grids.length - 1) {
          animTimer = setTimeout(function () {
            markTumbleOut(snap.grid, snap.eval.winners);
            animTimer = setTimeout(function () { playStep(step + 1); },
              profile.tumbleOutMs);
          }, snap.eval.roundWin > 0 ? profile.winHoldMs : 0);
        } else {
          var orbVals = [];
          snap.mult.forEach(function (row) { row.forEach(function (v) { if (v > 0) orbVals.push(v); }); });
          if (orbVals.length) sfx("multiplier-sum", { delay: 0.15 });
          animTimer = setTimeout(function () {
            for (var cc = 0; cc < COLS; cc++) clearLandColumn(cc);
            clearStaggerTimers();
            stopAnticipationFx();
            animSeq = null;
            animDone = null;
            done();
          }, profile.finalHoldMs);
        }
      }, prevMult, prevWinners);
    })(0);
  }

  function doSpin() {
    if (state.spinning) return;
    var isFree = state.freeSpinsLeft > 0;
    if (!isFree && state.balance < totalBet() && !state.buySpin) {
      sfx("error");
      showMessage("Not enough credits for a bet of " + fmt(totalBet()) +
        ". Click <b>Reset Demo Credits</b> to refill " + fmt(MATH.startBalance) + " free credits.");
      return;
    }
    if (AudioEngine && state.musicOn) AudioEngine.startMusic();
    sfx("spin-start");
    state.spinning = true;
    state.buyPending = false; // buy deduction consumed by this spin
    // Latch this spin's speed: hold-to-turbo and the toggles are read now.
    state.spinSpeed = (state.turbo || state.holdTurbo) ? "turbo"
      : (state.quick ? "quick" : "normal");
    hideMessage();
    setMsg("GOOD LUCK!");
    // The Buy Bonus spin is already paid for (100x deducted in buyBonus).
    if (!isFree && !state.buySpin) state.balance -= totalBet();
    state.nonce += 1;
    var seedUsed = state.serverSeed;
    // The spin resolves with the Ante Bet table when Ante is on (the
    // buy spin is always base — Buy is disabled while Ante is on).
    var seq = resolveSpinSequence(seedUsed, state.clientSeed, state.nonce, state.ante,
      { freeSpin: isFree, bought: isFree && state.boughtFs });
    renderBalance();
    animateSequence(seq, function () { settleSpin(seq, seedUsed, isFree); });
  }

  function settleSpin(seq, seedUsed, wasFree) {
    // One multiplier factor for the whole spin: in free spins the global
    // total (after adding this spin's orbs); in the base game this spin's
    // own orb sum (x1 when there is no orb).
    var factor;
    if (wasFree) {
      state.globalMult += seq.multSum;
      factor = state.globalMult > 0 ? state.globalMult : 1;
    } else {
      factor = seq.multSum > 0 ? seq.multSum : 1;
    }
    // The bet this spin pays on: the total bet (1.25x when Ante is on)
    // for base spins, the triggering spin's total bet inside a Free
    // Spins round.
    var betUsed = wasFree ? state.fsBet : totalBet();
    // Cumulative round cap: free-spin wins already paid this round count
    // toward the 50,000x cap (audit fix; triggering spin win is paid
    // before the round starts and is not counted — see README).
    var capMult = wasFree
      ? Math.max(0, MATH.maxWinMultiplier - state.freeSpinsWin / betUsed)
      : MATH.maxWinMultiplier;
    var win = Math.min(seq.baseWin * factor, capMult) * betUsed;
    var factorText = wasFree
      ? " ×" + factor + " (total multiplier)"
      : (seq.multSum > 0 ? " ×" + seq.multSum : "");
    // Win is capped when the UNCAPPED win exceeds the max win.
    var uncapped = seq.baseWin * factor * betUsed;
    var capped = seq.baseWin * factor > capMult;

    state.history.unshift({
      nonce: state.nonce,
      clientSeed: state.clientSeed,
      serverSeed: seedUsed,
      firstGrid: seq.grids[0].grid,
      baseWin: seq.baseWin,
      scat: seq.scat,
      multSum: seq.multSum,
      globalMult: wasFree ? state.globalMult : 0,
      tumbles: seq.grids.length - 1,
      bet: betUsed,
      ante: state.ante,
      bought: wasFree && state.boughtFs,
      win: win,
      isFree: wasFree
    });
    if (state.history.length > 10) state.history.length = 10;
    newServerSeed();

    state.balance += win;
    state.lastResult = { win: win, multSum: seq.multSum, baseWin: seq.baseWin, scat: seq.scat };
    if (wasFree) {
      state.freeSpinsLeft -= 1;
      state.freeSpinsWin += win;
    }

    // Message: a pro slot shows the WIN big with a counting meter — not a
    // log line per tumble. Breakdown stays as one small line only.
    var msg = "";
    var bigWinTier = null;
    if (win > 0) {
      var mult = win / betUsed;
      bigWinTier = winTierFor(mult, capped);
      var topParts = [];
      seq.grids.forEach(function (snap) {
        if (snap.eval.roundWin > 0) {
          REGULAR.forEach(function (code) {
            var idx = ORDER.indexOf(code);
            var cnt = snap.eval.counts[idx];
            if (cnt >= 8) topParts.push(MATH.symbols[code].name_en + " ×" + cnt);
          });
        }
      });
      msg = '<div class="win-big">' + (bigWinTier ? bigWinTier.name + " " : "🎉 WIN ") + '<span class="win-amount" data-win="' + win + '">0</span></div>' +
        (topParts.length
          ? '<div class="win-sub">' + topParts.slice(0, 3).join(" • ") + factorText + "</div>"
          : "") +
        (capped ? '<div class="win-sub">Capped at max win ' + MATH.maxWinMultiplier + "x</div>" : "");
      // The multiplier gets its own big line — in Gates the orb total is
      // the star of the win display, not a footnote.
      if (seq.multSum > 0) {
        msg += '<div class="win-mult">⭐ MULTIPLIER ×' + seq.multSum + "</div>";
      }
      if (bigWinTier && bigWinTier.cls === "max") { sfx("win-max"); sfx("ho-ho-ho", { delay: 0.15 }); }
      else if (bigWinTier && bigWinTier.cls === "epic") { sfx("win-max"); sfx("ho-ho-ho", { delay: 0.15 }); }
      else if (bigWinTier && bigWinTier.cls === "super") sfx("win-mega");
      else if (bigWinTier) sfx("win-big");
      else sfx("win", { multiple: mult });
    } else {
      msg = '<div class="win-none">No win — spin again! 🎄</div>';
    }
    if (seq.scat >= 3) {
      msg += '<div class="win-sub">🎅 Santa ×' + seq.scat + " — scatter!</div>";
    }

    var triggered = seq.trigger;
    // A bought spin is a triggering spin by construction (buyBonus walks
    // the nonces until one lands 3+ Santas); the safety net covers the
    // ~impossible case where the search found none.
    var wasBuy = state.buySpin;
    state.buySpin = false;
    var baseTriggerSpins = 0;
    if (triggered || wasBuy) {
      if (wasFree) {
        var add = state.boughtFs ? MATH.buyBonus.retriggerSpins : MATH.freeSpins.retriggerSpins;
        state.freeSpinsLeft += add;
        state.freeSpinsTotal += add;
        msg += "<br>🎅 <b>RETRIGGER!</b> +" + add + " free spins!" +
          (state.boughtFs ? " Guaranteed orb and multiplier continue." : "");
        sfx("retrigger"); sfx("ho-ho-ho", { delay: 0.15 });
      } else {
        baseTriggerSpins = wasBuy ? MATH.buyBonus.spins : MATH.freeSpins.spins;
        // The whole round pays on this spin's total bet.
        state.fsBet = totalBet();
        msg += "<br>🎅 <b>3+ Santas!</b> Free Spins are coming…";
      }
    }

    // Max-win cap ends the free-spin round immediately.
    if (wasFree && state.freeSpinsWin >= MATH.maxWinMultiplier * state.fsBet) {
      state.freeSpinsLeft = 0;
      msg += "<br>🏆 <b>MAX WIN " + MATH.maxWinMultiplier + "x!</b>";
      sfx("max-win");
    }
    if (wasFree && state.freeSpinsLeft === 0) {
      msg += "<br>🏁 Free spins over. Total FS win: <b>" + fmt(state.freeSpinsWin) + "</b>" +
        " • Final total multiplier: <b>×" + state.globalMult + "</b>";
      state.freeSpinsTotal = 0;
      state.freeSpinsWin = 0;
      state.globalMult = 0;
      state.boughtFs = false;
      sfx("feature-end");
      if (AudioEngine && AudioEngine.setMode) AudioEngine.setMode("base");
      if (typeof document !== "undefined" && document.body && document.body.classList) {
        document.body.classList.remove("fs-mode");
      }
    }
    // Autoplay, ala Pragmatic: only the spin count stops it (base-game
    // spins only — free spins are part of the feature, not counted).
    // There is no loss limit / stop-on-win / stop-on-bonus in the
    // Pragmatic popup. A triggered bonus plays out, then autoplay
    // resumes after the round.
    var autoStopReason = null;
    if (state.auto) {
      if (!wasFree && state.autoRemaining !== Infinity) {
        state.autoRemaining -= 1;
        if (state.autoRemaining <= 0) autoStopReason = "spin limit reached";
      }
      if (autoStopReason) {
        state.auto = false;
        state.autoRemaining = 0;
      }
    }
    if (autoStopReason) {
      msg += '<div class="win-sub">⏸ Autoplay stopped — ' + autoStopReason + ".</div>";
    }
    showMessage(msg);
    // Count the win up like a real slot win meter, and celebrate big wins
    // with a full-screen overlay. The next spin waits for the celebration.
    var winEl = (typeof document !== "undefined" && document.querySelector)
      ? document.querySelector(".win-amount") : null;
    if (winEl) countUp(winEl, win, bigWinTier ? bigWinTier.dur : spd(700, 300));
    if (bigWinTier) showBigWin(bigWinTier, win);
    state.spinning = false;
    renderBalance();
    renderHistory();
    rotateMsg();

    // A base-game trigger does not start Free Spins directly: the
    // CONGRATULATIONS banner owns the chain (tap, or Skip Screens).
    if (baseTriggerSpins > 0) {
      showCongrats(baseTriggerSpins, bigWinTier ? spd(2800, 1400) : 1600, wasBuy);
      return;
    }
    var chainDelay = bigWinTier ? bigWinTier.dur + 700 : null;
    if (state.freeSpinsLeft > 0) {
      setTimeout(function () { doSpin(); }, chainDelay || spd(1100, 250));
    } else if (state.auto) {
      setTimeout(function () {
        if (state.auto && !state.spinning && state.balance >= totalBet()) doSpin();
        else if (state.auto && state.balance < totalBet()) {
          state.auto = false;
          showMessage("Auto stopped — not enough credits.");
          renderBalance();
        }
      }, chainDelay || spd(700, 150));
    }
  }

  // Paytable cards, ala the Gates paytable: symbol image + how many
  // (8–9 / 10–11 / 12+) + payout. Payouts are shown in credits at the
  // current bet (paytable multiple × bet), like the reference which
  // shows $ amounts at its current bet.
  function buildPaytable() {
    var box = $("paytableCards");
    if (!box) return;
    var html = "";
    REGULAR.forEach(function (code) {
      var s = MATH.symbols[code];
      var p = MATH.paytable[code];
      // Payouts are shown in credits at the TOTAL bet (like the
      // reference, which shows $ amounts at its current bet).
      var b = totalBet();
      html += "<div class='pt-card'><img class='pt-img' src='" + SYM_IMG[code] +
        "' alt='" + s.name_en + "'><div class='pt-pays'>" +
        "<div><b>×12+</b> " + fmt(p[2] * b) + "</div>" +
        "<div><b>×10–11</b> " + fmt(p[1] * b) + "</div>" +
        "<div><b>×8–9</b> " + fmt(p[0] * b) + "</div></div></div>";
    });
    box.innerHTML = html;
  }

  function buildSnow() {
    var box = $("snow");
    for (var i = 0; i < 28; i++) {
      var flake = document.createElement("span");
      flake.className = "flake";
      flake.textContent = "❄";
      flake.style.left = (Math.random() * 100).toFixed(1) + "%";
      flake.style.fontSize = (10 + Math.random() * 18).toFixed(0) + "px";
      flake.style.animationDuration = (7 + Math.random() * 9).toFixed(1) + "s";
      flake.style.animationDelay = (-Math.random() * 14).toFixed(1) + "s";
      flake.style.opacity = (0.35 + Math.random() * 0.6).toFixed(2);
      box.appendChild(flake);
    }
  }

  function initUI() {
    state.clientSeed = randomClientSeed();
    newServerSeed();
    // Load saved preferences (demo settings only).
    state.skipScreens = loadPref("skip-screens", "1") === "1";
    state.sfxOn = loadPref("sfx", "1") === "1";
    state.musicOn = loadPref("music", "1") === "1";
    state.batterySaver = loadPref("battery-saver", "0") === "1";
    state.ante = loadPref("ante", "0") === "1";
    var savedSpeed = loadPref("speed", "normal");
    state.turbo = savedSpeed === "turbo";
    state.quick = savedSpeed === "quick";
    if (AudioEngine && AudioEngine.setSfxEnabled) AudioEngine.setSfxEnabled(state.sfxOn);
    if (AudioEngine && AudioEngine.setMusicEnabled) AudioEngine.setMusicEnabled(state.musicOn);
    var bd0 = (typeof document !== "undefined") ? document.body : null;
    if (bd0 && bd0.classList) bd0.classList.toggle("battery-saver", state.batterySaver);
    // 6x5 grid — placeholder display before the first spin (cosmetic
    // only; no spin has happened yet, so this is NOT a game outcome).
    var reelsEl = $("reels");
    for (var c = 0; c < COLS; c++) {
      var col = document.createElement("div");
      col.className = "reel";
      for (var r = 0; r < ROWS; r++) {
        var cell = document.createElement("div");
        cell.className = "cell";
        cell.id = "cell-" + c + "-" + r;
        var codes = ORDER;
        var initCode = codes[Math.floor(Math.random() * codes.length)];
        if (initCode === "SCAT") cell.classList.add("scat-cell");
        cell.innerHTML = cellHtml(initCode, 0);
        col.appendChild(cell);
      }
      reelsEl.appendChild(col);
    }
    // Bet stepper (used by the Total Bet − / + in the Settings tab;
    // the main screen has no stepper — tap the BET value in the status
    // bar for the full bet list, ala the reference layout).
    var betIdx = MATH.bets.indexOf(state.bet);
    function setBet(i) {
      if (state.spinning || state.freeSpinsLeft > 0) return;
      betIdx = (i + MATH.bets.length) % MATH.bets.length;
      state.bet = MATH.bets[betIdx];
      buildPaytable();
      renderBalance();
    }
    // Bet Settings popup (ala Gates): grid of all bet sizes + max-win note.
    // Tap the BET value to open it; Accept applies the chosen bet.
    var pendingBet = state.bet;
    var betGrid = $("betGrid");
    function betNote(b) {
      var tb = b * (state.ante ? MATH.anteBetMultiplier : 1);
      $("betNote").textContent = "The maximum win is " + fmt(MATH.maxWinMultiplier * tb) +
        " for a bet of " + fmt(tb) +
        (state.ante ? " (Ante Bet ON: total bet 1.25x)." : ".");
    }
    function renderBetGrid() {
      if (!betGrid || !betGrid.querySelectorAll) return;
      betGrid.innerHTML = "";
      MATH.bets.forEach(function (b) {
        var btn = document.createElement("button");
        btn.className = "ap-count" + (b === pendingBet ? " active" : "");
        btn.textContent = fmt(b);
        btn.addEventListener("click", function () {
          pendingBet = b;
          betGrid.querySelectorAll(".ap-count").forEach(function (x) { x.classList.remove("active"); });
          btn.classList.add("active");
          betNote(b);
        });
        betGrid.appendChild(btn);
      });
      betNote(pendingBet);
    }
    $("betValueBtn").addEventListener("click", function () {
      if (state.spinning || state.freeSpinsLeft > 0) return;
      pendingBet = state.bet;
      renderBetGrid();
      $("betModal").style.display = "flex";
    });
    $("closeBet").addEventListener("click", function () { $("betModal").style.display = "none"; });
    $("betModal").addEventListener("click", function (e) {
      if (e.target === $("betModal")) $("betModal").style.display = "none";
    });
    $("betAccept").addEventListener("click", function () {
      if (state.spinning || state.freeSpinsLeft > 0) return;
      betIdx = MATH.bets.indexOf(pendingBet);
      state.bet = pendingBet;
      $("betModal").style.display = "none";
      buildPaytable();
      renderBalance();
    });
    // SPIN button: tap to spin; tap mid-spin to stop/skip (the button
    // turns into a red square while spinning, ala Pragmatic). Hold the
    // button 250ms+ for a Turbo spin ("HOLD SPACE FOR TURBO SPIN").
    var holdTimer = null;
    var spinBtnEl = $("spinBtn");
    spinBtnEl.addEventListener("pointerdown", function () {
      if (state.spinning) return;
      if (holdTimer) clearTimeout(holdTimer);
      holdTimer = setTimeout(function () {
        state.holdTurbo = true;
        syncSpeedClass();
      }, 250);
    });
    spinBtnEl.addEventListener("pointerup", function () {
      if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
    });
    spinBtnEl.addEventListener("pointerleave", function () {
      if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
      state.holdTurbo = false;
      syncSpeedClass();
    });
    spinBtnEl.addEventListener("click", function () {
      if (state.spinning) { skipSpinAnimation(); return; }
      doSpin();
      // The speed was latched at spin start; the hold flag can go now.
      state.holdTurbo = false;
      syncSpeedClass();
    });
    // Space bar: tap = normal spin, hold 250ms+ = the running spin
    // switches to Turbo (Pragmatic's "HOLD SPACE FOR TURBO SPIN").
    var spaceHeld = false, spaceTimer = null;
    if (typeof document !== "undefined" && document.addEventListener) {
      document.addEventListener("keydown", function (e) {
        if (e.code !== "Space" && e.key !== " ") return;
        var ae = document.activeElement;
        if (ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA")) return;
        if (e.repeat) return;
        if (e.preventDefault) e.preventDefault();
        spaceHeld = true;
        if (spaceTimer) clearTimeout(spaceTimer);
        spaceTimer = setTimeout(function () {
          if (!spaceHeld) return;
          if (state.spinning) { state.spinSpeed = "turbo"; syncSpeedClass(); }
          else state.holdTurbo = true;
        }, 250);
        if (!state.spinning && state.freeSpinsLeft === 0) doSpin();
      });
      document.addEventListener("keyup", function (e) {
        if (e.code !== "Space" && e.key !== " ") return;
        spaceHeld = false;
        if (spaceTimer) { clearTimeout(spaceTimer); spaceTimer = null; }
        state.holdTurbo = false;
        syncSpeedClass();
      });
    }
    // Autoplay: tap while running to stop at once; otherwise open the
    // settings popup (Pragmatic: Turbo/Quick/Skip + spin slider).
    $("autoBtn").addEventListener("click", function () {
      if (state.auto) {
        state.auto = false;
        state.autoRemaining = 0;
        showMessage("Autoplay stopped.");
        renderBalance();
        return;
      }
      openAutoplay();
    });
    // Buy Bonus opens the Gates-style confirm popup (title + price,
    // red X / green ✓) — the buy itself is in buyBonus().
    $("buyBtn").addEventListener("click", openBuy);
    $("closeBuy").addEventListener("click", closeBuy);
    $("buyModal").addEventListener("click", function (e) {
      if (e.target === $("buyModal")) closeBuy();
    });
    $("buyConfirm").addEventListener("click", buyBonus);
    // CONGRATULATIONS banner: tap anywhere to start the Free Spins.
    $("congratsOverlay").addEventListener("click", function () {
      startFreeSpins();
    });
    // Menu (☰) opens the info panel with bottom tabs: Paytable / Rules /
    // Settings — ala the Gates menu. The gear button jumps straight to
    // the Settings tab (sound, intro, battery saver, total bet).
    $("menuBtn").addEventListener("click", function () { openInfo("paytable"); });
    $("settingsBtn").addEventListener("click", function () { openInfo("settings"); });
    // ANTE BET pill (left of the big SPIN, ala Royalty of Olympus):
    // +25% total bet, Santa scatters land more often. Locked while a
    // spin or a Free Spins round is running.
    $("anteBtn").addEventListener("click", function () {
      if (state.spinning || state.freeSpinsLeft > 0) return;
      state.ante = !state.ante;
      storePref("ante", state.ante ? "1" : "0");
      buildPaytable();
      renderBalance();
      showMessage(state.ante
        ? "👑 <b>Ante Bet ON</b> — total bet 1.25x (" + fmt(totalBet()) +
          "), Santa scatters land more often. Buy Bonus is off while Ante is on."
        : "👑 <b>Ante Bet OFF</b> — total bet back to " + fmt(state.bet) + ".");
    });
    var infoModal = $("infoModal");
    if (infoModal.querySelectorAll) {
      infoModal.querySelectorAll(".info-tab").forEach(function (btn) {
        btn.addEventListener("click", function () {
          showTab(btn.getAttribute("data-tab"));
        });
      });
    }
    $("closeInfo").addEventListener("click", closeInfo);
    infoModal.addEventListener("click", function (e) {
      if (e.target === infoModal) closeInfo();
    });
    // Settings tab — Pragmatic's SYSTEM SETTINGS: Total Bet, Battery
    // Saver, Ambient Music, Sound FX, Intro Screen, Game History.
    $("setMusic").addEventListener("change", function () {
      state.musicOn = this.checked;
      storePref("music", state.musicOn ? "1" : "0");
      if (AudioEngine) {
        if (AudioEngine.setMusicEnabled) AudioEngine.setMusicEnabled(state.musicOn);
        AudioEngine.ensureCtx();
        if (state.musicOn) AudioEngine.startMusic();
        else AudioEngine.stopMusic();
      }
    });
    $("setSfx").addEventListener("change", function () {
      state.sfxOn = this.checked;
      storePref("sfx", state.sfxOn ? "1" : "0");
      if (AudioEngine && AudioEngine.setSfxEnabled) AudioEngine.setSfxEnabled(state.sfxOn);
    });
    $("setBattery").addEventListener("change", function () {
      state.batterySaver = this.checked;
      storePref("battery-saver", state.batterySaver ? "1" : "0");
      var bd = (typeof document !== "undefined") ? document.body : null;
      if (bd && bd.classList) bd.classList.toggle("battery-saver", state.batterySaver);
      if (state.batterySaver) clearFx();
    });
    $("setIntro").addEventListener("change", function () {
      storePref("show-intro", this.checked ? "1" : "0");
    });
    $("setBetMinus").addEventListener("click", function () { sfx("bet-step-down"); setBet(betIdx - 1); });
    $("setBetPlus").addEventListener("click", function () { sfx("bet-step-up"); setBet(betIdx + 1); });
    $("historyBtn").addEventListener("click", function () {
      closeInfo();
      var fd = $("fairnessDetails");
      if (fd) {
        fd.open = true;
        if (fd.scrollIntoView) fd.scrollIntoView();
      }
    });
    // Intro overlay (shown on load when "Show intro" is on): the big
    // black circular button enters the game — it does NOT start a spin.
    // Tapping it is the gesture that unlocks audio, so the Jingle Bells
    // music starts here (Pragmatic plays no music before the intro tap).
    $("introPlay").addEventListener("click", function () {
      if ($("introNoShow").checked) storePref("show-intro", "0");
      $("introOverlay").style.display = "none";
      if (AudioEngine) {
        AudioEngine.ensureCtx();
        if (state.musicOn) AudioEngine.startMusic();
      }
    });
    // Autoplay settings popup, ala Pragmatic: TURBO SPIN / QUICK SPIN /
    // SKIP SCREENS checkboxes + NUMBER OF AUTOSPINS slider + green
    // START AUTOPLAY (n) button. No loss limit / stop-on-win /
    // stop-on-bonus — Pragmatic has none of those.
    var apModal = $("autoplayModal");
    $("apSlider").addEventListener("input", function () {
      var n = parseInt(this.value, 10) || 100;
      $("apSliderVal").textContent = String(n);
      $("apAccept").textContent = "START AUTOPLAY (" + n + ")";
    });
    $("closeAutoplay").addEventListener("click", closeAutoplay);
    apModal.addEventListener("click", function (e) {
      if (e.target === apModal) closeAutoplay();
    });
    $("apAccept").addEventListener("click", function () {
      var n = parseInt($("apSlider").value, 10) || 100;
      state.autoRemaining = n;
      state.autoStartBalance = state.balance;
      state.turbo = !!$("apTurbo").checked;
      state.quick = !!$("apQuick").checked && !state.turbo;
      storePref("speed", currentSpeed());
      state.skipScreens = !!$("apSkip").checked;
      storePref("skip-screens", state.skipScreens ? "1" : "0");
      state.auto = true;
      closeAutoplay();
      if (AudioEngine && state.musicOn) AudioEngine.startMusic();
      if (!state.spinning && state.freeSpinsLeft === 0) doSpin();
      renderBalance();
    });
    $("speedBtn").addEventListener("click", function () {
      // One tap cycles the speed state; preference persists via setSpeed.
      cycleSpeed();
    });
    $("resetBtn").addEventListener("click", function () {
      if (state.spinning) return;
      state.balance = MATH.startBalance;
      closeInfo();
      showMessage("Demo credits refilled: balance back to " + fmt(MATH.startBalance) + ".");
      renderBalance();
    });
    $("bigWinOverlay").addEventListener("click", function () {
      if (bigWinCount) bigWinCount(); else hideBigWin();
    });
    $("applySeedBtn").addEventListener("click", function () {
      var v = $("clientSeedInput").value.trim();
      if (v.length === 0) { showMessage("Client seed must not be empty."); return; }
      if (v.length > 64) { showMessage("Client seed is at most 64 characters."); return; }
      state.clientSeed = v;
      showMessage("Client seed changed to <b>" + state.clientSeed +
        "</b>. The next spin uses this seed (nonce keeps running).");
      renderBalance();
    });
    $("verifyManualBtn").addEventListener("click", function () {
      var sSeed = $("vServerSeed").value.trim();
      var cSeed = $("vClientSeed").value.trim();
      var nonce = parseInt($("vNonce").value.trim(), 10);
      var out = $("verifyManualResult");
      try {
        if (!/^[0-9a-fA-F]{64}$/.test(sSeed)) throw new Error("Server seed must be 64 hex characters.");
        if (!cSeed) throw new Error("Client seed must not be empty.");
        if (isNaN(nonce) || nonce < 1) throw new Error("Nonce must be a number >= 1.");
        var vAnte = $("vAnte") ? $("vAnte").checked : false;
        var vFree = $("vFree") ? $("vFree").checked : false;
        var vBought = $("vBought") ? $("vBought").checked : false;
        var rec = FairSlot.verifySequence(sSeed, cSeed, nonce, MATH, vAnte,
          { freeSpin: vFree || vBought, bought: vBought });
        var gridTxt = rec.grids[0].grid.map(function (row) {
          return row.map(function (c) { return MATH.symbols[MATH.symbolOrder[c]].emoji; }).join(" ");
        }).join("\n");
        out.textContent = "✅ Initial grid (" + rec.grids.length + " grids incl. tumbles, " +
          rec.drawsUsed + " draws" + (vAnte ? ", Ante Bet ON" : "") + "):\n" + gridTxt +
          "\nBase win: " + rec.baseWin + "x • Scatters: " + rec.scat +
          " • Multiplier sum: ×" + rec.multSum + " • Spin win: " + rec.spinWin + "x" +
          "\n\nCompare with the recorded spin — everything must match exactly.";
        out.className = "verify-result ok";
      } catch (err) {
        out.textContent = "❌ " + err.message;
        out.className = "verify-result bad";
      }
    });
    ensureFxLayer();
    buildPaytable();
    buildSnow();
    renderBalance();
    renderHistory();
    syncSettings();
    // Below-reel text is static (max-win info); no idle rotation.
    rotateMsg();
    // Live clock in the bottom bar, ala the reference footer.
    function tickClock() {
      var el = $("clock");
      if (!el) return;
      var d = new Date();
      var hh = String(d.getHours()), mm = String(d.getMinutes());
      el.textContent = (hh.length < 2 ? "0" + hh : hh) + ":" + (mm.length < 2 ? "0" + mm : mm);
    }
    tickClock();
    if (typeof setInterval !== "undefined") setInterval(tickClock, 10000);
    // Intro splash on load when "Show intro" is on (default on).
    if (loadPref("show-intro", "1") === "1") {
      var intro = $("introOverlay");
      if (intro) intro.style.display = "flex";
    }
  }

  var api = {
    MATH: MATH,
    FairSlot: FairSlot,
    state: state,
    evaluateGrid: evaluateGrid,
    resolveSpinSequence: resolveSpinSequence,
    doSpin: doSpin
  };
  root.SlotGame = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", initUI);
    } else {
      initUI();
    }
  }
})(typeof window !== "undefined" ? window : globalThis);
