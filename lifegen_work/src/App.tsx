import { useCallback, useEffect, useState } from 'react';
import { TopHeader, Sidebar } from './components/Layout';
import { HomeDashboard } from './components/HomeDashboard';
import { AIChatView } from './components/AIChatView';
import { TeamModeView, SelfTestLabView, WorldSimulatorView } from './components/AdvancedViews';
import { BusinessDashboard, BusinessSuiteView } from './components/Business';
import { LandingPage, AuthPages } from './components/LandingAuth';
import { AIStatusModal, WatchDemoModal } from './components/Modals';
import { AdminDashboardView } from './components/AdminDashboard';
import { OwnerSetupPage } from './components/OwnerSetupPage';
import { AdminLogin } from './components/AdminLogin';
import { Lock } from 'lucide-react';
import { Button, Card } from './components/Primitives';
import { PwaBanner, PwaStatusPill } from './components/PwaInstall';
import { usePwa, getInitialViewFromUrl, wasInstallBannerDismissed } from './hooks/usePwa';
import {
  AllModelsView,
  AICodingView,
  StudyAssistantView,
  BusinessAdvisorView,
  DocumentReaderView,
  ResearchAssistantView,
  DailyPlannerView,
  SettingsView,
  HistoryView,
} from './components/ToolWorkspaces';
import { AITranslatorView } from './components/TranslatorView';
import { AI_MODELS, INITIAL_TASKS } from './data/lifegenData';
import { askAI, fetchAIStatus } from './services/aiService';
import { getCurrentUser, logoutUser } from './services/authService';
import { loadStored } from './utils/storage';
import {
  AIStatus,
  ApiSettings,
  AuthUser,
  ChatLanguage,
  ChatMessage,
  DailyTask,
  HistoryEntry,
  ModelId,
  NavView,
} from './types/lifegen';

const VALID_MODEL_IDS = new Set<ModelId>(AI_MODELS.map((model) => model.id));
const VALID_VIEW_IDS: readonly string[] = [
  'home', 'chat', 'team-mode', 'self-test-lab', 'world-simulator', 'models',
  'ai-coding', 'study-assistant', 'business-advisor', 'document-reader',
  'ai-translator', 'research-assistant', 'daily-planner', 'settings', 'history',
  'landing', 'login', 'register', 'forgot', 'reset', 'owner-setup', 'business-dashboard',
  'kisan-parties', 'kisan-transactions', 'kisan-inventory', 'kisan-sales',
  'kisan-purchases', 'kisan-payments', 'kisan-expenses', 'admin',
];

const DEFAULT_API_SETTINGS: ApiSettings = {
  customMemory: '',
  temperature: 0.7,
};

const BUSINESS_MODULES = ['kisan-parties', 'kisan-transactions', 'kisan-inventory', 'kisan-sales', 'kisan-purchases', 'kisan-payments', 'kisan-expenses'] as const;
const PUBLIC_AI_VIEWS = new Set<NavView>([
  'landing', 'home', 'chat', 'team-mode', 'world-simulator', 'research-assistant', 'models',
  'login', 'register', 'forgot', 'reset', 'owner-setup', 'admin-login',
]);
const AUTH_PAGES = new Set<NavView>(['landing', 'login', 'register', 'forgot', 'reset', 'owner-setup', 'admin-login']);

function AuthGate({ view, onLogin, onRegister, onExplore }: {
  view: NavView;
  onLogin: () => void;
  onRegister: () => void;
  onExplore: () => void;
}) {
  const isBusiness =
    view === 'business-dashboard' || (BUSINESS_MODULES as readonly string[]).includes(view);
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#070812] px-4 py-10">
      <div className="absolute left-[-10rem] top-[-10rem] h-[30rem] w-[30rem] rounded-full bg-violet-600/15 blur-[120px]" />
      <div className="absolute bottom-[-10rem] right-[-10rem] h-[30rem] w-[30rem] rounded-full bg-cyan-500/10 blur-[120px]" />
      <Card className="relative w-full max-w-md p-6 text-center sm:p-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-500/10 text-violet-300">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="mt-5 text-xl font-semibold text-white">
          {isBusiness ? 'Business Suite needs sign-in' : 'Sign in required'}
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          {isBusiness
            ? 'Customers, suppliers, sales, purchases, payments, inventory and expenses are private to your shop. Sign in to access your records.'
            : 'This workspace needs an account. Public AI (chat, research, team, simulator) stays free without login.'}
        </p>
        <div className="mt-6 space-y-2">
          <Button size="lg" className="w-full" onClick={onLogin}>Sign in</Button>
          <Button size="lg" variant="secondary" className="w-full" onClick={onRegister}>Create account</Button>
          <Button size="lg" variant="ghost" className="w-full" onClick={onExplore}>Explore public AI instead</Button>
        </div>
      </Card>
    </div>
  );
}

export function App() {
  const [activeView, setActiveView] = useState<NavView>(() => {
    const fromUrl = getInitialViewFromUrl(VALID_VIEW_IDS);
    return (fromUrl as NavView) || 'home';
  });
  const [activeModel, setActiveModel] = useState<ModelId>(() => {
    const saved = loadStored<ModelId>('lifegen_model_v2', 'lifegen-core');
    return VALID_MODEL_IDS.has(saved) ? saved : 'lifegen-core';
  });
  const [chatLanguage, setChatLanguage] = useState<ChatLanguage>('auto');
  const [liveSearchEnabled, setLiveSearchEnabled] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [aiStatus, setAiStatus] = useState<AIStatus | null>(null);
  // Non-secret client preferences (custom memory + temperature only)
  const [apiSettings, setApiSettings] = useState<ApiSettings>(() => {
    const saved = loadStored<Partial<ApiSettings>>('lifegen_local_prefs', {});
    return {
      customMemory: saved.customMemory ?? '',
      temperature: typeof saved.temperature === 'number' && saved.temperature >= 0 && saved.temperature <= 2 ? saved.temperature : 0.7,
    };
  });
  const [showAiModal, setShowAiModal] = useState(false);
  const [showDemoModal, setShowDemoModal] = useState(false);

  const {
    serviceWorkerReady,
    updateReady,
    canInstall,
    isInstalled: pwaInstalled,
    isOnline: pwaOnline,
    version: pwaVersion,
    promptInstall,
    applyUpdate,
  } = usePwa();
  const [showInstallBanner, setShowInstallBanner] = useState(() => !wasInstallBannerDismissed());
  const [xpPoints, setXpPoints] = useState<number>(() => loadStored<number>('lifegen_xp', 25));
  const xpLevel = Math.floor(xpPoints / 100) + 1;
  const xpPercent = xpPoints % 100 === 0 && xpPoints > 0 ? 100 : xpPoints % 100;
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadStored<ChatMessage[]>('lifegen_messages', []));
  const [isGenerating, setIsGenerating] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadStored<HistoryEntry[]>('lifegen_history', []));
  const [tasks, setTasks] = useState<DailyTask[]>(() => loadStored<DailyTask[]>('lifegen_tasks', INITIAL_TASKS));

  /* Refresh session on mount (the cookie is the source of truth) */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const user = await getCurrentUser();
      if (cancelled) return;
      setAuthUser(user);
      setAiStatus(await fetchAIStatus());
      setAuthChecked(true);
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('lifegen_model_v2', JSON.stringify(activeModel));
      localStorage.setItem('lifegen_local_prefs', JSON.stringify({ customMemory: apiSettings.customMemory, temperature: apiSettings.temperature }));
      localStorage.setItem('lifegen_xp', JSON.stringify(xpPoints));
      localStorage.setItem('lifegen_messages', JSON.stringify(messages.slice(-40)));
      localStorage.setItem('lifegen_history', JSON.stringify(history.slice(0, 80)));
      localStorage.setItem('lifegen_tasks', JSON.stringify(tasks));
    } catch {
      // Storage can be unavailable in private/restricted contexts.
    }
  }, [activeModel, apiSettings, xpPoints, messages, history, tasks]);

  // Legacy localStorage auth keys from the earlier client-only build are never
  // read or trusted anymore. They are left in place for inspection but expired.

  /* Non-writable protected view guard */
  const effectiveView = (() => {
    if (!authChecked) return 'home';
    return activeView;
  })();

  useEffect(() => {
    if (!authChecked) return;
    if (effectiveView === 'admin') {
      if (!authUser) { setActiveView('admin-login'); return; }
      if (authUser.role !== 'OWNER_ADMIN') { setActiveView('home'); return; }
    }
    if (effectiveView === 'owner-setup' && authUser) { setActiveView('home'); return; }
  }, [authUser, authChecked, effectiveView]);

  useEffect(() => {
    const titles: Partial<Record<NavView, string>> = {
      home: 'LIFEGEN AI — Life, Business & Intelligence',
      chat: 'AI Chat · LIFEGEN AI',
      'team-mode': 'Team Mode · LIFEGEN AI',
      'business-dashboard': 'Business Dashboard · LIFEGEN AI',
      admin: 'Admin Dashboard · LIFEGEN AI',
      settings: 'Settings · LIFEGEN AI',
    };
    document.title = titles[activeView] || `${activeView.replace(/-/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())} · LIFEGEN AI`;
  }, [activeView]);

  const isOwner = authUser?.role === 'OWNER_ADMIN';
  const aiConnected = aiStatus?.configured ?? false;

  const awardXp = useCallback((amount = 15) => setXpPoints((previous) => previous + amount), []);

  const addHistoryEntry = useCallback((entry: Omit<HistoryEntry, 'id' | 'timestamp'>) => {
    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setHistory((previous) => [
      {
        ...entry,
        id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: `Today, ${now}`,
      },
      ...previous,
    ]);
  }, []);

  const handleSendMessage = useCallback(async (
    content: string,
    attachmentName?: string,
    attachmentText?: string,
  ) => {
    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMessage: ChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      content,
      timestamp: now,
      attachmentName,
    };
    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setIsGenerating(true);
    const chosenModel = activeModel;
    const modelLabel = AI_MODELS.find((model) => model.id === chosenModel)?.name ?? 'LIFEGEN Core';
    const apiMessages = nextMessages.slice(-10).map((message, index, array) => {
      if (index === array.length - 1 && attachmentText) {
        return {
          role: message.role as 'user' | 'assistant' | 'system',
          content: `${message.content}\n\n[Attached File: ${attachmentName}]\n${attachmentText.slice(0, 50000)}`,
        };
      }
      return { role: message.role as 'user' | 'assistant' | 'system', content: message.content };
    });
    try {
      const result = await askAI({
        messages: apiMessages,
        modelId: chosenModel,
        language: chatLanguage,
        temperature: apiSettings.temperature,
        memory: apiSettings.customMemory,
        liveSearchEnabled,
      });
      const assistantMessage: ChatMessage = {
        id: `msg-a-${Date.now()}`,
        role: 'assistant',
        content: result.text,
        modelId: chosenModel,
        sourceBadge: result.sourceBadge,
        citations: result.citations,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((previous) => [...previous, assistantMessage]);
      awardXp(15);
      addHistoryEntry({
        title: content.length > 58 ? `${content.slice(0, 58)}…` : content,
        tool: 'chat',
        toolLabel: 'AI Chat',
        modelName: modelLabel,
        preview: result.text.replace(/[#*`>]/g, '').slice(0, 130),
      });
    } catch (error) {
      const errorText = error instanceof Error ? error.message : 'Could not reach LIFEGEN AI right now. Please try again.';
      setMessages((previous) => [
        ...previous,
        {
          id: `msg-err-${Date.now()}`,
          role: 'assistant',
          content: `⚠️ **Request failed:** ${errorText}`,
          modelId: chosenModel,
          sourceBadge: 'LIFEGEN AI Notice',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setIsGenerating(false);
    }
  }, [messages, activeModel, chatLanguage, liveSearchEnabled, apiSettings, awardXp, addHistoryEntry]);

  const handleQuickPrompt = useCallback((prompt: string) => {
    setActiveView('chat');
    void handleSendMessage(prompt);
  }, [handleSendMessage]);

  const handleGlobalSearchSubmit = (query: string) => {
    const q = query.toLowerCase();
    setSearchQuery('');
    if (q.includes('team') || q.includes('7 ai')) return setActiveView('team-mode');
    if (q.includes('code') || q.includes('website') || q.includes('html')) return setActiveView('ai-coding');
    if (q.includes('study') || q.includes('quiz') || q.includes('notes')) return setActiveView('study-assistant');
    if (q.includes('translate')) return setActiveView('ai-translator');
    if (q.includes('research') || q.includes('wiki')) return setActiveView('research-assistant');
    if (q.includes('plan my day') || q.includes('task') || q.includes('timer')) return setActiveView('daily-planner');
    if (q.includes('sale')) return setActiveView('kisan-sales');
    if (q.includes('purchase')) return setActiveView('kisan-purchases');
    if (q.includes('inventory') || q.includes('stock')) return setActiveView('kisan-inventory');
    if (q.includes('party') || q.includes('customer') || q.includes('supplier')) return setActiveView('kisan-parties');
    if (q.includes('expense')) return setActiveView('kisan-expenses');
    if (q.includes('business')) return setActiveView('business-dashboard');
    handleQuickPrompt(query);
  };

  const handleResetAllData = () => {
    try {
      const authRemoved = ['lifegen_users_v1', 'lifegen_auth_user_v1', 'lifegen_session_gemini_key', 'lifegen_session_openrouter_key', 'lifegen_gemini_settings'];
      authRemoved.forEach((key) => { try { localStorage.removeItem(key); } catch { /* ignore */ } });
      ['lifegen_messages', 'lifegen_history', 'lifegen_tasks', 'lifegen_xp', 'lifegen_local_prefs', 'lifegen_business_v1'].forEach((key) => { try { localStorage.removeItem(key); } catch { /* ignore */ } });
    } catch {
      // Ignore restricted storage.
    }
    setMessages([]);
    setHistory([]);
    setTasks(INITIAL_TASKS);
    setXpPoints(25);
    setApiSettings(DEFAULT_API_SETTINGS);
    setActiveView('home');
  };

  const handleLogout = async () => {
    try {
      await logoutUser();
    } catch {
      // Session cookie may already be gone; continue.
    }
    setAuthUser(null);
    setAiStatus(null);
    setActiveView('landing');
  };

  const handleAuthSuccess = async (user: AuthUser) => {
    setAuthUser(user);
    setAiStatus(await fetchAIStatus());
    setActiveView('home');
  };

  const pwaBanner = showInstallBanner ? (
    <PwaBanner
      canInstall={canInstall}
      isInstalled={pwaInstalled}
      updateReady={updateReady}
      isOnline={pwaOnline}
      version={pwaVersion}
      promptInstall={promptInstall}
      applyUpdate={applyUpdate}
      onDismissStorage={() => setShowInstallBanner(false)}
    />
  ) : null;

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#070812]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-violet-400/30 border-t-violet-400" />
          <p className="text-xs text-slate-600">Verifying your session…</p>
        </div>
      </div>
    );
  }

  const isPublicAi = PUBLIC_AI_VIEWS.has(activeView);

  if (!authUser && !isPublicAi) {
    return (
      <>
        {pwaBanner}
        <AuthGate
          view={activeView}
          onLogin={() => setActiveView('login')}
          onRegister={() => setActiveView('register')}
          onExplore={() => setActiveView('home')}
        />
      </>
    );
  }

  if (!authUser && AUTH_PAGES.has(activeView)) {
    return (
      <>
        {pwaBanner}
        {activeView === 'landing' ? (
          <LandingPage
            user={null}
            onLogin={() => setActiveView('login')}
            onRegister={() => setActiveView('register')}
            onNavigate={(view) => setActiveView(view)}
          />
        ) : activeView === 'owner-setup' ? (
          <OwnerSetupPage
            onBackToLanding={() => setActiveView('landing')}
            onOwnerReady={(user) => { void handleAuthSuccess(user); }}
          />
        ) : activeView === 'admin-login' ? (
          <AdminLogin
            onLoginSuccess={(user) => {
              setAuthUser(user);
              setActiveView('admin');
              void fetchAIStatus().then((status) => setAiStatus(status));
            }}
            onBack={() => setActiveView('landing')}
            onOwnerSetup={() => setActiveView('owner-setup')}
            onNavigate={setActiveView}
          />
        ) : (
          <AuthPages
            page={activeView as 'login' | 'register' | 'forgot' | 'reset'}
            onLoginSuccess={handleAuthSuccess}
            onBackToLanding={() => setActiveView('landing')}
            onPageChange={(page) => setActiveView(page)}
            onAdminLogin={() => setActiveView('admin-login')}
          />
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#070812] text-slate-100">
      <div className="starfield-overlay pointer-events-none fixed inset-0 z-0" />
      <div className="pointer-events-none fixed left-[-12rem] top-20 z-0 h-[30rem] w-[30rem] rounded-full bg-violet-600/[0.07] blur-[120px]" />
      <div className="pointer-events-none fixed bottom-[-10rem] right-[-10rem] z-0 h-[28rem] w-[28rem] rounded-full bg-cyan-500/[0.05] blur-[120px]" />
      {pwaBanner}
      <div className="relative z-10">
        <TopHeader
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSearchSubmit={handleGlobalSearchSubmit}
          onOpenApiModal={() => isOwner ? setActiveView('admin') : setShowAiModal(true)}
          onNavigate={setActiveView}
          onToggleMobileMenu={() => setMobileMenuOpen((open) => !open)}
          aiConnected={aiConnected}
          isOwner={isOwner}
          xpLevel={xpLevel}
          pwaStatus={<PwaStatusPill isInstalled={pwaInstalled} serviceWorkerReady={serviceWorkerReady} isOnline={pwaOnline} version={pwaVersion} />}
          authUser={authUser}
          onLogout={handleLogout}
        />
        <div className="flex min-h-[calc(100vh-72px)]">
          <Sidebar
            activeView={activeView}
            authUser={authUser}
            onNavigate={setActiveView}
            onOpenApiModal={() => isOwner ? setActiveView('admin') : setShowAiModal(true)}
            aiConnected={aiConnected}
            isOwner={isOwner}
            mobileOpen={mobileMenuOpen}
            onCloseMobile={() => setMobileMenuOpen(false)}
          />
          <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 sm:py-6 xl:px-8">
            <div className="mx-auto w-full max-w-[1440px]">
              {activeView === 'home' && (
                <HomeDashboard
                  activeModel={activeModel}
                  onSelectModel={setActiveModel}
                  onNavigate={setActiveView}
                  onQuickPrompt={handleQuickPrompt}
                  onWatchDemo={() => setShowDemoModal(true)}
                  xpPercent={xpPercent}
                  xpLevel={xpLevel}
                  messages={messages}
                  history={history}
                  tasks={tasks}
                  aiStatus={aiStatus}
                  isOwner={isOwner}
                  onOpenAiStatus={() => isOwner ? setActiveView('admin') : setShowAiModal(true)}
                />
              )}
              {activeView === 'chat' && (
                <AIChatView
                  messages={messages}
                  activeModel={activeModel}
                  chatLanguage={chatLanguage}
                  liveSearchEnabled={liveSearchEnabled}
                  aiConnected={aiConnected}
                  isOwner={isOwner}
                  isGenerating={isGenerating}
                  onSelectModel={setActiveModel}
                  onChangeLanguage={setChatLanguage}
                  onToggleLiveSearch={() => setLiveSearchEnabled((value) => !value)}
                  onSendMessage={handleSendMessage}
                  onClearChat={() => setMessages([])}
                  onOpenApiModal={() => isOwner ? setActiveView('admin') : setShowAiModal(true)}
                />
              )}
              {activeView === 'team-mode' && <TeamModeView apiSettings={apiSettings} chatLanguage={chatLanguage} onOpenApiModal={() => isOwner ? setActiveView('admin') : setShowAiModal(true)} onAwardXp={() => awardXp(25)} />}
              {authUser && activeView === 'self-test-lab' && <SelfTestLabView apiSettings={apiSettings} onAwardXp={() => awardXp(20)} />}
              {activeView === 'world-simulator' && <WorldSimulatorView apiSettings={apiSettings} onAwardXp={() => awardXp(20)} />}
              {activeView === 'models' && <AllModelsView activeModel={activeModel} onSelectAndChat={(id) => { setActiveModel(id); setActiveView('chat'); }} />}
              {authUser && activeView === 'ai-coding' && <AICodingView apiSettings={apiSettings} onAwardXp={() => awardXp(20)} />}
              {authUser && activeView === 'study-assistant' && <StudyAssistantView apiSettings={apiSettings} onAwardXp={() => awardXp(15)} />}
              {authUser && activeView === 'business-advisor' && <BusinessAdvisorView apiSettings={apiSettings} onAwardXp={() => awardXp(15)} />}
              {authUser && activeView === 'document-reader' && <DocumentReaderView apiSettings={apiSettings} onAwardXp={() => awardXp(15)} />}
              {authUser && activeView === 'ai-translator' && <AITranslatorView apiSettings={apiSettings} onAwardXp={() => awardXp(10)} onOpenApiModal={() => isOwner ? setActiveView('admin') : setShowAiModal(true)} />}
              {activeView === 'research-assistant' && <ResearchAssistantView apiSettings={apiSettings} onAwardXp={() => awardXp(15)} />}
              {authUser && activeView === 'daily-planner' && (
                <DailyPlannerView
                  tasks={tasks}
                  apiSettings={apiSettings}
                  onAwardXp={() => awardXp(10)}
                  onAddTask={(title, time, priority) => {
                    setTasks((previous) => [{ id: `task-${Date.now()}`, title, time, priority, completed: false }, ...previous]);
                    awardXp(10);
                  }}
                  onToggleTask={(id) => setTasks((previous) => previous.map((task) => task.id === id ? { ...task, completed: !task.completed } : task))}
                  onDeleteTask={(id) => setTasks((previous) => previous.filter((task) => task.id !== id))}
                />
              )}
              {authUser && BUSINESS_MODULES.includes(activeView as typeof BUSINESS_MODULES[number]) && <BusinessSuiteView module={activeView as typeof BUSINESS_MODULES[number]} onNavigate={setActiveView} />}
              {authUser && activeView === 'business-dashboard' && <BusinessDashboard apiSettings={apiSettings} onNavigate={setActiveView} />}
              {authUser && activeView === 'admin' && isOwner && <AdminDashboardView onRefreshStatus={async () => setAiStatus(await fetchAIStatus())} onNavigate={setActiveView} />}
              {authUser && activeView === 'settings' && (
                <SettingsView
                  activeModel={activeModel}
                  apiSettings={apiSettings}
                  onSelectModel={setActiveModel}
                  onSaveApiSettings={setApiSettings}
                  onResetAllData={handleResetAllData}
                  onOpenServerDocs={() => window.open('/api-keys-setup', '_blank', 'noopener,noreferrer')}
                  onOpenApiModal={() => isOwner ? setActiveView('admin') : setShowAiModal(true)}
                  pwaInstalled={pwaInstalled}
                  pwaOnline={pwaOnline}
                  pwaVersion={pwaVersion}
                  isOwner={isOwner}
                  aiStatus={aiStatus}
                />
              )}
              {authUser && activeView === 'history' && (
                <HistoryView
                  entries={history}
                  onDeleteEntry={(id) => setHistory((previous) => previous.filter((entry) => entry.id !== id))}
                  onClearHistory={() => setHistory([])}
                  onNavigate={setActiveView}
                />
              )}
            </div>
          </main>
        </div>
      </div>
      <AIStatusModal open={showAiModal} onClose={() => setShowAiModal(false)} aiStatus={aiStatus} isOwner={isOwner} onOpenAdmin={() => { setShowAiModal(false); setActiveView('admin'); }} />
      <WatchDemoModal open={showDemoModal} onClose={() => setShowDemoModal(false)} onNavigate={setActiveView} />
    </div>
  );
}

export default App;
