/* ============================================================
   LEVELSYSTEM.JS — бесконечный уровень + боссфайт.
   🛒 перед боссом — открывается магазин забега (runShop).
   ============================================================ */
var LevelSystem = {
  elapsed: 0,
  nextBossAt: 300,
  difficulty: 0,
  bossFightCount: 0,
  shopPending: false,

  init: function () {
    this.elapsed = 0;
    this.nextBossAt = CONFIG.bossFight.intervalSec;   // 🆕 из CONFIG
    this.difficulty = 0;
    this.bossFightCount = 0;
    this.shopPending = false;
  },

  update: function (dt, player) {
    if (typeof BossFight !== 'undefined' && BossFight.active) {
      this.difficulty = Math.floor(this.elapsed / 120);
      NpcManager.setLevel(this.difficulty);
      return;
    }
    this.elapsed += dt;
    // 🆕 сложность: каждые 2 мин +1; после 50 мин (3000 сек) — ×2
    var base = Math.floor(this.elapsed / 120);
    if (this.elapsed >= 3000) {
      base = base * 2;   // 🆕 ×2 после 50 минут
    }
    this.difficulty = base;
    NpcManager.setLevel(this.difficulty);
    if (this.elapsed >= this.nextBossAt && !this.shopPending) {
      this.nextBossAt += CONFIG.bossFight.intervalSec;   // 🆕
      this.shopPending = true;
      GameLogic.isRunning = false;
      UI.openScreen('runShop');
    }
  },

  skipToBoss: function () {
    if (typeof BossFight !== 'undefined' && BossFight.active) {
      UI.toast(Lang.t('toast_boss_already'));
      return;
    }
    var target = this.nextBossAt - 5;
    if (this.elapsed < target) {
      this.elapsed = target;
      this.difficulty = Math.floor(this.elapsed / 120);
      NpcManager.setLevel(this.difficulty);
      UI.toast(Lang.t('toast_boss_5sec'));
    }
  },

  getTime: function () {
    if (typeof BossFight !== 'undefined' && BossFight.active) return BossFight.startElapsed;
    return this.elapsed;
  },

  getTimeLeft: function () {
    var interval = CONFIG.bossFight.intervalSec;
    return Math.max(0, interval - (this.getTime() % interval)); 
  }
};