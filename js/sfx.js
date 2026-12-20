(function () {
  "use strict";

  // NES/Game Boy tarzı kare dalga ses motoru (Web Audio ile sentez, dosya yok)
  function chFreq(c) { return 440 * Math.pow(2, (c - 69) / 12); }

  function Sfx() {
    this.ctx = null;
    this.muted = false;
    this.musicOn = false;
    this.seqTimer = null;
    this.step = 0;
  }

  Sfx.prototype.ensure = function () {
    if (!this.ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.9;
      this.sfxGain.connect(this.master);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.22;
      this.musicGain.connect(this.master);
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
    return true;
  };

  // Tek kare: OS'ler kare dalgayi dolayli yoldan daha sert tutar
  Sfx.prototype.beep = function (opts) {
    if (this.muted || !this.ensure()) return;
    var t0 = this.ctx.currentTime + (opts.delay || 0);
    var osc = this.ctx.createOscillator();
    osc.type = opts.type || "square";
    osc.frequency.setValueAtTime(opts.f0, t0);
    if (opts.f1 && opts.f1 !== opts.f0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, opts.f1), t0 + opts.dur);
    }
    var g = this.ctx.createGain();
    var vol = opts.vol || 0.25;
    var a = opts.attack || 0.004;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + a);
    if (opts.hold) {
      g.gain.setValueAtTime(vol, t0 + opts.dur - 0.02);
    }
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);
    osc.connect(g);
    g.connect(opts.dest || this.sfxGain);
    osc.start(t0);
    osc.stop(t0 + opts.dur + 0.03);
  };

  var N = { A2: 45, A3: 57, B3: 59, C4: 60, D4: 62, E4: 64, F4: 65, Fs4: 66, G4: 67, A4: 69, B4: 71, C5: 72, D5: 74, E5: 76, Fs5: 78, G5: 79, A5: 81, C6: 84 };

  // --- Efektler ---
  Sfx.prototype.move = function () { this.beep({ f0: 520, dur: 0.03, vol: 0.10 }); };
  Sfx.prototype.rotate = function () { this.beep({ f0: 660, f1: 880, dur: 0.07, vol: 0.15 }); };
  Sfx.prototype.softDrop = function () { this.beep({ f0: 180, dur: 0.025, vol: 0.07 }); };
  Sfx.prototype.hardDrop = function () {
    this.beep({ f0: 220, f1: 60, dur: 0.12, vol: 0.28 });
    this.beep({ f0: 110, f1: 50, dur: 0.1, vol: 0.2, type: "triangle", delay: 0.01 });
  };
  Sfx.prototype.lock = function () { this.beep({ f0: 130, f1: 95, dur: 0.07, vol: 0.22, type: "triangle" }); };

  // Satir temizleme: NES Tetris'teki hizli asagi tarama sesi
  Sfx.prototype.lineClear = function (n) {
    var steps = 8 + n * 3;
    var base = 1050;
    for (var i = 0; i < steps; i++) {
      this.beep({
        f0: base * Math.pow(0.78, i),
        dur: 0.045, vol: 0.16,
        delay: i * 0.035
      });
    }
    
    if (n >= 4) {
      // Tetris! vurusu
      this.beep({ f0: chFreq(N.C5), dur: 0.12, vol: 0.22, delay: 0.34 });
      this.beep({ f0: chFreq(N.E5), dur: 0.12, vol: 0.22, delay: 0.44 });
      this.beep({ f0: chFreq(N.C6), dur: 0.3, vol: 0.24, delay: 0.54 });
      this.beep({ f0: chFreq(N.C5), dur: 0.3, vol: 0.14, delay: 0.54, type: "triangle" });
    } else {
      this.beep({ f0: chFreq(N.E5), dur: 0.09, vol: 0.18, delay: steps * 0.035 });
    }
  };

  Sfx.prototype.levelUp = function () {
    var seq = [N.C5, N.E5, N.G5, N.C6];
    for (var i = 0; i < seq.length; i++) {
      this.beep({ f0: chFreq(seq[i]), dur: 0.1, vol: 0.18, delay: i * 0.09 });
    }
  };

  // 8-bit "turuntu" - klasik oyun sonu jingle'i
  Sfx.prototype.gameOver = function () {
    var seq = [N.A4, N.Fs4, N.F4, N.E4, N.D4, N.B3, N.C4, N.A3];
    for (var i = 0; i < seq.length; i++) {
      var d = i === seq.length - 1 ? 0.45 : 0.16;
      this.beep({ f0: chFreq(seq[i]), dur: d, vol: 0.2, delay: i * 0.17 });
      if (i % 2 === 0) {
        this.beep({ f0: chFreq(seq[i] - 12), dur: d * 0.9, vol: 0.1, type: "triangle", delay: i * 0.17 });
      }
    }
  };

  Sfx.prototype.pause = function () { this.beep({ f0: 740, f1: 520, dur: 0.09, vol: 0.14 }); };
  Sfx.prototype.uiClick = function () { this.beep({ f0: 780, dur: 0.04, vol: 0.12 }); };

  // --- Musik: Korobeiniki (Type-A melodisi), NES'teki gibi tek kare dalga ---
  var MELODY = [
    [N.E5, 2], [N.B4, 1], [N.C5, 1], [N.D5, 2], [N.C5, 1], [N.B4, 1],
    [N.A4, 2], [N.A4, 1], [N.C5, 1], [N.E5, 2], [N.D5, 1], [N.C5, 1],
    [N.B4, 3], [N.C5, 1], [N.D5, 2], [N.E5, 2],
    [N.C5, 2], [N.A4, 2], [N.A4, 4], [0, 2],
    [N.D5, 3], [N.F4, 1], [N.A4, 2], [N.G4, 1], [N.F4, 1],
    [N.E5, 3], [N.C5, 1], [N.D5, 2], [N.E5, 2],
    [N.C5, 2], [N.A4, 2], [N.A4, 4], [0, 2]
  ];

  Sfx.prototype.startMusic = function () {
    if (!this.ensure() || this.musicOn) return;
    this.musicOn = true;
    this.step = 0;
    var self = this;
    var beat = 0.19; // ~157 BPM, NES hizinda
    function schedule() {
      if (!self.musicOn) return;
      var item = MELODY[self.step % MELODY.length];
      self.step++;
      var dur = item[1] * beat;
      if (item[0] > 0) {
        self.beep({ f0: chFreq(item[0]), dur: dur * 0.92, vol: 0.9, dest: self.musicGain });
      }
      self.seqTimer = setTimeout(schedule, dur * 1000);
    }
    schedule();
  };
  Sfx.prototype.stopMusic = function () {
    this.musicOn = false;
    if (this.seqTimer) { clearTimeout(this.seqTimer); this.seqTimer = null; }
  };

  window.TetrisSfx = new Sfx();
})();
