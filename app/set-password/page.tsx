'use client';

import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { createClient } from '@supabase/supabase-js';
import { ArrowRight, ShieldCheck, Eye, EyeOff, LockKeyhole } from 'lucide-react';

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('Supabase is not configured. Please contact the administrator.');
  return createClient(url, key);
}

export default function SetPasswordPage() {
  const [ready, setReady] = useState(false);
  const [resetMode, setResetMode] = useState(false);
  const [valid, setValid] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    setResetMode(new URLSearchParams(window.location.search).get('mode') === 'reset');
    let alive = true;
    let client: ReturnType<typeof getSupabase>;
    try {
      client = getSupabase();
      client.auth.getSession().then(({ data, error }) => {
        if (!alive) return;
        if (error) setNotice(error.message);
        setValid(!!data.session);
        if (!data.session) setNotice('This link is invalid or has expired. Request a new one from the sign-in page using “Forgot password?”.');
        setReady(true);
      });
      const { data: listener } = client.auth.onAuthStateChange((_event, session) => {
        if (!alive) return;
        if (session) { setValid(true); setNotice(''); }
      });
      return () => { alive = false; listener.subscription.unsubscribe(); };
    } catch (e: any) {
      setNotice(e.message || 'Could not connect to Supabase.');
      setReady(true);
      return () => { alive = false; };
    }
  }, []);

  async function savePassword(e: FormEvent) {
    e.preventDefault();
    setNotice('');
    if (password.length < 8) { setNotice('Choose a password with at least 8 characters.'); return; }
    if (password !== confirm) { setNotice('The passwords do not match.'); return; }
    setBusy(true);
    try {
      const { error } = await getSupabase().auth.updateUser({ password });
      if (error) throw error;
      setSuccess(true);
      setNotice('Your password has been saved. Taking you to your dashboard…');
      window.setTimeout(() => { window.location.assign('/'); }, 1200);
    } catch (e: any) {
      setNotice(e.message || 'Could not save your password. Please try again.');
    } finally { setBusy(false); }
  }

  return <main className="set-password-page">
    <div className="set-password-glow" />
    <section className="set-password-card">
      <div className="set-password-brand"><img src="/dragon-emblem.png" alt="" /><span><b>R — DRAGON</b><small>THE ARENA OF KNOWLEDGE</small></span></div>
      <div className="set-password-icon"><LockKeyhole size={25} /></div>
      <div className="eyebrow">{resetMode ? "ACCOUNT RECOVERY" : "ADMINISTRATOR INVITATION"}</div>
      <h1>{resetMode ? <>Reset your <em>password.</em></> : <>Set your <em>password.</em></>}</h1>
      <p className="set-password-intro">{resetMode ? "Choose a new secure password for your R — DRAGON account." : "Welcome to R — DRAGON. Create a secure password to activate your administrator account."}</p>
      {!ready ? <p className="set-password-status">{resetMode ? 'Verifying your reset link…' : 'Verifying your invitation…'}</p> : valid && !success ? <form onSubmit={savePassword} className="set-password-form">
        <label>New password<div className="set-password-input"><input type={showPassword ? 'text' : 'password'} value={password} onChange={e=>setPassword(e.target.value)} minLength={8} autoComplete="new-password" placeholder="At least 8 characters" required /><button type="button" onClick={()=>setShowPassword(v=>!v)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div></label>
        <label>Confirm password<input type="password" value={confirm} onChange={e=>setConfirm(e.target.value)} minLength={8} autoComplete="new-password" placeholder="Enter the password again" required /></label>
        <button className="primary-button wide" disabled={busy}>{busy ? 'Saving password…' : resetMode ? 'Reset password and continue' : 'Save password and continue'} <ArrowRight size={16}/></button>
      </form> : null}
      {notice && <div className={`set-password-notice ${success ? 'success' : ''}`}>{notice}</div>}
      {ready && !valid && <a className="set-password-back" href="/">Return to sign in</a>}
      <div className="set-password-foot"><ShieldCheck size={14}/> Your password is securely managed by Supabase Authentication.</div>
    </section>
  </main>;
}
