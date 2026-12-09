-- R — DRAGON / Supabase setup
-- Run once in Supabase SQL Editor. Authentication is handled by Supabase Auth.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  role text not null default 'student' check (role in ('student','admin','super_admin')),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''), coalesce(new.email,''))
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Backfill profiles for accounts that existed before this trigger was installed.
insert into public.profiles(id, full_name, email)
select id, coalesce(raw_user_meta_data->>'full_name',''), coalesce(email,'') from auth.users
on conflict (id) do update set email = excluded.email;

create table if not exists public.quizzes (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  duration_minutes int not null default 30,
  published boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.questions (
  id text primary key,
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  prompt text not null,
  options jsonb not null,
  correct_index int not null check (correct_index between 0 and 3),
  position int not null,
  created_at timestamptz not null default now()
);
create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id),
  score int not null,
  total int not null,
  warning_count int not null default 0,
  answers jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
-- Safe upgrades for an earlier R — DRAGON database.
alter table public.quiz_attempts add column if not exists user_id uuid references auth.users(id) on delete cascade;
create index if not exists quiz_attempts_user_created_idx on public.quiz_attempts(user_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.quizzes enable row level security;
alter table public.questions enable row level security;
alter table public.quiz_attempts enable row level security;
-- The application uses a server-only service role after validating each user's Supabase Auth token.
-- Never expose SUPABASE_SERVICE_ROLE_KEY in a NEXT_PUBLIC_ variable.

insert into public.quizzes(slug,title,duration_minutes,published)
values('rit-multiple-integrals','Multiple Integrals & Coordinate Systems',30,true)
on conflict(slug) do update set title=excluded.title,duration_minutes=excluded.duration_minutes,published=true;
-- Retire the earlier generic calculus demo so students only see the RIT quiz set.
update public.quizzes set published=false where slug='calculus-demo';

with quiz as (select id from public.quizzes where slug='rit-multiple-integrals')
insert into public.questions(id,quiz_id,prompt,options,correct_index,position)
select v.id,quiz.id,v.prompt,v.options::jsonb,v.answer,v.pos from quiz cross join (values
('rit-q1','∫₀¹ ∫₀² (2x + 3y) dy dx = ?','["6","8","10","12"]',1,1),
('rit-q2','∫₀² ∫₀¹ x²y dx dy = ?','["1/3","2/3","1","4/3"]',1,2),
('rit-q3','∫₀^π ∫₀¹ cos x dy dx = ?','["0","1","2","π"]',0,3),
('rit-q4','∫₀² ∫₁³ (x + y) dx dy = ?','["8","10","12","16"]',2,4),
('rit-q5','The area of a disk of radius 3, using polar coordinates, is:','["3π","6π","9π","18π"]',2,5),
('rit-q6','∫₀^π ∫₀² r dr dθ = ?','["π","2π","4π","8π"]',1,6),
('rit-q7','∫₀² ∫₀ˣ dy dx = ?','["1","2","4","8"]',1,7),
('rit-q8','∫₀¹ ∫₀² ∫₀³ xyz dz dy dx = ?','["3","9/2","6","9"]',1,8),
('rit-q9','∫₀¹ ∫₀ˣ (x + y) dy dx = ?','["1/4","1/2","3/4","1"]',1,9),
('rit-q10','∫₀^2π ∫₀¹ ∫₀¹ r dz dr dθ = ?','["π/2","π","2π","4π/3"]',1,10),
('rit-q11','∫₀^2π ∫₀^π ∫₀² ρ² sin φ dρ dφ dθ = ?','["8π/3","16π/3","32π/3","4π"]',2,11),
('rit-q12','∫₀¹ ∫₀ˣ ∫₀ʸ dz dy dx = ?','["1/2","1/3","1/6","1/24"]',2,12),
('rit-q13','∫₀¹ ∫₀¹ (x² + y²) dx dy = ?','["1/3","2/3","1","2"]',1,13),
('rit-q14','∫₀¹ ∫₀² ∫₀³ (x + y + z) dz dy dx = ?','["12","15","18","21"]',2,14),
('rit-q15','∫₀^(π/2) ∫₀² r dr dθ = ?','["π/2","π","2π","4π"]',1,15),
('rit-q16','∫₀¹ ∫ₓ¹ e^(y²) dy dx = (e − 1)/2','["True","False"]',0,16),
('rit-q17','In polar coordinates, dA = dr dθ.','["True","False"]',1,17),
('rit-q18','In spherical coordinates, φ goes from 0 to 2π to cover a full sphere.','["True","False"]',1,18),
('rit-q19','In an iterated double integral, the outer limits can depend on the inner variable.','["True","False"]',1,19),
('rit-q20','In cylindrical coordinates, dV = r dz dr dθ.','["True","False"]',0,20)
) as v(id,prompt,options,answer,pos)
on conflict(id) do update set quiz_id=excluded.quiz_id,prompt=excluded.prompt,options=excluded.options,correct_index=excluded.correct_index,position=excluded.position;

-- Super Admin is assigned by the server-only SUPER_ADMIN_EMAIL environment variable
-- after the matching Supabase Auth account has verified its email. Do not assign roles
-- from the browser or expose the Supabase service key to client-side code.
