import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/server';

export async function GET(req: NextRequest) {
  const auth = await requireUser(req); if ('error' in auth) return auth.error;
  if (auth.profile.role !== 'super_admin') return NextResponse.json({ error: 'Super Admin access required.' }, { status: 403 });
  const { data, error } = await auth.db.from('quizzes').select('id,title,slug,published,duration_minutes,created_at').order('created_at',{ascending:false});
  if (error) return NextResponse.json({ error: error.message, diagnostic: 'QUIZ_LIST_QUERY' }, { status: 500 });
  return NextResponse.json({ quizzes: data || [] }, { headers: { 'Cache-Control': 'no-store' } });
}
