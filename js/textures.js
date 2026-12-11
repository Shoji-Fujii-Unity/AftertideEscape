/* AFTERTIDE — Procedural PBR texture & diegetic art generator */
(function () {
  'use strict';

  var cache = {};

  function rng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function toTex(canvas, opts) {
    opts = opts || {};
    var tex = new THREE.CanvasTexture(canvas);
    if (opts.repeat !== false) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    } else {
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
    }
    if (opts.rx || opts.ry) tex.repeat.set(opts.rx || 1, opts.ry || 1);
    if (!opts.linear && THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }

  function withRepeat(baseKey, builder, rx, ry, linear) {
    if (!cache[baseKey]) cache[baseKey] = builder();
    var src = cache[baseKey];
    if (!rx && !ry) return src;
    var rKey = baseKey + ':' + rx + 'x' + ry;
    if (cache[rKey]) return cache[rKey];
    var clone = src.clone();
    clone.wrapS = THREE.RepeatWrapping;
    clone.wrapT = THREE.RepeatWrapping;
    clone.repeat.set(rx || 1, ry || 1);
    if (!linear && THREE.sRGBEncoding) clone.encoding = THREE.sRGBEncoding;
    clone.needsUpdate = true;
    cache[rKey] = clone;
    return clone;
  }

  /* ---------------- Organic Surface Generators ---------------- */

  function buildSand(isBump) {
    var c = makeCanvas(512, 512), x = c.getContext('2d'), rand = rng(101);
    x.fillStyle = isBump ? '#808080' : '#d6c198';
    x.fillRect(0, 0, 512, 512);
    // wind ripples
    for (var y = 0; y < 512; y += 2) {
      var wave = Math.sin(y * 0.095) * 0.5 + Math.sin(y * 0.047 + 1.2) * 0.5;
      var alpha = (wave * 0.5 + 0.5) * (isBump ? 0.24 : 0.11);
      x.fillStyle = isBump
        ? (wave > 0 ? 'rgba(255,255,255,' + alpha + ')' : 'rgba(0,0,0,' + alpha + ')')
        : (wave > 0 ? 'rgba(246,232,198,' + alpha + ')' : 'rgba(148,118,78,' + alpha + ')');
      x.fillRect(0, y, 512, 2);
    }
    // subtle curved sand undulations
    for (var r = 0; r < 42; r++) {
      var ry = rand() * 512;
      x.strokeStyle = isBump ? 'rgba(255,255,255,0.14)' : 'rgba(244,230,196,0.18)';
      x.lineWidth = 3 + rand() * 5;
      x.beginPath();
      for (var px = 0; px <= 512; px += 32) {
        var py = ry + Math.sin(px / 512 * Math.PI * 2 + r) * 8;
        if (px === 0) x.moveTo(px, py); else x.lineTo(px, py);
      }
      x.stroke();
    }
    // fine sand grains & shell flecks
    for (var i = 0; i < 6500; i++) {
      var gx = rand() * 512, gy = rand() * 512;
      var bright = rand() > 0.45;
      if (isBump) {
        x.fillStyle = bright ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.16)';
      } else {
        x.fillStyle = bright ? 'rgba(255,248,228,0.34)' : 'rgba(130,104,68,0.28)';
      }
      x.fillRect(gx, gy, 1.5, 1.5);
    }
    if (!isBump) {
      // occasional tiny seashells / dark pebbles
      for (var s = 0; s < 35; s++) {
        x.fillStyle = rand() > 0.5 ? 'rgba(235,226,208,0.75)' : 'rgba(105,92,76,0.55)';
        x.beginPath();
        x.ellipse(rand() * 512, rand() * 512, 1.5 + rand() * 2.5, 1 + rand() * 1.5, rand() * 3.14, 0, Math.PI * 2);
        x.fill();
      }
    }
    return toTex(c, { linear: isBump });
  }

  function buildWood(seed, baseHex, darkHex, lightHex, planks, isBump) {
    var c = makeCanvas(512, 512), x = c.getContext('2d'), rand = rng(seed);
    x.fillStyle = isBump ? '#808080' : baseHex;
    x.fillRect(0, 0, 512, 512);
    var count = planks || 6;
    var pw = 512 / count;
    for (var p = 0; p < count; p++) {
      var y0 = p * pw;
      if (!isBump) {
        var tint = (rand() - 0.5) * 18;
        x.fillStyle = tint > 0 ? 'rgba(255,240,210,' + (tint / 140) + ')' : 'rgba(20,12,6,' + (-tint / 120) + ')';
        x.fillRect(0, y0, 512, pw);
      }
      // wood fibers
      for (var g = 0; g < 44; g++) {
        var gy = y0 + rand() * pw;
        x.strokeStyle = isBump
          ? (rand() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.16)')
          : (rand() > 0.5 ? lightHex : darkHex);
        x.globalAlpha = 0.14 + rand() * 0.22;
        x.lineWidth = 0.8 + rand() * 2.2;
        x.beginPath();
        var amp = 1.5 + rand() * 3.5;
        var freq = 0.012 + rand() * 0.015;
        var ph = rand() * 6.28;
        for (var px = 0; px <= 512; px += 24) {
          var py = gy + Math.sin(px * freq + ph) * amp;
          if (px === 0) x.moveTo(px, py); else x.lineTo(px, py);
        }
        x.stroke();
      }
      x.globalAlpha = 1;
      // knot
      if (rand() > 0.45) {
        var kx = 60 + rand() * 390, ky = y0 + pw * (0.28 + rand() * 0.44);
        x.strokeStyle = isBump ? 'rgba(0,0,0,0.35)' : darkHex;
        x.globalAlpha = 0.42;
        for (var k = 1; k <= 3; k++) {
          x.beginPath();
          x.ellipse(kx, ky, k * 6, k * 2.5, 0, 0, Math.PI * 2);
          x.stroke();
        }
        x.globalAlpha = 1;
      }
      // plank seam
      x.fillStyle = isBump ? 'rgba(0,0,0,0.75)' : 'rgba(18,12,8,0.65)';
      x.fillRect(0, y0, 512, 2.5);
      x.fillStyle = isBump ? 'rgba(255,255,255,0.22)' : 'rgba(255,235,205,0.12)';
      x.fillRect(0, y0 + 2.5, 512, 1.5);
      // cross joint & nails
      var jx = Math.floor((rand() * 0.7 + 0.15) * 512);
      x.fillStyle = isBump ? 'rgba(0,0,0,0.6)' : 'rgba(18,12,8,0.5)';
      x.fillRect(jx, y0, 2, pw);
      x.fillStyle = isBump ? 'rgba(30,30,30,0.8)' : 'rgba(40,35,30,0.6)';
      x.beginPath();
      x.arc(jx - 8, y0 + pw * 0.25, 2.2, 0, Math.PI * 2);
      x.arc(jx - 8, y0 + pw * 0.75, 2.2, 0, Math.PI * 2);
      x.arc(jx + 10, y0 + pw * 0.25, 2.2, 0, Math.PI * 2);
      x.arc(jx + 10, y0 + pw * 0.75, 2.2, 0, Math.PI * 2);
      x.fill();
    }
    return toTex(c, { linear: isBump });
  }

  function buildPlaster(seed, baseHex, stainHex, stripeHex, isBump) {
    var c = makeCanvas(512, 512), x = c.getContext('2d'), rand = rng(seed);
    x.fillStyle = isBump ? '#828282' : baseHex;
    x.fillRect(0, 0, 512, 512);
    if (!isBump && stripeHex) {
      x.fillStyle = stripeHex;
      x.globalAlpha = 0.13;
      for (var sx = 0; sx < 512; sx += 32) x.fillRect(sx, 0, 12, 512);
      x.globalAlpha = 1;
    }
    // mottled plaster clouds / water stains
    for (var i = 0; i < 160; i++) {
      var cx = rand() * 512, cy = rand() * 512, cr = 16 + rand() * 58;
      var g = x.createRadialGradient(cx, cy, 2, cx, cy, cr);
      if (isBump) {
        var bVal = rand() > 0.5 ? '255,255,255' : '0,0,0';
        g.addColorStop(0, 'rgba(' + bVal + ',0.11)');
        g.addColorStop(1, 'rgba(' + bVal + ',0)');
      } else {
        g.addColorStop(0, rand() > 0.45 ? stainHex : 'rgba(255,248,236,0.08)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
      }
      x.fillStyle = g;
      x.beginPath(); x.arc(cx, cy, cr, 0, Math.PI * 2); x.fill();
    }
    // damp water-line near bottom
    if (!isBump) {
      var dg = x.createLinearGradient(0, 360, 0, 512);
      dg.addColorStop(0, 'rgba(42,54,48,0)');
      dg.addColorStop(1, 'rgba(42,54,48,0.42)');
      x.fillStyle = dg;
      x.fillRect(0, 360, 512, 152);
    }
    // fine masonry grain
    for (var n = 0; n < 3200; n++) {
      x.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)';
      x.fillRect(rand() * 512, rand() * 512, 2, 2);
    }
    // weathered hairline cracks
    x.strokeStyle = isBump ? 'rgba(0,0,0,0.55)' : 'rgba(38,34,28,0.34)';
    x.lineWidth = 1.2;
    for (var crk = 0; crk < 7; crk++) {
      var px = rand() * 512, py = rand() * 440;
      x.beginPath(); x.moveTo(px, py);
      for (var seg = 0; seg < 8; seg++) {
        px += (rand() - 0.5) * 28;
        py += 6 + rand() * 18;
        x.lineTo(px, py);
      }
      x.stroke();
    }
    return toTex(c, { linear: isBump });
  }

  function buildMarble(isBump) {
    var c = makeCanvas(512, 512), x = c.getContext('2d'), rand = rng(303);
    var n = 4, sz = 512 / n;
    for (var r = 0; r < n; r++) {
      for (var col = 0; col < n; col++) {
        var dark = (r + col) % 2 === 1;
        var ox = col * sz, oy = r * sz;
        x.fillStyle = isBump ? '#8c8c8c' : (dark ? '#434d4d' : '#c6bda8');
        x.fillRect(ox, oy, sz, sz);
        // subtle tile tint variance
        if (!isBump) {
          x.fillStyle = rand() > 0.5 ? 'rgba(255,245,225,0.06)' : 'rgba(15,24,26,0.08)';
          x.fillRect(ox, oy, sz, sz);
          // marble veins
          x.strokeStyle = dark ? 'rgba(195,212,210,0.16)' : 'rgba(105,94,76,0.18)';
          x.lineWidth = 1.2;
          for (var v = 0; v < 4; v++) {
            var vx = ox + rand() * sz, vy = oy;
            x.beginPath(); x.moveTo(vx, vy);
            for (var s = 1; s <= 5; s++) {
              vx += (rand() - 0.5) * 26;
              vy = oy + (s / 5) * sz;
              x.lineTo(vx, vy);
            }
            x.stroke();
          }
        }
        // grout lines
        x.strokeStyle = isBump ? 'rgba(10,10,10,0.85)' : 'rgba(38,36,30,0.62)';
        x.lineWidth = 3;
        x.strokeRect(ox + 1.5, oy + 1.5, sz - 3, sz - 3);
      }
    }
    // windblown sand dust patches
    if (!isBump) {
      for (var d = 0; d < 40; d++) {
        var dx = rand() * 512, dy = rand() * 512, dr = 14 + rand() * 34;
        var dg = x.createRadialGradient(dx, dy, 1, dx, dy, dr);
        dg.addColorStop(0, 'rgba(202,184,142,0.16)');
        dg.addColorStop(1, 'rgba(202,184,142,0)');
        x.fillStyle = dg;
        x.beginPath(); x.arc(dx, dy, dr, 0, Math.PI * 2); x.fill();
      }
    }
    return toTex(c, { linear: isBump });
  }

  function buildPoolTile(isBump) {
    var c = makeCanvas(512, 512), x = c.getContext('2d'), rand = rng(404);
    var n = 16, sz = 512 / n;
    x.fillStyle = isBump ? '#222222' : '#d6dfd9';
    x.fillRect(0, 0, 512, 512);
    var palette = ['#3e93a2', '#47a2b0', '#378696', '#56b2bc', '#4299a7', '#357e8e'];
    for (var r = 0; r < n; r++) {
      for (var col = 0; col < n; col++) {
        var ox = col * sz + 1.5, oy = r * sz + 1.5, w = sz - 3;
        x.fillStyle = isBump ? '#a6a6a6' : palette[Math.floor(rand() * palette.length)];
        x.fillRect(ox, oy, w, w);
        if (!isBump) {
          x.fillStyle = 'rgba(255,255,255,0.14)';
          x.fillRect(ox, oy, w, 2);
          if (rand() > 0.88) { // occasional mossy or cracked tile
            x.fillStyle = 'rgba(65,98,64,0.38)';
            x.fillRect(ox, oy, w, w);
          }
        }
      }
    }
    return toTex(c, { linear: isBump });
  }

  function buildConcrete(seed, baseHex, isBump) {
    var c = makeCanvas(512, 512), x = c.getContext('2d'), rand = rng(seed);
    x.fillStyle = isBump ? '#808080' : baseHex;
    x.fillRect(0, 0, 512, 512);
    for (var i = 0; i < 200; i++) {
      var cx = rand() * 512, cy = rand() * 512, cr = 12 + rand() * 48;
      var g = x.createRadialGradient(cx, cy, 1, cx, cy, cr);
      var col = rand() > 0.5 ? '255,255,255' : '0,0,0';
      g.addColorStop(0, 'rgba(' + col + ',' + (isBump ? 0.14 : 0.08) + ')');
      g.addColorStop(1, 'rgba(' + col + ',0)');
      x.fillStyle = g;
      x.beginPath(); x.arc(cx, cy, cr, 0, Math.PI * 2); x.fill();
    }
    // panel formwork seams & tie holes
    x.strokeStyle = isBump ? 'rgba(0,0,0,0.55)' : 'rgba(20,24,24,0.32)';
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(0, 256); x.lineTo(512, 256);
    x.moveTo(256, 0); x.lineTo(256, 512);
    x.stroke();
    // aggregate speckles
    for (var s = 0; s < 4500; s++) {
      x.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.11)';
      x.fillRect(rand() * 512, rand() * 512, 2, 2);
    }
    // rust / damp drip streaks
    if (!isBump) {
      for (var d = 0; d < 18; d++) {
        var dx = rand() * 512, dy = rand() * 260, dh = 60 + rand() * 180;
        var dg = x.createLinearGradient(dx, dy, dx, dy + dh);
        dg.addColorStop(0, rand() > 0.6 ? 'rgba(116,64,36,0.22)' : 'rgba(26,38,34,0.22)');
        dg.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = dg;
        x.fillRect(dx, dy, 4 + rand() * 10, dh);
      }
    }
    return toTex(c, { linear: isBump });
  }

  function buildMetal(seed, baseHex, rusty, isBump) {
    var c = makeCanvas(512, 512), x = c.getContext('2d'), rand = rng(seed);
    x.fillStyle = isBump ? '#808080' : baseHex;
    x.fillRect(0, 0, 512, 512);
    // brushed metal grain
    for (var i = 0; i < 600; i++) {
      x.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
      x.fillRect(0, rand() * 512, 512, 1 + rand() * 2);
    }
    // plate seams + rivets
    x.strokeStyle = isBump ? 'rgba(0,0,0,0.7)' : 'rgba(12,16,18,0.55)';
    x.lineWidth = 3;
    x.strokeRect(4, 4, 248, 248);
    x.strokeRect(260, 4, 248, 248);
    x.strokeRect(4, 260, 248, 248);
    x.strokeRect(260, 260, 248, 248);
    for (var rx = 18; rx < 512; rx += 64) {
      for (var ry = 18; ry < 512; ry += 256) {
        x.fillStyle = isBump ? 'rgba(255,255,255,0.55)' : 'rgba(195,205,208,0.45)';
        x.beginPath(); x.arc(rx, ry, 3.5, 0, Math.PI * 2); x.fill();
        x.fillStyle = 'rgba(0,0,0,0.35)';
        x.beginPath(); x.arc(rx + 1.5, ry + 1.5, 3, 0, Math.PI * 2); x.fill();
      }
    }
    if (rusty && !isBump) {
      for (var k = 0; k < 55; k++) {
        var cx = rand() * 512, cy = rand() * 512, cr = 10 + rand() * 44;
        var g = x.createRadialGradient(cx, cy, 1, cx, cy, cr);
        g.addColorStop(0, 'rgba(138,62,28,0.42)');
        g.addColorStop(0.5, 'rgba(110,48,22,0.20)');
        g.addColorStop(1, 'rgba(110,48,22,0)');
        x.fillStyle = g;
        x.beginPath(); x.arc(cx, cy, cr, 0, Math.PI * 2); x.fill();
      }
    }
    return toTex(c, { linear: isBump });
  }

  function buildWaterBump() {
    var c = makeCanvas(256, 256), x = c.getContext('2d'), rand = rng(707);
    x.fillStyle = '#808080';
    x.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 95; i++) {
      var cx = rand() * 256, cy = rand() * 256, rx = 14 + rand() * 34, ry = 4 + rand() * 10;
      var g = x.createRadialGradient(cx, cy, 1, cx, cy, rx);
      var col = rand() > 0.5 ? '255,255,255' : '0,0,0';
      g.addColorStop(0, 'rgba(' + col + ',0.24)');
      g.addColorStop(1, 'rgba(' + col + ',0)');
      x.save();
      x.translate(cx, cy);
      x.scale(1, ry / rx);
      x.fillStyle = g;
      x.beginPath(); x.arc(0, 0, rx, 0, Math.PI * 2); x.fill();
      x.restore();
    }
    return toTex(c, { linear: true });
  }

  function buildCaustics() {
    var c = makeCanvas(256, 256), x = c.getContext('2d'), rand = rng(808);
    x.clearRect(0, 0, 256, 256);
    x.strokeStyle = 'rgba(195,248,255,0.45)';
    for (var i = 0; i < 42; i++) {
      x.lineWidth = 1.5 + rand() * 2.5;
      x.beginPath();
      var cx = rand() * 256, cy = rand() * 256, r = 12 + rand() * 30;
      for (var a = 0; a <= Math.PI * 2.1; a += 0.45) {
        var rr = r + Math.sin(a * 3 + i) * 5;
        var px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr * 0.72;
        if (a === 0) x.moveTo(px, py); else x.lineTo(px, py);
      }
      x.stroke();
    }
    return toTex(c, {});
  }

  function buildRock() {
    var c = makeCanvas(256, 256), x = c.getContext('2d'), rand = rng(909);
    x.fillStyle = '#6e726d';
    x.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 160; i++) {
      var cx = rand() * 256, cy = rand() * 256, cr = 8 + rand() * 26;
      var pick = rand();
      x.fillStyle = pick > 0.78 ? 'rgba(72,102,68,0.28)' : pick > 0.4 ? 'rgba(42,46,44,0.22)' : 'rgba(182,184,174,0.18)';
      x.beginPath(); x.arc(cx, cy, cr, 0, Math.PI * 2); x.fill();
    }
    for (var s = 0; s < 1600; s++) {
      x.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.12)';
      x.fillRect(rand() * 256, rand() * 256, 2, 2);
    }
    return toTex(c, {});
  }

  function buildPalmFrond() {
    var c = makeCanvas(256, 128), x = c.getContext('2d');
    x.clearRect(0, 0, 256, 128);
    // central rib
    x.strokeStyle = '#6c8d3f';
    x.lineWidth = 5;
    x.beginPath(); x.moveTo(4, 64); x.quadraticCurveTo(130, 56, 250, 64); x.stroke();
    // individual leaflets radiating cleanly
    for (var i = 0; i < 22; i++) {
      var t = i / 21;
      var bx = 18 + t * 224;
      var by = 64 - Math.sin(t * Math.PI) * 4;
      var len = Math.sin(Math.pow(t, 0.75) * Math.PI) * 52 + 8;
      var col = i % 2 === 0 ? '#3f7c3c' : '#4d8e46';
      x.fillStyle = col;
      // upper leaflet
      x.beginPath();
      x.moveTo(bx, by);
      x.quadraticCurveTo(bx + 12, by - len * 0.55, bx + 20, by - len);
      x.quadraticCurveTo(bx + 6, by - len * 0.45, bx + 6, by);
      x.fill();
      // lower leaflet
      x.beginPath();
      x.moveTo(bx, by);
      x.quadraticCurveTo(bx + 12, by + len * 0.55, bx + 20, by + len);
      x.quadraticCurveTo(bx + 6, by + len * 0.45, bx + 6, by);
      x.fill();
    }
    return toTex(c, { repeat: false });
  }

  function buildGlowSprite() {
    var c = makeCanvas(128, 128), x = c.getContext('2d');
    var g = x.createRadialGradient(64, 64, 2, 64, 64, 62);
    g.addColorStop(0, 'rgba(255,252,240,1)');
    g.addColorStop(0.28, 'rgba(255,244,218,0.55)');
    g.addColorStop(0.65, 'rgba(220,242,245,0.14)');
    g.addColorStop(1, 'rgba(220,242,245,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    return toTex(c, { repeat: false });
  }

  function buildCloudSprite() {
    var c = makeCanvas(512, 256), x = c.getContext('2d'), rand = rng(1212);
    x.clearRect(0, 0, 512, 256);
    var puffs = [
      [140, 145, 95], [220, 120, 115], [310, 130, 105], [380, 152, 82], [260, 150, 95]
    ];
    for (var i = 0; i < puffs.length; i++) {
      var p = puffs[i];
      var g = x.createRadialGradient(p[0], p[1] - 12, 8, p[0], p[1], p[2]);
      g.addColorStop(0, 'rgba(255,246,232,0.75)');
      g.addColorStop(0.55, 'rgba(218,230,235,0.34)');
      g.addColorStop(1, 'rgba(180,205,215,0)');
      x.fillStyle = g;
      x.beginPath(); x.arc(p[0], p[1], p[2], 0, Math.PI * 2); x.fill();
    }
    return toTex(c, { repeat: false });
  }

  /* ---------------- Diegetic Art & Signage Textures ---------------- */

  function skyBackdrop(theme) {
    var key = 'sky_' + theme;
    if (cache[key]) return cache[key];
    var c = makeCanvas(1024, 512), x = c.getContext('2d'), rand = rng(theme.length * 91 + 7);
    var g = x.createLinearGradient(0, 0, 0, 512);
    if (theme === 'beach') {
      g.addColorStop(0, '#2a526a');
      g.addColorStop(0.36, '#58899f');
      g.addColorStop(0.66, '#a9c2be');
      g.addColorStop(0.84, '#e2be94');
      g.addColorStop(1, '#c89e78');
    } else if (theme === 'pool') {
      g.addColorStop(0, '#36657d');
      g.addColorStop(0.45, '#72a3b0');
      g.addColorStop(0.78, '#c5d6cc');
      g.addColorStop(1, '#e0cfb2');
    } else if (theme === 'boathouse') {
      g.addColorStop(0, '#203c4e');
      g.addColorStop(0.42, '#487082');
      g.addColorStop(0.76, '#8faeb3');
      g.addColorStop(1, '#c9b498');
    } else { // harbor — golden-hour post-storm twilight break
      g.addColorStop(0, '#1d364a');
      g.addColorStop(0.34, '#3d687d');
      g.addColorStop(0.65, '#86a6ad');
      g.addColorStop(0.84, '#dfad7b');
      g.addColorStop(1, '#c48a62');
    }
    x.fillStyle = g;
    x.fillRect(0, 0, 1024, 512);

    // breaking sun halo near horizon
    var sx = theme === 'harbor' ? 512 : theme === 'beach' ? 660 : 400;
    var sy = theme === 'harbor' ? 375 : 350;
    var sg = x.createRadialGradient(sx, sy, 8, sx, sy, 230);
    sg.addColorStop(0, 'rgba(255,244,212,0.88)');
    sg.addColorStop(0.22, 'rgba(255,212,152,0.45)');
    sg.addColorStop(0.55, 'rgba(235,176,120,0.14)');
    sg.addColorStop(1, 'rgba(235,176,120,0)');
    x.fillStyle = sg;
    x.fillRect(0, 0, 1024, 512);

    // painterly storm-clearing clouds
    for (var i = 0; i < 24; i++) {
      var cx = rand() * 1024, cy = 70 + rand() * 240, rx = 70 + rand() * 160, ry = 18 + rand() * 34;
      var cg = x.createRadialGradient(cx, cy - ry * 0.2, 6, cx, cy, rx);
      var warm = cy > 210;
      cg.addColorStop(0, warm ? 'rgba(252,226,192,0.44)' : 'rgba(225,238,242,0.34)');
      cg.addColorStop(0.6, warm ? 'rgba(182,168,162,0.18)' : 'rgba(122,152,166,0.15)');
      cg.addColorStop(1, 'rgba(0,0,0,0)');
      x.save();
      x.translate(cx, cy);
      x.scale(1, ry / rx);
      x.fillStyle = cg;
      x.beginPath(); x.arc(0, 0, rx, 0, Math.PI * 2); x.fill();
      x.restore();
    }

    // distant misty islands / headland silhouettes on horizon
    x.fillStyle = theme === 'harbor' ? 'rgba(38,58,70,0.52)' : 'rgba(52,80,92,0.42)';
    x.beginPath();
    x.moveTo(0, 445);
    x.quadraticCurveTo(130, 392, 270, 435);
    x.quadraticCurveTo(420, 448, 590, 432);
    x.quadraticCurveTo(790, 385, 930, 428);
    x.lineTo(1024, 438);
    x.lineTo(1024, 512);
    x.lineTo(0, 512);
    x.closePath();
    x.fill();

    // horizon atmospheric haze band
    var hz = x.createLinearGradient(0, 385, 0, 512);
    hz.addColorStop(0, 'rgba(220,218,205,0)');
    hz.addColorStop(0.55, 'rgba(220,218,205,0.22)');
    hz.addColorStop(1, 'rgba(92,136,150,0.35)');
    x.fillStyle = hz;
    x.fillRect(0, 385, 1024, 127);

    cache[key] = toTex(c, { repeat: false });
    return cache[key];
  }

  function beachSign() {
    if (cache.beachSign) return cache.beachSign;
    var c = makeCanvas(512, 256), x = c.getContext('2d'), rand = rng(515);
    var g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#27464b');
    g.addColorStop(1, '#1d3438');
    x.fillStyle = g;
    x.fillRect(0, 0, 512, 256);
    // weathered wood plank lines
    x.strokeStyle = 'rgba(0,0,0,0.26)'; x.lineWidth = 2;
    for (var y = 42; y < 256; y += 42) { x.beginPath(); x.moveTo(0, y); x.lineTo(512, y); x.stroke(); }
    // brass Art-Deco border
    x.strokeStyle = '#d4b476'; x.lineWidth = 6;
    x.strokeRect(14, 14, 484, 228);
    x.strokeStyle = 'rgba(212,180,118,0.45)'; x.lineWidth = 2;
    x.strokeRect(24, 24, 464, 208);
    // wave crest icon
    x.strokeStyle = '#8ad6cf'; x.lineWidth = 4;
    x.beginPath();
    x.moveTo(190, 62); x.quadraticCurveTo(220, 42, 256, 60); x.quadraticCurveTo(292, 78, 322, 58);
    x.stroke();
    // typography
    x.fillStyle = '#f2e8d2';
    x.font = '700 50px Georgia, "Times New Roman", serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('AFTERTIDE', 256, 124);
    x.fillStyle = '#d4b476';
    x.font = '600 22px system-ui, sans-serif';
    x.fillText('SEASIDE RESORT · EST. 1978', 256, 174);
    x.fillStyle = 'rgba(170,214,212,0.85)';
    x.font = '500 17px system-ui, sans-serif';
    x.fillText('◀ BEACH   ·   LOBBY   ·   HARBOR ▶', 256, 212);
    // salt spray weathering
    for (var i = 0; i < 60; i++) {
      x.fillStyle = 'rgba(225,220,205,0.08)';
      x.beginPath(); x.arc(rand() * 512, rand() * 256, 4 + rand() * 14, 0, Math.PI * 2); x.fill();
    }
    cache.beachSign = toTex(c, { repeat: false });
    return cache.beachSign;
  }

  function lobbyPainting() {
    if (cache.lobbyPainting) return cache.lobbyPainting;
    var c = makeCanvas(512, 384), x = c.getContext('2d'), rand = rng(616);
    // dramatic sunset over stormy ocean
    var sky = x.createLinearGradient(0, 0, 0, 220);
    sky.addColorStop(0, '#1e3a4d');
    sky.addColorStop(0.55, '#4b7384');
    sky.addColorStop(0.85, '#cf996b');
    sky.addColorStop(1, '#e8c18b');
    x.fillStyle = sky; x.fillRect(0, 0, 512, 225);
    // glowing sun disc
    var sg = x.createRadialGradient(340, 175, 4, 340, 175, 85);
    sg.addColorStop(0, 'rgba(255,244,210,0.95)');
    sg.addColorStop(0.3, 'rgba(250,192,126,0.55)');
    sg.addColorStop(1, 'rgba(250,192,126,0)');
    x.fillStyle = sg; x.fillRect(220, 70, 240, 200);
    // sea
    var sea = x.createLinearGradient(0, 220, 0, 384);
    sea.addColorStop(0, '#2a5a6e');
    sea.addColorStop(0.5, '#1d4456');
    sea.addColorStop(1, '#122c38');
    x.fillStyle = sea; x.fillRect(0, 220, 512, 164);
    // sun reflection on waves
    for (var wy = 228; wy < 370; wy += 9) {
      var spread = (wy - 220) * 0.45 + 14;
      x.fillStyle = 'rgba(248,204,142,' + (0.42 - (wy - 220) / 420) + ')';
      x.fillRect(340 - spread + (rand() - 0.5) * 16, wy, spread * 1.9, 3.5);
    }
    // headland & lighthouse silhouette on left
    x.fillStyle = '#1b2830';
    x.beginPath();
    x.moveTo(0, 252); x.lineTo(148, 220); x.lineTo(195, 232); x.lineTo(0, 275); x.closePath();
    x.fill();
    x.fillStyle = '#d6d0c0';
    x.fillRect(102, 142, 18, 82);
    x.fillStyle = '#b44336';
    x.fillRect(101, 162, 20, 14);
    x.fillRect(101, 192, 20, 14);
    x.fillStyle = '#fff0b8';
    x.beginPath(); x.arc(111, 138, 7, 0, Math.PI * 2); x.fill();
    // soft lighthouse beam
    var bg = x.createLinearGradient(115, 138, 320, 108);
    bg.addColorStop(0, 'rgba(255,244,196,0.38)');
    bg.addColorStop(1, 'rgba(255,244,196,0)');
    x.fillStyle = bg;
    x.beginPath(); x.moveTo(115, 134); x.lineTo(320, 92); x.lineTo(320, 146); x.lineTo(115, 142); x.closePath(); x.fill();
    // painterly brush grain + aged varnish vignette
    for (var b = 0; b < 300; b++) {
      x.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';
      x.fillRect(rand() * 512, rand() * 384, 14 + rand() * 24, 2);
    }
    var vg = x.createRadialGradient(256, 192, 120, 256, 192, 310);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(28,18,10,0.48)');
    x.fillStyle = vg; x.fillRect(0, 0, 512, 384);
    cache.lobbyPainting = toTex(c, { repeat: false });
    return cache.lobbyPainting;
  }

  function lobbyClock() {
    if (cache.lobbyClock) return cache.lobbyClock;
    var c = makeCanvas(512, 512), x = c.getContext('2d');
    var cx = 256, cy = 256, r = 240;
    // aged cream dial
    var dg = x.createRadialGradient(cx, cy, 20, cx, cy, r);
    dg.addColorStop(0, '#f5ebd1');
    dg.addColorStop(0.78, '#e3d3ad');
    dg.addColorStop(1, '#baa47a');
    x.fillStyle = dg;
    x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
    // double brass ring
    x.strokeStyle = '#5e4628'; x.lineWidth = 8;
    x.beginPath(); x.arc(cx, cy, r - 10, 0, Math.PI * 2); x.stroke();
    x.lineWidth = 2;
    x.beginPath(); x.arc(cx, cy, r - 24, 0, Math.PI * 2); x.stroke();
    // minute ticks & numerals
    var nums = ['12', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'];
    for (var i = 0; i < 60; i++) {
      var a = (i / 60) * Math.PI * 2 - Math.PI / 2;
      var maj = i % 5 === 0;
      x.strokeStyle = '#33291e';
      x.lineWidth = maj ? 5 : 2;
      x.beginPath();
      x.moveTo(cx + Math.cos(a) * (r - (maj ? 42 : 34)), cy + Math.sin(a) * (r - (maj ? 42 : 34)));
      x.lineTo(cx + Math.cos(a) * (r - 24), cy + Math.sin(a) * (r - 24));
      x.stroke();
    }
    x.fillStyle = '#2a2219';
    x.font = '700 34px Georgia, serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    for (var h = 0; h < 12; h++) {
      var ha = (h / 12) * Math.PI * 2 - Math.PI / 2;
      x.fillText(nums[h], cx + Math.cos(ha) * (r - 72), cy + Math.sin(ha) * (r - 72));
    }
    x.fillStyle = 'rgba(65,52,36,0.72)';
    x.font = '600 18px Georgia, serif';
    x.fillText('AFTERTIDE', cx, cy - 58);
    // hands stopped at 8:15!
    // hour hand = (8 + 15/60)/12 = 8.25/12
    var hrA = (8.25 / 12) * Math.PI * 2 - Math.PI / 2;
    var minA = (15 / 60) * Math.PI * 2 - Math.PI / 2;
    x.lineCap = 'round';
    x.strokeStyle = '#1e1a16'; x.lineWidth = 14;
    x.beginPath(); x.moveTo(cx - Math.cos(hrA) * 26, cy - Math.sin(hrA) * 26);
    x.lineTo(cx + Math.cos(hrA) * 124, cy + Math.sin(hrA) * 124); x.stroke();
    x.lineWidth = 9;
    x.beginPath(); x.moveTo(cx - Math.cos(minA) * 32, cy - Math.sin(minA) * 32);
    x.lineTo(cx + Math.cos(minA) * 178, cy + Math.sin(minA) * 178); x.stroke();
    // brass center cap
    x.fillStyle = '#b48a46';
    x.beginPath(); x.arc(cx, cy, 14, 0, Math.PI * 2); x.fill();
    // cracked glass hairline
    x.strokeStyle = 'rgba(255,255,255,0.45)'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(cx + 80, cy - 160); x.lineTo(cx + 22, cy - 30); x.lineTo(cx + 68, cy + 40); x.stroke();
    cache.lobbyClock = toTex(c, { repeat: false });
    return cache.lobbyClock;
  }

  function noticeBoard() {
    if (cache.noticeBoard) return cache.noticeBoard;
    var c = makeCanvas(512, 320), x = c.getContext('2d'), rand = rng(717);
    x.fillStyle = '#8b6844'; x.fillRect(0, 0, 512, 320);
    for (var i = 0; i < 3000; i++) {
      x.fillStyle = rand() > 0.5 ? 'rgba(60,40,20,0.2)' : 'rgba(210,175,130,0.16)';
      x.fillRect(rand() * 512, rand() * 320, 2, 2);
    }
    // resort map pinned on left
    x.save(); x.translate(34, 30); x.rotate(-0.02);
    x.fillStyle = '#eee4cb'; x.fillRect(0, 0, 250, 252);
    x.strokeStyle = '#4e6f78'; x.lineWidth = 2;
    x.strokeRect(12, 12, 226, 228);
    x.fillStyle = '#2d4b54'; x.font = 'bold 16px sans-serif';
    x.fillText('RESORT MAP', 68, 36);
    // mini blueprint boxes
    x.strokeStyle = '#5c7c85'; x.lineWidth = 2;
    var boxes = [[28,55,70,40,'BEACH'],[120,55,98,42,'LOBBY'],[28,118,84,42,'ROOM 2F'],[130,118,88,42,'DINING'],[28,178,76,42,'POOL'],[122,178,96,42,'HARBOR']];
    x.font = 'bold 11px sans-serif';
    for (var b = 0; b < boxes.length; b++) {
      var bx = boxes[b];
      x.fillStyle = 'rgba(110,165,175,0.22)'; x.fillRect(bx[0], bx[1], bx[2], bx[3]);
      x.strokeRect(bx[0], bx[1], bx[2], bx[3]);
      x.fillStyle = '#26383e'; x.fillText(bx[4], bx[0] + 8, bx[1] + 24);
    }
    x.restore();
    // storm evacuation notice on right
    x.save(); x.translate(314, 42); x.rotate(0.03);
    x.fillStyle = '#f2e8cf'; x.fillRect(0, 0, 166, 138);
    x.fillStyle = '#b43e32'; x.fillRect(0, 0, 166, 28);
    x.fillStyle = '#fff5e6'; x.font = 'bold 14px sans-serif'; x.fillText('STORM NOTICE', 24, 19);
    x.fillStyle = '#3a342c';
    for (var l = 0; l < 6; l++) x.fillRect(14, 44 + l * 14, 100 + (l % 3) * 18, 4);
    x.restore();
    // small yellow sticky note
    x.save(); x.translate(328, 200); x.rotate(-0.05);
    x.fillStyle = '#e7cf78'; x.fillRect(0, 0, 136, 88);
    x.fillStyle = '#4a3d24';
    for (var l2 = 0; l2 < 4; l2++) x.fillRect(14, 22 + l2 * 15, 86 + (l2 % 2) * 20, 3.5);
    x.restore();
    // red pushpins
    var pins = [[155, 36], [398, 48], [392, 204]];
    for (var p = 0; p < pins.length; p++) {
      x.fillStyle = '#c9382e';
      x.beginPath(); x.arc(pins[p][0], pins[p][1], 8, 0, Math.PI * 2); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.45)';
      x.beginPath(); x.arc(pins[p][0] - 2, pins[p][1] - 2, 2.5, 0, Math.PI * 2); x.fill();
    }
    cache.noticeBoard = toTex(c, { repeat: false });
    return cache.noticeBoard;
  }

  function guestbook() {
    if (cache.guestbook) return cache.guestbook;
    var c = makeCanvas(256, 192), x = c.getContext('2d');
    x.fillStyle = '#5a3522'; x.fillRect(0, 0, 256, 192);
    x.fillStyle = '#f2e8ce';
    x.fillRect(10, 10, 114, 172);
    x.fillRect(132, 10, 114, 172);
    x.fillStyle = 'rgba(0,0,0,0.18)'; x.fillRect(122, 10, 12, 172);
    x.strokeStyle = 'rgba(130,155,170,0.45)'; x.lineWidth = 1;
    for (var y = 28; y < 174; y += 16) {
      x.beginPath(); x.moveTo(16, y); x.lineTo(118, y); x.moveTo(138, y); x.lineTo(240, y); x.stroke();
    }
    x.strokeStyle = 'rgba(55,44,34,0.6)'; x.lineWidth = 1.6;
    for (var r = 0; r < 6; r++) {
      x.beginPath(); x.moveTo(20, 40 + r * 20); x.lineTo(95 + (r % 2) * 16, 40 + r * 20); x.stroke();
    }
    x.fillStyle = '#6c2420'; x.font = 'italic bold 22px Georgia, serif';
    x.fillText('8:15', 160, 122);
    x.strokeStyle = '#6c2420'; x.lineWidth = 2;
    x.beginPath(); x.ellipse(184, 116, 36, 18, -0.08, 0, Math.PI * 2); x.stroke();
    cache.guestbook = toTex(c, { repeat: false });
    return cache.guestbook;
  }

  function mirrorGlass(wiped) {
    var key = wiped ? 'mirrorWiped' : 'mirrorFog';
    if (cache[key]) return cache[key];
    var c = makeCanvas(256, 384), x = c.getContext('2d'), rand = rng(919);
    // silvered coastal reflection gradient
    var g = x.createLinearGradient(0, 0, 256, 384);
    g.addColorStop(0, '#a6bcc0');
    g.addColorStop(0.45, '#7e979e');
    g.addColorStop(0.8, '#95acb0');
    g.addColorStop(1, '#6c848c');
    x.fillStyle = g; x.fillRect(0, 0, 256, 384);
    // diagonal specular sheen
    x.fillStyle = 'rgba(255,255,255,0.18)';
    x.beginPath(); x.moveTo(20, 0); x.lineTo(96, 0); x.lineTo(0, 180); x.lineTo(0, 96); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(180, 0); x.lineTo(230, 0); x.lineTo(35, 384); x.lineTo(0, 384); x.closePath(); x.fill();
    // condensation mist
    for (var i = 0; i < 65; i++) {
      var cx = rand() * 256, cy = rand() * 384, cr = 18 + rand() * 48;
      var mg = x.createRadialGradient(cx, cy, 2, cx, cy, cr);
      mg.addColorStop(0, 'rgba(232,240,242,' + (wiped ? 0.14 : 0.28) + ')');
      mg.addColorStop(1, 'rgba(232,240,242,0)');
      x.fillStyle = mg; x.beginPath(); x.arc(cx, cy, cr, 0, Math.PI * 2); x.fill();
    }
    if (wiped) {
      // cleared diagonal sweep + finger-written 815
      var cg = x.createRadialGradient(128, 210, 10, 128, 210, 105);
      cg.addColorStop(0, 'rgba(56,78,86,0.52)');
      cg.addColorStop(1, 'rgba(56,78,86,0)');
      x.fillStyle = cg; x.fillRect(0, 90, 256, 230);
      x.fillStyle = 'rgba(244,252,255,0.92)';
      x.shadowColor = 'rgba(120,210,220,0.65)';
      x.shadowBlur = 10;
      x.font = 'italic 700 66px Georgia, serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('815', 128, 214);
      x.shadowBlur = 0;
    }
    cache[key] = toTex(c, { repeat: false });
    return cache[key];
  }

  function barSunsetArch() {
    if (cache.barSunsetArch) return cache.barSunsetArch;
    var c = makeCanvas(512, 256), x = c.getContext('2d');
    x.fillStyle = '#2d2119'; x.fillRect(0, 0, 512, 256);
    // subtle sunset emblem arch (red -> gold -> blue hint)
    var cols = ['rgba(205,74,62,0.34)', 'rgba(222,174,72,0.32)', 'rgba(66,134,192,0.34)'];
    for (var i = 0; i < 3; i++) {
      x.fillStyle = cols[i];
      x.beginPath();
      x.arc(256, 236, 210 - i * 48, Math.PI, 0);
      x.fill();
    }
    x.strokeStyle = 'rgba(214,176,106,0.45)'; x.lineWidth = 3;
    x.strokeRect(10, 10, 492, 236);
    cache.barSunsetArch = toTex(c, { repeat: false });
    return cache.barSunsetArch;
  }

  function jukeboxFace(lit) {
    var key = lit ? 'jukeLit' : 'jukeOff';
    if (cache[key]) return cache[key];
    var c = makeCanvas(256, 384), x = c.getContext('2d');
    x.fillStyle = '#3c2418'; x.fillRect(0, 0, 256, 384);
    // neon arch tube
    x.strokeStyle = lit ? '#70e2f0' : '#4a5a60';
    x.lineWidth = 14;
    x.beginPath(); x.arc(128, 134, 96, Math.PI, 0); x.lineTo(224, 344); x.moveTo(32, 134); x.lineTo(32, 344); x.stroke();
    x.strokeStyle = lit ? '#f0b860' : '#5e4c36';
    x.lineWidth = 6;
    x.beginPath(); x.arc(128, 134, 80, Math.PI, 0); x.stroke();
    // record window
    x.fillStyle = lit ? '#2b3e48' : '#181e22';
    x.fillRect(56, 76, 144, 92);
    x.fillStyle = '#141414';
    x.beginPath(); x.arc(128, 122, 34, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#c84b3c';
    x.beginPath(); x.arc(128, 122, 11, 0, Math.PI * 2); x.fill();
    // song selection strips
    x.fillStyle = lit ? '#f6e7c4' : '#787266';
    x.fillRect(54, 184, 148, 54);
    x.fillStyle = '#383028';
    for (var i = 0; i < 4; i++) {
      x.fillRect(62, 193 + i * 11, 56, 4);
      x.fillRect(136, 193 + i * 11, 56, 4);
    }
    // lower speaker grille
    x.fillStyle = lit ? '#c4964c' : '#5e4f3c';
    for (var s = 0; s < 7; s++) x.fillRect(60 + s * 20, 256, 8, 96);
    cache[key] = toTex(c, { repeat: false });
    return cache[key];
  }

  function harborSign() {
    if (cache.harborSign) return cache.harborSign;
    var c = makeCanvas(512, 128), x = c.getContext('2d');
    x.fillStyle = '#24353d'; x.fillRect(0, 0, 512, 128);
    // hazard stripe left & right ends
    x.save();
    x.fillStyle = '#c89b3c';
    for (var i = -4; i < 6; i++) {
      x.beginPath(); x.moveTo(i * 22, 0); x.lineTo(i * 22 + 12, 0); x.lineTo(i * 22 - 18, 128); x.lineTo(i * 22 - 30, 128); x.fill();
      x.beginPath(); x.moveTo(452 + i * 22, 0); x.lineTo(464 + i * 22, 0); x.lineTo(434 + i * 22, 128); x.lineTo(422 + i * 22, 128); x.fill();
    }
    x.restore();
    x.fillStyle = '#24353d'; x.fillRect(56, 8, 400, 112);
    x.strokeStyle = '#9db4ba'; x.lineWidth = 4; x.strokeRect(58, 10, 396, 108);
    x.fillStyle = '#e7ece8';
    x.font = '700 42px system-ui, sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('HARBOR GATE', 256, 54);
    x.fillStyle = '#d4a652';
    x.font = '700 18px system-ui, sans-serif';
    x.fillText('PIER 01 · AUTHORIZED VESSELS ONLY', 256, 94);
    cache.harborSign = toTex(c, { repeat: false });
    return cache.harborSign;
  }

  function hazardStripe() {
    if (cache.hazardStripe) return cache.hazardStripe;
    var c = makeCanvas(256, 256), x = c.getContext('2d');
    x.fillStyle = '#2c3234'; x.fillRect(0, 0, 256, 256);
    x.fillStyle = '#c69838';
    for (var i = -8; i < 12; i++) {
      x.beginPath();
      x.moveTo(i * 44, 0); x.lineTo(i * 44 + 22, 0);
      x.lineTo(i * 44 - 234, 256); x.lineTo(i * 44 - 256, 256);
      x.fill();
    }
    cache.hazardStripe = toTex(c, {});
    return cache.hazardStripe;
  }

  function exitPlaque(text) {
    var key = 'exit_' + text;
    if (cache[key]) return cache[key];
    var c = makeCanvas(512, 144), x = c.getContext('2d');
    // rounded brass-rimmed frosted pill
    var r = 28;
    x.clearRect(0, 0, 512, 144);
    x.fillStyle = 'rgba(14, 28, 34, 0.90)';
    x.beginPath();
    x.moveTo(r, 8); x.lineTo(512 - r, 8); x.quadraticCurveTo(504, 8, 504, r);
    x.lineTo(504, 144 - r); x.quadraticCurveTo(504, 136, 512 - r, 136);
    x.lineTo(r, 136); x.quadraticCurveTo(8, 136, 8, 144 - r);
    x.lineTo(8, r); x.quadraticCurveTo(8, 8, r, 8);
    x.closePath(); x.fill();
    x.strokeStyle = '#d5b270'; x.lineWidth = 5; x.stroke();
    x.strokeStyle = 'rgba(130, 212, 206, 0.55)'; x.lineWidth = 2;
    x.strokeRect(20, 20, 472, 104);
    // chevron & label
    x.fillStyle = '#7fd6cd';
    x.font = '700 32px system-ui, sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('▸  ' + text + '  ◂', 256, 74);
    cache[key] = toTex(c, { repeat: false });
    return cache[key];
  }

  function windowSeascape() {
    if (cache.windowSeascape) return cache.windowSeascape;
    var c = makeCanvas(512, 288), x = c.getContext('2d');
    var sky = x.createLinearGradient(0, 0, 0, 170);
    sky.addColorStop(0, '#366076');
    sky.addColorStop(0.65, '#8bb0b8');
    sky.addColorStop(1, '#dfc099');
    x.fillStyle = sky; x.fillRect(0, 0, 512, 175);
    var sea = x.createLinearGradient(0, 170, 0, 288);
    sea.addColorStop(0, '#36758c');
    sea.addColorStop(1, '#1e4a5e');
    x.fillStyle = sea; x.fillRect(0, 170, 512, 118);
    // boathouse silhouette across the cove (story clue!)
    x.fillStyle = '#334852';
    x.fillRect(305, 134, 118, 48);
    x.beginPath(); x.moveTo(295, 136); x.lineTo(364, 104); x.lineTo(432, 136); x.closePath(); x.fill();
    // small hanging boat silhouette visible in boathouse arch
    x.fillStyle = '#182b34'; x.fillRect(334, 150, 58, 32);
    x.fillStyle = '#a85a40'; x.fillRect(344, 156, 38, 10);
    // distant shimmer lines
    x.fillStyle = 'rgba(255,234,198,0.34)';
    for (var y = 182; y < 275; y += 14) {
      x.fillRect(90 + (y % 5) * 26, y, 70 + (y % 3) * 30, 3);
    }
    cache.windowSeascape = toTex(c, { repeat: false });
    return cache.windowSeascape;
  }

  window.TexLib = {
    sand: function (rx, ry) { return withRepeat('sand', function () { return buildSand(false); }, rx, ry); },
    sandBump: function (rx, ry) { return withRepeat('sandB', function () { return buildSand(true); }, rx, ry, true); },
    wood: function (rx, ry) { return withRepeat('wood', function () { return buildWood(201, '#85603e', '#4b311d', '#a98258', 6, false); }, rx, ry); },
    woodBump: function (rx, ry) { return withRepeat('woodB', function () { return buildWood(201, '#808080', '#404040', '#b0b0b0', 6, true); }, rx, ry, true); },
    woodDark: function (rx, ry) { return withRepeat('woodD', function () { return buildWood(202, '#5a3e28', '#2e1d11', '#7d5b3e', 5, false); }, rx, ry); },
    driftwood: function (rx, ry) { return withRepeat('drift', function () { return buildWood(203, '#97856d', '#5c4e3d', '#bbb09a', 4, false); }, rx, ry); },
    plaster: function (rx, ry) { return withRepeat('plaster', function () { return buildPlaster(301, '#b4aa94', 'rgba(84,78,62,0.12)', null, false); }, rx, ry); },
    plasterBump: function (rx, ry) { return withRepeat('plasterB', function () { return buildPlaster(301, '#808080', '', null, true); }, rx, ry, true); },
    wallpaper: function (rx, ry) { return withRepeat('wallp', function () { return buildPlaster(302, '#a79e88', 'rgba(72,78,66,0.14)', '#5c7a78', false); }, rx, ry); },
    marble: function (rx, ry) { return withRepeat('marble', function () { return buildMarble(false); }, rx, ry); },
    marbleBump: function (rx, ry) { return withRepeat('marbleB', function () { return buildMarble(true); }, rx, ry, true); },
    poolTile: function (rx, ry) { return withRepeat('poolT', function () { return buildPoolTile(false); }, rx, ry); },
    poolTileBump: function (rx, ry) { return withRepeat('poolTB', function () { return buildPoolTile(true); }, rx, ry, true); },
    concrete: function (rx, ry) { return withRepeat('conc', function () { return buildConcrete(501, '#7a807a', false); }, rx, ry); },
    concreteBump: function (rx, ry) { return withRepeat('concB', function () { return buildConcrete(501, '#808080', true); }, rx, ry, true); },
    metal: function (rx, ry) { return withRepeat('metal', function () { return buildMetal(601, '#68747a', false, false); }, rx, ry); },
    rustMetal: function (rx, ry) { return withRepeat('rustM', function () { return buildMetal(602, '#626d70', true, false); }, rx, ry); },
    metalBump: function (rx, ry) { return withRepeat('metalB', function () { return buildMetal(601, '#808080', false, true); }, rx, ry, true); },
    waterBump: function (rx, ry) { return withRepeat('watB', buildWaterBump, rx, ry, true); },
    caustics: function (rx, ry) { return withRepeat('caust', buildCaustics, rx, ry); },
    rock: function (rx, ry) { return withRepeat('rock', buildRock, rx, ry); },
    palmFrond: function () { return cache.palmF || (cache.palmF = buildPalmFrond()); },
    glowSprite: function () { return cache.glowS || (cache.glowS = buildGlowSprite()); },
    cloudSprite: function () { return cache.cloudS || (cache.cloudS = buildCloudSprite()); },
    skyBackdrop: skyBackdrop,
    beachSign: beachSign,
    lobbyPainting: lobbyPainting,
    lobbyClock: lobbyClock,
    noticeBoard: noticeBoard,
    guestbook: guestbook,
    mirrorGlass: mirrorGlass,
    barSunsetArch: barSunsetArch,
    jukeboxFace: jukeboxFace,
    harborSign: harborSign,
    hazardStripe: hazardStripe,
    exitPlaque: exitPlaque,
    windowSeascape: windowSeascape
  };
})();
