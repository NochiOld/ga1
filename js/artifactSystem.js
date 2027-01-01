/* ============================================================
   ARTIFACTSYSTEM.JS — пассивные артефакты из сундуков.
   ФИКС: защита от бесконечной рекурсии, когда все артефакты
   редкости уже собраны — ищем в другой редкости.
   ============================================================ */
var ArtifactSystem = {
  owned:[], statCache:{},
  init: function () {
    this.owned = [];
    this.statCache = {};
    this.behaviorMods = {};   // 🆕 чтобы pause.js не падал
  },

  rollArtifact: function () {
    var rarities = ['common', 'rare', 'epic', 'legendary'];
    // 🆕 начинаем с ролла по весам всех артефактов
    var available = CONFIG.artifacts.filter(a => !this.owned.includes(a.id));
    if (available.length === 0) {
      // всё собрано — сумка legendary (или null)
      return null;
    }
    // ролл по весам
    var totalW = 0;
    for (var i = 0; i < available.length; i++) totalW += (available[i].chance || 1);
    var roll = Math.random() * totalW;
    var acc = 0;
    var picked = null;
    for (var j = 0; j < available.length; j++) {
      acc += (available[j].chance || 1);
      if (roll <= acc) { picked = available[j]; break; }
    }
    if (!picked) picked = available[available.length - 1];
  
    // 🆕 если выпавшая редкость пуста — вверх по редкости
    var pickedRarity = picked.rarity;
    var pool = CONFIG.artifacts.filter(a => a.rarity === pickedRarity && !this.owned.includes(a.id));
    if (pool.length === 0) {
      // ищем следующую редкость вверх
      var idx = rarities.indexOf(pickedRarity);
      for (var k = idx + 1; k < rarities.length; k++) {
        pool = CONFIG.artifacts.filter(a => a.rarity === rarities[k] && !this.owned.includes(a.id));
        if (pool.length > 0) { pickedRarity = rarities[k]; break; }
      }
      if (pool.length === 0) {
        // всё пусто — сумка legendary
        return { id: 'bag_legendary', isBag: true, rarity: 'legendary' };
      }
    }
    // выбираем случайный из pool нужной редкости
    var art = Utils.pick(pool);
    if (!art) return null;
    var given = this.giveArtifact(art.id);
    if (!given) return null;   // 🆕 не выдан (not found / уже есть) — не возвращаем
    return given;
  },

  _applyBehavior: function (art) {
    if (!art.behavior) return;
    // 🆕 grant: behavior = id нового заклинания (без ':')
    if (typeof MagicSystem !== 'undefined' && MagicSystem.addMagic) {
      MagicSystem.addMagic(art.behavior);
    }
  },

  giveArtifact: function (id) {
    if (!id) return null;
    var art = CONFIG.artifacts.find(a => a.id === id);
    if (!art) {
      console.warn('[ArtifactSystem] giveArtifact: not found', id);
      return null;
    }
    if (this.owned.indexOf(id) !== -1) {
      console.warn('[ArtifactSystem] already owned:', id);
      return art;
    }
    this.owned.push(id);
    this._recalc();
    this._applyBehavior(art);   // 🆕 behavior применяется здесь
    return art;
  },

  _recalc(){
    this.statCache={};
    for(const id of this.owned){
      const a=CONFIG.artifacts.find(x=>x.id===id);
      if(!a) continue;
      this.statCache[a.stat]=(this.statCache[a.stat]||0)+a.val;
    }
  },

  getStat(name){ return this.statCache[name]||0; },
  getAll(){ return this.owned.map(id=>CONFIG.artifacts.find(a=>a.id===id)); }
};