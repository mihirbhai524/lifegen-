import { useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeft, ArrowRight, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';
import type { AuthUser, NavView } from '../types/lifegen';
import { adminLogin } from '../services/authService';
import { Button, Card, Field, Input } from './Primitives';
import { Brand } from './Layout';

export function AdminLogin({
  onLoginSuccess,
  onBack,
  onOwnerSetup,
  onNavigate,
}: {
  onLoginSuccess: (user: AuthUser) => void;
  onBack: () => void;
  onOwnerSetup: () => void;
  onNavigate: (view: NavView) => void;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      onLoginSuccess(await adminLogin(email, password));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#070812] px-4 py-10">
      <div className="absolute left-[-10rem] top-[-10rem] h-[30rem] w-[30rem] rounded-full bg-amber-500/[0.12] blur-[120px]" />
      <div className="absolute bottom-[-10rem] right-[-10rem] h-[30rem] w-[30rem] rounded-full bg-orange-500/[0.08] blur-[120px]" />
      <div className="relative w-full max-w-md">
        <button onClick={onBack} className="mb-6 flex items-center gap-2 text-xs text-slate-500 transition hover:text-white">
          <ArrowLeft className="h-4 w-4" />Back to home
        </button>
        <Card className="border-amber-400/15 p-6 sm:p-8">
          <div className="mb-7 flex justify-center">
            <Brand />
          </div>
          <div className="text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-200">
              <ShieldCheck className="h-3 w-3" /> Owner only
            </span>
            <h1 className="mt-4 text-2xl font-semibold text-white">Admin Login</h1>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Separate secure sign-in for the project owner. Business accounts cannot access Admin.
            </p>
          </div>
          <form onSubmit={submit} className="mt-7 space-y-4">
            <Field label="Owner email">
              <div className="relative">
                <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-600" />
                <Input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  autoComplete="email"
                  placeholder="owner@example.com"
                  className="pl-10"
                />
              </div>
            </Field>
            <Field label="Owner password">
              <div className="relative">
                <LockKeyhole className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-600" />
                <Input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="pl-10"
                />
              </div>
            </Field>
            {error && (
              <div className="rounded-xl border border-rose-400/20 bg-rose-400/[0.07] p-3 text-xs leading-relaxed text-rose-200">
                {error}
              </div>
            )}
            <Button type="submit" size="lg" className="w-full" loading={loading}>
              Sign in as owner<ArrowRight className="h-4 w-4" />
            </Button>
          </form>
          <div className="mt-6 space-y-3 text-center text-xs text-slate-500">
            <p>
              First time?{' '}
              <button onClick={onOwnerSetup} className="text-amber-300 hover:text-amber-200">
                Complete one-time owner setup
              </button>
            </p>
            <p>
              Business user?{' '}
              <button onClick={() => onNavigate('login')} className="text-violet-300 hover:text-violet-200">
                Sign in to Business Suite
              </button>
            </p>
          </div>
          <div className="mt-6 flex items-start gap-2 rounded-xl bg-white/[0.025] p-3 text-[10px] leading-relaxed text-slate-600">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
            Owner sessions are verified on the backend for every admin request. API keys are never shown in the
            browser.
          </div>
        </Card>
      </div>
    </div>
  );
}
