// ── WAVEFORM ───────────────────────────────────────────────────────
const Waveform = {
  _animId: null,
  _phase: 0,
  _bars: [],

  init() {
    const canvas = document.getElementById('waveform-canvas');
    canvas.width  = canvas.offsetWidth * devicePixelRatio;
    canvas.height = 60 * devicePixelRatio;
    // Generate fixed random bar heights (seeded by deterministic values)
    this._bars = Array.from({length: 80}, (_, i) =>
      0.1 + 0.6 * (0.5 + 0.5 * Math.sin(i * 2.39996))
    );
    this._animate(canvas);
  },

  _animate(canvas) {
    const ctx = canvas.getContext('2d');
    const accent = getComputedStyle(document.documentElement)
      .getPropertyValue('--accent').trim() || '#FF3C00';
    const w = canvas.width, h = canvas.height;
    const barW = w / this._bars.length;

    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = accent + 'BB';
    ctx.lineWidth = Math.max(1.5 * devicePixelRatio, 1);

    this._bars.forEach((base, i) => {
      const wave = Math.sin((i / this._bars.length) * Math.PI * 2 + this._phase) * 0.15;
      const barH = (base + wave) * h;
      const x = i * barW + barW / 2;
      const top = (h - barH) / 2;
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, top + barH);
      ctx.stroke();
    });

    this._phase += 0.04;
    this._animId = requestAnimationFrame(() => this._animate(canvas));
  },

  stop() {
    if (this._animId) { cancelAnimationFrame(this._animId); this._animId = null; }
  },
};

// ── AERO BACKGROUND CANVAS ─────────────────────────────────────────
const AeroBg = {
  _animId: null,

  start() {
    this.stop();
    const canvas = document.getElementById('aero-bg');
    const resize = () => {
      canvas.width  = window.innerWidth  * devicePixelRatio;
      canvas.height = window.innerHeight * devicePixelRatio;
    };
    resize();
    window.addEventListener('resize', resize);
    this._draw(canvas);
  },

  _draw(canvas) {
    const ctx  = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;

    // Get theme color to tint the sky
    const accent    = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#FF3C00';
    const bg        = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#0A0A0A';

    // Sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0,   this._blendHex(accent, bg, 0.35));
    sky.addColorStop(0.5, this._blendHex('#B8DDF5', bg, 0.30));
    sky.addColorStop(1,   this._blendHex('#E8F4FC', bg, 0.25));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Subtle cloud ellipses
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    [[0.2,0.08,0.5,0.07], [0.75,0.13,0.6,0.08], [0.45,0.22,0.4,0.06]].forEach(([cx,cy,rw,rh]) => {
      ctx.beginPath();
      ctx.ellipse(cx*w, cy*h, rw*w, rh*h, 0, 0, Math.PI*2);
      ctx.fill();
    });
  },

  stop() {
    if (this._animId) { cancelAnimationFrame(this._animId); this._animId = null; }
  },

  _blendHex(hex1, hex2, t) {
    const parse = h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)];
    const [r1,g1,b1] = parse(hex1.trim().padEnd(7,'0'));
    const [r2,g2,b2] = parse(hex2.trim().padEnd(7,'0'));
    const r = Math.round(r1*t + r2*(1-t));
    const g = Math.round(g1*t + g2*(1-t));
    const b = Math.round(b1*t + b2*(1-t));
    return `#${r.toString(16).padStart(2,'0')}${g.toString(16).padStart(2,'0')}${b.toString(16).padStart(2,'0')}`;
  },
};

// ── POWER SELECTOR ─────────────────────────────────────────────────
const PowerSelector = {
  render() {
    const el = document.getElementById('power-selector');
    el.innerHTML = '';
    for (let p = 1; p <= 9; p++) {
      const mult = 1 << p;
      const btn = document.createElement('button');
      btn.className = `power-btn mode-card${p === State.speedPower ? ' active' : ''}`;
      btn.setAttribute('aria-pressed', p === State.speedPower ? 'true' : 'false');
      btn.innerHTML = `<span class="power-btn-val">${mult}×</span><span class="power-btn-exp">2^${p}</span>`;
      btn.addEventListener('click', () => {
        State.speedPower = p;
        this.render();
        UI.updateDurations();
        document.getElementById('multiplier-display').textContent = `${State.multiplier}×`;
      });
      el.appendChild(btn);
    }
  },
};

// ── THEME PICKER ───────────────────────────────────────────────────
const ThemePicker = {
  open() {
    document.getElementById('theme-modal').removeAttribute('hidden');
    this.render();
  },
  close() { document.getElementById('theme-modal').setAttribute('hidden', ''); },

  render() {
    // UI mode buttons
    document.querySelectorAll('.ui-mode-btn').forEach(btn => {
      const isActive = btn.dataset.mode === ThemeManager.uiMode;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });

    // Theme list
    const list = document.getElementById('theme-list');
    list.innerHTML = '';
    ThemeManager.allThemes.forEach(theme => {
      const item = document.createElement('div');
      item.className = `theme-item${theme.id === ThemeManager.activeId ? ' active' : ''}`;
      item.style.background = theme.vars?.['--bg'] || '';

      // Dots
      const dots = ['--bg','--accent','--accent-warm','--text-primary']
        .map(k => `<div class="theme-dot" style="background:${theme.vars?.[k] || 'var('+k+')'}"></div>`)
        .join('');

      item.innerHTML = `
        <div class="theme-dots">${dots}</div>
        <span class="theme-item-label" style="color:${theme.vars?.['--text-primary'] || 'var(--text-primary)'}">${theme.label}</span>
        ${!theme.isBuiltIn ? `<span class="theme-item-badge">CUSTOM</span>` : ''}
        ${theme.id === ThemeManager.activeId ? '<span class="check-icon">✓</span>' : ''}
        ${!theme.isBuiltIn ? `<button class="delete-theme-btn" data-id="${theme.id}" aria-label="Delete ${theme.label}">×</button>` : ''}
      `;

      item.addEventListener('click', e => {
        if (e.target.classList.contains('delete-theme-btn')) {
          if (confirm(`Delete "${theme.label}"?`)) {
            ThemeManager.deleteCustom(theme.id);
            this.render();
          }
          return;
        }
        ThemeManager.setTheme(theme.id);
        this.render();
        UI.syncThemeLabel();
        AeroBg.start();
      });
      list.appendChild(item);
    });
  },
};

// ── CUSTOM THEME EDITOR ────────────────────────────────────────────
const ThemeEditor = {
  _draft: null,

  open(base) {
    this._draft = {
      ...base,
      id: base.isBuiltIn ? `custom_${Date.now()}` : base.id,
      label: base.isBuiltIn ? 'My Theme' : base.label,
      isBuiltIn: false,
      vars: { ...base.vars },
    };
    document.getElementById('theme-name-input').value = this._draft.label;
    document.getElementById('editor-modal').removeAttribute('hidden');
    this._renderFields();
    this._updatePreview();
  },

  close() { document.getElementById('editor-modal').setAttribute('hidden', ''); },

  _renderFields() {
    const container = document.getElementById('color-fields');
    container.innerHTML = '';

    Object.entries(COLOR_FIELD_LABELS).forEach(([key, label]) => {
      const val = this._draft.vars[key] || '#888888';
      const row = document.createElement('div');
      row.className = 'color-field-row';
      row.innerHTML = `
        <div class="color-swatch" id="swatch-${key.replace(/--/g,'').replace(/-/g,'_')}" style="background:${val}"></div>
        <span class="color-field-label">${label}</span>
        <span class="color-field-hex">${val}</span>
        <input type="color" value="${val}" data-key="${key}">
      `;
      const picker = row.querySelector('input[type=color]');
      const swatch = row.querySelector('.color-swatch');
      const hexEl  = row.querySelector('.color-field-hex');

      row.addEventListener('click', () => picker.click());
      picker.addEventListener('input', e => {
        const color = e.target.value;
        this._draft.vars[key] = color;
        if (key === '--accent') {
          this._draft.vars['--accent-rgb'] = ThemeManager.hexToRgbString(color);
        }
        swatch.style.background = color;
        hexEl.textContent = color;
        this._updatePreview();
      });
      container.appendChild(row);
    });
  },

  _updatePreview() {
    const p = document.getElementById('editor-preview');
    const v = this._draft.vars;
    p.style.background = v['--bg'] || '';
    p.style.color = v['--text-primary'] || '';
    const accentBar = p.querySelector('.preview-accent-bar');
    if (accentBar) accentBar.style.background = v['--accent'] || '';
    const multEl = p.querySelector('.preview-multiplier');
    if (multEl) multEl.style.color = v['--accent'] || '';
    const btnEl = p.querySelector('.preview-btn-row');
    if (btnEl) { btnEl.style.background = v['--accent'] || ''; btnEl.style.color = v['--bg'] || ''; }
    const statusEl = p.querySelector('.preview-status-row');
    if (statusEl) { statusEl.style.background = v['--success-bg'] || ''; statusEl.style.color = v['--success-text'] || ''; }
    const importEl = p.querySelector('.preview-import-row');
    if (importEl) importEl.style.background = v['--surface'] || '';
  },

  save() {
    const name = document.getElementById('theme-name-input').value.trim() || 'My Theme';
    this._draft.label = name;
    ThemeManager.saveCustom(this._draft);
    this.close();
    ThemePicker.render();
    UI.syncThemeLabel();
    AeroBg.start();
  },
};

// ── GENERAL UI HELPERS ─────────────────────────────────────────────
const UI = {
  updateDurations() {
    const orig   = State.originalDuration;
    const sample = State.sampleDuration;
    document.getElementById('pill-original').textContent = orig   > 0 ? `${orig.toFixed(3)}s`   : '—';
    document.getElementById('pill-sample').textContent   = sample > 0 ? `${sample.toFixed(4)}s` : '—';
    document.getElementById('pill-loop').textContent     = orig   > 0 ? `${orig.toFixed(3)}s`   : '—';
  },

  syncThemeLabel() {
    document.getElementById('theme-label').textContent = ThemeManager.active.label;
  },

  showStatus(msg, type = 'success') {
    const sec = document.getElementById('status-section');
    const box = document.getElementById('status-box');
    box.textContent = msg;
    box.className = `status-box ${type}`;
    sec.removeAttribute('hidden');
  },

  showLiveBpm(bpmStr, pass, total, isLooping) {
    const sec = document.getElementById('live-bpm-section');
    sec.removeAttribute('hidden');
    document.getElementById('live-bpm-value').textContent = `${bpmStr} BPM`;
    document.getElementById('progress-fill').style.width =
      total > 0 ? `${(pass / total) * 100}%` : '100%';
    document.getElementById('live-bpm-sub').textContent = isLooping
      ? 'building loop...'
      : `pass ${pass} of ${total} — target: ${BpmMath.computeFull(State.bpm, State.multiplier)} BPM`;
  },

  hideLiveBpm() {
    document.getElementById('live-bpm-section').setAttribute('hidden', '');
  },

  showResult(fullBpm, filenameBpm) {
    document.getElementById('result-section').removeAttribute('hidden');
    document.getElementById('result-bpm-value').textContent = fullBpm;
    const differs = fullBpm !== filenameBpm;
    document.getElementById('result-bpm-filename').textContent = differs
      ? `Saved as: ${filenameBpm}.wav  (scientific notation)`
      : `Saved as: ${filenameBpm}.wav`;
  },

  showExport() {
    document.getElementById('export-section').removeAttribute('hidden');
  },

  setProcessing(isProcessing) {
    const btn = document.getElementById('generate-btn');
    btn.disabled = isProcessing;
    btn.textContent = isProcessing ? 'PROCESSING...' : 'GENERATE SAMPLES';
    if (isProcessing) btn.classList.add('processing');
    else btn.classList.remove('processing');
  },
};
