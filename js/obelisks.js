var Obelisks = {
  list: [],
  spawnTimer: 0,
  init: function () {
    this.list = [];
    this.spawnTimer = 60;   // первый через 60 сек
  },

  update: function (dt, player) {
    var bossActive = (typeof BossFight !== 'undefined' && BossFight.active);
    if (bossActive) {
      for (var i = 0; i < this.list.length; i++) {
        this.list[i].timer = 45;
      }
      return;
    }
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = CONFIG.obelisks.spawnInterval;
      this.spawn(player);
    }
    for (var i = this.list.length - 1; i >= 0; i--) {
      var o = this.list[i];
      o.timer -= dt;
      if (o.timer <= 0) {
        this.list.splice(i, 1);
        continue;
      }
      if (Utils.dist(o.x, o.y, player.x, player.y) < player.radius + o.radius) {
        this.pickup(o, player);
        this.list.splice(i, 1);
      }
    }
  },
  
  spawn: function (player) {
    var cfg = CONFIG.obelisks;
    var ang = Math.random() * Math.PI * 2;
    var dist = cfg.minDist + Math.random() * (cfg.maxDist - cfg.minDist);
    var x = player.x + Math.cos(ang) * dist;
    var y = player.y + Math.sin(ang) * dist;
    this.list.push({ x: x, y: y, radius: cfg.radius, color: cfg.color, icon: cfg.icon, timer: 45 });
    UI.toast(Lang.t('toast_obelisk_spawn'));
  },
  pickup: function (o, player) {
    UI.toast(Lang.t('toast_obelisk_pickup'));
    if (typeof PickupEvents !== 'undefined') {
      var roll = Math.floor(Math.random() * 4);
      if (roll === 0) PickupEvents.spawnChampions(player);
      else if (roll === 1) PickupEvents.spawnOrbs(player);
      else if (roll === 2) PickupEvents.spawnBosses(player);
      else if (roll === 3) PickupEvents.giveArtifact();
    }
  }
};