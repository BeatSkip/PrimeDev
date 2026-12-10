import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Bug,
  Calculator,
  Cpu,
  ExternalLink,
  FileCode2,
  Github,
  Keyboard,
  Terminal,
  Puzzle,
  ShieldCheck,
  Sparkles,
  Usb,
  Wand2,
} from 'lucide-react';
import { useStore } from '@/store/useStore';
import { PageHead } from '@/components/PageHead';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { supportsWebHid } from '@/lib/hp/transport';
import { Kbd } from '@/components/ui/kbd';

const STEPS = [
  {
    icon: Usb,
    title: 'Connect over WebHID',
    text: 'Plug the Prime in with USB, wake it, then choose Connect. The handshake reads the serial, firmware and build, rejects builds older than 10591 and negotiates frame protocol V2.',
    action: { label: 'Open connect dialog', to: '/apps?connect=1' },
  },
  {
    icon: FileCode2,
    title: 'Pull a backup',
    text: 'The 0xF9 backup walks the app directory, programs, notes, variables and the raw file index. Compressed entries are inflated in the browser with zlib before parsing.',
    action: { label: 'See your apps', to: '/apps' },
  },
  {
    icon: FileCode2,
    title: 'Edit and send back',
    text: 'Open the Studio, edit Python or PPL sources with CodeMirror, then send the app. PrimeDev rebuilds the full app directory and delivers a single 0xF7 payload.',
    action: { label: 'Open the studio', to: '/ide' },
  },
];

const SHORTCUTS: Array<[string, string]> = [
  ['Shortcut help', '?'],
  ['Go to Apps', 'G A'],
  ['Go to Studio', 'G I'],
  ['Go to Files', 'G F'],
  ['Toggle emulator', 'G E'],
  ['Send active app', 'mod S'],
  ['Close dialog', 'Esc'],
];

const ROADMAP = [
  { status: 'done', title: 'Static PWA core', text: 'Installable shell, offline cache, GitHub Pages base path.' },
  { status: 'done', title: 'WebHID transport', text: 'Handshake, frame V2, zlib, screenshots, backup and app upload.' },
  { status: 'done', title: 'Studio', text: 'CodeMirror with Python and a hand-written PPL mode, draft tracking, export.' },
  { status: 'done', title: 'Write-back for notes', text: 'Notes and programs go back as plain 0xF7 files with their CRC; apps keep their original header.' },
  { status: 'next', title: 'Write-back for variables', text: 'Lists, matrices and reals have no verified write path yet.' },
  { status: 'done', title: 'WASM emulator', text: 'The right-side dock runs WasmPrime; connect to it over a virtual USB cable, like a calculator.' },
];

export function HelpPage() {
  const snapshot = useStore((s) => s.snapshot);
  const setConnectOpen = useStore((s) => s.setConnectOpen);
  const startDemo = useStore((s) => s.startDemo);

  return (
    <div className="page">
      <PageHead
        eyebrow="Handbook"
        title="Help & protocol notes"
        description="A static front-end for the HP Prime USB protocol. Everything runs in this tab."
        actions={
          <>
            <Button variant="outline" asChild>
              <a href="https://github.com/BeatSkip/PrimeDev" target="_blank" rel="noreferrer">
                <Github size={14} /> Repository
              </a>
            </Button>
            <Button onClick={() => setConnectOpen(true)} disabled={!supportsWebHid()}>
              <Usb size={14} /> Connect
            </Button>
          </>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-4 py-3">
        <Badge variant={supportsWebHid() ? 'success' : 'warning'} className="font-mono text-[9.5px]">
          {supportsWebHid() ? 'WEBHID READY' : 'WEBHID MISSING'}
        </Badge>
        <span className="text-[11.5px] text-muted-foreground">
          {supportsWebHid()
            ? 'This browser can talk to the calculator. Plug in a Prime G2 (G1 is experimental) and press Connect.'
            : 'Use desktop Chrome, Edge or another Chromium browser over HTTPS to reach the calculator. The demo still works everywhere.'}
        </span>
        {!snapshot ? (
          <Button variant="ghost" size="sm" className="ml-auto" onClick={() => void startDemo()}>
            <Sparkles size={12} /> Start demo
          </Button>
        ) : null}
      </div>

      <div className="help-grid">
        {STEPS.map((step, index) => {
          const Icon = step.icon;
          return (
            <div className="help-card" key={step.title}>
              <div className="help-step"><Icon size={15} /></div>
              <h3>{index + 1}. {step.title}</h3>
              <p>{step.text}</p>
              <Button variant="link" size="sm" className="mt-2 h-auto justify-start px-0" asChild>
                <Link to={step.action.to}>{step.action.label} <ArrowRight size={12} /></Link>
              </Button>
            </div>
          );
        })}
      </div>

      <div className="mt-5 grid items-start gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Card className="gap-0 p-0">
          <div className="flex items-center gap-2 border-b border-border px-5 py-3.5">
            <BookOpen size={14} className="text-brand" />
            <span className="text-[12.5px] font-semibold">How the connection works</span>
          </div>
          <div className="prose px-5 py-4">
            <h3>Discovery</h3>
            <p>
              Frames are exchanged over WebHID report 1 in both directions. PrimeDev filters on vendor
              <span className="font-mono"> 0x03F0</span> and product IDs <span className="font-mono">0x2441</span> (G2),
              <span className="font-mono"> 0x0441</span> (G1 rev A) and <span className="font-mono">0x1541</span> (G1 rev C).
            </p>
            <h3>Handshake</h3>
            <p>
              The legacy <span className="font-mono">0x00 / 0xFA</span> info request returns the serial and firmware block.
              PrimeDev then requests protocol V2 with <span className="font-mono">0xFF / 0xEC</span>, which unlocks
              multi-block messages, acknowledgements and resends.
            </p>
            <h3>Safety</h3>
            <p>
              Firmware older than build 10591 is refused because its frame layout differs. Every upload is echoed back as a
              CRC-16 checked payload before the calculator commits.
            </p>
          </div>
        </Card>

        <Card className="gap-0 p-0">
          <div className="flex items-center gap-2 border-b border-border px-5 py-3.5">
            <Keyboard size={14} className="text-brand" />
            <span className="text-[12.5px] font-semibold">Keyboard shortcuts</span>
          </div>
          <div className="p-4">
            <table className="shortcut-table">
              <tbody>
                {SHORTCUTS.map(([label, keys]) => (
                  <tr key={label}>
                    <td>{label}</td>
                    <td>
                      <span className="shortcut-keys">
                        {keys.split(' ').map((key) => (
                          <Kbd key={key} className="font-mono">{key === 'mod' ? '⌘' : key}</Kbd>
                        ))}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <section className="mt-5 grid gap-4 lg:grid-cols-2">
        <Card className="gap-0 p-0">
          <div className="flex items-center gap-2 border-b border-border px-5 py-3.5">
            <Cpu size={14} className="text-brand" />
            <span className="text-[12.5px] font-semibold">Supported hardware</span>
          </div>
          <div className="p-5">
            <div className="grid gap-2">
              {[
                ['HP Prime G2', '0x2441', 'Recommended · build 2.1+'],
                ['HP Prime G1 rev C', '0x1541', 'Experimental · firmware ≥ 10591'],
                ['HP Prime G1 rev A', '0x0441', 'Experimental · firmware ≥ 10591'],
              ].map(([name, pid, note]) => (
                <div key={pid} className="flex items-center gap-3 rounded-lg border border-border bg-surface-2 px-3.5 py-2.5">
                  <Calculator size={14} className="text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[12px] font-medium">{name}</div>
                    <div className="text-[10px] text-muted-foreground">{note}</div>
                  </div>
                  <span className="font-mono text-[10px] text-muted-foreground">{pid}</span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[10.5px] leading-relaxed text-muted-foreground">
              Virtual calculators and the iOS/Android app do not expose WebHID and cannot be used from a browser. The
              WasmPrime emulator in the side panel can: it connects like a G1 on USB.
            </p>
          </div>
        </Card>

        <Card className="gap-0 p-0">
          <div className="flex items-center gap-2 border-b border-border px-5 py-3.5">
            <ShieldCheck size={14} className="text-brand" />
            <span className="text-[12.5px] font-semibold">Privacy & offline</span>
          </div>
          <div className="prose px-5 py-4">
            <h3>Local by design</h3>
            <p>
              The app is static files on a CDN. Backups, drafts, notes and settings stay in this browser's storage; no
              telemetry and no upload endpoint exist.
            </p>
            <h3>Installed</h3>
            <p>
              A service worker precaches the shell and app icons. Use <span className="font-mono">Settings → Install app</span>
              to run PrimeDev in its own window. Updates are applied on the next navigation.
            </p>
            <h3>Hosting</h3>
            <p>
              Deployed from GitHub Pages with a configurable <span className="font-mono">VITE_BASE</span>, so it can live at a
              project sub-path or a custom domain.
            </p>
          </div>
        </Card>
      </section>

      <section className="section">
        <div className="section-head">
          <div className="section-title"><Wand2 size={14} /> Roadmap</div>
          <Badge variant="outline" className="font-mono text-[9px]">v2.0.0</Badge>
        </div>
        <div className="grid gap-2 md:grid-cols-2">
          {ROADMAP.map((item) => (
            <div key={item.title} className="flex gap-3 rounded-xl border border-border bg-surface px-4 py-3.5">
              <div className="mt-0.5">
                {item.status === 'done' ? (
                  <span className="grid size-6 place-items-center rounded-full bg-[rgba(57,211,161,0.12)] text-ok"><ShieldCheck size={13} /></span>
                ) : (
                  <span className="grid size-6 place-items-center rounded-full bg-[var(--brand-weak)] text-brand"><Puzzle size={13} /></span>
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[12px] font-medium">{item.title}</span>
                  <Badge variant={item.status === 'done' ? 'success' : item.status === 'progress' ? 'warning' : 'outline'} className="font-mono text-[8.5px] uppercase">
                    {item.status === 'done' ? 'shipped' : item.status === 'progress' ? 'in progress' : 'next'}
                  </Badge>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{item.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-6 flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-border-strong px-5 py-4">
        <Bug size={16} className="text-warm" />
        <div className="min-w-0 flex-1">
          <div className="text-[12px] font-medium">Something not matching the protocol?</div>
          <div className="text-[11px] text-muted-foreground">
            The console keeps the last 500 frames with hex dumps — attach an export to an issue.
          </div>
        </div>
        <Button variant="outline" size="sm" asChild>
          <a href="https://github.com/BeatSkip/PrimeDev/issues" target="_blank" rel="noreferrer">
            <ExternalLink size={12} /> Report an issue
          </a>
        </Button>
        <Button variant="ghost" size="sm" asChild>
          <Link to="/console"><Terminal size={12} /> Open console</Link>
        </Button>
      </section>

      <footer className="mt-8 flex flex-wrap items-center gap-3 border-t border-border pt-4 text-[10.5px] text-muted-foreground">
        <Github size={12} /> Built by the PrimeDev contributors · not affiliated with HP.
        <span className="ml-auto">Original Blazor prototype · revived as a static PWA</span>
      </footer>
    </div>
  );
}
