import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Bug, Download, Eraser, Pause, Play, Search, TriangleAlert } from 'lucide-react';
import { useStore } from '@/store/useStore';
import { PageHead } from '@/components/PageHead';
import { EmptyState } from '@/components/EmptyState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { exportLogs } from '@/lib/exporters';
import { cx, formatTime } from '@/lib/format';
import type { LogEntry } from '@/lib/hp/types';

type Filter = 'all' | 'tx' | 'rx' | 'warn' | 'error';

const LEVEL_LABEL: Record<LogEntry['level'], string> = {
  info: 'SYS',
  tx: 'TX',
  rx: 'RX',
  warn: 'WRN',
  error: 'ERR',
};

function hexDump(bytes: Uint8Array, max = 128): string[] {
  const slice = bytes.subarray(0, max);
  const rows: string[] = [];
  for (let offset = 0; offset < slice.length; offset += 16) {
    const chunk = slice.subarray(offset, offset + 16);
    const hex = Array.from(chunk, (byte) => byte.toString(16).padStart(2, '0')).join(' ').padEnd(47, ' ');
    const ascii = Array.from(chunk, (byte) => (byte >= 32 && byte < 127 ? String.fromCharCode(byte) : '.')).join('');
    rows.push(`${offset.toString(16).padStart(4, '0')}  ${hex}  ${ascii}`);
  }
  if (bytes.length > max) rows.push(`… ${bytes.length - max} more bytes`);
  return rows;
}

export function ConsolePage() {
  const logs = useStore((s) => s.logs);
  const clearLogs = useStore((s) => s.clearLogs);
  const connection = useStore((s) => s.connection);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [paused, setPaused] = useState(false);
  const [frozen, setFrozen] = useState<LogEntry[]>([]);
  const [expanded, setExpanded] = useState<number | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  const view = paused ? frozen : logs;

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return view.filter((entry) => {
      if (filter === 'tx' && entry.level !== 'tx') return false;
      if (filter === 'rx' && entry.level !== 'rx') return false;
      if (filter === 'warn' && entry.level !== 'warn') return false;
      if (filter === 'error' && entry.level !== 'error') return false;
      if (!needle) return true;
      return entry.title.toLowerCase().includes(needle) || (entry.detail ?? '').toLowerCase().includes(needle);
    });
  }, [view, filter, query]);

  useEffect(() => {
    if (paused) return;
    const body = bodyRef.current;
    if (body) body.scrollTop = body.scrollHeight;
  }, [filtered.length, paused]);

  const togglePause = () => {
    if (!paused) setFrozen(logs);
    setPaused((value) => !value);
  };

  const stats = useMemo(() => ({
    tx: view.filter((entry) => entry.level === 'tx').length,
    rx: view.filter((entry) => entry.level === 'rx').length,
    issues: view.filter((entry) => entry.level === 'warn' || entry.level === 'error').length,
  }), [view]);

  return (
    <div className="page">
      <PageHead
        eyebrow="Protocol workspace"
        title="Console"
        description="Every frame the link sends or receives, decoded and hex-dumped. Demo sessions write synthetic traffic here so the protocol can be followed without hardware."
        actions={
          <>
            <Button variant="outline" onClick={() => exportLogs(filtered)} disabled={!filtered.length}>
              <Download size={14} /> Export log
            </Button>
            <Button variant="outline" onClick={clearLogs} disabled={!logs.length}>
              <Eraser size={14} /> Clear
            </Button>
          </>
        }
      />

      <div className="console-layout">
        <div className="console-toolbar">
          <ToggleGroup type="single" value={filter} onValueChange={(value) => value && setFilter(value as Filter)}>
            <ToggleGroupItem value="all" className="text-[11px]">All</ToggleGroupItem>
            <ToggleGroupItem value="tx" className="text-[11px]"><ArrowUpFromLine size={11} /> TX</ToggleGroupItem>
            <ToggleGroupItem value="rx" className="text-[11px]"><ArrowDownToLine size={11} /> RX</ToggleGroupItem>
            <ToggleGroupItem value="warn" className="text-[11px]"><TriangleAlert size={11} /> Warnings</ToggleGroupItem>
            <ToggleGroupItem value="error" className="text-[11px]"><Bug size={11} /> Errors</ToggleGroupItem>
          </ToggleGroup>
          <div className="relative min-w-[150px] flex-1 sm:max-w-[260px]">
            <Search size={13} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter packets…" className="h-8 pl-9 text-[11.5px]" />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <div className="hidden items-center gap-2 sm:flex">
              <span className="console-stat tx">{stats.tx} TX</span>
              <span className="console-stat rx">{stats.rx} RX</span>
              <span className="console-stat warn">{stats.issues} issues</span>
            </div>
            <Button variant={paused ? 'default' : 'outline'} size="sm" onClick={togglePause}>
              {paused ? <Play size={12} /> : <Pause size={12} />} {paused ? 'Resume' : 'Pause'}
            </Button>
          </div>
        </div>

        <div className="console-body" ref={bodyRef}>
          {filtered.length === 0 ? (
            <div className="console-empty">
              <EmptyState
                icon={<Bug size={20} />}
                title={view.length ? 'No entries match this filter' : 'Waiting for traffic'}
                text={
                  view.length
                    ? 'Clear the packet filter or search to see the full stream.'
                    : connection.state === 'disconnected'
                      ? 'Connect the calculator or start demo mode to generate protocol traffic.'
                      : 'The stream is live. Actions such as backup, screenshot or upload will appear here.'
                }
              />
            </div>
          ) : (
            filtered.map((entry) => {
              const isOpen = expanded === entry.id;
              return (
                <div key={entry.id}>
                  <button className={cx('log-row', isOpen && 'expanded')} onClick={() => setExpanded(isOpen ? null : entry.id)}>
                    <span className="log-time">{formatTime(entry.at)}</span>
                    <span className={cx('log-level', entry.level)}>{LEVEL_LABEL[entry.level]}</span>
                    <span className="log-title">
                      {entry.title}
                      {entry.detail ? <span className="log-detail">{entry.detail}</span> : null}
                    </span>
                    {entry.bytes?.length ? <span className="log-bytes">{entry.bytes.length} B</span> : <span />}
                  </button>
                  {isOpen && entry.bytes?.length ? <pre className="log-hexdump">{hexDump(entry.bytes).join('\n')}</pre> : null}
                </div>
              );
            })
          )}
        </div>

        <div className="console-foot">
          <span className={cx('size-1.5 rounded-full', paused ? 'bg-warm' : 'bg-ok')} />
          <span>{paused ? 'Stream paused' : 'Streaming live'}</span>
          <span>·</span>
          <span>{logs.length} / 500 retained</span>
          <span className="ml-auto font-mono">FRAME V2 · HID 0x03F0</span>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2 text-[10px] text-muted-foreground">
        <Badge variant="outline" className="font-mono text-[9px]">TX = host → calculator</Badge>
        <Badge variant="outline" className="font-mono text-[9px]">RX = calculator → host</Badge>
        <Badge variant="outline" className="font-mono text-[9px]">Click a row to hex-dump payload</Badge>
      </div>
    </div>
  );
}
