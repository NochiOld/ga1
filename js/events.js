/* ============================================================
   EVENTS.JS — реестр ивентов (массив actives — несколько сразу).
   Участники — из enemyMods.pool (ENEMY_MODS_XML).
   ============================================================ */
var Events = {
  registry: {},
  actives: [],         // 🆕 массив активных ивентов
  _routeMap: {},     // 🆕 { "x,y" (округл. до 100) : count }
  _routeTimer: 0,
  cooldown: 0,
  cooldownMin: 20,
  cooldownMax: 40,

  init: function () {
    this.actives = [];
    this.cooldown = 10;
    this._registerDefaults();
  },

  _pickFromPool: function (modId, fallback) {
    var mod = CONFIG.enemyMods ? CONFIG.enemyMods[modId] : null;
    if (mod && mod.pool && mod.pool.length) {
      var valid = mod.pool.filter(function (t) { return CONFIG.enemies[t]; });
      if (valid.length) return Utils.pick(valid);
    }
    return fallback || 'slime';
  },

  _registerDefaults: function () {
    // ---- «Пролёт» ----
    this.registry['wave'] = {
      duration: 15, chance: 0.05, spawnMul: 2,
      cooldownMin: 20, cooldownMax: 40,
      sound: 'assets/sound/event_wave.ogg',
      onStart: function (ev, player) { UI.toast(Lang.t('toast_wave_start')); },
      onTick: function (ev, dt, player) {
        if (ev.data.spawned >= 50) return;
        ev.data.spawnTimer = (ev.data.spawnTimer || 0) - dt;
        if (ev.data.spawnTimer > 0) return;
        ev.data.spawnTimer = 0.3;
        var type = Utils.pick(['slime', 'bat', 'zombie']);
        var ang = Math.random() * Math.PI * 2;
        var dist = 800 + Math.random() * 100;
        var sx = player.x + Math.cos(ang) * dist;
        var sy = player.y + Math.sin(ang) * dist;
        var r = player.radius + 100;
        var dx = sx - player.x, dy = sy - player.y;
        var d = Math.hypot(dx, dy) || 1;
        var px = -dy / d, py = dx / d;
        var tx = player.x + px * r, ty = player.y + py * r;
        var angle = Math.atan2(ty - sy, tx - sx);
        var slot = NpcManager.spawnAt(type, sx, sy, {
          ai: 'flyby_wave',
          wave: { angle: angle, speed: (CONFIG.enemies[type] ? CONFIG.enemies[type].speed : 100) * 2 }
        });
        if (slot) ev.data.spawned++;
      },
      onEnd: function (ev, player) { UI.toast(Lang.t('toast_wave_end')); }
    };

    // ---- «Кордон» (зона + зонники) ----
    this.registry['cordone'] = {
      duration: 30, chance: 0.15, spawnMul: 1,
      cooldownMin: 30, cooldownMax: 60,
      sound: 'assets/sound/event_cordone.ogg',
      maxDist: 1200,
      onStart: function (ev, player) {
        ev.data.cx = player.x; ev.data.cy = player.y; ev.data.r = 300;
        ev.data.spawned = 0;
        MagicSystem.spawn('zone', {
          x: ev.data.cx, y: ev.data.cy, radius: ev.data.r,
          ttl: 30, tickInterval: 1.0, color: '#7a5cff',
          damage: 0, sourceKey: 'cordone', effectData: null
        });
        UI.toast(Lang.t('toast_cordone_start'));
      },
      onTick: function (ev, dt, player) {
        ev.data.spawnTimer = (ev.data.spawnTimer || 0) - dt;
        if (ev.data.spawnTimer > 0) return;
        ev.data.spawnTimer = 2.0;
        if (ev.data.spawned >= 8) return;
        var ang = Math.random() * Math.PI * 2;
        var rad = ev.data.r + 40;
        var sx = ev.data.cx + Math.cos(ang) * rad;
        var sy = ev.data.cy + Math.sin(ang) * rad;
        var type = this._pickFromPool('zone', 'zombie');
        var slot = NpcManager.spawnAt(type, sx, sy, { mod: 'zone', ai: 'chase' });
        if (slot) ev.data.spawned++;
      },
      onEnd: function (ev, player) { UI.toast(Lang.t('toast_cordone_end')); }
    };

    // ---- «Прикрытие» (дальники + рой) ----
    this.registry['cover'] = {
      duration: 25, chance: 0.15, spawnMul: 1,
      cooldownMin: 30, cooldownMax: 60,
      sound: 'assets/sound/event_cover.ogg',
      maxDist: 1200,
      onStart: function (ev, player) {
        ev.data.cx = player.x; ev.data.cy = player.y; ev.data.r = 300;
        ev.data.spawned = 0; ev.data.spawnedR = 0;
        UI.toast(Lang.t('toast_cover_start'));
      },
      onTick: function (ev, dt, player) {
        ev.data.spawnTimer = (ev.data.spawnTimer || 0) - dt;
        if (ev.data.spawnTimer > 0) return;
        ev.data.spawnTimer = 2.5;
        if (ev.data.spawnedR < 3) {
          var ang = Math.random() * Math.PI * 2;
          var rad = ev.data.r + 40;
          var sx = ev.data.cx + Math.cos(ang) * rad;
          var sy = ev.data.cy + Math.sin(ang) * rad;
          var typeR = this._pickFromPool('ranged', 'bat');
          var slot = NpcManager.spawnAt(typeR, sx, sy, { mod: 'ranged', ai: 'chase' });
          if (slot) ev.data.spawnedR++;
        }
        if (ev.data.spawned < 6) {
          var ang2 = Math.random() * Math.PI * 2;
          var rad2 = 100 + Math.random() * 150;
          var sx2 = ev.data.cx + Math.cos(ang2) * rad2;
          var sy2 = ev.data.cy + Math.sin(ang2) * rad2;
          var slot2 = NpcManager.spawnAt('slime', sx2, sy2, { ai: 'chase' });
          if (slot2) ev.data.spawned++;
        }
      },
      onEnd: function (ev, player) { UI.toast(Lang.t('toast_cover_end')); }
    };

    // ---- «Взрывники» (explosive) ----
    this.registry['explosive'] = {
      duration: 20, chance: 0.12, spawnMul: 1,
      cooldownMin: 30, cooldownMax: 60,
      sound: 'assets/sound/event_explosive.ogg',
      maxDist: 1200,
      onStart: function (ev, player) {
        ev.data.cx = player.x; ev.data.cy = player.y; ev.data.r = 300;
        ev.data.spawned = 0;
        UI.toast(Lang.t('toast_explosive_start'));
      },
      onTick: function (ev, dt, player) {
        ev.data.spawnTimer = (ev.data.spawnTimer || 0) - dt;
        if (ev.data.spawnTimer > 0) return;
        ev.data.spawnTimer = 2.0;
        if (ev.data.spawned >= 6) return;
        var ang = Math.random() * Math.PI * 2;
        var rad = 100 + Math.random() * 150;
        var sx = ev.data.cx + Math.cos(ang) * rad;
        var sy = ev.data.cy + Math.sin(ang) * rad;
        var type = this._pickFromPool('explosive', 'slime');
        var slot = NpcManager.spawnAt(type, sx, sy, { mod: 'explosive', ai: 'chase' });
        if (slot) ev.data.spawned++;
      },
      onEnd: function (ev, player) { UI.toast(Lang.t('toast_explosive_end')); }
    };

    // ---- «Лекари» (healer) ----
    this.registry['healer'] = {
      duration: 20, chance: 0.10, spawnMul: 1,
      cooldownMin: 30, cooldownMax: 60,
      sound: 'assets/sound/event_healer.ogg',
      maxDist: 1200,
      onStart: function (ev, player) {
        ev.data.cx = player.x; ev.data.cy = player.y; ev.data.r = 300;
        ev.data.spawned = 0;
        UI.toast(Lang.t('toast_healer_start'));
      },
      onTick: function (ev, dt, player) {
        ev.data.spawnTimer = (ev.data.spawnTimer || 0) - dt;
        if (ev.data.spawnTimer > 0) return;
        ev.data.spawnTimer = 3.0;
        if (ev.data.spawned >= 3) return;
        var ang = Math.random() * Math.PI * 2;
        var rad = 100 + Math.random() * 150;
        var sx = ev.data.cx + Math.cos(ang) * rad;
        var sy = ev.data.cy + Math.sin(ang) * rad;
        var type = this._pickFromPool('healer', 'ghost');
        var slot = NpcManager.spawnAt(type, sx, sy, { mod: 'healer', ai: 'chase' });
        if (slot) ev.data.spawned++;
      },
      onEnd: function (ev, player) { UI.toast(Lang.t('toast_healer_end')); }
    };

    // ---- «Спорники» (spor) ----
    this.registry['spor'] = {
      duration: 20, chance: 0.10, spawnMul: 1,
      cooldownMin: 30, cooldownMax: 60,
      sound: 'assets/sound/event_spor.ogg',
      maxDist: 1200,
      onStart: function (ev, player) {
        ev.data.cx = player.x; ev.data.cy = player.y; ev.data.r = 300;
        ev.data.spawned = 0;
        UI.toast(Lang.t('toast_spor_start'));
      },
      onTick: function (ev, dt, player) {
        ev.data.spawnTimer = (ev.data.spawnTimer || 0) - dt;
        if (ev.data.spawnTimer > 0) return;
        ev.data.spawnTimer = 2.0;
        if (ev.data.spawned >= 6) return;
        var ang = Math.random() * Math.PI * 2;
        var rad = 100 + Math.random() * 150;
        var sx = ev.data.cx + Math.cos(ang) * rad;
        var sy = ev.data.cy + Math.sin(ang) * rad;
        var type = this._pickFromPool('spor', 'zombie');
        var slot = NpcManager.spawnAt(type, sx, sy, { mod: 'spor', ai: 'chase' });
        if (slot) ev.data.spawned++;
      },
      onEnd: function (ev, player) { UI.toast(Lang.t('toast_spor_end')); }
    };

    // ---- «Дезертиры» (flee) ----
    this.registry['flee'] = {
      duration: 20, chance: 0.10, spawnMul: 1,
      cooldownMin: 30, cooldownMax: 60,
      sound: 'assets/sound/event_flee.ogg',
      maxDist: 1200,
      onStart: function (ev, player) {
        ev.data.cx = player.x; ev.data.cy = player.y; ev.data.r = 300;
        ev.data.spawned = 0;
        UI.toast(Lang.t('toast_flee_start'));
      },
      onTick: function (ev, dt, player) {
        ev.data.spawnTimer = (ev.data.spawnTimer || 0) - dt;
        if (ev.data.spawnTimer > 0) return;
        ev.data.spawnTimer = 2.5;
        if (ev.data.spawned >= 6) return;
        var ang = Math.random() * Math.PI * 2;
        var rad = 100 + Math.random() * 150;
        var sx = ev.data.cx + Math.cos(ang) * rad;
        var sy = ev.data.cy + Math.sin(ang) * rad;
        var type = this._pickFromPool('flee', 'demon');
        var slot = NpcManager.spawnAt(type, sx, sy, { mod: 'flee', ai: 'chase' });
        if (slot) ev.data.spawned++;
      },
      onEnd: function (ev, player) { UI.toast(Lang.t('toast_flee_end')); }
    };

    // ---- «Плакальщица» (idle) ----
    this.registry['idle'] = {
      duration: 15, chance: 0.08, spawnMul: 1,
      cooldownMin: 40, cooldownMax: 80,
      sound: 'assets/sound/event_idle.ogg',
      maxDist: 1200,
      onStart: function (ev, player) {
        ev.data.cx = player.x; ev.data.cy = player.y; ev.data.r = 300;
        ev.data.spawned = 0;
        UI.toast(Lang.t('toast_idle_start'));
      },
      onTick: function (ev, dt, player) {
        ev.data.spawnTimer = (ev.data.spawnTimer || 0) - dt;
        if (ev.data.spawnTimer > 0) return;
        ev.data.spawnTimer = 5.0;
        if (ev.data.spawned >= 1) return;
        var ang = Math.random() * Math.PI * 2;
        var rad = 150 + Math.random() * 100;
        var sx = ev.data.cx + Math.cos(ang) * rad;
        var sy = ev.data.cy + Math.sin(ang) * rad;
        var type = this._pickFromPool('idle', 'elite2');
        var slot = NpcManager.spawnAt(type, sx, sy, { mod: 'idle', ai: 'idle' });
        if (slot) ev.data.spawned++;
      },
      onEnd: function (ev, player) {
        // 🆕 плакальщица убегает (×2 от игрока) — исчезает при большом радиусе
        var act = NpcManager.getActive();
        for (var i = 0; i < act.length; i++) {
          var m = act[i];
          if (!m.alive) continue;   // 🆕 пропуск мёртвых
          if (!m.modFlags || m.modFlags.indexOf('idle') === -1) continue;
          m.ai = 'flee_far';
        }
        UI.toast(Lang.t('toast_idle_end'));
      }
    };
    // ---- «Броненосцы» (armored) ----
    this.registry['armored'] = {
      duration: 20, chance: 0.12, spawnMul: 1,
      cooldownMin: 30, cooldownMax: 60,
      sound: 'assets/sound/event_armored.ogg',
      maxDist: 1200,
      onStart: function (ev, player) {
        ev.data.cx = player.x; ev.data.cy = player.y; ev.data.r = 300;
        ev.data.spawned = 0;
        UI.toast(Lang.t('toast_armored_start'));
      },
      onTick: function (ev, dt, player) {
        ev.data.spawnTimer = (ev.data.spawnTimer || 0) - dt;
        if (ev.data.spawnTimer > 0) return;
        ev.data.spawnTimer = 2.5;
        if (ev.data.spawned >= 5) return;
        var ang = Math.random() * Math.PI * 2;
        var rad = 100 + Math.random() * 150;
        var sx = ev.data.cx + Math.cos(ang) * rad;
        var sy = ev.data.cy + Math.sin(ang) * rad;
        var type = this._pickFromPool('armored', 'zombie');
        var slot = NpcManager.spawnAt(type, sx, sy, { mod: 'armored', ai: 'chase' });
        if (slot) ev.data.spawned++;
      },
      onEnd: function (ev, player) { UI.toast(Lang.t('toast_armored_end')); }
    };

    // ---- «Быстрые» (fast) ----
    this.registry['fast'] = {
      duration: 20, chance: 0.12, spawnMul: 1,
      cooldownMin: 30, cooldownMax: 60,
      sound: 'assets/sound/event_fast.ogg',
      maxDist: 1200,
      onStart: function (ev, player) {
        ev.data.cx = player.x; ev.data.cy = player.y; ev.data.r = 300;
        ev.data.spawned = 0;
        UI.toast(Lang.t('toast_fast_start'));
      },
      onTick: function (ev, dt, player) {
        ev.data.spawnTimer = (ev.data.spawnTimer || 0) - dt;
        if (ev.data.spawnTimer > 0) return;
        ev.data.spawnTimer = 1.5;
        if (ev.data.spawned >= 8) return;
        var ang = Math.random() * Math.PI * 2;
        var rad = 100 + Math.random() * 150;
        var sx = ev.data.cx + Math.cos(ang) * rad;
        var sy = ev.data.cy + Math.sin(ang) * rad;
        var type = this._pickFromPool('fast', 'bat');
        var slot = NpcManager.spawnAt(type, sx, sy, { mod: 'fast', ai: 'chase' });
        if (slot) ev.data.spawned++;
      },
      onEnd: function (ev, player) { UI.toast(Lang.t('toast_fast_end')); }
    };

    // ---- «Призыватели» (summoner) ----
    this.registry['summoner'] = {
      duration: 20, chance: 0.10, spawnMul: 1,
      cooldownMin: 40, cooldownMax: 80,
      sound: 'assets/sound/event_summoner.ogg',
      maxDist: 1200,
      onStart: function (ev, player) {
        ev.data.cx = player.x; ev.data.cy = player.y; ev.data.r = 300;
        ev.data.spawned = 0;
        UI.toast(Lang.t('toast_summoner_start'));
      },
      onTick: function (ev, dt, player) {
        ev.data.spawnTimer = (ev.data.spawnTimer || 0) - dt;
        if (ev.data.spawnTimer > 0) return;
        ev.data.spawnTimer = 5.0;
        if (ev.data.spawned >= 2) return;
        var ang = Math.random() * Math.PI * 2;
        var rad = 150 + Math.random() * 100;
        var sx = ev.data.cx + Math.cos(ang) * rad;
        var sy = ev.data.cy + Math.sin(ang) * rad;
        var type = this._pickFromPool('summoner', 'elite1');
        var slot = NpcManager.spawnAt(type, sx, sy, { mod: 'summoner', ai: 'chase' });
        if (slot) ev.data.spawned++;
      },
      onEnd: function (ev, player) { UI.toast(Lang.t('toast_summoner_end')); }
    };
    // ---- «Саранча» (swarm) — плотность → ускорение ----
    this.registry['swarm'] = {
      duration: 20, chance: 0.12, spawnMul: 1,
      cooldownMin: 30, cooldownMax: 60,
      sound: 'assets/sound/event_swarm.ogg',
      maxDist: 1200,
      onStart: function (ev, player) {
        ev.data.cx = player.x; ev.data.cy = player.y; ev.data.r = 300;
        ev.data.spawned = 0;
        UI.toast(Lang.t('toast_swarm_start'));
      },
      onTick: function (ev, dt, player) {
        ev.data.spawnTimer = (ev.data.spawnTimer || 0) - dt;
        if (ev.data.spawnTimer > 0) return;
        ev.data.spawnTimer = 1.0;
        if (ev.data.spawned >= 12) return;
        var ang = Math.random() * Math.PI * 2;
        var rad = 100 + Math.random() * 150;
        var sx = ev.data.cx + Math.cos(ang) * rad;
        var sy = ev.data.cy + Math.sin(ang) * rad;
        // спавним обычных мобов — swarm-логика срабатывает по плотности
        var slot = NpcManager.spawnAt('slime', sx, sy, { ai: 'chase' });
        if (slot) {
          slot._swarmEvent = true;   // флаг — этот моб из ивента
          ev.data.spawned++;
        }
      },
      onEnd: function (ev, player) { UI.toast(Lang.t('toast_swarm_end')); }
    };
    // ---- «Меченый» (marker — VUL на игрока) ----
    this.registry['marker'] = {
      duration: 20, chance: 0.10, spawnMul: 1,
      cooldownMin: 30, cooldownMax: 60,
      sound: 'assets/sound/event_marker.ogg',
      maxDist: 1200,
      onStart: function (ev, player) {
        ev.data.cx = player.x; ev.data.cy = player.y; ev.data.r = 300;
        ev.data.spawned = 0;
        UI.toast(Lang.t('toast_marker_start'));
      },
      onTick: function (ev, dt, player) {
        ev.data.spawnTimer = (ev.data.spawnTimer || 0) - dt;
        if (ev.data.spawnTimer > 0) return;
        ev.data.spawnTimer = 1.5;
        if (ev.data.spawned >= 8) return;
        var ang = Math.random() * Math.PI * 2;
        var rad = 100 + Math.random() * 150;
        var sx = ev.data.cx + Math.cos(ang) * rad;
        var sy = ev.data.cy + Math.sin(ang) * rad;
        var type = this._pickFromPool('marker', 'bat');
        var slot = NpcManager.spawnAt(type, sx, sy, { mod: 'marker', ai: 'chase' });
        if (slot) ev.data.spawned++;
      },
      onEnd: function (ev, player) { UI.toast(Lang.t('toast_marker_end')); }
    };
    // ---- «Невидимая зона» (зона без визуала + частицы) ----
    this.registry['invisible_zone'] = {
      duration: 25, chance: 0.08, spawnMul: 1,
      cooldownMin: 40, cooldownMax: 80,
      sound: 'assets/sound/event_invisible.ogg',
      maxDist: 1200,
      onStart: function (ev, player) {
        ev.data.cx = player.x;
        ev.data.cy = player.y;
        ev.data.zones = [];   // 🆕 массив зон
        // 🆕 сгенерировать 3–5 зон на расстоянии 200–700 друг от друга
        var count = 3 + Math.floor(Math.random() * 3);   // 3..5
        var placed = [];
        var guard = 0;
        while (placed.length < count && guard++ < 50) {
          // 🆕 от начальной точки не дальше 3000
          var ang = Math.random() * Math.PI * 2;
          var dist = 200 + Math.random() * 2800;   // 200..3000
          var zx = player.x + Math.cos(ang) * dist;
          var zy = player.y + Math.sin(ang) * dist;
          // 🆕 не ближе 200 к уже размещённым
          var ok = true;
          for (var i = 0; i < placed.length; i++) {
            var d = Utils.dist(zx, zy, placed[i].x, placed[i].y);
            if (d < 200) { ok = false; break; }
          }
          if (!ok) continue;
          var zr = 150;   // радиус зоны
          placed.push({ x: zx, y: zy, r: zr, slow: Utils.rand(10, 30) });
          ev.data.zones.push(placed[placed.length - 1]);
        }
        UI.toast(Lang.t('toast_invisible_start'));
      },
      onTick: function (ev, dt, player) {
        ev.data.spawnTimer = (ev.data.spawnTimer || 0) - dt;
        if (ev.data.spawnTimer > 0) return;
        ev.data.spawnTimer = 1.0;
        // 🆕 частицы (визуал) у каждой зоны
        if (typeof MagicSystem !== 'undefined') {
          for (var zi = 0; zi < ev.data.zones.length; zi++) {
            var z = ev.data.zones[zi];
            MagicSystem.spawn('aura_damage', {
              x: z.x + (Math.random() - 0.5) * z.r * 2,
              y: z.y + (Math.random() - 0.5) * z.r * 2,
              radius: 10, ttl: 0.6, color: 'rgba(160,160,255,0.6)', sourceKey: 'invisible_zone'
            });
          }
        }
        // 🆕 урон + замедление — если игрок в любой зоне
        var p = GameLogic.player;
        if (!p) return;
        for (var zi2 = 0; zi2 < ev.data.zones.length; zi2++) {
          var z2 = ev.data.zones[zi2];
          if (Utils.dist(p.x, p.y, z2.x, z2.y) <= z2.r) {
            var dmg = 5 + p.maxHp * 0.02;
            p.hurt(dmg);
            p.slowFactor = 1 - (z2.slow / 100);
            p.slowTimer = 1.0;
          }
        }
      },
      onEnd: function (ev, player) { UI.toast(Lang.t('toast_invisible_end')); }
    };
    // ---- «Адаптивная элита» (спавн по статистике маршрутов) ----
    this.registry['adaptive_elite'] = {
      duration: 20, chance: 0.08, spawnMul: 1,
      cooldownMin: 60, cooldownMax: 120,
      sound: 'assets/sound/event_adaptive.ogg',
      maxDist: 1200,
      onStart: function (ev, player) {
        ev.data.spawned = 0;
        // 🆕 топ-точка маршрута
        var bestKey = null, bestCount = 0;
        for (var k in this._routeMap) {
          if (this._routeMap[k] > bestCount) { bestCount = this._routeMap[k]; bestKey = k; }
        }
        if (bestKey) {
          var parts = bestKey.split(',');
          ev.data.cx = parseFloat(parts[0]);
          ev.data.cy = parseFloat(parts[1]);
        } else {
          ev.data.cx = player.x; ev.data.cy = player.y;
        }
        ev.data.r = 250;
        UI.toast(Lang.t('toast_adaptive_start'));
      },
      onTick: function (ev, dt, player) {
        ev.data.spawnTimer = (ev.data.spawnTimer || 0) - dt;
        if (ev.data.spawnTimer > 0) return;
        ev.data.spawnTimer = 3.0;
        if (ev.data.spawned >= 3) return;
        var ang = Math.random() * Math.PI * 2;
        var rad = ev.data.r + 40;
        var sx = ev.data.cx + Math.cos(ang) * rad;
        var sy = ev.data.cy + Math.sin(ang) * rad;
        var slot = NpcManager.spawnAt('elite1', sx, sy, { ai: 'chase' });
        if (slot) ev.data.spawned++;
      },
      onEnd: function (ev, player) { UI.toast(Lang.t('toast_adaptive_end')); }
    };
    // ---- «Карусель» (рой в кольце вокруг лидера) ----
    this.registry['carousel'] = {
      duration: 25, chance: 0.08, spawnMul: 1,
      cooldownMin: 60, cooldownMax: 120,
      sound: 'assets/sound/event_carousel.ogg',
      maxDist: 1200,
      onStart: function (ev, player) {
        ev.data.cx = player.x; ev.data.cy = player.y;
        ev.data.r = Utils.rand(200, 400);   // 🆕 радиус блуждания 200–400
        ev.data.rBase = ev.data.r;
        ev.data.angle = 0;
        ev.data.spawned = 0;
        ev.data.maxSpawn = Math.floor(Utils.rand(12, 20));   // 🆕 12–20
        ev.data.members = [];
        var leader = NpcManager.spawnAt('elite1', ev.data.cx, ev.data.cy, { mod: 'carousel_leader', ai: 'chase' });
        ev.data.leader = leader;
        UI.toast(Lang.t('toast_carousel_start'));
      },
      onTick: function (ev, dt, player) {
        ev.data.angle = (ev.data.angle || 0) + dt * 1.5;
        // 🆕 блуждание радиуса 200–400 (синус)
        ev.data.r = ev.data.rBase + Math.sin(ev.data.angle) * 100;
        if (ev.data.r < 200) ev.data.r = 200;
        if (ev.data.r > 400) ev.data.r = 400;
        // 🆕 спавн мобов в кольце (до 12)
        ev.data.spawnTimer = (ev.data.spawnTimer || 0) - dt;
        if (ev.data.spawnTimer <= 0 && ev.data.spawned < ev.data.maxSpawn) {
          ev.data.spawnTimer = 1.0;
          var a = ev.data.angle + ev.data.spawned * (Math.PI * 2 / ev.data.maxSpawn);
          var sx = ev.data.cx + Math.cos(a) * ev.data.r;
          var sy = ev.data.cy + Math.sin(a) * ev.data.r;
          var slot = NpcManager.spawnAt('slime', sx, sy, { ai: 'carousel' });
          if (slot) {
            slot._carouselLeader = ev.data.leader;
            slot._carouselNext = ev.data.members[ev.data.members.length - 1] || ev.data.leader;
            ev.data.members.push(slot);
            ev.data.spawned++;
          }
        }
        // 🆕 двигаем мобов по кругу (позиция — угол от лидера)
        for (var i = 0; i < ev.data.members.length; i++) {
          var m = ev.data.members[i];
          if (!m || !m.alive) continue;
          var angM = ev.data.angle + i * (Math.PI * 2 / Math.max(1, ev.data.members.length));
          m.x = ev.data.cx + Math.cos(angM) * ev.data.r;
          m.y = ev.data.cy + Math.sin(angM) * ev.data.r;
        }
      },
      onEnd: function (ev, player) {
        // 🆕 логика движения кольца прекращается — мобы остаются (chase) / или — dying
        if (ev.data.members) {
          for (var i = 0; i < ev.data.members.length; i++) {
            var m = ev.data.members[i];
            if (m && m.alive) {
              m.ai = 'chase';   // обычное преследование (не dying — живут)
            }
          }
        }
        UI.toast(Lang.t('toast_carousel_end'));
      }
    };
  },

  playCry: function (npc) {
    if (!npc) return;
    var now = performance.now();
    if (npc._cryCd && now - npc._cryCd < 5000) return;
    npc._cryCd = now;

    if (typeof AudioManager !== 'undefined') {
      AudioManager.play('assets/sound/event_idle.ogg');
    }

    var p = GameLogic.player;
    if (!p) return;
    var ang = Math.atan2(p.y - npc.y, p.x - npc.x);
    var halfAngle = 15 * Math.PI / 180;

    if (typeof MagicSystem !== 'undefined') {
      MagicSystem.spawn('cry_wave', {
        x: npc.x, y: npc.y,
        angle: ang, coneAngle: halfAngle * 2,
        radius: 50, maxRadius: 600,
        ttl: 1.0, maxTimer: 1.0,
        color: '#ff66cc', sourceKey: 'idle',
        owner: npc
      });
    }
  },

  // ---- общий update (массив actives) ----
  update: function (dt) {
    // 🆕 счётчик маршрутов (раз в сек)
    if (GameLogic.player) {
      this._routeTimer -= dt;
      if (this._routeTimer <= 0) {
        this._routeTimer = 1.0;
        var rx = Math.round(GameLogic.player.x / 100) * 100;
        var ry = Math.round(GameLogic.player.y / 100) * 100;
        var rKey = rx + ',' + ry;
        this._routeMap[rKey] = (this._routeMap[rKey] || 0) + 1;
      }
    }
    if (typeof BossFight !== 'undefined' && BossFight.active) return;

    // обход активных
    for (var i = this.actives.length - 1; i >= 0; i--) {
      var ev = this.actives[i];
      var def = this.registry[ev.id];
      if (!def) { this.actives.splice(i, 1); continue; }

      if (ev.preTimer > 0) {
        ev.preTimer -= dt;
        if (ev.preTimer <= 0) {
          ev.preTimer = 0;
          if (def.sound && typeof AudioManager !== 'undefined') AudioManager.play(def.sound);
          if (def.onStart) def.onStart(ev, GameLogic.player);
        }
        continue;
      }

      // выход по дистанции
      if (def.maxDist && ev.data.cx !== undefined) {
        var pDist = Utils.dist(ev.data.cx, ev.data.cy, GameLogic.player.x, GameLogic.player.y);
        if (pDist > def.maxDist) {
          if (def.onEnd) def.onEnd(ev, GameLogic.player);
          this.actives.splice(i, 1);
          this.cooldown = Utils.rand(def.cooldownMin || this.cooldownMin, def.cooldownMax || this.cooldownMax);
          UI.toast(Lang.t('toast_event_left'));
          continue;
        }
      }

      ev.timer -= dt;
      if (ev.timer > 0 && def.onTick) def.onTick.call(Events, ev, dt, GameLogic.player);
      if (ev.timer <= 0) {
        if (def.onEnd) def.onEnd(ev, GameLogic.player);
        this.actives.splice(i, 1);
        this.cooldown = Utils.rand(def.cooldownMin || this.cooldownMin, def.cooldownMax || this.cooldownMax);
      }
    }

    // выбор нового (если cooldown <= 0 и actives < 2)
    if (this.cooldown > 0) {
      this.cooldown -= dt;
      if (this.cooldown > 0) return;
    }
    if (this.actives.length >= 2) return;   // не более 2 одновременно

    var ids = Object.keys(this.registry);
    var total = 0;
    for (var k = 0; k < ids.length; k++) total += (this.registry[ids[k]].chance || 0.05);
    var roll = Math.random() * total;
    var acc = 0, picked = null;
    for (var j = 0; j < ids.length; j++) {
      acc += (this.registry[ids[j]].chance || 0.05);
      if (roll <= acc) { picked = ids[j]; break; }
    }
    if (!picked) picked = ids[0];
    var d = this.registry[picked];
    this.actives.push({
      id: picked,
      timer: (d.duration || 15) + (d.startDelay !== undefined ? d.startDelay : 3),
      preTimer: (d.startDelay !== undefined ? d.startDelay : 3),
      data: {}
    });
    this.cooldown = Utils.rand(d.cooldownMin || this.cooldownMin, d.cooldownMax || this.cooldownMax);
    // 🆕 ложный звук (звук без спавна) — раз в 15–30 сек
    this._fakeSoundTimer = (this._fakeSoundTimer || Utils.rand(15, 30)) - dt;
    if (this._fakeSoundTimer <= 0) {
      this._fakeSoundTimer = Utils.rand(15, 30);
      if (typeof AudioManager !== 'undefined') {
        var fakeSnd = Utils.pick(['assets/sound/event_wave.ogg', 'assets/sound/event_fast.ogg', 'assets/sound/event_marker.ogg']);
        AudioManager.play(fakeSnd);
      }
    }
  },

  // 🆕 принудительный запуск ивента по id (для дебага / тестов)
  start: function (id) {
    var def = this.registry[id];
    if (!def) { console.warn('[Events] unknown id:', id); return false; }
    var d = def;
    if (d.sound && typeof AudioManager !== 'undefined') AudioManager.play(d.sound);
    this.actives.push({
      id: id,
      timer: (d.duration || 15) + (d.startDelay !== undefined ? d.startDelay : 3),
      preTimer: (d.startDelay !== undefined ? d.startDelay : 3),
      data: {}
    });
    return true;
  },

  getSpawnMul: function () {
    var mul = 1;
    for (var i = 0; i < this.actives.length; i++) {
      var d = this.registry[this.actives[i].id];
      if (d && d.spawnMul) mul *= d.spawnMul;
    }
    return mul;
  },

  spawnWaveMob: function (player) {
    for (var i = 0; i < this.actives.length; i++) {
      if (this.actives[i].id === 'wave') {
        this.registry['wave'].onTick.call(Events, this.actives[i], 0, player);
      }
    }
  }
};