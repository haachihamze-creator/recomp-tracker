// Supabase Edge Function "notify": sends phone notifications.
// Runs every 15 minutes from a database cron job (it checks a shared secret, so nobody else can trigger it).
//  - "We miss you" follow-up after 72 hours without opening the app (once per absence).
//  - Water reminders (8:00–22:00 local, at the interval chosen in the app) until the day's water goal is reached.
//  - Meal reminders at the times set in the app, and an 8 pm "your streak ends at midnight" warning.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

type Kind = 'nudge' | 'water' | 'meal' | 'streak';
const MSG: Record<string, Record<Kind, [string, string]>> = {
  en: { nudge: ['We miss you 💪', "It's been 3 days. Log one meal today to restart your streak."], water: ['Time for water 💧', 'Have a glass of water to stay on track for today.'], meal: ['Time to log Meal {n} 🍽️', 'Snap or add what you ate. It takes 10 seconds.'], streak: ['Your streak ends at midnight 🔥', 'Log anything today to keep it going.'] },
  so: { nudge: ['Waan ku xiisnay 💪', '3 maalmood ayaa ka soo wareegtay. Maanta hal cunto diiwaan geli si aad dib ugu bilowdo xariggaaga.'], water: ['Waa waqtigii biyaha 💧', 'Cab koob biyo ah si aad maanta ugu socoto qorshahaaga.'], meal: ['Waa waqtigii Cuntada {n} 🍽️', 'Sawir qaado ama ku dar waxaad cuntay. 10 ilbiriqsi ayay qaadanaysaa.'], streak: ['Xariggaagu wuxuu dhammaanayaa saqda dhexe 🔥', 'Maanta wax uun diiwaan geli si uu u sii socdo.'] },
  zh: { nudge: ['我们想你了 💪', '已经3天了。今天记录一餐，重新开始你的连续打卡。'], water: ['该喝水了 💧', '喝一杯水，保持今天的目标进度。'], meal: ['该记录第{n}餐了 🍽️', '拍照或添加你吃的食物，只需10秒。'], streak: ['你的连续打卡将在午夜结束 🔥', '今天记录任何内容即可保持。'] },
  hi: { nudge: ['हमें आपकी याद आई 💪', '3 दिन हो गए। आज एक भोजन दर्ज करें और अपनी स्ट्रीक फिर से शुरू करें।'], water: ['पानी पीने का समय 💧', 'आज के लक्ष्य पर बने रहने के लिए एक गिलास पानी पिएँ।'], meal: ['भोजन {n} दर्ज करने का समय 🍽️', 'जो खाया उसकी फ़ोटो लें या जोड़ें। बस 10 सेकंड लगते हैं।'], streak: ['आपकी स्ट्रीक आधी रात को खत्म होगी 🔥', 'इसे जारी रखने के लिए आज कुछ भी दर्ज करें।'] },
  es: { nudge: ['Te echamos de menos 💪', 'Han pasado 3 días. Registra una comida hoy para reiniciar tu racha.'], water: ['Hora de beber agua 💧', 'Toma un vaso de agua para seguir en camino hoy.'], meal: ['Hora de registrar la comida {n} 🍽️', 'Haz una foto o añade lo que comiste. Son 10 segundos.'], streak: ['Tu racha termina a medianoche 🔥', 'Registra cualquier cosa hoy para mantenerla.'] },
  ar: { nudge: ['اشتقنا إليك 💪', 'مرّت 3 أيام. سجّل وجبة واحدة اليوم لتبدأ سلسلتك من جديد.'], water: ['حان وقت شرب الماء 💧', 'اشرب كوبًا من الماء لتبقى على المسار اليوم.'], meal: ['حان وقت تسجيل الوجبة {n} 🍽️', 'صوّر أو أضف ما أكلته. يستغرق 10 ثوانٍ فقط.'], streak: ['سلسلتك تنتهي عند منتصف الليل 🔥', 'سجّل أي شيء اليوم للحفاظ عليها.'] },
  fr: { nudge: ['Tu nous manques 💪', 'Cela fait 3 jours. Enregistre un repas aujourd’hui pour relancer ta série.'], water: ["C'est l'heure de boire 💧", "Bois un verre d'eau pour rester sur la bonne voie aujourd'hui."], meal: ['C’est l’heure du repas {n} 🍽️', 'Prends une photo ou ajoute ce que tu as mangé. 10 secondes suffisent.'], streak: ['Ta série se termine à minuit 🔥', 'Enregistre n’importe quoi aujourd’hui pour la garder.'] },
};
const APP_URL = 'https://apexlog-recomp-afc303.netlify.app/';

// The person's local date (YYYY-MM-DD), matching what push_due compares against.
const tzCache = new Map<string, number>();
function localToday(d: { user_id: string }) {
  const off = tzCache.get(d.user_id) ?? 0;
  return new Date(Date.now() + off * 60000).toISOString().slice(0, 10);
}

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
  const list = (due ?? []).slice(0, 5000) as { user_id: string; kind: Kind; lang: string; subs: { endpoint: string; p256dh: string; auth: string }[] | null; mark: string | null; n: number | null }[];
  let sent = 0, removed = 0;
  const marked = [...new Set(list.filter((d) => d.mark).map((d) => d.user_id))];
  if (marked.length) {
    const { data: tz } = await admin.from('profiles').select('id, tz_offset').in('id', marked);
    (tz ?? []).forEach((r: any) => tzCache.set(r.id, Number(r.tz_offset) || 0));
  }

  for (let i = 0; i < list.length; i += 25) {
    await Promise.all(list.slice(i, i + 25).map(async (d) => {
      const m = (MSG[d.lang] ?? MSG.en)[d.kind] ?? MSG.en[d.kind];
      if (!m) return false;
      const title = m[0].replace('{n}', String(d.n ?? 1));
      const payload = JSON.stringify({ title, body: m[1], url: APP_URL, tag: d.kind === 'meal' ? 'meal-' + (d.n ?? 1) : d.kind });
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
      if (d.kind === 'nudge') await admin.from('profiles').update({ last_nudged: new Date().toISOString() }).eq('id', d.user_id);
      else if (d.kind === 'water') await admin.from('profiles').update({ last_water_push: new Date().toISOString() }).eq('id', d.user_id);
      else if (d.mark) await admin.rpc('push_mark', { p_user: d.user_id, p_key: d.mark, p_val: localToday(d) });
      return ok;
    }));
  }
  console.log(`notify: due=${list.length} sent=${sent} removed=${removed}`);
  return new Response(JSON.stringify({ due: list.length, sent, removed }), { headers: { 'Content-Type': 'application/json' } });
});
