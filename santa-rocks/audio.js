// Santa Rocks demo — produced-audio adapter.
// The real engine is audio/santa-audio.js (loaded before this file):
// produced base/free-spin Jingle Bells arrangements (public domain
// melody, 1857), produced SFX, ducking, limiter, no sound before the
// first gesture. This adapter keeps the demo's legacy AudioEngine
// interface (ensureCtx/startMusic/stopMusic/playTick/playWin/playSting/
// playHoHo/setSfxEnabled) and exposes the full event API for app.js:
// play(name, detail), setMode('fs'|'base'), anticipation start/stop,
// duck, setMusicEnabled. If santa-audio.js failed to load, every call
// is a silent no-op so the game never breaks over sound.
(function (root) {
  "use strict";
  var SA = root.SantaAudio || null;
  if (SA) SA.init({ basePath: "audio/" });
  var muted = false;
  function play(name, detail) { if (SA) SA.play(name, detail || {}); }
  var api = {
    ensureCtx: function () {
      if (!SA) return;
      SA.setMuted(muted); // persisted mute before unlock
      SA.unlock();
    },
    startMusic: function () { if (SA) { api.ensureCtx(); SA.startMusic(); } },
    stopMusic: function () { if (SA) SA.stopMusic(); },
    setMode: function (m) { if (SA) SA.setMode(m); },
    play: play,
    duck: function (db, hold) { if (SA) SA.duck(db, hold); },
    startAnticipation: function () { if (SA) SA.startAnticipation(); },
    stopAnticipation: function () { if (SA) SA.stopAnticipation(); },
    setMuted: function (m) { muted = !!m; if (SA) SA.setMuted(muted); },
    setSfxEnabled: function (on) { if (SA) SA.setSfxEnabled(on); },
    setMusicEnabled: function (on) { if (SA) SA.setMusicEnabled(on); },
    playTick: function () { play("column-land"); },
    playWin: function () { play("tumble-win", { chain: 2 }); },
    playSting: function () { play("congrats"); },
    playHoHo: function () { play("ho-ho-ho"); },
    click: function () { play("button-click"); }
  };
  root.AudioEngine = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
