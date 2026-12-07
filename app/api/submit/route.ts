import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(request: NextRequest) {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.json({error:'Database is not configured'}, {status:503});
  try {
    const body = await request.json();
    const answers = body?.answers;
    if (!answers || typeof answers !== 'object' || Array.isArray(answers)) return NextResponse.json({error:'Invalid submission'}, {status:400});
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY);
    const {data: quiz,error} = await supabase.from('quizzes').select('id,questions(id,correct_index)').eq('slug','calculus-demo').eq('published',true).single();
    if(error || !quiz) return NextResponse.json({error:'Quiz unavailable'}, {status:404});
    const questions = quiz.questions as {id:string;correct_index:number}[];
    let score=0;
    const correct:number[]=[];
    questions.forEach((q,i)=>{ if(Number.isInteger(answers[q.id]) && answers[q.id]===q.correct_index){score++;correct.push(i+1);} });
    const warningCount = Math.max(0,Math.min(100,Number(body.warning_count)||0));
    await supabase.from('quiz_attempts').insert({quiz_id:quiz.id,score,total:questions.length,warning_count:warningCount,answers});
    return NextResponse.json({score,total:questions.length,percentage:Math.round(score/questions.length*100),correct});
  } catch { return NextResponse.json({error:'Unable to grade submission'}, {status:500}); }
}
