import { useDeferredValue, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Copy,
  Download,
  RefreshCw,
  FileArchive,
  FileCode2,
  FileImage,
  FileText,
  FolderOpen,
  HardDrive,
  Search,
  Table2,
} from 'lucide-react';
import { useStore } from '@/store/useStore';
import { PageHead } from '@/components/PageHead';
import { EmptyState } from '@/components/EmptyState';
import { AppIcon } from '@/components/AppIcon';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { exportBackup } from '@/lib/exporters';
import { withDrafts } from '@/lib/workspace';
import { cx, formatBytes, formatDateTime } from '@/lib/format';

export function FilesPage() {
  const navigate = useNavigate();
  const snapshot = useStore((s) => s.snapshot);
  const drafts = useStore((s) => s.drafts);
  const deleted = useStore((s) => s.deleted);
  const addToast = useStore((s) => s.addToast);
  const connection = useStore((s) => s.connection);
  const requestBackup = useStore((s) => s.requestBackup);
  const connected = connection.state === 'connected' || connection.state === 'backup';
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [typeFilter, setTypeFilter] = useState('all');
  const [tab, setTab] = useState('device');

  const files = snapshot?.files ?? [];
  const types = useMemo(() => [...new Set(files.map((file) => file.typeLabel))].sort(), [files]);

  const appFiles = useMemo(() => {
    if (!snapshot) return [];
    return snapshot.apps.flatMap((app) =>
      withDrafts(app, drafts, deleted).files.map((file) => ({ app, file })),
    );
  }, [snapshot, drafts, deleted]);

  const filteredDeviceFiles = useMemo(() => {
    const needle = deferredQuery.trim().toLowerCase();
    return files.filter((file) => {
      if (typeFilter !== 'all' && file.typeLabel !== typeFilter) return false;
      return !needle || file.name.toLowerCase().includes(needle);
    });
  }, [files, deferredQuery, typeFilter]);

  const filteredAppFiles = useMemo(() => {
    const needle = deferredQuery.trim().toLowerCase();
    return appFiles.filter(({ app, file }) => {
      if (!needle) return true;
      return file.name.toLowerCase().includes(needle) || app.name.toLowerCase().includes(needle);
    });
  }, [appFiles, deferredQuery]);

  const copyName = async (name: string) => {
    try {
      await navigator.clipboard.writeText(name);
      addToast('success', 'Copied', name);
    } catch {
      addToast('warning', 'Clipboard unavailable', name);
    }
  };

  const compressed = files.filter((file) => file.compressed).length;

  return (
    <div className="page">
      <PageHead
        eyebrow="Calculator files"
        title="Files"
        description={
          snapshot
            ? `A complete index of the last backup — ${snapshot.fileCount} files, ${formatBytes(snapshot.totalBytes)} on the wire. ${compressed} payloads arrived zlib-compressed.`
            : 'The file index is built from the last calculator backup. Connect or start a demo to populate it.'
        }
        actions={
          <>
            <Button variant="outline" onClick={() => void requestBackup()} disabled={!connected}>
              <RefreshCw size={14} /> Refresh backup
            </Button>
            <Button onClick={() => snapshot && exportBackup(snapshot)} disabled={!snapshot}>
              <Download size={14} /> Export JSON
            </Button>
          </>
        }
      />

      {!snapshot ? (
        <Card className="p-0">
          <EmptyState
            icon={<FolderOpen size={22} />}
            title="No file index yet"
            text="Load a backup to browse applications, programs, notes and settings files in one place."
            action={<Button onClick={() => navigate('/apps')}>Open application shelf</Button>}
          />
        </Card>
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { label: 'Indexed', value: snapshot.fileCount, icon: Table2 },
              { label: 'Payload', value: formatBytes(snapshot.totalBytes), icon: HardDrive },
              { label: 'Compressed', value: compressed, icon: FileArchive },
              { label: 'App files', value: appFiles.length, icon: FileCode2 },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.label} className="flex-row items-center gap-3 p-3.5">
                  <div className="grid size-8 place-items-center rounded-lg border border-border bg-surface-2 text-muted-foreground">
                    <Icon size={15} />
                  </div>
                  <div>
                    <div className="font-mono text-[17px] leading-none">{item.value}</div>
                    <div className="mt-1 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{item.label}</div>
                  </div>
                </Card>
              );
            })}
          </div>

          <Tabs value={tab} onValueChange={setTab}>
            <div className="flex flex-wrap items-center gap-2">
              <TabsList>
                <TabsTrigger value="device">Device index</TabsTrigger>
                <TabsTrigger value="apps">App files</TabsTrigger>
              </TabsList>
              <div className="relative min-w-[190px] flex-1 sm:max-w-[300px]">
                <Search size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={tab === 'device' ? 'Filter file names…' : 'Filter apps or files…'}
                  className="h-9 pl-9"
                />
              </div>
              {tab === 'device' ? (
                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger size="default" className="w-[150px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All file types</SelectItem>
                    {types.map((type) => <SelectItem key={type} value={type}>{type}</SelectItem>)}
                  </SelectContent>
                </Select>
              ) : null}
              <Badge variant="outline" className="ml-auto font-mono text-[10px]">
                {tab === 'device' ? filteredDeviceFiles.length : filteredAppFiles.length} shown
              </Badge>
            </div>

            <TabsContent value="device" className="mt-3">
              <div className="data-table-wrap">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="hide-mobile text-right">Size</TableHead>
                      <TableHead className="hide-mobile">Transfer</TableHead>
                      <TableHead className="w-10" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredDeviceFiles.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                          No files match this filter.
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredDeviceFiles.map((file) => (
                        <TableRow key={`${file.name}-${file.type}`}>
                          <TableCell>
                            <div className="flex items-center gap-2.5">
                              <span className="grid size-7 place-items-center rounded-md border border-border bg-surface-2 text-muted-foreground">
                                {file.type === 0x05 ? <FileText size={13} /> : file.type === 0x02 ? <FolderOpen size={13} /> : <FileCode2 size={13} />}
                              </span>
                              <span className="font-mono text-[11.5px]">{file.name}</span>
                            </div>
                          </TableCell>
                          <TableCell><Badge variant="outline" className="font-mono text-[9.5px]">{file.typeLabel}</Badge></TableCell>
                          <TableCell className="num hide-mobile text-right">{formatBytes(file.size)}</TableCell>
                          <TableCell className="hide-mobile">
                            {file.compressed ? (
                              <Badge variant="success" className="font-mono text-[9px]">ZLIB</Badge>
                            ) : (
                              <Badge variant="outline" className="font-mono text-[9px]">RAW</Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            <Button variant="ghost" size="icon-sm" onClick={() => void copyName(file.name)} aria-label={`Copy ${file.name}`}>
                              <Copy size={12} />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
              <p className="mt-2.5 text-[10.5px] text-muted-foreground">
                Backup received {formatDateTime(snapshot.receivedAt)} · {snapshot.source === 'demo' ? 'synthetic transport' : 'WebHID transport'}
              </p>
            </TabsContent>

            <TabsContent value="apps" className="mt-3">
              {filteredAppFiles.length === 0 ? (
                <Card className="p-0">
                  <EmptyState
                    icon={<FileImage size={22} />}
                    title=" No app files match"
                    text="App files appear here once the backup contains application sources."
                  />
                </Card>
              ) : (
                <div className="data-table-wrap">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>File</TableHead>
                        <TableHead>Application</TableHead>
                        <TableHead className="hide-mobile">Kind</TableHead>
                        <TableHead className="hide-mobile text-right">Size</TableHead>
                        <TableHead className="w-10" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredAppFiles.map(({ app, file }) => (
                        <TableRow
                          key={`${app.name}/${file.name}`}
                          className="cursor-pointer"
                          onClick={() => navigate(`/ide?app=${encodeURIComponent(app.name)}&file=${encodeURIComponent(file.name)}`)}
                        >
                          <TableCell>
                            <div className="flex items-center gap-2.5">
                              <FileCode2 size={13} className={cx(file.kind === 'python' ? 'text-[#6cc4ff]' : file.kind === 'ppl' ? 'text-warm' : 'text-muted-foreground')} />
                              <span className="font-mono text-[11.5px]">{file.name}</span>
                              {file.edited ? <span className="size-1.5 rounded-full bg-warm" /> : null}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <AppIcon icon={app.icon} size="sm" className="!size-4 !rounded-[4px]" />
                              <span className="text-[11.5px]">{app.name}</span>
                            </div>
                          </TableCell>
                          <TableCell className="hide-mobile"><Badge variant="outline" className="font-mono text-[9px]">{file.kind}</Badge></TableCell>
                          <TableCell className="num hide-mobile text-right">{formatBytes(file.size)}</TableCell>
                          <TableCell><ArrowUpRight size={13} className="text-muted-foreground" /></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}
