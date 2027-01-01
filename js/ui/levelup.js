/* ============================================================
   UI/LEVELUP.JS — Экран выбора при повышении уровня (level-up)
   и экран выбора артефакта.
   ============================================================ */

var UILevelUp = {
  openLevelUp: function () {
    this.closeAll('levelup');
    UI._duckOverlay();
    document.body.classList.add('ingame');
    this.currentScreen = 'levelup';

    var panel = document.createElement('div');
    panel.className = 'ui-panel';

    var schoolHtml = '';
    var schools = ['fire', 'ice', 'lightning', 'dark', 'holy', 'wind'];
    var schoolColors = { fire: '#ff5520', ice: '#a0e8ff', lightning: '#fff050', dark: '#b080ff', holy: '#fffab0', wind: '#c080ff' };

    for (var si = 0; si < schools.length; si++) {
      var sName = schools[si];
      var count = 0;
      for (var mi = 0; mi < MagicSystem.ownedMagics.length; mi++) {
        var m = CONFIG.magics[MagicSystem.ownedMagics[mi]];
        if (m && m.school === sName) count++;
      }
      if (count > 0) {
        schoolHtml += '<div style="font-size:12px;color:' + schoolColors[sName] + ';margin:4px 0;text-align:center;">';
        schoolHtml += (CONFIG.schools[sName] ? CONFIG.schools[sName].icon : '') + ' ';
        for (var st = 0; st < count; st++) schoolHtml += '★';
        schoolHtml += '</div>';
      }
    }

    panel.innerHTML = '<h2 style="text-align:center">✨ ' + Lang.t('hud_lvl') + ' ' + XPSystem.level + '</h2>' + schoolHtml + '<div class="choice-grid" id="lu-grid"></div>';
    this.container.appendChild(panel);
    if (this._makeDraggable) this._makeDraggable(panel, panel);

    var grid = panel.querySelector('#lu-grid');
    var choices = XPSystem.rollChoices();
    if (!choices.length) { this.closeAll('run'); return; }

    for (var i = 0; i < choices.length; i++) {
      (function (c) {
        var card = document.createElement('div');
        card.className = 'choice-card' + (c.type === 'ultimate' ? ' ultimate' : '');

        // 🆕 Цвет по школе
        if (c.data && c.data.school) {
          var schColor = schoolColors[c.data.school];
          if (schColor) {
            card.style.borderColor = schColor;
            card.style.boxShadow = '0 0 8px ' + schColor;
          }
        }

        var icon = '⚡', name = '', desc = '', info = '';
        if (c.type === 'magic') { icon = c.data.icon; name = Lang.t('magics', c.id); desc = Lang.t('levelup_new'); info = 'magic:' + c.id; }
        else if (c.type === 'fusion') { icon = c.data.icon; name = Lang.t('fusions', c.id); desc = Lang.t('fusions_desc', c.id); info = 'fusion:' + c.id; }
        else if (c.type === 'ultimate') { icon = c.data.icon; name = Lang.t('ultimates', c.id); desc = Lang.t('ultimates_desc', c.id); info = 'ultimate:' + c.id; }
        else if (c.type === 'stat') { icon = '📈'; name = Lang.t('upgrades', c.id); desc = c.data.desc || ''; info = 'upgrade:' + c.id; }
        var bonusStr = '';
        if (c.type === 'stat' && c.data) {
          var curLv = UpgradeSystem.getLevel(c.id);
          var curBonus = c.data.perLevel * curLv;
          var newBonus = c.data.perLevel * (curLv + 1);
          var fmt = (c.data.stat === 'maxHp' || c.data.stat === 'shield' || c.data.stat === 'flatDmg' || c.data.stat === 'burnDmg') ? '' : '%';
          var curStr = curLv > 0 ? '+' + (curBonus * (fmt ? 100 : 1)).toFixed(1) + fmt + ' → ' : '';
          var newStr = '+' + (newBonus * (fmt ? 100 : 1)).toFixed(1) + fmt;
          bonusStr = '<div class="bonus-line" style="font-size:10px;color:#8aff8a;margin-top:4px;">' + curStr + newStr + '</div>';
        }
        card.innerHTML = (info ? '<div class="info-btn" data-info="' + info + '">ⓘ</div>' : '') +
          '<div class="icon">' + icon + '</div>' +
          '<div class="name">' + name + '</div>' +
          '<div class="desc">' + desc + '</div>' +
          bonusStr;   // 🆕 отдельный div
        card.dataset.choiceIdx = i;
        grid.appendChild(card);
      })(choices[i]);
    }

    grid.addEventListener('click', function (e) {
      if (e.target.classList.contains('info-btn')) {
        e.stopPropagation();
        var info = e.target.dataset.info;
        if (info) { var parts = info.split(':'); alert(Bestiary.get(parts[0], parts[1])); }
        return;
      }
      var card = e.target.closest('.choice-card');
      if (!card) return;
      var idx = parseInt(card.dataset.choiceIdx, 10);
      if (isNaN(idx)) return;
      XPSystem.choose(choices[idx]);
    });

    if (this.autoPickEnabled) {
      var self = this;
      setTimeout(function () { self._tryAutoPick(); }, 500);
    }
  },

  openArtifactChoice: function (choices) {
    this.closeAll('levelup');
    this.currentScreen = 'artifactChoice';

    var panel = document.createElement('div');
    panel.className = 'ui-panel';
    var h = '<h2 style="text-align:center">🎁 ' + Lang.t('artifact_choose') + '</h2><div class="choice-grid" id="art-grid"></div>';
    panel.innerHTML = h;
    this.container.appendChild(panel);
    if (this._makeDraggable) this._makeDraggable(panel, panel);

    var grid = panel.querySelector('#art-grid');
    for (var i = 0; i < choices.length; i++) {
      (function (c) {
        var card = document.createElement('div');
        card.className = 'choice-card';
        card.innerHTML = '<div class="icon">' + (c.icon || '❔') + '</div>' +
          '<div class="name">' + Lang.t('artifacts', c.id) + '</div>' +
          '<div class="desc">' + Lang.t('artifacts_desc', c.id) + '</div>';
        card.onclick = function () {
          ArtifactSystem.giveArtifact(c.id);   // 🆕
          UI.closeAll('run');
          GameLogic.started = true;
        };
        grid.appendChild(card);
      })(choices[i]);
    }
  }
};