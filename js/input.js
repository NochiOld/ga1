/* ============================================================
   INPUT.JS — джойстик по клику на поле. Невидим при отпускании.
   ============================================================ */
var Input = {
  keys: {},
  mouse: { x: 0, y: 0, down: false },
  joy: { active: false, dx: 0, dy: 0, magnitude: 0, originX: 0, originY: 0 },
  _joyEl: null,
  _knobEl: null,

  init: function (canvas) {
    var self = this;
    window.addEventListener('keydown', function (e) {
      self.keys[e.code] = true;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) !== -1) e.preventDefault();
    });
    window.addEventListener('keyup', function (e) { self.keys[e.code] = false; });

      canvas.addEventListener('mousedown', function (e) {
        self._joyStart(e.clientX, e.clientY);
      });

    // 🕹 джойстик по клику на canvas
    window.addEventListener('mousemove', function (e) {
      if (self.joy.active) {
        self._joyMove(e.clientX, e.clientY);
      }
    });
    window.addEventListener('mouseup', function () {
      self._joyEnd();
    });
    canvas.addEventListener('pointerdown', function (e) {
      // игнорируем touch — для него есть отдельный обработчик ниже
      if (e.pointerType === 'touch') return;
      self._joyStart(e.clientX, e.clientY);
    });
    canvas.addEventListener('touchstart', function (e) {
      e.preventDefault();
      var t = e.touches[0];
      self._joyStart(t.clientX, t.clientY);
    }, { passive: false });
    window.addEventListener('touchmove', function (e) {
      if (self.joy.active) {
        e.preventDefault();
        var t = e.touches[0];
        self._joyMove(t.clientX, t.clientY);
      }
    }, { passive: false });
    window.addEventListener('touchend', function () { self._joyEnd(); });

    this._createJoyElements();
  },

  _createJoyElements: function () {
    var joy = document.createElement('div');
    joy.id = 'joystick-click';
    joy.style.cssText = 'position:fixed;width:100px;height:100px;border-radius:50%;background:rgba(100,150,255,0.15);border:2px solid rgba(180,200,255,0.4);pointer-events:none;display:none;z-index:9999';
    var knob = document.createElement('div');
    knob.style.cssText = 'position:absolute;left:50%;top:50%;width:40px;height:40px;margin-left:-20px;margin-top:-20px;border-radius:50%;background:rgba(150,180,255,0.5);border:2px solid rgba(200,220,255,0.8);pointer-events:none';
    joy.appendChild(knob);
    document.body.appendChild(joy);
    this._joyEl = joy;
    this._knobEl = knob;
  },

  _joyStart: function (clientX, clientY) {
    this.joy.active = true;
    this.joy.originX = clientX;
    this.joy.originY = clientY;
    this.joy.dx = 0; this.joy.dy = 0; this.joy.magnitude = 0;
    this._joyEl.style.display = 'block';
    // 🆕 position: fixed, координаты экрана, центр джойстика в точке клика
    this._joyEl.style.left = (clientX - 50) + 'px';
    this._joyEl.style.top = (clientY - 50) + 'px';
    this._knobEl.style.transform = 'translate(0,0)';
  },

  _joyMove: function (clientX, clientY) {
    if (!this.joy.active) return;
    var dx = clientX - this.joy.originX;
    var dy = clientY - this.joy.originY;
    var mag = Math.hypot(dx, dy);
    var maxR = 50;
    if (mag > maxR) { dx = dx / mag * maxR; dy = dy / mag * maxR; }
    this._knobEl.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    this.joy.dx = dx / maxR;
    this.joy.dy = dy / maxR;
    this.joy.magnitude = Math.min(1, mag / maxR);
  },
  _joyEnd: function () {
    this.joy.active = false;
    this.joy.dx = 0; this.joy.dy = 0; this.joy.magnitude = 0;
    if (this._joyEl) this._joyEl.style.display = 'none';
  },

  getMove: function () {
    if (this.joy.active && this.joy.magnitude > 0.15) {
      return { x: this.joy.dx, y: this.joy.dy };
    }
    var x = 0, y = 0;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) x -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) x += 1;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) y -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) y += 1;
    if (x === 0 && y === 0) return { x: 0, y: 0 };
    return Utils.normalize(x, y);
  }
};