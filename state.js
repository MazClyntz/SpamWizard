// ── APP STATE ──────────────────────────────────────────────────────
const State = {
  file: null,
  fileName: null,
  bpm: 140,
  beats: 4,
  speedPower: 1,   // multiplier = 2^speedPower

  sampleBlob: null,
  loopBlob: null,
  resultBpmFull: null,
  resultBpmFilename: null,

  get multiplier() { return 1 << this.speedPower; },
  get originalDuration() {
    if (!this.bpm || this.bpm <= 0) return 0;
    return (this.beats / this.bpm) * 60;
  },
  get sampleDuration() { return this.originalDuration / this.multiplier; },
};

// ── BPM MATH ───────────────────────────────────────────────────────
const BpmMath = {
  // Compute exact result BPM as a string (integer micro-BPM approach)
  computeFull(bpm, multiplier) {
    const scaled = Math.round(bpm * 1_000_000);
    const result = scaled * multiplier;
    if (result % 1_000_000 === 0) {
      return (result / 1_000_000).toString();
    }
    const whole = Math.floor(result / 1_000_000);
    const frac  = (result % 1_000_000).toString().padStart(6, '0').replace(/0+$/, '');
    return `${whole}.${frac}`;
  },

  // Scientific notation with Unicode superscripts for display / filenames
  toSciNotation(fullBpm) {
    if (fullBpm.length <= 240) return fullBpm;
    const val = parseFloat(fullBpm);
    if (isNaN(val)) return fullBpm.slice(0, 240);
    const exp = val.toExponential(4);
    const [mantissa, e] = exp.split('e');
    const cleanMantissa = mantissa.replace(/\.?0+$/, '');
    const expNum = parseInt(e);
    return `${cleanMantissa}×10${this._superscript(expNum)}`;
  },

  _superscript(n) {
    const map = {'0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹','-':'⁻'};
    return n.toString().split('').map(c => map[c] || c).join('');
  },

  // Display sci notation for live BPM during processing
  // Uses the scaled micro-BPM integer
  scaledToDisplay(scaledBpm) {
    const real = scaledBpm / 1_000_000;
    if (real < 100_000) {
      const whole = Math.floor(real);
      const frac  = Math.round((real - whole) * 1_000_000);
      if (frac === 0) return whole.toString();
      return `${whole}.${frac.toString().padStart(6,'0').replace(/0+$/, '')}`;
    }
    const exp = real.toExponential(4);
    const [mantissa, e] = exp.split('e');
    const clean = mantissa.replace(/\.?0+$/, '');
    return `${clean}×10${this._superscript(parseInt(e))}`;
  },

  // Factorize multiplier into passes of ≤ 2.0 (safest atempo range)
  factorize(multiplier) {
    if (multiplier <= 1) return [];
    const factors = [];
    let remaining = multiplier;
    while (remaining >= 2 - 1e-9) {
      factors.push(2.0);
      remaining /= 2;
    }
    if (remaining > 1.0005) factors.push(remaining);
    return factors;
  },

  // Safe filename from BPM string
  toFilename(fullBpm) {
    if (fullBpm.length <= 240) return fullBpm;
    const val = parseFloat(fullBpm);
    if (isNaN(val)) return fullBpm.slice(0, 240);
    return val.toExponential(6).replace(/\.?0+(e)/, '$1');
  },
};
