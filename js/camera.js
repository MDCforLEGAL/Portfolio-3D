/* ==========================================================================
   ReuXs — spatial camera
   Wheel / drag inertia / touch swipe / keyboard drive a 3D camera that
   travels through four stacked depth stages.
   ========================================================================== */
(function () {
  'use strict';

  var app = window.SpatialApp;
  var scene = document.getElementById('scene');
  var world = document.getElementById('world');
  if (!app || !scene || !world) return;

  var DEPTH = app.depth;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var camZ = app.stage * DEPTH;
  var rotX = 0;
  var rotY = 0;
  var velX = 0;
  var velY = 0;
  var parX = 0;
  var parY = 0;

  var dragging = false;
  var moved = 0;
  var lastX = 0;
  var lastY = 0;
  var startX = 0;
  var startY = 0;
  var suppressClick = false;
  var suppressTimer = 0;

  var wheelAcc = 0;
  var wheelAt = 0;
  var wheelLock = 0;

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function applyTransform() {
    world.style.transform =
      'translate3d(0px, 0px, ' + camZ.toFixed(2) + 'px) ' +
      'rotateX(' + (rotX - parY * 1.8).toFixed(3) + 'deg) ' +
      'rotateY(' + (rotY + parX * 2.6).toFixed(3) + 'deg)';
  }

  function markTransit() {
    document.body.classList.add('is-transiting');
    window.clearTimeout(markTransit.timer);
    markTransit.timer = window.setTimeout(function () {
      document.body.classList.remove('is-transiting');
    }, 1200);
  }

  app.on('stagechange', markTransit);

  /* --------------------------------------------------------------- frame -- */

  var last = 0;

  function tick(now) {
    window.requestAnimationFrame(tick);

    var dt = Math.min((now - last) / 1000 || 0.016, 0.05);
    last = now;

    var target = app.stage * DEPTH;
    var ease = 1 - Math.exp(-dt * (reduceMotion ? 16 : 6.2));
    camZ += (target - camZ) * ease;

    if (!dragging) {
      var damp = Math.pow(0.9, dt * 60);
      rotY = clamp(rotY + velY, -16, 16);
      rotX = clamp(rotX + velX, -8, 8);
      velY *= damp;
      velX *= damp;
      if (Math.abs(velY) < 0.0004) velY = 0;
      if (Math.abs(velX) < 0.0004) velX = 0;
    }

    applyTransform();
  }

  /* -------------------------------------------------------------- pointer -- */

  scene.addEventListener('pointerdown', function (event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    dragging = true;
    moved = 0;
    lastX = event.clientX;
    lastY = event.clientY;
    startX = event.clientX;
    startY = event.clientY;
    velX = 0;
    velY = 0;
    scene.classList.add('is-dragging');
  });

  window.addEventListener('pointermove', function (event) {
    parX = (event.clientX / window.innerWidth) * 2 - 1;
    parY = (event.clientY / window.innerHeight) * 2 - 1;

    if (!dragging) return;

    var dx = event.clientX - lastX;
    var dy = event.clientY - lastY;
    lastX = event.clientX;
    lastY = event.clientY;
    moved += Math.abs(dx) + Math.abs(dy);

    var consumed = app.emit('drag', { dx: dx, dy: dy });

    if (!consumed) {
      rotY = clamp(rotY + dx * 0.05, -16, 16);
      rotX = clamp(rotX - dy * 0.03, -8, 8);
      velY = clamp(dx * 0.055, -1.4, 1.4);
      velX = clamp(-dy * 0.04, -1, 1);
    }

    if (moved > 6) {
      scene.classList.add('is-dragging');
    }
  }, { passive: true });

  function endDrag(event) {
    if (!dragging) return;
    dragging = false;
    scene.classList.remove('is-dragging');

    var dx = event.clientX - startX;
    var dy = event.clientY - startY;
    app.emit('dragend', { dx: dx, dy: dy });

    if (moved > 10) {
      suppressClick = true;
      window.clearTimeout(suppressTimer);
      suppressTimer = window.setTimeout(function () {
        suppressClick = false;
      }, 350);
    }

    var isTouch = event.pointerType !== 'mouse';
    if (isTouch && Math.abs(dy) > 70 && Math.abs(dy) > Math.abs(dx) * 1.25) {
      if (!app.emit('swipe', { dx: dx, dy: dy })) {
        app.go(app.stage + (dy < 0 ? 1 : -1));
      }
    }
  }

  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', function (event) {
    dragging = false;
    scene.classList.remove('is-dragging');
    app.emit('dragend', { dx: 0, dy: 0, cancelled: true });
  });

  window.addEventListener('click', function (event) {
    if (!suppressClick) return;
    if (event.target.closest('.glass-card, a, button')) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);

  /* ---------------------------------------------------------------- wheel -- */

  function isInsideScrollable(target) {
    return !!(target && target.closest && target.closest('[data-scrollable]'));
  }

  window.addEventListener('wheel', function (event) {
    if (event.ctrlKey) return;

    var consumed = app.emit('wheel', { delta: event.deltaY, event: event });
    if (consumed || isInsideScrollable(event.target)) {
      event.preventDefault();
      return;
    }

    event.preventDefault();

    var now = performance.now();
    if (now < wheelLock) return;
    if (now - wheelAt > 240) wheelAcc = 0;
    wheelAt = now;
    wheelAcc += event.deltaY;

    if (Math.abs(wheelAcc) >= 46) {
      app.go(app.stage + (wheelAcc > 0 ? 1 : -1));
      wheelAcc = 0;
      wheelLock = now + 820;
    }
  }, { passive: false });

  /* -------------------------------------------------------------- keyboard -- */

  window.addEventListener('keydown', function (event) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    var tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (app.emit('key', { key: event.key, event: event })) return;

    if (event.key === 'ArrowDown' || event.key === 'ArrowRight' || event.key === 'PageDown') {
      event.preventDefault();
      app.next();
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft' || event.key === 'PageUp') {
      event.preventDefault();
      app.prev();
    } else if (event.key === 'Home') {
      event.preventDefault();
      app.go(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      app.go(app.total - 1);
    }
  });

  window.requestAnimationFrame(function (now) {
    last = now;
    tick(now);
  });

  applyTransform();
})();
