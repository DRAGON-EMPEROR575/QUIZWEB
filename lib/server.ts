import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';

export const adminDb = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
export async function requireUser(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token || !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return { error: NextResponse.json({ error: 'Please sign in.' }, { status: 401 }) };
  const db = adminDb();
  const { data: { user }, error } = await db.auth.getUser(token);
  if (error || !user) return { error: NextResponse.json({ error: 'Your session expired. Please sign in again.' }, { status: 401 }) };
  const { data: profile } = await db.from('profiles').select('id,full_name,email,role').eq('id', user.id).single();
  if (!profile) return { error: NextResponse.json({ error: 'Profile not found. Please contact the administrator.' }, { status: 403 }) };
  return { db, user, profile };
}
export function isAdmin(profile: { role: string }) { return profile.role === 'admin'; }
