/* ==========================================================================
   ReuXs — Stage 02 philosophy deck
   Wheel, drag, keys, dots and arrows all drive one spatial slide stack with
   a live completion readout (01 · 00% → 04 · 100%).
   ========================================================================== */
(function () {
  'use strict';

  var app = window.SpatialApp;
  var deck = document.getElementById('deck');
  if (!app || !deck) return;

  var slides = Array.prototype.slice.call(deck.querySelectorAll('.deck-slide'));
  if (!slides.length) return;

  var indexEl = document.getElementById('deck-index');
  var valueEl = document.getElementById('deck-value');
  var liveEl = document.getElementById('deck-live');
  var dots = Array.prototype.slice.call(document.querySelectorAll('[data-slide-go]'));
  var arrows = Array.prototype.slice.call(document.querySelectorAll('[data-deck-dir]'));

  var STAGE = 1;
  var active = 0;
  var shownPct = 0;
  var pctFrom = 0;
  var pctTo = 0;
  var pctAt = 0;
  var PCT_MS = 800;

  var wheelLock = 0;
  var dragAcc = 0;
  var dragLock = 0;

  function pad(value) {
    return String(value).padStart(2, '0');
  }

  function render() {
    slides.forEach(function (slide, index) {
      var state = index === active ? 'active' : index < active ? 'prev' : 'next';
      slide.dataset.state = state;
      slide.setAttribute('aria-hidden', String(index !== active));
    });

    dots.forEach(function (dot, index) {
      dot.classList.toggle('is-active', index === active);
      dot.setAttribute('aria-selected', String(index === active));
      dot.tabIndex = index === active ? 0 : -1;
    });

    if (indexEl) indexEl.textContent = pad(active + 1);
    if (liveEl) liveEl.textContent = 'Slide ' + (active + 1) + ' of ' + slides.length + '. ' + slides[active].querySelector('.deck-title').textContent.trim();

    pctFrom = shownPct;
    pctTo = (active / (slides.length - 1)) * 100;
    pctAt = performance.now();
  }

  function goTo(next) {
    var clamped = Math.max(0, Math.min(slides.length - 1, next));
    if (clamped === active) return false;
    active = clamped;
    render();
    return true;
  }

  function step(direction) {
    return goTo(active + direction);
  }

  function tick(now) {
    window.requestAnimationFrame(tick);
    var t = Math.min(1, (now - pctAt) / PCT_MS);
    var eased = 1 - Math.pow(1 - t, 3);
    shownPct = pctFrom + (pctTo - pctFrom) * eased;
    if (valueEl) valueEl.textContent = pad(Math.round(shownPct)) + '%';
  }

  /* ------------------------------------------------------------- controls -- */

  dots.forEach(function (dot) {
    dot.addEventListener('click', function () {
      goTo(Number(dot.dataset.slideGo));
    });
  });

  arrows.forEach(function (arrow) {
    arrow.addEventListener('click', function () {
      step(Number(arrow.dataset.deckDir));
    });
  });

  app.on('wheel', function (payload) {
    if (app.stage !== STAGE) return false;

    var now = performance.now();
    if (now < wheelLock) return true;

    if (Math.abs(payload.delta) < 8) return true;
    var moved = step(payload.delta > 0 ? 1 : -1);
    wheelLock = now + 620;

    // Let the camera take over once the deck is finished in that direction.
    return moved || (payload.delta > 0 ? active < slides.length - 1 : active > 0);
  });

  app.on('drag', function (payload) {
    if (app.stage !== STAGE) return false;

    var now = performance.now();
    if (now < dragLock) return true;

    dragAcc += payload.dx + payload.dy * 0.55;

    if (Math.abs(dragAcc) >= 64) {
      var direction = dragAcc < 0 ? 1 : -1;
      dragAcc = 0;
      dragLock = now + 230;
      var moved = step(direction);
      if (!moved) {
        // At the edge: release the gesture so the camera can keep rotating.
        return false;
      }
    }

    return true;
  });

  app.on('dragend', function () {
    dragAcc = 0;
  });

  app.on('key', function (payload) {
    if (app.stage !== STAGE) return false;

    if (payload.key === 'ArrowRight' || payload.key === 'ArrowDown') {
      payload.event.preventDefault();
      if (!step(1)) return false;
      return true;
    }

    if (payload.key === 'ArrowLeft' || payload.key === 'ArrowUp') {
      payload.event.preventDefault();
      if (!step(-1)) return false;
      return true;
    }

    return false;
  });

  app.on('stagechange', function (payload) {
    if (payload.stage === STAGE) render();
  });

  render();
  window.requestAnimationFrame(function (now) {
    pctAt = now;
    tick(now);
  });
})();
