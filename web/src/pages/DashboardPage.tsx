import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Cable,
  ChevronRight,
  CircuitBoard,
  Code2,
  FileCode2,
  FolderTree,
  HardDrive,
  Layers,
  MonitorSmartphone,
  RefreshCw,
  Sparkles,
  StickyNote,
  Terminal,
  Zap,
} from 'lucide-react';
import { useStore } from '@/store/useStore';
import { PageHead } from '@/components/PageHead';
import { AppIcon } from '@/components/AppIcon';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { connectionLabel, connectionTone, deviceName } from '@/lib/status';
import { cx, formatBytes, formatTime, timeAgo } from '@/lib/format';
import { supportsWebHid } from '@/lib/hp/transport';

export function DashboardPage() {
  const navigate = useNavigate();
  const snapshot = useStore((s) => s.snapshot);
  const connection = useStore((s) => s.connection);
  const logs = useStore((s) => s.logs);
  const drafts = useStore((s) => s.drafts);
  const setConnectOpen = useStore((s) => s.setConnectOpen);
  const setDeviceOpen = useStore((s) => s.setDeviceOpen);
  const requestBackup = useStore((s) => s.requestBackup);
  const startDemo = useStore((s) => s.startDemo);

  const busy = connection.state === 'backup' || connection.state === 'requesting' || connection.state === 'connecting';
  const userApps = snapshot?.apps.filter((app) => !app.isSystem) ?? [];
  const navigateApps = snapshot?.apps.filter((app) => app.files.length > 0) ?? [];
  const recent = (Object.keys(drafts).length > 0
    ? snapshot?.apps.filter((app) => drafts[app.name]) ?? []
    : userApps.length > 0
      ? userApps
      : navigateApps
  ).slice(0, 4);
  const activity = logs.slice(-7).reverse();
  const heroIcons = snapshot?.apps.slice(0, 6).map((app) => app.icon) ?? [
    'function', 'advanced-graphing', 'python', 'spreadsheet', 'geometry', 'solve',
  ];

  return (
    <div className="page">
      {snapshot?.source === 'demo' ? (
        <Alert variant="warning" className="mb-4 py-2.5">
          <Sparkles />
          <AlertTitle className="flex items-center gap-2 text-[11.5px]">
            You are exploring synthetic demo data
            <Badge variant="warning" className="font-mono text-[9px]">DEMO</Badge>
          </AlertTitle>
          <AlertDescription className="flex flex-wrap items-center gap-2 text-[11px]">
            Every screen is fully interactive. Connect a real calculator whenever you are ready.
            <Button size="sm" variant="outline" className="ml-auto h-7" onClick={() => setConnectOpen(true)}>
              <Cable size={12} /> Connect hardware
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      <PageHead
        eyebrow="Overview"
        title={<>Your Prime, <span className="text-brand">in the browser.</span></>}
        description="A connectivity kit and code studio that runs as a static site. Browse applications, edit Python and PPL, and move files over WebHID — no desktop install, no account."
        actions={
          <>
            <Button variant="outline" onClick={() => setConnectOpen(true)}>
              <Cable size={15} />
              {connection.state === 'connected' ? 'Connect another' : 'Connect calculator'}
            </Button>
            <Button onClick={() => navigate('/ide')}>
              <Code2 size={15} />
              Open Studio
            </Button>
          </>
        }
      />

      {!snapshot ? (
        <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
          <Card className="device-hero !border-border-strong">
            <div className="device-hero-content">
              <div className="device-hero-top">
                <div className="hero-status">
                  <span className={cx('status-dot', connectionTone(connection))} />
                  {busy ? 'Preparing demo link…' : 'Waiting for a calculator'}
                </div>
                <Badge variant="outline" className="font-mono text-[9.5px]">WEBHID · V2</Badge>
              </div>
              <h1 className="!mt-5">{busy ? 'Spinning up the workspace…' : 'Plug in. Open the browser. Build.'}</h1>
              <p className="device-hero-sub">
                PrimeDev speaks the Prime&apos;s undocumented V2 HID protocol from a static page. Start with
                demo data to explore the interface, or connect an HP Prime G2.
              </p>
              {busy && connection.progress ? (
                <div className="backup-progress mt-6 max-w-sm">
                  <div className="backup-progress-head">
                    <span>Receiving backup</span>
                    <span>{connection.progress.files} files · {formatBytes(connection.progress.bytes)}</span>
                  </div>
                  <Progress value={Math.min(96, connection.progress.files * 2.4)} />
                </div>
              ) : null}
              <div className="hero-actions">
                <Button onClick={() => void startDemo()} disabled={busy}>
                  <Sparkles size={15} /> Explore demo workspace
                </Button>
                <Button variant="outline" onClick={() => setConnectOpen(true)} disabled={!supportsWebHid() || busy}>
                  <Cable size={15} /> Connect via WebHID
                </Button>
              </div>
            </div>
          </Card>
          <div className="grid gap-3">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="gap-3 p-4">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-6 w-40" />
                <Skeleton className="h-3 w-52" />
              </Card>
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className="dash-top">
            <section className="device-hero">
              <div className="device-hero-content">
                <div className="device-hero-top">
                  <div className="hero-status">
                    <span className={cx('status-dot', connectionTone(connection))} />
                    {connectionLabel(connection)} · {deviceName(connection)}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge variant="outline" className="font-mono text-[9.5px]">PROTOCOL V2</Badge>
                    {snapshot.source === 'demo' ? <Badge variant="warning" className="font-mono text-[9.5px]">DEMO</Badge> : null}
                  </div>
                </div>
                <h1>Everything your Prime knows, one tab away.</h1>
                <p className="device-hero-sub">
                  Browse the app shelf, open a file in the studio and send the whole app back without leaving
                  the browser. Backups stay in memory on this device.
                </p>
                <div className="hero-metrics">
                  <div>
                    <div className="hero-metric-value">{snapshot.apps.length}</div>
                    <div className="hero-metric-label">Apps</div>
                  </div>
                  <div>
                    <div className="hero-metric-value">{snapshot.programs.length}</div>
                    <div className="hero-metric-label">Programs</div>
                  </div>
                  <div>
                    <div className="hero-metric-value">{snapshot.notes.length}</div>
                    <div className="hero-metric-label">Notes</div>
                  </div>
                  <div>
                    <div className="hero-metric-value">{formatBytes(snapshot.totalBytes)}</div>
                    <div className="hero-metric-label">Payload</div>
                  </div>
                </div>
                <div className="hero-actions">
                  <Button onClick={() => navigate('/apps')}>
                    Browse applications <ArrowRight size={14} />
                  </Button>
                  <Button variant="outline" onClick={() => setDeviceOpen(true)}>
                    <MonitorSmartphone size={15} /> Device panel
                  </Button>
                </div>
              </div>
              <div className="hero-device" aria-hidden="true">
                <div className="hero-device-brand">hp prime</div>
                <div className="hero-device-screen">
                  <div className="screen-bar"><span>PRIMEDEV</span><span>100%</span></div>
                  {heroIcons.map((icon, index) => (
                    <AppIcon key={`${icon}-${index}`} icon={icon} size="sm" className="!h-full !w-full !rounded-[4px]" />
                  ))}
                </div>
                <div className="hero-device-keys">
                  {Array.from({ length: 15 }).map((_, index) => <span key={index} />)}
                </div>
              </div>
            </section>

            <Card className="status-card gap-0">
              <div className="status-card-top">
                <div>
                  <div className="status-card-title">Link status</div>
                  <div className="mt-0.5 text-[11px] text-muted-foreground">
                    {connection.mode === 'demo' ? 'Synthetic transport' : 'WebHID transport'}
                  </div>
                </div>
                <Badge variant={connection.state === 'connected' ? 'success' : busy ? 'warning' : 'outline'} className="gap-1.5">
                  <span className={cx('status-dot', connectionTone(connection))} />
                  {connectionLabel(connection)}
                </Badge>
              </div>

              <dl className="status-list">
                <div className="status-row"><dt>Device</dt><dd>{connection.info?.product ?? '—'}</dd></div>
                <div className="status-row"><dt>Serial</dt><dd>{connection.info?.serial ?? '—'}</dd></div>
                <div className="status-row"><dt>Firmware</dt><dd>{connection.info?.version ?? '—'}</dd></div>
                <div className="status-row"><dt>Build</dt><dd>{connection.info?.build || '—'}</dd></div>
                <div className="status-row"><dt>Last backup</dt><dd>{timeAgo(snapshot.receivedAt)}</dd></div>
              </dl>

              {connection.state === 'backup' && connection.progress ? (
                <div className="backup-progress mt-4">
                  <div className="backup-progress-head">
                    <span>Receiving files…</span>
                    <span>{connection.progress.files} files</span>
                  </div>
                  <Progress value={Math.min(96, connection.progress.files * 2.4)} />
                </div>
              ) : (
                <div className="status-foot">
                  <div className="mb-2.5 flex items-center justify-between text-[10.5px] text-muted-foreground">
                    <span>Indexed files</span>
                    <span className="font-mono text-foreground">{snapshot.fileCount}</span>
                  </div>
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => void requestBackup()}
                    disabled={connection.state !== 'connected' && connection.state !== 'backup'}
                  >
                    <RefreshCw size={14} className={connection.state === 'backup' ? 'spin' : undefined} />
                    Refresh backup
                  </Button>
                </div>
              )}
            </Card>
          </div>

          <div className="kpi-grid">
            {[
              {
                label: 'Applications',
                value: snapshot.apps.length,
                sub: `${snapshot.apps.filter((a) => !a.isSystem).length} user · ${snapshot.apps.filter((a) => a.isSystem).length} system`,
                icon: Layers,
              },
              {
                label: 'Programs',
                value: snapshot.programs.length,
                sub: 'PPL files at the root',
                icon: FileCode2,
              },
              {
                label: 'Notes',
                value: snapshot.notes.length,
                sub: 'Editable in the workspace',
                icon: StickyNote,
              },
              {
                label: 'Files indexed',
                value: snapshot.fileCount,
                sub: formatBytes(snapshot.totalBytes) + ' received',
                icon: HardDrive,
              },
            ].map((kpi) => {
              const Icon = kpi.icon;
              return (
                <Card key={kpi.label} className="kpi gap-0 p-0">
                  <div className="kpi-top">
                    <span>{kpi.label}</span>
                    <Icon size={13} />
                  </div>
                  <div className="kpi-value">{kpi.value}</div>
                  <div className="kpi-sub">{kpi.sub}</div>
                </Card>
              );
            })}
          </div>

          <div className="dash-columns section">
            <Card className="gap-0 overflow-hidden">
              <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
                <div className="flex items-center gap-2 text-[13px] font-semibold">
                  <Code2 size={14} className="text-brand" />
                  Continue working
                </div>
                <Link to="/apps" className="section-link">
                  All applications <ChevronRight size={12} />
                </Link>
              </div>
              {recent.length === 0 ? (
                <div className="px-5 py-8 text-center text-xs text-muted-foreground">
                  No editable apps yet. The shelf is a good place to start.
                </div>
              ) : (
                <div className="recent-list">
                  {recent.map((app) => {
                    const dirty = Boolean(drafts[app.name] && Object.keys(drafts[app.name]).length);
                    return (
                      <Link
                        key={app.name}
                        className="recent-item"
                        to={`/apps/${encodeURIComponent(app.name)}`}
                      >
                        <AppIcon icon={app.icon} size="md" />
                        <div className="recent-copy">
                          <div className="recent-name">
                            {app.name}
                            {dirty ? <span className="ml-2 inline-block size-1.5 rounded-full bg-warm align-middle" /> : null}
                          </div>
                          <div className="recent-meta">
                            {app.files.length} {app.files.length === 1 ? 'file' : 'files'} · {app.isSystem ? 'system app' : 'user app'}
                            {dirty ? ' · unsaved edits' : ''}
                          </div>
                        </div>
                        <span className="recent-open">Open <ChevronRight size={12} /></span>
                      </Link>
                    );
                  })}
                </div>
              )}
              <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-3">
                <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                  <CircuitBoard size={13} />
                  Ready for the WASM emulator drop-in
                </div>
                <Button size="sm" variant="ghost" onClick={() => navigate('/help')}>
                  Roadmap <ArrowRight size={12} />
                </Button>
              </div>
            </Card>

            <Card className="gap-0 overflow-hidden">
              <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
                <div className="flex items-center gap-2 text-[13px] font-semibold">
                  <Terminal size={14} className="text-brand" />
                  Link activity
                </div>
                <Link to="/console" className="section-link">Console <ChevronRight size={12} /></Link>
              </div>
              {activity.length === 0 ? (
                <div className="px-5 py-8 text-center text-xs text-muted-foreground">No traffic yet.</div>
              ) : (
                <div className="activity-list">
                  {activity.map((entry) => (
                    <div className="activity-item" key={entry.id}>
                      <span className={cx('activity-dot', entry.level)} />
                      <div className="activity-body">
                        <div className="activity-title">{entry.title}</div>
                        {entry.detail ? <div className="recent-meta truncate">{entry.detail}</div> : null}
                      </div>
                      <span className="activity-time">{formatTime(entry.at)}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="border-t border-border px-5 py-3">
                <Button variant="outline" size="sm" className="w-full" onClick={() => setDeviceOpen(true)}>
                  <Zap size={13} /> Device quick actions
                </Button>
              </div>
            </Card>
          </div>
        </>
      )}

      <div className="roadmap-card">
        <div className="roadmap-row">
          <div className="roadmap-icon"><CircuitBoard size={18} /></div>
          <div className="min-w-0 flex-1">
            <div className="text-[12.5px] font-semibold">Next stop: a full in-browser emulator</div>
            <div className="mt-0.5 text-[11.5px] leading-relaxed text-muted-foreground">
              The transport layer is deliberately isolated behind a <span className="font-mono text-[10.5px]">Transport</span> interface,
              so a WebAssembly core can be dropped in beside WebHID without touching the UI.
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => navigate('/help')}>
            <FolderTree size={13} /> Architecture
          </Button>
        </div>
      </div>
    </div>
  );
}
