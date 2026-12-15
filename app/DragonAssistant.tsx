"use client";
import { useEffect, useMemo, useState } from 'react';
import { MessageCircle, X, Send, Mic, Volume2, Trash2, Search, Sparkles, StopCircle } from 'lucide-react';

type Props = { session: { access_token: string }; profile: { role: string; full_name?: string|null } };
type Msg = { id?:string; role:'user'|'assistant'; content:string; sources?:{title:string;url:string;content:string}[] };

export default function DragonAssistant({session,profile}:Props) {
  const [open,setOpen]=useState(false), [intro,setIntro]=useState(false), [busy,setBusy]=useState(false);
  const [messages,setMessages]=useState<Msg[]>([]), [input,setInput]=useState(''), [search,setSearch]=useState(true);
  const [notice,setNotice]=useState(''), [listening,setListening]=useState(false), [speaking,setSpeaking]=useState(false);
  const name=profile.role==='super_admin'?'L-DRAGO':'DRAGON';
  const headers=useMemo(()=>({Authorization:`Bearer ${session.access_token}`,'Content-Type':'application/json'}),[session.access_token]);
  useEffect(()=>{const t=window.setTimeout(()=>setIntro(true),1200);return()=>window.clearTimeout(t)},[]);
  useEffect(()=>{if(!open)return;fetch('/api/dragon/chat',{headers}).then(r=>r.json()).then(d=>{if(Array.isArray(d.messages))setMessages(d.messages.map((m: any)=>({role:m.role,content:m.content,sources:m.sources||[]})));else if(d.error)setNotice(d.error)}).catch(()=>setNotice('Could not load your private conversation.'));},[open,headers]);
  async function send(text=input) {
    const value=text.trim(); if(!value||busy)return;
    setMessages(old=>[...old,{role:'user',content:value}]);setInput('');setBusy(true);setNotice('');
    try {
      const r=await fetch('/api/dragon/chat',{method:'POST',headers,body:JSON.stringify({message:value,search})});
      const d=await r.json(); if(!r.ok)throw new Error(d.error||'Dragon could not answer.');
      setMessages(old=>[...old,{role:'assistant',content:d.answer,sources:d.sources||[]}]);
    } catch(e:any){setNotice(e.message||'Something went wrong.');}
    finally{setBusy(false);}
  }
  function speak(text:string){if(!('speechSynthesis' in window)){setNotice('Voice output is not supported in this browser.');return;}window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.onstart=()=>setSpeaking(true);u.onend=()=>setSpeaking(false);window.speechSynthesis.speak(u);}
  function dictate(){const w=window as any;const C=w.SpeechRecognition||w.webkitSpeechRecognition;if(!C){setNotice('Voice input is not supported in this browser. You can still type.');return;}const rec=new C();rec.lang='en-IN';rec.interimResults=false;rec.onresult=(e:any)=>setInput(e.results[0][0].transcript);rec.onend=()=>setListening(false);rec.onerror=()=>{setListening(false);setNotice('Voice input stopped. Please try typing.');};setListening(true);rec.start();}
  async function clear(){if(!window.confirm('Clear your private Dragon conversation on this account?'))return;const r=await fetch('/api/dragon/chat',{method:'DELETE',headers});const d=await r.json();if(r.ok)setMessages([]);else setNotice(d.error||'Could not clear conversation.');}
  return <div className="dragon-assistant-root">
    {!open&&<button className={`dragon-float ${intro?'dragon-arrived':''}`} onClick={()=>{setOpen(true);setIntro(false)}} aria-label={`Open ${name}`}>
      <span className="dragon-orbit"/><img src="/dragon-emblem.png" alt=""/><span className="dragon-float-label">{name}<small>AI ASSISTANT</small></span><span className="dragon-online-dot"/>
    </button>}
    {open&&<section className="dragon-panel" aria-label={`${name} assistant`}>
      <header className="dragon-panel-head"><div className="dragon-avatar"><img src="/dragon-emblem.png" alt=""/></div><div><b>{name}</b><small>Your R — DRAGON companion</small></div><button title="Clear conversation" onClick={clear}><Trash2 size={16}/></button><button title="Minimize assistant" aria-label="Minimize assistant" onClick={()=>{window.speechSynthesis?.cancel();setSpeaking(false);setOpen(false);setIntro(true)}}><X size={19}/></button></header>
      <div className="dragon-welcome"><Sparkles size={16}/><span>Ready when you are. Ask me to explain, research, revise or plan.</span></div>
      <div className="dragon-messages">{messages.map((m,i)=><div className={`dragon-message ${m.role}`} key={m.id||i}><div>{m.content}</div>{m.role==='assistant'&&<div className="dragon-msg-actions"><button onClick={()=>speak(m.content)} title="Read aloud"><Volume2 size={14}/></button>{m.sources?.map((s,j)=><a key={j} href={s.url} target="_blank" rel="noreferrer">[{j+1}] {s.title}</a>)}</div>}</div>)}{busy&&<div className="dragon-typing">DRAGON is thinking<span> •••</span></div>}</div>
      {notice&&<div className="dragon-notice">{notice}</div>}
      <div className="dragon-tools"><label><input type="checkbox" checked={search} onChange={e=>setSearch(e.target.checked)}/><Search size={13}/> Web research</label><span>Saved to your account</span></div>
      <form className="dragon-compose" onSubmit={e=>{e.preventDefault();send()}}><button type="button" onClick={dictate} title="Speak" className={listening?'active':''}><Mic size={17}/></button><input value={input} onChange={e=>setInput(e.target.value)} placeholder={`Message ${name}...`} maxLength={4000}/><button type="submit" disabled={busy||!input.trim()}><Send size={17}/></button></form>
      <div className="dragon-disclaimer">AI can make mistakes. Messages are stored in your account; platform operators may have database access.</div>
    </section>}
  </div>;
}
