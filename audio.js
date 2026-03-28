// ── FFMPEG.WASM AUDIO PROCESSOR ───────────────────────────────────
// Loads ffmpeg.wasm from CDN. All processing runs in-browser.

const AudioProcessor = {
  _ffmpeg: null,
  _loaded: false,
  _previewAudio: null,

  async _load() {
    if (this._loaded) return;
    // Load ffmpeg.wasm core from CDN
    const { createFFmpeg, fetchFile } = FFmpeg;
    this._ffmpeg = createFFmpeg({
      log: false,
      corePath: 'https://unpkg.com/@ffmpeg/core@0.11.0/dist/ffmpeg-core.js',
    });
    await this._ffmpeg.load();
    this._loaded = true;
    this._fetchFile = fetchFile;
  },

  async process(file, bpm, beats, multiplier, onProgress) {
    await this._load();
    const ff = this._ffmpeg;
    const fetchFile = this._fetchFile;

    const originalDuration = (beats / bpm) * 60;
    const factors = BpmMath.factorize(multiplier);
    const totalPasses = factors.length;

    // Write input file
    ff.FS('writeFile', 'input.wav', await fetchFile(file));

    let scaledBpm = Math.round(bpm * 1_000_000);
    let currentInput = 'input.wav';

    // ── MULTI-PASS SPEED-UP ──────────────────────────────────────
    for (let i = 0; i < totalPasses; i++) {
      const factor = factors[i];
      const isLast = i === totalPasses - 1;
      const passOut = isLast ? 'sample.wav' : `pass_${i+1}.wav`;

      // Show upcoming BPM before this pass runs
      const bpmAfter = BpmMath.scaledToDisplay(Math.round(scaledBpm * factor));
      onProgress?.('speedup', i + 1, totalPasses, bpmAfter, false);

      await ff.run(
        '-i', currentInput,
        '-filter:a', `atempo=${factor.toFixed(8)}`,
        '-ar', '44100',
        '-y', passOut,
      );

      scaledBpm = Math.round(scaledBpm * factor);

      // Clean up previous pass file (not the original input)
      if (currentInput !== 'input.wav') {
        try { ff.FS('unlink', currentInput); } catch {}
      }
      currentInput = passOut;
    }

    // ── LOOP PASS ────────────────────────────────────────────────
    const sampleDur = originalDuration / multiplier;
    const loopCount = Math.ceil(originalDuration / sampleDur);
    const finalBpmDisplay = BpmMath.scaledToDisplay(scaledBpm);
    onProgress?.('loop', 1, 1, finalBpmDisplay, true);

    // Build concat file list in ffmpeg virtual FS
    const concatLines = Array(loopCount).fill("file 'sample.wav'").join('\n');
    ff.FS('writeFile', 'concat.txt', concatLines);

    await ff.run(
      '-f', 'concat', '-safe', '0',
      '-i', 'concat.txt',
      '-filter:a', `atrim=duration=${originalDuration.toFixed(6)}`,
      '-ar', '44100',
      '-y', 'loop.wav',
    );

    // ── READ OUTPUTS ─────────────────────────────────────────────
    const sampleData = ff.FS('readFile', 'sample.wav');
    const loopData   = ff.FS('readFile', 'loop.wav');

    const sampleBlob = new Blob([sampleData.buffer], { type: 'audio/wav' });
    const loopBlob   = new Blob([loopData.buffer],   { type: 'audio/wav' });

    // Cleanup FS
    ['input.wav','sample.wav','loop.wav','concat.txt'].forEach(f => {
      try { ff.FS('unlink', f); } catch {}
    });

    return { sampleBlob, loopBlob };
  },

  download(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  },

  previewLoop(blob) {
    this.stopPreview();
    const url = URL.createObjectURL(blob);
    this._previewAudio = new Audio(url);
    this._previewAudio.loop = true;
    this._previewAudio.play();
  },

  stopPreview() {
    if (this._previewAudio) {
      this._previewAudio.pause();
      this._previewAudio = null;
    }
  },
};
