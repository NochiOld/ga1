/* ============================================================
   MAGICTYPES.JS — реестр типов заклинаний.
   Один тип = один объект с хуками:
     canCast(ctx)      -> bool   (можно ли кастовать сейчас)
     cast(ctx)         -> void   (создать эффект/снаряд)
     update(e, dt, ctx)-> void   (опционально; по умолчанию — таймер)
     draw(e, ctx)      -> bool   (опционально; true = нарисовано)
     durationBased     -> bool   (влияет на _pendingCooldowns)
   Поведение артефакта (behaviorMod.type) переопределяет magic.type
   до поиска в реестре. Эффекты: mod.effects заменяют magic.effects.
   ============================================================ */
   var MagicTypes = {
    registry: {},
  
    // ----------------------------------------------------------
    // Утилиты, доступные всем хукам через ctx
    // ----------------------------------------------------------
    _makeContext: function (key, player) {
      var ms = MagicSystem;
      var m = CONFIG.magics[key];
      if (!m) return null;
      var mod = (typeof ArtifactSystem !== 'undefined' && ArtifactSystem.behaviorMods)
        ? ArtifactSystem.behaviorMods[key]
        : null;
      var effects = (mod && mod.effects && mod.effects.length)
        ? mod.effects
        : (m.effects || []);
      var type = (mod && mod.type) ? mod.type : m.type;
      var dmg = ms._getDamage(key);
      return {
        ms: ms, key: key, magic: m, mod: mod, player: player,
        type: type,
        damage: dmg,
        effects: effects,
        areaMul: ms._areaMul(),
        durMul: ms._durMul(),
        nearest: function (range) { return ms._nearest(player, range); },
        nearestN: function (range, n) { return ms._getNearestN(player, range, n); },
        spawn: function (kind, props) { return ms.spawn(kind, props); },
        spawnProjectile: function (o) { return ms._spawnProjectile(o); },
        damageNPC: function (n, amount) { ms._damageNPC(n, amount, key); },
        applyEffects: function (n, eff) { ms._applyEffects(n, eff); },
        facing: function () { return player.getFacingAngle(); }
      };
    },
  
    // ----------------------------------------------------------
    // Диспетчер: одна точка входа вместо _autoCast
    // ----------------------------------------------------------
    cast: function (key, player) {
      var ctx = this._makeContext(key, player);
      if (!ctx) return false;
      var handler = this.registry[ctx.type];
      if (!handler) {
        console.warn('[MagicTypes] unknown type:', ctx.type, 'for', key);
        return false;
      }
      if (handler.canCast && !handler.canCast(ctx)) return false;
      handler.cast(ctx);
      return true;
    },
  
    isDurationBased: function (type) {
      var h = this.registry[type];
      return !!(h && h.durationBased);
    },
  
    // ----------------------------------------------------------
    // Регистрация хуков update / onRelease / draw.
    // Вызывается в main.js ПОСЛЕ загрузки renderer.js (см. 2.1.2).
    // ----------------------------------------------------------
    registerHooks: function () {
      var R = this.registry;
      var ms = MagicSystem;
      var rd = Renderer;
  
          // ---- 0. пустые записи для типов без cast (создаются из других мест) ----
    ['explode', 'strike', 'shot', 'resonance', 'cone_follow', 'beam_sweep', 'aura_damage'].forEach(function (k) {
      if (!R[k]) R[k] = {};
    });

      // ---- 1. update-хуки (методы остаются в MagicSystem) ----
      if (R['zone'])           R['zone'].update           = function (e, dt) { ms._updateZone(e, dt); };
      if (R['wall_reflect'])   R['wall_reflect'].update   = function (e, dt) { ms._updateWall(e, dt); };
      if (R['moving_zone'])    R['moving_zone'].update    = function (e, dt) { ms._updateMovingZone(e, dt); };
      if (R['delayed_burst'])  R['delayed_burst'].update  = function (e, dt) { ms._updateDelayedBurst(e, dt); };
      if (R['buff_zone'])      R['buff_zone'].update      = function (e, dt, p) { ms._updateBuffZone(e, dt, p); };
      if (R['cone_follow'])    R['cone_follow'].update    = function (e, dt, p) { ms._updateConeFollow(e, dt, p); };
      if (R['beam_global'])    R['beam_global'].update    = function (e, dt) { ms._updateBeamGlobal(e, dt); };
      if (R['nova_global'])    R['nova_global'].update    = function (e, dt) { ms._updateNovaGlobal(e, dt); };
      if (R['storm_global'])   R['storm_global'].update   = function (e, dt) { ms._updateStormGlobal(e, dt); };
      if (R['turret'])         R['turret'].update         = function (e, dt, p) { ms._updateTurret(e, dt, p); };
      if (R['barrier'] &&     !R['barrier'].update) R['barrier'].update = function () {};
      if (R['beam_sweep'])     R['beam_sweep'].update     = function (e, dt, p) { ms._updateBeamSweep(e, dt, p); };
      if (R['mark'])           R['mark'].update           = function (e, dt) { ms._updateMarkZone(e, dt); };
      if (R['cry_wave'])       R['cry_wave'].update       = function (e, dt) { ms._updateCryWave(e, dt); };
  
      // ---- 2. projectile: только update (draw — в Renderer.draw, не в _drawEffects) ----
      if (!R['projectile']) R['projectile'] = {};
      R['projectile'].update = function (e, dt) {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        var act = NpcManager.getActive();
        for (var j = 0; j < act.length; j++) {
          var n = act[j];
          if (!n.isActive || e.hits.has(n)) continue;
          if (Math.hypot(e.x - n.x, e.y - n.y) <= e.radius + n.radius) {
            ms._damageNPC(n, e.damage, e.sourceKey);
            if (e.effectData) ms._applyEffects(n, e.effectData, e.stacking);
            e.hits.add(n);
            if (e.effectData && e.effectData.burstOnHit) {
              var br = e.effectData.burstRadius || 100;
              var bd = e.effectData.burstDamage || e.damage;
              var act2 = NpcManager.getActive();
              for (var k = 0; k < act2.length; k++) {
                var n2 = act2[k];
                if (Math.hypot(n2.x - n.x, n2.y - n.y) <= br) {
                  ms._damageNPC(n2, bd, e.sourceKey);
                }
              }
              ms.spawn('explode', { x: n.x, y: n.y, radius: br, ttl: 0.5, color: '#ff8800', sourceKey: e.sourceKey });
            }
            if (e.pierce && e.pierceLeft > 0) {
              e.pierceLeft--;
              if (e.pierceLeft <= 0) { e.done = true; break; }
            } else if (!e.pierce) { e.done = true; break; }
          }
        }
      };
  
      // ---- 3. onRelease: только invisibility ----
      if (R['invisibility']) {
        R['invisibility'].onRelease = function (e, player) {
          if (player) player.invisible = false;
        };
        if (!R['invisibility'].update) R['invisibility'].update = function () {};
      }
  
      // ---- 4. draw-хуки (методы в Renderer._drawXxx) ----
      if (R['cone_follow'])  R['cone_follow'].draw  = function (e, ctx, toS, now) { rd._drawCone(e, ctx, toS, now); };
      if (R['beam'])         R['beam'].draw         = function (e, ctx, toS, now) { rd._drawBeam(e, ctx, toS, now); };
      if (R['explode'])      R['explode'].draw      = function (e, ctx, toS, now) { rd._drawExplode(e, ctx, toS, now); };
      if (R['nova'])         R['nova'].draw         = function (e, ctx, toS, now) { rd._drawNova(e, ctx, toS, now); };
      if (R['nova_global'])  R['nova_global'].draw  = function (e, ctx, toS, now) { rd._drawNovaGlobal(e, ctx, toS, now); };
      if (R['beam_sweep'])   R['beam_sweep'].draw   = function (e, ctx, toS, now) { rd._drawBeamSweep(e, ctx, toS, now); };
      if (R['beam_global'])  R['beam_global'].draw  = function (e, ctx, toS, now) { rd._drawBeamGlobal(e, ctx, toS, now); };
      if (R['chain'])        R['chain'].draw        = function (e, ctx, toS, now) { rd._drawChain(e, ctx, toS, now); };
      if (R['zone'])         R['zone'].draw         = function (e, ctx, toS, now) { rd._drawZone(e, ctx, toS, now); };
      if (R['delayed_burst'])R['delayed_burst'].draw= function (e, ctx, toS, now) { rd._drawDelayedBurst(e, ctx, toS, now); };
      if (R['buff_zone'])    R['buff_zone'].draw    = function (e, ctx, toS, now) { rd._drawBuffZone(e, ctx, toS, now); };
      if (R['moving_zone'])  R['moving_zone'].draw  = function (e, ctx, toS, now) { rd._drawMovingZone(e, ctx, toS, now); };
      if (R['storm_global']) R['storm_global'].draw = function (e, ctx, toS, now) { rd._drawStormGlobal(e, ctx, toS, now); };
      if (R['strike'])       R['strike'].draw       = function (e, ctx, toS, now) { rd._drawStrike(e, ctx, toS, now); };
      if (R['aura_damage'])  R['aura_damage'].draw  = function (e, ctx, toS, now) { rd._drawAura(e, ctx, toS, now); };
      if (R['mark'])         R['mark'].draw         = function (e, ctx, toS, now) { rd._drawMark(e, ctx, toS, now); };
      if (R['wall_reflect']) R['wall_reflect'].draw = function (e, ctx, toS, now) { rd._drawWall(e, ctx, toS, now); };
      if (R['shot'])         R['shot'].draw         = function (e, ctx, toS, now) { rd._drawShot(e, ctx, toS, now); };
      if (R['resonance'])    R['resonance'].draw    = function (e, ctx, toS, now) { rd._drawResonance(e, ctx, toS, now); };
      if (R['barrier'])      R['barrier'].draw      = function (e, ctx, toS, now) { rd._drawBarrier(e, ctx, toS, now); };
      if (R['invisibility']) R['invisibility'].draw = function (e, ctx, toS, now) { rd._drawInvisibility(e, ctx, toS, now); };
      if (R['magic_circle']) R['magic_circle'].draw = function (e, ctx, toS, now) { rd._drawMagicCircle(e, ctx, toS, now); };
      if (R['cry_wave'])     R['cry_wave'].draw     = function (e, ctx, toS, now) { rd._drawCryWave(e, ctx, toS, now); };
    }
  };