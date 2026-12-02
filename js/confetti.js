/* Confetti: one fixed canvas, paper-like particles in the characters' colours.
   Runs only while particles exist, skips entirely under prefers-reduced-motion. */
(function () {
  'use strict';
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var COLORS = ['#5B1FFD', '#FD762A', '#E5C00A', '#17181D', '#8E67FF', '#FFA566', '#F2D84B'];
  var G = 1500, MAX = 420;   // gravity px/s^2, hard cap so a mashed button cannot flood the page
  var canvas, ctx, parts = [], raf = 0, last = 0, dpr = 1, rainUntil = 0, rainAcc = 0;

  function ensure() {
    if (canvas) return;
    canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:60';
    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
    size();
    addEventListener('resize', size);
  }
  function size() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  function add(x, y, angle, speed, spread) {
    if (parts.length >= MAX) parts.shift();
    var a = angle + rnd(-spread, spread), s = speed * rnd(0.55, 1.15), shape = Math.random();
    parts.push({
      x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      w: rnd(7, 13), h: rnd(4, 8), rot: rnd(0, 6.28), vr: rnd(-9, 9), flip: rnd(0, 6.28), vf: rnd(5, 11),
      c: COLORS[(Math.random() * COLORS.length) | 0], round: shape < 0.28, age: 0, life: rnd(2.6, 4)
    });
  }

  function start() {
    if (raf) return;
    last = performance.now(); raf = requestAnimationFrame(frame);
  }

  function frame(now) {
    var dt = Math.min(0.033, (now - last) / 1000); last = now;
    if (rainUntil > now) {
      rainAcc += dt * 70;
      while (rainAcc >= 1) { rainAcc -= 1; add(rnd(0, innerWidth), -12, Math.PI / 2, rnd(120, 260), 0.35); }
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    var drag = Math.pow(0.12, dt);   // air resistance: speed falls to 12 % each second
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.age += dt;
      p.vx *= drag; p.vy = p.vy * drag + G * dt * 0.5;   // paper settles to a terminal speed instead of free-falling
      p.vy = Math.min(p.vy, 380);
      p.x += p.vx * dt + Math.sin(p.age * 3 + p.flip) * 18 * dt;   // side-to-side flutter
      p.y += p.vy * dt; p.rot += p.vr * dt; p.flip += p.vf * dt;
      if (p.age > p.life || p.y > innerHeight + 30) { parts.splice(i, 1); continue; }
      var fade = p.age > p.life - 0.7 ? Math.max(0, (p.life - p.age) / 0.7) : 1;
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.scale(1, Math.cos(p.flip));   // the tumble that makes a flat rectangle read as paper
      ctx.fillStyle = p.c;
      if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.h * 0.7, 0, 6.2832); ctx.fill(); }
      else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    if (parts.length || rainUntil > now) raf = requestAnimationFrame(frame);
    else { raf = 0; ctx.clearRect(0, 0, innerWidth, innerHeight); }
  }

  function pop(x, y, count, power) {
    if (reduced) return;
    ensure();
    for (var i = 0; i < (count || 70); i++) add(x, y, -Math.PI / 2, power || 760, 1.15);
    start();
  }
  function cannon(x, y, angle, count) {
    if (reduced) return;
    ensure();
    for (var i = 0; i < (count || 80); i++) add(x, y, angle, 1100, 0.32);
    start();
  }
  // Two cannons from the bottom corners, aimed at the middle, then a short shower from above.
  function celebrate(anchor) {
    if (reduced) return;
    var r = anchor ? anchor.getBoundingClientRect() : { left: innerWidth * 0.2, top: innerHeight * 0.3, width: innerWidth * 0.3 };
    pop(r.left + r.width * 0.5, r.top + 40, 60, 700);
    setTimeout(function () {
      cannon(0, innerHeight, -Math.PI / 3, 90);
      cannon(innerWidth, innerHeight, -Math.PI * 2 / 3, 90);
    }, 450);
  }
  function rain(ms) {
    if (reduced) return;
    ensure(); rainUntil = performance.now() + (ms || 1500); start();
  }
  function clear() { parts.length = 0; rainUntil = 0; }

  window.Confetti = { pop: pop, cannon: cannon, celebrate: celebrate, rain: rain, clear: clear };
})();
