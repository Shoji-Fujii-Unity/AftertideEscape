/* AFTERTIDE — DOM UI, custom SVG icons, transitions, screens, modals & input wiring */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var screens = ['screen-title', 'screen-howto', 'screen-settings', 'screen-pause', 'screen-result'];
  var current = 'screen-title';
  var prefs = SaveSys.loadPrefs();

  /* Crisp inline SVG icons for all 18 inventory items (zero broken OS emoji boxes) */
  var ITEM_SVG = {
    rock: '<svg viewBox="0 0 32 32"><path d="M5 21l4-9 8-4 8 5 2 9-7 4H9z" fill="#8b908a" stroke="#454a46" stroke-width="1.5"/><path d="M9 12l8-4 4 6-7 3z" fill="#adb2aa" opacity="0.7"/></svg>',
    rustyKey: '<svg viewBox="0 0 32 32"><circle cx="10" cy="16" r="5.5" fill="none" stroke="#b87144" stroke-width="2.8"/><path d="M15 16h13m-4 0v4m-4-4v3" stroke="#b87144" stroke-width="2.6" stroke-linecap="round"/></svg>',
    brassKey: '<svg viewBox="0 0 32 32"><circle cx="10" cy="16" r="5.5" fill="none" stroke="#e4bc62" stroke-width="2.8"/><path d="M15 16h13m-3 0v4m-4-4v3.5" stroke="#e4bc62" stroke-width="2.6" stroke-linecap="round"/></svg>',
    boatKey: '<svg viewBox="0 0 32 32"><circle cx="10" cy="15" r="5" fill="#d8b058" stroke="#785a20" stroke-width="1.4"/><circle cx="10" cy="15" r="2" fill="#1b2a32"/><path d="M14.5 16h13v3.5h-2.5V18h-2.5v2.5H20V18h-5.5z" fill="#e6c470"/></svg>',
    flashlight: '<svg viewBox="0 0 32 32"><path d="M5 21l11-11 5 5-11 11a2 2 0 0 1-3 0l-2-2a2 2 0 0 1 0-3z" fill="#4f6068" stroke="#222c32" stroke-width="1.4"/><path d="M15 9l4-4 8 8-4 4z" fill="#d8b460"/><path d="M23 5l5-2-2 5z" fill="#fff0b0"/></svg>',
    noteA: '<svg viewBox="0 0 32 32"><rect x="6" y="4" width="20" height="24" rx="2" fill="#efe2c2" stroke="#8f754c" stroke-width="1.5"/><path d="M10 11h12M10 16h10M10 21h7" stroke="#5a4830" stroke-width="2" stroke-linecap="round"/></svg>',
    noteB: '<svg viewBox="0 0 32 32"><rect x="6" y="4" width="20" height="24" rx="2" fill="#f2e6c8" stroke="#8f754c" stroke-width="1.5"/><path d="M10 11h12M10 16h8M10 21h11" stroke="#5a4830" stroke-width="2" stroke-linecap="round"/></svg>',
    bottleNote: '<svg viewBox="0 0 32 32"><rect x="6" y="4" width="20" height="24" rx="2" fill="#f2e5c6" stroke="#8f754c" stroke-width="1.5"/><circle cx="11" cy="14" r="2.2" fill="#dc483c"/><circle cx="16" cy="14" r="2.2" fill="#e6b842"/><circle cx="21" cy="14" r="2.2" fill="#4692d8"/><path d="M10 21h12" stroke="#5a4830" stroke-width="1.8" stroke-linecap="round"/></svg>',
    safeNote: '<svg viewBox="0 0 32 32"><rect x="6" y="4" width="20" height="24" rx="2" fill="#f0e2be" stroke="#8f754c" stroke-width="1.5"/><rect x="10" y="10" width="12" height="6" rx="1" fill="#3a4c54"/><path d="M10 21h12" stroke="#5a4830" stroke-width="1.8" stroke-linecap="round"/></svg>',
    shovel: '<svg viewBox="0 0 32 32"><path d="M21 5l6 6-2 2-6-6z" fill="#b48a54"/><path d="M22 10L11 21" stroke="#b48a54" stroke-width="2.6" stroke-linecap="round"/><path d="M7 18l7 7-3.5 3.5a4 4 0 0 1-5.5 0l-1.5-1.5a4 4 0 0 1 0-5.5z" fill="#9eaab0" stroke="#424e54" stroke-width="1.4"/></svg>',
    sparkPlug: '<svg viewBox="0 0 32 32"><rect x="13" y="4" width="6" height="4" rx="1" fill="#c6a254"/><rect x="12" y="8" width="8" height="10" rx="1.5" fill="#eee9dc" stroke="#626a6c" stroke-width="1.2"/><rect x="11" y="18" width="10" height="5" rx="1" fill="#8b969c"/><path d="M13 23h6v4h-6zM16 27v2h3" stroke="#d8b460" stroke-width="1.8" fill="none"/></svg>',
    fuseRed: '<svg viewBox="0 0 32 32"><rect x="10" y="5" width="12" height="5" rx="1" fill="#d4ad5a"/><rect x="10" y="22" width="12" height="5" rx="1" fill="#d4ad5a"/><rect x="11" y="10" width="10" height="12" fill="#e6483e"/><path d="M16 11v10" stroke="#ffd2c8" stroke-width="2"/></svg>',
    fuseBlue: '<svg viewBox="0 0 32 32"><rect x="10" y="5" width="12" height="5" rx="1" fill="#d4ad5a"/><rect x="10" y="22" width="12" height="5" rx="1" fill="#d4ad5a"/><rect x="11" y="10" width="10" height="12" fill="#3f8ee0"/><path d="M16 11v10" stroke="#c8ecff" stroke-width="2"/></svg>',
    fuseYellow: '<svg viewBox="0 0 32 32"><rect x="10" y="5" width="12" height="5" rx="1" fill="#d4ad5a"/><rect x="10" y="22" width="12" height="5" rx="1" fill="#d4ad5a"/><rect x="11" y="10" width="10" height="12" fill="#e8c436"/><path d="M16 11v10" stroke="#fff6cc" stroke-width="2"/></svg>',
    oar: '<svg viewBox="0 0 32 32"><path d="M26 6L12 20" stroke="#c09058" stroke-width="2.8" stroke-linecap="round"/><path d="M13 17l2 2-6 8a2.5 2.5 0 0 1-3.5-3.5z" fill="#d2a266" stroke="#6c4b28" stroke-width="1.2"/></svg>',
    fuelCan: '<svg viewBox="0 0 32 32"><rect x="7" y="9" width="18" height="18" rx="3" fill="#cf3e32" stroke="#681d18" stroke-width="1.5"/><path d="M10 9V6h8v3" fill="none" stroke="#cf3e32" stroke-width="2.4"/><path d="M21 9l4-4" stroke="#e4bc48" stroke-width="2.6" stroke-linecap="round"/><path d="M11 14l10 8M21 14l-10 8" stroke="#90221a" stroke-width="1.8"/></svg>',
    crank: '<svg viewBox="0 0 32 32"><circle cx="9" cy="22" r="4" fill="#d4ae5c" stroke="#6b5222" stroke-width="1.4"/><path d="M12 19l9-9h5" fill="none" stroke="#e0bc6a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><rect x="23" y="6" width="4" height="8" rx="1.5" fill="#7a5234"/></svg>',
    coin: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="10.5" fill="#e6bc4e" stroke="#8a6820" stroke-width="1.8"/><circle cx="16" cy="16" r="7" fill="none" stroke="#fff0b0" stroke-width="1.2" stroke-dasharray="2 2"/><path d="M16 11l1.5 3.5 3.5.5-2.6 2.4.7 3.6L16 19.2 12.9 21l.7-3.6L11 15l3.5-.5z" fill="#b48426"/></svg>'
  };

  function fmt(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    var m = Math.floor(sec / 60), s = sec % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  function updateSceneViewport(forceResize) {
    var root = $('game-root'), hud = $('hud'), inventory = $('inventory');
    if (!root || !hud || !inventory) return;
    var bottom = hud.classList.contains('hidden') ? 0 :
      Math.ceil(root.getBoundingClientRect().bottom - inventory.getBoundingClientRect().top + 8);
    var value = bottom + 'px';
    if (root.style.getPropertyValue('--inventory-space') !== value) {
      root.style.setProperty('--inventory-space', value);
      forceResize = true;
    }
    if (forceResize && window.Game3D && Game3D.ready) Game3D.resize();
  }

  function show(id) {
    for (var i = 0; i < screens.length; i++) {
      var e = $(screens[i]);
      if (e) e.classList.toggle('hidden', screens[i] !== id);
    }
    current = id;
    var hud = $('hud');
    if (hud) hud.classList.toggle('hidden', id !== null);
    updateSceneViewport();
    if (id === null) { Game.setModalOpen(false); }
  }

  function applyI18n() {
    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      var key = nodes[i].getAttribute('data-i18n');
      var val = I18N.t(key);
      if (val !== key) nodes[i].textContent = val;
    }
    document.documentElement.lang = I18N.getLang();
    var langBtns = document.querySelectorAll('[data-lang]');
    for (var j = 0; j < langBtns.length; j++) {
      langBtns[j].classList.toggle('active', langBtns[j].getAttribute('data-lang') === I18N.getLang());
    }
    var cycle = $('btn-lang-cycle');
    if (cycle) {
      var ln = I18N.getLang();
      cycle.textContent = ln === 'ja' ? '日本語' : ln === 'zh' ? '中文' : 'English';
    }
    var hintBtn = $('btn-hint');
    if (hintBtn) { hintBtn.setAttribute('aria-label', I18N.t('hint')); hintBtn.setAttribute('title', I18N.t('hint')); }
    var soundBtn = $('btn-sound-quick');
    if (soundBtn) { soundBtn.setAttribute('aria-label', I18N.t('sound')); soundBtn.setAttribute('title', I18N.t('sound')); }
    var musicBtn = $('btn-music-quick');
    if (musicBtn) { musicBtn.setAttribute('aria-label', I18N.t('music')); musicBtn.setAttribute('title', I18N.t('music')); }
    var pauseBtn = $('btn-pause');
    if (pauseBtn) { pauseBtn.setAttribute('aria-label', I18N.t('pause')); pauseBtn.setAttribute('title', I18N.t('pause')); }
    var hintChip = document.querySelector('.hint-chip');
    if (hintChip) hintChip.setAttribute('title', I18N.t('hintsUsed'));
    renderInventory();
    updateLocLabel();
    var tip = $('hover-tip');
    if (tip && tip._key) tip.textContent = I18N.t(tip._key);
    updateSoundLabels();
  }

  function updateSoundLabels() {
    var sOn = AudioSys.isSoundOn();
    var mOn = AudioSys.isMusicOn();
    var s = $('btn-sound-cycle');
    if (s) s.textContent = (sOn ? '♪ ' : '× ') + I18N.t(sOn ? 'soundOn' : 'soundOff');
    var q = $('btn-sound-quick');
    if (q) { q.textContent = sOn ? '🔊' : '🔇'; q.classList.toggle('muted', !sOn); }
    var mq = $('btn-music-quick');
    if (mq) { mq.textContent = mOn ? '♪' : '♪×'; mq.classList.toggle('muted', !mOn); }
    var btn = $('btn-sound');
    if (btn) { btn.textContent = I18N.t(sOn ? 'soundOn' : 'soundOff'); btn.classList.toggle('active', sOn); }
    var m = $('btn-music');
    if (m) { m.textContent = I18N.t(mOn ? 'soundOn' : 'soundOff'); m.classList.toggle('active', mOn); }
  }

  function updateLocLabel() {
    var e = $('loc-label');
    if (e) e.textContent = I18N.t('loc') + ': ' + I18N.t('loc_' + Game.getState().loc);
  }

  function showLocBanner(loc) {
    var b = $('loc-banner'), bt = $('loc-banner-text');
    if (!b || !bt) return;
    bt.textContent = I18N.t('loc_' + loc);
    b.classList.remove('hidden');
    requestAnimationFrame(function () { b.classList.add('show'); });
    clearTimeout(showLocBanner._t);
    showLocBanner._t = setTimeout(function () {
      b.classList.remove('show');
      setTimeout(function () { b.classList.add('hidden'); }, 360);
    }, 1700);
  }

  function flashTransition() {
    var f = $('scene-fade');
    if (!f) return;
    f.classList.add('active');
    clearTimeout(flashTransition._t);
    flashTransition._t = setTimeout(function () { f.classList.remove('active'); }, 180);
  }

  function spawnRipple(x, y, isHit) {
    var wrap = $('click-fx');
    if (!wrap) return;
    var el = document.createElement('span');
    el.className = 'click-ripple' + (isHit ? ' hit' : '');
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    wrap.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 500);
  }

  function renderInventory() {
    var slots = $('inv-slots');
    if (!slots) return;
    slots.innerHTML = '';
    var items = Game.getState().items;
    var badge = $('inv-selected-badge');
    if (badge) {
      if (Game.selected) {
        badge.textContent = '✦ ' + I18N.t('item_' + Game.selected);
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }
    }
    for (var i = 0; i < items.length; i++) {
      var id = items[i];
      var b = document.createElement('button');
      b.className = 'inv-item' + (Game.selected === id ? ' selected' : '');
      b.title = I18N.t('item_' + id);
      b.innerHTML = '<span class="inv-glyph">' + (ITEM_SVG[id] || '✦') + '</span>' +
        '<span class="inv-name">' + I18N.t('item_' + id) + '</span>';
      b.addEventListener('click', function (itemId) {
        Game.selectItem(itemId);
      }.bind(null, id));
      slots.appendChild(b);
    }
    if (!items.length) {
      var empty = document.createElement('span');
      empty.className = 'inv-empty';
      empty.textContent = I18N.t('invTip');
      slots.appendChild(empty);
    }
    updateSceneViewport();
  }

  function updateHud() {
    var s = Game.getState();
    var t = $('hud-time'); if (t) t.textContent = fmt(s.elapsed);
    var l = $('loc-label'); if (l) l.textContent = I18N.t('loc') + ': ' + I18N.t('loc_' + s.loc);
    var hc = $('hint-count'); if (hc) hc.textContent = String(s.hints || 0);
    renderInventory();
  }

  /* ---------------- Modal Helpers ---------------- */
  var overlay = null;
  function openModal(id) {
    overlay = $('overlay');
    overlay.classList.remove('hidden');
    var all = overlay.querySelectorAll('.modal');
    for (var i = 0; i < all.length; i++) all[i].classList.toggle('hidden', all[i].id !== id);
    Game.setModalOpen(true);
  }
  function closeModal() {
    if (!overlay) overlay = $('overlay');
    overlay.classList.add('hidden');
    var all = overlay.querySelectorAll('.modal');
    for (var i = 0; i < all.length; i++) all[i].classList.add('hidden');
    Game.setModalOpen(false);
    Game.cancelKeypad();
  }

  var keypadValue = '';
  function keypadRefresh() {
    var d = $('keypad-display');
    if (d) d.textContent = (keypadValue + '____').slice(0, 4).split('').join(' ');
  }
  function openKeypadModal(data) {
    keypadValue = '';
    keypadRefresh();
    var led = $('keypad-led'); if (led) led.classList.remove('ok');
    var h = $('keypad-title-text');
    if (h) h.textContent = data.title || I18N.t('keypadTitle');
    openModal('modal-keypad');
  }

  function bottlesRefresh(order, wrong) {
    var wrap = $('bottle-slots');
    if (!wrap) return;
    wrap.innerHTML = '';
    for (var i = 0; i < order.length; i++) {
      var d = document.createElement('span');
      d.className = 'bottle-sel';
      d.innerHTML = '<span class="bottle-dot ' + order[i] + '"></span>';
      wrap.appendChild(d);
    }
    for (var j = order.length; j < 3; j++) {
      var e = document.createElement('span');
      e.className = 'bottle-sel empty';
      e.textContent = '○';
      wrap.appendChild(e);
    }
    if (wrong) wrap.classList.add('shake');
    else wrap.classList.remove('shake');
  }

  function fusesRefresh() {
    var s = Game.getState();
    var cols = ['red', 'blue', 'yellow'];
    var keys = { red: 'fuseSlotRed', blue: 'fuseSlotBlue', yellow: 'fuseSlotYellow' };
    var dots = { red: '●', blue: '●', yellow: '●' };
    for (var i = 0; i < cols.length; i++) {
      var c = cols[i];
      var e = $('fuse-' + c);
      if (!e) continue;
      var installed = s.flags.fuses[c];
      e.classList.toggle('installed', !!installed);
      e.textContent = I18N.t(keys[c]) + '\n' + (installed ? '✓ ON' : '○ ' + dots[c]);
    }
  }

  function toast(text) {
    var e = $('toast');
    if (!e) return;
    e.textContent = text;
    e.classList.remove('hidden');
    e.classList.add('show');
    clearTimeout(toast._t);
    clearTimeout(toast._hide);
    toast._t = setTimeout(function () {
      e.classList.remove('show');
      toast._hide = setTimeout(function () { e.classList.add('hidden'); }, 250);
    }, 2500);
  }

  /* ---------------- Bind Game Events ---------------- */
  function bindGame() {
    Game.on('message', toast);
    Game.on('transition', function () { flashTransition(); });
    Game.on('modal', function (kind, data) {
      if (kind === 'note') {
        var ti = $('note-title-text'); var bo = $('note-body-text');
        if (ti) ti.textContent = data.title || I18N.t('noteTitle');
        if (bo) bo.textContent = data.body || '';
        openModal('modal-note');
      } else if (kind === 'keypad') {
        openKeypadModal(data);
      } else if (kind === 'bottles') {
        bottlesRefresh(data.order || [], false);
        openModal('modal-bottles');
      } else if (kind === 'fuses') {
        fusesRefresh();
        openModal('modal-fuses');
      }
    });
    Game.on('change', updateHud);
    Game.on('selection', renderInventory);
    Game.on('location', function (loc) {
      updateLocLabel();
      if (current === null) showLocBanner(loc);
    });
    Game.on('bottleStep', function (d) { bottlesRefresh(d.order, false); });
    Game.on('bottleReset', function () { setTimeout(function () { bottlesRefresh([], true); }, 60); });
    Game.on('fusePlaced', fusesRefresh);
    Game.on('closeModal', closeModal);
    Game.on('win', function (r) {
      show('screen-result');
      $('result-time').textContent = fmt(r.time);
      $('result-best').textContent = fmt(r.best);
      $('result-newrecord').classList.toggle('hidden', !r.isNew);
      AudioSys.stopMusic();
    });
  }

  /* ---------------- Wire DOM Controls ---------------- */
  function wire() {
    $('btn-play').addEventListener('click', function () {
      AudioSys.resume(); AudioSys.startMusic();
      Game.newGame(); show(null); updateHud();
      showLocBanner('beach');
      toast(I18N.t('goalLine'));
    });
    $('btn-continue').addEventListener('click', function () {
      AudioSys.resume(); AudioSys.startMusic();
      Game.loadGame(); show(null); updateHud();
      showLocBanner(Game.getState().loc);
    });
    $('btn-howto').addEventListener('click', function () { AudioSys.play('click'); show('screen-howto'); });
    $('btn-settings').addEventListener('click', function () { AudioSys.play('click'); show('screen-settings'); });
    var backs = document.querySelectorAll('[data-back]');
    for (var i = 0; i < backs.length; i++) {
      backs[i].addEventListener('click', function () { AudioSys.play('click'); show(this.getAttribute('data-back')); });
    }
    $('btn-pause').addEventListener('click', function () { AudioSys.play('click'); show('screen-pause'); });
    $('btn-resume').addEventListener('click', function () { AudioSys.play('click'); show(null); });
    $('btn-restart').addEventListener('click', function () {
      AudioSys.play('click'); AudioSys.startMusic();
      Game.newGame(); show(null); updateHud(); showLocBanner('beach');
    });
    $('btn-quit').addEventListener('click', function () { AudioSys.play('click'); show('screen-title'); refreshTitle(); });
    $('btn-again').addEventListener('click', function () {
      AudioSys.resume(); AudioSys.startMusic();
      Game.newGame(); show(null); updateHud(); showLocBanner('beach');
    });
    $('btn-result-menu').addEventListener('click', function () { AudioSys.play('click'); show('screen-title'); refreshTitle(); });

    $('btn-hint').addEventListener('click', function () {
      var txt = Game.hint();
      $('hint-text').textContent = txt;
      openModal('modal-hint');
      AudioSys.play('hint');
    });
    $('btn-sound-quick').addEventListener('click', toggleSound);
    if ($('btn-music-quick')) $('btn-music-quick').addEventListener('click', toggleMusic);
    $('btn-sound-cycle').addEventListener('click', toggleSound);
    $('btn-sound').addEventListener('click', toggleSound);
    $('btn-music').addEventListener('click', toggleMusic);

    // Volume sliders
    var vs = $('vol-sfx'), vm = $('vol-music');
    if (vs) {
      vs.value = String(Math.round((prefs.sfxVol !== undefined ? prefs.sfxVol : 0.78) * 100));
      vs.addEventListener('input', function () {
        prefs.sfxVol = parseInt(this.value, 10) / 100;
        AudioSys.setVolumes(prefs.sfxVol, prefs.musicVol);
        SaveSys.savePrefs(prefs);
      });
      vs.addEventListener('change', function () { AudioSys.play('click'); });
    }
    if (vm) {
      vm.value = String(Math.round((prefs.musicVol !== undefined ? prefs.musicVol : 0.65) * 100));
      vm.addEventListener('input', function () {
        prefs.musicVol = parseInt(this.value, 10) / 100;
        AudioSys.setVolumes(prefs.sfxVol, prefs.musicVol);
        SaveSys.savePrefs(prefs);
      });
    }

    var langBtns = document.querySelectorAll('[data-lang]');
    for (var j = 0; j < langBtns.length; j++) {
      langBtns[j].addEventListener('click', function () {
        AudioSys.play('click');
        I18N.setLang(this.getAttribute('data-lang'));
        prefs.lang = I18N.getLang(); SaveSys.savePrefs(prefs);
        applyI18n();
      });
    }
    $('btn-lang-cycle').addEventListener('click', function () {
      AudioSys.play('click');
      var langs = I18N.langs;
      var idx = langs.indexOf(I18N.getLang());
      I18N.setLang(langs[(idx + 1) % langs.length]);
      prefs.lang = I18N.getLang(); SaveSys.savePrefs(prefs);
      applyI18n();
    });

    $('btn-reset').addEventListener('click', function () { AudioSys.play('click'); $('reset-confirm').classList.remove('hidden'); });
    $('btn-reset-no').addEventListener('click', function () { AudioSys.play('click'); $('reset-confirm').classList.add('hidden'); });
    $('btn-reset-yes').addEventListener('click', function () {
      SaveSys.clear();
      $('reset-confirm').classList.add('hidden');
      refreshTitle();
      AudioSys.play('click');
      toast(I18N.getLang() === 'ja' ? '削除しました' : I18N.getLang() === 'zh' ? '已删除' : 'Deleted');
    });

    var closes = document.querySelectorAll('[data-close]');
    for (var k = 0; k < closes.length; k++) closes[k].addEventListener('click', function () { AudioSys.play('click'); closeModal(); });
    // Click backdrop outside modal to close cleanly
    $('overlay').addEventListener('click', function (ev) {
      if (ev.target === $('overlay')) { AudioSys.play('click'); closeModal(); }
    });

    var digits = document.querySelectorAll('[data-digit]');
    for (var d = 0; d < digits.length; d++) {
      digits[d].addEventListener('click', function () {
        var v = this.getAttribute('data-digit');
        if (v === 'clear') keypadValue = '';
        else if (v === 'back') keypadValue = keypadValue.slice(0, -1);
        else if (/^[0-9]$/.test(v) && keypadValue.length < 4) keypadValue += v;
        keypadRefresh();
        AudioSys.play('keypad', v);
      });
    }
    $('keypad-enter').addEventListener('click', function () {
      var ok = Game.submitCode(keypadValue);
      var led = $('keypad-led');
      if (ok) {
        if (led) led.classList.add('ok');
        keypadValue = ''; keypadRefresh();
        setTimeout(closeModal, 180);
      } else {
        var disp = $('keypad-display');
        if (disp) { disp.classList.remove('shake'); void disp.offsetWidth; disp.classList.add('shake'); }
        keypadValue = ''; keypadRefresh();
      }
    });

    var bBtns = document.querySelectorAll('[data-bottle]');
    for (var b = 0; b < bBtns.length; b++) {
      bBtns[b].addEventListener('click', function () {
        Game.tapBottle(this.getAttribute('data-bottle'));
      });
    }
    var fBtns = document.querySelectorAll('[data-fuse]');
    for (var fb = 0; fb < fBtns.length; fb++) {
      fBtns[fb].addEventListener('click', function () {
        Game.placeFuse(this.getAttribute('data-fuse'));
        fusesRefresh();
      });
    }

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!overlay.classList.contains('hidden')) closeModal();
        else if (current === null) show('screen-pause');
        else if (current !== 'screen-title') show('screen-title');
      }
      if (!overlay.classList.contains('hidden') && Game.keypadCtx && e.key >= '0' && e.key <= '9') {
        if (keypadValue.length < 4) keypadValue += e.key;
        keypadRefresh();
        AudioSys.play('keypad', e.key);
      }
      if (!overlay.classList.contains('hidden') && Game.keypadCtx && e.key === 'Backspace') {
        keypadValue = keypadValue.slice(0, -1);
        keypadRefresh();
        AudioSys.play('keypad', 'back');
      }
      if (!overlay.classList.contains('hidden') && e.key === 'Enter' && Game.keypadCtx) {
        $('keypad-enter').click();
      }
    });

    window.addEventListener('resize', function () {
      updateSceneViewport(true);
      checkOrientation();
    });
    document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
    checkOrientation();
  }

  function toggleSound() {
    var on = !AudioSys.isSoundOn();
    AudioSys.setSound(on);
    prefs.sound = on; SaveSys.savePrefs(prefs);
    updateSoundLabels();
    if (on) AudioSys.play('click');
  }
  function toggleMusic() {
    var on = !AudioSys.isMusicOn();
    AudioSys.resume();
    AudioSys.setMusic(on);
    prefs.music = on; SaveSys.savePrefs(prefs);
    updateSoundLabels();
    if (on) AudioSys.startMusic();
  }

  function checkOrientation() {
    var hint = $('rotate-hint');
    if (!hint) return;
    var portrait = window.innerHeight > window.innerWidth && window.innerWidth < 900;
    hint.classList.toggle('hidden', !portrait);
  }

  function refreshTitle() {
    var c = $('btn-continue');
    if (c) c.classList.toggle('hidden', !Game.hasSave());
    var best = SaveSys.getBest();
    var sb = $('title-best');
    if (sb) sb.textContent = best ? I18N.t('winBest') + ': ' + fmt(best) : '';
  }

  /* ---------------- Boot ---------------- */
  function boot() {
    overlay = $('overlay');
    I18N.setLang(prefs.lang || 'ja');
    AudioSys.setVolumes(prefs.sfxVol, prefs.musicVol);
    AudioSys.setSound(prefs.sound !== false);
    AudioSys.setMusic(prefs.music !== false);

    var ok = false;
    try { ok = Game3D.init($('scene-canvas')); } catch (e) { ok = false; }
    if (!ok) {
      var warn = document.createElement('div');
      warn.className = 'webgl-warn';
      warn.textContent = 'WebGL is not available in this browser.';
      document.body.appendChild(warn);
    }

    var lastHoverId = null;
    Game3D.onInteract = function (id) { Game.interact(id); };
    Game3D.onClickFX = function (x, y, hit) { if (current === null) spawnRipple(x, y, hit); };
    Game3D.onHover = function (id, x, y) {
      var tip = $('hover-tip');
      if (!tip) return;
      if (id && current === null) {
        if (id !== lastHoverId) {
          lastHoverId = id;
          AudioSys.play('hover');
        }
        tip._key = H_NAME[id];
        tip.textContent = I18N.t(tip._key);
        tip.classList.remove('hidden');
        var tw = tip.offsetWidth || 120;
        var left = Math.min(window.innerWidth - tw - 12, x + 14);
        var top = Math.max(56, Math.min(window.innerHeight - 108, y - 34));
        tip.style.left = left + 'px';
        tip.style.top = top + 'px';
      } else {
        lastHoverId = null;
        tip.classList.add('hidden');
        tip._key = null;
      }
    };
    Game3D.applyState(Game.getState(), true);

    bindGame();
    wire();
    applyI18n();
    I18N.onChange(function () {
      if (window.Game3D && Game3D.ready) Game3D.setLocation(Game.getState().loc);
    });
    refreshTitle();
    show('screen-title');
    setInterval(function () { Game.tick(); if (current === null) updateHud(); }, 1000);
  }

  var H_NAME = {
    rock: 'obj_rock', palm: 'obj_palm', coconut: 'obj_coconut', driftwood: 'obj_driftwood',
    hut: 'obj_hut', sign: 'obj_sign', drawer: 'obj_drawer', guestbook: 'obj_guestbook',
    notice: 'obj_notice', clock: 'obj_clock', plant: 'obj_plant', closet: 'obj_closet',
    elevator: 'obj_elevator', safe: 'obj_safe', suitcase: 'obj_suitcase', mirror: 'obj_mirror',
    corner: 'obj_corner', window: 'obj_window', tableNote: 'obj_tableNote', bottles: 'obj_bottles',
    jukebox: 'obj_jukebox', valve: 'obj_valve', grate: 'obj_grate', poolhouse: 'obj_poolhouse',
    fusebox: 'obj_fusebox', crate: 'obj_crate', generator: 'obj_generator', locker: 'obj_locker',
    winch: 'obj_winch', boat: 'obj_boat', shed: 'obj_shed', keypad: 'obj_keypad', dock: 'obj_dock',
    go_beach: 'loc_beach', go_lobby: 'loc_lobby', go_room: 'loc_room',
    go_restaurant: 'loc_restaurant', go_pool: 'loc_pool', go_machine: 'loc_machine',
    go_boathouse: 'loc_boathouse', go_harbor: 'loc_harbor'
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
