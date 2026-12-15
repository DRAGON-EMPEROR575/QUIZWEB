import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/server';
import { createClient } from '@supabase/supabase-js';

export async function GET(req: NextRequest) {
  const auth = await requireUser(req); if ('error' in auth) return auth.error;
  if (auth.profile.role !== 'super_admin') return NextResponse.json({ error: 'Super Admin access required.' }, { status: 403 });
  const { data, error } = await auth.db.from('profiles').select('id,full_name,email,role,created_at').eq('role','admin').order('created_at',{ascending:false});
  if (error) return NextResponse.json({ error: error.message, diagnostic: 'ADMIN_LIST_QUERY' }, { status: 500 });
  return NextResponse.json({ admins: data || [] }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: NextRequest) {
  const auth = await requireUser(req); if ('error' in auth) return auth.error;
  if (auth.profile.role !== 'super_admin') return NextResponse.json({ error: 'Only the Super Admin can appoint administrators.' }, { status: 403 });
  try {
    const body = await req.json();
    if (body.action === 'send_password_reset') {
      const userId = String(body.user_id || '');
      if (!userId) return NextResponse.json({ error: 'Choose an administrator account.' }, { status: 400 });
      const { data: target, error: targetError } = await auth.db
        .from('profiles').select('id,email,role').eq('id', userId).single();
      if (targetError || !target || target.role !== 'admin' || !target.email) {
        return NextResponse.json({ error: 'That account is not a managed administrator.' }, { status: 404 });
      }
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!url || !anonKey) return NextResponse.json({ error: 'Supabase public environment settings are missing.' }, { status: 500 });
      const mailClient = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
      const redirectTo = `${req.nextUrl.origin}/set-password?mode=reset`;
      const { error: resetError } = await mailClient.auth.resetPasswordForEmail(target.email, { redirectTo });
      if (resetError) {
        console.error('Administrator password reset email failed:', resetError.message);
        return NextResponse.json({ error: `Could not send the reset email: ${resetError.message}` }, { status: 502 });
      }
      return NextResponse.json({ ok: true, message: `Password reset link sent to ${target.email}.` });
    }
    const email = String(body.email || '').trim().toLowerCase();
    const fullName = String(body.full_name || '').trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
    if (email === auth.user.email?.toLowerCase()) return NextResponse.json({ error: 'Your own account is already the Super Admin.' }, { status: 400 });
    // If this email already belongs to a registered student, promote that
    // account directly instead of attempting to send a duplicate invitation.
    const { data: existingProfile, error: existingLookupError } = await auth.db
      .from('profiles').select('id,role').eq('email', email).maybeSingle();
    if (existingLookupError) return NextResponse.json({ error: `Could not check existing account: ${existingLookupError.message}` }, { status: 500 });
    if (existingProfile) {
      if (existingProfile.role === 'super_admin') return NextResponse.json({ error: 'This account already has Super Admin access.' }, { status: 409 });
      const { error: promoteExistingError } = await auth.db.from('profiles')
        .update({ role: 'admin', ...(fullName ? { full_name: fullName } : {}) }).eq('id', existingProfile.id);
      if (promoteExistingError) return NextResponse.json({ error: `Could not promote existing account: ${promoteExistingError.message}` }, { status: 500 });
      return NextResponse.json({ ok: true, message: 'Existing account promoted to administrator. No invitation email was needed.' });
    }

    // New administrators must finish onboarding by setting their own password.
    // Use the current request origin so preview and production deployments redirect correctly.
    const redirectTo = `${req.nextUrl.origin}/set-password`;
    const { data, error } = await auth.db.auth.admin.inviteUserByEmail(email, {
      data: { full_name: fullName },
      redirectTo
    });
    if (error || !data.user) {
      console.error('Admin invitation failed:', error?.message);
      const message = error?.message || 'Supabase did not return an invited user.';
      const smtpHint = /smtp|email|mail|rate limit|provider/i.test(message)
        ? ' Check Supabase Authentication → SMTP Settings and the email provider limits.'
        : ' Check Supabase Auth logs and the configured site URL/redirect allow-list.';
      return NextResponse.json({ error: `Supabase invitation failed: ${message}.${smtpHint}`, diagnostic: 'INVITE_EMAIL_FAILED' }, { status: 502 });
    }
    const { error: roleError } = await auth.db.from('profiles').upsert({
      id: data.user.id, email, role: 'admin', full_name: fullName
    }, { onConflict: 'id' });
    if (roleError) return NextResponse.json({ error: 'Invitation sent, but the admin role could not be assigned. Contact the Super Admin to repair this account.' }, { status: 500 });
    return NextResponse.json({ ok: true, message: 'Administrator invitation sent. The recipient can accept it and set their password using the email link.' });
  } catch (e: any) { return NextResponse.json({ error: e?.message || 'Invalid invitation request.', diagnostic: 'INVITE_REQUEST_ERROR' }, { status: 400 }); }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireUser(req); if ('error' in auth) return auth.error;
  if (auth.profile.role !== 'super_admin') return NextResponse.json({ error: 'Only the Super Admin can remove administrators.' }, { status: 403 });
  try {
    const body = await req.json();
    const userId = String(body.user_id || '');
    if (!userId || userId === auth.user.id) return NextResponse.json({ error: 'Invalid administrator account.' }, { status: 400 });
    const { data: target, error: findError } = await auth.db.from('profiles').select('id,role').eq('id', userId).single();
    if (findError || !target || target.role !== 'admin') return NextResponse.json({ error: 'That account is not a managed administrator.' }, { status: 404 });
    const { error } = await auth.db.from('profiles').update({ role: 'student' }).eq('id', userId);
    if (error) return NextResponse.json({ error: 'Could not remove administrator privileges.' }, { status: 500 });
    return NextResponse.json({ ok: true, message: 'Administrator privileges removed. The account remains a student account.' });
  } catch { return NextResponse.json({ error: 'Invalid administrator removal request.' }, { status: 400 }); }
}
