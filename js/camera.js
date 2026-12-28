/* ============================================================
   CAMERA.JS — жёсткое следование за игроком.
   ============================================================ */
var Camera = {
  x: 0, y: 0, shake: 0,
  init: function () { this.x = 0; this.y = 0; this.shake = 0; },
  follow: function (t, dt) {
    if (!t || !isFinite(t.x) || !isFinite(t.y)) return;
    this.x = t.x;
    this.y = t.y;
    if (this.shake > 0) this.shake -= dt * 3;
    if (this.shake < 0) this.shake = 0;
  },

  toScreen: function (wx, wy) {
    return { x: wx, y: wy }; 
  }

  /*toScreen: function (wx, wy) {  // 26.11.2026
    // координаты внутри логического поля (LW × LH)
    var LW = CONFIG.view.logicalWidth;
    var LH = CONFIG.view.logicalHeight;
    return {
      x: wx - this.x + LW / 2,
      y: wy - this.y + LH / 2
    };
  } */
};