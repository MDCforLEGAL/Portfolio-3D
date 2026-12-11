/* ==========================================================================
   ReuXs — Stage 03 WORK
   Draggable 3D orbit, live counter, quick-jump pills, INDEX drawer and a
   focused inspection mode with a direct GitHub link.
   ========================================================================== */
(function () {
  'use strict';

  var app = window.SpatialApp;
  var orbit = document.getElementById('orbit');
  var ring = document.getElementById('orbit-ring');
  if (!app || !orbit || !ring) return;

  var STAGE = 2;
  var STEP = 90;
  var RADIUS = 560;

  var cards = Array.prototype.slice.call(ring.querySelectorAll('.project-card'));
  var pills = Array.prototype.slice.call(document.querySelectorAll('.work-pill[data-project-go]'));
  var counterEl = document.getElementById('work-counter');
  var drawer = document.getElementById('work-index');
  var drawerToggle = document.getElementById('index-toggle');
  var drawerClose = document.getElementById('index-close');

  var inspect = document.getElementById('inspect');
  var inspectBack = document.getElementById('inspect-back');
  var inspectIndex = document.getElementById('inspect-index');
  var inspectStack = document.getElementById('inspect-stack');
  var inspectTitle = document.getElementById('inspect-title');
  var inspectCopy = document.getElementById('inspect-copy');
  var inspectKind = document.getElementById('inspect-kind');
  var inspectStackMeta = document.getElementById('inspect-stack-meta');
  var inspectLink = document.getElementById('inspect-link');

  var PROJECTS = [
    {
      title: 'MDC-HUB-V5',
      stack: 'TypeScript · Web Platform',
      kind: 'Web Platform',
      stackShort: 'TypeScript',
      copy: 'A redesigned and more comprehensive version of the MDC Hub website — rebuilt for clarity, speed and long-term scale.',
      href: 'https://github.com/MDCforLEGAL'
    },
    {
      title: 'AuraBar',
      stack: 'C# · Windows Utility',
      kind: 'Windows Utility',
      stackShort: 'C#',
      copy: 'The AI-powered dynamic island utility for Windows. Live, glanceable context that sits above every window.',
      href: 'https://github.com/MDCforLEGAL'
    },
    {
      title: 'MDC-Bot',
      stack: 'Automation · Discord Bot',
      kind: 'Discord Bot',
      stackShort: 'Automation',
      copy: 'MDC Hub Discord Bot featuring verification, Roblox linking, and moderation — the community layer, automated.',
      href: 'https://github.com/MDCforLEGAL'
    },
    {
      title: 'MDC-VPN',
      stack: 'Lua · Network Shield',
      kind: 'Network Shield',
      stackShort: 'Lua',
      copy: 'Lightweight custom VPN solution — a small, fast network shield with none of the usual weight.',
      href: 'https://github.com/MDCforLEGAL'
    }
  ];

  var rot = 0;
  var targetRot = 0;
  var velocity = 0;
  var lastFront = -1;
  var inspecting = false;
  var drawerOpen = false;
  var lastFocus = null;

  function mod(value, base) {
    return ((value % base) + base) % base;
  }

  function pad(value) {
    return String(value).padStart(2, '0');
  }

  function front() {
    return mod(Math.round(-targetRot / STEP), cards.length);
  }

  function paint() {
    ring.style.transform = 'rotateY(' + rot.toFixed(2) + 'deg)';

    var f = front();
    if (f === lastFront) return;
    lastFront = f;

    cards.forEach(function (card, index) {
      var delta = mod(index - f, cards.length);
      var depth = delta === 0 ? 'front' : delta === 1 || delta === cards.length - 1 ? 'near' : 'far';
      card.dataset.depth = depth;
      card.tabIndex = delta === 0 ? 0 : -1;
      card.setAttribute('aria-hidden', String(depth === 'far'));
    });

    if (counterEl) {
      counterEl.textContent = pad(f + 1) + '–' + pad(mod(f + 1, cards.length) + 1);
    }

    pills.forEach(function (pill, index) {
      var active = Number(pill.dataset.projectGo) === f;
      pill.classList.toggle('is-active', active);
      pill.setAttribute('aria-pressed', String(active));
    });

    cards.forEach(function (card, index) {
      card.classList.toggle('is-current', index === f);
    });
  }

  var lastTick = 0;

  function loop(now) {
    window.requestAnimationFrame(loop);
    var dt = Math.min((now - lastTick) / 1000 || 0.016, 0.05);
    lastTick = now;
    rot += (targetRot - rot) * (1 - Math.exp(-dt * 8));
    if (Math.abs(targetRot - rot) < 0.02) rot = targetRot;
    paint();
  }

  function jumpTo(index) {
    targetRot = -index * STEP;
    velocity = 0;
  }

  /* ------------------------------------------------------------- dragging -- */

  app.on('drag', function (payload) {
    if (app.stage !== STAGE || inspecting) return false;

    // Vertical gestures stay with the camera so touch users can leave the stage.
    if (Math.abs(payload.dy) > Math.abs(payload.dx) * 1.35 && Math.abs(payload.dy) > 24) {
      return false;
    }

    targetRot += payload.dx * 0.32;
    velocity = payload.dx;
    orbit.classList.add('is-dragging');
    return true;
  });

  app.on('dragend', function () {
    orbit.classList.remove('is-dragging');
    if (app.stage !== STAGE) return;
    targetRot += velocity * 6;
    targetRot = Math.round(targetRot / STEP) * STEP;
    velocity = 0;
  });

  app.on('key', function (payload) {
    if (payload.key === 'Escape') {
      if (inspecting) {
        closeInspect();
        return true;
      }
      if (drawerOpen) {
        setDrawer(false);
        return true;
      }
      return false;
    }

    if (inspecting) {
      // Keep focus inside the inspection overlay.
      if (payload.key === 'Tab') return false;
      payload.event.preventDefault();
      return true;
    }

    return false;
  });

  app.on('wheel', function () {
    return inspecting;
  });

  /* ---------------------------------------------------------------- cards -- */

  ring.addEventListener('click', function (event) {
    var card = event.target.closest('.project-card');
    if (!card) return;
    openInspect(Number(card.dataset.project));
  });

  ring.addEventListener('keydown', function (event) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    var card = event.target.closest('.project-card');
    if (!card) return;
    event.preventDefault();
    openInspect(Number(card.dataset.project));
  });

  document.addEventListener('click', function (event) {
    var jump = event.target.closest('[data-project-go]');
    if (jump) {
      event.preventDefault();
      jumpTo(Number(jump.dataset.projectGo));
      if (drawerOpen) setDrawer(false);
    }
  });

  /* ---------------------------------------------------------- index drawer -- */

  function setDrawer(open, restoreFocus) {
    if (!drawer) return;
    drawerOpen = open;
    drawer.classList.toggle('is-open', open);
    drawer.setAttribute('aria-hidden', String(!open));
    if (drawerToggle) drawerToggle.setAttribute('aria-expanded', String(open));
    if (open) {
      var first = drawer.querySelector('button');
      if (first) first.focus({ preventScroll: true });
    } else if (restoreFocus !== false && drawerToggle) {
      drawerToggle.focus({ preventScroll: true });
    }
  }

  if (drawerToggle) {
    drawerToggle.addEventListener('click', function () {
      setDrawer(!drawerOpen);
    });
  }

  if (drawerClose) {
    drawerClose.addEventListener('click', function () {
      setDrawer(false);
    });
  }

  /* ------------------------------------------------------ inspection mode -- */

  function openInspect(index) {
    var project = PROJECTS[index];
    if (!project || !inspect) return;

    lastFocus = document.activeElement;

    if (inspectIndex) inspectIndex.textContent = pad(index + 1);
    if (inspectStack) inspectStack.textContent = project.stack;
    if (inspectTitle) inspectTitle.textContent = project.title;
    if (inspectCopy) inspectCopy.textContent = project.copy;
    if (inspectKind) inspectKind.textContent = project.kind;
    if (inspectStackMeta) inspectStackMeta.textContent = project.stackShort;
    if (inspectLink) inspectLink.href = project.href;

    inspecting = true;
    document.body.dataset.inspecting = 'true';
    inspect.classList.add('is-open');
    inspect.setAttribute('aria-hidden', 'false');
    setDrawer(false, false);

    if (inspectBack) {
      window.requestAnimationFrame(function () {
        inspectBack.focus({ preventScroll: true });
      });
    }
  }

  function closeInspect() {
    if (!inspect) return;
    inspecting = false;
    document.body.dataset.inspecting = 'false';
    inspect.classList.remove('is-open');
    inspect.setAttribute('aria-hidden', 'true');
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  if (inspectBack) inspectBack.addEventListener('click', closeInspect);

  if (inspect) {
    inspect.addEventListener('click', function (event) {
      if (event.target === inspect) closeInspect();
    });
  }

  app.on('stagechange', function (payload) {
    if (payload.stage !== STAGE) {
      if (inspecting) closeInspect();
      if (drawerOpen) setDrawer(false);
    }
  });

  paint();
  window.requestAnimationFrame(loop);
})();
