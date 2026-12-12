import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/server';

export async function PATCH(req: NextRequest) {
  const auth = await requireUser(req); if ('error' in auth) return auth.error;
  if (auth.profile.role !== 'super_admin') return NextResponse.json({ error: 'Only the Super Admin can edit reports.' }, { status: 403 });
  try {
    const body = await req.json(); const id = String(body.id || '');
    const score = Number(body.score); const total = Number(body.total);
    if (!id || !Number.isInteger(score) || !Number.isInteger(total) || total < 1 || score < 0 || score > total) return NextResponse.json({ error: 'Enter a valid report ID, score and total.' }, { status: 400 });
    const { error } = await auth.db.from('quiz_attempts').update({ score, total }).eq('id', id);
    if (error) return NextResponse.json({ error: 'Could not update report.' }, { status: 500 });
    return NextResponse.json({ ok: true, message: 'Report updated.' });
  } catch { return NextResponse.json({ error: 'Invalid report update.' }, { status: 400 }); }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireUser(req); if ('error' in auth) return auth.error;
  if (auth.profile.role !== 'super_admin') return NextResponse.json({ error: 'Only the Super Admin can delete reports.' }, { status: 403 });
  try {
    const body = await req.json(); const id = String(body.id || '');
    if (!id) return NextResponse.json({ error: 'Report ID is required.' }, { status: 400 });
    const { error } = await auth.db.from('quiz_attempts').delete().eq('id', id);
    if (error) return NextResponse.json({ error: 'Could not delete report.' }, { status: 500 });
    return NextResponse.json({ ok: true, message: 'Report deleted.' });
  } catch { return NextResponse.json({ error: 'Invalid report deletion.' }, { status: 400 }); }
}
