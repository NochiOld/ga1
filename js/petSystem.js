/* ============================================================
   PETSYSTEM.JS — фамильяры (новая механика сиквела).
   Открываются на 5/10/15 уровне. Атакуют автоматически.
   ============================================================ */
var PetSystem = {
  pets: [],  // активные питомцы { id, x, y, timer }

  init() {
    this.pets = [];
  },

  update(dt, player) {
    // проверяем, не открылся ли новый питомец
    for (var ci = 0; ci < CONFIG.pets.length; ci++) {
      var cfg = CONFIG.pets[ci];
      var has = false;
      for (var pi = 0; pi < this.pets.length; pi++) {
        if (this.pets[pi].id === cfg.id) { has = true; break; }
      }
      var canGet = cfg.donate
        ? !!(player.ownedPets && player.ownedPets[cfg.id])
        : (XPSystem.level >= cfg.level);
      if (canGet && !has) {
        this.pets.push({
          id: cfg.id,
          x: player.x,
          y: player.y,
          angle: Math.random() * Math.PI * 2,
          timer: 0,
          bob: Math.random() * Math.PI * 2
        });
        UI.toast(Lang.t('toast_new_pet') + cfg.icon + ' ' + (Lang.t('pets_desc', cfg.id) || cfg.name));
      }
    }

    // обновляем питомцев (один цикл)
    var orbitR = player.radius + 50;
    var petCount = this.pets.length || 1;
    for (var i = 0; i < this.pets.length; i++) {
      var pet = this.pets[i];
      var pcfg = CONFIG.pets.find(function (x) { return x.id === pet.id; });
      if (!pcfg) continue;
      pet.bob += dt * 4;
      var orbitSpeed = 1.5;
      pet.angle = (pet.angle || 0) + dt * orbitSpeed;
      var offset = (i / petCount) * Math.PI * 2;
      pet.x = player.x + Math.cos(pet.angle + offset) * orbitR;
      pet.y = player.y + Math.sin(pet.angle + offset) * orbitR;
      pet.timer -= dt;
      if (pet.timer <= 0) {
        pet.timer = pcfg.interval;
        this._petAttack(pet, pcfg, player);
      }
    }
  },

  _petAttack: function (pet, cfg, player) {
    var act = NpcManager.getActive();
    var srcKey = pet.id;
    var color = cfg.color || '#a0ffa0';
    var maxDist = cfg.max_distance || 300;
    var speed = cfg.speed || 500;
    var range = maxDist || 300;

    // цель: enemy (ближайший к пету), front (от игрока к пету), self (пет)
    var targetMode = cfg.target || 'enemy';
    var aimAng = 0;
    var target = null;
    if (targetMode === 'front') {
      aimAng = Math.atan2(pet.y - player.y, pet.x - player.x);
    } else if (targetMode === 'enemy') {
      var best = null, bd = Infinity;
      for (var i = 0; i < act.length; i++) {
        var n = act[i];
        if (!n.alive) continue;
        var d = Utils.dist(n.x, n.y, pet.x, pet.y);
        if (d < bd && d <= range) { bd = d; best = n; }
      }
      target = best;
      if (best) aimAng = Math.atan2(best.y - pet.y, best.x - pet.x);
    }

    var method = cfg.method || cfg.type || 'projectile';
    var cnt = cfg.count || 1;

    if (method === 'projectile') {
      if (targetMode === 'enemy' && !target) return;
      for (var c = 0; c < cnt; c++) {
        var ang = aimAng + (cnt > 1 ? (c - (cnt - 1) / 2) * ((cfg.spread || 0) * Math.PI / 180 / Math.max(1, cnt - 1)) : 0);
        MagicSystem._spawnProjectile({
          x: pet.x, y: pet.y, angle: ang, speed: speed,
          radius: 6, damage: cfg.damage, color: color,
          sourceKey: srcKey, effectData: cfg.effects || null,
          pierce: cfg.pierce || 0,
          max_distance: cfg.max_distance || 0
        });
      }
    } else if (method === 'burst') {
      var r = cfg.size || 40;
      var hitAny = false;
      for (var i = 0; i < act.length; i++) {
        var n = act[i];
        if (!n.alive) continue;
        if (Utils.dist(n.x, n.y, pet.x, pet.y) <= r) {
          MagicSystem._damageNPC(n, cfg.damage, srcKey);
          if (cfg.effects) MagicSystem._applyEffects(n, cfg.effects);
          hitAny = true;
        }
      }
      if (hitAny) {
        MagicSystem.spawn('explode', { x: pet.x, y: pet.y, radius: r, ttl: 0.2, color: color });
      }
    } else if (method === 'cone') {
      // 🆕 ждать моба (если цель — enemy)
      if (targetMode === 'enemy' && !target) return;
      var dur = cfg.duration || 0.3;
      MagicSystem.spawn('cone_follow', {
        follow: true, followTarget: false, aimTarget: true, backward: false, key: srcKey,
        x: pet.x, y: pet.y, angle: aimAng,
        radius: (cfg.size || 100) * 3,
        coneAngle: (cfg.spread || 90) * Math.PI / 180,
        ttl: dur, color: color, sourceKey: srcKey,
        origin: pet, target: target,
        fixedAngle: false,
        tickInterval: cfg.tick_interval || 0.5
      });
    } else if (method === 'aura_damage') {
      var ar = cfg.size || 80;
      for (var i = 0; i < act.length; i++) {
        var n = act[i];
        if (!n.alive) continue;
        if (Utils.dist(n.x, n.y, pet.x, pet.y) <= ar) {
          if (cfg.effects) MagicSystem._applyEffects(n, cfg.effects);
          else n.slowFactor = Math.min(n.slowFactor || 1, 0.7);
        }
      }
      if (!pet._auraFx) {
        pet._auraFx = true;
        MagicSystem.spawn('aura_damage', {
          x: pet.x, y: pet.y, radius: ar, ttl: 0.3,
          color: color, follow: false, sourceKey: srcKey
        });
      }
    } else if (method === 'multi_target') {
      var targets = [];
      for (var i = 0; i < act.length; i++) {
        var n = act[i];
        if (!n.alive) continue;
        var d = Utils.dist(n.x, n.y, pet.x, pet.y);
        if (d <= range) targets.push({ n: n, d: d });
      }
      targets.sort(function (a, b) { return a.d - b.d; });
      var limit = cfg.max_targets || 3;
      var nCount = Math.min(cnt, limit, targets.length);
      for (var t = 0; t < nCount; t++) {
        var tn = targets[t].n;
        var ang = Math.atan2(tn.y - pet.y, tn.x - pet.x);
        MagicSystem._spawnProjectile({
          x: pet.x, y: pet.y, angle: ang, speed: speed,
          radius: 6, damage: cfg.damage, color: color,
          sourceKey: srcKey, effectData: cfg.effects || null,
          pierce: cfg.pierce || 0,
          max_distance: cfg.max_distance || 0
        });
      }
    }
  },
};