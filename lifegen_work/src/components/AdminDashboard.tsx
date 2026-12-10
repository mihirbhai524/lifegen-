import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertTriangle,
  Check,
  CircleDollarSign,
  Globe2,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Users,
  WalletCards,
  Zap,
} from 'lucide-react';
import type { NavView } from '../types/lifegen';
import { apiFetch } from '../services/api';
import { Badge, Button, Card, Field, Input, PageHeader, StatCard } from './Primitives';

interface ProviderStatusRow {
  configured: boolean;
  maskSuffix?: string | null;
  updatedAt?: string | null;
  endpoint?: string;
  model?: string;
}

interface AdminSummary {
  ownerSetupCompleted: boolean;
  userCount: number;
  ownerCount: number;
  activeSessions: number;
}

async function adminFetch<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  return apiFetch<T>(path, init);
}

export function AdminDashboardView({ onRefreshStatus }: { onRefreshStatus?: () => void | Promise<void>; onNavigate?: (view: NavView) => void }) {
  const [providers, setProviders] = useState<Record<string, ProviderStatusRow | null>>({ gemini: null, openrouter: null, custom: null });
  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const [testing, setTesting] = useState<Record<string, boolean>>({});
  const [keyDraft, setKeyDraft] = useState<Record<string, string>>({});
  const [customDraft, setCustomDraft] = useState({ endpoint: '', model: '', key: '' });
  const [feedback, setFeedback] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [providersData, summaryData] = await Promise.all([
        adminFetch('/api/admin/providers'),
        adminFetch('/api/admin/summary'),
      ]);
      setProviders(providersData.providers || {});
      setSummary(summaryData);
    } catch (error2) {
      if (error2 instanceof Error) setError(`Could not load admin data: ${error2.message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const saveProvider = async (provider: 'gemini' | 'openrouter') => {
    const key = (keyDraft[provider] ?? '').trim();
    if (!key) {
      setError('Please provide a provider key first — keys are never sent back to the browser.');
      return;
    }
    setSaving((previous) => ({ ...previous, [provider]: true }));
    setError('');
    try {
      await adminFetch(`/api/admin/providers/${provider}/key`, { method: 'PUT', body: JSON.stringify({ key }) });
      setKeyDraft((previous) => ({ ...previous, [provider]: '' }));
      setFeedback(`${provider === 'gemini' ? 'Gemini' : 'OpenRouter'} key saved — stored server-side, encrypted at rest.`);
      await refresh();
      if (onRefreshStatus) await onRefreshStatus();
    } catch (error2) {
      setError(error2 instanceof Error ? error2.message : 'Could not save the key.');
    } finally {
      setSaving((previous) => ({ ...previous, [provider]: false }));
    }
  };

  const saveCustom = async (event: FormEvent) => {
    event.preventDefault();
    if (!customDraft.endpoint.trim()) {
      setError('Custom endpoint is required.');
      return;
    }
    setSaving((previous) => ({ ...previous, custom: true }));
    setError('');
    try {
      await adminFetch('/api/admin/providers/custom/key', {
        method: 'PUT',
        body: JSON.stringify({ endpoint: customDraft.endpoint.trim(), model: customDraft.model.trim() || 'default', key: customDraft.key.trim() }),
      });
      setFeedback('Custom provider saved server-side.');
      setCustomDraft({ endpoint: '', model: '', key: '' });
      await refresh();
      if (onRefreshStatus) await onRefreshStatus();
    } catch (error2) {
      setError(error2 instanceof Error ? error2.message : 'Could not save custom provider.');
    } finally {
      setSaving((previous) => ({ ...previous, custom: false }));
    }
  };

  const testProvider = async (provider: 'gemini' | 'openrouter' | 'custom') => {
    setTesting((previous) => ({ ...previous, [provider]: true }));
    setError('');
    try {
      const result = await adminFetch(`/api/admin/providers/${provider}/test`, { method: 'POST' });
      if (result.ok) setFeedback(`${provider === 'gemini' ? 'Gemini' : provider === 'openrouter' ? 'OpenRouter' : 'Custom'} connection successful — ${result.detail}`);
      else setError(`${provider}: ${result.detail}`);
    } catch (error2) {
      setError(error2 instanceof Error ? error2.message : `Could not test ${provider}.`);
    } finally {
      setTesting((previous) => ({ ...previous, [provider]: false }));
    }
  };

  const removeProvider = async (provider: 'gemini' | 'openrouter' | 'custom') => {
    if (!window.confirm(`Remove the ${provider} provider key? AI routing will fall back to another configured provider (or free AI).`)) return;
    setSaving((previous) => ({ ...previous, [provider]: true }));
    setError('');
    try {
      await adminFetch(`/api/admin/providers/${provider}/key`, { method: 'DELETE' });
      setFeedback(`${provider} provider key removed.`);
      await refresh();
      if (onRefreshStatus) await onRefreshStatus();
    } catch (error2) {
      setError(error2 instanceof Error ? error2.message : 'Could not remove the key.');
    } finally {
      setSaving((previous) => ({ ...previous, [provider]: false }));
    }
  };

  const providerLabels: Record<string, { title: string; icon: typeof KeyRound; description: string; placeholder: string }> = {
    gemini: { title: 'Google Gemini', icon: Globe2, description: 'Direct Google Gemini API. Used by the "Gemini Flash/Pro" model routes.', placeholder: 'AIza…' },
    openrouter: { title: 'OpenRouter', icon: Zap, description: 'Multi-model routing through OpenRouter. Used by the "OpenRouter Auto" model route.', placeholder: 'sk-or-…' },
    custom: { title: 'Custom provider', icon: CircleDollarSign, description: 'Any OpenAI-compatible /chat/completions endpoint.', placeholder: 'secret token (optional)' },
  };

  return (
    <div>
      <PageHeader
        eyebrow="Owner control"
        title="Admin Dashboard"
        description="Owner-only server configuration. API keys are never sent back to the browser — they are stored server-side, encrypted at rest."
        actions={<Button variant="secondary" size="sm" onClick={() => void refresh()} loading={loading}><RefreshCw className="h-4 w-4" />Refresh</Button>}
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="Owner setup" value={summary?.ownerSetupCompleted ? 'Complete' : 'Pending'} detail={summary ? (summary.ownerSetupCompleted ? 'Setup permanently disabled' : 'Run setup to provision owner') : '…'} icon={ShieldCheck} tone={summary?.ownerSetupCompleted ? 'green' : 'amber'} />
        <StatCard label="Users" value={summary?.userCount ?? '—'} detail="Registered accounts" icon={Users} tone="cyan" />
        <StatCard label="Owners" value={summary?.ownerCount ?? '—'} detail="OWNER_ADMIN accounts" icon={KeyRound} tone="violet" />
        <StatCard label="Active sessions" value={summary?.activeSessions ?? '—'} detail="Current sessions" icon={WalletCards} tone="amber" />
      </div>

      {feedback && !error && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] px-4 py-3 text-xs text-emerald-200"><Check className="h-4 w-4 shrink-0" />{feedback}</div>
      )}
      {error && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-400/20 bg-rose-500/[0.07] px-4 py-3 text-xs text-rose-200"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /><span>{error}</span></div>
      )}

      {loading && !summary ? (
        <div className="mt-6 flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin text-violet-400" />Loading admin data…</div>
      ) : (
        <>
          {(['gemini', 'openrouter', 'custom'] as const).map((provider) => {
            const meta = providerLabels[provider];
            const status = providers[provider];
            const configured = Boolean(status?.configured);
            const Icon = meta.icon;
            const isSaving = !!saving[provider];
            const isTesting = !!testing[provider];
            const isCustom = provider === 'custom';
            return (
              <Card key={provider} className="mt-5 p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 text-violet-300"><Icon className="h-5 w-5" /></div>
                    <div>
                      <h2 className="text-sm font-semibold text-white">{meta.title}</h2>
                      <p className="mt-1 text-xs leading-5 text-slate-500">{meta.description}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] text-slate-600">
                        <Badge tone={configured ? 'green' : 'slate'}>{configured ? 'Configured' : 'Not configured'}</Badge>
                        {status?.maskSuffix && <span>ending in {status.maskSuffix}</span>}
                        {status?.updatedAt && <span>· updated {new Date(status.updatedAt).toLocaleString()}</span>}
                      </div>
                      {isCustom && configured && status?.endpoint && (
                        <p className="mt-2 text-[10px] text-slate-500">Endpoint: <span className="text-slate-300">{status.endpoint}</span> · Model: <span className="text-slate-300">{status.model}</span></p>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => void testProvider(provider)} disabled={!configured} loading={isTesting}><Zap className="h-3.5 w-3.5" />Test</Button>
                    <Button size="sm" variant="danger" onClick={() => void removeProvider(provider)} disabled={!configured || isSaving}><Trash2 className="h-3.5 w-3.5" />Remove</Button>
                  </div>
                </div>

                <form className="mt-4 space-y-3 border-t border-white/[0.06] pt-4" onSubmit={isCustom ? saveCustom : (event) => { event.preventDefault(); void saveProvider(provider); }}>
                  {isCustom ? (
                    <>
                      <Field label="Endpoint (OpenAI-compatible)"><Input value={customDraft.endpoint} onChange={(event) => setCustomDraft({ ...customDraft, endpoint: event.target.value })} placeholder="https://your-api.com/v1/chat/completions" /></Field>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Field label="Model"><Input value={customDraft.model} onChange={(event) => setCustomDraft({ ...customDraft, model: event.target.value })} placeholder="e.g. my-model-v1" /></Field>
                        <Field label="Bearer key (optional)" hint="Secrets are encrypted server-side and never returned."><Input type="password" value={customDraft.key} onChange={(event) => setCustomDraft({ ...customDraft, key: event.target.value })} placeholder="secret token" autoComplete="new-password" /></Field>
                      </div>
                    </>
                  ) : (
                    <Field label="Provider key" hint="Keys are never displayed again after saving. Only the last 4 characters are shown."><Input type="password" value={keyDraft[provider] ?? ''} onChange={(event) => setKeyDraft((previous) => ({ ...previous, [provider]: event.target.value }))} placeholder={meta.placeholder} autoComplete="new-password" /></Field>
                  )}
                  <div className="flex justify-end">
                    <Button type="submit" size="sm" loading={isSaving} disabled={!isCustom && !keyDraft[provider]?.trim()}><Plus className="h-3.5 w-3.5" />{configured ? 'Update key' : 'Save key'}</Button>
                  </div>
                </form>
              </Card>
            );
          })}
        </>
      )}

      <Card className="mt-5 border-violet-400/15 bg-gradient-to-br from-violet-500/[0.06] to-cyan-500/[0.03] p-5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-violet-300" />
          <div>
            <h3 className="text-sm font-semibold text-white">How the security works</h3>
            <ul className="mt-2 space-y-1.5 text-xs leading-6 text-slate-400">
              <li>• All provider keys are stored in the server database, encrypted with AES-256-GCM.</li>
              <li>• The browser never receives raw keys — only the last 4 characters and timestamps.</li>
              <li>• Every admin endpoint requires an authenticated OWNER_ADMIN session, enforced server-side.</li>
              <li>• Normal users never see Admin Dashboard or key management — and the server rejects them regardless.</li>
              <li>• Public AI requests are routed through the secured backend with the stored keys.</li>
            </ul>
          </div>
        </div>
      </Card>
    </div>
  );
}
