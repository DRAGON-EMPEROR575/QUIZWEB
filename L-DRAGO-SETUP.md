# L-DRAGO / DRAGON assistant implementation

This package adds a floating text-and-voice assistant to the existing R — DRAGON Next.js app.

## Included
- `app/DragonAssistant.tsx`: floating assistant UI, entrance animation, chat, speech input/output.
- `app/api/dragon/chat/route.ts`: authenticated server-side chat API, optional web search, per-user history.
- `supabase/l-drago-migration.sql`: private conversation table.
- `app/page.tsx` and `app/globals.css`: integration and styling changes.

## Identity and privacy
- Accounts whose profile role is `super_admin` see the name **L-DRAGO**.
- Other signed-in roles see **DRAGON**.
- Conversation rows are scoped by the authenticated Supabase user ID on every read, insert and delete.
- Other ordinary student/admin accounts cannot read your messages through this assistant API. People with privileged access to the hosting or Supabase project may technically access stored data; publish an accurate privacy notice before inviting students.
- The service-role key is used only in server code; never add it to a `NEXT_PUBLIC_` variable.
- The included assistant does not provide an administrator interface to read other users' conversations.
- The UI labels conversations private to the account. Before production, publish a clear privacy notice explaining server-side storage and any applicable school/platform data policies.

## Setup
1. Extract this ZIP and review the changed files.
2. In Supabase SQL Editor, open `supabase/l-drago-migration.sql`, copy its SQL contents, and run it once. Do not paste the filename itself.
3. In Vercel Environment Variables, add `GROQ_API_KEY` (server-side only). The default model is `openai/gpt-oss-20b`; optionally set `GROQ_MODEL`.
4. Optional: add `TAVILY_API_KEY` for richer web search. Without it, the app tries DuckDuckGo Instant Answer API, which is not a full Google-style search engine and may return few/no results.
5. Keep existing Supabase variables unchanged. Ensure `SUPABASE_SERVICE_ROLE_KEY` is server-only.
6. Deploy using your normal process, then sign in and test the floating assistant.

## Voice support
- Speech output uses the browser's built-in `speechSynthesis`.
- Speech input uses Web Speech API when available. Support varies by browser/device and may require microphone permission. Text chat remains available if voice is unsupported.

## Important limits
- This is a first integration version, not a fully autonomous agent. It answers through Groq and can attach web search results; it does not browse arbitrary pages or perform actions in other apps.
- Search results can be incomplete. The assistant is instructed to cite returned sources and acknowledge when none are available.
- The AI provider may have usage limits, rate limits, or costs depending on your account and plan.
- The assistant is shown on the authenticated dashboard area of this current single-page app. It is not shown on the sign-in/sign-up screen.
- The full Next.js production build must be run in your environment before deployment.


## Super Admin access to Dragon records

The Super Admin dashboard includes a read-only, paginated view of Dragon messages across accounts. It is protected by a server-side role check in `/api/super-admin/dragon-messages`; ordinary students and admins receive HTTP 403. The browser never receives the Supabase service-role key. The view includes account identity, role, conversation ID, message type, message text, and timestamp. This is access to stored chat messages, not hidden access to external accounts or private data outside R — DRAGON.

Apply `supabase/l-drago-migration.sql` before testing conversation storage. If a save fails, the server logs the Supabase error code/message; the API response includes a non-secret error code for diagnosis.

## Super Admin student-record questions

The L-DRAGO chat API can now answer Super Admin requests about student accounts and quiz results. The server verifies the signed-in user's `profiles.role` through `requireUser()` before querying records. For a Super Admin request mentioning students, marks, grades, quiz results, performance, reports, or student data, it loads student profile fields and up to five recent quiz attempts per student into a request-scoped context. Non-Super-Admin accounts do not run this query and retain the rule that they can only discuss their own records. No passwords, auth tokens, or secrets are queried or sent to the model.

This feature uses the existing `profiles` and `quiz_attempts` tables; no additional SQL migration is required. Student records include names, email addresses, roles, registration dates, and recent quiz scores, so use the feature only for legitimate school administration and follow your institution's student-data privacy rules.
