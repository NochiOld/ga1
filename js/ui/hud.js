/* ============================================================
   UI/HUD.JS — Построение HUD, кэширование DOM, обновление
   полосок, слотов магий, иконок скиллов и резонанса.
   ============================================================ */

var UIHud = {
  _buildHUD: function () {
    var h = '';
    h += '<div class="hp-bar"><div class="hp-fill" id="hp-fill"></div></div>';
    h += '<div class="hud-text" id="hp-text">100/100</div>';
    h += '<div class="xp-bar"><div class="xp-fill" id="xp-fill"></div></div>';
    h += '<div class="hud-text2" id="xp-text">Lvl.1 · 0/18 XP</div>';
    h += '<div class="skill-icons" id="skill-icons"></div>';
    h += '<div class="pause-slot" id="pause-slot"></div>';
    h += '<div class="top-right" id="top-right">';
    h += '<div id="tr-time">⏱ 0:00</div>';
    h += '<div id="tr-coins">💰 0 · Сейв: 0</div>';
    h += '<div id="tr-kills">💀 0 · 🐾 0</div>';
    h += '<div id="tr-enemies">👾 0 · 📦 0</div>';
    h += '</div>';
    h += '<div class="fps-counter" id="fps-counter">FPS: 60</div>';
    h += '<div class="boss-bar" id="boss-bar">';
    h += '<div class="boss-fill-outer"><div class="boss-fill" id="boss-fill"></div></div>';
    h += '<div class="boss-text" id="boss-text">BOSS: 0/100</div>';
    h += '</div>';
    h += '<div class="bottom-bar" id="bottom-bar"></div>';
    h += '<div class="resonance-bar" id="res-bar"></div>';
    h += '<div class="res-toast" id="res-toast"></div>';
    h += '<div class="event-toast" id="event-toast"></div>';
    h += '</div>';
    this.hud.innerHTML = h;
  },

  _cacheDomElements: function () {
    var d = this._dom;
    d.hpFill = document.getElementById('hp-fill');
    d.hpText = document.getElementById('hp-text');
    d.xpFill = document.getElementById('xp-fill');
    d.xpText = document.getElementById('xp-text');
    d.topRight.time = document.getElementById('tr-time');
    d.topRight.coins = document.getElementById('tr-coins');
    d.topRight.kills = document.getElementById('tr-kills');
    d.topRight.enemies = document.getElementById('tr-enemies');
    d.fpsEl = document.getElementById('fps-counter');
    d.bossBar = document.getElementById('boss-bar');
    d.bossFill = document.getElementById('boss-fill');
    d.bossText = document.getElementById('boss-text');
    d.resToastEl = document.getElementById('res-toast');
    d.eventToastEl = document.getElementById('event-toast');

    var resBar = document.getElementById('res-bar');
    var colors = { fire: '#ff5520', ice: '#a0e8ff', lightning: '#fff050', dark: '#b080ff', holy: '#fffab0', wind: '#c080ff' };
    var names = { fire: '🔥', ice: '❄️', lightning: '⚡', dark: '💀', holy: '✨', wind: '🌪' };
    for (var k in ResonanceSystem.values) {
      var line = document.createElement('div');
      line.className = 'res-line';
      var star = document.createElement('span');
      star.style.cssText = 'width:12px;color:' + colors[k];
      star.textContent = names[k];
      var countSpan = document.createElement('span');
      countSpan.className = 'res-count';
      countSpan.style.cssText = 'font-size:10px;color:#fff;margin-right:4px;display:none;';
      countSpan.textContent = '0';
      var fill = document.createElement('div');
      fill.className = 'res-fill';
      var inner = document.createElement('div');
      inner.className = 'res-inner';
      inner.style.background = colors[k];
      inner.style.width = '0%';
      fill.appendChild(inner);
      line.appendChild(countSpan);
      line.appendChild(star);
      line.appendChild(fill);
      resBar.appendChild(line);
      d.resBars[k] = { line: line, inner: inner, fill: fill, color: colors[k] };
    }

    var resToast = document.getElementById('res-toast');
    if (resToast && resBar && resToast.parentNode !== resBar) {
      resBar.appendChild(resToast);
    }

    var skillIcons = document.getElementById('skill-icons');
    var invis = document.createElement('div');
    invis.className = 'skill-icon';
    invis.title = Lang.t('skill_invis');
    invis.style.display = 'none';
    var invisIcon = document.createElement('span');
    invisIcon.className = 'skill-emoji';
    invisIcon.textContent = '🫥';
    var invisRadar = document.createElement('div');
    invisRadar.className = 'skill-radar';
    var invisDuration = document.createElement('div');
    invisDuration.className = 'skill-duration';
    invis.appendChild(invisIcon);
    invis.appendChild(invisRadar);
    invis.appendChild(invisDuration);
    skillIcons.appendChild(invis);
    d.skillInvis = invis;
    d.skillInvisRadar = invisRadar;
    d.skillInvisDuration = invisDuration;

    var barrier = document.createElement('div');
    barrier.className = 'skill-icon';
    barrier.title = Lang.t('skill_barrier');
    barrier.style.display = 'none';
    var barrierIcon = document.createElement('span');
    barrierIcon.className = 'skill-emoji';
    barrierIcon.textContent = '🛡';
    var barrierRadar = document.createElement('div');
    barrierRadar.className = 'skill-radar';
    var barrierOverlay = document.createElement('div');
    barrierOverlay.className = 'barrier-overlay';
    barrierOverlay.style.display = 'none';
    var barrierCount = document.createElement('span');
    barrierCount.className = 'barrier-count';
    barrierCount.style.display = 'none';
    barrier.appendChild(barrierIcon);
    barrier.appendChild(barrierOverlay);
    barrier.appendChild(barrierCount);
    barrier.appendChild(barrierRadar);
    skillIcons.appendChild(barrier);
    d.skillBarrier = barrier;
    d.skillBarrierRadar = barrierRadar;
    d.skillBarrierOverlay = barrierOverlay;
    d.skillBarrierCount = barrierCount;
  },

  _updateRadar: function (radarEl, cooldown, maxCooldown) {
    if (!radarEl) return;
    var pct = maxCooldown > 0 ? Math.max(0, Math.min(1, cooldown / maxCooldown)) : 0;
    // 🆕 округляем до 6° — кэш
    var deg = Math.round(pct * 60) * 6;
    if (radarEl._lastDeg === deg) return;
    radarEl._lastDeg = deg;
    if (deg <= 0) {
      radarEl.style.background = 'none';
      return;
    }
    radarEl.style.background = 'conic-gradient(rgba(255,255,255,0.5) 0deg, rgba(255,255,255,0.5) ' + deg + 'deg, transparent ' + deg + 'deg)';
  },

  _updateSkillIcons: function (player) {
    var d = this._dom;
    if (!d) return;

    var hasInvis = MagicSystem.ownedMagics.indexOf('n_invisibility') !== -1;
    if (d.skillInvis && d._lastInvisVisible !== hasInvis) {
      d._lastInvisVisible = hasInvis;
      d.skillInvis.style.display = hasInvis ? 'flex' : 'none';
    }
    if (hasInvis) {
      var invisCd = MagicSystem.cooldowns['n_invisibility'] || 0;
      var invisMax = MagicSystem._getKD('n_invisibility');
      if (player.invisible) {
        d.skillInvis.classList.add('active');
        d.skillInvis.classList.remove('ready');
        var invisEffect = null;
        var ents = MagicSystem._activeEntities;
        for (var i = 0; i < ents.length; i++) {
          if (ents[i].kind === 'invisibility') {
            invisEffect = ents[i];
            break;
          }
        }
        if (invisEffect) this._updateRadar(d.skillInvisRadar, invisEffect.ttl, invisEffect._ttlMax || invisEffect.ttl);
      } else {
        d.skillInvis.classList.remove('active');
        if (invisCd <= 0) d.skillInvis.classList.add('ready');
        else d.skillInvis.classList.remove('ready');
        this._updateRadar(d.skillInvisRadar, invisCd, invisMax);
      }
    }

    var hasBarrier = MagicSystem.ownedMagics.indexOf('n_barrier') !== -1;
    if (d.skillBarrier && d._lastBarrierVisible !== hasBarrier) {
      d._lastBarrierVisible = hasBarrier;
      d.skillBarrier.style.display = hasBarrier ? 'flex' : 'none';
    }
    if (hasBarrier) {
      var barrierCd = MagicSystem.cooldowns['n_barrier'] || 0;
      var barrierMax = MagicSystem._getKD('n_barrier');
      if (player.barrierCount > 0) d.skillBarrier.classList.add('active');
      else d.skillBarrier.classList.remove('active');
      if (barrierCd <= 0) d.skillBarrier.classList.add('ready');
      else d.skillBarrier.classList.remove('ready');

      var showOverlay = player.barrierCount > 0;
      if (d.skillBarrierOverlay && d._lastOverlayVisible !== showOverlay) {
        d._lastOverlayVisible = showOverlay;
        d.skillBarrierOverlay.style.display = showOverlay ? 'block' : 'none';
      }
      if (d.skillBarrierCount) {
        if (d._lastCountVisible !== showOverlay) {
          d._lastCountVisible = showOverlay;
          d.skillBarrierCount.style.display = showOverlay ? 'flex' : 'none';
        }
        if (showOverlay && d._lastCountValue !== player.barrierCount) {
          d._lastCountValue = player.barrierCount;
          d.skillBarrierCount.textContent = player.barrierCount;
        }
      }
      this._updateRadar(d.skillBarrierRadar, barrierCd, barrierMax);
    }
  },

  _ensureSpellSlots: function () {
    var d = this._dom;
    if (!d) return;
    var bb = document.getElementById('bottom-bar');
    if (!bb) return;

    // 🆕 1. исключаем ауры, барьер и невидимость
    var magics = MagicSystem.ownedMagics.filter(function (id) {
      if (id === 'n_barrier' || id === 'n_invisibility') return false;
      var m = CONFIG.magics[id];
      if (m && m.type === 'aura_damage') return false;
      return true;
    });

    // 🆕 2. сортируем по ОСТАВШЕМУСЯ КД (меньше = ближе к касту)
    magics.sort(function (a, b) {
      var cdA = MagicSystem.cooldowns[a];
      var cdB = MagicSystem.cooldowns[b];
      if (cdA === -1) cdA = 0;
      if (cdB === -1) cdB = 0;
      return cdA - cdB;
    });

    var top6 = magics.slice(0, 6);
    var key = top6.join(',');

    // 🆕 3. если состав не изменился — не пересобираем DOM
    if (key === this._lastSpellKey) return;
    this._lastSpellKey = key;

    bb.innerHTML = '';
    d.spellSlots = [];
    for (var i = 0; i < top6.length; i++) {
      var k = top6[i];
      var m2 = CONFIG.magics[k];
      if (!m2) continue;
      var slot = document.createElement('div');
      slot.className = 'spell-slot';
      slot.dataset.magicId = k;

      var iconEl = document.createElement('div');
      iconEl.className = 'spell-icon';
      iconEl.textContent = m2.icon;

      var nameEl = document.createElement('div');
      nameEl.className = 'spell-name';
      nameEl.textContent = Lang.t('magics', k).slice(0, 7);

      var cdEl = document.createElement('div');
      cdEl.className = 'spell-cd';
      cdEl.style.height = '0%';

      slot.appendChild(iconEl);
      slot.appendChild(nameEl);
      slot.appendChild(cdEl);
      bb.appendChild(slot);

      d.spellSlots.push({ slot: slot, cdEl: cdEl, magicId: k, _lastPct: -1 });
    }
  },

  _updateSpellSlots: function () {
    var d = this._dom;
    if (!d) return;
    // ❌ Убрали проверку ingame, чтобы слоты обновлялись В ИГРЕ!

    // 🆕 1. Обновление заливки КД каждый кадр
    var slots = d.spellSlots || [];
    for (var i = 0; i < slots.length; i++) {
      var s = slots[i];
      var rawCd = MagicSystem.cooldowns[s.magicId];

      if (rawCd === -1) {
        s.slot.classList.remove('ready');
        s.slot.classList.add('active');
        if (s._lastPct !== 0) { s._lastPct = 0; s.cdEl.style.height = '0%'; }
        continue;
      } else {
        s.slot.classList.remove('active');
      }

      var cd = Math.max(0, rawCd || 0);
      var cdMax = Math.max(0.01, MagicSystem._getKD(s.magicId));
      var pct = Math.round((cd / cdMax) * 100);

      if (s._lastPct !== pct) {
        s._lastPct = pct;
        s.cdEl.style.height = pct + '%';
      }

      if (cd <= 0) s.slot.classList.add('ready');
      else s.slot.classList.remove('ready');
    }

    // 🆕 2. Пересборка слотов раз в 3 сек
    var now = performance.now();
    if (now - (this._lastSpellUpdate || 0) < 3000) return;
    this._lastSpellUpdate = now;
    this._ensureSpellSlots();
  },

  update: function (player) {
    var d = this._dom;
    if (!d) return;
    if (!document.body.classList.contains('ingame')) {
      if (d.resToastEl) d.resToastEl.style.display = 'none';
      return;
    }
    var now = performance.now();
    if (now - d.lastSaveCheck > 1000) {
      d.lastSaveCheck = now;
      try { d.cachedTotalCoins = SaveSystem.load().totalCoins || 0; } catch (e) { d.cachedTotalCoins = 0; }
    }
    var hpPct = Math.round(player.hp / player.maxHp * 100);
    if (this._lastHpPct !== hpPct) {
      this._lastHpPct = hpPct;
      d.hpFill.style.width = hpPct + '%';
      d.hpText.textContent = Math.ceil(player.hp) + '/' + Math.ceil(player.maxHp);
    }
    var xpPct = Math.round(Math.min(100, XPSystem.xp / XPSystem.req * 100));
    if (this._lastXpPct !== xpPct || this._lastLevel !== XPSystem.level) {
      this._lastXpPct = xpPct;
      this._lastLevel = XPSystem.level;
      d.xpFill.style.width = xpPct + '%';
      d.xpText.textContent = Lang.t('hud_lvl') + XPSystem.level + ' · ' + Math.floor(XPSystem.xp) + '/' + XPSystem.req + ' ' + Lang.t('hud_xp');
    }
    if (now - (this._lastSkillIconsUpdate || 0) > 100) {
      this._lastSkillIconsUpdate = now;
      this._updateSkillIcons(player);
    }

    if (now - this._lastTopRightUpdate > 250) {
      this._lastTopRightUpdate = now;
      var t = LevelSystem.getTime();
      var tSec = Math.floor(t);
      var m = Math.floor(tSec / 60), s = tSec % 60;
      var frozen = BossFight.active ? ' ❄️' : '';
      d.topRight.time.textContent = '⏱ ' + m + ':' + String(s).padStart(2, '0') + frozen;
      d.topRight.coins.textContent = '💰 ' + player.coins + Lang.t('hud_save') + d.cachedTotalCoins;
      d.topRight.kills.textContent = '💀 ' + player.kills + ' · 🐾 ' + PetSystem.pets.length;
      d.topRight.enemies.textContent = '👾 ' + NpcManager.activeCount + ' · 📦 ' + DropSystem.items.length;
    }

    //if (d.fpsEl) d.fpsEl.textContent = 'FPS: ' + Renderer.currentFps;
    if (d.fpsEl && now - (this._lastFpsUpdate || 0) > 500) {
      this._lastFpsUpdate = now;
      d.fpsEl.textContent = 'FPS: ' + Renderer.currentFps;
    }

    if (d.bossBar) {
      if (BossFight.active) {
        if (!d.bossBar.classList.contains('active')) d.bossBar.classList.add('active');
        d.bossFill.style.width = (BossFight.getProgress() * 100) + '%';
        d.bossText.textContent = '🐉 ' + Lang.t('hud_boss') + ': ' + BossFight.killsDone + '/' + BossFight.killsNeeded;
      } else {
        if (d.bossBar.classList.contains('active')) d.bossBar.classList.remove('active');
      }
    }

    this._updateSpellSlots();

    var ownedSchools = {};
    for (var mi = 0; mi < MagicSystem.ownedMagics.length; mi++) {
      var mk = MagicSystem.ownedMagics[mi];
      var mm = CONFIG.magics[mk];
      if (mm && mm.school && mm.school !== 'none') ownedSchools[mm.school] = true;
    }
    for (var rk in ResonanceSystem.values) {
      var rb = d.resBars[rk];
      if (!rb) continue;
      // 🆕 скрыть, если стихия не изучена
      rb.line.style.display = ownedSchools[rk] ? 'flex' : 'none';
      if (!ownedSchools[rk]) continue;   // не обновлять скрытые
      var v = Math.min(100, ResonanceSystem.values[rk]);
      var act = ResonanceSystem.activeBuff === rk;
      var v = Math.min(100, ResonanceSystem.values[rk]);
      if (rb._lastWidth !== v) {
        rb._lastWidth = v;
        rb.inner.style.width = v + '%';
      }
      if (rb._lastActive !== act) {
        rb._lastActive = act;
        if (act) {
          rb.fill.style.boxShadow = '0 0 12px ' + rb.color + ', 0 0 20px ' + rb.color;
          rb.line.querySelector('span:first-child').textContent = '⭐';
        } else {
          rb.fill.style.boxShadow = 'none';
          var names = { fire: '🔥', ice: '❄️', lightning: '⚡', dark: '💀', holy: '✨', wind: '🌪' };
          rb.line.querySelector('span:first-child').textContent = names[rk];
        }
      }
    }

    // 🆕 event-toast — список активных ивентов (как res-toast)
    if (d.eventToastEl) {
      var nowEv = performance.now();
      if (nowEv - (this._lastEventToast || 0) > 250) {
        this._lastEventToast = nowEv;
        var evs = (typeof Events !== 'undefined' && Events.actives) ? Events.actives : [];
        var hEv = '';
        for (var ei = 0; ei < evs.length; ei++) {
          var evA = evs[ei];
          var def = Events.registry[evA.id];
          if (!def) continue;
          var nm = Lang.t('event_' + evA.id);
          var tl = evA.preTimer > 0 ? Math.ceil(evA.preTimer) : Math.ceil(evA.timer);
          hEv += '<div class="event-line">' + nm + ' · ' + tl + 's</div>';
        }
        d.eventToastEl.innerHTML = hEv;
        d.eventToastEl.style.display = hEv ? 'block' : 'none';
      }
    }

    if (d.resToastEl) {
      if (ResonanceSystem.activeBuff) {
        if (this._lastResToast !== ResonanceSystem.activeBuff) {
          this._lastResToast = ResonanceSystem.activeBuff;
          var names2 = {
            fire: '🔥 ' + Lang.t('schools', 'fire').toUpperCase(),
            ice: '❄️ ' + Lang.t('schools', 'ice').toUpperCase(),
            lightning: '⚡ ' + Lang.t('schools', 'lightning').toUpperCase(),
            dark: '💀 ' + Lang.t('schools', 'dark').toUpperCase(),
            holy: '✨ ' + Lang.t('schools', 'holy').toUpperCase(),
            wind: '🌪️ ' + Lang.t('schools', 'wind').toUpperCase()
          };
          var buffDesc = {
            fire: '+50% ' + Lang.t('res_desc_fire').toLowerCase(),
            ice: Lang.t('res_desc_ice').toLowerCase(),
            lightning: '+30% ' + Lang.t('res_desc_lightning').toLowerCase(),
            dark: '+20% ' + Lang.t('res_desc_dark').toLowerCase(),
            holy: Lang.t('res_desc_holy'),
            wind: '+40% ' + Lang.t('res_desc_wind').toLowerCase()
          };
          d.resToastEl.textContent = names2[ResonanceSystem.activeBuff] + ' ' + Lang.t('resonance_word') + ': ' + buffDesc[ResonanceSystem.activeBuff];
          d.resToastEl.style.display = 'block';
          d.resToastEl.style.color = d.resBars[ResonanceSystem.activeBuff].color;
        }
      } else {
        if (this._lastResToast !== null) {
          this._lastResToast = null;
          d.resToastEl.style.display = 'none';
        }
      }
    }
  }
};