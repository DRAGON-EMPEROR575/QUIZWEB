-- L-DRAGO / DRAGON private conversation storage
-- Run this file once in Supabase SQL Editor.
create table if not exists public.dragon_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id text not null default 'main',
  role text not null check (role in ('user','assistant')),
  content text not null,
  sources jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists dragon_messages_user_conversation_created_idx
  on public.dragon_messages(user_id, conversation_id, created_at);
alter table public.dragon_messages enable row level security;
-- All reads/writes are performed server-side after requireUser() validates
-- the Supabase Auth token. The service-role key must remain server-only.

comment on table public.dragon_messages is 'Private per-account Dragon conversations; Super Admin cross-account access is provided only through a server-authorized endpoint.';
