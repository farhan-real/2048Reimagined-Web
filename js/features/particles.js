(function() {
  const PART_SUB_ID = 'particles';
  const ALPHA_BUCKETS = 32;
  const TWO_PI = Math.PI * 2;
  const BASE_FRICTION = 0.93;

  class ParticleEngine {
    constructor() {
      this.canvas = document.getElementById('particle-canvas');
      this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
      this.capacity = 256;
      this.count = 0;
      this.px = new Float32Array(this.capacity);
      this.py = new Float32Array(this.capacity);
      this.vx = new Float32Array(this.capacity);
      this.vy = new Float32Array(this.capacity);
      this.size = new Float32Array(this.capacity);
      this.life = new Float32Array(this.capacity);
      this.maxLife = new Float32Array(this.capacity);
      this.colorIdx = new Uint16Array(this.capacity);
      this.palette = [];
      this.paletteMap = new Map();
      this.buckets = new Map();

      this.dpr = 1;
      this.width = 0;
      this.height = 0;
      this.running = false;
      this.resizePending = false;

      this.cachedGap = 10;
      this.cachedCellSize = 90;
      this.cachedDensity = 20;
      this.cachedLife = 450;
      this.cachedEnabled = true;

      this.boundTick = (now, dt) => this.renderFrame(dt);
      window.addEventListener('resize', () => this.scheduleResize(), { passive: true });
      this.bindSettingEvents();
      this.resize();
    }

    bindSettingEvents() {
      const toggle = document.getElementById('toggle-particles');
      const density = document.getElementById('slider-part-density');
      const life = document.getElementById('slider-part-life');

      if (toggle) toggle.addEventListener('change', () => { this.cachedEnabled = toggle.checked; });
      if (density) density.addEventListener('input', () => { this.cachedDensity = parseInt(density.value, 10) || 20; });
      if (life) life.addEventListener('input', () => { this.cachedLife = parseInt(life.value, 10) || 450; });
    }

    scheduleResize() {
      if (this.resizePending) return;
      this.resizePending = true;
      requestAnimationFrame(() => {
        this.resizePending = false;
        this.resize();
      });
    }

    resize() {
      if (!this.canvas || !this.ctx) return;
      const rect = this.canvas.getBoundingClientRect();
      this.dpr = Math.min(window.devicePixelRatio || 1, 2.0);
      this.width = rect.width;
      this.height = rect.height;
      this.canvas.width = Math.round(rect.width * this.dpr);
      this.canvas.height = Math.round(rect.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      const cell = document.querySelector('.grid-cell');
      if (cell) {
        const cellRect = cell.getBoundingClientRect();
        this.cachedCellSize = cellRect.width || 90;
      }
      const board = document.getElementById('board-container');
      if (board) {
        const style = getComputedStyle(board);
        this.cachedGap = parseFloat(style.getPropertyValue('--gap')) || 10;
      }
    }

    growPool(needed) {
      let nextCap = this.capacity;
      while (nextCap < needed) nextCap *= 2;
      const growFloat = (old) => {
        const arr = new Float32Array(nextCap);
        arr.set(old);
        return arr;
      };
      this.px = growFloat(this.px);
      this.py = growFloat(this.py);
      this.vx = growFloat(this.vx);
      this.vy = growFloat(this.vy);
      this.size = growFloat(this.size);
      this.life = growFloat(this.life);
      this.maxLife = growFloat(this.maxLife);
      const nextColor = new Uint16Array(nextCap);
      nextColor.set(this.colorIdx);
      this.colorIdx = nextColor;
      this.capacity = nextCap;
    }

    getColorIndex(color) {
      let idx = this.paletteMap.get(color);
      if (idx === undefined) {
        idx = this.palette.length;
        this.palette.push(color);
        this.paletteMap.set(color, idx);
      }
      return idx;
    }

    spawnMergeBurst(col, row, color) {
      if (!this.cachedEnabled || !this.ctx) return;

      const gap = this.cachedGap;
      const cellSize = this.cachedCellSize;
      const halfSize = cellSize * 0.5;
      const centerX = col * (cellSize + gap) + gap + halfSize;
      const centerY = row * (cellSize + gap) + gap + halfSize;
      const burstCount = this.cachedDensity;
      const duration = this.cachedLife;

      if (this.count + burstCount > this.capacity) {
        this.growPool(this.count + burstCount);
      }

      const cIdx = this.getColorIndex(color);
      let idx = this.count;
      for (let i = 0; i < burstCount; i++) {
        const theta = Math.random() * TWO_PI;
        const cos = Math.cos(theta);
        const sin = Math.sin(theta);
        const absC = Math.abs(cos);
        const absS = Math.abs(sin);

        let sx;
        let sy;
        if (absC > absS) {
          const sgn = cos >= 0 ? 1 : -1;
          sx = centerX + sgn * halfSize;
          sy = centerY + sgn * halfSize * (sin / cos);
        } else {
          const sgn = sin >= 0 ? 1 : -1;
          sx = centerX + sgn * halfSize * (cos / sin);
          sy = centerY + sgn * halfSize;
        }

        const offsetDist = Math.random() * 4 + 1;
        const velocity = Math.random() * 85 + 75;
        this.px[idx] = sx + cos * offsetDist;
        this.py[idx] = sy + sin * offsetDist;
        this.vx[idx] = cos * velocity;
        this.vy[idx] = sin * velocity;
        this.size[idx] = Math.random() * 2.5 + 1.2;
        this.life[idx] = duration;
        this.maxLife[idx] = duration;
        this.colorIdx[idx] = cIdx;
        idx++;
      }
      this.count = idx;

      if (!this.running) {
        this.running = true;
        if (window.frameController) window.frameController.subscribe(PART_SUB_ID, this.boundTick);
      }
    }

    stopLoop() {
      if (!this.running) return;
      this.running = false;
      if (window.frameController) window.frameController.unsubscribe(PART_SUB_ID);
    }

    clear() {
      this.count = 0;
      this.buckets.clear();
      this.palette.length = 0;
      this.paletteMap.clear();
      if (this.ctx) this.ctx.clearRect(0, 0, this.width, this.height);
      this.stopLoop();
    }

    renderFrame(dt) {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const stepDt = Math.min(dt || 0.016, 0.1);
      // Scale damping to 60Hz reference so particle motion matches at any target FPS.
      const friction = Math.pow(BASE_FRICTION, stepDt * 60);
      const lifeDec = stepDt * 1000;

      ctx.clearRect(0, 0, this.width, this.height);

      const { px, py, vx, vy, size, life, maxLife, colorIdx } = this;
      const buckets = this.buckets;
      buckets.forEach(list => { list.length = 0; });

      let i = 0;
      while (i < this.count) {
        const nextLife = life[i] - lifeDec;
        if (nextLife <= 0) {
          const last = --this.count;
          if (i < last) {
            px[i] = px[last];
            py[i] = py[last];
            vx[i] = vx[last];
            vy[i] = vy[last];
            size[i] = size[last];
            life[i] = life[last];
            maxLife[i] = maxLife[last];
            colorIdx[i] = colorIdx[last];
          }
          continue;
        }
        life[i] = nextLife;
        const nvx = vx[i] * friction;
        const nvy = vy[i] * friction;
        vx[i] = nvx;
        vy[i] = nvy;
        px[i] += nvx * stepDt;
        py[i] += nvy * stepDt;

        const alphaBin = Math.min(ALPHA_BUCKETS, Math.max(1, Math.round((nextLife / maxLife[i]) * ALPHA_BUCKETS)));
        const key = (colorIdx[i] << 6) | alphaBin;
        let list = buckets.get(key);
        if (!list) {
          list = [];
          buckets.set(key, list);
        }
        list.push(i);
        i++;
      }

      // Batch circles by color and quantized alpha with zero save/restore calls.
      buckets.forEach((list, key) => {
        if (list.length === 0) return;
        const cIdx = key >> 6;
        const alpha = (key & 63) / ALPHA_BUCKETS;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = this.palette[cIdx];
        ctx.beginPath();
        for (let j = 0; j < list.length; j++) {
          const idx = list[j];
          const x = px[idx];
          const y = py[idx];
          const r = size[idx];
          ctx.moveTo(x + r, y);
          ctx.arc(x, y, r, 0, TWO_PI);
        }
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      if (this.count === 0) {
        this.palette.length = 0;
        this.paletteMap.clear();
        this.stopLoop();
      }
    }
  }

  window.ParticleEngine = ParticleEngine;
})();
