# R — DRAGON Quiz

A Next.js starter for a premium, dark 3D-inspired quiz experience. The demo contains 20 Calculus questions and is designed for deployment on Vercel with Supabase as the database.

## Setup

1. Create a Supabase project.
2. Open **SQL Editor** and run `supabase/schema.sql`.
3. Copy `.env.example` to `.env.local` and add your Supabase project URL, anon key and service-role key.
4. Install dependencies and run locally:

```bash
npm install
npm run dev
```

5. Deploy the repository to Vercel and add the same environment variables in Project Settings.

## Security notes

- The quiz API returns prompts and options, not correct answers.
- The submit API performs grading on the server using the Supabase service-role key.
- The service-role key must remain server-only and must never use a `NEXT_PUBLIC_` prefix.
- Browser anti-cheat controls are deterrents, not guarantees. A website cannot prevent a learner from using a second device, photographing the screen, or consulting an external AI service.
- Focus-change counts are client-reported and can be bypassed. For a higher-stakes exam, add authenticated sessions, server-issued attempt tokens, rate limits, server-side timing, audit logs, and a proctoring policy that is transparent to participants.
- The starter stores answers in `quiz_attempts` for demo analytics. Consider storing only the minimum data needed and adding retention rules.

## Customization

- Edit the demo question bank in `supabase/schema.sql`.
- Update styling in `app/globals.css`.
- Replace the inline dragon mark in `app/page.tsx` with a custom vector illustration when your final brand artwork is ready.

## Included

- Landing page and Calculus demo
- 20 questions, 30-minute timer, question navigator
- Fullscreen request and basic browser-level copy/paste/context-menu deterrents
- Focus-change counter and server-side grading route
- Supabase schema and seed data
