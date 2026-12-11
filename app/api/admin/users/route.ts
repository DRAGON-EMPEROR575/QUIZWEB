import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/server';
export async function GET(req: NextRequest) {
  const auth = await requireUser(req); if ('error' in auth) return auth.error;
  if (auth.profile.role !== 'super_admin') return NextResponse.json({ error: 'Super Admin access required.' }, { status: 403 });
  const { data, error } = await auth.db.from('profiles').select('id,full_name,email,role,created_at').order('created_at', { ascending: false });
  if (error) return NextResponse.json({ error: 'Could not load users.' }, { status: 500 });
  return NextResponse.json({ users: data || [] });
}
