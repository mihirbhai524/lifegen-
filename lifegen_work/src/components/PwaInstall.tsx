import { Download, RefreshCw, Wifi, WifiOff, X } from 'lucide-react';
import { Button } from './Primitives';

export function dismissInstallBanner() {
  try {
    localStorage.setItem('lifegen_pwa_banner_dismissed', '1');
  } catch {
    // Ignore storage errors.
  }
}

export function PwaBanner({
  canInstall,
  isInstalled,
  updateReady,
  isOnline,
  version,
  promptInstall,
  applyUpdate,
  onDismissStorage,
}: {
  canInstall: boolean;
  isInstalled: boolean;
  updateReady: boolean;
  isOnline: boolean;
  version: string;
  promptInstall: () => Promise<boolean>;
  applyUpdate: () => void;
  onDismissStorage: () => void;
}) {
  if (isOnline && !canInstall && !updateReady) return null;
  const dismiss = () => {
    dismissInstallBanner();
    onDismissStorage();
  };
  return (
    <div className="fixed bottom-4 left-1/2 z-[80] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 rounded-2xl border border-white/10 bg-[#11152a]/95 p-4 shadow-2xl shadow-black/40 backdrop-blur-xl">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
          {!isOnline ? <WifiOff className="h-5 w-5" /> : updateReady ? <RefreshCw className="h-5 w-5" /> : <Download className="h-5 w-5" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-white">{!isOnline ? 'You are offline' : updateReady ? 'A new version is ready' : 'Install LIFEGEN AI'}</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            {!isOnline
              ? 'Saved chats, tasks and business data remain available. AI requests will resume when you reconnect.'
              : updateReady
                ? `Update to version ${version} for the latest improvements.`
                : 'Install the app for a focused, full-screen experience and quick access from your device.'}
          </p>
          {(canInstall || updateReady) && isOnline && (
            <Button className="mt-3" size="sm" onClick={() => void (updateReady ? applyUpdate() : promptInstall())}>
              {updateReady ? <RefreshCw className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
              {updateReady ? 'Update now' : 'Install app'}
            </Button>
          )}
        </div>
        <button onClick={dismiss} className="rounded-lg p-1.5 text-slate-500 hover:bg-white/5 hover:text-white" aria-label="Dismiss"><X className="h-4 w-4" /></button>
      </div>
      {isInstalled && <span className="sr-only">Installed</span>}
    </div>
  );
}

export function PwaStatusPill({ isInstalled, serviceWorkerReady, isOnline, version }: { isInstalled: boolean; serviceWorkerReady: boolean; isOnline: boolean; version: string }) {
  return (
    <div className="hidden items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-1.5 text-[10px] text-slate-400 xl:flex" title={`LIFEGEN ${version}`}>
      {isOnline ? <Wifi className="h-3 w-3 text-emerald-400" /> : <WifiOff className="h-3 w-3 text-amber-400" />}
      <span>{isOnline ? 'Online' : 'Offline'}</span>
      {(isInstalled || serviceWorkerReady) && <span className="text-slate-600">·</span>}
      {(isInstalled || serviceWorkerReady) && <span>{isInstalled ? 'Installed' : 'PWA ready'}</span>}
    </div>
  );
}
