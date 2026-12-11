/* ==========================================================================
   ReuXs — HUD controller
   ========================================================================== */
(function () {
  'use strict';

  var app = window.SpatialApp;
  if (!app) return;

  var stageLabel = document.getElementById('hud-stage');
  var trackFill = document.getElementById('hud-track-fill');
  var totalLabel = document.querySelector('.hud-progress-total');

  function pad(value) {
    return String(value).padStart(2, '0');
  }

  if (totalLabel) totalLabel.textContent = ' / ' + pad(app.total);

  function render(stage) {
    if (stageLabel) stageLabel.textContent = pad(stage + 1);
    if (trackFill) {
      var scale = (stage + 1) / app.total;
      trackFill.style.transform = 'scaleX(' + scale.toFixed(4) + ')';
    }
  }

  // Every HUD link and in-stage CTA routes through the camera.
  document.addEventListener('click', function (event) {
    var link = event.target.closest('[data-stage-link]');
    if (link) {
      event.preventDefault();
      app.go(Number(link.dataset.stageLink));
      return;
    }

    var cta = event.target.closest('[data-go]');
    if (cta) {
      event.preventDefault();
      app.go(Number(cta.dataset.go));
    }
  });

  app.on('stagechange', function (payload) {
    render(payload.stage);
  });

  render(app.stage);

  // Keep the URL hash useful without triggering native jumps.
  app.on('stagechange', function (payload) {
    var id = app.ids[payload.stage];
    if (id && window.history.replaceState) {
      window.history.replaceState(null, '', '#' + id);
    }
  });
})();
