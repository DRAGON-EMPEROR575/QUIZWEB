# R — DRAGON Super Admin setup

## What changed

- Login screen now has a separate Student Login / Administrator Login switch.
- Student signup always creates a student account.
- A verified account whose email exactly matches the server-only `SUPER_ADMIN_EMAIL` environment variable is promoted to `super_admin` by the server.
- Super Admin can invite additional admins and remove their admin privileges.
- Admins can create and delete quizzes only; they cannot view other students’ records or reports. An Admin may only see their own personal quiz history.
- Super Admin alone can view, edit, and delete all student reports and manage administrator accounts. Admins cannot delete quizzes that already have submitted reports; only the Super Admin can remove those quizzes and their associated reports.
- Admins cannot appoint or remove administrators.
- Student accounts cannot access admin API routes.

## Required deployment configuration

In Vercel → Project → Settings → Environment Variables, set:

- `SUPER_ADMIN_EMAIL`: `rishiraja575@gmail.com` (the verified owner account).
- `SUPABASE_SERVICE_ROLE_KEY`: your Supabase server-only service role key. Keep it private; never prefix it with `NEXT_PUBLIC_`.
- `NEXT_PUBLIC_SUPABASE_URL`: your Supabase project URL.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: your Supabase publishable/anon key.
- `NEXT_PUBLIC_SITE_URL`: the deployed website URL, for example `https://your-site.vercel.app`.

Redeploy after changing environment variables.

## Supabase database

Run `supabase/super-admin-migration.sql` once in the Supabase SQL Editor. It adds the role constraint for `student`, `admin`, and `super_admin`, and removes old broad client profile-write policies.

## First Super Admin login

1. Set `SUPER_ADMIN_EMAIL` to `rishiraja575@gmail.com` in Vercel.
2. Sign up on R — DRAGON using that exact email.
3. Confirm the email, then sign in.
4. The server promotes the verified matching account to `super_admin` on its first authenticated API request.
5. The dashboard should show the Super Admin controls.

Do not manually change roles from the browser. Do not share SMTP passwords, API keys, or the service-role key.

## SMTP note

The admin invitation endpoint uses Supabase Auth's invite email flow. It still depends on the SMTP provider configured in Supabase Auth. Configure and verify SMTP before inviting admins.

## Limitations

The browser focus-change counter is only a deterrent. It cannot detect a second device, another browser, or AI tools used elsewhere. Do not treat it as guaranteed proctoring.
