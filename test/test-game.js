// DOM + SFX butunlesikligi: buton davranislari + oyun olaylarinin ses tetiklemesi
var log = [];
function mkCanvas(w, h) {
  return { width: w, height: h, getContext: function () { return new Proxy({}, { get: function (t, k) { return (k in t) ? t[k] : function () {}; }, set: function (t, k, v) { t[k] = v; return true; } }); } };
}
var soundBtnHandlers = [];
var els = {
  board: mkCanvas(300, 600), next: mkCanvas(120, 120),
  score: { textContent: "" }, "hi-score": { textContent: "" },
  level: { textContent: "" }, lines: { textContent: "" },
  overlay: { hidden: true }, "overlay-text": { textContent: "" },
  "overlay-btn": { textContent: "", addEventListener: function () {} },
  "sound-toggle": {
    textContent: "", _attrs: {}, classList: { toggle: function () {} },
    setAttribute: function (k, v) { this._attrs[k] = v; },
    addEventListener: function (type, fn) { soundBtnHandlers.push(fn); }
  }
};
var keyHandlers = [];
global.document = {
  getElementById: function (id) { return els[id]; },
  addEventListener: function (type, fn) { if (type === "keydown") keyHandlers.push(fn); }
};
var rafQueue = [];
global.requestAnimationFrame = function (fn) { rafQueue.push(fn); return rafQueue.length; };
global.localStorage = { _d: {}, getItem: function (k) { return this._d[k] || null; }, setItem: function (k, v) { this._d[k] = String(v); } };
function Param() { this.value = 0; }
Param.prototype.setValueAtTime = function () {};
Param.prototype.linearRampToValueAtTime = function () {};
Param.prototype.exponentialRampToValueAtTime = function () {};
function Node() { this.gain = new Param(); this.frequency = new Param(); }
Node.prototype.connect = function () {};
Node.prototype.start = function () { log.push("osc"); };
Node.prototype.stop = function () {};
global.window = { AudioContext: function () { this.currentTime = 0; this.state = "running"; this.destination = new Node(); this.resume = function () {}; this.createGain = function () { return new Node(); }; this.createOscillator = function () { return new Node(); }; } };
global.setTimeout = function (fn) { return 1; };
global.clearTimeout = function () {};

require(process.argv[3]); // sfx
require(process.argv[2]); // tetris
var sfx = global.window.TetrisSfx;

function press(key) { keyHandlers.forEach(function (h) { h({ key: key, preventDefault: function () {} }); }); }
function frames(n, dt) { var ts = 0; for (var i = 0; i < n; i++) { ts += dt || 50; var q = rafQueue; rafQueue = []; q.forEach(function (f) { f(ts); }); } }

var fails = 0;
function check(name, cond) { console.log((cond ? "PASS " : "FAIL ") + name); if (!cond) fails++; }

check("sese gore buton etiketi", els["sound-toggle"].textContent.indexOf("ACIK") >= 0 && els["sound-toggle"]._attrs["aria-pressed"] === "true");

var n0 = log.length;
press("Enter"); // baslat -> uiClick + musik
frames(3);
check("baslatma ses cikardi", log.length > n0 && sfx.musicOn);

n0 = log.length;
press("ArrowLeft"); frames(1);
check("kaydirma sesi", log.length > n0);
n0 = log.length;
press("ArrowUp"); frames(1);
check("cevirme sesi", log.length > n0);
n0 = log.length;
press("ArrowDown"); frames(1);
check("yavas dusus sesi", log.length > n0);
n0 = log.length;
press(" "); frames(2);
check("sert birakisma sesi", log.length > n0);

press("p");
check("duraklatinca musik durdu", sfx.musicOn === false);
press("p");
check("devam edince musik dondu", sfx.musicOn === true);

// oyun sonuna kadar oyna
var ended = false;
for (var t = 0; t < 400 && !ended; t++) { frames(1, 100); press(" "); if (els["overlay-text"].textContent === "OYUN BITTI") ended = true; }
check("oyun bitti", ended);
check("oyun sonunda musik sustu", sfx.musicOn === false);

// ses ac/kapa butonu
var clicks = soundBtnHandlers[0];
clicks();
check("buton ile sessize alindi", sfx.muted === true && els["sound-toggle"].textContent.indexOf("KAPALI") >= 0);
check("sessizlik kaydedildi", global.localStorage.getItem("tetris.muted") === "1");
n0 = log.length;
press(" "); frames(2); press("ArrowLeft");
check("sessiz modda ses uretilmedi", log.length === n0);
clicks();
check("tekrar acildi", sfx.muted === false);
press("r");
check("R sonrasi musik oynuyor", sfx.musicOn === true);

console.log(fails === 0 ? "INTEGRATION PASSED" : fails + " FAILED");
process.exit(fails ? 1 : 0);
