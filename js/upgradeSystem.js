/* ============================================================
   UPGRADESYSTEM.JS — ДВА независимых пула улучшений.
   🛒 shopLevels  — постоянные, из сейва, применяются в начале забега.
   🎁 runLevels   — временные, из level-up, сбрасываются при смерти.
   Итог = shopBonus + runBonus.
   ============================================================ */
var UpgradeSystem = {
  shopLevels: {},   // 🛒 постоянные
  runLevels: {},    // 🎁 временные (в забеге)
  statCache: {},    // сумма обоих

  init: function () {
    this.shopLevels = {};
    this.runLevels = {};
    this._debugNegativeRegen = 0;
    for (var i = 0; i < CONFIG.upgrades.length; i++) {
      var id = CONFIG.upgrades[i].id;
      this.shopLevels[id] = 0;
      this.runLevels[id] = 0;
    }
    this._recalc();
  },

getArcanaCost: function () {
  return SaveSystem.getArcanaCost();
},

  // 🛒 покупка в магазине (вне забега)
  applyArcana: function (id) {
    var u = CONFIG.upgrades.find(function (x) { return x.id === id; });
    if (!u) return false;
    var shopLv = this.shopLevels[id] || 0;
    if (shopLv >= u.max) return false;
    if (!SaveSystem.spendArcana(id)) return false;
    this.shopLevels[id] = shopLv + 1;
    this._recalc();
    this._applyToPlayer();
    return true;
  },

  buyShop: function (id) { return this.applyArcana(id); },

  // 🛒 загрузить купленные апгрейды из сейва (в начале забега)
  loadFromSave: function () {
    var save = SaveSystem.load();
    var su = save.shopUpgrades || {};
    for (var id in this.shopLevels) {
      this.shopLevels[id] = su[id] || 0;
    }
    this._recalc();
  },

  // 🎁 добавить уровень в забеге (level-up)
  addRunLevel: function (id) {
    var u = CONFIG.upgrades.find(function (x) { return x.id === id; });
    if (!u) return false;
    var shopLv = this.shopLevels[id] || 0;
    var runLv = this.runLevels[id] || 0;
    if (shopLv + runLv >= u.max) return false;   // 🐛 суммарно не больше max
    this.runLevels[id] = runLv + 1;
    this._recalc();
    this._applyToPlayer();
    return true;
  },

  // 🎁 сбросить временные улучшения (конец забега)
  clearRunLevels: function () {
    for (var id in this.runLevels) this.runLevels[id] = 0;
    this._recalc();
  },

  // суммарный уровень (для UI)
  getLevel: function (id) {
    return (this.shopLevels[id] || 0) + (this.runLevels[id] || 0);
  },

  // цена следующего апгрейда в магазине
  getCost: function (id) {
    var u = CONFIG.upgrades.find(function (x) { return x.id === id; });
    if (!u) return Infinity;
    var shopLv = this.shopLevels[id] || 0;
    if (shopLv >= u.max) return Infinity;
    var merchant = 1 - this.getStat('merchant');
    return Math.floor(u.baseCost * (1 + shopLv * 0.6) * merchant);
  },

  _recalc: function () {
    this.statCache = {};
    for (var i = 0; i < CONFIG.upgrades.length; i++) {
      var u = CONFIG.upgrades[i];
      var lv = (this.shopLevels[u.id] || 0) + (this.runLevels[u.id] || 0);
      if (lv <= 0) continue;
      this.statCache[u.stat] = (this.statCache[u.stat] || 0) + u.perLevel * lv;
    }
	  if (this._debugNegativeRegen) {
    this.statCache['regen'] = (this.statCache['regen'] || 0) + this._debugNegativeRegen;
  }
  },

  getStat: function (name) { return this.statCache[name] || 0; },

  _applyToPlayer: function () {
    var p = GameLogic.player;
    if (!p) return;
    p.maxHp = 100 + (this.getStat('maxHp') || 0) + (ArtifactSystem.getStat('maxHp') || 0);
    p.hp = Math.min(p.hp, p.maxHp);
    p.speed = 220 * (1 + (this.getStat('moveSpeed') || 0) + (ArtifactSystem.getStat('moveSpeed') || 0));
    p.shieldMax = this.getStat('shield') || 0;
    if (p.shieldMax > p.shield) p.shield = p.shieldMax;
  }
};