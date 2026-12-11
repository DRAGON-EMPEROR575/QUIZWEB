import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if ('error' in auth) return auth.error;
  if (auth.profile.role !== 'super_admin') {
    return NextResponse.json({ error: 'Super Admin access required.' }, { status: 403 });
  }

  const requestedOffset = Number(req.nextUrl.searchParams.get('offset') || 0);
  const offset = Number.isFinite(requestedOffset) ? Math.max(0, Math.floor(requestedOffset)) : 0;
  const pageSize = 100;
  const { data: messages, error } = await auth.db
    .from('dragon_messages')
    .select('id,user_id,conversation_id,role,content,sources,created_at')
    .order('created_at', { ascending: false })
    .range(offset, offset + pageSize - 1);

  if (error) {
    console.error('Super Admin Dragon records query failed:', error.code, error.message);
    return NextResponse.json({ error: 'Could not load Dragon records. Check that the L-DRAGO migration has been applied.' }, { status: 503 });
  }

  const userIds = [...new Set((messages || []).map((m: any) => m.user_id))];
  let profilesById: Record<string, any> = {};
  if (userIds.length) {
    const { data: profiles, error: profileError } = await auth.db
      .from('profiles').select('id,full_name,email,role').in('id', userIds);
    if (profileError) {
      console.error('Super Admin Dragon profile lookup failed:', profileError.code, profileError.message);
    } else {
      profilesById = Object.fromEntries((profiles || []).map((p: any) => [p.id, p]));
    }
  }

  const rows = (messages || []).map((m: any) => ({ ...m, profile: profilesById[m.user_id] || null }));
  return NextResponse.json({ messages: rows, nextOffset: offset + rows.length, hasMore: rows.length === pageSize });
}
