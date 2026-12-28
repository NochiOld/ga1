/* ============================================================
   RENDERER.JS — кеш градиентов + cull.
   🐛 _getGradient — вместо createRadialGradient на каждый эффект
   🐛 ctx.translate — переиспользование градиента
   🐛 Cull эффектов за экраном
   ============================================================ */
var Renderer = {
  canvas: null, ctx: null,
  fpsBuffer: [], lastFpsUpdate: 0, currentFps: 60,
  emojiSupported: true, spriteCache: {},
  userScale: 1,   // 🆕 масштаб мира (зум)
  _emojiCache: {},
  _gradientCache: {},   // 🐛 кеш градиентов

  init: function () {
    this.canvas = document.getElementById('game-canvas');
    this._resize();
    this.ctx = this.canvas.getContext('2d');
    this.fpsBuffer = [];
    this.lastFpsUpdate = performance.now();
    this.currentFps = 60;
    this.spriteCache = {};
    this._emojiCache = {};
    this._gradientCache = {};
    this.emojiSupported = this._checkEmojiSupport();
    this._preloadSprites();
    this._preloadBehaviorSprites();
    window.addEventListener('resize', this._resize.bind(this));
  },

  _resize: function () {
    var dpr = window.devicePixelRatio || 1;
    this.canvas.width = window.innerWidth * dpr;
    this.canvas.height = window.innerHeight * dpr;
    this.canvas.style.width = window.innerWidth + 'px';
    this.canvas.style.height = window.innerHeight + 'px';

    CONFIG.view.width = window.innerWidth;
    CONFIG.view.height = window.innerHeight;

    var baseW = 1280;
    var ratio = window.innerWidth / baseW;
    this.scale = Math.max(0.6, Math.min(2.0, ratio)); // адаптивный зум
    this.scale *= dpr;
    this.userScale = this.userScale || 1;
  },

  _checkEmojiSupport: function () {
    try {
      var c = document.createElement('canvas');
      var ctx = c.getContext('2d');
      ctx.font = '20px NotoEmoji, serif';
      var w1 = ctx.measureText('🟢').width;
      var w2 = ctx.measureText('\uFFFF').width;
      return w1 > w2 * 1.2;
    } catch (e) { return false; }
  },

  _getEmojiCanvas: function (emoji, size) {
    var key = emoji + '_' + size;
    if (this._emojiCache[key]) return this._emojiCache[key];
    var c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    var ctx = c.getContext('2d');
    ctx.font = '20px NotoEmoji, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, size / 2, size / 2);
    this._emojiCache[key] = c;
    return c;
  },

  _drawSprite: function (ctx, key, x, y, w, h, angle, animState, animTime) {
    var spr = this.spriteCache[key];
    if (!spr || !spr.img || !spr.img.complete) return false;

    var t = animTime !== undefined ? animTime : performance.now() / 1000;
    var frameIdx = this._getFrame(spr, animState || 'idle', t);
    var totalFrames = Math.max(1, Math.floor(spr.img.width / spr.frameW));
    var sx = (frameIdx % totalFrames) * spr.frameW;

    if (angle !== undefined && angle !== null) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.drawImage(spr.img, sx, 0, spr.frameW, spr.frameH, -w / 2, -h / 2, w, h);
      ctx.restore();
    } else {
      ctx.drawImage(spr.img, sx, 0, spr.frameW, spr.frameH, x - w / 2, y - h / 2, w, h);
    }
    return true;
  },

  _getGradient: function (r, color, alpha) {
    var roundedR = Math.round(r / 10) * 10;
    if (roundedR < 10) roundedR = 10;
    var roundedA = Math.round(alpha * 10) / 10;
    var key = roundedR + '_' + color + '_' + roundedA;

    if (Object.keys(this._gradientCache).length > 200 && !this._gradientCache[key]) {
      this._gradientCache = {};
    }

    if (!this._gradientCache[key]) {
      var ctx = this.ctx;
      var g = ctx.createRadialGradient(0, 0, 0, 0, 0, roundedR);
      g.addColorStop(0, this._alpha(color, roundedA));
      g.addColorStop(0.7, this._alpha(color, roundedA * 0.4));
      g.addColorStop(1, this._alpha(color, 0));
      this._gradientCache[key] = { grad: g, radius: roundedR };
    }
    return this._gradientCache[key];
  },

  _preloadSprites: function () {
    if (typeof CONFIG.magics !== 'undefined') {
      for (var key in CONFIG.magics) {
        var m = CONFIG.magics[key];
        if (m.asset && m.asset.path) {
          var mFrames = m.asset.frames || 4;
          var mIdle = [];
          for (var mf = 0; mf < mFrames; mf++) mIdle.push(mf);
          this._loadSprite('magic_' + key, {
            path: m.asset.path, frameW: m.asset.w, frameH: m.asset.h,
            fps: 12, anim: { idle: mIdle }
          });
        }
      }
    }
    if (typeof CONFIG.pets !== 'undefined') {
      for (var pi = 0; pi < CONFIG.pets.length; pi++) {
        var pet = CONFIG.pets[pi];
        if (pet.asset && pet.asset.path) {
          var pFrames = pet.asset.frames || 4;
          var pIdle = [];
          for (var pf = 0; pf < pFrames; pf++) pIdle.push(pf);
          this._loadSprite(pet.id, {
            path: pet.asset.path, frameW: pet.asset.w, frameH: pet.asset.h,
            fps: 8, anim: { idle: pIdle }
          });
        }
      }
    }

    if (pet.type) {
      var attackFile = {
        shoot: 'attack_shoot', melee: 'attack_melee', breath: 'attack_breath',
        aura: 'attack_aura', multi_target: 'attack_multi'
      }[pet.type] || 'attack_shoot';
      this._loadSprite('pet_' + pet.id + '_attack', {
        path: 'assets/pets/' + attackFile + '.svg',
        frameW: 32, frameH: 32, fps: 12,
        anim: { idle: [0] }
      });
    }

    if (typeof CONFIG.enemies !== 'undefined') {
      for (var ek in CONFIG.enemies) {
        var e = CONFIG.enemies[ek];
        if (e.asset && e.asset.path) {
          var eFrames = e.asset.frames || 4;
          var eIdle = [];
          for (var ef = 0; ef < eFrames; ef++) eIdle.push(ef);
          this._loadSprite('enemy_' + ek, {
            path: e.asset.path, frameW: e.asset.w, frameH: e.asset.h,
            fps: 8, anim: { idle: eIdle }
          });
        }
      }
    }

    // 🆕 ультиметы — через asset из конфига (без хардкода пути)
    if (CONFIG.ultimates) {
      for (var ui = 0; ui < CONFIG.ultimates.length; ui++) {
        var ult = CONFIG.ultimates[ui];
        if (!ult.asset || !ult.asset.path) continue;
        this._loadSprite('magic_' + ult.id, {
          path: ult.asset.path,
          frameW: ult.asset.w || 512,
          frameH: ult.asset.h || 512,
          fps: 12,
          anim: { idle: [0] }
        });
      }
    }

    if (CONFIG.player && CONFIG.player.sprite && CONFIG.player.sprite.path) {
      var ps = CONFIG.player.sprite;
      var psFrames = ps.frames || 12;
      var psIdle = [], psWalk = [];
      for (var sf = 0; sf < psFrames; sf++) {
        if (sf < 4) psIdle.push(sf);
        else psWalk.push(sf);
      }
      this._loadSprite('player', {
        path: ps.path, frameW: ps.frameW, frameH: ps.frameH,
        fps: ps.fps, anim: { idle: psIdle, walk: psWalk }
      });
    }
  },

  _preloadBehaviorSprites: function () {
    if (typeof CONFIG.artifacts === 'undefined') return;
    for (var i = 0; i < CONFIG.artifacts.length; i++) {
      var a = CONFIG.artifacts[i];
      if (!a.behavior) continue;
      var parts = a.behavior.split(':');
      var magicId = parts[0];
      var assetPath = parts[2];
      if (!magicId || !assetPath) continue;
      // 🆕 единый ключ через резолвер
      if (typeof SpriteResolver !== 'undefined') {
        SpriteResolver.registerBehavior(magicId, a.id, assetPath);
      } else {
        // fallback, если резолвер не загружен
        var key = 'beh_' + magicId + '_' + a.id;
        if (this.spriteCache[key]) continue;
        this._loadSprite(key, {
          path: assetPath,
          frameW: 128, frameH: 128, fps: 12,
          anim: { idle: [0, 1, 2, 3] }
        });
      }
    }
  },

  _loadSprite: function (key, cfg) {
    if (!cfg || !cfg.path) return;
    var img = new Image();
    var self = this;
    img.onload = function () {
      self.spriteCache[key] = { img: img, frameW: cfg.frameW, frameH: cfg.frameH, fps: cfg.fps, anim: cfg.anim };
    };
    img.onerror = function () { self.spriteCache[key] = null; };
    img.src = cfg.path;
  },

  _getFrame: function (cfg, state, animTime) {
    if (!cfg || !cfg.anim) return 0;
    var arr = cfg.anim[state] || cfg.anim.idle || [0];
    var idx = Math.floor((animTime || 0) * (cfg.fps || 8)) % arr.length;
    if (idx < 0) idx = 0;
    return arr[idx];
  },

  updateFps: function (now) {
    this.fpsBuffer.push(now);
    while (this.fpsBuffer.length > 0 && now - this.fpsBuffer[0] > 1000) this.fpsBuffer.shift();
    if (now - this.lastFpsUpdate > 300) {
      this.lastFpsUpdate = now;
      this.currentFps = this.fpsBuffer.length;
    }
  },

  draw: function (player, npcs, drops, dt) {
    this._statusRingCount = 0;
    var ctx = this.ctx;
    var W = CONFIG.view.width;
    var H = CONFIG.view.height;
    var dpr = window.devicePixelRatio || 1;

    // ============================================================
    // ОЧИСТКА ФИЗИЧЕСКОГО ЭКРАНА
    // ============================================================
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // ============================================================
    // ТРАНСФОРМАЦИЯ КАМЕРЫ
    // ============================================================
    ctx.save();
    var s = this.scale * (this.userScale || 1);
    ctx.translate(this.canvas.width / 2, this.canvas.height / 2);
    ctx.scale(s, s);
    ctx.translate(-player.x, -player.y);

    // ============================================================
    // ФОН (offscreen canvas — один раз, потом drawImage)
    // ============================================================
    var runCfg = CONFIG.runs[(GameLogic.currentRun || 1) - 1];
    var bgPath = (runCfg && runCfg.bg) ? runCfg.bg : null;
    var s = this.scale * (this.userScale || 1);
    var tileSize = 256;   // 🆕 размер тайла (подставь свой)
    var halfW = (this.canvas.width / 2) / s + 100 + tileSize;   // 🆕 +tileSize запас
    var halfH = (this.canvas.height / 2) / s + 100 + tileSize;  // 🆕 +tileSize запас
    var bgX = player.x - halfW;
    var bgY = player.y - halfH;
    var bgW = Math.ceil(halfW * 2);
    var bgH = Math.ceil(halfH * 2);

    // загрузка картинки (если есть bgPath)
    if (bgPath && this._bgPath !== bgPath) {
      this._bgPath = bgPath;
      this._bgImage = new Image();
      this._bgImage.onload = function () {
        this._bgOffscreen = null;
      }.bind(this);
      this._bgImage.src = bgPath;
      this._bgOffscreen = null;
    }

    // offscreen — ОДИН РАЗ (при смене bgPath/bgW/bgH)
    var bW = Math.ceil(bgW);
    var bH = Math.ceil(bgH);
    var bgChanged = !this._bgOffscreen
      || this._bgOffscreenSrc !== bgPath
      || this._bgOffscreenW !== bW
      || this._bgOffscreenH !== bH;

    if (bgChanged) {
      this._bgOffscreen = document.createElement('canvas');
      this._bgOffscreen.width = bW;
      this._bgOffscreen.height = bH;
      var octx = this._bgOffscreen.getContext('2d');
      if (bgPath && this._bgImage && this._bgImage.complete && this._bgImage.naturalWidth > 0) {
        var pat = octx.createPattern(this._bgImage, 'repeat');
        octx.fillStyle = pat || 'hsl(220, 6%, 22%)';
      } else {
        octx.fillStyle = 'hsl(220, 6%, 22%)';
      }
      octx.fillRect(0, 0, bgW, bgH);
      this._bgOffscreenSrc = bgPath;
      this._bgOffscreenW = bW;
      this._bgOffscreenH = bH;
    }

    // 🆕 сдвиг паттерна привязан к bgX/bgY
    // при зуме (userScale) фон масштабируется
    var offX = ((bgX % tileSize) + tileSize) % tileSize;
    var offY = ((bgY % tileSize) + tileSize) % tileSize;
    ctx.drawImage(this._bgOffscreen, bgX - offX, bgY - offY);

    // ============================================================
    // safeToS (заглушка, canvas уже сдвинут)
    // ============================================================
    var safeToS = function (wx, wy) {
      return { x: wx, y: wy };
    };

    // ============================================================
    // ДРОП (сферы опыта, сердца, сундуки)
    // ============================================================
    if (drops) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // 🆕 сферы опыта — батчинг по цвету
      var orbsByColor = {};
      for (var di = 0; di < drops.length; di++) {
        var it = drops[di];
        if (it.type !== 'orb') continue;
        var c = it.color || '#fff';
        if (!orbsByColor[c]) orbsByColor[c] = [];
        orbsByColor[c].push(it);
      }
      for (var color in orbsByColor) {
        ctx.beginPath();
        ctx.fillStyle = color;
        var list = orbsByColor[color];
        for (var k = 0; k < list.length; k++) {
          var orb = list[k];
          var op = safeToS(orb.x, orb.y);
          ctx.moveTo(op.x + Math.max(1, orb.radius), op.y);
          ctx.arc(op.x, op.y, Math.max(1, orb.radius), 0, Math.PI * 2);
        }
        ctx.fill();
      }

      // 🆕 батчинг: сначала все heart, потом все chest (font — 1 раз)
      var hearts = [];
      var chests = [];
      for (var di2 = 0; di2 < drops.length; di2++) {
        var it2 = drops[di2];
        if (it2.type === 'heart') hearts.push(it2);
        else if (it2.type === 'chest') chests.push(it2);
      }

      // heart
      if (hearts.length > 0) {
        ctx.font = '14px NotoEmoji, serif';
        for (var hi = 0; hi < hearts.length; hi++) {
          var h = hearts[hi];
          var hp2 = safeToS(h.x, h.y);
          ctx.fillText('❤️', hp2.x, hp2.y);
        }
      }

      // chest
      if (chests.length > 0) {
        ctx.font = '20px NotoEmoji, serif';
        for (var ci = 0; ci < chests.length; ci++) {
          var c2 = chests[ci];
          ctx.globalAlpha = c2.alpha || 1;
          var cp2 = safeToS(c2.x, c2.y);
          ctx.fillText('🎁', cp2.x, cp2.y);
        }
      }
      ctx.globalAlpha = 1;
    }

    // ============================================================
    // СНАРЯДЫ МАГИЙ
    // ============================================================
    if (typeof MagicSystem !== 'undefined' && MagicSystem._activeEntities) {
      var projs = MagicSystem._activeEntities;
      for (var pi = 0; pi < projs.length; pi++) {
        var pr = projs[pi];
        if (!pr.isActive || pr.kind !== 'projectile') continue;
        var pp = safeToS(pr.x, pr.y);
        // 🆕 резолвер: behavior → magic → fallback
        var pSprite2 = SpriteResolver.resolve(pr.sourceKey, pr.mod);
        var spriteW = pSprite2 ? pSprite2.frameW : 32;
        var spriteH = pSprite2 ? pSprite2.frameH : 32;
        var drawnProj = pSprite2
          ? this._drawSprite(ctx, pSprite2._cacheKey, pp.x, pp.y, spriteW, spriteH, Math.atan2(pr.vy, pr.vx), 'idle')
          : false;
        if (!drawnProj) {
          ctx.beginPath();
          ctx.fillStyle = pr.color || '#fff';
          ctx.arc(pp.x, pp.y, pr.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // ============================================================
    // ЭФФЕКТЫ
    // ============================================================
    this._drawEffects(ctx, safeToS, player);

    // ============================================================
    // NPC (мобы) — единый слой: debug → HP → спрайт → fallback → статусы → метки
    // ============================================================
    if (npcs) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      var hpBarCount = 0;
      var s = this.scale * (this.userScale || 1);
      var viewHalfW = (this.canvas.width / 2) / s + 100;
      var viewHalfH = (this.canvas.height / 2) / s + 100;

      for (var i = 0; i < npcs.length; i++) {
        var n = npcs[i];
        if (Math.abs(n.x - player.x) > viewHalfW) continue;
        if (Math.abs(n.y - player.y) > viewHalfH) continue;

        var p = safeToS(n.x, n.y);
        if (!p) continue;

        var isBoss = CONFIG.enemies[n.type] && CONFIG.enemies[n.type].boss;
        var isElite = CONFIG.enemies[n.type] && CONFIG.enemies[n.type].elite;

        // 1) debug-круг (под всем)
        if (typeof DebugPanel !== 'undefined' && DebugPanel.open) {
          ctx.beginPath();
          ctx.strokeStyle = 'rgba(255,255,255,0.20)';
          ctx.lineWidth = 1;
          ctx.arc(p.x, p.y, n.radius, 0, Math.PI * 2);
          ctx.stroke();
        }

        // 2) HP-бар (halo) — под спрайтом
        var showHp = isBoss || isElite || (hpBarCount < 3);
        if (showHp && n.hp < n.maxHp) {
          if (isElite) hpBarCount++;
          var hpPct = Math.max(0, Math.min(1, n.hp / n.maxHp));
          var haloR = n.radius * 1.6;
          ctx.beginPath();
          ctx.arc(p.x, p.y, haloR, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(0,0,0,0.6)';
          ctx.lineWidth = 3;
          ctx.stroke();
          var endAngle = -Math.PI / 2 + hpPct * Math.PI * 2;
          var hpColor = hpPct < 0.25 ? '#f44336' : (hpPct < 0.5 ? '#ff9800' : '#4caf50');
          ctx.beginPath();
          ctx.arc(p.x, p.y, haloR, -Math.PI / 2, endAngle);
          ctx.strokeStyle = hpColor;
          ctx.lineWidth = 3;
          ctx.stroke();
        }

        // 3) спрайт моба (с прозрачностью при заморозке)
        var dw = n.radius * 1.8;
        var dh = n.radius * 1.8;
        var drawn = false;
        if (n.freezeTimer > 0) ctx.globalAlpha = 0.6;
        drawn = this._drawSprite(ctx, 'enemy_' + n.type, p.x, p.y, dw, dh, undefined, 'idle', n.animTime || 0);
        ctx.globalAlpha = 1;

        // 4) fallback (emoji/ascii) — только если спрайт не нарисован
        if (!drawn) {
          if (this.emojiSupported && n.emoji) {
            var size = Math.round(n.radius * 2.5 / 8) * 8;
            var fontStr = size + 'px NotoEmoji, serif';
            if (this._lastEmojiFont !== fontStr) {
              this._lastEmojiFont = fontStr;
              ctx.font = fontStr;
            }
            ctx.fillText(n.emoji, p.x, p.y);
          } else {
            ctx.font = '20px NotoEmoji, serif';
            ctx.fillStyle = n.color || '#fff';
            ctx.fillText(n.ascii || '?', p.x, p.y);
          }
        }

        // 5) круги статусов — ПОВЕРХ спрайта/emoji, для ВСЕХ мобов
        this._drawStatusRings(ctx, n, p.x, p.y);

        // 🆕 swarm — «светлеют» (полупрозрачный белый ореол)
        if (n._swarmActive) {
          ctx.fillStyle = 'rgba(255,255,200,0.25)';
          ctx.beginPath();
          ctx.arc(p.x, p.y, n.radius * 1.25, 0, Math.PI * 2);
          ctx.fill();
        }

        // 🆕 explosive — мигание (красный круг)
        if (n.modFlags && n.modFlags.indexOf('explosive') !== -1) {
          var flash = Math.sin((n._explodeFlash || 0) * 2) > 0;
          if (flash) {
            ctx.fillStyle = 'rgba(255,60,60,0.35)';
            ctx.beginPath();
            ctx.arc(p.x, p.y, n.radius * 1.3, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // 6) метки elite/boss — поверх всего
        if (isElite) {
          ctx.font = '16px NotoEmoji, serif';
          ctx.fillStyle = '#ffd700';
          ctx.fillText('👑', p.x, p.y - n.radius - 16);
        }
        if (isBoss) {
          ctx.font = '22px NotoEmoji, serif';
          ctx.fillStyle = '#ff6060';
          ctx.fillText('🐉', p.x, p.y - n.radius - 22);
        }
      }
    }

    // ============================================================
    // ОБЕЛИСКИ
    // ============================================================
    if (typeof Obelisks !== 'undefined' && Obelisks.list) {
      var nowMs = performance.now();
      for (var oi = 0; oi < Obelisks.list.length; oi++) {
        var o = Obelisks.list[oi];
        var op = safeToS(o.x, o.y);
        if (!op) continue;
        var pulse = 0.7 + 0.3 * Math.sin(nowMs / 300);
        ctx.save();
        ctx.shadowColor = o.color || '#b080ff';
        ctx.shadowBlur = 20 * pulse;
        ctx.font = '48px NotoEmoji, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(o.icon, op.x, op.y);
        ctx.restore();
        ctx.strokeStyle = o.color || '#b080ff';
        ctx.globalAlpha = pulse;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(op.x, op.y, o.radius + 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    // ============================================================
    // ПИТОМЦЫ
    // ============================================================
    if (typeof PetSystem !== 'undefined' && PetSystem.pets) {
      for (var pi2 = 0; pi2 < PetSystem.pets.length; pi2++) {
        var pet = PetSystem.pets[pi2];
        var pp2 = safeToS(pet.x, pet.y);
        if (!pp2) continue;
        var petSprite = this.spriteCache[pet.id];
        var petW = petSprite ? petSprite.frameW : 32;
        var petH = petSprite ? petSprite.frameH : 32;
        var drawnPet = this._drawSprite(ctx, pet.id, pp2.x, pp2.y, petW, petH, undefined, 'idle');
        if (!drawnPet) {
          var pc = CONFIG.pets ? CONFIG.pets.find(function (x) { return x.id === pet.id; }) : null;
          if (pc) {
            ctx.font = '22px NotoEmoji, serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(pc.icon, pp2.x, pp2.y);
          }
        }
      }
    }

    // ============================================================
    // ИГРОК
    // ============================================================
    if (player && isFinite(player.x) && isFinite(player.y)) {
      var pl = Camera.toScreen(player.x, player.y);
      // 🆕 красный градиентный круг ПОЗАДИ игрока
      if (player.invuln > 0) {
        var hurtR = player.radius * 1.3;
        var hurtGrad = ctx.createRadialGradient(pl.x, pl.y, 0, pl.x, pl.y, hurtR);
        hurtGrad.addColorStop(0, 'rgba(255,60,60,0.55)');
        hurtGrad.addColorStop(0.7, 'rgba(255,60,60,0.25)');
        hurtGrad.addColorStop(1, 'rgba(255,60,60,0)');
        ctx.beginPath();
        ctx.arc(pl.x, pl.y, hurtR, 0, Math.PI * 2);
        ctx.fillStyle = hurtGrad;
        ctx.fill();
      }
      var pdw = player.radius * 2.6;
      var pdh = player.radius * 2.6;
      var drawnPlayer = this._drawSprite(ctx, 'player', pl.x, pl.y, pdw, pdh, undefined, player.animState || 'idle');
      if (!drawnPlayer) {
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(92,204,255,0.5)';
        ctx.lineWidth = 2;
        ctx.arc(pl.x, pl.y, player.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.fillStyle = 'rgba(92,204,255,0.25)';
        ctx.arc(pl.x, pl.y, player.radius * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }

      var aura = UpgradeSystem.getStat('aura') || 0;
      if (aura > 0) {
        ctx.beginPath();
        ctx.fillStyle = 'rgba(100,150,255,0.1)';
        ctx.arc(pl.x, pl.y, aura, 0, Math.PI * 2);
        ctx.fill();
      }

      // стрелка к обелиску
      if (typeof Obelisks !== 'undefined' && Obelisks.list) {
        var pl2 = Camera.toScreen(player.x, player.y);
        for (var oi2 = 0; oi2 < Obelisks.list.length; oi2++) {
          var o2 = Obelisks.list[oi2];
          var ang2 = Math.atan2(o2.y - player.y, o2.x - player.x);
          var ax2 = pl2.x + Math.cos(ang2) * 80;
          var ay2 = pl2.y + Math.sin(ang2) * 80;
          ctx.save();
          ctx.translate(ax2, ay2);
          ctx.rotate(ang2);
          ctx.fillStyle = o2.color || '#b080ff';
          ctx.beginPath();
          ctx.moveTo(10, 0);
          ctx.lineTo(-6, -6);
          ctx.lineTo(-6, 6);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }
      // 🆕 стрелки к центрам активных ивентов (дистанция 60→100 за 2 сек, если dist > 300)
      if (typeof Events !== 'undefined' && Events.actives && Events.actives.length) {
        var plEv = Camera.toScreen(player.x, player.y);
        var nowEv = performance.now();
        for (var evi = 0; evi < Events.actives.length; evi++) {
          var evA = Events.actives[evi];
          if (!evA.data || evA.data.cx === undefined) continue;
          var evC = evA.data;
          var evDist = Math.hypot(player.x - evC.cx, player.y - evC.cy);
          if (evDist <= 300) continue;

          // дистанция 60 → 100 → 60 за 2 сек (синус)
          var phase = (nowEv % 2000) / 2000;          // 0..1
          var wave = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2); // 0..1..0
          var distEv = 60 + 40 * wave;
          var angEv = Math.atan2(evC.cy - player.y, evC.cx - player.x);
          var axEv = plEv.x + Math.cos(angEv) * distEv;
          var ayEv = plEv.y + Math.sin(angEv) * distEv;

          // alpha синхронно с дистанцией: ближе к 60 — тусклее, к 100 — ярче
          var pulseEv = wave;
          ctx.save();
          ctx.globalAlpha = 0.4 + 0.6 * pulseEv;
          ctx.translate(axEv, ayEv);
          ctx.rotate(angEv);
          ctx.fillStyle = '#ff4040';
          ctx.beginPath();
          ctx.moveTo(10, 0);
          ctx.lineTo(-6, -6);
          ctx.lineTo(-6, 6);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }
    }

    // ============================================================
    // АРЕНА БОССА
    // ============================================================
    this._drawBossArena(ctx);

    // ============================================================
    // ЦИФРЫ УРОНА
    // ============================================================
    if (typeof DamageNumbers !== 'undefined') {
      DamageNumbers.draw(ctx, safeToS);
    }

    // ============================================================
    // ВОССТАНОВЛЕНИЕ КОНТЕКСТА
    // ============================================================
    ctx.restore();
  },

  clear: function () {
    this.ctx.fillStyle = '#000';
    this.ctx.fillRect(0, 0, CONFIG.view.width, CONFIG.view.height);
  },

  // 🆕 единый диспетчер: тип рисует себя через registry[kind].draw
  _drawEffects: function (ctx, toS) {
    if (typeof MagicSystem === 'undefined') return;
    var effects = MagicSystem._activeEntities;
    var W = CONFIG.view.width;
    var H = CONFIG.view.height;
    var nowMs = performance.now();

    for (var i = 0; i < effects.length; i++) {
      var e = effects[i];
      if (!e.isActive || !e.kind) continue;
      if (e.kind === 'projectile') continue;   // снаряды рисуются в draw()

      // cull за экраном
      if (typeof e.x === 'number' && isFinite(e.x) && GameLogic.player) {
        var distToPlayer = Math.hypot(e.x - GameLogic.player.x, e.y - GameLogic.player.y);
        var viewR = Math.max(W, H) / (Renderer.scale || 1) + 200;
        if (distToPlayer > viewR) continue;
      }

      var handler = (typeof MagicTypes !== 'undefined') ? MagicTypes.registry[e.kind] : null;
      if (handler && handler.draw) {
        handler.draw(e, ctx, toS, nowMs);
      } else {
        this._drawFallback(e, ctx, toS);
      }
    }
  },

  // 🆕 fallback-рисовалка для типов без draw-хука
  _drawFallback: function (e, ctx, toS) {
    var px = 0, py = 0;
    if (typeof e.x === 'number' && isFinite(e.x)) {
      var sp = toS(e.x, e.y); px = sp.x; py = sp.y;
    } else if (GameLogic.player) {
      var spp = toS(GameLogic.player.x, GameLogic.player.y); px = spp.x; py = spp.y;
    } else return;
    var r0 = (typeof e.radius === 'number' && isFinite(e.radius) && e.radius > 0) ? e.radius : 50;
    var t = e.ttl / (e._ttlMax || 1);
    var cached = this._getGradient(r0, e.color || '#888', 0.4 * t);
    ctx.save(); ctx.translate(px, py);
    ctx.fillStyle = cached.grad;
    ctx.beginPath(); ctx.arc(0, 0, cached.radius, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },

  // ============================================================
  // МЕТОДЫ ОТРИСОВКИ ПО ТИПАМ (вызываются из MagicTypes.registry[kind].draw)
  // ============================================================

  _drawSpriteForEffect: function (e, px, py, w, h, rotate, nowMs) {
    var spr = (typeof SpriteResolver !== 'undefined')
      ? SpriteResolver.resolve(e.sourceKey, e.mod)
      : this.spriteCache['magic_' + e.sourceKey];
    if (spr && spr.img && spr.img.complete) {
      var frameIdx = this._getFrame(spr, 'idle', nowMs / 1000);
      var totalFrames = Math.floor(spr.img.width / spr.frameW);
      var sx = (frameIdx % totalFrames) * spr.frameW;
      this.ctx.save();
      this.ctx.translate(px, py);
      if (rotate !== undefined) this.ctx.rotate(rotate);
      this.ctx.drawImage(spr.img, sx, 0, spr.frameW, spr.frameH, -w / 2, -h / 2, w, h);
      this.ctx.restore();
      return true;
    }
    return false;
  },

  _effectPos: function (e, toS) {
    if (typeof e.x === 'number' && isFinite(e.x)) {
      var sp = toS(e.x, e.y); return { x: sp.x, y: sp.y };
    }
    if (GameLogic.player) {
      var spp = toS(GameLogic.player.x, GameLogic.player.y); return { x: spp.x, y: spp.y };
    }
    return null;
  },

  _drawCone: function (e, ctx, toS, nowMs) {
    var pos = this._effectPos(e, toS); if (!pos) return;
    var px = pos.x, py = pos.y;
    var coneGrad = ctx.createRadialGradient(px, py, 0, px, py, e.radius);
    coneGrad.addColorStop(0, this._alpha(e.color || '#f80', 0.7));
    coneGrad.addColorStop(0.6, this._alpha(e.color || '#f80', 0.3));
    coneGrad.addColorStop(1, this._alpha(e.color || '#f80', 0));
    var halfAngle = e.coneAngle / 2;
    var x1 = px + Math.cos(e.angle - halfAngle) * e.radius;
    var y1 = py + Math.sin(e.angle - halfAngle) * e.radius;
    var x2 = px + Math.cos(e.angle + halfAngle) * e.radius;
    var y2 = py + Math.sin(e.angle + halfAngle) * e.radius;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.closePath();
    ctx.fillStyle = coneGrad; ctx.fill();
  },

  _drawBeam: function (e, ctx, toS, nowMs) {
    var pos = this._effectPos(e, toS); if (!pos) return;
    var px = pos.x, py = pos.y;
    ctx.strokeStyle = this._alpha(e.color || '#fff', 0.9); ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px, py);
    ctx.lineTo(px + Math.cos(e.angle) * e.radius, py + Math.sin(e.angle) * e.radius); ctx.stroke();
    ctx.strokeStyle = this._alpha(e.color || '#fff', 0.3); ctx.lineWidth = 20;
    ctx.beginPath(); ctx.moveTo(px, py);
    ctx.lineTo(px + Math.cos(e.angle) * e.radius, py + Math.sin(e.angle) * e.radius); ctx.stroke();
  },

  _drawExplode: function (e, ctx, toS, nowMs) {
    var pos = this._effectPos(e, toS); if (!pos) return;
    var px = pos.x, py = pos.y;
    var r0 = e.radius || 50;
    if (this._drawSpriteForEffect(e, px, py, r0 * 2, r0 * 2, undefined, nowMs)) return;
    var t = e.ttl / (e._ttlMax || 1);
    var re = r0 * (1 + (1 - t) * 0.3);
    var cached = this._getGradient(re, e.color || '#f80', 0.6 * t);
    ctx.save(); ctx.translate(px, py);
    ctx.fillStyle = cached.grad;
    ctx.beginPath(); ctx.arc(0, 0, cached.radius, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },

  _drawNova: function (e, ctx, toS, nowMs) {
    var pos = this._effectPos(e, toS); if (!pos) return;
    var px = pos.x, py = pos.y;
    var r0 = e.radius || 50;
    if (this._drawSpriteForEffect(e, px, py, r0 * 2, r0 * 2, undefined, nowMs)) return;
    var t = e.ttl / (e._ttlMax || 1);
    var rn = r0 * (1 - (1 - t) * 0.3);
    ctx.strokeStyle = e.color || '#fff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px, py, rn, 0, Math.PI * 2); ctx.stroke();
  },

  _drawNovaGlobal: function (e, ctx, toS, nowMs) {
    var pos = this._effectPos(e, toS); if (!pos) return;
    var px = pos.x, py = pos.y;
    if (this._drawSpriteForEffect(e, px, py, 4000, 4000, undefined, nowMs)) return;
    var t = e.ttl / (e._ttlMax || 1);
    ctx.strokeStyle = this._alpha(e.color || '#fff', t); ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(px, py, e.radius || 50, 0, Math.PI * 2); ctx.stroke();
  },

  _drawBeamSweep: function (e, ctx, toS, nowMs) {
    var pos = this._effectPos(e, toS); if (!pos) return;
    var px = pos.x, py = pos.y;
    if (this._drawSpriteForEffect(e, px, py, 600, 600, e.angle, nowMs)) return;
    ctx.strokeStyle = this._alpha(e.color || '#fff', 0.6); ctx.lineWidth = 40; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px, py);
    ctx.lineTo(px + Math.cos(e.angle) * (e.radius || 300), py + Math.sin(e.angle) * (e.radius || 300)); ctx.stroke();
  },

  _drawBeamGlobal: function (e, ctx, toS, nowMs) {
    var pos = this._effectPos(e, toS); if (!pos) return;
    var px = pos.x, py = pos.y;
    if (e.followPlayer && GameLogic.player) {
      var targetA = GameLogic.player.getFacingAngle();
      e.angle = Utils.lerpAngle(e.angle, targetA, 0.1);
    }
    this._drawSpriteForEffect(e, px, py, 200, 200, e.angle, nowMs);
    ctx.strokeStyle = this._alpha(e.color || '#fff', 0.9); ctx.lineWidth = e.width || 60; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px, py);
    ctx.lineTo(px + Math.cos(e.angle) * (e.length || 4000), py + Math.sin(e.angle) * (e.length || 4000)); ctx.stroke();
  },

  _drawChain: function (e, ctx, toS, nowMs) {
    if (!e.points || e.points.length < 2) return;
    ctx.strokeStyle = e.color || '#ff0'; ctx.lineWidth = 3;
    ctx.beginPath();
    for (var ci = 0; ci < e.points.length - 1; ci++) {
      var aa = toS(e.points[ci].x, e.points[ci].y);
      var bb = toS(e.points[ci + 1].x, e.points[ci + 1].y);
      ctx.moveTo(aa.x, aa.y); ctx.lineTo(bb.x, bb.y);
    }
    ctx.stroke();
    for (var ci2 = 1; ci2 < e.points.length; ci2++) {
      var pp2 = toS(e.points[ci2].x, e.points[ci2].y);
      this._drawSpriteForEffect({ sourceKey: e.sourceKey || 'lightning_chain' }, pp2.x, pp2.y, 64, 64, undefined, nowMs);
    }
  },

  _drawZone: function (e, ctx, toS, nowMs) {
    var pos = this._effectPos(e, toS); if (!pos) return;
    var px = pos.x, py = pos.y;
    var r0 = e.radius || 50;
    var spr = (typeof SpriteResolver !== 'undefined')
      ? SpriteResolver.resolve(e.sourceKey, e.mod)
      : this.spriteCache['magic_' + e.sourceKey];
    if (spr && spr.img && spr.img.complete) {
      var frameIdx = this._getFrame(spr, 'idle', nowMs / 1000);
      var totalFrames = Math.floor(spr.img.width / spr.frameW);
      var sx = (frameIdx % totalFrames) * spr.frameW;
      ctx.save(); ctx.translate(px, py);
      ctx.drawImage(spr.img, sx, 0, spr.frameW, spr.frameH, -r0, -r0, r0 * 2, r0 * 2);
      ctx.restore();
    } else {
      var czone = this._getGradient(r0, e.color || '#888', 0.4);
      ctx.save(); ctx.translate(px, py);
      ctx.fillStyle = czone.grad;
      ctx.beginPath(); ctx.arc(0, 0, czone.radius, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  },

  _drawDelayedBurst: function (e, ctx, toS, nowMs) {
    var pos = this._effectPos(e, toS); if (!pos) return;
    var px = pos.x, py = pos.y;
    var r0 = e.radius || 50;
    if (this._drawSpriteForEffect(e, px, py, r0 * 2, r0 * 2, undefined, nowMs)) return;
    var t = e.ttl / (e._ttlMax || 1);
    var progress = 1 - t;
    ctx.strokeStyle = this._alpha(e.color || '#ff0', 0.8); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(px, py, r0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = this._alpha(e.color || '#ff0', 0.4 * progress);
    ctx.beginPath(); ctx.arc(px, py, r0 * progress, 0, Math.PI * 2); ctx.fill();
  },

  _drawBuffZone: function (e, ctx, toS, nowMs) {
    var pos = this._effectPos(e, toS); if (!pos) return;
    var px = pos.x, py = pos.y;
    var r0 = e.radius || 50;
    if (this._drawSpriteForEffect(e, px, py, r0 * 2, r0 * 2, undefined, nowMs)) return;
    var cbz = this._getGradient(r0, e.color || '#fff', 0.25);
    ctx.save(); ctx.translate(px, py);
    ctx.fillStyle = cbz.grad;
    ctx.beginPath(); ctx.arc(0, 0, cbz.radius, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },

  _drawMovingZone: function (e, ctx, toS, nowMs) {
    var pos = this._effectPos(e, toS); if (!pos) return;
    var px = pos.x, py = pos.y;
    var r0 = e.radius || 50;
    if (this._drawSpriteForEffect(e, px, py, r0 * 2, r0 * 2, undefined, nowMs)) return;
    var cmz = this._getGradient(r0, e.color || '#c080ff', 0.25);
    ctx.save(); ctx.translate(px, py);
    ctx.fillStyle = cmz.grad;
    ctx.beginPath(); ctx.arc(0, 0, cmz.radius, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },

  _drawStormGlobal: function (e, ctx, toS, nowMs) {
    var pos = this._effectPos(e, toS); if (!pos) return;
    var px = pos.x, py = pos.y;
    if (!this._drawSpriteForEffect({ sourceKey: e.sourceKey || 'lightning_storm' }, px, py, 280, 280, undefined, nowMs)) {
      ctx.strokeStyle = this._alpha(e.color || '#66f', 0.6); ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(px, py, 120, 0, Math.PI * 2); ctx.stroke();
    }
  },

  _drawStrike: function (e, ctx, toS, nowMs) {
    var pos = this._effectPos(e, toS); if (!pos) return;
    var px = pos.x, py = pos.y;
    if (!this._drawSpriteForEffect({ sourceKey: e.sourceKey || 'lightning_chain' }, px, py, 80, 80, undefined, nowMs)) {
      ctx.strokeStyle = e.color || '#ff0'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px, py - 120); ctx.lineTo(px, py); ctx.stroke();
    }
  },

  _drawAura: function (e, ctx, toS, nowMs) {
    var pos = this._effectPos(e, toS); if (!pos) return;
    var px = pos.x, py = pos.y;
    var r0 = e.radius || 50;
    if (this._drawSpriteForEffect(e, px, py, r0 * 2, r0 * 2, undefined, nowMs)) return;
    ctx.strokeStyle = this._alpha(e.color || '#f80', 0.4); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px, py, r0, 0, Math.PI * 2); ctx.stroke();
  },

  _drawMark: function (e, ctx, toS, nowMs) {
    var pos = this._effectPos(e, toS); if (!pos) return;
    var px = pos.x, py = pos.y;
    var r0 = e.radius || 50;
    var spr = (typeof SpriteResolver !== 'undefined')
      ? SpriteResolver.resolve(e.sourceKey, e.mod)
      : this.spriteCache['magic_' + e.sourceKey];
    if (spr && spr.img && spr.img.complete) {
      var frameIdx = this._getFrame(spr, 'idle', nowMs / 1000);
      var totalFrames = Math.floor(spr.img.width / spr.frameW);
      var sx = (frameIdx % totalFrames) * spr.frameW;
      ctx.save(); ctx.translate(px, py);
      var dw = r0 * 2, dh = r0 * 2;
      ctx.drawImage(spr.img, sx, 0, spr.frameW, spr.frameH, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
    } else {
      var t = e.ttl / (e._ttlMax || 1);
      ctx.strokeStyle = this._alpha(e.color || '#fff', t); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(px, py, r0, 0, Math.PI * 2); ctx.stroke();
      ctx.font = 'bold 20px serif'; ctx.textAlign = 'center'; ctx.fillStyle = e.color || '#fff';
      ctx.fillText('◎', px, py);
    }
  },

  _drawWall: function (e, ctx, toS, nowMs) {
    if (!isFinite(e.angle)) return;
    var pos = this._effectPos(e, toS); if (!pos) return;
    var px = pos.x, py = pos.y;
    var spr = (typeof SpriteResolver !== 'undefined')
      ? SpriteResolver.resolve(e.sourceKey, e.mod)
      : this.spriteCache['magic_' + e.sourceKey];
    if (spr && spr.img && spr.img.complete) {
      var frameIdx = this._getFrame(spr, 'idle', nowMs / 1000);
      var totalFrames = Math.floor(spr.img.width / spr.frameW);
      var sx = (frameIdx % totalFrames) * spr.frameW;
      ctx.save(); ctx.translate(px, py); ctx.rotate(e.angle);
      var dw = e.length || 300; var dh = spr.frameH;
      ctx.drawImage(spr.img, sx, 0, spr.frameW, spr.frameH, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
    } else {
      var cosA = Math.cos(e.angle), sinA = Math.sin(e.angle);
      var halfL = (e.length || 300) / 2;
      ctx.strokeStyle = e.color || '#f80'; ctx.lineWidth = (e.width || 24) * 0.8; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px - cosA * halfL, py - sinA * halfL);
      ctx.lineTo(px + cosA * halfL, py + sinA * halfL);
      ctx.stroke();
    }
  },

  _drawShot: function (e, ctx, toS, nowMs) {
    if (typeof e.x1 !== 'number') return;
    var sa = toS(e.x1, e.y1);
    var sb = toS(e.x2, e.y2);
    ctx.strokeStyle = e.color || '#ff0'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sa.x, sa.y); ctx.lineTo(sb.x, sb.y); ctx.stroke();
  },

  _drawResonance: function (e, ctx, toS, nowMs) {
    var pos = this._effectPos(e, toS); if (!pos) return;
    var px = pos.x, py = pos.y;
    var r0 = e.radius || 50;
    var t = e.ttl / (e._ttlMax || 1);
    var rres = r0 * (1 + (1 - t) * 0.3);
    ctx.strokeStyle = this._alpha(e.color || '#fff', t); ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(px, py, rres, 0, Math.PI * 2); ctx.stroke();
  },

  _drawBarrier: function (e, ctx, toS, nowMs) {
    var pos = this._effectPos(e, toS); if (!pos) return;
    var px = pos.x, py = pos.y;
    ctx.strokeStyle = '#ffd700'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(px, py, 30, 0, Math.PI * 2); ctx.stroke();
  },

  _drawInvisibility: function (e, ctx, toS, nowMs) {
    var pos = this._effectPos(e, toS); if (!pos) return;
    var px = pos.x, py = pos.y;
    ctx.save(); ctx.globalAlpha = 0.3;
    ctx.strokeStyle = '#aaaaaa'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px, py, 24, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  },

  _drawMagicCircle: function (e, ctx, toS, nowMs) {
    var pos = this._effectPos(e, toS); if (!pos) return;
    var px = pos.x, py = pos.y;
    var r0 = e.radius || 50;
    var mcSpr = this.spriteCache['magic_n_magic_circle'];
    if (mcSpr && mcSpr.img && mcSpr.img.complete) {
      var frameIdx = this._getFrame(mcSpr, 'idle', nowMs / 1000);
      var totalFrames = Math.floor(mcSpr.img.width / mcSpr.frameW);
      var sx = (frameIdx % totalFrames) * mcSpr.frameW;
      ctx.save(); ctx.translate(px, py);
      ctx.drawImage(mcSpr.img, sx, 0, mcSpr.frameW, mcSpr.frameH, -r0, -r0, r0 * 2, r0 * 2);
      ctx.restore();
    } else {
      ctx.strokeStyle = this._alpha(e.color || '#ffd700', 0.8); ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(px, py, r0, 0, Math.PI * 2); ctx.stroke();
    }
  },

  // 🆕 круги статусов над мобом: цвет по эффекту, один механизм
  _STATUS_RINGS: [
    { field: 'freezeTimer', color: '160,232,255', alpha: 0.30, mul: 1.30 }, // заморозка — голубой
    { field: 'burnTimer', color: '255,140,40', alpha: 0.30, mul: 1.30 }, // горение — оранжевый
    { field: 'blindTimer', color: '255,230,120', alpha: 0.30, mul: 1.30 }, // слепота — жёлтый
    { field: 'vulnerable', color: '200,120,255', alpha: 0.30, mul: 1.30 }  // уязвимость — фиолетовый
  ],

  _STATUS_RINGS: [
    { field: 'freezeTimer', color: '160,232,255', alpha: 0.30, mul: 1.30 },
    { field: 'burnTimer', color: '255,140,40', alpha: 0.30, mul: 1.30 },
    { field: 'blindTimer', color: '255,230,120', alpha: 0.30, mul: 1.30 },
    { field: 'vulnerable', color: '200,120,255', alpha: 0.30, mul: 1.30 }
  ],
  _drawStatusRings: function (ctx, n, px, py) {
    // 🆕 1 статус на моба, приоритет: freeze > burn > blind > vuln > slow
    // 🆕 лимит 15 мобов с подсветкой за кадр
    if (this._statusRingCount === undefined) this._statusRingCount = 0;
    if (this._statusRingCount >= 15) return;

    var ring = null;
    if (n.freezeTimer > 0) ring = { color: '160,232,255', alpha: 0.30, mul: 1.30 };        // freeze — приоритет 1
    else if (n.burnTimer > 0) ring = { color: '255,140,40', alpha: 0.30, mul: 1.30 };      // burn — 2
    else if (n.blindTimer > 0) ring = { color: '255,230,120', alpha: 0.30, mul: 1.30 };    // blind — 3
    else if (n.vulnerable > 0) ring = { color: '200,120,255', alpha: 0.30, mul: 1.30 };    // vuln — 4
    else if (n.slowFactor && n.slowFactor < 1) ring = { color: '120,160,255', alpha: 0.25, mul: 1.30 }; // slow — 5

    if (!ring) return;
    this._statusRingCount++;

    ctx.fillStyle = 'rgba(' + ring.color + ',' + ring.alpha + ')';
    ctx.beginPath();
    ctx.arc(px, py, n.radius * ring.mul, 0, Math.PI * 2);
    ctx.fill();
  },

  _drawCryWave: function (e, ctx, toS, nowMs) {
    var p = this._effectPos(e, toS); if (!p) return;
    var px = p.x, py = p.y;
    var half = (e.coneAngle || (30 * Math.PI / 180)) / 2;
    var r = e.radius || 0;
    if (r <= 0) return;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.arc(px, py, r, e.angle - half, e.angle + half);
    ctx.closePath();
    ctx.fillStyle = this._alpha(e.color || '#ff66cc', 0.35);   // 🆕 0.15 → 0.35
    ctx.fill();
    ctx.strokeStyle = this._alpha(e.color || '#ff66cc', 1.0);  // 🆕 0.6 → 1.0
    ctx.lineWidth = 4;                                          // 🆕 3 → 4
    ctx.stroke();
    ctx.restore();
  },

  _drawBossArena: function (ctx) {
    if (typeof BossFight === 'undefined' || !BossFight.active) return;
    if (!BossFight.arena) return;

    var a = BossFight.arena;
    var p = GameLogic.player;
    if (!p) return;

    // 🆕 реальный масштаб (scale * userScale) — как в draw()
    var s = this.scale * (this.userScale || 1);
    var viewHalfW = (this.canvas.width / 2) / s;
    var viewHalfH = (this.canvas.height / 2) / s;
    var pad = Math.max(viewHalfW, viewHalfH);   // запас (поворота камеры нет — достаточно)

    var rx = p.x - viewHalfW - pad;
    var ry = p.y - viewHalfH - pad;
    var rw = (viewHalfW * 2) + (pad * 2);
    var rh = (viewHalfH * 2) + (pad * 2);

    ctx.save();
    ctx.beginPath();
    ctx.rect(rx, ry, rw, rh);
    ctx.arc(a.x, a.y, a.radius, 0, Math.PI * 2, true);
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fill('evenodd');
    ctx.restore();

    ctx.beginPath();
    ctx.strokeStyle = 'rgba(255,80,80,0.9)';
    ctx.lineWidth = 3 / s;
    ctx.arc(a.x, a.y, a.radius, 0, Math.PI * 2);
    ctx.stroke();
  },

  _alpha: function (color, alpha) {
    if (!color) color = '#888';
    if (color.charAt(0) === '#') {
      var hex = color.slice(1);
      if (hex.length === 3) hex = hex.split('').map(function (c) { return c + c; }).join('');
      var r = parseInt(hex.substr(0, 2), 16);
      var g = parseInt(hex.substr(2, 2), 16);
      var b = parseInt(hex.substr(4, 2), 16);
      return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
    }
    return color;
  }
};
window.addEventListener('resize', function () {
  if (Renderer.canvas) {
    Renderer.canvas.width = window.innerWidth;
    Renderer.canvas.height = window.innerHeight;
    CONFIG.view.width = Renderer.canvas.width;
    CONFIG.view.height = Renderer.canvas.height;
  }
});