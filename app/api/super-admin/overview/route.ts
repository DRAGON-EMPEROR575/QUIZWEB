import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/server';

export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if ('error' in auth) return auth.error;
  if (auth.profile.role !== 'super_admin') {
    return NextResponse.json({ error: 'Super Admin access required.' }, { status: 403 });
  }

  const [studentResult, attemptResult] = await Promise.all([
    auth.db.from('profiles')
      .select('id,full_name,email,role,created_at')
      .eq('role', 'student')
      .order('created_at', { ascending: false })
      .limit(1000),
    auth.db.from('quiz_attempts')
      .select('id,user_id,quiz_id,score,total,warning_count,created_at,quizzes(title)')
      .order('created_at', { ascending: false })
      .limit(2000),
  ]);

  if (studentResult.error) {
    return NextResponse.json({
      error: 'Could not load student profiles. Check that the public.profiles table exists and includes id, full_name, email, role and created_at.',
      code: studentResult.error.code
    }, { status: 500 });
  }
  if (attemptResult.error) {
    return NextResponse.json({
      error: 'Could not load quiz attempts. Check the public.quiz_attempts table, its user_id column, and its quiz_id relationship to public.quizzes.',
      code: attemptResult.error.code
    }, { status: 500 });
  }

  const students = studentResult.data || [];
  const attempts = attemptResult.data || [];
  const profileIds = [...new Set(attempts.map((a: any) => a.user_id).filter(Boolean))];
  const { data: profiles, error: profileError } = profileIds.length
    ? await auth.db.from('profiles').select('id,full_name,email,role').in('id', profileIds)
    : { data: [], error: null };

  if (profileError) {
    return NextResponse.json({ error: 'Quiz attempts loaded, but student names could not be matched to attempts.' }, { status: 500 });
  }

  const profileMap = new Map((profiles || []).map((p: any) => [p.id, p]));
  const enrichedAttempts = attempts.map((attempt: any) => ({
    ...attempt,
    profiles: profileMap.get(attempt.user_id) || null
  }));

  return NextResponse.json({
    students,
    attempts: enrichedAttempts,
    totals: {
      students: students.length,
      attempts: attempts.length,
      activeStudents: new Set(attempts.filter((a: any) => {
        const created = new Date(a.created_at).getTime();
        return Number.isFinite(created) && created >= Date.now() - 30 * 24 * 60 * 60 * 1000;
      }).map((a: any) => a.user_id).filter(Boolean)).size
    }
  });
}
