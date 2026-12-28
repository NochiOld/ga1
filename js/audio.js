/* ============================================================
   AUDIO.JS — загрузка и воспроизведение звуков.
   🎵 Две шины громкости: music (фоновая) и sfx (всё остальное).
   Кэш Audio() по пути.
   Автоплей заблокирован браузером → включается после первого клика.
   ============================================================ */
   var AudioManager = {
    cache: {},
    unlocked: false,
    volume: 0.5,          // общая (legacy, не используется для новых)
    musicVolume: 0.5,     // 🆕 громкость фоновой музыки (0..1)
    sfxVolume: 0.7,       // 🆕 громкость эффектов (0..1)
    musicTrack: null,     // 🆕 текущий фоновый трек (Audio)
    musicPath: null,      // 🆕 путь текущей музыки
  
    init: function () {
      var self = this;
      // загрузка сохранённых громкостей
      try {
        var mv = localStorage.getItem('ms2_music_volume');
        var sv = localStorage.getItem('ms2_sfx_volume');
        if (mv !== null) this.musicVolume = Math.max(0, Math.min(1, parseFloat(mv)));
        if (sv !== null) this.sfxVolume = Math.max(0, Math.min(1, parseFloat(sv)));
      } catch (e) {}
  
      // 🐛 разблокировка звука после первого клика
      var unlock = function () {
        self.unlocked = true;
        document.removeEventListener('click', unlock);
        document.removeEventListener('keydown', unlock);
        // если была отложенная музыка — запустить
        if (self._pendingMusic) {
          var m = self._pendingMusic;
          self._pendingMusic = null;
          self.playMusic(m);
        }
      };
      document.addEventListener('click', unlock);
      document.addEventListener('keydown', unlock);
    },
  
    // 🆕 определить, музыка это или эффект (по пути)
    _isMusic: function (path) {
      if (!path) return false;
      return path.indexOf('/music/') !== -1 ||
             path.indexOf('\\music\\') !== -1 ||
             path.indexOf('music_') !== -1 ||
             path.indexOf('bgm') !== -1;
    },
  
    // 🆕 громкость для конкретного пути
    _volumeFor: function (path) {
      return this._isMusic(path) ? this.musicVolume : this.sfxVolume;
    },
  
    load: function (path) {
      if (!path) return null;                       // ✅ исправлено
      if (this.cache[path]) return this.cache[path];
      var audio = new Audio(path);
      audio.volume = this._volumeFor(path);
      audio.preload = 'auto';
      this.cache[path] = audio;
      return audio;
    },
  
    play: function (path) {
      if (!this.unlocked) return;                   // ✅ исправлено
      var audio = this.load(path);
      if (!audio) return;                           // ✅ исправлено
      try {
        audio.volume = this._volumeFor(path);
        audio.currentTime = 0;
        audio.play().catch(function () {});
      } catch (e) { /* ignore */ }
    },
  
    // 🆕 фоновая музыка (циклично)
    playMusic: function (path) {
      if (!path) return;
      // если уже играет этот трек — не перезапускать
      if (this.musicPath === path && this.musicTrack && !this.musicTrack.paused) return;
      // остановить предыдущий
      this.stopMusic();
      if (!this.unlocked) {
        this._pendingMusic = path;
        return;
      }
      var audio = this.load(path);
      if (!audio) return;
      try {
        audio.loop = true;
        audio.volume = this.musicVolume;
        audio.currentTime = 0;
        audio.play().catch(function () {});
        this.musicTrack = audio;
        this.musicPath = path;
      } catch (e) {}
    },
  
    stopMusic: function () {
      if (this.musicTrack) {
        try { this.musicTrack.pause(); this.musicTrack.currentTime = 0; } catch (e) {}
        this.musicTrack = null;
        this.musicPath = null;
      }
    },
  
    // 🆕 установить громкость музыки (0..1) + сохранить
    setMusicVolume: function (v) {
      this.musicVolume = Math.max(0, Math.min(1, v));
      if (this.musicTrack) this.musicTrack.volume = this.musicVolume;
      try { localStorage.setItem('ms2_music_volume', String(this.musicVolume)); } catch (e) {}
    },
  
    // 🆕 установить громкость эффектов (0..1) + сохранить
    setSfxVolume: function (v) {
      this.sfxVolume = Math.max(0, Math.min(1, v));
      // обновить громкость у всех закэшированных не-музыкальных
      for (var k in this.cache) {
        if (!this._isMusic(k)) {
          try { this.cache[k].volume = this.sfxVolume; } catch (e) {}
        }
      }
      try { localStorage.setItem('ms2_sfx_volume', String(this.sfxVolume)); } catch (e) {}
    }
  };