/* AFTERTIDE — game rules, inventory and puzzle state machine */
(function () {
  'use strict';

  var Game = { selected: null, keypadCtx: null, bottleOrder: [] };
  var state = SaveSys.defaultState();
  var handlers = {};

  var CODES = { suitcase: '815', safe: '472', gate: '2413' };
  var BOTTLE_ORDER = ['red', 'gold', 'blue'];

  var NOUSE = {
    ja: 'ここでは使えないようだ。',
    en: 'That does not work here.',
    zh: '在这里用不上。'
  };

  function on(evt, fn) { (handlers[evt] = handlers[evt] || []).push(fn); }
  function emit(evt, a, b) {
    var list = handlers[evt] || [];
    for (var i = 0; i < list.length; i++) list[i](a, b);
  }
  function msg(key) { emit('message', I18N.t(key)); }
  function say(text) { emit('message', text); }
  function modal(kind, data) { emit('modal', kind, data || {}); }
  function sfx(n, arg) { AudioSys.play(n, arg); }

  function commit() {
    SaveSys.save(state);
    if (window.Game3D && Game3D.ready) Game3D.applyState(state);
    if (window.AudioSys && AudioSys.setFlags) AudioSys.setFlags(state.flags);
    emit('change', state);
  }

  function has(item) { return state.items.indexOf(item) >= 0; }
  function give(item, msgKey, sound) {
    if (!has(item)) state.items.push(item);
    if (msgKey) msg(msgKey);
    sfx(sound || 'pickup');
    commit();
  }
  function flag(k, v) { state.flags[k] = v === undefined ? true : v; }
  function done(k) { return !!state.flags[k]; }

  /* ---------------- navigation ---------------- */
  var LOC_FROM = {
    go_beach: 'beach', go_lobby: 'lobby', go_room: 'room',
    go_restaurant: 'restaurant', go_pool: 'pool',
    go_machine: 'machine', go_boathouse: 'boathouse', go_harbor: 'harbor'
  };

  function go(loc) {
    if (state.loc === loc) return;
    state.loc = loc;
    if (window.AudioSys && AudioSys.setLocation) AudioSys.setLocation(loc, state.flags);
    emit('transition', loc);
    if (window.Game3D && Game3D.ready) Game3D.setLocation(loc);
    sfx('open');
    commit();
    emit('location', loc);
    say(I18N.t('loc_' + loc));
  }

  /* ---------------- keypad ---------------- */
  function openKeypad(ctx) {
    Game.keypadCtx = ctx;
    var title = ctx === 'suitcase' ? 'keypadSuitcase' : ctx === 'safe' ? 'keypadSafe' : 'keypadGate';
    modal('keypad', { title: I18N.t(title), code: '' });
    sfx('click');
  }

  function submitCode(code) {
    var ctx = Game.keypadCtx;
    if (!ctx) return false;
    if (code === CODES[ctx]) {
      sfx('unlock');
      msg('keypadRight');
      Game.keypadCtx = null;
      if (ctx === 'suitcase') {
        flag('suitcaseOpen');
        if (!has('sparkPlug')) state.items.push('sparkPlug');
        if (!has('fuseRed')) state.items.push('fuseRed');
        emit('message', I18N.t('msg_taken') + I18N.t('item_sparkPlug') + ' + ' + I18N.t('item_fuseRed'));
        commit();
      } else if (ctx === 'safe') {
        flag('safeOpen');
        if (!has('boatKey')) state.items.push('boatKey');
        emit('message', I18N.t('msg_taken') + I18N.t('item_boatKey'));
        commit();
      } else if (ctx === 'gate') {
        flag('gateOpen');
        msg('msg_gateOpen');
        sfx('gate');
        commit();
      }
      return true;
    }
    sfx('error');
    msg(ctx === 'gate' ? 'msg_gateWrong' : 'keypadWrong');
    return false;
  }

  /* ---------------- bottle shelf ---------------- */
  function openBottles() {
    Game.bottleOrder = [];
    modal('bottles', { order: [] });
    sfx('click');
  }
  function tapBottle(color) {
    sfx('bottle', color);
    Game.bottleOrder.push(color);
    emit('bottleStep', { color: color, order: Game.bottleOrder.slice() });
    if (Game.bottleOrder.length < 3) return;
    var ok = true;
    for (var i = 0; i < 3; i++) if (Game.bottleOrder[i] !== BOTTLE_ORDER[i]) ok = false;
    Game.bottleOrder = [];
    if (ok) {
      flag('bottlesSolved');
      if (!has('safeNote')) state.items.push('safeNote');
      if (!has('fuseYellow')) state.items.push('fuseYellow');
      msg('msg_bottleSolved');
      emit('message', I18N.t('msg_taken') + I18N.t('item_safeNote') + ' + ' + I18N.t('item_fuseYellow'));
      sfx('unlock');
      emit('closeModal');
      commit();
    } else {
      msg('msg_bottleWrong');
      sfx('error');
      Game.bottleOrder = [];
      emit('bottleReset');
    }
  }

  /* ---------------- fuse box ---------------- */
  function openFuses() { modal('fuses', {}); sfx('click'); }
  function placeFuse(color) {
    var item = color === 'red' ? 'fuseRed' : color === 'blue' ? 'fuseBlue' : 'fuseYellow';
    if (!has(item)) { msg('msg_noItem'); sfx('error'); return false; }
    if (!state.flags.fuses) state.flags.fuses = { red: false, blue: false, yellow: false };
    if (state.flags.fuses[color]) { msg('msg_already'); return false; }
    state.flags.fuses[color] = true;
    var idx = state.items.indexOf(item);
    if (idx >= 0) state.items.splice(idx, 1);
    msg('msg_fusePlaced');
    sfx('fuse');
    emit('fusePlaced', color);
    var all = state.flags.fuses.red && state.flags.fuses.blue && state.flags.fuses.yellow;
    if (all) { msg('msg_fuseComplete'); sfx('power'); }
    commit();
    return true;
  }

  /* ---------------- generator ---------------- */
  function tryGenerator() {
    if (done('generatorOn')) { msg('msg_already'); return; }
    if (!state.flags.fuelAdded) {
      if (!has('fuelCan')) { msg('msg_generatorNeed'); sfx('error'); return; }
      state.items.splice(state.items.indexOf('fuelCan'), 1);
      state.flags.fuelAdded = true;
      msg('msg_fuelAdded');
    }
    if (!state.flags.plugAdded) {
      if (!has('sparkPlug')) { msg('msg_generatorNeed'); sfx('error'); return; }
      state.items.splice(state.items.indexOf('sparkPlug'), 1);
      state.flags.plugAdded = true;
      msg('msg_plugAdded');
    }
    var fu = state.flags.fuses;
    if (!(fu.red && fu.blue && fu.yellow)) { msg('msg_generatorNeed'); sfx('error'); commit(); return; }
    flag('generatorOn');
    msg('msg_generatorReady');
    sfx('power');
    AudioSys.play('success');
    commit();
  }

  /* ---------------- examine (no item selected) ---------------- */
  function examine(id) {
    var f = state.flags;
    switch (id) {
      case 'rock':
        if (!done('rockTaken')) { flag('rockTaken'); give('rock', 'msg_rockTaken'); }
        else msg('msg_already');
        break;
      case 'palm':
        if (!done('palmShaken')) { flag('palmShaken'); msg('msg_palmShake'); sfx('shake'); commit(); }
        else msg('msg_already');
        break;
      case 'coconut':
        if (done('coconutCracked')) msg('msg_already');
        else if (!done('palmShaken')) msg('msg_noItem');
        else msg('msg_needRock');
        break;
      case 'driftwood':
        if (!done('driftwoodSearched')) { flag('driftwoodSearched'); give('rustyKey', 'msg_driftwood'); }
        else msg('msg_already');
        break;
      case 'hut':
        if (!done('hutOpen')) msg('msg_hutLocked');
        else if (!done('flashlightTaken')) { flag('flashlightTaken'); give('flashlight', 'msg_flashlightTaken'); }
        else msg('msg_already');
        break;
      case 'sign':
        flag('signRead'); modal('note', { title: I18N.t('mapTitle'), body: I18N.t('msg_mapText') }); sfx('paper'); commit();
        break;
      case 'guestbook':
        flag('guestbookRead'); modal('note', { title: I18N.t('noteTitle'), body: I18N.t('msg_guestbook') + '\n' + I18N.t('msg_clock') }); sfx('paper'); commit();
        break;
      case 'notice':
        flag('noticeRead'); modal('note', { title: I18N.t('mapTitle'), body: I18N.t('msg_noticeRead') + '\n' + I18N.t('msg_mapText') }); sfx('paper'); commit();
        break;
      case 'plant':
        if (!done('plantSearched')) { flag('plantSearched'); give('brassKey', 'msg_plant'); }
        else msg('msg_already');
        break;
      case 'drawer':
        if (!done('drawerOpen')) msg('msg_drawerLocked');
        else if (!has('noteB')) { give('noteB', 'msg_drawerOpen'); modal('note', { title: I18N.t('noteTitle'), body: I18N.t('msg_noteB') }); }
        else msg('msg_already');
        break;
      case 'clock':
        flag('clockRead'); modal('note', { title: I18N.t('obj_clock'), body: I18N.t('msg_clock') }); sfx('click'); commit();
        break;
      case 'closet':
        if (!done('closetSearched')) { flag('closetSearched'); give('shovel', 'msg_closet'); }
        else msg('msg_already');
        break;
      case 'elevator':
        if (done('generatorOn')) { msg('msg_already'); go('room'); }
        else { msg('msg_elevatorOff'); sfx('error'); flag('elevatorChecked'); commit(); }
        break;
      case 'safe':
        if (!done('safeOpen')) openKeypad('safe');
        else if (!has('boatKey')) { give('boatKey', 'msg_taken'); }
        else msg('msg_already');
        break;
      case 'suitcase':
        if (!done('suitcaseOpen')) openKeypad('suitcase');
        else msg('msg_already');
        break;
      case 'mirror':
        if (!done('mirrorWiped')) { flag('mirrorWiped'); sfx('mirror'); modal('note', { title: I18N.t('obj_mirror'), body: I18N.t('msg_mirrorText') }); commit(); }
        else msg('msg_already');
        break;
      case 'corner':
        if (done('cornerSearched')) msg('msg_cornerEmpty');
        else { msg('msg_cornerDark'); sfx('error'); }
        break;
      case 'window':
        flag('windowSeen'); sfx('click'); modal('note', { title: I18N.t('obj_window'), body: I18N.t('msg_windowText') }); commit();
        break;
      case 'tableNote':
        if (!done('tableNoteRead')) {
          flag('tableNoteRead');
          give('bottleNote', 'msg_tableNote', 'paper');
          modal('note', { title: I18N.t('noteTitle'), body: I18N.t('msg_bottleNoteText') });
        } else msg('msg_already');
        break;
      case 'bottles':
        if (done('bottlesSolved')) msg('msg_bottleSolved');
        else openBottles();
        break;
      case 'jukebox':
        flag('jukeboxChecked');
        msg(done('generatorOn') ? 'msg_jukeboxOn' : 'msg_jukeboxOff');
        if (done('generatorOn')) { AudioSys.startMusic(); sfx('jukebox'); }
        else sfx('error');
        commit();
        break;
      case 'valve':
        if (!done('valveTurned')) { flag('valveTurned'); msg('msg_valve'); sfx('water'); commit(); }
        else msg('msg_already');
        break;
      case 'grate':
        if (done('grateOpen')) { if (!has('coin')) give('coin', 'msg_taken'); else msg('msg_already'); }
        else if (!done('valveTurned')) { msg('msg_grateNeed'); sfx('error'); }
        else msg('msg_grateNeed');
        break;
      case 'poolhouse':
        if (done('poolhouseOpen')) { if (!has('oar')) give('oar', 'msg_poolhouseOpen'); else msg('msg_already'); }
        else msg('msg_poolhouseDark');
        break;
      case 'fusebox':
        openFuses();
        break;
      case 'crate':
        if (!done('crateSearched')) { flag('crateSearched'); give('crank', 'msg_taken'); }
        else msg('msg_already');
        break;
      case 'generator':
        tryGenerator();
        break;
      case 'locker':
        if (!done('lockerOpen')) { flag('lockerOpen'); give('fuelCan', 'msg_locker'); }
        else if (!has('fuelCan') && !done('fuelAdded')) give('fuelCan', 'msg_taken');
        else msg('msg_already');
        break;
      case 'winch':
        if (done('winchLowered')) msg('msg_already');
        else msg('msg_winchNeed');
        break;
      case 'boat':
        if (done('boatUnlocked')) { msg('msg_boatUnlocked'); go('harbor'); }
        else msg('msg_boatLocked');
        break;
      case 'shed':
        flag('shedChecked'); modal('note', { title: I18N.t('obj_shed'), body: I18N.t('msg_shedText') }); commit();
        break;
      case 'keypad':
        if (done('generatorOn')) openKeypad('gate');
        else { msg('msg_gateNeedPower'); sfx('error'); }
        flag('keypadSeen'); commit();
        break;
      case 'dock':
        if (done('gateOpen') && done('winchLowered') && done('boatUnlocked')) win();
        else msg('msg_escapeNeed');
        break;
      default:
        break;
    }
  }

  /* ---------------- item on object ---------------- */
  function useItem(item, target) {
    switch (target) {
      case 'coconut':
        if (item === 'rock' && done('palmShaken') && !done('coconutCracked')) {
          flag('coconutCracked');
          var idx = state.items.indexOf('rock'); if (idx >= 0) state.items.splice(idx, 1);
          give('noteA', 'msg_coconutCrack', 'crack');
          modal('note', { title: I18N.t('item_noteA'), body: I18N.t('msg_noteA') });
        } else { say(NOUSE[I18N.getLang()] || NOUSE.en); sfx('error'); }
        break;
      case 'hut':
        if (item === 'rustyKey' && !done('hutOpen')) { flag('hutOpen'); msg('msg_hutOpen'); sfx('unlock'); commit(); }
        else { say(NOUSE[I18N.getLang()] || NOUSE.en); sfx('error'); }
        break;
      case 'drawer':
        if (item === 'brassKey' && !done('drawerOpen')) { flag('drawerOpen'); msg('msg_drawerOpen'); sfx('unlock'); commit(); }
        else { say(NOUSE[I18N.getLang()] || NOUSE.en); sfx('error'); }
        break;
      case 'corner':
        if (item === 'flashlight' && !done('cornerSearched')) {
          flag('cornerSearched'); flag('blueFuseFound');
          sfx('flashlight');
          give('fuseBlue', 'msg_fuseBlue');
        } else msg('msg_cornerEmpty');
        break;
      case 'poolhouse':
        if (item === 'flashlight' && !done('poolhouseOpen')) { flag('poolhouseOpen'); msg('msg_poolhouseOpen'); sfx('flashlight'); commit(); }
        else { say(NOUSE[I18N.getLang()] || NOUSE.en); sfx('error'); }
        break;
      case 'grate':
        if (item === 'shovel' && done('valveTurned') && !done('grateOpen')) { flag('grateOpen'); msg('msg_grateOpen'); sfx('metal'); commit(); }
        else if (!done('valveTurned')) { msg('msg_grateNeed'); sfx('error'); }
        else { say(NOUSE[I18N.getLang()] || NOUSE.en); sfx('error'); }
        break;
      case 'fusebox':
        if (item === 'fuseRed') placeFuse('red');
        else if (item === 'fuseBlue') placeFuse('blue');
        else if (item === 'fuseYellow') placeFuse('yellow');
        else say(NOUSE[I18N.getLang()] || NOUSE.en);
        break;
      case 'generator':
        if (item === 'fuelCan') {
          if (!done('fuelAdded')) { state.items.splice(state.items.indexOf('fuelCan'), 1); state.flags.fuelAdded = true; msg('msg_fuelAdded'); sfx('click'); commit(); tryGenerator(); }
          else msg('msg_already');
        } else if (item === 'sparkPlug') {
          if (!done('plugAdded')) { state.items.splice(state.items.indexOf('sparkPlug'), 1); state.flags.plugAdded = true; msg('msg_plugAdded'); sfx('click'); commit(); tryGenerator(); }
          else msg('msg_already');
        } else if (item === 'fuseRed') placeFuse('red');
        else if (item === 'fuseBlue') placeFuse('blue');
        else if (item === 'fuseYellow') placeFuse('yellow');
        else tryGenerator();
        break;
      case 'winch':
        if (item === 'crank' && done('generatorOn') && !done('winchLowered')) { flag('winchLowered'); msg('msg_winchDown'); sfx('winch'); commit(); }
        else if (!done('generatorOn')) { msg('msg_winchNeed'); sfx('error'); }
        else { say(NOUSE[I18N.getLang()] || NOUSE.en); sfx('error'); }
        break;
      case 'boat':
        if (item === 'boatKey' && done('winchLowered') && !done('boatUnlocked')) { flag('boatUnlocked'); msg('msg_boatUnlocked'); sfx('unlock'); commit(); }
        else if (!done('winchLowered')) msg('msg_winchNeed');
        else say(NOUSE[I18N.getLang()] || NOUSE.en);
        break;
      case 'jukebox':
        if (item === 'bottleNote') { msg('msg_jukeboxText'); modal('note', { title: I18N.t('obj_jukebox'), body: I18N.t('msg_jukeboxText') }); }
        else say(NOUSE[I18N.getLang()] || NOUSE.en);
        break;
      default:
        say(NOUSE[I18N.getLang()] || NOUSE.en);
        sfx('error');
        break;
    }
    Game.selected = null;
    emit('selection', null);
  }

  /* ---------------- public API ---------------- */
  Game.on = on;
  Game.getState = function () { return state; };
  Game.newGame = function () {
    state = SaveSys.defaultState();
    state.flags.fuelAdded = false;
    state.flags.plugAdded = false;
    Game.selected = null;
    Game.keypadCtx = null;
    SaveSys.clear();
    if (window.AudioSys && AudioSys.setLocation) AudioSys.setLocation('beach', state.flags);
    if (window.Game3D && Game3D.ready) Game3D.setLocation('beach');
    commit();
    emit('location', 'beach');
  };
  Game.loadGame = function () {
    var s = SaveSys.load();
    if (!s) return false;
    state = s;
    if (state.flags.fuelAdded === undefined) state.flags.fuelAdded = false;
    if (state.flags.plugAdded === undefined) state.flags.plugAdded = false;
    Game.selected = null;
    if (window.AudioSys && AudioSys.setLocation) AudioSys.setLocation(state.loc, state.flags);
    if (window.Game3D && Game3D.ready) Game3D.setLocation(state.loc);
    commit();
    emit('location', state.loc);
    return true;
  };
  Game.hasSave = function () { return !!SaveSys.load(); };

  Game.selectItem = function (id) {
    Game.selected = Game.selected === id ? null : id;
    emit('selection', Game.selected);
    sfx('click');
  };
  Game.interact = function (id) {
    if (id.indexOf('go_') === 0) {
      Game.selected = null; emit('selection', null);
      go(LOC_FROM[id]);
      return;
    }
    if (Game.selected) useItem(Game.selected, id);
    else examine(id);
  };
  Game.submitCode = submitCode;
  Game.tapBottle = tapBottle;
  Game.placeFuse = placeFuse;
  Game.getBottleOrder = function () { return Game.bottleOrder.slice(); };
  Game.tick = function () {
    if (!state.flags.won && !modalOpen) { state.elapsed += 1; if (state.elapsed % 10 === 0) SaveSys.save(state); }
  };
  var modalOpen = false;
  Game.setModalOpen = function (v) { modalOpen = !!v; };

  Game.cancelKeypad = function () { Game.keypadCtx = null; };

  Game.hint = function () {
    var f = state.flags;
    var keys = [
      [!f.rockTaken || !f.palmShaken || !f.driftwoodSearched, 'hint_1'],
      [!f.hutOpen && !has('rustyKey'), 'hint_2'],
      [!f.suitcaseOpen, 'hint_3'],
      [!f.drawerOpen && !has('brassKey'), 'hint_4'],
      [!f.bottlesSolved, 'hint_5'],
      [!(f.fuses.red && f.fuses.blue && f.fuses.yellow), 'hint_6'],
      [!f.generatorOn, 'hint_7'],
      [!f.safeOpen && !has('boatKey'), 'hint_8'],
      [!f.gateOpen, 'hint_9'],
      [!f.winchLowered || !f.boatUnlocked, 'hint_10']
    ];
    var key = 'hint_10';
    for (var i = 0; i < keys.length; i++) if (keys[i][0]) { key = keys[i][1]; break; }
    state.hints++;
    commit();
    return I18N.t(key);
  };

  function win() {
    flag('won');
    var best = SaveSys.getBest();
    var isNew = !best || state.elapsed < best;
    if (isNew) SaveSys.setBest(state.elapsed);
    msg('msg_won');
    sfx('win');
    commit();
    emit('win', { time: state.elapsed, best: isNew ? state.elapsed : best, isNew: isNew });
  }
  Game.win = win;

  window.Game = Game;
})();
