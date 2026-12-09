import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';

export const adminDb = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
export async function requireUser(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token || !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return { error: NextResponse.json({ error: 'Please sign in.' }, { status: 401 }) };
  const db = adminDb();
  const { data: { user }, error } = await db.auth.getUser(token);
  if (error || !user) return { error: NextResponse.json({ error: 'Your session expired. Please sign in again.' }, { status: 401 }) };
  let { data: profile } = await db.from('profiles').select('id,full_name,email,role').eq('id', user.id).single();
  if (!profile) return { error: NextResponse.json({ error: 'Profile not found. Please contact the administrator.' }, { status: 403 }) };
  // One-time owner bootstrap: only a verified account matching the server-only env var can become Super Admin.
  const ownerEmail = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  if (ownerEmail && user.email_confirmed_at && user.email?.trim().toLowerCase() === ownerEmail && profile.role !== 'super_admin') {
    const { data: promoted, error: promoteError } = await db.from('profiles').update({ role: 'super_admin' }).eq('id', user.id).select('id,full_name,email,role').single();
    if (promoteError || !promoted) return { error: NextResponse.json({ error: 'Could not initialize the Super Admin account.' }, { status: 500 }) };
    profile = promoted;
  }
  return { db, user, profile };
}
export function isAdmin(profile: { role: string }) { return profile.role === 'admin' || profile.role === 'super_admin'; }
