// Online accounts, sync, backups, photos, leaderboard and coach (Supabase).
// Only active when js/config.js has supabaseUrl + supabaseKey; otherwise the app runs fully on-device.
(function (R) {
  const C = R.CONFIG || {};
  const BUCKET = 'photos';
  const KEEP_BACKUPS = 30;

  const cloud = {
    enabled: !!(C.supabaseUrl && C.supabaseKey && window.supabase && window.supabase.createClient),
    client: null,
    user: null,
    profile: null,
    status: 'idle', // idle | saving | saved | offline | error
    lastSync: 0,
    recovery: false,
  };
  R.cloud = cloud;
  if (!cloud.enabled) return;

  cloud.client = window.supabase.createClient(C.supabaseUrl, C.supabaseKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  const sb = cloud.client;
  const redirectTo = () => location.origin + location.pathname;

  function fail(error, fallback) {
    const msg = (error && (error.message || error.error_description)) || fallback || 'Something went wrong';
    if (/failed to fetch|network/i.test(msg)) return new Error('No internet connection. Try again when you are online.');
    if (/invalid login credentials/i.test(msg)) return new Error('Wrong email or password');
    if (/email not confirmed/i.test(msg)) return new Error('Please confirm your email first. Check your inbox for the link.');
    if (/user already registered/i.test(msg)) return new Error('That email already has an account. Sign in instead.');
    return new Error(msg);
  }

  // ---------- State that is synced (photos are stored separately, the AI key stays on the device) ----------
  function forCloud(state) {
    const copy = JSON.parse(JSON.stringify(state));
    if (copy.settings && copy.settings.ai) copy.settings.ai.key = '';
    (copy.photos || []).forEach((p) => { if (p.path) delete p.data; });
    delete copy.checkinCache;
    return copy;
  }

  // ---------- Auth ----------
  cloud.signInEmail = async (email, password) => {
    const { error } = await sb.auth.signInWithPassword({ email: String(email).trim(), password });
    if (error) throw fail(error);
  };
  cloud.signUpEmail = async (name, email, password) => {
    const { data, error } = await sb.auth.signUp({
      email: String(email).trim(), password,
      options: { data: { display_name: String(name).trim() }, emailRedirectTo: redirectTo() },
    });
    if (error) throw fail(error);
    return { needsConfirm: !data.session };
  };
  cloud.signInOAuth = async (provider) => {
    const { error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo: redirectTo() } });
    if (error) throw fail(error);
  };
  cloud.sendReset = async (email) => {
    const { error } = await sb.auth.resetPasswordForEmail(String(email).trim(), { redirectTo: redirectTo() });
    if (error) throw fail(error);
  };
  cloud.setPassword = async (password) => {
    const { error } = await sb.auth.updateUser({ password });
    if (error) throw fail(error);
    cloud.recovery = false;
  };
  cloud.signOut = async () => {
    await flushNow();
    try { await sb.auth.signOut(); } catch (e) {}
    cloud.user = null; cloud.profile = null;
    R.state = null; R.KEY = null;
  };

  cloud.current = () => {
    if (!cloud.user) return null;
    const meta = cloud.user.user_metadata || {};
    const name = (cloud.profile && cloud.profile.display_name) || meta.display_name || meta.full_name || meta.name || (cloud.user.email || 'Athlete').split('@')[0];
    return { id: cloud.user.id, name, username: cloud.user.email || '' };
  };

  // Load (or create) this person's data after sign-in.
  async function onSignedIn(user) {
    cloud.user = user;
    R.KEY = 'recomp.c.' + user.id;
    let local = null;
    try { local = JSON.parse(localStorage.getItem(R.KEY) || 'null'); } catch (e) {}
    let remote = null;
    try {
      const { data, error } = await sb.from('user_data').select('data, updated_at').eq('user_id', user.id).maybeSingle();
      if (error) throw error;
      remote = data;
      cloud.status = 'saved';
    } catch (e) {
      cloud.status = 'offline';
    }
    const remoteAt = remote && remote.data ? +remote.data.savedAt || Date.parse(remote.updated_at) || 0 : -1;
    const localAt = local ? +local.savedAt || 0 : -1;
    const useRemote = remote && remote.data && remoteAt >= localAt;
    R.loadFromObject(useRemote ? remote.data : local);
    // Keep device-only things (AI key, photo previews) from the local copy.
    if (local && useRemote) {
      if (local.settings && local.settings.ai && local.settings.ai.key) R.state.settings.ai.key = local.settings.ai.key;
    }
    await ensureProfile(user);
    await migrateLocalPhotos();
    if (!remote || !useRemote) queueSave(10);
  }

  async function ensureProfile(user) {
    const meta = user.user_metadata || {};
    const fallback = String(meta.display_name || meta.full_name || meta.name || (user.email || 'Athlete').split('@')[0]).slice(0, 30) || 'Athlete';
    try {
      let { data } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
      if (!data) {
        const ins = await sb.from('profiles').insert({ id: user.id, display_name: fallback }).select().maybeSingle();
        data = ins.data;
      }
      cloud.profile = data;
    } catch (e) { /* offline: try again later */ }
  }

  cloud.updateProfile = async (fields) => {
    const { data, error } = await sb.from('profiles').update(Object.assign({}, fields, { updated_at: new Date().toISOString() })).eq('id', cloud.user.id).select().maybeSingle();
    if (error) throw fail(error);
    cloud.profile = data;
  };

  // ---------- Sync ----------
  let timer = null;
  function queueSave(ms) {
    if (!cloud.user || !R.state) return;
    clearTimeout(timer);
    timer = setTimeout(flushNow, ms == null ? 1500 : ms);
  }
  cloud.queueSave = queueSave;

  async function flushNow() {
    clearTimeout(timer); timer = null;
    if (!cloud.user || !R.state) return;
    const uid = cloud.user.id;
    const data = forCloud(R.state);
    cloud.status = 'saving'; R.onSyncStatus && R.onSyncStatus();
    try {
      const { error } = await sb.from('user_data').upsert({ user_id: uid, data, updated_at: new Date().toISOString() });
      if (error) throw error;
      cloud.status = 'saved';
      cloud.lastSync = Date.now();
      pushWeekly().catch(() => {});
      dailyBackup(data).catch(() => {});
    } catch (e) {
      cloud.status = /fetch|network/i.test(String(e && e.message)) ? 'offline' : 'error';
    }
    R.onSyncStatus && R.onSyncStatus();
  }
  cloud.flushNow = flushNow;
  window.addEventListener('online', () => { if (cloud.status === 'offline' || cloud.status === 'error') queueSave(200); });
  window.addEventListener('pagehide', () => { if (timer) flushNow(); });

  // ---------- Backups (one per day, last 30 kept) ----------
  async function dailyBackup(data) {
    const uid = cloud.user.id;
    const today = R.todayKey();
    if (R.state.lastBackupDay === today) return;
    const { data: last } = await sb.from('backups').select('created_at').eq('user_id', uid).order('created_at', { ascending: false }).limit(1);
    if (last && last[0] && R.dateKey(new Date(last[0].created_at)) === today) { R.state.lastBackupDay = today; return; }
    const { error } = await sb.from('backups').insert({ user_id: uid, data });
    if (error) return;
    R.state.lastBackupDay = today;
    const { data: old } = await sb.from('backups').select('id').eq('user_id', uid).order('created_at', { ascending: false }).range(KEEP_BACKUPS, KEEP_BACKUPS + 100);
    if (old && old.length) await sb.from('backups').delete().in('id', old.map((b) => b.id));
  }
  cloud.backupNow = async () => {
    const { error } = await sb.from('backups').insert({ user_id: cloud.user.id, data: forCloud(R.state) });
    if (error) throw fail(error);
  };
  cloud.listBackups = async () => {
    const { data, error } = await sb.from('backups').select('id, created_at').eq('user_id', cloud.user.id).order('created_at', { ascending: false }).limit(KEEP_BACKUPS);
    if (error) throw fail(error);
    return data || [];
  };
  cloud.restoreBackup = async (id) => {
    const { data, error } = await sb.from('backups').select('data').eq('id', id).eq('user_id', cloud.user.id).maybeSingle();
    if (error || !data) throw fail(error, 'Backup not found');
    const key = R.state.settings.ai.key;
    R.loadFromObject(data.data);
    R.state.settings.ai.key = key;
    R.save();
    await flushNow();
  };

  // ---------- Photos (private bucket, each person's own folder) ----------
  function dataUrlToBlob(dataUrl) {
    const [head, b64] = dataUrl.split(',');
    const mime = (head.match(/data:([^;]+)/) || [])[1] || 'image/jpeg';
    const bin = atob(b64);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }
  cloud.uploadPhoto = async (dataUrl, name) => {
    const path = cloud.user.id + '/' + name;
    const { error } = await sb.storage.from(BUCKET).upload(path, dataUrlToBlob(dataUrl), { upsert: true, contentType: 'image/jpeg' });
    if (error) throw fail(error, 'Photo upload failed');
    return path;
  };
  cloud.removePhoto = async (path) => { if (path) await sb.storage.from(BUCKET).remove([path]); };
  const urlCache = {};
  cloud.photoUrl = async (path) => {
    const c = urlCache[path];
    if (c && c.exp > Date.now()) return c.url;
    const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(path, 3600);
    if (error || !data) return '';
    urlCache[path] = { url: data.signedUrl, exp: Date.now() + 50 * 60 * 1000 };
    return data.signedUrl;
  };
  async function migrateLocalPhotos() {
    const list = (R.state.photos || []).filter((p) => p.data && !p.path);
    for (const p of list) {
      try { p.path = await cloud.uploadPhoto(p.data, 'progress/' + p.id + '.jpg'); } catch (e) { return; }
    }
    if (list.length) R.save();
  }

  // ---------- Check-ins & weekly leaderboard ----------
  cloud.saveCheckin = async (day, path) => {
    const { error } = await sb.from('checkins').upsert({ user_id: cloud.user.id, day, photo_path: path });
    if (error) throw fail(error);
  };
  async function pushWeekly() {
    if (!cloud.profile) return;
    const w = R.weekSummary(R.weekStart(R.todayKey()));
    await sb.from('weekly_scores').upsert({
      user_id: cloud.user.id, week_start: w.start, points: w.points, days_logged: w.daysLogged,
      checkin_days: w.checkinDays, workouts: w.workouts, daily: w.daily, updated_at: new Date().toISOString(),
    });
  }
  cloud.pushWeekly = pushWeekly;
  cloud.leaderboard = async (weekStart) => {
    const { data, error } = await sb.from('weekly_scores')
      .select('user_id, points, days_logged, checkin_days, workouts, profiles(display_name, goal, show_on_leaderboard)')
      .eq('week_start', weekStart).order('points', { ascending: false }).limit(10);
    if (error) throw fail(error);
    return data || [];
  };
  cloud.rankOf = async (weekStart, points) => {
    const { count, error } = await sb.from('weekly_scores').select('user_id', { count: 'exact', head: true }).eq('week_start', weekStart).gt('points', points);
    if (error) return null;
    return (count || 0) + 1;
  };

  // ---------- Server function (AI coach, account deletion) ----------
  async function callApi(body) {
    // Never leave the app waiting forever.
    const timeout = new Promise((resolve) => setTimeout(() => resolve({ data: null, error: { message: 'timeout' } }), 60000));
    const { data, error } = await Promise.race([sb.functions.invoke('api', { body }), timeout]);
    if (error && error.message === 'timeout') throw new Error('The coach is taking too long. Please try again in a moment.');
    if (error) {
      let msg = error.message || 'Server error';
      let fromServer = false;
      try { const j = await error.context.json(); if (j && j.error) { msg = j.error; fromServer = true; } } catch (e) {}
      // Only when the server itself is missing (no message from it) say it isn't set up.
      if (!fromServer && error.context && error.context.status === 404) msg = 'The coach server is not set up yet (Edge Function "api").';
      throw new Error(msg);
    }
    if (data && data.error) throw new Error(data.error);
    return data;
  }
  cloud.coach = (payload) => callApi(Object.assign({ action: 'coach' }, payload));
  cloud.deleteAccount = async () => {
    await callApi({ action: 'delete_account' });
    try { localStorage.removeItem(R.KEY); } catch (e) {}
    try { await sb.auth.signOut(); } catch (e) {}
    cloud.user = null; cloud.profile = null; R.state = null; R.KEY = null;
  };

  // ---------- Start-up ----------
  // Only one load at a time, and never twice for the same person.
  let loading = null;
  function signedIn(user) {
    if (cloud.user && cloud.user.id === user.id && R.state) return Promise.resolve(false);
    if (!loading) loading = onSignedIn(user).then(() => true).finally(() => { loading = null; });
    return loading;
  }
  cloud.signedIn = signedIn;

  cloud.init = async () => {
    sb.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') { cloud.recovery = true; setTimeout(() => R.render && R.render(), 0); }
      if (event === 'SIGNED_IN' && session) {
        // Defer: don't call Supabase inside this callback.
        setTimeout(async () => { const fresh = await signedIn(session.user); if (fresh && R.afterSignIn) R.afterSignIn(); }, 0);
      }
      if (event === 'SIGNED_OUT' && cloud.user) { cloud.user = null; cloud.profile = null; R.state = null; R.KEY = null; setTimeout(() => R.render && R.render(), 0); }
    });
    try {
      const { data } = await sb.auth.getSession();
      if (data && data.session) await signedIn(data.session.user);
    } catch (e) { /* stays signed out */ }
  };
})(window.R = window.R || {});
