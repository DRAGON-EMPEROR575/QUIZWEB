import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/server';
export async function GET(req: NextRequest) {
  const auth = await requireUser(req); if ('error' in auth) return auth.error;
  let query = auth.db.from('quiz_attempts').select('id,user_id,quiz_id,score,total,warning_count,created_at,quizzes(title)').order('created_at', { ascending: false }).limit(500);
  if (auth.profile.role !== 'super_admin') query = query.eq('user_id', auth.user.id);
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: 'Could not load history.' }, { status: 500 });
  const attempts = data || [];
  if (auth.profile.role === 'super_admin' && attempts.length) {
    const ids = [...new Set(attempts.map((a: any) => a.user_id).filter(Boolean))];
    const { data: profiles } = await auth.db.from('profiles').select('id,full_name,email').in('id', ids);
    const byId = new Map((profiles || []).map((p: any) => [p.id, p]));
    return NextResponse.json({ attempts: attempts.map((a: any) => ({ ...a, profiles: byId.get(a.user_id) || null })) });
  }
  return NextResponse.json({ attempts });
}
