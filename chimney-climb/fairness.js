// ============================================================================
// Chimney Climb — replay-verifiable fairness module (fairness.js)
// Seeds are generated and held client-side, so rounds are
// replay-verifiable, not house-vs-player provably fair.
// ----------------------------------------------------------------------------
// Same protocol family as the Santa Rocks demo. Per round:
//   1. Before the round, the game shows commitment = SHA-256(serverSeed).
//      serverSeed is a fresh 256-bit WebCrypto secret; clientSeed is set by
//      the player; nonce increments once per round.
//   2. Floor outcomes are derived DETERMINISTICALLY from the HMAC stream:
//        message = "<clientSeed>:<nonce>:<drawIndex>"
//        hmac    = HMAC-SHA256(key = serverSeed, message)
//        word    = first unbiased 32-bit word (rejection sampling,
//                  no modulo bias)
//      DRAW ORDER (fixed, so anyone can replay it):
//        - Outcome draw for floor f (0-based, floor 1 = bottom):
//          drawIndex = f, r = word mod 5 (uniform int 0..4).
//          The pick is COAL iff r < coalCount[f]; otherwise it is safe.
//          So P(safe on floor f) = (5 - coalCount[f]) / 5 exactly,
//          whichever sack you pick.
//        - Cosmetic coal positions for a completed floor f (shown only
//          after that floor is resolved): drawIndex = 100 + f,
//          word mod C(5, coalCount[f]) selects a combination of sack
//          positions (lexicographic order). One deterministic fix-up
//          keeps the picture consistent with the already-decided
//          outcome: if you were safe but your sack is in the drawn set,
//          your sack is swapped out for the smallest position not in
//          the set; if you hit coal but your sack is not in the set,
//          the smallest drawn position is replaced by your sack.
//          Cosmetics never change the outcome or the payout.
//   3. When the round ends (bust, cash out, or top floor cleared) the
//      serverSeed is revealed in the round history, a fresh serverSeed
//      is generated for the next round, and anyone can recompute the
//      whole round from (serverSeed, clientSeed, nonce, mode, picks)
//      with verifyRound().
//
// The SHA-256 / HMAC below is the same plain-JS FIPS 180-4 implementation
// as Santa Rocks (no crypto.subtle, no async), so it works identically on
// file://, static hosting, and Node — and any auditor can reproduce it
// with any reference SHA-256 (e.g. Python hashlib / Node crypto).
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

  // ---- Chimney Climb derivation ----

  // Outcome draw for one floor. floor is 0-based. Returns
  // { r, coal } where r is uniform 0..4 and coal = r < coalCount.
  function deriveFloor(serverSeedHex, clientSeed, nonce, floor, coalCount) {
    var word = deriveWord(serverSeedHex, clientSeed, nonce, floor, 5);
    if (word === null) throw new Error("deriveFloor: no unbiased word found");
    var r = word % 5;
    return { r: r, coal: r < coalCount };
  }

  // All k-combinations of [0..4] in lexicographic order.
  function combinations(k) {
    var out = [];
    (function rec(start, acc) {
      if (acc.length === k) { out.push(acc.slice()); return; }
      for (var i = start; i < 5; i++) { acc.push(i); rec(i + 1, acc); acc.pop(); }
    })(0, []);
    return out;
  }

  // Cosmetic coal positions for a completed floor, derived from the seed
  // (drawIndex 100 + floor) with the consistency fix-up documented above.
  // pick = sack position the player chose (0..4); wasCoal = outcome.
  function deriveCosmeticCoal(serverSeedHex, clientSeed, nonce, floor, coalCount, pick, wasCoal) {
    var combos = combinations(coalCount);
    var word = deriveWord(serverSeedHex, clientSeed, nonce, 100 + floor, combos.length);
    if (word === null) throw new Error("deriveCosmeticCoal: no unbiased word found");
    var set = combos[word % combos.length].slice();
    var idx = set.indexOf(pick);
    if (!wasCoal && idx !== -1) {
      for (var p = 0; p < 5; p++) {
        if (p !== pick && set.indexOf(p) === -1) { set[idx] = p; break; }
      }
    } else if (wasCoal && idx === -1) {
      set[0] = pick;
    }
    return set.sort(function (a, b) { return a - b; });
  }

  // Replay one whole round from its seeds. picks = array of sack
  // positions (0..4), one per floor attempted, in order. Returns:
  //   { floors: [{floor, pick, r, coalCount, safe, coalPositions}],
  //     result: "bust" | "cashout" | "top" | "empty",
  //     clearedFloors, payoutBp }
  // payoutBp is in basis points of stake (payout = stake x payoutBp/10000).
  // A round whose picks all survive and stop before floor 10 is reported
  // as "cashout" at the last cleared floor; clearing floor 10 is "top".
  function verifyRound(serverSeedHex, clientSeed, nonce, mode, picks) {
    var floors = [];
    var cleared = 0;
    var result = picks.length === 0 ? "empty" : "cashout";
    for (var f = 0; f < picks.length && f < 10; f++) {
      var coalCount = mode.coalPerFloor[f];
      var d = deriveFloor(serverSeedHex, clientSeed, nonce, f, coalCount);
      floors.push({
        floor: f + 1,
        pick: picks[f],
        r: d.r,
        coalCount: coalCount,
        safe: !d.coal,
        coalPositions: deriveCosmeticCoal(serverSeedHex, clientSeed, nonce, f, coalCount, picks[f], d.coal)
      });
      if (d.coal) { result = "bust"; break; }
      cleared = f + 1;
    }
    if (result !== "bust" && cleared === 10) result = "top";
    var payoutBp = (result === "bust" || cleared === 0) ? 0 : mode.ladderBp[cleared - 1];
    return { floors: floors, result: result, clearedFloors: cleared, payoutBp: payoutBp };
  }

  // Commitment shown BEFORE a round: SHA-256 of the serverSeed hex string.
  function commitment(serverSeedHex) {
    return sha256Hex(serverSeedHex);
  }

  var api = {
    sha256Hex: sha256Hex,
    hmacSha256Hex: hmacSha256Hex,
    randomHex: randomHex,
    deriveWord: deriveWord,
    deriveFloor: deriveFloor,
    deriveCosmeticCoal: deriveCosmeticCoal,
    combinations: combinations,
    verifyRound: verifyRound,
    commitment: commitment
  };

  root.ChimneyFair = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
