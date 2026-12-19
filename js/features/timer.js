(function() {
  class GameTimer {
    constructor(onTick) {
      this.onTick = onTick;
      this.accumulatedMs = 0;
      this.lastResumeTime = null;
      this.timerTimeout = null;
      this.isRunning = false;
      this.isBlockedByModal = false;
      this.lastRenderedSec = -1;

      this.setupVisibilityListeners();
    }

    setupVisibilityListeners() {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.pause();
        } else if (!this.isBlockedByModal) {
          this.resume();
        }
      });

      window.addEventListener('blur', () => this.pause());
      window.addEventListener('focus', () => {
        if (!this.isBlockedByModal && !document.hidden) {
          this.resume();
        }
      });
    }

    start() {
      this.reset();
      this.resume();
    }

    resume() {
      if (this.isRunning || this.isBlockedByModal) return;
      this.isRunning = true;
      this.lastResumeTime = performance.now();
      this.tick(true);
    }

    scheduleNextTick() {
      if (this.timerTimeout) {
        clearTimeout(this.timerTimeout);
        this.timerTimeout = null;
      }
      if (!this.isRunning) return;
      const elapsedMs = this.getElapsedMs();
      const waitMs = Math.max(50, 1000 - (elapsedMs % 1000) + 10);
      this.timerTimeout = setTimeout(() => {
        this.timerTimeout = null;
        this.tick(false);
      }, waitMs);
    }

    pause() {
      if (!this.isRunning) return;
      if (this.lastResumeTime !== null) {
        this.accumulatedMs += performance.now() - this.lastResumeTime;
        this.lastResumeTime = null;
      }
      this.isRunning = false;
      if (this.timerTimeout) {
        clearTimeout(this.timerTimeout);
        this.timerTimeout = null;
      }
      this.tick(true);
    }

    reset() {
      this.pause();
      this.accumulatedMs = 0;
      this.lastResumeTime = null;
      this.lastRenderedSec = -1;
      this.tick(true);
    }

    setModalBlock(blocked) {
      this.isBlockedByModal = blocked;
      if (blocked) {
        this.pause();
      } else if (!document.hidden) {
        this.resume();
      }
    }

    getElapsedMs() {
      let current = this.accumulatedMs;
      if (this.isRunning && this.lastResumeTime !== null) {
        current += performance.now() - this.lastResumeTime;
      }
      return current;
    }

    getElapsedSeconds() {
      return Math.floor(this.getElapsedMs() / 1000);
    }

    setTimeSeconds(seconds) {
      this.pause();
      this.accumulatedMs = Math.max(0, seconds) * 1000;
      this.lastResumeTime = null;
      this.lastRenderedSec = -1;
      this.tick(true);
    }

    tick(force = false) {
      const totalSec = this.getElapsedSeconds();
      if (force || totalSec !== this.lastRenderedSec) {
        this.lastRenderedSec = totalSec;
        const formatted = this.formatTime(totalSec);
        if (this.onTick) {
          this.onTick(formatted, totalSec);
        }
      }
      if (this.isRunning) {
        this.scheduleNextTick();
      }
    }

    formatTime(totalSeconds) {
      const hrs = Math.floor(totalSeconds / 3600);
      const mins = Math.floor((totalSeconds % 3600) / 60);
      const secs = Math.floor(totalSeconds % 60);

      if (hrs > 0) {
        return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
      }
      return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
  }

  window.GameTimer = GameTimer;
})();