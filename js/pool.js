/* ============================================================
   POOL.JS — единый пул объектов.
   Использует state для NPC, isActive для остальных.
   ============================================================ */
var Pool = {
  _pools: {},

  register: function (name, size, factory) {
    var arr = [];
    for (var i = 0; i < size; i++) {
      var o = factory();
      o.isActive = false;
      if (o.state === undefined) o.state = 'free';
      o._slot = i;
      arr.push(o);
    }
    this._pools[name] = { arr: arr, factory: factory, active: [], acquireCount: 0, reuseCount: 0 };
    return this._pools[name];
  },

    // 🆕 Единый пул магических сущностей (эффекты + снаряды).
  // Контракт: kind, ttl, age, done — общие; остальное — по типу.
  registerEntities: function (size) {
    if (this._pools.entity) return this._pools.entity;
    return this.register('entity', size, function () {
      return { kind: null, ttl: 0, age: 0, done: false };
    });
  },

  acquire: function (name) {
    var p = this._pools[name];
    if (!p) return null;
    for (var i = 0; i < p.arr.length; i++) {
      var o = p.arr[i];
      // NPC: свободен только state='free'
      if (o.state !== undefined) {
        if (o.state === 'free') {
          o.state = 'alive';
          o.isActive = true;
          p.active.push(o);
          p.acquireCount++;
          if (p.acquireCount > p.arr.length) p.reuseCount++;
          return o;
        }
      } else {
        if (!o.isActive) {
          o.isActive = true;
          p.active.push(o);
          p.acquireCount++;
          if (p.acquireCount > p.arr.length) p.reuseCount++;
          return o;
        }
      }
    }
    return null;
  },

  release: function (name, obj) {
    var p = this._pools[name];
    if (!p || !obj) return;
    obj.isActive = false;
    if (obj.state !== undefined) obj.state = 'free';
    var idx = p.active.indexOf(obj);
    if (idx !== -1) p.active.splice(idx, 1);
  },

  getActive: function (name) {
    return this._pools[name] ? this._pools[name].active : [];
  },

  reset: function (name) {
    var p = this._pools[name];
    if (!p) return;
    for (var i = 0; i < p.arr.length; i++) {
      p.arr[i].isActive = false;
      if (p.arr[i].state !== undefined) p.arr[i].state = 'free';
    }
    p.active = [];
    p.acquireCount = 0;
    p.reuseCount = 0;
  },

  stats: function () {
    var out = {};
    for (var k in this._pools) {
      var p = this._pools[k];
      out[k] = { size: p.arr.length, active: p.active.length, acquires: p.acquireCount, reuses: p.reuseCount };
    }
    return out;
  }
};