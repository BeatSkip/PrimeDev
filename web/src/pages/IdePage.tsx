import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AppWindow,
  ArrowLeft,
  Code2,
  Download,
  FileCode2,
  FileImage,
  File as FileIcon,
  FilePlus2,
  FileText,
  FolderOpen,
  MoreHorizontal,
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
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { exportApp } from '@/lib/exporters';
import { dirtyFileCount, editorLanguageFor, isDirty, sanitizeFileName, withDrafts, type EditorLanguage } from '@/lib/workspace';
import { downloadBlob, downloadText } from '@/lib/hp/bytes';
import { cx } from '@/lib/format';
import { supportsWebHid } from '@/lib/hp/transport';
import type { AppFile, FileKind } from '@/lib/hp/types';

const FILE_ICONS: Record<FileKind, typeof FileCode2> = {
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
    // Only re-seed when the app or the requested file changes, not on each keystroke.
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
        <Card className="w-full max-w-md p-0">
          <EmptyState
            icon={<Code2 size={22} />}
            title="Open a calculator first"
            text="The studio edits apps from a backup. Connect an HP Prime or load the demo."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={() => setConnectOpen(true)} disabled={!supportsWebHid()}>Connect</Button>
                <Button variant="outline" onClick={() => void startDemo()}>Demo</Button>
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
          <h1 className="page-title">Studio</h1>
          <p className="page-desc mt-2">Choose an app to edit its files.</p>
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
                  <div className="ide-picker-meta">{item.files.length} files</div>
                </div>
              </button>
            ))}
          </div>
          {editableApps.length === 0 ? (
            <Card className="mt-4 p-0">
              <EmptyState
                icon={<FileCode2 size={22} />}
                title="No editable files"
                text="This backup has no app files."
                action={<Button variant="outline" onClick={() => navigate('/apps')}>Back to apps</Button>}
              />
            </Card>
          ) : null}
        </div>
      </div>
    );
  }

  const activeFile = merged.files.find((file) => file.name === active) ?? null;
  const activeDraft = activeFile && activeFile.text !== undefined ? activeFile.text : '';
  const language: EditorLanguage = activeFile ? editorLanguageFor(activeFile.name) : 'text';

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
    if (activeFile.text !== undefined) downloadText(activeFile.name, activeFile.text);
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
    addToast('info', 'File added to the draft', 'Send the app to save it on the calculator.');
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    deleteFile(app.name, deleteTarget.name);
    closeTab(deleteTarget.name);
    addToast('info', 'File removed from the draft', 'Send the app to apply it on the calculator.');
    setDeleteTarget(null);
  };

  return (
    <div className="ide">
      <div className="ide-topbar">
        <Button variant="ghost" size="icon-sm" onClick={() => navigate('/apps')} aria-label="Back to apps">
          <ArrowLeft size={16} />
        </Button>
        <AppIcon icon={app.icon} size="sm" />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="ide-topbar-name truncate">{app.name}</span>
            {dirty ? <span className="ide-unsaved-dot" title={`${dirtyCount} unsaved`} /> : null}
          </div>
          <div className="ide-topbar-sub">
            {app.isSystem ? 'System' : 'User'} · {merged.files.length} files
          </div>
        </div>
        <div className="spacer" />
        <Button
          variant="ghost"
          size="icon-sm"
          className="ide-mobile-toggle"
          onClick={() => setExplorerOpen((value) => !value)}
          aria-label="Files"
        >
          <FolderOpen size={16} />
        </Button>
        <Button size="sm" onClick={() => void sendApp(app.name)} disabled={!connected}>
          <Send size={13} /> Send
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="More actions">
              <MoreHorizontal size={16} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>{app.name}</DropdownMenuLabel>
            <DropdownMenuItem
              onSelect={() => {
                discardDrafts(app.name);
                addToast('info', 'Changes discarded', 'Files are back to the last backup.');
              }}
              disabled={!dirty}
            >
              <RotateCcw /> Discard changes
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setAddOpen(true)}>
              <FilePlus2 /> New file
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={downloadActive} disabled={!activeFile}>
              <Download /> Download file
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => exportApp(app, drafts, deleted)}>
              <Download /> Export app
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => activeFile && setDeleteTarget(activeFile)} disabled={!activeFile}>
              <Trash2 /> Delete file
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className={cx('ide-main', explorerOpen && 'explorer-open')}>
        <aside className="ide-explorer">
          <div className="ide-pane-head">
            <span>Files</span>
            <div className="flex items-center">
              <Button variant="ghost" size="icon-sm" onClick={() => setAddOpen(true)} aria-label="New file">
                <Plus size={14} />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                className="ide-mobile-toggle"
                onClick={() => setExplorerOpen(false)}
                aria-label="Close files"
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
              <div className="ide-explorer-empty">
                No files yet.
                <button onClick={() => setAddOpen(true)}>Add one</button>
              </div>
            ) : null}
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
                  {activeFile.name} stays intact in the app draft.
                </p>
                <Button variant="outline" size="sm" className="mt-3" onClick={downloadActive}>
                  <Download size={13} /> Download
                </Button>
              </div>
            </div>
          ) : (
            <div className="ide-editor-host grid place-items-center p-6">
              <EmptyState
                icon={merged.files.length === 0 ? <AppWindow size={20} /> : <FileCode2 size={20} />}
                title={merged.files.length === 0 ? 'No files in this app' : 'No file open'}
                text={merged.files.length === 0 ? 'Add a .py, .hpprgm or .txt file to start.' : 'Pick a file on the left.'}
                action={<Button size="sm" onClick={() => setAddOpen(true)}><Plus size={13} /> New file</Button>}
              />
            </div>
          )}

          <div className="ide-statusbar">
            <span className="text-brand">{language === 'ppl' ? 'PPL' : language === 'python' ? 'Python' : 'Text'}</span>
            <span>{activeFile?.name ?? 'no file'}</span>
            <span>Ln {cursor.line}, Col {cursor.column}</span>
            <span className="spacer" />
            {dirty ? <span className="warn">{dirtyCount} unsaved</span> : <span className="ok">synced</span>}
          </div>
        </section>
      </div>

      <Dialog open={addOpen} onOpenChange={(open) => { setAddOpen(open); if (!open) setNewFileError(''); }}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>New file</DialogTitle>
            <DialogDescription>Added to the draft. Send the app to save it on the calculator.</DialogDescription>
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
              <span className="font-mono">.py</span> Python, <span className="font-mono">.hpprgm</span> PPL, <span className="font-mono">.txt</span> text.
            </p>
            {newFileError ? <p className="text-[11px] text-destructive">{newFileError}</p> : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={submitNewFile}><Plus size={14} /> Create</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Delete {deleteTarget?.name}?</DialogTitle>
            <DialogDescription>
              Removed from the draft. Nothing changes on the calculator until you send the app.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="destructive" onClick={confirmDelete}><Trash2 size={14} /> Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
