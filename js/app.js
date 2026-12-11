/* ==========================================================================
   ReuXs — spatial app state
   Shared, tiny event bus that every stage module plugs into.
   ========================================================================== */
(function () {
  'use strict';

  var STAGE_IDS = ['intro', 'about', 'work', 'contact'];

  var listeners = new Map();

  var app = {
    stage: 0,
    total: STAGE_IDS.length,
    ids: STAGE_IDS,
    depth: 780,
    isMoving: false,

    init: function () {
      var stages = document.querySelectorAll('.stage');
      for (var i = 0; i < stages.length; i++) {
        stages[i].style.setProperty('--i', i);
        stages[i].dataset.index = String(i);
        stages[i].dataset.active = String(i === 0);
        stages[i].dataset.id = STAGE_IDS[i] || 'stage-' + i;
      }
      document.body.dataset.stage = '0';
      document.documentElement.style.setProperty('--stage-depth', this.depth + 'px');
    },

    on: function (type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
      return function () {
        var set = listeners.get(type) || [];
        var at = set.indexOf(fn);
        if (at > -1) set.splice(at, 1);
      };
    },

    emit: function (type, payload) {
      var set = listeners.get(type);
      if (!set) return false;
      var handled = false;
      for (var i = 0; i < set.length; i++) {
        if (set[i](payload) === true) handled = true;
      }
      return handled;
    },

    go: function (index, options) {
      var next = Math.max(0, Math.min(this.total - 1, index | 0));
      var force = !!(options && options.force);
      if (next === this.stage && !force) return this.stage;

      this.stage = next;
      document.body.dataset.stage = String(next);

      var stages = document.querySelectorAll('.stage');
      for (var i = 0; i < stages.length; i++) {
        stages[i].dataset.active = String(i === next);
        if (i !== next) stages[i].dataset.visited = 'true';
      }

      var links = document.querySelectorAll('[data-stage-link]');
      for (var j = 0; j < links.length; j++) {
        var target = Number(links[j].dataset.stageLink);
        links[j].classList.toggle('is-active', target === next);
        if (links[j].tagName === 'A' || links[j].tagName === 'BUTTON') {
          links[j].setAttribute('aria-current', target === next ? 'true' : 'false');
        }
      }

      this.emit('stagechange', { stage: next, id: STAGE_IDS[next] });
      return next;
    },

    next: function () {
      return this.go(this.stage + 1);
    },

    prev: function () {
      return this.go(this.stage - 1);
    }
  };

  window.SpatialApp = app;
  app.init();
})();
