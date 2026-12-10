import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import {
  BarChart3,
  BookOpen,
  Bot,
  Boxes,
  BrainCircuit,
  BriefcaseBusiness,
  CalendarDays,
  ChevronRight,
  CircleDollarSign,
  Code2,
  FileText,
  FlaskConical,
  Globe2,
  History,
  Home,
  KeyRound,
  Languages,
  Layers3,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  Menu,
  ReceiptText,
  Search,
  ShieldCheck,
  Settings,
  ShoppingCart,
  Sparkles,
  Users,
  WalletCards,
  X,
} from 'lucide-react';
import type { AuthUser, NavView } from '../types/lifegen';
import { cn } from '../utils/cn';
import { Badge, Button } from './Primitives';

const navGroups: Array<{
  label: string;
  items: Array<{ id: NavView; label: string; icon: typeof Home; badge?: string }>;
}> = [
  {
    label: 'Workspace',
    items: [
      { id: 'home', label: 'Home', icon: Home },
      { id: 'chat', label: 'AI Chat', icon: Bot, badge: 'AI' },
      { id: 'team-mode', label: 'Team Mode', icon: Users, badge: '7' },
      { id: 'models', label: 'AI Models', icon: Layers3 },
    ],
  },
  {
    label: 'AI Tools',
    items: [
      { id: 'ai-coding', label: 'AI Coding', icon: Code2 },
      { id: 'study-assistant', label: 'Study Assistant', icon: BookOpen },
      { id: 'business-advisor', label: 'Business Advisor', icon: BriefcaseBusiness },
      { id: 'document-reader', label: 'Document Reader', icon: FileText },
      { id: 'ai-translator', label: 'AI Translator', icon: Languages },
      { id: 'research-assistant', label: 'Research Assistant', icon: Globe2 },
      { id: 'daily-planner', label: 'Daily Planner', icon: CalendarDays },
    ],
  },
  {
    label: 'Labs',
    items: [
      { id: 'self-test-lab', label: 'Self-Test Lab', icon: FlaskConical },
      { id: 'world-simulator', label: 'World Simulator', icon: BrainCircuit },
    ],
  },
  {
    label: 'Kisan Business',
    items: [
      { id: 'business-dashboard', label: 'Business Dashboard', icon: LayoutDashboard },
      { id: 'kisan-parties', label: 'Parties', icon: Users },
      { id: 'kisan-transactions', label: 'Transactions', icon: ReceiptText },
      { id: 'kisan-inventory', label: 'Inventory', icon: Boxes },
      { id: 'kisan-sales', label: 'Sales', icon: ShoppingCart },
      { id: 'kisan-purchases', label: 'Purchases', icon: CircleDollarSign },
      { id: 'kisan-payments', label: 'Payments', icon: WalletCards },
      { id: 'kisan-expenses', label: 'Expenses', icon: BarChart3 },
    ],
  },
  {
    label: 'System',
    items: [
      { id: 'history', label: 'History', icon: History },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

const ownerNavGroups: Array<{
  label: string;
  items: Array<{ id: NavView; label: string; icon: typeof Home; badge?: string }>;
}> = [
  {
    label: 'Owner',
    items: [
      { id: 'admin', label: 'Admin Dashboard', icon: ShieldCheck, badge: 'OWNER' },
    ],
  },
];

export function Brand({ onClick, compact = false }: { onClick?: () => void; compact?: boolean }) {
  return (
    <button onClick={onClick} className="flex items-center gap-2.5 text-left" aria-label="LIFEGEN AI home">
      <span className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-violet-600 to-cyan-400 shadow-lg shadow-violet-950/40">
        <span className="absolute inset-[1px] rounded-[11px] bg-[#0b0d19]/80" />
        <Sparkles className="relative h-4.5 w-4.5 text-white" />
      </span>
      {!compact && (
        <span>
          <span className="block text-sm font-bold tracking-[0.14em] text-white">LIFEGEN <span className="text-violet-300">AI</span></span>
          <span className="block text-[9px] uppercase tracking-[0.2em] text-slate-500">Life · Work · Business</span>
        </span>
      )}
    </button>
  );
}

export function TopHeader({
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  onOpenApiModal,
  onNavigate,
  onToggleMobileMenu,
  aiConnected,
  isOwner,
  xpLevel,
  pwaStatus,
  authUser,
  onLogout,
}: {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSearchSubmit: (value: string) => void;
  onOpenApiModal: () => void;
  onNavigate: (view: NavView) => void;
  onToggleMobileMenu: () => void;
  aiConnected: boolean;
  isOwner: boolean;
  xpLevel: number;
  pwaStatus: ReactNode;
  authUser: AuthUser | null;
  onLogout: () => void | Promise<void>;
}) {
  const [profileOpen, setProfileOpen] = useState(false);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (searchQuery.trim()) onSearchSubmit(searchQuery.trim());
  };
  return (
    <header className="sticky top-0 z-50 h-[72px] border-b border-white/[0.07] bg-[#070812]/80 backdrop-blur-2xl">
      <div className="flex h-full items-center gap-3 px-4 sm:px-5 lg:px-6">
        <button onClick={onToggleMobileMenu} className="rounded-xl p-2 text-slate-400 hover:bg-white/5 hover:text-white lg:hidden" aria-label="Open navigation"><Menu className="h-5 w-5" /></button>
        <Brand onClick={() => onNavigate('home')} />
        <form onSubmit={submit} className="mx-auto hidden w-full max-w-xl md:block">
          <div className="group relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 group-focus-within:text-violet-400" />
            <input
              value={searchQuery}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search or ask LIFEGEN anything…"
              className="h-10 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] pl-10 pr-20 text-sm text-slate-200 outline-none transition placeholder:text-slate-600 focus:border-violet-400/40 focus:bg-white/[0.06]"
            />
            <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] text-slate-500">Enter ↵</kbd>
          </div>
        </form>
        <div className="ml-auto flex items-center gap-2">
          {pwaStatus}
          <button onClick={onOpenApiModal} className="hidden h-9 items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 text-xs text-slate-300 transition hover:bg-white/[0.08] sm:flex" title={isOwner ? 'Open Admin Dashboard' : 'AI status'}>
            <span className={cn('h-2 w-2 rounded-full', aiConnected ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-amber-400')} />
            <KeyRound className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">{isOwner ? 'Admin Dashboard' : aiConnected ? 'AI connected' : 'AI status'}</span>
          </button>
          <div className="hidden h-9 items-center gap-1.5 rounded-xl border border-violet-400/15 bg-violet-400/[0.07] px-3 text-xs text-violet-200 sm:flex"><Sparkles className="h-3.5 w-3.5" />Level {xpLevel}</div>
          {authUser ? (
            <div className="relative">
              <button onClick={() => setProfileOpen((open) => !open)} className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-indigo-500 text-sm font-semibold text-white" aria-haspopup="menu" aria-expanded={profileOpen}>{authUser.name.charAt(0).toUpperCase()}</button>
              {profileOpen && (
                <div className="absolute right-0 top-11 w-60 rounded-2xl border border-white/10 bg-[#111426] p-2 shadow-2xl">
                  <div className="border-b border-white/[0.07] px-3 py-2.5">
                    <p className="truncate text-sm font-medium text-white">{authUser.name}</p>
                    <p className="truncate text-xs text-slate-500">{authUser.email}</p>
                    <span className={cn('mt-1.5 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium', isOwner ? 'border-amber-400/30 bg-amber-400/10 text-amber-200' : 'border-white/10 bg-white/5 text-slate-400')}>
                      {isOwner ? 'OWNER ADMIN' : 'USER'}
                    </span>
                  </div>
                  <button onClick={() => { setProfileOpen(false); onNavigate(isOwner ? 'admin' : 'business-dashboard'); }} className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs text-slate-300 hover:bg-white/5">{isOwner ? <ShieldCheck className="h-4 w-4" /> : <LayoutDashboard className="h-4 w-4" />}{isOwner ? 'Admin dashboard' : 'Business dashboard'}</button>
                  {isOwner && <button onClick={() => { setProfileOpen(false); onNavigate('admin'); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs text-slate-300 hover:bg-white/5"><KeyRound className="h-4 w-4" />API provider settings</button>}
                  <button onClick={() => { setProfileOpen(false); onNavigate('settings'); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs text-slate-300 hover:bg-white/5"><Settings className="h-4 w-4" />Settings</button>
                  <button onClick={() => { setProfileOpen(false); void onLogout(); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs text-rose-300 hover:bg-rose-500/10"><LogOut className="h-4 w-4" />Sign out</button>
                </div>
              )}
            </div>
          ) : (
            <Button size="sm" variant="secondary" onClick={() => onNavigate('login')}><LogIn className="h-3.5 w-3.5" /><span className="hidden sm:inline">Sign in</span></Button>
          )}
        </div>
      </div>
    </header>
  );
}

export function Sidebar({
  activeView,
  authUser,
  onNavigate,
  onOpenApiModal,
  aiConnected,
  isOwner,
  mobileOpen,
  onCloseMobile,
}: {
  activeView: NavView;
  authUser: AuthUser | null;
  onNavigate: (view: NavView) => void;
  onOpenApiModal: () => void;
  aiConnected: boolean;
  isOwner: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const navigate = (view: NavView) => {
    onNavigate(view);
    onCloseMobile();
  };
  const content = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-4 py-4 lg:hidden"><Brand /><button onClick={onCloseMobile} className="rounded-lg p-2 text-slate-400 hover:bg-white/5"><X className="h-5 w-5" /></button></div>
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4 lg:py-5">
        {isOwner && ownerNavGroups.map((group) => (
          <div key={group.label}>
            <p className="mb-2 px-3 text-[9px] font-semibold uppercase tracking-[0.22em] text-amber-500/80">{group.label}</p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button key={item.id} onClick={() => navigate(item.id)} className={cn('group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] transition', active ? 'bg-gradient-to-r from-amber-500/20 to-orange-500/10 text-white shadow-sm ring-1 ring-amber-400/20' : 'text-slate-400 hover:bg-white/[0.045] hover:text-slate-100')}>
                    <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-amber-300' : 'text-slate-500 group-hover:text-slate-300')} />
                    <span className="flex-1 truncate">{item.label}</span>
                    {item.badge && <span className={cn('rounded-md px-1.5 py-0.5 text-[9px] font-semibold', active ? 'bg-amber-400/20 text-amber-200' : 'bg-amber-500/10 text-amber-400')}>{item.badge}</span>}
                    {active && <ChevronRight className="h-3.5 w-3.5 text-amber-300" />}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        {navGroups.map((group) => (
          <div key={group.label}>
            <p className="mb-2 px-3 text-[9px] font-semibold uppercase tracking-[0.22em] text-slate-600">{group.label}</p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                const locked = !authUser && group.label === 'Kisan Business';
                return (
                  <button key={item.id} onClick={() => navigate(item.id)} className={cn('group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] transition', active ? 'bg-gradient-to-r from-violet-500/20 to-indigo-500/10 text-white shadow-sm ring-1 ring-violet-400/20' : 'text-slate-400 hover:bg-white/[0.045] hover:text-slate-100')}>
                    <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-violet-300' : 'text-slate-500 group-hover:text-slate-300')} />
                    <span className="flex-1 truncate">{item.label}</span>
                    {item.badge && <span className={cn('rounded-md px-1.5 py-0.5 text-[9px] font-semibold', active ? 'bg-violet-400/20 text-violet-200' : 'bg-white/5 text-slate-500')}>{item.badge}</span>}
                    {locked && <Lock className="h-3 w-3 shrink-0 text-slate-600" />}
                    {active && <ChevronRight className="h-3.5 w-3.5 text-violet-300" />}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="m-3 rounded-2xl border border-white/[0.07] bg-gradient-to-br from-violet-500/[0.09] to-cyan-500/[0.04] p-4">
        <div className="flex items-center justify-between"><Badge tone={aiConnected ? 'green' : 'amber'}>{aiConnected ? 'Connected' : 'Free mode'}</Badge><KeyRound className="h-4 w-4 text-slate-500" /></div>
        <p className="mt-3 text-xs font-medium text-slate-200">{aiConnected ? 'Server AI provider is ready' : 'Free AI is ready to use'}</p>
        <p className="mt-1 text-[10px] leading-relaxed text-slate-500">{isOwner ? 'Manage provider keys from the Admin Dashboard.' : 'Provider keys are managed by the project owner.'}</p>
        {authUser ? (
          <Button variant="secondary" size="sm" className="mt-3 w-full" onClick={() => { onCloseMobile(); onOpenApiModal(); }}>{isOwner ? 'Admin Dashboard' : 'AI Status'}</Button>
        ) : (
          <Button variant="secondary" size="sm" className="mt-3 w-full" onClick={() => { onCloseMobile(); onNavigate('login'); }}><LogIn className="h-3.5 w-3.5" />Sign in to unlock</Button>
        )}
      </div>
    </div>
  );
  return (
    <>
      <aside className="sticky top-[72px] hidden h-[calc(100vh-72px)] w-[250px] shrink-0 border-r border-white/[0.06] bg-[#080a14]/70 lg:block">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onCloseMobile} />
          <aside className="relative h-full w-[280px] border-r border-white/10 bg-[#090b16] shadow-2xl">{content}</aside>
        </div>
      )}
    </>
  );
}
