/* AFTERTIDE — Cinematic Three.js 3D diorama renderer for 8 coastal resort locations */
(function () {
  'use strict';

  var G = { ready: false, onInteract: function () {}, onHover: function () {}, onClickFX: function () {} };
  var renderer, scene, camera, clockObj, world, skyGroup;
  var H = {}, O = {}, clickables = [];
  var ambient, hemi, sun, fillLight;
  var lamps = [], waves = [], fronds = [], clouds = [], dustSystems = [], animatedWater = [], bobbers = [], spinners = [];
  var canvasEl, curLoc = 'beach';
  var hovered = null;
  var t = 0;

  // Smooth animation state targets
  var anim = {
    palmShake: 0,
    cocoY: 3.1, cocoTargetY: 3.1,
    hutDoor: 0, hutDoorTarget: 0,
    drawerZ: 0, drawerZTarget: 0,
    picRot: 0, picRotTarget: 0,
    safeDoor: 0, safeDoorTarget: 0,
    suitcaseLid: 0, suitcaseLidTarget: 0,
    shelfX: 0, shelfXTarget: 0,
    valveRot: 0, valveRotTarget: 0,
    poolY: 0.04, poolYTarget: 0.04,
    poolOpacity: 0.84, poolOpacityTarget: 0.84,
    poolDoor: 0, poolDoorTarget: 0,
    grateRot: 0, grateRotTarget: 0,
    winchRot: 0, winchRotTarget: 0,
    boatY: 2.05, boatYTarget: 2.05,
    boatZ: -3.2, boatZTarget: -3.2,
    lockerDoor: 0, lockerDoorTarget: 0,
    gateOffset: 0, gateOffsetTarget: 0
  };

  // Camera rig & drag look-around
  var camBasePos = new THREE.Vector3(0, 2.55, 8.8);
  var camBaseLook = new THREE.Vector3(0, 1.65, -3.0);
  var camYaw = 0, camPitch = 0;
  var targetYaw = 0, targetPitch = 0;
  var mouseNdcX = 0, mouseNdcY = 0;
  var camEntry = 1; // 0 -> 1 glide-in on location enter

  /* ---------------- Material & Geometry Helpers ---------------- */
  function mat(color, o) {
    o = o || {};
    var cfg = {
      color: color,
      roughness: o.roughness === undefined ? 0.82 : o.roughness,
      metalness: o.metalness === undefined ? 0.06 : o.metalness,
      emissive: o.emissive !== undefined ? o.emissive : 0x000000,
      emissiveIntensity: o.emissiveIntensity === undefined ? 1 : o.emissiveIntensity,
      transparent: !!o.transparent,
      opacity: o.opacity === undefined ? 1 : o.opacity,
      side: o.side || THREE.FrontSide
    };
    if (o.map) cfg.map = o.map;
    if (o.bumpMap) { cfg.bumpMap = o.bumpMap; cfg.bumpScale = o.bumpScale !== undefined ? o.bumpScale : 0.04; }
    if (o.alphaTest) cfg.alphaTest = o.alphaTest;
    if (o.depthWrite !== undefined) cfg.depthWrite = o.depthWrite;
    return new THREE.MeshStandardMaterial(cfg);
  }

  function shadows(mesh, cast, receive) {
    mesh.castShadow = cast !== false;
    mesh.receiveShadow = receive !== false;
    return mesh;
  }

  function box(w, h, d, m, x, y, z) {
    var e = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    e.position.set(x || 0, y || 0, z || 0);
    return shadows(e, true, true);
  }

  function cyl(rt, rb, h, m, x, y, z, seg) {
    var e = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 18), m);
    e.position.set(x || 0, y || 0, z || 0);
    return shadows(e, true, true);
  }

  function sph(r, m, x, y, z, ws, hs) {
    var e = new THREE.Mesh(new THREE.SphereGeometry(r, ws || 18, hs || 14), m);
    e.position.set(x || 0, y || 0, z || 0);
    return shadows(e, true, true);
  }

  function plane(w, h, m, x, y, z, rotX, rotY) {
    var e = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    e.position.set(x || 0, y || 0, z || 0);
    if (rotX) e.rotation.x = rotX;
    if (rotY) e.rotation.y = rotY;
    e.receiveShadow = true;
    return e;
  }

  function add(mesh, parent) { (parent || world).add(mesh); return mesh; }
  function deco(mesh) { return add(mesh); }

  function P(id, nameKey, meshes) {
    var arr = Array.isArray(meshes) ? meshes : [meshes];
    H[id] = arr;
    O[id] = arr;
    for (var i = 0; i < arr.length; i++) {
      var m = arr[i];
      m.userData.hitId = id;
      m.userData.nameKey = nameKey;
      if (m.material && m.material.emissive) {
        m.userData.baseEmissive = m.material.emissive.clone();
        m.userData.baseEmissiveIntensity = m.material.emissiveIntensity;
      }
      clickables.push(m);
    }
  }

  function disposeObject(obj) {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      var mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (var i = 0; i < mats.length; i++) {
        // do not dispose cached textures from TexLib
        mats[i].dispose();
      }
    }
  }

  function clearWorld() {
    world.traverse(disposeObject);
    for (var i = world.children.length - 1; i >= 0; i--) world.remove(world.children[i]);
    H = {}; O = {}; clickables = [];
    waves = []; fronds = []; clouds = []; dustSystems = [];
    animatedWater = []; bobbers = []; spinners = []; lamps = [];
    hovered = null;
  }

  /* ---------------- Shared Atmospheric Builders ---------------- */

  function addOutdoorSky(theme, fogColor, fogNear, fogFar) {
    scene.background = new THREE.Color(fogColor);
    scene.fog = new THREE.Fog(fogColor, fogNear || 18, fogFar || 44);

    // Wide curved horizon backdrop so camera drag never exposes an edge
    var skyMat = new THREE.MeshBasicMaterial({
      map: TexLib.skyBackdrop(theme),
      side: THREE.BackSide,
      fog: false,
      depthWrite: false
    });
    var dome = new THREE.Mesh(new THREE.CylinderGeometry(36, 36, 22, 32, 1, true, Math.PI * 0.55, Math.PI * 0.9), skyMat);
    dome.position.set(0, 7.6, -4);
    dome.renderOrder = -10;
    deco(dome);

    // Soft drifting cloud planes
    var cloudTex = TexLib.cloudSprite();
    for (var i = 0; i < 6; i++) {
      var cm = new THREE.MeshBasicMaterial({
        map: cloudTex,
        transparent: true,
        opacity: 0.34 + (i % 3) * 0.1,
        depthWrite: false,
        fog: false
      });
      var cl = new THREE.Mesh(new THREE.PlaneGeometry(8 + (i % 3) * 3.5, 3.6 + (i % 2) * 1.2), cm);
      cl.position.set(-18 + i * 7.2, 7.8 + (i % 3) * 1.3, -24 - (i % 2) * 5);
      deco(cl);
      clouds.push({ mesh: cl, speed: 0.16 + (i % 3) * 0.08, minX: -24, maxX: 24 });
    }
  }

  function addOcean(zCenter, depth, yLevel, foamCount, foamZMin, foamZMax) {
    var geo = new THREE.PlaneGeometry(54, depth || 24, 34, 18);
    geo.rotateX(-Math.PI / 2);
    var pos = geo.attributes.position;
    var baseY = new Float32Array(pos.count);
    for (var i = 0; i < pos.count; i++) baseY[i] = pos.getY(i);

    var waterMat = mat(0x276e84, {
      roughness: 0.16,
      metalness: 0.32,
      bumpMap: TexLib.waterBump(8, 5),
      bumpScale: 0.08,
      transparent: true,
      opacity: 0.93
    });
    var sea = new THREE.Mesh(geo, waterMat);
    sea.position.set(0, yLevel || -0.08, zCenter || -15);
    sea.receiveShadow = true;
    deco(sea);
    animatedWater.push({ mesh: sea, geo: geo, baseY: baseY, mat: waterMat, amp: 0.11, speed: 1.25 });

    // Subtle sunlit shimmer path on water
    var glint = plane(5.5, depth * 0.72, new THREE.MeshBasicMaterial({
      map: TexLib.glowSprite(),
      color: 0xffd6a0,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    }), 3.5, (yLevel || -0.08) + 0.03, zCenter - 2, -Math.PI / 2);
    deco(glint);

    // Animated layered whitecap / shoreline foam ribbons
    var cnt = foamCount || 10;
    for (var f = 0; f < cnt; f++) {
      var fw = 2.6 + (f % 4) * 1.35;
      var fz = (foamZMin !== undefined ? foamZMin : -5.6) - ((f % 3) * ((foamZMax || 3.4) / 3));
      var fm = new THREE.MeshBasicMaterial({
        color: 0xe2f5f7,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      var foam = plane(fw, 0.14 + (f % 2) * 0.06, fm, -13 + f * (26 / cnt), (yLevel || -0.08) + 0.05, fz, -Math.PI / 2);
      deco(foam);
      waves.push({ mesh: foam, phase: f * 0.95, base: fz, amp: 0.42, baseOp: 0.46 });
    }
    return sea;
  }

  function addParticles(count, boxMin, boxMax, color, size, opacity, speedY, drift) {
    var geo = new THREE.BufferGeometry();
    var pos = new Float32Array(count * 3);
    var phases = new Float32Array(count);
    for (var i = 0; i < count; i++) {
      pos[i * 3] = boxMin[0] + Math.random() * (boxMax[0] - boxMin[0]);
      pos[i * 3 + 1] = boxMin[1] + Math.random() * (boxMax[1] - boxMin[1]);
      pos[i * 3 + 2] = boxMin[2] + Math.random() * (boxMax[2] - boxMin[2]);
      phases[i] = Math.random() * 6.283;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var pMat = new THREE.PointsMaterial({
      color: color || 0xfff0d0,
      map: TexLib.glowSprite(),
      size: size || 0.14,
      transparent: true,
      opacity: opacity || 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    var pts = new THREE.Points(geo, pMat);
    deco(pts);
    dustSystems.push({
      points: pts, geo: geo, phases: phases,
      min: boxMin, max: boxMax, speedY: speedY || 0.06, drift: drift || 0.12
    });
    return pts;
  }

  function addLightBeam(x, y, z, rotZ, rotX, radius, height, color, opacity) {
    var geo = new THREE.ConeGeometry(radius, height, 18, 1, true);
    var m = new THREE.MeshBasicMaterial({
      color: color || 0xffe4b8,
      transparent: true,
      opacity: opacity || 0.075,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    var beam = new THREE.Mesh(geo, m);
    beam.position.set(x, y, z);
    beam.rotation.z = rotZ || 0;
    beam.rotation.x = rotX || 0;
    deco(beam);
    return beam;
  }

  function addLampFixture(x, y, z, color, intensity, distance, style) {
    var pt = new THREE.PointLight(color || 0xffd599, intensity || 1.15, distance || 18, 1.5);
    pt.position.set(x, y - 0.18, z);
    deco(pt);

    // Cord / rod from ceiling
    deco(cyl(0.025, 0.025, Math.max(0.4, 6.2 - y), mat(0x3a3228, { metalness: 0.7, roughness: 0.4 }), x, y + (6.2 - y) * 0.5, z, 8));

    if (style === 'cage') {
      // Industrial caged bulkhead lamp
      deco(cyl(0.32, 0.46, 0.22, mat(0x384244, { metalness: 0.7, roughness: 0.45 }), x, y + 0.12, z, 14));
      var cage = new THREE.Mesh(new THREE.WireframeGeometry(new THREE.CylinderGeometry(0.18, 0.14, 0.34, 8)), new THREE.LineBasicMaterial({ color: 0x556060 }));
      cage.position.set(x, y - 0.14, z); deco(cage);
    } else {
      // Art-Deco coastal brass pendant shade
      deco(cyl(0.18, 0.62, 0.34, mat(0x4b4236, { metalness: 0.55, roughness: 0.45, side: THREE.DoubleSide }), x, y + 0.12, z, 18));
      deco(cyl(0.63, 0.63, 0.04, mat(0xcfa862, { metalness: 0.8, roughness: 0.3 }), x, y - 0.04, z, 18));
    }

    var bulbMat = mat(color || 0xffe4b0, { emissive: color || 0xffcc78, emissiveIntensity: 1.8, roughness: 0.2 });
    var bulb = sph(0.13, bulbMat, x, y - 0.12, z, 12, 10);
    bulb.castShadow = false;
    deco(bulb);

    var halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: TexLib.glowSprite(),
      color: color || 0xffd490,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    }));
    halo.position.set(x, y - 0.14, z);
    halo.scale.set(1.6, 1.6, 1);
    deco(halo);

    lamps.push({ light: pt, bulb: bulb, halo: halo, baseIntensity: intensity || 1.15, phase: Math.random() * 6.28, flicker: true });
    return pt;
  }

  function indoorShell(opts) {
    opts = opts || {};
    scene.background = new THREE.Color(opts.bg || 0x161d22);
    scene.fog = new THREE.Fog(opts.bg || 0x161d22, opts.fogNear || 14, opts.fogFar || 30);

    var flMat = mat(opts.floorColor || 0xffffff, {
      map: opts.floorMap || null,
      bumpMap: opts.floorBump || null,
      bumpScale: 0.035,
      roughness: opts.floorRough !== undefined ? opts.floorRough : 0.72,
      metalness: opts.floorMetal || 0.08
    });
    var wlMat = mat(opts.wallColor || 0xffffff, {
      map: opts.wallMap || TexLib.plaster(3, 1.5),
      bumpMap: opts.wallBump || TexLib.plasterBump(3, 1.5),
      bumpScale: 0.03,
      roughness: 0.9,
      side: THREE.DoubleSide
    });
    var trimMat = mat(opts.trimColor || 0x3b2c20, { map: TexLib.woodDark(3, 1), roughness: 0.65 });

    // Floor, Ceiling, Back, Left, Right walls
    deco(plane(16, 13, flMat, 0, 0, -0.5, -Math.PI / 2));
    deco(plane(16, 13, mat(opts.ceilColor || 0x323430, { roughness: 0.95, side: THREE.DoubleSide }), 0, 6.2, -0.5, Math.PI / 2));
    deco(plane(16, 6.4, wlMat, 0, 3.1, -6.4));
    deco(plane(13, 6.4, wlMat, -7.6, 3.1, -0.5, 0, Math.PI / 2));
    deco(plane(13, 6.4, wlMat, 7.6, 3.1, -0.5, 0, -Math.PI / 2));

    // Architectural baseboard, chair rail, crown molding
    deco(box(15.4, 0.24, 0.14, trimMat, 0, 0.12, -6.32));
    deco(box(15.4, 0.12, 0.10, trimMat, 0, 1.35, -6.34));
    deco(box(15.4, 0.22, 0.18, trimMat, 0, 6.08, -6.30));
    // Side baseboards
    deco(box(0.14, 0.24, 12.8, trimMat, -7.52, 0.12, -0.5));
    deco(box(0.14, 0.24, 12.8, trimMat, 7.52, 0.12, -0.5));
    // Ceiling timber/concrete beams
    for (var bz = -5.0; bz <= 2.0; bz += 2.6) {
      deco(box(15.4, 0.26, 0.28, trimMat, 0, 6.04, bz));
    }
  }

  function exitWaypoint(x, z, id, nameKey, text) {
    var g = new THREE.Group();
    g.position.set(x, 0.04, z);
    // Low weathered-brass plinth bevel
    var plinth = box(2.02, 0.06, 0.62, mat(0x28353b, { metalness: 0.65, roughness: 0.4 }), 0, 0.03, 0);
    var rim = box(2.08, 0.04, 0.68, mat(0xbfa064, { metalness: 0.78, roughness: 0.35 }), 0, 0.015, 0);
    var plaqueTex = TexLib.exitPlaque(window.I18N ? I18N.t(nameKey) : (text || 'EXIT'));
    var plaqueMat = new THREE.MeshStandardMaterial({
      map: plaqueTex,
      emissive: new THREE.Color(0x1e4c52),
      emissiveIntensity: 0.55,
      roughness: 0.35,
      metalness: 0.15,
      transparent: true
    });
    var face = plane(1.96, 0.56, plaqueMat, 0, 0.075, 0, -Math.PI / 2 + 0.26);
    var glow = plane(2.3, 0.85, new THREE.MeshBasicMaterial({
      map: TexLib.glowSprite(),
      color: 0x7fd6cd,
      transparent: true,
      opacity: 0.26,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    }), 0, 0.02, 0, -Math.PI / 2);
    g.add(rim); g.add(plinth); g.add(face); g.add(glow);
    add(g);
    P(id, nameKey, [face, plinth, rim]);
    return g;
  }

  function makeBoatMesh() {
    var boatG = new THREE.Group();
    var hullMat = mat(0xb24a34, { map: TexLib.wood(2, 1), bumpMap: TexLib.woodBump(2, 1), bumpScale: 0.03, roughness: 0.62, side: THREE.DoubleSide });
    var trimWhite = mat(0xdfd6c3, { roughness: 0.55 });
    var deckWood = mat(0x8c6742, { map: TexLib.wood(2, 1), bumpMap: TexLib.woodBump(2, 1), bumpScale: 0.03, roughness: 0.72 });
    var darkMetal = mat(0x3a4448, { metalness: 0.7, roughness: 0.4 });

    // Sculpted hull body (tapered bow + curved keel, open upward along +Y)
    var midHull = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.52, 2.3, 14, 1, false, 0, Math.PI), hullMat);
    midHull.rotation.z = -Math.PI / 2; midHull.position.set(0, 0.28, 0);
    shadows(midHull);
    var bowCone = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.2, 12, 1, false, 0, Math.PI), hullMat);
    bowCone.rotation.z = -Math.PI / 2; bowCone.position.set(1.75, 0.28, 0);
    shadows(bowCone);
    // White gunwale stripe
    var gunL = box(2.6, 0.11, 0.09, trimWhite, 0.1, 0.34, 0.66);
    var gunR = box(2.6, 0.11, 0.09, trimWhite, 0.1, 0.34, -0.66);
    var transom = box(0.14, 0.62, 1.24, trimWhite, -1.18, 0.04, 0);
    // Interior deck & benches
    var deck = box(2.35, 0.08, 1.12, deckWood, 0.05, -0.1, 0);
    var bench1 = box(0.34, 0.08, 1.22, deckWood, -0.35, 0.16, 0);
    var bench2 = box(0.34, 0.08, 1.14, deckWood, 0.65, 0.16, 0);
    // Small outboard motor at stern
    var motorHead = box(0.34, 0.36, 0.28, darkMetal, -1.36, 0.34, 0);
    var motorShaft = cyl(0.05, 0.04, 0.65, darkMetal, -1.38, -0.08, 0, 10);
    // Bow cleat
    var cleat = box(0.22, 0.06, 0.07, mat(0xd4b062, { metalness: 0.85, roughness: 0.3 }), 1.55, 0.36, 0);

    boatG.add(midHull, bowCone, gunL, gunR, transom, deck, bench1, bench2, motorHead, motorShaft, cleat);
    return { group: boatG, hits: [midHull, bowCone, gunL, gunR, deck, bench1, bench2, motorHead] };
  }

  function configureLights(cfg) {
    hemi.color.setHex(cfg.sky || 0x9ec8d8);
    hemi.groundColor.setHex(cfg.ground || 0x4b4238);
    hemi.intensity = cfg.hemi !== undefined ? cfg.hemi : 0.72;
    ambient.color.setHex(cfg.ambient || 0x8ea4ae);
    ambient.intensity = cfg.ambientInt !== undefined ? cfg.ambientInt : 0.35;
    sun.color.setHex(cfg.sun || 0xffe0b2);
    sun.intensity = cfg.sunInt !== undefined ? cfg.sunInt : 1.15;
    sun.position.set(cfg.sunPos ? cfg.sunPos[0] : 7, cfg.sunPos ? cfg.sunPos[1] : 11, cfg.sunPos ? cfg.sunPos[2] : 6);
    fillLight.color.setHex(cfg.fill || 0x6ba8c2);
    fillLight.intensity = cfg.fillInt !== undefined ? cfg.fillInt : 0.35;
    fillLight.position.set(cfg.fillPos ? cfg.fillPos[0] : -8, cfg.fillPos ? cfg.fillPos[1] : 4, cfg.fillPos ? cfg.fillPos[2] : 4);
  }

  /* ==============================================================
     1. BEACH — Open post-storm coastal cove
     ============================================================== */
  function buildBeach() {
    configureLights({
      sky: 0x9ecce0, ground: 0x9e845c, hemi: 0.85,
      ambient: 0x8cb0bd, ambientInt: 0.32,
      sun: 0xffd7a4, sunInt: 1.45, sunPos: [9, 10, 5],
      fill: 0x62a8be, fillInt: 0.42, fillPos: [-9, 4, 2]
    });
    addOutdoorSky('beach', 0x7ba8b8, 17, 46);

    // Sculpted sandy beach terrain sloping toward the sea
    var sandGeo = new THREE.PlaneGeometry(36, 15, 28, 14);
    sandGeo.rotateX(-Math.PI / 2);
    var sp = sandGeo.attributes.position;
    for (var i = 0; i < sp.count; i++) {
      var sx = sp.getX(i), sz = sp.getZ(i);
      var slope = sz < -3.2 ? (sz + 3.2) * 0.08 : 0;
      var dune = Math.sin(sx * 0.28) * 0.14 + Math.cos(sz * 0.35 + sx * 0.15) * 0.08;
      sp.setY(i, Math.max(-0.35, slope + (sz > -2.5 ? dune : dune * 0.3)));
    }
    sandGeo.computeVertexNormals();
    var beachMesh = new THREE.Mesh(sandGeo, mat(0xe6d4ae, {
      map: TexLib.sand(5, 3), bumpMap: TexLib.sandBump(5, 3), bumpScale: 0.06, roughness: 0.92
    }));
    beachMesh.position.set(0, 0.0, 0.2);
    beachMesh.receiveShadow = true;
    deco(beachMesh);

    // Wet shoreline sand band
    deco(plane(36, 2.8, mat(0x9b8662, { map: TexLib.sand(6, 1), roughness: 0.38, metalness: 0.12 }), 0, -0.02, -5.8, -Math.PI / 2));

    // Real open animated turquoise ocean directly behind the shoreline!
    addOcean(-16.5, 24, -0.06, 11, -5.5, 3.6);

    // Coastal basalt headlands framing left & right edges (instead of indoor walls)
    var rockTex = TexLib.rock(2, 2);
    var cliffMat = mat(0x6d746e, { map: rockTex, bumpMap: TexLib.concreteBump(2, 2), bumpScale: 0.08, roughness: 0.94 });
    var cliffL1 = new THREE.Mesh(new THREE.DodecahedronGeometry(3.4, 1), cliffMat);
    cliffL1.scale.set(1.2, 1.35, 1.7); cliffL1.position.set(-10.2, 1.8, -6.5); deco(shadows(cliffL1));
    var cliffL2 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.3, 1), cliffMat);
    cliffL2.scale.set(1.3, 0.9, 1.4); cliffL2.position.set(-8.6, 0.6, -2.5); deco(shadows(cliffL2));
    var cliffR1 = new THREE.Mesh(new THREE.DodecahedronGeometry(3.2, 1), cliffMat);
    cliffR1.scale.set(1.2, 1.15, 1.5); cliffR1.position.set(10.6, 1.4, -7.2); deco(shadows(cliffR1));

    // Weathered resort wooden boardwalk leading left-front toward Lobby
    var bwMat = mat(0x9c886c, { map: TexLib.driftwood(1, 1), bumpMap: TexLib.woodBump(1, 1), bumpScale: 0.04, roughness: 0.88 });
    for (var b = 0; b < 7; b++) {
      var plank = box(2.5, 0.09, 0.34, bwMat, -3.5 + b * 0.04, 0.09, 0.4 + b * 0.4);
      plank.rotation.y = (b % 2 - 0.5) * 0.03;
      deco(plank);
    }

    // Curved leaning Palm Tree (multi-segment trunk + arched alpha-textured palm fronds!)
    var palmG = new THREE.Group();
    palmG.position.set(-4.5, 0, -3.4);
    var barkMat = mat(0x866848, { map: TexLib.woodDark(1, 2), bumpMap: TexLib.woodBump(1, 2), bumpScale: 0.07, roughness: 0.94 });
    var segHits = [];
    var tx = 0, ty = 0, tz = 0;
    for (var s = 0; s < 6; s++) {
      var rBot = 0.34 - s * 0.025, rTop = 0.31 - s * 0.024;
      var seg = cyl(rTop, rBot, 0.72, barkMat, tx, ty + 0.34, tz, 10);
      var lean = 0.07 + s * 0.045;
      seg.rotation.z = -lean;
      palmG.add(seg); segHits.push(seg);
      tx += Math.sin(lean) * 0.64;
      ty += Math.cos(lean) * 0.64;
    }
    var crown = new THREE.Group();
    crown.position.set(tx, ty, tz);
    var frondMat = mat(0xffffff, {
      map: TexLib.palmFrond(),
      alphaTest: 0.35,
      roughness: 0.75,
      side: THREE.DoubleSide
    });
    for (var f = 0; f < 9; f++) {
      var ang = (f / 9) * Math.PI * 2 + 0.25;
      var fg = new THREE.Group();
      fg.rotation.y = ang;
      var innerLeaf = plane(1.5, 0.85, frondMat, 0.75, 0.22, 0, -0.15, 0);
      innerLeaf.rotation.z = 0.25;
      var outerLeaf = plane(1.35, 0.75, frondMat, 2.0, 0.14, 0, -0.18, 0);
      outerLeaf.rotation.z = -0.38;
      fg.add(innerLeaf, outerLeaf);
      crown.add(fg);
      fronds.push({ obj: fg, baseZ: 0, phase: f * 0.75 });
    }
    // Decorative coconuts tucked up in the palm crown
    var cocoMat = mat(0x6b4728, { roughness: 0.88 });
    crown.add(sph(0.18, cocoMat, 0.16, -0.15, 0.14, 10, 8));
    crown.add(sph(0.17, cocoMat, -0.16, -0.18, 0.12, 10, 8));
    palmG.add(crown);
    add(palmG);
    O._palmGroup = palmG;
    P('palm', 'obj_palm', segHits);

    // Interactive fallen Coconut (starts hidden up in crown, drops smoothly to sand when shaken)
    var coco = sph(0.28, mat(0x6c4626, { map: TexLib.woodDark(1, 1), roughness: 0.86 }), -3.45, 3.3, -2.65, 14, 10);
    coco.scale.set(1.12, 0.92, 0.96);
    deco(coco);
    coco.visible = false;
    O._coconut = coco;
    P('coconut', 'obj_coconut', [coco]);

    // Cracked coconut halves (decorative storytelling once cracked)
    var crackedG = new THREE.Group();
    var half1 = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), cocoMat);
    half1.position.set(-3.2, 0.14, -2.55); half1.rotation.z = 2.4;
    var half2 = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(0xefe6d4, { roughness: 0.7 }));
    half2.position.set(-3.65, 0.12, -2.42); half2.rotation.x = 0.5;
    crackedG.add(half1, half2); crackedG.visible = false; add(crackedG);
    O._cocoCracked = crackedG;

    // Sculpted coastal Rock (faceted boulder)
    var rockGeo = new THREE.DodecahedronGeometry(0.46, 0);
    var rock = new THREE.Mesh(rockGeo, mat(0x888b84, { map: rockTex, roughness: 0.92 }));
    rock.scale.set(1.3, 0.72, 1.05);
    rock.position.set(2.3, 0.28, -0.8);
    rock.rotation.set(0.2, 0.7, 0.1);
    add(shadows(rock));
    O._rockMesh = rock;
    P('rock', 'obj_rock', [rock]);

    // Gnarled Driftwood pile half-buried in sand + subtle rusty key glint
    var dwMat = mat(0xa6947a, { map: TexLib.driftwood(2, 1), bumpMap: TexLib.woodBump(2, 1), bumpScale: 0.05, roughness: 0.9 });
    var dwG = new THREE.Group();
    dwG.position.set(4.5, 0.1, -0.3);
    var log1 = cyl(0.16, 0.24, 2.5, dwMat, 0, 0.14, 0, 9);
    log1.rotation.z = Math.PI / 2 - 0.06; log1.rotation.y = 0.42;
    var log2 = cyl(0.11, 0.17, 1.85, dwMat, 0.45, 0.16, -0.65, 9);
    log2.rotation.z = Math.PI / 2 + 0.08; log2.rotation.y = -0.35;
    var branch = cyl(0.06, 0.10, 1.1, dwMat, -0.45, 0.32, -0.22, 8);
    branch.rotation.z = 0.95; branch.rotation.y = 0.2;
    var keyGlint = sph(0.065, mat(0xc28550, { metalness: 0.85, roughness: 0.35, emissive: 0x381e08 }), 0.15, 0.14, 0.28, 10, 8);
    dwG.add(log1, log2, branch, keyGlint); add(dwG);
    O._driftGlint = keyGlint;
    P('driftwood', 'obj_driftwood', [log1, log2, branch]);

    // Detailed Weathered Beach Cabana Hut
    var hutG = new THREE.Group();
    hutG.position.set(5.1, 0, -4.1);
    hutG.rotation.y = -0.22;
    var hutWood = mat(0xb2946e, { map: TexLib.wood(2, 2), bumpMap: TexLib.woodBump(2, 2), bumpScale: 0.05, roughness: 0.88 });
    var roofMat = mat(0x5e4a38, { map: TexLib.woodDark(3, 2), bumpMap: TexLib.woodBump(3, 2), bumpScale: 0.06, roughness: 0.92 });
    // Foundation deck & cabin box
    var deckBase = box(3.4, 0.22, 3.0, mat(0x7c6348, { map: TexLib.driftwood(2, 1) }), 0, 0.11, 0.22);
    var bodyBack = box(3.0, 2.3, 0.16, hutWood, 0, 1.32, -1.1);
    var bodyL = box(0.16, 2.3, 2.4, hutWood, -1.42, 1.32, 0.02);
    var bodyR = box(0.16, 2.3, 2.4, hutWood, 1.42, 1.32, 0.02);
    var frontL = box(0.95, 2.3, 0.16, hutWood, -1.02, 1.32, 1.15);
    var frontR = box(0.95, 2.3, 0.16, hutWood, 1.02, 1.32, 1.15);
    var frontTop = box(1.18, 0.42, 0.16, hutWood, 0, 2.26, 1.15);
    var darkIn = box(2.7, 2.2, 2.1, mat(0x1f1a15, { roughness: 0.98 }), 0, 1.3, 0);
    // Sloped overhanging roof
    var roof = new THREE.Mesh(new THREE.ConeGeometry(2.75, 1.38, 4), roofMat);
    roof.position.set(0, 3.12, 0.05); roof.rotation.y = Math.PI / 4; shadows(roof);
    // Porch posts & hanging red-white lifebuoy
    var postL = cyl(0.07, 0.08, 2.3, mat(0x7c6348), -1.45, 1.32, 1.56, 8);
    var postR = cyl(0.07, 0.08, 2.3, mat(0x7c6348), 1.45, 1.32, 1.56, 8);
    var buoy = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.09, 10, 20), mat(0xc94236, { roughness: 0.65 }));
    buoy.position.set(-1.02, 1.48, 1.28);
    // Hinged swinging Hut Door + padlock
    var doorPivot = new THREE.Group();
    doorPivot.position.set(-0.56, 0.22, 1.22);
    var doorMesh = box(1.12, 1.88, 0.1, mat(0x526b6e, { map: TexLib.wood(1, 2), roughness: 0.8 }), 0.56, 0.94, 0);
    var doorKnob = sph(0.075, mat(0xd8b262, { metalness: 0.8, roughness: 0.3 }), 0.95, 0.94, 0.1);
    var padlock = box(0.14, 0.18, 0.08, mat(0x946238, { metalness: 0.75, roughness: 0.5 }), 1.04, 0.84, 0.12);
    doorPivot.add(doorMesh, doorKnob, padlock);
    // Interior shelf & Flashlight prop
    var flGroup = new THREE.Group();
    flGroup.position.set(0.05, 0.78, 0.45);
    var flBody = cyl(0.075, 0.07, 0.46, mat(0x3a464e, { metalness: 0.7, roughness: 0.35 }), 0, 0, 0, 12);
    flBody.rotation.z = Math.PI / 2;
    var flHead = cyl(0.11, 0.075, 0.14, mat(0xc4a458, { metalness: 0.8, roughness: 0.3 }), 0.26, 0, 0, 12);
    flHead.rotation.z = Math.PI / 2;
    var flLens = sph(0.085, mat(0xfff4d0, { emissive: 0xffe49a, emissiveIntensity: 1.4 }), 0.32, 0, 0, 10, 8);
    flGroup.add(flBody, flHead, flLens);
    flGroup.visible = false;
    var hutLight = new THREE.PointLight(0xffd28c, 0, 5.5);
    hutLight.position.set(0, 1.75, 0.4);
    hutG.add(deckBase, bodyBack, bodyL, bodyR, frontL, frontR, frontTop, darkIn, roof, postL, postR, buoy, doorPivot, flGroup, hutLight);
    add(hutG);
    O._hutDoor = doorPivot;
    O._hutPadlock = padlock;
    O._flashlight = flGroup;
    O._hutLight = hutLight;
    P('hut', 'obj_hut', [frontL, frontR, doorMesh, doorKnob, roof, bodyL, bodyR, deckBase]);

    // Weathered Resort Signpost ("AFTERTIDE · SEASIDE RESORT")
    var signG = new THREE.Group();
    signG.position.set(-0.2, 0, -4.3);
    signG.rotation.z = -0.04;
    var post1 = cyl(0.08, 0.10, 2.35, barkMat, -0.95, 1.15, 0, 10);
    var post2 = cyl(0.08, 0.10, 2.25, barkMat, 0.95, 1.10, 0, 10);
    var board = box(2.45, 1.2, 0.12, mat(0x3a2c22, { map: TexLib.woodDark(1, 1) }), 0, 1.85, 0);
    var signFace = plane(2.34, 1.12, mat(0xffffff, { map: TexLib.beachSign(), roughness: 0.78 }), 0, 1.85, 0.07);
    signG.add(post1, post2, board, signFace);
    add(signG);
    P('sign', 'obj_sign', [board, signFace, post1, post2]);

    // Decorative broken sun lounger on left sand
    var chMat = mat(0x96856c, { map: TexLib.driftwood(1, 1) });
    var lounger = new THREE.Group();
    lounger.position.set(-6.0, 0.16, 0.1); lounger.rotation.y = 0.55;
    lounger.add(box(1.5, 0.07, 0.65, chMat, 0, 0.22, 0));
    var back = box(0.65, 0.07, 0.65, chMat, -0.82, 0.42, 0); back.rotation.z = -0.58;
    lounger.add(back);
    deco(lounger);

    // Sea mist sparkles
    addParticles(36, [-10, 0.3, -9], [10, 4.2, 2], 0xeef8fa, 0.18, 0.32, 0.05, 0.28);

    exitWaypoint(-3.5, 1.9, 'go_lobby', 'loc_lobby', 'LOBBY');
  }

  /* ==============================================================
     2. LOBBY — Decayed Art-Deco Resort Atrium
     ============================================================== */
  function buildLobby() {
    configureLights({
      sky: 0x627c88, ground: 0x3b3328, hemi: 0.58,
      ambient: 0x62767e, ambientInt: 0.35,
      sun: 0xffd29a, sunInt: 0.9, sunPos: [-6, 8, 5],
      fill: 0x6ba6ba, fillInt: 0.35, fillPos: [6, 3, 2]
    });
    indoorShell({
      bg: 0x161d22,
      floorMap: TexLib.marble(4, 3), floorBump: TexLib.marbleBump(4, 3), floorRough: 0.42, floorMetal: 0.12,
      wallMap: TexLib.wallpaper(3, 1.4), wallBump: TexLib.plasterBump(3, 1.4),
      trimColor: 0x453122
    });

    // Hanging Art-Deco Chandelier Lamp
    addLampFixture(0, 4.65, -3.2, 0xffd28c, 1.4, 20, 'deco');
    // Dramatic slanting coastal daylight shaft from high upper window
    addLightBeam(-3.2, 3.2, -2.0, -0.35, 0.1, 2.1, 7.2, 0xffe4be, 0.065);
    addParticles(48, [-6.5, 0.4, -5.8], [6.5, 5.2, 2.0], 0xffe8c2, 0.11, 0.48, 0.03, 0.08);

    // Decorative fluted architectural columns
    var colMat = mat(0xc4bba6, { map: TexLib.plaster(1, 2), bumpMap: TexLib.plasterBump(1, 2), roughness: 0.82 });
    var colCoords = [[-6.8, -5.8], [6.8, -5.8], [-6.8, 0.6], [6.8, 0.6]];
    for (var c = 0; c < colCoords.length; c++) {
      deco(cyl(0.30, 0.34, 5.9, colMat, colCoords[c][0], 2.95, colCoords[c][1], 14));
      deco(box(0.84, 0.24, 0.84, mat(0x4b3b2c), colCoords[c][0], 0.12, colCoords[c][1]));
      deco(box(0.84, 0.24, 0.84, mat(0x4b3b2c), colCoords[c][0], 5.9, colCoords[c][1]));
    }

    // Grand staircase leading up toward Guest Room 2F
    var stWood = mat(0x6e4e34, { map: TexLib.wood(1, 1), roughness: 0.72 });
    var carpetMat = mat(0x6e2e2a, { roughness: 0.92 });
    for (var st = 0; st < 6; st++) {
      deco(box(1.9, 0.18, 0.56, stWood, -0.45, 0.14 + st * 0.32, -5.8 + st * 0.48));
      deco(box(1.1, 0.19, 0.58, carpetMat, -0.45, 0.15 + st * 0.32, -5.8 + st * 0.48));
    }
    deco(cyl(0.05, 0.05, 1.2, mat(0xc9a458, { metalness: 0.75 }), 0.52, 0.7, -3.5, 10));
    deco(cyl(0.05, 0.05, 1.2, mat(0xc9a458, { metalness: 0.75 }), -1.42, 0.7, -3.5, 10));

    // Ornate Mahogany Reception Desk + Sliding Drawer + Guestbook + Desk Bell
    var deskWood = mat(0x6c482e, { map: TexLib.woodDark(2, 1), bumpMap: TexLib.woodBump(2, 1), bumpScale: 0.03, roughness: 0.62 });
    var brass = mat(0xd4ad5a, { metalness: 0.82, roughness: 0.28 });
    deco(box(4.2, 1.1, 1.35, deskWood, -4.0, 0.55, -2.9));
    deco(box(4.45, 0.14, 1.56, mat(0x3f291a, { roughness: 0.45 }), -4.0, 1.15, -2.9));
    deco(box(4.24, 0.06, 0.05, brass, -4.0, 0.16, -2.21));
    deco(box(4.24, 0.06, 0.05, brass, -4.0, 1.02, -2.21));
    // Sliding drawer group
    var drawerG = new THREE.Group();
    drawerG.position.set(-4.0, 0.78, -2.22);
    var drawerBox = box(1.25, 0.42, 0.85, mat(0x825838, { map: TexLib.wood(1, 1), roughness: 0.68 }), 0, 0, -0.36);
    var drawerHandle = box(0.36, 0.07, 0.09, brass, 0, 0.02, 0.10);
    var noteDrawer = plane(0.42, 0.30, mat(0xf4ead0, { side: THREE.DoubleSide }), 0, 0.16, -0.15, -Math.PI / 2);
    noteDrawer.visible = false;
    drawerG.add(drawerBox, drawerHandle, noteDrawer);
    add(drawerG);
    O._drawerGroup = drawerG;
    O._noteDrawer = noteDrawer;
    P('drawer', 'obj_drawer', [drawerBox, drawerHandle]);

    // Open leather Guestbook + brass service bell
    var bookG = new THREE.Group();
    bookG.position.set(-2.75, 1.24, -2.8);
    bookG.rotation.y = 0.14;
    var bookBase = box(0.76, 0.08, 0.54, mat(0x5a3522, { roughness: 0.7 }), 0, 0, 0);
    var bookPages = plane(0.72, 0.50, mat(0xffffff, { map: TexLib.guestbook(), roughness: 0.85 }), 0, 0.046, 0, -Math.PI / 2);
    var bell = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), brass);
    bell.position.set(0.62, -0.02, 0.12);
    bookG.add(bookBase, bookPages, bell);
    add(bookG);
    P('guestbook', 'obj_guestbook', [bookBase, bookPages, bell]);

    // Cork Notice Board on back wall
    var nbFrame = box(2.55, 1.62, 0.12, mat(0x4b3524, { map: TexLib.woodDark(1, 1) }), 2.35, 3.62, -6.28);
    var nbCork = plane(2.35, 1.44, mat(0xffffff, { map: TexLib.noticeBoard(), roughness: 0.9 }), 2.35, 3.62, -6.20);
    add(nbFrame); add(nbCork);
    P('notice', 'obj_notice', [nbFrame, nbCork]);

    // Antique Brass Wall Clock stopped at 8:15
    var clkG = new THREE.Group();
    clkG.position.set(-0.3, 3.72, -6.24);
    var clkRim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.075, 12, 28), brass);
    var clkBack = cyl(0.56, 0.56, 0.12, mat(0x4b3320), 0, 0, -0.05, 28); clkBack.rotation.x = Math.PI / 2;
    var clkFace = new THREE.Mesh(new THREE.CircleGeometry(0.52, 28), mat(0xffffff, { map: TexLib.lobbyClock(), roughness: 0.45 }));
    clkFace.position.z = 0.04;
    clkG.add(clkRim, clkBack, clkFace);
    add(clkG);
    P('clock', 'obj_clock', [clkRim, clkBack, clkFace]);

    // Lush Potted Resort Palm Plant
    var plantG = new THREE.Group();
    plantG.position.set(4.5, 0, -2.5);
    var pot = cyl(0.42, 0.28, 0.62, mat(0xa85f3e, { map: TexLib.plaster(1, 1), roughness: 0.85 }), 0, 0.31, 0, 16);
    var potRim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 8, 18), mat(0x9a5435, { roughness: 0.85 }));
    potRim.rotation.x = Math.PI / 2; potRim.position.y = 0.62;
    var soil = cyl(0.38, 0.38, 0.05, mat(0x3a2a1e, { roughness: 0.96 }), 0, 0.60, 0, 14);
    var plantHits = [pot, soil];
    var pLeafMat = mat(0xffffff, { map: TexLib.palmFrond(), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.72 });
    for (var pl = 0; pl < 7; pl++) {
      var pa = (pl / 7) * Math.PI * 2;
      var stem = cyl(0.02, 0.025, 0.75, mat(0x3b6a35), Math.cos(pa) * 0.12, 0.92, Math.sin(pa) * 0.12, 6);
      stem.rotation.z = -Math.cos(pa) * 0.35; stem.rotation.x = Math.sin(pa) * 0.35;
      var leafP = plane(0.95, 0.56, pLeafMat, Math.cos(pa) * 0.45, 1.32 + (pl % 2) * 0.14, Math.sin(pa) * 0.45);
      leafP.rotation.y = -pa; leafP.rotation.z = 0.32;
      plantG.add(stem, leafP);
      plantHits.push(leafP);
    }
    var brassGlint = sph(0.055, brass, 0.14, 0.65, 0.14, 8, 6);
    plantG.add(pot, potRim, soil, brassGlint);
    add(plantG);
    O._plantGlint = brassGlint;
    P('plant', 'obj_plant', plantHits);

    // Tall Louvered Utility Closet (left wall)
    var clG = new THREE.Group();
    clG.position.set(-6.45, 0, -4.4);
    clG.rotation.y = 0.25;
    var clBody = box(1.55, 2.7, 0.78, mat(0x694b33, { map: TexLib.wood(1, 2), bumpMap: TexLib.woodBump(1, 2), roughness: 0.78 }), 0, 1.35, 0);
    var clTrim = box(1.68, 0.14, 0.88, mat(0x4b3422), 0, 2.74, 0);
    var clKnob1 = sph(0.055, brass, -0.1, 1.35, 0.44, 10, 8);
    var clKnob2 = sph(0.055, brass, 0.1, 1.35, 0.44, 10, 8);
    clG.add(clBody, clTrim, clKnob1, clKnob2);
    add(clG);
    P('closet', 'obj_closet', [clBody, clTrim, clKnob1, clKnob2]);

    // Brushed-Steel Art-Deco Elevator (right-back)
    var evMetal = mat(0x7c868a, { map: TexLib.metal(1, 2), bumpMap: TexLib.metalBump(1, 2), metalness: 0.62, roughness: 0.38 });
    var evFrame = box(2.35, 3.35, 0.24, mat(0x49443c, { metalness: 0.5, roughness: 0.5 }), 5.4, 1.68, -6.2);
    var evDoorL = box(0.96, 3.05, 0.08, evMetal, 4.91, 1.54, -6.04);
    var evDoorR = box(0.96, 3.05, 0.08, evMetal, 5.89, 1.54, -6.04);
    var evArch = new THREE.Mesh(new THREE.CircleGeometry(0.62, 20, 0, Math.PI), brass);
    evArch.position.set(5.4, 3.36, -6.06);
    var evLightMat = mat(0xff6b3d, { emissive: 0xcc3a10, emissiveIntensity: 1.5, roughness: 0.25 });
    var evLight = sph(0.11, evLightMat, 4.08, 2.05, -6.12, 12, 10);
    var evGlow = new THREE.PointLight(0xff6b3d, 0.5, 4.5);
    evGlow.position.set(4.08, 2.05, -5.85);
    add(evFrame); add(evDoorL); add(evDoorR); add(evArch); add(evLight); deco(evGlow);
    O._evLight = evLight; O._evGlow = evGlow;
    P('elevator', 'obj_elevator', [evFrame, evDoorL, evDoorR, evLight]);

    // Ornate Sea Painting hiding Recessed Wall Safe (BOTH clickable as 'safe'!)
    var safeBox = box(1.26, 1.04, 0.32, mat(0x465054, { map: TexLib.metal(1, 1), metalness: 0.68, roughness: 0.42 }), 2.35, 1.85, -6.18);
    var safeInterior = box(1.06, 0.84, 0.24, mat(0x181e20, { roughness: 0.9 }), 2.35, 1.85, -6.10);
    var safeDoorPivot = new THREE.Group();
    safeDoorPivot.position.set(1.78, 1.85, -5.98);
    var safeDoorMesh = box(1.14, 0.92, 0.08, mat(0x566268, { metalness: 0.72, roughness: 0.35 }), 0.57, 0, 0);
    var safeDial = cyl(0.14, 0.14, 0.08, brass, 0.72, 0, 0.06, 16); safeDial.rotation.x = Math.PI / 2;
    var safeHandle = box(0.08, 0.3, 0.09, brass, 0.32, 0, 0.07);
    safeDoorPivot.add(safeDoorMesh, safeDial, safeHandle);
    var boatKeyProp = new THREE.Group();
    boatKeyProp.position.set(2.35, 1.72, -5.95);
    boatKeyProp.add(new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.025, 8, 14), brass));
    boatKeyProp.add(box(0.22, 0.04, 0.03, brass, 0.15, 0, 0));
    boatKeyProp.visible = false;
    // Hinged gilded Sea Painting covering the safe
    var picPivot = new THREE.Group();
    picPivot.position.set(1.52, 1.85, -5.92);
    var picFrame = box(1.66, 1.24, 0.10, brass, 0.83, 0, 0);
    var picCanvas = plane(1.42, 1.02, mat(0xffffff, { map: TexLib.lobbyPainting(), roughness: 0.65 }), 0.83, 0, 0.06);
    picPivot.add(picFrame, picCanvas);
    add(safeBox); add(safeInterior); add(safeDoorPivot); add(boatKeyProp); add(picPivot);
    O._picPivot = picPivot;
    O._safeDoorPivot = safeDoorPivot;
    O._boatKeyProp = boatKeyProp;
    P('safe', 'obj_safe', [picFrame, picCanvas, safeBox, safeDoorMesh, safeDial, safeHandle]);

    // Neatly spaced navigation waypoints
    exitWaypoint(-4.6, 1.9, 'go_beach', 'loc_beach', 'BEACH');
    exitWaypoint(-1.6, 1.9, 'go_room', 'loc_room', 'ROOM 2F');
    exitWaypoint(1.6, 1.9, 'go_restaurant', 'loc_restaurant', 'RESTAURANT');
    exitWaypoint(4.6, 1.9, 'go_machine', 'loc_machine', 'MACHINE');
  }

  /* ==============================================================
     3. GUEST ROOM — Sunlit Faded Oceanfront Suite
     ============================================================== */
  function buildRoom() {
    configureLights({
      sky: 0x7ca5b5, ground: 0x4b3c2d, hemi: 0.56,
      ambient: 0x627074, ambientInt: 0.30,
      sun: 0xffd59e, sunInt: 1.05, sunPos: [-5, 7, -2],
      fill: 0x6ba2b8, fillInt: 0.32, fillPos: [5, 3, 4]
    });
    indoorShell({
      bg: 0x191d1e,
      floorMap: TexLib.wood(3, 3), floorBump: TexLib.woodBump(3, 3), floorRough: 0.72,
      wallMap: TexLib.wallpaper(3, 1.5), wallBump: TexLib.plasterBump(3, 1.5),
      trimColor: 0x523e2c
    });

    addLampFixture(1.8, 4.7, -3.5, 0xffca7a, 0.95, 16, 'deco');
    addLightBeam(-3.2, 2.5, -4.4, 0.42, 0.35, 1.7, 5.4, 0xffe6be, 0.085);
    addParticles(42, [-6, 0.4, -5.8], [5.5, 4.5, 1.5], 0xffebd0, 0.10, 0.48, 0.025, 0.07);

    // Coastal Resort Bed with carved headboard, folded blanket & twin pillows
    var bedWood = mat(0x5e422c, { map: TexLib.woodDark(1, 1), roughness: 0.72 });
    deco(box(2.75, 1.45, 0.16, bedWood, -3.8, 0.78, -4.4));
    deco(box(2.7, 0.44, 3.05, bedWood, -3.8, 0.28, -2.9));
    deco(box(2.54, 0.32, 2.86, mat(0xd8d1c0, { roughness: 0.92 }), -3.8, 0.64, -2.9));
    deco(box(2.58, 0.24, 1.95, mat(0x466d74, { roughness: 0.90 }), -3.8, 0.72, -2.32));
    deco(box(0.92, 0.22, 0.56, mat(0xebe5d5, { roughness: 0.88 }), -4.35, 0.88, -3.9));
    deco(box(0.92, 0.22, 0.56, mat(0xebe5d5, { roughness: 0.88 }), -3.25, 0.88, -3.9));
    // Woven coastal rug
    deco(plane(3.6, 2.4, mat(0x7c664e, { roughness: 0.96 }), 0.2, 0.02, -2.2, -Math.PI / 2));

    // Detailed Vintage Leather Suitcase on Luggage Stand
    var leather = mat(0x6e4326, { map: TexLib.woodDark(1, 1), roughness: 0.68 });
    var strap = mat(0x3a2415, { roughness: 0.6 });
    var brass = mat(0xd8b262, { metalness: 0.84, roughness: 0.28 });
    deco(box(1.5, 0.08, 0.96, mat(0x4a3626), 3.1, 0.34, -2.4));
    deco(box(0.08, 0.36, 0.88, mat(0x4a3626), 2.46, 0.18, -2.4));
    deco(box(0.08, 0.36, 0.88, mat(0x4a3626), 3.74, 0.18, -2.4));

    var scBody = box(1.36, 0.56, 0.88, leather, 3.1, 0.66, -2.4);
    var scIn = box(1.22, 0.44, 0.74, mat(0x2e221b, { roughness: 0.92 }), 3.1, 0.70, -2.4);
    var st1 = box(0.10, 0.58, 0.92, strap, 2.75, 0.66, -2.4);
    var st2 = box(0.10, 0.58, 0.92, strap, 3.45, 0.66, -2.4);
    var latch = box(0.24, 0.12, 0.08, brass, 3.1, 0.88, -1.94);
    var lidPivot = new THREE.Group();
    lidPivot.position.set(3.1, 0.94, -2.84);
    var lid = box(1.38, 0.16, 0.90, leather, 0, 0.06, 0.45);
    var lidHandle = box(0.32, 0.07, 0.07, strap, 0, 0.16, 0.90);
    lidPivot.add(lid, lidHandle);
    add(scBody); add(scIn); add(st1); add(st2); add(latch); add(lidPivot);
    O._lidPivot = lidPivot;
    P('suitcase', 'obj_suitcase', [scBody, st1, st2, latch, lid]);

    // Spark plug & glowing Red Fuse inside suitcase
    var plugProp = new THREE.Group();
    plugProp.position.set(2.86, 0.92, -2.35);
    plugProp.add(cyl(0.055, 0.055, 0.24, mat(0xebe6d6, { roughness: 0.35 }), 0, 0, 0, 10));
    plugProp.add(cyl(0.075, 0.075, 0.10, brass, 0, -0.10, 0, 6));
    plugProp.rotation.z = 0.55; plugProp.visible = false; add(plugProp); O._plugProp = plugProp;

    var redFuseProp = cyl(0.075, 0.075, 0.34, mat(0xdf4238, { emissive: 0x801810, emissiveIntensity: 0.9, roughness: 0.3 }), 3.32, 0.92, -2.32, 12);
    redFuseProp.rotation.z = Math.PI / 2; redFuseProp.visible = false; add(redFuseProp); O._redFuseProp = redFuseProp;

    // Ornate Vanity Dresser + Fogged Mirror (reveals finger-written "815" when wiped!)
    deco(box(1.9, 1.05, 0.65, bedWood, 0.35, 0.52, -5.98));
    var mirFrame = box(1.48, 2.08, 0.12, brass, 0.35, 2.25, -6.26);
    var mirMat = mat(0xffffff, { map: TexLib.mirrorGlass(false), metalness: 0.55, roughness: 0.22 });
    var mirGlass = plane(1.26, 1.86, mirMat, 0.35, 2.25, -6.18);
    add(mirFrame); add(mirGlass);
    O._mirrorMesh = mirGlass;
    P('mirror', 'obj_mirror', [mirFrame, mirGlass]);

    // Shadowed Dark Corner with Floor Lamp, Side Table & Mystery Box
    var cornerG = new THREE.Group();
    cornerG.position.set(-6.1, 0, -4.7);
    var tblTop = cyl(0.56, 0.52, 0.08, bedWood, 0, 0.76, 0, 16);
    var tblLeg = cyl(0.08, 0.14, 0.76, bedWood, 0, 0.38, 0, 10);
    var lampStem = cyl(0.035, 0.04, 1.15, mat(0x52524c, { metalness: 0.7 }), -0.35, 1.32, -0.25, 8);
    var lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.44, 16, 1, true), mat(0xc0a36a, { roughness: 0.85, side: THREE.DoubleSide }));
    lampShade.position.set(-0.35, 1.95, -0.25); lampShade.rotation.z = 0.12;
    var cornerBox = box(0.68, 0.42, 0.56, mat(0x463d33, { map: TexLib.woodDark(1, 1) }), 0.1, 1.0, 0.05);
    var cornerLight = new THREE.PointLight(0xffe0a4, 0, 5.5);
    cornerLight.position.set(0.2, 1.8, 0.4);
    cornerG.add(tblTop, tblLeg, lampStem, lampShade, cornerBox, cornerLight);
    add(cornerG);
    O._cornerLight = cornerLight;
    P('corner', 'obj_corner', [cornerBox, tblTop, lampShade]);

    // Oceanfront Window overlooking Cove & Boathouse Silhouette
    var wfMat = mat(0x5e4a38, { map: TexLib.wood(1, 1) });
    var wfOuter = box(3.55, 2.15, 0.16, wfMat, -3.5, 2.75, -6.28);
    var wGlass = plane(3.25, 1.85, new THREE.MeshBasicMaterial({ map: TexLib.windowSeascape() }), -3.5, 2.75, -6.18);
    var wBarH = box(3.3, 0.10, 0.08, wfMat, -3.5, 2.75, -6.14);
    var wBarV = box(0.10, 1.9, 0.08, wfMat, -3.5, 2.75, -6.14);
    // Flowing sheer curtains
    var curtMat = mat(0xe6dfd0, { roughness: 0.9, transparent: true, opacity: 0.82, side: THREE.DoubleSide });
    var curtL = plane(0.62, 2.65, curtMat, -5.05, 2.55, -6.04); curtL.rotation.y = 0.25;
    var curtR = plane(0.62, 2.65, curtMat, -1.95, 2.55, -6.04); curtR.rotation.y = -0.25;
    deco(wfOuter); add(wGlass); deco(wBarH); deco(wBarV); deco(curtL); deco(curtR);
    fronds.push({ obj: curtL, baseZ: 0, phase: 0.2 });
    fronds.push({ obj: curtR, baseZ: 0, phase: 2.1 });
    P('window', 'obj_window', [wGlass, wBarH, wBarV]);

    exitWaypoint(-2.8, 1.9, 'go_lobby', 'loc_lobby', 'LOBBY');
    exitWaypoint(3.2, 1.9, 'go_restaurant', 'loc_restaurant', 'RESTAURANT');
  }

  /* ==============================================================
     4. RESTAURANT — Sunset Coastal Lounge & Bar
     ============================================================== */
  function buildRestaurant() {
    configureLights({
      sky: 0x728a94, ground: 0x3b2c20, hemi: 0.52,
      ambient: 0x5c6368, ambientInt: 0.34,
      sun: 0xffc88a, sunInt: 0.88, sunPos: [-6, 8, 5],
      fill: 0x5292ad, fillInt: 0.34, fillPos: [6, 3, 2]
    });
    indoorShell({
      bg: 0x1b1815,
      floorMap: TexLib.wood(4, 3), floorBump: TexLib.woodBump(4, 3), floorRough: 0.58,
      wallMap: TexLib.plaster(3, 1.5), wallBump: TexLib.plasterBump(3, 1.5),
      trimColor: 0x422a1b
    });

    addLampFixture(-2.6, 4.55, -2.8, 0xffc87e, 1.15, 16, 'deco');
    addLampFixture(2.4, 4.55, -4.6, 0xffbe74, 1.15, 14, 'deco');
    addParticles(38, [-6.5, 0.5, -5.8], [6.5, 4.6, 1.5], 0xffdfa8, 0.10, 0.44, 0.025, 0.07);

    // Cafe Tables with Linen Cloths & Bentwood Chairs
    var tWood = mat(0x7d5736, { map: TexLib.wood(1, 1), roughness: 0.62 });
    var brass = mat(0xd4ad5a, { metalness: 0.82, roughness: 0.3 });
    for (var i = 0; i < 2; i++) {
      var tx = -2.8 + i * 2.9, tz = -2.2 + i * 0.4;
      deco(cyl(0.84, 0.84, 0.08, tWood, tx, 0.94, tz, 20));
      deco(cyl(0.86, 0.88, 0.04, mat(0xe6dcc6, { roughness: 0.9 }), tx, 0.985, tz, 20));
      deco(cyl(0.09, 0.12, 0.9, mat(0x3a2a1e), tx, 0.45, tz, 12));
      deco(cyl(0.42, 0.46, 0.08, mat(0x3a2a1e), tx, 0.04, tz, 14));
      // Pair of chairs
      for (var ch = -1; ch <= 1; ch += 2) {
        var cx = tx + ch * 1.12;
        deco(cyl(0.28, 0.28, 0.06, tWood, cx, 0.54, tz, 12));
        deco(box(0.06, 0.54, 0.06, tWood, cx - 0.16, 0.27, tz - 0.16));
        deco(box(0.06, 0.54, 0.06, tWood, cx + 0.16, 0.27, tz + 0.16));
        deco(box(0.08, 0.62, 0.46, tWood, cx + ch * 0.24, 0.82, tz));
      }
    }
    // Readable Note on Left Table
    var note = box(0.52, 0.02, 0.38, mat(0xf6ecd3, { roughness: 0.85, emissive: 0x261f12 }), -2.8, 1.02, -2.2);
    note.rotation.y = 0.22;
    add(note);
    P('tableNote', 'obj_tableNote', [note]);

    // Polished Mahogany Bar Counter + Stools + Backlit Sunset Bottle Shelf
    var barWood = mat(0x5e3c24, { map: TexLib.woodDark(2, 1), bumpMap: TexLib.woodBump(2, 1), roughness: 0.52 });
    deco(box(5.4, 1.16, 0.92, barWood, 2.5, 0.58, -4.85));
    deco(box(5.65, 0.12, 1.12, mat(0x362216, { roughness: 0.32 }), 2.5, 1.22, -4.85));
    var footrail = cyl(0.04, 0.04, 5.2, brass, 2.5, 0.22, -4.25, 10); footrail.rotation.z = Math.PI / 2; deco(footrail);
    for (var bs = 0; bs < 3; bs++) {
      var bx = 0.9 + bs * 1.6;
      deco(cyl(0.24, 0.24, 0.08, mat(0x88382c, { roughness: 0.65 }), bx, 0.78, -3.72, 14));
      deco(cyl(0.05, 0.08, 0.74, brass, bx, 0.37, -3.72, 10));
    }

    // Art-Deco Sunset Backsplash Arch behind bar
    deco(plane(4.2, 2.1, mat(0xffffff, { map: TexLib.barSunsetArch(), roughness: 0.65 }), 2.5, 2.55, -6.26));

    // Secret Compartment recessed inside bar wall (unveiled when bottlesSolved)
    var secretBox = box(1.5, 0.85, 0.42, mat(0x231b14, { roughness: 0.9 }), 2.5, 1.72, -6.12);
    deco(secretBox);
    var secretLight = new THREE.PointLight(0xffd278, 0, 4.0);
    secretLight.position.set(2.5, 1.85, -5.75); deco(secretLight); O._secretLight = secretLight;
    var safeNoteProp = box(0.42, 0.02, 0.30, mat(0xf6ecd3, { emissive: 0x302614 }), 2.22, 1.42, -5.92);
    safeNoteProp.rotation.y = -0.18; safeNoteProp.visible = false; deco(safeNoteProp); O._safeNoteProp = safeNoteProp;
    var yellowProp = cyl(0.075, 0.075, 0.34, mat(0xe6c838, { emissive: 0x705808, emissiveIntensity: 0.95, roughness: 0.3 }), 2.82, 1.48, -5.92, 12);
    yellowProp.rotation.z = Math.PI / 2; yellowProp.visible = false; deco(yellowProp); O._yellowFuseProp = yellowProp;

    // Sliding Bottle Shelf Group (3 sculpted glowing glass bottles: Red, Gold, Blue)
    var shelfG = new THREE.Group();
    shelfG.position.set(2.5, 2.32, -5.95);
    var shelfPlank = box(3.4, 0.12, 0.52, barWood, 0, 0, 0);
    shelfG.add(shelfPlank);
    var bCols = [0xdc3f34, 0xe0b238, 0x3c84c8];
    var bEmiss = [0x4c100a, 0x4c3606, 0x0c2848];
    var bottleHits = [shelfPlank];
    var bottlePoints = [
      new THREE.Vector2(0.0, 0.0), new THREE.Vector2(0.15, 0.0),
      new THREE.Vector2(0.16, 0.38), new THREE.Vector2(0.12, 0.50),
      new THREE.Vector2(0.055, 0.62), new THREE.Vector2(0.055, 0.78),
      new THREE.Vector2(0.068, 0.80), new THREE.Vector2(0.045, 0.82)
    ];
    var bottleGeo = new THREE.LatheGeometry(bottlePoints, 16);
    for (var b = 0; b < 3; b++) {
      var bMat = mat(bCols[b], {
        roughness: 0.16, metalness: 0.12, transparent: true, opacity: 0.88,
        emissive: bEmiss[b], emissiveIntensity: 0.85
      });
      var bm = new THREE.Mesh(bottleGeo, bMat);
      bm.position.set(-0.95 + b * 0.95, 0.06, 0.02);
      shadows(bm);
      var cork = cyl(0.044, 0.042, 0.09, mat(0xa88254), -0.95 + b * 0.95, 0.90, 0.02, 10);
      shelfG.add(bm, cork);
      bottleHits.push(bm);
    }
    add(shelfG);
    O._bottleShelf = shelfG;
    P('bottles', 'obj_bottles', bottleHits);

    // Sculpted Retro Art-Deco Jukebox (far left, unobstructed)
    var jukeG = new THREE.Group();
    jukeG.position.set(-6.4, 0, -4.1);
    jukeG.rotation.y = 0.52;
    var jBody = box(1.24, 1.65, 0.72, mat(0x522e1c, { map: TexLib.woodDark(1, 1), roughness: 0.55 }), 0, 0.82, 0);
    var jArch = cyl(0.62, 0.62, 0.70, mat(0x522e1c, { roughness: 0.55 }), 0, 1.64, 0, 20);
    jArch.rotation.x = Math.PI / 2;
    var jFaceMat = mat(0xffffff, { map: TexLib.jukeboxFace(false), roughness: 0.38, emissive: 0x000000 });
    var jFace = plane(1.12, 1.88, jFaceMat, 0, 1.18, 0.37);
    var jRim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 10, 24, Math.PI), brass);
    jRim.position.set(0, 1.64, 0.34);
    var jLight = new THREE.PointLight(0x62d6ea, 0, 5.5);
    jLight.position.set(0, 1.45, 0.85);
    jukeG.add(jBody, jArch, jFace, jRim, jLight);
    add(jukeG);
    O._jukeFace = jFace;
    O._jukeLight = jLight;
    P('jukebox', 'obj_jukebox', [jBody, jArch, jFace]);

    exitWaypoint(-3.2, 1.9, 'go_room', 'loc_room', 'ROOM 2F');
    exitWaypoint(3.2, 1.9, 'go_pool', 'loc_pool', 'POOL');
  }

  /* ==============================================================
     5. POOL — Open-Air Sun-Bleached Mediterranean Courtyard Pool
     ============================================================== */
  function buildPool() {
    configureLights({
      sky: 0xaad4de, ground: 0x869084, hemi: 0.88,
      ambient: 0x8db2b8, ambientInt: 0.32,
      sun: 0xffe4bc, sunInt: 1.4, sunPos: [8, 12, 5],
      fill: 0x5ab2c2, fillInt: 0.45, fillPos: [-6, 4, 2]
    });
    addOutdoorSky('pool', 0x88b3bc, 18, 46);

    var deckMat = mat(0xd2cfc2, { map: TexLib.concrete(5, 4), bumpMap: TexLib.concreteBump(5, 4), bumpScale: 0.035, roughness: 0.86 });
    var stuccoMat = mat(0xd0cbc0, { map: TexLib.plaster(3, 1.5), bumpMap: TexLib.plasterBump(3, 1.5), roughness: 0.88 });
    var tileMat = mat(0xffffff, { map: TexLib.poolTile(4, 2.5), bumpMap: TexLib.poolTileBump(4, 2.5), bumpScale: 0.04, roughness: 0.38 });

    // Courtyard stone deck surrounding a REAL recessed pool cutout!
    // Pool bounds: x in [-3.4, 2.8], z in [-5.1, -1.3]
    deco(plane(24, 5.5, deckMat, 0, 0, 1.45, -Math.PI / 2));     // front deck
    deco(plane(24, 4.5, deckMat, 0, 0, -7.35, -Math.PI / 2));    // back deck
    deco(plane(8.6, 4.0, deckMat, -7.7, 0, -3.2, -Math.PI / 2)); // left deck
    deco(plane(9.2, 4.0, deckMat, 7.4, 0, -3.2, -Math.PI / 2));  // right deck

    // Recessed tiled pool basin (depth = 1.05m)
    var poolW = 6.2, poolD = 3.8, poolCX = -0.3, poolCZ = -3.2, depth = 1.05;
    deco(plane(poolW, poolD, tileMat, poolCX, -depth, poolCZ, -Math.PI / 2));
    deco(plane(poolW, depth, tileMat, poolCX, -depth / 2, poolCZ - poolD / 2));
    deco(plane(poolW, depth, tileMat, poolCX, -depth / 2, poolCZ + poolD / 2, 0, Math.PI));
    deco(plane(poolD, depth, tileMat, poolCX - poolW / 2, -depth / 2, poolCZ, 0, Math.PI / 2));
    deco(plane(poolD, depth, tileMat, poolCX + poolW / 2, -depth / 2, poolCZ, 0, -Math.PI / 2));

    // Coping stones bordering pool rim
    var copingMat = mat(0xe0ddd2, { roughness: 0.78 });
    deco(box(poolW + 0.5, 0.14, 0.34, copingMat, poolCX, 0.07, poolCZ + poolD / 2 + 0.12));
    deco(box(poolW + 0.5, 0.14, 0.34, copingMat, poolCX, 0.07, poolCZ - poolD / 2 - 0.12));
    deco(box(0.34, 0.14, poolD + 0.5, copingMat, poolCX - poolW / 2 - 0.12, 0.07, poolCZ));
    deco(box(0.34, 0.14, poolD + 0.5, copingMat, poolCX + poolW / 2 + 0.12, 0.07, poolCZ));

    // Low Mediterranean balustrade wall along the back courtyard edge (leaving the sky wide open!)
    deco(box(18, 1.35, 0.45, stuccoMat, 0, 0.68, -7.2));
    deco(box(18.4, 0.16, 0.62, copingMat, 0, 1.42, -7.2));
    deco(box(0.55, 3.8, 12.0, stuccoMat, -7.6, 1.9, -1.6)); // left courtyard wall for valve piping

    // Animated Translucent Pool Water + Caustics Shimmer (physically lowers when drained!)
    var pGeo = new THREE.PlaneGeometry(poolW - 0.06, poolD - 0.06, 18, 12);
    pGeo.rotateX(-Math.PI / 2);
    var pBaseY = new Float32Array(pGeo.attributes.position.count);
    var pWaterMat = mat(0x4cb5c9, {
      roughness: 0.12, metalness: 0.25,
      bumpMap: TexLib.waterBump(3, 2), bumpScale: 0.06,
      transparent: true, opacity: 0.82
    });
    var poolWater = new THREE.Mesh(pGeo, pWaterMat);
    poolWater.position.set(poolCX, -0.14, poolCZ);
    deco(poolWater);
    O._poolWater = poolWater;
    animatedWater.push({ mesh: poolWater, geo: pGeo, baseY: pBaseY, mat: pWaterMat, amp: 0.025, speed: 1.7 });

    var causticsPlane = plane(poolW - 0.15, poolD - 0.15, new THREE.MeshBasicMaterial({
      map: TexLib.caustics(3, 2),
      transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false
    }), poolCX, -depth + 0.03, poolCZ, -Math.PI / 2);
    deco(causticsPlane);
    O._poolCaustics = causticsPlane;

    // Floating Ring Buoy inside pool (lowers with water!)
    var floatRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.13, 12, 22), mat(0xe86b52, { roughness: 0.55 }));
    floatRing.rotation.x = Math.PI / 2;
    floatRing.position.set(-1.5, -0.12, -2.5);
    deco(shadows(floatRing));
    O._floatRing = floatRing;

    // Cast-Iron Red Drain Valve & Copper Pipe Manifold (left wall)
    var pipeMat = mat(0x7c6a58, { map: TexLib.rustMetal(1, 1), metalness: 0.68, roughness: 0.48 });
    var pipeV = cyl(0.14, 0.14, 1.8, pipeMat, -5.8, 0.9, -5.2, 14);
    var pipeH = cyl(0.12, 0.12, 1.9, pipeMat, -6.7, 1.65, -5.2, 14); pipeH.rotation.z = Math.PI / 2;
    var wheelG = new THREE.Group();
    wheelG.position.set(-5.8, 1.65, -4.82);
    var wheelMat = mat(0xc64136, { metalness: 0.45, roughness: 0.42 });
    wheelG.add(new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.07, 10, 22), wheelMat));
    for (var spk = 0; spk < 4; spk++) {
      var bar = box(0.84, 0.06, 0.06, wheelMat, 0, 0, 0);
      bar.rotation.z = (spk / 4) * Math.PI;
      wheelG.add(bar);
    }
    wheelG.add(cyl(0.11, 0.11, 0.16, pipeMat, 0, 0, -0.06, 12));
    deco(pipeV); deco(pipeH); add(wheelG);
    O._valveWheel = wheelG;
    P('valve', 'obj_valve', [wheelG.children[0], wheelG.children[1], pipeV]);

    // Recessed Iron Drain Grate on Pool Floor + Gold Coin beneath
    var gratePivot = new THREE.Group();
    gratePivot.position.set(1.3, -depth + 0.05, -4.0);
    var grateMat = mat(0x6d7574, { metalness: 0.72, roughness: 0.48 });
    var grateRim = box(0.98, 0.06, 0.72, grateMat, 0.49, 0, 0);
    gratePivot.add(grateRim);
    for (var sl = 0; sl < 5; sl++) {
      gratePivot.add(box(0.06, 0.07, 0.62, mat(0x2d3436), 0.14 + sl * 0.18, 0.01, 0));
    }
    var coinProp = cyl(0.16, 0.16, 0.04, mat(0xe6be4c, { metalness: 0.9, roughness: 0.22, emissive: 0x4a3506 }), 1.75, -depth + 0.06, -4.0, 18);
    coinProp.visible = false;
    add(gratePivot); deco(coinProp);
    O._gratePivot = gratePivot;
    O._coinProp = coinProp;
    P('grate', 'obj_grate', [grateRim]);

    // Mediterranean Pool House Cabana (right side)
    var phG = new THREE.Group();
    phG.position.set(5.4, 0, -4.5);
    phG.rotation.y = -0.22;
    var phWall = mat(0xcfd4cc, { map: TexLib.plaster(2, 1.5), roughness: 0.86 });
    var phBody = box(2.8, 2.55, 2.1, phWall, 0, 1.28, 0);
    var phIn = box(2.3, 2.2, 1.7, mat(0x161e22), 0, 1.15, 0.18);
    var phRoof = box(3.2, 0.24, 2.5, mat(0x4b747e, { roughness: 0.7 }), 0, 2.66, 0.06);
    // Striped turquoise-white awning
    var awning = box(2.9, 0.08, 0.85, mat(0x458b94, { roughness: 0.85 }), 0, 2.38, 1.38);
    awning.rotation.x = 0.34;
    var phDoorPivot = new THREE.Group();
    phDoorPivot.position.set(-0.58, 0.04, 1.08);
    var phDoor = box(1.16, 2.08, 0.10, mat(0x3a646e, { map: TexLib.wood(1, 2), roughness: 0.72 }), 0.58, 1.04, 0);
    var phKnob = sph(0.07, mat(0xd8b060, { metalness: 0.82 }), 0.98, 1.04, 0.10, 10, 8);
    phDoorPivot.add(phDoor, phKnob);
    // Wooden Oar inside poolhouse
    var oarG = new THREE.Group();
    oarG.position.set(0.25, 0.96, 0.62); oarG.rotation.z = -0.18;
    var oarShaft = cyl(0.038, 0.042, 1.75, mat(0xba8a52, { map: TexLib.wood(1, 1) }), 0, 0, 0, 10);
    var oarBlade = box(0.24, 0.62, 0.04, mat(0xba8a52, { map: TexLib.wood(1, 1) }), 0, -0.78, 0);
    oarG.add(oarShaft, oarBlade); oarG.visible = false;
    var phLight = new THREE.PointLight(0xffd288, 0.15, 6.0);
    phLight.position.set(0, 1.85, 0.65);
    phG.add(phBody, phIn, phRoof, awning, phDoorPivot, oarG, phLight);
    add(phG);
    O._poolDoor = phDoorPivot;
    O._oarProp = oarG;
    O._phLight = phLight;
    P('poolhouse', 'obj_poolhouse', [phBody, phDoor, phKnob, awning]);

    // Stainless Steel Pool Ladder
    var chrome = mat(0xd8e0e0, { metalness: 0.88, roughness: 0.2 });
    deco(cyl(0.042, 0.042, 1.95, chrome, -2.1, -0.05, -1.42, 10));
    deco(cyl(0.042, 0.042, 1.95, chrome, -1.35, -0.05, -1.42, 10));
    for (var rl = 0; rl < 4; rl++) deco(box(0.78, 0.06, 0.12, chrome, -1.725, -0.82 + rl * 0.34, -1.42));

    // Decorative seaside parasol & lounger
    deco(cyl(0.05, 0.06, 2.6, mat(0x886844), -5.6, 1.3, -1.4, 10));
    var parasol = new THREE.Mesh(new THREE.ConeGeometry(1.45, 0.52, 8), mat(0xca7352, { roughness: 0.85, side: THREE.DoubleSide }));
    parasol.position.set(-5.6, 2.55, -1.4); parasol.rotation.z = -0.14; deco(shadows(parasol));

    addParticles(30, [-7, 0.4, -7], [7, 4.2, 2], 0xf0fafc, 0.14, 0.28, 0.04, 0.16);

    exitWaypoint(-3.4, 1.9, 'go_restaurant', 'loc_restaurant', 'RESTAURANT');
    exitWaypoint(3.4, 1.9, 'go_boathouse', 'loc_boathouse', 'BOAT HOUSE');
  }

  /* ==============================================================
     6. MACHINE ROOM — Industrial Subterranean Powerhouse
     ============================================================== */
  function buildMachine() {
    configureLights({
      sky: 0x3b4d52, ground: 0x222624, hemi: 0.44,
      ambient: 0x455458, ambientInt: 0.32,
      sun: 0xffb878, sunInt: 0.65, sunPos: [4, 7, 5],
      fill: 0x427c8c, fillInt: 0.30, fillPos: [-6, 3, 2]
    });
    indoorShell({
      bg: 0x12171a,
      floorMap: TexLib.rustMetal(4, 3), floorBump: TexLib.metalBump(4, 3), floorRough: 0.56, floorMetal: 0.48,
      wallMap: TexLib.concrete(3, 1.6), wallBump: TexLib.concreteBump(3, 1.6),
      trimColor: 0x353c3c, ceilColor: 0x1c2224
    });

    addLampFixture(0, 4.75, -3.5, 0xffaa62, 1.05, 18, 'cage');
    addParticles(44, [-6.5, 0.3, -5.8], [6.5, 4.8, 1.5], 0xcce2e6, 0.11, 0.34, 0.06, 0.09);

    // Hazard stripe floor apron around generator
    deco(plane(4.4, 2.8, mat(0xffffff, { map: TexLib.hazardStripe(), roughness: 0.72 }), 1.2, 0.02, -4.6, -Math.PI / 2));

    // Heavy Overhead Industrial Pipe Network + Pressure Gauges
    var pipeMat = mat(0x7c8682, { map: TexLib.rustMetal(2, 1), metalness: 0.68, roughness: 0.44 });
    var copperMat = mat(0xa86c48, { metalness: 0.75, roughness: 0.38 });
    for (var q = 0; q < 3; q++) {
      var hp = cyl(0.14 - q * 0.02, 0.14 - q * 0.02, 14.5, q === 1 ? copperMat : pipeMat, 0, 4.7 - q * 0.42, -6.12, 12);
      hp.rotation.z = Math.PI / 2; deco(hp);
    }
    // Vertical pipe conduits on left/right walls
    deco(cyl(0.11, 0.11, 5.2, copperMat, -2.4, 2.6, -6.12, 12));
    deco(cyl(0.11, 0.11, 5.2, pipeMat, 4.6, 2.6, -6.12, 12));

    // Wall-Mounted Steel Fuse Box with 3 Luminous Ceramic Fuse Slots
    var fbG = new THREE.Group();
    fbG.position.set(-4.8, 2.25, -5.98);
    var fbCase = box(2.1, 1.65, 0.42, mat(0x556266, { map: TexLib.rustMetal(1, 1), metalness: 0.62, roughness: 0.45 }), 0, 0, 0);
    var fbRecess = box(1.84, 1.36, 0.12, mat(0x1e2426, { roughness: 0.85 }), 0, 0, 0.18);
    var fbDoor = box(0.10, 1.56, 0.88, mat(0x4b565a, { metalness: 0.6 }), -1.08, 0, 0.56);
    var slotCols = [0xdc4238, 0x3a84cc, 0xe8c838];
    var slots = [], fuseLights = [];
    var fuseHits = [fbCase, fbDoor];
    for (var i = 0; i < 3; i++) {
      var sx = -0.58 + i * 0.58;
      var clipTop = box(0.28, 0.12, 0.12, copperMat, sx, 0.36, 0.26);
      var clipBot = box(0.28, 0.12, 0.12, copperMat, sx, -0.36, 0.26);
      var slotTube = cyl(0.12, 0.12, 0.62, mat(slotCols[i], { emissive: 0x000000, roughness: 0.3, metalness: 0.2 }), sx, 0, 0.28, 14);
      var bulbInd = sph(0.075, mat(slotCols[i], { emissive: 0x000000, roughness: 0.2 }), sx, 0.54, 0.25, 10, 8);
      fbG.add(clipTop, clipBot, slotTube, bulbInd);
      slots.push({ tube: slotTube, ind: bulbInd, color: slotCols[i] });
      fuseHits.push(slotTube);
    }
    var fbGlow = new THREE.PointLight(0x90e8ff, 0, 4.5);
    fbGlow.position.set(0, 0, 0.9);
    fbG.add(fbCase, fbRecess, fbDoor, fbGlow);
    add(fbG);
    O._fuseSlots = slots;
    O._fuseGlow = fbGlow;
    P('fusebox', 'obj_fusebox', fuseHits);

    // Banded Wooden Supply Crate (contains brass Crank handle)
    var crateG = new THREE.Group();
    crateG.position.set(5.2, 0, -2.3);
    crateG.rotation.y = -0.28;
    var crateMat = mat(0x947047, { map: TexLib.wood(1, 1), bumpMap: TexLib.woodBump(1, 1), roughness: 0.85 });
    var crateBody = box(1.24, 1.02, 1.18, crateMat, 0, 0.51, 0);
    var strapM = mat(0x3a4042, { metalness: 0.72, roughness: 0.5 });
    crateG.add(crateBody);
    crateG.add(box(1.28, 0.10, 1.22, strapM, 0, 0.14, 0));
    crateG.add(box(1.28, 0.10, 1.22, strapM, 0, 0.88, 0));
    var crankProp = new THREE.Group();
    crankProp.position.set(0, 1.10, 0);
    var brass = mat(0xd8b260, { metalness: 0.84, roughness: 0.28 });
    crankProp.add(box(0.54, 0.09, 0.09, brass, 0, 0, 0));
    crankProp.add(cyl(0.05, 0.05, 0.24, mat(0x523420), 0.25, 0.12, 0, 10));
    crankProp.visible = false;
    crateG.add(crankProp);
    add(crateG);
    O._crankProp = crankProp;
    P('crate', 'obj_crate', [crateBody]);

    // Heavy Marine Diesel Generator with Spinning Flywheel & Status Beacon
    var genG = new THREE.Group();
    genG.position.set(1.2, 0, -4.6);
    var genBase = box(2.9, 0.26, 1.85, mat(0x2a3234, { metalness: 0.65 }), 0, 0.13, 0);
    var genBody = box(2.55, 1.42, 1.48, mat(0x3c635c, { map: TexLib.rustMetal(2, 1), bumpMap: TexLib.metalBump(2, 1), metalness: 0.55, roughness: 0.46 }), 0, 0.96, 0);
    var genHead = box(1.9, 0.36, 1.1, mat(0x2c4a46, { metalness: 0.6 }), -0.1, 1.82, 0);
    var radiator = box(0.18, 1.1, 1.15, mat(0x262c2e, { metalness: 0.7 }), 1.28, 0.98, 0);
    // Spinning Flywheel on left side
    var flywheel = new THREE.Group();
    flywheel.position.set(-1.32, 0.98, 0);
    flywheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.08, 10, 22), mat(0x889496, { metalness: 0.8, roughness: 0.3 })));
    flywheel.children[0].rotation.y = Math.PI / 2;
    flywheel.add(box(0.08, 0.84, 0.10, mat(0x6e787a, { metalness: 0.75 }), 0, 0, 0));
    flywheel.add(box(0.08, 0.10, 0.84, mat(0x6e787a, { metalness: 0.75 }), 0, 0, 0));
    // Exhaust pipe going up into ceiling conduit
    var exhaust = cyl(0.14, 0.16, 3.2, pipeMat, 0.75, 3.25, -0.35, 14);
    var fuelCap = cyl(0.14, 0.14, 0.12, mat(0xc44234, { roughness: 0.45 }), -0.7, 2.04, 0.25, 12);
    // Control Panel & Status LED
    var ctrlPanel = box(0.78, 0.62, 0.12, mat(0x22282a, { metalness: 0.5 }), -0.45, 1.12, 0.78);
    var genLedMat = mat(0xff4a32, { emissive: 0xcc2410, emissiveIntensity: 1.8, roughness: 0.2 });
    var genLed = sph(0.11, genLedMat, -0.64, 1.24, 0.86, 12, 10);
    var genGlow = new THREE.PointLight(0xff4a32, 0.6, 5.0);
    genGlow.position.set(-0.64, 1.24, 1.15);
    genG.add(genBase, genBody, genHead, radiator, flywheel, exhaust, fuelCap, ctrlPanel, genLed, genGlow);
    add(genG);
    O._genGroup = genG;
    O._genFlywheel = flywheel;
    O._genLed = genLed;
    O._genGlow = genGlow;
    P('generator', 'obj_generator', [genBody, genHead, ctrlPanel, genLed, exhaust]);

    exitWaypoint(-2.8, 1.9, 'go_lobby', 'loc_lobby', 'LOBBY');
    exitWaypoint(2.8, 1.9, 'go_boathouse', 'loc_boathouse', 'BOAT HOUSE');
  }

  /* ==============================================================
     7. BOATHOUSE — Open-Water Timber Pier & Hanging Rescue Launch
     ============================================================== */
  function buildBoathouse() {
    configureLights({
      sky: 0x84aeb8, ground: 0x3b484c, hemi: 0.74,
      ambient: 0x627c84, ambientInt: 0.32,
      sun: 0xffd5a2, sunInt: 1.15, sunPos: [6, 9, 4],
      fill: 0x4ca0b8, fillInt: 0.42, fillPos: [-6, 3, -2]
    });
    addOutdoorSky('boathouse', 0x5c7e88, 16, 44);

    // Animated seawater filling the boat slip & stretching out to the misty harbor!
    addOcean(-9.5, 24, -0.10, 8, -4.5, 4.2);

    var dockWood = mat(0x94795a, { map: TexLib.wood(3, 2), bumpMap: TexLib.woodBump(3, 2), bumpScale: 0.045, roughness: 0.84 });
    var beamWood = mat(0x523f2e, { map: TexLib.woodDark(2, 1), roughness: 0.88 });

    // Wooden U-shaped pier flanking the central boat slip
    deco(box(16, 0.24, 3.6, dockWood, 0, 0.08, 1.4));     // front walkway
    deco(box(4.8, 0.24, 9.5, dockWood, -5.6, 0.08, -4.4)); // left pier
    deco(box(4.8, 0.24, 9.5, dockWood, 5.6, 0.08, -4.4));  // right pier

    // Barnacled timber dock pilings & boathouse roof trusses framing the open sea arch!
    var pileXs = [-7.6, -3.4, 3.4, 7.6];
    for (var p = 0; p < pileXs.length; p++) {
      deco(cyl(0.20, 0.24, 5.4, beamWood, pileXs[p], 2.2, -7.2, 10));
      deco(cyl(0.20, 0.24, 5.4, beamWood, pileXs[p], 2.2, -1.2, 10));
    }
    // Overhead boathouse roof beams framing top of view
    deco(box(16.2, 0.34, 0.38, beamWood, 0, 4.85, -7.2));
    deco(box(16.2, 0.34, 0.38, beamWood, 0, 4.85, -1.2));
    deco(box(0.32, 0.32, 7.0, beamWood, -7.6, 4.85, -4.2));
    deco(box(0.32, 0.32, 7.0, beamWood, 7.6, 4.85, -4.2));

    // Warm hanging marine lantern over the slip
    addLampFixture(-3.0, 4.2, -3.0, 0xffcc7e, 1.05, 14, 'cage');

    // Heavy Timber & Steel Winch Gantry + Rotating Pulley Drum + Hoist Cables
    var steelMat = mat(0x5d6a70, { map: TexLib.rustMetal(1, 1), metalness: 0.72, roughness: 0.42 });
    deco(box(0.28, 4.3, 0.28, beamWood, -2.4, 2.15, -3.2));
    deco(box(0.28, 4.3, 0.28, beamWood, 2.4, 2.15, -3.2));
    deco(box(5.4, 0.30, 0.36, steelMat, 0, 4.22, -3.2));
    var drumG = new THREE.Group();
    drumG.position.set(0, 3.85, -3.2);
    var drumMesh = cyl(0.34, 0.34, 1.25, steelMat, 0, 0, 0, 18); drumMesh.rotation.z = Math.PI / 2;
    var gearWheel = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.06, 8, 16), mat(0xc49c4e, { metalness: 0.8, roughness: 0.35 }));
    gearWheel.rotation.y = Math.PI / 2; gearWheel.position.x = 0.72;
    drumG.add(drumMesh, gearWheel);
    add(drumG);
    O._winchDrum = drumG;
    P('winch', 'obj_winch', [drumMesh, gearWheel]);

    // Twin vertical steel hoist cables (stretch dynamically as boat lowers!)
    var cableMat = mat(0x3a4246, { metalness: 0.8, roughness: 0.35 });
    var cableL = cyl(0.025, 0.025, 1.0, cableMat, -0.8, 3.0, -3.2, 6);
    var cableR = cyl(0.025, 0.025, 1.0, cableMat, 0.8, 3.0, -3.2, 6);
    deco(cableL); deco(cableR);
    O._cableL = cableL; O._cableR = cableR;

    // Detailed Wooden Rescue Boat suspended in gantry
    var boatObj = makeBoatMesh();
    var boatG = boatObj.group;
    boatG.position.set(0, 2.05, -3.2);
    add(boatG);
    O._boat = boatG;
    P('boat', 'obj_boat', boatObj.hits);

    // Brass Padlock prop attached to boat bow
    var boatLock = box(0.20, 0.22, 0.12, mat(0xdcb45a, { metalness: 0.85, roughness: 0.25, emissive: 0x3a2806 }), 1.55, 0.45, 0);
    boatG.add(boatLock);
    O._boatLockProp = boatLock;

    // Weathered Steel Locker (left pier, holds red Gasoline Can)
    var lkG = new THREE.Group();
    lkG.position.set(-5.6, 0.20, -4.6);
    lkG.rotation.y = 0.34;
    var lkBody = box(1.55, 2.15, 0.85, mat(0x58686e, { map: TexLib.rustMetal(1, 2), metalness: 0.58, roughness: 0.48 }), 0, 1.08, 0);
    var lkIn = box(1.36, 1.96, 0.68, mat(0x182024), 0, 1.08, 0.10);
    var lkDoorPivot = new THREE.Group();
    lkDoorPivot.position.set(-0.72, 0.05, 0.44);
    var lkDoor = box(1.44, 2.02, 0.06, mat(0x4a5b62, { map: TexLib.metal(1, 2), metalness: 0.6 }), 0.72, 1.01, 0);
    var lkHandle = box(0.06, 0.26, 0.08, mat(0xc8a454, { metalness: 0.8 }), 1.28, 1.05, 0.06);
    lkDoorPivot.add(lkDoor, lkHandle);
    // Red Fuel Can inside locker
    var fuelG = new THREE.Group();
    fuelG.position.set(0.06, 0.42, 0.24);
    fuelG.add(box(0.46, 0.62, 0.28, mat(0xcc3a2e, { roughness: 0.42, metalness: 0.25 }), 0, 0, 0));
    fuelG.add(cyl(0.04, 0.05, 0.22, mat(0xd8b43c), 0.14, 0.40, 0, 8));
    fuelG.visible = false;
    lkG.add(lkBody, lkIn, lkDoorPivot, fuelG);
    add(lkG);
    O._lockerDoor = lkDoorPivot;
    O._fuelProp = fuelG;
    P('locker', 'obj_locker', [lkBody, lkDoor, lkHandle]);

    // Weathered Boat Maintenance Shed (right pier)
    var shedG = new THREE.Group();
    shedG.position.set(5.6, 0.20, -4.8);
    shedG.rotation.y = -0.32;
    var shedBody = box(2.4, 2.1, 1.65, mat(0x7d684f, { map: TexLib.driftwood(2, 2), bumpMap: TexLib.woodBump(2, 2), roughness: 0.88 }), 0, 1.05, 0);
    var shedRoof = box(2.7, 0.14, 1.95, steelMat, 0, 2.18, 0); shedRoof.rotation.x = 0.12;
    var paintCan = cyl(0.14, 0.14, 0.28, mat(0x468ca2, { metalness: 0.4 }), -0.7, 0.14, 1.05, 12);
    var ropeCoil = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.06, 8, 16), mat(0xb69c6d, { roughness: 0.94 }));
    ropeCoil.rotation.x = Math.PI / 2; ropeCoil.position.set(0.65, 0.08, 1.02);
    shedG.add(shedBody, shedRoof, paintCan, ropeCoil);
    add(shedG);
    P('shed', 'obj_shed', [shedBody, shedRoof]);

    addParticles(32, [-8, 0.4, -10], [8, 4.4, 2], 0xdcf0f4, 0.15, 0.30, 0.04, 0.18);

    exitWaypoint(-4.0, 1.9, 'go_pool', 'loc_pool', 'POOL');
    exitWaypoint(0.0, 1.9, 'go_harbor', 'loc_harbor', 'HARBOR');
    exitWaypoint(4.0, 1.9, 'go_machine', 'loc_machine', 'MACHINE');
  }

  /* ==============================================================
     8. HARBOR GATE — Dramatic Post-Storm Sea Exit & Twin Floodgates
     ============================================================== */
  function buildHarbor() {
    configureLights({
      sky: 0x86aebc, ground: 0x424a4a, hemi: 0.80,
      ambient: 0x6c8692, ambientInt: 0.30,
      sun: 0xffc688, sunInt: 1.42, sunPos: [2, 8, -10],
      fill: 0x62a4bc, fillInt: 0.45, fillPos: [-6, 4, 6]
    });
    addOutdoorSky('harbor', 0x69909c, 18, 48);

    // Wide open ocean stretching past the floodgates toward the golden horizon!
    addOcean(-11.5, 28, -0.10, 10, -4.2, 6.0);

    var concMat = mat(0x888f8a, { map: TexLib.concrete(2, 2), bumpMap: TexLib.concreteBump(2, 2), bumpScale: 0.06, roughness: 0.88 });
    var steelGateMat = mat(0x5d6e74, { map: TexLib.rustMetal(2, 2), bumpMap: TexLib.metalBump(2, 2), metalness: 0.65, roughness: 0.42 });
    var hazMat = mat(0xffffff, { map: TexLib.hazardStripe(), roughness: 0.65 });
    var plankMat = mat(0x947a5a, { map: TexLib.wood(2, 1), bumpMap: TexLib.woodBump(2, 1), roughness: 0.85 });

    // Concrete sea-wall piers flanking the harbor channel
    deco(box(5.6, 1.8, 12.0, concMat, -6.4, 0.65, -2.5));
    deco(box(5.6, 1.8, 12.0, concMat, 6.4, 0.65, -2.5));

    // Towering concrete gate pillars + steel header beam with "HARBOR GATE" sign
    deco(box(0.92, 5.2, 1.15, concMat, -3.55, 2.5, -5.8));
    deco(box(0.92, 5.2, 1.15, concMat, 3.55, 2.5, -5.8));
    deco(box(8.1, 0.56, 0.82, steelGateMat, 0, 5.15, -5.8));
    deco(plane(5.2, 1.15, mat(0xffffff, { map: TexLib.harborSign(), roughness: 0.6 }), 0, 5.22, -5.36));

    // Twin Heavy Steel Floodgate Leaves (smoothly slide apart when gateOpen!)
    function makeGateLeaf(side) {
      var g = new THREE.Group();
      var body = box(3.05, 4.4, 0.34, steelGateMat, 0, 2.2, 0);
      var hBar1 = box(3.08, 0.24, 0.42, mat(0x465256, { metalness: 0.7 }), 0, 3.5, 0);
      var hBar2 = box(3.08, 0.24, 0.42, mat(0x465256, { metalness: 0.7 }), 0, 1.3, 0);
      var strip = box(3.06, 0.36, 0.38, hazMat, 0, 0.52, 0);
      g.add(body, hBar1, hBar2, strip);
      g.position.set(side * 1.56, 0, -5.8);
      return g;
    }
    var gateL = makeGateLeaf(-1);
    var gateR = makeGateLeaf(1);
    add(gateL); add(gateR);
    O._gateL = gateL; O._gateR = gateR;

    // Gate Status Beacon Lamp atop right pillar
    var beaconMat = mat(0xff422e, { emissive: 0xcc2010, emissiveIntensity: 1.8 });
    var beacon = sph(0.18, beaconMat, 3.55, 5.38, -5.8, 12, 10);
    var beaconLight = new THREE.PointLight(0xff422e, 0.9, 8.0);
    beaconLight.position.set(3.55, 5.5, -5.3);
    deco(beacon); deco(beaconLight);
    O._harborBeacon = beacon; O._harborBeaconLight = beaconLight;

    // Maritime Keypad Pedestal mounted on right pier edge
    var kpG = new THREE.Group();
    kpG.position.set(2.85, 0, -3.5);
    kpG.rotation.y = -0.35;
    var kpPost = cyl(0.09, 0.11, 1.55, mat(0x3c464a, { metalness: 0.7 }), 0, 0.78, 0, 12);
    var kpBox = box(0.66, 0.88, 0.24, mat(0x283236, { map: TexLib.metal(1, 1), metalness: 0.6 }), 0, 1.72, 0);
    var kpScreen = box(0.46, 0.18, 0.04, mat(0x14282c, { emissive: 0x164246 }), 0, 1.96, 0.13);
    var kpLight = sph(0.085, mat(0xff4a32, { emissive: 0xcc2010, emissiveIntensity: 1.7 }), 0.22, 2.08, 0.14, 10, 8);
    kpG.add(kpPost, kpBox, kpScreen, kpLight);
    add(kpG);
    O._kpLight = kpLight;
    P('keypad', 'obj_keypad', [kpBox, kpScreen, kpLight, kpPost]);

    // Timber Boarding Dock Planks + Iron Mooring Bollards
    for (var i = 0; i < 9; i++) {
      deco(box(7.8, 0.14, 0.56, plankMat, 0, 0.12, -0.3 + i * 0.62));
    }
    var bollardMat = mat(0x3a4244, { metalness: 0.78, roughness: 0.4 });
    deco(cyl(0.14, 0.18, 0.54, bollardMat, -2.9, 0.44, 0.2, 12));
    deco(cyl(0.14, 0.18, 0.54, bollardMat, 2.9, 0.44, 0.2, 12));

    // Prepared Rescue Boat bobbing beside the dock (appears when winchLowered && boatUnlocked!)
    var bObj = makeBoatMesh();
    var boardBoat = bObj.group;
    boardBoat.rotation.y = Math.PI / 2; // bow pointing straight through the harbor gate!
    boardBoat.position.set(-1.1, 0.24, -2.1);
    boardBoat.visible = false;
    add(boardBoat);
    O._boardBoat = boardBoat;

    var dockMark = box(2.8, 0.12, 0.34, mat(0xd8b24c, { metalness: 0.75, roughness: 0.35, emissive: 0x3b2c06 }), -1.1, 0.22, -0.45);
    deco(dockMark);
    var dockHits = bObj.hits.concat([dockMark]);
    P('dock', 'obj_dock', dockHits);

    // Distant Misty Lighthouse on Horizon Headland (sweeping warm glow)
    deco(cyl(0.28, 0.48, 3.6, mat(0xd8d2c2, { fog: true }), -11.5, 1.8, -22, 12));
    var lhLamp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: TexLib.glowSprite(), color: 0xffe4a0, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending
    }));
    lhLamp.position.set(-11.5, 3.8, -22); lhLamp.scale.set(2.4, 2.4, 1);
    deco(lhLamp); O._lhLamp = lhLamp;

    addParticles(38, [-9, 0.4, -10], [9, 4.8, 3], 0xffe8c6, 0.16, 0.32, 0.04, 0.24);

    exitWaypoint(3.9, 1.9, 'go_boathouse', 'loc_boathouse', 'BOAT HOUSE');
  }

  var BUILDERS = {
    beach: buildBeach, lobby: buildLobby, room: buildRoom,
    restaurant: buildRestaurant, pool: buildPool, machine: buildMachine,
    boathouse: buildBoathouse, harbor: buildHarbor
  };

  /* -------------------- Lifecycle & Input -------------------- */
  G.init = function (canvas) {
    canvasEl = canvas;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch (e) { G.supported = false; return false; }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
    if (THREE.ACESFilmicToneMapping) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
    }

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 130);
    camera.position.copy(camBasePos);
    camera.lookAt(camBaseLook);

    hemi = new THREE.HemisphereLight(0x9ecce0, 0x70604c, 0.8);
    scene.add(hemi);
    ambient = new THREE.AmbientLight(0x90a8b2, 0.32);
    scene.add(ambient);
    sun = new THREE.DirectionalLight(0xffe0b2, 1.25);
    sun.position.set(8, 11, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 36;
    sun.shadow.camera.left = -11;
    sun.shadow.camera.right = 11;
    sun.shadow.camera.top = 9;
    sun.shadow.camera.bottom = -7;
    sun.shadow.bias = -0.0008;
    scene.add(sun);

    fillLight = new THREE.DirectionalLight(0x6ba8c2, 0.35);
    fillLight.position.set(-8, 4, 4);
    scene.add(fillLight);

    world = new THREE.Group();
    scene.add(world);
    clockObj = new THREE.Clock();

    var ray = new THREE.Raycaster();
    var ndc = new THREE.Vector2();
    function pick(cx, cy) {
      var r = canvas.getBoundingClientRect();
      ndc.x = ((cx - r.left) / r.width) * 2 - 1;
      ndc.y = -((cy - r.top) / r.height) * 2 + 1;
      ray.setFromCamera(ndc, camera);
      var hits = ray.intersectObjects(clickables, false);
      for (var i = 0; i < hits.length; i++) {
        // skip invisible objects (e.g. hidden coconut before palm is shaken)
        var obj = hits[i].object;
        var vis = true;
        var p = obj;
        while (p) { if (!p.visible) { vis = false; break; } p = p.parent; }
        if (vis && obj.userData.hitId) return { id: obj.userData.hitId, x: cx, y: cy };
      }
      return { id: null, x: cx, y: cy };
    }

    // Smooth drag-to-look + crisp click/tap disambiguation
    var ptrDown = false, ptrId = null, downX = 0, downY = 0, lastX = 0, lastY = 0, dragged = false;

    canvas.addEventListener('pointerdown', function (ev) {
      if (!G.ready) return;
      ptrDown = true; ptrId = ev.pointerId;
      downX = lastX = ev.clientX;
      downY = lastY = ev.clientY;
      dragged = false;
    });

    canvas.addEventListener('pointermove', function (ev) {
      if (!G.ready) return;
      var r = canvas.getBoundingClientRect();
      if (ev.pointerType !== 'touch') {
        mouseNdcX = ((ev.clientX - r.left) / r.width) * 2 - 1;
        mouseNdcY = -((ev.clientY - r.top) / r.height) * 2 + 1;
      }

      if (ptrDown && ev.pointerId === ptrId) {
        var dx = ev.clientX - lastX;
        var dy = ev.clientY - lastY;
        if (!dragged && Math.hypot(ev.clientX - downX, ev.clientY - downY) > 8) dragged = true;
        if (dragged) {
          targetYaw = Math.max(-0.22, Math.min(0.22, targetYaw - dx * 0.0014));
          targetPitch = Math.max(-0.10, Math.min(0.10, targetPitch + dy * 0.0011));
        }
        lastX = ev.clientX; lastY = ev.clientY;
        return;
      }

      if (ev.pointerType === 'touch') return;
      var res = pick(ev.clientX, ev.clientY);
      if (res.id !== hovered) {
        if (hovered) hl(hovered, false);
        hovered = res.id;
        if (hovered) hl(hovered, true);
        canvas.style.cursor = hovered ? 'pointer' : 'grab';
      }
      G.onHover(hovered, res.x, res.y);
    });

    function endPointer(ev) {
      if (!ptrDown || ev.pointerId !== ptrId) return;
      ptrDown = false; ptrId = null;
      if (!dragged && G.ready) {
        var res = pick(ev.clientX, ev.clientY);
        if (G.onClickFX) G.onClickFX(ev.clientX, ev.clientY, !!res.id);
        if (res.id) {
          G.pulse(res.id);
          G.onInteract(res.id);
        }
      }
    }
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', function () { ptrDown = false; ptrId = null; });
    canvas.addEventListener('pointerleave', function () {
      ptrDown = false; ptrId = null;
      if (hovered) hl(hovered, false);
      hovered = null; G.onHover(null, 0, 0);
      mouseNdcX = 0; mouseNdcY = 0;
    });

    G.setLocation('beach');
    G.ready = true;
    resize();
    animate();
    return true;
  };

  function hl(id, on) {
    var meshes = H[id];
    if (!meshes) return;
    for (var i = 0; i < meshes.length; i++) {
      var m = meshes[i];
      if (!m.material || !m.material.emissive) continue;
      if (on) {
        m.material.emissive.setHex(0x2e6472);
        m.material.emissiveIntensity = 1.05;
      } else {
        if (m.userData.baseEmissive) m.material.emissive.copy(m.userData.baseEmissive);
        if (m.userData.baseEmissiveIntensity !== undefined) m.material.emissiveIntensity = m.userData.baseEmissiveIntensity;
      }
    }
  }

  G.setLocation = function (loc) {
    if (!BUILDERS[loc]) loc = 'beach';
    curLoc = loc;
    clearWorld();
    BUILDERS[loc]();
    targetYaw = 0; targetPitch = 0;
    camEntry = 0;
    resize();
    if (G._lastState) G.applyState(G._lastState, true);
  };
  G.getLocation = function () { return curLoc; };

  G.applyState = function (s, snap) {
    var prev = G._lastState ? G._lastState.flags : null;
    G._lastState = s;
    var f = s.flags;
    function vis(obj, on) {
      if (!obj) return;
      if (Array.isArray(obj)) { for (var i = 0; i < obj.length; i++) if (obj[i]) obj[i].visible = !!on; }
      else obj.visible = !!on;
    }

    // Trigger palm shake animation on transition
    if (prev && !prev.palmShaken && f.palmShaken && !snap) anim.palmShake = 1.0;

    // Beach
    vis(O._coconut, curLoc === 'beach' && f.palmShaken && !f.coconutCracked);
    vis(O._cocoCracked, curLoc === 'beach' && f.coconutCracked);
    vis(O._rockMesh, curLoc === 'beach' && !f.rockTaken);
    vis(O._driftGlint, curLoc === 'beach' && !f.driftwoodSearched);
    vis(O._hutPadlock, curLoc === 'beach' && !f.hutOpen);
    vis(O._flashlight, curLoc === 'beach' && f.hutOpen && s.items.indexOf('flashlight') < 0);
    anim.cocoTargetY = f.palmShaken ? 0.25 : 3.3;
    anim.hutDoorTarget = f.hutOpen ? -1.85 : 0;
    if (O._hutLight) O._hutLight.intensity = f.hutOpen ? 1.15 : 0;

    // Lobby
    vis(O._noteDrawer, curLoc === 'lobby' && f.drawerOpen && s.items.indexOf('noteB') < 0);
    vis(O._plantGlint, curLoc === 'lobby' && !f.plantSearched);
    vis(O._boatKeyProp, curLoc === 'lobby' && f.safeOpen && s.items.indexOf('boatKey') < 0);
    anim.drawerZTarget = f.drawerOpen ? 0.56 : 0;
    anim.picRotTarget = f.safeOpen ? -1.95 : 0;
    anim.safeDoorTarget = f.safeOpen ? -1.8 : 0;
    if (O._evLight && O._evLight.material) {
      var evCol = f.generatorOn ? 0x5ae88a : 0xff6b3d;
      var evEm = f.generatorOn ? 0x26b858 : 0xcc3a10;
      O._evLight.material.color.setHex(evCol);
      O._evLight.material.emissive.setHex(evEm);
      O._evLight.userData.baseEmissive = new THREE.Color(evEm);
      if (O._evGlow) O._evGlow.color.setHex(evCol);
    }

    // Room
    anim.suitcaseLidTarget = f.suitcaseOpen ? -1.65 : 0;
    vis(O._plugProp, curLoc === 'room' && f.suitcaseOpen && s.items.indexOf('sparkPlug') < 0);
    vis(O._redFuseProp, curLoc === 'room' && f.suitcaseOpen && s.items.indexOf('fuseRed') < 0);
    if (O._mirrorMesh && O._mirrorMesh.material) {
      var mTex = TexLib.mirrorGlass(!!f.mirrorWiped);
      if (O._mirrorMesh.material.map !== mTex) {
        O._mirrorMesh.material.map = mTex;
        O._mirrorMesh.material.needsUpdate = true;
      }
    }
    if (O._cornerLight) O._cornerLight.intensity = f.cornerSearched ? 1.35 : 0;

    // Restaurant
    anim.shelfXTarget = f.bottlesSolved ? 1.45 : 0;
    vis(O._safeNoteProp, curLoc === 'restaurant' && f.bottlesSolved && s.items.indexOf('safeNote') < 0);
    vis(O._yellowFuseProp, curLoc === 'restaurant' && f.bottlesSolved && s.items.indexOf('fuseYellow') < 0);
    if (O._secretLight) O._secretLight.intensity = f.bottlesSolved ? 1.15 : 0;
    if (O._jukeFace && O._jukeFace.material) {
      var jTex = TexLib.jukeboxFace(!!f.generatorOn);
      if (O._jukeFace.material.map !== jTex) {
        O._jukeFace.material.map = jTex;
        O._jukeFace.material.needsUpdate = true;
      }
      var jEm = f.generatorOn ? 0x206878 : 0x000000;
      O._jukeFace.material.emissive.setHex(jEm);
      O._jukeFace.userData.baseEmissive = new THREE.Color(jEm);
    }
    if (O._jukeLight) O._jukeLight.intensity = f.generatorOn ? 1.3 : 0;

    // Pool
    anim.valveRotTarget = f.valveTurned ? 4.4 : 0;
    anim.poolYTarget = f.valveTurned ? -0.96 : -0.14;
    anim.poolOpacityTarget = f.valveTurned ? 0.34 : 0.82;
    anim.poolDoorTarget = f.poolhouseOpen ? -1.85 : 0;
    anim.grateRotTarget = f.grateOpen ? -1.45 : 0;
    if (O._poolCaustics) O._poolCaustics.material.opacity = f.valveTurned ? 0.10 : 0.42;
    vis(O._coinProp, curLoc === 'pool' && f.grateOpen && s.items.indexOf('coin') < 0);
    vis(O._oarProp, curLoc === 'pool' && f.poolhouseOpen && s.items.indexOf('oar') < 0);
    if (O._phLight) O._phLight.intensity = f.poolhouseOpen ? 1.45 : 0.15;

    // Machine Room
    if (O._fuseSlots) {
      var fKeys = ['red', 'blue', 'yellow'];
      var litCount = 0;
      for (var i = 0; i < 3; i++) {
        var on = !!(f.fuses && f.fuses[fKeys[i]]);
        if (on) litCount++;
        var slot = O._fuseSlots[i];
        var emCol = on ? slot.color : 0x000000;
        slot.tube.material.emissive.setHex(emCol);
        slot.tube.material.emissiveIntensity = on ? 1.15 : 0;
        slot.tube.userData.baseEmissive = new THREE.Color(emCol);
        slot.ind.material.emissive.setHex(emCol);
        slot.ind.material.emissiveIntensity = on ? 1.6 : 0;
      }
      if (O._fuseGlow) O._fuseGlow.intensity = litCount * 0.42;
    }
    vis(O._crankProp, curLoc === 'machine' && f.crateSearched && s.items.indexOf('crank') < 0);
    if (O._genLed && O._genLed.material) {
      var gCol = f.generatorOn ? 0x52f288 : 0xff4a32;
      var gEm = f.generatorOn ? 0x22cc58 : 0xcc2410;
      O._genLed.material.color.setHex(gCol);
      O._genLed.material.emissive.setHex(gEm);
      O._genLed.userData.baseEmissive = new THREE.Color(gEm);
      if (O._genGlow) { O._genGlow.color.setHex(gCol); O._genGlow.intensity = f.generatorOn ? 1.2 : 0.6; }
    }

    // Indoor lamp power-restored brightness boost
    for (var l = 0; l < lamps.length; l++) {
      lamps[l].flicker = !f.generatorOn;
      lamps[l].boost = f.generatorOn ? 1.38 : 1.0;
    }

    // Boathouse
    anim.winchRotTarget = f.winchLowered ? 6.2 : 0;
    anim.boatYTarget = f.winchLowered ? 0.24 : 2.05;
    anim.boatZTarget = f.winchLowered ? -4.8 : -3.2;
    anim.lockerDoorTarget = f.lockerOpen ? -1.85 : 0;
    vis(O._boatLockProp, curLoc === 'boathouse' && !f.boatUnlocked);
    vis(O._fuelProp, curLoc === 'boathouse' && f.lockerOpen && s.items.indexOf('fuelCan') < 0 && !f.fuelAdded);

    // Harbor
    anim.gateOffsetTarget = f.gateOpen ? 2.55 : 0;
    if (O._kpLight && O._kpLight.material) {
      var kCol = f.gateOpen ? 0x55f088 : (f.generatorOn ? 0xffb848 : 0xff4a32);
      var kEm = f.gateOpen ? 0x22cc58 : (f.generatorOn ? 0xb87410 : 0xcc2010);
      O._kpLight.material.color.setHex(kCol);
      O._kpLight.material.emissive.setHex(kEm);
      O._kpLight.userData.baseEmissive = new THREE.Color(kEm);
    }
    if (O._harborBeacon && O._harborBeacon.material) {
      var bCol = f.gateOpen ? 0x55f088 : 0xff422e;
      O._harborBeacon.material.color.setHex(bCol);
      O._harborBeacon.material.emissive.setHex(f.gateOpen ? 0x22cc58 : 0xcc2010);
      if (O._harborBeaconLight) O._harborBeaconLight.color.setHex(bCol);
    }
    vis(O._boardBoat, curLoc === 'harbor' && f.winchLowered && f.boatUnlocked);

    // If entering room fresh (snap=true), jump animated properties immediately to target
    if (snap) {
      anim.cocoY = anim.cocoTargetY;
      anim.hutDoor = anim.hutDoorTarget;
      anim.drawerZ = anim.drawerZTarget;
      anim.picRot = anim.picRotTarget;
      anim.safeDoor = anim.safeDoorTarget;
      anim.suitcaseLid = anim.suitcaseLidTarget;
      anim.shelfX = anim.shelfXTarget;
      anim.valveRot = anim.valveRotTarget;
      anim.poolY = anim.poolYTarget;
      anim.poolOpacity = anim.poolOpacityTarget;
      anim.poolDoor = anim.poolDoorTarget;
      anim.grateRot = anim.grateRotTarget;
      anim.winchRot = anim.winchRotTarget;
      anim.boatY = anim.boatYTarget;
      anim.boatZ = anim.boatZTarget;
      anim.lockerDoor = anim.lockerDoorTarget;
      anim.gateOffset = anim.gateOffsetTarget;
    }
  };

  function damp(cur, tgt, rate, dt) {
    return cur + (tgt - cur) * (1 - Math.exp(-rate * dt));
  }

  /* -------------------- Animation Loop -------------------- */
  function animate() {
    requestAnimationFrame(animate);
    var dt = Math.min(clockObj.getDelta(), 0.05);
    t += dt;

    // Smooth camera entry glide + gentle breathing + drag/parallax look
    camEntry = Math.min(1, camEntry + dt * 2.2);
    var easeEntry = 1 - Math.pow(1 - camEntry, 3);
    camYaw = damp(camYaw, targetYaw + mouseNdcX * 0.032, 5.5, dt);
    camPitch = damp(camPitch, targetPitch + mouseNdcY * 0.018, 5.5, dt);

    var breatheX = Math.sin(t * 0.42) * 0.05;
    var breatheY = Math.cos(t * 0.58) * 0.035;
    camera.position.set(
      camBasePos.x + breatheX + camYaw * 1.4,
      camBasePos.y + breatheY - (1 - easeEntry) * 0.25,
      camBasePos.z + (1 - easeEntry) * 0.85
    );
    camera.lookAt(
      camBaseLook.x + camYaw * 5.2,
      camBaseLook.y + camPitch * 3.8,
      camBaseLook.z
    );

    // Animated Ocean & Pool Water Surfaces
    for (var w = 0; w < animatedWater.length; w++) {
      var aw = animatedWater[w];
      var pos = aw.geo.attributes.position;
      for (var vi = 0; vi < pos.count; vi++) {
        var vx = pos.getX(vi), vz = pos.getZ(vi);
        var h = Math.sin(vx * 0.45 + t * aw.speed) * aw.amp + Math.cos(vz * 0.55 - t * aw.speed * 0.85) * aw.amp * 0.7;
        pos.setY(vi, aw.baseY[vi] + h);
      }
      pos.needsUpdate = true;
      if (aw.mat.bumpMap) {
        aw.mat.bumpMap.offset.x = (t * 0.035) % 1;
        aw.mat.bumpMap.offset.y = (t * 0.022) % 1;
      }
    }

    // Rolling foam ribbons
    for (var fw = 0; fw < waves.length; fw++) {
      var wv = waves[fw];
      var cyc = Math.sin(t * 0.85 + wv.phase);
      wv.mesh.position.z = wv.base + cyc * wv.amp;
      wv.mesh.material.opacity = Math.max(0.06, wv.baseOp * (0.55 + 0.45 * cyc));
    }

    // Drifting sky clouds
    for (var cl = 0; cl < clouds.length; cl++) {
      var c = clouds[cl];
      c.mesh.position.x += c.speed * dt;
      if (c.mesh.position.x > c.maxX) c.mesh.position.x = c.minX;
    }

    // Swaying palm fronds & room curtains
    for (var fr = 0; fr < fronds.length; fr++) {
      var fd = fronds[fr];
      fd.obj.rotation.z = fd.baseZ + Math.sin(t * 1.45 + fd.phase) * 0.045;
    }

    // Atmospheric dust motes & sea mist
    for (var ds = 0; ds < dustSystems.length; ds++) {
      var d = dustSystems[ds];
      var dp = d.geo.attributes.position;
      for (var pi = 0; pi < d.phases.length; pi++) {
        var px = dp.getX(pi) + Math.sin(t * 0.6 + d.phases[pi]) * d.drift * dt;
        var py = dp.getY(pi) + d.speedY * dt;
        if (py > d.max[1]) py = d.min[1];
        if (px > d.max[0]) px = d.min[0];
        if (px < d.min[0]) px = d.max[0];
        dp.setX(pi, px);
        dp.setY(pi, py);
      }
      dp.needsUpdate = true;
    }

    // Lamp warm glow & subtle pre-power flicker
    for (var lp = 0; lp < lamps.length; lp++) {
      var lm = lamps[lp];
      var boost = lm.boost || 1.0;
      var flick = lm.flicker
        ? (0.88 + Math.sin(t * 7.2 + lm.phase) * 0.05 + (Math.sin(t * 23.0 + lm.phase) > 0.94 ? -0.18 : 0))
        : (0.98 + Math.sin(t * 1.8 + lm.phase) * 0.02);
      lm.light.intensity = lm.baseIntensity * boost * flick;
      if (lm.halo) lm.halo.material.opacity = 0.36 * boost * flick;
    }

    // Smooth object state animations!
    if (O._palmGroup && anim.palmShake > 0.001) {
      anim.palmShake = Math.max(0, anim.palmShake - dt * 1.4);
      O._palmGroup.rotation.z = Math.sin(t * 36) * 0.07 * anim.palmShake;
    } else if (O._palmGroup) {
      O._palmGroup.rotation.z = Math.sin(t * 0.75) * 0.012;
    }
    if (O._coconut) {
      anim.cocoY = damp(anim.cocoY, anim.cocoTargetY, 7.0, dt);
      O._coconut.position.y = anim.cocoY;
    }
    if (O._hutDoor) {
      anim.hutDoor = damp(anim.hutDoor, anim.hutDoorTarget, 6.0, dt);
      O._hutDoor.rotation.y = anim.hutDoor;
    }
    if (O._drawerGroup) {
      anim.drawerZ = damp(anim.drawerZ, anim.drawerZTarget, 6.5, dt);
      O._drawerGroup.position.z = -2.22 + anim.drawerZ;
    }
    if (O._picPivot) {
      anim.picRot = damp(anim.picRot, anim.picRotTarget, 5.5, dt);
      O._picPivot.rotation.y = anim.picRot;
    }
    if (O._safeDoorPivot) {
      anim.safeDoor = damp(anim.safeDoor, anim.safeDoorTarget, 5.5, dt);
      O._safeDoorPivot.rotation.y = anim.safeDoor;
    }
    if (O._lidPivot) {
      anim.suitcaseLid = damp(anim.suitcaseLid, anim.suitcaseLidTarget, 6.0, dt);
      O._lidPivot.rotation.x = anim.suitcaseLid;
    }
    if (O._bottleShelf) {
      anim.shelfX = damp(anim.shelfX, anim.shelfXTarget, 4.5, dt);
      O._bottleShelf.position.x = 2.5 + anim.shelfX;
    }
    if (O._jukeLight && G._lastState && G._lastState.flags.generatorOn) {
      O._jukeLight.intensity = 1.15 + Math.sin(t * 3.2) * 0.35;
    }
    if (O._valveWheel) {
      anim.valveRot = damp(anim.valveRot, anim.valveRotTarget, 3.8, dt);
      O._valveWheel.rotation.z = anim.valveRot;
    }
    if (O._poolWater) {
      anim.poolY = damp(anim.poolY, anim.poolYTarget, 1.8, dt);
      anim.poolOpacity = damp(anim.poolOpacity, anim.poolOpacityTarget, 2.2, dt);
      O._poolWater.position.y = anim.poolY;
      O._poolWater.material.opacity = anim.poolOpacity;
      if (O._floatRing) {
        O._floatRing.position.y = anim.poolY + 0.04 + Math.sin(t * 1.9) * 0.018;
        O._floatRing.rotation.z = Math.sin(t * 0.9) * 0.08;
      }
      if (O._poolCaustics && O._poolCaustics.material.map) {
        O._poolCaustics.material.map.offset.x = (t * 0.04) % 1;
        O._poolCaustics.material.map.offset.y = (t * 0.03) % 1;
      }
    }
    if (O._poolDoor) {
      anim.poolDoor = damp(anim.poolDoor, anim.poolDoorTarget, 5.5, dt);
      O._poolDoor.rotation.y = anim.poolDoor;
    }
    if (O._gratePivot) {
      anim.grateRot = damp(anim.grateRot, anim.grateRotTarget, 5.5, dt);
      O._gratePivot.rotation.z = anim.grateRot;
    }
    if (O._genFlywheel && G._lastState && G._lastState.flags.generatorOn) {
      O._genFlywheel.rotation.x += dt * 11.5;
      if (O._genGroup) O._genGroup.position.x = 1.2 + Math.sin(t * 52) * 0.008;
    }
    if (O._winchDrum) {
      anim.winchRot = damp(anim.winchRot, anim.winchRotTarget, 2.4, dt);
      O._winchDrum.rotation.x = anim.winchRot;
    }
    if (O._boat) {
      anim.boatY = damp(anim.boatY, anim.boatYTarget, 2.2, dt);
      anim.boatZ = damp(anim.boatZ, anim.boatZTarget, 2.2, dt);
      var lowered = G._lastState && G._lastState.flags.winchLowered;
      var bob = lowered ? Math.sin(t * 1.7) * 0.055 : Math.sin(t * 0.9) * 0.015;
      O._boat.position.y = anim.boatY + bob;
      O._boat.position.z = anim.boatZ;
      O._boat.rotation.z = lowered ? Math.sin(t * 1.3) * 0.04 : Math.sin(t * 0.8) * 0.015;
      // Update hoist cables dynamically
      if (O._cableL && O._cableR) {
        var topY = 3.85;
        var botY = O._boat.position.y + 0.34;
        var len = Math.max(0.2, topY - botY);
        O._cableL.scale.y = len; O._cableL.position.y = botY + len * 0.5; O._cableL.position.z = anim.boatZ;
        O._cableR.scale.y = len; O._cableR.position.y = botY + len * 0.5; O._cableR.position.z = anim.boatZ;
        O._cableL.visible = !lowered || Math.abs(anim.boatY - anim.boatYTarget) > 0.05;
        O._cableR.visible = O._cableL.visible;
      }
    }
    if (O._lockerDoor) {
      anim.lockerDoor = damp(anim.lockerDoor, anim.lockerDoorTarget, 5.5, dt);
      O._lockerDoor.rotation.y = anim.lockerDoor;
    }
    if (O._gateL && O._gateR) {
      anim.gateOffset = damp(anim.gateOffset, anim.gateOffsetTarget, 2.4, dt);
      O._gateL.position.x = -1.56 - anim.gateOffset;
      O._gateR.position.x = 1.56 + anim.gateOffset;
    }
    if (O._boardBoat && O._boardBoat.visible) {
      O._boardBoat.position.y = 0.24 + Math.sin(t * 1.8) * 0.05;
      O._boardBoat.rotation.x = Math.sin(t * 1.35) * 0.035;
    }
    if (O._lhLamp) {
      var sweep = 0.35 + 0.65 * Math.pow(Math.max(0, Math.sin(t * 0.9)), 4);
      O._lhLamp.material.opacity = sweep;
      var sc = 1.8 + sweep * 1.4;
      O._lhLamp.scale.set(sc, sc, 1);
    }

    // Subtle emissive shimmer while hovering an interactive object
    if (hovered && H[hovered]) {
      for (var j = 0; j < H[hovered].length; j++) {
        var hm = H[hovered][j];
        if (hm.material && hm.material.emissiveIntensity !== undefined) {
          hm.material.emissiveIntensity = 0.95 + Math.sin(t * 5.2) * 0.25;
        }
      }
    }

    if (renderer) renderer.render(scene, camera);
  }

  function resize() {
    if (!renderer || !canvasEl) return;
    var w = canvasEl.clientWidth || window.innerWidth;
    var h = canvasEl.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  G.resize = resize;
  G.pulse = function (id) {
    if (H[id]) {
      hl(id, true);
      setTimeout(function () { if (hovered !== id) hl(id, false); }, 220);
    }
  };

  window.__AFTERTIDE_DEBUG = {
    project: function (id) {
      var m = H[id] && H[id][0];
      if (!m || !camera) return null;
      m.updateWorldMatrix(true, false);
      var v = new THREE.Vector3().setFromMatrixPosition(m.matrixWorld).project(camera);
      var r = canvasEl.getBoundingClientRect();
      return { x: r.left + (v.x * 0.5 + 0.5) * r.width, y: r.top + (-v.y * 0.5 + 0.5) * r.height };
    },
    ids: function () { return Object.keys(H); },
    loc: function () { return curLoc; },
    camera: function () { return camera; },
    scene: function () { return scene; },
    clickables: function () { return clickables.length; }
  };

  window.Game3D = G;
})();
