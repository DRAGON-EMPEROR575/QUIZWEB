-- R — DRAGON student records compatibility migration
-- Run once in Supabase SQL Editor. Safe to run more than once.

alter table public.quiz_attempts
  add column if not exists user_id uuid references auth.users(id) on delete cascade,
  add column if not exists created_at timestamptz not null default now();

create index if not exists quiz_attempts_user_created_idx
  on public.quiz_attempts(user_id, created_at desc);

alter table public.profiles
  add column if not exists full_name text not null default '',
  add column if not exists email text not null default '',
  add column if not exists role text not null default 'student',
  add column if not exists created_at timestamptz not null default now();

alter table public.profiles
  drop constraint if exists profiles_role_check;

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('student', 'admin', 'super_admin'));

-- Ensure every existing Auth account has a profile row.
insert into public.profiles(id, full_name, email)
select id, coalesce(raw_user_meta_data->>'full_name', ''), coalesce(email, '')
from auth.users
on conflict (id) do update
set email = excluded.email,
    full_name = case when public.profiles.full_name = '' then excluded.full_name else public.profiles.full_name end;

alter table public.profiles enable row level security;
alter table public.quiz_attempts enable row level security;

-- The app's server routes validate the user's access token and use the
-- server-only service role. Never expose SUPABASE_SERVICE_ROLE_KEY to the browser.
