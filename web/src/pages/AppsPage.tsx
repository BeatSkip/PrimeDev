import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AppWindow,
  Code2,
  Download,
  FileCode2,
  FileText,
  FolderOpen,
  RefreshCw,
  Search,
  Send,
  Wrench,
} from 'lucide-react';
import { useStore } from '@/store/useStore';
import { PageHead } from '@/components/PageHead';
import { AppIcon } from '@/components/AppIcon';
import { EmptyState } from '@/components/EmptyState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { exportApp } from '@/lib/exporters';
import { withDrafts, dirtyFileCount } from '@/lib/workspace';
import { cx, formatBytes } from '@/lib/format';
import { supportsWebHid } from '@/lib/hp/transport';
import type { AppFile, PrimeApp } from '@/lib/hp/types';

function fileHref(appName: string, fileName?: string) {
  const params = new URLSearchParams({ app: appName });
  if (fileName) params.set('file', fileName);
  return `/ide?${params.toString()}`;
}

export function AppsPage() {
  const navigate = useNavigate();
  const snapshot = useStore((s) => s.snapshot);
  const drafts = useStore((s) => s.drafts);
  const deleted = useStore((s) => s.deleted);
  const connection = useStore((s) => s.connection);
  const requestBackup = useStore((s) => s.requestBackup);
  const sendApp = useStore((s) => s.sendApp);
  const setConnectOpen = useStore((s) => s.setConnectOpen);
  const startDemo = useStore((s) => s.startDemo);

  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(null);

  const apps = snapshot?.apps ?? [];
  const connected = connection.state === 'connected' || connection.state === 'backup';

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const result = needle
      ? apps.filter((app) =>
          app.name.toLowerCase().includes(needle) ||
          app.note.toLowerCase().includes(needle) ||
          app.files.some((file) => file.name.toLowerCase().includes(needle)),
        )
      : apps;
    return [...result].sort((a, b) => a.name.localeCompare(b.name));
  }, [apps, query]);

  return (
    <div className="page apps-page">
      <PageHead
        eyebrow="Application shelf"
        title={<>Apps {snapshot ? <span className="page-count">{apps.length}</span> : null}</>}
        description={snapshot ? 'Tap an app to open its actions.' : undefined}
        actions={
          snapshot ? (
            <>
              <div className="apps-search">
                <Search size={14} />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Find an app"
                  className="h-8 border-0 bg-transparent pl-0 shadow-none focus-visible:ring-0"
                  aria-label="Search applications"
                />
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void requestBackup()}
                disabled={!connected || connection.state === 'backup'}
              >
                <RefreshCw size={13} className={connection.state === 'backup' ? 'spin' : undefined} />
                Refresh
              </Button>
            </>
          ) : undefined
        }
      />

      {!snapshot ? (
        <Card className="p-0">
          <EmptyState
            icon={<AppWindow size={22} />}
            title={connection.state === 'backup' ? 'Reading the calculator…' : 'No apps yet'}
            text={
              connection.state === 'backup'
                ? 'The calculator is sending its app list. This takes a few seconds.'
                : 'Connect a calculator, or try the demo to look around without hardware.'
            }
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={() => setConnectOpen(true)} disabled={!supportsWebHid()}>Connect</Button>
                <Button variant="outline" onClick={() => void startDemo()}>Demo</Button>
              </div>
            }
          />
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="p-0">
          <EmptyState
            icon={<Search size={22} />}
            title="No app found"
            text="Try a shorter search."
            action={<Button variant="outline" onClick={() => setQuery('')}>Clear search</Button>}
          />
        </Card>
      ) : (
        <div className="app-tiles">
          {filtered.map((app) => (
            <AppTile
              key={app.name}
              app={app}
              files={withDrafts(app, drafts, deleted).files}
              open={selected === app.name}
              dirty={dirtyFileCount(app, drafts, deleted)}
              connected={connected}
              onToggle={() => setSelected(selected === app.name ? null : app.name)}
              onStudio={(file) => navigate(fileHref(app.name, file))}
              onTools={() => navigate('/vars')}
              onExport={() => exportApp(app, drafts, deleted)}
              onSend={() => void sendApp(app.name)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function AppTile({
  app,
  files,
  open,
  dirty,
  connected,
  onToggle,
  onStudio,
  onTools,
  onExport,
  onSend,
}: {
  app: PrimeApp;
  files: AppFile[];
  open: boolean;
  dirty: number;
  connected: boolean;
  onToggle: () => void;
  onStudio: (file?: string) => void;
  onTools: () => void;
  onExport: () => void;
  onSend: () => void;
}) {
  return (
    <div className={cx('app-tile', open && 'is-open')}>
      <button className="app-tile-main" onClick={onToggle} aria-expanded={open}>
        <AppIcon icon={app.icon} size="xl" alt="" />
        <span className="app-tile-name">{app.name}</span>
        {dirty > 0 ? <span className="app-tile-dirty" title={`${dirty} unsaved`} /> : null}
      </button>

      {open ? (
        <div className="app-tile-detail">
          <div className="app-tile-heading">
            <span className="app-tile-kind">{app.isSystem ? 'System app' : 'User app'}</span>
            <span className="app-tile-meta">{files.length} files · {formatBytes(app.size)}</span>
          </div>
          <p className="app-tile-note">{app.note || 'No note stored for this app.'}</p>
          <div className="app-tile-actions">
            <Button size="sm" variant="outline" onClick={() => onStudio(files[0]?.name)}>
              <Code2 size={13} /> Studio
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="outline">
                  <Wrench size={13} /> Tools
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuLabel>{app.name}</DropdownMenuLabel>
                <DropdownMenuItem onSelect={() => onStudio(files.find((file) => file.kind === 'python')?.name ?? files[0]?.name)}>
                  <FileCode2 /> Python IDE
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => onStudio(files.find((file) => file.kind === 'ppl')?.name ?? files[0]?.name)}>
                  <FileText /> PPL IDE
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={onTools}>
                  <FolderOpen /> Parameters
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => onStudio(files[0]?.name)}>
                  <FolderOpen /> Files
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={onExport}>
                  <Download /> Export app
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={onSend} disabled={!connected}>
                  <Send /> Send to calculator
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          {dirty > 0 ? <Badge variant="warning" className="w-fit font-mono text-[9px]">{dirty} unsaved</Badge> : null}
        </div>
      ) : null}
    </div>
  );
}
