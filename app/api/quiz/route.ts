import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/server';
export const dynamic = 'force-dynamic';
export async function GET(req: NextRequest) {
  const auth = await requireUser(req); if ('error' in auth) return auth.error;
  const slug = req.nextUrl.searchParams.get('slug');
  let query = auth.db.from('quizzes').select('id,slug,title,duration_minutes,created_at,questions(id,prompt,options,position)').eq('published', true).order('created_at', { ascending: false });
  if (slug) query = query.eq('slug', slug);
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: 'Could not load quizzes.' }, { status: 500 });
  const quizzes = (data || []).map((q: any) => ({ ...q, questions: [...(q.questions || [])].sort((a: any,b: any)=>a.position-b.position) }));
  return NextResponse.json({ quizzes });
}
