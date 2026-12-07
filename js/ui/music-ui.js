(function() {
  class MusicUI {
    constructor(parentUI) {
      this.parent = parentUI;
      this.tempSelectedTrackIds = [];

      this.musicModal = document.getElementById('modal-music');
      this.titleDisplay = document.getElementById('music-title-display');
      this.artistDisplay = document.getElementById('music-artist-display');
      this.landscapeTitle = document.getElementById('landscape-track-title');
      this.landscapeArtist = document.getElementById('landscape-track-artist');
      this.landscapeVinyl = document.getElementById('landscape-vinyl-disc');

      this.currentTimeEl = document.getElementById('music-current-time');
      this.durationEl = document.getElementById('music-duration');
      this.progressBar = document.getElementById('music-progress-bar');
      this.vinylDisc = document.getElementById('vinyl-disc');
      this.btnPlay = document.getElementById('btn-music-play');
      this.btnPrev = document.getElementById('btn-music-prev');
      this.btnNext = document.getElementById('btn-music-next');
      this.volumeSlider = document.getElementById('slider-music-volume');
      this.volumeBadge = document.getElementById('lbl-music-modal-volume');
      this.activeCountEl = document.getElementById('music-active-count');
      this.checklistContainer = document.getElementById('track-checkbox-list');

      this.visualizerBarsSlider = document.getElementById('slider-visualizer-bars');
      this.lblVisualizerBars = document.getElementById('lbl-visualizer-bars');
      this.autoplayMusicCheckbox = document.getElementById('toggle-autoplay-music');

      this.setupEvents();
      this.setupVisualizerTabs();
      this.setupBoxSizeTabs();
      this.setupBarsSlider();
      this.setupAutoplayToggle();
    }

    setupEvents() {
      const togglePlay = () => { if (window.musicEngine) window.musicEngine.togglePlay(); };
      const nextTrack = () => { if (window.musicEngine) window.musicEngine.next(); };
      const prevTrack = () => { if (window.musicEngine) window.musicEngine.prev(); };

      this.btnPlay.addEventListener('click', togglePlay);
      this.btnNext.addEventListener('click', nextTrack);
      this.btnPrev.addEventListener('click', prevTrack);

      const landPlay = document.getElementById('btn-landscape-play');
      const landPrev = document.getElementById('btn-landscape-prev');
      const landNext = document.getElementById('btn-landscape-next');
      if (landPlay) landPlay.addEventListener('click', togglePlay);
      if (landPrev) landPrev.addEventListener('click', prevTrack);
      if (landNext) landNext.addEventListener('click', nextTrack);

      this.progressBar.addEventListener('input', (e) => {
        if (window.musicEngine) {
          window.musicEngine.isSeeking = true;
          window.musicEngine.seek(parseFloat(e.target.value) / 100);
        }
      });
      this.progressBar.addEventListener('change', () => { if (window.musicEngine) window.musicEngine.isSeeking = false; });

      if (this.volumeSlider) {
        this.volumeSlider.addEventListener('input', (e) => {
          const val = parseInt(e.target.value) || 0;
          if (this.volumeBadge) this.volumeBadge.textContent = val + '%';
          if (window.musicEngine) window.musicEngine.setVolume(val / 100);

          const settingsVol = document.getElementById('slider-settings-music-volume');
          const settingsBadge = document.getElementById('lbl-settings-music-volume');
          if (settingsVol) settingsVol.value = val;
          if (settingsBadge) settingsBadge.textContent = val + '%';
        });
      }
    }

    setupBarsSlider() {
      if (!this.visualizerBarsSlider) return;
      this.visualizerBarsSlider.addEventListener('input', () => {
        const val = parseInt(this.visualizerBarsSlider.value);
        this.updateBarsLabel(val);
        if (window.musicEngine && window.musicEngine.visualizer) {
          window.musicEngine.visualizer.setBarCount(val);
          window.musicEngine.saveSettings();
        }
        const settingsSlider = document.getElementById('slider-settings-visualizer-bars');
        const settingsBadge = document.getElementById('lbl-settings-visualizer-bars');
        if (settingsSlider) settingsSlider.value = val;
        if (settingsBadge) settingsBadge.textContent = this.lblVisualizerBars.textContent;
      });
    }

    updateBarsLabel(barCount) {
      if (!this.lblVisualizerBars) return;
      let text = '';
      if (barCount <= 35) text = `Minimal (${barCount} bars)`;
      else if (barCount <= 55) text = `Normal (${barCount} bars)`;
      else if (barCount <= 85) text = `Dense (${barCount} bars)`;
      else text = `Extreme (${barCount} bars)`;
      this.lblVisualizerBars.textContent = text;
      const settingsBadge = document.getElementById('lbl-settings-visualizer-bars');
      if (settingsBadge) settingsBadge.textContent = text;
    }

    setupAutoplayToggle() {
      if (!this.autoplayMusicCheckbox) return;
      this.autoplayMusicCheckbox.addEventListener('change', () => {
        const current = window.storage.getMusicSettings();
        current.autoplayMusicEnabled = this.autoplayMusicCheckbox.checked;
        window.storage.saveMusicSettings(current);
      });
    }

    updateTrackInfo(track) {
      if (!track) return;
      if (this.titleDisplay) this.titleDisplay.textContent = track.title;
      if (this.artistDisplay) this.artistDisplay.textContent = track.artistText;
      if (this.landscapeTitle) this.landscapeTitle.textContent = track.title;
      if (this.landscapeArtist) this.landscapeArtist.textContent = track.artistText;
      if (this.activeCountEl && window.musicEngine) {
        this.activeCountEl.textContent = `${window.musicEngine.activePlaylist.length} active tracks`;
      }
    }

    updatePlayState(isPlaying) {
      if (this.vinylDisc) this.vinylDisc.classList.toggle('playing', isPlaying);
      if (this.landscapeVinyl) this.landscapeVinyl.classList.toggle('playing', isPlaying);

      const playSvg = `<svg aria-hidden="true" focusable="false" width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 3 20 12 6 21 6 3"></polygon></svg>`;
      const pauseSvg = `<svg aria-hidden="true" focusable="false" width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"></rect><rect x="14" y="4" width="4" height="16" rx="1"></rect></svg>`;
      const landPlaySvg = `<svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 3 20 12 6 21 6 3"></polygon></svg>`;
      const landPauseSvg = `<svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"></rect><rect x="14" y="4" width="4" height="16" rx="1"></rect></svg>`;

      if (this.btnPlay) {
        this.btnPlay.innerHTML = isPlaying ? pauseSvg : playSvg;
        this.btnPlay.setAttribute('aria-label', isPlaying ? 'Pause' : 'Play');
      }
      const landPlay = document.getElementById('btn-landscape-play');
      if (landPlay) {
        landPlay.innerHTML = isPlaying ? landPauseSvg : landPlaySvg;
        landPlay.setAttribute('aria-label', isPlaying ? 'Pause' : 'Play');
      }
    }

    updateProgress(currentTime, duration) {
      if (duration > 0) this.progressBar.value = (currentTime / duration) * 100;
      else this.progressBar.value = 0;
      if (this.currentTimeEl) this.currentTimeEl.textContent = this.formatTime(currentTime);
      if (this.durationEl) this.durationEl.textContent = this.formatTime(duration);
    }

    formatTime(sec) {
      if (!sec || isNaN(sec)) return "0:00";
      return `${Math.floor(sec / 60)}:${Math.floor(sec % 60).toString().padStart(2, '0')}`;
    }

    renderChecklist() {
      if (!window.MusicData || !window.musicEngine) return;
      const allTracks = window.MusicData.getAvailableTracks();
      this.tempSelectedTrackIds = [...new Set(window.musicEngine.activePlaylist.map(t => t.id))];
      this.checklistContainer.replaceChildren();

      allTracks.forEach(t => {
        const isChecked = this.tempSelectedTrackIds.includes(t.id);
        const row = document.createElement('div');
        row.className = "track-select-item" + (isChecked ? " selected" : "");

        const info = document.createElement('div');
        info.className = "track-item-info";
        const titleSpan = document.createElement('span');
        titleSpan.className = "track-item-title";
        titleSpan.textContent = t.title;
        const artistSpan = document.createElement('span');
        artistSpan.className = "track-item-artist";
        artistSpan.textContent = t.artistText;
        info.append(titleSpan, artistSpan);

        const switchLabel = document.createElement('label');
        switchLabel.className = "switch";
        const input = document.createElement('input');
        input.type = "checkbox";
        input.checked = isChecked;
        input.setAttribute('aria-label', `${t.title} by ${t.artistText}`);
        const slider = document.createElement('span');
        slider.className = "switch-slider";
        switchLabel.append(input, slider);

        row.append(info, switchLabel);

        const syncTrackToggle = (checked) => {
          if (checked) {
            if (!this.tempSelectedTrackIds.includes(t.id)) {
              this.tempSelectedTrackIds.push(t.id);
            }
          } else {
            this.tempSelectedTrackIds = this.tempSelectedTrackIds.filter(id => id !== t.id);
          }
          input.checked = checked;
          row.classList.toggle('selected', checked);
        };

        input.addEventListener('change', () => {
          syncTrackToggle(input.checked);
        });

        row.addEventListener('click', (e) => {
          if (e.target.closest('label.switch')) return;
          syncTrackToggle(!input.checked);
        });

        this.checklistContainer.appendChild(row);
      });
    }

    setupVisualizerTabs() {
      const container = document.getElementById('group-visualizer-mode');
      if (!container) return;
      container.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const mode = btn.getAttribute('data-mode');
          this.syncVisualizerTabs(mode);
          if (window.musicEngine) {
            window.musicEngine.visualizer.setMode(mode);
            window.musicEngine.saveSettings();
          }
          const settingsGroup = document.getElementById('group-settings-visualizer-mode');
          if (settingsGroup) {
            settingsGroup.querySelectorAll('.tab-btn').forEach(b => {
              const active = b.getAttribute('data-mode') === mode;
              b.classList.toggle('active', active);
              b.setAttribute('aria-pressed', String(active));
            });
          }
        });
      });
    }

    syncVisualizerTabs(mode = "full") {
      const c = document.getElementById('group-visualizer-mode');
      if (c) {
        c.querySelectorAll('.tab-btn').forEach(btn => {
          const active = btn.getAttribute('data-mode') === mode;
          btn.classList.toggle('active', active);
          btn.setAttribute('aria-pressed', String(active));
        });
      }
      const boxCard = document.getElementById('card-box-size');
      if (boxCard) {
        boxCard.style.display = (mode === 'box') ? 'flex' : 'none';
      }
    }

    setupBoxSizeTabs() {
      const container = document.getElementById('group-visualizer-box-size');
      if (!container) return;
      container.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const size = btn.getAttribute('data-size');
          this.syncBoxSizeTabs(size);
          if (window.musicEngine) {
            window.musicEngine.visualizer.setBoxSize(size);
            window.musicEngine.saveSettings();
          }
          const settingsBox = document.getElementById('group-settings-visualizer-box-size');
          if (settingsBox) {
            settingsBox.querySelectorAll('.tab-btn').forEach(b => {
              const active = b.getAttribute('data-size') === size;
              b.classList.toggle('active', active);
              b.setAttribute('aria-pressed', String(active));
            });
          }
        });
      });
    }

    syncBoxSizeTabs(size = "medium") {
      const c = document.getElementById('group-visualizer-box-size');
      if (!c) return;
      c.querySelectorAll('.tab-btn').forEach(btn => {
        const active = btn.getAttribute('data-size') === size;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
    }

    syncAllMusicControls() {
      const s = window.storage.getMusicSettings();
      this.syncVisualizerTabs(s.visualizerMode || "full");
      this.syncBoxSizeTabs(s.visualizerBoxSize || "medium");
      if (this.visualizerBarsSlider) {
        this.visualizerBarsSlider.value = s.visualizerBarCount || 65;
        this.updateBarsLabel(s.visualizerBarCount || 65);
      }
      if (this.autoplayMusicCheckbox) this.autoplayMusicCheckbox.checked = s.autoplayMusicEnabled !== false;
    }
  }

  window.MusicUI = MusicUI;
})();