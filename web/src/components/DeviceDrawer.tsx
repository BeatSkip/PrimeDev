import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Camera,
  Cable,
  Calculator,
  ChevronRight,
  Info,
  Plug,
  RefreshCw,
  Sparkles,
  Unplug,
  X,
} from 'lucide-react';
import { useStore } from '@/store/useStore';
import { connectionLabel, connectionTone, deviceName } from '@/lib/status';
import { cx, formatDateTime, formatTime, timeAgo } from '@/lib/format';
import { supportsWebHid } from '@/lib/hp/transport';
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { MockScreen } from '@/components/MockScreen';

export function DeviceDrawer() {
  const open = useStore((s) => s.deviceOpen);
  const setOpen = useStore((s) => s.setDeviceOpen);
  const connection = useStore((s) => s.connection);
  const snapshot = useStore((s) => s.snapshot);
  const screenshots = useStore((s) => s.screenshots);
  const logs = useStore((s) => s.logs);
  const requestBackup = useStore((s) => s.requestBackup);
  const requestScreenshot = useStore((s) => s.requestScreenshot);
  const disconnect = useStore((s) => s.disconnect);
  const startDemo = useStore((s) => s.startDemo);
  const setConnectOpen = useStore((s) => s.setConnectOpen);
  const navigate = useNavigate();
  const [shotIndex, setShotIndex] = useState(0);

  const connected = connection.state === 'connected' || connection.state === 'backup';
  const shot = screenshots[shotIndex];
  const recent = logs.slice(-7);

  const goConsole = () => {
    setOpen(false);
    navigate('/console');
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent side="right" className="w-full gap-0 p-0 sm:max-w-[440px]" showCloseButton={false}>
        <SheetHeader className="flex-row items-center gap-2.5 px-4 py-3.5">
          <div className="grid size-8 place-items-center rounded-lg border border-brand-line bg-brand-weak text-brand">
            <Calculator size={16} />
          </div>
          <div className="min-w-0">
            <SheetTitle className="text-sm">Calculator</SheetTitle>
            <SheetDescription className="truncate">{deviceName(connection)}</SheetDescription>
          </div>
          <div className="ml-auto flex items-center gap-1">
            <Badge variant="outline" className={cx('gap-1.5', connected && 'text-ok')}>
              <span className={cx('status-dot', connectionTone(connection))} />
              {connectionLabel(connection)}
            </Badge>
            <Button variant="ghost" size="icon-sm" onClick={() => setOpen(false)} aria-label="Close">
              <X size={16} />
            </Button>
          </div>
        </SheetHeader>

        <SheetBody>
          <div className="device-stage">
            <div className="device-shell">
              <div className="device-shell-brand">
                <span>HP Prime</span>
                <span>{connection.mode === 'demo' ? 'DEMO' : connected ? 'V2' : 'IDLE'}</span>
              </div>
              <div className="device-screen">
                {shot ? (
                  <img src={shot.url} alt="Calculator screen capture" />
                ) : (
                  <MockScreen />
                )}
              </div>
              <div className="device-keys">
                {Array.from({ length: 18 }).map((_, index) => (
                  <span key={index} />
                ))}
              </div>
            </div>
            <div className="device-stage-label">
              {shot ? (
                <Badge variant="outline" className="font-mono text-[9.5px]">
                  CAPTURED {timeAgo(shot.at).toUpperCase()}
                </Badge>
              ) : (
                <Badge variant="warning" className="font-mono text-[9.5px]">
                  DEMO RENDER
                </Badge>
              )}
              {screenshots.length > 1 ? (
                <Badge variant="outline" className="font-mono text-[9.5px]">
                  {screenshots.length} FRAMES
                </Badge>
              ) : null}
            </div>
            {screenshots.length > 1 ? (
              <div className="mt-3 flex justify-center gap-2">
                {screenshots.map((item, index) => (
                  <button
                    key={item.url}
                    onClick={() => setShotIndex(index)}
                    className={cx(
                      'h-11 w-14 overflow-hidden rounded border bg-black/40 transition',
                      index === shotIndex ? 'border-primary' : 'border-border opacity-60 hover:opacity-100',
                    )}
                    aria-label={`Screenshot ${index + 1}`}
                  >
                    <img src={item.url} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="device-info-grid">
            <div><dt>Model</dt><dd>{connection.info?.product ?? '—'}</dd></div>
            <div><dt>Serial</dt><dd>{connection.info?.serial ?? '—'}</dd></div>
            <div><dt>Firmware</dt><dd>{connection.info?.version ?? '—'}</dd></div>
            <div><dt>Build</dt><dd>{connection.info?.build || '—'}</dd></div>
            <div><dt>Transport</dt><dd>{connection.mode === 'demo' ? 'Synthetic' : connection.mode === 'hid' ? 'WebHID' : '—'}</dd></div>
            <div><dt>Protocol</dt><dd>{connected ? 'V2 · framed' : 'Not negotiated'}</dd></div>
          </div>

          <div className="device-action-grid">
            <Button variant="outline" size="sm" className="justify-start" onClick={() => void requestBackup()} disabled={!connected || connection.state === 'backup'}>
              <RefreshCw size={14} className={connection.state === 'backup' ? 'spin' : undefined} />
              Refresh backup
            </Button>
            <Button variant="outline" size="sm" className="justify-start" onClick={() => void requestScreenshot()} disabled={!connected}>
              <Camera size={14} />
              Capture screen
            </Button>
            <Button variant="outline" size="sm" className="justify-start" onClick={goConsole}>
              <Info size={14} />
              Protocol console
            </Button>
            {connected ? (
              <Button variant="outline" size="sm" className="justify-start text-destructive" onClick={() => void disconnect()}>
                <Unplug size={14} />
                Disconnect
              </Button>
            ) : (
              <Button variant="outline" size="sm" className="justify-start" onClick={() => void startDemo()}>
                <Sparkles size={14} />
                Start demo
              </Button>
            )}
          </div>

          {!connected ? (
            <div className="px-4 pb-4">
              <div className="rounded-lg border border-dashed border-border-strong p-4 text-center">
                <Cable size={18} className="mx-auto text-muted-foreground" />
                <div className="mt-2 text-xs font-medium">No calculator attached</div>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                  Plug in an HP Prime and connect over WebHID, or explore the whole workspace with synthetic data.
                </p>
                <div className="mt-3 flex justify-center gap-2">
                  <Button size="sm" onClick={() => setConnectOpen(true)} disabled={!supportsWebHid()}>
                    <Plug size={13} />
                    Connect
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => void startDemo()}>
                    <Sparkles size={13} />
                    Demo
                  </Button>
                </div>
              </div>
            </div>
          ) : null}

          <Separator />
          <div className="device-drawer-section">
            <div className="device-drawer-section-title">
              <span>Recent traffic</span>
              <button className="inline-flex items-center gap-0.5 text-brand normal-case tracking-normal" onClick={goConsole}>
                Console <ChevronRight size={12} />
              </button>
            </div>
            <div className="mini-log">
              {recent.length === 0 ? (
                <div className="text-muted-foreground">No protocol traffic yet.</div>
              ) : (
                recent.map((entry) => (
                  <div key={entry.id} className="mini-log-row">
                    <span className="shrink-0 text-muted-foreground">{formatTime(entry.at)}</span>
                    <span className={cx('log-level', entry.level)} style={{ fontSize: 8 }} />
                    <strong className="truncate">{entry.title}</strong>
                  </div>
                ))
              )}
            </div>
          </div>

          <Separator />
          <div className="device-drawer-section">
            <div className="device-drawer-section-title">
              <span>Last backup</span>
            </div>
            <div className="space-y-1 text-[11px] text-muted-foreground">
              <div className="flex justify-between gap-3"><span>Received</span><span className="font-mono text-foreground">{snapshot ? formatDateTime(snapshot.receivedAt) : 'Never'}</span></div>
              <div className="flex justify-between gap-3"><span>Applications</span><span className="font-mono text-foreground">{snapshot?.apps.length ?? 0}</span></div>
              <div className="flex justify-between gap-3"><span>Files indexed</span><span className="font-mono text-foreground">{snapshot?.fileCount ?? 0}</span></div>
            </div>
          </div>
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
