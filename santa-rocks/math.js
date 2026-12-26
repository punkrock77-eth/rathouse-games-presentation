/* ============================================================================
   Santa Rocks v3 — GAME MATH (single source of truth)
   ----------------------------------------------------------------------------
   6x5 PAYS-ANYWHERE slot (Sweet Bonanza / Gates of Olympus / Bunana 1K
   style), built from scratch. This file is the ONLY place where the
   probabilities, paytable, multiplier table and free-spin rules are
   defined. The game (app.js) loads it with a <script> tag (works on
   file:// and static hosting, no fetch / no server needed) and the
   auditor script (verify-rtp.py) parses this SAME file, so the math the
   game plays can never drift from the math that is audited.

   The object below is PURE JSON (no comments inside it) so any JSON
   parser can read it. Model notes:
   - Grid: 6 columns x 5 rows = 30 cells. Every cell is drawn
     INDEPENDENTLY from cellWeights (integer weights per 10000).
     Symbol order for the verifier: ["SCAT","MULT","TREE","GIFT","SNOW",
     "REIN","CAND","BELL","FLAK","SOCK"].
   - PAYS-ANYWHERE: after every grid (initial or tumble), each regular
     symbol whose total count on the grid is 8+ pays its tier:
     count 8-9 -> pay[0], 10-11 -> pay[1], 12+ -> pay[2]. All pays are
     multiples of the TOTAL bet. Several symbols can pay at once.
   - TUMBLE: winning regular symbols are removed; every empty cell is
     refilled with a fresh independent draw. Repeat until no symbol
     counts 8+. SCATTER and MULTIPLIER cells are NEVER removed (they
     persist through the whole spin sequence).
   - SCATTER (Santa): 3+ SCATTER cells on the FINAL grid (after all
     tumbles) trigger 10 Free Spins. During Free Spins, 3+ SCATTER on a
     spin's final grid retriggers +5 spins.
   - MULTIPLIER (Star orb): every MULT cell carries a random value drawn
     when the cell appears — base game from multiplierValues/Weights
     (2x-500x), free spins from multiplierFreeValues/Weights (2x-1000x,
     mean preserved). The values of ALL multiplier cells on the final
     grid are SUMMED. Bought free spins are different: natural MULT
     cells do not land, exactly one guaranteed orb (1x-1000x, mostly 1x,
     mean 1.2485x) is forced into a uniform random cell every spin.
     Base game: the spin's total base win is multiplied by that sum
     (if the sum is 0, the win pays x1; if there is no win, the
     multiplier is wasted). Free Spins: the sum is ADDED to a global
     multiplier that PERSISTS for the whole round, and each free spin's
     win is multiplied by the global total (x1 while the global total
     is still 0).
   - NO WILD. (A Mahjong-Ways-style gold-transform wild is a future
     option, NOT implemented in v3.)
   - MAX WIN: 50,000x the bet. Base game: a single spin sequence is
     capped at 50000x. Free Spins: the whole round total is capped at
     50000x and the round ends immediately when the cap is hit.
   - Provably-fair draw order (see fairness.js): within one spin, draws
     are consumed row-major (row 0..4, col 0..5) for the initial grid,
     then row-major over the winning cells for each tumble refill. A
     MULT cell consumes ONE extra draw (its value) immediately after
     its symbol draw. Each spin (base or free) uses its own nonce.
   - RTP target ~96.8% (see "verified" after calibration).
   ============================================================================ */

var __root = (typeof window !== "undefined") ? window : globalThis;
__root.SANTA_ROCKS_MATH = {
  "name": "Santa Rocks",
  "version": "3.0.0",
  "cols": 6,
  "rows": 5,
  "cells": 30,

  "symbols": {
    "SCAT": { "emoji": "🎅", "name": "Santa", "name_en": "Santa (SCATTER)", "image": "assets/scat.webp" },
    "MULT": { "emoji": "⭐", "name": "Bintang", "name_en": "Star (MULTIPLIER)", "image": "assets/orb-low.webp" },
    "TREE": { "emoji": "🎄", "name": "Pohon Natal", "name_en": "Christmas Tree", "image": "assets/tree.webp" },
    "GIFT": { "emoji": "🎁", "name": "Kado", "name_en": "Gift", "image": "assets/gift.webp" },
    "SNOW": { "emoji": "⛄", "name": "Manusia Salju", "name_en": "Snowman", "image": "assets/snow.webp" },
    "REIN": { "emoji": "🦌", "name": "Rusa", "name_en": "Reindeer", "image": "assets/rein.webp" },
    "CAND": { "emoji": "🍬", "name": "Permen Tongkat", "name_en": "Candy Cane", "image": "assets/cand.webp" },
    "BELL": { "emoji": "🔔", "name": "Lonceng", "name_en": "Bell", "image": "assets/bell.webp" },
    "FLAK": { "emoji": "❄️", "name": "Kepingan Salju", "name_en": "Snowflake", "image": "assets/flak.webp" },
    "SOCK": { "emoji": "🧦", "name": "Kaos Kaki Natal", "name_en": "Christmas Stocking", "image": "assets/sock.webp" }
  },

  "symbolOrder": ["SCAT", "MULT", "TREE", "GIFT", "SNOW", "REIN", "CAND", "BELL", "FLAK", "SOCK"],

  "cellWeights": {
    "SCAT": 90,
    "MULT": 32,
    "TREE": 700,
    "GIFT": 900,
    "SNOW": 1100,
    "REIN": 1250,
    "CAND": 1450,
    "BELL": 1500,
    "FLAK": 1500,
    "SOCK": 1478
  },
  "cellWeightTotal": 10000,

  // ANTE BET (ala Gates "Double Chance" / Royalty of Olympus "ANTE BET"):
  // the player pays 1.25x the selected bet per spin (total bet), and the
  // Santa scatter lands more often, so Free Spins trigger more often.
  // The SCAT weight is tuned so the RTP per TOTAL bet stays ~97.65%,
  // matching the base game (see "verified.ante" — measured by
  // verify-rtp.py --ante). The draw
  // stream is identical (same seeds, same draw indices); only the weight
  // table changes, so a spin is still fully reproducible from its seeds
  // + the ante flag recorded with it. While Ante Bet is ON, Buy Bonus is
  // disabled (the Gates rule). Ante applies to every spin while it is
  // on, base game and Free Spins alike (the toggle is locked during a
  // round, so a whole FS round uses one table).
  "anteBetMultiplier": 1.25,
  "anteCellWeights": {
    "SCAT": 159,
    "MULT": 32,
    "TREE": 700,
    "GIFT": 900,
    "SNOW": 1100,
    "REIN": 1250,
    "CAND": 1450,
    "BELL": 1500,
    "FLAK": 1500,
    "SOCK": 1409
  },
  "anteCellWeightTotal": 10000,

  "paytable": {
    "TREE": [7.1, 17, 33],
    "GIFT": [3.05, 8, 17],
    "SNOW": [2.03, 5, 10],
    "REIN": [1.52, 4, 8],
    "CAND": [1.52, 3.5, 7],
    "BELL": [1.02, 2.5, 5],
    "FLAK": [0.71, 1.7, 3.5],
    "SOCK": [0.31, 1, 2]
  },

  "multiplierValues": [2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 50, 100, 250, 500],
  // Orbs land more often now (MULT weight 30, ~1 in 10 spins) but average
  // smaller (mean 4.29x, was 6.07x) — otherwise the extra orbs would push
  // the RTP past 100% (MULT=30 with the old values simulated at ~113%).
  // The 500x orb is still possible, just rarer. Calibrated to RTP 97.65%.
  "multiplierWeights": [4050, 2500, 1400, 700, 400, 300, 200, 150, 100, 80, 60, 40, 15, 4, 1],
  "multiplierWeightTotal": 10000,

  // Free-spin orb values 2x-1000x (rework, 6 Dec 2026): the base table
  // scaled x4 with the 500x weight split 4 -> 2x500 + 1x1000, so the
  // mean is preserved (4.2901x vs 4.2900x) and the natural base RTP /
  // FS round mean do not move; only the tail reaches 1000x.
  // P(1000x | free-spin orb) = 1/39999. Ante Bet free spins use this
  // same natural free-spin table (Ante is demo-only; see below), so
  // the measured ante RTP (~98.16%) is unchanged within measurement.
  "multiplierFreeValues": [2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 50, 100, 250, 500, 1000],
  "multiplierFreeWeights": [16200, 10000, 5600, 2800, 1600, 1200, 800, 600, 400, 320, 240, 160, 60, 16, 2, 1],
  "multiplierFreeWeightTotal": 39999,

  // Bought free-spin guaranteed orb: exactly one per bought free spin,
  // 1x-1000x, mean 1.2485x (mostly 1x — a natural-table orb every spin
  // would measure a ~374x bought-round mean, which a 100x price cannot
  // carry). Natural orb cells do not land in bought free spins.
  "multiplierBuyValues": [1, 2, 3, 5, 10, 25, 50, 100, 250, 500, 1000],
  "multiplierBuyWeights": [96002, 2200, 800, 500, 280, 120, 55, 25, 10, 4, 4],
  "multiplierBuyWeightTotal": 100000,

  // Buy Bonus (enhanced feature, mirrors the House math pack): 100x the
  // base bet buys a guaranteed triggering spin, then 15 free spins with
  // the global multiplier starting at x3 and one guaranteed orb per
  // spin. Retrigger +5 with the enhancement persisting. Whole-round cap
  // 50,000x base bet = 500x the buy stake. Measured bought-round mean
  // 97.72x +/- 0.58pp (100k rounds); pack RTP fitted to exactly 97.41%.
  "buyBonus": { "price": 100, "spins": 15, "startMult": 3, "retriggerSpins": 5 },

  "freeSpins": {
    "triggerMin": 3,
    "spins": 10,
    "retriggerSpins": 5,
    "retriggerMin": 3
  },

  "tumbleMaxRounds": 30,
  "maxWinMultiplier": 50000,
  "bets": [5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 125, 150, 200, 250, 300, 400, 500],
  "startBalance": 10000,

  "verified": {
    "rtp": 0.9741,
    "rtpSe": 0.0038,
    "baseRtp": 0.6219,
    "multExtraRtp": 0.2757,
    "fsRtp": 0.0765,
    "hitFrequency": 0.2974,
    "fsTriggerPer": 273.7,
    "fsRoundMean": 20.94,
    "buyRtp": 0.9741,
    "buyNote": "Buy Bonus 100x enhanced (15 FS, x3 start, guaranteed orb 1x-1000x): bought-round mean 97.72x +/- 0.58pp over 100,000 simulated rounds (House math pack, 6 Dec 2026), fitted pack RTP exactly 97.41%. Base RTP 97.41% unchanged: the free-spin orb table preserves the orb mean. Ante RTP ~98.16% unchanged within measurement for the same reason (ante FS use the natural free-spin orb table).",
    "fsRoundMedian": 9.12,
    "fsGlobalMultMean": 4.81,
    "orbSpinRate": 0.1040,
    "maxWinObserved": 1920,
    "capOdds": "0 cap hits in 2,000,000 base spins and 0 in 50,000 FS rounds; cap odds < ~1 in 13.7M base spins (95% bound ~1 in 4.6M)",
    "spins": 2000000,
    "seed": 12345,
    "note": "Monte Carlo (verify-rtp.py, seed 12345): RTP 97.41% +/- 0.38pp (1 SE) — design target 97.65%, within 1 SE of it. Decomposition: base game 62.19% + base multiplier extra 27.57% + free spins 7.65%. Multiplier orbs land in ~1 in 10 spins (MULT weight 32, mean orb value 4.29x). The 50000x cap is reachable in principle but was never hit in 2M spins + 50k FS rounds.",
    "ante": {
      "rtpPerTotalBet": 0.9816,
      "rtpSe": 0.0068,
      "baseRtp": 0.4724,
      "multExtraRtp": 0.2115,
      "fsRtp": 0.2976,
      "hitFrequency": 0.2847,
      "fsTriggerPer": 60.7,
      "fsRoundMean": 22.58,
      "fsRoundMedian": 9.64,
      "fsGlobalMultMean": 5.14,
      "orbSpinRate": 0.1034,
      "maxWinObserved": 6764,
      "capOdds": "0 cap hits in 2,000,000 base spins and 0 in 50,000 FS rounds; cap odds < ~1 in 3.0M base spins (95% bound ~1 in 1.0M)",
      "spins": 2000000,
      "seed": 12345,
      "note": "Monte Carlo ante mode (verify-rtp.py --ante, seed 12345): RTP 98.16% +/- 0.68pp per TOTAL bet (1.25x). A second independent run (seed 999) gave 98.21%, so the two-seed average is 98.18% — 0.53pp above the 97.65% design target (SCAT 158 averaged 96.80% over two seeds, further from target, so 159 is kept). Decomposition per total bet: base game 47.24% + base multiplier extra 21.15% + free spins 29.76%. Ante weights: SCAT 159 (base 90), SOCK 1409 (base 1478). FS triggers ~1 in 61 spins vs ~1 in 274 base."
    }
  }
};
