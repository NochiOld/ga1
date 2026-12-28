/* ============================================================
   WIKIDATA.JS — содержимое вики на двух языках.
   ============================================================ */
var WikiData = {
  languages: ['ru', 'en'],
  current: 'ru',

  content: {
    ru: {
      title: 'Вики',
      tabs: [
        { name: 'Управление', text: 'WASD / стрелки или джойстик. Магии кастуются автоматически. Боссфайт каждые 5 минут.' },
        { name: 'Магии', text: '12 базовых магий, 6 стихий (fire/ice/lightning/dark/holy/wind). Авто-каст. Улучшаются в магазине.' },
        { name: 'Фьюжны', text: '8 фьюжнов открываются на ур.20/50/70 при наличии 2 магий нужной пары.' },
        { name: 'Резонанс', text: 'Каждый каст +8% к полосе стихии. При 100% — стихийный взрыв + бафф 8 сек.' },
        { name: 'Ультимейты', text: '3 ультимейта на ур.100 после фьюжна. Авто-каст с КД 15 сек.' },
        { name: 'Артефакты', text: '20 артефактов из сундуков элит. 4 редкости. Дают пассивные бонусы.' },
        { name: 'Питомцы', text: '3 фамильяра на ур.5/10/15. Фея стреляет, волк кусает, дракончик дышит огнём по площади.' },
        { name: 'Боссфайт', text: 'Каждые 5 минут. Нужно убить 100 врагов. Время забега замораживается.' },
        { name: 'Магазин', text: 'Только вне уровня. 30 улучшений по 5 уровней. Покупаются за монеты.' }
      ]
    },
    en: {
      title: 'Wiki',
      tabs: [
        { name: 'Controls', text: 'WASD / arrows or joystick. Spells auto-cast. Boss fight every 5 minutes.' },
        { name: 'Spells', text: '12 base spells, 6 elements (fire/ice/lightning/dark/holy/wind). Auto-cast. Upgraded in shop.' },
        { name: 'Fusions', text: '8 fusions unlock at lvl 20/50/70 when you own 2 spells of the required pair.' },
        { name: 'Resonance', text: 'Each cast +8% to element bar. At 100% — elemental burst + 8 sec buff.' },
        { name: 'Ultimates', text: '3 ultimates at lvl 100 after a fusion. Auto-cast, 15 sec cooldown.' },
        { name: 'Artifacts', text: '20 artifacts from elite chests. 4 rarities. Passive bonuses.' },
        { name: 'Pets', text: '3 familiars at lvl 5/10/15. Fairy shoots, wolf bites, dragon breathes fire in area.' },
        { name: 'Boss fight', text: 'Every 5 minutes. Kill 100 enemies. Run timer freezes.' },
        { name: 'Shop', text: 'Out-of-run only. 30 upgrades × 5 levels. Paid with coins.' }
      ]
    }
  },

  setLanguage: function (lang) {
    if (this.languages.indexOf(lang) === -1) return;
    this.current = lang;
    try { localStorage.setItem('ms2_lang', lang); } catch (e) {}
  },

  loadLanguage: function () {
    try {
      var l = localStorage.getItem('ms2_lang');
      if (l && this.languages.indexOf(l) !== -1) this.current = l;
    } catch (e) {}
  },

  get: function () {
    return this.content[this.current] || this.content.ru;
  }
};