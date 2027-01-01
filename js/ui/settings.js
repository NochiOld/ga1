/* ============================================================
   UI/SETTINGS.JS — Экран настроек (язык, масштаб, урон).
   Вынесено из ui.js. Вызывается через UISettings.method.apply(UI, ...).
   ============================================================ */

var UISettings = {
  // js/ui/settings.js — _renderSettings

  _renderSettings: function (panel) {
    // 🆕 настройки — без музыки
    AudioManager.pauseMusic();
    this.currentScreen = 'settings';
    var save = SaveSystem.load();
    var content = document.createElement('div');
    var self = this;

    // ---- 1. Верхняя полоса (единая) ----
    var topBar = this._buildTopBar({
      back: {
        id: 'settings-back',
        label: Lang.t('back'),
        onClick: function () {
          UI.closeScreen();
          if (GameLogic.started) {
            GameLogic.isRunning = true;
            GameLogic.lastTime = performance.now();
            GameLogic._resumeAt = performance.now() + 300;
            document.body.classList.remove('paused');
            document.body.classList.add('ingame');
          } else {
            UI.openMainMenu();
          }
        }
      }
    });
    panel.appendChild(topBar);

    // ---- 2. Создаём overlay (затемнение), если его нет ----
    var overlayEl = document.getElementById('settings-overlay');
    if (!overlayEl) {
      overlayEl = document.createElement('div');
      overlayEl.id = 'settings-overlay';
      overlayEl.className = 'settings-overlay';
      document.getElementById('ui-container').appendChild(overlayEl);
    }
    overlayEl.classList.add('open');

    // ---- 3. Контент настроек ----
    var h = '';
    h += '<div style="display:flex;justify-content:space-between;max-width:420px;margin:16px auto;">';
    h += '<div style="color:#ffd700;">💰 ' + (save.totalCoins || 0) + '</div>';
    h += '<div style="color:#8ab0ff;">🏆 ' + (save.maxMinute || 0) + ' ' + Lang.t('unit_min') + '</div>';
    h += '</div>';

   // 🆕 Язык — кнопка с выпадающим меню
   var langs = Object.keys(Lang.strings || {});   // ['ru','en', ...]
   var langLabels = { ru: Lang.t('lang_ru'), en: Lang.t('lang_en') };
   h += '<div style="text-align:center;margin:20px 0;position:relative;">';
   h += '<button class="ui-btn" id="lang-btn">🌐 ' + (Lang.current || 'ru').toUpperCase() + ' ▾</button>';
   h += '<div id="lang-menu" style="display:none;position:absolute;left:50%;transform:translateX(-50%);top:100%;margin-top:6px;background:#161e40;border:1px solid #3a4a90;border-radius:8px;padding:6px;z-index:100;min-width:140px;box-shadow:0 4px 16px rgba(0,0,0,0.5);">';
   for (var li = 0; li < langs.length; li++) {
     var lc = langs[li];
     var lbl = langLabels[lc] || lc.toUpperCase();
     h += '<button class="ui-btn" data-lang="' + lc + '" style="display:block;width:100%;margin:2px 0;text-align:left;">' + lbl + '</button>';
   }
   h += '</div>';
   h += '</div>';

    h += '<div style="max-width:420px;margin:20px auto;display:flex;flex-direction:column;gap:10px;">';
    // Масштаб поля
    h += '<div style="display:flex;align-items:center;gap:10px;">';
    h += '<span style="flex:0 0 180px;text-align:left;">' + Lang.t('settings_camera_scale') + '</span>';
    h += '<input type="range" id="camera-slider" min="70" max="180" step="10" value="' + Math.round((Renderer.userScale || 1) * 100) + '" style="flex:1;min-width:80px;">';
    h += '<span id="camera-val" style="flex:0 0 48px;text-align:right;">' + Math.round((Renderer.userScale || 1) * 100) + '%</span>';
    h += '</div>';
    // Масштаб UI
    h += '<div style="display:flex;align-items:center;gap:10px;">';
    h += '<span style="flex:0 0 180px;text-align:left;">' + Lang.t('settings_ui_scale') + '</span>';
    h += '<input type="range" id="ui-slider" min="50" max="150" step="10" value="' + Math.round((window._uiScale || 1) * 100) + '" style="flex:1;min-width:80px;">';
    h += '<span id="ui-val" style="flex:0 0 48px;text-align:right;">' + Math.round((window._uiScale || 1) * 100) + '%</span>';
    h += '</div>';
    // Музыка
    var mv = Math.round((AudioManager.musicVolume || 0.5) * 100);
    var sv = Math.round((AudioManager.sfxVolume || 0.7) * 100);
    h += '<div style="display:flex;align-items:center;gap:10px;">';
    h += '<span style="flex:0 0 180px;text-align:left;">' + Lang.t('settings_music_volume') + '</span>';
    h += '<input type="range" id="music-slider" min="0" max="100" step="5" value="' + mv + '" style="flex:1;min-width:80px;">';
    h += '<span id="music-val" style="flex:0 0 48px;text-align:right;">' + mv + '%</span>';
    h += '</div>';
    // Эффекты
    h += '<div style="display:flex;align-items:center;gap:10px;">';
    h += '<span style="flex:0 0 180px;text-align:left;">' + Lang.t('settings_sfx_volume') + '</span>';
    h += '<input type="range" id="sfx-slider" min="0" max="100" step="5" value="' + sv + '" style="flex:1;min-width:80px;">';
    h += '<span id="sfx-val" style="flex:0 0 48px;text-align:right;">' + sv + '%</span>';
    h += '</div>';
    h += '</div>';

    // Кнопки Урон/Криты
    h += '<div style="text-align:center;margin:20px 0">';
    h += '<button class="ui-btn" id="set-dmg">' + Lang.t('set_dmg') + '</button>';
    h += '<button class="ui-btn" id="set-crit">' + Lang.t('set_crit') + '</button>';
    h += '</div>';

    content.innerHTML = h;
    panel.appendChild(content);

    var langBtn = content.querySelector('#lang-btn');
    var langMenu = content.querySelector('#lang-menu');
    if (langBtn && langMenu) {
      langBtn.onclick = function (e) {
        e.stopPropagation();
        langMenu.style.display = (langMenu.style.display === 'block') ? 'none' : 'block';
      };
      // клик по пункту
      var langItems = langMenu.querySelectorAll('[data-lang]');
      for (var li2 = 0; li2 < langItems.length; li2++) {
        (function (btn) {
          btn.onclick = function (e) {
            e.stopPropagation();
            var lc = btn.dataset.lang;
            Lang.set(lc);
            WikiData.setLanguage(lc);
            self.toast(Lang.t(lc === 'ru' ? 'toast_lang_ru' : 'toast_lang_en'));
            self.openScreen('settings');
          };
        })(langItems[li2]);
      }
      // клик вне — закрыть
      document.addEventListener('click', function closeMenu(e) {
        if (!langMenu.contains(e.target) && e.target !== langBtn) {
          langMenu.style.display = 'none';
          document.removeEventListener('click', closeMenu);
        }
      });
    }

 /*   // ---- 4. Язык ----
    content.querySelector('#lang-ru').onclick = function () {
      Lang.set('ru');
      WikiData.setLanguage('ru');
      self.toast(Lang.t('toast_lang_ru'));
      self.openScreen('settings');
    };
    content.querySelector('#lang-en').onclick = function () {
      Lang.set('en');
      WikiData.setLanguage('en');
      self.toast(Lang.t('toast_lang_en'));
      self.openScreen('settings');
    };  */

    // ---- 5. Масштаб поля + скрытие/показ overlay ----
    var camSlider = content.querySelector('#camera-slider');
    var camVal = content.querySelector('#camera-val');
    var restoreTimer = null;

    var hideOverlay = function () {
      if (overlayEl) overlayEl.classList.remove('open');
    };
    var restoreOverlay = function () {
      if (restoreTimer) clearTimeout(restoreTimer);
      restoreTimer = setTimeout(function () {
        if (overlayEl) overlayEl.classList.add('open');
      }, 1000);
    };

    if (camSlider) {
      camSlider.oninput = function () {
        hideOverlay();
        camVal.textContent = this.value + '%';
      };
      camSlider.onchange = function () {
        camVal.textContent = this.value + '%';
        Renderer.userScale = this.value / 100;
        var s = SaveSystem.load();
        s.cameraScale = Renderer.userScale;
        localStorage.setItem(SaveSystem.KEY, JSON.stringify(s));
        restoreOverlay();
      };
      camSlider.onpointerup = restoreOverlay;
      camSlider.ontouchend = restoreOverlay;
    }

    // ---- 6. Масштаб UI ----
    var uiSlider = content.querySelector('#ui-slider');
    var uiVal = content.querySelector('#ui-val');
    if (uiSlider) {
      uiSlider.oninput = function () {
        if (uiVal) uiVal.textContent = this.value + '%';
      };
      uiSlider.onchange = function () {
        if (uiVal) uiVal.textContent = this.value + '%';
        var s = this.value / 100;
        window._uiScale = s;
        document.documentElement.style.setProperty('--ui-scale', s);
        if (typeof SaveSystem !== 'undefined') {
          SaveSystem.saveCheckpoint('settings', { uiScale: s });
        }
        // 🆕 перерисовать экран настроек, чтобы увидеть результат
        self.openScreen('settings');
      };
    }
    var maxUI = Math.min(1.8, window.innerWidth / 1280, window.innerHeight / 720);
    maxUI = Math.max(0.7, maxUI);
    if (uiSlider) uiSlider.max = Math.round(maxUI * 100);

    // 🆕 обработчики громкости
    var musicSlider = content.querySelector('#music-slider');
    var musicVal = content.querySelector('#music-val');
    var sfxSlider = content.querySelector('#sfx-slider');
    var sfxVal = content.querySelector('#sfx-val');
    if (musicSlider) {
      musicSlider.oninput = function () {
        if (musicVal) musicVal.textContent = this.value + '%';
        AudioManager.setMusicVolume(this.value / 100);
      };
    }
    if (sfxSlider) {
      sfxSlider.oninput = function () {
        if (sfxVal) sfxVal.textContent = this.value + '%';
        AudioManager.setSfxVolume(this.value / 100);
      };
    }

    // ---- 7. Кнопки Урон/Криты с визуалом ----
    var dmgBtn = content.querySelector('#set-dmg');
    var critBtn = content.querySelector('#set-crit');

    var updateDmgVisual = function () {
      var on = DamageNumbers.showDamage;
      dmgBtn.textContent = on ? Lang.t('toast_damage_on') : Lang.t('toast_damage_off');
      dmgBtn.style.background = on ? '#2a5a2a' : '#161e40';
      dmgBtn.style.borderColor = on ? '#4ca64c' : '#3a4a90';
    };
    var updateCritVisual = function () {
      var on = DamageNumbers.showCrits;
      critBtn.textContent = on ? Lang.t('toast_crits_on') : Lang.t('toast_crits_off');
      critBtn.style.background = on ? '#2a5a2a' : '#161e40';
      critBtn.style.borderColor = on ? '#4ca64c' : '#3a4a90';
    };
    if (dmgBtn) {
      updateDmgVisual();
      dmgBtn.onclick = function () {
        DamageNumbers.showDamage = !DamageNumbers.showDamage;
        updateDmgVisual();
      };
    }
    if (critBtn) {
      updateCritVisual();
      critBtn.onclick = function () {
        DamageNumbers.showCrits = !DamageNumbers.showCrits;
        updateCritVisual();
      };
    }
  },
};