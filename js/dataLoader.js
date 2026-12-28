/* ============================================================
   DATALOADER.JS — парсит data/*.js в CONFIG.
   🐛 Очистка CONFIG.magics перед загрузкой
   🐛 Парсинг артефактов, бафов, кнопок
   ============================================================ */
var DataLoader = {
  parse: function (text, fieldCount) {
    var lines = (text || '').split('\n');
    var rows = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line || line.charAt(0) === '#') continue;
      var parts = line.split('|').map(function (s) { return s.trim(); });
      if (parts.length < fieldCount) continue;
      if (parts[1] === '—' || parts[1] === '-') continue;
      rows.push(parts);
    }
    return rows;
  },

  parseAsset: function (raw) {
    if (!raw) return null;
    var p = raw.split(':');
    if (p.length < 3) return null;
    var size = p[2].split('x');
    return {
      frames: parseInt(p[0]) || 1,
      path: p[1],
      w: parseInt(size[0]) || 32,
      h: parseInt(size[1]) || 32
    };
  },

  parseEffects: function (raw) {
    if (!raw) return [];
    var out = [];
    var tokens = raw.split(',');
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i].trim();
      if (!t) continue;
      var parts = t.split('+');
      for (var pi = 0; pi < parts.length; pi++) {
        var p = parts[pi].trim();
        if (!p) continue;
        var m = p.match(/^([A-Z]{2,3})(\d+(?:\.\d+)?)?$/);
        if (m) {
          out.push({ code: m[1], val: m[2] ? parseFloat(m[2]) : 0 });
        }
      }
    }
    return out;
  },

  loadAll: function () {
    this.loadMagics();
    this.loadEnemies();
    this.loadArtifacts();
    this.loadBuffs();
    this.loadButtons();
    this.loadShop();
    this.loadFusions();
    this.loadUltimates();
    this.loadEnemyMods();   // 🆕 — есть?
  },

  loadMagics: function () {
    if (typeof MAGIC_XML === 'undefined') return;
    var rows = this.parse(MAGIC_XML, 25);
    CONFIG.magics = {};
    CONFIG.pets = [];
    var schoolColors = { fire: '#ff5520', ice: '#a0e8ff', lightning: '#fff050', dark: '#b080ff', holy: '#fffab0', wind: '#c080ff', none: '#cccccc' };

    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var isPet = (r[0].indexOf('pet_') === 0);
      var raw = {
        id: r[0],
        element: r[1] || 'none',
        icon: r[2] || '✨',
        method: r[3] || 'burst',
        tier: parseFloat(r[4]) || 0,
        cd: parseFloat(r[5]) || 0,
        cd_mode: r[6] || 'after_cast',
        damage: parseFloat(r[7]) || 0,
        size: parseFloat(r[8]) || 0,
        count: parseInt(r[9]) || 1,
        max_targets: parseInt(r[10]) || -1,
        spread: parseFloat(r[11]) || 0,
        duration: parseFloat(r[12]) || 0,
        tick_interval: parseFloat(r[13]) || 0,
        stacking: r[14] || 'none',
        source: r[15] || (isPet ? 'pet' : 'self'),
        target: r[16] || 'enemy',
        follow: r[17] || 'static',
        speed: parseFloat(r[18]) || 0,
        cast_delay: parseFloat(r[19]) || 0,
        pierce: parseInt(r[20]) || 0,
        max_distance: parseFloat(r[21]) || 0,
        effects: this.parseEffects(r[22] || ''),
        asset: this.parseAsset(r[23]),
        sound: r[24] || null
      };

      if (isPet) {
        var lvl = raw.tier;
        CONFIG.pets.push({
          id: raw.id, name: raw.id, icon: raw.icon,
          level: lvl,
          donate: (lvl === -1),
          damage: raw.damage,
          effects: raw.effects,
          interval: raw.cd,
          type: raw.method,
          asset: raw.asset,
          sound: raw.sound,
          color: schoolColors[raw.element] || '#a0ffa0',
          element: raw.element, method: raw.method, tier: raw.tier,
          cd: raw.cd, cd_mode: raw.cd_mode, size: raw.size,
          count: raw.count, max_targets: raw.max_targets, spread: raw.spread,
          duration: raw.duration, tick_interval: raw.tick_interval,
          stacking: raw.stacking, source: raw.source, target: raw.target,
          follow: raw.follow, speed: raw.speed, cast_delay: raw.cast_delay,
          pierce: raw.pierce, max_distance: raw.max_distance
        });
      } else {
        CONFIG.magics[raw.id] = {
          name: raw.id, icon: raw.icon,
          // алиасы под старый код:
          school: raw.element, type: raw.method, kd: raw.cd,
          damage: raw.damage, radius: raw.size, dur: raw.duration,
          count: raw.count, effects: raw.effects, asset: raw.asset,
          sound: raw.sound, color: schoolColors[raw.element] || '#ccc',
          // новые поля:
          element: raw.element, method: raw.method, tier: raw.tier,
          cd: raw.cd, cd_mode: raw.cd_mode, size: raw.size,
          max_targets: raw.max_targets, spread: raw.spread,
          tick_interval: raw.tick_interval, stacking: raw.stacking,
          source: raw.source, target: raw.target, follow: raw.follow,
          speed: raw.speed, cast_delay: raw.cast_delay,
          pierce: raw.pierce, max_distance: raw.max_distance
        };
      }
    }

    CONFIG.schools = {
      fire:      { name: Lang.t('schools', 'fire'),       icon: '🔥', color: '#ff5520', buff: 'FIR', debuff: 'BRN' },
      ice:       { name: Lang.t('schools', 'ice'),        icon: '❄️', color: '#a0e8ff', buff: 'ICE', debuff: 'FRZ' },
      lightning: { name: Lang.t('schools', 'lightning'),  icon: '⚡', color: '#fff050', buff: 'HASTE', debuff: 'SHK' },
      dark:      { name: Lang.t('schools', 'dark'),       icon: '💀', color: '#b080ff', buff: 'VMP', debuff: 'CUR' },
      holy:      { name: Lang.t('schools', 'holy'),       icon: '✨', color: '#fffab0', buff: 'HPR', debuff: 'BLN' },
      wind:      { name: Lang.t('schools', 'wind'),       icon: '🌪', color: '#c080ff', buff: 'SPD', debuff: 'VUL' }
    };
  },

  loadFusions: function () {
    if (typeof FUSIONS_XML === 'undefined') return;
    var rows = this.parse(FUSIONS_XML, 9);
    CONFIG.fusions = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var mags = (r[8] || '').split('+').map(function (s) { return s.trim(); }).filter(Boolean);
      CONFIG.fusions.push({
        id: r[0], name: r[1], icon: r[2] || '❔',
        level: parseInt(r[3]) || 20,
        element: r[4] || 'none',
        bonus: parseFloat(r[5]) || 0,
        requires: r[6] || '',
        desc: r[7] || '',
        magics: mags
      });
    }
  },

  loadUltimates: function () {
    if (typeof ULTIMATES_XML === 'undefined') return;
    var rows = this.parse(ULTIMATES_XML, 7);
    CONFIG.ultimates = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      CONFIG.ultimates.push({
        id: r[0], name: r[1], icon: r[2] || '❔',
        level: parseInt(r[3]) || 100,
        requires: r[4] || '',
        desc: r[5] || '',
        asset: r[6] ? { path: r[6], frames: 1, w: 512, h: 512 } : null
      });
    }
  },

  loadEnemies: function () {
    if (typeof ENEMIES_XML === 'undefined') return;
    var rows = this.parse(ENEMIES_XML, 12);
    CONFIG.enemies = {};
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      CONFIG.enemies[r[0]] = {
        name: r[1], emoji: r[2] || '?', ascii: r[3] || '?',
        hp: parseFloat(r[4]) || 30, speed: parseFloat(r[5]) || 60,
        radius: parseFloat(r[6]) || 14, ai: r[7] || 'chase',
        damage: parseFloat(r[8]) || 5, tier: parseInt(r[9]) || 0,
        elite: r[10] === 'elite', boss: r[10] === 'boss',
        asset: this.parseAsset(r[11]),
        drop: r[12] || 'default'   // 🆕 'default' | 'none'
      };
    }
  },

  loadEnemyMods: function () {
    if (typeof ENEMY_MODS_XML === 'undefined') { CONFIG.enemyMods = CONFIG.enemyMods || {}; return; }
    var rows = this.parse(ENEMY_MODS_XML, 9);
    CONFIG.enemyMods = {};
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      CONFIG.enemyMods[r[0]] = {
        id: r[0], name: r[1] || r[0],
        hpMul: parseFloat(r[2]) || 1,
        dmgMul: parseFloat(r[3]) || 1,
        spdMul: parseFloat(r[4]) || 1,
        sizeMul: parseFloat(r[5]) || 1,
        flags: (r[6] || '').split('+').map(function (s) { return s.trim(); }).filter(Boolean),
        extra: r[7] || '',
        pool: (r[8] || '').split('+').map(function (s) { return s.trim(); }).filter(Boolean),
        effects: this.parseEffects(r[7] || '')
      };
    }
  },

  loadArtifacts: function () {
    if (typeof ARTIFACTS_XML === 'undefined') return;
    var rows = this.parse(ARTIFACTS_XML, 8);   // ← 7
    CONFIG.artifacts = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      CONFIG.artifacts.push({
        id: r[0], name: r[1], icon: r[2] || '❔',
        rarity: r[3] || 'common', stat: r[4],
        val: parseFloat(r[5]) || 0,
        chance: parseFloat(r[6]) || 1,   // 🆕 вес
        desc: r[7] || '',
        behavior: r[8] || null
        });
    }
  },

  loadBuffs: function () {
    if (typeof BUFFS_XML === 'undefined') return;
    var rows = this.parse(BUFFS_XML, 7);
    CONFIG.buffs = {};
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      CONFIG.buffs[r[0]] = {
        name: r[1], icon: r[2] || '❔',
        type: r[3] || 'buff',
        value: parseFloat(r[4]) || 0,
        duration: parseFloat(r[5]) || 3,
        desc: r[6] || ''
      };
    }
  },

  loadButtons: function () {
    if (typeof BUTTONS_XML === 'undefined') return;
    var rows = this.parse(BUTTONS_XML, 5);
    CONFIG.buttons = {};
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      CONFIG.buttons[r[0]] = {
        text: r[1] || 'Кнопка',
        icon: r[2] || null,
        sound: r[3] || null,
        desc: r[4] || ''
      };
    }
  },

  loadShop: function () {
    if (typeof SHOP_XML === 'undefined') return;
    var rows = this.parse(SHOP_XML, 8);
    CONFIG.upgrades = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      CONFIG.upgrades.push({
        id: r[0], name: r[1], icon: r[2] || '❔',
        stat: r[3], perLevel: parseFloat(r[4]) || 0,
        max: parseInt(r[5]) || 5, baseCost: parseInt(r[6]) || 50,
        desc: r[7] || ''
      });
    }
  }
};