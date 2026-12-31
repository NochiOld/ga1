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
    musicSource: null,      // текущий AudioBufferSourceNode (музыка)
    musicPath: null,
    musicGain: null,        // GainNode для музыки
    sfxGain: null,          // GainNode для эффектов
    _pendingMusic: null,
    _sdkPaused: false,
  
    init: function () {
      var self = this;
      try {
        var mv = localStorage.getItem('ms2_music_volume');
        var sv = localStorage.getItem('ms2_sfx_volume');
        if (mv !== null) this.musicVolume = Math.max(0, Math.min(1, parseFloat(mv)));
        if (sv !== null) this.sfxVolume = Math.max(0, Math.min(1, parseFloat(sv)));
      } catch (e) {}
  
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
          self.ctx.resume().catch(function () {});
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
      }).catch(function () {});
    },
  
    // 🆕 playMusic (циклично)
    playMusic: function (path) {
      if (!path) return;
      if (this._sdkPaused) { this._pendingMusic = path; return; }
      if (this.musicPath === path && this.musicSource) return;
      this.stopMusic();
      if (!this.unlocked || !this.ctx) { this._pendingMusic = path; return; }
      var self = this;
      this._loadBuffer(path).then(function (buf) {
        if (self._sdkPaused) return;
        self.stopMusic();
        var src = self.ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        src.connect(self.musicGain);
        src.start(0);
        self.musicSource = src;
        self.musicPath = path;
      }).catch(function () {});
    },
  
    stopMusic: function () {
      if (this.musicSource) {
        try { this.musicSource.stop(0); } catch (e) {}
        this.musicSource = null;
      }
      this.musicPath = null;
    },
  
    setMusicVolume: function (v) {
      this.musicVolume = Math.max(0, Math.min(1, v));
      if (this.musicGain) this.musicGain.gain.value = this.musicVolume;
      try { localStorage.setItem('ms2_music_volume', String(this.musicVolume)); } catch (e) {}
    },
  
    setSfxVolume: function (v) {
      this.sfxVolume = Math.max(0, Math.min(1, v));
      if (this.sfxGain) this.sfxGain.gain.value = this.sfxVolume;
      try { localStorage.setItem('ms2_sfx_volume', String(this.sfxVolume)); } catch (e) {}
    }
  };