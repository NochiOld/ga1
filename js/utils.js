/* ============================================================
   UTILS.JS — математика + коллизии.
   ============================================================ */
var Utils = {
  dist: function (ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); },
  dist2: function (ax, ay, bx, by) { var dx = bx - ax, dy = by - ay; return dx * dx + dy * dy; },

  // 🐛 коллизия двух кругов по внешним радиусам
  overlap: function (ax, ay, ar, bx, by, br) {
    var dx = bx - ax, dy = by - ay, r = ar + br;
    return dx * dx + dy * dy <= r * r;
  },

  inRange: function (ax, ay, bx, by, r) {
    var dx = bx - ax, dy = by - ay;
    return dx * dx + dy * dy <= r * r;
  },

  applyBonus: function (base, bonuses) {
    var mul = 1;
    for (var i = 0; i < bonuses.length; i++) mul *= (1 + (bonuses[i] || 0));
    return base * mul;
  },

  angleDiff: function (a, b) {
    var d = Math.abs(a - b) % (Math.PI * 2);
    return d > Math.PI ? Math.PI * 2 - d : d;
  },

  clamp: function (v, min, max) { return v < min ? min : v > max ? max : v; },
  rand: function (min, max) { return min + Math.random() * (max - min); },
  pick: function (a) { return a[Math.floor(Math.random() * a.length)]; },
  normalize: function (dx, dy) { var l = Math.hypot(dx, dy) || 1; return { x: dx / l, y: dy / l }; },
  angleTo: function (ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); },
  lerp: function (a, b, t) { return a + (b - a) * t; },

  inSector: function (px, py, ox, oy, r, ac, aw) {
    var dx = px - ox, dy = py - oy, d = Math.hypot(dx, dy);
    if (d > r) return false;
    var diff = Math.atan2(dy, dx) - ac;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return Math.abs(diff) <= aw / 2;
  },

  // 🐛 точка внутри круга
  pointInCircle: function (px, py, cx, cy, cr) {
    var dx = px - cx, dy = py - cy;
    return dx * dx + dy * dy <= cr * cr;
  },
  
  lerpAngle: function (a, b, k) {
    var d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return a + d * k;
  }
};