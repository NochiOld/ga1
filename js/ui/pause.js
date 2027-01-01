/* ============================================================
   UI/PAUSE.JS — Экран паузы, экран проигрыша, вкладки статов.
   Вынесено из ui.js. Вызывается через UIPause.method.apply(UI, ...).
   ============================================================ */

var UIPause = {
  _closePauseScreen: function () {
    var el = document.getElementById('pause-screen');
    if (el) el.remove();
    document.body.classList.remove('paused');
    document.body.classList.remove('gameover');
    var ov = document.getElementById('settings-overlay');
    if (ov) ov.classList.remove('open');
    // 🆕 снять приглушение
    UI._unduckOverlay();
  },

  _confirmExit: function () {
    var self = this;
    var old = document.getElementById('confirm-exit-modal');
    if (old) old.remove();
    var overlay = document.createElement('div');
    overlay.id = 'confirm-exit-modal';
    overlay.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;z-index:10000;background:rgba(0,0,0,0.55);';
    var card = document.createElement('div');
    card.style.cssText = 'background:#161e40;border:2px solid #3a4a90;border-radius:12px;padding:24px 28px;min-width:320px;max-width:90vw;text-align:center;color:#fff;box-shadow:0 0 24px rgba(122,154,255,0.4);';
    card.innerHTML =
      '<div style="font-size:16px;margin-bottom:18px;">' + Lang.t('confirm_exit') + '</div>' +
      '<div style="display:flex;gap:12px;justify-content:center;">' +
        '<button class="ui-btn primary" id="confirm-exit-yes">' + Lang.t('confirm_yes') + '</button>' +
        '<button class="ui-btn" id="confirm-exit-no">' + Lang.t('confirm_no') + '</button>' +
      '</div>';
    overlay.appendChild(card);
    document.body.appendChild(overlay);
    var close = function () { overlay.remove(); };
    overlay.querySelector('#confirm-exit-yes').onclick = function () {
      close();
      self._closePauseScreen();
      GameLogic.gameOver(false);
    };
    overlay.querySelector('#confirm-exit-no').onclick = close;
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) close();
    });
  },

  _openPauseScreen: function (mode, summary) {
    this._closePauseScreen();
    var isGameOver = (mode === 'gameover');
    if (isGameOver) {
      AudioManager.stopMusic();
    } else {
      UI._duckOverlay();
    }
    if (isGameOver) {
      document.body.classList.remove('paused');
      document.body.classList.add('gameover');
    } else {
      document.body.classList.add('paused');
    }

    var p = summary || GameLogic.player;
    if (!p) return;

    var up = UpgradeSystem;
    var art = ArtifactSystem;
    var sum = function (stat) {
      return (up.getStat(stat) || 0) + (art.getStat(stat) || 0);
    };

    var sums = (summary && summary.sums) ? summary.sums : {
      damage: sum('damage'), critChance: sum('critChance'), critDmg: sum('critDmg'),
      maxHp: sum('maxHp'), moveSpeed: sum('moveSpeed'), cdMul: sum('cdMul'),
      areaDur: sum('areaDur'), areaRad: sum('areaRad')
    };

    var statRows = [
      { key: 'damage', label: Lang.t('stat_damage'), base: p.damage, sum: sums.damage, fmt: 'abs' },   // 🆕 число (урон)
      { key: 'critChance', label: Lang.t('stat_crit'), base: p.critChance, sum: sums.critChance, fmt: 'pct' },   // 0.05 → 5%
      { key: 'critDmg', label: Lang.t('stat_critdmg'), base: p.critDmg, sum: sums.critDmg, fmt: 'pct' },   // 0.5 → 50%
      { key: 'maxHp', label: Lang.t('stat_hp'), base: p.maxHp, sum: sums.maxHp, fmt: 'abs' },   // число
      { key: 'moveSpeed', label: Lang.t('stat_speed'), base: p.speed, sum: sums.moveSpeed, fmt: 'abs' },   // 🆕 число (px/сек)
      { key: 'cdMul', label: Lang.t('stat_kd'), base: p.kd, sum: sums.cdMul, fmt: 'inversePct' },
      { key: 'areaDur', label: Lang.t('stat_duration'), base: p.duration, sum: sums.areaDur, fmt: 'pct' },   // 1.0 → 100%
      { key: 'areaRad', label: Lang.t('stat_radius'), base: p.radiusStat, sum: sums.areaRad, fmt: 'abs' }    // 🆕 число (px)
    ];

    var totalDmg = Math.floor(p.totalDamage !== undefined ? p.totalDamage : (p.totalDamageDealt || 0));
    this._gameOverSummary = summary || null;

    var el = document.createElement('div');
    el.id = 'pause-screen';
    el.className = 'pause-screen' + (isGameOver ? ' gameover-mode' : '');
    var h = '';
    h += '<div class="pause-header">' + (isGameOver ? Lang.t('gameover') : Lang.t('pause')) + '</div>';

    if (isGameOver) {
      h += '<div class="pause-summary">';
      h += '<div>' + Lang.t('pause_kills') + ' <b>' + (p.kills || 0) + '</b></div>';
      h += '<div>' + Lang.t('pause_level') + ' <b>' + (p.level || 1) + '</b></div>';
      h += '<div>' + Lang.t('pause_coins') + ' <b>' + (p.coins || 0) + '</b></div>';
      h += '<div>' + Lang.t('pause_time') + ' <b>' + (p.time !== undefined ? this._fmtTime(p.time) : '0:00') + '</b></div>';
      h += '</div>';
    }

    h += '<div class="pause-stats-title">' + Lang.t('stats_title') + '</div>';
    h += '<table class="pause-stats">';
    h += '<thead><tr><th>' + Lang.t('pause_stat') + '</th><th>' + Lang.t('pause_total') + '</th><th>' + Lang.t('pause_base') + '</th></tr></thead><tbody>';
    for (var i = 0; i < statRows.length; i++) {
      var r = statRows[i];
      var total, base;
      if (r.fmt === 'pct') {
        total = ((r.base + r.sum) * 100).toFixed(0) + '%';   // 5% + 35% = 40%
        base = (r.base * 100).toFixed(0) + '%';
      } else if (r.fmt === 'inversePct') {
        total = (r.base * Math.max(0.15, 1 - r.sum)).toFixed(2);
        base = (r.base).toFixed(2);
      } else {
        total = (r.base + r.sum).toFixed(1);
        base = (r.base).toFixed(1);
      }
      var bonus = r.sum !== 0 ? '<span style="color:#8aff8a">(' + (r.sum > 0 ? '+' : '') + (r.fmt === 'pct' ? (r.sum * 100).toFixed(1) + '%' : r.sum.toFixed(2)) + ')</span>' : '';
      h += '<tr><td>' + r.label + '</td><td><b>' + total + bonus + '</b></td><td style="color:#888">' + base + '</td></tr>';
    }
    h += '</tbody></table>';
    // 🆕 строка сумок
    var bags = (p && p.bags) ? p.bags : { common: 0, rare: 0, epic: 0, legendary: 0 };
    var bagNames = {
      common: Lang.t('bag_common'),
      rare: Lang.t('bag_rare'),
      epic: Lang.t('bag_epic'),
      legendary: Lang.t('bag_legendary')
    };
    var bagGold = { common: 20, rare: 50, epic: 120, legendary: 300 };
    var bagLine = '';
    var bagTotal = 0;
    for (var bk in bags) {
      if (bags[bk] > 0) {
        bagLine += '🎒 ' + bagNames[bk] + ' × ' + bags[bk] + ' · ';
        bagTotal += bags[bk] * bagGold[bk];
      }
    }
    if (bagLine) {
      bagLine = bagLine.slice(0, -3);   // убрать последний ' · '
      h += '<div style="text-align:center;font-size:13px;color:#ffd700;margin:8px 0">' + bagLine + '</div>';
      h += '<div style="text-align:center;font-size:12px;color:#aaa">' + Lang.t('pause_bags_total') + bagTotal + ' 💰</div>';
    }
    h += '<div class="pause-total">' + Lang.t('total_damage') + '<b>' + totalDmg.toLocaleString('ru-RU') + '</b></div>';
    h += '<div class="pause-buttons">';
    h += '<button class="pause-btn" data-tab="artifacts">' + Lang.t('tab_artifacts') + '</button>';
    h += '<button class="pause-btn" data-tab="spells">' + Lang.t('tab_spells') + '</button>';
    h += '<button class="pause-btn" data-tab="upgrades">' + Lang.t('tab_upgrades') + '</button>';
    if (isGameOver) {
      h += '<button class="pause-btn primary" data-tab="restart">' + Lang.t('restart') + '</button>';
      h += '<button class="pause-btn" data-tab="menu">' + Lang.t('menu') + '</button>';
    } else {
      h += '<button class="pause-btn primary" data-tab="resume">' + Lang.t('resume') + '</button>';
      h += '<button class="pause-btn" data-tab="surrender" style="border-color:#ff6060;color:#ff6060">🏳️ ' + Lang.t('btn_surrender') + '</button>';
    }
    h += '</div>';
    h += '<div class="pause-tab-content" id="pause-tab-content"></div>';

    el.innerHTML = h;
    this.container.appendChild(el);

    var self = this;
    var content = el.querySelector('#pause-tab-content');
    var btns = el.querySelectorAll('.pause-btn');
    for (var b = 0; b < btns.length; b++) {
      (function (btn) {
        btn.onclick = function () {
          var tab = btn.dataset.tab;
          if (tab === 'resume') { self.togglePause(); return; }
          if (tab === 'restart') {
            self._closePauseScreen();
            GameLogic.resetRun();
            UI.openRunSelect();
            return;
          }
          if (tab === 'menu') {
            self._closePauseScreen();
            GameLogic.resetRun();
            self.openMainMenu();
            return;
          }
          if (tab === 'surrender') {
            self._confirmExit();
            return;
          }
          for (var q = 0; q < btns.length; q++) btns[q].classList.remove('active');
          btn.classList.add('active');
          content.innerHTML = self._renderPauseTab(tab);
          content.style.display = 'block';
        };
      })(btns[b]);
    }
  },

  _fmtTime: function (sec) {
    sec = Math.floor(sec || 0);
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  },

  _renderPauseTab: function (tab) {
    var h = '';
    if (tab === 'artifacts') {
      var owned = (this._gameOverSummary && this._gameOverSummary.artifacts) ? this._gameOverSummary.artifacts : ArtifactSystem.getAll();
      if (!owned.length) return '<div class="pause-empty">' + Lang.t('no_artifacts') + '</div>';
      h += '<div class="pause-grid">';
      for (var i = 0; i < owned.length; i++) {
        var a = owned[i];
        if (!a) continue;
        var cls = 'pause-item rarity-' + (a.rarity || 'common');
        h += '<div class="' + cls + '"><b>' + Lang.t('artifacts', a.id) + '</b><br><span style="color:#aaa">' + Lang.t('artifacts_desc', a.id) + '</span></div>';
      }
      h += '</div>';
      return h;
    }
    if (tab === 'spells') {
      var magics = MagicSystem.ownedMagics;
      var h = '';
      if (!magics.length) return '<div class="pause-empty">' + Lang.t('no_spells') + '</div>';

      // сортировка по школам
      var schoolOrder = ['fire', 'ice', 'lightning', 'dark', 'holy', 'wind', 'none'];
      magics.sort(function (a, b) {
        var sa = CONFIG.magics[a] ? CONFIG.magics[a].school : 'none';
        var sb = CONFIG.magics[b] ? CONFIG.magics[b].school : 'none';
        var ia = schoolOrder.indexOf(sa); var ib = schoolOrder.indexOf(sb);
        if (ia !== ib) return ia - ib;
        return a.localeCompare(b);
      });

      h += '<div class="pause-grid">';
      for (var m = 0; m < magics.length; m++) {
        var id = magics[m];
        var cfg = CONFIG.magics[id];
        if (!cfg) continue;
        var school = cfg.school || 'none';
        var schoolColor = CONFIG.schools && CONFIG.schools[school] ? CONFIG.schools[school].color : '#888';
        var mod = (ArtifactSystem && ArtifactSystem.behaviorMods) ? ArtifactSystem.behaviorMods[id] : null;
        var displayName = mod && mod.sourceArtifact
          ? Lang.t('artifacts', mod.sourceArtifact)
          : Lang.t('magics', id);
        var dmgDone = (typeof Statistics !== 'undefined' && Statistics.magicDamage)
          ? Math.floor(Statistics.magicDamage[id] || 0) : 0;
        h += '<div class="pause-item" style="border-color:' + schoolColor + ';box-shadow:0 0 6px ' + schoolColor + '40;">' +
          '<b>' + cfg.icon + ' ' + displayName + '</b><br>' +
          '<span style="color:#aaa">' + Lang.t('schools', school) + ' · ' + cfg.kd + 's · ' + (cfg.damage || 0) + ' dmg</span>' +
          (dmgDone > 0 ? '<br><span style="color:#ffd700;font-size:11px">⚔ ' + dmgDone.toLocaleString() + '</span>' : '') +
          '</div>';
      }

      // петы — в том же гриде
      if (typeof PetSystem !== 'undefined' && PetSystem.pets && PetSystem.pets.length) {
        for (var p = 0; p < PetSystem.pets.length; p++) {
          var pet = PetSystem.pets[p];
          var pcfg = CONFIG.pets ? CONFIG.pets.find(function (x) { return x.id === pet.id; }) : null;
          if (!pcfg) continue;
          var pdmg = (typeof Statistics !== 'undefined' && Statistics.magicDamage)
            ? Math.floor(Statistics.magicDamage[pet.id] || 0) : 0;
          h += '<div class="pause-item">' +
            '<b>' + pcfg.icon + ' ' + (Lang.t('pets', pet.id) || pcfg.name) + '</b><br>' +
            '<span style="color:#aaa">' + Lang.t('pets_desc', pet.id) + '</span>' +
            (pdmg > 0 ? '<br><span style="color:#ffd700;font-size:11px">⚔ ' + pdmg.toLocaleString() + '</span>' : '') +
            '</div>';
        }
      }
      h += '</div>';
      return h;
    }
    if (tab === 'upgrades') {
      var ups = CONFIG.upgrades;
      var rows = [];
      for (var u = 0; u < ups.length; u++) {
        var lv = UpgradeSystem.getLevel(ups[u].id);
        if (lv > 0) rows.push({ u: ups[u], lv: lv });
      }
      if (!rows.length) return '<div class="pause-empty">' + Lang.t('no_upgrades') + '</div>';
      h += '<div class="pause-grid">';
      for (var r = 0; r < rows.length; r++) {
        h += '<div class="pause-item"><b>' + Lang.t('upgrades', rows[r].u.id) + ' ' + rows[r].lv + '/' + rows[r].u.max + '</b><br><span style="color:#aaa">' + (rows[r].u.desc || '') + '</span></div>';
      }
      h += '</div>';
      return h;
    }
    return '';
  }
};