import { useState } from 'react';
import { Cable, Info, LockKeyhole, Sparkles, Usb } from 'lucide-react';
import { useStore } from '@/store/useStore';
import { supportsWebHid } from '@/lib/hp/transport';
import { PRIME_MODELS } from '@/lib/hp/types';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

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
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <div className="mb-3 flex size-11 items-center justify-center rounded-xl border border-brand-line bg-brand-weak text-brand">
            <Cable size={21} />
          </div>
          <DialogTitle className="text-xl tracking-tight">Bring your Prime online</DialogTitle>
          <DialogDescription>
            PrimeDev talks to the calculator directly over WebHID. Nothing is uploaded — the protocol
            runs entirely in this tab.
          </DialogDescription>
        </DialogHeader>

        <div className="connect-steps">
          <div className="connect-step">
            <span className="connect-step-num">1</span>
            <div>
              <div className="connect-step-title">Connect the calculator</div>
              <div className="connect-step-text">Use a data-capable USB cable and wake the Prime. The home screen is fine.</div>
            </div>
          </div>
          <div className="connect-step">
            <span className="connect-step-num">2</span>
            <div>
              <div className="connect-step-title">Pick it in the browser dialog</div>
              <div className="connect-step-text">Chrome or Edge on desktop. Look for “HP Prime” in the device chooser.</div>
            </div>
          </div>
          <div className="connect-step">
            <span className="connect-step-num">3</span>
            <div>
              <div className="connect-step-title">Wait for the V2 handshake</div>
              <div className="connect-step-text">PrimeDev identifies the firmware, negotiates protocol V2 and pulls a backup.</div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">Supported</span>
          {PRIME_MODELS.map((model) => (
            <Badge key={model.productId} variant="outline" className="font-mono text-[10px]">
              {model.name}
            </Badge>
          ))}
        </div>

        {!supported ? (
          <div className="connect-note">
            <Info size={14} />
            <span>
              This browser does not expose WebHID. Open PrimeDev in Chrome or Edge on a desktop to talk to
              hardware — or explore the full interface with demo data right now.
            </span>
          </div>
        ) : null}

        <div className="connect-note">
          <LockKeyhole size={14} />
          <span>
            WebHID requires a secure context (HTTPS or localhost). No account, no cloud, no telemetry — the
            app is a static bundle.
          </span>
        </div>

        <div className="connect-actions">
          <Button className="flex-1" onClick={() => void connect()} disabled={!supported || busy !== null}>
            <Usb size={15} />
            {busy === 'hid' ? 'Opening device…' : 'Connect a calculator'}
          </Button>
          <Button variant="outline" className="flex-1" onClick={() => void demo()} disabled={busy !== null}>
            <Sparkles size={15} />
            {busy === 'demo' ? 'Preparing demo…' : 'Explore demo data'}
          </Button>
        </div>
        <p className="text-[10.5px] leading-relaxed text-muted-foreground">
          G2 is the best-supported model. G1 units are recognised but some firmware builds may fail the
          handshake. Your data stays local.
        </p>
      </DialogContent>
    </Dialog>
  );
}
