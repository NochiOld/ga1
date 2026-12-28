/* ============================================================
   SAVESYSTEM.JS — минимальный сейв БЕЗ дублирования золота.
   💰 Хранит: totalCoins, maxMinute, shopUpgrades.
   🐛 ФИКС: saveRun(saveRunCoins) — только при смерти, +runCoins.
        saveCheckpoint() — без runCoins, только totalCoins и maxMinute.
   ============================================================ */
var SaveSystem = {
  KEY: 'magicSurvival_save_v3',

  // 🐛 КОНТРОЛЬНАЯ ТОЧКА: сохраняет totalCoins БЕЗ текущего забега
  // Вызывается перед боссом, после босса, при выходе.
  saveCheckpoint: function (tag, patch) {
    try {
      var prev = this.load();
      var curMinute = Math.floor(LevelSystem.elapsed / 60);
      // 🆕 мержим prev + patch + базовые поля
      var data = Object.assign({}, prev, patch || {}, {
        tag: tag || 'checkpoint',
        ts: Date.now(),
        totalCoins: prev.totalCoins || 0,
        maxMinute: Math.max(prev.maxMinute || 0, curMinute)
      });
      localStorage.setItem(this.KEY, JSON.stringify(data));
      return data;
    } catch (e) {
      console.warn('[SaveSystem] saveCheckpoint error:', e);
      return null;
  }
},

resetArcanaSpent: function () {
  try {
    var data = this.load();
    var total = 0;
    for (var k in data.shopUpgrades) {
      total += data.shopUpgrades[k] || 0;
    }
    data.arcanaFree = (data.arcanaFree || 0) + total;
    data.shopUpgrades = {};
    localStorage.setItem(this.KEY, JSON.stringify(data));
    return true;
  } catch (e) { return false; }
},

  // 🐛 СМЕРТЬ: единственный раз +runCoins к totalCoins
  // Вызывается ТОЛЬКО в GameLogic.gameOver
  saveRunEnd: function (tag) {
    try {
      var prev = this.load();
      var runCoins = (GameLogic.player && GameLogic.player.coins) || 0;
      var data = this.saveCheckpoint(tag || 'run_end', {
        totalCoins: (prev.totalCoins || 0) + runCoins
      });
      if (data) {
      }
    } catch (e) {
      console.warn('[SaveSystem] saveRunEnd error:', e);
    }
  },

  // 🛒 покупка в магазине: списывает из totalCoins и записывает level

buyShopUpgrade: function (upgradeId, cost) {
	try {
	var u = CONFIG.upgrades.find(function (x) { return x.id === upgradeId; });
	if (!u) return false;
	var data = this.load();
	var curLv = (data.shopUpgrades && data.shopUpgrades[upgradeId]) || 0;
	if (curLv >= u.max) return false;
	if ((data.totalCoins || 0) < cost) return false;
	data.totalCoins -= cost;
	data.shopUpgrades = data.shopUpgrades || {};
	data.shopUpgrades[upgradeId] = curLv + 1;
	localStorage.setItem(this.KEY, JSON.stringify(data));
	return true;
	} catch (e) {
	return false;
	}
},

load: function () {
  try {
    var raw = localStorage.getItem(this.KEY);
    if (!raw) return { totalCoins: 0, maxMinute: 0, shopUpgrades: {}, arcanaCounter: 0, arcanaFree: 0 };
    var data = JSON.parse(raw);
    data.totalCoins = isFinite(data.totalCoins) ? data.totalCoins : 0;
    data.maxMinute = isFinite(data.maxMinute) ? data.maxMinute : 0;
    data.shopUpgrades = data.shopUpgrades || {};
    data.arcanaCounter = isFinite(data.arcanaCounter) ? data.arcanaCounter : (isFinite(data.purchaseCounter) ? data.purchaseCounter : 0);
    data.unlockedRuns = isFinite(data.unlockedRuns) ? Math.max(1, Math.min(CONFIG.runs.length, data.unlockedRuns)) : 1;
    data.cameraScale = isFinite(data.cameraScale) ? data.cameraScale : 1;
    data.uiScale = isFinite(data.uiScale) ? data.uiScale : 1;
    return data;
  } catch (e) {
    return { totalCoins: 0, maxMinute: 0, shopUpgrades: {}, arcanaCounter: 0, arcanaFree: 0, unlockedRuns: 1 };
  }
},

getArcanaCost: function () {
  var data = this.load();
  return 100 * (1 + (data.arcanaCounter || 0));
},

buyArcana: function () {
  try {
    var data = this.load();
    var cost = 100 * (1 + (data.arcanaCounter || 0));
    if ((data.totalCoins || 0) < cost) return false;
    data.totalCoins -= cost;
    data.arcanaCounter = (data.arcanaCounter || 0) + 1;
    data.arcanaFree = (data.arcanaFree || 0) + 1;
    localStorage.setItem(this.KEY, JSON.stringify(data));
    return true;
  } catch (e) {
    return false;
  }
},

spendArcana: function (upgradeId) {
  try {
    var u = CONFIG.upgrades.find(function (x) { return x.id === upgradeId; });
    if (!u) return false;
    var data = this.load();
    var curLv = (data.shopUpgrades && data.shopUpgrades[upgradeId]) || 0;
    if (curLv >= u.max) return false;
    if ((data.arcanaFree || 0) < 1) return false;
    data.shopUpgrades = data.shopUpgrades || {};
    data.shopUpgrades[upgradeId] = curLv + 1;
    data.arcanaFree = (data.arcanaFree || 0) - 1;
    localStorage.setItem(this.KEY, JSON.stringify(data));
    return true;
  } catch (e) {
    return false;
  }
},

  clear: function () {
    try { localStorage.removeItem(this.KEY); } catch (e) {}
  }
};