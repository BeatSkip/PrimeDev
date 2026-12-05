import { useState } from 'react';
import { Cable, Info, Sparkles, Usb } from 'lucide-react';
import { useStore } from '@/store/useStore';
import { supportsWebHid } from '@/lib/hp/transport';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

export function ConnectDialog() {
  const open = useStore((s) => s.connectOpen);
  const setOpen = useStore((s) => s.setConnectOpen);
  const connectHid = useStore((s) => s.connectHid);
  const startDemo = useStore((s) => s.startDemo);
  const [busy, setBusy] = useState<'hid' | 'demo' | null>(null);
  const supported = supportsWebHid();

  const connect = async () => {
    setBusy('hid');
    try {
      await connectHid();
    } finally {
      setBusy(null);
    }
  };

  const demo = async () => {
    setBusy('demo');
    try {
      await startDemo();
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <div className="mb-3 flex size-11 items-center justify-center rounded-xl border border-brand-line bg-brand-weak text-brand">
            <Cable size={21} />
          </div>
          <DialogTitle className="text-xl tracking-tight">Connect a calculator</DialogTitle>
          <DialogDescription>
            Plug in the HP Prime with a USB cable. Use Chrome or Edge on a desktop.
          </DialogDescription>
        </DialogHeader>

        {!supported ? (
          <div className="connect-note">
            <Info size={14} />
            <span>
              This browser does not expose WebHID. Use Chrome or Edge on a desktop to connect, or
              try the demo here.
            </span>
          </div>
        ) : null}

        <div className="connect-actions">
          <Button className="flex-1" onClick={() => void connect()} disabled={!supported || busy !== null}>
            <Usb size={15} />
            {busy === 'hid' ? 'Opening…' : 'Connect'}
          </Button>
          <Button variant="outline" className="flex-1" onClick={() => void demo()} disabled={busy !== null}>
            <Sparkles size={15} />
            {busy === 'demo' ? 'Preparing…' : 'Demo'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
