// ============================================================================
// Chimney Climb demo — UI controller (app.js)
// Board, Santa host, controls, intro, rules, fairness panel, history,
// celebration count-up, snow. Outcomes come only from game.js/fairness.js.
// ============================================================================
(function () {
  "use strict";
  var MATH = window.CHIMNEY_MATH;
  var Fair = window.ChimneyFair;
  var Audio = window.ChimneyDemoAudio;
  var game = window.ChimneyGame.createGame(MATH, Fair);
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var $ = function (id) { return document.getElementById(id); };
  var BET_STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];

  // ---------- persisted demo state ----------
  var store = {
    get: function (k, d) {
      try { var v = localStorage.getItem("chimney-" + k); return v === null ? d : JSON.parse(v); }
      catch (e) { return d; }
    },
    set: function (k, v) { try { localStorage.setItem("chimney-" + k, JSON.stringify(v)); } catch (e) {} }
  };
  var balance = store.get("balance", 10000);
  var clientSeed = store.get("clientSeed", null) || Fair.randomHex(8);
  var nextNonce = store.get("nonce", 1);
  var history = store.get("history", []);
  var modeId = store.get("mode", "classic");
  if (!MATH.modeById(modeId)) modeId = "classic";
  var betIdx = store.get("betIdx", 3);
  if (!(betIdx >= 0 && betIdx < BET_STEPS.length)) betIdx = 3;

  var nextServerSeed = Fair.randomHex(32);
  var busy = false;       // reveal animation in progress
  var roundSettled = true;

  // ---------- formatting ----------
  function fmtMoney(x) {
    var neg = x < 0; x = Math.abs(x);
    var s = x.toFixed(2).replace(/\.00$/, "").replace(/(\.\d)0$/, "$1");
    var parts = s.split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return (neg ? "-" : "") + parts.join(".");
  }
  function fmtMult(m) {
    if (m >= 100) return Math.round(m).toLocaleString("en-US") + "×";
    return m.toFixed(2) + "×";
  }
  function fmtMultExact(bp) {
    var s = (bp / 10000).toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
    return s + "×";
  }
  function shortHash(h) { return h.slice(0, 10) + "…" + h.slice(-6); }
  function mode() { return MATH.modeById(modeId); }
  function bet() { return BET_STEPS[betIdx]; }
  function fmtMultTab(m) {
    return m >= 1000 ? (m / 1000).toFixed(2).replace(/0$/, "") + "K×" : fmtMult(m);
  }
  function tierOf(floor) { return Math.min(4, Math.floor((floor - 1) / 2)); } // 1-2 green … 9-10 red

  // ---------- speech / Santa ----------
  // Speech lifecycle (Phase 3, same as bundle): only full current
  // lines show; hideSpeech() clears on bet/pick/cash-out/dialog so
  // the bubble is never empty or stale over the board.
  var speechTimer = null, speechToken = 0;
  function hideSpeech() {
    speechToken++;
    clearTimeout(speechTimer); speechTimer = null;
    var el = $("speech");
    el.classList.remove("show");
    var token = speechToken;
    setTimeout(function () { if (token === speechToken) el.textContent = ""; }, 260);
  }
  function say(text, holdMs) {
    var line = typeof text === "string" ? text.trim() : "";
    if (!line) { hideSpeech(); return; }
    var token = ++speechToken;
    var el = $("speech");
    el.textContent = line;
    el.classList.add("show");
    clearTimeout(speechTimer);
    speechTimer = setTimeout(function () { if (token === speechToken) hideSpeech(); }, holdMs || 3400);
  }
  function placeSanta() {
    var cleared = game.state.clearedFloors || 0;
    $("santa").style.bottom = "calc(" + (cleared * 7.6) + "% + 2px)";
  }
  function santaReact(kind) {
    var s = $("santa");
    s.classList.remove("cheer", "sad");
    void s.offsetWidth;
    if (kind) s.classList.add(kind);
  }

  // ---------- board ----------
  var rowEls = []; // index 0 = floor 1
  function buildBoard() {
    var rows = $("rows");
    rows.innerHTML = "";
    rowEls = [];
    for (var f = MATH.floors; f >= 1; f--) {
      (function (floor) {
        var row = document.createElement("div");
        row.className = "row future";
        row.dataset.tier = tierOf(floor);
        row.dataset.floor = floor;
        var cells = [];
        for (var p = 0; p < MATH.tilesPerFloor; p++) {
          (function (pos) {
            var cell = document.createElement("button");
            cell.className = "cell";
            cell.type = "button";
            cell.setAttribute("aria-label", "Floor " + floor + ", tree " + (pos + 1));
            var img = document.createElement("img");
            img.src = "assets/tree.svg";
            img.alt = "";
            img.draggable = false;
            cell.appendChild(img);
            cell.addEventListener("click", function () { onPick(floor, pos); });
            row.appendChild(cell);
            cells.push(cell);
          })(p);
        }
        var mult = document.createElement("div");
        mult.className = "mult";
        row.appendChild(mult);
        rows.appendChild(row);
        rowEls[floor - 1] = { row: row, cells: cells, mult: mult };
      })(f);
    }
    refreshMultColumn();
  }
  function refreshMultColumn() {
    var m = mode();
    for (var f = 1; f <= MATH.floors; f++) {
      rowEls[f - 1].mult.innerHTML =
        '<span class="floorNo">FLOOR ' + f + "</span>" + fmtMult(m.ladderBp[f - 1] / 10000);
    }
  }
  function resetBoard() {
    for (var f = 1; f <= MATH.floors; f++) {
      var r = rowEls[f - 1];
      r.row.className = "row future";
      r.cells.forEach(function (cell) {
        cell.className = "cell";
        cell.firstChild.src = "assets/tree.svg";
        cell.firstChild.className = "";
      });
    }
    refreshMultColumn();
  }
  function markActiveRow() {
    var st = game.state;
    for (var f = 1; f <= MATH.floors; f++) {
      var r = rowEls[f - 1];
      r.row.classList.toggle("active", st.phase === "climbing" && f === st.clearedFloors + 1);
      r.row.classList.toggle("future", f > st.clearedFloors + (st.phase === "climbing" ? 1 : 0));
      r.row.classList.toggle("banked", st.clearedFloors > 0 && f === st.clearedFloors &&
        (st.phase === "climbing" || st.phase === "cashout" || st.phase === "top"));
    }
  }

  // ---------- particles ----------
  function burst(cell, colors, count, spread) {
    if (reducedMotion) return;
    for (var i = 0; i < count; i++) {
      var s = document.createElement("span");
      s.className = "particle";
      s.style.background = colors[i % colors.length];
      cell.appendChild(s);
      var ang = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      var dist = spread * (0.55 + Math.random() * 0.7);
      var dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist - 14;
      var anim = s.animate([
        { transform: "translate(-50%,-50%) scale(1) rotate(0deg)", opacity: 1 },
        { transform: "translate(calc(-50% + " + dx + "px), calc(-50% + " + dy + "px)) scale(.35) rotate(160deg)", opacity: 0 }
      ], { duration: 520 + Math.random() * 220, easing: "cubic-bezier(.15,.7,.3,1)" });
      anim.onfinish = (function (el) { return function () { el.remove(); }; })(s);
    }
  }
  function sootPuff(cell) {
    if (reducedMotion) return;
    for (var i = 0; i < 9; i++) {
      var s = document.createElement("span");
      s.className = "particle";
      var size = 12 + Math.random() * 16;
      s.style.width = size + "px"; s.style.height = size + "px";
      s.style.borderRadius = "50%";
      s.style.background = "rgba(40,36,34,.75)";
      cell.appendChild(s);
      var dx = (Math.random() - 0.5) * 64, dy = -22 - Math.random() * 42;
      var anim = s.animate([
        { transform: "translate(-50%,-50%) scale(.4)", opacity: .9 },
        { transform: "translate(calc(-50% + " + dx + "px), calc(-50% + " + dy + "px)) scale(1.7)", opacity: 0 }
      ], { duration: 700 + Math.random() * 300, easing: "ease-out" });
      anim.onfinish = (function (el) { return function () { el.remove(); }; })(s);
    }
  }

  // ---------- controls / status ----------
  function refreshControls() {
    var st = game.state;
    var climbing = st.phase === "climbing";
    $("balance").textContent = fmtMoney(balance);
    $("betValue").textContent = fmtMoney(bet());
    $("betMinus").disabled = climbing || betIdx === 0;
    $("betPlus").disabled = climbing || betIdx === BET_STEPS.length - 1;
    document.querySelectorAll(".modeTab").forEach(function (t) {
      t.classList.toggle("active", t.dataset.mode === modeId);
      t.disabled = climbing;
    });
    var climb = $("climbBtn"), cash = $("cashBtn");
    climb.disabled = climbing || busy;
    climb.classList.toggle("ready", !climbing && !busy);
    climb.textContent = climbing ? "Pick a tree" : "Bet";
    cash.disabled = !climbing || busy || st.clearedFloors === 0;
    $("cashValue").textContent = climbing && st.clearedFloors > 0
      ? fmtMoney(game.cashoutValue()) : "";
    $("winValue").textContent = climbing
      ? fmtMoney(game.cashoutValue())
      : fmtMoney(st.payout || 0);
    refreshCommitLine();
    refreshStatus();
    fitHudText();
  }
  // Uniform HUD size; only shrink a value (floor 11px) when a very
  // large amount would otherwise overflow its box — never truncate.
  function fitHudText() {
    ["betValue", "winValue", "cashValue"].forEach(function (id) {
      var el = $(id);
      el.style.fontSize = "";
      var size = 15;
      while (el.scrollWidth > el.clientWidth && size > 11) {
        size -= 0.5;
        el.style.fontSize = size + "px";
      }
    });
  }
  window.addEventListener("resize", fitHudText);
  function refreshCommitLine() {
    var st = game.state;
    if (st.phase === "climbing") {
      $("commitLine").textContent = "Round locked • SHA-256 " + shortHash(st.commitment) +
        " • nonce " + st.nonce;
    } else {
      $("commitLine").textContent = "Verifiable replay (demo, client-side seeds) • next SHA-256 " +
        shortHash(Fair.commitment(nextServerSeed)) + " • nonce " + nextNonce;
    }
  }
  function refreshStatus() {
    var st = game.state, el = $("statusLine");
    if (st.phase === "climbing") {
      var f = st.clearedFloors + 1;
      var bombs = st.mode.coalPerFloor[f - 1];
      el.innerHTML = "Floor <b>" + f + "/10</b> • <b>" + bombs + (bombs === 1 ? " bomb" : " bombs") + " of 5</b> • next <b>" +
        fmtMult(game.nextMultiplier()) + "</b>" +
        (st.clearedFloors > 0 ? " • banked <b>" + fmtMult(game.cashoutMultiplier()) + "</b>" : "");
    } else if (st.phase === "bust") {
      el.innerHTML = "Boom! A bomb on floor <b>" + (st.clearedFloors + 1) + "</b> ends the climb.";
    } else if (st.phase === "cashout") {
      el.innerHTML = "Cashed out at floor <b>" + st.clearedFloors + "</b> for <b>" +
        fmtMult(game.cashoutMultiplier()) + "</b>.";
    } else if (st.phase === "top") {
      el.innerHTML = "Rooftop reached — <b>" + fmtMult(game.cashoutMultiplier()) + "</b>!";
    } else {
      var m = mode();
      el.innerHTML = "<b>" + m.label + "</b> • max <b>" + fmtMult(m.maxWinBp / 10000) +
        "</b> • cash out any time";
    }
  }

  // ---------- round flow ----------
  function startRound() {
    if (busy || game.state.phase === "climbing") return;
    if (balance < bet()) {
      say(balance < BET_STEPS[0]
        ? "Out of demo credits! Reset in the Fairness panel."
        : "Not enough credits for that bet — lower it a step.");
      santaReact("sad");
      Audio.error();
      return;
    }
    balance = Math.round((balance - bet()) * 100) / 100;
    store.set("balance", balance);
    var serverSeed = nextServerSeed;
    var nonce = nextNonce;
    nextNonce += 1;
    store.set("nonce", nextNonce);
    resetBoard();
    game.start(modeId, bet(), serverSeed, clientSeed, nonce);
    roundSettled = false;
    Audio.climbStart();
    var bombs = mode().coalPerFloor[0];
    say("Up we go! Floor 1 — " + bombs + (bombs === 1 ? " bomb" : " bombs") + " hiding behind the trees.");
    placeSanta();
    markActiveRow();
    refreshControls();
  }

  function onPick(floor, pos) {
    var st = game.state;
    if (busy || st.phase !== "climbing" || floor !== st.clearedFloors + 1) return;
    hideSpeech();
    busy = true;
    refreshControls();
    var pickCell = rowEls[floor - 1].cells[pos];
    pickCell.classList.add("anticipate");
    Audio.treePick();
    setTimeout(function () { revealPick(floor, pos); }, reducedMotion ? 30 : 320);
  }
  function revealPick(floor, pos) {
    var result = game.pick(pos);
    var r = rowEls[floor - 1];
    var cell = r.cells[pos];
    var img = cell.firstChild;

    if (result.safe) {
      img.src = "assets/chimney.svg";
      img.className = "reveal";
      cell.classList.add("picked-safe");
      burst(cell, ["#ffcf5c", "#3ecf74", "#fff6e5", "#f0523f"], 16, 52);
      Audio.safePick(floor);
      santaReact("cheer");
      setTimeout(function () {
        // No bomb positions shown during the climb: unpicked trees
        // on passed floors stay trees until the round ends.
        r.row.classList.add("cleared");
        if (game.state.phase === "top") {
          revealAllTiles(function () { busy = false; settleRound(); });
          return;
        }
        busy = false;
        markActiveRow();
        refreshControls();
        var banked = fmtMoney(game.cashoutValue());
        placeSanta();
        if (floor >= 8) say("Careful now — " + banked + " banked. One bomb and it's gone!");
        else if (floor >= 5) say("Higher and higher… " + banked + " banked. Cash out or climb?");
        else say(["Ho ho! A chimney!", "Safe! Lovely climbing.", "No bomb there!"][floor % 3] +
          " Banked " + banked + ".");
      }, reducedMotion ? 60 : 380);
    } else {
      img.src = "assets/bomb.svg";
      img.className = "reveal";
      cell.classList.add("picked-bomb");
      sootPuff(cell);
      $("board").classList.remove("shake"); void $("board").offsetWidth;
      $("board").classList.add("shake");
      Audio.bombBust();
      santaReact("sad");
      setTimeout(function () {
        r.row.classList.add("busted");
        // Apple of Fortune convention: the whole board turns over.
        revealAllTiles(function () {
          busy = false;
          say("Boom! A bomb — soot everywhere, ho ho… oh no.", 4200);
          settleRound();
        });
      }, reducedMotion ? 60 : 460);
    }
    markActiveRow();
  }

  // End-of-round board reveal: every unpicked tree on all 10 floors
  // flips to a chimney or a bomb in a staggered wave (Apple of
  // Fortune convention — the board turns over when the round ends,
  // by bomb or by cash out). Picked tiles keep their treatment; the
  // bust tile keeps its explosion highlight. Bomb positions on
  // floors never attempted are cosmetic, derived from the seeds.
  function revealAllTiles(done) {
    var st = game.state;
    var plan = [];
    for (var f = 1; f <= MATH.floors; f++) {
      var res = st.floorResults[f - 1];
      var bombs = res ? res.coalPositions
        : Fair.deriveCosmeticCoal(st.serverSeed, st.clientSeed, st.nonce,
            f - 1, st.mode.coalPerFloor[f - 1], -1, false);
      for (var pos = 0; pos < MATH.tilesPerFloor; pos++) {
        if (res && pos === res.pick) continue;
        plan.push({ floor: f, pos: pos, bomb: bombs.indexOf(pos) !== -1 });
      }
    }
    var n = 0;
    (function step() {
      if (n >= plan.length) { done(); return; }
      var t = plan[n];
      var cell = rowEls[t.floor - 1].cells[t.pos];
      cell.firstChild.src = t.bomb ? "assets/bomb.svg" : "assets/chimney.svg";
      cell.firstChild.className = "";
      cell.classList.remove("anticipate");
      cell.classList.add(t.bomb ? "bomb-shown" : "safe-shown", "flip-in");
      cell.setAttribute("aria-label", "Floor " + t.floor + ", revealed " + (t.bomb ? "bomb" : "chimney"));
      if (!reducedMotion && n % 3 === 0) Audio.flip(n);
      n++;
      if (reducedMotion) step();
      else setTimeout(step, 24);
    })();
  }

  function onCashOut() {
    var st = game.state;
    if (busy || st.phase !== "climbing" || st.clearedFloors === 0) return;
    hideSpeech();
    game.cashOut();
    busy = true;
    refreshControls();
    revealAllTiles(function () { busy = false; settleRound(); });
  }

  function settleRound() {
    if (roundSettled) return;
    roundSettled = true;
    var st = game.state;
    var payout = st.payout;
    var mult = st.clearedFloors > 0 ? game.cashoutMultiplier() : 0;

    history.unshift({
      time: Date.now(), nonce: st.nonce, mode: st.mode.id, bet: st.bet,
      picks: st.picks.slice(), cleared: st.clearedFloors, result: st.phase,
      payout: payout, serverSeed: st.serverSeed, clientSeed: st.clientSeed,
      commitment: st.commitment
    });
    history = history.slice(0, 30);
    store.set("history", history);
    nextServerSeed = Fair.randomHex(32); // fresh secret for the next round

    markActiveRow();
    refreshControls();

    placeSanta();
    if (st.phase === "bust") {
      celebrate("BOOM!", "0", "A bomb on floor " + (st.clearedFloors + 1) + " ends the climb", "bust", 1900);
      return;
    }
    var tier = st.phase === "top" ? "rooftop"
      : mult >= 100 ? "epic" : mult >= 25 ? "super" : mult >= 5 ? "big" : "nice";
    if (st.phase === "top") Audio.topWin(); else Audio.cashOut(tier);
    santaReact("cheer");
    say(st.phase === "top"
      ? "THE ROOFTOP! Down the chimney we go, ho ho ho!"
      : "Smart climbing! Credits secured, ho ho ho!", 4600);
    var title = st.phase === "top" ? "ROOFTOP REACHED!"
      : tier === "epic" ? "EPIC WIN" : tier === "super" ? "SUPER WIN"
      : tier === "big" ? "BIG WIN" : "NICE WIN";
    countUpCelebration(title, payout, fmtMult(mult) + " • floor " + st.clearedFloors, tier, function () {
      balance = Math.round((balance + payout) * 100) / 100;
      store.set("balance", balance);
      refreshControls();
    });
    confettiBurst(tier === "rooftop" || tier === "epic" ? 220 : tier === "super" ? 160 : tier === "big" ? 110 : 60);
  }

  // ---------- celebration ----------
  var celebrateTimer = null;
  function celebrate(title, amount, sub, tier, holdMs) {
    var box = $("celebrate");
    box.className = "tier-" + tier;
    $("celebrateArt").src = tier === "bust" ? "assets/bomb.svg"
      : tier === "rooftop" || tier === "epic" ? "assets/gift.svg" : "assets/chimney.svg";
    $("celebrateTitle").textContent = title;
    $("celebrateAmount").textContent = amount;
    $("celebrateSub").textContent = sub;
    box.hidden = false;
    clearTimeout(celebrateTimer);
    celebrateTimer = setTimeout(function () { box.hidden = true; }, holdMs || 2200);
  }
  var countSkip = false;
  function countUpCelebration(title, amount, sub, tier, onDone) {
    var hold = tier === "rooftop" ? 5200 : tier === "epic" ? 4600 : tier === "super" ? 4000 : tier === "big" ? 3400 : 2800;
    celebrate(title, "0", sub, tier, hold);
    var el = $("celebrateAmount");
    if (reducedMotion) { el.textContent = fmtMoney(amount); onDone(); return; }
    countSkip = false;
    var t0 = performance.now(), lastTick = 0;
    var dur = tier === "rooftop" ? 2400 : tier === "epic" ? 2100 : tier === "super" ? 1800 : tier === "big" ? 1400 : 1000;
    function frame(t) {
      var k = countSkip ? 1 : Math.min(1, (t - t0) / dur);
      var eased = 1 - Math.pow(1 - k, 3);
      el.textContent = fmtMoney(amount * eased);
      if (k < 1 && t - lastTick > 90) { Audio.countTick(); lastTick = t; }
      if (k < 1) requestAnimationFrame(frame);
      else { el.textContent = fmtMoney(amount); Audio.countEnd(); onDone(); }
    }
    requestAnimationFrame(frame);
  }

  // ---------- snow + confetti canvas ----------
  var canvas = $("snow"), ctx = canvas.getContext("2d");
  var flakes = [], confetti = [];
  function sizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener("resize", sizeCanvas);
  sizeCanvas();
  for (var i = 0; i < (reducedMotion ? 0 : 70); i++) {
    flakes.push({
      x: Math.random() * canvas.width, y: Math.random() * canvas.height,
      r: 1 + Math.random() * 2.6, vy: 0.35 + Math.random() * 0.8,
      sway: Math.random() * Math.PI * 2, vs: 0.004 + Math.random() * 0.01
    });
  }
  function confettiBurst(n) {
    if (reducedMotion) return;
    var colors = ["#ffcf5c", "#f0523f", "#3ecf74", "#fff6e5", "#7fd4e8"];
    for (var i = 0; i < n; i++) {
      confetti.push({
        x: canvas.width / 2 + (Math.random() - 0.5) * canvas.width * 0.5,
        y: canvas.height * 0.32,
        vx: (Math.random() - 0.5) * 7, vy: -3 - Math.random() * 6,
        w: 5 + Math.random() * 6, h: 3 + Math.random() * 5,
        rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
        color: colors[i % colors.length], life: 130 + Math.random() * 70
      });
    }
  }
  (function snowLoop() {
    requestAnimationFrame(snowLoop);
    if (document.hidden) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "rgba(255,255,255,.85)";
    flakes.forEach(function (f) {
      f.y += f.vy; f.sway += f.vs;
      f.x += Math.sin(f.sway) * 0.45;
      if (f.y > canvas.height + 4) { f.y = -4; f.x = Math.random() * canvas.width; }
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
    });
    confetti = confetti.filter(function (c) { return c.life > 0 && c.y < canvas.height + 20; });
    confetti.forEach(function (c) {
      c.x += c.vx; c.y += c.vy; c.vy += 0.14; c.vx *= 0.99; c.rot += c.vr; c.life--;
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot);
      ctx.fillStyle = c.color; ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ctx.restore();
    });
  })();

  // ---------- mode tabs ----------
  function bombMeta(m) {
    var uniq = m.coalPerFloor.filter(function (v, i, a) { return a.indexOf(v) === i; });
    return uniq.length === 1 ? uniq[0] + (uniq[0] === 1 ? " bomb" : " bombs")
      : uniq[0] + "–" + uniq[uniq.length - 1] + " bombs";
  }
  var DISPLAY_ORDER = ["easy", "classic", "medium", "hard"];
  function displayModes() {
    return DISPLAY_ORDER.map(function (id) { return MATH.modeById(id); });
  }
  function buildTabs() {
    var nav = $("modeTabs");
    displayModes().forEach(function (m) {
      var b = document.createElement("button");
      b.className = "modeTab"; b.dataset.mode = m.id; b.type = "button";
      b.innerHTML = '<span class="tabName">' + m.label + '</span><span class="tabMeta">' +
        bombMeta(m) + "</span>";
      b.addEventListener("click", function () {
        if (game.state.phase === "climbing" || modeId === m.id) return;
        modeId = m.id; store.set("mode", modeId);
        game.reset(); resetBoard(); markActiveRow(); refreshControls();
        Audio.modeSelect();
        say(m.label + " mode — max " + fmtMult(m.maxWinBp / 10000) + ". " +
          (m.id === "hard" ? "Brave! 3 bombs on every floor." :
           m.id === "easy" ? "Gentle climbing, steady chimneys." :
           m.id === "medium" ? "A proper challenge, ho ho." :
           "It gets spicier near the top!"));
      });
      nav.appendChild(b);
    });
    var introModes = $("introModes");
    displayModes().forEach(function (m) {
      var chip = document.createElement("span");
      chip.className = "introChip";
      chip.style.setProperty("--tab-a", getComputedStyle(document.querySelector('.modeTab[data-mode="' + m.id + '"]')).getPropertyValue("--tab-a"));
      chip.style.setProperty("--tab-b", getComputedStyle(document.querySelector('.modeTab[data-mode="' + m.id + '"]')).getPropertyValue("--tab-b"));
      chip.innerHTML = "<b>" + m.label + "</b> max " + fmtMult(m.maxWinBp / 10000);
      introModes.appendChild(chip);
    });
  }

  // ---------- rules panel ----------
  function buildRules() {
    var cards = displayModes().map(function (m) {
      return '<div class="modeCard" style="--tab-a:var(--x)"><b>' + m.label + "</b><br>" +
        bombMeta(m) + " per floor<br>Max win " + fmtMultExact(m.maxWinBp) + "</div>";
    }).join("");
    $("rulesModes").innerHTML = '<div class="modeCards">' + cards + "</div>";
    document.querySelectorAll("#rulesModes .modeCard").forEach(function (card, i) {
      var tab = document.querySelector('.modeTab[data-mode="' + displayModes()[i].id + '"]');
      var cs = getComputedStyle(tab);
      card.style.setProperty("--tab-a", cs.getPropertyValue("--tab-a"));
      card.style.setProperty("--tab-b", cs.getPropertyValue("--tab-b"));
    });
    $("rulesLadders").innerHTML = displayModes().map(function (m) {
      var rowsHtml = "";
      for (var f = 1; f <= MATH.floors; f++) {
        rowsHtml += "<tr><td>" + f + "</td><td>" + m.coalPerFloor[f - 1] + "</td><td>" +
          fmtMultExact(m.ladderBp[f - 1]) + "</td><td>" +
          (MATH.survivalProb(m, f) * 100).toFixed(2) + "%</td></tr>";
      }
      return '<table class="ladder"><caption>' + m.label + " — max " + fmtMultExact(m.maxWinBp) +
        "</caption><tr><th>Floor</th><th>Bombs</th><th>Multiplier</th><th>Reach chance</th></tr>" +
        rowsHtml + "</table>";
    }).join("");
  }

  // ---------- fairness panel ----------
  function refreshFairPanel() {
    $("nextCommit").textContent = Fair.commitment(nextServerSeed);
    $("clientSeedInput").value = clientSeed;
    $("nextNonce").textContent = nextNonce;
    var list = $("historyList");
    if (!history.length) {
      list.innerHTML = '<p class="fairNote">No rounds yet. Climb!</p>';
      return;
    }
    list.innerHTML = "";
    history.forEach(function (h) {
      var m = MATH.modeById(h.mode);
      var div = document.createElement("div");
      div.className = "histItem";
      var resText = h.result === "bust" ? "BUST floor " + (h.cleared + 1)
        : h.result === "top" ? "TOP FLOOR" : "CASHED OUT floor " + h.cleared;
      div.innerHTML =
        '<div class="histHead"><span>#' + h.nonce + " • " + m.label + " • bet " + fmtMoney(h.bet) +
        '</span><span class="res-' + h.result + '">' + resText + " • " +
        (h.payout > 0 ? "+" + fmtMoney(h.payout) : "0") + "</span></div>" +
        "<div>Picks: " + h.picks.map(function (p) { return p + 1; }).join(", ") + "</div>" +
        "<div>Commitment: <code>" + h.commitment + "</code></div>" +
        "<div>Server seed (revealed): <code>" + h.serverSeed + "</code></div>" +
        "<div>Client seed: <code>" + h.clientSeed + "</code></div>" +
        '<button class="smallBtn" type="button">Verify replay</button>' +
        '<div class="verifyResult"></div>';
      div.querySelector("button").addEventListener("click", function () {
        var v = Fair.verifyRound(h.serverSeed, h.clientSeed, h.nonce, m, h.picks);
        var commitOk = Fair.commitment(h.serverSeed) === h.commitment;
        var payoutOk = Math.round(h.bet * v.payoutBp / 100) / 100 === h.payout;
        var ok = commitOk && payoutOk && v.result === h.result && v.clearedFloors === h.cleared;
        var out = div.querySelector(".verifyResult");
        out.className = "verifyResult " + (ok ? "ok" : "bad");
        out.textContent = ok
          ? "✓ Replay matches: " + v.result + ", " + v.clearedFloors + " floors cleared, payout " +
            fmtMoney(h.bet * v.payoutBp / 10000) + ". Commitment verified."
          : "✗ MISMATCH — commitment " + (commitOk ? "ok" : "BAD") + ", replay " + v.result +
            "/" + v.clearedFloors + " floors.";
        Audio.click();
      });
      list.appendChild(div);
    });
  }
  function buildVerifyForm() {
    var sel = $("vMode");
    displayModes().forEach(function (m) {
      var o = document.createElement("option");
      o.value = m.id; o.textContent = m.label;
      sel.appendChild(o);
    });
    $("verifyBtn").addEventListener("click", function () {
      var out = $("verifyOut");
      try {
        var server = $("vServer").value.trim().toLowerCase();
        var client = $("vClient").value.trim();
        var nonce = parseInt($("vNonce").value, 10);
        var picks = $("vPicks").value.split(/[,\s]+/).filter(Boolean)
          .map(function (s) { return parseInt(s, 10) - 1; });
        if (!/^[0-9a-f]{64}$/.test(server)) throw new Error("Server seed must be 64 hex characters.");
        if (!client) throw new Error("Client seed is required.");
        if (!(nonce >= 0)) throw new Error("Nonce must be a number ≥ 0.");
        if (!picks.length || picks.some(function (p) { return !(p >= 0 && p <= 4); }))
          throw new Error("Picks must be tree numbers 1–5, comma separated.");
        var m = MATH.modeById(sel.value);
        var v = Fair.verifyRound(server, client, nonce, m, picks);
        var lines = v.floors.map(function (fl) {
          return "Floor " + fl.floor + ": pick tree " + (fl.pick + 1) + ", draw r=" + fl.r +
            " vs " + fl.coalCount + " bombs → " + (fl.safe ? "CHIMNEY" : "BOMB") +
            " (bombs shown at trees " + fl.coalPositions.map(function (p) { return p + 1; }).join(",") + ")";
        });
        lines.push("Result: " + v.result.toUpperCase() + " • cleared " + v.clearedFloors +
          " floors • payout " + fmtMultExact(v.payoutBp) + " of bet");
        lines.push("Commitment of this server seed: " + Fair.commitment(server));
        out.textContent = lines.join("\n");
      } catch (e) {
        out.textContent = "Error: " + e.message;
      }
      Audio.click();
    });
  }

  // ---------- wiring ----------
  function openOverlay(id) { hideSpeech(); $(id).hidden = false; Audio.click(); }
  function closeOverlays() {
    $("rulesOverlay").hidden = true;
    $("fairOverlay").hidden = true;
    $("settingsOverlay").hidden = true;
  }
  function refreshSoundUI() {
    $("muteBtn").classList.toggle("muted", Audio.isMuted());
    $("muteBtn").setAttribute("aria-pressed", Audio.isMuted() ? "true" : "false");
    $("muteBtn").setAttribute("aria-label", Audio.isMuted() ? "Unmute sound" : "Mute sound");
    $("muteLabel").textContent = Audio.isMuted() ? "Muted" : "Sound on";
    [["musicToggle", Audio.isMusicEnabled()], ["sfxToggle", Audio.isSfxEnabled()],
     ["muteToggle", Audio.isMuted()]].forEach(function (pair) {
      var el = $(pair[0]);
      el.setAttribute("aria-pressed", pair[1] ? "true" : "false");
      el.classList.toggle("on", pair[1]);
      el.querySelector("span").textContent = pair[1] ? "On" : "Off";
    });
  }
  document.querySelectorAll("[data-close]").forEach(function (b) {
    b.addEventListener("click", function () { closeOverlays(); Audio.click(); });
  });
  document.querySelectorAll(".overlay").forEach(function (ov) {
    ov.addEventListener("click", function (e) { if (e.target === ov) closeOverlays(); });
  });
  $("rulesBtn").addEventListener("click", function () { openOverlay("rulesOverlay"); });
  $("fairBtn").addEventListener("click", function () { refreshFairPanel(); openOverlay("fairOverlay"); });
  $("settingsBtn").addEventListener("click", function () { refreshSoundUI(); openOverlay("settingsOverlay"); });
  $("muteBtn").addEventListener("click", function () {
    Audio.setMuted(!Audio.isMuted());
    refreshSoundUI();
    if (!Audio.isMuted()) Audio.click();
  });
  $("musicToggle").addEventListener("click", function () {
    Audio.setMusicEnabled(!Audio.isMusicEnabled()); refreshSoundUI(); Audio.click();
  });
  $("sfxToggle").addEventListener("click", function () {
    Audio.setSfxEnabled(!Audio.isSfxEnabled()); refreshSoundUI(); Audio.click();
  });
  $("muteToggle").addEventListener("click", function () {
    Audio.setMuted(!Audio.isMuted()); refreshSoundUI();
    if (!Audio.isMuted()) Audio.click();
  });
  $("celebrate").addEventListener("click", function () { countSkip = true; });
  $("betMinus").addEventListener("click", function () {
    if (betIdx > 0 && game.state.phase !== "climbing") {
      betIdx--; store.set("betIdx", betIdx); Audio.betStep(false); refreshControls();
    }
  });
  $("betPlus").addEventListener("click", function () {
    if (betIdx < BET_STEPS.length - 1 && game.state.phase !== "climbing") {
      betIdx++; store.set("betIdx", betIdx); Audio.betStep(true); refreshControls();
    }
  });
  $("climbBtn").addEventListener("click", startRound);
  $("cashBtn").addEventListener("click", onCashOut);
  $("clientSeedInput").addEventListener("change", function () {
    var v = this.value.trim().slice(0, 64);
    if (v) { clientSeed = v; store.set("clientSeed", clientSeed); refreshCommitLine(); }
    this.value = clientSeed;
  });
  $("randomSeedBtn").addEventListener("click", function () {
    clientSeed = Fair.randomHex(8);
    store.set("clientSeed", clientSeed);
    $("clientSeedInput").value = clientSeed;
    Audio.click();
  });
  $("resetDemoBtn").addEventListener("click", function () {
    balance = 10000; history = []; nextNonce = 1;
    clientSeed = Fair.randomHex(8);
    nextServerSeed = Fair.randomHex(32);
    store.set("balance", balance); store.set("history", history);
    store.set("nonce", nextNonce); store.set("clientSeed", clientSeed);
    game.reset(); resetBoard(); markActiveRow(); refreshControls(); refreshFairPanel();
    say("Fresh demo — 10,000 credits. Ho ho ho!");
    Audio.click();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeOverlays();
    if (!$("intro").classList.contains("gone")) return;
    if (e.key >= "1" && e.key <= "5" && game.state.phase === "climbing") {
      onPick(game.state.clearedFloors + 1, parseInt(e.key, 10) - 1);
    }
    if (e.key === " " && game.state.phase !== "climbing" &&
        $("rulesOverlay").hidden && $("fairOverlay").hidden) {
      e.preventDefault(); startRound();
    }
  });

  // ---------- intro ----------
  $("playBtn").addEventListener("click", function () {
    $("intro").classList.add("gone");
    Audio.unlock();
    Audio.click();
    say("Ho ho ho! Pick a mode and press Bet.");
    setTimeout(function () { $("intro").style.display = "none"; }, 500);
  });

  // ---------- init ----------
  buildTabs();
  buildBoard();
  buildRules();
  buildVerifyForm();
  markActiveRow();
  refreshControls();
  refreshSoundUI();
  placeSanta();
})();
