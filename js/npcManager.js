/* ============================================================
   NPCMANAGER.JS — пул NPC + коллизии.
   🐛 отталкивание при касании внешних радиусов (dist < r1+r2).
   🐛 расталкивание при наложении.
   ============================================================ */
var NpcManager = {
  pool: [], spawnTimer: 0, spawnMul: 1, allowed: ['slime'],
  eliteTimer: 20, bossSpawned: false, rate: 1.0,
  collisionsEnabled: true, bossMode: false,
  lastMoveDir: { x: 0, y: 0 }, moveDirTimer: 0,

  get activeCount() {
    return Pool.getActive('npc').length;
  },

  init: function () {
    if (!Pool._pools.npc) {
      Pool.register('npc', CONFIG.spawn.hardCap, function () { return new NPC(); });
    } else {
      Pool.reset('npc');
    }
    var p = Pool._pools.npc;
    for (var i = 0; i < p.arr.length; i++) {
      p.arr[i].state = 'free';
      p.arr[i].isActive = false;
      p.arr[i].x = 0;
      p.arr[i].y = 0;
    }
    this.spawnTimer = 0;
    this.eliteTimer = CONFIG.spawn.rating.eliteEvery;
    this.bossSpawned = false;
    this.rate = 1.0;
    this.allowed = ['slime'];
    this.spawnMul = 1;
    this.collisionsEnabled = true;
    this.bossMode = false;
    this.lastMoveDir = { x: 0, y: 0 };
    this.moveDirTimer = 999;
    this._spawnAngleIndex = 0;
  },

  _scale: function (lv) {
    var s = CONFIG.mobScale;
    var hp = 1 + lv * s.linear + lv * lv * s.quadratic;
    if (typeof DebugPanel == 'undefined' && DebugPanel.get) hp *= DebugPanel.get('mobHpMul') / 100;

    // 🆕 множитель по номеру забега
    var runN = GameLogic.currentRun || 1;
    var rs = CONFIG.runScale;
    var runHpMul = 1 + Math.pow(runN - 1, rs.hpPow) * rs.hpBase;
    var runDmgMul = 1 + (runN - 1) * rs.dmgBase;
    var runSpdMul = 1 + (runN - 1) * rs.spdBase;   // = 1 (не трогаем)

    hp *= runHpMul;
    return {
      hp: hp,
      dmg: (1 + lv * s.damage) * runDmgMul,
      spd: (1 + lv * s.speed) * runSpdMul
    };
  },

  setLevel: function (lv) {
    if (!isFinite(lv)) lv = 0;
    var r = CONFIG.spawn.rating;
    this.rate = Math.min(r.maxRate, r.baseRate + lv * r.growthPerMin);
    this.spawnMul = this.rate;

    // 🆕 пул мобов из текущего забега
    var runCfg = CONFIG.runs[(GameLogic.currentRun || 1) - 1];
    var mobPool = (runCfg && runCfg.mobs) ? runCfg.mobs : ['slime'];
    this.allowed = [];
    for (var mi = 0; mi < mobPool.length; mi++) {
      var mk = mobPool[mi];
      var e = CONFIG.enemies[mk];
      if (!e || e.boss || e.elite) continue;
      this.allowed.push(mk);
    }
    if (this.allowed.length === 0) this.allowed = ['slime'];
  },

  updateMoveDir: function (mv, dt) {
    if (mv && (mv.x !== 0 || mv.y !== 0)) {
      this.lastMoveDir.x = mv.x;
      this.lastMoveDir.y = mv.y;
      this.moveDirTimer = 0;
    } else {
      this.moveDirTimer += dt || 0;
      if (this.moveDirTimer >= 2.0) {
        this.lastMoveDir.x = 0;
        this.lastMoveDir.y = 0;
      }
    }
  },

  _mobScaleCache: null,
  _mobScaleCacheKey: '',

  // 🆕 пересчёт масштаба мобов от площади экрана (260 = 50%)
  _ensureMobScale: function () {
    var w = CONFIG.view.width;
    var h = CONFIG.view.height;
    var key = w + 'x' + h;
    if (this._mobScaleCache && this._mobScaleCacheKey === key) return this._mobScaleCache;

    var area = w * h;
    var targetArea = area * 0.5;
    var count = 260;
    var smallArea = targetArea / count;
    var smallRadius = Math.sqrt(smallArea / Math.PI);

    var minR = Infinity;
    for (var k in CONFIG.enemies) {
      var e = CONFIG.enemies[k];
      if (e.elite || e.boss) continue;
      if (e.radius < minR) minR = e.radius;
    }
    if (!isFinite(minR) || minR <= 0) minR = 14;

    var scaleFactor = (smallRadius / minR) / 1.4;

    var cache = {
      smallRadius: smallRadius,
      scaleFactor: scaleFactor,
      minR: minR
    };
    this._mobScaleCache = cache;
    this._mobScaleCacheKey = key;
    return cache;
  },

  // 🆕 множитель по типу (обычный 1, элита 1.5, босс 2.0)
  _mobMul: function (type) {
    var e = CONFIG.enemies[type];
    if (!e) return 1;
    if (e.boss) return 1.5;   // было 2.0
    if (e.elite) return 1.2;  // было 1.5
    return 1;
  },

  _randSpawnPos: function (player) {
    if (this.bossMode && typeof BossFight !== 'undefined' && BossFight.active && BossFight.arena) {
      var ar = BossFight.arena;
      var ang0 = Math.random() * Math.PI * 2;
      var rad0 = ar.radius * 0.85;
      return { x: ar.x + Math.cos(ang0) * rad0, y: ar.y + Math.sin(ang0) * rad0 };
    }

    // 🆕 физический видимый мир (с учётом scale * userScale)
    var s = 1;
    if (typeof Renderer !== 'undefined') {
      s = (Renderer.scale || 1) * (Renderer.userScale || 1);
    }
    var viewW = (Renderer.canvas ? Renderer.canvas.width : CONFIG.view.width) / s;
    var viewH = (Renderer.canvas ? Renderer.canvas.height : CONFIG.view.height) / s;
    var rx = (viewW / 2) * 1.05;   // 🆕 +5% за край экрана
    var ry = (viewH / 2) * 1.05;
    var minK = 0.25;               // не ближе, чем эллипс (viewW+viewH)/4?
    var maxK = 1.0;
    // 🆕 минимум — не ближе, чем эллипс (высота+ширина)/4
    var minR = (viewW + viewH) / 4;   // для minK
    var u = Math.random();
    var k = minK + (maxK - minK) * Math.sqrt(u);   // дальше — чаще

    if (this._spawnAngleIndex === undefined) this._spawnAngleIndex = 0;
    var totalPoints = 16;
    var angleStep = (Math.PI * 2) / totalPoints;
    var angle = (this._spawnAngleIndex % totalPoints) * angleStep + (Math.random() - 0.5) * (angleStep * 0.3);
    this._spawnAngleIndex++;

    var x = player.x + Math.cos(angle) * rx * k;
    var y = player.y + Math.sin(angle) * ry * k;
    // 🆕 не ближе, чем minR
    var d = Math.hypot(x - player.x, y - player.y);
    if (d < minR) {
      var a2 = Math.atan2(y - player.y, x - player.x);
      x = player.x + Math.cos(a2) * minR;
      y = player.y + Math.sin(a2) * minR;
    }
    return { x: x, y: y };
  },

  _findSlot: function () {
    return Pool.acquire('npc');
  },

  spawnAt: function (type, x, y, opts) {
    opts = opts || {};
    var slot = Pool.acquire('npc');
    if (!slot && !opts.force) return null;
    if (!slot && opts.force) {
      slot = new NPC();
      slot._slot = -1;
      var pool = Pool._pools.npc;
      if (pool) pool.active.push(slot);
    }
    var sc = this._scale(opts.difficulty !== undefined ? opts.difficulty : (LevelSystem.difficulty || 0));

    // 🆕 модификатор (enemyMods)
    var mod = (opts.mod && CONFIG.enemyMods) ? CONFIG.enemyMods[opts.mod] : null;
    var modHp = mod ? mod.hpMul : 1;
    var modDmg = mod ? mod.dmgMul : 1;
    var modSpd = mod ? mod.spdMul : 1;

    var hpMul = sc.hp * (opts.hpMul || 1) * modHp;
    var dmgMul = sc.dmg * (opts.dmgMul || 1) * modDmg;
    var spdMul = sc.spd * (opts.spdMul || 1) * modSpd;
    // 🆕 _immortal ДО spawn(), чтобы NPC.spawn увидел флаг и выставил hp=1e9
    slot._immortal = !!(mod && mod.flags && mod.flags.indexOf('idle') !== -1);
    slot.spawn(type, x, y, hpMul, dmgMul, spdMul);

    // 🆕 1) базовый масштаб моба от площади экрана + тип (обычный/элита/босс)
    var eCfg = CONFIG.enemies[type];
    if (eCfg) {
      var sc2 = this._ensureMobScale();
      var mul = this._mobMul(type);
      slot.radius = Math.max(1, eCfg.radius * sc2.scaleFactor * mul);
    }

    // 🆕 2) sizeMul — множитель размера (для крика плакальщицы и др.) поверх базового
    if (opts.sizeMul && opts.sizeMul !== 1) {
      slot._scale = (slot._scale || 1) * opts.sizeMul;
      slot.radius *= opts.sizeMul;
    }
    slot.isActive = true;
    slot._debugSpawned = opts.debug || false;
    if (opts.ai) slot.ai = opts.ai;
    if (opts.wave) {
      slot._waveAngle = opts.wave.angle;
      slot._waveSpeed = opts.wave.speed;
    }
    // 🆕 mod-поля
    slot.mod = opts.mod || null;
    slot.modFlags = mod ? mod.flags : null;
    slot.modExtra = mod ? mod.extra : '';
    slot.modEffects = mod ? mod.effects : null;
    // 🆕 drop — из конфига врага (клон может быть 'none')
    slot._drop = (CONFIG.enemies[type] && CONFIG.enemies[type].drop) || 'default';
    return slot;
  },

  spawnNormal: function (player, difficulty) {
    if (this.activeCount >= CONFIG.spawn.hardCap) return;
    if (this.allowed.length === 0) this.allowed = ['slime'];
    var type = Utils.pick(this.allowed);
    if (!CONFIG.enemies[type]) type = 'slime';
    var p = this._randSpawnPos(player);
    if (!isFinite(p.y)) return;
    var ddx = p.x - player.x, ddy = p.y - player.y;
    if (ddx * ddx + ddy * ddy < 100 * 100) return;
    this.spawnAt(type, p.x, p.y, { difficulty: difficulty });
    /*    if (typeof Events !== 'undefined' && Events.active && Events.active.id === 'wave') {
          Events.spawnWaveMob(player);
        } // дубль? — wave.onTick сам спавнит */
  },

  spawnElite: function (player, difficulty) {
    var elites = Object.keys(CONFIG.enemies).filter(function (k) { return CONFIG.enemies[k].elite; });
    if (elites.length === 0) return;
    if (this.activeCount >= CONFIG.spawn.hardCap) return;
    var type = Utils.pick(elites);
    var p = this._randSpawnPos(player);
    if (!isFinite(p.y)) return;
    this.spawnAt(type, p.x, p.y, { difficulty: (difficulty || 0) + 2 });
    UI.toast(Lang.t('toast_elite'));
  },

  spawnBosses: function (player, count) {
    count = count || 1;
    var spawned = 0;
    var pool = Pool._pools.npc;
    for (var b = 0; b < count; b++) {
      var slot = Pool.acquire('npc');
      if (!slot) {
        // 🆕 пул полон — создаём NPC вне пула (босс 100%, не зависит от hardCap)
        slot = new NPC();
        slot._slot = -1 - b;
        slot.state = 'alive';
        slot.isActive = true;
        if (pool) pool.active.push(slot);
        slot._extra = true;   // 🆕 пометка, чтобы release не ломал пул
      }
      if (!slot) break;
      var bx, by;
      if (typeof BossFight !== 'undefined' && BossFight.active && BossFight.arena) {
        var ar = BossFight.arena;
        var ang = Math.random() * Math.PI * 2;
        bx = ar.x + Math.cos(ang) * ar.radius * 0.6;
        by = ar.y + Math.sin(ang) * ar.radius * 0.6;
      } else {
        var a = Math.random() * Math.PI * 2;
        var d = 300 + Math.random() * 100;
        bx = player.x + Math.cos(a) * d;
        by = player.y + Math.sin(a) * d;
      }
      if (!isFinite(by)) continue;
      this.spawnAt('boss', bx, by, { hpMul: 3, dmgMul: 2, ai: 'chase', force: true });
      spawned++;
    }
    this.bossSpawned = true;
    if (spawned > 0) UI.toast(Lang.t('toast_boss') + ' ×' + spawned);
  },

  // 🐛 коллизии врагов: отталкивание при КАСАНИИ (dist ≤ r1+r2)
  _resolveCollisions: function (player) {
    var act = Pool.getActive('npc');
    var n = act.length;
    if (n < 2) return;

    // 🆕 пространственная сетка (96×96) — O(n) вместо O(n²)
    var cellSize = 96;
    var grid = {};

    for (var i = 0; i < n; i++) {
      var a = act[i];
      if (!a.isActive) continue;
      var cx = Math.floor(a.x / cellSize);
      var cy = Math.floor(a.y / cellSize);
      var key = cx + ',' + cy;
      if (!grid[key]) grid[key] = [];
      grid[key].push(a);
    }

    // проверка пар в ячейке и соседних
    for (var key in grid) {
      var parts = key.split(',');
      var cx = parseInt(parts[0], 10);
      var cy = parseInt(parts[1], 10);
      var list = grid[key];

      // в своей ячейке
      for (var i1 = 0; i1 < list.length; i1++) {
        for (var j1 = i1 + 1; j1 < list.length; j1++) {
          this._checkPair(list[i1], list[j1]);
        }
      }

      // с соседями (правый, нижний, правый-нижний, левый-нижний)
      var neighbors = [
        (cx + 1) + ',' + cy,
        cx + ',' + (cy + 1),
        (cx + 1) + ',' + (cy + 1),
        (cx - 1) + ',' + (cy + 1)
      ];
      for (var nb = 0; nb < neighbors.length; nb++) {
        var other = grid[neighbors[nb]];
        if (!other) continue;
        for (var i2 = 0; i2 < list.length; i2++) {
          for (var j2 = 0; j2 < other.length; j2++) {
            this._checkPair(list[i2], other[j2]);
          }
        }
      }
    }
  },

  _checkPair: function (a, b) {
    if (!b.isActive) return;
    var dx = b.x - a.x;
    var dy = b.y - a.y;
    var distSq = dx * dx + dy * dy;
    var minDist = a.radius + b.radius;
    if (distSq < minDist * minDist && distSq > 0.0001) {
      var dist = Math.sqrt(distSq);
      var overlap = minDist - dist;
      // 🆕 смягчение: малый коэффициент + порог (не дёргать при касании)
      var push = overlap * 0.35;   // было 0.75
      if (push < 0.5) push = 0.5;  // минимальный шаг
      var pushX = (dx / dist) * push;
      var pushY = (dy / dist) * push;
      a.x -= pushX * 0.5;
      a.y -= pushY * 0.5;
      b.x += pushX * 0.5;
      b.y += pushY * 0.5;
    }
  },

  update: function (dt, player, difficulty) {
    if (typeof GameLogic !== 'undefined' && GameLogic.isDead) return;
    if (!player || !isFinite(player.x) || !isFinite(player.y)) return;

    var freezeSpawn = (typeof DebugPanel !== 'undefined' && DebugPanel.isFrozenSpawn) ? DebugPanel.isFrozenSpawn() : false;
    var freezeMove = (typeof DebugPanel !== 'undefined' && DebugPanel.isFrozenMove) ? DebugPanel.isFrozenMove() : false;

    if (!freezeSpawn) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        var batch = 1;
        if (this.rate > 1.5) batch = 2;
        if (this.rate > 2.5) batch = 3;
        if (this.rate > 4.0) batch = 4;
        if (this.rate > 5.5) batch = 5;
        for (var b = 0; b < batch; b++) this.spawnNormal(player, difficulty);
        var interval = CONFIG.spawn.baseInterval / Math.max(0.1, this.spawnMul);
        if (!isFinite(interval) || interval <= 0) interval = 0.3;
        this.spawnTimer = interval;
      }
      this.eliteTimer -= dt;
      if (this.eliteTimer <= 0) {
        this.eliteTimer = CONFIG.spawn.rating.eliteEvery;
        this.spawnElite(player, difficulty);
      }
    }

    var cull = CONFIG.world.cullDist;
    var allNpcs = Pool._pools.npc.arr;

    // 🛡️ обновление: только живые
    if (!freezeMove) {
      for (var i = 0; i < allNpcs.length; i++) {
        var n = allNpcs[i];
        if (!n.alive) continue;
        if (this.bossMode && n.type !== 'boss') n.ai = 'chase';
        n.update(dt, player);
      }
      this._collisionTick = (this._collisionTick || 0) + 1;
      if (this.collisionsEnabled && this._collisionTick % 4 === 0) {
        this._resolveCollisions(player);
      }
    }

    // 🛡️ деспавн: далёкие + освобождение свободных
    for (var k = 0; k < allNpcs.length; k++) {
      var e = allNpcs[k];
      if (e.state === 'free') continue;
      if (e.state === 'dying') {
        Pool.release('npc', e);
        continue;
      }
      var d2 = Utils.dist(e.x, e.y, player.x, player.y);
      if (!isFinite(d2) || d2 > cull) {
        if (e.type === 'boss' && typeof BossFight !== 'undefined' && BossFight.onBossDespawn) BossFight.onBossDespawn(e);
        Pool.release('npc', e);
      }
    }
  },

  getActive: function () {
    return Pool.getActive('npc');
  },

  getInRange: function (x, y, radius) {
    var result = [];
    var act = this.getActive();
    var r2 = radius * radius;
    for (var i = 0; i < act.length; i++) {
      var n = act[i];
      if (!n.isActive) continue;   // 🆕 пропуск неактивных
      var dx = n.x - x, dy = n.y - y;
      if (dx * dx + dy * dy <= r2) result.push(n);
    }
    return result;
  },

  enterBossMode: function () { this.bossMode = true; },
  exitBossMode: function () { this.bossMode = false; },

  forceBoss: function (player) {
    this.bossSpawned = false;
    this.spawnBosses(player, 1);
  }
};