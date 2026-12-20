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
    // Google: always show the account picker so people can choose which Gmail to use.
    const queryParams = provider === 'google' ? { prompt: 'select_account' } : undefined;
    const { error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo: redirectTo(), queryParams } });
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
    for (let i = 0; i < 3 && (inflight || timer); i++) await flushNow();
    // Don't leave this person's data on a shared device, unless it hasn't reached the cloud yet.
    const uploaded = cloud.status === 'saved' && !cloud.remoteUnknown;
    if (uploaded) {
      try { localStorage.removeItem(R.KEY); localStorage.removeItem(baseKey()); } catch (e) {}
    } else if (R.state) {
      R.toast && R.toast('Some changes are not uploaded yet. They stay on this device and upload next time you sign in.', 7000);
    }
    try { await sb.auth.signOut(); } catch (e) {}
    cloud.user = null; cloud.profile = null; cloud.baseline = null; cloud.remoteAt = null; cloud.loadFailed = false;
    cloud.isAdmin = false; cloud.announcements = [];
    R.state = null; R.KEY = null;
  };

  cloud.current = () => {
    if (!cloud.user) return null;
    const meta = cloud.user.user_metadata || {};
    const name = (cloud.profile && cloud.profile.display_name) || meta.display_name || meta.full_name || meta.name || (cloud.user.email || 'Athlete').split('@')[0];
    return { id: cloud.user.id, name, username: cloud.user.email || '' };
  };

  // ---------- Safe merging between devices ----------
  // "baseline" = the copy we last saw in the cloud. Comparing it with this device's copy (local)
  // and the cloud's current copy (remote) tells us who changed what, so nobody's edits get lost.
  const js = (v) => JSON.stringify(v === undefined ? null : v);
  function mergeKeyed(b, l, r) {
    b = b || {}; l = l || {};
    const out = Object.assign({}, r || {});
    new Set(Object.keys(b).concat(Object.keys(l))).forEach((k) => {
      if (js(l[k]) === js(b[k])) return;          // this device didn't change it: keep the cloud's
      if (l[k] === undefined) delete out[k]; else out[k] = l[k];
    });
    return out;
  }
  function mergeById(b, l, r) {
    const map = (a) => new Map((Array.isArray(a) ? a : []).filter((x) => x && x.id != null).map((x) => [x.id, x]));
    const B = map(b), L = map(l), out = map(r);
    new Set([...B.keys(), ...L.keys()]).forEach((id) => {
      if (js(L.get(id)) === js(B.get(id))) return;
      if (!L.has(id)) out.delete(id); else out.set(id, L.get(id));
    });
    return [...out.values()];
  }
  function mergeDay(b, l, r) {
    b = b || R.emptyDay();
    const o = Object.assign({}, r);
    Object.keys(Object.assign({}, b, l)).forEach((f) => {
      if (f === 'meals') {
        const bm = b.meals || [], lm = l.meals || [], rm = r.meals || [];
        const n = Math.max(bm.length, lm.length, rm.length);
        o.meals = [];
        for (let i = 0; i < n; i++) o.meals.push(js(lm[i] || []) !== js(bm[i] || []) ? (lm[i] || []) : (rm[i] || []));
        return;
      }
      if (js(l[f]) === js(b[f])) return;
      if (l[f] === undefined) delete o[f]; else o[f] = l[f];
    });
    return o;
  }
  function mergeDays(b, l, r) {
    b = b || {}; l = l || {};
    const out = Object.assign({}, r || {});
    new Set(Object.keys(b).concat(Object.keys(l))).forEach((k) => {
      if (js(l[k]) === js(b[k])) return;
      if (l[k] === undefined) { delete out[k]; return; }
      out[k] = out[k] ? mergeDay(b[k], l[k], out[k]) : l[k];
    });
    return out;
  }
  const KEYED = ['weights', 'measurements', 'checkins', 'plan', 'settings', 'grocery'];
  const BY_ID = ['photos', 'customFoods', 'presets'];
  function merge3(base, local, remote) {
    const out = {};
    new Set(Object.keys(base || {}).concat(Object.keys(local || {}), Object.keys(remote || {}))).forEach((k) => {
      const b = (base || {})[k], l = (local || {})[k], r = (remote || {})[k];
      let v;
      if (k === 'days') v = mergeDays(b, l, r);
      else if (KEYED.includes(k)) v = mergeKeyed(b, l, r);
      else if (BY_ID.includes(k)) v = mergeById(b, l, r);
      else v = js(l) !== js(b) ? l : r;
      if (v !== undefined) out[k] = v;
    });
    if (out.settings && local && local.settings) out.settings.ai = local.settings.ai; // AI key/model stay per device
    return out;
  }

  cloud._merge3 = merge3; // exposed for testing
  const baseKey = () => R.KEY + '.base';
  function readBase() {
    try { const b = JSON.parse(localStorage.getItem(baseKey()) || 'null'); cloud.baseline = b && b.data; cloud.remoteAt = b && b.at; }
    catch (e) { cloud.baseline = null; cloud.remoteAt = null; }
  }
  function writeBase(data, at) {
    // A separate copy: the live app state must never share objects with it.
    const s = JSON.stringify({ at, data: data == null ? null : data });
    const copy = JSON.parse(s);
    cloud.baseline = copy.data; cloud.remoteAt = at;
    try { localStorage.setItem(baseKey(), s); } catch (e) {}
  }
  async function fetchRemote(uid) {
    const { data, error } = await sb.from('user_data').select('data, updated_at').eq('user_id', uid).maybeSingle();
    if (error) throw error;
    return data; // null = nothing saved in the cloud yet
  }
  // Replace the app's state with a merged copy, keeping device-only things.
  function applyState(obj) {
    const key = R.state && R.state.settings && R.state.settings.ai ? R.state.settings.ai : null;
    const localPhotos = {};
    ((R.state && R.state.photos) || []).forEach((p) => { if (p.data) localPhotos[p.id] = p.data; });
    R.loadFromObject(obj);
    if (key) R.state.settings.ai = key;
    (R.state.photos || []).forEach((p) => { if (!p.data && localPhotos[p.id]) p.data = localPhotos[p.id]; });
    R.saveLocal && R.saveLocal();
  }

  // Load (or create) this person's data after sign-in.
  async function onSignedIn(user) {
    cloud.user = user;
    if (R.signatureAfterSignIn) R.signatureAfterSignIn(); // "made by" signature, if they opened the app signed out
    R.KEY = 'recomp.c.' + user.id;
    cloud.loadFailed = false;
    readBase();
    let local = null;
    try { local = JSON.parse(localStorage.getItem(R.KEY) || 'null'); } catch (e) {}
    let remote;
    try {
      // With a copy on this phone, wait at most 8 s; the background sync merges the cloud copy in later.
      remote = local
        ? await Promise.race([fetchRemote(user.id), new Promise((_, rej) => setTimeout(() => rej(new Error('slow network')), 8000))])
        : await fetchRemote(user.id);
      cloud.remoteUnknown = false;
      cloud.status = 'saved';
    } catch (e) {
      if (local) setTimeout(() => { if (cloud.user === user && cloud.remoteUnknown) queueSave(100); }, 6000);
      remote = undefined;
      cloud.remoteUnknown = true; // never upload until we've seen the cloud copy
      cloud.status = 'offline';
    }
    if (cloud.user !== user) return;

    if (remote === undefined) {
      // Couldn't reach the cloud. Use this device's copy if it has one; otherwise ask to retry
      // (starting fresh here could later overwrite the real data).
      if (!local) { R.state = null; cloud.loadFailed = true; return; }
      R.loadFromObject(local);
    } else if (!remote || !remote.data) {
      R.loadFromObject(local);           // brand-new account (or first upload from this device)
      writeBase(null, null);
      if (local) queueSave(10);
    } else {
      const localAt = local ? +local.savedAt || 0 : -1;
      const baseAt = cloud.baseline ? +cloud.baseline.savedAt || 0 : -1;
      const localUnsynced = local && localAt > baseAt;
      if (localUnsynced && cloud.baseline) {
        R.loadFromObject(local);
        applyState(merge3(cloud.baseline, forCloud(R.state), remote.data));
        writeBase(remote.data, remote.updated_at);
        queueSave(10);
      } else if (localUnsynced && localAt > (+remote.data.savedAt || 0)) {
        R.loadFromObject(local);           // older app version without a baseline: newer copy wins
        writeBase(remote.data, remote.updated_at);
        queueSave(10);
      } else {
        R.loadFromObject(local);           // only to keep the device's AI key and photo previews
        applyState(remote.data);
        writeBase(remote.data, remote.updated_at);
      }
    }
    await ensureProfile(user);
    await migrateLocalPhotos();
    afterLoad();
  }

  // ---------- Extras after sign-in: owner check, announcements, owner foods, last seen ----------
  cloud.isAdmin = false;
  cloud.announcements = [];
  function afterLoad() {
    sb.rpc('am_i_admin').then(({ data }) => { cloud.isAdmin = data === true; if (cloud.isAdmin && !R.ui.sheet) R.render(); }, () => {});
    cloud.loadExtras();
    cloud.touchSeen(true);
  }
  cloud.loadExtras = async () => {
    try {
      const [f, a] = await Promise.all([
        sb.from('app_foods').select('id,name,cat,portion,kcal,protein,carbs,fat,fiber,sugar').limit(3000),
        sb.from('announcements').select('id,title,body,created_at').eq('active', true).order('created_at', { ascending: false }).limit(3),
      ]);
      if (!f.error && R.setAppFoods) R.setAppFoods(f.data);
      if (!a.error) cloud.announcements = a.data || [];
      if (R.state && !R.ui.sheet && (cloud.announcements.length || (f.data || []).length)) R.render();
    } catch (e) { /* offline */ }
  };
  // Remember when this person last opened the app (used for the 72-hour "we miss you" follow-up).
  cloud.touchSeen = async (welcome, force) => {
    if (!cloud.user || !cloud.profile) return;
    const key = 'recomp.seen.' + cloud.user.id;
    const last = cloud.profile.last_seen ? Date.parse(cloud.profile.last_seen) : 0;
    if (welcome && last && Date.now() - last > 72 * 3600 * 1000) {
      setTimeout(() => R.toast && R.toast('👋 Welcome back! Log one thing today to start a new streak.', 6000), 800);
    }
    let lastPing = 0;
    try { lastPing = +localStorage.getItem(key) || 0; } catch (e) {}
    if (Date.now() - lastPing < 30 * 60 * 1000 && !welcome && !force) return;
    try {
      const fields = { last_seen: new Date().toISOString(), lang: (R.lang && R.lang()) || 'en', tz_offset: -new Date().getTimezoneOffset() };
      await sb.from('profiles').update(fields).eq('id', cloud.user.id);
      const data = await myProfile();
      if (data) cloud.profile = data;
      localStorage.setItem(key, String(Date.now()));
    } catch (e) { /* offline */ }
  };

  // ---------- Phone notifications (web push) ----------
  const b64ToBytes = (b64) => {
    const s = (b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
    return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  };
  cloud.pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !!C.vapidPublicKey;
  cloud.pushEnabled = async () => {
    if (!cloud.pushSupported() || Notification.permission !== 'granted') return false;
    const reg = await navigator.serviceWorker.getRegistration();
    return !!(reg && (await reg.pushManager.getSubscription()));
  };
  const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isStandalone = () => navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  cloud.enablePush = async () => {
    // iPhone only allows notifications for apps opened from the home screen.
    if (isIOS() && !isStandalone()) throw new Error('On iPhone, open Recomp from your home screen icon (Share → Add to Home Screen), then turn this on there.');
    if (!cloud.pushSupported()) throw new Error(isIOS() ? 'Your iPhone needs iOS 16.4 or newer for notifications. Update it in Settings → General → Software Update.' : 'This browser does not support notifications.');
    // Ask for permission first (it must come straight from the tap).
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') throw new Error(isIOS() ? 'Notifications are blocked. Open iPhone Settings → Notifications → Recomp, turn on Allow Notifications, then try again.' : 'Notifications are blocked. Allow them in your browser settings, then try again.');
    let reg = await navigator.serviceWorker.getRegistration();
    if (!reg) reg = await navigator.serviceWorker.register('sw.js');
    reg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((_, rej) => setTimeout(() => rej(new Error('Notifications could not start. Close Recomp completely, open it again, and try once more.')), 12000)),
    ]);
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      try { sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(C.vapidPublicKey) }); }
      catch (e) { throw new Error('Your phone refused notifications (' + ((e && e.name) || 'error') + '). Close Recomp, open it again, and try once more.'); }
    }
    const j = sub.toJSON();
    const { error } = await sb.from('push_subs').upsert({ endpoint: j.endpoint, user_id: cloud.user.id, p256dh: j.keys.p256dh, auth: j.keys.auth });
    if (error) throw fail(error);
    // Make sure the server knows this person's time zone and language for reminder times and text.
    await cloud.touchSeen(false, true);
    flushNow(); // send the latest reminder settings
  };
  cloud.pushTest = () => callApi({ action: 'push_test' });
  cloud.isIOS = isIOS;
  cloud.isStandalone = isStandalone;
  cloud.disablePush = async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = reg && (await reg.pushManager.getSubscription());
    if (sub) { await sb.from('push_subs').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe(); }
  };
  cloud.setWaterPush = async (on) => {
    const { error } = await sb.from('profiles').update({ water_push: !!on, tz_offset: -new Date().getTimezoneOffset() }).eq('id', cloud.user.id);
    if (error) throw fail(error);
    const data = await myProfile();
    if (data) cloud.profile = data;
  };

  // ---------- Owner (admin) tools. The server double-checks every call. ----------
  const rpc = async (fn, args) => { const { data, error } = await sb.rpc(fn, args || {}); if (error) throw fail(error); return data; };
  cloud.admin = {
    stats: () => rpc('admin_stats'),
    players: (week) => rpc('admin_players', { p_week: week }),
    setHidden: (id, hidden) => rpc('admin_set_hidden', { p_user: id, p_hidden: hidden }),
    foods: async () => { const { data, error } = await sb.from('app_foods').select('*').order('created_at', { ascending: false }).limit(500); if (error) throw fail(error); return data || []; },
    addFood: async (f) => { const { error } = await sb.from('app_foods').upsert(f); if (error) throw fail(error); },
    deleteFood: async (id) => { const { error } = await sb.from('app_foods').delete().eq('id', id); if (error) throw fail(error); },
    announcements: async () => { const { data, error } = await sb.from('announcements').select('*').order('created_at', { ascending: false }).limit(50); if (error) throw fail(error); return data || []; },
    addAnnouncement: async (title, body) => { const { error } = await sb.from('announcements').insert({ title, body }); if (error) throw fail(error); },
    setAnnouncement: async (id, active) => { const { error } = await sb.from('announcements').update({ active }).eq('id', id); if (error) throw fail(error); },
    deleteAnnouncement: async (id) => { const { error } = await sb.from('announcements').delete().eq('id', id); if (error) throw fail(error); },
  };
  cloud.retryLoad = () => { const u = cloud.user; cloud.user = null; return u ? signedIn(u) : Promise.resolve(false); };

  // Your own full profile (others can only see nickname-level fields).
  async function myProfile() {
    const { data, error } = await sb.rpc('my_profile');
    if (error) throw error;
    return data && data.id ? data : null;
  }

  async function ensureProfile(user) {
    const meta = user.user_metadata || {};
    const fallback = String(meta.display_name || meta.full_name || meta.name || (user.email || 'Athlete').split('@')[0]).slice(0, 30) || 'Athlete';
    try {
      let data = await myProfile();
      if (!data) {
        await sb.from('profiles').insert({ id: user.id, display_name: fallback });
        data = await myProfile();
      }
      cloud.profile = data;
    } catch (e) { /* offline: try again later */ }
  }

  cloud.updateProfile = async (fields) => {
    const row = Object.assign({ id: cloud.user.id }, cloud.profile ? {} : { display_name: 'Athlete' }, fields, { updated_at: new Date().toISOString() });
    const { error } = await sb.from('profiles').upsert(row);
    if (error) throw fail(error);
    const data = await myProfile();
    if (!data) throw new Error('Could not save your profile. Please try again.');
    cloud.profile = data;
  };

  // ---------- Sync ----------
  let timer = null, inflight = null, again = false;
  function queueSave(ms) {
    if (!cloud.user || !R.state) return;
    clearTimeout(timer);
    timer = setTimeout(flushNow, ms == null ? 1500 : ms);
  }
  cloud.queueSave = queueSave;

  // One upload at a time; anything saved meanwhile goes up right after.
  function flushNow() {
    clearTimeout(timer); timer = null;
    if (!cloud.user || !R.state) return Promise.resolve();
    if (inflight) { again = true; return inflight; }
    inflight = doFlush().finally(() => {
      inflight = null;
      if (again) { again = false; flushNow(); }
    });
    return inflight;
  }
  async function doFlush() {
    const uid = cloud.user.id;
    const same = () => cloud.user && cloud.user.id === uid && R.state;
    cloud.status = 'saving'; R.onSyncStatus && R.onSyncStatus();
    try {
      // Has the cloud copy changed since we last saw it (another device, or we never loaded it)?
      const head = await sb.from('user_data').select('updated_at').eq('user_id', uid).maybeSingle();
      if (head.error) throw head.error;
      if (!same()) return;
      const serverAt = head.data ? head.data.updated_at : null;
      let mergedIn = false;
      if (serverAt && (cloud.remoteUnknown || serverAt !== cloud.remoteAt)) {
        const remote = await fetchRemote(uid);
        if (!same()) return;
        if (remote && remote.data) {
          const local = forCloud(R.state);
          const merged = cloud.baseline
            ? merge3(cloud.baseline, local, remote.data)
            : ((+local.savedAt || 0) >= (+remote.data.savedAt || 0) ? local : remote.data);
          applyState(merged);
          writeBase(remote.data, remote.updated_at);
          mergedIn = true;
        }
      }
      cloud.remoteUnknown = false;
      R.state.savedAt = Date.now();
      const data = forCloud(R.state);
      const { data: row, error } = await sb.from('user_data')
        .upsert({ user_id: uid, data, updated_at: new Date().toISOString() })
        .select('updated_at').maybeSingle();
      if (error) throw error;
      if (!same()) return;
      writeBase(data, row ? row.updated_at : null);
      R.saveLocal && R.saveLocal();
      cloud.status = 'saved';
      cloud.lastSync = Date.now();
      if (mergedIn && !R.ui.sheet) R.render();
      pushWeekly().catch(() => {});
      dailyBackup(data).catch(() => {});
    } catch (e) {
      cloud.status = /fetch|network/i.test(String(e && e.message)) ? 'offline' : 'error';
    }
    R.onSyncStatus && R.onSyncStatus();
  }
  cloud.flushNow = flushNow;

  // Pick up changes made on another device when this app comes back to the screen.
  async function pullIfChanged() {
    if (!cloud.user || !R.state || inflight || timer) return; // unsent edits here: the next upload merges
    const uid = cloud.user.id;
    try {
      const head = await sb.from('user_data').select('updated_at').eq('user_id', uid).maybeSingle();
      if (head.error || !head.data || head.data.updated_at === cloud.remoteAt) return;
      const remote = await fetchRemote(uid);
      if (!remote || !remote.data || !cloud.user || cloud.user.id !== uid || inflight || timer) return;
      const local = forCloud(R.state);
      const merged = cloud.baseline ? merge3(cloud.baseline, local, remote.data) : remote.data;
      applyState(merged);
      writeBase(remote.data, remote.updated_at);
      cloud.remoteUnknown = false;
      if (js(merged) !== js(remote.data)) queueSave(10);
      if (!R.ui.sheet) R.render();
    } catch (e) { /* offline: try next time */ }
  }
  cloud.pullIfChanged = pullIfChanged;
  window.addEventListener('online', () => { if (cloud.remoteUnknown || cloud.status === 'offline' || cloud.status === 'error') queueSave(200); });
  window.addEventListener('pagehide', () => { if (timer) flushNow(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (timer) flushNow(); } else { pullIfChanged(); cloud.touchSeen(false); }
  });
  window.addEventListener('focus', () => pullIfChanged());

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
    if (!cloud.profile && cloud.user) await ensureProfile(cloud.user);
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
    if (error && error.message === 'timeout') throw new Error('This is taking too long. Please try again in a moment.');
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
  cloud.coach = (payload) => callApi(Object.assign({ action: 'coach', lang: R.lang ? R.lang() : 'en' }, payload));
  cloud.scan = (payload) => callApi(Object.assign({ action: 'scan' }, payload));
  cloud.deleteAccount = async () => {
    await callApi({ action: 'delete_account', confirm: 'DELETE' });
    try { localStorage.removeItem(R.KEY); localStorage.removeItem(baseKey()); } catch (e) {}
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

  // If a Google/Apple sign-in failed, Supabase sends us back with an error in the URL.
  // Show it instead of silently landing on the sign-in page again.
  function readAuthError() {
    const p = new URLSearchParams((location.hash || '').replace(/^#/, '') + '&' + (location.search || '').replace(/^\?/, ''));
    const desc = p.get('error_description') || p.get('error');
    if (!desc) return;
    cloud.authError = 'Sign-in failed: ' + desc.replace(/\+/g, ' ');
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
    setTimeout(() => R.toast && R.toast(cloud.authError, 8000), 300);
  }

  cloud.init = async () => {
    readAuthError();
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
