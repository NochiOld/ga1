/* ============================================================
   SPRITERESOLVER.JS — единый резолвер спрайтов для магий/behavior/ультимейтов.
   Приоритет: behavior-ассет (mod.asset) → magic-ассет → null (fallback).
   Ключи в Renderer.spriteCache:
     magic_<key>         — обычный спрайт магии (из magic.asset)
     beh_<key>_<artId>   — behavior-спрайт (из art.behavior, parts[2])
     magic_<ultId>       — ультимейт (из CONFIG.ultimates, путь ult_<id>.svg)
   ============================================================ */
   var SpriteResolver = {
    // Регистрация behavior-спрайта (вызывается из Renderer._preloadBehaviorSprites)
    registerBehavior: function (magicKey, artifactId, assetPath) {
      var key = 'beh_' + magicKey + '_' + artifactId;
      if (Renderer.spriteCache[key]) return key;
      Renderer._loadSprite(key, {
        path: assetPath,
        frameW: 128, frameH: 128, fps: 12,
        anim: { idle: [0, 1, 2, 3] }
      });
      return key;
    },
  
    // Резолв: что рисовать для sourceKey с данным mod.
    // Возвращает объект { img, frameW, frameH, fps, anim, _cacheKey } или null.
    resolve: function (sourceKey, mod) {
      if (!sourceKey) return null;
          // 🆕 пет: attack-спрайт
    if (sourceKey.indexOf('pet_') === 0) {
      var pa = Renderer.spriteCache[sourceKey + '_attack'];
      if (pa && pa.img && pa.img.complete) { pa._cacheKey = sourceKey + '_attack'; return pa; }
      return null;
    }
      // 1. behavior-спрайт
      if (mod && mod.asset && mod.sourceArtifact) {
        var bKey = 'beh_' + sourceKey + '_' + mod.sourceArtifact;
        var b = Renderer.spriteCache[bKey];
        if (b && b.img && b.img.complete) {
          b._cacheKey = bKey;
          return b;
        }
      }
      // 2. magic-спрайт
      var mKey = 'magic_' + sourceKey;
      var m = Renderer.spriteCache[mKey];
      if (m && m.img && m.img.complete) {
        m._cacheKey = mKey;
        return m;
      }
      // 3. fallback
      return null;
    }
  };