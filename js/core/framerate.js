(function() {
  const MIN_FPS = 20;
  const MAX_HZ = 360;
  const STANDARD_HZ = [24, 30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 180, 240, 300, 360];

  function snapRefreshRate(hz) {
    const clamped = Math.max(MIN_FPS, Math.min(MAX_HZ, Math.round(hz)));
    for (let i = 0; i < STANDARD_HZ.length; i++) {
      const std = STANDARD_HZ[i];
      if (Math.abs(clamped - std) <= 2) return std;
    }
    return clamped;
  }

  class FrameController {
    constructor() {
      this.subscribers = new Map();
      this.rafId = null;
      this.timeoutId = null;
      this.running = false;

      this.detectedHz = 60;
      this.detectionDone = false;
      this.detecting = false;
      this.detectListeners = [];

      this.targetFps = null; // null means follow detectedHz
      this.lastTickTime = 0;
      this.nextFrameAt = 0;
      this.lastRenderMs = 0;

      const saved = window.storage && typeof window.storage.getTargetFps === 'function'
        ? window.storage.getTargetFps()
        : null;
      if (typeof saved === 'number' && !isNaN(saved) && saved >= MIN_FPS) {
        this.targetFps = Math.round(saved);
      }

      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.stopLoop();
        } else {
          if (!this.detectionDone) this.detectRefreshRate();
          this.ensureLoop();
        }
      });

      this.detectRefreshRate();
    }

    getMinFps() {
      return MIN_FPS;
    }

    getDetectedHz() {
      return this.detectedHz;
    }

    getEffectiveFps() {
      if (this.targetFps === null) return this.detectedHz;
      return Math.max(MIN_FPS, Math.min(this.detectedHz, this.targetFps));
    }

    isAtMax() {
      return this.targetFps === null || this.targetFps >= this.detectedHz;
    }

    setTargetFps(fps) {
      if (fps === null || fps === undefined || fps >= this.detectedHz) {
        this.targetFps = null;
      } else {
        this.targetFps = Math.max(MIN_FPS, Math.min(this.detectedHz, Math.round(fps)));
      }
      this.nextFrameAt = 0;
      if (this.running) {
        this.stopLoop();
        this.ensureLoop();
      }
    }

    onDetect(callback) {
      if (typeof callback !== 'function') return;
      this.detectListeners.push(callback);
      if (this.detectionDone) {
        callback(this.detectedHz);
      }
    }

    detectRefreshRate(force = false) {
      if (this.detecting || (this.detectionDone && !force) || document.hidden) return;
      this.detecting = true;

      const deltas = [];
      let lastTs = 0;
      let totalSamples = 0;
      const warmupSamples = 3;
      const neededDeltas = 14;

      const finish = () => {
        this.detecting = false;
        if (deltas.length >= 4) {
          deltas.sort((a, b) => a - b);
          // Use the 25th percentile delta so brief startup stalls do not under-report Hz.
          const idx = Math.floor(deltas.length * 0.25);
          const bestDelta = deltas[idx];
          if (bestDelta > 0) {
            this.detectedHz = snapRefreshRate(1000 / bestDelta);
            this.detectionDone = true;
          }
        }
        if (this.targetFps !== null && this.targetFps > this.detectedHz) {
          this.targetFps = null;
        }
        this.detectListeners.forEach(cb => cb(this.detectedHz));
      };

      const step = (ts) => {
        if (document.hidden) {
          this.detecting = false;
          return;
        }
        totalSamples++;
        if (lastTs > 0 && totalSamples > warmupSamples) {
          const d = ts - lastTs;
          if (d >= 2.5 && d <= 60) {
            deltas.push(d);
          }
        }
        lastTs = ts;

        if (deltas.length >= neededDeltas || totalSamples >= 36) {
          finish();
          return;
        }
        requestAnimationFrame(step);
      };

      requestAnimationFrame(step);
    }

    subscribe(id, callback) {
      if (typeof callback !== 'function') return;
      this.subscribers.set(id, callback);
      this.ensureLoop();
    }

    unsubscribe(id) {
      this.subscribers.delete(id);
      if (this.subscribers.size === 0) {
        this.stopLoop();
      }
    }

    ensureLoop() {
      if (this.running || this.subscribers.size === 0 || document.hidden) return;
      this.running = true;
      this.lastTickTime = performance.now();
      this.nextFrameAt = this.lastTickTime;
      this.scheduleNext(0);
    }

    stopLoop() {
      this.running = false;
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      if (this.timeoutId !== null) {
        clearTimeout(this.timeoutId);
        this.timeoutId = null;
      }
    }

    scheduleNext(sleepMs) {
      if (!this.running || document.hidden) return;
      // Sleep with setTimeout when target FPS is below display Hz so idle vsyncs stay asleep.
      if (sleepMs > 4) {
        this.timeoutId = setTimeout(() => {
          this.timeoutId = null;
          if (!this.running || document.hidden) return;
          this.rafId = requestAnimationFrame((ts) => this.tick(ts));
        }, sleepMs);
      } else {
        this.rafId = requestAnimationFrame((ts) => this.tick(ts));
      }
    }

    tick(ts) {
      this.rafId = null;
      if (!this.running || this.subscribers.size === 0 || document.hidden) {
        this.stopLoop();
        return;
      }

      const effectiveFps = this.getEffectiveFps();
      const intervalMs = 1000 / effectiveFps;
      const now = ts || performance.now();
      const earlyTol = Math.min(6, intervalMs * 0.15);

      if (!this.isAtMax() && now < this.nextFrameAt - earlyTol) {
        this.scheduleNext(this.nextFrameAt - now - 1);
        return;
      }

      const rawDt = (now - this.lastTickTime) / 1000;
      const dt = Math.max(0.001, Math.min(rawDt, 0.1));
      this.lastTickTime = now;

      const renderStart = performance.now();
      this.subscribers.forEach((cb) => {
        cb(now, dt);
      });
      this.lastRenderMs = performance.now() - renderStart;

      if (this.subscribers.size === 0) {
        this.stopLoop();
        return;
      }

      if (this.isAtMax()) {
        this.nextFrameAt = 0;
        this.scheduleNext(0);
      } else {
        // Advance from the previous target boundary to hold a steady cadence.
        const base = this.nextFrameAt > 0 ? this.nextFrameAt : now;
        this.nextFrameAt = base + intervalMs;
        if (this.nextFrameAt < now) {
          this.nextFrameAt = now + intervalMs;
        }
        const remaining = this.nextFrameAt - performance.now() - 1;
        this.scheduleNext(remaining);
      }
    }
  }

  window.frameController = new FrameController();
})();
