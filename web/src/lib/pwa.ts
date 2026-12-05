import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let installEvent: BeforeInstallPromptEvent | null = null;
let listeners = 0;

export function initInstallPrompt(): void {
  if (typeof window === 'undefined' || listeners > 0) return;
  listeners++;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installEvent = event as BeforeInstallPromptEvent;
    window.dispatchEvent(new Event('prime:installable'));
  });
  window.addEventListener('appinstalled', () => {
    installEvent = null;
    window.dispatchEvent(new Event('prime:installed'));
  });
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!installEvent) return 'unavailable';
  await installEvent.prompt();
  const choice = await installEvent.userChoice;
  installEvent = null;
  return choice.outcome;
}

export function useInstallPrompt(): { canInstall: boolean; standalone: boolean } {
  const [canInstall, setCanInstall] = useState(installEvent !== null);
  const [standalone, setStandalone] = useState(isStandalone);

  useEffect(() => {
    const onInstallable = () => setCanInstall(true);
    const onInstalled = () => {
      setCanInstall(false);
      setStandalone(true);
    };
    window.addEventListener('prime:installable', onInstallable);
    window.addEventListener('prime:installed', onInstalled);
    return () => {
      window.removeEventListener('prime:installable', onInstallable);
      window.removeEventListener('prime:installed', onInstalled);
    };
  }, []);

  return { canInstall, standalone };
}
