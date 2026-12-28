/* ============================================================
   BOSSEFIGHT.JS — боссфайт с ареной и несколькими боссами.
   🔒 арена: круг радиуса 450 вокруг игрока.
   👑 количество боссов растёт: 1 → 2 → 3.
   ============================================================ */
var BossFight = {
  active: false,
  killsNeeded: 100,
  killsDone: 0,
  startElapsed: 0,
  arena: null,          // { x, y, radius }
  bossCount: 0,         // сколько боссов было заспавнено
  bossKillsNeeded: 0,   // сколько боссов надо убить

  init: function () {
    this.active = false;
    this.killsDone = 0;
    this.startElapsed = 0;
    this.arena = null;
    this.bossCount = 0;
    this.bossKillsNeeded = 0;
    if (typeof NpcManager !== 'undefined') NpcManager.exitBossMode();
  },

  start: function (elapsed, bossIndex) {
    if (this.active) return;
    this.active = true;
    // 🆕 музыка босса
    AudioManager.playMusic('assets/music/boss.ogg');
    if (typeof LevelSystem !== 'undefined') LevelSystem.bossFightCount++;   // 🆕
    this.killsDone = 0;
    this.startElapsed = elapsed;

    // 👑 количество боссов растёт
    bossIndex = bossIndex || 0;
    var count = 1;
    if (bossIndex >= 1) count = 2;
    if (bossIndex >= 3) count = 3;
    this.bossCount = count;
    this.bossKillsNeeded = count;

    // 🔒 арена вокруг игрока
    var p = GameLogic.player;
    this.arena = {
      x: p.x,
      y: p.y,
      radius: 450
    };

    // 📈 сложность боссфайта: 100 убийств + N боссов
    this.killsNeeded = 100 + count * 20;
    // 💾 сохраняем перед боссом
    SaveSystem.saveCheckpoint('before_boss');

    UI.toast(Lang.t('toast_bossfight'));

    // 🔒 включаем режим босса
    NpcManager.enterBossMode();

    // спавним боссов
    NpcManager.spawnBosses(p, count);
  },

  // 🆕 clamp в арену (босс / игрок) — единая функция
  _clampToArena: function (obj) {
    if (!this.active || !this.arena) return;
    var ar = this.arena;
    var dx = obj.x - ar.x, dy = obj.y - ar.y;
    var d = Math.hypot(dx, dy);
    var maxD = ar.radius - (obj.radius || 0);
    if (d > maxD && d > 0.01) {
      obj.x = ar.x + (dx / d) * maxD;
      obj.y = ar.y + (dy / d) * maxD;
    }
  },

  // 🆕 таймаут боссфайта — если босс не убит за 180 сек — засчитать «ушёл»
  update: function (dt) {
    if (!this.active) return;
    this.elapsed = (this.elapsed || 0) + dt;
    if (this.elapsed >= 180) {
      this.bossKillsNeeded = 0;
      if (this.killsDone >= this.killsNeeded) this.finish();
    }
  },

  // 🆕 босс исчез (despawn) — засчитать
  onBossDespawn: function (npc) {
    if (!this.active) return;
    if (npc && npc.type === 'boss' && this.bossKillsNeeded > 0) {
      this.bossKillsNeeded--;
      if (this.bossKillsNeeded <= 0 && this.killsDone >= this.killsNeeded) this.finish();
    }
  },

  onKill: function (npc) {
    if (!this.active) return;
    // считаем убийства
    this.killsDone++;
    // отдельно считаем боссов
    if (npc && npc.type === 'boss') {
      this.bossKillsNeeded--;
    }
    // победа: и убийств хватает, и боссы убиты
    if (this.bossKillsNeeded <= 0 && this.killsDone >= this.killsNeeded) this.finish();
  },

  finish: function () {
    this.active = false;
    // 🆕 вернуть музыку биома
    var runCfg = CONFIG.runs[(GameLogic.currentRun || 1) - 1];
    if (runCfg && runCfg.music) {
      AudioManager.playMusic(runCfg.music);
    } else {
      AudioManager.stopMusic();
    }
    this.arena = null;
    NpcManager.exitBossMode();
    var bossIndexBefore = LevelSystem.bossFightCount - 1;
    var unlockAtBossIndex = CONFIG.bossFight.unlockAtBoss - 1;   // 🆕 4-й босс = 3 (0-based)
    var curRun = (GameLogic.currentRun || 1);
    var nextRun = curRun + 1;
    var maxRun = CONFIG.runs.length;
    if (LevelSystem.bossFightCount >= CONFIG.bossFight.finalBossCount) {
      UI.toast(Lang.t('toast_final_all_bosses'));
      if (GameLogic.player) {
        GameLogic.player.coins += 2000;
        GameLogic.player.bossReward = (GameLogic.player.bossReward || 0) + 2000;
      }
      SaveSystem.saveCheckpoint('final_win', { totalCoins: SaveSystem.load().totalCoins + 2000 });
      GameLogic.gameOver(true);
      return;
    }

    UI.toast(Lang.t('toast_boss_cleared'));
    if (GameLogic.player) {
      GameLogic.player.coins += 200;
      GameLogic.player.bossReward = (GameLogic.player.bossReward || 0) + 200;
    }
    var isFourthBoss = (bossIndexBefore === unlockAtBossIndex);
    var save = SaveSystem.load();
    var currentUnlocked = save.unlockedRuns || 1;

    if (isFourthBoss && nextRun <= maxRun) {
      if (currentUnlocked < nextRun) {
        SaveSystem.saveCheckpoint('after_boss', {
          unlockedRuns: nextRun,
          totalCoins: (save.totalCoins || 0) + 200
        });
      } else {
        SaveSystem.saveCheckpoint('after_boss', {
          totalCoins: (save.totalCoins || 0) + 200
        });
      }
    } else {
      SaveSystem.saveCheckpoint('after_boss', {
        totalCoins: (save.totalCoins || 0) + 200
      });
    }
    if (curRun === maxRun && isFourthBoss) {
      UI.toast(Lang.t('toast_final'));
      GameLogic.gameOver(true);
    }
  },

  getProgress: function () {
    if (!this.active) return 0;
    // прогресс = убийства + боссы
    var totalNeed = this.killsNeeded + this.bossCount;
    var totalDone = this.killsDone + (this.bossCount - Math.max(0, this.bossKillsNeeded));
    return Math.min(1, totalDone / totalNeed);
  },

  getBossKillsLeft: function () {
    return Math.max(0, this.bossKillsNeeded);
  }
};