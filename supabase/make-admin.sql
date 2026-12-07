-- Run after creating your own account through the website.
-- Replace the email below with the exact email address you registered with.
update public.profiles
set role = 'admin'
where email = 'YOUR-EMAIL@example.com';

-- Confirm that exactly your account is now an administrator.
select id, full_name, email, role
from public.profiles
where email = 'YOUR-EMAIL@example.com';
