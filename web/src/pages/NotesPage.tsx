import { useEffect, useMemo, useState } from 'react';
import { Download, FileText, RotateCcw, Search, Send, StickyNote } from 'lucide-react';
import { useStore } from '@/store/useStore';
import { EmptyState } from '@/components/EmptyState';
import { PageHead } from '@/components/PageHead';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { downloadText } from '@/lib/hp/bytes';
import { cx } from '@/lib/format';

export function NotesPage() {
  const snapshot = useStore((s) => s.snapshot);
  const noteDrafts = useStore((s) => s.noteDrafts);
  const setNoteDraft = useStore((s) => s.setNoteDraft);
  const addToast = useStore((s) => s.addToast);
  const sendText = useStore((s) => s.sendText);
  const connected = useStore((s) => s.connection.state === 'connected');
  const [sending, setSending] = useState(false);
  const notes = snapshot?.notes ?? [];
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (notes.length === 0) {
      setSelectedName(null);
      return;
    }
    if (!selectedName || !notes.some((note) => note.name === selectedName)) {
      setSelectedName(notes[0].name);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notes.length]);

  const selected = notes.find((note) => note.name === selectedName) ?? null;
  const value = selected ? (noteDrafts[selected.name] ?? selected.text) : '';
  const dirty = Boolean(selected && value !== selected.text);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return notes.filter((note) => !needle || note.name.toLowerCase().includes(needle) || note.text.toLowerCase().includes(needle));
  }, [notes, query]);

  const download = () => {
    if (!selected) return;
    downloadText(selected.name.endsWith('.txt') ? selected.name : `${selected.name}.txt`, value);
    addToast('success', 'Note exported', selected.name);
  };

  const send = async () => {
    if (!selected) return;
    setSending(true);
    try {
      await sendText('note', selected.name, value);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="page page-wide">
      <PageHead
        eyebrow="Calculator notes"
        title="Notes"
        description="Notes from the last backup. Edit one, then send it back to the calculator."
        actions={
          <>
            <Button onClick={() => void send()} disabled={!selected || !connected || sending}>
              <Send size={14} /> {sending ? 'Sending…' : 'Send to calculator'}
            </Button>
            <Button variant="outline" onClick={download} disabled={!selected}>
              <Download size={14} /> Export note
            </Button>
            <Button
              variant="outline"
              onClick={() => selected && setNoteDraft(selected.name, selected.text)}
              disabled={!dirty}
            >
              <RotateCcw size={14} /> Revert edits
            </Button>
          </>
        }
      />

      {notes.length === 0 ? (
        <Card className="p-0">
          <EmptyState
            icon={<StickyNote size={22} />}
            title={snapshot ? 'No notes in this backup' : 'No backup loaded'}
            text={
              snapshot
                ? 'The backup carried no 0x05 note files. Create notes on the calculator, back up again and they will appear here.'
                : 'Connect a calculator or start the demo to browse the notes that ship in the backup.'
            }
          />
        </Card>
      ) : (
        <div className="notes-layout">
          <aside className="notes-list">
            <div className="notes-list-head">
              <div className="relative">
                <Search size={13} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
                <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search notes…" className="h-8 pl-9 text-[11.5px]" />
              </div>
            </div>
            <div className="notes-items">
              {filtered.map((note) => {
                const isDirty = (noteDrafts[note.name] ?? note.text) !== note.text;
                return (
                  <button
                    key={note.name}
                    className={cx('note-item', selectedName === note.name && 'active')}
                    onClick={() => setSelectedName(note.name)}
                  >
                    <div className="note-item-head">
                      <FileText size={13} className="shrink-0 text-muted-foreground" />
                      <span className="note-item-name">{note.name}</span>
                      {isDirty ? <span className="note-dot" title="Unsaved local edit" /> : null}
                    </div>
                    <div className="note-item-preview">{noteDrafts[note.name] ?? note.text}</div>
                  </button>
                );
              })}
              {filtered.length === 0 ? <div className="p-4 text-center text-[11px] text-muted-foreground">No matches.</div> : null}
            </div>
          </aside>

          <section className="note-editor">
            {selected ? (
              <>
                <div className="note-editor-head">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText size={14} className="text-brand" />
                    <span className="truncate font-mono text-[11.5px]">{selected.name}</span>
                    {dirty ? <Badge variant="warning" className="text-[9px]">LOCAL EDIT</Badge> : <Badge variant="outline" className="text-[9px]">FROM BACKUP</Badge>}
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="font-mono text-[10px] text-muted-foreground">{value.length} chars</span>
                  </div>
                </div>
                <Textarea
                  value={value}
                  onChange={(event) => setNoteDraft(selected.name, event.target.value)}
                  className="note-textarea"
                  spellCheck={false}
                  aria-label={`Edit ${selected.name}`}
                />
                <div className="note-editor-foot">
                  <span>{dirty ? 'Local draft stored in this browser.' : 'Unmodified copy of the calculator note.'}</span>
                  <span className="ml-auto font-mono text-[10px]">UTF-8</span>
                </div>
              </>
            ) : null}
          </section>
        </div>
      )}
    </div>
  );
}
