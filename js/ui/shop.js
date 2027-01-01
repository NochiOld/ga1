/* ============================================================
   UI/SHOP.JS — Магазин перед забегом, магазин забега, аркана.
   Вынесено из ui.js. Все методы вызываются через UIShop.method.apply(UI, ...).
   ============================================================ */

var UIShop = {
  // 🆕 магазин перед забегом (аркана)
  _renderShop: function (container) {
    if (!container) return;
    container.innerHTML = '';
    var save = SaveSystem.load();
    var isInRun = GameLogic.started;
    var coins = isInRun ? ((GameLogic.player && GameLogic.player.coins) || 0) : (save.totalCoins || 0);
    var arcanaFree = save.arcanaFree || 0;
    var arcanaTotal = save.arcanaCounter || 0;
    var nextCost = 100 * (1 + arcanaTotal);

    // ---- собираем actions для верхней полосы ----
    var actions = [];

    // 🆕 «Принять знания» — перед «Купить аркана» (только preRunShop)
    if (UI.currentScreen === 'preRunShop') {
      var acceptBtn = document.createElement('button');
      acceptBtn.className = 'ui-btn';
      acceptBtn.id = 'pre-run-accept';
      acceptBtn.style.cssText = 'font-size:14px;padding:6px 12px;';
      acceptBtn.textContent = Lang.t('preRun_accept');
      acceptBtn.onclick = function () { UI.openMainMenu(); };
      actions.push(acceptBtn);
    }

    // деньги
    var money = document.createElement('div');
    money.style.cssText = 'color:#ffd700;font-size:16px;font-weight:bold;';
    money.textContent = Lang.t('hud_coins') + coins + (isInRun ? Lang.t('shop_run_suffix') : Lang.t('shop_save_coins'));
    actions.push(money);

    // аркана
    var arcanBox = document.createElement('div');
    arcanBox.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:16px;font-weight:bold;' +
      (arcanaFree > 0 ? 'color:#ffd700;text-shadow:0 0 10px #ffd700;' : 'color:#c080ff;');
    arcanBox.innerHTML = '<span>🔮 ' + Lang.t('shop_arcana_free') + ' <b>' + arcanaFree + '</b></span>';
    actions.push(arcanBox);

    // купить аркана
    var buyBtn = document.createElement('button');
    buyBtn.className = 'ui-btn primary';
    buyBtn.id = 'buy-arcana-btn';
    buyBtn.style.cssText = 'font-size:14px;padding:6px 12px;';
    buyBtn.textContent = Lang.t('shop_arcana_buy');
    buyBtn.onclick = function () {
      if (SaveSystem.buyArcana()) {
        UI.toast(Lang.t('toast_arcana_bought'));
        UI.openScreen('shop');
      } else {
        UI.toast(Lang.t('toast_no_money_arcana'));
      }
    };
    actions.push(buyBtn);

    // сброс (возвращает на preRunShop, как из главного меню)
    var resetBtn = document.createElement('button');
    resetBtn.className = 'ui-btn';
    resetBtn.textContent = '🔄';
    resetBtn.title = Lang.t('shop_arcana_reset');
    resetBtn.style.cssText = 'font-size:14px;padding:6px 12px;';
    resetBtn.onclick = function () {
      if (!confirm(Lang.t('shop_arcana_reset_confirm'))) return;
      SaveSystem.resetArcanaSpent();
      UpgradeSystem.shopLevels = {};
      for (var i = 0; i < CONFIG.upgrades.length; i++) UpgradeSystem.shopLevels[CONFIG.upgrades[i].id] = 0;
      UpgradeSystem._recalc();
      UpgradeSystem._applyToPlayer();
      UI.toast(Lang.t('toast_arcana_reset'));
      UI.openPreRunShop();
    };
    actions.push(resetBtn);

    // ---- верхняя полоса (единая) ----
    var header = this._buildTopBar({
      back: {
        id: 'shop-back',
        label: Lang.t('back'),
        onClick: function () { UI.openMainMenu(); }
      },
      title: '≡ ' + Lang.t('shop_title'),
      actions: actions
    });
    container.appendChild(header);

    // ---- сетка карточек ----
    var scrollWrap = document.createElement('div');
    scrollWrap.style.cssText = 'overflow-x:auto;overflow-y:hidden;padding-bottom:8px;cursor:grab;';
    var grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px;';
    var applyLayout = function () {
      if (window.innerWidth < 720) {
        grid.style.gridTemplateColumns = 'repeat(3, minmax(180px, 1fr))';
        grid.style.width = 'max-content';
      } else {
        grid.style.gridTemplateColumns = 'repeat(auto-fill, minmax(220px, 1fr))';
        grid.style.width = 'auto';
      }
    };
    applyLayout();
    window.addEventListener('resize', applyLayout);
    scrollWrap.appendChild(grid);
    container.appendChild(scrollWrap);

    // ---- карточки улучшений ----
    for (var i = 0; i < CONFIG.upgrades.length; i++) {
      (function (u) {
        if (!u) return;
        var lv = UpgradeSystem.shopLevels[u.id] || 0;
        var card = document.createElement('div');
        card.className = 'upg-card';
        card.dataset.id = u.id;
        card.style.cssText = 'background:#0e1530;border:1px solid #2a3a70;border-radius:8px;padding:10px;display:flex;flex-direction:column;gap:6px;';
        var title = document.createElement('div');
        title.style.cssText = 'font-size:13px;font-weight:bold;color:#7a9aff;';
        title.textContent = Lang.t('upgrades', u.id);
        var bonus = document.createElement('div');
        bonus.style.cssText = 'font-size:10px;color:#8aff8a;';
        var curLv = UpgradeSystem.runLevels[u.id] || 0;
        var curBonus = u.perLevel * curLv;
        var newBonus = u.perLevel * (curLv + 1);
        var fmt = (u.stat === 'maxHp' || u.stat === 'shield' || u.stat === 'flatDmg' || u.stat === 'burnDmg') ? '' : '%';
        bonus.textContent = Lang.t('shop_current') + ' ' + (curLv > 0 ? '+' + (curBonus * (fmt ? 100 : 1)).toFixed(1) + fmt : '—') +
          ' → ' + '+' + (newBonus * (fmt ? 100 : 1)).toFixed(1) + fmt;
        title.appendChild(bonus);
        card.appendChild(title);
        var desc = document.createElement('div');
        desc.style.cssText = 'font-size:10px;color:#aaa;';
        desc.textContent = Lang.t('upgrades_desc', u.id) || u.desc || '';
        card.appendChild(desc);
        var dots = document.createElement('div');
        dots.style.cssText = 'display:flex;gap:6px;justify-content:center;padding:6px 0;cursor:pointer;';
        dots.className = 'upg-dots';
        for (var d = 0; d < u.max; d++) {
          var dot = document.createElement('div');
          var filled = d < lv;
          dot.style.cssText = 'width:16px;height:16px;border-radius:50%;border:2px solid ' +
            (filled ? '#ffd700' : '#3a4a90') + ';background:' +
            (filled ? 'radial-gradient(circle,#fff8c0,#ffd700)' : 'transparent') + ';' +
            (filled ? 'box-shadow:0 0 8px #ffd700;' : '');
          dots.appendChild(dot);
        }
        dots.onclick = function (e) {
          e.stopPropagation();
          if (UpgradeSystem.applyArcana(u.id)) {
            UI.toast(Lang.t('toast_arcana_applied') + ' ' + Lang.t('upgrades', u.id));
            UI.openScreen('shop');
          } else {
            if (arcanaFree < 1) UI.toast(Lang.t('toast_arcana_empty'));
            else if (lv >= u.max) UI.toast(Lang.t('toast_upgrade_max'));
            else UI.toast(Lang.t('toast_arcana_empty'));
          }
        };
        card.appendChild(dots);
        grid.appendChild(card);
      })(CONFIG.upgrades[i]);
    }

    // ---- нижняя подпись (всегда видна, под сеткой) ----
    var info = document.createElement('div');
    info.id = 'arcana-info';
    info.style.cssText = 'color:#c080ff;font-size:14px;font-weight:bold;text-align:center;padding:8px;margin-top:8px;';
    info.textContent = Lang.t('shop_arcana_info')
      .replace('{n}', arcanaFree)
      .replace('{total}', arcanaTotal)
      .replace('{cost}', nextCost);
    container.appendChild(info);

    this._makeDraggable(container.closest('.ui-panel'), header);
  },

  // 🆕 магазин забега (перед боссом)
  _openRunShop: function () {
    UI.closeAll('modal');
    document.body.classList.add('paused');
    UI.currentScreen = 'runShop';
    var panel = document.createElement('div');
    panel.className = 'ui-panel';
    var h = '';
    h += '<h2>' + Lang.t('runShop_title') + '</h2>';
    h += '<div id="run-shop-content"></div>';
    h += '<div class="button-row">';
    h += '<button class="ui-btn primary" id="run-shop-continue">' + Lang.t('shop_continue') + '</button>';
    h += '</div>';
    panel.innerHTML = h;
    UI.container.appendChild(panel);
    this._renderRunShop(panel.querySelector('#run-shop-content'));

    var continueBtn = panel.querySelector('#run-shop-continue');
    if (continueBtn) {
      continueBtn.onclick = function () {
        UI.closeAll('run');
        try {
          BossFight.start(LevelSystem.elapsed, LevelSystem.bossFightCount);
        } catch (e) { console.error('Boss start failed:', e); }
      };
    }
    if (UI._makeDraggable) UI._makeDraggable(panel, panel);
  },

  _renderRunShop: function (container) {
    if (!container) return;
    container.innerHTML = '';
    var coins = (GameLogic.player && GameLogic.player.coins) || 0;
    var money = document.createElement('div');
    money.style.cssText = 'color:#4af;font-size:16px;margin-bottom:10px;text-align:center;';
    money.textContent = Lang.t('shop_run_coins') + coins;
    container.appendChild(money);

    var scrollWrap = document.createElement('div');
    scrollWrap.style.cssText = 'overflow-x:auto;overflow-y:hidden;padding-bottom:8px;cursor:grab;';
    var grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px;';
    var applyLayout = function () {
      if (window.innerWidth < 720) {
        grid.style.gridTemplateColumns = 'repeat(3, minmax(180px, 1fr))';
        grid.style.width = 'max-content';
      } else {
        grid.style.gridTemplateColumns = 'repeat(auto-fill, minmax(220px, 1fr))';
        grid.style.width = 'auto';
      }
    };
    applyLayout();
    window.addEventListener('resize', applyLayout);
    scrollWrap.appendChild(grid);
    container.appendChild(scrollWrap);

    for (var i = 0; i < CONFIG.upgrades.length; i++) {
      (function (u) {
        if (!u) return;
        var runLv = UpgradeSystem.runLevels[u.id] || 0;
        var maxed = runLv >= u.max;
        var card = document.createElement('div');
        card.className = 'upg-card' + (maxed ? ' maxed' : '');
        card.style.cssText = 'background:#0e1530;border:1px solid #1a3a5a;border-radius:8px;padding:10px;display:flex;flex-direction:column;gap:6px;';
        var title = document.createElement('div');
        title.style.cssText = 'font-size:13px;font-weight:bold;color:#4af;';
        title.textContent = Lang.t('upgrades', u.id);
        var bonus = document.createElement('div');
        bonus.style.cssText = 'font-size:10px;color:#8aff8a;';
        var curLv = UpgradeSystem.runLevels[u.id] || 0;
        var curBonus = u.perLevel * curLv;
        var newBonus = u.perLevel * (curLv + 1);
        var fmt = (u.stat === 'maxHp' || u.stat === 'shield' || u.stat === 'flatDmg' || u.stat === 'burnDmg') ? '' : '%';
        bonus.textContent = Lang.t('shop_current') + ' ' + (curLv > 0 ? '+' + (curBonus * (fmt ? 100 : 1)).toFixed(1) + fmt : '—') +
          ' → ' + '+' + (newBonus * (fmt ? 100 : 1)).toFixed(1) + fmt;
        title.appendChild(bonus);
        card.appendChild(title);
        var desc = document.createElement('div');
        desc.style.cssText = 'font-size:10px;color:#aaa;';
        desc.textContent = Lang.t('upgrades_desc', u.id) || u.desc || '';
        card.appendChild(desc);
        var dots = document.createElement('div');
        dots.style.cssText = 'display:flex;gap:6px;justify-content:center;padding:6px 0;cursor:pointer;';
        dots.className = 'upg-dots';
        for (var d = 0; d < u.max; d++) {
          var dot = document.createElement('div');
          var filled = d < runLv;
          dot.style.cssText = 'width:16px;height:16px;border-radius:50%;border:2px solid ' +
            (filled ? '#4af' : '#2a3a70') + ';background:' +
            (filled ? 'radial-gradient(circle,#a0e0ff,#4af)' : 'transparent') + ';' +
            (filled ? 'box-shadow:0 0 8px #4af;' : '');
          dots.appendChild(dot);
        }
        dots.onclick = function (e) {
          e.stopPropagation();
          var lv = UpgradeSystem.runLevels[u.id] || 0;
          if (lv >= u.max) { UI.toast(Lang.t('toast_upgrade_max')); return; }
          var merchant = UpgradeSystem.getStat('merchant') || 0;   // 🆕
          var cost = Math.floor(u.baseCost * (1 + lv * 0.8) * (1 - merchant));
          if (GameLogic.player.coins < cost) { UI.toast(Lang.t('toast_no_money_run')); return; }
          GameLogic.player.coins -= cost;
          UpgradeSystem.addRunLevel(u.id);
          UI.toast(Lang.t('shop_bought_run'));
          UI._renderRunShop(container);
        };
        card.appendChild(dots);
        if (!maxed) {
          var price = document.createElement('div');
          var merchant = UpgradeSystem.getStat('merchant') || 0;
          price.style.cssText = 'font-size:11px;color:#4af;text-align:center;margin-top:2px;';
          price.textContent = Math.floor(u.baseCost * (1 + runLv * 0.8) * (1 - merchant)) + ' 💰';
          card.appendChild(price);
        }
        grid.appendChild(card);
      })(CONFIG.upgrades[i]);
    }
  }
};