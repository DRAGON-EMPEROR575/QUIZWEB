"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient, Session } from "@supabase/supabase-js";
import DragonAssistant from "../DragonAssistant";
import {
  Activity, BarChart3, Bell, BookOpen, CalendarDays, CheckCircle2, ChevronLeft,
  ChevronRight, Crown, Download, Eye, Filter, GraduationCap, History, LayoutDashboard,
  LogOut, Menu, RefreshCw, Search, Settings, Shield, Sparkles, Star, Trophy, Users, X
} from "lucide-react";

type Student = { id: string; full_name: string; email: string; role: string; created_at: string };
type Attempt = {
  id: string; user_id: string | null; quiz_id: string; score: number; total: number;
  warning_count: number; created_at: string; quizzes?: { title: string } | null;
  profiles?: { full_name?: string; email?: string } | null;
};
function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in Vercel Environment Variables, then redeploy.');
  return createClient(url, key);
}

const initials = (name: string) => (name || "ST").trim().split(/\s+/).slice(0, 2).map(x => x[0]).join("").toUpperCase();
const percent = (a: Attempt) => a.total > 0 ? Math.round(a.score / a.total * 100) : 0;
const dateLabel = (value: string) => new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

export default function SuperAdminDashboard() {
  const [session, setSession] = useState<Session | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState("all");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Student | null>(null);
  const [mobileNav, setMobileNav] = useState(false);
  const [lastUpdated, setLastUpdated] = useState("");

  const load = useCallback(async (activeSession: Session) => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/super-admin/overview", {
        headers: { Authorization: `Bearer ${activeSession.access_token}` },
        cache: "no-store"
      });
      const data = await response.json();
      if (!response.ok) throw new Error([data.error, data.diagnostic, data.code, data.details, data.hint].filter(Boolean).join(" — ") || "Could not load student records.");
      setStudents(data.students || []);
      setAttempts(data.attempts || []);
      setLastUpdated(new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }));
    } catch (e: any) { setError(e.message || "Could not load records."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    let alive = true;
    Promise.resolve().then(() => getSupabase().auth.getSession()).then(async ({ data }) => {
      if (!alive) return;
      if (!data.session) { window.location.href = "/"; return; }
      setSession(data.session);
      const me = await fetch("/api/me", { headers: { Authorization: `Bearer ${data.session.access_token}` } }).then(r => r.json());
      if (!alive) return;
      if (me.profile?.role !== "super_admin") { window.location.href = "/"; return; }
      await load(data.session);
    }).catch(() => { if (alive) { setError("Unable to verify your sign-in. Please sign in again."); setLoading(false); } });
    return () => { alive = false; };
  }, [load]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter(s => {
      const matches = !q || `${s.full_name} ${s.email}`.toLowerCase().includes(q);
      const created = new Date(s.created_at).getTime();
      const days = period === "7d" ? 7 : period === "30d" ? 30 : 0;
      return matches && (!days || (Number.isFinite(created) && created >= Date.now() - days * 86400000));
    });
  }, [students, search, period]);

  const pages = Math.max(1, Math.ceil(filteredStudents.length / 5));
  const visibleStudents = filteredStudents.slice((page - 1) * 5, page * 5);
  const average = attempts.length ? attempts.reduce((sum, a) => sum + percent(a), 0) / attempts.length : 0;
  const activeIds = new Set(attempts.filter(a => new Date(a.created_at).getTime() >= Date.now() - 30 * 86400000).map(a => a.user_id).filter(Boolean));
  const activity = [...attempts].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at)).slice(0, 5);
  const monthData = useMemo(() => {
    const labels = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(); d.setMonth(d.getMonth() - (6 - i)); return d.toLocaleDateString("en-US", { month: "short" });
    });
    const values = labels.map((_, i) => {
      const d = new Date(); d.setDate(1); d.setHours(0,0,0,0); d.setMonth(d.getMonth() - (6 - i));
      const next = new Date(d); next.setMonth(next.getMonth() + 1);
      return attempts.filter(a => { const t = new Date(a.created_at).getTime(); return t >= +d && t < +next; }).length;
    });
    return { labels, values };
  }, [attempts]);
  const maxValue = Math.max(1, ...monthData.values);

  function exportCsv() {
    const rows = [["Student name", "Email", "Registration date", "Quiz attempts", "Best score"]];
    for (const s of filteredStudents) {
      const own = attempts.filter(a => a.user_id === s.id);
      rows.push([s.full_name || "", s.email || "", s.created_at ? dateLabel(s.created_at) : "", String(own.length), own.length ? `${Math.max(...own.map(percent))}%` : "—"]);
    }
    const csv = rows.map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = "r-dragon-student-records.csv"; a.click(); URL.revokeObjectURL(url);
  }

  async function logout() { await getSupabase().auth.signOut(); window.location.href = "/"; }

  if (!session || (loading && !students.length && !error)) return <main className="dragon-loading"><img src="/dragon-emblem.png" alt=""/><span>Opening the Dragon archive…</span></main>;

  return <main className="rd-shell">
    <aside className={`rd-sidebar ${mobileNav ? "rd-sidebar-open" : ""}`}>
      <div className="rd-brand"><img src="/dragon-emblem.png" alt="R Dragon"/><span><b>R — DRAGON</b><small>THE ARENA OF KNOWLEDGE</small></span><button className="rd-mobile-close" onClick={() => setMobileNav(false)}><X/></button></div>
      <div className="rd-access"><Crown size={21}/><span><b>Super Admin Portal</b><small>Full Access Mode</small></span></div>
      <nav className="rd-nav">
        <a href="/"><LayoutDashboard/>Dashboard</a>
        <a className="active" href="/super-admin"><Users/>Student Records</a>
        <a href="/#admin"><Trophy/>Quiz Management</a>
        <a href="/#admin"><Shield/>Admin Management</a>
        <a href="/#admin"><Sparkles/>Dragon Conversations</a>
        <a href="/#admin"><BarChart3/>System Analytics</a>
        <a href="/#admin"><Settings/>Settings</a>
        <a href="/#admin"><History/>Activity Logs</a>
      </nav>
      <div className="rd-total"><span>Total Users</span><b>{students.length.toLocaleString("en-IN")}</b><Users/></div>
      <div className="rd-campus"><div className="rd-campus-glow"/><b>RAMCO INSTITUTE</b><small>OF TECHNOLOGY</small></div>
      <button className="rd-logout" onClick={logout}><LogOut size={16}/> Sign out</button>
    </aside>

    <section className="rd-main">
      <header className="rd-topbar"><button className="rd-menu" onClick={() => setMobileNav(true)}><Menu/></button>
        <div className="rd-global-search"><Search size={18}/><span>Search students, quizzes, or conversations…</span></div>
        <button className="rd-bell" aria-label="Notifications"><Bell/><i>3</i></button>
        <div className="rd-user"><div className="rd-user-avatar"><Crown/></div><span><b>Super Admin</b><small>R — DRAGON</small></span></div>
      </header>

      <div className="rd-content">
        <div className="rd-heading"><div className="rd-heading-icon"><Users/></div><div><h1>Student Records</h1><p>View registered students, quiz performance and activity</p></div><span className="rd-super-pill"><Crown size={14}/> Super Admin Access</span></div>
        {error && <div className="rd-error"><b>Student records unavailable</b><span>{error}</span><small>Confirm that the Super Admin account is active and the Supabase schema migrations have been applied.</small></div>}
        <div className="rd-stats">
          <article className="rd-stat blue"><Users/><div><span>Total Students</span><b>{students.length.toLocaleString("en-IN")}</b><small>Registered accounts</small></div></article>
          <article className="rd-stat green"><CheckCircle2/><div><span>Active Students</span><b>{activeIds.size.toLocaleString("en-IN")}</b><small>Activity in last 30 days</small></div></article>
          <article className="rd-stat violet"><Trophy/><div><span>Total Quiz Attempts</span><b>{attempts.length.toLocaleString("en-IN")}</b><small>Recorded submissions</small></div></article>
          <article className="rd-stat gold"><Star/><div><span>Average Score</span><b>{attempts.length ? `${average.toFixed(1)}%` : "—"}</b><small>Across recorded attempts</small></div></article>
        </div>

        <section className="rd-panel rd-students-panel">
          <div className="rd-panel-title"><h2><Users/>Registered Students</h2><div className="rd-panel-actions"><button className="rd-btn ghost" onClick={exportCsv} disabled={!filteredStudents.length}><Download/>Export CSV</button><button className="rd-btn ghost" onClick={() => session && load(session)}><RefreshCw className={loading ? "rd-spin" : ""}/>Refresh</button></div></div>
          <div className="rd-filters"><label className="rd-search"><Search/><input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Search by name or email…"/></label>
            <select value={period} onChange={e => { setPeriod(e.target.value); setPage(1); }}><option value="all">All Students</option><option value="7d">Registered in 7 days</option><option value="30d">Registered in 30 days</option></select>
            <button className="rd-btn primary" onClick={() => { setSearch(""); setPeriod("all"); setPage(1); }}><Filter/>Clear filters</button>
          </div>
          <div className="rd-table-wrap"><table className="rd-table"><thead><tr><th>#</th><th>Student Name</th><th>Email Address</th><th>Role</th><th>Registration Date</th><th>Total Quizzes</th><th>Best Score</th><th>Actions</th></tr></thead>
            <tbody>{visibleStudents.map((student, i) => {
              const own = attempts.filter(a => a.user_id === student.id);
              const best = own.length ? Math.max(...own.map(percent)) : null;
              return <tr key={student.id}><td>{(page - 1) * 5 + i + 1}</td><td><div className="rd-student-name"><span className={`rd-initial rd-color-${i % 5}`}>{initials(student.full_name)}</span><b>{student.full_name || "Unnamed student"}</b></div></td><td className="rd-email">{student.email}</td><td><span className="rd-role">Student</span></td><td>{student.created_at ? dateLabel(student.created_at) : "—"}</td><td>{own.length}</td><td className={best !== null && best >= 80 ? "rd-score-good" : ""}>{best === null ? "—" : `${best}%`}</td><td><button className="rd-view" onClick={() => setSelected(student)}><Eye size={15}/>View</button></td></tr>;
            })}{!visibleStudents.length && <tr><td colSpan={8} className="rd-empty">{loading ? "Loading student records…" : "No student records match this search."}</td></tr>}</tbody>
          </table></div>
          <div className="rd-table-foot"><span>Showing {filteredStudents.length ? (page - 1) * 5 + 1 : 0}–{Math.min(page * 5, filteredStudents.length)} of {filteredStudents.length} students</span><div className="rd-pagination"><button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1}><ChevronLeft/></button><span>{page} / {pages}</span><button onClick={() => setPage(p => Math.min(pages, p + 1))} disabled={page >= pages}><ChevronRight/></button></div></div>
        </section>

        <div className="rd-bottom-grid">
          <section className="rd-panel rd-activity"><div className="rd-panel-title"><h2><Activity/>Recent Activity</h2><span className="rd-live"><i/> Live from database</span></div>
            {activity.length ? activity.map(a => <div className="rd-activity-row" key={a.id}><span className="rd-activity-dot"/><p><b>{a.profiles?.full_name || a.profiles?.email || "Unmatched account"}</b> scored {percent(a)}% in {a.quizzes?.title || "Quiz"}<small>{dateLabel(a.created_at)}</small></p></div>) : <p className="rd-empty-block">Quiz activity will appear here when students submit attempts.</p>}
          </section>
          <section className="rd-panel rd-chart"><div className="rd-panel-title"><h2><BarChart3/>Quiz Performance Overview</h2><span className="rd-chart-total">{attempts.length.toLocaleString("en-IN")}<small>Attempts</small></span></div>
            <div className="rd-chart-area"><div className="rd-chart-y"><span>{maxValue}</span><span>{Math.round(maxValue/2)}</span><span>0</span></div><div className="rd-bars">{monthData.values.map((v,i) => <div className="rd-bar-col" key={`${monthData.labels[i]}-${i}`}><div className="rd-bar-track"><i style={{height:`${Math.max(v ? 7 : 2, v / maxValue * 100)}%`}}/></div><small>{monthData.labels[i]}</small></div>)}</div></div>
          </section>
        </div>
        <footer className="rd-footer"><span>R — DRAGON &nbsp; | &nbsp; Ramco Institute of Technology</span><span>Learn&nbsp; • &nbsp;Quiz&nbsp; • &nbsp;Excel</span></footer>
        {lastUpdated && <div className="rd-updated"><CalendarDays size={12}/> Updated {lastUpdated}</div>}
      </div>
    </section>

    {selected && <div className="rd-modal-backdrop" onClick={() => setSelected(null)}><section className="rd-modal" onClick={e => e.stopPropagation()}><button className="rd-modal-close" onClick={() => setSelected(null)}><X/></button><div className="rd-modal-head"><span className="rd-initial rd-color-2">{initials(selected.full_name)}</span><div><h2>{selected.full_name || "Unnamed student"}</h2><p>{selected.email}</p></div></div><div className="rd-modal-stats"><div><b>{attempts.filter(a => a.user_id === selected.id).length}</b><span>Quiz attempts</span></div><div><b>{attempts.filter(a => a.user_id === selected.id).length ? `${Math.max(...attempts.filter(a => a.user_id === selected.id).map(percent))}%` : "—"}</b><span>Best score</span></div></div><h3>Quiz history</h3><div className="rd-modal-history">{attempts.filter(a => a.user_id === selected.id).map(a => <div key={a.id}><span>{a.quizzes?.title || "Quiz"}</span><b>{percent(a)}%</b><small>{dateLabel(a.created_at)}</small></div>)}{!attempts.some(a => a.user_id === selected.id) && <p>No quiz attempts recorded for this student yet.</p>}</div></section></div>}
    {session && <DragonAssistant session={session} profile={{ role: "super_admin" }}/>}
  </main>;
}
