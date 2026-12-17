// Languages: English, Somali, Arabic (right-to-left), Chinese, Hindi, Spanish, French.
// Screens are written in English; after each render the visible text is swapped for the chosen language.
// Food names and anything people type stay as they are. Translations live in js/i18n-*.js.
(function (R) {
  R.LANGS = {
    en: { native: 'English', locale: 'en-US' },
    so: { native: 'Soomaali', locale: 'so-SO' },
    ar: { native: 'العربية', locale: 'ar', rtl: true },
    zh: { native: '中文', locale: 'zh-CN' },
    hi: { native: 'हिन्दी', locale: 'hi-IN' },
    es: { native: 'Español', locale: 'es-ES' },
    fr: { native: 'Français', locale: 'fr-FR' },
  };
  R.I18N = R.I18N || {};      // { so: { 'English text': 'Somali text', ... }, ... }
  R.I18N_PAT = R.I18N_PAT || {}; // { so: [[/^(\d+) day streak$/, '$1 maalmood oo isku xigta'], ...] }

  function detect() {
    try { const saved = localStorage.getItem('recomp.lang'); if (saved && R.LANGS[saved]) return saved; } catch (e) {}
    const nav = String(navigator.language || 'en').slice(0, 2).toLowerCase();
    return R.LANGS[nav] ? nav : 'en';
  }
  let current = detect();
  R.lang = () => current;
  R.locale = () => R.LANGS[current].locale;

  function applyDir() {
    const el = document.documentElement;
    el.lang = current;
    el.dir = R.LANGS[current].rtl ? 'rtl' : 'ltr';
  }
  applyDir();

  R.setLang = function (l) {
    if (!R.LANGS[l]) return;
    current = l;
    try { localStorage.setItem('recomp.lang', l); } catch (e) {}
    applyDir();
    if (R.cloud && R.cloud.touchSeen) R.cloud.touchSeen(false, true);
    R.closeSheet && R.closeSheet();
    R.render && R.render();
  };

  // Translate one string: exact match first, then number/name patterns. Unknown text stays English.
  R.tr = function (s) {
    if (current === 'en' || s == null) return s;
    const str = String(s);
    const lead = str.match(/^\s*/)[0], trail = str.match(/\s*$/)[0];
    const core = str.trim();
    if (!core) return str;
    const dict = R.I18N[current] || {};
    if (Object.prototype.hasOwnProperty.call(dict, core)) return lead + dict[core] + trail;
    const pats = R.I18N_PAT[current] || [];
    for (const [re, out] of pats) {
      const m = core.match(re);
      if (m) return lead + core.replace(re, out) + trail;
    }
    return str;
  };

  const SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, CODE: 1, PRE: 1 };
  R.i18nApply = function (root) {
    if (current === 'en' || !root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        const p = n.parentElement;
        if (!p || SKIP[p.tagName] || p.closest('[data-noi18n],.chat-msg,.legal')) return NodeFilter.FILTER_REJECT;
        return /[A-Za-z]/.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      },
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((n) => { const t = R.tr(n.nodeValue); if (t !== n.nodeValue) n.nodeValue = t; });
    root.querySelectorAll && root.querySelectorAll('[placeholder],[aria-label],[title]').forEach((el) => {
      if (el.closest('[data-noi18n]')) return;
      ['placeholder', 'aria-label', 'title'].forEach((a) => {
        const v = el.getAttribute(a);
        if (v && /[A-Za-z]/.test(v)) { const t = R.tr(v); if (t !== v) el.setAttribute(a, t); }
      });
    });
  };
})(window.R = window.R || {});
