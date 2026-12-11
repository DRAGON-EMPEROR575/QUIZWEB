# R — DRAGON AI Quiz Generator

This update adds an AI question generator to the existing administrator dashboard. It does not publish generated content automatically.

## Included

- Subject and topic inputs
- Exactly 10 medium/easy/hard multiple-choice questions (four options each)
- Groq (recommended), Gemini, or OpenAI provider selection
- Correct answer index and short explanation for each question
- Server-side provider calls; API keys are never sent to the browser
- JSON review/edit step before the existing Create Quiz action
- Generated quizzes default to **draft / unpublished**

## Setup

1. Extract this ZIP and replace the files in your own project copy.
2. If you have not already run it, apply `supabase/ai-quiz-generator-migration.sql` once in Supabase SQL Editor. It adds the `explanation` field to `public.questions`. If it already succeeded, do not run it again.
3. In Vercel → Project → Settings → Environment Variables, add `GROQ_API_KEY` (recommended). You can create a key in the [Groq Console](https://console.groq.com/keys).
4. The Groq model defaults to `openai/gpt-oss-20b`. Optional override: `GROQ_MODEL`. You may also keep the existing Gemini (`GEMINI_API_KEY`, `GEMINI_MODEL`) and OpenAI (`OPENAI_API_KEY`, `OPENAI_MODEL`) provider keys if you want to switch providers in the dashboard.
5. Redeploy the project after adding environment variables.

Groq requests use `POST https://api.groq.com/openai/v1/chat/completions` with strict JSON Schema output. The default model `openai/gpt-oss-20b` supports Groq Structured Outputs. Gemini requests, when selected, use Google’s Interactions API.

Keep provider keys server-side. Do not prefix them with `NEXT_PUBLIC_`, put them in client code, or paste them into chat or source control. Add a key only in your hosting provider's secret environment-variable settings.

## Use

1. Sign in with an Admin or Super Admin account.
2. Find **AI Quiz Generator** in the administrator dashboard.
3. The form starts with Physics, Laws of Motion, 10 questions, Medium, Multiple choice, and Groq.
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
