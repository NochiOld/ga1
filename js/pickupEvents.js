var PickupEvents = {
  // при подборе дропа — 30% шанс события
  onPickup: function (player) {
    if (Math.random() > 0.3) return;
    var roll = Math.floor(Math.random() * 4);
    if (roll === 0) this.spawnChampions(player);
    else if (roll === 1) this.spawnOrbs(player);
    else if (roll === 2) this.spawnBosses(player);
    else if (roll === 3) this.giveArtifact();
  },
  spawnChampions: function (player) {
    var count = 10 + Math.floor(Math.random() * 11);
    var r = 300 + Math.random() * 400;
    for (var i = 0; i < count; i++) {
      var ang = (i / count) * Math.PI * 2;
      var type = Math.random() < 0.5 ? 'clone_elite1' : 'clone_elite2';
      var sx = player.x + Math.cos(ang) * r;
      var sy = player.y + Math.sin(ang) * r;
      NpcManager.spawnAt(type, sx, sy, { ai: 'chase' });
    }
    UI.toast(Lang.t('toast_pickup_champions'));
  },
  spawnOrbs: function (player) {
    var count = 10 + Math.floor(Math.random() * 6);   // 10–15
    for (var i = 0; i < count; i++) {
      var ang = Math.random() * Math.PI * 2;
      var r = 50 + Math.random() * 150;
      DropSystem._spawnOrb(player.x + Math.cos(ang) * r, player.y + Math.sin(ang) * r, 'medium');
    }
    player.coins += 100;
    UI.toast(Lang.t('toast_pickup_orbs'));
  },
  spawnBosses: function (player) {
    var count = 5;
    var r = 200;
    for (var i = 0; i < count; i++) {
      var ang = (i / count) * Math.PI * 2;
      var bx = player.x + Math.cos(ang) * r;
      var by = player.y + Math.sin(ang) * r;
      NpcManager.spawnAt('clone_boss', bx, by, {
        ai: 'chase',
        hpMul: 3,
        dmgMul: 2
      });
    }
    UI.toast(Lang.t('toast_pickup_bosses'));
  },
  giveArtifact: function () {
    var arts = CONFIG.artifacts.filter(function (a) { return !ArtifactSystem.owned.includes(a.id); });
    if (!arts.length) return;
    var choices = [];
    for (var i = 0; i < 3 && arts.length > 0; i++) {
      var idx = Math.floor(Math.random() * arts.length);
      choices.push(arts.splice(idx, 1)[0]);
    }
    // показать 3 карточки (UI)
    UI.openArtifactChoice(choices);
  }
};