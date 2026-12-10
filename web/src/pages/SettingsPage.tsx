import { useState } from 'react';
import {
  Calculator,
  Download,
  HardDrive,
  MonitorSmartphone,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Usb,
} from 'lucide-react';
import { useStore, type Accent, type ThemeMode } from '@/store/useStore';
import { PageHead } from '@/components/PageHead';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useInstallPrompt } from '@/lib/pwa';
import { supportsWebHid } from '@/lib/hp/transport';
import { emulatorLinkable } from '@/lib/hp/emulator';
import { connectionLabel, deviceName } from '@/lib/status';
import { dirtyFileCount, hasDrafts } from '@/lib/workspace';
import { exportBackup } from '@/lib/exporters';
import { cx, formatBytes } from '@/lib/format';

const THEMES: Array<{ value: ThemeMode; label: string }> = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
  { value: 'system', label: 'System' },
];

const ACCENTS: Array<{ value: Accent; label: string; color: string }> = [
  { value: 'azure', label: 'Azure', color: '#3da5ff' },
  { value: 'amber', label: 'Amber', color: '#f5b544' },
  { value: 'mint', label: 'Mint', color: '#39d3a1' },
  { value: 'violet', label: 'Violet', color: '#a78bfa' },
];

export function SettingsPage() {
  const settings = useStore((s) => s.settings);
  const updateSettings = useStore((s) => s.updateSettings);
  const connection = useStore((s) => s.connection);
  const snapshot = useStore((s) => s.snapshot);
  const drafts = useStore((s) => s.drafts);
  const deleted = useStore((s) => s.deleted);
  const connectHid = useStore((s) => s.connectHid);
  const startDemo = useStore((s) => s.startDemo);
  const disconnect = useStore((s) => s.disconnect);
  const requestBackup = useStore((s) => s.requestBackup);
  const setConnectOpen = useStore((s) => s.setConnectOpen);
  const setInstallOpen = useStore((s) => s.setInstallOpen);
  const { canInstall } = useInstallPrompt();
  const [resetOpen, setResetOpen] = useState(false);

  const connected = connection.state === 'connected' || connection.state === 'backup';
  const pendingFiles = snapshot ? snapshot.apps.reduce((sum, app) => sum + dirtyFileCount(app, drafts, deleted), 0) : 0;
  const anyDrafts = hasDrafts(drafts) || Object.values(deleted).some((files) => files.length > 0);

  const resetLocalData = () => {
    localStorage.removeItem('primedev:v2');
    localStorage.removeItem('primedev:sidebar');
    location.reload();
  };

  return (
    <div className="page">
      <PageHead
        eyebrow="Preferences"
        title="Settings"
        description="Stored locally in this browser. No account, no server."
        actions={
          canInstall ? (
            <Button variant="outline" onClick={() => setInstallOpen(true)}>
              <Download size={14} /> Install app
            </Button>
          ) : undefined
        }
      />

      <div className="settings-wrap">
        <section className="settings-section">
          <div className="settings-section-head">
            <div className="settings-section-title">Appearance</div>
            <div className="settings-section-desc">Theme, accent and density apply instantly across the whole workspace.</div>
          </div>
          <div className="setting-row">
            <div className="setting-copy">
              <div className="setting-label">Colour theme</div>
              <div className="setting-desc">Follow the operating system or pin the workspace to dark or light.</div>
            </div>
            <div className="setting-control">
              <div className="theme-options">
                {THEMES.map((theme) => (
                  <button
                    key={theme.value}
                    className="theme-option"
                    aria-pressed={settings.theme === theme.value}
                    onClick={() => updateSettings({ theme: theme.value })}
                  >
                    <div className={cx('theme-preview', theme.value)}>
                      <i /><b />
                    </div>
                    <span>{theme.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="setting-row">
            <div className="setting-copy">
              <div className="setting-label">Accent</div>
              <div className="setting-desc">Used for primary actions, protocol highlights and the connection pill.</div>
            </div>
            <div className="setting-control">
              <div className="accent-swatches">
                {ACCENTS.map((accent) => (
                  <button
                    key={accent.value}
                    className="accent-swatch"
                    style={{ background: accent.color, color: accent.color }}
                    aria-label={accent.label}
                    aria-pressed={settings.accent === accent.value}
                    onClick={() => updateSettings({ accent: accent.value })}
                  />
                ))}
              </div>
            </div>
          </div>
          <div className="setting-row">
            <div className="setting-copy">
              <div className="setting-label">Density</div>
              <div className="setting-desc">Compact tightens rows and gutters for smaller laptop screens.</div>
            </div>
            <div className="setting-control">
              <ToggleGroup
                type="single"
                value={settings.density}
                onValueChange={(value) => value && updateSettings({ density: value as 'comfortable' | 'compact' })}
              >
                <ToggleGroupItem value="comfortable" className="text-[11px]">Comfortable</ToggleGroupItem>
                <ToggleGroupItem value="compact" className="text-[11px]">Compact</ToggleGroupItem>
              </ToggleGroup>
            </div>
          </div>
          <div className="setting-row">
            <div className="setting-copy">
              <div className="setting-label">Reduce motion</div>
              <div className="setting-desc">Disable page transitions and the spinning sync indicator.</div>
            </div>
            <div className="setting-control">
              <Switch checked={settings.reduceMotion} onCheckedChange={(checked) => updateSettings({ reduceMotion: checked })} />
            </div>
          </div>
        </section>

        <section className="settings-section">
          <div className="settings-section-head">
            <div className="settings-section-title">Studio</div>
            <div className="settings-section-desc">CodeMirror preferences for Python, PPL and notes.</div>
          </div>
          <div className="setting-row">
            <div className="setting-copy">
              <div className="setting-label">Editor font size</div>
              <div className="setting-desc">Applied live through the <code className="font-mono text-[10.5px]">--editor-font-size</code> variable.</div>
            </div>
            <div className="setting-control">
              <input
                type="range"
                min={11}
                max={18}
                step={1}
                value={settings.editorFontSize}
                onChange={(event) => updateSettings({ editorFontSize: Number(event.target.value) })}
                className="w-36 accent-[var(--brand)]"
                aria-label="Editor font size"
              />
              <span className="settings-value">{settings.editorFontSize}px</span>
            </div>
          </div>
          <div className="setting-row">
            <div className="setting-copy">
              <div className="setting-label">Soft wrap long lines</div>
              <div className="setting-desc">Wrap at the viewport edge instead of scrolling horizontally.</div>
            </div>
            <div className="setting-control">
              <Switch checked={settings.editorLineWrap} onCheckedChange={(checked) => updateSettings({ editorLineWrap: checked })} />
            </div>
          </div>
        </section>

        <section className="settings-section">
          <div className="settings-section-head">
            <div className="settings-section-title">Calculator link</div>
            <div className="settings-section-desc">
              {connected ? `${deviceName(connection)} · ${connectionLabel(connection)}` : 'No calculator attached.'}
            </div>
          </div>
          <div className="setting-row">
            <div className="setting-copy">
              <div className="setting-label">Status</div>
              <div className="setting-desc">
                {connection.info
                  ? `${connection.info.version} · build ${connection.info.build} · serial ${connection.info.serial}`
                  : 'WebHID exposes the calculator directly to this tab. No drivers, no bridge. The emulator plugs in the same way.'}
              </div>
            </div>
            <div className="setting-control">
              <Badge variant={connected ? (connection.mode === 'demo' ? 'warning' : 'success') : 'outline'} className="font-mono text-[9.5px] uppercase">
                {connected ? (connection.mode === 'demo' ? 'demo link' : connection.mode === 'emulator' ? 'emulator usb' : 'hid live') : 'offline'}
              </Badge>
              {connected ? (
                <>
                  <Button size="sm" variant="outline" onClick={() => void requestBackup()}>
                    <RefreshCw size={12} /> Back up
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => void disconnect()}>Disconnect</Button>
                </>
              ) : (
                <>
                  <Button size="sm" onClick={() => setConnectOpen(true)} disabled={!supportsWebHid() && !emulatorLinkable()}>
                    <Usb size={12} /> Connect
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => void startDemo()}>
                    <Sparkles size={12} /> Demo
                  </Button>
                </>
              )}
            </div>
          </div>
          <div className="setting-row">
            <div className="setting-copy">
              <div className="setting-label">Back up automatically after connecting</div>
              <div className="setting-desc">Pulls the app list, notes, variables and the file index as soon as the handshake finishes.</div>
            </div>
            <div className="setting-control">
              <Switch checked={settings.autoBackup} onCheckedChange={(checked) => updateSettings({ autoBackup: checked })} />
            </div>
          </div>
          <div className="setting-row">
            <div className="setting-copy">
              <div className="setting-label">Open the demo when no calculator is found</div>
              <div className="setting-desc">Keeps the hosted version explorable on browsers without WebHID.</div>
            </div>
            <div className="setting-control">
              <Switch checked={settings.demoAutoStart} onCheckedChange={(checked) => updateSettings({ demoAutoStart: checked })} />
            </div>
          </div>
          <div className="setting-row">
            <div className="setting-copy">
              <div className="setting-label">WebHID availability</div>
              <div className="setting-desc">Requires a Chromium browser (Chrome, Edge, Arc) on desktop, served over HTTPS or localhost.</div>
            </div>
            <div className="setting-control">
              <Badge variant={supportsWebHid() ? 'success' : 'warning'} className="font-mono text-[9.5px]">
                {supportsWebHid() ? 'AVAILABLE' : 'UNAVAILABLE'}
              </Badge>
            </div>
          </div>
        </section>

        <section className="settings-section">
          <div className="settings-section-head">
            <div className="settings-section-title">Local data</div>
            <div className="settings-section-desc">Snapshots, drafts and notebooks never leave this device.</div>
          </div>
          <div className="setting-row">
            <div className="setting-copy">
              <div className="setting-label">Backup snapshot</div>
              <div className="setting-desc">
                {snapshot
                  ? `${snapshot.apps.length} apps · ${snapshot.fileCount} files · ${formatBytes(snapshot.totalBytes)} · captured ${new Date(snapshot.receivedAt).toLocaleDateString()}`
                  : 'No snapshot stored yet.'}
              </div>
            </div>
            <div className="setting-control">
              <Button size="sm" variant="outline" onClick={() => snapshot && exportBackup(snapshot)} disabled={!snapshot}>
                <Save size={12} /> Export JSON
              </Button>
            </div>
          </div>
          <div className="setting-row">
            <div className="setting-copy">
              <div className="setting-label">Unsaved app edits</div>
              <div className="setting-desc">
                {pendingFiles ? `${pendingFiles} file edits are waiting in the studio.` : 'No drafts waiting to be sent.'}
                {anyDrafts ? ' Drafts are persisted locally.' : ''}
              </div>
            </div>
            <div className="setting-control">
              <Badge variant={pendingFiles ? 'warning' : 'outline'} className="font-mono text-[9.5px]">
                {pendingFiles} PENDING
              </Badge>
            </div>
          </div>
          <div className="setting-row">
            <div className="setting-copy">
              <div className="setting-label">Reset everything</div>
              <div className="setting-desc">Clears the stored snapshot, notes and preferences, then reloads.</div>
            </div>
            <div className="setting-control">
              <Button size="sm" variant="outline" className="text-destructive" onClick={() => setResetOpen(true)}>
                <Trash2 size={12} /> Reset local data
              </Button>
            </div>
          </div>
        </section>

        <section className="settings-section">
          <div className="settings-section-head">
            <div className="settings-section-title">About</div>
            <div className="settings-section-desc">PrimeDev 2.0 · the static revival of the original Blazor prototype.</div>
          </div>
          <div className="about-grid">
            <dl className="about-item"><dt>Version</dt><dd>2.0.0 · PWA</dd></dl>
            <dl className="about-item"><dt>Stack</dt><dd>React 19 · Vite 6 · Tailwind 4</dd></dl>
            <dl className="about-item"><dt>Transport</dt><dd>WebHID or emulated USB · protocol frame V2</dd></dl>
            <dl className="about-item">
              <dt>Source</dt>
              <dd><a className="link-accent" href="https://github.com/BeatSkip/PrimeDev" target="_blank" rel="noreferrer">github.com/BeatSkip/PrimeDev</a></dd>
            </dl>
          </div>
          <Separator />
          <div className="flex flex-wrap items-center gap-2 px-5 py-4 text-[10.5px] text-muted-foreground">
            <MonitorSmartphone size={13} />
            Installs as a standalone window and works offline once the service worker caches the shell.
            <span className="ml-auto inline-flex items-center gap-1.5"><Calculator size={12} /> G2 primary · G1 experimental</span>
            <span className="inline-flex items-center gap-1.5"><HardDrive size={12} /> local-only storage</span>
          </div>
        </section>

        <div className="settings-section danger-zone">
          <div className="settings-section-head">
            <div className="settings-section-title">Device maintenance</div>
            <div className="settings-section-desc">These actions talk to the calculator and cannot be undone.</div>
          </div>
          <div className="setting-row">
            <div className="setting-copy">
              <div className="setting-label">Re-run the handshake</div>
              <div className="setting-desc">Drops the current session and asks WebHID for the calculator again.</div>
            </div>
            <div className="setting-control">
              <Button size="sm" variant="outline" onClick={() => { void (async () => { await disconnect(); await connectHid(); })(); }} disabled={!supportsWebHid()}>
                <RotateCcw size={12} /> Reconnect
              </Button>
            </div>
          </div>
        </div>
      </div>

      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Reset local data?</DialogTitle>
            <DialogDescription>
              This removes the stored backup, app drafts, note edits and preferences from this browser. Nothing is deleted from the calculator.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={resetLocalData}><Trash2 size={14} /> Reset and reload</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
