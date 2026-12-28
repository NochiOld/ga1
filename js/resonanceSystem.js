/* ============================================================
   RESONANCESYSTEM.JS — резонанс стихий.
   ⚖️ Расчёт: при аптайме ~50% огненный ×1.5 эквивалентен ожидаемому ×1.25 к DPS.
   ⚡ молния — 3 мгновенных каста. 🔥 огонь — крит. 🌪 ветер — радиус + KB.
   ============================================================ */
   var ResonanceSystem = {
    values: { fire: 0, ice: 0, lightning: 0, dark: 0, holy: 0, wind: 0 },
    thresholds: { fire: 100, ice: 100, lightning: 100, dark: 100, holy: 100, wind: 100 },
    activeBuff: null,
    buffTimer: 0,
    freeCasts: 0,
    fireCritReady: false,
    init: function () {
      for (var k in this.values) this.values[k] = 0;
      this.activeBuff = null;
      this.buffTimer = 0;
      this.freeCasts = 0;
      this.fireCritReady = false;
    },
    addResonance: function (element, amount) {
      if (amount === undefined) amount = 10;
      if (this.values[element] === undefined) return;
      this.values[element] += amount;
      if (this.values[element] >= this.thresholds[element]) {
        this.values[element] = 0;
        this._triggerResonance(element);
      }
    },
    _triggerResonance: function (element) {
      this.activeBuff = element;
      this.buffTimer = 8;
      // ⚡ молния: 3 мгновенных каста
      if (element === 'lightning') this.freeCasts = 3;
      // 🔥 огонь: следующий каст критует
      if (element === 'fire') this.fireCritReady = true;
      var p = GameLogic.player;
      Camera.shake = 0.5;
      this._elementalBurst(element);
    },
    _elementalBurst: function (element) {
      var p = GameLogic.player;
      if (!p) return;
      var r = 250;
      // ⚖️ 60% от среднего урона одного каста игрока
      var totalDmg = 0, count = 0;
      for (var mi = 0; mi < MagicSystem.ownedMagics.length; mi++) {
        var mk = MagicSystem.ownedMagics[mi];
        var mm = CONFIG.magics[mk];
        if (mm && mm.damage > 0) {
          totalDmg += mm.damage;
          count++;
        }
      }
      var damage = count > 0 ? (totalDmg / count) * 0.6 : 40;
      var act = NpcManager.getActive().slice();
      for (var i = 0; i < act.length; i++) {
        var n = act[i];
        if (!n || !n.alive) continue;
        if (Utils.dist(n.x, n.y, p.x, p.y) <= r) {
          MagicSystem._damageNPC(n, damage, 'resonance');
          if (n.alive) {
            if (element === 'ice') n.freezeTimer = 2;
            if (element === 'fire') n.burnTimer = 3;
          }
        }
      }
      if (typeof MagicSystem !== 'undefined' && MagicSystem.spawn) {
        MagicSystem.spawn('resonance', {
          x: p.x, y: p.y,
          radius: r,
          ttl: 0.8,
          color: { fire: '#ff5520', ice: '#a0e8ff', lightning: '#fff050', dark: '#b080ff', holy: '#fffab0', wind: '#c080ff' }[element],
          element: element
        });
      }
    },
    update: function (dt) {
      if (this.buffTimer > 0) {
        this.buffTimer -= dt;
        if (this.buffTimer <= 0) {
          this.activeBuff = null;
          this.freeCasts = 0;
          this.fireCritReady = false;
        }
      }
      for (var k in this.values) {
        if (this.values[k] > 0) {
          this.values[k] = Math.max(0, this.values[k] - dt * 2);
        }
      }
    },
    consumeFreeCast: function () {
      if (this.freeCasts > 0) {
        this.freeCasts--;
        return true;
      }
      return false;
    },
    consumeFireCrit: function () {
      if (this.activeBuff === 'fire' && this.fireCritReady) {
        this.fireCritReady = false;
        return true;
      }
      return false;
    },
    getDamageMul: function () { return this.activeBuff === 'fire' ? 1.5 : 1; },
    getSpeedMul: function () { return this.activeBuff === 'wind' ? 1.4 : 1; },
    getCdMul: function () { return this.activeBuff === 'lightning' ? 0.7 : 1; },
    getVampBonus: function () { return this.activeBuff === 'dark' ? 0.20 : 0; },
    getSlowMul: function () { return this.activeBuff === 'ice' ? 0.5 : 1; },
    getRadiusMul: function () { return this.activeBuff === 'wind' ? 1.25 : 1; },
    isWindKB: function () { return this.activeBuff === 'wind'; }
  };