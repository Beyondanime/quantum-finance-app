-- Quantum Finance Analytics — profiles + referrals
-- Run this in the Supabase SQL editor (or `supabase db push`) AFTER
-- creating the dedicated QFA Supabase project. Do NOT run it against
-- the Prop Flex project.
--
-- NOTE (Data API grants, effective Oct 30, 2026): every NEW table in
-- the public schema needs explicit GRANTs in the same migration or the
-- Data API returns "permission denied". The grants below are included.

-- ---------- profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  referral_code text not null unique,
  referred_by text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- A user reads/updates only their own profile row.
create policy "profiles: own row readable"
  on public.profiles for select
  using (auth.uid() = id);
create policy "profiles: own row insertable"
  on public.profiles for insert
  with check (auth.uid() = id);
create policy "profiles: own row updatable"
  on public.profiles for update
  using (auth.uid() = id);

-- Explicit Data API grants (required for new public tables).
grant select, insert, update on public.profiles to anon;
grant select, insert, update, delete on public.profiles to authenticated;
grant all on public.profiles to service_role;

-- ---------- referrals ----------
create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.profiles (id) on delete cascade,
  referred_email text not null,
  created_at timestamptz not null default now()
);

alter table public.referrals enable row level security;

-- A referrer reads only rows where they are the referrer.
create policy "referrals: referrer readable"
  on public.referrals for select
  using (auth.uid() = referrer_id);
-- A signed-in user may record a referral they caused (insert only;
-- the referrer_id must be someone else's id, enforced by the app
-- resolving the invite code first).
create policy "referrals: authenticated insertable"
  on public.referrals for insert
  with check (auth.uid() is not null);

grant select, insert on public.referrals to anon;
grant select, insert, update, delete on public.referrals to authenticated;
grant all on public.referrals to service_role;

-- ---------- resolve_referral(code) ----------
-- SECURITY DEFINER lookup: turns an invite code into the referrer's
-- user id without exposing the profiles table to anonymous reads.
create or replace function public.resolve_referral(p_code text)
returns uuid
language sql
security definer
stable
as $$
  select id from public.profiles where referral_code = p_code limit 1;
$$;

revoke all on function public.resolve_referral(text) from public;
grant execute on function public.resolve_referral(text) to anon, authenticated;
