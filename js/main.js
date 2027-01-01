/* ============================================================
   MAIN.JS — цикл.
   🐛 правильный try/catch в loop
   ============================================================ */
var GameLogic = {
  player: null, isRunning: true, isDead: false, lastTime: 0, started: false,
  _resumeAt: 0,
  currentRun: 1,
  _deathTimer: 0,        // 🆕 таймер смерти (0 = не умираем)
  _deathDuration: 8,     // 🆕 всего 8с до экрана
  _deathSlow: 4,         // 🆕 за 4с timeScale 1→0
  _deathCamFrom: 1,      // 🆕 начальный userScale
  _deathCamTo: 3,        // 🆕 конечный userScale (x3)

  init: function () {
    try {
      if (typeof DataLoader !== 'undefined') DataLoader.loadAll();
      Renderer.init();
      Input.init(Renderer.canvas);
      AudioManager.init();
      // 🆕 если SDK уже готов — подписаться (иначе AudioManager.init сам)
      if (typeof ysdk !== 'undefined' && ysdk.on) {
        // AudioManager.init уже подписался (если ysdk был)
      }
      Camera.init();
      NpcManager.init();
      MagicSystem.init();
      ResonanceSystem.init();
      ArtifactSystem.init();
      PetSystem.init();
      XPSystem.init();
      UpgradeSystem.init();
      UpgradeSystem.loadFromSave();
      DropSystem.init();
      BossFight.init();
      LevelSystem.init();
      if (typeof Events !== 'undefined') Events.init();
      if (typeof Statistics !== 'undefined' && Statistics.init) Statistics.init();
      if (typeof DebugPanel !== 'undefined' && DebugPanel.init) DebugPanel.init();
      if (typeof Obelisks !== 'undefined') Obelisks.init();
      UI.init();
      this.player = new Player(0, 0);
      UpgradeSystem._applyToPlayer();
      UI.openStartScreen();
      this.lastTime = performance.now();
      requestAnimationFrame(this.loop.bind(this));
      var save = SaveSystem.load();
      Renderer.userScale = save.cameraScale || 1;
      document.documentElement.style.setProperty('--ui-scale', save.uiScale || 1);
    } catch (err) {
      this._showFatal(err);
    }
  },

  _showFatal: function (err) {
    console.error('FATAL:', err);
    var div = document.createElement('div');
    div.style.cssText = 'position:fixed;inset:0;background:#200;color:#f88;padding:20px;z-index:9999;overflow:auto';
    div.innerHTML = '<h2>❌ Error</h2><pre style="color:#fff;white-space:pre-wrap">' +
      ((err && err.stack) || err) + '</pre>';
    document.body.appendChild(div);
  },

  resetRunState: function (runId) {
    // 🆕 fallback: runId → this.currentRun → 1
    runId = runId || this.currentRun || 1;
    var save = SaveSystem.load();
    var unlocked = save.unlockedRuns || 1;
    if (runId > unlocked) runId = unlocked;
    if (runId < 1) runId = 1;
    this.currentRun = runId;
    // --- player ---
    if (this.player) {
      this.player.x = 0;
      this.player.y = 0;
      this.player.coins = 0;
      this.player.kills = 0;
      this.player.killCoins = 0;
      this.player.totalDamageDealt = 0;
      this.player.invuln = 0;
      this.player.shield = 0;
      this.player.hasBarrier = false;
      this.player.barrierCount = 0;
      this.player.invisible = false;
      this.player.bags = { common: 0, rare: 0, epic: 0, legendary: 0 };
      this.player.bossReward = 0;
    }

    // --- системы ---
    NpcManager.init();
    MagicSystem.init();
    ResonanceSystem.init();
    ArtifactSystem.init();
    PetSystem.init();
    XPSystem.init();
    UpgradeSystem.init();          // сбрасывает shopLevels + runLevels
    UpgradeSystem.loadFromSave(); // восстанавливает shopLevels из сейва
    DropSystem.init();
    BossFight.init();
    LevelSystem.init();           // сбрасывает elapsed, bossFightCount, bossesLeft
    DamageNumbers.init();
    if (typeof Statistics !== 'undefined' && Statistics.init) Statistics.init();
    if (typeof Events !== 'undefined') Events.init();
    if (typeof Obelisks !== 'undefined') Obelisks.init();

    // --- зависимости от забега ---
    NpcManager.setLevel(0);
    UpgradeSystem._applyToPlayer();

    // --- player.hp = max (после _applyToPlayer) ---
    if (this.player) this.player.hp = this.player.maxHp;

    // --- флаги ---
    this.started = true;
    this.isDead = false;
    this.isRunning = true;
    this._resumeAt = 0;
    this.lastTime = performance.now();

    // --- UI ---
    document.body.classList.add('ingame');
    document.body.classList.remove('paused', 'gameover', 'levelup', 'dying');
  },

  startLevel: function (magicId) {
    this._keepLastFrame = false;
    UI.closeAll('run');
    this.resetRunState();
    // 🆕 музыка биома
    var runCfg = CONFIG.runs[(this.currentRun || 1) - 1];
    if (runCfg && runCfg.music) {
      AudioManager.playMusic(runCfg.music);
    } else {
      AudioManager.stopMusic();
    }
    if (magicId && CONFIG.magics[magicId]) MagicSystem.addMagic(magicId);
    UpgradeSystem._applyToPlayer();
    this.player.hp = this.player.maxHp;
    this.lastTime = performance.now();
  },

  onKill: function (npc, totalDamage) {
    if (!npc || !npc.alive) return;
    // 🆕 explosive — взрыв при смерти (бьёт игрока)
    if (npc.modFlags && npc.modFlags.indexOf('explosive') !== -1) {
      var exR = 100;
      var exDmg = 20;
      if (GameLogic.player && Utils.dist(GameLogic.player.x, GameLogic.player.y, npc.x, npc.y) <= exR) {
        GameLogic.player.hurt(exDmg);
      }
      if (typeof MagicSystem !== 'undefined') {
        MagicSystem.spawn('explode', { x: npc.x, y: npc.y, radius: exR, ttl: 0.4, color: '#ff8800', sourceKey: npc.type });
      }
    }
    // 🆕 spor — спорница (зона SLW) при смерти
    if (npc.modFlags && npc.modFlags.indexOf('spor') !== -1) {
      if (typeof MagicSystem !== 'undefined') {
        MagicSystem.spawn('zone', {
          x: npc.x, y: npc.y, radius: 100, ttl: 3.0,
          tickInterval: 0.5, color: '#7a5cff', damage: 0,
          sourceKey: npc.type, effectData: [{ code: 'SLW', val: 30 }]
        });
      }
    }
    npc.state = 'dying';   // 🛡️ помечаем «умирает», update() уже не двигает
    npc.isActive = false;  // для рендера/статистики — мёртв
    this.player.kills++;
    if (typeof XPSystem !== 'undefined' && XPSystem.addXp) XPSystem.addXp(1);
    if (typeof Statistics !== 'undefined' && Statistics.addKill) Statistics.addKill(npc, totalDamage || npc.maxHp);
    DropSystem.rollDrop(npc);
    if (BossFight.active) BossFight.onKill(npc);
    if (this.player.kills % 20 === 0) {
      this.player.coins += 1 + (UpgradeSystem.getStat('coinBonus') || 0);
    }
    // 🛡️ освобождаем слот сразу
    if (typeof Pool !== 'undefined') Pool.release('npc', npc);
  },

  loop: function (now) {
    try {
      var dt = Math.min((now - this.lastTime) / 1000, 0.05);
      this.lastTime = now;

      // 🆕 смерть: плавное замедление
      if (this._deathTimer > 0) {
        this._deathTimer -= dt;
        var t = Math.max(0, Math.min(1, 1 - this._deathTimer / this._deathDuration));
        // timeScale: 1 → 0 за _deathSlow секунд
        var slowT = Math.min(1, t * this._deathDuration / this._deathSlow);
        var timeScale = 1 - slowT;
        dt *= timeScale;

        // 🆕 камера: userScale от _deathCamFrom до _deathCamTo
        Renderer.userScale = this._deathCamFrom + (this._deathCamTo - this._deathCamFrom) * t;

        // 🆕 через _deathDuration — экран gameover
        if (this._deathTimer <= 0) {
          Renderer.userScale = this._deathCamFrom;   // вернуть зум
          this._deathTimer = 0;
          this._showGameOver();
        }
      }
      Renderer.updateFps(now);

      var alive = true;
      if (this._resumeAt > 0 && now < this._resumeAt) alive = false;
      else if (this._resumeAt > 0 && now >= this._resumeAt) this._resumeAt = 0;

      if (AudioManager._sdkPaused) {
        // 🆕 SDK-пауза (реклама, сворачивание) — не обновлять геймплей
        Renderer.draw(this.player, NpcManager.getActive(), DropSystem.items, dt);
        requestAnimationFrame(this.loop.bind(this));
        return;
      }

      if (this.isRunning && !this.isDead && this.started && alive) {
        this.player.update(dt, Input);
        Camera.follow(this.player, dt);
        LevelSystem.update(dt, this.player);
        if (typeof BossFight !== 'undefined') BossFight.update(dt);
        Events.update(dt);
        NpcManager.updateMoveDir(Input.getMove(), dt);
        NpcManager.update(dt, this.player, LevelSystem.difficulty);
        MagicSystem.update(dt, this.player);
        ResonanceSystem.update(dt);
        PetSystem.update(dt, this.player);
        DropSystem.update(dt, this.player);
        if (typeof Obelisks !== 'undefined') Obelisks.update(dt, this.player);
        var npcs = NpcManager.getActive();
        for (var i = 0; i < npcs.length; i++) {
          var n = npcs[i];
          var dx = n.x - this.player.x;
          var dy = n.y - this.player.y;
          var dist = Math.hypot(dx, dy) || 0.001;
          var minDist = this.player.radius + n.radius;
          if (dist < minDist) {
            var overlap = minDist - dist;
            var pushX = (dx / dist) * overlap * 0.6;
            var pushY = (dy / dist) * overlap * 0.6;
            this.player.x -= pushX;
            this.player.y -= pushY;
            if (n.blindTimer > 0 && Math.random() < 0.10) {
              n.blindTimer -= 0.2;
            } else {
              this.player.hurt(n.damage);
            }
          }
        }
        if (this.player.hp <= 0) {
          var second = (UpgradeSystem.getStat('secondLife') || 0) + (ArtifactSystem.getStat('secondLife') || 0);
          if (second > 0 && Math.random() < second) {
            this.player.hp = this.player.maxHp * 0.5;
            this.player.invuln = 2;
          } else {
            // 🆕 не сразу gameOver, а таймер смерти
            if (this._deathTimer <= 0) {
              this._deathTimer = this._deathDuration;
              this._deathCamFrom = Renderer.userScale;
              this.isRunning = false;   // 🆕 стоп логики
              this.started = true;      // 🆕 но рендер продолжается
              document.body.classList.add('dying');
            }
          }
        }
      }
      if (this.isRunning && alive) {
        UI.update(this.player);
        if (typeof DebugPanel !== 'undefined' && DebugPanel.open && DebugPanel._refresh) DebugPanel._refresh();
      }
      if (this.started || this._keepLastFrame) {
        Renderer.draw(this.player, NpcManager.getActive(), DropSystem.items, dt);
      } else {
        Renderer.clear();
      }
    } catch (err) {
      console.error('LOOP ERROR:', err);
    }
    requestAnimationFrame(this.loop.bind(this));
  },

  _showGameOver: function () {
    document.body.classList.remove('dying');
    this.gameOver(false);
  },

  resetRun: function () {
    this._keepLastFrame = false;
    this.resetRunState();
    this.started = false;
    this.isRunning = false;
    this.isDead = false;
    this._lastBarrierHit = 0;
    document.body.classList.remove('ingame', 'paused', 'gameover', 'levelup', 'dying');
  },

  gameOver: function (won) {
    if (typeof AudioManager !== 'undefined') AudioManager.stopMusic();
    // 1. сохранить итоги ДО сброса
    var summary = {
      kills: this.player ? this.player.kills : 0,
      coins: this.player ? this.player.coins : 0,
      level: (typeof XPSystem !== 'undefined') ? XPSystem.level : 1,
      time: (typeof LevelSystem !== 'undefined') ? Math.floor(LevelSystem.getTime()) : 0,
      totalDamage: this.player ? this.player.totalDamageDealt : 0,
      damage: this.player ? this.player.damage : 0,
      critChance: this.player ? this.player.critChance : 0,
      critDmg: this.player ? this.player.critDmg : 0,
      maxHp: this.player ? this.player.maxHp : 0,
      speed: this.player ? this.player.speed : 0,
      kd: this.player ? this.player.kd : 0,
      duration: this.player ? this.player.duration : 0,
      radiusStat: this.player ? this.player.radiusStat : 0,
      sums: {
        damage: (UpgradeSystem.getStat('damage') || 0) + (ArtifactSystem.getStat('damage') || 0),
        critChance: (UpgradeSystem.getStat('critChance') || 0) + (ArtifactSystem.getStat('critChance') || 0),
        critDmg: (UpgradeSystem.getStat('critDmg') || 0) + (ArtifactSystem.getStat('critDmg') || 0),
        maxHp: (UpgradeSystem.getStat('maxHp') || 0) + (ArtifactSystem.getStat('maxHp') || 0),
        moveSpeed: (UpgradeSystem.getStat('moveSpeed') || 0) + (ArtifactSystem.getStat('moveSpeed') || 0),
        cdMul: (UpgradeSystem.getStat('cdMul') || 0) + (ArtifactSystem.getStat('cdMul') || 0),
        areaDur: (UpgradeSystem.getStat('areaDur') || 0) + (ArtifactSystem.getStat('areaDur') || 0),
        areaRad: (UpgradeSystem.getStat('areaRad') || 0) + (ArtifactSystem.getStat('areaRad') || 0)
      },
      artifacts: (typeof ArtifactSystem !== 'undefined') ? ArtifactSystem.getAll().slice() : [],
      magics: (typeof MagicSystem !== 'undefined') ? MagicSystem.ownedMagics.slice() : []
    };

    // 2. записать в сейв (totalCoins += player.coins)
    SaveSystem.saveRunEnd('gameover');

    // 3. записать в рейтинг
    var scores = JSON.parse(localStorage.getItem('ms2_scores') || '[]');
    scores.push({ kills: summary.kills, coins: summary.coins, level: summary.level, time: summary.time, won: won });
    localStorage.setItem('ms2_scores', JSON.stringify(scores.slice(-20)));

    // 4. остановить игру
    this.isDead = true;
    this.started = false;
    this.isRunning = false;
    this._resumeAt = 0;

    // 5. убрать всё с экрана
    document.body.classList.remove('ingame');
    UI.closeAll('gameover');
    UpgradeSystem.clearRunLevels();
    // 6. сбросить всё
    this.resetRun();
    // 🆕 ПОСЛЕ resetRun (иначе resetRun сбросит флаг) — оставить последний кадр
    this._keepLastFrame = true;

    // 7. показать панель проигрыша с сохранёнными данными
    UI._openPauseScreen('gameover', summary);
  },
};

window.addEventListener('load', function () {
  // 🆕 регистрируем update/draw/onRelease после загрузки всех скриптов (включая renderer.js)
  if (typeof MagicTypes !== 'undefined' && MagicTypes.registerHooks) {
    MagicTypes.registerHooks();
  }
  GameLogic.init();
});