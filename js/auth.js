// Accounts on this device: each person signs in and only sees their own data.
// Passwords are never stored, only a salted SHA-256 hash.
(function (R) {
  const USERS = 'recomp.users';
  const SESSION = 'recomp.session';

  // ---------- SHA-256 (plain JS, works on http:// too) ----------
  const K = [], H0 = [];
  (function () {
    const primes = [];
    for (let n = 2; primes.length < 64; n++) if (primes.every((p) => n % p)) primes.push(n);
    const frac = (x) => Math.floor((x - Math.floor(x)) * 0x100000000) >>> 0;
    primes.forEach((p, i) => { K.push(frac(Math.cbrt(p))); if (i < 8) H0.push(frac(Math.sqrt(p))); });
  })();
  const ror = (x, n) => (x >>> n) | (x << (32 - n));

  function sha256(str) {
    const bytes = new TextEncoder().encode(str);
    const len = bytes.length;
    const total = ((len + 9 + 63) >> 6) << 6;
    const buf = new Uint8Array(total);
    buf.set(bytes);
    buf[len] = 0x80;
    const dv = new DataView(buf.buffer);
    dv.setUint32(total - 4, (len * 8) >>> 0);
    dv.setUint32(total - 8, Math.floor((len * 8) / 0x100000000));
    const H = H0.slice();
    const W = new Uint32Array(64);
    for (let off = 0; off < total; off += 64) {
      for (let t = 0; t < 16; t++) W[t] = dv.getUint32(off + t * 4);
      for (let t = 16; t < 64; t++) {
        const s0 = ror(W[t - 15], 7) ^ ror(W[t - 15], 18) ^ (W[t - 15] >>> 3);
        const s1 = ror(W[t - 2], 17) ^ ror(W[t - 2], 19) ^ (W[t - 2] >>> 10);
        W[t] = (W[t - 16] + s0 + W[t - 7] + s1) >>> 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let t = 0; t < 64; t++) {
        const S1 = ror(e, 6) ^ ror(e, 11) ^ ror(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K[t] + W[t]) >>> 0;
        const S0 = ror(a, 2) ^ ror(a, 13) ^ ror(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    return H.map((x) => x.toString(16).padStart(8, '0')).join('');
  }
  R.sha256 = sha256;

  function hashPw(pw, salt) {
    let h = sha256(salt + ':' + pw);
    for (let i = 0; i < 2000; i++) h = sha256(h + salt);
    return h;
  }
  function randHex(n) {
    const a = new Uint8Array(n);
    try { crypto.getRandomValues(a); } catch (e) { for (let i = 0; i < n; i++) a[i] = (Math.random() * 256) | 0; }
    return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  function readUsers() {
    try { const u = JSON.parse(localStorage.getItem(USERS) || '[]'); return Array.isArray(u) ? u : []; } catch (e) { return []; }
  }
  function writeUsers(u) { localStorage.setItem(USERS, JSON.stringify(u)); }
  const cleanUser = (u) => String(u || '').trim().toLowerCase();

  R.auth = {
    hasUsers: () => readUsers().length > 0,
    current() {
      let id = null;
      try { id = sessionStorage.getItem(SESSION) || localStorage.getItem(SESSION); } catch (e) {}
      return readUsers().find((u) => u.id === id) || null;
    },
    signUp(name, username, pw, pw2, remember) {
      const un = cleanUser(username);
      if (!String(name || '').trim()) throw new Error('Enter your name');
      if (!/^[a-z0-9._-]{3,24}$/.test(un)) throw new Error('Username: 3–24 letters or numbers (no spaces)');
      if (String(pw).length < 6) throw new Error('Password must be at least 6 characters');
      if (pw !== pw2) throw new Error('The two passwords do not match');
      const users = readUsers();
      if (users.some((u) => u.username === un)) throw new Error('That username is taken on this device');
      const id = R.uid('u');
      const salt = randHex(16);
      users.push({ id, username: un, name: String(name).trim(), salt, hash: hashPw(pw, salt), created: Date.now() });
      writeUsers(users);
      // Move data from the earlier no-login version into the first account.
      try {
        const legacy = localStorage.getItem('recomp.v1');
        if (legacy && users.length === 1) { localStorage.setItem('recomp.u.' + id, legacy); localStorage.removeItem('recomp.v1'); }
      } catch (e) {}
      this._start(id, remember);
      if (R.state.profile && !R.state.profile.name) R.state.profile.name = String(name).trim();
      R.ui.pendingName = String(name).trim();
    },
    signIn(username, pw, remember) {
      const u = readUsers().find((x) => x.username === cleanUser(username));
      if (!u || hashPw(pw, u.salt) !== u.hash) throw new Error('Wrong username or password');
      this._start(u.id, remember);
    },
    _start(id, remember) {
      try {
        sessionStorage.setItem(SESSION, id);
        if (remember) localStorage.setItem(SESSION, id); else localStorage.removeItem(SESSION);
      } catch (e) {}
      R.loadUserData(id);
    },
    signOut() {
      try { sessionStorage.removeItem(SESSION); localStorage.removeItem(SESSION); } catch (e) {}
      R.state = null;
      R.KEY = null;
    },
    changePassword(oldPw, newPw, newPw2) {
      const me = this.current();
      const users = readUsers();
      const u = users.find((x) => me && x.id === me.id);
      if (!u || hashPw(oldPw, u.salt) !== u.hash) throw new Error('Current password is wrong');
      if (String(newPw).length < 6) throw new Error('New password must be at least 6 characters');
      if (newPw !== newPw2) throw new Error('The new passwords do not match');
      u.salt = randHex(16);
      u.hash = hashPw(newPw, u.salt);
      writeUsers(users);
    },
    deleteAccount(pw) {
      const me = this.current();
      const users = readUsers();
      const u = users.find((x) => me && x.id === me.id);
      if (!u || hashPw(pw, u.salt) !== u.hash) throw new Error('Password is wrong');
      writeUsers(users.filter((x) => x.id !== u.id));
      try { localStorage.removeItem('recomp.u.' + u.id); } catch (e) {}
      this.signOut();
    },
  };

  // In online mode, "current user" comes from Supabase instead of this device.
  const localCurrent = R.auth.current.bind(R.auth);
  R.auth.current = () => (R.cloud && R.cloud.enabled ? R.cloud.current() : localCurrent());

  // ---------- Login / sign-up screen ----------
  const pwField = (id, label, ac) => `<div class="field"><label for="${id}">${label}</label>
      <div class="pw-wrap"><input type="password" id="${id}" autocomplete="${ac}" data-enter="authSubmit" />
      <button type="button" class="pw-eye" data-act="togglePw" data-for="${id}" aria-label="Show password">Show</button></div></div>`;
  const consentBox = () => `<label class="row small consent" style="gap:8px;cursor:pointer;align-items:flex-start">
      <input type="checkbox" id="auAgree" style="width:18px;height:18px;flex:none;margin-top:1px;accent-color:var(--accent)" />
      <span>I am 13 or older and agree to the <a href="#" class="accent" data-act="openLegal">Privacy Policy and Terms of Use</a>, including that the app is not medical advice.</span></label>`;
  const langRow = () => `<div class="login-lang" data-noi18n>${Object.entries(R.LANGS || {}).map(([k, v]) => `<button class="${R.lang() === k ? 'on' : ''}" data-act="setLang" data-v="${k}">${v.native}</button>`).join('')}</div>`;
  const logo = `<div class="brand"><img src="icons/icon-192.png" alt="" width="44" height="44" /><div class="logo">RE<span>COMP</span></div></div>`;

  R.views.login = function () {
    const online = R.cloud && R.cloud.enabled;
    if (online && R.cloud.recovery) {
      return `<div class="onboard"><div class="card">${logo}
        <h3 style="margin-top:10px">Choose a new password</h3>
        <div class="stack" style="margin-top:12px">${pwField('auPw', 'New password', 'new-password')}${pwField('auPw2', 'Confirm new password', 'new-password')}
          <div class="small" id="authErr" style="color:var(--danger);min-height:1em"></div>
          <button class="btn primary block" data-act="authNewPw">Save new password</button></div></div></div>`;
    }
    if (!R.ui.authMode) R.ui.authMode = online || R.auth.hasUsers() ? 'signin' : 'signup';
    const mode = R.ui.authMode;
    const up = mode === 'signup';
    if (mode === 'reset') {
      return `<div class="onboard"><div class="card">${logo}
        <h3 style="margin-top:10px">Reset your password</h3>
        <p class="small muted">Enter your email and we'll send you a link to choose a new password.</p>
        <div class="stack"><div class="field"><label for="auEmail">Email</label><input type="text" inputmode="email" id="auEmail" autocomplete="email" autocapitalize="none" spellcheck="false" data-enter="authReset" /></div>
          <div class="small" id="authErr" style="color:var(--danger);min-height:1em"></div>
          <button class="btn primary block" data-act="authReset">Send reset link</button>
          <button class="btn ghost block" data-act="authMode" data-v="signin">Back to sign in</button></div></div></div>`;
    }
    const social = online ? `<div class="stack" style="gap:8px">
        <button class="btn block social" data-act="authOAuth" data-v="google"><span class="g-logo" aria-hidden="true">G</span> Continue with Google</button>
        ${(R.CONFIG || {}).appleEnabled
          ? '<button class="btn block social" data-act="authOAuth" data-v="apple"><span aria-hidden="true"></span> Continue with Apple</button>'
          : ''}
      </div>
      <div class="or"><span>or use email</span></div>` : '';
    const idField = online
      ? `<div class="field"><label for="auUser">Email</label><input type="text" inputmode="email" id="auUser" autocomplete="email" autocapitalize="none" spellcheck="false" data-enter="authSubmit" /></div>`
      : `<div class="field"><label for="auUser">Username</label><input type="text" id="auUser" autocomplete="username" autocapitalize="none" spellcheck="false" data-enter="authSubmit" /></div>`;
    return `<div class="onboard">
      ${langRow()}
      <div class="card">
        ${logo}
        <p class="muted" style="margin:6px 0 16px">Your calories, macros, workouts, coach and progress in one place.</p>
        <div class="seg" style="margin-bottom:16px">
          <button class="${!up ? 'on' : ''}" data-act="authMode" data-v="signin">Sign in</button>
          <button class="${up ? 'on' : ''}" data-act="authMode" data-v="signup">Create account</button>
        </div>
        ${social}
        <div class="stack">
          ${up ? `<div class="field"><label for="auName">Your name</label><input type="text" id="auName" autocomplete="name" data-enter="authSubmit" /></div>` : ''}
          ${idField}
          ${pwField('auPw', 'Password', up ? 'new-password' : 'current-password')}
          ${up ? pwField('auPw2', 'Confirm password', 'new-password') : ''}
          ${online ? '' : '<label class="row small" style="gap:8px;cursor:pointer"><input type="checkbox" id="auRemember" checked style="width:18px;height:18px;accent-color:var(--accent)" /> Keep me signed in on this device</label>'}
          ${up ? consentBox() : ''}
          <div class="small" id="authErr" style="color:var(--danger);min-height:1em"></div>
          <button class="btn primary block" data-act="authSubmit">${up ? 'Create account' : 'Sign in'}</button>
          ${online && !up ? '<button class="btn ghost block" data-act="authMode" data-v="reset">Forgot password?</button>' : ''}
        </div>
        <p class="tiny muted" style="margin:12px 0 0">${online ? 'Your data is saved securely online and backed up daily. Only you can see it.' : 'Accounts are saved on this device only. Each person who signs in here sees only their own data.'}
          <a href="#" class="accent" data-act="openLegal">Privacy & Terms</a></p>
      </div>
    </div>`;
  };

  const err = (m) => { const e = document.getElementById('authErr'); if (e) e.textContent = R.tr ? R.tr(m) : m; };
  const busy = (on) => document.querySelectorAll('.onboard .btn').forEach((b) => { if (on) b.setAttribute('disabled', ''); else if (!b.title) b.removeAttribute('disabled'); });

  R.actions.authMode = (el) => { R.ui.authMode = el.dataset.v; R.render(); };
  R.actions.togglePw = (el) => {
    const inp = document.getElementById(el.dataset.for);
    const show = inp.type === 'password';
    inp.type = show ? 'text' : 'password';
    el.textContent = show ? 'Hide' : 'Show';
  };

  // Called after any successful sign-in (both modes).
  R.afterSignIn = function () {
    const who = R.KEY;
    if (R._welcomed === who) { R.render(); return; }
    R._welcomed = who;
    R.ui.tab = 'today';
    R.ui.date = R.todayKey();
    R.applyTheme();
    R.render();
    const me = R.auth.current();
    R.toast('Welcome' + (me ? ', ' + me.name : '') + '!');
  };

  R.actions.authSubmit = async () => {
    const v = (id) => { const e = document.getElementById(id); return e ? e.value : ''; };
    const up = R.ui.authMode === 'signup';
    if (up && !(document.getElementById('auAgree') || {}).checked) { err('Please tick the box to agree to the Privacy Policy and Terms.'); return; }
    if (R.cloud && R.cloud.enabled) {
      const email = v('auUser').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err('Enter a valid email address'); return; }
      if (v('auPw').length < 6) { err('Password must be at least 6 characters'); return; }
      if (up && !v('auName').trim()) { err('Enter your name'); return; }
      if (up && v('auPw') !== v('auPw2')) { err('The two passwords do not match'); return; }
      busy(true); err('');
      try {
        if (up) {
          const r = await R.cloud.signUpEmail(v('auName'), email, v('auPw'));
          R.ui.pendingName = v('auName').trim();
          if (r.needsConfirm) { busy(false); R.ui.authMode = 'signin'; R.render(); err(''); R.toast('Check your email and tap the link to confirm your account, then sign in.', 7000); return; }
        } else {
          await R.cloud.signInEmail(email, v('auPw'));
        }
        const { data } = await R.cloud.client.auth.getSession();
        if (data && data.session) { await R.cloud.signedIn(data.session.user); R.afterSignIn(); }
      } catch (e) { busy(false); err(e.message); }
      return;
    }
    const remember = document.getElementById('auRemember').checked;
    try {
      if (up) R.auth.signUp(v('auName'), v('auUser'), v('auPw'), v('auPw2'), remember);
      else R.auth.signIn(v('auUser'), v('auPw'), remember);
    } catch (e) {
      err(e.message);
      return;
    }
    R.afterSignIn();
  };
  R.actions.authOAuth = async (el) => {
    if (R.ui.authMode === 'signup' && !(document.getElementById('auAgree') || {}).checked) { err('Please tick the box to agree to the Privacy Policy and Terms.'); return; }
    busy(true);
    try { await R.cloud.signInOAuth(el.dataset.v); } catch (e) { busy(false); err(e.message); }
  };
  R.actions.authReset = async () => {
    const email = (document.getElementById('auEmail').value || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err('Enter a valid email address'); return; }
    busy(true);
    try { await R.cloud.sendReset(email); R.ui.authMode = 'signin'; R.render(); R.toast('If that email has an account, a reset link is on its way.', 6000); }
    catch (e) { busy(false); err(e.message); }
  };
  R.actions.authNewPw = async () => {
    const a = document.getElementById('auPw').value, b = document.getElementById('auPw2').value;
    if (a.length < 6) { err('Password must be at least 6 characters'); return; }
    if (a !== b) { err('The two passwords do not match'); return; }
    busy(true);
    try { await R.cloud.setPassword(a); R.toast('Password updated'); R.render(); }
    catch (e) { busy(false); err(e.message); }
  };
})(window.R = window.R || {});
