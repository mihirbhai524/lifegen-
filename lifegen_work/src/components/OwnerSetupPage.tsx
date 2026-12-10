import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight, LockKeyhole, Mail, ShieldCheck, User } from 'lucide-react';
import type { AuthUser } from '../types/lifegen';
import { apiFetch } from '../services/api';
import { Badge, Button, Card, Field, Input } from './Primitives';
import { Brand } from './Layout';

async function ownerStatus(): Promise<{ setupCompleted: boolean; ownerExists: boolean } | null> {
  try {
    return await apiFetch<{ setupCompleted: boolean; ownerExists: boolean }>('/api/owner/status');
  } catch {
    return null;
  }
}

async function ownerSetup(payload: { setupSecret: string; name: string; email: string; password: string }) {
  return apiFetch<{ user: AuthUser }>('/api/owner/setup', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function OwnerSetupPage({
  onBackToLanding,
  onOwnerReady,
}: {
  onBackToLanding: () => void;
  onOwnerReady: (user: AuthUser) => void;
}) {
  const [status, setStatus] = useState<{ setupCompleted: boolean; ownerExists: boolean } | null | undefined>(undefined);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [setupSecret, setSetupSecret] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    void ownerStatus().then((data) => { if (!cancelled) setStatus(data); });
    return () => { cancelled = true; };
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await ownerSetup({ setupSecret, name, email, password });
      onOwnerReady(data.user as AuthUser);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Owner setup failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#070812] px-4 py-10">
      <div className="absolute left-[-10rem] top-[-10rem] h-[30rem] w-[30rem] rounded-full bg-amber-500/[0.14] blur-[120px]" />
      <div className="relative w-full max-w-md">
        <button onClick={onBackToLanding} className="mb-6 flex items-center gap-2 text-xs text-slate-500 transition hover:text-white"><ArrowRight className="h-4 w-4 rotate-180" />Back to home</button>
        <Card className="p-6 sm:p-8">
          <div className="mb-7 flex justify-center"><Brand /></div>
          <div className="text-center">
            <Badge tone="amber" className="mb-4">One-time owner provisioning</Badge>
            <h1 className="text-2xl font-semibold text-white">Claim the FIRST owner account</h1>
            <p className="mt-2 text-sm leading-6 text-slate-500">This page is available only before the very first OWNER_ADMIN exists. It requires the server-side setup secret — never a normal password.</p>
          </div>

          {status === undefined ? (
            <p className="mt-7 text-center text-xs text-slate-500">Checking setup status…</p>
          ) : status?.setupCompleted ? (
            <div className="mt-7 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-4 text-center">
              <ShieldCheck className="mx-auto h-7 w-7 text-amber-300" />
              <p className="mt-3 text-sm font-medium text-amber-100">Owner setup is already complete</p>
              <p className="mt-1 text-xs leading-5 text-amber-200/60">The owner setup endpoint is permanently disabled after successful initialization. Please sign in with your owner account.</p>
              <Button className="mt-4 w-full" variant="secondary" onClick={onBackToLanding}>Back to home</Button>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-6 space-y-4">
              <Field label="Setup secret" hint="Configured in the server environment as OWNER_SETUP_SECRET. It is never stored or shown in the browser.">
                <div className="relative"><LockKeyhole className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-600" /><Input type="password" value={setupSecret} onChange={(event) => setSetupSecret(event.target.value)} required placeholder="One-time setup secret" className="pl-10" autoComplete="off" /></div>
              </Field>
              <Field label="Full name"><div className="relative"><User className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-600" /><Input value={name} onChange={(event) => setName(event.target.value)} required autoComplete="name" placeholder="Your name" className="pl-10" /></div></Field>
              <Field label="Email address"><div className="relative"><Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-600" /><Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="email" placeholder="owner@example.com" className="pl-10" /></div></Field>
              <Field label="Password" hint="Use at least 8 characters. New accounts always get the USER role unless you claim the first owner account here."><div className="relative"><LockKeyhole className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-600" /><Input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} autoComplete="new-password" placeholder="••••••••" className="pl-10" /></div></Field>
              {error && <div className="rounded-xl border border-rose-400/20 bg-rose-400/[0.07] p-3 text-xs leading-relaxed text-rose-200">{error}</div>}
              <Button type="submit" size="lg" className="w-full" loading={loading} disabled={!setupSecret.trim()}>Claim owner account<ArrowRight className="h-4 w-4" /></Button>
            </form>
          )}

          <div className="mt-6 flex items-start gap-2 rounded-xl bg-white/[0.025] p-3 text-[10px] leading-relaxed text-slate-600"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />The owner role is stored in the server database, never in the browser. All later registrations receive the USER role.</div>
        </Card>
      </div>
    </div>
  );
}
