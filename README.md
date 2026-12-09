# R — DRAGON | Ramco Institute of Technology Quiz Arena

A royal-dragon-themed student quiz portal built with **Next.js 15**, **React 19**, **TypeScript**, and **Supabase**. It uses the RIT emblem and a campus photograph, a red-aura dragon identity, individual student accounts, personal quiz history, and a role-protected administrator dashboard.

## Included features

- Student sign-up, sign-in, and sign-out using Supabase Auth
- Individual student profiles and private quiz attempt history
- Published quiz list; new quizzes appear for students after the administrator publishes them
- The supplied 20-question Multiple Integrals & Coordinate Systems quiz
- Timed quizzes, question navigation, fullscreen request, and server-side grading
- Admin-only user list, all-student attempt history, and quiz publishing form
- Server checks the signed-in user and admin role before private API actions
- Basic copy/paste/cut/context-menu deterrents and tab/window focus-change logging
- Vercel deployment configuration

## Stack

- Next.js 15 / React 19 / TypeScript
- Supabase Auth + Postgres
- Vercel

## Setup

### 1. Create Supabase project

Create a project at [Supabase](https://supabase.com/). Open **SQL Editor**, paste the complete contents of [`supabase/schema.sql`](supabase/schema.sql), and run it. This creates profiles, quiz, question, and attempt tables, adds the signup profile trigger, and seeds the 20-question quiz.

If you previously ran an older R — DRAGON schema, this script adds the user ID column and retires the older generic demo quiz. Existing quiz attempts from before user accounts were added will not have a student owner attached.

### 2. Add environment variables

Copy `.env.example` to `.env.local` and fill in the values from **Supabase → Project Settings → API**:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_PRIVATE_SERVICE_ROLE_KEY
```

The anon/publishable key is used by the browser for Supabase Auth. The service-role key is server-only and bypasses RLS, so never put it in a `NEXT_PUBLIC_` variable, commit it, or share it.

### 3. Configure the Super Admin hierarchy

1. Set `SUPER_ADMIN_EMAIL` to the exact email address you will use for your own R — DRAGON account.
2. Set `NEXT_PUBLIC_SITE_URL` to your deployed site URL (for example `https://your-site.vercel.app`).
3. In Supabase → SQL Editor, run [`supabase/super-admin-migration.sql`](supabase/super-admin-migration.sql) once if this database already exists. For a brand-new database, `schema.sql` already includes the role hierarchy.
4. Sign up on the website using the exact `SUPER_ADMIN_EMAIL` address and confirm that email.
5. Sign in. On the first authenticated API request, the server verifies the confirmed email against the server-only environment variable and assigns the `super_admin` role.

Only the Super Admin can invite or remove additional admins. Invited admins can manage quizzes and view student records, but cannot appoint admins or promote accounts. Never assign roles from the browser or expose the service key.

### 4. Local run

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 5. Deploy to Vercel

1. Push the project to GitHub.
2. Import the repository at [Vercel](https://vercel.com/new).
3. Keep the framework preset as **Next.js** and the Node.js version at 20 or newer.
4. Add all required environment variables above in **Project Settings → Environment Variables** for Production and Preview (and Development if you use Vercel locally).
5. Deploy. Redeploy after changing environment variables.

## Creating a quiz as administrator

In the Admin dashboard, enter a title, duration, and a JSON array of questions. Each question must have a prompt, exactly four options, and a zero-based `correct_index`:

```json
[
  {
    "prompt": "What is 2 + 2?",
    "options": ["1", "2", "3", "4"],
    "correct_index": 3
  }
]
```

`correct_index` values: `0` = option A, `1` = B, `2` = C, `3` = D. Choose **Publish immediately** to make the quiz visible to students. The correct answer index is only read by server-side grading and is not included in the student quiz response.

## Security and integrity notes

- Students can see their own saved marks. Admin-only API routes expose the registered user list and all saved attempts.
- Grading is performed on the server. The browser does not receive the correct answer key.
- Copy/paste, cut, selection, and context-menu actions are discouraged during the quiz, and tab/window focus changes are counted.
- These browser restrictions are deterrents, not a secure lockdown. A website cannot reliably detect Gemini or other AI tools used on a separate phone/device, and it cannot prove misconduct from a focus-change count. Do not treat this as remote proctoring or as proof of cheating.
- Before using this for formal high-stakes examinations, add server-issued attempt sessions, server-side timing, rate limiting, review/appeal procedures, and a clear student privacy and data-retention policy.
- Supabase Auth email confirmation can be configured under **Authentication → Providers → Email**.

## College imagery

The college emblem image is referenced from a public image hosted by Dreamz Marketing. The campus entrance photograph is from Wikimedia Commons, credited to Timothy A. Gonsalves and licensed CC BY-SA 4.0. If you have an official high-resolution RIT logo file supplied by the college, replace the external logo URL in `app/page.tsx` with a local file in `public/`.

## Main files

- `app/page.tsx` — login, student dashboard, quiz UI, history, and admin UI
- `app/api/` — authenticated quiz, submission, history, and admin endpoints
- `lib/server.ts` — server-side auth and admin-role checks
- `supabase/schema.sql` — database schema, auth profile trigger, and supplied quiz seed
- `supabase/make-admin.sql` — one-time SQL template to promote your own account
- `public/dragon-emblem.png` — Royal Dragon artwork
- `app/globals.css` — styling and responsive layout

## License

No project license is assigned. Add a license before allowing others to reuse or distribute the source. Keep third-party image attribution and license notices when using the campus photograph.
