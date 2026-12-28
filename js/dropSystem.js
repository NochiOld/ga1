/* ============================================================
   DROPSYSTEM.JS — дроп через единый Pool.
   🛡️ защита от NaN, от деспавна в момент gameOver.
   🆕 items теперь ссылка на Pool.getActive('drop').
   ============================================================ */
var DropSystem = {
  items: [],            // 🆕 ссылка на активные слоты пула
  fadeTimer: 60,
  MAX_ITEMS: 800,
  DESPAWN_DIST: 1200,

  init: function () {
    if (!Pool._pools.drop) {
      Pool.register('drop', this.MAX_ITEMS, function () { return {}; });
    } else {
      Pool.reset('drop');
    }
    this.items = Pool.getActive('drop');
    this.fadeTimer = 60;
  },

  rollDrop: function (npc) {
    if (!npc) return;
    // 🆕 клоны / мобы с drop='none' не дают дроп
    if (npc._drop === 'none') return;
    if (Pool.getActive('drop').length >= this.MAX_ITEMS) return;
    var luckMul = 1 + (UpgradeSystem.getStat('luck') || 0);

    // элита → сундук
    if (npc.type && CONFIG.enemies[npc.type] && CONFIG.enemies[npc.type].elite) {
      var chest = Pool.acquire('drop');
      if (!chest) return;
      chest.type = 'chest';
      chest.x = npc.x;
      chest.y = npc.y;
      chest.radius = 12;
      chest.color = '#ffd700';
      return;
    }

    // босс → 10 giant-орбов + сердце
    if (npc.type === 'boss') {
      for (var i = 0; i < 10; i++) {
        this._spawnOrb(npc.x + Utils.rand(-30, 30), npc.y + Utils.rand(-30, 30), 'giant');
      }
      var heart = Pool.acquire('drop');
      if (heart) {
        heart.type = 'heart';
        heart.x = npc.x;
        heart.y = npc.y + 20;
        heart.radius = 8;
        heart.color = '#ff4040';
      }
      return;
    }

    // обычный дроп
    var r = Math.random();
    if (r < 0.005 * luckMul) this._spawnOrb(npc.x, npc.y, 'giant');
    else if (r < 0.04 * luckMul) this._spawnOrb(npc.x, npc.y, 'large');
    else if (r < 0.22 * luckMul) this._spawnOrb(npc.x, npc.y, 'medium');
    else this._spawnOrb(npc.x, npc.y, 'small');

    // шанс на сердце
    if (Math.random() < 0.03 * luckMul) {
      var h = Pool.acquire('drop');
      if (h) {
        h.type = 'heart';
        h.x = npc.x + Utils.rand(-10, 10);
        h.y = npc.y + Utils.rand(-10, 10);
        h.radius = 6;
        h.color = '#ff4040';
      }
    }
  },

  _spawnOrb: function (x, y, size) {
    if (!isFinite(y)) return;
    var cfg = CONFIG.xp[size];
    if (!cfg) return;
    var slot = Pool.acquire('drop');
    if (!slot) return;
    slot.type = 'orb';
    slot.size = size;
    slot.x = x;
    slot.y = y;
    slot.radius = cfg.radius;
    slot.color = cfg.color;
    slot.value = cfg.value;
    slot.fadeTimer = 60;
    slot.alpha = 1;
    slot.fading = false;
  },

  update: function (dt, player) {
    if (!isFinite(player.y)) return;
    var pr = 100 * (1 + (UpgradeSystem.getStat('pickupRange') || 0) + (ArtifactSystem.getStat('pickupRange') || 0));
    if (typeof UI !== 'undefined' && isFinite(UI.collectBonus)) pr += UI.collectBonus;
    var list = Pool.getActive('drop').slice();
    for (var j = 0; j < list.length; j++) {
      var it = list[j];
      if (!it.isActive) continue;
      if (it.fadeTimer === undefined) it.fadeTimer = 60;
      if (it.alpha === undefined) it.alpha = 1;
      it.fadeTimer -= dt;
      if (it.fadeTimer <= 0 && !it.fading) {
        it.fading = true;
      }
      if (it.fading) {
        it.alpha -= dt * 1.5;
        if (it.alpha <= 0) {
          Pool.release('drop', it);
          continue;
        }
      }
      var d = Utils.dist(it.x, it.y, player.x, player.y);
      var minSide = Math.min(CONFIG.view.width, CONFIG.view.height);
      var maxDist = minSide * 3;
      if (d > maxDist) { Pool.release('drop', it); continue; }
      if (!isFinite(d)) { Pool.release('drop', it); continue; }
      if (d < pr * 0.6 && d > 0.5) {
        var dx = player.x - it.x;
        var dy = player.y - it.y;
        var len = Math.hypot(dx, dy) || 1;
        it.x += (dx / len) * 400 * dt;
        it.y += (dy / len) * 400 * dt;
      }
      if (Utils.dist(it.x, it.y, player.x, player.y) < player.radius + it.radius + 6) {
        this._pickup(it, player);
        Pool.release('drop', it);
      }
    }
  },

  collectAll: function (player) {
    if (!player) return;
    var list = Pool.getActive('drop').slice();
    var n = 0;
    for (var i = 0; i < list.length; i++) {
      this._pickup(list[i], player);
      Pool.release('drop', list[i]);
      n++;
    }
    if (n > 0) UI.toast(Lang.t('toast_collect') + n);
  },

  _pickup: function (it, player) {
    if (!it) return;
    if (it.type === 'orb') {
      XPSystem.addXp(it.value);
    } else if (it.type === 'heart') {
      player.hp = Math.min(player.maxHp, player.hp + 25);
    } else if (it.type === 'chest') {
      var art = ArtifactSystem.rollArtifact();
      if (art && art.isBag) {
        // 🆕 сумка
        var bagGold = { common: 20, rare: 50, epic: 120, legendary: 300 };
        var bagName = {
          common: Lang.t('bag_common'),
          rare: Lang.t('bag_rare'),
          epic: Lang.t('bag_epic'),
          legendary: Lang.t('bag_legendary')
        };
        player.coins += bagGold[art.rarity] || 50;
        player.bags = player.bags || { common: 0, rare: 0, epic: 0, legendary: 0 };
        player.bags[art.rarity] = (player.bags[art.rarity] || 0) + 1;
        UI.toast(Lang.t('toast_bag') + bagName[art.rarity] + ' +' + bagGold[art.rarity] + '💰');
      } else if (art) {
        UI.toast(Lang.t('toast_artifact') + Lang.t('artifacts', art.id));
      } else {
        player.coins += 50;
        UI.toast(Lang.t('toast_artifact_full'));
      }
    }
  }
};