// Coaches: one specialist per goal. Built-in daily check-in tips (free) + AI chat.
(function (R) {
  const A = R.actions;

  R.COACHES = {
    recomp: {
      name: 'Coach Rio', emoji: '⚖️', title: 'Recomp specialist',
      intro: "I help you burn fat and build muscle at the same time. We win with high protein, a small deficit, heavy lifting and patience. The scale may barely move — your waist, strength and photos will.",
      daily: [
        'Hit your protein first: build every meal around a palm-size portion of lean protein.',
        'Recomp is slow and steady. Judge progress by your waist measurement and progress photos every 2 weeks, not the daily scale.',
        'Try to beat last week on your main lifts by one rep or a little weight. That is how muscle gets built while dieting.',
        'Keep your deficit small (about 10%). Eating too little will cost you muscle.',
        'Sleep 7–9 hours. Recovery is when your body rebuilds muscle and burns fat.',
        'Your finisher (HIIT or incline walk) burns extra fat without hurting your lifting. Don’t skip it.',
        'Weekends count too. Plan one flexible meal, not a flexible weekend.',
      ],
    },
    cut: {
      name: 'Coach Blaze', emoji: '🔥', title: 'Fat-loss specialist',
      intro: "Let's burn fat and keep every bit of muscle. We'll do it with a steady deficit, sky-high protein, heavy lifting and lots of steps. No crash diets.",
      daily: [
        'Steps are your secret weapon. Hit 10,000+ today: take calls walking, park far, walk after meals.',
        'Protein keeps you full and protects muscle. Get it to target every single day.',
        'Fill half your plate with vegetables. Big volume, few calories.',
        'Keep lifting heavy. Your muscles need a reason to stay while you lose fat.',
        'Thirsty often feels like hungry. Drink a big glass of water before each meal.',
        'Aim to lose about 0.5–1% of your body weight per week. Faster usually means losing muscle.',
        'Plan tomorrow’s food tonight. Unplanned eating is where deficits disappear.',
      ],
    },
    bulk: {
      name: 'Coach Titan', emoji: '🏋️', title: 'Muscle-gain specialist',
      intro: "We're here to build size and strength. That means eating enough every day, lifting heavy on the big moves, stretching, and sleeping like it's your job.",
      daily: [
        'Eat your calories. Missing your target is the #1 reason people don’t grow.',
        'Heavy compound lifts (squat, deadlift, bench, rows, presses) build the most muscle. Chase strength on them.',
        'Struggling to eat enough? Drink calories: a peanut-butter oat shake adds 500+ easily.',
        'Stretch 10 minutes after every session. Mobility keeps you lifting heavy without injury.',
        'Aim to gain about 0.25–0.5% of body weight per week. Faster is mostly fat.',
        'Sleep 8+ hours. Growth happens in recovery, not in the gym.',
        'Add weight when you hit the top of your rep range on every set.',
      ],
    },
    maintain: {
      name: 'Coach Sage', emoji: '🌿', title: 'Healthy-lifestyle coach',
      intro: "My job is to keep you fit, strong and feeling good, without stress. Consistent habits, balanced meals and enjoyable training.",
      daily: [
        'Consistency beats perfection. Logging most days is what keeps you on track.',
        'Eat a fruit or vegetable with every meal today.',
        'Move every day, even on rest days: a 20–30 minute walk counts.',
        'Keep your protein steady to keep your muscle as you age.',
        'Enjoy your food. Balance a treat with an extra walk instead of guilt.',
        'Check your weight trend weekly. If it drifts more than 2–3 lb, adjust a little.',
        'Sleep and stress matter as much as food. Protect your bedtime.',
      ],
    },
    performance: {
      name: 'Coach Bolt', emoji: '⚡', title: 'Athletic performance coach',
      intro: "Let's make you faster, more powerful and harder to tire out. We train power first, lift heavy, sprint, and fuel and recover like an athlete.",
      daily: [
        'Do power work (jumps, throws) at the start of the session while you’re fresh. Quality over quantity.',
        'Fuel your training: eat carbs before and protein + carbs after hard sessions.',
        'Sprint at true max effort, then rest fully. Tired sprints don’t build speed.',
        'Mobility is performance. Do your 15 minutes: hips, ankles and upper back.',
        'Sleep is your best legal performance enhancer. Aim for 8–9 hours.',
        'Hydrate early. Even 2% dehydration drops performance.',
        'Track how you feel. If you’re beat up, swap a session for easy mobility.',
      ],
    },
  };
  R.coachFor = () => R.COACHES[(R.state.profile && R.state.profile.goal) || 'recomp'] || R.COACHES.recomp;

  // ---------- Built-in daily check-in: tips from today's numbers ----------
  R.coachTips = function () {
    const goal = R.state.profile.goal;
    const T = R.state.targets;
    const key = R.todayKey();
    const day = R.peekDay(key) || R.emptyDay();
    const t = R.dayTotals(day);
    const hour = new Date().getHours();
    const tips = [];
    const add = (icon, text, act) => tips.push({ icon, text, act });

    if (!t.items) add('🍽️', hour < 11 ? 'Start strong: log your breakfast and build it around protein.' : "You haven't logged any food today. Log what you've eaten so far, even rough portions.", 'food');
    const pLeft = Math.round(T.protein - t.protein);
    if (t.items && pLeft > 10) add('🥩', `You need ${pLeft} g more protein today. A palm of chicken (≈35 g), a can of tuna (≈22 g) or Greek yogurt (≈23 g) gets you there.`, 'menu');
    if (t.items && pLeft <= 0) add('💪', 'Protein target hit. That protects your muscle. Great work.');

    const calT = R.calTarget(day);
    const over = t.cal - calT;
    if (over > calT * 0.1 && goal !== 'bulk') add('⚠️', `You're ${R.fmt(over)} kcal over today. No stress: keep tomorrow on target and add a 30-minute walk.`);
    if (goal === 'bulk' && hour >= 17 && calT - t.cal > 400) add('🍽️', `You still need about ${R.fmt(calT - t.cal)} kcal to grow today. Try a peanut-butter oat shake.`, 'menu');
    if ((goal === 'cut' || goal === 'recomp') && hour >= 18 && t.items && calT - t.cal > 900) add('🍽️', "You're far under your calories. Eat a proper meal: going too low costs muscle.");

    if (hour >= 14 && day.water < T.water * 0.5) add('💧', `Only ${R.fmt(R.U.vol(day.water))} of ${R.fmt(R.U.vol(T.water))} ${R.U.vu()} water so far. Drink a big glass now.`, 'today');
    const stepGoal = goal === 'cut' ? Math.max(T.steps, 10000) : T.steps;
    if (hour >= 17 && day.steps < stepGoal * 0.6) add('👟', `${R.fmt(day.steps)} steps so far. A 20-minute walk adds about 2,500.`);
    if (day.sleep.h != null && day.sleep.h < 7) add('😴', `Only ${R.fmt(day.sleep.h, 1)} h sleep. Go to bed 30 minutes earlier tonight; recovery drives results.`);

    const p = R.state.program;
    if (p && !day.workouts.length) {
      const ni = R.nextProgramDay();
      if (ni >= 0) add('🏋️', `Next session: ${p.week[ni].name}. Tap to start it with everything filled in.`, 'program');
    }
    if (!R.state.checkins[key]) add('📸', 'Take today’s check-in photo to keep your photo streak going (+15 weekly points).', 'checkin');

    // Weekly weight trend vs goal
    const now = R.weightAvg7(key), before = R.weightAvg7(R.addDays(key, -14));
    if (now && before) {
      const pct = ((now - before) / before) * 100 / 2; // per week
      const fmtPct = Math.abs(pct).toFixed(1) + '%/week';
      if (goal === 'cut' && pct > -0.2) add('📉', `Your weight has been flat (${fmtPct}). Cut about 150 kcal or add 2,000 steps a day.`);
      if (goal === 'cut' && pct < -1.2) add('📉', `You're losing fast (${fmtPct}). Eat about 150 kcal more to protect your muscle.`);
      if (goal === 'bulk' && pct < 0.1) add('📈', `Your weight isn't going up (${fmtPct}). Add about 200 kcal a day.`);
      if (goal === 'bulk' && pct > 0.7) add('📈', `You're gaining fast (${fmtPct}). Pull back about 150 kcal to keep it lean.`);
      if (goal === 'recomp' && Math.abs(pct) <= 0.3) add('✅', 'Your weight is steady, exactly right for a recomp. Keep checking your waist and strength.');
    }

    const c = R.coachFor();
    const doy = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 864e5);
    add('💡', c.daily[doy % c.daily.length]);
    return tips;
  };

  // Today card
  R.coachCardHtml = function () {
    const c = R.coachFor();
    const tips = R.coachTips();
    return `<div class="card coach-card">
      <div class="row" style="gap:12px">
        <div class="coach-av">${c.emoji}</div>
        <div style="min-width:0;flex:1"><b>${c.name}</b><div class="tiny muted">${c.title}</div></div>
        <button class="btn sm primary" data-act="tab" data-tab="coach">Talk</button>
      </div>
      <div class="coach-bubble">${R.esc(tips[0].icon + ' ' + tips[0].text)}</div>
    </div>`;
  };

  // ---------- Coach page ----------
  R.views.coach = function () {
    const c = R.coachFor();
    const tips = R.coachTips();
    const chat = R.state.coachChat;
    const aiReady = (R.cloud && R.cloud.user) || !!R.state.settings.ai.key;
    return `<div class="card">
        <div class="row" style="gap:14px;align-items:flex-start">
          <div class="coach-av lg">${c.emoji}</div>
          <div style="min-width:0"><h2>${c.name}</h2><div class="small muted">${c.title} · your goal: ${R.GOALS[R.state.profile.goal].label}</div>
          <p class="small" style="margin:8px 0 0">${R.esc(c.intro)}</p></div>
        </div>
        <div class="tiny muted" style="margin-top:10px">Changing your goal in Settings switches you to that goal's specialist coach.</div>
      </div>

      <div class="card">
        <div class="card-head"><h3>📋 Today's check-in</h3></div>
        <div class="stack" style="gap:8px">${tips.map((x) => `<div class="tip ${x.act ? 'tap' : ''}" ${x.act ? `data-act="coachGo" data-v="${x.act}"` : ''}><span>${x.icon}</span><span>${R.esc(x.text)}</span></div>`).join('')}</div>
      </div>

      <div class="card">
        <div class="card-head"><h3>💬 Ask ${c.name}</h3>${chat.length ? '<button class="btn sm ghost" data-act="coachClear">Clear</button>' : ''}</div>
        <div class="chat" id="chatBox">
          ${chat.length ? chat.map((m) => `<div class="msg ${m.role}">${R.esc(m.text).replace(/\n/g, '<br>')}</div>`).join('') : `<div class="small muted">Ask anything about your food, training or progress. For example: “What should I eat tonight to hit my protein?” or “My bench is stuck, what do I change?”</div>`}
          ${R.ui.coachBusy ? '<div class="msg coach typing">…</div>' : ''}
        </div>
        ${aiReady ? '' : '<p class="tiny muted" style="margin:8px 0 0">AI chat needs setup: online accounts (Supabase) or a Gemini key in Settings. The daily check-in above works without it.</p>'}
        <div class="row" style="margin-top:10px">
          <input type="text" id="coachIn" placeholder="Message ${R.esc(c.name)}…" maxlength="500" data-enter="coachSend" ${R.ui.coachBusy ? 'disabled' : ''} />
          <button class="btn primary" data-act="coachSend" ${R.ui.coachBusy ? 'disabled' : ''}>Send</button>
        </div>
        <p class="tiny muted" style="margin:8px 0 0">Coaching is general fitness guidance, not medical advice. See a doctor for injuries or health conditions.</p>
      </div>`;
  };

  A.coachGo = (el) => {
    const v = el.dataset.v;
    if (v === 'checkin') { R.setTab('today'); setTimeout(() => { const c = document.getElementById('checkinCard'); if (c) c.scrollIntoView({ block: 'center' }); }, 50); return; }
    R.setTab(v);
  };
  A.coachClear = () => { R.state.coachChat = []; R.save(); R.render(); };

  // Context sent to the coach (no names or emails).
  function coachContext() {
    const S = R.state, p = S.profile, T = S.targets;
    const key = R.todayKey();
    const t = R.dayTotals(R.peekDay(key));
    const last7 = [];
    for (let i = 1; i <= 7; i++) { const d = R.peekDay(R.addDays(key, -i)); if (d) { const x = R.dayTotals(d); if (x.items) last7.push(x); } }
    const avg = (f) => (last7.length ? Math.round(last7.reduce((a, x) => a + x[f], 0) / last7.length) : null);
    const w = R.weightAvg7(key);
    return {
      units: R.metric() ? 'metric (kg, cm, ml)' : 'imperial (lb, ft/in, fl oz)',
      noPork: S.settings.noPork !== false,
      goal: R.GOALS[p.goal].label, sex: p.sex, age: p.age,
      height: R.fmtHeight(p.heightIn), weight: w ? R.fmtW(w) : R.fmtW(p.weightLb),
      bmi: R.bmi(w || p.weightLb, p.heightIn) ? +R.bmi(w || p.weightLb, p.heightIn).toFixed(1) : null,
      targets: { kcal: T.cal, protein_g: T.protein, carbs_g: T.carbs, fat_g: T.fat, steps: T.steps, sleep_h: T.sleep },
      today: { kcal: Math.round(t.cal), protein_g: Math.round(t.protein), carbs_g: Math.round(t.carbs), fat_g: Math.round(t.fat), burned_kcal: t.burned },
      last7days_avg: { kcal: avg('cal'), protein_g: avg('protein'), days_logged: last7.length },
      plan: S.program ? { days_per_week: S.program.days, level: S.program.level, place: S.program.place, days: S.program.week.map((d) => d.name) } : null,
      streaks: Object.assign(R.streaks(), { photo: R.photoStreak() }),
    };
  }

  const coachSystem = (c) => `You are ${c.name}, ${c.title.toLowerCase()} in a nutrition and workout tracking app. ${c.intro}
Be friendly, specific and concise (under 150 words). Use the person's units. You are not a doctor: for injuries, pain, eating disorders, pregnancy or medical conditions, advise seeing a professional. Never suggest under 1,200 kcal (women) / 1,500 kcal (men) or unsafe practices. Respect food rules in the data (noPork true means never suggest pork, bacon, ham or gelatin).`;

  // Last 12 turns for the AI: skip error notes, and start with the person's message (some models require it).
  function forAi(list) {
    const m = list.filter((x) => !(x.role !== 'user' && /^⚠️/.test(x.text || ''))).slice(-12);
    while (m.length && m[0].role !== 'user') m.shift();
    return m;
  }

  async function askDirect(c, messages, context) {
    const ai = R.state.settings.ai;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 45000);
    let res;
    try {
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(ai.model)}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': ai.key },
        signal: ctrl.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: coachSystem(c) + '\nPerson data: ' + JSON.stringify(context) }] },
          contents: forAi(messages).map((m) => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.text }] })),
          generationConfig: Object.assign({ temperature: 0.7, maxOutputTokens: 2048 }, R.geminiThinking(ai.model)),
        }),
      });
    } catch (e) {
      throw new Error(e && e.name === 'AbortError' ? 'The coach took too long to answer. Please try again.' : 'Could not reach the coach. Check your internet connection.');
    } finally {
      clearTimeout(timer);
    }
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      if (res.status === 429) throw new Error('The coach is busy (free-tier limit). Try again in a minute.');
      if (res.status === 404) throw new Error(`Model "${ai.model}" was not found. Change the model in Settings (for example gemini-3.6-flash).`);
      throw new Error('Coach error ' + res.status + (data && data.error ? ': ' + data.error.message : ''));
    }
    const text = ((data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || []).filter((p) => !p.thought).map((p) => p.text || '').join('').trim();
    return text || "Sorry, I couldn't answer that. Try asking another way.";
  }

  A.coachSend = async () => {
    const inp = document.getElementById('coachIn');
    const text = (inp && inp.value || '').trim();
    if (!text || R.ui.coachBusy) return;
    const c = R.coachFor();
    const chat = R.state.coachChat;
    chat.push({ role: 'user', text: text.slice(0, 500), t: Date.now() });
    R.ui.coachBusy = true;
    R.save(); R.render(); scrollChat();
    const account = R.KEY;
    let reply;
    try {
      const context = coachContext();
      if (R.cloud && R.cloud.user) reply = (await R.cloud.coach({ goal: R.state.profile.goal, messages: forAi(chat), context })).reply;
      else if (R.state.settings.ai.key) reply = await askDirect(c, chat, context);
      else reply = "I can chat once AI is set up (online accounts, or a Gemini key in Settings). Meanwhile, here's my top tip for you today: " + R.coachTips()[0].text;
    } catch (e) {
      reply = '⚠️ ' + e.message;
    }
    R.ui.coachBusy = false;
    if (!R.state || R.KEY !== account) return; // signed out (or someone else signed in) meanwhile
    R.state.coachChat.push({ role: 'coach', text: String(reply).slice(0, 3000), t: Date.now() });
    if (R.state.coachChat.length > 60) R.state.coachChat = R.state.coachChat.slice(-60);
    R.save();
    if (R.ui.tab === 'coach') { R.render(); scrollChat(); const i = document.getElementById('coachIn'); if (i && window.innerWidth > 760) i.focus(); }
  };
  function scrollChat() { const b = document.getElementById('chatBox'); if (b) b.scrollTop = b.scrollHeight; }
})(window.R = window.R || {});
