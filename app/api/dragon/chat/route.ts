import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function webSearch(query: string) {
  // Optional Tavily integration; DuckDuckGo is the no-key fallback.
  const tavily = process.env.TAVILY_API_KEY;
  if (tavily) {
    const r = await fetch('https://api.tavily.com/search', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ api_key: tavily, query, max_results: 5, search_depth: 'basic' }),
      signal: AbortSignal.timeout(12000)
    });
    if (r.ok) {
      const d = await r.json();
      return (d.results || []).slice(0,5).map((x:any)=>({title:x.title,url:x.url,content:x.content}));
    }
  }
  try {
    const url = 'https://api.duckduckgo.com/?q=' + encodeURIComponent(query) + '&format=json&no_html=1&skip_disambig=1';
    const r = await fetch(url, { headers: { 'User-Agent': 'R-Dragon-Educational-Assistant/1.0' }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) return [];
    const d = await r.json();
    const out:any[] = [];
    if (d.AbstractText) out.push({title:d.Heading || 'Overview',url:d.AbstractURL || 'https://duckduckgo.com/?q='+encodeURIComponent(query),content:d.AbstractText});
    for (const x of (d.RelatedTopics || [])) {
      if (x.Text && x.FirstURL) out.push({title:x.Text.slice(0,100),url:x.FirstURL,content:x.Text});
      for (const y of (x.Topics || [])) if (y.Text && y.FirstURL) out.push({title:y.Text.slice(0,100),url:y.FirstURL,content:y.Text});
      if (out.length >= 5) break;
    }
    return out.slice(0,5);
  } catch { return []; }
}

export async function GET(req: NextRequest) {
  const auth = await requireUser(req); if ('error' in auth) return auth.error;
  const { data, error } = await auth.db.from('dragon_messages')
    .select('id,conversation_id,role,content,sources,created_at')
    .eq('user_id', auth.user.id).order('created_at',{ascending:true}).limit(100);
  if (error) return NextResponse.json({error:'Dragon memory is not installed yet. Run the L-DRAGO migration.'},{status:503});
  return NextResponse.json({messages:data || []});
}

export async function POST(req: NextRequest) {
  const auth = await requireUser(req); if ('error' in auth) return auth.error;
  try {
    const body = await req.json();
    const message = String(body.message || '').trim().slice(0,4000);
    const conversationId = String(body.conversation_id || 'main').slice(0,80);
    const wantsSearch = body.search !== false;
    if (!message) return NextResponse.json({error:'Write a message first.'},{status:400});
    const key = process.env.GROQ_API_KEY;
    if (!key) return NextResponse.json({error:'Dragon AI needs GROQ_API_KEY configured on the server.'},{status:503});

    const { data: previous } = await auth.db.from('dragon_messages')
      .select('role,content').eq('user_id',auth.user.id).eq('conversation_id',conversationId)
      .order('created_at',{ascending:false}).limit(12);
    const history = (previous || []).reverse().map((m:any)=>({role:m.role,content:m.content}));
    const sources = wantsSearch ? await webSearch(message) : [];
    const identity = auth.profile.role === 'super_admin' ? 'L-DRAGO' : 'DRAGON';
    const system = `You are ${identity}, the educational personal assistant inside R — DRAGON. Your personality combines confident and capable, friendly and patient, and professional and evidence-minded. Be age-appropriate for school and college learners. Explain clearly, show steps for learning, and never pretend uncertain claims are facts. When search sources are supplied, use them carefully and cite them by source number like [1]. If no useful sources are supplied, say when a current fact needs verification. Never claim to be Google. Do not reveal other users' data. The signed-in user's name is ${auth.profile.full_name || 'Student'}.`;
    const sourceText = sources.map((s:any,i:number)=>`[${i+1}] ${s.title}\n${s.url}\n${s.content}`).join('\n\n');
    const messages = [
      {role:'system',content:system + (sourceText ? `\n\nWeb search results:\n${sourceText}` : '\n\nNo web search results were available for this request.')},
      ...history,
      {role:'user',content:message}
    ];
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions',{
      method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},
      body:JSON.stringify({model:process.env.GROQ_MODEL || 'openai/gpt-oss-20b',messages,temperature:0.5,max_completion_tokens:1600}),
      signal:AbortSignal.timeout(60000)
    });
    const data = await response.json();
    if (!response.ok) return NextResponse.json({error:response.status===429?'Dragon is busy right now. Please try again shortly.':data.error?.message || 'The AI provider could not answer.'},{status:502});
    const answer = String(data.choices?.[0]?.message?.content || '').trim();
    if (!answer) return NextResponse.json({error:'Dragon returned an empty answer. Try again.'},{status:502});

    const rows = [
      {user_id:auth.user.id,conversation_id:conversationId,role:'user',content:message,sources:[]},
      {user_id:auth.user.id,conversation_id:conversationId,role:'assistant',content:answer,sources}
    ];
    const {error:saveError} = await auth.db.from('dragon_messages').insert(rows);
    if (saveError) {
      console.error('Dragon conversation save failed:', saveError.code, saveError.message);
      return NextResponse.json({error:'Dragon answered, but conversation storage failed. Ask the Super Admin to check the L-DRAGO database migration.', storage_error_code: saveError.code || 'UNKNOWN'},{status:503});
    }
    return NextResponse.json({answer,sources,assistant_name:identity});
  } catch (e:any) {
    return NextResponse.json({error:e?.name==='TimeoutError'?'Dragon took too long to respond. Try again.':'Dragon could not complete that request.'},{status:500});
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireUser(req); if ('error' in auth) return auth.error;
  const {error} = await auth.db.from('dragon_messages').delete().eq('user_id',auth.user.id);
  if (error) return NextResponse.json({error:'Could not clear your private conversation.'},{status:500});
  return NextResponse.json({ok:true});
}
