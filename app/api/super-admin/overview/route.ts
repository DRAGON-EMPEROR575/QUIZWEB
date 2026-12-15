import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if ('error' in auth) return auth.error;
  if (auth.profile.role !== 'super_admin') {
    return NextResponse.json({ error: 'Super Admin access required.', diagnostic: 'AUTH_ROLE', currentRole: auth.profile.role }, { status: 403 });
  }

  try {
    // Keep these queries separate: the attempts query does not depend on
    // PostgREST discovering a nested quizzes relationship.
    const { data: students, error: studentError } = await auth.db
      .from('profiles')
      .select('id,full_name,email,role,created_at')
      .eq('role', 'student')
      .order('created_at', { ascending: false })
      .limit(1000);

    if (studentError) {
      return NextResponse.json({
        error: 'Student profile query failed.', diagnostic: 'PROFILES_QUERY',
        code: studentError.code, details: studentError.message,
        hint: studentError.hint || null
      }, { status: 500 });
    }

    const { data: attempts, error: attemptError } = await auth.db
      .from('quiz_attempts')
      .select('id,user_id,quiz_id,score,warning_count,created_at')
      .order('created_at', { ascending: false })
      .limit(2000);

    if (attemptError) {
      return NextResponse.json({
        error: 'Quiz attempts query failed.', diagnostic: 'ATTEMPTS_QUERY',
        code: attemptError.code, details: attemptError.message,
        hint: attemptError.hint || null
      }, { status: 500 });
    }

    const profileIds = [...new Set((attempts || []).map((a: any) => a.user_id).filter(Boolean))];
    const quizIds = [...new Set((attempts || []).map((a: any) => a.quiz_id).filter(Boolean))];

    const [profileResult, quizResult, questionResult] = await Promise.all([
      profileIds.length
        ? auth.db.from('profiles').select('id,full_name,email,role').in('id', profileIds)
        : Promise.resolve({ data: [], error: null } as any),
      quizIds.length
        ? auth.db.from('quizzes').select('id,title').in('id', quizIds)
        : Promise.resolve({ data: [], error: null } as any),
      quizIds.length
        ? auth.db.from('questions').select('quiz_id').in('quiz_id', quizIds)
        : Promise.resolve({ data: [], error: null } as any)
    ]);

    if (profileResult.error) {
      return NextResponse.json({
        error: 'Attempts were found, but matching student profiles could not be read.',
        diagnostic: 'ATTEMPT_PROFILE_LOOKUP', code: profileResult.error.code,
        details: profileResult.error.message
      }, { status: 500 });
    }
    if (quizResult.error) {
      return NextResponse.json({
        error: 'Attempts were found, but quiz titles could not be read.',
        diagnostic: 'QUIZ_TITLE_LOOKUP', code: quizResult.error.code,
        details: quizResult.error.message
      }, { status: 500 });
    }

    if (questionResult.error) {
      return NextResponse.json({ error: 'Quiz question counts could not be read.', diagnostic: 'QUESTION_COUNT_LOOKUP', code: questionResult.error.code, details: questionResult.error.message }, { status: 500 });
    }
    const questionCounts = new Map<string, number>();
    for (const q of questionResult.data || []) questionCounts.set(q.quiz_id, (questionCounts.get(q.quiz_id) || 0) + 1);
    const profileMap = new Map((profileResult.data || []).map((p: any) => [p.id, p]));
    const quizMap = new Map((quizResult.data || []).map((q: any) => [q.id, q]));
    const enrichedAttempts = (attempts || []).map((attempt: any) => ({
      ...attempt,
      total: questionCounts.get(attempt.quiz_id) || 0,
      profiles: profileMap.get(attempt.user_id) || null,
      quizzes: quizMap.get(attempt.quiz_id) || null
    }));
    const safeStudents = students || [];
    const safeAttempts = enrichedAttempts;

    return NextResponse.json({
      students: safeStudents,
      attempts: safeAttempts,
      totals: {
        students: safeStudents.length,
        attempts: safeAttempts.length,
        activeStudents: new Set(safeAttempts.filter((a: any) => {
          const created = new Date(a.created_at).getTime();
          return Number.isFinite(created) && created >= Date.now() - 30 * 24 * 60 * 60 * 1000;
        }).map((a: any) => a.user_id).filter(Boolean)).size
      },
      diagnostics: {
        studentsWithoutAttempts: safeStudents.filter((s: any) => !safeAttempts.some((a: any) => a.user_id === s.id)).length,
        attemptsWithoutUserId: safeAttempts.filter((a: any) => !a.user_id).length,
        attemptsWithUnmatchedProfile: safeAttempts.filter((a: any) => a.user_id && !profileMap.has(a.user_id)).length
      }
    }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
  } catch (error: any) {
    return NextResponse.json({
      error: 'Unexpected error while loading student records.',
      diagnostic: 'UNHANDLED_OVERVIEW_ERROR',
      details: typeof error?.message === 'string' ? error.message : 'Unknown server error'
    }, { status: 500 });
  }
}
