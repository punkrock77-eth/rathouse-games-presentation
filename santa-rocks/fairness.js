// ============================================================================
// Santa Rocks v3 — PROVABLY FAIR module (fairness.js)
// ----------------------------------------------------------------------------
// Protocol (per spin):
//   1. Before the spin, the game shows commitment = SHA-256(serverSeed).
//      The serverSeed itself is secret at this point.
//   2. The spin's cells are derived DETERMINISTICALLY from the HMAC stream:
//        message = "<clientSeed>:<nonce>:<drawIndex>"
//        hmac    = HMAC-SHA256(key = serverSeed, message)
//        word    = first unbiased 32-bit word of the HMAC
//        cell    = word mod 10000 mapped through the cumulative
//                  cellWeights (rejection sampling removes modulo bias)
//      A MULTIPLIER cell consumes ONE extra draw immediately after its
//      symbol draw: the value comes from the same stream, mapped through
//      the cumulative orb weights for the spin kind — base game
//      multiplierWeights (2x-500x), free spins multiplierFreeWeights
//      (2x-1000x). BOUGHT free spins (opts.bought): natural MULT cells
//      do not land (MULT weight 0, cell total 9968); after the initial
//      grid, three extra draws force exactly one guaranteed orb —
//      column (word mod 6), row (word mod 5), then its value from
//      multiplierBuyWeights (1x-1000x) — replacing whatever symbol was
//      in that cell. Tumble refills also use MULT weight 0, so the
//      guaranteed orb is the only orb of the spin. Ante free spins use
//      the natural free-spin orb table (Ante is demo-only).
//      Draw order (fixed, so anyone can replay it):
//        - initial grid, row-major (row 0..4, col 0..5);
//        - each tumble refill, row-major over the winning cells only.
//      Each spin (base or free) uses its own nonce, which increments
//      every spin, free spins included.
//   3. After the spin, the serverSeed is revealed in the spin history, a
//      fresh serverSeed is generated for the next spin, and anyone can
//      recompute the whole spin sequence from (serverSeed, clientSeed,
//      nonce) with verifySequence() — it replays the initial grid, every
//      tumble, the multiplier values, the scatter count and the win.
//
// Randomness source: WebCrypto crypto.getRandomValues() for serverSeed and
// the default clientSeed. The SHA-256 / HMAC below is a plain-JS FIPS 180-4
// implementation (no crypto.subtle, no async, no secure-context requirement),
// so it works identically on file://, static hosting, and Node — and any
// auditor can reproduce it with any reference SHA-256 (e.g. Python hashlib).
//
// The same derivation is implemented in verify-rtp.py (Python) and the
// test vector in README.md must match in both languages.
// ============================================================================

(function (root) {
  "use strict";

  // ---- SHA-256 (FIPS 180-4), input Uint8Array -> output Uint8Array(32) ----
  var K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];
  var H0 = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];

  function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }

  function sha256Bytes(msg) {
    var ml = msg.length;
    var bitLenHi = Math.floor((ml / 0x20000000) | 0);
    var bitLenLo = (ml << 3) >>> 0;
    var paddedLen = (((ml + 9 + 63) >> 6) << 6);
    var buf = new Uint8Array(paddedLen);
    buf.set(msg, 0);
    buf[ml] = 0x80;
    buf[paddedLen - 8] = (bitLenHi >>> 24) & 0xff;
    buf[paddedLen - 7] = (bitLenHi >>> 16) & 0xff;
    buf[paddedLen - 6] = (bitLenHi >>> 8) & 0xff;
    buf[paddedLen - 5] = bitLenHi & 0xff;
    buf[paddedLen - 4] = (bitLenLo >>> 24) & 0xff;
    buf[paddedLen - 3] = (bitLenLo >>> 16) & 0xff;
    buf[paddedLen - 2] = (bitLenLo >>> 8) & 0xff;
    buf[paddedLen - 1] = bitLenLo & 0xff;

    var H = H0.slice();
    var W = new Array(64);
    for (var off = 0; off < paddedLen; off += 64) {
      for (var t = 0; t < 16; t++) {
        W[t] = (buf[off + t * 4] << 24) | (buf[off + t * 4 + 1] << 16) |
               (buf[off + t * 4 + 2] << 8) | buf[off + t * 4 + 3];
      }
      for (t = 16; t < 64; t++) {
        var s0 = rotr(W[t - 15], 7) ^ rotr(W[t - 15], 18) ^ (W[t - 15] >>> 3);
        var s1 = rotr(W[t - 2], 17) ^ rotr(W[t - 2], 19) ^ (W[t - 2] >>> 10);
        W[t] = (W[t - 16] + s0 + W[t - 7] + s1) | 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3];
      var e = H[4], f = H[5], g = H[6], h = H[7];
      for (t = 0; t < 64; t++) {
        var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        var ch = (e & f) ^ (~e & g);
        var temp1 = (h + S1 + ch + K[t] + W[t]) | 0;
        var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var temp2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + temp1) | 0;
        d = c; c = b; b = a; a = (temp1 + temp2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0;
      H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0;
      H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    var out = new Uint8Array(32);
    for (var i = 0; i < 8; i++) {
      out[i * 4] = (H[i] >>> 24) & 0xff;
      out[i * 4 + 1] = (H[i] >>> 16) & 0xff;
      out[i * 4 + 2] = (H[i] >>> 8) & 0xff;
      out[i * 4 + 3] = H[i] & 0xff;
    }
    return out;
  }

  // ---- helpers ----
  var HEX = "0123456789abcdef";
  function bytesToHex(bytes) {
    var s = "";
    for (var i = 0; i < bytes.length; i++) {
      s += HEX[(bytes[i] >>> 4) & 0xf] + HEX[bytes[i] & 0xf];
    }
    return s;
  }
  function hexToBytes(hex) {
    if (typeof hex !== "string" || hex.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(hex)) {
      throw new Error("hexToBytes: expected an even-length hex string");
    }
    var out = new Uint8Array(hex.length / 2);
    for (var i = 0; i < out.length; i++) {
      out[i] = parseInt(hex.substr(i * 2, 2), 16);
    }
    return out;
  }
  function utf8Bytes(str) {
    if (typeof TextEncoder !== "undefined") {
      return new TextEncoder().encode(str);
    }
    var out = [], i, c;
    for (i = 0; i < str.length; i++) {
      c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) { out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f)); }
      else { out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f)); }
    }
    return new Uint8Array(out);
  }

  // ---- public API ----
  function sha256Hex(str) {
    return bytesToHex(sha256Bytes(utf8Bytes(str)));
  }

  // HMAC-SHA256. keyHex is the serverSeed (hex string); message is a string.
  function hmacSha256Hex(keyHex, message) {
    var key = hexToBytes(keyHex);
    if (key.length > 64) key = sha256Bytes(key);
    var block = new Uint8Array(64);
    block.set(key, 0);
    var ipad = new Uint8Array(64), opad = new Uint8Array(64);
    for (var i = 0; i < 64; i++) {
      ipad[i] = block[i] ^ 0x36;
      opad[i] = block[i] ^ 0x5c;
    }
    var msg = utf8Bytes(message);
    var inner = new Uint8Array(64 + msg.length);
    inner.set(ipad, 0);
    inner.set(msg, 64);
    var innerHash = sha256Bytes(inner);
    var outer = new Uint8Array(64 + 32);
    outer.set(opad, 0);
    outer.set(innerHash, 64);
    return bytesToHex(sha256Bytes(outer));
  }

  function randomHex(numBytes) {
    var bytes = new Uint8Array(numBytes);
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      crypto.getRandomValues(bytes);
    } else {
      for (var i = 0; i < numBytes; i++) bytes[i] = Math.floor(Math.random() * 256);
      randomHex.usedFallback = true;
    }
    return bytesToHex(bytes);
  }
  randomHex.usedFallback = false;

  // One unbiased 32-bit word from the HMAC stream, rejection-sampled
  // against `total` so `word % total` has NO modulo bias. Returns null
  // if no word in the HMAC passes (astronomically unlikely).
  function deriveWord(serverSeedHex, clientSeed, nonce, drawIndex, total) {
    var message = clientSeed + ":" + nonce + ":" + drawIndex;
    var hmac = hmacSha256Hex(serverSeedHex, message);
    var limit = Math.floor(0x100000000 / total) * total;
    for (var chunk = 0; chunk < hmac.length / 8; chunk++) {
      var word = parseInt(hmac.substr(chunk * 8, 8), 16);
      if (word < limit) return word;
    }
    return null;
  }

  // Draw one cell symbol (index into math.symbolOrder) from the stream.
  // ante=true uses the Ante Bet weight table (anteCellWeights) instead of
  // the base table — same draw stream, same indices, different mapping.
  function deriveCell(serverSeedHex, clientSeed, nonce, drawIndex, math, ante, bought) {
    var weights = ante ? math.anteCellWeights : math.cellWeights;
    var total = ante ? math.anteCellWeightTotal : math.cellWeightTotal;
    if (bought) total -= weights.MULT; // natural orb cells do not land
    if (!weights || !total) throw new Error("deriveCell: missing weight table for ante=" + !!ante);
    var word = deriveWord(serverSeedHex, clientSeed, nonce, drawIndex, total);
    if (word === null) throw new Error("deriveCell: no unbiased word found");
    var v = word % total;
    var acc = 0;
    for (var j = 0; j < math.symbolOrder.length; j++) {
      if (bought && math.symbolOrder[j] === "MULT") continue;
      acc += weights[math.symbolOrder[j]];
      if (v < acc) return j;
    }
    throw new Error("deriveCell: weight table does not sum to total");
  }

  // Draw one multiplier value from the stream. kind: "base" (2x-500x,
  // default), "free" (2x-1000x natural free spins, incl. Ante FS), or
  // "buy" (1x-1000x bought guaranteed orb).
  function deriveMultValue(serverSeedHex, clientSeed, nonce, drawIndex, math, kind) {
    var values = kind === "free" ? math.multiplierFreeValues
      : kind === "buy" ? math.multiplierBuyValues : math.multiplierValues;
    var weights = kind === "free" ? math.multiplierFreeWeights
      : kind === "buy" ? math.multiplierBuyWeights : math.multiplierWeights;
    var total = kind === "free" ? math.multiplierFreeWeightTotal
      : kind === "buy" ? math.multiplierBuyWeightTotal : math.multiplierWeightTotal;
    var word = deriveWord(serverSeedHex, clientSeed, nonce, drawIndex, total);
    if (word === null) throw new Error("deriveMultValue: no unbiased word found");
    var v = word % total;
    var acc = 0;
    for (var j = 0; j < values.length; j++) {
      acc += weights[j];
      if (v < acc) return values[j];
    }
    throw new Error("deriveMultValue: weight table does not sum to total");
  }

  // Replay ONE spin sequence from its seeds, in the exact draw order the
  // game uses. math is the SANTA_ROCKS_MATH object. Returns:
  //   { grids, multValues, drawsUsed, baseWin, scat, multSum, spinWin,
  //     trigger }
  // where grids/multValues are arrays of [row][col] snapshots (index 0 =
  // initial grid, later entries = after each tumble refill), baseWin is
  // the pre-multiplier win in total-bet multiples, spinWin is the
  // post-multiplier win (capped at maxWinMultiplier) WITHOUT the free-spin
  // global multiplier (the caller applies that).
  // opts: { freeSpin: bool, bought: bool } — freeSpin selects the
  // 2x-1000x orb table; bought selects the guaranteed-orb mechanics.
  function verifySequence(serverSeedHex, clientSeed, nonce, math, ante, opts) {
    opts = opts || {};
    var bought = !!opts.bought;
    var orbKind = bought ? "buy" : (opts.freeSpin ? "free" : "base");
    var cols = math.cols, rows = math.rows;
    var order = math.symbolOrder;
    var multIdx = order.indexOf("MULT");
    var scatIdx = order.indexOf("SCAT");
    var regularIdx = ["TREE", "GIFT", "SNOW", "REIN", "CAND", "BELL", "FLAK", "SOCK"]
      .map(function (c) { return order.indexOf(c); });
    var draw = 0;

    function nextCell() {
      var sym = deriveCell(serverSeedHex, clientSeed, nonce, draw, math, ante, bought);
      draw++;
      var val = 0;
      if (sym === multIdx) {
        val = deriveMultValue(serverSeedHex, clientSeed, nonce, draw, math, orbKind);
        draw++;
      }
      return { sym: sym, val: val };
    }

    function snapshot(grid, mval) {
      return {
        grid: grid.map(function (row) { return row.slice(); }),
        mult: mval.map(function (row) { return row.slice(); })
      };
    }

    var grid = [], mval = [];
    for (var r = 0; r < rows; r++) {
      grid.push([]); mval.push([]);
      for (var c = 0; c < cols; c++) {
        var d = nextCell();
        grid[r].push(d.sym);
        mval[r].push(d.val);
      }
    }
    var guaranteed = null;
    if (bought) {
      // Exactly one guaranteed orb: uniform column + row draws, then
      // the value draw (documented order, replayed identically).
      var gw1 = deriveWord(serverSeedHex, clientSeed, nonce, draw, cols); draw++;
      var gw2 = deriveWord(serverSeedHex, clientSeed, nonce, draw, rows); draw++;
      var gcol = gw1 % cols, grow = gw2 % rows;
      var gval = deriveMultValue(serverSeedHex, clientSeed, nonce, draw, math, "buy"); draw++;
      grid[grow][gcol] = multIdx;
      mval[grow][gcol] = gval;
      guaranteed = { col: gcol, row: grow, value: gval };
    }
    var grids = [snapshot(grid, mval)];
    var baseWin = 0;
    for (var round = 0; round < math.tumbleMaxRounds; round++) {
      var counts = {};
      for (var i = 0; i < order.length; i++) counts[i] = 0;
      for (var rr = 0; rr < rows; rr++) {
        for (var cc = 0; cc < cols; cc++) counts[grid[rr][cc]]++;
      }
      var roundWin = 0;
      var winners = {};
      for (var j = 0; j < regularIdx.length; j++) {
        var code = regularIdx[j];
        var cnt = counts[code];
        if (cnt >= 8) {
          var tier = cnt >= 12 ? 2 : (cnt >= 10 ? 1 : 0);
          roundWin += math.paytable[order[code]][tier];
          winners[code] = true;
        }
      }
      if (roundWin <= 0) break;
      baseWin += roundWin;
      for (var r2 = 0; r2 < rows; r2++) {
        for (var c2 = 0; c2 < cols; c2++) {
          if (winners[grid[r2][c2]]) {
            var d2 = nextCell();
            grid[r2][c2] = d2.sym;
            mval[r2][c2] = d2.val;
          }
        }
      }
      grids.push(snapshot(grid, mval));
    }
    var scat = 0, multSum = 0;
    for (var r3 = 0; r3 < rows; r3++) {
      for (var c3 = 0; c3 < cols; c3++) {
        if (grid[r3][c3] === scatIdx) scat++;
        multSum += mval[r3][c3];
      }
    }
    var factor = multSum > 0 ? multSum : 1;
    var spinWin = Math.min(baseWin * factor, math.maxWinMultiplier);
    return {
      grids: grids,
      drawsUsed: draw,
      baseWin: baseWin,
      scat: scat,
      multSum: multSum,
      spinWin: spinWin,
      trigger: scat >= math.freeSpins.triggerMin,
      guaranteed: guaranteed
    };
  }

  // Commitment shown BEFORE a spin: SHA-256 of the serverSeed hex string.
  function commitment(serverSeedHex) {
    return sha256Hex(serverSeedHex);
  }

  var api = {
    sha256Hex: sha256Hex,
    hmacSha256Hex: hmacSha256Hex,
    randomHex: randomHex,
    deriveWord: deriveWord,
    deriveCell: deriveCell,
    deriveMultValue: deriveMultValue,
    verifySequence: verifySequence,
    commitment: commitment
  };

  root.FairSlot = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
