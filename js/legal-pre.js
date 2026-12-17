// Minimal helpers so legal.js can render outside the app (public Privacy & Terms page).
window.R = window.R || {};
R.views = R.views || {}; R.actions = R.actions || {}; R.sheets = R.sheets || {};
R.cloud = { enabled: !!(R.CONFIG && R.CONFIG.supabaseUrl) };
R.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
