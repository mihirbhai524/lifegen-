import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeft, ArrowRight, BarChart3, BookOpen, Bot, BrainCircuit, Check, Code2, FileText, Globe2, Languages, LockKeyhole, Mail, ShieldCheck, Sparkles, User, Users, Zap } from 'lucide-react';
import type { AuthUser, NavView } from '../types/lifegen';
import { loginUser, registerUser } from '../services/authService';
import { getApiOriginLabel, probeBackend, setApiBaseUrlOverride } from '../services/api';
import { Badge, Button, Card, Field, Input } from './Primitives';
import { Brand } from './Layout';

function BackendStatusPill() {
  const [state, setState] = useState<{ checked: boolean; reachable: boolean; baseUrl: string }>({
    checked: false,
    reachable: false,
    baseUrl: '',
  });
  useEffect(() => {
    let cancelled = false;
    setState((s) => ({ ...s, baseUrl: getApiOriginLabel() }));
    probeBackend().then((result) => {
      if (!cancelled) setState({ checked: true, reachable: result.reachable, baseUrl: result.baseUrl });
    });
    return () => {
      cancelled = true;
    };
  }, []);
  if (!state.checked) {
    return (
      <div className="flex items-center justify-center gap-2 text-[11px] text-slate-500">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-slate-500" />
        Checking backend connection…
      </div>
    );
  }
  if (state.reachable) {
    return (
      <div className="flex items-center justify-center gap-2 text-[11px] text-emerald-300">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
        Backend connected · {state.baseUrl}
      </div>
    );
  }
  return (
    <BackendUrlForm
      baseUrl={state.baseUrl}
      onRecheck={() => {
        setState((s) => ({ ...s, checked: false }));
        probeBackend().then((result) => {
          setState({ checked: true, reachable: result.reachable, baseUrl: result.baseUrl });
        });
      }}
    />
  );
}

function BackendUrlForm({ baseUrl, onRecheck }: { baseUrl: string; onRecheck: () => void }) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const connect = async (event: FormEvent) => {
    event.preventDefault();
    const cleaned = url.trim().replace(/\/+$/, '');
    if (!/^https?:\/\/.+\..+/.test(cleaned)) {
      setError('Enter a full backend URL, e.g. https://lifegen-api.onrender.com');
      return;
    }
    setError('');
    setChecking(true);
    setApiBaseUrlOverride(cleaned);
    const result = await probeBackend();
    setChecking(false);
    if (result.reachable) {
      window.location.reload();
    } else {
      setError(`Still unreachable at ${cleaned} (HTTP ${result.status ?? 'no response'}). Check the backend is running and CORS allows this site.`);
    }
  };
  return (
    <div className="rounded-xl border border-rose-400/20 bg-rose-500/[0.07] p-3 text-center">
      <p className="text-[11px] font-medium text-rose-200">Backend not reachable at {baseUrl || 'this origin'}</p>
      <p className="mt-1 text-[10px] leading-relaxed text-rose-200/70">
        This site serves the frontend only — the API (`node server/index.js`) is not running here. Deploy the
        backend, then paste its public URL below (no rebuild needed), or set{' '}
        <span className="font-mono">VITE_API_URL</span> and rebuild.
      </p>
      <form onSubmit={connect} className="mt-2 flex gap-2">
        <Input
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://your-backend.onrender.com"
          inputMode="url"
          className="h-9 text-xs"
          aria-label="Backend API URL"
        />
        <Button type="submit" size="sm" className="h-9 shrink-0" disabled={checking}>
          {checking ? 'Checking…' : 'Connect'}
        </Button>
      </form>
      {error && <p className="mt-2 text-[10px] leading-relaxed text-rose-200">{error}</p>}
      <button onClick={onRecheck} className="mt-2 text-[10px] text-slate-400 underline-offset-2 hover:text-slate-200 hover:underline">
        Recheck connection
      </button>
    </div>
  );
}

export function LandingPage({ user, onLogin, onRegister, onNavigate }: { user: AuthUser | null; onLogin: () => void; onRegister: () => void; onNavigate: (view: NavView) => void }) {
  const features = [
    { icon: Bot, title: 'One intelligent workspace', text: 'Chat, code, study, research and translate with Gemini, OpenRouter, your own API or Free AI.' },
    { icon: Users, title: 'Seven-agent Team Mode', text: 'Specialist agents analyze your goal from different angles and synthesize a practical answer.' },
    { icon: BarChart3, title: 'Kisan Business Suite', text: 'Real party, inventory, sale, purchase, payment and expense records with live calculations.' },
    { icon: BrainCircuit, title: 'Simulation & self-testing', text: 'Explore scenarios, generate source-aware quizzes and find knowledge gaps before they matter.' },
    { icon: FileText, title: 'Document intelligence', text: 'Read TXT, Markdown, CSV, JSON and PDF files, then ask questions grounded in their content.' },
    { icon: ShieldCheck, title: 'Private by default', text: 'Your workspace runs on a secure backend. AI keys stay on the server; your business data stays on this device.' },
  ];
  return (
    <div className="min-h-screen overflow-hidden bg-[#070812] text-slate-100">
      <div className="pointer-events-none fixed inset-0"><div className="absolute left-1/2 top-[-20rem] h-[45rem] w-[45rem] -translate-x-1/2 rounded-full bg-violet-600/20 blur-[140px]" /><div className="absolute bottom-[-15rem] right-[-10rem] h-[35rem] w-[35rem] rounded-full bg-cyan-500/10 blur-[130px]" /></div>
      <header className="relative z-10 mx-auto flex h-20 max-w-7xl items-center justify-between px-5 sm:px-8"><Brand onClick={() => onNavigate('home')} /><div className="flex items-center gap-2"><Button variant="ghost" onClick={() => onNavigate('home')} className="hidden sm:inline-flex">Explore app</Button>{user ? <Button onClick={() => onNavigate('business-dashboard')}>Open workspace<ArrowRight className="h-4 w-4" /></Button> : <><Button variant="ghost" onClick={onLogin}>Sign in</Button><Button onClick={onRegister}>Get started<ArrowRight className="h-4 w-4" /></Button></>}</div></header>
      <main className="relative z-10">
        <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 pb-20 pt-14 sm:px-8 lg:grid-cols-[1.08fr_.92fr] lg:pb-28 lg:pt-24">
          <div>
            <Badge tone="violet" className="mb-6 py-1.5"><Sparkles className="h-3 w-3" />Your life. Your work. One AI operating system.</Badge>
            <h1 className="max-w-3xl text-4xl font-semibold leading-[1.08] tracking-[-0.04em] text-white sm:text-6xl">Think bigger.<br /><span className="bg-gradient-to-r from-violet-300 via-indigo-300 to-cyan-300 bg-clip-text text-transparent">Build smarter.</span></h1>
            <p className="mt-6 max-w-xl text-base leading-8 text-slate-400 sm:text-lg">LIFEGEN AI brings intelligent chat, agentic teamwork, practical tools and a complete business manager into one beautiful, private workspace.</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row"><Button size="lg" onClick={user ? () => onNavigate('home') : onRegister}>{user ? 'Enter your workspace' : 'Start free — no card needed'}<ArrowRight className="h-4 w-4" /></Button><Button size="lg" variant="secondary" onClick={() => onNavigate('chat')}><Zap className="h-4 w-4" />Try AI Chat</Button></div>
            <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500"><span className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-emerald-400" />Real AI, not canned replies</span><span className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-emerald-400" />Local data ownership</span><span className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-emerald-400" />PWA ready</span></div>
          </div>
          <div className="relative mx-auto w-full max-w-lg">
            <div className="absolute inset-8 rounded-full bg-violet-500/20 blur-[80px]" />
            <Card className="relative overflow-hidden border-white/10 bg-[#0e1122]/90 p-5 shadow-2xl shadow-violet-950/30 sm:p-6">
              <div className="flex items-center justify-between border-b border-white/[0.07] pb-4"><div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-rose-400/70" /><span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" /><span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" /></div><Badge tone="green"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />AI online</Badge></div>
              <div className="space-y-4 py-6">
                <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-violet-500/20 px-4 py-3 text-sm text-violet-100">Build my weekly business growth plan.</div>
                <div className="flex gap-3"><div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-cyan-400"><Sparkles className="h-4 w-4 text-white" /></div><div className="flex-1 rounded-2xl rounded-tl-md border border-white/[0.07] bg-white/[0.035] p-4"><p className="text-sm leading-6 text-slate-300">I’ll combine your goals, tasks and business records into a focused action plan.</p><div className="mt-4 grid grid-cols-3 gap-2"><div className="rounded-xl bg-white/[0.04] p-3"><BrainCircuit className="h-4 w-4 text-violet-300" /><p className="mt-2 text-[10px] text-slate-500">Strategy</p></div><div className="rounded-xl bg-white/[0.04] p-3"><BarChart3 className="h-4 w-4 text-cyan-300" /><p className="mt-2 text-[10px] text-slate-500">Insights</p></div><div className="rounded-xl bg-white/[0.04] p-3"><Check className="h-4 w-4 text-emerald-300" /><p className="mt-2 text-[10px] text-slate-500">Actions</p></div></div></div></div>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-slate-950/50 px-4 py-3"><span className="flex-1 text-xs text-slate-600">Ask LIFEGEN anything…</span><div className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-500"><ArrowRight className="h-3.5 w-3.5 text-white" /></div></div>
            </Card>
            <div className="absolute -right-4 -top-4 hidden rounded-2xl border border-white/10 bg-[#12162a] px-4 py-3 shadow-xl sm:block"><div className="flex items-center gap-2"><Users className="h-4 w-4 text-violet-300" /><span className="text-xs text-slate-300">7 AI specialists</span></div></div>
          </div>
        </section>
        <section className="mx-auto max-w-7xl px-5 pb-24 sm:px-8"><div className="mb-10 text-center"><p className="text-xs font-semibold uppercase tracking-[0.22em] text-violet-300">Everything connected</p><h2 className="mt-3 text-3xl font-semibold tracking-tight text-white">More than a chatbot.</h2><p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-slate-500">Every tool works with the same AI settings, model preference and local workspace.</p></div><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{features.map((feature) => { const Icon = feature.icon; return <Card key={feature.title} className="group p-6 transition hover:-translate-y-1 hover:border-violet-400/25 hover:bg-white/[0.06]"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/10 text-violet-300 transition group-hover:bg-violet-500/20"><Icon className="h-5 w-5" /></div><h3 className="mt-5 text-base font-medium text-white">{feature.title}</h3><p className="mt-2 text-sm leading-6 text-slate-500">{feature.text}</p></Card>; })}</div></section>
        <section className="border-t border-white/[0.06] bg-white/[0.02]"><div className="mx-auto flex max-w-7xl flex-col items-center px-5 py-16 text-center sm:px-8"><h2 className="text-3xl font-semibold text-white">Your next chapter starts here.</h2><p className="mt-3 text-sm text-slate-500">Open the workspace and make something useful today.</p><Button size="lg" className="mt-7" onClick={user ? () => onNavigate('home') : onRegister}>Launch LIFEGEN AI<ArrowRight className="h-4 w-4" /></Button><div className="mt-10 flex flex-wrap justify-center gap-5 text-xs text-slate-600"><span className="flex items-center gap-1.5"><Code2 className="h-3.5 w-3.5" />Coding</span><span className="flex items-center gap-1.5"><BookOpen className="h-3.5 w-3.5" />Learning</span><span className="flex items-center gap-1.5"><Languages className="h-3.5 w-3.5" />Translation</span><span className="flex items-center gap-1.5"><Globe2 className="h-3.5 w-3.5" />Research</span></div></div></section>
      </main>
    </div>
  );
}


type AuthPage = 'login' | 'register' | 'forgot' | 'reset';

export function AuthPages({ page, onLoginSuccess, onBackToLanding, onPageChange, onAdminLogin }: { page: AuthPage; onLoginSuccess: (user: AuthUser) => void; onBackToLanding: () => void; onPageChange: (page: AuthPage) => void; onAdminLogin?: () => void }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const isResetFlow = page === 'forgot' || page === 'reset';

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (page === 'login') onLoginSuccess(await loginUser(email, password));
      else if (page === 'register') onLoginSuccess(await registerUser(name, email, password));
      // Email-based reset is not configured on this deployment — shown as guidance, never as a fake success.
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  const titles = {
    login: ['Welcome back', 'Sign in to your LIFEGEN AI workspace.'],
    register: ['Create your workspace', 'Set up your account on the LIFEGEN AI server.'],
    forgot: ['Reset your password', 'How to recover your account in this deployment.'],
    reset: ['Reset your password', 'Email-based reset is not configured here.'],
  }[page];

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#070812] px-4 py-10">
      <div className="absolute left-[-10rem] top-[-10rem] h-[30rem] w-[30rem] rounded-full bg-violet-600/15 blur-[120px]" /><div className="absolute bottom-[-10rem] right-[-10rem] h-[30rem] w-[30rem] rounded-full bg-cyan-500/10 blur-[120px]" />
      <div className="relative w-full max-w-md">
        <button onClick={onBackToLanding} className="mb-6 flex items-center gap-2 text-xs text-slate-500 transition hover:text-white"><ArrowLeft className="h-4 w-4" />Back to home</button>
        <Card className="p-6 sm:p-8">
          <div className="mb-7 flex justify-center"><Brand /></div>
          <div className="text-center"><h1 className="text-2xl font-semibold text-white">{titles[0]}</h1><p className="mt-2 text-sm leading-6 text-slate-500">{titles[1]}</p></div>
          <div className="mt-4"><BackendStatusPill /></div>
          <form onSubmit={submit} className="mt-7 space-y-4">
            {isResetFlow ? (
              <div className="rounded-xl border border-amber-400/15 bg-amber-400/[0.05] p-4 text-xs leading-6 text-amber-200/80">
                <p className="font-semibold text-amber-200">Password reset guidance</p>
                <p className="mt-1">This deployment does not send password-reset emails. If you remember your password, sign in and use Settings → Change password. Otherwise, contact the project owner to recover your account.</p>
              </div>
            ) : (
              <>
                {page === 'register' && <Field label="Full name"><div className="relative"><User className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-600" /><Input value={name} onChange={(event) => setName(event.target.value)} required autoComplete="name" placeholder="Your name" className="pl-10" /></div></Field>}
                <Field label="Email address"><div className="relative"><Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-600" /><Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="email" placeholder="you@example.com" className="pl-10" /></div></Field>
                <Field label="Password" hint={page === 'register' ? 'Use at least 8 characters.' : undefined}><div className="relative"><LockKeyhole className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-600" /><Input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={page === 'register' ? 8 : undefined} autoComplete={page === 'login' ? 'current-password' : 'new-password'} placeholder="••••••••" className="pl-10" /></div></Field>
              </>
            )}
            {error && <div className="rounded-xl border border-rose-400/20 bg-rose-400/[0.07] p-3 text-xs leading-relaxed text-rose-200">{error}</div>}
            {page !== 'forgot' && page !== 'reset' && (
              <Button type="submit" size="lg" className="w-full" loading={loading}>{page === 'login' ? 'Sign in' : 'Create account'}<ArrowRight className="h-4 w-4" /></Button>
            )}
            {isResetFlow && <Button variant="secondary" type="button" size="lg" className="w-full" onClick={() => onPageChange('login')}>Back to sign in</Button>}
          </form>
          <div className="mt-6 space-y-3 text-center text-xs text-slate-500">
            {page === 'login' && <><button onClick={() => onPageChange('forgot')} className="text-violet-300 hover:text-violet-200">Forgot password?</button><p>New to LIFEGEN? <button onClick={() => onPageChange('register')} className="text-violet-300 hover:text-violet-200">Create an account</button></p>{onAdminLogin && <p>Owner? <button onClick={onAdminLogin} className="text-amber-300 hover:text-amber-200">Admin login</button></p>}</>}
            {page === 'register' && <p>Already have an account? <button onClick={() => onPageChange('login')} className="text-violet-300 hover:text-violet-200">Sign in</button></p>}
            {isResetFlow && <button onClick={() => onPageChange('login')} className="text-violet-300 hover:text-violet-200">Back to sign in</button>}
          </div>
          <div className="mt-6 flex items-start gap-2 rounded-xl bg-white/[0.025] p-3 text-[10px] leading-relaxed text-slate-600"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />Accounts are stored on the LIFEGEN AI server with salted, hashed passwords. No password or raw key is kept in the browser. New accounts always get the USER role.</div>
        </Card>
      </div>
    </div>
  );
}
