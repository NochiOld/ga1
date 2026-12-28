var DamageNumbers = {
  pool: [],
  PATCH: 0.3,
  MAX_AGE: 0.5,
  recentMax: { dmg: 0, isCrit: false, t: 0 },
  recentMaxCrit: { dmg: 0, t: 0 },
  showDamage: true,
  showCrits: true,
  showMaxDamage: false,
  showMaxCrits: false,
  init: function () {
    this.pool = [];
    this.recentMax = { dmg: 0, isCrit: false, t: 0 };
    this.recentMaxCrit = { dmg: 0, t: 0 };
  },
  add: function (x, y, dmg, isCrit) {
    if (!isFinite(dmg) || dmg <= 0) return;
    var now = performance.now();
    for (var i = 0; i < this.pool.length; i++) {
      var n = this.pool[i];
      if (now - n.t < this.PATCH * 1000 && Math.hypot(n.x - x, n.y - y) < 40) {
        if (dmg > n.dmg) { n.dmg = dmg; n.isCrit = isCrit; }
        n.t = now;
        n._dirty = true;
        this._updateRecent(n);
        return;
      }
    }
    var item = { x: x, y: y, dmg: dmg, isCrit: isCrit, t: now, _dirty: true };
    this.pool.push(item);
    this._updateRecent(item);
  },
  _updateRecent: function (n) {
    if (n.isCrit) {
      if (n.dmg > this.recentMaxCrit.dmg) {
        this.recentMaxCrit = { dmg: n.dmg, t: performance.now() };
      }
    } else {
      if (n.dmg > this.recentMax.dmg) {
        this.recentMax = { dmg: n.dmg, isCrit: false, t: performance.now() };
      }
    }
  },
  update: function () {
    var now = performance.now();
    for (var i = this.pool.length - 1; i >= 0; i--) {
      if (now - this.pool[i].t > this.MAX_AGE * 1000) this.pool.splice(i, 1);
    }
    if (now - this.recentMax.t > 10000) this.recentMax.dmg = 0;
    if (now - this.recentMaxCrit.t > 10000) this.recentMaxCrit.dmg = 0;
  },
  draw: function (ctx, toScreen) {
    var now = performance.now();
    var drawn = 0;
    var MAX_DRAWN = 15;   // 🆕 не больше 15 цифр за кадр
    for (var i = this.pool.length - 1; i >= 0; i--) {
      var n = this.pool[i];
      if (n.isCrit && !this.showCrits) continue;
      if (!n.isCrit && !this.showDamage) continue;
      var age = (now - n.t) / 1000;
      if (age > this.MAX_AGE) continue;
      
      var p = toScreen(n.x, n.y - 20 - age * 40);
      if (!p) continue;

      // 🆕 оптимизация: без strokeText, только fillText
      ctx.font = n.isCrit ? 'bold 18px monospace' : 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.globalAlpha = Math.max(0, 1 - age / this.MAX_AGE);
      
      // тень (дешевле, чем stroke)
      ctx.fillStyle = '#000';
      ctx.fillText(Math.round(n.dmg), p.x + 1, p.y + 1);
      
      // сам текст
      ctx.fillStyle = n.isCrit ? '#ffdd44' : '#ffffff';
      ctx.fillText(Math.round(n.dmg), p.x, p.y);
      
      drawn++;
      if (drawn >= MAX_DRAWN) break;
    }
    ctx.globalAlpha = 1;
  }
};