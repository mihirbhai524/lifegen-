import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Loader2, X } from 'lucide-react';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../utils/cn';

export function Button({
  className,
  variant = 'primary',
  size = 'md',
  loading,
  children,
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  loading?: boolean;
}) {
  const variants = {
    primary: 'bg-gradient-to-r from-violet-600 to-indigo-500 text-white shadow-lg shadow-violet-950/30 hover:from-violet-500 hover:to-indigo-400',
    secondary: 'border border-white/10 bg-white/[0.06] text-slate-100 hover:bg-white/[0.1]',
    ghost: 'text-slate-300 hover:bg-white/[0.07] hover:text-white',
    danger: 'border border-rose-400/20 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20',
    success: 'bg-emerald-500 text-emerald-950 hover:bg-emerald-400',
  };
  const sizes = {
    sm: 'h-8 px-3 text-xs',
    md: 'h-10 px-4 text-sm',
    lg: 'h-12 px-5 text-sm',
    icon: 'h-9 w-9 p-0',
  };
  return (
    <button
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-2 rounded-xl font-medium transition duration-200 disabled:cursor-not-allowed disabled:opacity-50',
        variants[variant],
        sizes[size],
        className,
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export function Card({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('rounded-2xl border border-white/[0.08] bg-white/[0.045] shadow-xl shadow-black/10 backdrop-blur-xl', className)} {...props}>
      {children}
    </div>
  );
}

export function Badge({ children, className, tone = 'violet' }: { children: ReactNode; className?: string; tone?: 'violet' | 'cyan' | 'green' | 'amber' | 'rose' | 'slate' }) {
  const tones = {
    violet: 'border-violet-400/20 bg-violet-400/10 text-violet-200',
    cyan: 'border-cyan-400/20 bg-cyan-400/10 text-cyan-200',
    green: 'border-emerald-400/20 bg-emerald-400/10 text-emerald-200',
    amber: 'border-amber-400/20 bg-amber-400/10 text-amber-200',
    rose: 'border-rose-400/20 bg-rose-400/10 text-rose-200',
    slate: 'border-white/10 bg-white/[0.06] text-slate-300',
  };
  return <span className={cn('inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium', tones[tone], className)}>{children}</span>;
}

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn('block space-y-1.5', className)}>
      <span className="text-xs font-medium text-slate-300">{label}</span>
      {children}
      {hint && <span className="block text-[11px] leading-relaxed text-slate-500">{hint}</span>}
    </label>
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn('h-11 w-full rounded-xl border border-white/10 bg-slate-950/50 px-3.5 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-500/10', className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn('w-full resize-y rounded-xl border border-white/10 bg-slate-950/50 px-3.5 py-3 text-sm leading-relaxed text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-500/10', className)} {...props} />;
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn('h-11 w-full rounded-xl border border-white/10 bg-slate-950/70 px-3 text-sm text-slate-100 outline-none focus:border-violet-400/60', className)} {...props}>{children}</select>;
}

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: string; title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-violet-300">{eyebrow}</p>}
        <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }: { icon: LucideIcon; title: string; description: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-slate-950/20 px-6 py-12 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.05] text-slate-400"><Icon className="h-5 w-5" /></div>
      <h3 className="text-sm font-medium text-slate-200">{title}</h3>
      <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-500">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function StatCard({ label, value, detail, icon: Icon, tone = 'violet' }: { label: string; value: string | number; detail?: string; icon: LucideIcon; tone?: 'violet' | 'cyan' | 'green' | 'amber' | 'rose' }) {
  const tones = {
    violet: 'bg-violet-500/10 text-violet-300',
    cyan: 'bg-cyan-500/10 text-cyan-300',
    green: 'bg-emerald-500/10 text-emerald-300',
    amber: 'bg-amber-500/10 text-amber-300',
    rose: 'bg-rose-500/10 text-rose-300',
  };
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-white">{value}</p>
          {detail && <p className="mt-1 text-[11px] text-slate-500">{detail}</p>}
        </div>
        <div className={cn('flex h-10 w-10 items-center justify-center rounded-xl', tones[tone])}><Icon className="h-5 w-5" /></div>
      </div>
    </Card>
  );
}

export function Modal({ open, onClose, title, description, children, maxWidth = 'max-w-2xl' }: { open: boolean; onClose: () => void; title: string; description?: string; children: ReactNode; maxWidth?: string }) {
  useEffect(() => {
    if (!open) return;
    const handler = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    document.addEventListener('keydown', handler);
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = oldOverflow;
    };
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-5" onMouseDown={onClose}>
      <div className={cn('max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-white/10 bg-[#0d1020] shadow-2xl sm:rounded-3xl', maxWidth)} onMouseDown={(event) => event.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-white/[0.07] bg-[#0d1020]/95 px-5 py-4 backdrop-blur-xl sm:px-6">
          <div>
            <h2 className="text-lg font-semibold text-white">{title}</h2>
            {description && <p className="mt-1 text-xs leading-relaxed text-slate-400">{description}</p>}
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close dialog"><X className="h-4 w-4" /></Button>
        </div>
        <div className="p-5 sm:p-6">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export function Spinner({ label = 'Working…' }: { label?: string }) {
  return <div className="flex items-center gap-2 text-sm text-slate-400"><Loader2 className="h-4 w-4 animate-spin text-violet-400" />{label}</div>;
}

export function Markdown({ content, className }: { content: string; className?: string }) {
  const lines = content.split('\n');
  const nodes: ReactNode[] = [];
  let inCode = false;
  let code: string[] = [];
  const inline = (text: string) => text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\*\*(.+?)\*\*/g, '<strong class="font-semibold text-white">$1</strong>')
    .replace(/`([^`]+)`/g, '<code class="rounded bg-white/10 px-1.5 py-0.5 text-[0.9em] text-violet-200">$1</code>');
  lines.forEach((line, index) => {
    if (line.trim().startsWith('```')) {
      if (inCode) {
        nodes.push(<pre key={`code-${index}`} className="my-3 overflow-x-auto rounded-xl border border-white/10 bg-slate-950 p-4 text-xs leading-relaxed text-slate-300"><code>{code.join('\n')}</code></pre>);
        code = [];
      } else inCode = true;
      return;
    }
    if (inCode) {
      code.push(line);
      return;
    }
    if (/^###\s/.test(line)) nodes.push(<h3 key={index} className="mb-2 mt-5 text-base font-semibold text-white">{line.replace(/^###\s/, '')}</h3>);
    else if (/^##\s/.test(line)) nodes.push(<h2 key={index} className="mb-2 mt-6 text-lg font-semibold text-white">{line.replace(/^##\s/, '')}</h2>);
    else if (/^#\s/.test(line)) nodes.push(<h1 key={index} className="mb-3 mt-6 text-xl font-semibold text-white">{line.replace(/^#\s/, '')}</h1>);
    else if (/^\s*[-*]\s/.test(line)) nodes.push(<div key={index} className="my-1 flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400" /><span dangerouslySetInnerHTML={{ __html: inline(line.replace(/^\s*[-*]\s/, '')) }} /></div>);
    else if (/^\s*\d+\.\s/.test(line)) nodes.push(<div key={index} className="my-1 pl-1" dangerouslySetInnerHTML={{ __html: inline(line) }} />);
    else if (!line.trim()) nodes.push(<div key={index} className="h-2" />);
    else nodes.push(<p key={index} className="my-1.5" dangerouslySetInnerHTML={{ __html: inline(line) }} />);
  });
  if (inCode && code.length) nodes.push(<pre key="last-code" className="my-3 overflow-x-auto rounded-xl bg-slate-950 p-4 text-xs text-slate-300"><code>{code.join('\n')}</code></pre>);
  return <div className={cn('text-sm leading-7 text-slate-300', className)}>{nodes}</div>;
}

export function ProgressBar({ value, className }: { value: number; className?: string }) {
  return <div className={cn('h-2 overflow-hidden rounded-full bg-white/[0.07]', className)}><div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} /></div>;
}