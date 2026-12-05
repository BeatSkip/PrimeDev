import { Download, MonitorDown, Share, Smartphone } from 'lucide-react';
import { useStore } from '@/store/useStore';
import { promptInstall, useInstallPrompt } from '@/lib/pwa';
import { asset } from '@/lib/format';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

export function InstallDialog() {
  const open = useStore((s) => s.installOpen);
  const setOpen = useStore((s) => s.setInstallOpen);
  const addToast = useStore((s) => s.addToast);
  const { canInstall, standalone } = useInstallPrompt();

  const install = async () => {
    const result = await promptInstall();
    if (result === 'accepted') {
      addToast('success', 'PrimeDev installed', 'You can launch it from your home screen or app list.');
      setOpen(false);
    } else if (result === 'unavailable') {
      addToast('info', 'Install from the browser menu', 'Use “Install app” or “Add to Home Screen” in your browser menu.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Install PrimeDev</DialogTitle>
          <DialogDescription>
            A full offline workspace: the UI, fonts, icons and protocol engine are cached on your device.
          </DialogDescription>
        </DialogHeader>

        <div className="install-art">
          <img src={asset('icons/icon-192.png')} alt="" />
          <div>
            <div className="text-sm font-semibold">PrimeDev</div>
            <div className="text-xs text-muted-foreground">HP Prime workspace · PWA</div>
            <div className="mt-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              v2.0 · static build
            </div>
          </div>
        </div>

        {standalone ? (
          <div className="connect-note">
            <Smartphone size={14} />
            <span>You are already running the installed app. Everything is available offline.</span>
          </div>
        ) : canInstall ? (
          <Button className="w-full" onClick={() => void install()}>
            <Download size={15} />
            Install on this device
          </Button>
        ) : (
          <div className="space-y-2.5 text-xs leading-relaxed text-muted-foreground">
            <div className="flex gap-2.5"><MonitorDown size={15} className="mt-0.5 shrink-0 text-brand" /><span>On desktop Chrome or Edge, open the browser menu and choose <strong className="text-foreground">Install PrimeDev</strong>.</span></div>
            <div className="flex gap-2.5"><Share size={15} className="mt-0.5 shrink-0 text-brand" /><span>On iPhone or iPad, use <strong className="text-foreground">Share → Add to Home Screen</strong> in Safari.</span></div>
            <div className="flex gap-2.5"><Smartphone size={15} className="mt-0.5 shrink-0 text-brand" /><span>On Android Chrome, use the three-dot menu and <strong className="text-foreground">Add to Home screen</strong>.</span></div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
