import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Code2,
  Download,
  FileCode2,
  FileImage,
  File as FileIcon,
  FilePlus2,
  FileText,
  FolderOpen,
  MoreHorizontal,
  PanelLeft,
  PanelRight,
  Plus,
  RotateCcw,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '@/store/useStore';
import { AppIcon } from '@/components/AppIcon';
import { EmptyState } from '@/components/EmptyState';
import { CodeEditor } from '@/features/ide/Editor';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  dirtyFileCount,
  editorLanguageFor,
  isDirty,
  sanitizeFileName,
  withDrafts,
  type EditorLanguage,
} from '@/lib/workspace';
import { cx, formatBytes } from '@/lib/format';
import { downloadSourceFile, exportApp } from '@/lib/exporters';
import { downloadBlob } from '@/lib/hp/bytes';
import { supportsWebHid } from '@/lib/hp/transport';
import type { AppFile } from '@/lib/hp/types';

const FILE_ICONS: Record<string, typeof FileCode2> = {
  python: FileCode2,
  ppl: FileCode2,
  note: FileText,
  image: FileImage,
  data: FolderOpen,
  binary: FileIcon,
};

export function IdePage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const appName = params.get('app');
  const fileParam = params.get('file');

  const snapshot = useStore((s) => s.snapshot);
  const drafts = useStore((s) => s.drafts);
  const deleted = useStore((s) => s.deleted);
  const connection = useStore((s) => s.connection);
  const settings = useStore((s) => s.settings);
  const setDraft = useStore((s) => s.setDraft);
  const addFile = useStore((s) => s.addFile);
  const deleteFile = useStore((s) => s.deleteFile);
  const discardDrafts = useStore((s) => s.discardDrafts);
  const sendApp = useStore((s) => s.sendApp);
  const addToast = useStore((s) => s.addToast);
  const setConnectOpen = useStore((s) => s.setConnectOpen);
  const startDemo = useStore((s) => s.startDemo);

  const app = snapshot?.apps.find((item) => item.name === appName) ?? null;
  const merged = useMemo(() => (app ? withDrafts(app, drafts, deleted) : null), [app, drafts, deleted]);
  const dirty = app ? isDirty(app, drafts, deleted) : false;
  const dirtyCount = app ? dirtyFileCount(app, drafts, deleted) : 0;
  const connected = connection.state === 'connected' || connection.state === 'backup';

  const [tabs, setTabs] = useState<string[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [cursor, setCursor] = useState({ line: 1, column: 1, selected: 0 });
  const [explorerOpen, setExplorerOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(() => typeof window === 'undefined' || window.innerWidth > 1180);
  const [addOpen, setAddOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AppFile | null>(null);
  const [newFileName, setNewFileName] = useState('notes.txt');
  const [newFileError, setNewFileError] = useState('');

  useEffect(() => {
    if (!merged) {
      setTabs([]);
      setActive(null);
      return;
    }
    const names = merged.files.map((file) => file.name);
    const requested = fileParam && names.includes(fileParam) ? fileParam : null;
    const first = requested ?? names[0] ?? null;
    setTabs(first ? [first] : []);
    setActive(first);
    // Only re-seed when the selected app or URL file changes, not on each keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [app?.name, fileParam]);

  useEffect(() => {
    if (!app) return;
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 's') return;
      event.preventDefault();
      if (connected) void sendApp(app.name);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [app, connected, sendApp]);

  if (!snapshot) {
    return (
      <div className="ide-empty">
        <Card className="w-full max-w-lg p-0">
          <EmptyState
            icon={<Code2 size={22} />}
            title="The studio needs a backup first"
            text="Connect an HP Prime to load its applications, or start a demo session to explore the editor with realistic Python and PPL sources."
            action={
              <div className="flex gap-2">
                <Button onClick={() => setConnectOpen(true)} disabled={!supportsWebHid()}>Connect calculator</Button>
                <Button variant="outline" onClick={() => void startDemo()}>Explore demo</Button>
              </div>
            }
          />
        </Card>
      </div>
    );
  }

  if (!app || !merged) {
    const editableApps = snapshot.apps.filter((item) => item.files.length > 0);
    return (
      <div className="ide-empty ide-picker-view">
        <div className="ide-picker">
          <div className="eyebrow">Studio</div>
          <h1 className="page-title mt-2">Pick an application to edit.</h1>
          <p className="page-desc mt-2">
            Choose a Python or PPL app. The studio opens its files, tracks unsaved edits and sends the complete
            app back to the calculator as a single 0xF7 transfer.
          </p>
          <div className="ide-picker-grid">
            {editableApps.map((item) => (
              <button
                key={item.name}
                className="ide-picker-item"
                onClick={() => navigate(`/ide?app=${encodeURIComponent(item.name)}`)}
              >
                <AppIcon icon={item.icon} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="ide-picker-name truncate">{item.name}</div>
                  <div className="ide-picker-meta">{item.files.length} files · {item.isSystem ? 'system' : 'user'}</div>
                </div>
                <ArrowUpRight size={14} className="text-muted-foreground" />
              </button>
            ))}
          </div>
          {editableApps.length === 0 ? (
            <Card className="mt-4 p-0">
              <EmptyState
                icon={<FileCode2 size={22} />}
                title="No editable files yet"
                text="This backup does not contain any app files. Open the app shelf to inspect the raw file index."
                action={<Button variant="outline" onClick={() => navigate('/apps')}>Open app shelf</Button>}
              />
            </Card>
          ) : null}
          <div className="mt-5">
            <Button variant="ghost" size="sm" onClick={() => navigate('/apps')}>
              <ArrowLeft size={13} /> Back to applications
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const activeFile = merged.files.find((file) => file.name === active) ?? null;
  const activeDraft = activeFile && activeFile.text !== undefined ? activeFile.text : '';
  const language: EditorLanguage = activeFile ? editorLanguageFor(activeFile.name) : 'text';
  const fileCount = merged.files.length;

  const openFile = (name: string) => {
    setTabs((current) => (current.includes(name) ? current : [...current, name]));
    setActive(name);
    setExplorerOpen(false);
  };

  const closeTab = (name: string) => {
    const index = tabs.indexOf(name);
    const next = tabs.filter((tab) => tab !== name);
    setTabs(next);
    if (active === name) setActive(next[index] ?? next[index - 1] ?? null);
  };

  const downloadActive = () => {
    if (!activeFile) return;
    if (activeFile.text !== undefined) downloadSourceFile(activeFile.name, activeFile.text);
    else downloadBlob(activeFile.name, activeFile.bytes);
  };

  const submitNewFile = () => {
    const name = sanitizeFileName(newFileName);
    if (!name) {
      setNewFileError('Enter a file name.');
      return;
    }
    if (merged.files.some((file) => file.name === name)) {
      setNewFileError('A file with that name already exists.');
      return;
    }
    addFile(app.name, name);
    setAddOpen(false);
    setNewFileError('');
    setNewFileName('notes.txt');
    openFile(name);
    addToast('info', 'File created in the draft', `“${name}” is not on the calculator until you send the app.`);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    deleteFile(app.name, deleteTarget.name);
    closeTab(deleteTarget.name);
    addToast('info', 'File removed from the draft', `Send ${app.name} to apply the deletion on the calculator.`);
    setDeleteTarget(null);
  };

  const send = async () => {
    await sendApp(app.name);
  };

  return (
    <div className="ide">
      <div className="ide-topbar">
        <Button variant="ghost" size="icon-sm" onClick={() => navigate('/apps')} aria-label="Back to applications">
          <ArrowLeft size={16} />
        </Button>
        <div className="ide-topbar-identity flex items-center gap-2.5 min-w-0">
          <AppIcon icon={app.icon} size="md" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="ide-topbar-name">{app.name}</span>
              {dirty ? (
                <Badge variant="warning" className="font-mono text-[9px]">
                  {dirtyCount} UNSAVED
                </Badge>
              ) : (
                <Badge variant="outline" className="font-mono text-[9px] gap-1">
                  <Check size={9} /> SYNCED
                </Badge>
              )}
            </div>
            <div className="ide-topbar-sub">
              {app.isSystem ? 'system app' : 'user app'} · {fileCount} {fileCount === 1 ? 'file' : 'files'} · {formatBytes(app.size)}
            </div>
          </div>
        </div>
        <div className="spacer" />
        <Button
          variant="ghost"
          size="icon-sm"
          className="ide-mobile-toggle"
          onClick={() => setExplorerOpen((value) => !value)}
          aria-label="Toggle file explorer"
        >
          <PanelLeft size={16} />
        </Button>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon-sm" className="ide-topbar-inspector" onClick={() => setInspectorOpen((value) => !value)} aria-label="Toggle inspector">
              <PanelRight size={16} />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Inspector</TooltipContent>
        </Tooltip>
        <div className="topbar-divider" />
        <Button
          variant="ghost"
          size="sm"
          className="ide-topbar-secondary"
          onClick={() => {
            discardDrafts(app.name);
            addToast('info', 'Drafts discarded', 'Files restored to the last backup.');
          }}
          disabled={!dirty}
        >
          <RotateCcw size={13} /> Discard
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="ide-topbar-secondary"
          onClick={() => exportApp(app, drafts, deleted)}
        >
          <Download size={13} /> Export
        </Button>
        <Button size="sm" onClick={() => void send()} disabled={!connected}>
          <Send size={13} /> Send app
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="More studio actions">
              <MoreHorizontal size={16} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>Studio</DropdownMenuLabel>
            <DropdownMenuItem
              onSelect={() => {
                discardDrafts(app.name);
                addToast('info', 'Drafts discarded', 'Files restored to the last backup.');
              }}
              disabled={!dirty}
            >
              <RotateCcw /> Discard changes
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => exportApp(app, drafts, deleted)}>
              <Download /> Export app
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => navigate(`/apps/${encodeURIComponent(app.name)}`)}>
              <FolderOpen /> App details
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => downloadActive()}
              disabled={!activeFile || activeFile.text === undefined}
            >
              <Download /> Download active file
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => activeFile && setDeleteTarget(activeFile)} disabled={!activeFile}>
              <Trash2 /> Delete active file
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className={cx('ide-main', explorerOpen && 'explorer-open', inspectorOpen && 'inspector-open')}>
        <aside className="ide-explorer">
          <div className="ide-pane-head">
            <span>Explorer</span>
            <div className="flex items-center">
              <Button variant="ghost" size="icon-sm" onClick={() => setAddOpen(true)} aria-label="New file">
                <Plus size={14} />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                className="ide-mobile-toggle"
                onClick={() => setExplorerOpen(false)}
                aria-label="Close explorer"
              >
                <X size={14} />
              </Button>
            </div>
          </div>
          <div className="ide-files">
            {merged.files.map((file) => {
              const Icon = FILE_ICONS[file.kind] ?? FileIcon;
              return (
                <button
                  key={file.name}
                  className={cx('ide-file', active === file.name && 'active')}
                  onClick={() => openFile(file.name)}
                >
                  <Icon size={13} className={cx(file.kind === 'python' && 'text-[#6cc4ff]', file.kind === 'ppl' && 'text-warm')} />
                  <span className="ide-file-name">{file.name}</span>
                  {file.edited ? <span className="size-1.5 rounded-full bg-warm" /> : null}
                </button>
              );
            })}
            {merged.files.length === 0 ? (
              <div className="px-2 py-4 text-center text-[10.5px] leading-relaxed text-muted-foreground">
                No files in this app.
              </div>
            ) : null}
          </div>
          <div className="ide-explorer-section">
            <div className="font-medium text-foreground">{app.note ? 'App note' : 'No app note'}</div>
            <p className="mt-1 line-clamp-4">{app.note || '—'}</p>
          </div>
          <div className="ide-explorer-foot">
            <Button variant="ghost" size="sm" className="w-full justify-start" onClick={() => setAddOpen(true)}>
              <FilePlus2 size={13} /> New file
            </Button>
          </div>
        </aside>

        <section className="ide-editor">
          <div className="ide-tabs" role="tablist" aria-label="Open files">
            {tabs.map((name) => (
              <div
                key={name}
                className={cx('ide-tab', active === name && 'active')}
                role="tab"
                aria-selected={active === name}
                onClick={() => setActive(name)}
                onKeyDown={(event) => { if (event.key === 'Enter') setActive(name); }}
                tabIndex={0}
              >
                <span>{name}</span>
                <button
                  className="ide-tab-close"
                  aria-label={`Close ${name}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    closeTab(name);
                  }}
                >
                  <X size={10} />
                </button>
              </div>
            ))}
            <div className="flex-1" />
            {activeFile ? (
              <button className="ide-tab" onClick={() => setInspectorOpen((value) => !value)} title="Toggle inspector">
                <PanelRight size={11} />
              </button>
            ) : null}
          </div>

          {activeFile && activeFile.text !== undefined ? (
            <CodeEditor
              key={`${app.name}:${activeFile.name}`}
              value={activeDraft}
              language={language}
              wrap={settings.editorLineWrap}
              onChange={(value) => setDraft(app.name, activeFile.name, value)}
              onCursor={(line, column, selected) => setCursor({ line, column, selected })}
            />
          ) : activeFile ? (
            <div className="ide-editor-host grid place-items-center p-6">
              <div className="max-w-sm text-center">
                <div className="mx-auto grid size-11 place-items-center rounded-xl border border-border bg-surface-2 text-muted-foreground">
                  <FileImage size={19} />
                </div>
                <div className="mt-3 text-[13px] font-semibold">Binary file</div>
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted-foreground">
                  {activeFile.name} is a {formatBytes(activeFile.size)} binary asset. PrimeDev keeps it intact in the app draft; use Export to download the package.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={() => downloadActive()}
                >
                  <Download size={13} /> Download raw
                </Button>
              </div>
            </div>
          ) : (
            <div className="ide-editor-host grid place-items-center p-6">
              <EmptyState
                icon={<FileCode2 size={20} />}
                title={fileCount === 0 ? 'This app has no files' : 'No file selected'}
                text={fileCount === 0 ? 'Create a file to start building. It will be added to the app draft.' : 'Pick a file in the explorer to start editing.'}
                action={
                  <Button size="sm" onClick={() => setAddOpen(true)}>
                    <Plus size={13} /> New file
                  </Button>
                }
              />
            </div>
          )}

          <div className="ide-statusbar">
            <span className="text-brand">{language === 'ppl' ? 'PPL' : language === 'python' ? 'Python' : 'Plain text'}</span>
            <span>{activeFile?.name ?? 'no file'}</span>
            <span>Ln {cursor.line}, Col {cursor.column}</span>
            {cursor.selected > 0 ? <span>{cursor.selected} selected</span> : null}
            <span className="spacer" />
            {dirty ? <span className="warn">● {dirtyCount} unsaved</span> : <span className="ok">● synced</span>}
            <span>UTF-8</span>
            <span>Spaces: 4</span>
            {settings.editorLineWrap ? <span>Wrap</span> : null}
          </div>
        </section>

        <aside className={cx('ide-inspector', inspectorOpen && 'mobile-open')}>
          <div className="ide-pane-head">
            <span>Inspector</span>
            <div className="flex items-center">
              <Button variant="ghost" size="icon-sm" onClick={() => setInspectorOpen(false)} aria-label="Close inspector">
                <X size={14} />
              </Button>
            </div>
          </div>
          <Tabs defaultValue="file" className="flex-1 min-h-0 gap-0">
            <div className="px-3 pt-3">
              <TabsList className="w-full">
                <TabsTrigger value="file">File</TabsTrigger>
                <TabsTrigger value="app">App</TabsTrigger>
                <TabsTrigger value="note">Note</TabsTrigger>
              </TabsList>
            </div>
            <div className="ide-inspector-body">
              <TabsContent value="file" className="m-0">
                {activeFile ? (
                  <>
                    <div className="inspector-label">Active file</div>
                    <div className="mb-3 flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2.5">
                      <FileCode2 size={15} className="text-brand" />
                      <span className="truncate font-mono text-[11px]">{activeFile.name}</span>
                    </div>
                    <dl>
                      <div className="inspector-kv"><dt>Kind</dt><dd>{activeFile.kind}</dd></div>
                      <div className="inspector-kv"><dt>Size</dt><dd>{formatBytes(activeFile.size)}</dd></div>
                      <div className="inspector-kv"><dt>Lines</dt><dd>{activeDraft ? activeDraft.split('\n').length : '—'}</dd></div>
                      <div className="inspector-kv"><dt>State</dt><dd>{activeFile.edited ? 'draft' : 'synced'}</dd></div>
                    </dl>
                    <div className="inspector-block">
                      <div className="inspector-label">Actions</div>
                      <div className="stack">
                        <Button size="sm" variant="outline" className="justify-start" onClick={() => downloadActive()}>
                          <Download size={13} /> Download file
                        </Button>
                        <Button size="sm" variant="outline" className="justify-start text-destructive" onClick={() => setDeleteTarget(activeFile)}>
                          <Trash2 size={13} /> Delete from app
                        </Button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-[11px] text-muted-foreground">No file selected.</div>
                )}
              </TabsContent>
              <TabsContent value="app" className="m-0">
                <div className="inspector-label">Application</div>
                <dl>
                  <div className="inspector-kv"><dt>Name</dt><dd>{app.name}</dd></div>
                  <div className="inspector-kv"><dt>Kind</dt><dd>{app.isSystem ? 'system' : 'user'}</dd></div>
                  <div className="inspector-kv"><dt>Base</dt><dd>0x{app.baseApp.toString(16).padStart(2, '0')}</dd></div>
                  <div className="inspector-kv"><dt>Files</dt><dd>{fileCount}</dd></div>
                  <div className="inspector-kv"><dt>Payload</dt><dd>{formatBytes(app.size)}</dd></div>
                  <div className="inspector-kv"><dt>Unsaved</dt><dd>{dirtyCount}</dd></div>
                </dl>
                <div className="inspector-block">
                  <div className="inspector-label">Transfer</div>
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    Sending rebuilds the complete app directory, zlib-compresses it and delivers a 0xF7 message over protocol V2.
                  </p>
                </div>
              </TabsContent>
              <TabsContent value="note" className="m-0">
                <div className="inspector-label">Stored app note</div>
                <div className="inspector-note">{app.note || 'No app note stored on the calculator.'}</div>
                <div className="inspector-block">
                  <div className="inspector-label">Device</div>
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    {connection.mode === 'demo'
                      ? 'Demo transport: uploads are acknowledged locally so the whole save flow can be tested.'
                      : connected
                        ? 'The HID link is live. Sending writes to the calculator immediately.'
                        : 'No link. Connect the calculator to enable Send.'}
                  </p>
                </div>
              </TabsContent>
            </div>
          </Tabs>
        </aside>
      </div>

      <Dialog open={addOpen} onOpenChange={(open) => { setAddOpen(open); if (!open) setNewFileError(''); }}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>New file</DialogTitle>
            <DialogDescription>
              Added to the in-memory app draft. Sending the app writes it to the calculator.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="new-file">File name</Label>
            <Input
              id="new-file"
              autoFocus
              value={newFileName}
              onChange={(event) => { setNewFileName(event.target.value); setNewFileError(''); }}
              onKeyDown={(event) => { if (event.key === 'Enter') submitNewFile(); }}
              placeholder="main.py"
              className="font-mono"
            />
            <p className="text-[10.5px] text-muted-foreground">
              Use <span className="font-mono">.py</span> for Python, <span className="font-mono">.hpprgm</span> for PPL, or <span className="font-mono">.txt</span> for notes.
            </p>
            {newFileError ? <p className="text-[11px] text-destructive">{newFileError}</p> : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={submitNewFile}><Plus size={14} /> Create file</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Delete “{deleteTarget?.name}”?</DialogTitle>
            <DialogDescription>
              The file will be removed from the app draft. Nothing is written to the calculator until you send the app.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="destructive" onClick={confirmDelete}><Trash2 size={14} /> Delete file</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
