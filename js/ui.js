/* ============================================================
   UI.JS — HUD + экраны + дебаг.
   🐛 #2: КД на изученных магиях (исправлено)
   🐛 #3: авто-выбор закрывает магазин без покупки
   🐛 #5: 3 магии на старте + фильтр + веса
   🐛 #6: ctrl+click удаляет магию, click переключает
   🐛 #8: кнопка «проигрыш» → реген -1
   🐛 #10: иконка невидимости только при изучении
   ============================================================ */
var UI = {
	container: null, hud: null, toastLayer: null,
	currentScreen: null, levelUpOpen: false,
	bossBarEl: null, fpsEl: null, pauseBtn: null, resToastEl: null,
	collectBonus: 0,
	autoPickEnabled: false,
	invisCooldown: 0, invisCooldownMax: 1,
	barrierCooldown: 0, barrierCooldownMax: 1,
	_dom: {
		hpFill: null, hpText: null, xpFill: null, xpText: null,
		topRight: { time: null, coins: null, kills: null, enemies: null },
		resBars: {},
		spellSlots: [],
		resToastEl: null,
		fpsEl: null,
		debugPanel: null,
		skillInvis: null, skillBarrier: null,
		skillInvisRadar: null, skillBarrierRadar: null,
		skillBarrierCount: null, skillBarrierOverlay: null,
		skillInvisDuration: null,
		bossBar: null, bossFill: null, bossText: null,
		cachedTotalCoins: 0, lastSaveCheck: 0
	},
	_lastMagicCount: -1,
	_lastHpPct: -1, _lastXpPct: -1, _lastLevel: -1,
	_lastTime: -1, _lastCoins: -1, _lastKills: -1,
	_lastEnemies: -1, _lastDrops: -1, _lastPets: -1,
	_lastSaveCoins: -1, _lastResToast: null,
	_lastTopRightUpdate: 0,

	init: function () {
		this.container = document.getElementById('ui-container');
		this.hud = document.createElement('div');
		this.hud.style.pointerEvents = 'none';
		this.container.appendChild(this.hud);
		this._buildHUD();
		this._cacheDomElements();
		this.toastLayer = document.createElement('div');
		this.toastLayer.className = 'toast-layer';
		this.tooltip = document.createElement('div');
		this.tooltip.className = 'spell-tooltip';
		this.container.appendChild(this.tooltip);
		this.container.appendChild(this.toastLayer);
		this._buildDebugPanel();
		this._buildPauseButton();
		this.collectBonus = 0;
		this.autoPickEnabled = localStorage.getItem('ms2_autopick') === '1';
		WikiData.loadLanguage();
	},

	_buildHUD: function () { return UIHud._buildHUD.apply(this, arguments); },

	_cacheDomElements: function () { return UIHud._cacheDomElements.apply(this, arguments); },

	_makeButton: function (btnId, onClick) {
		var cfg = (CONFIG.buttons && CONFIG.buttons[btnId]) || { text: btnId, icon: null, sound: null };
		if (!cfg) cfg = { text: btnId, icon: null, sound: null };
		var btn = document.createElement('button');
		btn.className = 'ui-btn';
		btn.dataset.btnId = btnId;
		var inner = '';
		if (cfg.icon) inner += '<img src="' + cfg.icon + '" class="btn-icon" alt="" onerror="this.style.display=\'none\'">';
		inner += '<span class="btn-text">' + cfg.text + '</span>';
		btn.innerHTML = inner;
		btn.onclick = function (e) {
			if (cfg.sound && typeof AudioManager !== 'undefined') AudioManager.play(cfg.sound);
			if (onClick) onClick(e);
		};
		return btn;
	},

	_makeDraggable: function (panel, handle) {
		var isDragging = false;
		var offsetX = 0, offsetY = 0;
		var self = this;

		handle.addEventListener('pointerdown', function (e) {
			if (e.button !== 0) return;
			// 🆕 не перехватывать клики по интерактивным элементам и карточкам
			if (e.target.closest('button, input, select, textarea, a, .choice-card, .lib-tab, .pause-btn, .ui-btn, .menu-btn, .run-arrow, .info-btn, [data-magic], [data-info], [data-kind], [data-tab], [data-lang], .upg-dots')) return;
			var rect = panel.getBoundingClientRect();
			offsetX = e.clientX - rect.left;
			offsetY = e.clientY - rect.top;
			panel.style.width = rect.width + 'px';
			panel.style.height = rect.height + 'px';
			isDragging = true;
			handle.classList.add('dragging');
			try { handle.setPointerCapture(e.pointerId); } catch (err) { }
			// 🆕 не preventDefault — иначе клики по карточкам/кнопкам могут не срабатывать
		});

		handle.addEventListener('pointermove', function (e) {
			if (!isDragging) return;
			if (!handle.hasPointerCapture(e.pointerId)) return;

			// 🆕 ограничиваем панель в пределах экрана
			var maxLeft = Math.max(0, window.innerWidth - panel.offsetWidth);
			var maxTop = Math.max(0, window.innerHeight - panel.offsetHeight);
			var newLeft = Math.max(0, Math.min(e.clientX - offsetX, maxLeft));
			var newTop = Math.max(0, Math.min(e.clientY - offsetY, maxTop));

			panel.style.left = newLeft + 'px';
			panel.style.top = newTop + 'px';
			panel.style.right = 'auto';
			panel.style.bottom = 'auto';
			panel.style.transform = 'none';
		});

		handle.addEventListener('lostpointercapture', function () {
			isDragging = false;
			handle.classList.remove('dragging');
		});
	},

	_buildPauseButton: function () {
		var slot = document.getElementById('pause-slot');
		if (!slot) return;
		var btn = document.createElement('button');
		btn.className = 'ui-btn';
		btn.id = 'pause-btn';
		var cfg = (CONFIG.buttons && CONFIG.buttons.btn_pause) || {};
		if (cfg && cfg.icon) btn.innerHTML = '<img src="' + cfg.icon + '" class="btn-icon" alt="⏸" onerror="this.outerHTML=\'⏸\'">';
		else btn.textContent = '⏸';
		btn.style.cssText = 'font-size:18px;padding:6px 10px;pointer-events:auto;';
		btn.onclick = function () { UI.togglePause(); };
		slot.appendChild(btn);
		this.pauseBtn = btn;
		var settingsSlot = document.createElement('div');
		settingsSlot.className = 'settings-slot';
		var settingsBtn = document.createElement('button');
		settingsBtn.className = 'ui-btn';
		settingsBtn.id = 'settings-btn';
		settingsBtn.innerHTML = '⚙';
		settingsBtn.style.cssText = 'font-size:18px;padding:6px 10px;pointer-events:auto;';
		settingsBtn.onclick = function () {
			if (GameLogic.started) {
				// во время забега — ставим паузу и открываем настройки
				if (GameLogic.isRunning) {
					GameLogic.isRunning = false;
					//UI._settingsWasRunning = true;
				}
				document.body.classList.add('paused');
				UI.openScreen('settings');
				if (!GameLogic.isRunning) UI._settingsWasRunning = true;
			} else {
				UI.openScreen('settings');
			}
		};
		settingsSlot.appendChild(settingsBtn);
		document.getElementById('ui-container').appendChild(settingsSlot);
		window.addEventListener('keydown', function (e) {
			if (e.code === 'Space') { e.preventDefault(); UI.togglePause(); }
		});
	},

	// 🆕 единая верхняя полоса: back (слева) + title (центр) + actions (справа)
	_buildTopBar: function (opts) {
		opts = opts || {};
		var bar = document.createElement('div');
		bar.className = 'top-bar drag-handle';
		bar.style.cssText = 'display:flex;align-items:center;gap:10px;margin-bottom:14px;padding:8px 10px;background:rgba(30,40,80,0.5);border-radius:6px;flex-wrap:wrap;';

		// назад (слева)
		if (opts.back) {
			var back = document.createElement('button');
			back.className = 'ui-btn';
			back.id = opts.back.id || 'top-bar-back';
			back.textContent = opts.back.label || (Lang.t('back'));
			back.onclick = opts.back.onClick;
			bar.appendChild(back);
		}

		// заголовок (центр)
		if (opts.title !== undefined) {
			var title = document.createElement('span');
			title.style.cssText = 'font-size:18px;font-weight:bold;color:#7a9aff;text-shadow:0 0 8px #3a4a90;flex:1;text-align:center;';
			title.textContent = opts.title;
			bar.appendChild(title);
		}

		// произвольные элементы справа
		if (opts.actions) {
			for (var i = 0; i < opts.actions.length; i++) {
				bar.appendChild(opts.actions[i]);
			}
		}

		return bar;
	},

	togglePause: function () {
		if (!GameLogic.started) return;
		if (GameLogic.isRunning) {
			GameLogic.isRunning = false;
			if (this.pauseBtn) {
				var cfg = CONFIG.buttons && CONFIG.buttons.btn_resume;
				if (cfg && cfg.icon) this.pauseBtn.innerHTML = '<img src="' + cfg.icon + '" class="btn-icon" alt="▶" onerror="this.outerHTML=\'▶\'">';
				else this.pauseBtn.textContent = '▶';
			}
			this._openPauseScreen();
		} else {
			this._closePauseScreen();
			// 🆕 вернуть музыку биома при resume (с позиции паузы)
			if (GameLogic.started && GameLogic.currentRun) {
				var runCfg = CONFIG.runs[(GameLogic.currentRun || 1) - 1];
				if (runCfg && runCfg.music) {
					AudioManager.playMusic(runCfg.music, AudioManager._musicOffset);
				}
			}
			GameLogic._resumeAt = performance.now() + 1500;
			GameLogic.lastTime = performance.now();
			GameLogic.isRunning = true;
			GameLogic.started = true;
			document.body.classList.add('ingame');
			if (this.pauseBtn) {
				var cfg2 = CONFIG.buttons && CONFIG.buttons.btn_pause;
				if (cfg2 && cfg2.icon) this.pauseBtn.innerHTML = '<img src="' + cfg2.icon + '" class="btn-icon" alt="⏸" onerror="this.outerHTML=\'⏸\'">';
				else this.pauseBtn.textContent = '⏸';
			}
			this.toast(Lang.t('toast_resume'));
		}
	},

	_closePauseScreen: function () { return UIPause._closePauseScreen.apply(this, arguments); },

	_openPauseScreen: function () { return UIPause._openPauseScreen.apply(this, arguments); },

	_confirmExit: function () { return UIPause._confirmExit.apply(this, arguments); },

	_fmtTime: function () { return UIPause._fmtTime.apply(this, arguments); },

	_renderPauseTab: function () { return UIPause._renderPauseTab.apply(this, arguments); },

	_buildDebugPanel: function () {
		var panel = document.createElement('div');
		panel.className = 'debug-button';
		panel.id = 'debug-button';
		var toggle = document.createElement('button');
		toggle.className = 'ui-btn debug';
		toggle.id = 'debug-toggle';
		toggle.textContent = Lang.t('debug_btn');
		toggle.onclick = function () { panel.classList.toggle('open'); };
		panel.appendChild(toggle);
		var inner = document.createElement('div');
		inner.className = 'debug-inner';
		var self = this;
		var mk = function (label, fn) {
			var b = document.createElement('button');
			b.className = 'ui-btn debug';
			b.textContent = label;
			b.onclick = fn;
			inner.appendChild(b);
			return b;
		};
		mk(Lang.t('dbg_boss'), function () { if (GameLogic.player) NpcManager.forceBoss(GameLogic.player); });
		mk(Lang.t('dbg_skip'), function () { LevelSystem.skipToBoss(); });
		mk(Lang.t('dbg_collect'), function () { if (GameLogic.player) DropSystem.collectAll(GameLogic.player); });
		mk(Lang.t('dbg_artifact'), function () {
			var a = ArtifactSystem.rollArtifact();
			if (a) {
				if (a.isBag) {
					UI.toast(Lang.t('toast_bag') + Lang.t('bag_legendary'));
				} else {
					UI.toast(Lang.t('toast_artifact') + Lang.t('artifacts', a.id));
				}
			} else {
				UI.toast(Lang.t('toast_artifact_full'));
			}
		});
		mk(Lang.t('dbg_levelup'), function () { XPSystem.pending++; if (!UI.levelUpOpen) XPSystem._open(); });
		mk(Lang.t('dbg_panel'), function () {
			if (typeof DebugPanel !== 'undefined' && DebugPanel.toggle) DebugPanel.toggle();
			else UI.toast(Lang.t('toast_panel_unavailable'));
		});
		mk(Lang.t('dbg_collect400'), function () {
			if (!isFinite(self.collectBonus)) self.collectBonus = 0;
			self.collectBonus += 400;
			UI.toast(Lang.t('toast_collect_bonus') + self.collectBonus + ')');
		});
		var autoBtn = mk(Lang.t('dbg_autopick') + (self.autoPickEnabled ? Lang.t('dbg_on') : Lang.t('dbg_off')), function () {
			self.autoPickEnabled = !self.autoPickEnabled;
			autoBtn.textContent = Lang.t('dbg_autopick') + (self.autoPickEnabled ? Lang.t('dbg_on') : Lang.t('dbg_off'));
			UI.toast(self.autoPickEnabled ? Lang.t('toast_autopick_on') : Lang.t('toast_autopick_off'));
			localStorage.setItem('ms2_autopick', self.autoPickEnabled ? '1' : '0');   // ← добавить
			if (self.autoPickEnabled && UI.currentScreen === 'runShop') {
				UI.closeAll('run');
				try {
					BossFight.start(LevelSystem.elapsed, LevelSystem.bossFightCount);
					LevelSystem.bossFightCount++;
				} catch (e) { }
			}
			if (self.autoPickEnabled && UI.levelUpOpen) self._tryAutoPick();
		});
		mk(Lang.t('dbg_collisions'), function () {
			NpcManager.collisionsEnabled = !NpcManager.collisionsEnabled;
			this.textContent = Lang.t('dbg_collisions') + ': ' + (NpcManager.collisionsEnabled ? Lang.t('dbg_on') : Lang.t('dbg_off'));
		});
		mk(Lang.t('dbg_save'), function () { SaveSystem.saveCheckpoint('manual'); UI.toast(Lang.t('toast_save_ok')); });
		mk(Lang.t('dbg_reset'), function () {
			if (confirm(Lang.t('confirm_delete_progress'))) { SaveSystem.clear(); UI.toast(Lang.t('toast_save_cleared')); }
		});
		mk(Lang.t('dbg_clear_save'), function () {
			if (!confirm(Lang.t('confirm_clear_save'))) return;
			// 🆕 полная очистка: удаляем ВСЕ ключи, начинающиеся с ms2_ или magicSurvival_
			try {
				var keys = Object.keys(localStorage);
				for (var i = 0; i < keys.length; i++) {
					var k = keys[i];
					if (k.indexOf('ms2_') === 0 || k.indexOf('magicSurvival_') === 0) {
						localStorage.removeItem(k);
					}
				}
			} catch (e) { }
			// 🆕 сброс в памяти (без перезагрузки)
			if (typeof SaveSystem !== 'undefined') {
				SaveSystem.clear();
			}
			if (typeof UpgradeSystem !== 'undefined') {
				UpgradeSystem.shopLevels = {};
				UpgradeSystem.runLevels = {};
				for (var i = 0; i < CONFIG.upgrades.length; i++) {
					UpgradeSystem.shopLevels[CONFIG.upgrades[i].id] = 0;
					UpgradeSystem.runLevels[CONFIG.upgrades[i].id] = 0;
				}
				UpgradeSystem._recalc();
			}
			UI.toast(Lang.t('toast_save_cleared'));
		});
		mk(Lang.t('dbg_add_coins'), function () {
			var s = SaveSystem.load();
			s.totalCoins = (s.totalCoins || 0) + 1000;
			localStorage.setItem(SaveSystem.KEY, JSON.stringify(s));
			UI.toast(Lang.t('toast_add_coins') + s.totalCoins + ')');
		});
		mk(Lang.t('dbg_reset_arcana'), function () {
			if (!confirm(Lang.t('confirm_reset_arcana'))) return;
			var s = SaveSystem.load();
			s.shopUpgrades = {};
			s.arcanaCounter = 0;
			localStorage.setItem(SaveSystem.KEY, JSON.stringify(s));
			if (typeof UpgradeSystem !== 'undefined') {
				UpgradeSystem.shopLevels = {};
				for (var i = 0; i < CONFIG.upgrades.length; i++) {
					UpgradeSystem.shopLevels[CONFIG.upgrades[i].id] = 0;
				}
				UpgradeSystem._recalc();
				UpgradeSystem._applyToPlayer();
			}
			UI.toast(Lang.t('toast_arcana_reset'));
		});
		mk(Lang.t('dbg_lose'), function () {
			if (!GameLogic.player) return;
			var p = GameLogic.player;
			var penalty = 5 + p.maxHp * 0.05;
			UpgradeSystem._debugNegativeRegen = (UpgradeSystem._debugNegativeRegen || 0) - penalty;
			UpgradeSystem._recalc();
			UI.toast(Lang.t('toast_regen') + UpgradeSystem._debugNegativeRegen.toFixed(1) + ' ' + Lang.t('unit_hp_sec'));
		});
		panel.appendChild(inner);
		this.container.appendChild(panel);
	},

	_tryAutoPick: function () {
		if (!this.autoPickEnabled) return;
		if (!this.levelUpOpen) return;
		var choices = XPSystem.rollChoices();
		if (!choices.length) { XPSystem._forceClose(); return; }
		var first = choices[0];
		XPSystem.choose(first);
		var pickName = (first.type === 'magic') ? Lang.t('magics', first.id)
			: (first.type === 'stat') ? Lang.t('upgrades', first.id)
				: ((first.data && first.data.name) || first.id);
		this.toast(Lang.t('toast_autopick_on') + ' ' + pickName);
	},

	closeAll: function (reason) {
		// 🆕 снять затемнение настроек
		var ov2 = document.getElementById('settings-overlay');
		if (ov2) ov2.classList.remove('open');
		document.body.classList.remove('ingame', 'paused', 'gameover', 'levelup');
		this._closePauseScreen();
		var panels = this.container.querySelectorAll('.ui-panel');
		for (var i = 0; i < panels.length; i++) panels[i].remove();
		this.currentScreen = null;
		var reason = reason || 'modal';
		if (reason === 'start') {
			this.levelUpOpen = false;
			if (typeof XPSystem !== 'undefined') XPSystem.pending = 0;
			if (typeof LevelSystem !== 'undefined') LevelSystem.shopPending = false;
			if (typeof GameLogic !== 'undefined') GameLogic.isRunning = false;
		} else if (reason === 'run') {
			this.levelUpOpen = false;
			if (typeof XPSystem !== 'undefined') XPSystem.pending = 0;
			if (typeof LevelSystem !== 'undefined') LevelSystem.shopPending = false;
			if (typeof GameLogic !== 'undefined') {
				GameLogic.isRunning = true;
				GameLogic.started = true;
				GameLogic.lastTime = performance.now();
				//		  GameLogic._resumeAt = performance.now() + 1500;
				document.body.classList.add('ingame');
			}
		} else if (reason === 'levelup') {
			if (typeof GameLogic !== 'undefined') GameLogic.isRunning = false;
		} else if (reason === 'gameover') {
			this.levelUpOpen = false;
			if (typeof XPSystem !== 'undefined') XPSystem.pending = 0;
			if (typeof LevelSystem !== 'undefined') LevelSystem.shopPending = false;
			if (typeof GameLogic !== 'undefined') {
				GameLogic.isRunning = true;
				GameLogic.started = false;
			}
		}
	},

	closeScreen: function () {
		var panels = this.container.querySelectorAll('.ui-panel');
		for (var i = 0; i < panels.length; i++) panels[i].remove();
		var wasRunShop = (this.currentScreen === 'runShop');
		this.currentScreen = null;
		// 🆕 снять затемнение настроек
		var ov = document.getElementById('settings-overlay');
		if (ov) ov.classList.remove('open');

		if (this._settingsWasRunning) {
			this._settingsWasRunning = false;
			GameLogic.isRunning = true;
			GameLogic.lastTime = performance.now();
			GameLogic._resumeAt = performance.now() + 500;
			document.body.classList.remove('paused');
			document.body.classList.add('ingame');
		}
		// 🆕 вернуть музыку биома (если забег)
		if (GameLogic.started && GameLogic.currentRun) {
			var runCfg = CONFIG.runs[(GameLogic.currentRun || 1) - 1];
			if (runCfg && runCfg.music) {
				AudioManager.playMusic(runCfg.music);
			}
		}
		if (wasRunShop && typeof LevelSystem !== 'undefined' && LevelSystem.shopPending) {
			LevelSystem.shopPending = false;
			try {
				BossFight.start(LevelSystem.elapsed, LevelSystem.bossFightCount);
			} catch (e) {
				console.error('[UI] auto boss start failed:', e);
				GameLogic.isRunning = true;
			}
		}
	},

	// 🆕 приглушение при оверлеях забега
	_duckOverlay: function () {
		if (typeof AudioManager !== 'undefined') AudioManager.setDuck(0.2, 0.2);
	},
	_unduckOverlay: function () {
		if (typeof AudioManager !== 'undefined') AudioManager.clearDuck();
	},

	// 🐛 #2: слоты магий — исправленное обновление КД
	_ensureSpellSlots: function () { return UIHud._ensureSpellSlots.apply(this, arguments); },

	_updateSpellSlots: function () { return UIHud._updateSpellSlots.apply(this, arguments); },

	_updateRadar: function () { return UIHud._updateRadar.apply(this, arguments); },

	_updateSkillIcons: function () { return UIHud._updateSkillIcons.apply(this, arguments); },

	openArtifactChoice: function () { return UILevelUp.openArtifactChoice.apply(this, arguments); },

	update: function () { return UIHud.update.apply(this, arguments); },

	toast: function (msg) {
		if (!this.toastLayer) return;
		var el = document.createElement('div');
		el.className = 'toast';
		el.textContent = msg;
		this.toastLayer.appendChild(el);
		setTimeout(function () { el.style.transition = 'opacity 1s'; el.style.opacity = 0; }, 2000);
		setTimeout(function () { if (el.parentNode) el.remove(); }, 3000);
	},

	openStartScreen: function () { return UIScreens.openStartScreen.apply(this, arguments); },

	openRunSelect: function () { return UIScreens.openRunSelect.apply(this, arguments); },

	openMainMenu: function () { return UIScreens.openMainMenu.apply(this, arguments); },

	openPreRunShop: function () { return UIScreens.openPreRunShop.apply(this, arguments); },

	openMagicSelect: function () { return UIScreens.openMagicSelect.apply(this, arguments); },

	openExchange: function () { return UIScreens.openExchange.apply(this, arguments); },

	openLibrary: function () { return UIScreens.openLibrary.apply(this, arguments); },

	_renderLibraryTab: function () { return UIScreens._renderLibraryTab.apply(this, arguments); },

	openLevelUp: function () { return UILevelUp.openLevelUp.apply(this, arguments); },

	openScreen: function () { return UIScreens.openScreen.apply(this, arguments); },

	rebuild: function () {
		var s = this.currentScreen;
		if (s === 'splash') this.openStartScreen();
		else if (s === 'mainMenu') this.openMainMenu();
		else if (s === 'preRunShop') this.openPreRunShop();
		else if (s === 'magicSelect') this.openMagicSelect();
		else if (s === 'exchange') this.openExchange();
		else if (s === 'library') this.openLibrary();
		else if (s === 'levelup') this.openLevelUp();
		else if (s === 'runShop') this._openRunShop();
		else if (s === 'shop' || s === 'wiki' || s === 'rating' || s === 'settings') this.openScreen(s);
	},

	_openRunShop: function () { return UIShop._openRunShop.apply(this, arguments); },

	_renderRunShop: function () { return UIShop._renderRunShop.apply(this, arguments); },

	_renderShop: function () { return UIShop._renderShop.apply(this, arguments); },

	_renderWiki: function () { return UIScreens._renderWiki.apply(this, arguments); },

	_renderRating: function () { return UIScreens._renderRating.apply(this, arguments); },

	_renderSettings: function (panel) { return UISettings._renderSettings.call(this, panel); },
};