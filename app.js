// ── FFMPEG.WASM CDN LOADER ─────────────────────────────────────────
// Dynamically inject the ffmpeg.wasm script so it's only fetched when needed
(function loadFFmpegScript() {
  const s = document.createElement('script');
  s.src = 'https://unpkg.com/@ffmpeg/ffmpeg@0.11.6/dist/ffmpeg.min.js';
  s.crossOrigin = 'anonymous';
  document.head.appendChild(s);
})();

// ── BOOT ───────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  ThemeManager.init();
  PowerSelector.render();
  UI.updateDurations();
  UI.syncThemeLabel();
  AeroBg.start();

  // ── FILE IMPORT ─────────────────────────────────────────────────
  const importCard  = document.getElementById('import-card');
  const fileInput   = document.getElementById('file-input');

  importCard.addEventListener('click', () => fileInput.click());
  importCard.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') fileInput.click(); });
  importCard.addEventListener('dragover', e => { e.preventDefault(); importCard.classList.add('drag-over'); });
  importCard.addEventListener('dragleave', () => importCard.classList.remove('drag-over'));
  importCard.addEventListener('drop', e => {
    e.preventDefault();
    importCard.classList.remove('drag-over');
    const f = e.dataTransfer.files[0];
    if (f && f.type.startsWith('audio/')) loadFile(f);
  });

  fileInput.addEventListener('change', e => {
    const f = e.target.files[0];
    if (f) loadFile(f);
  });

  function loadFile(f) {
    State.file     = f;
    State.fileName = f.name;
    const label  = document.getElementById('import-label');
    label.textContent = f.name;
    importCard.classList.add('loaded');

    // Show and animate waveform
    const section = document.getElementById('waveform-section');
    section.removeAttribute('hidden');
    Waveform.init();

    // Reset outputs
    State.sampleBlob = null;
    State.loopBlob   = null;
    document.getElementById('result-section').setAttribute('hidden', '');
    document.getElementById('export-section').setAttribute('hidden', '');
    document.getElementById('status-section').setAttribute('hidden', '');
    document.getElementById('live-bpm-section').setAttribute('hidden', '');
  }

  // ── BPM / BEATS INPUTS ─────────────────────────────────────────
  document.getElementById('bpm-input').addEventListener('input', e => {
    const v = parseFloat(e.target.value);
    if (v > 0) { State.bpm = v; UI.updateDurations(); }
  });
  document.getElementById('beats-input').addEventListener('input', e => {
    const v = parseInt(e.target.value);
    if (v > 0) { State.beats = v; UI.updateDurations(); }
  });

  // ── GENERATE ───────────────────────────────────────────────────
  document.getElementById('generate-btn').addEventListener('click', async () => {
    if (!State.file) {
      UI.showStatus('Please import an audio file first.', 'error');
      return;
    }
    if (!State.bpm || State.bpm <= 0 || !State.beats || State.beats <= 0) {
      UI.showStatus('BPM and beats must be greater than 0.', 'error');
      return;
    }

    UI.setProcessing(true);
    document.getElementById('result-section').setAttribute('hidden', '');
    document.getElementById('export-section').setAttribute('hidden', '');
    document.getElementById('status-section').setAttribute('hidden', '');
    UI.showStatus('Loading audio engine…', 'success');

    try {
      const { sampleBlob, loopBlob } = await AudioProcessor.process(
        State.file, State.bpm, State.beats, State.multiplier,
        (stage, pass, total, bpmDisplay, isLooping) => {
          UI.showLiveBpm(bpmDisplay, pass, total, isLooping);
        },
      );

      State.sampleBlob = sampleBlob;
      State.loopBlob   = loopBlob;

      const fullBpm    = BpmMath.computeFull(State.bpm, State.multiplier);
      const filenameBpm = BpmMath.toFilename(fullBpm);
      State.resultBpmFull     = fullBpm;
      State.resultBpmFilename = filenameBpm;

      UI.hideLiveBpm();
      UI.setProcessing(false);
      UI.showStatus('Done! Click below to download your files.', 'success');
      UI.showResult(fullBpm, filenameBpm);
      UI.showExport();

    } catch (err) {
      console.error(err);
      UI.hideLiveBpm();
      UI.setProcessing(false);
      UI.showStatus(`Error: ${err.message || err}`, 'error');
    }
  });

  // ── COPY BPM ───────────────────────────────────────────────────
  document.getElementById('copy-btn').addEventListener('click', () => {
    if (!State.resultBpmFull) return;
    navigator.clipboard.writeText(State.resultBpmFull).then(() => {
      const btn = document.getElementById('copy-btn');
      btn.textContent = '✓ COPIED';
      setTimeout(() => { btn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg> COPY`; }, 1800);
    });
  });

  // ── DOWNLOAD ───────────────────────────────────────────────────
  document.getElementById('dl-sample-btn').addEventListener('click', () => {
    if (State.sampleBlob)
      AudioProcessor.download(State.sampleBlob, `${State.resultBpmFilename}.wav`);
  });
  document.getElementById('dl-loop-btn').addEventListener('click', () => {
    if (State.loopBlob)
      AudioProcessor.download(State.loopBlob, `${State.resultBpmFilename}.wav`);
  });

  // ── PREVIEW ────────────────────────────────────────────────────
  document.getElementById('preview-btn').addEventListener('click', () => {
    if (State.loopBlob) AudioProcessor.previewLoop(State.loopBlob);
  });
  document.getElementById('stop-btn').addEventListener('click', () => {
    AudioProcessor.stopPreview();
  });

  // ── THEME PICKER ───────────────────────────────────────────────
  document.getElementById('theme-btn').addEventListener('click', () => ThemePicker.open());
  document.getElementById('theme-modal').addEventListener('click', e => {
    if (e.target === e.currentTarget) ThemePicker.close();
  });

  // UI mode buttons
  document.getElementById('ui-mode-row').addEventListener('click', e => {
    const btn = e.target.closest('.ui-mode-btn');
    if (!btn) return;
    ThemeManager.setUiMode(btn.dataset.mode);
    ThemePicker.render();
    AeroBg.start();
  });

  // Custom theme button
  document.getElementById('new-custom-btn').addEventListener('click', () => {
    ThemePicker.close();
    ThemeEditor.open(ThemeManager.active);
  });

  // ── CUSTOM EDITOR ──────────────────────────────────────────────
  document.getElementById('editor-back-btn').addEventListener('click', () => {
    ThemeEditor.close();
    ThemePicker.open();
  });
  document.getElementById('editor-save-btn').addEventListener('click', () => {
    ThemeEditor.save();
  });
  document.getElementById('editor-modal').addEventListener('click', e => {
    if (e.target === e.currentTarget) ThemeEditor.close();
  });

  // Re-draw Aero bg on theme change
  document.addEventListener('theme-changed', () => AeroBg.start());

  // ── KEYBOARD ESCAPE ────────────────────────────────────────────
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (!document.getElementById('editor-modal').hasAttribute('hidden')) ThemeEditor.close();
      else if (!document.getElementById('theme-modal').hasAttribute('hidden')) ThemePicker.close();
    }
  });
});
