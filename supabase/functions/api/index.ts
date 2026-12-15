// Supabase Edge Function "api" for the Recomp tracker.
// Create it in Supabase → Edge Functions → Deploy a new function → Via Editor, name it: api
// Paste this whole file, then click "Deploy function".
// Needs the secret GEMINI_API_KEY (Edge Functions → Secrets). Optional: GEMINI_MODEL.
//
// Actions (POST JSON body):
//   { action: "coach", goal, messages: [{role:"user"|"coach", text}], context: {...} }
//   { action: "delete_account" }   -> deletes the caller's photos, data and account

import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-retry-count, traceparent, tracestate, baggage',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const DAILY_COACH_LIMIT = 30;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

// New projects expose keys as JSON dictionaries; older ones as single legacy keys.
function envKey(dictName: string, legacyName: string): string {
  const raw = Deno.env.get(dictName);
  if (raw) {
    try {
      const d = JSON.parse(raw);
      if (typeof d === 'string') return d;
      return d.default ?? Object.values(d)[0];
    } catch {
      return raw;
    }
  }
  return Deno.env.get(legacyName) ?? '';
}

const COACHES: Record<string, { name: string; persona: string }> = {
  recomp: {
    name: 'Coach Rio',
    persona: 'a calm, precise body-recomposition specialist. You help people lose fat and build muscle at the same time: high protein (about 1 g per lb), a small calorie deficit (~10%), heavy progressive lifting, patience, and judging progress by waist, strength and photos rather than the scale alone.',
  },
  cut: {
    name: 'Coach Blaze',
    persona: 'an energetic, motivating fat-loss specialist with tough love. You focus on a sustainable calorie deficit, very high protein to keep muscle, lifting heavy, daily steps, hunger management, and consistency. Never recommend crash diets.',
  },
  bulk: {
    name: 'Coach Titan',
    persona: 'a direct, old-school strength and muscle-gain coach. You focus on a small calorie surplus, eating enough every day, heavy compound lifts, progressive overload, sleep, and stretching for recovery.',
  },
  maintain: {
    name: 'Coach Sage',
    persona: 'a warm, balanced healthy-lifestyle coach. You focus on consistency, habits, enjoying food, staying active, and keeping weight steady.',
  },
  performance: {
    name: 'Coach Bolt',
    persona: 'a sharp, competitive athletic-performance coach grounded in sports science. You focus on power, speed, agility, conditioning, fueling training with enough carbs and protein, recovery, sleep and mobility.',
  },
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);

  try {
    const url = Deno.env.get('SUPABASE_URL') ?? '';
    const secret = envKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !secret) return json({ error: 'Server is missing its Supabase settings.' }, 500);
    const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

    // Who is calling? (must be a signed-in user)
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    if (!token) return json({ error: 'Please sign in again.' }, 401);
    const { data: auth, error: authErr } = await admin.auth.getUser(token);
    if (authErr || !auth?.user) return json({ error: 'Please sign in again.' }, 401);
    const user = auth.user;

    let body: any = {};
    try { body = await req.json(); } catch { return json({ error: 'Bad request' }, 400); }

    // ---------------- AI coach ----------------
    if (body.action === 'coach') {
      const geminiKey = Deno.env.get('GEMINI_API_KEY');
      if (!geminiKey) return json({ error: 'The coach is not set up yet (missing GEMINI_API_KEY secret).' }, 500);

      // Daily limit per person
      const day = new Date().toISOString().slice(0, 10);
      const { data: use } = await admin.from('coach_usage').select('messages').eq('user_id', user.id).eq('day', day).maybeSingle();
      const used = use?.messages ?? 0;
      if (used >= DAILY_COACH_LIMIT) return json({ error: `You've reached today's limit of ${DAILY_COACH_LIMIT} coach messages. Try again tomorrow.` }, 429);
      await admin.from('coach_usage').upsert({ user_id: user.id, day, messages: used + 1 });

      const coach = COACHES[String(body.goal)] ?? COACHES.recomp;
      const msgs = (Array.isArray(body.messages) ? body.messages : []).slice(-12)
        .filter((m: any) => m && typeof m.text === 'string' && m.text.trim())
        .map((m: any) => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: String(m.text).slice(0, 1500) }] }));
      if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return json({ error: 'Send a message first.' }, 400);
      const context = JSON.stringify(body.context ?? {}).slice(0, 4000);

      const system = `You are ${coach.name}, ${coach.persona}
You coach inside a nutrition and workout tracking app. Use the person's data below to give specific, practical answers.
Style: friendly, encouraging, concise (under 150 words unless asked for detail), plain words, short lists when useful. Use the person's units.
Safety rules: you are not a doctor. For injuries, pain, eating disorders, pregnancy, medications or medical conditions, give general info only and tell them to see a qualified professional. Never suggest fewer than 1,200 kcal/day for women or 1,500 for men, extreme fasting, or unsafe supplements. Respect the food rules in the data (for example, if noPork is true never suggest pork, bacon, ham or gelatin).
Person's data (JSON): ${context}`;

      // Try the chosen model first; if it is slow, missing or overloaded, fall back to a stable one.
      // Measured with this project's key: 3.6 Flash ~3 s, 3.5 Flash Lite ~1 s (3.8 Flash was too slow on the free tier).
      const models = [...new Set([Deno.env.get('GEMINI_MODEL') || 'gemini-3.6-flash', 'gemini-3.5-flash-lite'])];
      // Keep "thinking" short so answers come back fast (Gemini 3+ uses thinkingLevel, 2.5 uses thinkingBudget).
      const thinking = (m: string) => /^gemini-2\.5/.test(m) ? { thinkingBudget: 0 } : /^gemini-[3-9]/.test(m) ? { thinkingLevel: 'low' } : undefined;
      const payloadFor = (m: string) => JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: msgs,
        generationConfig: { temperature: 0.7, maxOutputTokens: 2048, ...(thinking(m) ? { thinkingConfig: thinking(m) } : {}) },
      });
      let lastError = 'The coach could not answer right now. Please try again.';
      for (const model of models) {
        const started = Date.now();
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 20000);
        try {
          const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey },
            body: payloadFor(model),
            signal: ctrl.signal,
          });
          const data = await res.json().catch(() => null);
          console.log(`coach: model=${model} status=${res.status} ms=${Date.now() - started}`);
          if (res.ok) {
            const reply = (data?.candidates?.[0]?.content?.parts ?? []).filter((p: any) => !p.thought).map((p: any) => p.text ?? '').join('').trim();
            if (reply) return json({ reply, coach: coach.name });
            console.log(`coach: empty reply, finishReason=${data?.candidates?.[0]?.finishReason ?? 'none'}`);
            lastError = "Sorry, I couldn't come up with an answer. Try asking another way.";
            continue;
          }
          const msg = data?.error?.message ?? '';
          console.error(`coach: gemini error model=${model} status=${res.status} ${msg.slice(0, 200)}`);
          if (res.status === 400 && /api key/i.test(msg)) return json({ error: 'The coach server has an invalid Gemini key. Ask the app owner to update GEMINI_API_KEY.' }, 500);
          if (res.status === 403) return json({ error: 'The Gemini key is not allowed to use this API. Ask the app owner to check GEMINI_API_KEY.' }, 500);
          lastError = res.status === 429 ? 'The coach is busy right now. Try again in a minute.' : 'Coach error ' + res.status + (msg ? ': ' + msg : '');
        } catch (e) {
          console.error(`coach: model=${model} failed after ${Date.now() - started}ms: ${e instanceof Error ? e.name : e}`);
          lastError = 'The coach took too long to answer. Please try again.';
        } finally {
          clearTimeout(timer);
        }
      }
      return json({ error: lastError }, 502);
    }

    // ---------------- Delete account ----------------
    if (body.action === 'delete_account') {
      // Remove the person's photos (storage isn't deleted automatically with the account).
      for (const folder of ['progress', 'checkins']) {
        const prefix = `${user.id}/${folder}`;
        for (let i = 0; i < 50; i++) {
          const { data: files } = await admin.storage.from('photos').list(prefix, { limit: 100 });
          if (!files || !files.length) break;
          await admin.storage.from('photos').remove(files.map((f) => `${prefix}/${f.name}`));
        }
      }
      // Deleting the user also deletes all their rows (ON DELETE CASCADE).
      const { error } = await admin.auth.admin.deleteUser(user.id);
      if (error) return json({ error: 'Could not delete the account: ' + error.message }, 500);
      return json({ ok: true });
    }

    return json({ error: 'Unknown action' }, 400);
  } catch (e) {
    return json({ error: 'Server error: ' + (e instanceof Error ? e.message : String(e)) }, 500);
  }
});
