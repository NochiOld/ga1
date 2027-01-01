/* ============================================================
   XPSYSTEM.JS — опыт и level-up.
   🐛 Использует DebugPanel (не Debug), с fallback на Debug.
   ============================================================ */
var XPSystem = {
  xp: 0,
  level: 1,
  req: 18,
  pending: 0,
  MAX_PENDING: 5,

  init: function () {
    this.xp = 0;
    this.level = 1;
    this.req = CONFIG.xp.baseReq;
    this.pending = 0;
    if (typeof UI !== 'undefined') UI.levelUpOpen = false;
  },

  addXp: function (a) {
    if (!isFinite(a) || a <= 0) return;
    if (!GameLogic || GameLogic.isDead) return;

    var mul = 1 + (UpgradeSystem.getStat('xpMul') || 0) + (ArtifactSystem.getStat('xpMul') || 0);

    // 🐛 DebugPanel ИЛИ Debug
    var dbg = (typeof DebugPanel !== 'undefined') ? DebugPanel : (typeof Debug !== 'undefined' ? Debug : null);
    if (dbg && dbg.get) {
      var xpMul = dbg.get('xpMul');
      if (isFinite(xpMul)) mul *= xpMul / 100;
    }

    this.xp += a * mul;

    while (this.xp >= this.req) {
      this.xp -= this.req;
      this.level++;
      this.req = Math.floor(CONFIG.xp.baseReq * Math.pow(CONFIG.xp.grow, this.level));
      this.pending++;
      MagicSystem._checkFusions();
      if (this.pending >= this.MAX_PENDING) break;
    }
    if (this.pending > this.MAX_PENDING) this.pending = this.MAX_PENDING;

    if (this.pending > 0 && !UI.levelUpOpen) {
      this._open();
    }
  },

  _open: function () {
    if (UI.levelUpOpen) return;
    UI.levelUpOpen = true;
    GameLogic.started = false;
    UI.openLevelUp();
  },

  choose: function (choice) {
    if (!choice) { this._forceClose(); return; }

    if (choice.type === 'magic') MagicSystem.addMagic(choice.id);
    else if (choice.type === 'fusion') MagicSystem.addFusion(choice.id);
    else if (choice.type === 'ultimate') MagicSystem.addUltimate(choice.id);
    else if (choice.type === 'artifact') ArtifactSystem.rollArtifact();
    else if (choice.type === 'stat') UpgradeSystem.addRunLevel(choice.id);

    this.pending--;
    if (this.pending < 0) this.pending = 0;

    UI.levelUpOpen = false;

    if (this.pending > 0) {
      var self = this;
      setTimeout(function () {
        if (self.pending > 0 && !UI.levelUpOpen) self._open();
      }, 50);
    } else {
      UI.closeAll('run');
      // 🆕 resume музыки (с позиции паузы)
      if (GameLogic.started && GameLogic.currentRun) {
        var runCfg = CONFIG.runs[(GameLogic.currentRun || 1) - 1];
        if (runCfg && runCfg.music) {
          AudioManager.playMusic(runCfg.music, AudioManager._musicOffset);
        }
      }
      GameLogic.started = true;
    }
  },

  _forceClose: function () {
    this.pending = 0;
    UI.levelUpOpen = false;
    UI.closeAll('run');
    // 🆕 resume музыки
    if (GameLogic.started && GameLogic.currentRun) {
      var runCfg = CONFIG.runs[(GameLogic.currentRun || 1) - 1];
      if (runCfg && runCfg.music) {
        AudioManager.playMusic(runCfg.music, AudioManager._musicOffset);
      }
    }
  },

  rollChoices: function () {
    var choices = [];

    for (var i = 0; i < CONFIG.fusions.length; i++) {
      var f = CONFIG.fusions[i];
      if (MagicSystem.ownedFusions.indexOf(f.id) !== -1) continue;
      if (this.level < f.level) continue;
      var ok = true;
      for (var j = 0; j < f.magics.length; j++) {
        if (MagicSystem.ownedMagics.indexOf(f.magics[j]) === -1) { ok = false; break; }
      }
      if (ok) choices.push({ type: 'fusion', id: f.id, data: f });
    }

    for (var u = 0; u < CONFIG.ultimates.length; u++) {
      var ul = CONFIG.ultimates[u];
      if (MagicSystem.ownedUltimates.indexOf(ul.id) !== -1) continue;
      if (this.level < ul.level) continue;
      if (MagicSystem.ownedFusions.indexOf(ul.requires) !== -1) {
        choices.push({ type: 'ultimate', id: ul.id, data: ul });
      }
    }

    var unowned = [];
    for (var k in CONFIG.magics) {
      if (MagicSystem.ownedMagics.indexOf(k) != -1) continue;
      var mm = CONFIG.magics[k];
      if (!mm) continue;
      var tier = (mm.tier !== undefined ? mm.tier : 0);
      if (tier === -1) continue;              // 🆕 -1 — не в пуле
      if (this.level < tier) continue;        // 🆕 0/1 — с уровня 0/1 (level >= 0/1 — всегда)
      var baseDmg = mm.damage || 1;
      var weight = Math.max(0.1, 1 / Math.max(1, baseDmg / 20));
      unowned.push({ id: k, weight: weight });
    }
    if (unowned.length > 0 && choices.length < 3) {
      var totalW = 0;
      for (var w = 0; w < unowned.length; w++) totalW += unowned[w].weight;
      var roll = Math.random() * totalW;
      var acc = 0;
      for (var w2 = 0; w2 < unowned.length; w2++) {
        acc += unowned[w2].weight;
        if (roll <= acc) {
          var pick = unowned[w2].id;
          choices.push({ type: 'magic', id: pick, data: CONFIG.magics[pick] });
          break;
        }
      }
    }

    var guard = 0;
    while (choices.length < 3 && guard++ < 50) {
      var up = Utils.pick(CONFIG.upgrades);
      var lv = UpgradeSystem.getLevel(up.id);
      if (lv < up.max) choices.push({ type: 'stat', id: up.id, data: up });
    }

    if (choices.length === 0) {
      var anyUp = CONFIG.upgrades[0];
      choices.push({ type: 'stat', id: anyUp.id, data: anyUp });
    }

    return choices.slice(0, 3);
  }
};