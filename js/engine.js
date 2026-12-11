/* ==========================================================================
   ReuXs — WebGL2 liquid crimson atmosphere
   Full-viewport shader: liquid-glass refraction, fresnel edges, depth
   particles. Falls back to a 2D canvas when WebGL2 is unavailable.
   ========================================================================== */
(function () {
  'use strict';

  var app = window.SpatialApp;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var canvas = document.createElement('canvas');
  canvas.className = 'bg-canvas';
  canvas.id = 'bg-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(canvas, document.body.firstChild);

  var gl = canvas.getContext('webgl2', {
    antialias: false,
    alpha: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance'
  });

  var pointer = { x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0 };
  var time = 0;
  var rafId = 0;
  var last = 0;
  var visible = true;
  var resizePending = false;

  window.addEventListener('pointermove', function (e) {
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  window.addEventListener('pointerdown', function (e) {
    pointer.drag = { x: e.clientX, y: e.clientY };
  }, { passive: true });

  window.addEventListener('pointerup', function () {
    pointer.drag = null;
  }, { passive: true });

  function smooth(dt) {
    var k = 1 - Math.exp(-dt * 3.2);
    var px = pointer.x;
    var py = pointer.y;
    pointer.x += (pointer.tx - pointer.x) * k;
    pointer.y += (pointer.ty - pointer.y) * k;

    var vx = (pointer.x - px) / Math.max(dt, 0.001);
    var vy = (pointer.y - py) / Math.max(dt, 0.001);
    pointer.vx += (Math.max(-3, Math.min(3, vx * 0.08)) - pointer.vx) * Math.min(1, dt * 5);
    pointer.vy += (Math.max(-3, Math.min(3, vy * 0.08)) - pointer.vy) * Math.min(1, dt * 5);
  }

  /* ---------------------------------------------------------------- GLSL -- */

  var VERT = [
    '#version 300 es',
    'precision highp float;',
    'const vec2 P[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));',
    'void main() { gl_Position = vec4(P[gl_VertexID], 0.0, 1.0); }'
  ].join('\n');

  var FRAG = [
    '#version 300 es',
    'precision highp float;',
    '',
    'uniform vec2 u_res;',
    'uniform float u_time;',
    'uniform vec2 u_mouse;',
    'uniform vec2 u_vel;',
    'uniform float u_stage;',
    '',
    'out vec4 outColor;',
    '',
    'float hash21(vec2 p) {',
    '  p = fract(p * vec2(123.34, 456.21));',
    '  p += dot(p, p + 45.32);',
    '  return fract(p.x * p.y);',
    '}',
    '',
    'float vnoise(vec2 p) {',
    '  vec2 i = floor(p);',
    '  vec2 f = fract(p);',
    '  vec2 u = f * f * (3.0 - 2.0 * f);',
    '  float a = hash21(i);',
    '  float b = hash21(i + vec2(1.0, 0.0));',
    '  float c = hash21(i + vec2(0.0, 1.0));',
    '  float d = hash21(i + vec2(1.0, 1.0));',
    '  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);',
    '}',
    '',
    'float fbm(vec2 p) {',
    '  float v = 0.0;',
    '  float a = 0.5;',
    '  mat2 rot = mat2(1.6, 1.2, -1.2, 1.6);',
    '  for (int i = 0; i < 5; i++) {',
    '    v += a * vnoise(p);',
    '    p = rot * p;',
    '    a *= 0.5;',
    '  }',
    '  return v;',
    '}',
    '',
    'float sparkle(vec2 p) {',
    '  float acc = 0.0;',
    '  for (int i = 0; i < 3; i++) {',
    '    float fi = float(i);',
    '    vec2 q = p * (5.0 + fi * 3.5)',
    '      + vec2(u_time * (0.04 + fi * 0.02), -u_time * (0.03 + fi * 0.015));',
    '    q += u_mouse * (0.16 + fi * 0.13) + u_vel * (0.7 + fi * 0.5);',
    '    vec2 id = floor(q);',
    '    vec2 f = fract(q) - 0.5;',
    '    float h = hash21(id + fi * 17.0);',
    '    if (h > 0.87) {',
    '      vec2 off = vec2(hash21(id + 3.7), hash21(id + 9.1)) - 0.5;',
    '      float d = length(f - off * 0.72);',
    '      float tw = 0.55 + 0.45 * sin(u_time * 2.0 + h * 30.0);',
    '      acc += smoothstep(0.055, 0.0, d) * tw * smoothstep(0.87, 1.0, h);',
    '    }',
    '  }',
    '  return acc;',
    '}',
    '',
    'void main() {',
    '  vec2 p = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;',
    '  vec2 q = p + u_mouse * 0.055;',
    '  float t = u_time * 0.055;',
    '',
    '  vec2 warp = vec2(',
    '    fbm(q * 1.25 + vec2(0.0, t * 1.6)),',
    '    fbm(q * 1.25 + vec2(5.2, -t * 1.25))',
    '  );',
    '',
    '  float n = fbm(q * 2.1 + warp * 1.5 + u_vel * 0.9);',
    '  float swell = sin(q.y * 2.6 + n * 3.0 + t * 3.0 + q.x * 0.6) * 0.5 + 0.5;',
    '  float body = smoothstep(0.18, 0.92, n * 0.72 + swell * 0.38);',
    '',
    '  vec2 g = vec2(dFdx(n), dFdy(n));',
    '  float contours = smoothstep(0.015, 0.16, length(g));',
    '  float rim = pow(1.0 - clamp(length(g) * 11.0, 0.0, 1.0), 3.0);',
    '',
    '  vec3 base = vec3(0.016, 0.008, 0.012);',
    '  vec3 blood = vec3(0.50, 0.113, 0.113);',
    '  vec3 crimson = vec3(0.863, 0.149, 0.149);',
    '  vec3 silver = vec3(0.972, 0.980, 0.988);',
    '',
    '  vec3 col = base;',
    '  col += blood * body * 0.38;',
    '  col += blood * exp(-length(q) * 2.4) * 0.55;',
    '  col += crimson * contours * 0.09;',
    '  col += crimson * rim * 0.055 * body;',
    '  col += silver * sparkle(q) * 0.6;',
    '  col += silver * pow(smoothstep(0.72, 1.0, n), 3.0) * 0.05;',
    '  col += crimson * 0.024 * u_stage * body;',
    '',
    '  float vig = smoothstep(1.4, 0.18, length(p * vec2(0.94, 1.04)));',
    '  col *= 0.34 + 0.66 * vig;',
    '  col += (hash21(gl_FragCoord.xy + u_time) - 0.5) * 0.012;',
    '',
    '  outColor = vec4(max(col, 0.0), 1.0);',
    '}'
  ].join('\n');

  function compile(type, source) {
    var shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn('[engine] shader error:', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  var program = null;
  var uniforms = {};
  var vao = null;
  var dprScale = 0.8;

  function initGL() {
    var vs = compile(gl.VERTEX_SHADER, VERT);
    var fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return false;

    program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.warn('[engine] link error:', gl.getProgramInfoLog(program));
      return false;
    }

    gl.useProgram(program);
    uniforms.res = gl.getUniformLocation(program, 'u_res');
    uniforms.time = gl.getUniformLocation(program, 'u_time');
    uniforms.mouse = gl.getUniformLocation(program, 'u_mouse');
    uniforms.vel = gl.getUniformLocation(program, 'u_vel');
    uniforms.stage = gl.getUniformLocation(program, 'u_stage');

    // WebGL2 needs a bound VAO for attribute-less fullscreen draws.
    vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    return true;
  }

  function resize() {
    resizePending = false;
    var w = window.innerWidth;
    var h = window.innerHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.75) * dprScale;
    var width = Math.max(1, Math.round(w * dpr));
    var height = Math.max(1, Math.round(h * dpr));
    if (canvas.width === width && canvas.height === height) return;
    canvas.width = width;
    canvas.height = height;
    if (gl) gl.viewport(0, 0, width, height);
  }

  function renderGL() {
    gl.uniform2f(uniforms.res, canvas.width, canvas.height);
    gl.uniform1f(uniforms.time, time);
    gl.uniform2f(uniforms.mouse, pointer.x, pointer.y);
    gl.uniform2f(uniforms.vel, pointer.vx, pointer.vy);
    gl.uniform1f(uniforms.stage, app ? app.stage : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /* ------------------------------------------------------------ fallback -- */

  var ctx2d = null;
  var grains = [];

  function init2d() {
    ctx2d = canvas.getContext('2d');
    for (var i = 0; i < 70; i++) {
      grains.push({
        x: Math.random(),
        y: Math.random(),
        z: 0.25 + Math.random() * 0.75,
        r: 0.4 + Math.random() * 1.5
      });
    }
    canvas.classList.add('is-ready');
    return true;
  }

  function render2d() {
    var w = canvas.width;
    var h = canvas.height;
    var gradient = ctx2d.createRadialGradient(
      w * (0.5 + pointer.x * 0.08),
      h * (0.46 + pointer.y * 0.08),
      0,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.8
    );
    gradient.addColorStop(0, 'rgba(127, 29, 29, 0.55)');
    gradient.addColorStop(0.45, 'rgba(69, 10, 10, 0.32)');
    gradient.addColorStop(1, 'rgba(4, 2, 3, 1)');
    ctx2d.fillStyle = '#040203';
    ctx2d.fillRect(0, 0, w, h);
    ctx2d.fillStyle = gradient;
    ctx2d.fillRect(0, 0, w, h);

    ctx2d.globalCompositeOperation = 'lighter';
    for (var i = 0; i < grains.length; i++) {
      var g = grains[i];
      var gx = (g.x + Math.sin(time * 0.2 + i) * 0.02 + pointer.x * 0.03 * g.z) * w;
      var gy = (g.y + Math.cos(time * 0.16 + i) * 0.02 + pointer.y * 0.03 * g.z) * h;
      var glow = ctx2d.createRadialGradient(gx, gy, 0, gx, gy, g.r * 8 * g.z);
      glow.addColorStop(0, 'rgba(248, 250, 252, ' + (0.35 * g.z).toFixed(3) + ')');
      glow.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx2d.fillStyle = glow;
      ctx2d.beginPath();
      ctx2d.arc(gx, gy, g.r * 8 * g.z, 0, Math.PI * 2);
      ctx2d.fill();
    }
    ctx2d.globalCompositeOperation = 'source-over';
  }

  /* ---------------------------------------------------------------- loop -- */

  function frame(now) {
    rafId = requestAnimationFrame(frame);
    if (!visible) return;

    var dt = Math.min((now - last) / 1000 || 0.016, 0.05);
    last = now;
    time += reduceMotion ? dt * 0.25 : dt;
    smooth(dt);

    if (resizePending) resize();

    if (gl) renderGL();
    else render2d();
  }

  function start() {
    if (rafId) return;
    last = performance.now();
    rafId = requestAnimationFrame(frame);
  }

  function stop() {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }

  if (gl && initGL()) {
    resize();
    canvas.classList.add('is-ready');
    if (reduceMotion) {
      time = 12;
      renderGL();
    } else {
      start();
    }
  } else if (init2d()) {
    resize();
    if (reduceMotion) {
      time = 12;
      render2d();
    } else {
      start();
    }
  }

  window.addEventListener('resize', function () {
    if (resizePending) return;
    resizePending = true;
    if (!rafId) resize();
  }, { passive: true });

  document.addEventListener('visibilitychange', function () {
    visible = !document.hidden;
    if (visible) start();
    else stop();
  });

  // Keep the scene in sync with the camera module.
  window.BackgroundScene = {
    setStage: function (stage) {
      if (reduceMotion && gl && uniforms.stage) {
        gl.uniform1f(uniforms.stage, stage);
        renderGL();
      }
    }
  };

  if (app) {
    app.on('stagechange', function (payload) {
      window.BackgroundScene.setStage(payload.stage);
    });
  }
})();
