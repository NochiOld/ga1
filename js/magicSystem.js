/* ============================================================
   MAGICSYSTEM.JS — 35 магий + 5 внешкольных + петы.
   🐛 ПУЛ ЭФФЕКТОВ — без splice (нет GC-фризов)
   🐛 ПУЛ СНАРЯДОВ — без splice (нет GC-фризов)
   ============================================================ */
var MagicSystem = {
  cooldowns: {},
  _activeEntities: [],      // 🆕 единый пул активных сущностей (эффекты + снаряды)
  ownedMagics: [],
  ownedFusions: [],
  ownedUltimates: [],
  MAX_ENTITIES: 120,        // 🆕 было 60+60, стало 120 в одном пуле

  init: function () {
    this.cooldowns = {};
    for (var k in CONFIG.magics) this.cooldowns[k] = 0;
    this._disabledMagics = {};
    this._pendingCooldowns = {};
    this._lastVampTime = 0;
    Pool.registerEntities(this.MAX_ENTITIES);
    if (Pool._pools.entity) Pool.reset('entity');
    this._activeEntities = Pool.getActive('entity');
    this.ownedMagics = [];
    this.ownedFusions = [];
    this.ownedUltimates = [];
  },

  addMagic: function (id) {
    if (!id || !CONFIG.magics[id]) return false;
    var m = CONFIG.magics[id];
    if (!m.name || m.name === '—') return false;
    if (this.ownedMagics.indexOf(id) !== -1) return false;
    this.ownedMagics.push(id);
    this._checkFusions();
    return true;
  },

  addFusion: function (id) {
    if (this.ownedFusions.indexOf(id) !== -1) return;
    this.ownedFusions.push(id);
    var f = CONFIG.fusions ? CONFIG.fusions.find(function (x) { return x.id === id; }) : null;
    if (f) UI.toast(Lang.t('toast_fusion') + Lang.t('fusions', f.id));
  },

  addUltimate: function (id) {
    if (this.ownedUltimates.indexOf(id) !== -1) return;
    this.ownedUltimates.push(id);
    var u = CONFIG.ultimates ? CONFIG.ultimates.find(function (x) { return x.id === id; }) : null;
    if (u) UI.toast(Lang.t('toast_ultimate') + Lang.t('ultimates', u.id));
  },

  _checkFusions: function () {
    if (!CONFIG.fusions) return;
    for (var i = 0; i < CONFIG.fusions.length; i++) {
      var f = CONFIG.fusions[i];
      if (this.ownedFusions.indexOf(f.id) !== -1) continue;
      if (XPSystem.level < f.level) continue;
      var ok = true;
      for (var j = 0; j < f.magics.length; j++) {
        if (this.ownedMagics.indexOf(f.magics[j]) === -1) { ok = false; break; }
      }
      if (ok) this.addFusion(f.id);
    }
    if (!CONFIG.ultimates) return;
    for (var u = 0; u < CONFIG.ultimates.length; u++) {
      var ul = CONFIG.ultimates[u];
      if (this.ownedUltimates.indexOf(ul.id) !== -1) continue;
      if (XPSystem.level < ul.level) continue;
      if (this.ownedFusions.indexOf(ul.requires) !== -1) this.addUltimate(ul.id);
    }
  },

  // 🆕 Единый spawn: kind + props. Возвращает слот или null.
  // Общие поля: kind, ttl, age, done. Остальное копируется из props.
  // hitTimers создаётся для ВСЕХ сущностей (ответ 3).
  spawn: function (kind, props) {
    if (!kind) return null;
    if (!props) props = {};
    if (props.x !== undefined && !isFinite(props.x)) return null;
    if (props.y !== undefined && !isFinite(props.y)) return null;
    if (!isFinite(props.radius) || props.radius <= 0) props.radius = 50;
    if (props.angle !== undefined && !isFinite(props.angle)) return null;

    var slot = Pool.acquire('entity');
    if (!slot) return null;

    // сброс всех полей слота (переиспользование!)
    for (var k in slot) {
      if (k === '_slot' || k === 'isActive') continue;
      delete slot[k];
    }
    // копируем props
    for (var p in props) slot[p] = props[p];
    // общие поля
    slot.kind = kind;
    slot.ttl = props.ttl !== undefined ? props.ttl
      : (props.timer !== undefined ? props.timer : 0.5);
    slot._ttlMax = slot.ttl;   // 🆕 начальный ttl (для прогресса в UI)
    slot.age = 0;
    slot.done = false;
    slot.isActive = true;
    if (!slot.hitTimers) slot.hitTimers = new Map();
    return slot;
  },

  // 🆕 Единый release: снимает сущность и синхронизирует срезы.
  release: function (slot) {
    if (!slot) return;
    Pool.release('entity', slot);
  },

  // 🆕 Снаряд — сущность kind='projectile'. Сигнатура объектная.
  _spawnProjectile: function (opts) {
    if (!opts) return null;
    var angle = opts.angle || 0;
    var speed = opts.speed || 500;
    var px = opts.x !== undefined ? opts.x : (GameLogic.player ? GameLogic.player.x : 0);
    var py = opts.y !== undefined ? opts.y : (GameLogic.player ? GameLogic.player.y : 0);
    return this.spawn('projectile', {
      x: px, y: py,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: opts.radius || 12,
      damage: opts.damage || 0,
      color: opts.color || '#fff',
      sourceKey: opts.sourceKey,
      effectData: opts.effectData,
      ttl: opts.ttl !== undefined ? opts.ttl
        : (opts.max_distance && opts.speed ? opts.max_distance / opts.speed : 2.0),
      hits: new Set(),
      pierce: (opts.pierce === -1 || opts.pierce > 0),
      pierceLeft: (opts.pierce === -1 ? Infinity : (opts.pierce || 0)),
      stacking: opts.stacking || 'none',
      mod: opts.mod || null
    });
  },

  _getKD: function (key) {
    var m = CONFIG.magics[key];
    if (!m) return 1;
    // 🆕 Если есть бесплатные касты молнии — КД = 0 (мгновенный каст)
    if (ResonanceSystem.freeCasts > 0 && m.school === 'lightning') {
      return 0; // без freeCasts--
    }
    var mod = (typeof ArtifactSystem !== 'undefined' && ArtifactSystem.behaviorMods)
      ? ArtifactSystem.behaviorMods[key]
      : null;

    if (mod && typeof mod.cooldown === 'number' && mod.cooldown > 0) {
      return mod.cooldown;
    }
    var totalCdReduction = (UpgradeSystem.getStat('cdMul') || 0) + (ArtifactSystem.getStat('cdMul') || 0);
    var cdReduction = Math.min(1.0, totalCdReduction);
    var baseCd = (m.cd !== undefined ? m.cd : m.kd);
    var result = baseCd / (1 + cdReduction);
    if (typeof DebugPanel !== 'undefined' && DebugPanel.get) {
      var staticCd = DebugPanel.get('cdStatic');
      if (staticCd > 0) result = staticCd;
      result = result * (DebugPanel.get('cdPercent') / 100);
    }
    return Math.max(0.1, result);
  },

  _getDamage: function (key) {
    var m = CONFIG.magics[key];
    if (!m) return 0;
    // 🆕 Бафф от круга заклинаний
    var magicCircleBuff = 0;
    var ents = this._activeEntities;
    for (var i = 0; i < ents.length; i++) {
      var ef = ents[i];
      if (ef.kind === 'magic_circle' && ef.isActive && ef.buffPercent) {
        var p = GameLogic.player;
        if (p && Utils.inRange(p.x, p.y, ef.x, ef.y, ef.radius)) {
          magicCircleBuff = ef.buffPercent;
          break;
        }
      }
    }
    var baseDmg = m.damage;
    if (typeof DebugPanel !== 'undefined' && DebugPanel.get) {
      baseDmg *= 1 + ((DebugPanel.get('baseDmgBonus') || 0) / 100);
    }
    var dmg = baseDmg + (UpgradeSystem.getStat('flatDmg') || 0);
    dmg = Utils.applyBonus(dmg, [
      (UpgradeSystem.getStat('damage') || 0) + (ArtifactSystem.getStat('damage') || 0),
      (UpgradeSystem.getStat('allDmg') || 0) + (ArtifactSystem.getStat('allDmg') || 0)
    ]);
    dmg *= ResonanceSystem.getDamageMul();
    if (typeof DebugPanel !== 'undefined' && DebugPanel.get) {
      dmg *= 1 + ((DebugPanel.get('totalDmgBonus') || 0) / 100);
    }
    if (this.ownedFusions.length > 0) {
      var fusionBonus = 0;
      for (var fi = 0; fi < this.ownedFusions.length; fi++) {
        var fid = this.ownedFusions[fi];
        var ff = CONFIG.fusions ? CONFIG.fusions.find(function (x) { return x.id === fid; }) : null;
        if (ff && ff.bonus) fusionBonus += ff.bonus;
      }
      dmg *= (1 + fusionBonus);
    }
    // бонус школы (доминирование + количество)
    var school = m.school || 'none';
    if (school !== 'none') {
      var schoolBonus = this._getSchoolBonus(school);
      dmg *= (1 + schoolBonus);
    }
    dmg *= (1 + magicCircleBuff); // 🆕 прибавка от круга
    // 🆕 DMG-бафф (5 стаков × 30% = до +150%)
    var pDmg = GameLogic.player;
    if (pDmg && pDmg.dmgBuffStacks > 0) {
      var per = pDmg.dmgBuffPerStack || 0.30;
      dmg *= (1 + pDmg.dmgBuffStacks * per);
    }
    return dmg;
  },

  _getSchoolBonus: function (school) {
    // считаем заклинания по школам
    var counts = {};
    for (var i = 0; i < this.ownedMagics.length; i++) {
      var mk = this.ownedMagics[i];
      var mm = CONFIG.magics[mk];
      if (!mm || !mm.school || mm.school === 'none') continue;
      counts[mm.school] = (counts[mm.school] || 0) + 1;
    }
    var myCount = counts[school] || 0;
    if (myCount === 0) return 0;
    // 1. доминирование: разница с макс. другой школой
    var maxOther = 0;
    for (var s in counts) {
      if (s === school) continue;
      if (counts[s] > maxOther) maxOther = counts[s];
    }
    var diff = myCount - maxOther;
    var dominanceBonus = 0;
    if (diff === 1) dominanceBonus = 0.20;
    else if (diff === 2) dominanceBonus = 0.50;
    else if (diff === 3) dominanceBonus = 0.90;
    else if (diff === 4) dominanceBonus = 1.40;
    else if (diff >= 5) dominanceBonus = 2.00;
    // 2. количество заклинаний школы
    var countBonus = 0;
    if (myCount === 1) countBonus = 0.10;
    else if (myCount === 2) countBonus = 0.20;
    else if (myCount === 3) countBonus = 0.30;
    else if (myCount === 4) countBonus = 0.40;
    else if (myCount >= 5) countBonus = 0.50;
    return dominanceBonus + countBonus;
  },

  _areaMul: function () {
    return (1 + (UpgradeSystem.getStat('areaRad') || 0) + (ArtifactSystem.getStat('areaRad') || 0)) * ResonanceSystem.getRadiusMul();
  },

  _durMul: function () {
    return 1 + (UpgradeSystem.getStat('areaDur') || 0);
  },

  _nearest: function (player, maxRange) {
    var list = this._getNearestN(player, maxRange, 1);
    return list.length ? list[0] : null;
  },

  _viewRadius: function () {
    var w = CONFIG.view.width;
    var h = CONFIG.view.height;
    var s = (typeof Renderer !== 'undefined' && Renderer.scale) ? Renderer.scale : 1;
    return Math.hypot(w / 2, h / 2) / s + 200;
  },

  _getNearestN: function (player, maxRange, count) {
    if (!isFinite(player.x)) return [];
    if (maxRange === null || maxRange === undefined || !isFinite(maxRange)) {
      maxRange = this._viewRadius();
    }
    maxRange = Math.min(maxRange, this._viewRadius());
    maxRange *= (1 + (UpgradeSystem.getStat('rangeMul') || 0));
    var mr2 = maxRange * maxRange;
    var list = [];
    var act = NpcManager.getActive();
    for (var i = 0; i < act.length; i++) {
      var n = act[i];
      if (!isFinite(n.x) || !isFinite(n.y)) continue;
      var dx = n.x - player.x, dy = n.y - player.y;
      var d = dx * dx + dy * dy;
      if (d < mr2) list.push({ n: n, d: d });
    }
    list.sort(function (a, b) { return a.d - b.d; });
    return list.slice(0, count).map(function (x) { return x.n; });
  },

  _damageNPC: function (n, amount, sourceKey) {
    if (!isFinite(amount)) return;
    this._lastCrit = false;
    var dmg = this._calcDamage(n, amount);
    // 🆕 armored — урон ×0.7 (или modExtra)
    if (n.modFlags && n.modFlags.indexOf('armored') !== -1) {
      var arm = parseFloat(n.modExtra) || 0.7;
      dmg *= arm;
    }
    var actualDmg = Math.min(n.hp, dmg);
    if (typeof DamageNumbers !== 'undefined') DamageNumbers.add(n.x, n.y, actualDmg, this._lastCrit);
    if (typeof n.logDamage === 'function') n.logDamage(actualDmg);
    if (GameLogic.player) GameLogic.player.totalDamageDealt += actualDmg;
    // 🆕 DMG-бафф: внешкольное заклинание нанесло урон
    var mSrc = CONFIG.magics[sourceKey];
    if (mSrc && (mSrc.school === 'none' || mSrc.element === 'none')) {
      this._applyDMGBuff(sourceKey);
    }
    var killed = n.takeDamage(dmg);
    // 🆕 idle — при уроне: плач (активировать kite + волна через Events)
    if (n.modFlags && n.modFlags.indexOf('idle') !== -1) {
      if (!n._cryActive) {
        n._cryActive = true;
        n.ai = 'kite';   // 🆕 переключить в kite до волны
      }
      if (typeof Events !== 'undefined' && Events.playCry) {
        Events.playCry(n);
      }
    }
    if (typeof Statistics !== 'undefined' && Statistics.addMagicDamage && sourceKey) {
      Statistics.addMagicDamage(sourceKey, actualDmg);
    }
    if (killed) {
      GameLogic.onKill(n, actualDmg);
    } else {
      this._applyOnHit(n, sourceKey);
    }
    this._applyVamp(actualDmg, sourceKey);
  },

  _calcDamage: function (n, amount, sourceKey) {
    var dmg = amount;
    // 🔥 огонь: следующий каст гарантированно критует ×2
    var forceCrit = ResonanceSystem.consumeFireCrit();
    if (forceCrit) {
      dmg *= 2;
    }
    if (sourceKey === 'holy_spark' && n && (n.type === 'boss' || (CONFIG.enemies[n.type] && CONFIG.enemies[n.type].elite))) {
      dmg *= 2;
    }
    if (n.vulnerable) dmg *= (1 + n.vulnerable / 100);
    var critChance = CONFIG.player.baseCritChance
      + (UpgradeSystem.getStat('critChance') || 0)
      + (ArtifactSystem.getStat('critChance') || 0);
    var critDmgBonus = (UpgradeSystem.getStat('critDmg') || 0);
    if (typeof DebugPanel !== 'undefined' && DebugPanel.get) {
      critChance += (DebugPanel.get('critAdd') || 0) / 100;
      critDmgBonus += (DebugPanel.get('critDmgAdd') || 0) / 100;
    }
    this._lastCrit = false;
    if (Math.random() < critChance) {
      dmg *= (1.5 + critDmgBonus);
      this._lastCrit = true;
    }
    if (n.hp / n.maxHp < 0.3) {
      dmg *= (1 + (UpgradeSystem.getStat('execDmg') || 0) + (ArtifactSystem.getStat('execDmg') || 0));
    }
    return dmg;
  },

  _applyOnHit: function (n, sourceKey) {
    var magic = CONFIG.magics[sourceKey];
    if (magic && magic.effects) {
      n._lastSourceKey = sourceKey;
      this._applyEffects(n, magic.effects);
    }
  },

  _applyVamp: function (actualDmg, sourceKey) {
    var vamp = (UpgradeSystem.getStat('vamp') || 0)
      + (ArtifactSystem.getStat('vamp') || 0)
      + ResonanceSystem.getVampBonus();

    // 🆕 Вампиризм от школы тьмы (если источник — dark)
    var m = CONFIG.magics[sourceKey];
    if (m && m.school === 'dark') {
      vamp += 0.05; // базовый вампиризм за тьму
    }
    // 🆕 Эффект DRN (из effects)
    if (m && m.effects) {
      for (var i = 0; i < m.effects.length; i++) {
        if (m.effects[i].code === 'DRN') vamp += (m.effects[i].val / 100);
      }
    }
    if (vamp <= 0 || !GameLogic.player) return;
    var now = performance.now();
    if (this._lastVampTime && now - this._lastVampTime < 1000) return;
    this._lastVampTime = now;

    var heal = GameLogic.player.maxHp * vamp;
    GameLogic.player.hp = Math.min(GameLogic.player.maxHp, GameLogic.player.hp + heal);
  },

  // 🆕 DMG-бафф: сила — из effects (DMG<val>), стаки — из stacking (stack:N), длительность 5 сек
  _applyDMGBuff: function (sourceKey) {
    var p = GameLogic.player;
    if (!p) return;
    var m = CONFIG.magics[sourceKey];
    if (!m || !m.effects) return;

    var dmgVal = 0;
    for (var i = 0; i < m.effects.length; i++) {
      if (m.effects[i].code === 'DMG') { dmgVal = m.effects[i].val; break; }
    }
    if (dmgVal <= 0) return;

    var maxS = 5;
    var st = m.stacking;
    if (typeof st === 'string' && st.indexOf('stack:') === 0) {
      maxS = Math.min(5, parseInt(st.split(':')[1], 10) || 5);
    }

    p.dmgBuffPerStack = dmgVal / 100;
    p.dmgBuffStacks = Math.min(maxS, (p.dmgBuffStacks || 0) + 1);
    p.dmgBuffTimer = 5;
  },

  _applyEffects: function (n, effects, stacking) {
    for (var i = 0; i < effects.length; i++) {
      var e = effects[i];
      if (e.code === 'KB') {
        var p = GameLogic.player;
        if (p) {
          var dx = n.x - p.x, dy = n.y - p.y;
          var dist = Math.hypot(dx, dy) || 1;
          var push = e.val || 30;
          // 🆕 коэффициент по типу
          var kbMul = 0.5;
          if (n.type === 'boss') kbMul = 0.25;
          push *= kbMul;
          n.x += (dx / dist) * push;
          n.y += (dy / dist) * push;
        }
        continue;
      }
      if (e.code === 'HPR') {
        if (GameLogic.player) {
          var heal = e.pct ? GameLogic.player.maxHp * (e.val / 100) : e.val;
          GameLogic.player.hp = Math.min(GameLogic.player.maxHp, GameLogic.player.hp + heal);
        }
        continue;
      }
      if (typeof n.applyDebuff === 'function') {
        n.applyDebuff(e.code, e.val, stacking);
      }
      if (e.code === 'SLW') {
        n.slowFactor = Math.min(n.slowFactor || 1, 1 - (e.val / 100));
      }
    }
  },

  _playSound: function (key) {
    var m = CONFIG.magics[key];
    if (m && m.sound && typeof AudioManager !== 'undefined') AudioManager.play(m.sound);
  },

  update: function (dt, player) {
    var freezeCd = (typeof DebugPanel !== 'undefined' && DebugPanel.isFrozenCd) ? DebugPanel.isFrozenCd() : false;
    if (!freezeCd) {
      for (var k in this.cooldowns) {
        if (this.cooldowns[k] > 0) this.cooldowns[k] -= dt;
      }
    }

    // 🆕 единый обход сущностей: update через реестр типов, release по ttl/done
    var entList = this._activeEntities.slice();
    for (var i = 0; i < entList.length; i++) {
      var e = entList[i];
      if (!e.isActive) continue;
      e.ttl -= dt;
      e.age = (e.age || 0) + dt;

      // 🆕 хук update из реестра (если есть)
      var handler = (typeof MagicTypes !== 'undefined') ? MagicTypes.registry[e.kind] : null;
      if (handler && handler.update) handler.update(e, dt, player);

      // 🆕 строгий follow: только для тех, кто реально должен летать за игроком
      if (e.follow && player && (e.kind === 'invisibility' || e.kind === 'barrier' || e.kind === 'cone_follow' || e.kind === 'magic_circle' || e.kind === 'buff_zone' || e.kind === 'aura_damage')) {
        e.x = player.x;
        e.y = player.y;
      }
      // 🆕 follow: target — за мобом
      if (e.followTarget && e.target && e.target.alive) {
        e.x = e.target.x;
        e.y = e.target.y;
      }
      // 🆕 DMG-бафф: моб касается magic_circle
      if (e.kind === 'magic_circle' && e.isActive) {
        var actMc = NpcManager.getInRange(e.x, e.y, e.radius);
        if (actMc.length > 0) this._applyDMGBuff(e.sourceKey);
      }
      // 🆕 release по ttl/done + хук onRelease
      if (e.ttl <= 0 || e.done) {
        if (handler && handler.onRelease) handler.onRelease(e, player);
        this.release(e);
      }
    }

    if (!freezeCd) {
      for (var m = 0; m < this.ownedMagics.length; m++) {
        var key = this.ownedMagics[m];
        if (this.cooldowns[key] > 0 || this.cooldowns[key] === -1) continue;
        if (this._disabledMagics && this._disabledMagics[key]) continue;

        var mm = CONFIG.magics[key];
        if (!mm) continue;

        var isCastingFree = (mm.school === 'lightning' && ResonanceSystem.freeCasts > 0);

        if (this._autoCast(key, player)) {
          // 🆕 если бесплатный каст — КД = 0 (сразу готов)
          var kd = isCastingFree ? 0 : this._getKD(key);

          var effType = (typeof ArtifactSystem !== 'undefined' && ArtifactSystem.behaviorMods && ArtifactSystem.behaviorMods[key] && ArtifactSystem.behaviorMods[key].type)
            ? ArtifactSystem.behaviorMods[key].type
            : mm.type;
          var isDuration = (mm.cd_mode === 'after_end') || (typeof MagicTypes !== 'undefined' && MagicTypes.isDurationBased(effType));
          var isInvisibility = (effType === 'invisibility');

          if (isDuration || isInvisibility) {
            this._pendingCooldowns = this._pendingCooldowns || {};
            this._pendingCooldowns[key] = kd;
            this.cooldowns[key] = -1;
          } else {
            this.cooldowns[key] = kd;
          }

          // 🆕 тратим freeCast (один раз за каст) + НЕ начисляем очки
          if (isCastingFree) {
            ResonanceSystem.freeCasts--;
          } else {
            var resAmount = Math.min(40, Math.max(8, 8 * (mm.kd / 1.3)));
            ResonanceSystem.addResonance(mm.school || mm.element, resAmount);
          }

          this._playSound(key);
        }
      }
      for (var u = 0; u < this.ownedUltimates.length; u++) {
        var uid = this.ownedUltimates[u];
        var ck = 'ult_' + uid;
        if ((this.cooldowns[ck] || 0) > 0) {
          this.cooldowns[ck] -= dt;
          continue;
        }
        this._castUltimate(uid, player);
        this.cooldowns[ck] = 15;
      }
    }

    this._updatePassiveAura(dt, player);

    if (this._pendingCooldowns) {
      for (var pk in this._pendingCooldowns) {
        var stillActive = false;
        var ents = this._activeEntities;
        for (var ei = 0; ei < ents.length; ei++) {
          if (ents[ei].sourceKey === pk) {
            stillActive = true;
            break;
          }
        }
        if (!stillActive) {
          this.cooldowns[pk] = this._pendingCooldowns[pk];
          delete this._pendingCooldowns[pk];
        }
      }
    }
  },

  _updateBuffZone: function (e, dt, player) {
    e.x = player.x;
    e.y = player.y;
    e.tickTimer = (e.tickTimer || 0) - dt;
    if (e.tickTimer <= 0) {
      e.tickTimer = 1.0;
      if (e.effectData) {
        for (var i = 0; i < e.effectData.length; i++) {
          this._applyEffects(player, e.effectData);
        }
      }
    }
  },

  _updateZone: function (e, dt) {
    var targets = NpcManager.getInRange(e.x, e.y, e.radius);   // 🆕
    if (e.sourceKey === 'lightning_storm') {
      e.strikeCd = (e.strikeCd || 0) - dt;
      if (e.strikeCd <= 0) {
        e.strikeCd = 0.3;
        var hitCount = Math.min(targets.length, 1 + Math.floor(Math.random() * 2));
        for (var h = 0; h < hitCount; h++) {
          var n = targets.splice(Math.floor(Math.random() * targets.length), 1)[0];
          this._damageNPC(n, e.damage, e.sourceKey);
          this.spawn('strike', { x: n.x, y: n.y, ttl: 0.25, color: '#fff050' });
        }
      }
      return;
    }
    e.tickTimer = (e.tickTimer || 0) - dt;
    if (e.tickTimer <= 0) {
      e.tickTimer = (e.tickInterval || 0.0167);
      var limit = (e.maxTargets === undefined ? -1 : e.maxTargets);
      var count = (limit === -1 ? targets.length : Math.min(targets.length, limit));
      for (var j = 0; j < count; j++) {
        this._damageNPC(targets[j], e.damage, e.sourceKey);
        if (e.effectData) this._applyEffects(targets[j], e.effectData, e.stacking);
      }
    }
  },

  _updateMarkZone: function (e, dt) {
    // 🆕 следует за целью (если она ещё жива)
    if (e.target && e.target.alive) {
      e.x = e.target.x;
      e.y = e.target.y;
    }
    // 🆕 раз в секунду накладываем эффект на всех в радиусе
    e.tickTimer = (e.tickTimer || 0) - dt;
    if (e.tickTimer <= 0) {
      e.tickTimer = (e.tickInterval || 1.0);
      var targets = NpcManager.getInRange(e.x, e.y, e.radius);
      var limit = (e.maxTargets === undefined ? -1 : e.maxTargets);
      var count = (limit === -1 ? targets.length : Math.min(targets.length, limit));
      for (var i = 0; i < count; i++) {
        if (e.effectData) this._applyEffects(targets[i], e.effectData, e.stacking);
      }
    }
  },

  _updateWall: function (e, dt) {
    e.tickTimer = (e.tickTimer || 0) - dt;
    if (e.tickTimer <= 0) {
      e.tickTimer = (e.tickInterval || 0.3);
      var act = NpcManager.getActive();
      var dirX = Math.cos(e.angle), dirY = Math.sin(e.angle);
      var nx = -dirY, ny = dirX;
      var limit = (e.maxTargets === undefined ? -1 : e.maxTargets);
      var hitCount = 0;
      for (var i = 0; i < act.length; i++) {
        var n = act[i];
        var dx = n.x - e.x, dy = n.y - e.y;
        var along = dx * dirX + dy * dirY;
        var perp = dx * nx + dy * ny;
        if (Math.abs(along) <= e.length / 2 && Math.abs(perp) <= e.width + n.radius) {
          this._damageNPC(n, e.damage, e.sourceKey);
          if (e.effectData) this._applyEffects(n, e.effectData, e.stacking);
          n.slowFactor = Math.min(n.slowFactor || 1, 0.70);
          hitCount++;
          if (limit !== -1 && hitCount >= limit) break;
        }
      }
    }
  },

  _updateMovingZone: function (e, dt) {
    var age = e.age || 0;
    var maxAge = e._ttlMax || 1;
    var speedMul = 1 + (age / maxAge) * 2.33;
    var baseSpeed = 120;
    var curSpeed = baseSpeed * speedMul;
    var len = Math.hypot(e.vx, e.vy) || 1;
    e.vx = (e.vx / len) * curSpeed;
    e.vy = (e.vy / len) * curSpeed;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if (e.hitTimers) {
      e.hitTimers.forEach(function (v, k) {
        if (!k.isActive) e.hitTimers.delete(k);
      });
    }
    var targets = NpcManager.getInRange(e.x, e.y, e.radius);   // 🆕
    for (var i = 0; i < targets.length; i++) {
      var n = targets[i];
      var last = e.hitTimers.get(n) || 0;
      if (performance.now() - last > (e.tickInterval || 0.3) * 1000) {
        this._damageNPC(n, e.damage, e.sourceKey);
        if (e.effectData) this._applyEffects(n, e.effectData, e.stacking);
        e.hitTimers.set(n, performance.now());
      }
    }
  },

  _updateDelayedBurst: function (e, dt) {
    if (e.ttl > 0.05) return;
    if (e.exploded) return;
    e.exploded = true;
    var targets = NpcManager.getInRange(e.x, e.y, e.radius);   // 🆕 getInRange
    for (var i = 0; i < targets.length; i++) {
      var n = targets[i];
      this._damageNPC(n, e.damage, e.sourceKey);
      if (e.effectData) this._applyEffects(n, e.effectData, e.stacking);
    }
    this.spawn('explode', { x: e.x, y: e.y, radius: e.radius, ttl: 0.5, color: e.color });
  },

  _updateBeamGlobal: function (e, dt) {
    e.tickTimer = (e.tickTimer || 0) - dt;
    if (e.tickTimer > 0) return;
    e.tickTimer = (e.tickInterval || 0.1);

    var act = NpcManager.getActive();
    var a = e.angle;
    var limit = (e.maxTargets === undefined ? -1 : e.maxTargets);
    var hitCount = 0;
    for (var i = 0; i < act.length; i++) {
      var n = act[i];
      var dx = n.x - e.x, dy = n.y - e.y;
      var along = dx * Math.cos(a) + dy * Math.sin(a);
      if (Math.abs(along) > e.length) continue;
      var perp = Math.abs(-dx * Math.sin(a) + dy * Math.cos(a));
      if (perp <= e.width) {
        this._damageNPC(n, e.damage, e.sourceKey);
        if (e.effectData) this._applyEffects(n, e.effectData, e.stacking);
        hitCount++;
        if (limit !== -1 && hitCount >= limit) break;
      }
    }
  },

  _updateNovaGlobal: function (e, dt) {
    var progress = 1 - (e.ttl / (e._ttlMax || 1));
    var maxR = e.maxDistance || 4000;
    e.radius = progress * maxR;

    e.tickTimer = (e.tickTimer || 0) - dt;
    if (e.tickTimer > 0) return;
    e.tickTimer = (e.tickInterval || 0.5);

    var act = NpcManager.getActive();
    var limit = (e.maxTargets === undefined ? -1 : e.maxTargets);
    var hitCount = 0;
    for (var i = 0; i < act.length; i++) {
      var n = act[i];
      var d = Math.hypot(n.x - e.x, n.y - e.y);
      if (Math.abs(d - e.radius) < 60) {
        this._damageNPC(n, e.damage, e.sourceKey);
        if (e.effectData) this._applyEffects(n, e.effectData, e.stacking);
        hitCount++;
        if (limit !== -1 && hitCount >= limit) break;
      }
    }
  },

  _updateStormGlobal: function (e, dt) {
    e.strikeCd -= dt;
    if (e.strikeCd > 0) return;
    if (e.strikesLeft <= 0) { e.ttl = 0; return; }
    e.strikeCd = e.tickInterval || 0.15;
    var act = NpcManager.getActive();
    if (!act.length) return;
    var t = Utils.pick(act);
    this._damageNPC(t, e.damage, e.sourceKey);
    if (e.effectData) this._applyEffects(t, e.effectData, e.stacking);
    this.spawn('strike', { x: t.x, y: t.y, ttl: 0.25, color: e.color });
    e.strikesLeft--;
  },

  _updateTurret: function (e, dt, player) {
    e.fireCd -= dt;
    if (e.fireCd > 0) return;
    e.fireCd = e.tickInterval || 1.2;
    e.x = player.x + 40;
    e.y = player.y - 40;
    var t = this._nearest(player, null);
    if (!t) return;
    var ang = Math.atan2(t.y - e.y, t.x - e.x);
    var dmg = this._getDamage(e.sourceKey);
    this._spawnProjectile({
      x: e.x, y: e.y, angle: ang, speed: 500, radius: 8,
      damage: dmg, color: '#ffff80', sourceKey: e.sourceKey,
      effectData: null, stacking: e.stacking || 'none'
    });
  },

  //_updateBarrier: function (e, dt, player) {
  //  if (e.follow && player) { e.x = player.x; e.y = player.y; }
  //},

  //_updateInvisibility: function (e, dt, player) {
  //  if (e.follow && player) { e.x = player.x; e.y = player.y; }
  //},

  _updateBeamSweep: function (e, dt, player) {
    if (e.hitTimers) {
      e.hitTimers.forEach(function (v, k) {
        if (!k.isActive) e.hitTimers.delete(k);
      });
    }
    e.angle += e.sweepSpeed * dt;
    var act = NpcManager.getActive();
    var a = e.angle;
    for (var i = 0; i < act.length; i++) {
      var n = act[i];
      var dx = n.x - player.x, dy = n.y - player.y;
      var along = dx * Math.cos(a) + dy * Math.sin(a);
      if (along < 0 || along > e.radius) continue;
      var perp = Math.abs(-dx * Math.sin(a) + dy * Math.cos(a));
      if (perp <= 60) {
        var last = e.hitTimers.get(n) || 0;
        if (performance.now() - last > (e.tickInterval || 0.2) * 1000) {
          this._damageNPC(n, e.damage, e.sourceKey);
          if (e.effectData) this._applyEffects(n, e.effectData, e.stacking);
          e.hitTimers.set(n, performance.now());
        }
      }
    }
    e.x = player.x;
    e.y = player.y;
  },

  _updatePassiveAura: function (dt, player) {
    for (var i = 0; i < this.ownedMagics.length; i++) {
      var key = this.ownedMagics[i];
      var m = CONFIG.magics[key];
      if (!m || m.type !== 'aura_damage') continue;

      var auraDmg = this._getDamage(key);   // 🆕 flatDmg учтён

      // визуал ауры
      var hasAura = false;
      var ents = this._activeEntities;
      for (var ai = 0; ai < ents.length; ai++) {
        if (ents[ai].kind === 'aura_damage' && ents[ai].sourceKey === key) {
          hasAura = true;
          ents[ai].x = player.x;
          ents[ai].y = player.y;
          break;
        }
      }
      if (!hasAura) {
        this.spawn('aura_damage', {
          x: player.x, y: player.y,
          radius: m.radius || 80,
          ttl: 999999,
          color: m.color || '#888',
          follow: true,
          sourceKey: key
        });
      }

      // урон по мобам (тик по tickInterval)
      var auraR = (m.size || m.radius || 80) * this._areaMul();
      var act = NpcManager.getActive();
      var tickInterval = m.tick_interval || 0.1;
      var auraEff = null;
      for (var ai2 = 0; ai2 < this._activeEntities.length; ai2++) {
        if (this._activeEntities[ai2].kind === 'aura_damage' && this._activeEntities[ai2].sourceKey === key) {
          auraEff = this._activeEntities[ai2];
          break;
        }
      }
      if (!auraEff) continue;
      auraEff.tickTimer = (auraEff.tickTimer || 0) - dt;
      if (auraEff.tickTimer <= 0) {
        auraEff.tickTimer = tickInterval;
        for (var j = 0; j < act.length; j++) {
          var n = act[j];
          if (Utils.inRange(n.x, n.y, player.x, player.y, auraR)) {
            this._damageNPC(n, auraDmg, key);
          }
        }
      }
    }
  },

  _autoCast: function (key, player) {
    if (typeof MagicTypes === 'undefined') {
      console.warn('[MagicSystem] MagicTypes not loaded');
      return false;
    }
    return MagicTypes.cast(key, player);
  },

  _updateConeFollow: function (e, dt, player) {
    // 🆕 инициатор: e.origin (pet / player) — центр конуса
    var origin = e.origin || player;
    if (e.follow && origin) { e.x = origin.x; e.y = origin.y; }

    // 🆕 направление:
    //   aimTarget === true  — поворот к e.target (моб) — для петов (pet_dragon)
    //   иначе               — по движению/взгляду (игрока) — для beh_* (пламя/хвост)
    if (e.aimTarget && e.target && e.target.alive) {
      var targetA = Math.atan2(e.target.y - e.y, e.target.x - e.x);
      e.angle = Utils.lerpAngle(e.angle, targetA, 0.2);
    } else if (!e.fixedAngle) {
      e.angle = Utils.lerpAngle(e.angle, this._faceDir(player, e.backward), 0.1);
    }

    e.tickTimer = (e.tickTimer || 0) - dt;
    if (e.tickTimer <= 0) {
      e.tickTimer = e.tickInterval || 0.5;
      var mod = e.mod || (typeof ArtifactSystem !== 'undefined' && ArtifactSystem.behaviorMods
        ? ArtifactSystem.behaviorMods[e.key] : null);
      var targets = NpcManager.getInRange(e.x, e.y, e.radius);
      var limit = (e.maxTargets === undefined ? -1 : e.maxTargets);
      var hitCount = 0;
      for (var i = 0; i < targets.length; i++) {
        var n = targets[i];
        var nAng = Math.atan2(n.y - e.y, n.x - e.x);
        if (Utils.angleDiff(nAng, e.angle) <= e.coneAngle / 2) {
          this._damageNPC(n, e.damage !== undefined ? e.damage : this._getDamage(e.key), e.key);
          if (mod && mod.effects) this._applyEffects(n, mod.effects, e.stacking);
          hitCount++;
          if (limit !== -1 && hitCount >= limit) break;
        }
      }
    }
  },

  _updateCryWave: function (e, dt) {
    // 🆕 рост радиуса — КАЖДЫЙ кадр (не раз в tickTimer)
    var growth = (e.maxRadius || 600) * (dt / (e.maxTimer || 1.0));
    e.radius = Math.min(e.maxRadius || 600, (e.radius || 0) + growth);

    e.tickTimer = (e.tickTimer || 0) - dt;
    if (e.tickTimer > 0) return;
    e.tickTimer = 0.05;

    // 🆕 бафф мобов в дуге (один раз): ×2 размер/HP, ×1.2 скорость
    var half = (e.coneAngle || (30 * Math.PI / 180)) / 2;
    var act = NpcManager.getActive();
    for (var i = 0; i < act.length; i++) {
      var m = act[i];
      if (!m.alive || m._cryBuff) continue;
      // 🆕 не бафать босса, владельца дуги, idle-мобов и клонов от крика
      if (m.type === 'boss') continue;
      if (e.owner && m === e.owner) continue;
      if (m.modFlags && m.modFlags.indexOf('idle') !== -1) continue;
      if (m._fromCry) continue;
      var d = Utils.dist(m.x, m.y, e.x, e.y);
      if (d > e.radius) continue;
      var mAng = Math.atan2(m.y - e.y, m.x - e.x);
      if (Utils.angleDiff(mAng, e.angle) <= half) {
        m._cryBuff = true;
        m._scale = (m._scale || 1) * 2;
        m.radius *= 2;
        m.maxHp *= 2;
        m.hp *= 2;
        m.baseSpeed *= 1.2;
        m.speed = m.baseSpeed;
      }
    }

    // 🆕 при исчезновении дуги — 3 элиты (центр ×2/×2, края ×4/×4)
    if (e.ttl <= 0 && !e._spawnedElites) {
      e._spawnedElites = true;
      var centerX = e.x + Math.cos(e.angle) * e.radius;
      var centerY = e.y + Math.sin(e.angle) * e.radius;
      var edgeLX = e.x + Math.cos(e.angle - half) * e.radius;
      var edgeLY = e.y + Math.sin(e.angle - half) * e.radius;
      var edgeRX = e.x + Math.cos(e.angle + half) * e.radius;
      var edgeRY = e.y + Math.sin(e.angle + half) * e.radius;

      this._spawnCryElite(centerX, centerY, 2, 2);
      this._spawnCryElite(edgeLX, edgeLY, 2, 2);
      this._spawnCryElite(edgeRX, edgeRY, 2, 2);
    }
  },

  _spawnCryElite: function (x, y, sizeMul, hpMul) {
    if (typeof NpcManager === 'undefined') return;
    var type = Math.random() < 0.5 ? 'clone_elite1' : 'clone_elite2';
    var slot = NpcManager.spawnAt(type, x, y, {
      ai: 'chase',
      hpMul: hpMul,
      sizeMul: sizeMul
    });
    if (!slot) return;
    slot._cryBuff = true;   // 🆕 не бафать повторно
    slot._fromCry = true;   // 🆕 помечен как порождённый криком
  },

  _chain: function (player, first, key, maxJumps, maxTargets, maxDist) {
    var m = CONFIG.magics[key];
    var jumps = (maxJumps || m.count || 4) + (UpgradeSystem.getStat('chainCount') || 0);
    var targetsLimit = maxTargets || m.max_targets || jumps;
    var dist = maxDist || m.max_distance || 250;
    var dmg = this._getDamage(key);
    var hit = new Set(), cur = first;
    var points = [{ x: player.x, y: player.y }, { x: cur.x, y: cur.y }];
    var hitCount = 0;
    for (var i = 0; i < jumps && hitCount < targetsLimit; i++) {
      if (!cur || !cur.isActive) break;
      hit.add(cur);
      hitCount++;
      this._damageNPC(cur, dmg * (1 - i * 0.1), key);
      var next = null, bd = Infinity;
      var act = NpcManager.getActive();
      for (var j = 0; j < act.length; j++) {
        var n = act[j];
        if (hit.has(n)) continue;
        var dx = n.x - cur.x, dy = n.y - cur.y;
        var d = dx * dx + dy * dy;
        if (d < bd && d < dist * dist) { bd = d; next = n; }
      }
      cur = next;
      if (cur) points.push({ x: cur.x, y: cur.y });
    }
    this.spawn('chain', { points: points, ttl: 0.35, color: m.color });
  },

  _chainExplosion: function (player, first, key) {
    var m = CONFIG.magics[key];
    var r = m.size || m.radius || 80;
    var dmg = this._getDamage(key);
    this.spawn('explode', { x: first.x, y: first.y, radius: r, ttl: 0.5, color: m.color, sourceKey: key });
    // 🆕 урон ВСЕМ в радиусе
    var act = NpcManager.getActive();
    for (var i = 0; i < act.length; i++) {
      var n = act[i];
      if (Math.hypot(n.x - first.x, n.y - first.y) <= r) {
        this._damageNPC(n, dmg, key);
      }
    }
  },

  _castUltimate: function (id, player) {
    var p = GameLogic.player;
    if (!p) return;
    if (id === 'apocalypse') {
      var act = NpcManager.getActive().slice();
      for (var i = 0; i < act.length; i++) {
        if (act[i] && act[i].alive) this._damageNPC(act[i], 80, 'apocalypse');
      }
      this.spawn('nova', { x: p.x, y: p.y, radius: 800, ttl: 1.2, color: '#ff4400' });
    }
    if (id === 'absolute_Zero') {
      var a2 = NpcManager.getActive().slice();
      for (var j = 0; j < a2.length; j++) {
        if (!a2[j] || !a2[j].alive) continue;
        a2[j].freezeTimer = 1;
        this._damageNPC(a2[j], 50, 'absolute_Zero');
      }
      this.spawn('nova', { x: p.x, y: p.y, radius: 800, ttl: 1.0, color: '#a0e8ff' });
    }
    if (id === 'raijin') {
      var self = this;
      for (var k = 0; k < 10; k++) {
        (function (delay) {
          setTimeout(function () {
            if (!GameLogic.isRunning) return;
            var targets = NpcManager.getActive();
            if (!targets.length) return;
            var t = Utils.pick(targets);
            if (t.takeDamage(100)) GameLogic.onKill(t, 100);
            self.spawn('strike', { x: t.x, y: t.y, ttl: 0.2, color: '#fff050' });
          }, delay);
        })(k * 100);
      }
    }
  },
  _faceDir: function (player, backward) {
    var a = player.getFacingAngle();
    return backward ? a + Math.PI : a;
  },
  get activeEffectsList() { return Pool.getActive('entity'); }
};
/* ============================================================
   РЕЕСТР ТИПОВ — регистрация в MagicTypes.registry
   ============================================================ */
(function () {
  var R = MagicTypes.registry;

  // ---- burst (взрыв по цели) ----
  R['burst'] = {
    canCast: function (ctx) { return !!ctx.nearest(); },
    cast: function (ctx) {
      var t = ctx.nearest();
      var r = (ctx.magic.size || ctx.magic.radius || 40) * ctx.areaMul;
      ctx.spawn('explode', {
        x: t.x, y: t.y, radius: r,
        ttl: ctx.magic.duration || 0.5,
        color: ctx.magic.color, sourceKey: ctx.key, mod: ctx.mod
      });
      var act = NpcManager.getActive();
      var limit = (ctx.magic.max_targets === undefined ? -1 : ctx.magic.max_targets);
      var hitCount = 0;
      for (var i = 0; i < act.length; i++) {
        if (Math.hypot(act[i].x - t.x, act[i].y - t.y) <= r) {
          ctx.damageNPC(act[i], ctx.damage);
          hitCount++;
          if (limit !== -1 && hitCount >= limit) break;
        }
      }
    }
  };

  // ---- projectile_burst ----
  R['projectile_burst'] = {
    canCast: function (ctx) { return !!ctx.nearest(); },
    cast: function (ctx) {
      var t = ctx.nearest();
      var ang = Math.atan2(t.y - ctx.player.y, t.x - ctx.player.x);
      ctx.spawnProjectile({
        angle: ang,
        speed: ctx.magic.speed || 600,
        radius: 12,
        damage: ctx.damage,
        color: ctx.magic.color,
        effectData: {
          burstOnHit: true,
          burstRadius: (ctx.magic.size || ctx.magic.radius || 85) * ctx.areaMul,
          burstDamage: ctx.damage
        },
        sourceKey: ctx.key, mod: ctx.mod,
        pierce: ctx.magic.pierce || 0,
        max_distance: ctx.magic.max_distance || 0,
        stacking: ctx.magic.stacking || 'none'
      });
    }
  };

  // ---- piercing_line ----
  R['piercing_line'] = {
    canCast: function (ctx) { return !!ctx.nearest(); },
    cast: function (ctx) {
      var t = ctx.nearest();
      var ang = Math.atan2(t.y - ctx.player.y, t.x - ctx.player.x);
      ctx.spawnProjectile({
        angle: ang,
        speed: ctx.magic.speed || 900,
        radius: 16,
        damage: ctx.damage,
        color: ctx.magic.color,
        effectData: ctx.effects,
        sourceKey: ctx.key, mod: ctx.mod,
        pierce: (ctx.magic.pierce === -1 ? -1 : (ctx.magic.pierce || -1)),
        max_distance: ctx.magic.max_distance || 0,
        stacking: ctx.magic.stacking || 'none'
      });
    }
  };

  // ---- chain ----
  R['chain'] = {
    canCast: function (ctx) { return !!ctx.nearest(); },
    cast: function (ctx) {
      var t = ctx.nearest();
      var jumps = ctx.magic.count || 4;
      var maxTargets = ctx.magic.max_targets || jumps;
      ctx.ms._chain(ctx.player, t, ctx.key, jumps, maxTargets, ctx.magic.max_distance || 250);
    }
  };

  // ---- burst_fan ----
  R['burst_fan'] = {
    canCast: function (ctx) { return !!ctx.nearest(); },
    cast: function (ctx) {
      var t = ctx.nearest();
      var baseA = Math.atan2(t.y - ctx.player.y, t.x - ctx.player.x);
      var cnt = ctx.magic.count || 3;
      var spread = (ctx.magic.spread || 60) * Math.PI / 180;
      var step = spread / Math.max(1, cnt - 1);
      for (var f = 0; f < cnt; f++) {
        ctx.spawnProjectile({
          angle: baseA - spread / 2 + step * f,
          speed: ctx.magic.speed || 600,
          radius: 10,
          damage: ctx.damage,
          color: ctx.magic.color,
          effectData: ctx.effects,
          sourceKey: ctx.key, mod: ctx.mod,
          pierce: ctx.magic.pierce || 0,
          max_distance: ctx.magic.max_distance || 0,
          stacking: ctx.magic.stacking || 'none'
        });
      }
    }
  };

  // ---- multi_target ----
  R['multi_target'] = {
    canCast: function (ctx) {
      var n = ctx.magic.max_targets || ctx.magic.count || 3;
      return ctx.nearestN(null, n).length > 0;
    },
    cast: function (ctx) {
      var n = ctx.magic.max_targets || ctx.magic.count || 3;
      var targets = ctx.nearestN(null, n);
      for (var i = 0; i < targets.length; i++) {
        var tn = targets[i];
        var ang = Math.atan2(tn.y - ctx.player.y, tn.x - ctx.player.x);
        ctx.spawnProjectile({
          angle: ang,
          speed: ctx.magic.speed || 850,
          radius: 10,
          damage: ctx.damage,
          color: ctx.magic.color,
          effectData: ctx.effects,
          sourceKey: ctx.key, mod: ctx.mod,
          pierce: ctx.magic.pierce || 0,
          max_distance: ctx.magic.max_distance || 0,
          stacking: ctx.magic.stacking || 'none'
        });
      }
    }
  };

  // ---- projectile ----
  R['projectile'] = {
    canCast: function (ctx) { return !!ctx.nearest(); },
    cast: function (ctx) {
      var t = ctx.nearest();
      var ang = Math.atan2(t.y - ctx.player.y, t.x - ctx.player.x);
      ctx.spawnProjectile({
        angle: ang,
        speed: ctx.magic.speed || 500,
        radius: 10,
        damage: ctx.damage,
        color: ctx.magic.color,
        effectData: ctx.effects,
        sourceKey: ctx.key, mod: ctx.mod,
        pierce: ctx.magic.pierce || 0,
        max_distance: ctx.magic.max_distance || 0,
        stacking: ctx.magic.stacking || 'none'
      });
    }
  };

  // ---- nova ----
  R['nova'] = {
    canCast: function () { return true; },
    cast: function (ctx) {
      var rn = (ctx.magic.size || ctx.magic.radius || 200) * ctx.areaMul;
      var act = NpcManager.getActive();
      var limit = (ctx.magic.max_targets === undefined ? -1 : ctx.magic.max_targets);
      var hitCount = 0;
      for (var i = 0; i < act.length; i++) {
        if (Math.hypot(act[i].x - ctx.player.x, act[i].y - ctx.player.y) <= rn) {
          ctx.damageNPC(act[i], ctx.damage);
          hitCount++;
          if (limit !== -1 && hitCount >= limit) break;
        }
      }
      ctx.spawn('nova', {
        x: ctx.player.x, y: ctx.player.y,
        radius: rn, ttl: ctx.magic.duration || 0.6,
        color: ctx.magic.color, sourceKey: ctx.key, mod: ctx.mod
      });
    }
  };

  // ---- zone ----
  R['zone'] = {
    durationBased: true,
    canCast: function (ctx) { return !!ctx.nearest(); },
    cast: function (ctx) {
      var t = ctx.nearest();
      var dur = (ctx.magic.duration || ctx.magic.dur || 3) * ctx.durMul;
      ctx.spawn('zone', {
        x: t.x, y: t.y,
        radius: (ctx.magic.size || ctx.magic.radius || 200) * ctx.areaMul,
        ttl: dur,
        tickInterval: ctx.magic.tick_interval || 0.1,
        maxTargets: ctx.magic.max_targets || -1,
        color: ctx.magic.color,
        damage: ctx.damage,
        sourceKey: ctx.key,
        effectData: ctx.effects,
        stacking: ctx.magic.stacking || 'none',
        mod: ctx.mod
      });
    }
  };

  // ---- moving_zone ----
  R['moving_zone'] = {
    durationBased: true,
    canCast: function () { return true; },
    cast: function (ctx) {
      var ang = ctx.facing();
      var dur = (ctx.magic.duration || ctx.magic.dur || 3) * ctx.durMul;
      var spd = ctx.magic.speed || 120;
      ctx.spawn('moving_zone', {
        x: ctx.player.x, y: ctx.player.y,
        vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
        radius: ctx.magic.size || ctx.magic.radius || 240,
        ttl: dur,
        tickInterval: ctx.magic.tick_interval || 0.3,
        maxTargets: ctx.magic.max_targets || -1,
        color: ctx.magic.color, sourceKey: ctx.key,
        damage: ctx.damage, effectData: ctx.effects,
        stacking: ctx.magic.stacking || 'none',
        hitTimers: new Map(), mod: ctx.mod
      });
    }
  };

  // ---- wall_reflect ----
  R['wall_reflect'] = {
    durationBased: true,
    canCast: function (ctx) { return !!ctx.nearest(); },
    cast: function (ctx) {
      var tw = ctx.nearest();
      var wallAngle = Math.atan2(tw.y - ctx.player.y, tw.x - ctx.player.x) + Math.PI / 2;
      var dur = (ctx.magic.duration || ctx.magic.dur || 6) * ctx.durMul;
      ctx.spawn('wall_reflect', {
        x: tw.x, y: tw.y, angle: wallAngle,
        length: ctx.magic.size || ctx.magic.radius || 300, width: 24,
        ttl: dur,
        tickInterval: ctx.magic.tick_interval || 0.3,
        maxTargets: ctx.magic.max_targets || -1,
        color: ctx.magic.color, sourceKey: ctx.key,
        damage: ctx.damage, effectData: ctx.effects,
        stacking: ctx.magic.stacking || 'none',
        mod: ctx.mod
      });
    }
  };

  // ---- mark ----
  R['mark'] = {
    durationBased: true,
    canCast: function (ctx) { return !!ctx.nearest(); },
    cast: function (ctx) {
      var tm = ctx.nearest();
      var dur = ctx.magic.duration || ctx.magic.dur || 3;
      ctx.spawn('mark', {
        x: tm.x, y: tm.y,
        radius: ctx.magic.size || ctx.magic.radius || 200,
        ttl: dur,
        tickInterval: ctx.magic.tick_interval || 1.0,
        maxTargets: ctx.magic.max_targets || -1,
        color: ctx.magic.color, sourceKey: ctx.key,
        effectData: ctx.effects,
        stacking: ctx.magic.stacking || 'none',
        target: tm, follow: true, tickTimer: 0,
        mod: ctx.mod
      });
    }
  };

  // ---- aura_damage (пассивная, обрабатывается в _updatePassiveAura) ----
  R['aura_damage'] = {
    canCast: function () { return false; },
    cast: function () { /* noop */ }
  };

  // ---- buff_zone ----
  R['buff_zone'] = {
    durationBased: true,
    canCast: function () { return true; },
    cast: function (ctx) {
      var dur = (ctx.magic.duration || ctx.magic.dur || 4) * ctx.durMul;
      ctx.spawn('buff_zone', {
        x: ctx.player.x, y: ctx.player.y,
        radius: ctx.magic.size || ctx.magic.radius || 100,
        ttl: dur,
        tickInterval: ctx.magic.tick_interval || 1.0,
        color: ctx.magic.color, effectData: ctx.effects,
        stacking: ctx.magic.stacking || 'none',
        sourceKey: ctx.key, mod: ctx.mod
      });
    }
  };

  // ---- chain_explosion ----
  R['chain_explosion'] = {
    canCast: function (ctx) { return !!ctx.nearest(); },
    cast: function (ctx) {
      var t = ctx.nearest();
      ctx.ms._chainExplosion(ctx.player, t, ctx.key);
    }
  };

  // ---- delayed_burst ----
  R['delayed_burst'] = {
    durationBased: true,
    canCast: function (ctx) { return !!ctx.nearest(); },
    cast: function (ctx) {
      var td = ctx.nearest();
      var delay = ctx.magic.cast_delay || ctx.magic.dur || 1.5;
      ctx.spawn('delayed_burst', {
        x: td.x, y: td.y,
        radius: ctx.magic.size || ctx.magic.radius || 120,
        ttl: delay,
        color: ctx.magic.color, sourceKey: ctx.key,
        damage: ctx.damage, effectData: ctx.effects,
        stacking: ctx.magic.stacking || 'none',
        mod: ctx.mod
      });
    }
  };

  // ---- turret ----
  R['turret'] = {
    durationBased: true,
    canCast: function () { return true; },
    cast: function (ctx) {
      var dur = (ctx.magic.duration || ctx.magic.dur || 5) * ctx.durMul;
      ctx.spawn('turret', {
        x: ctx.player.x + 40, y: ctx.player.y - 40,
        ttl: dur,
        tickInterval: ctx.magic.tick_interval || 1.2,
        color: ctx.magic.color, sourceKey: ctx.key,
        damage: ctx.damage, fireCd: 0, radius: 0, mod: ctx.mod
      });
    }
  };

  // ---- invisibility ----
  R['invisibility'] = {
    durationBased: true,
    canCast: function (ctx) { return !ctx.player.invisible; },
    cast: function (ctx) {
      var dur = ctx.magic.duration || ctx.magic.dur || 2;
      ctx.player.invisible = true;
      ctx.player.invuln = Math.max(ctx.player.invuln, dur);
      ctx.spawn('invisibility', {
        x: ctx.player.x, y: ctx.player.y,
        ttl: dur, color: '#aaa', follow: true,
        sourceKey: ctx.key, mod: ctx.mod
      });
    }
  };

  // ---- barrier ----
  R['barrier'] = {
    durationBased: true,
    canCast: function (ctx) { return ctx.player.barrierCount < ctx.player.maxBarrier; },
    cast: function (ctx) {
      var dur = ctx.magic.duration || ctx.magic.dur || 30;
      ctx.player.barrierCount++;
      ctx.player.hasBarrier = true;
      ctx.spawn('barrier', {
        x: ctx.player.x, y: ctx.player.y,
        ttl: dur, color: '#ffd700', follow: true,
        sourceKey: ctx.key, mod: ctx.mod
      });
    }
  };

  // ---- magic_circle ----
  R['magic_circle'] = {
    durationBased: true,
    canCast: function () { return true; },
    cast: function (ctx) {
      var dur = (ctx.magic.duration || ctx.magic.dur || 6) * ctx.durMul;
      ctx.spawn('magic_circle', {
        x: ctx.player.x, y: ctx.player.y,
        radius: ctx.magic.size || ctx.magic.radius || 150,
        ttl: dur,
        tickInterval: ctx.magic.tick_interval || 0.5,
        color: ctx.magic.color, buffPercent: 0.30,
        follow: true, sourceKey: ctx.key, mod: ctx.mod
      });
    }
  };

  // ---- globals ----
  R['beam_global'] = {
    durationBased: true,
    canCast: function () { return true; },
    cast: function (ctx) {
      var angle = ctx.facing();
      ctx.spawn('beam_global', {
        x: ctx.player.x, y: ctx.player.y, angle: angle,
        ttl: ctx.magic.duration || ctx.magic.dur || 1.0,
        tickInterval: ctx.magic.tick_interval || 0.1,
        maxTargets: ctx.magic.max_targets || -1,
        color: ctx.magic.color, sourceKey: ctx.key,
        damage: ctx.damage,
        length: ctx.magic.max_distance || 4000,
        width: ctx.magic.size || 60,
        followPlayer: (ctx.key === 'holy_judgment'),
        stacking: ctx.magic.stacking || 'none',
        mod: ctx.mod
      });
    }
  };
  R['nova_global'] = {
    durationBased: true,
    canCast: function () { return true; },
    cast: function (ctx) {
      ctx.spawn('nova_global', {
        x: ctx.player.x, y: ctx.player.y,
        ttl: ctx.magic.duration || 1.5,
        tickInterval: ctx.magic.tick_interval || 0.5,
        maxTargets: ctx.magic.max_targets || -1,
        maxDistance: ctx.magic.max_distance || 4000,
        color: ctx.magic.color, sourceKey: ctx.key,
        damage: ctx.damage, radius: 0,
        stacking: ctx.magic.stacking || 'none',
        mod: ctx.mod
      });
    }
  };
  R['storm_global'] = {
    durationBased: true,
    canCast: function () { return true; },
    cast: function (ctx) {
      ctx.spawn('storm_global', {
        ttl: ctx.magic.duration || 2.0,
        tickInterval: ctx.magic.tick_interval || 0.15,
        color: ctx.magic.color, sourceKey: ctx.key,
        damage: ctx.damage,
        strikesLeft: ctx.magic.count || 15,
        strikeCd: 0, effectData: ctx.effects,
        stacking: ctx.magic.stacking || 'none',
        mod: ctx.mod
      });
    }
  };

  R['cry_wave'] = {
    canCast: function () { return false; },
    cast: function () {}
  };

  // ---- cone / cone_back ----
  var coneHandler = function (backward) {
    return {
      durationBased: true,
      canCast: function () { return true; },
      cast: function (ctx) {
        var dur = (ctx.mod && ctx.mod.duration) ? ctx.mod.duration : (ctx.magic.duration || ctx.magic.dur || 5);
        if (ctx.mod && ctx.mod.backward !== undefined) backward = ctx.mod.backward;
        var target = ctx.nearest();
        var startA = ctx.facing();
        if (backward) startA += Math.PI;
        ctx.spawn('cone_follow', {
          follow: (ctx.magic.follow === 'caster' || ctx.magic.follow === 'target'),
          followTarget: false,
          aimTarget: (ctx.magic.target === 'enemy'),
          backward: backward,
          key: ctx.key, x: ctx.player.x, y: ctx.player.y, angle: startA,
          radius: ctx.magic.size || ctx.magic.radius || 200,
          coneAngle: (ctx.magic.spread || 60) * Math.PI / 180,
          ttl: dur,
          color: ctx.magic.color, sourceKey: ctx.key,
          tickTimer: 0, tickInterval: ctx.magic.tick_interval || 0.5,
          maxTargets: ctx.magic.max_targets || -1,
          damage: ctx.damage,
          origin: ctx.player,
          target: (ctx.magic.target === 'enemy') ? target : null,
          fixedAngle: false,
          stacking: ctx.magic.stacking || 'none',
          mod: ctx.mod
        });
      }
    };
  };
  R['cone'] = coneHandler(false);
  R['cone_back'] = coneHandler(true);

  // ---- beam (behavior) ----
  R['beam'] = {
    canCast: function (ctx) { return !!ctx.nearest(); },
    cast: function (ctx) {
      var t = ctx.nearest();
      var ang = Math.atan2(t.y - ctx.player.y, t.x - ctx.player.x);
      var range = ctx.magic.max_distance || 800;
      var width = ctx.magic.size || 40;
      var act = NpcManager.getActive();
      var limit = (ctx.magic.max_targets === undefined ? -1 : ctx.magic.max_targets);
      var hitCount = 0;
      for (var i = 0; i < act.length; i++) {
        var n = act[i];
        var dx = n.x - ctx.player.x, dy = n.y - ctx.player.y;
        var along = dx * Math.cos(ang) + dy * Math.sin(ang);
        if (along < 0 || along > range) continue;
        var perp = Math.abs(-dx * Math.sin(ang) + dy * Math.cos(ang));
        if (perp <= width) {
          ctx.damageNPC(n, ctx.damage);
          hitCount++;
          if (limit !== -1 && hitCount >= limit) break;
        }
      }
      ctx.spawn('beam', {
        x: ctx.player.x, y: ctx.player.y,
        angle: ang, radius: range,
        ttl: ctx.magic.duration || 0.3,
        color: ctx.magic.color, sourceKey: ctx.key,
        stacking: ctx.magic.stacking || 'none', mod: ctx.mod
      });
    }
  };
})();