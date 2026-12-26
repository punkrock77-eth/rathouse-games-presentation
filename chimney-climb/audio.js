// Chimney Climb demo — own produced-audio adapter.
// Uses Chimney Climb's own audio engine (audio/chimney-audio.js,
// loaded before this file): original rooftop-climb music loop +
// tension layer, tree rustle, chimney puff chime, bomb boom, tiered
// cash-out fanfares, Santa laughs, ducking, limiter, and no sound
// before the first user gesture. Music / SFX / mute are separate
// labelled settings, persisted in this browser.
(function (root) {
  "use strict";
  var CA = root.ChimneyAudio || null;
  if (CA) CA.init({ basePath: "audio/" });
  function stored(key, fallback) {
    try {
      var v = root.localStorage && root.localStorage.getItem("chimney-" + key);
      return v === null || v === undefined ? fallback : v === "1";
    } catch (e) { return fallback; }
  }
  function store(key, value) {
    try { root.localStorage.setItem("chimney-" + key, value ? "1" : "0"); } catch (e) {}
  }
  var muted = stored("muted", false);
  var musicOn = stored("musicOn", true);
  var sfxOn = stored("sfxOn", true);

  function play(name, detail) { if (CA) CA.play(name, detail || {}); }
  function apply() {
    if (!CA) return;
    CA.setMuted(muted);
    CA.setMusicEnabled(musicOn);
    CA.setSfxEnabled(sfxOn);
  }

  var api = {
    unlock: function () {
      if (!CA) return;
      apply();
      CA.unlock();
      CA.startMusic();
    },
    setMuted: function (m) { muted = !!m; store("muted", muted); apply(); },
    isMuted: function () { return muted; },
    setMusicEnabled: function (on) { musicOn = !!on; store("musicOn", musicOn); apply(); },
    isMusicEnabled: function () { return musicOn; },
    setSfxEnabled: function (on) { sfxOn = !!on; store("sfxOn", sfxOn); apply(); },
    isSfxEnabled: function () { return sfxOn; },
    click: function () { play("button-click"); },
    modeSelect: function () { play("mode-select"); },
    betStep: function (up) { play(up ? "mode-select" : "button-click", { rate: up ? 1.15 : 0.9 }); },
    climbStart: function () { play("bet-start"); if (CA) CA.setTension(0.08); },
    treePick: function () { play("tree-pick"); },
    // floor is 1-based; chime pitch + tension climb with the tower.
    safePick: function (floor) {
      play("reveal-safe", { rate: 1 + (floor - 1) * 0.065 });
      play("ladder-up", { delay: 0.16, gain: 0.8 });
      if (CA) CA.setTension(floor / 10);
    },
    bombBust: function () {
      play("bomb-bust");
      if (CA) CA.setTension(0, 0.7);
    },
    cashOut: function (tier) {
      play("cashout-" + tier, { gain: 0.9 });
      if (tier === "big") play("ho-ho-2", { delay: 0.55 });
      if (tier === "super") play("ho-ho-1", { delay: 0.6 });
      if (tier === "epic") play("ho-ho-3", { delay: 0.65 });
      if (CA) CA.setTension(0, 1.2);
    },
    topWin: function () {
      play("rooftop", { gain: 0.92 });
      play("ho-ho-3", { delay: 0.8 });
      if (CA) CA.setTension(0, 1.6);
    },
    error: function () { play("error-soft"); },
    countTick: function () { play("count-tick", { gain: 0.55 }); },
    flip: function (i) { play("tree-pick", { rate: 0.9 + (i % 10) * 0.045, gain: 0.5 }); },
    countEnd: function () { play("count-end"); }
  };

  root.ChimneyDemoAudio = api;
  // app.js reads window.ChimneyAudio as the adapter; the engine
  // module also publishes that name, so keep the adapter separate
  // and let app.js prefer ChimneyDemoAudio.
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
