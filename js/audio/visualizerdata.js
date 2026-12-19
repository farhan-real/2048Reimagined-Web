(function() {
  class PrecompiledVisualizer {
    constructor() {
      this.trackSeeds = new Map();
      this.lutCache = new Map();
      this.outBuffers = new Map();
      this.init();
    }

    init() {
      if (window.MusicData && typeof window.MusicData.getAvailableTracks === 'function') {
        const tracks = window.MusicData.getAvailableTracks();
        tracks.forEach(track => this.registerTrack(track.id));
      }
    }

    hashString(str) {
      let h = 2166136261 >>> 0;
      for (let i = 0; i < str.length; i++) {
        h = Math.imul(h ^ str.charCodeAt(i), 16777619);
        h += h << 13; h ^= h >>> 7;
      }
      return (h >>> 0);
    }

    registerTrack(trackId) {
      if (!this.trackSeeds.has(trackId)) {
        const seed = this.hashString(trackId);
        const bpm = 126 + (seed % 28);
        this.trackSeeds.set(trackId, {
          seed,
          bpm,
          beatSec: 60 / bpm,
          sixteenthSec: 15 / bpm,
          arpRate: bpm / 5.6
        });
      }
    }

    getLut(count) {
      let lut = this.lutCache.get(count);
      if (lut) return lut;

      const denom = Math.max(1, count - 1);
      const bassScale = new Float32Array(count);
      const midScale = new Float32Array(count);
      const snareWeight = new Float32Array(count);
      const trebleWeight = new Float32Array(count);
      const baseFloor = new Float32Array(count);
      const macroScale = new Float32Array(count);
      const edgeSoftener = new Float32Array(count);

      const sinB = new Float32Array(count);
      const cosB = new Float32Array(count);
      const sinM = new Float32Array(count);
      const cosM = new Float32Array(count);
      const sinT = new Float32Array(count);
      const cosT = new Float32Array(count);
      const sinC1 = new Float32Array(count);
      const cosC1 = new Float32Array(count);
      const sinC2 = new Float32Array(count);
      const cosC2 = new Float32Array(count);
      const sinMa = new Float32Array(count);
      const cosMa = new Float32Array(count);

      for (let i = 0; i < count; i++) {
        const f = i / denom;
        const bw = Math.exp(-Math.pow(f / 0.24, 2));
        const mw = Math.exp(-Math.pow((f - 0.44) / 0.25, 2));
        const sw = 0.55 * Math.exp(-Math.pow((f - 0.32) / 0.18, 2)) +
                   0.45 * Math.exp(-Math.pow((f - 0.60) / 0.20, 2));
        const tw = Math.pow(f, 1.22);
        const sPi = Math.sin(f * Math.PI);

        bassScale[i] = bw;
        midScale[i] = mw;
        snareWeight[i] = sw;
        trebleWeight[i] = tw;
        baseFloor[i] = 0.20 + 0.10 * (1.0 - f * 0.5);
        macroScale[i] = 0.06 * sPi;
        edgeSoftener[i] = 0.88 + 0.12 * sPi;

        sinB[i] = Math.sin(f * 8.0);
        cosB[i] = Math.cos(f * 8.0);
        sinM[i] = Math.sin(f * 13.0);
        cosM[i] = Math.cos(f * 13.0);
        sinT[i] = Math.sin(f * 18.0);
        cosT[i] = Math.cos(f * 18.0);
        sinC1[i] = Math.sin(f * 36.0);
        cosC1[i] = Math.cos(f * 36.0);
        sinC2[i] = Math.sin(f * 58.0);
        cosC2[i] = Math.cos(f * 58.0);
        sinMa[i] = Math.sin(-f * 5.5);
        cosMa[i] = Math.cos(-f * 5.5);
      }

      lut = {
        bassScale, midScale, snareWeight, trebleWeight, baseFloor, macroScale, edgeSoftener,
        sinB, cosB, sinM, cosM, sinT, cosT, sinC1, cosC1, sinC2, cosC2, sinMa, cosMa
      };
      this.lutCache.set(count, lut);
      return lut;
    }

    getOutBuffer(count) {
      let buf = this.outBuffers.get(count);
      if (!buf) {
        buf = new Float32Array(count);
        this.outBuffers.set(count, buf);
      }
      return buf;
    }

    getBars(trackId, timeSeconds, count, variations, intensityMult = 1.0) {
      let info = this.trackSeeds.get(trackId);
      if (!info) {
        this.registerTrack(trackId);
        info = this.trackSeeds.get(trackId);
      }

      const lut = this.getLut(count);
      const out = this.getOutBuffer(count);
      const t = timeSeconds > 0 ? timeSeconds : 0;
      const beatSec = info.beatSec;

      const beatPos = (t % beatSec) / beatSec;
      const kick = Math.exp(-beatPos * 3.8) * 0.65;
      const isSnareBeat = ((Math.floor(t / beatSec)) & 1) === 1;
      const snare = isSnareBeat ? Math.exp(-beatPos * 3.3) * 0.38 : 0;
      const sixteenthPos = (t % info.sixteenthSec) / info.sixteenthSec;
      const tick = Math.exp(-sixteenthPos * 4.4) * 0.46;

      const measurePhase = (t % 16.0) / 16.0;
      const intensity = (0.84 + 0.16 * Math.sin(measurePhase * Math.PI * 2)) * intensityMult;
      const minVal = 0.12 * intensityMult;

      // Compute time-only trig terms once per frame instead of once per bar.
      const t22 = t * 22.0, s22 = Math.sin(t22), c22 = Math.cos(t22);
      const arp = t * info.arpRate, sArp = Math.sin(arp), cArp = Math.cos(arp);
      const t36 = t * 36.0, s36 = Math.sin(t36), c36 = Math.cos(t36);
      const t65 = t * 6.5, s65 = Math.sin(t65), c65 = Math.cos(t65);
      const t45c = t * 4.5, s45c = Math.sin(t45c), c45c = Math.cos(t45c);

      const {
        bassScale, midScale, snareWeight, trebleWeight, baseFloor, macroScale, edgeSoftener,
        sinB, cosB, sinM, cosM, sinT, cosT, sinC1, cosC1, sinC2, cosC2, sinMa, cosMa
      } = lut;

      for (let i = 0; i < count; i++) {
        const bw = bassScale[i];
        const bSin = s22 * cosB[i] + c22 * sinB[i];
        const bass = (kick + (bSin > 0 ? bSin * 0.22 : 0)) * bw;

        const mSin = sArp * cosM[i] + cArp * sinM[i];
        const lead = mSin > 0 ? mSin * 0.44 * midScale[i] : 0;

        const snareContrib = snare * snareWeight[i];

        const tSin = s36 * cosT[i] + c36 * sinT[i];
        const treble = (tick + (tSin > 0 ? tSin * 0.17 : 0)) * trebleWeight[i];

        const comb = (s65 * cosC1[i] + c65 * sinC1[i]) * 0.07 +
                     (c45c * cosC2[i] - s45c * sinC2[i]) * 0.05;

        const macro = (s45c * cosMa[i] + c45c * sinMa[i]) * macroScale[i];

        const rawEnergy = (baseFloor[i] + bass + lead + snareContrib + treble + comb + macro) * intensity;
        const variation = variations ? variations[i] : 1.0;
        const val = Math.tanh(rawEnergy * 1.08) * variation * edgeSoftener[i];

        out[i] = val < minVal ? minVal : (val > 0.95 ? 0.95 : val);
      }

      return out;
    }
  }

  window.PrecompiledVisualizer = new PrecompiledVisualizer();
})();
