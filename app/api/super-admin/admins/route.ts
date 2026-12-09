import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/server';

export async function POST(req: NextRequest) {
  const auth = await requireUser(req); if ('error' in auth) return auth.error;
  if (auth.profile.role !== 'super_admin') return NextResponse.json({ error: 'Only the Super Admin can appoint administrators.' }, { status: 403 });
  try {
    const body = await req.json();
    const email = String(body.email || '').trim().toLowerCase();
    const fullName = String(body.full_name || '').trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
    if (email === auth.user.email?.toLowerCase()) return NextResponse.json({ error: 'Your own account is already the Super Admin.' }, { status: 400 });
    const redirectTo = process.env.NEXT_PUBLIC_SITE_URL;
    const { data, error } = await auth.db.auth.admin.inviteUserByEmail(email, {
      data: { full_name: fullName },
      ...(redirectTo ? { redirectTo } : {})
    });
    if (error || !data.user) return NextResponse.json({ error: error?.message || 'Could not send the administrator invitation.' }, { status: 400 });
    const { error: roleError } = await auth.db.from('profiles').update({ role: 'admin', ...(fullName ? { full_name: fullName } : {}) }).eq('id', data.user.id);
    if (roleError) return NextResponse.json({ error: 'Invitation sent, but the admin role could not be assigned. Contact the Super Admin to repair this account.' }, { status: 500 });
    return NextResponse.json({ ok: true, message: 'Administrator invitation sent.' });
  } catch { return NextResponse.json({ error: 'Invalid invitation request.' }, { status: 400 }); }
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
