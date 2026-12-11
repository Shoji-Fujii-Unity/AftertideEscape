/* AFTERTIDE — Multi-layered procedural Web Audio BGM, spatial ambience & foley SFX */
(function () {
  'use strict';

  var ctx = null;
  var master = null;
  var compressor = null;
  var sfxGain = null;
  var musicGain = null;
  var ambGain = null;
  var reverbNode = null;
  var musicFilter = null;
  var delayL = null, delayR = null, delayIn = null;

  var whiteBuf = null, pinkBuf = null, brownBuf = null;

  var soundOn = true;
  var musicOn = true;
  var sfxVol = 0.78;
  var musicVol = 0.65;

  var currentLoc = 'beach';
  var gameFlags = { generatorOn: false, valveTurned: false };
  var musicPlaying = false;
  var schedTimer = null;
  var nextStepTime = 0;
  var seqStep = 0; // 8th-note counter (16 bars * 8 = 128 steps)
  var lastHoverAt = 0;

  // Persistent ambience nodes (smoothly crossfaded by location & flags)
  var amb = null;
  var ambDetailTimer = null;

  /* ---------------- Audio Context & DSP Setup ---------------- */
  function createImpulse(ac, seconds, decay) {
    var rate = ac.sampleRate;
    var len = Math.floor(rate * seconds);
    var buf = ac.createBuffer(2, len, rate);
    for (var ch = 0; ch < 2; ch++) {
      var data = buf.getChannelData(ch);
      var lp = 0;
      for (var i = 0; i < len; i++) {
        var env = Math.pow(1 - i / len, decay);
        var white = Math.random() * 2 - 1;
        // gentle lowpass damping so reverb tail feels warm and natural
        lp = lp * 0.58 + white * 0.42;
        data[i] = lp * env;
      }
    }
    return buf;
  }

  function buildNoiseBuffers(ac) {
    var rate = ac.sampleRate;
    // White (3s)
    var wLen = rate * 3;
    whiteBuf = ac.createBuffer(2, wLen, rate);
    for (var c = 0; c < 2; c++) {
      var d = whiteBuf.getChannelData(c);
      for (var i = 0; i < wLen; i++) d[i] = Math.random() * 2 - 1;
    }
    // Pink (4s, Paul Kellet filter)
    var pLen = rate * 4;
    pinkBuf = ac.createBuffer(2, pLen, rate);
    for (var c2 = 0; c2 < 2; c2++) {
      var d2 = pinkBuf.getChannelData(c2);
      var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (var j = 0; j < pLen; j++) {
        var wh = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + wh * 0.0555179;
        b1 = 0.99332 * b1 + wh * 0.0750759;
        b2 = 0.96900 * b2 + wh * 0.1538520;
        b3 = 0.86650 * b3 + wh * 0.3104856;
        b4 = 0.55000 * b4 + wh * 0.5329522;
        b5 = -0.7616 * b5 - wh * 0.0168980;
        d2[j] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + wh * 0.5362) * 0.095;
        b6 = wh * 0.115926;
      }
    }
    // Brown (4s)
    var bLen = rate * 4;
    brownBuf = ac.createBuffer(2, bLen, rate);
    for (var c3 = 0; c3 < 2; c3++) {
      var d3 = brownBuf.getChannelData(c3);
      var last = 0;
      for (var k = 0; k < bLen; k++) {
        var wn = Math.random() * 2 - 1;
        last = (last + 0.025 * wn) / 1.025;
        d3[k] = last * 3.2;
      }
    }
  }

  function ensure() {
    if (ctx) return true;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      buildNoiseBuffers(ctx);

      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 3.5;
      compressor.attack.value = 0.008;
      compressor.release.value = 0.2;

      master = ctx.createGain();
      master.gain.value = 0.92;
      compressor.connect(master);
      master.connect(ctx.destination);

      // Shared velvety stereo reverb
      reverbNode = ctx.createConvolver();
      reverbNode.buffer = createImpulse(ctx, 2.5, 2.7);
      var revReturn = ctx.createGain();
      revReturn.gain.value = 0.42;
      reverbNode.connect(revReturn);
      revReturn.connect(compressor);

      // Subtle warm stereo echo for melody & chimes
      delayIn = ctx.createGain();
      delayIn.gain.value = 0.26;
      delayL = ctx.createDelay(1.0); delayL.delayTime.value = 0.405;
      delayR = ctx.createDelay(1.0); delayR.delayTime.value = 0.608;
      var fbL = ctx.createGain(); fbL.gain.value = 0.24;
      var fbR = ctx.createGain(); fbR.gain.value = 0.22;
      var dFilt = ctx.createBiquadFilter(); dFilt.type = 'lowpass'; dFilt.frequency.value = 1650;
      delayIn.connect(dFilt);
      dFilt.connect(delayL); dFilt.connect(delayR);
      delayL.connect(fbL); fbL.connect(delayR);
      delayR.connect(fbR); fbR.connect(delayL);
      var dOut = ctx.createGain(); dOut.gain.value = 0.36;
      delayL.connect(dOut); delayR.connect(dOut);
      dOut.connect(compressor);
      dOut.connect(reverbNode);

      // SFX bus
      sfxGain = ctx.createGain();
      sfxGain.gain.value = soundOn ? sfxVol : 0;
      sfxGain.connect(compressor);
      var sfxRevSend = ctx.createGain();
      sfxRevSend.gain.value = 0.22;
      sfxGain.connect(sfxRevSend);
      sfxRevSend.connect(reverbNode);

      // Music bus (warm tone shaping + reverb)
      musicFilter = ctx.createBiquadFilter();
      musicFilter.type = 'lowpass';
      musicFilter.frequency.value = 3400;
      musicGain = ctx.createGain();
      musicGain.gain.value = musicOn ? musicVol * 0.44 : 0;
      musicFilter.connect(musicGain);
      musicGain.connect(compressor);
      var musRevSend = ctx.createGain();
      musRevSend.gain.value = 0.50;
      musicGain.connect(musRevSend);
      musRevSend.connect(reverbNode);

      // Ambience bus (follows music toggle & volume cleanly, with shared reverb send)
      ambGain = ctx.createGain();
      ambGain.gain.value = musicOn ? musicVol * 0.36 : 0;
      ambGain.connect(compressor);
      var ambRevSend = ctx.createGain();
      ambRevSend.gain.value = 0.36;
      ambGain.connect(ambRevSend);
      ambRevSend.connect(reverbNode);

      initAmbience();
      return true;
    } catch (e) {
      return false;
    }
  }

  function resume() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume();
  }

  function applyGains() {
    if (!ctx) return;
    var now = ctx.currentTime;
    if (sfxGain) sfxGain.gain.setTargetAtTime(soundOn ? sfxVol : 0, now, 0.03);
    if (musicGain) musicGain.gain.setTargetAtTime(musicOn ? musicVol * 0.44 : 0, now, 0.08);
    if (ambGain) ambGain.gain.setTargetAtTime(musicOn ? musicVol * 0.36 : 0, now, 0.12);
  }

  /* ---------------- Spatial Environmental Ambience ---------------- */
  function initAmbience() {
    if (amb || !ctx) return;

    // 1. Ocean surf layer (brown + pink noise modulated by slow tide LFO)
    var surfSrc = ctx.createBufferSource();
    surfSrc.buffer = brownBuf; surfSrc.loop = true;
    var surfFilt = ctx.createBiquadFilter();
    surfFilt.type = 'lowpass'; surfFilt.frequency.value = 380; surfFilt.Q.value = 0.8;
    var surfLfo = ctx.createOscillator();
    surfLfo.frequency.value = 0.14; // ~7s coastal swell cycle
    var surfLfoGain = ctx.createGain(); surfLfoGain.gain.value = 210;
    surfLfo.connect(surfLfoGain); surfLfoGain.connect(surfFilt.frequency);

    var surfFoamSrc = ctx.createBufferSource();
    surfFoamSrc.buffer = pinkBuf; surfFoamSrc.loop = true;
    var foamFilt = ctx.createBiquadFilter();
    foamFilt.type = 'bandpass'; foamFilt.frequency.value = 950; foamFilt.Q.value = 0.65;
    var foamLfo = ctx.createOscillator(); foamLfo.frequency.value = 0.14;
    var foamGainMod = ctx.createGain(); foamGainMod.gain.value = 0.14;
    var foamAmp = ctx.createGain(); foamAmp.gain.value = 0.18;
    foamLfo.connect(foamGainMod); foamGainMod.connect(foamAmp.gain);

    var surfGain = ctx.createGain(); surfGain.gain.value = 0.001;
    surfSrc.connect(surfFilt); surfFilt.connect(surfGain);
    surfFoamSrc.connect(foamFilt); foamFilt.connect(foamAmp); foamAmp.connect(surfGain);
    surfGain.connect(ambGain);

    // 2. Wind / architectural air layer
    var windSrc = ctx.createBufferSource();
    windSrc.buffer = pinkBuf; windSrc.loop = true;
    var windFilt = ctx.createBiquadFilter();
    windFilt.type = 'bandpass'; windFilt.frequency.value = 520; windFilt.Q.value = 2.4;
    var windLfo = ctx.createOscillator(); windLfo.frequency.value = 0.09;
    var windLfoGain = ctx.createGain(); windLfoGain.gain.value = 180;
    windLfo.connect(windLfoGain); windLfoGain.connect(windFilt.frequency);
    var windGain = ctx.createGain(); windGain.gain.value = 0.001;
    windSrc.connect(windFilt); windFilt.connect(windGain);
    windGain.connect(ambGain);

    // 3. Machine Room diesel-electric generator hum layer (chug mod isolated before gate)
    var genOsc1 = ctx.createOscillator(); genOsc1.type = 'sawtooth'; genOsc1.frequency.value = 58;
    var genOsc2 = ctx.createOscillator(); genOsc2.type = 'triangle'; genOsc2.frequency.value = 116.5;
    var genFilt = ctx.createBiquadFilter(); genFilt.type = 'lowpass'; genFilt.frequency.value = 210;
    var genMod = ctx.createGain(); genMod.gain.value = 0.85;
    var genChug = ctx.createOscillator(); genChug.frequency.value = 9.5;
    var genChugGain = ctx.createGain(); genChugGain.gain.value = 0.15;
    genChug.connect(genChugGain); genChugGain.connect(genMod.gain);
    var genGain = ctx.createGain(); genGain.gain.value = 0.0001;
    genOsc1.connect(genFilt); genOsc2.connect(genFilt);
    genFilt.connect(genMod); genMod.connect(genGain); genGain.connect(ambGain);

    var now = ctx.currentTime;
    surfSrc.start(now); surfFoamSrc.start(now); surfLfo.start(now); foamLfo.start(now);
    windSrc.start(now); windLfo.start(now);
    genOsc1.start(now); genOsc2.start(now); genChug.start(now);

    amb = {
      surfGain: surfGain, surfFilt: surfFilt,
      windGain: windGain, windFilt: windFilt,
      genGain: genGain
    };
    updateAmbienceMix();
  }

  function updateAmbienceMix() {
    if (!amb || !ctx) return;
    var now = ctx.currentTime;
    var loc = currentLoc;
    var power = !!gameFlags.generatorOn;

    // Location acoustic presets: [surf, surfCut, wind, windFreq, genHum, musicCut]
    var presets = {
      beach:      [0.58, 480, 0.20, 640, 0.00, 3800],
      lobby:      [0.14, 210, 0.16, 360, power ? 0.02 : 0.00, 2600],
      room:       [0.18, 250, 0.19, 440, 0.00, 2700],
      restaurant: [0.10, 180, 0.13, 330, 0.00, power ? 3600 : 2500],
      pool:       [0.24, 340, 0.22, 540, 0.00, 3300],
      machine:    [0.05, 140, 0.18, 240, power ? 0.34 : 0.00, 2100],
      boathouse:  [0.44, 390, 0.20, 480, power ? 0.03 : 0.00, 3200],
      harbor:     [0.64, 520, 0.28, 720, 0.00, 4000]
    };
    var p = presets[loc] || presets.beach;
    amb.surfGain.gain.setTargetAtTime(p[0], now, 0.45);
    amb.surfFilt.frequency.setTargetAtTime(p[1], now, 0.45);
    amb.windGain.gain.setTargetAtTime(p[2], now, 0.45);
    amb.windFilt.frequency.setTargetAtTime(p[3], now, 0.45);
    amb.genGain.gain.setTargetAtTime(p[4], now, 0.45);
    if (musicFilter) musicFilter.frequency.setTargetAtTime(p[5], now, 0.5);
  }

  // Occasional organic environmental accents (water drips, distant buoy bell, vinyl pop)
  function startAmbDetails() {
    if (ambDetailTimer) return;
    ambDetailTimer = setInterval(function () {
      if (!ctx || !musicOn || ctx.state !== 'running') return;
      var t0 = ctx.currentTime + 0.05;
      if ((currentLoc === 'pool' && gameFlags.valveTurned) || currentLoc === 'lobby' || currentLoc === 'machine') {
        if (Math.random() < 0.45) {
          // Resonant water droplet echo
          var f0 = 1100 + Math.random() * 650;
          var o = ctx.createOscillator(), g = ctx.createGain();
          o.type = 'sine';
          o.frequency.setValueAtTime(f0 * 0.72, t0);
          o.frequency.exponentialRampToValueAtTime(f0 * 1.45, t0 + 0.065);
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.linearRampToValueAtTime(0.14, t0 + 0.008);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.14);
          o.connect(g); g.connect(ambGain);
          o.start(t0); o.stop(t0 + 0.16);
        }
      } else if (currentLoc === 'harbor' && Math.random() < 0.35) {
        // Distant misty harbor bronze buoy bell
        var partials = [392, 786, 1185];
        for (var i = 0; i < partials.length; i++) {
          var bo = ctx.createOscillator(), bg = ctx.createGain();
          bo.type = 'sine';
          bo.frequency.setValueAtTime(partials[i], t0);
          bg.gain.setValueAtTime(0.0001, t0);
          bg.gain.linearRampToValueAtTime(0.085 / (i + 1), t0 + 0.02);
          bg.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.8 / (i + 0.6));
          bo.connect(bg); bg.connect(ambGain);
          bo.start(t0); bo.stop(t0 + 3.0);
        }
      } else if (currentLoc === 'restaurant' && gameFlags.generatorOn && Math.random() < 0.65) {
        // Subtle warm vinyl dust crackle for jukebox
        var src = ctx.createBufferSource(); src.buffer = whiteBuf;
        var f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 3200;
        var g2 = ctx.createGain();
        g2.gain.setValueAtTime(0.0001, t0);
        g2.gain.linearRampToValueAtTime(0.025, t0 + 0.002);
        g2.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.014);
        src.connect(f); f.connect(g2); g2.connect(ambGain);
        src.start(t0, Math.random() * 2, 0.02);
      }
    }, 3400);
  }

  function stopAmbDetails() {
    if (ambDetailTimer) { clearInterval(ambDetailTimer); ambDetailTimer = null; }
  }

  /* ---------------- Synthesized Musical Instruments ---------------- */
  function midiFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  function playFeltPiano(midi, time, dur, vel) {
    var f = midiFreq(midi);
    var o1 = ctx.createOscillator();
    var o2 = ctx.createOscillator();
    var tine = ctx.createOscillator();
    o1.type = 'sine'; o1.frequency.setValueAtTime(f, time);
    o2.type = 'triangle'; o2.frequency.setValueAtTime(f * 1.0018, time);
    tine.type = 'sine'; tine.frequency.setValueAtTime(f * 2, time);

    var lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(3200, f * 5.2), time);
    lp.frequency.exponentialRampToValueAtTime(Math.max(380, f * 1.6), time + dur);

    var g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.0001, time);
    g1.gain.linearRampToValueAtTime(vel * 0.24, time + 0.018);
    g1.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    var gTine = ctx.createGain();
    gTine.gain.setValueAtTime(0.0001, time);
    gTine.gain.linearRampToValueAtTime(vel * 0.06, time + 0.008);
    gTine.gain.exponentialRampToValueAtTime(0.0001, time + Math.min(0.42, dur * 0.4));

    var g2 = ctx.createGain(); g2.gain.value = 0.28;
    o1.connect(lp); o2.connect(g2); g2.connect(lp);
    tine.connect(gTine); gTine.connect(lp);
    lp.connect(g1); g1.connect(musicFilter);

    o1.start(time); o2.start(time); tine.start(time);
    o1.stop(time + dur + 0.05); o2.stop(time + dur + 0.05); tine.stop(time + dur + 0.05);
  }

  function playPadChord(midis, time, dur, vel) {
    var lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(320, time);
    lp.frequency.linearRampToValueAtTime(gameFlags.generatorOn ? 1150 : 840, time + dur * 0.45);
    lp.frequency.exponentialRampToValueAtTime(340, time + dur);

    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vel * 0.095, time + dur * 0.34);
    g.gain.setValueAtTime(vel * 0.088, time + dur * 0.72);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    lp.connect(g); g.connect(musicFilter);

    for (var i = 0; i < midis.length; i++) {
      var f = midiFreq(midis[i]);
      var oa = ctx.createOscillator(), ob = ctx.createOscillator();
      oa.type = 'triangle'; ob.type = 'sine';
      oa.frequency.setValueAtTime(f * 0.9975, time);
      ob.frequency.setValueAtTime(f * 1.0025, time);
      oa.connect(lp); ob.connect(lp);
      oa.start(time); ob.start(time);
      oa.stop(time + dur + 0.08); ob.stop(time + dur + 0.08);
    }
  }

  function playKalimba(midi, time, vel) {
    var f = midiFreq(midi);
    var o = ctx.createOscillator();
    var h = ctx.createOscillator();
    o.type = 'sine'; o.frequency.setValueAtTime(f, time);
    h.type = 'triangle'; h.frequency.setValueAtTime(f * 2.998, time);

    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vel * 0.16, time + 0.009);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 1.55);

    var gh = ctx.createGain();
    gh.gain.setValueAtTime(0.0001, time);
    gh.gain.linearRampToValueAtTime(vel * 0.032, time + 0.004);
    gh.gain.exponentialRampToValueAtTime(0.0001, time + 0.18);

    o.connect(g); h.connect(gh); gh.connect(g);
    g.connect(musicFilter);
    if (delayIn) g.connect(delayIn);
    o.start(time); h.start(time);
    o.stop(time + 1.6); h.stop(time + 0.25);
  }

  function playBass(midi, time, dur, vel) {
    var f = midiFreq(midi);
    var o = ctx.createOscillator();
    var oSub = ctx.createOscillator();
    o.type = 'triangle'; o.frequency.setValueAtTime(f, time);
    oSub.type = 'sine'; oSub.frequency.setValueAtTime(f * 0.5, time);
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 340;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vel * 0.22, time + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    var subG = ctx.createGain(); subG.gain.value = 0.45;
    o.connect(lp); oSub.connect(subG); subG.connect(lp);
    lp.connect(g); g.connect(musicFilter);
    o.start(time); oSub.start(time);
    o.stop(time + dur + 0.06); oSub.stop(time + dur + 0.06);
  }

  /* ---------------- Original "Aftertide" Score (16-Bar A/B) ---------------- */
  var STEP_SEC = 0.4054; // 74 BPM eighth note

  // Main coastal ambient chords (8 two-bar phrases = 16 bars)
  var CHORDS_MAIN = [
    { bass: 45, pad: [57, 64, 67, 71], arp: [57, 64, 67, 71, 72, 71, 67, 64] }, // Am9
    { bass: 41, pad: [53, 60, 64, 69], arp: [53, 60, 64, 69, 71, 69, 64, 60] }, // Fmaj7#11
    { bass: 48, pad: [60, 64, 67, 74], arp: [60, 64, 67, 71, 74, 71, 67, 64] }, // Cmaj9
    { bass: 40, pad: [52, 59, 62, 67], arp: [52, 59, 62, 67, 69, 67, 62, 59] }, // Em7(11)
    { bass: 50, pad: [57, 60, 64, 69], arp: [50, 57, 60, 64, 65, 64, 60, 57] }, // Dm9
    { bass: 45, pad: [57, 60, 64, 71], arp: [57, 60, 64, 67, 71, 67, 64, 60] }, // Am9
    { bass: 41, pad: [53, 57, 60, 64], arp: [53, 57, 60, 64, 69, 64, 60, 57] }, // Fmaj7
    { bass: 43, pad: [55, 59, 64, 69], arp: [55, 59, 62, 64, 67, 64, 62, 59] }  // G6/Em9
  ];

  // Curated wistful melody phrases mapped to step offsets within each 16-step (2-bar) chord
  var MELODY_MAIN = [
    { 0: 76, 3: 79, 6: 76, 8: 74, 11: 72 },
    { 0: 71, 4: 72, 6: 76, 10: 74 },
    { 0: 79, 3: 76, 6: 74, 10: 71, 13: 72 },
    { 0: 74, 4: 71, 8: 67, 12: 69 },
    { 0: 77, 3: 76, 6: 72, 9: 74, 12: 76 },
    { 0: 79, 4: 76, 8: 72, 11: 71 },
    { 0: 69, 3: 72, 6: 76, 10: 79, 13: 76 },
    { 0: 74, 4: 76, 8: 71, 12: 67 }
  ];

  // Nostalgic seaside lounge jukebox chords (Restaurant with power on!)
  var CHORDS_JUKE = [
    { bass: 48, pad: [60, 64, 67, 71], arp: [60, 67, 71, 74, 76, 74, 71, 67] }, // Cmaj9
    { bass: 45, pad: [57, 60, 64, 67], arp: [57, 64, 67, 72, 71, 67, 64, 60] }, // Am7
    { bass: 50, pad: [62, 65, 69, 72], arp: [62, 65, 69, 72, 76, 72, 69, 65] }, // Dm9
    { bass: 43, pad: [55, 59, 65, 69], arp: [55, 59, 65, 69, 71, 69, 65, 59] }  // G13
  ];
  var MELODY_JUKE = [
    { 0: 76, 3: 79, 5: 81, 8: 79, 12: 76 },
    { 0: 72, 3: 76, 6: 79, 10: 76, 13: 74 },
    { 0: 77, 3: 76, 6: 72, 9: 74, 12: 72 },
    { 0: 71, 4: 74, 7: 79, 11: 76 }
  ];

  function scheduleStep(stepIndex, time) {
    var jukeboxMode = (currentLoc === 'restaurant' && !!gameFlags.generatorOn);
    var chords = jukeboxMode ? CHORDS_JUKE : CHORDS_MAIN;
    var melodies = jukeboxMode ? MELODY_JUKE : MELODY_MAIN;
    var totalPhrases = chords.length;

    var phraseIdx = Math.floor((stepIndex % (totalPhrases * 16)) / 16);
    var local = stepIndex % 16;
    var ch = chords[phraseIdx];
    var mel = melodies[phraseIdx];
    var outdoor = (currentLoc === 'beach' || currentLoc === 'pool' || currentLoc === 'boathouse' || currentLoc === 'harbor');

    // Subtle human timing micro-offset
    var jitter = (Math.random() - 0.5) * 0.012;
    var t = Math.max(ctx.currentTime, time + jitter);

    // Pad & Bass on phrase downbeat (every 2 bars)
    if (local === 0) {
      playPadChord(ch.pad, t, STEP_SEC * 15.6, jukeboxMode ? 0.72 : 0.92);
      playBass(ch.bass, t, STEP_SEC * 7.5, 0.95);
    } else if (local === 8) {
      // Soft secondary bass breath on bar 2
      playBass(ch.bass + (jukeboxMode ? 7 : 0), t, STEP_SEC * 7.2, 0.65);
    }

    // Felt electric piano broken chord arpeggio (gentle sparse rhythm)
    var arpPattern = jukeboxMode ? [0, 2, 4, 6, 8, 10, 12, 14] : [0, 3, 6, 8, 11, 14];
    var arpPos = arpPattern.indexOf(local);
    if (arpPos >= 0) {
      var noteMidi = ch.arp[arpPos % ch.arp.length];
      var vel = (local === 0 || local === 8) ? 0.85 : 0.62;
      playFeltPiano(noteMidi, t, STEP_SEC * 4.4, vel);
    }

    // Wistful Kalimba / Glass-Bell Melody
    if (mel && mel[local] !== undefined) {
      var mMidi = mel[local];
      if (jukeboxMode) {
        playFeltPiano(mMidi, t, STEP_SEC * 3.8, 0.96);
      } else {
        playKalimba(mMidi, t, outdoor ? 0.92 : 0.76);
      }
    }

    // Hopeful high celesta shimmer once resort power is restored!
    if (gameFlags.generatorOn && !jukeboxMode && (local === 4 || local === 12) && (phraseIdx % 2 === 0)) {
      playKalimba(ch.arp[4] + 12, t + 0.02, 0.42);
    }
  }

  function scheduler() {
    if (!ctx || !musicPlaying || !musicOn || ctx.state !== 'running') return;
    if (nextStepTime < ctx.currentTime - 0.12) nextStepTime = ctx.currentTime + 0.05;
    while (nextStepTime < ctx.currentTime + 0.25) {
      scheduleStep(seqStep, nextStepTime);
      nextStepTime += STEP_SEC;
      seqStep++;
    }
  }

  function startMusic() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume();
    musicPlaying = true;
    startAmbDetails();
    updateAmbienceMix();
    if (!musicOn) return;
    if (schedTimer) return;
    nextStepTime = ctx.currentTime + 0.08;
    schedTimer = setInterval(scheduler, 90);
    scheduler();
  }

  function stopMusic() {
    musicPlaying = false;
    if (schedTimer) { clearInterval(schedTimer); schedTimer = null; }
    stopAmbDetails();
  }

  /* ---------------- High-Craft Procedural Foley SFX ---------------- */
  function sfxTone(freq, dur, type, vol, slideTo, delay, filtFreq) {
    if (!ensure()) return;
    var t0 = ctx.currentTime + (delay || 0);
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(24, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol || 0.2, t0 + Math.min(0.015, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    if (filtFreq) {
      var fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = filtFreq;
      o.connect(fl); fl.connect(g);
    } else {
      o.connect(g);
    }
    g.connect(sfxGain);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }

  function sfxNoise(buf, dur, vol, delay, filterType, freqStart, freqEnd, q) {
    if (!ensure()) return;
    var t0 = ctx.currentTime + (delay || 0);
    var src = ctx.createBufferSource();
    src.buffer = buf || pinkBuf;
    var f = ctx.createBiquadFilter();
    f.type = filterType || 'bandpass';
    f.frequency.setValueAtTime(freqStart || 1000, t0);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + dur);
    if (q) f.Q.value = q;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol || 0.16, t0 + Math.min(0.025, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(sfxGain);
    var maxOff = Math.max(0.05, src.buffer.duration - dur - 0.1);
    src.start(t0, Math.random() * maxOff, dur + 0.04);
  }

  var SFX = {
    // Crisp tactile sea-glass / wood UI click
    click: function () {
      sfxTone(540, 0.045, 'triangle', 0.12, 310);
      sfxNoise(whiteBuf, 0.025, 0.07, 0, 'bandpass', 2400, 1400, 1.8);
    },
    // Subtle hover tick (throttled)
    hover: function () {
      var now = performance.now();
      if (now - lastHoverAt < 90) return;
      lastHoverAt = now;
      sfxTone(820, 0.025, 'sine', 0.032, 620);
    },
    // Tactile keypad button press (supports optional digit arg)
    keypad: function (digit) {
      var d = parseInt(digit, 10);
      var base = isNaN(d) ? 620 : (540 + d * 42);
      sfxTone(base, 0.07, 'sine', 0.14);
      sfxTone(base * 1.5, 0.055, 'triangle', 0.06);
      sfxNoise(whiteBuf, 0.02, 0.06, 0, 'highpass', 2600);
    },
    // Paper / note / map rustle
    paper: function () {
      sfxNoise(pinkBuf, 0.18, 0.18, 0, 'bandpass', 1800, 3200, 1.1);
      sfxNoise(whiteBuf, 0.11, 0.09, 0.06, 'highpass', 2800, 4200, 0.8);
    },
    // Item pickup — warm crystalline chime + tactile grab
    pickup: function () {
      sfxNoise(pinkBuf, 0.07, 0.10, 0, 'lowpass', 750);
      sfxTone(587.3, 0.16, 'triangle', 0.18, null, 0.01);
      sfxTone(880.0, 0.22, 'sine', 0.20, null, 0.07);
      sfxTone(1174.7, 0.34, 'sine', 0.13, null, 0.14);
    },
    // Mechanical lock tumblers + heavy latch release
    unlock: function () {
      sfxNoise(whiteBuf, 0.03, 0.16, 0, 'bandpass', 2800, 1400, 2.5);
      sfxTone(290, 0.06, 'triangle', 0.18, 190, 0.01);
      sfxNoise(whiteBuf, 0.04, 0.18, 0.09, 'bandpass', 2200, 1100, 2.2);
      sfxTone(523.25, 0.14, 'triangle', 0.18, null, 0.11);
      sfxTone(783.99, 0.24, 'sine', 0.18, null, 0.18);
    },
    // Warm muted error thud (never harsh)
    error: function () {
      sfxTone(196, 0.12, 'triangle', 0.18, 145, 0, 520);
      sfxTone(155, 0.22, 'triangle', 0.18, 118, 0.11, 460);
      sfxNoise(brownBuf, 0.12, 0.14, 0, 'lowpass', 300);
    },
    // Location transition: contextual footsteps + door/air movement
    open: function () {
      var outdoor = (currentLoc === 'beach' || currentLoc === 'pool' || currentLoc === 'harbor');
      if (outdoor) {
        sfxNoise(pinkBuf, 0.16, 0.14, 0.0, 'bandpass', 1200, 700, 0.9);
        sfxNoise(pinkBuf, 0.18, 0.12, 0.18, 'bandpass', 1050, 620, 0.9);
      } else {
        sfxTone(135, 0.09, 'sine', 0.15, 72, 0);
        sfxNoise(pinkBuf, 0.10, 0.10, 0.02, 'lowpass', 900);
        sfxTone(125, 0.09, 'sine', 0.12, 68, 0.18);
        sfxNoise(whiteBuf, 0.06, 0.08, 0.20, 'bandpass', 1600);
      }
    },
    // Palm tree shake rustle + coconut thud on sand!
    shake: function () {
      sfxNoise(pinkBuf, 0.42, 0.24, 0, 'bandpass', 1600, 620, 0.9);
      sfxNoise(pinkBuf, 0.34, 0.18, 0.15, 'bandpass', 1900, 780, 1.1);
      // heavy coconut drop thud
      sfxTone(130, 0.18, 'sine', 0.28, 48, 0.36);
      sfxNoise(brownBuf, 0.16, 0.22, 0.36, 'lowpass', 420);
    },
    // Rock cracking coconut shell!
    crack: function () {
      sfxNoise(whiteBuf, 0.08, 0.30, 0, 'bandpass', 2200, 650, 1.4);
      sfxTone(320, 0.09, 'triangle', 0.26, 95, 0);
      sfxNoise(pinkBuf, 0.12, 0.18, 0.06, 'bandpass', 1400, 500, 1.6);
    },
    // Glass bottle musical clink (distinct pitch by color!)
    bottle: function (color) {
      var f = color === 'red' ? 740 : color === 'gold' ? 880 : 1108.7;
      sfxTone(f, 0.48, 'sine', 0.19);
      sfxTone(f * 2.71, 0.20, 'sine', 0.08);
      sfxNoise(whiteBuf, 0.02, 0.12, 0, 'highpass', 3800);
    },
    // Fuse insertion ceramic snap + tiny electrical arc spark
    fuse: function () {
      sfxNoise(whiteBuf, 0.04, 0.22, 0, 'bandpass', 2600, 1200, 2.0);
      sfxTone(240, 0.07, 'triangle', 0.20, 140, 0);
      sfxNoise(whiteBuf, 0.14, 0.14, 0.06, 'bandpass', 4800, 2200, 3.5);
      sfxTone(660, 0.18, 'sine', 0.14, 880, 0.08);
    },
    // Flashlight mechanical switch click
    flashlight: function () {
      sfxNoise(whiteBuf, 0.02, 0.18, 0, 'bandpass', 3400, 1800, 2.2);
      sfxTone(920, 0.03, 'triangle', 0.12, 640, 0.025);
    },
    // Fogged mirror cloth wipe swoosh
    mirror: function () {
      sfxNoise(pinkBuf, 0.26, 0.16, 0, 'bandpass', 950, 1750, 2.8);
      sfxNoise(pinkBuf, 0.24, 0.14, 0.22, 'bandpass', 1650, 1100, 2.6);
    },
    // Pool valve iron squeak + swirling water drain!
    water: function () {
      sfxTone(340, 0.26, 'sawtooth', 0.06, 460, 0, 900);
      sfxNoise(brownBuf, 1.45, 0.24, 0.12, 'lowpass', 620, 220, 1.2);
      sfxNoise(pinkBuf, 1.35, 0.20, 0.18, 'bandpass', 1200, 460, 1.6);
      sfxTone(210, 0.8, 'sine', 0.09, 105, 0.28);
    },
    // Iron drain grate prying + coin clink
    metal: function () {
      sfxNoise(whiteBuf, 0.12, 0.22, 0, 'bandpass', 1800, 900, 2.4);
      sfxTone(260, 0.20, 'triangle', 0.18, 170, 0.02);
      sfxTone(2093, 0.35, 'sine', 0.12, null, 0.16);
      sfxTone(2637, 0.32, 'sine', 0.09, null, 0.21);
    },
    // Diesel generator spin-up & resort power restoration!
    power: function () {
      sfxNoise(whiteBuf, 0.06, 0.24, 0, 'bandpass', 1800, 800, 1.8); // heavy breaker clunk
      sfxTone(55, 1.35, 'sawtooth', 0.16, 118, 0.08, 360);
      sfxTone(110, 1.25, 'triangle', 0.14, 236, 0.14, 620);
      sfxNoise(brownBuf, 1.15, 0.24, 0.10, 'lowpass', 240, 520);
      // Warm harmonic power-on chord
      sfxTone(440, 0.55, 'sine', 0.14, null, 0.72);
      sfxTone(554.37, 0.60, 'sine', 0.12, null, 0.80);
      sfxTone(659.25, 0.72, 'sine', 0.14, null, 0.88);
    },
    // Heavy boathouse winch chain ratchet + boat splash!
    winch: function () {
      for (var i = 0; i < 6; i++) {
        sfxNoise(whiteBuf, 0.04, 0.15, i * 0.12, 'bandpass', 2200, 1200, 2.5);
        sfxTone(180 + (i % 2) * 35, 0.08, 'triangle', 0.12, 140, i * 0.12);
      }
      // Boat splashing into water!
      sfxNoise(pinkBuf, 0.75, 0.26, 0.76, 'bandpass', 1100, 340, 0.9);
      sfxNoise(brownBuf, 0.65, 0.24, 0.76, 'lowpass', 360, 160);
    },
    // Massive steel harbor floodgate sliding open!
    gate: function () {
      sfxTone(72, 1.25, 'sawtooth', 0.16, 56, 0, 220);
      sfxNoise(brownBuf, 1.30, 0.28, 0.04, 'lowpass', 340, 180);
      sfxNoise(pinkBuf, 1.10, 0.14, 0.08, 'bandpass', 720, 420, 2.2);
      sfxTone(392, 0.45, 'triangle', 0.14, null, 0.65);
      sfxTone(523.25, 0.60, 'sine', 0.16, null, 0.82);
    },
    // Vintage jukebox activation
    jukebox: function () {
      sfxNoise(whiteBuf, 0.08, 0.12, 0, 'highpass', 3200);
      [523.25, 659.25, 783.99, 987.77].forEach(function (f, i) {
        sfxTone(f, 0.65, 'triangle', 0.14, null, 0.08 + i * 0.08, 1600);
      });
    },
    // Hint compass ping
    hint: function () {
      sfxTone(659.25, 0.24, 'sine', 0.14);
      sfxTone(987.77, 0.36, 'sine', 0.12, null, 0.09);
    },
    // Puzzle solved shimmering harp chord
    success: function () {
      var notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
      for (var i = 0; i < notes.length; i++) {
        sfxTone(notes[i], 0.55, 'triangle', 0.16, null, i * 0.09, 2400);
        sfxTone(notes[i] * 2, 0.35, 'sine', 0.06, null, i * 0.09 + 0.02);
      }
    },
    // Escape Triumph Fanfare + departing boat swell!
    win: function () {
      sfxNoise(pinkBuf, 1.8, 0.20, 0, 'bandpass', 850, 420, 0.8);
      var chord = [261.63, 329.63, 392.0, 493.88, 523.25, 659.25, 783.99, 1046.5];
      for (var i = 0; i < chord.length; i++) {
        sfxTone(chord[i], 1.8 - i * 0.08, 'triangle', 0.14, null, i * 0.11, 2600);
        sfxTone(chord[i], 1.9, 'sine', 0.10, null, i * 0.11 + 0.02);
      }
    }
  };

  function play(name, arg) {
    if (!soundOn) return;
    resume();
    if (SFX[name]) SFX[name](arg);
  }

  function setLocation(loc, flags) {
    currentLoc = loc || 'beach';
    if (flags) gameFlags = flags;
    updateAmbienceMix();
  }

  function setFlags(flags) {
    if (flags) gameFlags = flags;
    updateAmbienceMix();
  }

  function setSound(on) {
    soundOn = !!on;
    applyGains();
  }

  function setMusic(on) {
    musicOn = !!on;
    applyGains();
    if (musicOn) {
      if (ctx && ctx.state === 'running') startMusic();
    } else {
      stopMusic();
    }
  }

  function setVolumes(sv, mv) {
    if (typeof sv === 'number') sfxVol = Math.max(0, Math.min(1, sv));
    if (typeof mv === 'number') musicVol = Math.max(0, Math.min(1, mv));
    applyGains();
  }

  window.AudioSys = {
    play: play,
    resume: resume,
    startMusic: startMusic,
    stopMusic: stopMusic,
    setLocation: setLocation,
    setFlags: setFlags,
    setSound: setSound,
    setMusic: setMusic,
    setVolumes: setVolumes,
    getVolumes: function () { return { sfx: sfxVol, music: musicVol }; },
    isSoundOn: function () { return soundOn; },
    isMusicOn: function () { return musicOn; }
  };
})();
