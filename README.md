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

### 3. Make your own account the administrator

1. Run the app and create your own account using the sign-up screen.
2. Confirm your email if Supabase email confirmation is enabled.
3. In Supabase **SQL Editor**, run this statement, replacing the email with the exact email used for your account:

```sql
update public.profiles
set role = 'admin'
where email = 'YOUR-EMAIL@example.com';
```

4. Sign out and sign back in. Your account will now show the Admin dashboard.

Do not make the first person who signs up an administrator automatically; that would allow anyone to take over the admin account.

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
4. Add all three environment variables above in **Project Settings → Environment Variables** for Production and Preview (and Development if you use Vercel locally).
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
