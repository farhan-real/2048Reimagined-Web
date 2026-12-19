(function() {
  class SettingsUI {
    constructor(parentUI) {
      this.parent = parentUI;
      this.slideHapticVal = 8;
      this.mergeHapticVal = 18;
      this.orientationMode = "auto";

      this.initElements();
      this.setupEvents();
      this.setupVisualizerSettings();
    }

    initElements() {
      this.slideSlider = document.getElementById('slider-slide-speed');
      this.partLifeSlider = document.getElementById('slider-part-life');
      this.partDensitySlider = document.getElementById('slider-part-density');
      this.lblSlideSpeed = document.getElementById('lbl-slide-speed');
      this.lblPartLife = document.getElementById('lbl-part-life');
      this.lblPartDensity = document.getElementById('lbl-part-density');

      this.sfxVolumeSlider = document.getElementById('slider-sfx-volume');
      this.musicVolumeSlider = document.getElementById('slider-settings-music-volume');
      this.lblSfxVolume = document.getElementById('lbl-sfx-volume');
      this.lblMusicVolume = document.getElementById('lbl-settings-music-volume');

      this.particlesCheckbox = document.getElementById('toggle-particles');
      this.soundCheckbox = document.getElementById('toggle-sound');
      this.deterministicCheckbox = document.getElementById('toggle-deterministic');
      this.confirmExitCheckbox = document.getElementById('toggle-confirm-exit');
      this.showTimerCheckbox = document.getElementById('toggle-show-timer');
      this.disableAnalyticsCheckbox = document.getElementById('toggle-disable-analytics');

      this.settingsBarsSlider = document.getElementById('slider-settings-visualizer-bars');
      this.lblSettingsBars = document.getElementById('lbl-settings-visualizer-bars');
      this.settingsBoxCard = document.getElementById('card-settings-box-size');

      this.targetFpsSlider = document.getElementById('slider-target-fps');
      this.lblTargetFps = document.getElementById('lbl-target-fps');
      this.subtextTargetFps = document.getElementById('subtext-target-fps');
    }

    setupEvents() {
      this.slideSlider.addEventListener('input', () => this.updateSliderLabels());
      this.partLifeSlider.addEventListener('input', () => this.updateSliderLabels());
      this.partDensitySlider.addEventListener('input', () => this.updateSliderLabels());
      this.showTimerCheckbox.addEventListener('change', () => this.applyTimerVisibility());

      if (this.sfxVolumeSlider) this.sfxVolumeSlider.addEventListener('input', () => this.updateSfxVolume());
      if (this.musicVolumeSlider) this.musicVolumeSlider.addEventListener('input', () => this.updateMusicVolume());
      this.setupTargetFpsSlider();

      this.setupOrientationTabs();
      this.setupHapticTabs();
    }

    setupTargetFpsSlider() {
      if (!this.targetFpsSlider) return;
      const syncBounds = (hz) => {
        this.targetFpsSlider.min = '20';
        this.targetFpsSlider.max = String(hz);
        const saved = window.storage && typeof window.storage.getTargetFps === 'function'
          ? window.storage.getTargetFps()
          : null;
        const val = (saved === null || saved >= hz) ? hz : Math.max(20, saved);
        this.targetFpsSlider.value = String(val);
        this.updateTargetFpsLabel(val, hz);
      };

      if (window.frameController) {
        window.frameController.onDetect((hz) => syncBounds(hz));
      }

      this.targetFpsSlider.addEventListener('input', () => {
        const fc = window.frameController;
        const maxHz = fc ? fc.getDetectedHz() : 60;
        const val = Math.max(20, Math.min(maxHz, parseInt(this.targetFpsSlider.value, 10) || maxHz));
        this.updateTargetFpsLabel(val, maxHz);
        if (fc) fc.setTargetFps(val >= maxHz ? null : val);
      });
    }

    updateTargetFpsLabel(val, maxHz) {
      if (this.lblTargetFps) {
        if (val >= maxHz) this.lblTargetFps.textContent = `Max (${maxHz} FPS)`;
        else if (val <= 24) this.lblTargetFps.textContent = `Eco (${val} FPS)`;
        else this.lblTargetFps.textContent = `${val} FPS`;
      }
      if (this.subtextTargetFps) {
        this.subtextTargetFps.textContent = val >= maxHz
          ? `Display rate: ${maxHz} FPS. Lower values skip extra frames to save battery.`
          : `Display rate: ${maxHz} FPS. Sleeps between frames once ${val} FPS is met.`;
      }
    }

    setupVisualizerSettings() {
      const modeGroup = document.getElementById('group-settings-visualizer-mode');
      if (modeGroup) {
        modeGroup.querySelectorAll('.tab-btn').forEach(btn => {
          btn.addEventListener('click', () => {
            const mode = btn.getAttribute('data-mode');
            modeGroup.querySelectorAll('.tab-btn').forEach(b => {
              const active = b.getAttribute('data-mode') === mode;
              b.classList.toggle('active', active);
              b.setAttribute('aria-pressed', String(active));
            });
            if (this.settingsBoxCard) this.settingsBoxCard.style.display = (mode === 'box') ? 'flex' : 'none';
            if (window.musicEngine) {
              window.musicEngine.visualizer.setMode(mode);
              window.musicEngine.saveSettings();
            }
            if (this.parent && this.parent.music) this.parent.music.syncVisualizerTabs(mode);
          });
        });
      }

      const boxGroup = document.getElementById('group-settings-visualizer-box-size');
      if (boxGroup) {
        boxGroup.querySelectorAll('.tab-btn').forEach(btn => {
          btn.addEventListener('click', () => {
            const size = btn.getAttribute('data-size');
            boxGroup.querySelectorAll('.tab-btn').forEach(b => {
              const active = b.getAttribute('data-size') === size;
              b.classList.toggle('active', active);
              b.setAttribute('aria-pressed', String(active));
            });
            if (window.musicEngine) {
              window.musicEngine.visualizer.setBoxSize(size);
              window.musicEngine.saveSettings();
            }
            if (this.parent && this.parent.music) this.parent.music.syncBoxSizeTabs(size);
          });
        });
      }

      if (this.settingsBarsSlider) {
        this.settingsBarsSlider.addEventListener('input', () => {
          const val = parseInt(this.settingsBarsSlider.value);
          this.updateBarsLabel(val);
          if (window.musicEngine && window.musicEngine.visualizer) {
            window.musicEngine.visualizer.setBarCount(val);
            window.musicEngine.saveSettings();
          }
          const musicSlider = document.getElementById('slider-visualizer-bars');
          const musicBadge = document.getElementById('lbl-visualizer-bars');
          if (musicSlider) musicSlider.value = val;
          if (musicBadge) musicBadge.textContent = this.lblSettingsBars.textContent;
        });
      }
    }

    updateBarsLabel(barCount) {
      if (!this.lblSettingsBars) return;
      let text = '';
      if (barCount <= 35) text = `Minimal (${barCount} bars)`;
      else if (barCount <= 55) text = `Normal (${barCount} bars)`;
      else if (barCount <= 85) text = `Dense (${barCount} bars)`;
      else text = `Extreme (${barCount} bars)`;
      this.lblSettingsBars.textContent = text;
    }

    setupOrientationTabs() {
      const container = document.getElementById('group-orientation-mode');
      if (!container) return;
      container.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          container.querySelectorAll('.tab-btn').forEach(b => {
            const active = b === btn;
            b.classList.toggle('active', active);
            b.setAttribute('aria-pressed', String(active));
          });
          this.orientationMode = btn.getAttribute('data-orientation') || 'auto';
          this.applyOrientation(this.orientationMode);
        });
      });
    }

    applyOrientation(mode) {
      document.body.setAttribute('data-orientation-mode', mode);
      if (window.AndroidBridge && typeof window.AndroidBridge.setOrientation === 'function') {
        window.AndroidBridge.setOrientation(mode);
      } else if (screen.orientation && typeof screen.orientation.lock === 'function') {
        if (mode === 'portrait') screen.orientation.lock('portrait').catch(() => {});
        else if (mode === 'landscape') screen.orientation.lock('landscape').catch(() => {});
        else if (screen.orientation.unlock) screen.orientation.unlock();
      }
      setTimeout(() => window.dispatchEvent(new Event('resize')), 100);
    }

    updateSfxVolume() {
      const val = parseInt(this.sfxVolumeSlider.value) || 0;
      if (this.lblSfxVolume) this.lblSfxVolume.textContent = val + '%';
      if (window.sound) window.sound.setVolume(val / 100);
    }

    updateMusicVolume() {
      const val = parseInt(this.musicVolumeSlider.value) || 0;
      if (this.lblMusicVolume) this.lblMusicVolume.textContent = val + '%';
      if (window.musicEngine) window.musicEngine.setVolume(val / 100);

      const modalVol = document.getElementById('slider-music-volume');
      const modalBadge = document.getElementById('lbl-music-modal-volume');
      if (modalVol) modalVol.value = val;
      if (modalBadge) modalBadge.textContent = val + '%';
    }

    setupHapticTabs() {
      const bindGroup = (id, cb) => {
        const container = document.getElementById(id);
        if (!container) return;
        container.querySelectorAll('.tab-btn').forEach(btn => {
          btn.addEventListener('click', () => {
            container.querySelectorAll('.tab-btn').forEach(b => {
              const active = b === btn;
              b.classList.toggle('active', active);
              b.setAttribute('aria-pressed', String(active));
            });
            const val = parseInt(btn.getAttribute('data-val'));
            cb(val);
            this.parent.triggerHaptic(val);
          });
        });
      };
      bindGroup('group-haptic-slide', (v) => { this.slideHapticVal = v; });
      bindGroup('group-haptic-merge', (v) => { this.mergeHapticVal = v; });
    }

    updateSliderLabels() {
      const speed = parseInt(this.slideSlider.value);
      this.lblSlideSpeed.textContent = speed === 0 ? "Instant (0ms)" : speed <= 90 ? `Snappy (${speed}ms)` : speed <= 180 ? `Smooth (${speed}ms)` : `Chill (${speed}ms)`;
      document.documentElement.style.setProperty('--slide-speed', speed + 'ms');

      const life = parseInt(this.partLifeSlider.value);
      this.lblPartLife.textContent = life <= 200 ? `Burst (${life}ms)` : life <= 500 ? `Normal (${life}ms)` : `Float (${(life / 1000).toFixed(1)}s)`;

      const density = parseInt(this.partDensitySlider.value);
      this.lblPartDensity.textContent = density <= 15 ? `Minimal (${density} qty)` : density <= 30 ? `Default (${density} qty)` : `High (${density} qty)`;
    }

    applyTimerVisibility() {
      if (this.showTimerCheckbox.checked) document.body.removeAttribute('data-hide-timer');
      else document.body.setAttribute('data-hide-timer', 'true');
    }

    load() {
      const s = window.storage.getSettings();
      const m = window.storage.getMusicSettings();

      this.slideHapticVal = s.slideHaptic;
      this.mergeHapticVal = s.mergeHaptic;
      this.orientationMode = s.orientationMode || "auto";

      this.slideSlider.value = s.slideSpeed;
      this.partLifeSlider.value = s.partLife;
      this.partDensitySlider.value = s.partDensity;
      this.particlesCheckbox.checked = s.particlesEnabled;
      this.soundCheckbox.checked = s.soundEnabled;
      this.deterministicCheckbox.checked = s.deterministicEnabled;
      this.confirmExitCheckbox.checked = s.confirmExitEnabled;
      this.showTimerCheckbox.checked = s.showTimerEnabled;
      if (this.disableAnalyticsCheckbox) this.disableAnalyticsCheckbox.checked = s.disableAnalytics;

      const sfxVol = s.sfxVolume !== undefined ? s.sfxVolume : 80;
      const musicVol = s.musicVolume !== undefined ? s.musicVolume : 75;

      if (this.sfxVolumeSlider) { this.sfxVolumeSlider.value = sfxVol; if (this.lblSfxVolume) this.lblSfxVolume.textContent = sfxVol + '%'; }
      if (this.musicVolumeSlider) { this.musicVolumeSlider.value = musicVol; if (this.lblMusicVolume) this.lblMusicVolume.textContent = musicVol + '%'; }

      if (this.settingsBarsSlider) {
        const bars = m.visualizerBarCount || 65;
        this.settingsBarsSlider.value = bars;
        this.updateBarsLabel(bars);
      }

      if (this.targetFpsSlider) {
        const fc = window.frameController;
        const maxHz = fc ? fc.getDetectedHz() : 60;
        this.targetFpsSlider.max = String(maxHz);
        const savedFps = s.targetFps;
        const fpsVal = (savedFps === null || savedFps === undefined || savedFps >= maxHz) ? maxHz : Math.max(20, savedFps);
        this.targetFpsSlider.value = String(fpsVal);
        this.updateTargetFpsLabel(fpsVal, maxHz);
        if (fc) fc.setTargetFps(fpsVal >= maxHz ? null : fpsVal);
      }

      const mode = m.visualizerMode || "full";
      const modeGroup = document.getElementById('group-settings-visualizer-mode');
      if (modeGroup) {
        modeGroup.querySelectorAll('.tab-btn').forEach(b => {
          const active = b.getAttribute('data-mode') === mode;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', String(active));
        });
      }
      if (this.settingsBoxCard) this.settingsBoxCard.style.display = (mode === 'box') ? 'flex' : 'none';

      const boxSize = m.visualizerBoxSize || "medium";
      const boxGroup = document.getElementById('group-settings-visualizer-box-size');
      if (boxGroup) {
        boxGroup.querySelectorAll('.tab-btn').forEach(b => {
          const active = b.getAttribute('data-size') === boxSize;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', String(active));
        });
      }

      if (window.sound) { window.sound.enabled = s.soundEnabled; window.sound.setVolume(sfxVol / 100); }
      if (window.musicEngine) window.musicEngine.setVolume(musicVol / 100);

      this.updateSliderLabels();
      this.applyTimerVisibility();
      this.applyOrientation(this.orientationMode);

      const syncTab = (id, val, attr) => {
        const c = document.getElementById(id);
        if (!c) return;
        c.querySelectorAll('.tab-btn').forEach(btn => {
          const active = btn.getAttribute(attr) === String(val);
          btn.classList.toggle('active', active);
          btn.setAttribute('aria-pressed', String(active));
        });
      };
      syncTab('group-haptic-slide', this.slideHapticVal, 'data-val');
      syncTab('group-haptic-merge', this.mergeHapticVal, 'data-val');
      syncTab('group-orientation-mode', this.orientationMode, 'data-orientation');
    }

    applyAnalyticsKillswitch(disabled) {
      const GTM_ID = 'GTM-5CVS6CNS';
      window['ga-disable-' + GTM_ID] = !!disabled;
      if (disabled) {
        window.gtag = function() {};
      } else if (!document.querySelector('script[src*="googletagmanager.com/gtm.js"]')) {
        window.dataLayer = window.dataLayer || [];
        window.gtag = function() { window.dataLayer.push(arguments); };
        window.gtag('js', new Date());
        const gtmScript = document.createElement('script');
        gtmScript.async = true;
        gtmScript.src = 'https://www.googletagmanager.com/gtm.js?id=' + GTM_ID;
        document.head.appendChild(gtmScript);
      }
    }

    save() {
      const disableAnalytics = this.disableAnalyticsCheckbox ? this.disableAnalyticsCheckbox.checked : false;
      const maxHz = window.frameController ? window.frameController.getDetectedHz() : 60;
      const rawFps = this.targetFpsSlider ? parseInt(this.targetFpsSlider.value, 10) : maxHz;
      const targetFps = (isNaN(rawFps) || rawFps >= maxHz) ? null : Math.max(20, rawFps);
      window.storage.saveSettings({
        slideSpeed: this.slideSlider.value,
        partLife: this.partLifeSlider.value,
        partDensity: this.partDensitySlider.value,
        particlesEnabled: this.particlesCheckbox.checked,
        soundEnabled: this.soundCheckbox.checked,
        sfxVolume: this.sfxVolumeSlider ? this.sfxVolumeSlider.value : 80,
        musicVolume: this.musicVolumeSlider ? this.musicVolumeSlider.value : 75,
        deterministicEnabled: this.deterministicCheckbox.checked,
        confirmExitEnabled: this.confirmExitCheckbox.checked,
        showTimerEnabled: this.showTimerCheckbox.checked,
        orientationMode: this.orientationMode,
        slideHaptic: this.slideHapticVal,
        mergeHaptic: this.mergeHapticVal,
        targetFps,
        disableAnalytics
      });
      if (window.frameController) window.frameController.setTargetFps(targetFps);
      if (window.sound) window.sound.enabled = this.soundCheckbox.checked;
      this.applyTimerVisibility();
      this.applyOrientation(this.orientationMode);
      this.applyAnalyticsKillswitch(disableAnalytics);
      document.documentElement.style.setProperty('--slide-speed', `${this.slideSlider.value}ms`);
    }
  }

  window.SettingsUI = SettingsUI;
})();
