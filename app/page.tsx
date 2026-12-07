'use client';

import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ShieldCheck, Clock3, Layers3, ChevronLeft, ChevronRight, Flag, Maximize2, Sparkles, Trophy, RotateCcw, AlertTriangle } from 'lucide-react';

type Question = { id: string; prompt: string; options: string[] };
type QuizPayload = { title: string; duration_minutes: number; questions: Question[] };
type Result = { score: number; total: number; percentage: number; correct: number[] };

const fallback: QuizPayload = {
  title: 'Calculus · Foundation Trial',
  duration_minutes: 30,
  questions: [
    {id:'q1',prompt:'What is the derivative of f(x) = x³?',options:['3x²','x²','3x','x⁴/4']},
    {id:'q2',prompt:'Evaluate the limit: limₓ→₂ (x² − 4)/(x − 2).',options:['2','4','0','Does not exist']},
    {id:'q3',prompt:'What is the derivative of sin(x)?',options:['−cos(x)','cos(x)','−sin(x)','tan(x)']},
    {id:'q4',prompt:'Evaluate ∫ 2x dx.',options:['2x² + C','x² + C','x + C','2 + C']},
    {id:'q5',prompt:'If f(x) = eˣ, what is f′(x)?',options:['xeˣ⁻¹','eˣ','ln(x)','1/eˣ']},
    {id:'q6',prompt:'What is the slope of y = 5x − 7?',options:['−7','5','7','−5']},
    {id:'q7',prompt:'Differentiate f(x) = ln(x), for x > 0.',options:['x','ln(x)/x','1/x','eˣ']},
    {id:'q8',prompt:'Evaluate limₓ→₀ sin(x)/x.',options:['0','∞','−1','1']},
    {id:'q9',prompt:'What is the derivative of cos(x)?',options:['sin(x)','−sin(x)','−cos(x)','sec²(x)']},
    {id:'q10',prompt:'Find ∫₀² x dx.',options:['4','1','2','8']},
    {id:'q11',prompt:'If f(x) = x² + 3x, find f′(2).',options:['5','7','4','10']},
    {id:'q12',prompt:'Which rule is used to differentiate f(x)g(x)?',options:['Chain rule','Product rule','Quotient rule','Power rule']},
    {id:'q13',prompt:'Differentiate (3x + 1)⁴.',options:['4(3x + 1)³','12(3x + 1)³','3(3x + 1)³','12(3x + 1)⁴']},
    {id:'q14',prompt:'Evaluate ∫ cos(x) dx.',options:['−sin(x) + C','tan(x) + C','sin(x) + C','−cos(x) + C']},
    {id:'q15',prompt:'At a local maximum of a differentiable function, which condition is necessary?',options:['f(x) = 0','f′(x) = 0','f″(x) = 0 always','f′(x) = 1']},
    {id:'q16',prompt:'Differentiate f(x) = 1/x.',options:['1/x²','−1/x²','−x²','ln(x)']},
    {id:'q17',prompt:'Evaluate ∫ 3x² dx.',options:['6x + C','x³ + C','3x³ + C','x² + C']},
    {id:'q18',prompt:'What does the definite integral generally represent geometrically?',options:['Slope at a point','Area with sign between curve and axis','Instantaneous rate','A tangent line']},
    {id:'q19',prompt:'If f′(x) > 0 throughout an interval, f is:',options:['Decreasing','Constant','Increasing','At a maximum']},
    {id:'q20',prompt:'Differentiate f(x) = x² sin(x).',options:['2x cos(x)','x² cos(x)','2x sin(x) + x² cos(x)','2x sin(x) − x² cos(x)']}
  ]
};

export default function Home() {
  const [quiz,setQuiz] = useState<QuizPayload>(fallback);
  const [phase,setPhase] = useState<'home'|'quiz'|'result'>('home');
  const [answers,setAnswers] = useState<Record<string,number>>({});
  const [index,setIndex] = useState(0);
  const [seconds,setSeconds] = useState(30*60);
  const [warnings,setWarnings] = useState(0);
  const [result,setResult] = useState<Result|null>(null);
  const [loading,setLoading] = useState(false);
  const [notice,setNotice] = useState('');
  const [fullscreen,setFullscreen] = useState(false);

  useEffect(() => {
    fetch('/api/quiz').then(r=>r.ok?r.json():null).then(data=>{ if(data?.questions?.length) {setQuiz(data);setSeconds(data.duration_minutes*60);} }).catch(()=>{});
  }, []);

  useEffect(() => {
    if(phase !== 'quiz') return;
    const timer = window.setInterval(()=>setSeconds(s=>{ if(s<=1){window.clearInterval(timer); return 0;} return s-1;}),1000);
    return ()=>window.clearInterval(timer);
  },[phase]);

  useEffect(() => {
    if(phase==='quiz' && seconds===0 && !loading) submitQuiz();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[seconds,phase]);

  useEffect(() => {
    if(phase!=='quiz') return;
    const onVisibility=()=>{ if(document.hidden) setWarnings(w=>w+1); };
    const onBlur=()=>setWarnings(w=>w+1);
    document.addEventListener('visibilitychange',onVisibility);
    window.addEventListener('blur',onBlur);
    return ()=>{document.removeEventListener('visibilitychange',onVisibility);window.removeEventListener('blur',onBlur);};
  },[phase]);

  useEffect(() => {
    if(phase!=='quiz') return;
    const stop=(e:KeyboardEvent)=>{ if((e.ctrlKey||e.metaKey)&&['c','v','x','a','u','s','p'].includes(e.key.toLowerCase())) e.preventDefault(); };
    const context=(e:MouseEvent)=>e.preventDefault();
    document.addEventListener('keydown',stop);
    document.addEventListener('contextmenu',context);
    return ()=>{document.removeEventListener('keydown',stop);document.removeEventListener('contextmenu',context);};
  },[phase]);

  const current=quiz.questions[index];
  const answered=Object.keys(answers).length;
  const timeLabel=useMemo(()=>`${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`,[seconds]);

  async function startQuiz(){
    setAnswers({});setIndex(0);setWarnings(0);setResult(null);setPhase('quiz');
    try { if(document.documentElement.requestFullscreen){await document.documentElement.requestFullscreen();setFullscreen(true);} } catch { setNotice('Fullscreen is unavailable in this browser.'); }
  }

  async function submitQuiz(){
    if(loading || phase!=='quiz') return;
    setLoading(true);
    try {
      const response=await fetch('/api/submit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({answers,warning_count:warnings})});
      if(response.ok){const data=await response.json();setResult(data);}
      else setResult({score:0,total:quiz.questions.length,percentage:0,correct:[]});
    } catch { setNotice('Could not reach the grading server. Check your Supabase setup.'); setLoading(false); return; }
    setLoading(false);setPhase('result');
    if(document.fullscreenElement) await document.exitFullscreen().catch(()=>{});
  }

  if(phase==='quiz' && current) return <main className="exam-shell">
    <header className="exam-top"><Brand compact/><div className="exam-meta"><span><Clock3 size={16}/>{timeLabel}</span><span><ShieldCheck size={16}/>Secure session</span></div></header>
    <div className="exam-layout">
      <section className="question-panel">
        <div className="question-kicker"><span>CALCULUS / FOUNDATION TRIAL</span><span>QUESTION {String(index+1).padStart(2,'0')} OF {quiz.questions.length}</span></div>
        <div className="progress-track"><div style={{width:`${((index+1)/quiz.questions.length)*100}%`}}/></div>
        <div className="question-content">
          <div className="eyebrow">YOUR CHALLENGE</div>
          <h1>{current.prompt}</h1>
          <div className="answer-list">{current.options.map((option,i)=><button key={i} onClick={()=>setAnswers(a=>({...a,[current.id]:i}))} className={`answer-option ${answers[current.id]===i?'selected':''}`}><span className="option-letter">{String.fromCharCode(65+i)}</span><span>{option}</span><span className="option-check">{answers[current.id]===i?'✓':''}</span></button>)}</div>
        </div>
        <div className="question-footer"><button className="text-button" disabled={index===0} onClick={()=>setIndex(i=>i-1)}><ChevronLeft size={17}/> Previous</button><span>{answered} / {quiz.questions.length} answered</span>{index===quiz.questions.length-1?<button className="primary-button" onClick={submitQuiz} disabled={loading}>{loading?'Submitting…':'Submit exam'} <Flag size={16}/></button>:<button className="primary-button" onClick={()=>setIndex(i=>i+1)}>Next question <ChevronRight size={17}/></button>}</div>
      </section>
      <aside className="exam-sidebar"><div className="sidebar-card"><div className="eyebrow">QUESTION MAP</div><div className="question-grid">{quiz.questions.map((q,i)=><button key={q.id} onClick={()=>setIndex(i)} className={`${index===i?'active':''} ${answers[q.id]!==undefined?'done':''}`}>{i+1}</button>)}</div><div className="legend"><span><i className="dot current"/>Current</span><span><i className="dot done-dot"/>Answered</span></div></div><div className="integrity-card"><ShieldCheck size={19}/><div><b>Integrity monitor</b><p>{warnings===0?'No focus changes detected':`${warnings} focus change${warnings===1?'':'s'} detected`}</p></div></div><button className="finish-link" onClick={submitQuiz}>Finish and submit <ArrowRight size={15}/></button></aside>
    </div>
    {notice&&<div className="toast">{notice}</div>}
    <style jsx global>{`.exam-shell,.exam-shell *{user-select:none;-webkit-user-select:none}`}</style>
  </main>;

  if(phase==='result') return <main className="result-shell"><Brand/><div className="result-card"><div className="result-icon"><Trophy size={34}/></div><div className="eyebrow">EXAM COMPLETE</div><h1>Your result is in.</h1><div className="score">{result?.percentage ?? 0}<small>%</small></div><p className="result-sub">{result?.score ?? 0} correct answers out of {result?.total ?? quiz.questions.length}</p><div className="result-stats"><div><b>{result?.score ?? 0}</b><span>Correct</span></div><div><b>{(result?.total ?? quiz.questions.length)-(result?.score ?? 0)}</b><span>Incorrect / skipped</span></div><div><b>{warnings}</b><span>Focus changes</span></div></div><button className="primary-button wide" onClick={()=>{setPhase('home');setNotice('')}}><RotateCcw size={16}/> Return to arena</button></div><p className="footnote">R — DRAGON · KNOWLEDGE IS YOUR ARENA</p></main>;

  return <main className="landing">
    <nav className="navbar"><Brand/><div className="nav-center"><span>THE ARENA</span><span>HOW IT WORKS</span><span>ABOUT R</span></div><a className="nav-cta" href="#demo">Explore demo <ArrowRight size={15}/></a></nav>
    <section className="hero">
      <div className="hero-copy"><div className="pill"><span className="pulse"/> THE NEXT GENERATION OF QUIZZING</div><h1>Knowledge is<br/>your <em>arena.</em></h1><p className="hero-desc">Enter a focused world built for curiosity, challenge and clarity. Prove what you know — one question at a time.</p><div className="hero-actions"><button className="primary-button" onClick={()=>document.getElementById('demo')?.scrollIntoView({behavior:'smooth'})}>Enter the arena <ArrowRight size={17}/></button><span className="micro-note"><ShieldCheck size={15}/> Focus-first experience</span></div><div className="hero-proof"><div className="proof-item"><b>20</b><span>Curated questions</span></div><div className="proof-item"><b>30<span>m</span></b><span>Demo duration</span></div><div className="proof-item"><b>01</b><span>Focused mission</span></div></div></div>
      <div className="hero-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="dragon-emblem"><DragonMark large/></div><div className="floating-tag tag-top"><Sparkles size={14}/> THINK BEYOND</div><div className="floating-tag tag-bottom"><span className="tiny-dot"/> THE DRAGON AWAKENS</div><div className="art-glow"/></div>
    </section>
    <section className="demo-section" id="demo"><div className="section-heading"><div><div className="eyebrow">THE FIRST CHALLENGE</div><h2>Start with the <em>fundamentals.</em></h2></div><p>A 20-question Calculus trial. Built to test understanding, not just memory.</p></div><div className="demo-card"><div className="demo-left"><div className="demo-symbol">∫</div><div className="eyebrow">SUBJECT / MATHEMATICS</div><h3>Calculus</h3><p>Limits, derivatives, integrals and the ideas that connect them.</p><div className="tag-row"><span>FOUNDATION</span><span>20 QUESTIONS</span><span>30 MINUTES</span></div></div><div className="demo-right"><div className="demo-stat"><Layers3/><b>20</b><span>Questions</span></div><div className="demo-stat"><Clock3/><b>30:00</b><span>Time limit</span></div><div className="demo-stat"><ShieldCheck/><b>Focus</b><span>Integrity monitor</span></div><button className="primary-button start-button" onClick={startQuiz}>Start the quiz <ArrowRight size={17}/></button></div></div></section>
    <section className="features"><div className="eyebrow">BUILT FOR FOCUS</div><h2>A smarter way to <em>prove it.</em></h2><div className="feature-grid"><div><ShieldCheck/><b>Focus signals</b><p>Tab and window focus changes are recorded during the attempt.</p></div><div><Clock3/><b>Time discipline</b><p>A clear countdown keeps the challenge moving.</p></div><div><Layers3/><b>One step at a time</b><p>Navigate questions with a clean, distraction-light layout.</p></div></div></section>
    <footer><Brand compact/><span>© 2026 R — DRAGON. BUILT FOR THE CURIOUS.</span><span>KNOWLEDGE IS YOUR ARENA.</span></footer>
    {notice&&<div className="toast"><AlertTriangle size={15}/>{notice}</div>}
  </main>;
}

function Brand({compact=false}:{compact?:boolean}){return <div className={`brand ${compact?'compact':''}`}><DragonMark/><span><b>R</b><small>DRAGON</small></span></div>}
function DragonMark({large=false}:{large?:boolean}){return <img className={large?'dragon-mark large':'dragon-mark'} src="/dragon-emblem.png" alt="Royal dragon wrapped around the letter R" />}
