import { useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight, BarChart3, BookOpen, Bot, BrainCircuit, CalendarDays, CheckCircle2, Clock3, Code2, FileText, Flame, Globe2, History, Languages, Play, Search, Sparkles, TrendingUp, Users } from 'lucide-react';
import type { AIStatus, ChatMessage, DailyTask, HistoryEntry, ModelId, NavView } from '../types/lifegen';
import { AI_MODELS, QUICK_PROMPTS } from '../data/lifegenData';
import { Badge, Button, Card, ProgressBar } from './Primitives';

export function HomeDashboard({
  activeModel,
  onSelectModel,
  onNavigate,
  onQuickPrompt,
  onWatchDemo,
  xpPercent,
  xpLevel,
  messages,
  history,
  tasks,
  aiStatus,
  isOwner,
  onOpenAiStatus,
}: {
  activeModel: ModelId;
  onSelectModel: (model: ModelId) => void;
  onNavigate: (view: NavView) => void;
  onQuickPrompt: (prompt: string) => void;
  onWatchDemo: () => void;
  xpPercent: number;
  xpLevel: number;
  messages: ChatMessage[];
  history: HistoryEntry[];
  tasks: DailyTask[];
  aiStatus: AIStatus | null;
  isOwner: boolean;
  onOpenAiStatus: () => void;
}) {
  const [prompt, setPrompt] = useState('');
  const [now] = useState(() => new Date());
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const completedTasks = tasks.filter((task) => task.completed).length;
  const taskPercent = tasks.length ? Math.round((completedTasks / tasks.length) * 100) : 0;
  const selectedModel = AI_MODELS.find((model) => model.id === activeModel) ?? AI_MODELS[0];
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (prompt.trim()) onQuickPrompt(prompt.trim());
  };
  const actions = [
    { icon: Bot, label: 'AI Chat', description: 'Think through anything', view: 'chat' as NavView, color: 'text-violet-300 bg-violet-500/10' },
    { icon: Code2, label: 'Build with AI', description: 'Generate & preview code', view: 'ai-coding' as NavView, color: 'text-cyan-300 bg-cyan-500/10' },
    { icon: BookOpen, label: 'Study smarter', description: 'Notes, cards & quizzes', view: 'study-assistant' as NavView, color: 'text-amber-300 bg-amber-500/10' },
    { icon: Globe2, label: 'Research', description: 'Explore real sources', view: 'research-assistant' as NavView, color: 'text-emerald-300 bg-emerald-500/10' },
    { icon: Users, label: 'Team Mode', description: 'Seven AI perspectives', view: 'team-mode' as NavView, color: 'text-fuchsia-300 bg-fuchsia-500/10' },
    { icon: BarChart3, label: 'Business Suite', description: 'Manage your records', view: 'business-dashboard' as NavView, color: 'text-rose-300 bg-rose-500/10' },
  ];
  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-gradient-to-br from-violet-600/[0.16] via-[#11142a] to-cyan-500/[0.08] p-5 sm:p-8">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-violet-500/20 blur-[90px]" /><div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-cyan-500/10 blur-[80px]" />
        <div className="relative">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between"><div><div className="flex items-center gap-2"><Badge tone="violet"><Sparkles className="h-3 w-3" />LIFEGEN workspace</Badge><span className="text-xs text-slate-500">{now.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}</span></div><h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">{greeting}. <span className="text-slate-400">What matters today?</span></h1><p className="mt-3 max-w-xl text-sm leading-6 text-slate-400">Your AI workspace for ideas, learning, focused work and business decisions.</p></div><Button variant="secondary" onClick={onWatchDemo}><Play className="h-4 w-4" />Quick tour</Button></div>
          <form onSubmit={submit} className="mt-7 max-w-3xl"><div className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-slate-950/50 p-2 shadow-2xl shadow-black/20 sm:flex-row"><div className="flex flex-1 items-center gap-3 px-3"><Sparkles className="h-5 w-5 shrink-0 text-violet-300" /><input value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="Ask anything or describe what you want to accomplish…" className="h-11 min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-slate-600" /></div><Button type="submit" size="lg" disabled={!prompt.trim()}>Start with AI<ArrowRight className="h-4 w-4" /></Button></div></form>
          <div className="mt-3 flex flex-wrap gap-2">{QUICK_PROMPTS.map((item) => <button key={item} onClick={() => onQuickPrompt(item)} className="rounded-full border border-white/[0.07] bg-white/[0.025] px-3 py-1.5 text-[10px] text-slate-500 transition hover:border-white/15 hover:text-slate-300">{item}</button>)}</div>
          <button onClick={onOpenAiStatus} className="group mt-4 flex w-full max-w-3xl items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.03] px-4 py-2.5 text-left transition hover:bg-white/[0.05]"><span className={`h-2 w-2 shrink-0 rounded-full ${aiStatus?.configured ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-amber-400'}`} /><span className="flex-1 text-xs text-slate-400">{aiStatus?.configured ? `AI running via ${aiStatus.mode}` : 'Free AI running — configure provider keys from the server'}</span><span className="text-[10px] font-medium text-violet-300 transition group-hover:text-violet-200">{isOwner ? 'Admin Dashboard' : 'AI Status'}</span></button>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-4"><div className="flex items-center justify-between"><span className="text-xs text-slate-500">Conversations</span><Bot className="h-4 w-4 text-violet-300" /></div><p className="mt-3 text-2xl font-semibold text-white">{messages.filter((message) => message.role === 'user').length}</p><p className="mt-1 text-[10px] text-slate-600">Messages sent by you</p></Card>
        <Card className="p-4"><div className="flex items-center justify-between"><span className="text-xs text-slate-500">Activities</span><History className="h-4 w-4 text-cyan-300" /></div><p className="mt-3 text-2xl font-semibold text-white">{history.length}</p><p className="mt-1 text-[10px] text-slate-600">Saved AI sessions</p></Card>
        <Card className="p-4"><div className="flex items-center justify-between"><span className="text-xs text-slate-500">Today's tasks</span><CheckCircle2 className="h-4 w-4 text-emerald-300" /></div><p className="mt-3 text-2xl font-semibold text-white">{completedTasks}<span className="text-sm text-slate-600">/{tasks.length}</span></p><ProgressBar value={taskPercent} className="mt-3 h-1" /></Card>
        <Card className="p-4"><div className="flex items-center justify-between"><span className="text-xs text-slate-500">LIFEGEN level</span><Flame className="h-4 w-4 text-amber-300" /></div><p className="mt-3 text-2xl font-semibold text-white">{xpLevel}</p><ProgressBar value={xpPercent} className="mt-3 h-1" /><p className="mt-1.5 text-[9px] text-slate-600">{xpPercent}% to next level</p></Card>
      </section>

      <section><div className="mb-4 flex items-center justify-between"><div><h2 className="text-base font-semibold text-white">Your workspace</h2><p className="mt-1 text-xs text-slate-500">Jump into a real workflow</p></div></div><div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">{actions.map((action) => { const Icon = action.icon; return <button key={action.label} onClick={() => onNavigate(action.view)} className="group rounded-2xl border border-white/[0.07] bg-white/[0.035] p-4 text-left transition hover:-translate-y-0.5 hover:border-violet-400/25 hover:bg-white/[0.06]"><div className={`flex h-10 w-10 items-center justify-center rounded-xl ${action.color}`}><Icon className="h-5 w-5" /></div><p className="mt-4 text-sm font-medium text-slate-200">{action.label}</p><p className="mt-1 text-[10px] leading-relaxed text-slate-600">{action.description}</p><ArrowRight className="mt-3 h-3.5 w-3.5 text-slate-700 transition group-hover:translate-x-1 group-hover:text-violet-300" /></button>; })}</div></section>

      <section className="grid gap-5 xl:grid-cols-[1.2fr_.8fr]">
        <Card className="p-5"><div className="flex items-center justify-between"><div><h2 className="text-sm font-semibold text-white">Active intelligence</h2><p className="mt-1 text-xs text-slate-500">Choose the model that powers your workspace</p></div><Badge tone="violet">{selectedModel.badge}</Badge></div><div className="mt-5 grid gap-3 sm:grid-cols-2">{AI_MODELS.map((model) => <button key={model.id} onClick={() => onSelectModel(model.id)} className={`rounded-2xl border p-4 text-left transition ${activeModel === model.id ? 'border-violet-400/40 bg-violet-500/10 ring-1 ring-violet-400/10' : 'border-white/[0.07] bg-slate-950/20 hover:bg-white/[0.04]'}`}><div className="flex items-start justify-between"><div className={`flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br ${model.gradient}`}><BrainCircuit className="h-4 w-4 text-white" /></div>{activeModel === model.id && <CheckCircle2 className="h-4 w-4 text-violet-300" />}</div><p className="mt-3 text-sm font-medium text-white">{model.name}</p><p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-slate-500">{model.description}</p><div className="mt-3 flex items-center gap-2 text-[9px] text-slate-600"><span>{model.provider}</span><span>·</span><span>{model.speed}</span></div></button>)}</div></Card>
        <div className="space-y-5">
          <Card className="p-5"><div className="flex items-center justify-between"><h2 className="text-sm font-semibold text-white">Recent activity</h2><button onClick={() => onNavigate('history')} className="text-[11px] text-violet-300 hover:text-violet-200">View all</button></div>{history.length ? <div className="mt-4 space-y-3">{history.slice(0, 4).map((entry) => <button key={entry.id} onClick={() => onNavigate('history')} className="flex w-full items-start gap-3 rounded-xl p-2 text-left transition hover:bg-white/[0.035]"><div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/[0.05] text-slate-400"><Clock3 className="h-3.5 w-3.5" /></div><div className="min-w-0"><p className="truncate text-xs font-medium text-slate-300">{entry.title}</p><p className="mt-1 truncate text-[10px] text-slate-600">{entry.toolLabel} · {entry.timestamp}</p></div></button>)}</div> : <div className="py-8 text-center"><History className="mx-auto h-6 w-6 text-slate-700" /><p className="mt-3 text-xs text-slate-500">Your completed AI sessions will appear here.</p></div>}</Card>
          <Card className="p-5"><div className="flex items-center justify-between"><div><h2 className="text-sm font-semibold text-white">Daily focus</h2><p className="mt-1 text-[10px] text-slate-500">A small step still moves you forward.</p></div><CalendarDays className="h-4 w-4 text-violet-300" /></div>{tasks.length ? <div className="mt-4 space-y-2">{tasks.slice(0, 3).map((task) => <div key={task.id} className="flex items-center gap-2 text-xs"><span className={`h-2 w-2 rounded-full ${task.completed ? 'bg-emerald-400' : task.priority === 'high' ? 'bg-rose-400' : 'bg-slate-600'}`} /><span className={`flex-1 truncate ${task.completed ? 'text-slate-600 line-through' : 'text-slate-400'}`}>{task.title}</span><span className="text-[10px] text-slate-600">{task.time}</span></div>)}</div> : <p className="mt-4 text-xs leading-6 text-slate-600">No tasks yet. Add your first priority in Daily Planner.</p>}<Button variant="secondary" size="sm" className="mt-4 w-full" onClick={() => onNavigate('daily-planner')}>Open planner<ArrowRight className="h-3.5 w-3.5" /></Button></Card>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-3"><button onClick={() => onNavigate('self-test-lab')} className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4 text-left hover:bg-white/[0.05]"><FlaskIcon /><div><p className="text-xs font-medium text-slate-300">Self-Test Lab</p><p className="text-[10px] text-slate-600">Generate a real quiz</p></div></button><button onClick={() => onNavigate('world-simulator')} className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4 text-left hover:bg-white/[0.05]"><TrendingUp className="h-5 w-5 text-cyan-300" /><div><p className="text-xs font-medium text-slate-300">World Simulator</p><p className="text-[10px] text-slate-600">Explore future scenarios</p></div></button><button onClick={() => onNavigate('document-reader')} className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4 text-left hover:bg-white/[0.05]"><FileText className="h-5 w-5 text-amber-300" /><div><p className="text-xs font-medium text-slate-300">Document Reader</p><p className="text-[10px] text-slate-600">Chat with PDF and text</p></div></button></section>
      <div className="hidden"><Search /><Languages /></div>
    </div>
  );
}

function FlaskIcon() {
  return <BrainCircuit className="h-5 w-5 text-violet-300" />;
}
