import { NextRequest, NextResponse } from 'next/server';
import { requireUser, isAdmin } from '@/lib/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type GeneratedQuestion = { prompt: string; options: string[]; correct_index: number; explanation: string };

function validateQuestions(value: unknown): value is GeneratedQuestion[] {
  return Array.isArray(value) && value.length === 10 && value.every((q: any) =>
    q && typeof q.prompt === 'string' && q.prompt.trim().length > 10 &&
    Array.isArray(q.options) && q.options.length === 4 &&
    q.options.every((o: unknown) => typeof o === 'string' && o.trim().length > 0) &&
    new Set(q.options.map((o: string) => o.trim().toLowerCase())).size === 4 &&
    Number.isInteger(q.correct_index) && q.correct_index >= 0 && q.correct_index <= 3 &&
    typeof q.explanation === 'string' && q.explanation.trim().length > 0
  );
}

function extractJson(text: string): unknown {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  return JSON.parse(cleaned);
}

export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if ('error' in auth) return auth.error;
  if (!isAdmin(auth.profile)) return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });

  try {
    const body = await req.json();
    const subject = String(body.subject || '').trim().slice(0, 80);
    const topic = String(body.topic || '').trim().slice(0, 120);
    const difficulty = String(body.difficulty || 'Medium');
    const questionType = String(body.question_type || 'Multiple choice');
    const provider = String(body.provider || 'gemini').toLowerCase();

    if (!subject || !topic) return NextResponse.json({ error: 'Enter a subject and topic.' }, { status: 400 });
    if (!['Easy', 'Medium', 'Hard'].includes(difficulty)) return NextResponse.json({ error: 'Invalid difficulty.' }, { status: 400 });
    if (!['Multiple choice'].includes(questionType)) return NextResponse.json({ error: 'This generator currently supports multiple-choice questions.' }, { status: 400 });
    if (!['gemini', 'openai'].includes(provider)) return NextResponse.json({ error: 'Choose Gemini or OpenAI.' }, { status: 400 });

    const prompt = `Create exactly 10 original ${difficulty.toLowerCase()}-difficulty multiple-choice quiz questions for the subject "${subject}" on the topic "${topic}". Target a school/introductory college learner. Each question must have exactly four distinct plausible options and exactly one unambiguously correct answer. Avoid trick wording, duplicate questions, unsupported claims, and ambiguity. Vary conceptual and application questions. Check the correctness of every answer. Return ONLY a JSON object with this exact shape: {"questions":[{"prompt":"...","options":["...","...","...","..."],"correct_index":0,"explanation":"Brief explanation of why the correct option is correct."}]}. correct_index is zero-based (0=A, 1=B, 2=C, 3=D).`;

    let rawText = '';
    if (provider === 'openai') {
      const key = process.env.OPENAI_API_KEY;
      if (!key) return NextResponse.json({ error: 'OpenAI is not configured. Add OPENAI_API_KEY in your hosting environment.' }, { status: 503 });
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
          messages: [{ role: 'system', content: 'You are a careful educational question writer. Return valid JSON only.' }, { role: 'user', content: prompt }],
          response_format: { type: 'json_object' },
          temperature: 0.4
        }),
        signal: AbortSignal.timeout(60000)
      });
      const data = await response.json();
      if (!response.ok) return NextResponse.json({ error: data.error?.message || 'OpenAI could not generate the quiz. Check the server configuration.' }, { status: 502 });
      rawText = data.choices?.[0]?.message?.content || '';
    } else {
      const key = process.env.GEMINI_API_KEY;
      if (!key) return NextResponse.json({ error: 'Gemini is not configured. Add GEMINI_API_KEY in your hosting environment.' }, { status: 503 });
      // Gemini's newer models use the Interactions API. Keep the key server-side.
      const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
      const questionSchema = {
        type: 'object',
        properties: {
          questions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                prompt: { type: 'string' },
                options: { type: 'array', items: { type: 'string' } },
                correct_index: { type: 'integer' },
                explanation: { type: 'string' }
              },
              required: ['prompt', 'options', 'correct_index', 'explanation']
            }
          }
        },
        required: ['questions']
      };
      const response = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': key
        },
        body: JSON.stringify({
          model,
          input: `${prompt} Return exactly 10 questions. Each options array must contain exactly four strings.`,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: questionSchema
          }
        }),
        signal: AbortSignal.timeout(60000)
      });
      const data = await response.json();
      if (!response.ok) return NextResponse.json({ error: data.error?.message || 'Gemini could not generate the quiz. Check the model name and API key.' }, { status: 502 });
      rawText = data.output_text || data.steps
        ?.filter((step: any) => step.type === 'model_output')
        ?.flatMap((step: any) => step.content || [])
        ?.filter((part: any) => part.type === 'text')
        ?.map((part: any) => part.text || '')
        ?.join('') || '';
    }

    if (!rawText) return NextResponse.json({ error: 'The AI returned an empty response. Please try again.' }, { status: 502 });
    const parsed: any = extractJson(rawText);
    if (!validateQuestions(parsed.questions)) return NextResponse.json({ error: 'The AI response did not contain 10 valid questions. Please generate again.' }, { status: 502 });

    return NextResponse.json({
      ok: true,
      provider,
      questions: parsed.questions.map((q: GeneratedQuestion) => ({
        prompt: q.prompt.trim(),
        options: q.options.map(o => o.trim()),
        correct_index: q.correct_index,
        explanation: q.explanation.trim()
      }))
    });
  } catch (error: any) {
    const message = error?.name === 'TimeoutError' ? 'The AI request timed out. Please try again.' : 'Could not generate the quiz. Please try again.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
