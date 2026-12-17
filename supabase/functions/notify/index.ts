// Supabase Edge Function "notify": sends phone notifications.
// Runs every hour from a database cron job (it checks a shared secret, so nobody else can trigger it).
//  - "We miss you" follow-up after 72 hours without opening the app (once per absence).
//  - Water reminders every 2 hours (9:00–21:00 local time) for people who switched them on and haven't hit their goal.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const MSG: Record<string, { nudge: [string, string]; water: [string, string] }> = {
  en: { nudge: ['We miss you 💪', "It's been 3 days. Log one meal today to restart your streak."], water: ['Time for water 💧', 'Have a glass of water to stay on track for today.'] },
  so: { nudge: ['Waan ku xiisnay 💪', '3 maalmood ayaa ka soo wareegtay. Maanta hal cunto diiwaan geli si aad dib ugu bilowdo xariggaaga.'], water: ['Waa waqtigii biyaha 💧', 'Cab koob biyo ah si aad maanta ugu socoto qorshahaaga.'] },
  zh: { nudge: ['我们想你了 💪', '已经3天了。今天记录一餐，重新开始你的连续打卡。'], water: ['该喝水了 💧', '喝一杯水，保持今天的目标进度。'] },
  hi: { nudge: ['हमें आपकी याद आई 💪', '3 दिन हो गए। आज एक भोजन दर्ज करें और अपनी स्ट्रीक फिर से शुरू करें।'], water: ['पानी पीने का समय 💧', 'आज के लक्ष्य पर बने रहने के लिए एक गिलास पानी पिएँ।'] },
  es: { nudge: ['Te echamos de menos 💪', 'Han pasado 3 días. Registra una comida hoy para reiniciar tu racha.'], water: ['Hora de beber agua 💧', 'Toma un vaso de agua para seguir en camino hoy.'] },
  ar: { nudge: ['اشتقنا إليك 💪', 'مرّت 3 أيام. سجّل وجبة واحدة اليوم لتبدأ سلسلتك من جديد.'], water: ['حان وقت شرب الماء 💧', 'اشرب كوبًا من الماء لتبقى على المسار اليوم.'] },
  fr: { nudge: ['Tu nous manques 💪', 'Cela fait 3 jours. Enregistre un repas aujourd’hui pour relancer ta série.'], water: ["C'est l'heure de boire 💧", "Bois un verre d'eau pour rester sur la bonne voie aujourd'hui."] },
};
const APP_URL = 'https://apexlog-recomp-afc303.netlify.app/';

Deno.serve(async (req) => {
  // Cheap check first, so random callers never touch the database.
  if ((req.headers.get('x-cron-secret') ?? '').length !== 64) return new Response('forbidden', { status: 403 });
  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const raw = Deno.env.get('SUPABASE_SECRET_KEYS');
  let secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (raw) { try { const d = JSON.parse(raw); secret = typeof d === 'string' ? d : (d.default ?? Object.values(d)[0]); } catch { secret = raw; } }
  const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data: cfg, error: cfgErr } = await admin.rpc('server_config');
  if (cfgErr || !cfg) return new Response('config missing', { status: 500 });
  const given = req.headers.get('x-cron-secret') ?? '';
  // Constant-time comparison of the shared secret.
  const a = new TextEncoder().encode(given), b = new TextEncoder().encode(String(cfg.cron_secret || ''));
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  if (!b.length || diff !== 0) return new Response('forbidden', { status: 403 });

  webpush.setVapidDetails(APP_URL, cfg.vapid_public, cfg.vapid_private);

  const { data: due, error } = await admin.rpc('push_due');
  if (error) { console.error('notify: push_due failed', error.message); return new Response('error', { status: 500 }); }
  const list = (due ?? []).slice(0, 5000) as { user_id: string; kind: 'nudge' | 'water'; lang: string; subs: { endpoint: string; p256dh: string; auth: string }[] | null }[];
  let sent = 0, removed = 0;

  for (let i = 0; i < list.length; i += 25) {
    await Promise.all(list.slice(i, i + 25).map(async (d) => {
      const m = (MSG[d.lang] ?? MSG.en)[d.kind];
      const payload = JSON.stringify({ title: m[0], body: m[1], url: APP_URL, tag: d.kind });
      const subs = d.subs ?? [];
      let ok = false;
      for (const s of subs) {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600 });
          ok = true; sent++;
        } catch (e: any) {
          if (e && (e.statusCode === 404 || e.statusCode === 410)) { await admin.from('push_subs').delete().eq('endpoint', s.endpoint); removed++; }
          else console.error('notify: send failed', e && e.statusCode);
        }
      }
      // Mark as handled even if the phone was unreachable, so nobody gets spammed.
      await admin.from('profiles').update(d.kind === 'nudge' ? { last_nudged: new Date().toISOString() } : { last_water_push: new Date().toISOString() }).eq('id', d.user_id);
      return ok;
    }));
  }
  console.log(`notify: due=${list.length} sent=${sent} removed=${removed}`);
  return new Response(JSON.stringify({ due: list.length, sent, removed }), { headers: { 'Content-Type': 'application/json' } });
});
