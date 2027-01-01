// 🆕 Экраны UI (меню, магазин, библиотека)
var UIScreens = {
  openStartScreen: function () {
    GameLogic.resetRun();
    document.body.classList.remove('ingame', 'paused', 'gameover', 'levelup');
    if (typeof Renderer !== 'undefined' && Renderer.clear) Renderer.clear();
    this.closeAll('start');
    this.currentScreen = 'splash';
    AudioManager.playMusic('assets/music/music_main.ogg');
    // 🆕 Заставка: кнопка «Войти»
    var panel = document.createElement('div');
    panel.className = 'ui-panel splash-panel';
    var h = '';
    h += '<div class="splash-title">' + Lang.t('splash_title') + '</div>';
    h += '<div class="splash-subtitle">' + Lang.t('splash_subtitle') + '</div>';
    h += '<button class="ui-btn primary splash-enter" id="splash-enter">' + Lang.t('splash_enter') + '</button>';
    h += '</div>';
    h += '<div class="splash-footer">' + Lang.t('splash_footer') + '</div>';
    panel.innerHTML = h;
    this.container.appendChild(panel);

    var self = this;
    panel.querySelector('#splash-enter').onclick = function () {
      self.openMainMenu();
    };
  },

  openMainMenu: function () {
    GameLogic.resetRun();
    // 🆕 снять затемнение настроек
    var ov3 = document.getElementById('settings-overlay');
    if (ov3) ov3.classList.remove('open');
    document.body.classList.remove('ingame', 'paused', 'gameover', 'levelup');
    if (typeof Renderer !== 'undefined' && Renderer.clear) Renderer.clear();
    this.closeAll('start');
    this.currentScreen = 'mainMenu';
    AudioManager.playMusic('assets/music/music_main.ogg');
    var self = this;
    var panel = document.createElement('div');
    panel.className = 'ui-panel';
    var h = '';
    h += '<h2 class="menu-title">' + Lang.t('menu_title') + '</h2>';
    h += '<div class="menu-grid">';
    h += '<button class="menu-btn" id="menu-play">' + Lang.t('menu_play') + '</button>';
    h += '<button class="menu-btn" id="menu-basalt">' + Lang.t('menu_basalt') + '</button>';
    h += '<button class="menu-btn" id="menu-exchange">' + Lang.t('menu_exchange') + '</button>';
    h += '<button class="menu-btn" id="menu-library">' + Lang.t('menu_library') + '</button>';
    h += '<button class="menu-btn" id="menu-lang">' + Lang.t('menu_lang') + '</button>';
    h += '</div>';
    panel.innerHTML = h;
    panel.querySelector('#menu-lang').onclick = function () {
      Lang.set(Lang.current === 'ru' ? 'en' : 'ru');
      self.openMainMenu();
    };
    panel.querySelector('#menu-play').onclick = function () { self.openRunSelect(); };
    panel.querySelector('#menu-basalt').onclick = function () { self.openPreRunShop(); };
    panel.querySelector('#menu-exchange').onclick = function () { self.openExchange(); };
    panel.querySelector('#menu-library').onclick = function () { self.openLibrary(); };
    this.container.appendChild(panel);
  },

  openRunSelect: function () {
    document.body.classList.remove('ingame', 'paused', 'gameover', 'levelup');
    UI.closeAll('start');
    this.currentScreen = 'runSelect';
    var self = this;
    var save = SaveSystem.load();
    var unlocked = save.unlockedRuns || 1;
    var current = 0;

    var panel = document.createElement('div');
    panel.className = 'ui-panel';

    // 🆕 верхняя полоса (одна для всех)
    var topBar = this._buildTopBar({
      back: {
        id: 'run-select-back',
        label: Lang.t('back'),
        onClick: function () { UI.openMainMenu(); }
      },
    });
    panel.appendChild(topBar);

    // 🆕 содержимое (превью + стрелки + старт)
    var body = document.createElement('div');
    body.innerHTML = '<div class="run-select-row">' +
      '<button class="run-arrow" id="run-prev" style="visibility:hidden">◀</button>' +
      '<div class="run-preview" id="run-preview"></div>' +
      '<button class="run-arrow" id="run-next" style="visibility:hidden">▶</button>' +
      '</div>' +
      '<div class="button-row"><button class="ui-btn primary" id="run-start">' + Lang.t('run_start') + '</button></div>';
    panel.appendChild(body);

    this.container.appendChild(panel);
    if (this._makeDraggable) this._makeDraggable(panel, panel);

    var preview = panel.querySelector('#run-preview');
    var prevBtn = panel.querySelector('#run-prev');
    var nextBtn = panel.querySelector('#run-next');
    var render = function () {
      var cfg = CONFIG.runs[current];
      // 🆕 музыка биома при выборе
      if (cfg && cfg.music) {
        AudioManager.playMusic(cfg.music);
      }
      preview.style.background = 'linear-gradient(135deg, #1a2a4a, #3a4a90)';
      preview.style.backgroundImage = '';
      preview.innerHTML = '<div class="run-name">' + Lang.t(cfg.biome) + '</div>';
      var img = new Image();
      img.onload = function () {
        preview.style.background = '';
        preview.style.backgroundImage = 'url(' + cfg.preview + ')';
        preview.style.backgroundSize = 'cover';
        preview.style.backgroundPosition = 'center';
      };
      img.onerror = function () { /* градиент */ };
      img.src = cfg.preview;
      prevBtn.style.visibility = (current > 0) ? 'visible' : 'hidden';
      nextBtn.style.visibility = (current < CONFIG.runs.length - 1 && current < unlocked - 1) ? 'visible' : 'hidden';
    };

    render();
    prevBtn.onclick = function () { if (current > 0) { current--; render(); } };
    nextBtn.onclick = function () { if (current < unlocked - 1 && current < CONFIG.runs.length - 1) { current++; render(); } };

    panel.querySelector('#run-start').onclick = function () {
      var runId = CONFIG.runs[current].id;
      self.closeScreen();
      GameLogic.resetRun();
      GameLogic.currentRun = runId;
      self.openMagicSelect(runId);
    };
  },

  openPreRunShop: function () {
    document.body.classList.remove('ingame');
    this.closeAll('start');
    this.currentScreen = 'preRunShop';
    var panel = document.createElement('div');
    panel.className = 'ui-panel';
    var h = '';
    h += '<h2>' + Lang.t('preRun_title') + '</h2>';
    h += '<div id="pre-run-shop-content"></div>';
    panel.innerHTML = h;
    this.container.appendChild(panel);
    if (this._makeDraggable) this._makeDraggable(panel, panel);
    this._renderShop(panel.querySelector('#pre-run-shop-content'));
  },

  openMagicSelect: function (runId) {
    this._pendingRunId = runId || 1;
    document.body.classList.remove('ingame', 'paused', 'gameover', 'levelup');
    GameLogic.resetRun();
    this.closeAll('start');
    this.currentScreen = 'magicSelect';
    // 🆕 музыка биома при выборе магии
    var runCfg = CONFIG.runs[(runId || 1) - 1];
    if (runCfg && runCfg.music) {
      AudioManager.playMusic(runCfg.music);
    }
    var panel = document.createElement('div');
    panel.className = 'ui-panel';
    var save = SaveSystem.load();
    var totalCoins = save.totalCoins || 0;
    var maxMinute = save.maxMinute || 0;
    var self = this;
    var h = '';
    h += '<h2 style="text-align:center">' + Lang.t('magicSelect_title') + '</h2>';
    h += '<div style="...">' + Lang.t('magicSelect_coins') + totalCoins + '</div>';
    h += '<div style="...">' + Lang.t('magicSelect_record') + maxMinute + Lang.t('magicSelect_min') + '</div>';
    h += '<div class="choice-grid" id="start-grid"></div>';
    panel.innerHTML = h;
    this.container.appendChild(panel);
    if (this._makeDraggable) this._makeDraggable(panel, panel);

    var pool = [];
    for (var k in CONFIG.magics) {
      var m = CONFIG.magics[k];
      if (!m) continue;
      // 🆕 только tier === 0 (стартовые, в magicSelect)
      var tier = (m.tier !== undefined ? m.tier : 0);
      if (tier !== 0) continue;
      if (m.school === 'none') continue;
      var weight = Math.max(0.1, 1 / Math.max(1, (m.damage || 1) / 20));
      pool.push({ id: k, weight: weight });
    } chosen = [];
    for (var c = 0; c < 3 && pool.length > 0; c++) {
      var totalW = 0;
      for (var w = 0; w < pool.length; w++) totalW += pool[w].weight;
      var roll = Math.random() * totalW;
      var acc = 0;
      for (var w2 = 0; w2 < pool.length; w2++) {
        acc += pool[w2].weight;
        if (roll <= acc) {
          chosen.push(pool[w2].id);
          pool.splice(w2, 1);
          break;
        }
      }
    }

    var grid = panel.querySelector('#start-grid');
    for (var i = 0; i < chosen.length; i++) {
      (function (key) {
        var mm = CONFIG.magics[key];
        var card = document.createElement('div');
        card.className = 'choice-card';
        card.dataset.magic = key;
        card.innerHTML = '<div class="info-btn" data-info="magic:' + key + '">ⓘ</div>' +
          '<div class="icon">' + mm.icon + '</div>' +
          '<div class="name">' + Lang.t('magics', key) + '</div>' +
          '<div class="desc">' + Lang.t('schools', mm.school || 'none') + ' · ' + mm.kd + 's</div>';
        grid.appendChild(card);
      })(chosen[i]);
    }
    grid.addEventListener('pointerup', function (e) {
      if (e.target.classList.contains('info-btn')) {
        e.stopPropagation();
        var info = e.target.dataset.info;
        if (info) { var parts = info.split(':'); alert(Bestiary.get(parts[0], parts[1])); }
        return;
      }
      var card = e.target.closest('.choice-card');
      if (!card) return;
      var key = card.dataset.magic;
      if (!key) return;
      self.closeScreen();
      GameLogic.startLevel(key);
    });
  },

  openExchange: function () {
    document.body.classList.remove('ingame');
    this.closeAll('start');
    this.currentScreen = 'exchange';
    var panel = document.createElement('div');
    panel.className = 'ui-panel';
    var h = '';
    h += '<h2>' + Lang.t('exchange_title') + '</h2>';
    h += '<p>' + Lang.t('exchange_soon') + '</p>';
    h += '<p style="...">' + Lang.t('exchange_hint') + '</p>';
    h += '<button class="ui-btn" id="exchange-back">' + Lang.t('exchange_back') + '</button>';
    panel.innerHTML = h;
    this.container.appendChild(panel);
    var self = this;
    panel.querySelector('#exchange-back').onclick = function () { self.openMainMenu(); };
  },

  openLibrary: function () {
    document.body.classList.remove('ingame');
    this.closeAll('start');
    this.currentScreen = 'library';
    var panel = document.createElement('div');
    panel.className = 'ui-panel';
    var h = '';
    h += '<h2>' + Lang.t('library_title') + '</h2>';
    h += '<div class="library-tabs">';
    h += '<button class="lib-tab active" data-kind="enemies">' + Lang.t('lib_enemies') + '</button>';
    h += '<button class="lib-tab" data-kind="magics">' + Lang.t('lib_magics') + '</button>';
    h += '<button class="lib-tab" data-kind="artifacts">' + Lang.t('lib_artifacts') + '</button>';
    h += '<button class="lib-tab" data-kind="shop">' + Lang.t('lib_shop') + '</button>';
    h += '<button class="lib-tab" data-kind="pets">' + Lang.t('lib_pets') + '</button>';
    h += '</div>';
    h += '<div id="library-content" class="library-content"></div>';
    h += '<div class="button-row"><button class="ui-btn" id="library-back">' + Lang.t('lib_back') + '</button></div>';
    panel.innerHTML = h;
    this.container.appendChild(panel);
    if (this._makeDraggable) this._makeDraggable(panel, panel);

    var self = this;
    var content = panel.querySelector('#library-content');
    var tabs = panel.querySelectorAll('.lib-tab');
    var render = function (kind) {
      content.innerHTML = self._renderLibraryTab(kind);
    };
    for (var t = 0; t < tabs.length; t++) {
      (function (btn) {
        btn.onclick = function () {
          for (var q = 0; q < tabs.length; q++) tabs[q].classList.remove('active');
          btn.classList.add('active');
          render(btn.dataset.kind);
        };
      })(tabs[t]);
    }
    render('enemies');

    panel.querySelector('#library-back').onclick = function () { self.openMainMenu(); };
  },

  openScreen: function (name) {
    if (name === 'runShop') { this._openRunShop(); return; }
    this.closeScreen();
    this.currentScreen = name;
    var panel = document.createElement('div');
    panel.className = 'ui-panel';
    this.container.appendChild(panel);
    if (this._makeDraggable) this._makeDraggable(panel, panel);
    var self = this;
    var closeBtn = this._makeButton('btn_close', function () {
      self.closeScreen();
      if (!GameLogic.started) self.openStartScreen();
    });
    closeBtn.style.cssText = 'float:right;';
    panel.appendChild(closeBtn);
    var title = document.createElement('h2');
    panel.appendChild(title);
    if (name === 'shop') { title.textContent = Lang.t('shop_title'); this._renderShop(panel); }
    else if (name === 'wiki') { title.textContent = Lang.t('wiki_title'); this._renderWiki(panel); }
    else if (name === 'rating') { title.textContent = Lang.t('rating_title'); this._renderRating(panel); }
    else if (name === 'settings') { title.textContent = Lang.t('settings'); this._renderSettings(panel); }
  },

  _renderLibraryTab: function (kind) {
    var h = '';
    if (kind === 'enemies') {
      var ids = Object.keys(CONFIG.enemies);
      h += '<div class="pause-grid">';
      for (var i = 0; i < ids.length; i++) {
        var e = CONFIG.enemies[ids[i]];
        var flags = e.boss ? ' 🐉 ' + Lang.t('lib_boss') : (e.elite ? ' 👑 ' + Lang.t('lib_elite') : '');
        h += '<div class="pause-item">' +
          '<b>' + (e.emoji || '?') + ' ' + Lang.t('enemies', ids[i]) + flags + '</b><br>' +
          '<span style="color:#aaa">' + Lang.t('lib_hp') + ' ' + e.hp + ' · ' + Lang.t('lib_spd') + ' ' + e.speed + ' · ' + Lang.t('lib_dmg') + ' ' + e.damage + ' · ' + Lang.t('lib_tier') + ' ' + e.tier + '</span>' +
          '</div>';
      }
      h += '</div>';
      return h;
    }
    if (kind === 'magics') {
      var mIds = Object.keys(CONFIG.magics);
      h += '<div class="pause-grid">';
      for (var m = 0; m < mIds.length; m++) {
        var cfg = CONFIG.magics[mIds[m]];
        h += '<div class="pause-item">' +
          '<b>' + (cfg.icon || '✨') + ' ' + Lang.t('magics', mIds[m]) + '</b><br>' +
          '<span style="color:#aaa">' + Lang.t('schools', cfg.school || 'none') + ' · ' + cfg.type + ' · KD ' + cfg.kd + 's · DMG ' + cfg.damage + '</span>' +
          '</div>';
      }
      h += '</div>';
      return h;
    }
    if (kind === 'artifacts') {
      var arts = CONFIG.artifacts;
      h += '<div class="pause-grid">';
      for (var a = 0; a < arts.length; a++) {
        var ar = arts[a];
        h += '<div class="pause-item rarity-' + (ar.rarity || 'common') + '">' +
          '<b>' + (ar.icon || '❔') + ' ' + Lang.t('artifacts', ar.id) + '</b><br>' +
          '<span style="color:#aaa">[' + ar.rarity + '] ' + Lang.t('artifacts_desc', ar.id) + '</span>' +
          '</div>';
      }
      h += '</div>';
      return h;
    }
    if (kind === 'shop') {
      var ups = CONFIG.upgrades;
      h += '<div class="pause-grid">';
      for (var u = 0; u < ups.length; u++) {
        h += '<div class="pause-item">' +
          '<b>' + (ups[u].icon || '❔') + ' ' + Lang.t('upgrades', ups[u].id) + '</b><br>' +
          '<span style="color:#aaa">' + (ups[u].desc || '') + ' · max ' + ups[u].max + '</span>' +
          '</div>';
      }
      h += '</div>';
      return h;
    }
    if (kind === 'pets') {
      var pets = CONFIG.pets || [];
      h += '<div class="pause-grid">';
      for (var pi = 0; pi < pets.length; pi++) {
        var pt = pets[pi];
        h += '<div class="pause-item">' +
          '<b>' + (pt.icon || '🐾') + ' ' + (Lang.t('pets', pt.id) || pt.name) + '</b><br>' +
          '<span style="color:#aaa">' + Lang.t('pets_desc', pt.id) + '</span>' +
          '</div>';
      }
      h += '</div>';
      return h;
    }
    return '<div class="pause-empty">' + Lang.t('pause_empty') + '</div>';
  },

  _renderRating: function (panel) {
    var scores = JSON.parse(localStorage.getItem('ms2_scores') || '[]');
    scores.sort(function (a, b) { return b.kills - a.kills; });
    if (!scores.length) { panel.appendChild(document.createTextNode(Lang.t('rating_empty'))); return; }
    var ol = document.createElement('ol');
    for (var i = 0; i < Math.min(10, scores.length); i++) {
      var s = scores[i];
      var li = document.createElement('li');
      li.textContent = (s.won ? '🏆' : '💀') + ' ' + Lang.t('rating_kills') + ' ' + s.kills + ', ' + Lang.t('rating_lvl') + ' ' + s.level + ', ' + Lang.t('rating_coins') + ' ' + s.coins;
      ol.appendChild(li);
    }
    panel.appendChild(ol);
  },

  _renderWiki: function (panel) {
    var L = WikiData.get();
    var tabBar = document.createElement('div');
    var content = document.createElement('div');
    content.className = 'tab-content';
    for (var i = 0; i < L.tabs.length; i++) {
      (function (tab, first) {
        var b = document.createElement('button');
        b.className = 'ui-btn tab-btn';
        b.textContent = tab.name;
        b.onclick = function () { content.textContent = tab.text; };
        tabBar.appendChild(b);
        if (first) content.textContent = tab.text;
      })(L.tabs[i], i === 0);
    }
    panel.appendChild(tabBar);
    panel.appendChild(content);
  },

};