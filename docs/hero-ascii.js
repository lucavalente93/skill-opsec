/* skill-opsec (SOPS) — Redesigned Hero ASCII Field
   Sleek, expressive generative artwork preserving SOPS's bold monochrome + bronze identity.
   - Outside: turbulent, noise-warped elliptical orbits with directional flow glyphs.
   - Inside:  architectural quarantine chamber with quantized matrix & registration reticle.
   - Scan:    periodic inspection beam that momentarily resolves untrusted glyphs in its wake.
   - Lens:    interactive pointer aperture that quantizes and sharpens the field under cursor.
   Respects data-theme="paper"|"carbon", prefers-reduced-motion, visibility, and DPR. */
(function () {
  'use strict';

  var canvas = document.getElementById('hero-ascii');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  var MONO = '"JetBrainsMonoNL Nerd Font Mono", "JetBrains Mono", "IBM Plex Mono", "DejaVu Sans Mono", monospace';
  var SANS = '"Helvetica Neue", "Inter", Arial, sans-serif';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  var LOCKED = ['\u00B7', ':', '-', '=', '+', '\u25AA', '*', '#', '@'];
  var WILD = ['.', '\u00B7', ':', '~', '\u2248', '=', '+', '*', '%', '#', '@'];

  // ------------------------------------------------------------ deterministic noise
  var NG = 48, ntable = new Float32Array(NG * NG);
  (function () {
    var s = 0x6C8E9CF5;
    for (var i = 0; i < ntable.length; i++) {
      s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
      ntable[i] = (s >>> 0) / 4294967296;
    }
  })();

  function noise(nx, ny) {
    var x = ((nx % NG) + NG) % NG, y = ((ny % NG) + NG) % NG;
    var x0 = Math.floor(x), y0 = Math.floor(y);
    var x1 = (x0 + 1) % NG, y1 = (y0 + 1) % NG;
    var fx = x - x0, fy = y - y0;
    var ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    var a = ntable[y0 * NG + x0], b = ntable[y0 * NG + x1];
    var c = ntable[y1 * NG + x0], d = ntable[y1 * NG + x1];
    return (a * (1 - ux) + b * ux) * (1 - uy) + (c * (1 - ux) + d * ux) * uy;
  }

  function hash(c, r) {
    var h = Math.sin(c * 12.9898 + r * 78.233) * 43758.5453;
    return h - Math.floor(h);
  }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function smooth(v) { v = clamp01(v); return v * v * (3 - 2 * v); }

  // ------------------------------------------------------------ state & palette
  var W = 0, H = 0, dpr = 1, cw = 7, rh = 12, fs = 11;
  var t0 = performance.now();
  var running = false, visible = true, lastDraw = 0;
  var manualScanAt = -999;
  var ptr = { x: 0, y: 0, tx: 0, ty: 0, a: 0, ta: 0 };

  function palette() {
    var dark = document.documentElement.getAttribute('data-theme') === 'carbon';
    return {
      dark: dark,
      BG: dark ? '#0C0C0B' : '#F2EDE0',
      CHAMBER: dark ? '#131311' : '#F7F3E8',
      MARK: dark ? '#BEB097' : '#695947',
      FRAME: dark ? '190, 176, 151' : '105, 89, 71',
      INK: dark
        ? ['#F2EDE0', '#DBD5C6', '#ABA596', '#7D786C', '#4D4940']
        : ['#141311', '#2B2A26', '#56534A', '#8C8779', '#B8B2A3'],
      RGB: dark ? '242, 237, 224' : '20, 19, 17'
    };
  }

  function resize() {
    var rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    W = rect.width; H = rect.height;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    fs = Math.max(9, Math.min(14, W / 78));
    ctx.font = '400 ' + fs + 'px ' + MONO;
    cw = ctx.measureText('M').width;
    rh = fs * 1.14;
    draw(currentT());
  }

  function currentT() { return reduce.matches ? 6.0 : (performance.now() - t0) / 1000; }

  // ------------------------------------------------------------ draw
  function draw(t) {
    if (!W) return;
    var P = palette();
    var animated = !reduce.matches;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Base paper / carbon ground
    ctx.fillStyle = P.BG;
    ctx.fillRect(0, 0, W, H);

    var cols = Math.floor(W / cw), rows = Math.floor(H / rh);
    var offX = (W - cols * cw) / 2, offY = (H - rows * rh) / 2;
    var cx = W / 2, cy = H / 2;

    // Quarantine chamber geometry
    var cwid = Math.min(H * 1.12, W * 0.37), chgt = H * 0.46;
    var L = cx - cwid / 2, Rt = cx + cwid / 2, T = cy - chgt / 2, B = cy + chgt / 2;

    // Centerpiece clearing for S O P S + flanking hairlines
    var mSize = Math.max(14, H * 0.088), mTrack = mSize * 1.05;
    var mHalfW = 1.5 * mTrack + mSize * 0.55;
    var wingGap = mHalfW + cw * 1.1;
    var wingLen = Math.min(22, cwid * 0.07);
    var clr = { l: cx - wingGap - wingLen - cw * 1.5, r: cx + wingGap + wingLen + cw * 1.5, t: cy - mSize * 1.05, b: cy + mSize * 1.05 };

    // Orbital ellipse parameters
    var tilt = -9.5 * Math.PI / 180, cosT = Math.cos(tilt), sinT = Math.sin(tilt);
    var RX = W * 0.425, RY = H * 0.375;

    var intro = animated ? clamp01(t / 1.4) : 1;

    // Subtle chamber plane tint
    ctx.save();
    ctx.globalAlpha = clamp01(intro * 1.4);
    ctx.fillStyle = P.CHAMBER;
    ctx.fillRect(L, T, cwid, chgt);
    ctx.restore();

    // Inspection scan beam (periodic every 8s or manual trigger)
    var SCAN_DUR = 2.4;
    var scanX = null;
    var trail = W * 0.11;
    if (animated) {
      var mDt = t - manualScanAt;
      if (mDt >= 0 && mDt <= SCAN_DUR) {
        scanX = (mDt / SCAN_DUR) * (W + trail) - trail * 0.3;
      } else if (t > 1.8) {
        var cyc = (t - 1.8) % 8.0;
        if (cyc < SCAN_DUR) {
          scanX = (cyc / SCAN_DUR) * (W + trail) - trail * 0.3;
        }
      }
    }

    // Pointer aperture lens (tight, subtle alignment without wide halo)
    var lensR = Math.max(18, Math.min(H * 0.08, 26));
    var lensA = ptr.a;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (var r = 0; r < rows; r++) {
      var y = offY + r * rh + rh / 2;
      for (var c = 0; c < cols; c++) {
        var x = offX + c * cw + cw / 2;
        var inside = x > L + cw * 0.4 && x < Rt - cw * 0.4 && y > T + rh * 0.4 && y < B - rh * 0.4;

        var dx = x - cx, dy = y - cy;
        var u = dx * cosT + dy * sinT, v = -dx * sinT + dy * cosT;
        var rad = Math.sqrt((u / RX) * (u / RX) + (v / RY) * (v / RY));
        if (rad < 0.18) continue;
        var ang = Math.atan2(v / RY, u / RX);

        // Resolution factor from scan trail + subtle pointer lens
        var scanRes = 0;
        if (scanX !== null) {
          var sd = scanX - x;
          if (sd > -cw * 1.2 && sd < trail) {
            scanRes = sd < 0 ? 1 : Math.pow(1 - sd / trail, 1.35);
          }
        }
        var lensRes = 0;
        if (lensA > 0.01) {
          var ld = Math.hypot(x - ptr.x, y - ptr.y);
          if (ld < lensR) lensRes = smooth(1 - ld / lensR) * lensA;
        }
        var res = Math.max(scanRes, lensRes);

        var dist = Math.hypot(Math.max(0, L - x, x - Rt), Math.max(0, T - y, y - B));
        var pr = hash(c, r);
        var eff = rad;

        if (!inside) {
          var n1 = noise((x / W) * 11.5 + 3.1 + t * 0.055, (y / H) * 5.8 + 5.4) - 0.5;
          var n2 = noise((x / W) * 29.0 + 8.7 - t * 0.035, (y / H) * 12.5 + 2.9) - 0.5;
          var warp = (n1 * 0.155 + n2 * 0.062) * (0.24 + 0.76 * Math.min(1, dist / (W * 0.085)));
          eff += warp * (1 - res * 0.92);
        }

        // Radial intro reveal
        var alpha = 1;
        if (intro < 1) {
          var dn = Math.hypot(dx / (W / 2), dy / (H / 2));
          alpha = clamp01((intro * 1.55 - dn) * 4);
          if (alpha <= 0) continue;
        }
        ctx.globalAlpha = alpha;

        // Outer stardust halo
        if (eff > 1.05) {
          if (!inside && eff < 1.26 && pr < Math.pow(1 - (eff - 1.05) / 0.21, 2.0) * 0.22) {
            ctx.font = '400 ' + (fs * 0.9) + 'px ' + MONO;
            ctx.fillStyle = P.INK[4];
            ctx.fillText(pr > 0.11 ? '\u00B7' : ':', x, y);
          }
          continue;
        }

        // Multi-harmonic orbital interference
        var flow = animated ? t * 0.58 : 0;
        var ring = 0.5 + 0.5 * Math.cos((eff - 0.2) * 31.0 + (inside ? 0 : flow));
        var cross = 0.5 + 0.5 * Math.cos(eff * 12.0 - ang * 2.0 + (inside ? 0 : flow * 0.25));
        var harmonic = 0.5 + 0.5 * Math.sin(eff * 18.0 + ang * 3.0);
        var env = Math.pow(Math.sin(clamp01((eff - 0.16) / 0.89) * Math.PI), 0.46);
        var sheen = 0.84 + 0.16 * Math.cos(2 * ang - 0.42);
        var I = (0.76 * Math.pow(ring, 1.15) + 0.16 * cross + 0.08 * harmonic) * env * sheen;

        var locked = inside || res > 0.45;
        if (inside && x > clr.l && x < clr.r && y > clr.t && y < clr.b) continue;

        if (inside) {
          I *= 0.78;
          if (I < 0.22) continue;
          I = Math.round(I * 7) / 7;
        } else if (I < 0.15) {
          if (pr < 0.11 && res < 0.3) {
            ctx.font = '400 ' + (fs * 0.9) + 'px ' + MONO;
            ctx.fillStyle = P.INK[3];
            ctx.fillText(pr > 0.055 ? '\u00B7' : '~', x, y);
          }
          continue;
        }

        if (!inside && res > 0) {
          I = I + (Math.round(I * 7) / 7 - I) * Math.min(1, res * 1.35);
        }

        var nrm = clamp01((I - 0.15) / 0.76);
        if (scanRes > 0.05) nrm = clamp01(nrm + 0.22 * scanRes);

        // Subtle cell plate tint on strong crests (and scan beam, not pointer)
        if ((inside && nrm > 0.42) || (!inside && nrm > 0.64) || scanRes > 0.55) {
          var a = inside
            ? (nrm > 0.76 ? 0.15 : nrm > 0.58 ? 0.09 : 0.045)
            : (scanRes > 0.55 ? 0.11 * scanRes : (nrm > 0.82 ? 0.105 : 0.048));
          ctx.fillStyle = 'rgba(' + P.RGB + ', ' + (a * alpha) + ')';
          ctx.fillRect(x - cw / 2 + 0.5, y - rh / 2 + 0.5, cw - 1, rh - 1);
        }

        var ch;
        if (locked) {
          ch = LOCKED[Math.min(LOCKED.length - 1, Math.floor(nrm * LOCKED.length))];
        } else {
          var idx = Math.min(WILD.length - 1, Math.floor(nrm * WILD.length));
          if (idx >= 3 && idx <= 6) {
            var du = -RX * Math.sin(ang), dv = RY * Math.cos(ang);
            var tx = du * cosT - dv * sinT, ty = du * sinT + dv * cosT;
            var ratio = Math.abs(ty) / (Math.abs(tx) + 0.001);
            if (ratio < 0.36) ch = idx === 5 ? '=' : (idx === 4 ? '\u2248' : '~');
            else if (ratio > 1.85) ch = u < 0 ? '(' : ')';
            else ch = tx * ty >= 0 ? '\\' : '/';
          } else {
            ch = WILD[idx];
          }
        }

        if (scanRes > 0.62 && !inside) {
          ctx.font = '700 ' + (fs * 1.02) + 'px ' + MONO;
          ctx.fillStyle = P.MARK;
        } else if (nrm > 0.72) {
          ctx.font = '800 ' + (fs * 1.05) + 'px ' + MONO;
          ctx.fillStyle = P.INK[0];
        } else if (nrm > 0.45) {
          ctx.font = '600 ' + fs + 'px ' + MONO;
          ctx.fillStyle = P.INK[1];
        } else if (nrm > 0.22) {
          ctx.font = '400 ' + fs + 'px ' + MONO;
          ctx.fillStyle = P.INK[2];
        } else {
          ctx.font = '400 ' + (fs * 0.92) + 'px ' + MONO;
          ctx.fillStyle = P.INK[3];
        }
        ctx.fillText(ch, x, y + 0.5);
      }
    }
    ctx.globalAlpha = 1;

    // Inspection scan beam overlay
    if (scanX !== null) {
      var g = ctx.createLinearGradient(scanX - trail, 0, scanX, 0);
      g.addColorStop(0, 'rgba(' + P.FRAME + ', 0)');
      g.addColorStop(0.75, 'rgba(' + P.FRAME + ', 0.05)');
      g.addColorStop(1, 'rgba(' + P.FRAME + ', 0.14)');
      ctx.fillStyle = g;
      ctx.fillRect(scanX - trail, 0, trail, H);

      ctx.fillStyle = 'rgba(' + P.FRAME + ', 0.65)';
      ctx.fillRect(Math.round(scanX), 0, 1.5, H);
    }

    // Subtle editorial crosshair sized like a compact pointer
    if (animated && lensA > 0.03) {
      var arm = 7, gap = 2;
      var px = Math.round(ptr.x) + 0.5, py = Math.round(ptr.y) + 0.5;
      ctx.save();
      ctx.globalAlpha = lensA * 0.92;
      ctx.strokeStyle = P.INK[0];
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(px - arm, py); ctx.lineTo(px - gap, py);
      ctx.moveTo(px + gap, py); ctx.lineTo(px + arm, py);
      ctx.moveTo(px, py - arm); ctx.lineTo(px, py - gap);
      ctx.moveTo(px, py + gap); ctx.lineTo(px, py + arm);
      ctx.stroke();
      ctx.restore();
    }

    // Architectural chamber frame: faint perimeter + bold corner brackets + mid-edge ticks
    var fa = clamp01(intro * 2);
    var tk = Math.max(10, H * 0.042);

    ctx.save();
    ctx.strokeStyle = 'rgba(' + P.FRAME + ', ' + (0.16 * fa) + ')';
    ctx.lineWidth = 1;
    ctx.strokeRect(L, T, cwid, chgt);

    ctx.strokeStyle = 'rgba(' + P.FRAME + ', ' + (0.82 * fa) + ')';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    [[L, T, 1, 1], [Rt, T, -1, 1], [L, B, 1, -1], [Rt, B, -1, -1]].forEach(function (q) {
      ctx.moveTo(q[0] + q[2] * tk, q[1]);
      ctx.lineTo(q[0], q[1]);
      ctx.lineTo(q[0], q[1] + q[3] * tk);
    });
    // Mid-edge registration ticks
    var mt = Math.max(5, H * 0.018);
    ctx.moveTo(cx, T); ctx.lineTo(cx, T + mt);
    ctx.moveTo(cx, B); ctx.lineTo(cx, B - mt);
    ctx.moveTo(L, cy); ctx.lineTo(L + mt, cy);
    ctx.moveTo(Rt, cy); ctx.lineTo(Rt - mt, cy);
    ctx.stroke();
    ctx.restore();

    // Centerpiece: tracked S O P S with subtle flanking hairlines
    ctx.save();
    ctx.globalAlpha = fa;
    ctx.font = '500 ' + mSize + 'px ' + SANS;
    ctx.fillStyle = P.MARK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    for (var li = 0; li < 4; li++) {
      ctx.fillText('SOPS'[li], cx + (li - 1.5) * mTrack, cy + mSize * 0.36);
    }
    ctx.strokeStyle = 'rgba(' + P.FRAME + ', ' + (0.45 * fa) + ')';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - wingGap - wingLen, cy); ctx.lineTo(cx - wingGap, cy);
    ctx.moveTo(cx + wingGap, cy); ctx.lineTo(cx + wingGap + wingLen, cy);
    ctx.stroke();
    ctx.restore();
  }

  // ------------------------------------------------------------ loop & events
  function tick(now) {
    if (!running) return;
    var minStep = ptr.a > 0.01 ? 16 : 33;
    if (now - lastDraw >= minStep) {
      lastDraw = now;
      ptr.x = ptr.tx;
      ptr.y = ptr.ty;
      ptr.a += (ptr.ta - ptr.a) * 0.25;
      draw((now - t0) / 1000);
    }
    requestAnimationFrame(tick);
  }

  function start() {
    if (running || reduce.matches || !visible || document.hidden) return;
    running = true;
    requestAnimationFrame(tick);
  }
  function stop() { running = false; }

  canvas.addEventListener('pointermove', function (e) {
    if (reduce.matches) { canvas.style.cursor = ''; return; }
    canvas.style.cursor = 'none';
    var rect = canvas.getBoundingClientRect();
    ptr.tx = e.clientX - rect.left;
    ptr.ty = e.clientY - rect.top;
    ptr.x = ptr.tx;
    ptr.y = ptr.ty;
    ptr.ta = 1;
  });
  canvas.addEventListener('pointerleave', function () {
    ptr.ta = 0;
    canvas.style.cursor = '';
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      visible ? start() : stop();
    }).observe(canvas);
  }
  document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
  if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
  else window.addEventListener('resize', resize);
  if (reduce.addEventListener) reduce.addEventListener('change', function () { stop(); resize(); start(); });
  new MutationObserver(function () { draw(currentT()); }).observe(document.documentElement, {
    attributes: true, attributeFilter: ['data-theme']
  });

  window.sopsHero = {
    redraw: function () { draw(currentT()); },
    triggerScan: function () { manualScanAt = currentT(); }
  };

  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(function () {
    t0 = performance.now();
    resize();
    start();
  });
})();
