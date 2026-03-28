// ── BUILT-IN THEMES ───────────────────────────────────────────────
const BUILT_IN_THEMES = [
  {
    id: 'dark', label: 'Dark', isBuiltIn: true,
    vars: {
      '--bg': '#0A0A0A', '--surface': '#141414', '--border': '#333333',
      '--accent': '#FF3C00', '--accent-warm': '#FF8800', '--accent-rgb': '255,60,0',
      '--text-primary': '#FFFFFF', '--text-secondary': '#AAAAAA', '--text-muted': '#555555',
      '--success-bg': '#001A00', '--error-bg': '#2A0800',
      '--success-text': '#44FF88', '--error-text': '#FF6644',
    }
  },
  {
    id: 'light', label: 'Light', isBuiltIn: true,
    vars: {
      '--bg': '#F5F4F0', '--surface': '#FFFFFF', '--border': '#CCCCCC',
      '--accent': '#D63000', '--accent-warm': '#E07000', '--accent-rgb': '214,48,0',
      '--text-primary': '#1A1A1A', '--text-secondary': '#555555', '--text-muted': '#AAAAAA',
      '--success-bg': '#E6F9EE', '--error-bg': '#FFEEEE',
      '--success-text': '#1A7A40', '--error-text': '#AA2200',
    }
  },
  {
    id: 'synthwave', label: 'Synthwave', isBuiltIn: true,
    vars: {
      '--bg': '#0D0221', '--surface': '#160535', '--border': '#6B00CC',
      '--accent': '#FF00FF', '--accent-warm': '#00FFFF', '--accent-rgb': '255,0,255',
      '--text-primary': '#FFEEFF', '--text-secondary': '#CC88FF', '--text-muted': '#663388',
      '--success-bg': '#001133', '--error-bg': '#220011',
      '--success-text': '#00FFCC', '--error-text': '#FF4488',
    }
  },
  {
    id: 'terminal', label: 'Terminal', isBuiltIn: true,
    vars: {
      '--bg': '#000000', '--surface': '#0A0A0A', '--border': '#00AA00',
      '--accent': '#00FF00', '--accent-warm': '#00CC44', '--accent-rgb': '0,255,0',
      '--text-primary': '#00FF00', '--text-secondary': '#00AA00', '--text-muted': '#005500',
      '--success-bg': '#001100', '--error-bg': '#110000',
      '--success-text': '#00FF44', '--error-text': '#FF3300',
    }
  },
];

const COLOR_FIELD_LABELS = {
  '--bg':             'Background',
  '--surface':        'Surface',
  '--border':         'Border',
  '--accent':         'Accent',
  '--accent-warm':    'Accent warm',
  '--text-primary':   'Text primary',
  '--text-secondary': 'Text secondary',
  '--text-muted':     'Text muted',
  '--success-text':   'Success text',
  '--error-text':     'Error text',
};

// ── STORAGE ────────────────────────────────────────────────────────
const Storage = {
  get(key, fallback = null) {
    try { const v = localStorage.getItem(key); return v !== null ? JSON.parse(v) : fallback; }
    catch { return fallback; }
  },
  set(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
  },
};

// ── THEME STATE ────────────────────────────────────────────────────
const ThemeManager = {
  _activeId: 'dark',
  _uiMode: 'aero',
  _customs: [],

  init() {
    this._activeId = Storage.get('theme_active', 'dark');
    this._uiMode   = Storage.get('ui_mode', 'aero');
    this._customs  = Storage.get('custom_themes', []);
    this._apply();
  },

  get activeId() { return this._activeId; },
  get uiMode()   { return this._uiMode; },
  get customs()  { return this._customs; },

  get allThemes() { return [...BUILT_IN_THEMES, ...this._customs]; },

  get active() {
    return this.allThemes.find(t => t.id === this._activeId) || BUILT_IN_THEMES[0];
  },

  setTheme(id) {
    this._activeId = id;
    Storage.set('theme_active', id);
    this._apply();
  },

  setUiMode(mode) {
    this._uiMode = mode;
    Storage.set('ui_mode', mode);
    this._applyMode();
  },

  saveCustom(theme) {
    this._customs = [...this._customs.filter(c => c.id !== theme.id), theme];
    Storage.set('custom_themes', this._customs);
    this._activeId = theme.id;
    Storage.set('theme_active', theme.id);
    this._apply();
  },

  deleteCustom(id) {
    this._customs = this._customs.filter(c => c.id !== id);
    Storage.set('custom_themes', this._customs);
    if (this._activeId === id) this.setTheme('dark');
    else this._apply();
  },

  _apply() {
    const body = document.getElementById('app-body');
    // Remove old theme classes
    body.className = body.className.replace(/\btheme-\S+/g, '').trim();
    const t = this.active;
    if (t.isBuiltIn) {
      body.classList.add(`theme-${t.id}`);
      // Remove any inline custom vars
      for (const key of Object.keys(COLOR_FIELD_LABELS)) {
        document.documentElement.style.removeProperty(key);
      }
      document.documentElement.style.removeProperty('--accent-rgb');
    } else {
      // Apply custom theme vars directly to :root
      for (const [key, val] of Object.entries(t.vars)) {
        document.documentElement.style.setProperty(key, val);
      }
    }
    this._applyMode();
    document.dispatchEvent(new Event('theme-changed'));
  },

  _applyMode() {
    const body = document.getElementById('app-body');
    body.className = body.className.replace(/\bmode-\S+/g, '').trim();
    body.classList.add(`mode-${this._uiMode}`);
    document.dispatchEvent(new Event('mode-changed'));
  },

  // Derive accent-rgb from a hex accent color for custom themes
  hexToRgbString(hex) {
    const r = parseInt(hex.slice(1,3),16);
    const g = parseInt(hex.slice(3,5),16);
    const b = parseInt(hex.slice(5,7),16);
    return `${r},${g},${b}`;
  },
};
