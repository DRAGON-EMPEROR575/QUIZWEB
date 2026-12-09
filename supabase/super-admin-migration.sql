-- R — DRAGON role hierarchy upgrade
-- Run this once in Supabase SQL Editor after deploying the matching application code.
-- The first Super Admin is bootstrapped by the server-only SUPER_ADMIN_EMAIL setting
-- after that email has verified its Supabase Auth account.

alter table public.profiles
  add column if not exists role text not null default 'student';

alter table public.profiles
  drop constraint if exists profiles_role_check;

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('student', 'admin', 'super_admin'));

-- Ensure the profile table is not directly writable by browser users.
-- The application performs privileged role changes only through authenticated
-- server routes using the server-only Supabase service key.
alter table public.profiles enable row level security;

-- Remove any old broad policies that would allow users to change their own role.
drop policy if exists "Users can update own profile" on public.profiles;
drop policy if exists "Users can insert own profile" on public.profiles;
drop policy if exists "Users can update their profile" on public.profiles;

-- Existing service-role server routes bypass RLS. No client-side role write policy
-- is created here. Keep service-role credentials out of NEXT_PUBLIC_* variables.
