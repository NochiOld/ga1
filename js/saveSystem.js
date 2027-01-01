/* ============================================================
   SAVESYSTEM.JS — минимальный сейв БЕЗ дублирования золота.
   💰 Хранит: totalCoins, maxMinute, shopUpgrades.
   🐛 ФИКС: saveRun(saveRunCoins) — только при смерти, +runCoins.
        saveCheckpoint() — без runCoins, только totalCoins и maxMinute.
   ============================================================ */
var SaveSystem = {
  KEY: 'magicSurvival_save_v3',
  SAVE_VERSION: 2,

  _defaults: function () {
    return {
      version: this.SAVE_VERSION,
      progress: {
        totalCoins: 0,
        maxMinute: 0,
        unlockedBiomes: [1],
        shopUpgrades: {},
        arcanaCounter: 0,
        arcanaFree: 0
      },
      settings: {
        cameraScale: 1,
        uiScale: 1,
        musicVolume: 0.5,
        sfxVolume: 0.7
      },
      meta: { tag: '', ts: 0 }
    };
  },

  _migrate: function (old) {
    var def = this._defaults();
    var unlocked = old.unlockedRuns || 1;
    if (!isFinite(unlocked) || unlocked < 1) unlocked = 1;
    var arr = [];
    for (var i = 1; i <= unlocked; i++) arr.push(i);
    return {
      version: this.SAVE_VERSION,
      progress: {
        totalCoins: (typeof old.totalCoins === 'number' && isFinite(old.totalCoins)) ? old.totalCoins : 0,
        maxMinute: (typeof old.maxMinute === 'number' && isFinite(old.maxMinute)) ? old.maxMinute : 0,
        unlockedBiomes: arr,
        shopUpgrades: old.shopUpgrades || {},
        arcanaCounter: (typeof old.arcanaCounter === 'number') ? old.arcanaCounter : 0,
        arcanaFree: (typeof old.arcanaFree === 'number') ? old.arcanaFree : 0
      },
      settings: {
        cameraScale: (typeof old.cameraScale === 'number') ? old.cameraScale : 1,
        uiScale: (typeof old.uiScale === 'number') ? old.uiScale : 1,
        musicVolume: (typeof old.musicVolume === 'number') ? old.musicVolume : 0.5,
        sfxVolume: (typeof old.sfxVolume === 'number') ? old.sfxVolume : 0.7
      },
      meta: {
        tag: old.tag || '',
        ts: old.ts || 0
      }
    };
  },

  _ensure: function (data) {
    var def = this._defaults();
    if (!data || typeof data !== 'object') return def;
    if (!data.version || data.version < this.SAVE_VERSION) {
      return this._migrate(data);
    }
    data.progress = Object.assign({}, def.progress, data.progress || {});
    data.settings = Object.assign({}, def.settings, data.settings || {});
    data.meta = Object.assign({}, def.meta, data.meta || {});
    return data;
  },

  _proxy: function (data) {
    // обратная совместимость: старые поля в корне
    data.totalCoins = data.progress.totalCoins;
    data.maxMinute = data.progress.maxMinute;
    data.shopUpgrades = data.progress.shopUpgrades;
    data.arcanaCounter = data.progress.arcanaCounter;
    data.arcanaFree = data.progress.arcanaFree;
    data.unlockedRuns = Array.isArray(data.progress.unlockedBiomes)
      ? (data.progress.unlockedBiomes.length ? data.progress.unlockedBiomes[data.progress.unlockedBiomes.length - 1] : 1)
      : 1;
    data.cameraScale = data.settings.cameraScale;
    data.uiScale = data.settings.uiScale;
    return data;
  },

  load: function () {
    try {
      var raw = localStorage.getItem(this.KEY);
      if (!raw) {
        var def = this._defaults();
        return this._proxy(def);
      }
      var data = JSON.parse(raw);
      data = this._ensure(data);
      return this._proxy(data);
    } catch (e) {
      return this._proxy(this._defaults());
    }
  },

  _save: function (data) {
    data = this._ensure(data);
    localStorage.setItem(this.KEY, JSON.stringify(data));
    return this._proxy(data);
  },

  saveCheckpoint: function (tag, patch) {
    try {
      var prev = this.load();
      var curMinute = Math.floor(LevelSystem.elapsed / 60);
      var data = {
        version: this.SAVE_VERSION,
        progress: Object.assign({}, prev.progress || {}),
        settings: Object.assign({}, prev.settings || {}),
        meta: Object.assign({}, prev.meta || {})
      };
      if (patch) {
        if (patch.totalCoins !== undefined) data.progress.totalCoins = patch.totalCoins;
        if (patch.unlockedRuns !== undefined) {
          var arr = [];
          for (var i = 1; i <= patch.unlockedRuns; i++) arr.push(i);
          data.progress.unlockedBiomes = arr;
        }
        if (patch.cameraScale !== undefined) data.settings.cameraScale = patch.cameraScale;
        if (patch.uiScale !== undefined) data.settings.uiScale = patch.uiScale;
        if (patch.musicVolume !== undefined) data.settings.musicVolume = patch.musicVolume;
        if (patch.sfxVolume !== undefined) data.settings.sfxVolume = patch.sfxVolume;
      }
      data.progress.maxMinute = Math.max(data.progress.maxMinute || 0, curMinute);
      data.meta.tag = tag || 'checkpoint';
      data.meta.ts = Date.now();
      return this._save(data);
    } catch (e) {
      console.warn('[SaveSystem] saveCheckpoint error:', e);
      return null;
    }
  },

  saveRunEnd: function (tag) {
    try {
      var prev = this.load();
      var runCoins = (GameLogic.player && GameLogic.player.coins) || 0;
      return this.saveCheckpoint(tag || 'run_end', {
        totalCoins: (prev.progress.totalCoins || 0) + runCoins
      });
    } catch (e) {
      console.warn('[SaveSystem] saveRunEnd error:', e);
    }
  },

  buyShopUpgrade: function (upgradeId, cost) {
    try {
      var u = CONFIG.upgrades.find(function (x) { return x.id === upgradeId; });
      if (!u) return false;
      var data = this.load();
      var curLv = (data.progress.shopUpgrades && data.progress.shopUpgrades[upgradeId]) || 0;
      if (curLv >= u.max) return false;
      if ((data.progress.totalCoins || 0) < cost) return false;
      data.progress.totalCoins -= cost;
      data.progress.shopUpgrades = data.progress.shopUpgrades || {};
      data.progress.shopUpgrades[upgradeId] = curLv + 1;
      this._save(data);
      return true;
    } catch (e) { return false; }
  },

  getArcanaCost: function () {
    var data = this.load();
    return 100 * (1 + (data.progress.arcanaCounter || 0));
  },

  buyArcana: function () {
    try {
      var data = this.load();
      var cost = 100 * (1 + (data.progress.arcanaCounter || 0));
      if ((data.progress.totalCoins || 0) < cost) return false;
      data.progress.totalCoins -= cost;
      data.progress.arcanaCounter = (data.progress.arcanaCounter || 0) + 1;
      data.progress.arcanaFree = (data.progress.arcanaFree || 0) + 1;
      this._save(data);
      return true;
    } catch (e) { return false; }
  },

  spendArcana: function (upgradeId) {
    try {
      var u = CONFIG.upgrades.find(function (x) { return x.id === upgradeId; });
      if (!u) return false;
      var data = this.load();
      var curLv = (data.progress.shopUpgrades && data.progress.shopUpgrades[upgradeId]) || 0;
      if (curLv >= u.max) return false;
      if ((data.progress.arcanaFree || 0) < 1) return false;
      data.progress.shopUpgrades = data.progress.shopUpgrades || {};
      data.progress.shopUpgrades[upgradeId] = curLv + 1;
      data.progress.arcanaFree = (data.progress.arcanaFree || 0) - 1;
      this._save(data);
      return true;
    } catch (e) { return false; }
  },

  resetArcanaSpent: function () {
    try {
      var data = this.load();
      var total = 0;
      for (var k in data.progress.shopUpgrades) total += data.progress.shopUpgrades[k] || 0;
      data.progress.arcanaFree = (data.progress.arcanaFree || 0) + total;
      data.progress.shopUpgrades = {};
      this._save(data);
      return true;
    } catch (e) { return false; }
  },

  clear: function () {
    try { localStorage.removeItem(this.KEY); } catch (e) { }
  }
};