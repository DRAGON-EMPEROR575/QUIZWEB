import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/server';
export async function POST(req: NextRequest) {
  const auth = await requireUser(req); if ('error' in auth) return auth.error;
  try {
    const body = await req.json(); const answers = body?.answers; const quizId = body?.quiz_id;
    if (!quizId || !answers || typeof answers !== 'object' || Array.isArray(answers)) return NextResponse.json({ error: 'Invalid submission.' }, { status: 400 });
    const { data: quiz, error } = await auth.db.from('quizzes').select('id,questions(id,correct_index)').eq('id', quizId).eq('published', true).single();
    if (error || !quiz) return NextResponse.json({ error: 'Quiz unavailable.' }, { status: 404 });
    const questions = quiz.questions as { id: string; correct_index: number }[];
    let score = 0; const correct: number[] = [];
    questions.forEach((q, i) => { if (Number.isInteger(answers[q.id]) && answers[q.id] === q.correct_index) { score++; correct.push(i + 1); } });
    const warningCount = Math.max(0, Math.min(100, Number(body.warning_count) || 0));
    const { data: attempt, error: saveError } = await auth.db.from('quiz_attempts').insert({ user_id: auth.user.id, quiz_id: quiz.id, score, total: questions.length, warning_count: warningCount, answers }).select('id,created_at').single();
    if (saveError) return NextResponse.json({ error: 'Could not save your result.' }, { status: 500 });
    return NextResponse.json({ id: attempt.id, created_at: attempt.created_at, score, total: questions.length, percentage: Math.round(score / questions.length * 100), correct });
  } catch { return NextResponse.json({ error: 'Unable to grade submission.' }, { status: 500 }); }
}
