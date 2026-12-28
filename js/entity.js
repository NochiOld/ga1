/* ============================================================
   ENTITY.JS — Player, NPC, Pet.
   🐛 #4: NPC.damageLog — всплывающий урон
   🐛 #9: дебаффы с половинным временем
   🐛 #7: блуждание ±25°
   ============================================================ */
class Entity {
  constructor(x, y, r, c) {
    this.x = x;
    this.y = y;
    this.radius = r;
    this.color = c || '#fff';
    this.hp = 1;
    this.maxHp = 1;
    this.isActive = false;
    this.freezeTimer = 0;
    this.burnTimer = 0;
    this.slowFactor = 1;
    this.slowTimer = 0;
    this.vulnerable = 0;
    this.vulnerableTimer = 0;
    this.slowFactor = 1;
    this.slowTimer = 0;
    this.blindTimer = 0;
    this.debuffStacks = {};
    this.damageLog = [];
  }

  takeDamage(a) {
    // 🆕 бессмертные (плакальщица) не получают урон, но дебаффы — тоже нет
    if (this._immortal) return false;
    this.hp -= a;
    if (this.hp <= 0) {
      this.hp = 0;
      return true;
    }
    return false;
  }

  applyDebuff(code, value, stacking) {
    var stacks = this.debuffStacks[code] || 0;
    // 🆕 иммунитет дебафов (плакальщица / бессмертные)
    if (this._immortal || (this.modFlags && this.modFlags.indexOf('idle') !== -1)) return false;
    var maxStacks = 5;
    if (stacking === 'none') maxStacks = 1;
    else if (stacking === 'refresh') maxStacks = 1;
    else if (typeof stacking === 'string' && stacking.indexOf('stack:') === 0) {
      maxStacks = Math.min(5, parseInt(stacking.split(':')[1], 10) || 5);
    } else if (stacking !== undefined && stacking !== null) {
      var n = parseInt(stacking, 10);
      if (!isNaN(n)) maxStacks = Math.min(5, n);
    }
    if (stacks >= maxStacks) {
      if (stacking === 'refresh') { this.debuffStacks[code] = stacks; return true; }
      return false;
    }
    var dur = value / Math.pow(2, stacks);
    this.debuffStacks[code] = stacks + 1;
    // 🆕 босс: FRZ → SLW (30%, 4 сек, 0% на 4-й сек)
    if (code === 'FRZ' && this.type === 'boss') {
      this.slowFactor = 0.7;       // -30% скорости
      this._bossSlowTimer = 4;     // 4 секунды
      return true;
    }
    if (code === 'FRZ') {
      // 🆕 Босс не замораживается, а замедляется
      if (this.type === 'boss') {
        this.slowFactor = Math.min(this.slowFactor || 1, 0.7); // -30% скорости
        this._bossSlowTimer = 4.0; // 4 секунды
        return true;
      }
      this.freezeTimer = Math.max(this.freezeTimer || 0, dur);
    } else if (code === 'BRN') {
      this.burnTimer = Math.max(this.burnTimer || 0, dur);
    } else if (code === 'SHK') {
      this.freezeTimer = Math.max(this.freezeTimer || 0, Math.min(0.3, dur));
    } else if (code === 'VUL') {
      this.vulnerable = Math.max(this.vulnerable || 0, dur);
    } else if (code === 'BLN') {
      this.blindTimer = Math.max(this.blindTimer || 0, dur);
    } else if (code === 'SLW') {
      this.slowFactor = Math.min(this.slowFactor || 1, 1 - (value / 100));
      var isBossOrElite = (this.type === 'boss') || (CONFIG.enemies && CONFIG.enemies[this.type] && CONFIG.enemies[this.type].elite);
      this.slowTimer = isBossOrElite ? 4 : 5;   // 🆕 босс/элита — 4 сек, обычные — 5 сек
    }
    return true;
  }

  logDamage(dmg, isCrit) {
    if (!isFinite(dmg) || dmg <= 0) return;
    this.damageLog.push({ t: performance.now(), dmg: dmg });
    if (this.damageLog.length > 30) this.damageLog.shift();
  }

  getRecentMaxDamage(windowSec) {
    windowSec = windowSec || 4;
    var cutoff = performance.now() - windowSec * 1000;
    var maxDmg = 0;
    for (var i = 0; i < this.damageLog.length; i++) {
      if (this.damageLog[i].t >= cutoff && this.damageLog[i].dmg > maxDmg) {
        maxDmg = this.damageLog[i].dmg;
      }
    }
    return Math.round(maxDmg);
  }
}

class Player extends Entity {
  constructor(x, y) {
    super(x, y, CONFIG.player.radius, CONFIG.player.color);
    this.hp = CONFIG.player.maxHp;
    this.maxHp = CONFIG.player.maxHp;
    this.speed = CONFIG.player.speed;
    this.bags = { common: 0, rare: 0, epic: 0, legendary: 0 };
    this.kills = 0;
    this.coins = 0;
    this.invuln = 0;
    this.shield = 0;
    this.shieldMax = 0;
    this.totalDamageDealt = 0;   // 🆕 суммарный урон по всем мобам за забег
    this.facing = 'down';
    this.animTimer = 0;
    this.animState = 'idle';
    this.moveDir = { x: 0, y: 0 };
    this.lastMoveAt = 0;
    this.hasBarrier = false;
    this.barrierCount = 0;
    this.maxBarrier = 9;
    this.invisible = false;
    this.vulnerable = 0;
    this.vulnerableTimer = 0;
    this.dmgBuffStacks = 0;
    this.dmgBuffTimer = 0;
    this.dmgBuffPerStack = 0.30;
    this.sprite = null;
    this.damage = CONFIG.player.baseDamage;
    this.critChance = CONFIG.player.baseCritChance;
    this.critDmg = CONFIG.player.baseCritDmg;
    this.kd = CONFIG.player.baseKd;
    this.duration = CONFIG.player.baseDuration;
    this.radiusStat = CONFIG.player.baseRadius;
  }

  // 🆕 единый угол направления (радианы, 0 = вправо)
  getFacingAngle() {
    if (this.moveDir.x !== 0 || this.moveDir.y !== 0) {
      return Math.atan2(this.moveDir.y, this.moveDir.x);
    }
    // fallback по facing (когда игрок стоит)
    if (this.facing === 'up') return -Math.PI / 2;
    if (this.facing === 'down') return Math.PI / 2;
    if (this.facing === 'left') return Math.PI;
    return 0; // 'right'
  }

  // 🆕 единое обновление направления (вызывать в update)
  updateFacing(mv) {
    if (mv.x !== 0 || mv.y !== 0) {
      this.moveDir.x = mv.x;
      this.moveDir.y = mv.y;
      this.lastMoveAt = performance.now();
      if (Math.abs(mv.x) > Math.abs(mv.y)) {
        this.facing = mv.x > 0 ? 'right' : 'left';
      } else {
        this.facing = mv.y > 0 ? 'down' : 'up';
      }
    }
  }

  update(dt, input) {
    var mv = input.getMove();
    // 🆕 замедление (slowFactor)
    var speedMul = this.slowFactor || 1;
    this.x += mv.x * this.speed * speedMul * dt;
    this.y += mv.y * this.speed * speedMul * dt;

    this.updateFacing(mv);

    if (typeof BossFight !== 'undefined' && BossFight.active) {
      BossFight._clampToArena(this);
    }

    if (this.invuln > 0) this.invuln -= dt;

    // 🆕 DMG-бафф: 5 стаков × 5 сек
    if (this.dmgBuffTimer > 0) {
      this.dmgBuffTimer -= dt;
      if (this.dmgBuffTimer <= 0) {
        this.dmgBuffTimer = 0;
        this.dmgBuffStacks = 0;
      }
    }

    // 🆕 VUL (уязвимость игрока)
    if (this.vulnerableTimer > 0) {
      this.vulnerableTimer -= dt;
      if (this.vulnerableTimer <= 0) {
        this.vulnerableTimer = 0;
        this.vulnerable = 0;
      }
    }

    // 🆕 SLW (замедление игрока)
    if (this.slowTimer > 0) {
      this.slowTimer -= dt;
      if (this.slowTimer <= 0) {
        this.slowTimer = 0;
        this.slowFactor = 1;
      }
    }

    var regen = (UpgradeSystem.getStat('regen') || 0) + (ArtifactSystem.getStat('regen') || 0);
    if (regen !== 0) {
      this.hp = Utils.clamp(this.hp + regen * dt, 0, this.maxHp);
    }

    if (mv.x !== 0 || mv.y !== 0) {
      this.animTimer += dt * 8;
      this.animState = 'walk';
      if (Math.abs(mv.x) > Math.abs(mv.y)) {
        this.facing = mv.x > 0 ? 'right' : 'left';
      } else {
        this.facing = mv.y > 0 ? 'down' : 'up';
      }
    } else {
      this.animState = 'idle';
    }
  }

  hurt(amount) {
    if (this.invuln > 0) return;
    if (this.invisible) return;
    if (this.hasBarrier && this.barrierCount > 0) {
      var now = performance.now();
      if (this._lastBarrierHit && now - this._lastBarrierHit < 500) return;
      this._lastBarrierHit = now;
      this.barrierCount--;
      // удаляем один эффект barrier (синхронизация)
      if (typeof MagicSystem !== 'undefined' && MagicSystem._activeEntities) {
        var ents = MagicSystem._activeEntities;
        for (var bi = ents.length - 1; bi >= 0; bi--) {
          if (ents[bi].kind === 'barrier') {
            MagicSystem.release(ents[bi]);
            break;
          }
        }
      }
      if (this.barrierCount <= 0) {
        this.hasBarrier = false;
        this.barrierCount = 0;
        this.invuln = 0.3;
        if (typeof MagicSystem !== 'undefined' && MagicSystem.cooldowns['n_barrier'] === -1) {
          MagicSystem.cooldowns['n_barrier'] = 0;
        }
      } else {
        this.invuln = 0.3;
      }
      if (typeof MagicSystem !== 'undefined' && MagicSystem.cooldowns['n_barrier'] > 0) {
        MagicSystem.cooldowns['n_barrier'] = Math.max(MagicSystem.cooldowns['n_barrier'], 1);
      }
      return;
    }
    var dodge = (UpgradeSystem.getStat('dodge') || 0) + (ArtifactSystem.getStat('dodge') || 0);
    if (Math.random() < dodge) {
      this.invuln = 0.5;
      return;
    }
    var fortress = UpgradeSystem.getStat('fortress') || 0;
    amount = amount * Math.max(0.3, 1 - fortress);
    // 🆕 VUL — уязвимость (игрок получает больше урона)
    if (this.vulnerable > 0) {
      amount *= (1 + this.vulnerable / 100);
    }
    if (this.shield > 0) {
      var a = Math.min(this.shield, amount);
      this.shield -= a;
      amount -= a;
    }
    if (amount <= 0) return;
    this.hp -= amount;
    this.invuln = CONFIG.player.invulnTime;
    if (this.hp < 0) this.hp = 0;
  }
}

class NPC extends Entity {
  constructor() {
    super(0, 0, 10, '#fff');
    this.type = null;
    this.ai = 'chase';
    this.speed = 0;
    this.damage = 0;
    this.emoji = '?';
    this.ascii = '?';
    this.animTime = 0;
    this.baseSpeed = 0;
    this.wanderAngleOffset = 0;
    this.wanderTimer = 0;
    this.state = 'free';   // 'free' | 'alive' | 'dying'
    this.isActive = false;
    // 🆕 поля модификаторов и крика (сброс при переиспользовании слота)
    this._scale = 1;
    this._cryBuff = false;
    this._cryActive = false;
    this._cryCd = 0;
    this._immortal = false;
    this.modFlags = null;
    this.mod = null;
    this.modExtra = '';
    this.modEffects = null;
    this._explodeTimer = 0;
    this._explodeFlash = 0;
    this._swarmEvent = false;
    this._swarmActive = false;
    this._zoneTimer = 0;
    this._shotTimer = 0;
    this._healTimer = 0;
    this._sumTimer = 0;
    this._fleeAng = null;
    this._fleeSpeed = 0;
    this._fromCry = false;
    this._carouselLeader = null;
    this._carouselNext = null;
  }

  get alive() {
    return this.state === 'alive';
  }

  spawn(type, x, y, hpMul, dmgMul, spdMul) {
    var cfg = CONFIG.enemies[type];
    if (!cfg) return;
    this.type = type;
    this.x = x;
    this.y = y;
    this.radius = cfg.radius;
    this.emoji = cfg.emoji;
    this.ascii = cfg.ascii || '?';
    this.color = cfg.color || '#fff';
    this.hp = cfg.hp * (hpMul || 1);
    this.maxHp = this.hp;
    // 🆕 бессмертие (плакальщица) — флаг
    if (this._immortal) {
      this.hp = 1e9;
      this.maxHp = 1e9;
    }
    var playerSpeed = (GameLogic.player && GameLogic.player.speed) ? GameLogic.player.speed : CONFIG.player.speed;
    var maxSpeed = playerSpeed * 0.85;
    var finalSpeed = cfg.speed * (spdMul || 1);
    this.baseSpeed = Math.min(finalSpeed, maxSpeed);   // ⚖️ кап 85%
    this.speed = this.baseSpeed;
    this.damage = cfg.damage * (dmgMul || 1);
    this.ai = cfg.ai;
    this.freezeTimer = 0;
    this.burnTimer = 0;
    this.slowFactor = 1;
    this.slowTimer = 0;
    this._bossSlowTimer = 0;
    this.vulnerable = 0;
    this.blindTimer = 0;
    this.debuffStacks = {};
    this.damageLog = [];
    // 🆕 сброс полей модификаторов и крика (пул переиспользует слоты)
    this._scale = 1;
    this._cryBuff = false;
    this._cryActive = false;
    this._cryCd = 0;
    this.modFlags = null;
    this.mod = null;
    this.modExtra = '';
    this.modEffects = null;
    this._explodeTimer = 0;
    this._explodeFlash = 0;
    this._swarmEvent = false;
    this._swarmActive = false;
    this._zoneTimer = 0;
    this._shotTimer = 0;
    this._healTimer = 0;
    this._sumTimer = 0;
    this._fleeAng = null;
    this._fleeSpeed = 0;
    this._fromCry = false;
    this._carouselLeader = null;
    this._carouselNext = null;
    this.animTime = Math.random() * 10;
    this.wanderAngleOffset = Utils.rand(-25, 25) * Math.PI / 180;
    this.wanderTimer = Utils.rand(2, 5);
    this.state = 'alive';
    this.isActive = true;
  }

  update(dt, player) {
    if (!this.alive) return;   // мёртвые не двигаются
    if (!this.isActive) return;
    this.animTime += dt;
    // 🆕 таймер замедления босса (FRZ → SLW → 0% на 4-й сек)
    if (this._bossSlowTimer > 0) {
      this._bossSlowTimer -= dt;
      if (this._bossSlowTimer <= 0) {
        if (!(this.slowTimer > 0)) this.slowFactor = 1;
      }
    }
    // 🆕 таймер SLW (фикс 5 сек)
    if (this.slowTimer > 0) {
      this.slowTimer -= dt;
      if (this.slowTimer <= 0) {
        this.slowTimer = 0;
        if (!(this._bossSlowTimer > 0)) this.slowFactor = 1;
      }
    }
    if (this.freezeTimer > 0) {
      this.freezeTimer -= dt;
      return;
    }

    var dbgSpeed = 100;
    if (typeof DebugPanel !== 'undefined' && DebugPanel.get) {
      dbgSpeed = DebugPanel.get('mobSpeedMul');
      if (!isFinite(dbgSpeed) || dbgSpeed <= 0) dbgSpeed = 100;
    }
    this.speed = this.baseSpeed * (dbgSpeed / 100);
    var slow = 1 - (UpgradeSystem.getStat('timeSlow') || 0);
    slow *= (this.slowFactor || 1);
    if (this.blindTimer > 0) this.blindTimer -= dt;
    var dx = player.x - this.x;
    var dy = player.y - this.y;

    if (this.ai === 'chase') {
      this.wanderTimer -= dt;
      if (this.wanderTimer <= 0) {
        this.wanderTimer = Utils.rand(2, 5);
        this.wanderAngleOffset = Utils.rand(-25, 25) * Math.PI / 180;
      }
      var baseAngle = Math.atan2(dy, dx);
      var angle = baseAngle + this.wanderAngleOffset;
      this.x += Math.cos(angle) * this.speed * slow * dt;
      this.y += Math.sin(angle) * this.speed * slow * dt;
    } else if (this.ai === 'flyby') {
      var d = Math.hypot(dx, dy);
      var target = 140;
      var nn = Utils.normalize(dx, dy);
      var nx = nn.x;
      var ny = nn.y;
      var tx = -ny;
      var ty = nx;
      var radial = d - target;
      var ts = this.speed * slow;
      var rs = this.speed * slow * Math.tanh(radial / 100);
      this.x += (tx * ts + nx * rs) * dt;
      this.y += (ty * ts + ny * rs) * dt;
    } else if (this.ai === 'idle') {
      // 🆕 плакальщица — стоит; переключение на kite делает блок modFlags
    } else if (this.ai === 'flyby_wave') {
      this.x += Math.cos(this._waveAngle) * this._waveSpeed * dt;
      this.y += Math.sin(this._waveAngle) * this._waveSpeed * dt;
      if (Utils.dist(this.x, this.y, player.x, player.y) > 1500) {
        this.state = 'dying';
      }
    } else if (this.ai === 'carousel') {
      // 🆕 карусель — следование за «хвостом» (предыдущим) по кольцу
      if (this._carouselLeader && !this._carouselLeader.alive) {
        this.state = 'dying';   // лидер мёртв — кольцо рассыпается
      }
      if (this._carouselNext) {
        // идём к «следующему» (или — по кругу)
        var cx = this._carouselNext.x, cy = this._carouselNext.y;
        var ddx = cx - this.x, ddy = cy - this.y;
        var dd = Math.hypot(ddx, ddy) || 1;
        this.x += (ddx / dd) * this.speed * dt;
        this.y += (ddy / dd) * this.speed * dt;
      } else {
        // нет «следующего» — к игроку (fallback)
        var dxC = player.x - this.x, dyC = player.y - this.y;
        var dC = Math.hypot(dxC, dyC) || 1;
        this.x += (dxC / dC) * this.speed * dt;
        this.y += (dyC / dC) * this.speed * dt;
      }
    } else if (this.ai === 'kite') {
      // 🆕 плакальщица (после задевания) — держит дистанцию 200–300, скорость 270
      var dK = Utils.dist(this.x, this.y, player.x, player.y);
      var dxK = player.x - this.x, dyK = player.y - this.y;
      var dK2 = Math.hypot(dxK, dyK) || 1;
      var kiteSpeed = 270;   // 🆕 фиксированная скорость кайта
      if (dK > 300) {
        this.x += (dxK / dK2) * kiteSpeed * dt;
        this.y += (dyK / dK2) * kiteSpeed * dt;
      } else if (dK < 200) {
        this.x -= (dxK / dK2) * kiteSpeed * dt;
        this.y -= (dyK / dK2) * kiteSpeed * dt;
      }
    } else if (this.ai === 'flee_far') {
      // 🆕 убегает от игрока — скорость 270, исчезает при большом радиусе
      var dxF = this.x - player.x, dyF = this.y - player.y;
      var dF = Math.hypot(dxF, dyF) || 1;
      var spd = 270;   // 🆕 фиксированная скорость убегания
      this.x += (dxF / dF) * spd * dt;
      this.y += (dyF / dF) * spd * dt;
      if (dF > 1500) this.state = 'dying';   // исчезает
    }

    // 🆕 модификаторы поведения
    if (this.modFlags && this.modFlags.length) {
      var mf = this.modFlags;
      var hasFlag = function (f) { return mf.indexOf(f) !== -1; };

      // zone — оставляет зону раз в 2 сек
      if (hasFlag('zone')) {
        this._zoneTimer = (this._zoneTimer || 0) - dt;
        if (this._zoneTimer <= 0) {
          this._zoneTimer = 2.0;
          MagicSystem.spawn('zone', {
            x: this.x, y: this.y, radius: 120, ttl: 3.0,
            tickInterval: 0.5, color: '#7a5cff',
            damage: 5, sourceKey: this.type,
            effectData: this.modEffects || null
          });
        }
      }

      // ranged — стоит, стреляет
      if (hasFlag('ranged')) {
        this._shotTimer = (this._shotTimer || 0) - dt;
        var dR = Utils.dist(this.x, this.y, player.x, player.y);
        if (dR < 400 && this._shotTimer <= 0) {
          this._shotTimer = 1.5;
          var angR = Math.atan2(player.y - this.y, player.x - this.x);
          MagicSystem._spawnProjectile({
            x: this.x, y: this.y, angle: angR, speed: 400, radius: 8,
            damage: this.damage, color: '#ff6060', sourceKey: this.type,
            effectData: null, ttl: 2.0
          });
        }
      }

      // healer — лечит соседей раз в 1 сек
      if (hasFlag('healer')) {
        this._healTimer = (this._healTimer || 0) - dt;
        if (this._healTimer <= 0) {
          this._healTimer = 1.0;
          var actH = NpcManager.getInRange(this.x, this.y, 150);
          for (var h = 0; h < actH.length; h++) {
            var nh = actH[h];
            if (nh === this) continue;
            nh.hp = Math.min(nh.maxHp, nh.hp + nh.maxHp * 0.05);
          }
        }
      }

      // flee — при HP < 30% бежит
      if (hasFlag('flee') && this.hp < this.maxHp * 0.3) {
        this._fleeAng = this._fleeAng || (Math.random() * Math.PI * 2);
        this.x += Math.cos(this._fleeAng) * this.speed * 1.2 * dt;
        this.y += Math.sin(this._fleeAng) * this.speed * 1.2 * dt;
        if (Utils.dist(this.x, this.y, player.x, player.y) > 1200) this.state = 'dying';
        return;
      }

      // summoner — призывает раз в 5 сек
      if (hasFlag('summoner')) {
        this._sumTimer = (this._sumTimer || 0) - dt;
        if (this._sumTimer <= 0) {
          this._sumTimer = 5.0;
          var sumType = this.modExtra || 'slime';
          var angS = Math.random() * Math.PI * 2;
          NpcManager.spawnAt(sumType, this.x + Math.cos(angS) * 40, this.y + Math.sin(angS) * 40, { ai: 'chase' });
        }
      }

      // 🆕 idle — плакальщица: стоит → при уроне (playCry) переходит в kite
      if (hasFlag('idle')) {
        if (this.ai !== 'flee_far') {
          this.ai = this._cryActive ? 'kite' : 'idle';
        }
      }

      // marker — при касании игрока — VUL
      if (hasFlag('marker')) {
        var dM = Utils.dist(this.x, this.y, player.x, player.y);
        if (dM <= this.radius + player.radius + 4) {
          var vulVal = parseFloat(this.modExtra) || 20;
          player.vulnerable = vulVal;
          player.vulnerableTimer = 30;
        }
      }

      // carousel_leader — вожак
      if (hasFlag('carousel_leader')) {
        this._carouselLeader = true;
      }

      // swarm — если рядом > 8 мобов — ускорение ×1.4
      if (this._swarmEvent) {
        var near = NpcManager.getInRange(this.x, this.y, 120);
        if (near.length >= 8) {
          this.speed = this.baseSpeed * 1.4;
          this._swarmActive = true;
        } else {
          this.speed = this.baseSpeed;
          this._swarmActive = false;
        }
      }

      // explosive — мигает; в радиусе 0.7R — чаще; через 1 сек — взрыв
      if (hasFlag('explosive')) {
        if (!this._explodeTimer) {
          this._explodeTimer = 1.0;
          this._explodeFlash = 0;
        }
        this._explodeTimer -= dt;
        var exR = 200;
        var pDist = Utils.dist(this.x, this.y, player.x, player.y);
        var inRange = (pDist <= exR * 0.7);
        this._explodeFlash += dt * (inRange ? 10 : 4);
        if (this._explodeTimer <= 0) {
          this.state = 'dying';
          if (inRange && GameLogic.player) GameLogic.player.hurt(30);
          MagicSystem.spawn('explode', {
            x: this.x, y: this.y, radius: exR, ttl: 0.4,
            color: '#ff8800', sourceKey: this.type
          });
        }
      }
    }
    // 🆕 босс — clamp в арену (после всех движений, до burnTimer)
    if (this.type === 'boss' && typeof BossFight !== 'undefined' && BossFight.active) {
      BossFight._clampToArena(this);
    }
    if (this.burnTimer > 0) {
      this.burnTimer -= dt;
      var burnDmg = 5;
      if (typeof UpgradeSystem !== 'undefined' && UpgradeSystem.getStat) {
        var b = UpgradeSystem.getStat('burnDmg') || 0;
        if (b > 0) burnDmg = b;
      }
      this.hp -= burnDmg * dt;
      this.logDamage(burnDmg * dt);
      if (this.hp <= 0 && this.state === 'alive') {
        this.hp = 0;
        if (typeof GameLogic !== 'undefined' && GameLogic.onKill) {
          GameLogic.onKill(this, burnDmg);
        }
      }
    }
  }
}

class Pet {
  constructor(id, x, y) {
    this.id = id;
    this.x = x;
    this.y = y;
    this.timer = 0;
    this.bob = Math.random() * 6;
  }
}