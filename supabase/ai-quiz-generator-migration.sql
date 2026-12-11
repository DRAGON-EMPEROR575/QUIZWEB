-- R — DRAGON AI Quiz Generator
-- Run this once in Supabase SQL Editor before publishing AI-generated quizzes.
alter table public.questions
  add column if not exists explanation text not null default '';
