/* ============================================================
   UI/SETTINGS.JS — Экран настроек (язык, масштаб, урон).
   Вынесено из ui.js. Вызывается через UISettings.method.apply(UI, ...).
   ============================================================ */

var UISettings = {
  // js/ui/settings.js — _renderSettings

  _renderSettings: function (panel) {
    // 🆕 настройки — без музыки
    AudioManager.stopMusic();
    this.currentScreen = 'settings';
    var save = SaveSystem.load();
    var content = document.createElement('div');
    var self = this;

    // ---- 1. Верхняя полоса (единая) ----
    var topBar = this._buildTopBar({
      back: {
        id: 'settings-back',
        label: '← ' + Lang.t('menu'),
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
      },
      title: Lang.t('settings')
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
    h += '<div style="text-align:center;color:#ffd700;margin:16px 0">💰 ' + (save.totalCoins || 0) + '</div>';
    h += '<div style="text-align:center;color:#8ab0ff;margin-bottom:16px">🏆 ' + (save.maxMinute || 0) + ' ' + Lang.t('unit_min') + '</div>';

    // Язык
    h += '<p style="text-align:center;margin:20px 0;font-size:14px">' + Lang.t('settings_lang_title') + '</p>';
    h += '<div style="text-align:center">';
    h += '<button class="ui-btn" id="lang-ru">' + Lang.t('lang_ru') + '</button>';
    h += '<button class="ui-btn" id="lang-en">' + Lang.t('lang_en') + '</button>';
    h += '</div>';

    // Масштабы
    h += '<div style="text-align:center;margin:20px 0">';
    h += '<label>' + Lang.t('settings_camera_scale') + ': <input type="range" id="camera-slider" min="70" max="180" step="10" value="' + Math.round((Renderer.userScale || 1) * 100) + '" style="width:150px"> <span id="camera-val">' + Math.round((Renderer.userScale || 1) * 100) + '%</span></label><br>';
    h += '<label>' + Lang.t('settings_ui_scale') + ': <input type="range" id="ui-slider" min="70" max="180" step="10" value="' + Math.round((window._uiScale || 1) * 100) + '" style="width:150px"> <span id="ui-val">' + Math.round((window._uiScale || 1) * 100) + '%</span></label>';
    h += '</div>';

    // 🆕 Громкость музыки и эффектов
    var mv = Math.round((AudioManager.musicVolume || 0.5) * 100);
    var sv = Math.round((AudioManager.sfxVolume || 0.7) * 100);
    h += '<div style="text-align:center;margin:20px 0">';
    h += '<label>' + Lang.t('settings_music_volume') + ': <input type="range" id="music-slider" min="0" max="100" step="5" value="' + mv + '" style="width:150px"> <span id="music-val">' + mv + '%</span></label><br>';
    h += '<label>' + Lang.t('settings_sfx_volume') + ': <input type="range" id="sfx-slider" min="0" max="100" step="5" value="' + sv + '" style="width:150px"> <span id="sfx-val">' + sv + '%</span></label>';
    h += '</div>';

    // Кнопки Урон/Криты
    h += '<div style="text-align:center;margin:20px 0">';
    h += '<button class="ui-btn" id="set-dmg">' + Lang.t('set_dmg') + '</button>';
    h += '<button class="ui-btn" id="set-crit">' + Lang.t('set_crit') + '</button>';
    h += '</div>';

    content.innerHTML = h;
    panel.appendChild(content);

    // ---- 4. Язык ----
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
    };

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
      uiSlider.onchange = function () {
        uiVal.textContent = this.value + '%';
        var s = this.value / 100;
        window._uiScale = s;
        document.documentElement.style.setProperty('--ui-scale', s);
        var save2 = SaveSystem.load();
        save2.uiScale = s;
        localStorage.setItem(SaveSystem.KEY, JSON.stringify(save2));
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