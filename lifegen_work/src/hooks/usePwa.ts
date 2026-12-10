import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function getInitialViewFromUrl(validViews: readonly string[]): string | null {
  try {
    const view = new URLSearchParams(window.location.search).get('view');
    return view && validViews.includes(view) ? view : null;
  } catch {
    return null;
  }
}

export function usePwa() {
  const [serviceWorkerReady, setServiceWorkerReady] = useState(false);
  const [updateReady, setUpdateReady] = useState(false);
  const [canInstall, setCanInstall] = useState(false);
  const [isInstalled, setIsInstalled] = useState(() => window.matchMedia('(display-mode: standalone)').matches);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null);
  const version = '2.0.0';

  useEffect(() => {
    const onInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
      setCanInstall(true);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setCanInstall(false);
      setInstallEvent(null);
    };
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('beforeinstallprompt', onInstallPrompt);
    window.addEventListener('appinstalled', onInstalled);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      navigator.serviceWorker.register('/sw.js').then((reg) => {
        setRegistration(reg);
        setServiceWorkerReady(true);
        if (reg.waiting) setUpdateReady(true);
        reg.addEventListener('updatefound', () => {
          const worker = reg.installing;
          worker?.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) setUpdateReady(true);
          });
        });
      }).catch(() => setServiceWorkerReady(false));
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onInstallPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const promptInstall = async () => {
    if (!installEvent) return false;
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice.outcome === 'accepted') setCanInstall(false);
    return choice.outcome === 'accepted';
  };

  const applyUpdate = () => {
    registration?.waiting?.postMessage({ type: 'SKIP_WAITING' });
    window.location.reload();
  };

  return {
    serviceWorkerReady,
    updateReady,
    canInstall,
    isInstalled,
    isOnline,
    version,
    promptInstall,
    applyUpdate,
  };
}

export function wasInstallBannerDismissed(): boolean {
  try {
    return localStorage.getItem('lifegen_pwa_banner_dismissed') === '1';
  } catch {
    return false;
  }
}