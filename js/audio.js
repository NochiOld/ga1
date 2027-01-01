/* ============================================================
   AUDIO.JS — Web Audio API (без <audio>, без системного плеера).
   🎵 Две шины: music (фоновая) и sfx (эффекты).
   ============================================================ */
var AudioManager = {
  ctx: null,              // AudioContext
  buffers: {},            // path → AudioBuffer
  loading: {},            // path → Promise
  unlocked: false,
  musicVolume: 0.5,
  sfxVolume: 0.7,
  _duckMusic: 1.0,   // 🆕 множитель музыки (1.0 = норм, 0.2 = приглушено)
  _duckSfx: 1.0,     // 🆕 множитель эффектов
  musicSource: null,      // текущий AudioBufferSourceNode (музыка)
  musicPath: null,
  musicGain: null,        // GainNode для музыки
  sfxGain: null,          // GainNode для эффектов
  _pendingMusic: null,
  _sdkPaused: false,

  init: function () {
    var self = this;
    try {
      var save = (typeof SaveSystem !== 'undefined') ? SaveSystem.load() : null;
      if (save && save.settings) {
        if (typeof save.settings.musicVolume === 'number') this.musicVolume = Math.max(0, Math.min(1, save.settings.musicVolume));
        if (typeof save.settings.sfxVolume === 'number') this.sfxVolume = Math.max(0, Math.min(1, save.settings.sfxVolume));
      }
    } catch (e) { }

    // AudioContext создаётся при первом клике (autoplay policy)
    var unlock = function () {
      if (!self.ctx) {
        try {
          self.ctx = new (window.AudioContext || window.webkitAudioContext)();
          self.musicGain = self.ctx.createGain();
          self.musicGain.gain.value = self.musicVolume;
          self.musicGain.connect(self.ctx.destination);
          self.sfxGain = self.ctx.createGain();
          self.sfxGain.gain.value = self.sfxVolume;
          self.sfxGain.connect(self.ctx.destination);
        } catch (e) { console.warn('[Audio] AudioContext failed:', e); }
      }
      if (self.ctx && self.ctx.state === 'suspended') {
        self.ctx.resume().catch(function () { });
      }
      self.unlocked = true;
      document.removeEventListener('click', unlock);
      document.removeEventListener('keydown', unlock);
      if (self._pendingMusic) {
        var m = self._pendingMusic;
        self._pendingMusic = null;
        self.playMusic(m);
      }
    };
    document.addEventListener('click', unlock);
    document.addEventListener('keydown', unlock);

    // 🆕 SDK-пауза / resume
    if (typeof ysdk !== 'undefined' && ysdk.on) {
      ysdk.on('game_api_pause', function () {
        self._sdkPaused = true;
        self.stopMusic();
      });
      ysdk.on('game_api_resume', function () {
        self._sdkPaused = false;
        if (self.musicPath) self.playMusic(self.musicPath);
      });
    }
    // 🆕 при сворачивании / смене вкладки — пауза звука
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        self._sdkPaused = true;
        self.stopMusic();
        // пауза всех sfx (Web Audio API — остановить gain? или просто _sdkPaused = true)
      } else {
        self._sdkPaused = false;
        if (self.sfxGain) self.sfxGain.gain.value = self.sfxVolume * (self._duckSfx || 1);
        if (self.musicPath) self.playMusic(self.musicPath);
      }
    });
  },

  _isMusic: function (path) {
    if (!path) return false;
    return path.indexOf('assets/music/') !== -1 ||
      path.indexOf('assets\\music\\') !== -1;
  },

  _volumeFor: function (path) {
    return this._isMusic(path) ? this.musicVolume : this.sfxVolume;
  },

  // 🆕 загрузка буфера (fetch + decodeAudioData)
  _loadBuffer: function (path) {
    var self = this;
    if (this.buffers[path]) return Promise.resolve(this.buffers[path]);
    if (this.loading[path]) return this.loading[path];
    if (!this.ctx) return Promise.reject('no ctx');
    this.loading[path] = fetch(path)
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.arrayBuffer();
      })
      .then(function (ab) { return self.ctx.decodeAudioData(ab); })
      .then(function (buf) {
        self.buffers[path] = buf;
        delete self.loading[path];
        return buf;
      })
      .catch(function (err) {
        console.warn('[Audio] load failed:', path, err && err.message);
        delete self.loading[path];
        throw err;
      });
    return this.loading[path];
  },

  // 🆕 play (sfx)
  play: function (path) {
    if (!path || !this.unlocked || !this.ctx || this._sdkPaused) return;
    var self = this;
    this._loadBuffer(path).then(function (buf) {
      if (self._sdkPaused) return;
      var src = self.ctx.createBufferSource();
      src.buffer = buf;
      src.connect(self.sfxGain);
      src.start(0);
    }).catch(function () { });
  },

  // 🆕 playMusic (циклично)
  playMusic: function (path, resumeOffset) {
    if (!path) return;
    if (this._sdkPaused) { this._pendingMusic = path; return; }
    var isSameTrack = (this.musicPath === path);
    var offset = (typeof resumeOffset === 'number') ? resumeOffset : (isSameTrack ? (this._musicOffset || 0) : 0);
    if (isSameTrack && this.musicSource) return; // уже играет
    if (!this.unlocked || !this.ctx) { this._pendingMusic = path; return; }
    var self = this;
    this._loadBuffer(path).then(function (buf) {
      if (self._sdkPaused) return;
      // остановить текущий source, не сбрасывая offset для того же трека
      if (self.musicSource) {
        try { self.musicSource.stop(0); } catch (e) { }
        self.musicSource = null;
      }
      var src = self.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(self.musicGain);
      try { src.start(0, offset); } catch (e) { src.start(0); }
      self.musicSource = src;
      self.musicPath = path;
      self._musicOffset = offset;
      self._musicStartAt = self.ctx.currentTime;
    }).catch(function () { });
  },

  // 🆕 пауза (сохраняет позицию и трек)
  pauseMusic: function () {
    if (this.musicSource) {
      try { this.musicSource.stop(0); } catch (e) { }
      if (this._musicStartAt !== null && this.ctx) {
        this._musicOffset = (this._musicOffset || 0) + (this.ctx.currentTime - this._musicStartAt);
      }
      this._musicStartAt = null;
      this.musicSource = null;
    }
  },
  // 🆕 полный стоп (сброс трека)
  stopMusic: function () {
    if (this.musicSource) {
      try { this.musicSource.stop(0); } catch (e) { }
      this.musicSource = null;
    }
    this.musicPath = null;
    this._musicOffset = 0;
    this._musicStartAt = null;
  },

  setMusicVolume: function (v) {
    this.musicVolume = Math.max(0, Math.min(1, v));
    this._applyMusicGain();
    if (typeof SaveSystem !== 'undefined') {
      SaveSystem.saveCheckpoint('settings', { musicVolume: this.musicVolume });
    }
  },

  setSfxVolume: function (v) {
    this.sfxVolume = Math.max(0, Math.min(1, v));
    this._applySfxGain();
    if (typeof SaveSystem !== 'undefined') {
      SaveSystem.saveCheckpoint('settings', { sfxVolume: this.sfxVolume });
    }
  },
  // 🆕 применить gain с учётом duck
  _applyMusicGain: function () {
    if (this.musicGain) {
      this.musicGain.gain.value = this.musicVolume * (this._duckMusic || 1);
    }
  },
  _applySfxGain: function () {
    if (this.sfxGain) {
      this.sfxGain.gain.value = this.sfxVolume * (this._duckSfx || 1);
    }
  },
  // 🆕 установить приглушение (0.2 = в 5 раз тише)
  setDuck: function (musicDuck, sfxDuck) {
    this._duckMusic = (typeof musicDuck === 'number') ? musicDuck : 1.0;
    this._duckSfx = (typeof sfxDuck === 'number') ? sfxDuck : 1.0;
    this._applyMusicGain();
    this._applySfxGain();
  },
  // 🆕 снять приглушение
  clearDuck: function () {
    this.setDuck(1.0, 1.0);
  },
};