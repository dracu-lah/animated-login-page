(function () {
  'use strict';
  var params = new URLSearchParams(location.search);
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var svg = document.getElementById('scene');
  var scene = Scene.create(svg, { reduced: reduced });
  var hoverPointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var sadTimer = 0, sadSince = 0, surged = false, focusedEl = null;
  var SAD_HOLD_MS = 3200, SAD_MAX_MS = 6500;   // failure pose is always visible for 3.2 s, then clears on the next edit or after 6.5 s

  // ---- test hooks ----
  if (params.has('freeze')) { scene.freeze(Number(params.get('freeze'))); window.__scene = scene; return wire(true); }
  if (params.has('pose')) { scene.pose(params.get('pose')); window.__scene = scene; return wire(true); }
  window.__scene = scene;
  if (params.has('manual')) { wire(false); return; }   // test harness starts the loop itself
  scene.start();
  wire(false);

  function gazeFromPoint(x, y) {
    var r = svg.getBoundingClientRect();
    // calibrated on the video: face reaches full left lean ~330 px left of the scene centre, right lean ~ the same distance
    var nx = (x - (r.left + r.width * 0.6)) / Math.max(260, r.width * 0.55);
    var ny = (y - (r.top + r.height * 0.55)) / (Math.max(innerHeight, 600) * 0.4);
    scene.setPointer(nx, ny);
  }
  function gazeFromElement(el) {
    var b = el.getBoundingClientRect();
    gazeFromPoint(b.left + b.width * 0.5, b.top + b.height * 0.5);
  }
  function forceClear() { clearTimeout(sadTimer); scene.set({ sad: false }); }
  // gentle release: incidental events (focus, typing, eye toggle) cannot cut the failure pose short
  function releaseSad(minMs) {
    var left = sadSince + (minMs || SAD_HOLD_MS) - performance.now();
    if (left <= 0) { forceClear(); return; }
    clearTimeout(sadTimer); sadTimer = setTimeout(forceClear, left);
  }
  function fail() {
    clearTimeout(sadTimer);
    sadSince = performance.now();
    scene.set({ sad: true, loading: false, joy: false }); scene.jolt();
    if (navigator.vibrate && !hoverPointer) navigator.vibrate([30, 40, 30]);
    sadTimer = setTimeout(forceClear, SAD_MAX_MS);
  }

  function wire(still) {
    if (hoverPointer) {
      addEventListener('pointermove', function (e) { if (e.pointerType !== 'touch') gazeFromPoint(e.clientX, e.clientY); }, { passive: true });
      document.documentElement.addEventListener('pointerleave', function () { if (!focusedEl) scene.setPointer(0, 0); });
    }
    LoginForm.init(function (name, d) {
      switch (name) {
        case 'focus':
          focusedEl = d.el; surged = false; releaseSad(); scene.set({ field: true }); scene.setLean(0.3 + 0.27 * Math.min(1, d.caret * 12));
          if (!hoverPointer) gazeFromElement(d.el); break;
        case 'type': case 'input':
          releaseSad(); scene.setLean(0.3 + 0.27 * Math.min(1, d.caret * 12)); if (name === 'type') scene.nudge();
          if (name === 'type' && d.field === 'email' && !surged && d.caret > 0.3) { surged = true; scene.surge(); }   // the banana bend near the end of the email (video f105-f117)
          break;
        case 'blur': focusedEl = null; scene.set({ field: false }); break;
        case 'eye': releaseSad(1500); scene.set({ shy: d.visible }); break;   // a deliberate click may end it after 1.5 s (as in the video)
        case 'loading': forceClear(); scene.set({ loading: true, field: false }); gazeFromElement(document.getElementById('submit')); break;
        case 'fail': fail(); break;
        case 'success': forceClear(); scene.set({ loading: false, joy: true, shy: false, field: false }); scene.hop(); setTimeout(scene.hop, 1100); setTimeout(scene.hop, 2200);
          if (window.Confetti) Confetti.celebrate(svg); break;   // pop from the characters, then cannons from the corners
        case 'welcome': if (window.Confetti) Confetti.rain(1600); break;   // a last shower as the thank-you appears
        case 'reset': if (window.Confetti) Confetti.clear(); forceClear(); scene.set({ joy: false, shy: false, loading: false, field: false }); break;
      }
    });
    addEventListener('resize', function () { if (focusedEl) gazeFromElement(focusedEl); });
    document.addEventListener('visibilitychange', function () { if (still) return; document.hidden ? scene.stop() : scene.start(); });
  }
})();
