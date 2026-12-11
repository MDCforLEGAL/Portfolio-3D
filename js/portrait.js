/* ==========================================================================
   ReuXs — ASCII / binary digital portrait
   Rasterises a hooded head-and-shoulders silhouette into a character field,
   with silver highlights and dark-crimson rim characters.
   ========================================================================== */
(function () {
  'use strict';

  var canvas = document.getElementById('portrait-canvas');
  if (!canvas) return;

  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  var DENSITY = ' ¸:;·-=+*#%▓';
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var cols = 0;
  var rows = 0;
  var cellW = 0;
  var cellH = 0;
  var mask = null;
  var seed = 1;
  var flickerId = 0;

  function hash(x, y) {
    var n = Math.sin(x * 127.1 + y * 311.7 + seed * 43.7) * 43758.5453;
    return n - Math.floor(n);
  }

  function buildMask() {
    var off = document.createElement('canvas');
    off.width = cols;
    off.height = rows;
    var m = off.getContext('2d');
    m.fillStyle = '#000';
    m.fillRect(0, 0, cols, rows);
    m.fillStyle = '#fff';

    // Shoulders
    m.beginPath();
    m.ellipse(cols * 0.5, rows * 1.18, cols * 0.36, rows * 0.44, 0, 0, Math.PI * 2);
    m.fill();

    // Neck
    m.fillRect(cols * 0.5 - cols * 0.055, rows * 0.6, cols * 0.11, rows * 0.18);

    // Head
    m.beginPath();
    m.ellipse(cols * 0.5, rows * 0.375, cols * 0.145, rows * 0.235, 0, 0, Math.PI * 2);
    m.fill();

    // Hood
    m.beginPath();
    m.ellipse(cols * 0.5, rows * 0.4, cols * 0.225, rows * 0.32, 0, Math.PI, Math.PI * 2);
    m.fill();

    try {
      mask = m.getImageData(0, 0, cols, rows).data;
    } catch (error) {
      mask = null;
    }
  }

  function draw() {
    if (!mask) return;

    var width = canvas.width;
    var height = canvas.height;
    ctx.clearRect(0, 0, width, height);
    ctx.textBaseline = 'middle';
    ctx.font = '500 ' + Math.max(6, Math.round(cellH * 0.92)) + 'px "JetBrains Mono", ui-monospace, monospace';

    for (var y = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++) {
        var i = (y * cols + x) * 4;
        var inside = mask[i + 3] / 255;
        if (inside < 0.4) continue;

        var n = hash(x, y);
        var level = inside * (0.42 + 0.58 * n);

        if (level < 0.18) continue;

        var charIndex = Math.min(DENSITY.length - 1, Math.floor(level * DENSITY.length));
        var char = DENSITY[charIndex];
        if (char === ' ') continue;

        var cx = (x + 0.5) * cellW;
        var cy = (y + 0.5) * cellH;

        // Centre of the silhouette holds silver digits; the rim burns crimson.
        var edge = level < 0.52;
        var digit = n > 0.78;

        if (digit) {
          char = n > 0.89 ? '1' : '0';
          ctx.fillStyle = 'rgba(248, 250, 252, ' + (0.16 + level * 0.3).toFixed(3) + ')';
        } else if (edge) {
          ctx.fillStyle = 'rgba(220, 38, 38, ' + (0.2 + level * 0.55).toFixed(3) + ')';
        } else {
          ctx.fillStyle = 'rgba(203, 213, 225, ' + (0.08 + level * 0.24).toFixed(3) + ')';
        }

        ctx.fillText(char, cx - cellW * 0.5, cy);
      }
    }
  }

  function resize() {
    var box = canvas.parentElement.getBoundingClientRect();
    var w = Math.max(220, Math.round(box.width));
    var h = Math.max(160, Math.round(box.height));
    var dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);

    cellW = w < 460 ? 6 : 8.4;
    cellH = cellW * 1.42;
    cols = Math.max(12, Math.floor(w / cellW));
    rows = Math.max(10, Math.floor(h / cellH));

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildMask();
    draw();
  }

  function startFlicker() {
    if (reduceMotion) return;
    window.clearInterval(flickerId);
    flickerId = window.setInterval(function () {
      seed = (seed + 1) % 997;
      draw();
    }, 260);
  }

  if ('ResizeObserver' in window) {
    var ro = new ResizeObserver(function () {
      window.clearTimeout(resize.debounce);
      resize.debounce = window.setTimeout(resize, 160);
    });
    ro.observe(canvas.parentElement);
  } else {
    window.addEventListener('resize', resize);
  }

  resize();
  startFlicker();

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      window.clearInterval(flickerId);
      flickerId = 0;
    } else {
      startFlicker();
    }
  });
})();
