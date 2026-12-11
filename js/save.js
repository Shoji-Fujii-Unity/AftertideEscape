/* AFTERTIDE — localStorage save module */
(function () {
  'use strict';

  var KEY = 'aftertide.save.v1';
  var PREFS = 'aftertide.prefs.v1';

  function defaultState() {
    return {
      loc: 'beach',
      items: [],
      flags: {
        rockTaken: false, palmShaken: false, coconutCracked: false,
        driftwoodSearched: false, hutOpen: false, flashlightTaken: false,
        signRead: false, guestbookRead: false, noticeRead: false,
        plantSearched: false, drawerOpen: false, clockRead: false,
        closetSearched: false, roomEntered: false, elevatorChecked: false,
        safeOpen: false, suitcaseOpen: false, mirrorWiped: false,
        cornerSearched: false, blueFuseFound: false, windowSeen: false,
        tableNoteRead: false, bottlesSolved: false, jukeboxChecked: false,
        valveTurned: false, grateOpen: false, poolhouseOpen: false,
        oarTaken: false, fuses: { red: false, blue: false, yellow: false },
        crateSearched: false, generatorOn: false, lockerOpen: false,
        fuelTaken: false, winchLowered: false, boatUnlocked: false,
        shedChecked: false, keypadSeen: false, gateOpen: false, won: false
      },
      elapsed: 0,
      hints: 0,
      startedAt: Date.now()
    };
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (!s || !s.flags || !Array.isArray(s.items)) return null;
      // merge missing flags for forward-compatibility
      var d = defaultState();
      for (var k in d.flags) if (!(k in s.flags)) s.flags[k] = d.flags[k];
      for (var f in d.flags.fuses) if (!s.flags.fuses) s.flags.fuses = {};
      for (var f2 in d.flags.fuses) if (!(f2 in s.flags.fuses)) s.flags.fuses[f2] = false;
      return s;
    } catch (e) { return null; }
  }

  function save(s) {
    try { localStorage.setItem(KEY, JSON.stringify(s)); return true; }
    catch (e) { return false; }
  }

  function clear() {
    try { localStorage.removeItem(KEY); } catch (e) {}
  }

  function loadPrefs() {
    var p = { lang: 'ja', sound: true, music: true, sfxVol: 0.78, musicVol: 0.65 };
    try {
      var raw = localStorage.getItem(PREFS);
      if (raw) {
        var o = JSON.parse(raw);
        if (o.lang) p.lang = o.lang;
        if (typeof o.sound === 'boolean') p.sound = o.sound;
        if (typeof o.music === 'boolean') p.music = o.music;
        if (typeof o.sfxVol === 'number') p.sfxVol = o.sfxVol;
        if (typeof o.musicVol === 'number') p.musicVol = o.musicVol;
      }
    } catch (e) {}
    return p;
  }

  function savePrefs(p) {
    try { localStorage.setItem(PREFS, JSON.stringify(p)); } catch (e) {}
  }

  function getBest() {
    try { return parseInt(localStorage.getItem('aftertide.best'), 10) || 0; }
    catch (e) { return 0; }
  }

  function setBest(sec) {
    try { localStorage.setItem('aftertide.best', String(Math.floor(sec))); } catch (e) {}
  }

  window.SaveSys = {
    defaultState: defaultState, load: load, save: save, clear: clear,
    loadPrefs: loadPrefs, savePrefs: savePrefs,
    getBest: getBest, setBest: setBest, KEY: KEY
  };
})();
