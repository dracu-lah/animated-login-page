/* Animated characters. Geometry in scene units (floor y = 612), measured from the reference video.
   Arrival is keyframed from the video (every 3rd frame, tile units x1.75). After that, spring-driven poses. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var FLOOR = 612, T = 1.75, DEG = Math.PI / 180;
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };

  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function f(n) { return Math.round(n * 100) / 100; }

  function Spring(v, k, d) { this.x = v; this.v = 0; this.t = v; this.k = k; this.d = d; }
  Spring.prototype.step = function (dt) {
    var a = this.k * (this.t - this.x) - this.d * this.v;
    this.v += a * dt; this.x += this.v * dt;
  };
  Spring.prototype.snap = function () { this.x = this.t; this.v = 0; };

  /* Column path: x0..x0+w, base on floor, height H; optional round top (topR), lean dx, curve c, mid kink m, top tilt tau (rad). */
  function offFn(o) {
    return function (s) {
      var base = o.dx * ((1 - o.c) * s + o.c * s * s);
      if (o.kk) {   // sharp Z kink (sad pose): straight segments, corner at s = kk
        var k = s < o.kk ? o.m * s / o.kk : o.m + ((o.mt || 0) - o.m) * (s - o.kk) / (1 - o.kk);
        return base + k;
      }
      return base + o.m * Math.sin(Math.PI * s);
    };
  }
  function colPath(o) {
    var N = 16, off = offFn(o), pts = [], i, s, y;
    var w = o.w, x0 = o.x0, H = o.H, base = FLOOR;
    if (o.topR) {
      var s1 = (H - o.topR) / H;
      for (i = 0; i <= N; i++) { s = s1 * i / N; pts.push([x0 + off(s), base - s * H]); }
      var cx = x0 + w / 2 + off(s1), cy = base - s1 * H, M = 36;
      for (i = 1; i < M; i++) { var a = Math.PI - Math.PI * i / M; pts.push([cx + o.topR * Math.cos(a), cy - o.topR * Math.sin(a)]); }
      for (i = N; i >= 0; i--) { s = s1 * i / N; pts.push([x0 + w + off(s), base - s * H]); }
    } else {
      var tilt = Math.tan(o.tau || 0) * w / 2;
      for (i = 0; i <= N; i++) { s = i / N; y = base - s * H; if (i === N) y -= tilt; pts.push([x0 + off(s), y]); }
      for (i = N; i >= 0; i--) { s = i / N; y = base - s * H; if (i === N) y += tilt; pts.push([x0 + w + off(s), y]); }
    }
    var d = 'M' + f(pts[0][0]) + ' ' + f(pts[0][1]);
    for (i = 1; i < pts.length; i++) d += 'L' + f(pts[i][0]) + ' ' + f(pts[i][1]);
    return d + 'Z';
  }
  function colAnchor(o, s) {
    var off = offFn(o);
    var e = 0.001, slope = (off(clamp(s + e, 0, 1)) - off(clamp(s - e, 0, 1))) / (2 * e) / o.H; // dx per px of height
    return { x: o.x0 + o.w / 2 + off(s), y: FLOOR - s * o.H, rot: Math.atan(slope) / DEG };
  }
  function rectPath(cx, cy, w, h, rotDeg, bend) {
    // rotated rect, optional banana bend along its length (bend px at mid)
    var r = rotDeg * DEG, c = Math.cos(r), s = Math.sin(r), N = 10, pts = [], i;
    function tr(x, y) { return [cx + x * c - y * s, cy + x * s + y * c]; }
    var bendAt = function (u) { return (bend || 0) * Math.sin(Math.PI * u); };
    for (i = 0; i <= N; i++) { var u = i / N; pts.push(tr(-w / 2 + bendAt(u), h / 2 - u * h)); }       // left edge, bottom->top
    for (i = N; i >= 0; i--) { var u2 = i / N; pts.push(tr(w / 2 + bendAt(u2), h / 2 - u2 * h)); }     // right edge, top->bottom
    var d = 'M' + f(pts[0][0]) + ' ' + f(pts[0][1]);
    for (i = 1; i < pts.length; i++) d += 'L' + f(pts[i][0]) + ' ' + f(pts[i][1]);
    return d + 'Z';
  }
  function domePath(cx, cy, rx, ry, cut, rot) {
    var d = 'M' + f(cx - rx) + ' ' + f(cy) + 'A' + f(rx) + ' ' + f(ry) + ' 0 0 1 ' + f(cx + rx) + ' ' + f(cy) +
            'A' + f(rx) + ' ' + f(Math.max(0.01, ry * (1 - cut))) + ' 0 0 1 ' + f(cx - rx) + ' ' + f(cy) + 'Z';
    return { d: d, tf: 'rotate(' + f(rot) + ' ' + f(cx) + ' ' + f(cy) + ')' };
  }

  /* ---- arrival keyframes: measured from the reference video, one row per frame (0..26 at 24 fps) ----
     Pose values are scene units (idle coords = 2 x video-crop px). See PLAN.md section 2b for how they were measured. */
  var ARR_FRAMES = 26, ARR_END = ARR_FRAMES * 1000 / 24;
  var KF = {
    // purple: cx, cy, visual width, visual height, unwrapped square spin (deg, rendered mod 90)
    purple: [
      [268,468,222,222,49],[268,468,222,222,49],[336,474,218,220,71],[360,486,216,220,81],[378,500,212,208,90],
      [390,505,228,214,95],[386,505,228,214,93],[378,506,219,212,90],[378,506,224,212,90],[378,506,224,212,90],
      [378,510,228,204,90],[380,516,240,192,90],[380,514,244,196,90],[380,494,213,236,90],[380,436,232,352,90],
      [380,382,232,460,90],[380,374,219,476,90],[380,366,211,492,90],[380,366,211,492,90],[380,368,215,488,90],
      [380,370,224,484,90],[380,376,219,472,90],[380,376,219,472,90],[380,376,219,472,90],[380,376,221,472,90],
      [380,374,220,476,90],[380,373.5,220,477,90]
    ],
    // black: cx, cy, thickness, length, theta (deg, clockwise, unwrapped: it arrives upside down and flips), bend
    black: [
      [512,-92,138,337,170,0],[512,-92,138,337,170,0],[524,-96,138,337,168,0],[522,-96,138,337,169,0],[518,-96,138,337,171,0],
      [498,-104,136,337,180,0],[486,-84,138,337,190,0],[488,-58,142,340,223,6],[486,-40,146,345,240,14],[496,54,156,370,277,22],
      [506,270,140,344,308,0],[498,362,134,338,327,0],[506,430,146,350,345,0],[540,438,134,340,374,0],[520,436,134,338,374,0],
      [508,438,134,337,372,0],[502,440,134,337,369,0],[496,444,134,337,362,0],[495.5,443.5,135,337,360,0],[495.5,443.5,135,337,360,0],
      [495.5,443.5,135,337,360,0],[495.5,443.5,135,337,360,0],[495.5,443.5,135,337,360,0],[495.5,443.5,135,337,360,0],[495.5,443.5,135,337,360,0],
      [495.5,443.5,135,337,360,0],[495.5,443.5,135,337,360,0]
    ],
    // orange: cx, cy, rx, ry, cut (0 pill, 1 dome), rot. A pill flies in, lands at f10 and becomes the dome.
    orange: [
      [74,584,26,32,0,0],[74,584,26,32,0,0],[116,456,24,68,0,20],[140,408,24,59,0,31],[164,382,25,54,0,50],
      [200,368,48,24,0,0],[206,368,50,25,0,7],[226,372,53,28,0,25],[240,380,54,30,0,42],[274,424,57,37,0,66],
      [306,612,60,61,1,0],[307,612,102,102,1,0],[308,612,144,143,1,0],[308,612,204,200,1,0],[308,612,206,204,1,0],
      [308,612,200,200,1,0],[308,612,196,196,1,0],[308,612,190,188,1,0],[308,612,186,184,1,0],[308.5,612,183.5,184,1,0],
      [308.5,612,183.5,184,1,0],[308.5,612,183.5,184,1,0],[308.5,612,183.5,184,1,0],[308.5,612,183.5,184,1,0],[308.5,612,183.5,184,1,0],
      [308.5,612,183.5,184,1,0],[308.5,612,183.5,184,1,0]
    ],
    // yellow: lowering (px below final top), x shift, beak centre x, beak centre y, beak length, beak angle (deg)
    yellow: [
      [152,-8,570,576,110,22],[152,-8,570,576,110,22],[144,0,570,576,110,22],[144,0,570,576,110,22],[144,0,570,576,110,22],
      [144,0,570,576,110,22],[144,0,570,576,110,22],[144,0,570,576,110,22],[144,0,570,576,110,22],[144,0,570,576,110,22],
      [144,0,570,576,110,22],[144,0,570,576,110,22],[136,0,577,543,106,14],[64,0,584,510,102,6],[32,0,591.5,476,97,2],
      [-8,0,599.5,441,97,0],[-12,0,631.5,437,97,0],[-16,0,651.5,433,97,0],[-12,0,659.5,437,97,0],[-8,0,659.5,441,97,0],
      [-4,0,659.5,445,97,0],[0,0,659.5,449,97,0],[0,0,659.5,449,97,0],[0,0,659.5,449,97,0],[0,0,659.5,449,97,0],
      [0,0,659.5,449,97,0],[0,0,659.5,449,97,0]
    ]
  };
  function crom(p0, p1, p2, p3, t) {
    var t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  }
  function sample(track, frame) {
    var n = track.length, i = Math.min(n - 2, Math.max(0, Math.floor(frame)));
    var t = clamp(frame - i, 0, 1);
    if (frame >= n - 1) return track[n - 1].slice();
    var a = track[Math.max(0, i - 1)], b = track[i], c = track[i + 1], d = track[Math.min(n - 1, i + 2)];
    return b.map(function (_, k) { return crom(a[k], b[k], c[k], d[k], t); });
  }

  function Eye(parent, r, pr, ringColor, pupilColor) {
    this.r = r; this.pr = pr;
    this.g = el('g', {}, parent);
    this.white = el('circle', { r: r, fill: ringColor }, this.g);
    this.pupil = el('circle', { r: pr, fill: pupilColor }, this.g);
    this.arc = el('path', { fill: 'none', stroke: pupilColor, 'stroke-width': Math.max(3, r * 0.5), 'stroke-linecap': 'round', opacity: 0 }, this.g);
  }
  Eye.prototype.set = function (x, y, px, py, open, closed, sx) {
    this.g.setAttribute('transform', 'translate(' + f(x) + ' ' + f(y) + ')');
    var o = Math.max(0.06, open) * (1 - closed);
    this.white.setAttribute('transform', 'scale(' + f(sx || 1) + ' ' + f(o) + ')');
    this.pupil.setAttribute('transform', 'translate(' + f(px * (sx || 1)) + ' ' + f(py * o) + ') scale(' + f(sx || 1) + ' ' + f(o) + ')');
    this.white.setAttribute('opacity', f(1 - closed)); this.pupil.setAttribute('opacity', f(1 - closed));
    var r = this.r;
    this.arc.setAttribute('d', 'M' + f(-r) + ' ' + f(r * 0.35) + 'Q0 ' + f(-r * 1.2) + ' ' + f(r) + ' ' + f(r * 0.35));
    this.arc.setAttribute('opacity', f(closed));
  };

  function create(svg, opts) {
    opts = opts || {};
    var reduced = !!opts.reduced;
    var C = { purple: '#5B1FFD', black: '#17181D', orange: '#FD762A', yellow: '#E5C00A', ink: '#1A1208' };
    svg.textContent = '';
    var defs = el('defs', {}, svg);
    var clip = el('clipPath', { id: 'beakClip' }, defs);
    var clipPathEl = el('path', { 'clip-rule': 'evenodd' }, clip);   // everything except the black block
    var yelClip = el('clipPath', { id: 'beakClipYel' }, defs);        // second copy of the beak, visible over the yellow body (yellow sits in front of black)
    var clipYel = el('path', {}, yelClip);

    // body + face groups, z-order: purple, black, orange, yellow
    var floorClip = el('clipPath', { id: 'floorClip' }, defs);
    el('rect', { x: -2000, y: -2000, width: 6000, height: 2000 + FLOOR + 0.5 }, floorClip);
    var root = el('g', { 'clip-path': 'url(#floorClip)' }, svg);
    var gP = el('g', {}, root), gB = el('g', {}, root), gO = el('g', {}, root), gY = el('g', {}, root);
    var bodyP = el('path', { fill: C.purple }, gP);
    var faceP = el('g', {}, gP);
    var pEyeL = new Eye(faceP, 7, 3.6, '#fff', '#1B0B5C'), pEyeR = new Eye(faceP, 7, 3.6, '#fff', '#1B0B5C');
    var pMouth = el('ellipse', { rx: 11, ry: 4, fill: '#2A0F5C' }, faceP);
    var pMouthV = el('ellipse', { rx: 3.4, ry: 20, fill: '#2A0F5C', opacity: 0 }, faceP);
    var pMouthF = el('path', { d: 'M-11 6Q0 -6 11 6', fill: 'none', stroke: '#2A0F5C', 'stroke-width': 4, 'stroke-linecap': 'round', opacity: 0 }, faceP);
    var pMouthS = el('path', { d: 'M-12 -2Q0 14 12 -2', fill: 'none', stroke: '#2A0F5C', 'stroke-width': 4, 'stroke-linecap': 'round', opacity: 0 }, faceP);

    var bodyB = el('path', { fill: C.black }, gB);
    var faceB = el('g', {}, gB);
    var bEyeL = new Eye(faceB, 11, 6, '#fff', '#19151A'), bEyeR = new Eye(faceB, 11, 6, '#fff', '#19151A');

    var bodyO = el('path', { fill: C.orange }, gO);
    var faceO = el('g', { fill: '#2A0A08' }, gO);
    var oEyeL = new Eye(faceO, 9, 9, '#2A0A08', '#2A0A08'), oEyeR = new Eye(faceO, 9, 9, '#2A0A08', '#2A0A08');
    oEyeL.pupil.setAttribute('r', 0); oEyeR.pupil.setAttribute('r', 0);
    oEyeL.white.setAttribute('fill', '#2A0A08'); oEyeR.white.setAttribute('fill', '#2A0A08');
    var oSmile = el('path', { d: 'M-17 4H17A17 14 0 0 1 -17 4Z' }, faceO);
    var oDot = el('circle', { r: 6.5, cy: 9, opacity: 0 }, faceO);
    var oFrown = el('path', { d: 'M-14 14Q0 -1 14 14', fill: 'none', stroke: '#2A0A08', 'stroke-width': 5, 'stroke-linecap': 'round', opacity: 0 }, faceO);

    var bodyY = el('path', { fill: C.yellow }, gY);
    var faceY = el('g', {}, gY);
    var yEye = el('circle', { r: 5, fill: C.ink }, faceY);
    var beakClipG = el('g', { 'clip-path': 'url(#beakClip)' }, gY);
    var beakG = el('g', {}, beakClipG);
    var beak = el('path', { fill: 'none', stroke: C.ink, 'stroke-width': 8 }, beakG);
    var beakW = el('path', { fill: 'none', stroke: C.ink, 'stroke-width': 7, 'stroke-linecap': 'round', opacity: 0 }, beakG);
    var beakClipG2 = el('g', { 'clip-path': 'url(#beakClipYel)' }, gY);
    var beakG2 = el('g', {}, beakClipG2);
    var beak2 = el('path', { fill: 'none', stroke: C.ink, 'stroke-width': 8 }, beakG2);
    var beakW2 = el('path', { fill: 'none', stroke: C.ink, 'stroke-width': 7, 'stroke-linecap': 'round', opacity: 0 }, beakG2);

    // springs
    var S = {
      gxP: new Spring(0, 105, 19), gyP: new Spring(0, 105, 19), gxB: new Spring(0, 135, 20), gyB: new Spring(0, 135, 20),
      gxO: new Spring(0, 85, 17), gyO: new Spring(0, 85, 17), gxY: new Spring(0, 170, 21), gyY: new Spring(0, 170, 21),
      sacX: new Spring(0, 420, 26), sacY: new Spring(0, 420, 26),
      lean: new Spring(0, 150, 11), turn: new Spring(0, 170, 16), sad: new Spring(0, 240, 13),
      shy: new Spring(0, 130, 17), bend: new Spring(0, 95, 10), joy: new Spring(0, 200, 14), beak: new Spring(0, 220, 18), flip: new Spring(1, 560, 42),
      yP: new Spring(0, 420, 15), yB: new Spring(0, 420, 15), yO: new Spring(0, 420, 15), yY: new Spring(0, 420, 15)
    };
    var state = { field: false, shy: false, sad: false, joy: false, loading: false, lean: 0.3, pointer: null, side: 1 };
    var blink = { p: 0, b: 0, o: 0, y: 0 }, blinkUntil = { p: 0, b: 0, o: 0, y: 0 }, nextBlink = { p: 1800, b: 2600, o: 3300, y: 2200 };
    var clock = 0, arrT = reduced ? 1100 : 0, frozen = null, last = 0, running = false, raf = 0, wink = 0;
    var BLINK_MS = 110, nextSac = 2000;

    function applyTargets() {
      S.turn.t = (state.field || state.loading) && !state.shy && !state.sad ? 1 : 0;
      S.lean.t = state.shy || state.sad || state.joy ? 0 : (state.loading ? 0.4 : (state.field ? state.lean : 0));
      S.sad.t = state.sad ? 1 : 0;
      S.shy.t = state.shy && !state.sad ? 1 : 0;
      S.joy.t = state.joy ? 1 : 0;
      if (reduced) for (var k in S) S[k].snap();
    }

    function geometry() {
      var turn = clamp(S.turn.x, 0, 1), shy = clamp(S.shy.x, 0, 1), sad = clamp(S.sad.x, 0, 1.15), joy = clamp(S.joy.x, 0, 1);
      var lean = S.lean.x;
      function look(c) {
        var gx = lerp(lerp(S['gx' + c].x, 0.9, turn), -1, shy);
        var gy = lerp(lerp(S['gy' + c].x, -0.15, turn), 0.55, shy);
        gx = lerp(gx, 0.1, Math.min(sad, 1)); gy = lerp(gy, 0, Math.min(sad, 1));
        gx = lerp(gx, 0.5, joy); gy = lerp(gy, -0.7, joy);
        return { x: gx, y: gy };
      }
      var bend = clamp(S.bend.x, 0, 1.3);
      var leanE = lean + 0.55 * bend;
      var curve = clamp((Math.abs(leanE) - 0.6) / 0.35, 0, 1);
      var leanF = Math.min(1, Math.abs(lean) / 0.3);
      var P = { x0: 270, w: 220, H: 477 * (1 + 0.05 * Math.min(bend, 1)), topR: 0, dx: 150 * leanE, c: curve, m: -54 * Math.min(sad, 1.1), mt: -20 * Math.min(sad, 1.1), kk: 0.42, tau: (10 * Math.min(sad, 1.1) + 30 * Math.min(bend, 1)) * DEG };
      var B = { x0: 428, w: 135, H: 337 * lerp(1, 0.75, Math.min(sad, 1)), topR: 0, dx: 110 * (lean + 0.45 * bend), c: curve * 0.6 + 0.2 * leanF, m: 0, tau: 0 };
      var Y = { x0: 528, w: 155, H: 250, topR: 77.5, dx: 105 * (lean + 0.4 * bend), c: clamp(0.55 * leanF + 0.4 * curve, 0, 1), m: 0, tau: 0 };
      return { turn: turn, shy: shy, sad: sad, joy: joy, look: look, P: P, B: B, Y: Y };
    }

    function draw() {
      var g = geometry();
      var t = frozen !== null ? frozen : arrT;
      var arriving = t < ARR_END;
      var frame = t * 24 / 1000;

      // bodies
      var P = g.P, B = g.B, Y = g.Y;
      var pa, ba, oa, ya;
      if (arriving) {
        pa = sample(KF.purple, frame); ba = sample(KF.black, frame); oa = sample(KF.orange, frame); ya = sample(KF.yellow, frame);
        bodyP.setAttribute('d', rectPath(pa[0], pa[1], pa[2], pa[3], pa[4] % 90));
        bodyB.setAttribute('d', rectPath(ba[0], ba[1], ba[2], ba[3], ba[4], ba[5]));
        var dm = domePath(oa[0], oa[1], oa[2], oa[3], clamp(oa[4], 0, 1), oa[5]);
        bodyO.setAttribute('d', dm.d); bodyO.setAttribute('transform', dm.tf);
        Y = { x0: 528 + ya[1], w: 155, H: 249.5 - ya[0], topR: 77.5, dx: 0, c: 0, m: 0, tau: 0 };
        bodyY.setAttribute('d', colPath(Y));
      } else {
        bodyP.setAttribute('d', colPath(P)); bodyB.setAttribute('d', colPath(B)); bodyY.setAttribute('d', colPath(Y));
        var dm2 = domePath(308.5, 612, 183.5, 184, 1, 0);
        bodyO.setAttribute('d', dm2.d); bodyO.setAttribute('transform', '');
      }
      // hop transforms
      var br = (arriving || reduced) ? [1, 1, 1, 1] : [1, 2, 3, 4].map(function (ph) { return 1 + 0.006 * Math.sin(clock / 1000 * 1.7 + ph * 1.3); });
      function gt(y, sc) { return 'translate(0 ' + f(y) + ') translate(0 ' + FLOOR + ') scale(1 ' + f(sc) + ') translate(0 ' + (-FLOOR) + ')'; }
      gP.setAttribute('transform', gt(S.yP.x, br[0]));
      gB.setAttribute('transform', gt(S.yB.x, br[1]));
      gO.setAttribute('transform', gt(S.yO.x, br[2]));
      gY.setAttribute('transform', gt(S.yY.x, br[3]));

      var sadc = Math.min(g.sad, 1), turn = g.turn, shy = g.shy, joy = g.joy;
      var gx, gy, L;

      // ---- purple face ----
      L = g.look('P'); gx = L.x; gy = L.y;
      var sFace = (FLOOR - 167) / 477;
      var A, pCenterX, pY;
      if (arriving) {
        var pr = (pa[4] % 90) * DEG, pc = Math.cos(pr), ps = Math.sin(pr), plx = 26, ply = -pa[3] / 2 + 45;
        A = { x: pa[0] + plx * pc - ply * ps, y: pa[1] + plx * ps + ply * pc, rot: pa[4] % 90 };
        pCenterX = A.x; pY = A.y;
      } else {
        A = colAnchor(P, clamp(sFace - 0.01, 0, 1)); A.y = FLOOR - P.H + 45;
        pCenterX = A.x + (gx < 0 ? gx * 80 : gx * 4) + turn * 24;
        pY = A.y + gy * 12 + shy * 12 + sadc * 6;
      }
      faceP.setAttribute('transform', 'translate(' + f(pCenterX) + ' ' + f(pY) + ') rotate(' + f(A.rot) + ')');
      var pxo = gx * 2.6 + S.sacX.x, pyo = gy * 2.6 + S.sacY.x;
      pEyeL.set(-32, -13, pxo, pyo, 1 - blink.p, 0, 1); pEyeR.set(33, -13, pxo, pyo, 1 - blink.p, 0, 1);
      var frown = Math.max(sadc, shy), smile = joy;
      pMouth.setAttribute('transform', 'translate(0 14)'); pMouth.setAttribute('opacity', f((1 - turn) * (1 - frown) * (1 - smile)));
      pMouthV.setAttribute('transform', 'translate(8 10)'); pMouthV.setAttribute('opacity', f(turn * (1 - frown) * (1 - smile)));
      pMouthF.setAttribute('transform', 'translate(0 12)'); pMouthF.setAttribute('opacity', f(frown * (1 - smile)));
      pMouthS.setAttribute('transform', 'translate(0 10)'); pMouthS.setAttribute('opacity', f(smile));
      faceP.setAttribute('opacity', arriving ? f(clamp((frame - 13.5) / 2, 0, 1)) : 1);

      // ---- black face ----
      L = g.look('B'); gx = L.x; gy = L.y;
      var bTop = arriving ? ba[1] - ba[3] / 2 : FLOOR - B.H;
      var bAnch;
      if (arriving) {
        var br = ba[4] * DEG, bc = Math.cos(br), bs = Math.sin(br), lx = 5, ly = -ba[3] / 2 + 33;
        bAnch = { x: ba[0] + lx * bc - ly * bs, y: ba[1] + lx * bs + ly * bc, rot: ba[4] };
      } else bAnch = colAnchor(B, clamp((B.H - 33) / B.H, 0, 1));
      var bEx = (gx < 0 ? gx * 45 : gx * 25) + 5;
      var bEy = gy * 14 + shy * 92 + sadc * 2 - Math.min(sadc, 1) * 6;
      var bX = arriving ? bAnch.x : bAnch.x + bEx;
      var bY = arriving ? bAnch.y : (FLOOR - B.H + 33) + bEy;
      faceB.setAttribute('transform', 'translate(' + f(bX) + ' ' + f(bY) + ') rotate(' + f(bAnch.rot) + ')');
      var bgx = lerp(gx, -0.6, sadc), bgy = lerp(gy, -0.9, sadc);
      var bpx = bgx * 4.6 + S.sacX.x * 1.2, bpy = bgy * 4.6 + S.sacY.x * 1.2;
      bEyeL.set(-17.5, 0, bpx, bpy, 1 - blink.b, 0, 1); bEyeR.set(17.5, 0, bpx, bpy, 1 - blink.b, 0, 1);

      // ---- orange face ----
      L = g.look('O'); gx = L.x; gy = L.y;
      var oUp = gy < 0 ? gy * 49 : gy * 30;
      var oX = 343 + (gx < 0 ? gx * 105 : gx * 52) + sadc * 35 + turn * 22;
      var oY = 545 + oUp + sadc * 26 + shy * 14 + joy * -8;
      var oSx = 1;
      var oScale = 1;
      if (arriving) { oScale = Math.min(oa[2] / 183.5, oa[3] / 184); oX = oa[0] + 34.5 * oScale; oY = 612 - 67 * oScale; }
      faceO.setAttribute('transform', 'translate(' + f(oX) + ' ' + f(oY) + ') rotate(' + f(-14 * turn) + ') scale(' + f(oScale) + ')');
      var closed = Math.max(shy, joy * 0.95);
      oEyeL.set(-43 * oSx, -7, 0, 0, 1 - blink.o, closed, 1);
      oEyeR.set(43 * oSx, -7, 0, 0, 1 - blink.o, Math.max(closed, wink), 1);
      var smileOp = (1 - turn) * (1 - sadc) * (1 - shy);
      oSmile.setAttribute('opacity', f(smileOp)); oSmile.setAttribute('transform', 'translate(0 ' + f(2 + joy * 1) + ') scale(' + f(oSx * (1 + joy * 0.35)) + ' ' + f(1 + joy * 0.45) + ')');
      oDot.setAttribute('opacity', f(Math.max(turn, shy) * (1 - sadc))); oDot.setAttribute('transform', 'translate(0 ' + f(shy * 2) + ')');
      oFrown.setAttribute('opacity', f(sadc)); oFrown.setAttribute('transform', 'translate(0 ' + f(10) + ') scale(' + f(oSx) + ' 1)');
      faceO.setAttribute('opacity', arriving ? f(clamp((frame - 11.5) / 1, 0, 1)) : 1);

      // ---- yellow face + beak ----
      L = g.look('Y'); gx = L.x; gy = L.y;
      var yx, yy, bpx0, bpy0, bang, blen, bstart, bcx, bcy;
      if (arriving) {
        yx = 583 + ya[1]; yy = 364 + ya[0] + 58;
        bcx = ya[2]; bcy = ya[3]; blen = ya[4]; bang = ya[5];
        beakG.setAttribute('transform', 'translate(' + f(bcx) + ' ' + f(bcy) + ') rotate(' + f(bang) + ')');
        beak.setAttribute('d', 'M' + f(-blen / 2) + ' 0H' + f(blen / 2));
      } else {
        var yAn = colAnchor(Y, (FLOOR - 420) / Y.H), lean = yAn.x - (Y.x0 + Y.w / 2);
        yx = 583 + lean + gx * 7; yy = yAn.y + gy * 4;
        bang = (S.beak.x / DEG) * (S.flip.x < 0 ? -1 : 1); blen = lerp(97, 52, turn); bstart = lerp(13.5, -10, turn);
        bpx0 = 596.5 + lean + gx * 5; bpy0 = 449 + gy * 3;
        beakG.setAttribute('transform', 'translate(' + f(bpx0) + ' ' + f(bpy0) + ') rotate(' + f(bang) + ') scale(' + f(S.flip.x) + ' 1)');
        beak.setAttribute('d', 'M' + f(bstart * S.flip.x) + ' 0H' + f(bstart * S.flip.x + blen));   // the beak always starts just right of the eye and runs toward the gaze side (as in the video)
      }
      faceY.setAttribute('transform', '');
      yEye.setAttribute('cx', f(yx)); yEye.setAttribute('cy', f(yy));
      yEye.setAttribute('transform', 'translate(' + f(yx) + ' ' + f(yy) + ') scale(1 ' + f(Math.max(0.1, 1 - blink.y)) + ') translate(' + f(-yx) + ' ' + f(-yy) + ')');
      beak.setAttribute('opacity', f(1 - sadc));
      // wavy beak (sad): same pivot, shorter, squiggled
      var wd = 'M27 0';
      for (var i = 1; i <= 28; i++) { var u = i / 28; wd += 'L' + f(27 + 60 * u) + ' ' + f(Math.sin(u * Math.PI * 3) * 5.5); }
      beakW.setAttribute('d', wd); beakW.setAttribute('opacity', f(sadc));
      beakG2.setAttribute('transform', beakG.getAttribute('transform') || '');
      beak2.setAttribute('d', beak.getAttribute('d')); beak2.setAttribute('opacity', beak.getAttribute('opacity'));
      beakW2.setAttribute('d', wd); beakW2.setAttribute('opacity', f(sadc));
      // clip beak behind black
      var bd = bodyB.getAttribute('d');
      clipPathEl.setAttribute('d', 'M-3000 -3000H4000V4000H-3000Z' + bd);
      clipPathEl.setAttribute('transform', 'translate(0 ' + f(S.yB.x - S.yY.x) + ')');
      clipYel.setAttribute('d', bodyY.getAttribute('d'));
    }

    function targetsFromPointer() {
      var tx = state.pointer ? state.pointer.x : 0, ty = state.pointer ? state.pointer.y : 0;
      ['P', 'B', 'O', 'Y'].forEach(function (c) { S['gx' + c].t = tx; S['gy' + c].t = ty; });
      // beak side with hysteresis, using effective look
      var turn = clamp(S.turn.x, 0, 1), shy = clamp(S.shy.x, 0, 1), sad = Math.min(clamp(S.sad.x, 0, 1), 1);
      var gx = lerp(lerp(S.gxY.x, 0.9, turn), -1, shy), gy = lerp(lerp(S.gyY.x, -0.15, turn), 0.55, shy);
      gx = lerp(gx, 0.5, sad);
      if (state.side === 1 && gx < -0.18) state.side = -1; else if (state.side === -1 && gx > 0.18) state.side = 1;
      var a = Math.atan(0.3 * gy / Math.max(0.35, Math.abs(gx)));
      a = clamp(a, -14 * DEG, 14 * DEG);
      S.flip.t = state.side;
      S.beak.t = S.joy.x > 0.5 ? -22 * DEG : a;
    }

    function tick() {
      var now = performance.now();
      var dt = Math.min(0.033, Math.max(0, (now - last) / 1000)); last = now;
      if (frozen === null) {
        clock += dt * 1000; arrT += dt * 1000;
        targetsFromPointer();
        var sub = 2, k;
        for (var n = 0; n < sub; n++) for (k in S) S[k].step(dt / sub);
        // hop floor
        ['yP', 'yB', 'yO', 'yY'].forEach(function (key) { if (S[key].x > 4) { S[key].x = 4; S[key].v = Math.min(0, S[key].v); } });
        // blinks
        if (!reduced && arrT > ARR_END + 60) ['p', 'b', 'o', 'y'].forEach(function (key) {
          if (clock > nextBlink[key] && blink[key] === 0) { blink[key] = 1; blinkUntil[key] = clock + BLINK_MS; }
          else if (blink[key] === 1 && clock > blinkUntil[key]) { blink[key] = 0; nextBlink[key] = clock + (Math.random() < 0.2 ? 170 : 2200 + Math.random() * 3300); }
        });
        if (!reduced && clock > nextSac) { nextSac = clock + 700 + Math.random() * 1600; S.sacX.t = (Math.random() - 0.5) * 2.4; S.sacY.t = (Math.random() - 0.5) * 1.6; }
        // arrival wink on the orange face (video f12-f15)
        var fr = Math.min(arrT, ARR_END) * 24 / 1000;
        wink = reduced ? 0 : (fr > 11.5 && fr < 15.5 ? 1 : 0);
        if (!reduced && arrT < ARR_END + 60) { blink.o = (fr > 17.2 && fr < 19.6) ? 1 : (fr >= 19.6 && fr < 22.6 ? 0.55 : 0); }
      }
      draw();
      if (running) raf = requestAnimationFrame(tick);
    }

    var api = {
      start: function () { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(tick); },
      stop: function () { running = false; cancelAnimationFrame(raf); },
      freeze: function (ms) { frozen = ms; draw(); },
      setPointer: function (nx, ny) { state.pointer = nx === null ? null : { x: clamp(nx, -1, 1), y: clamp(ny, -1, 1) }; },
      set: function (patch) { for (var k in patch) state[k] = patch[k]; applyTargets(); },
      setLean: function (v) { state.lean = clamp(v, 0, 1); applyTargets(); },
      hop: function () {
        if (reduced) return;
        [['yP', 0], ['yB', 90], ['yO', 180], ['yY', 270]].forEach(function (p) {
          setTimeout(function () { S[p[0]].v = -1000; }, p[1]);
        });
      },
      surge: function () { if (reduced) return; S.bend.t = 1; setTimeout(function () { S.bend.t = 0; }, 420); },
      nudge: function (amt) { if (!reduced) S.lean.v += (amt == null ? 1.1 : amt); },
      jolt: function () { if (!reduced) { S.sad.v = 9; } },
      pose: function (name) { // test hook: snap to a named pose
        var p = { idle: {}, field: { field: true }, shy: { shy: true }, sad: { sad: true }, joy: { joy: true } }[name] || {};
        state.field = !!p.field; state.shy = !!p.shy; state.sad = !!p.sad; state.joy = !!p.joy;
        applyTargets(); for (var k in S) S[k].snap(); arrT = 5000; draw();
      },
      state: state, springs: S
    };
    applyTargets(); draw();
    return api;
  }

  window.Scene = { create: create };
})();
