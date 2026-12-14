# Neon Dragon Student Records dashboard

## What was added
- A dedicated `/super-admin` dashboard styled after the supplied Neon Dragon reference.
- Student search, registration-date filters, pagination, CSV export and a student detail modal.
- Database-backed student counts, recent activity, quiz-attempt totals, best scores and monthly attempt chart.
- A protected `/api/super-admin/overview` endpoint. It checks the signed-in user's server-verified role before returning student records.
- A launch link in the existing Super Admin tools.

## Supabase setup
1. Open the Supabase SQL Editor for this project.
2. Run `supabase/student-records-migration.sql`.
3. Confirm that `profiles` and `quiz_attempts` contain the columns listed in that migration.
4. In Vercel, confirm `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPER_ADMIN_EMAIL` are configured. The service-role key must remain server-only.
5. Redeploy, sign in with the verified Super Admin account, and open `/super-admin`.

## Why student records may be empty
- If `profiles` is empty, there are no profile rows to show. The migration backfills profiles for existing Supabase Auth users.
- If attempts have a NULL `user_id`, the attempt can be counted but cannot be matched to a student. New quiz submissions must save the authenticated user's ID to `quiz_attempts.user_id`.
- Old attempts with no user ID cannot be safely assigned to a student automatically. Do not guess ownership.
- If the endpoint reports a schema error, check the exact table/column name in Supabase and confirm the migration ran successfully.

## Access and privacy
Only the server-verified `super_admin` role can call the overview endpoint. The dashboard displays student account information already stored in this project's database; it does not create sample student records.
