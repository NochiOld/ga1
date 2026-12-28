/* ============================================================
   DEBUG.JS — DebugPanel + Statistics.
   🆕 ползунок скорости врагов (mobSpeedMul).
   ============================================================ */
var Statistics = {
  magicDamage: {}, lastKills: [], MAX_LAST_KILLS: 10,
  init: function () {
    this.magicDamage = {}; this.lastKills = [];
    for (var k in CONFIG.magics) this.magicDamage[k] = 0;
  },
  addMagicDamage: function (id, dmg) {
    if (!id || !isFinite(dmg)) return;
    if (this.magicDamage[id] === undefined) this.magicDamage[id] = 0;
    this.magicDamage[id] += dmg;
  },
  addKill: function (npc, totalDamage) {
    this.lastKills.unshift({
      type: npc.type || '?', emoji: npc.emoji || '?',
      hp: Math.ceil(npc.maxHp || 0), damage: Math.ceil(totalDamage || 0)
    });
    if (this.lastKills.length > this.MAX_LAST_KILLS) this.lastKills.pop();
  },
  renderHTML: function () {
    var h = '';
    h += '<div class="stats-box" style="flex:1"><b>Последние 10 убийств</b><br>';
    if (!this.lastKills.length) h += '<span style="color:#666">—</span>';
    else for (var i = 0; i < this.lastKills.length; i++) {
      var k = this.lastKills[i];
      h += (k.emoji||'?') + ' ' + k.type + ' | HP ' + k.hp + ' | dmg ' + k.damage + '<br>';
    }
    h += '</div><div class="stats-box" style="flex:1"><b>Урон по заклинаниям</b><br>';
    var self = this;
    var sorted = Object.keys(this.magicDamage).filter(function(k){ return self.magicDamage[k] > 0; })
      .sort(function(a,b){ return self.magicDamage[b]-self.magicDamage[a]; });
    if (!sorted.length) h += '<span style="color:#666">—</span>';
    else for (var s = 0; s < sorted.length; s++) {
      var key = sorted[s];
      var m = CONFIG.magics[key];
      h += (m ? m.icon : '?') + ' ' + (m ? m.name : key) + ': ' + Math.floor(this.magicDamage[key]) + '<br>';
    }
    h += '</div>';
	    h += '<div style="color:#8aff8a;font-family:monospace">kills=' +
      (typeof GameLogic !== 'undefined' && GameLogic.player ? GameLogic.player.kills : 0) +
      ' xp=' + (typeof XPSystem !== 'undefined' ? Math.floor(XPSystem.xp) + '/' + XPSystem.req : '?') +
      ' drops=' + (typeof DropSystem !== 'undefined' ? DropSystem.items.length : 0) +
      '</div>';
    return h;
  }
};

var DebugPanel = {
  el: null, open: false,
  overrides: {
    cdStatic: 0, cdPercent: 100,
    baseDmgBonus: 0, totalDmgBonus: 0,
    critAdd: 0, critDmgAdd: 0,
    xpMul: 100, mobHpMul: 100,
    mobSpeedMul: 100   // 🆕
  },
  freezeSpawn: false, freezeMove: false, freezeCd: false,
  debugSpawnPool: null,   // 🆕 { id: true/false } — какие типы спавнить вручную
  debugSpawnMax: 5,       // 🆕 максимум одновременных «дебаг-мобов»

  init: function () {
    if (this.el) return;
    // 🆕 инициализация дебаг-пула: все обычные мобы включены, элиты/боссы — нет
    if (!this.debugSpawnPool) {
      this.debugSpawnPool = {};
      for (var k in CONFIG.enemies) {
        var e = CONFIG.enemies[k];
        this.debugSpawnPool[k] = !e.elite && !e.boss;
      }
    }
    this.el = document.createElement('div');
    this.el.id = 'debug-panel';
    var c = document.getElementById('ui-container');
    if (!c) return;
    c.appendChild(this.el);
    this._build();
  },

  toggle: function () {
    if (!this.el) this.init();
    if (!this.el) return;
    this.open = !this.open;
    if (this.open) this.el.classList.add('open');
    else this.el.classList.remove('open');
    if (this.open) this._refresh();
  },

  _build: function () {
    var h = '';
    h += '<div class="row">';
    h += this._slider(Lang.t('dbg_cd_static'), 'cdStatic', 0, 10, 0.1, 's');
    h += this._slider(Lang.t('dbg_cd_percent'), 'cdPercent', 50, 1000, 10, '%');
    h += this._slider(Lang.t('dbg_base_dmg'), 'baseDmgBonus', 0, 900, 10, '%', '+');
    h += this._slider(Lang.t('dbg_total_dmg'), 'totalDmgBonus', 0, 900, 10, '%', '+');
    h += this._slider(Lang.t('dbg_crit_add'), 'critAdd', 0, 200, 5, '%', '+');
    h += this._slider(Lang.t('dbg_critdmg_add'), 'critDmgAdd', 0, 500, 10, '%', '+');
    h += this._slider(Lang.t('dbg_xp'), 'xpMul', 50, 1000, 10, '%');
    h += this._slider(Lang.t('dbg_mob_hp'), 'mobHpMul', 50, 1000, 10, '%');
    h += this._slider(Lang.t('dbg_mob_speed'), 'mobSpeedMul', 10, 500, 10, '%');
    h += '</div>';

    // 🆕 все кнопки в одном ряду
    h += '<div class="row"><div class="btn-row">';
    h += '<button class="ui-btn" id="dbg-freeze-spawn">❄️ ' + Lang.t('dbg_spawn_on') + '</button>';
    h += '<button class="ui-btn" id="dbg-freeze-move">❄️ ' + Lang.t('dbg_move_on') + '</button>';
    h += '<button class="ui-btn" id="dbg-freeze-cd">❄️ ' + Lang.t('dbg_cd_on') + '</button>';
    h += '<button class="ui-btn" id="dbg-spawn-one">➕ ' + Lang.t('dbg_spawn_1') + '</button>';
    h += '<button class="ui-btn" id="dbg-kill-one" style="display:none">💥 ' + Lang.t('dbg_kill') + '</button>';
    h += '<button class="ui-btn" id="dbg-lose">💀 ' + Lang.t('dbg_lose') + '</button>';
    h += '<button class="ui-btn" id="dbg-close">✕ ' + Lang.t('dbg_close') + '</button>';
    h += '</div></div>';

    // 🆕 отдельный ряд — кнопки пулов
    h += '<div class="row"><div class="btn-row">';
    h += '<button class="ui-btn" id="dbg-pool-magics">📖 ' + Lang.t('dbg_magics') + '</button>';
    h += '<button class="ui-btn" id="dbg-pool-enemies">👾 ' + Lang.t('dbg_mobs') + '</button>';
    h += '<button class="ui-btn" id="dbg-pool-shop">🛒 ' + Lang.t('dbg_shop') + '</button>';
    h += '<button class="ui-btn" id="dbg-pool-artifacts">🎁 ' + Lang.t('dbg_artifacts') + '</button>';
    h += '</div></div>';

    // 🆕 универсальная панель пула (скрыта по умолчанию)
    h += '<div class="row" id="dbg-pool-panel" style="display:none;flex-wrap:wrap;gap:4px"></div>';

    h += '<div class="row" id="dbg-stats"></div>';

    this.el.innerHTML = h;

    var self = this;
    var sliders = this.el.querySelectorAll('input[type=range]');
    for (var i = 0; i < sliders.length; i++) {
      (function (s) {
        s.addEventListener('input', function () {
          var k = s.dataset.k;
          var v = parseFloat(s.value);
          self.overrides[k] = v;
          self._updateLabel(k, v);
        });
      })(sliders[i]);
    }

    this.el.querySelector('#dbg-freeze-spawn').onclick = function () {
      self.freezeSpawn = !self.freezeSpawn;
      this.textContent = '❄️ Спавн: ' + (self.freezeSpawn ? 'ВЫКЛ' : 'ВКЛ');
    };
    this.el.querySelector('#dbg-freeze-move').onclick = function () {
      self.freezeMove = !self.freezeMove;
      this.textContent = '❄️ Движение: ' + (self.freezeMove ? 'ВЫКЛ' : 'ВКЛ');
    };
    this.el.querySelector('#dbg-freeze-cd').onclick = function () {
      self.freezeCd = !self.freezeCd;
      this.textContent = '❄️ КД: ' + (self.freezeCd ? 'ВЫКЛ' : 'ВКЛ');
    };
    this.el.querySelector('#dbg-spawn-one').onclick = function () {
      self._debugSpawnOne();
    };

    this.el.querySelector('#dbg-kill-one').onclick = function () {
      self._debugKillOne();
    };
    this.el.querySelector('#dbg-lose').onclick = function () {
      if (GameLogic.player) GameLogic.player.hp = 0;
    };
    this.el.querySelector('#dbg-close').onclick = function () { self.toggle();
	};
    this.el.querySelector('#dbg-pool-magics').onclick = function () { self._togglePoolPanel('magics'); };
    this.el.querySelector('#dbg-pool-enemies').onclick = function () { self._togglePoolPanel('enemies'); };
    this.el.querySelector('#dbg-pool-shop').onclick = function () { self._togglePoolPanel('shop'); };
    this.el.querySelector('#dbg-pool-artifacts').onclick = function () { self._togglePoolPanel('artifacts'); };
  },

  _slider: function (label, key, min, max, step, suffix, prefix) {
    var val = this.overrides[key];
    var shown = (prefix || '') + val + suffix;
    return '<div class="slider"><span>' + label + '</span>' +
      '<input type="range" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '" data-k="' + key + '">' +
      '<span class="val" id="val-' + key + '">' + shown + '</span></div>';
    },

  _updateLabel: function (k, v) {
    var el = document.getElementById('val-' + k);
    if (!el) return;
    var suffix = '%';
    var prefix = '';
    if (k === 'cdStatic') suffix = 's';
    if (k === 'critAdd' || k === 'critDmgAdd' || k === 'baseDmgBonus' || k === 'totalDmgBonus') prefix = '+';
    if (k === 'cdStatic') el.textContent = v.toFixed(1) + 's';
    else el.textContent = prefix + v + suffix;
  },

  _debugSpawnOne: function () {
    if (typeof NpcManager === 'undefined' || !GameLogic.player) {
      UI.toast('❌ Игра не запущена');
      return;
    }
    if (!this.debugSpawnPool) {
      UI.toast('❌ Пул не инициализирован');
      return;
    }

    // 1. максимум активных
    var activeNow = NpcManager.activeCount;
    var maxActive = CONFIG.spawn.hardCap;
    if (activeNow >= maxActive) {
      UI.toast('❌ Лимит мобов: ' + activeNow + '/' + maxActive);
      return;
    }
    // 2. лимит дебаг-мобов
    var debugAlive = 0;
    var act = NpcManager.getActive();
    for (var i = 0; i < act.length; i++) {
      if (act[i]._debugSpawned) debugAlive++;
    }
    if (debugAlive >= this.debugSpawnMax) {
      UI.toast('❌ Дебаг-лимит: ' + debugAlive + '/' + this.debugSpawnMax);
      return;
    }

    // 3. выбрать тип из пула
    var candidates = [];
    for (var k in this.debugSpawnPool) {
      if (this.debugSpawnPool[k] && CONFIG.enemies[k]) candidates.push(k);
    }
    if (!candidates.length) {
      UI.toast('❌ Пул пуст — включи мобов');
      return;
    }
    var type = candidates[Math.floor(Math.random() * candidates.length)];
    var cfg = CONFIG.enemies[type];
    if (!cfg) { UI.toast('❌ Нет конфига: ' + type); return; }

    // 4. найти слот и заспавнить
    var slot = Pool.acquire('npc');
    if (!slot) {
      UI.toast('❌ Пул NPC переполнен');
      return;
    }

    // 5. позиция вокруг игрока (300–500px)
    var p = GameLogic.player;
    var ang = Math.random() * Math.PI * 2;
    var dist = 300 + Math.random() * 200;
    var sx = p.x + Math.cos(ang) * dist;
    var sy = p.y + Math.sin(ang) * dist;

    // 6. масштаб по сложности (как spawnNormal)
    var sc = NpcManager._scale(LevelSystem.difficulty || 0);

    slot.spawn(type, sx, sy, sc.hp, sc.dmg, sc.spd);
    slot.isActive = true;
    slot._debugSpawned = true;   // 🆕 метка, чтобы отличать от обычных
    if (NpcManager.bossMode) slot.ai = 'chase';

    // 7. показать кнопку «убить»
    this._debugSpawned = slot;
    var killBtn = this.el.querySelector('#dbg-kill-one');
    if (killBtn) {
      killBtn.style.display = '';
      killBtn.textContent = '💥 Убить ' + type;
    }
    UI.toast('➕ Спавн: ' + type + ' (hp ' + Math.round(slot.hp) + ')');
  },

  _debugKillOne: function () {
    var n = this._debugSpawned;
    if (!n || !n.alive) {
      UI.toast('❌ Моб не найден (уже убит?)');
      this._debugSpawned = null;
      var kb = this.el.querySelector('#dbg-kill-one');
      if (kb) kb.style.display = 'none';
      return;
    }
    if (typeof MagicSystem === 'undefined') {
      UI.toast('❌ MagicSystem не загружен');
      return;
    }
    try {
      // имитация убийства огненным шаром
      MagicSystem._damageNPC(n, n.hp + 1, 'fire_ball');
      UI.toast('💥 Убит fire_ball: ' + (n.type || '?'));
    } catch (e) {
      console.error('[Debug] kill-one error:', e);
    }
    this._debugSpawned = null;
    var kb2 = this.el.querySelector('#dbg-kill-one');
    if (kb2) kb2.style.display = 'none';
  },

  _togglePoolPanel: function (kind) {
    var panel = document.getElementById('dbg-pool-panel');
    if (!panel) return;
    var current = panel.dataset.kind;
    if (current === kind && panel.style.display !== 'none') {
      panel.style.display = 'none';
      panel.dataset.kind = '';
      return;
    }
    panel.style.display = 'flex';
    panel.dataset.kind = kind;
    this._renderPoolPanel(panel, kind);
  },

  _renderPoolPanel: function (panel, kind) {
    panel.innerHTML = '';
    var self = this;
    var ids, getLabel, isEnabled, toggle;

    if (kind === 'magics') {
      ids = Object.keys(CONFIG.magics);
      getLabel = function (id) { return (CONFIG.magics[id].icon || '✨') + ' ' + (CONFIG.magics[id].name || id); };
      isEnabled = function (id) { return MagicSystem.ownedMagics.indexOf(id) !== -1; };
      toggle = function (id) {
        var idx = MagicSystem.ownedMagics.indexOf(id);
        if (idx === -1) {
          MagicSystem.addMagic(id);   // 🆕
        } else {
          MagicSystem.ownedMagics.splice(idx, 1);
        }
      };
    } else if (kind === 'enemies') {
      ids = Object.keys(CONFIG.enemies);
      getLabel = function (id) {
        var e = CONFIG.enemies[id];
        var mark = e.elite ? ' 👑' : (e.boss ? ' 🐉' : '');
        return (e.emoji || '?') + ' ' + (e.name || id) + ' (hp ' + e.hp + ')' + mark;
      };
      isEnabled = function (id) {
        return !!self.debugSpawnPool[id];
      };
      toggle = function (id) {
        self.debugSpawnPool[id] = !self.debugSpawnPool[id];
      };
    } else if (kind === 'artifacts') {
      ids = CONFIG.artifacts.map(function (a) { return a.id; });
      getLabel = function (id) {
        var a = CONFIG.artifacts.find(function (x) { return x.id === id; });
        return (a.icon || '❔') + ' ' + (a.name || id) + ' [' + a.rarity + ']';
      };
      isEnabled = function (id) {
        return typeof ArtifactSystem !== 'undefined' && ArtifactSystem.owned.indexOf(id) !== -1;
      };
      toggle = function (id) {
        if (typeof ArtifactSystem === 'undefined') return;
        var idx = ArtifactSystem.owned.indexOf(id);
        if (idx === -1) {
          ArtifactSystem.giveArtifact(id);       // ← 🆕 giveArtifact (push + recalc + _applyBehavior)
        } else {
          var art = CONFIG.artifacts.find(a => a.id === id);
          if (art && art.behavior) {
            var magicId = art.behavior.split(':')[0];
            delete ArtifactSystem.behaviorMods[magicId];   // 🆕
          }
          ArtifactSystem.owned.splice(idx, 1);
          ArtifactSystem._recalc();
        }
      };
    } else if (kind === 'shop') {
      var ups = CONFIG.upgrades || [];
      ids = ups.map(function (u) { return u.id; });
      getLabel = function (id) {
        var u = ups.find(function (x) { return x.id === id; });
        if (!u) return id;
        var lv = UpgradeSystem.getLevel(id);
        return (u.icon || '❔') + ' ' + Lang.t('upgrades', id) + ' ' + lv + '/' + u.max;
      };
      isEnabled = function (id) {
        return UpgradeSystem.getLevel(id) > 0;
      };
      toggle = function (id) {
        var u = ups.find(function (x) { return x.id === id; });
        if (!u) return;
        var lv = UpgradeSystem.getLevel(id);
        if (lv === 0) {
          // первый клик — добавить уровень через run
          UpgradeSystem.addRunLevel(id);
        } else if (lv < u.max) {
          // ещё не максимум — добавить ещё
          UpgradeSystem.addRunLevel(id);
        } else {
          // максимум — сбросить полностью
          UpgradeSystem.runLevels[id] = 0;
          UpgradeSystem.shopLevels[id] = 0;
          UpgradeSystem._recalc();
          UpgradeSystem._applyToPlayer();
        }
      };
    } else {
      return;
    }

    if (!ids.length) {
      panel.innerHTML = '<div style="color:#666;font-size:11px">пусто</div>';
      return;
    }

    for (var i = 0; i < ids.length; i++) {
      (function (id) {
        var on = isEnabled(id);
        var btn = document.createElement('button');
        btn.className = 'ui-btn debug';
        btn.style.cssText = 'font-size:10px;padding:4px 8px;margin:2px;background:' +
          (on ? '#1a4a1a' : '#1a1a1a') + ';border-color:' +
          (on ? '#4caf50' : '#333') + ';';
        btn.textContent = getLabel(id);
        btn.title = id;
        btn.onclick = function () {
          toggle(id);
          self._renderPoolPanel(panel, kind);
        };
        panel.appendChild(btn);
      })(ids[i]);
    }
  },

  _refresh: function () {
    var stats = document.getElementById('dbg-stats');
    if (stats && typeof Statistics !== 'undefined' && Statistics.renderHTML) {
      stats.innerHTML = Statistics.renderHTML();
    }
  },

  get: function (key) {
    return this.overrides[key] !== undefined ? this.overrides[key] : 0;
  },
  isFrozenSpawn: function () { return this.freezeSpawn; },
  isFrozenMove: function () { return this.freezeMove; },
  isFrozenCd: function () { return this.freezeCd; }
};

if (typeof window.Debug === 'undefined') window.Debug = DebugPanel;