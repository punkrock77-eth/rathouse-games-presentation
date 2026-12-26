// ============================================================================
// Chimney Climb — ROUND LOGIC (game.js)
// Pure state machine, no DOM. Used by app.js in the browser and directly
// by the Node tests. All outcomes come from fairness.js derivation; this
// module only tracks state and money.
//
// Round lifecycle:
//   start(modeId, bet) -> state "climbing", currentFloor = 1
//   pick(pos)          -> resolves the current floor:
//                           coal  -> state "bust", payout 0
//                           safe  -> clearedFloors++, advance; clearing
//                                    floor 10 -> state "top", auto payout
//   cashOut()          -> only after >= 1 cleared floor; state "cashout",
//                         payout = bet x ladderBp[cleared-1] / 10000
// Money is tracked in credits with 2-decimal rounding on payout.
// ============================================================================
(function (root) {
  "use strict";

  function createGame(math, fair) {
    var state = {
      phase: "idle", // idle | climbing | bust | cashout | top
      mode: null,
      bet: 0,
      clearedFloors: 0,
      picks: [], // sack position per attempted floor
      floorResults: [], // {floor, pick, safe, coalPositions, multiplierBp}
      payout: 0,
      serverSeed: null,
      clientSeed: null,
      nonce: null,
      commitment: null
    };


    function start(modeId, bet, serverSeed, clientSeed, nonce) {
      var mode = math.modeById(modeId);
      if (!mode) throw new Error("start: unknown mode " + modeId);
      if (!(bet > 0)) throw new Error("start: bet must be > 0");
      state.phase = "climbing";
      state.mode = mode;
      state.bet = bet;
      state.clearedFloors = 0;
      state.picks = [];
      state.floorResults = [];
      state.payout = 0;
      state.serverSeed = serverSeed;
      state.clientSeed = clientSeed;
      state.nonce = nonce;
      state.commitment = fair.commitment(serverSeed);
      return state;
    }

    // Multiplier (x bet) the player would collect by cashing out now,
    // or 0 before the first floor is cleared.
    function cashoutMultiplier() {
      if (state.clearedFloors === 0) return 0;
      return state.mode.ladderBp[state.clearedFloors - 1] / 10000;
    }
    // Integer basis-point math so payout rounding is exact and matches
    // any independent replay: cents = round(bet x ladderBp / 100).
    function cashoutValue() {
      if (state.clearedFloors === 0) return 0;
      return Math.round(state.bet * state.mode.ladderBp[state.clearedFloors - 1] / 100) / 100;
    }

    // Multiplier for clearing the NEXT floor (the one being attempted).
    function nextMultiplier() {
      if (state.phase !== "climbing") return 0;
      return state.mode.ladderBp[state.clearedFloors] / 10000;
    }

    function pick(pos) {
      if (state.phase !== "climbing") throw new Error("pick: round is not climbing");
      if (!(pos >= 0 && pos < math.tilesPerFloor)) throw new Error("pick: position out of range");
      var f = state.clearedFloors; // 0-based floor being attempted
      var coalCount = state.mode.coalPerFloor[f];
      var d = fair.deriveFloor(state.serverSeed, state.clientSeed, state.nonce, f, coalCount);
      var safe = !d.coal;
      var result = {
        floor: f + 1,
        pick: pos,
        r: d.r,
        coalCount: coalCount,
        safe: safe,
        coalPositions: fair.deriveCosmeticCoal(
          state.serverSeed, state.clientSeed, state.nonce, f, coalCount, pos, d.coal),
        multiplierBp: safe ? state.mode.ladderBp[f] : 0
      };
      state.picks.push(pos);
      state.floorResults.push(result);
      if (!safe) {
        state.phase = "bust";
        state.payout = 0;
      } else {
        state.clearedFloors = f + 1;
        if (state.clearedFloors === math.floors) {
          state.phase = "top";
          state.payout = cashoutValue();
        }
      }
      return result;
    }

    function cashOut() {
      if (state.phase !== "climbing") throw new Error("cashOut: round is not climbing");
      if (state.clearedFloors === 0) throw new Error("cashOut: clear a floor first");
      state.phase = "cashout";
      state.payout = cashoutValue();
      return state.payout;
    }

    function reset() {
      state.phase = "idle";
      state.mode = null;
      state.bet = 0;
      state.clearedFloors = 0;
      state.picks = [];
      state.floorResults = [];
      state.payout = 0;
      state.serverSeed = null;
      state.commitment = null;
      return state;
    }

    return {
      state: state,
      start: start,
      pick: pick,
      cashOut: cashOut,
      reset: reset,
      cashoutMultiplier: cashoutMultiplier,
      cashoutValue: cashoutValue,
      nextMultiplier: nextMultiplier
    };
  }

  var api = { createGame: createGame };
  root.ChimneyGame = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
