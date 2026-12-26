// ============================================================================
// Chimney Climb — GAME MATH (math.js)
// Generated from the verified model:
//   ~/workspace/games/house-engine-draft/chimney-climb/model.json
// Do not hand-edit ladder values; regenerate from the model instead.
//
// 10 floors x 5 gift sacks. Pick 1 sack per floor; avoid the coal sacks;
// cash out after any cleared floor. Clearing floor f (1-based) pays
// stake x ladderBp[f-1] / 10000. RTP 97.41% in every mode:
// ladderBp[f] = round(9741 / P(survive floors 1..f)) basis points, so the
// expected return is the same whichever floor you cash out on.
// ============================================================================
(function (root) {
  "use strict";
  var MATH = {
    game: "chimney-climb",
    title: "Chimney Climb",
    rtpBp: 9741,
    rtp: 0.9741,
    floors: 10,
    tilesPerFloor: 5,
    modes: [
    {
      id: "classic", label: "Classic",
      coalPerFloor: [1, 1, 1, 1, 2, 2, 2, 3, 3, 4],
      ladderBp: [12176, 15220, 19025, 23781, 39636, 66060, 110100, 275251, 688129, 3440645],
      maxWinBp: 3440645
    },
    {
      id: "easy", label: "Easy",
      coalPerFloor: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      ladderBp: [12176, 15220, 19025, 23781, 29727, 37158, 46448, 58060, 72576, 90720],
      maxWinBp: 90720
    },
    {
      id: "medium", label: "Medium",
      coalPerFloor: [2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
      ladderBp: [16235, 27058, 45097, 75162, 125270, 208783, 347972, 579953, 966589, 1610983],
      maxWinBp: 1610983
    },
    {
      id: "hard", label: "Hard",
      coalPerFloor: [3, 3, 3, 3, 3, 3, 3, 3, 3, 3],
      ladderBp: [24352, 60881, 152203, 380507, 951269, 2378173, 5945434, 14863586, 37158966, 92897415],
      maxWinBp: 92897415
    }
    ]
  };
  MATH.modeById = function (id) {
    for (var i = 0; i < MATH.modes.length; i++) {
      if (MATH.modes[i].id === id) return MATH.modes[i];
    }
    return null;
  };
  // Multiplier (x stake) for clearing floor f (1-based) in a mode.
  MATH.multiplierAt = function (mode, floor) {
    return mode.ladderBp[floor - 1] / 10000;
  };
  // Exact probability of surviving floors 1..f in a mode.
  MATH.survivalProb = function (mode, floor) {
    var p = 1;
    for (var i = 0; i < floor; i++) p *= (MATH.tilesPerFloor - mode.coalPerFloor[i]) / MATH.tilesPerFloor;
    return p;
  };
  root.CHIMNEY_MATH = MATH;
  if (typeof module !== "undefined" && module.exports) module.exports = MATH;
})(typeof window !== "undefined" ? window : globalThis);
