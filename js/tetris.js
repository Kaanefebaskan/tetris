(function () {
  "use strict";

  var COLS = 10, ROWS = 20, CELL = 30;
  var boardCv = document.getElementById("board");
  var bctx = boardCv.getContext("2d");
  var nextCv = document.getElementById("next");
  var nctx = nextCv.getContext("2d");
  var elScore = document.getElementById("score");
  var elHi = document.getElementById("hi-score");
  var elLevel = document.getElementById("level");
  var elLines = document.getElementById("lines");
  var overlay = document.getElementById("overlay");
  var overlayText = document.getElementById("overlay-text");
  var overlayBtn = document.getElementById("overlay-btn");
  var soundBtn = document.getElementById("sound-toggle");
  var sfx = window.TetrisSfx || null;
  function snd(fn) { if (sfx && sfx[fn]) sfx[fn](); }

  // Parsel I: parca tanimlari (renkler + donus halleri)
  var SHAPES = {
    I: [[0, 0], [1, 0], [2, 0], [3, 0]],
    O: [[0, 0], [1, 0], [0, 1], [1, 1]],
    T: [[0, 0], [1, 0], [2, 0], [1, 1]],
    S: [[1, 0], [2, 0], [0, 1], [1, 1]],
    Z: [[0, 0], [1, 0], [1, 1], [2, 1]],
    J: [[0, 0], [0, 1], [1, 1], [2, 1]],
    L: [[2, 0], [0, 1], [1, 1], [2, 1]]
  };
  var BOX = { I: 4, O: 2, T: 3, S: 3, Z: 3, J: 3, L: 3 };
  var FILLS = {
    I: "#3fb6d8", O: "#e0c341", T: "#a86fd6", S: "#5fca7f",
    Z: "#e06a6a", J: "#5b8def", L: "#e0964a"
  };

  var grid, cur, next, bag = [], score, hi, lines, level, state, dropMs, dropAcc, lastTs;

  function loadHi() {
    try { return parseInt(localStorage.getItem("tetris.hi") || "0", 10) || 0; }
    catch (e) { return 0; }
  }
  function saveHi(v) {
    try { localStorage.setItem("tetris.hi", String(v)); } catch (e) {}
  }

  function emptyGrid() {
    var g = [];
    for (var r = 0; r < ROWS; r++) { g.push(new Array(COLS).fill(null)); }
    return g;
  }

  function refillBag() {
    var t = ["I", "O", "T", "S", "Z", "J", "L"];
    for (var i = t.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = t[i]; t[i] = t[j]; t[j] = tmp;
    }
    bag = bag.concat(t);
  }
  function pull() {
    if (bag.length < 4) refillBag();
    return bag.shift();
  }

  function makePiece(type) {
    var box = BOX[type];
    return {
      type: type,
      rot: 0,
      x: Math.floor((COLS - box) / 2),
      y: type === "I" ? -1 : 0
    };
  }

  // Parsel I: donusmus hucreler (saat yonu), pivot = sol ust
  function cellsOf(p) {
    var base = SHAPES[p.type], box = BOX[p.type], out = [], r = p.rot % 4;
    for (var i = 0; i < base.length; i++) {
      var x = base[i][0], y = base[i][1], nx, ny;
      if (r === 0) { nx = x; ny = y; }
      else if (r === 1) { nx = box - 1 - y; ny = x; }
      else if (r === 2) { nx = box - 1 - x; ny = box - 1 - y; }
      else { nx = y; ny = box - 1 - x; }
      out.push([p.x + nx, p.y + ny]);
    }
    return out;
  }

  function fits(p) {
    var c = cellsOf(p);
    for (var i = 0; i < c.length; i++) {
      var x = c[i][0], y = c[i][1];
      if (x < 0 || x >= COLS || y >= ROWS) return false;
      if (y >= 0 && grid[y][x]) return false;
    }
    return true;
  }

  function dropInterval() {
    return Math.max(90, Math.round(800 * Math.pow(0.82, level - 1)));
  }

  function lockAndNext() {
    var c = cellsOf(cur), i;
    for (i = 0; i < c.length; i++) {
      var x = c[i][0], y = c[i][1];
      if (y >= 0) grid[y][x] = cur.type;
    }
    var cleared = 0;
    for (var r = ROWS - 1; r >= 0; r--) {
      var full = true;
      for (var x2 = 0; x2 < COLS; x2++) { if (!grid[r][x2]) { full = false; break; } }
      if (full) {
        grid.splice(r, 1);
        grid.unshift(new Array(COLS).fill(null));
        cleared++;
        r++;
      }
    }
    if (cleared) {
      var prevLevel = level;
      lines += cleared;
      score += [0, 100, 300, 500, 800][cleared] * level;
      level = Math.floor(lines / 10) + 1;
      dropMs = dropInterval();
      if (sfx && sfx.lineClear) sfx.lineClear(cleared);
      if (level > prevLevel) snd("levelUp");
    } else {
      snd("lock");
    }
    cur = next;
    next = makePiece(pull());
    if (!fits(cur)) gameOver();
    draw();
    hud();
  }

  // Parsel II: hareketler + katilma (kick) denemeleri
  function move(dx) {
    if (state !== "playing") return;
    var oldX = cur.x;
    cur.x += dx;
    if (!fits(cur)) cur.x -= dx;
    else if (cur.x !== oldX) snd("move");
    draw();
  }
  function rotate(dir) {
    if (state !== "playing") return;
    var old = cur.rot;
    cur.rot = (cur.rot + dir + 4) % 4;
    var kicks = [0, -1, 1, -2, 2];
    for (var i = 0; i < kicks.length; i++) {
      cur.x += kicks[i];
      if (fits(cur)) { snd("rotate"); draw(); return; }
      cur.x -= kicks[i];
    }
    cur.rot = old;
  }
  function softDrop() {
    if (state !== "playing") return;
    cur.y++;
    if (fits(cur)) { score += 1; dropAcc = 0; snd("softDrop"); hud(); draw(); }
    else { cur.y--; lockAndNext(); }
  }
  function hardDrop() {
    if (state !== "playing") return;
    var d = 0;
    while (fits(cur)) { cur.y++; d++; }
    cur.y--;
    score += (d - 1) * 2;
    snd("hardDrop");
    lockAndNext();
  }

  // Parsel III: cozme / render / HUD
  function square(ctx, x, y, size, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fillRect(x, y, size, 3);
    ctx.fillRect(x, y, 3, size);
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.fillRect(x, y + size - 3, size, 3);
    ctx.fillRect(x + size - 3, y, 3, size);
  }

  function ghostOffset() {
    var g = 0;
    while (true) {
      var test = { type: cur.type, rot: cur.rot, x: cur.x, y: cur.y + g + 1 };
      if (!fits(test)) break;
      g++;
    }
    return g;
  }

  function draw() {
    bctx.clearRect(0, 0, boardCv.width, boardCv.height);
    bctx.strokeStyle = "rgba(255,255,255,0.05)";
    bctx.lineWidth = 1;
    for (var c = 1; c < COLS; c++) {
      bctx.beginPath();
      bctx.moveTo(c * CELL + 0.5, 0);
      bctx.lineTo(c * CELL + 0.5, ROWS * CELL);
      bctx.stroke();
    }
    for (var r = 1; r < ROWS; r++) {
      bctx.beginPath();
      bctx.moveTo(0, r * CELL + 0.5);
      bctx.lineTo(COLS * CELL, r * CELL + 0.5);
      bctx.stroke();
    }
    for (r = 0; r < ROWS; r++) {
      for (c = 0; c < COLS; c++) {
        if (grid[r][c]) square(bctx, c * CELL, r * CELL, CELL, FILLS[grid[r][c]]);
      }
    }
    if (cur) {
      var g = ghostOffset();
      var cells = cellsOf(cur);
      bctx.globalAlpha = 0.22;
      for (var i = 0; i < cells.length; i++) {
        var gx = cells[i][0], gy = cells[i][1] + g;
        if (gy >= 0) square(bctx, gx * CELL, gy * CELL, CELL, FILLS[cur.type]);
      }
      bctx.globalAlpha = 1;
      for (i = 0; i < cells.length; i++) {
        var x = cells[i][0], y = cells[i][1];
        if (y >= 0) square(bctx, x * CELL, y * CELL, CELL, FILLS[cur.type]);
      }
    }
  }

  function drawNext() {
    nctx.clearRect(0, 0, nextCv.width, nextCv.height);
    if (!next) return;
    var cells = cellsOf(next), minX = 9, maxX = -9, minY = 9, maxY = -9;
    for (var i = 0; i < cells.length; i++) {
      minX = Math.min(minX, cells[i][0]); maxX = Math.max(maxX, cells[i][0]);
      minY = Math.min(minY, cells[i][1]); maxY = Math.max(maxY, cells[i][1]);
    }
    var s = 24;
    var ox = (nextCv.width - (maxX - minX + 1) * s) / 2 - minX * s;
    var oy = (nextCv.height - (maxY - minY + 1) * s) / 2 - minY * s;
    for (i = 0; i < cells.length; i++) {
      square(nctx, ox + cells[i][0] * s, oy + cells[i][1] * s, s, FILLS[next.type]);
    }
  }

  function hud() {
    elScore.textContent = score;
    elLevel.textContent = level;
    elLines.textContent = lines;
    elHi.textContent = Math.max(hi, score);
    if (score > hi) { hi = score; saveHi(hi); }
  }

  function showOverlay(text, btn) {
    overlayText.textContent = text;
    overlayBtn.textContent = btn;
    overlay.hidden = false;
  }
  function hideOverlay() { overlay.hidden = true; }

  function startGame() {
    grid = emptyGrid();
    bag = [];
    refillBag();
    score = 0; lines = 0; level = 1;
    dropMs = dropInterval(); dropAcc = 0; lastTs = 0;
    cur = makePiece(pull());
    next = makePiece(pull());
    state = "playing";
    hideOverlay();
    if (sfx) { sfx.ensure(); snd("uiClick"); sfx.startMusic(); }
    hud(); draw(); drawNext();
  }
  function togglePause() {
    if (state === "playing") {
      state = "paused";
      if (sfx) { sfx.stopMusic(); snd("pause"); }
      showOverlay("DURAKLADI", "DEVAM");
    } else if (state === "paused") {
      state = "playing";
      dropAcc = 0;
      if (sfx) { snd("uiClick"); sfx.startMusic(); }
      hideOverlay();
    }
  }
  function gameOver() {
    state = "over";
    if (sfx) { sfx.stopMusic(); snd("gameOver"); }
    hud();
    showOverlay("OYUN BITTI", "TEKRAR OYNA");
  }

  overlayBtn.addEventListener("click", function () {
    if (state === "paused") togglePause();
    else startGame();
  });

  function soundLabel() {
    if (!soundBtn) return;
    var on = sfx && !sfx.muted;
    soundBtn.textContent = on ? "♫ SES: ACIK" : "♫ SES: KAPALI";
    soundBtn.setAttribute("aria-pressed", on ? "true" : "false");
    soundBtn.classList.toggle("off", !on);
  }
  if (soundBtn) {
    soundBtn.addEventListener("click", function () {
      if (!sfx) return;
      sfx.ensure();
      sfx.muted = !sfx.muted;
      if (sfx.muted) sfx.stopMusic();
      else if (state === "playing") sfx.startMusic();
      else snd("uiClick");
      try { localStorage.setItem("tetris.muted", sfx.muted ? "1" : "0"); } catch (e) {}
      soundLabel();
    });
    try {
      if (localStorage.getItem("tetris.muted") === "1") { sfx.muted = true; }
    } catch (e) {}
    soundLabel();
  }

  document.addEventListener("keydown", function (ev) {
    var k = ev.key;
    if (k === "ArrowLeft" || k === "a" || k === "A") { move(-1); ev.preventDefault(); }
    else if (k === "ArrowRight" || k === "d" || k === "D") { move(1); ev.preventDefault(); }
    else if (k === "ArrowUp" || k === "x" || k === "X") { rotate(1); ev.preventDefault(); }
    else if (k === "z" || k === "Z") { rotate(-1); ev.preventDefault(); }
    else if (k === "ArrowDown" || k === "s" || k === "S") { softDrop(); ev.preventDefault(); }
    else if (k === " ") { hardDrop(); ev.preventDefault(); }
    else if (k === "p" || k === "P" || k === "Escape") {
      if (state === "playing" || state === "paused") togglePause();
      ev.preventDefault();
    } else if (k === "r" || k === "R") { startGame(); ev.preventDefault(); }
    else if (k === "Enter") {
      if (state !== "playing") {
        if (state === "paused") togglePause(); else startGame();
      }
      ev.preventDefault();
    }
  });

  function frame(ts) {
    requestAnimationFrame(frame);
    if (state !== "playing") { lastTs = ts; return; }
    if (!lastTs) lastTs = ts;
    var dt = ts - lastTs;
    lastTs = ts;
    if (dt > 1000) dt = dropMs;
    dropAcc += dt;
    var landed = false;
    while (dropAcc >= dropMs) {
      dropAcc -= dropMs;
      cur.y++;
      if (!fits(cur)) { cur.y--; landed = true; break; }
    }
    if (landed) lockAndNext();
    else if (dt > 0) draw();
    if (state === "playing") drawNext();
  }

  state = "idle";
  grid = emptyGrid();
  cur = null; next = null;
  score = 0; lines = 0; level = 1;
  hi = loadHi();
  dropMs = 800; dropAcc = 0; lastTs = 0;
  hud(); draw();
  showOverlay("HAZIR", "BASLAT");
  requestAnimationFrame(frame);
})();
