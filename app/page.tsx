'use client';

import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { createClient, Session } from '@supabase/supabase-js';
import DragonAssistant from './DragonAssistant';
import { ArrowRight, ShieldCheck, Clock3, Layers3, ChevronLeft, ChevronRight, Flag, Sparkles, Trophy, LogOut, History, Users, PlusCircle, AlertTriangle, BookOpen, GraduationCap, Eye, EyeOff, Mail, CheckCircle2 } from 'lucide-react';

type Question = { id: string; prompt: string; options: string[] };
type Quiz = { id: string; slug: string; title: string; duration_minutes: number; questions: Question[]; created_at?: string };
type Profile = { id: string; full_name: string; email: string; role: 'admin' | 'super_admin' | 'student' };
type Attempt = { id: string; user_id: string; quiz_id: string; score: number; total: number; warning_count: number; created_at: string; quizzes?: { title: string } | null; profiles?: { full_name: string; email: string } | null };
type DragonRecord = { id: string; user_id: string; conversation_id: string; role: 'user'|'assistant'; content: string; created_at: string; profile?: { full_name?: string|null; email?: string|null; role?: string } | null };
function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your Vercel Environment Variables, then redeploy.');
  return createClient(url, key);
}

export default function Home() {
  const [session,setSession] = useState<Session|null>(null);
  const [profile,setProfile] = useState<Profile|null>(null);
  const [authMode,setAuthMode] = useState<'login'|'signup'|'forgot'>('login'); const [loginAudience,setLoginAudience] = useState<'student'|'admin'>('student');
  const [email,setEmail] = useState(''); const [password,setPassword] = useState(''); const [fullName,setFullName] = useState('');
  const [authBusy,setAuthBusy] = useState(false); const [showPassword,setShowPassword] = useState(false); const [noticeOk,setNoticeOk] = useState(false);
  const [quizzes,setQuizzes] = useState<Quiz[]>([]); const [history,setHistory] = useState<Attempt[]>([]); const [users,setUsers] = useState<Profile[]>([]);
  const [dragonRecords,setDragonRecords] = useState<DragonRecord[]>([]); const [dragonOffset,setDragonOffset] = useState(0); const [dragonHasMore,setDragonHasMore] = useState(false); const [dragonLoading,setDragonLoading] = useState(false); const [dragonNotice,setDragonNotice] = useState('');
  const [activeQuiz,setActiveQuiz] = useState<Quiz|null>(null);
  const [phase,setPhase] = useState<'home'|'quiz'|'result'>('home');
  const [answers,setAnswers] = useState<Record<string,number>>({}); const [index,setIndex] = useState(0); const [seconds,setSeconds] = useState(0); const [warnings,setWarnings] = useState(0); const [result,setResult] = useState<any>(null);
  const [notice,setNotice] = useState(''); const [busy,setBusy] = useState(false);
  const [inviteEmail,setInviteEmail] = useState(''); const [inviteName,setInviteName] = useState(''); const [newTitle,setNewTitle] = useState(''); const [newDuration,setNewDuration] = useState('30'); const [questionsJson,setQuestionsJson] = useState(''); const [publishNow,setPublishNow] = useState(true);
  const [aiSubject,setAiSubject] = useState('Physics'); const [aiTopic,setAiTopic] = useState('Laws of Motion'); const [aiDifficulty,setAiDifficulty] = useState('Medium'); const [aiProvider,setAiProvider] = useState('groq'); const [aiBusy,setAiBusy] = useState(false); const [aiGenerated,setAiGenerated] = useState(false);
  const token = session?.access_token;
  const current = activeQuiz?.questions[index];
  const timeLabel = useMemo(()=>`${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`,[seconds]);
  const dateKey = (date:Date) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  const todayKey = dateKey(new Date());
  const dailyQuiz = quizzes.length ? quizzes[(Math.floor(new Date().setHours(0,0,0,0) / 86400000) % quizzes.length)] : null;
  const completedToday = history.some(a => dateKey(new Date(a.created_at)) === todayKey);
  const practiceDays = [...new Set(history.map(a => dateKey(new Date(a.created_at))))].sort().reverse();
  let practiceStreak = 0;
  if (practiceDays.length) {
    const cursor = new Date(); cursor.setHours(0,0,0,0);
    const newest = new Date(`${practiceDays[0]}T00:00:00`);
    const gap = Math.round((cursor.getTime()-newest.getTime())/86400000);
    if (gap <= 1) {
      const expected = new Date(cursor);
      if (gap === 1) expected.setDate(expected.getDate()-1);
      for (const day of practiceDays) {
        if (day === dateKey(expected)) { practiceStreak++; expected.setDate(expected.getDate()-1); }
        else break;
      }
    }
  }
  const dragonXp = history.reduce((sum,a)=>sum + Math.max(0,a.score)*10 + 20,0);
  const dragonRanks = [{name:"Hatchling",min:0,next:250},{name:"Wyrm",min:250,next:750},{name:"Drake",min:750,next:1500},{name:"Dragon",min:1500,next:3000},{name:"Elder Dragon",min:3000,next:3000}];
  const dragonRank = [...dragonRanks].reverse().find(r=>dragonXp>=r.min) || dragonRanks[0];
  const rankProgress = dragonRank.next===dragonRank.min ? 100 : Math.min(100,Math.round((dragonXp-dragonRank.min)/(dragonRank.next-dragonRank.min)*100));


  async function api(path:string, init:RequestInit={}) { const res = await fetch(path,{...init,headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`,...(init.headers||{})}}); const data=await res.json().catch(()=>({})); if(!res.ok) throw new Error(data.error||'Request failed'); return data; }
  async function refreshDashboard(s:Session) {
    const headers={Authorization:`Bearer ${s.access_token}`};
    const me=await fetch('/api/me',{headers}).then(r=>r.json()); if(!me.profile) throw new Error(me.error||'Could not load your profile.'); setProfile(me.profile);
    const [quizData,historyData]=await Promise.all([fetch('/api/quiz',{headers}).then(r=>r.json()),fetch('/api/history',{headers}).then(r=>r.json())]);
    if(quizData.error) throw new Error(quizData.error); if(historyData.error) throw new Error(historyData.error);
    setQuizzes(quizData.quizzes||[]); setHistory(historyData.attempts||[]);
    if(me.profile.role==='admin'||me.profile.role==='super_admin'){const ud=await fetch('/api/admin/users',{headers}).then(r=>r.json());setUsers(ud.users||[]);}
    if(me.profile.role==='super_admin'){
      const dr=await fetch('/api/super-admin/dragon-messages?offset=0',{headers}).then(r=>r.json());
      if(!dr.error){setDragonRecords(dr.messages||[]);setDragonOffset(dr.nextOffset||0);setDragonHasMore(!!dr.hasMore);setDragonNotice('');}
      else setDragonNotice(dr.error);
    } else { setDragonRecords([]); setDragonOffset(0); setDragonHasMore(false); }
  }
  useEffect(()=>{
    let subscription: { unsubscribe: () => void } | undefined;
    try {
      const client = getSupabase();
      client.auth.getSession().then(({data})=>{setSession(data.session)}).catch((e:any)=>setNotice(e.message || 'Unable to connect to Supabase.'));
      const result = client.auth.onAuthStateChange((_event,next)=>{setSession(next); if(!next){setProfile(null);setHistory([]);setQuizzes([]);setUsers([]);setDragonRecords([]);setDragonOffset(0);setDragonHasMore(false);}});
      subscription = result.data.subscription;
    } catch (e: any) { setNotice(e.message || 'Supabase is not configured.'); }
    return ()=>subscription?.unsubscribe();
  },[]);
  useEffect(()=>{if(!session)return; refreshDashboard(session).catch((e:any)=>setNotice(e.message));},[session?.access_token]);
  useEffect(()=>{if(phase!=='quiz')return;const timer=window.setInterval(()=>setSeconds(s=>Math.max(0,s-1)),1000);return()=>window.clearInterval(timer)},[phase]);
  useEffect(()=>{if(phase==='quiz'&&seconds===0&&!busy)submitQuiz()},[seconds,phase]);
  useEffect(()=>{if(phase!=='quiz')return;const vis=()=>{if(document.hidden)setWarnings(w=>w+1)};const blur=()=>setWarnings(w=>w+1);document.addEventListener('visibilitychange',vis);window.addEventListener('blur',blur);const stop=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&['c','v','x','a','u','s','p'].includes(e.key.toLowerCase()))e.preventDefault()};const context=(e:MouseEvent)=>e.preventDefault();document.addEventListener('keydown',stop);document.addEventListener('contextmenu',context);return()=>{document.removeEventListener('visibilitychange',vis);window.removeEventListener('blur',blur);document.removeEventListener('keydown',stop);document.removeEventListener('contextmenu',context)}},[phase]);

  function say(msg:string, ok=false){setNotice(msg);setNoticeOk(ok);}
  function switchAuth(mode:'login'|'signup'|'forgot'){setAuthMode(mode);setNotice('');setNoticeOk(false);setShowPassword(false);}
  async function sendResetLink(e:FormEvent){
    e.preventDefault();setAuthBusy(true);setNotice('');
    try{
      const base=(process.env.NEXT_PUBLIC_SITE_URL||'').replace(/\/$/,'')||window.location.origin;
      const {error}=await getSupabase().auth.resetPasswordForEmail(email.trim(),{redirectTo:`${base}/set-password?mode=reset`});
      if(error)throw error;
      say('If an account exists for that email, a password reset link is on its way. Check your inbox (and spam folder).',true);
    }catch(err:any){say(err?.message||'Could not send the reset link. Please try again.')}
    finally{setAuthBusy(false)}
  }
  async function authenticate(e:FormEvent){e.preventDefault();setAuthBusy(true);setNotice('');setNoticeOk(false);try{if(authMode==='signup'){const {data,error}=await getSupabase().auth.signUp({email,password,options:{data:{full_name:fullName}}});if(error)throw error;if(!data.session){say('Account created. Check your email to confirm the account, then sign in.',true);setAuthMode('login')}else{setSession(data.session);await refreshDashboard(data.session)}}else{const {data,error}=await getSupabase().auth.signInWithPassword({email,password});if(error)throw error;setSession(data.session);await refreshDashboard(data.session)}}catch(e:any){say(e.message||'Sign-in failed.')}finally{setAuthBusy(false)}}
  async function logout(){await getSupabase().auth.signOut();setSession(null);setProfile(null);setPhase('home');setActiveQuiz(null);say('You have signed out.',true);}
  async function startQuiz(q:Quiz){setBusy(true);setNotice('');try{const data=await api(`/api/quiz?slug=${encodeURIComponent(q.slug)}`);const fresh=data.quizzes?.[0];if(!fresh)throw new Error('This quiz is no longer available.');setActiveQuiz(fresh);setAnswers({});setIndex(0);setWarnings(0);setResult(null);setSeconds(fresh.duration_minutes*60);setPhase('quiz');try{await document.documentElement.requestFullscreen()}catch{}}catch(e:any){setNotice(e.message)}finally{setBusy(false)}}
  async function submitQuiz(){if(busy||phase!=='quiz'||!activeQuiz)return;setBusy(true);try{const data=await api('/api/submit',{method:'POST',body:JSON.stringify({quiz_id:activeQuiz.id,answers,warning_count:warnings})});setResult(data);setPhase('result');if(document.fullscreenElement)await document.exitFullscreen().catch(()=>{});await refreshDashboard(session!)}catch(e:any){setNotice(e.message);setBusy(false);return}setBusy(false)}
  async function inviteAdmin(e: FormEvent) {
    e.preventDefault();
    setNotice('');
    try {
      const data = await api('/api/super-admin/admins', {
        method: 'POST',
        body: JSON.stringify({ email: inviteEmail, full_name: inviteName }),
      });
      setNotice(data.message || 'Invitation sent.');
      setInviteEmail('');
      setInviteName('');
      await refreshDashboard(session!);
    } catch (error: any) {
      setNotice(error.message);
    }
  }

  async function removeAdmin(userId: string) {
    if (!window.confirm('Remove this administrator’s privileges? Their account will become a student account.')) return;
    try {
      const data = await api('/api/super-admin/admins', {
        method: 'DELETE',
        body: JSON.stringify({ user_id: userId }),
      });
      setNotice(data.message || 'Admin removed.');
      await refreshDashboard(session!);
    } catch (error: any) {
      setNotice(error.message);
    }
  }
  async function deleteQuiz(quizId:string){if(!window.confirm('Delete this quiz? Admins cannot delete quizzes with submitted reports.'))return;try{const data=await api('/api/admin/quizzes',{method:'DELETE',body:JSON.stringify({quiz_id:quizId})});setNotice(data.message||'Quiz deleted.');await refreshDashboard(session!)}catch(e:any){setNotice(e.message)}}
  async function editReport(a:Attempt){const scoreText=window.prompt(`New score (0 to ${a.total})`,String(a.score));if(scoreText===null)return;const totalText=window.prompt('Total questions',String(a.total));if(totalText===null)return;try{const data=await api('/api/super-admin/attempts',{method:'PATCH',body:JSON.stringify({id:a.id,score:Number(scoreText),total:Number(totalText)})});setNotice(data.message||'Report updated.');await refreshDashboard(session!)}catch(e:any){setNotice(e.message)}}
  async function deleteReport(id:string){if(!window.confirm('Permanently delete this report?'))return;try{const data=await api('/api/super-admin/attempts',{method:'DELETE',body:JSON.stringify({id})});setNotice(data.message||'Report deleted.');await refreshDashboard(session!)}catch(e:any){setNotice(e.message)}}
  async function loadMoreDragonRecords(){
    if(!session||dragonLoading||!dragonHasMore)return;
    setDragonLoading(true);setDragonNotice('');
    try{const data=await api(`/api/super-admin/dragon-messages?offset=${dragonOffset}`);setDragonRecords(old=>[...old,...(data.messages||[])]);setDragonOffset(data.nextOffset||dragonOffset);setDragonHasMore(!!data.hasMore);}
    catch(e:any){setDragonNotice(e.message||'Could not load Dragon records.');}
    finally{setDragonLoading(false);}
  }

  async function generateAIQuiz(e:FormEvent){e.preventDefault();setAiBusy(true);setNotice('');setAiGenerated(false);try{const data=await api('/api/ai/generate-quiz',{method:'POST',body:JSON.stringify({subject:aiSubject,topic:aiTopic,difficulty:aiDifficulty,question_type:'Multiple choice',provider:aiProvider})});if(!Array.isArray(data.questions)||data.questions.length!==10)throw new Error('The AI did not return 10 valid questions. Please try again.');setNewTitle(`${aiSubject} — ${aiTopic}`);setNewDuration('20');setQuestionsJson(JSON.stringify(data.questions,null,2));setPublishNow(false);setAiGenerated(true);setNotice(`Generated 10 ${aiDifficulty.toLowerCase()} questions with ${aiProvider==='groq'?'Groq':aiProvider==='gemini'?'Gemini':'OpenAI'}. Review the questions and answer key below before creating the quiz.`)}catch(e:any){setNotice(e.message||'AI generation failed.')}finally{setAiBusy(false)}}

  async function createQuiz(e:FormEvent){e.preventDefault();setNotice('');try{let parsed=JSON.parse(questionsJson);if(!Array.isArray(parsed))throw new Error('Questions must be a JSON array.');const data=await api('/api/admin/quizzes',{method:'POST',body:JSON.stringify({title:newTitle,duration_minutes:Number(newDuration),questions:parsed,published:publishNow})});setNotice(`Quiz created successfully (${data.quiz_id}).`);setNewTitle('');setQuestionsJson('');await refreshDashboard(session!)}catch(e:any){setNotice(e.message)}}

  if(!session||!profile) {
    const forgot = authMode==='forgot';
    const signup = authMode==='signup';
    return <main className="auth-page"><div className="auth-backdrop"/><div className="auth-embers" aria-hidden="true"><i/><i/><i/><i/><i/><i/></div>
      <section className="auth-card">
        <div className="auth-brand"><DragonMark/><span><b>R — DRAGON</b><small>THE ARENA OF KNOWLEDGE</small></span></div>
        <img className="rit-logo" src="https://dreamzmarketing.in/wp-content/uploads/2023/03/Frame-7-1.png" alt="Ramco Institute of Technology emblem and wordmark" ref={el=>{if(el&&el.complete&&el.naturalWidth===0)el.style.display='none'}} onError={e=>{e.currentTarget.style.display='none'}}/>
        <div className="eyebrow">{forgot?'ACCOUNT RECOVERY':signup?'STUDENT REGISTRATION':loginAudience==='admin'?'ADMINISTRATOR ACCESS':'STUDENT ACCESS'}</div>
        <h1>{forgot?'Forgot your password?':authMode==='login'?(loginAudience==='admin'?'Admin sign in.':'Welcome back.'):'Create your student account.'}</h1>
        <p className="auth-intro">{forgot?'Enter the email address of your account and we will send you a secure link to choose a new password.':authMode==='login'?(loginAudience==='admin'?'Sign in with an appointed administrator account.':'Sign in to take published quizzes and view your personal results.'):'Register as a student. Administrator access can only be granted by the Super Admin.'}</p>
        <form onSubmit={forgot?sendResetLink:authenticate} className="auth-form">
          {signup&&<label>Full name<input required autoComplete="name" value={fullName} onChange={e=>setFullName(e.target.value)} placeholder="Your full name"/></label>}
          <label>Email address<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>
          {!forgot&&<label>
            <span className="auth-label-row">Password{authMode==='login'&&<button type="button" className="forgot-link" onClick={()=>switchAuth('forgot')}>Forgot password?</button>}</span>
            <div className="password-field"><input required minLength={6} type={showPassword?'text':'password'} autoComplete={signup?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 6 characters"/><button type="button" className="password-toggle" onClick={()=>setShowPassword(v=>!v)} aria-label={showPassword?'Hide password':'Show password'}>{showPassword?<EyeOff size={17}/>:<Eye size={17}/>}</button></div>
          </label>}
          <button className="primary-button wide" disabled={authBusy}>{authBusy?'Please wait…':forgot?'Send reset link':authMode==='login'?'Sign in':'Create account'} {forgot?<Mail size={16}/>:<ArrowRight size={16}/>}</button>
        </form>
        {authMode==='login'&&<button type="button" className="switch-auth" onClick={()=>setLoginAudience(a=>a==='student'?'admin':'student')}>{loginAudience==='student'?'Administrator login':'Student login'}</button>}
        {forgot
          ?<button type="button" className="switch-auth" onClick={()=>switchAuth('login')}><ChevronLeft size={14}/> Back to sign in</button>
          :<button type="button" className="switch-auth" onClick={()=>switchAuth(authMode==='login'?'signup':'login')}>{authMode==='login'?"New here? Create a student account":"Already registered? Sign in"}</button>}
        {notice&&<div className={`auth-notice ${noticeOk?'ok':''}`} role="status">{noticeOk?<CheckCircle2 size={15}/>:<AlertTriangle size={15}/>}<span>{notice}</span></div>}
        <div className="college-credit">RAMCO INSTITUTE OF TECHNOLOGY · RAJAPALAYAM</div>
      </section></main>;
  }

  if(phase==='quiz'&&activeQuiz&&current) return <main className="exam-shell"><header className="exam-top"><Brand compact/><div className="exam-meta"><span><Clock3 size={16}/>{timeLabel}</span><span><ShieldCheck size={16}/> Focus monitor</span></div></header><div className="exam-layout"><section className="question-panel"><div className="question-kicker"><span>{activeQuiz.title.toUpperCase()}</span><span>QUESTION {index+1} OF {activeQuiz.questions.length}</span></div><div className="progress-track"><div style={{width:`${((index+1)/activeQuiz.questions.length)*100}%`}}/></div><div className="question-content"><div className="eyebrow">YOUR CHALLENGE</div><h1>{current.prompt}</h1><div className="answer-list">{current.options.map((o,i)=><button key={i} onClick={()=>setAnswers(a=>({...a,[current.id]:i}))} className={`answer-option ${answers[current.id]===i?'selected':''}`}><span className="option-letter">{String.fromCharCode(65+i)}</span><span>{o}</span><span className="option-check">{answers[current.id]===i?'✓':''}</span></button>)}</div></div><div className="question-footer"><button className="text-button" disabled={index===0} onClick={()=>setIndex(i=>i-1)}><ChevronLeft size={17}/> Previous</button><span>{Object.keys(answers).length} / {activeQuiz.questions.length} answered</span>{index===activeQuiz.questions.length-1?<button className="primary-button" onClick={submitQuiz} disabled={busy}>{busy?'Submitting…':'Submit quiz'} <Flag size={16}/></button>:<button className="primary-button" onClick={()=>setIndex(i=>i+1)}>Next question <ChevronRight size={17}/></button>}</div></section><aside className="exam-sidebar"><div className="sidebar-card"><div className="eyebrow">QUESTION MAP</div><div className="question-grid">{activeQuiz.questions.map((q,i)=><button key={q.id} onClick={()=>setIndex(i)} className={`${index===i?'active':''} ${answers[q.id]!==undefined?'done':''}`}>{i+1}</button>)}</div><div className="legend"><span><i className="dot current"/>Current</span><span><i className="dot done-dot"/>Answered</span></div></div><div className="integrity-card"><ShieldCheck size={19}/><div><b>Integrity monitor</b><p>{warnings===0?'No focus changes detected':`${warnings} focus changes detected`} · External devices cannot be detected</p></div></div><button className="finish-link" onClick={submitQuiz}>Finish and submit <ArrowRight size={15}/></button></aside></div>{notice&&<div className="toast">{notice}</div>}<style jsx global>{`.exam-shell,.exam-shell *{user-select:none;-webkit-user-select:none}`}</style></main>;

  if(phase==='result'&&result) return <main className="result-shell"><Brand/><div className="result-card"><div className="result-icon"><Trophy size={34}/></div><div className="eyebrow">RESULT SAVED TO YOUR ACCOUNT</div><h1>Quiz complete.</h1><div className="score">{result.percentage}<small>%</small></div><p className="result-sub">{result.score} correct answers out of {result.total}</p><div className="result-stats"><div><b>{result.score}</b><span>Correct</span></div><div><b>{result.total-result.score}</b><span>Incorrect / skipped</span></div><div><b>{warnings}</b><span>Focus changes</span></div></div><button className="primary-button wide" onClick={()=>{setPhase('home');setActiveQuiz(null)}}>Return to dashboard <ArrowRight size={16}/></button></div><p className="footnote">R — DRAGON · KNOWLEDGE IS YOUR ARENA</p></main>;

  return <main className="dashboard"><nav className="navbar"><Brand/><div className="rit-nav"><img className="rit-logo-small" src="https://dreamzmarketing.in/wp-content/uploads/2023/03/Frame-7-1.png" alt="RIT logo" onError={e=>{e.currentTarget.style.display='none'}}/><span>RAMCO INSTITUTE OF TECHNOLOGY</span></div><div className="user-nav"><span>{profile.full_name||profile.email} {profile.role!=='student'&&<b className="admin-pill">{profile.role==='super_admin'?'SUPER ADMIN':'ADMIN'}</b>}</span><button className="logout-button" onClick={logout}><LogOut size={15}/> Sign out</button></div></nav><section className="campus-hero"><img src="https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9c/Entrance_Main_Building_RIT_Rajapalayam_Aug24_A7CR_02048.jpg/1280px-Entrance_Main_Building_RIT_Rajapalayam_Aug24_A7CR_02048.jpg" alt="Entrance view of Ramco Institute of Technology campus" onError={e=>{e.currentTarget.style.display='none'}}/><div className="campus-overlay"/><div className="campus-copy"><div className="pill"><GraduationCap size={14}/> RAMCO INSTITUTE OF TECHNOLOGY</div><h1>Welcome to your<br/><em>knowledge arena.</em></h1><p>Take your quizzes, track your progress, and build your record — one challenge at a time.</p></div><div className="campus-caption">RAMCO INSTITUTE OF TECHNOLOGY · RAJAPALAYAM</div></section><section className="dashboard-content"><div className="section-heading"><div><div className="eyebrow">YOUR LEARNING SPACE</div><h2>Published <em>quizzes.</em></h2></div><p>Only published quizzes appear here. Your results are saved to your account.</p></div>{profile.role==='student'&&<section className="dragon-daily-quest">
      <div className="dragon-quest-top"><div><div className="eyebrow">DAILY TRAINING · RESET EACH DAY</div><h2>Dragon <em>Daily Quest</em></h2><p>One focused practice session a day keeps your knowledge growing.</p></div><div className="dragon-quest-emblem">🐉</div></div>
      <div className="dragon-quest-stats"><div><b>{practiceStreak}</b><span>Day streak</span></div><div><b>{dragonXp.toLocaleString('en-IN')}</b><span>XP earned</span></div><div><b>{dragonRank.name}</b><span>Current rank</span></div></div>
      <div className="dragon-rank-track"><span style={{width:`${rankProgress}%`}}/></div><div className="dragon-rank-caption"><span>{dragonRank.name}</span><span>{dragonRank.next===dragonRank.min?'Max rank':`${Math.max(0,dragonRank.next-dragonXp)} XP to next rank`}</span></div>
      <div className="dragon-quest-action"><div><b>{completedToday?'Daily quest completed!':'Your mission today'}</b><small>{dailyQuiz?`${dailyQuiz.title} · ${dailyQuiz.questions.length} questions · Earn 10 XP per correct answer + 20 XP for completing`:'A published quiz will appear here when available.'}</small></div>{dailyQuiz?<button className="primary-button" onClick={()=>startQuiz(dailyQuiz)} disabled={busy}>{completedToday?'Practice again':'Start daily quest'} <ArrowRight size={15}/></button>:<span className="dragon-quest-wait">Awaiting a published quiz</span>}</div>
      {completedToday&&<div className="dragon-quest-complete"><Trophy size={14}/> Today's training is recorded. Come back tomorrow to grow your streak.</div>}
    </section>}{notice&&<div className="dashboard-notice"><AlertTriangle size={15}/>{notice}</div>}<div className="quiz-cards">{quizzes.length?quizzes.map(q=><article className="quiz-tile" key={q.id}><div className="quiz-tile-icon"><BookOpen size={22}/></div><div className="eyebrow">PUBLISHED QUIZ</div><h3>{q.title}</h3><p>{q.questions.length} questions · {q.duration_minutes} minutes</p><button className="primary-button" onClick={()=>startQuiz(q)} disabled={busy}>Start quiz <ArrowRight size={15}/></button>{profile.role!=='student'&&<button className="text-button" onClick={()=>deleteQuiz(q.id)}>Delete quiz</button>}</article>):<div className="empty-card">No published quizzes yet. Check back when your administrator publishes one.</div>}</div><div className="history-heading"><div><div className="eyebrow">PERSONAL RECORD</div><h2><History size={22}/> Your quiz history</h2></div><span>{history.length} attempts</span></div><div className="table-wrap"><table><thead><tr><th>Quiz</th><th>Date</th><th>Score</th><th>Result</th><th>Focus changes</th></tr></thead><tbody>{history.length?history.map(a=><tr key={a.id}><td>{a.quizzes?.title||'Quiz'}</td><td>{new Date(a.created_at).toLocaleString()}</td><td>{a.score}/{a.total}</td><td><b className="score-chip">{a.total?Math.round(a.score/a.total*100):0}%</b></td><td>{a.warning_count}</td></tr>):<tr><td colSpan={5} className="empty-cell">Your completed quizzes will appear here.</td></tr>}</tbody></table></div>
    {profile.role!=='student'&&<section className="admin-area"><div className="history-heading"><div><div className="eyebrow">OWNER CONSOLE</div><h2><ShieldCheck size={22}/> Administrator dashboard</h2></div><span className="admin-pill">{profile.role==='super_admin'?'SUPER ADMIN ACCESS':'ADMIN ACCESS'}</span></div>{profile.role==='super_admin'&&<a className="super-admin-launch" href="/super-admin"><Users size={16}/> Open Neon Student Records Dashboard <span>↗</span></a>}<div className="admin-summary">{profile.role==='super_admin'&&<><div><Users/><b>{users.length}</b><span>Registered users</span></div><div><History/><b>{history.length}</b><span>Reports shown</span></div></>}<div><BookOpen/><b>{quizzes.length}</b><span>Published quizzes</span></div></div><form className="ai-generator-form" onSubmit={generateAIQuiz}><div className="ai-generator-heading"><div><div className="eyebrow">R — DRAGON INTELLIGENCE</div><h3><Sparkles size={20}/> AI Quiz Generator</h3><p>Generate a complete question set, then review and edit it before publishing.</p></div><span className="ai-orb">✦</span></div><div className="ai-settings-grid"><label>Subject<input value={aiSubject} onChange={e=>setAiSubject(e.target.value)} required placeholder="e.g. Physics"/></label><label>Topic<input value={aiTopic} onChange={e=>setAiTopic(e.target.value)} required placeholder="e.g. Laws of Motion"/></label><label>Number of questions<input value="10" readOnly aria-readonly="true"/></label><label>Difficulty<select value={aiDifficulty} onChange={e=>setAiDifficulty(e.target.value)}><option>Easy</option><option>Medium</option><option>Hard</option></select></label><label>Question type<input value="Multiple choice" readOnly aria-readonly="true"/></label><label>AI provider<select value={aiProvider} onChange={e=>setAiProvider(e.target.value)}><option value="groq">Groq (recommended)</option><option value="gemini">Google Gemini</option><option value="openai">OpenAI</option></select></label></div><div className="ai-generator-footer"><span>10 questions · 4 options each · Answer key · Explanations</span><button className="primary-button" type="submit" disabled={aiBusy}>{aiBusy?'Generating questions…':<><Sparkles size={15}/> Generate with AI</>}</button></div>{aiGenerated&&<p className="ai-review-note"><ShieldCheck size={15}/> Draft generated. Review and edit the JSON in the quiz editor below. It will not be published automatically.</p>}</form>{profile.role==='super_admin'&&<section className="super-admin-tools"><div className="history-heading"><div><div className="eyebrow">OWNER CONTROLS</div><h2><ShieldCheck size={22}/> Manage administrators</h2></div><span className="admin-pill">SUPER ADMIN ONLY</span></div><form className="create-quiz-form" onSubmit={inviteAdmin}><h3><Users size={18}/> Appoint a new admin</h3><label>Administrator name<input required value={inviteName} onChange={e=>setInviteName(e.target.value)} placeholder="Full name"/></label><label>Administrator email<input required type="email" value={inviteEmail} onChange={e=>setInviteEmail(e.target.value)} placeholder="admin@example.com"/></label><button className="primary-button" type="submit">Send admin invitation <ArrowRight size={15}/></button><p className="admin-help">The invited person receives an email link. They cannot appoint other admins or promote accounts.</p></form><div className="admin-table-wrap"><table><thead><tr><th>Administrator</th><th>Email</th><th>Action</th></tr></thead><tbody>{users.filter(u=>u.role==='admin').map(u=><tr key={u.id}><td>{u.full_name||'—'}</td><td>{u.email}</td><td><button className="text-button" onClick={()=>removeAdmin(u.id)}>Remove admin</button></td></tr>)}{users.filter(u=>u.role==='admin').length===0&&<tr><td colSpan={3}>No additional administrators appointed yet.</td></tr>}</tbody></table></div></section>}<div className="admin-columns"><form className="create-quiz-form" onSubmit={createQuiz}><h3><PlusCircle size={18}/> Publish a new quiz</h3><label>Quiz title<input required value={newTitle} onChange={e=>setNewTitle(e.target.value)} placeholder="e.g. Unit 2 — Calculus"/></label><label>Duration (minutes)<input required type="number" min="1" max="240" value={newDuration} onChange={e=>setNewDuration(e.target.value)}/></label><label>Questions JSON — review and edit before publishing<textarea required rows={12} value={questionsJson} onChange={e=>setQuestionsJson(e.target.value)} placeholder={'[\n  {"prompt":"Question text","options":["A","B","C","D"],"correct_index":1}\n]'}/></label><label className="publish-toggle"><input type="checkbox" checked={publishNow} onChange={e=>setPublishNow(e.target.checked)}/> Publish immediately</label><button className="primary-button" type="submit">Create quiz <ArrowRight size={15}/></button><p className="admin-help">Each question needs four options. correct_index is zero-based: 0 = A, 1 = B, 2 = C, 3 = D. AI-generated explanations are saved with each question.</p></form>{profile.role==='super_admin'&&<div className="admin-data"><h3><Users size={18}/> Student accounts</h3><div className="admin-table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th></tr></thead><tbody>{users.map(u=><tr key={u.id}><td>{u.full_name||'—'}</td><td>{u.email}</td><td>{u.role}</td></tr>)}</tbody></table></div><h3 className="all-attempts-title"><History size={18}/> All student attempts</h3><div className="admin-table-wrap"><table><thead><tr><th>Student</th><th>Quiz</th><th>Mark</th><th>Date</th><th>Actions</th></tr></thead><tbody>{history.map(a=><tr key={a.id}><td>{a.profiles?.full_name||a.profiles?.email||'Student'}</td><td>{a.quizzes?.title||'Quiz'}</td><td>{a.score}/{a.total}</td><td>{new Date(a.created_at).toLocaleDateString()}</td><td><button className="text-button" onClick={()=>editReport(a)}>Edit report</button> <button className="text-button" onClick={()=>deleteReport(a.id)}>Delete</button></td></tr>)}</tbody></table></div></div>}
      {profile.role==='super_admin'&&<section className="admin-data dragon-records-admin"><h3><ShieldCheck size={18}/> All Dragon conversations and memory</h3><p className="admin-help">Super Admin read-only view across accounts. Students and admins cannot access other users’ conversations. Access to these records should be used responsibly.</p>{dragonNotice&&<div className="dashboard-notice">{dragonNotice}</div>}<div className="admin-table-wrap"><table><thead><tr><th>User</th><th>Role</th><th>Conversation</th><th>Message type</th><th>Message</th><th>Date</th></tr></thead><tbody>{dragonRecords.map(m=><tr key={m.id}><td>{m.profile?.full_name||m.profile?.email||m.user_id}</td><td>{m.profile?.role||'—'}</td><td>{m.conversation_id}</td><td>{m.role}</td><td className="dragon-record-content">{m.content}</td><td>{new Date(m.created_at).toLocaleString()}</td></tr>)}{!dragonRecords.length&&<tr><td colSpan={6} className="empty-cell">No Dragon conversation records found.</td></tr>}</tbody></table></div><div className="dragon-record-footer"><span>{dragonRecords.length} records loaded</span>{dragonHasMore&&<button className="primary-button" onClick={loadMoreDragonRecords} disabled={dragonLoading}>{dragonLoading?'Loading…':'Load more records'}</button>}</div></section>}
    </div></section>}
  </section><DragonAssistant session={session!} profile={profile!}/><footer className="dashboard-footer"><Brand compact/><span>© 2026 R — DRAGON · RAMCO INSTITUTE OF TECHNOLOGY</span><span>Campus image: Timothy A. Gonsalves / Wikimedia Commons, CC BY-SA 4.0</span></footer></main>;
}
function Brand({compact=false}:{compact?:boolean}){return <div className={`brand ${compact?'compact':''}`}><DragonMark/><span><b>R</b><small>DRAGON</small></span></div>}
function DragonMark(){return <img className="dragon-mark" src="/dragon-emblem.png" alt="Royal dragon wrapped around the letter R"/>}
