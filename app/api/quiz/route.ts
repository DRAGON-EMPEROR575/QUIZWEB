import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';
const supabase = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

export async function GET() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.json({error:'Database is not configured'}, {status:503});
  const {data: quiz,error} = await supabase().from('quizzes').select('id,title,duration_minutes,questions(id,prompt,options,position)').eq('slug','calculus-demo').eq('published',true).single();
  if(error || !quiz) return NextResponse.json({error:'Quiz not found'}, {status:404});
  const questions = [...(quiz.questions as any[])].sort((a,b)=>a.position-b.position).map(q=>({id:q.id,prompt:q.prompt,options:q.options}));
  return NextResponse.json({title:quiz.title,duration_minutes:quiz.duration_minutes,questions});
}
