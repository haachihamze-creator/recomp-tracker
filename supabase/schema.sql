-- =====================================================================
-- Recomp tracker: database setup for Supabase.
-- Run once in Supabase → SQL Editor → New query → paste all → Run.
-- Safe to run again (it skips anything that already exists).
--
-- Privacy model:
--   * Every table has Row Level Security (RLS) on.
--   * People can only read and change their OWN rows.
--   * The ONLY thing other people can see is the weekly leaderboard
--     (nickname + weekly points), and only for people who switched
--     "Show me on the leaderboard" on. It is off by default.
--   * Photos live in a PRIVATE storage bucket; each person can only
--     reach files inside their own folder.
-- =====================================================================

-- ---------- Profiles (nickname + leaderboard opt-in) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Athlete' check (char_length(display_name) between 1 and 30),
  show_on_leaderboard boolean not null default false,
  goal text check (goal is null or char_length(goal) <= 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- All of a person's app data (synced) ----------
create table if not exists public.user_data (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- ---------- Daily backups (the app keeps the last 30) ----------
create table if not exists public.backups (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  data jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists backups_user_created_idx on public.backups (user_id, created_at desc);

-- ---------- Daily check-in photos (streak) ----------
create table if not exists public.checkins (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  photo_path text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);

-- ---------- Weekly scores (leaderboard) ----------
create table if not exists public.weekly_scores (
  user_id uuid not null references public.profiles (id) on delete cascade,
  week_start date not null,
  points int not null default 0 check (points between 0 and 1000),
  days_logged int not null default 0 check (days_logged between 0 and 7),
  checkin_days int not null default 0 check (checkin_days between 0 and 7),
  workouts int not null default 0 check (workouts between 0 and 50),
  daily int[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (user_id, week_start)
);
create index if not exists weekly_scores_week_points_idx on public.weekly_scores (week_start, points desc);

-- ---------- AI coach daily usage (stops abuse of the AI key) ----------
create table if not exists public.coach_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  messages int not null default 0,
  primary key (user_id, day)
);

-- ---------- Data API access: signed-in users only (never anonymous) ----------
revoke all on public.profiles, public.user_data, public.backups, public.checkins, public.weekly_scores, public.coach_usage from anon;
grant select, insert, update, delete on public.profiles      to authenticated;
grant select, insert, update, delete on public.user_data     to authenticated;
grant select, insert, delete         on public.backups       to authenticated;
grant select, insert, update, delete on public.checkins      to authenticated;
grant select, insert, update, delete on public.weekly_scores to authenticated;
-- coach_usage is only touched by the server function: block users completely.
revoke all on public.coach_usage from anon, authenticated;
-- The server function (service role) needs access too on newer projects.
grant select, insert, update, delete on public.profiles, public.user_data, public.backups, public.checkins, public.weekly_scores, public.coach_usage to service_role;

-- ---------- Row Level Security ----------
alter table public.profiles      enable row level security;
alter table public.user_data     enable row level security;
alter table public.backups       enable row level security;
alter table public.checkins      enable row level security;
alter table public.weekly_scores enable row level security;
alter table public.coach_usage   enable row level security;

-- profiles: see your own, plus nicknames of people who opted in to the leaderboard
drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select to authenticated
  using ((select auth.uid()) = id or show_on_leaderboard);
drop policy if exists "profiles insert own" on public.profiles;
create policy "profiles insert own" on public.profiles for insert to authenticated
  with check ((select auth.uid()) = id);
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
drop policy if exists "profiles delete own" on public.profiles;
create policy "profiles delete own" on public.profiles for delete to authenticated
  using ((select auth.uid()) = id);

-- user_data: only your own
drop policy if exists "user_data own" on public.user_data;
create policy "user_data own" on public.user_data for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- backups: only your own
drop policy if exists "backups read own" on public.backups;
create policy "backups read own" on public.backups for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "backups insert own" on public.backups;
create policy "backups insert own" on public.backups for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "backups delete own" on public.backups;
create policy "backups delete own" on public.backups for delete to authenticated
  using ((select auth.uid()) = user_id);

-- checkins: only your own
drop policy if exists "checkins own" on public.checkins;
create policy "checkins own" on public.checkins for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- weekly_scores: change only your own; read your own + people who opted in
drop policy if exists "weekly read" on public.weekly_scores;
create policy "weekly read" on public.weekly_scores for select to authenticated
  using (
    (select auth.uid()) = user_id
    or exists (select 1 from public.profiles p where p.id = weekly_scores.user_id and p.show_on_leaderboard)
  );
drop policy if exists "weekly insert own" on public.weekly_scores;
create policy "weekly insert own" on public.weekly_scores for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "weekly update own" on public.weekly_scores;
create policy "weekly update own" on public.weekly_scores for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "weekly delete own" on public.weekly_scores;
create policy "weekly delete own" on public.weekly_scores for delete to authenticated
  using ((select auth.uid()) = user_id);

-- coach_usage: no user policies (server only)

-- ---------- Private photo bucket ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Each person can only reach files inside their own folder: photos/<their user id>/...
drop policy if exists "photos read own" on storage.objects;
create policy "photos read own" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "photos insert own" on storage.objects;
create policy "photos insert own" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "photos update own" on storage.objects;
create policy "photos update own" on storage.objects for update to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "photos delete own" on storage.objects;
create policy "photos delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------- Added 2026-12-16 (migration coach_atomic_limit_and_score_checks) ----------
-- Coach daily limit: take a slot atomically (no race), give it back if the AI fails.
create or replace function public.coach_take(p_user uuid, p_day date, p_limit int)
returns int language sql security invoker set search_path = '' as $$
  insert into public.coach_usage as cu (user_id, day, messages) values (p_user, p_day, 1)
  on conflict (user_id, day) do update set messages = cu.messages + 1 where cu.messages < p_limit
  returning messages;
$$;
create or replace function public.coach_refund(p_user uuid, p_day date)
returns void language sql security invoker set search_path = '' as $$
  update public.coach_usage set messages = greatest(messages - 1, 0) where user_id = p_user and day = p_day;
$$;
revoke all on function public.coach_take(uuid, date, int) from public, anon, authenticated;
revoke all on function public.coach_refund(uuid, date) from public, anon, authenticated;
grant execute on function public.coach_take(uuid, date, int) to service_role;
grant execute on function public.coach_refund(uuid, date) to service_role;

-- Leaderboard: only the current week, Monday starts, and points that add up.
create or replace function public.weekly_scores_check()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare
  real_checkins int;
begin
  if extract(isodow from new.week_start) <> 1
     or new.week_start < current_date - 7 or new.week_start > current_date + 1 then
    raise exception 'Only the current week can be updated';
  end if;
  select coalesce(array_agg(least(greatest(coalesce(x, 0), 0), 100)), '{}')
    into new.daily from (select unnest(new.daily[1:7]) as x) s;
  select count(*) into real_checkins from public.checkins c
   where c.user_id = new.user_id and c.day >= new.week_start and c.day < new.week_start + 7;
  new.checkin_days := least(greatest(new.checkin_days, 0), real_checkins);
  new.points := (select coalesce(sum(x), 0) from unnest(new.daily) x) + new.checkin_days * 15;
  return new;
end $$;
revoke all on function public.weekly_scores_check() from public, anon, authenticated;
drop trigger if exists weekly_scores_check on public.weekly_scores;
create trigger weekly_scores_check before insert or update on public.weekly_scores
  for each row execute function public.weekly_scores_check();

-- ---------- Added 2026-12-16/17 (migrations admin_scan_push_launch, push_due_and_cron, pentest1_fixes) ----------
-- These were applied directly to the live project. Summary (see the Supabase migration history for full SQL):
--  * schema private: admins (owner user id), config (VAPID keys + cron secret, server-only), is_admin(), safe_num(),
--    profiles_guard / checkins_guard / push_subs_limit / backups_limit triggers.
--  * public.app_foods, public.announcements (read: signed-in; write: owner only), public.push_subs (own rows,
--    known push hosts only, max 5 per person).
--  * profiles: hidden_by_admin, last_seen (always server time), last_nudged, last_water_push, lang, water_push,
--    tz_offset. Other users may only read id, display_name, show_on_leaderboard, goal, hidden_by_admin;
--    your own full row comes from public.my_profile().
--  * RPCs: am_i_admin, admin_stats, admin_players, admin_set_hidden (owner only), server_config + push_due
--    (service role only), coach_take/refund + scan_take/refund (service role only).
--  * weekly_scores_check: current week only, 1-D array, future days and days without logs count 0,
--    check-ins capped to real uploaded check-in photos.
--  * pg_cron job 'recomp-notify' runs the notify Edge Function hourly.
--  * Size limits on user_data/backups; TRUNCATE/TRIGGER/REFERENCES revoked from users.

-- ---------- Added 2026-12-19 (migration push_reminders_v2) ----------
--  * profiles.push_log jsonb (server-only, protected by profiles_guard): dates of once-a-day reminders sent.
--  * private.day_active(jsonb): same "tracked anything" rule as the app's R.activeOn.
--  * push_due() now returns (user_id, kind, lang, subs, mark, n) with kinds nudge / water / meal / streak,
--    driven by the reminder settings synced in user_data (settings.reminders).
--  * push_mark(user, key, value): records a sent reminder (service role only).
--  * pg_cron job 'recomp-notify' now runs every 15 minutes.
