/* FitMe sound effects — tiny WebAudio synth, no audio files.
   Everything is wrapped in try/catch: sound must never break the app. */
(function () {
  "use strict";
  var ctx = null, master = null;
  var muted = false;
  try { muted = localStorage.getItem("fitmeMuted") === "1"; } catch (e) {}

  function ensure() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return ctx;
  }
  // Browsers only allow audio after a user gesture — unlock on first interaction.
  ["pointerdown", "keydown", "touchstart"].forEach(function (ev) {
    document.addEventListener(ev, function () {
      try { var c = ensure(); if (c && c.state === "suspended") c.resume(); } catch (e) {}
    }, { passive: true });
  });

  function tone(freq, delay, dur, type, vol) {
    var o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + (delay || 0);
    o.type = type || "sine";
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.12, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(delay, dur, vol) {
    var t = ctx.currentTime + (delay || 0);
    var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource(); src.buffer = buf;
    var f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 2400; f.Q.value = 0.7;
    var g = ctx.createGain(); g.gain.value = vol || 0.18;
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t);
  }

  var sounds = {
    click:   function () { tone(700, 0, 0.06, "triangle", 0.06); },
    pop:     function () { tone(520, 0, 0.07, "sine", 0.10); tone(880, 0.04, 0.08, "sine", 0.07); },
    shutter: function () { noise(0, 0.07, 0.22); noise(0.07, 0.05, 0.12); tone(1400, 0.01, 0.05, "square", 0.03); },
    success: function () { tone(880, 0, 0.12, "sine", 0.11); tone(1174, 0.09, 0.12, "sine", 0.11); tone(1568, 0.18, 0.22, "sine", 0.10); },
    warn:    function () { tone(220, 0, 0.16, "sawtooth", 0.06); tone(185, 0.14, 0.22, "sawtooth", 0.06); },
    add:     function () { tone(1046, 0, 0.09, "triangle", 0.10); tone(1568, 0.07, 0.16, "triangle", 0.10); },
    remove:  function () { tone(660, 0, 0.08, "triangle", 0.09); tone(440, 0.07, 0.14, "triangle", 0.09); },
    win:     function () { [523, 659, 784, 1046].forEach(function (f, i) { tone(f, i * 0.1, 0.18, "triangle", 0.10); }); }
  };

  function play(name) {
    if (muted || !sounds[name]) return;
    try {
      if (!ensure()) return;
      if (ctx.state === "suspended") ctx.resume();
      sounds[name]();
    } catch (e) { /* never surface audio failures */ }
  }

  // Soft click on any button (except the mute toggle itself).
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (t && t.closest && t.closest("button") && !t.closest("#soundToggle")) play("click");
  });

  function renderToggle() {
    var b = document.getElementById("soundToggle");
    if (b) { b.textContent = muted ? "🔇" : "🔊"; b.setAttribute("aria-label", muted ? "Unmute sounds" : "Mute sounds"); }
  }
  document.addEventListener("DOMContentLoaded", function () {
    renderToggle();
    var b = document.getElementById("soundToggle");
    if (b) b.addEventListener("click", function (e) {
      e.preventDefault();
      muted = !muted;
      try { localStorage.setItem("fitmeMuted", muted ? "1" : "0"); } catch (err) {}
      renderToggle();
      if (!muted) play("pop");
    });
  });

  window.FitSounds = { play: play, isMuted: function () { return muted; } };
})();
