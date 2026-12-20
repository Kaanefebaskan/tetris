// SFX motorunu sahte AudioContext ile dogrulayin
var started = 0, stopped = 0, connects = 0;
function Param() { this.value = 0; }
Param.prototype.setValueAtTime = function () {};
Param.prototype.linearRampToValueAtTime = function () {};
Param.prototype.exponentialRampToValueAtTime = function (v) {
  if (v <= 0) throw new Error("exponentialRamp hedefi 0 olamaz: " + v);
};
function Node(type) { this.type = type; this.gain = new Param(); this.frequency = new Param(); }
Node.prototype.connect = function () { connects++; };
Node.prototype.start = function () { started++; };
Node.prototype.stop = function () { stopped++; };
global.window = {
  AudioContext: function () {
    this.currentTime = 0;
    this.state = "running";
    this.destination = new Node("dest");
    this.resume = function () {};
    this.createGain = function () { return new Node("gain"); };
    this.createOscillator = function () { return new Node("osc"); };
  }
};
var timers = [];
global.setTimeout = function (fn, ms) { timers.push(fn); return timers.length; };
global.clearTimeout = function () { timers.pop; };

require(process.argv[2]);
var sfx = global.window.TetrisSfx;
var fails = 0;
function check(name, cond) { console.log((cond ? "PASS " : "FAIL ") + name); if (!cond) fails++; }

try {
  sfx.move(); sfx.rotate(); sfx.softDrop(); sfx.hardDrop(); sfx.lock();
  sfx.lineClear(1); sfx.lineClear(4); sfx.levelUp(); sfx.gameOver(); sfx.pause(); sfx.uiClick();
  check("tum efektler hatasiz calisti", true);
} catch (e) {
  check("efekt sentezi: " + e.message, false);
}
check("osilator baslatildi (" + started + ")", started > 40);
check("osilator durduruldu", stopped === started);

sfx.startMusic();
check("musik basladi, ilk not caldi", sfx.musicOn && timers.length === 1);
timers[0](); // bir sonraki notu tetikle
check("melodi sonraki nota geciyor", sfx.step === 2);
sfx.stopMusic();
check("musik durdu", sfx.musicOn === false);

sfx.muted = true;
var before = started;
sfx.lineClear(2);
check("sessiz modda yeni ses yok", started === before);

console.log(fails === 0 ? "SFX TESTS PASSED" : fails + " FAILED");
process.exit(fails ? 1 : 0);
