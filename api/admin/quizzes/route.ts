import { NextRequest, NextResponse } from 'next/server';
import { requireUser, isAdmin } from '@/lib/server';
export async function POST(req: NextRequest) {
  const auth = await requireUser(req); if ('error' in auth) return auth.error;
  if (!isAdmin(auth.profile)) return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });
  try {
    const body = await req.json(); const title = String(body.title || '').trim(); const duration = Number(body.duration_minutes || 30); const questions = body.questions;
    if (!title || !Array.isArray(questions) || questions.length < 1 || questions.length > 100) return NextResponse.json({ error: 'Enter a title and between 1 and 100 questions.' }, { status: 400 });
    for (const q of questions) if (!q.prompt || !Array.isArray(q.options) || q.options.length !== 4 || !Number.isInteger(q.correct_index) || q.correct_index < 0 || q.correct_index > 3) return NextResponse.json({ error: 'Each question needs a prompt, four options and a correct_index from 0 to 3.' }, { status: 400 });
    const slug = `${title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,36)}-${Date.now().toString(36)}`;
    const { data: quiz, error } = await auth.db.from('quizzes').insert({ slug, title, duration_minutes: Math.max(1, Math.min(240, duration)), published: Boolean(body.published) }).select('id').single();
    if (error || !quiz) return NextResponse.json({ error: 'Could not create quiz.' }, { status: 500 });
    const rows = questions.map((q: any, i: number) => ({ id: `${quiz.id}-${i+1}`, quiz_id: quiz.id, prompt: String(q.prompt), options: q.options.map(String), correct_index: q.correct_index, position: i+1, explanation: typeof q.explanation === 'string' ? q.explanation : '' }));
    const { error: questionError } = await auth.db.from('questions').insert(rows);
    if (questionError) { await auth.db.from('quizzes').delete().eq('id', quiz.id); return NextResponse.json({ error: 'Quiz created but questions could not be saved.' }, { status: 500 }); }
    return NextResponse.json({ ok: true, quiz_id: quiz.id });
  } catch { return NextResponse.json({ error: 'Invalid quiz data.' }, { status: 400 }); }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireUser(req); if ('error' in auth) return auth.error;
  if (!isAdmin(auth.profile)) return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });
  try {
    const body = await req.json(); const quizId = String(body.quiz_id || '');
    if (!quizId) return NextResponse.json({ error: 'Quiz ID is required.' }, { status: 400 });
    const { data: quiz, error: findError } = await auth.db.from('quizzes').select('id').eq('id', quizId).maybeSingle();
    if (findError || !quiz) return NextResponse.json({ error: 'Quiz not found.' }, { status: 404 });
    const { count, error: countError } = await auth.db.from('quiz_attempts').select('id', { count: 'exact', head: true }).eq('quiz_id', quizId);
    if (countError) return NextResponse.json({ error: 'Could not check quiz submissions.' }, { status: 500 });
    if ((count || 0) > 0 && auth.profile.role !== 'super_admin') return NextResponse.json({ error: 'This quiz has student reports. Only the Super Admin can delete it.' }, { status: 409 });
    if (auth.profile.role === 'super_admin') {
      const { error: attemptsError } = await auth.db.from('quiz_attempts').delete().eq('quiz_id', quizId);
      if (attemptsError) return NextResponse.json({ error: 'Could not remove associated reports.' }, { status: 500 });
    }
    const { error } = await auth.db.from('quizzes').delete().eq('id', quizId);
    if (error) return NextResponse.json({ error: 'Could not delete quiz.' }, { status: 500 });
    return NextResponse.json({ ok: true, message: 'Quiz deleted.' });
  } catch { return NextResponse.json({ error: 'Invalid delete request.' }, { status: 400 }); }
}
