-- Run this in the Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.quizzes (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  duration_minutes int not null default 30,
  published boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.questions (
  id text primary key,
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  prompt text not null,
  options jsonb not null,
  correct_index int not null check (correct_index between 0 and 3),
  position int not null,
  created_at timestamptz not null default now()
);

create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id),
  score int not null,
  total int not null,
  warning_count int not null default 0,
  answers jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.quizzes enable row level security;
alter table public.questions enable row level security;
alter table public.quiz_attempts enable row level security;
-- No public policies: all reads/grading are performed by the server API using service role.
-- Never expose SUPABASE_SERVICE_ROLE_KEY in NEXT_PUBLIC_* variables.

insert into public.quizzes(slug,title,duration_minutes,published)
values('calculus-demo','Calculus · Foundation Trial',30,true)
on conflict(slug) do update set title=excluded.title,duration_minutes=excluded.duration_minutes,published=excluded.published;

-- Seed questions are the same 20-question demo shown in the app.
with q as (select id from public.quizzes where slug='calculus-demo')
insert into public.questions(id,quiz_id,prompt,options,correct_index,position)
select v.id,q.id,v.prompt,v.options::jsonb,v.answer,v.pos
from q cross join (values
('q1','What is the derivative of f(x) = x³?','["3x²","x²","3x","x⁴/4"]',0,1),
('q2','Evaluate the limit: limₓ→₂ (x² − 4)/(x − 2).','["2","4","0","Does not exist"]',1,2),
('q3','What is the derivative of sin(x)?','["−cos(x)","cos(x)","−sin(x)","tan(x)"]',1,3),
('q4','Evaluate ∫ 2x dx.','["2x² + C","x² + C","x + C","2 + C"]',1,4),
('q5','If f(x) = eˣ, what is f′(x)?','["xeˣ⁻¹","eˣ","ln(x)","1/eˣ"]',1,5),
('q6','What is the slope of y = 5x − 7?','["−7","5","7","−5"]',1,6),
('q7','Differentiate f(x) = ln(x), for x > 0.','["x","ln(x)/x","1/x","eˣ"]',2,7),
('q8','Evaluate limₓ→₀ sin(x)/x.','["0","∞","−1","1"]',3,8),
('q9','What is the derivative of cos(x)?','["sin(x)","−sin(x)","−cos(x)","sec²(x)"]',1,9),
('q10','Find ∫₀² x dx.','["4","1","2","8"]',2,10),
('q11','If f(x) = x² + 3x, find f′(2).','["5","7","4","10"]',1,11),
('q12','Which rule is used to differentiate f(x)g(x)?','["Chain rule","Product rule","Quotient rule","Power rule"]',1,12),
('q13','Differentiate (3x + 1)⁴.','["4(3x + 1)³","12(3x + 1)³","3(3x + 1)³","12(3x + 1)⁴"]',1,13),
('q14','Evaluate ∫ cos(x) dx.','["−sin(x) + C","tan(x) + C","sin(x) + C","−cos(x) + C"]',2,14),
('q15','At a local maximum of a differentiable function, which condition is necessary?','["f(x) = 0","f′(x) = 0","f″(x) = 0 always","f′(x) = 1"]',1,15),
('q16','Differentiate f(x) = 1/x.','["1/x²","−1/x²","−x²","ln(x)"]',1,16),
('q17','Evaluate ∫ 3x² dx.','["6x + C","x³ + C","3x³ + C","x² + C"]',1,17),
('q18','What does the definite integral generally represent geometrically?','["Slope at a point","Area with sign between curve and axis","Instantaneous rate","A tangent line"]',1,18),
('q19','If f′(x) > 0 throughout an interval, f is:','["Decreasing","Constant","Increasing","At a maximum"]',2,19),
('q20','Differentiate f(x) = x² sin(x).','["2x cos(x)","x² cos(x)","2x sin(x) + x² cos(x)","2x sin(x) − x² cos(x)"]',2,20)
) as v(id,prompt,options,answer,pos)
on conflict(id) do update set prompt=excluded.prompt,options=excluded.options,correct_index=excluded.correct_index,position=excluded.position,quiz_id=excluded.quiz_id;

-- IMPORTANT: For production, create authenticated attempts and rate limiting,
-- validate session ownership, and avoid accepting client-supplied warning counts as authoritative.
