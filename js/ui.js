// Shared UI helpers: formatting, dates, sheet, toasts, rings and charts.
(function (R) {
  R.actions = {};
  R.views = {};
  R.ui = { tab: 'today', date: null, range: 7, sheet: null };

  // ---------- Formatting ----------
  R.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  R.fmt = (n, d) => {
    if (n == null || isNaN(n)) return '–';
    return Number(n).toLocaleString('en-US', { maximumFractionDigits: d || 0, minimumFractionDigits: 0 });
  };
  R.multLabel = (m) => (m === 1 ? '' : ' ×' + R.fmt(m, 2));

  // ---------- Dates (local time, YYYY-MM-DD keys) ----------
  const pad = (n) => String(n).padStart(2, '0');
  R.dateKey = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  R.parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  R.todayKey = () => R.dateKey(new Date());
  R.addDays = (k, n) => { const d = R.parseKey(k); d.setDate(d.getDate() + n); return R.dateKey(d); };
  R.weekdayIndex = (k) => (R.parseKey(k).getDay() + 6) % 7; // Monday = 0
  R.DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  R.prettyDate = (k, opts) => {
    const t = R.todayKey();
    if (k === t) return 'Today';
    if (k === R.addDays(t, -1)) return 'Yesterday';
    if (k === R.addDays(t, 1)) return 'Tomorrow';
    return R.parseKey(k).toLocaleDateString(R.locale ? R.locale() : 'en-US', opts || { weekday: 'short', month: 'short', day: 'numeric' });
  };
  R.shortDate = (k) => R.parseKey(k).toLocaleDateString(R.locale ? R.locale() : 'en-US', { month: 'short', day: 'numeric' });

  // ---------- Toasts ----------
  R.toast = function (msg, ms) {
    const box = document.getElementById('toasts');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = R.tr ? R.tr(msg) : msg;
    box.appendChild(el);
    setTimeout(() => el.remove(), ms || 2600);
  };

  // ---------- Background scroll lock ----------
  // While a sheet or the menu is open, the page underneath must not move (iPhone ignores overflow:hidden on body,
  // so the page is pinned in place) and it comes back at exactly the same spot when the overlay closes.
  const locks = new Set();
  let savedY = 0;
  R.lockScroll = function (key) {
    if (locks.has(key)) return;
    if (!locks.size) {
      savedY = window.scrollY || 0;
      const b = document.body.style;
      b.position = 'fixed'; b.top = -savedY + 'px'; b.left = '0'; b.right = '0'; b.width = '100%';
      document.body.classList.add('scroll-locked');
    }
    locks.add(key);
  };
  R.unlockScroll = function (key) {
    if (!locks.delete(key) || locks.size) return;
    const b = document.body.style;
    b.position = ''; b.top = ''; b.left = ''; b.right = ''; b.width = '';
    document.body.classList.remove('scroll-locked');
    window.scrollTo(0, savedY);
  };
  // Scroll the page, even while it's pinned under an overlay (applied when the overlay closes).
  R.scrollToY = function (y) {
    if (locks.size) { savedY = y; document.body.style.top = -y + 'px'; } else window.scrollTo(0, y);
  };
  R.pageScrollY = () => (locks.size ? savedY : window.scrollY || 0);

  // ---------- Sheet (modal) ----------
  R.openSheet = function (state) {
    const prev = R.ui.sheet;
    if (prev && prev !== state && prev.onClose) prev.onClose();
    R.ui.sheet = state;
    R.renderSheet();
    document.getElementById('sheet').classList.add('open');
    document.getElementById('sheetBackdrop').classList.add('open');
    if (!prev) document.getElementById('sheet').scrollTop = 0;
    R.lockScroll('sheet');
    const f = document.querySelector('#sheet [autofocus]');
    if (f && window.innerWidth > 760) setTimeout(() => f.focus(), 60);
  };
  R.renderSheet = function () {
    const s = R.ui.sheet;
    if (!s) return;
    const fn = R.sheets[s.type];
    const el = document.getElementById('sheet');
    const scroll = el.scrollTop;
    el.innerHTML = '<div class="grab"></div>' + (fn ? fn(s) : '');
    el.scrollTop = scroll;
    R.i18nApply && R.i18nApply(el);
    if (s.afterRender) s.afterRender();
    if (R.fillPhotos) R.fillPhotos();
  };
  R.closeSheet = function () {
    const s = R.ui.sheet;
    if (s && s.onClose) s.onClose();
    R.ui.sheet = null;
    document.getElementById('sheet').classList.remove('open');
    document.getElementById('sheetBackdrop').classList.remove('open');
    R.unlockScroll('sheet');
  };
  R.sheets = {};
  R.sheetHead = (title, sub) =>
    `<div class="sheet-head"><div><h2>${R.esc(title)}</h2>${sub ? `<div class="small muted">${sub}</div>` : ''}</div>
     <button class="icon-btn" data-act="closeSheet" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`;

  // Simple confirm / prompt sheets
  R.confirmSheet = function (title, body, okLabel, onOk) {
    R.openSheet({ type: 'confirm', title, body, okLabel, onOk });
  };
  R.sheets.confirm = (s) => `${R.sheetHead(s.title)}
    <p class="muted">${s.body}</p>
    <div class="row" style="justify-content:flex-end;margin-top:14px">
      <button class="btn ghost" data-act="closeSheet">Cancel</button>
      <button class="btn primary" data-act="confirmOk">${R.esc(s.okLabel || 'OK')}</button>
    </div>`;
  R.actions.confirmOk = () => { const s = R.ui.sheet; R.closeSheet(); s.onOk && s.onOk(); };

  // Sensible-limits number reader used by every form: returns null for blank, text, negative or absurd values.
  R.numIn = function (v, min, max) {
    const n = typeof v === 'number' ? v : parseFloat(String(v == null ? '' : v).replace(',', '.'));
    if (!isFinite(n) || n < min || n > max) return null;
    return n;
  };
  R.numberSheet = function (title, value, unit, onSave, step) {
    R.openSheet({ type: 'number', title, value, unit, onSave, step });
  };
  R.sheets.number = (s) => `${R.sheetHead(s.title)}
    <div class="row">
      <input type="number" id="numIn" inputmode="decimal" step="${s.step || 'any'}" value="${s.value == null ? '' : s.value}" autofocus />
      <span class="muted">${R.esc(s.unit || '')}</span>
    </div>
    <button class="btn primary block" style="margin-top:14px" data-act="numberOk">Save</button>`;
  R.actions.numberOk = () => {
    const v = parseFloat(document.getElementById('numIn').value);
    const s = R.ui.sheet;
    R.closeSheet();
    if (!isNaN(v)) s.onSave(v);
  };

  // ---------- Rings ----------
  R.ring = function (pct, color, size, stroke) {
    const r = (size - stroke) / 2;
    const c = 2 * Math.PI * r;
    const p = Math.max(0, Math.min(1, pct));
    return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--surface-2)" stroke-width="${stroke}"/>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}"
        stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" style="transition:stroke-dashoffset .5s"/>
    </svg>`;
  };
  R.bar = (pct, color) => `<div class="bar"><i style="width:${Math.max(0, Math.min(100, pct * 100))}%;background:${color || 'var(--accent)'}"></i></div>`;

  // ---------- Charts (plain SVG) ----------
  let W = 340, H = 170;
  const PL = 34, PR = 10, PT = 12, PB = 22;

  function scaleY(min, max) {
    if (min === max) { min -= 1; max += 1; }
    const pad = (max - min) * 0.12;
    min -= pad; max += pad;
    return { min, max, y: (v) => PT + (H - PT - PB) * (1 - (v - min) / (max - min)) };
  }
  function axes(sc, keys, fmtY) {
    let g = '';
    const ticks = 3;
    for (let i = 0; i <= ticks; i++) {
      const v = sc.min + ((sc.max - sc.min) * i) / ticks;
      const y = sc.y(v);
      g += `<line x1="${PL}" x2="${W - PR}" y1="${y}" y2="${y}" stroke="var(--border)" stroke-width="1"/>`;
      g += `<text x="${PL - 6}" y="${y + 3}" text-anchor="end">${fmtY(v)}</text>`;
    }
    if (keys.length) {
      g += `<text x="${PL}" y="${H - 6}">${R.shortDate(keys[0])}</text>`;
      g += `<text x="${W - PR}" y="${H - 6}" text-anchor="end">${R.shortDate(keys[keys.length - 1])}</text>`;
    }
    return g;
  }

  // keys: array of date keys (x-axis). series: [{values:[...|null], color, dash, dots}]
  R.lineChart = function (keys, series, opts) {
    opts = opts || {};
    W = opts.w || 340; H = opts.h || 170;
    const all = [];
    series.forEach((s) => s.values.forEach((v) => v != null && all.push(v)));
    if (opts.target != null) all.push(opts.target);
    if (!all.length) return `<div class="empty">No data yet for this range.</div>`;
    const sc = scaleY(Math.min(...all), Math.max(...all));
    const n = keys.length;
    const x = (i) => PL + ((W - PL - PR) * (n === 1 ? 0.5 : i / (n - 1)));
    let g = axes(sc, keys, opts.fmtY || ((v) => R.fmt(v)));
    if (opts.target != null) {
      g += `<line x1="${PL}" x2="${W - PR}" y1="${sc.y(opts.target)}" y2="${sc.y(opts.target)}" stroke="var(--muted)" stroke-dasharray="4 4" stroke-width="1.2"/>`;
    }
    series.forEach((s) => {
      let d = '';
      let pen = false;
      s.values.forEach((v, i) => {
        if (v == null) { if (!s.connect) pen = false; return; }
        d += (pen ? 'L' : 'M') + x(i).toFixed(1) + ',' + sc.y(v).toFixed(1);
        pen = true;
      });
      g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.width || 2.2}" stroke-linejoin="round" stroke-linecap="round" ${s.dash ? `stroke-dasharray="${s.dash}"` : ''}/>`;
      if (s.dots) s.values.forEach((v, i) => { if (v != null) g += `<circle cx="${x(i)}" cy="${sc.y(v)}" r="2.8" fill="${s.color}"/>`; });
    });
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${R.esc(opts.label || 'chart')}">${g}</svg>`;
  };

  R.barChart = function (keys, values, opts) {
    opts = opts || {};
    W = opts.w || 340; H = opts.h || 170;
    const vals = values.map((v) => v || 0);
    const max = Math.max(opts.target || 0, ...vals);
    if (!max) return `<div class="empty">No data yet for this range.</div>`;
    const sc = { min: 0, max: max * 1.15, y: (v) => PT + (H - PT - PB) * (1 - v / (max * 1.15)) };
    const n = keys.length;
    const slot = (W - PL - PR) / n;
    const bw = Math.max(2, Math.min(22, slot * 0.62));
    let g = axes(sc, keys, opts.fmtY || ((v) => R.fmt(v)));
    vals.forEach((v, i) => {
      if (!v) return;
      const x = PL + slot * i + (slot - bw) / 2;
      const y = sc.y(v);
      const hit = opts.target ? (opts.hit ? opts.hit(v, opts.target) : v >= opts.target) : true;
      g += `<rect x="${x}" y="${y}" width="${bw}" height="${H - PB - y}" rx="${Math.min(4, bw / 2)}" fill="${hit ? opts.color : opts.color2 || opts.color}" opacity="${hit ? 1 : 0.55}"/>`;
    });
    if (opts.target) {
      const y = sc.y(opts.target);
      g += `<line x1="${PL}" x2="${W - PR}" y1="${y}" y2="${y}" stroke="var(--text)" stroke-dasharray="4 4" stroke-width="1.2" opacity=".6"/>`;
    }
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${R.esc(opts.label || 'chart')}">${g}</svg>`;
  };

  // ---------- Gemini ----------
  // Keep model "thinking" short so answers are fast. Gemini 3+ uses thinkingLevel; 2.5 uses thinkingBudget (never both).
  R.geminiThinking = function (model) {
    const m = String(model || '');
    if (/^gemini-2\.5/.test(m)) return { thinkingConfig: { thinkingBudget: 0 } };
    if (/^gemini-[3-9]/.test(m)) return { thinkingConfig: { thinkingLevel: 'low' } };
    return {};
  };

  // ---------- Images ----------
  // Shrinks a photo file to a JPEG data URL (keeps storage and uploads small).
  R.compressImage = function (file, max, quality) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read that image'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Could not read that image'));
        img.onload = () => {
          const scale = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * scale);
          c.height = Math.round(img.height * scale);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  };

  // ---------- Theme ----------
  R.applyTheme = function () {
    const t = R.state ? R.state.settings.theme : 'system';
    const root = document.documentElement;
    if (t === 'dark' || t === 'light') root.setAttribute('data-theme', t);
    else root.removeAttribute('data-theme');
    const dark = t === 'dark' || (t !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.setAttribute('content', dark ? '#07090a' : '#ffffff');
  };

  // ---------- Small icons ----------
  R.icon = {
    menu: '<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    left: '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>',
    right: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
    sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    moon: '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>',
    auto: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17" /><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/></svg>',
  };
})(window.R = window.R || {});
