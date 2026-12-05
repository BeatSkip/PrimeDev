import { useDeferredValue, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AppWindow,
  ArrowUpRight,
  Code2,
  Copy,
  Download,
  FileCode2,
  FileImage,
  FileText,
  File as FileIcon,
  FolderOpen,
  Grid2X2,
  List,
  MoreHorizontal,
  RefreshCw,
  Search,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import { useStore } from '@/store/useStore';
import { PageHead } from '@/components/PageHead';
import { AppIcon } from '@/components/AppIcon';
import { EmptyState } from '@/components/EmptyState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { exportApp, exportBackup } from '@/lib/exporters';
import { withDrafts, dirtyFileCount } from '@/lib/workspace';
import { cx, formatBytes } from '@/lib/format';
import { supportsWebHid } from '@/lib/hp/transport';
import type { AppFile, PrimeApp } from '@/lib/hp/types';

type Filter = 'all' | 'system' | 'user' | 'python' | 'ppl';

const FILE_ICONS: Record<string, typeof FileCode2> = {
  python: FileCode2,
  ppl: FileCode2,
  note: FileText,
  image: FileImage,
  data: FolderOpen,
  binary: FileIcon,
};

function fileHref(appName: string, fileName?: string) {
  const params = new URLSearchParams({ app: appName });
  if (fileName) params.set('file', fileName);
  return `/ide?${params.toString()}`;
}

export function AppsPage() {
  const navigate = useNavigate();
  const { appName } = useParams();
  const snapshot = useStore((s) => s.snapshot);
  const drafts = useStore((s) => s.drafts);
  const deleted = useStore((s) => s.deleted);
  const connection = useStore((s) => s.connection);
  const requestBackup = useStore((s) => s.requestBackup);
  const sendApp = useStore((s) => s.sendApp);
  const addToast = useStore((s) => s.addToast);
  const setConnectOpen = useStore((s) => s.setConnectOpen);
  const startDemo = useStore((s) => s.startDemo);

  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState('name');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [detailTab, setDetailTab] = useState('files');

  const apps = snapshot?.apps ?? [];
  const selectedName = appName ?? null;
  const selected = apps.find((app) => app.name === selectedName) ?? null;

  const filtered = useMemo(() => {
    const needle = deferredQuery.trim().toLowerCase();
    let result = apps.filter((app) => {
      if (filter === 'system' && !app.isSystem) return false;
      if (filter === 'user' && app.isSystem) return false;
      if (filter === 'python' && !app.files.some((file) => file.name.endsWith('.py'))) return false;
      if (filter === 'ppl' && !app.files.some((file) => file.kind === 'ppl')) return false;
      if (!needle) return true;
      return (
        app.name.toLowerCase().includes(needle) ||
        app.note.toLowerCase().includes(needle) ||
        app.files.some((file) => file.name.toLowerCase().includes(needle))
      );
    });
    result = [...result].sort((a, b) => {
      if (sort === 'files') return b.files.length - a.files.length || a.name.localeCompare(b.name);
      if (sort === 'size') return b.size - a.size || a.name.localeCompare(b.name);
      if (sort === 'type') return a.baseApp - b.baseApp || a.name.localeCompare(b.name);
      return a.name.localeCompare(b.name);
    });
    return result;
  }, [apps, deferredQuery, filter, sort]);

  const closeSheet = () => navigate('/apps');
  const openApp = (app: PrimeApp) => navigate(`/apps/${encodeURIComponent(app.name)}`);
  const connected = connection.state === 'connected' || connection.state === 'backup';

  const copyName = async (name: string) => {
    try {
      await navigator.clipboard.writeText(name);
      addToast('success', 'Copied to clipboard', name);
    } catch {
      addToast('warning', 'Clipboard unavailable', name);
    }
  };

  const send = async (app: PrimeApp) => {
    await sendApp(app.name);
  };

  return (
    <div className="page">
      <PageHead
        eyebrow="Application shelf"
        title="Applications"
        description={
          snapshot
            ? `${apps.length} applications on the calculator — ${apps.filter((a) => a.isSystem).length} system, ${apps.filter((a) => !a.isSystem).length} user. Open any app to inspect its files or jump straight into the studio.`
            : 'Applications appear here after a backup. Use demo data to see the shelf right away.'
        }
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => void requestBackup()}
              disabled={!connected || connection.state === 'backup'}
            >
              <RefreshCw size={14} className={connection.state === 'backup' ? 'spin' : undefined} />
              Refresh
            </Button>
            <Button
              variant="outline"
              onClick={() => snapshot && exportBackup(snapshot)}
              disabled={!snapshot}
            >
              <Download size={14} />
              Export backup
            </Button>
            <Button onClick={() => navigate('/ide')}>
              <Code2 size={14} />
              Open Studio
            </Button>
          </>
        }
      />

      {!snapshot ? (
        <Card className="p-0">
          <EmptyState
            icon={<AppWindow size={22} />}
            title={connection.state === 'backup' ? 'Receiving application shelf…' : 'No applications loaded yet'}
            text={
              connection.state === 'backup'
                ? 'The calculator is streaming its file list. This usually takes a few seconds.'
                : 'Connect a calculator over WebHID, or explore a complete demo backup without hardware.'
            }
            action={
              <div className="flex gap-2">
                <Button onClick={() => setConnectOpen(true)} disabled={!supportsWebHid()}>Connect calculator</Button>
                <Button variant="outline" onClick={() => void startDemo()}>Explore demo</Button>
              </div>
            }
          />
        </Card>
      ) : (
        <>
          <div className="apps-toolbar">
            <div className="relative flex-1 min-w-[200px] max-w-[340px]">
              <Search size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search apps, notes or files…"
                className="h-8 pl-9"
                aria-label="Search applications"
              />
            </div>
            <ToggleGroup
              type="single"
              value={filter}
              onValueChange={(value) => value && setFilter(value as Filter)}
              aria-label="Filter applications"
            >
              {(['all', 'system', 'user', 'python', 'ppl'] as Filter[]).map((value) => (
                <ToggleGroupItem key={value} value={value} className="px-2.5 text-[11px] capitalize">
                  {value === 'ppl' ? 'PPL' : value}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <div className="ml-auto flex items-center gap-2">
              <span className="hidden font-mono text-[10px] text-muted-foreground sm:inline">{filtered.length} shown</span>
              <Select value={sort} onValueChange={setSort}>
                <SelectTrigger size="sm" className="w-[132px]" aria-label="Sort applications">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="name">Name A–Z</SelectItem>
                  <SelectItem value="files">Most files</SelectItem>
                  <SelectItem value="size">Largest first</SelectItem>
                  <SelectItem value="type">App type</SelectItem>
                </SelectContent>
              </Select>
              <ToggleGroup type="single" value={view} onValueChange={(value) => value && setView(value as 'grid' | 'list')}>
                <ToggleGroupItem value="grid" aria-label="Grid view"><Grid2X2 size={13} /></ToggleGroupItem>
                <ToggleGroupItem value="list" aria-label="List view"><List size={13} /></ToggleGroupItem>
              </ToggleGroup>
            </div>
          </div>

          {filtered.length === 0 ? (
            <Card className="p-0">
              <EmptyState
                icon={<Search size={22} />}
                title="No applications match"
                text="Try a different search term or clear the filters to see the whole shelf."
                action={<Button variant="outline" onClick={() => { setQuery(''); setFilter('all'); }}>Clear filters</Button>}
              />
            </Card>
          ) : view === 'grid' ? (
            <div className="app-grid">
              {filtered.map((app) => {
                const merged = withDrafts(app, drafts, deleted);
                const dirty = dirtyFileCount(app, drafts, deleted);
                return (
                  <div
                    key={app.name}
                    className={cx('app-card', selectedName === app.name && 'selected')}
                    onClick={() => openApp(app)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') openApp(app);
                    }}
                  >
                    {dirty > 0 ? <span className="app-badge-dirty" /> : null}
                    <div className="app-card-top">
                      <AppIcon icon={app.icon} size="md" alt={`${app.name} icon`} />
                      <div className="min-w-0 flex-1">
                        <div className="app-card-name">{app.name}</div>
                        <div className="app-card-kind">
                          {app.isSystem ? 'SYS' : 'USER'} · 0x{app.baseApp.toString(16).padStart(2, '0')} · {formatBytes(app.size)}
                        </div>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild onClick={(event) => event.stopPropagation()}>
                          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${app.name}`}>
                            <MoreHorizontal size={15} />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" onClick={(event) => event.stopPropagation()}>
                          <DropdownMenuLabel>Application</DropdownMenuLabel>
                          <DropdownMenuItem onSelect={() => navigate(fileHref(app.name, merged.files[0]?.name))}>
                            <Code2 /> Open in Studio
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => openApp(app)}>
                            <FolderOpen /> Inspect files
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => void copyName(app.name)}>
                            <Copy /> Copy name
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onSelect={() => exportApp(app, drafts, deleted)}>
                            <Download /> Export app
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={() => void send(app)}
                            disabled={!connected}
                          >
                            <Upload /> Send to calculator
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <p className="app-card-note">{app.note || 'No app note was stored on the calculator.'}</p>
                    <div className="app-card-foot">
                      <Badge variant="outline" className="font-mono text-[9px]">
                        {merged.files.length} {merged.files.length === 1 ? 'FILE' : 'FILES'}
                      </Badge>
                      {dirty > 0 ? (
                        <Badge variant="warning" className="font-mono text-[9px]">{dirty} UNSAVED</Badge>
                      ) : null}
                      <span className="spacer" />
                      <span className="truncate">{formatBytes(app.size)}</span>
                      <ArrowUpRight size={13} className="app-card-arrow" />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="app-list">
              {filtered.map((app) => {
                const dirty = dirtyFileCount(app, drafts, deleted);
                return (
                  <button key={app.name} className="app-row" onClick={() => openApp(app)}>
                    <AppIcon icon={app.icon} size="sm" />
                    <div className="app-row-main">
                      <div className="app-row-name">{app.name}</div>
                      <div className="app-row-meta">
                        {app.isSystem ? 'System app' : 'User app'} · {app.note || 'No note'}
                      </div>
                    </div>
                    <div className="app-row-stats">
                      {dirty > 0 ? <Badge variant="warning" className="font-mono text-[9px]">{dirty} unsaved</Badge> : null}
                      <span>{app.files.length} files</span>
                      <span>{formatBytes(app.size)}</span>
                      <ArrowUpRight size={13} />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}

      <Sheet open={Boolean(selected)} onOpenChange={(open) => { if (!open) closeSheet(); }}>
        <SheetContent side="right" className="w-full gap-0 p-0 sm:max-w-[480px]" showCloseButton={false}>
          {selected ? (
            <>
              <SheetHeader className="sr-only">
                <SheetTitle>{selected.name}</SheetTitle>
                <SheetDescription>Application details and files</SheetDescription>
              </SheetHeader>
              <div className="app-sheet-hero">
                <div className="flex items-start gap-3">
                  <AppIcon icon={selected.icon} size="xl" alt="" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h2 className="app-sheet-name">{selected.name}</h2>
                    </div>
                    <div className="app-sheet-tags">
                      <Badge variant={selected.isSystem ? 'outline' : 'brand'} className="font-mono text-[9.5px]">
                        {selected.isSystem ? 'SYSTEM' : 'USER'}
                      </Badge>
                      <Badge variant="outline" className="font-mono text-[9.5px]">
                        BASE 0x{selected.baseApp.toString(16).padStart(2, '0')}
                      </Badge>
                      <Badge variant="outline" className="font-mono text-[9.5px]">{formatBytes(selected.size)}</Badge>
                    </div>
                  </div>
                  <Button variant="ghost" size="icon-sm" onClick={closeSheet} aria-label="Close">
                    <span className="text-lg leading-none">×</span>
                  </Button>
                </div>
                <p className="app-sheet-note">
                  {selected.note || 'This application has no stored note.'}
                </p>
              </div>

              <Tabs value={detailTab} onValueChange={setDetailTab} className="gap-0 flex-1 min-h-0">
                <div className="px-5 pt-3">
                  <TabsList className="w-full">
                    <TabsTrigger value="files">Files</TabsTrigger>
                    <TabsTrigger value="details">Details</TabsTrigger>
                  </TabsList>
                </div>
                <SheetBody>
                  <TabsContent value="files" className="m-0">
                    <div className="sheet-section">
                      <div className="sheet-section-head">
                        <span className="sheet-section-title">
                          Files · {withDrafts(selected, drafts, deleted).files.length}
                        </span>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => navigate(fileHref(selected.name))}
                        >
                          Open folder <ArrowUpRight size={12} />
                        </Button>
                      </div>
                      <div className="file-list">
                        {withDrafts(selected, drafts, deleted).files.length === 0 ? (
                          <div className="px-4 py-8 text-center">
                            <div className="mx-auto grid size-10 place-items-center rounded-xl border border-border bg-surface-2 text-muted-foreground">
                              <FileCode2 size={17} />
                            </div>
                            <div className="mt-3 text-[12px] font-medium">No editable files</div>
                            <p className="mx-auto mt-1 max-w-[260px] text-[10.5px] leading-relaxed text-muted-foreground">
                              This app stores its configuration inside the calculator. Python and PPL sources appear here once they are added on the device.
                            </p>
                            <Button size="sm" variant="outline" className="mt-3" onClick={() => navigate('/files')}>
                              Browse the file index
                            </Button>
                          </div>
                        ) : (
                          withDrafts(selected, drafts, deleted).files.map((file) => (
                            <FileRow key={file.name} file={file} onOpen={() => navigate(fileHref(selected.name, file.name))} />
                          ))
                        )}
                      </div>
                    </div>
                  </TabsContent>
                  <TabsContent value="details" className="m-0">
                    <div className="meta-grid">
                      <div className="meta-item"><dt>Application</dt><dd>{selected.name}</dd></div>
                      <div className="meta-item"><dt>Kind</dt><dd>{selected.isSystem ? 'System' : 'User'}</dd></div>
                      <div className="meta-item"><dt>Base app</dt><dd>0x{selected.baseApp.toString(16).padStart(2, '0')}</dd></div>
                      <div className="meta-item"><dt>Files</dt><dd>{withDrafts(selected, drafts, deleted).files.length}</dd></div>
                      <div className="meta-item"><dt>Payload</dt><dd>{formatBytes(selected.size)}</dd></div>
                      <div className="meta-item"><dt>Unsaved</dt><dd>{dirtyFileCount(selected, drafts, deleted)}</dd></div>
                    </div>
                    <div className="sheet-section">
                      <div className="sheet-section-title mb-2">App note</div>
                      <div className="inspector-note max-h-none">
                        {selected.note || 'No note stored on the calculator.'}
                      </div>
                    </div>
                  </TabsContent>
                </SheetBody>
              </Tabs>

              <div className="app-sheet-actions border-t border-border bg-surface-2">
                <Button className="flex-1" onClick={() => navigate(fileHref(selected.name, withDrafts(selected, drafts, deleted).files[0]?.name))}>
                  <Code2 size={14} /> Open in Studio
                </Button>
                <Button
                  variant="outline"
                  onClick={() => void send(selected)}
                  disabled={!connected}
                >
                  <Send size={14} /> Send
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="icon" aria-label="More actions">
                      <MoreHorizontal size={15} />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => exportApp(selected, drafts, deleted)}>
                      <Download /> Export app
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => void copyName(selected.name)}>
                      <Copy /> Copy name
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem disabled className="text-muted-foreground">
                      <Trash2 /> Delete is disabled for now
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function FileRow({ file, onOpen }: { file: AppFile; onOpen: () => void }) {
  const Icon = FILE_ICONS[file.kind] ?? FileIcon;
  return (
    <button className="file-row" onClick={onOpen}>
      <span className={cx('file-icon', file.kind)}><Icon size={13} /></span>
      <span className="file-row-name">{file.name}</span>
      {file.edited ? <span className="file-row-dirty" title="Unsaved edits" /> : null}
      <span className="file-row-size">{formatBytes(file.size)}</span>
      <span className="text-[9px] uppercase tracking-wider text-muted-foreground">{file.kind}</span>
      <ArrowUpRight size={12} className="text-muted-foreground" />
    </button>
  );
}
