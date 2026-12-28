/* ============================================================
   WORLD.JS — мир без границ.
   Никаких wrapPos! Игрок может идти бесконечно в любую сторону.
   Объекты за пределами cullDist удаляются (память не растёт).
   ============================================================ */
var World = {
  // виртуальная "нулевая точка" — просто для справки
  originX: 0,
  originY: 0,

  // является ли позиция валидной (не NaN/Infinity)
  isValid: function (x, y) {
    return isFinite(x) && isFinite(y);
  },

  // есть ли граница (всегда false — мир бесконечный)
  hasBoundary: function () { return false; },

  // ограничение НЕ применяем — игрок может идти куда угодно
  clampPlayer: function (p) {
    // специально пусто — границ нет
  },

  // клип координат (без обёртки) — только санитизация
  sanitize: function (obj) {
    if (!isFinite(obj.x)) obj.x = 0;
    if (!isFinite(obj.y)) obj.y = 0;
  },

  // расстояние (обычное, без тора)
  dist: function (ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  },

  // обёртка для NPC/дропа — можно вернуть без изменений
  wrapPos: function (obj) {
    this.sanitize(obj);
  }
};