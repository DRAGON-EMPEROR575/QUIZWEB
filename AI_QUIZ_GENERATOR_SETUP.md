# R — DRAGON AI Quiz Generator

This update adds an AI question generator to the existing administrator dashboard. It does not publish generated content automatically.

## Included

- Subject and topic inputs
- Exactly 10 medium/easy/hard multiple-choice questions (four options each)
- Gemini or OpenAI provider selection
- Correct answer index and short explanation for each question
- Server-side provider calls; API keys are never sent to the browser
- JSON review/edit step before the existing Create Quiz action
- Generated quizzes default to **draft / unpublished**

## Setup

1. Extract this ZIP and replace the files in your own project copy.
2. In Supabase SQL Editor, run `supabase/ai-quiz-generator-migration.sql` once. It adds the `explanation` field to `public.questions`.
3. In Vercel → Project → Settings → Environment Variables, add at least one provider key:
   - Gemini: `GEMINI_API_KEY`
   - OpenAI: `OPENAI_API_KEY`
4. Optional model overrides:
   - `GEMINI_MODEL` (default `gemini-2.5-flash`)
   - `OPENAI_MODEL` (default `gpt-4o-mini`)
5. Redeploy the project after adding environment variables.

Keep provider keys server-side. Do not prefix them with `NEXT_PUBLIC_`, put them in client code, or paste them into chat or source control. Add a key only in your hosting provider's secret environment-variable settings.

## Use

1. Sign in with an Admin or Super Admin account.
2. Find **AI Quiz Generator** in the administrator dashboard.
3. The form starts with Physics, Laws of Motion, 10 questions, Medium, Multiple choice, and Gemini.
4. Choose the configured provider and click **Generate with AI**.
5. Review and edit the generated JSON in **Questions JSON**. Check every answer and explanation before using it.
6. Set the title and duration if needed. Keep **Publish immediately** unchecked to save a draft; enable it only when ready.
7. Click **Create quiz**.

## JSON format

Each generated question contains:
- `prompt`
- `options` (four strings)
- `correct_index` (zero-based: 0=A, 1=B, 2=C, 3=D)
- `explanation`

The existing quiz player does not expose the answer key or explanations during an attempt. The explanation is stored in the database for future review features.

## Important

AI-generated questions can contain mistakes. A human administrator must verify the wording, options, correct answer, and explanation before publishing. The generator is not guaranteed to produce curriculum-aligned questions without review.
