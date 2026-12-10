import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, ChevronLeft, ChevronRight, KeyRound, Play, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import type { AIStatus, NavView } from '../types/lifegen';
import { Badge, Button, Modal } from './Primitives';

export function AIStatusModal({
  open,
  onClose,
  aiStatus,
  isOwner,
  onOpenAdmin,
}: {
  open: boolean;
  onClose: () => void;
  aiStatus: AIStatus | null;
  isOwner: boolean;
  onOpenAdmin: () => void;
}) {
  const modeLabel = aiStatus?.mode === 'gemini'
    ? 'Google Gemini'
    : aiStatus?.mode === 'openrouter'
      ? 'OpenRouter'
      : aiStatus?.mode === 'custom'
        ? 'Custom API'
        : 'Free AI';
  const configured = Boolean(aiStatus?.configured);
  return (
    <Modal open={open} onClose={onClose} title={isOwner ? 'AI status & admin' : 'AI connection status'} description={isOwner ? 'Server-side AI configuration. Raw keys are never shown here — manage them in the Admin Dashboard.' : 'Your AI features are routed through the secured server. Provider keys are managed by the project owner — never in this browser.'} maxWidth="max-w-xl">
      <div className="space-y-5">
        <div className="flex items-start gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
          <div>
            <p className="text-sm font-medium text-white">{configured ? 'AI provider connected' : 'Free AI enabled'}</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              {configured
                ? `Requests are handled by the ${modeLabel} provider on the server.`
                : 'No paid provider is configured on the server. Requests fall back to the free AI engine. The owner can configure provider keys from the Admin Dashboard.'}
            </p>
          </div>
        </div>
        {aiStatus?.providers?.length ? (
          <div className="flex flex-wrap gap-2">
            {aiStatus.providers.map((provider) => (
              <Badge key={provider.provider} tone="green">{provider.provider}{provider.maskSuffix ? ` ••••${provider.maskSuffix}` : ''}</Badge>
            ))}
          </div>
        ) : null}
        <div className="rounded-2xl border border-white/[0.06] p-4 text-xs leading-6 text-slate-500">
          <p className="font-medium text-slate-300">How it works</p>
          <p className="mt-2">The browser never holds or displays raw provider keys. Requests are sent to the secured backend after signing in; the server reads stored, encrypted provider keys and performs the AI call.</p>
        </div>
        <div className="flex justify-end gap-2 border-t border-white/[0.07] pt-4">
          <Button variant="ghost" onClick={onClose}>Close</Button>
          {isOwner ? (
            <Button onClick={onOpenAdmin}><KeyRound className="h-4 w-4" />Open Admin Dashboard</Button>
          ) : (
            <Button variant="secondary" onClick={onClose}>Got it</Button>
          )}
        </div>
      </div>
    </Modal>
  );
}

const demoSteps = [
  { icon: Sparkles, title: 'Ask anything', text: 'Start with a goal, attach a text document, enable live context and choose your preferred model.', action: 'Open AI Chat', view: 'chat' as NavView },
  { icon: Zap, title: 'Bring seven minds together', text: 'Team Mode sends your goal to specialist agents, then combines their work into one final plan.', action: 'Try Team Mode', view: 'team-mode' as NavView },
  { icon: Play, title: 'Turn answers into work', text: 'Generate and preview code, create quizzes, translate, research real sources, and plan your day.', action: 'Explore AI Coding', view: 'ai-coding' as NavView },
  { icon: CheckCircle2, title: 'Run your business', text: 'Manage parties, stock, sales, purchases, payments and expenses. Every dashboard number comes from your records.', action: 'Open Business Suite', view: 'business-dashboard' as NavView },
];

export function WatchDemoModal({ open, onClose, onNavigate }: { open: boolean; onClose: () => void; onNavigate: (view: NavView) => void }) {
  const [step, setStep] = useState(0);
  useEffect(() => { if (open) setStep(0); }, [open]);
  const current = demoSteps[step];
  const Icon = current.icon;
  return (
    <Modal open={open} onClose={onClose} title="See LIFEGEN in action" description="A quick interactive tour of the real workflows in your workspace." maxWidth="max-w-xl">
      <div className="text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500/20 to-cyan-500/20 text-violet-300 ring-1 ring-violet-400/20"><Icon className="h-7 w-7" /></div>
        <Badge className="mt-5">Step {step + 1} of {demoSteps.length}</Badge>
        <h3 className="mt-4 text-xl font-semibold text-white">{current.title}</h3>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-400">{current.text}</p>
        <Button className="mt-6" onClick={() => { onNavigate(current.view); onClose(); }}>{current.action}<ArrowRight className="h-4 w-4" /></Button>
        <div className="mt-7 flex items-center justify-between border-t border-white/[0.07] pt-4">
          <Button variant="ghost" size="sm" disabled={step === 0} onClick={() => setStep((value) => value - 1)}><ChevronLeft className="h-4 w-4" />Back</Button>
          <div className="flex gap-1.5">{demoSteps.map((_, index) => <button key={index} onClick={() => setStep(index)} className={`h-1.5 rounded-full transition-all ${index === step ? 'w-6 bg-violet-400' : 'w-1.5 bg-white/15'}`} aria-label={`Go to step ${index + 1}`} />)}</div>
          <Button variant="ghost" size="sm" disabled={step === demoSteps.length - 1} onClick={() => setStep((value) => value + 1)}>Next<ChevronRight className="h-4 w-4" /></Button>
        </div>
      </div>
    </Modal>
  );
}
