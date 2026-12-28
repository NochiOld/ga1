/* ============================================================
   BESTIARY.JS — описания по id для ⓘ-кнопок.
   ============================================================ */
   var Bestiary = {
    getMagic: function (id) {
      var m = CONFIG.magics[id];
      if (!m) return Lang.t('msg_unknown_magic');
      var s = m.icon + ' ' + Lang.t('magics', id) + ' (' + m.school + ')\n' +
        Lang.t('best_type') + ': ' + m.type + '\n' +
        Lang.t('best_cd') + ': ' + m.kd + Lang.t('best_sec') + ' · ' +
        Lang.t('best_dmg') + ': ' + m.damage;
      if (m.radius) s += '\n' + Lang.t('best_radius') + ': ' + m.radius;
      if (m.dur) s += '\n' + Lang.t('best_dur') + ': ' + m.dur + Lang.t('best_sec');
      return s;
    },
    getArtifact: function (id) {
      var a = CONFIG.artifacts.find(function (x) { return x.id === id; });
      if (!a) return Lang.t('msg_unknown_artifact');
      return Lang.t('artifacts', id) + ' [' + a.rarity + ']\n' + Lang.t('artifacts_desc', id);
    },
    getFusion: function (id) {
      var f = CONFIG.fusions.find(function (x) { return x.id === id; });
      if (!f) return Lang.t('msg_unknown_fusion');
      return f.icon + ' ' + Lang.t('fusions', id) + '\n' +
        Lang.t('best_lvl') + ': ' + f.level + '\n' +
        Lang.t('best_magics') + ': ' + f.magics.join(' + ') + '\n' +
        Lang.t('fusions_desc', id);
    },
    getUltimate: function (id) {
      var u = CONFIG.ultimates.find(function (x) { return x.id === id; });
      if (!u) return Lang.t('msg_unknown_ultimate');
      return u.icon + ' ' + Lang.t('ultimates', id) + '\n' +
        Lang.t('best_lvl') + ': ' + u.level + '\n' +
        Lang.t('best_fusion') + ': ' + Lang.t('fusions', u.requires) + '\n' +
        Lang.t('ultimates_desc', id);
    },
    getUpgrade: function (id) {
      var u = CONFIG.upgrades.find(function (x) { return x.id === id; });
      if (!u) return Lang.t('msg_unknown_upgrade');
      return Lang.t('upgrades', id) + '\n' +
        (u.desc || (Lang.t('best_stat') + ': ' + Lang.t('stats', u.stat))) + '\n' +
        Lang.t('best_max') + ': ' + u.max + '\n' +
        Lang.t('best_price') + ': ' + u.baseCost + '💰';
    },
    getPet: function (id) {
      var p = CONFIG.pets ? CONFIG.pets.find(function (x) { return x.id === id; }) : null;
      if (!p) return Lang.t('msg_unknown_object');
      return p.icon + ' ' + (Lang.t('pets', id) || p.name) + '\n' +
        Lang.t('pets_desc', id) + '\n' +
        Lang.t('best_lvl') + ': ' + (p.donate ? '★' : p.level) + '\n' +
        Lang.t('best_dmg') + ': ' + p.damage + ' · ' + Lang.t('best_cd') + ': ' + p.interval + Lang.t('best_sec');
    },
    get: function (kind, id) {
      switch (kind) {
        case 'magic': return this.getMagic(id);
        case 'artifact': return this.getArtifact(id);
        case 'fusion': return this.getFusion(id);
        case 'ultimate': return this.getUltimate(id);
        case 'upgrade': return this.getUpgrade(id);
        case 'pet': return this.getPet(id);
        default: return Lang.t('msg_unknown_object');
      }
    }
  };