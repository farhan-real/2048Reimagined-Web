(function() {
  const VIS_SUB_ID = 'visualizer';

  function makeSlot(id) {
    const canvas = document.getElementById(id);
    return {
      canvas,
      ctx: canvas ? canvas.getContext('2d') : null,
      w: 0,
      h: 0,
      visible: false,
      count: 0,
      peaks: new Float32Array(0),
      variations: new Float32Array(0),
      grad: null,
      gradKey: -1
    };
  }

  class MusicVisualizer {
    constructor() {
      this.slots = {
        full: makeSlot('visualizer-full'),
        box: makeSlot('visualizer-box'),
        left: makeSlot('visualizer-edge-left'),
        right: makeSlot('visualizer-edge-right')
      };
      this.canvasFull = this.slots.full.canvas;
      this.canvasBox = this.slots.box.canvas;
      this.canvasEdgeLeft = this.slots.left.canvas;
      this.canvasEdgeRight = this.slots.right.canvas;

      this.mode = 'full';
      this.boxSize = 'medium';
      this.barCount = 65;
      this.hueOffset = 0;
      this.dpr = 1;
      this.currentTrackId = 'default';
      this.trackSeed = 1337;
      this.radii = [0, 0, 0, 0];
      this.hasRoundRect = typeof CanvasRenderingContext2D !== 'undefined' &&
        typeof CanvasRenderingContext2D.prototype.roundRect === 'function';
      this.running = false;
      this.resizePending = false;

      this.boundTick = (now, dt) => this.renderFrame(now, dt);
      window.addEventListener('resize', () => this.scheduleResize(), { passive: true });
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) this.pauseLoop();
        else if (this.mode !== 'off') this.start();
      });

      this.loadSettings();
      this.resize();
      if (!document.hidden) this.start();
    }

    loadSettings() {
      if (window.storage) {
        const s = window.storage.getMusicSettings();
        this.barCount = s.visualizerBarCount || 65;
        this.boxSize = s.visualizerBoxSize || 'medium';
        this.mode = s.visualizerMode || 'full';
        document.body.setAttribute('data-visualizer-mode', this.mode);
        document.body.setAttribute('data-box-size', this.boxSize);
      }
    }

    setBarCount(count) {
      this.barCount = Math.max(20, Math.min(120, count || 65));
      this.resetBuffers();
    }

    setBoxSize(size) {
      this.boxSize = size || 'medium';
      document.body.setAttribute('data-box-size', this.boxSize);
      this.resize();
    }

    setMode(mode) {
      this.mode = mode || 'full';
      document.body.setAttribute('data-visualizer-mode', this.mode);
      this.resize();
      if (this.mode === 'off') this.stop();
      else this.start();
    }

    setTrackSeed(seedStr) {
      if (!seedStr) return;
      this.currentTrackId = seedStr;
      let hash = 0;
      for (let i = 0; i < seedStr.length; i++) hash = ((hash << 5) - hash) + seedStr.charCodeAt(i);
      this.trackSeed = Math.abs(hash) || 1337;
      this.resetBuffers();
    }

    resetBuffers() {
      Object.values(this.slots).forEach(slot => {
        slot.count = 0;
        slot.peaks = new Float32Array(0);
        slot.variations = new Float32Array(0);
      });
    }

    generateVariations(count, seed = 1337) {
      const arr = new Float32Array(count);
      let s = Math.abs(seed) || 1337;
      const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
      rnd(); rnd();
      const denom = Math.max(1, count - 1);
      for (let i = 0; i < count; i++) {
        const frac = i / denom;
        const wave = Math.sin(frac * Math.PI * 6.2) * 0.08 + Math.cos(frac * Math.PI * 12.4) * 0.06;
        const alt = (i & 1) === 0 ? 0.06 : -0.06;
        const jitter = (rnd() - 0.5) * 0.15;
        arr[i] = Math.max(0.80, Math.min(1.20, 1.0 + wave + alt + jitter));
      }
      return arr;
    }

    scheduleResize() {
      if (this.resizePending) return;
      this.resizePending = true;
      requestAnimationFrame(() => {
        this.resizePending = false;
        this.resize();
      });
    }

    resizeSlot(slot, w, h) {
      if (!slot.canvas || !slot.ctx) {
        slot.visible = false;
        return;
      }
      const cleanW = Math.max(0, Math.round(w));
      const cleanH = Math.max(0, Math.round(h));
      slot.visible = cleanW > 0 && cleanH > 0;
      if (!slot.visible) return;

      const targetW = Math.round(cleanW * this.dpr);
      const targetH = Math.round(cleanH * this.dpr);
      if (slot.canvas.width !== targetW || slot.canvas.height !== targetH) {
        slot.canvas.width = targetW;
        slot.canvas.height = targetH;
        slot.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        slot.grad = null;
        slot.gradKey = -1;
      }
      slot.w = cleanW;
      slot.h = cleanH;
    }

    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2.0);
      const vw = window.innerWidth || 800;
      const vh = window.innerHeight || 800;
      const isLandscape = vw >= vh;
      const orientMode = document.body.getAttribute('data-orientation-mode') || 'auto';
      const showEdges = this.mode === 'full' && isLandscape && orientMode !== 'portrait';
      const showFull = this.mode === 'full' && !isLandscape;
      const showBox = this.mode === 'box';

      this.resizeSlot(this.slots.full, showFull ? vw : 0, showFull ? 160 : 0);

      if (showBox && this.slots.box.canvas) {
        const r = this.slots.box.canvas.getBoundingClientRect();
        const isDesktop = vw >= 768;
        let defW = isDesktop ? 230 : 148;
        let defH = isDesktop ? 108 : 70;
        if (this.boxSize === 'small') { defW = isDesktop ? 170 : 112; defH = isDesktop ? 80 : 52; }
        else if (this.boxSize === 'large') { defW = isDesktop ? 300 : 184; defH = isDesktop ? 140 : 86; }
        this.resizeSlot(this.slots.box, r.width > 0 ? r.width : defW, r.height > 0 ? r.height : defH);
      } else {
        this.slots.box.visible = false;
      }

      if (showEdges) {
        const edgeW = Math.max(130, Math.min(230, Math.round(vw * 0.125)));
        const edgeH = Math.max(200, vh - 105);
        this.resizeSlot(this.slots.left, edgeW, edgeH);
        this.resizeSlot(this.slots.right, edgeW, edgeH);
      } else {
        this.slots.left.visible = false;
        this.slots.right.visible = false;
      }
      this.resetBuffers();
    }

    start() {
      if (this.running || this.mode === 'off' || document.hidden) return;
      this.running = true;
      if (window.frameController) window.frameController.subscribe(VIS_SUB_ID, this.boundTick);
    }

    pauseLoop() {
      if (!this.running) return;
      this.running = false;
      if (window.frameController) window.frameController.unsubscribe(VIS_SUB_ID);
    }

    stop() {
      this.pauseLoop();
      this.clearAll();
    }

    clearAll() {
      Object.values(this.slots).forEach(slot => {
        if (slot.ctx && slot.w > 0 && slot.h > 0) slot.ctx.clearRect(0, 0, slot.w, slot.h);
      });
      this.resetBuffers();
    }

    ensureSlotBuffers(slot, count, seedOffset) {
      if (slot.count !== count) {
        slot.count = count;
        slot.peaks = new Float32Array(count);
        slot.variations = this.generateVariations(count, this.trackSeed + seedOffset);
      }
    }

    getSampleParams(now) {
      const me = window.musicEngine;
      const track = me && me.activePlaylist ? me.activePlaylist[me.currentIndex] : null;
      const trackId = track ? track.id : this.currentTrackId;
      const isPlaying = !!(me && me.isPlaying && me.audio && me.audio.currentTime > 0);
      return isPlaying
        ? { trackId, timeSec: me.audio.currentTime, mult: 1.0 }
        : { trackId, timeSec: (now / 1000) * 0.65, mult: 0.42 };
    }

    getGradient(slot, x0, y0, x1, y1, edgeStyle) {
      const hueKey = (this.hueOffset * 2) | 0;
      if (slot.grad && slot.gradKey === hueKey) return slot.grad;
      const grad = slot.ctx.createLinearGradient(x0, y0, x1, y1);
      if (edgeStyle) {
        grad.addColorStop(0, `hsla(${this.hueOffset}, 75%, 52%, 0.65)`);
        grad.addColorStop(0.5, `hsla(${(this.hueOffset + 25) % 360}, 70%, 58%, 0.85)`);
        grad.addColorStop(1, `hsla(${(this.hueOffset + 50) % 360}, 65%, 64%, 0.95)`);
      } else {
        grad.addColorStop(0, `hsla(${this.hueOffset}, 80%, 65%, 0.95)`);
        grad.addColorStop(0.5, `hsla(${(this.hueOffset + 25) % 360}, 70%, 55%, 0.85)`);
        grad.addColorStop(1, `hsla(${(this.hueOffset + 50) % 360}, 60%, 45%, 0.60)`);
      }
      slot.grad = grad;
      slot.gradKey = hueKey;
      return grad;
    }

    renderEdge(slot, count, dt, sample, isLeft) {
      if (!slot.visible || !window.PrecompiledVisualizer) return;
      const { ctx, w, h, peaks, variations } = slot;
      const slotSize = h / count;
      const barH = Math.max(3, slotSize * 0.62);
      const halfGap = (slotSize - barH) * 0.5;
      const maxW = (w - 10) * 0.86;
      const decay = w * 2.6 * dt;
      const bars = window.PrecompiledVisualizer.getBars(sample.trackId, sample.timeSec, count, variations, sample.mult);

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = this.getGradient(slot, isLeft ? 0 : w, 0, isLeft ? maxW : w - maxW, 0, true);
      ctx.beginPath();

      const radii = this.radii;
      const halfBarH = barH * 0.5;
      for (let i = 0; i < count; i++) {
        const target = Math.max(6, bars[count - 1 - i] * maxW);
        const prev = peaks[i];
        const barW = (!prev || target > prev) ? target : Math.max(target, prev - decay);
        peaks[i] = barW;

        const y = i * slotSize + halfGap;
        const x = isLeft ? 0 : (w - barW);
        if (this.hasRoundRect) {
          const r = Math.min(barW * 0.5, halfBarH, 3);
          if (isLeft) { radii[0] = 0; radii[1] = r; radii[2] = r; radii[3] = 0; }
          else { radii[0] = r; radii[1] = 0; radii[2] = 0; radii[3] = r; }
          ctx.roundRect(x, y, barW, barH, radii);
        } else {
          ctx.rect(x, y, barW, barH);
        }
      }
      ctx.fill();
    }

    renderVertical(slot, count, dt, sample, maxH, bottomOffset) {
      if (!slot.visible || !window.PrecompiledVisualizer) return;
      const { ctx, w, h, peaks, variations } = slot;
      const slotSize = w / count;
      const barW = Math.max(2, slotSize * 0.65);
      const halfGap = (slotSize - barW) * 0.5;
      const baseY = h - bottomOffset;
      const decay = h * 2.4 * dt;
      const bars = window.PrecompiledVisualizer.getBars(sample.trackId, sample.timeSec, count, variations, sample.mult);

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = this.getGradient(slot, 0, baseY - maxH, 0, baseY, false);
      ctx.beginPath();

      const radii = this.radii;
      radii[2] = 0; radii[3] = 0;
      const halfBarW = barW * 0.5;
      for (let i = 0; i < count; i++) {
        const shaped = Math.tanh(bars[i] * 1.1) * 0.94 * maxH;
        const target = shaped < 6 ? 6 : (shaped > maxH ? maxH : shaped);
        const prev = peaks[i];
        const barH = (!prev || target > prev) ? target : Math.max(target, prev - decay);
        peaks[i] = barH;

        const x = i * slotSize + halfGap;
        const y = baseY - barH;
        if (this.hasRoundRect) {
          const r = Math.min(halfBarW, barH * 0.5, 3);
          radii[0] = r; radii[1] = r;
          ctx.roundRect(x, y, barW, barH, radii);
        } else {
          ctx.rect(x, y, barW, barH);
        }
      }
      ctx.fill();
    }

    renderFrame(now, dt) {
      if (this.mode === 'off') {
        this.stop();
        return;
      }
      const stepDt = Math.min(dt || 0.033, 0.08);
      this.hueOffset = (this.hueOffset + stepDt * 26) % 360;
      const sample = this.getSampleParams(now || performance.now());

      if (this.mode === 'full') {
        if (this.slots.left.visible || this.slots.right.visible) {
          const edgeCount = Math.max(16, Math.min(90, Math.round(this.barCount * 0.75)));
          this.ensureSlotBuffers(this.slots.left, edgeCount, 1);
          this.ensureSlotBuffers(this.slots.right, edgeCount, 2);
          this.renderEdge(this.slots.left, edgeCount, stepDt, sample, true);
          this.renderEdge(this.slots.right, edgeCount, stepDt, sample, false);
        } else if (this.slots.full.visible) {
          this.ensureSlotBuffers(this.slots.full, this.barCount, 0);
          this.renderVertical(this.slots.full, this.barCount, stepDt, sample, this.slots.full.h - 6, 0);
        }
      } else if (this.mode === 'box' && this.slots.box.visible) {
        const ratio = this.boxSize === 'small' ? 0.32 : this.boxSize === 'large' ? 0.44 : 0.38;
        const count = Math.max(14, Math.min(48, Math.round(this.barCount * ratio)));
        this.ensureSlotBuffers(this.slots.box, count, 0);
        this.renderVertical(this.slots.box, count, stepDt, sample, this.slots.box.h - 8, 4);
      }
    }
  }

  window.MusicVisualizer = MusicVisualizer;
})();
